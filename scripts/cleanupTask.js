const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function cleanup() {
  const taskId = "cmjthtj2o000l5wqt4g8bvrew";

  console.log("\n开始清理任务数据...\n");

  // 1. 删除所有答题记录
  const deletedAttempts = await prisma.taskQuestionAttempt.deleteMany({
    where: {
      submission: {
        taskId: taskId
      }
    }
  });
  console.log("删除答题记录:", deletedAttempts.count, "条");

  // 2. 删除所有上传文件记录
  const deletedUploads = await prisma.upload.deleteMany({
    where: {
      submission: {
        taskId: taskId
      }
    }
  });
  console.log("删除上传文件:", deletedUploads.count, "个");

  // 3. 删除所有提交记录
  const deletedSubmissions = await prisma.submission.deleteMany({
    where: {
      taskId: taskId
    }
  });
  console.log("删除提交记录:", deletedSubmissions.count, "个");

  console.log("\n清理完成！\n");

  await prisma.$disconnect();
}

cleanup();
