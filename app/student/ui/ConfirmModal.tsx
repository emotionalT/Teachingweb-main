"use client";

type Props = {
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
};

export default function ConfirmModal({
  title,
  message,
  onConfirm,
  onCancel,
}: Props) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15, 23, 42, 0.6)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
        pointerEvents: "auto",
      }}
      onClick={onCancel}
    >
      <div
        style={{
          background: "rgba(255, 255, 255, 0.95)",
          backdropFilter: "blur(20px)",
          borderRadius: 20,
          padding: 28,
          maxWidth: 420,
          boxShadow: "0 24px 80px rgba(15, 23, 42, 0.25)",
          border: "1px solid rgba(255, 255, 255, 0.8)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ fontSize: 20, fontWeight: 950, color: "#0f172a", marginBottom: 14 }}>{title}</div>
        <div style={{ fontSize: 14, fontWeight: 700, color: "#64748b", marginBottom: 28, lineHeight: 1.6 }}>
          {message}
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 12 }}>
          <button
            onClick={onCancel}
            style={{
              padding: "10px 20px",
              borderRadius: 10,
              border: "1px solid rgba(15, 23, 42, 0.15)",
              background: "rgba(255, 255, 255, 0.8)",
              color: "#64748b",
              fontSize: 14,
              fontWeight: 900,
              cursor: "pointer",
              transition: "all 0.2s",
            }}
          >
            取消
          </button>
          <button
            onClick={onConfirm}
            style={{
              padding: "10px 20px",
              borderRadius: 10,
              border: "none",
              background: "#ef4444",
              color: "#fff",
              fontSize: 14,
              fontWeight: 900,
              cursor: "pointer",
              boxShadow: "0 4px 12px rgba(239, 68, 68, 0.3)",
              transition: "all 0.2s",
            }}
          >
            确认
          </button>
        </div>
      </div>
    </div>
  );
}
