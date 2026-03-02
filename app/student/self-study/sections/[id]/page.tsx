"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import dynamic from "next/dynamic";

// 动态导入 FunctionWidget（避免 SSR 问题）
const FunctionWidget = dynamic(
  () => import("@/app/components/widgets/FunctionWidget"),
  { ssr: false }
);

const COLORS = {
  textStrong: "#0b1220",
  text: "#334155",
  textMuted: "#64748b",
  border: "rgba(15, 23, 42, 0.10)",
  panel: "#f8fafc",
  primary: "#1e3a8a",
  primarySoft15: "rgba(30, 58, 138, 0.08)",
  success: "#059669",
  warning: "#d97706",
};

// 媒体内容块组件 - 查看即标记为已查看
function MediaContentBlock({
  block,
  onViewed,
  isViewed
}: {
  block: { id: string; content: string; mediaType?: string | null; mediaUrl?: string | null };
  onViewed: (blockId: string) => void;
  isViewed: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const hasTriggeredRef = useRef(false);

  // Use IntersectionObserver to detect when media block is visible
  useEffect(() => {
    if (!containerRef.current || hasTriggeredRef.current || isViewed) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !hasTriggeredRef.current) {
            hasTriggeredRef.current = true;
            onViewed(block.id);
          }
        });
      },
      { threshold: 0.3 } // 30% visible counts as viewed
    );

    observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
    };
  }, [block.id, onViewed, isViewed]);

  // Render video
  if (block.mediaType === "video" && block.mediaUrl) {
    return (
      <div
        ref={containerRef}
        style={{
          marginBottom: 24,
          background: "white",
          border: `1px solid ${COLORS.border}`,
          borderRadius: 12,
          overflow: "hidden",
          position: "relative"
        }}
      >
        {isViewed && (
          <div style={{
            position: "absolute",
            top: 12,
            right: 12,
            background: COLORS.success,
            color: "white",
            padding: "4px 8px",
            borderRadius: 4,
            fontSize: 12,
            fontWeight: 700,
            zIndex: 10
          }}>
            已查看
          </div>
        )}
        <div style={{ padding: 20 }}>
          {block.content && (
            <div style={{ marginBottom: 16 }}>
              <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                {block.content}
              </ReactMarkdown>
            </div>
          )}
          <div style={{ position: "relative", paddingBottom: "56.25%", height: 0 }}>
            <video
              src={block.mediaUrl}
              controls
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                height: "100%",
                borderRadius: 8
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  // Render PDF
  if (block.mediaType === "pdf" && block.mediaUrl) {
    return (
      <div
        ref={containerRef}
        style={{
          marginBottom: 24,
          background: "white",
          border: `1px solid ${COLORS.border}`,
          borderRadius: 12,
          overflow: "hidden",
          position: "relative"
        }}
      >
        {isViewed && (
          <div style={{
            position: "absolute",
            top: 12,
            right: 12,
            background: COLORS.success,
            color: "white",
            padding: "4px 8px",
            borderRadius: 4,
            fontSize: 12,
            fontWeight: 700,
            zIndex: 10
          }}>
            已查看
          </div>
        )}
        <div style={{ padding: 20 }}>
          {block.content && (
            <div style={{ marginBottom: 16 }}>
              <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                {block.content}
              </ReactMarkdown>
            </div>
          )}
          <iframe
            src={`${block.mediaUrl}#toolbar=0`}
            style={{
              width: "100%",
              height: 600,
              border: "none",
              borderRadius: 8
            }}
          />
        </div>
      </div>
    );
  }

  // Render image
  if (block.mediaType === "image" && block.mediaUrl) {
    return (
      <div
        ref={containerRef}
        style={{
          marginBottom: 24,
          background: "white",
          border: `1px solid ${COLORS.border}`,
          borderRadius: 12,
          overflow: "hidden",
          position: "relative"
        }}
      >
        {isViewed && (
          <div style={{
            position: "absolute",
            top: 12,
            right: 12,
            background: COLORS.success,
            color: "white",
            padding: "4px 8px",
            borderRadius: 4,
            fontSize: 12,
            fontWeight: 700,
            zIndex: 10
          }}>
            已查看
          </div>
        )}
        <div style={{ padding: 20 }}>
          {block.content && (
            <div style={{ marginBottom: 16 }}>
              <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                {block.content}
              </ReactMarkdown>
            </div>
          )}
          <img
            src={block.mediaUrl}
            alt=""
            style={{
              maxWidth: "100%",
              borderRadius: 8
            }}
          />
        </div>
      </div>
    );
  }

  // Render audio
  if (block.mediaType === "audio" && block.mediaUrl) {
    return (
      <div
        ref={containerRef}
        style={{
          marginBottom: 24,
          background: "white",
          border: `1px solid ${COLORS.border}`,
          borderRadius: 12,
          overflow: "hidden",
          position: "relative"
        }}
      >
        {isViewed && (
          <div style={{
            position: "absolute",
            top: 12,
            right: 12,
            background: COLORS.success,
            color: "white",
            padding: "4px 8px",
            borderRadius: 4,
            fontSize: 12,
            fontWeight: 700,
            zIndex: 10
          }}>
            已查看
          </div>
        )}
        <div style={{ padding: 20 }}>
          {block.content && (
            <div style={{ marginBottom: 16 }}>
              <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                {block.content}
              </ReactMarkdown>
            </div>
          )}
          <audio
            src={block.mediaUrl}
            controls
            style={{ width: "100%" }}
          />
        </div>
      </div>
    );
  }

  // Fallback: Content contains media links (markdown links to PDF, video, etc.)
  // Render content as markdown and mark as media block
  return (
    <div
      ref={containerRef}
      style={{
        marginBottom: 24,
        background: "white",
        border: `1px solid ${COLORS.border}`,
        borderRadius: 12,
        overflow: "hidden",
        position: "relative"
      }}
    >
      {isViewed && (
        <div style={{
          position: "absolute",
          top: 12,
          right: 12,
          background: COLORS.success,
          color: "white",
          padding: "4px 8px",
          borderRadius: 4,
          fontSize: 12,
          fontWeight: 700,
          zIndex: 10
        }}>
          已查看
        </div>
      )}
      <div style={{ padding: 20 }}>
        <div
          className="prose prose-slate max-w-none"
          style={{
            lineHeight: 1.8,
            color: COLORS.text,
            fontSize: 16
          }}
        >
          <ReactMarkdown
            remarkPlugins={[remarkMath]}
            rehypePlugins={[rehypeKatex]}
            components={{
              a: ({ href, children }) => (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: COLORS.primary, textDecoration: "underline" }}
                >
                  {children}
                </a>
              ),
            }}
          >
            {block.content}
          </ReactMarkdown>
        </div>
      </div>
    </div>
  );
}

// 互动组件类型定义
type InteractiveWidget = {
  id: string;
  type: string;
  config: string | Record<string, unknown>;
  marker: string;
  title?: string | null;
};

type ContentBlock = {
  id: string;
  type: string;
  content: string;
  order: number;
  mediaType?: string | null;
  mediaUrl?: string | null;
  widgets?: InteractiveWidget[];
};

type QuestionSet = {
  id: string;
  name: string;
  description: string | null;
  questionCount: number;
};

type Progress = {
  totalActiveSeconds: number;
  coverageBuckets: number[];
  coverageRate: number;
  readingCompleted: boolean;
  readingCompletedAt: string | null;
  practiceCompleted: boolean;
  practiceCompletedAt: string | null;
  practiceAttemptCount: number;
  lastPracticeCorrectRate: number | null;
  sectionCompleted: boolean;
  sectionCompletedAt: string | null;
  mediaViewedCount?: number;
  totalMediaCount?: number;
  allMediaViewed?: boolean;
};

type CompletionRules = {
  profile: string;
  minCoverageRate: number;
  minActiveSeconds: number;
  requiredQuestionSetIds: string[] | null;
  requiredCorrectRate: number;
  totalMediaCount?: number;
};

type SectionData = {
  id: string;
  name: string;
  description: string | null;
  contentBlocks: ContentBlock[];
  contentBlockCount: number;
  module: { id: string; name: string };
  course: { id: string; name: string; subject: string | null };
  questionSets: QuestionSet[];
};

function parseWidgetConfig(raw: string | Record<string, unknown>): any {
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        return parsed;
      }
    } catch {
      return {};
    }
    return {};
  }
  if (raw && typeof raw === "object") {
    return raw;
  }
  return {};
}

export default function SectionReaderPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const sectionId = params?.id;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [section, setSection] = useState<SectionData | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [rules, setRules] = useState<CompletionRules | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);

  // 已查看的媒体块 ID
  const [viewedMediaBlockIds, setViewedMediaBlockIds] = useState<Set<string>>(new Set());

  // Tracking state
  const sessionIdRef = useRef<string>("");
  const lastActivityRef = useRef<number>(Date.now());
  const isActiveRef = useRef<boolean>(true);
  const heartbeatIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  // 待发送的媒体块 ID 队列
  const pendingMediaBlockIdRef = useRef<string | null>(null);

  // 追踪是否已经显示过庆祝弹窗（防止重复显示）
  const hasShownCelebrationRef = useRef<boolean>(false);

  useEffect(() => {
    if (!sectionId) return;
    loadSection();

    // Generate session ID (fallback for browsers that don't support crypto.randomUUID)
    sessionIdRef.current = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;

    // Record session start
    recordEvent("SESSION_START");

    // Start heartbeat
    startHeartbeat();

    // Activity detection
    const handleActivity = () => {
      lastActivityRef.current = Date.now();
      isActiveRef.current = true;
    };

    window.addEventListener("mousemove", handleActivity);
    window.addEventListener("scroll", handleActivity);
    window.addEventListener("keydown", handleActivity);
    window.addEventListener("touchstart", handleActivity);

    // Check inactivity every 5 seconds
    const inactivityCheck = setInterval(() => {
      if (Date.now() - lastActivityRef.current > 30000) {
        isActiveRef.current = false;
      }
    }, 5000);

    // Cleanup
    return () => {
      recordEvent("SESSION_END");
      if (heartbeatIntervalRef.current) {
        clearInterval(heartbeatIntervalRef.current);
      }
      clearInterval(inactivityCheck);
      window.removeEventListener("mousemove", handleActivity);
      window.removeEventListener("scroll", handleActivity);
      window.removeEventListener("keydown", handleActivity);
      window.removeEventListener("touchstart", handleActivity);
    };
  }, [sectionId]);

  async function loadSection() {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/student/self-study/sections/${sectionId}`);
      const data = await res.json();

      if (!res.ok || !data.ok) {
        setError(data.error || "加载章节失败");
        return;
      }

      setSection(data.section);
      setProgress(data.progress);
      setRules(data.completionRules);

      // 从 progress 中恢复已查看的媒体块
      if (data.progress?.viewedMediaBlockIds) {
        setViewedMediaBlockIds(new Set(data.progress.viewedMediaBlockIds));
      }
    } catch (err) {
      setError("加载章节失败");
    } finally {
      setLoading(false);
    }
  }

  async function recordEvent(eventType: "SESSION_START" | "SESSION_END") {
    try {
      await fetch("/api/student/self-study/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sectionId,
          eventType,
          metadata: { sessionId: sessionIdRef.current }
        }),
      });
    } catch (err) {
      console.error("Failed to record event:", err);
    }
  }

  function startHeartbeat() {
    heartbeatIntervalRef.current = setInterval(async () => {
      const scrollBucket = getScrollBucket();

      try {
        const res = await fetch("/api/student/self-study/heartbeat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sectionId,
            sessionId: sessionIdRef.current,
            scrollBucket,
            isActive: isActiveRef.current,
            intervalMs: 10000,
            // 发送待处理的媒体块 ID
            viewedMediaBlockId: pendingMediaBlockIdRef.current
          }),
        });

        // 清除已发送的媒体块 ID
        pendingMediaBlockIdRef.current = null;

        const data = await res.json();
        if (data.ok) {
          setProgress(data.progress);
          // Show celebration if just completed (only once)
          if (data.progress.sectionCompleted && !hasShownCelebrationRef.current) {
            hasShownCelebrationRef.current = true;
            setShowCelebration(true);
          }
        }
      } catch (err) {
        console.error("Heartbeat failed:", err);
      }
    }, 10000);
  }

  // 处理媒体块查看事件
  const handleMediaViewed = useCallback((blockId: string) => {
    setViewedMediaBlockIds(prev => {
      const newSet = new Set(prev);
      newSet.add(blockId);
      return newSet;
    });
    // 设置待发送的媒体块 ID
    pendingMediaBlockIdRef.current = blockId;
  }, []);

  function getScrollBucket(): number {
    if (!contentRef.current) return 0;
    const scrollTop = window.scrollY;
    const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
    if (scrollHeight <= 0) return 0;
    const scrollPercent = scrollTop / scrollHeight;
    return Math.min(9, Math.floor(scrollPercent * 10));
  }

  function formatTime(seconds: number): string {
    if (seconds < 60) return `${seconds}秒`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}分钟`;
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}小时${remainingMinutes}分钟`;
  }

  // 检测内容中是否包含媒体链接
  function containsMediaLink(content: string): boolean {
    if (!content) return false;

    // Check for markdown links to media files
    const mediaExtensions = /\.(pdf|mp4|webm|mov|avi|mp3|wav|ogg|png|jpg|jpeg|gif|webp|svg)(\?.*)?$/i;
    const linkPattern = /\[([^\]]*)\]\(([^)]+)\)/g;

    let match: RegExpExecArray | null;
    while ((match = linkPattern.exec(content)) !== null) {
      const url = match[2];
      if (mediaExtensions.test(url)) {
        return true;
      }
    }

    // Check for embedded iframe
    if (/<iframe[^>]+src=["'][^"']+["'][^>]*>/i.test(content)) {
      return true;
    }

    return false;
  }

  // 判断是否是媒体块
  function isMediaBlock(block: ContentBlock): boolean {
    // Explicit media type
    if (
      block.mediaType === "video" ||
      block.mediaType === "pdf" ||
      block.mediaType === "image" ||
      block.mediaType === "audio"
    ) {
      return true;
    }

    // Has media URL
    if (block.mediaUrl) {
      return true;
    }

    // Content contains media links
    if (containsMediaLink(block.content)) {
      return true;
    }

    return false;
  }

  // 渲染互动组件
  function renderWidget(widget: InteractiveWidget) {
    try {
      const config = parseWidgetConfig(widget.config);

      switch (widget.type) {
        case "function":
        case "graph":
          return <FunctionWidget key={widget.id} config={config} />;
        default:
          return (
            <div
              key={widget.id}
              style={{
                padding: 16,
                background: "#f9fafb",
                border: "1px solid #e5e7eb",
                borderRadius: 8,
                marginTop: 12,
                marginBottom: 12
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 900, color: "#6b7280" }}>
                {widget.title || `互动组件: ${widget.type}`}
              </div>
            </div>
          );
      }
    } catch (e) {
      console.error("Error rendering widget:", e);
      return null;
    }
  }

  // 渲染带 widget 占位符的内容
  function renderContentWithWidgets(content: string, widgets: InteractiveWidget[]) {
    const widgetMap = new Map(widgets.map((w) => [w.marker, w]));
    const regex = /\{\{([A-Za-z0-9_-]+)\}\}/g;

    // 找出所有 widget 占位符
    const parts: Array<{ type: "text" | "widget"; content: string; widget?: InteractiveWidget }> = [];
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(content)) !== null) {
      // 添加占位符之前的文本
      if (match.index > lastIndex) {
        parts.push({ type: "text", content: content.slice(lastIndex, match.index) });
      }
      // 添加 widget
      const marker = match[1];
      const widget = widgetMap.get(marker);
      if (widget) {
        parts.push({ type: "widget", content: marker, widget });
      }
      lastIndex = match.index + match[0].length;
    }

    // 添加剩余的文本
    if (lastIndex < content.length) {
      parts.push({ type: "text", content: content.slice(lastIndex) });
    }

    // 如果没有任何占位符，直接返回原内容渲染
    if (parts.length === 0 || (parts.length === 1 && parts[0].type === "text")) {
      return (
        <ReactMarkdown
          remarkPlugins={[remarkMath]}
          rehypePlugins={[rehypeKatex]}
          components={markdownComponents}
        >
          {content}
        </ReactMarkdown>
      );
    }

    // 渲染带 widget 的内容
    return (
      <>
        {parts.map((part, index) => {
          if (part.type === "widget" && part.widget) {
            return <div key={index}>{renderWidget(part.widget)}</div>;
          }
          return (
            <ReactMarkdown
              key={index}
              remarkPlugins={[remarkMath]}
              rehypePlugins={[rehypeKatex]}
              components={markdownComponents}
            >
              {part.content}
            </ReactMarkdown>
          );
        })}
      </>
    );
  }

  // Markdown 渲染组件配置
  const markdownComponents = {
    a: ({ href, children }: { href?: string; children?: React.ReactNode }) => (
      <a
        href={href}
        target={href?.startsWith("http") ? "_blank" : undefined}
        rel={href?.startsWith("http") ? "noopener noreferrer" : undefined}
        style={{ color: COLORS.primary, textDecoration: "underline" }}
      >
        {children}
      </a>
    ),
    p: ({ children }: { children?: React.ReactNode }) => (
      <p style={{ marginBottom: 16 }}>{children}</p>
    ),
    h1: ({ children }: { children?: React.ReactNode }) => (
      <h1 style={{ fontSize: 24, fontWeight: 900, marginTop: 24, marginBottom: 12, color: COLORS.textStrong }}>{children}</h1>
    ),
    h2: ({ children }: { children?: React.ReactNode }) => (
      <h2 style={{ fontSize: 20, fontWeight: 900, marginTop: 20, marginBottom: 10, color: COLORS.textStrong }}>{children}</h2>
    ),
    h3: ({ children }: { children?: React.ReactNode }) => (
      <h3 style={{ fontSize: 18, fontWeight: 900, marginTop: 16, marginBottom: 8, color: COLORS.textStrong }}>{children}</h3>
    ),
    ul: ({ children }: { children?: React.ReactNode }) => (
      <ul style={{ marginLeft: 20, marginBottom: 16, listStyleType: "disc" }}>{children}</ul>
    ),
    ol: ({ children }: { children?: React.ReactNode }) => (
      <ol style={{ marginLeft: 20, marginBottom: 16, listStyleType: "decimal" }}>{children}</ol>
    ),
    li: ({ children }: { children?: React.ReactNode }) => (
      <li style={{ marginBottom: 4 }}>{children}</li>
    ),
    blockquote: ({ children }: { children?: React.ReactNode }) => (
      <blockquote style={{ borderLeft: `4px solid ${COLORS.primary}`, paddingLeft: 16, marginLeft: 0, marginBottom: 16, color: COLORS.textMuted, fontStyle: "italic" }}>
        {children}
      </blockquote>
    ),
    code: ({ className, children }: { className?: string; children?: React.ReactNode }) => {
      const isInline = !className;
      if (isInline) {
        return (
          <code style={{ background: COLORS.panel, padding: "2px 6px", borderRadius: 4, fontSize: 14 }}>
            {children}
          </code>
        );
      }
      return (
        <pre style={{ background: "#1e293b", padding: 16, borderRadius: 8, overflow: "auto", marginBottom: 16 }}>
          <code style={{ color: "#e2e8f0", fontSize: 14 }}>{children}</code>
        </pre>
      );
    },
  };

  function renderContentBlock(block: ContentBlock) {
    // 媒体块使用专门的组件
    if (isMediaBlock(block)) {
      return (
        <MediaContentBlock
          key={block.id}
          block={block}
          onViewed={handleMediaViewed}
          isViewed={viewedMediaBlockIds.has(block.id)}
        />
      );
    }

    // 检查是否有互动组件
    const hasWidgets = block.widgets && block.widgets.length > 0;

    // 文本块
    return (
      <div
        key={block.id}
        style={{
          marginBottom: 24,
          background: "white",
          border: `1px solid ${COLORS.border}`,
          borderRadius: 12,
          overflow: "hidden"
        }}
      >
        <div style={{ padding: 20 }}>
          <div
            className="prose prose-slate max-w-none"
            style={{
              lineHeight: 1.8,
              color: COLORS.text,
              fontSize: 16
            }}
          >
            {hasWidgets ? (
              renderContentWithWidgets(block.content, block.widgets!)
            ) : (
              <ReactMarkdown
                remarkPlugins={[remarkMath]}
                rehypePlugins={[rehypeKatex]}
                components={markdownComponents}
              >
                {block.content}
              </ReactMarkdown>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: COLORS.textMuted
      }}>
        加载中...
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: 32 }}>
        <Link
          href="/student/self-study"
          style={{ color: COLORS.primary, textDecoration: "none", fontSize: 14, fontWeight: 700 }}
        >
          &larr; 返回自主学习
        </Link>
        <div style={{
          marginTop: 24,
          padding: 24,
          background: "#fef2f2",
          border: "1px solid #fecaca",
          borderRadius: 12,
          color: "#dc2626",
          fontWeight: 700
        }}>
          {error}
        </div>
      </div>
    );
  }

  if (!section) return null;

  // 计算媒体块数量
  const mediaBlocks = section.contentBlocks.filter(isMediaBlock);
  const mediaViewedCount = mediaBlocks.filter(b => viewedMediaBlockIds.has(b.id)).length;

  return (
    <div style={{ minHeight: "100vh", background: "#fff" }}>
      {/* Celebration Modal */}
      {showCelebration && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000
          }}
          onClick={() => setShowCelebration(false)}
        >
          <div
            style={{
              background: "white",
              borderRadius: 24,
              padding: 48,
              textAlign: "center",
              maxWidth: 400,
              animation: "pop 0.3s ease-out"
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ fontSize: 72, marginBottom: 16 }}>*</div>
            <h2 style={{ margin: "0 0 8px", color: COLORS.primary, fontSize: 28, fontWeight: 900 }}>
              章节完成!
            </h2>
            <p style={{ color: COLORS.text, marginBottom: 24, fontWeight: 700 }}>
              太棒了！你已完成本章节的学习。
            </p>
            <button
              onClick={() => setShowCelebration(false)}
              style={{
                padding: "12px 32px",
                background: COLORS.primary,
                color: "white",
                border: "none",
                borderRadius: 8,
                fontSize: 16,
                fontWeight: 900,
                cursor: "pointer"
              }}
            >
              继续
            </button>
          </div>
        </div>
      )}

      {/* Progress Bar (Fixed) */}
      <div style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        height: 4,
        background: COLORS.panel,
        zIndex: 100
      }}>
        <div style={{
          height: "100%",
          background: progress?.sectionCompleted ? COLORS.success : COLORS.primary,
          width: `${(progress?.coverageRate || 0) * 100}%`,
          transition: "width 0.3s"
        }} />
      </div>

      {/* Header */}
      <div style={{
        padding: "16px 32px",
        borderBottom: `1px solid ${COLORS.border}`,
        background: "white",
        position: "sticky",
        top: 0,
        zIndex: 50
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <Link
              href="/student/self-study"
              style={{ color: COLORS.primary, textDecoration: "none", fontSize: 14, fontWeight: 700 }}
            >
              &larr; 返回
            </Link>
            <div style={{ color: COLORS.textMuted, fontSize: 13, marginTop: 4, fontWeight: 700 }}>
              {section.course.name} &gt; {section.module.name}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 14, color: progress?.sectionCompleted ? COLORS.success : COLORS.text, fontWeight: 900 }}>
              {progress?.sectionCompleted && "✓ "}
              {formatTime(progress?.totalActiveSeconds || 0)}
            </div>
            <div style={{ fontSize: 12, color: COLORS.textMuted, fontWeight: 700 }}>
              {((progress?.coverageRate || 0) * 100).toFixed(0)}% 覆盖率
              {mediaBlocks.length > 0 && ` · ${mediaViewedCount}/${mediaBlocks.length} 媒体`}
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div ref={contentRef} style={{ padding: "32px 32px 100px" }}>
        <h1 style={{ margin: "0 0 16px", color: COLORS.textStrong, fontSize: 32, lineHeight: 1.3, fontWeight: 900 }}>
          {section.name}
        </h1>
        {section.description && (
          <p style={{ color: COLORS.textMuted, fontSize: 18, marginBottom: 32, fontWeight: 700 }}>
            {section.description}
          </p>
        )}

        {section.contentBlocks.length === 0 ? (
          <div style={{
            padding: 48,
            background: COLORS.panel,
            borderRadius: 12,
            textAlign: "center"
          }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>-</div>
            <p style={{ color: COLORS.textMuted, fontWeight: 700 }}>本章节暂无内容。</p>
          </div>
        ) : (
          section.contentBlocks.map(block => renderContentBlock(block))
        )}

        {/* Practice Section */}
        {section.questionSets.length > 0 && (
          <div style={{
            marginTop: 48,
            padding: 24,
            background: COLORS.panel,
            borderRadius: 12
          }}>
            <h2 style={{ margin: "0 0 16px", color: COLORS.textStrong, fontSize: 20, fontWeight: 900 }}>
              练习题
            </h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {section.questionSets.map(qs => (
                <Link
                  key={qs.id}
                  href={`/student/self-study/practice/${qs.id}`}
                  style={{
                    display: "block",
                    padding: 16,
                    background: "white",
                    borderRadius: 8,
                    textDecoration: "none",
                    border: `1px solid ${COLORS.border}`
                  }}
                >
                  <div style={{ fontWeight: 900, color: COLORS.textStrong }}>
                    {qs.name}
                  </div>
                  <div style={{ fontSize: 14, color: COLORS.textMuted, marginTop: 4, fontWeight: 700 }}>
                    {qs.questionCount} 道题
                    {qs.description && ` - ${qs.description}`}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Progress Footer */}
        {progress?.sectionCompleted ? (
          // 已完成样式
          <div style={{
            marginTop: 48,
            padding: 24,
            background: "rgba(30, 58, 138, 0.08)",
            borderRadius: 12,
            border: `1px solid ${COLORS.primary}`
          }}>
            <div style={{ display: "flex", gap: 24, alignItems: "center", flexWrap: "wrap" }}>
              <div>
                <div style={{ fontSize: 14, color: COLORS.textMuted, marginBottom: 4, fontWeight: 700 }}>阅读进度</div>
                <div style={{ display: "flex", gap: 4 }}>
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(bucket => (
                    <div
                      key={bucket}
                      style={{
                        width: 20,
                        height: 8,
                        borderRadius: 2,
                        background: COLORS.primary
                      }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 14, color: COLORS.textMuted, marginBottom: 4, fontWeight: 700 }}>学习时长</div>
                <div style={{ fontSize: 18, fontWeight: 900, color: COLORS.textStrong }}>
                  {formatTime(progress?.totalActiveSeconds || 0)}
                </div>
              </div>
              {mediaBlocks.length > 0 && (
                <div>
                  <div style={{ fontSize: 14, color: COLORS.textMuted, marginBottom: 4, fontWeight: 700 }}>媒体内容</div>
                  <div style={{ fontSize: 18, fontWeight: 900, color: COLORS.primary }}>
                    {mediaViewedCount}/{mediaBlocks.length} ✓
                  </div>
                </div>
              )}
              <div style={{ marginLeft: "auto" }}>
                <div style={{
                  padding: "8px 16px",
                  background: COLORS.primary,
                  color: "white",
                  borderRadius: 8,
                  fontWeight: 900
                }}>
                  ✓ 已完成
                </div>
              </div>
            </div>
          </div>
        ) : (
          // 未完成样式
          <div style={{
            marginTop: 48,
            padding: 24,
            background: COLORS.panel,
            borderRadius: 12,
            border: `1px solid ${COLORS.border}`
          }}>
            <div style={{ display: "flex", gap: 24, alignItems: "center", flexWrap: "wrap" }}>
              <div>
                <div style={{ fontSize: 14, color: COLORS.textMuted, marginBottom: 4, fontWeight: 700 }}>阅读进度</div>
                <div style={{ display: "flex", gap: 4 }}>
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(bucket => (
                    <div
                      key={bucket}
                      style={{
                        width: 20,
                        height: 8,
                        borderRadius: 2,
                        background: progress?.coverageBuckets?.includes(bucket)
                          ? COLORS.primary
                          : COLORS.border
                      }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 14, color: COLORS.textMuted, marginBottom: 4, fontWeight: 700 }}>学习时长</div>
                <div style={{ fontSize: 18, fontWeight: 900, color: COLORS.textStrong }}>
                  {formatTime(progress?.totalActiveSeconds || 0)}
                </div>
              </div>
              {mediaBlocks.length > 0 && (
                <div>
                  <div style={{ fontSize: 14, color: COLORS.textMuted, marginBottom: 4, fontWeight: 700 }}>媒体内容</div>
                  <div style={{ fontSize: 18, fontWeight: 900, color: mediaViewedCount >= mediaBlocks.length ? COLORS.primary : COLORS.textStrong }}>
                    {mediaViewedCount}/{mediaBlocks.length}
                    {mediaViewedCount >= mediaBlocks.length && " ✓"}
                  </div>
                </div>
              )}
              <div style={{ marginLeft: "auto" }}>
                <div style={{ fontSize: 14, color: COLORS.textMuted, fontWeight: 700 }}>
                  继续阅读以完成
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
