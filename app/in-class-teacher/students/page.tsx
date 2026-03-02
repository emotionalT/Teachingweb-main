"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ParentInviteModal from "@/app/teacher/components/ParentInviteModal";
import TeacherAIStatsPage from "@/app/components/TeacherAIStatsPage";
import TeacherOnlineStatsPage from "@/app/components/TeacherOnlineStatsPage";

interface Student {
  id: string;
  name: string;
  email: string;
  lastActive: string | null;
  noteCount: number;
}

export default function StudentsPage() {
  const router = useRouter();
  const [students, setStudents] = useState<Student[]>([]);
  const [className, setClassName] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedStudent, setSelectedStudent] = useState<string | null>(null);
  const [noteContent, setNoteContent] = useState("");
  const [noteSeverity, setNoteSeverity] = useState<"normal" | "attention" | "urgent">("normal");
  const [submitting, setSubmitting] = useState(false);
  const [inviteStudent, setInviteStudent] = useState<Student | null>(null);

  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    try {
      const res = await fetch("/api/in-class-teacher/students");
      const data = await res.json();
      if (data.ok) {
        setStudents(data.students);
        setClassName(data.className);
      }
    } catch (error) {
      console.error("Failed to fetch students:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddNote = async (studentId: string) => {
    if (!noteContent.trim()) return;

    setSubmitting(true);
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
        setSelectedStudent(null);
        fetchStudents();
      }
    } catch (error) {
      console.error("Failed to add note:", error);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: 48 }}>
        <div style={{ color: "var(--primary)", fontSize: 14, fontWeight: 700 }}>加载中...</div>
      </div>
    );
  }

  return (
    <div>
      {/* 页面标题 */}
      <div className="pageHeader">
        <div>
          <h1 className="pageTitle">学生管理</h1>
          <p className="pageSubtitle">{className} - 共 {students.length} 名学生</p>
        </div>
      </div>

      <div className="card">
        {students.length === 0 ? (
          <div style={{
            padding: 48,
            textAlign: "center",
            color: "var(--muted)",
            fontSize: 14,
            fontWeight: 600,
          }}>
            班级中暂无学生
          </div>
        ) : (
          <div>
            {students.map((student, index) => (
              <div
                key={student.id}
                style={{
                  padding: "16px 20px",
                  borderBottom: index < students.length - 1 ? "1px solid var(--border)" : "none",
                  cursor: "pointer",
                  transition: "background 0.15s",
                }}
                onClick={() => router.push(`/in-class-teacher/students/${student.id}`)}
                onMouseOver={(e) => (e.currentTarget.style.background = "var(--panel)")}
                onMouseOut={(e) => (e.currentTarget.style.background = "transparent")}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    <div style={{
                      width: 42,
                      height: 42,
                      background: "var(--primary-soft-15)",
                      borderRadius: 12,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 16,
                      fontWeight: 900,
                      color: "var(--primary)",
                    }}>
                      {(student.name ?? student.email ?? "?").charAt(0)}
                    </div>
                    <div>
                      <div
                        style={{
                          fontSize: 14,
                          fontWeight: 800,
                          color: "var(--navy-900)",
                        }}
                      >
                        {student.name || student.email}
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
                        {student.email}
                      </div>
                      {student.lastActive && (
                        <div style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)", marginTop: 2 }}>
                          最后活跃: {new Date(student.lastActive).toLocaleDateString("zh-CN")}
                        </div>
                      )}
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }} onClick={(e) => e.stopPropagation()}>
                    {student.noteCount > 0 && (
                      <span style={{
                        padding: "4px 10px",
                        fontSize: 11,
                        fontWeight: 800,
                        background: "var(--primary-soft-15)",
                        color: "var(--primary)",
                        borderRadius: 6,
                      }}>
                        {student.noteCount} 条记录
                      </span>
                    )}
                    <button
                      onClick={() => setInviteStudent(student)}
                      style={{
                        padding: "8px 14px",
                        fontSize: 12,
                        fontWeight: 800,
                        border: "1px solid var(--border)",
                        borderRadius: 8,
                        background: "white",
                        color: "var(--primary)",
                        cursor: "pointer",
                        transition: "all 0.15s",
                      }}
                    >
                      邀请家长
                    </button>
                    <button
                      onClick={() => setSelectedStudent(selectedStudent === student.id ? null : student.id)}
                      className="btn btnPrimary"
                      style={{ padding: "8px 14px", fontSize: 12 }}
                    >
                      {selectedStudent === student.id ? "取消" : "添加记录"}
                    </button>
                  </div>
                </div>

                {/* 记录表单 */}
                {selectedStudent === student.id && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      marginTop: 16,
                      padding: 16,
                      background: "var(--panel)",
                      borderRadius: 12,
                      borderLeft: "3px solid var(--primary)",
                    }}
                  >
                    <textarea
                      value={noteContent}
                      onChange={(e) => setNoteContent(e.target.value)}
                      placeholder="写下您的观察或记录..."
                      className="input"
                      style={{
                        width: "100%",
                        minHeight: 80,
                        resize: "vertical",
                        marginBottom: 12,
                      }}
                    />
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--muted)" }}>
                          严重程度:
                        </span>
                        <select
                          value={noteSeverity}
                          onChange={(e) => setNoteSeverity(e.target.value as typeof noteSeverity)}
                          className="input"
                          style={{ padding: "6px 12px", fontSize: 13 }}
                        >
                          <option value="normal">普通</option>
                          <option value="attention">需关注</option>
                          <option value="urgent">紧急</option>
                        </select>
                      </div>
                      <button
                        onClick={() => handleAddNote(student.id)}
                        disabled={submitting || !noteContent.trim()}
                        className="btn btnPrimary"
                        style={{
                          padding: "10px 20px",
                          fontSize: 13,
                          opacity: submitting || !noteContent.trim() ? 0.6 : 1,
                        }}
                      >
                        {submitting ? "保存中..." : "保存记录"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* AI / 在线统计 — 仅在有班级学生时显示 */}
      {students.length > 0 && (
        <>
          <div style={{ marginTop: 20 }}>
            <TeacherAIStatsPage variant="in_class_teacher" />
          </div>
          <div style={{ marginTop: 20 }}>
            <TeacherOnlineStatsPage variant="in_class_teacher" />
          </div>
        </>
      )}

      {inviteStudent && (
        <ParentInviteModal
          studentId={inviteStudent.id}
          studentName={inviteStudent.name}
          onClose={() => setInviteStudent(null)}
          apiBase="/api/in-class-teacher"
          themeColor="#E5B151"
        />
      )}
    </div>
  );
}
