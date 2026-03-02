import { getCurrentUser } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";

function normalizeRole(raw: string | null | undefined) {
  return String(raw ?? "").trim().toUpperCase();
}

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

export default async function InClassTeacherPage() {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  if (!isInClassTeacher(me.role)) notFound();

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-neutral-800 bg-neutral-950 p-5">
        <div className="text-xl font-semibold">随堂教师</div>
        <div className="mt-2 text-sm text-neutral-400">
          目标：快速查看学生当天任务/提交情况，做简短反馈与课堂观察记录。
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-neutral-800 bg-neutral-950 p-5">
          <div className="text-sm font-medium text-neutral-200">今日待办</div>
          <div className="mt-2 text-sm text-neutral-400">
            （下一步我们做：学生列表 → 每个学生“今日任务完成度/提交” → 一键写课堂评语）
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-800 bg-neutral-950 p-5">
          <div className="text-sm font-medium text-neutral-200">快速入口</div>
          <div className="mt-2 text-sm text-neutral-400">
            （下一步我们做：按班级/分组筛选、按学科筛选、快速标记“需要跟进”）
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-neutral-800 bg-neutral-950 p-5">
        <div className="text-sm font-medium text-neutral-200">说明</div>
        <div className="mt-2 text-sm text-neutral-400">
          这一页先做骨架。接下来我会让随堂教师看到“学生卡片列表”，卡片上显示：
          今日任务数、已完成数、是否有提交、是否已评分、是否需要补交。
        </div>
      </div>
    </div>
  );
}
