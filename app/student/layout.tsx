"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import "./student.css";
import "katex/dist/katex.min.css";
import { UserProvider, useUser } from "./UserProvider";
import RoleSwitcher from "@/components/RoleSwitcher";
import AnnouncementNotifier from "@/components/AnnouncementNotifier";
import CelebrationLayer from "./ui/CelebrationLayer";
import OnlineTracker from "./components/OnlineTracker";
import AppSidebar, { type NavSection } from "@/components/AppSidebar";
import SI from "@/components/SidebarIcons";
import { useUnreadAnnouncements } from "@/hooks/useUnreadAnnouncements";

function StudentShell({ children }: { children: ReactNode }) {
  const { user, loading } = useUser();
  const router = useRouter();
  const unreadCount = useUnreadAnnouncements();
  const [showSelfStudy, setShowSelfStudy] = useState(false);

  useEffect(() => {
    async function checkSelfStudyMode() {
      try {
        const res = await fetch("/api/student/self-study/sections");
        const data = await res.json();
        if (data.ok && data.class) {
          setShowSelfStudy(true);
        }
      } catch {
        // Ignore errors
      }
    }
    checkSelfStudyMode();
  }, []);

  const sections: NavSection[] = [
    {
      label: "主要功能",
      items: [
        { href: "/student/dashboard", label: "仪表盘", icon: SI.dashboard },
        { href: "/student/tasks", label: "任务", icon: SI.tasks },
        ...(showSelfStudy
          ? [{ href: "/student/self-study", label: "自学", icon: SI.bookOpen }]
          : []),
        { href: "/student/grades", label: "成绩", icon: SI.trendingUp },
      ],
    },
   {
      label: "工具",
      items: [
        { href: "/student/ai", label: "AI 答疑", icon: SI.messageCircle },
        { href: "/student/review-bank", label: "复习题库", icon: SI.fileText },
        // 🌟 新增：渐进学习入口
        { href: "/student/progressive-learning", label: "渐进学习", icon: SI.bookOpen },
        // 🌟 新增：词汇/表达索引入口
        { href: "/student/vocabulary-index", label: "词汇索引", icon: SI.bookOpen },
      ],
    },
    {
      label: "其他",
      items: [
        { href: "/student/announcements", label: "公告", icon: SI.bell, badge: unreadCount },
        { href: "/student/feedback", label: "反馈", icon: SI.messageSquare },
        { href: "/settings", label: "设置", icon: SI.settings },
      ],
    },
  ];

  return (
    <div className="studentTheme">
      <AppSidebar
        config={{
          brandName: "Student Console",
          sections,
          user: {
            name: loading ? "加载中…" : null,
            email: loading ? "..." : (user?.email ?? ""),
          },
          footerExtra: (
            <>
              <RoleSwitcher currentRole="student" />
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

      <AnnouncementNotifier basePath="/student" />
      <CelebrationLayer />
      <OnlineTracker />
    </div>
  );
}

export default function StudentLayout({ children }: { children: ReactNode }) {
  return (
    <UserProvider>
      <StudentShell>{children}</StudentShell>
    </UserProvider>
  );
}
