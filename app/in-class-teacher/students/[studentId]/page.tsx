"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import ParentInviteModal from "@/app/teacher/components/ParentInviteModal";

interface StudentInfo {
  id: string;
  name: string;
  email: string;
  joinedAt: string;
}

interface Stats {
  totalTasks: number;
  pendingCount: number;
  submittedCount: number;
  gradedCount: number;
  averageScore: number | null;
}

interface TaskItem {
  id: string;
  title: string;
  subject: string;
  dueDate: string | null;
  maxScore: number;
  assignedAt: string;
  submission: {
    id: string;
    status: string;
    score: number | null;
    submittedAt: string;
    gradedAt: string | null;
    practiceTotal: number;
    practiceCorrect: number;
    practiceAccuracy: number | null;
  } | null;
}

interface FeedbackItem {
  id: string;
  mood: string;
  difficulty: string;
  selfScore: number | null;
  notes: string | null;
  date: string;
  createdAt: string;
}

interface NoteItem {
  id: string;
  content: string;
  severity: string;
  createdAt: string;
}

interface GradeTrendItem {
  date: string;
  taskTitle: string;
  score: number;
  maxScore: number;
  percentage: number;
}

interface FlashcardStats {
  totalSessions: number;
  totalQuestions: number;
  correctCount: number;
  accuracy: number;
  lastPractice: string | null;
  subjects: string[];
  difficulties?: string[];
}

export default function StudentDetailPage({ params }: { params: Promise<{ studentId: string }> }) {
  const { studentId } = use(params);
  const [student, setStudent] = useState<StudentInfo | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [pendingTasks, setPendingTasks] = useState<TaskItem[]>([]);
  const [submittedTasks, setSubmittedTasks] = useState<TaskItem[]>([]);
  const [gradedTasks, setGradedTasks] = useState<TaskItem[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [gradeTrend, setGradeTrend] = useState<GradeTrendItem[]>([]);
  const [flashcardStats, setFlashcardStats] = useState<FlashcardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"pending" | "submitted" | "graded" | "feedback">("pending");
  const [showInviteModal, setShowInviteModal] = useState(false);

  // 添加笔记相关状态
  const [noteContent, setNoteContent] = useState("");
  const [noteSeverity, setNoteSeverity] = useState<"normal" | "attention" | "urgent">("normal");
  const [submittingNote, setSubmittingNote] = useState(false);

  // 编辑笔记相关状态
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editNoteContent, setEditNoteContent] = useState("");
  const [editNoteSeverity, setEditNoteSeverity] = useState<"normal" | "attention" | "urgent">("normal");
  const [deletingNoteId, setDeletingNoteId] = useState<string | null>(null);

  // 归档笔记相关状态
  const [showArchivePanel, setShowArchivePanel] = useState(false);
  const [archiveStartDate, setArchiveStartDate] = useState("");
  const [archiveEndDate, setArchiveEndDate] = useState("");
  const [archiving, setArchiving] = useState(false);
  const [archiveMessage, setArchiveMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [showArchivedNotes, setShowArchivedNotes] = useState(false);
  const [archivedNotes, setArchivedNotes] = useState<NoteItem[]>([]);

  useEffect(() => {
    fetchStudentDetail();
  }, [studentId]);

  const fetchStudentDetail = async () => {
    try {
      const res = await fetch(`/api/in-class-teacher/students/${studentId}`);
      const data = await res.json();

      if (data.ok) {
        setStudent(data.student);
        setStats(data.stats);
        setPendingTasks(data.pendingTasks || []);
        setSubmittedTasks(data.submittedTasks || []);
        setGradedTasks(data.gradedTasks || []);
        setFeedbacks(data.feedbacks || []);
        setNotes(data.notes || []);
        setGradeTrend(data.gradeTrend || []);
        setFlashcardStats(data.flashcardStats || null);
      }
    } catch (error) {
      console.error("Failed to fetch student detail:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddNote = async () => {
    if (!noteContent.trim()) return;

    setSubmittingNote(true);
    try {
      const res = await fetch(`/api/in-class-teacher/students/${studentId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: noteContent, severity: noteSeverity }),
      });

      const data = await res.json();
      if (data.ok) {
        setNoteContent("");
        setNoteSeverity("normal");
        fetchStudentDetail();
      }
    } catch (error) {
      console.error("Failed to add note:", error);
    } finally {
      setSubmittingNote(false);
    }
  };

  const handleEditNote = async (noteId: string) => {
    if (!editNoteContent.trim()) return;

    setSubmittingNote(true);
    try {
      const res = await fetch(`/api/in-class-teacher/students/${studentId}/notes`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ noteId, content: editNoteContent, severity: editNoteSeverity }),
      });

      const data = await res.json();
      if (data.ok) {
        setEditingNoteId(null);
        setEditNoteContent("");
        setEditNoteSeverity("normal");
        fetchStudentDetail();
      }
    } catch (error) {
      console.error("Failed to edit note:", error);
    } finally {
      setSubmittingNote(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    setDeletingNoteId(noteId);
    try {
      const res = await fetch(`/api/in-class-teacher/students/${studentId}/notes?noteId=${noteId}`, {
        method: "DELETE",
      });

      const data = await res.json();
      if (data.ok) {
        fetchStudentDetail();
      }
    } catch (error) {
      console.error("Failed to delete note:", error);
    } finally {
      setDeletingNoteId(null);
    }
  };

  const startEditNote = (note: NoteItem) => {
    setEditingNoteId(note.id);
    setEditNoteContent(note.content);
    setEditNoteSeverity(note.severity as "normal" | "attention" | "urgent");
  };

  const handleArchiveNotes = async () => {
    if (!archiveStartDate || !archiveEndDate) {
      setArchiveMessage({ type: "error", text: "请选择开始和结束日期" });
      return;
    }

    setArchiving(true);
    setArchiveMessage(null);

    try {
      const res = await fetch(`/api/in-class-teacher/students/${studentId}/notes/archive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startDate: archiveStartDate, endDate: archiveEndDate }),
      });

      const data = await res.json();
      if (data.ok) {
        setArchiveMessage({
          type: "success",
          text: data.archivedCount > 0
            ? `成功归档 ${data.archivedCount} 条笔记`
            : "该日期范围内没有可归档的笔记"
        });
        if (data.archivedCount > 0) {
          fetchStudentDetail();
          setArchiveStartDate("");
          setArchiveEndDate("");
        }
      } else {
        setArchiveMessage({ type: "error", text: data.error || "归档失败" });
      }
    } catch (error) {
      console.error("Failed to archive notes:", error);
      setArchiveMessage({ type: "error", text: "归档失败，请稍后重试" });
    } finally {
      setArchiving(false);
    }
  };

  const fetchArchivedNotes = async () => {
    try {
      const res = await fetch(`/api/in-class-teacher/students/${studentId}/notes/archive`);
      const data = await res.json();
      if (data.ok) {
        setArchivedNotes(data.archivedNotes || []);
      }
    } catch (error) {
      console.error("Failed to fetch archived notes:", error);
    }
  };

  const toggleArchivedNotes = () => {
    if (!showArchivedNotes) {
      fetchArchivedNotes();
    }
    setShowArchivedNotes(!showArchivedNotes);
  };

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: 48 }}>
        <div style={{ color: "var(--primary)", fontSize: 14, fontWeight: 700 }}>加载中...</div>
      </div>
    );
  }

  if (!student) {
    return (
      <div style={{ textAlign: "center", padding: 48 }}>
        <div style={{ color: "var(--muted)", fontSize: 14, fontWeight: 700 }}>学生不存在</div>
        <Link href="/in-class-teacher/students" className="link" style={{ marginTop: 16, display: "inline-block" }}>
          返回学生列表
        </Link>
      </div>
    );
  }

  const getMoodLabel = (mood: string) => {
    const labels: Record<string, { text: string; color: string }> = {
      happy: { text: "开心", color: "#16a34a" },
      okay: { text: "还好", color: "#8F9779" },
      neutral: { text: "一般", color: "#E5B151" },
      tired: { text: "疲惫", color: "#f59e0b" },
      sad: { text: "难过", color: "#B91C1C" },
    };
    return labels[mood] || { text: mood, color: "var(--muted)" };
  };

  const getDifficultyLabel = (difficulty: string) => {
    const labels: Record<string, { text: string; color: string }> = {
      easy: { text: "简单", color: "#16a34a" },
      moderate: { text: "适中", color: "#8F9779" },
      hard: { text: "困难", color: "#f59e0b" },
      very_hard: { text: "很难", color: "#B91C1C" },
    };
    return labels[difficulty] || { text: difficulty, color: "var(--muted)" };
  };

  const getSeverityStyle = (severity: string) => {
    const styles: Record<string, { bg: string; border: string; color: string }> = {
      normal: { bg: "var(--panel-2)", border: "var(--border)", color: "var(--muted)" },
      attention: { bg: "rgba(229, 177, 81, 0.1)", border: "rgba(229, 177, 81, 0.3)", color: "#C99A3D" },
      urgent: { bg: "rgba(185, 28, 28, 0.1)", border: "rgba(185, 28, 28, 0.3)", color: "#B91C1C" },
    };
    return styles[severity] || styles.normal;
  };

  return (
    <div>
      {/* 返回链接 */}
      <Link
        href="/in-class-teacher/dashboard"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          color: "var(--muted)",
          fontSize: 13,
          fontWeight: 700,
          textDecoration: "none",
          marginBottom: 16,
        }}
      >
        ← 返回班级概览
      </Link>

      {/* 学生信息卡片 */}
      <div className="card cardPad" style={{ marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{
              width: 56,
              height: 56,
              background: "var(--primary-soft-15)",
              borderRadius: 16,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 22,
              fontWeight: 900,
              color: "var(--primary)",
            }}>
              {(student.name ?? student.email ?? "?").charAt(0)}
            </div>
            <div>
              <div style={{ fontSize: 20, fontWeight: 900, color: "var(--navy-900)", marginBottom: 4 }}>
                {student.name || student.email}
              </div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)" }}>
                {student.email}
              </div>
              <div style={{ fontSize: 12, fontWeight: 600, color: "var(--muted)", marginTop: 2 }}>
                加入时间: {new Date(student.joinedAt).toLocaleDateString("zh-CN")}
              </div>
            </div>
          </div>
          <button
            onClick={() => setShowInviteModal(true)}
            className="btn btnPrimary"
            style={{ padding: "10px 20px" }}
          >
            邀请家长
          </button>
        </div>
      </div>

      {/* 统计卡片 */}
      {stats && (
        <div className="grid4" style={{ marginBottom: 20 }}>
          <div style={{
            background: "#ffffff",
            borderRadius: 14,
            padding: "14px 16px",
            border: "1px solid var(--border)",
            borderLeft: "4px solid #B91C1C",
          }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", marginBottom: 4 }}>未提交</div>
            <div style={{ fontSize: 24, fontWeight: 950, color: "#B91C1C" }}>{stats.pendingCount}</div>
          </div>
          <div style={{
            background: "#ffffff",
            borderRadius: 14,
            padding: "14px 16px",
            border: "1px solid var(--border)",
            borderLeft: "4px solid #E5B151",
          }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", marginBottom: 4 }}>待批改</div>
            <div style={{ fontSize: 24, fontWeight: 950, color: "#C99A3D" }}>{stats.submittedCount}</div>
          </div>
          <div style={{
            background: "#ffffff",
            borderRadius: 14,
            padding: "14px 16px",
            border: "1px solid var(--border)",
            borderLeft: "4px solid #8F9779",
          }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", marginBottom: 4 }}>已批改</div>
            <div style={{ fontSize: 24, fontWeight: 950, color: "#6B7355" }}>{stats.gradedCount}</div>
          </div>
          <div style={{
            background: "#ffffff",
            borderRadius: 14,
            padding: "14px 16px",
            border: "1px solid var(--border)",
            borderLeft: "4px solid #36454F",
          }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", marginBottom: 4 }}>平均分</div>
            <div style={{ fontSize: 24, fontWeight: 950, color: "#36454F" }}>
              {stats.averageScore !== null ? stats.averageScore : "-"}
            </div>
          </div>
        </div>
      )}

      {/* 成绩趋势图表 */}
      {gradeTrend.length > 0 && (
        <div className="card cardPad" style={{ marginBottom: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
            <div style={{ width: 4, height: 18, background: "var(--primary)", borderRadius: 2 }} />
            <h2 style={{ fontSize: 15, fontWeight: 900, color: "var(--navy-900)" }}>
              成绩变化趋势
            </h2>
          </div>

          {/* 简易折线图 */}
          <div style={{ position: "relative", height: 160, marginBottom: 12 }}>
            {/* Y轴标签 */}
            <div style={{
              position: "absolute",
              left: 0,
              top: 0,
              bottom: 20,
              width: 30,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              alignItems: "flex-end",
              paddingRight: 6,
            }}>
              <span style={{ fontSize: 10, fontWeight: 700, color: "var(--muted)" }}>100%</span>
              <span style={{ fontSize: 10, fontWeight: 700, color: "var(--muted)" }}>50%</span>
              <span style={{ fontSize: 10, fontWeight: 700, color: "var(--muted)" }}>0%</span>
            </div>

            {/* 图表区域 */}
            <div style={{
              position: "absolute",
              left: 36,
              right: 0,
              top: 0,
              bottom: 20,
              borderLeft: "1px solid var(--border)",
              borderBottom: "1px solid var(--border)",
            }}>
              {/* 网格线 */}
              <div style={{ position: "absolute", top: "50%", left: 0, right: 0, borderTop: "1px dashed var(--border)" }} />

              {/* 数据点和连线 */}
              <svg
                style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", overflow: "visible" }}
                preserveAspectRatio="none"
              >
                {/* 折线 */}
                <polyline
                  fill="none"
                  stroke="#E5B151"
                  strokeWidth="2"
                  points={gradeTrend.map((item, index) => {
                    const x = gradeTrend.length === 1 ? 50 : (index / (gradeTrend.length - 1)) * 100;
                    const y = 100 - item.percentage;
                    return `${x}%,${y}%`;
                  }).join(" ")}
                />
                {/* 数据点 */}
                {gradeTrend.map((item, index) => {
                  const x = gradeTrend.length === 1 ? 50 : (index / (gradeTrend.length - 1)) * 100;
                  const y = 100 - item.percentage;
                  return (
                    <circle
                      key={index}
                      cx={`${x}%`}
                      cy={`${y}%`}
                      r="5"
                      fill="#E5B151"
                      stroke="white"
                      strokeWidth="2"
                    />
                  );
                })}
              </svg>
            </div>
          </div>

          {/* 数据列表 */}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {gradeTrend.map((item, index) => (
              <div
                key={index}
                style={{
                  padding: "6px 10px",
                  background: "var(--panel-2)",
                  borderRadius: 8,
                  fontSize: 11,
                  fontWeight: 700,
                }}
                title={item.taskTitle}
              >
                <span style={{ color: "var(--muted)" }}>{item.date.slice(5)}</span>
                <span style={{ margin: "0 4px", color: "var(--border)" }}>|</span>
                <span style={{ color: "#E5B151", fontWeight: 900 }}>{item.percentage}%</span>
                <span style={{ color: "var(--muted)", marginLeft: 4 }}>({item.score}/{item.maxScore})</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* AI闪卡练习统计 */}
      <div className="card cardPad" style={{ marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
          <div style={{ width: 4, height: 18, background: "#8B5CF6", borderRadius: 2 }} />
          <h2 style={{ fontSize: 15, fontWeight: 900, color: "var(--navy-900)" }}>
            AI闪卡练习
          </h2>
        </div>

        {!flashcardStats || flashcardStats.totalSessions === 0 ? (
          <div style={{ textAlign: "center", padding: 30, color: "var(--muted)" }}>
            <div style={{ fontSize: 28, marginBottom: 8, fontWeight: 700 }}>---</div>
            <div style={{ fontSize: 13, fontWeight: 700 }}>暂无练习记录</div>
          </div>
        ) : (
          <div>
            {/* 统计概览 */}
            <div className="grid4" style={{ marginBottom: 16 }}>
              <div style={{
                background: "#ffffff",
                borderRadius: 14,
                padding: "12px 14px",
                border: "1px solid var(--border)",
                borderLeft: "4px solid #8B5CF6",
              }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", marginBottom: 4 }}>练习次数</div>
                <div style={{ fontSize: 22, fontWeight: 950, color: "#8B5CF6" }}>{flashcardStats.totalSessions}</div>
              </div>
              <div style={{
                background: "#ffffff",
                borderRadius: 14,
                padding: "12px 14px",
                border: "1px solid var(--border)",
                borderLeft: "4px solid #06b6d4",
              }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", marginBottom: 4 }}>答题总数</div>
                <div style={{ fontSize: 22, fontWeight: 950, color: "#06b6d4" }}>{flashcardStats.totalQuestions}</div>
              </div>
              <div style={{
                background: "#ffffff",
                borderRadius: 14,
                padding: "12px 14px",
                border: "1px solid var(--border)",
                borderLeft: "4px solid #16a34a",
              }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", marginBottom: 4 }}>正确数</div>
                <div style={{ fontSize: 22, fontWeight: 950, color: "#16a34a" }}>{flashcardStats.correctCount}</div>
              </div>
              <div style={{
                background: flashcardStats.accuracy >= 80
                  ? "rgba(22, 163, 74, 0.08)"
                  : flashcardStats.accuracy >= 60
                    ? "rgba(202, 138, 4, 0.08)"
                    : "rgba(220, 38, 38, 0.08)",
                borderRadius: 14,
                padding: "12px 14px",
                border: `1px solid ${
                  flashcardStats.accuracy >= 80
                    ? "rgba(22, 163, 74, 0.20)"
                    : flashcardStats.accuracy >= 60
                      ? "rgba(202, 138, 4, 0.20)"
                      : "rgba(220, 38, 38, 0.20)"
                }`,
                borderLeft: `4px solid ${
                  flashcardStats.accuracy >= 80
                    ? "#16a34a"
                    : flashcardStats.accuracy >= 60
                      ? "#ca8a04"
                      : "#dc2626"
                }`,
              }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", marginBottom: 4 }}>准确率</div>
                <div style={{
                  fontSize: 22,
                  fontWeight: 950,
                  color: flashcardStats.accuracy >= 80
                    ? "#16a34a"
                    : flashcardStats.accuracy >= 60
                      ? "#ca8a04"
                      : "#dc2626",
                }}>
                  {flashcardStats.accuracy}%
                </div>
              </div>
            </div>

            {/* 练习科目和难度 */}
            <div style={{ display: "flex", gap: 20, flexWrap: "wrap", marginBottom: 12 }}>
              {/* 练习科目 */}
              {flashcardStats.subjects.length > 0 && (
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", marginBottom: 6 }}>
                    练习科目:
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {flashcardStats.subjects.map((subject, idx) => (
                      <span
                        key={idx}
                        style={{
                          padding: "4px 10px",
                          borderRadius: 12,
                          background: "rgba(139, 92, 246, 0.1)",
                          color: "#8B5CF6",
                          fontSize: 11,
                          fontWeight: 800,
                        }}
                      >
                        {subject}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* 练习难度 */}
              {flashcardStats.difficulties && flashcardStats.difficulties.length > 0 && (
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", marginBottom: 6 }}>
                    练习难度:
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {flashcardStats.difficulties.map((difficulty, idx) => (
                      <span
                        key={idx}
                        style={{
                          padding: "4px 10px",
                          borderRadius: 12,
                          background: difficulty === "困难" ? "rgba(220, 38, 38, 0.10)" : difficulty === "中等" ? "rgba(202, 138, 4, 0.10)" : "rgba(22, 163, 74, 0.10)",
                          color: difficulty === "困难" ? "#dc2626" : difficulty === "中等" ? "#ca8a04" : "#16a34a",
                          fontSize: 11,
                          fontWeight: 800,
                        }}
                      >
                        {difficulty}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 最后练习时间 */}
            {flashcardStats.lastPractice && (
              <div style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)" }}>
                最后练习: {new Date(flashcardStats.lastPractice).toLocaleDateString("zh-CN", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 切换标签 */}
      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        {[
          { key: "pending", label: "未提交", count: pendingTasks.length, color: "#B91C1C" },
          { key: "submitted", label: "待批改", count: submittedTasks.length, color: "#E5B151" },
          { key: "graded", label: "已批改", count: gradedTasks.length, color: "#8F9779" },
          { key: "feedback", label: "反馈记录", count: feedbacks.length, color: "#36454F" },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as typeof activeTab)}
            style={{
              padding: "8px 16px",
              borderRadius: 10,
              border: activeTab === tab.key ? "none" : "1px solid var(--border)",
              background: activeTab === tab.key ? tab.color : "white",
              color: activeTab === tab.key ? "white" : "var(--muted)",
              fontSize: 13,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      {/* 任务列表 */}
      {(activeTab === "pending" || activeTab === "submitted" || activeTab === "graded") && (
        <div className="card">
          {(() => {
            const tasks = activeTab === "pending" ? pendingTasks
              : activeTab === "submitted" ? submittedTasks
              : gradedTasks;

            if (tasks.length === 0) {
              return (
                <div style={{ padding: 40, textAlign: "center", color: "var(--muted)", fontSize: 14 }}>
                  暂无任务
                </div>
              );
            }

            return tasks.map((task, index) => (
              <div
                key={task.id}
                style={{
                  padding: "14px 20px",
                  borderBottom: index < tasks.length - 1 ? "1px solid var(--border)" : "none",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 900, color: "var(--navy-900)", marginBottom: 4 }}>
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
                      {task.dueDate && (
                        <span style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)" }}>
                          截止: {new Date(task.dueDate).toLocaleDateString("zh-CN")}
                        </span>
                      )}
                    </div>
                  </div>
                  {task.submission?.score !== null && task.submission?.score !== undefined && (
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)" }}>得分</div>
                      <div style={{ fontSize: 18, fontWeight: 950, color: "var(--primary)" }}>
                        {task.submission.score}/{task.maxScore}
                      </div>
                    </div>
                  )}
                </div>
                {task.submission?.submittedAt && (
                  <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 8, flexWrap: "wrap" }}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
                      提交时间: {new Date(task.submission.submittedAt).toLocaleString("zh-CN")}
                    </span>
                    {task.submission.practiceTotal > 0 && (
                      <span
                        style={{
                          padding: "2px 8px",
                          borderRadius: 10,
                          background: task.submission.practiceAccuracy !== null && task.submission.practiceAccuracy >= 80
                            ? "rgba(22, 163, 74, 0.10)"
                            : task.submission.practiceAccuracy !== null && task.submission.practiceAccuracy >= 60
                              ? "rgba(202, 138, 4, 0.10)"
                              : "rgba(220, 38, 38, 0.10)",
                          color: task.submission.practiceAccuracy !== null && task.submission.practiceAccuracy >= 80
                            ? "#16a34a"
                            : task.submission.practiceAccuracy !== null && task.submission.practiceAccuracy >= 60
                              ? "#ca8a04"
                              : "#dc2626",
                          fontSize: 11,
                          fontWeight: 900,
                        }}
                      >
                        练习: {task.submission.practiceCorrect}/{task.submission.practiceTotal} ({task.submission.practiceAccuracy}%)
                      </span>
                    )}
                  </div>
                )}
              </div>
            ));
          })()}
        </div>
      )}

      {/* 反馈记录 - 只显示最近一次 */}
      {activeTab === "feedback" && (
        <div className="card">
          {feedbacks.length === 0 ? (
            <div style={{ padding: 40, textAlign: "center", color: "var(--muted)", fontSize: 14 }}>
              暂无反馈记录
            </div>
          ) : (() => {
            const fb = feedbacks[0]; // 只显示最近一次
            const moodInfo = getMoodLabel(fb.mood);
            const difficultyInfo = getDifficultyLabel(fb.difficulty);
            return (
              <div style={{ padding: "14px 20px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8, flexWrap: "wrap" }}>
                  <span style={{
                    padding: "4px 10px",
                    background: `${moodInfo.color}15`,
                    border: `1px solid ${moodInfo.color}30`,
                    borderRadius: 6,
                    fontSize: 12,
                    fontWeight: 800,
                    color: moodInfo.color,
                  }}>
                    心情: {moodInfo.text}
                  </span>
                  <span style={{
                    padding: "4px 10px",
                    background: `${difficultyInfo.color}15`,
                    border: `1px solid ${difficultyInfo.color}30`,
                    borderRadius: 6,
                    fontSize: 12,
                    fontWeight: 800,
                    color: difficultyInfo.color,
                  }}>
                    难度: {difficultyInfo.text}
                  </span>
                  {fb.selfScore !== null && (
                    <span style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)" }}>
                      自评: {fb.selfScore}/5
                    </span>
                  )}
                  <span style={{ fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
                    {fb.date}
                  </span>
                </div>
                {fb.notes && (
                  <div style={{ fontSize: 13, fontWeight: 600, color: "var(--navy-900)" }}>
                    {fb.notes}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* 教师笔记区域 */}
      <div className="card cardPad" style={{ marginTop: 20 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 4, height: 18, background: "var(--primary)", borderRadius: 2 }} />
            <h2 style={{ fontSize: 15, fontWeight: 900, color: "var(--navy-900)" }}>
              我的笔记 ({notes.length})
            </h2>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={toggleArchivedNotes}
              style={{
                padding: "6px 12px",
                borderRadius: 6,
                border: "1px solid var(--border)",
                background: showArchivedNotes ? "var(--panel-2)" : "white",
                color: "var(--muted)",
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {showArchivedNotes ? "隐藏归档" : "查看归档"}
            </button>
            <button
              onClick={() => setShowArchivePanel(!showArchivePanel)}
              style={{
                padding: "6px 12px",
                borderRadius: 6,
                border: showArchivePanel ? "none" : "1px solid var(--border)",
                background: showArchivePanel ? "var(--primary)" : "white",
                color: showArchivePanel ? "white" : "var(--muted)",
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              归档笔记
            </button>
          </div>
        </div>

        {/* 归档面板 */}
        {showArchivePanel && (
          <div style={{
            padding: 14,
            background: "rgba(229, 177, 81, 0.1)",
            border: "1px solid rgba(229, 177, 81, 0.3)",
            borderRadius: 12,
            marginBottom: 16,
          }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "var(--navy-900)", marginBottom: 10 }}>
              选择日期范围进行归档
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>从</span>
                <input
                  type="date"
                  value={archiveStartDate}
                  onChange={(e) => setArchiveStartDate(e.target.value)}
                  className="input"
                  style={{ padding: "6px 10px", fontSize: 12 }}
                />
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>到</span>
                <input
                  type="date"
                  value={archiveEndDate}
                  onChange={(e) => setArchiveEndDate(e.target.value)}
                  className="input"
                  style={{ padding: "6px 10px", fontSize: 12 }}
                />
              </div>
              <button
                onClick={handleArchiveNotes}
                disabled={archiving || !archiveStartDate || !archiveEndDate}
                style={{
                  padding: "6px 14px",
                  borderRadius: 6,
                  border: "none",
                  background: "#E5B151",
                  color: "white",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: archiving || !archiveStartDate || !archiveEndDate ? "not-allowed" : "pointer",
                  opacity: archiving || !archiveStartDate || !archiveEndDate ? 0.6 : 1,
                }}
              >
                {archiving ? "归档中..." : "确认归档"}
              </button>
            </div>
            {archiveMessage && (
              <div style={{
                marginTop: 10,
                padding: "6px 10px",
                borderRadius: 6,
                background: archiveMessage.type === "success" ? "rgba(143, 151, 121, 0.15)" : "rgba(185, 28, 28, 0.1)",
                color: archiveMessage.type === "success" ? "#6B7355" : "#B91C1C",
                fontSize: 12,
                fontWeight: 700,
              }}>
                {archiveMessage.text}
              </div>
            )}
          </div>
        )}

        {/* 已归档的笔记 */}
        {showArchivedNotes && (
          <div style={{
            marginBottom: 16,
            padding: 14,
            background: "var(--panel-2)",
            borderRadius: 12,
            borderLeft: "3px solid var(--muted)",
          }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: "var(--muted)", marginBottom: 10 }}>
              已归档笔记 ({archivedNotes.length})
            </div>
            {archivedNotes.length === 0 ? (
              <div style={{ fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
                暂无归档笔记
              </div>
            ) : (
              <div style={{ display: "grid", gap: 8 }}>
                {archivedNotes.map((note) => {
                  const severityStyle = getSeverityStyle(note.severity);
                  return (
                    <div
                      key={note.id}
                      style={{
                        padding: 10,
                        background: "white",
                        border: `1px solid ${severityStyle.border}`,
                        borderRadius: 8,
                        opacity: 0.8,
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                        <span style={{
                          fontSize: 10,
                          fontWeight: 800,
                          color: severityStyle.color,
                        }}>
                          {note.severity === "urgent" ? "紧急" : note.severity === "attention" ? "关注" : "普通"}
                        </span>
                        <span style={{ fontSize: 10, fontWeight: 600, color: "var(--muted)" }}>
                          {new Date(note.createdAt).toLocaleDateString("zh-CN")}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 600, color: "var(--navy-900)" }}>
                        {note.content}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 添加笔记表单 */}
        <div style={{
          padding: 14,
          background: "var(--panel-2)",
          borderRadius: 12,
          marginBottom: 16,
        }}>
          <textarea
            value={noteContent}
            onChange={(e) => setNoteContent(e.target.value)}
            placeholder="写下您的观察或记录..."
            className="input"
            style={{
              width: "100%",
              minHeight: 70,
              resize: "vertical",
              marginBottom: 10,
            }}
          />
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)" }}>程度:</span>
              {[
                { key: "normal", label: "普通" },
                { key: "attention", label: "关注" },
                { key: "urgent", label: "紧急" },
              ].map((s) => (
                <button
                  key={s.key}
                  onClick={() => setNoteSeverity(s.key as typeof noteSeverity)}
                  style={{
                    padding: "4px 10px",
                    borderRadius: 6,
                    border: noteSeverity === s.key ? "none" : "1px solid var(--border)",
                    background: noteSeverity === s.key ? getSeverityStyle(s.key).color : "white",
                    color: noteSeverity === s.key ? "white" : "var(--muted)",
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <button
              onClick={handleAddNote}
              disabled={submittingNote || !noteContent.trim()}
              className="btn btnPrimarySolid"
              style={{
                padding: "8px 16px",
                fontSize: 13,
                opacity: submittingNote || !noteContent.trim() ? 0.6 : 1,
              }}
            >
              {submittingNote ? "保存中..." : "保存笔记"}
            </button>
          </div>
        </div>

        {/* 笔记列表 */}
        {notes.length === 0 ? (
          <div style={{ padding: 20, textAlign: "center", color: "var(--muted)", fontSize: 13 }}>
            暂无笔记
          </div>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            {notes.map((note) => {
              const severityStyle = getSeverityStyle(note.severity);
              const isEditing = editingNoteId === note.id;

              if (isEditing) {
                return (
                  <div
                    key={note.id}
                    style={{
                      padding: 14,
                      background: "var(--panel-2)",
                      border: "2px solid var(--primary)",
                      borderRadius: 10,
                    }}
                  >
                    <textarea
                      value={editNoteContent}
                      onChange={(e) => setEditNoteContent(e.target.value)}
                      className="input"
                      style={{
                        width: "100%",
                        minHeight: 60,
                        resize: "vertical",
                        marginBottom: 10,
                      }}
                    />
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)" }}>程度:</span>
                        {[
                          { key: "normal", label: "普通" },
                          { key: "attention", label: "关注" },
                          { key: "urgent", label: "紧急" },
                        ].map((s) => (
                          <button
                            key={s.key}
                            onClick={() => setEditNoteSeverity(s.key as typeof editNoteSeverity)}
                            style={{
                              padding: "3px 8px",
                              borderRadius: 6,
                              border: editNoteSeverity === s.key ? "none" : "1px solid var(--border)",
                              background: editNoteSeverity === s.key ? getSeverityStyle(s.key).color : "white",
                              color: editNoteSeverity === s.key ? "white" : "var(--muted)",
                              fontSize: 11,
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          onClick={() => {
                            setEditingNoteId(null);
                            setEditNoteContent("");
                          }}
                          style={{
                            padding: "6px 12px",
                            borderRadius: 6,
                            border: "1px solid var(--border)",
                            background: "white",
                            color: "var(--muted)",
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          取消
                        </button>
                        <button
                          onClick={() => handleEditNote(note.id)}
                          disabled={submittingNote || !editNoteContent.trim()}
                          style={{
                            padding: "6px 12px",
                            borderRadius: 6,
                            border: "none",
                            background: "var(--primary)",
                            color: "white",
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: submittingNote ? "not-allowed" : "pointer",
                            opacity: submittingNote || !editNoteContent.trim() ? 0.6 : 1,
                          }}
                        >
                          {submittingNote ? "保存中..." : "保存"}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={note.id}
                  style={{
                    padding: 12,
                    background: severityStyle.bg,
                    border: `1px solid ${severityStyle.border}`,
                    borderRadius: 10,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{
                        fontSize: 11,
                        fontWeight: 800,
                        color: severityStyle.color,
                        textTransform: "uppercase",
                      }}>
                        {note.severity === "urgent" ? "紧急" : note.severity === "attention" ? "关注" : "普通"}
                      </span>
                      <span style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)" }}>
                        {new Date(note.createdAt).toLocaleString("zh-CN")}
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button
                        onClick={() => startEditNote(note)}
                        style={{
                          padding: "3px 8px",
                          borderRadius: 4,
                          border: "1px solid var(--border)",
                          background: "white",
                          color: "var(--muted)",
                          fontSize: 11,
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        编辑
                      </button>
                      <button
                        onClick={() => handleDeleteNote(note.id)}
                        disabled={deletingNoteId === note.id}
                        style={{
                          padding: "3px 8px",
                          borderRadius: 4,
                          border: "1px solid #FECACA",
                          background: "#FEF2F2",
                          color: "#B91C1C",
                          fontSize: 11,
                          fontWeight: 700,
                          cursor: deletingNoteId === note.id ? "not-allowed" : "pointer",
                          opacity: deletingNoteId === note.id ? 0.6 : 1,
                        }}
                      >
                        {deletingNoteId === note.id ? "删除中..." : "删除"}
                      </button>
                    </div>
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "var(--navy-900)" }}>
                    {note.content}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 家长邀请弹窗 */}
      {showInviteModal && (
        <ParentInviteModal
          studentId={studentId}
          studentName={student.name || student.email}
          onClose={() => setShowInviteModal(false)}
          apiBase="/api/in-class-teacher"
          themeColor="#E5B151"
        />
      )}
    </div>
  );
}
