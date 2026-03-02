"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import AppSidebar, { type NavSection } from "@/components/AppSidebar";
import SI from "@/components/SidebarIcons";
import RoleSwitcher from "@/components/RoleSwitcher";

type Props = {
  userEmail: string;
  userName?: string | null;
  children: ReactNode;
};

export default function AdminSidebarShell({ userEmail, userName, children }: Props) {
  const router = useRouter();

  const sections: NavSection[] = [
    {
      label: "主要功能",
      items: [
        { href: "/admin", label: "仪表盘", icon: SI.dashboard, exact: true },
        { href: "/admin/users", label: "用户管理", icon: SI.users },
        { href: "/admin/bindings", label: "绑定关系", icon: SI.link },
        { href: "/admin/invitations", label: "邀请码", icon: SI.key },
      ],
    },
    {
      label: "安全",
      items: [
        { href: "/admin/audit-logs", label: "审计日志", icon: SI.fileText },
        { href: "/admin/settings", label: "系统设置", icon: SI.shield },
      ],
    },
    {
      label: "其他",
      items: [
        { href: "/settings", label: "个人设置", icon: SI.settings },
      ],
    },
  ];

  return (
    <>
      <AppSidebar
        config={{
          brandName: "Admin Console",
          sections,
          user: { name: userName, email: userEmail },
          footerExtra: (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <RoleSwitcher currentRole="admin" variant="dark" />
              <button
                onClick={async () => {
                  await fetch("/api/login", { method: "DELETE" });
                  router.replace("/login");
                }}
                style={{
                  width: "100%",
                  padding: "8px 12px",
                  borderRadius: 10,
                  border: "1px solid rgba(246, 177, 122, 0.3)",
                  background: "transparent",
                  color: "#F6B17A",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                  textAlign: "center" as const,
                }}
              >
                退出登录
              </button>
            </div>
          ),
        }}
      />
      <main className="app-main-with-sidebar">
        <div className="app-main-inner">
          {children}
        </div>
      </main>
    </>
  );
}
