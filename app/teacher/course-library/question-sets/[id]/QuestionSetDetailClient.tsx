"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Confirm } from "@/app/components/Modal";

type QuestionSetDetailProps = {
  questionSet: {
    id: string;
    name: string;
    description: string | null;
    type: string;
    section: {
      id: string;
      name: string;
      module: {
        id: string;
        name: string;
        course: {
          id: string;
          name: string;
          subject: string;
        };
      };
    } | null;
    createdBy: {
      name: string;
      email: string;
    };
    questions: Array<{
      id: string;
      order: number;
      question: {
        id: string;
        type: string;
        question: string;
        difficulty: number;
        correctAnswer: string | null;
        options: string | null;
        _count: {
          attempts: number;
        };
      };
    }>;
  };
  availableQuestions: Array<{
    id: string;
    type: string;
    question: string;
    difficulty: number;
    correctAnswer: string | null;
    options: string | null;
  }>;
};

export default function QuestionSetDetailClient({
  questionSet: initialQuestionSet,
  availableQuestions,
}: QuestionSetDetailProps) {
  const router = useRouter();
  const [questionSet, setQuestionSet] = useState(initialQuestionSet);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    name: questionSet.name,
    description: questionSet.description || "",
    type: questionSet.type,
  });
  const [loading, setLoading] = useState(false);

  // 批量选择状态
  const [selectedQuestions, setSelectedQuestions] = useState<Set<string>>(new Set());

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

  const questionTypeLabels: Record<string, string> = {
    choice: "选择题",
    fill_blank: "填空题",
    short_answer: "简答题",
    calculation: "计算题",
  };

  const difficultyLabels: Record<number, string> = {
    1: "简单",
    2: "中等",
    3: "困难",
    4: "较难",
    5: "极难",
  };

  const getDifficultyColor = (difficulty: number) => {
    if (difficulty === 1) return { color: "#047857", bg: "#d1fae5" };
    if (difficulty >= 3) return { color: "#b91c1c", bg: "#fee2e2" };
    return { color: "#b45309", bg: "#fef3c7" };
  };

  // 添加题目到题集
  const handleAddQuestion = async (questionId: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/question-sets/${questionSet.id}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId }),
      });

      const data = await res.json();
      if (data.ok) {
        // 使用window.location.reload()确保数据刷新
        window.location.reload();
      } else {
        setAlert({ show: true, message: data.error || "添加失败", type: "error" });
      }
    } catch (error) {
      console.error("添加题目失败:", error);
      setAlert({ show: true, message: "添加失败", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  // 切换单个题目选择
  const toggleQuestionSelection = (questionId: string) => {
    const newSelected = new Set(selectedQuestions);
    if (newSelected.has(questionId)) {
      newSelected.delete(questionId);
    } else {
      newSelected.add(questionId);
    }
    setSelectedQuestions(newSelected);
  };

  // 全选/取消全选
  const toggleSelectAll = () => {
    const addedQuestionIds = new Set(questionSet.questions.map((q) => q.question.id));
    const availableQuestionsIds = availableQuestions
      .filter((q) => !addedQuestionIds.has(q.id))
      .map((q) => q.id);

    if (selectedQuestions.size === availableQuestionsIds.length) {
      // 当前已全选，则取消全选
      setSelectedQuestions(new Set());
    } else {
      // 否则全选
      setSelectedQuestions(new Set(availableQuestionsIds));
    }
  };

  // 批量添加选中的题目
  const handleBatchAddQuestions = async () => {
    if (selectedQuestions.size === 0) {
      setAlert({ show: true, message: "请先选择要添加的题目", type: "info" });
      return;
    }

    setConfirm({
      show: true,
      message: `确定要添加选中的 ${selectedQuestions.size} 道题目到题集吗？`,
      type: "warning",
      onConfirm: async () => {
        setConfirm({ show: false, message: "", onConfirm: () => {} });
        setLoading(true);
        try {
          // 批量添加选中的题目
          for (const questionId of Array.from(selectedQuestions)) {
            await fetch(`/api/question-sets/${questionSet.id}/questions`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ questionId }),
            });
          }
          setSelectedQuestions(new Set());
          window.location.reload();
        } catch (error) {
          console.error("批量添加题目失败:", error);
          setAlert({ show: true, message: "批量添加失败", type: "error" });
        } finally {
          setLoading(false);
        }
      },
    });
  };

  // 从题集中移除题目
  const handleRemoveQuestion = async (setItemId: string) => {
    setConfirm({
      show: true,
      message: "确定要从题集中移除此题目吗？",
      type: "warning",
      onConfirm: async () => {
        setConfirm({ show: false, message: "", onConfirm: () => {} });
        setLoading(true);
        try {
          const res = await fetch(`/api/question-sets/${questionSet.id}/questions/${setItemId}`, {
            method: "DELETE",
          });
          const data = await res.json();
          if (data.ok) {
            window.location.reload();
          } else {
            setAlert({ show: true, message: data.error || "移除失败", type: "error" });
          }
        } catch (error) {
          console.error("移除题目失败:", error);
          setAlert({ show: true, message: "移除失败", type: "error" });
        } finally {
          setLoading(false);
        }
      },
    });
  };

  // 更新题集信息
  const handleUpdateSet = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/question-sets/${questionSet.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });

      const data = await res.json();
      if (data.ok) {
        window.location.reload();
      } else {
        setAlert({ show: true, message: data.error || "更新失败", type: "error" });
      }
    } catch (error) {
      console.error("更新题集失败:", error);
      setAlert({ show: true, message: "更新失败", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  // 删除题集
  const handleDeleteSet = async () => {
    setConfirm({
      show: true,
      message: `确定要删除题集"${questionSet.name}"吗？此操作不可恢复。`,
      type: "error",
      onConfirm: async () => {
        setConfirm({ show: false, message: "", onConfirm: () => {} });
        setLoading(true);
        try {
          const res = await fetch(`/api/question-sets/${questionSet.id}`, {
            method: "DELETE",
          });
          const data = await res.json();
          if (data.ok) {
            router.push(`/teacher/course-library/sections/${questionSet.section?.id}`);
          } else {
            setAlert({ show: true, message: data.error || "删除失败", type: "error" });
          }
        } catch (error) {
          console.error("删除题集失败:", error);
          setAlert({ show: true, message: "删除失败", type: "error" });
        } finally {
          setLoading(false);
        }
      },
    });
  };

  // 已添加的题目ID列表
  const addedQuestionIds = new Set(questionSet.questions.map((q) => q.question.id));

  return (
    <div style={{ padding: 24, maxWidth: 1600, margin: "0 auto" }}>
      {/* Breadcrumb */}
      <div style={{ marginBottom: 24, fontSize: 14, color: "#64748b" }}>
        <Link href="/teacher/course-library" style={{ color: "#12372A", textDecoration: "none" }}>
          课程库
        </Link>
        {questionSet.section && (
          <>
            {" > "}
            <Link
              href={`/teacher/course-library/${questionSet.section.module.course.id}`}
              style={{ color: "#12372A", textDecoration: "none" }}
            >
              {questionSet.section.module.course.name}
            </Link>
            {" > "}
            <Link
              href={`/teacher/course-library/sections/${questionSet.section.id}`}
              style={{ color: "#12372A", textDecoration: "none" }}
            >
              {questionSet.section.name}
            </Link>
          </>
        )}
        {" > "}
        <span style={{ fontWeight: 900 }}>{questionSet.name}</span>
      </div>

      {/* 题集头部 */}
      <div
        style={{
          background: "white",
          borderRadius: 16,
          padding: 32,
          marginBottom: 24,
          border: "1px solid #e2e8f0",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
              <h1 style={{ fontSize: 32, fontWeight: 950, color: "#12372A", margin: 0 }}>
                {questionSet.name}
              </h1>
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 900,
                  color: "#12372A",
                  background: "rgba(173, 188, 159, 0.25)",
                  padding: "6px 12px",
                  borderRadius: 8,
                }}
              >
                {questionSet.type === "flash_quiz"
                  ? "闪卡测验"
                  : questionSet.type === "practice_set"
                  ? "练习题集"
                  : "考试"}
              </span>
            </div>
            {questionSet.description && (
              <p style={{ fontSize: 16, color: "#64748b", marginBottom: 0 }}>
                {questionSet.description}
              </p>
            )}
          </div>
          <div style={{ display: "flex", gap: 12 }}>
            <div style={{ textAlign: "center", padding: "12px 20px", background: "#f1f5f9", borderRadius: 10 }}>
              <div style={{ fontSize: 24, fontWeight: 950, color: "#12372A" }}>
                {questionSet.questions.length}
              </div>
              <div style={{ fontSize: 12, color: "#64748b" }}>题目</div>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 20, paddingTop: 20, borderTop: "1px solid #e2e8f0", display: "flex", gap: 12 }}>
          <button
            onClick={() => setShowEditModal(true)}
            style={{
              padding: "10px 20px",
              background: "white",
              color: "#12372A",
              border: "2px solid #12372A",
              borderRadius: 10,
              fontWeight: 900,
              cursor: "pointer",
              fontSize: 14,
            }}
          >
            编辑题集信息
          </button>
          <button
            onClick={handleDeleteSet}
            style={{
              padding: "10px 20px",
              background: "white",
              color: "#ef4444",
              border: "2px solid #fecaca",
              borderRadius: 10,
              fontWeight: 900,
              cursor: "pointer",
              fontSize: 14,
            }}
          >
            删除题集
          </button>
        </div>
      </div>

      {/* 题目列表 */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
        <h2 style={{ fontSize: 20, fontWeight: 950, color: "#12372A" }}>题集题目</h2>
        <button
          onClick={() => setShowAddModal(true)}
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
          + 添加题目
        </button>
      </div>

      <div style={{ display: "grid", gap: 16 }}>
        {questionSet.questions.map((item, index) => (
          <div
            key={item.id}
            style={{
              background: "white",
              borderRadius: 12,
              padding: 20,
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                  <span
                    style={{
                      fontSize: 14,
                      fontWeight: 950,
                      color: "#12372A",
                      background: "#f1f5f9",
                      padding: "4px 10px",
                      borderRadius: 6,
                    }}
                  >
                    #{index + 1}
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 900,
                      color: "#12372A",
                      background: "rgba(173, 188, 159, 0.25)",
                      padding: "4px 8px",
                      borderRadius: 6,
                    }}
                  >
                    {questionTypeLabels[item.question.type] || item.question.type}
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 900,
                      color: getDifficultyColor(item.question.difficulty).color,
                      background: getDifficultyColor(item.question.difficulty).bg,
                      padding: "4px 8px",
                      borderRadius: 6,
                    }}
                  >
                    {difficultyLabels[item.question.difficulty] || item.question.difficulty}
                  </span>
                  {item.question._count.attempts > 0 && (
                    <span style={{ fontSize: 11, color: "#64748b" }}>
                      {item.question._count.attempts} 次作答
                    </span>
                  )}
                </div>
                <p style={{ fontSize: 14, color: "#1e293b", marginBottom: 0 }}>
                  {item.question.question}
                </p>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  onClick={() => handleRemoveQuestion(item.id)}
                  style={{
                    padding: "8px 16px",
                    background: "white",
                    color: "#ef4444",
                    border: "1px solid #fecaca",
                    borderRadius: 8,
                    fontWeight: 900,
                    cursor: "pointer",
                    fontSize: 12,
                  }}
                >
                  移除
                </button>
              </div>
            </div>
          </div>
        ))}

        {questionSet.questions.length === 0 && (
          <div
            style={{
              background: "#f8fafc",
              borderRadius: 12,
              padding: 40,
              textAlign: "center",
              color: "#94a3b8",
            }}
          >
            暂无题目，点击上方按钮添加
          </div>
        )}
      </div>

      {/* 添加题目模态框 */}
      {showAddModal && (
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
          onClick={() => setShowAddModal(false)}
        >
          <div
            style={{
              background: "white",
              borderRadius: 16,
              padding: 32,
              width: "90%",
              maxWidth: 800,
              maxHeight: "90vh",
              overflow: "auto",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
              <h2 style={{ fontSize: 24, fontWeight: 950, color: "#12372A", margin: 0 }}>
                从题库中添加题目
                {selectedQuestions.size > 0 && (
                  <span style={{ fontSize: 16, fontWeight: 400, color: "#64748b", marginLeft: 12 }}>
                    (已选 {selectedQuestions.size} 道)
                  </span>
                )}
              </h2>
              <div style={{ display: "flex", gap: 12 }}>
                <button
                  onClick={toggleSelectAll}
                  disabled={loading || availableQuestions.filter((q) => !new Set(questionSet.questions.map((sq) => sq.question.id)).has(q.id)).length === 0}
                  style={{
                    padding: "10px 20px",
                    background: "white",
                    color: "#64748b",
                    border: "1px solid #e2e8f0",
                    borderRadius: 10,
                    fontWeight: 900,
                    cursor: loading ? "not-allowed" : "pointer",
                    fontSize: 14,
                  }}
                >
                  {selectedQuestions.size === availableQuestions.filter((q) => !new Set(questionSet.questions.map((sq) => sq.question.id)).has(q.id)).length && selectedQuestions.size > 0
                    ? "取消全选"
                    : "全选"}
                </button>
                <button
                  onClick={handleBatchAddQuestions}
                  disabled={loading || selectedQuestions.size === 0}
                  style={{
                    padding: "10px 20px",
                    background: loading || selectedQuestions.size === 0 ? "#9ca3af" : "rgba(16, 185, 129, 0.15)",
                    color: loading || selectedQuestions.size === 0 ? "white" : "#10b981",
                    border: loading || selectedQuestions.size === 0 ? "none" : "1px solid rgba(16, 185, 129, 0.3)",
                    borderRadius: 10,
                    fontWeight: 900,
                    cursor: loading || selectedQuestions.size === 0 ? "not-allowed" : "pointer",
                    fontSize: 14,
                  }}
                >
                  {loading ? "添加中..." : `批量添加${selectedQuestions.size > 0 ? ` (${selectedQuestions.size})` : ""}`}
                </button>
              </div>
            </div>

            <div style={{ display: "grid", gap: 12, marginBottom: 24 }}>
              {availableQuestions
                .filter((q) => !addedQuestionIds.has(q.id))
                .map((question) => (
                  <div
                    key={question.id}
                    style={{
                      background: selectedQuestions.has(question.id) ? "rgba(16, 185, 129, 0.05)" : "#f8fafc",
                      borderRadius: 10,
                      padding: 16,
                      border: selectedQuestions.has(question.id) ? "2px solid rgba(16, 185, 129, 0.3)" : "1px solid #e2e8f0",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      cursor: "pointer",
                      transition: "all 0.2s ease",
                    }}
                    onClick={() => toggleQuestionSelection(question.id)}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 12, flex: 1 }}>
                      {/* 复选框 */}
                      <div
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 4,
                          border: selectedQuestions.has(question.id) ? "2px solid #10b981" : "2px solid #e2e8f0",
                          background: selectedQuestions.has(question.id) ? "#10b981" : "white",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        {selectedQuestions.has(question.id) && (
                          <span style={{ color: "white", fontSize: 14, fontWeight: 900 }}>✓</span>
                        )}
                      </div>

                      <div style={{ flex: 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 900,
                              color: "#12372A",
                              background: "rgba(173, 188, 159, 0.3)",
                              padding: "3px 6px",
                              borderRadius: 4,
                            }}
                          >
                            {questionTypeLabels[question.type]}
                          </span>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 900,
                              color: getDifficultyColor(question.difficulty).color,
                              background: getDifficultyColor(question.difficulty).bg,
                              padding: "3px 6px",
                              borderRadius: 4,
                            }}
                          >
                            {difficultyLabels[question.difficulty]}
                          </span>
                        </div>
                        <p style={{ fontSize: 13, color: "#1e293b", margin: 0 }}>
                          {question.question}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAddQuestion(question.id);
                      }}
                      style={{
                        padding: "6px 14px",
                        background: "#12372A",
                        color: "white",
                        border: "none",
                        borderRadius: 6,
                        fontWeight: 900,
                        cursor: "pointer",
                        fontSize: 12,
                        marginLeft: 16,
                      }}
                    >
                      添加
                    </button>
                  </div>
                ))}

              {availableQuestions.filter((q) => !addedQuestionIds.has(q.id)).length === 0 && (
                <div
                  style={{
                    background: "#f8fafc",
                    borderRadius: 12,
                    padding: 40,
                    textAlign: "center",
                    color: "#94a3b8",
                  }}
                >
                  该章节所有题目已添加到题集中
                </div>
              )}
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button
                onClick={() => setShowAddModal(false)}
                style={{
                  padding: "10px 20px",
                  background: "white",
                  color: "#64748b",
                  border: "1px solid #e2e8f0",
                  borderRadius: 10,
                  fontWeight: 900,
                  cursor: "pointer",
                  fontSize: 14,
                }}
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 编辑题集信息模态框 */}
      {showEditModal && (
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
              padding: 32,
              width: "90%",
              maxWidth: 500,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ fontSize: 24, fontWeight: 950, color: "#12372A", marginBottom: 24 }}>
              编辑题集信息
            </h2>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: "block", marginBottom: 8, fontWeight: 900, fontSize: 14 }}>
                题集名称
              </label>
              <input
                type="text"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                style={{
                  width: "100%",
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid #e2e8f0",
                  fontSize: 14,
                }}
              />
            </div>

            <div style={{ marginBottom: 24 }}>
              <label style={{ display: "block", marginBottom: 8, fontWeight: 900, fontSize: 14 }}>
                描述
              </label>
              <textarea
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                rows={3}
                style={{
                  width: "100%",
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid #e2e8f0",
                  fontSize: 14,
                  fontFamily: "inherit",
                  resize: "vertical",
                }}
              />
            </div>

            <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
              <button
                onClick={() => setShowEditModal(false)}
                style={{
                  padding: "10px 20px",
                  background: "white",
                  color: "#64748b",
                  border: "1px solid #e2e8f0",
                  borderRadius: 10,
                  fontWeight: 900,
                  cursor: "pointer",
                  fontSize: 14,
                }}
              >
                取消
              </button>
              <button
                onClick={handleUpdateSet}
                disabled={!editForm.name}
                style={{
                  padding: "10px 20px",
                  background: "#12372A",
                  color: "white",
                  border: "none",
                  borderRadius: 10,
                  fontWeight: 900,
                  cursor: editForm.name ? "pointer" : "not-allowed",
                  fontSize: 14,
                  opacity: editForm.name ? 1 : 0.5,
                }}
              >
                保存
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
