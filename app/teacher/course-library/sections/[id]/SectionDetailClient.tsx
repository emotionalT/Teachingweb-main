"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import 'katex/dist/katex.min.css';
import ReactMarkdown from "react-markdown";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import QuestionWidget from '@/app/components/widgets/QuestionWidget';
import LaTeXRenderer from '@/app/components/LaTeXRenderer';
import FunctionWidget from '@/app/components/widgets/FunctionWidget';
import PollWidget from '@/app/components/widgets/PollWidget';
import DragDropWidget from '@/app/components/widgets/DragDropWidget';
import TimelineWidget from '@/app/components/widgets/TimelineWidget';

type SectionDetailProps = {
  section: {
    id: string;
    name: string;
    description: string | null;
    learningGoals: string | null;
    estimatedMinutes: number | null;
    order: number;
    module: {
      id: string;
      name: string;
      course: {
        id: string;
        name: string;
        subject: string;
      };
    };
    createdBy: {
      name: string;
      email: string;
    };
    contentBlocks: Array<{
      id: string;
      type: string;
      title: string;
      content: string;
      order: number;
      mediaUrl: string | null;
      mediaType: string | null;
      status: string;
      versions: Array<{
        versionTag: string;
        createdAt: Date;
      }>;
      _count: {
        taskReferences: number;
      };
    }>;
    questions: Array<{
      id: string;
      type: string;
      question: string;
      options: string | null;
      correctAnswer: string | null;
      explanation: string | null;
      difficulty: number;
      usageMode: string;
      tags: string | null;
      _count: {
        attempts: number;
        feedback: number;
      };
    }>;
    questionSets: Array<{
      id: string;
      name: string;
      description: string | null;
      type: string;
      _count: {
        questions: number;
      };
    }>;
  };
};

type NewContentBlock = {
  type: string;
  title: string;
  content: string;
  mediaUrl: string;
  mediaType: string;
};

type NewQuestion = {
  type: string;
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  difficulty: number;
  tags: string[];
};

type NewQuestionSet = {
  name: string;
  description: string;
};

const FUNCTION_COLORS = ["#436850", "#ef4444", "#3b82f6", "#f59e0b", "#8b5cf6", "#14b8a6"];
const FUNCTION_TEMPLATES = [
  { label: "一次函数", formula: "y = a*x + b" },
  { label: "二次函数", formula: "y = a*x^2 + b*x + c" },
  { label: "\u53cd\u6bd4\u4f8b\u51fd\u6570", formula: "y = a/x + b" },
  { label: "正弦函数", formula: "y = a*sin(b*x + c)" },
  { label: "指数函数", formula: "y = a*e^(b*x)" },
  { label: "分段函数", formula: "y = {x<0:-x, x>=0:x^2}" },
];

/**
 * 自动检测并转换 LaTeX 数学公式
 * 支持常见 LaTeX 命令，自动添加 $ 分隔符
 */
const FUNCTION_RESERVED_TOKENS = new Set([
  "x", "y", "pi", "e",
  "sin", "cos", "tan", "sqrt", "log", "ln", "abs",
  "asin", "acos", "atan", "floor", "ceil", "round",
  "min", "max", "pow", "exp",
]);

function getTemplateParameterDefault(name: string): number {
  const normalized = name.toLowerCase();
  if (normalized === "b" || normalized === "c" || normalized === "d" || normalized === "h" || normalized === "k") {
    return 0;
  }
  return 1;
}

function inferTemplateParameters(formula: string, existingParams: any[] = []) {
  const existingByName = new Map(
    (Array.isArray(existingParams) ? existingParams : [])
      .filter((p) => p && typeof p.name === "string" && p.name.trim())
      .map((p) => [p.name.trim(), p])
  );

  const body = formula.includes("=") ? formula.split("=").slice(1).join("=").trim() : formula;
  const tokens = body.match(/[A-Za-z][A-Za-z0-9_]*/g) || [];
  const seen = new Set<string>();
  const names: string[] = [];

  tokens.forEach((token) => {
    if (FUNCTION_RESERVED_TOKENS.has(token.toLowerCase())) return;
    if (seen.has(token)) return;
    seen.add(token);
    names.push(token);
  });

  return names.map((name) => {
    const existing = existingByName.get(name);
    if (existing) {
      return {
        ...existing,
        name,
        label: existing.label || `\u53c2\u6570 ${name}`,
      };
    }

    return {
      name,
      label: `\u53c2\u6570 ${name}`,
      min: -10,
      max: 10,
      step: 0.1,
      default: getTemplateParameterDefault(name),
    };
  });
}

function preprocessLatex(text: string): string {
  if (!text) return "";

  // 常见的 LaTeX 数学命令模式
  const latexPatterns = [
    /\\[a-zA-Z]+/g, // LaTeX 命令如 \sqrt, \frac
    /\^[\{\}]?/g, // 上标
    /_[\{\}]?/g, // 下标
    /\\left|\\right/g, // 左右括号
  ];

  let hasLatex = false;
  for (const pattern of latexPatterns) {
    if (pattern.test(text)) {
      hasLatex = true;
      break;
    }
  }

  if (!hasLatex) {
    return text;
  }

  // 如果包含 LaTeX 命令但没有 $ 分隔符，自动添加
  if (!text.includes("$")) {
    return `$${text}$`;
  }

  return text;
}

export default function SectionDetailClient({ section: initialSection }: SectionDetailProps) {
  const [section, setSection] = useState(initialSection);
  const [activeTab, setActiveTab] = useState<"content" | "questions" | "sets">("content");
  const [showEditSectionModal, setShowEditSectionModal] = useState(false);
  const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  // Content block state
  const [showContentModal, setShowContentModal] = useState(false);
  const [editingContent, setEditingContent] = useState<string | null>(null);
  const [newContent, setNewContent] = useState<NewContentBlock>({
    type: "concept",
    title: "",
    content: "",
    mediaUrl: "",
    mediaType: "",
  });

  // Textarea ref for insertMarkdown
  const contentTextareaRef = useRef<HTMLTextAreaElement>(null);

  // Widget state
  const [widgets, setWidgets] = useState<any[]>([]);
  const [showWidgetModal, setShowWidgetModal] = useState(false);
  const [widgetType, setWidgetType] = useState<"question" | "function" | "poll" | "dragdrop" | "timeline" | null>(null);
  const [questions, setQuestions] = useState<any[]>([]);

  // Widget configuration state
  const [widgetConfig, setWidgetConfig] = useState<any>({
    // Function config (custom interactive graph)
    function: {
      title: "",
      expressions: [
        { formula: "y = a*sin(x)", color: FUNCTION_COLORS[0], label: "主函数" }
      ],
      parameters: [
        { name: "a", label: "振幅", min: -10, max: 10, step: 0.1, default: 1 }
      ],
      xRange: [-10, 10],
      yRange: [-10, 10],
      showGrid: true,
      showZeros: false,
      showIntersections: false,
      showExtrema: false,
      showDerivative: false,
      showIntegral: false,
      integralRange: [0, 2],
    },
    // Poll config
    poll: {
      question: "",
      options: ["选项1", "选项2"],
      showResults: true,
      anonymous: true,
    },
    // DragDrop config
    dragdrop: {
      items: [
        { id: "1", text: "项目1", category: "分类A" },
      ],
      targets: [
        { id: "target1", label: "分类A" },
      ],
      correctMapping: {},
    },
    // Timeline config
    timeline: {
      events: [
        { date: "2000", title: "事件1", description: "描述1" },
      ],
      interactive: true,
      showImages: false,
    },
  });
  const [functionImportText, setFunctionImportText] = useState("");

  // Question state
  const [showQuestionModal, setShowQuestionModal] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<string | null>(null);
  const [newQuestion, setNewQuestion] = useState<NewQuestion>({
    type: "choice",
    question: "",
    options: ["", "", "", ""],
    correctAnswer: "",
    explanation: "",
    difficulty: 2,
    tags: [],
  });

  // Question set state
  const [showSetModal, setShowSetModal] = useState(false);
  const [newSet, setNewSet] = useState<NewQuestionSet>({
    name: "",
    description: "",
  });

  // AI生成题目state
  const [showAIGenerateModal, setShowAIGenerateModal] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiConfig, setAiConfig] = useState({
    questions: [
      { type: "choice", difficulty: 2, count: 3 },
      { type: "fill_blank", difficulty: 3, count: 1 },
      { type: "short_answer", difficulty: 3, count: 1 },
    ],
    style: "",
  });
  const [generatedQuestions, setGeneratedQuestions] = useState<any[]>([]);
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  // 添加编辑模式状态（用于控制题目字段的预览/编辑切换）
  const [editingField, setEditingField] = useState<{
    questionIndex: number;
    field: "question" | "optionA" | "optionB" | "optionC" | "optionD" | "explanation";
  } | null>(null);

  const learningGoals = section.learningGoals
    ? JSON.parse(section.learningGoals)
    : [];

  // Toolbar button style
  const toolbarButtonStyle: React.CSSProperties = {
    padding: '6px 10px',
    background: 'white',
    border: '1px solid #ADBC9F',
    borderRadius: 6,
    cursor: 'pointer',
    fontSize: 12,
    fontWeight: 900,
    color: '#12372A',
    transition: 'all 0.2s',
  };

  // Markdown editor helpers
  const insertMarkdown = (before: string, after: string = '', defaultText: string = '') => {
    const textarea = contentTextareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = newContent.content.substring(start, end);
    const textToWrap = selectedText || defaultText;

    const newText =
      newContent.content.substring(0, start) +
      before + textToWrap + after +
      newContent.content.substring(end);

    setNewContent({ ...newContent, content: newText });

    setTimeout(() => {
      textarea.focus();
      const newCursorPos = start + before.length + textToWrap.length;
      textarea.setSelectionRange(newCursorPos, newCursorPos);
    }, 0);
  };

  const insertTable = () => {
    const tableTemplate = `
| 列1 | 列2 | 列3 |
|-----|-----|-----|
| 内容 | 内容 | 内容 |
| 内容 | 内容 | 内容 |
`.trim();
    insertMarkdown('\n' + tableTemplate + '\n', '');
  };

  const applyFunctionTemplate = (formula: string) => {
    const inferredParameters = inferTemplateParameters(formula, widgetConfig.function.parameters);
    setWidgetConfig({
      ...widgetConfig,
      function: {
        ...widgetConfig.function,
        expressions: [
          {
            formula,
            color: FUNCTION_COLORS[0],
            label: "\u51fd\u65701",
          },
        ],
        parameters: inferredParameters,
      },
    });
  };

  const importFunctionExpressions = () => {
    const lines = functionImportText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"));

    if (lines.length === 0) return;

    const expressions = lines.map((line, index) => {
      const [maybeLabel, maybeFormula] = line.includes("|")
        ? line.split("|", 2).map((v) => v.trim())
        : ["", line];

      return {
        formula: maybeFormula || "y = x",
        color: FUNCTION_COLORS[index % FUNCTION_COLORS.length],
        label: maybeLabel || `函数${index + 1}`,
      };
    });

    setWidgetConfig({
      ...widgetConfig,
      function: {
        ...widgetConfig.function,
        expressions,
      },
    });
  };

  // Widget handlers
  const openWidgetModal = (type: "question" | "function" | "poll" | "dragdrop" | "timeline") => {
    setWidgetType(type);
    setShowWidgetModal(true);
    if (type === "function") {
      setFunctionImportText("");
    }

    // 如果是题目类型，加载可用题目列表
    if (type === "question") {
      fetch(`/api/questions?sectionId=${section.id}`)
        .then(res => res.json())
        .then(data => {
          if (data.ok) {
            setQuestions(data.questions);
          }
        });
    }
  };

  // 待保存的widgets列表（用于新建内容块时暂存）
  const [pendingWidgets, setPendingWidgets] = useState<Array<{
    type: string;
    config: any;
    marker: string;
    title: string;
  }>>([]);

  const insertWidget = async (questionId?: string) => {
    if (!widgetType) return;

    try {
      let config: any;
      let marker: string;
      let title: string;

      if (widgetType === "question" && questionId) {
        // 题目类型：引用现有题目
        config = { questionId };
        marker = `widget_question_${questionId.slice(-6)}`;
        const question = questions.find(q => q.id === questionId);
        title = question?.question || "题目";
      } else {
        // 其他类型：使用当前配置
        config = widgetConfig[widgetType];
        const timestamp = Date.now().toString().slice(-6);
        marker = `widget_${widgetType}_${timestamp}`;
        title = config.title || `${widgetType} widget`;
      }

      // 如果是编辑模式（已有内容块ID），直接保存到数据库
      if (editingContent) {
        const res = await fetch("/api/interactive-widgets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            blockId: editingContent,
            type: widgetType,
            config: config,
            marker: marker,
            title: title,
            description: "",
          }),
        });

        const data = await res.json();
        if (data.ok) {
          // 插入占位符到内容中
          insertMarkdown(`\n{{${marker}}}\n`, '');
          // 添加到本地widgets列表
          setWidgets(prev => [...prev, data.widget]);
          setShowWidgetModal(false);
        } else {
          alert("保存失败: " + data.error);
        }
      } else {
        // 新建模式：先插入占位符，暂存widget信息，等内容块保存后再创建
        insertMarkdown(`\n{{${marker}}}\n`, '');
        setPendingWidgets(prev => [...prev, {
          type: widgetType,
          config: config,
          marker: marker,
          title: title,
        }]);
        setShowWidgetModal(false);
      }
    } catch (error) {
      console.error("Widget insertion error:", error);
      alert("保存失败");
    }
  };

  // Content block handlers
  const handleCreateContent = async () => {
    if (editingContent) {
      // 编辑模式
      const res = await fetch(`/api/content-blocks/${editingContent}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: newContent.type,
          title: newContent.title,
          content: newContent.content,
          mediaUrl: newContent.mediaUrl || null,
          mediaType: newContent.mediaType || null,
        }),
      });

      const data = await res.json();
      if (data.ok) {
        window.location.reload();
      }
    } else {
      // 创建模式
      const res = await fetch("/api/content-blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sectionId: section.id,
          type: newContent.type,
          title: newContent.title,
          content: newContent.content,
          mediaUrl: newContent.mediaUrl || null,
          mediaType: newContent.mediaType || null,
          order: section.contentBlocks.length,
        }),
      });

      const data = await res.json();
      if (data.ok) {
        // 如果有待保存的widgets，现在保存它们
        if (pendingWidgets.length > 0 && data.contentBlock?.id) {
          for (const widget of pendingWidgets) {
            await fetch("/api/interactive-widgets", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                blockId: data.contentBlock.id,
                type: widget.type,
                config: widget.config,
                marker: widget.marker,
                title: widget.title,
                description: "",
              }),
            });
          }
          setPendingWidgets([]);
        }
        window.location.reload();
      }
    }
  };

  const handleDeleteContent = async (blockId: string) => {
    if (!confirm("确定删除此内容块吗？")) return;

    const res = await fetch(`/api/content-blocks/${blockId}`, {
      method: "DELETE",
    });

    const data = await res.json();
    if (data.ok) {
      window.location.reload();
    }
  };

  // Question handlers
  const handleCreateQuestion = async () => {
    const options = newQuestion.options.filter(o => o.trim());

    if (editingQuestion) {
      // 编辑模式
      const res = await fetch(`/api/questions/${editingQuestion}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: newQuestion.type,
          question: newQuestion.question,
          options: newQuestion.type === "choice" ? options : null,
          correctAnswer: newQuestion.correctAnswer,
          explanation: newQuestion.explanation,
          difficulty: newQuestion.difficulty,
          tags: newQuestion.tags,
        }),
      });

      const data = await res.json();
      if (data.ok) {
        window.location.reload();
      }
    } else {
      // 创建模式
      const res = await fetch("/api/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sectionId: section.id,
          type: newQuestion.type,
          question: newQuestion.question,
          options: newQuestion.type === "choice" ? options : null,
          correctAnswer: newQuestion.correctAnswer,
          explanation: newQuestion.explanation,
          difficulty: newQuestion.difficulty,
          tags: newQuestion.tags,
        }),
      });

      const data = await res.json();
      if (data.ok) {
        window.location.reload();
      }
    }
  };

  const handleDeleteQuestion = async (questionId: string) => {
    if (!confirm("确定删除此题目吗？")) return;

    const res = await fetch(`/api/questions/${questionId}`, {
      method: "DELETE",
    });

    const data = await res.json();
    if (data.ok) {
      window.location.reload();
    }
  };

  // Question set handlers
  const handleCreateSet = async () => {
    const res = await fetch("/api/question-sets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sectionId: section.id,
        name: newSet.name,
        description: newSet.description,
        type: "practice", // 默认为练习类型
      }),
    });

    const data = await res.json();
    if (data.ok && data.questionSet?.id) {
      // 跳转到新创建的题集详情页
      window.location.href = `/teacher/course-library/question-sets/${data.questionSet.id}`;
    } else {
      alert("创建失败: " + (data.error || "未知错误"));
    }
  };

  // AI生成题目handlers
  const handleAIGenerate = async () => {
    setAiGenerating(true);
    try {
      // 调用多次API，为每个题型和难度组合生成题目
      const allQuestions: any[] = [];

      for (const qConfig of aiConfig.questions) {
        if (qConfig.count <= 0) continue;

        const res = await fetch("/api/ai/generate-questions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sectionId: section.id,
            questionType: qConfig.type,
            difficulty: qConfig.difficulty,
            count: qConfig.count,
            style: aiConfig.style || undefined,
          }),
        });

        const data = await res.json();

        if (data.ok) {
          allQuestions.push(...data.questions);
        } else {
          console.error("AI生成失败详情:", data);
          const errorMsg = data.details
            ? `AI生成失败 (${qConfig.type}): ${data.error}\n\n详情: ${data.details}`
            : `AI生成失败 (${qConfig.type}): ${data.error}`;
          alert(errorMsg);
          setAiGenerating(false);
          return;
        }
      }

      setGeneratedQuestions(allQuestions);
      setShowAIGenerateModal(false);
      setShowPreviewModal(true);
    } catch (error: any) {
      console.error("AI生成题目失败:", error);
      alert("AI生成题目失败，请稍后重试");
    } finally {
      setAiGenerating(false);
    }
  };

  const handleSaveGeneratedQuestions = async () => {
    setLoading(true);
    try {
      // 批量保存题目
      for (const q of generatedQuestions) {
        await fetch("/api/questions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(q),
        });
      }

      window.location.reload();
    } catch (error) {
      console.error("保存题目失败:", error);
      alert("保存题目失败");
    } finally {
      setLoading(false);
    }
  };

  const removeGeneratedQuestion = (index: number) => {
    setGeneratedQuestions(prev => prev.filter((_, i) => i !== index));
  };

  const editGeneratedQuestion = (index: number, field: string, value: any) => {
    setGeneratedQuestions(prev => prev.map((q, i) =>
      i === index ? { ...q, [field]: value } : q
    ));
  };

  const addQuestionOption = () => {
    setNewQuestion({
      ...newQuestion,
      options: [...newQuestion.options, ""],
    });
  };

  const updateQuestionOption = (index: number, value: string) => {
    const options = [...newQuestion.options];
    options[index] = value;
    setNewQuestion({ ...newQuestion, options });
  };

  const removeQuestionOption = (index: number) => {
    const options = newQuestion.options.filter((_, i) => i !== index);
    setNewQuestion({ ...newQuestion, options });
  };

  // 编辑小节
  const handleEditSection = async (data: { name: string; description: string; learningGoals: string[]; estimatedMinutes: number }) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/sections/${section.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const result = await res.json();

      if (result.ok) {
        window.location.reload();
      } else {
        alert(result.error || "更新失败");
      }
    } catch (error) {
      console.error("更新小节失败:", error);
      alert("更新失败");
    } finally {
      setLoading(false);
    }
  };

  // 归档小节
  const handleArchiveSection = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/sections/${section.id}`, {
        method: "DELETE",
      });

      const data = await res.json();

      if (data.ok) {
        alert(data.message || "归档成功");
        window.location.href = `/teacher/course-library/${section.module.course.id}`;
      } else {
        alert(data.error || "归档失败");
      }
    } catch (error) {
      console.error("归档失败:", error);
      alert("归档失败");
    } finally {
      setLoading(false);
      setShowArchiveConfirm(false);
    }
  };

  const contentTypeLabels: Record<string, string> = {
    concept: "概念讲解",
    example: "例题演示",
    exercise: "练习题",
    extension: "拓展阅读",
    text: "文本内容",
    image: "图片",
    video: "视频",
    pdf: "PDF文档",
    interactive: "互动内容",
  };

  const questionTypeLabels: Record<string, string> = {
    choice: "选择题",
    fill_blank: "填空题",
    short_answer: "简答题",
    calculation: "计算题",
  };

  const difficultyLabels: Record<number, string> = {
    1: "简单",
    2: "中等",
    3: "困难",
    4: "较难",
    5: "极难",
  };

  // 更柔和的难度颜色
  const getDifficultyColor = (difficulty: number) => {
    if (difficulty === 1) return { color: "#047857", bg: "#d1fae5" }; // 深绿色文字，浅绿背景
    if (difficulty >= 3) return { color: "#b91c1c", bg: "#fee2e2" }; // 深红色文字，浅红背景
    return { color: "#b45309", bg: "#fef3c7" }; // 深橙色文字，浅橙背景
  };

  // 可编辑的 LaTeX 字段组件
  const EditableLaTeXField = ({
    value,
    onChange,
    questionIndex,
    field,
    placeholder,
    multiline = false,
    fontWeight = 400,
  }: {
    value: string;
    onChange: (value: string) => void;
    questionIndex: number;
    field: "question" | "optionA" | "optionB" | "optionC" | "optionD" | "explanation";
    placeholder?: string;
    multiline?: boolean;
    fontWeight?: number;
  }) => {
    const isEditing =
      editingField?.questionIndex === questionIndex &&
      editingField?.field === field;

    if (isEditing) {
      // 编辑模式：显示 textarea/input
      return multiline ? (
        <div>
          <textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            autoFocus
            style={{
              width: "100%",
              padding: 10,
              borderRadius: 6,
              border: "1px solid #3b82f6",
              fontSize: 14,
              fontWeight,
              minHeight: 60,
              resize: "vertical",
              fontFamily: "inherit",
            }}
          />
          <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
            <button
              onClick={() => setEditingField(null)}
              style={{
                padding: "6px 12px",
                borderRadius: 6,
                border: "1px solid #e2e8f0",
                background: "#3b82f6",
                color: "white",
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              保存
            </button>
            <button
              onClick={() => setEditingField(null)}
              style={{
                padding: "6px 12px",
                borderRadius: 6,
                border: "1px solid #e2e8f0",
                background: "white",
                color: "#64748b",
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              取消
            </button>
          </div>
        </div>
      ) : (
        <div>
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            autoFocus
            style={{
              width: "100%",
              padding: "8px 12px",
              borderRadius: 6,
              border: "1px solid #3b82f6",
              fontSize: 14,
              fontWeight,
              fontFamily: "inherit",
            }}
          />
          <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
            <button
              onClick={() => setEditingField(null)}
              style={{
                padding: "6px 12px",
                borderRadius: 6,
                border: "1px solid #e2e8f0",
                background: "#3b82f6",
                color: "white",
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              保存
            </button>
            <button
              onClick={() => setEditingField(null)}
              style={{
                padding: "6px 12px",
                borderRadius: 6,
                border: "1px solid #e2e8f0",
                background: "white",
                color: "#64748b",
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              取消
            </button>
          </div>
        </div>
      );
    }

    // 预览模式：渲染 LaTeX
    return (
      <div
        onClick={() => setEditingField({ questionIndex, field })}
        style={{
          width: "100%",
          padding: 10,
          borderRadius: 6,
          border: "1px solid #e2e8f0",
          fontSize: 14,
          fontWeight,
          minHeight: multiline ? 60 : "auto",
          cursor: "pointer",
          background: "#f8fafc",
        }}
        title="点击编辑"
      >
        <ReactMarkdown
          remarkPlugins={[remarkMath]}
          rehypePlugins={[rehypeKatex]}
          components={{
            p: ({ node, ...props }) => (multiline ? <p {...props} /> : <span {...props} />),
          }}
        >
          {preprocessLatex(value || placeholder || "")}
        </ReactMarkdown>
      </div>
    );
  };

  return (
    <div style={{ padding: 24, maxWidth: 1600, margin: "0 auto" }}>
      {/* Breadcrumb */}
      <div style={{ marginBottom: 24, fontSize: 14, color: "#64748b" }}>
        <Link href="/teacher/course-library" style={{ color: "#12372A", textDecoration: "none" }}>
          课程库
        </Link>
        {" > "}
        <Link
          href={`/teacher/course-library/${section.module.course.id}`}
          style={{ color: "#12372A", textDecoration: "none" }}
        >
          {section.module.course.name}
        </Link>
        {" > "}
        <span>{section.module.name}</span>
        {" > "}
        <span style={{ fontWeight: 900 }}>{section.name}</span>
      </div>

      {/* Section Header */}
      <div
        style={{
          background: "white",
          borderRadius: 16,
          padding: 32,
          marginBottom: 24,
          border: "1px solid #e2e8f0",
        }}
      >
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
          <div style={{ flex: 1 }}>
            <h1 style={{ fontSize: 32, fontWeight: 950, color: "#12372A", marginBottom: 12 }}>
              {section.name}
            </h1>
            {section.description && (
              <p style={{ fontSize: 16, color: "#64748b", marginBottom: 16 }}>
                {section.description}
              </p>
            )}
            {section.estimatedMinutes && (
              <div style={{ fontSize: 14, color: "#64748b", marginBottom: 16 }}>
                预计学习时间: {section.estimatedMinutes} 分钟
              </div>
            )}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", gap: 12 }}>
              <button
                onClick={() => setShowEditSectionModal(true)}
                style={{
                  padding: "8px 16px",
                  background: "white",
                  color: "#12372A",
                  border: "2px solid #ADBC9F",
                  borderRadius: 10,
                  fontWeight: 900,
                  cursor: "pointer",
                  fontSize: 13,
                }}
              >
                编辑小节
              </button>
              <button
                onClick={() => setShowArchiveConfirm(true)}
                style={{
                  padding: "8px 16px",
                  background: "#f1f5f9",
                  color: "#64748b",
                  border: "2px solid #e2e8f0",
                  borderRadius: 10,
                  fontWeight: 900,
                  cursor: "pointer",
                  fontSize: 13,
                }}
              >
                归档
              </button>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <div style={{ textAlign: "center", padding: "8px 12px", background: "#f1f5f9", borderRadius: 8, flex: 1 }}>
                <div style={{ fontSize: 18, fontWeight: 950, color: "#12372A" }}>
                  {section.contentBlocks.length}
                </div>
                <div style={{ fontSize: 11, color: "#64748b" }}>内容块</div>
              </div>
              <div style={{ textAlign: "center", padding: "8px 12px", background: "#f1f5f9", borderRadius: 8, flex: 1 }}>
                <div style={{ fontSize: 18, fontWeight: 950, color: "#12372A" }}>
                  {section.questions.length}
                </div>
                <div style={{ fontSize: 11, color: "#64748b" }}>题目</div>
              </div>
              <div style={{ textAlign: "center", padding: "8px 12px", background: "#f1f5f9", borderRadius: 8, flex: 1 }}>
                <div style={{ fontSize: 18, fontWeight: 950, color: "#12372A" }}>
                  {section.questionSets.length}
                </div>
                <div style={{ fontSize: 11, color: "#64748b" }}>题集</div>
              </div>
            </div>
          </div>
        </div>

        {learningGoals.length > 0 && (
          <div style={{ marginTop: 20, paddingTop: 20, borderTop: "1px solid #e2e8f0" }}>
            <div style={{ fontSize: 14, fontWeight: 900, color: "#12372A", marginBottom: 8 }}>
              学习目标:
            </div>
            <ul style={{ margin: 0, paddingLeft: 24, color: "#475569" }}>
              {learningGoals.map((goal: string, idx: number) => (
                <li key={idx} style={{ marginBottom: 4 }}>
                  {goal}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
        <button
          onClick={() => setActiveTab("content")}
          style={{
            padding: "12px 24px",
            border: "none",
            background: activeTab === "content" ? "#12372A" : "white",
            color: activeTab === "content" ? "white" : "#64748b",
            borderRadius: 10,
            fontWeight: 900,
            cursor: "pointer",
            fontSize: 14,
            transition: "all 0.2s",
          }}
        >
          内容块 ({section.contentBlocks.length})
        </button>
        <button
          onClick={() => setActiveTab("questions")}
          style={{
            padding: "12px 24px",
            border: "none",
            background: activeTab === "questions" ? "#12372A" : "white",
            color: activeTab === "questions" ? "white" : "#64748b",
            borderRadius: 10,
            fontWeight: 900,
            cursor: "pointer",
            fontSize: 14,
            transition: "all 0.2s",
          }}
        >
          题目 ({section.questions.length})
        </button>
        <button
          onClick={() => setActiveTab("sets")}
          style={{
            padding: "12px 24px",
            border: "none",
            background: activeTab === "sets" ? "#12372A" : "white",
            color: activeTab === "sets" ? "white" : "#64748b",
            borderRadius: 10,
            fontWeight: 900,
            cursor: "pointer",
            fontSize: 14,
            transition: "all 0.2s",
          }}
        >
          题集 ({section.questionSets.length})
        </button>
      </div>

      {/* Content Blocks Tab */}
      {activeTab === "content" && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <h2 style={{ fontSize: 20, fontWeight: 950, color: "#12372A" }}>内容块</h2>
            <button
              onClick={() => {
                setEditingContent(null);
                setNewContent({ type: "concept", title: "", content: "", mediaUrl: "", mediaType: "" });
                setShowContentModal(true);
              }}
              style={{
                padding: "10px 20px",
                background: "#12372A",
                color: "white",
                border: "none",
                borderRadius: 10,
                fontWeight: 900,
                cursor: "pointer",
                fontSize: 14,
              }}
            >
              + 添加内容块
            </button>
          </div>

          <div style={{ display: "grid", gap: 16 }}>
            {section.contentBlocks.map((block) => (
              <div
                key={block.id}
                style={{
                  background: "white",
                  borderRadius: 12,
                  padding: 20,
                  border: "1px solid #e2e8f0",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 900,
                          color: "#12372A",
                          background: "rgba(173, 188, 159, 0.25)",
                          padding: "4px 8px",
                          borderRadius: 6,
                        }}
                      >
                        {contentTypeLabels[block.type] || block.type}
                      </span>
                      {block.versions.length > 0 && (
                        <span style={{ fontSize: 11, color: "#64748b" }}>
                          {block.versions[0].versionTag}
                        </span>
                      )}
                      {block._count.taskReferences > 0 && (
                        <span
                          style={{
                            fontSize: 11,
                            color: "#f59e0b",
                            background: "#fef3c7",
                            padding: "4px 8px",
                            borderRadius: 6,
                          }}
                        >
                          已被 {block._count.taskReferences} 个任务引用
                        </span>
                      )}
                    </div>
                    <h3 style={{ fontSize: 16, fontWeight: 900, color: "#1e293b", marginBottom: 8 }}>
                      {block.title}
                    </h3>
                    <p
                      style={{
                        fontSize: 14,
                        color: "#64748b",
                        marginBottom: 0,
                        maxHeight: 60,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {block.content.substring(0, 200)}
                      {block.content.length > 200 && "..."}
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      onClick={() => {
                        setEditingContent(block.id);
                        setNewContent({
                          type: block.type,
                          title: block.title,
                          content: block.content,
                          mediaUrl: block.mediaUrl || "",
                          mediaType: block.mediaType || "",
                        });
                        setShowContentModal(true);
                      }}
                      style={{
                        padding: "8px 16px",
                        background: "white",
                        color: "#12372A",
                        border: "1px solid #ADBC9F",
                        borderRadius: 8,
                        fontWeight: 900,
                        cursor: "pointer",
                        fontSize: 12,
                      }}
                    >
                      编辑
                    </button>
                    <button
                      onClick={() => handleDeleteContent(block.id)}
                      style={{
                        padding: "8px 16px",
                        background: "white",
                        color: "#ef4444",
                        border: "1px solid #fecaca",
                        borderRadius: 8,
                        fontWeight: 900,
                        cursor: "pointer",
                        fontSize: 12,
                      }}
                    >
                      删除
                    </button>
                  </div>
                </div>
              </div>
            ))}

            {section.contentBlocks.length === 0 && (
              <div
                style={{
                  background: "#f8fafc",
                  borderRadius: 12,
                  padding: 40,
                  textAlign: "center",
                  color: "#94a3b8",
                }}
              >
                暂无内容块，点击上方按钮添加
              </div>
            )}
          </div>
        </div>
      )}

      {/* Questions Tab */}
      {activeTab === "questions" && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <h2 style={{ fontSize: 20, fontWeight: 950, color: "#12372A" }}>题目</h2>
            <div style={{ display: "flex", gap: 12 }}>
              <button
                onClick={() => setShowAIGenerateModal(true)}
                style={{
                  padding: "10px 20px",
                  background: "rgba(59, 130, 246, 0.15)",
                  color: "#3b82f6",
                  border: "1px solid rgba(59, 130, 246, 0.3)",
                  borderRadius: 10,
                  fontWeight: 900,
                  cursor: "pointer",
                  fontSize: 14,
                  transition: "all 0.3s ease",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "rgba(59, 130, 246, 0.25)";
                  e.currentTarget.style.borderColor = "rgba(59, 130, 246, 0.5)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "rgba(59, 130, 246, 0.15)";
                  e.currentTarget.style.borderColor = "rgba(59, 130, 246, 0.3)";
                }}
              >
                ✨ AI批量生成
              </button>
              <button
                onClick={() => {
                  setEditingQuestion(null);
                  setNewQuestion({
                    type: "choice",
                    question: "",
                    options: ["", "", "", ""],
                    correctAnswer: "",
                    explanation: "",
                    difficulty: 2,
                    tags: [],
                  });
                  setShowQuestionModal(true);
                }}
                style={{
                  padding: "10px 20px",
                  background: "#12372A",
                  color: "white",
                  border: "none",
                  borderRadius: 10,
                  fontWeight: 900,
                  cursor: "pointer",
                  fontSize: 14,
                }}
              >
                + 添加题目
              </button>
            </div>
          </div>

          <div style={{ display: "grid", gap: 16 }}>
            {section.questions.map((question) => (
              <div
                key={question.id}
                style={{
                  background: "white",
                  borderRadius: 12,
                  padding: 20,
                  border: "1px solid #e2e8f0",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 900,
                          color: "#12372A",
                          background: "rgba(173, 188, 159, 0.25)",
                          padding: "4px 8px",
                          borderRadius: 6,
                        }}
                      >
                        {questionTypeLabels[question.type] || question.type}
                      </span>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 900,
                          color: getDifficultyColor(question.difficulty).color,
                          background: getDifficultyColor(question.difficulty).bg,
                          padding: "4px 8px",
                          borderRadius: 6,
                        }}
                      >
                        {difficultyLabels[question.difficulty] || question.difficulty}
                      </span>
                      {question._count.attempts > 0 && (
                        <span style={{ fontSize: 11, color: "#64748b" }}>
                          {question._count.attempts} 次作答
                        </span>
                      )}
                    </div>
                    <p style={{ fontSize: 14, color: "#1e293b", marginBottom: 0 }}>
                      {question.question}
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      onClick={() => {
                        setEditingQuestion(question.id);
                        const parsedOptions = question.options ? JSON.parse(question.options as any) : [];
                        setNewQuestion({
                          type: question.type,
                          question: question.question,
                          options: Array.isArray(parsedOptions) ? parsedOptions : ["", "", "", ""],
                          correctAnswer: question.correctAnswer || "",
                          explanation: question.explanation || "",
                          difficulty: question.difficulty,
                          tags: question.tags ? JSON.parse(question.tags as any) : [],
                        });
                        setShowQuestionModal(true);
                      }}
                      style={{
                        padding: "8px 16px",
                        background: "white",
                        color: "#12372A",
                        border: "1px solid #ADBC9F",
                        borderRadius: 8,
                        fontWeight: 900,
                        cursor: "pointer",
                        fontSize: 12,
                      }}
                    >
                      编辑
                    </button>
                    <button
                      onClick={() => handleDeleteQuestion(question.id)}
                      style={{
                        padding: "8px 16px",
                        background: "white",
                        color: "#ef4444",
                        border: "1px solid #fecaca",
                        borderRadius: 8,
                        fontWeight: 900,
                        cursor: "pointer",
                        fontSize: 12,
                      }}
                    >
                      删除
                    </button>
                  </div>
                </div>
              </div>
            ))}

            {section.questions.length === 0 && (
              <div
                style={{
                  background: "#f8fafc",
                  borderRadius: 12,
                  padding: 40,
                  textAlign: "center",
                  color: "#94a3b8",
                }}
              >
                暂无题目，点击上方按钮添加
              </div>
            )}
          </div>
        </div>
      )}

      {/* Question Sets Tab */}
      {activeTab === "sets" && (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <h2 style={{ fontSize: 20, fontWeight: 950, color: "#12372A" }}>题集</h2>
            <button
              onClick={() => {
                setNewSet({ name: "", description: "" });
                setShowSetModal(true);
              }}
              style={{
                padding: "10px 20px",
                background: "#12372A",
                color: "white",
                border: "none",
                borderRadius: 10,
                fontWeight: 900,
                cursor: "pointer",
                fontSize: 14,
              }}
            >
              + 创建题集
            </button>
          </div>

          <div style={{ display: "grid", gap: 16 }}>
            {section.questionSets.map((set) => (
              <div
                key={set.id}
                style={{
                  background: "white",
                  borderRadius: 12,
                  padding: 20,
                  border: "1px solid #e2e8f0",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <span style={{ fontSize: 11, color: "#64748b" }}>
                        {set._count.questions} 题
                      </span>
                    </div>
                    <h3 style={{ fontSize: 16, fontWeight: 900, color: "#1e293b", marginBottom: 4 }}>
                      {set.name}
                    </h3>
                    {set.description && (
                      <p style={{ fontSize: 14, color: "#64748b", marginBottom: 0 }}>
                        {set.description}
                      </p>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <Link
                      href={`/teacher/course-library/question-sets/${set.id}`}
                      style={{
                        padding: "8px 16px",
                        background: "white",
                        color: "#12372A",
                        border: "1px solid #ADBC9F",
                        borderRadius: 8,
                        fontWeight: 900,
                        cursor: "pointer",
                        fontSize: 12,
                        textDecoration: "none",
                        display: "inline-block",
                      }}
                    >
                      管理题目
                    </Link>
                  </div>
                </div>
              </div>
            ))}

            {section.questionSets.length === 0 && (
              <div
                style={{
                  background: "#f8fafc",
                  borderRadius: 12,
                  padding: 40,
                  textAlign: "center",
                  color: "#94a3b8",
                }}
              >
                暂无题集，点击上方按钮创建
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create/Edit Content Block Modal */}
      {showContentModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
          onClick={() => setShowContentModal(false)}
        >
          <div
            style={{
              background: "white",
              borderRadius: 16,
              padding: 32,
              width: "95%",
              maxWidth: 1200,
              maxHeight: "90vh",
              overflowY: "auto",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ fontSize: 24, fontWeight: 950, color: "#12372A", marginBottom: 24 }}>
              {editingContent ? "编辑内容块" : "添加内容块"}
            </h2>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: "block", marginBottom: 8, fontWeight: 900, fontSize: 14 }}>
                类型
              </label>
              <select
                value={newContent.type}
                onChange={(e) => setNewContent({ ...newContent, type: e.target.value })}
                style={{
                  width: "100%",
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid #e2e8f0",
                  fontSize: 14,
                }}
              >
                <option value="concept">概念讲解 - 理论知识和定义</option>
                <option value="example">例题演示 - 解题步骤展示</option>
                <option value="exercise">练习题 - 学生动手练习</option>
                <option value="extension">拓展阅读 - 额外补充材料</option>
                <option value="text">文本内容 - 纯文字说明</option>
                <option value="video">视频 - 视频讲解</option>
                <option value="pdf">PDF文档 - 文档资料</option>
                <option value="interactive">互动内容 - 可交互元素</option>
              </select>
              <div style={{ fontSize: 12, color: "#64748b", marginTop: 6 }}>
                提示：文本类型适合Markdown格式的文字内容，互动类型可包含HTML/JavaScript等交互元素
              </div>
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: "block", marginBottom: 8, fontWeight: 900, fontSize: 14 }}>
                标题
              </label>
              <input
                type="text"
                value={newContent.title}
                onChange={(e) => setNewContent({ ...newContent, title: e.target.value })}
                style={{
                  width: "100%",
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid #e2e8f0",
                  fontSize: 14,
                }}
                placeholder="内容块标题"
              />
            </div>

            {/* Left-Right Split Layout */}
            <div style={{ display: 'flex', gap: 16, marginBottom: 16, height: '500px' }}>
              {/* Left Side: Editor */}
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <label style={{ fontWeight: 900, fontSize: 14 }}>
                      内容编辑
                    </label>
                    <span style={{ fontSize: 11, color: '#64748b', fontWeight: 700, padding: "4px 10px" }}>
                      Markdown + LaTeX 混合
                    </span>
                  </div>
                  <label
                    htmlFor="markdown-upload"
                    style={{
                      padding: "6px 12px",
                      background: "#f1f5f9",
                      color: "#12372A",
                      border: "1px solid #e2e8f0",
                      borderRadius: 6,
                      fontWeight: 900,
                      cursor: "pointer",
                      fontSize: 12,
                    }}
                  >
                    上传Markdown
                  </label>
                  <input
                    id="markdown-upload"
                    type="file"
                    accept=".md,.markdown,.txt"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onload = (event) => {
                          const content = event.target?.result as string;
                          setNewContent({ ...newContent, content });
                        };
                        reader.readAsText(file);
                      }
                    }}
                  />
                </div>

                {/* Toolbar */}
                <div style={{
                  display: 'flex',
                  gap: 4,
                  flexWrap: 'wrap',
                  marginBottom: 8,
                  padding: 8,
                  background: '#f8fafc',
                  borderRadius: 8,
                  border: '1px solid #e2e8f0'
                }}>
                  <button onClick={() => insertMarkdown('# ', '\n', '标题1')} title="一级标题" style={toolbarButtonStyle}>H1</button>
                  <button onClick={() => insertMarkdown('## ', '\n', '标题2')} title="二级标题" style={toolbarButtonStyle}>H2</button>
                  <button onClick={() => insertMarkdown('### ', '\n', '标题3')} title="三级标题" style={toolbarButtonStyle}>H3</button>
                  <div style={{ width: 1, background: '#e2e8f0', margin: '0 4px' }} />
                  <button onClick={() => insertMarkdown('**', '**', '加粗文本')} title="加粗" style={toolbarButtonStyle}><b>B</b></button>
                  <button onClick={() => insertMarkdown('*', '*', '斜体文本')} title="斜体" style={toolbarButtonStyle}><i>I</i></button>
                  <button onClick={() => insertMarkdown('~~', '~~', '删除线')} title="删除线" style={toolbarButtonStyle}><s>S</s></button>
                  <button onClick={() => insertMarkdown('`', '`', '代码')} title="行内代码" style={toolbarButtonStyle}>&lt;/&gt;</button>
                  <div style={{ width: 1, background: '#e2e8f0', margin: '0 4px' }} />
                  <button onClick={() => insertMarkdown('- ', '\n', '列表项')} title="无序列表" style={toolbarButtonStyle}>● 列表</button>
                  <button onClick={() => insertMarkdown('1. ', '\n', '列表项')} title="有序列表" style={toolbarButtonStyle}>1. 列表</button>
                  <button onClick={() => insertMarkdown('- [ ] ', '\n', '待办事项')} title="任务列表" style={toolbarButtonStyle}>☐ 任务</button>
                  <div style={{ width: 1, background: '#e2e8f0', margin: '0 4px' }} />
                  <button onClick={() => insertMarkdown('> ', '\n', '引用文本')} title="引用" style={toolbarButtonStyle}>" 引用</button>
                  <button onClick={() => insertMarkdown('\n```\n', '\n```\n', '代码块')} title="代码块" style={toolbarButtonStyle}>```代码</button>
                  <button onClick={() => insertMarkdown('$', '$', 'x^2')} title="行内公式 (LaTeX)" style={toolbarButtonStyle}>∑ 公式</button>
                  <button onClick={() => insertMarkdown('\n$$\n', '\n$$\n', '\\frac{a}{b}')} title="块级公式 (LaTeX)" style={toolbarButtonStyle}>∫ 公式块</button>
                  <button onClick={() => insertMarkdown('---\n', '')} title="分隔线" style={toolbarButtonStyle}>---</button>
                  <div style={{ width: 1, background: '#e2e8f0', margin: '0 4px' }} />
                  <button onClick={() => insertMarkdown('[', '](url)', '链接文本')} title="链接" style={toolbarButtonStyle}>🔗 链接</button>
                  <label htmlFor="toolbar-image-upload" title="上传图片" style={{...toolbarButtonStyle, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center'}}>
                    🖼️ 图片
                  </label>
                  <input
                    id="toolbar-image-upload"
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;

                      const formData = new FormData();
                      formData.append("file", file);

                      try {
                        const res = await fetch("/api/upload", {
                          method: "POST",
                          body: formData,
                        });
                        const data = await res.json();
                        if (data.ok && data.url) {
                          insertMarkdown(`![${file.name}](${data.url})`, '', '');
                          alert("图片上传成功!");
                        } else {
                          alert("上传失败: " + (data.error || "未知错误"));
                        }
                      } catch (err) {
                        alert("上传出错: " + (err as Error).message);
                      }
                      e.target.value = '';
                    }}
                  />
                  <label htmlFor="toolbar-pdf-upload" title="上传PDF" style={{...toolbarButtonStyle, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center'}}>
                    📄 PDF
                  </label>
                  <input
                    id="toolbar-pdf-upload"
                    type="file"
                    accept=".pdf,application/pdf"
                    style={{ display: "none" }}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;

                      const formData = new FormData();
                      formData.append("file", file);

                      try {
                        const res = await fetch("/api/upload", {
                          method: "POST",
                          body: formData,
                        });
                        const data = await res.json();
                        if (data.ok && data.url) {
                          insertMarkdown(`[${file.name}](${data.url})`, '', '');
                          alert("PDF上传成功!");
                        } else {
                          alert("上传失败: " + (data.error || "未知错误"));
                        }
                      } catch (err) {
                        alert("上传出错: " + (err as Error).message);
                      }
                      e.target.value = '';
                    }}
                  />
                  <button onClick={insertTable} title="表格" style={toolbarButtonStyle}>⊞ 表格</button>
                  <div style={{ width: 1, background: '#e2e8f0', margin: '0 4px' }} />
                  <button onClick={() => openWidgetModal('question')} title="插入题目" style={toolbarButtonStyle}>题目</button>
                  <button onClick={() => openWidgetModal('function')} title="插入函数图像" style={toolbarButtonStyle}>📈 函数</button>
                  <button onClick={() => openWidgetModal('poll')} title="插入投票" style={toolbarButtonStyle}>投票</button>
                  <button onClick={() => openWidgetModal('dragdrop')} title="插入拖拽分类" style={toolbarButtonStyle}>拖拽</button>
                  <button onClick={() => openWidgetModal('timeline')} title="插入时间轴" style={toolbarButtonStyle}>时间轴</button>
                </div>

                {/* Textarea */}
                <textarea
                  ref={contentTextareaRef}
                  value={newContent.content}
                  onChange={(e) => setNewContent({ ...newContent, content: e.target.value })}
                  style={{
                    flex: 1,
                    padding: 12,
                    borderRadius: 8,
                    border: "1px solid #e2e8f0",
                    fontSize: 14,
                    fontFamily: "monospace",
                    resize: "none",
                  }}
                  placeholder="支持 Markdown 格式，可使用工具栏快速插入或直接输入..."
                />
              </div>

              {/* Right Side: Preview */}
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                <div style={{ fontWeight: 900, fontSize: 14, marginBottom: 8 }}>
                  预览效果
                </div>
                <div style={{
                  flex: 1,
                  border: '1px solid #e2e8f0',
                  borderRadius: 8,
                  padding: 16,
                  overflow: 'auto',
                  background: '#fafafa'
                }}>
                  <LaTeXRenderer content={newContent.content || '*暂无内容,开始编辑吧...*'} />
                </div>
              </div>
            </div>

            {(newContent.type === "image" || newContent.type === "video" || newContent.type === "pdf") && (
              <>
                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: "block", marginBottom: 8, fontWeight: 900, fontSize: 14 }}>
                    上传文件
                  </label>
                  <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                    <label
                      htmlFor="media-upload"
                      style={{
                        padding: "10px 20px",
                        background: "#12372A",
                        color: "white",
                        border: "none",
                        borderRadius: 8,
                        fontWeight: 900,
                        cursor: "pointer",
                        fontSize: 14,
                      }}
                    >
                      选择文件
                    </label>
                    <input
                      id="media-upload"
                      type="file"
                      accept={
                        newContent.type === "image" ? "image/*" :
                        newContent.type === "video" ? "video/*" :
                        newContent.type === "pdf" ? ".pdf,application/pdf" : "*/*"
                      }
                      style={{ display: "none" }}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;

                        const formData = new FormData();
                        formData.append("file", file);

                        try {
                          const res = await fetch("/api/upload", {
                            method: "POST",
                            body: formData,
                          });
                          const data = await res.json();
                          if (data.ok && data.url) {
                            setNewContent({
                              ...newContent,
                              mediaUrl: data.url,
                              mediaType: file.type,
                            });
                            alert("文件上传成功!");
                          } else {
                            alert("上传失败: " + (data.error || "未知错误"));
                          }
                        } catch (err) {
                          alert("上传出错: " + (err as Error).message);
                        }
                      }}
                    />
                    {newContent.mediaUrl && (
                      <span style={{ color: "#10b981", fontSize: 14 }}>
                        已上传
                      </span>
                    )}
                  </div>
                </div>
                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: "block", marginBottom: 8, fontWeight: 900, fontSize: 14 }}>
                    媒体URL（或手动输入）
                  </label>
                  <input
                    type="text"
                    value={newContent.mediaUrl}
                    onChange={(e) => setNewContent({ ...newContent, mediaUrl: e.target.value })}
                    style={{
                      width: "100%",
                      padding: 12,
                      borderRadius: 8,
                      border: "1px solid #e2e8f0",
                      fontSize: 14,
                    }}
                    placeholder="媒体文件的URL地址"
                  />
                </div>
                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: "block", marginBottom: 8, fontWeight: 900, fontSize: 14 }}>
                    媒体类型
                  </label>
                  <input
                    type="text"
                    value={newContent.mediaType}
                    onChange={(e) => setNewContent({ ...newContent, mediaType: e.target.value })}
                    style={{
                      width: "100%",
                      padding: 12,
                      borderRadius: 8,
                      border: "1px solid #e2e8f0",
                      fontSize: 14,
                    }}
                    placeholder="例如: image/png, video/mp4, application/pdf"
                  />
                </div>
              </>
            )}

            <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
              <button
                onClick={() => setShowContentModal(false)}
                style={{
                  padding: "10px 20px",
                  background: "white",
                  color: "#64748b",
                  border: "1px solid #e2e8f0",
                  borderRadius: 10,
                  fontWeight: 900,
                  cursor: "pointer",
                  fontSize: 14,
                }}
              >
                取消
              </button>
              <button
                onClick={handleCreateContent}
                disabled={!newContent.title || !newContent.content}
                style={{
                  padding: "10px 20px",
                  background: "#12372A",
                  color: "white",
                  border: "none",
                  borderRadius: 10,
                  fontWeight: 900,
                  cursor: newContent.title && newContent.content ? "pointer" : "not-allowed",
                  fontSize: 14,
                  opacity: newContent.title && newContent.content ? 1 : 0.5,
                }}
              >
                {editingContent ? "保存" : "创建"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Question Modal */}
      {showQuestionModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
          onClick={() => setShowQuestionModal(false)}
        >
          <div
            style={{
              background: "white",
              borderRadius: 16,
              padding: 32,
              width: "90%",
              maxWidth: 700,
              maxHeight: "90vh",
              overflow: "auto",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ fontSize: 24, fontWeight: 950, color: "#12372A", marginBottom: 24 }}>
              {editingQuestion ? "编辑题目" : "添加题目"}
            </h2>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: "block", marginBottom: 8, fontWeight: 900, fontSize: 14 }}>
                题型
              </label>
              <select
                value={newQuestion.type}
                onChange={(e) => setNewQuestion({ ...newQuestion, type: e.target.value })}
                style={{
                  width: "100%",
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid #e2e8f0",
                  fontSize: 14,
                }}
              >
                <option value="choice">选择题</option>
                <option value="fill_blank">填空题</option>
                <option value="short_answer">简答题</option>
                <option value="calculation">计算题</option>
              </select>
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: "block", marginBottom: 8, fontWeight: 900, fontSize: 14 }}>
                题目
              </label>
              <textarea
                value={newQuestion.question}
                onChange={(e) => setNewQuestion({ ...newQuestion, question: e.target.value })}
                rows={4}
                style={{
                  width: "100%",
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid #e2e8f0",
                  fontSize: 14,
                  fontFamily: "inherit",
                  resize: "vertical",
                }}
                placeholder="输入题目内容"
              />
            </div>

            {newQuestion.type === "choice" && (
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: "block", marginBottom: 8, fontWeight: 900, fontSize: 14 }}>
                  选项
                </label>
                {newQuestion.options.map((option, idx) => (
                  <div key={idx} style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                    <input
                      type="text"
                      value={option}
                      onChange={(e) => updateQuestionOption(idx, e.target.value)}
                      style={{
                        flex: 1,
                        padding: 12,
                        borderRadius: 8,
                        border: "1px solid #e2e8f0",
                        fontSize: 14,
                      }}
                      placeholder={`选项 ${String.fromCharCode(65 + idx)}`}
                    />
                    {newQuestion.options.length > 2 && (
                      <button
                        onClick={() => removeQuestionOption(idx)}
                        style={{
                          padding: "8px 12px",
                          background: "white",
                          color: "#ef4444",
                          border: "1px solid #fecaca",
                          borderRadius: 8,
                          cursor: "pointer",
                        }}
                      >
                        删除
                      </button>
                    )}
                  </div>
                ))}
                <button
                  onClick={addQuestionOption}
                  style={{
                    padding: "8px 16px",
                    background: "#f1f5f9",
                    color: "#12372A",
                    border: "none",
                    borderRadius: 8,
                    fontWeight: 900,
                    cursor: "pointer",
                    fontSize: 12,
                  }}
                >
                  + 添加选项
                </button>
              </div>
            )}

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: "block", marginBottom: 8, fontWeight: 900, fontSize: 14 }}>
                正确答案
              </label>
              <input
                type="text"
                value={newQuestion.correctAnswer}
                onChange={(e) => setNewQuestion({ ...newQuestion, correctAnswer: e.target.value })}
                style={{
                  width: "100%",
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid #e2e8f0",
                  fontSize: 14,
                }}
                placeholder={newQuestion.type === "choice" ? "例如: A 或 B" : "正确答案"}
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: "block", marginBottom: 8, fontWeight: 900, fontSize: 14 }}>
                解析
              </label>
              <textarea
                value={newQuestion.explanation}
                onChange={(e) => setNewQuestion({ ...newQuestion, explanation: e.target.value })}
                rows={3}
                style={{
                  width: "100%",
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid #e2e8f0",
                  fontSize: 14,
                  fontFamily: "inherit",
                  resize: "vertical",
                }}
                placeholder="题目解析（可选）"
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: "block", marginBottom: 8, fontWeight: 900, fontSize: 14 }}>
                难度
              </label>
              <select
                value={newQuestion.difficulty}
                onChange={(e) => setNewQuestion({ ...newQuestion, difficulty: parseInt(e.target.value) })}
                style={{
                  width: "100%",
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid #e2e8f0",
                  fontSize: 14,
                }}
              >
                <option value="1">简单</option>
                <option value="2">中等</option>
                <option value="3">困难</option>
              </select>
            </div>

            <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
              <button
                onClick={() => setShowQuestionModal(false)}
                style={{
                  padding: "10px 20px",
                  background: "white",
                  color: "#64748b",
                  border: "1px solid #e2e8f0",
                  borderRadius: 10,
                  fontWeight: 900,
                  cursor: "pointer",
                  fontSize: 14,
                }}
              >
                取消
              </button>
              <button
                onClick={handleCreateQuestion}
                disabled={!newQuestion.question || !newQuestion.correctAnswer}
                style={{
                  padding: "10px 20px",
                  background: "#12372A",
                  color: "white",
                  border: "none",
                  borderRadius: 10,
                  fontWeight: 900,
                  cursor: newQuestion.question && newQuestion.correctAnswer ? "pointer" : "not-allowed",
                  fontSize: 14,
                  opacity: newQuestion.question && newQuestion.correctAnswer ? 1 : 0.5,
                }}
              >
                {editingQuestion ? "保存" : "创建"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Question Set Modal */}
      {showSetModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
          onClick={() => setShowSetModal(false)}
        >
          <div
            style={{
              background: "white",
              borderRadius: 16,
              padding: 32,
              width: "90%",
              maxWidth: 500,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ fontSize: 24, fontWeight: 950, color: "#12372A", marginBottom: 24 }}>
              创建题集
            </h2>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: "block", marginBottom: 8, fontWeight: 900, fontSize: 14 }}>
                题集名称
              </label>
              <input
                type="text"
                value={newSet.name}
                onChange={(e) => setNewSet({ ...newSet, name: e.target.value })}
                style={{
                  width: "100%",
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid #e2e8f0",
                  fontSize: 14,
                }}
                placeholder="例如: 第一章测验"
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: "block", marginBottom: 8, fontWeight: 900, fontSize: 14 }}>
                描述
              </label>
              <textarea
                value={newSet.description}
                onChange={(e) => setNewSet({ ...newSet, description: e.target.value })}
                rows={3}
                style={{
                  width: "100%",
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid #e2e8f0",
                  fontSize: 14,
                  fontFamily: "inherit",
                  resize: "vertical",
                }}
                placeholder="题集描述（可选）"
              />
            </div>

            <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
              <button
                onClick={() => setShowSetModal(false)}
                style={{
                  padding: "10px 20px",
                  background: "white",
                  color: "#64748b",
                  border: "1px solid #e2e8f0",
                  borderRadius: 10,
                  fontWeight: 900,
                  cursor: "pointer",
                  fontSize: 14,
                }}
              >
                取消
              </button>
              <button
                onClick={handleCreateSet}
                disabled={!newSet.name}
                style={{
                  padding: "10px 20px",
                  background: "#12372A",
                  color: "white",
                  border: "none",
                  borderRadius: 10,
                  fontWeight: 900,
                  cursor: newSet.name ? "pointer" : "not-allowed",
                  fontSize: 14,
                  opacity: newSet.name ? 1 : 0.5,
                }}
              >
                创建
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Widget Modal */}
      {showWidgetModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
          onClick={() => setShowWidgetModal(false)}
        >
          <div
            style={{
              background: "white",
              borderRadius: 16,
              padding: 32,
              width: "90%",
              maxWidth: 600,
              maxHeight: "80vh",
              overflow: "auto",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ marginTop: 0, marginBottom: 24, color: "#12372A" }}>
              {widgetType === "question" && "插入题目"}
              {widgetType === "function" && "插入函数图像"}
              {widgetType === "poll" && "插入投票"}
              {widgetType === "dragdrop" && "插入拖拽分类"}
              {widgetType === "timeline" && "插入时间轴"}
            </h2>

            {widgetType === "question" ? (
              <div>
                <p style={{ marginBottom: 16, color: "#64748b" }}>
                  选择一个题目插入到内容中：
                </p>
                {questions.length === 0 ? (
                  <div style={{
                    padding: 20,
                    background: "#f8fafc",
                    borderRadius: 8,
                    textAlign: "center",
                    color: "#64748b",
                  }}>
                    暂无可用题目，请先创建题目
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {questions.map((q: any) => (
                      <button
                        key={q.id}
                        onClick={() => insertWidget(q.id)}
                        style={{
                          padding: 16,
                          background: "white",
                          border: "2px solid #ADBC9F",
                          borderRadius: 8,
                          textAlign: "left",
                          cursor: "pointer",
                          transition: "all 0.2s",
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = "#fbfbea";
                          e.currentTarget.style.borderColor = "#436850";
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = "white";
                          e.currentTarget.style.borderColor = "#ADBC9F";
                        }}
                      >
                        <div style={{ fontWeight: 700, marginBottom: 4, color: "#12372A" }}>
                          {q.question}
                        </div>
                        <div style={{ fontSize: 12, color: "#64748b" }}>
                          {q.type} · 难度 {"⭐".repeat(q.difficulty || 2)}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : widgetType === "function" ? (
              <div style={{ maxHeight: "80vh", overflowY: "auto" }}>
                <p style={{ marginBottom: 16, color: "#64748b", fontSize: 13 }}>
                  配置函数图像。支持多表达式、参数滑块、批量导入，学生端可继续改公式和参数。
                </p>

                {/* 标题 */}
                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: "block", marginBottom: 8, fontWeight: 700, fontSize: 14 }}>标题</label>
                  <input
                    type="text"
                    placeholder="例如: 三角函数探索"
                    value={widgetConfig.function.title}
                    onChange={(e) => setWidgetConfig({
                      ...widgetConfig,
                      function: { ...widgetConfig.function, title: e.target.value }
                    })}
                    style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 14 }}
                  />
                </div>

                <div style={{ marginBottom: 16, padding: 12, background: "#f8fafc", borderRadius: 8, border: "1px solid #e2e8f0" }}>
                  <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8, color: "#12372A" }}>快速模板</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {FUNCTION_TEMPLATES.map((template) => (
                      <button
                        key={template.label}
                        onClick={() => applyFunctionTemplate(template.formula)}
                        style={{
                          padding: "6px 10px",
                          background: "white",
                          border: "1px solid #ADBC9F",
                          borderRadius: 6,
                          fontSize: 12,
                          fontWeight: 700,
                          color: "#12372A",
                          cursor: "pointer",
                        }}
                      >
                        {template.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: "block", marginBottom: 8, fontWeight: 700, fontSize: 14 }}>
                    批量导入表达式
                  </label>
                  <textarea
                    value={functionImportText}
                    onChange={(e) => setFunctionImportText(e.target.value)}
                    placeholder={"每行一条表达式，例如：\n函数1|y = a*sin(x)\n函数2|y = x^2 + b\n# 以 # 开头的行会被忽略"}
                    rows={4}
                    style={{
                      width: "100%",
                      padding: 10,
                      borderRadius: 8,
                      border: "1px solid #e2e8f0",
                      fontSize: 13,
                      fontFamily: "monospace",
                      resize: "vertical",
                    }}
                  />
                  <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
                    <button
                      onClick={importFunctionExpressions}
                      style={{
                        padding: "6px 12px",
                        background: "#12372A",
                        color: "white",
                        border: "none",
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 900,
                        cursor: "pointer",
                      }}
                    >
                      导入到表达式列表
                    </button>
                  </div>
                </div>

                {/* 函数表达式列表 */}
                <div style={{ marginBottom: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <label style={{ fontWeight: 700, fontSize: 14 }}>函数表达式</label>
                    <button
                      onClick={() => {
                        setWidgetConfig({
                          ...widgetConfig,
                          function: {
                            ...widgetConfig.function,
                            expressions: [...widgetConfig.function.expressions, {
                              formula: "y = x^2",
                              color: FUNCTION_COLORS[widgetConfig.function.expressions.length % FUNCTION_COLORS.length],
                              label: `函数${widgetConfig.function.expressions.length + 1}`
                            }]
                          }
                        });
                      }}
                      style={{ padding: "6px 12px", background: "#ADBC9F", color: "#12372A", border: "none", borderRadius: 6, fontSize: 12, fontWeight: 900, cursor: "pointer" }}
                    >
                      + 添加函数
                    </button>
                  </div>

                  {widgetConfig.function.expressions.map((expr: any, idx: number) => (
                    <div key={idx} style={{ padding: 12, background: "#f8fafc", borderRadius: 8, marginBottom: 12, border: "1px solid #e2e8f0" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                        <div style={{ fontWeight: 700, fontSize: 13, color: expr.color }}>● 函数 {idx + 1}</div>
                        {widgetConfig.function.expressions.length > 1 && (
                          <button
                            onClick={() => {
                              const newExprs = widgetConfig.function.expressions.filter((_: any, i: number) => i !== idx);
                              setWidgetConfig({
                                ...widgetConfig,
                                function: { ...widgetConfig.function, expressions: newExprs }
                              });
                            }}
                            style={{ padding: "4px 8px", background: "#ef4444", color: "white", border: "none", borderRadius: 4, fontSize: 11, cursor: "pointer" }}
                          >
                            删除
                          </button>
                        )}
                      </div>

                      <div style={{ marginBottom: 8 }}>
                        <label style={{ display: "block", fontSize: 12, marginBottom: 4 }}>公式 (支持: sin, cos, tan, sqrt, log, ^, π, e, 不等式 {">"} {"<"}, 分段函数 {"{}"})</label>
                        <input
                          type="text"
                          placeholder="例如: y = a*sin(x), y > x^2, y = {x<0: -x, x>=0: x^2}"
                          value={expr.formula}
                          onChange={(e) => {
                            const newExprs = [...widgetConfig.function.expressions];
                            newExprs[idx].formula = e.target.value;
                            setWidgetConfig({
                              ...widgetConfig,
                              function: { ...widgetConfig.function, expressions: newExprs }
                            });
                          }}
                          style={{ width: "100%", padding: 8, borderRadius: 6, border: "1px solid #e2e8f0", fontSize: 13, fontFamily: "monospace" }}
                        />
                      </div>

                      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 8 }}>
                        <div>
                          <label style={{ display: "block", fontSize: 12, marginBottom: 4 }}>标签</label>
                          <input
                            type="text"
                            value={expr.label}
                            onChange={(e) => {
                              const newExprs = [...widgetConfig.function.expressions];
                              newExprs[idx].label = e.target.value;
                              setWidgetConfig({
                                ...widgetConfig,
                                function: { ...widgetConfig.function, expressions: newExprs }
                              });
                            }}
                            style={{ width: "100%", padding: 8, borderRadius: 6, border: "1px solid #e2e8f0", fontSize: 13 }}
                          />
                        </div>
                        <div>
                          <label style={{ display: "block", fontSize: 12, marginBottom: 4 }}>颜色</label>
                          <input
                            type="color"
                            value={expr.color || FUNCTION_COLORS[idx % FUNCTION_COLORS.length]}
                            onChange={(e) => {
                              const newExprs = [...widgetConfig.function.expressions];
                              newExprs[idx].color = e.target.value;
                              setWidgetConfig({
                                ...widgetConfig,
                                function: { ...widgetConfig.function, expressions: newExprs }
                              });
                            }}
                            style={{ width: "100%", height: 36, borderRadius: 6, border: "1px solid #e2e8f0", cursor: "pointer" }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* 参数滑块 */}
                <div style={{ marginBottom: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <label style={{ fontWeight: 700, fontSize: 14 }}>参数滑块</label>
                    <button
                      onClick={() => {
                        const newParam = {
                          name: String.fromCharCode(97 + widgetConfig.function.parameters.length),
                          label: `参数 ${String.fromCharCode(97 + widgetConfig.function.parameters.length)}`,
                          min: -10, max: 10, step: 0.1, default: 1
                        };
                        setWidgetConfig({
                          ...widgetConfig,
                          function: { ...widgetConfig.function, parameters: [...widgetConfig.function.parameters, newParam] }
                        });
                      }}
                      style={{ padding: "6px 12px", background: "#ADBC9F", color: "#12372A", border: "none", borderRadius: 6, fontSize: 12, fontWeight: 900, cursor: "pointer" }}
                    >
                      + 添加参数
                    </button>
                  </div>

                  {widgetConfig.function.parameters.map((param: any, idx: number) => (
                    <div key={idx} style={{ padding: 12, background: "#fbfbea", borderRadius: 8, marginBottom: 12, border: "1px solid #ADBC9F" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                        <div style={{ fontWeight: 700, fontSize: 13 }}>参数 {idx + 1}</div>
                        {widgetConfig.function.parameters.length > 1 && (
                          <button
                            onClick={() => {
                              const newParams = widgetConfig.function.parameters.filter((_: any, i: number) => i !== idx);
                              setWidgetConfig({
                                ...widgetConfig,
                                function: { ...widgetConfig.function, parameters: newParams }
                              });
                            }}
                            style={{ padding: "4px 8px", background: "#ef4444", color: "white", border: "none", borderRadius: 4, fontSize: 11, cursor: "pointer" }}
                          >
                            删除
                          </button>
                        )}
                      </div>

                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 8 }}>
                        <div>
                          <label style={{ display: "block", fontSize: 12, marginBottom: 4 }}>变量名</label>
                          <input
                            type="text"
                            value={param.name}
                            onChange={(e) => {
                              const newParams = [...widgetConfig.function.parameters];
                              newParams[idx].name = e.target.value;
                              setWidgetConfig({
                                ...widgetConfig,
                                function: { ...widgetConfig.function, parameters: newParams }
                              });
                            }}
                            style={{ width: "100%", padding: 8, borderRadius: 6, border: "1px solid #e2e8f0", fontSize: 13, fontFamily: "monospace" }}
                          />
                        </div>
                        <div>
                          <label style={{ display: "block", fontSize: 12, marginBottom: 4 }}>显示名称</label>
                          <input
                            type="text"
                            value={param.label}
                            onChange={(e) => {
                              const newParams = [...widgetConfig.function.parameters];
                              newParams[idx].label = e.target.value;
                              setWidgetConfig({
                                ...widgetConfig,
                                function: { ...widgetConfig.function, parameters: newParams }
                              });
                            }}
                            style={{ width: "100%", padding: 8, borderRadius: 6, border: "1px solid #e2e8f0", fontSize: 13 }}
                          />
                        </div>
                      </div>

                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 8 }}>
                        <div>
                          <label style={{ display: "block", fontSize: 12, marginBottom: 4 }}>最小值</label>
                          <input type="number" value={param.min} onChange={(e) => {
                            const newParams = [...widgetConfig.function.parameters];
                            newParams[idx].min = parseFloat(e.target.value);
                            setWidgetConfig({ ...widgetConfig, function: { ...widgetConfig.function, parameters: newParams } });
                          }} style={{ width: "100%", padding: 8, borderRadius: 6, border: "1px solid #e2e8f0", fontSize: 13 }} />
                        </div>
                        <div>
                          <label style={{ display: "block", fontSize: 12, marginBottom: 4 }}>最大值</label>
                          <input type="number" value={param.max} onChange={(e) => {
                            const newParams = [...widgetConfig.function.parameters];
                            newParams[idx].max = parseFloat(e.target.value);
                            setWidgetConfig({ ...widgetConfig, function: { ...widgetConfig.function, parameters: newParams } });
                          }} style={{ width: "100%", padding: 8, borderRadius: 6, border: "1px solid #e2e8f0", fontSize: 13 }} />
                        </div>
                        <div>
                          <label style={{ display: "block", fontSize: 12, marginBottom: 4 }}>步长</label>
                          <input type="number" step="0.01" value={param.step} onChange={(e) => {
                            const newParams = [...widgetConfig.function.parameters];
                            newParams[idx].step = parseFloat(e.target.value);
                            setWidgetConfig({ ...widgetConfig, function: { ...widgetConfig.function, parameters: newParams } });
                          }} style={{ width: "100%", padding: 8, borderRadius: 6, border: "1px solid #e2e8f0", fontSize: 13 }} />
                        </div>
                        <div>
                          <label style={{ display: "block", fontSize: 12, marginBottom: 4 }}>默认值</label>
                          <input type="number" value={param.default} onChange={(e) => {
                            const newParams = [...widgetConfig.function.parameters];
                            newParams[idx].default = parseFloat(e.target.value);
                            setWidgetConfig({ ...widgetConfig, function: { ...widgetConfig.function, parameters: newParams } });
                          }} style={{ width: "100%", padding: 8, borderRadius: 6, border: "1px solid #e2e8f0", fontSize: 13 }} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{ marginBottom: 16, padding: 12, background: "#f0f9ff", borderRadius: 8, border: "1px solid #3b82f6" }}>
                  <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 8, color: "#1e40af" }}>显示设置</div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                    <label style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={widgetConfig.function.showGrid !== false}
                        onChange={(e) => setWidgetConfig({
                          ...widgetConfig,
                          function: { ...widgetConfig.function, showGrid: e.target.checked }
                        })}
                        style={{ marginRight: 8 }}
                      />
                      <span style={{ fontSize: 13 }}>显示网格</span>
                    </label>
                    <label style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={!!widgetConfig.function.showZeros}
                        onChange={(e) => setWidgetConfig({
                          ...widgetConfig,
                          function: { ...widgetConfig.function, showZeros: e.target.checked }
                        })}
                        style={{ marginRight: 8 }}
                      />
                      <span style={{ fontSize: 13 }}>显示零点</span>
                    </label>
                    <label style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={!!widgetConfig.function.showExtrema}
                        onChange={(e) => setWidgetConfig({
                          ...widgetConfig,
                          function: { ...widgetConfig.function, showExtrema: e.target.checked }
                        })}
                        style={{ marginRight: 8 }}
                      />
                      <span style={{ fontSize: 13 }}>显示极值</span>
                    </label>
                    <label style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={!!widgetConfig.function.showIntersections}
                        onChange={(e) => setWidgetConfig({
                          ...widgetConfig,
                          function: { ...widgetConfig.function, showIntersections: e.target.checked }
                        })}
                        style={{ marginRight: 8 }}
                      />
                      <span style={{ fontSize: 13 }}>显示交点</span>
                    </label>
                    <label style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={!!widgetConfig.function.showDerivative}
                        onChange={(e) => setWidgetConfig({
                          ...widgetConfig,
                          function: { ...widgetConfig.function, showDerivative: e.target.checked }
                        })}
                        style={{ marginRight: 8 }}
                      />
                      <span style={{ fontSize: 13 }}>显示导数</span>
                    </label>
                    <label style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={!!widgetConfig.function.showIntegral}
                        onChange={(e) => setWidgetConfig({
                          ...widgetConfig,
                          function: { ...widgetConfig.function, showIntegral: e.target.checked }
                        })}
                        style={{ marginRight: 8 }}
                      />
                      <span style={{ fontSize: 13 }}>显示积分</span>
                    </label>
                  </div>
                  {widgetConfig.function.showIntegral && (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 10 }}>
                      <input
                        type="number"
                        value={widgetConfig.function.integralRange?.[0] ?? 0}
                        onChange={(e) => setWidgetConfig({
                          ...widgetConfig,
                          function: {
                            ...widgetConfig.function,
                            integralRange: [parseFloat(e.target.value) || 0, widgetConfig.function.integralRange?.[1] ?? 2]
                          }
                        })}
                        style={{ padding: 8, borderRadius: 6, border: "1px solid #cbd5e1", fontSize: 13 }}
                        placeholder="积分下限"
                      />
                      <input
                        type="number"
                        value={widgetConfig.function.integralRange?.[1] ?? 2}
                        onChange={(e) => setWidgetConfig({
                          ...widgetConfig,
                          function: {
                            ...widgetConfig.function,
                            integralRange: [widgetConfig.function.integralRange?.[0] ?? 0, parseFloat(e.target.value) || 0]
                          }
                        })}
                        style={{ padding: 8, borderRadius: 6, border: "1px solid #cbd5e1", fontSize: 13 }}
                        placeholder="积分上限"
                      />
                    </div>
                  )}
                  <div style={{ marginTop: 8, fontSize: 12, color: "#1e3a8a" }}>
                    提示：学生端可以继续编辑公式、拖动参数和缩放视图。零点/极值/交点为数值近似。
                  </div>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: "block", marginBottom: 8, fontWeight: 700, fontSize: 14 }}>坐标范围</label>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 8 }}>
                    <input
                      type="number"
                      value={widgetConfig.function.xRange[0]}
                      onChange={(e) => setWidgetConfig({
                        ...widgetConfig,
                        function: {
                          ...widgetConfig.function,
                          xRange: [parseFloat(e.target.value) || 0, widgetConfig.function.xRange[1]]
                        }
                      })}
                      style={{ padding: 10, borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 14 }}
                      placeholder="X 最小值"
                    />
                    <input
                      type="number"
                      value={widgetConfig.function.xRange[1]}
                      onChange={(e) => setWidgetConfig({
                        ...widgetConfig,
                        function: {
                          ...widgetConfig.function,
                          xRange: [widgetConfig.function.xRange[0], parseFloat(e.target.value) || 0]
                        }
                      })}
                      style={{ padding: 10, borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 14 }}
                      placeholder="X 最大值"
                    />
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <input
                      type="number"
                      value={widgetConfig.function.yRange?.[0] ?? ""}
                      onChange={(e) => {
                        const next = parseFloat(e.target.value);
                        setWidgetConfig({
                          ...widgetConfig,
                          function: {
                            ...widgetConfig.function,
                            yRange: [Number.isFinite(next) ? next : -10, widgetConfig.function.yRange?.[1] ?? 10]
                          }
                        });
                      }}
                      style={{ padding: 10, borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 14 }}
                      placeholder="Y 最小值"
                    />
                    <input
                      type="number"
                      value={widgetConfig.function.yRange?.[1] ?? ""}
                      onChange={(e) => {
                        const next = parseFloat(e.target.value);
                        setWidgetConfig({
                          ...widgetConfig,
                          function: {
                            ...widgetConfig.function,
                            yRange: [widgetConfig.function.yRange?.[0] ?? -10, Number.isFinite(next) ? next : 10]
                          }
                        });
                      }}
                      style={{ padding: 10, borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 14 }}
                      placeholder="Y 最大值"
                    />
                  </div>
                </div>

                {/* 预览 */}
                <div style={{ padding: 16, background: "#f8fafc", borderRadius: 8, marginBottom: 16, border: "2px dashed #ADBC9F" }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", marginBottom: 12 }}>实时预览</div>
                  <FunctionWidget config={widgetConfig.function} preview={true} />
                </div>

                <button
                  onClick={() => insertWidget()}
                  style={{ width: "100%", padding: 12, background: "#436850", color: "white", border: "none", borderRadius: 8, fontWeight: 900, cursor: "pointer", fontSize: 14 }}
                >
                  插入函数图像到内容
                </button>
              </div>
            ) : widgetType === "poll" ? (
              <div style={{ maxHeight: "70vh", overflowY: "auto" }}>
                <p style={{ marginBottom: 16, color: "#64748b" }}>
                  配置投票/调查：
                </p>

                {/* 问题 */}
                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: "block", marginBottom: 8, fontWeight: 700, fontSize: 14 }}>问题</label>
                  <input
                    type="text"
                    placeholder="例如: 你觉得这个知识点难吗？"
                    value={widgetConfig.poll.question}
                    onChange={(e) => setWidgetConfig({
                      ...widgetConfig,
                      poll: { ...widgetConfig.poll, question: e.target.value }
                    })}
                    style={{
                      width: "100%",
                      padding: 10,
                      borderRadius: 8,
                      border: "1px solid #e2e8f0",
                      fontSize: 14,
                    }}
                  />
                </div>

                {/* 选项列表 */}
                <div style={{ marginBottom: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <label style={{ fontWeight: 700, fontSize: 14 }}>选项列表</label>
                    <button
                      onClick={() => {
                        setWidgetConfig({
                          ...widgetConfig,
                          poll: {
                            ...widgetConfig.poll,
                            options: [...widgetConfig.poll.options, `选项${widgetConfig.poll.options.length + 1}`]
                          }
                        });
                      }}
                      style={{
                        padding: "6px 12px",
                        background: "#ADBC9F",
                        color: "#12372A",
                        border: "none",
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 900,
                        cursor: "pointer",
                      }}
                    >
                      + 添加选项
                    </button>
                  </div>

                  {widgetConfig.poll.options.map((option: string, idx: number) => (
                    <div key={idx} style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                      <input
                        type="text"
                        value={option}
                        onChange={(e) => {
                          const newOptions = [...widgetConfig.poll.options];
                          newOptions[idx] = e.target.value;
                          setWidgetConfig({
                            ...widgetConfig,
                            poll: { ...widgetConfig.poll, options: newOptions }
                          });
                        }}
                        style={{
                          flex: 1,
                          padding: 10,
                          borderRadius: 8,
                          border: "1px solid #e2e8f0",
                          fontSize: 14,
                        }}
                        placeholder={`选项 ${idx + 1}`}
                      />
                      {widgetConfig.poll.options.length > 2 && (
                        <button
                          onClick={() => {
                            const newOptions = widgetConfig.poll.options.filter((_: string, i: number) => i !== idx);
                            setWidgetConfig({
                              ...widgetConfig,
                              poll: { ...widgetConfig.poll, options: newOptions }
                            });
                          }}
                          style={{
                            padding: "8px 12px",
                            background: "#ef4444",
                            color: "white",
                            border: "none",
                            borderRadius: 6,
                            fontSize: 12,
                            cursor: "pointer",
                          }}
                        >
                          删除
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* 设置选项 */}
                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: "flex", alignItems: "center", marginBottom: 8, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={widgetConfig.poll.showResults}
                      onChange={(e) => setWidgetConfig({
                        ...widgetConfig,
                        poll: { ...widgetConfig.poll, showResults: e.target.checked }
                      })}
                      style={{ marginRight: 8 }}
                    />
                    <span style={{ fontSize: 14 }}>显示投票结果</span>
                  </label>
                  <label style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={widgetConfig.poll.anonymous}
                      onChange={(e) => setWidgetConfig({
                        ...widgetConfig,
                        poll: { ...widgetConfig.poll, anonymous: e.target.checked }
                      })}
                      style={{ marginRight: 8 }}
                    />
                    <span style={{ fontSize: 14 }}>匿名投票</span>
                  </label>
                </div>

                {/* 预览 */}
                <div style={{
                  padding: 16,
                  background: "#f8fafc",
                  borderRadius: 8,
                  marginBottom: 16,
                  border: "2px dashed #ADBC9F",
                }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", marginBottom: 12 }}>实时预览</div>
                  <PollWidget config={widgetConfig.poll} preview={true} />
                </div>

                <button
                  onClick={() => insertWidget()}
                  style={{
                    width: "100%",
                    padding: 12,
                    background: "#436850",
                    color: "white",
                    border: "none",
                    borderRadius: 8,
                    fontWeight: 900,
                    cursor: "pointer",
                    fontSize: 14,
                  }}
                >
                  插入投票到内容
                </button>
              </div>
            ) : widgetType === "dragdrop" ? (
              <div style={{ maxHeight: "70vh", overflowY: "auto" }}>
                <p style={{ marginBottom: 16, color: "#64748b" }}>
                  配置拖拽分类练习：
                </p>

                {/* 分类目标 */}
                <div style={{ marginBottom: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <label style={{ fontWeight: 700, fontSize: 14 }}>分类目标</label>
                    <button
                      onClick={() => {
                        const newId = `target${widgetConfig.dragdrop.targets.length + 1}`;
                        setWidgetConfig({
                          ...widgetConfig,
                          dragdrop: {
                            ...widgetConfig.dragdrop,
                            targets: [...widgetConfig.dragdrop.targets, { id: newId, label: `分类${widgetConfig.dragdrop.targets.length + 1}` }]
                          }
                        });
                      }}
                      style={{
                        padding: "6px 12px",
                        background: "#ADBC9F",
                        color: "#12372A",
                        border: "none",
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 900,
                        cursor: "pointer",
                      }}
                    >
                      + 添加分类
                    </button>
                  </div>

                  {widgetConfig.dragdrop.targets.map((target: any, idx: number) => (
                    <div key={idx} style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                      <input
                        type="text"
                        value={target.label}
                        onChange={(e) => {
                          const newTargets = [...widgetConfig.dragdrop.targets];
                          newTargets[idx].label = e.target.value;
                          setWidgetConfig({
                            ...widgetConfig,
                            dragdrop: { ...widgetConfig.dragdrop, targets: newTargets }
                          });
                        }}
                        style={{
                          flex: 1,
                          padding: 10,
                          borderRadius: 8,
                          border: "1px solid #e2e8f0",
                          fontSize: 14,
                        }}
                        placeholder={`分类 ${idx + 1}`}
                      />
                      {widgetConfig.dragdrop.targets.length > 1 && (
                        <button
                          onClick={() => {
                            const targetId = widgetConfig.dragdrop.targets[idx].id;
                            const newTargets = widgetConfig.dragdrop.targets.filter((_: any, i: number) => i !== idx);
                            // 删除该分类的所有映射
                            const newMapping = { ...widgetConfig.dragdrop.correctMapping };
                            Object.keys(newMapping).forEach(key => {
                              if (newMapping[key] === targetId) delete newMapping[key];
                            });
                            setWidgetConfig({
                              ...widgetConfig,
                              dragdrop: {
                                ...widgetConfig.dragdrop,
                                targets: newTargets,
                                correctMapping: newMapping
                              }
                            });
                          }}
                          style={{
                            padding: "8px 12px",
                            background: "#ef4444",
                            color: "white",
                            border: "none",
                            borderRadius: 6,
                            fontSize: 12,
                            cursor: "pointer",
                          }}
                        >
                          删除
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* 待分类项目 */}
                <div style={{ marginBottom: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <label style={{ fontWeight: 700, fontSize: 14 }}>待分类项目</label>
                    <button
                      onClick={() => {
                        const newId = `${Date.now()}`;
                        setWidgetConfig({
                          ...widgetConfig,
                          dragdrop: {
                            ...widgetConfig.dragdrop,
                            items: [...widgetConfig.dragdrop.items, { id: newId, text: `项目${widgetConfig.dragdrop.items.length + 1}`, category: "" }]
                          }
                        });
                      }}
                      style={{
                        padding: "6px 12px",
                        background: "#ADBC9F",
                        color: "#12372A",
                        border: "none",
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 900,
                        cursor: "pointer",
                      }}
                    >
                      + 添加项目
                    </button>
                  </div>

                  {widgetConfig.dragdrop.items.map((item: any, idx: number) => (
                    <div key={idx} style={{
                      padding: 12,
                      background: "#f8fafc",
                      borderRadius: 8,
                      marginBottom: 8,
                      border: "1px solid #e2e8f0",
                    }}>
                      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                        <input
                          type="text"
                          value={item.text}
                          onChange={(e) => {
                            const newItems = [...widgetConfig.dragdrop.items];
                            newItems[idx].text = e.target.value;
                            setWidgetConfig({
                              ...widgetConfig,
                              dragdrop: { ...widgetConfig.dragdrop, items: newItems }
                            });
                          }}
                          style={{
                            flex: 1,
                            padding: 10,
                            borderRadius: 8,
                            border: "1px solid #e2e8f0",
                            fontSize: 14,
                          }}
                          placeholder="项目文本"
                        />
                        <button
                          onClick={() => {
                            const itemId = widgetConfig.dragdrop.items[idx].id;
                            const newItems = widgetConfig.dragdrop.items.filter((_: any, i: number) => i !== idx);
                            const newMapping = { ...widgetConfig.dragdrop.correctMapping };
                            delete newMapping[itemId];
                            setWidgetConfig({
                              ...widgetConfig,
                              dragdrop: {
                                ...widgetConfig.dragdrop,
                                items: newItems,
                                correctMapping: newMapping
                              }
                            });
                          }}
                          style={{
                            padding: "8px 12px",
                            background: "#ef4444",
                            color: "white",
                            border: "none",
                            borderRadius: 6,
                            fontSize: 12,
                            cursor: "pointer",
                          }}
                        >
                          删除
                        </button>
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: 12, marginBottom: 4, color: "#64748b" }}>
                          正确分类
                        </label>
                        <select
                          value={widgetConfig.dragdrop.correctMapping[item.id] || ""}
                          onChange={(e) => {
                            setWidgetConfig({
                              ...widgetConfig,
                              dragdrop: {
                                ...widgetConfig.dragdrop,
                                correctMapping: {
                                  ...widgetConfig.dragdrop.correctMapping,
                                  [item.id]: e.target.value
                                }
                              }
                            });
                          }}
                          style={{
                            width: "100%",
                            padding: 8,
                            borderRadius: 6,
                            border: "1px solid #e2e8f0",
                            fontSize: 13,
                          }}
                        >
                          <option value="">-- 选择分类 --</option>
                          {widgetConfig.dragdrop.targets.map((target: any) => (
                            <option key={target.id} value={target.id}>{target.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>

                {/* 预览 */}
                <div style={{
                  padding: 16,
                  background: "#f8fafc",
                  borderRadius: 8,
                  marginBottom: 16,
                  border: "2px dashed #ADBC9F",
                }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", marginBottom: 12 }}>实时预览</div>
                  <DragDropWidget config={widgetConfig.dragdrop} preview={true} />
                </div>

                <button
                  onClick={() => insertWidget()}
                  style={{
                    width: "100%",
                    padding: 12,
                    background: "#436850",
                    color: "white",
                    border: "none",
                    borderRadius: 8,
                    fontWeight: 900,
                    cursor: "pointer",
                    fontSize: 14,
                  }}
                >
                  插入拖拽分类到内容
                </button>
              </div>
            ) : widgetType === "timeline" ? (
              <div style={{ maxHeight: "70vh", overflowY: "auto" }}>
                <p style={{ marginBottom: 16, color: "#64748b" }}>
                  配置时间轴：
                </p>

                {/* 事件列表 */}
                <div style={{ marginBottom: 16 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <label style={{ fontWeight: 700, fontSize: 14 }}>事件列表</label>
                    <button
                      onClick={() => {
                        setWidgetConfig({
                          ...widgetConfig,
                          timeline: {
                            ...widgetConfig.timeline,
                            events: [...widgetConfig.timeline.events, { date: "2000", title: "新事件", description: "" }]
                          }
                        });
                      }}
                      style={{
                        padding: "6px 12px",
                        background: "#ADBC9F",
                        color: "#12372A",
                        border: "none",
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 900,
                        cursor: "pointer",
                      }}
                    >
                      + 添加事件
                    </button>
                  </div>

                  {widgetConfig.timeline.events.map((event: any, idx: number) => (
                    <div key={idx} style={{
                      padding: 12,
                      background: "#f8fafc",
                      borderRadius: 8,
                      marginBottom: 12,
                      border: "1px solid #e2e8f0",
                    }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                        <div style={{ fontWeight: 700, fontSize: 13 }}>事件 {idx + 1}</div>
                        <button
                          onClick={() => {
                            const newEvents = widgetConfig.timeline.events.filter((_: any, i: number) => i !== idx);
                            setWidgetConfig({
                              ...widgetConfig,
                              timeline: { ...widgetConfig.timeline, events: newEvents }
                            });
                          }}
                          style={{
                            padding: "4px 8px",
                            background: "#ef4444",
                            color: "white",
                            border: "none",
                            borderRadius: 4,
                            fontSize: 11,
                            cursor: "pointer",
                          }}
                        >
                          删除
                        </button>
                      </div>

                      <div style={{ marginBottom: 8 }}>
                        <label style={{ display: "block", fontSize: 12, marginBottom: 4 }}>日期/时间</label>
                        <input
                          type="text"
                          value={event.date}
                          onChange={(e) => {
                            const newEvents = [...widgetConfig.timeline.events];
                            newEvents[idx].date = e.target.value;
                            setWidgetConfig({
                              ...widgetConfig,
                              timeline: { ...widgetConfig.timeline, events: newEvents }
                            });
                          }}
                          style={{
                            width: "100%",
                            padding: 8,
                            borderRadius: 6,
                            border: "1px solid #e2e8f0",
                            fontSize: 13,
                          }}
                          placeholder="例如: 1949年10月1日"
                        />
                      </div>

                      <div style={{ marginBottom: 8 }}>
                        <label style={{ display: "block", fontSize: 12, marginBottom: 4 }}>标题</label>
                        <input
                          type="text"
                          value={event.title}
                          onChange={(e) => {
                            const newEvents = [...widgetConfig.timeline.events];
                            newEvents[idx].title = e.target.value;
                            setWidgetConfig({
                              ...widgetConfig,
                              timeline: { ...widgetConfig.timeline, events: newEvents }
                            });
                          }}
                          style={{
                            width: "100%",
                            padding: 8,
                            borderRadius: 6,
                            border: "1px solid #e2e8f0",
                            fontSize: 13,
                          }}
                          placeholder="事件标题"
                        />
                      </div>

                      <div>
                        <label style={{ display: "block", fontSize: 12, marginBottom: 4 }}>描述</label>
                        <textarea
                          value={event.description}
                          onChange={(e) => {
                            const newEvents = [...widgetConfig.timeline.events];
                            newEvents[idx].description = e.target.value;
                            setWidgetConfig({
                              ...widgetConfig,
                              timeline: { ...widgetConfig.timeline, events: newEvents }
                            });
                          }}
                          style={{
                            width: "100%",
                            padding: 8,
                            borderRadius: 6,
                            border: "1px solid #e2e8f0",
                            fontSize: 13,
                            minHeight: 60,
                            resize: "vertical",
                          }}
                          placeholder="事件详细描述"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* 设置选项 */}
                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={widgetConfig.timeline.interactive}
                      onChange={(e) => setWidgetConfig({
                        ...widgetConfig,
                        timeline: { ...widgetConfig.timeline, interactive: e.target.checked }
                      })}
                      style={{ marginRight: 8 }}
                    />
                    <span style={{ fontSize: 14 }}>点击可展开详情</span>
                  </label>
                </div>

                {/* 预览 */}
                <div style={{
                  padding: 16,
                  background: "#f8fafc",
                  borderRadius: 8,
                  marginBottom: 16,
                  border: "2px dashed #ADBC9F",
                }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", marginBottom: 12 }}>实时预览</div>
                  <TimelineWidget config={widgetConfig.timeline} preview={true} />
                </div>

                <button
                  onClick={() => insertWidget()}
                  style={{
                    width: "100%",
                    padding: 12,
                    background: "#436850",
                    color: "white",
                    border: "none",
                    borderRadius: 8,
                    fontWeight: 900,
                    cursor: "pointer",
                    fontSize: 14,
                  }}
                >
                  插入时间轴到内容
                </button>
              </div>
            ) : null}

            <button
              onClick={() => setShowWidgetModal(false)}
              style={{
                marginTop: 16,
                padding: "10px 20px",
                background: "white",
                color: "#64748b",
                border: "1px solid #e2e8f0",
                borderRadius: 8,
                fontWeight: 900,
                cursor: "pointer",
                width: "100%",
              }}
            >
              取消
            </button>
          </div>
        </div>
      )}

      {/* AI生成题目配置模态框 */}
      {showAIGenerateModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
          onClick={() => setShowAIGenerateModal(false)}
        >
          <div
            style={{
              background: "white",
              borderRadius: 16,
              padding: 32,
              width: "90%",
              maxWidth: 500,
              maxHeight: "80vh",
              overflow: "auto",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ marginTop: 0, marginBottom: 24, color: "#12372A" }}>
              ✨ AI批量生成题目
            </h2>

            {/* 题目配置列表 */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <label style={{ fontWeight: 700, fontSize: 14 }}>
                  题目配置
                </label>
                <button
                  onClick={() => {
                    setAiConfig({
                      ...aiConfig,
                      questions: [...aiConfig.questions, { type: "choice", difficulty: 2, count: 1 }]
                    });
                  }}
                  style={{
                    padding: "6px 12px",
                    background: "rgba(59, 130, 246, 0.15)",
                    color: "#3b82f6",
                    border: "1px solid rgba(59, 130, 246, 0.3)",
                    borderRadius: 6,
                    fontSize: 12,
                    fontWeight: 900,
                    cursor: "pointer",
                  }}
                >
                  + 添加题型
                </button>
              </div>

              {aiConfig.questions.map((qConfig, index) => (
                <div
                  key={index}
                  style={{
                    padding: 16,
                    background: "#f8fafc",
                    borderRadius: 8,
                    marginBottom: 12,
                    border: "1px solid #e2e8f0",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                    <div style={{ fontWeight: 700, fontSize: 13, color: "#12372A" }}>
                      配置 {index + 1}
                    </div>
                    {aiConfig.questions.length > 1 && (
                      <button
                        onClick={() => {
                          setAiConfig({
                            ...aiConfig,
                            questions: aiConfig.questions.filter((_, i) => i !== index)
                          });
                        }}
                        style={{
                          padding: "4px 8px",
                          background: "#ef4444",
                          color: "white",
                          border: "none",
                          borderRadius: 4,
                          fontSize: 11,
                          cursor: "pointer",
                        }}
                      >
                        删除
                      </button>
                    )}
                  </div>

                  {/* 题型 */}
                  <div style={{ marginBottom: 8 }}>
                    <label style={{ display: "block", fontSize: 12, marginBottom: 4, fontWeight: 600 }}>题型</label>
                    <select
                      value={qConfig.type}
                      onChange={(e) => {
                        setAiConfig({
                          ...aiConfig,
                          questions: aiConfig.questions.map((q, i) =>
                            i === index ? { ...q, type: e.target.value } : q
                          )
                        });
                      }}
                      style={{
                        width: "100%",
                        padding: 8,
                        borderRadius: 6,
                        border: "1px solid #e2e8f0",
                        fontSize: 13,
                      }}
                    >
                      <option value="choice">选择题</option>
                      <option value="fill_blank">填空题</option>
                      <option value="short_answer">简答题</option>
                      <option value="calculation">计算题</option>
                    </select>
                  </div>

                  {/* 难度 */}
                  <div style={{ marginBottom: 8 }}>
                    <label style={{ display: "block", fontSize: 12, marginBottom: 4, fontWeight: 600 }}>难度</label>
                    <div style={{ display: "flex", gap: 6 }}>
                      {[1, 2, 3, 4, 5].map((level) => (
                        <button
                          key={level}
                          onClick={() => {
                            setAiConfig({
                              ...aiConfig,
                              questions: aiConfig.questions.map((q, i) =>
                                i === index ? { ...q, difficulty: level } : q
                              )
                            });
                          }}
                          style={{
                            flex: 1,
                            padding: "6px",
                            background: qConfig.difficulty === level ? "rgba(59, 130, 246, 0.15)" : "white",
                            color: qConfig.difficulty === level ? "#3b82f6" : "#64748b",
                            border: `1px solid ${qConfig.difficulty === level ? "rgba(59, 130, 246, 0.3)" : "#e2e8f0"}`,
                            borderRadius: 4,
                            cursor: "pointer",
                            fontSize: 11,
                          }}
                        >
                          {"⭐".repeat(level)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 数量 */}
                  <div>
                    <label style={{ display: "block", fontSize: 12, marginBottom: 4, fontWeight: 600 }}>数量</label>
                    <input
                      type="number"
                      min="0"
                      max="20"
                      value={qConfig.count}
                      onChange={(e) => {
                        setAiConfig({
                          ...aiConfig,
                          questions: aiConfig.questions.map((q, i) =>
                            i === index ? { ...q, count: parseInt(e.target.value) || 0 } : q
                          )
                        });
                      }}
                      style={{
                        width: "100%",
                        padding: 8,
                        borderRadius: 6,
                        border: "1px solid #e2e8f0",
                        fontSize: 13,
                      }}
                    />
                  </div>
                </div>
              ))}

              <div style={{ fontSize: 12, color: "#64748b", marginTop: 8 }}>
                总计: {aiConfig.questions.reduce((sum, q) => sum + q.count, 0)} 道题目
              </div>
            </div>

            {/* 题目风格（可选） */}
            <div style={{ marginBottom: 24 }}>
              <label style={{ display: "block", marginBottom: 8, fontWeight: 700, fontSize: 14 }}>
                题目风格 <span style={{ fontWeight: 400, color: "#64748b" }}>(可选)</span>
              </label>
              <textarea
                value={aiConfig.style}
                onChange={(e) => setAiConfig({ ...aiConfig, style: e.target.value })}
                placeholder="例如：侧重实际应用、偏理论性、贴近生活等..."
                style={{
                  width: "100%",
                  padding: 12,
                  borderRadius: 8,
                  border: "1px solid #e2e8f0",
                  fontSize: 14,
                  minHeight: 60,
                  resize: "vertical",
                  fontFamily: "inherit",
                }}
              />
            </div>

            {/* 按钮组 */}
            <div style={{ display: "flex", gap: 12 }}>
              <button
                onClick={() => setShowAIGenerateModal(false)}
                style={{
                  flex: 1,
                  padding: "12px 20px",
                  background: "white",
                  color: "#64748b",
                  border: "1px solid #e2e8f0",
                  borderRadius: 8,
                  fontWeight: 900,
                  cursor: "pointer",
                }}
              >
                取消
              </button>
              <button
                onClick={handleAIGenerate}
                disabled={aiGenerating}
                style={{
                  flex: 1,
                  padding: "12px 20px",
                  background: aiGenerating ? "#9ca3af" : "rgba(59, 130, 246, 0.15)",
                  color: aiGenerating ? "white" : "#3b82f6",
                  border: aiGenerating ? "none" : "1px solid rgba(59, 130, 246, 0.3)",
                  borderRadius: 8,
                  fontWeight: 900,
                  cursor: aiGenerating ? "not-allowed" : "pointer",
                }}
              >
                {aiGenerating ? "生成中..." : "开始生成"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI生成题目预览模态框 */}
      {showPreviewModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
          onClick={() => setShowPreviewModal(false)}
        >
          <div
            style={{
              background: "white",
              borderRadius: 16,
              padding: 32,
              width: "90%",
              maxWidth: 900,
              maxHeight: "85vh",
              overflow: "auto",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
              <h2 style={{ margin: 0, color: "#12372A" }}>
                AI生成预览 ({generatedQuestions.length} 道题目)
              </h2>
              <button
                onClick={() => {
                  setShowPreviewModal(false);
                  setShowAIGenerateModal(true);
                }}
                style={{
                  padding: "8px 16px",
                  background: "rgba(59, 130, 246, 0.15)",
                  color: "#3b82f6",
                  border: "1px solid rgba(59, 130, 246, 0.3)",
                  borderRadius: 8,
                  fontWeight: 900,
                  cursor: "pointer",
                  fontSize: 13,
                }}
              >
                🔄 重新生成
              </button>
            </div>

            {generatedQuestions.length === 0 ? (
              <div style={{
                padding: 40,
                textAlign: "center",
                color: "#64748b",
                background: "#f8fafc",
                borderRadius: 8,
              }}>
                暂无生成的题目
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {generatedQuestions.map((q, index) => (
                  <div
                    key={index}
                    style={{
                      padding: 20,
                      background: "#f8fafc",
                      borderRadius: 12,
                      border: "2px solid #ADBC9F",
                    }}
                  >
                    {/* 题目标题栏 */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 12, color: "#64748b", marginBottom: 4 }}>
                          第 {index + 1} 题 · 难度 {"⭐".repeat(q.difficulty || 2)}
                        </div>
                        <EditableLaTeXField
                          value={q.question}
                          onChange={(value) => editGeneratedQuestion(index, "question", value)}
                          questionIndex={index}
                          field="question"
                          placeholder="题目内容"
                          multiline={true}
                          fontWeight={600}
                        />
                      </div>
                      <button
                        onClick={() => removeGeneratedQuestion(index)}
                        style={{
                          marginLeft: 12,
                          padding: "6px 12px",
                          background: "#ef4444",
                          color: "white",
                          border: "none",
                          borderRadius: 6,
                          cursor: "pointer",
                          fontSize: 12,
                          fontWeight: 900,
                        }}
                      >
                        删除
                      </button>
                    </div>

                    {/* 选择题选项 */}
                    {q.type === "choice" && q.options && (
                      <div style={{ marginBottom: 12 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8 }}>选项：</div>
                        {q.options.map((option: any, optIdx: number) => {
                          // 处理新格式 {label, text, isCorrect} 或旧格式 "A. 文本"
                          const isObjectFormat = typeof option === 'object' && option !== null && 'label' in option;
                          const displayValue = isObjectFormat
                            ? `${option.label}. ${option.text}`
                            : (typeof option === 'string' ? option : String(option));

                          return (
                            <div key={optIdx} style={{ marginBottom: 6 }}>
                              <input
                                type="text"
                                value={displayValue}
                                onChange={(e) => {
                                  const newOptions = [...q.options];
                                  if (isObjectFormat) {
                                    // 更新对象格式
                                    const match = e.target.value.match(/^([A-Z])[.\s]*(.*)/);
                                    if (match) {
                                      newOptions[optIdx] = {
                                        ...option,
                                        label: match[1],
                                        text: match[2].trim()
                                      };
                                    } else {
                                      newOptions[optIdx] = {
                                        ...option,
                                        text: e.target.value
                                      };
                                    }
                                  } else {
                                    // 更新字符串格式
                                    newOptions[optIdx] = e.target.value;
                                  }
                                  editGeneratedQuestion(index, "options", newOptions);
                                }}
                                style={{
                                  width: "100%",
                                  padding: 8,
                                  borderRadius: 6,
                                  border: "1px solid #e2e8f0",
                                  fontSize: 13,
                                }}
                                placeholder={`选项 ${String.fromCharCode(65 + optIdx)}`}
                              />
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* 正确答案 */}
                    <div style={{ marginBottom: 12 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>正确答案：</div>
                      <input
                        type="text"
                        value={q.correctAnswer}
                        onChange={(e) => editGeneratedQuestion(index, "correctAnswer", e.target.value)}
                        style={{
                          width: "100%",
                          padding: 8,
                          borderRadius: 6,
                          border: "1px solid #e2e8f0",
                          fontSize: 13,
                        }}
                      />
                    </div>

                    {/* 解析 */}
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>解析：</div>
                      <EditableLaTeXField
                        value={q.explanation}
                        onChange={(value) => editGeneratedQuestion(index, "explanation", value)}
                        questionIndex={index}
                        field="explanation"
                        placeholder="答案解析"
                        multiline={true}
                        fontWeight={400}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 底部按钮 */}
            <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
              <button
                onClick={() => {
                  setShowPreviewModal(false);
                  setGeneratedQuestions([]);
                }}
                style={{
                  flex: 1,
                  padding: "12px 20px",
                  background: "white",
                  color: "#64748b",
                  border: "1px solid #e2e8f0",
                  borderRadius: 8,
                  fontWeight: 900,
                  cursor: "pointer",
                }}
              >
                取消
              </button>
              <button
                onClick={handleSaveGeneratedQuestions}
                disabled={loading || generatedQuestions.length === 0}
                style={{
                  flex: 1,
                  padding: "12px 20px",
                  background: loading || generatedQuestions.length === 0 ? "#9ca3af" : "#436850",
                  color: "white",
                  border: "none",
                  borderRadius: 8,
                  fontWeight: 900,
                  cursor: loading || generatedQuestions.length === 0 ? "not-allowed" : "pointer",
                }}
              >
                {loading ? "保存中..." : `确认保存 (${generatedQuestions.length}道)`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 编辑小节模态框 */}
      {showEditSectionModal && (
        <EditSectionModal
          section={section}
          onClose={() => setShowEditSectionModal(false)}
          onSave={handleEditSection}
          loading={loading}
        />
      )}

      {/* 归档确认对话框 */}
      {showArchiveConfirm && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
          }}
          onClick={() => setShowArchiveConfirm(false)}
        >
          <div
            style={{
              background: "white",
              borderRadius: 16,
              padding: 24,
              width: "90%",
              maxWidth: 500,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2
              style={{
                fontSize: 20,
                fontWeight: 950,
                marginBottom: 16,
                color: "#EA0000",
              }}
            >
              确认归档
            </h2>

            <p style={{ fontSize: 15, lineHeight: 1.6, marginBottom: 16 }}>
              你确定要归档小节 "<strong>{section.name}</strong>" 吗？
            </p>

            <div
              style={{
                background: "#fef2f2",
                border: "1px solid #fecaca",
                borderRadius: 8,
                padding: 12,
                marginBottom: 20,
                fontSize: 13,
                color: "#EA0000",
                lineHeight: 1.6,
              }}
            >
              <div style={{ fontWeight: 900, marginBottom: 4 }}>归档说明：</div>
              <ul style={{ margin: 0, paddingLeft: 20 }}>
                <li>归档后将从选择列表中隐藏</li>
                <li>已发布的任务仍可正常访问历史内容</li>
                <li>将归档该小节下的 {section.contentBlocks.length} 个内容块</li>
                <li>将归档 {section.questions.length} 道题目</li>
                <li>将归档 {section.questionSets.length} 个题集</li>
                <li>如被任务引用，将无法硬删除，仅归档</li>
              </ul>
            </div>

            <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
              <button
                onClick={() => setShowArchiveConfirm(false)}
                disabled={loading}
                style={{
                  padding: "10px 20px",
                  border: "1px solid rgba(15,23,42,0.12)",
                  borderRadius: 10,
                  background: "white",
                  fontWeight: 900,
                  cursor: loading ? "not-allowed" : "pointer",
                  opacity: loading ? 0.5 : 1,
                }}
              >
                取消
              </button>
              <button
                onClick={handleArchiveSection}
                disabled={loading}
                style={{
                  padding: "10px 20px",
                  background: loading ? "#ccc" : "#EA0000",
                  color: "white",
                  border: "none",
                  borderRadius: 10,
                  fontWeight: 900,
                  cursor: loading ? "not-allowed" : "pointer",
                }}
              >
                {loading ? "归档中..." : "确认归档"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// 编辑小节模态框组件
function EditSectionModal({ section, onClose, onSave, loading }: {
  section: any;
  onClose: () => void;
  onSave: (data: any) => void;
  loading: boolean;
}) {
  const [formData, setFormData] = useState({
    name: section.name,
    description: section.description || "",
    learningGoals: JSON.parse(section.learningGoals || "[]"),
    estimatedMinutes: section.estimatedMinutes || 45,
  });

  const addLearningGoal = () => {
    setFormData({
      ...formData,
      learningGoals: [...formData.learningGoals, ""],
    });
  };

  const updateLearningGoal = (index: number, value: string) => {
    const goals = [...formData.learningGoals];
    goals[index] = value;
    setFormData({ ...formData, learningGoals: goals });
  };

  const removeLearningGoal = (index: number) => {
    const goals = formData.learningGoals.filter((_: any, i: number) => i !== index);
    setFormData({ ...formData, learningGoals: goals });
  };

  const handleSubmit = () => {
    if (!formData.name.trim()) {
      alert("请输入小节名称");
      return;
    }

    const goals = formData.learningGoals.filter((g: string) => g.trim());
    if (goals.length === 0) {
      alert("请至少添加一个学习目标");
      return;
    }

    onSave({
      name: formData.name,
      description: formData.description,
      learningGoals: goals,
      estimatedMinutes: formData.estimatedMinutes,
    });
  };

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: "rgba(0,0,0,0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
        overflow: "auto",
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "white",
          borderRadius: 16,
          padding: 24,
          width: "90%",
          maxWidth: 600,
          margin: "20px auto",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2
          style={{
            fontSize: 20,
            fontWeight: 950,
            marginBottom: 20,
            color: "#0b1220",
          }}
        >
          编辑小节
        </h2>

        <div style={{ marginBottom: 16 }}>
          <label
            style={{
              display: "block",
              fontSize: 14,
              fontWeight: 900,
              marginBottom: 8,
            }}
          >
            小节名称 *
          </label>
          <input
            type="text"
            value={formData.name}
            onChange={(e) =>
              setFormData({ ...formData, name: e.target.value })
            }
            placeholder="如: 函数的概念"
            style={{
              width: "100%",
              padding: "10px 12px",
              border: "1px solid rgba(15,23,42,0.12)",
              borderRadius: 10,
              fontSize: 14,
            }}
          />
        </div>

        <div style={{ marginBottom: 16 }}>
          <label
            style={{
              display: "block",
              fontSize: 14,
              fontWeight: 900,
              marginBottom: 8,
            }}
          >
            小节描述
          </label>
          <textarea
            value={formData.description}
            onChange={(e) =>
              setFormData({ ...formData, description: e.target.value })
            }
            placeholder="简要描述小节内容..."
            rows={2}
            style={{
              width: "100%",
              padding: "10px 12px",
              border: "1px solid rgba(15,23,42,0.12)",
              borderRadius: 10,
              fontSize: 14,
              fontFamily: "inherit",
              resize: "vertical",
            }}
          />
        </div>

        <div style={{ marginBottom: 16 }}>
          <label
            style={{
              display: "block",
              fontSize: 14,
              fontWeight: 900,
              marginBottom: 8,
            }}
          >
            学习目标 *
          </label>
          {formData.learningGoals.map((goal: string, index: number) => (
            <div key={index} style={{ display: "flex", gap: 8, marginBottom: 8 }}>
              <input
                type="text"
                value={goal}
                onChange={(e) => updateLearningGoal(index, e.target.value)}
                placeholder={`目标 ${index + 1}`}
                style={{
                  flex: 1,
                  padding: "8px 12px",
                  border: "1px solid rgba(15,23,42,0.12)",
                  borderRadius: 8,
                  fontSize: 13,
                }}
              />
              {formData.learningGoals.length > 1 && (
                <button
                  onClick={() => removeLearningGoal(index)}
                  style={{
                    padding: "8px 12px",
                    background: "#fee",
                    color: "#EA0000",
                    border: "none",
                    borderRadius: 8,
                    cursor: "pointer",
                    fontSize: 13,
                  }}
                >
                  删除
                </button>
              )}
            </div>
          ))}
          <button
            onClick={addLearningGoal}
            style={{
              padding: "8px 12px",
              background: "#f0f9ff",
              color: "#12372A",
              border: "1px solid #12372A33",
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 900,
              cursor: "pointer",
              marginTop: 8,
            }}
          >
            + 添加目标
          </button>
        </div>

        <div style={{ marginBottom: 20 }}>
          <label
            style={{
              display: "block",
              fontSize: 14,
              fontWeight: 900,
              marginBottom: 8,
            }}
          >
            预计用时(分钟) *
          </label>
          <input
            type="number"
            value={formData.estimatedMinutes}
            onChange={(e) =>
              setFormData({
                ...formData,
                estimatedMinutes: parseInt(e.target.value) || 0,
              })
            }
            min="1"
            style={{
              width: "100%",
              padding: "10px 12px",
              border: "1px solid rgba(15,23,42,0.12)",
              borderRadius: 10,
              fontSize: 14,
            }}
          />
        </div>

        <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
          <button
            onClick={onClose}
            disabled={loading}
            style={{
              padding: "10px 20px",
              border: "1px solid rgba(15,23,42,0.12)",
              borderRadius: 10,
              background: "white",
              fontWeight: 900,
              cursor: loading ? "not-allowed" : "pointer",
              opacity: loading ? 0.5 : 1,
            }}
          >
            取消
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            style={{
              padding: "10px 20px",
              background: loading ? "#ccc" : "#12372A",
              color: "white",
              border: "none",
              borderRadius: 10,
              fontWeight: 900,
              cursor: loading ? "not-allowed" : "pointer",
            }}
          >
            {loading ? "更新中..." : "更新"}
          </button>
        </div>
      </div>
    </div>
  );
}
