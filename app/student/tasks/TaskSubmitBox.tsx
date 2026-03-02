"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { TaskType } from "../data";
import { useUser } from "../UserProvider";
import GradeRing from "./GradeRing";
import { triggerStudentCelebration } from "../ui/CelebrationLayer";
import {
  clearLocalStatus,
  clearSubmissionTextLocal,
  deleteFileBlob,
  getLocalStatus,
  getSubmissionTextLocal,
  saveFileBlob,
  setLocalStatus,
  setSubmissionTextLocal,
} from "../submissions";

// 统一颜色主题（学生端深蓝色）
const THEME = {
  primary: "#1e3a8a",           // 深蓝
  primarySoft15: "rgba(30, 58, 138, 0.08)",
  primarySoft30: "rgba(30, 58, 138, 0.25)",
};

const COLORS = {
  textStrong: "#0f172a",
  text: "#334155",
  textMuted: "#64748b",
  border: "rgba(15, 23, 42, 0.10)",
  panel: "rgba(255, 255, 255, 0.9)",
  panelHover: "#f1f5f9",
  success: { bg: "rgba(22, 101, 52, 0.08)", border: "rgba(22, 101, 52, 0.25)", fg: "#166534" },
  warning: { bg: "rgba(217, 119, 6, 0.08)", border: "rgba(217, 119, 6, 0.25)", fg: "#92400e" },
  error: { bg: "rgba(153, 27, 27, 0.08)", border: "rgba(153, 27, 27, 0.25)", fg: "#991b1b" },
};

type Props = {
  taskId: string;
  taskType?: TaskType;
};

function fmtTime(ts: number) {
  const d = new Date(ts);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}`;
}

// Toast 提示组件
function Toast({ text, onClose }: { text: string; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 2200);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div
      style={{
        position: "fixed",
        right: 24,
        bottom: 24,
        background: "rgba(15, 23, 42, 0.95)",
        backdropFilter: "blur(20px)",
        color: "#ffffff",
        padding: "14px 18px",
        borderRadius: 12,
        boxShadow: "0 12px 40px rgba(0,0,0,0.3)",
        fontWeight: 900,
        fontSize: 14,
        zIndex: 9999,
        maxWidth: 360,
        border: "1px solid rgba(255, 255, 255, 0.1)",
      }}
    >
      {text}
    </div>
  );
}

// 确认对话框组件
function ConfirmDialog({
  open,
  title,
  desc,
  confirmText = "确认",
  cancelText = "取消",
  danger,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  desc?: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15, 23, 42, 0.75)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 9998,
        padding: 20,
      }}
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 480,
          maxWidth: "100%",
          background: "white",
          borderRadius: 20,
          border: `1px solid ${COLORS.border}`,
          boxShadow: "0 20px 60px rgba(15, 23, 42, 0.3)",
          padding: 24,
        }}
      >
        <div style={{ fontSize: 18, fontWeight: 950, color: COLORS.textStrong }}>{title}</div>
        {desc && (
          <div style={{ marginTop: 8, color: COLORS.text, fontWeight: 700, lineHeight: 1.6, fontSize: 14 }}>
            {desc}
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, marginTop: 20 }}>
          <button
            onClick={onCancel}
            style={{
              height: 40,
              padding: "0 20px",
              borderRadius: 10,
              border: `2px solid ${COLORS.border}`,
              background: "white",
              color: COLORS.text,
              fontSize: 14,
              fontWeight: 900,
              cursor: "pointer",
            }}
          >
            {cancelText}
          </button>

          <button
            onClick={onConfirm}
            style={{
              height: 40,
              padding: "0 20px",
              borderRadius: 10,
              border: "none",
              background: danger ? COLORS.error.fg : THEME.primary,
              color: "white",
              fontSize: 14,
              fontWeight: 900,
              cursor: "pointer",
              boxShadow: `0 4px 12px ${danger ? COLORS.error.fg : THEME.primary}40`,
            }}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function TaskSubmitBox({ taskId, taskType }: Props) {
  const { user } = useUser();
  const uid = user?.id ?? null;

  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  // 拍照相关
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // 数据库提交记录
  const [dbSubmissions, setDbSubmissions] = useState<any[]>([]);
  const [dbLoading, setDbLoading] = useState(true);

  // 加载本地草稿
  useEffect(() => {
    const draft = getSubmissionTextLocal(taskId);
    if (draft) setText(draft);
  }, [taskId]);

  // 加载数据库提交记录
  useEffect(() => {
    if (!uid) {
      setDbLoading(false);
      return;
    }

    let cancelled = false;

    async function load() {
      try {
        const res = await fetch(`/api/student/submissions?taskId=${taskId}&userId=${uid}`, {
          headers: uid ? { "x-user-id": uid } : {},
          cache: "no-store",
        });

        const data = await res.json().catch(() => null);
        if (!cancelled && data?.ok && data?.submissions) {
          setDbSubmissions(data.submissions);
        }
      } catch (err) {
        console.error("加载提交历史失败:", err);
      } finally {
        if (!cancelled) setDbLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [taskId, uid]);

  // 保存草稿
  const saveDraft = () => {
    setSubmissionTextLocal(taskId, text);
    files.forEach((f) => saveFileBlob(taskId, f));
    setToast("草稿已保存到本地");
  };

  // 提交到数据库
  const submitNow = async () => {
    if (!uid) {
      setToast("请先登录");
      return;
    }

    if (!text.trim() && files.length === 0) {
      setToast("请至少填写内容或上传文件");
      return;
    }

    setIsSubmitting(true);

    try {
      // 上传文件（如果有）
      const uploadedFiles: any[] = [];
      for (const file of files) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("userId", uid);

        const uploadRes = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });

        if (uploadRes.ok) {
          const uploadData = await uploadRes.json();
          if (uploadData.file) {
            uploadedFiles.push(uploadData.file);
          }
        } else {
          console.error("文件上传失败:", file.name, await uploadRes.text());
        }
      }

      // 提交记录
      const res = await fetch("/api/student/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(uid ? { "x-user-id": uid } : {}),
        },
        body: JSON.stringify({
          taskId,
          textContent: text.trim(),
          files: uploadedFiles,
        }),
      });

      if (res.ok) {
        // 清空表单
        setText("");
        setFiles([]);
        clearSubmissionTextLocal(taskId);

        setToast("提交成功！");
        triggerStudentCelebration();

        // 重新加载数据库记录
        const loadRes = await fetch(`/api/student/submissions?taskId=${taskId}&userId=${uid}`, {
          headers: uid ? { "x-user-id": uid } : {},
          cache: "no-store",
        });
        const loadData = await loadRes.json().catch(() => null);
        if (loadData?.ok && loadData?.submissions) {
          setDbSubmissions(loadData.submissions);
        }
      } else {
        const errorText = await res.text();
        setToast(`提交失败：${errorText || "未知错误"}`);
      }
    } catch (error) {
      console.error("提交失败:", error);
      setToast("网络错误");
    } finally {
      setIsSubmitting(false);
    }
  };

  // 文件选择
  const onPickFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const newFiles = Array.from(e.target.files);
    setFiles((prev) => [...prev, ...newFiles]);
  };

  // 打开拍照
  const openCamera = useCallback(async () => {
    // 检查是否支持 getUserMedia
    if (!navigator.mediaDevices?.getUserMedia) {
      // 不支持则用 file input fallback（移动端也会弹出相机）
      cameraInputRef.current?.click();
      return;
    }
    setCameraOpen(true);
    setCapturedImage(null);
    setCameraReady(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => setCameraReady(true);
      }
    } catch {
      // 用户拒绝或不支持，关闭弹窗，使用 file input
      setCameraOpen(false);
      cameraInputRef.current?.click();
    }
  }, []);

  // 关闭相机
  const closeCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
    setCapturedImage(null);
    setCameraReady(false);
  }, []);

  // 拍照
  const takePhoto = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    setCapturedImage(canvas.toDataURL("image/jpeg", 0.9));
  }, []);

  // 确认使用拍摄的照片
  const confirmPhoto = useCallback(() => {
    if (!capturedImage) return;
    // dataURL → File
    const arr = capturedImage.split(",");
    const bstr = atob(arr[1]);
    const n = bstr.length;
    const u8 = new Uint8Array(n);
    for (let i = 0; i < n; i++) u8[i] = bstr.charCodeAt(i);
    const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const file = new File([u8], `拍照_${ts}.jpg`, { type: "image/jpeg" });
    setFiles((prev) => [...prev, file]);
    closeCamera();
    setToast("已添加拍摄的照片");
  }, [capturedImage, closeCamera]);

  // 清理相机（组件卸载时）
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // 重置所有
  const resetAll = async () => {
    setText("");
    setFiles([]);
    clearSubmissionTextLocal(taskId);
    clearLocalStatus(taskId);
    setToast("已重置本地草稿");
  };

  const canSubmit = !isSubmitting && (text.trim().length > 0 || files.length > 0);

  // 最新提交状态
  const latestSubmission = dbSubmissions[0];
  const isGraded = latestSubmission?.status === "graded";
  const needsResubmit = latestSubmission?.needsResubmit;

  return (
    <div>
      {/* 提交状态卡片 */}
      <div
        style={{
          background: "rgba(255, 255, 255, 0.9)",
          backdropFilter: "blur(20px)",
          borderRadius: 16,
          padding: 20,
          border: `1px solid ${COLORS.border}`,
          boxShadow: "0 8px 32px rgba(15, 23, 42, 0.08)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div style={{ fontSize: 18, fontWeight: 950, color: COLORS.textStrong }}>
            提交作业
          </div>
          {dbSubmissions.length > 0 && (
            <div style={{ fontSize: 13, fontWeight: 900, color: COLORS.textMuted }}>
              已提交 {dbSubmissions.length} 次
            </div>
          )}
        </div>

        {/* 已批改且不需要重交 */}
        {isGraded && !needsResubmit ? (
          <div
            style={{
              padding: 16,
              background: COLORS.panel,
              backdropFilter: "blur(20px)",
              borderRadius: 12,
              border: `1px solid ${COLORS.border}`,
              boxShadow: "0 12px 40px rgba(15, 23, 42, 0.08)",
            }}
          >
            <div style={{ fontSize: 16, fontWeight: 950, color: COLORS.textStrong, marginBottom: 12 }}>
              任务已完成并评分
            </div>
            <div style={{ fontSize: 13, fontWeight: 700, color: COLORS.text, marginBottom: 16 }}>
              此任务已经完成批改，无需再次提交。如果老师要求重新提交，会在评语中标记"需要重做"。
            </div>

            {/* 显示分数和评语 */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "auto 1fr",
                gap: 16,
                alignItems: "center",
              }}
            >
              <GradeRing
                score={latestSubmission.score || 0}
                outOf={latestSubmission.maxScore > 0 ? latestSubmission.maxScore : 100}
                size={72}
              />

              <div>
                <div style={{ fontSize: 14, fontWeight: 950, color: COLORS.textStrong, marginBottom: 4 }}>
                  教师评语
                </div>
                <div style={{ fontSize: 13, fontWeight: 700, color: COLORS.text }} className="markdown-content">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {latestSubmission.feedback || "暂无评语"}
                  </ReactMarkdown>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* 需要重交提示 */}
            {needsResubmit && (
              <div
                style={{
                  background: COLORS.error.bg,
                  border: `2px solid ${COLORS.error.border}`,
                  borderRadius: 12,
                  padding: 16,
                  marginBottom: 16,
                  backdropFilter: "blur(20px)",
                  boxShadow: "0 12px 40px rgba(15, 23, 42, 0.08)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
                  <div style={{ fontSize: 24 }}>!</div>
                  <div style={{ fontSize: 15, fontWeight: 950, color: COLORS.error.fg }}>
                    老师要求重新提交
                  </div>
                </div>

                {latestSubmission.feedback && (
                  <div
                    style={{
                      marginTop: 12,
                      padding: 12,
                      background: "rgba(255, 255, 255, 0.7)",
                      backdropFilter: "blur(10px)",
                      borderRadius: 8,
                    }}
                  >
                    <div style={{ fontSize: 12, fontWeight: 900, color: COLORS.textMuted, marginBottom: 4 }}>
                      教师反馈：
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: COLORS.text }} className="markdown-content">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {latestSubmission.feedback}
                      </ReactMarkdown>
                    </div>
                  </div>
                )}

                {latestSubmission.score !== null && (
                  <div style={{ marginTop: 12, fontSize: 13, fontWeight: 900, color: COLORS.error.fg }}>
                    当前得分：{latestSubmission.score} / {latestSubmission.maxScore > 0 ? latestSubmission.maxScore : 100}
                  </div>
                )}
              </div>
            )}

            {/* 提交表单 */}
            <div>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={needsResubmit ? "根据老师的反馈重新完成作业..." : "在这里填写你的答案或完成证明…"}
                rows={7}
                style={{
                  width: "100%",
                  minHeight: 180,
                  borderRadius: 12,
                  border: `2px solid ${COLORS.border}`,
                  padding: 14,
                  fontSize: 14,
                  fontWeight: 700,
                  lineHeight: 1.6,
                  resize: "vertical",
                }}
              />
            </div>

            {/* 已选文件列表 */}
            {files.length > 0 && (
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 900, color: COLORS.textMuted, marginBottom: 8 }}>
                  待上传文件：
                </div>
                <div style={{ display: "grid", gap: 8 }}>
                  {files.map((f, idx) => (
                    <div
                      key={`file-${idx}`}
                      style={{
                        border: `1px solid ${COLORS.border}`,
                        borderRadius: 10,
                        padding: 12,
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        background: COLORS.panel,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 900, color: COLORS.textStrong, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {f.name}
                        </div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: COLORS.textMuted, marginTop: 2 }}>
                          {(f.size / 1024).toFixed(1)} KB
                        </div>
                      </div>
                      <button
                        onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                        style={{
                          padding: "6px 12px",
                          borderRadius: 8,
                          border: `1px solid ${COLORS.border}`,
                          background: "white",
                          color: COLORS.text,
                          fontSize: 12,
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
            )}

            {/* 操作按钮 */}
            <div style={{ marginTop: 16, display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button
                  onClick={saveDraft}
                  style={{
                    height: 40,
                    padding: "0 18px",
                    borderRadius: 10,
                    border: `2px solid ${COLORS.border}`,
                    background: "white",
                    color: COLORS.text,
                    fontSize: 13,
                    fontWeight: 900,
                    cursor: "pointer",
                  }}
                >
                  保存草稿
                </button>

                <button
                  onClick={submitNow}
                  disabled={!canSubmit}
                  className={undefined}
                  style={{
                    height: 40,
                    padding: "0 24px",
                    borderRadius: 10,
                    border: "none",
                    background: canSubmit ? THEME.primary : COLORS.border,
                    color: canSubmit ? "white" : COLORS.textMuted,
                    fontSize: 13,
                    fontWeight: 900,
                    cursor: canSubmit ? "pointer" : "not-allowed",
                    boxShadow: canSubmit ? `0 4px 12px ${THEME.primary}40` : "none",
                  }}
                >
                  {isSubmitting ? "提交中…" : needsResubmit ? "重新提交" : "提交"}
                </button>

                <label
                  style={{
                    height: 40,
                    padding: "0 18px",
                    borderRadius: 10,
                    border: `2px solid ${COLORS.border}`,
                    background: "white",
                    color: COLORS.text,
                    fontSize: 13,
                    fontWeight: 900,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  上传文件
                  <input
                    type="file"
                    multiple
                    accept="image/*,.pdf,.doc,.docx"
                    onChange={onPickFiles}
                    style={{ display: "none" }}
                  />
                </label>

                <button
                  onClick={openCamera}
                  style={{
                    height: 40,
                    padding: "0 18px",
                    borderRadius: 10,
                    border: `2px solid ${COLORS.border}`,
                    background: "white",
                    color: COLORS.text,
                    fontSize: 13,
                    fontWeight: 900,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                    <circle cx="12" cy="13" r="4"/>
                  </svg>
                  拍照上传
                </button>
                {/* 移动端 fallback input */}
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={onPickFiles}
                  style={{ display: "none" }}
                />
              </div>

              <button
                onClick={() => setConfirmResetOpen(true)}
                style={{
                  height: 40,
                  padding: "0 18px",
                  borderRadius: 10,
                  border: `1px solid ${COLORS.error.border}`,
                  background: COLORS.error.bg,
                  color: COLORS.error.fg,
                  fontSize: 13,
                  fontWeight: 900,
                  cursor: "pointer",
                }}
              >
                重置草稿
              </button>
            </div>
          </>
        )}
      </div>

      {/* 拍照弹窗 */}
      {cameraOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.85)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9998,
            padding: 16,
          }}
          onClick={closeCamera}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 640,
              background: "#0f172a",
              borderRadius: 20,
              overflow: "hidden",
              boxShadow: "0 20px 60px rgba(0, 0, 0, 0.5)",
            }}
          >
            {/* 标题栏 */}
            <div style={{ padding: "14px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ fontSize: 16, fontWeight: 950, color: "#fff" }}>拍照上传</div>
              <button
                onClick={closeCamera}
                style={{ background: "none", border: "none", color: "#9ca3af", fontSize: 22, cursor: "pointer", padding: 4 }}
              >
                ✕
              </button>
            </div>

            {/* 相机预览 / 拍摄结果 */}
            <div style={{ position: "relative", background: "#000", aspectRatio: "4/3" }}>
              {capturedImage ? (
                <img src={capturedImage} alt="preview" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
              ) : (
                <>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                  {!cameraReady && (
                    <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#9ca3af", fontSize: 14, fontWeight: 700 }}>
                      正在启动相机...
                    </div>
                  )}
                </>
              )}
            </div>

            {/* 按钮区 */}
            <div style={{ padding: 16, display: "flex", justifyContent: "center", gap: 16 }}>
              {capturedImage ? (
                <>
                  <button
                    onClick={() => setCapturedImage(null)}
                    style={{
                      height: 44,
                      padding: "0 24px",
                      borderRadius: 12,
                      border: "1px solid rgba(255,255,255,0.2)",
                      background: "transparent",
                      color: "#fff",
                      fontSize: 14,
                      fontWeight: 900,
                      cursor: "pointer",
                    }}
                  >
                    重拍
                  </button>
                  <button
                    onClick={confirmPhoto}
                    style={{
                      height: 44,
                      padding: "0 28px",
                      borderRadius: 12,
                      border: "none",
                      background: THEME.primary,
                      color: "#fff",
                      fontSize: 14,
                      fontWeight: 900,
                      cursor: "pointer",
                      boxShadow: `0 4px 12px ${THEME.primary}60`,
                    }}
                  >
                    使用照片
                  </button>
                </>
              ) : (
                <button
                  onClick={takePhoto}
                  disabled={!cameraReady}
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: "50%",
                    border: "4px solid rgba(255,255,255,0.8)",
                    background: cameraReady ? "#fff" : "rgba(255,255,255,0.3)",
                    cursor: cameraReady ? "pointer" : "wait",
                    transition: "transform 0.1s",
                  }}
                  onMouseDown={(e) => { if (cameraReady) (e.target as HTMLElement).style.transform = "scale(0.9)"; }}
                  onMouseUp={(e) => { (e.target as HTMLElement).style.transform = "scale(1)"; }}
                />
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmResetOpen}
        title="确认重置？"
        desc="这只会清空本地草稿，不会删除已提交到数据库的记录。"
        confirmText="确认重置"
        cancelText="取消"
        danger
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          setConfirmResetOpen(false);
          void resetAll();
        }}
      />

      {toast && <Toast text={toast} onClose={() => setToast(null)} />}
    </div>
  );
}
