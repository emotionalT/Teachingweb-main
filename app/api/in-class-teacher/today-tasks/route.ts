import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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
  attachments: { name: string; url: string }[];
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

export async function GET() {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!currentUser.inClassTeacher) {
      return NextResponse.json({ error: "Not an in-class teacher" }, { status: 403 });
    }

    const inClassTeacher = await prisma.inClassTeacher.findUnique({
      where: { id: currentUser.inClassTeacher.id },
      include: {
        class: {
          include: {
            students: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
    });

    if (!inClassTeacher?.class) {
      return NextResponse.json({ error: "Not assigned to a class" }, { status: 403 });
    }

    const studentIds = inClassTeacher.class.students.map(s => s.id);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // 获取所有已发布任务的分配（不限日期）
    const assignments = await prisma.assignment.findMany({
      where: {
        studentId: { in: studentIds },
        task: {
          status: "PUBLISHED",
        },
      },
      include: {
        task: {
          select: {
            id: true,
            title: true,
            subject: true,
            dueDate: true,
            maxScore: true,
            description: true,
            content: true,
            resources: true,
            createdAt: true,
            references: {
              select: {
                id: true,
                sectionId: true,
                contentBlockId: true,
                questionSetId: true,
                section: {
                  select: {
                    id: true,
                    name: true,
                    module: {
                      select: {
                        course: {
                          select: {
                            id: true,
                            name: true,
                          },
                        },
                      },
                    },
                  },
                },
                contentBlock: {
                  select: {
                    id: true,
                    title: true,
                    section: {
                      select: {
                        id: true,
                        name: true,
                        module: {
                          select: {
                            course: {
                              select: {
                                id: true,
                                name: true,
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
                questionSet: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
          },
        },
        student: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    // 获取所有提交记录（包含详细信息和上传的附件）
    const taskIds = [...new Set(assignments.map(a => a.task.id))];
    const submissions = await prisma.submission.findMany({
      where: {
        userId: { in: studentIds },
        taskId: { in: taskIds },
      },
      select: {
        id: true,
        taskId: true,
        userId: true,
        status: true,
        score: true,
        feedback: true,
        content: true,
        textContent: true,
        answerText: true,
        attachments: true,
        createdAt: true,
        gradedAt: true,
        uploads: {
          select: {
            id: true,
            filename: true,
            filepath: true,
            mimetype: true,
            size: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // 构建提交映射（每个学生-任务对应最新的提交）
    const submissionMap = new Map<string, typeof submissions[0]>();
    submissions.forEach(sub => {
      const key = `${sub.taskId}-${sub.userId}`;
      if (!submissionMap.has(key)) {
        submissionMap.set(key, sub);
      }
    });

    // 解析任务内容为内容块
    const parseContentBlocks = (task: {
      content: string | null;
      resources: string | null;
    }): ContentBlock[] => {
      const blocks: ContentBlock[] = [];
      let order = 0;

      if (task.content) {
        blocks.push({
          id: `content-${order}`,
          type: "text",
          content: task.content,
          order: order++,
        });
      }

      if (task.resources) {
        try {
          const resources = JSON.parse(task.resources);
          if (Array.isArray(resources)) {
            resources.forEach((res: { type?: string; url?: string; name?: string }) => {
              if (res.type === "image" && res.url) {
                blocks.push({
                  id: `resource-${order}`,
                  type: "image",
                  content: res.url,
                  order: order++,
                });
              } else if (res.url) {
                blocks.push({
                  id: `resource-${order}`,
                  type: "file",
                  content: JSON.stringify({ url: res.url, name: res.name || "附件" }),
                  order: order++,
                });
              }
            });
          }
        } catch {
          // 忽略解析错误
        }
      }

      return blocks;
    };

    // 解析提交附件（从 JSON 字符串和 uploads 关系中获取）
    const parseAttachments = (
      attachmentsJson: string | null,
      uploads: { id: string; filename: string; filepath: string; mimetype: string | null; size: number | null }[]
    ): { name: string; url: string; mimetype?: string; size?: number }[] => {
      const result: { name: string; url: string; mimetype?: string; size?: number }[] = [];

      // 先添加 uploads 中的文件（这是主要的附件来源）
      if (uploads && uploads.length > 0) {
        uploads.forEach(upload => {
          result.push({
            name: upload.filename,
            url: upload.filepath,
            mimetype: upload.mimetype || undefined,
            size: upload.size || undefined,
          });
        });
      }

      // 然后解析 attachments JSON（作为备用）
      if (attachmentsJson) {
        try {
          const attachments = JSON.parse(attachmentsJson);
          if (Array.isArray(attachments)) {
            attachments.forEach((a: { name?: string; url?: string; filename?: string; path?: string }) => {
              const url = a.url || a.path || "";
              // 检查是否已经存在（避免重复）
              if (url && !result.some(r => r.url === url)) {
                result.push({
                  name: a.name || a.filename || "附件",
                  url,
                });
              }
            });
          }
        } catch {
          // 忽略解析错误
        }
      }

      return result;
    };

    // 格式化提交详情
    const formatSubmission = (sub: typeof submissions[0] | undefined): SubmissionDetail | null => {
      if (!sub) return null;
      return {
        id: sub.id,
        status: sub.status,
        score: sub.score,
        feedback: sub.feedback,
        content: sub.content,
        textContent: sub.textContent,
        answerText: sub.answerText,
        attachments: parseAttachments(sub.attachments, sub.uploads),
        submittedAt: sub.createdAt.toISOString(),
        gradedAt: sub.gradedAt?.toISOString() || null,
      };
    };

    // 解析任务来源信息
    const parseTaskSource = (references: typeof assignments[0]["task"]["references"]): TaskSourceInfo | null => {
      if (!references || references.length === 0) {
        return { type: "custom" };
      }

      const ref = references[0]; // 取第一个引用

      if (ref.section) {
        return {
          type: "section",
          sectionId: ref.section.id,
          sectionTitle: ref.section.name,
          courseId: ref.section.module?.course?.id,
          courseTitle: ref.section.module?.course?.name,
        };
      }

      if (ref.contentBlock) {
        return {
          type: "contentBlock",
          contentBlockId: ref.contentBlock.id,
          contentBlockTitle: ref.contentBlock.title,
          sectionId: ref.contentBlock.section?.id,
          sectionTitle: ref.contentBlock.section?.name,
          courseId: ref.contentBlock.section?.module?.course?.id,
          courseTitle: ref.contentBlock.section?.module?.course?.name,
        };
      }

      if (ref.questionSet) {
        return {
          type: "questionSet",
          questionSetId: ref.questionSet.id,
          questionSetTitle: ref.questionSet.name,
        };
      }

      return { type: "custom" };
    };

    // 按学生分组任务
    const studentTasksMap = new Map<string, {
      student: { id: string; name: string | null; email: string };
      tasks: {
        id: string;
        title: string;
        subject: string;
        dueDate: string | null;
        maxScore: number;
        description: string | null;
        contentBlocks: ContentBlock[];
        createdAt: string;
        submission: SubmissionDetail | null;
        source: TaskSourceInfo | null;
      }[];
    }>();

    // 初始化所有学生
    inClassTeacher.class.students.forEach(student => {
      studentTasksMap.set(student.id, {
        student,
        tasks: [],
      });
    });

    // 添加任务到学生
    assignments.forEach(a => {
      const studentData = studentTasksMap.get(a.student.id);
      if (studentData) {
        const sub = submissionMap.get(`${a.task.id}-${a.student.id}`);

        // 检查是否已经添加过这个任务
        const existingTask = studentData.tasks.find(t => t.id === a.task.id);
        if (!existingTask) {
          studentData.tasks.push({
            id: a.task.id,
            title: a.task.title,
            subject: a.task.subject,
            dueDate: a.task.dueDate?.toISOString() || null,
            maxScore: a.task.maxScore,
            description: a.task.description,
            contentBlocks: parseContentBlocks(a.task),
            createdAt: a.task.createdAt.toISOString(),
            submission: formatSubmission(sub),
            source: parseTaskSource(a.task.references),
          });
        }
      }
    });

    // 转换为数组并排序（按任务数量降序）
    const studentsWithTasks = Array.from(studentTasksMap.values())
      .sort((a, b) => {
        // 先按未提交数量排序，未提交多的在前
        const aNotSubmitted = a.tasks.filter(t => !t.submission).length;
        const bNotSubmitted = b.tasks.filter(t => !t.submission).length;
        if (aNotSubmitted !== bNotSubmitted) {
          return bNotSubmitted - aNotSubmitted;
        }
        return (a.student.name || a.student.email).localeCompare(b.student.name || b.student.email);
      });

    // 获取唯一任务列表
    const uniqueTasks = new Map<string, typeof assignments[0]["task"]>();
    assignments.forEach(a => {
      if (!uniqueTasks.has(a.task.id)) {
        uniqueTasks.set(a.task.id, a.task);
      }
    });

    const tasksList = Array.from(uniqueTasks.values())
      .sort((a, b) => {
        // 按创建时间倒序
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      })
      .map(task => ({
        id: task.id,
        title: task.title,
        subject: task.subject,
        dueDate: task.dueDate?.toISOString() || null,
        maxScore: task.maxScore,
        description: task.description,
        contentBlocks: parseContentBlocks(task),
        createdAt: task.createdAt.toISOString(),
        source: parseTaskSource(task.references),
      }));

    return NextResponse.json({
      ok: true,
      date: today.toISOString().split("T")[0],
      studentsWithTasks,
      tasksList,
    });
  } catch (error) {
    console.error("Get today tasks error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
