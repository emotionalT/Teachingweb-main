import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { ScopeSnapshotStatus } from "@prisma/client";

// 检查班级访问权限
async function checkClassAccess(classId: string, userId: string, taskTeacherId: string | null, isAdmin: boolean) {
  const classData = await prisma.class.findUnique({
    where: { id: classId },
    select: {
      id: true,
      name: true,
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

  return { classData };
}

// GET - 列出班级的所有快照
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    if (me.activeRole !== "task_teacher" && me.activeRole !== "admin") {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") as ScopeSnapshotStatus | null;

    // 检查权限
    const accessCheck = await checkClassAccess(id, me.id, me.taskTeacher?.id || null, me.activeRole === "admin");
    if (accessCheck.error) {
      return NextResponse.json({ ok: false, error: accessCheck.error }, { status: accessCheck.status });
    }

    // 获取快照列表
    const snapshots = await prisma.learnableScopeSnapshot.findMany({
      where: {
        classId: id,
        ...(status ? { status } : {})
      },
      include: {
        createdBy: {
          select: { id: true, name: true, email: true }
        },
        _count: {
          select: { items: true }
        }
      },
      orderBy: [
        { status: "asc" }, // DRAFT 优先显示
        { effectiveAt: "desc" }
      ]
    });

    return NextResponse.json({
      ok: true,
      snapshots: snapshots.map(s => ({
        id: s.id,
        effectiveAt: s.effectiveAt,
        status: s.status,
        note: s.note,
        createdAt: s.createdAt,
        createdBy: s.createdBy,
        sectionCount: s._count.items
      }))
    });
  } catch (error: any) {
    console.error("获取快照列表失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// POST - 创建新快照
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    if (me.activeRole !== "task_teacher" && me.activeRole !== "admin") {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const { sectionIds: inputSectionIds, note, effectiveAt, status, mode = "replace" } = body;

    // 检查权限
    const accessCheck = await checkClassAccess(id, me.id, me.taskTeacher?.id || null, me.activeRole === "admin");
    if (accessCheck.error) {
      return NextResponse.json({ ok: false, error: accessCheck.error }, { status: accessCheck.status });
    }

    // 验证 sectionIds
    if (!Array.isArray(inputSectionIds)) {
      return NextResponse.json(
        { ok: false, error: "sectionIds 必须是数组" },
        { status: 400 }
      );
    }

    // 如果是 add 模式且状态为 ACTIVE，合并现有激活快照的 sections
    let sectionIds = [...inputSectionIds];
    if (mode === "add" && status === "ACTIVE") {
      const currentActiveSnapshot = await prisma.learnableScopeSnapshot.findFirst({
        where: {
          classId: id,
          status: ScopeSnapshotStatus.ACTIVE
        },
        include: {
          items: {
            select: { sectionId: true }
          }
        }
      });

      if (currentActiveSnapshot) {
        const existingSectionIds = currentActiveSnapshot.items.map(item => item.sectionId);
        // 合并并去重
        const mergedSet = new Set([...existingSectionIds, ...inputSectionIds]);
        sectionIds = Array.from(mergedSet);
      }
    }

    // 验证所有 section 存在且为 active
    if (sectionIds.length > 0) {
      const validSections = await prisma.section.findMany({
        where: {
          id: { in: sectionIds },
          status: "active"
        },
        select: { id: true }
      });

      const validIds = new Set(validSections.map(s => s.id));
      const invalidIds = sectionIds.filter(sid => !validIds.has(sid));

      if (invalidIds.length > 0) {
        return NextResponse.json(
          { ok: false, error: `以下 Section ID 无效或已归档: ${invalidIds.join(", ")}` },
          { status: 400 }
        );
      }
    }

    // 创建快照
    const snapshot = await prisma.learnableScopeSnapshot.create({
      data: {
        classId: id,
        createdById: me.id,
        note: note || null,
        effectiveAt: effectiveAt ? new Date(effectiveAt) : new Date(),
        status: status === "ACTIVE" ? ScopeSnapshotStatus.ACTIVE : ScopeSnapshotStatus.DRAFT,
        items: {
          create: sectionIds.map((sectionId: string) => ({
            sectionId
          }))
        }
      },
      include: {
        createdBy: {
          select: { id: true, name: true, email: true }
        },
        items: {
          include: {
            section: {
              select: { id: true, name: true }
            }
          }
        }
      }
    });

    // 如果是 ACTIVE 状态，归档之前的 ACTIVE 快照
    if (snapshot.status === ScopeSnapshotStatus.ACTIVE) {
      await prisma.learnableScopeSnapshot.updateMany({
        where: {
          classId: id,
          status: ScopeSnapshotStatus.ACTIVE,
          id: { not: snapshot.id }
        },
        data: {
          status: ScopeSnapshotStatus.ARCHIVED
        }
      });
    }

    return NextResponse.json({
      ok: true,
      snapshot: {
        id: snapshot.id,
        effectiveAt: snapshot.effectiveAt,
        status: snapshot.status,
        note: snapshot.note,
        createdAt: snapshot.createdAt,
        createdBy: snapshot.createdBy,
        items: snapshot.items.map(item => ({
          id: item.id,
          sectionId: item.sectionId,
          sectionName: item.section.name
        }))
      }
    });
  } catch (error: any) {
    console.error("创建快照失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
