import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getAIClientInstance,
  MODEL_FOR_PURPOSE,
  getAIRequestOptions,
} from "@/lib/ai-client";

function getChoiceFlashcardSchema(): any {
  return {
    type: "array",
    items: {
      type: "object",
      properties: {
        question: {
          type: "string",
          description: "题目内容，可以包含 LaTeX 公式（如 $x^2$ 或 $$\\frac{a}{b}$$）",
        },
        options: {
          type: "array",
          items: {
            type: "object",
            properties: {
              label: { type: "string", description: "选项标签：A, B, C, D" },
              text: { type: "string", description: "选项内容" },
              isCorrect: { type: "boolean", description: "是否为正确答案" },
            },
            required: ["label", "text", "isCorrect"],
          },
          description: "四个选项，只有一个 isCorrect 为 true",
        },
        answer: {
          type: "string",
          description: "正确答案的完整文本",
        },
      },
      required: ["question", "options", "answer"],
    },
  };
}

// 翻卡记忆模式的 Schema（问答题，无选项）
function getFlipFlashcardSchema(): any {
  return {
    type: "array",
    items: {
      type: "object",
      properties: {
        question: {
          type: "string",
          description: "问题内容，可以包含 LaTeX 公式（如 $x^2$ 或 $$\\frac{a}{b}$$）",
        },
        answer: {
          type: "string",
          description: "答案内容，详细解释或说明",
        },
      },
      required: ["question", "answer"],
    },
  };
}

function calculateMaxOutputTokens(difficulty: string, cardCount: number): number {
  // 基础 Token：根据卡片数量动态调整
  // 3张: 1200, 5张: 1400, 10张: 1900
  const baseTokens = 1200 + Math.min(cardCount * 100, 700);

  // 不同难度的单张卡片 Token 消耗
  const tokensPerCard: Record<string, number> = {
    easy: 500,     // 简单：基础概念，解释简短
    medium: 800,   // 中等：需要理解，解释中等
    hard: 1200,    // 困难：综合运用，解释详细
  };

  const estimatedOutputTokens = cardCount * (tokensPerCard[difficulty] || 800);
  const totalTokens = baseTokens + estimatedOutputTokens;

  // Gemini API 的最大输出限制是 8192
  return Math.min(totalTokens, 8192);
}

const choiceSystemPrompt = `你是一位经验丰富的教育助手，擅长为学生生成高质量的选择题练习。

请根据用户提供的年级、学科、主题和难度，严格按照以下要求生成选择题：

【难度级别说明】
- 简单（easy）：基础概念理解和简单记忆，适合快速复习
- 中等（medium）：需要一定理解和应用，考查知识点掌握程度
- 困难（hard）：综合运用和深入理解，需要举一反三和批判性思维

【生成规则】
1. 题目内容：
   - 必须适合指定年级的学生水平
   - 与指定学科和主题紧密相关
   - 难度匹配用户要求
   - 可以使用 LaTeX 数学公式（格式：$x^2$ 或 $$\\frac{a}{b}$$）

2. 选项设计：
   - 每题恰好 4 个选项（A、B、C、D）
   - 有且仅有 1 个正确答案
   - 干扰项要有一定迷惑性，但不能引起歧义
   - 避免"以上都对"或"以上都不对"类选项

3. 答案说明：
   - answer 字段必须是正确选项的完整文本
   - 确保 answer 与标记为 isCorrect: true 的选项文本一致

【输出格式】
严格按照 JSON Schema 定义返回，不要添加任何额外文字或解释。`;

const flipSystemPrompt = `你是一位经验丰富的教育助手，擅长为学生生成高质量的问答式记忆卡片。

请根据用户提供的年级、学科、主题和难度，严格按照以下要求生成问答卡片：

【重要限制】
- 禁止生成选择题！不要出现 A、B、C、D 选项
- 只生成问答形式的卡片，包含问题和详细答案

【难度级别说明】
- 简单（easy）：基础概念和定义，答案简明扼要
- 中等（medium）：需要理解和分析，答案包含解释说明
- 困难（hard）：综合性问题，答案包含详细的推理过程或深入分析

【生成规则】
1. 问题设计：
   - 必须适合指定年级的学生水平
   - 与指定学科和主题紧密相关
   - 问题清晰明确，便于学生理解
   - 可以使用 LaTeX 数学公式（格式：$x^2$ 或 $$\\frac{a}{b}$$）
   - 问题类型多样化：可以是概念解释、原理说明、公式推导、案例分析等

2. 答案设计：
   - 答案要完整、准确、易于理解
   - 根据难度调整答案的详细程度
   - 简单题：直接给出答案（1-2句话）
   - 中等题：答案包含简要解释（2-4句话）
   - 困难题：答案包含完整的解释和推理过程（可以更长）
   - 可以使用 LaTeX 数学公式

【输出格式】
严格按照 JSON Schema 定义返回，不要添加任何额外文字或解释。
每个卡片只包含 question 和 answer 两个字段，不要包含 options。`;

export async function POST(req: NextRequest) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
    }

    if (me.activeRole !== "student") {
      return NextResponse.json(
        { ok: false, error: "仅限学生使用" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { grade, subject, topic, difficulty, cardCount, mode = "choice" } = body;

    // 练习模式：choice=选择题, flip=翻卡记忆（问答题）
    const isFlipMode = mode === "flip";

    if (!grade || !subject || !topic || !difficulty || !cardCount) {
      return NextResponse.json(
        { ok: false, error: "缺少必填参数" },
        { status: 400 }
      );
    }

    if (cardCount < 3 || cardCount > 10) {
      return NextResponse.json(
        { ok: false, error: "卡片数量必须在 3-10 之间" },
        { status: 400 }
      );
    }

    if (!["easy", "medium", "hard"].includes(difficulty)) {
      return NextResponse.json(
        { ok: false, error: "难度级别无效" },
        { status: 400 }
      );
    }

    const maxOutputTokens = calculateMaxOutputTokens(difficulty, cardCount);
    console.log(
      `[闪卡生成] Token 配置: ${maxOutputTokens} (模式 ${mode}, 难度 ${difficulty}, 数量 ${cardCount})`
    );

    const difficultyLabel =
      difficulty === "easy"
        ? "简单：基础概念和简单记忆"
        : difficulty === "medium"
        ? "中等：需要一定理解和应用"
        : "困难：综合运用和深度理解";

    const userPrompt = isFlipMode
      ? `请为 ${grade} 年级的学生生成 ${cardCount} 道关于"${subject} - ${topic}"的问答式记忆卡片。

【难度要求】
${difficultyLabel}

【输出要求】
生成 ${cardCount} 道问答卡片，每道卡片包含：
- question: 问题内容
- answer: 答案内容

【重要】
- 禁止生成选择题，不要出现 A、B、C、D 选项
- 只生成问答形式的卡片

请确保问题适合 ${grade} 的学生，主题聚焦在"${topic}"。`
      : `请为 ${grade} 年级的学生生成 ${cardCount} 道关于"${subject} - ${topic}"的选择题。

【难度要求】
${difficultyLabel}

【输出要求】
生成 ${cardCount} 道选择题，每道题包含：
- question: 题目内容
- options: 4个选项数组，每个包含 label (A/B/C/D)、text (内容)、isCorrect (布尔值)
- answer: 正确答案的完整文本

请确保题目适合 ${grade} 的学生，主题聚焦在"${topic}"。`;

    const client = getAIClientInstance();
    const genModel = client.getGenerativeModel(
      {
        model: MODEL_FOR_PURPOSE.reasoning, // gemini-3-flash-preview
        generationConfig: {
          maxOutputTokens,
          responseMimeType: "application/json",
          responseSchema: isFlipMode ? getFlipFlashcardSchema() : getChoiceFlashcardSchema(),
        },
        systemInstruction: isFlipMode ? flipSystemPrompt : choiceSystemPrompt,
      },
      getAIRequestOptions()
    );

    const result = await genModel.generateContent(userPrompt);
    const responseText = result.response.text();

    console.log(`[闪卡生成] AI 原始响应长度: ${responseText.length} 字符`);

    let flashcards;
    try {
      flashcards = JSON.parse(responseText);
    } catch (parseError: any) {
      console.error("[闪卡生成] JSON 解析失败:", parseError);
      console.error("AI 原始响应:", responseText);
      return NextResponse.json(
        {
          ok: false,
          error: "AI 返回格式错误",
          details: parseError.message,
        },
        { status: 500 }
      );
    }

    if (!Array.isArray(flashcards) || flashcards.length === 0) {
      console.error("[闪卡生成] 返回数据格式错误:", flashcards);
      return NextResponse.json(
        { ok: false, error: "AI 返回数据格式错误" },
        { status: 500 }
      );
    }

    for (let i = 0; i < flashcards.length; i++) {
      const card = flashcards[i];

      if (!card.question || !card.answer) {
        console.error(`[闪卡生成] 第 ${i + 1} 张卡片缺少 question 或 answer:`, card);
        return NextResponse.json(
          { ok: false, error: `第 ${i + 1} 张卡片格式错误` },
          { status: 500 }
        );
      }

      if (!isFlipMode) {
        if (
          !card.options ||
          !Array.isArray(card.options) ||
          card.options.length !== 4
        ) {
          console.error(`[闪卡生成] 第 ${i + 1} 张卡片选项格式错误:`, card);
          return NextResponse.json(
            { ok: false, error: `第 ${i + 1} 张卡片格式错误` },
            { status: 500 }
          );
        }

        const correctCount = card.options.filter((opt: any) => opt.isCorrect).length;
        if (correctCount !== 1) {
          console.error(
            `[闪卡生成] 第 ${i + 1} 张卡片正确答案数量错误: ${correctCount}`
          );
          return NextResponse.json(
            {
              ok: false,
              error: `第 ${i + 1} 张卡片正确答案数量错误（应为 1 个）`,
            },
            { status: 500 }
          );
        }
      } else {
        card.options = [];
      }
    }

    console.log(`[闪卡生成] 成功生成 ${flashcards.length} 张闪卡`);

    return NextResponse.json({
      ok: true,
      flashcards,
    });
  } catch (error: any) {
    console.error("[闪卡生成] 错误:", error);
    return NextResponse.json(
      {
        ok: false,
        error: "生成闪卡失败",
        details: error.message || error.toString(),
      },
      { status: 500 }
    );
  }
}
