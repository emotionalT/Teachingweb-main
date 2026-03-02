// app/api/upload/route.ts
import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import { join, dirname } from "path";
import { existsSync } from "fs";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// 生成唯一文件名
function generateUniqueFilename(originalName: string): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(7);
  const ext = originalName.split('.').pop();
  return `${timestamp}-${random}.${ext}`;
}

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

export async function POST(request: NextRequest) {
  try {
    // 从 session 获取当前用户
    const me = await getCurrentUser();

    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json(
        { ok: false, error: '没有上传文件' },
        { status: 400 }
      );
    }

    if (!me) {
      return NextResponse.json(
        { ok: false, error: '请先登录' },
        { status: 401 }
      );
    }

    // 检查文件大小 (15MB限制)
    const maxSize = 15 * 1024 * 1024;
    if (file.size > maxSize) {
      return NextResponse.json(
        { ok: false, error: '文件大小超过15MB限制' },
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
        { ok: false, error: '不支持的文件类型' },
        { status: 400 }
      );
    }

    // 创建上传目录（支持 standalone 模式）
    const uploadDir = getUploadDir();
    if (!existsSync(uploadDir)) {
      await mkdir(uploadDir, { recursive: true });
    }
    console.log(`[Upload API] Saving file to: ${uploadDir}`);

    // 生成唯一文件名
    const storedName = generateUniqueFilename(file.name);
    const filepath = join(uploadDir, storedName);

    // 保存文件
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    await writeFile(filepath, buffer);

    // 保存文件记录到数据库
    // 使用 /api/files/ 路径以支持 standalone 模式
    const fileUrl = `/api/files/uploads/${storedName}`;
    const uploadedFile = await prisma.upload.create({
      data: {
        filename: file.name,
        storedName: storedName,
        filepath: fileUrl,
        mimetype: file.type,
        size: file.size,
        userId: me.id,
      },
    });

    return NextResponse.json({
      ok: true,
      url: fileUrl,
      file: {
        id: uploadedFile.id,
        filename: uploadedFile.filename,
        url: fileUrl,
        size: uploadedFile.size,
        mimetype: uploadedFile.mimetype,
      },
    });
  } catch (error: any) {
    console.error('文件上传失败:', error);
    return NextResponse.json(
      { ok: false, error: error.message || '上传失败' },
      { status: 500 }
    );
  }
}