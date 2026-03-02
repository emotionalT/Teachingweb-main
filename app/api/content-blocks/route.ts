import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentTaskTeacher } from "@/lib/auth";

// GET /api/content-blocks - 获取内容块列表
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const sectionId = searchParams.get("sectionId");
    const status = searchParams.get("status") || "active";
    const type = searchParams.get("type");

    if (!sectionId) {
      return NextResponse.json(
        { ok: false, error: "sectionId 参数必填" },
        { status: 400 }
      );
    }

    const contentBlocks = await prisma.contentBlock.findMany({
      where: {
        sectionId,
        status,
        ...(type && { type }),
      },
      include: {
        createdBy: {
          select: {
            name: true,
            email: true,
          },
        },
        updatedBy: {
          select: {
            name: true,
            email: true,
          },
        },
        _count: {
          select: {
            versions: true,
          },
        },
      },
      orderBy: {
        order: "asc",
      },
    });

    // 解析 JSON 字段
    const blocksData = contentBlocks.map((block) => ({
      ...block,
      attachments: block.attachments ? JSON.parse(block.attachments) : null,
      tags: block.tags ? JSON.parse(block.tags) : null,
    }));

    return NextResponse.json({
      ok: true,
      contentBlocks: blocksData,
    });
  } catch (error: any) {
    console.error("获取内容块失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// POST /api/content-blocks - 创建新内容块
export async function POST(req: Request) {
  try {
    const session = await getCurrentTaskTeacher();

    if (!session?.user) {
      return NextResponse.json(
        { ok: false, error: "未授权" },
        { status: 401 }
      );
    }

    const user = session.user;

    if (!user || !user.taskTeacher) {
      return NextResponse.json(
        { ok: false, error: "只有任务教师可以创建内容块" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      sectionId,
      type,
      title,
      content,
      mediaType,
      mediaUrl,
      attachments,
      order,
      difficulty,
      tags,
      estimatedMinutes,
    } = body;

    if (!sectionId || !type || !title || !content) {
      return NextResponse.json(
        { ok: false, error: "sectionId、类型、标题和内容为必填项" },
        { status: 400 }
      );
    }

    // 验证类型
    const validTypes = ["concept", "example", "exercise", "extension", "text", "image", "video", "pdf", "interactive"];
    if (!validTypes.includes(type)) {
      return NextResponse.json(
        { ok: false, error: `无效的内容类型。有效类型: ${validTypes.join(", ")}` },
        { status: 400 }
      );
    }

    const contentBlock = await prisma.contentBlock.create({
      data: {
        sectionId,
        type,
        title,
        content,
        mediaType,
        mediaUrl,
        attachments: attachments ? JSON.stringify(attachments) : null,
        order: order || 0,
        difficulty,
        tags: tags ? JSON.stringify(tags) : null,
        estimatedMinutes,
        createdById: user.taskTeacher.id,
      },
      include: {
        createdBy: {
          select: {
            name: true,
            email: true,
          },
        },
        section: {
          select: {
            id: true,
            name: true,
            module: {
              select: {
                id: true,
                name: true,
                course: {
                  select: {
                    id: true,
                    name: true,
                    subject: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    // 创建第一个版本
    await prisma.contentBlockVersion.create({
      data: {
        blockId: contentBlock.id,
        content: content,
        versionTag: "v1",
        changeNote: "初始版本",
        createdById: user.taskTeacher.id,
      },
    });

    // 解析 JSON 字段
    const blockData = {
      ...contentBlock,
      attachments: contentBlock.attachments
        ? JSON.parse(contentBlock.attachments)
        : null,
      tags: contentBlock.tags ? JSON.parse(contentBlock.tags) : null,
    };

    return NextResponse.json({
      ok: true,
      contentBlock: blockData,
    });
  } catch (error: any) {
    console.error("创建内容块失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
