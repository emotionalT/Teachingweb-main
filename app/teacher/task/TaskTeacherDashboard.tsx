"use client";

import Link from "next/link";
import { useEffect, useState, useCallback } from "react";

/* ───── Types ───── */

type Stats = {
  classCount: number;
  studentCount: number;
  taskCount: { draft: number; published: number; total: number };
  pendingGradeCount: number;
};

type DashboardData = {
  todo: {
    pendingCount: number;
    dueTomorrowCount: number;
    helpRequestCount: number;
    draftCount: number;
  };
  recentActivity: {
    studentName: string;
    taskTitle: string;
    taskId: string;
    time: string;
  }[];
  feedbackSummary: {
    feedbackCount: number;
    totalStudents: number;
    avgSelfScore: number | null;
    moodDistribution: Record<string, number>;
    helpAlerts: number;
  };
  deadlines: {
    id: string;
    title: string;
    subject: string;
    type: string;
    dueDate: string;
    totalAssigned: number;
    submittedCount: number;
    urgency: "soon" | "ok";
  }[];
  weeklyChart: {
    label: string;
    count: number;
    isToday: boolean;
  }[];
};

/* ───── Helpers ───── */

function formatRelativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "刚刚";
  if (mins < 60) return `${mins} 分钟前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  return `${days} 天前`;
}

const MOOD_COLORS: Record<string, { color: string; label: string }> = {
  bad:   { color: "#DC2626", label: "不好" },
  meh:   { color: "#92400E", label: "一般" },
  ok:    { color: "#FBBF24", label: "还行" },
  good:  { color: "#116530", label: "很好" },
  great: { color: "#059669", label: "超棒" },
};

function MoodBar({ distribution }: { distribution: Record<string, number> }) {
  const total = Object.values(distribution).reduce((s, n) => s + n, 0);
  if (total === 0) return <span className="td-fb-value">—</span>;

  const orderedMoods = ["bad", "meh", "ok", "good", "great"];
  const entries = orderedMoods
    .filter((m) => distribution[m] && distribution[m] > 0)
    .map((m) => ({ mood: m, count: distribution[m] }));

  // 包含不在预设列表中的心情
  Object.keys(distribution).forEach((m) => {
    if (!orderedMoods.includes(m) && distribution[m] > 0) {
      entries.push({ mood: m, count: distribution[m] });
    }
  });

  return (
    <div>
      <div className="td-mood-bar">
        {entries.map(({ mood, count }) => (
          <div
            key={mood}
            className="td-mood-segment"
            style={{
              width: `${(count / total) * 100}%`,
              background: MOOD_COLORS[mood]?.color || "#94A3B8",
            }}
            title={`${MOOD_COLORS[mood]?.label || mood}: ${count}`}
          />
        ))}
      </div>
      <div className="td-mood-legend">
        {entries.map(({ mood, count }) => (
          <div key={mood} className="td-mood-legend-item">
            <div
              className="td-mood-legend-dot"
              style={{ background: MOOD_COLORS[mood]?.color || "#94A3B8" }}
            />
            {MOOD_COLORS[mood]?.label || mood} {count}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ───── Icons ───── */

const CalendarIcon = () => (
  <svg viewBox="0 0 24 24" strokeLinecap="round">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

const CheckCircleIcon = () => (
  <svg viewBox="0 0 24 24">
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
    <polyline points="22 4 12 14.01 9 11.01" />
  </svg>
);

const ActivityIcon = () => (
  <svg viewBox="0 0 24 24">
    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
  </svg>
);

const MessageIcon = () => (
  <svg viewBox="0 0 24 24">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

const BarChartIcon = () => (
  <svg viewBox="0 0 24 24">
    <line x1="18" y1="20" x2="18" y2="10" />
    <line x1="12" y1="20" x2="12" y2="4" />
    <line x1="6" y1="20" x2="6" y2="14" />
  </svg>
);

const AlertIcon = () => (
  <svg viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <line x1="12" y1="16" x2="12.01" y2="16" />
  </svg>
);

/* ───── Main Component ───── */

export default function TaskTeacherDashboard() {
  const [stats, setStats] = useState<Stats>({
    classCount: 0,
    studentCount: 0,
    taskCount: { draft: 0, published: 0, total: 0 },
    pendingGradeCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [dashLoading, setDashLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>("all");

  useEffect(() => {
    setMounted(true);
    fetch("/api/teacher/classes")
      .then((r) => r.json())
      .then((data) => {
        if (data.ok && data.classes) {
          setClasses(data.classes.map((c: any) => ({ id: c.id, name: c.name })));
        }
      })
      .catch(() => {});
  }, []);

  const loadStats = useCallback(async () => {
    setLoading(true);
    const qs = selectedClassId !== "all" ? `?classId=${selectedClassId}` : "";
    try {
      const res = await fetch(`/api/teacher/stats${qs}`, { cache: "no-store" });
      const data = await res.json();
      if (data.ok && data.stats) {
        setStats(data.stats);
      } else {
        console.error("加载统计失败:", data.error);
        setStats({ classCount: 0, studentCount: 0, taskCount: { draft: 0, published: 0, total: 0 }, pendingGradeCount: 0 });
      }
    } catch (e) {
      console.error("加载统计失败", e);
      setStats({ classCount: 0, studentCount: 0, taskCount: { draft: 0, published: 0, total: 0 }, pendingGradeCount: 0 });
    } finally {
      setLoading(false);
    }
  }, [selectedClassId]);

  const loadDashboard = useCallback(async () => {
    setDashLoading(true);
    const qs = selectedClassId !== "all" ? `?classId=${selectedClassId}` : "";
    try {
      const res = await fetch(`/api/teacher/dashboard${qs}`, { cache: "no-store" });
      const data = await res.json();
      if (data.ok) {
        setDashboard({
          todo: data.todo,
          recentActivity: data.recentActivity,
          feedbackSummary: data.feedbackSummary,
          deadlines: data.deadlines,
          weeklyChart: data.weeklyChart,
        });
      } else {
        console.error("加载仪表盘失败:", data.error);
      }
    } catch (e) {
      console.error("加载仪表盘失败", e);
    } finally {
      setDashLoading(false);
    }
  }, [selectedClassId]);

  useEffect(() => {
    loadStats();
    loadDashboard();
  }, [loadStats, loadDashboard]);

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
      ["星期日","星期一","星期二","星期三","星期四","星期五","星期六"][new Date().getDay()]
    : "";

  const todo = dashboard?.todo;
  const fb = dashboard?.feedbackSummary;
  const maxChartCount = Math.max(
    ...(dashboard?.weeklyChart?.map((w) => w.count) ?? [1]),
    1
  );

  return (
    <div>
      {/* ===== GREETING ===== */}
      <div className="td-greeting">
        <div className="td-greeting-row">
          <div>
            <div className="td-greeting-text">
              <span className="waveHand">👋</span> {greeting}，老师
            </div>
            <div className="td-greeting-sub">教学数据总览</div>
          </div>
          <div className="td-date-badge">
            <CalendarIcon />
            {dateStr}
          </div>
        </div>
      </div>

      {/* ===== CLASS SELECTOR ===== */}
      {classes.length > 1 && (
        <div className="td-class-selector">
          <button
            className={`td-class-pill${selectedClassId === "all" ? " active" : ""}`}
            onClick={() => setSelectedClassId("all")}
          >
            全部
          </button>
          {classes.map((cls) => (
            <button
              key={cls.id}
              className={`td-class-pill${selectedClassId === cls.id ? " active" : ""}`}
              onClick={() => setSelectedClassId(cls.id)}
            >
              {cls.name}
            </button>
          ))}
        </div>
      )}

      {/* ===== STAT CARDS ===== */}
      <div className="td-stats-grid">
        <Link href="/teacher/class" className="td-stat-card">
          <div className="td-stat-label">班级数量</div>
          <div className="td-stat-num">{loading ? "-" : stats.classCount}</div>
          <div className="td-stat-detail">活跃班级</div>
        </Link>
        <Link href="/teacher/class" className="td-stat-card">
          <div className="td-stat-label">学生总数</div>
          <div className="td-stat-num">{loading ? "-" : stats.studentCount}</div>
          <div className="td-stat-detail">全部学生</div>
        </Link>
        <Link href="/teacher/task/manage" className="td-stat-card">
          <div className="td-stat-label">任务总数</div>
          <div className="td-stat-num">{loading ? "-" : stats.taskCount.total}</div>
          <div className="td-stat-detail">草稿 {stats.taskCount.draft} · 已发布 {stats.taskCount.published}</div>
        </Link>
        <Link href="/teacher/grading" className="td-stat-card">
          <div className="td-stat-label">待评分</div>
          <div className="td-stat-num">{loading ? "-" : stats.pendingGradeCount}</div>
          <div className="td-stat-detail">需要批改</div>
        </Link>
      </div>

      {/* ===== CONTENT GRID (2-col) ===== */}
      <div className="td-content-grid">
        {/* ── 左列 ── */}
        <div>
          {/* 待办事项 */}
          <div className="td-card" style={{ marginBottom: 16 }}>
            <div className="td-card-header">
              <span className="td-card-title">
                <CheckCircleIcon />
                待办事项
              </span>
              <Link href="/teacher/grading" className="td-card-action">查看全部</Link>
            </div>
            <div className="td-card-body">
              {dashLoading ? (
                <div className="td-loading">加载中...</div>
              ) : (
                <>
                  <Link href="/teacher/grading" className="td-todo-item">
                    <div className="td-todo-dot red" />
                    <div className="td-todo-text">
                      <span>{todo?.pendingCount ?? 0} 份</span>提交等待批改
                    </div>
                    {(todo?.pendingCount ?? 0) > 0 && (
                      <span className="td-todo-badge urgent">紧急</span>
                    )}
                  </Link>
                  <Link href="/teacher/task/manage" className="td-todo-item">
                    <div className="td-todo-dot amber" />
                    <div className="td-todo-text">
                      <span>{todo?.dueTomorrowCount ?? 0} 个</span>任务明天截止
                    </div>
                    {(todo?.dueTomorrowCount ?? 0) > 0 && (
                      <span className="td-todo-badge warn">明天</span>
                    )}
                  </Link>
                  <div className="td-todo-item">
                    <div className="td-todo-dot blue" />
                    <div className="td-todo-text">
                      <span>{todo?.helpRequestCount ?? 0} 条</span>学生请求帮助
                    </div>
                    {(todo?.helpRequestCount ?? 0) > 0 && (
                      <span className="td-todo-badge info">反馈</span>
                    )}
                  </div>
                  <Link href="/teacher/task/manage" className="td-todo-item">
                    <div className="td-todo-dot purple" />
                    <div className="td-todo-text">
                      <span>{todo?.draftCount ?? 0} 个</span>任务草稿未发布
                    </div>
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* 今日反馈摘要 */}
          <div className="td-card">
            <div className="td-card-header">
              <span className="td-card-title">
                <MessageIcon />
                今日反馈摘要
              </span>
              <Link href="/teacher/grading" className="td-card-action">查看详情</Link>
            </div>
            <div className="td-card-body">
              {dashLoading ? (
                <div className="td-loading">加载中...</div>
              ) : (
                <>
                  <div className="td-fb-row">
                    <span className="td-fb-label">已提交反馈</span>
                    <span className="td-fb-value">
                      {fb?.feedbackCount ?? 0} / {fb?.totalStudents ?? 0} 人
                    </span>
                  </div>
                  <div className="td-fb-row">
                    <span className="td-fb-label">平均自评分</span>
                    <span className="td-fb-value">
                      {fb?.avgSelfScore != null ? `${fb.avgSelfScore} / 5` : "—"}
                    </span>
                  </div>
                  <div className="td-fb-row">
                    <span className="td-fb-label">今日心情分布</span>
                    <MoodBar distribution={fb?.moodDistribution ?? {}} />
                  </div>
                  {(fb?.helpAlerts ?? 0) > 0 && (
                    <div className="td-help-alert">
                      <AlertIcon />
                      {fb!.helpAlerts} 位学生选择了"需要帮助"
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* ── 右列 ── */}
        <div>
          {/* 最近动态 */}
          <div className="td-card" style={{ marginBottom: 16 }}>
            <div className="td-card-header">
              <span className="td-card-title">
                <ActivityIcon />
                最近动态
              </span>
              <Link href="/teacher/grading" className="td-card-action">全部动态</Link>
            </div>
            <div className="td-card-body">
              {dashLoading ? (
                <div className="td-loading">加载中...</div>
              ) : (dashboard?.recentActivity?.length ?? 0) === 0 ? (
                <div className="td-loading">暂无最近动态</div>
              ) : (
                dashboard!.recentActivity.map((item, i) => (
                  <div key={i} className="td-feed-item">
                    <div className="td-feed-avatar">
                      {item.studentName.charAt(0)}
                    </div>
                    <div>
                      <div className="td-feed-text">
                        <strong>{item.studentName}</strong> 提交了{" "}
                        <Link
                          href={`/teacher/task/${item.taskId}/submissions`}
                          className="td-task-link"
                        >
                          {item.taskTitle}
                        </Link>
                      </div>
                      <div className="td-feed-time">
                        {mounted ? formatRelativeTime(item.time) : ""}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* 即将截止 */}
          <div className="td-card">
            <div className="td-card-header">
              <span className="td-card-title">
                <CalendarIcon />
                即将截止
              </span>
              <Link href="/teacher/task/manage" className="td-card-action">全部任务</Link>
            </div>
            <div className="td-card-body">
              {dashLoading ? (
                <div className="td-loading">加载中...</div>
              ) : (dashboard?.deadlines?.length ?? 0) === 0 ? (
                <div className="td-loading">暂无即将截止的任务</div>
              ) : (
                dashboard!.deadlines.map((dl) => {
                  const d = new Date(dl.dueDate);
                  return (
                    <Link
                      key={dl.id}
                      href={`/teacher/task/${dl.id}/submissions`}
                      className="td-dl-item"
                    >
                      <div className="td-dl-date">
                        <div className="td-dl-date-month">
                          {d.getMonth() + 1}月
                        </div>
                        <div className="td-dl-date-day">{d.getDate()}</div>
                      </div>
                      <div className="td-dl-info">
                        <div className="td-dl-name">{dl.title}</div>
                        <div className="td-dl-meta">
                          {dl.subject} · {dl.type} · 已提交 {dl.submittedCount}/{dl.totalAssigned}
                        </div>
                      </div>
                      <span className={`td-dl-urgency ${dl.urgency}`}>
                        {dl.urgency === "soon" ? "即将截止" : "进行中"}
                      </span>
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ===== WEEKLY CHART ===== */}
      <div className="td-card td-chart-card">
        <div className="td-card-header">
          <span className="td-card-title">
            <BarChartIcon />
            本周提交趋势
          </span>
          <Link href="/teacher/grading" className="td-card-action">详细数据</Link>
        </div>
        <div className="td-card-body">
          {dashLoading ? (
            <div className="td-loading">加载中...</div>
          ) : (
            <>
              <div className="td-bar-chart">
                {(dashboard?.weeklyChart ?? []).map((item, i) => {
                  const height = Math.max(
                    (item.count / maxChartCount) * 80,
                    4
                  );
                  return (
                    <div key={i} className="td-bar-col">
                      <div
                        className={`td-bar ${item.isToday ? "green" : item.count > 0 ? "green" : "light"}`}
                        style={{ height: `${height}px` }}
                      >
                        {item.count > 0 && (
                          <span className="td-bar-value">{item.count}</span>
                        )}
                      </div>
                      <span className="td-bar-label">{item.label}</span>
                    </div>
                  );
                })}
              </div>
              <div className="td-chart-legend">
                <div className="td-chart-legend-item">
                  <div
                    className="td-chart-legend-dot"
                    style={{ background: "var(--primary)" }}
                  />
                  已提交
                </div>
                <div className="td-chart-legend-item">
                  <div
                    className="td-chart-legend-dot"
                    style={{ background: "var(--border-default)" }}
                  />
                  无数据
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ===== QUICK ACTIONS ===== */}
      <div className="td-section-title">快捷操作</div>
      <div className="td-quick-grid">
        <Link href="/teacher/task/manage" className="td-quick-card">
          <div className="td-quick-icon green">
            <svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
          </div>
          <div className="td-quick-name">创建任务</div>
          <div className="td-quick-desc">新建作业或测验</div>
        </Link>
        <Link href="/teacher/class" className="td-quick-card">
          <div className="td-quick-icon blue">
            <svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
          </div>
          <div className="td-quick-name">班级管理</div>
          <div className="td-quick-desc">管理班级和学生</div>
        </Link>
        <Link href="/teacher/task/manage" className="td-quick-card">
          <div className="td-quick-icon purple">
            <svg viewBox="0 0 24 24"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" /><polyline points="14 2 14 8 20 8" /></svg>
          </div>
          <div className="td-quick-name">任务管理</div>
          <div className="td-quick-desc">查看和编辑任务</div>
        </Link>
        <Link href="/teacher/course-library" className="td-quick-card">
          <div className="td-quick-icon amber">
            <svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="14" rx="2" ry="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" /></svg>
          </div>
          <div className="td-quick-name">课程库</div>
          <div className="td-quick-desc">管理课程和内容</div>
        </Link>
      </div>
    </div>
  );
}
