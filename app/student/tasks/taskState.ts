"use client";

import type { Task } from "../data";

export type TaskState = "todo" | "submitted" | "graded" | "resubmit" | "archived";

/**
 * 新规则：优先从数据库读取状态
 * 1) archived -> archived
 * 2) grade.needsResubmit -> resubmit
 * 3) grade 存在 -> graded
 * 4) hasSubmissions=true（数据库有提交记录）-> submitted
 * 5) 其他 -> todo
 */
export function deriveTaskState(task: Task): TaskState {
  // 优先检查学生归档状态
  if ((task as any).studentArchived === true) return "archived";

  // 检查是否需要重做（最高优先级）
  if ((task as any).needsResubmit) return "resubmit";

  // 检查是否有评分（第二优先级）
  if ((task as any).hasGrade) return "graded";

  // 检查是否有提交记录但未评分（第三优先级）
  if ((task as any).hasSubmissions) return "submitted";

  // 其他情况都是待完成
  return "todo";
}

export function stateLabel(state: TaskState) {
  switch (state) {
    case "todo":
      return "待完成";
    case "submitted":
      return "已提交（待批改）";
    case "graded":
      return "已评分";
    case "resubmit":
      return "需重交";
    case "archived":
      return "已归档";
  }
}

export function stateTone(state: TaskState): { bg: string; fg: string; border: string } {
  switch (state) {
    case "todo":
      return { bg: "#fff7ed", fg: "#9a3412", border: "#fed7aa" };
    case "submitted":
      return { bg: "#eff6ff", fg: "#1d4ed8", border: "#bfdbfe" };
    case "graded":
      return { bg: "#ecfdf5", fg: "#047857", border: "#a7f3d0" };
    case "resubmit":
      return { bg: "#fef2f2", fg: "#b91c1c", border: "#fecaca" };
    case "archived":
      return { bg: "#f3f4f6", fg: "#374151", border: "#e5e7eb" };
  }
}