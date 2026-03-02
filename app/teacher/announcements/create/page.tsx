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
  primary: "#166534", // 深绿色
};

export default async function CreateAnnouncementPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  // 验证任务教师角色
  if (!user.roles.some((r) => r.role === "task_teacher" && r.isActive)) {
    redirect("/");
  }

  // 获取教师关联的班级
  let classes: { id: string; name: string }[] = [];

  if (user.taskTeacher) {
    // 任务教师：获取创建的班级和加入的班级
    const createdClasses = await prisma.class.findMany({
      where: {
        teacherId: user.id,
        archived: false,
      },
      select: {
        id: true,
        name: true,
      },
    });

    const joinedClasses = await prisma.classTaskTeacher.findMany({
      where: {
        taskTeacherId: user.taskTeacher.id,
      },
      include: {
        class: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    const allClasses = [
      ...createdClasses,
      ...joinedClasses.map((j) => j.class),
    ];

    // 去重
    const classMap = new Map<string, { id: string; name: string }>();
    for (const cls of allClasses) {
      classMap.set(cls.id, cls);
    }
    classes = Array.from(classMap.values());
  }

  return (
    <div style={{ maxWidth: 800, margin: "0 auto", padding: 32 }}>
      {/* 返回按钮 */}
      <Link
        href="/teacher/announcements"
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
          basePath="/teacher/announcements"
          classes={classes}
          userRole="task_teacher"
          primaryColor={COLORS.primary}
        />
      </div>
    </div>
  );
}
