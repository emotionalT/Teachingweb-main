import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import AnnouncementActions from "./AnnouncementActions";
import AnnouncementReadTrigger from "@/components/announcements/AnnouncementReadTrigger";
import "../teacher-announcements.css";

export default async function AnnouncementDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    redirect("/login");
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
      attachments: {
        select: {
          id: true,
          fileName: true,
          fileUrl: true,
          fileType: true,
          fileSize: true,
        },
      },
      recipients: {
        where: {
          userId: currentUser.id,
        },
      },
    },
  });

  if (!announcement) {
    notFound();
  }

  const isAuthor = announcement.authorId === currentUser.id;
  const isRecipient = announcement.recipients.length > 0;

  if (!isAuthor && !isRecipient) {
    notFound();
  }

  if (isRecipient) {
    const recipient = announcement.recipients[0];
    if (!recipient.isRead || (recipient.lastReadVersion !== null && recipient.lastReadVersion < announcement.version)) {
      await prisma.announcementRecipient.update({
        where: { id: recipient.id },
        data: {
          isRead: true,
          readAt: new Date(),
          lastReadVersion: announcement.version,
        },
      });
    }
  }

  let readStats = { readCount: 0, unreadCount: 0 };
  if (isAuthor) {
    const stats = await prisma.announcementRecipient.groupBy({
      by: ["isRead"],
      where: { announcementId: id },
      _count: true,
    });
    readStats = {
      readCount: stats.find((s) => s.isRead)?._count || 0,
      unreadCount: stats.find((s) => !s.isRead)?._count || 0,
    };
  }

  const formatDate = (date: Date) => {
    return date.toLocaleString("zh-CN", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getFileIcon = (type: string) => {
    if (type.startsWith("image/")) return "🖼️";
    if (type.includes("pdf")) return "📄";
    if (type.includes("word") || type.includes("document")) return "📝";
    if (type.includes("excel") || type.includes("spreadsheet")) return "📊";
    if (type.includes("powerpoint") || type.includes("presentation")) return "📽️";
    if (type.includes("zip") || type.includes("rar") || type.includes("7z")) return "📦";
    return "📎";
  };

  return (
    <div style={{ "--color-teacher": "#166534" } as React.CSSProperties}>
      <AnnouncementReadTrigger />

      <Link href="/teacher/announcements" className="tann-detail-back">
        <svg viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6" /></svg>
        返回公告列表
      </Link>

      <div className={`tann-detail-card ${announcement.isWithdrawn ? "withdrawn" : ""}`}>
        <div className="tann-detail-badges">
          {announcement.isPinned && (
            <span className="tann-badge tann-badge-warning">置顶</span>
          )}
          {announcement.isWithdrawn && (
            <span className="tann-badge tann-badge-danger">已撤回</span>
          )}
          {announcement.targetClasses.map((tc) => (
            <span key={tc.class.id} className="tann-badge tann-badge-class">
              {tc.class.name}
            </span>
          ))}
          {announcement.type === "teacher_internal" && (
            <span className="tann-badge tann-badge-internal">教师内部</span>
          )}
        </div>

        <h1 className="tann-detail-title">{announcement.title}</h1>

        <div className="tann-detail-meta">
          <span>{announcement.author.name || announcement.author.email}</span>
          <span className="tann-detail-meta-dot">·</span>
          <span>{formatDate(announcement.createdAt)}</span>
          {announcement.version > 1 && (
            <>
              <span className="tann-detail-meta-dot">·</span>
              <span>v{announcement.version}</span>
            </>
          )}
          {isAuthor && (
            <>
              <span className="tann-detail-meta-dot">·</span>
              <span>已读 {readStats.readCount} / 未读 {readStats.unreadCount}</span>
            </>
          )}
        </div>

        <div className="tann-detail-body">
          <MarkdownRenderer content={announcement.content} />
        </div>

        {announcement.attachments.length > 0 && (
          <div className="tann-detail-attachments">
            <h3 className="tann-detail-section-title">
              附件 ({announcement.attachments.length})
            </h3>
            <div className="tann-attachment-list">
              {announcement.attachments.map((att) => (
                <a
                  key={att.id}
                  href={att.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tann-attachment-item"
                >
                  <span className="tann-attachment-icon">{getFileIcon(att.fileType)}</span>
                  <div className="tann-attachment-info">
                    <div className="tann-attachment-name">{att.fileName}</div>
                    <div className="tann-attachment-size">{formatFileSize(att.fileSize)}</div>
                  </div>
                  <span className="tann-attachment-download">下载</span>
                </a>
              ))}
            </div>
          </div>
        )}

        {announcement.type === "teacher_internal" && isAuthor && (
          <div className="tann-detail-attachments">
            <h3 className="tann-detail-section-title">
              接收教师 ({announcement.targetTeachers.length})
            </h3>
            <div className="tann-teacher-recipients">
              {announcement.targetTeachers.map((tt) => (
                <span key={tt.teacher.id} className="tann-teacher-chip">
                  {tt.teacher.name || tt.teacher.email}
                </span>
              ))}
            </div>
          </div>
        )}

        {isAuthor && (
          <AnnouncementActions
            announcementId={announcement.id}
            isWithdrawn={announcement.isWithdrawn}
            isPinned={announcement.isPinned}
          />
        )}
      </div>
    </div>
  );
}
