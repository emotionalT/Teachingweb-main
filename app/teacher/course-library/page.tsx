import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import CourseLibraryClient from "./CourseLibraryClient";
import { prisma } from "@/lib/prisma";

export default async function CourseLibraryPage() {
  const me = await getCurrentUser();
  if (!me) redirect("/login");

  if (me.role !== "task_teacher") {
    redirect("/unauthorized");
  }

  // 获取所有课程
  const courses = await prisma.course.findMany({
    where: {
      status: "active",
    },
    include: {
      createdBy: {
        select: {
          name: true,
          email: true,
        },
      },
      _count: {
        select: {
          modules: true,
        },
      },
    },
    orderBy: [
      { order: "asc" },
      { createdAt: "desc" },
    ],
  });

  return <CourseLibraryClient initialCourses={courses} />;
}
