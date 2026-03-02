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

// POST - 添加章节到学习范围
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

    // 验证所有 section 存在且为 active
    const validSections = await prisma.section.findMany({
      where: {
        id: { in: sectionIds },
        status: "active"
      },
      select: { id: true }
    });

    const validIds = new Set(validSections.map(s => s.id));
    const invalidIds = sectionIds.filter((sid: string) => !validIds.has(sid));

    if (invalidIds.length > 0) {
      return NextResponse.json(
        { ok: false, error: `以下 Section ID 无效或已归档: ${invalidIds.join(", ")}` },
        { status: 400 }
      );
    }

    // 查找或创建 ACTIVE 快照
    let activeSnapshot = await prisma.learnableScopeSnapshot.findFirst({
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

    if (!activeSnapshot) {
      // 创建新的 ACTIVE 快照
      activeSnapshot = await prisma.learnableScopeSnapshot.create({
        data: {
          classId: id,
          createdById: me.id,
          status: ScopeSnapshotStatus.ACTIVE,
          effectiveAt: new Date(),
          items: {
            create: sectionIds.map((sectionId: string) => ({
              sectionId
            }))
          }
        },
        include: {
          items: {
            select: { sectionId: true }
          }
        }
      });
    } else {
      // 添加新的 sections（跳过已存在的）
      const existingIds = new Set(activeSnapshot.items.map(item => item.sectionId));
      const newSectionIds = sectionIds.filter((sid: string) => !existingIds.has(sid));

      if (newSectionIds.length > 0) {
        await prisma.learnableScopeItem.createMany({
          data: newSectionIds.map((sectionId: string) => ({
            snapshotId: activeSnapshot!.id,
            sectionId
          }))
        });
      }
    }

    // 返回更新后的列表
    const sections = await getFormattedSections(activeSnapshot.id);

    return NextResponse.json({
      ok: true,
      sections
    });
  } catch (error: any) {
    console.error("添加学习范围失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
