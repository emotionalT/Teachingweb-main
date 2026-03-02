"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

interface ClassInfo {
  id: string;
  name: string;
  studentCount: number;
}

interface Stats {
  totalStudents: number;
  totalTasks: number;
  totalSubmissions: number;
  alertCount: number;
}

interface TaskSummary {
  id: string;
  title: string;
  subject: string;
  dueDate: string | null;
  maxScore: number;
  totalStudents: number;
  submittedCount: number;
  notSubmittedCount: number;
  gradedCount: number;
  averageScore: number | null;
}

interface StudentWithTasks {
  id: string;
  name: string;
  email: string;
  totalTasks: number;
  submittedTasks: number;
  gradedTasks: number;
  pendingTasks: number;
}

interface GradeTrendData {
  week: string;
  avgScore: number;
  count: number;
}

interface GradeTrendBySubject {
  subject: string;
  data: GradeTrendData[];
}

function parseDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day);
}

const ALL_SUBJECTS = ["语文", "数学", "英语", "物理", "化学", "生物", "政治", "历史", "地理"];

/* ===== SVG Icons ===== */

const CalendarIcon = () => (
  <svg viewBox="0 0 24 24" strokeLinecap="round">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

const UsersIcon = () => (
  <svg viewBox="0 0 24 24">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

const ClipboardIcon = () => (
  <svg viewBox="0 0 24 24">
    <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
    <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 24 24">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

const AlertIcon = () => (
  <svg viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <line x1="12" y1="16" x2="12.01" y2="16" />
  </svg>
);

export default function InClassTeacherDashboardClient() {
  const [classInfo, setClassInfo] = useState<ClassInfo | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [tasksSummary, setTasksSummary] = useState<TaskSummary[]>([]);
  const [studentsWithTasks, setStudentsWithTasks] = useState<StudentWithTasks[]>([]);
  const [gradeTrendBySubject, setGradeTrendBySubject] = useState<GradeTrendBySubject[]>([]);
  const [loading, setLoading] = useState(true);
  const [needsClass, setNeedsClass] = useState(false);
  const [activeTab, setActiveTab] = useState<"tasks" | "students">("tasks");
  const [selectedSubject, setSelectedSubject] = useState<string>("all");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    try {
      const res = await fetch("/api/in-class-teacher/dashboard");
      const data = await res.json();

      if (data.ok) {
        setClassInfo(data.classInfo);
        setStats(data.stats);
        setTasksSummary(data.tasksSummary || []);
        setStudentsWithTasks(data.studentsWithTasks || []);
        setGradeTrendBySubject(data.gradeTrendBySubject || []);
      } else if (data.needsClass) {
        setNeedsClass(true);
      }
    } catch (error) {
      console.error("Failed to fetch dashboard:", error);
    } finally {
      setLoading(false);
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

  if (needsClass) {
    return (
      <div className="dash-card dash-empty-card">
        <div className="dash-empty-icon">?</div>
        <div className="dash-empty-title">请先加入班级</div>
        <div className="dash-empty-hint">您需要加入一个班级才能访问仪表盘</div>
        <Link href="/in-class-teacher/join-class" className="dash-empty-btn">
          加入班级
        </Link>
      </div>
    );
  }

  const today = new Date().toISOString().split("T")[0];
  const todayTasks = tasksSummary.filter(t => t.dueDate?.startsWith(today));

  return (
    <div>
      {/* ===== GREETING ===== */}
      <div className="dash-greeting">
        <div className="dash-greeting-row">
          <div>
            <h1>
              <span className="waveHand">👋</span> {greeting}，老师
            </h1>
            <p>实时查看学生任务完成情况</p>
          </div>
          <div className="dash-date-badge">
            <CalendarIcon />
            {dateStr}
          </div>
        </div>
      </div>

      {/* ===== CLASS INFO CARD ===== */}
      {classInfo && (
        <div className="dash-class-info">
          <div className="dash-class-info-row">
            <div className="dash-class-info-left">
              <div className="dash-class-avatar">
                {classInfo.name.charAt(0)}
              </div>
              <div>
                <div className="dash-class-name">{classInfo.name}</div>
                <div className="dash-class-meta">
                  {classInfo.studentCount} 名学生 · {stats?.totalTasks || 0} 个任务
                </div>
              </div>
            </div>
            {stats?.alertCount && stats.alertCount > 0 ? (
              <Link href="/in-class-teacher/alerts" className="dash-alert-badge">
                {stats.alertCount} 个警报
              </Link>
            ) : null}
          </div>
        </div>
      )}

      {/* ===== STAT CARDS ===== */}
      {stats && (
        <div className="dash-stat-grid">
          <Link href="/in-class-teacher/students" className="dash-stat-card ds-role">
            <div className="dash-stat-header">
              <span className="dash-stat-label">学生总数</span>
              <div className="dash-stat-icon ds-role">
                <UsersIcon />
              </div>
            </div>
            <div className="dash-stat-value">{stats.totalStudents}</div>
            <div className="dash-stat-desc">班级学生</div>
          </Link>

          <Link href="/in-class-teacher/grade-analysis" className="dash-stat-card ds-blue">
            <div className="dash-stat-header">
              <span className="dash-stat-label">布置任务</span>
              <div className="dash-stat-icon ds-blue">
                <ClipboardIcon />
              </div>
            </div>
            <div className="dash-stat-value">{stats.totalTasks}</div>
            <div className="dash-stat-desc">所有任务</div>
          </Link>

          <Link href="/in-class-teacher/grade-analysis" className="dash-stat-card ds-green">
            <div className="dash-stat-header">
              <span className="dash-stat-label">总提交数</span>
              <div className="dash-stat-icon ds-green">
                <CheckIcon />
              </div>
            </div>
            <div className="dash-stat-value">{stats.totalSubmissions}</div>
            <div className="dash-stat-desc">学生提交</div>
          </Link>

          <Link href="/in-class-teacher/today-tasks" className="dash-stat-card ds-red">
            <div className="dash-stat-header">
              <span className="dash-stat-label">今日截止</span>
              <div className="dash-stat-icon ds-red">
                <AlertIcon />
              </div>
            </div>
            <div className="dash-stat-value">{todayTasks.length}</div>
            <div className="dash-stat-desc">{todayTasks.length > 0 ? "需要关注" : "暂无截止"}</div>
          </Link>
        </div>
      )}

      {/* ===== GRADE TREND (full width) ===== */}
      <div className="dash-content-grid">
        <div className="dash-card dash-full dash-trend-card">
          <div className="dash-card-header">
            <span className="dash-card-title">
              <span className="dash-card-title-icon">📈</span>
              班级成绩趋势
            </span>
            <Link href="/in-class-teacher/grade-analysis" className="dash-card-link">
              查看详细分析 →
            </Link>
          </div>

          {/* Subject filters */}
          <div className="dash-trend-filters" style={{ marginBottom: 16 }}>
            <button
              type="button"
              className={`dash-filter-btn${selectedSubject === "all" ? " active" : ""}`}
              onClick={() => setSelectedSubject("all")}
            >
              全部
            </button>
            {ALL_SUBJECTS.map((subject) => (
              <button
                key={subject}
                type="button"
                className={`dash-filter-btn${selectedSubject === subject ? " active" : ""}`}
                onClick={() => setSelectedSubject(subject)}
              >
                {subject}
              </button>
            ))}
          </div>

          {/* Chart */}
          {(() => {
            const filteredData = gradeTrendBySubject.filter(
              subjectData => selectedSubject === "all" || subjectData.subject === selectedSubject
            );

            const allWeeks = new Set<string>();
            filteredData.forEach(subjectData => {
              subjectData.data.forEach(d => allWeeks.add(d.week));
            });
            const sortedWeeks = Array.from(allWeeks).sort();

            const chartData = sortedWeeks.map(week => {
              const weekDate = parseDate(week);
              const entry: { [key: string]: string | number } = {
                week,
                label: `${weekDate.getMonth() + 1}/${weekDate.getDate()}`,
              };
              filteredData.forEach(subjectData => {
                const found = subjectData.data.find(d => d.week === week);
                entry[subjectData.subject] = found ? found.avgScore : 0;
              });
              return entry;
            });

            const colors = ["#92400e", "#116530", "#1e3a8a", "#B91C1C", "#6b21a8", "#0891b2"];

            if (chartData.length === 0) {
              return <div className="dash-chart-empty">暂无成绩数据</div>;
            }

            return (
              <>
                <div style={{ width: "100%", height: 200 }}>
                  <ResponsiveContainer>
                    <LineChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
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
                        formatter={(value, name) => [`${value}%`, name]}
                        labelFormatter={(label) => `日期: ${label}`}
                      />
                      {filteredData.map((subjectData, idx) => (
                        <Line
                          key={subjectData.subject}
                          type="monotone"
                          dataKey={subjectData.subject}
                          stroke={colors[idx % colors.length]}
                          strokeWidth={2}
                          dot={{ fill: colors[idx % colors.length], r: 4 }}
                          activeDot={{ r: 6 }}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                {/* Legend */}
                {gradeTrendBySubject.length > 0 && selectedSubject === "all" && (
                  <div className="dash-chart-legend">
                    {gradeTrendBySubject.map((subjectData, idx) => (
                      <div key={subjectData.subject} className="dash-legend-item">
                        <div
                          className="dash-legend-dot"
                          style={{ background: colors[idx % colors.length] }}
                        />
                        <span className="dash-legend-label">{subjectData.subject}</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            );
          })()}
        </div>
      </div>

      {/* ===== TABS ===== */}
      <div className="dash-tabs">
        <button
          type="button"
          className={`dash-tab-btn${activeTab === "tasks" ? " active" : ""}`}
          onClick={() => setActiveTab("tasks")}
        >
          任务进度
        </button>
        <button
          type="button"
          className={`dash-tab-btn${activeTab === "students" ? " active" : ""}`}
          onClick={() => setActiveTab("students")}
        >
          学生状态
        </button>
      </div>

      {/* ===== TASK PROGRESS LIST ===== */}
      {activeTab === "tasks" && (
        <div className="dash-card dash-progress-card">
          {tasksSummary.length === 0 ? (
            <div className="dash-no-data">暂无任务</div>
          ) : (
            tasksSummary.map((task) => {
              const isToday = task.dueDate?.startsWith(today);
              const isPast = task.dueDate && new Date(task.dueDate) < new Date();
              const submissionRate = task.totalStudents > 0
                ? Math.round((task.submittedCount / task.totalStudents) * 100)
                : 0;

              return (
                <div key={task.id} className="dash-progress-item">
                  <div className="dash-progress-top">
                    <div>
                      <div className="dash-progress-title">{task.title}</div>
                      <div className="dash-progress-badges">
                        <span className="dash-progress-subject">{task.subject}</span>
                        {task.dueDate && (
                          <span className={`dash-progress-due${isToday || isPast ? " urgent" : ""}`}>
                            {isToday ? "今日截止" : isPast ? "已逾期" : `截止: ${new Date(task.dueDate).toLocaleDateString("zh-CN")}`}
                          </span>
                        )}
                      </div>
                    </div>
                    {task.averageScore !== null && (
                      <div className="dash-progress-avg">
                        <div className="dash-progress-avg-label">平均分</div>
                        <div className="dash-progress-avg-value">{task.averageScore}</div>
                      </div>
                    )}
                  </div>

                  <div className="dash-progress-bar-wrap">
                    <div
                      className={`dash-progress-bar-fill ${submissionRate === 100 ? "complete" : "partial"}`}
                      style={{ width: `${submissionRate}%` }}
                    />
                  </div>

                  <div className="dash-progress-stats">
                    <span className="submitted">
                      已提交 {task.submittedCount}/{task.totalStudents}
                    </span>
                    {task.notSubmittedCount > 0 && (
                      <span className="missing">未提交 {task.notSubmittedCount}</span>
                    )}
                    {task.gradedCount > 0 && (
                      <span className="graded">已批改 {task.gradedCount}</span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ===== STUDENT STATUS LIST ===== */}
      {activeTab === "students" && (
        <div className="dash-card" style={{ animationDelay: "0.55s" }}>
          {studentsWithTasks.length === 0 ? (
            <div className="dash-no-data">暂无学生</div>
          ) : (
            studentsWithTasks.map((student) => {
              const completionRate = student.totalTasks > 0
                ? Math.round((student.submittedTasks / student.totalTasks) * 100)
                : 0;

              return (
                <Link
                  key={student.id}
                  href={`/in-class-teacher/students/${student.id}`}
                  className="dash-student-item"
                >
                  <div className="dash-student-left">
                    <div className="dash-student-avatar">
                      {(student.name ?? student.email ?? "?").charAt(0)}
                    </div>
                    <div>
                      <div className="dash-student-name">
                        {student.name || student.email}
                      </div>
                      <div className="dash-student-email">{student.email}</div>
                    </div>
                  </div>
                  <div className="dash-student-right">
                    {student.pendingTasks > 0 && (
                      <span className="dash-student-pending">
                        {student.pendingTasks} 未交
                      </span>
                    )}
                    <div className="dash-student-bar-wrap">
                      <div
                        className={`dash-student-bar-fill ${completionRate === 100 ? "complete" : "partial"}`}
                        style={{ width: `${completionRate}%` }}
                      />
                    </div>
                    <span className="dash-student-pct">{completionRate}%</span>
                    <span className="dash-student-arrow">→</span>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
