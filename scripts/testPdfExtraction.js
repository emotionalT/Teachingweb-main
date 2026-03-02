/**
 * 测试PDF提取功能
 * 这个脚本直接使用提取逻辑来测试PDF读取
 */

const path = require('path');
const fs = require('fs');

// 修正文件路径
function resolveFilePath(filepath) {
  if (filepath.startsWith('/uploads/')) {
    return path.join(process.cwd(), 'public', filepath.substring(1));
  }
  if (path.isAbsolute(filepath)) {
    return filepath;
  }
  return path.join(process.cwd(), filepath);
}

// 使用pdfjs-dist提取
async function extractWithPdfjs(dataBuffer) {
  const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.js');

  const cMapUrl = path.join(process.cwd(), 'node_modules', 'pdfjs-dist', 'cmaps') + '/';

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(dataBuffer),
    useSystemFonts: true,
    cMapUrl: cMapUrl,
    cMapPacked: true,
    standardFontDataUrl: path.join(process.cwd(), 'node_modules', 'pdfjs-dist', 'standard_fonts') + '/',
    disableFontFace: true,
    isEvalSupported: false,
  });

  const pdfDocument = await loadingTask.promise;
  const numPages = pdfDocument.numPages;
  let fullText = '';

  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    const page = await pdfDocument.getPage(pageNum);
    const textContent = await page.getTextContent();
    const pageText = textContent.items.map(item => item.str || '').join(' ');
    fullText += pageText + '\n';
  }

  return fullText.trim();
}

// 使用pdf-parse提取
async function extractWithPdfParse(dataBuffer) {
  try {
    const pdfParse = require('pdf-parse/lib/pdf-parse.js');
    const data = await pdfParse(dataBuffer);
    return data.text || '';
  } catch (e) {
    const pdfParse = require('pdf-parse');
    const data = await pdfParse(dataBuffer);
    return data.text || '';
  }
}

async function testPdf(pdfPath) {
  console.log('\n' + '='.repeat(70));
  console.log('测试:', pdfPath);
  console.log('='.repeat(70));

  const resolvedPath = resolveFilePath(pdfPath);
  console.log('解析路径:', resolvedPath);

  if (!fs.existsSync(resolvedPath)) {
    console.log('❌ 文件不存在');
    return;
  }

  const dataBuffer = fs.readFileSync(resolvedPath);
  console.log('文件大小:', dataBuffer.length, 'bytes');

  // 测试pdfjs-dist
  console.log('\n--- pdfjs-dist ---');
  try {
    const text1 = await extractWithPdfjs(dataBuffer);
    const meaningfulChars = text1.replace(/[n\s\W]/g, '').length;
    console.log('提取文本长度:', text1.length);
    console.log('有意义字符:', meaningfulChars);
    console.log('预览:', text1.substring(0, 150).replace(/\n/g, ' '));
    if (meaningfulChars > 10) {
      console.log('✅ pdfjs-dist 提取成功');
    } else {
      console.log('⚠️ pdfjs-dist 提取的文本可能无意义');
    }
  } catch (e) {
    console.log('❌ pdfjs-dist 失败:', e.message);
  }

  // 测试pdf-parse
  console.log('\n--- pdf-parse ---');
  try {
    const text2 = await extractWithPdfParse(dataBuffer);
    console.log('提取文本长度:', text2.length);
    console.log('预览:', text2.substring(0, 150).replace(/\n/g, ' '));
    if (text2.trim().length > 10) {
      console.log('✅ pdf-parse 提取成功');
    } else {
      console.log('⚠️ pdf-parse 提取的文本为空');
    }
  } catch (e) {
    console.log('❌ pdf-parse 失败:', e.message);
  }
}

async function main() {
  console.log('PDF提取功能测试\n');

  // 测试多个PDF
  const testPdfs = [
    '/uploads/1767200037854-8qc5ap.pdf',  // 已知可以提取文本的PDF
    '/uploads/1767325697060-q3ec42.pdf',
    '/uploads/1767327270257-b3m4n.pdf',
  ];

  for (const pdf of testPdfs) {
    await testPdf(pdf);
  }

  console.log('\n' + '='.repeat(70));
  console.log('测试完成');
  console.log('='.repeat(70));
}

main().catch(err => {
  console.error('测试失败:', err);
  process.exit(1);
});
