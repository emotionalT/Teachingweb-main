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

    const inClassTeacher = await prisma.inClassTeacher.findUnique({
      where: { id: currentUser.inClassTeacher.id },
    });

    if (!inClassTeacher) {
      return NextResponse.json({ error: "In-class teacher not found" }, { status: 403 });
    }

    // 获取所有urgent和attention级别的笔记
    const alerts = await prisma.teacherNote.findMany({
      where: {
        teacherId: inClassTeacher.id,
        severity: { in: ["urgent", "attention"] },
      },
      include: {
        student: {
          select: { name: true },
        },
      },
      orderBy: [
        { severity: "desc" }, // urgent优先
        { createdAt: "desc" },
      ],
    });

    return NextResponse.json({
      ok: true,
      alerts: alerts.map(alert => ({
        id: alert.id,
        studentId: alert.studentId,
        studentName: alert.student.name,
        content: alert.content,
        severity: alert.severity,
        createdAt: alert.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("Get alerts error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
