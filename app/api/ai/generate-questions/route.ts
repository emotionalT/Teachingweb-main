import { NextResponse } from "next/server";
import { getCurrentTaskTeacher } from "@/lib/auth";
import { getAIClientInstance, getAIRequestOptions, isAIEnabled, MODEL_FOR_PURPOSE } from "@/lib/ai-client";

// 题型标签映射
const questionTypeLabels: Record<string, string> = {
  choice: "选择题",
  fill_blank: "填空题",
  short_answer: "简答题",
  calculation: "计算题",
};

// 难度标签映射
const difficultyLabels: Record<number, string> = {
  1: "简单",
  2: "中等",
  3: "困难",
  4: "较难",
  5: "极难",
};

/**
 * 获取题目生成的 JSON Schema
 * 用于强制 AI 返回符合格式的 JSON
 */
function getQuestionSchema(questionType: string) {
  const baseSchema: any = {
    type: "array",
    items: {
      type: "object",
      properties: {
        question: { type: "string", description: "题目内容" },
        correctAnswer: { type: "string", description: "标准答案" },
        explanation: { type: "string", description: "详细解析，包括知识点和解题思路" },
        difficulty: { type: "number", description: "难度等级 1-5" },
        tags: {
          type: "array",
          items: { type: "string" },
          description: "知识点标签"
        }
      },
      required: ["question", "correctAnswer", "explanation", "difficulty"]
    }
  };

  // 选择题需要额外的 options 字段
  if (questionType === "choice") {
    baseSchema.items.properties.options = {
      type: "array",
      items: {
        type: "object",
        properties: {
          label: { type: "string", description: "选项标签，如 A, B, C, D" },
          text: { type: "string", description: "选项内容" },
          isCorrect: { type: "boolean", description: "是否为正确答案" }
        },
        required: ["label", "text", "isCorrect"]
      },
      description: "选择题选项数组"
    };
    baseSchema.items.required.push("options");
  }

  return baseSchema;
}

/**
 * 根据题目难度和数量动态计算所需的最大输出 Token 数
 * @param difficulty 难度级别（1-5）
 * @param count 题目数量
 * @returns 最大输出 Token 数（不超过 8192）
 */
function calculateMaxOutputTokens(difficulty: number, count: number): number {
  // 基础 Prompt 消耗：根据题目数量动态调整
  // 1道题: 1200, 2道题: 1300, 3道题: 1400, 5道题: 1600, 10道题: 2000
  const baseTokens = 1200 + Math.min(count * 100, 800);

  // 不同难度题目的平均 Token 消耗（全面提升版）
  const tokensPerQuestion: Record<number, number> = {
    1: 800,   // 简单：基础概念，解析简短（提升 33%）
    2: 1200,  // 中等：概念应用，需要简单分析（提升 33%）
    3: 1800,  // 困难：综合应用，需要深入解析（提升 29%）
    4: 2800,  // 较难：多知识点综合，详细关联分析（提升 27%）
    5: 8000,  // 极难：固定 8000，确保不截断（提升 129%）
  };

  // 特殊处理：5星题目直接返回 8000，不受数量影响
  if (difficulty === 5) {
    return 8000;
  }

  // 其他难度按正常计算
  const estimatedOutputTokens = count * (tokensPerQuestion[difficulty] || 1500);
  const totalTokens = baseTokens + estimatedOutputTokens;

  // Gemini API 的最大输出限制是 8192
  return Math.min(totalTokens, 8192);
}

/**
 * POST /api/ai/generate-questions
 * AI生成题目
 */
export async function POST(req: Request) {
  try {
    const session = await getCurrentTaskTeacher();

    if (!session?.user?.taskTeacher) {
      return NextResponse.json(
        { ok: false, error: "只有任务教师可以使用AI生成题目" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      sectionId,
      questionType,
      difficulty,
      count,
      contentBlockIds, // 可选：指定基于哪些内容块生成
      style, // 可选：题目风格
    } = body;

    if (!sectionId || !questionType || !difficulty || !count) {
      return NextResponse.json(
        { ok: false, error: "缺少必要参数" },
        { status: 400 }
      );
    }

    // 验证参数
    if (!["choice", "fill_blank", "short_answer", "calculation"].includes(questionType)) {
      return NextResponse.json(
        { ok: false, error: "无效的题型" },
        { status: 400 }
      );
    }

    if (difficulty < 1 || difficulty > 5) {
      return NextResponse.json(
        { ok: false, error: "难度必须在1-5之间" },
        { status: 400 }
      );
    }

    if (count < 1 || count > 20) {
      return NextResponse.json(
        { ok: false, error: "生成数量必须在1-20之间" },
        { status: 400 }
      );
    }

    // 获取section和内容块数据
    const { prisma } = await import("@/lib/prisma");
    const section = await prisma.section.findUnique({
      where: { id: sectionId },
      include: {
        contentBlocks: {
          where: {
            status: "active",
            ...(contentBlockIds && contentBlockIds.length > 0
              ? { id: { in: contentBlockIds } }
              : {}),
          },
          select: {
            id: true,
            type: true,
            title: true,
            content: true,
          },
        },
        module: {
          select: {
            name: true,
            course: {
              select: {
                name: true,
                subject: true,
              },
            },
          },
        },
      },
    });

    if (!section) {
      return NextResponse.json(
        { ok: false, error: "小节不存在" },
        { status: 404 }
      );
    }

    if (section.contentBlocks.length === 0) {
      return NextResponse.json(
        { ok: false, error: "该小节没有可用的内容块" },
        { status: 400 }
      );
    }

    // 提取学习目标
    const learningGoals = section.learningGoals
      ? JSON.parse(section.learningGoals as any)
      : [];

    // 构建教学内容
    const contentText = section.contentBlocks
      .map((block, idx) => {
        return `【内容块 ${idx + 1}：${block.title}】\n类型：${block.type}\n${block.content}\n`;
      })
      .join("\n---\n\n");

    // 构建AI提示词
    const systemPrompt = `你是一位经验丰富的教育专家，擅长根据教学内容生成高质量的题目。`;

    const userPrompt = `
请基于以下教学内容，生成 ${count} 道${difficultyLabels[difficulty]}难度的${questionTypeLabels[questionType]}。

【课程信息】
课程：${section.module.course.name}
科目：${section.module.course.subject}
模块：${section.module.name}
小节：${section.name}

${learningGoals.length > 0 ? `【学习目标】\n${learningGoals.map((g: string, i: number) => `${i + 1}. ${g}`).join("\n")}\n` : ""}

【教学内容】
${contentText}

【题目要求】
1. 题型：${questionTypeLabels[questionType]}
2. 难度：${difficultyLabels[difficulty]} (${difficulty}/5)
3. 数量：${count} 道
${style ? `4. 风格：${style}\n` : ""}
【生成规则】
- 题目必须紧密结合教学内容，覆盖核心知识点
- 难度等级说明：
  * 1-简单：基础概念理解和记忆
  * 2-中等：概念应用和简单分析
  * 3-困难：综合应用和深入分析
  * 4-较难：多知识点综合和创新应用
    → 要求整合 2-3 个不同知识点
    → 设计真实应用场景或跨学科问题
    → 需要分步推理和综合判断
  * 5-极难：复杂情境分析和批判性思维
    → 设计开放性或辩证性问题
    → 需要深度分析、比较、评价
    → 可能有多个合理解法
    → 鼓励创新思维和批判性思考
${
  questionType === "choice"
    ? `- 选择题：提供4个选项(A/B/C/D)，只有1个正确答案
- 选项要有迷惑性，避免明显错误`
    : questionType === "fill_blank"
    ? `- 填空题：用 _____ 表示空格，提供标准答案
- 空格不要太多，1-3个为宜`
    : questionType === "short_answer"
    ? `- 简答题：要求简明扼要回答，50-200字
- 提供参考答案要点`
    : `- 计算题：包含计算步骤
- 提供完整解题过程`
}
- 每道题必须包含详细的解析，说明考查的知识点和解题思路
${difficulty >= 4 ? `
- 【高难度特殊要求】解析必须包含：
  1. 核心知识点分析（明确列出 2-3 个关键概念及其关系）
  2. 解题思路引导（分步骤说明，如何从题目到答案）
  3. 常见错误警示（学生容易出错的点及原因）
  4. 拓展思考（相关知识关联或更深层次的思考方向）
- 题目背景应结合实际情境或跨学科应用，增强真实感` : ''}

【输出格式】
返回一个包含 ${count} 道题目的 JSON 数组，每道题包含以下字段：
- question: 题目内容
${questionType === "choice" ? "- options: 选项数组，每个选项包含 label（A/B/C/D）、text（选项内容）、isCorrect（是否正确）\n" : ""}- correctAnswer: 标准答案${questionType === "choice" ? "（选项标签，如 A）" : ""}
- explanation: 详细解析，包括知识点和解题思路
- difficulty: 难度等级（固定为 ${difficulty}）
- tags: 知识点标签数组

⚠️ 重要：必须严格生成恰好 ${count} 道题目，不多不少！`;

    console.log("开始调用 AI 生成题目...");
    console.log(`题型: ${questionType}, 难度: ${difficulty}, 数量: ${count}`);

    if (!isAIEnabled()) {
      return NextResponse.json(
        { ok: false, error: "未配置 AI_API_KEY 或 AI_GATEWAY_KEY" },
        { status: 500 }
      );
    }

    // Token 预算检查（防御性措施）
    const estimatedTokens = calculateMaxOutputTokens(difficulty, count);

    if (estimatedTokens > 8000) {
      console.warn(`Token 预算警告: ${estimatedTokens} tokens (难度 ${difficulty}, 数量 ${count})`);
      return NextResponse.json(
        {
          ok: false,
          error: "题目配置超出 Token 限制",
          details: `生成 ${count} 道 ${difficulty} 星难度题目需要约 ${estimatedTokens} tokens，超出系统限制（8000 tokens）。建议：减少题目数量至 ${Math.floor((8000 - 800) / (difficulty * 300))} 道或降低难度。`,
        },
        { status: 400 }
      );
    }

    if (difficulty >= 4 && count > 5) {
      console.warn(`高难度题目（${difficulty}星）生成数量较多（${count}道），可能需要较长时间`);
    }

    // 调用 AI API
    const client = getAIClientInstance();

    // 动态计算所需的 Token 数
    const maxOutputTokens = calculateMaxOutputTokens(difficulty, count);
    console.log(`Token 配置: ${maxOutputTokens} (难度 ${difficulty}, 数量 ${count})`);

    const genModel = client.getGenerativeModel(
      {
        model: MODEL_FOR_PURPOSE.reasoning,
        generationConfig: {
          maxOutputTokens,  // 使用动态计算值
          responseMimeType: "application/json",  // 强制返回 JSON 格式
          responseSchema: getQuestionSchema(questionType),  // 使用 Schema 约束
        },
        systemInstruction: systemPrompt,
      },
      getAIRequestOptions()
    );

    const result = await genModel.generateContent(userPrompt);
    const response = result.response;
    const aiResponse = response.text();

    console.log("AI响应成功");
    console.log("AI原始响应:", aiResponse.substring(0, 500));

    // 解析AI返回的JSON（启用 JSON 模式后，返回的应该是纯 JSON）
    let questions;
    try {
      questions = JSON.parse(aiResponse.trim());

      if (!Array.isArray(questions)) {
        throw new Error("AI 返回的不是数组格式");
      }

      console.log(`成功解析 ${questions.length} 道题目`);
    } catch (parseError: any) {
      console.error("JSON解析失败:", parseError.message);
      console.error("AI原始响应:", aiResponse);

      return NextResponse.json(
        {
          ok: false,
          error: "AI返回格式错误",
          details: "AI 生成的内容无法解析，请重试。如果问题持续出现，请联系管理员。",
        },
        { status: 500 }
      );
    }

    // 验证生成的题目
    if (!Array.isArray(questions) || questions.length === 0) {
      return NextResponse.json(
        { ok: false, error: "AI未能生成有效题目" },
        { status: 500 }
      );
    }

    // 格式化题目数据
    const formattedQuestions = questions.map((q: any) => {
      // 简答题和计算题添加照片上传提示
      let explanation = q.explanation;
      if (questionType === "short_answer" || questionType === "calculation") {
        explanation = explanation + "\n\n提示: 请将解答过程拍照上传到附件";
      }

      // 处理选择题options格式
      let formattedOptions = null;
      if (questionType === "choice" && q.options) {
        if (Array.isArray(q.options)) {
          // 检查是否为旧格式 ["A. 选项1", "B. 选项2", ...]
          if (typeof q.options[0] === 'string') {
            console.warn("检测到旧格式选项，正在转换...");
            // 转换为新格式
            const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
            formattedOptions = q.options.map((opt: string, index: number) => {
              const match = opt.match(/^([A-Z])[.\s]*(.*)/);
              const label = match ? match[1] : labels[index];
              const text = match ? match[2].trim() : opt;
              const isCorrect = label === q.correctAnswer || text === q.correctAnswer;

              return {
                label,
                text,
                isCorrect
              };
            });
          } else if (typeof q.options[0] === 'object' && 'label' in q.options[0] && 'text' in q.options[0]) {
            // 已经是新格式，直接使用
            formattedOptions = q.options;
          } else {
            console.error("未知的options格式:", q.options[0]);
            formattedOptions = q.options;
          }
        }
      }

      return {
        type: questionType,
        question: q.question,
        options: formattedOptions,
        correctAnswer: q.correctAnswer,
        explanation: explanation,
        difficulty: q.difficulty || difficulty,
        tags: Array.isArray(q.tags) ? q.tags : [],
        sectionId: sectionId,
        usageMode: "both", // 默认既可用于练习也可用于考试
      };
    });

    console.log(`成功生成 ${formattedQuestions.length} 道题目`);

    // 检查生成数量是否符合要求
    const generatedCount = formattedQuestions.length;
    let warning: string | null = null;
    if (generatedCount < count) {
      warning = `要求生成 ${count} 道题，实际生成 ${generatedCount} 道。可以再次点击生成补充。`;
      console.warn(`${warning}`);
    }

    return NextResponse.json({
      ok: true,
      questions: formattedQuestions,
      warning,
      metadata: {
        sectionName: section.name,
        moduleName: section.module.name,
        courseName: section.module.course.name,
        questionType: questionTypeLabels[questionType],
        difficulty: difficultyLabels[difficulty],
        requestedCount: count,
        actualCount: generatedCount,
      },
    });
  } catch (error: any) {
    console.error("AI生成题目失败:", error);
    return NextResponse.json(
      {
        ok: false,
        error: error.message || "生成题目失败",
        details: error.toString(),
      },
      { status: 500 }
    );
  }
}
