"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Class = {
  id: string;
  name: string;
  code: string;
  description: string | null;
  archived: boolean;
  createdAt: string;
  _count: {
    students: number;
  };
};

export default function ClassManagementClient() {
  const router = useRouter();
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);
  const [showArchived, setShowArchived] = useState(false);
  
  // 创建班级表单
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
  });

  // 加入班级表单
  const [showJoinForm, setShowJoinForm] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [joining, setJoining] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const loadClasses = useCallback(async () => {
    setLoading(true);
    setErrMsg(null);
    
    try {
      const url = `/api/teacher/classes?archived=${showArchived ? "1" : "0"}`;
      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json();
      
      if (!res.ok || !data.ok) {
        setErrMsg(data.error || "加载失败");
        return;
      }
      
      setClasses(data.classes || []);
    } catch (e: any) {
      setErrMsg(e?.message || "网络错误");
    } finally {
      setLoading(false);
    }
  }, [showArchived]);

  useEffect(() => {
    loadClasses();
  }, [loadClasses]);

  const createClass = useCallback(async () => {
    if (!form.name.trim()) {
      setErrMsg("请输入班级名称");
      return;
    }

    setSubmitting(true);
    setErrMsg(null);
    setOkMsg(null);

    try {
      const res = await fetch("/api/teacher/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          description: form.description.trim() || null,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.ok) {
        setErrMsg(data.error || "创建失败");
        return;
      }

      setOkMsg(`班级创建成功！代码：${data.class.code}`);
      setForm({ name: "", description: "" });
      setShowCreateForm(false);
      await loadClasses();
    } catch (e: any) {
      setErrMsg(e?.message || "网络错误");
    } finally {
      setSubmitting(false);
    }
  }, [form, loadClasses]);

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
      setOkMsg("班级代码已复制！");
      setTimeout(() => setOkMsg(null), 2000);
    } catch (err) {
      setErrMsg("复制失败，请手动复制代码");
      setTimeout(() => setErrMsg(null), 2000);
    }
  };

  const joinClass = useCallback(async () => {
    if (!joinCode.trim()) {
      setErrMsg("请输入班级代码");
      return;
    }

    setJoining(true);
    setErrMsg(null);
    setOkMsg(null);

    try {
      const res = await fetch("/api/teacher/classes/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classCode: joinCode.trim() }),
      });

      const data = await res.json();

      if (!res.ok || !data.ok) {
        setErrMsg(data.error || "加入失败");
        return;
      }

      setOkMsg(`已成功加入班级：${data.class?.name || joinCode.trim()}`);
      setJoinCode("");
      setShowJoinForm(false);
      await loadClasses();
    } catch (e: any) {
      setErrMsg(e?.message || "网络错误");
    } finally {
      setJoining(false);
    }
  }, [joinCode, loadClasses]);

  return (
    <div style={{
      minHeight: "100vh",
      background: "#f8fafc"  // 亮色背景
    }}>
      {/* 页面标题和操作栏 */}
      <div style={{
        marginBottom: 20,
        paddingBottom: 12,
        borderBottom: "2px solid rgba(15, 23, 42, 0.08)",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-end",
      }}>
        <div>
          <h1 style={{
            fontSize: 26,
            fontWeight: 950,
            color: "#0f172a",
            margin: 0,
            marginBottom: 6,
          }}>
            班级管理
          </h1>
          <p style={{
            fontSize: 13,
            fontWeight: 700,
            color: "#64748b",
            margin: 0,
          }}>
            创建班级并管理学生
          </p>
        </div>

        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer", fontSize: 13, fontWeight: 800 }}>
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />
          显示已归档
        </label>

        <button
          onClick={() => setShowJoinForm(true)}
          style={{
            height: 38,
            padding: "0 16px",
            borderRadius: 10,
            border: "none",
            background: "#12372A",
            color: "white",
            fontSize: 13,
            fontWeight: 900,
            cursor: "pointer",
          }}
        >
          加入班级
        </button>
        <button
          onClick={() => setShowCreateForm(true)}
          style={{
            height: 38,
            padding: "0 16px",
            borderRadius: 10,
            border: "none",
            background: "#166534",
            color: "white",
            fontSize: 13,
            fontWeight: 900,
            cursor: "pointer",
          }}
        >
          创建新班级
        </button>
        </div>
      </div>

      {/* 消息提示 */}
      {(errMsg || okMsg) && (
        <div
          style={{
            padding: "12px 16px",
            borderRadius: 12,
            marginBottom: 16,
            background: errMsg ? "rgba(153, 27, 27, 0.10)" : "rgba(22, 101, 52, 0.10)",
            border: `1px solid ${errMsg ? "rgba(153, 27, 27, 0.20)" : "rgba(22, 101, 52, 0.20)"}`,
            color: errMsg ? "#991b1b" : "#166534",
            fontSize: 13,
            fontWeight: 800,
          }}
        >
          {errMsg || okMsg}
        </div>
      )}

      {/* 班级列表 */}
      {loading ? (
        <div style={{ textAlign: "center", padding: 40, color: "rgba(15, 23, 42, 0.45)" }}>
          加载中...
        </div>
      ) : classes.length === 0 ? (
        <div style={{ textAlign: "center", padding: 40, color: "rgba(15, 23, 42, 0.45)" }}>
          {showArchived ? "暂无已归档班级" : '暂无班级，点击"创建班级"开始'}
        </div>
      ) : (
        <div style={{ display: "grid", gap: 16 }}>
          {classes.map((cls) => (
            <div
              key={cls.id}
              onClick={() => router.push(`/teacher/class/${cls.id}`)}
              style={{
                background: "#ffffff",
                border: "1px solid rgba(15, 23, 42, 0.10)",
                borderRadius: 14,
                padding: 20,
                boxShadow: "0 10px 30px rgba(15,23,42,0.08)",
                position: "relative",
                overflow: "hidden",
                borderLeft: "4px solid #166534",
                backgroundImage: "linear-gradient(135deg, transparent 0 78%, #16653422 78% 100%)",
                cursor: "pointer",
                transition: "all 0.2s",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.boxShadow = "0 12px 40px rgba(15,23,42,0.12)";
                e.currentTarget.style.transform = "translateY(-2px)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.boxShadow = "0 10px 30px rgba(15,23,42,0.08)";
                e.currentTarget.style.transform = "translateY(0)";
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 18, fontWeight: 900, color: "#0b1220" }}>
                    {cls.name}
                  </div>
                  {cls.description && (
                    <div style={{ fontSize: 13, fontWeight: 700, color: "rgba(15, 23, 42, 0.55)", marginTop: 4 }}>
                      {cls.description}
                    </div>
                  )}
                  <div style={{ fontSize: 13, fontWeight: 800, color: "rgba(15, 23, 42, 0.45)", marginTop: 8 }}>
                    学生人数：{cls._count.students}
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "flex-end" }}>
                  <div
                    style={{
                      background: "rgba(22, 101, 52, 0.08)",
                      border: "1px solid rgba(22, 101, 52, 0.20)",
                      borderRadius: 8,
                      padding: "8px 16px",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    <div style={{ fontSize: 11, fontWeight: 800, color: "rgba(15, 23, 42, 0.45)" }}>
                      班级代码
                    </div>
                    <div
                      style={{
                        fontSize: 20,
                        fontWeight: 900,
                        color: "#166534",
                        letterSpacing: "2px",
                        fontFamily: "monospace",
                      }}
                    >
                      {cls.code}
                    </div>
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      copyCode(cls.code);
                    }}
                    style={{
                      height: 32,
                      padding: "0 14px",
                      borderRadius: 8,
                      border: "1px solid rgba(15, 23, 42, 0.10)",
                      background: "white",
                      fontSize: 12,
                      fontWeight: 900,
                      color: "#0b1220",
                      cursor: "pointer",
                    }}
                  >
                    复制代码
                  </button>
                </div>
              </div>

              <div style={{ marginTop: 12, fontSize: 11, fontWeight: 700, color: "rgba(15, 23, 42, 0.35)" }}>
                创建于 {new Date(cls.createdAt).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 加入班级弹窗 */}
      {showJoinForm && (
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
          onClick={() => setShowJoinForm(false)}
        >
          <div
            style={{
              background: "white",
              borderRadius: 16,
              padding: 24,
              maxWidth: 420,
              width: "90%",
              boxShadow: "0 20px 60px rgba(15, 23, 42, 0.35)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ fontSize: 18, fontWeight: 900, color: "#0b1220", marginBottom: 20 }}>
              加入班级
            </div>

            <div>
              <div style={{ fontSize: 13, fontWeight: 900, color: "rgba(15, 23, 42, 0.72)", marginBottom: 6 }}>
                班级代码 *
              </div>
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="输入班级代码"
                onKeyDown={(e) => e.key === "Enter" && joinClass()}
                style={{
                  width: "100%",
                  height: 42,
                  borderRadius: 10,
                  border: "1px solid rgba(15, 23, 42, 0.10)",
                  padding: "0 12px",
                  fontSize: 16,
                  fontWeight: 700,
                  letterSpacing: "2px",
                  textAlign: "center",
                }}
              />
              <p style={{ fontSize: 12, fontWeight: 700, color: "rgba(15, 23, 42, 0.45)", marginTop: 8 }}>
                请向班级创建者获取班级代码
              </p>
            </div>

            <div style={{ display: "flex", gap: 10, marginTop: 20, justifyContent: "flex-end" }}>
              <button
                onClick={() => setShowJoinForm(false)}
                style={{
                  height: 40,
                  padding: "0 20px",
                  borderRadius: 10,
                  border: "1px solid rgba(15, 23, 42, 0.10)",
                  background: "white",
                  fontSize: 13,
                  fontWeight: 900,
                  color: "#0b1220",
                  cursor: "pointer",
                }}
              >
                取消
              </button>
              <button
                onClick={joinClass}
                disabled={joining || !joinCode.trim()}
                style={{
                  height: 40,
                  padding: "0 20px",
                  borderRadius: 10,
                  border: "none",
                  background: joinCode.trim() ? "#12372A" : "rgba(15, 23, 42, 0.20)",
                  fontSize: 13,
                  fontWeight: 900,
                  color: "white",
                  cursor: joinCode.trim() ? "pointer" : "not-allowed",
                }}
              >
                {joining ? "加入中..." : "加入班级"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 创建班级弹窗 */}
      {showCreateForm && (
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
          onClick={() => setShowCreateForm(false)}
        >
          <div
            style={{
              background: "white",
              borderRadius: 16,
              padding: 24,
              maxWidth: 500,
              width: "90%",
              boxShadow: "0 20px 60px rgba(15, 23, 42, 0.35)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ fontSize: 18, fontWeight: 900, color: "#0b1220", marginBottom: 20 }}>
              创建新班级
            </div>

            <div style={{ display: "grid", gap: 16 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 900, color: "rgba(15, 23, 42, 0.72)", marginBottom: 6 }}>
                  班级名称 *
                </div>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="例如：2024春季数学班"
                  style={{
                    width: "100%",
                    height: 42,
                    borderRadius: 10,
                    border: "1px solid rgba(15, 23, 42, 0.10)",
                    padding: "0 12px",
                    fontSize: 14,
                    fontWeight: 700,
                  }}
                />
              </div>

              <div>
                <div style={{ fontSize: 13, fontWeight: 900, color: "rgba(15, 23, 42, 0.72)", marginBottom: 6 }}>
                  描述（可选）
                </div>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="班级简介..."
                  rows={3}
                  style={{
                    width: "100%",
                    borderRadius: 10,
                    border: "1px solid rgba(15, 23, 42, 0.10)",
                    padding: 12,
                    fontSize: 14,
                    fontWeight: 700,
                    resize: "vertical",
                  }}
                />
              </div>
            </div>

            <div style={{ display: "flex", gap: 10, marginTop: 20, justifyContent: "flex-end" }}>
              <button
                onClick={() => setShowCreateForm(false)}
                style={{
                  height: 40,
                  padding: "0 20px",
                  borderRadius: 10,
                  border: "1px solid rgba(15, 23, 42, 0.10)",
                  background: "white",
                  fontSize: 13,
                  fontWeight: 900,
                  color: "#0b1220",
                  cursor: "pointer",
                }}
              >
                取消
              </button>
              <button
                onClick={createClass}
                disabled={submitting || !form.name.trim()}
                style={{
                  height: 40,
                  padding: "0 20px",
                  borderRadius: 10,
                  border: "none",
                  background: form.name.trim() ? "#12372A" : "rgba(15, 23, 42, 0.20)",
                  fontSize: 13,
                  fontWeight: 900,
                  color: "white",
                  cursor: form.name.trim() ? "pointer" : "not-allowed",
                }}
              >
                {submitting ? "创建中..." : "创建班级"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}