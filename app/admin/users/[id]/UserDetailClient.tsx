"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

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
};

type Props = {
  userId: string;
  userName: string;
  userEmail: string;
  status: string;
  roles: string[];
};

const allRoles = [
  { value: "student", label: "学生" },
  { value: "parent", label: "家长" },
  { value: "task_teacher", label: "任务教师" },
  { value: "in_class_teacher", label: "随堂教师" },
  { value: "admin", label: "管理员" },
];

export default function UserDetailClient({ userId, userName, userEmail, status, roles }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState<"disable" | "enable" | "role" | "resend" | "edit" | "delete" | null>(null);
  const [reason, setReason] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<string[]>(roles);

  // 编辑表单状态
  const [editEmail, setEditEmail] = useState(userEmail);
  const [editName, setEditName] = useState(userName || "");

  const handleAction = async (action: "disable" | "enable" | "resend") => {
    setLoading(true);
    try {
      const endpoint =
        action === "disable"
          ? "/api/admin/users/disable"
          : action === "enable"
          ? "/api/admin/users/enable"
          : "/api/admin/users/resend-activation";

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          reason: reason || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        alert(data.error || "操作失败");
        return;
      }

      router.refresh();
      setShowModal(null);
      setReason("");
    } catch {
      alert("操作失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  const handleRoleChange = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          roles: selectedRoles,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        alert(data.error || "操作失败");
        return;
      }

      router.refresh();
      setShowModal(null);
    } catch {
      alert("操作失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  const toggleRole = (role: string) => {
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const handleEdit = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: editEmail !== userEmail ? editEmail : undefined,
          name: editName !== (userName || "") ? editName : undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        alert(data.error || "操作失败");
        return;
      }

      router.refresh();
      setShowModal(null);
    } catch {
      alert("操作失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });

      if (!res.ok) {
        const data = await res.json();
        alert(data.error || "操作失败");
        return;
      }

      router.push("/admin/users");
    } catch {
      alert("操作失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  const openEditModal = () => {
    setEditEmail(userEmail);
    setEditName(userName || "");
    setShowModal("edit");
  };

  const openDeleteModal = () => {
    setReason("");
    setShowModal("delete");
  };

  return (
    <>
      {/* 操作按钮 */}
      <div
        className="admin-card"
        style={{
          marginTop: 24,
          display: "flex",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <button className="btn-primary" onClick={() => setShowModal("role")}>
          修改角色
        </button>

        {status === "active" && (
          <button className="btn-danger" onClick={() => setShowModal("disable")}>
            禁用账号
          </button>
        )}

        {status === "disabled" && (
          <button
            className="btn-secondary"
            style={{ borderColor: COLORS.success, color: COLORS.success }}
            onClick={() => setShowModal("enable")}
          >
            启用账号
          </button>
        )}

        {status === "pending_activation" && (
          <button
            className="btn-secondary"
            style={{ borderColor: COLORS.warning, color: COLORS.warning }}
            onClick={() => setShowModal("resend")}
          >
            重发激活邮件
          </button>
        )}

        {status !== "deleted" && (
          <>
            <button className="btn-secondary" onClick={openEditModal}>
              编辑信息
            </button>
            <button className="btn-danger" onClick={openDeleteModal}>
              删除用户
            </button>
          </>
        )}
      </div>

      {/* 禁用确认对话框 */}
      {showModal === "disable" && (
        <div className="modal-overlay" onClick={() => setShowModal(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">确认禁用用户</div>
            <p style={{ color: COLORS.textLight, marginBottom: 16 }}>
              您确定要禁用用户 <strong>{userName}</strong> 吗？禁用后该用户将无法登录系统。
            </p>
            <div style={{ marginBottom: 16 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 13,
                  fontWeight: 600,
                  color: COLORS.textMuted,
                  marginBottom: 8,
                }}
              >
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
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowModal(null)}>
                取消
              </button>
              <button
                className="btn-danger"
                style={{ background: COLORS.danger }}
                onClick={() => handleAction("disable")}
                disabled={loading || !reason}
              >
                {loading ? "处理中..." : "确认禁用"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 启用确认对话框 */}
      {showModal === "enable" && (
        <div className="modal-overlay" onClick={() => setShowModal(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">确认启用用户</div>
            <p style={{ color: COLORS.textLight, marginBottom: 16 }}>
              您确定要启用用户 <strong>{userName}</strong> 吗？
            </p>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowModal(null)}>
                取消
              </button>
              <button
                className="btn-primary"
                onClick={() => handleAction("enable")}
                disabled={loading}
              >
                {loading ? "处理中..." : "确认启用"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 重发激活邮件确认 */}
      {showModal === "resend" && (
        <div className="modal-overlay" onClick={() => setShowModal(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">重新发送激活邮件</div>
            <p style={{ color: COLORS.textLight, marginBottom: 16 }}>
              将向 <strong>{userName}</strong> 重新发送账号激活邮件。
            </p>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowModal(null)}>
                取消
              </button>
              <button
                className="btn-primary"
                onClick={() => handleAction("resend")}
                disabled={loading}
              >
                {loading ? "发送中..." : "发送邮件"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 角色管理对话框 */}
      {showModal === "role" && (
        <div className="modal-overlay" onClick={() => setShowModal(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">修改用户角色</div>
            <p style={{ color: COLORS.textMuted, marginBottom: 16, fontSize: 14 }}>
              选择要分配给此用户的角色（可多选）
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {allRoles.map((role) => (
                <label
                  key={role.value}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: 12,
                    background: selectedRoles.includes(role.value)
                      ? `${COLORS.accent}15`
                      : COLORS.bgDark,
                    border: `1px solid ${
                      selectedRoles.includes(role.value) ? COLORS.accent : COLORS.border
                    }`,
                    borderRadius: 8,
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selectedRoles.includes(role.value)}
                    onChange={() => toggleRole(role.value)}
                    style={{ width: 18, height: 18, accentColor: COLORS.accent }}
                  />
                  <span style={{ color: COLORS.textWhite, fontWeight: 600 }}>
                    {role.label}
                  </span>
                </label>
              ))}
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowModal(null)}>
                取消
              </button>
              <button
                className="btn-primary"
                onClick={handleRoleChange}
                disabled={loading || selectedRoles.length === 0}
              >
                {loading ? "保存中..." : "保存"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 编辑用户信息对话框 */}
      {showModal === "edit" && (
        <div className="modal-overlay" onClick={() => setShowModal(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">编辑用户信息</div>
            <div style={{ marginBottom: 16 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 13,
                  fontWeight: 600,
                  color: COLORS.textMuted,
                  marginBottom: 8,
                }}
              >
                邮箱
              </label>
              <input
                type="email"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                className="admin-input"
                placeholder="用户邮箱"
              />
            </div>
            <div style={{ marginBottom: 16 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 13,
                  fontWeight: 600,
                  color: COLORS.textMuted,
                  marginBottom: 8,
                }}
              >
                姓名
              </label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="admin-input"
                placeholder="用户姓名（可选）"
              />
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowModal(null)}>
                取消
              </button>
              <button
                className="btn-primary"
                onClick={handleEdit}
                disabled={loading || !editEmail}
              >
                {loading ? "保存中..." : "保存"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 删除用户确认对话框 */}
      {showModal === "delete" && (
        <div className="modal-overlay" onClick={() => setShowModal(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header" style={{ color: COLORS.danger }}>
              确认删除用户
            </div>
            <p style={{ color: COLORS.textLight, marginBottom: 16 }}>
              您确定要删除用户 <strong>{userName || userEmail}</strong> 吗？
            </p>
            <p style={{ color: COLORS.warning, fontSize: 13, marginBottom: 16 }}>
              ⚠️ 删除后用户将无法登录系统，相关绑定关系将被冻结。
            </p>
            <div style={{ marginBottom: 16 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 13,
                  fontWeight: 600,
                  color: COLORS.textMuted,
                  marginBottom: 8,
                }}
              >
                删除原因 *
              </label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="请输入删除原因..."
                required
                className="admin-input"
                style={{ minHeight: 80, resize: "vertical" }}
              />
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowModal(null)}>
                取消
              </button>
              <button
                className="btn-danger"
                style={{ background: COLORS.danger }}
                onClick={handleDelete}
                disabled={loading || !reason}
              >
                {loading ? "处理中..." : "确认删除"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
