"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

type StudentProgress = {
  student: {
    id: string;
    name: string | null;
    email: string;
  };
  progress: {
    totalSections: number;
    startedSections: number;
    completedSections: number;
    completionRate: number;
    totalActiveSeconds: number;
    totalActiveMinutes: number;
    lastActivity: string | null;
    practiceAttempts: number;
    practiceCorrectRate: number | null;
  };
};

type ClassStats = {
  totalStudents: number;
  totalSections: number;
  averageCompletionRate: number;
  studentsWithProgress: number;
  studentsCompleted: number;
};

export default function SelfStudyProgressPage() {
  const params = useParams<{ id: string }>();
  const classId = params?.id;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [className, setClassName] = useState("");
  const [learningMode, setLearningMode] = useState("");
  const [stats, setStats] = useState<ClassStats | null>(null);
  const [students, setStudents] = useState<StudentProgress[]>([]);
  const [snapshotInfo, setSnapshotInfo] = useState<{ id: string; effectiveAt: string; sectionCount: number } | null>(null);

  useEffect(() => {
    if (!classId) return;
    loadProgress();
  }, [classId]);

  async function loadProgress() {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/teacher/classes/${classId}/self-study-progress`);
      const data = await res.json();

      if (!res.ok || !data.ok) {
        setError(data.error || "加载进度失败");
        return;
      }

      setClassName(data.class.name);
      setLearningMode(data.class.learningMode);
      setStats(data.stats);
      setStudents(data.students);
      setSnapshotInfo(data.snapshot);
    } catch (err) {
      setError("加载进度数据失败");
    } finally {
      setLoading(false);
    }
  }

  function formatTime(seconds: number): string {
    if (seconds < 60) return `${seconds}秒`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}分钟`;
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}小时${remainingMinutes}分钟`;
  }

  function formatDate(dateStr: string | null): string {
    if (!dateStr) return "从未";
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (days === 0) {
      const hours = Math.floor(diff / (1000 * 60 * 60));
      if (hours === 0) {
        const minutes = Math.floor(diff / (1000 * 60));
        return `${minutes}分钟前`;
      }
      return `${hours}小时前`;
    }
    if (days === 1) return "昨天";
    if (days < 7) return `${days}天前`;
    return date.toLocaleDateString();
  }

  function getProgressColor(rate: number): string {
    if (rate >= 0.8) return "#059669";
    if (rate >= 0.5) return "#d97706";
    if (rate > 0) return "#f59e0b";
    return "var(--text-muted)";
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
      <div className="sp-page-header">
        <h1 className="sp-page-title">自学进度监控</h1>
        <p className="sp-page-desc">{className}</p>
      </div>

      {/* Error */}
      {error && <div className="sc-message error">{error}</div>}

      {/* Mode Check */}
      {learningMode !== "SELF_STUDY" && (
        <div className="sp-alert warning">
          <h3 style={{ margin: "0 0 8px", fontWeight: 900 }}>
            自学模式未启用
          </h3>
          <p style={{ margin: 0, fontWeight: 700 }}>
            此班级当前为任务驱动模式。请在{" "}
            <Link href={`/teacher/class/${classId}/settings`}>
              班级设置
            </Link>{" "}
            中启用自学模式，以允许学生自主学习课程内容。
          </p>
        </div>
      )}

      {/* No Snapshot */}
      {learningMode === "SELF_STUDY" && !snapshotInfo && (
        <div className="sp-alert warning">
          <h3 style={{ margin: "0 0 8px", fontWeight: 900 }}>
            未配置学习范围
          </h3>
          <p style={{ margin: 0, fontWeight: 700 }}>
            学生目前无法访问任何内容。请前往{" "}
            <Link href={`/teacher/class/${classId}/scope`}>
              学习范围管理
            </Link>{" "}
            配置学生可以访问的章节。
          </p>
        </div>
      )}

      {/* Stats Cards */}
      {stats && snapshotInfo && (
        <div className="sp-stats-grid">
          <div className="sp-stat-card">
            <div className="sp-stat-label">学生总数</div>
            <div className="sp-stat-num">{stats.totalStudents}</div>
          </div>
          <div className="sp-stat-card">
            <div className="sp-stat-label">可用章节</div>
            <div className="sp-stat-num">{stats.totalSections}</div>
          </div>
          <div className="sp-stat-card">
            <div className="sp-stat-label">平均完成率</div>
            <div className="sp-stat-num" style={{ color: getProgressColor(stats.averageCompletionRate) }}>
              {(stats.averageCompletionRate * 100).toFixed(0)}%
            </div>
          </div>
          <div className="sp-stat-card">
            <div className="sp-stat-label">已开始学习</div>
            <div className="sp-stat-num">
              {stats.studentsWithProgress}
              <small> / {stats.totalStudents}</small>
            </div>
          </div>
        </div>
      )}

      {/* Student Progress Table */}
      {students.length > 0 && (
        <div className="sp-table-card">
          <div className="sp-table-header">
            <span className="sp-table-title">学生进度</span>
            <div className="sp-export-btns">
              <a
                href={`/api/teacher/classes/${classId}/self-study-progress/export?format=csv`}
                className="sp-export-btn"
              >
                导出汇总
              </a>
              <a
                href={`/api/teacher/classes/${classId}/self-study-progress/export?format=csv&detailed=true`}
                className="sp-export-btn"
              >
                导出详情
              </a>
            </div>
          </div>

          <div className="sp-t-head">
            <span>学生</span>
            <span>进度</span>
            <span>章节</span>
            <span>练习</span>
            <span>学习时长</span>
            <span>最后活动</span>
            <span>操作</span>
          </div>

          {students.map((item) => (
            <div key={item.student.id} className="sp-t-row">
              <div className="sp-t-student">
                <div className="sp-t-avatar">
                  {(item.student.name || item.student.email).charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="sp-t-name">{item.student.name || "未命名"}</div>
                  <div className="sp-t-email">{item.student.email}</div>
                </div>
              </div>

              <div className="sp-t-progress">
                <div className="sp-t-bar-bg">
                  <div
                    className="sp-t-bar-fill"
                    style={{
                      width: `${item.progress.completionRate * 100}%`,
                      background: getProgressColor(item.progress.completionRate),
                    }}
                  />
                </div>
                <span className="sp-t-pct" style={{ color: getProgressColor(item.progress.completionRate) }}>
                  {(item.progress.completionRate * 100).toFixed(0)}%
                </span>
              </div>

              <div className="sp-t-cell">
                {item.progress.completedSections} / {item.progress.totalSections}
              </div>

              <div className="sp-t-cell">
                {item.progress.practiceAttempts > 0 ? (
                  <>
                    <span style={{
                      color: item.progress.practiceCorrectRate !== null && item.progress.practiceCorrectRate >= 0.6
                        ? "#059669"
                        : "#d97706",
                      fontWeight: 900,
                    }}>
                      {item.progress.practiceCorrectRate !== null
                        ? `${(item.progress.practiceCorrectRate * 100).toFixed(0)}%`
                        : "-"}
                    </span>
                    <div style={{ fontSize: 11, color: "var(--text-faint)" }}>
                      {item.progress.practiceAttempts} 次
                    </div>
                  </>
                ) : (
                  <span className="sp-t-cell muted">-</span>
                )}
              </div>

              <div className="sp-t-cell">
                {formatTime(item.progress.totalActiveSeconds)}
              </div>

              <div className="sp-t-cell muted">
                {formatDate(item.progress.lastActivity)}
              </div>

              <div>
                <Link
                  href={`/teacher/class/${classId}/self-study-progress/${item.student.id}`}
                  className="sp-detail-btn"
                >
                  查看详情
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {students.length === 0 && stats && (
        <div className="cd-ranking-empty" style={{ padding: 48 }}>
          <h3 style={{ margin: "0 0 8px", fontWeight: 900 }}>暂无学生</h3>
          <p style={{ margin: 0, fontWeight: 700 }}>学生加入班级后将显示在此处。</p>
        </div>
      )}
    </div>
  );
}
