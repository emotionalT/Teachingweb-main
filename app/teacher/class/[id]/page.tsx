"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import ParentInviteModal from "@/app/teacher/components/ParentInviteModal";
import TeacherAIStatsPage from "@/app/components/TeacherAIStatsPage";
import TeacherOnlineStatsPage from "@/app/components/TeacherOnlineStatsPage";

type Feedback = {
  id: string;
  dateISO: string;
  difficulty: string;
  mood: string;
  completedCount: number;
  helpNeeded: boolean;
  difficultyNote: string;
  helpDetail: string | null;
  selfScore?: number;
  notes?: string | null;
};

type Grade = {
  id: string;
  date: string;
  score: number;
  maxScore: number;
  taskTitle: string;
  taskId: string;
  subject: string;
  taskType: string;
  practiceAccuracy: number | null;
  practiceTotal: number;
  practiceCorrect: number;
};

type FlashcardStats = {
  totalSessions: number;
  totalQuestions: number;
  correctCount: number;
  accuracy: number;
  lastPractice: string | null;
  subjects: string[];
  difficulties?: string[];
};

type StudentData = {
  id: string;
  email: string;
  name: string | null;
  feedbacks: Feedback[];
  grades: Grade[];
  flashcardStats?: FlashcardStats;
  stats: {
    totalGrades: number;
    averageScore: number;
    totalFeedbacks: number;
  };
};

type ClassData = {
  id: string;
  name: string;
  code: string;
  description: string | null;
};

export default function ClassDetailPage() {
  const params = useParams<{ id: string }>();
  const classId = params?.id;

  const [classData, setClassData] = useState<ClassData | null>(null);
  const [students, setStudents] = useState<StudentData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<StudentData | null>(null);
  const [inviteStudent, setInviteStudent] = useState<StudentData | null>(null);
  const [studentListExpanded, setStudentListExpanded] = useState(true);

  useEffect(() => {
    if (!classId) return;

    async function loadClassData() {
      setLoading(true);
      setError(null);

      try {
        const res = await fetch(`/api/teacher/classes/${classId}`, { cache: "no-store" });
        const data = await res.json();

        if (!res.ok || !data.ok) {
          setError(data.error || "加载失败");
          return;
        }

        setClassData(data.class);
        setStudents(data.students || []);
      } catch (e: any) {
        setError(e?.message || "网络错误");
      } finally {
        setLoading(false);
      }
    }

    loadClassData();
  }, [classId]);

  if (loading) {
    return (
      <div className="cd-ranking-empty">
        加载中...
      </div>
    );
  }

  if (error) {
    return (
      <div className="cd-ranking-empty">
        <div style={{ color: "#991b1b", fontSize: 16, fontWeight: 900 }}>
          {error}
        </div>
        <Link href="/teacher/class" className="cd-back-link" style={{ marginTop: 16, display: "inline-flex" }}>
          返回班级列表
        </Link>
      </div>
    );
  }

  if (!classData) {
    return (
      <div className="cd-ranking-empty">
        班级未找到
      </div>
    );
  }

  const prepareGradeTrendData = (grades: Grade[]) => {
    if (grades.length === 0) return [];
    return grades.map((g) => ({
      date: g.date,
      score: g.score,
      maxScore: g.maxScore,
      percentage: g.maxScore > 0 ? Math.round((g.score / g.maxScore) * 100) : 0,
      taskTitle: g.taskTitle,
    }));
  };

  return (
    <div>
      {/* 返回链接 */}
      <Link href="/teacher/class" className="cd-back-link">
        <svg viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6" /></svg>
        返回班级列表
      </Link>

      {/* 班级头部 */}
      <div className="cd-class-header">
        <div>
          <div className="cd-class-name">{classData.name}</div>
          <div className="cd-class-meta">
            {classData.description && <>{classData.description} · </>}
            班级ID: {classData.code} · 学生人数: {students.length}
          </div>
        </div>
        <Link href={`/teacher/class/${classId}/settings`} className="cd-edit-btn">
          编辑
        </Link>
      </div>

      {/* 学生列表 */}
      <div className="cd-section">
        <div className="cd-section-header">
          <span className="cd-section-title">学生列表</span>
          <button
            className="cd-expand-toggle"
            onClick={() => setStudentListExpanded(!studentListExpanded)}
            style={{ transform: studentListExpanded ? "rotate(180deg)" : "rotate(0deg)" }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>
        </div>

        {studentListExpanded && (
          <div className="cd-student-table">
            <div className="cd-st-header">
              <span>学生</span>
              <span>统计</span>
              <span>成绩</span>
              <span>操作</span>
            </div>

            {students.length === 0 ? (
              <div className="cd-ranking-empty">暂无学生</div>
            ) : (
              students.map((student) => (
                <div key={student.id}>
                  <div
                    className={`cd-st-row${selectedStudent?.id === student.id ? " active" : ""}`}
                    onClick={() => setSelectedStudent(selectedStudent?.id === student.id ? null : student)}
                    style={{ cursor: "pointer" }}
                  >
                    <div className="cd-st-student">
                      <div className="cd-st-avatar">
                        {(student.name || student.email).charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="cd-st-name">{student.name || student.email}</div>
                        {student.name && <div className="cd-st-email">{student.email}</div>}
                      </div>
                    </div>
                    <div className="cd-st-detail">
                      提交 {student.stats.totalGrades} · 反馈 {student.stats.totalFeedbacks}
                    </div>
                    <div className="cd-st-detail">
                      {student.stats.totalGrades > 0 ? `均分 ${student.stats.averageScore}` : "—"}
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        className="cd-edit-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          setInviteStudent(student);
                        }}
                      >
                        邀请家长
                      </button>
                      <button
                        className="cd-remove-btn"
                        onClick={(e) => e.stopPropagation()}
                      >
                        移除班级
                      </button>
                    </div>
                  </div>

                  {/* 展开的学生详情 */}
                  {selectedStudent?.id === student.id && (
                    <div
                      style={{ padding: "16px 22px", borderBottom: "1px solid var(--border-light)", background: "var(--bg-page)" }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {/* 成绩趋势图 */}
                      {selectedStudent.grades.length > 0 && (
                        <div style={{ marginBottom: 20 }}>
                          <div className="cd-section-title" style={{ marginBottom: 12, fontSize: 14 }}>
                            成绩趋势
                          </div>
                          <ResponsiveContainer width="100%" height={260}>
                            <LineChart data={prepareGradeTrendData(selectedStudent.grades)}>
                              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-default)" />
                              <XAxis dataKey="date" style={{ fontSize: 12, fontWeight: 700 }} />
                              <YAxis style={{ fontSize: 12, fontWeight: 700 }} domain={[0, 100]} />
                              <Tooltip
                                contentStyle={{
                                  background: "white",
                                  border: "1px solid var(--border-default)",
                                  borderRadius: 8,
                                  fontSize: 12,
                                  fontWeight: 700,
                                }}
                              />
                              <Legend wrapperStyle={{ fontSize: 12, fontWeight: 700 }} />
                              <Line
                                type="monotone"
                                dataKey="percentage"
                                stroke="var(--primary)"
                                strokeWidth={3}
                                dot={{ fill: "var(--primary)", r: 5 }}
                                name="得分率 (%)"
                              />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      )}

                      {/* AI闪卡练习统计 */}
                      <div style={{ marginBottom: 20 }}>
                        <div className="cd-section-title" style={{ marginBottom: 12, fontSize: 14 }}>
                          AI闪卡练习
                        </div>
                        {!selectedStudent.flashcardStats || selectedStudent.flashcardStats.totalSessions === 0 ? (
                          <div className="cd-ranking-empty">暂无练习记录</div>
                        ) : (
                          <div>
                            <div className="cd-stats-grid" style={{ marginBottom: 16 }}>
                              {[
                                { label: "练习次数", value: selectedStudent.flashcardStats.totalSessions, color: "var(--primary)" },
                                { label: "答题总数", value: selectedStudent.flashcardStats.totalQuestions, color: "#047857" },
                                { label: "正确数", value: selectedStudent.flashcardStats.correctCount, color: "#0891b2" },
                                { label: "准确率", value: `${selectedStudent.flashcardStats.accuracy}%`, color: selectedStudent.flashcardStats.accuracy >= 80 ? "#047857" : selectedStudent.flashcardStats.accuracy >= 60 ? "#ca8a04" : "#dc2626" },
                              ].map((item) => (
                                <div key={item.label} className="cd-stat-mini">
                                  <div className="cd-stat-mini-num" style={{ color: item.color }}>{item.value}</div>
                                  <div className="cd-stat-mini-label">{item.label}</div>
                                </div>
                              ))}
                            </div>
                            {selectedStudent.flashcardStats.subjects.length > 0 && (
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
                                {selectedStudent.flashcardStats.subjects.map((s, i) => (
                                  <span key={i} className="sc-scope-tag default">{s}</span>
                                ))}
                              </div>
                            )}
                            {selectedStudent.flashcardStats.lastPractice && (
                              <div className="cd-st-email">
                                最后练习: {new Date(selectedStudent.flashcardStats.lastPractice).toLocaleDateString("zh-CN", { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* 反馈记录 */}
                      <div style={{ marginBottom: 20 }}>
                        <div className="cd-section-title" style={{ marginBottom: 12, fontSize: 14 }}>
                          每日反馈记录
                        </div>
                        {selectedStudent.feedbacks.length === 0 ? (
                          <div className="cd-ranking-empty">暂无反馈记录</div>
                        ) : (() => {
                          const feedback = selectedStudent.feedbacks[0];
                          return (
                            <div className="cd-stat-mini" style={{ padding: 14 }}>
                              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
                                <div className="cd-st-name">{feedback.dateISO}</div>
                                <div style={{ display: "flex", gap: 8 }}>
                                  <span className="cd-st-detail">难度: {feedback.difficulty}</span>
                                  <span className="cd-st-detail">心情: {feedback.mood}</span>
                                </div>
                              </div>
                              <div className="cd-st-detail" style={{ marginBottom: 6 }}>完成任务数: {feedback.completedCount}</div>
                              <div className="cd-st-detail" style={{ marginBottom: 6 }}>难度说明: {feedback.difficultyNote}</div>
                              {feedback.helpNeeded && feedback.helpDetail && (
                                <div style={{ background: "rgba(220,38,38,0.06)", border: "1px solid rgba(220,38,38,0.20)", borderRadius: 8, padding: 10, marginTop: 6 }}>
                                  <div style={{ fontSize: 12, fontWeight: 950, color: "#991b1b", marginBottom: 4 }}>需要帮助</div>
                                  <div className="cd-st-detail">{feedback.helpDetail}</div>
                                </div>
                              )}
                              {feedback.selfScore && (
                                <div className="cd-st-detail" style={{ marginTop: 6 }}>自评分数: {feedback.selfScore}/5</div>
                              )}
                            </div>
                          );
                        })()}
                      </div>

                      {/* 成绩详情 */}
                      <div>
                        <div className="cd-section-title" style={{ marginBottom: 12, fontSize: 14 }}>
                          成绩详情
                        </div>
                        {selectedStudent.grades.length === 0 ? (
                          <div className="cd-ranking-empty">暂无成绩记录</div>
                        ) : (
                          <div style={{ display: "grid", gap: 10 }}>
                            {selectedStudent.grades.map((grade) => (
                              <div key={grade.id} className="cd-stat-mini" style={{ padding: 14 }}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                                  <div className="cd-st-name">{grade.taskTitle}</div>
                                  <div className="cd-sm-value" style={{ fontSize: 15 }}>{grade.score} / {grade.maxScore}</div>
                                </div>
                                <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                                  <span className="cd-st-email">{grade.date}</span>
                                  <span className="cd-st-email">{grade.subject}</span>
                                  <span className="cd-st-email">{grade.taskType}</span>
                                  {grade.practiceTotal > 0 && (
                                    <span className="sc-scope-tag" style={{
                                      background: grade.practiceAccuracy !== null && grade.practiceAccuracy >= 80 ? "rgba(22,163,74,0.10)" : grade.practiceAccuracy !== null && grade.practiceAccuracy >= 60 ? "rgba(202,138,4,0.10)" : "rgba(220,38,38,0.10)",
                                      color: grade.practiceAccuracy !== null && grade.practiceAccuracy >= 80 ? "#16a34a" : grade.practiceAccuracy !== null && grade.practiceAccuracy >= 60 ? "#ca8a04" : "#dc2626",
                                    }}>
                                      练习: {grade.practiceCorrect}/{grade.practiceTotal} ({grade.practiceAccuracy}%)
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* AI 使用统计 */}
      <div className="cd-section">
        <TeacherAIStatsPage variant="task_teacher" classId={classData.id} />
      </div>

      {/* 在线时长统计 */}
      <div className="cd-section">
        <TeacherOnlineStatsPage variant="task_teacher" classId={classData.id} />
      </div>

      {/* Parent Invite Modal */}
      {inviteStudent && (
        <ParentInviteModal
          studentId={inviteStudent.id}
          studentName={inviteStudent.name || inviteStudent.email}
          onClose={() => setInviteStudent(null)}
          apiBase="/api/teacher"
          themeColor="#7c3aed"
        />
      )}
    </div>
  );
}
