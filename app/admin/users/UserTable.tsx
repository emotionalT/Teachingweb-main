"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type UserRole = {
  id: string;
  role: string;
  isActive: boolean;
  isPrimary: boolean;
};

type User = {
  id: string;
  email: string;
  name: string | null;
  status: string;
  createdAt: Date;
  roles: UserRole[];
  student?: { name: string } | null;
  parent?: { name: string } | null;
  taskTeacher?: { name: string } | null;
  inClassTeacher?: { name: string } | null;
  admin?: { name: string } | null;
};

type Props = {
  users: User[];
};

const roleLabels: Record<string, string> = {
  student: "学生",
  parent: "家长",
  task_teacher: "任务教师",
  in_class_teacher: "随堂教师",
  admin: "管理员",
};

const statusLabels: Record<string, { label: string; className: string }> = {
  active: { label: "活跃", className: "badge-active" },
  disabled: { label: "已禁用", className: "badge-disabled" },
  pending_activation: { label: "待激活", className: "badge-pending" },
};

export default function UserTable({ users }: Props) {
  const router = useRouter();
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState<{
    userId: string;
    action: "disable" | "enable" | "resend";
    userName: string;
  } | null>(null);
  const [reason, setReason] = useState("");

  // 获取用户显示名称
  const getUserName = (user: User) => {
    return (
      user.name ||
      user.admin?.name ||
      user.taskTeacher?.name ||
      user.inClassTeacher?.name ||
      user.parent?.name ||
      user.student?.name ||
      "-"
    );
  };

  // 处理禁用/启用
  const handleAction = async () => {
    if (!showConfirm) return;

    setActionLoading(showConfirm.userId);

    try {
      const endpoint = showConfirm.action === "disable"
        ? "/api/admin/users/disable"
        : showConfirm.action === "enable"
        ? "/api/admin/users/enable"
        : "/api/admin/users/resend-activation";

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: showConfirm.userId,
          reason: reason || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        alert(data.error || "操作失败");
        return;
      }

      router.refresh();
    } catch {
      alert("操作失败，请稍后重试");
    } finally {
      setActionLoading(null);
      setShowConfirm(null);
      setReason("");
    }
  };

  return (
    <>
      <div className="admin-card" style={{ padding: 0, overflow: "hidden" }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>用户</th>
              <th>角色</th>
              <th>状态</th>
              <th>创建时间</th>
              <th style={{ width: 200 }}>操作</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: "center", padding: 40, color: "#9CA3AF" }}>
                  暂无用户
                </td>
              </tr>
            ) : (
              users.map((user) => (
                <tr key={user.id}>
                  <td>
                    <div>
                      <div style={{ fontWeight: 600, color: "#FFFFFF" }}>
                        {getUserName(user)}
                      </div>
                      <div style={{ fontSize: 13, color: "#9CA3AF" }}>
                        {user.email}
                      </div>
                    </div>
                  </td>
                  <td>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                      {user.roles.filter((r: typeof user.roles[number]) => r.isActive).map((role: typeof user.roles[number]) => (
                        <span
                          key={role.id}
                          className={`role-tag ${role.role}`}
                        >
                          {roleLabels[role.role] || role.role}
                          {role.isPrimary && " *"}
                        </span>
                      ))}
                      {user.roles.filter((r: typeof user.roles[number]) => r.isActive).length === 0 && (
                        <span style={{ color: "#9CA3AF", fontSize: 13 }}>无角色</span>
                      )}
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${statusLabels[user.status]?.className || ""}`}>
                      {statusLabels[user.status]?.label || user.status}
                    </span>
                  </td>
                  <td>
                    {new Date(user.createdAt).toLocaleDateString("zh-CN")}
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 8 }}>
                      <Link
                        href={`/admin/users/${user.id}`}
                        style={{
                          padding: "6px 12px",
                          fontSize: 13,
                          color: "#F6B17A",
                          textDecoration: "none",
                          fontWeight: 600,
                        }}
                      >
                        详情
                      </Link>

                      {user.status === "active" && (
                        <button
                          onClick={() => setShowConfirm({
                            userId: user.id,
                            action: "disable",
                            userName: getUserName(user),
                          })}
                          disabled={actionLoading === user.id}
                          style={{
                            padding: "6px 12px",
                            fontSize: 13,
                            color: "#F87171",
                            background: "transparent",
                            border: "none",
                            cursor: "pointer",
                            fontWeight: 600,
                          }}
                        >
                          禁用
                        </button>
                      )}

                      {user.status === "disabled" && (
                        <button
                          onClick={() => setShowConfirm({
                            userId: user.id,
                            action: "enable",
                            userName: getUserName(user),
                          })}
                          disabled={actionLoading === user.id}
                          style={{
                            padding: "6px 12px",
                            fontSize: 13,
                            color: "#4ADE80",
                            background: "transparent",
                            border: "none",
                            cursor: "pointer",
                            fontWeight: 600,
                          }}
                        >
                          启用
                        </button>
                      )}

                      {user.status === "pending_activation" && (
                        <button
                          onClick={() => setShowConfirm({
                            userId: user.id,
                            action: "resend",
                            userName: getUserName(user),
                          })}
                          disabled={actionLoading === user.id}
                          style={{
                            padding: "6px 12px",
                            fontSize: 13,
                            color: "#FBBF24",
                            background: "transparent",
                            border: "none",
                            cursor: "pointer",
                            fontWeight: 600,
                          }}
                        >
                          重发激活
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* 确认对话框 */}
      {showConfirm && (
        <div className="modal-overlay" onClick={() => setShowConfirm(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              {showConfirm.action === "disable" && "确认禁用用户"}
              {showConfirm.action === "enable" && "确认启用用户"}
              {showConfirm.action === "resend" && "重新发送激活邮件"}
            </div>

            <div style={{ marginBottom: 20 }}>
              <p style={{ color: "#E5E7EB", marginBottom: 16 }}>
                {showConfirm.action === "disable" && (
                  <>您确定要禁用用户 <strong>{showConfirm.userName}</strong> 吗？禁用后该用户将无法登录系统。</>
                )}
                {showConfirm.action === "enable" && (
                  <>您确定要启用用户 <strong>{showConfirm.userName}</strong> 吗？</>
                )}
                {showConfirm.action === "resend" && (
                  <>将向 <strong>{showConfirm.userName}</strong> 重新发送账号激活邮件。</>
                )}
              </p>

              {showConfirm.action === "disable" && (
                <div>
                  <label style={{
                    display: "block",
                    fontSize: 13,
                    fontWeight: 600,
                    color: "#9CA3AF",
                    marginBottom: 8,
                  }}>
                    禁用原因 *
                  </label>
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="请输入禁用原因..."
                    required
                    className="admin-input"
                    style={{ minHeight: 80, resize: "vertical" }}
                  />
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button
                onClick={() => {
                  setShowConfirm(null);
                  setReason("");
                }}
                className="btn-secondary"
              >
                取消
              </button>
              <button
                onClick={handleAction}
                disabled={actionLoading !== null || (showConfirm.action === "disable" && !reason)}
                className={showConfirm.action === "disable" ? "btn-danger" : "btn-primary"}
                style={{
                  background: showConfirm.action === "disable" ? "#F87171" : undefined,
                }}
              >
                {actionLoading ? "处理中..." : "确认"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
