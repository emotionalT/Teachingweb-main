import type React from "react";
import { prisma } from "@/lib/prisma";
import Link from "next/link";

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

export default async function AdminDashboard() {
  // 计算24小时前的时间（在数据获取前计算，避免在渲染时调用 Date.now）
  const oneDayAgo = new Date();
  oneDayAgo.setDate(oneDayAgo.getDate() - 1);

  // 获取统计数据
  const [
    totalUsers,
    activeUsers,
    disabledUsers,
    pendingUsers,
    totalStudents,
    totalParents,
    totalTaskTeachers,
    totalInClassTeachers,
    totalAdmins,
    recentLogs,
    securityEvents,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { status: "active" } }),
    prisma.user.count({ where: { status: "disabled" } }),
    prisma.user.count({ where: { status: "pending_activation" } }),
    prisma.userRole.count({ where: { role: "student", isActive: true } }),
    prisma.userRole.count({ where: { role: "parent", isActive: true } }),
    prisma.userRole.count({ where: { role: "task_teacher", isActive: true } }),
    prisma.userRole.count({ where: { role: "in_class_teacher", isActive: true } }),
    prisma.userRole.count({ where: { role: "admin", isActive: true } }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      include: {
        actor: { select: { email: true, name: true } },
      },
    }),
    prisma.auditLog.count({
      where: {
        OR: [
          { action: "login_failed" },
          { action: "access_denied" },
        ],
        createdAt: {
          gte: oneDayAgo, // 最近24小时
        },
      },
    }),
  ]);

  const stats = [
    { label: "总用户数", value: totalUsers, href: "/admin/users" },
    { label: "活跃用户", value: activeUsers, color: COLORS.success },
    { label: "待激活", value: pendingUsers, color: COLORS.warning },
    { label: "已禁用", value: disabledUsers, color: COLORS.danger },
  ];

  const roleStats = [
    { label: "学生", value: totalStudents, color: COLORS.info },
    { label: "家长", value: totalParents, color: "#C084FC" },
    { label: "任务教师", value: totalTaskTeachers, color: COLORS.success },
    { label: "随堂教师", value: totalInClassTeachers, color: COLORS.warning },
    { label: "管理员", value: totalAdmins, color: COLORS.accent },
  ];

  // 问候语
  const hour = new Date().getHours();
  const greeting = hour < 6 ? "夜深了" : hour < 12 ? "上午好" : hour < 18 ? "下午好" : "晚上好";
  const today = new Date().toLocaleDateString("zh-CN", { month: "long", day: "numeric", weekday: "short" });

  const statCardStyle = (accent: string): React.CSSProperties => ({
    position: "relative",
    background: COLORS.bgMedium,
    border: `1px solid ${COLORS.border}`,
    borderTop: `3px solid ${accent}`,
    borderRadius: 18,
    padding: "20px 20px 18px",
    boxShadow: "0 4px 24px rgba(0, 0, 0, 0.2)",
    transition: "all 0.15s ease",
  });

  return (
    <div>
      {/* 问候区域 */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 24, fontWeight: 900, color: COLORS.textWhite, margin: 0 }}>
          <span className="waveHand">👋</span> {greeting}，管理员
        </h1>
        <div style={{
          display: "inline-block",
          marginTop: 8,
          padding: "4px 12px",
          borderRadius: 999,
          background: "rgba(246, 177, 122, 0.12)",
          border: "1px solid rgba(246, 177, 122, 0.3)",
          fontSize: 13,
          fontWeight: 700,
          color: COLORS.accent,
        }}>
          {today}
        </div>
      </div>

      {/* 安全警告 */}
      {securityEvents > 0 && (
        <div style={{
          background: "rgba(248, 113, 113, 0.15)",
          border: "1px solid rgba(248, 113, 113, 0.4)",
          borderRadius: 12,
          padding: "16px 24px",
          marginBottom: 24,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}>
          <div>
            <div style={{ fontWeight: 700, color: COLORS.danger }}>
              安全警告
            </div>
            <div style={{ fontSize: 14, color: COLORS.textLight, marginTop: 4 }}>
              最近24小时内有 {securityEvents} 次安全事件（登录失败/权限拒绝）
            </div>
          </div>
          <Link
            href="/admin/audit-logs?severity=warning"
            style={{
              padding: "8px 16px",
              background: COLORS.danger,
              color: COLORS.bgDark,
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 700,
              textDecoration: "none",
            }}
          >
            查看详情
          </Link>
        </div>
      )}

      {/* 用户统计 */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(4, 1fr)",
        gap: 16,
        marginBottom: 32,
      }}>
        {stats.map((stat) => (
          <div key={stat.label} style={statCardStyle(stat.color || COLORS.accent)}>
            <div style={{ fontSize: 32, fontWeight: 800, color: stat.color || COLORS.textWhite }}>
              {stat.value}
            </div>
            <div style={{ fontSize: 14, color: COLORS.textMuted, marginTop: 4 }}>
              {stat.label}
            </div>
          </div>
        ))}
      </div>

      {/* 角色分布 */}
      <div className="admin-card" style={{ marginBottom: 32 }}>
        <div className="admin-card-header">
          <div className="admin-card-title">角色分布</div>
        </div>
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(5, 1fr)",
          gap: 16,
        }}>
          {roleStats.map((stat) => (
            <div key={stat.label} style={{
              textAlign: "center",
              padding: 16,
              background: COLORS.bgDark,
              borderRadius: 8,
              border: `1px solid ${COLORS.border}`,
            }}>
              <div style={{
                fontSize: 28,
                fontWeight: 800,
                color: stat.color,
              }}>
                {stat.value}
              </div>
              <div style={{
                fontSize: 13,
                color: COLORS.textMuted,
                marginTop: 4,
              }}>
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 最近操作日志 */}
      <div className="admin-card">
        <div className="admin-card-header">
          <div className="admin-card-title">最近操作</div>
          <Link
            href="/admin/audit-logs"
            style={{
              fontSize: 13,
              color: COLORS.accent,
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            查看全部
          </Link>
        </div>
        <div>
          {recentLogs.length === 0 ? (
            <div style={{
              textAlign: "center",
              padding: 40,
              color: COLORS.textMuted,
            }}>
              暂无操作记录
            </div>
          ) : (
            recentLogs.map((log: typeof recentLogs[number]) => (
              <div
                key={log.id}
                className={`log-entry log-severity-${log.severity}`}
              >
                <div className="log-time">
                  {new Date(log.createdAt).toLocaleString("zh-CN", {
                    month: "2-digit",
                    day: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
                <div className="log-content">
                  <div className="log-description">{log.description}</div>
                  <div className="log-actor">
                    {log.actor?.name || log.actor?.email || log.actorEmail || "系统"}
                  </div>
                </div>
                <div style={{
                  fontSize: 12,
                  padding: "4px 8px",
                  borderRadius: 4,
                  background: log.success ? "rgba(74, 222, 128, 0.15)" : "rgba(248, 113, 113, 0.15)",
                  color: log.success ? COLORS.success : COLORS.danger,
                }}>
                  {log.success ? "成功" : "失败"}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 快捷操作 */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(3, 1fr)",
        gap: 20,
        marginTop: 32,
      }}>
        <Link
          href="/admin/users/create"
          className="admin-card"
          style={{
            textDecoration: "none",
            textAlign: "center",
            padding: 32,
            transition: "all 0.15s ease",
          }}
        >
          <div style={{ fontSize: 32, marginBottom: 12, color: COLORS.accent }}>+</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: COLORS.textWhite }}>
            创建用户
          </div>
          <div style={{ fontSize: 13, color: COLORS.textMuted, marginTop: 8 }}>
            添加新的学生、教师或家长账号
          </div>
        </Link>

        <Link
          href="/admin/bindings"
          className="admin-card"
          style={{
            textDecoration: "none",
            textAlign: "center",
            padding: 32,
            transition: "all 0.15s ease",
          }}
        >
          <div style={{ fontSize: 32, marginBottom: 12 }}>&#128279;</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: COLORS.textWhite }}>
            管理绑定
          </div>
          <div style={{ fontSize: 13, color: COLORS.textMuted, marginTop: 8 }}>
            管理家长-孩子、教师-班级关系
          </div>
        </Link>

        <Link
          href="/admin/invitations"
          className="admin-card"
          style={{
            textDecoration: "none",
            textAlign: "center",
            padding: 32,
            transition: "all 0.15s ease",
          }}
        >
          <div style={{ fontSize: 32, marginBottom: 12 }}>&#128273;</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: COLORS.textWhite }}>
            邀请码管理
          </div>
          <div style={{ fontSize: 13, color: COLORS.textMuted, marginTop: 8 }}>
            生成和撤销邀请码
          </div>
        </Link>
      </div>
    </div>
  );
}
