"use client";

import { useEffect } from "react";

type Props = {
  open: boolean;
  title: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  onClose: () => void;
  onConfirm: () => void;
};

export default function Modal({
  open,
  title,
  description,
  confirmText = "确认",
  cancelText = "取消",
  danger,
  onClose,
  onConfirm,
}: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15, 23, 42, 0.6)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        zIndex: 9999,
        pointerEvents: "auto",
      }}
      onMouseDown={onClose}
    >
      <div
        style={{
          width: "min(520px, 100%)",
          background: "rgba(255, 255, 255, 0.95)",
          backdropFilter: "blur(20px)",
          borderRadius: 20,
          border: "1px solid rgba(255, 255, 255, 0.8)",
          boxShadow: "0 24px 80px rgba(15, 23, 42, 0.25)",
          padding: 28,
        }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div style={{ fontSize: 20, fontWeight: 950, color: "#0f172a" }}>{title}</div>
        {description ? (
          <div style={{ marginTop: 14, fontSize: 14, fontWeight: 700, color: "#64748b", lineHeight: 1.6 }}>
            {description}
          </div>
        ) : null}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, marginTop: 28 }}>
          <button
            onClick={onClose}
            style={{
              borderRadius: 10,
              padding: "10px 20px",
              border: "1px solid rgba(15, 23, 42, 0.15)",
              background: "rgba(255, 255, 255, 0.8)",
              color: "#64748b",
              fontSize: 14,
              fontWeight: 900,
              cursor: "pointer",
              transition: "all 0.2s",
            }}
          >
            {cancelText}
          </button>
          <button
            onClick={() => {
              onConfirm();
              onClose();
            }}
            style={{
              borderRadius: 10,
              padding: "10px 20px",
              border: "none",
              background: danger ? "#ef4444" : "#1e3a8a",
              color: "#fff",
              fontSize: 14,
              fontWeight: 900,
              cursor: "pointer",
              boxShadow: `0 4px 12px ${danger ? "rgba(239, 68, 68, 0.3)" : "rgba(30, 58, 138, 0.3)"}`,
              transition: "all 0.2s",
            }}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
