"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import MarkdownEditor from "@/components/MarkdownEditor";
import FileUploader from "@/components/FileUploader";

type FileInfo = {
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
};

type ClassOption = {
  id: string;
  name: string;
};

type TeacherOption = {
  id: string;
  email: string;
  name: string | null;
  roles: string[];
  classes: ClassOption[];
};

type Props = {
  mode: "create" | "edit";
  basePath: string; // e.g. "/teacher/announcements"
  initialData?: {
    id?: string;
    title?: string;
    content?: string;
    type?: string;
    classIds?: string[];
    teacherIds?: string[];
    isPinned?: boolean;
    attachments?: FileInfo[];
  };
  classes: ClassOption[];
  userRole: string; // "task_teacher" | "in_class_teacher" | "student"
  primaryColor?: string; // 主题色，默认蓝色
};

const BASE_COLORS = {
  textStrong: "#0f172a",
  text: "#334155",
  textMuted: "#64748b",
  border: "#e2e8f0",
  bg: "#ffffff",
  bgMuted: "#f8fafc",
  danger: "#dc2626",
};

export default function AnnouncementForm({
  mode,
  basePath,
  initialData,
  classes,
  userRole,
  primaryColor = "#1e3a8a", // 默认蓝色
}: Props) {
  const router = useRouter();

  // 动态颜色配置
  const COLORS = {
    ...BASE_COLORS,
    primary: primaryColor,
  };
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 表单状态
  const [title, setTitle] = useState(initialData?.title || "");
  const [content, setContent] = useState(initialData?.content || "");
  const [type, setType] = useState(initialData?.type || "class");
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>(
    initialData?.classIds || []
  );
  const [selectedTeacherIds, setSelectedTeacherIds] = useState<string[]>(
    initialData?.teacherIds || []
  );
  const [isPinned, setIsPinned] = useState(initialData?.isPinned || false);
  const [attachments, setAttachments] = useState<FileInfo[]>(
    initialData?.attachments || []
  );

  // 教师列表（用于内部公告）
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [teacherSearch, setTeacherSearch] = useState("");
  const [loadingTeachers, setLoadingTeachers] = useState(false);

  // 加载教师列表
  useEffect(() => {
    if (type === "teacher_internal") {
      loadTeachers();
    }
  }, [type, selectedClassIds]);

  const loadTeachers = async () => {
    setLoadingTeachers(true);
    try {
      const params = new URLSearchParams();
      if (selectedClassIds.length > 0) {
        params.set("classIds", selectedClassIds.join(","));
      }
      if (teacherSearch) {
        params.set("search", teacherSearch);
      }

      const res = await fetch(`/api/teachers/by-classes?${params}`);
      const data = await res.json();

      if (data.ok) {
        setTeachers(data.teachers);
      }
    } catch (err) {
      console.error("加载教师列表失败:", err);
    } finally {
      setLoadingTeachers(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // 验证
    if (!title.trim()) {
      setError("请输入标题");
      return;
    }
    if (!content.trim()) {
      setError("请输入内容");
      return;
    }
    if (type === "class" && selectedClassIds.length === 0) {
      setError("请选择至少一个班级");
      return;
    }
    if (type === "teacher_internal" && selectedTeacherIds.length === 0) {
      setError("请选择至少一个教师");
      return;
    }

    setLoading(true);
    try {
      const url =
        mode === "create"
          ? "/api/announcements"
          : `/api/announcements/${initialData?.id}`;

      const res = await fetch(url, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          content,
          type,
          classIds: type === "class" ? selectedClassIds : undefined,
          teacherIds: type === "teacher_internal" ? selectedTeacherIds : undefined,
          isPinned,
          attachments,
        }),
      });

      const data = await res.json();

      if (!data.ok) {
        setError(data.error || "操作失败");
        return;
      }

      router.push(basePath);
      router.refresh();
    } catch (err) {
      setError("操作失败，请重试");
    } finally {
      setLoading(false);
    }
  };

  const toggleClass = (classId: string) => {
    setSelectedClassIds((prev) =>
      prev.includes(classId)
        ? prev.filter((id) => id !== classId)
        : [...prev, classId]
    );
  };

  const toggleTeacher = (teacherId: string) => {
    setSelectedTeacherIds((prev) =>
      prev.includes(teacherId)
        ? prev.filter((id) => id !== teacherId)
        : [...prev, teacherId]
    );
  };

  // 学生只能发布班级公告
  const canUseTeacherInternal = userRole !== "student";

  return (
    <form onSubmit={handleSubmit}>
      {error && (
        <div
          style={{
            marginBottom: 16,
            padding: 12,
            borderRadius: 8,
            background: "#fef2f2",
            color: COLORS.danger,
            fontSize: 14,
          }}
        >
          {error}
        </div>
      )}

      {/* 公告类型 */}
      {mode === "create" && canUseTeacherInternal && (
        <div style={{ marginBottom: 24 }}>
          <label style={labelStyle}>公告类型</label>
          <div style={{ display: "flex", gap: 12 }}>
            <TypeButton
              selected={type === "class"}
              onClick={() => setType("class")}
              primaryColor={COLORS.primary}
            >
              📢 班级公告
              <span style={{ fontSize: 12, color: COLORS.textMuted }}>
                发送给班级内的学生和教师
              </span>
            </TypeButton>
            <TypeButton
              selected={type === "teacher_internal"}
              onClick={() => setType("teacher_internal")}
              primaryColor={COLORS.primary}
            >
              🔒 教师内部
              <span style={{ fontSize: 12, color: COLORS.textMuted }}>
                仅发送给选定的教师
              </span>
            </TypeButton>
          </div>
        </div>
      )}

      {/* 选择班级 */}
      {type === "class" && (
        <div style={{ marginBottom: 24 }}>
          <label style={labelStyle}>选择班级 *</label>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
              padding: 12,
              border: `1px solid ${COLORS.border}`,
              borderRadius: 8,
              background: COLORS.bgMuted,
            }}
          >
            {classes.length === 0 ? (
              <div style={{ color: COLORS.textMuted, fontSize: 14 }}>
                暂无可用班级
              </div>
            ) : (
              classes.map((cls) => (
                <label
                  key={cls.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "8px 12px",
                    borderRadius: 8,
                    border: `1px solid ${
                      selectedClassIds.includes(cls.id)
                        ? COLORS.primary
                        : COLORS.border
                    }`,
                    background: selectedClassIds.includes(cls.id)
                      ? "#e0e7ff"
                      : COLORS.bg,
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selectedClassIds.includes(cls.id)}
                    onChange={() => toggleClass(cls.id)}
                    style={{ accentColor: COLORS.primary }}
                  />
                  <span style={{ fontWeight: 600, color: COLORS.textStrong }}>
                    {cls.name}
                  </span>
                </label>
              ))
            )}
          </div>
        </div>
      )}

      {/* 选择教师（内部公告） */}
      {type === "teacher_internal" && (
        <div style={{ marginBottom: 24 }}>
          <label style={labelStyle}>选择教师 *</label>
          <div style={{ marginBottom: 8 }}>
            <input
              type="text"
              placeholder="搜索教师..."
              value={teacherSearch}
              onChange={(e) => setTeacherSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  loadTeachers();
                }
              }}
              style={inputStyle}
            />
          </div>
          <div
            style={{
              maxHeight: 200,
              overflowY: "auto",
              padding: 12,
              border: `1px solid ${COLORS.border}`,
              borderRadius: 8,
              background: COLORS.bgMuted,
            }}
          >
            {loadingTeachers ? (
              <div style={{ color: COLORS.textMuted, fontSize: 14 }}>
                加载中...
              </div>
            ) : teachers.length === 0 ? (
              <div style={{ color: COLORS.textMuted, fontSize: 14 }}>
                暂无可选教师
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {teachers.map((teacher) => (
                  <label
                    key={teacher.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      padding: "8px 12px",
                      borderRadius: 8,
                      border: `1px solid ${
                        selectedTeacherIds.includes(teacher.id)
                          ? COLORS.primary
                          : COLORS.border
                      }`,
                      background: selectedTeacherIds.includes(teacher.id)
                        ? "#e0e7ff"
                        : COLORS.bg,
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={selectedTeacherIds.includes(teacher.id)}
                      onChange={() => toggleTeacher(teacher.id)}
                      style={{ accentColor: COLORS.primary }}
                    />
                    <div>
                      <div style={{ fontWeight: 600, color: COLORS.textStrong }}>
                        {teacher.name || teacher.email}
                      </div>
                      <div style={{ fontSize: 12, color: COLORS.textMuted }}>
                        {teacher.roles.includes("task_teacher")
                          ? "任务教师"
                          : "随堂教师"}
                        {teacher.classes.length > 0 &&
                          ` · ${teacher.classes.map((c) => c.name).join(", ")}`}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 标题 */}
      <div style={{ marginBottom: 24 }}>
        <label style={labelStyle}>标题 *</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="输入公告标题"
          maxLength={100}
          style={inputStyle}
        />
      </div>

      {/* 内容 */}
      <div style={{ marginBottom: 24 }}>
        <label style={labelStyle}>内容 *</label>
        <MarkdownEditor
          value={content}
          onChange={setContent}
          minHeight={250}
        />
      </div>

      {/* 附件 */}
      <div style={{ marginBottom: 24 }}>
        <label style={labelStyle}>附件</label>
        <FileUploader files={attachments} onFilesChange={setAttachments} />
      </div>

      {/* 置顶 */}
      <div style={{ marginBottom: 24 }}>
        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            cursor: "pointer",
          }}
        >
          <input
            type="checkbox"
            checked={isPinned}
            onChange={(e) => setIsPinned(e.target.checked)}
            style={{ width: 18, height: 18, accentColor: COLORS.primary }}
          />
          <span style={{ fontWeight: 600, color: COLORS.textStrong }}>
            置顶此公告
          </span>
        </label>
      </div>

      {/* 提交按钮 */}
      <div style={{ display: "flex", gap: 12 }}>
        <button
          type="submit"
          disabled={loading}
          style={{
            padding: "12px 24px",
            borderRadius: 8,
            border: "none",
            background: loading ? COLORS.textMuted : COLORS.primary,
            color: "#fff",
            fontSize: 14,
            fontWeight: 700,
            cursor: loading ? "wait" : "pointer",
          }}
        >
          {loading
            ? "处理中..."
            : mode === "create"
            ? "发布公告"
            : "保存修改"}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          style={{
            padding: "12px 24px",
            borderRadius: 8,
            border: `1px solid ${COLORS.border}`,
            background: "transparent",
            color: COLORS.text,
            fontSize: 14,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          取消
        </button>
      </div>
    </form>
  );
}

function TypeButton({
  selected,
  onClick,
  children,
  primaryColor,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  primaryColor: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        flex: 1,
        padding: 16,
        borderRadius: 8,
        border: `2px solid ${selected ? primaryColor : BASE_COLORS.border}`,
        background: selected ? "#e0e7ff" : BASE_COLORS.bg,
        color: BASE_COLORS.textStrong,
        fontSize: 14,
        fontWeight: 700,
        cursor: "pointer",
        display: "flex",
        flexDirection: "column",
        gap: 4,
        textAlign: "left",
      }}
    >
      {children}
    </button>
  );
}

const labelStyle = {
  display: "block",
  fontSize: 14,
  fontWeight: 700,
  color: BASE_COLORS.textStrong,
  marginBottom: 8,
};

const inputStyle = {
  width: "100%",
  padding: "10px 14px",
  borderRadius: 8,
  border: `1px solid ${BASE_COLORS.border}`,
  fontSize: 14,
  color: BASE_COLORS.text,
  outline: "none",
};
