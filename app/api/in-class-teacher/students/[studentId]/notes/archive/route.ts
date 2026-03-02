import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// 归档某个日期范围内的笔记
export async function POST(
  request: Request,
  { params }: { params: Promise<{ studentId: string }> }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!currentUser.inClassTeacher) {
      return NextResponse.json({ error: "Not an in-class teacher" }, { status: 403 });
    }

    const { studentId } = await params;
    const { startDate, endDate } = await request.json();

    if (!startDate || !endDate) {
      return NextResponse.json({ error: "Start date and end date are required" }, { status: 400 });
    }

    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);

    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);

    if (start > end) {
      return NextResponse.json({ error: "Start date must be before end date" }, { status: 400 });
    }

    const inClassTeacher = await prisma.inClassTeacher.findUnique({
      where: { id: currentUser.inClassTeacher.id },
    });

    if (!inClassTeacher) {
      return NextResponse.json({ error: "In-class teacher not found" }, { status: 403 });
    }

    // 查找符合条件的笔记
    const notesToArchive = await prisma.teacherNote.findMany({
      where: {
        teacherId: inClassTeacher.id,
        studentId,
        createdAt: {
          gte: start,
          lte: end,
        },
        archived: false,
      },
    });

    if (notesToArchive.length === 0) {
      return NextResponse.json({
        ok: true,
        archivedCount: 0,
        message: "No notes found in the specified date range"
      });
    }

    // 批量归档笔记
    const result = await prisma.teacherNote.updateMany({
      where: {
        id: { in: notesToArchive.map(n => n.id) },
      },
      data: {
        archived: true,
        archivedAt: new Date(),
      },
    });

    return NextResponse.json({
      ok: true,
      archivedCount: result.count,
      message: `Successfully archived ${result.count} notes`,
    });
  } catch (error) {
    console.error("Archive notes error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// 获取已归档的笔记
export async function GET(
  request: Request,
  { params }: { params: Promise<{ studentId: string }> }
) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!currentUser.inClassTeacher) {
      return NextResponse.json({ error: "Not an in-class teacher" }, { status: 403 });
    }

    const { studentId } = await params;

    const inClassTeacher = await prisma.inClassTeacher.findUnique({
      where: { id: currentUser.inClassTeacher.id },
    });

    if (!inClassTeacher) {
      return NextResponse.json({ error: "In-class teacher not found" }, { status: 403 });
    }

    const archivedNotes = await prisma.teacherNote.findMany({
      where: {
        teacherId: inClassTeacher.id,
        studentId,
        archived: true,
      },
      orderBy: { archivedAt: "desc" },
    });

    return NextResponse.json({
      ok: true,
      archivedNotes: archivedNotes.map(note => ({
        id: note.id,
        content: note.content,
        severity: note.severity,
        createdAt: note.createdAt.toISOString(),
        archivedAt: note.archivedAt?.toISOString() || null,
      })),
    });
  } catch (error) {
    console.error("Get archived notes error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
