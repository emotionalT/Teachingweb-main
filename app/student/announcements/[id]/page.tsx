import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import AnnouncementReadTrigger from "@/components/announcements/AnnouncementReadTrigger";
import "../announcements.css";

export default async function StudentAnnouncementDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { id } = await params;

  // 验证学生角色
  if (!user.roles.some((r) => r.role === "student" && r.isActive)) {
    redirect("/");
  }

  // 获取公告详情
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
      attachments: true,
    },
  });

  if (!announcement || announcement.isWithdrawn) {
    notFound();
  }

  // 检查学生是否有权限查看
  const recipient = await prisma.announcementRecipient.findUnique({
    where: {
      announcementId_userId: {
        announcementId: id,
        userId: user.id,
      },
    },
  });

  if (!recipient) {
    redirect("/student/announcements");
  }

  // 标记为已读
  await prisma.announcementRecipient.update({
    where: { id: recipient.id },
    data: {
      isRead: true,
      readAt: new Date(),
      lastReadVersion: announcement.version,
    },
  });

  const authorName =
    announcement.author.taskTeacher?.name ||
    announcement.author.inClassTeacher?.name ||
    announcement.author.student?.name ||
    announcement.author.name ||
    announcement.author.email;

  const classNames = announcement.targetClasses.map((c) => c.class.name);

  return (
    <div>
      <AnnouncementReadTrigger />

      {/* Back link */}
      <Link href="/student/announcements" className="ann-detail-back">
        <svg viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6" /></svg>
        返回公告列表
      </Link>

      {/* Detail card */}
      <div className="ann-detail-card">
        {/* Title area */}
        <div style={{ marginBottom: 24 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
            {announcement.isPinned && (
              <span style={{
                padding: "4px 10px", borderRadius: 999,
                background: "#fef3c7", color: "#d97706",
                fontSize: 12, fontWeight: 700,
              }}>
                置顶
              </span>
            )}
            {announcement.version > 1 && (
              <span style={{
                padding: "4px 10px", borderRadius: 999,
                background: "#dbeafe", color: "#1e40af",
                fontSize: 12, fontWeight: 600,
              }}>
                v{announcement.version}
              </span>
            )}
          </div>
          <h1 className="ann-detail-title">{announcement.title}</h1>
        </div>

        {/* Meta */}
        <div style={{
          display: "flex", flexWrap: "wrap", gap: 16,
          marginBottom: 24, paddingBottom: 24,
          borderBottom: "1px solid var(--border-default)",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{
              width: 32, height: 32, borderRadius: "50%",
              background: "var(--color-student, #1E3A8A)", color: "#fff",
              display: "grid", placeItems: "center",
              fontSize: 14, fontWeight: 700,
            }}>
              {authorName.charAt(0).toUpperCase()}
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-heading)" }}>
                {authorName}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                {new Date(announcement.createdAt).toLocaleString("zh-CN", {
                  year: "numeric", month: "2-digit", day: "2-digit",
                  hour: "2-digit", minute: "2-digit",
                })}
              </div>
            </div>
          </div>

          {classNames.length > 0 && (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>发布至:</span>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {classNames.map((name, i) => (
                  <span key={i} style={{
                    padding: "4px 10px", borderRadius: 6,
                    background: "var(--bg-page)", fontSize: 12,
                    color: "var(--text-body)", fontWeight: 600,
                  }}>
                    {name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="ann-detail-body">
          <MarkdownRenderer content={announcement.content} />
        </div>

        {/* Attachments */}
        {announcement.attachments.length > 0 && (
          <div style={{
            marginTop: 24, paddingTop: 24,
            borderTop: "1px solid var(--border-default)",
          }}>
            <div style={{
              fontSize: 14, fontWeight: 700,
              color: "var(--text-heading)", marginBottom: 12,
            }}>
              附件 ({announcement.attachments.length})
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {announcement.attachments.map((attachment) => (
                <a
                  key={attachment.id}
                  href={attachment.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "flex", alignItems: "center", gap: 12,
                    padding: 12, borderRadius: 8,
                    background: "var(--bg-page)",
                    textDecoration: "none", color: "var(--text-body)",
                    transition: "background 0.2s",
                  }}
                >
                  <span style={{ fontSize: 20 }}>{getFileIcon(attachment.fileType)}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{
                      fontSize: 14, fontWeight: 600, color: "var(--text-heading)",
                      overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                    }}>
                      {attachment.fileName}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      {formatFileSize(attachment.fileSize)}
                    </div>
                  </div>
                  <span style={{ color: "var(--color-student, #1E3A8A)", fontSize: 14 }}>下载</span>
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function getFileIcon(fileType: string): string {
  if (fileType.includes("pdf")) return "📄";
  if (fileType.includes("word") || fileType.includes("document")) return "📝";
  if (fileType.includes("excel") || fileType.includes("spreadsheet")) return "📊";
  if (fileType.includes("powerpoint") || fileType.includes("presentation")) return "📽️";
  if (fileType.includes("image")) return "🖼️";
  if (fileType.includes("zip") || fileType.includes("rar")) return "📦";
  return "📎";
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}
