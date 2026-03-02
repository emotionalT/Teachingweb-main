import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import AnnouncementForm from "@/components/announcements/AnnouncementForm";

const COLORS = {
  textStrong: "#0f172a",
  textMuted: "#64748b",
  border: "#e2e8f0",
  bg: "#ffffff",
  primary: "#92400e", // 琥珀色
};

export default async function CreateAnnouncementPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  // 验证随堂教师角色
  if (!user.roles.some((r) => r.role === "in_class_teacher" && r.isActive)) {
    redirect("/");
  }

  // 获取随堂教师关联的班级
  const inClassTeacher = user.inClassTeacher?.id
    ? await prisma.inClassTeacher.findUnique({
        where: { id: user.inClassTeacher.id },
        include: {
          class: { select: { id: true, name: true } },
        },
      })
    : null;

  const classes = inClassTeacher?.class ? [inClassTeacher.class] : [];

  return (
    <div style={{ maxWidth: 800, margin: "0 auto", padding: 32 }}>
      {/* 返回按钮 */}
      <Link
        href="/in-class-teacher/announcements"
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
        ← 返回公告列表
      </Link>

      <h1
        style={{
          fontSize: 24,
          fontWeight: 900,
          color: COLORS.textStrong,
          marginBottom: 32,
        }}
      >
        发布公告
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
          mode="create"
          basePath="/in-class-teacher/announcements"
          classes={classes}
          userRole="in_class_teacher"
          primaryColor={COLORS.primary}
        />
      </div>
    </div>
  );
}
