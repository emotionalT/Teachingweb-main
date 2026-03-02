"use client";

import { useState } from "react";
import Link from "next/link";
import { SUBJECTS } from "@/lib/subjects";
import { Alert, Confirm } from "@/app/components/Modal";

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

export default function CourseDetailClient({ course: initialCourse }: Props) {
  const [course, setCourse] = useState(initialCourse);
  const [expandedModules, setExpandedModules] = useState<Set<string>>(
    new Set(course.modules.map((m) => m.id))
  );
  const [showArchivedModules, setShowArchivedModules] = useState(false);
  const [showModuleModal, setShowModuleModal] = useState(false);
  const [showSectionModal, setShowSectionModal] = useState(false);
  const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<{ type: "course" | "module" | "section"; id: string; name: string } | null>(null);
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);
  const [editingModuleId, setEditingModuleId] = useState<string | null>(null);
  const [newModule, setNewModule] = useState({
    name: "",
    description: "",
  });
  const [newSection, setNewSection] = useState({
    name: "",
    description: "",
    learningGoals: [""],
    estimatedMinutes: 45,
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

  // 创建模块
  const handleCreateModule = async () => {
    if (!newModule.name.trim()) {
      setAlert({ show: true, message: "请输入模块名称", type: "error" });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/modules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: course.id,
          name: newModule.name,
          description: newModule.description,
          order: course.modules.length,
        }),
      });

      const data = await res.json();

      if (data.ok) {
        // 重新加载课程数据
        window.location.reload();
      } else {
        setAlert({ show: true, message: data.error || "创建失败", type: "error" });
      }
    } catch (error) {
      console.error("创建模块失败:", error);
      setAlert({ show: true, message: "创建失败", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  // 创建小节
  const handleCreateSection = async () => {
    if (!newSection.name.trim()) {
      setAlert({ show: true, message: "请输入小节名称", type: "error" });
      return;
    }

    if (!selectedModuleId) {
      setAlert({ show: true, message: "请选择模块", type: "error" });
      return;
    }

    // 过滤空的学习目标
    const goals = newSection.learningGoals.filter((g) => g.trim());
    if (goals.length === 0) {
      setAlert({ show: true, message: "请至少添加一个学习目标", type: "error" });
      return;
    }

    setLoading(true);
    try {
      const selectedModule = course.modules.find((m) => m.id === selectedModuleId);
      const res = await fetch("/api/sections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          moduleId: selectedModuleId,
          name: newSection.name,
          description: newSection.description,
          learningGoals: goals,
          estimatedMinutes: newSection.estimatedMinutes,
          order: selectedModule?.sections.length || 0,
        }),
      });

      const data = await res.json();

      if (data.ok) {
        window.location.reload();
      } else {
        setAlert({ show: true, message: data.error || "创建失败", type: "error" });
      }
    } catch (error) {
      console.error("创建小节失败:", error);
      setAlert({ show: true, message: "创建失败", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  // 添加学习目标
  const addLearningGoal = () => {
    setNewSection({
      ...newSection,
      learningGoals: [...newSection.learningGoals, ""],
    });
  };

  // 更新学习目标
  const updateLearningGoal = (index: number, value: string) => {
    const goals = [...newSection.learningGoals];
    goals[index] = value;
    setNewSection({ ...newSection, learningGoals: goals });
  };

  // 删除学习目标
  const removeLearningGoal = (index: number) => {
    const goals = newSection.learningGoals.filter((_, i) => i !== index);
    setNewSection({ ...newSection, learningGoals: goals });
  };

  // 编辑模块
  const handleEditModule = async () => {
    if (!newModule.name.trim()) {
      setAlert({ show: true, message: "请输入模块名称", type: "error" });
      return;
    }

    if (!editingModuleId) return;

    setLoading(true);
    try {
      const res = await fetch(`/api/modules/${editingModuleId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newModule),
      });

      const data = await res.json();

      if (data.ok) {
        window.location.reload();
      } else {
        setAlert({ show: true, message: data.error || "更新失败", type: "error" });
      }
    } catch (error) {
      console.error("更新模块失败:", error);
      setAlert({ show: true, message: "更新失败", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  // 归档确认
  const handleArchive = async () => {
    if (!archiveTarget) return;

    setLoading(true);
    try {
      let endpoint = "";
      if (archiveTarget.type === "course") {
        endpoint = `/api/courses/${archiveTarget.id}`;
      } else if (archiveTarget.type === "module") {
        endpoint = `/api/modules/${archiveTarget.id}`;
      } else if (archiveTarget.type === "section") {
        endpoint = `/api/sections/${archiveTarget.id}`;
      }

      const res = await fetch(endpoint, {
        method: "DELETE",
      });

      const data = await res.json();

      if (data.ok) {
        if (archiveTarget.type === "course") {
          window.location.href = "/teacher/course-library";
        } else {
          window.location.reload();
        }
      } else {
        setAlert({ show: true, message: data.error || "归档失败", type: "error" });
      }
    } catch (error) {
      console.error("归档失败:", error);
      setAlert({ show: true, message: "归档失败", type: "error" });
    } finally {
      setLoading(false);
      setShowArchiveConfirm(false);
      setArchiveTarget(null);
    }
  };

  return (
    <div style={{ padding: 24, maxWidth: 1600, margin: "0 auto" }}>
      {/* 面包屑 */}
      <div style={{ marginBottom: 20 }}>
        <Link
          href="/teacher/course-library"
          style={{
            color: "#12372A",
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
          <div style={{ fontSize: 48 }}>{course.icon || "📚"}</div>
          <div style={{ flex: 1 }}>
            <div
              style={{
                fontSize: 24,
                fontWeight: 950,
                color: "#0b1220",
                marginBottom: 8,
              }}
            >
              {course.name}
            </div>
            <div
              style={{
                display: "inline-block",
                padding: "4px 12px",
                background: "#12372A12",
                color: "#12372A",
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
              <div>创建者: {course.createdBy?.name || "未知"}</div>
            </div>
          </div>
        </div>
      </div>

      {/* 操作按钮 */}
      <div style={{ display: "flex", gap: 16, marginBottom: 20, alignItems: "center" }}>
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
            checked={showArchivedModules}
            onChange={(e) => setShowArchivedModules(e.target.checked)}
            style={{
              width: 18,
              height: 18,
              cursor: "pointer",
              accentColor: "#12372A",
            }}
          />
          <span>显示已归档模块</span>
        </label>
        <div style={{ flex: 1 }} />
        <button
          onClick={() => {
            setConfirm({
              show: true,
              message: `确定要删除课程"${course.name}"吗？此操作不可恢复！\n\n该课程下的所有模块、小节、内容块和题集也将被删除。`,
              type: "error",
              onConfirm: async () => {
                setConfirm({ show: false, message: "", onConfirm: () => {} });
                setLoading(true);
                try {
                  const res = await fetch(`/api/courses/${course.id}`, {
                    method: "DELETE",
                  });
                  const data = await res.json();
                  if (data.ok) {
                    setAlert({ show: true, message: "课程已删除", type: "success" });
                    setTimeout(() => {
                      window.location.href = "/teacher/course-library";
                    }, 1000);
                  } else {
                    setAlert({ show: true, message: data.error || "删除失败", type: "error" });
                  }
                } catch (error) {
                  console.error("删除课程失败:", error);
                  setAlert({ show: true, message: "删除失败", type: "error" });
                } finally {
                  setLoading(false);
                }
              },
            });
          }}
          disabled={loading}
          style={{
            padding: "10px 20px",
            background: "white",
            color: "#DC2626",
            border: "2px solid #DC2626",
            borderRadius: 10,
            fontWeight: 900,
            cursor: loading ? "not-allowed" : "pointer",
            fontSize: 14,
            opacity: loading ? 0.5 : 1,
          }}
        >
          删除课程
        </button>
        <button
          onClick={() => setShowModuleModal(true)}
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
          + 添加模块
        </button>
      </div>

      {/* 模块树形列表 */}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {course.modules
          .map((module, originalIndex) => ({ module, originalIndex }))
          .filter(({ module }) => showArchivedModules ? module.status === "archived" : module.status === "active")
          .map(({ module, originalIndex }) => (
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
                ▶
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                  <div
                    style={{
                      fontSize: 16,
                      fontWeight: 950,
                      color: "#0b1220",
                    }}
                  >
                    {originalIndex + 1}. {module.name}
                  </div>
                  {module.status === "archived" && (
                    <div
                      style={{
                        display: "inline-block",
                        padding: "2px 8px",
                        background: "#EA000012",
                        color: "#EA0000",
                        borderRadius: 4,
                        fontSize: 11,
                        fontWeight: 900,
                      }}
                    >
                      已归档
                    </div>
                  )}
                </div>
                {module.description && (
                  <div
                    style={{
                      fontSize: 13,
                      color: "rgba(15,23,42,0.55)",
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
              {module.status === "archived" ? (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setConfirm({
                      show: true,
                      message: `确定要恢复模块"${module.name}"吗?`,
                      type: "warning",
                      onConfirm: async () => {
                        setConfirm({ show: false, message: "", onConfirm: () => {} });
                        setLoading(true);
                        try {
                          const res = await fetch(`/api/modules/${module.id}`, {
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
                          console.error("恢复模块失败:", error);
                          setAlert({ show: true, message: "恢复失败", type: "error" });
                        } finally {
                          setLoading(false);
                        }
                      },
                    });
                  }}
                  disabled={loading}
                  style={{
                    padding: "6px 12px",
                    background: "#12372A",
                    color: "white",
                    border: "none",
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 900,
                    cursor: loading ? "not-allowed" : "pointer",
                    opacity: loading ? 0.5 : 1,
                  }}
                >
                  {loading ? "恢复中..." : "恢复模块"}
                </button>
              ) : (
                <>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingModuleId(module.id);
                      setNewModule({
                        name: module.name,
                        description: module.description || "",
                      });
                      setShowModuleModal(true);
                    }}
                    style={{
                      padding: "6px 12px",
                      background: "white",
                      color: "#12372A",
                      border: "1px solid #ADBC9F",
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 900,
                      cursor: "pointer",
                    }}
                  >
                    编辑
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setArchiveTarget({ type: "module", id: module.id, name: module.name });
                      setShowArchiveConfirm(true);
                    }}
                    style={{
                      padding: "6px 12px",
                      background: "#f1f5f9",
                      color: "#64748b",
                      border: "2px solid #e2e8f0",
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 900,
                      cursor: "pointer",
                    }}
                  >
                    归档
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirm({
                        show: true,
                        message: `确定要删除模块"${module.name}"吗？此操作不可恢复！\n\n该模块下的所有小节、内容块和题集也将被删除。`,
                        type: "error",
                        onConfirm: async () => {
                          setConfirm({ show: false, message: "", onConfirm: () => {} });
                          setLoading(true);
                          try {
                            const res = await fetch(`/api/modules/${module.id}`, {
                              method: "DELETE",
                            });
                            const data = await res.json();
                            if (data.ok) {
                              setAlert({ show: true, message: "模块已删除", type: "success" });
                              setTimeout(() => window.location.reload(), 1000);
                            } else {
                              setAlert({ show: true, message: data.error || "删除失败", type: "error" });
                            }
                          } catch (error) {
                            console.error("删除模块失败:", error);
                            setAlert({ show: true, message: "删除失败", type: "error" });
                          } finally {
                            setLoading(false);
                          }
                        },
                      });
                    }}
                    disabled={loading}
                    style={{
                      padding: "6px 12px",
                      background: "white",
                      color: "#DC2626",
                      border: "1px solid #DC2626",
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 900,
                      cursor: loading ? "not-allowed" : "pointer",
                      opacity: loading ? 0.5 : 1,
                    }}
                  >
                    删除
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedModuleId(module.id);
                      setEditingModuleId(null);
                      setShowSectionModal(true);
                    }}
                    style={{
                      padding: "6px 12px",
                      background: "#12372A",
                      color: "white",
                      border: "none",
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 900,
                      cursor: "pointer",
                    }}
                  >
                    + 添加小节
                  </button>
                </>
              )}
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
                  <div
                    key={section.id}
                    style={{
                      padding: "12px 16px 12px 48px",
                      borderBottom: "1px solid rgba(15,23,42,0.06)",
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                    }}
                  >
                    <Link
                      href={`/teacher/course-library/sections/${section.id}`}
                      style={{
                        textDecoration: "none",
                        color: "inherit",
                        flex: 1,
                        display: "block",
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
                    </Link>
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
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setArchiveTarget({ type: "section", id: section.id, name: section.name });
                          setShowArchiveConfirm(true);
                        }}
                        style={{
                          padding: "4px 10px",
                          background: "#f1f5f9",
                          color: "#64748b",
                          border: "2px solid #e2e8f0",
                          borderRadius: 6,
                          fontSize: 11,
                          fontWeight: 900,
                          cursor: "pointer",
                        }}
                      >
                        归档
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirm({
                            show: true,
                            message: `确定要删除小节"${section.name}"吗？此操作不可恢复！\n\n该小节下的所有内容块和题集也将被删除。`,
                            type: "error",
                            onConfirm: async () => {
                              setConfirm({ show: false, message: "", onConfirm: () => {} });
                              setLoading(true);
                              try {
                                const res = await fetch(`/api/sections/${section.id}`, {
                                  method: "DELETE",
                                });
                                const data = await res.json();
                                if (data.ok) {
                                  setAlert({ show: true, message: "小节已删除", type: "success" });
                                  setTimeout(() => window.location.reload(), 1000);
                                } else {
                                  setAlert({ show: true, message: data.error || "删除失败", type: "error" });
                                }
                              } catch (error) {
                                console.error("删除小节失败:", error);
                                setAlert({ show: true, message: "删除失败", type: "error" });
                              } finally {
                                setLoading(false);
                              }
                            },
                          });
                        }}
                        disabled={loading}
                        style={{
                          padding: "4px 10px",
                          background: "white",
                          color: "#DC2626",
                          border: "1px solid #DC2626",
                          borderRadius: 6,
                          fontSize: 11,
                          fontWeight: 900,
                          cursor: loading ? "not-allowed" : "pointer",
                          opacity: loading ? 0.5 : 1,
                        }}
                      >
                        删除
                      </button>
                    </div>
                  </div>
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
            <div style={{ fontSize: 14, marginTop: 8 }}>
              点击"添加模块"按钮开始构建课程结构
            </div>
          </div>
        )}
      </div>

      {/* 创建模块模态框 */}
      {showModuleModal && (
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
          onClick={() => setShowModuleModal(false)}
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
              {editingModuleId ? "编辑模块" : "添加模块"}
            </h2>

            <div style={{ marginBottom: 16 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 14,
                  fontWeight: 900,
                  marginBottom: 8,
                }}
              >
                模块名称 *
              </label>
              <input
                type="text"
                value={newModule.name}
                onChange={(e) =>
                  setNewModule({ ...newModule, name: e.target.value })
                }
                placeholder="如: 一次函数"
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  border: "1px solid rgba(15,23,42,0.12)",
                  borderRadius: 10,
                  fontSize: 14,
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
                }}
              >
                模块描述
              </label>
              <textarea
                value={newModule.description}
                onChange={(e) =>
                  setNewModule({ ...newModule, description: e.target.value })
                }
                placeholder="简要描述模块内容..."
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

            <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
              <button
                onClick={() => {
                  setShowModuleModal(false);
                  setEditingModuleId(null);
                  setNewModule({ name: "", description: "" });
                }}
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
                onClick={editingModuleId ? handleEditModule : handleCreateModule}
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
                {loading ? (editingModuleId ? "更新中..." : "创建中...") : (editingModuleId ? "更新" : "创建")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 创建小节模态框 */}
      {showSectionModal && (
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
            overflow: "auto",
          }}
          onClick={() => setShowSectionModal(false)}
        >
          <div
            style={{
              background: "white",
              borderRadius: 16,
              padding: 24,
              width: "90%",
              maxWidth: 600,
              margin: "20px auto",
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
              添加小节
            </h2>

            <div style={{ marginBottom: 16 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 14,
                  fontWeight: 900,
                  marginBottom: 8,
                }}
              >
                小节名称 *
              </label>
              <input
                type="text"
                value={newSection.name}
                onChange={(e) =>
                  setNewSection({ ...newSection, name: e.target.value })
                }
                placeholder="如: 函数的概念"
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
                }}
              >
                小节描述
              </label>
              <textarea
                value={newSection.description}
                onChange={(e) =>
                  setNewSection({ ...newSection, description: e.target.value })
                }
                placeholder="简要描述小节内容..."
                rows={2}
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

            <div style={{ marginBottom: 16 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 14,
                  fontWeight: 900,
                  marginBottom: 8,
                }}
              >
                学习目标 *
              </label>
              {newSection.learningGoals.map((goal, index) => (
                <div key={index} style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                  <input
                    type="text"
                    value={goal}
                    onChange={(e) => updateLearningGoal(index, e.target.value)}
                    placeholder={`目标 ${index + 1}`}
                    style={{
                      flex: 1,
                      padding: "8px 12px",
                      border: "1px solid rgba(15,23,42,0.12)",
                      borderRadius: 8,
                      fontSize: 13,
                    }}
                  />
                  {newSection.learningGoals.length > 1 && (
                    <button
                      onClick={() => removeLearningGoal(index)}
                      style={{
                        padding: "8px 12px",
                        background: "#fee",
                        color: "#c00",
                        border: "none",
                        borderRadius: 8,
                        cursor: "pointer",
                        fontSize: 13,
                      }}
                    >
                      删除
                    </button>
                  )}
                </div>
              ))}
              <button
                onClick={addLearningGoal}
                style={{
                  padding: "8px 12px",
                  background: "#f0f9ff",
                  color: "#12372A",
                  border: "1px solid #12372A33",
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 900,
                  cursor: "pointer",
                  marginTop: 8,
                }}
              >
                + 添加目标
              </button>
            </div>

            <div style={{ marginBottom: 20 }}>
              <label
                style={{
                  display: "block",
                  fontSize: 14,
                  fontWeight: 900,
                  marginBottom: 8,
                }}
              >
                预计用时(分钟) *
              </label>
              <input
                type="number"
                value={newSection.estimatedMinutes}
                onChange={(e) =>
                  setNewSection({
                    ...newSection,
                    estimatedMinutes: parseInt(e.target.value) || 0,
                  })
                }
                min="1"
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  border: "1px solid rgba(15,23,42,0.12)",
                  borderRadius: 10,
                  fontSize: 14,
                }}
              />
            </div>

            <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
              <button
                onClick={() => setShowSectionModal(false)}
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
                onClick={handleCreateSection}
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

      {/* 归档确认对话框 */}
      {showArchiveConfirm && archiveTarget && (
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
          onClick={() => {
            setShowArchiveConfirm(false);
            setArchiveTarget(null);
          }}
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
                marginBottom: 16,
                color: "#EA0000",
              }}
            >
              确认归档
            </h2>

            <p style={{ fontSize: 15, lineHeight: 1.6, marginBottom: 16 }}>
              你确定要归档 <strong>{archiveTarget.type === "course" ? "课程" : archiveTarget.type === "module" ? "模块" : "小节"}</strong>{" "}
              "<strong>{archiveTarget.name}</strong>" 吗？
            </p>

            <div
              style={{
                background: "#fef2f2",
                border: "1px solid #fecaca",
                borderRadius: 8,
                padding: 12,
                marginBottom: 20,
                fontSize: 13,
                color: "#EA0000",
                lineHeight: 1.6,
              }}
            >
              <div style={{ fontWeight: 900, marginBottom: 4 }}>归档说明：</div>
              <ul style={{ margin: 0, paddingLeft: 20 }}>
                <li>归档后将从选择列表中隐藏</li>
                <li>已发布的任务仍可正常访问历史内容</li>
                <li>
                  {archiveTarget.type === "course" && "将同时归档该课程下的所有模块和小节"}
                  {archiveTarget.type === "module" && "将同时归档该模块下的所有小节"}
                  {archiveTarget.type === "section" && "将归档该小节下的所有内容块和题目"}
                </li>
                <li>如被任务引用，将无法硬删除，仅归档</li>
              </ul>
            </div>

            <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
              <button
                onClick={() => {
                  setShowArchiveConfirm(false);
                  setArchiveTarget(null);
                }}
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
                onClick={handleArchive}
                disabled={loading}
                style={{
                  padding: "10px 20px",
                  background: loading ? "#ccc" : "#EA0000",
                  color: "white",
                  border: "none",
                  borderRadius: 10,
                  fontWeight: 900,
                  cursor: loading ? "not-allowed" : "pointer",
                }}
              >
                {loading ? "归档中..." : "确认归档"}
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
