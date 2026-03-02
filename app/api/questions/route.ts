import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentTaskTeacher } from "@/lib/auth";

// GET /api/questions - 获取题目列表
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const sectionId = searchParams.get("sectionId");
    const type = searchParams.get("type");
    const usageMode = searchParams.get("usageMode");
    const difficulty = searchParams.get("difficulty");
    const status = searchParams.get("status") || "active";
    const reviewStatus = searchParams.get("reviewStatus");

    const questions = await prisma.question.findMany({
      where: {
        ...(sectionId && { sectionId }),
        ...(type && { type }),
        ...(usageMode && { usageMode }),
        ...(difficulty && { difficulty: parseInt(difficulty) }),
        ...(reviewStatus && { reviewStatus }),
        status,
      },
      include: {
        section: {
          select: {
            id: true,
            name: true,
            module: {
              select: {
                id: true,
                name: true,
                course: {
                  select: {
                    id: true,
                    name: true,
                    subject: true,
                  },
                },
              },
            },
          },
        },
        createdBy: {
          select: {
            name: true,
            email: true,
          },
        },
        reviewedBy: {
          select: {
            name: true,
            email: true,
          },
        },
        _count: {
          select: {
            attempts: true,
            feedback: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    // 解析 JSON 字段
    const questionsData = questions.map((q) => ({
      ...q,
      questionMedia: q.questionMedia ? JSON.parse(q.questionMedia) : null,
      options: q.options ? JSON.parse(q.options) : null,
      tags: q.tags ? JSON.parse(q.tags) : null,
    }));

    return NextResponse.json({
      ok: true,
      questions: questionsData,
    });
  } catch (error: any) {
    console.error("获取题目失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// POST /api/questions - 创建新题目
export async function POST(req: Request) {
  try {
    const session = await getCurrentTaskTeacher();

    if (!session?.user) {
      return NextResponse.json(
        { ok: false, error: "未授权" },
        { status: 401 }
      );
    }

    const user = session.user;

    if (!user || !user.taskTeacher) {
      return NextResponse.json(
        { ok: false, error: "只有任务教师可以创建题目" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      sectionId,
      type,
      usageMode,
      question,
      questionMedia,
      options,
      correctAnswer,
      answerFormat,
      explanation,
      difficulty,
      tags,
      estimatedTime,
      aiGenerated,
    } = body;

    if (!type || !question) {
      return NextResponse.json(
        { ok: false, error: "题目类型和题目内容为必填项" },
        { status: 400 }
      );
    }

    // 验证题目类型
    const validTypes = ["choice", "fill_blank", "short_answer", "calculation", "essay"];
    if (!validTypes.includes(type)) {
      return NextResponse.json(
        { ok: false, error: `无效的题目类型。有效类型: ${validTypes.join(", ")}` },
        { status: 400 }
      );
    }

    // 验证使用模式
    const validUsageModes = ["flash_card", "formal_assignment", "both"];
    if (usageMode && !validUsageModes.includes(usageMode)) {
      return NextResponse.json(
        { ok: false, error: `无效的使用模式。有效模式: ${validUsageModes.join(", ")}` },
        { status: 400 }
      );
    }

    // 选择题必须有选项
    if (type === "choice" && !options) {
      return NextResponse.json(
        { ok: false, error: "选择题必须提供选项" },
        { status: 400 }
      );
    }

    // 处理选择题options格式 - 确保统一为对象数组格式
    let formattedOptions = options;
    if (type === "choice" && options && Array.isArray(options)) {
      // 检查是否为旧格式字符串数组
      if (typeof options[0] === 'string') {
        console.warn("⚠️ 检测到旧格式选项（字符串数组），正在转换为新格式...");
        const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
        formattedOptions = options.map((opt: string, index: number) => {
          const match = opt.match(/^([A-Z])[.\s]*(.*)/);
          const label = match ? match[1] : labels[index];
          const text = match ? match[2].trim() : opt;

          // 从correctAnswer判断是否正确
          const isCorrect = correctAnswer && (
            label.trim().toUpperCase() === correctAnswer.trim().toUpperCase() ||
            text.trim() === correctAnswer.trim()
          );

          return {
            label,
            text,
            isCorrect: isCorrect || false
          };
        });
        console.log("✅ 已转换选项格式:", JSON.stringify(formattedOptions));
      } else if (typeof options[0] === 'object' && 'label' in options[0] && 'text' in options[0]) {
        // 已经是新格式，直接使用
        formattedOptions = options;
      } else {
        console.warn("⚠️ 未知的options格式:", options[0]);
      }
    }

    const questionData = await prisma.question.create({
      data: {
        sectionId: sectionId || null,
        type,
        usageMode: usageMode || "both",
        question,
        questionMedia: questionMedia ? JSON.stringify(questionMedia) : null,
        options: formattedOptions ? JSON.stringify(formattedOptions) : null,
        correctAnswer,
        answerFormat,
        explanation,
        difficulty: difficulty || 2,
        tags: tags ? JSON.stringify(tags) : null,
        estimatedTime,
        aiGenerated: aiGenerated || false,
        createdById: user.taskTeacher.id,
      },
      include: {
        section: {
          select: {
            id: true,
            name: true,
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
        },
        createdBy: {
          select: {
            name: true,
            email: true,
          },
        },
      },
    });

    // 解析 JSON 字段
    const questionResult = {
      ...questionData,
      questionMedia: questionData.questionMedia
        ? JSON.parse(questionData.questionMedia)
        : null,
      options: questionData.options ? JSON.parse(questionData.options) : null,
      tags: questionData.tags ? JSON.parse(questionData.tags) : null,
    };

    return NextResponse.json({
      ok: true,
      question: questionResult,
    });
  } catch (error: any) {
    console.error("创建题目失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
