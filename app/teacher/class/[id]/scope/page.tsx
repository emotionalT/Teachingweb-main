"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

type SectionWithInfo = {
  id: string;
  name: string;
  moduleId: string;
  moduleName: string;
  courseId: string;
  courseName: string;
  subject: string | null;
};

type Course = {
  id: string;
  name: string;
  subject: string | null;
  modules: Module[];
};

type Module = {
  id: string;
  name: string;
  sections: Section[];
};

type Section = {
  id: string;
  name: string;
  description: string | null;
};

function groupSectionsByCourseAndModule(sections: SectionWithInfo[]) {
  const grouped: Record<string, {
    courseName: string;
    courseId: string;
    subject: string | null;
    modules: Record<string, {
      moduleName: string;
      moduleId: string;
      sections: SectionWithInfo[];
    }>;
  }> = {};

  for (const section of sections) {
    if (!grouped[section.courseId]) {
      grouped[section.courseId] = {
        courseName: section.courseName,
        courseId: section.courseId,
        subject: section.subject,
        modules: {}
      };
    }
    if (!grouped[section.courseId].modules[section.moduleId]) {
      grouped[section.courseId].modules[section.moduleId] = {
        moduleName: section.moduleName,
        moduleId: section.moduleId,
        sections: []
      };
    }
    grouped[section.courseId].modules[section.moduleId].sections.push(section);
  }

  return grouped;
}

function getSubjectClass(subject: string | null): string {
  if (!subject) return "default";
  const s = subject.toLowerCase();
  if (s.includes("数学")) return "math";
  if (s.includes("语文")) return "chinese";
  if (s.includes("英语")) return "english";
  if (s.includes("物理")) return "physics";
  return "default";
}

export default function ScopeManagementPage() {
  const params = useParams<{ id: string }>();
  const classId = params?.id;

  const [loading, setLoading] = useState(true);
  const [operating, setOperating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [currentSections, setCurrentSections] = useState<SectionWithInfo[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [subjectFilter, setSubjectFilter] = useState<string>("");

  useEffect(() => {
    if (!classId) return;
    loadData();
  }, [classId]);

  async function loadData() {
    setLoading(true);
    setError(null);

    try {
      const [scopeRes, coursesRes] = await Promise.all([
        fetch(`/api/teacher/classes/${classId}/scope`),
        fetch(`/api/courses/with-sections`)
      ]);

      const scopeData = await scopeRes.json();
      const coursesData = await coursesRes.json();

      if (scopeRes.ok && scopeData.ok) {
        setCurrentSections(scopeData.sections || []);
      }

      if (coursesRes.ok && coursesData.ok) {
        setCourses(coursesData.courses || []);
      }
    } catch (err) {
      setError("加载数据失败");
    } finally {
      setLoading(false);
    }
  }

  async function handleAdd(sectionIds: string[]) {
    if (sectionIds.length === 0) return;

    setOperating(true);
    setError(null);

    try {
      const res = await fetch(`/api/teacher/classes/${classId}/scope/add`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sectionIds }),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        setError(data.error || "添加失败");
        return;
      }

      setCurrentSections(data.sections);
      setSuccess("已添加");
      setTimeout(() => setSuccess(null), 2000);
    } catch (err) {
      setError("添加失败");
    } finally {
      setOperating(false);
    }
  }

  async function handleRemove(sectionId: string) {
    setOperating(true);
    setError(null);

    try {
      const res = await fetch(`/api/teacher/classes/${classId}/scope/remove`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sectionIds: [sectionId] }),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        setError(data.error || "移除失败");
        return;
      }

      setCurrentSections(data.sections);
      setSuccess("已移除");
      setTimeout(() => setSuccess(null), 2000);
    } catch (err) {
      setError("移除失败");
    } finally {
      setOperating(false);
    }
  }

  function handleAddModule(module: Module) {
    const currentIds = new Set(currentSections.map(s => s.id));
    const newSectionIds = module.sections.filter(s => !currentIds.has(s.id)).map(s => s.id);
    if (newSectionIds.length > 0) {
      handleAdd(newSectionIds);
    }
  }

  function isModuleFullyAdded(module: Module): boolean {
    if (module.sections.length === 0) return false;
    const currentIds = new Set(currentSections.map(s => s.id));
    return module.sections.every(s => currentIds.has(s.id));
  }

  function isModulePartiallyAdded(module: Module): boolean {
    const currentIds = new Set(currentSections.map(s => s.id));
    const addedCount = module.sections.filter(s => currentIds.has(s.id)).length;
    return addedCount > 0 && addedCount < module.sections.length;
  }

  const uniqueSubjects = Array.from(new Set(courses.map(c => c.subject).filter(Boolean))) as string[];
  const filteredCourses = subjectFilter
    ? courses.filter(c => c.subject === subjectFilter)
    : courses;
  const currentSectionIds = new Set(currentSections.map(s => s.id));
  const groupedCurrentSections = groupSectionsByCourseAndModule(currentSections);

  if (loading) {
    return (
      <div className="cd-ranking-empty">加载中...</div>
    );
  }

  return (
    <div>
      {/* 返回链接 */}
      <Link href={`/teacher/class/${classId}/settings`} className="cd-back-link">
        <svg viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6" /></svg>
        返回设置
      </Link>

      {/* 页面头部 */}
      <div className="sc-page-header">
        <h1 className="sc-page-title">学习范围管理</h1>
        <p className="sc-page-desc">配置自学模式下学生可以访问的章节</p>
      </div>

      {/* Messages */}
      {error && <div className="sc-message error">{error}</div>}
      {success && <div className="sc-message success">{success}</div>}

      {/* 双面板布局 */}
      <div className="sc-scope-grid">
        {/* 左面板：当前学习范围 */}
        <div className="sc-panel">
          <div className="sc-panel-header">
            <span className="sc-panel-title">当前学习范围</span>
            <span className="sc-panel-count">共 {currentSections.length} 个章节</span>
          </div>
          <div className="sc-panel-body">
            {currentSections.length === 0 ? (
              <div className="cd-ranking-empty">尚未配置学习范围</div>
            ) : (
              Object.values(groupedCurrentSections).map(course => (
                <div key={course.courseId} className="sc-course">
                  <div className="sc-course-header">
                    {course.courseName}
                    {course.subject && (
                      <span className={`sc-scope-tag ${getSubjectClass(course.subject)}`}>
                        {course.subject}
                      </span>
                    )}
                  </div>

                  {Object.values(course.modules).map(module => (
                    <div key={module.moduleId}>
                      <div className="sc-chapter">{module.moduleName}</div>
                      {module.sections.map(section => (
                        <div key={section.id} className="sc-lesson">
                          <span className="sc-lesson-name">{section.name}</span>
                          <button
                            className="sc-remove-tag"
                            onClick={() => handleRemove(section.id)}
                            disabled={operating}
                          >
                            移除
                          </button>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ))
            )}
          </div>
        </div>

        {/* 右面板：添加章节 */}
        <div className="sc-panel">
          <div className="sc-panel-header">
            <span className="sc-panel-title">添加章节</span>
            {uniqueSubjects.length > 0 && (
              <select
                className="sc-subject-filter"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
              >
                <option value="">全部科目</option>
                {uniqueSubjects.map(subject => (
                  <option key={subject} value={subject}>{subject}</option>
                ))}
              </select>
            )}
          </div>
          <div className="sc-panel-body">
            {filteredCourses.length === 0 ? (
              <div className="cd-ranking-empty">
                {subjectFilter ? "该科目下暂无课程" : "暂无可用课程，请先在课程库中创建课程。"}
              </div>
            ) : (
              filteredCourses.map(course => (
                <div key={course.id} className="sc-course">
                  <div className="sc-course-header">
                    {course.name}
                    {course.subject && (
                      <span className={`sc-scope-tag ${getSubjectClass(course.subject)}`}>
                        {course.subject}
                      </span>
                    )}
                  </div>

                  {(course.modules || []).map(module => {
                    const fullyAdded = isModuleFullyAdded(module);
                    const partiallyAdded = isModulePartiallyAdded(module);

                    return (
                      <div key={module.id}>
                        <div className="sc-chapter" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <input
                            type="checkbox"
                            className="sc-scope-cb"
                            checked={fullyAdded}
                            disabled={fullyAdded || module.sections.length === 0 || operating}
                            ref={(el) => {
                              if (el) el.indeterminate = partiallyAdded;
                            }}
                            onChange={() => handleAddModule(module)}
                          />
                          {module.name}（{module.sections.length} 个章节）
                          {fullyAdded && (
                            <span className="sc-added-tag" style={{ marginLeft: 6 }}>已全部添加</span>
                          )}
                        </div>

                        {module.sections.map(section => {
                          const isAdded = currentSectionIds.has(section.id);
                          return (
                            <div key={section.id} className="sc-lesson">
                              <input
                                type="checkbox"
                                className="sc-scope-cb"
                                checked={isAdded}
                                disabled={isAdded || operating}
                                onChange={() => handleAdd([section.id])}
                              />
                              <span className="sc-lesson-name">{section.name}</span>
                              {isAdded && <span className="sc-added-tag">已添加</span>}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
