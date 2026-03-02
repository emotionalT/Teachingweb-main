const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  const email = "admin@test.com";
  const password = "admin123";
  const name = "管理员";

  // 检查是否已存在
  const existing = await prisma.user.findUnique({
    where: { email },
  });

  if (existing) {
    console.log("管理员账号已存在:", email);
    console.log("密码: admin123");
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  // 创建用户
  const user = await prisma.user.create({
    data: {
      email,
      name,
      password: hashedPassword,
      status: "active",
      activatedAt: new Date(),
    },
  });

  // 创建管理员详情
  const admin = await prisma.admin.create({
    data: {
      name,
      email,
      user: { connect: { id: user.id } },
    },
  });

  // 更新用户关联
  await prisma.user.update({
    where: { id: user.id },
    data: { adminId: admin.id },
  });

  // 创建角色
  await prisma.userRole.create({
    data: {
      userId: user.id,
      role: "admin",
      isPrimary: true,
      isActive: true,
    },
  });

  console.log("=================================");
  console.log("管理员账号创建成功！");
  console.log("邮箱:", email);
  console.log("密码:", password);
  console.log("=================================");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
