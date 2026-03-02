import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import CourseDetailReadonlyClient from "./CourseDetailReadonlyClient";
import { prisma } from "@/lib/prisma";

export default async function InClassTeacherCourseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const me = await getCurrentUser();
  if (!me) redirect("/login");

  if (me.role !== "in_class_teacher") {
    redirect("/unauthorized");
  }

  // 获取课程详情
  const courseRaw = await prisma.course.findUnique({
    where: { id },
    include: {
      createdBy: {
        select: {
          name: true,
          email: true,
        },
      },
      updatedBy: {
        select: {
          name: true,
          email: true,
        },
      },
      modules: {
        where: { status: "active" },
        orderBy: {
          order: "asc",
        },
        include: {
          createdBy: {
            select: {
              name: true,
            },
          },
          sections: {
            where: { status: "active" },
            orderBy: {
              order: "asc",
            },
            include: {
              _count: {
                select: {
                  contentBlocks: true,
                  questions: true,
                },
              },
            },
          },
          _count: {
            select: {
              sections: true,
            },
          },
        },
      },
    },
  });

  if (!courseRaw) {
    redirect("/in-class-teacher/course-library");
  }

  // 序列化数据以避免 BigInt 和 Date 问题
  const course = JSON.parse(JSON.stringify(courseRaw));

  return <CourseDetailReadonlyClient course={course} />;
}
