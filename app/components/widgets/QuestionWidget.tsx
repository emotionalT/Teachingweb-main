"use client";

import { useState, useEffect } from "react";

interface QuestionWidgetProps {
  config: {
    questionId: string;
  };
  preview?: boolean; // 预览模式
}

export default function QuestionWidget({ config, preview = false }: QuestionWidgetProps) {
  const [question, setQuestion] = useState<any>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<string>("");
  const [showResult, setShowResult] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchQuestion();
  }, [config.questionId]);

  const fetchQuestion = async () => {
    try {
      const res = await fetch(`/api/questions/${config.questionId}`);
      const data = await res.json();
      if (data.ok) {
        setQuestion(data.question);
      }
    } catch (error) {
      console.error("获取题目失败:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = () => {
    setShowResult(true);
  };

  const handleReset = () => {
    setSelectedAnswer("");
    setShowResult(false);
  };

  if (loading) {
    return (
      <div style={{
        padding: 16,
        border: "2px dashed #ADBC9F",
        borderRadius: 8,
        background: "#f8fafc",
        textAlign: "center",
        color: "#64748b",
      }}>
        加载题目中...
      </div>
    );
  }

  if (!question) {
    return (
      <div style={{
        padding: 16,
        border: "2px dashed #ef4444",
        borderRadius: 8,
        background: "#fef2f2",
        textAlign: "center",
        color: "#dc2626",
      }}>
        题目不存在或已删除
      </div>
    );
  }

  // 安全地解析options
  let options = [];
  try {
    if (question.options) {
      // 如果已经是对象，直接使用；否则解析JSON字符串
      options = typeof question.options === 'string'
        ? JSON.parse(question.options)
        : question.options;
    }
  } catch (error) {
    console.error("解析options失败:", error, "原始值:", question.options);
    options = [];
  }

  const isCorrect = selectedAnswer === question.correctAnswer;

  return (
    <div style={{
      padding: 20,
      border: "2px solid #ADBC9F",
      borderRadius: 12,
      background: "white",
      marginBottom: 16,
      boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
    }}>
      {/* 题目标题 */}
      <div style={{
        display: "flex",
        alignItems: "center",
        marginBottom: 12,
        gap: 8,
      }}>
        <span style={{
          background: "#ADBC9F",
          color: "#12372A",
          padding: "4px 12px",
          borderRadius: 6,
          fontSize: 12,
          fontWeight: 900,
        }}>
          {question.type === "choice" ? "选择题" : "题目"}
        </span>
        <span style={{
          color: "#64748b",
          fontSize: 12,
        }}>
          难度: {"⭐".repeat(question.difficulty || 2)}
        </span>
      </div>

      {/* 题目内容 */}
      <div style={{
        fontSize: 16,
        fontWeight: 600,
        color: "#12372A",
        marginBottom: 16,
        lineHeight: 1.6,
      }}>
        {question.question}
      </div>

      {/* 简答题和计算题提示 */}
      {(question.type === "short_answer" || question.type === "calculation") && (
        <div style={{
          padding: "12px 16px",
          background: "linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%)",
          border: "2px solid #3b82f6",
          borderRadius: 8,
          display: "flex",
          alignItems: "center",
          gap: 8,
          marginBottom: 16,
        }}>
          <span style={{ fontSize: 18 }}>📸</span>
          <div style={{ fontSize: 13, fontWeight: 900, color: "#1e40af", lineHeight: 1.5 }}>
            请将解答过程写在纸上，拍照后在页面下方的"提交作业"区域上传附件
          </div>
        </div>
      )}

      {/* 选项 */}
      {question.type === "choice" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
          {options.map((option: any, index: number) => {
            const optionLabel = String.fromCharCode(65 + index); // A, B, C, D
            const isSelected = selectedAnswer === option.text;
            const isCorrectOption = showResult && option.text === question.correctAnswer;
            const isWrongSelection = showResult && isSelected && !isCorrect;

            return (
              <button
                key={index}
                disabled={showResult || preview}
                onClick={() => !showResult && setSelectedAnswer(option.text)}
                style={{
                  padding: "12px 16px",
                  border: `2px solid ${
                    isCorrectOption
                      ? "#22c55e"
                      : isWrongSelection
                      ? "#ef4444"
                      : isSelected
                      ? "#ADBC9F"
                      : "#e2e8f0"
                  }`,
                  borderRadius: 8,
                  background: isCorrectOption
                    ? "#f0fdf4"
                    : isWrongSelection
                    ? "#fef2f2"
                    : isSelected
                    ? "#fbfbea"
                    : "white",
                  textAlign: "left",
                  cursor: showResult || preview ? "not-allowed" : "pointer",
                  transition: "all 0.2s",
                  fontSize: 14,
                  fontWeight: isSelected ? 700 : 400,
                  color: isCorrectOption
                    ? "#16a34a"
                    : isWrongSelection
                    ? "#dc2626"
                    : "#334155",
                }}
              >
                <span style={{ fontWeight: 900, marginRight: 8 }}>{optionLabel}.</span>
                {option.text}
                {isCorrectOption && " ✓"}
                {isWrongSelection && " ✗"}
              </button>
            );
          })}
        </div>
      )}

      {/* 操作按钮 */}
      {!preview && (
        <div style={{ display: "flex", gap: 8 }}>
          {!showResult ? (
            <button
              onClick={handleSubmit}
              disabled={!selectedAnswer}
              style={{
                padding: "10px 20px",
                background: selectedAnswer ? "#436850" : "#94a3b8",
                color: "white",
                border: "none",
                borderRadius: 8,
                fontWeight: 900,
                cursor: selectedAnswer ? "pointer" : "not-allowed",
                transition: "all 0.2s",
              }}
            >
              提交答案
            </button>
          ) : (
            <button
              onClick={handleReset}
              style={{
                padding: "10px 20px",
                background: "#ADBC9F",
                color: "#12372A",
                border: "none",
                borderRadius: 8,
                fontWeight: 900,
                cursor: "pointer",
                transition: "all 0.2s",
              }}
            >
              重新作答
            </button>
          )}
        </div>
      )}

      {/* 答案解析 */}
      {showResult && question.explanation && (
        <div style={{
          marginTop: 16,
          padding: 16,
          background: isCorrect ? "#f0fdf4" : "#fef2f2",
          border: `2px solid ${isCorrect ? "#22c55e" : "#ef4444"}`,
          borderRadius: 8,
        }}>
          <div style={{
            fontWeight: 900,
            marginBottom: 8,
            color: isCorrect ? "#16a34a" : "#dc2626",
          }}>
            {isCorrect ? "回答正确！" : "✗ 回答错误"}
          </div>
          <div style={{ fontSize: 14, color: "#334155", lineHeight: 1.6 }}>
            <strong>解析：</strong>
            {question.explanation}
          </div>
        </div>
      )}

      {preview && (
        <div style={{
          marginTop: 12,
          padding: 8,
          background: "#f1f5f9",
          borderRadius: 6,
          fontSize: 12,
          color: "#64748b",
          textAlign: "center",
        }}>
          预览模式 - 学生端可作答
        </div>
      )}
    </div>
  );
}
