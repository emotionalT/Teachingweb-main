import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET /api/courses/with-sections - 获取所有课程及其模块和章节（用于范围选择）
export async function GET() {
  try {
    const courses = await prisma.course.findMany({
      where: {
        status: "active",
      },
      include: {
        modules: {
          orderBy: { order: "asc" },
          include: {
            sections: {
              where: { status: "active" },  // 只返回激活状态的章节
              orderBy: { order: "asc" },
              select: {
                id: true,
                name: true,
                description: true,
              },
            },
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
      courses: courses.map(course => ({
        id: course.id,
        name: course.name,
        subject: course.subject,
        modules: course.modules.map(module => ({
          id: module.id,
          name: module.name,
          sections: module.sections,
        })),
      })),
    });
  } catch (error: any) {
    console.error("获取课程失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
