import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentTaskTeacher } from "@/lib/auth";

// GET /api/modules/[id] - 获取单个模块详情
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const courseModule = await prisma.module.findUnique({
      where: { id: id },
      include: {
        course: {
          select: {
            id: true,
            name: true,
            subject: true,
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
        sections: {
          where: {
            status: "active",
          },
          orderBy: {
            order: "asc",
          },
          include: {
            _count: {
              select: {
                contentBlocks: true,
                questions: true,
              },
            },
          },
        },
      },
    });

    if (!courseModule) {
      return NextResponse.json(
        { ok: false, error: "模块不存在" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      module: courseModule,
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("获取模块失败:", error);
    return NextResponse.json(
      { ok: false, error: errorMessage },
      { status: 500 }
    );
  }
}

// PATCH /api/modules/[id] - 更新模块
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
        { ok: false, error: "只有任务教师可以更新模块" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { name, description, order, status } = body;

    const updatedModule = await prisma.module.update({
      where: { id: id },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(order !== undefined && { order }),
        ...(status !== undefined && { status }),
        updatedById: user.taskTeacher.id,
      },
      include: {
        course: {
          select: {
            id: true,
            name: true,
            subject: true,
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

    return NextResponse.json({
      ok: true,
      module: updatedModule,
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("更新模块失败:", error);
    return NextResponse.json(
      { ok: false, error: errorMessage },
      { status: 500 }
    );
  }
}

// DELETE /api/modules/[id] - 删除/归档模块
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
        { ok: false, error: "只有任务教师或管理员可以删除模块" },
        { status: 403 }
      );
    }

    // 统计影响范围
    const sectionCount = await prisma.section.count({
      where: { moduleId: id, status: "active" },
    });

    // 检查是否有引用
    const hasReferences = await prisma.taskReference.count({
      where: {
        OR: [
          {
            section: {
              moduleId: id,
            },
          },
          {
            contentBlock: {
              section: {
                moduleId: id,
              },
            },
          },
        ],
      },
    });

    if (hasReferences > 0) {
      // 如果有引用,只能归档
      const archivedModule = await prisma.module.update({
        where: { id: id },
        data: {
          status: "archived",
          updatedById: user.taskTeacher?.id,
        },
      });

      return NextResponse.json({
        ok: true,
        message: `模块已归档(因为被 ${hasReferences} 个任务引用)`,
        affectedSections: sectionCount,
        taskReferences: hasReferences,
        module: archivedModule,
      });
    }

    // 管理员可以硬删除
    if (user.admin) {
      await prisma.module.delete({
        where: { id: id },
      });

      return NextResponse.json({
        ok: true,
        message: "模块已删除",
        affectedSections: sectionCount,
      });
    }

    // 否则归档
    const archivedModule = await prisma.module.update({
      where: { id: id },
      data: {
        status: "archived",
        updatedById: user.taskTeacher?.id,
      },
    });

    return NextResponse.json({
      ok: true,
      message: "模块已归档",
      affectedSections: sectionCount,
      module: archivedModule,
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("删除模块失败:", error);
    return NextResponse.json(
      { ok: false, error: errorMessage },
      { status: 500 }
    );
  }
}
