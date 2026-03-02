import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({
  log: ["error", "warn"],
});

async function checkOptionsText() {
  try {
    const choiceQuestions = await prisma.question.findMany({
      where: {
        type: 'choice'
      }
    });

    console.log(`检查 ${choiceQuestions.length} 道选择题的选项文本\n`);

    for (const q of choiceQuestions) {
      if (!q.options) continue;

      try {
        const options = JSON.parse(q.options);
        console.log(`\n题目: ${q.question.substring(0, 60)}...`);
        console.log(`选项:`);
        options.forEach((opt: any) => {
          console.log(`  ${opt.label}. ${opt.text} ${opt.isCorrect ? '✓' : ''}`);
        });
      } catch (e) {
        console.log(`解析失败: ${q.id}`);
      }
    }

  } catch (error) {
    console.error('检查失败:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkOptionsText();
