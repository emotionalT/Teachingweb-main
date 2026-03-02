// app/student/dashboard/page.tsx
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import StudentDashboardClient from "./StudentDashboardClient";
import { LearningMode, ScopeSnapshotStatus } from "@prisma/client";

function normalizeRole(raw: string | null | undefined): string {
  return String(raw ?? "").trim().toUpperCase();
}

function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

async function getTodayFeedback(userId: string) {
  try {
    const dateISO = todayISO();
    const feedback = await prisma.feedback.findUnique({
      where: {
        userId_dateISO: {
          userId,
          dateISO,
        },
      },
    });
    return feedback;
  } catch (error) {
    console.error("获取今日反馈失败:", error);
    return null;
  }
}

export default async function StudentDashboardPage() {
  // 用登录态拿用户
  const me = await getCurrentUser();

  // 未登录：回登录页
  if (!me) {
    redirect("/login");
  }

  // role 兼容大小写（student / STUDENT）
  if (normalizeRole(me.role) !== "STUDENT") {
    notFound();
  }

  const userId = me.id;

  let todayFeedback: Awaited<ReturnType<typeof getTodayFeedback>> = null;
  let tasks: any[] = [];
  let classInfo: { id: string; name: string; code: string; learningMode: string } | null = null;
  let selfStudyProgress: {
    totalSections: number;
    completedSections: number;
    recentSections: { id: string; name: string; completed: boolean }[];
  } | null = null;

  try {
    todayFeedback = await getTodayFeedback(userId);

    // 获取学生所在班级信息
    if (me.studentClassId) {
      const classData = await prisma.class.findUnique({
        where: { id: me.studentClassId },
        select: {
          id: true,
          name: true,
          code: true,
          learningMode: true,
        },
      });
      if (classData) {
        classInfo = {
          id: classData.id,
          name: classData.name,
          code: classData.code,
          learningMode: classData.learningMode,
        };

        // 如果是自学模式，获取自学进度
        if (classData.learningMode === LearningMode.SELF_STUDY) {
          // 获取活跃快照
          const activeSnapshot = await prisma.learnableScopeSnapshot.findFirst({
            where: {
              classId: classData.id,
              status: ScopeSnapshotStatus.ACTIVE,
            },
            include: {
              items: {
                select: { sectionId: true },
              },
            },
          });

          if (activeSnapshot) {
            const sectionIds = activeSnapshot.items.map((item) => item.sectionId);

            // 获取学习汇总
            const summaries = await prisma.learningSummary.findMany({
              where: {
                studentId: userId,
                classId: classData.id,
                sectionId: { in: sectionIds },
              },
            });

            const completedSections = summaries.filter((s) => s.sectionCompleted).length;

            // 获取最近的 Section 信息
            const sections = await prisma.section.findMany({
              where: { id: { in: sectionIds.slice(0, 3) } },
              select: { id: true, name: true },
            });

            const recentSections = sections.map((sec) => ({
              id: sec.id,
              name: sec.name,
              completed: summaries.some((s) => s.sectionId === sec.id && s.sectionCompleted),
            }));

            selfStudyProgress = {
              totalSections: sectionIds.length,
              completedSections,
              recentSections,
            };
          }
        }
      }
    }

    // 只获取分配给该学生的已发布任务
    const rawTasks = await prisma.task.findMany({
      where: {
        status: "PUBLISHED",
        archived: false,
        assignments: {
          some: {
            studentId: userId,
          },
        },
      },
      include: {
        assignments: {
          where: { studentId: userId },
          select: { studentArchived: true },
        },
      },
      orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    });

    tasks = await Promise.all(
      rawTasks.map(async (task) => {
        let hasSubmissions = false;
        let hasGrade = false;
        let needsResubmit = false;
        let latestScore: number | null = null;

        const latestSubmission = await prisma.submission.findFirst({
          where: {
            taskId: task.id,
            userId,
          },
          orderBy: {
            createdAt: "desc",
          },
        });

        if (latestSubmission) {
          hasSubmissions = true;
          if (latestSubmission.status === "graded" && latestSubmission.score !== null) {
            hasGrade = true;
            latestScore = latestSubmission.score;
            if (latestSubmission.needsResubmit) {
              needsResubmit = true;
            }
          }
        }

        // 获取学生对该任务的归档状态
        const studentArchived = task.assignments?.[0]?.studentArchived ?? false;

        return {
          ...task,
          assignments: undefined, // 不传给客户端
          hasSubmissions,
          hasGrade,
          needsResubmit,
          latestScore,
          studentArchived,
        };
      })
    );
  } catch (error) {
    console.error("获取数据失败:", error);
  }

  return (
    <StudentDashboardClient
      tasks={tasks}
      initialFeedback={todayFeedback}
      userId={userId}
      userEmail={me.email}
      classInfo={classInfo}
      selfStudyProgress={selfStudyProgress}
    />
  );
}
