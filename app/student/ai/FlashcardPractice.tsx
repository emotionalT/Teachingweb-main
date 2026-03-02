"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

interface Option {
  label: string;
  text: string;
  isCorrect: boolean;
}

interface Flashcard {
  id: number;
  question: string;
  answer: string;
  options: Option[];
  selectedOption: string | null;
  isCorrect: boolean | null;
  submitted: boolean;
  flipped: boolean;
}

type PracticeMode = "choice" | "flip";

const GRADES = [
  "小学一年级", "小学二年级", "小学三年级", "小学四年级", "小学五年级", "小学六年级",
  "初一", "初二", "初三",
  "高一", "高二", "高三",
];

const SUBJECTS = [
  "语文", "数学", "英语", "物理", "化学", "生物", "历史", "地理", "政治",
];

const DIFFICULTIES = [
  { value: "easy", label: "简单", description: "基础概念和简单记忆" },
  { value: "medium", label: "中等", description: "需要一定理解和应用" },
  { value: "hard", label: "困难", description: "综合运用和深度理解" },
];

export default function FlashcardPractice() {
  const [grade, setGrade] = useState("");
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState("medium");
  const [cardCount, setCardCount] = useState(5);
  const [practiceMode, setPracticeMode] = useState<PracticeMode>("choice");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [practiceStarted, setPracticeStarted] = useState(false);
  const [practiceCompleted, setPracticeCompleted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedCardIds, setSavedCardIds] = useState<Set<number>>(new Set());
  const [savingCardId, setSavingCardId] = useState<number | null>(null);

  const saveToReviewBank = async (card: Flashcard) => {
    setSavingCardId(card.id);
    try {
      const resp = await fetch("/api/student/review-bank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceType: "ai_flashcard",
          questionType: practiceMode,
          content: card.question,
          answer: card.answer,
          options: practiceMode === "choice" ? card.options : null,
          subject,
          topic,
          difficulty,
          wasCorrect: card.isCorrect,
        }),
      });
      const data = await resp.json();
      if (resp.ok && data.ok) {
        setSavedCardIds((prev) => new Set([...prev, card.id]));
      } else {
        alert(data.error || "收藏失败");
      }
    } catch {
      alert("收藏失败");
    } finally {
      setSavingCardId(null);
    }
  };

  const generateCards = async () => {
    if (!grade || !subject || !topic.trim()) {
      setError("请填写完整信息：年级、学科和主题");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const resp = await fetch("/api/ai/generate-flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ grade, subject, topic, difficulty, cardCount, mode: practiceMode }),
      });
      if (!resp.ok) throw new Error(`请求失败: ${resp.status}`);
      const data = await resp.json();
      if (!data.ok) throw new Error(data.error || "生成失败");
      const flashcards = data.flashcards;
      if (!Array.isArray(flashcards) || flashcards.length === 0) throw new Error("未能生成有效的练习题");

      const newCards: Flashcard[] = flashcards.map(
        (item: { question: string; options: Option[]; answer: string }, idx: number) => ({
          id: idx,
          question: item.question,
          answer: item.answer,
          options: item.options || [],
          selectedOption: null,
          isCorrect: null,
          submitted: false,
          flipped: false,
        })
      );
      setCards(newCards);
      setCurrentIndex(0);
      setPracticeStarted(true);
      setPracticeCompleted(false);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "生成练习题失败";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const selectOption = (label: string) => {
    if (cards[currentIndex].submitted) return;
    setCards(cards.map((card, idx) => (idx === currentIndex ? { ...card, selectedOption: label } : card)));
  };

  const submitAnswer = () => {
    const currentCard = cards[currentIndex];
    if (!currentCard.selectedOption) return;
    const selectedOpt = currentCard.options.find((o) => o.label === currentCard.selectedOption);
    const isCorrect = selectedOpt?.isCorrect || false;
    setCards(cards.map((card, idx) => (idx === currentIndex ? { ...card, submitted: true, isCorrect } : card)));
  };

  const flipCard = () => {
    setCards(cards.map((card, idx) => (idx === currentIndex ? { ...card, flipped: !card.flipped } : card)));
  };

  const markAsKnown = (known: boolean) => {
    setCards(cards.map((card, idx) => (idx === currentIndex ? { ...card, submitted: true, isCorrect: known } : card)));
  };

  const nextCard = () => {
    if (currentIndex < cards.length - 1) setCurrentIndex(currentIndex + 1);
    else completePractice();
  };

  const prevCard = () => {
    if (currentIndex > 0) setCurrentIndex(currentIndex - 1);
  };

  const completePractice = async () => {
    setPracticeCompleted(true);
    setSaving(true);
    try {
      const results = cards.map((card) => ({
        question: card.question,
        correctAnswer: card.answer,
        userAnswer:
          practiceMode === "choice"
            ? card.selectedOption
              ? `${card.selectedOption}. ${card.options.find((o) => o.label === card.selectedOption)?.text}`
              : "(未作答)"
            : card.isCorrect
            ? "已掌握"
            : "未掌握",
        isCorrect: card.isCorrect,
      }));
      const difficultyInfo = DIFFICULTIES.find((d) => d.value === difficulty);
      const response = await fetch("/api/student/flashcard-practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          grade,
          subject,
          topic,
          difficulty: difficultyInfo?.label || "中等",
          totalQuestions: cards.length,
          correctCount: cards.filter((c) => c.isCorrect).length,
          results,
        }),
      });
      const data = await response.json();
      if (!data.ok) console.error("保存练习记录失败:", data.error);
    } catch (err) {
      console.error("保存练习记录失败:", err);
    } finally {
      setSaving(false);
    }
  };

  const resetPractice = () => {
    setPracticeStarted(false);
    setPracticeCompleted(false);
    setCards([]);
    setCurrentIndex(0);
    setSavedCardIds(new Set());
  };

  const correctCount = cards.filter((c) => c.isCorrect === true).length;
  const answeredCount = cards.filter((c) => c.submitted).length;

  const modeLabel = practiceMode === "choice" ? "选择作答" : "翻卡记忆";
  const diffLabel = DIFFICULTIES.find((d) => d.value === difficulty)?.label || "中等";

  // ==================== Setup Page ====================
  if (!practiceStarted) {
    return (
      <div className="fc-content-area">
        <div className="fc-section-header">
          <div className="fc-section-title">AI 闪卡练习</div>
          <div className="fc-section-desc">告诉 AI 你想练习的内容，AI 会为你生成个性化的练习题</div>
        </div>

        {/* Mode selector */}
        <div className="fc-mode-cards">
          <button
            className={`fc-mode-card${practiceMode === "choice" ? " selected" : ""}`}
            onClick={() => setPracticeMode("choice")}
          >
            <div className="fc-mode-icon">✅</div>
            <div className="fc-mode-name">选择作答</div>
            <div className="fc-mode-desc">选择正确选项</div>
          </button>
          <button
            className={`fc-mode-card${practiceMode === "flip" ? " selected" : ""}`}
            onClick={() => setPracticeMode("flip")}
          >
            <div className="fc-mode-icon">🔄</div>
            <div className="fc-mode-name">翻卡记忆</div>
            <div className="fc-mode-desc">点击查看答案</div>
          </button>
        </div>

        {/* Form */}
        <div className="fc-form-card">
          <div className="fc-fields-row">
            <div className="fc-field-group">
              <div className="fc-field-label">
                <svg viewBox="0 0 24 24">
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                  <path d="M6 12v5c3 3 10 3 12 0v-5" />
                </svg>
                年级
              </div>
              <select className="fc-field-select" value={grade} onChange={(e) => setGrade(e.target.value)}>
                <option value="">请选择年级</option>
                {GRADES.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
            <div className="fc-field-group">
              <div className="fc-field-label">
                <svg viewBox="0 0 24 24">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                </svg>
                学科
              </div>
              <select className="fc-field-select" value={subject} onChange={(e) => setSubject(e.target.value)}>
                <option value="">请选择学科</option>
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="fc-field-group">
            <div className="fc-field-label">
              <svg viewBox="0 0 24 24">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              主题 / 知识点
            </div>
            <input
              type="text"
              className="fc-field-input"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="例如：三角函数、唐朝历史、牛顿运动定律…"
            />
          </div>

          <div className="fc-field-group">
            <div className="fc-field-label">
              <svg viewBox="0 0 24 24">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
              难度
            </div>
            <div className="fc-diff-pills">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d.value}
                  className={`fc-diff-pill${difficulty === d.value ? " selected" : ""}`}
                  onClick={() => setDifficulty(d.value)}
                >
                  {d.label}
                </button>
              ))}
            </div>
            <div className="fc-diff-hint">
              {DIFFICULTIES.find((d) => d.value === difficulty)?.description}
            </div>
          </div>

          <div className="fc-field-group">
            <div className="fc-slider-label-row">
              <div className="fc-field-label" style={{ marginBottom: 0 }}>
                <svg viewBox="0 0 24 24">
                  <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
                题目数量
              </div>
              <div>
                <span className="fc-slider-value">{cardCount}</span>{" "}
                <span className="fc-slider-unit">题</span>
              </div>
            </div>
            <input
              type="range"
              className="fc-slider"
              min={3}
              max={10}
              value={cardCount}
              onChange={(e) => setCardCount(Number(e.target.value))}
            />
            <div className="fc-slider-range">
              <span>3 题</span>
              <span>10 题</span>
            </div>
          </div>
        </div>

        {error && <div className="fc-error">{error}</div>}

        {/* Start */}
        <div className="fc-start-section">
          <button className="fc-start-btn" onClick={generateCards} disabled={loading}>
            {loading ? (
              "正在生成…"
            ) : (
              <>
                <svg viewBox="0 0 24 24">
                  <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
                开始练习
              </>
            )}
          </button>
          <div className="fc-summary-line">
            <span>{modeLabel}</span> · {diffLabel}难度 · <span>{cardCount}</span> 题
          </div>
        </div>
      </div>
    );
  }

  // ==================== Results Page ====================
  if (practiceCompleted) {
    const accuracy = cards.length > 0 ? Math.round((correctCount / cards.length) * 100) : 0;
    return (
      <div className="fc-content-area">
        <div
          style={{
            maxWidth: 600,
            margin: "0 auto",
            background: "#ffffff",
            border: "1px solid rgba(15, 23, 42, 0.10)",
            borderRadius: 16,
            padding: 32,
            boxShadow: "0 10px 30px rgba(15,23,42,0.08)",
            textAlign: "center",
          }}
        >
          <h3 style={{ fontSize: 20, fontWeight: 900, color: "#0f172a", marginBottom: 8, marginTop: 0 }}>
            练习完成!
          </h3>
          <p style={{ fontSize: 14, color: "#64748b", marginBottom: 24 }}>
            {grade} - {subject} - {topic}
          </p>

          <div style={{ display: "flex", justifyContent: "center", gap: 32, marginBottom: 24 }}>
            <div>
              <div style={{ fontSize: 36, fontWeight: 950, color: "#1e40af" }}>{correctCount}</div>
              <div style={{ fontSize: 13, color: "#64748b", fontWeight: 600 }}>
                {practiceMode === "choice" ? "正确" : "已掌握"}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 36, fontWeight: 950, color: "#b45309" }}>{cards.length - correctCount}</div>
              <div style={{ fontSize: 13, color: "#64748b", fontWeight: 600 }}>
                {practiceMode === "choice" ? "错误" : "需复习"}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 36, fontWeight: 950, color: "#0f172a" }}>{accuracy}%</div>
              <div style={{ fontSize: 13, color: "#64748b", fontWeight: 600 }}>
                {practiceMode === "choice" ? "正确率" : "掌握率"}
              </div>
            </div>
          </div>

          {saving && (
            <div style={{ fontSize: 13, color: "#64748b", marginBottom: 16 }}>正在保存练习记录...</div>
          )}

          <div style={{ textAlign: "left", marginBottom: 24 }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: "#0f172a", marginBottom: 12 }}>答题详情</div>
            <div style={{ display: "grid", gap: 8 }}>
              {cards.map((card, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    background: card.isCorrect ? "rgba(22, 163, 74, 0.08)" : "rgba(239, 68, 68, 0.08)",
                    border: `1px solid ${card.isCorrect ? "#86efac" : "#fca5a5"}`,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "#0f172a", flex: 1 }}>
                      {idx + 1}.{" "}
                      <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
                        {card.question}
                      </ReactMarkdown>
                    </div>
                    <button
                      onClick={() => saveToReviewBank(card)}
                      disabled={savedCardIds.has(card.id) || savingCardId === card.id}
                      style={{
                        padding: "4px 8px",
                        borderRadius: 4,
                        border: savedCardIds.has(card.id) ? "1px solid #93c5fd" : "1px solid #e2e8f0",
                        background: savedCardIds.has(card.id) ? "rgba(30, 58, 138, 0.08)" : "#fff",
                        color: savedCardIds.has(card.id) ? "#1e3a8a" : "#64748b",
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: savedCardIds.has(card.id) ? "default" : "pointer",
                        flexShrink: 0,
                        marginLeft: 8,
                      }}
                    >
                      {savingCardId === card.id ? "..." : savedCardIds.has(card.id) ? "已收藏" : "收藏"}
                    </button>
                  </div>
                  <div style={{ fontSize: 12, color: "#64748b" }}>
                    {practiceMode === "choice" ? (
                      <>
                        <span>你的选择: </span>
                        <span style={{ fontWeight: 700, color: card.isCorrect ? "#16a34a" : "#dc2626" }}>
                          {card.selectedOption
                            ? `${card.selectedOption}. ${card.options.find((o) => o.label === card.selectedOption)?.text}`
                            : "(未作答)"}
                        </span>
                        {!card.isCorrect && (
                          <span style={{ display: "block", marginTop: 4 }}>
                            正确答案:{" "}
                            <span style={{ fontWeight: 700, color: "#16a34a" }}>
                              {card.options.find((o) => o.isCorrect)?.label}.{" "}
                              {card.options.find((o) => o.isCorrect)?.text}
                            </span>
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        <span>答案: </span>
                        <span style={{ fontWeight: 700, color: "#16a34a" }}>{card.answer}</span>
                        <span style={{ marginLeft: 12, fontWeight: 700, color: card.isCorrect ? "#16a34a" : "#dc2626" }}>
                          ({card.isCorrect ? "已掌握" : "需复习"})
                        </span>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
            <button
              onClick={() => {
                setCurrentIndex(0);
                setPracticeCompleted(false);
                setCards(cards.map((c) => ({ ...c, selectedOption: null, isCorrect: null, submitted: false, flipped: false })));
              }}
              style={{
                padding: "12px 20px",
                borderRadius: 10,
                border: "1px solid #e2e8f0",
                background: "#fff",
                color: "#334155",
                fontSize: 14,
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              再练一次
            </button>
            <button
              onClick={resetPractice}
              style={{
                padding: "12px 20px",
                borderRadius: 10,
                border: "none",
                background: "linear-gradient(135deg, #1e40af 0%, #1d4ed8 100%)",
                color: "#fff",
                fontSize: 14,
                fontWeight: 800,
                cursor: "pointer",
                boxShadow: "0 4px 14px rgba(30, 64, 175, 0.35)",
              }}
            >
              新的练习
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== Practice Page ====================
  const currentCard = cards[currentIndex];

  return (
    <div className="fc-content-area">
      <div>
        {/* Progress */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: "#64748b" }}>
              {grade} - {subject} - {topic}
            </span>
            <span style={{ fontSize: 13, fontWeight: 700, color: "#1e40af" }}>
              {currentIndex + 1} / {cards.length}
            </span>
          </div>
          <div style={{ height: 6, background: "#e2e8f0", borderRadius: 3, overflow: "hidden" }}>
            <div
              style={{
                height: "100%",
                width: `${((currentIndex + 1) / cards.length) * 100}%`,
                background: "linear-gradient(90deg, #1e40af 0%, #1d4ed8 100%)",
                borderRadius: 3,
                transition: "width 0.3s ease",
              }}
            />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6, fontSize: 12, color: "#64748b" }}>
            <span>已答: {answeredCount}/{cards.length}</span>
            <span>{practiceMode === "choice" ? "正确" : "掌握"}: {correctCount}</span>
          </div>
        </div>

        {/* Card */}
        {practiceMode === "choice" ? (
          <div
            style={{
              background: "#ffffff",
              border: "1px solid rgba(15, 23, 42, 0.10)",
              borderRadius: 16,
              padding: 24,
              boxShadow: "0 10px 30px rgba(15,23,42,0.08)",
              marginBottom: 20,
            }}
          >
            <div
              style={{
                display: "inline-block",
                padding: "4px 12px",
                background: "rgba(30, 64, 175, 0.08)",
                borderRadius: 20,
                fontSize: 12,
                fontWeight: 800,
                color: "#1e40af",
                marginBottom: 16,
              }}
            >
              第 {currentIndex + 1} 题
            </div>

            <div style={{ fontSize: 16, fontWeight: 700, color: "#0f172a", lineHeight: 1.8, marginBottom: 20 }}>
              <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
                {currentCard.question}
              </ReactMarkdown>
            </div>

            <div style={{ display: "grid", gap: 10 }}>
              {currentCard.options.map((opt) => {
                const isSelected = currentCard.selectedOption === opt.label;
                const showResult = currentCard.submitted;
                const isCorrectOption = opt.isCorrect;

                let bgColor = "#fff";
                let borderColor = "#e2e8f0";
                let textColor = "#334155";

                if (showResult) {
                  if (isCorrectOption) {
                    bgColor = "rgba(22, 163, 74, 0.08)";
                    borderColor = "#86efac";
                    textColor = "#16a34a";
                  } else if (isSelected && !isCorrectOption) {
                    bgColor = "rgba(239, 68, 68, 0.08)";
                    borderColor = "#fca5a5";
                    textColor = "#dc2626";
                  }
                } else if (isSelected) {
                  bgColor = "rgba(30, 64, 175, 0.08)";
                  borderColor = "#1e40af";
                  textColor = "#1e40af";
                }

                return (
                  <button
                    key={opt.label}
                    onClick={() => selectOption(opt.label)}
                    disabled={currentCard.submitted}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 12,
                      padding: "14px 16px",
                      borderRadius: 12,
                      border: `2px solid ${borderColor}`,
                      background: bgColor,
                      color: textColor,
                      fontSize: 14,
                      fontWeight: 600,
                      cursor: currentCard.submitted ? "default" : "pointer",
                      textAlign: "left",
                      transition: "all 0.15s ease",
                      fontFamily: "inherit",
                    }}
                  >
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: 24,
                        height: 24,
                        borderRadius: "50%",
                        background: isSelected || (showResult && isCorrectOption) ? textColor : "#f1f5f9",
                        color: isSelected || (showResult && isCorrectOption) ? "#fff" : "#64748b",
                        fontSize: 12,
                        fontWeight: 800,
                        flexShrink: 0,
                      }}
                    >
                      {opt.label}
                    </span>
                    <span style={{ flex: 1 }}>
                      <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
                        {opt.text}
                      </ReactMarkdown>
                    </span>
                  </button>
                );
              })}
            </div>

            {currentCard.submitted && (
              <div
                style={{
                  marginTop: 16,
                  padding: 14,
                  borderRadius: 10,
                  background: currentCard.isCorrect ? "rgba(22, 163, 74, 0.08)" : "rgba(239, 68, 68, 0.08)",
                  border: `1px solid ${currentCard.isCorrect ? "#86efac" : "#fca5a5"}`,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ fontSize: 14, fontWeight: 800, color: currentCard.isCorrect ? "#16a34a" : "#dc2626" }}>
                    {currentCard.isCorrect ? "回答正确!" : "回答错误"}
                  </div>
                  <button
                    onClick={() => saveToReviewBank(currentCard)}
                    disabled={savedCardIds.has(currentCard.id) || savingCardId === currentCard.id}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 6,
                      border: savedCardIds.has(currentCard.id) ? "1px solid #93c5fd" : "1px solid #e2e8f0",
                      background: savedCardIds.has(currentCard.id) ? "rgba(30, 58, 138, 0.08)" : "#fff",
                      color: savedCardIds.has(currentCard.id) ? "#1e3a8a" : "#64748b",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: savedCardIds.has(currentCard.id) ? "default" : "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                    }}
                  >
                    {savingCardId === currentCard.id
                      ? "收藏中..."
                      : savedCardIds.has(currentCard.id)
                      ? "已收藏"
                      : "收藏到复习题库"}
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          // Flip mode
          <div
            onClick={() => !currentCard.submitted && flipCard()}
            style={{
              background: currentCard.flipped ? "linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)" : "#ffffff",
              border: "1px solid rgba(15, 23, 42, 0.10)",
              borderRadius: 16,
              padding: 32,
              boxShadow: "0 10px 30px rgba(15,23,42,0.08)",
              marginBottom: 20,
              minHeight: 200,
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              alignItems: "center",
              cursor: currentCard.submitted ? "default" : "pointer",
              transition: "all 0.3s ease",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: 16,
                left: 16,
                padding: "4px 12px",
                background: currentCard.flipped ? "rgba(22, 163, 74, 0.15)" : "rgba(30, 64, 175, 0.08)",
                borderRadius: 20,
                fontSize: 12,
                fontWeight: 800,
                color: currentCard.flipped ? "#16a34a" : "#1e40af",
              }}
            >
              第 {currentIndex + 1} 题
            </div>

            <div style={{ fontSize: 18, fontWeight: 700, color: "#0f172a", lineHeight: 1.8, textAlign: "center", padding: "20px 0" }}>
              {currentCard.flipped ? (
                <div>
                  <div style={{ fontSize: 12, color: "#16a34a", fontWeight: 800, marginBottom: 8 }}>答案</div>
                  <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
                    {currentCard.answer}
                  </ReactMarkdown>
                </div>
              ) : (
                <div>
                  <div style={{ fontSize: 12, color: "#1e40af", fontWeight: 800, marginBottom: 8 }}>问题</div>
                  <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
                    {currentCard.question}
                  </ReactMarkdown>
                </div>
              )}
            </div>

            {!currentCard.flipped && !currentCard.submitted && (
              <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 8 }}>点击卡片查看答案</div>
            )}

            {currentCard.flipped && !currentCard.submitted && (
              <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
                <button
                  onClick={(e) => { e.stopPropagation(); markAsKnown(false); }}
                  style={{
                    padding: "10px 20px",
                    borderRadius: 10,
                    border: "none",
                    background: "rgba(239, 68, 68, 0.1)",
                    color: "#dc2626",
                    fontSize: 14,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  需要复习
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); markAsKnown(true); }}
                  style={{
                    padding: "10px 20px",
                    borderRadius: 10,
                    border: "none",
                    background: "rgba(22, 163, 74, 0.1)",
                    color: "#16a34a",
                    fontSize: 14,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  已掌握
                </button>
              </div>
            )}

            {currentCard.submitted && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, marginTop: 16 }}>
                <div
                  style={{
                    padding: "8px 16px",
                    borderRadius: 20,
                    background: currentCard.isCorrect ? "rgba(22, 163, 74, 0.15)" : "rgba(239, 68, 68, 0.15)",
                    color: currentCard.isCorrect ? "#16a34a" : "#dc2626",
                    fontSize: 13,
                    fontWeight: 800,
                  }}
                >
                  {currentCard.isCorrect ? "已掌握" : "需复习"}
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); saveToReviewBank(currentCard); }}
                  disabled={savedCardIds.has(currentCard.id) || savingCardId === currentCard.id}
                  style={{
                    padding: "6px 12px",
                    borderRadius: 6,
                    border: savedCardIds.has(currentCard.id) ? "1px solid #93c5fd" : "1px solid #e2e8f0",
                    background: savedCardIds.has(currentCard.id) ? "rgba(30, 58, 138, 0.08)" : "#fff",
                    color: savedCardIds.has(currentCard.id) ? "#1e3a8a" : "#64748b",
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: savedCardIds.has(currentCard.id) ? "default" : "pointer",
                  }}
                >
                  {savingCardId === currentCard.id ? "收藏中..." : savedCardIds.has(currentCard.id) ? "已收藏" : "收藏到复习题库"}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Navigation */}
        <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
          <button
            onClick={prevCard}
            disabled={currentIndex === 0}
            style={{
              padding: "12px 20px",
              borderRadius: 10,
              border: "1px solid #e2e8f0",
              background: currentIndex === 0 ? "#f1f5f9" : "#fff",
              color: currentIndex === 0 ? "#94a3b8" : "#334155",
              fontSize: 14,
              fontWeight: 800,
              cursor: currentIndex === 0 ? "not-allowed" : "pointer",
            }}
          >
            上一题
          </button>

          {practiceMode === "choice" ? (
            !currentCard.submitted ? (
              <button
                onClick={submitAnswer}
                disabled={!currentCard.selectedOption}
                style={{
                  padding: "12px 24px",
                  borderRadius: 10,
                  border: "none",
                  background: !currentCard.selectedOption ? "#94a3b8" : "linear-gradient(135deg, #1e40af 0%, #1d4ed8 100%)",
                  color: "#fff",
                  fontSize: 14,
                  fontWeight: 800,
                  cursor: !currentCard.selectedOption ? "not-allowed" : "pointer",
                  boxShadow: !currentCard.selectedOption ? "none" : "0 4px 14px rgba(30, 64, 175, 0.35)",
                }}
              >
                提交答案
              </button>
            ) : (
              <button
                onClick={nextCard}
                style={{
                  padding: "12px 24px",
                  borderRadius: 10,
                  border: "none",
                  background: "linear-gradient(135deg, #1e40af 0%, #1d4ed8 100%)",
                  color: "#fff",
                  fontSize: 14,
                  fontWeight: 800,
                  cursor: "pointer",
                  boxShadow: "0 4px 14px rgba(30, 64, 175, 0.35)",
                }}
              >
                {currentIndex === cards.length - 1 ? "完成练习" : "下一题"}
              </button>
            )
          ) : (
            currentCard.submitted && (
              <button
                onClick={nextCard}
                style={{
                  padding: "12px 24px",
                  borderRadius: 10,
                  border: "none",
                  background: "linear-gradient(135deg, #1e40af 0%, #1d4ed8 100%)",
                  color: "#fff",
                  fontSize: 14,
                  fontWeight: 800,
                  cursor: "pointer",
                  boxShadow: "0 4px 14px rgba(30, 64, 175, 0.35)",
                }}
              >
                {currentIndex === cards.length - 1 ? "完成练习" : "下一题"}
              </button>
            )
          )}
        </div>

        <div style={{ textAlign: "center", marginTop: 20 }}>
          <button
            onClick={resetPractice}
            style={{
              padding: "8px 16px",
              borderRadius: 8,
              border: "none",
              background: "transparent",
              color: "#64748b",
              fontSize: 13,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            退出练习
          </button>
        </div>
      </div>
    </div>
  );
}
