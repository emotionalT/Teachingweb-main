"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

interface Task {
  id: string;
  title: string;
  subject: string;
  dueDate?: string;
  maxScore: number;
  status: "completed" | "in_progress";
  score?: number;
  feedback?: string;
  gradedAt?: string;
}

interface Child {
  id: string;
  name: string;
  email: string;
  className?: string;
}

export default function ChildTasksPage() {
  const params = useParams();
  const childId = params.childId as string;

  const [child, setChild] = useState<Child | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "completed" | "in_progress">("all");

  useEffect(() => {
    fetchData();
  }, [childId]);

  const fetchData = async () => {
    try {
      // 获取孩子信息
      const childrenRes = await fetch("/api/parent/children");
      const childrenData = await childrenRes.json();
      if (childrenData.ok) {
        const foundChild = childrenData.children.find((c: Child) => c.id === childId);
        if (foundChild) {
          setChild(foundChild);
        }
      }

      // 获取任务列表
      const tasksRes = await fetch(`/api/parent/children/${childId}/tasks`);
      const tasksData = await tasksRes.json();
      if (tasksData.ok) {
        setTasks(tasksData.tasks);
      }
    } catch (error) {
      console.error("Failed to fetch data:", error);
    } finally {
      setLoading(false);
    }
  };

  const filteredTasks = tasks.filter((task) => {
    if (filter === "all") return true;
    return task.status === filter;
  });

  const completedCount = tasks.filter((t) => t.status === "completed").length;
  const inProgressCount = tasks.filter((t) => t.status === "in_progress").length;

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: 48 }}>
        <div style={{ color: "var(--muted)", fontSize: 14, fontWeight: 700 }}>加载中...</div>
      </div>
    );
  }

  return (
    <div>
      {/* 面包屑导航 */}
      <div style={{ marginBottom: 16 }}>
        <Link
          href="/parent/dashboard"
          style={{
            color: "var(--primary)",
            textDecoration: "none",
            fontSize: 14,
            fontWeight: 700,
          }}
        >
          ← 返回仪表盘
        </Link>
      </div>

      {/* 页面标题 */}
      <div className="pageHeader">
        <div>
          <h1 className="pageTitle">{child?.name || "孩子"}的任务</h1>
          <p className="pageSubtitle">
            {child?.className && <span>{child.className} - </span>}
            查看任务完成情况
          </p>
        </div>
        <Link
          href={`/parent/child/${childId}/grades`}
          style={{
            padding: "10px 20px",
            background: "var(--primary)",
            color: "#ffffff",
            borderRadius: 12,
            fontWeight: 900,
            fontSize: 14,
            textDecoration: "none",
          }}
        >
          查看成绩
        </Link>
      </div>

      {/* 统计卡片 */}
      <div className="grid3" style={{ marginBottom: 24 }}>
        <div
          style={{
            background: "#ffffff",
            border: "1px solid rgba(15, 23, 42, 0.10)",
            borderRadius: 14,
            padding: 16,
            borderLeft: "4px solid var(--primary)",
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 800, color: "var(--muted)", marginBottom: 8 }}>
            总任务数
          </div>
          <div style={{ fontSize: 32, fontWeight: 950, color: "var(--primary)", lineHeight: 1 }}>
            {tasks.length}
          </div>
        </div>
        <div
          style={{
            background: "#ffffff",
            border: "1px solid rgba(15, 23, 42, 0.10)",
            borderRadius: 14,
            padding: 16,
            borderLeft: "4px solid #16a34a",
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 800, color: "var(--muted)", marginBottom: 8 }}>
            已完成
          </div>
          <div style={{ fontSize: 32, fontWeight: 950, color: "#16a34a", lineHeight: 1 }}>
            {completedCount}
          </div>
        </div>
        <div
          style={{
            background: "#ffffff",
            border: "1px solid rgba(15, 23, 42, 0.10)",
            borderRadius: 14,
            padding: 16,
            borderLeft: "4px solid #f59e0b",
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 800, color: "var(--muted)", marginBottom: 8 }}>
            进行中
          </div>
          <div style={{ fontSize: 32, fontWeight: 950, color: "#f59e0b", lineHeight: 1 }}>
            {inProgressCount}
          </div>
        </div>
      </div>

      {/* 筛选器 */}
      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        <button
          onClick={() => setFilter("all")}
          style={{
            padding: "8px 16px",
            borderRadius: 999,
            fontWeight: 900,
            fontSize: 13,
            border: "1px solid var(--border)",
            background: filter === "all" ? "var(--primary)" : "#ffffff",
            color: filter === "all" ? "#ffffff" : "#334155",
            cursor: "pointer",
            transition: "all 0.15s ease",
          }}
        >
          全部 ({tasks.length})
        </button>
        <button
          onClick={() => setFilter("completed")}
          style={{
            padding: "8px 16px",
            borderRadius: 999,
            fontWeight: 900,
            fontSize: 13,
            border: "1px solid var(--border)",
            background: filter === "completed" ? "#16a34a" : "#ffffff",
            color: filter === "completed" ? "#ffffff" : "#334155",
            cursor: "pointer",
            transition: "all 0.15s ease",
          }}
        >
          已完成 ({completedCount})
        </button>
        <button
          onClick={() => setFilter("in_progress")}
          style={{
            padding: "8px 16px",
            borderRadius: 999,
            fontWeight: 900,
            fontSize: 13,
            border: "1px solid var(--border)",
            background: filter === "in_progress" ? "#f59e0b" : "#ffffff",
            color: filter === "in_progress" ? "#ffffff" : "#334155",
            cursor: "pointer",
            transition: "all 0.15s ease",
          }}
        >
          进行中 ({inProgressCount})
        </button>
      </div>

      {/* 任务列表 */}
      <div className="card">
        {filteredTasks.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: 48,
              color: "var(--muted)",
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            暂无任务
          </div>
        ) : (
          <div>
            {filteredTasks.map((task, index) => (
              <div
                key={task.id}
                style={{
                  padding: "16px 20px",
                  borderBottom: index < filteredTasks.length - 1 ? "1px solid var(--border)" : "none",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                      <span
                        style={{
                          fontWeight: 900,
                          fontSize: 15,
                          color: "var(--navy-900)",
                        }}
                      >
                        {task.title}
                      </span>
                      <span
                        style={{
                          padding: "2px 8px",
                          borderRadius: 6,
                          background: "rgba(124, 58, 237, 0.08)",
                          color: "var(--primary)",
                          fontSize: 11,
                          fontWeight: 800,
                        }}
                      >
                        {task.subject}
                      </span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
                      {task.dueDate && (
                        <span>截止: {new Date(task.dueDate).toLocaleDateString("zh-CN")}</span>
                      )}
                      <span>满分: {task.maxScore}</span>
                    </div>

                    {/* 已完成任务显示分数和反馈 */}
                    {task.status === "completed" && task.score !== undefined && (
                      <div style={{ marginTop: 12 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                          <span style={{ fontSize: 13, fontWeight: 700, color: "var(--navy-900)" }}>
                            得分:
                          </span>
                          <span style={{ fontSize: 16, fontWeight: 950, color: "#16a34a" }}>
                            {task.score} / {task.maxScore}
                          </span>
                          <span style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)" }}>
                            ({((task.score / task.maxScore) * 100).toFixed(0)}%)
                          </span>
                        </div>
                        {task.feedback && (
                          <div
                            style={{
                              padding: 12,
                              background: "var(--panel-2)",
                              borderRadius: 10,
                              borderLeft: "3px solid var(--primary)",
                              fontSize: 13,
                              fontWeight: 600,
                              color: "#334155",
                              lineHeight: 1.6,
                            }}
                          >
                            {task.feedback}
                          </div>
                        )}
                        {task.gradedAt && (
                          <div style={{ marginTop: 8, fontSize: 11, fontWeight: 600, color: "var(--muted)" }}>
                            批改时间: {new Date(task.gradedAt).toLocaleString("zh-CN")}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 状态标签 */}
                  <div
                    style={{
                      padding: "6px 12px",
                      borderRadius: 8,
                      background: task.status === "completed" ? "rgba(22, 163, 74, 0.1)" : "rgba(245, 158, 11, 0.1)",
                      color: task.status === "completed" ? "#16a34a" : "#f59e0b",
                      fontSize: 12,
                      fontWeight: 900,
                    }}
                  >
                    {task.status === "completed" ? "已完成" : "进行中"}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
