const { prisma } = require('../lib/prisma.ts');

async function checkAiGrading() {
  try {
    console.log('📊 检查最近的AI批改记录...\n');

    const gradings = await prisma.aIGrading.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: {
        submission: {
          select: {
            id: true,
            user: {
              select: {
                name: true,
                email: true,
              }
            },
            task: {
              select: {
                title: true,
              }
            }
          }
        }
      }
    });

    console.log(`找到 ${gradings.length} 条批改记录:\n`);

    gradings.forEach((g, idx) => {
      console.log(`${idx + 1}. 批改ID: ${g.id}`);
      console.log(`   学生: ${g.submission.user.name} (${g.submission.user.email})`);
      console.log(`   任务: ${g.submission.task.title}`);
      console.log(`   状态: ${g.status}`);
      console.log(`   总分: ${g.totalScore}`);
      console.log(`   模型: ${g.modelUsed}`);
      console.log(`   Token使用: ${g.tokensUsed || 'N/A'}`);
      console.log(`   处理时间: ${g.processingTime ? Math.round(g.processingTime / 1000) : 'N/A'}秒`);

      if (g.status === 'failed') {
        console.log(`   ❌ 错误信息: ${g.errorMessage || 'Unknown error'}`);
        if (g.rawResponse) {
          try {
            const raw = JSON.parse(g.rawResponse);
            if (raw.error) {
              console.log(`   详细错误: ${raw.error}`);
            }
          } catch (e) {
            console.log(`   原始响应: ${g.rawResponse.substring(0, 200)}`);
          }
        }
      } else if (g.status === 'completed') {
        console.log(`   ✅ 批改成功`);
        if (g.overallFeedback) {
          console.log(`   总体反馈: ${g.overallFeedback.substring(0, 100)}...`);
        }
      }

      console.log(`   创建时间: ${g.createdAt.toLocaleString()}`);
      console.log('');
    });

  } catch (error) {
    console.error('❌ 检查失败:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkAiGrading();
