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

// 获取格式化的章节数据
async function getFormattedSections(snapshotId: string) {
  const snapshot = await prisma.learnableScopeSnapshot.findUnique({
    where: { id: snapshotId },
    include: {
      items: {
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

  if (!snapshot) return [];

  return snapshot.items.map(item => ({
    id: item.section.id,
    name: item.section.name,
    moduleId: item.section.module.id,
    moduleName: item.section.module.name,
    courseId: item.section.module.course.id,
    courseName: item.section.module.course.name,
    subject: item.section.module.course.subject
  }));
}

// POST - 从学习范围移除章节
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
    const { sectionIds } = body;

    // 检查权限
    const accessCheck = await checkClassAccess(id, me.id, me.taskTeacher?.id || null, me.activeRole === "admin");
    if (accessCheck.error) {
      return NextResponse.json({ ok: false, error: accessCheck.error }, { status: accessCheck.status });
    }

    // 验证 sectionIds
    if (!Array.isArray(sectionIds) || sectionIds.length === 0) {
      return NextResponse.json(
        { ok: false, error: "sectionIds 必须是非空数组" },
        { status: 400 }
      );
    }

    // 查找 ACTIVE 快照
    const activeSnapshot = await prisma.learnableScopeSnapshot.findFirst({
      where: {
        classId: id,
        status: ScopeSnapshotStatus.ACTIVE
      }
    });

    if (!activeSnapshot) {
      return NextResponse.json({
        ok: true,
        sections: []
      });
    }

    // 删除指定的 items
    await prisma.learnableScopeItem.deleteMany({
      where: {
        snapshotId: activeSnapshot.id,
        sectionId: { in: sectionIds }
      }
    });

    // 返回更新后的列表
    const sections = await getFormattedSections(activeSnapshot.id);

    return NextResponse.json({
      ok: true,
      sections
    });
  } catch (error: any) {
    console.error("移除学习范围失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
