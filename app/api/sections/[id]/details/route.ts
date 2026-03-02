import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// GET /api/sections/[id]/details - 获取章节的详细信息（内容块和题集）
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sectionId } = await params;

  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
  }

  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    select: {
      id: true,
      name: true,
      description: true,
      learningGoals: true,
      estimatedMinutes: true,
      order: true,
      contentBlocks: {
        where: { status: "active" },
        orderBy: { order: "asc" },
        select: {
          id: true,
          title: true,
          type: true,
          order: true,
        },
      },
      questionSets: {
        where: { status: "active" },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          name: true,
          type: true,
          _count: {
            select: { questions: true },
          },
        },
      },
    },
  });

  if (!section) {
    return NextResponse.json({ ok: false, error: "章节不存在" }, { status: 404 });
  }

  return NextResponse.json({ ok: true, section });
}
