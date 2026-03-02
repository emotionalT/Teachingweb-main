import type { ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import AdminSidebarShell from "./AdminSidebarShell";
import "./admin.css";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const me = await getCurrentUser();

  // 检查是否登录
  if (!me) redirect("/admin/login");

  // 检查是否是管理员角色
  const isAdmin = me.role === "admin" || me.admin;

  if (!isAdmin) {
    redirect("/unauthorized");
  }

  return (
    <div className="adminTheme">
      {/* 固定警告横幅 */}
      <div
        className="admin-warning-banner"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 101,
        }}
      >
        ADMIN MODE - 您正在以管理员身份操作，所有操作将被记录
      </div>

      <AdminSidebarShell
        userEmail={me.email ?? "未知用户"}
        userName={me.admin?.name ?? null}
      >
        {children}
      </AdminSidebarShell>
    </div>
  );
}
