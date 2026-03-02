"use client";

import { useState, useEffect } from "react";

export default function CleanupButton() {
  const [stats, setStats] = useState<{
    totalLogs: number;
    expiredLogs: number;
    retentionDays: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const res = await fetch("/api/admin/settings/cleanup-logs");
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch (error) {
      console.error("加载统计失败:", error);
    }
  };

  const handleCleanup = async () => {
    if (!stats?.expiredLogs) return;

    if (
      !confirm(
        `确定要清理 ${stats.expiredLogs} 条超过 ${stats.retentionDays} 天的日志吗？此操作不可恢复。`
      )
    ) {
      return;
    }

    setLoading(true);
    setMessage(null);

    try {
      const res = await fetch("/api/admin/settings/cleanup-logs", {
        method: "POST",
      });

      const data = await res.json();

      if (res.ok) {
        setMessage({
          type: "success",
          text: `清理完成：删除了 ${data.deleted.auditLogs} 条审计日志、${data.deleted.loginAttempts} 条登录记录、${data.deleted.twoFactorCodes} 条验证码`,
        });
        // 刷新页面以显示最新数据
        setTimeout(() => {
          window.location.reload();
        }, 2000);
      } else {
        setMessage({ type: "error", text: data.error || "清理失败" });
      }
    } catch {
      setMessage({ type: "error", text: "清理失败" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 16,
        padding: "12px 16px",
        background: "#2D3250",
        borderRadius: 8,
        marginBottom: 16,
      }}
    >
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 14, color: "#E5E7EB" }}>
          {stats ? (
            <>
              共 {stats.totalLogs} 条日志，其中{" "}
              <span style={{ color: stats.expiredLogs > 0 ? "#FBBF24" : "#4ADE80" }}>
                {stats.expiredLogs} 条
              </span>{" "}
              超过 {stats.retentionDays} 天
            </>
          ) : (
            "加载中..."
          )}
        </div>
        {message && (
          <div
            style={{
              fontSize: 13,
              marginTop: 8,
              color: message.type === "success" ? "#4ADE80" : "#F87171",
            }}
          >
            {message.text}
          </div>
        )}
      </div>
      <button
        className="btn-secondary"
        onClick={handleCleanup}
        disabled={loading || !stats?.expiredLogs}
        style={{
          opacity: loading || !stats?.expiredLogs ? 0.5 : 1,
        }}
      >
        {loading ? "清理中..." : "清理过期日志"}
      </button>
    </div>
  );
}
