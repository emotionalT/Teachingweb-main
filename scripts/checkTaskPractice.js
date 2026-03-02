const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function check() {
  const taskId = "cmjthj2o0015wq4g8bvrew";

  const refs = await prisma.taskReference.findMany({
    where: { taskId },
    include: {
      questionSet: {
        include: {
          questions: {
            include: {
              question: true
            }
          }
        }
      }
    }
  });

  console.log("Task references:", refs.length);

  refs.forEach(ref => {
    if (ref.questionSet) {
      console.log("QuestionSet:", ref.questionSet.name, "- Questions:", ref.questionSet.questions.length);
    }
  });

  await prisma.$disconnect();
}

check();
