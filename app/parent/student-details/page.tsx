"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

// 预定义所有学科（语数英、物化生、政史地）
const ALL_SUBJECTS = ["语文", "数学", "英语", "物理", "化学", "生物", "政治", "历史", "地理"];

interface Child {
  id: string;
  name: string;
  email: string;
  className?: string;
}

interface GradeItem {
  taskId: string;
  taskTitle: string;
  subject: string;
  score: number;
  maxScore: number;
  gradedAt: string;
}

interface Task {
  id: string;
  title: string;
  subject: string;
  dueDate?: string;
  maxScore: number;
  status: "completed" | "in_progress";
  score?: number;
}

interface SubjectTrend {
  subject: string;
  grades: Array<{
    date: string;
    percent: number;
    taskTitle: string;
  }>;
  averagePercent: number;
}

export default function StudentDetailsPage() {
  const [children, setChildren] = useState<Child[]>([]);
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const [grades, setGrades] = useState<GradeItem[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"grades" | "tasks">("grades");
  const [selectedSubject, setSelectedSubject] = useState<string>("all");

  useEffect(() => {
    fetchChildren();
  }, []);

  useEffect(() => {
    if (selectedChildId) {
      fetchChildData(selectedChildId);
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

  const fetchChildData = async (childId: string) => {
    try {
      const [gradesRes, tasksRes] = await Promise.all([
        fetch(`/api/parent/children/${childId}/grades`),
        fetch(`/api/parent/children/${childId}/tasks`),
      ]);
      const gradesData = await gradesRes.json();
      const tasksData = await tasksRes.json();
      if (gradesData.ok) {
        setGrades(gradesData.grades);
      }
      if (tasksData.ok) {
        setTasks(tasksData.tasks);
      }
    } catch (error) {
      console.error("Failed to fetch child data:", error);
    }
  };

  // 计算每个学科的成绩趋势
  const calculateSubjectTrends = (): SubjectTrend[] => {
    const subjectMap: { [key: string]: GradeItem[] } = {};

    grades.forEach((grade) => {
      const subject = grade.subject || "其他";
      if (!subjectMap[subject]) {
        subjectMap[subject] = [];
      }
      subjectMap[subject].push(grade);
    });

    return Object.entries(subjectMap).map(([subject, subjectGrades]) => {
      // 按时间排序
      const sorted = [...subjectGrades].sort(
        (a, b) => new Date(a.gradedAt).getTime() - new Date(b.gradedAt).getTime()
      );

      const gradeData = sorted.map((g) => ({
        date: new Date(g.gradedAt).toLocaleDateString("zh-CN", { month: "short", day: "numeric" }),
        percent: Math.round((g.score / g.maxScore) * 100),
        taskTitle: g.taskTitle,
      }));

      const totalPercent = gradeData.reduce((sum, g) => sum + g.percent, 0);
      const averagePercent = gradeData.length > 0 ? Math.round(totalPercent / gradeData.length) : 0;

      return { subject, grades: gradeData, averagePercent };
    });
  };

  const subjectTrends = calculateSubjectTrends();

  const selectedChild = children.find((c) => c.id === selectedChildId);
  const completedTasks = tasks.filter((t) => t.status === "completed");
  const inProgressTasks = tasks.filter((t) => t.status === "in_progress");

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: 48 }}>
        <div style={{ color: "var(--muted)", fontSize: 14, fontWeight: 700 }}>加载中...</div>
      </div>
    );
  }

  if (children.length === 0) {
    return (
      <div className="card cardPadLg" style={{ textAlign: "center" }}>
        <div style={{ fontSize: 48, marginBottom: 16, opacity: 0.5 }}>?</div>
        <h2 style={{ fontSize: 18, fontWeight: 900, color: "var(--navy-900)", marginBottom: 8 }}>
          暂无关联的学习账号
        </h2>
        <p style={{ color: "var(--muted)", fontSize: 14, fontWeight: 600, marginBottom: 20 }}>
          请先关联孩子的学习账号
        </p>
        <Link
          href="/parent/link-child"
          style={{
            display: "inline-block",
            padding: "10px 20px",
            background: "var(--primary)",
            color: "#ffffff",
            borderRadius: 12,
            fontWeight: 900,
            fontSize: 14,
            textDecoration: "none",
          }}
        >
          关联学习账号
        </Link>
      </div>
    );
  }

  return (
    <div>
      {/* 页面标题 */}
      <div className="pageHeader">
        <div>
          <h1 className="pageTitle">学习详情</h1>
          <p className="pageSubtitle">查看孩子的成绩和任务详情</p>
        </div>
      </div>

      {/* 孩子选择器 */}
      {children.length > 1 && (
        <div style={{ marginBottom: 20 }}>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {children.map((child) => (
              <button
                key={child.id}
                onClick={() => setSelectedChildId(child.id)}
                style={{
                  padding: "8px 16px",
                  borderRadius: 999,
                  fontWeight: 900,
                  fontSize: 13,
                  border: "1px solid var(--border)",
                  background: selectedChildId === child.id ? "var(--primary)" : "#ffffff",
                  color: selectedChildId === child.id ? "#ffffff" : "#334155",
                  boxShadow:
                    selectedChildId === child.id ? "0 6px 16px rgba(124,58,237,0.45)" : "none",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                }}
              >
                {child.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 学生信息 */}
      {selectedChild && (
        <div
          style={{
            background: "linear-gradient(135deg, var(--primary) 0%, #8b5cf6 100%)",
            borderRadius: 16,
            padding: 20,
            marginBottom: 20,
            color: "#ffffff",
          }}
        >
          <div style={{ fontSize: 20, fontWeight: 950, marginBottom: 4 }}>{selectedChild.name}</div>
          {selectedChild.className && (
            <div style={{ fontSize: 14, fontWeight: 700, opacity: 0.85 }}>
              {selectedChild.className}
            </div>
          )}
        </div>
      )}

      {/* 标签切换 */}
      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        <button
          onClick={() => setActiveTab("grades")}
          style={{
            padding: "10px 20px",
            borderRadius: 999,
            fontWeight: 900,
            fontSize: 14,
            border: "1px solid var(--border)",
            background: activeTab === "grades" ? "var(--primary)" : "#ffffff",
            color: activeTab === "grades" ? "#ffffff" : "#334155",
            cursor: "pointer",
            transition: "all 0.15s ease",
          }}
        >
          成绩 ({grades.length})
        </button>
        <button
          onClick={() => setActiveTab("tasks")}
          style={{
            padding: "10px 20px",
            borderRadius: 999,
            fontWeight: 900,
            fontSize: 14,
            border: "1px solid var(--border)",
            background: activeTab === "tasks" ? "var(--primary)" : "#ffffff",
            color: activeTab === "tasks" ? "#ffffff" : "#334155",
            cursor: "pointer",
            transition: "all 0.15s ease",
          }}
        >
          任务 ({tasks.length})
        </button>
      </div>

      {/* 成绩标签 */}
      {activeTab === "grades" && (
        <div>
          {/* 学科成绩趋势图 */}
          <div className="card cardPadLg" style={{ marginBottom: 20 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
              <div style={{ width: 4, height: 18, background: "var(--primary)", borderRadius: 2 }} />
              <h3 style={{ fontSize: 16, fontWeight: 900, color: "var(--navy-900)" }}>
                各科成绩趋势
              </h3>
            </div>

            {/* 学科选择按钮 */}
            <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
              <button
                onClick={() => setSelectedSubject("all")}
                style={{
                  padding: "6px 14px",
                  borderRadius: 8,
                  border: selectedSubject === "all" ? "none" : "1px solid var(--border)",
                  background: selectedSubject === "all" ? "var(--primary)" : "white",
                  color: selectedSubject === "all" ? "white" : "var(--muted)",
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
                  onClick={() => setSelectedSubject(subject)}
                  style={{
                    padding: "6px 14px",
                    borderRadius: 8,
                    border: selectedSubject === subject ? "none" : "1px solid var(--border)",
                    background: selectedSubject === subject ? "var(--primary)" : "white",
                    color: selectedSubject === subject ? "white" : "var(--muted)",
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

            {/* 折线图或学科卡片 */}
            {(() => {
              const filteredTrends = selectedSubject === "all"
                ? subjectTrends
                : subjectTrends.filter(t => t.subject === selectedSubject);

              if (filteredTrends.length === 0) {
                return (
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
                );
              }

              // 如果选择了特定学科，显示该学科的折线图
              if (selectedSubject !== "all") {
                const trend = filteredTrends[0];
                const chartData = trend.grades.map(g => ({
                  date: g.date,
                  avgScore: g.percent,
                  taskTitle: g.taskTitle,
                }));

                return (
                  <div>
                    {/* 学科标题和平均分 */}
                    <div style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 16,
                      padding: "12px 16px",
                      background: "var(--panel-2)",
                      borderRadius: 10,
                    }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ fontSize: 15, fontWeight: 900, color: "var(--navy-900)" }}>
                          {trend.subject}
                        </span>
                        <span style={{
                          padding: "2px 8px",
                          borderRadius: 6,
                          background: "rgba(124, 58, 237, 0.08)",
                          color: "var(--primary)",
                          fontSize: 11,
                          fontWeight: 800,
                        }}>
                          {trend.grades.length} 次
                        </span>
                      </div>
                      <div>
                        <span style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", marginRight: 6 }}>
                          平均
                        </span>
                        <span style={{ fontSize: 18, fontWeight: 950, color: "var(--primary)" }}>
                          {trend.averagePercent}%
                        </span>
                      </div>
                    </div>

                    {/* 折线图 */}
                    {chartData.length > 0 && (
                      <div style={{ width: "100%", height: 180 }}>
                        <ResponsiveContainer>
                          <LineChart
                            data={chartData}
                            margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,23,42,0.08)" />
                            <XAxis
                              dataKey="date"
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
                              formatter={(value, name, props) => [`${value}%`, props.payload.taskTitle || "得分率"]}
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
                    )}

                    {/* 成绩记录 */}
                    <div style={{ marginTop: 16, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", marginBottom: 8 }}>
                        成绩记录
                      </div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        {trend.grades.map((g, i) => (
                          <div
                            key={i}
                            style={{
                              padding: "6px 10px",
                              borderRadius: 8,
                              background: "#ffffff",
                              border: "1px solid var(--border)",
                              fontSize: 12,
                              fontWeight: 700,
                            }}
                            title={g.taskTitle}
                          >
                            <span style={{ color: "var(--muted)" }}>{g.date}</span>
                            <span style={{ marginLeft: 8, color: "var(--navy-900)", fontWeight: 900 }}>
                              {g.percent}%
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              }

              // 全部学科视图 - 显示所有学科的卡片
              return (
                <div style={{ display: "grid", gap: 16 }}>
                  {filteredTrends.map((trend) => {
                    const chartData = trend.grades.map(g => ({
                      date: g.date,
                      avgScore: g.percent,
                      taskTitle: g.taskTitle,
                    }));

                    return (
                      <div
                        key={trend.subject}
                        style={{
                          background: "var(--panel-2)",
                          borderRadius: 12,
                          padding: 16,
                          border: "1px solid var(--border)",
                        }}
                      >
                        {/* 学科标题和平均分 */}
                        <div style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: 16,
                        }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <span style={{ fontSize: 15, fontWeight: 900, color: "var(--navy-900)" }}>
                              {trend.subject}
                            </span>
                            <span style={{
                              padding: "2px 8px",
                              borderRadius: 6,
                              background: "rgba(124, 58, 237, 0.08)",
                              color: "var(--primary)",
                              fontSize: 11,
                              fontWeight: 800,
                            }}>
                              {trend.grades.length} 次
                            </span>
                          </div>
                          <div>
                            <span style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", marginRight: 6 }}>
                              平均
                            </span>
                            <span style={{ fontSize: 18, fontWeight: 950, color: "var(--primary)" }}>
                              {trend.averagePercent}%
                            </span>
                          </div>
                        </div>

                        {/* 折线图 */}
                        {chartData.length > 0 && (
                          <div style={{ width: "100%", height: 120 }}>
                            <ResponsiveContainer>
                              <LineChart
                                data={chartData}
                                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                              >
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,23,42,0.08)" />
                                <XAxis
                                  dataKey="date"
                                  tick={{ fontSize: 10, fontWeight: 600, fill: "#64748b" }}
                                  axisLine={{ stroke: "rgba(15,23,42,0.10)" }}
                                  tickLine={false}
                                />
                                <YAxis
                                  domain={[0, 100]}
                                  tick={{ fontSize: 10, fontWeight: 600, fill: "#64748b" }}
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
                                  formatter={(value, name, props) => [`${value}%`, props.payload.taskTitle || "得分率"]}
                                  labelFormatter={(label) => `日期: ${label}`}
                                />
                                <Line
                                  type="monotone"
                                  dataKey="avgScore"
                                  stroke="var(--primary)"
                                  strokeWidth={2}
                                  dot={{ fill: "var(--primary)", r: 3 }}
                                  activeDot={{ r: 5 }}
                                />
                              </LineChart>
                            </ResponsiveContainer>
                          </div>
                        )}

                        {/* 成绩记录 */}
                        <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
                          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", marginBottom: 8 }}>
                            成绩记录
                          </div>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                            {trend.grades.map((g, i) => (
                              <div
                                key={i}
                                style={{
                                  padding: "6px 10px",
                                  borderRadius: 8,
                                  background: "#ffffff",
                                  border: "1px solid var(--border)",
                                  fontSize: 12,
                                  fontWeight: 700,
                                }}
                                title={g.taskTitle}
                              >
                                <span style={{ color: "var(--muted)" }}>{g.date}</span>
                                <span style={{ marginLeft: 8, color: "var(--navy-900)", fontWeight: 900 }}>
                                  {g.percent}%
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>

          {/* 无成绩 */}
          {grades.length === 0 && (
            <div
              className="card cardPadLg"
              style={{
                textAlign: "center",
                color: "var(--muted)",
                fontSize: 14,
                fontWeight: 700,
              }}
            >
              暂无成绩记录
            </div>
          )}

          {/* 查看全部成绩链接 */}
          {grades.length > 0 && selectedChildId && (
            <div style={{ textAlign: "center", marginTop: 16 }}>
              <Link
                href={`/parent/child/${selectedChildId}/grades`}
                className="link"
                style={{ fontSize: 14 }}
              >
                查看详细成绩列表
              </Link>
            </div>
          )}
        </div>
      )}

      {/* 任务标签 */}
      {activeTab === "tasks" && (
        <div>
          {/* 任务统计 */}
          <div className="grid3" style={{ marginBottom: 20 }}>
            <div
              style={{
                background: "#ffffff",
                border: "1px solid rgba(15, 23, 42, 0.10)",
                borderRadius: 14,
                padding: 16,
                borderLeft: "4px solid #1e40af",
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 800, color: "var(--muted)", marginBottom: 8 }}>
                总任务
              </div>
              <div style={{ fontSize: 28, fontWeight: 950, color: "#1e40af", lineHeight: 1 }}>
                {tasks.length}
              </div>
            </div>
            <div
              style={{
                background: "#ffffff",
                border: "1px solid rgba(15, 23, 42, 0.10)",
                borderRadius: 14,
                padding: 16,
                borderLeft: "4px solid #b45309",
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 800, color: "var(--muted)", marginBottom: 8 }}>
                已完成
              </div>
              <div style={{ fontSize: 28, fontWeight: 950, color: "#b45309", lineHeight: 1 }}>
                {completedTasks.length}
              </div>
            </div>
            <div
              style={{
                background: "#ffffff",
                border: "1px solid rgba(15, 23, 42, 0.10)",
                borderRadius: 14,
                padding: 16,
                borderLeft: "4px solid #6d28d9",
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 800, color: "var(--muted)", marginBottom: 8 }}>
                进行中
              </div>
              <div style={{ fontSize: 28, fontWeight: 950, color: "#6d28d9", lineHeight: 1 }}>
                {inProgressTasks.length}
              </div>
            </div>
          </div>

          {/* 进行中的任务 */}
          {inProgressTasks.length > 0 && (
            <div className="card cardPadLg" style={{ marginBottom: 20 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                <div style={{ width: 4, height: 18, background: "var(--primary)", borderRadius: 2 }} />
                <h3 style={{ fontSize: 16, fontWeight: 900, color: "var(--navy-900)" }}>
                  进行中的任务
                </h3>
              </div>
              <div style={{ display: "grid", gap: 10 }}>
                {inProgressTasks.map((task) => (
                  <div
                    key={task.id}
                    style={{
                      padding: 14,
                      background: "var(--panel-2)",
                      borderRadius: 12,
                      border: "1px solid var(--border)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 800, color: "var(--navy-900)", fontSize: 14 }}>
                        {task.title}
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          color: "var(--muted)",
                          marginTop: 4,
                          display: "flex",
                          gap: 10,
                        }}
                      >
                        <span
                          style={{
                            padding: "2px 6px",
                            borderRadius: 4,
                            background: "rgba(124, 58, 237, 0.08)",
                            color: "var(--primary)",
                          }}
                        >
                          {task.subject}
                        </span>
                        {task.dueDate && (
                          <span>截止: {new Date(task.dueDate).toLocaleDateString("zh-CN")}</span>
                        )}
                      </div>
                    </div>
                    <span
                      style={{
                        padding: "4px 10px",
                        borderRadius: 6,
                        background: "rgba(124, 58, 237, 0.08)",
                        color: "var(--primary)",
                        fontSize: 12,
                        fontWeight: 900,
                      }}
                    >
                      进行中
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 已完成的任务 */}
          {completedTasks.length > 0 && (
            <div className="card cardPadLg">
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                <div style={{ width: 4, height: 18, background: "var(--primary)", borderRadius: 2 }} />
                <h3 style={{ fontSize: 16, fontWeight: 900, color: "var(--navy-900)" }}>
                  已完成的任务
                </h3>
              </div>
              <div style={{ display: "grid", gap: 10 }}>
                {completedTasks.slice(0, 5).map((task) => (
                  <div
                    key={task.id}
                    style={{
                      padding: 14,
                      background: "var(--panel-2)",
                      borderRadius: 12,
                      border: "1px solid var(--border)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 800, color: "var(--navy-900)", fontSize: 14 }}>
                        {task.title}
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          color: "var(--muted)",
                          marginTop: 4,
                        }}
                      >
                        <span
                          style={{
                            padding: "2px 6px",
                            borderRadius: 4,
                            background: "rgba(124, 58, 237, 0.08)",
                            color: "var(--primary)",
                          }}
                        >
                          {task.subject}
                        </span>
                      </div>
                    </div>
                    {task.score !== undefined && (
                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontSize: 16, fontWeight: 950, color: "var(--primary)" }}>
                          {task.score}/{task.maxScore}
                        </div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)" }}>
                          {Math.round((task.score / task.maxScore) * 100)}%
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {completedTasks.length > 5 && selectedChildId && (
                <div style={{ textAlign: "center", marginTop: 16 }}>
                  <Link
                    href={`/parent/child/${selectedChildId}/tasks`}
                    className="link"
                    style={{ fontSize: 14 }}
                  >
                    查看全部任务
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* 无任务 */}
          {tasks.length === 0 && (
            <div
              className="card cardPadLg"
              style={{
                textAlign: "center",
                color: "var(--muted)",
                fontSize: 14,
                fontWeight: 700,
              }}
            >
              暂无任务记录
            </div>
          )}
        </div>
      )}
    </div>
  );
}
