import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import CourseLibraryReadonlyClient from "./CourseLibraryReadonlyClient";
import { prisma } from "@/lib/prisma";

export default async function InClassTeacherCourseLibraryPage() {
  const me = await getCurrentUser();
  if (!me) redirect("/login");

  if (me.role !== "in_class_teacher") {
    redirect("/unauthorized");
  }

  // 获取所有活跃的课程
  const coursesRaw = await prisma.course.findMany({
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

  // 序列化数据以避免 BigInt 和 Date 问题
  const courses = JSON.parse(JSON.stringify(coursesRaw));

  return <CourseLibraryReadonlyClient initialCourses={courses} />;
}
