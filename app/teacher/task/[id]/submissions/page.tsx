"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import Notification from "@/app/components/Notification";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const THEME = {
  primary: "#116530",
  primarySoft15: "rgba(17, 101, 48, 0.08)",
  primarySoft30: "rgba(17, 101, 48, 0.25)",
};

const COLORS = {
  textStrong: "#0f172a",
  text: "#334155",
  textMuted: "#64748b",
  border: "#DCE8E0",
  borderLight: "#EDF3EF",
  panel: "#F8FAF9",
  card: "#ffffff",
  success: { bg: "#ecfdf5", border: "#a7f3d0", fg: "#047857" },
  warning: { bg: "#fef3c7", border: "#fcd34d", fg: "#b45309" },
  error: { bg: "#fee2e2", border: "#fca5a5", fg: "#991b1b" },
};

type PracticeAttempt = {
  questionId: string;
  questionType: string;
  questionText: string;
  correctAnswer: string;
  options: string | null;
  totalAttempts: number;
  isCorrect: boolean;
  lastAnswer: string;
  attempts: {
    attemptNumber: number;
    answer: string;
    isCorrect: boolean;
    timeSpent: number;
    createdAt: string;
  }[];
};

type AIGrading = {
  id: string;
  totalScore: number;
  breakdown: Array<{
    dimension: string;
    points: number;
    maxPoints: number;
    level: string;
    feedback: string;
    evidence: string[];
  }>;
  overallFeedback: string;
  strengths: string[];
  improvements: string[];
  status: string;
  adopted: boolean;
  createdAt: string;
  processingTime?: number;
  modelUsed?: string;
};

type Submission = {
  id: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  content: string;
  attachments: any[];
  practiceAttempts?: PracticeAttempt[];
  practiceTotalTime?: number | null;
  teacherFiles?: any[]; // 教师批改附件
  aiGradings?: AIGrading[]; // AI批改记录
  status: string;
  score: number | null;
  feedback: string | null;
  requireSubmission?: boolean;
  assignmentRequirement?: string | null;
  taskSnapshotCapturedAt?: string | null;
  parentFeedback: string | null; // 家长反馈
  needsResubmit: boolean;
  createdAt: string;
};

type Task = {
  id: string;
  title: string;
  subject: string;
  maxScore: number;
  type?: string;
  description?: string;
  content?: string | null;
  resources?: string | null;
  requireSubmission?: boolean;
  assignmentRequirement?: string | null;
  hasRubric?: boolean; // 是否已设置Rubric
};

// 全屏预览组件
type TaskResourceFile = {
  id?: string;
  name?: string;
  filename?: string;
  url?: string;
  path?: string;
  size?: number;
};

function parseTaskResources(raw: string | null | undefined): {
  links: string[];
  files: TaskResourceFile[];
} {
  if (!raw) return { links: [], files: [] };

  try {
    const parsed = JSON.parse(raw);

    if (Array.isArray(parsed)) {
      return {
        links: parsed.filter((x): x is string => typeof x === "string"),
        files: [],
      };
    }

    const links = Array.isArray(parsed?.links)
      ? parsed.links.filter((x: unknown): x is string => typeof x === "string")
      : [];

    const files = Array.isArray(parsed?.files)
      ? parsed.files.map((f: any) => ({
          id: typeof f?.id === "string" ? f.id : undefined,
          name: typeof f?.name === "string" ? f.name : undefined,
          filename: typeof f?.filename === "string" ? f.filename : undefined,
          url: typeof f?.url === "string" ? f.url : undefined,
          path: typeof f?.path === "string" ? f.path : undefined,
          size: typeof f?.size === "number" ? f.size : undefined,
        }))
      : [];

    return { links, files };
  } catch {
    const fallback = raw.trim();
    if (fallback) {
      return { links: [fallback], files: [] };
    }
    return { links: [], files: [] };
  }
}

function AttachmentPreview({ file, onClose }: { file: any; onClose: () => void }) {
  const isPdf = file.filename?.toLowerCase().endsWith(".pdf");
  const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(file.filename || "");

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10000,
        background: "rgba(15, 23, 42, 0.95)",
        backdropFilter: "blur(10px)",
        display: "flex",
        flexDirection: "column",
      }}
      onClick={onClose}
    >
      {/* 顶部工具栏 */}
      <div
        style={{
          padding: "16px 24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ color: "white", fontSize: 14, fontWeight: 900 }}>
          {file.filename}
        </div>
        <button
          onClick={onClose}
          style={{
            width: 36,
            height: 36,
            borderRadius: "50%",
            background: "white",
            border: "none",
            cursor: "pointer",
            fontSize: 20,
            fontWeight: 900,
            color: COLORS.textStrong,
          }}
        >
          ×
        </button>
      </div>

      {/* 预览内容 */}
      <div
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {isImage && (
          <img
            src={file.url}
            alt={file.filename}
            style={{
              maxWidth: "90%",
              maxHeight: "90%",
              objectFit: "contain",
              borderRadius: 12,
              boxShadow: "0 20px 60px rgba(0, 0, 0, 0.5)",
            }}
          />
        )}
        {isPdf && (
          <iframe
            src={file.url}
            style={{
              width: "90%",
              height: "90%",
              border: "none",
              borderRadius: 12,
              background: "white",
              boxShadow: "0 20px 60px rgba(0, 0, 0, 0.5)",
            }}
          />
        )}
        {!isImage && !isPdf && (
          <div style={{ textAlign: "center", color: "white" }}>
            
            <div style={{ fontSize: 16, fontWeight: 900, marginBottom: 8 }}>
              {file.filename}
            </div>
            <a
              href={file.url}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: "inline-block",
                padding: "10px 20px",
                borderRadius: 8,
                background: "white",
                color: COLORS.textStrong,
                textDecoration: "none",
                fontWeight: 900,
                fontSize: 14,
              }}
            >
              在新窗口中打开
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

export default function TaskGradingPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const taskId = params?.id;

  const [task, setTask] = useState<Task | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [selectedSubmissionId, setSelectedSubmissionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // 评分表单状态
  const [score, setScore] = useState("");
  const [feedback, setFeedback] = useState("");
  const [feedbackView, setFeedbackView] = useState<"edit" | "preview">("edit");
  const [needsResubmit, setNeedsResubmit] = useState(false);
  const [teacherFiles, setTeacherFiles] = useState<File[]>([]); // 教师附件

  const [filterStatus, setFilterStatus] = useState<"all" | "ungraded" | "graded" | "resubmit">("all");
  const [previewFile, setPreviewFile] = useState<any | null>(null);
  const [notification, setNotification] = useState<{ message: string; type: "success" | "error" | "warning" | "info" } | null>(null);

  // AI批改相关状态
  const [aiGrading, setAiGrading] = useState(false);
  const [showAiResult, setShowAiResult] = useState(false);
  const [batchGrading, setBatchGrading] = useState(false);

  // 确认对话框状态
  const [confirmDialog, setConfirmDialog] = useState<{
    show: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    confirmText?: string;
    confirmColor?: string;
  }>({
    show: false,
    title: "",
    message: "",
    onConfirm: () => {},
  });

  // 练习题统计数据
  const [practiceStats, setPracticeStats] = useState<any | null>(null);
  const [showPracticeStats, setShowPracticeStats] = useState(false);

  // 加载练习题统计
  const loadPracticeStats = useCallback(async () => {
    if (!taskId) return;

    try {
      const res = await fetch(`/api/teacher/tasks/${taskId}/practice-stats`, { cache: "no-store" });
      const data = await res.json();

      if (data.ok && data.hasPractice) {
        setPracticeStats(data);
      }
    } catch (error) {
      console.error("加载练习题统计失败:", error);
    }
  }, [taskId]);

  // 加载任务和提交列表
  const loadData = useCallback(async () => {
    if (!taskId) return;

    setLoading(true);
    try {
      const res = await fetch(`/api/teacher/tasks/${taskId}/submissions`, { cache: "no-store" });
      const data = await res.json();

      if (data.ok) {
        setTask(data.task);
        setSubmissions(data.submissions || []);

        // 自动选中第一个未批改的提交
        const firstUngraded = (data.submissions || []).find((s: Submission) => s.status === "submitted");
        if (firstUngraded) {
          setSelectedSubmissionId(firstUngraded.id);
        } else if (data.submissions && data.submissions.length > 0) {
          setSelectedSubmissionId(data.submissions[0].id);
        }
      }

      // 同时加载练习题统计
      await loadPracticeStats();
    } catch (error) {
      console.error("加载失败:", error);
    } finally {
      setLoading(false);
    }
  }, [taskId, loadPracticeStats]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // 当选中的提交改变时，更新表单
  useEffect(() => {
    const selected = submissions.find((s) => s.id === selectedSubmissionId);
    if (selected) {
      setScore(selected.score?.toString() || "");
      setFeedback(selected.feedback || "");
      setFeedbackView("edit");
      setNeedsResubmit(selected.needsResubmit || false);
      setTeacherFiles([]); // 切换提交时清空文件
    }
  }, [selectedSubmissionId, submissions]);

  // 保存评分
  const handleSaveGrade = async () => {
    if (!selectedSubmissionId) return;

    // Only validate score if task has maxScore > 0
    let scoreNum: number | null = null;
    if (task && task.maxScore > 0) {
      scoreNum = parseFloat(score);
      if (isNaN(scoreNum) || scoreNum < 0 || scoreNum > task.maxScore) {
        setNotification({ message: `分数必须在 0 到 ${task.maxScore} 之间`, type: "error" });
        return;
      }
    }

    setSaving(true);
    try {
      // 第一步：上传教师附件（如果有）
      const uploadedTeacherFiles: any[] = [];
      for (const file of teacherFiles) {
        const formData = new FormData();
        formData.append("file", file);

        const uploadRes = await fetch("/api/teacher/upload", {
          method: "POST",
          body: formData,
        });

        if (uploadRes.ok) {
          const uploadData = await uploadRes.json();
          if (uploadData.file) {
            uploadedTeacherFiles.push(uploadData.file);
          }
        }
      }

      // 第二步：保存评分
      const res = await fetch(`/api/teacher/submissions/${selectedSubmissionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          score: scoreNum, // Will be null for tasks with maxScore === 0
          feedback: feedback.trim() || null,
          needsResubmit,
          status: "graded",
          teacherFiles: uploadedTeacherFiles, // 教师附件
        }),
      });

      if (res.ok) {
        // 重新加载数据
        await loadData();
        
        // 清空教师附件
        setTeacherFiles([]);
        
        // 自动跳到下一个未批改的
        const currentIndex = submissions.findIndex((s) => s.id === selectedSubmissionId);
        const nextUngraded = submissions.slice(currentIndex + 1).find((s) => s.status === "submitted");
        if (nextUngraded) {
          setSelectedSubmissionId(nextUngraded.id);
        }
      } else {
        const text = await res.text();
        let errorMsg = "保存失败";
        try {
          const data = JSON.parse(text);
          errorMsg = data.error || "未知错误";
        } catch {
          errorMsg = text || "未知错误";
        }
        setNotification({ message: `保存失败：${errorMsg}`, type: "error" });
      }
    } catch (error) {
      console.error("保存失败:", error);
      setNotification({ message: "网络错误", type: "error" });
    } finally {
      setSaving(false);
    }
  };

  // 下一个提交（按时间顺序）
  const handleNextUngraded = () => {
    const currentIndex = submissions.findIndex((s) => s.id === selectedSubmissionId);

    // 如果已经是最后一个提交
    if (currentIndex === submissions.length - 1 || currentIndex === -1) {
      setNotification({ message: "已经是最新的提交了", type: "success" });
      return;
    }

    // 跳转到下一个提交
    const nextSubmission = submissions[currentIndex + 1];
    if (nextSubmission) {
      setSelectedSubmissionId(nextSubmission.id);
    }
  };

  // 文件选择
  const onPickTeacherFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const newFiles = Array.from(e.target.files);
    setTeacherFiles((prev) => [...prev, ...newFiles]);
  };

  // AI批改单个提交
  const handleAiGrade = async () => {
    if (!selectedSubmissionId) return;

    // 检查是否设置了Rubric
    if (!task?.hasRubric) {
      setNotification({
        message: "该任务尚未设置评分标准(Rubric),请先在任务管理页面设置Rubric",
        type: "warning",
      });
      return;
    }

    setConfirmDialog({
      show: true,
      title: "确认AI批改",
      message: "确定要使用AI批改此提交吗?这将调用AI API。",
      confirmText: "开始批改",
      confirmColor: THEME.primary,
      onConfirm: () => performAiGrade(),
    });
  };

  const performAiGrade = async () => {

    setAiGrading(true);
    try {
      const res = await fetch("/api/ai/grade-submission", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionId: selectedSubmissionId }),
      });

      const data = await res.json();

      if (data.ok) {
        setNotification({
          message: `AI批改完成! 总分: ${data.grading.totalScore}/${task?.maxScore || '?'}`,
          type: "success",
        });

        // 重新加载数据以获取AI批改记录
        await loadData();
        setShowAiResult(true);
      } else {
        setNotification({
          message: `AI批改失败: ${data.error}`,
          type: "error",
        });
      }
    } catch (error: any) {
      console.error("AI批改失败:", error);
      setNotification({
        message: `AI批改失败: ${error.message || "网络错误"}`,
        type: "error",
      });
    } finally {
      setAiGrading(false);
    }
  };

  // 采纳AI评分
  const handleAdoptAiGrading = (grading: AIGrading) => {
    setScore(grading.totalScore.toString());

    // 构建包含Rubric详细评分的反馈
    let detailedFeedback = `【总分: ${grading.totalScore}/${task?.maxScore || '?'}分】\n\n`;

    // 添加各维度评分
    if (grading.breakdown && grading.breakdown.length > 0) {
      detailedFeedback += "【各维度评分】\n";
      grading.breakdown.forEach((dim, idx) => {
        detailedFeedback += `${idx + 1}. ${dim.dimension}: ${dim.points}/${dim.maxPoints}分 (${dim.level})\n`;
        detailedFeedback += `   ${dim.feedback}\n`;
        if (dim.evidence && dim.evidence.length > 0) {
          detailedFeedback += `   依据:\n`;
          dim.evidence.forEach((ev) => {
            detailedFeedback += `   - ${ev}\n`;
          });
        }
        detailedFeedback += '\n';
      });
    }

    // 添加总体反馈
    detailedFeedback += "【总体评价】\n";
    detailedFeedback += grading.overallFeedback || "";

    // 添加优点和改进建议
    if (grading.strengths && grading.strengths.length > 0) {
      detailedFeedback += "\n\n【优点】\n";
      grading.strengths.forEach((s) => {
        detailedFeedback += `• ${s}\n`;
      });
    }

    if (grading.improvements && grading.improvements.length > 0) {
      detailedFeedback += "\n【改进建议】\n";
      grading.improvements.forEach((i) => {
        detailedFeedback += `• ${i}\n`;
      });
    }

    setFeedback(detailedFeedback);
    setShowAiResult(false);
    setNotification({
      message: "已采纳AI评分,请检查后保存",
      type: "info",
    });
  };

  // 批量AI批改
  const handleBatchAiGrade = async () => {
    // 检查是否设置了Rubric
    if (!task?.hasRubric) {
      setNotification({
        message: "该任务尚未设置评分标准(Rubric),请先在任务管理页面设置Rubric",
        type: "warning",
      });
      return;
    }

    const ungradedSubmissions = submissions.filter((s) => s.status === "submitted");

    if (ungradedSubmissions.length === 0) {
      setNotification({
        message: "没有未批改的提交",
        type: "info",
      });
      return;
    }

    setConfirmDialog({
      show: true,
      title: "确认批量AI批改",
      message: `确定要批量批改 ${ungradedSubmissions.length} 个未批改的提交吗?\n\n这将调用AI API进行批量批改，可能需要较长时间。`,
      confirmText: `批改 ${ungradedSubmissions.length} 个提交`,
      confirmColor: THEME.primary,
      onConfirm: () => performBatchGrade(ungradedSubmissions.map(s => s.id)),
    });
  };

  const performBatchGrade = async (submissionIds: string[]) => {
    setBatchGrading(true);
    let successCount = 0;
    let failCount = 0;

    try {
      setNotification({
        message: `开始批量批改 ${submissionIds.length} 个提交...`,
        type: "info",
      });

      const res = await fetch("/api/ai/grade-batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionIds }),
      });

      const data = await res.json();

      if (data.ok) {
        successCount = data.results.filter((r: any) => r.success).length;
        failCount = data.results.filter((r: any) => !r.success).length;

        setNotification({
          message: `批量批改完成！成功: ${successCount}，失败: ${failCount}`,
          type: successCount > 0 ? "success" : "warning",
        });

        // 重新加载数据
        await loadData();
      } else {
        setNotification({
          message: `批量批改失败: ${data.error}`,
          type: "error",
        });
      }
    } catch (error: any) {
      console.error("批量批改失败:", error);
      setNotification({
        message: `批量批改失败: ${error.message || "网络错误"}`,
        type: "error",
      });
    } finally {
      setBatchGrading(false);
    }
  };

  // 筛选提交
  const filteredSubmissions = submissions.filter((s) => {
    if (filterStatus === "all") return true;
    if (filterStatus === "ungraded") return s.status === "submitted";
    if (filterStatus === "graded") return s.status === "graded" && !s.needsResubmit;
    if (filterStatus === "resubmit") return s.needsResubmit;
    return true;
  });

  const selectedSubmission = submissions.find((s) => s.id === selectedSubmissionId);
  const selectedAssignmentRequirement = useMemo(() => {
    if (selectedSubmission?.assignmentRequirement && selectedSubmission.assignmentRequirement.trim()) {
      return selectedSubmission.assignmentRequirement;
    }
    if (task?.assignmentRequirement && task.assignmentRequirement.trim()) {
      return task.assignmentRequirement;
    }
    return null;
  }, [selectedSubmission?.assignmentRequirement, task?.assignmentRequirement]);
  const taskResources = useMemo(() => parseTaskResources(task?.resources), [task?.resources]);

  if (loading) {
    return (
      <div style={{ padding: 40, textAlign: "center", color: COLORS.textMuted }}>
        加载中...
      </div>
    );
  }

  return (
    <div className="gd-wrapper">
      {/* 顶部导航 */}
      <Link href="/teacher/task" className="gd-back-link">
        <svg viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6" /></svg>
        返回任务列表
      </Link>

      {/* 任务信息 */}
      {task && (
        <div className="gd-task-info">
          <div className="gd-task-title">{task.title}</div>
          <div className="gd-task-meta">
            {task.subject} · {task.type && `${task.type} · `}满分 {task.maxScore}
          </div>
          {task.description && (
            <div
              style={{
                marginTop: 12,
                padding: 12,
                background: COLORS.panel,
                borderRadius: 10,
                border: `1px solid ${COLORS.border}`,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 950, color: COLORS.textStrong, marginBottom: 6 }}>
                任务描述：
              </div>
              <div className="markdown-content" style={{ fontSize: 13, fontWeight: 700, color: COLORS.text, lineHeight: 1.7 }}>
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {task.description}
                </ReactMarkdown>
              </div>
            </div>
          )}
          {task.content && (
            <div
              style={{
                marginTop: 12,
                padding: 12,
                background: "#ffffff",
                borderRadius: 10,
                border: `1px solid ${COLORS.border}`,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 950, color: COLORS.textStrong, marginBottom: 6 }}>
                任务内容：
              </div>
              <div className="markdown-content" style={{ fontSize: 13, fontWeight: 700, color: COLORS.text, lineHeight: 1.7 }}>
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {task.content}
                </ReactMarkdown>
              </div>
            </div>
          )}
          {(taskResources.links.length > 0 || taskResources.files.length > 0) && (
            <div
              style={{
                marginTop: 12,
                padding: 12,
                background: "#ffffff",
                borderRadius: 10,
                border: `1px solid ${COLORS.border}`,
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 950, color: COLORS.textStrong, marginBottom: 10 }}>
                任务资源：
              </div>
              {taskResources.links.length > 0 && (
                <div style={{ marginBottom: taskResources.files.length > 0 ? 10 : 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 900, color: COLORS.textMuted, marginBottom: 6 }}>
                    链接
                  </div>
                  <div style={{ display: "grid", gap: 6 }}>
                    {taskResources.links.map((link, idx) => (
                      <a
                        key={`${link}-${idx}`}
                        href={link}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          color: THEME.primary,
                          fontSize: 13,
                          fontWeight: 800,
                          textDecoration: "none",
                          wordBreak: "break-all",
                        }}
                      >
                        {link}
                      </a>
                    ))}
                  </div>
                </div>
              )}
              {taskResources.files.length > 0 && (
                <div>
                  <div style={{ fontSize: 12, fontWeight: 900, color: COLORS.textMuted, marginBottom: 6 }}>
                    附件
                  </div>
                  <div style={{ display: "grid", gap: 6 }}>
                    {taskResources.files.map((file, idx) => {
                      const href = file.url || file.path || "";
                      const label = file.name || file.filename || `附件 ${idx + 1}`;

                      if (!href) {
                        return (
                          <div key={`task-file-${idx}`} style={{ fontSize: 13, fontWeight: 700, color: COLORS.text }}>
                            {label}
                          </div>
                        );
                      }

                      return (
                        <a
                          key={`${href}-${idx}`}
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            color: THEME.primary,
                            fontSize: 13,
                            fontWeight: 800,
                            textDecoration: "none",
                          }}
                        >
                          {label}
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
          <div style={{ marginTop: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: 13, fontWeight: 900, color: THEME.primary }}>
              已批改 {submissions.filter((s) => s.status === "graded").length} / {submissions.length}
            </div>
            {/* 批量AI批改按钮 */}
            {task.maxScore > 0 && task.hasRubric && (
              <button
                onClick={handleBatchAiGrade}
                disabled={batchGrading || submissions.filter((s) => s.status === "submitted").length === 0}
                style={{
                  padding: "10px 18px",
                  background: batchGrading ? COLORS.panel : THEME.primary,
                  color: "white",
                  border: "none",
                  borderRadius: 10,
                  fontWeight: 900,
                  fontSize: 13,
                  cursor: batchGrading || submissions.filter((s) => s.status === "submitted").length === 0 ? "not-allowed" : "pointer",
                  boxShadow: batchGrading ? "none" : `0 4px 12px ${THEME.primary}40`,
                  opacity: batchGrading || submissions.filter((s) => s.status === "submitted").length === 0 ? 0.5 : 1,
                }}
              >
                {batchGrading ? "批量批改中..." : "🤖 批量AI批改"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* 练习题统计 */}
      {practiceStats && practiceStats.hasPractice && (
        <div className="gd-task-info">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 16,
            }}
          >
            <div style={{ fontSize: 18, fontWeight: 950, color: COLORS.textStrong }}>
              📊 练习题统计
            </div>
            <button
              onClick={() => setShowPracticeStats(!showPracticeStats)}
              style={{
                padding: "8px 16px",
                background: THEME.primarySoft15,
                color: THEME.primary,
                border: `1px solid ${THEME.primarySoft30}`,
                borderRadius: 8,
                fontWeight: 900,
                cursor: "pointer",
                fontSize: 13,
              }}
            >
              {showPracticeStats ? "收起" : "展开详情"}
            </button>
          </div>

          {/* 整体统计 */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: showPracticeStats ? 16 : 0 }}>
            <div style={{ padding: 12, background: COLORS.panel, borderRadius: 10, textAlign: "center" }}>
              <div style={{ fontSize: 24, fontWeight: 950, color: THEME.primary }}>
                {practiceStats.overallStats.totalStudents}
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, color: COLORS.textMuted }}>参与人数</div>
            </div>
            <div style={{ padding: 12, background: COLORS.panel, borderRadius: 10, textAlign: "center" }}>
              <div style={{ fontSize: 24, fontWeight: 950, color: THEME.primary }}>
                {practiceStats.overallStats.completedStudents}
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, color: COLORS.textMuted }}>完成人数</div>
            </div>
            <div style={{ padding: 12, background: COLORS.panel, borderRadius: 10, textAlign: "center" }}>
              <div style={{ fontSize: 24, fontWeight: 950, color: THEME.primary }}>
                {practiceStats.overallStats.averageAccuracy}%
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, color: COLORS.textMuted }}>平均正确率</div>
            </div>
            <div style={{ padding: 12, background: COLORS.panel, borderRadius: 10, textAlign: "center" }}>
              <div style={{ fontSize: 24, fontWeight: 950, color: THEME.primary }}>
                {Math.floor(practiceStats.overallStats.averageTime / 60)}分
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, color: COLORS.textMuted }}>平均用时</div>
            </div>
          </div>

          {/* 详细统计 */}
          {showPracticeStats && (
            <div style={{ marginTop: 16, paddingTop: 16, borderTop: `1px solid ${COLORS.border}` }}>
              <div style={{ fontSize: 15, fontWeight: 950, color: COLORS.textStrong, marginBottom: 12 }}>
                题目详情
              </div>
              <div style={{ display: "grid", gap: 12 }}>
                {practiceStats.questionStats.map((q: any, idx: number) => (
                  <div
                    key={q.questionId}
                    style={{
                      padding: 14,
                      background: COLORS.panel,
                      borderRadius: 10,
                      border: `1px solid ${COLORS.border}`,
                    }}
                  >
                    <div style={{ fontSize: 14, fontWeight: 900, color: COLORS.text, marginBottom: 8 }}>
                      {idx + 1}. {q.question}
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
                      <div>
                        <span style={{ fontSize: 12, fontWeight: 700, color: COLORS.textMuted }}>正确率: </span>
                        <span style={{ fontSize: 13, fontWeight: 950, color: q.accuracy >= 70 ? COLORS.success.fg : q.accuracy >= 40 ? COLORS.warning.fg : COLORS.error.fg }}>
                          {q.accuracy}%
                        </span>
                      </div>
                      <div>
                        <span style={{ fontSize: 12, fontWeight: 700, color: COLORS.textMuted }}>答题人数: </span>
                        <span style={{ fontSize: 13, fontWeight: 950, color: COLORS.text }}>
                          {q.totalAttempts}
                        </span>
                      </div>
                      <div>
                        <span style={{ fontSize: 12, fontWeight: 700, color: COLORS.textMuted }}>平均尝试: </span>
                        <span style={{ fontSize: 13, fontWeight: 950, color: COLORS.text }}>
                          {q.avgAttemptCount} 次
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 主要内容区域 */}
      <div className="gd-split">
        {/* 左侧：提交列表 */}
        <div className="gd-student-panel">
          {/* 筛选按钮 */}
          <div className="gd-student-panel-header">
            <div className="gd-student-tabs">
              {[
                { key: "all", label: "全部" },
                { key: "ungraded", label: "未批改" },
                { key: "graded", label: "已批改" },
                { key: "resubmit", label: "需重交" },
              ].map((f) => (
                <button
                  key={f.key}
                  className={`gd-student-tab${filterStatus === f.key ? " active" : ""}`}
                  onClick={() => setFilterStatus(f.key as any)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* 提交卡片列表 */}
          <div className="gd-student-list">
            {filteredSubmissions.map((sub) => (
              <div
                key={sub.id}
                className={`gd-student-item${selectedSubmissionId === sub.id ? " active" : ""}`}
                onClick={() => setSelectedSubmissionId(sub.id)}
              >
                <div className="gd-student-avatar">
                  {(sub.studentName || "?").charAt(0)}
                </div>
                <div className="gd-student-info">
                  <div className="gd-student-name">{sub.studentName}</div>
                  <div className="gd-student-time">
                    {new Date(sub.createdAt).toLocaleString("zh-CN")}
                  </div>
                </div>
                {sub.status === "submitted" && (
                  <span className="gd-student-badge pending">待批改</span>
                )}
                {sub.status === "graded" && !sub.needsResubmit && (
                  <span className="gd-student-badge done">已批改</span>
                )}
                {sub.needsResubmit && (
                  <span className="gd-student-badge resubmit">需重交</span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* 右侧：批改区域 */}
        <div>
          {selectedSubmission ? (
            <div className="gd-grading-panel">
              {/* 学生信息 */}
              <div className="gd-section" style={{ paddingBottom: 20, borderBottom: `1px solid ${COLORS.borderLight}` }}>
                <div className="gd-sub-row">
                  <div>
                    <div className="gd-sub-name">{selectedSubmission.studentName}</div>
                    <div className="gd-sub-time">
                      提交时间：{new Date(selectedSubmission.createdAt).toLocaleString("zh-CN")}
                    </div>
                  </div>
                </div>
              </div>

              {selectedAssignmentRequirement && (
                <div className="gd-section">
                  <div className="gd-label">作业要求</div>
                  <div className="gd-content-block">
                    <div className="markdown-content">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {selectedAssignmentRequirement}
                      </ReactMarkdown>
                    </div>
                  </div>
                </div>
              )}

              {/* 提交内容 */}
              <div className="gd-section">
                <div className="gd-label">提交内容</div>
                <div className="gd-content-block">
                  {selectedSubmission.content || "（无文字内容）"}
                </div>
              </div>

              {/* 学生附件 */}
              {selectedSubmission.attachments && selectedSubmission.attachments.length > 0 && (
                <div className="gd-section">
                  <div className="gd-label">附件</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                    {selectedSubmission.attachments.map((file: any, idx: number) => {
                      const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(file.filename || "");
                      const isPdf = file.filename?.toLowerCase().endsWith(".pdf");
                      return (
                        <div
                          key={idx}
                          className="gd-attachment-card"
                          onClick={() => setPreviewFile(file)}
                        >
                          <div className="gd-attach-icon">
                            {isImage ? "IMG" : isPdf ? "PDF" : "FILE"}
                          </div>
                          <div>
                            <div className="gd-attach-name">{file.filename}</div>
                            <div className="gd-attach-hint">点击预览</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 练习题答题情况 */}
              {selectedSubmission.practiceAttempts && selectedSubmission.practiceAttempts.length > 0 && (
                <div className="gd-section">
                  <div className="gd-label">练习题答题情况</div>

                  {/* 练习题统计卡片 */}
                  {(() => {
                    const totalQuestions = selectedSubmission.practiceAttempts!.length;
                    const correctCount = selectedSubmission.practiceAttempts!.filter(p => p.isCorrect).length;
                    const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
                    const totalTime = selectedSubmission.practiceTotalTime || 0;
                    const avgTimePerQuestion = totalQuestions > 0 ? Math.round(totalTime / totalQuestions) : 0;

                    return (
                      <div style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                        gap: 12,
                        marginBottom: 16
                      }}>
                        {/* 正确率 */}
                        <div style={{
                          padding: 14,
                          background: accuracy >= 70 ? COLORS.success.bg : accuracy >= 40 ? COLORS.warning.bg : COLORS.error.bg,
                          border: `2px solid ${accuracy >= 70 ? COLORS.success.border : accuracy >= 40 ? COLORS.warning.border : COLORS.error.border}`,
                          borderRadius: 10,
                          textAlign: "center",
                        }}>
                          <div style={{ fontSize: 24, fontWeight: 950, color: accuracy >= 70 ? COLORS.success.fg : accuracy >= 40 ? COLORS.warning.fg : COLORS.error.fg }}>
                            {accuracy}%
                          </div>
                          <div style={{ fontSize: 11, fontWeight: 700, color: COLORS.textMuted, marginTop: 4 }}>
                            正确率
                          </div>
                        </div>

                        {/* 答对题数 */}
                        <div style={{
                          padding: 14,
                          background: COLORS.panel,
                          border: `2px solid ${COLORS.border}`,
                          borderRadius: 10,
                          textAlign: "center",
                        }}>
                          <div style={{ fontSize: 24, fontWeight: 950, color: COLORS.success.fg }}>
                            {correctCount}/{totalQuestions}
                          </div>
                          <div style={{ fontSize: 11, fontWeight: 700, color: COLORS.textMuted, marginTop: 4 }}>
                            答对题数
                          </div>
                        </div>

                        {/* 总用时 */}
                        <div style={{
                          padding: 14,
                          background: COLORS.panel,
                          border: `2px solid ${COLORS.border}`,
                          borderRadius: 10,
                          textAlign: "center",
                        }}>
                          <div style={{ fontSize: 24, fontWeight: 950, color: THEME.primary }}>
                            {Math.floor(totalTime / 60)}:{String(totalTime % 60).padStart(2, '0')}
                          </div>
                          <div style={{ fontSize: 11, fontWeight: 700, color: COLORS.textMuted, marginTop: 4 }}>
                            总用时
                          </div>
                        </div>

                        {/* 平均用时 */}
                        <div style={{
                          padding: 14,
                          background: COLORS.panel,
                          border: `2px solid ${COLORS.border}`,
                          borderRadius: 10,
                          textAlign: "center",
                        }}>
                          <div style={{ fontSize: 24, fontWeight: 950, color: THEME.primary }}>
                            {avgTimePerQuestion}s
                          </div>
                          <div style={{ fontSize: 11, fontWeight: 700, color: COLORS.textMuted, marginTop: 4 }}>
                            平均每题
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* 题目详情 */}
                  <div style={{ display: "grid", gap: 12 }}>
                    {selectedSubmission.practiceAttempts.map((practice: PracticeAttempt, idx: number) => {
                      // 解析选项
                      let optionsArray: any[] = [];
                      if (practice.options) {
                        try {
                          optionsArray = JSON.parse(practice.options);
                        } catch (e) {
                          optionsArray = [];
                        }
                      }

                      return (
                        <div
                          key={practice.questionId}
                          style={{
                            padding: 16,
                            background: practice.isCorrect ? COLORS.success.bg : COLORS.error.bg,
                            borderRadius: 12,
                            border: `2px solid ${practice.isCorrect ? COLORS.success.border : COLORS.error.border}`,
                          }}
                        >
                          <div style={{ fontSize: 13, fontWeight: 900, color: COLORS.textStrong, marginBottom: 8 }}>
                            {idx + 1}. {practice.questionText}
                          </div>

                          {/* 选择题显示选项 */}
                          {practice.questionType === "choice" && optionsArray.length > 0 && (
                            <div style={{ marginBottom: 8, paddingLeft: 12 }}>
                              {optionsArray.map((opt: any, optIdx: number) => (
                                <div
                                  key={optIdx}
                                  style={{
                                    fontSize: 12,
                                    fontWeight: 700,
                                    color: opt.isCorrect ? COLORS.success.fg : COLORS.text,
                                    marginBottom: 4,
                                  }}
                                >
                                  {opt.label}. {opt.text}
                                  {opt.isCorrect && " ✓"}
                                </div>
                              ))}
                            </div>
                          )}

                          <div style={{ fontSize: 12, fontWeight: 700, color: COLORS.text, marginBottom: 4 }}>
                            学生答案：<span style={{ fontWeight: 900, color: practice.isCorrect ? COLORS.success.fg : COLORS.error.fg }}>
                              {practice.lastAnswer}
                            </span>
                          </div>

                          {!practice.isCorrect && practice.questionType !== "essay" && (
                            <div style={{ fontSize: 12, fontWeight: 700, color: COLORS.text, marginBottom: 4 }}>
                              正确答案：<span style={{ fontWeight: 900, color: COLORS.success.fg }}>
                                {practice.correctAnswer}
                              </span>
                            </div>
                          )}

                          <div style={{ fontSize: 11, fontWeight: 700, color: COLORS.textMuted, marginTop: 8, display: "flex", gap: 16 }}>
                            <span>
                              {practice.isCorrect ? "✓ 答对了" : `✗ 答错了（尝试 ${practice.totalAttempts} 次）`}
                            </span>
                            <span>
                              用时 {practice.attempts.reduce((sum, a) => sum + a.timeSpent, 0)} 秒
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* AI批改结果 */}
              {selectedSubmission.aiGradings && selectedSubmission.aiGradings.length > 0 && (
                <div className="gd-section">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                    <div className="gd-label" style={{ marginBottom: 0 }}>AI批改结果</div>
                    <button
                      className="gd-comment-action"
                      onClick={() => setShowAiResult(!showAiResult)}
                    >
                      {showAiResult ? "收起" : "展开详情"}
                    </button>
                  </div>

                  {(() => {
                    const latestGrading = selectedSubmission.aiGradings![0];
                    return (
                      <div
                        style={{
                          padding: 16,
                          background: "linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)",
                          border: `2px solid ${COLORS.success.border}`,
                          borderRadius: 12,
                        }}
                      >
                        {/* AI评分概览 */}
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            marginBottom: showAiResult ? 16 : 0,
                          }}
                        >
                          <div>
                            <div style={{ fontSize: 24, fontWeight: 950, color: THEME.primary }}>
                              {latestGrading.totalScore} / {task?.maxScore}
                            </div>
                            <div style={{ fontSize: 12, fontWeight: 700, color: COLORS.textMuted }}>
                              AI评分 · {new Date(latestGrading.createdAt).toLocaleString("zh-CN")}
                            </div>
                          </div>
                          <button
                            className="gd-save-btn"
                            style={{ flex: "none", padding: "10px 18px", fontSize: 13 }}
                            onClick={() => handleAdoptAiGrading(latestGrading)}
                          >
                            采纳此评分
                          </button>
                        </div>

                        {/* 详细批改结果 */}
                        {showAiResult && (
                          <div style={{ paddingTop: 16, borderTop: `1px solid ${COLORS.success.border}` }}>
                            {/* 各维度得分 */}
                            <div style={{ marginBottom: 16 }}>
                              <div
                                style={{
                                  fontSize: 13,
                                  fontWeight: 950,
                                  color: COLORS.textStrong,
                                  marginBottom: 12,
                                }}
                              >
                                各维度得分:
                              </div>
                              <div style={{ display: "grid", gap: 12 }}>
                                {latestGrading.breakdown.map((dim, idx) => (
                                  <div
                                    key={idx}
                                    style={{
                                      padding: 14,
                                      background: "white",
                                      borderRadius: 10,
                                      border: `1px solid ${COLORS.border}`,
                                    }}
                                  >
                                    <div
                                      style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                        marginBottom: 8,
                                      }}
                                    >
                                      <div style={{ fontSize: 14, fontWeight: 950, color: COLORS.textStrong }}>
                                        {dim.dimension}
                                      </div>
                                      <div
                                        style={{
                                          fontSize: 16,
                                          fontWeight: 950,
                                          color: THEME.primary,
                                        }}
                                      >
                                        {dim.points} / {dim.maxPoints}
                                      </div>
                                    </div>
                                    <div
                                      style={{
                                        fontSize: 12,
                                        fontWeight: 700,
                                        color: COLORS.text,
                                        marginBottom: 6,
                                      }}
                                    >
                                      等级: <span style={{ fontWeight: 900 }}>{dim.level}</span>
                                    </div>
                                    <div
                                      style={{
                                        fontSize: 12,
                                        fontWeight: 700,
                                        color: COLORS.text,
                                        marginBottom: 8,
                                      }}
                                    >
                                      {dim.feedback}
                                    </div>

                                    {/* Evidence - 证据 */}
                                    {dim.evidence && dim.evidence.length > 0 && (
                                      <div
                                        style={{
                                          marginTop: 8,
                                          paddingTop: 8,
                                          borderTop: `1px solid ${COLORS.border}`,
                                        }}
                                      >
                                        <div
                                          style={{
                                            fontSize: 11,
                                            fontWeight: 950,
                                            color: COLORS.textMuted,
                                            marginBottom: 6,
                                          }}
                                        >
                                          证据摘录:
                                        </div>
                                        <div style={{ display: "grid", gap: 4 }}>
                                          {dim.evidence.map((ev, evIdx) => (
                                            <div
                                              key={evIdx}
                                              style={{
                                                fontSize: 11,
                                                fontWeight: 700,
                                                color: COLORS.textMuted,
                                                paddingLeft: 12,
                                                borderLeft: `2px solid ${COLORS.border}`,
                                              }}
                                            >
                                              • {ev}
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* 整体反馈 */}
                            <div style={{ marginBottom: 12 }}>
                              <div
                                style={{
                                  fontSize: 13,
                                  fontWeight: 950,
                                  color: COLORS.textStrong,
                                  marginBottom: 8,
                                }}
                              >
                                整体评语:
                              </div>
                              <div
                                style={{
                                  padding: 12,
                                  background: "white",
                                  borderRadius: 10,
                                  border: `1px solid ${COLORS.border}`,
                                  fontSize: 12,
                                  fontWeight: 700,
                                  color: COLORS.text,
                                  lineHeight: 1.6,
                                }}
                              >
                                {latestGrading.overallFeedback}
                              </div>
                            </div>

                            {/* 优点 & 改进建议 */}
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                              {/* 优点 */}
                              {latestGrading.strengths && latestGrading.strengths.length > 0 && (
                                <div>
                                  <div
                                    style={{
                                      fontSize: 13,
                                      fontWeight: 950,
                                      color: COLORS.success.fg,
                                      marginBottom: 8,
                                    }}
                                  >
                                    ✓ 优点:
                                  </div>
                                  <div
                                    style={{
                                      padding: 12,
                                      background: "white",
                                      borderRadius: 10,
                                      border: `1px solid ${COLORS.success.border}`,
                                    }}
                                  >
                                    {latestGrading.strengths.map((s, idx) => (
                                      <div
                                        key={idx}
                                        style={{
                                          fontSize: 12,
                                          fontWeight: 700,
                                          color: COLORS.text,
                                          marginBottom: 4,
                                        }}
                                      >
                                        • {s}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* 改进建议 */}
                              {latestGrading.improvements && latestGrading.improvements.length > 0 && (
                                <div>
                                  <div
                                    style={{
                                      fontSize: 13,
                                      fontWeight: 950,
                                      color: COLORS.warning.fg,
                                      marginBottom: 8,
                                    }}
                                  >
                                    ⚠ 改进建议:
                                  </div>
                                  <div
                                    style={{
                                      padding: 12,
                                      background: "white",
                                      borderRadius: 10,
                                      border: `1px solid ${COLORS.warning.border}`,
                                    }}
                                  >
                                    {latestGrading.improvements.map((i, idx) => (
                                      <div
                                        key={idx}
                                        style={{
                                          fontSize: 12,
                                          fontWeight: 700,
                                          color: COLORS.text,
                                          marginBottom: 4,
                                        }}
                                      >
                                        • {i}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* 评分区域 */}
              <div className="gd-section" style={{ marginTop: 32, paddingTop: 24, borderTop: `1px solid ${COLORS.borderLight}` }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                  <div className="gd-label" style={{ marginBottom: 0 }}>评分</div>

                  {/* AI批改按钮 */}
                  {task && task.maxScore > 0 && (
                    <button
                      className="gd-ai-btn"
                      onClick={handleAiGrade}
                      disabled={aiGrading}
                      style={aiGrading ? { background: "#f59e0b", color: "white", borderColor: "#f59e0b", animation: "pulse 1.5s infinite" } : undefined}
                    >
                      {aiGrading ? "AI批改中..." : "AI批改"}
                    </button>
                  )}
                </div>

                {/* 分数输入 */}
                {task && task.maxScore > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <div className="gd-label">分数（满分 {task.maxScore}）</div>
                    <div className="gd-score-row">
                      <input
                        className="gd-score-input"
                        type="number"
                        value={score}
                        onChange={(e) => setScore(e.target.value)}
                        min={0}
                        max={task.maxScore}
                      />
                      <span className="gd-score-total">/ {task.maxScore}</span>
                    </div>
                  </div>
                )}

                {/* 评语输入 */}
                <div style={{ marginBottom: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <div className="gd-label" style={{ marginBottom: 0 }}>评语（学生可见，支持 Markdown）</div>
                    <div className="gd-comment-actions" style={{ marginTop: 0 }}>
                      <button
                        className={`gd-comment-action${feedbackView === "edit" ? " active" : ""}`}
                        onClick={() => setFeedbackView("edit")}
                      >
                        编辑
                      </button>
                      <button
                        className={`gd-comment-action${feedbackView === "preview" ? " active" : ""}`}
                        onClick={() => setFeedbackView("preview")}
                      >
                        预览
                      </button>
                    </div>
                  </div>
                  {feedbackView === "edit" ? (
                    <textarea
                      className="gd-comment-textarea"
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      rows={4}
                      placeholder="写下给学生的评语..."
                    />
                  ) : (
                    <div className="gd-content-block" style={{ minHeight: 100 }}>
                      <div className="markdown-content">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {feedback.trim() || "（暂无评语内容）"}
                        </ReactMarkdown>
                      </div>
                    </div>
                  )}
                </div>

                {/* 教师附件上传 */}
                <div style={{ marginBottom: 16 }}>
                  <div className="gd-label">批改附件（可选）</div>

                  {teacherFiles.length > 0 && (
                    <div style={{ marginBottom: 12, display: "grid", gap: 8 }}>
                      {teacherFiles.map((f, idx) => (
                        <div key={idx} className="gd-attachment-card" style={{ justifyContent: "space-between", width: "100%", display: "flex" }}>
                          <div style={{ minWidth: 0 }}>
                            <div className="gd-attach-name">{f.name}</div>
                            <div className="gd-attach-hint">{(f.size / 1024).toFixed(1)} KB</div>
                          </div>
                          <button
                            className="gd-comment-action"
                            onClick={() => setTeacherFiles((prev) => prev.filter((_, i) => i !== idx))}
                          >
                            移除
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <label className="gd-next-btn" style={{ cursor: "pointer" }}>
                    上传批改附件
                    <input
                      type="file"
                      multiple
                      accept="image/*,.pdf,.doc,.docx"
                      onChange={onPickTeacherFiles}
                      style={{ display: "none" }}
                    />
                  </label>
                  <div className="gd-attach-hint" style={{ marginTop: 6 }}>
                    可上传批改后的作业、批注等文件
                  </div>
                </div>

                {/* 需要重交 */}
                <div className="gd-checkbox-row" style={{ marginBottom: 24 }}>
                  <input
                    type="checkbox"
                    id="needsResubmit"
                    checked={needsResubmit}
                    onChange={(e) => setNeedsResubmit(e.target.checked)}
                  />
                  <label htmlFor="needsResubmit" style={{ color: COLORS.error.fg }}>标记为需要重交</label>
                </div>

                {/* 操作按钮 */}
                <div className="gd-actions">
                  <button
                    className="gd-save-btn"
                    onClick={handleSaveGrade}
                    disabled={saving}
                  >
                    {saving ? "保存中..." : "保存评分"}
                  </button>
                  <button
                    className="gd-next-btn"
                    onClick={handleNextUngraded}
                  >
                    下一个
                    <svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="gd-grading-panel" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 400 }}>
              <div style={{ textAlign: "center" }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: "var(--text-muted)" }}>
                  请从左侧选择一个提交进行批改
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 全屏预览 */}
      {previewFile && <AttachmentPreview file={previewFile} onClose={() => setPreviewFile(null)} />}

      {/* 确认对话框 */}
      {confirmDialog.show && (
        <div className="gd-modal-overlay" onClick={() => setConfirmDialog({ ...confirmDialog, show: false })}>
          <div className="gd-modal" onClick={(e) => e.stopPropagation()}>
            <div className="gd-modal-bar" style={{ background: confirmDialog.confirmColor || THEME.primary }} />
            <div className="gd-modal-body">
              <div className="gd-modal-title">{confirmDialog.title}</div>
              <div className="gd-modal-msg">{confirmDialog.message}</div>
            </div>
            <div className="gd-modal-actions">
              <button
                className="gd-next-btn"
                onClick={() => setConfirmDialog({ ...confirmDialog, show: false })}
              >
                取消
              </button>
              <button
                className="gd-save-btn"
                style={{ flex: "none", padding: "12px 28px", background: confirmDialog.confirmColor || undefined }}
                onClick={() => {
                  confirmDialog.onConfirm();
                  setConfirmDialog({ ...confirmDialog, show: false });
                }}
              >
                {confirmDialog.confirmText || "确认"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 通知 */}
      {notification && (
        <Notification
          message={notification.message}
          type={notification.type}
          onClose={() => setNotification(null)}
        />
      )}
    </div>
  );
}
