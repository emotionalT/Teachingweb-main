"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import RoleSwitcher from "@/components/RoleSwitcher";
import AppSidebar, { type NavSection } from "@/components/AppSidebar";
import SI from "@/components/SidebarIcons";
import "./parent.css";

interface UserInfo {
  id: string;
  name: string;
  email: string;
  role: string;
  parentId?: string;
}

function ParentShell({ children, user }: { children: ReactNode; user: UserInfo }) {
  const router = useRouter();

  const handleLogout = async () => {
    await fetch("/api/login", { method: "DELETE" });
    router.replace("/login");
  };

  const sections: NavSection[] = [
    {
      label: "主要功能",
      items: [
        { href: "/parent/dashboard", label: "仪表盘", icon: SI.dashboard },
        { href: "/parent/student-details", label: "学习详情", icon: SI.bookOpen },
        { href: "/parent/link-child", label: "关联学习账号", icon: SI.link },
      ],
    },
    {
      label: "其他",
      items: [
        { href: "/parent/settings", label: "设置", icon: SI.settings },
        { href: "/settings", label: "个人资料", icon: SI.user },
      ],
    },
  ];

  return (
    <div className="parentTheme">
      <AppSidebar
        config={{
          brandName: "Parent Console",
          sections,
          user: { name: user.name, email: user.email },
          footerExtra: (
            <>
              <RoleSwitcher currentRole="parent" />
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
    </div>
  );
}

export default function ParentLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/me")
      .then((res) => res.json())
      .then((data) => {
        if (!data.ok || data.user?.role !== "parent") {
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
      <div className="parentTheme" style={{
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

  return <ParentShell user={user}>{children}</ParentShell>;
}
