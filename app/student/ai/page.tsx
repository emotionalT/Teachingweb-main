"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import AIClient from "./AIClient";
import FlashcardPractice from "./FlashcardPractice";
import { SUBJECTS } from "@/lib/subjects";
import "./ai-page.css";

type Mode = "chat" | "flashcard";

const MODELS = [
  { id: "gemini-3-flash-preview", label: "天琴（快速）" },
  { id: "gemini-3-pro-preview", label: "天枢（精准）" },
];

const LS_MODEL = "student_ai_model";
const LS_SUBJECT = "student_ai_subject";

export default function StudentAIPage() {
  const [mode, setMode] = useState<Mode>("chat");
  const [subject, setSubject] = useState("通用");
  const [model, setModel] = useState(MODELS[0].id);

  const subjects = useMemo(() => ["通用", ...SUBJECTS], []);

  useEffect(() => {
    const sm = localStorage.getItem(LS_MODEL);
    const ss = localStorage.getItem(LS_SUBJECT);
    if (sm) setModel(sm);
    if (ss) setSubject(ss);
  }, []);

  useEffect(() => { localStorage.setItem(LS_MODEL, model); }, [model]);
  useEffect(() => { localStorage.setItem(LS_SUBJECT, subject); }, [subject]);

  const clearChatRef = useRef<() => void>(() => {});

  const modelLabel = MODELS.find((m) => m.id === model)?.label.split("（")[0] || "天琴";

  return (
    <div className="ai-page">
      <div className="ai-topbar">
        <div className="ai-topbar-left">
          <span className="ai-page-title">AI 学习助手</span>
          <div className="ai-tabs">
            <button
              className={`ai-tab${mode === "chat" ? " active" : ""}`}
              onClick={() => setMode("chat")}
            >
              AI 对话
            </button>
            <button
              className={`ai-tab${mode === "flashcard" ? " active" : ""}`}
              onClick={() => setMode("flashcard")}
            >
              闪卡练习
            </button>
          </div>
        </div>
        {mode === "chat" && (
          <div className="chat-selectors">
            <div className="selector-group">
              <span className="selector-label">学科</span>
              <select className="selector" value={subject} onChange={(e) => setSubject(e.target.value)}>
                {subjects.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="selector-group">
              <span className="selector-label">模型</span>
              <select className="selector" value={model} onChange={(e) => setModel(e.target.value)}>
                {MODELS.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
            </div>
            <button className="new-chat-btn" onClick={() => clearChatRef.current()}>
              <svg viewBox="0 0 24 24">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              新对话
            </button>
          </div>
        )}
      </div>

      {mode === "chat" ? (
        <AIClient subject={subject} model={model} modelLabel={modelLabel} onClearRef={clearChatRef} />
      ) : (
        <FlashcardPractice />
      )}
    </div>
  );
}
