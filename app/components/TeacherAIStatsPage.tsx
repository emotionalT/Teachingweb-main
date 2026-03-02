"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { ROLE_COLORS } from "@/lib/colors";

type RoleVariant = "task_teacher" | "in_class_teacher";

type DailyStat = {
  studentId: string;
  date: string;
  usageCount: number;
  totalSeconds: number;
  chatSeconds: number;
  flashcardSeconds: number;
  gradingSeconds: number;
};

type StudentSummary = {
  studentId: string;
  studentName: string;
  totalUsageCount: number;
  totalSeconds: number;
  recentDays: number;
  averageSecondsPerDay: number;
  stats: DailyStat[];
};

type ClassStats = {
  classId: string;
  className: string;
  studentCount: number;
  students: StudentSummary[];
};

type OverviewResponse = {
  period?: {
    startDate: string;
    endDate: string;
  };
  message?: string;
  classStats: ClassStats[];
};

type StudentDetailResponse = {
  studentId: string;
  studentName: string;
  period: {
    startDate: string;
    endDate: string;
  };
  summary: {
    totalUsageCount: number;
    totalSeconds: number;
    recentDays: number;
    averageSecondsPerDay: number;
  };
  dailyStats: DailyStat[];
};

type Props = {
  variant: RoleVariant;
  classId?: string;
};

function todayInputValue() {
  return new Date().toISOString().slice(0, 10);
}

function daysAgoInputValue(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

function formatSeconds(seconds: number) {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  return `${(seconds / 3600).toFixed(1)}h`;
}

function formatDateLabel(date: string) {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return date;
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export default function TeacherAIStatsPage({ variant, classId }: Props) {
  const theme =
    variant === "task_teacher"
      ? ROLE_COLORS.TASK_TEACHER
      : ROLE_COLORS.IN_CLASS_TEACHER;
  const apiBase =
    variant === "task_teacher"
      ? "/api/teacher/student-ai-stats"
      : "/api/in-class-teacher/student-ai-stats";

  const [startDate, setStartDate] = useState(daysAgoInputValue(30));
  const [endDate, setEndDate] = useState(todayInputValue());

  const [loadingOverview, setLoadingOverview] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [classStats, setClassStats] = useState<ClassStats[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>(classId || "all");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [selectedStudentName, setSelectedStudentName] = useState<string>("");
  const [studentDetail, setStudentDetail] = useState<StudentDetailResponse | null>(null);
  const [studentListExpanded, setStudentListExpanded] = useState(true);

  useEffect(() => {
    if (classId) {
      setSelectedClassId(classId);
      return;
    }
    setSelectedClassId("all");
  }, [classId]);

  const fetchOverview = useCallback(async () => {
    setLoadingOverview(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        startDate,
        endDate,
      });

      const res = await fetch(`${apiBase}?${params.toString()}`, {
        cache: "no-store",
      });

      const data = (await res.json()) as OverviewResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "加载 AI 使用统计失败");
      }

      const nextClassStats = data.classStats || [];
      setClassStats(nextClassStats);
      if (classId) {
        const exists = nextClassStats.some((item) => item.classId === classId);
        if (!exists) setSelectedClassId("all");
      } else if (selectedClassId !== "all") {
        const exists = nextClassStats.some((item) => item.classId === selectedClassId);
        if (!exists) setSelectedClassId("all");
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : "加载失败";
      setError(message);
      setClassStats([]);
    } finally {
      setLoadingOverview(false);
    }
  }, [startDate, endDate, selectedClassId, classId, apiBase]);

  const fetchStudentDetail = useCallback(
    async (studentId: string, studentName: string) => {
      setLoadingDetail(true);
      setSelectedStudentId(studentId);
      setSelectedStudentName(studentName);

      try {
        const params = new URLSearchParams({
          studentId,
          startDate,
          endDate,
        });

        const res = await fetch(`${apiBase}?${params.toString()}`, {
          cache: "no-store",
        });
        const data = (await res.json()) as StudentDetailResponse & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || "加载学生 AI 明细失败");
        }

        setStudentDetail(data);
      } catch (e) {
        const message = e instanceof Error ? e.message : "加载学生明细失败";
        setError(message);
        setStudentDetail(null);
      } finally {
        setLoadingDetail(false);
      }
    },
    [startDate, endDate, apiBase]
  );

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  useEffect(() => {
    if (!selectedStudentId || !selectedStudentName) return;
    fetchStudentDetail(selectedStudentId, selectedStudentName);
  }, [selectedStudentId, selectedStudentName, fetchStudentDetail]);

  const visibleClassStats = useMemo(() => {
    if (selectedClassId === "all") return classStats;
    return classStats.filter((item) => item.classId === selectedClassId);
  }, [classStats, selectedClassId]);

  const allStudents = useMemo(() => {
    const rows: Array<StudentSummary & { classId: string; className: string }> = [];
    for (const cls of visibleClassStats) {
      for (const student of cls.students) {
        rows.push({
          ...student,
          classId: cls.classId,
          className: cls.className,
        });
      }
    }
    rows.sort((a, b) => b.totalSeconds - a.totalSeconds);
    return rows;
  }, [visibleClassStats]);

  const overviewCards = useMemo(() => {
    const all = allStudents;
    const totalStudents = all.length;
    const totalUsageCount = all.reduce((sum, item) => sum + item.totalUsageCount, 0);
    const totalSeconds = all.reduce((sum, item) => sum + item.totalSeconds, 0);
    const avgSecondsPerStudent =
      totalStudents > 0 ? Math.round(totalSeconds / totalStudents) : 0;

    return {
      totalStudents,
      totalUsageCount,
      totalSeconds,
      avgSecondsPerStudent,
    };
  }, [allStudents]);

  const classChartData = useMemo(() => {
    return visibleClassStats.map((item) => {
      const totalSeconds = item.students.reduce((sum, s) => sum + s.totalSeconds, 0);
      const totalUsageCount = item.students.reduce((sum, s) => sum + s.totalUsageCount, 0);
      return {
        className: item.className,
        totalSeconds,
        totalUsageCount,
      };
    });
  }, [visibleClassStats]);

  const detailChartData = useMemo(() => {
    if (!studentDetail) return [];
    return studentDetail.dailyStats.map((row) => ({
      date: formatDateLabel(row.date),
      totalSeconds: row.totalSeconds,
      usageCount: row.usageCount,
      chatSeconds: row.chatSeconds,
      flashcardSeconds: row.flashcardSeconds,
      gradingSeconds: row.gradingSeconds,
    }));
  }, [studentDetail]);

  return (
    <div>
      {/* 标题区域 */}
      <div className="cd-section-header">
        <div>
          <span className="cd-section-title">AI 使用统计</span>
          <div className="cd-section-desc">查看学生在 AI 对话和闪卡模块的使用情况，日期范围/分类可筛选</div>
        </div>
      </div>

      {/* 日期筛选器 */}
      <div className="cd-date-filter">
        <input
          type="date"
          className="cd-date-input"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />
        <span className="cd-date-sep">至</span>
        <input
          type="date"
          className="cd-date-input"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
        />
        <button
          className="cd-period-btn active"
          onClick={fetchOverview}
        >
          全部
        </button>
        <div className="cd-date-filter-right">
          <button
            className="cd-period-btn"
            onClick={() => {
              setStartDate(daysAgoInputValue(7));
              setEndDate(todayInputValue());
            }}
          >
            最近7天
          </button>
          <button
            className="cd-period-btn"
            onClick={() => {
              setStartDate(daysAgoInputValue(30));
              setEndDate(todayInputValue());
            }}
          >
            最近30天
          </button>
        </div>
      </div>

      {error && (
        <div className="sc-message error" style={{ marginBottom: 14 }}>
          {error}
        </div>
      )}

      {/* 统计卡片 4-grid */}
      <div className="cd-stats-grid">
        {[
          { label: "活跃人数", value: String(overviewCards.totalStudents) },
          { label: "AI 对话次数", value: String(overviewCards.totalUsageCount) },
          { label: "平均对话时长", value: formatSeconds(overviewCards.avgSecondsPerStudent) },
          { label: "大模型开销", value: formatSeconds(overviewCards.totalSeconds) },
        ].map((card) => (
          <div key={card.label} className="cd-stat-mini">
            <div className="cd-stat-mini-label">{card.label}</div>
            <div className="cd-stat-mini-num">{card.value}</div>
          </div>
        ))}
      </div>

      {/* 图表 + 排名 2-col */}
      <div className="cd-chart-grid">
        <div className="cd-card">
          <div className="cd-card-header">
            <span className="cd-card-title">科目汇总</span>
            {!classId && (
              <select
                className="cd-date-input"
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
              >
                <option value="all">全部班级</option>
                {classStats.map((item) => (
                  <option key={item.classId} value={item.classId}>
                    {item.className}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="cd-card-body">
            {loadingOverview ? (
              <div className="cd-ranking-empty">加载中...</div>
            ) : classChartData.length === 0 ? (
              <div className="cd-ranking-empty">暂无可展示的 AI 使用数据</div>
            ) : (
              <div style={{ width: "100%", height: 260 }}>
                <ResponsiveContainer>
                  <BarChart data={classChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="className" tick={{ fontSize: 11 }} />
                    <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar yAxisId="left" dataKey="totalSeconds" fill={theme.primary} name="总时长(秒)" radius={[4, 4, 0, 0]} barSize={18} />
                    <Bar yAxisId="right" dataKey="totalUsageCount" fill={theme.primaryLight} name="调用次数" radius={[4, 4, 0, 0]} barSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        <div className="cd-card">
          <div className="cd-card-header">
            <span className="cd-card-title">学生排名</span>
          </div>
          <div className="cd-card-body">
            {allStudents.length === 0 ? (
              <div className="cd-ranking-empty">从左侧切换日期区间查看排名变化</div>
            ) : (
              <div style={{ display: "grid", gap: 0 }}>
                {allStudents.slice(0, 5).map((item, index) => (
                  <div key={item.studentId} className="cd-sm-row">
                    <div className="cd-sm-avatar">
                      {item.studentName.charAt(0).toUpperCase()}
                    </div>
                    <div className="cd-sm-info">
                      <div className="cd-sm-name">#{index + 1} {item.studentName}</div>
                      <div className="cd-sm-detail">调用 {item.totalUsageCount} 次 · 日均 {formatSeconds(item.averageSecondsPerDay)}</div>
                    </div>
                    <div className="cd-sm-value">{formatSeconds(item.totalSeconds)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 学生列表 */}
      <div className="cd-student-mini">
        <div
          className="cd-card-header"
          onClick={() => setStudentListExpanded(!studentListExpanded)}
          style={{ cursor: "pointer", userSelect: "none" }}
        >
          <span className="cd-card-title">学生名单 ({allStudents.length})</span>
          <div
            className="cd-expand-toggle"
            style={{ transform: studentListExpanded ? "rotate(180deg)" : "rotate(0deg)" }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </div>
        </div>

        {studentListExpanded && (
          allStudents.length === 0 ? (
            <div className="cd-ranking-empty">暂无学生 AI 使用记录</div>
          ) : (
            allStudents.map((item, index) => {
              const selected = item.studentId === selectedStudentId;
              return (
                <div
                  key={item.studentId}
                  className={`cd-sm-row${selected ? " active" : ""}`}
                  onClick={() => fetchStudentDetail(item.studentId, item.studentName)}
                  style={{
                    cursor: "pointer",
                    background: selected ? "var(--primary-soft)" : undefined,
                    borderLeft: selected ? "3px solid var(--primary)" : undefined,
                  }}
                >
                  <div className="cd-sm-avatar">
                    {item.studentName.charAt(0).toUpperCase()}
                  </div>
                  <div className="cd-sm-info">
                    <div className="cd-sm-name">#{index + 1} {item.studentName}</div>
                    <div className="cd-sm-detail">{item.className} · 调用 {item.totalUsageCount} 次 · 日均 {formatSeconds(item.averageSecondsPerDay)}</div>
                  </div>
                  <div className="cd-sm-value">{formatSeconds(item.totalSeconds)}</div>
                </div>
              );
            })
          )
        )}
      </div>

      {/* 学生明细（选中后展示） */}
      {selectedStudentId && (
        <div className="cd-card" style={{ marginTop: 14 }}>
          <div className="cd-card-header">
            <span className="cd-card-title">学生明细</span>
          </div>
          <div className="cd-card-body">
            {loadingDetail ? (
              <div className="cd-ranking-empty">正在加载 {selectedStudentName} 的明细...</div>
            ) : !studentDetail ? (
              <div className="cd-ranking-empty">该学生暂无明细数据</div>
            ) : (
              <div>
                <div style={{ marginBottom: 12 }}>
                  <div className="cd-card-title" style={{ fontSize: 14 }}>
                    {studentDetail.studentName}
                  </div>
                  <div className="cd-section-desc" style={{ marginTop: 4 }}>
                    调用 {studentDetail.summary.totalUsageCount} 次 · 总时长 {formatSeconds(studentDetail.summary.totalSeconds)}
                  </div>
                </div>

                <div style={{ width: "100%", height: 220, marginBottom: 12 }}>
                  <ResponsiveContainer>
                    <LineChart data={detailChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                      <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Line yAxisId="left" type="monotone" dataKey="totalSeconds" name="总时长(秒)" stroke={theme.primary} strokeWidth={2} dot={false} />
                      <Line yAxisId="right" type="monotone" dataKey="usageCount" name="调用次数" stroke={theme.primaryLight} strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                <div style={{ width: "100%", height: 220 }}>
                  <ResponsiveContainer>
                    <BarChart data={detailChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="chatSeconds" stackId="usage" fill="#2563eb" name="聊天" radius={[2, 2, 0, 0]} barSize={18} />
                      <Bar dataKey="flashcardSeconds" stackId="usage" fill="#7c3aed" name="闪卡" barSize={18} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
