"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import type { Task } from "../../data";
import { getTaskTypeLabel } from "../../data";
import TaskSubmitBox from "../TaskSubmitBox";
import { useUser } from "../../UserProvider";
import TaskContentDisplay from "./TaskContentDisplay";
import "katex/dist/katex.min.css";
import "./task-detail.css";

export default function TaskDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const { user } = useUser();

  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);
  const [archiving, setArchiving] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [modalMessage, setModalMessage] = useState("");

  // 课程库内容
  const [taskContent, setTaskContent] = useState<any>(null);
  const [contentLoading, setContentLoading] = useState(true);

  // 加载任务
  useEffect(() => {
    if (!id) return;

    let cancelled = false;

    async function run() {
      try {
        const res = await fetch("/api/student/tasks?showArchived=true", { cache: "no-store" });
        const data = await res.json().catch(() => null);

        if (!res.ok || !data?.tasks) {
          if (!cancelled) setTask(null);
          return;
        }

        const found = (data.tasks as Task[]).find((t) => t.id === id);
        if (!cancelled) setTask(found ?? null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  }, [id]);

  // 加载课程库内容
  useEffect(() => {
    if (!id) {
      setContentLoading(false);
      return;
    }

    let cancelled = false;

    async function loadContent() {
      try {
        const res = await fetch(`/api/student/tasks/${id}/content`, {
          cache: "no-store",
        });

        const data = await res.json().catch(() => null);
        if (!cancelled && data?.ok && data?.references) {
          setTaskContent(data.references);
        }
      } catch (err) {
        console.error("加载课程内容失败:", err);
      } finally {
        if (!cancelled) setContentLoading(false);
      }
    }

    loadContent();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return <div style={{ padding: 24 }}>加载中…</div>;
  }

  if (!task) {
    return (
      <div style={{ padding: 24 }}>
        <div style={{ fontSize: 18, fontWeight: 900 }}>任务未找到</div>
        <div style={{ marginTop: 10 }}>
          <Link href="/student/tasks" style={{ color: "#1e3a8a", fontWeight: 900 }}>
            ← 返回任务列表
          </Link>
        </div>
      </div>
    );
  }

  const dueText = task.due ? task.due : "未设置";
  const isArchived = (task as any).studentArchived === true;
  const maxScore = (task as any).maxScore;

  const confirmArchiveToggle = () => {
    setShowConfirmModal(true);
  };

  const handleArchiveToggle = async () => {
    if (!id) return;

    setShowConfirmModal(false);
    setArchiving(true);
    try {
      const res = await fetch(`/api/student/tasks/${id}/archive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: !isArchived }),
      });

      const data = await res.json();
      if (data.ok) {
        const tasksRes = await fetch("/api/student/tasks?showArchived=true", { cache: "no-store" });
        const tasksData = await tasksRes.json();
        if (tasksData?.tasks) {
          const found = (tasksData.tasks as Task[]).find((t) => t.id === id);
          if (found) setTask(found);
        }
        setModalMessage(data.message || (isArchived ? "已取消归档" : "已归档"));
        setShowSuccessModal(true);
      } else {
        setModalMessage(data.error || "操作失败");
        setShowSuccessModal(true);
      }
    } catch (err) {
      console.error("归档操作失败:", err);
      setModalMessage("操作失败，请重试");
      setShowSuccessModal(true);
    } finally {
      setArchiving(false);
    }
  };

  // 内容卡片延迟计数
  let delayIndex = 0;
  const nextDelay = () => `${0.15 + 0.08 * delayIndex++}s`;

  return (
    <div>
      {/* 返回链接 */}
      <Link href="/student/tasks" className="back-link">
        <svg viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6" /></svg>
        返回任务列表
      </Link>

      {/* ===== 任务头部卡片 ===== */}
      <div className="task-header">
        <div className="task-banner" />
        <div className="task-header-inner">
          <div className="task-header-top">
            <div className="task-title-area">
              <h1 className="task-title">{task.title}</h1>
              <span className="task-subject-tag">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                </svg>
                {task.subject || getTaskTypeLabel(String(task.type))}
              </span>
            </div>

          </div>

          <div className="task-meta-row">
            <div className="task-meta-chip">
              <svg viewBox="0 0 24 24">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <span className="label">截止</span> {dueText}
            </div>
            <div className="task-meta-chip">
              <svg viewBox="0 0 24 24">
                <polygon points="12 2 2 7 12 12 22 7 12 2" />
                <polyline points="2 17 12 22 22 17" />
                <polyline points="2 12 12 17 22 12" />
              </svg>
              <span className="label">类型</span> {getTaskTypeLabel(String(task.type))}
            </div>
            {maxScore > 0 && (
              <div className="task-meta-chip">
                <svg viewBox="0 0 24 24">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
                <span className="label">总分</span> {maxScore}
              </div>
            )}
            <button
              onClick={confirmArchiveToggle}
              disabled={archiving}
              className={`archive-btn ${isArchived ? "is-archived" : ""}`}
            >
              {archiving ? "处理中..." : isArchived ? "取消归档" : "归档"}
            </button>
          </div>
        </div>
      </div>

      {/* ===== 任务描述 ===== */}
      {task.description && (
        <div className="req-card" style={{ "--delay": nextDelay() } as React.CSSProperties}>
          <div className="section-label">
            <svg viewBox="0 0 24 24">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
            任务描述
          </div>
          <div className="req-text">
            <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
              {task.description}
            </ReactMarkdown>
          </div>
        </div>
      )}

      {/* ===== 任务内容 ===== */}
      {task.content && (
        <div className="req-card" style={{ "--delay": nextDelay() } as React.CSSProperties}>
          <div className="section-label">
            <svg viewBox="0 0 24 24">
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
            </svg>
            任务内容
          </div>
          <div className="req-text">
            <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
              {task.content}
            </ReactMarkdown>
          </div>
        </div>
      )}

      {/* ===== 作业要求 ===== */}
      {(task as any).assignmentRequirement && (
        <div className="req-card" style={{ "--delay": nextDelay() } as React.CSSProperties}>
          <div className="section-label">
            <svg viewBox="0 0 24 24">
              <path d="M9 11l3 3L22 4" />
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
            </svg>
            作业要求
          </div>
          <div className="req-text">
            <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
              {(task as any).assignmentRequirement}
            </ReactMarkdown>
          </div>
        </div>
      )}

      {/* ===== 资源链接和附件 ===== */}
      {task.resources && (() => {
        try {
          const resources = JSON.parse(task.resources);
          const hasLinks = resources.links && resources.links.length > 0;
          const hasFiles = resources.files && resources.files.length > 0;

          if (!hasLinks && !hasFiles) return null;

          return (
            <div className="req-card" style={{ "--delay": nextDelay() } as React.CSSProperties}>
              <div className="section-label">
                <svg viewBox="0 0 24 24">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                </svg>
                资源
              </div>

              {hasLinks && (
                <div style={{ marginBottom: hasFiles ? 12 : 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 900, color: "#94a3b8", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.5px" }}>
                    链接
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {resources.links.map((link: string, idx: number) => {
                      let displayText = link;
                      try {
                        const url = new URL(link);
                        displayText = url.hostname + (url.pathname !== "/" ? url.pathname : "");
                        if (displayText.length > 60) {
                          displayText = displayText.substring(0, 57) + "...";
                        }
                      } catch {
                        if (link.length > 60) {
                          displayText = link.substring(0, 57) + "...";
                        }
                      }

                      return (
                        <a key={idx} href={link} target="_blank" rel="noopener noreferrer" title={link} className="resource-link">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" />
                          </svg>
                          {displayText}
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}

              {hasFiles && (
                <div>
                  <div style={{ fontSize: 12, fontWeight: 900, color: "#94a3b8", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.5px" }}>
                    附件
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {resources.files.map((file: any, idx: number) => (
                      <a key={idx} href={file.url || file.path} target="_blank" rel="noopener noreferrer" className="resource-link">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                        </svg>
                        {file.name}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        } catch (e) {
          console.error("解析资源失败:", e);
          const raw = String(task.resources || "").trim();
          if (!raw) return null;
          return (
            <div className="req-card" style={{ "--delay": nextDelay() } as React.CSSProperties}>
              <div className="section-label">
                <svg viewBox="0 0 24 24">
                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                </svg>
                资源
              </div>
              <div className="req-text">
                <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
                  {raw}
                </ReactMarkdown>
              </div>
            </div>
          );
        }
      })()}

      {/* ===== 课程内容查看器 ===== */}
      {!contentLoading && taskContent && taskContent.length > 0 ? (
        <div className="course-content-section" style={{ "--delay": nextDelay() } as React.CSSProperties}>
          <TaskContentDisplay references={taskContent} taskId={id} />
        </div>
      ) : !contentLoading ? (
        <div className="viewer-card" style={{ "--delay": nextDelay() } as React.CSSProperties}>
          <div className="viewer-header">
            <div className="section-label" style={{ marginBottom: 0 }}>
              <svg viewBox="0 0 24 24">
                <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                <line x1="8" y1="21" x2="16" y2="21" />
                <line x1="12" y1="17" x2="12" y2="21" />
              </svg>
              课程内容
            </div>
          </div>
          <div className="viewer-empty">
            <div className="mascot-wrap">
              <div className="sparkle" style={{ top: 5, right: 5 }} />
              <div className="sparkle" style={{ top: 10, right: 10, animationDelay: "0.7s" }} />
              <div className="sparkle" style={{ bottom: 25, left: 5, animationDelay: "1.3s" }} />
              <div className="sparkle" style={{ top: 20, left: 0, animationDelay: "0.4s" }} />
              <div className="mascot">
                <div className="mascot-body" />
                <div className="mascot-pages">
                  <span /><span /><span />
                </div>
                <div className="mascot-eyes">
                  <div className="mascot-eye" />
                  <div className="mascot-eye" />
                </div>
                <div className="mascot-mouth" />
                <div className="mascot-arm-l" />
                <div className="mascot-arm-r" />
              </div>
            </div>
            <div className="empty-title">选择内容开始学习吧！</div>
            <div className="empty-hint">小书本已经准备好了，从左侧选择章节即可开始</div>
            <div className="empty-steps">
              <div className="empty-step">
                <span className="step-num">1</span>
                <span className="step-text">展开章节</span>
              </div>
              <div className="empty-step-arrow">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </div>
              <div className="empty-step">
                <span className="step-num">2</span>
                <span className="step-text">选择内容</span>
              </div>
              <div className="empty-step-arrow">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </div>
              <div className="empty-step">
                <span className="step-num">3</span>
                <span className="step-text">开始学习</span>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* ===== 提交作业区域 ===== */}
      <TaskSubmitBox taskId={task.id} />

      {/* 确认弹窗 */}
      {showConfirmModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
          }}
          onClick={() => setShowConfirmModal(false)}
        >
          <div
            style={{
              background: "rgba(255, 255, 255, 0.95)",
              backdropFilter: "blur(20px)",
              borderRadius: 20,
              padding: 28,
              maxWidth: 420,
              boxShadow: "0 24px 80px rgba(15, 23, 42, 0.25)",
              border: "1px solid rgba(255, 255, 255, 0.8)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ fontSize: 20, fontWeight: 950, color: "#0f172a", marginBottom: 14 }}>
              {isArchived ? "取消归档任务" : "归档任务"}
            </div>
            <div style={{ fontSize: 14, fontWeight: 700, color: "#64748b", marginBottom: 28, lineHeight: 1.6 }}>
              {isArchived
                ? "确定要将此任务恢复到任务列表吗？"
                : "确定要归档此任务吗？归档后该任务将从任务列表中移除，您可以随时恢复。"}
            </div>
            <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
              <button
                onClick={() => setShowConfirmModal(false)}
                style={{
                  padding: "10px 20px",
                  borderRadius: 10,
                  border: "1px solid rgba(15, 23, 42, 0.15)",
                  background: "rgba(255, 255, 255, 0.8)",
                  color: "#64748b",
                  fontSize: 14,
                  fontWeight: 900,
                  cursor: "pointer",
                }}
              >
                取消
              </button>
              <button
                onClick={handleArchiveToggle}
                style={{
                  padding: "10px 20px",
                  borderRadius: 10,
                  border: "none",
                  background: "#1e3a8a",
                  color: "#fff",
                  fontSize: 14,
                  fontWeight: 900,
                  cursor: "pointer",
                  boxShadow: "0 4px 12px rgba(30, 58, 138, 0.3)",
                }}
              >
                确定
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 成功提示弹窗 */}
      {showSuccessModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
          }}
          onClick={() => setShowSuccessModal(false)}
        >
          <div
            style={{
              background: "rgba(255, 255, 255, 0.95)",
              backdropFilter: "blur(20px)",
              borderRadius: 20,
              padding: 28,
              maxWidth: 420,
              boxShadow: "0 24px 80px rgba(15, 23, 42, 0.25)",
              border: "1px solid rgba(255, 255, 255, 0.8)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ fontSize: 20, fontWeight: 950, color: "#0f172a", marginBottom: 24 }}>
              {modalMessage}
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                onClick={() => setShowSuccessModal(false)}
                style={{
                  padding: "10px 24px",
                  borderRadius: 10,
                  border: "none",
                  background: "#1e3a8a",
                  color: "#fff",
                  fontSize: 14,
                  fontWeight: 900,
                  cursor: "pointer",
                  boxShadow: "0 4px 12px rgba(30, 58, 138, 0.3)",
                }}
              >
                确定
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
