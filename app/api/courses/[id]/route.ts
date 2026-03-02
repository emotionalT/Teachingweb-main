import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentTaskTeacher } from "@/lib/auth";

// GET /api/courses/[id] - 获取单个课程详情
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const course = await prisma.course.findUnique({
      where: { id: id },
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
        modules: {
          where: {
            status: "active",
          },
          orderBy: {
            order: "asc",
          },
          include: {
            _count: {
              select: {
                sections: true,
              },
            },
          },
        },
      },
    });

    if (!course) {
      return NextResponse.json(
        { ok: false, error: "课程不存在" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      course,
    });
  } catch (error: any) {
    console.error("获取课程失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// PATCH /api/courses/[id] - 更新课程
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
        { ok: false, error: "只有任务教师可以更新课程" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { subject, name, description, icon, order, status } = body;

    const course = await prisma.course.update({
      where: { id: id },
      data: {
        ...(subject !== undefined && { subject }),
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description }),
        ...(icon !== undefined && { icon }),
        ...(order !== undefined && { order }),
        ...(status !== undefined && { status }),
        updatedById: user.taskTeacher.id,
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
      },
    });

    return NextResponse.json({
      ok: true,
      course,
    });
  } catch (error: any) {
    console.error("更新课程失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// DELETE /api/courses/[id] - 删除/归档课程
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
        { ok: false, error: "只有任务教师或管理员可以删除课程" },
        { status: 403 }
      );
    }

    // 统计影响范围
    const moduleCount = await prisma.module.count({
      where: { courseId: id, status: "active" },
    });

    const sectionCount = await prisma.section.count({
      where: {
        module: { courseId: id },
        status: "active",
      },
    });

    // 检查是否有引用
    const hasReferences = await prisma.taskReference.count({
      where: {
        OR: [
          {
            section: {
              module: {
                courseId: id,
              },
            },
          },
          {
            contentBlock: {
              section: {
                module: {
                  courseId: id,
                },
              },
            },
          },
        ],
      },
    });

    if (hasReferences > 0) {
      // 如果有引用,只能归档
      const course = await prisma.course.update({
        where: { id: id },
        data: {
          status: "archived",
          updatedById: user.taskTeacher?.id,
        },
      });

      return NextResponse.json({
        ok: true,
        message: `课程已归档(因为被 ${hasReferences} 个任务引用)`,
        affectedModules: moduleCount,
        affectedSections: sectionCount,
        taskReferences: hasReferences,
        course,
      });
    }

    // 如果没有引用且是管理员,可以硬删除
    if (user.admin) {
      await prisma.course.delete({
        where: { id: id },
      });

      return NextResponse.json({
        ok: true,
        message: "课程已删除",
        affectedModules: moduleCount,
        affectedSections: sectionCount,
      });
    }

    // 否则归档
    const course = await prisma.course.update({
      where: { id: id },
      data: {
        status: "archived",
        updatedById: user.taskTeacher?.id,
      },
    });

    return NextResponse.json({
      ok: true,
      message: "课程已归档",
      affectedModules: moduleCount,
      affectedSections: sectionCount,
      course,
    });
  } catch (error: any) {
    console.error("删除课程失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
