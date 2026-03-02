import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

// POST - 批量删除复习题目
export async function POST(req: NextRequest) {
  try {
    const me = await getCurrentUser();
    if (!me) {
      return NextResponse.json({ ok: false, error: "未登录" }, { status: 401 });
    }

    if (me.activeRole !== "student") {
      return NextResponse.json({ ok: false, error: "仅限学生使用" }, { status: 403 });
    }

    const body = await req.json();
    const { ids } = body;

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { ok: false, error: "请选择要删除的题目" },
        { status: 400 }
      );
    }

    // 只删除属于当前学生的题目
    const result = await prisma.savedQuestion.deleteMany({
      where: {
        id: { in: ids },
        studentId: me.id,
      },
    });

    return NextResponse.json({
      ok: true,
      deletedCount: result.count,
    });
  } catch (error: any) {
    console.error("批量删除复习题目失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "Unknown error" },
      { status: 500 }
    );
  }
}
