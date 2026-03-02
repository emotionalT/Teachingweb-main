const { prisma } = require('../lib/prisma.ts');

async function diagnoseTaskQuestions() {
  try {
    console.log('=== 深度诊断：任务题目不更新问题 ===\n');

    // 1. 获取最近的任务
    const recentTask = await prisma.task.findFirst({
      where: { status: 'PUBLISHED' },
      orderBy: { updatedAt: 'desc' },
      include: {
        references: {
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
        },
      },
    });

    if (!recentTask) {
      console.log('没有找到已发布的任务');
      return;
    }

    console.log(`📋 任务: ${recentTask.title}`);
    console.log(`   ID: ${recentTask.id}`);
    console.log(`   状态: ${recentTask.status}`);
    console.log(`   更新时间: ${recentTask.updatedAt.toLocaleString()}\n`);

    // 2. 检查所有引用
    console.log(`📚 任务引用数量: ${recentTask.references.length}\n`);

    recentTask.references.forEach((ref, refIdx) => {
      console.log(`\n引用 ${refIdx + 1} (ID: ${ref.id}):`);
      console.log(`  Section ID: ${ref.sectionId || '无'}`);
      console.log(`  QuestionSet ID: ${ref.questionSetId || '无'}`);
      console.log(`  ContentBlock ID: ${ref.contentBlockId || '无'}`);

      // 处理Section引用
      if (ref.section && ref.section.questionSets) {
        console.log(`\n  Section: ${ref.section.name}`);
        ref.section.questionSets.forEach((qs) => {
          console.log(`\n    题集: ${qs.name} (ID: ${qs.id})`);
          console.log(`    题目数量: ${qs.questions.length}`);

          qs.questions.forEach((qItem, qIdx) => {
            const q = qItem.question;
            console.log(`\n      题目 ${qIdx + 1}:`);
            console.log(`        Question ID: ${q.id}`);
            console.log(`        QuestionSetItem ID: ${qItem.id}`);
            console.log(`        题干: ${q.question.substring(0, 50)}...`);
            console.log(`        类型: ${q.type}`);
            console.log(`        更新时间: ${q.updatedAt.toLocaleString()}`);
            console.log(`        创建时间: ${q.createdAt.toLocaleString()}`);

            if (q.type === 'choice') {
              try {
                const options = JSON.parse(q.options || '[]');
                console.log(`        选项数量: ${options.length}`);

                if (options.length > 0) {
                  const firstOpt = options[0];
                  console.log(`        选项格式: ${typeof firstOpt === 'string' ? '❌ 字符串数组(旧)' : '✅ 对象数组(新)'}`);

                  if (typeof firstOpt === 'object') {
                    console.log(`        第一个选项: ${firstOpt.label}. ${firstOpt.text}`);
                  } else {
                    console.log(`        第一个选项: ${firstOpt}`);
                  }
                }
              } catch (e) {
                console.log(`        ❌ 选项解析失败: ${e.message}`);
              }
            }
          });
        });
      }

      // 处理QuestionSet直接引用
      if (ref.questionSet) {
        console.log(`\n  题集(直接): ${ref.questionSet.name} (ID: ${ref.questionSet.id})`);
        console.log(`  题目数量: ${ref.questionSet.questions.length}`);

        ref.questionSet.questions.forEach((qItem, qIdx) => {
          const q = qItem.question;
          console.log(`\n    题目 ${qIdx + 1}:`);
          console.log(`      Question ID: ${q.id}`);
          console.log(`      QuestionSetItem ID: ${qItem.id}`);
          console.log(`      题干: ${q.question.substring(0, 50)}...`);
          console.log(`      类型: ${q.type}`);
          console.log(`      更新时间: ${q.updatedAt.toLocaleString()}`);
          console.log(`      创建时间: ${q.createdAt.toLocaleString()}`);

          if (q.type === 'choice') {
            try {
              const options = JSON.parse(q.options || '[]');
              console.log(`      选项数量: ${options.length}`);

              if (options.length > 0) {
                const firstOpt = options[0];
                console.log(`      选项格式: ${typeof firstOpt === 'string' ? '❌ 字符串数组(旧)' : '✅ 对象数组(新)'}`);

                // 显示所有选项
                console.log(`      所有选项:`);
                options.forEach((opt) => {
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

    // 3. 检查学生的提交记录（看看是否缓存了旧数据）
    console.log('\n\n' + '='.repeat(60));
    console.log('🔍 检查学生提交记录\n');

    const submissions = await prisma.submission.findMany({
      where: { taskId: recentTask.id },
      include: {
        taskQuestionAttempts: {
          include: {
            question: {
              select: {
                id: true,
                question: true,
                type: true,
                options: true,
                updatedAt: true,
              },
            },
          },
        },
      },
      take: 3,
    });

    console.log(`找到 ${submissions.length} 个提交记录\n`);

    submissions.forEach((sub, subIdx) => {
      console.log(`提交 ${subIdx + 1}:`);
      console.log(`  Submission ID: ${sub.id}`);
      console.log(`  User ID: ${sub.userId}`);
      console.log(`  创建时间: ${sub.createdAt.toLocaleString()}`);
      console.log(`  答题记录数量: ${sub.taskQuestionAttempts.length}`);

      sub.taskQuestionAttempts.forEach((attempt) => {
        console.log(`\n    答题记录:`);
        console.log(`      Question ID: ${attempt.questionId}`);
        console.log(`      答案: ${attempt.answer}`);
        console.log(`      是否正确: ${attempt.isCorrect}`);
        console.log(`      题目更新时间: ${attempt.question.updatedAt.toLocaleString()}`);

        if (attempt.question.type === 'choice') {
          try {
            const options = JSON.parse(attempt.question.options || '[]');
            if (options.length > 0) {
              const firstOpt = options[0];
              console.log(`      选项格式: ${typeof firstOpt === 'string' ? '❌ 字符串数组' : '✅ 对象数组'}`);
            }
          } catch (e) {
            console.log(`      ❌ 选项解析失败`);
          }
        }
      });
      console.log('');
    });

    console.log('\n' + '='.repeat(60));
    console.log('\n💡 诊断建议:');
    console.log('1. 检查题目的创建/更新时间，确认是否真的是新题目');
    console.log('2. 检查QuestionSetItem的ID，确认QuestionSet中的题目列表是否更新');
    console.log('3. 如果题目ID相同，说明你修改了旧题目而不是创建新题目');
    console.log('4. 如果学生的答题记录中的Question ID与当前题目ID不同，说明题目确实换了');
    console.log('5. 让学生强制刷新浏览器（Ctrl+F5）清除缓存');

  } catch (error) {
    console.error('❌ 诊断失败:', error);
  } finally {
    await prisma.$disconnect();
  }
}

diagnoseTaskQuestions();
