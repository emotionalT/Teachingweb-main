import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const users = await prisma.user.count();
  const tasks = await prisma.task.count();
  const submissions = await prisma.submission.count();
  const feedbacks = await prisma.feedback.count();
  const uploads = await prisma.upload.count();

  console.log("✅ Seed Summary");
  console.log(`- users: ${users}`);
  console.log(`- tasks: ${tasks}`);
  console.log(`- submissions: ${submissions}`);
  console.log(`- feedbacks: ${feedbacks}`);
  console.log(`- uploads: ${uploads}`);

  const sampleUser = await prisma.user.findFirst({
    orderBy: { createdAt: "asc" },
    include: { roles: { where: { isActive: true } } },
  });
  const sampleTask = await prisma.task.findFirst({ orderBy: { createdAt: "asc" } });

  if (sampleUser) {
    const roleStr = sampleUser.roles.map(r => r.role).join(", ") || "no roles";
    console.log(`- sample user: ${sampleUser.email} (${roleStr}) id=${sampleUser.id}`);
  }
  if (sampleTask) console.log(`- sample task: ${sampleTask.title} subject=${sampleTask.subject} id=${sampleTask.id}`);
}

main()
  .catch((e) => {
    console.error("❌ seedComplete failed:", e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
