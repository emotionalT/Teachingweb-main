"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { deriveTaskState } from "../tasks/taskState";
import GradeChart from "../grades/GradeChart";
import type { Task } from "../data";
import { SUBJECTS } from "@/lib/subjects";

/* ===== helpers ===== */

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function safeDue(t: any): string {
  const due = t?.dueDate
    ? typeof t.dueDate === "string"
      ? t.dueDate
      : t.dueDate.toISOString().split("T")[0]
    : typeof t?.due === "string"
    ? t.due
    : "";
  return due || "9999-12-31";
}

function formatOnlineTime(seconds: number): string {
  if (seconds < 60) return `${seconds}秒`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}分钟`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return m > 0 ? `${h}小时${m}分` : `${h}小时`;
}

function relativeTime(dateStr: string): string {
  const now = Date.now();
  const d = new Date(dateStr).getTime();
  const diff = now - d;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "刚刚";
  if (mins < 60) return `${mins}分钟前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}小时前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}天前`;
  return `${Math.floor(days / 30)}个月前`;
}

/* ===== types ===== */

type Feedback = {
  id: string;
  userId: string;
  dateISO: string;
  difficulty: string;
  mood: string;
  completedCount: number;
  helpNeeded: boolean;
  difficultyNote: string;
  helpDetail: string | null;
  selfScore: number | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
} | null;

type GradeData = {
  id: string;
  taskTitle: string;
  subject: string;
  grade: number | null;
  gradedAt: Date | string;
  feedback: string | null;
};

type SelfStudyProgress = {
  totalSections: number;
  completedSections: number;
  recentSections: { id: string; name: string; completed: boolean }[];
} | null;

type AnnouncementPreview = {
  id: string;
  title: string;
  createdAt: string;
  isRead: boolean;
};

type Props = {
  tasks: Task[];
  initialFeedback: Feedback;
  userId: string | null;
  userEmail: string;
  classInfo: {
    id: string;
    name: string;
    code: string;
    learningMode: string;
  } | null;
  selfStudyProgress: SelfStudyProgress;
};

function normalizeGrades(raw: any[]): GradeData[] {
  return (raw ?? []).map((g, index) => ({
    id: g.id || `grade-${index}`,
    gradedAt: g.gradedAt || g.date || "",
    grade: Number(g.grade ?? 0),
    taskTitle: String(g.taskTitle ?? ""),
    subject: String(g.subject ?? ""),
    feedback: g.feedback ?? null,
  }));
}

/* ===== SVG Icons ===== */

const CalendarIcon = () => (
  <svg viewBox="0 0 24 24" strokeLinecap="round">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

const ClockIcon = () => (
  <svg viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 24 24">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const StarIcon = () => (
  <svg viewBox="0 0 24 24">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </svg>
);

const EditIcon = () => (
  <svg viewBox="0 0 24 24">
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
  </svg>
);

const ChevronRight = () => (
  <svg viewBox="0 0 24 24">
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

/* ===== Sub-components ===== */

function OnlineTimeCard() {
  const [data, setData] = useState<{
    todaySeconds: number;
    weekSeconds: number;
    monthSeconds: number;
    totalSeconds: number;
  } | null>(null);

  useEffect(() => {
    fetch("/api/student/online-stats")
      .then((r) => r.json())
      .then((res) => {
        if (res.ok) setData(res.data);
      })
      .catch(() => {});
  }, []);

  if (!data) return null;

  return (
    <div className="dash-online-grid">
      {[
        { label: "今日", value: data.todaySeconds },
        { label: "本周", value: data.weekSeconds },
        { label: "本月", value: data.monthSeconds },
        { label: "累计", value: data.totalSeconds },
      ].map((item) => (
        <div key={item.label} className="dash-online-item">
          <div className="dash-online-label">{item.label}</div>
          <div className="dash-online-value">{formatOnlineTime(item.value)}</div>
        </div>
      ))}
    </div>
  );
}

function GradeTrendCard({ userId }: { userId: string | null }) {
  const [grades, setGrades] = useState<GradeData[]>([]);
  const [stats, setStats] = useState({ average: 0, highest: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const subjects = ["全部", ...SUBJECTS] as const;
  const [selectedSubject, setSelectedSubject] = useState<string>("全部");

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    async function fetchGrades() {
      try {
        const subjectParam = selectedSubject !== "全部" ? `&subject=${selectedSubject}` : "";
        const res = await fetch(`/api/student/grades?userId=${userId}&days=30${subjectParam}`);
        const data = await res.json();
        if (data.ok) {
          setGrades(normalizeGrades(data.grades || []));
          setStats(data.stats || { average: 0, highest: 0, total: 0 });
        }
      } catch (error) {
        console.error("获取成绩数据失败:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchGrades();
  }, [userId, selectedSubject]);

  return (
    <div className="dash-card dash-full dash-trend-card">
      <div className="dash-card-header">
        <span className="dash-card-title">
          <span className="dash-card-title-icon">📈</span>
          成绩趋势（最近 30 天）
        </span>
        <div className="dash-trend-filters">
          {subjects.map((s) => (
            <button
              key={s}
              className={`dash-filter-btn ${s === selectedSubject ? "active" : ""}`}
              onClick={() => setSelectedSubject(s)}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="dash-chart-area">
          <span className="dash-chart-label">加载中...</span>
        </div>
      ) : grades.length === 0 ? (
        <div className="dash-chart-area">
          <div className="dash-chart-bars">
            <div className="dash-chart-bar" />
            <div className="dash-chart-bar" />
            <div className="dash-chart-bar" />
            <div className="dash-chart-bar" />
            <div className="dash-chart-bar" />
            <div className="dash-chart-bar" />
            <div className="dash-chart-bar" />
          </div>
          <span className="dash-chart-label">最近 30 天暂无成绩记录</span>
        </div>
      ) : (
        <>
          <GradeChart data={grades} height={180} showLegend={false} />
          <div className="dash-grade-stats">
            <div className="dash-grade-stat">
              <div className="dash-grade-stat-label">总次数</div>
              <div className="dash-grade-stat-value" style={{ color: "var(--text-heading)" }}>
                {stats.total}
              </div>
            </div>
            <div className="dash-grade-stat">
              <div className="dash-grade-stat-label">平均分</div>
              <div className="dash-grade-stat-value" style={{ color: "var(--color-student)" }}>
                {stats.average}
              </div>
            </div>
            <div className="dash-grade-stat">
              <div className="dash-grade-stat-label">最高分</div>
              <div className="dash-grade-stat-value" style={{ color: "var(--color-green)" }}>
                {stats.highest}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function AnnouncementsCard() {
  const [items, setItems] = useState<AnnouncementPreview[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchAnnouncements() {
      try {
        const res = await fetch("/api/announcements?tab=received&limit=3");
        const data = await res.json();
        if (data.ok && data.announcements) {
          setItems(
            data.announcements.map((a: any) => ({
              id: a.id,
              title: a.title,
              createdAt: a.createdAt,
              isRead: a.isRead ?? false,
            }))
          );
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    }
    fetchAnnouncements();
  }, []);

  return (
    <div className="dash-card dash-announce-card">
      <div className="dash-card-header">
        <span className="dash-card-title">
          <span className="dash-card-title-icon">📢</span>
          班级通知
        </span>
        <Link href="/student/announcements" className="dash-card-link">
          全部 →
        </Link>
      </div>

      {loading ? (
        <div className="dash-announce-empty">加载中...</div>
      ) : items.length === 0 ? (
        <div className="dash-announce-empty">暂无通知</div>
      ) : (
        <div className="dash-announce-list">
          {items.map((item) => (
            <Link
              key={item.id}
              href={`/student/announcements/${item.id}`}
              className="dash-announce-item"
            >
              <span className={`dash-announce-dot ${item.isRead ? "read" : ""}`} />
              <div>
                <div className="dash-announce-text">{item.title}</div>
                <div className="dash-announce-time">{relativeTime(item.createdAt)}</div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/* ===== Main Component ===== */

export default function StudentDashboardClient({
  tasks,
  initialFeedback,
  userId,
  userEmail,
  classInfo,
  selfStudyProgress,
}: Props) {
  const [mounted, setMounted] = useState(false);
  const [todayFeedback, setTodayFeedback] = useState<Feedback>(initialFeedback);

  useEffect(() => {
    setMounted(true);

    const onFeedbackUpdated = async () => {
      if (!userId) return;
      try {
        const headers = new Headers();
        headers.set("x-user-id", userId);
        const res = await fetch("/api/student/feedback/today", {
          method: "GET",
          headers,
          cache: "no-store",
        });
        const data = await res.json();
        if (data.ok && data.feedback) {
          setTodayFeedback(data.feedback);
        }
      } catch (error) {
        console.error("刷新反馈数据失败:", error);
      }
    };

    window.addEventListener("student:feedback-updated", onFeedbackUpdated as any);
    return () => {
      window.removeEventListener("student:feedback-updated", onFeedbackUpdated as any);
    };
  }, [userId]);

  /* —— derived data —— */

  const allTasks = tasks ?? [];

  const summary = useMemo(() => {
    if (!mounted) return { todo: 0, submitted: 0, graded: 0, displayTasks: [] as any[] };

    const derived = allTasks.map((t) => ({
      task: t,
      state: deriveTaskState(t),
    }));

    const todo = derived.filter((x) => x.state === "todo" || x.state === "resubmit").length;
    const submitted = derived.filter((x) => x.state === "submitted").length;
    const graded = derived.filter((x) => x.state === "graded").length;

    // 展示任务：优先待完成 > 重做 > 已提交 > 已评分，最多显示 5 条
    const order: Record<string, number> = { todo: 0, resubmit: 1, submitted: 2, graded: 3, archived: 4 };
    const displayTasks = derived
      .filter((x) => x.state !== "archived")
      .sort((a, b) => {
        const oa = order[a.state] ?? 9;
        const ob = order[b.state] ?? 9;
        if (oa !== ob) return oa - ob;
        return safeDue(a.task).localeCompare(safeDue(b.task));
      })
      .slice(0, 5)
      .map((x) => ({ ...x.task, _state: x.state }));

    return { todo, submitted, graded, displayTasks };
  }, [mounted, allTasks]);

  const isSelfStudyMode = classInfo?.learningMode === "SELF_STUDY";

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 6) return "夜深了";
    if (h < 12) return "上午好";
    if (h < 14) return "中午好";
    if (h < 18) return "下午好";
    return "晚上好";
  })();

  const dateStr = mounted
    ? new Date().toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" }) +
      " · " +
      ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"][new Date().getDay()]
    : "";

  const needHelp = Boolean(todayFeedback?.helpNeeded);
  const selfScore = todayFeedback?.selfScore ?? null;

  /* —— task meta text —— */
  function getTaskMetaText(t: any): string {
    const state = t._state;
    if (state === "graded") {
      const score = t.latestScore != null ? ` · ${t.latestScore}分` : "";
      return `已评分${score}`;
    }
    if (state === "submitted") return "已提交";
    if (state === "resubmit") return "需重交";
    return `截止 ${safeDue(t)}`;
  }

  /* —— render —— */

  return (
    <div>
      {/* ===== GREETING ===== */}
      <div className="dash-greeting">
        <div className="dash-greeting-row">
          <div>
            <h1>
              <span className="waveHand">👋</span> {greeting}，同学
            </h1>
            <p>查看你的学习进度、待办任务和班级通知</p>
          </div>
          <div className="dash-date-badge">
            <CalendarIcon />
            {dateStr}
          </div>
        </div>
      </div>

      {/* ===== STAT CARDS ===== */}
      <div className="dash-stat-grid">
        <Link href="/student/tasks" className="dash-stat-card ds-blue">
          <div className="dash-stat-header">
            <span className="dash-stat-label">待完成</span>
            <div className="dash-stat-icon ds-blue">
              <ClockIcon />
            </div>
          </div>
          <div className="dash-stat-value">{summary.todo}</div>
          <div className="dash-stat-desc">尚未提交完成证明</div>
        </Link>

        <Link href="/student/tasks" className="dash-stat-card ds-green">
          <div className="dash-stat-header">
            <span className="dash-stat-label">已提交</span>
            <div className="dash-stat-icon ds-green">
              <CheckIcon />
            </div>
          </div>
          <div className="dash-stat-value">{summary.submitted}</div>
          <div className="dash-stat-desc">已提交，等待批改</div>
        </Link>

        <Link href="/student/grades" className="dash-stat-card ds-amber">
          <div className="dash-stat-header">
            <span className="dash-stat-label">已评分</span>
            <div className="dash-stat-icon ds-amber">
              <StarIcon />
            </div>
          </div>
          <div className="dash-stat-value">{summary.graded}</div>
          <div className="dash-stat-desc">已收到评分/反馈</div>
        </Link>

        <Link href="/student/feedback" className="dash-stat-card ds-red">
          <div className="dash-stat-header">
            <span className="dash-stat-label">今日反馈</span>
            <div className="dash-stat-icon ds-red">
              <EditIcon />
            </div>
          </div>
          {todayFeedback ? (
            <>
              <div
                className="dash-stat-value"
                style={{
                  fontSize: needHelp ? 22 : 30,
                  color: needHelp ? "var(--color-red)" : "var(--text-heading)",
                }}
              >
                {needHelp ? "需要帮助" : "已填写"}
              </div>
              <div className="dash-stat-desc">自评分：{selfScore ?? "-"} / 5</div>
            </>
          ) : (
            <>
              <div className="dash-stat-value" style={{ fontSize: 22, color: "var(--color-red)" }}>
                未填写
              </div>
              <div className="dash-stat-desc">点击下方快捷入口填写</div>
            </>
          )}
        </Link>
      </div>

      {/* ===== GRADE TREND (full width) ===== */}
      <div className="dash-content-grid" style={{ marginBottom: 18 }}>
        <GradeTrendCard userId={userId} />
      </div>

      {/* ===== ONLINE TIME (full width) ===== */}
      <div className="dash-content-grid" style={{ marginBottom: 18 }}>
        <div className="dash-card dash-full dash-online-card">
          <div className="dash-card-header">
            <span className="dash-card-title">
              <span className="dash-card-title-icon">⏱️</span>
              在线时长
            </span>
          </div>
          <OnlineTimeCard />
        </div>
      </div>

      {/* ===== TASKS + QUICK ACTIONS ===== */}
      <div className="dash-content-grid">
        {/* Tasks */}
        <div className="dash-card dash-task-card">
          <div className="dash-card-header">
            <span className="dash-card-title">
              <span className="dash-card-title-icon">📋</span>
              下一步任务
            </span>
            <Link href="/student/tasks" className="dash-card-link">
              查看全部 →
            </Link>
          </div>
          <div className="dash-task-list">
            {summary.displayTasks.length === 0 ? (
              <div className="dash-announce-empty">暂无待完成任务</div>
            ) : (
              summary.displayTasks.map((t: any) => (
                <Link
                  key={t.id}
                  href={`/student/tasks/${t.id}`}
                  className="dash-task-item"
                >
                  <div className="dash-task-left">
                    <span className={`dash-task-status ${t._state}`} />
                    <div style={{ minWidth: 0 }}>
                      <div className="dash-task-name">{t.title}</div>
                      <div className="dash-task-meta">
                        <span>{t.subject}</span>
                        <span className="dash-task-sep" />
                        <span>{getTaskMetaText(t)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="dash-task-arrow">
                    <ChevronRight />
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="dash-card dash-quick-card">
          <div className="dash-card-header">
            <span className="dash-card-title">
              <span className="dash-card-title-icon">⚡</span>
              快捷入口
            </span>
          </div>
          <div className="dash-quick-grid">
            <Link href="/student/feedback" className="dash-quick-item">
              <div className="dash-quick-icon qi-feedback">✍️</div>
              <div>
                <div className="dash-quick-name">填写今日反馈</div>
                <div className="dash-quick-desc">记录今天的学习感受</div>
              </div>
              <span className="dash-arrow-right">→</span>
            </Link>
            <Link href="/student/ai" className="dash-quick-item">
              <div className="dash-quick-icon qi-ai">🤖</div>
              <div>
                <div className="dash-quick-name">去问 AI</div>
                <div className="dash-quick-desc">遇到不懂的随时提问</div>
              </div>
              <span className="dash-arrow-right">→</span>
            </Link>
            <Link href="/student/review-bank" className="dash-quick-item">
              <div className="dash-quick-icon qi-review">📝</div>
              <div>
                <div className="dash-quick-name">复习题库</div>
                <div className="dash-quick-desc">巩固薄弱知识点</div>
              </div>
              <span className="dash-arrow-right">→</span>
            </Link>
            {isSelfStudyMode && (
              <Link href="/student/self-study" className="dash-quick-item">
                <div className="dash-quick-icon qi-study">📖</div>
                <div>
                  <div className="dash-quick-name">进入自学</div>
                  <div className="dash-quick-desc">按照自己的节奏学习</div>
                </div>
                <span className="dash-arrow-right">→</span>
              </Link>
            )}
          </div>

          {/* 用户信息 */}
          <div style={{ marginTop: 16, paddingTop: 12, borderTop: "1px solid var(--border-light)" }}>
            <div className="dash-task-meta" style={{ gap: 8 }}>
              <span>当前用户：{userEmail}</span>
            </div>
            {classInfo && (
              <div className="dash-task-meta" style={{ gap: 8, marginTop: 4 }}>
                <span>
                  所在班级：{classInfo.name}（{classInfo.code}）
                  {isSelfStudyMode && (
                    <span style={{ color: "var(--color-student)", marginLeft: 6, fontWeight: 700 }}>
                      自学模式
                    </span>
                  )}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ===== FEEDBACK + ANNOUNCEMENTS ===== */}
      <div className="dash-content-grid">
        {/* Feedback */}
        <div className="dash-card dash-feedback-card">
          <div className="dash-card-header">
            <span className="dash-card-title">
              <span className="dash-card-title-icon">💬</span>
              今日反馈
            </span>
            <Link href="/student/feedback" className="dash-card-link">
              查看详情 →
            </Link>
          </div>

          {todayFeedback ? (
            <div className="dash-feedback-filled">
              <div className="dash-fb-row">
                <span className="dash-fb-label">难度</span>
                <span className="dash-fb-value">{todayFeedback.difficulty}</span>
              </div>
              <div className="dash-fb-row">
                <span className="dash-fb-label">心情</span>
                <span className="dash-fb-value">{todayFeedback.mood}</span>
              </div>
              <div className="dash-fb-row">
                <span className="dash-fb-label">完成数</span>
                <span className="dash-fb-value">{todayFeedback.completedCount} 项</span>
              </div>
              <div className="dash-fb-row">
                <span className="dash-fb-label">自评分</span>
                <span className="dash-fb-value">{todayFeedback.selfScore ?? "-"} / 5</span>
              </div>
              {todayFeedback.helpNeeded && (
                <div className="dash-fb-row" style={{ marginTop: 4 }}>
                  <span className="dash-fb-label" style={{ color: "var(--color-red)" }}>
                    需帮助
                  </span>
                  <span className="dash-fb-value" style={{ color: "var(--color-red)" }}>
                    {todayFeedback.helpDetail || "是"}
                  </span>
                </div>
              )}
              {todayFeedback.notes && (
                <div style={{ marginTop: 8, fontSize: 12, color: "var(--text-muted)", lineHeight: 1.5 }}>
                  {todayFeedback.notes}
                </div>
              )}
            </div>
          ) : (
            <Link href="/student/feedback" style={{ textDecoration: "none", color: "inherit" }}>
              <div className="dash-feedback-box">
                <div className="dash-fb-icon">✏️</div>
                <div className="dash-fb-title">还没有填写今日反馈</div>
                <div className="dash-fb-desc">花一分钟记录今天的学习感受吧</div>
              </div>
            </Link>
          )}
        </div>

        {/* Announcements */}
        <AnnouncementsCard />
      </div>

      {/* ===== SELF STUDY PROGRESS (conditional) ===== */}
      {isSelfStudyMode && selfStudyProgress && (
        <div className="dash-content-grid" style={{ marginTop: 0 }}>
          <div className="dash-card dash-full dash-selfstudy-card">
            <div className="dash-card-header">
              <span className="dash-card-title" style={{ color: "var(--color-student)" }}>
                <span className="dash-card-title-icon">📚</span>
                自学进度
              </span>
              <Link
                href="/student/self-study"
                className="dash-card-link"
                style={{ color: "var(--color-student)" }}
              >
                查看全部 →
              </Link>
            </div>

            <div className="dash-selfstudy-grid">
              <div className="dash-selfstudy-stat">
                <div className="dash-stat-label">已完成章节</div>
                <div className="dash-stat-value" style={{ color: "var(--color-student)", marginTop: 8 }}>
                  {selfStudyProgress.completedSections} / {selfStudyProgress.totalSections}
                </div>
                <div className="dash-stat-desc" style={{ marginTop: 6 }}>
                  {selfStudyProgress.totalSections > 0
                    ? `${Math.round(
                        (selfStudyProgress.completedSections / selfStudyProgress.totalSections) * 100
                      )}% 完成`
                    : "尚未配置学习范围"}
                </div>
              </div>

              <div>
                <div className="dash-stat-label" style={{ marginBottom: 12 }}>
                  最近章节
                </div>
                {selfStudyProgress.recentSections.length === 0 ? (
                  <div className="dash-announce-empty">暂无可学习章节</div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {selfStudyProgress.recentSections.map((sec) => (
                      <Link
                        key={sec.id}
                        href={`/student/self-study/sections/${sec.id}`}
                        className={`dash-selfstudy-section ${sec.completed ? "completed" : ""}`}
                      >
                        <span style={{ flex: 1 }}>{sec.name}</span>
                        <span style={{ fontSize: 12 }}>
                          {sec.completed ? "已完成" : "→"}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
