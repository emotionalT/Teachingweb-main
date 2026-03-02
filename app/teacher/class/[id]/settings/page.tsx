"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

type LearningMode = "NORMAL" | "SELF_STUDY";

export default function ClassSettingsPage() {
  const params = useParams<{ id: string }>();
  const classId = params?.id;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [className, setClassName] = useState("");
  const [learningMode, setLearningMode] = useState<LearningMode>("NORMAL");

  useEffect(() => {
    if (!classId) return;
    loadSettings();
  }, [classId]);

  async function loadSettings() {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/teacher/classes/${classId}/learning-mode`);
      const data = await res.json();

      if (!res.ok || !data.ok) {
        setError(data.error || "加载设置失败");
        return;
      }

      setClassName(data.className);
      setLearningMode(data.learningMode);
    } catch (err) {
      setError("加载设置失败");
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch(`/api/teacher/classes/${classId}/learning-mode`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ learningMode }),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        setError(data.error || "保存失败");
        return;
      }

      setSuccess("设置已保存");
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError("保存失败");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="cd-ranking-empty">加载中...</div>
    );
  }

  return (
    <div>
      {/* 返回链接 */}
      <Link href={`/teacher/class/${classId}`} className="cd-back-link">
        <svg viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6" /></svg>
        返回班级
      </Link>

      {/* 页面头部 */}
      <div className="sc-page-header">
        <h1 className="sc-page-title">班级设置</h1>
        <p className="sc-page-desc">{className}</p>
      </div>

      {/* Messages */}
      {error && <div className="sc-message error">{error}</div>}
      {success && <div className="sc-message success">{success}</div>}

      {/* 学习模式 */}
      <div className="cd-card" style={{ marginBottom: 24 }}>
        <div className="cd-card-body">
          <div className="cd-section-title" style={{ marginBottom: 16 }}>学习模式</div>
          <div className="cd-section-desc" style={{ marginBottom: 20 }}>选择学生如何访问学习内容</div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {/* 任务驱动模式 */}
            <label
              className="cd-stat-mini"
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 12,
                padding: 16,
                cursor: "pointer",
                borderColor: learningMode === "NORMAL" ? "var(--primary)" : undefined,
                borderWidth: 2,
                background: learningMode === "NORMAL" ? "var(--primary-soft)" : undefined,
              }}
            >
              <input
                type="radio"
                name="learningMode"
                value="NORMAL"
                checked={learningMode === "NORMAL"}
                onChange={() => setLearningMode("NORMAL")}
                className="sc-scope-cb"
              />
              <div>
                <div className="cd-st-name" style={{ marginBottom: 4 }}>任务驱动模式</div>
                <div className="cd-section-desc">学生只能在教师布置任务后访问内容，这是默认模式。</div>
              </div>
            </label>

            {/* 自学模式 */}
            <label
              className="cd-stat-mini"
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 12,
                padding: 16,
                cursor: "pointer",
                borderColor: learningMode === "SELF_STUDY" ? "var(--primary)" : undefined,
                borderWidth: 2,
                background: learningMode === "SELF_STUDY" ? "var(--primary-soft)" : undefined,
              }}
            >
              <input
                type="radio"
                name="learningMode"
                value="SELF_STUDY"
                checked={learningMode === "SELF_STUDY"}
                onChange={() => setLearningMode("SELF_STUDY")}
                className="sc-scope-cb"
              />
              <div>
                <div className="cd-st-name" style={{ marginBottom: 4 }}>自学模式</div>
                <div className="cd-section-desc">
                  学生可以自主访问课程库内容进行学习，教师可以控制哪些章节可用，并追踪学习进度。
                </div>
              </div>
            </label>
          </div>

          {learningMode === "SELF_STUDY" && (
            <div className="sp-alert warning" style={{ marginTop: 16 }}>
              <strong>下一步：</strong>启用自学模式后，请前往{" "}
              <Link href={`/teacher/class/${classId}/scope`}>
                学习范围管理
              </Link>{" "}
              配置学生可以访问的章节。
            </div>
          )}
        </div>
      </div>

      {/* 保存按钮 */}
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 24 }}>
        <button
          className={`cd-period-btn active`}
          onClick={handleSave}
          disabled={saving}
          style={{ padding: "12px 24px", fontSize: 16, opacity: saving ? 0.6 : 1 }}
        >
          {saving ? "保存中..." : "保存设置"}
        </button>
      </div>

      {/* 自学管理快捷入口 */}
      {learningMode === "SELF_STUDY" && (
        <div className="cd-card">
          <div className="cd-card-body">
            <div className="cd-section-title" style={{ marginBottom: 16 }}>自学管理</div>
            <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
              <Link href={`/teacher/class/${classId}/scope`} className="sp-detail-btn">
                学习范围管理 &rarr;
              </Link>
              <Link href={`/teacher/class/${classId}/self-study-progress`} className="sp-detail-btn">
                学生进度监控 &rarr;
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
