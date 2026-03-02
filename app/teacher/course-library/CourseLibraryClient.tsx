"use client";

import { useState } from "react";
import { SUBJECTS } from "@/lib/subjects";
import Link from "next/link";
import { Alert, Confirm } from "@/app/components/Modal";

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

export default function CourseLibraryClient({ initialCourses }: Props) {
  const [courses, setCourses] = useState(initialCourses);
  const [selectedSubject, setSelectedSubject] = useState<string>(SUBJECTS[0]); // 默认语文
  const [showArchived, setShowArchived] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [newCourse, setNewCourse] = useState({
    subject: "数学",
    name: "",
    description: "",
    icon: "📚",
  });
  const [editCourse, setEditCourse] = useState({
    subject: "数学",
    name: "",
    description: "",
    icon: "📚",
  });
  const [loading, setLoading] = useState(false);

  // 弹窗状态
  const [alert, setAlert] = useState<{ show: boolean; message: string; type?: "info" | "error" | "success" }>({
    show: false,
    message: "",
  });
  const [confirm, setConfirm] = useState<{
    show: boolean;
    message: string;
    onConfirm: () => void;
    type?: "warning" | "error";
  }>({
    show: false,
    message: "",
    onConfirm: () => {},
  });

  // 按学科和状态筛选课程
  const filteredCourses = courses.filter((c) => {
    const matchSubject = c.subject === selectedSubject;
    const matchStatus = showArchived ? c.status === "archived" : c.status === "active";
    return matchSubject && matchStatus;
  });

  // 创建新课程
  const handleCreateCourse = async () => {
    if (!newCourse.name.trim()) {
      setAlert({ show: true, message: "请输入课程名称", type: "error" });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newCourse),
      });

      const data = await res.json();

      if (data.ok) {
        setCourses([...courses, data.course]);
        setShowCreateModal(false);
        setNewCourse({
          subject: "数学",
          name: "",
          description: "",
          icon: "📚",
        });
      } else {
        setAlert({ show: true, message: data.error || "创建失败", type: "error" });
      }
    } catch (error) {
      console.error("创建课程失败:", error);
      setAlert({ show: true, message: "创建失败", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  // 编辑课程
  const handleEditCourse = async () => {
    if (!editCourse.name.trim()) {
      setAlert({ show: true, message: "请输入课程名称", type: "error" });
      return;
    }

    if (!editingCourse) return;

    setLoading(true);
    try {
      const res = await fetch(`/api/courses/${editingCourse.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editCourse),
      });

      const data = await res.json();

      if (data.ok) {
        window.location.reload();
      } else {
        setAlert({ show: true, message: data.error || "更新失败", type: "error" });
      }
    } catch (error) {
      console.error("更新课程失败:", error);
      setAlert({ show: true, message: "更新失败", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  // 恢复课程
  const handleRestoreCourse = (courseId: string, courseName: string) => {
    setConfirm({
      show: true,
      message: `确定要恢复课程"${courseName}"吗?`,
      type: "warning",
      onConfirm: async () => {
        setConfirm({ show: false, message: "", onConfirm: () => {} });
        setLoading(true);
        try {
          const res = await fetch(`/api/courses/${courseId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "active" }),
          });

          const data = await res.json();

          if (data.ok) {
            window.location.reload();
          } else {
            setAlert({ show: true, message: data.error || "恢复失败", type: "error" });
          }
        } catch (error) {
          console.error("恢复课程失败:", error);
          setAlert({ show: true, message: "恢复失败", type: "error" });
        } finally {
          setLoading(false);
        }
      },
    });
  };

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
        </div>
        <p style={{
          fontSize: 13,
          fontWeight: 700,
          color: "#64748b",
          margin: 0,
        }}>
          管理课程、模块、小节和内容块
        </p>
      </div>

      {/* 操作栏 */}
      <div style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 20, justifyContent: "flex-end" }}>
        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            cursor: "pointer",
            fontSize: 14,
            fontWeight: 900,
            color: "#12372A",
          }}
        >
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
            style={{
              width: 18,
              height: 18,
              cursor: "pointer",
              accentColor: "#12372A",
            }}
          />
          <span>显示已归档课程</span>
        </label>
        <button
          onClick={() => setShowCreateModal(true)}
          style={{
            padding: "10px 20px",
            background: "#12372A",
            color: "white",
            border: "none",
            borderRadius: 10,
            fontWeight: 900,
            cursor: "pointer",
            fontSize: 14,
          }}
        >
          + 创建课程
        </button>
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
        {SUBJECTS.map((subject) => (
          <button
            key={subject}
            onClick={() => setSelectedSubject(subject)}
            style={{
              padding: "8px 16px",
              borderRadius: 10,
              border:
                selectedSubject === subject
                  ? "2px solid #12372A"
                  : "1px solid rgba(15,23,42,0.12)",
              background:
                selectedSubject === subject ? "#12372A12" : "#ffffff",
              color:
                selectedSubject === subject ? "#12372A" : "rgba(15,23,42,0.55)",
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
        {filteredCourses.map((course) => {
          const CourseCard = (
            <div
              style={{
                background: "#ffffff",
                border: "1px solid rgba(15,23,42,0.10)",
                borderRadius: 14,
                padding: 20,
                cursor: course.status === "archived" ? "default" : "pointer",
                transition: "all 0.2s",
                boxShadow: "0 4px 12px rgba(15,23,42,0.06)",
              }}
              onMouseEnter={(e) => {
                if (course.status !== "archived") {
                  e.currentTarget.style.transform = "translateY(-2px)";
                  e.currentTarget.style.boxShadow =
                    "0 8px 24px rgba(15,23,42,0.12)";
                }
              }}
              onMouseLeave={(e) => {
                if (course.status !== "archived") {
                  e.currentTarget.style.transform = "translateY(0)";
                  e.currentTarget.style.boxShadow =
                    "0 4px 12px rgba(15,23,42,0.06)";
                }
              }}
            >
              {/* 图标 */}
              <div style={{ fontSize: 40, marginBottom: 12 }}>
                {course.icon || "📚"}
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
                    background: "#12372A12",
                    color: "#12372A",
                    borderRadius: 6,
                    fontSize: 12,
                    fontWeight: 900,
                  }}
                >
                  {course.subject}
                </div>
                {course.status === "archived" && (
                  <div
                    style={{
                      display: "inline-block",
                      padding: "4px 10px",
                      background: "#EA000012",
                      color: "#EA0000",
                      borderRadius: 6,
                      fontSize: 12,
                      fontWeight: 900,
                    }}
                  >
                    已归档
                  </div>
                )}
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
                  {course.createdBy?.name || "未知"}
                </div>
              </div>

              {/* 按钮区域 */}
              {course.status === "archived" ? (
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleRestoreCourse(course.id, course.name);
                  }}
                  disabled={loading}
                  style={{
                    marginTop: 12,
                    width: "100%",
                    padding: "10px",
                    background: "#12372A",
                    color: "white",
                    border: "none",
                    borderRadius: 8,
                    fontWeight: 900,
                    fontSize: 14,
                    cursor: loading ? "not-allowed" : "pointer",
                    opacity: loading ? 0.5 : 1,
                  }}
                >
                  {loading ? "恢复中..." : "恢复课程"}
                </button>
              ) : (
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setEditingCourse(course);
                    setEditCourse({
                      subject: course.subject,
                      name: course.name,
                      description: course.description || "",
                      icon: course.icon || "📚",
                    });
                    setShowEditModal(true);
                  }}
                  style={{
                    marginTop: 12,
                    width: "100%",
                    padding: "10px",
                    background: "white",
                    color: "#12372A",
                    border: "2px solid #ADBC9F",
                    borderRadius: 8,
                    fontWeight: 900,
                    fontSize: 14,
                    cursor: "pointer",
                  }}
                >
                  编辑课程
                </button>
              )}
            </div>
          );

          return course.status === "archived" ? (
            <div key={course.id}>{CourseCard}</div>
          ) : (
            <Link
              key={course.id}
              href={`/teacher/course-library/${course.id}`}
              style={{
                textDecoration: "none",
                color: "inherit",
              }}
            >
              {CourseCard}
            </Link>
          );
        })}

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
              还没有{selectedSubject}课程
            </div>
            <div style={{ fontSize: 14, marginTop: 8 }}>
              点击"创建课程"按钮开始添加内容
            </div>
          </div>
        )}
      </div>

      {/* 创建课程模态框 */}
      {showCreateModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
          onClick={() => setShowCreateModal(false)}
        >
          <div
            style={{
              background: "white",
              borderRadius: 16,
              padding: 24,
              width: "90%",
              maxWidth: 500,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2
              style={{
                fontSize: 20,
                fontWeight: 950,
                marginBottom: 20,
                color: "#0b1220",
              }}
            >
              创建新课程
            </h2>

            {/* 学科选择 */}
            <div style={{ marginBottom: 16 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 14,
                  fontWeight: 900,
                  marginBottom: 8,
                  color: "#0b1220",
                }}
              >
                学科
              </label>
              <select
                value={newCourse.subject}
                onChange={(e) =>
                  setNewCourse({ ...newCourse, subject: e.target.value })
                }
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  border: "1px solid rgba(15,23,42,0.12)",
                  borderRadius: 10,
                  fontSize: 14,
                  fontWeight: 800,
                }}
              >
                {SUBJECTS.map((subject) => (
                  <option key={subject} value={subject}>
                    {subject}
                  </option>
                ))}
              </select>
            </div>

            {/* 课程名称 */}
            <div style={{ marginBottom: 16 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 14,
                  fontWeight: 900,
                  marginBottom: 8,
                  color: "#0b1220",
                }}
              >
                课程名称 *
              </label>
              <input
                type="text"
                value={newCourse.name}
                onChange={(e) =>
                  setNewCourse({ ...newCourse, name: e.target.value })
                }
                placeholder="如: 初中数学"
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  border: "1px solid rgba(15,23,42,0.12)",
                  borderRadius: 10,
                  fontSize: 14,
                }}
              />
            </div>

            {/* 课程描述 */}
            <div style={{ marginBottom: 16 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 14,
                  fontWeight: 900,
                  marginBottom: 8,
                  color: "#0b1220",
                }}
              >
                课程描述
              </label>
              <textarea
                value={newCourse.description}
                onChange={(e) =>
                  setNewCourse({ ...newCourse, description: e.target.value })
                }
                placeholder="简要描述课程内容..."
                rows={3}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  border: "1px solid rgba(15,23,42,0.12)",
                  borderRadius: 10,
                  fontSize: 14,
                  fontFamily: "inherit",
                  resize: "vertical",
                }}
              />
            </div>

            {/* 图标选择 */}
            <div style={{ marginBottom: 20 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 14,
                  fontWeight: 900,
                  marginBottom: 8,
                  color: "#0b1220",
                }}
              >
                图标
              </label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {["📚", "📐", "🧪", "🌍", "📖", "✏️", "🎨", "🎵", "💻", "🔬", "📊", "🏃", "🎭", "📝", "🧮", "🌱"].map(
                  (icon) => (
                    <button
                      key={icon}
                      onClick={() => setNewCourse({ ...newCourse, icon })}
                      style={{
                        fontSize: 24,
                        padding: 8,
                        border:
                          newCourse.icon === icon
                            ? "2px solid #12372A"
                            : "1px solid rgba(15,23,42,0.12)",
                        borderRadius: 8,
                        background:
                          newCourse.icon === icon ? "#12372A12" : "white",
                        cursor: "pointer",
                      }}
                    >
                      {icon}
                    </button>
                  )
                )}
              </div>
            </div>

            {/* 按钮 */}
            <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
              <button
                onClick={() => setShowCreateModal(false)}
                disabled={loading}
                style={{
                  padding: "10px 20px",
                  border: "1px solid rgba(15,23,42,0.12)",
                  borderRadius: 10,
                  background: "white",
                  fontWeight: 900,
                  cursor: loading ? "not-allowed" : "pointer",
                  opacity: loading ? 0.5 : 1,
                }}
              >
                取消
              </button>
              <button
                onClick={handleCreateCourse}
                disabled={loading}
                style={{
                  padding: "10px 20px",
                  background: loading ? "#ccc" : "#12372A",
                  color: "white",
                  border: "none",
                  borderRadius: 10,
                  fontWeight: 900,
                  cursor: loading ? "not-allowed" : "pointer",
                }}
              >
                {loading ? "创建中..." : "创建"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 编辑课程模态框 */}
      {showEditModal && editingCourse && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
          onClick={() => setShowEditModal(false)}
        >
          <div
            style={{
              background: "white",
              borderRadius: 16,
              padding: 24,
              width: "90%",
              maxWidth: 500,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2
              style={{
                fontSize: 20,
                fontWeight: 950,
                marginBottom: 20,
                color: "#0b1220",
              }}
            >
              编辑课程
            </h2>

            <div style={{ marginBottom: 16 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 14,
                  fontWeight: 900,
                  marginBottom: 8,
                  color: "#0b1220",
                }}
              >
                学科 *
              </label>
              <select
                value={editCourse.subject}
                onChange={(e) =>
                  setEditCourse({ ...editCourse, subject: e.target.value })
                }
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  border: "1px solid rgba(15,23,42,0.12)",
                  borderRadius: 10,
                  fontSize: 14,
                  fontWeight: 800,
                }}
              >
                {SUBJECTS.map((subject) => (
                  <option key={subject} value={subject}>
                    {subject}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ marginBottom: 16 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 14,
                  fontWeight: 900,
                  marginBottom: 8,
                  color: "#0b1220",
                }}
              >
                课程名称 *
              </label>
              <input
                type="text"
                value={editCourse.name}
                onChange={(e) =>
                  setEditCourse({ ...editCourse, name: e.target.value })
                }
                placeholder="如: 初中数学"
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  border: "1px solid rgba(15,23,42,0.12)",
                  borderRadius: 10,
                  fontSize: 14,
                }}
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 14,
                  fontWeight: 900,
                  marginBottom: 8,
                  color: "#0b1220",
                }}
              >
                课程描述
              </label>
              <textarea
                value={editCourse.description}
                onChange={(e) =>
                  setEditCourse({ ...editCourse, description: e.target.value })
                }
                placeholder="简要描述课程内容..."
                rows={3}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  border: "1px solid rgba(15,23,42,0.12)",
                  borderRadius: 10,
                  fontSize: 14,
                  fontFamily: "inherit",
                  resize: "vertical",
                }}
              />
            </div>

            <div style={{ marginBottom: 20 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 14,
                  fontWeight: 900,
                  marginBottom: 8,
                  color: "#0b1220",
                }}
              >
                图标
              </label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {["📚", "📐", "🧪", "🌍", "📖", "✏️", "🎨", "🎵", "💻", "🔬", "📊", "🏃", "🎭", "📝", "🧮", "🌱"].map(
                  (icon) => (
                    <button
                      key={icon}
                      onClick={() => setEditCourse({ ...editCourse, icon })}
                      style={{
                        fontSize: 24,
                        padding: 8,
                        border:
                          editCourse.icon === icon
                            ? "2px solid #12372A"
                            : "1px solid rgba(15,23,42,0.12)",
                        borderRadius: 8,
                        background:
                          editCourse.icon === icon ? "#12372A12" : "white",
                        cursor: "pointer",
                      }}
                    >
                      {icon}
                    </button>
                  )
                )}
              </div>
            </div>

            <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
              <button
                onClick={() => setShowEditModal(false)}
                disabled={loading}
                style={{
                  padding: "10px 20px",
                  border: "1px solid rgba(15,23,42,0.12)",
                  borderRadius: 10,
                  background: "white",
                  fontWeight: 900,
                  cursor: loading ? "not-allowed" : "pointer",
                  opacity: loading ? 0.5 : 1,
                }}
              >
                取消
              </button>
              <button
                onClick={handleEditCourse}
                disabled={loading}
                style={{
                  padding: "10px 20px",
                  background: loading ? "#ccc" : "#12372A",
                  color: "white",
                  border: "none",
                  borderRadius: 10,
                  fontWeight: 900,
                  cursor: loading ? "not-allowed" : "pointer",
                }}
              >
                {loading ? "更新中..." : "更新"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Alert 弹窗 */}
      <Alert
        isOpen={alert.show}
        onClose={() => setAlert({ show: false, message: "" })}
        message={alert.message}
        type={alert.type}
      />

      {/* Confirm 弹窗 */}
      <Confirm
        isOpen={confirm.show}
        onClose={() => setConfirm({ show: false, message: "", onConfirm: () => {} })}
        onConfirm={confirm.onConfirm}
        message={confirm.message}
        type={confirm.type}
        loading={loading}
      />
    </div>
  );
}
