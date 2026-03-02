const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function checkGradings() {
  // 查找最近的AI批改记录
  const gradings = await prisma.aIGrading.findMany({
    orderBy: { createdAt: 'desc' },
    take: 10,
    include: {
      submission: {
        include: {
          uploads: true,
          user: { select: { name: true } }
        }
      }
    }
  });

  console.log('最近10条AI批改记录:\n');

  for (const g of gradings) {
    console.log('ID:', g.id);
    console.log('状态:', g.status);
    console.log('得分:', g.totalScore);
    console.log('学生:', g.submission?.user?.name);
    console.log('错误信息:', g.errorMessage || '无');

    // 检查附件分析
    if (g.analyzedFiles) {
      const files = JSON.parse(g.analyzedFiles);
      console.log('分析的文件:');
      files.forEach(f => {
        console.log('  -', f.filename, '| 类型:', f.type, '| 提取成功:', f.extracted);
        if (f.error) console.log('    错误:', f.error);
      });
    }

    // 检查上传的附件
    if (g.submission?.uploads?.length > 0) {
      console.log('提交的附件:');
      g.submission.uploads.forEach(u => {
        console.log('  -', u.filename, '| 路径:', u.filepath);
      });
    }

    console.log('-'.repeat(60));
  }
}

checkGradings()
  .finally(() => prisma.$disconnect());
