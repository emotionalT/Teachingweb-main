import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// 生成6位随机班级代码
function generateClassCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 去掉容易混淆的字符
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

/**
 * GET /api/teacher/classes
 * 获取教师创建的所有班级和加入的协作班级
 */
export async function GET(req: Request) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    // 检查是否是任务教师或管理员
    if (me.activeRole !== "task_teacher" && me.activeRole !== "admin") {
      return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
    }

    const url = new URL(req.url);
    const archived = url.searchParams.get("archived") === "1";

    const taskTeacherId = me.taskTeacher?.id;

    // 获取创建的班级
    const ownedClasses = await prisma.class.findMany({
      where: {
        teacherId: me.id,
        archived,
      },
      include: {
        _count: {
          select: {
            students: true,
          },
        },
      },
      orderBy: [{ createdAt: "desc" }],
    });

    // 标记为创建者
    const ownedClassesWithRole = ownedClasses.map(c => ({
      ...c,
      isOwner: true,
    }));

    // 获取加入的协作班级
    let joinedClasses: typeof ownedClassesWithRole = [];
    if (taskTeacherId) {
      const joinedRelations = await prisma.classTaskTeacher.findMany({
        where: {
          taskTeacherId,
          class: { archived },
        },
        include: {
          class: {
            include: {
              _count: {
                select: {
                  students: true,
                },
              },
            },
          },
        },
        orderBy: [{ joinedAt: "desc" }],
      });

      joinedClasses = joinedRelations.map(r => ({
        ...r.class,
        isOwner: false,
      }));
    }

    // 合并并去重
    const allClasses = [...ownedClassesWithRole, ...joinedClasses];

    return NextResponse.json({ ok: true, classes: allClasses });
  } catch (error: any) {
    console.error("GET /api/teacher/classes error:", error);
    return NextResponse.json({ ok: false, error: error.message || "获取班级列表失败" }, { status: 500 });
  }
}

/**
 * POST /api/teacher/classes
 * 创建新班级
 */
export async function POST(req: Request) {
  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  // 检查是否是任务教师或管理员
  if (me.activeRole !== "task_teacher" && me.activeRole !== "admin") {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const name = body.name?.trim();

  if (!name) {
    return NextResponse.json({ ok: false, error: "缺少班级名称" }, { status: 400 });
  }

  // 生成唯一代码（如果冲突则重试）
  let code = generateClassCode();
  let attempts = 0;
  while (attempts < 10) {
    const existing = await prisma.class.findUnique({
      where: { code },
    });
    if (!existing) break;
    code = generateClassCode();
    attempts++;
  }

  if (attempts >= 10) {
    return NextResponse.json({ ok: false, error: "生成班级代码失败，请重试" }, { status: 500 });
  }

  const newClass = await prisma.class.create({
    data: {
      name,
      code,
      description: body.description?.trim() || null,
      teacherId: me.id,
      archived: false,
    },
    include: {
      _count: {
        select: {
          students: true,
        },
      },
    },
  });

  return NextResponse.json({ ok: true, class: newClass });
}