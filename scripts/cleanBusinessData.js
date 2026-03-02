const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function cleanBusinessData() {
  console.log("开始清空业务数据（保留用户账号和课程库）...\n");

  try {
    // 按照依赖顺序删除数据（不删除课程库相关数据）

    // 1. 先删除最底层的关联数据
    console.log("删除闪卡会话...");
    await prisma.flashcardSession.deleteMany({});

    console.log("删除教师笔记...");
    await prisma.teacherNote.deleteMany({});

    console.log("删除家长邀请...");
    await prisma.parentInvitation.deleteMany({});

    console.log("删除家长-孩子绑定...");
    await prisma.parentChild.deleteMany({});

    console.log("删除题目反馈...");
    await prisma.questionFeedback.deleteMany({});

    console.log("删除题目尝试记录...");
    await prisma.questionAttempt.deleteMany({});

    console.log("删除练习会话...");
    await prisma.practiceSession.deleteMany({});

    console.log("删除反馈...");
    await prisma.feedback.deleteMany({});

    console.log("删除上传文件记录...");
    await prisma.upload.deleteMany({});

    console.log("删除提交...");
    await prisma.submission.deleteMany({});

    console.log("删除作业分配...");
    await prisma.assignment.deleteMany({});

    console.log("删除评分标准...");
    await prisma.rubric.deleteMany({});

    console.log("删除任务...");
    await prisma.task.deleteMany({});

    // 2. 清空用户的班级关联
    console.log("清空学生的班级关联...");
    await prisma.user.updateMany({
      where: { studentClassId: { not: null } },
      data: { studentClassId: null }
    });

    console.log("删除班级...");
    await prisma.class.deleteMany({});

    console.log("删除审计日志...");
    await prisma.auditLog.deleteMany({});

    console.log("删除排障访问记录...");
    await prisma.troubleshootAccess.deleteMany({});

    console.log("\n✅ 业务数据清空完成！");
    console.log("保留的数据:");
    console.log("  - 用户账号 (User, Student, Parent, InClassTeacher, TaskTeacher, Admin)");
    console.log("  - 课程库 (Course, Module, Section, ContentBlock, Question, QuestionSet 等)");

    // 显示剩余用户
    const users = await prisma.user.findMany({
      select: {
        email: true,
        name: true,
        status: true,
      }
    });
    console.log("\n现有用户:");
    users.forEach(u => {
      console.log(`  - ${u.email} (${u.name || '未命名'}) [${u.status}]`);
    });

    // 显示课程库统计
    const courseCount = await prisma.course.count();
    const moduleCount = await prisma.module.count();
    const sectionCount = await prisma.section.count();
    const questionCount = await prisma.question.count();
    console.log("\n课程库统计:");
    console.log(`  - 课程: ${courseCount}`);
    console.log(`  - 模块: ${moduleCount}`);
    console.log(`  - 小节: ${sectionCount}`);
    console.log(`  - 题目: ${questionCount}`);

  } catch (error) {
    console.error("❌ 清空失败:", error);
  } finally {
    await prisma.$disconnect();
  }
}

cleanBusinessData();
