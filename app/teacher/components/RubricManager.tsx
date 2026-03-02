"use client";

import { useState, useEffect } from "react";
import type { RubricData, RubricDimension, RubricLevel } from "@/lib/ai-grading/types";

interface RubricManagerProps {
  taskId: string;
  taskTitle: string;
  taskDescription: string;
  totalPoints: number;
  onSave?: (rubric: RubricData) => void;
  onClose?: () => void;
  onDescriptionUpdate?: (description: string) => void; // 允许更新任务描述
}

export default function RubricManager({
  taskId,
  taskTitle,
  taskDescription,
  totalPoints,
  onSave,
  onClose,
  onDescriptionUpdate,
}: RubricManagerProps) {
  const [rubric, setRubric] = useState<RubricData | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 任务描述状态
  const [localDescription, setLocalDescription] = useState(taskDescription);
  const [uploadingPdf, setUploadingPdf] = useState(false);

  // 对话框状态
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

  const [messageDialog, setMessageDialog] = useState<{
    show: boolean;
    title: string;
    message: string;
    type: "success" | "error" | "info";
  }>({
    show: false,
    title: "",
    message: "",
    type: "info",
  });

  // 加载现有Rubric
  useEffect(() => {
    loadRubric();
  }, [taskId]);

  const loadRubric = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/rubrics?taskId=${taskId}`);
      const data = await res.json();

      if (data.ok && data.rubric) {
        setRubric(data.rubric);
      } else {
        setRubric(null);
      }
    } catch (err: any) {
      console.error("加载Rubric失败:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // 上传PDF并提取文本
  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setMessageDialog({
        show: true,
        title: "文件格式错误",
        message: "请上传PDF文件",
        type: "error",
      });
      return;
    }

    setUploadingPdf(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/teacher/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();

      if (!data.ok) {
        throw new Error(data.error || "上传失败");
      }

      // 使用附件提取工具提取PDF文本
      const extractRes = await fetch('/api/ai/extract-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: data.file.filename,
          filepath: data.file.filepath,
        }),
      });

      const extractData = await extractRes.json();

      if (extractData.ok && extractData.content) {
        setLocalDescription(extractData.content);
        if (onDescriptionUpdate) {
          onDescriptionUpdate(extractData.content);
        }
        setMessageDialog({
          show: true,
          title: "提取成功",
          message: "PDF文本提取成功!请检查并编辑任务描述",
          type: "success",
        });
      } else {
        throw new Error(extractData.error || "文本提取失败");
      }
    } catch (err: any) {
      console.error("PDF上传失败:", err);
      setMessageDialog({
        show: true,
        title: "上传失败",
        message: `PDF处理失败: ${err.message}`,
        type: "error",
      });
    } finally {
      setUploadingPdf(false);
      e.target.value = ''; // 清空input
    }
  };

  // AI生成Rubric
  const handleGenerate = async () => {
    if (!taskTitle || !localDescription.trim()) {
      setMessageDialog({
        show: true,
        title: "信息不完整",
        message: "请先填写任务标题和描述!\n\n提示:描述应包含作业的具体要求、题目内容等,这样AI才能生成准确的评分标准。",
        type: "info",
      });
      return;
    }

    if (rubric) {
      setConfirmDialog({
        show: true,
        title: "确认重新生成",
        message: "已有评分标准,确定要重新生成吗?",
        confirmText: "重新生成",
        confirmColor: "#166534",
        onConfirm: () => performGenerate(),
      });
      return;
    }

    performGenerate();
  };

  const performGenerate = async () => {

    try {
      setGenerating(true);
      setError(null);

      const res = await fetch("/api/ai/generate-rubric", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskTitle,
          taskDescription: localDescription,
          totalPoints,
          subject: "通用", // 可以从任务获取
          gradeLevel: "中学",
        }),
      });

      const data = await res.json();

      if (!data.ok) {
        throw new Error(data.error || "生成失败");
      }

      setRubric(data.rubric);
      setMessageDialog({
        show: true,
        title: "AI生成成功",
        message: `用时${Math.round(data.metadata.processingTime / 1000)}秒`,
        type: "success",
      });
    } catch (err: any) {
      console.error("生成Rubric失败:", err);
      setError(err.message);
      setMessageDialog({
        show: true,
        title: "生成失败",
        message: err.message,
        type: "error",
      });
    } finally {
      setGenerating(false);
    }
  };

  // 保存Rubric
  const handleSave = async () => {
    if (!rubric) {
      setMessageDialog({
        show: true,
        title: "无法保存",
        message: "没有可保存的评分标准",
        type: "error",
      });
      return;
    }

    // 验证总分
    const actualTotal = rubric.dimensions.reduce((sum, dim) => sum + dim.points, 0);
    if (actualTotal !== totalPoints) {
      setMessageDialog({
        show: true,
        title: "总分不匹配",
        message: `评分标准总分(${actualTotal})必须等于任务总分(${totalPoints})`,
        type: "error",
      });
      return;
    }

    try {
      setSaving(true);
      setError(null);

      const res = await fetch("/api/rubrics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          taskId,
          rubricData: rubric,
          aiGenerated: true,
        }),
      });

      const data = await res.json();

      if (!data.ok) {
        throw new Error(data.error || "保存失败");
      }

      setMessageDialog({
        show: true,
        title: "保存成功",
        message: data.message,
        type: "success",
      });
      if (onSave) onSave(rubric);
    } catch (err: any) {
      console.error("保存Rubric失败:", err);
      setError(err.message);
      setMessageDialog({
        show: true,
        title: "保存失败",
        message: err.message,
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  // 添加新维度
  const handleAddDimension = () => {
    const newDim: RubricDimension = {
      name: "新维度",
      points: 10,
      description: "请填写评分说明",
      levels: [
        { points: 10, label: "优秀", criteria: "达到优秀标准" },
        { points: 7, label: "良好", criteria: "达到良好标准" },
        { points: 5, label: "及格", criteria: "达到及格标准" },
        { points: 3, label: "不及格", criteria: "未达到标准" },
      ],
    };

    setRubric((prev) => ({
      dimensions: [...(prev?.dimensions || []), newDim],
      totalPoints: prev?.totalPoints || totalPoints,
    }));
  };

  // 删除维度
  const handleDeleteDimension = (index: number) => {
    setConfirmDialog({
      show: true,
      title: "确认删除",
      message: "确定删除此维度?",
      confirmText: "删除",
      confirmColor: "#dc2626",
      onConfirm: () => {
        setRubric((prev) => {
          if (!prev) return null;
          const newDims = prev.dimensions.filter((_, i) => i !== index);
          return {
            ...prev,
            dimensions: newDims,
          };
        });
      },
    });
  };

  // 更新维度
  const handleUpdateDimension = (index: number, updates: Partial<RubricDimension>) => {
    setRubric((prev) => {
      if (!prev) return null;
      const newDims = [...prev.dimensions];
      newDims[index] = { ...newDims[index], ...updates };
      return {
        ...prev,
        dimensions: newDims,
      };
    });
  };

  // 更新等级
  const handleUpdateLevel = (dimIndex: number, levelIndex: number, updates: Partial<RubricLevel>) => {
    setRubric((prev) => {
      if (!prev) return null;
      const newDims = [...prev.dimensions];
      newDims[dimIndex].levels[levelIndex] = {
        ...newDims[dimIndex].levels[levelIndex],
        ...updates,
      };
      return {
        ...prev,
        dimensions: newDims,
      };
    });
  };

  if (loading) {
    return (
      <div style={{ padding: 40, textAlign: "center", color: "#64748b" }}>
        加载中...
      </div>
    );
  }

  const actualTotal = rubric?.dimensions.reduce((sum, dim) => sum + dim.points, 0) || 0;
  const isValidTotal = actualTotal === totalPoints;

  return (
    <div style={{ padding: 24 }}>
      {/* 顶部操作栏 */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 24,
        }}
      >
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 900, color: "#0f172a", margin: 0 }}>
            评分标准 (Rubric)
          </h2>
          <p style={{ fontSize: 13, color: "#64748b", margin: "4px 0 0 0" }}>
            任务总分: {totalPoints}分
            {rubric && (
              <span
                style={{
                  marginLeft: 8,
                  color: isValidTotal ? "#10b981" : "#ef4444",
                  fontWeight: 700,
                }}
              >
                当前总分: {actualTotal}分 {!isValidTotal && "⚠️ 总分不匹配"}
              </span>
            )}
          </p>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          {!rubric && (
            <button
              onClick={handleGenerate}
              disabled={generating}
              style={{
                padding: "10px 18px",
                background: generating ? "#94a3b8" : "#166534",
                color: "white",
                border: "none",
                borderRadius: 8,
                fontWeight: 900,
                fontSize: 13,
                cursor: generating ? "not-allowed" : "pointer",
              }}
            >
              {generating ? "AI生成中..." : "AI生成评分标准"}
            </button>
          )}

          {rubric && (
            <>
              <button
                onClick={handleGenerate}
                disabled={generating}
                style={{
                  padding: "10px 18px",
                  background: "white",
                  color: "#166534",
                  border: "1px solid #166534",
                  borderRadius: 8,
                  fontWeight: 900,
                  fontSize: 13,
                  cursor: generating ? "not-allowed" : "pointer",
                }}
              >
                {generating ? "重新生成中..." : "重新生成"}
              </button>

              <button
                onClick={handleAddDimension}
                style={{
                  padding: "10px 18px",
                  background: "#f8fafc",
                  color: "#0f172a",
                  border: "1px solid #e2e8f0",
                  borderRadius: 8,
                  fontWeight: 900,
                  fontSize: 13,
                  cursor: "pointer",
                }}
              >
                + 添加维度
              </button>

              <button
                onClick={handleSave}
                disabled={saving || !isValidTotal}
                style={{
                  padding: "10px 18px",
                  background: saving || !isValidTotal ? "#94a3b8" : "#166534",
                  color: "white",
                  border: "none",
                  borderRadius: 8,
                  fontWeight: 900,
                  fontSize: 13,
                  cursor: saving || !isValidTotal ? "not-allowed" : "pointer",
                }}
              >
                {saving ? "保存中..." : "保存"}
              </button>
            </>
          )}

          {onClose && (
            <button
              onClick={onClose}
              style={{
                padding: "10px 18px",
                background: "white",
                color: "#64748b",
                border: "1px solid #e2e8f0",
                borderRadius: 8,
                fontWeight: 900,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              关闭
            </button>
          )}
        </div>
      </div>

      {error && (
        <div
          style={{
            padding: 12,
            background: "#fef2f2",
            border: "1px solid #fca5a5",
            borderRadius: 8,
            color: "#991b1b",
            fontSize: 13,
            marginBottom: 16,
          }}
        >
          {error}
        </div>
      )}

      {/* 任务描述编辑区域 */}
      <div
        style={{
          padding: 20,
          background: "#fffbeb",
          border: "2px solid #fbbf24",
          borderRadius: 12,
          marginBottom: 24,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            marginBottom: 16,
          }}
        >
          <div>
            <div style={{ fontSize: 15, fontWeight: 950, color: "#92400e", marginBottom: 6 }}>
              📝 任务描述
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#b45309" }}>
              AI需要根据任务描述生成评分标准，请确保描述清晰完整
            </div>
          </div>

          <label
            style={{
              padding: "8px 14px",
              background: "#92400e",
              color: "white",
              border: "none",
              borderRadius: 8,
              fontWeight: 900,
              fontSize: 12,
              cursor: uploadingPdf ? "not-allowed" : "pointer",
              opacity: uploadingPdf ? 0.6 : 1,
              display: "inline-block",
            }}
          >
            {uploadingPdf ? "上传中..." : "📄 上传PDF提取文本"}
            <input
              type="file"
              accept=".pdf"
              onChange={handlePdfUpload}
              disabled={uploadingPdf}
              style={{ display: "none" }}
            />
          </label>
        </div>

        <textarea
          value={localDescription}
          onChange={(e) => {
            setLocalDescription(e.target.value);
            if (onDescriptionUpdate) {
              onDescriptionUpdate(e.target.value);
            }
          }}
          placeholder="请输入任务描述，包含作业要求、题目内容、评分要点等...&#10;&#10;示例：&#10;1. 完成一篇关于环境保护的作文，字数不少于800字&#10;2. 需要包含现状分析、原因探讨、解决方案三个部分&#10;3. 语言流畅，论据充分，有独立见解"
          rows={10}
          style={{
            width: "100%",
            padding: 14,
            border: "2px solid #fbbf24",
            borderRadius: 8,
            fontSize: 14,
            fontWeight: 600,
            color: "#0f172a",
            resize: "vertical",
            background: "white",
            lineHeight: 1.6,
          }}
        />

        <div style={{ marginTop: 12, fontSize: 11, color: "#92400e", fontWeight: 700 }}>
          💡 提示：描述越详细，AI生成的评分标准越准确。可以直接输入文字，或上传PDF文件自动提取文本。
        </div>
      </div>

      {/* Rubric内容 */}
      {!rubric ? (
        <div
          style={{
            padding: 60,
            textAlign: "center",
            border: "2px dashed #e2e8f0",
            borderRadius: 12,
            background: "#f8fafc",
          }}
        >
          <p style={{ fontSize: 15, color: "#64748b", margin: 0 }}>
            尚未设置评分标准
          </p>
          <p style={{ fontSize: 13, color: "#94a3b8", margin: "8px 0 0 0" }}>
            点击"AI生成评分标准"自动创建,或手动添加维度
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {rubric.dimensions.map((dim, dimIndex) => (
            <DimensionEditor
              key={dimIndex}
              dimension={dim}
              index={dimIndex}
              onUpdate={(updates) => handleUpdateDimension(dimIndex, updates)}
              onUpdateLevel={(levelIndex, updates) =>
                handleUpdateLevel(dimIndex, levelIndex, updates)
              }
              onDelete={() => handleDeleteDimension(dimIndex)}
            />
          ))}
        </div>
      )}

      {/* 确认对话框 */}
      {confirmDialog.show && (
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
            zIndex: 10000,
          }}
          onClick={() => setConfirmDialog({ ...confirmDialog, show: false })}
        >
          <div
            style={{
              background: "rgba(255, 255, 255, 0.95)",
              backdropFilter: "blur(20px)",
              borderRadius: 20,
              maxWidth: 480,
              width: "90%",
              boxShadow: "0 24px 80px rgba(15, 23, 42, 0.25)",
              border: "1px solid rgba(255, 255, 255, 0.8)",
              overflow: "hidden",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ height: 6, background: confirmDialog.confirmColor || "#166534" }} />
            <div style={{ padding: "32px 28px 24px" }}>
              <div style={{ fontSize: 20, fontWeight: 950, color: "#0f172a", marginBottom: 16, display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 48, height: 48, borderRadius: "50%", background: `${confirmDialog.confirmColor || "#166534"}15`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24 }}>
                  !
                </div>
                <div>{confirmDialog.title}</div>
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#475569", lineHeight: 1.6, paddingLeft: 60, whiteSpace: "pre-wrap" }}>
                {confirmDialog.message}
              </div>
            </div>
            <div style={{ padding: "16px 28px 28px", display: "flex", gap: 12, justifyContent: "flex-end" }}>
              <button
                onClick={() => setConfirmDialog({ ...confirmDialog, show: false })}
                style={{ height: 44, padding: "0 24px", borderRadius: 12, border: "2px solid #e2e8f0", background: "white", color: "#475569", fontSize: 14, fontWeight: 900, cursor: "pointer" }}
              >
                取消
              </button>
              <button
                onClick={() => {
                  confirmDialog.onConfirm();
                  setConfirmDialog({ ...confirmDialog, show: false });
                }}
                style={{ height: 44, padding: "0 28px", borderRadius: 12, border: "none", background: confirmDialog.confirmColor || "#166534", color: "white", fontSize: 14, fontWeight: 900, cursor: "pointer" }}
              >
                {confirmDialog.confirmText || "确认"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 消息对话框 */}
      {messageDialog.show && (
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
            zIndex: 10000,
          }}
          onClick={() => setMessageDialog({ ...messageDialog, show: false })}
        >
          <div
            style={{
              background: "rgba(255, 255, 255, 0.95)",
              backdropFilter: "blur(20px)",
              borderRadius: 20,
              maxWidth: 480,
              width: "90%",
              boxShadow: "0 24px 80px rgba(15, 23, 42, 0.25)",
              border: "1px solid rgba(255, 255, 255, 0.8)",
              overflow: "hidden",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ height: 6, background: messageDialog.type === "success" ? "#10b981" : messageDialog.type === "error" ? "#ef4444" : "#3b82f6" }} />
            <div style={{ padding: "32px 28px 24px" }}>
              <div style={{ fontSize: 20, fontWeight: 950, color: "#0f172a", marginBottom: 16, display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 48, height: 48, borderRadius: "50%", background: messageDialog.type === "success" ? "#10b98115" : messageDialog.type === "error" ? "#ef444415" : "#3b82f615", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24 }}>
                  {messageDialog.type === "success" ? "✓" : messageDialog.type === "error" ? "✗" : "ℹ"}
                </div>
                <div>{messageDialog.title}</div>
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#475569", lineHeight: 1.6, paddingLeft: 60, whiteSpace: "pre-wrap" }}>
                {messageDialog.message}
              </div>
            </div>
            <div style={{ padding: "16px 28px 28px", display: "flex", justifyContent: "flex-end" }}>
              <button
                onClick={() => setMessageDialog({ ...messageDialog, show: false })}
                style={{ height: 44, padding: "0 28px", borderRadius: 12, border: "none", background: messageDialog.type === "success" ? "#10b981" : messageDialog.type === "error" ? "#ef4444" : "#3b82f6", color: "white", fontSize: 14, fontWeight: 900, cursor: "pointer" }}
              >
                确定
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// 维度编辑器组件 - 白色卡片设计 + 三角形装饰
function DimensionEditor({
  dimension,
  index,
  onUpdate,
  onUpdateLevel,
  onDelete,
}: {
  dimension: RubricDimension;
  index: number;
  onUpdate: (updates: Partial<RubricDimension>) => void;
  onUpdateLevel: (levelIndex: number, updates: Partial<RubricLevel>) => void;
  onDelete: () => void;
}) {
  const [isEditing, setIsEditing] = useState(false);

  return (
    <div
      style={{
        position: "relative",
        background: "white",
        borderRadius: 12,
        padding: 24,
        boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
        border: "1px solid #e2e8f0",
        overflow: "hidden",
      }}
    >
      {/* 右上角三角形装饰 */}
      <div
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          width: 0,
          height: 0,
          borderStyle: "solid",
          borderWidth: "0 50px 50px 0",
          borderColor: "transparent #3b82f6 transparent transparent",
          opacity: 0.1,
        }}
      />

      {/* 维度头部 */}
      <div style={{ position: "relative", zIndex: 1 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            marginBottom: 16,
          }}
        >
          <div style={{ flex: 1, marginRight: 16 }}>
            {/* 维度名称和分数 */}
            <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 12 }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, color: "#64748b", fontWeight: 700, marginBottom: 4 }}>
                  维度名称
                </div>
                <input
                  type="text"
                  value={dimension.name}
                  onChange={(e) => onUpdate({ name: e.target.value })}
                  placeholder="例如: 内容完整性"
                  style={{
                    width: "100%",
                    padding: "10px 14px",
                    border: "2px solid #e2e8f0",
                    borderRadius: 8,
                    fontSize: 15,
                    fontWeight: 900,
                    color: "#0f172a",
                    background: "#f8fafc",
                    transition: "all 0.2s",
                  }}
                  onFocus={(e) => (e.target.style.borderColor = "#3b82f6")}
                  onBlur={(e) => (e.target.style.borderColor = "#e2e8f0")}
                />
              </div>

              <div>
                <div style={{ fontSize: 11, color: "#64748b", fontWeight: 700, marginBottom: 4 }}>
                  总分
                </div>
                <input
                  type="number"
                  value={dimension.points}
                  onChange={(e) => onUpdate({ points: parseInt(e.target.value) || 0 })}
                  min="0"
                  style={{
                    width: 90,
                    padding: "10px 14px",
                    border: "2px solid #e2e8f0",
                    borderRadius: 8,
                    fontSize: 15,
                    fontWeight: 900,
                    color: "#0f172a",
                    textAlign: "center",
                    background: "#f8fafc",
                    transition: "all 0.2s",
                  }}
                  onFocus={(e) => (e.target.style.borderColor = "#3b82f6")}
                  onBlur={(e) => (e.target.style.borderColor = "#e2e8f0")}
                />
              </div>
            </div>

            {/* 维度说明 */}
            <div>
              <div style={{ fontSize: 11, color: "#64748b", fontWeight: 700, marginBottom: 4 }}>
                维度说明
              </div>
              <textarea
                value={dimension.description}
                onChange={(e) => onUpdate({ description: e.target.value })}
                placeholder="描述该维度的评分标准..."
                rows={2}
                style={{
                  width: "100%",
                  padding: "10px 14px",
                  border: "2px solid #e2e8f0",
                  borderRadius: 8,
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#334155",
                  resize: "vertical",
                  background: "#f8fafc",
                  transition: "all 0.2s",
                }}
                onFocus={(e) => (e.target.style.borderColor = "#3b82f6")}
                onBlur={(e) => (e.target.style.borderColor = "#e2e8f0")}
              />
            </div>
          </div>

          {/* 操作按钮 */}
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <button
              onClick={() => setIsEditing(!isEditing)}
              style={{
                padding: "8px 14px",
                background: isEditing ? "#3b82f6" : "white",
                color: isEditing ? "white" : "#3b82f6",
                border: `2px solid #3b82f6`,
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 900,
                cursor: "pointer",
                whiteSpace: "nowrap",
                transition: "all 0.2s",
              }}
            >
              {isEditing ? "✓ 完成" : "✏️ 编辑等级"}
            </button>

            <button
              onClick={onDelete}
              style={{
                padding: "8px 14px",
                background: "white",
                color: "#dc2626",
                border: "2px solid #dc2626",
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 900,
                cursor: "pointer",
                whiteSpace: "nowrap",
                transition: "all 0.2s",
              }}
            >
              🗑️ 删除
            </button>
          </div>
        </div>

        {/* 评分等级 */}
        <div
          style={{
            marginTop: 20,
            padding: 16,
            background: "#f8fafc",
            borderRadius: 10,
            border: "1px solid #e2e8f0",
          }}
        >
          <div
            style={{
              fontSize: 12,
              fontWeight: 900,
              color: "#475569",
              marginBottom: 12,
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <span>📊</span>
            <span>评分等级 ({dimension.levels.length} 个等级)</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {dimension.levels.map((level, levelIndex) => (
              <div
                key={levelIndex}
                style={{
                  background: "white",
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid #e2e8f0",
                  transition: "all 0.2s",
                }}
              >
                {isEditing ? (
                  // 编辑模式
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <div style={{ width: 100 }}>
                      <div style={{ fontSize: 10, color: "#64748b", fontWeight: 700, marginBottom: 3 }}>
                        等级名称
                      </div>
                      <input
                        type="text"
                        value={level.label}
                        onChange={(e) => onUpdateLevel(levelIndex, { label: e.target.value })}
                        placeholder="优秀"
                        style={{
                          width: "100%",
                          padding: "6px 10px",
                          border: "1px solid #cbd5e1",
                          borderRadius: 6,
                          fontSize: 13,
                          fontWeight: 700,
                        }}
                      />
                    </div>

                    <div style={{ width: 80 }}>
                      <div style={{ fontSize: 10, color: "#64748b", fontWeight: 700, marginBottom: 3 }}>
                        分数
                      </div>
                      <input
                        type="number"
                        value={level.points}
                        onChange={(e) =>
                          onUpdateLevel(levelIndex, { points: parseInt(e.target.value) || 0 })
                        }
                        min="0"
                        style={{
                          width: "100%",
                          padding: "6px 10px",
                          border: "1px solid #cbd5e1",
                          borderRadius: 6,
                          fontSize: 13,
                          fontWeight: 700,
                          textAlign: "center",
                        }}
                      />
                    </div>

                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 10, color: "#64748b", fontWeight: 700, marginBottom: 3 }}>
                        评分标准
                      </div>
                      <input
                        type="text"
                        value={level.criteria}
                        onChange={(e) => onUpdateLevel(levelIndex, { criteria: e.target.value })}
                        placeholder="描述达到此等级的标准..."
                        style={{
                          width: "100%",
                          padding: "6px 10px",
                          border: "1px solid #cbd5e1",
                          borderRadius: 6,
                          fontSize: 13,
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  // 显示模式
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div
                      style={{
                        padding: "4px 12px",
                        background:
                          levelIndex === 0
                            ? "#dcfce7"
                            : levelIndex === 1
                            ? "#dbeafe"
                            : levelIndex === 2
                            ? "#fef3c7"
                            : "#fee2e2",
                        color:
                          levelIndex === 0
                            ? "#166534"
                            : levelIndex === 1
                            ? "#1e40af"
                            : levelIndex === 2
                            ? "#92400e"
                            : "#991b1b",
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 900,
                        minWidth: 60,
                        textAlign: "center",
                      }}
                    >
                      {level.label}
                    </div>

                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: 900,
                        color: "#0f172a",
                        minWidth: 50,
                      }}
                    >
                      {level.points} 分
                    </div>

                    <div
                      style={{
                        flex: 1,
                        fontSize: 13,
                        color: "#475569",
                        fontWeight: 600,
                      }}
                    >
                      {level.criteria}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
