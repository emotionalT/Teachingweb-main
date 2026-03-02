const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  // 查找一个学生
  const student = await prisma.user.findFirst({
    where: { roles: { some: { role: "student" } } },
    select: { id: true, name: true },
  });

  if (!student) {
    console.log("没有找到学生，请先创建一个学生账号");
    return;
  }

  console.log("找到学生:", student.name);

  // 查找管理员作为创建者
  const admin = await prisma.user.findFirst({
    where: { roles: { some: { role: "admin" } } },
    select: { id: true },
  });

  if (!admin) {
    console.log("没有找到管理员");
    return;
  }

  // 创建邀请码
  const code = "TEST1234";

  // 先删除可能存在的旧邀请码
  await prisma.parentInvitation.deleteMany({
    where: { code: code },
  });

  const invitation = await prisma.parentInvitation.create({
    data: {
      code: code,
      studentId: student.id,
      createdById: admin.id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7天后过期
      status: "active",
    },
  });

  console.log("创建邀请码成功:", code);
  console.log("访问: http://localhost:3000/register/parent?code=" + code);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
