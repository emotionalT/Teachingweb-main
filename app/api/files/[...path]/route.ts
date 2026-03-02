import { NextRequest, NextResponse } from "next/server";
import { readFile, stat } from "fs/promises";
import { join, dirname } from "path";
import { existsSync } from "fs";

// MIME 类型映射
const mimeTypes: Record<string, string> = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

// 获取可能的文件路径列表（支持 standalone 模式）
function getPossiblePaths(filePath: string): string[] {
  const cwd = process.cwd();
  const paths = [
    // 标准路径
    join(cwd, "public", filePath),
    // standalone 模式下可能的路径
    join(cwd, "..", "public", filePath),
    join(dirname(cwd), "public", filePath),
    // 服务器部署路径
    join("/srv/teachingweb", "public", filePath),
  ];

  // 如果设置了 APP_ROOT 环境变量，也尝试使用它
  if (process.env.APP_ROOT) {
    paths.push(join(process.env.APP_ROOT, "public", filePath));
  }

  return paths;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path: pathSegments } = await params;
    const filePath = pathSegments.join("/");

    // 安全检查：防止路径遍历攻击
    if (filePath.includes("..") || filePath.includes("~")) {
      return NextResponse.json({ error: "Invalid path" }, { status: 400 });
    }

    // 只允许访问 uploads 目录
    if (!filePath.startsWith("uploads/")) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    // 尝试多个可能的路径
    const possiblePaths = getPossiblePaths(filePath);
    let fullPath: string | null = null;

    for (const path of possiblePaths) {
      if (existsSync(path)) {
        fullPath = path;
        break;
      }
    }

    // 检查文件是否存在
    if (!fullPath) {
      console.error(`[Files API] File not found: ${filePath}`);
      console.error(`[Files API] Tried paths:`, possiblePaths);
      console.error(`[Files API] process.cwd():`, process.cwd());
      return NextResponse.json({
        error: "File not found",
        debug: {
          filePath,
          cwd: process.cwd(),
          triedPaths: possiblePaths,
        }
      }, { status: 404 });
    }

    // 获取文件信息
    const fileStat = await stat(fullPath);
    if (!fileStat.isFile()) {
      return NextResponse.json({ error: "Not a file" }, { status: 400 });
    }

    // 读取文件
    const fileBuffer = await readFile(fullPath);

    // 确定 MIME 类型
    const ext = filePath.substring(filePath.lastIndexOf(".")).toLowerCase();
    const contentType = mimeTypes[ext] || "application/octet-stream";

    // 返回文件
    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": fileStat.size.toString(),
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    console.error("File serve error:", error);
    return NextResponse.json({ error: "Failed to serve file" }, { status: 500 });
  }
}
