const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function test() {
  const taskId = "cmjthtj2o000l5wqt4g8bvrew";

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

  // 按学生分组，只保留每个学生的最新版本
  const latestSubmissionsMap = new Map();
  allSubmissions.forEach((sub) => {
    if (!latestSubmissionsMap.has(sub.userId)) {
      latestSubmissionsMap.set(sub.userId, sub);
    }
  });

  const submissions = Array.from(latestSubmissionsMap.values());

  console.log(`\n找到 ${submissions.length} 个学生的最新提交\n`);

  // 整理数据格式
  const formattedSubmissions = submissions.map((sub) => {
    // 只使用当前提交版本的答题记录
    const currentAttempts = sub.taskQuestionAttempts;

    console.log(`学生: ${sub.user.email}`);
    console.log(`  最新版本: ${sub.version}`);
    console.log(`  当前版本答题数: ${currentAttempts.length}`);

    // 按题目分组练习题答题记录
    const questionAttemptsMap = new Map();
    currentAttempts.forEach((attempt) => {
      const questionId = attempt.questionId;
      if (!questionAttemptsMap.has(questionId)) {
        questionAttemptsMap.set(questionId, []);
      }
      questionAttemptsMap.get(questionId).push(attempt);
    });

    // 整理成每题的统计信息
    const practiceAttempts = Array.from(questionAttemptsMap.entries()).map(([questionId, attempts]) => {
      const question = attempts[0].question;
      const totalAttempts = attempts.length;
      const isCorrect = attempts.some((a) => a.isCorrect);
      const lastAttempt = attempts[attempts.length - 1];

      return {
        questionId,
        questionType: question.type,
        questionText: question.question.substring(0, 40) + "...",
        totalAttempts,
        isCorrect,
        lastAnswer: lastAttempt.answer,
      };
    });

    // 使用提交记录中保存的总用时
    const practiceTotalTime = sub.practiceTotalTime || 0;

    console.log(`  练习题数: ${practiceAttempts.length}`);
    console.log(`  总用时: ${practiceTotalTime}秒 (${Math.floor(practiceTotalTime/60)}:${String(practiceTotalTime%60).padStart(2,'0')})`);
    console.log(`  正确题数: ${practiceAttempts.filter(p => p.isCorrect).length}`);
    console.log("");

    if (practiceAttempts.length > 0) {
      console.log("  前3题:");
      practiceAttempts.slice(0, 3).forEach((p, i) => {
        console.log(`    [${i+1}] ${p.questionText}`);
        console.log(`        答案: ${p.lastAnswer}, 正确: ${p.isCorrect}, 尝试: ${p.totalAttempts}次`);
      });
      console.log("");
    }

    return {
      practiceAttempts,
      practiceTotalTime
    };
  });

  await prisma.$disconnect();
}

test();
