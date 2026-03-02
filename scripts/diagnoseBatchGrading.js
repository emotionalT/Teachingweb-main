const { prisma } = require('../lib/prisma.ts');
const path = require('path');
const fs = require('fs');

async function diagnoseBatchGrading() {
  try {
    // 查找"集合练习"任务的所有提交
    const task = await prisma.task.findFirst({
      where: {
        title: { contains: '集合' }
      },
      include: {
        rubric: true,
        submissions: {
          include: {
            user: {
              select: { name: true, email: true }
            },
            uploads: true,
            aiGradings: {
              orderBy: { createdAt: 'desc' },
              take: 1
            }
          }
        }
      }
    });

    if (!task) {
      console.log('未找到"集合练习"任务');
      return;
    }

    console.log('='.repeat(80));
    console.log(`任务: ${task.title}`);
    console.log(`总分: ${task.maxScore}`);
    console.log(`是否有Rubric: ${task.rubric ? '✅ 是' : '❌ 否'}`);

    if (task.rubric) {
      console.log(`\nRubric信息:`);
      console.log(`  ID: ${task.rubric.id}`);
      console.log(`  总分: ${task.rubric.totalPoints}`);
      const dimensions = JSON.parse(task.rubric.dimensions);
      console.log(`  维度数量: ${dimensions.length}`);
      dimensions.forEach((dim, idx) => {
        console.log(`    ${idx + 1}. ${dim.name} (${dim.points}分)`);
      });
    }

    console.log('\n' + '='.repeat(80));
    console.log(`提交总数: ${task.submissions.length}`);
    console.log('='.repeat(80));

    for (const sub of task.submissions) {
      console.log(`\n提交 #${task.submissions.indexOf(sub) + 1}`);
      console.log(`  提交ID: ${sub.id}`);
      console.log(`  学生: ${sub.user.name} (${sub.user.email})`);
      console.log(`  状态: ${sub.status}`);
      console.log(`  提交时间: ${sub.submittedAt?.toLocaleString('zh-CN') || '未提交'}`);

      // 检查文本内容
      const textContent = sub.content || sub.textContent || sub.answerText || '';
      console.log(`\n  文本内容 (${textContent.length}字符):`);
      if (textContent.trim()) {
        console.log(`    "${textContent.substring(0, 100)}${textContent.length > 100 ? '...' : ''}"`);
      } else {
        console.log(`    ❌ 无文本内容`);
      }

      // 检查附件
      console.log(`\n  附件 (${sub.uploads.length}个):`);
      if (sub.uploads.length === 0) {
        console.log(`    ❌ 无附件`);
      } else {
        for (const upload of sub.uploads) {
          console.log(`\n    文件: ${upload.filename}`);
          console.log(`      MIME: ${upload.mimetype}`);
          console.log(`      大小: ${upload.size} bytes`);
          console.log(`      数据库路径: ${upload.filepath}`);

          // 检查文件是否存在
          const possiblePaths = [
            upload.filepath,
            path.join(process.cwd(), 'public', upload.filepath),
            path.join(process.cwd(), upload.filepath),
          ];

          let foundPath = null;
          for (const p of possiblePaths) {
            if (fs.existsSync(p)) {
              foundPath = p;
              break;
            }
          }

          if (foundPath) {
            console.log(`      ✅ 文件存在: ${foundPath}`);
            const stats = fs.statSync(foundPath);
            console.log(`      实际大小: ${stats.size} bytes`);
          } else {
            console.log(`      ❌ 文件不存在`);
            console.log(`      尝试过的路径:`);
            possiblePaths.forEach(p => {
              console.log(`        - ${p}`);
            });
          }
        }
      }

      // 检查是否可以批改
      console.log(`\n  批改可行性分析:`);
      const canGrade = textContent.trim() || sub.uploads.length > 0;
      console.log(`    ${canGrade ? '✅' : '❌'} 有内容可批改 (${textContent.trim() ? '有文本' : ''}${textContent.trim() && sub.uploads.length > 0 ? '+' : ''}${sub.uploads.length > 0 ? `${sub.uploads.length}个附件` : ''})`);

      // 检查AI批改历史
      console.log(`\n  AI批改历史 (${sub.aiGradings.length}次):`);
      if (sub.aiGradings.length > 0) {
        const latest = sub.aiGradings[0];
        console.log(`    最新批改:`);
        console.log(`      ID: ${latest.id}`);
        console.log(`      状态: ${latest.status}`);
        console.log(`      总分: ${latest.totalScore}`);
        console.log(`      时间: ${latest.createdAt.toLocaleString('zh-CN')}`);
        if (latest.errorMessage) {
          console.log(`      ❌ 错误: ${latest.errorMessage}`);
        }
        if (latest.modelUsed) {
          console.log(`      模型: ${latest.modelUsed}`);
        }
        if (latest.tokensUsed) {
          console.log(`      Token用量: ${latest.tokensUsed}`);
        }
      } else {
        console.log(`    无批改记录`);
      }

      console.log('\n' + '-'.repeat(80));
    }

    console.log('\n' + '='.repeat(80));
    console.log('诊断总结:');
    console.log('='.repeat(80));

    const hasContent = task.submissions.filter(s => {
      const text = s.content || s.textContent || s.answerText || '';
      return text.trim() || s.uploads.length > 0;
    });

    const missingFiles = task.submissions.filter(s => {
      return s.uploads.some(u => {
        const possiblePaths = [
          u.filepath,
          path.join(process.cwd(), 'public', u.filepath),
          path.join(process.cwd(), u.filepath),
        ];
        return !possiblePaths.some(p => fs.existsSync(p));
      });
    });

    console.log(`✅ 有内容可批改: ${hasContent.length}/${task.submissions.length}`);
    console.log(`❌ 附件文件缺失: ${missingFiles.length}/${task.submissions.length}`);

    if (missingFiles.length > 0) {
      console.log(`\n缺失文件的提交:`);
      missingFiles.forEach(s => {
        console.log(`  - ${s.user.name}: ${s.uploads.map(u => u.filename).join(', ')}`);
      });
    }

  } catch (error) {
    console.error('诊断失败:', error);
  } finally {
    await prisma.$disconnect();
  }
}

diagnoseBatchGrading();
