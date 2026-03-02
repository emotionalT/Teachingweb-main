"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

interface GradeItem {
  taskId: string;
  taskTitle: string;
  subject: string;
  score: number;
  maxScore: number;
  gradeLevel: string;
  feedback: string;
  improvementDirection: string;
  gradedAt: string;
  dimensionScores: Array<{ name: string; score: number; maxScore: number }>;
  wrongAnswerCount: number;
}

interface TrendItem {
  date: string;
  avgScore: number;
  count: number;
}

// 预定义所有学科（语数英、物化生、政史地）
const ALL_SUBJECTS = ["语文", "数学", "英语", "物理", "化学", "生物", "政治", "历史", "地理"];

// 解析日期字符串，避免时区问题
function parseDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day);
}

interface Child {
  id: string;
  name: string;
  email: string;
  className?: string;
}

interface SubjectStats {
  subject: string;
  totalScore: number;
  totalMaxScore: number;
  count: number;
  averagePercent: number;
}

export default function ChildGradesPage() {
  const params = useParams();
  const childId = params.childId as string;

  const [child, setChild] = useState<Child | null>(null);
  const [grades, setGrades] = useState<GradeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSubject, setSelectedSubject] = useState<string>("all");
  const [trendSubject, setTrendSubject] = useState<string>("all");

  useEffect(() => {
    fetchData();
  }, [childId]);

  const fetchData = async () => {
    try {
      // 获取孩子信息
      const childrenRes = await fetch("/api/parent/children");
      const childrenData = await childrenRes.json();
      if (childrenData.ok) {
        const foundChild = childrenData.children.find((c: Child) => c.id === childId);
        if (foundChild) {
          setChild(foundChild);
        }
      }

      // 获取成绩列表
      const gradesRes = await fetch(`/api/parent/children/${childId}/grades`);
      const gradesData = await gradesRes.json();
      if (gradesData.ok) {
        setGrades(gradesData.grades);
      }
    } catch (error) {
      console.error("Failed to fetch data:", error);
    } finally {
      setLoading(false);
    }
  };

  // 计算各科目统计
  const subjectStats: SubjectStats[] = Object.values(
    grades.reduce((acc: { [key: string]: SubjectStats }, grade) => {
      const subject = grade.subject || "其他";
      if (!acc[subject]) {
        acc[subject] = {
          subject,
          totalScore: 0,
          totalMaxScore: 0,
          count: 0,
          averagePercent: 0,
        };
      }
      acc[subject].totalScore += grade.score;
      acc[subject].totalMaxScore += grade.maxScore;
      acc[subject].count += 1;
      acc[subject].averagePercent = Math.round(
        (acc[subject].totalScore / acc[subject].totalMaxScore) * 100
      );
      return acc;
    }, {})
  );

  // 获取所有科目
  const subjects = Array.from(new Set(grades.map((g) => g.subject || "其他")));

  // 筛选成绩
  const filteredGrades =
    selectedSubject === "all"
      ? grades
      : grades.filter((g) => (g.subject || "其他") === selectedSubject);

  // 计算成绩趋势（按周）
  const calculateTrend = (gradeList: GradeItem[]): TrendItem[] => {
    if (gradeList.length === 0) return [];

    // 按日期分组
    const dateMap = new Map<string, { totalPercent: number; count: number }>();
    gradeList.forEach((g) => {
      if (!g.gradedAt) return;
      const date = new Date(g.gradedAt);
      // 获取周一日期
      const day = date.getDay();
      const diff = date.getDate() - day + (day === 0 ? -6 : 1);
      const monday = new Date(date);
      monday.setDate(diff);
      const key = monday.toISOString().split("T")[0];

      const percent = (g.score / g.maxScore) * 100;
      if (!dateMap.has(key)) {
        dateMap.set(key, { totalPercent: 0, count: 0 });
      }
      const entry = dateMap.get(key)!;
      entry.totalPercent += percent;
      entry.count += 1;
    });

    // 转换为数组并排序
    return Array.from(dateMap.entries())
      .map(([date, data]) => ({
        date,
        avgScore: Math.round(data.totalPercent / data.count),
        count: data.count,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  };

  // 根据选择的学科计算趋势
  const trendGrades = trendSubject === "all"
    ? grades
    : grades.filter((g) => (g.subject || "其他") === trendSubject);
  const gradeTrend = calculateTrend(trendGrades);

  // 计算总体统计
  const totalScore = grades.reduce((sum, g) => sum + g.score, 0);
  const totalMaxScore = grades.reduce((sum, g) => sum + g.maxScore, 0);
  const overallPercent = totalMaxScore > 0 ? Math.round((totalScore / totalMaxScore) * 100) : 0;

  // 获取成绩等级颜色
  const getGradeColor = (percent: number) => {
    if (percent >= 90) return "#16a34a";
    if (percent >= 80) return "#22c55e";
    if (percent >= 70) return "#f59e0b";
    if (percent >= 60) return "#f97316";
    return "#ef4444";
  };

  // 获取等级标签颜色
  const getGradeLevelColor = (level: string) => {
    switch (level) {
      case "A": return "#16a34a";
      case "B": return "#22c55e";
      case "C": return "#f59e0b";
      case "D": return "#f97316";
      default: return "#ef4444";
    }
  };

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: 48 }}>
        <div style={{ color: "var(--muted)", fontSize: 14, fontWeight: 700 }}>加载中...</div>
      </div>
    );
  }

  return (
    <div>
      {/* 面包屑导航 */}
      <div style={{ marginBottom: 16 }}>
        <Link
          href="/parent/dashboard"
          style={{
            color: "var(--primary)",
            textDecoration: "none",
            fontSize: 14,
            fontWeight: 700,
          }}
        >
          {"<-"} 返回仪表盘
        </Link>
      </div>

      {/* 页面标题 */}
      <div className="pageHeader">
        <div>
          <h1 className="pageTitle">{child?.name || "孩子"}的成绩</h1>
          <p className="pageSubtitle">
            {child?.className && <span>{child.className} - </span>}
            查看学习成绩统计
          </p>
        </div>
        <Link
          href={`/parent/child/${childId}/tasks`}
          style={{
            padding: "10px 20px",
            background: "var(--primary)",
            color: "#ffffff",
            borderRadius: 12,
            fontWeight: 900,
            fontSize: 14,
            textDecoration: "none",
          }}
        >
          查看任务
        </Link>
      </div>

      {/* 总体统计卡片 */}
      <div
        style={{
          background: "linear-gradient(135deg, var(--primary) 0%, #8b5cf6 100%)",
          borderRadius: 16,
          padding: 24,
          marginBottom: 24,
          color: "#ffffff",
        }}
      >
        <div style={{ fontSize: 14, fontWeight: 700, opacity: 0.9, marginBottom: 8 }}>
          总体成绩
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 16 }}>
          <span style={{ fontSize: 48, fontWeight: 950, lineHeight: 1 }}>{overallPercent}%</span>
          <span style={{ fontSize: 16, fontWeight: 700, opacity: 0.8 }}>
            ({totalScore} / {totalMaxScore} 分)
          </span>
        </div>
        <div style={{ fontSize: 13, fontWeight: 600, opacity: 0.85 }}>
          共完成 {grades.length} 项任务
        </div>
      </div>

      {/* 各科目统计 */}
      {subjectStats.length > 0 && (
        <div className="grid3" style={{ marginBottom: 24 }}>
          {subjectStats.map((stat) => (
            <div
              key={stat.subject}
              style={{
                background: "#ffffff",
                border: "1px solid rgba(15, 23, 42, 0.10)",
                borderRadius: 14,
                padding: 16,
                cursor: "pointer",
                transition: "all 0.15s ease",
                borderLeft: `4px solid ${getGradeColor(stat.averagePercent)}`,
              }}
              onClick={() => setSelectedSubject(stat.subject === selectedSubject ? "all" : stat.subject)}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span style={{ fontSize: 14, fontWeight: 900, color: "var(--navy-900)" }}>
                  {stat.subject}
                </span>
                <span
                  style={{
                    padding: "2px 8px",
                    background: selectedSubject === stat.subject ? "var(--primary)" : "rgba(124, 58, 237, 0.08)",
                    color: selectedSubject === stat.subject ? "#ffffff" : "var(--primary)",
                    borderRadius: 6,
                    fontSize: 11,
                    fontWeight: 800,
                  }}
                >
                  {stat.count} 项
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ fontSize: 28, fontWeight: 950, color: getGradeColor(stat.averagePercent) }}>
                  {stat.averagePercent}%
                </span>
                <span style={{ fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
                  平均
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 成绩趋势折线图 */}
      <div className="card" style={{ marginBottom: 24, padding: 20 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 4, height: 18, background: "var(--primary)", borderRadius: 2 }} />
            <h3 style={{ fontSize: 16, fontWeight: 900, color: "var(--navy-900)", margin: 0 }}>
              各科成绩趋势
            </h3>
          </div>
        </div>

        {/* 学科选择按钮 */}
        <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
          <button
            onClick={() => setTrendSubject("all")}
            style={{
              padding: "6px 14px",
              borderRadius: 8,
              border: trendSubject === "all" ? "none" : "1px solid var(--border)",
              background: trendSubject === "all" ? "var(--primary)" : "white",
              color: trendSubject === "all" ? "white" : "var(--muted)",
              fontSize: 12,
              fontWeight: 800,
              cursor: "pointer",
              transition: "all 0.15s ease",
            }}
          >
            全部
          </button>
          {ALL_SUBJECTS.map((subject) => (
            <button
              key={subject}
              onClick={() => setTrendSubject(subject)}
              style={{
                padding: "6px 14px",
                borderRadius: 8,
                border: trendSubject === subject ? "none" : "1px solid var(--border)",
                background: trendSubject === subject ? "var(--primary)" : "white",
                color: trendSubject === subject ? "white" : "var(--muted)",
                fontSize: 12,
                fontWeight: 800,
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
            >
              {subject}
            </button>
          ))}
        </div>

        {/* 折线图 */}
        {gradeTrend.length > 0 ? (
          <div style={{ width: "100%", height: 180 }}>
            <ResponsiveContainer>
              <LineChart
                data={gradeTrend.map(item => ({
                  ...item,
                  label: (() => {
                    const d = parseDate(item.date);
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
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    boxShadow: "0 4px 12px rgba(15,23,42,0.10)",
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                  formatter={(value) => [`${value}%`, "平均分"]}
                  labelFormatter={(label) => `日期: ${label}`}
                />
                <Line
                  type="monotone"
                  dataKey="avgScore"
                  stroke="var(--primary)"
                  strokeWidth={2}
                  dot={{ fill: "var(--primary)", r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div style={{
            height: 120,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "var(--panel-2)",
            borderRadius: 8,
            color: "var(--muted)",
            fontSize: 14,
            fontWeight: 700,
          }}>
            暂无数据
          </div>
        )}
      </div>

      {/* 筛选标签 */}
      <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
        <button
          onClick={() => setSelectedSubject("all")}
          style={{
            padding: "8px 16px",
            borderRadius: 999,
            fontWeight: 900,
            fontSize: 13,
            border: "1px solid var(--border)",
            background: selectedSubject === "all" ? "var(--primary)" : "#ffffff",
            color: selectedSubject === "all" ? "#ffffff" : "#334155",
            cursor: "pointer",
            transition: "all 0.15s ease",
          }}
        >
          全部 ({grades.length})
        </button>
        {subjects.map((subject) => (
          <button
            key={subject}
            onClick={() => setSelectedSubject(subject)}
            style={{
              padding: "8px 16px",
              borderRadius: 999,
              fontWeight: 900,
              fontSize: 13,
              border: "1px solid var(--border)",
              background: selectedSubject === subject ? "var(--primary)" : "#ffffff",
              color: selectedSubject === subject ? "#ffffff" : "#334155",
              cursor: "pointer",
              transition: "all 0.15s ease",
            }}
          >
            {subject} ({grades.filter((g) => (g.subject || "其他") === subject).length})
          </button>
        ))}
      </div>

      {/* 成绩列表 */}
      <div className="card">
        {filteredGrades.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: 48,
              color: "var(--muted)",
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            暂无成绩记录
          </div>
        ) : (
          <div>
            {filteredGrades.map((grade, index) => {
              const percent = Math.round((grade.score / grade.maxScore) * 100);
              return (
                <div
                  key={grade.taskId}
                  style={{
                    padding: "16px 20px",
                    borderBottom: index < filteredGrades.length - 1 ? "1px solid var(--border)" : "none",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                        <span
                          style={{
                            fontWeight: 900,
                            fontSize: 15,
                            color: "var(--navy-900)",
                          }}
                        >
                          {grade.taskTitle}
                        </span>
                        <span
                          style={{
                            padding: "2px 8px",
                            borderRadius: 6,
                            background: "rgba(124, 58, 237, 0.08)",
                            color: "var(--primary)",
                            fontSize: 11,
                            fontWeight: 800,
                          }}
                        >
                          {grade.subject || "其他"}
                        </span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
                        <span>批改: {new Date(grade.gradedAt).toLocaleDateString("zh-CN")}</span>
                        <span
                          style={{
                            padding: "2px 6px",
                            borderRadius: 4,
                            background: getGradeLevelColor(grade.gradeLevel),
                            color: "#ffffff",
                            fontWeight: 800,
                          }}
                        >
                          {grade.gradeLevel}
                        </span>
                      </div>

                      {/* 反馈 */}
                      {grade.feedback && (
                        <div
                          style={{
                            marginTop: 12,
                            padding: 12,
                            background: "var(--panel-2)",
                            borderRadius: 10,
                            borderLeft: "3px solid var(--primary)",
                            fontSize: 13,
                            fontWeight: 600,
                            color: "#334155",
                            lineHeight: 1.6,
                          }}
                        >
                          {grade.feedback}
                        </div>
                      )}

                      {/* 改进方向 */}
                      {grade.improvementDirection && (
                        <div
                          style={{
                            marginTop: 8,
                            padding: 10,
                            background: "rgba(245, 158, 11, 0.08)",
                            borderRadius: 8,
                            fontSize: 12,
                            fontWeight: 600,
                            color: "#b45309",
                          }}
                        >
                          改进方向: {grade.improvementDirection}
                        </div>
                      )}

                      {/* 维度得分 */}
                      {grade.dimensionScores && grade.dimensionScores.length > 0 && (
                        <div style={{ marginTop: 12, display: "flex", flexWrap: "wrap", gap: 8 }}>
                          {grade.dimensionScores.map((dim, i) => (
                            <div
                              key={i}
                              style={{
                                padding: "6px 10px",
                                background: "#f8fafc",
                                border: "1px solid rgba(15,23,42,0.08)",
                                borderRadius: 8,
                                fontSize: 12,
                              }}
                            >
                              <span style={{ fontWeight: 700, color: "var(--navy-900)" }}>{dim.name}</span>
                              <span style={{ color: "var(--muted)", marginLeft: 6 }}>
                                {dim.score}/{dim.maxScore}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* 错题数 */}
                      {grade.wrongAnswerCount > 0 && (
                        <div
                          style={{
                            marginTop: 8,
                            fontSize: 12,
                            fontWeight: 600,
                            color: "#ef4444",
                          }}
                        >
                          错题: {grade.wrongAnswerCount} 道
                        </div>
                      )}
                    </div>

                    {/* 分数 */}
                    <div style={{ textAlign: "right" }}>
                      <div
                        style={{
                          fontSize: 24,
                          fontWeight: 950,
                          color: getGradeColor(percent),
                          lineHeight: 1,
                          marginBottom: 4,
                        }}
                      >
                        {grade.score}
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)" }}>
                        / {grade.maxScore} ({percent}%)
                      </div>
                    </div>
                  </div>

                  {/* 进度条 */}
                  <div
                    style={{
                      marginTop: 12,
                      height: 6,
                      background: "rgba(15, 23, 42, 0.08)",
                      borderRadius: 3,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        width: `${percent}%`,
                        background: getGradeColor(percent),
                        borderRadius: 3,
                        transition: "width 0.3s ease",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
