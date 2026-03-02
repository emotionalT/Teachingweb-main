import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({
  log: ["error", "warn"],
});

async function checkQuestions() {
  try {
    // 查找所有选择题
    const choiceQuestions = await prisma.question.findMany({
      where: {
        type: 'choice'
      },
      select: {
        id: true,
        question: true,
        options: true,
        type: true
      }
    });

    console.log(`找到 ${choiceQuestions.length} 道选择题\n`);

    let problemCount = 0;

    for (const q of choiceQuestions) {
      if (!q.options) {
        console.log(`❌ 题目ID: ${q.id}`);
        console.log(`   题目: ${q.question.substring(0, 50)}...`);
        console.log(`   问题: options 字段为 null\n`);
        problemCount++;
      } else {
        try {
          const options = JSON.parse(q.options);
          if (!Array.isArray(options) || options.length === 0) {
            console.log(`❌ 题目ID: ${q.id}`);
            console.log(`   题目: ${q.question.substring(0, 50)}...`);
            console.log(`   问题: options 不是数组或为空`);
            console.log(`   options: ${q.options}\n`);
            problemCount++;
          } else {
            const hasCorrect = options.some((opt: any) => opt.isCorrect);
            if (!hasCorrect) {
              console.log(`⚠️  题目ID: ${q.id}`);
              console.log(`   题目: ${q.question.substring(0, 50)}...`);
              console.log(`   问题: 没有标记正确答案\n`);
              problemCount++;
            }
          }
        } catch (e: any) {
          console.log(`❌ 题目ID: ${q.id}`);
          console.log(`   题目: ${q.question.substring(0, 50)}...`);
          console.log(`   问题: options JSON 解析失败`);
          console.log(`   options: ${q.options}`);
          console.log(`   错误: ${e.message}\n`);
          problemCount++;
        }
      }
    }

    if (problemCount === 0) {
      console.log('✅ 所有选择题的数据都正常！');
    } else {
      console.log(`\n发现 ${problemCount} 道题目有问题`);
    }

  } catch (error) {
    console.error('检查失败:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkQuestions();
