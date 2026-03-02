import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// GET /api/courses/[id]/modules - 获取课程的模块列表（含章节基本信息）
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: courseId } = await params;

  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
  }

  const modules = await prisma.module.findMany({
    where: {
      courseId,
      status: "active",
    },
    orderBy: { order: "asc" },
    include: {
      sections: {
        where: { status: "active" },
        orderBy: { order: "asc" },
        select: {
          id: true,
          name: true,
          description: true,
          learningGoals: true,
          estimatedMinutes: true,
          order: true,
          _count: {
            select: {
              contentBlocks: true,
              questionSets: true,
            },
          },
        },
      },
    },
  });

  return NextResponse.json({ ok: true, modules });
}
