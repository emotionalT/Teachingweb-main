"use client";

import { useState } from "react";
import Link from "next/link";
import "../login/login.css";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "请求失败");
        return;
      }

      setSuccess(true);
    } catch {
      setError("请求失败，请稍后再试");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="loginPage">
      <div className="accentBars">
        <span /><span /><span /><span /><span />
      </div>

      <div className="loginGrid" style={{ gridTemplateColumns: "1fr" }}>
        <div className="loginRight" style={{ minHeight: "100vh" }}>
          {success ? (
            <div className="loginCard">
              <div className="loginCardHeader">
                <div className="avatarRing">
                  <div className="avatarInner">
                    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#16A34A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 6L9 17l-5-5" />
                    </svg>
                  </div>
                </div>
                <h2>邮件已发送</h2>
                <p>如果该邮箱已注册，您将收到密码重置链接</p>
              </div>

              <div style={{
                padding: "14px 16px",
                borderRadius: 12,
                background: "rgba(22, 163, 74, 0.06)",
                border: "1px solid rgba(22, 163, 74, 0.15)",
                marginBottom: 20,
              }}>
                <p style={{
                  fontSize: 13,
                  color: "#475569",
                  lineHeight: 1.7,
                  margin: 0,
                  fontWeight: 500,
                }}>
                  请检查您的邮箱（包括垃圾邮件文件夹），点击邮件中的链接重置密码。
                </p>
              </div>

              <Link href="/login" style={{ textDecoration: "none", display: "block" }}>
                <button type="button" className="btnLogin">
                  <span className="btnText">返回登录</span>
                  <span className="btnArrow">→</span>
                </button>
              </Link>
            </div>
          ) : (
            <div className="loginCard">
              <div className="loginCardHeader">
                <div className="avatarRing">
                  <div className="avatarInner">
                    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="11" width="18" height="11" rx="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  </div>
                </div>
                <h2>忘记密码</h2>
                <p>输入您的邮箱，我们将发送重置链接</p>
              </div>

              {error && (
                <div className="loginError">
                  <div className="errorMsg">{error}</div>
                </div>
              )}

              <form onSubmit={handleSubmit}>
                <div className="formGroup">
                  <label className="formLabel">邮箱</label>
                  <div className="inputWrap">
                    <svg className="inputIcon" viewBox="0 0 24 24">
                      <rect x="2" y="4" width="20" height="16" rx="2" />
                      <path d="M22 4L12 13 2 4" />
                    </svg>
                    <input
                      type="email"
                      className="formInput"
                      placeholder="your@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      autoComplete="email"
                    />
                  </div>
                </div>

                <button type="submit" disabled={loading} className="btnLogin" style={{ marginTop: 8 }}>
                  <span className="btnText">{loading ? "发送中..." : "发送重置链接"}</span>
                  {!loading && <span className="btnArrow">→</span>}
                </button>
              </form>

              <div className="signupText">
                <Link href="/login" style={{
                  color: "var(--color-primary)",
                  textDecoration: "none",
                  fontWeight: 700,
                  fontSize: 13,
                }}>
                  ← 返回登录
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
