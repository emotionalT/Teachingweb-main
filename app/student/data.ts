export type TaskType = 
  | "lecture"       // 课程
  | "homework"      // 作业
  | "practice"      // 练习
  | "quiz"          // 测验
  | "exam"          // 考试
  | "reading"       // 阅读
  | "discussion"    // 讨论（同学之间）
  | "communication" // 沟通（师生）
  | "extension"     // 拓展
  | "experiment";   // 实验

export const taskTypeLabels: Record<string, string> = {
  lecture: "课程",
  homework: "作业",
  practice: "练习",
  quiz: "测验",
  exam: "考试",
  reading: "阅读",
  discussion: "讨论",
  communication: "沟通",
  extension: "拓展",
  experiment: "实验",
};

export function getTaskTypeLabel(type: string): string {
  return taskTypeLabels[type] || type;
}

export type Task = {
  id: string;
  title: string;
  subject: string;
  type: string;
  due: string;
  dueDate?: Date | string | null;
  description?: string;
  assignmentRequirement?: string;
  requireSubmission?: boolean;
  instructions?: string;
  resources?: any;
  grade?: number | null;
  archived?: boolean;
  hasSubmissions?: boolean;
  hasGrade?: boolean;
  needsResubmit?: boolean;
  [key: string]: any;
};
