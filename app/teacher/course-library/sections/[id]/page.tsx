import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import SectionDetailClient from "./SectionDetailClient";

export default async function SectionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const me = await getCurrentUser();
  if (!me || me.role !== "task_teacher") {
    redirect("/unauthorized");
  }

  const section = await prisma.section.findUnique({
    where: { id },
    include: {
      module: {
        include: {
          course: {
            select: { id: true, name: true, subject: true },
          },
        },
      },
      createdBy: {
        select: { name: true, email: true },
      },
      contentBlocks: {
        where: { status: "active" },
        orderBy: { order: "asc" },
        include: {
          versions: {
            orderBy: { createdAt: "desc" },
            take: 1,
          },
          _count: {
            select: { taskReferences: true },
          },
        },
      },
      questions: {
        where: { status: "active" },
        orderBy: { createdAt: "asc" },
        include: {
          _count: {
            select: { attempts: true, feedback: true },
          },
        },
      },
      questionSets: {
        where: { status: "active" },
        orderBy: { createdAt: "asc" },
        include: {
          _count: {
            select: { questions: true },
          },
        },
      },
    },
  });

  if (!section) {
    redirect("/teacher/course-library");
  }

  return <SectionDetailClient section={section} />;
}
