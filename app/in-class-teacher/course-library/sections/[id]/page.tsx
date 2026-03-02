import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import SectionDetailReadonlyClient from "./SectionDetailReadonlyClient";

export default async function InClassTeacherSectionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const me = await getCurrentUser();
  if (!me || me.role !== "in_class_teacher") {
    redirect("/unauthorized");
  }

  const sectionRaw = await prisma.section.findUnique({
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
        },
      },
      questions: {
        where: { status: "active" },
        orderBy: { createdAt: "asc" },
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

  if (!sectionRaw) {
    redirect("/in-class-teacher/course-library");
  }

  // 序列化数据以避免 BigInt 和 Date 问题
  const section = JSON.parse(JSON.stringify(sectionRaw));

  return <SectionDetailReadonlyClient section={section} />;
}
