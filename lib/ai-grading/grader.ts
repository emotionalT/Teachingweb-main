/**
 * AI批改核心逻辑
 *
 * 支持:
 * 1. 图片附件 - 通过视觉模型分析
 * 2. PDF文档 - 提取文本后分析
 * 3. Word文档 - 提取文本内容
 */

import { GoogleGenerativeAI, Part } from "@google/generative-ai";
import type {
  RubricData,
  AIGradingResult,
  AttachmentAnalysis,
} from "./types";
import { extractAttachmentsContent } from "./attachment-extractor";
import fs from "fs/promises";
import fsSync from "fs";
import path from "path";
import { getAIClientInstance, getAIRequestOptions, MODEL_FOR_PURPOSE } from "@/lib/ai-client";

interface GradeSubmissionParams {
  taskTitle: string;
  taskDescription: string;
  rubric: RubricData;
  studentContent: string;       // 学生提交的文本内容
  attachments: Array<{           // 附件列表
    filename: string;
    filepath: string;
  }>;
  practiceStats?: {              // 练习题答题统计（可选）
    totalQuestions: number;
    correctCount: number;
    incorrectCount: number;
    accuracy: number;
  };
}

/**
 * 修正文件路径 - 将相对路径转换为绝对路径
 */
function resolveFilePath(filepath: string): string {
  // 处理新的 /api/files/uploads/ 格式
  if (filepath.startsWith('/api/files/uploads/')) {
    return path.join(process.cwd(), 'public', 'uploads', filepath.replace('/api/files/uploads/', ''));
  }
  // 优先检查 /uploads/... 格式
  if (filepath.startsWith('/uploads/')) {
    return path.join(process.cwd(), 'public', filepath.substring(1));
  }
  if (path.isAbsolute(filepath)) {
    return filepath;
  }
  return path.join(process.cwd(), filepath);
}

/**
 * 对学生提交进行AI批改
 */
export async function gradeSubmission(
  params: GradeSubmissionParams
): Promise<{
  result: AIGradingResult;
  metadata: {
    modelUsed: string;
    tokensUsed: number;
    processingTime: number;
    analyzedFiles: AttachmentAnalysis[];
  };
}> {
  const startTime = Date.now();

  console.log("正在提取附件内容...");
  const attachmentAnalyses = await extractAttachmentsContent(params.attachments);

  const imageAttachments = attachmentAnalyses.filter(a => a.type === 'image');
  const imageParts: Part[] = [];

  for (const img of imageAttachments) {
    const att = params.attachments.find(a => a.filename === img.filename);
    if (!att) continue;

    try {
      const resolvedPath = resolveFilePath(att.filepath);
      if (!fsSync.existsSync(resolvedPath)) {
        console.error(`图片文件不存在: ${resolvedPath}`);
        continue;
      }

      const imageData = await fs.readFile(resolvedPath);
      const base64 = imageData.toString("base64");
      const ext = path.extname(att.filename).toLowerCase();
      const mimeType = getImageMediaType(ext);

      imageParts.push({
        inlineData: {
          mimeType,
          data: base64,
        },
      });
      console.log(`[图片] ${att.filename} 已准备发送给视觉模型`);
    } catch (error) {
      console.error(`读取图片失败 (${img.filename}):`, error);
    }
  }

  const pdfTexts: string[] = [];
  const pdfAttachments = attachmentAnalyses.filter(a => a.type === 'pdf');
  for (const pdf of pdfAttachments) {
    if (pdf.extracted && pdf.content) {
      pdfTexts.push(`【PDF文档：${pdf.filename}】\n${pdf.content}`);
    }
  }

  const prompt = buildGradingPrompt({
    taskTitle: params.taskTitle,
    taskDescription: params.taskDescription,
    rubric: params.rubric,
    studentContent: params.studentContent,
    attachmentAnalyses,
    practiceStats: params.practiceStats,
    pdfTexts,
  });

  console.log("正在调用 AI API 批改...");
  console.log(`  - 图片附件: ${imageParts.length}个`);
  console.log(`  - PDF文档: ${pdfTexts.length}个`);

  const model = imageParts.length > 0 ? MODEL_FOR_PURPOSE.vision : MODEL_FOR_PURPOSE.grading;

  const client = getAIClientInstance();
  const genModel = client.getGenerativeModel(
    {
      model,
      generationConfig: {
        maxOutputTokens: 8000,
      },
    },
    getAIRequestOptions()
  );

  const parts: Part[] = [
    { text: prompt },
    ...imageParts,
  ];

  const result = await genModel.generateContent(parts);
  const response = result.response;

  const processingTime = Date.now() - startTime;
  console.log(`AI批改完成, 用时: ${processingTime}ms`);

  const textContent = response.text();
  if (!textContent) {
    throw new Error("AI响应格式错误");
  }

  const jsonMatch = textContent.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    console.error("AI响应:", textContent);
    throw new Error("无法从AI响应中提取JSON");
  }

  const gradingResult: AIGradingResult = JSON.parse(jsonMatch[0]);

  validateGradingResult(gradingResult, params.rubric);

  return {
    result: gradingResult,
    metadata: {
      modelUsed: model,
      tokensUsed: response.usageMetadata?.totalTokenCount || 0,
      processingTime,
      analyzedFiles: attachmentAnalyses,
    },
  };
}

/**
 * 构建批改Prompt
 */
function buildGradingPrompt(params: {
  taskTitle: string;
  taskDescription: string;
  rubric: RubricData;
  studentContent: string;
  attachmentAnalyses: AttachmentAnalysis[];
  practiceStats?: {
    totalQuestions: number;
    correctCount: number;
    incorrectCount: number;
    accuracy: number;
  };
  pdfTexts?: string[];
}): string {
  const { taskTitle, taskDescription, rubric, studentContent, attachmentAnalyses, practiceStats, pdfTexts } = params;

  const dimensionsText = rubric.dimensions.map((dim, idx) => {
    const levelsText = dim.levels
      .map(level => `    - ${level.label}(${level.points}分): ${level.criteria}`)
      .join("\n");
    return `${idx + 1}. ${dim.name} (满分${dim.points}分)
   说明: ${dim.description}
   评分等级:
${levelsText}`;
  }).join("\n\n");

  const attachmentsText = attachmentAnalyses.map(att => {
    if (att.type === 'image') {
      return `- ${att.filename} (图片,已发送给你分析)`;
    }
    if (att.extracted && att.content) {
      return `- ${att.filename} (${att.type === 'pdf' ? 'PDF' : 'Word'}文档)\n  内容摘录:\n  ${att.content.substring(0, 500)}${att.content.length > 500 ? '...' : ''}`;
    }
    return `- ${att.filename} (${att.error || '无法提取内容'})`;
  }).join("\n");

  const practiceStatsText = practiceStats ? `
【练习题完成情况】
总题数: ${practiceStats.totalQuestions}题
正确: ${practiceStats.correctCount}题
错误: ${practiceStats.incorrectCount}题
正确率: ${(practiceStats.accuracy * 100).toFixed(1)}%

注意:这反映了学生对相关知识点的掌握程度,请在评价中予以考虑。
` : '';

  const pdfContentText = pdfTexts && pdfTexts.length > 0 ? `
【PDF文档内容】
${pdfTexts.join('\n\n')}
` : '';

  return `你是一位专业的教师助手,需要严格按照评分标准(Rubric)为学生作业打分。

【任务信息】
任务标题: ${taskTitle}
任务描述: ${taskDescription}

【评分标准(Rubric)】
总分: ${rubric.totalPoints}分

${dimensionsText}
${practiceStatsText}
【学生提交内容】
文本答案:
${studentContent || "(学生未提交文本内容)"}

附件列表:
${attachmentsText || "(无附件)"}
${pdfContentText}
【重要说明】
1. 必须严格按照Rubric的评分标准打分
2. 每个维度必须选择一个最接近的等级
3. 对于每个维度,必须从学生提交的内容中找到具体证据(evidence),直接引用或摘录学生的原话/图片内容
4. 如果学生附件是图片,请仔细分析其内容并在evidence中描述
5. CRITICAL: totalScore必须等于所有维度的points之和!请仔细计算!

【输出格式】
请返回严格的JSON格式(不要添加markdown代码块标记):

{
  "totalScore": 85,
  "breakdown": [
    {
      "dimension": "内容完整性",
      "points": 35,
      "maxPoints": 40,
      "level": "良好",
      "feedback": "学生回答覆盖了大部分要点,但对XXX的论述不够深入...",
      "evidence": [
        "学生提到:'...(直接引用学生原话)...'",
        "附件图片显示了..."
      ]
    },
    {
      "dimension": "论述深度",
      "points": 25,
      "maxPoints": 30,
      "level": "良好",
      "feedback": "...",
      "evidence": ["..."]
    },
    {
      "dimension": "附件质量",
      "points": 25,
      "maxPoints": 30,
      "level": "良好",
      "feedback": "...",
      "evidence": ["..."]
    }
  ],
  "overallFeedback": "整体来看,你的作业完成得不错,主要优点是...但需要改进的地方是...",
  "strengths": [
    "优点1: 具体描述",
    "优点2: 具体描述"
  ],
  "improvements": [
    "建议1: 具体改进方向",
    "建议2: 具体改进方向"
  ]
}

再次提醒: 返回前请检查totalScore是否等于各维度points之和(本例中: 35+25+25=85)

请直接返回JSON,不要添加其他文字或markdown标记。`;
}

/**
 * 验证并修正批改结果
 */
function validateGradingResult(result: AIGradingResult, rubric: RubricData): void {
  if (result.breakdown.length !== rubric.dimensions.length) {
    throw new Error(`批改结果维度数量(${result.breakdown.length})与Rubric不符(${rubric.dimensions.length})`);
  }

  const calculatedTotal = result.breakdown.reduce((sum, dim) => sum + dim.points, 0);
  if (Math.abs(calculatedTotal - result.totalScore) > 0.01) {
    console.warn(`  AI返回的总分(${result.totalScore})与各维度得分之和(${calculatedTotal})不符，已自动修正为${calculatedTotal}`);
    result.totalScore = calculatedTotal;
  }

  for (const dimResult of result.breakdown) {
    const rubricDim = rubric.dimensions.find(d => d.name === dimResult.dimension);
    if (!rubricDim) {
      throw new Error(`批改结果包含未知维度: ${dimResult.dimension}`);
    }

    if (dimResult.maxPoints !== rubricDim.points) {
      console.warn(`  维度"${dimResult.dimension}"满分不符(${dimResult.maxPoints} vs ${rubricDim.points})，已自动修正`);
      dimResult.maxPoints = rubricDim.points;
    }

    if (dimResult.points < 0 || dimResult.points > dimResult.maxPoints) {
      throw new Error(`维度"${dimResult.dimension}"得分超出范围: ${dimResult.points}`);
    }

    if (!dimResult.evidence || dimResult.evidence.length === 0) {
      throw new Error(`维度"${dimResult.dimension}"缺少证据(evidence)`);
    }
  }
}

/**
 * 根据文件扩展名获取MIME类型
 */
function getImageMediaType(ext: string): string {
  switch (ext) {
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.png':
      return 'image/png';
    case '.gif':
      return 'image/gif';
    case '.webp':
      return 'image/webp';
    default:
      return 'image/jpeg'; // 默认
  }
}
