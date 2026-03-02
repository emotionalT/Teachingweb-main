import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!currentUser.inClassTeacher) {
      return NextResponse.json({ error: "Not an in-class teacher" }, { status: 403 });
    }

    // 获取随堂教师信息
    const inClassTeacher = await prisma.inClassTeacher.findUnique({
      where: { id: currentUser.inClassTeacher.id },
      include: {
        class: true,
      },
    });

    if (!inClassTeacher) {
      return NextResponse.json({ error: "In-class teacher not found" }, { status: 403 });
    }

    if (!inClassTeacher.classId) {
      return NextResponse.json({ error: "Not assigned to a class" }, { status: 400 });
    }

    // 获取班级学生列表（通过User的studentClassId）
    const students = await prisma.user.findMany({
      where: {
        studentClassId: inClassTeacher.classId,
        roles: { some: { role: "student", isActive: true } },
      },
      include: {
        submissions: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
      orderBy: { name: "asc" },
    });

    // 获取每个学生的笔记数
    const studentNotes = await prisma.teacherNote.groupBy({
      by: ["studentId"],
      where: {
        teacherId: inClassTeacher.id,
        studentId: { in: students.map(s => s.id) },
      },
      _count: { id: true },
    });

    const notesMap = new Map(studentNotes.map(n => [n.studentId, n._count.id]));

    return NextResponse.json({
      ok: true,
      className: inClassTeacher.class?.name,
      students: students.map(student => ({
        id: student.id,
        name: student.name,
        email: student.email,
        lastActive: student.submissions[0]?.createdAt?.toISOString() || null,
        noteCount: notesMap.get(student.id) || 0,
      })),
    });
  } catch (error) {
    console.error("Get students error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
