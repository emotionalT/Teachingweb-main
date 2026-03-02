const path = require('path');
const fs = require('fs');

// 测试修复后的路径解析
function resolveFilePath(filepath) {
  // 优先检查 /uploads/... 格式(必须在 isAbsolute 之前，因为Windows会把 /uploads/ 视为绝对路径)
  if (filepath.startsWith('/uploads/')) {
    // 去掉开头的 '/' 再拼接
    return path.join(process.cwd(), 'public', filepath.substring(1));
  }
  if (path.isAbsolute(filepath)) {
    return filepath;
  }
  return path.join(process.cwd(), filepath);
}

async function testFix() {
  const dbPath = '/uploads/1767325697060-q3ec42.pdf';

  console.log('数据库路径:', dbPath);

  const resolved = resolveFilePath(dbPath);
  console.log('解析后路径:', resolved);

  const exists = fs.existsSync(resolved);
  console.log('文件存在:', exists ? '✅ 是' : '❌ 否');

  if (exists) {
    console.log('\n尝试读取PDF...');
    const buffer = fs.readFileSync(resolved);
    console.log('✅ 文件读取成功,大小:', buffer.length, 'bytes');
    console.log('\n✅✅✅ 路径解析修复成功! PDF文件可以正常读取了! ✅✅✅');
  } else {
    console.log('\n❌ 文件不存在，路径解析仍有问题');
  }
}

testFix().catch(err => {
  console.error('❌ 错误:', err.message);
  process.exit(1);
});
