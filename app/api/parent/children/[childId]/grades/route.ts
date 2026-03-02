import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ childId: string }> }
) {
  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json({ ok: false, error: "Not logged in" }, { status: 401 });
  }

  const { childId } = await params;

  try {
    const user = await prisma.user.findUnique({
      where: { id: me.id },
      include: {
        roles: true,
        parent: {
          include: {
            children: true,
          },
        },
      },
    });

    if (!user || me.activeRole !== "parent" || !user.parent) {
      return NextResponse.json({ ok: false, error: "Not a parent" }, { status: 403 });
    }

    const hasAccess = user.parent.children.some((pc) => pc.childId === childId);
    if (!hasAccess) {
      return NextResponse.json({ ok: false, error: "Access denied" }, { status: 403 });
    }

    const submissions = await prisma.submission.findMany({
      where: {
        userId: childId,
        status: "graded",
        score: { not: null },
        task: { type: { in: ["测验", "考试"] } },
      },
      include: {
        task: {
          select: {
            id: true,
            title: true,
            subject: true,
            maxScore: true,
            rubric: {
              select: {
                dimensions: true,
              },
            },
          },
        },
        aiGradings: {
          where: { adopted: true },
          select: {
            breakdown: true,
            improvements: true,
          },
          take: 1,
        },
        taskQuestionAttempts: {
          select: {
            isCorrect: true,
          },
        },
      },
      orderBy: { gradedAt: "desc" },
    });

    const grades = submissions.map((sub) => {
      const percentage = ((sub.score || 0) / sub.task.maxScore) * 100;
      const gradeLevel =
        percentage >= 90
          ? "A"
          : percentage >= 80
          ? "B"
          : percentage >= 70
          ? "C"
          : percentage >= 60
          ? "D"
          : "F";

      let dimensionScores: Array<{ name: string; score: number; maxScore: number }> = [];
      if (sub.aiGradings[0]?.breakdown) {
        try {
          const breakdown = JSON.parse(sub.aiGradings[0].breakdown);
          dimensionScores = breakdown.map((d: { dimension: string; points: number; maxPoints: number }) => ({
            name: d.dimension,
            score: d.points,
            maxScore: d.maxPoints,
          }));
        } catch {}
      }

      let improvementDirection = "";
      if (sub.aiGradings[0]?.improvements) {
        try {
          const improvements = JSON.parse(sub.aiGradings[0].improvements);
          if (improvements.length > 0) {
            improvementDirection = improvements[0];
          }
        } catch {}
      }

      const wrongAnswerCount = sub.taskQuestionAttempts.filter((a) => !a.isCorrect).length;

      return {
        taskId: sub.task.id,
        taskTitle: sub.task.title,
        subject: sub.task.subject,
        score: sub.score,
        maxScore: sub.task.maxScore,
        gradeLevel,
        feedback: sub.feedback || "",
        improvementDirection,
        gradedAt: sub.gradedAt?.toISOString(),
        dimensionScores,
        wrongAnswerCount,
      };
    });

    return NextResponse.json({ ok: true, grades });
  } catch (error) {
    console.error("Failed to fetch child grades:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to fetch grades" },
      { status: 500 }
    );
  }
}
