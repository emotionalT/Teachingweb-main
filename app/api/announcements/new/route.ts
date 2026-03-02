import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// GET /api/announcements/new - 检查是否有新公告
export async function GET(req: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ ok: false, error: "未授权" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const since = searchParams.get("since");

    // 查询条件：用户作为接收者的、未撤回的公告
    const whereCondition: any = {
      userId: currentUser.id,
      announcement: {
        isWithdrawn: false,
      },
    };

    // 如果有时间参数，只查询该时间之后创建的
    // 如果没有时间参数，只查询未读的公告（用于首次加载）
    if (since) {
      const sinceDate = new Date(since);
      whereCondition.createdAt = {
        gt: sinceDate,
      };
    } else {
      // 首次加载：只返回未读的公告
      whereCondition.isRead = false;
    }

    // 查询新的接收记录
    const recipients = await prisma.announcementRecipient.findMany({
      where: whereCondition,
      orderBy: { createdAt: "desc" },
      take: 5,
      include: {
        announcement: {
          select: {
            id: true,
            title: true,
            createdAt: true,
            author: {
              select: {
                name: true,
                email: true,
                taskTeacher: { select: { name: true } },
                inClassTeacher: { select: { name: true } },
                student: { select: { name: true } },
              },
            },
            targetClasses: {
              include: {
                class: { select: { name: true } },
              },
            },
          },
        },
      },
    });

    // 格式化返回数据
    const announcements = recipients.map((r) => {
      const author = r.announcement.author;
      const authorName =
        author.taskTeacher?.name ||
        author.inClassTeacher?.name ||
        author.student?.name ||
        author.name ||
        author.email;
      const className = r.announcement.targetClasses[0]?.class?.name || null;

      return {
        id: r.announcement.id,
        title: r.announcement.title,
        authorName,
        className,
        createdAt: r.announcement.createdAt.toISOString(),
      };
    });

    return NextResponse.json({
      ok: true,
      announcements,
    });
  } catch (error: any) {
    console.error("检查新公告失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "检查新公告失败" },
      { status: 500 }
    );
  }
}
