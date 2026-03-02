import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

export async function POST(req: Request) {
  try {
    const { grade, subject } = await req.json();
    if (!grade || !subject) {
      return NextResponse.json({ error: "年级和学科不能为空" }, { status: 400 });
    }

    // 直接初始化，绕过 ai-client.ts 的模型映射逻辑
    const apiKey = process.env.AI_API_KEY || process.env.AI_GATEWAY_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "API Key 未配置" }, { status: 500 });
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    // 硬编码 gemini-2.0-flash，不经过任何映射
    const model = genAI.getGenerativeModel({
      // 只需要把这一行改掉
model: "gemini-2.5-pro",  // ✅ 从 gemini-2.0-flash 升级
      generationConfig: { maxOutputTokens: 2000, temperature: 0.7 },
    });

    const systemPrompt = `你是一位资深名师。请为【${grade}${subject}】生成结构化的"渐进式学习"JSON大纲。
必须严格按此JSON格式返回，不要包含任何多余的Markdown标记（如 \`\`\`json ）或解释性文字：
{
  "title": "${grade}${subject}学习之旅",
  "modules": [
    {
      "id": "m1",
      "name": "知识点名称",
      "concept": "通俗易懂的核心概念解析",
      "example": "生活中的实际例子",
      "quiz": { 
        "question": "一道随堂测试题", 
        "options": ["选项A", "选项B", "选项C", "选项D"], 
        "answer": "正确选项的完整文字" 
      }
    }
  ]
}
请生成 3-5 个循序渐进的模块。`;

    const result = await model.generateContent(
      `${systemPrompt}\n\n请开始生成【${grade}${subject}】的 JSON 大纲`
    );

    const content = result.response.text();
    const jsonMatch = content.match(/\{[\s\S]*\}/);

    if (!jsonMatch) {
      console.error("AI 格式异常，原始返回:", content);
      throw new Error("AI 未返回有效的 JSON 结构");
    }

    const jsonData = JSON.parse(jsonMatch[0]);
    return NextResponse.json({ ok: true, data: jsonData });

  } catch (error: any) {
    console.error("Route.ts 接口执行失败:", error);
    return NextResponse.json({ error: "AI 暂时无法解析或网络超时，请重试" }, { status: 500 });
  }
}