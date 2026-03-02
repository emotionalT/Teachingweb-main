import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({
  log: ["error", "warn"],
});

async function fixQuestions() {
  try {
    // 查找所有选择题
    const choiceQuestions = await prisma.question.findMany({
      where: {
        type: 'choice'
      },
      select: {
        id: true,
        question: true,
        options: true,
        correctAnswer: true
      }
    });

    console.log(`找到 ${choiceQuestions.length} 道选择题\n`);

    let fixedCount = 0;

    for (const q of choiceQuestions) {
      if (!q.options) {
        console.log(`跳过题目 ${q.id}: options为null`);
        continue;
      }

      try {
        const options = JSON.parse(q.options);
        if (!Array.isArray(options) || options.length === 0) {
          console.log(`跳过题目 ${q.id}: options不是有效数组`);
          continue;
        }

        const hasCorrect = options.some((opt: any) => opt.isCorrect);

        // 检查options格式是否正确
        const hasValidFormat = options.every((opt: any) => opt.label && opt.text !== undefined);

        if (!hasValidFormat || !hasCorrect) {
          // options格式不对或没有标记正确答案，需要重构
          if (q.correctAnswer) {
            const correctAnswer = q.correctAnswer.trim();

            // 重构options
            const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
            const updatedOptions = options.map((opt: any, index: number) => {
              let text: string;
              let label: string;

              if (typeof opt === 'string') {
                // 字符串数组格式：["A. 文本", "B. 文本", ...]
                const match = opt.match(/^([A-Z])[.\s]*(.*)/);
                if (match) {
                  label = match[1];
                  text = match[2].trim();
                } else {
                  // 如果没有匹配到label前缀，使用索引
                  label = labels[index];
                  text = opt;
                }
              } else if (typeof opt === 'object') {
                // 对象格式，但可能不完整
                label = opt.label || labels[index];
                text = opt.text || opt['0'] || String(opt);
              } else {
                label = labels[index];
                text = String(opt);
              }

              // 判断是否为正确答案
              const isCorrect =
                label.trim().toUpperCase() === correctAnswer.toUpperCase() ||
                text.trim() === correctAnswer;

              return {
                label,
                text,
                isCorrect
              };
            });

            // 确保至少有一个正确答案
            const hasCorrectAnswer = updatedOptions.some((opt: any) => opt.isCorrect);
            if (!hasCorrectAnswer && updatedOptions.length > 0) {
              // 如果没找到匹配的，将第一个设为正确（临时方案）
              console.log(`⚠️  题目 ${q.id} 无法自动匹配正确答案，需要手动检查`);
            }

            // 更新数据库
            await prisma.question.update({
              where: { id: q.id },
              data: {
                options: JSON.stringify(updatedOptions)
              }
            });

            console.log(`✅ 修复题目 ${q.id}`);
            console.log(`   题目: ${q.question.substring(0, 50)}...`);
            console.log(`   正确答案: ${q.correctAnswer}`);
            console.log(`   新options: ${JSON.stringify(updatedOptions, null, 2)}\n`);
            fixedCount++;
          } else {
            console.log(`⚠️  无法修复题目 ${q.id}: 缺少correctAnswer字段`);
            console.log(`   题目: ${q.question.substring(0, 50)}...\n`);
          }
        }
      } catch (e: any) {
        console.log(`❌ 处理题目 ${q.id} 时出错: ${e.message}`);
      }
    }

    if (fixedCount > 0) {
      console.log(`\n✅ 成功修复 ${fixedCount} 道题目！`);
    } else {
      console.log('\n✅ 没有需要修复的题目');
    }

  } catch (error) {
    console.error('修复失败:', error);
  } finally {
    await prisma.$disconnect();
  }
}

fixQuestions();
