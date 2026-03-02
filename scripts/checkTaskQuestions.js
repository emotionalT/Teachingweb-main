const { prisma } = require('../lib/prisma.ts');

async function checkTaskQuestions() {
  try {
    const taskId = 'cmjv2ei49000ajgqto1boc30x';

    // 获取任务引用
    const taskRefs = await prisma.taskReference.findMany({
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

    console.log(`=== 任务 ${taskId} 的题目检查 ===\n`);
    console.log(`找到 ${taskRefs.length} 个引用\n`);

    taskRefs.forEach((ref, idx) => {
      console.log(`引用 ${idx + 1}:`, {
        hasSection: !!ref.section,
        hasQuestionSet: !!ref.questionSet,
        hasContentBlock: !!ref.contentBlock
      });

      // 检查section中的questionSets
      if (ref.section && ref.section.questionSets && ref.section.questionSets.length > 0) {
        ref.section.questionSets.forEach((qs, qsIdx) => {
          console.log(`\nSection中的题集 ${qsIdx + 1}: ${qs.name}`);
          qs.questions.forEach((qItem, qIdx) => {
            const q = qItem.question;
            if (q.type === 'choice') {
              console.log(`\n  题目 ${qIdx + 1}:`);
              console.log(`    ID: ${q.id}`);
              console.log(`    题干: ${q.question.substring(0, 40)}...`);
              console.log(`    Options (原始): ${q.options}`);

              if (q.options) {
                try {
                  const parsed = JSON.parse(q.options);
                  console.log(`    Options (类型): ${Array.isArray(parsed) ? 'Array' : typeof parsed}`);
                  console.log(`    Options (长度): ${parsed.length}`);
                  console.log(`    第一个元素类型: ${typeof parsed[0]}`);
                  console.log(`    第一个元素内容:`, parsed[0]);

                  if (typeof parsed[0] === 'object' && parsed[0] !== null) {
                    console.log(`    第一个元素有label字段: ${parsed[0].hasOwnProperty('label')}`);
                    console.log(`    第一个元素有text字段: ${parsed[0].hasOwnProperty('text')}`);
                    console.log(`    第一个元素有isCorrect字段: ${parsed[0].hasOwnProperty('isCorrect')}`);
                  }
                } catch (e) {
                  console.log(`    ❌ Options解析失败: ${e.message}`);
                }
              }
            }
          });
        });
      }

      if (ref.questionSet) {
        console.log(`题集 ${idx + 1}: ${ref.questionSet.name}`);
        ref.questionSet.questions.forEach((qItem, qIdx) => {
          const q = qItem.question;
          if (q.type === 'choice') {
            console.log(`\n  题目 ${qIdx + 1}:`);
            console.log(`    ID: ${q.id}`);
            console.log(`    题干: ${q.question.substring(0, 40)}...`);
            console.log(`    Options (原始): ${q.options}`);

            if (q.options) {
              try {
                const parsed = JSON.parse(q.options);
                console.log(`    Options (类型): ${Array.isArray(parsed) ? 'Array' : typeof parsed}`);
                console.log(`    Options (长度): ${parsed.length}`);
                console.log(`    第一个元素类型: ${typeof parsed[0]}`);
                console.log(`    第一个元素内容:`, parsed[0]);

                if (typeof parsed[0] === 'object') {
                  console.log(`    第一个元素有label字段: ${parsed[0].hasOwnProperty('label')}`);
                  console.log(`    第一个元素有text字段: ${parsed[0].hasOwnProperty('text')}`);
                  console.log(`    第一个元素有isCorrect字段: ${parsed[0].hasOwnProperty('isCorrect')}`);
                }
              } catch (e) {
                console.log(`    ❌ Options解析失败: ${e.message}`);
              }
            }
          }
        });
        console.log('\n---\n');
      }
    });

  } catch (error) {
    console.error('查询失败:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkTaskQuestions();
