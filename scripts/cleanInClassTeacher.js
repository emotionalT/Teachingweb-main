const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient({});

async function main() {
  // 查找随堂教师用户
  const inClassTeachers = await prisma.inClassTeacher.findMany({
    include: {
      user: true,
      classes: true
    }
  });

  console.log("找到的随堂教师:", inClassTeachers.length);
  inClassTeachers.forEach(t => {
    console.log("- ID:", t.id, "名称:", t.name, "关联班级数:", t.classes.length);
  });

  // 清除随堂教师与班级的关联
  for (const teacher of inClassTeachers) {
    if (teacher.classes.length > 0) {
      console.log("\n清除", teacher.name, "的班级关联...");

      // 删除 ClassInClassTeacher 关联记录
      const deleted = await prisma.classInClassTeacher.deleteMany({
        where: {
          inClassTeacherId: teacher.id
        }
      });

      console.log("已删除关联记录:", deleted.count);
    }
  }

  console.log("\n清理完成！随堂教师现在需要重新加入班级。");
}

main()
  .then(() => prisma.$disconnect())
  .catch(e => {
    console.error(e);
    prisma.$disconnect();
  });
