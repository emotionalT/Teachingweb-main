import { prisma } from "../lib/prisma";
import bcrypt from "bcryptjs";

async function main() {
  const hash = await bcrypt.hash("teacher123", 10);

  for (const t of [
    { email: "teacher_a@test.com", name: "教师A" },
    { email: "teacher_b@test.com", name: "教师B" },
  ]) {
    const existing = await prisma.user.findUnique({ where: { email: t.email } });
    if (existing) {
      console.log("Already exists:", t.email);
      continue;
    }

    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: t.email,
          name: t.name,
          password: hash,
          status: "active",
          activatedAt: new Date(),
        },
      });

      const teacher = await tx.taskTeacher.create({
        data: {
          name: t.name,
          email: t.email,
          user: { connect: { id: user.id } },
        },
      });

      await tx.user.update({
        where: { id: user.id },
        data: { taskTeacherId: teacher.id },
      });

      await tx.userRole.create({
        data: {
          userId: user.id,
          role: "task_teacher",
          isPrimary: true,
          isActive: true,
        },
      });

      console.log("Created:", t.email);
    });
  }
}

main()
  .then(() => {
    console.log("Done!");
    return prisma.$disconnect();
  })
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
