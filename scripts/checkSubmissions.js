const { prisma } = require('../lib/prisma.ts');

async function checkSubmissions() {
  try {
    console.log('📋 检查最近的提交记录...\n');

    // 检查"集合练习"任务的提交
    const task = await prisma.task.findFirst({
      where: { title: '集合练习' },
      select: { id: true, title: true }
    });

    if (!task) {
      console.log('未找到"集合练习"任务');
      return;
    }

    console.log(`任务: ${task.title} (ID: ${task.id})\n`);

    const submissions = await prisma.submission.findMany({
      where: { taskId: task.id },
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            name: true,
            email: true,
          }
        },
        aiGradings: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        }
      }
    });

    console.log(`找到 ${submissions.length} 个提交:\n`);

    submissions.forEach((s, idx) => {
      console.log(`${idx + 1}. 提交ID: ${s.id}`);
      console.log(`   学生: ${s.user.name || 'N/A'} (${s.user.email})`);
      console.log(`   状态: ${s.status}`);
      console.log(`   分数: ${s.score || 'N/A'}`);
      console.log(`   提交时间: ${s.submittedAt ? s.submittedAt.toLocaleString() : 'N/A'}`);

      if (s.aiGradings && s.aiGradings.length > 0) {
        const grading = s.aiGradings[0];
        console.log(`   AI批改状态: ${grading.status}`);
        console.log(`   AI批改分数: ${grading.totalScore}`);
        if (grading.status === 'failed') {
          console.log(`   ❌ 批改错误: ${grading.errorMessage || 'Unknown'}`);
        } else {
          console.log(`   ✅ 批改成功`);
        }
      } else {
        console.log(`   ⚪ 未进行AI批改`);
      }

      console.log('');
    });

  } catch (error) {
    console.error('❌ 检查失败:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkSubmissions();
