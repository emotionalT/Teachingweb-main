const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function check() {
  const taskId = "cmjthtj2o000l5wqt4g8bvrew";

  // 查询任务完整信息
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      references: {
        include: {
          questionSet: {
            include: {
              questions: {
                include: {
                  question: true
                }
              }
            }
          },
          contentBlock: true,
        }
      }
    }
  });

  console.log("=== 任务信息 ===");
  console.log("ID:", task?.id);
  console.log("标题:", task?.title);
  console.log("类型:", task?.type);
  console.log("");

  console.log("=== TaskReferences ===");
  console.log("数量:", task?.references?.length || 0);
  if (task?.references && task.references.length > 0) {
    task.references.forEach((ref, idx) => {
      console.log(`\n[${idx + 1}] 类型: ${ref.type}`);
      if (ref.questionSet) {
        console.log(`    问题集: ${ref.questionSet.name}`);
        console.log(`    题目数: ${ref.questionSet.questions.length}`);
      }
      if (ref.contentBlock) {
        console.log(`    内容块: ${ref.contentBlock.title}`);
      }
    });
  }

  // 查询这个任务的所有提交的练习题答题记录
  console.log("\n=== TaskQuestionAttempts ===");
  const attempts = await prisma.taskQuestionAttempt.findMany({
    where: {
      submission: {
        taskId: taskId
      }
    },
    include: {
      question: {
        select: {
          question: true,
          type: true
        }
      },
      submission: {
        select: {
          userId: true
        }
      }
    }
  });

  console.log("答题记录数量:", attempts.length);
  if (attempts.length > 0) {
    console.log("\n前5条记录:");
    attempts.slice(0, 5).forEach((a, idx) => {
      console.log(`[${idx + 1}] 用户: ${a.submission.userId}`);
      console.log(`    题目: ${a.question.question.substring(0, 40)}...`);
      console.log(`    答案: ${a.answer}`);
      console.log(`    正确: ${a.isCorrect}`);
      console.log("");
    });
  }

  await prisma.$disconnect();
}

check();
