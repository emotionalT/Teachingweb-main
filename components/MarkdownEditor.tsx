"use client";

import { useState } from "react";
import MarkdownRenderer from "./MarkdownRenderer";

type Props = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  minHeight?: number;
};

const COLORS = {
  textStrong: "#0f172a",
  text: "#334155",
  textMuted: "#64748b",
  border: "#e2e8f0",
  bg: "#ffffff",
  bgMuted: "#f8fafc",
  primary: "#1e3a8a",
};

export default function MarkdownEditor({
  value,
  onChange,
  placeholder = "输入内容，支持 Markdown 和 LaTeX...",
  minHeight = 200,
}: Props) {
  const [showPreview, setShowPreview] = useState(false);

  return (
    <div
      style={{
        border: `1px solid ${COLORS.border}`,
        borderRadius: 8,
        overflow: "hidden",
      }}
    >
      {/* 工具栏 */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "8px 12px",
          background: COLORS.bgMuted,
          borderBottom: `1px solid ${COLORS.border}`,
        }}
      >
        <div style={{ display: "flex", gap: 4 }}>
          <ToolButton
            onClick={() => insertText("**", "**", "粗体")}
            title="粗体"
          >
            <strong>B</strong>
          </ToolButton>
          <ToolButton
            onClick={() => insertText("*", "*", "斜体")}
            title="斜体"
          >
            <em>I</em>
          </ToolButton>
          <ToolButton
            onClick={() => insertText("# ", "", "标题")}
            title="标题"
          >
            H
          </ToolButton>
          <ToolButton
            onClick={() => insertText("- ", "", "列表")}
            title="列表"
          >
            •
          </ToolButton>
          <ToolButton
            onClick={() => insertText("`", "`", "代码")}
            title="行内代码"
          >
            {"</>"}
          </ToolButton>
          <ToolButton
            onClick={() => insertText("$", "$", "公式")}
            title="行内公式"
          >
            ∑
          </ToolButton>
          <ToolButton
            onClick={() => insertText("$$\n", "\n$$", "公式块")}
            title="公式块"
          >
            ∫
          </ToolButton>
        </div>
        <button
          onClick={() => setShowPreview(!showPreview)}
          style={{
            padding: "4px 12px",
            borderRadius: 4,
            border: `1px solid ${showPreview ? COLORS.primary : COLORS.border}`,
            background: showPreview ? COLORS.primary : "transparent",
            color: showPreview ? "#fff" : COLORS.text,
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          {showPreview ? "编辑" : "预览"}
        </button>
      </div>

      {/* 编辑区域 / 预览区域 */}
      {showPreview ? (
        <div
          style={{
            minHeight,
            padding: 16,
            background: COLORS.bg,
            overflow: "auto",
          }}
        >
          {value ? (
            <MarkdownRenderer content={value} />
          ) : (
            <div style={{ color: COLORS.textMuted }}>暂无内容</div>
          )}
        </div>
      ) : (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          style={{
            width: "100%",
            minHeight,
            padding: 16,
            border: "none",
            outline: "none",
            resize: "vertical",
            fontFamily: '"JetBrains Mono", "Fira Code", monospace',
            fontSize: 14,
            lineHeight: 1.6,
            color: COLORS.text,
          }}
        />
      )}

      {/* 帮助提示 */}
      <div
        style={{
          padding: "8px 12px",
          background: COLORS.bgMuted,
          borderTop: `1px solid ${COLORS.border}`,
          fontSize: 12,
          color: COLORS.textMuted,
        }}
      >
        支持 Markdown 语法 | 行内公式: <code>$公式$</code> | 公式块:{" "}
        <code>$$公式$$</code>
      </div>
    </div>
  );

  function insertText(prefix: string, suffix: string, placeholder: string) {
    const textarea = document.querySelector(
      "textarea"
    ) as HTMLTextAreaElement | null;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = value.substring(start, end) || placeholder;

    const newValue =
      value.substring(0, start) +
      prefix +
      selectedText +
      suffix +
      value.substring(end);

    onChange(newValue);

    // 恢复焦点和选区
    setTimeout(() => {
      textarea.focus();
      const newStart = start + prefix.length;
      const newEnd = newStart + selectedText.length;
      textarea.setSelectionRange(newStart, newEnd);
    }, 0);
  }
}

function ToolButton({
  onClick,
  title,
  children,
}: {
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      style={{
        width: 28,
        height: 28,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 4,
        border: "1px solid #e2e8f0",
        background: "#fff",
        color: "#334155",
        fontSize: 13,
        cursor: "pointer",
      }}
    >
      {children}
    </button>
  );
}
