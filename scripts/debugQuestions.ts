import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({
  log: ["error", "warn"],
});

async function debugQuestions() {
  try {
    const question = await prisma.question.findUnique({
      where: { id: 'cmjrskbjf0009qtdkmvs8qjyo' }
    });

    if (question) {
      console.log('题目:', question.question);
      console.log('\n原始options字段:');
      console.log(question.options);
      console.log('\n解析后的options:');
      if (question.options) {
        const parsed = JSON.parse(question.options);
        console.log(JSON.stringify(parsed, null, 2));
      }
      console.log('\ncorrectAnswer字段:', question.correctAnswer);
    }

  } catch (error) {
    console.error('调试失败:', error);
  } finally {
    await prisma.$disconnect();
  }
}

debugQuestions();
