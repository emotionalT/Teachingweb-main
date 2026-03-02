import { prisma } from "../lib/prisma";
import bcrypt from "bcryptjs";

/**
 * 初始管理员 Seed 脚本
 *
 * 使用方法:
 *   npx tsx scripts/seedAdmin.ts
 *
 * 或通过环境变量自定义:
 *   ADMIN_EMAIL=xxx ADMIN_PASSWORD=xxx npx tsx scripts/seedAdmin.ts
 */
async function main() {
  // 支持环境变量配置，或使用默认值
  const email = process.env.ADMIN_EMAIL || "yuzhiyan0319@gmail.com";
  const password = process.env.ADMIN_PASSWORD || "admin123";
  const name = process.env.ADMIN_NAME || "系统管理员";

  console.log("\n正在创建初始管理员账号...\n");

  // 检查是否已存在
  const existing = await prisma.user.findUnique({
    where: { email },
    include: { roles: true },
  });

  if (existing) {
    // 检查是否已有管理员角色
    const hasAdminRole = existing.roles.some((r) => r.role === "admin");
    if (hasAdminRole) {
      console.log("=================================");
      console.log("管理员账号已存在!");
      console.log("邮箱:", email);
      console.log("如需重置密码，请使用忘记密码功能");
      console.log("=================================\n");
      return;
    }
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  // 使用事务确保数据一致性
  const result = await prisma.$transaction(async (tx) => {
    // 创建或更新用户
    let user;
    if (existing) {
      // 如果用户存在但没有管理员角色，添加管理员角色
      user = existing;
    } else {
      // 创建新用户
      user = await tx.user.create({
        data: {
          email,
          name,
          password: hashedPassword,
          status: "active",
          activatedAt: new Date(),
          mustChangePassword: true, // 首次登录强制改密
        },
      });
    }

    // 创建管理员详情
    const admin = await tx.admin.create({
      data: {
        name,
        email,
        user: { connect: { id: user.id } },
      },
    });

    // 更新用户关联
    await tx.user.update({
      where: { id: user.id },
      data: {
        adminId: admin.id,
        mustChangePassword: true, // 确保强制改密
      },
    });

    // 创建角色
    await tx.userRole.create({
      data: {
        userId: user.id,
        role: "admin",
        isPrimary: true,
        isActive: true,
      },
    });

    return user;
  });

  console.log("=================================");
  console.log("  初始管理员账号创建成功!");
  console.log("=================================");
  console.log("");
  console.log("  邮箱:     ", email);
  console.log("  密码:     ", password);
  console.log("");
  console.log("  首次登录后将强制修改密码");
  console.log("=================================\n");
}

main()
  .catch((error) => {
    console.error("创建管理员失败:", error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
