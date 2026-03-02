import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// DELETE - 从复习题库移除题目
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
    }

    if (me.activeRole !== "student") {
      return NextResponse.json({ ok: false, error: "仅限学生使用" }, { status: 403 });
    }

    const { id } = await params;

    // 验证题目属于当前学生
    const question = await prisma.savedQuestion.findFirst({
      where: {
        id,
        studentId: me.id,
      },
    });

    if (!question) {
      return NextResponse.json(
        { ok: false, error: "题目不存在" },
        { status: 404 }
      );
    }

    await prisma.savedQuestion.delete({
      where: { id },
    });

    return NextResponse.json({ ok: true });
  } catch (error: any) {
    console.error("删除复习题目失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}

// PATCH - 更新题目备注或练习记录
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
    }

    if (me.activeRole !== "student") {
      return NextResponse.json({ ok: false, error: "仅限学生使用" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const { note, practiceResult } = body;

    // 验证题目属于当前学生
    const question = await prisma.savedQuestion.findFirst({
      where: {
        id,
        studentId: me.id,
      },
    });

    if (!question) {
      return NextResponse.json(
        { ok: false, error: "题目不存在" },
        { status: 404 }
      );
    }

    const updateData: any = {};

    if (note !== undefined) {
      updateData.note = note;
    }

    // 更新练习记录
    if (practiceResult !== undefined) {
      updateData.practiceCount = { increment: 1 };
      updateData.lastPracticedAt = new Date();
      if (practiceResult === true) {
        updateData.correctCount = { increment: 1 };
      }
    }

    const updated = await prisma.savedQuestion.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({
      ok: true,
      question: {
        id: updated.id,
        note: updated.note,
        practiceCount: updated.practiceCount,
        correctCount: updated.correctCount,
        lastPracticedAt: updated.lastPracticedAt,
      },
    });
  } catch (error: any) {
    console.error("更新复习题目失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
