"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import "./review-bank.css";

interface SavedQuestion {
  id: string;
  sourceType: string;
  questionType: string;
  content: string;
  answer: string;
  options: any;
  subject: string | null;
  topic: string | null;
  difficulty: string | null;
  wasCorrect: boolean | null;
  note: string | null;
  practiceCount: number;
  correctCount: number;
  lastPracticedAt: string | null;
  createdAt: string;
}

interface Stats {
  total: number;
  bySource: Record<string, number>;
  wrongCount: number;
}

type FilterType = "all" | "ai_flashcard" | "teacher_question" | "self_study" | "wrong";
type PracticeMode = "all" | "selected" | "wrong";

const FILTER_LABELS: Record<FilterType, string> = {
  all: "全部",
  ai_flashcard: "AI 闪卡",
  teacher_question: "任务",
  self_study: "自学",
  wrong: "错题",
};

const SOURCE_TAG_CLASS: Record<string, string> = {
  ai_flashcard: "ai",
  self_study: "study",
  teacher_question: "teacher",
};

const SOURCE_LABEL: Record<string, string> = {
  ai_flashcard: "AI",
  self_study: "自学",
  teacher_question: "老师",
};

export default function ReviewBankPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<SavedQuestion[]>([]);
  const [stats, setStats] = useState<Stats>({ total: 0, bySource: {}, wrongCount: 0 });
  const [subjects, setSubjects] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [filterType, setFilterType] = useState<FilterType>("all");
  const [filterSubject, setFilterSubject] = useState<string>("");

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectMode, setSelectMode] = useState(false);

  const [practiceMode, setPracticeMode] = useState<PracticeMode | null>(null);
  const [practicing, setPracticing] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [practiceQuestions, setPracticeQuestions] = useState<SavedQuestion[]>([]);
  const [practiceAnswers, setPracticeAnswers] = useState<Map<string, { answer: string; correct: boolean }>>(new Map());
  const [showAnswer, setShowAnswer] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (filterType === "ai_flashcard" || filterType === "teacher_question" || filterType === "self_study") {
        params.set("sourceType", filterType);
      }
      if (filterType === "wrong") params.set("onlyWrong", "true");
      if (filterSubject) params.set("subject", filterSubject);

      const res = await fetch(`/api/student/review-bank?${params}`);
      const data = await res.json();
      if (!res.ok || !data.ok) { setError(data.error || "加载失败"); return; }

      setQuestions(data.questions);
      setStats(data.stats);
      setSubjects(data.subjects);
    } catch {
      setError("加载数据失败");
    } finally {
      setLoading(false);
    }
  }, [filterType, filterSubject]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleDeleteSelected = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`确定要删除选中的 ${selectedIds.size} 道题目吗？`)) return;
    try {
      const res = await fetch("/api/student/review-bank/batch-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selectedIds) }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setSelectedIds(new Set());
        setSelectMode(false);
        loadData();
      } else {
        alert(data.error || "删除失败");
      }
    } catch { alert("删除失败"); }
  };

  const startPractice = (mode: PracticeMode) => {
    let target: SavedQuestion[] = [];
    if (mode === "all") target = [...questions];
    else if (mode === "selected") target = questions.filter((q) => selectedIds.has(q.id));
    else if (mode === "wrong") target = questions.filter((q) => q.wasCorrect === false);

    if (target.length === 0) { alert("没有可练习的题目"); return; }
    target.sort(() => Math.random() - 0.5);
    setPracticeQuestions(target);
    setPracticeAnswers(new Map());
    setCurrentIndex(0);
    setShowAnswer(false);
    setPracticing(true);
  };

  const submitAnswer = async (questionId: string, userAnswer: string, isCorrect: boolean) => {
    setPracticeAnswers((prev) => {
      const m = new Map(prev);
      m.set(questionId, { answer: userAnswer, correct: isCorrect });
      return m;
    });
    try {
      await fetch(`/api/student/review-bank/${questionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ practiceResult: isCorrect }),
      });
    } catch {}
    setShowAnswer(true);
  };

  const nextQuestion = () => {
    if (currentIndex < practiceQuestions.length - 1) { setCurrentIndex(currentIndex + 1); setShowAnswer(false); }
  };
  const prevQuestion = () => {
    if (currentIndex > 0) { setCurrentIndex(currentIndex - 1); setShowAnswer(false); }
  };
  const endPractice = () => {
    setPracticing(false);
    setPracticeQuestions([]);
    setPracticeAnswers(new Map());
    setCurrentIndex(0);
    loadData();
  };

  // ---------- Practice view (keep inline styles, no reference) ----------
  if (practicing && practiceQuestions.length > 0) {
    const currentQ = practiceQuestions[currentIndex];
    const hasAnswered = practiceAnswers.has(currentQ.id);
    const answerResult = practiceAnswers.get(currentQ.id);
    const correctCount = Array.from(practiceAnswers.values()).filter((a) => a.correct).length;
    const answeredCount = practiceAnswers.size;

    return (
      <div style={{ minHeight: "100vh", background: "#f1f5f9", padding: 24 }}>
        <div>
          {/* Progress */}
          <div style={{ marginBottom: 24 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: "#94A3B8" }}>
                第 {currentIndex + 1} / {practiceQuestions.length} 题
              </span>
              <span style={{ fontSize: 14, fontWeight: 700, color: "#059669" }}>
                正确 {correctCount} / 已答 {answeredCount}
              </span>
            </div>
            <div style={{ height: 8, background: "rgba(15,23,42,0.10)", borderRadius: 4, overflow: "hidden" }}>
              <div style={{ width: `${((currentIndex + 1) / practiceQuestions.length) * 100}%`, height: "100%", background: "#1e3a8a", transition: "width 0.3s" }} />
            </div>
          </div>

          {/* Question card */}
          <div style={{ background: "white", borderRadius: 16, padding: 32, boxShadow: "0 4px 24px rgba(0,0,0,0.08)", marginBottom: 24 }}>
            <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
              <span className={`rb-tag ${SOURCE_TAG_CLASS[currentQ.sourceType] || "ai"}`}>
                {currentQ.sourceType === "ai_flashcard" ? "AI 闪卡" : currentQ.sourceType === "self_study" ? "自学" : "任务"}
              </span>
              {currentQ.subject && <span className="rb-tag subject">{currentQ.subject}</span>}
            </div>
            <div style={{ fontSize: 18, lineHeight: 1.8, color: "#0b1220", marginBottom: 24 }}>
              <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{currentQ.content}</ReactMarkdown>
            </div>

            {/* Options */}
            {currentQ.options && Array.isArray(currentQ.options) && currentQ.options.length > 0 && (
              <div style={{ marginBottom: 24 }}>
                {currentQ.options.map((opt: any, idx: number) => {
                  const isSelected = answerResult?.answer === opt.label;
                  const isCorrectOpt = opt.isCorrect;
                  const show = hasAnswered && showAnswer;
                  let bg = "white", border = "rgba(15,23,42,0.10)";
                  if (show) {
                    if (isCorrectOpt) { bg = "rgba(5,150,105,0.08)"; border = "#059669"; }
                    else if (isSelected) { bg = "rgba(220,38,38,0.08)"; border = "#dc2626"; }
                  } else if (isSelected) { bg = "rgba(30,58,138,0.08)"; border = "#1e3a8a"; }

                  return (
                    <div key={idx} onClick={() => { if (!hasAnswered) submitAnswer(currentQ.id, opt.label, opt.isCorrect); }}
                      style={{ padding: "12px 16px", marginBottom: 8, background: bg, border: `2px solid ${border}`, borderRadius: 8, cursor: hasAnswered ? "default" : "pointer", transition: "all 0.2s" }}>
                      <span style={{ fontWeight: 900, marginRight: 12 }}>{opt.label}.</span>
                      <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]} components={{ p: ({ children }) => <span>{children}</span> }}>{opt.text}</ReactMarkdown>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Flip card */}
            {currentQ.questionType === "flip" && (
              <div>
                {!showAnswer ? (
                  <button onClick={() => setShowAnswer(true)} style={{ width: "100%", padding: 16, background: "#1e3a8a", color: "white", border: "none", borderRadius: 8, fontSize: 16, fontWeight: 900, cursor: "pointer" }}>显示答案</button>
                ) : (
                  <div>
                    <div style={{ padding: 16, background: "rgba(5,150,105,0.08)", border: "1px solid #059669", borderRadius: 8, marginBottom: 16 }}>
                      <div style={{ fontSize: 12, fontWeight: 900, color: "#059669", marginBottom: 8 }}>答案</div>
                      <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{currentQ.answer}</ReactMarkdown>
                    </div>
                    {!hasAnswered && (
                      <div style={{ display: "flex", gap: 12 }}>
                        <button onClick={() => submitAnswer(currentQ.id, "wrong", false)} style={{ flex: 1, padding: 12, background: "rgba(220,38,38,0.08)", color: "#dc2626", border: "1px solid #dc2626", borderRadius: 8, fontSize: 14, fontWeight: 900, cursor: "pointer" }}>没答对</button>
                        <button onClick={() => submitAnswer(currentQ.id, "correct", true)} style={{ flex: 1, padding: 12, background: "rgba(5,150,105,0.08)", color: "#059669", border: "1px solid #059669", borderRadius: 8, fontSize: 14, fontWeight: 900, cursor: "pointer" }}>答对了</button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Answer result (choice) */}
            {hasAnswered && showAnswer && currentQ.questionType !== "flip" && (
              <div style={{ padding: 16, background: answerResult?.correct ? "rgba(5,150,105,0.08)" : "rgba(220,38,38,0.08)", border: `1px solid ${answerResult?.correct ? "#059669" : "#dc2626"}`, borderRadius: 8 }}>
                <div style={{ fontSize: 14, fontWeight: 900, color: answerResult?.correct ? "#059669" : "#dc2626", marginBottom: 8 }}>
                  {answerResult?.correct ? "回答正确！" : "回答错误"}
                </div>
                <div style={{ fontSize: 14, color: "#334155" }}>
                  正确答案：
                  <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]} components={{ p: ({ children }) => <span>{children}</span> }}>{currentQ.answer}</ReactMarkdown>
                </div>
              </div>
            )}
          </div>

          {/* Nav buttons */}
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <button onClick={prevQuestion} disabled={currentIndex === 0}
              style={{ padding: "12px 24px", background: currentIndex === 0 ? "#f8fafc" : "white", border: "1px solid rgba(15,23,42,0.10)", borderRadius: 8, fontSize: 14, fontWeight: 900, color: currentIndex === 0 ? "#94A3B8" : "#0b1220", cursor: currentIndex === 0 ? "not-allowed" : "pointer" }}>
              上一题
            </button>
            <button onClick={endPractice} style={{ padding: "12px 24px", background: "white", border: "1px solid #dc2626", borderRadius: 8, fontSize: 14, fontWeight: 900, color: "#dc2626", cursor: "pointer" }}>
              结束练习
            </button>
            {currentIndex < practiceQuestions.length - 1 ? (
              <button onClick={nextQuestion} disabled={!hasAnswered}
                style={{ padding: "12px 24px", background: hasAnswered ? "#1e3a8a" : "#f8fafc", border: "none", borderRadius: 8, fontSize: 14, fontWeight: 900, color: hasAnswered ? "white" : "#94A3B8", cursor: hasAnswered ? "pointer" : "not-allowed" }}>
                下一题
              </button>
            ) : (
              <button onClick={endPractice} disabled={!hasAnswered}
                style={{ padding: "12px 24px", background: hasAnswered ? "#059669" : "#f8fafc", border: "none", borderRadius: 8, fontSize: 14, fontWeight: 900, color: hasAnswered ? "white" : "#94A3B8", cursor: hasAnswered ? "pointer" : "not-allowed" }}>
                完成练习
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---------- Main view ----------
  return (
    <div>
      {/* Header */}
      <div className="rb-page-header">
        <h1 className="rb-page-title">复习题库</h1>
        <p className="rb-page-desc">收藏的题目可以随时重做，巩固知识点</p>
      </div>

      {/* Stats grid */}
      <div className="rb-stats-grid">
        <div className="rb-stat-card">
          <div className="rb-stat-num">{stats.total}</div>
          <div className="rb-stat-label">总题目</div>
        </div>
        <div className="rb-stat-card">
          <div className="rb-stat-num">{stats.bySource.ai_flashcard || 0}</div>
          <div className="rb-stat-label">AI 闪卡</div>
        </div>
        <div className="rb-stat-card">
          <div className="rb-stat-num">{stats.bySource.teacher_question || 0}</div>
          <div className="rb-stat-label">任务</div>
        </div>
        <div className="rb-stat-card">
          <div className="rb-stat-num">{stats.wrongCount}</div>
          <div className="rb-stat-label">错题</div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="rb-toolbar">
        <div className="rb-filter-pills">
          {(["all", "ai_flashcard", "teacher_question", "self_study", "wrong"] as FilterType[]).map((type) => (
            <button key={type} className={`rb-filter-pill${filterType === type ? " active" : ""}`} onClick={() => setFilterType(type)}>
              {FILTER_LABELS[type]}
            </button>
          ))}
        </div>

        {subjects.length > 0 && (
          <select className="rb-subject-select" value={filterSubject} onChange={(e) => setFilterSubject(e.target.value)}>
            <option value="">全部科目</option>
            {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        )}

        <div className="rb-action-pills" style={{ marginLeft: "auto" }}>
          <button className={`rb-action-btn${selectMode ? " active" : ""}`} onClick={() => { setSelectMode(!selectMode); if (selectMode) setSelectedIds(new Set()); }}>
            {selectMode ? "取消选择" : "选择题目"}
          </button>

          {questions.length > 0 && (
            <>
              <button className="rb-action-btn primary" onClick={() => startPractice("all")}>全部重做</button>
              {stats.wrongCount > 0 && (
                <button className="rb-action-btn danger" onClick={() => startPractice("wrong")}>只练错题</button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Select mode bar */}
      {selectMode && (
        <div className="rb-select-bar">
          <span className="rb-select-count">已选择 {selectedIds.size} 道题目</span>
          <div style={{ flex: 1 }} />
          {selectedIds.size > 0 && (
            <>
              <button className="rb-action-btn primary" onClick={() => startPractice("selected")}>练习选中</button>
              <button className="rb-action-btn danger" onClick={handleDeleteSelected}>删除选中</button>
            </>
          )}
        </div>
      )}

      {/* Error */}
      {error && <div className="rb-error">{error}</div>}

      {/* Content */}
      {loading ? (
        <div className="rb-loading">加载中...</div>
      ) : questions.length === 0 ? (
        <div className="rb-empty-card">
          <div className="rb-empty-illustration">
            <div className="rb-cards-stack">
              <div className="rb-stack-card" />
              <div className="rb-stack-card" />
              <div className="rb-stack-card" />
              <div className="rb-stack-sparkle" />
              <div className="rb-stack-sparkle" />
              <div className="rb-stack-sparkle" />
            </div>
          </div>
          <div className="rb-empty-title">复习题库为空</div>
          <div className="rb-empty-hint">在 AI 闪卡练习或老师布置的练习中收藏题目</div>
          <div className="rb-empty-actions">
            <button className="rb-empty-action primary" onClick={() => router.push("/student/ai")}>
              <svg viewBox="0 0 24 24"><path d="M12 2a4 4 0 0 1 4 4c0 1.95-1.4 3.58-3.25 3.93L12 22" /><path d="M12 2a4 4 0 0 0-4 4c0 1.95 1.4 3.58 3.25 3.93" /><line x1="4.5" y1="9" x2="19.5" y2="9" /></svg>
              AI 闪卡练习
            </button>
            <button className="rb-empty-action" onClick={() => router.push("/student/tasks")}>
              <svg viewBox="0 0 24 24"><path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>
              去做任务
            </button>
          </div>
        </div>
      ) : (
        <div className="rb-question-list">
          {questions.map((q) => (
            <div
              key={q.id}
              className={`rb-question-card${selectMode ? " selectable" : ""}${selectedIds.has(q.id) ? " selected" : ""}`}
              onClick={() => {
                if (selectMode) {
                  setSelectedIds((prev) => {
                    const s = new Set(prev);
                    if (s.has(q.id)) s.delete(q.id); else s.add(q.id);
                    return s;
                  });
                }
              }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                {selectMode && (
                  <input type="checkbox" checked={selectedIds.has(q.id)} onChange={() => {}} style={{ marginTop: 4, accentColor: "var(--color-student)" }} />
                )}
                <div style={{ flex: 1 }}>
                  <div className="rb-question-tags">
                    <span className={`rb-tag ${SOURCE_TAG_CLASS[q.sourceType] || "ai"}`}>
                      {SOURCE_LABEL[q.sourceType] || "AI"}
                    </span>
                    {q.subject && <span className="rb-tag subject">{q.subject}</span>}
                    {q.wasCorrect === false && <span className="rb-tag wrong">错题</span>}
                  </div>
                  <div style={{ fontSize: 15, lineHeight: 1.6, color: "var(--text-heading)", overflow: "hidden", textOverflow: "ellipsis", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical" }}>
                    <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{q.content}</ReactMarkdown>
                  </div>
                  <div className="rb-question-stats">
                    练习 {q.practiceCount} 次 · 正确 {q.correctCount} 次
                    {q.lastPracticedAt && ` · 上次练习 ${new Date(q.lastPracticedAt).toLocaleDateString()}`}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
