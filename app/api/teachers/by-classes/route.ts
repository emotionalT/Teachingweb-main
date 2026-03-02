import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, hasAnyRole } from "@/lib/auth";

// GET /api/teachers/by-classes - 根据班级获取教师列表（用于内部公告选择）
export async function GET(req: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ ok: false, error: "未授权" }, { status: 401 });
    }

    // 检查权限：只有教师可以发送内部公告
    const isTeacher = hasAnyRole(currentUser, ["task_teacher", "in_class_teacher"]);
    if (!isTeacher) {
      return NextResponse.json(
        { ok: false, error: "没有权限" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const classIdsParam = searchParams.get("classIds");
    const search = searchParams.get("search");

    // 如果指定了班级，按班级筛选教师
    let classIds: string[] = [];
    if (classIdsParam) {
      classIds = classIdsParam.split(",").filter((id) => id.trim());
    }

    // 构建查询条件
    const whereCondition: any = {
      roles: {
        some: {
          role: { in: ["task_teacher", "in_class_teacher"] },
          isActive: true,
        },
      },
      status: "active",
      id: { not: currentUser.id }, // 排除自己
    };

    // 搜索条件
    if (search) {
      whereCondition.OR = [
        { email: { contains: search, mode: "insensitive" } },
        { name: { contains: search, mode: "insensitive" } },
      ];
    }

    // 班级筛选
    if (classIds.length > 0) {
      whereCondition.OR = [
        // 随堂教师
        {
          inClassTeacher: {
            classId: { in: classIds },
          },
        },
        // 任务教师（通过 ClassTaskTeacher 关联）
        {
          taskTeacher: {
            joinedClasses: {
              some: {
                classId: { in: classIds },
              },
            },
          },
        },
        // 班级创建者
        {
          teacherClasses: {
            some: {
              id: { in: classIds },
            },
          },
        },
      ];
    }

    const teachers = await prisma.user.findMany({
      where: whereCondition,
      select: {
        id: true,
        email: true,
        name: true,
        roles: {
          where: {
            role: { in: ["task_teacher", "in_class_teacher"] },
            isActive: true,
          },
          select: {
            role: true,
          },
        },
        inClassTeacher: {
          select: {
            id: true,
            classId: true,
            class: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        taskTeacher: {
          select: {
            id: true,
            joinedClasses: {
              select: {
                class: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { name: "asc" },
      take: 50,
    });

    // 格式化返回数据
    const formattedTeachers = teachers.map((teacher) => {
      const roles = teacher.roles.map((r) => r.role);
      const classes: { id: string; name: string }[] = [];

      // 收集随堂教师的班级
      if (teacher.inClassTeacher?.class) {
        classes.push({
          id: teacher.inClassTeacher.class.id,
          name: teacher.inClassTeacher.class.name,
        });
      }

      // 收集任务教师的班级
      if (teacher.taskTeacher?.joinedClasses) {
        for (const jc of teacher.taskTeacher.joinedClasses) {
          if (!classes.find((c) => c.id === jc.class.id)) {
            classes.push({
              id: jc.class.id,
              name: jc.class.name,
            });
          }
        }
      }

      return {
        id: teacher.id,
        email: teacher.email,
        name: teacher.name,
        roles,
        classes,
      };
    });

    return NextResponse.json({
      ok: true,
      teachers: formattedTeachers,
    });
  } catch (error: any) {
    console.error("获取教师列表失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "获取教师列表失败" },
      { status: 500 }
    );
  }
}
