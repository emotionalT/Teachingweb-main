import type { ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import TeacherSidebarShell from "./TeacherSidebarShell";
import AnnouncementNotifier from "@/components/AnnouncementNotifier";
import "./teacher.css";

export default async function TeacherLayout({ children }: { children: ReactNode }) {
  const me = await getCurrentUser();

  // 检查是否登录
  if (!me) redirect("/login");

  // 检查是否是任务教师角色
  if (me.role !== "task_teacher") {
    redirect("/unauthorized");
  }

  return (
    <TeacherSidebarShell
      userEmail={me.email ?? "未知用户"}
      userName={me.taskTeacher?.name ?? null}
    >
      {children}
      <AnnouncementNotifier basePath="/teacher" />
    </TeacherSidebarShell>
  );
}
