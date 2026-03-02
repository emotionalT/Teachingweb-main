import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir, unlink } from "fs/promises";
import { join, dirname } from "path";
import { existsSync } from "fs";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// 生成唯一文件名（带 avatar 前缀）
function generateUniqueFilename(originalName: string): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(7);
  const ext = originalName.split('.').pop();
  return `avatar_${timestamp}-${random}.${ext}`;
}

// 获取上传目录
function getUploadDir(): string {
  const cwd = process.cwd();

  if (process.env.APP_ROOT) {
    return join(process.env.APP_ROOT, 'public', 'uploads');
  }

  const standardPath = join(cwd, 'public', 'uploads');
  if (existsSync(join(cwd, 'public'))) {
    return standardPath;
  }

  const standalonePath = join(dirname(cwd), 'public', 'uploads');
  if (existsSync(join(dirname(cwd), 'public'))) {
    return standalonePath;
  }

  return standardPath;
}

// POST - 上传头像
export async function POST(request: NextRequest) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "请先登录" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ ok: false, error: "没有上传文件" }, { status: 400 });
    }

    // 检查文件大小 (2MB限制)
    const maxSize = 2 * 1024 * 1024;
    if (file.size > maxSize) {
      return NextResponse.json({ ok: false, error: "头像大小不能超过2MB" }, { status: 400 });
    }

    // 只允许图片类型
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ ok: false, error: "只支持 JPG、PNG、GIF、WebP 格式的图片" }, { status: 400 });
    }

    // 创建上传目录
    const uploadDir = getUploadDir();
    if (!existsSync(uploadDir)) {
      await mkdir(uploadDir, { recursive: true });
    }

    // 生成唯一文件名
    const storedName = generateUniqueFilename(file.name);
    const filepath = join(uploadDir, storedName);

    // 保存文件
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    await writeFile(filepath, buffer);

    // 文件URL
    const fileUrl = `/api/files/uploads/${storedName}`;

    // 保存文件记录到数据库
    await prisma.upload.create({
      data: {
        filename: file.name,
        storedName: storedName,
        filepath: fileUrl,
        mimetype: file.type,
        size: file.size,
        userId: me.id,
      },
    });

    // 更新用户头像URL
    await prisma.user.update({
      where: { id: me.id },
      data: { avatarUrl: fileUrl },
    });

    return NextResponse.json({
      ok: true,
      url: fileUrl,
    });
  } catch (error: any) {
    console.error("头像上传失败:", error);
    return NextResponse.json({ ok: false, error: error.message || "上传失败" }, { status: 500 });
  }
}

// DELETE - 删除头像
export async function DELETE() {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "请先登录" }, { status: 401 });
    }

    // 获取当前头像
    const user = await prisma.user.findUnique({
      where: { id: me.id },
      select: { avatarUrl: true },
    });

    if (!user?.avatarUrl) {
      return NextResponse.json({ ok: true, message: "没有头像需要删除" });
    }

    // 尝试删除文件（可选，失败不影响数据库更新）
    try {
      const storedName = user.avatarUrl.split('/').pop();
      if (storedName) {
        const uploadDir = getUploadDir();
        const filepath = join(uploadDir, storedName);
        if (existsSync(filepath)) {
          await unlink(filepath);
        }
      }
    } catch (err) {
      console.error("删除头像文件失败:", err);
      // 继续执行，不阻止清除头像URL
    }

    // 清除头像URL
    await prisma.user.update({
      where: { id: me.id },
      data: { avatarUrl: null },
    });

    return NextResponse.json({ ok: true });
  } catch (error: any) {
    console.error("删除头像失败:", error);
    return NextResponse.json({ ok: false, error: error.message || "删除失败" }, { status: 500 });
  }
}
