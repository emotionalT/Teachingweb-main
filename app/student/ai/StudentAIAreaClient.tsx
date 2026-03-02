"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

type Role = "user" | "assistant";
type Msg = { role: Role; text: string; ts: number };

type AiProfile = {
  id: string;
  name: string;
  desc: string;
};

const PROFILES: AiProfile[] = [
  { id: "tutor", name: "Tutor（讲解型）", desc: "适合问概念、做题、一步步推导。" },
  { id: "coach", name: "Coach（监督型）", desc: "适合拆任务、制定计划、督促执行。" },
  { id: "checker", name: "Checker（检查型）", desc: "适合检查答案、找漏洞、提改进点。" },
  { id: "free", name: "Free Chat（自由问答）", desc: "随便聊，想到什么问什么。" },
];

function threadKey(profileId: string) {
  return `student_ai_free_thread_${profileId}`;
}

function loadThread(profileId: string): Msg[] {
  if (typeof window === "undefined") return [];
  const raw = window.localStorage.getItem(threadKey(profileId));
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr
      .map((m: any) => ({
        role: (m?.role === "assistant" ? "assistant" : "user") as Role,
        text: typeof m?.text === "string" ? m.text : "",
        ts: typeof m?.ts === "number" ? m.ts : Date.now(),
      }))
      .slice(-80);
  } catch {
    return [];
  }
}

function saveThread(profileId: string, thread: Msg[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(threadKey(profileId), JSON.stringify(thread.slice(-80)));
}

// LaTeX预处理函数：自动为LaTeX命令添加数学模式定界符
function preprocessLatex(content: string): string {
  // 先保护已经有定界符的内容
  const protectedRanges: Array<{start: number, end: number}> = [];

  // 保护 $...$ 和 $$...$$ 和 \[...\] 和 \(...\)
  const delimiters = [
    { start: /\$\$/g, end: /\$\$/g, inline: false },
    { start: /\$/g, end: /\$/g, inline: true },
    { start: /\\\[/g, end: /\\\]/g, inline: false },
    { start: /\\\(/g, end: /\\\)/g, inline: true },
  ];

  delimiters.forEach(delimiter => {
    let startMatch;
    const startRegex = new RegExp(delimiter.start.source, 'g');
    while ((startMatch = startRegex.exec(content)) !== null) {
      const endRegex = new RegExp(delimiter.end.source, 'g');
      endRegex.lastIndex = startMatch.index + startMatch[0].length;
      const endMatch = endRegex.exec(content);
      if (endMatch) {
        protectedRanges.push({ start: startMatch.index, end: endMatch.index + endMatch[0].length });
      }
    }
  });

  // 检查位置是否在保护范围内
  const isProtected = (index: number) => {
    return protectedRanges.some(range => index >= range.start && index < range.end);
  };

  let result = content;
  const replacements: Array<{index: number, length: number, replacement: string}> = [];

  // 模式1: 检测 \command 或 \command{...} 形式
  const latexCommandRegex = /\\[a-zA-Z]+(\{[^}]*\})?/g;
  let match;

  while ((match = latexCommandRegex.exec(content)) !== null) {
    if (!isProtected(match.index)) {
      const before = content[match.index - 1];
      const after = content[match.index + match[0].length];

      if (before !== '$' && after !== '$') {
        replacements.push({
          index: match.index,
          length: match[0].length,
          replacement: `$${match[0]}$`
        });
      }
    }
  }

  // 模式2: 检测括号中包含LaTeX的表达式，如 (a \in A) 或 (a \notin B)
  const parenLatexRegex = /\(([^)]*\\[a-zA-Z]+[^)]*)\)/g;
  while ((match = parenLatexRegex.exec(content)) !== null) {
    if (!isProtected(match.index)) {
      const before = content[match.index - 1];
      const after = content[match.index + match[0].length];

      if (before !== '$' && after !== '$') {
        replacements.push({
          index: match.index,
          length: match[0].length,
          replacement: `$${match[0]}$`
        });
      }
    }
  }

  // 按倒序应用替换，避免索引错位
  replacements.sort((a, b) => b.index - a.index);
  replacements.forEach(r => {
    result = result.substring(0, r.index) + r.replacement + result.substring(r.index + r.length);
  });

  return result;
}

export default function StudentAIAreaClient() {
  const [profileId, setProfileId] = useState<string>("tutor");
  const profile = useMemo(() => PROFILES.find((p) => p.id === profileId)!, [profileId]);

  const [mounted, setMounted] = useState(false);
  const [thread, setThread] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // 切换 profile 时加载对应 thread
  useEffect(() => {
    if (!mounted) return;
    setThread(loadThread(profileId));
  }, [mounted, profileId]);

  // 自动滚到底
  useEffect(() => {
    if (!mounted) return;
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [mounted, thread, loading]);

  function showToast(text: string) {
    setToast(text);
    window.setTimeout(() => setToast(null), 1800);
  }

  async function send() {
    const q = input.trim();
    if (!q || loading) return;

    const next: Msg[] = [...thread, { role: "user", text: q, ts: Date.now() }];
    setThread(next);
    saveThread(profileId, next);
    setInput("");
    setLoading(true);

    try {
      // 这里调用你现有的 /ai route
      const res = await fetch("/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileId, // 前端把“选择的AI”传过去
          question: q,
        }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(errText || `HTTP ${res.status}`);
      }

      const data = await res.json().catch(() => null);
      const answer =
        typeof data?.answer === "string"
          ? data.answer
          : typeof data?.text === "string"
          ? data.text
          : "（AI 没有返回可显示的文本）";

      const done: Msg[] = [...next, { role: "assistant", text: answer, ts: Date.now() }];
      setThread(done);
      saveThread(profileId, done);
    } catch (e: any) {
      showToast(`发送失败：${e?.message || "unknown error"}`);
      const done: Msg[] = [
        ...next,
        { role: "assistant", text: "（出错了：无法获取回答。请稍后重试）", ts: Date.now() },
      ];
      setThread(done);
      saveThread(profileId, done);
    } finally {
      setLoading(false);
    }
  }

  function clear() {
    if (thread.length > 0) {
      setShowClearConfirm(true);
    }
  }

  function confirmClear() {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(threadKey(profileId));
    }
    setThread([]);
    setShowClearConfirm(false);
    showToast("已清空");
  }

  if (!mounted) {
    // 防止 hydration mismatch
    return <div style={{ padding: 12, color: "#6b7280" }}>Loading...</div>;
  }

  return (
    <div style={{ display: "grid", gap: 12 }}>
      {/* 顶部选择栏 */}
      <div
        style={{
          border: "1px solid #e5e7eb",
          borderRadius: 14,
          padding: 12,
          background: "#fff",
          boxShadow: "0 10px 25px rgba(17, 24, 39, 0.06)",
        }}
      >
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ fontWeight: 900, fontSize: 16 }}>选择 AI：</div>
          <select
            value={profileId}
            onChange={(e) => setProfileId(e.target.value)}
            style={{
              padding: "8px 10px",
              borderRadius: 10,
              border: "1px solid #e5e7eb",
              background: "#fff",
              fontWeight: 700,
            }}
          >
            {PROFILES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <div style={{ flex: 1 }} />

          <button
            onClick={clear}
            style={{
              position: "relative",
              padding: "8px 16px",
              borderRadius: 10,
              border: "none",
              background: "#3b82f6",
              color: "white",
              fontWeight: 900,
              cursor: "pointer",
              transition: "all 0.2s",
              overflow: "hidden",
              boxShadow: "0 2px 8px rgba(59, 130, 246, 0.3)",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "#2563eb";
              e.currentTarget.style.transform = "translateY(-1px)";
              e.currentTarget.style.boxShadow = "0 4px 12px rgba(59, 130, 246, 0.4)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "#3b82f6";
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow = "0 2px 8px rgba(59, 130, 246, 0.3)";
            }}
          >
            {/* 三角形装饰 */}
            <div
              style={{
                position: "absolute",
                top: 0,
                right: 0,
                width: 0,
                height: 0,
                borderStyle: "solid",
                borderWidth: "0 24px 24px 0",
                borderColor: "transparent rgba(255, 255, 255, 0.2) transparent transparent",
              }}
            />
            <span style={{ position: "relative", zIndex: 1 }}>🆕 开启新对话</span>
          </button>
        </div>

        <div style={{ marginTop: 8, color: "#6b7280" }}>{profile.desc}</div>
      </div>

      {/* 消息区 */}
      <div
        style={{
          border: "1px solid #e5e7eb",
          borderRadius: 14,
          background: "#fff",
          boxShadow: "0 10px 25px rgba(17, 24, 39, 0.06)",
          overflow: "hidden",
        }}
      >
        <div style={{ padding: 12, borderBottom: "1px solid #eef2f7", fontWeight: 900 }}>
          对话
        </div>

        <div
          ref={listRef}
          style={{
            maxHeight: 600,
            overflow: "auto",
            padding: 12,
            display: "grid",
            gap: 10,
          }}
        >
          {thread.length === 0 ? (
            <div style={{ color: "#6b7280" }}>
              你可以直接提问：比如“帮我把今天的学习任务拆成 3 步”。
            </div>
          ) : (
            thread.map((m, idx) => (
              <div
                key={idx}
                style={{
                  justifySelf: m.role === "user" ? "end" : "start",
                  maxWidth: "85%",
                  padding: "10px 12px",
                  borderRadius: 14,
                  border: "1px solid #e5e7eb",
                  background: m.role === "user" ? "#eef6ff" : "#f9fafb",
                  whiteSpace: "pre-wrap",
                  lineHeight: 1.45,
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 900, color: "#6b7280", marginBottom: 4 }}>
                  {m.role === "user" ? "你" : "AI"}
                </div>
                <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
                  {preprocessLatex(m.text)}
                </ReactMarkdown>
              </div>
            ))
          )}

          {loading && (
            <div style={{ color: "#6b7280", fontWeight: 700 }}>AI 正在回复中...</div>
          )}
        </div>

        {/* 输入栏 */}
        <div style={{ padding: 12, borderTop: "1px solid #eef2f7", display: "flex", gap: 10 }}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="输入你的问题…"
            onKeyDown={(e) => {
              if (e.key === "Enter") send();
            }}
            style={{
              flex: 1,
              padding: "12px 12px",
              borderRadius: 12,
              border: "1px solid #e5e7eb",
              outline: "none",
            }}
          />
          <button
            onClick={send}
            disabled={loading || !input.trim()}
            style={{
              padding: "12px 14px",
              borderRadius: 12,
              border: "1px solid #1a73e8",
              background: loading || !input.trim() ? "#e5e7eb" : "#1a73e8",
              color: loading || !input.trim() ? "#6b7280" : "#fff",
              fontWeight: 900,
              cursor: loading || !input.trim() ? "not-allowed" : "pointer",
            }}
          >
            发送
          </button>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div
          style={{
            position: "fixed",
            right: 18,
            bottom: 18,
            background: "#111827",
            color: "#fff",
            padding: "10px 12px",
            borderRadius: 12,
            fontWeight: 800,
            boxShadow: "0 10px 25px rgba(0,0,0,0.25)",
          }}
        >
          {toast}
        </div>
      )}

      {/* 自定义确认对话框 */}
      {showClearConfirm && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
          }}
          onClick={() => setShowClearConfirm(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "relative",
              background: "white",
              borderRadius: 16,
              padding: 32,
              maxWidth: 480,
              width: "90%",
              boxShadow: "0 20px 60px rgba(0, 0, 0, 0.3)",
              overflow: "hidden",
            }}
          >
            {/* 右上角三角形装饰 */}
            <div
              style={{
                position: "absolute",
                top: 0,
                right: 0,
                width: 0,
                height: 0,
                borderStyle: "solid",
                borderWidth: "0 80px 80px 0",
                borderColor: "transparent #3b82f6 transparent transparent",
                opacity: 0.1,
              }}
            />

            {/* 内容 */}
            <div style={{ position: "relative", zIndex: 1 }}>
              {/* 图标和标题 */}
              <div style={{ textAlign: "center", marginBottom: 24 }}>
                <div
                  style={{
                    width: 64,
                    height: 64,
                    margin: "0 auto 16px",
                    background: "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)",
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 32,
                    boxShadow: "0 8px 24px rgba(59, 130, 246, 0.3)",
                  }}
                >
                  🆕
                </div>
                <div style={{ fontSize: 20, fontWeight: 950, color: "#0f172a", marginBottom: 8 }}>
                  开启新对话
                </div>
                <div style={{ fontSize: 14, fontWeight: 600, color: "#64748b", lineHeight: 1.6 }}>
                  当前对话记录将被清空，此操作不可撤销
                </div>
              </div>

              {/* 按钮组 */}
              <div style={{ display: "flex", gap: 12 }}>
                <button
                  onClick={() => setShowClearConfirm(false)}
                  style={{
                    flex: 1,
                    padding: "12px 24px",
                    background: "#f1f5f9",
                    color: "#475569",
                    border: "2px solid #e2e8f0",
                    borderRadius: 10,
                    fontSize: 14,
                    fontWeight: 900,
                    cursor: "pointer",
                    transition: "all 0.2s",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "#e2e8f0";
                    e.currentTarget.style.borderColor = "#cbd5e1";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "#f1f5f9";
                    e.currentTarget.style.borderColor = "#e2e8f0";
                  }}
                >
                  取消
                </button>
                <button
                  onClick={confirmClear}
                  style={{
                    position: "relative",
                    flex: 1,
                    padding: "12px 24px",
                    background: "#3b82f6",
                    color: "white",
                    border: "none",
                    borderRadius: 10,
                    fontSize: 14,
                    fontWeight: 900,
                    cursor: "pointer",
                    transition: "all 0.2s",
                    overflow: "hidden",
                    boxShadow: "0 4px 12px rgba(59, 130, 246, 0.3)",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "#2563eb";
                    e.currentTarget.style.transform = "translateY(-2px)";
                    e.currentTarget.style.boxShadow = "0 6px 16px rgba(59, 130, 246, 0.4)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "#3b82f6";
                    e.currentTarget.style.transform = "translateY(0)";
                    e.currentTarget.style.boxShadow = "0 4px 12px rgba(59, 130, 246, 0.3)";
                  }}
                >
                  {/* 三角形装饰 */}
                  <div
                    style={{
                      position: "absolute",
                      top: 0,
                      right: 0,
                      width: 0,
                      height: 0,
                      borderStyle: "solid",
                      borderWidth: "0 32px 32px 0",
                      borderColor: "transparent rgba(255, 255, 255, 0.2) transparent transparent",
                    }}
                  />
                  <span style={{ position: "relative", zIndex: 1 }}>确认清空</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
