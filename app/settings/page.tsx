"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import UserAvatar from "@/components/UserAvatar";

const COLORS = {
  textStrong: "#0f172a",
  text: "#334155",
  textMuted: "#64748b",
  border: "#e2e8f0",
  bg: "#ffffff",
  bgMuted: "#f8fafc",
  primary: "#1e3a8a",
  primaryHover: "#1e40af",
  danger: "#dc2626",
  success: "#16a34a",
};

type UserProfile = {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  roles: string[];
};

const roleLabels: Record<string, string> = {
  student: "学生",
  parent: "家长",
  task_teacher: "任务教师",
  in_class_teacher: "随堂教师",
  admin: "管理员",
};

export default function SettingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [name, setName] = useState("");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const res = await fetch("/api/profile");
      const data = await res.json();
      if (data.ok) {
        setUser(data.user);
        setName(data.user.name || "");
      } else {
        setMessage({ type: "error", text: data.error || "加载失败" });
      }
    } catch {
      setMessage({ type: "error", text: "加载失败" });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveName = async () => {
    if (!user) return;
    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() || null }),
      });
      const data = await res.json();

      if (data.ok) {
        setUser({ ...user, name: data.user.name });
        setMessage({ type: "success", text: "保存成功" });
      } else {
        setMessage({ type: "error", text: data.error || "保存失败" });
      }
    } catch {
      setMessage({ type: "error", text: "保存失败" });
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setUploading(true);
    setMessage(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/profile/avatar", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (data.ok) {
        setUser({ ...user, avatarUrl: data.url });
        setMessage({ type: "success", text: "头像已更新" });
      } else {
        setMessage({ type: "error", text: data.error || "上传失败" });
      }
    } catch {
      setMessage({ type: "error", text: "上传失败" });
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleDeleteAvatar = async () => {
    if (!user?.avatarUrl) return;
    if (!confirm("确定要删除头像吗？")) return;

    setUploading(true);
    setMessage(null);

    try {
      const res = await fetch("/api/profile/avatar", { method: "DELETE" });
      const data = await res.json();

      if (data.ok) {
        setUser({ ...user, avatarUrl: null });
        setMessage({ type: "success", text: "头像已删除" });
      } else {
        setMessage({ type: "error", text: data.error || "删除失败" });
      }
    } catch {
      setMessage({ type: "error", text: "删除失败" });
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: 32, color: COLORS.textMuted }}>
        加载中...
      </div>
    );
  }

  if (!user) {
    return (
      <div style={{ padding: 32 }}>
        <div style={{ color: COLORS.danger, marginBottom: 16 }}>
          无法加载用户信息
        </div>
        <button
          onClick={() => router.back()}
          style={{
            color: COLORS.primary,
            background: "none",
            border: "none",
            cursor: "pointer",
            fontSize: 14,
          }}
        >
          返回
        </button>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 600, margin: "0 auto", padding: 32 }}>
      {/* 返回按钮 */}
      <button
        onClick={() => router.back()}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 8,
          color: COLORS.textMuted,
          background: "none",
          border: "none",
          cursor: "pointer",
          fontSize: 14,
          marginBottom: 24,
          padding: 0,
        }}
      >
        ← 返回
      </button>

      <h1 style={{
        fontSize: 24,
        fontWeight: 900,
        color: COLORS.textStrong,
        marginBottom: 32,
      }}>
        个人设置
      </h1>

      {/* 消息提示 */}
      {message && (
        <div
          style={{
            padding: 12,
            borderRadius: 8,
            marginBottom: 24,
            background: message.type === "success" ? "rgba(22,163,74,0.1)" : "rgba(220,38,38,0.1)",
            color: message.type === "success" ? COLORS.success : COLORS.danger,
            fontSize: 14,
            fontWeight: 600,
          }}
        >
          {message.text}
        </div>
      )}

      {/* 头像区域 */}
      <div
        style={{
          background: COLORS.bg,
          border: `1px solid ${COLORS.border}`,
          borderRadius: 12,
          padding: 24,
          marginBottom: 24,
        }}
      >
        <div style={{ fontSize: 14, fontWeight: 700, color: COLORS.textStrong, marginBottom: 16 }}>
          头像
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div
            onClick={handleAvatarClick}
            style={{
              cursor: uploading ? "wait" : "pointer",
              opacity: uploading ? 0.5 : 1,
            }}
          >
            <UserAvatar
              name={user.name}
              email={user.email}
              avatarUrl={user.avatarUrl}
              size={80}
              bgColor="#1e3a8a"
              textColor="#ffffff"
            />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <button
              onClick={handleAvatarClick}
              disabled={uploading}
              style={{
                padding: "8px 16px",
                borderRadius: 6,
                border: `1px solid ${COLORS.primary}`,
                background: "transparent",
                color: COLORS.primary,
                fontSize: 13,
                fontWeight: 700,
                cursor: uploading ? "wait" : "pointer",
              }}
            >
              {uploading ? "上传中..." : "更换头像"}
            </button>
            {user.avatarUrl && (
              <button
                onClick={handleDeleteAvatar}
                disabled={uploading}
                style={{
                  padding: "8px 16px",
                  borderRadius: 6,
                  border: `1px solid ${COLORS.danger}`,
                  background: "transparent",
                  color: COLORS.danger,
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: uploading ? "wait" : "pointer",
                }}
              >
                删除头像
              </button>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp"
            onChange={handleFileChange}
            style={{ display: "none" }}
          />
        </div>
        <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 12 }}>
          支持 JPG、PNG、GIF、WebP 格式，最大 2MB
        </div>
      </div>

      {/* 姓名区域 */}
      <div
        style={{
          background: COLORS.bg,
          border: `1px solid ${COLORS.border}`,
          borderRadius: 12,
          padding: 24,
          marginBottom: 24,
        }}
      >
        <div style={{ fontSize: 14, fontWeight: 700, color: COLORS.textStrong, marginBottom: 16 }}>
          显示名称
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="输入您的姓名"
            maxLength={50}
            style={{
              flex: 1,
              padding: "10px 14px",
              borderRadius: 6,
              border: `1px solid ${COLORS.border}`,
              fontSize: 14,
              color: COLORS.text,
              outline: "none",
            }}
          />
          <button
            onClick={handleSaveName}
            disabled={saving || name === (user.name || "")}
            style={{
              padding: "10px 20px",
              borderRadius: 6,
              border: "none",
              background: saving || name === (user.name || "") ? COLORS.textMuted : COLORS.primary,
              color: "#ffffff",
              fontSize: 14,
              fontWeight: 700,
              cursor: saving || name === (user.name || "") ? "not-allowed" : "pointer",
            }}
          >
            {saving ? "保存中..." : "保存"}
          </button>
        </div>
        <div style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 12 }}>
          此名称将显示在您的个人主页和互动中
        </div>
      </div>

      {/* 账户信息（只读） */}
      <div
        style={{
          background: COLORS.bgMuted,
          border: `1px solid ${COLORS.border}`,
          borderRadius: 12,
          padding: 24,
        }}
      >
        <div style={{ fontSize: 14, fontWeight: 700, color: COLORS.textStrong, marginBottom: 16 }}>
          账户信息
        </div>
        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 12, color: COLORS.textMuted, marginBottom: 4 }}>邮箱</div>
          <div style={{ fontSize: 14, color: COLORS.text }}>{user.email}</div>
        </div>
        <div>
          <div style={{ fontSize: 12, color: COLORS.textMuted, marginBottom: 4 }}>角色</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {user.roles.map((role) => (
              <span
                key={role}
                style={{
                  padding: "4px 10px",
                  borderRadius: 999,
                  background: COLORS.primary,
                  color: "#ffffff",
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                {roleLabels[role] || role}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
