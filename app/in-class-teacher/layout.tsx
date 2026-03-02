"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import RoleSwitcher from "@/components/RoleSwitcher";
import AnnouncementNotifier from "@/components/AnnouncementNotifier";
import AppSidebar, { type NavSection } from "@/components/AppSidebar";
import SI from "@/components/SidebarIcons";
import { useUnreadAnnouncements } from "@/hooks/useUnreadAnnouncements";
import "./in-class-teacher.css";

interface UserInfo {
  id: string;
  name: string;
  email: string;
  role: string;
  inClassTeacherId?: string;
  classId?: string;
  className?: string;
}

function InClassTeacherShell({ children, user }: { children: ReactNode; user: UserInfo }) {
  const router = useRouter();
  const unreadCount = useUnreadAnnouncements();

  const handleLogout = async () => {
    await fetch("/api/login", { method: "DELETE" });
    router.replace("/login");
  };

  const sections: NavSection[] = [
    {
      label: "主要功能",
      items: [
        { href: "/in-class-teacher/dashboard", label: "仪表盘", icon: SI.dashboard },
        { href: "/in-class-teacher/today-tasks", label: "今日任务", icon: SI.calendar },
        { href: "/in-class-teacher/grade-analysis", label: "成绩分析", icon: SI.trendingUp },
        { href: "/in-class-teacher/students", label: "学生管理", icon: SI.users },
      ],
    },
    {
      label: "资源",
      items: [
        { href: "/in-class-teacher/course-library", label: "课程库", icon: SI.bookOpen },
      ],
    },
    {
      label: "其他",
      items: [
        { href: "/in-class-teacher/announcements", label: "公告", icon: SI.bell, badge: unreadCount },
        { href: "/in-class-teacher/alerts", label: "警报", icon: SI.alertTriangle },
        { href: "/settings", label: "设置", icon: SI.settings },
      ],
    },
  ];

  return (
    <div className="inClassTeacherTheme">
      <AppSidebar
        config={{
          brandName: "In-Class Console",
          sections,
          user: { name: user.name, email: user.email },
          headerExtra: user.className ? (
            <span style={{
              display: "inline-block",
              padding: "4px 10px",
              borderRadius: 8,
              background: "rgba(146, 64, 14, 0.15)",
              color: "#92400e",
              fontSize: 12,
              fontWeight: 900,
            }}>
              {user.className}
            </span>
          ) : undefined,
          footerExtra: (
            <>
              <RoleSwitcher currentRole="in_class_teacher" />
              <button
                onClick={handleLogout}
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

      <AnnouncementNotifier basePath="/in-class-teacher" />
    </div>
  );
}

export default function InClassTeacherLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/me")
      .then((res) => res.json())
      .then((data) => {
        if (!data.ok || data.user?.role !== "in_class_teacher") {
          router.replace("/login");
        } else {
          setUser(data.user);
        }
      })
      .catch(() => router.replace("/login"))
      .finally(() => setLoading(false));
  }, [router]);

  if (loading) {
    return (
      <div className="inClassTeacherTheme" style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}>
        <div style={{ color: "var(--text-muted)", fontSize: 14, fontWeight: 700 }}>
          加载中...
        </div>
      </div>
    );
  }

  if (!user) return null;

  return <InClassTeacherShell user={user}>{children}</InClassTeacherShell>;
}
