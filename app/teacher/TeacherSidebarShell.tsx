"use client";

import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import AppSidebar, { type NavSection } from "@/components/AppSidebar";
import SI from "@/components/SidebarIcons";
import RoleSwitcher from "@/components/RoleSwitcher";
import { useUnreadAnnouncements } from "@/hooks/useUnreadAnnouncements";

type Props = {
  userEmail: string;
  userName?: string | null;
  children: ReactNode;
};

export default function TeacherSidebarShell({ userEmail, userName, children }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const unreadCount = useUnreadAnnouncements();

  const sections: NavSection[] = [
    {
      label: "主要功能",
      items: [
        { href: "/teacher/task", label: "仪表盘", icon: SI.dashboard, exact: true },
        { href: "/teacher/task/manage", label: "任务管理", icon: SI.clipboard },
        {
          href: "/teacher/grading",
          label: "任务批阅",
          icon: SI.edit,
          isActive: (p) =>
            p === "/teacher/grading" ||
            p.startsWith("/teacher/grading/") ||
            p.includes("/submissions"),
        },
        { href: "/teacher/class", label: "班级管理", icon: SI.users },
      ],
    },
    {
      label: "资源",
      items: [
        { href: "/teacher/course-library", label: "课程库", icon: SI.bookOpen },
      ],
    },
    {
      label: "其他",
      items: [
        { href: "/teacher/announcements", label: "公告", icon: SI.bell, badge: unreadCount },
        { href: "/settings", label: "设置", icon: SI.settings },
        { href: "/login", label: "切换账号", icon: SI.refreshCw },
      ],
    },
  ];

  return (
    <div className="taskTeacherTheme">
      <AppSidebar
        config={{
          brandName: "Teacher Console",
          sections,
          user: { name: userName, email: userEmail },
          footerExtra: (
            <>
              <RoleSwitcher currentRole="task_teacher" />
              <button
                onClick={async () => {
                  await fetch("/api/login", { method: "DELETE" });
                  router.replace("/login");
                }}
                style={{
                  width: "100%",
                  padding: "8px 12px",
                  borderRadius: 10,
                  border: "1px solid var(--border-default, #E2E8F0)",
                  background: "transparent",
                  color: "var(--text-muted, #94A3B8)",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                  textAlign: "center" as const,
                }}
              >
                退出登录
              </button>
            </>
          ),
        }}
      />
      <main className="app-main-with-sidebar">
        <div className="app-main-inner">
          {children}
        </div>
      </main>
    </div>
  );
}
