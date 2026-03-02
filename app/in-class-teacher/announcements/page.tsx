import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import AnnouncementCard from "@/components/announcements/AnnouncementCard";
import "@/app/teacher/announcements/teacher-announcements.css";

export default async function InClassTeacherAnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { tab = "received" } = await searchParams;

  if (!user.roles.some((r) => r.role === "in_class_teacher" && r.isActive)) {
    redirect("/");
  }

  const myAnnouncements = await prisma.announcement.findMany({
    where: { authorId: user.id },
    include: {
      author: {
        select: {
          id: true,
          email: true,
          name: true,
          taskTeacher: { select: { name: true } },
          inClassTeacher: { select: { name: true } },
        },
      },
      targetClasses: {
        include: { class: { select: { name: true } } },
      },
      attachments: true,
      _count: { select: { recipients: true } },
    },
    orderBy: { createdAt: "desc" },
  });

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
        },
      },
    },
    orderBy: { announcement: { createdAt: "desc" } },
  });

  const receivedAnnouncements = recipients
    .filter((r) => !r.announcement.isWithdrawn && r.announcement.authorId !== user.id)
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

  const sentAnnouncements = myAnnouncements.map((a) => ({
    ...a,
    isRead: true,
    authorName:
      a.author.taskTeacher?.name ||
      a.author.inClassTeacher?.name ||
      a.author.name ||
      a.author.email,
    classNames: a.targetClasses.map((c) => c.class.name),
  }));

  const announcements = tab === "sent" ? sentAnnouncements : receivedAnnouncements;
  const pinnedAnnouncements = announcements.filter((a) => a.isPinned && !a.isWithdrawn);
  const normalAnnouncements = announcements.filter((a) => !a.isPinned && !a.isWithdrawn);
  const withdrawnAnnouncements = announcements.filter((a) => a.isWithdrawn);

  const unreadCount = receivedAnnouncements.filter((a) => !a.isRead).length;

  return (
    <div style={{ "--color-teacher": "#92400e" } as React.CSSProperties}>
      <div className="tann-page-header">
        <h1 className="tann-page-title">公告</h1>
        <Link href="/in-class-teacher/announcements/create" className="tann-publish-btn">
          <svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
          发布公告
        </Link>
      </div>

      <div className="tann-tabs">
        <Link
          href="/in-class-teacher/announcements?tab=received"
          className={`tann-tab ${tab === "received" ? "active" : ""}`}
        >
          收到的公告
          {unreadCount > 0 && (
            <span className="tann-tab-badge">{unreadCount}</span>
          )}
        </Link>
        <Link
          href="/in-class-teacher/announcements?tab=sent"
          className={`tann-tab ${tab === "sent" ? "active" : ""}`}
        >
          我发布的 ({sentAnnouncements.length})
        </Link>
      </div>

      {announcements.length === 0 ? (
        <div className="tann-empty-card">
          <div className="tann-empty-emoji">
            {tab === "sent" ? "📢" : "📭"}
          </div>
          <div className="tann-empty-title">
            {tab === "sent" ? "您还没有发布过公告" : "暂无收到的公告"}
          </div>
          <div className="tann-empty-hint">
            {tab === "sent"
              ? "点击右上角\"发布公告\"按钮，向学生发送通知消息"
              : "来自学校或其他教师的公告会显示在这里"}
          </div>
        </div>
      ) : (
        <div className="tann-list">
          {pinnedAnnouncements.map((announcement) => (
            <Link
              key={announcement.id}
              href={`/in-class-teacher/announcements/${announcement.id}`}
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
                isWithdrawn={announcement.isWithdrawn}
              />
            </Link>
          ))}

          {normalAnnouncements.map((announcement) => (
            <Link
              key={announcement.id}
              href={`/in-class-teacher/announcements/${announcement.id}`}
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
                isWithdrawn={announcement.isWithdrawn}
              />
            </Link>
          ))}

          {tab === "sent" && withdrawnAnnouncements.length > 0 && (
            <>
              <div className="tann-section-label">
                已撤回 ({withdrawnAnnouncements.length})
              </div>
              {withdrawnAnnouncements.map((announcement) => (
                <Link
                  key={announcement.id}
                  href={`/in-class-teacher/announcements/${announcement.id}`}
                  style={{ textDecoration: "none" }}
                >
                  <AnnouncementCard
                    title={announcement.title}
                    authorName={announcement.authorName}
                    createdAt={announcement.createdAt}
                    classNames={announcement.classNames}
                    isPinned={announcement.isPinned}
                    isRead={true}
                    hasAttachments={announcement.attachments.length > 0}
                    version={announcement.version}
                    isWithdrawn={true}
                  />
                </Link>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
