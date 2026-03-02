"use client";

import Link from "next/link";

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
        options: string | null;
        correctAnswer: string | null;
        explanation: string | null;
        difficulty: number;
      };
    }>;
  };
};

export default function QuestionSetDetailReadonlyClient({ questionSet }: QuestionSetDetailProps) {
  // 获取难度标签
  const getDifficultyLabel = (difficulty: number) => {
    const labels = ["简单", "较易", "中等", "较难", "困难"];
    return labels[difficulty - 1] || "未知";
  };

  // 获取题型标签
  const getQuestionTypeLabel = (type: string) => {
    const labels: { [key: string]: string } = {
      choice: "选择题",
      fill: "填空题",
      judge: "判断题",
      short: "简答题",
      open: "开放题",
    };
    return labels[type] || type;
  };

  return (
    <div style={{ maxWidth: 1600, margin: "0 auto" }}>
      {/* 面包屑 */}
      <div style={{ marginBottom: 20, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <Link
          href="/in-class-teacher/course-library"
          style={{
            color: "var(--primary)",
            textDecoration: "none",
            fontSize: 14,
            fontWeight: 700,
          }}
        >
          课程库
        </Link>
        {questionSet.section && (
          <>
            <span style={{ color: "rgba(15,23,42,0.3)" }}>/</span>
            <Link
              href={`/in-class-teacher/course-library/${questionSet.section.module.course.id}`}
              style={{
                color: "var(--primary)",
                textDecoration: "none",
                fontSize: 14,
                fontWeight: 700,
              }}
            >
              {questionSet.section.module.course.name}
            </Link>
            <span style={{ color: "rgba(15,23,42,0.3)" }}>/</span>
            <Link
              href={`/in-class-teacher/course-library/sections/${questionSet.section.id}`}
              style={{
                color: "var(--primary)",
                textDecoration: "none",
                fontSize: 14,
                fontWeight: 700,
              }}
            >
              {questionSet.section.name}
            </Link>
          </>
        )}
        <span style={{ color: "rgba(15,23,42,0.3)" }}>/</span>
        <span style={{ color: "#0b1220", fontSize: 14, fontWeight: 900 }}>
          {questionSet.name}
        </span>
      </div>

      {/* 题集标题 */}
      <div
        style={{
          background: "#ffffff",
          border: "1px solid rgba(15,23,42,0.10)",
          borderRadius: 14,
          padding: 24,
          marginBottom: 20,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
          <h1
            style={{
              fontSize: 24,
              fontWeight: 950,
              color: "#0b1220",
              margin: 0,
            }}
          >
            {questionSet.name}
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

        <div style={{ display: "flex", gap: 12, marginBottom: 12 }}>
          <span
            style={{
              padding: "4px 10px",
              background: "var(--primary-soft-15)",
              color: "var(--primary)",
              borderRadius: 6,
              fontSize: 12,
              fontWeight: 900,
            }}
          >
            {questionSet.questions.length} 道题目
          </span>
          {questionSet.section && (
            <span style={{ fontSize: 13, color: "rgba(15,23,42,0.55)", fontWeight: 700 }}>
              {questionSet.section.module.course.subject}
            </span>
          )}
        </div>

        {questionSet.description && (
          <p style={{ fontSize: 14, color: "rgba(15,23,42,0.65)", lineHeight: 1.6, margin: 0 }}>
            {questionSet.description}
          </p>
        )}
      </div>

      {/* 题目列表 */}
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {questionSet.questions.length === 0 ? (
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
            <div style={{ fontSize: 16, fontWeight: 900 }}>题集中暂无题目</div>
          </div>
        ) : (
          questionSet.questions.map((item, index) => {
            const question = item.question;
            // 解析选项 - 支持字符串数组或对象数组格式
            type OptionItem = { label?: string; text?: string; isCorrect?: boolean } | string;
            let parsedOptions: OptionItem[] = [];
            try {
              if (question.options) {
                parsedOptions = JSON.parse(question.options);
              }
            } catch {
              parsedOptions = [];
            }

            // 获取选项文本
            const getOptionText = (opt: OptionItem): string => {
              if (typeof opt === "string") return opt;
              return opt.text || opt.label || "";
            };

            // 检查是否是正确答案
            const isCorrectOption = (opt: OptionItem, optIndex: number): boolean => {
              if (typeof opt === "object" && opt.isCorrect) return true;
              return question.correctAnswer === String.fromCharCode(65 + optIndex);
            };

            return (
              <div
                key={item.id}
                style={{
                  background: "#ffffff",
                  border: "1px solid rgba(15,23,42,0.10)",
                  borderRadius: 14,
                  padding: 20,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                  <span style={{ fontSize: 14, fontWeight: 900, color: "var(--primary)" }}>
                    #{index + 1}
                  </span>
                  <span
                    style={{
                      padding: "4px 10px",
                      background: "var(--primary-soft-15)",
                      color: "var(--primary)",
                      borderRadius: 6,
                      fontSize: 12,
                      fontWeight: 900,
                    }}
                  >
                    {getQuestionTypeLabel(question.type)}
                  </span>
                  <span
                    style={{
                      padding: "4px 10px",
                      background: "rgba(143, 151, 121, 0.15)",
                      color: "#6B7355",
                      borderRadius: 6,
                      fontSize: 12,
                      fontWeight: 900,
                    }}
                  >
                    {getDifficultyLabel(question.difficulty)}
                  </span>
                </div>

                <div
                  style={{
                    fontSize: 15,
                    fontWeight: 700,
                    color: "#0b1220",
                    marginBottom: 12,
                    lineHeight: 1.6,
                  }}
                >
                  {question.question}
                </div>

                {/* 选项 */}
                {parsedOptions.length > 0 && (
                  <div style={{ marginBottom: 12 }}>
                    {parsedOptions.map((option, optIndex) => {
                      const optionText = getOptionText(option);
                      const isCorrect = isCorrectOption(option, optIndex);
                      return (
                        <div
                          key={optIndex}
                          style={{
                            padding: "8px 12px",
                            background: isCorrect ? "rgba(143, 151, 121, 0.15)" : "#f8fafc",
                            border: isCorrect ? "1px solid #8F9779" : "1px solid rgba(15,23,42,0.08)",
                            borderRadius: 8,
                            marginBottom: 6,
                            fontSize: 14,
                            color: "#0b1220",
                          }}
                        >
                          <span style={{ fontWeight: 700, marginRight: 8 }}>
                            {String.fromCharCode(65 + optIndex)}.
                          </span>
                          {optionText}
                          {isCorrect && (
                            <span style={{ marginLeft: 8, color: "#6B7355", fontWeight: 900, fontSize: 12 }}>
                              (正确答案)
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 答案和解析 */}
                {question.correctAnswer && parsedOptions.length === 0 && (
                  <div
                    style={{
                      padding: 12,
                      background: "rgba(143, 151, 121, 0.1)",
                      borderRadius: 8,
                      marginBottom: 12,
                    }}
                  >
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#6B7355", marginBottom: 4 }}>
                      答案
                    </div>
                    <div style={{ fontSize: 14, color: "#0b1220" }}>{question.correctAnswer}</div>
                  </div>
                )}

                {question.explanation && (
                  <div
                    style={{
                      padding: 12,
                      background: "#f8fafc",
                      borderRadius: 8,
                      borderLeft: "3px solid var(--primary)",
                    }}
                  >
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--primary)", marginBottom: 4 }}>
                      解析
                    </div>
                    <div style={{ fontSize: 14, color: "rgba(15,23,42,0.75)", lineHeight: 1.6 }}>
                      {question.explanation}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
