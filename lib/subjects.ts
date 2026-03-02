/**
 * 标准科目列表
 * 在整个应用中使用此常量以保持一致性
 */
export const SUBJECTS = [
  "语文",
  "数学",
  "英语",
  "物理",
  "化学",
  "生物",
  "政治",
  "历史",
  "地理",
] as const;

export type Subject = typeof SUBJECTS[number];

/**
 * 检查是否为有效科目
 */
export function isValidSubject(subject: string): subject is Subject {
  return SUBJECTS.includes(subject as Subject);
}

/**
 * 获取科目显示名称（当前与科目名称相同，但可用于未来的国际化）
 */
export function getSubjectLabel(subject: string): string {
  return isValidSubject(subject) ? subject : subject;
}
