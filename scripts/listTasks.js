const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function list() {
  const tasks = await prisma.task.findMany({
    select: {
      id: true,
      title: true,
      type: true,
      status: true,
      createdAt: true,
      _count: {
        select: {
          references: true,
          submissions: true
        }
      }
    },
    orderBy: {
      createdAt: 'desc'
    }
  });

  console.log(`\n找到 ${tasks.length} 个任务:\n`);

  tasks.forEach((task, idx) => {
    console.log(`[${idx + 1}] ${task.title}`);
    console.log(`    ID: ${task.id}`);
    console.log(`    类型: ${task.type} | 状态: ${task.status}`);
    console.log(`    References: ${task._count.references} | Submissions: ${task._count.submissions}`);
    console.log(`    创建时间: ${task.createdAt}`);
    console.log("");
  });

  await prisma.$disconnect();
}

list();
