import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import AnnouncementForm from "@/components/announcements/AnnouncementForm";

const COLORS = {
  textStrong: "#0f172a",
  textMuted: "#64748b",
  border: "#e2e8f0",
  bg: "#ffffff",
  primary: "#166534", // 深绿色
};

export default async function EditAnnouncementPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { id } = await params;

  // 验证任务教师角色
  if (!user.roles.some((r) => r.role === "task_teacher" && r.isActive)) {
    redirect("/");
  }

  // 获取公告
  const announcement = await prisma.announcement.findUnique({
    where: { id },
    include: {
      targetClasses: { select: { classId: true } },
      targetTeachers: { select: { teacherId: true } },
      attachments: true,
    },
  });

  if (!announcement) {
    notFound();
  }

  // 只有作者可以编辑
  if (announcement.authorId !== user.id) {
    redirect("/teacher/announcements");
  }

  // 已撤回的公告不能编辑
  if (announcement.isWithdrawn) {
    redirect(`/teacher/announcements/${id}`);
  }

  // 获取教师关联的班级
  const taskTeacher = user.taskTeacher?.id
    ? await prisma.taskTeacher.findUnique({
        where: { id: user.taskTeacher.id },
        include: {
          joinedClasses: {
            include: {
              class: { select: { id: true, name: true } },
            },
          },
        },
      })
    : null;

  const classes = taskTeacher?.joinedClasses.map((c) => c.class) || [];

  return (
    <div style={{ maxWidth: 800, margin: "0 auto", padding: 32 }}>
      {/* 返回按钮 */}
      <Link
        href={`/teacher/announcements/${id}`}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          color: COLORS.textMuted,
          textDecoration: "none",
          fontSize: 14,
          marginBottom: 24,
        }}
      >
        ← 返回公告详情
      </Link>

      <h1
        style={{
          fontSize: 24,
          fontWeight: 900,
          color: COLORS.textStrong,
          marginBottom: 32,
        }}
      >
        编辑公告
      </h1>

      <div
        style={{
          background: COLORS.bg,
          border: `1px solid ${COLORS.border}`,
          borderRadius: 12,
          padding: 24,
        }}
      >
        <AnnouncementForm
          mode="edit"
          basePath="/teacher/announcements"
          initialData={{
            id: announcement.id,
            title: announcement.title,
            content: announcement.content,
            type: announcement.type,
            classIds: announcement.targetClasses.map((c) => c.classId),
            teacherIds: announcement.targetTeachers.map((t) => t.teacherId),
            isPinned: announcement.isPinned,
            attachments: announcement.attachments.map((a) => ({
              fileName: a.fileName,
              fileUrl: a.fileUrl,
              fileType: a.fileType,
              fileSize: a.fileSize,
            })),
          }}
          classes={classes}
          userRole="task_teacher"
          primaryColor={COLORS.primary}
        />
      </div>
    </div>
  );
}
