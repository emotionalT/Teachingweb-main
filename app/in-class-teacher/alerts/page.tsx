"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface Alert {
  id: string;
  studentId: string;
  studentName: string;
  content: string;
  severity: "urgent" | "attention";
  createdAt: string;
}

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAlerts();
  }, []);

  const fetchAlerts = async () => {
    try {
      const res = await fetch("/api/in-class-teacher/alerts");
      const data = await res.json();
      if (data.ok) {
        setAlerts(data.alerts);
      }
    } catch (error) {
      console.error("Failed to fetch alerts:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: 48 }}>
        <div style={{ color: "var(--primary)", fontSize: 14, fontWeight: 700 }}>加载中...</div>
      </div>
    );
  }

  const urgentAlerts = alerts.filter(a => a.severity === "urgent");
  const attentionAlerts = alerts.filter(a => a.severity === "attention");

  return (
    <div>
      {/* 页面标题 */}
      <div className="pageHeader">
        <div>
          <h1 className="pageTitle">警报</h1>
          <p className="pageSubtitle">需要关注的学生情况</p>
        </div>
      </div>

      {alerts.length === 0 ? (
        <div className="card cardPadLg" style={{ textAlign: "center" }}>
          <div style={{
            width: 64,
            height: 64,
            margin: "0 auto 20px",
            background: "rgba(34, 197, 94, 0.1)",
            borderRadius: 18,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 28,
            color: "#22c55e",
          }}>
            OK
          </div>
          <h2 style={{ fontSize: 18, fontWeight: 900, color: "var(--navy-900)", marginBottom: 8 }}>
            暂无警报
          </h2>
          <p style={{ fontSize: 14, fontWeight: 600, color: "var(--muted)" }}>
            所有学生表现良好
          </p>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 24 }}>
          {/* 紧急警报 */}
          {urgentAlerts.length > 0 && (
            <div className="card">
              <div style={{
                padding: "16px 20px",
                borderBottom: "1px solid var(--border)",
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}>
                <div style={{
                  width: 8,
                  height: 8,
                  background: "#ef4444",
                  borderRadius: "50%",
                }} />
                <h2 style={{ fontSize: 15, fontWeight: 900, color: "#ef4444" }}>
                  紧急 ({urgentAlerts.length})
                </h2>
              </div>
              <div>
                {urgentAlerts.map((alert, index) => (
                  <div
                    key={alert.id}
                    style={{
                      padding: "16px 20px",
                      background: "rgba(239, 68, 68, 0.04)",
                      borderBottom: index < urgentAlerts.length - 1 ? "1px solid var(--border)" : "none",
                      borderLeft: "3px solid #ef4444",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 800, color: "var(--navy-900)" }}>
                          {alert.studentName}
                        </div>
                        <p style={{ fontSize: 13, fontWeight: 600, color: "#64748b", marginTop: 6 }}>
                          {alert.content}
                        </p>
                        <div style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)", marginTop: 8 }}>
                          {new Date(alert.createdAt).toLocaleString("zh-CN")}
                        </div>
                      </div>
                      <Link
                        href={`/in-class-teacher/students/${alert.studentId}`}
                        className="link"
                        style={{ fontSize: 12, whiteSpace: "nowrap" }}
                      >
                        查看学生
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 需关注警报 */}
          {attentionAlerts.length > 0 && (
            <div className="card">
              <div style={{
                padding: "16px 20px",
                borderBottom: "1px solid var(--border)",
                display: "flex",
                alignItems: "center",
                gap: 10,
              }}>
                <div style={{
                  width: 8,
                  height: 8,
                  background: "#f59e0b",
                  borderRadius: "50%",
                }} />
                <h2 style={{ fontSize: 15, fontWeight: 900, color: "#f59e0b" }}>
                  需关注 ({attentionAlerts.length})
                </h2>
              </div>
              <div>
                {attentionAlerts.map((alert, index) => (
                  <div
                    key={alert.id}
                    style={{
                      padding: "16px 20px",
                      background: "rgba(245, 158, 11, 0.04)",
                      borderBottom: index < attentionAlerts.length - 1 ? "1px solid var(--border)" : "none",
                      borderLeft: "3px solid #f59e0b",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 800, color: "var(--navy-900)" }}>
                          {alert.studentName}
                        </div>
                        <p style={{ fontSize: 13, fontWeight: 600, color: "#64748b", marginTop: 6 }}>
                          {alert.content}
                        </p>
                        <div style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)", marginTop: 8 }}>
                          {new Date(alert.createdAt).toLocaleString("zh-CN")}
                        </div>
                      </div>
                      <Link
                        href={`/in-class-teacher/students/${alert.studentId}`}
                        className="link"
                        style={{ fontSize: 12, whiteSpace: "nowrap" }}
                      >
                        查看学生
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
