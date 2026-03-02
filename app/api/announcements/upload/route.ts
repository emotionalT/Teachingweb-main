import { NextResponse } from "next/server";
import { getCurrentUser, hasAnyRole } from "@/lib/auth";
import { writeFile, mkdir } from "fs/promises";
import path from "path";

// 支持的文件类型
const ALLOWED_TYPES = [
  // 文档
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  // 图片
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  // 压缩包
  "application/zip",
  "application/x-rar-compressed",
  "application/x-7z-compressed",
];

// 文件大小限制
const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB
const MAX_TOTAL_SIZE = 50 * 1024 * 1024; // 50MB

// POST /api/announcements/upload - 上传公告附件
export async function POST(req: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ ok: false, error: "未授权" }, { status: 401 });
    }

    // 检查权限：教师或学生可以上传附件
    const isTeacher = hasAnyRole(currentUser, ["task_teacher", "in_class_teacher"]);
    const isStudent = hasAnyRole(currentUser, ["student"]);

    if (!isTeacher && !isStudent) {
      return NextResponse.json(
        { ok: false, error: "没有上传附件的权限" },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const files = formData.getAll("files") as File[];

    if (!files || files.length === 0) {
      return NextResponse.json(
        { ok: false, error: "请选择要上传的文件" },
        { status: 400 }
      );
    }

    // 验证文件
    let totalSize = 0;
    for (const file of files) {
      // 检查文件类型
      if (!ALLOWED_TYPES.includes(file.type)) {
        return NextResponse.json(
          { ok: false, error: `不支持的文件类型: ${file.name}` },
          { status: 400 }
        );
      }

      // 检查单文件大小
      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { ok: false, error: `文件过大: ${file.name}（最大 20MB）` },
          { status: 400 }
        );
      }

      totalSize += file.size;
    }

    // 检查总大小
    if (totalSize > MAX_TOTAL_SIZE) {
      return NextResponse.json(
        { ok: false, error: "附件总大小超过限制（最大 50MB）" },
        { status: 400 }
      );
    }

    // 创建上传目录
    const uploadDir = path.join(process.cwd(), "public", "uploads", "announcements");
    await mkdir(uploadDir, { recursive: true });

    // 保存文件
    const uploadedFiles: {
      fileName: string;
      fileUrl: string;
      fileType: string;
      fileSize: number;
    }[] = [];
    for (const file of files) {
      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);

      // 生成唯一文件名
      const timestamp = Date.now();
      const randomStr = Math.random().toString(36).substring(2, 8);
      const ext = path.extname(file.name);
      const fileName = `${timestamp}-${randomStr}${ext}`;
      const filePath = path.join(uploadDir, fileName);

      // 写入文件
      await writeFile(filePath, buffer);

      uploadedFiles.push({
        fileName: file.name,
        fileUrl: `/uploads/announcements/${fileName}`,
        fileType: file.type,
        fileSize: file.size,
      });
    }

    return NextResponse.json({
      ok: true,
      files: uploadedFiles,
    });
  } catch (error: any) {
    console.error("上传附件失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "上传附件失败" },
      { status: 500 }
    );
  }
}
