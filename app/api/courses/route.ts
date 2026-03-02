import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentTaskTeacher } from "@/lib/auth";

// GET /api/courses - 获取所有课程
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const subject = searchParams.get("subject");
    const status = searchParams.get("status") || "active";

    const courses = await prisma.course.findMany({
      where: {
        ...(subject ? { subject } : {}),
        status,
      },
      include: {
        createdBy: {
          select: {
            name: true,
            email: true,
          },
        },
        updatedBy: {
          select: {
            name: true,
            email: true,
          },
        },
        _count: {
          select: {
            modules: true,
          },
        },
      },
      orderBy: [
        { order: "asc" },
        { createdAt: "desc" },
      ],
    });

    return NextResponse.json({
      ok: true,
      courses,
    });
  } catch (error: any) {
    console.error("获取课程失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// POST /api/courses - 创建新课程
export async function POST(req: Request) {
  try {
    const session = await getCurrentTaskTeacher();

    if (!session?.user) {
      return NextResponse.json(
        { ok: false, error: "未授权" },
        { status: 401 }
      );
    }

    const user = session.user;

    if (!user.taskTeacher) {
      return NextResponse.json(
        { ok: false, error: "只有任务教师可以创建课程" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { subject, name, description, icon, order } = body;

    if (!subject || !name) {
      return NextResponse.json(
        { ok: false, error: "科目和课程名称为必填项" },
        { status: 400 }
      );
    }

    const course = await prisma.course.create({
      data: {
        subject,
        name,
        description,
        icon,
        order: order || 0,
        createdById: user.taskTeacher.id,
      },
      include: {
        createdBy: {
          select: {
            name: true,
            email: true,
          },
        },
      },
    });

    return NextResponse.json({
      ok: true,
      course,
    });
  } catch (error: any) {
    console.error("创建课程失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
