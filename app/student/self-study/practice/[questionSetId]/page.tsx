"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { triggerStudentCelebration } from "../../../ui/CelebrationLayer";
import "katex/dist/katex.min.css";

const COLORS = {
  textStrong: "#0b1220",
  text: "#334155",
  textMuted: "#64748b",
  border: "rgba(15, 23, 42, 0.10)",
  panel: "#f8fafc",
  primary: "#1e3a8a",
  success: "#059669",
  error: "#dc2626",
  warning: "#f59e0b",
};

type Question = {
  id: string;
  type: string;
  question: string;
  questionMedia: string | null;
  options: string | null;
  difficulty: number;
  correctAnswer: string | null;
  explanation: string | null;
};

/**
 * 自动检测并转换 LaTeX 数学公式
 * 支持常见 LaTeX 命令，自动添加 $ 分隔符
 */
function preprocessLatex(text: string): string {
  if (!text) return "";

  // 常见的 LaTeX 数学命令模式
  const latexPatterns = [
    /\\[a-zA-Z]+/g, // LaTeX 命令如 \sqrt, \frac
    /\^[\{\}]?/g, // 上标
    /_[\{\}]?/g, // 下标
    /\\left|\\right/g, // 左右括号
  ];

  let hasLatex = false;
  for (const pattern of latexPatterns) {
    if (pattern.test(text)) {
      hasLatex = true;
      break;
    }
  }

  if (!hasLatex) {
    return text;
  }

  // 如果包含 LaTeX 命令但没有 $ 分隔符，自动添加
  if (!text.includes("$")) {
    return `$${text}$`;
  }

  return text;
}

type QuestionSetQuestion = {
  id: string;
  order: number;
  question: Question;
};

type QuestionSet = {
  id: string;
  name: string;
  description: string | null;
  questions: QuestionSetQuestion[];
  section: {
    id: string;
    name: string;
  };
};

type SiblingQuestionSet = {
  id: string;
  name: string;
};

export default function SelfStudyPracticePage() {
  const params = useParams<{ questionSetId: string }>();
  const router = useRouter();
  const questionSetId = params?.questionSetId;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [questionSet, setQuestionSet] = useState<QuestionSet | null>(null);
  const [siblingQuestionSets, setSiblingQuestionSets] = useState<SiblingQuestionSet[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showAnswers, setShowAnswers] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [savedQuestionIds, setSavedQuestionIds] = useState<Set<string>>(new Set());
  const [savingQuestionId, setSavingQuestionId] = useState<string | null>(null);

  useEffect(() => {
    if (!questionSetId) return;

    async function loadQuestionSet() {
      try {
        const res = await fetch(`/api/student/self-study/practice/${questionSetId}`);
        const data = await res.json();

        if (!res.ok || !data.ok) {
          setError(data.error || "加载失败");
          return;
        }

        setQuestionSet(data.questionSet);
        setSiblingQuestionSets(data.siblingQuestionSets || []);
      } catch (err) {
        setError("加载题目失败");
      } finally {
        setLoading(false);
      }
    }

    loadQuestionSet();
  }, [questionSetId]);

  const handleSubmit = async () => {
    if (!questionSet) return;

    let correct = 0;
    const newShowAnswers: Record<string, boolean> = {};

    // 计算可评分的题目（选择题和填空题）
    const scorableQuestions = questionSet.questions.filter(
      q => q.question.type === "choice" || q.question.type === "fill_blank"
    );

    // 只对可评分题目计算正确数
    scorableQuestions.forEach(qItem => {
      const q = qItem.question;
      const userAnswer = answers[qItem.id];

      let correctAnswer = q.correctAnswer;
      if (q.type === "choice" && q.options) {
        try {
          const options = JSON.parse(q.options);
          const correctOpt = options.find((o: any) => o.isCorrect);
          if (correctOpt) correctAnswer = correctOpt.label;
        } catch {}
      }

      if (userAnswer === correctAnswer) {
        correct++;
      }
    });

    // 所有题目都显示答案
    questionSet.questions.forEach(qItem => {
      newShowAnswers[qItem.id] = true;
    });

    setCorrectCount(correct);
    setShowAnswers(newShowAnswers);
    setSubmitted(true);
    triggerStudentCelebration();

    // 保存练习记录到数据库
    try {
      const res = await fetch("/api/student/self-study/practice/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionSetId: questionSet.id,
          answers,
          correctCount: correct,
          totalQuestions: scorableQuestions.length
        })
      });
      const data = await res.json();
      if (!data.ok) {
        console.error("保存练习记录失败:", data.error);
      }
    } catch (err) {
      console.error("保存练习记录失败:", err);
    }

    // 滚动到顶部
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleReset = () => {
    setAnswers({});
    setShowAnswers({});
    setSubmitted(false);
    setCorrectCount(0);
  };

  // 收藏题目到复习题库
  const saveToReviewBank = async (qItem: QuestionSetQuestion, isCorrect: boolean) => {
    const q = qItem.question;
    setSavingQuestionId(qItem.id);
    try {
      const resp = await fetch("/api/student/review-bank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceType: "self_study",
          questionType: q.type,
          content: q.question,
          answer: q.correctAnswer || "",
          options: q.options ? JSON.parse(q.options) : null,
          originalQuestionId: q.id,
          difficulty: q.difficulty,
          wasCorrect: isCorrect,
        }),
      });

      const data = await resp.json();
      if (resp.ok && data.ok) {
        setSavedQuestionIds(prev => new Set(prev).add(qItem.id));
      } else {
        alert(data.error || "收藏失败");
      }
    } catch (err) {
      console.error("收藏失败:", err);
      alert("收藏失败");
    } finally {
      setSavingQuestionId(null);
    }
  };

  if (loading) {
    return (
      <div style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: COLORS.panel
      }}>
        <div style={{ fontSize: 16, color: COLORS.textMuted, fontWeight: 700 }}>加载中...</div>
      </div>
    );
  }

  if (error || !questionSet) {
    return (
      <div style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: COLORS.panel,
        gap: 16
      }}>
        <div style={{ fontSize: 16, color: COLORS.error, fontWeight: 700 }}>{error || "题目不存在"}</div>
        <button
          onClick={() => router.back()}
          style={{
            padding: "10px 20px",
            background: COLORS.primary,
            color: "white",
            border: "none",
            borderRadius: 8,
            fontWeight: 900,
            cursor: "pointer"
          }}
        >
          返回
        </button>
      </div>
    );
  }

  const totalQuestions = questionSet.questions.filter(
    q => q.question.type === "choice" || q.question.type === "fill_blank"
  ).length;

  return (
    <div style={{ minHeight: "100vh", background: COLORS.panel }}>
      {/* Header */}
      <div style={{
        position: "sticky",
        top: 0,
        background: "white",
        borderBottom: `1px solid ${COLORS.border}`,
        padding: "16px 24px",
        zIndex: 10
      }}>
        <div>
          <Link
            href={`/student/self-study/sections/${questionSet.section.id}`}
            style={{
              color: COLORS.primary,
              textDecoration: "none",
              fontWeight: 900,
              fontSize: 14,
              display: "inline-flex",
              alignItems: "center",
              gap: 4
            }}
          >
            ← 返回 {questionSet.section.name}
          </Link>
          <h1 style={{
            margin: "8px 0 0",
            fontSize: 24,
            fontWeight: 900,
            color: COLORS.textStrong
          }}>
            {questionSet.name}
          </h1>
          {questionSet.description && (
            <p style={{ margin: "4px 0 0", color: COLORS.textMuted, fontSize: 14, fontWeight: 700 }}>
              {questionSet.description}
            </p>
          )}
        </div>
      </div>

      {/* Results Banner */}
      {submitted && (
        <div style={{
          background: correctCount >= totalQuestions * 0.6
            ? "linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)"
            : "linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)",
          padding: 24,
          borderBottom: `1px solid ${COLORS.border}`
        }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 48, marginBottom: 8 }}>
              {correctCount >= totalQuestions * 0.6 ? "🎉" : "💪"}
            </div>
            <div style={{
              fontSize: 24,
              fontWeight: 900,
              color: correctCount >= totalQuestions * 0.6 ? "#065f46" : "#92400e",
              marginBottom: 8
            }}>
              得分: {correctCount}/{totalQuestions}
            </div>
            <div style={{
              fontSize: 16,
              fontWeight: 700,
              color: correctCount >= totalQuestions * 0.6 ? "#047857" : "#b45309"
            }}>
              正确率: {totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0}%
            </div>
            <div style={{ display: "flex", gap: 12, justifyContent: "center", marginTop: 16, flexWrap: "wrap" }}>
              <button
                onClick={handleReset}
                style={{
                  padding: "10px 24px",
                  background: "white",
                  color: COLORS.primary,
                  border: `2px solid ${COLORS.primary}`,
                  borderRadius: 8,
                  fontWeight: 900,
                  cursor: "pointer",
                  fontSize: 14
                }}
              >
                重新练习
              </button>
              {siblingQuestionSets.length > 0 && (
                <button
                  onClick={() => router.push(`/student/self-study/practice/${siblingQuestionSets[0].id}`)}
                  style={{
                    padding: "10px 24px",
                    background: COLORS.primary,
                    color: "white",
                    border: "none",
                    borderRadius: 8,
                    fontWeight: 900,
                    cursor: "pointer",
                    fontSize: 14
                  }}
                >
                  下一题 →
                </button>
              )}
              <Link
                href={`/student/self-study/sections/${questionSet.section.id}`}
                style={{
                  padding: "10px 24px",
                  background: COLORS.success,
                  color: "white",
                  border: "none",
                  borderRadius: 8,
                  fontWeight: 900,
                  cursor: "pointer",
                  fontSize: 14,
                  textDecoration: "none",
                  display: "inline-flex",
                  alignItems: "center"
                }}
              >
                返回 Section
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Questions */}
      <div style={{ padding: 24 }}>
        {questionSet.questions.map((qItem, idx) => {
          const q = qItem.question;
          const questionId = qItem.id;
          const userAnswer = answers[questionId] || "";
          const isAnswered = showAnswers[questionId] || false;

          let correctAnswer = q.correctAnswer;
          if (q.type === "choice" && q.options) {
            try {
              const options = JSON.parse(q.options);
              const correctOpt = options.find((o: any) => o.isCorrect);
              if (correctOpt) correctAnswer = correctOpt.label;
            } catch {}
          }

          const isCorrect = userAnswer === correctAnswer;

          return (
            <div
              key={qItem.id}
              style={{
                marginBottom: 24,
                padding: 24,
                background: "white",
                border: `1px solid ${COLORS.border}`,
                borderRadius: 12
              }}
            >
              {/* Question */}
              <div style={{
                fontSize: 16,
                fontWeight: 900,
                color: COLORS.textStrong,
                marginBottom: 16,
                lineHeight: 1.7
              }}>
                <span style={{
                  display: "inline-block",
                  minWidth: 32,
                  fontWeight: 950,
                  color: COLORS.primary
                }}>
                  {idx + 1}.
                </span>
                <ReactMarkdown
                  remarkPlugins={[remarkMath]}
                  rehypePlugins={[rehypeKatex]}
                  components={{
                    p: ({ node, ...props }) => <span {...props} />,
                  }}
                >
                  {preprocessLatex(q.question)}
                </ReactMarkdown>
              </div>

              {/* Question Media */}
              {q.questionMedia && (
                <div style={{ marginBottom: 16, marginLeft: 32 }}>
                  <img
                    src={q.questionMedia}
                    alt="题目图片"
                    style={{ maxWidth: "100%", borderRadius: 8 }}
                  />
                </div>
              )}

              {/* Choice Options */}
              {q.type === "choice" && q.options && (() => {
                try {
                  const options = JSON.parse(q.options);
                  return (
                    <div style={{ marginLeft: 32, display: "grid", gap: 10 }}>
                      {options.map((opt: any, optIdx: number) => {
                        const isSelected = userAnswer === opt.label;
                        const isThisCorrect = opt.isCorrect;

                        return (
                          <button
                            key={optIdx}
                            onClick={() => {
                              if (!isAnswered) {
                                setAnswers(prev => ({ ...prev, [questionId]: opt.label }));
                              }
                            }}
                            disabled={isAnswered}
                            style={{
                              fontSize: 14,
                              fontWeight: 700,
                              color: isAnswered
                                ? (isThisCorrect ? "#065f46" : (isSelected ? "#991b1b" : COLORS.text))
                                : (isSelected ? "#ffffff" : COLORS.text),
                              padding: "12px 16px",
                              background: isAnswered
                                ? (isThisCorrect ? "linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)" : (isSelected ? "linear-gradient(135deg, #fee2e2 0%, #fecaca 100%)" : "white"))
                                : (isSelected ? `linear-gradient(135deg, ${COLORS.primary} 0%, #1e40af 100%)` : "white"),
                              borderRadius: 8,
                              border: isAnswered
                                ? (isThisCorrect ? "2px solid #10b981" : (isSelected ? "2px solid #ef4444" : `1px solid ${COLORS.border}`))
                                : (isSelected ? `2px solid ${COLORS.primary}` : `1px solid ${COLORS.border}`),
                              cursor: isAnswered ? "not-allowed" : "pointer",
                              transition: "all 0.2s ease",
                              textAlign: "left"
                            }}
                          >
                            <span style={{ fontWeight: 950, marginRight: 8 }}>{opt.label}.</span>
                            <ReactMarkdown
                              remarkPlugins={[remarkMath]}
                              rehypePlugins={[rehypeKatex]}
                              components={{
                                p: ({ node, ...props }) => <span {...props} />,
                              }}
                            >
                              {preprocessLatex(opt.text || "")}
                            </ReactMarkdown>
                            {isAnswered && isThisCorrect && <span style={{ marginLeft: 8 }}>✓</span>}
                          </button>
                        );
                      })}
                    </div>
                  );
                } catch {
                  return (
                    <div style={{ marginLeft: 32, padding: 12, background: "#fee2e2", borderRadius: 8, color: "#991b1b" }}>
                      选项解析失败
                    </div>
                  );
                }
              })()}

              {/* Fill Blank Input */}
              {q.type === "fill_blank" && (
                <div style={{ marginLeft: 32 }}>
                  <input
                    type="text"
                    value={userAnswer}
                    onChange={(e) => {
                      if (!isAnswered) {
                        setAnswers(prev => ({ ...prev, [questionId]: e.target.value }));
                      }
                    }}
                    disabled={isAnswered}
                    placeholder="请输入答案"
                    style={{
                      width: "100%",
                      maxWidth: 400,
                      padding: "12px 16px",
                      fontSize: 14,
                      fontWeight: 700,
                      color: isAnswered ? (isCorrect ? "#065f46" : "#991b1b") : COLORS.textStrong,
                      background: isAnswered
                        ? (isCorrect ? "linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)" : "linear-gradient(135deg, #fee2e2 0%, #fecaca 100%)")
                        : "#ffffff",
                      border: isAnswered
                        ? (isCorrect ? "2px solid #10b981" : "2px solid #ef4444")
                        : `2px solid ${COLORS.primary}`,
                      borderRadius: 8,
                      outline: "none"
                    }}
                  />
                </div>
              )}

              {/* Short Answer / Calculation Hint */}
              {(q.type === "short_answer" || q.type === "calculation") && (
                <div style={{
                  marginLeft: 32,
                  padding: "12px 16px",
                  background: "linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%)",
                  border: "2px solid #3b82f6",
                  borderRadius: 8,
                  display: "flex",
                  alignItems: "center",
                  gap: 8
                }}>
                  <span style={{ fontSize: 16 }}>📝</span>
                  <div style={{ fontSize: 13, fontWeight: 900, color: "#1e40af" }}>
                    这是一道{q.type === "short_answer" ? "简答" : "计算"}题，请在纸上完成后对照答案
                  </div>
                </div>
              )}

              {/* Answer Feedback */}
              {isAnswered && (
                <div style={{ marginTop: 16, marginLeft: 32 }}>
                  {(q.type === "short_answer" || q.type === "calculation" || q.type === "essay") ? (
                    <div style={{
                      padding: 16,
                      background: "linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)",
                      border: "2px solid #0ea5e9",
                      borderRadius: 8
                    }}>
                      <div style={{ fontWeight: 950, color: "#0c4a6e", marginBottom: 8 }}>参考答案:</div>
                      <div style={{
                        color: COLORS.text,
                        fontWeight: 700,
                        lineHeight: 1.7,
                        whiteSpace: "pre-wrap"
                      }}>
                        {correctAnswer || "暂无参考答案"}
                      </div>
                    </div>
                  ) : (
                    <div style={{
                      fontSize: 14,
                      fontWeight: 900,
                      color: isCorrect ? "#065f46" : "#991b1b",
                      marginBottom: 8
                    }}>
                      {isCorrect ? "✓ 回答正确!" : `✗ 回答错误，正确答案: ${correctAnswer}`}
                    </div>
                  )}

                  {q.explanation && (
                    <div style={{
                      marginTop: 12,
                      padding: 12,
                      background: COLORS.panel,
                      borderRadius: 8,
                      fontSize: 14,
                      fontWeight: 700,
                      color: COLORS.text,
                      lineHeight: 1.7
                    }}>
                      <span style={{ fontWeight: 950 }}>解析: </span>
                      <ReactMarkdown
                        remarkPlugins={[remarkMath]}
                        rehypePlugins={[rehypeKatex]}
                      >
                        {preprocessLatex(q.explanation || "")}
                      </ReactMarkdown>
                    </div>
                  )}
                </div>
              )}

              {/* Difficulty Badge and Save Button */}
              <div style={{
                marginTop: 16,
                marginLeft: 32,
                display: "flex",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
              }}>
                <div style={{
                  display: "inline-block",
                  padding: "4px 10px",
                  background: "rgba(251, 191, 36, 0.2)",
                  borderRadius: 6,
                  fontSize: 12,
                  fontWeight: 900,
                  color: "#92400e"
                }}>
                  难度 {q.difficulty}/5
                </div>
                {/* 收藏按钮 - 提交后显示 */}
                {isAnswered && (
                  <button
                    onClick={() => saveToReviewBank(qItem, isCorrect)}
                    disabled={savedQuestionIds.has(qItem.id) || savingQuestionId === qItem.id}
                    style={{
                      padding: "4px 10px",
                      borderRadius: 6,
                      border: savedQuestionIds.has(qItem.id) ? "1px solid #93c5fd" : "1px solid #e2e8f0",
                      background: savedQuestionIds.has(qItem.id) ? "rgba(30, 58, 138, 0.08)" : "#fff",
                      color: savedQuestionIds.has(qItem.id) ? "#1e3a8a" : "#64748b",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: savedQuestionIds.has(qItem.id) ? "default" : "pointer",
                    }}
                  >
                    {savingQuestionId === qItem.id ? "收藏中..." : savedQuestionIds.has(qItem.id) ? "已收藏" : "收藏到复习题库"}
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {/* Submit Button */}
        {!submitted && (
          <div style={{
            position: "sticky",
            bottom: 24,
            padding: 16,
            background: "white",
            borderRadius: 12,
            boxShadow: "0 -4px 20px rgba(0, 0, 0, 0.1)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center"
          }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: COLORS.textMuted }}>
              已答: {Object.keys(answers).length}/{totalQuestions} 题
            </div>
            <button
              onClick={handleSubmit}
              disabled={Object.keys(answers).length === 0}
              style={{
                padding: "12px 32px",
                background: Object.keys(answers).length === 0
                  ? "#9ca3af"
                  : `linear-gradient(135deg, ${COLORS.primary} 0%, #1e40af 100%)`,
                color: "white",
                border: "none",
                borderRadius: 10,
                fontWeight: 900,
                cursor: Object.keys(answers).length === 0 ? "not-allowed" : "pointer",
                fontSize: 16,
                boxShadow: Object.keys(answers).length === 0
                  ? "none"
                  : "0 4px 12px rgba(30, 58, 138, 0.3)"
              }}
            >
              提交答案
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
