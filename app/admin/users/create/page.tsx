"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
};

const roleOptions = [
  { value: "student", label: "学生", description: "可以完成任务、自学、查看成绩" },
  { value: "task_teacher", label: "任务教师", description: "可以创建课程、任务、批改作业" },
  { value: "in_class_teacher", label: "随堂教师", description: "可以查看学生、记录笔记、写评语" },
  { value: "parent", label: "家长", description: "可以查看绑定孩子的成绩和任务" },
  { value: "admin", label: "管理员", description: "可以管理用户、绑定关系、系统设置" },
];

export default function CreateUserPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<{ email: string; emailSent: boolean } | null>(null);

  const toggleRole = (role: string) => {
    setSelectedRoles((prev) =>
      prev.includes(role)
        ? prev.filter((r) => r !== role)
        : [...prev, role]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          name,
          roles: selectedRoles,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "创建失败");
        return;
      }

      setSuccess({
        email: data.user.email,
        emailSent: data.emailSent,
      });
    } catch {
      setError("网络错误，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div style={{ maxWidth: 600, margin: "0 auto" }}>
        <div className="admin-card" style={{ textAlign: "center", padding: 48 }}>
          <div style={{
            width: 64,
            height: 64,
            borderRadius: "50%",
            background: "rgba(74, 222, 128, 0.2)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 24px",
            fontSize: 32,
            color: COLORS.success,
          }}>
            &#10003;
          </div>
          <h2 style={{ fontSize: 24, fontWeight: 700, marginBottom: 16, color: COLORS.textWhite }}>
            用户创建成功
          </h2>
          <p style={{ color: COLORS.textMuted, marginBottom: 8 }}>
            已创建用户 <strong style={{ color: COLORS.textLight }}>{success.email}</strong>
          </p>
          {success.emailSent ? (
            <p style={{ color: COLORS.success }}>
              激活邮件已发送，用户可通过邮件中的链接设置密码
            </p>
          ) : (
            <p style={{ color: COLORS.warning }}>
              激活邮件发送失败，请手动重发或检查邮件配置
            </p>
          )}
          <div style={{ marginTop: 32, display: "flex", gap: 16, justifyContent: "center" }}>
            <button
              onClick={() => {
                setSuccess(null);
                setEmail("");
                setName("");
                setSelectedRoles([]);
              }}
              className="btn-primary"
            >
              继续创建
            </button>
            <Link href="/admin/users" className="btn-secondary" style={{ textDecoration: "none" }}>
              返回列表
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 600, margin: "0 auto" }}>
      <div style={{ marginBottom: 32 }}>
        <Link href="/admin/users" style={{ color: COLORS.textMuted, textDecoration: "none", fontSize: 14 }}>
          &#8592; 返回用户列表
        </Link>
        <h1 style={{ fontSize: 28, fontWeight: 800, marginTop: 16, color: COLORS.textWhite }}>
          创建用户
        </h1>
        <p style={{ color: COLORS.textMuted, marginTop: 8 }}>
          创建新用户后，系统将发送激活邮件，用户通过邮件链接设置密码
        </p>
      </div>

      <form onSubmit={handleSubmit} className="admin-card">
        {/* 邮箱 */}
        <div style={{ marginBottom: 24 }}>
          <label style={{
            display: "block",
            fontSize: 14,
            fontWeight: 600,
            color: COLORS.textLight,
            marginBottom: 8,
          }}>
            邮箱地址 *
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="user@example.com"
            required
            className="admin-input"
          />
        </div>

        {/* 姓名 */}
        <div style={{ marginBottom: 24 }}>
          <label style={{
            display: "block",
            fontSize: 14,
            fontWeight: 600,
            color: COLORS.textLight,
            marginBottom: 8,
          }}>
            姓名
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="用户姓名（可选）"
            className="admin-input"
          />
        </div>

        {/* 角色选择 */}
        <div style={{ marginBottom: 24 }}>
          <label style={{
            display: "block",
            fontSize: 14,
            fontWeight: 600,
            color: COLORS.textLight,
            marginBottom: 12,
          }}>
            分配角色 * <span style={{ fontWeight: 400, color: COLORS.textMuted }}>（可多选）</span>
          </label>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {roleOptions.map((role) => (
              <label
                key={role.value}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 12,
                  padding: 16,
                  border: `2px solid ${selectedRoles.includes(role.value) ? COLORS.accent : COLORS.border}`,
                  borderRadius: 8,
                  cursor: "pointer",
                  background: selectedRoles.includes(role.value) ? `${COLORS.accent}15` : COLORS.bgDark,
                  transition: "all 0.15s ease",
                }}
              >
                <input
                  type="checkbox"
                  checked={selectedRoles.includes(role.value)}
                  onChange={() => toggleRole(role.value)}
                  style={{ marginTop: 2, accentColor: COLORS.accent }}
                />
                <div>
                  <div style={{ fontWeight: 600, color: COLORS.textWhite }}>
                    {role.label}
                  </div>
                  <div style={{ fontSize: 13, color: COLORS.textMuted, marginTop: 4 }}>
                    {role.description}
                  </div>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* 提示信息 */}
        <div style={{
          background: COLORS.bgDark,
          border: `1px solid ${COLORS.border}`,
          borderRadius: 8,
          padding: 16,
          marginBottom: 24,
          fontSize: 14,
          color: COLORS.textMuted,
        }}>
          <strong style={{ color: COLORS.textLight }}>提示：</strong>
          <ul style={{ margin: "8px 0 0", paddingLeft: 20 }}>
            <li>学生账号请通过班级邀请码方式创建</li>
            <li>一个用户可以拥有多个角色（如同时是任务教师和家长）</li>
            <li>管理员角色需要单独进入管理后台使用</li>
          </ul>
        </div>

        {error && (
          <div style={{
            background: "rgba(248, 113, 113, 0.15)",
            border: "1px solid rgba(248, 113, 113, 0.4)",
            borderRadius: 8,
            padding: "12px 16px",
            marginBottom: 24,
            color: COLORS.danger,
            fontSize: 14,
          }}>
            {error}
          </div>
        )}

        <div style={{ display: "flex", gap: 16 }}>
          <button
            type="submit"
            disabled={loading || selectedRoles.length === 0}
            className="btn-primary"
            style={{
              flex: 1,
              opacity: loading || selectedRoles.length === 0 ? 0.5 : 1,
            }}
          >
            {loading ? "创建中..." : "创建用户"}
          </button>
          <Link
            href="/admin/users"
            className="btn-secondary"
            style={{ textDecoration: "none" }}
          >
            取消
          </Link>
        </div>
      </form>
    </div>
  );
}
