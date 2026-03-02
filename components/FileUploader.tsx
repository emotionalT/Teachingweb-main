"use client";

import { useState, useRef } from "react";

type FileInfo = {
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
};

type Props = {
  files: FileInfo[];
  onFilesChange: (files: FileInfo[]) => void;
  uploadUrl?: string;
  maxFiles?: number;
  maxFileSize?: number; // MB
  maxTotalSize?: number; // MB
  accept?: string;
};

const COLORS = {
  textStrong: "#0f172a",
  text: "#334155",
  textMuted: "#64748b",
  border: "#e2e8f0",
  bg: "#ffffff",
  bgMuted: "#f8fafc",
  primary: "#1e3a8a",
  danger: "#dc2626",
};

export default function FileUploader({
  files,
  onFilesChange,
  uploadUrl = "/api/announcements/upload",
  maxFiles = 10,
  maxFileSize = 20,
  maxTotalSize = 50,
  accept = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,.gif,.webp,.zip,.rar,.7z",
}: Props) {
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (fileList: FileList) => {
    setError(null);

    // 检查文件数量限制
    if (files.length + fileList.length > maxFiles) {
      setError(`最多上传 ${maxFiles} 个文件`);
      return;
    }

    // 验证文件
    const filesToUpload: File[] = [];
    let totalSize = files.reduce((sum, f) => sum + f.fileSize, 0);

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];

      // 检查单文件大小
      if (file.size > maxFileSize * 1024 * 1024) {
        setError(`文件 ${file.name} 超过 ${maxFileSize}MB 限制`);
        return;
      }

      totalSize += file.size;
      filesToUpload.push(file);
    }

    // 检查总大小
    if (totalSize > maxTotalSize * 1024 * 1024) {
      setError(`附件总大小超过 ${maxTotalSize}MB 限制`);
      return;
    }

    // 上传文件
    setUploading(true);
    try {
      const formData = new FormData();
      filesToUpload.forEach((file) => {
        formData.append("files", file);
      });

      const res = await fetch(uploadUrl, {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!data.ok) {
        setError(data.error || "上传失败");
        return;
      }

      onFilesChange([...files, ...data.files]);
    } catch (err) {
      setError("上传失败，请重试");
    } finally {
      setUploading(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const handleRemove = (index: number) => {
    const newFiles = [...files];
    newFiles.splice(index, 1);
    onFilesChange(newFiles);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getFileIcon = (type: string) => {
    if (type.startsWith("image/")) return "🖼️";
    if (type.includes("pdf")) return "📄";
    if (type.includes("word") || type.includes("document")) return "📝";
    if (type.includes("excel") || type.includes("spreadsheet")) return "📊";
    if (type.includes("powerpoint") || type.includes("presentation")) return "📽️";
    if (type.includes("zip") || type.includes("rar") || type.includes("7z")) return "📦";
    return "📎";
  };

  return (
    <div>
      {/* 拖拽区域 */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        style={{
          border: `2px dashed ${dragOver ? COLORS.primary : COLORS.border}`,
          borderRadius: 8,
          padding: 24,
          textAlign: "center",
          background: dragOver ? "#f0f4ff" : COLORS.bgMuted,
          cursor: uploading ? "wait" : "pointer",
          transition: "all 0.15s ease",
        }}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={accept}
          onChange={(e) => e.target.files && handleFiles(e.target.files)}
          style={{ display: "none" }}
        />
        {uploading ? (
          <div style={{ color: COLORS.textMuted }}>上传中...</div>
        ) : (
          <>
            <div style={{ fontSize: 32, marginBottom: 8 }}>📎</div>
            <div style={{ color: COLORS.text, marginBottom: 4 }}>
              拖拽文件到此处，或点击选择文件
            </div>
            <div style={{ color: COLORS.textMuted, fontSize: 13 }}>
              支持 PDF、Word、Excel、PPT、图片、压缩包 | 单文件最大 {maxFileSize}
              MB，总共最大 {maxTotalSize}MB
            </div>
          </>
        )}
      </div>

      {/* 错误提示 */}
      {error && (
        <div
          style={{
            marginTop: 8,
            padding: 8,
            borderRadius: 4,
            background: "#fef2f2",
            color: COLORS.danger,
            fontSize: 13,
          }}
        >
          {error}
        </div>
      )}

      {/* 已上传文件列表 */}
      {files.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <div
            style={{
              fontSize: 13,
              fontWeight: 600,
              color: COLORS.textMuted,
              marginBottom: 8,
            }}
          >
            已上传 ({files.length}/{maxFiles})
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {files.map((file, index) => (
              <div
                key={index}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: 12,
                  background: COLORS.bg,
                  border: `1px solid ${COLORS.border}`,
                  borderRadius: 8,
                }}
              >
                <span style={{ fontSize: 20 }}>{getFileIcon(file.fileType)}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 600,
                      color: COLORS.textStrong,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {file.fileName}
                  </div>
                  <div style={{ fontSize: 12, color: COLORS.textMuted }}>
                    {formatFileSize(file.fileSize)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemove(index)}
                  style={{
                    width: 28,
                    height: 28,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 4,
                    border: `1px solid ${COLORS.danger}`,
                    background: "transparent",
                    color: COLORS.danger,
                    fontSize: 16,
                    cursor: "pointer",
                  }}
                  title="删除"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
