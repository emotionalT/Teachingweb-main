"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ROLE_COLORS, COMMON_COLORS } from "@/lib/colors";

const THEME = ROLE_COLORS.TASK_TEACHER;

type PracticeSessionInfo = {
  id: string;
  questionSetName: string;
  totalQuestions: number;
  correct: number;
  correctRate: number;
  completedAt: string | null;
};

type SectionProgress = {
  id: string;
  name: string;
  description: string | null;
  module: { id: string; name: string };
  course: { id: string; name: string; subject: string | null };
  progress: {
    totalActiveSeconds: number;
    totalActiveMinutes: number;
    coverageBuckets: number[];
    coverageRate: number;
    readingCompleted: boolean;
    readingCompletedAt: string | null;
    practiceCompleted: boolean;
    practiceCompletedAt: string | null;
    practiceAttemptCount: number;
    lastPracticeCorrectRate: number | null;
    sectionCompleted: boolean;
    sectionCompletedAt: string | null;
    lastActivity: string | null;
  };
  practiceSessions: PracticeSessionInfo[];
};

type CourseWithModules = {
  id: string;
  name: string;
  subject: string | null;
  modules: {
    id: string;
    name: string;
    sections: SectionProgress[];
  }[];
};

type StudentStats = {
  totalSections: number;
  startedSections: number;
  completedSections: number;
  completionRate: number;
  totalActiveSeconds: number;
  totalActiveMinutes: number;
};

export default function StudentProgressDetailPage() {
  const params = useParams<{ id: string; studentId: string }>();
  const classId = params?.id;
  const studentId = params?.studentId;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [className, setClassName] = useState("");
  const [student, setStudent] = useState<{ id: string; name: string | null; email: string } | null>(null);
  const [stats, setStats] = useState<StudentStats | null>(null);
  const [courses, setCourses] = useState<CourseWithModules[]>([]);
  const [expandedCourses, setExpandedCourses] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!classId || !studentId) return;
    loadProgress();
  }, [classId, studentId]);

  async function loadProgress() {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/teacher/classes/${classId}/self-study-progress/${studentId}`);
      const data = await res.json();

      if (!res.ok || !data.ok) {
        setError(data.error || "加载学生进度失败");
        return;
      }

      setClassName(data.class.name);
      setStudent(data.student);
      setStats(data.stats);
      setCourses(data.courses);
      // Expand all courses by default
      setExpandedCourses(new Set(data.courses.map((c: CourseWithModules) => c.id)));
    } catch (err) {
      setError("加载进度数据失败");
    } finally {
      setLoading(false);
    }
  }

  function formatTime(seconds: number): string {
    if (seconds < 60) return `${seconds}秒`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}分钟`;
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}小时${remainingMinutes}分钟`;
  }

  function formatDate(dateStr: string | null): string {
    if (!dateStr) return "-";
    return new Date(dateStr).toLocaleDateString() + " " +
      new Date(dateStr).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  function toggleCourse(courseId: string) {
    const newExpanded = new Set(expandedCourses);
    if (newExpanded.has(courseId)) {
      newExpanded.delete(courseId);
    } else {
      newExpanded.add(courseId);
    }
    setExpandedCourses(newExpanded);
  }

  function getStatusBadge(section: SectionProgress) {
    if (section.progress.sectionCompleted) {
      return (
        <span style={{
          padding: "2px 8px",
          background: "#059669",
          color: "white",
          borderRadius: 4,
          fontSize: 11,
          fontWeight: 900
        }}>
          已完成
        </span>
      );
    }
    if (section.progress.readingCompleted) {
      return (
        <span style={{
          padding: "2px 8px",
          background: "#d97706",
          color: "white",
          borderRadius: 4,
          fontSize: 11,
          fontWeight: 900
        }}>
          阅读完成
        </span>
      );
    }
    if (section.progress.totalActiveSeconds > 0) {
      return (
        <span style={{
          padding: "2px 8px",
          background: "#f59e0b",
          color: "white",
          borderRadius: 4,
          fontSize: 11,
          fontWeight: 900
        }}>
          学习中
        </span>
      );
    }
    return (
      <span style={{
        padding: "2px 8px",
        background: COMMON_COLORS.textMuted as string,
        color: "white",
        borderRadius: 4,
        fontSize: 11,
        fontWeight: 900
      }}>
        未开始
      </span>
    );
  }

  if (loading) {
    return (
      <div style={{ padding: 32, color: COMMON_COLORS.textMuted }}>
        加载中...
      </div>
    );
  }

  return (
    <div style={{ padding: 32, maxWidth: 1200, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <Link
          href={`/teacher/class/${classId}/self-study-progress`}
          style={{ color: THEME.primary, textDecoration: "none", fontSize: 14, fontWeight: 700 }}
        >
          &larr; 返回进度监控
        </Link>
        <h1 style={{ margin: "16px 0 8px", color: COMMON_COLORS.textStrong, fontSize: 24, fontWeight: 900 }}>
          {student?.name || "学生"}的学习进度
        </h1>
        <p style={{ color: COMMON_COLORS.textMuted, margin: 0, fontWeight: 700 }}>
          {student?.email} &bull; {className}
        </p>
      </div>

      {/* Error */}
      {error && (
        <div style={{
          padding: 12,
          marginBottom: 16,
          background: "#fef2f2",
          border: "1px solid #fecaca",
          borderRadius: 8,
          color: "#dc2626",
          fontWeight: 700
        }}>
          {error}
        </div>
      )}

      {/* Stats Overview */}
      {stats && (
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          gap: 16,
          marginBottom: 24
        }}>
          <div style={{
            background: "white",
            border: `1px solid ${COMMON_COLORS.border}`,
            borderRadius: 12,
            padding: 20,
            boxShadow: COMMON_COLORS.shadowCard
          }}>
            <div style={{ fontSize: 13, color: COMMON_COLORS.textMuted, marginBottom: 4, fontWeight: 700 }}>
              完成率
            </div>
            <div style={{ fontSize: 28, fontWeight: 900, color: "#059669" }}>
              {(stats.completionRate * 100).toFixed(0)}%
            </div>
          </div>
          <div style={{
            background: "white",
            border: `1px solid ${COMMON_COLORS.border}`,
            borderRadius: 12,
            padding: 20,
            boxShadow: COMMON_COLORS.shadowCard
          }}>
            <div style={{ fontSize: 13, color: COMMON_COLORS.textMuted, marginBottom: 4, fontWeight: 700 }}>
              已完成章节
            </div>
            <div style={{ fontSize: 28, fontWeight: 900, color: COMMON_COLORS.textStrong }}>
              {stats.completedSections}
              <span style={{ fontSize: 14, fontWeight: 700, color: COMMON_COLORS.textMuted }}>
                {" "}/ {stats.totalSections}
              </span>
            </div>
          </div>
          <div style={{
            background: "white",
            border: `1px solid ${COMMON_COLORS.border}`,
            borderRadius: 12,
            padding: 20,
            boxShadow: COMMON_COLORS.shadowCard
          }}>
            <div style={{ fontSize: 13, color: COMMON_COLORS.textMuted, marginBottom: 4, fontWeight: 700 }}>
              已开始
            </div>
            <div style={{ fontSize: 28, fontWeight: 900, color: COMMON_COLORS.textStrong }}>
              {stats.startedSections}
            </div>
          </div>
          <div style={{
            background: "white",
            border: `1px solid ${COMMON_COLORS.border}`,
            borderRadius: 12,
            padding: 20,
            boxShadow: COMMON_COLORS.shadowCard
          }}>
            <div style={{ fontSize: 13, color: COMMON_COLORS.textMuted, marginBottom: 4, fontWeight: 700 }}>
              学习时长
            </div>
            <div style={{ fontSize: 28, fontWeight: 900, color: COMMON_COLORS.textStrong }}>
              {formatTime(stats.totalActiveSeconds)}
            </div>
          </div>
        </div>
      )}

      {/* Section Progress by Course */}
      {courses.map(course => (
        <div key={course.id} style={{
          background: "white",
          border: `1px solid ${COMMON_COLORS.border}`,
          borderRadius: 12,
          marginBottom: 16,
          overflow: "hidden",
          boxShadow: COMMON_COLORS.shadowCard
        }}>
          <div
            onClick={() => toggleCourse(course.id)}
            style={{
              padding: "16px 20px",
              background: COMMON_COLORS.pageBackground,
              borderBottom: expandedCourses.has(course.id) ? `1px solid ${COMMON_COLORS.border}` : "none",
              cursor: "pointer",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center"
            }}
          >
            <div>
              <span style={{ fontWeight: 900, color: COMMON_COLORS.textStrong }}>
                {course.name}
              </span>
              {course.subject && (
                <span style={{ color: COMMON_COLORS.textMuted, marginLeft: 8, fontWeight: 700 }}>
                  - {course.subject}
                </span>
              )}
            </div>
            <span style={{ color: COMMON_COLORS.textMuted }}>
              {expandedCourses.has(course.id) ? "▼" : "▶"}
            </span>
          </div>

          {expandedCourses.has(course.id) && course.modules.map(module => (
            <div key={module.id}>
              <div style={{
                padding: "12px 20px",
                background: THEME.primaryBg,
                fontWeight: 900,
                color: THEME.primary,
                fontSize: 14
              }}>
                {module.name}
              </div>
              {module.sections.map((section, idx) => (
                <div key={section.id} style={{
                  padding: "16px 20px",
                  borderBottom: idx < module.sections.length - 1 ? `1px solid ${COMMON_COLORS.border}` : "none",
                  display: "grid",
                  gridTemplateColumns: "1fr auto",
                  gap: 16,
                  alignItems: "start"
                }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                      <span style={{ fontWeight: 900, color: COMMON_COLORS.textStrong }}>
                        {section.name}
                      </span>
                      {getStatusBadge(section)}
                    </div>
                    {section.description && (
                      <div style={{ fontSize: 13, color: COMMON_COLORS.textMuted, marginBottom: 8, fontWeight: 700 }}>
                        {section.description}
                      </div>
                    )}
                    <div style={{ display: "flex", gap: 16, fontSize: 13, color: COMMON_COLORS.text, fontWeight: 700 }}>
                      <span>
                        <strong>阅读：</strong>
                        {(section.progress.coverageRate * 100).toFixed(0)}% 覆盖率，
                        {formatTime(section.progress.totalActiveSeconds)}
                      </span>
                      {section.progress.readingCompletedAt && (
                        <span style={{ color: "#059669" }}>
                          ✓ {formatDate(section.progress.readingCompletedAt)}
                        </span>
                      )}
                    </div>
                    {section.practiceSessions && section.practiceSessions.length > 0 && (
                      <div style={{ marginTop: 8 }}>
                        <div style={{ fontSize: 13, color: COMMON_COLORS.text, fontWeight: 900, marginBottom: 6 }}>
                          练习：
                        </div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                          {section.practiceSessions.map((session) => (
                            <div key={session.id} style={{
                              display: "inline-flex",
                              gap: 6,
                              alignItems: "center",
                              fontSize: 12,
                              fontWeight: 700,
                              padding: "4px 10px",
                              background: session.correctRate >= 0.6 ? "rgba(5, 150, 105, 0.1)" : "rgba(245, 158, 11, 0.1)",
                              borderRadius: 4
                            }}>
                              <span style={{ color: COMMON_COLORS.textMuted }}>
                                {session.questionSetName}
                              </span>
                              <span style={{
                                color: session.correctRate >= 0.6 ? "#059669" : "#d97706",
                                fontWeight: 900
                              }}>
                                {(session.correctRate * 100).toFixed(0)}%
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {section.progress.practiceAttemptCount > 0 && (!section.practiceSessions || section.practiceSessions.length === 0) && (
                      <div style={{ display: "flex", gap: 16, fontSize: 13, color: COMMON_COLORS.text, marginTop: 4, fontWeight: 700 }}>
                        <span>
                          <strong>练习：</strong>
                          {section.progress.practiceAttemptCount} 次尝试，
                          {section.progress.lastPracticeCorrectRate
                            ? `${(section.progress.lastPracticeCorrectRate * 100).toFixed(0)}% 正确率`
                            : "无数据"
                          }
                        </span>
                        {section.progress.practiceCompletedAt && (
                          <span style={{ color: "#059669" }}>
                            ✓ {formatDate(section.progress.practiceCompletedAt)}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <div style={{ textAlign: "right" }}>
                    {/* Coverage visualization */}
                    <div style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(10, 1fr)",
                      gap: 2,
                      marginBottom: 4
                    }}>
                      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(bucket => (
                        <div
                          key={bucket}
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: 2,
                            background: section.progress.coverageBuckets.includes(bucket)
                              ? "#059669"
                              : COMMON_COLORS.pageBackground
                          }}
                        />
                      ))}
                    </div>
                    <div style={{ fontSize: 11, color: COMMON_COLORS.textMuted, fontWeight: 700 }}>
                      最后活动：{section.progress.lastActivity
                        ? new Date(section.progress.lastActivity).toLocaleDateString()
                        : "从未"}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      ))}

      {/* Empty State */}
      {courses.length === 0 && (
        <div style={{
          background: COMMON_COLORS.pageBackground,
          border: `1px solid ${COMMON_COLORS.border}`,
          borderRadius: 12,
          padding: 48,
          textAlign: "center"
        }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>-</div>
          <h3 style={{ margin: "0 0 8px", color: COMMON_COLORS.textStrong, fontWeight: 900 }}>
            暂无学习内容
          </h3>
          <p style={{ margin: 0, color: COMMON_COLORS.textMuted, fontWeight: 700 }}>
            此班级尚未配置学习范围。
          </p>
        </div>
      )}
    </div>
  );
}
