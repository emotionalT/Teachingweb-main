import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// 获取学生的笔记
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

    const notes = await prisma.teacherNote.findMany({
      where: {
        teacherId: inClassTeacher.id,
        studentId,
        archived: false,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      ok: true,
      notes: notes.map(note => ({
        id: note.id,
        content: note.content,
        severity: note.severity,
        createdAt: note.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("Get notes error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// 添加笔记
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
    const { content, severity = "normal" } = await request.json();

    if (!content || typeof content !== "string") {
      return NextResponse.json({ error: "Content is required" }, { status: 400 });
    }

    if (!["normal", "attention", "urgent"].includes(severity)) {
      return NextResponse.json({ error: "Invalid severity" }, { status: 400 });
    }

    const inClassTeacher = await prisma.inClassTeacher.findUnique({
      where: { id: currentUser.inClassTeacher.id },
    });

    if (!inClassTeacher) {
      return NextResponse.json({ error: "In-class teacher not found" }, { status: 403 });
    }

    // 验证学生属于同一班级
    const student = await prisma.user.findUnique({
      where: { id: studentId },
    });

    if (!student || student.studentClassId !== inClassTeacher.classId) {
      return NextResponse.json({ error: "Student not in your class" }, { status: 403 });
    }

    const note = await prisma.teacherNote.create({
      data: {
        teacherId: inClassTeacher.id,
        studentId,
        content,
        severity,
      },
    });

    return NextResponse.json({
      ok: true,
      note: {
        id: note.id,
        content: note.content,
        severity: note.severity,
        createdAt: note.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("Create note error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// 更新笔记
export async function PUT(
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
    const { noteId, content, severity } = await request.json();

    if (!noteId) {
      return NextResponse.json({ error: "Note ID is required" }, { status: 400 });
    }

    if (!content || typeof content !== "string") {
      return NextResponse.json({ error: "Content is required" }, { status: 400 });
    }

    if (severity && !["normal", "attention", "urgent"].includes(severity)) {
      return NextResponse.json({ error: "Invalid severity" }, { status: 400 });
    }

    const inClassTeacher = await prisma.inClassTeacher.findUnique({
      where: { id: currentUser.inClassTeacher.id },
    });

    if (!inClassTeacher) {
      return NextResponse.json({ error: "In-class teacher not found" }, { status: 403 });
    }

    // 验证笔记属于该教师和学生
    const existingNote = await prisma.teacherNote.findFirst({
      where: {
        id: noteId,
        teacherId: inClassTeacher.id,
        studentId,
      },
    });

    if (!existingNote) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 });
    }

    const updatedNote = await prisma.teacherNote.update({
      where: { id: noteId },
      data: {
        content,
        severity: severity || existingNote.severity,
      },
    });

    return NextResponse.json({
      ok: true,
      note: {
        id: updatedNote.id,
        content: updatedNote.content,
        severity: updatedNote.severity,
        createdAt: updatedNote.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("Update note error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// 删除笔记
export async function DELETE(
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
    const url = new URL(request.url);
    const noteId = url.searchParams.get("noteId");

    if (!noteId) {
      return NextResponse.json({ error: "Note ID is required" }, { status: 400 });
    }

    const inClassTeacher = await prisma.inClassTeacher.findUnique({
      where: { id: currentUser.inClassTeacher.id },
    });

    if (!inClassTeacher) {
      return NextResponse.json({ error: "In-class teacher not found" }, { status: 403 });
    }

    // 验证笔记属于该教师和学生
    const existingNote = await prisma.teacherNote.findFirst({
      where: {
        id: noteId,
        teacherId: inClassTeacher.id,
        studentId,
      },
    });

    if (!existingNote) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 });
    }

    await prisma.teacherNote.delete({
      where: { id: noteId },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Delete note error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
