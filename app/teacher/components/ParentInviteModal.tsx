"use client";

import { useEffect, useState } from "react";

interface Invitation {
  id: string;
  code: string;
  expiresAt: string;
  createdAt: string;
}

interface LinkedParent {
  id: string;
  parentName: string;
  parentEmail: string;
  linkedAt: string;
}

interface Props {
  studentId: string;
  studentName: string;
  onClose: () => void;
  apiBase: string; // "/api/teacher" or "/api/in-class-teacher"
  themeColor: string; // primary color for the theme
}

// 深绿色主题色
const DEEP_GREEN = "#047857";
const DEEP_GREEN_LIGHT = "#059669";
const DEEP_GREEN_BG = "rgba(4, 120, 87, 0.06)";

export default function ParentInviteModal({ studentId, studentName, onClose, apiBase, themeColor }: Props) {
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [linkedParents, setLinkedParents] = useState<LinkedParent[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 判断是任务教师端还是随堂教师端
  const isTaskTeacher = apiBase.includes("/api/teacher");
  const primaryColor = isTaskTeacher ? DEEP_GREEN : themeColor;
  const primaryColorLight = isTaskTeacher ? DEEP_GREEN_LIGHT : themeColor;
  const primaryBg = isTaskTeacher ? DEEP_GREEN_BG : `${themeColor}10`;

  useEffect(() => {
    fetchInvitations();
  }, [studentId]);

  const fetchInvitations = async () => {
    try {
      const res = await fetch(`${apiBase}/parent-invitations?studentId=${studentId}`);
      const data = await res.json();
      if (data.ok) {
        setInvitations(data.invitations);
        setLinkedParents(data.linkedParents);
      }
    } catch (err) {
      console.error("Failed to fetch invitations:", err);
    } finally {
      setLoading(false);
    }
  };

  const createInvitation = async () => {
    if (linkedParents.length >= 2) {
      setError("该学生已绑定2位家长");
      return;
    }

    setCreating(true);
    setError(null);

    try {
      const res = await fetch(`${apiBase}/parent-invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId }),
      });

      const data = await res.json();

      if (data.ok) {
        setInvitations([data.invitation, ...invitations]);
      } else {
        setError(data.error || "创建邀请码失败");
      }
    } catch (err) {
      console.error("Failed to create invitation:", err);
      setError("发生错误");
    } finally {
      setCreating(false);
    }
  };

  const copyCode = async (code: string) => {
    try {
      // 优先使用 Clipboard API
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(code);
      } else {
        // 回退方案：使用临时 textarea
        const textArea = document.createElement("textarea");
        textArea.value = code;
        textArea.style.position = "fixed";
        textArea.style.left = "-999999px";
        textArea.style.top = "-999999px";
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
      }
      setCopied(code);
      setTimeout(() => setCopied(null), 2000);
    } catch (err) {
      console.error("复制失败:", err);
      setError("复制失败，请手动复制");
      setTimeout(() => setError(null), 2000);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("zh-CN", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: "rgba(11, 18, 32, 0.75)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      {/* 三角卡片风格弹窗 */}
      <div
        style={{
          position: "relative",
          background: "white",
          borderRadius: 4,
          maxWidth: 480,
          width: "90%",
          maxHeight: "85vh",
          overflow: "hidden",
          boxShadow: "0 25px 80px rgba(0, 0, 0, 0.4)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶部三角装饰条 */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 6,
            background: `linear-gradient(90deg, ${primaryColor} 0%, ${primaryColorLight} 50%, ${primaryColor} 100%)`,
          }}
        />

        {/* 左上角三角装饰 */}
        <div
          style={{
            position: "absolute",
            top: 6,
            left: 0,
            width: 0,
            height: 0,
            borderTop: `40px solid ${primaryBg}`,
            borderRight: "40px solid transparent",
          }}
        />

        {/* 右下角三角装饰 */}
        <div
          style={{
            position: "absolute",
            bottom: 0,
            right: 0,
            width: 0,
            height: 0,
            borderBottom: `40px solid ${primaryBg}`,
            borderLeft: "40px solid transparent",
          }}
        />

        {/* 内容区域 */}
        <div style={{ padding: "28px 24px 24px", maxHeight: "calc(85vh - 6px)", overflow: "auto" }}>
          {/* 标题区域 */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 24 }}>
            <div>
              <div style={{ fontSize: 18, fontWeight: 800, color: "#0b1220", marginBottom: 4 }}>
                邀请家长
              </div>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "4px 10px",
                  background: primaryBg,
                  borderRadius: 4,
                  fontSize: 13,
                  fontWeight: 700,
                  color: primaryColor,
                }}
              >
                <span style={{ fontSize: 11 }}>学生</span>
                <span style={{ fontWeight: 900 }}>{studentName}</span>
              </div>
            </div>
            <button
              onClick={onClose}
              style={{
                width: 28,
                height: 28,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 4,
                border: "1px solid rgba(15, 23, 42, 0.12)",
                background: "white",
                fontSize: 14,
                fontWeight: 700,
                color: "#64748b",
                cursor: "pointer",
                transition: "all 0.15s",
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.background = "#f1f5f9";
                e.currentTarget.style.borderColor = "rgba(15, 23, 42, 0.2)";
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.background = "white";
                e.currentTarget.style.borderColor = "rgba(15, 23, 42, 0.12)";
              }}
            >
              x
            </button>
          </div>

          {loading ? (
            <div style={{ textAlign: "center", padding: 48, color: "#64748b", fontSize: 14 }}>
              加载中...
            </div>
          ) : (
            <>
              {/* 已绑定家长 */}
              {linkedParents.length > 0 && (
                <div style={{ marginBottom: 24 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      marginBottom: 12,
                    }}
                  >
                    <div
                      style={{
                        width: 4,
                        height: 16,
                        background: primaryColor,
                        borderRadius: 2,
                      }}
                    />
                    <div style={{ fontSize: 14, fontWeight: 800, color: "#0b1220" }}>
                      已绑定家长
                    </div>
                    <div
                      style={{
                        padding: "2px 8px",
                        background: "#dcfce7",
                        borderRadius: 4,
                        fontSize: 11,
                        fontWeight: 800,
                        color: "#166534",
                      }}
                    >
                      {linkedParents.length}/2
                    </div>
                  </div>
                  <div style={{ display: "grid", gap: 8 }}>
                    {linkedParents.map((parent) => (
                      <div
                        key={parent.id}
                        style={{
                          padding: "12px 14px",
                          background: "linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)",
                          borderLeft: "3px solid #22c55e",
                          borderRadius: "0 4px 4px 0",
                        }}
                      >
                        <div style={{ fontSize: 14, fontWeight: 800, color: "#166534" }}>
                          {parent.parentName}
                        </div>
                        <div style={{ fontSize: 12, fontWeight: 600, color: "#64748b", marginTop: 2 }}>
                          {parent.parentEmail}
                        </div>
                        <div style={{ fontSize: 11, fontWeight: 600, color: "#a1a1aa", marginTop: 4 }}>
                          绑定于 {formatDate(parent.linkedAt)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 有效邀请码 */}
              <div style={{ marginBottom: 24 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 12,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div
                      style={{
                        width: 4,
                        height: 16,
                        background: primaryColor,
                        borderRadius: 2,
                      }}
                    />
                    <div style={{ fontSize: 14, fontWeight: 800, color: "#0b1220" }}>
                      有效邀请码
                    </div>
                  </div>
                  {linkedParents.length < 2 && (
                    <button
                      onClick={createInvitation}
                      disabled={creating}
                      style={{
                        padding: "6px 14px",
                        borderRadius: 4,
                        border: "none",
                        background: primaryColor,
                        color: "white",
                        fontSize: 12,
                        fontWeight: 800,
                        cursor: creating ? "not-allowed" : "pointer",
                        opacity: creating ? 0.7 : 1,
                        transition: "all 0.15s",
                      }}
                    >
                      {creating ? "生成中..." : "+ 生成邀请码"}
                    </button>
                  )}
                </div>

                {error && (
                  <div
                    style={{
                      padding: "10px 14px",
                      background: "rgba(220, 38, 38, 0.06)",
                      borderLeft: "3px solid #dc2626",
                      borderRadius: "0 4px 4px 0",
                      color: "#991b1b",
                      fontSize: 13,
                      fontWeight: 700,
                      marginBottom: 12,
                    }}
                  >
                    {error}
                  </div>
                )}

                {invitations.length === 0 ? (
                  <div
                    style={{
                      padding: 28,
                      textAlign: "center",
                      color: "#64748b",
                      fontSize: 13,
                      fontWeight: 600,
                      background: "#f8fafc",
                      borderRadius: 4,
                      border: "1px dashed rgba(15, 23, 42, 0.15)",
                    }}
                  >
                    暂无有效邀请码，点击&quot;+ 生成邀请码&quot;创建
                  </div>
                ) : (
                  <div style={{ display: "grid", gap: 10 }}>
                    {invitations.map((inv) => (
                      <div
                        key={inv.id}
                        style={{
                          padding: "16px 18px",
                          background: "#f8fafc",
                          borderLeft: `3px solid ${primaryColor}`,
                          borderRadius: "0 4px 4px 0",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <div
                            style={{
                              fontSize: 26,
                              fontWeight: 900,
                              fontFamily: "monospace",
                              letterSpacing: 5,
                              color: primaryColor,
                            }}
                          >
                            {inv.code}
                          </div>
                          <button
                            onClick={() => copyCode(inv.code)}
                            style={{
                              padding: "6px 14px",
                              borderRadius: 4,
                              border: copied === inv.code ? "none" : "1px solid rgba(15, 23, 42, 0.12)",
                              background: copied === inv.code ? "#dcfce7" : "white",
                              color: copied === inv.code ? "#166534" : "#334155",
                              fontSize: 12,
                              fontWeight: 800,
                              cursor: "pointer",
                              transition: "all 0.15s",
                            }}
                          >
                            {copied === inv.code ? "已复制" : "复制"}
                          </button>
                        </div>
                        <div style={{ marginTop: 8, fontSize: 12, fontWeight: 600, color: "#64748b" }}>
                          有效期至 {formatDate(inv.expiresAt)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 使用说明 - 三角卡片风格 */}
              <div
                style={{
                  position: "relative",
                  padding: "16px 18px",
                  background: "#fffbeb",
                  borderLeft: "3px solid #f59e0b",
                  borderRadius: "0 4px 4px 0",
                  overflow: "hidden",
                }}
              >
                {/* 右上角小三角 */}
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    right: 0,
                    width: 0,
                    height: 0,
                    borderTop: "20px solid rgba(245, 158, 11, 0.15)",
                    borderLeft: "20px solid transparent",
                  }}
                />
                <div style={{ fontSize: 13, fontWeight: 800, color: "#92400e", marginBottom: 10 }}>
                  使用说明
                </div>
                <ol style={{ margin: 0, paddingLeft: 18, fontSize: 12, fontWeight: 600, color: "#78716c", lineHeight: 1.8 }}>
                  <li>将6位邀请码发送给家长</li>
                  <li>家长登录家长端</li>
                  <li>家长输入邀请码完成绑定</li>
                  <li>邀请码7天内有效</li>
                </ol>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
