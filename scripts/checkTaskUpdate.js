const { prisma } = require('../lib/prisma.ts');

async function checkTaskUpdate() {
  try {
    console.log('=== 诊断任务题目更新问题 ===\n');

    // 1. 获取最近创建/更新的任务
    const recentTasks = await prisma.task.findMany({
      orderBy: { updatedAt: 'desc' },
      take: 3,
      select: {
        id: true,
        title: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      }
    });

    console.log('📋 最近的任务:');
    recentTasks.forEach((task, idx) => {
      console.log(`${idx + 1}. ${task.title} (${task.id})`);
      console.log(`   状态: ${task.status}`);
      console.log(`   创建: ${task.createdAt.toLocaleString()}`);
      console.log(`   更新: ${task.updatedAt.toLocaleString()}`);
      console.log('');
    });

    if (recentTasks.length === 0) {
      console.log('没有找到任务');
      return;
    }

    // 选择第一个任务进行详细检查
    const taskId = recentTasks[0].id;
    console.log(`\n🔍 详细检查任务: ${recentTasks[0].title}`);
    console.log('='.repeat(60));

    // 2. 获取任务的所有引用
    const refs = await prisma.taskReference.findMany({
      where: { taskId },
      include: {
        section: {
          include: {
            questionSets: {
              include: {
                questions: {
                  orderBy: { order: 'asc' },
                  include: {
                    question: true,
                  },
                },
              },
            },
          },
        },
        questionSet: {
          include: {
            questions: {
              orderBy: { order: 'asc' },
              include: {
                question: true,
              },
            },
          },
        },
      },
    });

    console.log(`\n📚 找到 ${refs.length} 个课程库引用\n`);

    // 3. 显示所有题目及其更新时间
    refs.forEach((ref, refIdx) => {
      console.log(`\n引用 ${refIdx + 1}:`);

      // 处理Section中的QuestionSets
      if (ref.section && ref.section.questionSets) {
        ref.section.questionSets.forEach((qs) => {
          console.log(`  📦 题集: ${qs.name}`);
          qs.questions.forEach((qItem, qIdx) => {
            const q = qItem.question;
            console.log(`\n    题目 ${qIdx + 1}: ${q.question.substring(0, 40)}...`);
            console.log(`      ID: ${q.id}`);
            console.log(`      类型: ${q.type}`);
            console.log(`      更新时间: ${q.updatedAt.toLocaleString()}`);

            if (q.type === 'choice') {
              try {
                const options = JSON.parse(q.options || '[]');
                console.log(`      选项数量: ${options.length}`);

                if (options.length > 0) {
                  console.log(`      选项格式: ${typeof options[0] === 'string' ? '字符串数组' : '对象数组'}`);

                  if (typeof options[0] === 'object') {
                    console.log(`      第一个选项:`, options[0]);
                  } else {
                    console.log(`      第一个选项: ${options[0]}`);
                  }

                  // 显示所有选项
                  options.forEach((opt, optIdx) => {
                    if (typeof opt === 'object') {
                      console.log(`        ${opt.label}. ${opt.text} ${opt.isCorrect ? '✓' : ''}`);
                    } else {
                      console.log(`        ${opt}`);
                    }
                  });
                }
              } catch (e) {
                console.log(`      ❌ 选项解析失败: ${e.message}`);
              }
            }
          });
        });
      }

      // 处理直接引用的QuestionSet
      if (ref.questionSet) {
        console.log(`  📦 题集(直接引用): ${ref.questionSet.name}`);
        ref.questionSet.questions.forEach((qItem, qIdx) => {
          const q = qItem.question;
          console.log(`\n    题目 ${qIdx + 1}: ${q.question.substring(0, 40)}...`);
          console.log(`      ID: ${q.id}`);
          console.log(`      类型: ${q.type}`);
          console.log(`      更新时间: ${q.updatedAt.toLocaleString()}`);

          if (q.type === 'choice') {
            try {
              const options = JSON.parse(q.options || '[]');
              console.log(`      选项数量: ${options.length}`);

              if (options.length > 0) {
                console.log(`      选项格式: ${typeof options[0] === 'string' ? '字符串数组' : '对象数组'}`);

                // 显示所有选项
                options.forEach((opt, optIdx) => {
                  if (typeof opt === 'object') {
                    console.log(`        ${opt.label}. ${opt.text} ${opt.isCorrect ? '✓' : ''}`);
                  } else {
                    console.log(`        ${opt}`);
                  }
                });
              }
            } catch (e) {
              console.log(`      ❌ 选项解析失败: ${e.message}`);
            }
          }
        });
      }
    });

    console.log('\n' + '='.repeat(60));
    console.log('✅ 诊断完成\n');
    console.log('💡 提示:');
    console.log('   1. 检查题目的"更新时间"是否是最近的');
    console.log('   2. 检查选项格式是否正确（应该是对象数组）');
    console.log('   3. 如果题目更新时间不对，说明你可能更新了错误的题目');
    console.log('   4. 如果题目更新时间正确但学生看不到，可能是浏览器缓存问题');

  } catch (error) {
    console.error('❌ 诊断失败:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkTaskUpdate();
