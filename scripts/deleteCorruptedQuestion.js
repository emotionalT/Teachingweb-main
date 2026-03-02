const { prisma } = require('../lib/prisma.ts');

async function deleteCorruptedQuestion() {
  try {
    const questionId = 'cmjv23iw60002jgqt8kfkm22o';

    console.log(`🗑️  删除损坏的题目: ${questionId}\n`);

    // 1. 先查看题目详情
    const question = await prisma.question.findUnique({
      where: { id: questionId },
      include: {
        setQuestions: {
          include: {
            set: {
              select: { id: true, name: true }
            }
          }
        }
      }
    });

    if (!question) {
      console.log('❌ 题目不存在');
      return;
    }

    console.log('📝 题目详情:');
    console.log(`   题干: ${question.question.substring(0, 60)}...`);
    console.log(`   类型: ${question.type}`);
    console.log(`   创建时间: ${question.createdAt.toLocaleString()}`);
    console.log(`   更新时间: ${question.updatedAt.toLocaleString()}`);
    console.log(`\n   关联的题集:`);
    question.setQuestions.forEach((sq) => {
      console.log(`     - ${sq.set.name} (QuestionSetItem ID: ${sq.id})`);
    });

    console.log('\n⚠️  警告: 此操作将:');
    console.log('   1. 删除这道题目');
    console.log('   2. 从所有题集中移除此题目的引用');
    console.log('   3. 删除所有学生对此题的答题记录');

    // 2. 删除QuestionSetItem（题目与题集的关联）
    const deletedSetItems = await prisma.questionSetItem.deleteMany({
      where: { questionId: questionId }
    });
    console.log(`\n✅ 已删除 ${deletedSetItems.count} 个QuestionSetItem`);

    // 3. 删除TaskQuestionAttempt（学生答题记录）
    const deletedAttempts = await prisma.taskQuestionAttempt.deleteMany({
      where: { questionId: questionId }
    });
    console.log(`✅ 已删除 ${deletedAttempts.count} 个答题记录`);

    // 4. 删除题目本身
    await prisma.question.delete({
      where: { id: questionId }
    });
    console.log(`✅ 已删除题目 ${questionId}`);

    console.log('\n✅ 删除完成！');
    console.log('\n💡 下一步:');
    console.log('   1. 在教师端课程库中，找到"闪卡测验"题集');
    console.log('   2. 使用AI生成新的选择题来替代这道题');
    console.log('   3. AI生成的新题目会使用正确的格式');

  } catch (error) {
    console.error('❌ 删除失败:', error);
  } finally {
    await prisma.$disconnect();
  }
}

deleteCorruptedQuestion();
