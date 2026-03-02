"use client";

import { useState } from "react";
import Link from "next/link";

type Section = {
  id: string;
  name: string;
  description: string | null;
  order: number;
  estimatedMinutes: number;
  _count: {
    contentBlocks: number;
    questions: number;
  };
};

type Module = {
  id: string;
  name: string;
  description: string | null;
  order: number;
  status: string;
  createdBy: {
    name: string;
  };
  sections: Section[];
  _count: {
    sections: number;
  };
};

type Course = {
  id: string;
  subject: string;
  name: string;
  description: string | null;
  icon: string | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: {
    name: string;
    email: string;
  };
  updatedBy: {
    name: string;
    email: string;
  } | null;
  modules: Module[];
};

type Props = {
  course: Course;
};

export default function CourseDetailReadonlyClient({ course }: Props) {
  const [expandedModules, setExpandedModules] = useState<Set<string>>(
    new Set(course.modules.map((m) => m.id))
  );

  // 切换模块展开/折叠
  const toggleModule = (moduleId: string) => {
    const newExpanded = new Set(expandedModules);
    if (newExpanded.has(moduleId)) {
      newExpanded.delete(moduleId);
    } else {
      newExpanded.add(moduleId);
    }
    setExpandedModules(newExpanded);
  };

  return (
    <div style={{ maxWidth: 1600, margin: "0 auto" }}>
      {/* 面包屑 */}
      <div style={{ marginBottom: 20 }}>
        <Link
          href="/in-class-teacher/course-library"
          style={{
            color: "var(--primary)",
            textDecoration: "none",
            fontSize: 14,
            fontWeight: 900,
          }}
        >
          ← 返回课程库
        </Link>
      </div>

      {/* 课程标题 */}
      <div
        style={{
          background: "#ffffff",
          border: "1px solid rgba(15,23,42,0.10)",
          borderRadius: 14,
          padding: 24,
          marginBottom: 20,
        }}
      >
        <div style={{ display: "flex", alignItems: "start", gap: 16 }}>
          <div style={{ fontSize: 48 }}>{course.icon || ""}</div>
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
              <div
                style={{
                  fontSize: 24,
                  fontWeight: 950,
                  color: "#0b1220",
                }}
              >
                {course.name}
              </div>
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
            <div
              style={{
                display: "inline-block",
                padding: "4px 12px",
                background: "var(--primary-soft-15)",
                color: "var(--primary)",
                borderRadius: 6,
                fontSize: 13,
                fontWeight: 900,
                marginBottom: 12,
              }}
            >
              {course.subject}
            </div>
            {course.description && (
              <div
                style={{
                  fontSize: 14,
                  color: "rgba(15,23,42,0.65)",
                  marginTop: 8,
                  lineHeight: 1.6,
                }}
              >
                {course.description}
              </div>
            )}
            <div
              style={{
                display: "flex",
                gap: 16,
                marginTop: 12,
                fontSize: 13,
                color: "rgba(15,23,42,0.45)",
              }}
            >
              <div>{course.modules.length} 个模块</div>
              <div>
                {course.modules.reduce((sum, m) => sum + m.sections.length, 0)}{" "}
                个小节
              </div>
              <div>创建者: {course.createdBy.name}</div>
            </div>
          </div>
        </div>
      </div>

      {/* 模块树形列表 */}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {course.modules.map((module, originalIndex) => (
          <div
            key={module.id}
            style={{
              background: "#ffffff",
              border: "1px solid rgba(15,23,42,0.10)",
              borderRadius: 14,
              overflow: "hidden",
            }}
          >
            {/* 模块标题 */}
            <div
              onClick={() => toggleModule(module.id)}
              style={{
                padding: 16,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 12,
                background: expandedModules.has(module.id)
                  ? "#f8fafc"
                  : "white",
                transition: "background 0.2s",
              }}
            >
              <div
                style={{
                  fontSize: 18,
                  transform: expandedModules.has(module.id)
                    ? "rotate(90deg)"
                    : "rotate(0deg)",
                  transition: "transform 0.2s",
                }}
              >
                {">"}
              </div>
              <div style={{ flex: 1 }}>
                <div
                  style={{
                    fontSize: 16,
                    fontWeight: 950,
                    color: "#0b1220",
                  }}
                >
                  {originalIndex + 1}. {module.name}
                </div>
                {module.description && (
                  <div
                    style={{
                      fontSize: 13,
                      color: "rgba(15,23,42,0.55)",
                      marginTop: 4,
                    }}
                  >
                    {module.description}
                  </div>
                )}
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: "rgba(15,23,42,0.45)",
                  fontWeight: 900,
                }}
              >
                {module._count.sections} 个小节
              </div>
            </div>

            {/* 小节列表 */}
            {expandedModules.has(module.id) && module.sections.length > 0 && (
              <div
                style={{
                  borderTop: "1px solid rgba(15,23,42,0.08)",
                  background: "#fafbfc",
                }}
              >
                {module.sections.map((section, sectionIndex) => (
                  <Link
                    key={section.id}
                    href={`/in-class-teacher/course-library/sections/${section.id}`}
                    style={{
                      textDecoration: "none",
                      color: "inherit",
                      display: "block",
                    }}
                  >
                    <div
                      style={{
                        padding: "12px 16px 12px 48px",
                        borderBottom: "1px solid rgba(15,23,42,0.06)",
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        cursor: "pointer",
                        transition: "background 0.15s",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = "#f1f5f9";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = "transparent";
                      }}
                    >
                      <div style={{ flex: 1 }}>
                        <div
                          style={{
                            fontSize: 14,
                            fontWeight: 900,
                            color: "#0b1220",
                            marginBottom: 4,
                          }}
                        >
                          {originalIndex + 1}.{sectionIndex + 1} {section.name}
                        </div>
                        {section.description && (
                          <div
                            style={{
                              fontSize: 12,
                              color: "rgba(15,23,42,0.55)",
                            }}
                          >
                            {section.description}
                          </div>
                        )}
                      </div>
                      <div
                        style={{
                          display: "flex",
                          gap: 12,
                          fontSize: 11,
                          color: "rgba(15,23,42,0.45)",
                          alignItems: "center",
                        }}
                      >
                        <div>{section.estimatedMinutes}分钟</div>
                        <div>{section._count.contentBlocks} 个内容块</div>
                        <div>{section._count.questions} 道题目</div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        ))}

        {/* 空状态 */}
        {course.modules.length === 0 && (
          <div
            style={{
              textAlign: "center",
              padding: 60,
              color: "rgba(15,23,42,0.45)",
              background: "white",
              border: "1px solid rgba(15,23,42,0.10)",
              borderRadius: 14,
            }}
          >
            <div style={{ fontSize: 16, fontWeight: 900 }}>还没有模块</div>
          </div>
        )}
      </div>
    </div>
  );
}
