"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function LinkChildPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const res = await fetch("/api/parent/link-child", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim() }),
      });

      const data = await res.json();

      if (data.ok) {
        setSuccess(`成功关联 ${data.child.name} 的学习账号`);
        setTimeout(() => {
          router.push("/parent/dashboard");
        }, 1500);
      } else {
        setError(data.error || "关联失败");
      }
    } catch {
      setError("关联失败");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {/* 页面标题 */}
      <div className="pageHeader">
        <div>
          <h1 className="pageTitle">关联孩子的学习账号</h1>
          <p className="pageSubtitle">输入教师提供的邀请码来关联孩子的账户</p>
        </div>
      </div>

      <div style={{ maxWidth: 480, margin: "0 auto" }}>
        <div className="card cardPadLg">
          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: 20 }}>
              <label style={{
                display: "block",
                fontSize: 13,
                fontWeight: 800,
                color: "var(--navy-900)",
                marginBottom: 8,
              }}>
                邀请码
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="输入6位邀请码"
                className="input"
                style={{
                  textAlign: "center",
                  fontSize: 24,
                  letterSpacing: 8,
                  padding: "16px 12px",
                  fontWeight: 900,
                }}
                maxLength={6}
                required
              />
              <div style={{
                fontSize: 12,
                fontWeight: 600,
                color: "var(--muted)",
                marginTop: 8,
              }}>
                请向孩子的老师获取邀请码
              </div>
            </div>

            {error && (
              <div style={{
                padding: 12,
                background: "rgba(220, 38, 38, 0.06)",
                borderLeft: "3px solid #dc2626",
                borderRadius: "0 10px 10px 0",
                color: "#991b1b",
                fontSize: 13,
                fontWeight: 700,
                marginBottom: 16,
              }}>
                {error}
              </div>
            )}

            {success && (
              <div style={{
                padding: 12,
                background: "rgba(22, 163, 74, 0.06)",
                borderLeft: "3px solid #16a34a",
                borderRadius: "0 10px 10px 0",
                color: "#166534",
                fontSize: 13,
                fontWeight: 700,
                marginBottom: 16,
              }}>
                {success}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || code.length < 6}
              className="btn btnPrimary"
              style={{
                width: "100%",
                padding: "14px 20px",
                fontSize: 15,
                opacity: loading || code.length < 6 ? 0.6 : 1,
                cursor: loading || code.length < 6 ? "not-allowed" : "pointer",
              }}
            >
              {loading ? "关联中..." : "关联学习账号"}
            </button>
          </form>

          <div style={{ marginTop: 20, textAlign: "center" }}>
            <Link
              href="/parent/dashboard"
              className="link"
            >
              返回仪表盘
            </Link>
          </div>
        </div>

        {/* 说明卡片 */}
        <div className="card cardPad" style={{ marginTop: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <div style={{ width: 4, height: 16, background: "#f59e0b", borderRadius: 2 }} />
            <h3 style={{ fontSize: 14, fontWeight: 900, color: "var(--navy-900)" }}>
              使用说明
            </h3>
          </div>
          <ol style={{
            margin: 0,
            paddingLeft: 20,
            fontSize: 13,
            fontWeight: 600,
            color: "var(--muted)",
            lineHeight: 1.8,
          }}>
            <li>联系孩子的老师获取6位邀请码</li>
            <li>在上方输入框中输入邀请码</li>
            <li>点击「关联学习账号」按钮完成关联</li>
            <li>每位家长最多可关联2个孩子的学习账号</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
