import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({
  log: ["error", "warn"],
});

async function clearPracticeAttempts() {
  try {
    // 删除所有练习题尝试记录
    const result = await prisma.taskQuestionAttempt.deleteMany({});

    console.log(`✅ 已删除 ${result.count} 条练习题尝试记录`);

    // 重置所有 submission 的练习相关字段
    const submissions = await prisma.submission.updateMany({
      data: {
        practiceStartTime: null,
        practiceTotalTime: null,
      },
    });

    console.log(`✅ 已重置 ${submissions.count} 条提交记录的练习字段`);
    console.log('\n现在可以重新开始练习了！');

  } catch (error) {
    console.error('清理失败:', error);
  } finally {
    await prisma.$disconnect();
  }
}

clearPracticeAttempts();
