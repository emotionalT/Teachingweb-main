const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function test() {
  const taskId = "cmjthtj2o000l5wqt4g8bvrew";

  // 模拟 API 逻辑
  const allSubmissions = await prisma.submission.findMany({
    where: { taskId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      uploads: {
        select: {
          id: true,
          filename: true,
          filepath: true,
          mimetype: true,
          size: true,
        },
      },
      taskQuestionAttempts: {
        include: {
          question: {
            select: {
              id: true,
              type: true,
              question: true,
              correctAnswer: true,
              options: true,
            },
          },
        },
        orderBy: {
          createdAt: "asc",
        },
      },
    },
    orderBy: [
      { userId: "asc" },
      { version: "desc" },
    ],
  });

  console.log(`\n找到 ${allSubmissions.length} 个提交记录\n`);

  allSubmissions.forEach((sub, idx) => {
    console.log(`[${idx + 1}] 学生: ${sub.user.name} (${sub.user.email})`);
    console.log(`    提交 ID: ${sub.id}`);
    console.log(`    版本: ${sub.version}`);
    console.log(`    状态: ${sub.status}`);
    console.log(`    附件数: ${sub.uploads.length}`);
    console.log(`    答题记录数: ${sub.taskQuestionAttempts.length}`);
    console.log(`    练习开始时间: ${sub.practiceStartTime || '无'}`);
    console.log(`    练习总用时: ${sub.practiceTotalTime || 0}秒`);

    if (sub.taskQuestionAttempts.length > 0) {
      console.log(`    前3条答题:`);
      sub.taskQuestionAttempts.slice(0, 3).forEach((att, i) => {
        console.log(`      [${i+1}] ${att.question.question.substring(0, 30)}...`);
        console.log(`          答案: ${att.answer}, 正确: ${att.isCorrect}`);
      });
    }
    console.log("");
  });

  // 按学生分组，只保留每个学生的最新版本
  const latestSubmissionsMap = new Map();
  allSubmissions.forEach((sub) => {
    if (!latestSubmissionsMap.has(sub.userId)) {
      latestSubmissionsMap.set(sub.userId, sub);
    }
  });

  const submissions = Array.from(latestSubmissionsMap.values());

  console.log(`\n去重后 ${submissions.length} 个提交（每个学生最新版本）\n`);

  submissions.forEach((sub, idx) => {
    console.log(`[${idx + 1}] 学生: ${sub.user.name}`);
    console.log(`    版本: ${sub.version}`);
    console.log(`    答题记录数: ${sub.taskQuestionAttempts.length}`);
    console.log("");
  });

  await prisma.$disconnect();
}

test();
