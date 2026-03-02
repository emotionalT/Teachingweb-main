import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { LearningMode, ScopeSnapshotStatus } from "@prisma/client";

// GET - 获取题目集详情（用于自学练习）
export async function GET(
  req: Request,
  { params }: { params: Promise<{ questionSetId: string }> }
) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    if (me.activeRole !== "student") {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const { questionSetId } = await params;

    // 获取学生的自学班级
    const studentClass = await prisma.class.findFirst({
      where: {
        students: {
          some: { id: me.id }
        },
        learningMode: LearningMode.SELF_STUDY
      },
      select: {
        id: true
      }
    });

    if (!studentClass) {
      return NextResponse.json(
        { ok: false, error: "您的班级未开启自学模式" },
        { status: 403 }
      );
    }

    // 获取题目集及其关联的 Section
    const questionSet = await prisma.questionSet.findUnique({
      where: { id: questionSetId },
      include: {
        section: {
          select: {
            id: true,
            name: true
          }
        },
        questions: {
          orderBy: { order: "asc" },
          include: {
            question: {
              select: {
                id: true,
                type: true,
                question: true,
                questionMedia: true,
                options: true,
                difficulty: true,
                correctAnswer: true,
                explanation: true
              }
            }
          }
        }
      }
    });

    if (!questionSet || questionSet.status !== "active") {
      return NextResponse.json(
        { ok: false, error: "题目集不存在或已归档" },
        { status: 404 }
      );
    }

    // 题目集必须关联到一个 Section
    if (!questionSet.sectionId) {
      return NextResponse.json(
        { ok: false, error: "该题目集未关联到任何 Section" },
        { status: 404 }
      );
    }

    // 检查 Section 是否在激活的快照中
    const activeSnapshot = await prisma.learnableScopeSnapshot.findFirst({
      where: {
        classId: studentClass.id,
        status: ScopeSnapshotStatus.ACTIVE,
        items: {
          some: { sectionId: questionSet.sectionId }
        }
      }
    });

    if (!activeSnapshot) {
      return NextResponse.json(
        { ok: false, error: "该题目集不在可学习范围内" },
        { status: 403 }
      );
    }

    // 获取同一 Section 下创建时间在当前题目集之后的题目集（用于"下一题"导航）
    const siblingQuestionSets = await prisma.questionSet.findMany({
      where: {
        sectionId: questionSet.sectionId,
        status: "active",
        id: { not: questionSetId },
        createdAt: { gt: questionSet.createdAt }
      },
      select: {
        id: true,
        name: true
      },
      orderBy: { createdAt: "asc" },
      take: 1 // 只取下一个
    });

    return NextResponse.json({
      ok: true,
      questionSet: {
        id: questionSet.id,
        name: questionSet.name,
        description: questionSet.description,
        section: questionSet.section,
        questions: questionSet.questions.map(qsq => ({
          id: qsq.id,
          order: qsq.order,
          question: qsq.question
        }))
      },
      siblingQuestionSets
    });
  } catch (error: any) {
    console.error("获取题目集失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
