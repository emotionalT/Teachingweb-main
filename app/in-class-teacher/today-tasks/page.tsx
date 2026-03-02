"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface ContentBlock {
  id: string;
  type: string;
  content: string;
  order: number;
}

interface SubmissionDetail {
  id: string;
  status: string;
  score: number | null;
  feedback: string | null;
  content: string | null;
  textContent: string | null;
  answerText: string | null;
  attachments: { name: string; url: string; mimetype?: string; size?: number }[];
  submittedAt: string;
  gradedAt: string | null;
}

interface TaskSourceInfo {
  type: "custom" | "section" | "contentBlock" | "questionSet";
  sectionId?: string;
  sectionTitle?: string;
  courseId?: string;
  courseTitle?: string;
  contentBlockId?: string;
  contentBlockTitle?: string;
  questionSetId?: string;
  questionSetTitle?: string;
}

interface TaskInfo {
  id: string;
  title: string;
  subject: string;
  dueDate: string | null;
  maxScore: number;
  description: string | null;
  contentBlocks: ContentBlock[];
  createdAt: string;
  submission?: SubmissionDetail | null;
  source?: TaskSourceInfo | null;
}

interface StudentWithTasks {
  student: {
    id: string;
    name: string | null;
    email: string;
  };
  tasks: TaskInfo[];
}

export default function TodayTasksPage() {
  const [studentsWithTasks, setStudentsWithTasks] = useState<StudentWithTasks[]>([]);
  const [tasksList, setTasksList] = useState<TaskInfo[]>([]);
  const [date, setDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"by-student" | "by-task">("by-student");
  const [expandedTask, setExpandedTask] = useState<string | null>(null);
  const [expandedSubmission, setExpandedSubmission] = useState<string | null>(null);

  useEffect(() => {
    fetchTodayTasks();
  }, []);

  const fetchTodayTasks = async () => {
    try {
      const res = await fetch("/api/in-class-teacher/today-tasks");
      const data = await res.json();
      if (data.ok) {
        setStudentsWithTasks(data.studentsWithTasks || []);
        setTasksList(data.tasksList || []);
        setDate(data.date);
      }
    } catch (error) {
      console.error("Failed to fetch today tasks:", error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusLabel = (submission: SubmissionDetail | null | undefined) => {
    if (!submission) {
      return { text: "未提交", color: "#B91C1C", bg: "#FEF2F2" };
    }
    if (submission.status === "graded") {
      return { text: `已批改 ${submission.score !== null ? submission.score + "分" : ""}`, color: "#8F9779", bg: "rgba(143, 151, 121, 0.1)" };
    }
    return { text: "已提交", color: "#E5B151", bg: "rgba(229, 177, 81, 0.1)" };
  };

  const renderTaskSource = (source: TaskSourceInfo | null | undefined) => {
    if (!source || source.type === "custom") {
      return (
        <span style={{
          padding: "2px 8px",
          background: "var(--panel-2)",
          borderRadius: 4,
          fontSize: 10,
          fontWeight: 700,
          color: "var(--muted)",
        }}>
          自建任务
        </span>
      );
    }

    if (source.type === "section") {
      // 链接到小节详情页
      const sectionLink = source.sectionId
        ? `/in-class-teacher/course-library/sections/${source.sectionId}`
        : source.courseId
          ? `/in-class-teacher/course-library/${source.courseId}`
          : null;

      return (
        <Link
          href={sectionLink || "/in-class-teacher/course-library"}
          onClick={(e) => e.stopPropagation()}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            flexWrap: "wrap",
            textDecoration: "none",
            cursor: "pointer",
          }}
        >
          <span style={{
            padding: "2px 8px",
            background: "rgba(83, 66, 91, 0.1)",
            borderRadius: 4,
            fontSize: 10,
            fontWeight: 700,
            color: "#53425B",
          }}>
            课程库
          </span>
          {source.courseTitle && (
            <span style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)" }}>
              {source.courseTitle}
            </span>
          )}
          {source.sectionTitle && (
            <>
              <span style={{ color: "var(--border)" }}>/</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: "#53425B", textDecoration: "underline" }}>
                {source.sectionTitle}
              </span>
            </>
          )}
        </Link>
      );
    }

    if (source.type === "contentBlock") {
      // 链接到小节详情页（内容块在小节中）
      const sectionLink = source.sectionId
        ? `/in-class-teacher/course-library/sections/${source.sectionId}`
        : source.courseId
          ? `/in-class-teacher/course-library/${source.courseId}`
          : null;

      return (
        <Link
          href={sectionLink || "/in-class-teacher/course-library"}
          onClick={(e) => e.stopPropagation()}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            flexWrap: "wrap",
            textDecoration: "none",
            cursor: "pointer",
          }}
        >
          <span style={{
            padding: "2px 8px",
            background: "rgba(83, 66, 91, 0.1)",
            borderRadius: 4,
            fontSize: 10,
            fontWeight: 700,
            color: "#53425B",
          }}>
            课程库
          </span>
          {source.courseTitle && (
            <span style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)" }}>
              {source.courseTitle}
            </span>
          )}
          {source.sectionTitle && (
            <>
              <span style={{ color: "var(--border)" }}>/</span>
              <span style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)" }}>
                {source.sectionTitle}
              </span>
            </>
          )}
          {source.contentBlockTitle && (
            <>
              <span style={{ color: "var(--border)" }}>/</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: "#53425B", textDecoration: "underline" }}>
                {source.contentBlockTitle}
              </span>
            </>
          )}
        </Link>
      );
    }

    if (source.type === "questionSet") {
      // 链接到题集详情页
      const questionSetLink = source.questionSetId
        ? `/in-class-teacher/course-library/question-sets/${source.questionSetId}`
        : "/in-class-teacher/course-library";

      return (
        <Link
          href={questionSetLink}
          onClick={(e) => e.stopPropagation()}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            textDecoration: "none",
            cursor: "pointer",
          }}
        >
          <span style={{
            padding: "2px 8px",
            background: "rgba(143, 151, 121, 0.15)",
            borderRadius: 4,
            fontSize: 10,
            fontWeight: 700,
            color: "#6B7355",
          }}>
            题库
          </span>
          {source.questionSetTitle && (
            <span style={{ fontSize: 11, fontWeight: 700, color: "#6B7355", textDecoration: "underline" }}>
              {source.questionSetTitle}
            </span>
          )}
        </Link>
      );
    }

    return null;
  };

  const renderContentBlock = (block: ContentBlock) => {
    if (block.type === "text") {
      return (
        <div
          key={block.id}
          style={{ fontSize: 13, fontWeight: 600, color: "var(--text)", lineHeight: 1.7 }}
          dangerouslySetInnerHTML={{ __html: block.content }}
        />
      );
    }
    if (block.type === "image") {
      return (
        <img
          key={block.id}
          src={block.content}
          alt=""
          style={{ maxWidth: "100%", borderRadius: 8, marginTop: 8 }}
        />
      );
    }
    if (block.type === "file") {
      try {
        const fileData = JSON.parse(block.content);
        return (
          <a
            key={block.id}
            href={fileData.url}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "8px 12px",
              background: "var(--panel-2)",
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 700,
              color: "var(--primary)",
              textDecoration: "none",
              marginTop: 8,
            }}
          >
            {fileData.name || "附件"}
          </a>
        );
      } catch {
        return null;
      }
    }
    return null;
  };

  const renderSubmissionDetail = (submission: SubmissionDetail) => {
    return (
      <div style={{
        marginTop: 12,
        padding: 14,
        background: "rgba(143, 151, 121, 0.08)",
        borderRadius: 10,
        borderLeft: "3px solid #8F9779",
      }}>
        <div style={{ fontSize: 12, fontWeight: 800, color: "#6B7355", marginBottom: 10 }}>
          提交详情
        </div>

        {/* 提交时间和批改时间 */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, marginBottom: 10 }}>
          <div>
            <span style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)" }}>提交时间: </span>
            <span style={{ fontSize: 11, fontWeight: 700, color: "var(--navy-900)" }}>
              {new Date(submission.submittedAt).toLocaleString("zh-CN")}
            </span>
          </div>
          {submission.gradedAt && (
            <div>
              <span style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)" }}>批改时间: </span>
              <span style={{ fontSize: 11, fontWeight: 700, color: "var(--navy-900)" }}>
                {new Date(submission.gradedAt).toLocaleString("zh-CN")}
              </span>
            </div>
          )}
          {submission.score !== null && (
            <div>
              <span style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)" }}>得分: </span>
              <span style={{ fontSize: 13, fontWeight: 900, color: "var(--primary)" }}>
                {submission.score}
              </span>
            </div>
          )}
        </div>

        {/* 提交内容 */}
        {(submission.content || submission.textContent || submission.answerText) && (
          <div style={{
            padding: 12,
            background: "white",
            borderRadius: 8,
            marginBottom: 10,
          }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", marginBottom: 6 }}>
              提交内容
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--navy-900)", lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
              {submission.textContent || submission.answerText || submission.content}
            </div>
          </div>
        )}

        {/* 附件 */}
        {submission.attachments.length > 0 && (
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", marginBottom: 8 }}>
              提交附件 ({submission.attachments.length})
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {submission.attachments.map((att, idx) => {
                const isImage = att.mimetype?.startsWith("image/") ||
                  /\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(att.name);
                const isPdf = att.mimetype === "application/pdf" ||
                  /\.pdf$/i.test(att.name);

                return (
                  <div key={idx}>
                    {/* 图片预览 */}
                    {isImage && (
                      <a
                        href={att.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ display: "block", marginBottom: 6 }}
                      >
                        <img
                          src={att.url}
                          alt={att.name}
                          style={{
                            maxWidth: "100%",
                            maxHeight: 300,
                            borderRadius: 8,
                            border: "1px solid var(--border)",
                            cursor: "pointer",
                          }}
                        />
                      </a>
                    )}
                    {/* PDF 预览提示 */}
                    {isPdf && (
                      <div style={{
                        padding: 12,
                        background: "rgba(54, 69, 79, 0.08)",
                        borderRadius: 8,
                        border: "1px solid rgba(54, 69, 79, 0.2)",
                        marginBottom: 6,
                      }}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: "#36454F", marginBottom: 4 }}>
                          PDF 文件
                        </div>
                        <a
                          href={att.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            padding: "8px 14px",
                            background: "#36454F",
                            borderRadius: 6,
                            fontSize: 12,
                            fontWeight: 800,
                            color: "white",
                            textDecoration: "none",
                          }}
                        >
                          查看 PDF: {att.name}
                        </a>
                      </div>
                    )}
                    {/* 其他文件类型 */}
                    {!isImage && !isPdf && (
                      <a
                        href={att.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "8px 12px",
                          background: "white",
                          borderRadius: 6,
                          border: "1px solid var(--border)",
                          fontSize: 12,
                          fontWeight: 700,
                          color: "var(--primary)",
                          textDecoration: "none",
                        }}
                      >
                        {att.name}
                        {att.size && (
                          <span style={{ fontSize: 10, color: "var(--muted)" }}>
                            ({(att.size / 1024).toFixed(1)} KB)
                          </span>
                        )}
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 教师反馈 */}
        {submission.feedback && (
          <div style={{
            padding: 12,
            background: "rgba(229, 177, 81, 0.1)",
            borderRadius: 8,
            borderLeft: "3px solid #E5B151",
          }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#C99A3D", marginBottom: 6 }}>
              教师反馈
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--navy-900)", lineHeight: 1.6 }}>
              {submission.feedback}
            </div>
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: 48 }}>
        <div style={{ color: "var(--primary)", fontSize: 14, fontWeight: 700 }}>加载中...</div>
      </div>
    );
  }

  const studentsWithTasksCount = studentsWithTasks.filter(s => s.tasks.length > 0).length;
  const totalSubmissions = studentsWithTasks.reduce((acc, s) => acc + s.tasks.filter(t => t.submission).length, 0);
  const totalPending = studentsWithTasks.reduce((acc, s) => acc + s.tasks.filter(t => !t.submission).length, 0);

  return (
    <div>
      {/* 页面标题 */}
      <div className="pageHeader">
        <div>
          <h1 className="pageTitle">任务总览</h1>
          <p className="pageSubtitle">{date} - 查看所有学生的任务分配和提交情况</p>
        </div>
      </div>

      {/* 统计卡片 */}
      <div className="grid4" style={{ marginBottom: 20 }}>
        <div className="card cardPad">
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", marginBottom: 4 }}>总任务数</div>
          <div style={{ fontSize: 28, fontWeight: 950, color: "var(--primary)" }}>{tasksList.length}</div>
        </div>
        <div className="card cardPad">
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", marginBottom: 4 }}>涉及学生</div>
          <div style={{ fontSize: 28, fontWeight: 950, color: "#36454F" }}>{studentsWithTasksCount}</div>
        </div>
        <div className="card cardPad">
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", marginBottom: 4 }}>已提交</div>
          <div style={{ fontSize: 28, fontWeight: 950, color: "#8F9779" }}>{totalSubmissions}</div>
        </div>
        <div className="card cardPad">
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", marginBottom: 4 }}>未提交</div>
          <div style={{ fontSize: 28, fontWeight: 950, color: "#B91C1C" }}>{totalPending}</div>
        </div>
      </div>

      {/* 切换视图 */}
      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <button
          onClick={() => setViewMode("by-student")}
          style={{
            padding: "10px 20px",
            borderRadius: 10,
            border: viewMode === "by-student" ? "none" : "1px solid var(--border)",
            background: viewMode === "by-student" ? "var(--primary)" : "white",
            color: viewMode === "by-student" ? "white" : "var(--muted)",
            fontSize: 13,
            fontWeight: 900,
            cursor: "pointer",
          }}
        >
          按学生查看
        </button>
        <button
          onClick={() => setViewMode("by-task")}
          style={{
            padding: "10px 20px",
            borderRadius: 10,
            border: viewMode === "by-task" ? "none" : "1px solid var(--border)",
            background: viewMode === "by-task" ? "var(--primary)" : "white",
            color: viewMode === "by-task" ? "white" : "var(--muted)",
            fontSize: 13,
            fontWeight: 900,
            cursor: "pointer",
          }}
        >
          按任务查看
        </button>
      </div>

      {/* 按学生视图 */}
      {viewMode === "by-student" && (
        <div className="card">
          {studentsWithTasks.length === 0 ? (
            <div style={{ padding: 40, textAlign: "center", color: "var(--muted)", fontSize: 14 }}>
              暂无学生
            </div>
          ) : (
            studentsWithTasks.map((item, index) => (
              <div
                key={item.student.id}
                style={{
                  padding: "16px 20px",
                  borderBottom: index < studentsWithTasks.length - 1 ? "1px solid var(--border)" : "none",
                }}
              >
                <Link
                  href={`/in-class-teacher/students/${item.student.id}`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    marginBottom: item.tasks.length > 0 ? 12 : 0,
                    textDecoration: "none",
                  }}
                >
                  <div style={{
                    width: 40,
                    height: 40,
                    background: "var(--primary-soft-15)",
                    borderRadius: 10,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 15,
                    fontWeight: 900,
                    color: "var(--primary)",
                  }}>
                    {(item.student.name ?? item.student.email ?? "?").charAt(0)}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: 800, color: "var(--navy-900)" }}>
                      {item.student.name || item.student.email}
                    </div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
                      {item.tasks.length > 0 ? (
                        <>
                          {item.tasks.length} 个任务
                          {" | "}
                          <span style={{ color: "#8F9779" }}>{item.tasks.filter(t => t.submission).length} 已提交</span>
                          {" | "}
                          <span style={{ color: "#B91C1C" }}>{item.tasks.filter(t => !t.submission).length} 未提交</span>
                        </>
                      ) : "暂无任务"}
                    </div>
                  </div>
                </Link>

                {item.tasks.length > 0 && (
                  <div style={{ display: "grid", gap: 8, paddingLeft: 52 }}>
                    {item.tasks.map(task => {
                      const status = getStatusLabel(task.submission);
                      const taskKey = `${item.student.id}-${task.id}`;
                      const isExpanded = expandedTask === taskKey;
                      const isSubmissionExpanded = expandedSubmission === taskKey;

                      return (
                        <div
                          key={task.id}
                          style={{
                            padding: "12px 14px",
                            background: "var(--panel-2)",
                            borderRadius: 10,
                            borderLeft: `3px solid ${task.submission ? "#8F9779" : "#B91C1C"}`,
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                            <div style={{ flex: 1 }}>
                              <div style={{ fontSize: 13, fontWeight: 800, color: "var(--navy-900)", marginBottom: 4 }}>
                                {task.title}
                              </div>
                              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                <span style={{
                                  padding: "2px 8px",
                                  background: "var(--primary-soft-15)",
                                  borderRadius: 4,
                                  fontSize: 11,
                                  fontWeight: 800,
                                  color: "var(--primary)",
                                }}>
                                  {task.subject}
                                </span>
                                <span style={{
                                  padding: "2px 8px",
                                  background: status.bg,
                                  borderRadius: 4,
                                  fontSize: 11,
                                  fontWeight: 800,
                                  color: status.color,
                                }}>
                                  {status.text}
                                </span>
                                {task.dueDate && (
                                  <span style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)" }}>
                                    截止: {new Date(task.dueDate).toLocaleDateString("zh-CN")}
                                  </span>
                                )}
                              </div>
                              {/* 任务来源 */}
                              <div style={{ marginTop: 6 }}>
                                {renderTaskSource(task.source)}
                              </div>
                            </div>
                            <div style={{ display: "flex", gap: 6 }}>
                              {task.submission && (
                                <button
                                  onClick={() => setExpandedSubmission(isSubmissionExpanded ? null : taskKey)}
                                  style={{
                                    padding: "4px 10px",
                                    borderRadius: 6,
                                    border: "1px solid #8F9779",
                                    background: isSubmissionExpanded ? "#8F9779" : "white",
                                    color: isSubmissionExpanded ? "white" : "#8F9779",
                                    fontSize: 11,
                                    fontWeight: 700,
                                    cursor: "pointer",
                                  }}
                                >
                                  {isSubmissionExpanded ? "收起提交" : "查看提交"}
                                </button>
                              )}
                              <button
                                onClick={() => setExpandedTask(isExpanded ? null : taskKey)}
                                style={{
                                  padding: "4px 10px",
                                  borderRadius: 6,
                                  border: "1px solid var(--border)",
                                  background: "white",
                                  color: "var(--muted)",
                                  fontSize: 11,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                {isExpanded ? "收起" : "任务详情"}
                              </button>
                            </div>
                          </div>

                          {/* 任务内容 */}
                          {isExpanded && (
                            <div style={{
                              marginTop: 12,
                              paddingTop: 12,
                              borderTop: "1px solid var(--border)",
                            }}>
                              {task.description && (
                                <div style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)", marginBottom: 10 }}>
                                  {task.description}
                                </div>
                              )}
                              {task.contentBlocks.length > 0 ? (
                                <div style={{ display: "grid", gap: 8 }}>
                                  {task.contentBlocks.map(renderContentBlock)}
                                </div>
                              ) : (
                                <div style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)" }}>
                                  无详细内容
                                </div>
                              )}
                            </div>
                          )}

                          {/* 提交详情 */}
                          {isSubmissionExpanded && task.submission && renderSubmissionDetail(task.submission)}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* 按任务视图 */}
      {viewMode === "by-task" && (
        <div className="card">
          {tasksList.length === 0 ? (
            <div style={{ padding: 40, textAlign: "center", color: "var(--muted)", fontSize: 14 }}>
              暂无任务
            </div>
          ) : (
            tasksList.map((task, index) => {
              const isExpanded = expandedTask === task.id;

              // 获取该任务的所有学生提交情况
              const taskStudents = studentsWithTasks
                .filter(s => s.tasks.some(t => t.id === task.id))
                .map(s => {
                  const studentTask = s.tasks.find(t => t.id === task.id);
                  return {
                    student: s.student,
                    submission: studentTask?.submission || null,
                  };
                });

              const submittedCount = taskStudents.filter(s => s.submission).length;
              const notSubmittedCount = taskStudents.filter(s => !s.submission).length;

              return (
                <div
                  key={task.id}
                  style={{
                    padding: "16px 20px",
                    borderBottom: index < tasksList.length - 1 ? "1px solid var(--border)" : "none",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 900, color: "var(--navy-900)", marginBottom: 6 }}>
                        {task.title}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                        <span style={{
                          padding: "3px 10px",
                          background: "var(--primary-soft-15)",
                          borderRadius: 6,
                          fontSize: 12,
                          fontWeight: 800,
                          color: "var(--primary)",
                        }}>
                          {task.subject}
                        </span>
                        <span style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)" }}>
                          满分: {task.maxScore}
                        </span>
                        <span style={{ fontSize: 12, fontWeight: 700, color: "#8F9779" }}>
                          已提交: {submittedCount}
                        </span>
                        <span style={{ fontSize: 12, fontWeight: 700, color: "#B91C1C" }}>
                          未提交: {notSubmittedCount}
                        </span>
                        {task.dueDate && (
                          <span style={{ fontSize: 12, fontWeight: 700, color: "#B91C1C" }}>
                            截止: {new Date(task.dueDate).toLocaleString("zh-CN")}
                          </span>
                        )}
                      </div>
                      {/* 任务来源 */}
                      <div style={{ marginTop: 6 }}>
                        {renderTaskSource(task.source)}
                      </div>
                    </div>
                    <button
                      onClick={() => setExpandedTask(isExpanded ? null : task.id)}
                      style={{
                        padding: "8px 16px",
                        borderRadius: 8,
                        border: "1px solid var(--border)",
                        background: "white",
                        color: "var(--muted)",
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {isExpanded ? "收起内容" : "展开内容"}
                    </button>
                  </div>

                  {isExpanded && (
                    <div style={{
                      padding: 16,
                      background: "var(--panel-2)",
                      borderRadius: 10,
                      marginBottom: 12,
                    }}>
                      {task.description && (
                        <div style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)", marginBottom: 12 }}>
                          {task.description}
                        </div>
                      )}
                      {task.contentBlocks.length > 0 ? (
                        <div style={{ display: "grid", gap: 10 }}>
                          {task.contentBlocks.map(renderContentBlock)}
                        </div>
                      ) : (
                        <div style={{ fontSize: 13, fontWeight: 600, color: "var(--muted)" }}>
                          无详细内容
                        </div>
                      )}
                    </div>
                  )}

                  {/* 学生提交状态 */}
                  <div style={{ display: "grid", gap: 8 }}>
                    {taskStudents.map(({ student, submission }) => {
                      const status = getStatusLabel(submission);
                      const submissionKey = `task-${task.id}-${student.id}`;
                      const isSubmissionExpanded = expandedSubmission === submissionKey;

                      return (
                        <div
                          key={student.id}
                          style={{
                            padding: "10px 14px",
                            background: status.bg,
                            borderRadius: 8,
                            borderLeft: `3px solid ${status.color}`,
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              <Link
                                href={`/in-class-teacher/students/${student.id}`}
                                style={{
                                  fontSize: 13,
                                  fontWeight: 700,
                                  color: "var(--navy-900)",
                                  textDecoration: "none",
                                }}
                              >
                                {student.name || student.email}
                              </Link>
                              <span style={{
                                fontSize: 11,
                                fontWeight: 800,
                                color: status.color,
                              }}>
                                {status.text}
                              </span>
                              {submission?.submittedAt && (
                                <span style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)" }}>
                                  {new Date(submission.submittedAt).toLocaleString("zh-CN")}
                                </span>
                              )}
                            </div>
                            {submission && (
                              <button
                                onClick={() => setExpandedSubmission(isSubmissionExpanded ? null : submissionKey)}
                                style={{
                                  padding: "4px 10px",
                                  borderRadius: 6,
                                  border: "1px solid #8F9779",
                                  background: isSubmissionExpanded ? "#8F9779" : "white",
                                  color: isSubmissionExpanded ? "white" : "#8F9779",
                                  fontSize: 11,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                {isSubmissionExpanded ? "收起" : "查看提交"}
                              </button>
                            )}
                          </div>

                          {isSubmissionExpanded && submission && renderSubmissionDetail(submission)}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
