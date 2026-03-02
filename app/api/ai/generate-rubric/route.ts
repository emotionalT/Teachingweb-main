import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import type { GenerateRubricInput, RubricData } from "@/lib/ai-grading/types";
import { getAIClientInstance, getAIRequestOptions, MODEL_FOR_PURPOSE } from "@/lib/ai-client";

/**
 * POST /api/ai/generate-rubric
 * AI生成评分标准(Rubric)
 */
export async function POST(req: Request) {
  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
  }

  try {
    const input: GenerateRubricInput = await req.json();
    const { taskTitle, taskDescription, totalPoints, subject, gradeLevel, exampleAnswer } = input;

    // 验证输入
    if (!taskTitle || !taskDescription || !totalPoints) {
      return NextResponse.json(
        { ok: false, error: "缺少必需参数: taskTitle, taskDescription, totalPoints" },
        { status: 400 }
      );
    }

    // 构建AI prompt
    const prompt = buildRubricGenerationPrompt({
      taskTitle,
      taskDescription,
      totalPoints,
      subject: subject || "通用作业",
      gradeLevel: gradeLevel || "中学",
      exampleAnswer,
    });

    console.log("正在生成Rubric...");
    const startTime = Date.now();

    // 调用 AI API
    const client = getAIClientInstance();
    const genModel = client.getGenerativeModel(
      {
        model: MODEL_FOR_PURPOSE.reasoning,
        generationConfig: {
          maxOutputTokens: 4000,
        },
      },
      getAIRequestOptions()
    );

    const result = await genModel.generateContent(prompt);
    const response = result.response;

    const processingTime = Date.now() - startTime;
    console.log(`Rubric生成完成, 用时: ${processingTime}ms`);

    // 提取AI响应
    const textContent = response.text();
    if (!textContent) {
      throw new Error("AI响应格式错误");
    }

    // 解析JSON响应
    console.log("AI原始响应:", textContent);

    // 尝试提取JSON (移除可能的markdown代码块标记)
    let jsonText = textContent.trim();

    // 移除markdown代码块
    if (jsonText.startsWith('```json')) {
      jsonText = jsonText.replace(/^```json\s*\n?/, '').replace(/\n?```\s*$/, '');
    } else if (jsonText.startsWith('```')) {
      jsonText = jsonText.replace(/^```\s*\n?/, '').replace(/\n?```\s*$/, '');
    }

    // 提取JSON对象
    const jsonMatch = jsonText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error("无法从响应中提取JSON:", jsonText);
      throw new Error("无法从AI响应中提取JSON");
    }

    let rubricData: RubricData;
    try {
      rubricData = JSON.parse(jsonMatch[0]);
    } catch (parseError: any) {
      console.error("JSON解析失败:", parseError.message);
      console.error("尝试解析的JSON:", jsonMatch[0]);
      throw new Error(`JSON解析失败: ${parseError.message}`);
    }

    // 验证生成的Rubric
    validateRubric(rubricData, totalPoints);

    return NextResponse.json({
      ok: true,
      rubric: rubricData,
      metadata: {
        processingTime,
        tokensUsed: response.usageMetadata?.totalTokenCount || 0,
      },
    });
  } catch (error: any) {
    console.error("生成Rubric失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "生成失败" },
      { status: 500 }
    );
  }
}

/**
 * 构建Rubric生成的Prompt
 */
function buildRubricGenerationPrompt(input: Required<Omit<GenerateRubricInput, 'exampleAnswer'>> & { exampleAnswer?: string }): string {
  return `你是一位专业的教育评估专家,需要为作业生成详细的评分标准(Rubric)。

【任务信息】
任务标题: ${input.taskTitle}
任务描述: ${input.taskDescription}
总分: ${input.totalPoints}分
学科领域: ${input.subject}
年级/难度: ${input.gradeLevel}
${input.exampleAnswer ? `\n示例答案:\n${input.exampleAnswer}` : ""}

【要求】
1. 生成3-5个评分维度(dimensions),每个维度包含:
   - name: 维度名称(简洁,8字以内)
   - points: 该维度满分(整数)
   - description: 该维度评分要点说明(1-2句话)
   - levels: 4个评分等级(从高到低),每个等级包含:
     * points: 该等级分数
     * label: 等级标签("优秀"/"良好"/"及格"/"不及格")
     * criteria: 具体评分标准(详细描述达到该等级的要求)

2. 所有维度的points之和必须等于${input.totalPoints}分

3. 评分标准要:
   - 具体可操作,避免模糊表述
   - 从学生实际提交内容(文本答案+附件)出发
   - 包含可量化的指标(如"至少3个要点"、"不少于200字")

4. 返回严格的JSON格式:

\`\`\`json
{
  "dimensions": [
    {
      "name": "内容完整性",
      "points": 40,
      "description": "回答是否覆盖所有核心要点,论述是否完整",
      "levels": [
        {
          "points": 40,
          "label": "优秀",
          "criteria": "完全覆盖所有要点(至少5个),每个要点都有详细论述和举例,逻辑清晰连贯"
        },
        {
          "points": 30,
          "label": "良好",
          "criteria": "覆盖大部分要点(3-4个),有一定论述但部分内容略显简略"
        },
        {
          "points": 20,
          "label": "及格",
          "criteria": "覆盖部分要点(2-3个),论述较为简单,缺少深入分析"
        },
        {
          "points": 10,
          "label": "不及格",
          "criteria": "要点缺失严重(少于2个)或答非所问"
        }
      ]
    },
    {
      "name": "论述深度",
      "points": 30,
      "description": "是否有深入分析、批判性思考和个人见解",
      "levels": [
        {
          "points": 30,
          "label": "优秀",
          "criteria": "有深度分析,结合实例,提出独到见解,展现批判性思维"
        },
        {
          "points": 22,
          "label": "良好",
          "criteria": "有一定分析,但深度不够,缺少创新性思考"
        },
        {
          "points": 15,
          "label": "及格",
          "criteria": "仅陈述事实,缺乏分析和个人观点"
        },
        {
          "points": 8,
          "label": "不及格",
          "criteria": "完全没有分析,仅罗列表面信息"
        }
      ]
    },
    {
      "name": "附件质量",
      "points": 30,
      "description": "上传附件的完整性、规范性和辅助说明作用",
      "levels": [
        {
          "points": 30,
          "label": "优秀",
          "criteria": "附件完整规范,与文字答案紧密配合,有效支撑论点"
        },
        {
          "points": 22,
          "label": "良好",
          "criteria": "附件基本完整,但与文字答案结合不够紧密"
        },
        {
          "points": 15,
          "label": "及格",
          "criteria": "附件存在但质量一般,对答案帮助有限"
        },
        {
          "points": 8,
          "label": "不及格",
          "criteria": "缺少附件或附件与任务无关"
        }
      ]
    }
  ],
  "totalPoints": ${input.totalPoints}
}
\`\`\`

请直接返回JSON,不要添加其他解释文字。`;
}

/**
 * 验证生成的Rubric是否合法
 */
function validateRubric(rubric: RubricData, expectedTotal: number): void {
  // 检查维度数量
  if (!rubric.dimensions || rubric.dimensions.length < 3 || rubric.dimensions.length > 5) {
    throw new Error("Rubric维度数量必须在3-5个之间");
  }

  // 检查总分
  const actualTotal = rubric.dimensions.reduce((sum, dim) => sum + dim.points, 0);
  if (actualTotal !== expectedTotal) {
    throw new Error(`Rubric总分(${actualTotal})与预期(${expectedTotal})不符`);
  }

  // 检查每个维度
  for (const dim of rubric.dimensions) {
    if (!dim.name || !dim.description || !dim.levels || dim.levels.length !== 4) {
      throw new Error(`维度"${dim.name}"格式不正确`);
    }

    // 检查等级分数递减
    for (let i = 0; i < dim.levels.length - 1; i++) {
      if (dim.levels[i].points <= dim.levels[i + 1].points) {
        throw new Error(`维度"${dim.name}"的等级分数必须递减`);
      }
    }

    // 检查最高等级分数是否等于维度满分
    if (dim.levels[0].points !== dim.points) {
      throw new Error(`维度"${dim.name}"最高等级分数(${dim.levels[0].points})必须等于维度满分(${dim.points})`);
    }
  }
}
