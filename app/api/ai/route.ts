import { NextResponse } from "next/server";
import { Part } from "@google/generative-ai";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { chat, isAIEnabled, MODEL_FOR_PURPOSE, ChatMessage, AIModel } from "@/lib/ai-client";

function getAIUsageLogDelegate() {
  const p = prisma as any;
  return p.aIUsageLog ?? p.aiUsageLog ?? null;
}

function getAIDailyStatsDelegate() {
  const p = prisma as any;
  return p.aIDailyStats ?? p.aiDailyStats ?? null;
}

async function recordAiUsageLog(
  studentId: string,
  durationSeconds: number,
  usageType: string = "chat"
) {
  try {
    const now = new Date();
    const startTime = new Date(now.getTime() - durationSeconds * 1000);
    const dateStr = now.toISOString().split("T")[0];
    const usageLogDelegate = getAIUsageLogDelegate();
    const dailyStatsDelegate = getAIDailyStatsDelegate();

    if (!usageLogDelegate || !dailyStatsDelegate) {
      console.warn("AI usage delegates are not available on current Prisma client");
      return;
    }

    await usageLogDelegate.create({
      data: {
        studentId,
        startTime,
        endTime: now,
        duration: durationSeconds,
        type: usageType,
      },
    });

    await dailyStatsDelegate.upsert({
      where: {
        studentId_date: {
          studentId,
          date: new Date(dateStr),
        },
      },
      create: {
        studentId,
        date: new Date(dateStr),
        usageCount: 1,
        totalSeconds: durationSeconds,
        chatSeconds: usageType === "chat" ? durationSeconds : 0,
        flashcardSeconds: usageType === "flashcard" ? durationSeconds : 0,
        gradingSeconds: usageType === "grading" ? durationSeconds : 0,
      },
      update: {
        usageCount: { increment: 1 },
        totalSeconds: { increment: durationSeconds },
        chatSeconds: usageType === "chat" ? { increment: durationSeconds } : undefined,
        flashcardSeconds: usageType === "flashcard" ? { increment: durationSeconds } : undefined,
        gradingSeconds: usageType === "grading" ? { increment: durationSeconds } : undefined,
      },
    });

    await prisma.user.update({
      where: { id: studentId },
      data: { lastAiUsedAt: now },
    });
  } catch (error) {
    console.error("Failed to record AI usage:", error);
  }
}

type Message = {
  role: "user" | "assistant";
  text: string;
};

async function callAI(
  system: string,
  messages: Message[],
  currentMessage: string,
  requestedModel?: AIModel,
  images?: string[],
  pdfData?: string
): Promise<string> {
  const chatMessages: ChatMessage[] = [];

  chatMessages.push({
    role: "system",
    content: system,
  });

  for (const msg of messages) {
    chatMessages.push({
      role: msg.role === "assistant" ? "model" : "user",
      content: msg.text,
    });
  }

  const currentParts: Part[] = [];

  if (images && images.length > 0) {
    for (const imageBase64 of images) {
      const match = imageBase64.match(/^data:(image\/\w+);base64,(.+)$/);
      if (match) {
        const mimeType = match[1] as "image/jpeg" | "image/png" | "image/gif" | "image/webp";
        const data = match[2];
        currentParts.push({
          inlineData: {
            mimeType,
            data,
          },
        });
      }
    }
  }

  let messageText = currentMessage;
  if (pdfData) {
    messageText = `[用户上传了一个PDF文件]\n\n${currentMessage}`;
  }

  currentParts.push({ text: messageText });

  chatMessages.push({
    role: "user",
    content: currentParts,
  });

  try {
    const hasImages = images && images.length > 0;
    const model = requestedModel || (hasImages ? MODEL_FOR_PURPOSE.visionLight : MODEL_FOR_PURPOSE.chat);

    console.log(`使用模型: ${model}, 图片数量: ${images?.length || 0}`);

    const result = await chat(chatMessages, {
      model,
      maxTokens: 2000,
      hasImages,
    });

    console.log(`成功调用 AI ${model}`);
    return result.content;
  } catch (error: any) {
    console.error("AI 调用失败:", error);
    throw error;
  }
}

async function callLocal(
  system: string,
  messages: Message[],
  currentMessage: string,
  images?: string[],
  pdfData?: string
): Promise<string> {
  let result = `【本地模拟】\n\n`;
  result += `系统提示：${system.slice(0, 100)}...\n\n`;
  result += `你问：${currentMessage}\n\n`;

  if (messages && messages.length > 0) {
    result += `历史消息：${messages.length} 条\n`;
  }

  if (images && images.length > 0) {
    result += `检测到 ${images.length} 张图片\n`;
  }

  if (pdfData) {
    result += `检测到 1 个 PDF 文件\n`;
  }

  result += `\n这是模拟回答。请配置真实 API Key 以使用 AI 功能。`;
  return result;
}

export async function POST(req: Request) {
  try {
    const { model, subject, system, message, history, images, pdfData } = await req.json();

    const me = await getCurrentUser();
    const startMs = Date.now();

    const messages: Message[] = history || [];

    if (!isAIEnabled()) {
      const text = await callLocal(system, messages, message, images, pdfData);
      if (me) {
        const durationSeconds = Math.max(1, Math.round((Date.now() - startMs) / 1000));
        recordAiUsageLog(me.id, durationSeconds, "chat");
      }
      return NextResponse.json({ ok: true, text });
    }

    const text = await callAI(system, messages, message, model, images, pdfData);

    if (me) {
      const durationSeconds = Math.max(1, Math.round((Date.now() - startMs) / 1000));
      recordAiUsageLog(me.id, durationSeconds, "chat");
    }

    return NextResponse.json({ ok: true, text });
  } catch (error: any) {
    console.error("AI API 错误:", error);

    return NextResponse.json(
      {
        ok: false,
        error: error.message || "AI 请求失败",
        details: error.toString(),
      },
      { status: 500 }
    );
  }
}
