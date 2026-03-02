import { prisma } from "../lib/prisma";

async function main() {
  // 检查当前配置
  const configs = await prisma.systemConfig.findMany({
    where: {
      key: {
        startsWith: "email.",
      },
    },
  });

  console.log("当前邮件配置:");
  configs.forEach((c) => console.log(c.key, "=", c.value));

  // 设置为 resend 模式
  await prisma.systemConfig.upsert({
    where: { key: "email.emailProvider" },
    update: { value: "resend" },
    create: { key: "email.emailProvider", value: "resend" },
  });

  console.log("\n已设置为 resend 模式");

  // 验证
  const updated = await prisma.systemConfig.findUnique({
    where: { key: "email.emailProvider" },
  });
  console.log("当前 provider:", updated?.value);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
