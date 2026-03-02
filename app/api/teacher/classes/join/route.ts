import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const me = await getCurrentUser();

    if (!me || me.role !== "task_teacher") {
      return NextResponse.json({ ok: false, error: "未授权" }, { status: 401 });
    }

    if (!me.taskTeacher) {
      return NextResponse.json({ ok: false, error: "任务教师信息不存在" }, { status: 403 });
    }

    const { classCode } = await request.json();

    if (!classCode || typeof classCode !== "string") {
      return NextResponse.json({ ok: false, error: "请输入班级代码" }, { status: 400 });
    }

    // 查找班级
    const targetClass = await prisma.class.findUnique({
      where: { code: classCode.toUpperCase() },
      include: {
        teacher: true,
      },
    });

    if (!targetClass) {
      return NextResponse.json({ ok: false, error: "班级不存在，请检查代码是否正确" }, { status: 404 });
    }

    if (targetClass.archived) {
      return NextResponse.json({ ok: false, error: "该班级已归档，无法加入" }, { status: 400 });
    }

    // 检查是否已经是该班级的教师
    if (targetClass.teacherId === me.id) {
      return NextResponse.json({ ok: false, error: "您已经是该班级的创建者" }, { status: 400 });
    }

    // 检查是否已经关联了该班级（作为协作教师）
    const existingRelation = await prisma.classTaskTeacher.findUnique({
      where: {
        classId_taskTeacherId: {
          classId: targetClass.id,
          taskTeacherId: me.taskTeacher.id,
        },
      },
    });

    if (existingRelation) {
      return NextResponse.json({ ok: false, error: "您已经加入了该班级" }, { status: 400 });
    }

    // 创建关联关系
    await prisma.classTaskTeacher.create({
      data: {
        classId: targetClass.id,
        taskTeacherId: me.taskTeacher.id,
      },
    });

    return NextResponse.json({
      ok: true,
      class: {
        id: targetClass.id,
        name: targetClass.name,
        code: targetClass.code,
      },
    });
  } catch (error) {
    console.error("加入班级失败:", error);
    return NextResponse.json({ ok: false, error: "操作失败" }, { status: 500 });
  }
}
