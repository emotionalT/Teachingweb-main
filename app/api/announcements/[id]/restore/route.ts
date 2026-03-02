import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// POST /api/announcements/[id]/restore - 恢复撤回的公告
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
        { ok: false, error: "只有作者可以恢复公告" },
        { status: 403 }
      );
    }

    // 检查是否已撤回
    if (!announcement.isWithdrawn) {
      return NextResponse.json(
        { ok: false, error: "公告未被撤回，无需恢复" },
        { status: 400 }
      );
    }

    // 恢复公告
    const updatedAnnouncement = await prisma.announcement.update({
      where: { id },
      data: {
        isWithdrawn: false,
        withdrawnAt: null,
        withdrawnById: null,
      },
    });

    return NextResponse.json({
      ok: true,
      announcement: updatedAnnouncement,
      message: "公告已恢复",
    });
  } catch (error: any) {
    console.error("恢复公告失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "恢复公告失败" },
      { status: 500 }
    );
  }
}
