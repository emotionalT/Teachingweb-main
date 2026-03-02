import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentTaskTeacher } from "@/lib/auth";

// POST /api/question-sets/[id]/questions - 添加题目到题集
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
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

    const { questionId } = await req.json();

    if (!questionId) {
      return NextResponse.json(
        { ok: false, error: "题目ID为必填项" },
        { status: 400 }
      );
    }

    // 检查题集是否存在
    const questionSet = await prisma.questionSet.findUnique({
      where: { id },
      include: {
        questions: true,
      },
    });

    if (!questionSet) {
      return NextResponse.json(
        { ok: false, error: "题集不存在" },
        { status: 404 }
      );
    }

    // 检查题目是否已在题集中
    const existing = questionSet.questions.find((q) => q.questionId === questionId);
    if (existing) {
      return NextResponse.json(
        { ok: false, error: "该题目已在题集中" },
        { status: 400 }
      );
    }

    // 添加题目到题集
    const maxOrder = questionSet.questions.length > 0
      ? Math.max(...questionSet.questions.map((q) => q.order))
      : 0;

    const questionSetItem = await prisma.questionSetItem.create({
      data: {
        setId: id,
        questionId,
        order: maxOrder + 1,
      },
    });

    return NextResponse.json({ ok: true, item: questionSetItem });
  } catch (error: any) {
    console.error("添加题目到题集失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
