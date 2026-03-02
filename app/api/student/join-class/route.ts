import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

/**
 * POST /api/student/join-class
 * 学生通过班级代码加入班级
 */
export async function POST(req: Request) {
  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
  }

  if (me.activeRole !== "student") {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const userId = me.id;

  try {
    const body = await req.json();
    const code = body.code?.trim().toUpperCase();

    if (!code) {
      return NextResponse.json({ ok: false, error: "请输入班级代码" }, { status: 400 });
    }

    const classData = await prisma.class.findUnique({
      where: { code },
      include: {
        teacher: {
          select: {
            email: true,
          },
        },
      },
    });

    if (!classData) {
      return NextResponse.json({ ok: false, error: "班级代码不存在" }, { status: 404 });
    }

    if (classData.archived) {
      return NextResponse.json({ ok: false, error: "该班级已归档" }, { status: 400 });
    }

    const student = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        studentClassId: true,
      },
    });

    if (!student) {
      return NextResponse.json({ ok: false, error: "用户不存在" }, { status: 404 });
    }

    if (student.studentClassId) {
      if (student.studentClassId === classData.id) {
        return NextResponse.json({ ok: false, error: "你已经在这个班级中了" }, { status: 400 });
      } else {
        return NextResponse.json({ 
          ok: false, 
          error: "你已经加入了其他班级，一个学生只能加入一个班级" 
        }, { status: 400 });
      }
    }

    await prisma.user.update({
      where: { id: userId },
      data: {
        studentClassId: classData.id,
      },
    });

    return NextResponse.json({
      ok: true,
      message: "成功加入班级",
      class: {
        id: classData.id,
        name: classData.name,
        teacherEmail: classData.teacher.email,
      },
    });
  } catch (error: any) {
    console.error("加入班级失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "加入班级失败" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/student/join-class
 * 获取学生当前的班级信息
 */
export async function GET() {
  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
  }

  if (me.activeRole !== "student") {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const userId = me.id;

  try {
    const student = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        studentClass: {
          include: {
            teacher: {
              select: {
                email: true,
              },
            },
          },
        },
      },
    });

    if (!student) {
      return NextResponse.json({ ok: false, error: "用户不存在" }, { status: 404 });
    }

    if (!student.studentClass) {
      return NextResponse.json({ ok: true, hasClass: false });
    }

    return NextResponse.json({
      ok: true,
      hasClass: true,
      class: {
        id: student.studentClass.id,
        name: student.studentClass.name,
        code: student.studentClass.code,
        teacherEmail: student.studentClass.teacher.email,
      },
    });
  } catch (error: any) {
    console.error("获取班级信息失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "获取失败" },
      { status: 500 }
    );
  }
}