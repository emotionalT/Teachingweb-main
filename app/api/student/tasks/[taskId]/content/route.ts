import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

/**
 * GET /api/student/tasks/[taskId]/content
 * 获取任务的课程库引用内容（包括内容块和互动组件）
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ taskId: string }> }
) {
  try {
    const me = await getCurrentUser();
    if (!me || me.role !== "student") {
      return NextResponse.json(
        { ok: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { taskId } = await params;

    // 验证学生是否被分配了这个任务
    const assignment = await prisma.assignment.findFirst({
      where: {
        taskId: taskId,
        studentId: me.id,
      },
    });

    if (!assignment) {
      return NextResponse.json(
        { ok: false, error: "未分配此任务" },
        { status: 403 }
      );
    }

    // 获取任务的课程库引用
    const taskReferences = await prisma.taskReference.findMany({
      where: { taskId: taskId },
      include: {
        section: {
          include: {
            module: {
              include: {
                course: {
                  select: { id: true, name: true, subject: true },
                },
              },
            },
            contentBlocks: {
              where: { status: "active" },
              orderBy: { order: "asc" },
              include: {
                widgets: {
                  orderBy: { createdAt: "asc" },
                },
              },
            },
            questionSets: {
              where: { status: "active" },
              orderBy: { createdAt: "asc" },
              include: {
                questions: {
                  orderBy: { order: "asc" },
                  include: {
                    question: true,
                  },
                },
              },
            },
          },
        },
        contentBlock: {
          include: {
            section: {
              include: {
                module: {
                  include: {
                    course: {
                      select: { id: true, name: true, subject: true },
                    },
                  },
                },
              },
            },
            widgets: {
              orderBy: { createdAt: "asc" },
            },
          },
        },
        questionSet: {
          include: {
            section: {
              include: {
                module: {
                  include: {
                    course: {
                      select: { id: true, name: true, subject: true },
                    },
                  },
                },
              },
            },
            questions: {
              orderBy: { order: "asc" },
              include: {
                question: true,
              },
            },
          },
        },
      },
    });

    // 检查是否有单独的 questionSet 引用
    const hasIndividualQuestionSetRefs = taskReferences.some(
      (ref) => ref.questionSet !== null
    );

    // 处理 section 引用：如果有单独的题集引用，则 section 不包含任何题集（只显示选中的）
    const processedReferences = taskReferences.map((ref) => {
      if (ref.section && hasIndividualQuestionSetRefs) {
        // 移除所有 questionSets，只保留内容块
        return {
          ...ref,
          section: {
            ...ref.section,
            questionSets: [],
          },
        };
      }
      return ref;
    });

    return NextResponse.json({
      ok: true,
      references: processedReferences,
    });
  } catch (error: any) {
    console.error("Error fetching task content:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
