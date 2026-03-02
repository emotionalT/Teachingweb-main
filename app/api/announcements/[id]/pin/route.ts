import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// POST /api/announcements/[id]/pin - 切换置顶状态
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ ok: false, error: "未授权" }, { status: 401 });
    }

    const { id } = await params;

    // 查找公告
    const announcement = await prisma.announcement.findUnique({
      where: { id },
    });

    if (!announcement) {
      return NextResponse.json(
        { ok: false, error: "公告不存在" },
        { status: 404 }
      );
    }

    // 检查是否是作者
    if (announcement.authorId !== currentUser.id) {
      return NextResponse.json(
        { ok: false, error: "只有作者可以置顶/取消置顶公告" },
        { status: 403 }
      );
    }

    // 切换置顶状态
    const updatedAnnouncement = await prisma.announcement.update({
      where: { id },
      data: {
        isPinned: !announcement.isPinned,
      },
    });

    return NextResponse.json({
      ok: true,
      announcement: updatedAnnouncement,
      message: updatedAnnouncement.isPinned ? "公告已置顶" : "已取消置顶",
    });
  } catch (error: any) {
    console.error("切换置顶状态失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "切换置顶状态失败" },
      { status: 500 }
    );
  }
}
