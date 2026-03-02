import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentTaskTeacher } from "@/lib/auth";

// DELETE /api/question-sets/[id]/questions/[itemId] - 从题集中移除题目
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string; itemId: string }> }
) {
  try {
    const { id, itemId } = await params;
    const session = await getCurrentTaskTeacher();

    if (!session?.user) {
      return NextResponse.json({ ok: false, error: "未授权" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email! },
      include: { taskTeacher: true },
    });

    if (!user || !user.taskTeacher) {
      return NextResponse.json(
        { ok: false, error: "只有任务教师可以管理题集" },
        { status: 403 }
      );
    }

    // 删除题集项
    await prisma.questionSetItem.delete({
      where: { id: itemId },
    });

    return NextResponse.json({ ok: true, message: "题目已移除" });
  } catch (error: any) {
    console.error("移除题目失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
