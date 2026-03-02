"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function JoinClassPage() {
  const router = useRouter();
  const [classCode, setClassCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const res = await fetch("/api/in-class-teacher/join-class", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classCode: classCode.trim() }),
      });

      const data = await res.json();

      if (data.ok) {
        setSuccess(`成功加入 ${data.className}`);
        setTimeout(() => {
          router.push("/in-class-teacher/dashboard");
        }, 1500);
      } else {
        setError(data.error || "加入班级失败");
      }
    } catch (err) {
      console.error("Join class error:", err);
      setError("发生错误");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {/* 页面标题 */}
      <div className="pageHeader">
        <div>
          <h1 className="pageTitle">加入班级</h1>
          <p className="pageSubtitle">输入任务教师提供的班级代码</p>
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
                班级代码
              </label>
              <input
                type="text"
                value={classCode}
                onChange={(e) => setClassCode(e.target.value.toUpperCase())}
                placeholder="输入班级代码"
                className="input"
                style={{
                  textAlign: "center",
                  fontSize: 24,
                  letterSpacing: 8,
                  padding: "16px 12px",
                  fontWeight: 900,
                }}
                maxLength={10}
                required
              />
              <div style={{
                fontSize: 12,
                fontWeight: 600,
                color: "var(--muted)",
                marginTop: 8,
              }}>
                请向任务教师获取班级代码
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
              disabled={loading || !classCode.trim()}
              className="btn btnPrimary"
              style={{
                width: "100%",
                padding: "14px 20px",
                fontSize: 15,
                opacity: loading || !classCode.trim() ? 0.6 : 1,
                cursor: loading || !classCode.trim() ? "not-allowed" : "pointer",
              }}
            >
              {loading ? "加入中..." : "加入班级"}
            </button>
          </form>

          <div style={{ marginTop: 20, textAlign: "center" }}>
            <Link
              href="/in-class-teacher/dashboard"
              className="link"
            >
              返回仪表盘
            </Link>
          </div>
        </div>

        {/* 说明卡片 */}
        <div
          className="card cardPad"
          style={{
            marginTop: 20,
            background: "rgba(245, 158, 11, 0.06)",
            borderLeft: "4px solid #f59e0b",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <span style={{ fontSize: 18 }}>!</span>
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
            <li>联系任务教师获取班级代码</li>
            <li>在上方输入框中输入代码</li>
            <li>点击「加入班级」按钮完成加入</li>
            <li>加入后即可查看班级学生和任务进度</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
