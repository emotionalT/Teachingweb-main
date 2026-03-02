import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { config } from "dotenv";

// 加载环境变量
config({ path: ".env.local" });
config({ path: ".env" });

const prisma = new PrismaClient();

async function main() {
  console.log("Seed: Creating users...");

  const users = [
    {
      email: "student1@test.com",
      role: "student",
      name: "Student 1"
    },
    {
      email: "student2@test.com",
      role: "student",
      name: "Student 2"
    },
    {
      email: "task_teacher@test.com",
      role: "task_teacher",
      name: "Task Teacher"
    },
    {
      email: "in_class_teacher@test.com",
      role: "in_class_teacher",
      name: "In-class Teacher"
    },
    {
      email: "parent@test.com",
      role: "parent",
      name: "Parent"
    },
    {
      email: "admin@test.com",
      role: "admin",
      name: "Admin"
    },
  ];

  const hashedPassword = await bcrypt.hash("password123", 10);

  let created = 0;
  let skipped = 0;

  for (const u of users) {
    const existing = await prisma.user.findUnique({
      where: { email: u.email }
    });

    if (existing) {
      console.log(`  Skip existing user: ${u.email}`);
      skipped += 1;
      continue;
    }

    // Create user first
    const user = await prisma.user.create({
      data: {
        email: u.email,
        password: hashedPassword,
        name: u.name,
        status: "active",
        activatedAt: new Date(),
      },
    });

    // Create role
    await prisma.userRole.create({
      data: {
        userId: user.id,
        role: u.role,
        isPrimary: true,
        isActive: true,
      },
    });

    // Create role-specific record
    switch (u.role) {
      case "student": {
        const student = await prisma.student.create({
          data: {
            name: u.name,
            email: u.email,
            user: { connect: { id: user.id } },
          },
        });
        await prisma.user.update({
          where: { id: user.id },
          data: { studentId: student.id },
        });
        console.log(`  Created student: ${u.email}`);
        break;
      }
      case "parent": {
        const parent = await prisma.parent.create({
          data: {
            name: u.name,
            email: u.email,
            user: { connect: { id: user.id } },
          },
        });
        await prisma.user.update({
          where: { id: user.id },
          data: { parentId: parent.id },
        });
        console.log(`  Created parent: ${u.email}`);
        break;
      }
      case "in_class_teacher": {
        const teacher = await prisma.inClassTeacher.create({
          data: {
            name: u.name,
            email: u.email,
            user: { connect: { id: user.id } },
          },
        });
        await prisma.user.update({
          where: { id: user.id },
          data: { inClassTeacherId: teacher.id },
        });
        console.log(`  Created in-class teacher: ${u.email}`);
        break;
      }
      case "task_teacher": {
        const teacher = await prisma.taskTeacher.create({
          data: {
            name: u.name,
            email: u.email,
            user: { connect: { id: user.id } },
          },
        });
        await prisma.user.update({
          where: { id: user.id },
          data: { taskTeacherId: teacher.id },
        });
        console.log(`  Created task teacher: ${u.email}`);
        break;
      }
      case "admin": {
        const admin = await prisma.admin.create({
          data: {
            name: u.name,
            email: u.email,
            user: { connect: { id: user.id } },
          },
        });
        await prisma.user.update({
          where: { id: user.id },
          data: { adminId: admin.id },
        });
        console.log(`  Created admin: ${u.email}`);
        break;
      }
    }

    created += 1;
  }

  console.log(`\nSummary: created=${created} skipped=${skipped}`);
  console.log("\nAll users:");

  const allUsers = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      roles: { where: { isActive: true } },
      student: true,
      parent: true,
      inClassTeacher: true,
      taskTeacher: true,
      admin: true,
    }
  });

  for (const user of allUsers) {
    const name =
      user.student?.name ||
      user.parent?.name ||
      user.inClassTeacher?.name ||
      user.taskTeacher?.name ||
      user.admin?.name ||
      user.name ||
      "Unknown";
    const roles = user.roles.map(r => r.role).join(", ") || "no roles";
    console.log(`   ${user.email.padEnd(30)} | ${roles.padEnd(20)} | ${name}`);
  }

  console.log("\nDefault password: password123");
}

main()
  .catch((e) => {
    console.error("seedUsers failed:", e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
