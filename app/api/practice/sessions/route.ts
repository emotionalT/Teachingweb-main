import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentTaskTeacher } from "@/lib/auth";

// GET /api/practice/sessions - 获取练习会话列表
export async function GET(req: Request) {
  try {
    const session = await getCurrentTaskTeacher();

    if (!session?.user) {
      return NextResponse.json(
        { ok: false, error: "未授权" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");
    const sectionId = searchParams.get("sectionId");
    const type = searchParams.get("type");
    const status = searchParams.get("status");

    // 如果没有指定用户ID,使用当前用户
    const targetUserId = userId || session.user.id;

    const sessions = await prisma.practiceSession.findMany({
      where: {
        studentId: targetUserId,
        ...(sectionId && { sectionId }),
        ...(type && { type }),
        ...(status && { status }),
      },
      include: {
        set: {
          select: {
            id: true,
            name: true,
            type: true,
          },
        },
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
        _count: {
          select: {
            attempts: true,
          },
        },
      },
      orderBy: {
        startedAt: "desc",
      },
    });

    // 解析 JSON 字段
    const sessionsData = sessions.map((s) => ({
      ...s,
      configSnapshot: s.configSnapshot ? JSON.parse(s.configSnapshot) : null,
    }));

    return NextResponse.json({
      ok: true,
      sessions: sessionsData,
    });
  } catch (error: any) {
    console.error("获取练习会话失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// POST /api/practice/sessions - 创建新练习会话(学生开始练习)
export async function POST(req: Request) {
  try {
    const session = await getCurrentTaskTeacher();

    if (!session?.user) {
      return NextResponse.json(
        { ok: false, error: "未授权" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const { setId, sectionId, type, mode, config } = body;

    if (!type) {
      return NextResponse.json(
        { ok: false, error: "练习类型为必填项" },
        { status: 400 }
      );
    }

    // 验证类型
    const validTypes = ["flash_quiz", "practice"];
    if (!validTypes.includes(type)) {
      return NextResponse.json(
        { ok: false, error: `无效的练习类型。有效类型: ${validTypes.join(", ")}` },
        { status: 400 }
      );
    }

    // 获取题目列表
    let questions: Awaited<ReturnType<typeof prisma.question.findMany>> = [];
    if (setId) {
      // 从题单获取题目
      const questionSet = await prisma.questionSet.findUnique({
        where: { id: setId },
        include: {
          questions: {
            include: {
              question: true,
            },
            orderBy: {
              order: "asc",
            },
          },
        },
      });

      if (!questionSet) {
        return NextResponse.json(
          { ok: false, error: "题单不存在" },
          { status: 404 }
        );
      }

      questions = questionSet.questions.map((item) => item.question);
    } else if (sectionId && config) {
      // 根据配置从小节中选择题目
      const { difficulty, questionTypes, count } = config;

      const whereClause: any = {
        sectionId,
        status: "active",
      };

      if (difficulty && Array.isArray(difficulty)) {
        whereClause.difficulty = { in: difficulty };
      }

      if (questionTypes && Array.isArray(questionTypes)) {
        whereClause.type = { in: questionTypes };
      }

      // 如果是快速测验,只选择适合的题目
      if (type === "flash_quiz") {
        whereClause.usageMode = { in: ["flash_card", "both"] };
      }

      questions = await prisma.question.findMany({
        where: whereClause,
        take: count || 10,
        orderBy: {
          createdAt: "desc",
        },
      });
    } else {
      return NextResponse.json(
        { ok: false, error: "必须提供题单ID或小节ID及配置" },
        { status: 400 }
      );
    }

    if (questions.length === 0) {
      return NextResponse.json(
        { ok: false, error: "没有找到符合条件的题目" },
        { status: 404 }
      );
    }

    // 创建练习会话
    const practiceSession = await prisma.practiceSession.create({
      data: {
        studentId: session.user.id!,
        setId: setId || null,
        sectionId: sectionId || null,
        type,
        mode: mode || "self_initiated",
        configSnapshot: config ? JSON.stringify(config) : null,
        totalQuestions: questions.length,
      },
      include: {
        set: {
          select: {
            id: true,
            name: true,
            type: true,
          },
        },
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
      },
    });

    // 返回会话信息和题目列表
    return NextResponse.json({
      ok: true,
      session: {
        ...practiceSession,
        configSnapshot: practiceSession.configSnapshot
          ? JSON.parse(practiceSession.configSnapshot)
          : null,
      },
      questions: questions.map((q) => ({
        id: q.id,
        type: q.type,
        question: q.question,
        questionMedia: q.questionMedia ? JSON.parse(q.questionMedia) : null,
        options: q.options ? JSON.parse(q.options) : null,
        difficulty: q.difficulty,
        estimatedTime: q.estimatedTime,
      })),
    });
  } catch (error: any) {
    console.error("创建练习会话失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
