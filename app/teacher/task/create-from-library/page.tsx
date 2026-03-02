import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import CreateTaskFromLibraryClient from "./CreateTaskFromLibraryClient";

export default async function CreateTaskFromLibraryPage() {
  const me = await getCurrentUser();
  if (!me || me.role !== "task_teacher") {
    redirect("/unauthorized");
  }

  // 检查是否有关联的TaskTeacher
  if (!me.taskTeacher?.id) {
    redirect("/unauthorized");
  }

  // 只获取课程基本信息，模块和章节按需加载
  const courses = await prisma.course.findMany({
    where: { status: "active" },
    orderBy: { order: "asc" },
    select: {
      id: true,
      name: true,
      subject: true,
      description: true,
      order: true,
      _count: {
        select: { modules: true },
      },
    },
  });

  // 获取当前教师的班级及学生
  const classes = await prisma.class.findMany({
    where: {
      teacherId: me.id,
      archived: false,
    },
    orderBy: { name: "asc" },
    include: {
      students: {
        orderBy: { name: "asc" },
        select: {
          id: true,
          email: true,
          name: true,
        },
      },
    },
  });

  return (
    <CreateTaskFromLibraryClient
      courses={courses}
      classes={classes}
      teacherId={me.taskTeacher.id}
    />
  );
}
