const path = require('path');
const fs = require('fs');

// 测试PDF文件路径解析
async function testPdfReading() {
  console.log('='.repeat(80));
  console.log('PDF文件读取测试');
  console.log('='.repeat(80));

  // 数据库中存储的路径
  const dbPath = '/uploads/1767325697060-q3ec42.pdf';

  console.log('\n1. 数据库路径:', dbPath);
  console.log('   当前工作目录:', process.cwd());

  // 测试路径解析逻辑
  function resolveFilePath(filepath) {
    if (path.isAbsolute(filepath)) {
      return filepath;
    }
    if (filepath.startsWith('/uploads/')) {
      // 去掉开头的 '/' 再拼接
      return path.join(process.cwd(), 'public', filepath.substring(1));
    }
    return path.join(process.cwd(), filepath);
  }

  const resolvedPath = resolveFilePath(dbPath);
  console.log('\n2. 解析后的绝对路径:', resolvedPath);

  // 检查文件是否存在
  const exists = fs.existsSync(resolvedPath);
  console.log('\n3. 文件是否存在:', exists ? '✅ 是' : '❌ 否');

  if (exists) {
    const stats = fs.statSync(resolvedPath);
    console.log('   文件大小:', stats.size, 'bytes');
    console.log('   文件权限:', stats.mode.toString(8));
  } else {
    console.log('\n   尝试其他可能的路径:');
    const alternatives = [
      path.join(process.cwd(), 'public', 'uploads', '1767325697060-q3ec42.pdf'),
      path.join(process.cwd(), 'public', dbPath),
      dbPath,
    ];
    alternatives.forEach(p => {
      const e = fs.existsSync(p);
      console.log(`   ${e ? '✅' : '❌'} ${p}`);
    });
  }

  // 尝试实际读取PDF
  console.log('\n4. 尝试读取PDF文件...');
  try {
    const pdfParse = require('pdf-parse');
    const dataBuffer = fs.readFileSync(resolvedPath);
    console.log('   ✅ 文件读取成功，大小:', dataBuffer.length, 'bytes');

    console.log('\n5. 尝试解析PDF内容...');
    const data = await pdfParse(dataBuffer);
    console.log('   ✅ PDF解析成功');
    console.log('   页数:', data.numpages);
    console.log('   文本长度:', data.text.length, '字符');
    console.log('   文本预览:', data.text.substring(0, 200));

  } catch (error) {
    console.log('   ❌ 读取/解析失败:', error.message);
    console.log('   错误堆栈:', error.stack);
  }

  console.log('\n' + '='.repeat(80));
}

testPdfReading().catch(err => {
  console.error('测试失败:', err);
  process.exit(1);
});
