// AI 批改系统类型定义

/**
 * 评分等级
 */
export interface RubricLevel {
  points: number;         // 该等级的分数
  label: string;          // 等级标签 (如"优秀"、"良好")
  criteria: string;       // 评分标准描述
}

/**
 * 评分维度
 */
export interface RubricDimension {
  name: string;           // 维度名称 (如"内容完整性")
  points: number;         // 该维度满分
  description: string;    // 维度说明
  levels: RubricLevel[];  // 评分等级（从高到低）
}

/**
 * Rubric 完整结构
 */
export interface RubricData {
  dimensions: RubricDimension[];
  totalPoints: number;
  subject?: string;
  gradeLevel?: string;
}

/**
 * AI 生成 Rubric 的输入参数
 */
export interface GenerateRubricInput {
  taskTitle: string;
  taskDescription: string;
  totalPoints: number;
  subject?: string;
  gradeLevel?: string;
  exampleAnswer?: string;
}

/**
 * AI 评分维度结果
 */
export interface AIGradingDimensionResult {
  dimension: string;      // 维度名称
  points: number;         // 得分
  maxPoints: number;      // 满分
  level: string;          // 等级标签
  feedback: string;       // 该维度反馈
  evidence: string[];     // 从学生答案中摘录的证据
}

/**
 * AI 批改完整结果
 */
export interface AIGradingResult {
  totalScore: number;
  breakdown: AIGradingDimensionResult[];
  overallFeedback: string;
  strengths: string[];
  improvements: string[];
}

/**
 * 附件分析结果
 */
export interface AttachmentAnalysis {
  filename: string;
  type: 'image' | 'pdf' | 'word' | 'other';
  extracted: boolean;     // 是否成功提取内容
  content?: string;       // 提取的文本内容
  error?: string;         // 提取失败原因
}

/**
 * AI 批改请求输入
 */
export interface GradeSubmissionInput {
  submissionId: string;
  taskId: string;
}
