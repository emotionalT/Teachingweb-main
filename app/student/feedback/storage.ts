// app/student/feedback/storage.ts

export type DailyFeedback = {
  dateISO: string; // YYYY-MM-DD
  difficulty: "easy" | "ok" | "hard";
  mood: "bad" | "meh" | "ok" | "good" | "great";
  doneCount: number;

  // 新增：自评分（1~5）
  selfScore: 1 | 2 | 3 | 4 | 5;

  needHelp: boolean;
  helpDetail: string;
  note: string;

  updatedAt: number; // ms
};

const KEY_PREFIX = "student_feedback_";

export function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function keyOf(dateISO: string) {
  return `${KEY_PREFIX}${dateISO}`;
}

function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function loadFeedback(dateISO: string): DailyFeedback | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(keyOf(dateISO));
  const parsed = safeParse<DailyFeedback>(raw);
  if (!parsed) return null;

  // 兼容旧数据（没有 selfScore 的话给默认 3 分）
  const selfScore = (parsed as any).selfScore;
  const fixedScore: 1 | 2 | 3 | 4 | 5 =
    selfScore === 1 || selfScore === 2 || selfScore === 3 || selfScore === 4 || selfScore === 5
      ? selfScore
      : 3;

  return {
    dateISO: parsed.dateISO || dateISO,
    difficulty: parsed.difficulty,
    mood: parsed.mood,
    doneCount: typeof parsed.doneCount === "number" ? parsed.doneCount : 0,
    selfScore: fixedScore,
    needHelp: !!parsed.needHelp,
    helpDetail: parsed.helpDetail || "",
    note: parsed.note || "",
    updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : Date.now(),
  };
}

export function saveFeedback(input: {
  difficulty: DailyFeedback["difficulty"];
  mood: DailyFeedback["mood"];
  doneCount: number;
  selfScore: 1 | 2 | 3 | 4 | 5;
  needHelp: boolean;
  helpDetail: string;
  note: string;
}) {
  if (typeof window === "undefined") return;

  const dateISO = todayISO();
  const payload: DailyFeedback = {
    dateISO,
    difficulty: input.difficulty,
    mood: input.mood,
    doneCount: Number.isFinite(input.doneCount) ? Math.max(0, Math.floor(input.doneCount)) : 0,
    selfScore: input.selfScore,
    needHelp: !!input.needHelp,
    helpDetail: input.helpDetail || "",
    note: input.note || "",
    updatedAt: Date.now(),
  };

  window.localStorage.setItem(keyOf(dateISO), JSON.stringify(payload));

  // 修复：统一事件名称为 student:feedback-updated
  window.dispatchEvent(new CustomEvent("student:feedback-updated", { detail: { dateISO } }));
}

export function clearFeedback(dateISO: string) {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(keyOf(dateISO));
  // 修复：统一事件名称
  window.dispatchEvent(new CustomEvent("student:feedback-updated", { detail: { dateISO } }));
}