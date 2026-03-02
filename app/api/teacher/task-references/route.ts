import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

/**
 * POST /api/teacher/task-references
 * 创建任务引用（将任务关联到课程库内容）
 *
 * 新逻辑：
 * - sectionId: 必选，关联小节（内容块全部包含）
 * - questionSetIds: 可选，关联多个题集（多选）
 *
 * 旧逻辑（兼容）：
 * - 单独的 sectionId、contentBlockId 或 questionSetId
 */
export async function POST(req: NextRequest) {
  try {
    const me = await getCurrentUser();
    if (!me || me.role !== "task_teacher") {
      return NextResponse.json(
        { ok: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const { taskId, sectionId, contentBlockId, questionSetId, questionSetIds, teacherId } = body;

    // 验证任务存在
    const task = await prisma.task.findUnique({
      where: { id: taskId },
    });

    if (!task) {
      return NextResponse.json(
        { ok: false, error: "任务不存在" },
        { status: 404 }
      );
    }

    // 新逻辑：sectionId + 可选的 questionSetIds
    if (sectionId && Array.isArray(questionSetIds)) {
      // 创建小节引用（内容块全包含）
      const sectionRef = await prisma.taskReference.create({
        data: {
          taskId,
          sectionId,
          teacherId,
          assignedStudents: null,
        },
      });

      // 如果有选中的题集，创建题集引用
      const questionSetRefs: typeof sectionRef[] = [];
      if (questionSetIds.length > 0) {
        for (const qsId of questionSetIds) {
          const qsRef = await prisma.taskReference.create({
            data: {
              taskId,
              questionSetId: qsId,
              teacherId,
              assignedStudents: null,
            },
          });
          questionSetRefs.push(qsRef);
        }
      }

      return NextResponse.json({
        ok: true,
        references: {
          section: sectionRef,
          questionSets: questionSetRefs,
        },
      });
    }

    // 旧逻辑（兼容）：单个引用
    // 验证：至少提供一个引用
    if (!sectionId && !contentBlockId && !questionSetId) {
      return NextResponse.json(
        { ok: false, error: "必须提供至少一个引用（sectionId、contentBlockId 或 questionSetId）" },
        { status: 400 }
      );
    }

    // 验证：只能提供一个引用
    const refCount = [sectionId, contentBlockId, questionSetId].filter(Boolean).length;
    if (refCount > 1) {
      return NextResponse.json(
        { ok: false, error: "每个引用只能关联一种内容类型" },
        { status: 400 }
      );
    }

    // 创建引用
    const taskReference = await prisma.taskReference.create({
      data: {
        taskId,
        sectionId: sectionId || undefined,
        contentBlockId: contentBlockId || undefined,
        questionSetId: questionSetId || undefined,
        teacherId,
        assignedStudents: null, // 由 Assignment 表管理
      },
    });

    return NextResponse.json({
      ok: true,
      reference: taskReference,
    });
  } catch (error: any) {
    console.error("Error creating task reference:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
