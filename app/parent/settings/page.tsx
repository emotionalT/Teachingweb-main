"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface Child {
  id: string;
  name: string;
  email: string;
  className?: string;
}

export default function ParentSettingsPage() {
  const [children, setChildren] = useState<Child[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchChildren();
  }, []);

  const fetchChildren = async () => {
    try {
      const res = await fetch("/api/parent/children");
      const data = await res.json();
      if (data.ok) {
        setChildren(data.children);
      }
    } catch (error) {
      console.error("Failed to fetch children:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: 48 }}>
        <div style={{ color: "var(--muted)", fontSize: 14, fontWeight: 700 }}>加载中...</div>
      </div>
    );
  }

  return (
    <div>
      <div className="pageHeader">
        <div>
          <h1 className="pageTitle">设置</h1>
          <p className="pageSubtitle">管理您的账户和已关联的学习账号</p>
        </div>
      </div>

      <div>
        <div className="card cardPadLg" style={{ marginBottom: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 4, height: 18, background: "var(--primary)", borderRadius: 2 }} />
              <h2 style={{ fontSize: 16, fontWeight: 900, color: "var(--navy-900)" }}>
                已关联的学习账号
              </h2>
              <span style={{
                padding: "2px 8px",
                borderRadius: 6,
                background: "rgba(124, 58, 237, 0.08)",
                color: "var(--primary)",
                fontSize: 12,
                fontWeight: 800,
              }}>
                {children.length}/2
              </span>
            </div>
            {children.length < 2 && (
              <Link
                href="/parent/link-child"
                className="link"
                style={{ fontSize: 13 }}
              >
                + 关联更多账号
              </Link>
            )}
          </div>

          {children.length === 0 ? (
            <div style={{
              textAlign: "center",
              padding: 32,
              background: "var(--panel-2)",
              borderRadius: 12,
              border: "1px dashed var(--border)",
            }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: "var(--muted)", marginBottom: 16 }}>
                暂未关联任何学习账号
              </div>
              <Link
                href="/parent/link-child"
                className="btn btnPrimary"
                style={{ display: "inline-block", textDecoration: "none" }}
              >
                关联学习账号
              </Link>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {children.map((child) => (
                <div
                  key={child.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: 16,
                    background: "var(--panel-2)",
                    borderRadius: 12,
                    borderLeft: "4px solid var(--primary)",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 900, color: "var(--navy-900)", fontSize: 15 }}>
                      {child.name}
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)", marginTop: 4 }}>
                      {child.email}
                    </div>
                    {child.className && (
                      <span style={{
                        display: "inline-block",
                        marginTop: 6,
                        padding: "2px 8px",
                        borderRadius: 6,
                        background: "rgba(124, 58, 237, 0.08)",
                        color: "var(--primary)",
                        fontSize: 11,
                        fontWeight: 800,
                      }}>
                        {child.className}
                      </span>
                    )}
                  </div>
                  <Link
                    href={`/parent/child/${child.id}/tasks`}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 8,
                      border: "1px solid var(--border)",
                      background: "#ffffff",
                      color: "var(--navy-900)",
                      fontSize: 12,
                      fontWeight: 900,
                      textDecoration: "none",
                      transition: "all 0.15s ease",
                    }}
                  >
                    查看
                  </Link>
                </div>
              ))}
            </div>
          )}

          {children.length >= 2 && (
            <div style={{
              marginTop: 16,
              padding: 12,
              background: "rgba(245, 158, 11, 0.06)",
              borderLeft: "3px solid #f59e0b",
              borderRadius: "0 10px 10px 0",
              fontSize: 13,
              fontWeight: 700,
              color: "#92400e",
            }}>
              已达到最大关联数量（2个学习账号）
            </div>
          )}
        </div>

        <div className="card cardPadLg">
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
            <div style={{ width: 4, height: 18, background: "#1e3a8a", borderRadius: 2 }} />
            <h2 style={{ fontSize: 16, fontWeight: 900, color: "var(--navy-900)" }}>
              关于家长中心
            </h2>
          </div>
          <div style={{ fontSize: 14, fontWeight: 600, color: "var(--muted)", lineHeight: 1.8 }}>
            <p style={{ marginBottom: 12 }}>
              家长中心展示孩子已完成的学习进度，帮助您了解孩子的学业情况。
            </p>
            <p>
              每个孩子的进度单独显示。我们相信每个孩子都有自己的学习节奏，
              因此我们专注于展示个人成长而非比较。
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
