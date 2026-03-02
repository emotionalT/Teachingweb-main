const { prisma } = require('../lib/prisma.ts');

async function checkQuestions() {
  try {
    const questions = await prisma.question.findMany({
      where: { type: 'choice' },
      take: 5,
      select: {
        id: true,
        question: true,
        type: true,
        options: true,
      }
    });

    console.log('=== 选择题数据检查 ===\n');
    questions.forEach((q, idx) => {
      console.log(`题目 ${idx + 1}:`);
      console.log(`  ID: ${q.id}`);
      console.log(`  题目: ${q.question.substring(0, 50)}...`);
      console.log(`  类型: ${q.type}`);
      console.log(`  Options (原始): ${q.options}`);

      if (q.options) {
        try {
          const parsed = JSON.parse(q.options);
          console.log(`  Options (解析后):`, JSON.stringify(parsed, null, 2));
        } catch (e) {
          console.log(`  ❌ Options解析失败:`, e.message);
        }
      } else {
        console.log(`  ⚠️ Options为空`);
      }
      console.log('');
    });

  } catch (error) {
    console.error('查询失败:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkQuestions();
