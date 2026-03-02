"use client";

export type ChatRole = "user" | "assistant";

export type ChatMessage = {
  role: ChatRole;
  text: string;
  ts: number; // 用于排序/显示（允许为 0，表示未知）
};

function threadKey(taskId: string) {
  return `student_ai_thread_${taskId}`;
}

function normalize(raw: any): ChatMessage[] {
  if (!Array.isArray(raw)) return [];
return raw
  .map((m: any): ChatMessage => ({
    role: (m?.role === "assistant" ? "assistant" : "user") as ChatRole,
    text: typeof m?.text === "string" ? m.text : "",
    ts: typeof m?.ts === "number" ? m.ts : 0,
  }))
  .slice(-50);
}

export function getThread(taskId: string): ChatMessage[] {
  if (typeof window === "undefined") return [];
  const raw = window.localStorage.getItem(threadKey(taskId));
  if (!raw) return [];
  try {
    return normalize(JSON.parse(raw));
  } catch {
    return [];
  }
}

function setThread(taskId: string, thread: ChatMessage[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(threadKey(taskId), JSON.stringify(thread.slice(-50)));
}

export function pushMessage(taskId: string, msg: { role: ChatRole; text: string }) {
  const t = getThread(taskId);
  t.push({ role: msg.role, text: msg.text, ts: Date.now() });
  setThread(taskId, t);
}

export function clearThread(taskId: string) {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(threadKey(taskId));
}
