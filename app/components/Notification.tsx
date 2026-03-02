"use client";

import { useEffect } from "react";

const COLORS = {
  textStrong: "#0f172a",
  text: "#334155",
  textMuted: "#64748b",
  border: "#e2e8f0",
  success: { bg: "#ecfdf5", border: "#a7f3d0", fg: "#047857" },
  warning: { bg: "#fef3c7", border: "#fcd34d", fg: "#b45309" },
  error: { bg: "#fee2e2", border: "#fca5a5", fg: "#991b1b" },
  info: { bg: "#eff6ff", border: "#93c5fd", fg: "#1e40af" },
};

type NotificationType = "success" | "error" | "warning" | "info";

interface NotificationProps {
  message: string;
  type?: NotificationType;
  duration?: number;
  onClose: () => void;
}

export default function Notification({
  message,
  type = "info",
  duration = 3000,
  onClose,
}: NotificationProps) {
  useEffect(() => {
    if (duration > 0) {
      const timer = setTimeout(onClose, duration);
      return () => clearTimeout(timer);
    }
  }, [duration, onClose]);

  const style = COLORS[type];

  return (
    <div
      style={{
        position: "fixed",
        top: 24,
        right: 24,
        maxWidth: 420,
        background: "rgba(255, 255, 255, 0.98)",
        backdropFilter: "blur(20px)",
        border: `2px solid ${style.border}`,
        borderRadius: 16,
        padding: "16px 20px",
        boxShadow: "0 12px 40px rgba(15, 23, 42, 0.15)",
        zIndex: 10001,
        animation: "slideInRight 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)",
      }}
    >
      <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: "50%",
            background: style.bg,
            border: `2px solid ${style.border}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 20,
            flexShrink: 0,
          }}
        >
          {type === "success" && "✓"}
          {type === "error" && "✕"}
          {type === "warning" && "⚠"}
          {type === "info" && "ℹ"}
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontSize: 14,
              fontWeight: 900,
              color: style.fg,
              lineHeight: 1.6,
              wordBreak: "break-word",
            }}
          >
            {message}
          </div>
        </div>

        <button
          onClick={onClose}
          style={{
            width: 28,
            height: 28,
            borderRadius: "50%",
            border: `1px solid ${COLORS.border}`,
            background: "white",
            color: COLORS.text,
            fontSize: 16,
            fontWeight: 900,
            cursor: "pointer",
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
          aria-label="Close notification"
        >
          ×
        </button>
      </div>

      <style>{`
        @keyframes slideInRight {
          from {
            opacity: 0;
            transform: translateX(100px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }
      `}</style>
    </div>
  );
}
