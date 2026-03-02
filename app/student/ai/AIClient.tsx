"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

type ChatMsg = {
  role: "user" | "assistant";
  text: string;
  ts: number;
  images?: string[];
  pdfData?: string;
};

interface AIClientProps {
  subject: string;
  model: string;
  modelLabel: string;
  onClearRef: React.MutableRefObject<() => void>;
}

const LS_THREAD = "student_ai_free_thread_v1";

function safeJsonParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// LaTeX预处理函数：自动为LaTeX命令添加数学模式定界符
function preprocessLatex(content: string): string {
  const protectedRanges: Array<{ start: number; end: number }> = [];

  const delimiters = [
    { start: /\$\$/g, end: /\$\$/g },
    { start: /\$/g, end: /\$/g },
    { start: /\\\[/g, end: /\\\]/g },
    { start: /\\\(/g, end: /\\\)/g },
  ];

  delimiters.forEach((delimiter) => {
    let startMatch;
    const startRegex = new RegExp(delimiter.start.source, "g");
    while ((startMatch = startRegex.exec(content)) !== null) {
      const endRegex = new RegExp(delimiter.end.source, "g");
      endRegex.lastIndex = startMatch.index + startMatch[0].length;
      const endMatch = endRegex.exec(content);
      if (endMatch) {
        protectedRanges.push({ start: startMatch.index, end: endMatch.index + endMatch[0].length });
      }
    }
  });

  const isProtected = (index: number) =>
    protectedRanges.some((range) => index >= range.start && index < range.end);

  let result = content;
  const replacements: Array<{ index: number; length: number; replacement: string }> = [];

  const latexCommandRegex = /\\[a-zA-Z]+(\{[^}]*\})?/g;
  let match;

  while ((match = latexCommandRegex.exec(content)) !== null) {
    if (!isProtected(match.index)) {
      const before = content[match.index - 1];
      const after = content[match.index + match[0].length];
      if (before !== "$" && after !== "$") {
        replacements.push({
          index: match.index,
          length: match[0].length,
          replacement: `$${match[0]}$`,
        });
      }
    }
  }

  const parenLatexRegex = /\(([^)]*\\[a-zA-Z]+[^)]*)\)/g;
  while ((match = parenLatexRegex.exec(content)) !== null) {
    if (!isProtected(match.index)) {
      const before = content[match.index - 1];
      const after = content[match.index + match[0].length];
      if (before !== "$" && after !== "$") {
        replacements.push({
          index: match.index,
          length: match[0].length,
          replacement: `$${match[0]}$`,
        });
      }
    }
  }

  replacements.sort((a, b) => b.index - a.index);
  replacements.forEach((r) => {
    result = result.substring(0, r.index) + r.replacement + result.substring(r.index + r.length);
  });

  return result;
}

function buildSystemHint(subject: string) {
  const base = [
    "你是教学助理。目标：帮助学生完成学习任务，而不是替代完成。",
    "回答要清晰、结构化：先给结论/思路，再给步骤，再给检查点。",
    "如果题目信息不足，要先问1-2个关键澄清问题。",
    "如果学生上传了图片或PDF，请仔细查看并基于内容回答。",
  ];

  const subjectStyle: Record<string, string[]> = {
    语文: [
      "学科：语文。优先给：文本理解 → 主旨概括 → 修辞手法 → 写作技巧。",
      "注重字词解释、句子赏析、文章结构分析。",
    ],
    数学: [
      "学科：数学。优先给：定义/公式 → 例子 → 常见坑 → 最后自检。",
      "符号运算要写清楚每一步，不跳步。",
    ],
    英语: [
      "学科：英语。优先给：要点总结 → 结构模板 → 示例句 → 常见错误修正。",
      "如果是阅读理解：先定位主旨句，再找支持细节。",
    ],
    物理: [
      "学科：物理。优先给：已知/未知 → 物理量/单位 → 受力/方程 → 代入计算 → 单位检查。",
      "强调量纲分析和单位。",
    ],
    化学: [
      "学科：化学。优先给：化学方程式 → 反应条件 → 物质性质 → 实验注意事项。",
    ],
    生物: [
      "学科：生物。优先给：概念定义 → 结构功能 → 生理过程 → 典型例子。",
    ],
    政治: [
      "学科：政治。优先给：核心概念 → 理论框架 → 现实应用 → 辩证分析。",
      "注重理论联系实际，培养思辨能力。",
    ],
    历史: [
      "学科：历史。优先给：时间线 → 关键事件 → 因果关系 → 历史意义。",
    ],
    地理: [
      "学科：地理。优先给：位置/分布 → 自然特征 → 人文要素 → 区域联系。",
      "注重地图分析和空间思维。",
    ],
  };

  const extra = subjectStyle[subject] ?? [`学科：${subject}。按该学科最常见的教学方式回答。`];
  return [...base, ...extra].join("\n");
}

export default function AIClient({ subject, model, modelLabel, onClearRef }: AIClientProps) {
  const [input, setInput] = useState("");
  const [thread, setThread] = useState<ChatMsg[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>("");

  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [uploadedPdf, setUploadedPdf] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Camera capture
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const listRef = useRef<HTMLDivElement | null>(null);
  const isInitialMount = useRef(true);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // Expose clear trigger to parent
  useEffect(() => {
    onClearRef.current = () => {
      if (thread.length > 0) {
        setShowClearConfirm(true);
      }
    };
  });

  useEffect(() => {
    const savedThread = safeJsonParse<ChatMsg[]>(window.localStorage.getItem(LS_THREAD), []);
    if (Array.isArray(savedThread)) setThread(savedThread);
  }, []);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    window.localStorage.setItem(LS_THREAD, JSON.stringify(thread.slice(-80)));
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [thread]);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    if (file.size > 10 * 1024 * 1024) {
      setError("文件大小不能超过 10MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      if (file.type.startsWith("image/")) {
        setUploadedImages((prev) => [...prev, base64]);
      } else if (file.type === "application/pdf") {
        setUploadedPdf(base64);
      } else {
        setError("只支持图片（PNG/JPG/WebP）和 PDF 文件");
      }
    };
    reader.readAsDataURL(file);

    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function removeImage(index: number) {
    setUploadedImages((prev) => prev.filter((_, i) => i !== index));
  }

  function removePdf() {
    setUploadedPdf(null);
  }

  // Camera functions
  const openCamera = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      cameraInputRef.current?.click();
      return;
    }
    setCameraOpen(true);
    setCapturedImage(null);
    setCameraReady(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => setCameraReady(true);
      }
    } catch {
      setCameraOpen(false);
      cameraInputRef.current?.click();
    }
  }, []);

  const closeCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
    setCapturedImage(null);
    setCameraReady(false);
  }, []);

  const takePhoto = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    setCapturedImage(canvas.toDataURL("image/jpeg", 0.9));
  }, []);

  const confirmPhoto = useCallback(() => {
    if (!capturedImage) return;
    setUploadedImages((prev) => [...prev, capturedImage]);
    closeCamera();
  }, [capturedImage, closeCamera]);

  function handleCameraFileInput(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const base64 = ev.target?.result as string;
      if (base64) setUploadedImages((prev) => [...prev, base64]);
    };
    reader.readAsDataURL(file);
    if (cameraInputRef.current) cameraInputRef.current.value = "";
  }

  // Cleanup camera on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  async function askServer(question: string, images?: string[], pdfData?: string) {
    const resp = await fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        subject,
        system: buildSystemHint(subject === "通用" ? "通用" : subject),
        message: question,
        history: thread.slice(-20).map((msg) => ({ role: msg.role, text: msg.text })),
        images,
        pdfData,
      }),
    });

    if (!resp.ok) {
      const txt = await resp.text();
      throw new Error(txt || `HTTP ${resp.status}`);
    }

    const data = (await resp.json()) as { text?: string };
    return data.text ?? "(no response)";
  }

  async function onSend() {
    const q = input.trim();
    if (!q && uploadedImages.length === 0 && !uploadedPdf) return;

    setInput("");
    setError("");

    const userMsg: ChatMsg = {
      role: "user",
      text: q || "（附件）",
      ts: Date.now(),
      images: uploadedImages.length > 0 ? uploadedImages : undefined,
      pdfData: uploadedPdf || undefined,
    };

    setThread((t) => [...t, userMsg]);
    setLoading(true);

    const currentImages = uploadedImages;
    const currentPdf = uploadedPdf;
    setUploadedImages([]);
    setUploadedPdf(null);

    try {
      const a = await askServer(q || "请分析这些附件", currentImages, currentPdf || undefined);
      const asst: ChatMsg = { role: "assistant", text: a, ts: Date.now() };
      setThread((t) => [...t, asst]);
    } catch (e: any) {
      setError(e?.message || "Request failed");
    } finally {
      setLoading(false);
    }
  }

  function doClear() {
    setThread([]);
    setUploadedImages([]);
    setUploadedPdf(null);
    setInput("");
    setError("");
    window.localStorage.removeItem(LS_THREAD);
    setShowClearConfirm(false);
  }

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const adjustTextareaHeight = () => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = Math.min(textarea.scrollHeight, 120) + "px";
    }
  };

  function handleSuggestionClick(text: string) {
    setInput(text);
    setTimeout(() => textareaRef.current?.focus(), 0);
  }

  return (
    <>
      {/* Chat body */}
      <div
        ref={listRef}
        className={`chat-body${thread.length === 0 ? " empty" : ""}`}
      >
        {thread.length === 0 ? (
          <div className="chat-empty">
            <div className="ai-avatar">
              <svg viewBox="0 0 24 24">
                <path d="M12 2a4 4 0 0 1 4 4c0 1.95-1.4 3.58-3.25 3.93L12 22" />
                <path d="M12 2a4 4 0 0 0-4 4c0 1.95 1.4 3.58 3.25 3.93" />
                <line x1="4.5" y1="9" x2="19.5" y2="9" />
              </svg>
            </div>
            <div className="chat-empty-title">有什么可以帮你的？</div>
            <div className="chat-empty-hint">选择一个学科让回答更精准，或直接开始提问</div>

            <div className="suggestion-grid">
              <button className="suggestion-card" onClick={() => handleSuggestionClick("这节课的重点是什么？我应该怎么复习？")}>
                <div className="suggestion-icon">📖</div>
                <div className="suggestion-text">这节课的重点是什么？</div>
                <div className="suggestion-sub">帮你梳理知识脉络</div>
              </button>
              <button className="suggestion-card" onClick={() => handleSuggestionClick("这道题我卡在第二步了，下一步怎么推？")}>
                <div className="suggestion-icon">🤔</div>
                <div className="suggestion-text">这道题卡在第二步了</div>
                <div className="suggestion-sub">一步步带你推导</div>
              </button>
              <button className="suggestion-card" onClick={() => fileInputRef.current?.click()}>
                <div className="suggestion-icon">📷</div>
                <div className="suggestion-text">上传题目图片求解</div>
                <div className="suggestion-sub">拍照即可识别题目</div>
              </button>
              <button className="suggestion-card" onClick={() => fileInputRef.current?.click()}>
                <div className="suggestion-icon">📄</div>
                <div className="suggestion-text">帮我总结这篇文章</div>
                <div className="suggestion-sub">上传 PDF 快速提炼</div>
              </button>
            </div>
          </div>
        ) : (
          <div className="chat-messages">
            {thread.map((m, idx) => (
              <div key={idx} className={`chat-msg ${m.role}`}>
                <div className="chat-msg-bubble">
                  <div className="chat-msg-role">{m.role === "user" ? "你" : "AI"}</div>

                  {m.images && m.images.length > 0 && (
                    <div className="chat-msg-images">
                      {m.images.map((img, i) => (
                        <img key={i} src={img} alt={`上传图片 ${i + 1}`} className="chat-msg-img" />
                      ))}
                    </div>
                  )}

                  {m.pdfData && <div className="chat-msg-pdf">已上传 PDF 文件</div>}

                  <div>
                    <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
                      {preprocessLatex(m.text)}
                    </ReactMarkdown>
                  </div>
                </div>
              </div>
            ))}
            {loading && <div className="chat-loading">生成中…</div>}
          </div>
        )}
      </div>

      {/* Error */}
      {error && <div className="chat-error">请求失败：{error}</div>}

      {/* File preview */}
      {(uploadedImages.length > 0 || uploadedPdf) && (
        <div className="chat-file-preview">
          {uploadedImages.map((img, i) => (
            <div key={i} className="chat-file-thumb">
              <img src={img} alt={`预览 ${i + 1}`} />
              <button className="chat-file-remove" onClick={() => removeImage(i)}>×</button>
            </div>
          ))}
          {uploadedPdf && (
            <div className="chat-pdf-tag">
              <span>PDF 文件</span>
              <button className="chat-pdf-remove" onClick={removePdf}>删除</button>
            </div>
          )}
        </div>
      )}

      {/* Input bar */}
      <div className="chat-input-bar">
        <div className="chat-input-wrap">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf"
            onChange={handleFileUpload}
            style={{ display: "none" }}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleCameraFileInput}
            style={{ display: "none" }}
          />
          <button className="input-action-btn" onClick={openCamera} title="拍照上传">
            <svg viewBox="0 0 24 24">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
          </button>
          <button className="input-action-btn" onClick={() => fileInputRef.current?.click()} title="上传图片">
            <svg viewBox="0 0 24 24">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
          </button>
          <button className="input-action-btn" onClick={() => fileInputRef.current?.click()} title="上传文件">
            <svg viewBox="0 0 24 24">
              <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
            </svg>
          </button>
          <textarea
            ref={textareaRef}
            className="chat-input"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              adjustTextareaHeight();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (!loading) onSend();
                setTimeout(() => {
                  if (textareaRef.current) textareaRef.current.style.height = "auto";
                }, 0);
              }
            }}
            placeholder="输入你的问题…"
            rows={1}
          />
          <button className="send-btn" onClick={onSend} disabled={loading} title="发送">
            <svg viewBox="0 0 24 24">
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </button>
        </div>
        <div className="input-hint">
          当前学科：<span>{subject}</span> · 模型：<span>{modelLabel}</span> · 支持图片和 PDF 上传
        </div>
      </div>

      {/* Camera modal */}
      {cameraOpen && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", zIndex: 9998, padding: 16 }}
          onClick={closeCamera}
        >
          <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 640, background: "#0f172a", borderRadius: 20, overflow: "hidden", boxShadow: "0 20px 60px rgba(0,0,0,0.5)" }}>
            <div style={{ padding: "14px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ fontSize: 16, fontWeight: 950, color: "#fff" }}>拍照上传</div>
              <button onClick={closeCamera} style={{ background: "none", border: "none", color: "#9ca3af", fontSize: 22, cursor: "pointer", padding: 4 }}>✕</button>
            </div>
            <div style={{ position: "relative", background: "#000", aspectRatio: "4/3" }}>
              {capturedImage ? (
                <img src={capturedImage} alt="preview" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
              ) : (
                <>
                  <video ref={videoRef} autoPlay playsInline muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  {!cameraReady && (
                    <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#9ca3af", fontSize: 14, fontWeight: 700 }}>
                      正在启动相机...
                    </div>
                  )}
                </>
              )}
            </div>
            <div style={{ padding: 16, display: "flex", justifyContent: "center", gap: 16 }}>
              {capturedImage ? (
                <>
                  <button onClick={() => setCapturedImage(null)} style={{ height: 44, padding: "0 24px", borderRadius: 12, border: "1px solid rgba(255,255,255,0.2)", background: "transparent", color: "#fff", fontSize: 14, fontWeight: 900, cursor: "pointer" }}>
                    重拍
                  </button>
                  <button onClick={confirmPhoto} style={{ height: 44, padding: "0 28px", borderRadius: 12, border: "none", background: "#2563EB", color: "#fff", fontSize: 14, fontWeight: 900, cursor: "pointer", boxShadow: "0 4px 12px rgba(37,99,235,0.4)" }}>
                    使用照片
                  </button>
                </>
              ) : (
                <button
                  onClick={takePhoto}
                  disabled={!cameraReady}
                  style={{ width: 64, height: 64, borderRadius: "50%", border: "4px solid rgba(255,255,255,0.8)", background: cameraReady ? "#fff" : "rgba(255,255,255,0.3)", cursor: cameraReady ? "pointer" : "wait", transition: "transform 0.1s" }}
                  onMouseDown={(e) => { if (cameraReady) (e.target as HTMLElement).style.transform = "scale(0.9)"; }}
                  onMouseUp={(e) => { (e.target as HTMLElement).style.transform = "scale(1)"; }}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Clear confirm modal */}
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
            <div style={{ position: "relative", zIndex: 1 }}>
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
                >
                  取消
                </button>
                <button
                  onClick={doClear}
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
                >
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
    </>
  );
}
