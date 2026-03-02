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
      model: "gemini-2.0-flash",
      generationConfig: { maxOutputTokens: 2500, temperature: 0.7 },
    });

    const prompt = `你是一个专业的英语词汇与词根专家。
用户输入：${keyword}
请联想并返回 3 个最相关的英语短语、词根或单词。
必须严格按以下 JSON 格式返回，不要有任何 Markdown 标记或多余文字：
{
  "results": [
    {
      "root": "Get away with",
      "origin": "短语动词",
      "meaning": "做了错事却没被惩罚；侥幸成功。",
      "description": "详细的用法说明和语境解释...",
      "examples": [
        {
          "word": "get away with cheating",
          "meaning": "作弊却没被抓住。",
          "breakdown": { "root": "Get away with" },
          "explanation": "考试作弊、抄袭作业等行为若没被发现..."
        }
      ],
      "quiz": {
        "question": "一道相关的随堂选择题...",
        "options": ["A选项", "B选项", "C选项", "D选项"],
        "answer": "正确的选项内容"
      }
    }
  ]
}`;

    const result = await model.generateContent(prompt);
    const content = result.response.text();
    const jsonMatch = content.match(/\{[\s\S]*\}/);

    if (!jsonMatch) {
      console.error("AI 格式异常:", content);
      throw new Error("AI 数据格式化失败");
    }

    const jsonData = JSON.parse(jsonMatch[0]);
    return NextResponse.json({ ok: true, data: jsonData.results });

  } catch (error: any) {
    console.error("词汇搜索失败:", error);
    return NextResponse.json({ error: "AI 暂时无法响应，请重试" }, { status: 500 });
  }
}