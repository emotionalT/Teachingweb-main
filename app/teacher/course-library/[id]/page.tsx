import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import CourseDetailClient from "./CourseDetailClient";
import { prisma } from "@/lib/prisma";

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const me = await getCurrentUser();
  if (!me) redirect("/login");

  if (me.role !== "task_teacher") {
    redirect("/unauthorized");
  }

  // 获取课程详情
  const course = await prisma.course.findUnique({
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

  if (!course) {
    redirect("/teacher/course-library");
  }

  return <CourseDetailClient course={course} />;
}
