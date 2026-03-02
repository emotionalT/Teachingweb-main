import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import QuestionSetDetailReadonlyClient from "./QuestionSetDetailReadonlyClient";

export default async function InClassTeacherQuestionSetDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const me = await getCurrentUser();
  if (!me || me.role !== "in_class_teacher") {
    redirect("/unauthorized");
  }

  const questionSetRaw = await prisma.questionSet.findUnique({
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
          question: true,
        },
      },
    },
  });

  if (!questionSetRaw) {
    redirect("/in-class-teacher/course-library");
  }

  // 序列化数据以避免 BigInt 和 Date 问题
  const questionSet = JSON.parse(JSON.stringify(questionSetRaw));

  return <QuestionSetDetailReadonlyClient questionSet={questionSet} />;
}
