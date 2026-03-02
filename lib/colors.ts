// lib/colors.ts

/**
 * 全局配色系统
 * 每个角色有独立的主色调
 */

export const ROLE_COLORS = {
  STUDENT: {
    primary: "#1e3a8a",        // 深蓝
    primaryLight: "#3b82f6",   // 亮蓝
    primaryHover: "#1E40AF",
    primaryBg: "rgba(30, 58, 138, 0.08)",
    primaryBorder: "rgba(30, 58, 138, 0.20)",
    primarySoft15: "rgba(30, 58, 138, 0.15)",
    primarySoft30: "rgba(30, 58, 138, 0.30)",
  },
  TASK_TEACHER: {
    primary: "#12372A",        // 深绿
    primaryLight: "#16a34a",   // 亮绿（按钮用）
    primaryHover: "#0F5132",
    primaryBg: "rgba(18, 55, 42, 0.08)",
    primaryBorder: "rgba(18, 55, 42, 0.20)",
    primarySoft15: "rgba(18, 55, 42, 0.15)",
    primarySoft30: "rgba(18, 55, 42, 0.30)",
  },
  IN_CLASS_TEACHER: {
    primary: "#92400e",        // 琥珀色（amber）
    primaryLight: "#f59e0b",   // 亮琥珀（按钮用）
    primaryHover: "#78350f",
    primaryBg: "rgba(146, 64, 14, 0.08)",
    primaryBorder: "rgba(146, 64, 14, 0.20)",
    primarySoft15: "rgba(146, 64, 14, 0.15)",
    primarySoft30: "rgba(146, 64, 14, 0.30)",
  },
  PARENT: {
    primary: "#6b21a8",        // 深紫色
    primaryLight: "#a855f7",   // 亮紫（按钮用）
    primaryHover: "#581c87",
    primaryBg: "rgba(107, 33, 168, 0.08)",
    primaryBorder: "rgba(107, 33, 168, 0.20)",
    primarySoft15: "rgba(107, 33, 168, 0.15)",
    primarySoft30: "rgba(107, 33, 168, 0.30)",
  },
  ADMIN: {
    primary: "#2D3250",        // 深灰蓝
    primaryLight: "#F6B17A",   // 琥珀色强调
    primaryHover: "#424769",
    primaryBg: "rgba(45, 50, 80, 0.08)",
    primaryBorder: "rgba(45, 50, 80, 0.20)",
    primarySoft15: "rgba(45, 50, 80, 0.15)",
    primarySoft30: "rgba(45, 50, 80, 0.30)",
  },
} as const;

/**
 * 状态按钮配色（明亮版）
 */
export const STATUS_COLORS = {
  DRAFT: {
    bg: "#94a3b8",           // 浅灰
    text: "#ffffff",
    border: "#64748b",
  },
  PUBLISHED: {
    bg: "#3b82f6",           // 亮蓝
    text: "#ffffff",
    border: "#2563eb",
  },
  GRADED: {
    bg: "#22c55e",           // 亮绿
    text: "#ffffff",
    border: "#16a34a",
  },
  NEEDS_RESUBMIT: {
    bg: "#ef4444",           // 亮红
    text: "#ffffff",
    border: "#dc2626",
  },
} as const;

/**
 * 通用配色（亮色主题）
 */
export const COMMON_COLORS = {
  // 页面背景
  pageBackground: "#f8fafc",

  // 文字颜色（提高对比度）
  textStrong: "#0b1220",              // 主标题 - 加深
  text: "rgba(15, 23, 42, 0.85)",     // 正文 - 加深
  textMuted: "rgba(15, 23, 42, 0.65)", // 辅助文字 - 加深
  textLight: "rgba(15, 23, 42, 0.45)", // 最浅文字
  textSecondary: "rgba(15, 23, 42, 0.55)", // 次要文字

  // 边框
  border: "rgba(15, 23, 42, 0.10)",
  borderMedium: "rgba(15, 23, 42, 0.15)",

  // 卡片
  cardBackground: "#ffffff",
  cardBorder: "rgba(15, 23, 42, 0.10)",
  cardShadow: "0 10px 30px rgba(15, 23, 42, 0.08)",
  shadowCard: "0 4px 20px rgba(15, 23, 42, 0.08)",

  // 输入框
  inputBorder: "rgba(15, 23, 42, 0.15)",
  inputText: "#0b1220",
  inputPlaceholder: "rgba(15, 23, 42, 0.45)",

  // 成功/错误
  success: {
    bg: "rgba(22, 101, 52, 0.10)",
    border: "rgba(22, 101, 52, 0.20)",
    text: "#166534",
  },
  error: {
    bg: "rgba(153, 27, 27, 0.10)",
    border: "rgba(153, 27, 27, 0.20)",
    text: "#991b1b",
  },
} as const;

/**
 * 获取角色配色
 */
export function getRoleColors(role: string) {
  const normalizedRole = role.toUpperCase();

  if (normalizedRole.includes("TASK")) {
    return ROLE_COLORS.TASK_TEACHER;
  }

  if (normalizedRole.includes("CLASS")) {
    return ROLE_COLORS.IN_CLASS_TEACHER;
  }

  if (normalizedRole.includes("PARENT")) {
    return ROLE_COLORS.PARENT;
  }

  return ROLE_COLORS.STUDENT;
}