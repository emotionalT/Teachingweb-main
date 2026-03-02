import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// GET /api/announcements/unread-count - 获取未读公告数量
export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ ok: false, error: "未授权" }, { status: 401 });
    }

    // 查询用户收到的所有未撤回公告的接收记录
    const recipients = await prisma.announcementRecipient.findMany({
      where: {
        userId: currentUser.id,
        announcement: {
          isWithdrawn: false,
        },
      },
      include: {
        announcement: {
          select: {
            version: true,
          },
        },
      },
    });

    // 计算未读数量
    // 未读条件: isRead = false OR lastReadVersion < announcement.version
    let unreadCount = 0;
    for (const recipient of recipients) {
      const isUnread =
        !recipient.isRead ||
        (recipient.lastReadVersion !== null &&
          recipient.lastReadVersion < recipient.announcement.version);
      if (isUnread) {
        unreadCount++;
      }
    }

    return NextResponse.json({
      ok: true,
      count: unreadCount,
    });
  } catch (error: any) {
    console.error("获取未读公告数量失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "获取未读公告数量失败" },
      { status: 500 }
    );
  }
}
