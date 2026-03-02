import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import AnnouncementCard from "@/components/announcements/AnnouncementCard";
import "./announcements.css";

export default async function StudentAnnouncementsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  if (!user.roles.some((r) => r.role === "student" && r.isActive)) {
    redirect("/");
  }

  const recipients = await prisma.announcementRecipient.findMany({
    where: { userId: user.id },
    include: {
      announcement: {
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
            include: { class: { select: { name: true } } },
          },
          attachments: true,
          _count: { select: { recipients: true } },
        },
      },
    },
    orderBy: { announcement: { createdAt: "desc" } },
  });

  const announcements = recipients
    .filter((r) => !r.announcement.isWithdrawn)
    .map((r) => ({
      ...r.announcement,
      isRead: r.isRead && (r.lastReadVersion || 0) >= r.announcement.version,
      authorName:
        r.announcement.author.taskTeacher?.name ||
        r.announcement.author.inClassTeacher?.name ||
        r.announcement.author.student?.name ||
        r.announcement.author.name ||
        r.announcement.author.email,
      classNames: r.announcement.targetClasses.map((c) => c.class.name),
    }));

  const pinnedAnnouncements = announcements.filter((a) => a.isPinned);
  const normalAnnouncements = announcements.filter((a) => !a.isPinned);

  return (
    <div>
      <div className="ann-page-header">
        <h1 className="ann-page-title">公告</h1>
        <p className="ann-page-desc">来自老师和学校的通知消息</p>
      </div>

      {announcements.length === 0 ? (
        <div className="ann-empty-card">
          <div className="ann-empty-emoji">📭</div>
          <div className="ann-empty-title">暂无公告</div>
          <div className="ann-empty-hint">老师发布的通知和公告会出现在这里，别忘了定期查看哦</div>
        </div>
      ) : (
        <div className="ann-list">
          {pinnedAnnouncements.map((announcement) => (
            <Link
              key={announcement.id}
              href={`/student/announcements/${announcement.id}`}
              style={{ textDecoration: "none" }}
            >
              <AnnouncementCard
                title={announcement.title}
                authorName={announcement.authorName}
                createdAt={announcement.createdAt}
                classNames={announcement.classNames}
                isPinned={announcement.isPinned}
                isRead={announcement.isRead}
                hasAttachments={announcement.attachments.length > 0}
                version={announcement.version}
              />
            </Link>
          ))}
          {normalAnnouncements.map((announcement) => (
            <Link
              key={announcement.id}
              href={`/student/announcements/${announcement.id}`}
              style={{ textDecoration: "none" }}
            >
              <AnnouncementCard
                title={announcement.title}
                authorName={announcement.authorName}
                createdAt={announcement.createdAt}
                classNames={announcement.classNames}
                isPinned={announcement.isPinned}
                isRead={announcement.isRead}
                hasAttachments={announcement.attachments.length > 0}
                version={announcement.version}
              />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
