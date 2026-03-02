// lib/permissions.ts

import { redirect } from "next/navigation";

export type UserRole = "STUDENT" | "TASK_TEACHER" | "IN_CLASS_TEACHER" | "PARENT" | "ADMIN";

export function normalizeRole(raw: string | null | undefined): string {
  return String(raw ?? "").trim().toUpperCase();
}

export function isTaskTeacher(role: string): boolean {
  const r = normalizeRole(role);
  return (
    r === "TASK_TEACHER" ||
    r === "TASKTEACHER" ||
    r === "TASK-TEACHER" ||
    r === "TASK" ||
    r === "TASKS"
  );
}

export function isInClassTeacher(role: string): boolean {
  const r = normalizeRole(role);
  return (
    r === "IN_CLASS_TEACHER" ||
    r === "INCLASS_TEACHER" ||
    r === "IN-CLASS-TEACHER" ||
    r === "IN_CLASS" ||
    r === "INCLASS" ||
    r === "IN-CLASS"
  );
}

export function isStudent(role: string): boolean {
  const r = normalizeRole(role);
  return r === "STUDENT";
}

/**
 * 要求用户必须是任务教师
 * 如果不是，重定向到登录页
 */
export function requireTaskTeacher(userRole: string) {
  if (!isTaskTeacher(userRole)) {
    redirect("/login");
  }
}

/**
 * 要求用户必须是随堂教师
 * 如果不是，重定向到登录页
 */
export function requireInClassTeacher(userRole: string) {
  if (!isInClassTeacher(userRole)) {
    redirect("/login");
  }
}

/**
 * 要求用户必须是学生
 * 如果不是，重定向到登录页
 */
export function requireStudent(userRole: string) {
  if (!isStudent(userRole)) {
    redirect("/login");
  }
}