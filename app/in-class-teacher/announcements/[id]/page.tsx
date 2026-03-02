import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import AnnouncementActions from "./AnnouncementActions";
import AnnouncementReadTrigger from "@/components/announcements/AnnouncementReadTrigger";
import "@/app/teacher/announcements/teacher-announcements.css";

export default async function InClassTeacherAnnouncementDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { id } = await params;

  if (!user.roles.some((r) => r.role === "in_class_teacher" && r.isActive)) {
    redirect("/");
  }

  const announcement = await prisma.announcement.findUnique({
    where: { id },
    include: {
      author: {
        select: {
          id: true,
          email: true,
          name: true,
          taskTeacher: { select: { name: true } },
          inClassTeacher: { select: { name: true } },
          student: { select: { name: true } },
        },
      },
      targetClasses: {
        include: { class: { select: { id: true, name: true } } },
      },
      targetTeachers: {
        include: {
          teacher: {
            select: {
              id: true,
              email: true,
              name: true,
              taskTeacher: { select: { name: true } },
              inClassTeacher: { select: { name: true } },
            },
          },
        },
      },
      recipients: {
        include: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
              student: { select: { name: true } },
              taskTeacher: { select: { name: true } },
              inClassTeacher: { select: { name: true } },
            },
          },
        },
      },
      attachments: true,
    },
  });

  if (!announcement) {
    notFound();
  }

  const isAuthor = announcement.authorId === user.id;
  const recipient = announcement.recipients.find((r) => r.userId === user.id);

  if (!isAuthor && !recipient) {
    redirect("/in-class-teacher/announcements");
  }

  if (!isAuthor && recipient) {
    await prisma.announcementRecipient.update({
      where: { id: recipient.id },
      data: {
        isRead: true,
        readAt: new Date(),
        lastReadVersion: announcement.version,
      },
    });
  }

  const authorName =
    announcement.author.taskTeacher?.name ||
    announcement.author.inClassTeacher?.name ||
    announcement.author.student?.name ||
    announcement.author.name ||
    announcement.author.email;

  const classNames = announcement.targetClasses.map((c) => c.class.name);

  const readCount = announcement.recipients.filter(
    (r) => r.isRead && (r.lastReadVersion || 0) >= announcement.version
  ).length;
  const totalCount = announcement.recipients.length;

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
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  const getFileIcon = (fileType: string) => {
    if (fileType.includes("pdf")) return "📄";
    if (fileType.includes("word") || fileType.includes("document")) return "📝";
    if (fileType.includes("excel") || fileType.includes("spreadsheet")) return "📊";
    if (fileType.includes("powerpoint") || fileType.includes("presentation")) return "📽️";
    if (fileType.includes("image")) return "🖼️";
    if (fileType.includes("zip") || fileType.includes("rar")) return "📦";
    return "📎";
  };

  return (
    <div style={{ "--color-teacher": "#92400e" } as React.CSSProperties}>
      <AnnouncementReadTrigger />

      <Link href="/in-class-teacher/announcements" className="tann-detail-back">
        <svg viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6" /></svg>
        返回公告列表
      </Link>

      <div className={`tann-detail-card ${announcement.isWithdrawn ? "withdrawn" : ""}`}>
        {announcement.isWithdrawn && (
          <div className="tann-withdrawn-banner">
            此公告已撤回，仅您可见
          </div>
        )}

        <div className="tann-detail-badges">
          {announcement.isPinned && (
            <span className="tann-badge tann-badge-warning">📌 置顶</span>
          )}
          {announcement.version > 1 && (
            <span className="tann-badge tann-badge-version">v{announcement.version}</span>
          )}
          {announcement.type === "teacher_internal" && (
            <span className="tann-badge tann-badge-internal">🔒 教师内部</span>
          )}
        </div>

        <h1 className="tann-detail-title">{announcement.title}</h1>

        <div className="tann-detail-meta-row">
          <div className="tann-detail-author">
            <div className="tann-detail-avatar">
              {authorName.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="tann-detail-author-name">
                {authorName}
                {isAuthor && <span className="tann-detail-author-me"> (我)</span>}
              </div>
              <div className="tann-detail-date">{formatDate(announcement.createdAt)}</div>
            </div>
          </div>

          {classNames.length > 0 && (
            <div className="tann-detail-classes">
              <span className="tann-detail-classes-label">发布至:</span>
              {classNames.map((name, i) => (
                <span key={i} className="tann-detail-class-chip">{name}</span>
              ))}
            </div>
          )}

          {isAuthor && (
            <div className="tann-detail-read-stats">
              已读 {readCount}/{totalCount}
            </div>
          )}
        </div>

        <div className="tann-detail-body">
          <MarkdownRenderer content={announcement.content} />
        </div>

        {announcement.attachments.length > 0 && (
          <div className="tann-detail-attachments">
            <h3 className="tann-detail-section-title">
              📎 附件 ({announcement.attachments.length})
            </h3>
            <div className="tann-attachment-list">
              {announcement.attachments.map((attachment) => (
                <a
                  key={attachment.id}
                  href={attachment.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tann-attachment-item"
                >
                  <span className="tann-attachment-icon">{getFileIcon(attachment.fileType)}</span>
                  <div className="tann-attachment-info">
                    <div className="tann-attachment-name">{attachment.fileName}</div>
                    <div className="tann-attachment-size">{formatFileSize(attachment.fileSize)}</div>
                  </div>
                  <span className="tann-attachment-download">下载</span>
                </a>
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
