"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";

type Submission = {
  id: string;
  taskId: string;
  taskTitle: string;
  taskSubject: string;
  taskMaxScore: number;
  studentId: string;
  studentName: string;
  studentEmail: string;
  content: string;
  status: string;
  createdAt: string;
};

export default function GradingListPage() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<"all" | "pending" | "graded">("pending");

  const loadSubmissions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/teacher/grading/list", { cache: "no-store" });
      const data = await res.json();
      if (data.ok && data.submissions) {
        setSubmissions(data.submissions);
      } else {
        console.error("加载失败:", data.error);
        setSubmissions([]);
      }
    } catch (e) {
      console.error("加载失败", e);
      setSubmissions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSubmissions();
  }, [loadSubmissions]);

  const filteredSubmissions = submissions.filter((s) => {
    if (filterStatus === "all") return true;
    if (filterStatus === "pending") return s.status === "submitted";
    if (filterStatus === "graded") return s.status === "graded";
    return true;
  });

  const pendingCount = submissions.filter((s) => s.status === "submitted").length;
  const gradedCount = submissions.filter((s) => s.status === "graded").length;

  return (
    <div>
      {/* ===== PAGE HEADER ===== */}
      <div className="tg-page-header">
        <h1 className="tg-page-title">任务批阅</h1>
        <p className="tg-page-desc">
          所有任务的提交批阅 · 待批改 <span>{pendingCount}</span> · 已批改 {gradedCount}
        </p>
      </div>

      {/* ===== TABS ===== */}
      <div className="tg-tabs">
        {[
          { key: "pending", label: `待批改 (${pendingCount})` },
          { key: "all", label: `全部 (${submissions.length})` },
          { key: "graded", label: `已批改 (${gradedCount})` },
        ].map((f) => (
          <button
            key={f.key}
            type="button"
            className={`tg-tab${filterStatus === f.key ? " active" : ""}`}
            onClick={() => setFilterStatus(f.key as "all" | "pending" | "graded")}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* ===== SUBMISSIONS ===== */}
      {loading ? (
        <div className="td-loading">加载中...</div>
      ) : filteredSubmissions.length === 0 ? (
        <div className="td-loading">
          {filterStatus === "pending" ? "暂无待批改的提交" : "暂无提交"}
        </div>
      ) : (
        <div>
          {filteredSubmissions.map((sub) => {
            const isPending = sub.status === "submitted";
            return (
              <Link
                key={sub.id}
                href={`/teacher/task/${sub.taskId}/submissions`}
                className="tg-card"
              >
                <div className="tg-card-inner">
                  <div className={`tg-bar ${isPending ? "pending" : "done"}`} />
                  <div className="tg-body">
                    <div className="tg-title">{sub.taskTitle}</div>
                    <div className="tg-meta">{sub.taskSubject} · 满分 {sub.taskMaxScore}</div>
                    <div className="tg-student">
                      <div className="tg-student-avatar">
                        {(sub.studentName || sub.studentEmail || "?").charAt(0)}
                      </div>
                      <div>
                        <div className="tg-student-name">{sub.studentName}</div>
                        <div className="tg-student-email">{sub.studentEmail}</div>
                      </div>
                    </div>
                  </div>
                  <div className="tg-right">
                    <span className={`tg-badge ${isPending ? "pending" : "done"}`}>
                      {isPending ? "待批改" : "已批改"}
                    </span>
                    <span className="tg-time">
                      {new Date(sub.createdAt).toLocaleString("zh-CN")}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
