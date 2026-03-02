import { prisma } from "../lib/prisma";

async function main() {
  // 1. 删除测试用户
  const email = "13938782@qq.com";

  const user = await prisma.user.findUnique({
    where: { email },
    include: { roles: true, taskTeacher: true }
  });

  if (user) {
    // 删除角色
    await prisma.userRole.deleteMany({
      where: { userId: user.id }
    });

    // 删除用户详情表（通过 user 关系）
    if (user.taskTeacher) {
      await prisma.taskTeacher.delete({
        where: { id: user.taskTeacher.id }
      });
    }

    // 删除用户
    await prisma.user.delete({
      where: { id: user.id }
    });

    console.log("已删除用户:", email);
  } else {
    console.log("用户不存在:", email);
  }

  // 2. 设置发件人为 Resend 测试邮箱
  await prisma.systemConfig.upsert({
    where: { key: "email.senderEmail" },
    update: { value: "onboarding@resend.dev" },
    create: { key: "email.senderEmail", value: "onboarding@resend.dev" }
  });

  await prisma.systemConfig.upsert({
    where: { key: "email.senderName" },
    update: { value: "教学管理系统" },
    create: { key: "email.senderName", value: "教学管理系统" }
  });

  console.log("\n已设置发件人为 Resend 测试邮箱: onboarding@resend.dev");

  // 3. 显示当前配置
  const configs = await prisma.systemConfig.findMany({
    where: {
      key: {
        startsWith: "email."
      }
    }
  });

  console.log("\n当前邮件配置:");
  configs.forEach(c => console.log(`  ${c.key} = ${c.value}`));
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
