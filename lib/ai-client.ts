import { GoogleGenerativeAI, Content, Part, RequestOptions } from "@google/generative-ai";
import { env } from "./env";

const AI_MODELS = {
  // 版本 3 系列
  "gemini-3-pro-preview": { name: "Pro V3", series: "3", type: "pro" },
  "gemini-3-flash-preview": { name: "Flash V3", series: "3", type: "flash" },
  // 版本 2.5 系列
  "gemini-2.5-pro": { name: "Pro V2.5", series: "2.5", type: "pro" },
  "gemini-2.5-flash": { name: "Flash V2.5", series: "2.5", type: "flash" },
} as const;

export type AIModel = keyof typeof AI_MODELS;

// 兼容旧代码的类型别名
export type GeminiModel = AIModel;
export type ClaudeModel = AIModel;

const MODEL_VERSION = process.env.AI_MODEL_VERSION || "3";

function getProModel(): AIModel {
  return MODEL_VERSION === "2.5" ? "gemini-2.5-pro" : "gemini-3-pro-preview";
}

function getFlashModel(): AIModel {
  return MODEL_VERSION === "2.5" ? "gemini-2.5-flash" : "gemini-3-flash-preview";
}

export const MODEL_FOR_PURPOSE = {
  /** 通用对话、问答 */
  chat: getFlashModel(),
  /** 生成题目（改用 Flash 以提升稳定性） */
  reasoning: getFlashModel(),
  /** 文本批改（无图片） */
  grading: getProModel(),
  /** 图片分析、批改含图作业 */
  vision: getProModel(),
  /** 图片对话（轻量） */
  visionLight: getFlashModel(),
} as const;

let aiClient: GoogleGenerativeAI | null = null;
let clientInitialized = false;

function getRequestOptions(): RequestOptions | undefined {
  const gatewayUrl = env.AI_GATEWAY_URL;
  if (gatewayUrl) {
    return { baseUrl: gatewayUrl };
  }
  return undefined;
}

function getAIClient(): GoogleGenerativeAI {
  if (!aiClient) {
    const apiKey = env.AI_GATEWAY_KEY || env.AI_API_KEY;
    if (!apiKey) {
      throw new Error("AI_API_KEY 或 AI_GATEWAY_KEY 未配置");
    }

    aiClient = new GoogleGenerativeAI(apiKey);

    if (!clientInitialized) {
      const gatewayUrl = env.AI_GATEWAY_URL;
      if (gatewayUrl) {
        console.log(`[AI Client] 使用中转服务: ${gatewayUrl}`);
      } else {
        console.log("[AI Client] 使用 AI API 直连");
      }
      clientInitialized = true;
    }
  }
  return aiClient;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "model";
  content: string | Part[];
}

export interface ChatOptions {
  /** 使用的模型 */
  model?: AIModel;
  /** 温度，默认 0.7 */
  temperature?: number;
  /** 最大 token 数，默认 4096 */
  maxTokens?: number;
  /** 是否包含图片 */
  hasImages?: boolean;
}

export interface ChatResult {
  content: string;
  model: string;
  tokensUsed: number;
}

export async function chat(
  messages: ChatMessage[],
  options: ChatOptions = {}
): Promise<ChatResult> {
  const {
    model: requestedModel,
    temperature = 0.7,
    maxTokens = 4096,
    hasImages = false,
  } = options;

  let model = requestedModel || MODEL_FOR_PURPOSE.chat;
  if (hasImages && !requestedModel) {
    model = MODEL_FOR_PURPOSE.visionLight;
  }

  const client = getAIClient();
  const genModel = client.getGenerativeModel(
    {
      model,
      generationConfig: {
        temperature,
        maxOutputTokens: maxTokens,
      },
    },
    getRequestOptions()
  );

  const systemMessage = messages.find(m => m.role === "system");
  const otherMessages = messages.filter(m => m.role !== "system");
  const chatHistory: Content[] = [];

  for (let i = 0; i < otherMessages.length - 1; i++) {
    const msg = otherMessages[i];
    chatHistory.push({
      role: msg.role === "assistant" || msg.role === "model" ? "model" : "user",
      parts: typeof msg.content === "string" ? [{ text: msg.content }] : msg.content,
    });
  }

  const lastMessage = otherMessages[otherMessages.length - 1];
  const currentParts: Part[] = typeof lastMessage.content === "string"
    ? [{ text: lastMessage.content }]
    : lastMessage.content;

  if (systemMessage && chatHistory.length === 0) {
    const systemText = typeof systemMessage.content === "string"
      ? systemMessage.content
      : systemMessage.content.map(p => 'text' in p ? p.text : '').join('\n');

    currentParts.unshift({ text: `[System Instructions]\n${systemText}\n\n[User Message]\n` });
  }

  let result;
  if (chatHistory.length > 0) {
    const chatSession = genModel.startChat({
      history: chatHistory,
      generationConfig: {
        temperature,
        maxOutputTokens: maxTokens,
      },
    });
    result = await chatSession.sendMessage(currentParts);
  } else {
    result = await genModel.generateContent(currentParts);
  }

  const response = result.response;
  const content = response.text();
  const tokensUsed = response.usageMetadata?.totalTokenCount || 0;

  return {
    content,
    model,
    tokensUsed,
  };
}

export async function ask(
  prompt: string,
  options: ChatOptions = {}
): Promise<string> {
  const result = await chat(
    [{ role: "user", content: prompt }],
    options
  );
  return result.content;
}

export async function askWithSystem(
  systemPrompt: string,
  userPrompt: string,
  options: ChatOptions = {}
): Promise<string> {
  const result = await chat(
    [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    options
  );
  return result.content;
}

export function isAIEnabled(): boolean {
  const apiKey = env.AI_GATEWAY_KEY || env.AI_API_KEY;
  return !!apiKey && apiKey.length > 0;
}

export function getAIClientInstance(): GoogleGenerativeAI {
  return getAIClient();
}

export function getAIRequestOptions(): RequestOptions | undefined {
  return getRequestOptions();
}

export function getGeminiClientInstance(): GoogleGenerativeAI {
  return getAIClient();
}
export function getGeminiRequestOptions(): RequestOptions | undefined {
  return getRequestOptions();
}
export const claudeClient = null;
export function getClaudeClient() {
  return getAIClient();
}
export const qwenClient = null;
export function getQwenClient() {
  return getAIClient();
}
export type QwenModel = AIModel;
