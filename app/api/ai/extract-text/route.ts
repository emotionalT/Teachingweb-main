import { NextResponse } from "next/server";
import { extractAttachmentContent } from "@/lib/ai-grading/attachment-extractor";

/**
 * POST /api/ai/extract-text
 * 从上传的文件中提取文本内容
 */
export async function POST(req: Request) {
  try {
    const { filename, filepath } = await req.json();

    if (!filename || !filepath) {
      return NextResponse.json(
        { ok: false, error: "缺少filename或filepath参数" },
        { status: 400 }
      );
    }

    // 使用现有的附件提取工具
    const result = await extractAttachmentContent(filename, filepath);

    if (result.extracted && result.content) {
      return NextResponse.json({
        ok: true,
        content: result.content,
        type: result.type,
      });
    } else {
      return NextResponse.json({
        ok: false,
        error: result.error || "无法提取文本内容",
      });
    }
  } catch (error: any) {
    console.error("文本提取失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "文本提取失败" },
      { status: 500 }
    );
  }
}
