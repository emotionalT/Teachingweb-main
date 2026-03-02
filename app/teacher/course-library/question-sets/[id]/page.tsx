import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import QuestionSetDetailClient from "./QuestionSetDetailClient";

export default async function QuestionSetDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const me = await getCurrentUser();
  if (!me || me.role !== "task_teacher") {
    redirect("/unauthorized");
  }

  const questionSet = await prisma.questionSet.findUnique({
    where: { id },
    include: {
      section: {
        include: {
          module: {
            include: {
              course: {
                select: { id: true, name: true, subject: true },
              },
            },
          },
        },
      },
      createdBy: {
        select: { name: true, email: true },
      },
      questions: {
        orderBy: { order: "asc" },
        include: {
          question: {
            include: {
              _count: {
                select: { attempts: true },
              },
            },
          },
        },
      },
    },
  });

  if (!questionSet) {
    redirect("/teacher/course-library");
  }

  // 获取该章节的所有可用题目
  const availableQuestions = questionSet.sectionId
    ? await prisma.question.findMany({
        where: {
          sectionId: questionSet.sectionId,
          status: "active",
        },
        orderBy: { createdAt: "desc" },
      })
    : [];

  return (
    <QuestionSetDetailClient
      questionSet={questionSet}
      availableQuestions={availableQuestions}
    />
  );
}
