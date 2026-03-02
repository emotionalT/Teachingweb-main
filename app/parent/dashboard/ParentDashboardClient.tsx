"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

interface Child {
  id: string;
  name: string;
  email: string;
  className?: string;
}

interface GradeTrendItem {
  week: string;
  avgScore: number;
  count: number;
}

interface SubjectStatItem {
  subject: string;
  avgScore: number;
  count: number;
}

interface ChildStats {
  completedTasks: number;
  totalTasks: number;
  averageScore: number;
  recentGrades: Array<{
    taskTitle: string;
    score: number;
    maxScore: number;
    gradedAt: string;
  }>;
  aiUsedToday: boolean;
  lastAiUsedAt: string | null;
  gradeTrend?: GradeTrendItem[];
  subjectStats?: SubjectStatItem[];
  subjectTrends?: { [subject: string]: GradeTrendItem[] };
}

const ALL_SUBJECTS = ["语文", "数学", "英语", "物理", "化学", "生物", "政治", "历史", "地理"];

function parseDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function getScoreColor(score: number): string {
  if (score >= 90) return "#16a34a";
  if (score >= 80) return "#22c55e";
  if (score >= 70) return "#f59e0b";
  if (score >= 60) return "#f97316";
  return "#ef4444";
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

const BotIcon = () => (
  <svg viewBox="0 0 24 24">
    <rect x="3" y="11" width="18" height="10" rx="2" />
    <circle cx="12" cy="5" r="2" />
    <line x1="12" y1="7" x2="12" y2="11" />
    <line x1="8" y1="16" x2="8" y2="16" />
    <line x1="16" y1="16" x2="16" y2="16" />
  </svg>
);

export default function ParentDashboardClient() {
  const [children, setChildren] = useState<Child[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const [childStats, setChildStats] = useState<ChildStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(false);
  const [trendSubject, setTrendSubject] = useState<string>("all");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    fetchChildren();
  }, []);

  useEffect(() => {
    if (selectedChildId) {
      fetchChildStats(selectedChildId);
    }
  }, [selectedChildId]);

  const fetchChildren = async () => {
    try {
      const res = await fetch("/api/parent/children");
      const data = await res.json();
      if (data.ok && data.children.length > 0) {
        setChildren(data.children);
        setSelectedChildId(data.children[0].id);
      }
    } catch (error) {
      console.error("Failed to fetch children:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchChildStats = async (childId: string) => {
    setStatsLoading(true);
    setChildStats(null);
    try {
      const res = await fetch(`/api/parent/children/${childId}/stats`);
      const data = await res.json();
      if (data.ok) {
        setChildStats(data.stats);
      } else {
        console.error("Stats API returned error:", data.error);
      }
    } catch (error) {
      console.error("Failed to fetch child stats:", error);
    } finally {
      setStatsLoading(false);
    }
  };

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

  if (loading) {
    return <div className="dash-loading">加载中...</div>;
  }

  if (children.length === 0) {
    return (
      <div className="dash-card dash-empty-card">
        <div className="dash-empty-icon">?</div>
        <div className="dash-empty-title">暂无关联的学习账号</div>
        <div className="dash-empty-hint">您还没有关联孩子的学习账号，请先关联以查看学习情况</div>
        <Link href="/parent/link-child" className="dash-empty-btn">
          关联学习账号
        </Link>
      </div>
    );
  }

  const selectedChild = children.find((c) => c.id === selectedChildId);

  return (
    <div>
      {/* ===== GREETING ===== */}
      <div className="dash-greeting">
        <div className="dash-greeting-row">
          <div>
            <h1>
              <span className="waveHand">👋</span> {greeting}，家长
            </h1>
            <p>查看孩子的学习进度和成绩</p>
          </div>
          <div className="dash-date-badge">
            <CalendarIcon />
            {dateStr}
          </div>
        </div>
      </div>

      {/* ===== CHILD SELECTOR ===== */}
      {children.length > 1 && (
        <div className="dash-child-selector">
          {children.map((child) => (
            <button
              key={child.id}
              type="button"
              className={`dash-child-btn${selectedChildId === child.id ? " active" : ""}`}
              onClick={() => setSelectedChildId(child.id)}
            >
              {child.name}
            </button>
          ))}
        </div>
      )}

      {/* ===== CHILD INFO CARD ===== */}
      {selectedChild && (
        <div className="dash-child-info">
          <div className="dash-child-info-row">
            <div>
              <div className="dash-child-name">{selectedChild.name}</div>
              {selectedChild.className && (
                <span className="dash-child-class">{selectedChild.className}</span>
              )}
            </div>
            <Link href={`/parent/child/${selectedChildId}/tasks`} className="dash-child-action">
              查看任务
            </Link>
          </div>
        </div>
      )}

      {/* ===== STAT CARDS ===== */}
      {statsLoading && <div className="dash-stats-loading">加载统计数据中...</div>}
      {!statsLoading && !childStats && !loading && selectedChild && (
        <div className="dash-no-data">暂无统计数据</div>
      )}
      {!statsLoading && childStats && (
        <>
          <div className="dash-stat-grid">
            <div className="dash-stat-card ds-purple">
              <div className="dash-stat-header">
                <span className="dash-stat-label">完成任务</span>
                <div className="dash-stat-icon ds-purple">
                  <CheckIcon />
                </div>
              </div>
              <div className="dash-stat-value">
                {childStats.completedTasks}
                <span style={{ fontSize: 16, fontWeight: 800, color: "var(--text-muted)", letterSpacing: 0 }}>
                  {" "}/ {childStats.totalTasks}
                </span>
              </div>
              <div className="dash-stat-desc">已完成任务数</div>
            </div>

            <div className="dash-stat-card ds-green">
              <div className="dash-stat-header">
                <span className="dash-stat-label">平均分</span>
                <div className="dash-stat-icon ds-green">
                  <StarIcon />
                </div>
              </div>
              <div className="dash-stat-value">
                {childStats.averageScore > 0 ? `${childStats.averageScore.toFixed(0)}%` : "-"}
              </div>
              <div className="dash-stat-desc">所有任务平均得分</div>
            </div>

            <div className="dash-stat-card ds-amber">
              <div className="dash-stat-header">
                <span className="dash-stat-label">AI 助手</span>
                <div className="dash-stat-icon ds-amber">
                  <BotIcon />
                </div>
              </div>
              <div className="dash-stat-value" style={{ fontSize: childStats.aiUsedToday ? 22 : 22 }}>
                {childStats.aiUsedToday ? "今日已使用" : "今日未使用"}
              </div>
              <div className="dash-stat-desc">
                {childStats.lastAiUsedAt
                  ? `上次使用: ${new Date(childStats.lastAiUsedAt).toLocaleDateString("zh-CN")}`
                  : "尚未使用过"}
              </div>
            </div>
          </div>

          {/* ===== GRADE TREND (full width) ===== */}
          <div className="dash-content-grid">
            <div className="dash-card dash-full dash-trend-card">
              <div className="dash-card-header">
                <span className="dash-card-title">
                  <span className="dash-card-title-icon">📈</span>
                  各科成绩趋势
                </span>
                <div className="dash-trend-filters">
                  <button
                    type="button"
                    className={`dash-filter-btn${trendSubject === "all" ? " active" : ""}`}
                    onClick={() => setTrendSubject("all")}
                  >
                    全部
                  </button>
                  {ALL_SUBJECTS.map((subject) => (
                    <button
                      key={subject}
                      type="button"
                      className={`dash-filter-btn${trendSubject === subject ? " active" : ""}`}
                      onClick={() => setTrendSubject(subject)}
                    >
                      {subject}
                    </button>
                  ))}
                </div>
              </div>

              {(() => {
                const trendData = trendSubject === "all"
                  ? childStats.gradeTrend || []
                  : childStats.subjectTrends?.[trendSubject] || [];

                if (trendData.length > 0) {
                  return (
                    <div style={{ width: "100%", height: 180 }}>
                      <ResponsiveContainer>
                        <LineChart
                          data={trendData.map(item => ({
                            ...item,
                            label: (() => {
                              const d = parseDate(item.week);
                              return `${d.getMonth() + 1}/${d.getDate()}`;
                            })(),
                          }))}
                          margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,23,42,0.08)" />
                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 11, fontWeight: 600, fill: "#64748b" }}
                            axisLine={{ stroke: "rgba(15,23,42,0.10)" }}
                            tickLine={false}
                          />
                          <YAxis
                            domain={[0, 100]}
                            tick={{ fontSize: 11, fontWeight: 600, fill: "#64748b" }}
                            axisLine={{ stroke: "rgba(15,23,42,0.10)" }}
                            tickLine={false}
                            tickFormatter={(v) => `${v}%`}
                          />
                          <Tooltip
                            contentStyle={{
                              background: "white",
                              border: "1px solid var(--border-default)",
                              borderRadius: 8,
                              boxShadow: "0 4px 12px rgba(15,23,42,0.10)",
                              fontSize: 12,
                              fontWeight: 700,
                            }}
                            formatter={(value) => [`${value}%`, "得分率"]}
                            labelFormatter={(label) => `日期: ${label}`}
                          />
                          <Line
                            type="monotone"
                            dataKey="avgScore"
                            stroke="var(--color-role)"
                            strokeWidth={2}
                            dot={{ fill: "var(--color-role)", r: 4 }}
                            activeDot={{ r: 6 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  );
                }

                return <div className="dash-chart-empty">暂无数据</div>;
              })()}
            </div>
          </div>

          {/* ===== SUBJECT STATS + RECENT GRADES ===== */}
          {(childStats.subjectStats && childStats.subjectStats.length > 0) ||
           childStats.recentGrades.length > 0 ? (
            <div className="dash-content-grid">
              {childStats.subjectStats && childStats.subjectStats.length > 0 && (
                <div className="dash-card" style={{ animationDelay: "0.5s" }}>
                  <div className="dash-card-header">
                    <span className="dash-card-title">
                      <span className="dash-card-title-icon">📊</span>
                      各科成绩
                    </span>
                  </div>
                  <div className="dash-subject-grid">
                    {childStats.subjectStats.map((stat) => (
                      <div
                        key={stat.subject}
                        className="dash-subject-item"
                        style={{ borderLeft: `4px solid ${getScoreColor(stat.avgScore)}` }}
                      >
                        <div className="dash-subject-name">{stat.subject}</div>
                        <div className="dash-subject-score" style={{ color: getScoreColor(stat.avgScore) }}>
                          {stat.avgScore}%
                        </div>
                        <div className="dash-subject-count">{stat.count} 次</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {childStats.recentGrades.length > 0 && (
                <div className="dash-card" style={{ animationDelay: "0.55s" }}>
                  <div className="dash-card-header">
                    <span className="dash-card-title">
                      <span className="dash-card-title-icon">📝</span>
                      最近成绩
                    </span>
                    <Link href={`/parent/child/${selectedChildId}/grades`} className="dash-card-link">
                      查看全部 →
                    </Link>
                  </div>
                  <div className="dash-grades-list">
                    {childStats.recentGrades.map((grade, idx) => (
                      <div key={idx} className="dash-grade-item">
                        <div>
                          <div className="dash-grade-name">{grade.taskTitle}</div>
                          <div className="dash-grade-date">
                            {new Date(grade.gradedAt).toLocaleDateString("zh-CN")}
                          </div>
                        </div>
                        <div>
                          <div className="dash-grade-score">
                            {grade.score} / {grade.maxScore}
                          </div>
                          <div className="dash-grade-pct">
                            {((grade.score / grade.maxScore) * 100).toFixed(0)}%
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="dash-no-data">暂无成绩记录</div>
          )}
        </>
      )}

      {/* ===== QUICK ACTIONS ===== */}
      <div className="dash-card dash-quick-card">
        <div className="dash-card-header">
          <span className="dash-card-title">
            <span className="dash-card-title-icon">⚡</span>
            快捷入口
          </span>
        </div>
        <div className="dash-quick-grid">
          <Link href="/parent/link-child" className="dash-quick-item">
            <div className="dash-quick-name">关联学习账号</div>
            <div className="dash-quick-desc">关联更多学习账号</div>
          </Link>
          <Link href="/parent/settings" className="dash-quick-item">
            <div className="dash-quick-name">设置</div>
            <div className="dash-quick-desc">管理账户和通知设置</div>
          </Link>
        </div>
      </div>
    </div>
  );
}
