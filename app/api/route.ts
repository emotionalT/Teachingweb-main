import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

export async function POST(req: Request) {
  try {
    const { keyword } = await req.json();
    if (!keyword) {
      return NextResponse.json({ error: "搜索词不能为空" }, { status: 400 });
    }

    const apiKey = process.env.AI_API_KEY || process.env.AI_GATEWAY_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "API Key 未配置" }, { status: 500 });
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-pro", // ✅ 付费 Key 可以用
      generationConfig: { maxOutputTokens: 2500, temperature: 0.7 },
    });

    const prompt = `你是一个专业的英语词汇与词根专家。
用户输入：${keyword}
请联想并返回 3 个最相关的英语短语、词根或单词。
必须严格按以下 JSON 格式返回，不要有任何 Markdown 标记或多余文字：
{
  "results": [
    {
      "root": "词根或短语",
      "origin": "词根 或 习语 或 短语动词",
      "meaning": "中文意思",
      "description": "详细用法说明",
      "examples": [
        {
          "word": "例词",
          "meaning": "例词中文意思",
          "breakdown": { "root": "词根" },
          "explanation": "详细解释"
        }
      ],
      "quiz": {
        "question": "随堂选择题",
        "options": ["A选项", "B选项", "C选项", "D选项"],
        "answer": "正确选项内容"
      }
    }
  ]
}`;

    const result = await model.generateContent(prompt);
    const content = result.response.text();
    const jsonMatch = content.match(/\{[\s\S]*\}/);

    if (!jsonMatch) throw new Error("AI 数据格式化失败");

    const jsonData = JSON.parse(jsonMatch[0]);
    return NextResponse.json({ ok: true, data: jsonData.results });

  } catch (error: any) {
    console.error("词汇搜索失败:", error);
    return NextResponse.json({ error: "AI 暂时无法响应，请重试" }, { status: 500 });
  }
}