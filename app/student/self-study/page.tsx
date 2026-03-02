"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import "./self-study.css";

type Section = {
  id: string;
  name: string;
  description: string | null;
  contentBlockCount: number;
  module: { id: string; name: string };
  course: { id: string; name: string; subject: string | null };
  progress: {
    readingCompleted: boolean;
    practiceCompleted: boolean;
    sectionCompleted: boolean;
    totalActiveSeconds: number;
    coverageRate: number;
  };
};

type CourseWithModules = {
  id: string;
  name: string;
  subject: string | null;
  modules: {
    id: string;
    name: string;
    sections: Section[];
  }[];
};

type Summary = {
  totalSections: number;
  completedSections: number;
  completionRate: number;
};

function getSectionStatusClass(section: Section) {
  if (section.progress.sectionCompleted) return "completed";
  if (section.progress.readingCompleted) return "in-progress";
  if (section.progress.totalActiveSeconds > 0) return "in-progress";
  return "not-started";
}

function getSectionLabel(section: Section) {
  if (section.progress.sectionCompleted) return "已完成";
  if (section.progress.readingCompleted) return "阅读完成";
  if (section.progress.totalActiveSeconds > 0) return "学习中";
  return "未开始";
}

function formatTime(seconds: number): string {
  if (seconds < 60) return `${seconds}秒`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}分钟`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}小时${remainingMinutes}分钟`;
}

function countByStatus(courses: CourseWithModules[]) {
  let notStarted = 0, inProgress = 0, completed = 0;
  for (const c of courses) {
    for (const m of c.modules) {
      for (const s of m.sections) {
        if (s.progress.sectionCompleted) completed++;
        else if (s.progress.totalActiveSeconds > 0 || s.progress.readingCompleted) inProgress++;
        else notStarted++;
      }
    }
  }
  return { notStarted, inProgress, completed };
}

function countCompleted(course: CourseWithModules) {
  let total = 0, done = 0;
  for (const m of course.modules) {
    for (const s of m.sections) {
      total++;
      if (s.progress.sectionCompleted) done++;
    }
  }
  return { total, done };
}

export default function SelfStudyPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [className, setClassName] = useState("");
  const [courses, setCourses] = useState<CourseWithModules[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [expandedCourses, setExpandedCourses] = useState<Set<string>>(new Set());

  useEffect(() => {
    loadSections();
  }, []);

  async function loadSections() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/student/self-study/sections");
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.message || data.error || "加载学习内容失败");
        return;
      }
      setClassName(data.class?.name || "");
      setCourses(data.courses || []);
      setSummary(data.summary);
      setExpandedCourses(new Set((data.courses || []).map((c: CourseWithModules) => c.id)));
    } catch {
      setError("加载学习内容失败");
    } finally {
      setLoading(false);
    }
  }

  function toggleCourse(courseId: string) {
    const next = new Set(expandedCourses);
    if (next.has(courseId)) next.delete(courseId);
    else next.add(courseId);
    setExpandedCourses(next);
  }

  if (loading) {
    return <div className="ss-loading">加载中...</div>;
  }

  if (error && courses.length === 0) {
    return (
      <div>
        <div className="ss-page-header">
          <h1 className="ss-page-title">自主学习</h1>
        </div>
        <div className="ss-warning-card">
          <div className="ss-warning-title">暂无可学习内容</div>
          <p className="ss-warning-text">{error}</p>
        </div>
      </div>
    );
  }

  const pct = summary ? summary.completionRate : 0;
  const ringOffset = 163.36 * (1 - pct);
  const stats = countByStatus(courses);

  return (
    <div>
      {/* Header */}
      <div className="ss-page-header">
        <div className="ss-page-header-top">
          <div>
            <h1 className="ss-page-title">自主学习</h1>
            <p className="ss-page-desc">按照课程大纲自主学习，掌握每一个知识点</p>
          </div>
          {className && <span className="ss-class-badge">当前班级：{className}</span>}
        </div>
      </div>

      {/* Progress Card */}
      {summary && (
        <div className="ss-progress-card">
          <div className="ss-progress-ring-wrap">
            <svg viewBox="0 0 72 72">
              <circle className="ss-ring-bg" cx="36" cy="36" r="26" />
              <circle
                className="ss-ring-fill"
                cx="36" cy="36" r="26"
                style={{ strokeDashoffset: ringOffset }}
              />
            </svg>
            <div className="ss-ring-label">{(pct * 100).toFixed(0)}%</div>
          </div>
          <div className="ss-progress-info">
            <div className="ss-progress-title">学习进度</div>
            <div className="ss-progress-detail">
              已完成 {summary.completedSections} / {summary.totalSections} 个章节
            </div>
            <div className="ss-progress-bar-bg">
              <div className="ss-progress-bar-fill" style={{ width: `${pct * 100}%` }} />
            </div>
            <div className="ss-progress-stats">
              <span className="ss-progress-stat">未开始 <span>{stats.notStarted}</span></span>
              <span className="ss-progress-stat">学习中 <span>{stats.inProgress}</span></span>
              <span className="ss-progress-stat">已完成 <span>{stats.completed}</span></span>
            </div>
          </div>
        </div>
      )}

      {/* Course List */}
      {courses.map((course) => {
        const isOpen = expandedCourses.has(course.id);
        const { total, done } = countCompleted(course);
        return (
          <div key={course.id} className="ss-course-group">
            <div className="ss-course-header" onClick={() => toggleCourse(course.id)}>
              <div className="ss-course-header-left">
                <div className="ss-course-color" />
                <span className="ss-course-title">{course.name}</span>
                {course.subject && <span className="ss-course-tag">{course.subject}</span>}
              </div>
              <div className="ss-course-header-right">
                <span className="ss-course-count">{done} / {total} 完成</span>
                <div className={`ss-course-arrow${isOpen ? " open" : ""}`}>
                  <svg viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9" /></svg>
                </div>
              </div>
            </div>

            {isOpen && (
              <div className="ss-course-content">
                {course.modules.map((module) => (
                  <div key={module.id}>
                    <div className="ss-chapter-title">{module.name}</div>
                    {module.sections.map((section) => {
                      const statusClass = getSectionStatusClass(section);
                      const label = getSectionLabel(section);
                      return (
                        <Link
                          key={section.id}
                          href={`/student/self-study/sections/${section.id}`}
                          className="ss-lesson-item"
                        >
                          <div className={`ss-lesson-status ${statusClass}`}>
                            {statusClass === "completed" && (
                              <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12" /></svg>
                            )}
                          </div>
                          <div className="ss-lesson-info">
                            <div className="ss-lesson-name">{section.name}</div>
                            {section.description && (
                              <div className="ss-lesson-desc">{section.description}</div>
                            )}
                          </div>
                          <span className={`ss-lesson-badge ${statusClass}`}>{label}</span>
                          {section.progress.totalActiveSeconds > 0 && (
                            <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 700 }}>
                              {formatTime(section.progress.totalActiveSeconds)}
                            </span>
                          )}
                          <div className="ss-lesson-arrow">
                            <svg viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6" /></svg>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {/* Empty State */}
      {courses.length === 0 && (
        <div className="ss-empty-card">
          <div className="ss-empty-title">暂无可学习内容</div>
          <div className="ss-empty-hint">教师尚未配置自学内容，请稍后再来查看。</div>
        </div>
      )}
    </div>
  );
}
