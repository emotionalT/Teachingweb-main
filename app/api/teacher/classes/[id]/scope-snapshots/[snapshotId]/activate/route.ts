import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { ScopeSnapshotStatus } from "@prisma/client";

// POST - 激活快照
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string; snapshotId: string }> }
) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    if (me.activeRole !== "task_teacher" && me.activeRole !== "admin") {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const { id, snapshotId } = await params;

    // 检查班级权限
    const classData = await prisma.class.findUnique({
      where: { id },
      select: {
        id: true,
        teacherId: true,
        taskTeachers: {
          select: { taskTeacherId: true }
        }
      }
    });

    if (!classData) {
      return NextResponse.json({ ok: false, error: "班级不存在" }, { status: 404 });
    }

    const isOwner = classData.teacherId === me.id;
    const isCollaborator = me.taskTeacher && classData.taskTeachers.some(
      t => t.taskTeacherId === me.taskTeacher!.id
    );
    const isAdmin = me.activeRole === "admin";

    if (!isOwner && !isCollaborator && !isAdmin) {
      return NextResponse.json({ ok: false, error: "无权访问此班级" }, { status: 403 });
    }

    // 获取要激活的快照
    const snapshot = await prisma.learnableScopeSnapshot.findUnique({
      where: { id: snapshotId },
      include: {
        _count: {
          select: { items: true }
        }
      }
    });

    if (!snapshot || snapshot.classId !== id) {
      return NextResponse.json({ ok: false, error: "快照不存在或不属于此班级" }, { status: 404 });
    }

    // 检查快照状态
    if (snapshot.status === ScopeSnapshotStatus.ACTIVE) {
      return NextResponse.json({ ok: false, error: "该快照已经是激活状态" }, { status: 400 });
    }

    if (snapshot.status === ScopeSnapshotStatus.ARCHIVED) {
      return NextResponse.json({ ok: false, error: "已归档的快照不能激活" }, { status: 400 });
    }

    // 检查是否有内容
    if (snapshot._count.items === 0) {
      return NextResponse.json({ ok: false, error: "快照没有任何内容，无法激活" }, { status: 400 });
    }

    // 使用事务：归档当前 ACTIVE 快照，激活新快照
    const result = await prisma.$transaction(async (tx) => {
      // 归档当前 ACTIVE 快照
      await tx.learnableScopeSnapshot.updateMany({
        where: {
          classId: id,
          status: ScopeSnapshotStatus.ACTIVE
        },
        data: {
          status: ScopeSnapshotStatus.ARCHIVED
        }
      });

      // 激活新快照
      const activated = await tx.learnableScopeSnapshot.update({
        where: { id: snapshotId },
        data: {
          status: ScopeSnapshotStatus.ACTIVE,
          effectiveAt: new Date()
        },
        include: {
          createdBy: {
            select: { id: true, name: true, email: true }
          },
          _count: {
            select: { items: true }
          }
        }
      });

      return activated;
    });

    return NextResponse.json({
      ok: true,
      snapshot: {
        id: result.id,
        effectiveAt: result.effectiveAt,
        status: result.status,
        note: result.note,
        createdAt: result.createdAt,
        createdBy: result.createdBy,
        sectionCount: result._count.items
      },
      message: "快照已激活，学生现在可以访问新的学习范围"
    });
  } catch (error: any) {
    console.error("激活快照失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
