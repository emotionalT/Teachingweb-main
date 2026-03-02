"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ROLE_COLORS, COMMON_COLORS } from "@/lib/colors";
import { SUBJECTS } from "@/lib/subjects";
import Link from "next/link";
import RubricManager from "@/app/teacher/components/RubricManager";
type Me =
  | { ok: true; user: { id: string; email: string; role: string } }
  | { ok: false; error?: string };


type TaskStatus = "DRAFT" | "PUBLISHED";

type Task = {
  id: string;
  title: string;
  subject: string;
  type: string;
  dueDate: string | null;
  description: string | null;
  content: string | null;
  resources: string | null;
  requireSubmission: boolean;
  assignmentRequirement: string | null;
  maxScore: number;  // 新增
  archived: boolean;
  status: TaskStatus;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdById: string | null;
};

type Student = { id: string; email: string; name: string | null };

type Assignment = {
  id: string;
  taskId: string;
  studentId: string;
  dueDateOverride: string | null;
  assignedAt: string;
  student: Student;
};

type Submission = {
  id: string;
  taskId: string;
  studentId: string;
  content: string | null;
  status: "submitted" | "graded";
  score: number | null;
  feedback: string | null;
  createdAt: string;
  updatedAt: string;
  student: Student;
};

type UploadedFile = {
  name: string;
  size?: number;
  type?: string;
  url?: string;
  path?: string;
  id?: string;
};

function inputValueToISO(v: string) {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

async function readResponseDebug(res: Response) {
  const text = await res.text().catch(() => "");
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { text, json };
}

function fmtDateTime(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString();
}

function safeJsonStringify(v: any) {
  try {
    return JSON.stringify(v);
  } catch {
    return "";
  }
}

function normalizeUrl(raw: string) {
  const s = raw.trim();
  if (!s) return "";
  // 允许用户直接输入 example.com / www.xxx.com
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[\w-]+(\.[\w-]+)+/i.test(s)) return `https://${s}`;
  return s;
}

function parseResourcesPayload(resources: string | null | undefined): {
  links: string[];
  files: UploadedFile[];
} {
  if (!resources) return { links: [], files: [] };

  try {
    const parsed = JSON.parse(resources);
    const links = Array.isArray(parsed?.links)
      ? parsed.links
          .filter((x: unknown): x is string => typeof x === "string")
          .map((x: string) => normalizeUrl(x))
          .filter(Boolean)
      : [];

    const files = Array.isArray(parsed?.files)
      ? parsed.files
          .map((f: any): UploadedFile | null => {
            if (!f) return null;
            if (typeof f === "string") {
              return { name: f.split("/").pop() || "file", url: f };
            }

            const url = typeof f.url === "string" ? f.url : undefined;
            const path = typeof f.path === "string" ? f.path : undefined;
            const name =
              typeof f.name === "string" && f.name.trim()
                ? f.name
                : typeof f.filename === "string" && f.filename.trim()
                  ? f.filename
                  : (url || path)?.split("/").pop() || "file";

            return {
              id: typeof f.id === "string" ? f.id : undefined,
              name,
              size: typeof f.size === "number" ? f.size : undefined,
              type: typeof f.type === "string" ? f.type : undefined,
              url,
              path,
            };
          })
          .filter((f: UploadedFile | null): f is UploadedFile => !!f)
      : [];

    return { links, files };
  } catch {
    const fallback = normalizeUrl(resources);
    return fallback ? { links: [fallback], files: [] } : { links: [], files: [] };
  }
}

export default function TaskTeacherClient() {
  const SUBJECT_OPTIONS = SUBJECTS;

  const TYPE_OPTIONS = useMemo(
    () => ["课程", "作业", "练习", "测验", "考试", "阅读", "讨论", "交流", "拓展", "实验"],
    []
  );

  const [me, setMe] = useState<Me | null>(null);
  const [loadingMe, setLoadingMe] = useState(true);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(true);

  const [showArchived, setShowArchived] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | TaskStatus>("all");
  const [scoreFilter, setScoreFilter] = useState<"all" | "withScore" | "noScore">("all");
  const [showCustomTaskForm, setShowCustomTaskForm] = useState(false);

const [form, setForm] = useState({
  title: "",
  subject: "数学",
  type: "练习",
  dueDateInput: "",
  maxScore: "100",  // 新增
  noScore: false,   // 是否无总分
  description: "",
  content: "",
  requireSubmission: false,
  assignmentRequirement: "",
});

  // 资源：链接 + 附件（不让老师碰 JSON / 代码）
  const [linkInput, setLinkInput] = useState("");
  const [links, setLinks] = useState<string[]>([]);
  const [files, setFiles] = useState<UploadedFile[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  // 分配弹窗
  const [assignModalTask, setAssignModalTask] = useState<Task | null>(null);
  const [assignClasses, setAssignClasses] = useState<any[]>([]);  // 班级数据
  const [assignAssigned, setAssignAssigned] = useState<any[]>([]); // 已分配学生
  const [assignSelectedIds, setAssignSelectedIds] = useState<string[]>([]); // 选中的学生ID
  const [assignSearchQuery, setAssignSearchQuery] = useState(""); // 搜索关键词
  const [selectedClassId, setSelectedClassId] = useState<string>(""); // 选中的班级
  const [assignLoading, setAssignLoading] = useState(false);

  // 提交评分弹窗
  const [subModalTask, setSubModalTask] = useState<Task | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [grading, setGrading] = useState<Record<string, { score: string; feedback: string }>>({});

  // 批量导入（保留你原本功能）
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");

  const userId = useMemo(() => {
    if (me && "ok" in me && me.ok) return me.user.id;
    return null;
  }, [me]);

// 使用任务教师配色（深绿 #12372A）
  const THEME = useMemo(() => ROLE_COLORS.TASK_TEACHER, []);
  const COLORS = useMemo(() => COMMON_COLORS, []);

  // 过滤任务
  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      if (scoreFilter === "withScore" && task.maxScore === 0) return false;
      if (scoreFilter === "noScore" && task.maxScore > 0) return false;
      return true;
    });
  }, [tasks, scoreFilter]);

  const loadMe = useCallback(async () => {
    setLoadingMe(true);
    setErrMsg(null);
    try {
      const res = await fetch("/api/me", { cache: "no-store" });
      const { json, text } = await readResponseDebug(res);
      if (!res.ok) {
        setMe({ ok: false, error: `GET /api/me ${res.status} ${res.statusText}: ${text || "(empty)"}` });
      } else {
        setMe(json as Me);
      }
    } catch (e: any) {
      setMe({ ok: false, error: e?.message ?? "网络错误：无法读取 /api/me" });
    } finally {
      setLoadingMe(false);
    }
  }, []);

  const loadTasks = useCallback(async () => {
    setLoadingTasks(true);
    setErrMsg(null);
    try {
      const qs = new URLSearchParams();
      if (showArchived) qs.set("archived", "1");
      if (statusFilter !== "all") qs.set("status", statusFilter);
      const url = `/api/teacher/tasks?${qs.toString()}`;
      const res = await fetch(url, { cache: "no-store" });
      const { json, text } = await readResponseDebug(res);

      if (!res.ok) {
        setTasks([]);
        setErrMsg(`拉取任务失败：${res.status} ${res.statusText}\n${text || "(empty)"}`);
        return;
      }
      if (!json || json.ok !== true) {
        setTasks([]);
        setErrMsg(`拉取任务失败：返回格式不对\n${text || "(empty)"}`);
        return;
      }
      setTasks(json.tasks ?? []);
    } catch (e: any) {
      setTasks([]);
      setErrMsg(`网络错误：拉取任务失败\n${e?.message ?? ""}`);
    } finally {
      setLoadingTasks(false);
    }
  }, [showArchived, statusFilter]);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  // 上传附件（你已有 /api/upload 就用它；返回结构尽量兼容）
const uploadFiles = useCallback(async (fileList: FileList | null) => {
  if (!fileList || fileList.length === 0) return;

  setErrMsg(null);
  setOkMsg(null);

  // 关键：确保有 userId
  if (!userId) {
    setErrMsg("未识别到用户ID：请先登录，或刷新页面后再上传。");
    return;
  }

  const newItems: UploadedFile[] = [];

  for (const f of Array.from(fileList)) {
    try {
      const fd = new FormData();
      fd.append("file", f);

      // 关键：把 userId 带给后端
      fd.append("userId", userId);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: fd,
        credentials: "include", // 关键：让 cookie 一定带上
      });

      const { json, text } = await readResponseDebug(res);
      if (!res.ok) throw new Error(`上传失败：${res.status} ${res.statusText}\n${text || "(empty)"}`);

      const url =
        json?.url ?? json?.file?.url ?? json?.data?.url ?? json?.path ?? json?.file?.path ?? json?.data?.path;

      const id = json?.id ?? json?.file?.id ?? json?.data?.id;

      newItems.push({
        name: f.name,
        size: f.size,
        type: f.type,
        url: typeof url === "string" ? url : undefined,
        path: typeof url === "string" ? undefined : (json?.path ?? json?.file?.path ?? undefined),
        id: typeof id === "string" ? id : undefined,
      });
    } catch (e: any) {
      setErrMsg(`附件上传失败：${f.name}\n${e?.message ?? ""}`);
      return;
    }
  }

  setFiles((prev) => [...prev, ...newItems]);
  setOkMsg(`已上传 ${newItems.length} 个附件`);
}, [userId]);


  const removeFile = useCallback((idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  }, []);

  const addLink = useCallback(() => {
    const n = normalizeUrl(linkInput);
    if (!n) return;
    setLinks((prev) => {
      const next = [...prev, n];
      // 去重（忽略大小写）
      const seen = new Set<string>();
      return next.filter((x) => {
        const key = x.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    });
    setLinkInput("");
  }, [linkInput]);

  const removeLink = useCallback((idx: number) => {
    setLinks((prev) => prev.filter((_, i) => i !== idx));
  }, []);

  // 内部存储：resources 写入一个结构化对象（UI 不出现 JSON）
  const buildResourcesPayload = useCallback((): string | null => {
    if (links.length === 0 && files.length === 0) return null;
    const payload = { links, files };
    const s = safeJsonStringify(payload);
    return s || null;
  }, [links, files]);

const createTask = useCallback(async () => {
  setSubmitting(true);
  setErrMsg(null);
  setOkMsg(null);

  try {
    const dueISO = inputValueToISO(form.dueDateInput);
    const resources = buildResourcesPayload();
    const maxScoreNum = form.noScore ? 0 : (parseFloat(form.maxScore) || 100);  // 修复：如果无总分则为0，否则使用输入值或默认100

    const body = {
      title: form.title.trim(),
      subject: form.subject.trim(),
      type: form.type.trim(),
      dueDate: dueISO,
      maxScore: maxScoreNum,  // 新增
      description: form.description.trim() || null,
      content: form.content.trim() || null,
      requireSubmission: form.requireSubmission,
      assignmentRequirement: form.requireSubmission ? form.assignmentRequirement.trim() || null : null,
      resources,
      createdBy: userId,
    };

    const res = await fetch("/api/teacher/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const { text } = await readResponseDebug(res);
    if (!res.ok) {
      setErrMsg(`创建失败：${res.status} ${res.statusText}\n${text || "(empty)"}`);
      return;
    }

    setOkMsg("创建成功（草稿）");
    setForm((p) => ({
      ...p,
      title: "",
      description: "",
      content: "",
      dueDateInput: "",
      maxScore: "100",
      noScore: false,
      requireSubmission: false,
      assignmentRequirement: "",
    }));  // 新增重置maxScore
    setLinks([]);
    setFiles([]);
    setLinkInput("");

    await loadTasks();
  } catch (e: any) {
    setErrMsg(`网络错误：创建失败\n${e?.message ?? ""}`);
  } finally {
    setSubmitting(false);
  }
}, [form, userId, loadTasks, buildResourcesPayload]);

  const updateTask = useCallback(
    async (id: string, patch: Partial<Task>, okText?: string) => {
      setSubmitting(true);
      setErrMsg(null);
      setOkMsg(null);

      try {
        const res = await fetch(`/api/teacher/tasks/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });

        const { text } = await readResponseDebug(res);
        if (!res.ok) {
          setErrMsg(`更新失败：${res.status} ${res.statusText}\n${text || "(empty)"}`);
          return;
        }

        setOkMsg(okText ?? "已更新");
        await loadTasks();
      } catch (e: any) {
        setErrMsg(`网络错误：更新失败\n${e?.message ?? ""}`);
      } finally {
        setSubmitting(false);
      }
    },
    [loadTasks]
  );

const loadAssignments = useCallback(async (taskId: string) => {
  setAssignLoading(true);
  setErrMsg(null);
  try {
    const res = await fetch(`/api/teacher/tasks/${taskId}/assignments`, { cache: "no-store" });
    const text = await res.text();

    if (!res.ok) {
      setErrMsg(`拉取分配失败：${res.status} ${res.statusText}\n${text || "(empty)"}`);
      return;
    }

    const data = JSON.parse(text);
    if (!data || typeof data !== "object" || !data.ok) {
      setErrMsg(`拉取分配失败：返回格式不对\n${text || "(empty)"}`);
      return;
    }

    setAssignClasses(data.classes || []);
    setAssignAssigned(data.assignments || []);
    
    // ✅✅关键：初始化选中列表为已分配的学生ID
    const initialIds = (data.assignments || []).map((a: any) => a.studentId);
    setAssignSelectedIds(initialIds);
  } catch (e: any) {
    setErrMsg(`网络错误：拉取分配失败\n${e?.message ?? ""}`);
  } finally {
    setAssignLoading(false);
  }
}, []);

  // 根据班级和搜索筛选未分配学生
  const assignUnassignedFiltered = useMemo(() => {
    const assignedIds = new Set(assignAssigned.map((a: any) => a.studentId));
    
    let allStudents: any[] = [];
    if (selectedClassId) {
      const selectedClass = assignClasses.find((c) => c.id === selectedClassId);
      allStudents = selectedClass?.assignUnassignedFiltered || [];
    } else {
      assignClasses.forEach((cls) => {
        allStudents.push(...cls.students);
      });
    }

    const unassigned = allStudents.filter((s) => !assignedIds.has(s.id));

    if (!assignSearchQuery.trim()) return unassigned;
    const q = assignSearchQuery.toLowerCase();
    return unassigned.filter(
      (s: any) =>
        s.email.toLowerCase().includes(q) ||
        (s.name && s.name.toLowerCase().includes(q))
    );
  }, [assignClasses, assignAssigned, selectedClassId, assignSearchQuery]);

const openAssignModal = useCallback(
    async (task: Task) => {
      setAssignModalTask(task);
      setAssignSelectedIds([]);
      setSelectedClassId("");
      setAssignSearchQuery("");
      await loadAssignments(task.id);
    },
    [loadAssignments]
  );

const submitAssign = useCallback(async () => {
    if (!assignModalTask || assignSelectedIds.length === 0) {
      setErrMsg("请至少选择 1 个学生");
      return;
    }

    setSubmitting(true);
    setErrMsg(null);
    setOkMsg(null);

    try {
      const res = await fetch(`/api/teacher/tasks/${assignModalTask.id}/assignments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentIds: assignSelectedIds }),
      });

      const { text } = await readResponseDebug(res);
      if (!res.ok) {
        setErrMsg(`分配失败：${res.status} ${res.statusText}\n${text || "(empty)"}`);
        return;
      }

      setOkMsg("已分配");
      setAssignSelectedIds([]);
      await loadAssignments(assignModalTask.id);
    } catch (e: any) {
      setErrMsg(`网络错误：分配失败\n${e?.message ?? ""}`);
    } finally {
      setSubmitting(false);
    }
  }, [assignModalTask, assignSelectedIds, loadAssignments]);

  // 取消分配
  const assignCancel = useCallback(async (studentId: string) => {
    if (!assignModalTask) return;

    setAssignLoading(true);
    setErrMsg(null);
    try {
      const res = await fetch(`/api/teacher/tasks/${assignModalTask.id}/assignments`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId }),
      });

      const text = await res.text();
      if (!res.ok) {
        setErrMsg(`取消失败：${res.status} ${res.statusText}\n${text || "(empty)"}`);
        return;
      }

      setOkMsg("已取消分配");
      await loadAssignments(assignModalTask.id);
    } catch (e: any) {
      setErrMsg(`网络错误：取消失败\n${e?.message ?? ""}`);
    } finally {
      setAssignLoading(false);
    }
  }, [assignModalTask, loadAssignments]);

  const loadSubmissions = useCallback(async (taskId: string) => {
    setLoadingSubmissions(true);
    setErrMsg(null);

    try {
      const res = await fetch(`/api/teacher/tasks/${taskId}/submissions`, { cache: "no-store" });
      const { json, text } = await readResponseDebug(res);

      if (!res.ok) {
        setSubmissions([]);
        setErrMsg(`拉取提交失败：${res.status} ${res.statusText}\n${text || "(empty)"}`);
        return;
      }
      if (!json || json.ok !== true) {
        setSubmissions([]);
        setErrMsg(`拉取提交失败：返回格式不对\n${text || "(empty)"}`);
        return;
      }

      const rows: Submission[] = json.submissions ?? [];
      setSubmissions(rows);

      const init: Record<string, { score: string; feedback: string }> = {};
      for (const s of rows) {
        init[s.id] = { score: s.score == null ? "" : String(s.score), feedback: s.feedback ?? "" };
      }
      setGrading(init);
    } catch (e: any) {
      setSubmissions([]);
      setErrMsg(`网络错误：拉取提交失败\n${e?.message ?? ""}`);
    } finally {
      setLoadingSubmissions(false);
    }
  }, []);

  const openSubmissionModal = useCallback(
    async (task: Task) => {
      setSubModalTask(task);
      await loadSubmissions(task.id);
    },
    [loadSubmissions]
  );

  const gradeOne = useCallback(
    async (submissionId: string) => {
      if (!subModalTask) return;

      const g = grading[submissionId] ?? { score: "", feedback: "" };
      const scoreNum = g.score.trim() === "" ? null : Number(g.score);
      if (scoreNum !== null && Number.isNaN(scoreNum)) {
        setErrMsg("分数必须是数字（或留空）");
        return;
      }

      setSubmitting(true);
      setErrMsg(null);
      setOkMsg(null);

      try {
        const res = await fetch(`/api/teacher/tasks/${subModalTask.id}/submissions/${submissionId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            score: scoreNum,
            feedback: g.feedback.trim() || null,
            status: "graded",
          }),
        });

        const { text } = await readResponseDebug(res);
        if (!res.ok) {
          setErrMsg(`评分失败：${res.status} ${res.statusText}\n${text || "(empty)"}`);
          return;
        }

        setOkMsg("已评分");
        await loadSubmissions(subModalTask.id);
      } catch (e: any) {
        setErrMsg(`网络错误：评分失败\n${e?.message ?? ""}`);
      } finally {
        setSubmitting(false);
      }
    },
    [subModalTask, grading, loadSubmissions]
  );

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

  // 编辑任务状态
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editLinkInput, setEditLinkInput] = useState("");
  const [editLinks, setEditLinks] = useState<string[]>([]);
  const [editFiles, setEditFiles] = useState<UploadedFile[]>([]);

  // Rubric管理状态
  const [rubricTask, setRubricTask] = useState<Task | null>(null);
  const [showRubricModal, setShowRubricModal] = useState(false);

  const openEditModal = useCallback((task: Task) => {
    const parsed = parseResourcesPayload(task.resources);
    setEditingTask(task);
    setEditLinks(parsed.links);
    setEditFiles(parsed.files);
    setEditLinkInput("");
    setShowEditModal(true);
  }, []);

  const addEditLink = useCallback(() => {
    const n = normalizeUrl(editLinkInput);
    if (!n) return;
    setEditLinks((prev) => {
      const next = [...prev, n];
      const seen = new Set<string>();
      return next.filter((x) => {
        const key = x.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    });
    setEditLinkInput("");
  }, [editLinkInput]);

  const removeEditLink = useCallback((idx: number) => {
    setEditLinks((prev) => prev.filter((_, i) => i !== idx));
  }, []);

  const removeEditFile = useCallback((idx: number) => {
    setEditFiles((prev) => prev.filter((_, i) => i !== idx));
  }, []);

  const uploadEditFiles = useCallback(async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    setErrMsg(null);
    setOkMsg(null);

    if (!userId) {
      setErrMsg("未识别到用户ID：请先登录，或刷新页面后再上传。");
      return;
    }

    const newItems: UploadedFile[] = [];

    for (const f of Array.from(fileList)) {
      try {
        const fd = new FormData();
        fd.append("file", f);
        fd.append("userId", userId);

        const res = await fetch("/api/upload", {
          method: "POST",
          body: fd,
          credentials: "include",
        });

        const { json, text } = await readResponseDebug(res);
        if (!res.ok) throw new Error(`上传失败：${res.status} ${res.statusText}\n${text || "(empty)"}`);

        const url =
          json?.url ?? json?.file?.url ?? json?.data?.url ?? json?.path ?? json?.file?.path ?? json?.data?.path;

        const id = json?.id ?? json?.file?.id ?? json?.data?.id;

        newItems.push({
          name: f.name,
          size: f.size,
          type: f.type,
          url: typeof url === "string" ? url : undefined,
          path: typeof url === "string" ? undefined : (json?.path ?? json?.file?.path ?? undefined),
          id: typeof id === "string" ? id : undefined,
        });
      } catch (e: any) {
        setErrMsg(`附件上传失败：${f.name}\n${e?.message ?? ""}`);
        return;
      }
    }

    setEditFiles((prev) => [...prev, ...newItems]);
    setOkMsg(`已上传 ${newItems.length} 个附件`);
  }, [userId]);

  const buildEditResourcesPayload = useCallback((): string | null => {
    if (editLinks.length === 0 && editFiles.length === 0) return null;
    const payload = { links: editLinks, files: editFiles };
    const s = safeJsonStringify(payload);
    return s || null;
  }, [editLinks, editFiles]);

  // 批量导入（保留，但你不想让老师写 JSON 的话，后面可以隐藏按钮）
  const submitImport = useCallback(async () => {
    setErrMsg(null);
    setOkMsg(null);

    let arr: any[] = [];
    try {
      arr = JSON.parse(importText);
      if (!Array.isArray(arr)) throw new Error("必须是数组");
    } catch (e: any) {
      setErrMsg(`批量导入解析失败：${e?.message ?? "格式无效"}`);
      return;
    }

    if (arr.length === 0) {
      setErrMsg("批量导入：数组不能为空");
      return;
    }

    setSubmitting(true);
    try {
      for (const item of arr) {
        const title = String(item.title ?? "").trim();
        const subject = String(item.subject ?? "数学").trim();
        const type = String(item.type ?? "练习").trim();
        if (!title) continue;

        const res = await fetch("/api/teacher/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            subject,
            type,
            dueDate: item.dueDate ? new Date(item.dueDate).toISOString() : null,
            description: item.description ?? null,
            content: item.content ?? null,
            requireSubmission: item.requireSubmission === true,
            assignmentRequirement: item.requireSubmission === true ? item.assignmentRequirement ?? null : null,
            resources: item.resources ?? null,
            createdBy: userId,
          }),
        });

        if (!res.ok) {
          const { text } = await readResponseDebug(res);
          throw new Error(`创建失败：${res.status} ${res.statusText}\n${text || "(empty)"}`);
        }
      }

      setOkMsg("批量导入完成");
      setImportText("");
      setImportOpen(false);
      await loadTasks();
    } catch (e: any) {
      setErrMsg(`批量导入失败\n${e?.message ?? ""}`);
    } finally {
      setSubmitting(false);
    }
  }, [importText, userId, loadTasks]);

return (
    <div>
      {/* 页面标题 */}
      <div className="tm-page-header">
        <h1 className="tm-page-title">任务管理</h1>
        <p className="tm-page-desc">创建任务或编辑任务</p>
      </div>

{(errMsg || okMsg) && (
  <div
    style={{
      padding: "14px 18px",
      borderRadius: 12,
      marginBottom: 16,
      background: errMsg ? COLORS.error.bg : COLORS.success.bg,
      border: `1px solid ${errMsg ? COLORS.error.border : COLORS.success.border}`,
      color: errMsg ? "#991b1b" : "#166534",
      fontSize: 13,
      fontWeight: 700,
      whiteSpace: "pre-wrap",
    }}
  >
    {errMsg || okMsg}
  </div>
)}

      {/* 创建任务入口 */}
      <div className="tm-create-methods">
        <Link href="/teacher/task/create-from-library" className="tm-method-card primary">
          <div className="tm-method-name">
            <svg viewBox="0 0 24 24"><path d="M4 19.5v-15A2.5 2.5 0 016.5 2H20v20H6.5a2.5 2.5 0 010-5H20"/></svg>
            从课程库创建
          </div>
          <div className="tm-method-desc">基于现有课程内容，快速创建任务</div>
        </Link>

        <div
          className="tm-method-card"
          onClick={() => setShowCustomTaskForm(!showCustomTaskForm)}
        >
          <div className="tm-method-name">
            <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>
            创建自定义任务
          </div>
          <div className="tm-method-desc">
            手动填写任务内容和要求 · {showCustomTaskForm ? "点击收起" : "点击展开"}
          </div>
        </div>
      </div>

      {/* 创建任务表单 - 折叠显示 */}
      {showCustomTaskForm && (
        <div style={{
          marginTop: 18,
          border: `2px solid ${THEME.primary}`,
          borderRadius: 16,
          padding: 16,
          background: "white",
          boxShadow: "0 4px 12px rgba(0,0,0,0.1)"
        }}>
          <div style={{
            fontSize: 16,
            fontWeight: 900,
            color: COLORS.textStrong,
            marginBottom: 4
          }}>
            创建自定义任务
          </div>
          <div style={{
            fontSize: 12,
            fontWeight: 700,
            color: COLORS.textMuted,
            marginBottom: 12
          }}>
            新建的任务默认为草稿状态，需要手动发布
          </div>

        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1fr", gap: 12, marginTop: 12 }}>
          <div style={{ display: "grid", gap: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 900, color: COLORS.textMuted }}>标题</div>
            <input
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="例如：一次函数—基础练习"
              style={{
                height: 38,
                borderRadius: 10,
                border: `1px solid ${COLORS.inputBorder}`,
                padding: "0 10px",
                color: COLORS.inputText,
                fontWeight: 800,
              }}
            />
          </div>

          <div style={{ display: "grid", gap: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 900, color: COLORS.textMuted }}>学科</div>
            <select
              value={form.subject}
              onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}
              style={{
                height: 38,
                borderRadius: 10,
                border: `1px solid ${COLORS.inputBorder}`,
                padding: "0 10px",
                color: COLORS.inputText,
                fontWeight: 900,
                background: "white",
              }}
            >
              {SUBJECT_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: "grid", gap: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 900, color: COLORS.textMuted }}>类型</div>
            <select
              value={form.type}
              onChange={(e) => setForm((p) => ({ ...p, type: e.target.value }))}
              style={{
                height: 38,
                borderRadius: 10,
                border: `1px solid ${COLORS.inputBorder}`,
                padding: "0 10px",
                color: COLORS.inputText,
                fontWeight: 900,
                background: "white",
              }}
            >
              {TYPE_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 12 }}>
          <div style={{ display: "grid", gap: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 900, color: COLORS.textMuted }}>截止时间（可选）</div>
            <input
              type="datetime-local"
              value={form.dueDateInput}
              onChange={(e) => setForm((p) => ({ ...p, dueDateInput: e.target.value }))}
              style={{
                height: 38,
                borderRadius: 10,
                border: `1px solid ${COLORS.inputBorder}`,
                padding: "0 10px",
                color: COLORS.inputText,
                fontWeight: 800,
              }}
            />
          </div>

          <div style={{ display: "grid", gap: 6 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
              <div style={{ fontSize: 12, fontWeight: 900, color: COLORS.textMuted }}>总分</div>
              <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer", fontSize: 12, fontWeight: 800, color: COLORS.text }}>
                <input
                  type="checkbox"
                  checked={form.noScore}
                  onChange={(e) => setForm((p) => ({ ...p, noScore: e.target.checked, maxScore: e.target.checked ? "0" : "100" }))}
                  style={{ width: 14, height: 14, cursor: "pointer" }}
                />
                无总分
              </label>
            </div>
            <input
              type="number"
              value={form.maxScore}
              onChange={(e) => setForm((p) => ({ ...p, maxScore: e.target.value }))}
              placeholder="100"
              min="0"
              step="0.5"
              disabled={form.noScore}
              style={{
                height: 38,
                borderRadius: 10,
                border: `1px solid ${COLORS.inputBorder}`,
                padding: "0 10px",
                color: COLORS.inputText,
                fontWeight: 800,
                opacity: form.noScore ? 0.5 : 1,
                cursor: form.noScore ? "not-allowed" : "text",
              }}
            />
          </div>

          {/* 资源区：链接 + 附件 */}
          <div style={{ display: "grid", gap: 8 }}>
            <div style={{ fontSize: 12, fontWeight: 900, color: COLORS.textMuted }}>资源（可选）</div>

            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
                placeholder="粘贴链接（例如：https://... 或 example.com）"
                style={{
                  height: 38,
                  flex: 1,
                  borderRadius: 10,
                  border: `1px solid ${COLORS.inputBorder}`,
                  padding: "0 10px",
                  color: COLORS.inputText,
                  fontWeight: 800,
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addLink();
                  }
                }}
              />
              <button
                onClick={addLink}
style={{
                height: 36,
                padding: "0 16px",
                minWidth: 120,  // 添加最小宽度
                borderRadius: 10,
                border: `2px solid ${THEME.primary}`,
                background: THEME.primarySoft15,
                cursor: "pointer",
                fontWeight: 900,
                color: THEME.primary,
              }}
            >
              添加链接
              </button>
            </div>

            {links.length > 0 && (
              <div style={{ border: `1px solid ${COLORS.inputBorder}`, borderRadius: 12, padding: 10, display: "grid", gap: 8 }}>
                {links.map((u, idx) => (
                  <div key={`${u}-${idx}`} style={{ display: "flex", gap: 10, alignItems: "center", justifyContent: "space-between" }}>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 900,
                          color: COLORS.textStrong,
                          fontSize: 13,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                        title={u}
                      >
                        {u}
                      </div>
                    </div>
                    <button
                      onClick={() => removeLink(idx)}
                      style={{
                        height: 30,
                        padding: "0 10px",
                        borderRadius: 10,
                        border: "1px solid rgba(0,0,0,0.8)",
                        background: "white",
                        cursor: "pointer",
                        fontWeight: 900,
                        color: "black",
                      }}
                    >
                      删除
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  height: 34,
                  padding: "0 12px",
                  borderRadius: 12,
                  border: `1px solid ${COLORS.inputBorder}`,
                  background: "white",
                  cursor: "pointer",
                  fontWeight: 900,
                  color: "COLORS.textStrong",
                }}
              >
                <input type="file" multiple onChange={(e) => uploadFiles(e.target.files)} style={{ display: "none" }} />
                上传文件/图片
              </label>

              <span style={{ fontSize: 12, fontWeight: 800, color: COLORS.textMuted }}>
                已上传：{files.length} 个
              </span>
            </div>

            {files.length > 0 && (
              <div style={{ border: `1px solid ${COLORS.inputBorder}`, borderRadius: 12, padding: 10, display: "grid", gap: 8 }}>
                {files.map((f, idx) => (
                  <div key={`${f.name}-${idx}`} style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 900,
                          color: COLORS.textStrong,
                          fontSize: 13,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {f.name}
                      </div>
                      <div
                        style={{
                          fontWeight: 800,
                          color: COLORS.textMuted,
                          fontSize: 12,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {f.url ?? f.path ?? "（已上传）"}
                      </div>
                    </div>

                    <button
                      onClick={() => removeFile(idx)}
                      style={{
                        height: 30,
                        padding: "0 10px",
                        borderRadius: 10,
                        border: "1px solid rgba(0,0,0,0.8)",
                        background: "white",
                        cursor: "pointer",
                        fontWeight: 900,
                        color: "black",
                      }}
                    >
                      删除
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: "grid", gap: 6, marginTop: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 900, color: COLORS.textMuted }}>描述（可选）</div>
          <textarea
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            rows={2}
            style={{
              borderRadius: 12,
              border: `1px solid ${COLORS.inputBorder}`,
              padding: 10,
              resize: "vertical",
              color: COLORS.inputText,
              fontWeight: 700,
            }}
          />
        </div>

        <div style={{ display: "grid", gap: 6, marginTop: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 900, color: COLORS.textMuted }}>任务内容（可选）</div>
          <textarea
            value={form.content}
            onChange={(e) => setForm((p) => ({ ...p, content: e.target.value }))}
            rows={5}
            placeholder="写清楚学生要做什么"
            style={{
              borderRadius: 12,
              border: `1px solid ${COLORS.inputBorder}`,
              padding: 10,
              resize: "vertical",
              color: COLORS.inputText,
              fontWeight: 700,
            }}
          />
        </div>

        <div style={{ marginTop: 12 }}>
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 13,
              fontWeight: 900,
              color: COLORS.text,
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={form.requireSubmission}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  requireSubmission: e.target.checked,
                  assignmentRequirement: e.target.checked ? p.assignmentRequirement : "",
                }))
              }
              style={{ width: 16, height: 16, cursor: "pointer" }}
            />
            需要学生提交作业
          </label>
        </div>

        {form.requireSubmission && (
          <div style={{ display: "grid", gap: 6, marginTop: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 900, color: COLORS.textMuted }}>作业要求（支持 Markdown）</div>
            <textarea
              value={form.assignmentRequirement}
              onChange={(e) => setForm((p) => ({ ...p, assignmentRequirement: e.target.value }))}
              rows={5}
              placeholder="例如：\n1. 上传解题过程照片\n2. 写出关键步骤与结论"
              style={{
                borderRadius: 12,
                border: `1px solid ${COLORS.inputBorder}`,
                padding: 10,
                resize: "vertical",
                color: COLORS.inputText,
                fontWeight: 700,
                lineHeight: 1.6,
              }}
            />
          </div>
        )}

          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 12 }}>
            <button
              disabled={submitting || !form.title.trim()}
              onClick={createTask}
              style={{
                height: 44,
                padding: "0 20px",
                borderRadius: 12,
                border: "none",
                background: THEME.primary,
                color: "white",
                cursor: submitting ? "not-allowed" : "pointer",
                fontWeight: 900,
                fontSize: 14,
              }}
            >
              {submitting ? "创建中…" : "创建任务（草稿）"}
            </button>
          </div>
        </div>
      )}

      {/* 任务列表 */}
      <div style={{ marginTop: 18 }}>
        <div className="tm-toolbar">
          <div className="tm-section-title">任务列表</div>
          <div className="tm-filter-pills">
            <button
              className={`tm-filter-pill${scoreFilter === "all" ? " active" : ""}`}
              onClick={() => setScoreFilter("all")}
            >
              全部
            </button>
            <button
              className={`tm-filter-pill${scoreFilter === "withScore" ? " active" : ""}`}
              onClick={() => setScoreFilter(scoreFilter === "withScore" ? "all" : "withScore")}
            >
              有分数
            </button>
            <button
              className={`tm-filter-pill${scoreFilter === "noScore" ? " active" : ""}`}
              onClick={() => setScoreFilter(scoreFilter === "noScore" ? "all" : "noScore")}
            >
              无分数
            </button>
          </div>
        </div>

        {loadingTasks ? (
          <div style={{ color: "var(--text-muted)", fontWeight: 600 }}>加载中...</div>
        ) : filteredTasks.length === 0 ? (
          <div style={{ color: "var(--text-muted)", fontWeight: 600 }}>{tasks.length === 0 ? "暂无任务" : "没有符合筛选条件的任务"}</div>
        ) : (
          <div className="tm-task-list">
            {filteredTasks.map((t) => {
              const isDraft = t.status === "DRAFT";
              const cardColor = isDraft ? "#fbbf24" : THEME.primary;
              const cardBgColor = isDraft ? "#fef3c7" : THEME.primarySoft15;

              return (
                <div key={t.id} className="tm-task-card">
                  <div className="tm-task-card-inner">
                    <div className={`tm-status-bar ${isDraft ? "draft" : "published"}`} />
                    <div className="tm-task-body">
                      <div className="tm-task-title-row">
                        <span className="tm-task-name">{t.title}</span>
                        <span className={`tm-task-type-tag ${isDraft ? "draft" : "published"}`}>
                          {isDraft ? "草稿" : "已发布"}
                          {t.archived ? " · 已归档" : ""}
                        </span>
                      </div>
                      <div className="tm-task-meta">
                        <span className="tm-task-meta-item">{t.subject} · {t.type}</span>
                        {t.dueDate && (
                          <span className="tm-task-meta-item">
                            <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
                            截止：{fmtDateTime(t.dueDate)}
                          </span>
                        )}
                        {t.publishedAt && (
                          <span className="tm-task-meta-item">发布于：{fmtDateTime(t.publishedAt)}</span>
                        )}
                      </div>
                    </div>
                    <div className="tm-task-actions">
                      <button
                        className="tm-action-btn green"
                        onClick={async () => {
                          await updateTask(
                            t.id,
                            { status: isDraft ? "PUBLISHED" : "DRAFT" },
                            isDraft ? "任务已发布！学生现在可以看到这个任务了。" : "任务已撤回为草稿"
                          );
                        }}
                        disabled={submitting}
                      >
                        {submitting ? "处理中..." : (isDraft ? "发布" : "撤回")}
                      </button>
                      <button className="tm-action-btn" onClick={() => openAssignModal(t)}>
                        分配
                      </button>
                      <Link href={`/teacher/task/${t.id}/submissions`}>
                        <button className="tm-action-btn">查看提交</button>
                      </Link>
                      {isDraft && (
                        <button className="tm-action-btn" onClick={() => openEditModal(t)}>
                          编辑
                        </button>
                      )}
                      {t.maxScore > 0 && (
                        <button
                          className="tm-action-btn"
                          onClick={() => {
                            setRubricTask(t);
                            setShowRubricModal(true);
                          }}
                        >
                          评分标准
                        </button>
                      )}
                      <button
                        className="tm-action-btn"
                        onClick={() => updateTask(t.id, { archived: !t.archived }, t.archived ? "已取消归档" : "已归档")}
                      >
                        {t.archived ? "取消归档" : "归档"}
                      </button>
                      <button
                        className="tm-action-btn danger"
                        onClick={() => {
                          setConfirmDialog({
                            show: true,
                            title: "删除确认",
                            message: `确定要删除任务"${t.title}"吗？\n\n此操作将永久删除该任务及其所有分配记录和学生提交，且无法恢复！`,
                            confirmText: "确认删除",
                            confirmColor: "#dc2626",
                            onConfirm: async () => {
                              try {
                                const res = await fetch(`/api/teacher/tasks/${t.id}`, {
                                  method: "DELETE",
                                });
                                if (!res.ok) {
                                  const text = await res.text();
                                  setErrMsg(`删除失败：${res.status} ${res.statusText}\n${text || "(empty)"}`);
                                  return;
                                }
                                setOkMsg("任务已删除");
                                setTimeout(() => setOkMsg(null), 2000);
                                loadTasks();
                              } catch (e: any) {
                                setErrMsg(`网络错误：删除失败\n${e?.message ?? ""}`);
                              }
                            },
                          });
                        }}
                      >
                        删除
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

{/* ==================== 分配弹窗（本地状态版 - 需确认才保存）==================== */}
      {assignModalTask && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(15, 23, 42, 0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            pointerEvents: "auto",
          }}
          onClick={() => {
            // 关闭前检查是否有未保存的改动
            const hasChanges = (() => {
              const currentAssignedIds = new Set(assignAssigned.map((a: any) => a.studentId));
              const pendingAssignedIds = new Set(
                (() => {
                  const result: string[] = [];
                  assignClasses.forEach((cls: any) => {
                    cls.students.forEach((s: any) => {
                      if (assignSelectedIds.includes(s.id)) {
                        result.push(s.id);
                      }
                    });
                  });
                  return result;
                })()
              );

              if (currentAssignedIds.size !== pendingAssignedIds.size) return true;
              for (const id of currentAssignedIds) {
                if (!pendingAssignedIds.has(id)) return true;
              }
              for (const id of pendingAssignedIds) {
                if (!currentAssignedIds.has(id)) return true;
              }
              return false;
            })();
            
            if (hasChanges) {
              setConfirmDialog({
  show: true,
  title: "关闭确认",
  message: "有未保存的改动，确定要关闭吗？\n关闭后所有改动将会丢失。",
  confirmText: "确认关闭",
  confirmColor: "#dc2626",
  onConfirm: () => {
    setAssignModalTask(null);
  },
});
return; // 阻止默认关闭
            }
            setAssignModalTask(null);
          }}
        >
          <div
            style={{
              background: "rgba(255, 255, 255, 0.95)",
              backdropFilter: "blur(20px)",
              borderRadius: 20,
              maxWidth: 1000,
              width: "90%",
              maxHeight: "85vh",
              overflow: "hidden",
              boxShadow: "0 24px 80px rgba(15, 23, 42, 0.25)",
              border: "1px solid rgba(255, 255, 255, 0.8)",
              display: "flex",
              flexDirection: "column",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* 标题栏 */}
            <div
              style={{
                padding: "20px 24px",
                borderBottom: `1px solid ${COLORS.border}`,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <div style={{ fontSize: 18, fontWeight: 950, color: COLORS.textStrong }}>
                  分配任务
                </div>
                <div style={{ fontSize: 13, fontWeight: 700, color: COLORS.textMuted, marginTop: 4 }}>
                  {assignModalTask.title}
                </div>
              </div>
              <button
                onClick={() => setAssignModalTask(null)}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  border: "none",
                  background: "rgba(15, 23, 42, 0.08)",
                  cursor: "pointer",
                  fontSize: 16,
                  fontWeight: 900,
                  color: COLORS.text,
                }}
              >
                ×
              </button>
            </div>

            {/* 主体区域 */}
            <div
              style={{
                flex: 1,
                overflow: "auto",
                padding: "20px 24px",
              }}
            >
              <div style={{ display: "grid", gridTemplateColumns: "1fr 100px 1fr", gap: 12, alignItems: "start" }}>
                {/* 左侧：未分配学生（按班级分组） */}
                <div
                  style={{
                    background: "rgba(15, 23, 42, 0.02)",
                    borderRadius: 12,
                    padding: 16,
                    minHeight: 400,
                    maxHeight: 500,
                    overflow: "auto",
                  }}
                >
                  <div style={{ fontSize: 15, fontWeight: 950, color: COLORS.textStrong, marginBottom: 12 }}>
                    未分配学生
                  </div>

                  {/* 搜索框 */}
                  <input
                    type="text"
                    placeholder="搜索学生..."
                    value={assignSearchQuery}
                    onChange={(e) => setAssignSearchQuery(e.target.value)}
                    style={{
                      width: "100%",
                      height: 36,
                      borderRadius: 8,
                      border: `1px solid ${COLORS.border}`,
                      padding: "0 12px",
                      marginBottom: 16,
                      fontSize: 13,
                      fontWeight: 700,
                    }}
                  />

                  {/* 按班级分组显示未分配学生 */}
                  {(() => {
                    // 计算哪些学生还未分配（不在右侧）
                    const unassignedByClass: Record<string, any[]> = {};

                    assignClasses.forEach((cls: any) => {
                      const unassignedStudents = cls.students.filter((s: any) => {
                        // 如果已经在选中列表（右侧），就不显示在左侧
                        if (assignSelectedIds.includes(s.id)) return false;
                        
                        if (!assignSearchQuery.trim()) return true;
                        const q = assignSearchQuery.toLowerCase();
                        return (
                          s.email.toLowerCase().includes(q) ||
                          (s.name && s.name.toLowerCase().includes(q))
                        );
                      });
                      if (unassignedStudents.length > 0) {
                        unassignedByClass[cls.id] = unassignedStudents;
                      }
                    });

                    if (Object.keys(unassignedByClass).length === 0) {
                      return (
                        <div
                          style={{
                            padding: 40,
                            textAlign: "center",
                            color: COLORS.textMuted,
                            fontSize: 13,
                            fontWeight: 700,
                          }}
                        >
                          所有学生已分配
                        </div>
                      );
                    }

                    return Object.entries(unassignedByClass).map(([classId, students]) => {
                      const cls = assignClasses.find((c: any) => c.id === classId);
                      if (!cls) return null;

                      return (
                        <div key={classId} style={{ marginBottom: 12 }}>
                          {/* 班级名称 */}
                          <div
                            onClick={() => {
                              // 点击班级 = 把该班级所有学生移到右侧
                              const newIds = [...assignSelectedIds];
                              students.forEach((s: any) => {
                                if (!newIds.includes(s.id)) {
                                  newIds.push(s.id);
                                }
                              });
                              setAssignSelectedIds(newIds);
                            }}
                            style={{
                              padding: "8px 12px",
                              borderRadius: 8,
                              background: "white",
                              border: `2px solid ${COLORS.border}`,
                              cursor: "pointer",
                              marginBottom: 6,
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                              transition: "all 0.15s",
                            }}
                          >
                            <div style={{ fontSize: 13, fontWeight: 900, color: COLORS.textStrong }}>
                              {cls.name} ({students.length}人)
                            </div>
                          </div>

                          {/* 该班级的学生列表 */}
                          <div style={{ paddingLeft: 24 }}>
                            {students.map((student: any) => (
                              <div
                                key={student.id}
                                onClick={() => {
                                  // 点击学生 = 移到右侧
                                  setAssignSelectedIds([...assignSelectedIds, student.id]);
                                }}
                                style={{
                                  padding: "8px 12px",
                                  borderRadius: 8,
                                  background: "white",
                                  border: `1px solid ${COLORS.border}`,
                                  cursor: "pointer",
                                  marginBottom: 4,
                                  transition: "all 0.15s",
                                }}
                              >
                                <div style={{ fontSize: 12, fontWeight: 900, color: COLORS.textStrong }}>
                                  {student.name || student.email}
                                </div>
                                {student.name && (
                                  <div style={{ fontSize: 10, fontWeight: 700, color: COLORS.textMuted, marginTop: 2 }}>
                                    {student.email}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>

                {/* 中间：操作指示 */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 12,
                    alignItems: "center",
                    justifyContent: "center",
                    paddingTop: 100,
                  }}
                >
                  <div
                    style={{
                      fontSize: 32,
                      fontWeight: 900,
                      color: COLORS.textMuted,
                    }}
                  >
                    ⇄
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 900, color: COLORS.textMuted, textAlign: "center" }}>
                    点击学生<br/>或班级<br/>移动
                  </div>
                </div>

                {/* 右侧：待分配学生（按班级分组） */}
                <div
                  style={{
                    background: "rgba(15, 23, 42, 0.02)",
                    borderRadius: 12,
                    padding: 16,
                    minHeight: 400,
                    maxHeight: 500,
                    overflow: "auto",
                  }}
                >
                  <div style={{ fontSize: 15, fontWeight: 950, color: COLORS.textStrong, marginBottom: 12 }}>
                    待分配学生 ({assignSelectedIds.length})
                  </div>

                  {assignSelectedIds.length === 0 ? (
                    <div
                      style={{
                        padding: 40,
                        textAlign: "center",
                        color: COLORS.textMuted,
                        fontSize: 13,
                        fontWeight: 700,
                      }}
                    >
                      暂无选择
                    </div>
                  ) : (
                    (() => {
                      // 按班级分组待分配学生
                      const pendingByClass: Record<string, any[]> = {};

                      assignClasses.forEach((cls: any) => {
                        const pendingStudents = cls.students.filter((s: any) =>
                          assignSelectedIds.includes(s.id)
                        );
                        if (pendingStudents.length > 0) {
                          pendingByClass[cls.id] = pendingStudents;
                        }
                      });

                      return Object.entries(pendingByClass).map(([classId, students]) => {
                        const cls = assignClasses.find((c: any) => c.id === classId);
                        if (!cls) return null;

                        return (
                          <div key={classId} style={{ marginBottom: 12 }}>
                            {/* 班级名称 */}
                            <div
                              onClick={() => {
                                // 点击班级 = 把该班级所有学生移回左侧
                                setAssignSelectedIds(
                                  assignSelectedIds.filter(
                                    (id) => !students.find((s: any) => s.id === id)
                                  )
                                );
                              }}
                              style={{
                                padding: "8px 12px",
                                borderRadius: 8,
                                background: THEME.primarySoft15,
                                border: `2px solid ${THEME.primary}`,
                                cursor: "pointer",
                                marginBottom: 6,
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                                transition: "all 0.15s",
                              }}
                            >
                              <div style={{ fontSize: 13, fontWeight: 900, color: THEME.primary }}>
                                {cls.name} ({students.length}人)
                              </div>
                            </div>

                            {/* 该班级的待分配学生 */}
                            <div style={{ paddingLeft: 24 }}>
                              {students.map((student: any) => (
                                <div
                                  key={student.id}
                                  style={{
                                    padding: "8px 12px",
                                    borderRadius: 8,
                                    background: THEME.primarySoft15,
                                    border: `1px solid ${THEME.primarySoft30}`,
                                    marginBottom: 4,
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 8,
                                  }}
                                >
                                  <div style={{ flex: 1 }}>
                                    <div style={{ fontSize: 12, fontWeight: 900, color: COLORS.textStrong }}>
                                      {student.name || student.email}
                                    </div>
                                    {student.name && (
                                      <div style={{ fontSize: 10, fontWeight: 700, color: COLORS.textMuted, marginTop: 2 }}>
                                        {student.email}
                                      </div>
                                    )}
                                  </div>
                                  <button
                                    onClick={() => {
                                      // 移回左侧
                                      setAssignSelectedIds(
                                        assignSelectedIds.filter((id) => id !== student.id)
                                      );
                                    }}
                                    style={{
                                      padding: "4px 8px",
                                      borderRadius: 6,
                                      border: "none",
                                      background: COLORS.error.bg,
                                      color: "#991b1b",
                                      fontWeight: 900,
                                      cursor: "pointer",
                                    }}
                                  >
                                    移除
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      });
                    })()
                  )}
                </div>
              </div>
            </div>

            {/* 底部操作栏 */}
            <div
              style={{
                padding: "16px 24px",
                borderTop: `1px solid ${COLORS.border}`,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                background: "rgba(15, 23, 42, 0.02)",
              }}
            >
              <button
                onClick={() => {
                  setConfirmDialog({
                    show: true,
                    title: "重置确认",
                    message: "确定要重置所有改动吗？\n所有未保存的修改将会丢失。",
                    confirmText: "确认重置",
                    confirmColor: "#dc2626",
                    onConfirm: () => {
                      const initialIds = assignAssigned.map((a: any) => a.studentId);
                      setAssignSelectedIds(initialIds);
                      setOkMsg("已重置");
                      setTimeout(() => setOkMsg(null), 2000);
                    },
                  });
                }}
                style={{
                  height: 38,
                  padding: "0 20px",
                  borderRadius: 10,
                  border: `1px solid ${COLORS.border}`,
                  background: "white",
                  color: COLORS.text,
                  fontSize: 13,
                  fontWeight: 900,
                  cursor: "pointer",
                }}
              >
                重置
              </button>

              <div style={{ display: "flex", gap: 12 }}>
                <button
                  onClick={() => setAssignModalTask(null)}
                  style={{
                    height: 38,
                    padding: "0 20px",
                    borderRadius: 10,
                    border: `1px solid ${COLORS.border}`,
                    background: "white",
                    color: COLORS.text,
                    fontSize: 13,
                    fontWeight: 900,
                    cursor: "pointer",
                  }}
                >
                  取消
                </button>

                <button
                  onClick={() => {
                    setConfirmDialog({
                      show: true,
                      title: "确认分配",
                      message: `确定要将任务分配给 ${assignSelectedIds.length} 位学生吗？\n\n此操作将会覆盖之前的分配记录。`,
                      confirmText: "确认分配",
                      confirmColor: THEME.primary,
                      onConfirm: async () => {
                        setSubmitting(true);
                        setErrMsg(null);
                        setOkMsg(null);

                        try {
                          // 第一步：删除所有现有分配
                          for (const assignment of assignAssigned) {
                            await fetch(`/api/teacher/tasks/${assignModalTask.id}/assignments`, {
                              method: "DELETE",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ studentId: assignment.studentId }),
                            });
                          }

                          // 第二步：创建新的分配
                          if (assignSelectedIds.length > 0) {
                            const res = await fetch(`/api/teacher/tasks/${assignModalTask.id}/assignments`, {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ studentIds: assignSelectedIds }),
                            });

                            const { text } = await readResponseDebug(res);
                            if (!res.ok) {
                              setErrMsg(`分配失败：${res.status} ${res.statusText}\n${text || "(empty)"}`);
                              return;
                            }
                          }

                          setOkMsg("分配成功");
                          setTimeout(() => setOkMsg(null), 2000);

                          await loadAssignments(assignModalTask.id);
                        } catch (e: any) {
                          setErrMsg(`网络错误：分配失败\n${e?.message ?? ""}`);
                        } finally {
                          setSubmitting(false);
                        }
                      },
                    });
                  }}
                  disabled={submitting}
                  style={{
                    height: 38,
                    padding: "0 20px",
                    borderRadius: 10,
                    border: "none",
                    background: THEME.primary,
                    color: "white",
                    fontSize: 13,
                    fontWeight: 900,
                    cursor: submitting ? "not-allowed" : "pointer",
                    opacity: submitting ? 0.6 : 1,
                  }}
                >
                  {submitting ? "分配中..." : "确认分配"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
        {/* ==================== 确认弹窗 ==================== */}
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

      {/* ==================== 编辑任务Modal ==================== */}
      {showEditModal && editingTask && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: 20,
          }}
          onClick={() => {
            setShowEditModal(false);
            setEditingTask(null);
            setEditLinkInput("");
            setEditLinks([]);
            setEditFiles([]);
          }}
        >
          <div
            style={{
              background: "white",
              borderRadius: 16,
              padding: 24,
              width: "90%",
              maxWidth: 800,
              maxHeight: "90vh",
              overflow: "auto",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ fontSize: 18, fontWeight: 900, color: COLORS.textStrong, marginBottom: 16 }}>
              编辑任务
            </div>

            <div style={{ display: "grid", gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, fontWeight: 900, color: COLORS.textMuted, marginBottom: 6, display: "block" }}>
                  标题
                </label>
                <input
                  type="text"
                  defaultValue={editingTask.title}
                  id="edit-title"
                  style={{
                    width: "100%",
                    height: 38,
                    borderRadius: 10,
                    border: `1px solid ${COLORS.inputBorder}`,
                    padding: "0 10px",
                    color: COLORS.inputText,
                    fontWeight: 800,
                  }}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 900, color: COLORS.textMuted, marginBottom: 6, display: "block" }}>
                    学科
                  </label>
                  <select
                    defaultValue={editingTask.subject}
                    id="edit-subject"
                    style={{
                      width: "100%",
                      height: 38,
                      borderRadius: 10,
                      border: `1px solid ${COLORS.inputBorder}`,
                      padding: "0 10px",
                      color: COLORS.inputText,
                      fontWeight: 900,
                      background: "white",
                    }}
                  >
                    {SUBJECT_OPTIONS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ fontSize: 12, fontWeight: 900, color: COLORS.textMuted, marginBottom: 6, display: "block" }}>
                    类型
                  </label>
                  <select
                    defaultValue={editingTask.type}
                    id="edit-type"
                    style={{
                      width: "100%",
                      height: 38,
                      borderRadius: 10,
                      border: `1px solid ${COLORS.inputBorder}`,
                      padding: "0 10px",
                      color: COLORS.inputText,
                      fontWeight: 900,
                      background: "white",
                    }}
                  >
                    {TYPE_OPTIONS.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 900, color: COLORS.textMuted, marginBottom: 6, display: "block" }}>
                    截止时间
                  </label>
                  <input
                    type="datetime-local"
                    defaultValue={editingTask.dueDate ? new Date(editingTask.dueDate).toISOString().slice(0, 16) : ""}
                    id="edit-dueDate"
                    style={{
                      width: "100%",
                      height: 38,
                      borderRadius: 10,
                      border: `1px solid ${COLORS.inputBorder}`,
                      padding: "0 10px",
                      color: COLORS.inputText,
                      fontWeight: 800,
                    }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: 12, fontWeight: 900, color: COLORS.textMuted, marginBottom: 6, display: "block" }}>
                    总分
                  </label>
                  <input
                    type="number"
                    defaultValue={editingTask.maxScore}
                    id="edit-maxScore"
                    min="0"
                    step="0.5"
                    style={{
                      width: "100%",
                      height: 38,
                      borderRadius: 10,
                      border: `1px solid ${COLORS.inputBorder}`,
                      padding: "0 10px",
                      color: COLORS.inputText,
                      fontWeight: 800,
                    }}
                  />
                </div>
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 900, color: COLORS.textMuted, marginBottom: 6, display: "block" }}>
                  描述
                </label>
                <textarea
                  defaultValue={editingTask.description || ""}
                  id="edit-description"
                  rows={2}
                  style={{
                    width: "100%",
                    borderRadius: 12,
                    border: `1px solid ${COLORS.inputBorder}`,
                    padding: 10,
                    resize: "vertical",
                    color: COLORS.inputText,
                    fontWeight: 700,
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 900, color: COLORS.textMuted, marginBottom: 6, display: "block" }}>
                  任务内容
                </label>
                <textarea
                  defaultValue={editingTask.content || ""}
                  id="edit-content"
                  rows={5}
                  style={{
                    width: "100%",
                    borderRadius: 12,
                    border: `1px solid ${COLORS.inputBorder}`,
                    padding: 10,
                    resize: "vertical",
                    color: COLORS.inputText,
                    fontWeight: 700,
                  }}
                />
              </div>

              <div>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 13,
                    fontWeight: 900,
                    color: COLORS.text,
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    defaultChecked={editingTask.requireSubmission === true}
                    id="edit-requireSubmission"
                    style={{ width: 16, height: 16, cursor: "pointer" }}
                  />
                  需要学生提交作业
                </label>
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 900, color: COLORS.textMuted, marginBottom: 6, display: "block" }}>
                  作业要求（支持 Markdown）
                </label>
                <textarea
                  defaultValue={editingTask.assignmentRequirement || ""}
                  id="edit-assignmentRequirement"
                  rows={5}
                  style={{
                    width: "100%",
                    borderRadius: 12,
                    border: `1px solid ${COLORS.inputBorder}`,
                    padding: 10,
                    resize: "vertical",
                    color: COLORS.inputText,
                    fontWeight: 700,
                    lineHeight: 1.6,
                  }}
                />
              </div>

              <div style={{ display: "grid", gap: 8 }}>
                <label style={{ fontSize: 12, fontWeight: 900, color: COLORS.textMuted, marginBottom: 2, display: "block" }}>
                  资源（链接 + 附件）
                </label>

                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <input
                    value={editLinkInput}
                    onChange={(e) => setEditLinkInput(e.target.value)}
                    placeholder="粘贴链接（例如 https://...）"
                    style={{
                      height: 38,
                      flex: 1,
                      borderRadius: 10,
                      border: `1px solid ${COLORS.inputBorder}`,
                      padding: "0 10px",
                      color: COLORS.inputText,
                      fontWeight: 800,
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addEditLink();
                      }
                    }}
                  />
                  <button
                    onClick={addEditLink}
                    style={{
                      height: 36,
                      padding: "0 14px",
                      borderRadius: 10,
                      border: `2px solid ${THEME.primary}`,
                      background: THEME.primarySoft15,
                      cursor: "pointer",
                      fontWeight: 900,
                      color: THEME.primary,
                    }}
                  >
                    添加链接
                  </button>
                </div>

                {editLinks.length > 0 && (
                  <div style={{ border: `1px solid ${COLORS.inputBorder}`, borderRadius: 12, padding: 10, display: "grid", gap: 8 }}>
                    {editLinks.map((u, idx) => (
                      <div key={`${u}-${idx}`} style={{ display: "flex", gap: 10, alignItems: "center", justifyContent: "space-between" }}>
                        <div
                          style={{
                            minWidth: 0,
                            fontWeight: 900,
                            color: COLORS.textStrong,
                            fontSize: 13,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                          title={u}
                        >
                          {u}
                        </div>
                        <button
                          onClick={() => removeEditLink(idx)}
                          style={{
                            height: 30,
                            padding: "0 10px",
                            borderRadius: 10,
                            border: "1px solid rgba(0,0,0,0.8)",
                            background: "white",
                            cursor: "pointer",
                            fontWeight: 900,
                            color: "black",
                          }}
                        >
                          删除
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                  <label
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                      height: 34,
                      padding: "0 12px",
                      borderRadius: 12,
                      border: `1px solid ${COLORS.inputBorder}`,
                      background: "white",
                      cursor: "pointer",
                      fontWeight: 900,
                      color: COLORS.textStrong,
                    }}
                  >
                    <input type="file" multiple onChange={(e) => uploadEditFiles(e.target.files)} style={{ display: "none" }} />
                    上传文件/图片
                  </label>
                  <span style={{ fontSize: 12, fontWeight: 800, color: COLORS.textMuted }}>
                    已上传：{editFiles.length} 个
                  </span>
                </div>

                {editFiles.length > 0 && (
                  <div style={{ border: `1px solid ${COLORS.inputBorder}`, borderRadius: 12, padding: 10, display: "grid", gap: 8 }}>
                    {editFiles.map((f, idx) => (
                      <div key={`${f.name}-${idx}`} style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontWeight: 900,
                              color: COLORS.textStrong,
                              fontSize: 13,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {f.name}
                          </div>
                          <div
                            style={{
                              fontWeight: 800,
                              color: COLORS.textMuted,
                              fontSize: 12,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {f.url ?? f.path ?? "（已上传）"}
                          </div>
                        </div>
                        <button
                          onClick={() => removeEditFile(idx)}
                          style={{
                            height: 30,
                            padding: "0 10px",
                            borderRadius: 10,
                            border: "1px solid rgba(0,0,0,0.8)",
                            background: "white",
                            cursor: "pointer",
                            fontWeight: 900,
                            color: "black",
                          }}
                        >
                          删除
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, marginTop: 20 }}>
              <button
                onClick={() => {
                  setShowEditModal(false);
                  setEditingTask(null);
                  setEditLinkInput("");
                  setEditLinks([]);
                  setEditFiles([]);
                }}
                style={{
                  height: 38,
                  padding: "0 20px",
                  borderRadius: 10,
                  border: `1px solid ${COLORS.border}`,
                  background: "white",
                  color: COLORS.text,
                  fontSize: 13,
                  fontWeight: 900,
                  cursor: "pointer",
                }}
              >
                取消
              </button>

              <button
                onClick={async () => {
                  const title = (document.getElementById("edit-title") as HTMLInputElement)?.value.trim();
                  const subject = (document.getElementById("edit-subject") as HTMLSelectElement)?.value;
                  const type = (document.getElementById("edit-type") as HTMLSelectElement)?.value;
                  const dueDateInput = (document.getElementById("edit-dueDate") as HTMLInputElement)?.value;
                  const maxScore = parseFloat((document.getElementById("edit-maxScore") as HTMLInputElement)?.value || "0");
                  const description = (document.getElementById("edit-description") as HTMLTextAreaElement)?.value.trim();
                  const content = (document.getElementById("edit-content") as HTMLTextAreaElement)?.value.trim();
                  const requireSubmission = !!(document.getElementById("edit-requireSubmission") as HTMLInputElement)?.checked;
                  const assignmentRequirement = (document.getElementById("edit-assignmentRequirement") as HTMLTextAreaElement)?.value.trim();
                  const resources = buildEditResourcesPayload();

                  if (!title) {
                    setErrMsg("标题不能为空");
                    return;
                  }

                  const dueDate = inputValueToISO(dueDateInput);

                  await updateTask(editingTask.id, {
                    title,
                    subject,
                    type,
                    dueDate,
                    maxScore,
                    description: description || null,
                    content: content || null,
                    requireSubmission,
                    assignmentRequirement: requireSubmission ? assignmentRequirement || null : null,
                    resources,
                  }, "任务已更新");

                  setShowEditModal(false);
                  setEditingTask(null);
                  setEditLinkInput("");
                  setEditLinks([]);
                  setEditFiles([]);
                }}
                disabled={submitting}
                style={{
                  height: 38,
                  padding: "0 24px",
                  borderRadius: 10,
                  border: "none",
                  background: THEME.primary,
                  color: "white",
                  fontSize: 13,
                  fontWeight: 900,
                  cursor: submitting ? "not-allowed" : "pointer",
                  opacity: submitting ? 0.6 : 1,
                }}
              >
                {submitting ? "保存中..." : "保存"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== Rubric管理Modal ==================== */}
      {showRubricModal && rubricTask && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: 20,
          }}
          onClick={() => setShowRubricModal(false)}
        >
          <div
            style={{
              background: "white",
              borderRadius: 16,
              padding: 0,
              width: "90%",
              maxWidth: 900,
              maxHeight: "90vh",
              overflow: "auto",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <RubricManager
              taskId={rubricTask.id}
              taskTitle={rubricTask.title}
              taskDescription={rubricTask.description || ""}
              totalPoints={rubricTask.maxScore}
              onClose={() => setShowRubricModal(false)}
              onSave={() => {
                setShowRubricModal(false);
                loadTasks(); // 重新加载任务列表
              }}
            />
          </div>
        </div>
      )}

    </div>
  );
}
