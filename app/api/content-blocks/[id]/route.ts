import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentTaskTeacher } from "@/lib/auth";

// GET /api/content-blocks/[id] - 获取单个内容块详情
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const contentBlock = await prisma.contentBlock.findUnique({
      where: { id: id },
      include: {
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
        versions: {
          orderBy: {
            createdAt: "desc",
          },
          take: 10,
          select: {
            id: true,
            versionTag: true,
            changeNote: true,
            createdAt: true,
            createdBy: {
              select: {
                name: true,
                email: true,
              },
            },
          },
        },
      },
    });

    if (!contentBlock) {
      return NextResponse.json(
        { ok: false, error: "内容块不存在" },
        { status: 404 }
      );
    }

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
    console.error("获取内容块失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// PATCH /api/content-blocks/[id] - 更新内容块
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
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
        { ok: false, error: "只有任务教师可以更新内容块" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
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
      status,
      changeNote,
    } = body;

    // 获取当前内容块
    const currentBlock = await prisma.contentBlock.findUnique({
      where: { id: id },
      include: {
        versions: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    if (!currentBlock) {
      return NextResponse.json(
        { ok: false, error: "内容块不存在" },
        { status: 404 }
      );
    }

    const updateData: any = {
      updatedById: user.taskTeacher.id,
    };

    if (type !== undefined) updateData.type = type;
    if (title !== undefined) updateData.title = title;
    if (mediaType !== undefined) updateData.mediaType = mediaType;
    if (mediaUrl !== undefined) updateData.mediaUrl = mediaUrl;
    if (order !== undefined) updateData.order = order;
    if (difficulty !== undefined) updateData.difficulty = difficulty;
    if (estimatedMinutes !== undefined)
      updateData.estimatedMinutes = estimatedMinutes;
    if (status !== undefined) updateData.status = status;

    if (attachments !== undefined) {
      updateData.attachments = attachments ? JSON.stringify(attachments) : null;
    }

    if (tags !== undefined) {
      updateData.tags = tags ? JSON.stringify(tags) : null;
    }

    // 如果内容变化,创建新版本
    if (content !== undefined && content !== currentBlock.content) {
      updateData.content = content;

      const latestVersion = currentBlock.versions[0];
      const latestVersionTag =
        typeof latestVersion?.versionTag === "string"
          ? latestVersion.versionTag
          : "v0";
      const versionNumber = latestVersion
        ? parseInt(latestVersionTag.replace("v", "")) + 1
        : 1;

      await prisma.contentBlockVersion.create({
        data: {
          blockId: id,
          content: content,
          versionTag: `v${versionNumber}`,
          changeNote: changeNote || "内容更新",
          createdById: user.taskTeacher.id,
        },
      });
    }

    const contentBlock = await prisma.contentBlock.update({
      where: { id: id },
      data: updateData,
      include: {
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
    console.error("更新内容块失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// DELETE /api/content-blocks/[id] - 删除/归档内容块
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getCurrentTaskTeacher();

    if (!session?.user) {
      return NextResponse.json(
        { ok: false, error: "未授权" },
        { status: 401 }
      );
    }

    const user = session.user;

    if (!user || (!user.taskTeacher && !user.admin)) {
      return NextResponse.json(
        { ok: false, error: "只有任务教师或管理员可以删除内容块" },
        { status: 403 }
      );
    }

    // 检查是否有引用
    const hasReferences = await prisma.taskReference.count({
      where: {
        contentBlockId: id,
      },
    });

    if (hasReferences > 0) {
      // 如果有引用,只能归档
      const contentBlock = await prisma.contentBlock.update({
        where: { id: id },
        data: {
          status: "archived",
          updatedById: user.taskTeacher?.id,
        },
      });

      return NextResponse.json({
        ok: true,
        message: "内容块已归档(因为存在引用)",
        contentBlock,
      });
    }

    // 管理员可以硬删除
    if (user.admin) {
      await prisma.contentBlock.delete({
        where: { id: id },
      });

      return NextResponse.json({
        ok: true,
        message: "内容块已删除",
      });
    }

    // 否则归档
    const contentBlock = await prisma.contentBlock.update({
      where: { id: id },
      data: {
        status: "archived",
        updatedById: user.taskTeacher?.id,
      },
    });

    return NextResponse.json({
      ok: true,
      message: "内容块已归档",
      contentBlock,
    });
  } catch (error: any) {
    console.error("删除内容块失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
