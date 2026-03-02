/**
 * 附件文本提取工具
 * 支持提取PDF和Word文档的文本内容
 *
 * 修复了以下问题:
 * 1. pdfjs-dist在Next.js/Turbopack中的兼容性问题
 * 2. DOMMatrix未定义错误
 * 3. CMap配置缺失导致中文PDF无法提取
 */

import mammoth from "mammoth";
import fs from "fs/promises";
import fsSync from "fs";
import path from "path";
import type { AttachmentAnalysis } from "./types";

/**
 * 根据文件扩展名判断文件类型
 */
function getFileType(filename: string): 'image' | 'pdf' | 'word' | 'other' {
  const ext = path.extname(filename).toLowerCase();

  if (['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp'].includes(ext)) {
    return 'image';
  }
  if (ext === '.pdf') {
    return 'pdf';
  }
  if (['.doc', '.docx'].includes(ext)) {
    return 'word';
  }
  return 'other';
}

/**
 * 修正文件路径 - 将相对路径转换为绝对路径
 */
function resolveFilePath(filepath: string): string {
  // 优先检查 /uploads/... 格式(必须在 isAbsolute 之前，因为Windows会把 /uploads/ 视为绝对路径)
  if (filepath.startsWith('/uploads/')) {
    // 去掉开头的 '/' 再拼接
    return path.join(process.cwd(), 'public', filepath.substring(1));
  }

  // 如果是绝对路径，直接返回
  if (path.isAbsolute(filepath)) {
    return filepath;
  }

  // 其他情况，拼接到当前工作目录
  return path.join(process.cwd(), filepath);
}

/**
 * 提取PDF文本 - 使用多种方法尝试提取
 * 优先使用pdfjs-dist，失败后尝试pdf-parse
 */
async function extractPdfText(filepath: string): Promise<string> {
  const resolvedPath = resolveFilePath(filepath);

  // 检查文件是否存在
  if (!fsSync.existsSync(resolvedPath)) {
    throw new Error(`文件不存在: ${resolvedPath}`);
  }

  const dataBuffer = await fs.readFile(resolvedPath);
  console.log(`[PDF提取] 文件大小: ${dataBuffer.length} bytes, 路径: ${resolvedPath}`);

  // 方法1: 使用pdfjs-dist (Node.js兼容版本)
  try {
    const text = await extractWithPdfjs(dataBuffer);
    if (text && text.trim().length > 0) {
      // 检查是否是有意义的文本（不只是乱码）
      const meaningfulChars = text.replace(/[n\s\W]/g, '').length;
      if (meaningfulChars > 10) {
        console.log(`[PDF提取] pdfjs-dist 成功提取 ${text.length} 字符`);
        return text;
      }
    }
    console.log('[PDF提取] pdfjs-dist 提取的文本无意义，尝试其他方法');
  } catch (error) {
    console.warn('[PDF提取] pdfjs-dist 失败:', error instanceof Error ? error.message : error);
  }

  // 方法2: 使用pdf-parse作为备选
  try {
    const text = await extractWithPdfParse(dataBuffer);
    if (text && text.trim().length > 0) {
      console.log(`[PDF提取] pdf-parse 成功提取 ${text.length} 字符`);
      return text;
    }
  } catch (error) {
    console.warn('[PDF提取] pdf-parse 失败:', error instanceof Error ? error.message : error);
  }

  // 如果都失败了，返回空字符串（让Vision API处理）
  console.log('[PDF提取] 所有方法都无法提取文本，PDF可能是扫描件');
  return '';
}

/**
 * 使用pdfjs-dist提取PDF文本
 */
async function extractWithPdfjs(dataBuffer: Buffer): Promise<string> {
  // 使用require绕过Turbopack的ESM问题
  // 使用legacy build避免DOM依赖
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.js');

  // 配置CMap以支持中文
  const cMapUrl = path.join(process.cwd(), 'node_modules', 'pdfjs-dist', 'cmaps') + '/';

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(dataBuffer),
    useSystemFonts: true,
    cMapUrl: cMapUrl,
    cMapPacked: true,
    standardFontDataUrl: path.join(process.cwd(), 'node_modules', 'pdfjs-dist', 'standard_fonts') + '/',
    // 禁用worker以避免Node.js环境问题
    disableFontFace: true,
    isEvalSupported: false,
  });

  const pdfDocument = await loadingTask.promise;
  const numPages = pdfDocument.numPages;
  let fullText = '';

  // 逐页提取文本
  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    const page = await pdfDocument.getPage(pageNum);
    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item: { str?: string }) => item.str || '')
      .join(' ');
    fullText += pageText + '\n';
  }

  return fullText.trim();
}

/**
 * 使用pdf-parse提取PDF文本（备选方案）
 */
async function extractWithPdfParse(dataBuffer: Buffer): Promise<string> {
  // pdf-parse在Next.js中需要特殊处理
  // 创建一个临时模块来绕过Turbopack的ESM问题
  try {
    // 直接使用require绕过ESM问题
    const pdfParse = require('pdf-parse/lib/pdf-parse.js');
    const data = await pdfParse(dataBuffer);
    return data.text || '';
  } catch (e1) {
    // 尝试另一种导入方式
    try {
      const pdfParse = (await import('pdf-parse')).default;
      const data = await pdfParse(dataBuffer);
      return data.text || '';
    } catch (e2) {
      throw new Error(`pdf-parse导入失败: ${e1 instanceof Error ? e1.message : e1}`);
    }
  }
}

/**
 * 提取Word文档文本
 */
async function extractWordText(filepath: string): Promise<string> {
  try {
    const resolvedPath = resolveFilePath(filepath);
    const result = await mammoth.extractRawText({ path: resolvedPath });
    if (result.messages && result.messages.length > 0) {
      console.warn("Word文档解析警告:", result.messages);
    }
    return result.value;
  } catch (error) {
    console.error("提取Word文本失败:", error);
    throw new Error(`Word解析失败: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * 提取单个附件的内容
 */
export async function extractAttachmentContent(
  filename: string,
  filepath: string
): Promise<AttachmentAnalysis> {
  const fileType = getFileType(filename);

  // 图片文件不提取文本(将由Vision API直接处理)
  if (fileType === 'image') {
    return {
      filename,
      type: 'image',
      extracted: false,
    };
  }

  // 其他类型文件也不提取
  if (fileType === 'other') {
    return {
      filename,
      type: 'other',
      extracted: false,
    };
  }

  try {
    let content: string;

    if (fileType === 'pdf') {
      content = await extractPdfText(filepath);

      // 如果PDF提取的内容为空或太少，标记为需要Vision API处理
      if (!content || content.trim().length < 20) {
        console.log(`[PDF提取] ${filename} 内容过少，标记为扫描件`);
        return {
          filename,
          type: 'pdf',
          extracted: false,
          error: 'PDF可能是扫描件或图片，无法提取文本',
        };
      }
    } else if (fileType === 'word') {
      content = await extractWordText(filepath);
    } else {
      return {
        filename,
        type: fileType,
        extracted: false,
        error: "不支持的文件类型",
      };
    }

    // 清理文本(移除多余空白)
    content = content.replace(/\s+/g, ' ').trim();

    // 限制文本长度(避免token溢出)
    const MAX_LENGTH = 10000; // 约10k字符
    if (content.length > MAX_LENGTH) {
      content = content.substring(0, MAX_LENGTH) + "\n...(内容过长,已截断)";
    }

    return {
      filename,
      type: fileType,
      extracted: true,
      content,
    };
  } catch (error) {
    console.error(`提取文件内容失败 (${filename}):`, error);
    return {
      filename,
      type: fileType,
      extracted: false,
      error: error instanceof Error ? error.message : "提取失败",
    };
  }
}

/**
 * 批量提取多个附件的内容
 */
export async function extractAttachmentsContent(
  attachments: Array<{ filename: string; filepath: string }>
): Promise<AttachmentAnalysis[]> {
  const results = await Promise.all(
    attachments.map(att => extractAttachmentContent(att.filename, att.filepath))
  );
  return results;
}
