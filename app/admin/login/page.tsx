"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ROLE_COLORS, COMMON_COLORS } from "@/lib/colors";

const THEME = ROLE_COLORS.ADMIN;

type LoginStep = "credentials" | "2fa";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // 2FA 状态
  const [step, setStep] = useState<LoginStep>("credentials");
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [twoFactorType, setTwoFactorType] = useState<"totp" | "email">("email");
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [twoFactorMessage, setTwoFactorMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "登录失败");
        return;
      }

      // 检查是否需要两步验证
      if (data.requiresTwoFactor) {
        setStep("2fa");
        setTwoFactorType(data.twoFactorType);
        setPendingUserId(data.userId);
        setTwoFactorMessage(data.message || "");
        return;
      }

      // 登录成功，跳转到管理后台
      router.push("/admin");
      router.refresh();
    } catch {
      setError("网络错误，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  const handleTwoFactorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/admin/settings/2fa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: pendingUserId,
          code: twoFactorCode,
          type: twoFactorType,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "验证失败");
        return;
      }

      // 登录成功，跳转到管理后台
      router.push("/admin");
      router.refresh();
    } catch {
      setError("网络错误，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (twoFactorType !== "email") return;

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/admin/settings/2fa/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: pendingUserId }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "发送失败");
        return;
      }

      setTwoFactorMessage("验证码已重新发送到您的邮箱");
    } catch {
      setError("网络错误，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  const handleBackToCredentials = () => {
    setStep("credentials");
    setTwoFactorCode("");
    setPendingUserId(null);
    setError("");
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #1F2937 0%, #111827 100%)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: 20,
    }}>
      <div style={{
        background: "white",
        borderRadius: 16,
        padding: 48,
        width: "100%",
        maxWidth: 420,
        boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.5)",
      }}>
        {/* 警告标识 */}
        <div style={{
          background: THEME.primarySoft15,
          border: `1px solid ${THEME.primary}`,
          borderRadius: 8,
          padding: "12px 16px",
          marginBottom: 32,
          display: "flex",
          alignItems: "center",
          gap: 12,
        }}>
          <div style={{
            width: 32,
            height: 32,
            borderRadius: "50%",
            background: THEME.primary,
            color: "white",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 18,
            fontWeight: 700,
          }}>
            !
          </div>
          <div style={{ fontSize: 13, color: COMMON_COLORS.textStrong, fontWeight: 600 }}>
            仅限系统管理员访问
          </div>
        </div>

        {/* 标题 */}
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <h1 style={{
            fontSize: 28,
            fontWeight: 800,
            color: COMMON_COLORS.textStrong,
            marginBottom: 8,
          }}>
            {step === "credentials" ? "Admin Console" : "两步验证"}
          </h1>
          <p style={{ color: COMMON_COLORS.textMuted, fontSize: 14 }}>
            {step === "credentials" ? "系统管理后台" : twoFactorMessage}
          </p>
        </div>

        {step === "credentials" ? (
          /* 登录表单 */
          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: 20 }}>
              <label style={{
                display: "block",
                fontSize: 13,
                fontWeight: 600,
                color: COMMON_COLORS.textSecondary,
                marginBottom: 8,
              }}>
                管理员邮箱
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                required
                style={{
                  width: "100%",
                  padding: "14px 16px",
                  border: `1px solid ${COMMON_COLORS.border}`,
                  borderRadius: 8,
                  fontSize: 15,
                  outline: "none",
                  transition: "all 0.15s ease",
                }}
              />
            </div>

            <div style={{ marginBottom: 24 }}>
              <label style={{
                display: "block",
                fontSize: 13,
                fontWeight: 600,
                color: COMMON_COLORS.textSecondary,
                marginBottom: 8,
              }}>
                密码
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="请输入密码"
                required
                style={{
                  width: "100%",
                  padding: "14px 16px",
                  border: `1px solid ${COMMON_COLORS.border}`,
                  borderRadius: 8,
                  fontSize: 15,
                  outline: "none",
                  transition: "all 0.15s ease",
                }}
              />
            </div>

            {error && (
              <div style={{
                background: "rgba(220, 38, 38, 0.1)",
                border: "1px solid rgba(220, 38, 38, 0.3)",
                borderRadius: 8,
                padding: "12px 16px",
                marginBottom: 20,
                color: "#991B1B",
                fontSize: 14,
              }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{
                width: "100%",
                padding: "14px 24px",
                background: loading ? COMMON_COLORS.textMuted : THEME.primary,
                color: "white",
                border: "none",
                borderRadius: 8,
                fontSize: 15,
                fontWeight: 700,
                cursor: loading ? "not-allowed" : "pointer",
                transition: "all 0.15s ease",
                boxShadow: loading ? "none" : `0 8px 20px ${THEME.primary}50`,
              }}
            >
              {loading ? "登录中..." : "登录管理后台"}
            </button>
          </form>
        ) : (
          /* 两步验证表单 */
          <form onSubmit={handleTwoFactorSubmit}>
            <div style={{ marginBottom: 24 }}>
              <label style={{
                display: "block",
                fontSize: 13,
                fontWeight: 600,
                color: COMMON_COLORS.textSecondary,
                marginBottom: 8,
              }}>
                {twoFactorType === "totp" ? "身份验证器验证码" : "邮箱验证码"}
              </label>
              <input
                type="text"
                value={twoFactorCode}
                onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="请输入6位验证码"
                required
                maxLength={6}
                autoFocus
                style={{
                  width: "100%",
                  padding: "14px 16px",
                  border: `1px solid ${COMMON_COLORS.border}`,
                  borderRadius: 8,
                  fontSize: 24,
                  fontWeight: 600,
                  letterSpacing: "0.5em",
                  textAlign: "center",
                  outline: "none",
                  transition: "all 0.15s ease",
                }}
              />
            </div>

            {error && (
              <div style={{
                background: "rgba(220, 38, 38, 0.1)",
                border: "1px solid rgba(220, 38, 38, 0.3)",
                borderRadius: 8,
                padding: "12px 16px",
                marginBottom: 20,
                color: "#991B1B",
                fontSize: 14,
              }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || twoFactorCode.length !== 6}
              style={{
                width: "100%",
                padding: "14px 24px",
                background: (loading || twoFactorCode.length !== 6) ? COMMON_COLORS.textMuted : THEME.primary,
                color: "white",
                border: "none",
                borderRadius: 8,
                fontSize: 15,
                fontWeight: 700,
                cursor: (loading || twoFactorCode.length !== 6) ? "not-allowed" : "pointer",
                transition: "all 0.15s ease",
                boxShadow: (loading || twoFactorCode.length !== 6) ? "none" : `0 8px 20px ${THEME.primary}50`,
              }}
            >
              {loading ? "验证中..." : "验证"}
            </button>

            <div style={{
              display: "flex",
              justifyContent: "space-between",
              marginTop: 16,
            }}>
              <button
                type="button"
                onClick={handleBackToCredentials}
                style={{
                  background: "transparent",
                  border: "none",
                  color: COMMON_COLORS.textMuted,
                  fontSize: 13,
                  cursor: "pointer",
                }}
              >
                返回登录
              </button>

              {twoFactorType === "email" && (
                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={loading}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: loading ? COMMON_COLORS.textMuted : THEME.primary,
                    fontSize: 13,
                    cursor: loading ? "not-allowed" : "pointer",
                  }}
                >
                  重新发送验证码
                </button>
              )}
            </div>
          </form>
        )}

        {/* 返回链接 */}
        <div style={{
          textAlign: "center",
          marginTop: 24,
          paddingTop: 24,
          borderTop: `1px solid ${COMMON_COLORS.border}`,
        }}>
          <a
            href="/login"
            style={{
              color: COMMON_COLORS.textMuted,
              fontSize: 13,
              textDecoration: "none",
            }}
          >
            返回普通登录
          </a>
        </div>
      </div>
    </div>
  );
}
