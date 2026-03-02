"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

interface SubjectStat {
  subject: string;
  totalSubmissions: number;
  averageScore: number;
  averagePercentage: number;
  trend: { date: string; avgScore: number; count: number }[];
}

interface StudentStat {
  id: string;
  name: string;
  email: string;
  totalSubmissions: number;
  averageScore: number;
  averagePercentage: number;
  subjectScores: { subject: string; avgPercentage: number; count: number }[];
  trend: { date: string; avgScore: number; count: number }[];
}

interface TaskDetail {
  id: string;
  title: string;
  subject: string;
  maxScore: number;
  dueDate: string | null;
  submissions: {
    studentId: string;
    studentName: string;
    score: number;
    percentage: number;
    gradedAt: string;
  }[];
  averagePercentage: number;
}

interface OverallStats {
  totalSubmissions: number;
  totalStudents: number;
  studentsWithGrades: number;
  averagePercentage: number;
  subjectCount: number;
}

function getScoreColor(percentage: number): string {
  if (percentage >= 90) return "#16a34a";
  if (percentage >= 80) return "#22c55e";
  if (percentage >= 70) return "#E5B151";
  if (percentage >= 60) return "#f97316";
  return "#dc2626";
}

function getScoreBg(percentage: number): string {
  if (percentage >= 90) return "rgba(22, 163, 74, 0.10)";
  if (percentage >= 80) return "rgba(34, 197, 94, 0.10)";
  if (percentage >= 70) return "rgba(229, 177, 81, 0.10)";
  if (percentage >= 60) return "rgba(249, 115, 22, 0.10)";
  return "rgba(220, 38, 38, 0.10)";
}

// 预定义所有学科（语数英、物化生、政史地）
const ALL_SUBJECTS = ["语文", "数学", "英语", "物理", "化学", "生物", "政治", "历史", "地理"];

// 解析日期字符串，避免时区问题
function parseDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export default function GradeAnalysisPage() {
  const [loading, setLoading] = useState(true);
  const [needsClass, setNeedsClass] = useState(false);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [overallStats, setOverallStats] = useState<OverallStats | null>(null);
  const [subjectStats, setSubjectStats] = useState<SubjectStat[]>([]);
  const [studentStats, setStudentStats] = useState<StudentStat[]>([]);
  const [taskDetails, setTaskDetails] = useState<TaskDetail[]>([]);

  const [activeTab, setActiveTab] = useState<"subject" | "student" | "task">("subject");
  const [selectedSubject, setSelectedSubject] = useState<string>("all");
  const [selectedStudent, setSelectedStudent] = useState<string | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const res = await fetch("/api/in-class-teacher/grade-analysis");
      const data = await res.json();

      if (data.ok) {
        setSubjects(data.subjects || []);
        setOverallStats(data.overallStats);
        setSubjectStats(data.subjectStats || []);
        setStudentStats(data.studentStats || []);
        setTaskDetails(data.taskDetails || []);
      } else if (data.needsClass) {
        setNeedsClass(true);
      }
    } catch (error) {
      console.error("Failed to fetch grade analysis:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: 48 }}>
        <div style={{ color: "var(--primary)", fontSize: 14, fontWeight: 700 }}>加载中...</div>
      </div>
    );
  }

  if (needsClass) {
    return (
      <div className="card cardPadLg" style={{ textAlign: "center", maxWidth: 480, margin: "0 auto" }}>
        <h2 style={{ fontSize: 20, fontWeight: 900, color: "var(--navy-900)", marginBottom: 8 }}>
          请先加入班级
        </h2>
        <p style={{ fontSize: 14, fontWeight: 600, color: "var(--muted)", marginBottom: 24 }}>
          您需要加入一个班级才能查看成绩分析
        </p>
        <Link
          href="/in-class-teacher/join-class"
          className="btn btnPrimarySolid"
          style={{ display: "inline-block", padding: "12px 28px" }}
        >
          加入班级
        </Link>
      </div>
    );
  }

  // 根据选中的学科筛选数据
  const filteredSubjectStats = selectedSubject === "all"
    ? subjectStats
    : (() => {
        const existingStat = subjectStats.find(s => s.subject === selectedSubject);
        if (existingStat) {
          return [existingStat];
        }
        // 如果选中的学科没有数据，返回一个空数据的占位对象
        return [{
          subject: selectedSubject,
          totalSubmissions: 0,
          averageScore: 0,
          averagePercentage: 0,
          trend: [],
        }];
      })();

  const filteredTaskDetails = selectedSubject === "all"
    ? taskDetails
    : taskDetails.filter(t => t.subject === selectedSubject);

  // 找到选中的学生
  const selectedStudentData = selectedStudent
    ? studentStats.find(s => s.id === selectedStudent)
    : null;

  return (
    <div>
      {/* 页面标题 */}
      <div className="pageHeader">
        <div>
          <h1 className="pageTitle">成绩分析</h1>
          <p className="pageSubtitle">查看班级和学生的成绩趋势</p>
        </div>
      </div>

      {/* 整体统计 */}
      {overallStats && (
        <div className="grid4" style={{ marginBottom: 20 }}>
          <div style={{
            background: "#ffffff",
            borderRadius: 16,
            padding: "18px 16px",
            border: "1px solid var(--border)",
            borderLeft: "4px solid var(--primary)",
          }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", marginBottom: 6 }}>
              已批改任务
            </div>
            <div style={{ fontSize: 26, fontWeight: 950, color: "var(--primary)" }}>
              {overallStats.totalSubmissions}
            </div>
          </div>
          <div style={{
            background: "#ffffff",
            borderRadius: 16,
            padding: "18px 16px",
            border: "1px solid var(--border)",
            borderLeft: "4px solid #8F9779",
          }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", marginBottom: 6 }}>
              有成绩学生
            </div>
            <div style={{ fontSize: 26, fontWeight: 950, color: "#6B7355" }}>
              {overallStats.studentsWithGrades}/{overallStats.totalStudents}
            </div>
          </div>
          <div style={{
            background: "#ffffff",
            borderRadius: 16,
            padding: "18px 16px",
            border: "1px solid var(--border)",
            borderLeft: "4px solid #36454F",
          }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", marginBottom: 6 }}>
              涉及学科
            </div>
            <div style={{ fontSize: 26, fontWeight: 950, color: "#36454F" }}>
              {overallStats.subjectCount}
            </div>
          </div>
          <div style={{
            background: "rgba(0, 47, 167, 0.08)",
            borderRadius: 16,
            padding: "18px 16px",
            border: "1px solid rgba(0, 47, 167, 0.15)",
            borderLeft: "4px solid #002FA7",
          }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", marginBottom: 6 }}>
              班级平均
            </div>
            <div style={{ fontSize: 26, fontWeight: 950, color: "#002FA7" }}>
              {overallStats.averagePercentage}%
            </div>
          </div>
        </div>
      )}

      {/* 学科筛选 */}
      <div style={{ marginBottom: 16, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--muted)", marginRight: 4 }}>筛选学科:</span>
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

      {/* 切换标签 */}
      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        {[
          { key: "subject", label: "按学科" },
          { key: "student", label: "按学生" },
          { key: "task", label: "按任务" },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => {
              setActiveTab(tab.key as "subject" | "student" | "task");
              setSelectedStudent(null);
            }}
            style={{
              padding: "10px 20px",
              borderRadius: 10,
              border: activeTab === tab.key ? "none" : "1px solid var(--border)",
              background: activeTab === tab.key ? "var(--primary)" : "white",
              color: activeTab === tab.key ? "white" : "var(--muted)",
              fontSize: 13,
              fontWeight: 900,
              cursor: "pointer",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 按学科查看 */}
      {activeTab === "subject" && (
        <div className="card">
          {filteredSubjectStats.length === 0 ? (
            <div style={{ padding: 40, textAlign: "center", color: "var(--muted)", fontSize: 14 }}>
              暂无成绩数据
            </div>
          ) : (
            <div>
              {filteredSubjectStats.map((stat, index) => (
                <div
                  key={stat.subject}
                  style={{
                    padding: "20px",
                    borderBottom: index < filteredSubjectStats.length - 1 ? "1px solid var(--border)" : "none",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                        <span style={{
                          padding: "4px 12px",
                          background: "var(--primary-soft-15)",
                          borderRadius: 8,
                          fontSize: 14,
                          fontWeight: 900,
                          color: "var(--primary)",
                        }}>
                          {stat.subject}
                        </span>
                        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--muted)" }}>
                          {stat.totalSubmissions} 次提交
                        </span>
                      </div>
                    </div>
                    <div style={{
                      padding: "8px 16px",
                      background: "rgba(0, 47, 167, 0.08)",
                      borderRadius: 10,
                      textAlign: "center",
                    }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)" }}>平均得分率</div>
                      <div style={{ fontSize: 22, fontWeight: 950, color: "#002FA7" }}>
                        {stat.averagePercentage}%
                      </div>
                    </div>
                  </div>

                  {/* 趋势图 - 折线图 */}
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", marginBottom: 10 }}>
                      成绩趋势（按周）
                    </div>
                    {stat.trend.length > 0 ? (
                      <div style={{ width: "100%", height: 120 }}>
                        <ResponsiveContainer>
                          <LineChart
                            data={stat.trend.map(week => ({
                              ...week,
                              label: (() => {
                                const d = parseDate(week.date);
                                return `${d.getMonth() + 1}/${d.getDate()}`;
                              })(),
                            }))}
                            margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,23,42,0.08)" />
                            <XAxis
                              dataKey="label"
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
                        height: 80,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        background: "var(--panel-2)",
                        borderRadius: 8,
                        color: "var(--muted)",
                        fontSize: 13,
                        fontWeight: 700,
                      }}>
                        暂无数据
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 按学生查看 */}
      {activeTab === "student" && !selectedStudent && (
        <div className="card">
          {studentStats.length === 0 ? (
            <div style={{ padding: 40, textAlign: "center", color: "var(--muted)", fontSize: 14 }}>
              暂无学生数据
            </div>
          ) : (
            <div>
              {studentStats.map((student, index) => {
                // 根据选中的学科筛选学生的分数
                const filteredSubjectScores = selectedSubject === "all"
                  ? student.subjectScores
                  : student.subjectScores.filter(s => s.subject === selectedSubject);

                const displayPercentage = selectedSubject === "all"
                  ? student.averagePercentage
                  : (filteredSubjectScores.length > 0 ? filteredSubjectScores[0].avgPercentage : 0);

                return (
                  <div
                    key={student.id}
                    onClick={() => setSelectedStudent(student.id)}
                    style={{
                      padding: "16px 20px",
                      borderBottom: index < studentStats.length - 1 ? "1px solid var(--border)" : "none",
                      cursor: "pointer",
                      transition: "background 0.15s",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "var(--primary-soft-15)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = "transparent";
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <div style={{
                          width: 40,
                          height: 40,
                          background: "var(--primary-soft-15)",
                          borderRadius: 10,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 15,
                          fontWeight: 900,
                          color: "var(--primary)",
                        }}>
                          {(student.name || student.email || "?").charAt(0)}
                        </div>
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 800, color: "var(--navy-900)" }}>
                            {student.name || student.email}
                          </div>
                          <div style={{ fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
                            {student.totalSubmissions > 0 ? `${student.totalSubmissions} 次提交` : "暂无成绩"}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        {student.totalSubmissions > 0 && (
                          <div style={{
                            padding: "6px 14px",
                            background: getScoreBg(displayPercentage),
                            borderRadius: 8,
                            fontSize: 16,
                            fontWeight: 950,
                            color: getScoreColor(displayPercentage),
                          }}>
                            {displayPercentage}%
                          </div>
                        )}
                        <span style={{ color: "var(--muted)", fontSize: 16 }}>→</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 学生详情 */}
      {activeTab === "student" && selectedStudent && selectedStudentData && (
        <div>
          <button
            onClick={() => setSelectedStudent(null)}
            style={{
              padding: "8px 16px",
              borderRadius: 8,
              border: "1px solid var(--border)",
              background: "white",
              color: "var(--muted)",
              fontSize: 13,
              fontWeight: 800,
              cursor: "pointer",
              marginBottom: 16,
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            ← 返回列表
          </button>

          <div className="card cardPad" style={{ marginBottom: 20 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 20 }}>
              <div style={{
                width: 56,
                height: 56,
                background: "var(--primary-soft-15)",
                borderRadius: 14,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 22,
                fontWeight: 900,
                color: "var(--primary)",
              }}>
                {(selectedStudentData.name || selectedStudentData.email || "?").charAt(0)}
              </div>
              <div>
                <div style={{ fontSize: 18, fontWeight: 900, color: "var(--navy-900)" }}>
                  {selectedStudentData.name || selectedStudentData.email}
                </div>
                <div style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)" }}>
                  {selectedStudentData.email}
                </div>
              </div>
            </div>

            {/* 学生统计卡片 */}
            <div className="grid3" style={{ marginBottom: 20 }}>
              <div style={{
                background: "var(--primary-soft-15)",
                borderRadius: 12,
                padding: 16,
                textAlign: "center",
              }}>
                <div style={{ fontSize: 24, fontWeight: 950, color: "var(--primary)" }}>
                  {selectedStudentData.totalSubmissions}
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)" }}>已批改</div>
              </div>
              <div style={{
                background: getScoreBg(selectedStudentData.averagePercentage),
                borderRadius: 12,
                padding: 16,
                textAlign: "center",
              }}>
                <div style={{ fontSize: 24, fontWeight: 950, color: getScoreColor(selectedStudentData.averagePercentage) }}>
                  {selectedStudentData.averagePercentage}%
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)" }}>平均得分率</div>
              </div>
              <div style={{
                background: "#f1f5f9",
                borderRadius: 12,
                padding: 16,
                textAlign: "center",
              }}>
                <div style={{ fontSize: 24, fontWeight: 950, color: "#36454F" }}>
                  {selectedStudentData.subjectScores.length}
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)" }}>学科数</div>
              </div>
            </div>

            {/* 各学科成绩 */}
            {selectedStudentData.subjectScores.length > 0 && (
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontSize: 14, fontWeight: 800, color: "var(--navy-900)", marginBottom: 12 }}>
                  各学科成绩
                </div>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  {selectedStudentData.subjectScores.map(score => (
                    <div
                      key={score.subject}
                      style={{
                        padding: "10px 16px",
                        background: getScoreBg(score.avgPercentage),
                        borderRadius: 10,
                        border: `1px solid ${getScoreColor(score.avgPercentage)}20`,
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", marginBottom: 4 }}>
                        {score.subject}
                      </div>
                      <div style={{ fontSize: 18, fontWeight: 950, color: getScoreColor(score.avgPercentage) }}>
                        {score.avgPercentage}%
                      </div>
                      <div style={{ fontSize: 10, fontWeight: 600, color: "var(--muted)" }}>
                        {score.count} 次
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 成绩趋势 - 折线图 */}
            {selectedStudentData.trend.length > 0 && (
              <div>
                <div style={{ fontSize: 14, fontWeight: 800, color: "var(--navy-900)", marginBottom: 12 }}>
                  成绩趋势（按周）
                </div>
                <div style={{ width: "100%", height: 150 }}>
                  <ResponsiveContainer>
                    <LineChart
                      data={selectedStudentData.trend.map(week => ({
                        ...week,
                        label: (() => {
                          const d = parseDate(week.date);
                          return `${d.getMonth() + 1}/${d.getDate()}`;
                        })(),
                      }))}
                      margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(15,23,42,0.08)" />
                      <XAxis
                        dataKey="label"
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
                        formatter={(value) => [`${value}%`, "平均分"]}
                        labelFormatter={(label) => `日期: ${label}`}
                      />
                      <Line
                        type="monotone"
                        dataKey="avgScore"
                        stroke="#8F9779"
                        strokeWidth={2}
                        dot={{ fill: "#8F9779", r: 4 }}
                        activeDot={{ r: 6 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>

          {/* 查看学生详情链接 */}
          <Link
            href={`/in-class-teacher/students/${selectedStudentData.id}`}
            className="btn"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "12px 20px",
              background: "var(--primary)",
              color: "white",
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 800,
              textDecoration: "none",
            }}
          >
            查看学生完整档案 →
          </Link>
        </div>
      )}

      {/* 按任务查看 */}
      {activeTab === "task" && (
        <div className="card">
          {filteredTaskDetails.length === 0 ? (
            <div style={{ padding: 40, textAlign: "center", color: "var(--muted)", fontSize: 14 }}>
              暂无任务数据
            </div>
          ) : (
            <div>
              {filteredTaskDetails.map((task, index) => (
                <div
                  key={task.id}
                  style={{
                    padding: "20px",
                    borderBottom: index < filteredTaskDetails.length - 1 ? "1px solid var(--border)" : "none",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 900, color: "var(--navy-900)", marginBottom: 4 }}>
                        {task.title}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{
                          padding: "2px 8px",
                          background: "var(--primary-soft-15)",
                          borderRadius: 6,
                          fontSize: 11,
                          fontWeight: 800,
                          color: "var(--primary)",
                        }}>
                          {task.subject}
                        </span>
                        <span style={{ fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
                          满分 {task.maxScore}
                        </span>
                        {task.dueDate && (
                          <span style={{ fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
                            {new Date(task.dueDate).toLocaleDateString("zh-CN")}
                          </span>
                        )}
                      </div>
                    </div>
                    <div style={{
                      padding: "6px 14px",
                      background: getScoreBg(task.averagePercentage),
                      borderRadius: 8,
                      textAlign: "center",
                    }}>
                      <div style={{ fontSize: 10, fontWeight: 700, color: "var(--muted)" }}>平均</div>
                      <div style={{ fontSize: 16, fontWeight: 950, color: getScoreColor(task.averagePercentage) }}>
                        {task.averagePercentage}%
                      </div>
                    </div>
                  </div>

                  {/* 学生成绩列表 */}
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {task.submissions.map(sub => (
                      <Link
                        key={sub.studentId}
                        href={`/in-class-teacher/students/${sub.studentId}`}
                        style={{
                          padding: "6px 12px",
                          background: getScoreBg(sub.percentage),
                          borderRadius: 8,
                          fontSize: 12,
                          fontWeight: 700,
                          color: getScoreColor(sub.percentage),
                          textDecoration: "none",
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        <span style={{ color: "var(--navy-900)" }}>{sub.studentName}</span>
                        <span style={{ fontWeight: 900 }}>{sub.score}/{task.maxScore}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
