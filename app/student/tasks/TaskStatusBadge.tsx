"use client";

import type { Task } from "../data";
import { deriveTaskState, stateLabel } from "./taskState";

type TaskState = ReturnType<typeof deriveTaskState>;

function tone(state: TaskState) {
  switch (state) {
    case "graded":
      return { bg: "rgba(22,163,74,0.12)", border: "rgba(22,163,74,0.45)", fg: "#15803d" };
    case "todo":
      return { bg: "rgba(30,58,138,0.08)", border: "rgba(30,58,138,0.35)", fg: "#1e3a8a" };
    case "submitted":
      return { bg: "rgba(2,132,199,0.08)", border: "rgba(2,132,199,0.35)", fg: "#0369a1" };
    case "resubmit":
      return { bg: "rgba(220,38,38,0.06)", border: "rgba(220,38,38,0.35)", fg: "#b91c1c" };
    case "archived":
      return { bg: "rgba(100,116,139,0.08)", border: "rgba(100,116,139,0.28)", fg: "#475569" };
    default:
      return { bg: "var(--panel)", border: "var(--border)", fg: "var(--navy-900)" };
  }
}

export default function TaskStatusBadge({ task }: { task: Task }) {
  const state = deriveTaskState(task);
  const t = tone(state);

  return (
    <span
      style={{
        background: t.bg,
        border: `1px solid ${t.border}`,
        color: t.fg,
        borderRadius: 999,
        padding: "6px 12px",
        fontWeight: 900,
        fontSize: 12,
      }}
    >
      {stateLabel(state)}
    </span>
  );
}
