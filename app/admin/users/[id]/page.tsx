import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import Link from "next/link";
import UserDetailClient from "./UserDetailClient";

// 管理员配色
const COLORS = {
  bgDark: "#2D3250",
  bgMedium: "#424769",
  border: "#7077A1",
  accent: "#F6B17A",
  textWhite: "#FFFFFF",
  textLight: "#E5E7EB",
  textMuted: "#9CA3AF",
  success: "#4ADE80",
  warning: "#FBBF24",
  danger: "#F87171",
  info: "#60A5FA",
};

const roleLabels: Record<string, string> = {
  student: "学生",
  parent: "家长",
  task_teacher: "任务教师",
  in_class_teacher: "随堂教师",
  admin: "管理员",
};

const statusLabels: Record<string, { label: string; color: string }> = {
  active: { label: "活跃", color: COLORS.success },
  disabled: { label: "已禁用", color: COLORS.danger },
  pending_activation: { label: "待激活", color: COLORS.warning },
  deleted: { label: "已删除", color: COLORS.danger },
};

export default async function UserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const user = await prisma.user.findUnique({
    where: { id },
    include: {
      roles: {
        orderBy: { createdAt: "asc" },
      },
      student: true,
      parent: {
        include: {
          children: {
            include: {
              child: {
                select: {
                  id: true,
                  name: true,
                  email: true,
                  student: true,
                },
              },
            },
          },
        },
      },
      taskTeacher: true,
      inClassTeacher: true,
      admin: true,
    },
  });

  if (!user) {
    notFound();
  }

  // 获取用户最近的审计日志
  const auditLogs = await prisma.auditLog.findMany({
    where: {
      OR: [
        { actorId: id },
        { targetId: id },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: {
      actor: { select: { email: true, name: true } },
    },
  });

  // 获取用户名
  const userName =
    user.name ||
    user.admin?.name ||
    user.taskTeacher?.name ||
    user.inClassTeacher?.name ||
    user.parent?.name ||
    user.student?.name ||
    "未知用户";

  const activeRoles = user.roles.filter((r: typeof user.roles[number]) => r.isActive);
  const statusInfo = statusLabels[user.status] || { label: user.status, color: COLORS.textMuted };

  return (
    <div>
      {/* 返回按钮 */}
      <Link
        href="/admin/users"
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
        &larr; 返回用户列表
      </Link>

      {/* 头部信息 */}
      <div className="detail-header">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: "50%",
                background: COLORS.accent,
                color: COLORS.bgDark,
                display: "grid",
                placeItems: "center",
                fontSize: 24,
                fontWeight: 800,
              }}
            >
              {userName.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="detail-title">{userName}</h1>
              <div className="detail-subtitle">{user.email}</div>
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          <span
            style={{
              padding: "8px 16px",
              borderRadius: 999,
              fontSize: 14,
              fontWeight: 600,
              background: `${statusInfo.color}20`,
              color: statusInfo.color,
            }}
          >
            {statusInfo.label}
          </span>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
        {/* 基本信息 */}
        <div className="admin-card">
          <div className="detail-section-title">基本信息</div>
          <div className="detail-row">
            <div className="detail-label">用户ID</div>
            <div className="detail-value" style={{ fontFamily: "monospace", fontSize: 13 }}>
              {user.id}
            </div>
          </div>
          <div className="detail-row">
            <div className="detail-label">邮箱</div>
            <div className="detail-value">{user.email}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">创建时间</div>
            <div className="detail-value">
              {new Date(user.createdAt).toLocaleString("zh-CN")}
            </div>
          </div>
          <div className="detail-row">
            <div className="detail-label">激活时间</div>
            <div className="detail-value">
              {user.activatedAt
                ? new Date(user.activatedAt).toLocaleString("zh-CN")
                : "-"}
            </div>
          </div>
          <div className="detail-row">
            <div className="detail-label">最后更新</div>
            <div className="detail-value">
              {new Date(user.updatedAt).toLocaleString("zh-CN")}
            </div>
          </div>
        </div>

        {/* 角色信息 */}
        <div className="admin-card">
          <div className="detail-section-title">角色信息</div>
          {user.roles.length === 0 ? (
            <div style={{ color: COLORS.textMuted, padding: "20px 0" }}>
              暂无分配角色
            </div>
          ) : (
            user.roles.map((role: typeof user.roles[number]) => (
              <div
                key={role.id}
                className="detail-row"
                style={{ alignItems: "center" }}
              >
                <div className="detail-label">
                  <span
                    className={`role-tag ${role.role}`}
                    style={{ margin: 0 }}
                  >
                    {roleLabels[role.role] || role.role}
                  </span>
                </div>
                <div className="detail-value" style={{ display: "flex", gap: 8 }}>
                  {role.isPrimary && (
                    <span
                      style={{
                        fontSize: 11,
                        padding: "2px 8px",
                        borderRadius: 4,
                        background: `${COLORS.accent}20`,
                        color: COLORS.accent,
                      }}
                    >
                      主要
                    </span>
                  )}
                  <span
                    style={{
                      fontSize: 11,
                      padding: "2px 8px",
                      borderRadius: 4,
                      background: role.isActive
                        ? `${COLORS.success}20`
                        : `${COLORS.danger}20`,
                      color: role.isActive ? COLORS.success : COLORS.danger,
                    }}
                  >
                    {role.isActive ? "启用" : "禁用"}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* 角色详情 - 学生 (仅当角色激活时显示) */}
        {user.student && activeRoles.some((r: typeof activeRoles[number]) => r.role === "student") && (
          <div className="admin-card">
            <div className="detail-section-title">学生信息</div>
            <div className="detail-row">
              <div className="detail-label">学生ID</div>
              <div className="detail-value" style={{ fontFamily: "monospace", fontSize: 13 }}>
                {user.student.id}
              </div>
            </div>
            <div className="detail-row">
              <div className="detail-label">姓名</div>
              <div className="detail-value">{user.student.name}</div>
            </div>
          </div>
        )}

        {/* 角色详情 - 家长 (仅当角色激活时显示) */}
        {user.parent && activeRoles.some((r: typeof activeRoles[number]) => r.role === "parent") && (
          <div className="admin-card">
            <div className="detail-section-title">家长信息</div>
            <div className="detail-row">
              <div className="detail-label">家长ID</div>
              <div className="detail-value" style={{ fontFamily: "monospace", fontSize: 13 }}>
                {user.parent.id}
              </div>
            </div>
            <div className="detail-row">
              <div className="detail-label">姓名</div>
              <div className="detail-value">{user.parent.name}</div>
            </div>
            <div className="detail-row">
              <div className="detail-label">绑定孩子</div>
              <div className="detail-value">
                {!user.parent.children || user.parent.children.length === 0 ? (
                  "-"
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    {user.parent.children.map((c: typeof user.parent.children[number]) => (
                      <span key={c?.id || Math.random()}>
                        {c?.child?.student?.name || c?.child?.name || "未知学生"}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 角色详情 - 任务教师 (仅当角色激活时显示) */}
        {user.taskTeacher && activeRoles.some((r: typeof activeRoles[number]) => r.role === "task_teacher") && (
          <div className="admin-card">
            <div className="detail-section-title">任务教师信息</div>
            <div className="detail-row">
              <div className="detail-label">教师ID</div>
              <div className="detail-value" style={{ fontFamily: "monospace", fontSize: 13 }}>
                {user.taskTeacher.id}
              </div>
            </div>
            <div className="detail-row">
              <div className="detail-label">姓名</div>
              <div className="detail-value">{user.taskTeacher.name}</div>
            </div>
          </div>
        )}

        {/* 角色详情 - 随堂教师 (仅当角色激活时显示) */}
        {user.inClassTeacher && activeRoles.some((r: typeof activeRoles[number]) => r.role === "in_class_teacher") && (
          <div className="admin-card">
            <div className="detail-section-title">随堂教师信息</div>
            <div className="detail-row">
              <div className="detail-label">教师ID</div>
              <div className="detail-value" style={{ fontFamily: "monospace", fontSize: 13 }}>
                {user.inClassTeacher.id}
              </div>
            </div>
            <div className="detail-row">
              <div className="detail-label">姓名</div>
              <div className="detail-value">{user.inClassTeacher.name}</div>
            </div>
          </div>
        )}

        {/* 角色详情 - 管理员 (仅当角色激活时显示) */}
        {user.admin && activeRoles.some((r: typeof activeRoles[number]) => r.role === "admin") && (
          <div className="admin-card">
            <div className="detail-section-title">管理员信息</div>
            <div className="detail-row">
              <div className="detail-label">管理员ID</div>
              <div className="detail-value" style={{ fontFamily: "monospace", fontSize: 13 }}>
                {user.admin.id}
              </div>
            </div>
            <div className="detail-row">
              <div className="detail-label">姓名</div>
              <div className="detail-value">{user.admin.name}</div>
            </div>
          </div>
        )}
      </div>

      {/* 操作按钮 */}
      <UserDetailClient
        userId={user.id}
        userName={userName}
        userEmail={user.email}
        status={user.status}
        roles={activeRoles.map((r: typeof activeRoles[number]) => r.role)}
      />

      {/* 审计日志 */}
      <div className="admin-card" style={{ marginTop: 24 }}>
        <div className="admin-card-header">
          <div className="admin-card-title">相关操作日志</div>
        </div>
        {auditLogs.length === 0 ? (
          <div style={{ textAlign: "center", padding: 40, color: COLORS.textMuted }}>
            暂无相关日志
          </div>
        ) : (
          auditLogs.map((log: typeof auditLogs[number]) => (
            <div
              key={log.id}
              className={`log-entry log-severity-${log.severity || 'info'}`}
            >
              <div className="log-time">
                {log.createdAt ? new Date(log.createdAt).toLocaleString("zh-CN", {
                  month: "2-digit",
                  day: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                }) : "-"}
              </div>
              <div className="log-content">
                <div className="log-description">{log.description}</div>
                <div className="log-actor">
                  操作人: {log.actor?.name || log.actor?.email || log.actorEmail || "系统"}
                </div>
              </div>
              <div
                style={{
                  fontSize: 12,
                  padding: "4px 8px",
                  borderRadius: 4,
                  background: log.success
                    ? "rgba(74, 222, 128, 0.15)"
                    : "rgba(248, 113, 113, 0.15)",
                  color: log.success ? COLORS.success : COLORS.danger,
                }}
              >
                {log.success ? "成功" : "失败"}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
