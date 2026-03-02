"use client";

import { useState } from "react";
import Link from "next/link";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

type SectionDetailProps = {
  section: {
    id: string;
    name: string;
    description: string | null;
    learningGoals: string | null;
    estimatedMinutes: number | null;
    order: number;
    module: {
      id: string;
      name: string;
      course: {
        id: string;
        name: string;
        subject: string;
      };
    };
    createdBy: {
      name: string;
      email: string;
    };
    contentBlocks: Array<{
      id: string;
      type: string;
      title: string;
      content: string;
      order: number;
      mediaUrl: string | null;
      mediaType: string | null;
      status: string;
      versions: Array<{
        versionTag: string;
        createdAt: Date;
      }>;
    }>;
    questions: Array<{
      id: string;
      type: string;
      question: string;
      options: string | null;
      correctAnswer: string | null;
      explanation: string | null;
      difficulty: number;
      usageMode: string;
      tags: string | null;
    }>;
    questionSets: Array<{
      id: string;
      name: string;
      description: string | null;
      type: string;
      _count: {
        questions: number;
      };
    }>;
  };
};

export default function SectionDetailReadonlyClient({ section }: SectionDetailProps) {
  const [activeTab, setActiveTab] = useState<"content" | "questions" | "sets">("content");

  // 解析学习目标
  let learningGoals: string[] = [];
  try {
    if (section.learningGoals) {
      learningGoals = JSON.parse(section.learningGoals);
    }
  } catch {
    learningGoals = [];
  }

  // 获取内容块类型标签
  const getContentTypeLabel = (type: string) => {
    const labels: { [key: string]: string } = {
      concept: "概念讲解",
      example: "示例",
      practice: "练习",
      summary: "总结",
      discussion: "讨论",
      activity: "活动",
      video: "视频",
      reference: "参考资料",
    };
    return labels[type] || type;
  };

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
      <div style={{ marginBottom: 20, display: "flex", alignItems: "center", gap: 8 }}>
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
        <span style={{ color: "rgba(15,23,42,0.3)" }}>/</span>
        <Link
          href={`/in-class-teacher/course-library/${section.module.course.id}`}
          style={{
            color: "var(--primary)",
            textDecoration: "none",
            fontSize: 14,
            fontWeight: 700,
          }}
        >
          {section.module.course.name}
        </Link>
        <span style={{ color: "rgba(15,23,42,0.3)" }}>/</span>
        <span style={{ color: "rgba(15,23,42,0.55)", fontSize: 14, fontWeight: 700 }}>
          {section.module.name}
        </span>
        <span style={{ color: "rgba(15,23,42,0.3)" }}>/</span>
        <span style={{ color: "#0b1220", fontSize: 14, fontWeight: 900 }}>
          {section.name}
        </span>
      </div>

      {/* 小节标题 */}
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
            {section.name}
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
            {section.module.course.subject}
          </span>
          {section.estimatedMinutes && (
            <span style={{ fontSize: 13, color: "rgba(15,23,42,0.55)", fontWeight: 700 }}>
              预计时长: {section.estimatedMinutes} 分钟
            </span>
          )}
        </div>

        {section.description && (
          <p style={{ fontSize: 14, color: "rgba(15,23,42,0.65)", lineHeight: 1.6, margin: 0 }}>
            {section.description}
          </p>
        )}

        {/* 学习目标 */}
        {learningGoals.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <div style={{ fontSize: 14, fontWeight: 900, color: "#0b1220", marginBottom: 8 }}>
              学习目标
            </div>
            <ul style={{ margin: 0, paddingLeft: 20 }}>
              {learningGoals.map((goal, index) => (
                <li key={index} style={{ fontSize: 13, color: "rgba(15,23,42,0.65)", marginBottom: 4 }}>
                  {goal}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Tab 切换 */}
      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        <button
          onClick={() => setActiveTab("content")}
          style={{
            padding: "10px 20px",
            borderRadius: 10,
            border: activeTab === "content" ? "none" : "1px solid var(--border)",
            background: activeTab === "content" ? "var(--primary)" : "white",
            color: activeTab === "content" ? "white" : "var(--muted)",
            fontSize: 14,
            fontWeight: 900,
            cursor: "pointer",
          }}
        >
          内容块 ({section.contentBlocks.length})
        </button>
        <button
          onClick={() => setActiveTab("questions")}
          style={{
            padding: "10px 20px",
            borderRadius: 10,
            border: activeTab === "questions" ? "none" : "1px solid var(--border)",
            background: activeTab === "questions" ? "var(--primary)" : "white",
            color: activeTab === "questions" ? "white" : "var(--muted)",
            fontSize: 14,
            fontWeight: 900,
            cursor: "pointer",
          }}
        >
          题目 ({section.questions.length})
        </button>
        <button
          onClick={() => setActiveTab("sets")}
          style={{
            padding: "10px 20px",
            borderRadius: 10,
            border: activeTab === "sets" ? "none" : "1px solid var(--border)",
            background: activeTab === "sets" ? "var(--primary)" : "white",
            color: activeTab === "sets" ? "white" : "var(--muted)",
            fontSize: 14,
            fontWeight: 900,
            cursor: "pointer",
          }}
        >
          题集 ({section.questionSets.length})
        </button>
      </div>

      {/* 内容块列表 */}
      {activeTab === "content" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {section.contentBlocks.length === 0 ? (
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
              <div style={{ fontSize: 16, fontWeight: 900 }}>暂无内容块</div>
            </div>
          ) : (
            section.contentBlocks.map((block) => (
              <div
                key={block.id}
                style={{
                  background: "#ffffff",
                  border: "1px solid rgba(15,23,42,0.10)",
                  borderRadius: 14,
                  padding: 20,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                  <span
                    style={{
                      padding: "4px 10px",
                      background: "rgba(83, 66, 91, 0.1)",
                      color: "#53425B",
                      borderRadius: 6,
                      fontSize: 12,
                      fontWeight: 900,
                    }}
                  >
                    {getContentTypeLabel(block.type)}
                  </span>
                  <h3
                    style={{
                      fontSize: 16,
                      fontWeight: 900,
                      color: "#0b1220",
                      margin: 0,
                    }}
                  >
                    {block.title}
                  </h3>
                </div>

                {/* Markdown 内容 */}
                <div
                  style={{
                    fontSize: 14,
                    color: "rgba(15,23,42,0.75)",
                    lineHeight: 1.7,
                  }}
                >
                  <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
                    {block.content}
                  </ReactMarkdown>
                </div>

                {/* 媒体 */}
                {block.mediaUrl && (
                  <div style={{ marginTop: 12 }}>
                    {block.mediaType?.startsWith("image") ? (
                      <img
                        src={block.mediaUrl}
                        alt=""
                        style={{ maxWidth: "100%", borderRadius: 8 }}
                      />
                    ) : block.mediaType?.startsWith("video") ? (
                      <video
                        src={block.mediaUrl}
                        controls
                        style={{ maxWidth: "100%", borderRadius: 8 }}
                      />
                    ) : (
                      <a
                        href={block.mediaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "8px 12px",
                          background: "var(--panel-2)",
                          borderRadius: 8,
                          fontSize: 13,
                          fontWeight: 700,
                          color: "var(--primary)",
                          textDecoration: "none",
                        }}
                      >
                        查看附件
                      </a>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* 题目列表 */}
      {activeTab === "questions" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {section.questions.length === 0 ? (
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
              <div style={{ fontSize: 16, fontWeight: 900 }}>暂无题目</div>
            </div>
          ) : (
            section.questions.map((question, index) => {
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
                  key={question.id}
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
      )}

      {/* 题集列表 */}
      {activeTab === "sets" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {section.questionSets.length === 0 ? (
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
              <div style={{ fontSize: 16, fontWeight: 900 }}>暂无题集</div>
            </div>
          ) : (
            section.questionSets.map((set) => (
              <Link
                key={set.id}
                href={`/in-class-teacher/course-library/question-sets/${set.id}`}
                style={{ textDecoration: "none", color: "inherit" }}
              >
                <div
                  style={{
                    background: "#ffffff",
                    border: "1px solid rgba(15,23,42,0.10)",
                    borderRadius: 14,
                    padding: 20,
                    cursor: "pointer",
                    transition: "all 0.15s",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.boxShadow = "0 4px 12px rgba(15,23,42,0.1)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.boxShadow = "none";
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 16, fontWeight: 900, color: "#0b1220", marginBottom: 4 }}>
                        {set.name}
                      </div>
                      {set.description && (
                        <div style={{ fontSize: 13, color: "rgba(15,23,42,0.55)" }}>
                          {set.description}
                        </div>
                      )}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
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
                        {set._count.questions} 道题
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  );
}
