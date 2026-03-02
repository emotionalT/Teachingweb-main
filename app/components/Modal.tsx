"use client";

import { ReactNode, useEffect, useState } from "react";
import { createPortal } from "react-dom";

type ModalProps = {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  type?: "info" | "warning" | "error" | "success";
  showCloseButton?: boolean;
};

export default function Modal({
  isOpen,
  onClose,
  title,
  children,
  type = "info",
  showCloseButton = true,
}: ModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  if (!isOpen) return null;
  if (!mounted || typeof document === 'undefined') return null;

  const typeColors = {
    info: "#12372A",
    warning: "#f59e0b",
    error: "#EA0000",
    success: "#10b981",
  };

  const typeBackgrounds = {
    info: "#12372A12",
    warning: "#fef3c7",
    error: "#fef2f2",
    success: "#d1fae5",
  };

  const modalContent = (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: "rgba(0,0,0,0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9999,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "white",
          borderRadius: 16,
          padding: 24,
          width: "90%",
          maxWidth: 500,
          boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 标题 */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div
            style={{
              fontSize: 20,
              fontWeight: 950,
              color: typeColors[type],
              flex: 1,
            }}
          >
            {title}
          </div>
          {showCloseButton && (
            <button
              onClick={onClose}
              style={{
                background: "transparent",
                border: "none",
                fontSize: 24,
                cursor: "pointer",
                color: "rgba(15,23,42,0.45)",
                padding: 0,
                width: 32,
                height: 32,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              ×
            </button>
          )}
        </div>

        {/* 内容 */}
        <div
          style={{
            fontSize: 15,
            lineHeight: 1.6,
            color: "rgba(15,23,42,0.85)",
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}

type AlertProps = {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  message: string;
  type?: "info" | "warning" | "error" | "success";
};

export function Alert({
  isOpen,
  onClose,
  title = "提示",
  message,
  type = "info",
}: AlertProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} type={type}>
      <div style={{ marginBottom: 20 }}>{message}</div>
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <button
          onClick={onClose}
          style={{
            padding: "10px 24px",
            background: "#12372A",
            color: "white",
            border: "none",
            borderRadius: 10,
            fontWeight: 900,
            cursor: "pointer",
            fontSize: 14,
          }}
        >
          确定
        </button>
      </div>
    </Modal>
  );
}

type ConfirmProps = {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: "info" | "warning" | "error" | "success";
  loading?: boolean;
};

export function Confirm({
  isOpen,
  onClose,
  onConfirm,
  title = "确认操作",
  message,
  confirmText = "确定",
  cancelText = "取消",
  type = "warning",
  loading = false,
}: ConfirmProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} type={type} showCloseButton={false}>
      <div style={{ marginBottom: 20 }}>{message}</div>
      <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
        <button
          onClick={onClose}
          disabled={loading}
          style={{
            padding: "10px 20px",
            border: "1px solid rgba(15,23,42,0.12)",
            borderRadius: 10,
            background: "white",
            fontWeight: 900,
            cursor: loading ? "not-allowed" : "pointer",
            opacity: loading ? 0.5 : 1,
            fontSize: 14,
          }}
        >
          {cancelText}
        </button>
        <button
          onClick={onConfirm}
          disabled={loading}
          style={{
            padding: "10px 20px",
            background: loading ? "#ccc" : type === "error" ? "#EA0000" : "#12372A",
            color: "white",
            border: "none",
            borderRadius: 10,
            fontWeight: 900,
            cursor: loading ? "not-allowed" : "pointer",
            fontSize: 14,
          }}
        >
          {loading ? "处理中..." : confirmText}
        </button>
      </div>
    </Modal>
  );
}
