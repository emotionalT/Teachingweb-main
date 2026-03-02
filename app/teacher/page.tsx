import { redirect, notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

function normalizeRole(raw: string | null | undefined) {
  return String(raw ?? "").trim().toUpperCase();
}

// ✅ 兼容你数据库里可能出现的各种写法
function isInClassTeacher(role: string) {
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

function isTaskTeacher(role: string) {
  const r = normalizeRole(role);
  return (
    r === "TASK_TEACHER" ||
    r === "TASKTEACHER" ||
    r === "TASK-TEACHER" ||
    r === "TASK" ||
    r === "TASKS"
  );
}

export default async function TeacherEntryPage() {
  const me = await getCurrentUser();

  if (!me) {
    redirect("/login");
  }

  if (isInClassTeacher(me.role)) {
    redirect("/teacher/in-class");
  }

  if (isTaskTeacher(me.role)) {
    redirect("/teacher/task");
  }

  // 非教师角色不允许进入教师端
  notFound();
}
