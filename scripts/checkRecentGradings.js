const { prisma } = require('../lib/prisma.ts');

async function checkRecentGradings() {
  try {
    const gradings = await prisma.aIGrading.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: {
        submission: {
          select: {
            id: true,
            user: {
              select: { email: true, name: true }
            },
            task: {
              select: { title: true }
            }
          }
        }
      }
    });

    console.log('最近10次AI批改记录:\n');
    console.log('='.repeat(100));

    gradings.forEach((g, idx) => {
      const time = g.createdAt.toLocaleString('zh-CN');
      const email = g.submission.user.email;
      const status = g.status;
      const score = g.totalScore;
      const error = g.errorMessage;

      console.log(`\n${idx + 1}. ${time}`);
      console.log(`   任务: ${g.submission.task.title}`);
      console.log(`   学生: ${email}`);
      console.log(`   状态: ${status === 'completed' ? '✅ 成功' : '❌ 失败'}`);
      console.log(`   得分: ${score}分`);

      if (error) {
        console.log(`   ❌ 错误: ${error}`);
      }

      if (g.modelUsed) {
        console.log(`   模型: ${g.modelUsed}`);
      }

      if (g.tokensUsed) {
        console.log(`   Token: ${g.tokensUsed}`);
      }

      console.log('   -'.repeat(50));
    });

  } catch (error) {
    console.error('查询失败:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkRecentGradings();
