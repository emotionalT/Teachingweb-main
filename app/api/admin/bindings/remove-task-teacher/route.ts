import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { logBindingRemove } from "@/lib/audit";
import { getCurrentAdmin } from "@/lib/auth";

export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "未授权" }, { status: 401 });
  }

  const headersList = await headers();
  const ip = headersList.get("x-forwarded-for") || headersList.get("x-real-ip") || "unknown";

  try {
    const { bindingId } = await request.json();

    if (!bindingId) {
      return NextResponse.json(
        { error: "请提供绑定ID" },
        { status: 400 }
      );
    }

    // 查找 ClassTaskTeacher 记录
    const binding = await prisma.classTaskTeacher.findUnique({
      where: { id: bindingId },
      include: {
        taskTeacher: {
          include: { user: true },
        },
        class: true,
      },
    });

    if (!binding) {
      return NextResponse.json(
        { error: "绑定记录不存在" },
        { status: 404 }
      );
    }

    // 删除绑定
    await prisma.classTaskTeacher.delete({
      where: { id: bindingId },
    });

    // 记录审计日志
    await logBindingRemove(
      admin.id,
      admin.email,
      "task_teacher_class",
      bindingId,
      "管理员手动移除",
      {
        teacherEmail: binding.taskTeacher.user?.email,
        teacherName: binding.taskTeacher.name,
        classId: binding.classId,
        className: binding.class.name,
      },
      ip
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("移除任务教师失败:", error);
    return NextResponse.json(
      { error: "操作失败" },
      { status: 500 }
    );
  }
}
