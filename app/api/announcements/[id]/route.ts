import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { sendEmail, formatAnnouncementEmail } from "@/lib/email";

// GET /api/announcements/[id] - 获取公告详情（同时标记已读）
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ ok: false, error: "未授权" }, { status: 401 });
    }

    const { id } = await params;

    const announcement = await prisma.announcement.findUnique({
      where: { id },
      include: {
        author: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
        targetClasses: {
          include: {
            class: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        targetTeachers: {
          include: {
            teacher: {
              select: {
                id: true,
                email: true,
                name: true,
              },
            },
          },
        },
        recipients: {
          where: {
            userId: currentUser.id,
          },
        },
        attachments: {
          select: {
            id: true,
            fileName: true,
            fileUrl: true,
            fileType: true,
            fileSize: true,
          },
        },
        _count: {
          select: {
            recipients: true,
          },
        },
      },
    });

    if (!announcement) {
      return NextResponse.json(
        { ok: false, error: "公告不存在" },
        { status: 404 }
      );
    }

    // 检查访问权限
    const isAuthor = announcement.authorId === currentUser.id;
    const isRecipient = announcement.recipients.length > 0;

    if (!isAuthor && !isRecipient) {
      return NextResponse.json(
        { ok: false, error: "没有权限查看此公告" },
        { status: 403 }
      );
    }

    // 如果是接收者，更新已读状态
    if (isRecipient) {
      const recipient = announcement.recipients[0];
      // 只有未读或版本更新后才需要更新
      if (!recipient.isRead || (recipient.lastReadVersion !== null && recipient.lastReadVersion < announcement.version)) {
        await prisma.announcementRecipient.update({
          where: {
            id: recipient.id,
          },
          data: {
            isRead: true,
            readAt: new Date(),
            lastReadVersion: announcement.version,
          },
        });
      }
    }

    // 获取已读统计
    const readStats = await prisma.announcementRecipient.groupBy({
      by: ["isRead"],
      where: {
        announcementId: id,
      },
      _count: true,
    });

    const readCount = readStats.find((s) => s.isRead)?._count || 0;
    const unreadCount = readStats.find((s) => !s.isRead)?._count || 0;

    return NextResponse.json({
      ok: true,
      announcement: {
        ...announcement,
        recipientCount: announcement._count.recipients,
        readCount,
        unreadCount,
        isAuthor,
        recipients: undefined,
        _count: undefined,
      },
    });
  } catch (error: any) {
    console.error("获取公告详情失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "获取公告详情失败" },
      { status: 500 }
    );
  }
}

// PATCH /api/announcements/[id] - 编辑公告
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ ok: false, error: "未授权" }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();
    const { title, content, isPinned } = body;

    // 查找公告
    const announcement = await prisma.announcement.findUnique({
      where: { id },
      include: {
        recipients: {
          select: {
            userId: true,
          },
        },
      },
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
        { ok: false, error: "只有作者可以编辑公告" },
        { status: 403 }
      );
    }

    // 检查是否已撤回
    if (announcement.isWithdrawn) {
      return NextResponse.json(
        { ok: false, error: "已撤回的公告无法编辑" },
        { status: 400 }
      );
    }

    // 更新公告（版本号+1，并重置所有接收者的已读状态）
    const updatedAnnouncement = await prisma.$transaction(async (tx) => {
      // 更新公告
      const updated = await tx.announcement.update({
        where: { id },
        data: {
          title: title || announcement.title,
          content: content || announcement.content,
          isPinned: isPinned !== undefined ? isPinned : announcement.isPinned,
          version: announcement.version + 1,
        },
        include: {
          author: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
          targetClasses: {
            include: {
              class: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
          attachments: true,
        },
      });

      // 重置所有接收者的已读状态
      await tx.announcementRecipient.updateMany({
        where: {
          announcementId: id,
        },
        data: {
          isRead: false,
        },
      });

      return updated;
    });

    // 发送更新通知邮件（异步）
    const recipientUserIds = announcement.recipients.map((r) => r.userId);
    if (recipientUserIds.length > 0) {
      sendAnnouncementUpdateEmails(
        id,
        recipientUserIds,
        updatedAnnouncement.title,
        updatedAnnouncement.content
      ).catch((err) => {
        console.error("发送公告更新邮件通知失败:", err);
      });
    }

    return NextResponse.json({
      ok: true,
      announcement: updatedAnnouncement,
    });
  } catch (error: any) {
    console.error("编辑公告失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "编辑公告失败" },
      { status: 500 }
    );
  }
}

// DELETE /api/announcements/[id] - 硬删除公告
export async function DELETE(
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
        { ok: false, error: "只有作者可以删除公告" },
        { status: 403 }
      );
    }

    // 删除公告（级联删除关联记录）
    await prisma.announcement.delete({
      where: { id },
    });

    return NextResponse.json({
      ok: true,
      message: "公告已删除",
    });
  } catch (error: any) {
    console.error("删除公告失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "删除公告失败" },
      { status: 500 }
    );
  }
}

// 发送公告更新邮件通知
async function sendAnnouncementUpdateEmails(
  announcementId: string,
  userIds: string[],
  title: string,
  content: string
) {
  const users = await prisma.user.findMany({
    where: {
      id: { in: userIds },
    },
    select: {
      email: true,
      name: true,
    },
  });

  const batchSize = 10;
  for (let i = 0; i < users.length; i += batchSize) {
    const batch = users.slice(i, i + batchSize);
    await Promise.all(
      batch.map((user) =>
        sendEmail({
          to: user.email,
          subject: `【赫马智学】公告已更新: ${title}`,
          html: formatAnnouncementEmail(title, content, user.name || undefined),
        }).catch((err) => {
          console.error(`发送邮件到 ${user.email} 失败:`, err);
        })
      )
    );
  }
}
