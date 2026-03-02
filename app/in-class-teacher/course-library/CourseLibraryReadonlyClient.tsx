"use client";

import { useState } from "react";
import { SUBJECTS } from "@/lib/subjects";
import Link from "next/link";

type Course = {
  id: string;
  subject: string;
  name: string;
  description: string | null;
  icon: string | null;
  order: number;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy: {
    name: string;
    email: string;
  };
  _count: {
    modules: number;
  };
};

type Props = {
  initialCourses: Course[];
};

export default function CourseLibraryReadonlyClient({ initialCourses }: Props) {
  const [courses] = useState(initialCourses);
  const [selectedSubject, setSelectedSubject] = useState<string>("全部");

  // 按学科筛选课程（只显示活跃课程）
  const filteredCourses = courses.filter((c) => {
    const matchSubject = selectedSubject === "全部" || c.subject === selectedSubject;
    return matchSubject && c.status === "active";
  });

  return (
    <div style={{ maxWidth: 1600, margin: "0 auto" }}>
      {/* 页面标题 */}
      <div style={{
        marginBottom: 20,
        paddingBottom: 12,
        borderBottom: "2px solid rgba(15, 23, 42, 0.08)",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
          <h1 style={{
            fontSize: 26,
            fontWeight: 950,
            color: "#0f172a",
            margin: 0,
          }}>
            课程库
          </h1>
          <span style={{
            padding: "4px 10px",
            background: "rgba(229, 177, 81, 0.15)",
            color: "#E5B151",
            borderRadius: 6,
            fontSize: 12,
            fontWeight: 900,
          }}>
            只读模式
          </span>
        </div>
        <p style={{
          fontSize: 13,
          fontWeight: 700,
          color: "#64748b",
          margin: 0,
        }}>
          浏览课程、模块和小节内容
        </p>
      </div>

      {/* 学科筛选 */}
      <div
        style={{
          marginTop: 20,
          display: "flex",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <button
          onClick={() => setSelectedSubject("全部")}
          style={{
            padding: "8px 16px",
            borderRadius: 10,
            border:
              selectedSubject === "全部"
                ? "2px solid var(--primary)"
                : "1px solid rgba(15,23,42,0.12)",
            background:
              selectedSubject === "全部" ? "var(--primary-soft-15)" : "#ffffff",
            color: selectedSubject === "全部" ? "var(--primary)" : "rgba(15,23,42,0.55)",
            fontWeight: 950,
            cursor: "pointer",
            fontSize: 13,
          }}
        >
          全部
        </button>
        {SUBJECTS.map((subject) => (
          <button
            key={subject}
            onClick={() => setSelectedSubject(subject)}
            style={{
              padding: "8px 16px",
              borderRadius: 10,
              border:
                selectedSubject === subject
                  ? "2px solid var(--primary)"
                  : "1px solid rgba(15,23,42,0.12)",
              background:
                selectedSubject === subject ? "var(--primary-soft-15)" : "#ffffff",
              color:
                selectedSubject === subject ? "var(--primary)" : "rgba(15,23,42,0.55)",
              fontWeight: 950,
              cursor: "pointer",
              fontSize: 13,
            }}
          >
            {subject}
          </button>
        ))}
      </div>

      {/* 课程网格 */}
      <div
        style={{
          marginTop: 20,
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
          gap: 16,
        }}
      >
        {filteredCourses.map((course) => (
          <Link
            key={course.id}
            href={`/in-class-teacher/course-library/${course.id}`}
            style={{
              textDecoration: "none",
              color: "inherit",
            }}
          >
            <div
              style={{
                background: "#ffffff",
                border: "1px solid rgba(15,23,42,0.10)",
                borderRadius: 14,
                padding: 20,
                cursor: "pointer",
                transition: "all 0.2s",
                boxShadow: "0 4px 12px rgba(15,23,42,0.06)",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = "translateY(-2px)";
                e.currentTarget.style.boxShadow = "0 8px 24px rgba(15,23,42,0.12)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.boxShadow = "0 4px 12px rgba(15,23,42,0.06)";
              }}
            >
              {/* 图标 */}
              <div style={{ fontSize: 40, marginBottom: 12 }}>
                {course.icon || ""}
              </div>

              {/* 课程名称 */}
              <div
                style={{
                  fontSize: 18,
                  fontWeight: 950,
                  color: "#0b1220",
                  marginBottom: 8,
                }}
              >
                {course.name}
              </div>

              {/* 学科标签 */}
              <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
                <div
                  style={{
                    display: "inline-block",
                    padding: "4px 10px",
                    background: "var(--primary-soft-15)",
                    color: "var(--primary)",
                    borderRadius: 6,
                    fontSize: 12,
                    fontWeight: 900,
                  }}
                >
                  {course.subject}
                </div>
              </div>

              {/* 描述 */}
              {course.description && (
                <div
                  style={{
                    fontSize: 13,
                    color: "rgba(15,23,42,0.55)",
                    marginBottom: 12,
                    lineHeight: 1.5,
                  }}
                >
                  {course.description}
                </div>
              )}

              {/* 统计信息 */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  paddingTop: 12,
                  borderTop: "1px solid rgba(15,23,42,0.08)",
                }}
              >
                <div style={{ fontSize: 12, color: "rgba(15,23,42,0.45)" }}>
                  {course._count?.modules || 0} 个模块
                </div>
                <div style={{ fontSize: 12, color: "rgba(15,23,42,0.45)" }}>
                  {course.createdBy.name}
                </div>
              </div>
            </div>
          </Link>
        ))}

        {/* 空状态 */}
        {filteredCourses.length === 0 && (
          <div
            style={{
              gridColumn: "1 / -1",
              textAlign: "center",
              padding: 60,
              color: "rgba(15,23,42,0.45)",
            }}
          >
            <div style={{ fontSize: 16, fontWeight: 900 }}>
              {selectedSubject === "全部"
                ? "还没有课程"
                : `还没有${selectedSubject}课程`}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
