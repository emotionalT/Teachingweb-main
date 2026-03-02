"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Task, TaskType } from "../data";
import { getTaskTypeLabel } from "../data";
import { deriveTaskState, stateLabel } from "./taskState";

type Props = {
  tasks: Task[];
};

function safeStr(v: unknown, fallback = ""): string {
  if (typeof v === "string") return v;
  if (v == null) return fallback;
  return String(v);
}

function normalizeType(t: any): TaskType {
  const v = safeStr(t, "homework");
  const valid: TaskType[] = [
    "lecture", "homework", "practice", "quiz", "exam",
    "reading", "discussion", "communication", "extension", "experiment",
  ];
  return (valid.includes(v as TaskType) ? (v as TaskType) : "homework") as TaskType;
}

type TaskState = ReturnType<typeof deriveTaskState>;
type FilterKey = "all" | TaskState;

/* ===== SVG Icons ===== */
function BookIcon() {
  return (
    <svg viewBox="0 0 24 24">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function StarIcon() {
  return (
    <svg viewBox="0 0 24 24">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

function ChevronRight() {
  return (
    <svg viewBox="0 0 24 24">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

function CheckSquareIcon() {
  return (
    <svg viewBox="0 0 24 24">
      <path d="M9 11l3 3L22 4" />
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </svg>
  );
}

/* ===== Deadline helpers ===== */
function getDeadlineInfo(task: Task): { text: string; urgency: "" | "urgent" | "soon" } {
  const raw = (task as any).dueDate ?? (task as any).due;
  if (!raw) return { text: "截止未设置", urgency: "" };

  const due = new Date(raw);
  if (isNaN(due.getTime())) return { text: "截止未设置", urgency: "" };

  const now = new Date();
  const diffMs = due.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return { text: "已截止", urgency: "urgent" };
  } else if (diffDays === 0) {
    return { text: "今天截止", urgency: "urgent" };
  } else if (diffDays === 1) {
    return { text: "明天截止", urgency: "urgent" };
  } else if (diffDays <= 3) {
    return { text: `${diffDays}天后截止`, urgency: "soon" };
  }

  const m = due.getMonth() + 1;
  const d = due.getDate();
  return { text: `${m}月${d}日截止`, urgency: "" };
}

/* ===== Status label for badge ===== */
function badgeLabel(state: TaskState): string {
  switch (state) {
    case "todo": return "待完成";
    case "submitted": return "待批改";
    case "graded": return "已评分";
    case "resubmit": return "需重交";
    case "archived": return "已归档";
  }
}

/* ===== Main Component ===== */
export default function TasksListClient({ tasks }: Props) {
  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [allTasks, setAllTasks] = useState<Task[]>(tasks);
  const [loading, setLoading] = useState(false);

  useEffect(() => setMounted(true), []);

  // 切换到 archived 时加载包含已归档的数据
  useEffect(() => {
    if (filter !== "archived") {
      setAllTasks(tasks);
      return;
    }

    let cancelled = false;
    setLoading(true);

    async function loadAll() {
      try {
        const res = await fetch("/api/student/tasks?showArchived=true", { cache: "no-store" });
        const data = await res.json();
        if (!cancelled && data?.ok && data?.tasks) {
          setAllTasks(data.tasks);
        }
      } catch (err) {
        console.error("加载任务失败:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadAll();
    return () => { cancelled = true; };
  }, [filter, tasks]);

  // 统计数据
  const stats = useMemo(() => {
    const counts = { todo: 0, submitted: 0, graded: 0, resubmit: 0 };
    for (const t of tasks) {
      const s = deriveTaskState(t);
      if (s === "todo") counts.todo++;
      else if (s === "submitted") counts.submitted++;
      else if (s === "graded") counts.graded++;
      else if (s === "resubmit") counts.resubmit++;
    }
    return counts;
  }, [tasks]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();

    const normalized = (allTasks ?? []).map((t: any) => ({
      ...t,
      id: safeStr(t?.id, ""),
      title: safeStr(t?.title, "（未命名任务）"),
      subject: safeStr(t?.subject, ""),
      type: normalizeType(t?.type),
      due: safeStr(t?.due ?? t?.dueDate, ""),
    } as Task));

    const withState: Array<{ task: Task; state: TaskState }> = normalized.map((t) => ({
      task: t,
      state: deriveTaskState(t),
    }));

    const filtered = withState.filter(({ task, state }) => {
      if (filter !== "all" && state !== filter) return false;
      if (!q) return true;

      const typeLabel = getTaskTypeLabel(task.type);
      const hay = `${safeStr(task.title)} ${safeStr(task.subject)} ${safeStr(task.type)} ${typeLabel}`.toLowerCase();
      return hay.includes(q);
    });

    const rank: Record<string, number> = { resubmit: 0, todo: 1, submitted: 2, graded: 3, archived: 4 };
    filtered.sort((a, b) => {
      const ra = rank[a.state] ?? 9;
      const rb = rank[b.state] ?? 9;
      if (ra !== rb) return ra - rb;

      const da = safeStr((a.task as any).due ?? "", "");
      const db = safeStr((b.task as any).due ?? "", "");
      return String(da).localeCompare(String(db));
    });

    return filtered;
  }, [allTasks, query, filter]);

  if (!mounted) return null;

  const filterButtons: { key: FilterKey; label: string }[] = [
    { key: "all", label: "全部" },
    { key: "todo", label: "待完成" },
    { key: "submitted", label: "已提交" },
    { key: "graded", label: "已评分" },
    { key: "resubmit", label: "需重交" },
    { key: "archived", label: "已归档" },
  ];

  return (
    <div>
      {/* Page header */}
      <div className="tl-page-header">
        <h1 className="tl-page-title">任务</h1>
        <p className="tl-page-desc">查看和管理你的所有学习任务</p>
      </div>

      {/* Stats bar */}
      <div className="tl-stats-bar">
        <div className="tl-stat-mini pending">
          <span className="tl-num">{stats.todo}</span> 待完成
        </div>
        <div className="tl-stat-mini submitted">
          <span className="tl-num">{stats.submitted}</span> 已提交
        </div>
        <div className="tl-stat-mini graded">
          <span className="tl-num">{stats.graded}</span> 已评分
        </div>
        <div className="tl-stat-mini redo">
          <span className="tl-num">{stats.resubmit}</span> 需重交
        </div>
      </div>

      {/* Toolbar */}
      <div className="tl-toolbar">
        <div className="tl-filter-pills">
          {filterButtons.map((fb) => (
            <button
              key={fb.key}
              type="button"
              className={`tl-filter-pill${filter === fb.key ? " active" : ""}`}
              onClick={() => setFilter(fb.key)}
            >
              {fb.label}
            </button>
          ))}
        </div>
        <div className="tl-search-box">
          <SearchIcon />
          <input
            type="text"
            placeholder="搜索标题 / 学科 / 类型…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {loading && <div className="tl-loading">正在加载已归档任务...</div>}

      {/* Task list */}
      <div className="tl-task-list">
        {items.length === 0 ? (
          <div className="tl-empty-state">
            <div className="tl-empty-icon">
              <CheckSquareIcon />
            </div>
            <div className="tl-empty-title">没有任务</div>
            <div className="tl-empty-hint">当前筛选条件下没有任务</div>
          </div>
        ) : (
          items.map(({ task, state }) => {
            const deadline = getDeadlineInfo(task);
            const taskType = normalizeType(task.type);
            const typeLabel = getTaskTypeLabel(taskType);
            const maxScore = (task as any).maxScore > 0 ? (task as any).maxScore : 100;
            const latestScore: number | null = (task as any).latestScore ?? null;

            const hasScore = state === "graded" && latestScore != null;
            const isSubmitted = state === "submitted";

            return (
              <Link
                key={(task as any).id}
                href={`/student/tasks/${(task as any).id}`}
                className="tl-task-card"
              >
                {/* Status bar — flush left */}
                <div className={`tl-status-bar ${state}`} />
                <div className="tl-task-card-inner">
                  {/* Body */}
                  <div className="tl-task-body">
                    <div className="tl-title-row">
                      <span className="tl-task-name">{safeStr(task.title, "（未命名任务）")}</span>
                      <span className={`tl-type-tag ${taskType}`}>{typeLabel}</span>
                    </div>
                    <div className="tl-task-meta">
                      <span className="tl-meta-item">
                        <BookIcon />
                        {safeStr(task.subject, "未设置")}
                      </span>
                      <span className={`tl-meta-item${deadline.urgency === "urgent" ? " tl-deadline-urgent" : deadline.urgency === "soon" ? " tl-deadline-soon" : ""}`}>
                        <ClockIcon />
                        {deadline.text}
                      </span>
                      <span className="tl-meta-item">
                        <StarIcon />
                        {maxScore} 分
                      </span>
                    </div>
                  </div>

                  {/* Right */}
                  <div className="tl-task-right">
                    {hasScore ? (
                      <span className="tl-task-score">
                        {latestScore}<span className="tl-total"> / {maxScore}</span>
                      </span>
                    ) : isSubmitted ? (
                      <span className="tl-task-score empty">
                        -<span className="tl-total"> / {maxScore}</span>
                      </span>
                    ) : null}
                    <span className={`tl-status-badge ${state}`}>
                      {badgeLabel(state)}
                    </span>
                  </div>

                  {/* Arrow */}
                  <div className="tl-task-arrow">
                    <ChevronRight />
                  </div>
                </div>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
