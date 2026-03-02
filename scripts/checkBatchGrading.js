const { prisma } = require('../lib/prisma.ts');

async function checkBatchGrading() {
  try {
    console.log('🔍 检查所有AI批改记录（包括失败的）...\n');

    // 检查"集合练习"任务
    const task = await prisma.task.findFirst({
      where: { title: '集合练习' },
    });

    if (!task) {
      console.log('未找到任务');
      return;
    }

    // 获取所有提交
    const submissions = await prisma.submission.findMany({
      where: { taskId: task.id },
      include: {
        user: {
          select: { name: true, email: true }
        },
        aiGradings: {
          orderBy: { createdAt: 'desc' },
        }
      }
    });

    console.log(`任务: ${task.title}`);
    console.log(`总提交数: ${submissions.length}\n`);

    submissions.forEach((sub, idx) => {
      console.log(`${idx + 1}. 学生: ${sub.user.email}`);
      console.log(`   提交ID: ${sub.id}`);
      console.log(`   提交内容长度: ${(sub.content || sub.textContent || sub.answerText || '').length}字符`);

      if (sub.aiGradings.length > 0) {
        console.log(`   AI批改次数: ${sub.aiGradings.length}`);
        sub.aiGradings.forEach((g, gIdx) => {
          console.log(`   \n   批改 ${gIdx + 1}:`);
          console.log(`     状态: ${g.status}`);
          console.log(`     分数: ${g.totalScore}`);
          console.log(`     时间: ${g.createdAt.toLocaleString()}`);

          if (g.status === 'failed') {
            console.log(`     ❌ 错误: ${g.errorMessage || 'Unknown'}`);
            if (g.rawResponse) {
              try {
                const raw = JSON.parse(g.rawResponse);
                console.log(`     详细: ${JSON.stringify(raw, null, 2)}`);
              } catch (e) {
                console.log(`     原始: ${g.rawResponse}`);
              }
            }
          }
        });
      } else {
        console.log(`   ⚪ 未批改`);
      }
      console.log('');
    });

  } catch (error) {
    console.error('❌ 检查失败:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkBatchGrading();
