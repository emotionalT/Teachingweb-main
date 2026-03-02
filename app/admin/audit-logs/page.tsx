import { prisma } from "@/lib/prisma";
import Link from "next/link";
import AdminFilters from "../components/AdminFilters";
import CleanupButton from "./CleanupButton";

const categoryLabels: Record<string, string> = {
  user: "用户管理",
  role: "角色管理",
  binding: "绑定关系",
  invitation: "邀请码",
  auth: "认证",
  access: "访问控制",
  system: "系统",
};

const actionLabels: Record<string, string> = {
  create: "创建",
  update: "更新",
  delete: "删除",
  disable: "禁用",
  enable: "启用",
  login: "登录",
  logout: "登出",
  login_failed: "登录失败",
  access_denied: "权限拒绝",
  password_reset: "密码重置",
  activate: "激活",
  revoke: "撤销",
  bind: "绑定",
  unbind: "解绑",
  freeze: "冻结",
  unfreeze: "解冻",
  view_sensitive: "查看敏感数据",
};

export default async function AuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    severity?: string;
    success?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const category = params.category || "all";
  const severity = params.severity || "all";
  const success = params.success || "all";
  const page = parseInt(params.page || "1");
  const pageSize = 50;

  // 构建查询条件
  const where: Record<string, unknown> = {};

  if (category !== "all") {
    where.category = category;
  }

  if (severity !== "all") {
    where.severity = severity;
  }

  if (success !== "all") {
    where.success = success === "true";
  }

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        actor: { select: { email: true, name: true } },
        target: { select: { email: true, name: true } },
      },
    }),
    prisma.auditLog.count({ where }),
  ]);

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: 800, marginBottom: 32, color: "#FFFFFF" }}>
        审计日志
      </h1>

      {/* 筛选器 */}
      <AdminFilters
        basePath="/admin/audit-logs"
        showSearch={false}
        filters={[
          {
            name: "category",
            label: "类别",
            options: [
              { value: "all", label: "全部类别" },
              ...Object.entries(categoryLabels).map(([value, label]) => ({ value, label })),
            ],
          },
          {
            name: "severity",
            label: "级别",
            options: [
              { value: "all", label: "全部级别" },
              { value: "info", label: "信息" },
              { value: "warning", label: "警告" },
              { value: "critical", label: "严重" },
            ],
          },
          {
            name: "success",
            label: "结果",
            options: [
              { value: "all", label: "全部结果" },
              { value: "true", label: "成功" },
              { value: "false", label: "失败" },
            ],
          },
        ]}
      />

      {/* 日志清理 */}
      <CleanupButton />

      {/* 日志列表 */}
      <div className="admin-card" style={{ padding: 0 }}>
        {logs.length === 0 ? (
          <div style={{ textAlign: "center", padding: 60, color: "#9CA3AF" }}>
            暂无日志记录
          </div>
        ) : (
          logs.map((log: typeof logs[number]) => (
            <div
              key={log.id}
              className={`log-entry log-severity-${log.severity}`}
              style={{ display: "flex", gap: 16, alignItems: "flex-start" }}
            >
              {/* 时间 */}
              <div style={{ minWidth: 140 }}>
                <div className="log-time">
                  {new Date(log.createdAt).toLocaleDateString("zh-CN", {
                    year: "numeric",
                    month: "2-digit",
                    day: "2-digit",
                  })}
                </div>
                <div className="log-time">
                  {new Date(log.createdAt).toLocaleTimeString("zh-CN", {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </div>
              </div>

              {/* 类别和操作 */}
              <div style={{ minWidth: 140 }}>
                <span style={{
                  display: "inline-block",
                  padding: "2px 8px",
                  borderRadius: 4,
                  fontSize: 12,
                  fontWeight: 600,
                  background: "#2D3250",
                  color: "#E5E7EB",
                  marginRight: 8,
                }}>
                  {categoryLabels[log.category] || log.category}
                </span>
                <span style={{
                  fontSize: 12,
                  color: "#9CA3AF",
                }}>
                  {actionLabels[log.action] || log.action}
                </span>
              </div>

              {/* 描述 */}
              <div className="log-content" style={{ flex: 1 }}>
                <div className="log-description">
                  {log.description}
                </div>
                {log.reason && (
                  <div style={{ fontSize: 13, color: "#9CA3AF", marginTop: 4 }}>
                    原因: {log.reason}
                  </div>
                )}
                <div className="log-actor">
                  操作者: {log.actor?.name || log.actor?.email || log.actorEmail || "系统"}
                  {log.actorIp && ` (${log.actorIp})`}
                </div>
              </div>

              {/* 结果 */}
              <div style={{
                fontSize: 12,
                padding: "4px 10px",
                borderRadius: 999,
                background: log.success ? "rgba(74, 222, 128, 0.2)" : "rgba(248, 113, 113, 0.2)",
                color: log.success ? "#4ADE80" : "#F87171",
                fontWeight: 600,
              }}>
                {log.success ? "成功" : "失败"}
              </div>

              {/* 严重级别 */}
              <div style={{
                fontSize: 12,
                padding: "4px 10px",
                borderRadius: 999,
                background: log.severity === "critical"
                  ? "rgba(248, 113, 113, 0.2)"
                  : log.severity === "warning"
                  ? "rgba(251, 191, 36, 0.2)"
                  : "rgba(96, 165, 250, 0.2)",
                color: log.severity === "critical"
                  ? "#F87171"
                  : log.severity === "warning"
                  ? "#FBBF24"
                  : "#60A5FA",
                fontWeight: 600,
              }}>
                {log.severity === "critical" ? "严重" : log.severity === "warning" ? "警告" : "信息"}
              </div>
            </div>
          ))
        )}
      </div>

      {/* 分页 */}
      {totalPages > 1 && (
        <div style={{
          display: "flex",
          justifyContent: "center",
          gap: 8,
          marginTop: 24,
        }}>
          {page > 1 && (
            <Link
              href={`/admin/audit-logs?page=${page - 1}&category=${category}&severity=${severity}&success=${success}`}
              className="btn-secondary"
              style={{ textDecoration: "none" }}
            >
              上一页
            </Link>
          )}
          <span style={{
            padding: "10px 20px",
            color: "#9CA3AF",
          }}>
            {page} / {totalPages}
          </span>
          {page < totalPages && (
            <Link
              href={`/admin/audit-logs?page=${page + 1}&category=${category}&severity=${severity}&success=${success}`}
              className="btn-secondary"
              style={{ textDecoration: "none" }}
            >
              下一页
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
