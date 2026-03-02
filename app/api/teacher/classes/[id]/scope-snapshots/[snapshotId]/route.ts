import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { ScopeSnapshotStatus } from "@prisma/client";

// 检查班级和快照访问权限
async function checkAccess(classId: string, snapshotId: string, userId: string, taskTeacherId: string | null, isAdmin: boolean) {
  const classData = await prisma.class.findUnique({
    where: { id: classId },
    select: {
      id: true,
      teacherId: true,
      taskTeachers: {
        select: { taskTeacherId: true }
      }
    }
  });

  if (!classData) {
    return { error: "班级不存在", status: 404 };
  }

  const isOwner = classData.teacherId === userId;
  const isCollaborator = taskTeacherId && classData.taskTeachers.some(
    t => t.taskTeacherId === taskTeacherId
  );

  if (!isOwner && !isCollaborator && !isAdmin) {
    return { error: "无权访问此班级", status: 403 };
  }

  const snapshot = await prisma.learnableScopeSnapshot.findUnique({
    where: { id: snapshotId },
    include: {
      createdBy: {
        select: { id: true, name: true, email: true }
      },
      items: {
        include: {
          section: {
            select: {
              id: true,
              name: true,
              description: true,
              module: {
                select: {
                  id: true,
                  name: true,
                  course: {
                    select: {
                      id: true,
                      name: true,
                      subject: true
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  });

  if (!snapshot || snapshot.classId !== classId) {
    return { error: "快照不存在或不属于此班级", status: 404 };
  }

  return { classData, snapshot };
}

// GET - 获取快照详情
export async function GET(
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

    const accessCheck = await checkAccess(id, snapshotId, me.id, me.taskTeacher?.id || null, me.activeRole === "admin");
    if (accessCheck.error) {
      return NextResponse.json({ ok: false, error: accessCheck.error }, { status: accessCheck.status });
    }

    const { snapshot } = accessCheck;

    return NextResponse.json({
      ok: true,
      snapshot: {
        id: snapshot!.id,
        effectiveAt: snapshot!.effectiveAt,
        status: snapshot!.status,
        note: snapshot!.note,
        createdAt: snapshot!.createdAt,
        createdBy: snapshot!.createdBy,
        items: snapshot!.items.map(item => ({
          id: item.id,
          section: {
            id: item.section.id,
            name: item.section.name,
            description: item.section.description,
            moduleName: item.section.module.name,
            courseName: item.section.module.course.name,
            subject: item.section.module.course.subject
          }
        }))
      }
    });
  } catch (error: any) {
    console.error("获取快照详情失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// PATCH - 更新快照（只能更新 note 和添加/删除 items，状态通过 activate API 修改）
export async function PATCH(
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
    const body = await req.json();
    const { note, addSectionIds, removeSectionIds, effectiveAt } = body;

    const accessCheck = await checkAccess(id, snapshotId, me.id, me.taskTeacher?.id || null, me.activeRole === "admin");
    if (accessCheck.error) {
      return NextResponse.json({ ok: false, error: accessCheck.error }, { status: accessCheck.status });
    }

    const { snapshot } = accessCheck;

    // 只有 DRAFT 状态的快照可以修改内容
    if (snapshot!.status !== ScopeSnapshotStatus.DRAFT) {
      // 非 DRAFT 状态只能修改 note
      if (addSectionIds?.length || removeSectionIds?.length) {
        return NextResponse.json(
          { ok: false, error: "只有草稿状态的快照可以修改内容" },
          { status: 400 }
        );
      }
    }

    // 构建更新数据
    const updateData: any = {};
    if (note !== undefined) {
      updateData.note = note;
    }
    if (effectiveAt && snapshot!.status === ScopeSnapshotStatus.DRAFT) {
      updateData.effectiveAt = new Date(effectiveAt);
    }

    // 更新快照基本信息
    if (Object.keys(updateData).length > 0) {
      await prisma.learnableScopeSnapshot.update({
        where: { id: snapshotId },
        data: updateData
      });
    }

    // 添加 sections
    if (addSectionIds?.length && snapshot!.status === ScopeSnapshotStatus.DRAFT) {
      // 验证 sections
      const validSections = await prisma.section.findMany({
        where: {
          id: { in: addSectionIds },
          status: "active"
        },
        select: { id: true }
      });

      const validIds = validSections.map(s => s.id);
      const existingIds = new Set(snapshot!.items.map(item => item.section.id));

      // 过滤掉已存在的
      const newIds = validIds.filter(id => !existingIds.has(id));

      if (newIds.length > 0) {
        await prisma.learnableScopeItem.createMany({
          data: newIds.map(sectionId => ({
            snapshotId,
            sectionId
          }))
        });
      }
    }

    // 删除 sections
    if (removeSectionIds?.length && snapshot!.status === ScopeSnapshotStatus.DRAFT) {
      await prisma.learnableScopeItem.deleteMany({
        where: {
          snapshotId,
          sectionId: { in: removeSectionIds }
        }
      });
    }

    // 返回更新后的快照
    const updated = await prisma.learnableScopeSnapshot.findUnique({
      where: { id: snapshotId },
      include: {
        createdBy: {
          select: { id: true, name: true, email: true }
        },
        _count: {
          select: { items: true }
        }
      }
    });

    return NextResponse.json({
      ok: true,
      snapshot: {
        id: updated!.id,
        effectiveAt: updated!.effectiveAt,
        status: updated!.status,
        note: updated!.note,
        createdAt: updated!.createdAt,
        createdBy: updated!.createdBy,
        sectionCount: updated!._count.items
      }
    });
  } catch (error: any) {
    console.error("更新快照失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// DELETE - 删除快照（只能删除 DRAFT 状态的）
export async function DELETE(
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

    const accessCheck = await checkAccess(id, snapshotId, me.id, me.taskTeacher?.id || null, me.activeRole === "admin");
    if (accessCheck.error) {
      return NextResponse.json({ ok: false, error: accessCheck.error }, { status: accessCheck.status });
    }

    const { snapshot } = accessCheck;

    // 只有 DRAFT 状态可以删除
    if (snapshot!.status !== ScopeSnapshotStatus.DRAFT) {
      return NextResponse.json(
        { ok: false, error: "只能删除草稿状态的快照" },
        { status: 400 }
      );
    }

    // 删除快照（级联删除 items）
    await prisma.learnableScopeSnapshot.delete({
      where: { id: snapshotId }
    });

    return NextResponse.json({
      ok: true,
      message: "快照已删除"
    });
  } catch (error: any) {
    console.error("删除快照失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
