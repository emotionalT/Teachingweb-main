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
    const { bindingId, reason } = await request.json();

    if (!bindingId) {
      return NextResponse.json(
        { error: "请提供教师ID" },
        { status: 400 }
      );
    }

    // 查找教师
    const teacher = await prisma.inClassTeacher.findUnique({
      where: { id: bindingId },
      include: {
        user: true,
        class: true,
      },
    });

    if (!teacher) {
      return NextResponse.json(
        { error: "教师不存在" },
        { status: 404 }
      );
    }

    if (!teacher.classId) {
      return NextResponse.json(
        { error: "教师未加入任何班级" },
        { status: 400 }
      );
    }

    const className = teacher.class?.name;
    const classId = teacher.classId;

    // 移出班级
    await prisma.inClassTeacher.update({
      where: { id: bindingId },
      data: {
        classId: null,
      },
    });

    // 记录审计日志
    await logBindingRemove(
      admin.id,
      admin.email,
      "teacher_class",
      bindingId,
      reason || "管理员手动移除",
      {
        teacherEmail: teacher.user?.email,
        teacherName: teacher.name,
        classId,
        className,
      },
      ip
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("移出班级失败:", error);
    return NextResponse.json(
      { error: "操作失败" },
      { status: 500 }
    );
  }
}
