import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// 加入班级
export async function POST(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!currentUser.inClassTeacher) {
      return NextResponse.json({ error: "Not an in-class teacher" }, { status: 403 });
    }

    const { classCode } = await request.json();

    if (!classCode || typeof classCode !== "string") {
      return NextResponse.json({ error: "Class code is required" }, { status: 400 });
    }

    // 获取随堂教师信息
    const inClassTeacher = await prisma.inClassTeacher.findUnique({
      where: { id: currentUser.inClassTeacher.id },
    });

    if (!inClassTeacher) {
      return NextResponse.json({ error: "In-class teacher not found" }, { status: 403 });
    }

    // 如果已经加入了班级
    if (inClassTeacher.classId) {
      return NextResponse.json({ error: "You have already joined a class" }, { status: 400 });
    }

    // 查找班级
    const classData = await prisma.class.findFirst({
      where: { code: classCode.toUpperCase() },
    });

    if (!classData) {
      return NextResponse.json({ error: "Class not found" }, { status: 404 });
    }

    // 更新随堂教师的班级
    await prisma.inClassTeacher.update({
      where: { id: inClassTeacher.id },
      data: { classId: classData.id },
    });

    return NextResponse.json({
      ok: true,
      className: classData.name,
    });
  } catch (error) {
    console.error("Join class error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
