"use client";

import React, { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import FunctionWidget from "@/app/components/widgets/FunctionWidget";
import TimelineWidget from "@/app/components/widgets/TimelineWidget";
import PollWidget from "@/app/components/widgets/PollWidget";
import QuestionWidget from "@/app/components/widgets/QuestionWidget";
import DragDropWidget from "@/app/components/widgets/DragDropWidget";
import { triggerStudentCelebration } from "../../ui/CelebrationLayer";
import "katex/dist/katex.min.css";

type InteractiveWidget = {
  id: string;
  type: string;
  config: string | Record<string, unknown>;
  marker: string;
  title: string | null;
  description: string | null;
};

type ContentBlock = {
  id: string;
  type: string;
  title: string;
  content: string;
  order: number;
  mediaType: string | null;
  mediaUrl: string | null;
  difficulty: number | null;
  estimatedMinutes: number | null;
  widgets: InteractiveWidget[];
};

type QuestionSetQuestion = {
  id: string;
  order: number;
  question: {
    id: string;
    type: string;
    question: string;
    questionMedia: string | null;
    options: string | null;
    difficulty: number;
    correctAnswer: string | null;
    explanation: string | null;
  };
};

type QuestionSet = {
  id: string;
  name: string;
  description: string | null;
  type: string;
  questions: QuestionSetQuestion[];
};

type Section = {
  id: string;
  name: string;
  description: string | null;
  learningGoals: string;
  estimatedMinutes: number;
  contentBlocks: ContentBlock[];
  questionSets: QuestionSet[];
  module: {
    name: string;
    course: {
      name: string;
      subject: string;
    };
  };
};

type TaskReference = {
  id: string;
  section: Section | null;
  contentBlock: (ContentBlock & { section: Section }) | null;
  questionSet: (QuestionSet & { section: Section }) | null;
};

type Props = {
  references: TaskReference[];
  taskId?: string; // 任务ID,如果提供则启用任务练习模式
};

// LaTeX预处理函数：自动为LaTeX命令添加数学模式定界符
function preprocessLatex(content: string): string {
  // 检测常见的LaTeX命令并自动添加 $ ... $ 包围
  // 匹配模式：\command 或 \command{...} 或 数学符号如 {1,2,3}

  // 先保护已经有定界符的内容
  const protectedRanges: Array<{start: number, end: number}> = [];

  // 保护 $...$ 和 $$...$$ 和 \[...\] 和 \(...\)
  const delimiters = [
    { start: /\$\$/g, end: /\$\$/g, inline: false },
    { start: /\$/g, end: /\$/g, inline: true },
    { start: /\\\[/g, end: /\\\]/g, inline: false },
    { start: /\\\(/g, end: /\\\)/g, inline: true },
  ];

  delimiters.forEach(delimiter => {
    let startMatch;
    const startRegex = new RegExp(delimiter.start.source, 'g');
    while ((startMatch = startRegex.exec(content)) !== null) {
      const endRegex = new RegExp(delimiter.end.source, 'g');
      endRegex.lastIndex = startMatch.index + startMatch[0].length;
      const endMatch = endRegex.exec(content);
      if (endMatch) {
        protectedRanges.push({ start: startMatch.index, end: endMatch.index + endMatch[0].length });
      }
    }
  });

  // 检查位置是否在保护范围内
  const isProtected = (index: number) => {
    return protectedRanges.some(range => index >= range.start && index < range.end);
  };

  // 匹配需要包围的LaTeX模式
  // 1. \command 形式的命令
  // 2. 包含集合符号的表达式如 {1,2,3}
  // 3. 包含特殊符号如 ∈, ∉, ∣ 的表达式

  let result = content;
  const offset = 0;

  // 模式1: 检测 \command 或 \command{...} 形式
  const latexCommandRegex = /\\[a-zA-Z]+(\{[^}]*\})?/g;
  let match;
  const replacements: Array<{index: number, length: number, replacement: string}> = [];

  while ((match = latexCommandRegex.exec(content)) !== null) {
    if (!isProtected(match.index)) {
      // 检查前后是否已经有$符号
      const before = content[match.index - 1];
      const after = content[match.index + match[0].length];

      if (before !== '$' && after !== '$') {
        // 需要添加定界符
        replacements.push({
          index: match.index,
          length: match[0].length,
          replacement: `$${match[0]}$`
        });
      }
    }
  }

  // 模式2: 检测括号中包含LaTeX的表达式，如 (a \in A) 或 (a \notin B)
  const parenLatexRegex = /\(([^)]*\\[a-zA-Z]+[^)]*)\)/g;
  while ((match = parenLatexRegex.exec(content)) !== null) {
    if (!isProtected(match.index)) {
      const before = content[match.index - 1];
      const after = content[match.index + match[0].length];

      if (before !== '$' && after !== '$') {
        replacements.push({
          index: match.index,
          length: match[0].length,
          replacement: `$${match[0]}$`
        });
      }
    }
  }

  // 按倒序应用替换，避免索引错位
  replacements.sort((a, b) => b.index - a.index);
  replacements.forEach(r => {
    result = result.substring(0, r.index) + r.replacement + result.substring(r.index + r.length);
  });

  return result;
}

function parseWidgetConfig(raw: string | Record<string, unknown>): any {
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        return parsed;
      }
    } catch {
      return {};
    }
    return {};
  }
  if (raw && typeof raw === "object") {
    return raw;
  }
  return {};
}

export default function TaskContentDisplay({ references, taskId }: Props) {
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [selectedContentId, setSelectedContentId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false); // 移动端侧边栏状态
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false); // 桌面端折叠状态
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [isMobile, setIsMobile] = useState(false);

  // 任务练习题状态
  const [practiceSubmissionId, setPracticeSubmissionId] = useState<string | null>(null);
  const [practiceStarted, setPracticeStarted] = useState(false);
  const [showPracticeStartModal, setShowPracticeStartModal] = useState(false);
  const [pendingQuestionSetId, setPendingQuestionSetId] = useState<string | null>(null);
  const [practiceTimer, setPracticeTimer] = useState<number>(0); // 秒数
  const [practiceGlobalAttemptNumber, setPracticeGlobalAttemptNumber] = useState<number>(0); // 全局尝试次数（从后端获取）

  // 计时器效果
  useEffect(() => {
    if (!practiceStarted) return;

    const interval = setInterval(() => {
      setPracticeTimer((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [practiceStarted]);

  // 格式化时间显示
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // 开始练习
  const handleStartPractice = async () => {
    if (!taskId) return;

    try {
      const res = await fetch(`/api/student/tasks/${taskId}/practice`, {
        method: "POST"
  });

      const data = await res.json();
      if (data.ok) {
        setPracticeSubmissionId(data.submissionId);
        setPracticeStarted(true);
        setPracticeTimer(0); // 重置计时器
        setShowPracticeStartModal(false);

        // 从后端获取已使用的全局尝试次数
        if (data.globalAttemptNumber !== undefined) {
          setPracticeGlobalAttemptNumber(data.globalAttemptNumber);
        }
      } else {
        alert(data.error || "开始练习失败");
      }
    } catch (error) {
      console.error("开始练习失败:", error);
      alert("开始练习失败,请重试");
    }
  };

  // 组织数据结构
  const organizedData = React.useMemo(() => {
    const courses = new Map<string, any>();

    references.forEach((ref) => {
      if (ref.section) {
        const section = ref.section;
        const courseName = section.module.course.name;
        const courseSubject = section.module.course.subject;
        const moduleName = section.module.name;

        if (!courses.has(courseName)) {
          courses.set(courseName, {
            name: courseName,
            subject: courseSubject,
            modules: new Map()
  });
        }

        const course = courses.get(courseName)!;
        if (!course.modules.has(moduleName)) {
          course.modules.set(moduleName, {
            name: moduleName,
            sections: []
  });
        }

        course.modules.get(moduleName)!.sections.push({
          ...section,
          refId: ref.id
  });
      } else if (ref.contentBlock) {
        const section = ref.contentBlock.section;
        const courseName = section.module.course.name;
        const courseSubject = section.module.course.subject;
        const moduleName = section.module.name;

        if (!courses.has(courseName)) {
          courses.set(courseName, {
            name: courseName,
            subject: courseSubject,
            modules: new Map()
  });
        }

        const course = courses.get(courseName)!;
        if (!course.modules.has(moduleName)) {
          course.modules.set(moduleName, {
            name: moduleName,
            sections: []
  });
        }

        course.modules.get(moduleName)!.sections.push({
          id: ref.id,
          name: ref.contentBlock.title,
          contentBlocks: [ref.contentBlock],
          questionSets: [],
          isSingleBlock: true
  });
      } else if (ref.questionSet) {
        const section = ref.questionSet.section;
        const courseName = section.module.course.name;
        const courseSubject = section.module.course.subject;
        const moduleName = section.module.name;

        if (!courses.has(courseName)) {
          courses.set(courseName, {
            name: courseName,
            subject: courseSubject,
            modules: new Map()
  });
        }

        const course = courses.get(courseName)!;
        if (!course.modules.has(moduleName)) {
          course.modules.set(moduleName, {
            name: moduleName,
            sections: []
  });
        }

        course.modules.get(moduleName)!.sections.push({
          id: ref.id,
          name: ref.questionSet.name,
          contentBlocks: [],
          questionSets: [ref.questionSet],
          isSingleQuestionSet: true
  });
      }
    });

    return Array.from(courses.values()).map((course) => ({
      ...course,
      modules: Array.from(course.modules.values())
  }));
  }, [references]);

  // 检测移动端
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 900);
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // 设置默认选中第一个小节
  useEffect(() => {
    if (organizedData.length > 0 && !selectedSectionId) {
      const firstSection = organizedData[0]?.modules[0]?.sections[0];
      if (firstSection) {
        setSelectedSectionId(firstSection.id);
      }
    }
  }, [organizedData, selectedSectionId]);

  // 从 localStorage 加载进度
  useEffect(() => {
    const saved = localStorage.getItem("task-progress");
    if (saved) {
      try {
        setProgress(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load progress", e);
      }
    }
  }, []);

  // 保存进度到 localStorage
  useEffect(() => {
    localStorage.setItem("task-progress", JSON.stringify(progress));
  }, [progress]);

  if (!references || references.length === 0) {
    return null;
  }

  const selectedSection = organizedData
    .flatMap((c) => c.modules)
    .flatMap((m) => m.sections)
    .find((s) => s.id === selectedSectionId);

  return (
    <>
      {/* 移动端汉堡菜单按钮 */}
      {isMobile && (
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          style={{
            position: "fixed",
            top: 20,
            left: 20,
            zIndex: 100,
            width: 44,
            height: 44,
            borderRadius: 8,
            background: "#1e3a8a",
            border: "none",
            color: "white",
            fontSize: 20,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 4px 12px rgba(30, 58, 138, 0.3)"
  }}
        >
          ☰
        </button>
      )}

      {/* 遮罩层（移动端，侧边栏打开时） */}
      {isMobile && sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.5)",
            zIndex: 80
  }}
        />
      )}

      {/* 练习开始弹窗 */}
      {showPracticeStartModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000
  }}
          onClick={() => setShowPracticeStartModal(false)}
        >
          <div
            style={{
              background: "white",
              borderRadius: 16,
              padding: 32,
              maxWidth: 500,
              width: "90%",
              boxShadow: "0 8px 32px rgba(0, 0, 0, 0.2)"
  }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ fontSize: 24, fontWeight: 950, color: "#1e3a8a", marginBottom: 16 }}>
              开始练习
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, color: "#64748b", lineHeight: 1.7, marginBottom: 24 }}>
              <p style={{ marginBottom: 12 }}>即将开始练习题，请注意：</p>
              <ul style={{ paddingLeft: 24, marginTop: 8 }}>
                <li>点击确定后将开始计时</li>
                <li>每道题最多可以尝试 3 次</li>
                <li>完成所有题目后会自动提交</li>
                <li>您的答题情况将被记录并发送给教师</li>
              </ul>
            </div>
            <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
              <button
                onClick={() => setShowPracticeStartModal(false)}
                style={{
                  padding: "10px 20px",
                  background: "white",
                  color: "#64748b",
                  border: "2px solid #e2e8f0",
                  borderRadius: 10,
                  fontWeight: 900,
                  cursor: "pointer",
                  fontSize: 14
  }}
              >
                取消
              </button>
              <button
                onClick={handleStartPractice}
                style={{
                  padding: "10px 20px",
                  background: "linear-gradient(135deg, #1e3a8a 0%, #1e40af 100%)",
                  color: "white",
                  border: "none",
                  borderRadius: 10,
                  fontWeight: 900,
                  cursor: "pointer",
                  fontSize: 14,
                  boxShadow: "0 2px 8px rgba(30, 58, 138, 0.3)"
  }}
              >
                确定开始
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 主容器 */}
      <div style={{ display: "flex", position: "relative", gap: 0, alignItems: "flex-start", width: "100%" }}>
        {/* 左侧导航栏 */}
        <SidebarNavigation
          organizedData={organizedData}
          selectedSectionId={selectedSectionId}
          activeBlockId={activeBlockId}
          progress={progress}
          onSelectSection={(id) => {
            setSelectedSectionId(id);
            if (isMobile) setSidebarOpen(false);
          }}
          onSelectBlock={(blockId) => {
            setSelectedContentId(blockId);
            if (isMobile) setSidebarOpen(false);
          }}
          sidebarOpen={sidebarOpen}
          sidebarCollapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
          isMobile={isMobile}
        />

        {/* 右侧内容区域 */}
        <ContentArea
          section={selectedSection}
          selectedContentId={selectedContentId}
          progress={progress}
          setProgress={setProgress}
          isMobile={isMobile}
          sidebarCollapsed={sidebarCollapsed}
          taskId={taskId}
          practiceSubmissionId={practiceSubmissionId}
          setPendingQuestionSetId={setPendingQuestionSetId}
          setShowPracticeStartModal={setShowPracticeStartModal}
          practiceStarted={practiceStarted}
          practiceTimer={practiceTimer}
          formatTime={formatTime}
          practiceGlobalAttemptNumber={practiceGlobalAttemptNumber}
        />
      </div>
    </>
  );
}

function SidebarNavigation({
  organizedData,
  selectedSectionId,
  activeBlockId,
  progress,

  onSelectSection,
  onSelectBlock,

  sidebarOpen,
  sidebarCollapsed,
  onToggleCollapse,
  isMobile
  }: {
  organizedData: any[];
  selectedSectionId: string | null;
  activeBlockId: string | null;
  progress: Record<string, number>;

  onSelectSection: (id: string) => void;
  onSelectBlock: (blockId: string) => void;

  sidebarOpen: boolean;
  sidebarCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobile: boolean;
}) {
  // 桌面端折叠时的宽度
  const collapsedWidth = 48;
  const expandedWidth = 280;

  return (
    <div
      style={{
        width: isMobile ? "100%" : (sidebarCollapsed ? collapsedWidth : expandedWidth),
        flexShrink: 0,
        marginRight: isMobile ? 0 : 24,
        transform: isMobile && !sidebarOpen ? "translateX(-100%)" : "translateX(0)",
        transition: "all 0.3s ease",
        position: isMobile ? "relative" : "sticky",
        top: isMobile ? "auto" : 20,
        alignSelf: "flex-start",
        maxHeight: isMobile ? "auto" : "calc(100vh - 40px)",
        overflowY: isMobile ? "visible" : "auto",
        overflowX: "hidden",
  }}
    >
      <div
        style={{
          background: "rgba(255, 255, 255, 0.95)",
          backdropFilter: "blur(24px)",
          WebkitBackdropFilter: "blur(24px)",
          border: "1px solid rgba(30, 58, 138, 0.1)",
          borderRadius: sidebarCollapsed && !isMobile ? 12 : 16,
          boxShadow: "0 4px 20px rgba(30, 58, 138, 0.08)",
          padding: sidebarCollapsed && !isMobile ? 8 : 20,
          minHeight: sidebarCollapsed && !isMobile ? 200 : "auto",
  }}
      >
        {/* 折叠按钮 - 仅桌面端显示 */}
        {!isMobile && (
          <button
            onClick={onToggleCollapse}
            style={{
              width: "100%",
              padding: sidebarCollapsed ? "8px 0" : "8px 12px",
              marginBottom: sidebarCollapsed ? 8 : 12,
              border: "none",
              borderRadius: 8,
              background: "linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%)",
              color: "#1e3a8a",
              fontSize: 13,
              fontWeight: 900,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: sidebarCollapsed ? "center" : "space-between",
              gap: 8,
              transition: "all 0.2s ease",
            }}
          >
            {sidebarCollapsed ? (
              <span style={{ fontSize: 16 }}>☰</span>
            ) : (
              <>
                <span>收起导航</span>
                <span style={{ fontSize: 14 }}>◀</span>
              </>
            )}
          </button>
        )}

        {/* 折叠时只显示图标 */}
        {sidebarCollapsed && !isMobile ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "center" }}>
            {organizedData.flatMap((course) =>
              course.modules.flatMap((module: any) =>
                module.sections.map((section: any) => {
                  const isSelected = selectedSectionId === section.id;
                  return (
                    <button
                      key={section.id}
                      onClick={() => onSelectSection(section.id)}
                      title={section.name}
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 8,
                        border: "none",
                        background: isSelected ? "#1e3a8a" : "#f1f5f9",
                        color: isSelected ? "#fff" : "#64748b",
                        fontSize: 12,
                        fontWeight: 900,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {section.name.charAt(0)}
                    </button>
                  );
                })
              )
            )}
          </div>
        ) : (
          <>
            <div
              style={{
                fontSize: 15,
                fontWeight: 950,
                color: "#0b1220",
                marginBottom: 16,
                paddingBottom: 12,
                borderBottom: "2px solid #dbeafe"
              }}
            >
              课程内容
            </div>

            {organizedData.map((course, courseIdx) =>
              course.modules.map((module: any, moduleIdx: number) => (
                <ModuleNavItem
                  key={`${courseIdx}-${moduleIdx}`}
                  module={module}
                  selectedSectionId={selectedSectionId}
                  activeBlockId={activeBlockId}
                  progress={progress}
                  onSelectSection={onSelectSection}
                  onSelectBlock={onSelectBlock}
                />
              ))
            )}
          </>
        )}
      </div>
    </div>
  );
}

function ModuleNavItem({
  module,
  selectedSectionId,
  activeBlockId,
  progress,
  onSelectSection,
  onSelectBlock
  }: {
  module: any;
  selectedSectionId: string | null;
  activeBlockId: string | null;
  progress: Record<string, number>;
  onSelectSection: (id: string) => void;
  onSelectBlock: (blockId: string) => void;
}) {
  const [isExpanded, setIsExpanded] = useState(true);

  return (
    <div style={{ marginBottom: 16 }}>
      <div
        onClick={() => setIsExpanded(!isExpanded)}
        style={{
          padding: 12,
          cursor: "pointer",
          borderRadius: 8,
          background: "transparent",
          transition: "background 0.2s ease"
  }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = "rgba(30, 58, 138, 0.05)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = "transparent";
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 16 }}>{isExpanded ? "▼" : "▶"}</span>
          <span style={{ fontSize: 16, fontWeight: 900, color: "#0b1220" }}>
            {module.name}
          </span>
        </div>
      </div>

      {isExpanded && (
        <div style={{ marginLeft: 16 }}>
          {module.sections.map((section: any) => (
            <SectionNavItem
              key={section.id}
              section={section}
              isSelected={selectedSectionId === section.id}
              activeBlockId={activeBlockId}
              progress={progress}
              onSelectSection={onSelectSection}
              onSelectBlock={onSelectBlock}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SectionNavItem({
  section,
  isSelected,
  activeBlockId,
  progress,
  onSelectSection,
  onSelectBlock
  }: {
  section: any;
  isSelected: boolean;
  activeBlockId: string | null;
  progress: Record<string, number>;
  onSelectSection: (id: string) => void;
  onSelectBlock: (blockId: string) => void;
}) {
  const [isExpanded, setIsExpanded] = useState(isSelected);

  useEffect(() => {
    if (isSelected) setIsExpanded(true);
  }, [isSelected]);

  return (
    <div style={{ marginBottom: 8 }}>
      <div
        onClick={() => {
          onSelectSection(section.id);
          setIsExpanded(!isExpanded);
        }}
        style={{
          padding: "10px 12px",
          marginLeft: 0,
          cursor: "pointer",
          borderRadius: 8,
          background: isSelected
            ? "linear-gradient(90deg, #dbeafe 0%, transparent 100%)"
            : "transparent",
          borderLeft: isSelected ? "3px solid #3b82f6" : "3px solid transparent",
          transition: "all 0.2s ease"
  }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 12 }}>{isExpanded ? "▼" : "▶"}</span>
          <span
            style={{
              fontSize: 14,
              fontWeight: 900,
              color: isSelected ? "#1e3a8a" : "#0b1220"
  }}
          >
            {section.name}
          </span>
        </div>
      </div>

      {isExpanded && (
        <div style={{ marginLeft: 16, marginTop: 8 }}>
          {section.contentBlocks?.map((block: ContentBlock) => (
            <ContentBlockNavItem
              key={block.id}
              block={block}
              isActive={activeBlockId === block.id}
              progress={progress[block.id] || 0}
              onClick={() => onSelectBlock(block.id)}
            />
          ))}

          {section.questionSets?.map((qs: any) => (
            <QuestionSetNavItem
              key={qs.id}
              questionSet={qs}
              isActive={activeBlockId === qs.id}
              progress={progress[qs.id] || 0}
              onClick={() => onSelectBlock(qs.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ContentBlockNavItem({
  block,
  isActive,
  progress,
  onClick
  }: {
  block: ContentBlock;
  isActive: boolean;
  progress: number;
  onClick: () => void;
}) {
  const getTypeInfo = (type: string) => {
    const labels: Record<string, { icon: string; text: string; color: string; bg: string }> = {
      concept: { icon: "📖", text: "概念讲解", color: "#1e3a8a", bg: "#dbeafe" },
      example: { icon: "💡", text: "例题解析", color: "#ea580c", bg: "#fed7aa" },
      exercise: { icon: "✍️", text: "练习题", color: "#7c2d12", bg: "#fef3c7" },
      extension: { icon: "🎓", text: "拓展知识", color: "#166534", bg: "#d1fae5" },
      video: { icon: "🎬", text: "视频讲解", color: "#7c3aed", bg: "#ede9fe" },
      interactive: { icon: "🎮", text: "互动组件", color: "#be123c", bg: "#fce7f3" },
      questionSet: { icon: "❓", text: "练习题集", color: "#92400e", bg: "#fef3c7" }
  };
    return labels[type] || { icon: "📄", text: type, color: "#0b1220", bg: "#f1f5f9" };
  };

  const typeInfo = getTypeInfo(block.type);

  return (
    <div
      onClick={onClick}
      style={{
        padding: "8px 12px",
        marginBottom: 6,
        cursor: "pointer",
        borderRadius: 6,
        background: isActive ? "rgba(59, 130, 246, 0.08)" : "transparent",
        transition: "all 0.2s ease"
  }}
      onMouseEnter={(e) => {
        if (!isActive) e.currentTarget.style.background = "rgba(0, 0, 0, 0.02)";
      }}
      onMouseLeave={(e) => {
        if (!isActive) e.currentTarget.style.background = "transparent";
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
        <span style={{ fontSize: 12 }}>{typeInfo.icon}</span>
        <span
          style={{
            fontSize: 13,
            fontWeight: isActive ? 900 : 700,
            color: isActive ? "#1e3a8a" : "#64748b",
            flex: 1,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap"
  }}
        >
          {block.title}
        </span>
      </div>
    </div>
  );
}

function QuestionSetNavItem({
  questionSet,
  isActive,
  progress,
  onClick
}: {
  questionSet: any;
  isActive: boolean;
  progress: number;
  onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      style={{
        padding: "8px 12px",
        marginBottom: 6,
        cursor: "pointer",
        borderRadius: 6,
        background: isActive ? "rgba(59, 130, 246, 0.08)" : "transparent",
        transition: "all 0.2s ease"
  }}
      onMouseEnter={(e) => {
        if (!isActive) e.currentTarget.style.background = "rgba(0, 0, 0, 0.02)";
      }}
      onMouseLeave={(e) => {
        if (!isActive) e.currentTarget.style.background = "transparent";
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
        <span style={{ fontSize: 12 }}>❓</span>
        <span
          style={{
            fontSize: 13,
            fontWeight: isActive ? 900 : 700,
            color: isActive ? "#1e3a8a" : "#64748b",
            flex: 1,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap"
  }}
        >
          {questionSet.name}
        </span>
      </div>
    </div>
  );
}

function ContentArea({
  section,
  selectedContentId,
  progress,
  setProgress,
  isMobile,
  sidebarCollapsed,
  taskId,
  practiceSubmissionId,
  setPendingQuestionSetId,
  setShowPracticeStartModal,
  practiceStarted,
  practiceTimer,
  formatTime,
  practiceGlobalAttemptNumber
  }: {
  section: any;
  selectedContentId: string | null;
  progress: Record<string, number>;
  setProgress: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  isMobile: boolean;
  sidebarCollapsed: boolean;
  taskId?: string;
  practiceSubmissionId: string | null;
  setPendingQuestionSetId: (id: string | null) => void;
  setShowPracticeStartModal: (show: boolean) => void;
  practiceStarted: boolean;
  practiceTimer: number;
  formatTime: (seconds: number) => string;
  practiceGlobalAttemptNumber: number;
}) {
  // 如果没有选中任何内容
  if (!selectedContentId) {
    return (
      <div
        style={{
          flex: 1,
          padding: isMobile ? 16 : 0,
          background: "transparent",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: 400
  }}
      >
        <div style={{ fontSize: 14, fontWeight: 700, color: "#64748b", textAlign: "center" }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>📚</div>
          <div>请从左侧选择内容块开始学习</div>
        </div>
      </div>
    );
  }

  // 查找选中的内容块或题集
  const selectedBlock = section?.contentBlocks?.find((b: ContentBlock) => b.id === selectedContentId);
  const selectedQuestionSet = section?.questionSets?.find((q: QuestionSet) => q.id === selectedContentId);

  if (!selectedBlock && !selectedQuestionSet) {
    return (
      <div
        style={{
          flex: 1,
          padding: isMobile ? 16 : 0,
          background: "transparent",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: 400
  }}
      >
        <div style={{ fontSize: 14, fontWeight: 700, color: "#64748b" }}>
          内容未找到
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        flex: 1,
        padding: isMobile ? 12 : 0,
        background: "transparent",
        transition: "all 0.3s ease",
        minWidth: 0,
  }}
    >
      <div style={{ maxWidth: sidebarCollapsed ? "100%" : 900, transition: "max-width 0.3s ease" }}>
        {/* 显示选中的内容块 */}
        {selectedBlock && (
          <ContentBlockDisplay
            block={selectedBlock}
            progress={progress[selectedBlock.id] || 0}
            setProgress={(p) => setProgress((prev) => ({ ...prev, [selectedBlock.id]: p }))}
            taskId={taskId}
          />
        )}

        {/* 显示选中的题集 */}
        {selectedQuestionSet && (
          <QuestionSetDisplay
            questionSet={selectedQuestionSet}
            progress={progress[selectedQuestionSet.id] || 0}
            setProgress={(p) => setProgress((prev) => ({ ...prev, [selectedQuestionSet.id]: p }))}
            taskId={taskId}
            submissionId={practiceSubmissionId}
            onPracticeStart={() => {
              setPendingQuestionSetId(selectedQuestionSet.id);
              setShowPracticeStartModal(true);
            }}
            practiceStarted={practiceStarted}
            practiceTimer={practiceTimer}
            formatTime={formatTime}
            initialGlobalAttemptNumber={practiceGlobalAttemptNumber}
          />
        )}
      </div>
    </div>
  );
}

function ContentBlockDisplay({
  block,
  progress,
  setProgress,
  taskId
  }: {
  block: ContentBlock;
  progress: number;
  setProgress: (progress: number) => void;
  taskId?: string;
}) {
  const blockRef = useRef<HTMLDivElement>(null);

  const getTypeLabel = (type: string) => {
    const labels: Record<string, { icon: string; text: string; color: string; bg: string }> = {
      concept: { icon: "📖", text: "概念讲解", color: "#1e3a8a", bg: "#dbeafe" },
      example: { icon: "💡", text: "例题解析", color: "#ea580c", bg: "#fed7aa" },
      exercise: { icon: "✍️", text: "练习题", color: "#7c2d12", bg: "#fef3c7" },
      extension: { icon: "🎓", text: "拓展知识", color: "#166534", bg: "#d1fae5" },
      video: { icon: "🎬", text: "视频讲解", color: "#7c3aed", bg: "#ede9fe" },
      interactive: { icon: "🎮", text: "互动组件", color: "#be123c", bg: "#fce7f3" }
  };
    return labels[type] || { icon: "📄", text: type, color: "#0b1220", bg: "#f1f5f9" };
  };

  const renderWidget = (widget: InteractiveWidget) => {
    try {
      const config = parseWidgetConfig(widget.config);

      switch (widget.type) {
        case "function":
        case "graph":
          return <FunctionWidget key={widget.id} config={config} />;
        case "timeline":
          return <TimelineWidget key={widget.id} config={config} />;
        case "poll":
          return <PollWidget key={widget.id} config={config} widgetId={widget.id} taskId={taskId} />;
        case "question":
          return <QuestionWidget key={widget.id} config={config} />;
        case "dragdrop":
          return <DragDropWidget key={widget.id} config={config} />;
        default:
          return (
            <div
              key={widget.id}
              style={{
                padding: 16,
                background: "#f9fafb",
                border: "1px solid #e5e7eb",
                borderRadius: 8,
                marginTop: 12,
                marginBottom: 12
  }}
            >
              <div style={{ fontSize: 13, fontWeight: 900, color: "#6b7280" }}>
                {widget.title || `互动组件: ${widget.type}`}
              </div>
              {widget.description && (
                <div style={{ fontSize: 12, fontWeight: 700, color: "#9ca3af", marginTop: 4 }}>
                  {widget.description}
                </div>
              )}
            </div>
          );
      }
    } catch (e) {
      console.error("Error rendering widget:", e);
      return null;
    }
  };

  const processedContent = block.content;
  const widgetMap = new Map(block.widgets.map((w) => [w.marker, w]));

  const widgetPlaceholders: Array<{ marker: string; index: number }> = [];
  const regex = /\{\{([A-Za-z0-9_-]+)\}\}/g;
  let match;

  while ((match = regex.exec(block.content)) !== null) {
    widgetPlaceholders.push({
      marker: match[1],
      index: match.index
  });
  }

  const typeInfo = getTypeLabel(block.type);

  // 滚动进度检测（文本/图片内容）
  useEffect(() => {
    if (block.mediaType === "video" || !blockRef.current) return;

    let maxProgress = 0;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            // 根据可见比例更新进度
            const percentage = Math.floor(entry.intersectionRatio * 100);
            maxProgress = Math.max(maxProgress, percentage);
            setProgress(maxProgress);

            // 如果滚动到90%以上，直接标记为100%完成
            if (percentage >= 90) {
              setProgress(100);
            }
          }
        });
      },
      { threshold: [0, 0.25, 0.5, 0.75, 0.9, 1.0] }
    );

    observer.observe(blockRef.current);
    return () => observer.disconnect();
  }, [block.mediaType, setProgress]);

  return (
    <div
      ref={blockRef}
      style={{
        background: "#ffffff",
        border: "1px solid #e2e8f0",
        borderRadius: 12,
        marginBottom: 20,
        boxShadow: "0 2px 8px rgba(15, 23, 42, 0.06)",
        overflow: "hidden"
  }}
    >
      {/* 标题栏 */}
      <div
        style={{
          padding: "18px 20px",
          background: "#fafbfc",
          borderBottom: "1px solid #e2e8f0"
  }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <span
            style={{
              fontSize: 12,
              fontWeight: 900,
              color: typeInfo.color,
              padding: "6px 12px",
              background: typeInfo.bg,
              borderRadius: 6,
              display: "flex",
              alignItems: "center",
              gap: 4
  }}
          >
            <span>{typeInfo.icon}</span>
            <span>{typeInfo.text}</span>
          </span>
          {block.difficulty && (
            <span
              style={{
                fontSize: 11,
                fontWeight: 900,
                color: "#64748b",
                padding: "6px 10px",
                background: "#f1f5f9",
                borderRadius: 6
  }}
            >
              难度 {block.difficulty}/5
            </span>
          )}
          {block.estimatedMinutes && (
            <span
              style={{
                fontSize: 11,
                fontWeight: 800,
                color: "#64748b",
                padding: "6px 10px",
                background: "#f1f5f9",
                borderRadius: 6,
                display: "flex",
                alignItems: "center",
                gap: 3
  }}
            >
              <span>⏱️</span>
              <span>{block.estimatedMinutes}分钟</span>
            </span>
          )}
        </div>
        <div style={{ fontSize: 16, fontWeight: 900, color: "#0b1220" }}>
          {block.title}
        </div>
      </div>

      {/* 内容区域 - 始终展开 */}
      <div style={{ padding: 20 }}>
        {/* Media */}
        {block.mediaUrl && (
          <div style={{ marginBottom: 20 }}>
            {block.mediaType === "video" && (
              <video
                controls
                style={{ width: "100%", borderRadius: 8 }}
                src={block.mediaUrl}
                onTimeUpdate={(e) => {
                  const video = e.currentTarget;
                  if (video.duration > 0) {
                    const percentage = (video.currentTime / video.duration) * 100;
                    setProgress(Math.min(Math.floor(percentage), 100));
                  }
                }}
                onEnded={() => setProgress(100)}
              />
            )}
            {block.mediaType === "image" && (
              <img
                src={block.mediaUrl}
                alt={block.title}
                style={{ maxWidth: "100%", borderRadius: 8 }}
              />
            )}
            {block.mediaType === "audio" && (
              <audio controls style={{ width: "100%" }} src={block.mediaUrl} />
            )}
          </div>
        )}

        {/* Content with widgets */}
        <div
          style={{
            fontSize: 15,
            fontWeight: 700,
            color: "#374151",
            lineHeight: 1.8
  }}
          onClick={() => {
            // 互动组件点击检测
            if (block.widgets.length > 0 && progress < 50) {
              setProgress(50);
            }
          }}
        >
          {widgetPlaceholders.length > 0 ? (
            (() => {
              const parts: React.ReactNode[] = [];
              let lastIndex = 0;

              widgetPlaceholders.forEach(({ marker, index }, i) => {
                if (index > lastIndex) {
                  const textBefore = processedContent.substring(lastIndex, index);
                  parts.push(
                    <ReactMarkdown key={`text-${i}`} remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
                      {preprocessLatex(textBefore)}
                    </ReactMarkdown>
                  );
                }

                const widget = widgetMap.get(marker);
                if (widget) {
                  parts.push(<div key={`widget-${i}`}>{renderWidget(widget)}</div>);
                }

                lastIndex = index + marker.length + 4;
              });

              if (lastIndex < processedContent.length) {
                parts.push(
                  <ReactMarkdown key="text-final" remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
                    {preprocessLatex(processedContent.substring(lastIndex))}
                  </ReactMarkdown>
                );
              }

              return parts;
            })()
          ) : (
            <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>
              {preprocessLatex(block.content)}
            </ReactMarkdown>
          )}
        </div>
      </div>
    </div>
  );
}

function QuestionSetDisplay({
  questionSet,
  progress,
  setProgress,
  taskId,
  submissionId,
  onPracticeStart,
  practiceStarted,
  practiceTimer,
  formatTime,
  initialGlobalAttemptNumber
}: {
  questionSet: QuestionSet;
  progress: number;
  setProgress: (progress: number) => void;
  taskId?: string;
  submissionId?: string | null;
  onPracticeStart?: () => void;
  practiceStarted?: boolean;
  practiceTimer?: number;
  formatTime?: (seconds: number) => string;
  initialGlobalAttemptNumber?: number;
}) {
  const questionSetRef = useRef<HTMLDivElement>(null);
  // 列表模式的答案state: { [questionId]: answer }
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showAnswers, setShowAnswers] = useState<Record<string, boolean>>({});

  // 任务模式相关状态 - 改为全局尝试次数
  const [globalAttemptNumber, setGlobalAttemptNumber] = useState(initialGlobalAttemptNumber || 0); // 当前是第几次尝试 (0-2，共3次)
  const [attemptResults, setAttemptResults] = useState<Record<number, Record<string, { isCorrect: boolean; answer: string }>>>({});
  const [currentAttemptAnswers, setCurrentAttemptAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [showResults, setShowResults] = useState(false); // 是否显示本轮结果
  const [hasViewedAnswers, setHasViewedAnswers] = useState(false); // 是否已查看答案（查看后练习题关闭）
  const [showConfirmModal, setShowConfirmModal] = useState(false); // 显示确认弹窗

  // 收藏相关状态
  const [savedQuestionIds, setSavedQuestionIds] = useState<Set<string>>(new Set());
  const [savingQuestionId, setSavingQuestionId] = useState<string | null>(null);

  // 当从后端获取新的尝试次数时更新本地状态
  useEffect(() => {
    if (initialGlobalAttemptNumber !== undefined) {
      setGlobalAttemptNumber(initialGlobalAttemptNumber);
    }
  }, [initialGlobalAttemptNumber]);

  // 检查是否为任务模式（只要有taskId就是任务模式）
  const isTaskMode = !!taskId;

  // 提交本轮所有答案
  const submitAllAnswers = async () => {
    if (!taskId || !submissionId) return;
    if (globalAttemptNumber >= 3) {
      alert("已用完3次尝试机会");
      return;
    }

    if (hasViewedAnswers) {
      alert("已查看答案，练习题已关闭");
      return;
    }

    // 收集所有选择题和填空题
    const questionsToSubmit = questionSet.questions.filter(
      (qItem: any) => qItem.question.type === "choice" || qItem.question.type === "fill_blank"
    );

    // 检查是否所有题目都已作答
    const unanswered = questionsToSubmit.filter(
      (qItem: any) => !answers[qItem.id]
    );

    if (unanswered.length > 0) {
      alert(`还有 ${unanswered.length} 道题未作答，请完成所有题目后提交`);
      return;
    }

    setSubmitting(true);
    try {
      // 逐个提交每道题的答案
      const results: Record<string, { isCorrect: boolean; answer: string }> = {};

      for (const qItem of questionsToSubmit) {
        const answer = answers[qItem.id];
        const res = await fetch(`/api/student/tasks/${taskId}/practice`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            submissionId,
            questionId: qItem.question.id,
            answer
  })
  });

        const data = await res.json();
        if (data.ok) {
          results[qItem.id] = {
            isCorrect: data.isCorrect,
            answer
  };
        }
      }

      // 保存本轮结果
      const currentAttempt = globalAttemptNumber;
      setAttemptResults(prev => ({ ...prev, [currentAttempt]: results }));
      setShowResults(true);
      triggerStudentCelebration();
      setGlobalAttemptNumber(prev => prev + 1);

      // 滚动到顶部查看结果
      if (questionSetRef.current) {
        questionSetRef.current.scrollIntoView({ behavior: "smooth" });
      }

    } catch (error) {
      console.error("提交答案失败:", error);
      alert("提交失败,请重试");
    } finally {
      setSubmitting(false);
    }
  };

  // 开始下一轮尝试
  const startNextAttempt = () => {
    if (globalAttemptNumber >= 3) {
      alert("已用完所有尝试机会");
      return;
    }

    if (hasViewedAnswers) {
      alert("已查看答案，练习题已关闭");
      return;
    }

    // 清空当前答案，但保留历史结果
    setAnswers({});
    setShowAnswers({});
    setShowResults(false);

    // 滚动到题目顶部
    if (questionSetRef.current) {
      questionSetRef.current.scrollIntoView({ behavior: "smooth" });
    }
  };

  // 查看所有答案
  const viewAllAnswers = () => {
    if (globalAttemptNumber === 0) {
      alert("请至少提交一次后才能查看答案");
      return;
    }

    setShowConfirmModal(true);
  };

  // 确认查看答案
  const confirmViewAnswers = async () => {
    // 保存练习总时间到数据库
    if (taskId && submissionId && practiceTimer !== undefined) {
      try {
        await fetch(`/api/student/tasks/${taskId}/practice`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            submissionId,
            totalTime: practiceTimer, // 使用前端计时器的时间
          }),
        });
      } catch (error) {
        console.error("保存练习时间失败:", error);
      }
    }

    setHasViewedAnswers(true);
    setShowResults(false);
    setShowConfirmModal(false);

    // 显示所有题目的答案
    const allAnswersState: Record<string, boolean> = {};
    questionSet.questions.forEach((qItem: any) => {
      allAnswersState[qItem.id] = true;
    });
    setShowAnswers(allAnswersState);

    // 滚动到题目顶部
    if (questionSetRef.current) {
      questionSetRef.current.scrollIntoView({ behavior: "smooth" });
    }
  };

  // 收藏题目到复习题库
  const saveToReviewBank = async (qItem: QuestionSetQuestion, isCorrect: boolean) => {
    const q = qItem.question;
    setSavingQuestionId(qItem.id);
    try {
      const resp = await fetch("/api/student/review-bank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceType: "teacher_question",
          questionType: q.type,
          content: q.question,
          answer: q.correctAnswer || "",
          options: q.options ? JSON.parse(q.options) : null,
          originalQuestionId: q.id,
          difficulty: q.difficulty,
          wasCorrect: isCorrect,
        }),
      });

      const data = await resp.json();
      if (resp.ok && data.ok) {
        setSavedQuestionIds(prev => new Set(prev).add(qItem.id));
      } else {
        alert(data.error || "收藏失败");
      }
    } catch (err) {
      console.error("收藏失败:", err);
      alert("收藏失败");
    } finally {
      setSavingQuestionId(null);
    }
  };

  // 滚动进度检测
  useEffect(() => {
    if (!questionSetRef.current) return;

    let maxProgress = 0;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            // 根据可见比例更新进度
            const percentage = Math.floor(entry.intersectionRatio * 100);
            maxProgress = Math.max(maxProgress, percentage);
            setProgress(maxProgress);

            // 如果滚动到75%以上（题集通常很长），标记为100%完成
            if (percentage >= 75) {
              setProgress(100);
            }
          }
        });
      },
      { threshold: [0, 0.25, 0.5, 0.75, 0.9, 1.0] }
    );

    observer.observe(questionSetRef.current);
    return () => observer.disconnect();
  }, [setProgress]);

  // 如果是任务模式但未开始，显示开始按钮
  if (isTaskMode && !practiceStarted && onPracticeStart) {
    return (
      <div
        style={{
          background: "#ffffff",
          border: "2px solid #fbbf24",
          borderRadius: 12,
          marginBottom: 20,
          boxShadow: "0 4px 12px rgba(251, 191, 36, 0.15)",
          overflow: "hidden"
  }}
      >
        <div
          style={{
            background: "linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)",
            padding: "18px 24px"
  }}
        >
          <div style={{ fontSize: 17, fontWeight: 950, color: "#78350f" }}>
            {questionSet.name}
          </div>
          {questionSet.description && (
            <div style={{ fontSize: 14, fontWeight: 700, color: "#92400e", marginTop: 6 }}>
              {questionSet.description}
            </div>
          )}
        </div>
        <div style={{ padding: 40, textAlign: "center" }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>📝</div>
          <div style={{ fontSize: 18, fontWeight: 900, color: "#1e3a8a", marginBottom: 12 }}>
            准备开始练习
          </div>
          <div style={{ fontSize: 14, fontWeight: 700, color: "#475569", marginBottom: 24 }}>
            共 {questionSet.questions.length} 道题目，每题最多可尝试 3 次
          </div>
          <button
            onClick={onPracticeStart}
            style={{
              padding: "12px 32px",
              background: "linear-gradient(135deg, #1e3a8a 0%, #1e40af 100%)",
              color: "white",
              border: "none",
              borderRadius: 10,
              fontWeight: 900,
              cursor: "pointer",
              fontSize: 16,
              boxShadow: "0 4px 12px rgba(30, 58, 138, 0.3)"
  }}
          >
            开始练习
          </button>
        </div>
      </div>
    );
  }

  // 列表模式渲染
  return (
    <div
      ref={questionSetRef}
      style={{
        background: "#ffffff",
        border: "2px solid #fbbf24",
        borderRadius: 12,
        marginBottom: 20,
        boxShadow: "0 4px 12px rgba(251, 191, 36, 0.15)",
        overflow: "hidden"
  }}
    >
      {/* 标题栏 - 始终展开 */}
      <div
        style={{
          background: "linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)",
          padding: "18px 24px"
  }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
          <span
            style={{
              fontSize: 12,
              fontWeight: 950,
              color: "#92400e",
              padding: "6px 12px",
              background: "#fbbf24",
              borderRadius: 6,
              display: "flex",
              alignItems: "center",
              gap: 4
  }}
          >
            <span>❓</span>
            <span>练习题集</span>
          </span>
          <span
            style={{
              fontSize: 12,
              fontWeight: 800,
              color: "#92400e",
              padding: "6px 10px",
              background: "rgba(255, 255, 255, 0.7)",
              borderRadius: 6
  }}
          >
            共 {questionSet.questions.length} 道题
          </span>
          {/* 计时器显示 */}
          {isTaskMode && practiceStarted && practiceTimer !== undefined && formatTime && (
            <span
              style={{
                fontSize: 12,
                fontWeight: 950,
                color: "#065f46",
                padding: "6px 12px",
                background: "linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)",
                borderRadius: 6,
                display: "flex",
                alignItems: "center",
                gap: 4,
                border: "2px solid #10b981"
  }}
            >
              <span>⏱️</span>
              <span>{formatTime(practiceTimer)}</span>
            </span>
          )}
        </div>
        <div style={{ fontSize: 17, fontWeight: 950, color: "#78350f" }}>
          {questionSet.name}
        </div>
        {questionSet.description && (
          <div style={{ fontSize: 14, fontWeight: 700, color: "#92400e", marginTop: 6 }}>
            {questionSet.description}
          </div>
        )}
        {isTaskMode && (
          <div style={{ fontSize: 13, fontWeight: 900, color: "#92400e", marginTop: 8, display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 16 }}>⚠️</span>
            <span>选择题和填空题每题最多可尝试 3 次，简答题请在下方提交框完成</span>
          </div>
        )}
      </div>

      {/* Questions - 始终展开 */}
      <div style={{ padding: "20px 24px", display: "grid", gap: 14 }}>
        {questionSet.questions.map((qItem, idx) => {
          const q = qItem.question;
          const questionId = qItem.id;

          // 在任务模式下，如果查看了答案，使用历史答题记录
          let userAnswer: string = answers[questionId] || "";
          let isAnswered = showAnswers[questionId] || false;
          let submittedAnswer: string | null = null;
          let submittedIsCorrect = false;

          // 检查是否有提交记录（任务模式）
          if (isTaskMode && hasViewedAnswers && globalAttemptNumber > 0) {
            // 查找最近一次的提交记录
            for (let i = globalAttemptNumber - 1; i >= 0; i--) {
              const attemptResult = attemptResults[i];
              if (attemptResult && attemptResult[questionId]) {
                submittedAnswer = attemptResult[questionId].answer;
                submittedIsCorrect = attemptResult[questionId].isCorrect;
                isAnswered = true;
                userAnswer = submittedAnswer;
                break;
              }
            }
          }

          // 获取正确答案
          let correctAnswer = q.correctAnswer;
          if (q.type === "choice" && q.options) {
            try {
              const options = JSON.parse(q.options);
              const correctOpt = options.find((o: any) => o.isCorrect);
              if (correctOpt) correctAnswer = correctOpt.label;
            } catch (e) {}
          }

          const isCorrect = submittedAnswer !== null ? submittedIsCorrect : (userAnswer === correctAnswer);

          return (
            <div
              key={qItem.id}
              style={{
                padding: 18,
                background: "#fffbeb",
                border: "1px solid #fde68a",
                borderRadius: 10,
                boxShadow: "0 2px 4px rgba(251, 191, 36, 0.1)"
  }}
            >
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 900,
                  color: "#78350f",
                  marginBottom: 12,
                  lineHeight: 1.7
  }}
              >
                <span
                  style={{
                    display: "inline-block",
                    minWidth: 28,
                    fontWeight: 950,
                    color: "#92400e"
  }}
                >
                  {idx + 1}.
                </span>
                <div style={{ flex: 1, display: "inline-block", color: "#92400e", fontWeight: 700 }}>
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm, remarkMath]}
                    rehypePlugins={[rehypeKatex]}
                    components={{
                      p: ({ node, ...props }) => <span {...props} />,
                    }}
                  >
                    {preprocessLatex(q.question)}
                  </ReactMarkdown>
                </div>
              </div>

              {/* 简答题和计算题提示 */}
              {(q.type === "short_answer" || q.type === "calculation") && (
                <div
                  style={{
                    marginLeft: 28,
                    marginBottom: 12,
                    padding: "10px 14px",
                    background: "linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%)",
                    border: "2px solid #3b82f6",
                    borderRadius: 8,
                    display: "flex",
                    alignItems: "center",
                    gap: 8
  }}
                >
                  <span style={{ fontSize: 16 }}>📸</span>
                  <div style={{ fontSize: 13, fontWeight: 900, color: "#1e40af", lineHeight: 1.5 }}>
                    请将解答过程写在纸上，拍照后在页面下方的"提交作业"区域上传附件
                  </div>
                </div>
              )}

              {/* 选择题选项 */}
              {q.type === "choice" && (() => {
                if (!q.options) {
                  return (
                    <div style={{ marginLeft: 28, padding: 12, background: "#fee2e2", borderRadius: 8, color: "#991b1b" }}>
                      ⚠️ 选项数据缺失，请联系教师
                    </div>
                  );
                }

                try {
                  const options = JSON.parse(q.options);
                  if (!Array.isArray(options) || options.length === 0) {
                    return (
                      <div style={{ marginLeft: 28, padding: 12, background: "#fee2e2", borderRadius: 8, color: "#991b1b" }}>
                        ⚠️ 选项格式错误，请联系教师
                      </div>
                    );
                  }

                  return (
                    <div style={{ marginLeft: 28, display: "grid", gap: 10 }}>
                      {options.map((opt: any, optIdx: number) => {
                        const isSelected = userAnswer === opt.label;
                        const isThisCorrect = opt.isCorrect;

                        return (
                          <button
                            key={optIdx}
                            onClick={() => {
                              if (!isAnswered && !(isTaskMode && hasViewedAnswers)) {
                                setAnswers(prev => ({ ...prev, [questionId]: opt.label }));
                              }
                            }}
                            disabled={isAnswered || (isTaskMode && hasViewedAnswers)}
                            style={{
                              fontSize: 14,
                              fontWeight: 700,
                              color: isAnswered
                                ? (isThisCorrect ? "#065f46" : (isSelected ? "#991b1b" : "#92400e"))
                                : (isSelected ? "#ffffff" : "#92400e"),
                              padding: "10px 14px",
                              background: isAnswered
                                ? (isThisCorrect ? "linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)" : (isSelected ? "linear-gradient(135deg, #fee2e2 0%, #fecaca 100%)" : "rgba(255, 255, 255, 0.7)"))
                                : (isSelected ? "linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)" : "rgba(255, 255, 255, 0.7)"),
                              borderRadius: 8,
                              border: isAnswered
                                ? (isThisCorrect ? "2px solid #10b981" : (isSelected ? "2px solid #ef4444" : "1px solid rgba(251, 191, 36, 0.3)"))
                                : (isSelected ? "2px solid #f59e0b" : "1px solid rgba(251, 191, 36, 0.3)"),
                              cursor: isAnswered ? "not-allowed" : "pointer",
                              transition: "all 0.2s ease",
                              textAlign: "left"
  }}
                          >
                            <span style={{ fontWeight: 950, marginRight: 8 }}>{opt.label}.</span>
                            <ReactMarkdown
                              remarkPlugins={[remarkGfm, remarkMath]}
                              rehypePlugins={[rehypeKatex]}
                              components={{
                                p: ({ node, ...props }) => <span {...props} />,
                              }}
                            >
                              {preprocessLatex(opt.text || "")}
                            </ReactMarkdown>
                            {isAnswered && isThisCorrect && <span style={{ marginLeft: 8 }}>✓</span>}
                          </button>
                        );
                      })}
                    </div>
                  );
                } catch (e) {
                  console.error("选项解析错误:", e, "原始options:", q.options);
                  return (
                    <div style={{ marginLeft: 28, padding: 12, background: "#fee2e2", borderRadius: 8, color: "#991b1b" }}>
                      ⚠️ 选项解析失败，请联系教师
                    </div>
                  );
                }
              })()}

              {/* 填空题输入框 */}
              {q.type === "fill_blank" && (
                <div style={{ marginLeft: 28 }}>
                  <input
                    type="text"
                    value={userAnswer}
                    onChange={(e) => {
                      if (!isAnswered && !(isTaskMode && hasViewedAnswers)) {
                        setAnswers(prev => ({ ...prev, [questionId]: e.target.value }));
                      }
                    }}
                    disabled={isAnswered || (isTaskMode && hasViewedAnswers)}
                    placeholder="请输入答案"
                    style={{
                      width: "100%",
                      maxWidth: 400,
                      padding: "10px 14px",
                      fontSize: 14,
                      fontWeight: 700,
                      color: isAnswered ? (isCorrect ? "#065f46" : "#991b1b") : "#0b1220",
                      background: isAnswered
                        ? (isCorrect ? "linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)" : "linear-gradient(135deg, #fee2e2 0%, #fecaca 100%)")
                        : "#ffffff",
                      border: isAnswered
                        ? (isCorrect ? "2px solid #10b981" : "2px solid #ef4444")
                        : "2px solid #fbbf24",
                      borderRadius: 8,
                      outline: "none"
  }}
                  />
                </div>
              )}

              {/* 提交/查看答案按钮 - 仅在学习模式显示 */}
              {!isTaskMode && !isAnswered && (userAnswer || q.type === "short_answer" || q.type === "calculation" || q.type === "essay") && (
                <button
                  onClick={async () => {
                    // 学习模式：直接显示答案
                    setShowAnswers(prev => ({ ...prev, [questionId]: true }));
                  }}
                  style={{
                    marginTop: 12,
                    marginLeft: 28,
                    fontSize: 13,
                    fontWeight: 900,
                    color: "#ffffff",
                    padding: "8px 16px",
                    background: "linear-gradient(135deg, #3b82f6 0%, #1e3a8a 100%)",
                    border: "none",
                    borderRadius: 8,
                    cursor: "pointer",
                    boxShadow: "0 2px 8px rgba(59, 130, 246, 0.3)"
  }}
                >
                  查看答案
                </button>
              )}

              {/* 答案反馈 - 仅在学习模式或已查看答案时显示 */}
              {isAnswered && (!isTaskMode || hasViewedAnswers) && (
                <div style={{ marginTop: 12, marginLeft: 28 }}>
                  {/* 正确答案显示 */}
                  {(q.type === "essay" || q.type === "short_answer" || q.type === "calculation") ? (
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 900,
                        color: "#065f46",
                        marginBottom: 6
  }}
                    >
                      <div style={{ fontWeight: 950, color: "#1e40af", marginBottom: 4 }}>参考答案：</div>
                      <div style={{
                        padding: 12,
                        background: "rgba(255, 255, 255, 0.8)",
                        borderRadius: 6,
                        color: "#334155",
                        fontWeight: 700,
                        lineHeight: 1.6,
                        whiteSpace: "pre-wrap"
                      }}>
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm, remarkMath]}
                          rehypePlugins={[rehypeKatex]}
                        >
                          {preprocessLatex(correctAnswer || "暂无参考答案")}
                        </ReactMarkdown>
                      </div>
                    </div>
                  ) : (
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 900,
                        color: isCorrect ? "#065f46" : "#991b1b",
                        marginBottom: 6
  }}
                    >
                      {isCorrect ? (
                        "✓ 回答正确！"
                      ) : (
                        <>
                          ✗ 回答错误，正确答案：
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm, remarkMath]}
                            rehypePlugins={[rehypeKatex]}
                            components={{
                              p: ({ node, ...props }) => <span {...props} />,
                            }}
                          >
                            {preprocessLatex(correctAnswer || "")}
                          </ReactMarkdown>
                        </>
                      )}
                    </div>
                  )}

                  {/* 解析 */}
                  {q.explanation && q.type !== "essay" && q.type !== "short_answer" && q.type !== "calculation" && (
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 700,
                        color: "#92400e",
                        padding: 10,
                        background: "rgba(255, 255, 255, 0.7)",
                        borderRadius: 6,
                        marginTop: 6
  }}
                    >
                      <span style={{ fontWeight: 950 }}>解析：</span>
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm, remarkMath]}
                        rehypePlugins={[rehypeKatex]}
                      >
                        {preprocessLatex(q.explanation || "")}
                      </ReactMarkdown>
                    </div>
                  )}
                  {q.explanation && (q.type === "short_answer" || q.type === "calculation") && (
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 700,
                        color: "#92400e",
                        padding: 10,
                        background: "rgba(255, 255, 255, 0.7)",
                        borderRadius: 6,
                        marginTop: 8
  }}
                    >
                      <span style={{ fontWeight: 950 }}>解题思路：</span>
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm, remarkMath]}
                        rehypePlugins={[rehypeKatex]}
                      >
                        {preprocessLatex(q.explanation || "")}
                      </ReactMarkdown>
                    </div>
                  )}
                </div>
              )}

              {/* 难度标签和收藏按钮 */}
              <div
                style={{
                  marginTop: 12,
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 900,
                    color: "#92400e",
                    padding: "5px 10px",
                    background: "rgba(251, 191, 36, 0.25)",
                    borderRadius: 6,
                  }}
                >
                  难度 {q.difficulty}/5
                </div>
                {/* 收藏按钮 - 答案显示后才出现 */}
                {isAnswered && (
                  <button
                    onClick={() => saveToReviewBank(qItem, isCorrect)}
                    disabled={savedQuestionIds.has(qItem.id) || savingQuestionId === qItem.id}
                    style={{
                      padding: "4px 10px",
                      borderRadius: 6,
                      border: savedQuestionIds.has(qItem.id) ? "1px solid #93c5fd" : "1px solid #e2e8f0",
                      background: savedQuestionIds.has(qItem.id) ? "rgba(30, 58, 138, 0.08)" : "#fff",
                      color: savedQuestionIds.has(qItem.id) ? "#1e3a8a" : "#64748b",
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: savedQuestionIds.has(qItem.id) ? "default" : "pointer",
                    }}
                  >
                    {savingQuestionId === qItem.id ? "收藏中..." : savedQuestionIds.has(qItem.id) ? "已收藏" : "收藏到复习题库"}
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {/* 任务模式：统一提交按钮和结果显示 */}
        {isTaskMode && (
          <div style={{ marginTop: 32, paddingTop: 24, borderTop: "2px solid #e2e8f0" }}>
            {!showResults && !hasViewedAnswers ? (
              <div>
                {/* 答题进度提示 */}
                <div style={{
                  fontSize: 14,
                  fontWeight: 900,
                  color: "#334155",
                  marginBottom: 16
  }}>
                  {(() => {
                    const questionsToSubmit = questionSet.questions.filter(
                      (qItem: any) => qItem.question.type === "choice" || qItem.question.type === "fill_blank"
                    );
                    const answeredCount = questionsToSubmit.filter(
                      (qItem: any) => answers[qItem.id]
                    ).length;
                    return `已完成 ${answeredCount}/${questionsToSubmit.length} 题 | 当前第 ${globalAttemptNumber + 1}/3 次尝试`;
                  })()}
                </div>

                {/* 按钮组 */}
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                  {/* 提交全部答案按钮 */}
                  <button
                    onClick={submitAllAnswers}
                    disabled={submitting || globalAttemptNumber >= 3 || hasViewedAnswers}
                    style={{
                      fontSize: 15,
                      fontWeight: 900,
                      color: "#ffffff",
                      padding: "12px 24px",
                      background: submitting || globalAttemptNumber >= 3 || hasViewedAnswers
                        ? "#9ca3af"
                        : "linear-gradient(135deg, #10b981 0%, #059669 100%)",
                      border: "none",
                      borderRadius: 12,
                      cursor: submitting || globalAttemptNumber >= 3 || hasViewedAnswers ? "not-allowed" : "pointer",
                      boxShadow: "0 4px 12px rgba(16, 185, 129, 0.4)",
                      flex: 1,
                      minWidth: 200
  }}
                  >
                    {submitting ? "提交中..." : globalAttemptNumber >= 3 ? "已用完所有尝试机会" : hasViewedAnswers ? "练习题已关闭" : "提交全部答案"}
                  </button>

                  {/* 查看答案按钮 */}
                  <button
                    onClick={viewAllAnswers}
                    disabled={globalAttemptNumber === 0}
                    style={{
                      fontSize: 15,
                      fontWeight: 900,
                      color: "#ffffff",
                      padding: "12px 24px",
                      background: globalAttemptNumber === 0
                        ? "#9ca3af"
                        : "linear-gradient(135deg, #1e3a8a 0%, #1e40af 100%)",
                      border: "none",
                      borderRadius: 12,
                      cursor: globalAttemptNumber === 0 ? "not-allowed" : "pointer",
                      boxShadow: "0 4px 12px rgba(30, 58, 138, 0.4)",
                      flex: 1,
                      minWidth: 200
  }}
                  >
                    {globalAttemptNumber === 0 ? "至少提交一次后可查看" : "查看答案（查看后练习题关闭）"}
                  </button>
                </div>
              </div>
            ) : hasViewedAnswers ? (
              <div style={{
                fontSize: 15,
                fontWeight: 900,
                color: "#1e3a8a",
                padding: 20,
                background: "linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%)",
                border: "2px solid #3b82f6",
                borderRadius: 12,
                textAlign: "center"
  }}>
                已查看答案，请向上滚动查看每道题的正确答案
              </div>
            ) : showResults ? (
              <div>
                {/* 结果显示 */}
                <div style={{
                  fontSize: 16,
                  fontWeight: 900,
                  color: "#0b1220",
                  marginBottom: 20
  }}>
                  第 {globalAttemptNumber} 次尝试结果
                </div>

                {/* 统计摘要 */}
                {(() => {
                  const currentResults = attemptResults[globalAttemptNumber - 1];
                  if (!currentResults) return null;

                  const total = Object.keys(currentResults).length;
                  const correct = Object.values(currentResults).filter(r => r.isCorrect).length;
                  const incorrect = total - correct;
                  const percentage = total > 0 ? Math.round((correct / total) * 100) : 0;

                  return (
                    <div style={{
                      padding: 20,
                      marginBottom: 24,
                      background: "linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)",
                      border: "2px solid #0ea5e9",
                      borderRadius: 12
  }}>
                      <div style={{
                        fontSize: 15,
                        fontWeight: 900,
                        color: "#0c4a6e",
                        marginBottom: 16
  }}>
                        本次答题统计
                      </div>

                      <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                        {/* 正确数 */}
                        <div style={{
                          flex: 1,
                          minWidth: 120,
                          padding: 12,
                          background: "linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)",
                          border: "2px solid #10b981",
                          borderRadius: 8
  }}>
                          <div style={{ fontSize: 13, fontWeight: 700, color: "#065f46", marginBottom: 4 }}>
                            正确
                          </div>
                          <div style={{ fontSize: 24, fontWeight: 950, color: "#047857" }}>
                            {correct}
                          </div>
                        </div>

                        {/* 错误数 */}
                        <div style={{
                          flex: 1,
                          minWidth: 120,
                          padding: 12,
                          background: "linear-gradient(135deg, #fee2e2 0%, #fecaca 100%)",
                          border: "2px solid #ef4444",
                          borderRadius: 8
  }}>
                          <div style={{ fontSize: 13, fontWeight: 700, color: "#991b1b", marginBottom: 4 }}>
                            错误
                          </div>
                          <div style={{ fontSize: 24, fontWeight: 950, color: "#b91c1c" }}>
                            {incorrect}
                          </div>
                        </div>

                        {/* 正确率 */}
                        <div style={{
                          flex: 1,
                          minWidth: 120,
                          padding: 12,
                          background: "linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%)",
                          border: "2px solid #3b82f6",
                          borderRadius: 8
  }}>
                          <div style={{ fontSize: 13, fontWeight: 700, color: "#1e3a8a", marginBottom: 4 }}>
                            正确率
                          </div>
                          <div style={{ fontSize: 24, fontWeight: 950, color: "#1e40af" }}>
                            {percentage}%
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* 题目结果列表 - 按原始顺序显示所有题目 */}
                <div style={{ marginBottom: 24 }}>
                  {questionSet.questions.map((qItem: any, idx: number) => {
                      const q = qItem.question;
                      const result = attemptResults[globalAttemptNumber - 1]?.[qItem.id];

                      // 简答题显示"答案略"
                      if (q.type === "essay") {
                        return (
                          <div
                            key={qItem.id}
                            style={{
                              padding: 16,
                              marginBottom: 12,
                              background: "linear-gradient(135deg, #e0e7ff 0%, #c7d2fe 100%)",
                              border: "2px solid #818cf8",
                              borderRadius: 12
  }}
                          >
                            <div style={{ fontSize: 14, fontWeight: 900, color: "#0b1220", marginBottom: 8 }}>
                              题目 {idx + 1}: {q.question.substring(0, 50)}...
                            </div>
                            <div style={{ fontSize: 13, fontWeight: 700, color: "#3730a3" }}>
                              答案略
                            </div>
                          </div>
                        );
                      }

                      // 选择题和填空题显示结果
                      if (!result) return null;

                      return (
                        <div
                          key={qItem.id}
                          style={{
                            padding: 16,
                            marginBottom: 12,
                            background: result.isCorrect
                              ? "linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)"
                              : "linear-gradient(135deg, #fee2e2 0%, #fecaca 100%)",
                            border: result.isCorrect ? "2px solid #10b981" : "2px solid #ef4444",
                            borderRadius: 12
  }}
                        >
                          <div style={{ fontSize: 14, fontWeight: 900, color: "#0b1220", marginBottom: 8 }}>
                            题目 {idx + 1}: {q.question.substring(0, 50)}...
                          </div>
                          <div style={{ fontSize: 13, fontWeight: 700, color: result.isCorrect ? "#065f46" : "#991b1b" }}>
                            {result.isCorrect ? "✓ 回答正确" : `✗ 回答错误 - 你的答案: ${result.answer}`}
                          </div>
                        </div>
                      );
                    })}
                </div>

                {/* 按钮组 */}
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                  {/* 重试按钮 */}
                  {globalAttemptNumber < 3 && (
                    <button
                      onClick={startNextAttempt}
                      style={{
                        fontSize: 15,
                        fontWeight: 900,
                        color: "#ffffff",
                        padding: "12px 24px",
                        background: "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)",
                        border: "none",
                        borderRadius: 12,
                        cursor: "pointer",
                        boxShadow: "0 4px 12px rgba(59, 130, 246, 0.4)",
                        flex: 1,
                        minWidth: 200
  }}
                    >
                      开始第 {globalAttemptNumber + 1}/3 次尝试
                    </button>
                  )}

                  {/* 查看答案按钮 */}
                  <button
                    onClick={viewAllAnswers}
                    style={{
                      fontSize: 15,
                      fontWeight: 900,
                      color: "#ffffff",
                      padding: "12px 24px",
                      background: "linear-gradient(135deg, #1e3a8a 0%, #1e40af 100%)",
                      border: "none",
                      borderRadius: 12,
                      cursor: "pointer",
                      boxShadow: "0 4px 12px rgba(30, 58, 138, 0.4)",
                      flex: 1,
                      minWidth: 200
  }}
                  >
                    查看答案（查看后练习题关闭）
                  </button>

                  {globalAttemptNumber >= 3 && (
                    <div style={{
                      fontSize: 14,
                      fontWeight: 900,
                      color: "#991b1b",
                      padding: 16,
                      background: "linear-gradient(135deg, #fee2e2 0%, #fecaca 100%)",
                      border: "2px solid #ef4444",
                      borderRadius: 12,
                      textAlign: "center",
                      flex: "1 1 100%"
  }}>
                      已用完所有3次尝试机会
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        )}

        {/* 确认查看答案弹窗 */}
        {showConfirmModal && (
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
              zIndex: 1000
  }}
            onClick={() => setShowConfirmModal(false)}
          >
            <div
              style={{
                background: "white",
                borderRadius: 16,
                padding: 32,
                maxWidth: 500,
                width: "90%",
                boxShadow: "0 8px 32px rgba(0, 0, 0, 0.2)"
  }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ fontSize: 24, fontWeight: 950, color: "#1e3a8a", marginBottom: 16 }}>
                查看答案后练习题关闭
              </div>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#64748b", lineHeight: 1.7, marginBottom: 24 }}>
                确定要查看吗？
              </div>

              <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
                <button
                  onClick={() => setShowConfirmModal(false)}
                  style={{
                    padding: "10px 20px",
                    background: "#e2e8f0",
                    color: "#475569",
                    border: "none",
                    borderRadius: 10,
                    fontWeight: 900,
                    cursor: "pointer",
                    fontSize: 14
  }}
                >
                  取消
                </button>
                <button
                  onClick={confirmViewAnswers}
                  style={{
                    padding: "10px 20px",
                    background: "linear-gradient(135deg, #1e3a8a 0%, #1e40af 100%)",
                    color: "white",
                    border: "none",
                    borderRadius: 10,
                    fontWeight: 900,
                    cursor: "pointer",
                    fontSize: 14,
                    boxShadow: "0 2px 8px rgba(30, 58, 138, 0.3)"
  }}
                >
                  确定
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
