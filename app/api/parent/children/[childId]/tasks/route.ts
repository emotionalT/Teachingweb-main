import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

/**
 * GET /api/parent/children/[childId]/tasks
 * Get tasks for a specific child (parent view - limited info)
 *
 * Parent can see:
 * - Task title
 * - Status: completed or "in progress" (no details for incomplete)
 * - Score and teacher feedback for completed tasks
 *
 * Parent CANNOT see:
 * - Incomplete task details
 * - Draft content
 * - AI conversation
 */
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
    // Verify parent has access to this child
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

    // Get assignments for this child
    const assignments = await prisma.assignment.findMany({
      where: { studentId: childId },
      include: {
        task: {
          select: {
            id: true,
            title: true,
            subject: true,
            maxScore: true,
            dueDate: true,
          },
        },
      },
      orderBy: { assignedAt: "desc" },
    });

    // Get submissions for this child
    const submissions = await prisma.submission.findMany({
      where: { userId: childId },
      select: {
        taskId: true,
        status: true,
        score: true,
        feedback: true,
        gradedAt: true,
        version: true,
      },
      orderBy: { version: "desc" },
    });

    // Build task list for parent view
    const tasks = assignments.map((assignment) => {
      const submission = submissions.find((s) => s.taskId === assignment.taskId);
      const isCompleted = submission?.status === "graded" && submission.score !== null;

      return {
        id: assignment.task.id,
        title: assignment.task.title,
        subject: assignment.task.subject,
        dueDate: assignment.task.dueDate?.toISOString(),
        maxScore: assignment.task.maxScore,
        // For parent view: only show "completed" or "in progress"
        status: isCompleted ? "completed" : "in_progress",
        // Only show score and feedback for completed tasks
        ...(isCompleted && {
          score: submission.score,
          feedback: submission.feedback,
          gradedAt: submission.gradedAt?.toISOString(),
        }),
      };
    });

    return NextResponse.json({ ok: true, tasks });
  } catch (error) {
    console.error("Failed to fetch child tasks:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to fetch tasks" },
      { status: 500 }
    );
  }
}
