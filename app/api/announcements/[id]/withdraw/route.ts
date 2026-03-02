import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// POST /api/announcements/[id]/withdraw - 撤回公告（软删除）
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
        { ok: false, error: "只有作者可以撤回公告" },
        { status: 403 }
      );
    }

    // 检查是否已撤回
    if (announcement.isWithdrawn) {
      return NextResponse.json(
        { ok: false, error: "公告已经被撤回" },
        { status: 400 }
      );
    }

    // 撤回公告
    const updatedAnnouncement = await prisma.announcement.update({
      where: { id },
      data: {
        isWithdrawn: true,
        withdrawnAt: new Date(),
        withdrawnById: currentUser.id,
      },
    });

    return NextResponse.json({
      ok: true,
      announcement: updatedAnnouncement,
      message: "公告已撤回",
    });
  } catch (error: any) {
    console.error("撤回公告失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "撤回公告失败" },
      { status: 500 }
    );
  }
}
