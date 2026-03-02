import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { writeFile, mkdir } from "fs/promises";
import { join, dirname } from "path";
import { existsSync } from "fs";
import { getCurrentUser } from "@/lib/auth";

// 获取上传目录（支持 standalone 模式）
function getUploadDir(): string {
  const cwd = process.cwd();

  // 优先使用环境变量配置的路径
  if (process.env.APP_ROOT) {
    return join(process.env.APP_ROOT, 'public', 'uploads');
  }

  // 标准路径
  const standardPath = join(cwd, 'public', 'uploads');
  if (existsSync(join(cwd, 'public'))) {
    return standardPath;
  }

  // standalone 模式下可能的路径
  const standalonePath = join(dirname(cwd), 'public', 'uploads');
  if (existsSync(join(dirname(cwd), 'public'))) {
    return standalonePath;
  }

  // 默认使用标准路径
  return standardPath;
}

export async function POST(req: NextRequest) {
  try {
    // 获取教师ID
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 检查是否是任务教师或管理员
    if (me.activeRole !== "task_teacher" && me.activeRole !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const userId = me.id;

    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // 检查文件大小 (50MB 限制)
    const maxSize = 50 * 1024 * 1024;
    if (file.size > maxSize) {
      return NextResponse.json(
        { error: `文件大小超过50MB限制（当前: ${(file.size / 1024 / 1024).toFixed(2)}MB）` },
        { status: 400 }
      );
    }

    // 检查文件类型
    const allowedTypes = [
      'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { error: '不支持的文件类型，请上传图片、PDF或Word文档' },
        { status: 400 }
      );
    }

    // 生成唯一文件名
    const timestamp = Date.now();
    const randomStr = Math.random().toString(36).substring(7);
    const ext = file.name.split(".").pop();
    const filename = `${timestamp}_${randomStr}.${ext}`;

    // 保存到 public/uploads（支持 standalone 模式）
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const uploadDir = getUploadDir();
    const filepath = join(uploadDir, filename);

    // 确保目录存在
    if (!existsSync(uploadDir)) {
      await mkdir(uploadDir, { recursive: true });
    }
    console.log(`[Teacher Upload API] Saving file to: ${filepath}`);

    await writeFile(filepath, buffer);

    // 创建数据库记录
    // 使用 /api/files/ 路径以支持 standalone 模式
    const fileUrl = `/api/files/uploads/${filename}`;
    const upload = await prisma.upload.create({
      data: {
        filename: file.name,
        storedName: filename,
        filepath: fileUrl,
        mimetype: file.type,
        size: file.size,
        userId: userId, // 当前登录的教师ID
      },
    });

    return NextResponse.json({
      ok: true,
      file: {
        id: upload.id,
        filename: upload.filename,
        url: fileUrl,
        size: upload.size,
      },
    });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}