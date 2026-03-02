const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function verify() {
  const taskId = "cmjthtj2o000l5wqt4g8bvrew";

  // 获取所有提交
  const submissions = await prisma.submission.findMany({
    where: { taskId },
    include: {
      taskQuestionAttempts: {
        include: {
          question: {
            select: {
              id: true,
              question: true,
            },
          },
        },
        orderBy: {
          createdAt: "asc",
        },
      },
    },
    orderBy: { version: "asc" },
  });

  console.log(`\n总提交数: ${submissions.length}\n`);

  submissions.forEach((sub, idx) => {
    console.log(`提交 ${idx + 1} (版本 ${sub.version}):`);
    console.log(`  ID: ${sub.id}`);
    console.log(`  答题记录数: ${sub.taskQuestionAttempts.length}`);

    // 按题目分组
    const byQuestion = new Map();
    sub.taskQuestionAttempts.forEach((att) => {
      if (!byQuestion.has(att.questionId)) {
        byQuestion.set(att.questionId, []);
      }
      byQuestion.get(att.questionId).push(att);
    });

    byQuestion.forEach((attempts, questionId) => {
      const q = attempts[0].question;
      console.log(`  题目: ${q.question.substring(0, 40)}...`);
      console.log(`    尝试次数: ${attempts.length}`);
      attempts.forEach((att, i) => {
        console.log(`      [${att.attemptNumber}] ${att.isCorrect ? "✓" : "✗"} ${att.answer}`);
      });
    });

    console.log("");
  });

  // 全局统计：每道题总共被尝试了多少次
  console.log("\n=== 全局统计（跨所有版本） ===\n");

  const allAttempts = await prisma.taskQuestionAttempt.findMany({
    where: {
      submission: {
        taskId: taskId,
      },
    },
    include: {
      question: {
        select: {
          id: true,
          question: true,
        },
      },
    },
    orderBy: {
      createdAt: "asc",
    },
  });

  const byQuestion = new Map();
  allAttempts.forEach((att) => {
    if (!byQuestion.has(att.questionId)) {
      byQuestion.set(att.questionId, []);
    }
    byQuestion.get(att.questionId).push(att);
  });

  byQuestion.forEach((attempts, questionId) => {
    const q = attempts[0].question;
    console.log(`题目: ${q.question.substring(0, 50)}...`);
    console.log(`  总尝试次数: ${attempts.length}`);
    console.log(`  attemptNumber序列: ${attempts.map(a => a.attemptNumber).join(", ")}`);

    if (attempts.length > 3) {
      console.log(`  ⚠️  警告：超过3次尝试！`);
    }
    console.log("");
  });

  await prisma.$disconnect();
}

verify();
