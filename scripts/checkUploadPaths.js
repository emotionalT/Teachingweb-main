const { prisma } = require('../lib/prisma.ts');

async function checkUploadPaths() {
  try {
    const sub = await prisma.submission.findFirst({
      where: { id: 'cmjwc37et001fmwqtrqa6i9ia' },
      include: {
        uploads: true,
        task: {
          select: { title: true }
        },
        user: {
          select: { email: true }
        }
      }
    });

    if (!sub) {
      console.log('提交不存在');
      return;
    }

    console.log('提交信息:');
    console.log('  任务:', sub.task.title);
    console.log('  学生:', sub.user.email);
    console.log('  提交ID:', sub.id);
    console.log('\n上传文件:');

    if (sub.uploads.length === 0) {
      console.log('  无上传文件');
    } else {
      sub.uploads.forEach((upload, idx) => {
        console.log(`\n  文件 ${idx + 1}:`);
        console.log('    文件名:', upload.filename);
        console.log('    存储路径:', upload.filepath);
        console.log('    MIME类型:', upload.mimetype);
        console.log('    文件大小:', upload.size, 'bytes');

        // 检查文件是否存在
        const fs = require('fs');
        const exists = fs.existsSync(upload.filepath);
        console.log('    文件存在:', exists ? '✅ 是' : '❌ 否');

        if (!exists) {
          // 尝试几种可能的路径
          const path = require('path');
          const possiblePaths = [
            path.join(process.cwd(), 'public', 'uploads', path.basename(upload.filepath)),
            path.join(process.cwd(), upload.filepath),
            upload.filepath.replace(/\\/g, '/'),
          ];

          console.log('    尝试的路径:');
          possiblePaths.forEach(p => {
            const e = fs.existsSync(p);
            console.log(`      ${e ? '✅' : '❌'} ${p}`);
          });
        }
      });
    }

  } catch (error) {
    console.error('错误:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkUploadPaths();
