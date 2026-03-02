"use client";

import { useState, useEffect, useCallback, createContext, useContext, ReactNode } from "react";

type Toast = {
  id: string;
  message: string;
  type?: "info" | "success" | "warning" | "error";
  duration?: number;
  onClick?: () => void;
};

type ToastContextType = {
  showToast: (toast: Omit<Toast, "id">) => void;
};

const ToastContext = createContext<ToastContextType | null>(null);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((toast: Omit<Toast, "id">) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const newToast: Toast = {
      ...toast,
      id,
      duration: toast.duration || 5000,
    };

    setToasts((prev) => [...prev, newToast]);

    // 自动移除
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, newToast.duration);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </ToastContext.Provider>
  );
}

function ToastContainer({
  toasts,
  onRemove,
}: {
  toasts: Toast[];
  onRemove: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 9999,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        pointerEvents: "none",
      }}
    >
      {toasts.map((toast, index) => (
        <ToastItem
          key={toast.id}
          toast={toast}
          index={index}
          onRemove={() => onRemove(toast.id)}
        />
      ))}
    </div>
  );
}

function ToastItem({
  toast,
  index,
  onRemove,
}: {
  toast: Toast;
  index: number;
  onRemove: () => void;
}) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // 触发入场动画
    const timer = setTimeout(() => setIsVisible(true), 10);
    return () => clearTimeout(timer);
  }, []);

  const getBackgroundColor = () => {
    switch (toast.type) {
      case "success":
        return "#16a34a";
      case "warning":
        return "#d97706";
      case "error":
        return "#dc2626";
      default:
        return "#1e3a8a"; // 深蓝色，公告默认色
    }
  };

  return (
    <div
      onClick={() => {
        if (toast.onClick) {
          toast.onClick();
        }
        onRemove();
      }}
      style={{
        marginTop: index === 0 ? 16 : 8,
        padding: "12px 24px",
        background: getBackgroundColor(),
        color: "#fff",
        borderRadius: 8,
        boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
        fontSize: 14,
        fontWeight: 600,
        cursor: toast.onClick ? "pointer" : "default",
        pointerEvents: "auto",
        transform: isVisible ? "translateY(0)" : "translateY(-100%)",
        opacity: isVisible ? 1 : 0,
        transition: "transform 0.3s ease, opacity 0.3s ease",
        display: "flex",
        alignItems: "center",
        gap: 8,
        maxWidth: "90vw",
      }}
    >
      <span>{toast.message}</span>
      <button
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        style={{
          marginLeft: 8,
          background: "rgba(255,255,255,0.2)",
          border: "none",
          borderRadius: 4,
          color: "#fff",
          padding: "4px 8px",
          cursor: "pointer",
          fontSize: 12,
        }}
      >
        关闭
      </button>
    </div>
  );
}

// 单独使用的 Toast Banner 组件（用于公告通知）
export function AnnouncementToast({
  message,
  className,
  onClose,
  onClick,
}: {
  message: string;
  className?: string;
  onClose?: () => void;
  onClick?: () => void;
}) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), 10);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    // 5 秒后自动关闭
    const timer = setTimeout(() => {
      setIsVisible(false);
      setTimeout(() => {
        onClose?.();
      }, 300);
    }, 5000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div
      onClick={onClick}
      className={className}
      style={{
        position: "fixed",
        top: isVisible ? 16 : -100,
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 9999,
        padding: "12px 24px",
        background: "#1e3a8a",
        color: "#fff",
        borderRadius: 8,
        boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
        fontSize: 14,
        fontWeight: 600,
        cursor: onClick ? "pointer" : "default",
        transition: "top 0.3s ease",
        display: "flex",
        alignItems: "center",
        gap: 8,
      }}
    >
      <span>📣 {message}</span>
      {onClose && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            setIsVisible(false);
            setTimeout(() => {
              onClose();
            }, 300);
          }}
          style={{
            marginLeft: 8,
            background: "rgba(255,255,255,0.2)",
            border: "none",
            borderRadius: 4,
            color: "#fff",
            padding: "4px 8px",
            cursor: "pointer",
            fontSize: 12,
          }}
        >
          关闭
        </button>
      )}
    </div>
  );
}
