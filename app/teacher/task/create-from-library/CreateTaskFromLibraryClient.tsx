"use client";

import React, { useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { ROLE_COLORS, COMMON_COLORS } from "@/lib/colors";
import { SUBJECTS } from "@/lib/subjects";

type ContentBlock = {
  id: string;
  title: string;
  type: string;
  order: number;
};

type QuestionSet = {
  id: string;
  name: string;
  type: string;
  _count: { questions: number };
};

// 基本章节信息（列表用）
type SectionBasic = {
  id: string;
  name: string;
  description: string | null;
  learningGoals: string;
  estimatedMinutes: number;
  order: number;
  _count: { contentBlocks: number; questionSets: number };
};

// 完整章节信息（选中后加载）
type SectionFull = {
  id: string;
  name: string;
  description: string | null;
  learningGoals: string;
  estimatedMinutes: number;
  order: number;
  contentBlocks: ContentBlock[];
  questionSets: QuestionSet[];
};

type ModuleWithSections = {
  id: string;
  name: string;
  description: string | null;
  order: number;
  sections: SectionBasic[];
};

// 课程基本信息（初始加载）
type CourseBasic = {
  id: string;
  name: string;
  subject: string;
  description: string | null;
  order: number;
  _count: { modules: number };
};

type Student = {
  id: string;
  email: string;
  name: string | null;
};

type Class = {
  id: string;
  name: string;
  students: Student[];
};

type Props = {
  courses: CourseBasic[];
  classes: Class[];
  teacherId: string;
};

type SelectedSection = {
  sectionId: string;
  sectionName: string;
  courseName: string;
  moduleName: string;
  section: SectionFull;
};

type SelectedQuestionSetInfo = {
  id: string;
  name: string;
  type: string;
  questionCount: number;
};

export default function CreateTaskFromLibraryClient({
  courses,
  classes,
  teacherId,
}: Props) {
  const router = useRouter();
  const THEME = ROLE_COLORS.TASK_TEACHER;
  const COLORS = COMMON_COLORS;

  // 三步流程状态
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: 选择内容
  const [selectedSubject, setSelectedSubject] = useState<string>(SUBJECTS[0]); // 默认语文
  const [selectedSection, setSelectedSection] = useState<SelectedSection | null>(null);
  const [selectedQuestionSetIds, setSelectedQuestionSetIds] = useState<Set<string>>(new Set());
  const [expandedCourses, setExpandedCourses] = useState<Set<string>>(
    new Set()
  );
  const [expandedModules, setExpandedModules] = useState<Set<string>>(
    new Set()
  );
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set()
  );

  // 动态加载的数据缓存
  const [courseModules, setCourseModules] = useState<Record<string, ModuleWithSections[]>>({});
  const [sectionDetails, setSectionDetails] = useState<Record<string, SectionFull>>({});
  const [loadingCourses, setLoadingCourses] = useState<Set<string>>(new Set());
  const [loadingSections, setLoadingSections] = useState<Set<string>>(new Set());

  // Step 2: 预览（当前MVP直接显示选中的section信息）

  // Step 3: 配置任务
  const [taskTitle, setTaskTitle] = useState("");
  const [taskSubject, setTaskSubject] = useState<string>(SUBJECTS[0]); // 默认语文
  const [taskType, setTaskType] = useState("课程");
  const [taskDescription, setTaskDescription] = useState("");
  const [requireSubmission, setRequireSubmission] = useState(false);
  const [assignmentRequirement, setAssignmentRequirement] = useState("");
  const [dueDateInput, setDueDateInput] = useState("");
  const [maxScore, setMaxScore] = useState("100");
  const [noScore, setNoScore] = useState(false);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [selectedClassId, setSelectedClassId] = useState("");

  // 状态管理
  const [submitting, setSubmitting] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  // 加载课程的模块列表
  const loadCourseModules = useCallback(async (courseId: string) => {
    if (courseModules[courseId] || loadingCourses.has(courseId)) return;

    setLoadingCourses(prev => new Set(prev).add(courseId));
    try {
      const res = await fetch(`/api/courses/${courseId}/modules`);
      const data = await res.json();
      if (data.ok) {
        setCourseModules(prev => ({ ...prev, [courseId]: data.modules }));
      }
    } catch (e) {
      console.error("加载模块失败", e);
    } finally {
      setLoadingCourses(prev => {
        const next = new Set(prev);
        next.delete(courseId);
        return next;
      });
    }
  }, [courseModules, loadingCourses]);

  // 加载章节详情（内容块和题集）
  const loadSectionDetails = useCallback(async (sectionId: string) => {
    if (sectionDetails[sectionId] || loadingSections.has(sectionId)) return;

    setLoadingSections(prev => new Set(prev).add(sectionId));
    try {
      const res = await fetch(`/api/sections/${sectionId}/details`);
      const data = await res.json();
      if (data.ok) {
        setSectionDetails(prev => ({ ...prev, [sectionId]: data.section }));
      }
    } catch (e) {
      console.error("加载章节详情失败", e);
    } finally {
      setLoadingSections(prev => {
        const next = new Set(prev);
        next.delete(sectionId);
        return next;
      });
    }
  }, [sectionDetails, loadingSections]);

  const TYPE_OPTIONS = [
    "课程",
    "作业",
    "练习",
    "测验",
    "考试",
    "阅读",
    "讨论",
    "交流",
    "拓展",
    "实验",
  ];

  // 切换课程展开状态（同时加载模块）
  const toggleCourse = (courseId: string) => {
    const isExpanded = expandedCourses.has(courseId);
    if (!isExpanded) {
      // 展开时加载模块
      loadCourseModules(courseId);
    }
    setExpandedCourses((prev) => {
      const next = new Set(prev);
      if (next.has(courseId)) {
        next.delete(courseId);
      } else {
        next.add(courseId);
      }
      return next;
    });
  };

  // 切换模块展开状态
  const toggleModule = (moduleId: string) => {
    setExpandedModules((prev) => {
      const next = new Set(prev);
      if (next.has(moduleId)) {
        next.delete(moduleId);
      } else {
        next.add(moduleId);
      }
      return next;
    });
  };

  // 切换小节展开状态（用于显示题集）
  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(sectionId)) {
        next.delete(sectionId);
      } else {
        next.add(sectionId);
      }
      return next;
    });
  };

  // 选择小节（异步加载详情）
  const selectSection = async (
    sectionBasic: SectionBasic,
    moduleName: string,
    courseName: string
  ) => {
    // 如果选择不同的小节，清空已选题集
    if (selectedSection?.sectionId !== sectionBasic.id) {
      setSelectedQuestionSetIds(new Set());
    }

    // 加载章节详情
    await loadSectionDetails(sectionBasic.id);

    // 从缓存获取完整信息
    const fullSection = sectionDetails[sectionBasic.id];
    if (fullSection) {
      setSelectedSection({
        sectionId: fullSection.id,
        sectionName: fullSection.name,
        courseName,
        moduleName,
        section: fullSection,
      });
    } else {
      // 如果缓存还没有，使用基本信息先显示
      setSelectedSection({
        sectionId: sectionBasic.id,
        sectionName: sectionBasic.name,
        courseName,
        moduleName,
        section: {
          ...sectionBasic,
          contentBlocks: [],
          questionSets: [],
        },
      });
    }

    // 自动展开该小节以显示题集
    setExpandedSections((prev) => {
      const next = new Set(prev);
      next.add(sectionBasic.id);
      return next;
    });
  };

  // 当章节详情加载完成后，更新 selectedSection
  React.useEffect(() => {
    if (selectedSection && sectionDetails[selectedSection.sectionId]) {
      const fullSection = sectionDetails[selectedSection.sectionId];
      setSelectedSection(prev => prev ? {
        ...prev,
        section: fullSection,
      } : null);
    }
  }, [sectionDetails, selectedSection?.sectionId]);

  // 切换题集选择（多选）
  const toggleQuestionSet = (qsId: string) => {
    setSelectedQuestionSetIds((prev) => {
      const next = new Set(prev);
      if (next.has(qsId)) {
        next.delete(qsId);
      } else {
        next.add(qsId);
      }
      return next;
    });
  };

  // 全选/取消全选题集
  const toggleAllQuestionSets = () => {
    if (!selectedSection) return;
    const allQsIds = selectedSection.section.questionSets.map((qs) => qs.id);
    // 使用 length > 0 避免 every() 对空数组返回 true 的问题
    const allSelected = allQsIds.length > 0 && allQsIds.every((id) => selectedQuestionSetIds.has(id));
    if (allSelected) {
      setSelectedQuestionSetIds(new Set());
    } else {
      setSelectedQuestionSetIds(new Set(allQsIds));
    }
  };

  // 获取选中的题集信息列表
  const selectedQuestionSets = useMemo((): SelectedQuestionSetInfo[] => {
    if (!selectedSection) return [];
    return selectedSection.section.questionSets
      .filter((qs) => selectedQuestionSetIds.has(qs.id))
      .map((qs) => ({
        id: qs.id,
        name: qs.name,
        type: qs.type,
        questionCount: qs._count?.questions || 0,
      }));
  }, [selectedSection, selectedQuestionSetIds]);

  // 所有学生列表（用于step 3）
  const allStudents = useMemo(() => {
    const students: Student[] = [];
    classes.forEach((cls) => {
      students.push(...cls.students);
    });
    // 去重
    const seen = new Set<string>();
    return students.filter((s) => {
      if (seen.has(s.id)) return false;
      seen.add(s.id);
      return true;
    });
  }, [classes]);

  // 切换班级选择
  const toggleClassSelection = (classId: string) => {
    const cls = classes.find((c) => c.id === classId);
    if (!cls) return;

    const classStudentIds = cls.students.map((s) => s.id);
    // 空班级：点击不会有实际效果，但允许点击操作
    // 使用 length > 0 避免 every() 对空数组返回 true 的问题
    const allSelected = classStudentIds.length > 0 && classStudentIds.every((id) =>
      selectedStudentIds.includes(id)
    );

    if (allSelected) {
      // 取消选择整个班级
      setSelectedStudentIds((prev) =>
        prev.filter((id) => !classStudentIds.includes(id))
      );
    } else {
      // 选择整个班级
      setSelectedStudentIds((prev) => {
        const next = [...prev];
        classStudentIds.forEach((id) => {
          if (!next.includes(id)) {
            next.push(id);
          }
        });
        return next;
      });
    }
  };

  // 切换学生选择
  const toggleStudentSelection = (studentId: string) => {
    setSelectedStudentIds((prev) => {
      if (prev.includes(studentId)) {
        return prev.filter((id) => id !== studentId);
      } else {
        return [...prev, studentId];
      }
    });
  };

  // 提交创建任务
  const handleSubmit = async () => {
    if (!selectedSection) {
      setErrMsg("请选择小节");
      return;
    }
    if (!taskTitle.trim()) {
      setErrMsg("请填写任务标题");
      return;
    }
    if (requireSubmission && !assignmentRequirement.trim()) {
      setErrMsg("请填写作业要求");
      return;
    }
    if (selectedStudentIds.length === 0) {
      setErrMsg("请至少选择一个学生");
      return;
    }

    setSubmitting(true);
    setErrMsg(null);
    setOkMsg(null);

    try {
      const dueISO = dueDateInput
        ? new Date(dueDateInput).toISOString()
        : null;
      const maxScoreNum = noScore ? 0 : parseFloat(maxScore) || 100;

      const taskRes = await fetch("/api/teacher/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: taskTitle.trim(),
          subject: taskSubject.trim(),
          type: taskType.trim(),
          dueDate: dueISO,
          maxScore: maxScoreNum,
          description: taskDescription.trim() || null,
          requireSubmission,
          assignmentRequirement: requireSubmission ? assignmentRequirement.trim() || null : null,
          content: null,
          resources: null,
          createdBy: teacherId,
        }),
      });

      if (!taskRes.ok) {
        const text = await taskRes.text();
        throw new Error(
          `创建任务失败：${taskRes.status} ${taskRes.statusText}\n${text || "(empty)"}`
        );
      }

      const taskData = await taskRes.json();
      const taskId = taskData.task?.id;

      if (!taskId) {
        throw new Error("创建任务成功但未返回任务ID");
      }

      const refBody: Record<string, string | string[]> = {
        taskId,
        teacherId,
        sectionId: selectedSection.sectionId,
      };
      // 如果有选中的题集，添加题集ID列表
      if (selectedQuestionSetIds.size > 0) {
        refBody.questionSetIds = Array.from(selectedQuestionSetIds);
      }

      const refRes = await fetch("/api/teacher/task-references", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(refBody),
      });

      if (!refRes.ok) {
        const text = await refRes.text();
        throw new Error(
          `创建引用失败：${refRes.status} ${refRes.statusText}\n${text || "(empty)"}`
        );
      }

      const assignRes = await fetch(`/api/teacher/tasks/${taskId}/assignments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentIds: selectedStudentIds,
        }),
      });

      if (!assignRes.ok) {
        const text = await assignRes.text();
        throw new Error(
          `分配任务失败：${assignRes.status} ${assignRes.statusText}\n${text || "(empty)"}`
        );
      }

      setOkMsg("任务创建成功！");
      setTimeout(() => {
        router.push("/teacher/task/manage");
      }, 1500);
    } catch (e: any) {
      setErrMsg(e?.message ?? "创建失败");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        padding: 20,
        minHeight: "100vh",
        background: COLORS.pageBackground,
      }}
    >
      {/* 标题和步骤指示器 */}
      <div
        style={{
          marginBottom: 24,
          background: "white",
          borderRadius: 16,
          padding: 20,
          border: `1px solid ${COLORS.border}`,
        }}
      >
        <div
          style={{
            fontSize: 20,
            fontWeight: 950,
            color: COLORS.textStrong,
            marginBottom: 16,
          }}
        >
          从课程库创建任务
        </div>

        {/* 步骤指示器 */}
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          {[1, 2, 3].map((s) => (
            <React.Fragment key={s}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  flex: 1,
                }}
              >
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: "50%",
                    background:
                      step >= s ? THEME.primary : COLORS.inputBorder,
                    color: step >= s ? "white" : COLORS.textMuted,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: 900,
                    fontSize: 14,
                  }}
                >
                  {s}
                </div>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 900,
                    color:
                      step >= s ? COLORS.textStrong : COLORS.textMuted,
                  }}
                >
                  {s === 1
                    ? "选择内容"
                    : s === 2
                    ? "预览内容"
                    : "配置任务"}
                </div>
              </div>
              {s < 3 && (
                <div
                  style={{
                    width: 60,
                    height: 2,
                    background:
                      step > s ? THEME.primary : COLORS.inputBorder,
                  }}
                />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* 错误和成功提示 */}
      {(errMsg || okMsg) && (
        <div
          style={{
            padding: "14px 18px",
            borderRadius: 12,
            marginBottom: 16,
            background: errMsg ? COLORS.error.bg : COLORS.success.bg,
            border: `2px solid ${errMsg ? COLORS.error.border : COLORS.success.border}`,
            color: errMsg ? "#991b1b" : "#166534",
            fontSize: 13,
            fontWeight: 900,
            whiteSpace: "pre-wrap",
          }}
        >
          {errMsg || okMsg}
        </div>
      )}

      {/* Step 1: 选择内容 */}
      {step === 1 && (
        <div
          style={{
            background: "white",
            borderRadius: 16,
            padding: 20,
            border: `1px solid ${COLORS.border}`,
          }}
        >
          <div
            style={{
              fontSize: 16,
              fontWeight: 900,
              color: COLORS.textStrong,
              marginBottom: 16,
            }}
          >
            第一步：选择小节
          </div>

          {/* 科目筛选 */}
          <div
            style={{
              display: "flex",
              gap: 8,
              flexWrap: "wrap",
              marginBottom: 16,
            }}
          >
            {SUBJECTS.map((subject) => (
              <button
                key={subject}
                onClick={() => setSelectedSubject(subject)}
                style={{
                  padding: "8px 16px",
                  borderRadius: 10,
                  border:
                    selectedSubject === subject
                      ? `2px solid ${THEME.primary}`
                      : `1px solid ${COLORS.border}`,
                  background:
                    selectedSubject === subject ? THEME.primarySoft15 : "#ffffff",
                  color:
                    selectedSubject === subject ? THEME.primary : COLORS.textMuted,
                  fontWeight: 950,
                  cursor: "pointer",
                  fontSize: 13,
                }}
              >
                {subject}
              </button>
            ))}
          </div>

          {/* 课程库树形列表 */}
          <div style={{ display: "grid", gap: 12 }}>
            {courses.filter((course) => course.subject === selectedSubject).map((course) => (
              <div key={course.id}>
                {/* 课程 */}
                <div
                  onClick={() => toggleCourse(course.id)}
                  style={{
                    padding: "12px 16px",
                    background: expandedCourses.has(course.id)
                      ? THEME.primarySoft15
                      : "#f9fafb",
                    border: `2px solid ${expandedCourses.has(course.id) ? THEME.primary : COLORS.border}`,
                    borderRadius: 12,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <div style={{ fontSize: 16, fontWeight: 900 }}>
                    {loadingCourses.has(course.id) ? "⏳" : expandedCourses.has(course.id) ? "▼" : "▶"}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div
                      style={{
                        fontSize: 15,
                        fontWeight: 900,
                        color: COLORS.textStrong,
                      }}
                    >
                      {course.name}
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: COLORS.textMuted,
                        marginTop: 2,
                      }}
                    >
                      {course.subject} · {course._count.modules} 个模块
                    </div>
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 900 }}>
                    {loadingCourses.has(course.id) ? "⏳" : expandedCourses.has(course.id) ? "▼" : "▶"}
                  </div>
                </div>

                {/* 模块列表（动态加载） */}
                {expandedCourses.has(course.id) && courseModules[course.id] && (
                  <div style={{ marginLeft: 24, marginTop: 8 }}>
                    {courseModules[course.id].map((module) => (
                      <div key={module.id} style={{ marginBottom: 8 }}>
                        {/* 模块 */}
                        <div
                          onClick={() => toggleModule(module.id)}
                          style={{
                            padding: "10px 14px",
                            background: expandedModules.has(module.id)
                              ? THEME.primarySoft15
                              : "white",
                            border: `1px solid ${expandedModules.has(module.id) ? THEME.primarySoft30 : COLORS.border}`,
                            borderRadius: 10,
                            cursor: "pointer",
                            display: "flex",
                            alignItems: "center",
                            gap: 10,
                          }}
                        >
                          <div style={{ fontSize: 14, fontWeight: 900 }}>
                            {expandedModules.has(module.id) ? "▼" : "▶"}
                          </div>
                          <div style={{ flex: 1 }}>
                            <div
                              style={{
                                fontSize: 14,
                                fontWeight: 900,
                                color: COLORS.textStrong,
                              }}
                            >
                              {module.name}
                            </div>
                            <div
                              style={{
                                fontSize: 11,
                                fontWeight: 700,
                                color: COLORS.textMuted,
                                marginTop: 2,
                              }}
                            >
                              {module.sections.length} 个小节
                            </div>
                          </div>
                          <div style={{ fontSize: 11, fontWeight: 900 }}>
                            {expandedModules.has(module.id) ? "▼" : "▶"}
                          </div>
                        </div>

                        {/* 小节列表 */}
                        {expandedModules.has(module.id) && (
                          <div style={{ marginLeft: 20, marginTop: 6 }}>
                            {module.sections.map((section) => {
                              const isSectionSelected =
                                selectedSection?.sectionId === section.id;
                              const loadedSection = sectionDetails[section.id];
                              const questionSets = loadedSection?.questionSets || [];
                              const hasQuestionSets = section._count.questionSets > 0;
                              const isExpanded = expandedSections.has(section.id);
                              const isLoading = loadingSections.has(section.id);
                              // 计算该小节中已选题集数量
                              const selectedQsCount = isSectionSelected && loadedSection
                                ? questionSets.filter((qs) => selectedQuestionSetIds.has(qs.id)).length
                                : 0;
                              return (
                                <div key={section.id} style={{ marginBottom: 4 }}>
                                  <div
                                    style={{
                                      padding: "10px 12px",
                                      background: isSectionSelected
                                        ? THEME.primary
                                        : "white",
                                      border: `1px solid ${isSectionSelected ? THEME.primary : COLORS.border}`,
                                      borderRadius: 8,
                                      display: "flex",
                                      alignItems: "center",
                                      gap: 8,
                                    }}
                                  >
                                    {/* 展开题集按钮 */}
                                    {hasQuestionSets && (
                                      <div
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          toggleSection(section.id);
                                        }}
                                        style={{
                                          cursor: "pointer",
                                          fontSize: 12,
                                          fontWeight: 900,
                                          color: isSectionSelected ? "white" : COLORS.textMuted,
                                          padding: "2px 4px",
                                        }}
                                      >
                                        {isLoading ? "⏳" : isExpanded ? "▼" : "▶"}
                                      </div>
                                    )}
                                    {/* 小节选择区域 */}
                                    <div
                                      onClick={() =>
                                        selectSection(
                                          section,
                                          module.name,
                                          course.name
                                        )
                                      }
                                      style={{
                                        flex: 1,
                                        cursor: "pointer",
                                      }}
                                    >
                                      <div
                                        style={{
                                          fontSize: 13,
                                          fontWeight: 900,
                                          color: isSectionSelected
                                            ? "white"
                                            : COLORS.textStrong,
                                        }}
                                      >
                                        {section.name}
                                        {isLoading && " (加载中...)"}
                                      </div>
                                      <div
                                        style={{
                                          fontSize: 11,
                                          fontWeight: 700,
                                          color: isSectionSelected
                                            ? "rgba(255,255,255,0.9)"
                                            : COLORS.textMuted,
                                          marginTop: 2,
                                        }}
                                      >
                                        {section._count.contentBlocks} 个内容块（全选） ·{" "}
                                        {section._count.questionSets} 个题集
                                        {isSectionSelected && selectedQsCount > 0 && ` (已选${selectedQsCount}个)`}
                                        {" "}· {section.estimatedMinutes || 0} 分钟
                                      </div>
                                    </div>
                                  </div>

                                  {/* 题集列表（多选） */}
                                  {hasQuestionSets && isExpanded && isSectionSelected && (
                                    <div style={{ marginLeft: 24, marginTop: 4 }}>
                                      {/* 全选/取消全选按钮 */}
                                      <div
                                        onClick={toggleAllQuestionSets}
                                        style={{
                                          padding: "6px 12px",
                                          background: "#f3f4f6",
                                          border: `1px solid ${COLORS.border}`,
                                          borderRadius: 6,
                                          cursor: "pointer",
                                          marginBottom: 6,
                                          fontSize: 11,
                                          fontWeight: 800,
                                          color: COLORS.textMuted,
                                        }}
                                      >
                                        {questionSets.length > 0 && questionSets.every((qs) => selectedQuestionSetIds.has(qs.id))
                                          ? "取消全选题集"
                                          : "全选题集"}
                                      </div>
                                      {questionSets.map((qs) => {
                                        const isQsSelected = selectedQuestionSetIds.has(qs.id);
                                        return (
                                          <div
                                            key={qs.id}
                                            onClick={() => toggleQuestionSet(qs.id)}
                                            style={{
                                              padding: "8px 12px",
                                              background: isQsSelected
                                                ? "#f59e0b"
                                                : "#fffbeb",
                                              border: `1px solid ${isQsSelected ? "#f59e0b" : "#fef3c7"}`,
                                              borderRadius: 6,
                                              cursor: "pointer",
                                              marginBottom: 4,
                                              display: "flex",
                                              alignItems: "center",
                                              gap: 8,
                                            }}
                                          >
                                            <input
                                              type="checkbox"
                                              checked={isQsSelected}
                                              onChange={() => {}}
                                              style={{
                                                width: 14,
                                                height: 14,
                                                cursor: "pointer",
                                              }}
                                            />
                                            <div style={{ flex: 1 }}>
                                              <div
                                                style={{
                                                  fontSize: 12,
                                                  fontWeight: 900,
                                                  color: isQsSelected ? "white" : COLORS.textStrong,
                                                }}
                                              >
                                                {qs.name}
                                              </div>
                                              <div
                                                style={{
                                                  fontSize: 10,
                                                  fontWeight: 700,
                                                  color: isQsSelected ? "rgba(255,255,255,0.9)" : COLORS.textMuted,
                                                  marginTop: 2,
                                                }}
                                              >
                                                {qs.type === "flash_quiz" ? "闪测" : qs.type === "practice" ? "练习" : qs.type === "exam" ? "考试" : qs.type} · {qs._count?.questions || 0} 道题
                                              </div>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* 下一步按钮 */}
          <div
            style={{
              marginTop: 20,
              display: "flex",
              justifyContent: "flex-end",
            }}
          >
            <button
              disabled={!selectedSection}
              onClick={() => setStep(2)}
              style={{
                height: 44,
                padding: "0 24px",
                borderRadius: 12,
                border: "none",
                background: selectedSection
                  ? THEME.primary
                  : COLORS.inputBorder,
                color: "white",
                cursor: selectedSection ? "pointer" : "not-allowed",
                fontWeight: 900,
                fontSize: 14,
              }}
            >
              下一步：预览内容
            </button>
          </div>
        </div>
      )}

      {/* Step 2: 预览内容 */}
      {step === 2 && selectedSection && (
        <div
          style={{
            background: "white",
            borderRadius: 16,
            padding: 20,
            border: `1px solid ${COLORS.border}`,
          }}
        >
          <div
            style={{
              fontSize: 16,
              fontWeight: 900,
              color: COLORS.textStrong,
              marginBottom: 16,
            }}
          >
            第二步：预览选中内容
          </div>

          {/* 面包屑导航 */}
          <div
            style={{
              padding: 12,
              background: THEME.primarySoft15,
              borderRadius: 10,
              fontSize: 12,
              fontWeight: 800,
              color: THEME.primary,
              marginBottom: 16,
            }}
          >
            {selectedSection.courseName} → {selectedSection.moduleName} →{" "}
            {selectedSection.sectionName}
          </div>

          {/* 小节信息 */}
          <div
            style={{
              border: `1px solid ${COLORS.border}`,
              borderRadius: 12,
              padding: 16,
              marginBottom: 16,
            }}
          >
            <div
              style={{
                fontSize: 15,
                fontWeight: 900,
                color: COLORS.textStrong,
                marginBottom: 8,
              }}
            >
              {selectedSection.section.name}
            </div>
            {selectedSection.section.description && (
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: COLORS.text,
                  marginBottom: 12,
                }}
              >
                {selectedSection.section.description}
              </div>
            )}

            <div
              style={{
                display: "grid",
                gap: 8,
                fontSize: 12,
                fontWeight: 800,
                color: COLORS.textMuted,
              }}
            >
              <div>
                学习目标：
                {JSON.parse(selectedSection.section.learningGoals).join("、")}
              </div>
              <div>
                预计用时：{selectedSection.section.estimatedMinutes} 分钟
              </div>
            </div>
          </div>

          {/* 内容块列表（全选） */}
          {selectedSection.section.contentBlocks.length > 0 && (
            <div style={{ marginBottom: 16 }}>
              <div
                style={{
                  fontSize: 14,
                  fontWeight: 900,
                  color: COLORS.textStrong,
                  marginBottom: 8,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                内容块（{selectedSection.section.contentBlocks.length}）
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: COLORS.textMuted,
                    background: "#f3f4f6",
                    padding: "2px 8px",
                    borderRadius: 4,
                  }}
                >
                  全部包含
                </span>
              </div>
              <div style={{ display: "grid", gap: 6 }}>
                {selectedSection.section.contentBlocks.map((block) => (
                  <div
                    key={block.id}
                    style={{
                      padding: "8px 12px",
                      background: "#f9fafb",
                      border: `1px solid ${COLORS.border}`,
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 800,
                      color: COLORS.text,
                    }}
                  >
                    {block.order}. {block.title}{" "}
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: COLORS.textMuted,
                      }}
                    >
                      ({block.type})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 已选题集列表 */}
          <div style={{ marginBottom: 16 }}>
            <div
              style={{
                fontSize: 14,
                fontWeight: 900,
                color: COLORS.textStrong,
                marginBottom: 8,
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              题集
              {selectedQuestionSets.length > 0 ? (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: "#f59e0b",
                    background: "#fffbeb",
                    padding: "2px 8px",
                    borderRadius: 4,
                  }}
                >
                  已选 {selectedQuestionSets.length} 个
                </span>
              ) : (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: COLORS.textMuted,
                    background: "#f3f4f6",
                    padding: "2px 8px",
                    borderRadius: 4,
                  }}
                >
                  未选择
                </span>
              )}
            </div>
            {selectedQuestionSets.length > 0 ? (
              <div style={{ display: "grid", gap: 6 }}>
                {selectedQuestionSets.map((qs) => (
                  <div
                    key={qs.id}
                    style={{
                      padding: "8px 12px",
                      background: "#fffbeb",
                      border: `1px solid #fef3c7`,
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 800,
                      color: COLORS.text,
                    }}
                  >
                    {qs.name}{" "}
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: COLORS.textMuted,
                      }}
                    >
                      ({qs.type === "flash_quiz" ? "闪测" : qs.type === "practice" ? "练习" : qs.type === "exam" ? "考试" : qs.type} · {qs.questionCount} 道题)
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div
                style={{
                  padding: "12px 16px",
                  background: "#f9fafb",
                  border: `1px solid ${COLORS.border}`,
                  borderRadius: 8,
                  fontSize: 12,
                  fontWeight: 700,
                  color: COLORS.textMuted,
                  textAlign: "center",
                }}
              >
                未选择任何题集，任务将只包含内容块
              </div>
            )}
          </div>

          {/* 导航按钮 */}
          <div
            style={{
              marginTop: 20,
              display: "flex",
              justifyContent: "space-between",
            }}
          >
            <button
              onClick={() => setStep(1)}
              style={{
                height: 44,
                padding: "0 24px",
                borderRadius: 12,
                border: `2px solid ${COLORS.border}`,
                background: "white",
                color: COLORS.text,
                cursor: "pointer",
                fontWeight: 900,
                fontSize: 14,
              }}
            >
              上一步
            </button>
            <button
              onClick={() => setStep(3)}
              style={{
                height: 44,
                padding: "0 24px",
                borderRadius: 12,
                border: "none",
                background: THEME.primary,
                color: "white",
                cursor: "pointer",
                fontWeight: 900,
                fontSize: 14,
              }}
            >
              下一步：配置任务
            </button>
          </div>
        </div>
      )}

      {/* Step 3: 配置任务 */}
      {step === 3 && selectedSection && (
        <div
          style={{
            background: "white",
            borderRadius: 16,
            padding: 20,
            border: `1px solid ${COLORS.border}`,
          }}
        >
          <div
            style={{
              fontSize: 16,
              fontWeight: 900,
              color: COLORS.textStrong,
              marginBottom: 16,
            }}
          >
            第三步：配置任务
          </div>

          {/* 任务基本信息 */}
          <div style={{ display: "grid", gap: 16 }}>
            {/* 标题 */}
            <div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 900,
                  color: COLORS.textMuted,
                  marginBottom: 6,
                }}
              >
                任务标题 *
              </div>
              <input
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="例如：一次函数基础学习"
                style={{
                  width: "100%",
                  height: 40,
                  borderRadius: 10,
                  border: `1px solid ${COLORS.inputBorder}`,
                  padding: "0 12px",
                  fontSize: 14,
                  fontWeight: 800,
                }}
              />
            </div>

            {/* 学科和类型 */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 900,
                    color: COLORS.textMuted,
                    marginBottom: 6,
                  }}
                >
                  学科
                </div>
                <select
                  value={taskSubject}
                  onChange={(e) => setTaskSubject(e.target.value)}
                  style={{
                    width: "100%",
                    height: 40,
                    borderRadius: 10,
                    border: `1px solid ${COLORS.inputBorder}`,
                    padding: "0 12px",
                    fontSize: 14,
                    fontWeight: 900,
                    background: "white",
                  }}
                >
                  {SUBJECTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 900,
                    color: COLORS.textMuted,
                    marginBottom: 6,
                  }}
                >
                  类型
                </div>
                <select
                  value={taskType}
                  onChange={(e) => setTaskType(e.target.value)}
                  style={{
                    width: "100%",
                    height: 40,
                    borderRadius: 10,
                    border: `1px solid ${COLORS.inputBorder}`,
                    padding: "0 12px",
                    fontSize: 14,
                    fontWeight: 900,
                    background: "white",
                  }}
                >
                  {TYPE_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 截止时间和总分 */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 900,
                    color: COLORS.textMuted,
                    marginBottom: 6,
                  }}
                >
                  截止时间（可选）
                </div>
                <input
                  type="datetime-local"
                  value={dueDateInput}
                  onChange={(e) => setDueDateInput(e.target.value)}
                  style={{
                    width: "100%",
                    height: 40,
                    borderRadius: 10,
                    border: `1px solid ${COLORS.inputBorder}`,
                    padding: "0 12px",
                    fontSize: 14,
                    fontWeight: 800,
                  }}
                />
              </div>

              <div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    marginBottom: 6,
                  }}
                >
                  <div
                    style={{
                      fontSize: 12,
                      fontWeight: 900,
                      color: COLORS.textMuted,
                    }}
                  >
                    总分
                  </div>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      cursor: "pointer",
                      fontSize: 12,
                      fontWeight: 800,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={noScore}
                      onChange={(e) => {
                        setNoScore(e.target.checked);
                        if (e.target.checked) setMaxScore("0");
                        else setMaxScore("100");
                      }}
                      style={{ width: 14, height: 14, cursor: "pointer" }}
                    />
                    无总分
                  </label>
                </div>
                <input
                  type="number"
                  value={maxScore}
                  onChange={(e) => setMaxScore(e.target.value)}
                  disabled={noScore}
                  placeholder="100"
                  style={{
                    width: "100%",
                    height: 40,
                    borderRadius: 10,
                    border: `1px solid ${COLORS.inputBorder}`,
                    padding: "0 12px",
                    fontSize: 14,
                    fontWeight: 800,
                    opacity: noScore ? 0.5 : 1,
                    cursor: noScore ? "not-allowed" : "text",
                  }}
                />
              </div>
            </div>

            {/* 任务描述 */}
            <div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 900,
                  color: COLORS.textMuted,
                  marginBottom: 6,
                }}
              >
                任务描述（可选）
              </div>
              <textarea
                value={taskDescription}
                onChange={(e) => setTaskDescription(e.target.value)}
                rows={3}
                placeholder="给学生的说明..."
                style={{
                  width: "100%",
                  borderRadius: 10,
                  border: `1px solid ${COLORS.inputBorder}`,
                  padding: 10,
                  fontSize: 13,
                  fontWeight: 700,
                  resize: "vertical",
                }}
              />
            </div>

            <div>
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 13,
                  fontWeight: 900,
                  color: COLORS.text,
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={requireSubmission}
                  onChange={(e) => {
                    setRequireSubmission(e.target.checked);
                    if (!e.target.checked) setAssignmentRequirement("");
                  }}
                  style={{ width: 14, height: 14, cursor: "pointer" }}
                />
                需要学生提交作业
              </label>
            </div>

            {requireSubmission && (
              <div>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 900,
                    color: COLORS.textMuted,
                    marginBottom: 6,
                  }}
                >
                  作业要求（支持 Markdown）
                </div>
                <textarea
                  value={assignmentRequirement}
                  onChange={(e) => setAssignmentRequirement(e.target.value)}
                  rows={5}
                  placeholder="例如：\n1. 上传手写过程\n2. 标注关键步骤\n3. 写出最终结论"
                  style={{
                    width: "100%",
                    borderRadius: 10,
                    border: `1px solid ${COLORS.inputBorder}`,
                    padding: 10,
                    fontSize: 13,
                    fontWeight: 700,
                    lineHeight: 1.6,
                    resize: "vertical",
                  }}
                />
              </div>
            )}

            {/* 选择学生 */}
            <div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 900,
                  color: COLORS.textMuted,
                  marginBottom: 8,
                }}
              >
                分配给学生 * （已选 {selectedStudentIds.length} 人）
              </div>

              <div
                style={{
                  border: `1px solid ${COLORS.border}`,
                  borderRadius: 12,
                  padding: 12,
                  maxHeight: 300,
                  overflow: "auto",
                }}
              >
                {classes.map((cls) => {
                  const classStudentIds = cls.students.map((s) => s.id);
                  // 空班级不算"全选"，避免 every() 对空数组返回 true 的问题
                  const allSelected = classStudentIds.length > 0 && classStudentIds.every((id) =>
                    selectedStudentIds.includes(id)
                  );
                  const someSelected = classStudentIds.some((id) =>
                    selectedStudentIds.includes(id)
                  );

                  return (
                    <div key={cls.id} style={{ marginBottom: 12 }}>
                      {/* 班级名称 */}
                      <div
                        onClick={() => toggleClassSelection(cls.id)}
                        style={{
                          padding: "8px 12px",
                          background: allSelected
                            ? THEME.primarySoft15
                            : "white",
                          border: `2px solid ${allSelected ? THEME.primary : COLORS.border}`,
                          borderRadius: 8,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          marginBottom: 6,
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={allSelected}
                          onChange={() => {}}
                          style={{
                            width: 16,
                            height: 16,
                            cursor: "pointer",
                          }}
                        />
                        <div
                          style={{
                            fontSize: 13,
                            fontWeight: 900,
                            color: allSelected
                              ? THEME.primary
                              : COLORS.textStrong,
                          }}
                        >
                          {cls.name} ({cls.students.length}人)
                        </div>
                      </div>

                      {/* 学生列表 */}
                      {someSelected && (
                        <div style={{ paddingLeft: 32 }}>
                          {cls.students.map((student) => {
                            const isSelected =
                              selectedStudentIds.includes(student.id);
                            return (
                              <div
                                key={student.id}
                                onClick={() =>
                                  toggleStudentSelection(student.id)
                                }
                                style={{
                                  padding: "6px 10px",
                                  background: isSelected
                                    ? THEME.primarySoft15
                                    : "white",
                                  border: `1px solid ${isSelected ? THEME.primarySoft30 : COLORS.border}`,
                                  borderRadius: 6,
                                  cursor: "pointer",
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 8,
                                  marginBottom: 4,
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => {}}
                                  style={{
                                    width: 14,
                                    height: 14,
                                    cursor: "pointer",
                                  }}
                                />
                                <div style={{ flex: 1 }}>
                                  <div
                                    style={{
                                      fontSize: 12,
                                      fontWeight: 900,
                                      color: COLORS.textStrong,
                                    }}
                                  >
                                    {student.name || student.email}
                                  </div>
                                  {student.name && (
                                    <div
                                      style={{
                                        fontSize: 10,
                                        fontWeight: 700,
                                        color: COLORS.textMuted,
                                      }}
                                    >
                                      {student.email}
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 导航按钮 */}
          <div
            style={{
              marginTop: 20,
              display: "flex",
              justifyContent: "space-between",
            }}
          >
            <button
              onClick={() => setStep(2)}
              style={{
                height: 44,
                padding: "0 24px",
                borderRadius: 12,
                border: `2px solid ${COLORS.border}`,
                background: "white",
                color: COLORS.text,
                cursor: "pointer",
                fontWeight: 900,
                fontSize: 14,
              }}
            >
              上一步
            </button>
            <button
              disabled={submitting || !taskTitle.trim() || selectedStudentIds.length === 0}
              onClick={handleSubmit}
              style={{
                height: 44,
                padding: "0 24px",
                borderRadius: 12,
                border: "none",
                background:
                  submitting || !taskTitle.trim() || selectedStudentIds.length === 0
                    ? COLORS.inputBorder
                    : THEME.primary,
                color: "white",
                cursor:
                  submitting || !taskTitle.trim() || selectedStudentIds.length === 0
                    ? "not-allowed"
                    : "pointer",
                fontWeight: 900,
                fontSize: 14,
              }}
            >
              {submitting ? "创建中..." : "创建任务"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
