import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, hasAnyRole } from "@/lib/auth";
import { sendEmail, formatAnnouncementEmail } from "@/lib/email";

// GET /api/announcements - 获取公告列表
export async function GET(req: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ ok: false, error: "未授权" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const tab = searchParams.get("tab") || "received"; // "received" | "sent"
    const type = searchParams.get("type"); // "class" | "teacher_internal"
    const classId = searchParams.get("classId");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");

    const skip = (page - 1) * limit;

    // 构建查询条件
    let whereCondition: any = {
      isWithdrawn: false,
    };

    if (tab === "sent") {
      // 我发布的公告
      whereCondition.authorId = currentUser.id;
    } else {
      // 收到的公告
      whereCondition.recipients = {
        some: {
          userId: currentUser.id,
        },
      };
    }

    if (type) {
      whereCondition.type = type;
    }

    if (classId) {
      whereCondition.targetClasses = {
        some: {
          classId,
        },
      };
    }

    const [announcements, total] = await Promise.all([
      prisma.announcement.findMany({
        where: whereCondition,
        include: {
          author: {
            select: {
              id: true,
              email: true,
              name: true,
            },
          },
          targetClasses: {
            include: {
              class: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
          recipients: {
            where: {
              userId: currentUser.id,
            },
            select: {
              isRead: true,
              lastReadVersion: true,
            },
          },
          attachments: {
            select: {
              id: true,
              fileName: true,
              fileUrl: true,
              fileType: true,
              fileSize: true,
            },
          },
          _count: {
            select: {
              recipients: true,
            },
          },
        },
        orderBy: [
          { isPinned: "desc" },
          { createdAt: "desc" },
        ],
        skip,
        take: limit,
      }),
      prisma.announcement.count({ where: whereCondition }),
    ]);

    // 处理已读状态
    const announcementsWithReadStatus = announcements.map((a) => {
      const recipient = a.recipients[0];
      const isUnread = !recipient?.isRead ||
        (recipient.lastReadVersion !== null && recipient.lastReadVersion < a.version);

      return {
        ...a,
        isUnread,
        recipientCount: a._count.recipients,
        recipients: undefined,
        _count: undefined,
      };
    });

    return NextResponse.json({
      ok: true,
      announcements: announcementsWithReadStatus,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error: any) {
    console.error("获取公告列表失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "获取公告列表失败" },
      { status: 500 }
    );
  }
}

// POST /api/announcements - 创建公告
export async function POST(req: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ ok: false, error: "未授权" }, { status: 401 });
    }

    // 检查权限：教师或学生可以发布公告
    const isTeacher = hasAnyRole(currentUser, ["task_teacher", "in_class_teacher"]);
    const isStudent = hasAnyRole(currentUser, ["student"]);

    if (!isTeacher && !isStudent) {
      return NextResponse.json(
        { ok: false, error: "没有发布公告的权限" },
        { status: 403 }
      );
    }

    const body = await req.json();
    const {
      title,
      content,
      type, // "class" | "teacher_internal"
      classIds, // 班级公告时使用
      teacherIds, // 教师内部公告时使用
      isPinned,
      attachments, // { fileName, fileUrl, fileType, fileSize }[]
    } = body;

    // 验证必填字段
    if (!title || !content || !type) {
      return NextResponse.json(
        { ok: false, error: "标题、内容和类型为必填项" },
        { status: 400 }
      );
    }

    // 验证类型
    if (!["class", "teacher_internal"].includes(type)) {
      return NextResponse.json(
        { ok: false, error: "无效的公告类型" },
        { status: 400 }
      );
    }

    // 学生只能发布班级公告
    if (isStudent && type === "teacher_internal") {
      return NextResponse.json(
        { ok: false, error: "学生不能发布教师内部公告" },
        { status: 403 }
      );
    }

    // 班级公告必须选择班级
    if (type === "class" && (!classIds || classIds.length === 0)) {
      return NextResponse.json(
        { ok: false, error: "请选择至少一个班级" },
        { status: 400 }
      );
    }

    // 教师内部公告必须选择教师
    if (type === "teacher_internal" && (!teacherIds || teacherIds.length === 0)) {
      return NextResponse.json(
        { ok: false, error: "请选择至少一个教师" },
        { status: 400 }
      );
    }

    // 获取接收者列表
    let recipientUserIds: string[] = [];

    if (type === "class") {
      // 查询班级内的学生（需要有活跃的 student 角色）
      const students = await prisma.user.findMany({
        where: {
          studentClassId: { in: classIds },
          roles: { some: { role: "student", isActive: true } },
        },
        select: { id: true },
      });

      console.log("[Announcement API] 找到学生数量:", students.length);

      // 添加学生
      for (const student of students) {
        if (!recipientUserIds.includes(student.id)) {
          recipientUserIds.push(student.id);
        }
      }

      // 查询班级的教师
      const classes = await prisma.class.findMany({
        where: {
          id: { in: classIds },
        },
        include: {
          inClassTeachers: {
            include: {
              user: {
                select: { id: true },
              },
            },
          },
          taskTeachers: {
            include: {
              taskTeacher: {
                include: {
                  user: {
                    select: { id: true },
                  },
                },
              },
            },
          },
        },
      });

      console.log("[Announcement API] 找到班级:", classes.map(c => ({
        id: c.id,
        inClassTeacherCount: c.inClassTeachers.length,
        taskTeacherCount: c.taskTeachers.length,
      })));

      for (const cls of classes) {
        // 添加随堂教师
        for (const ict of cls.inClassTeachers) {
          if (ict.user && !recipientUserIds.includes(ict.user.id)) {
            recipientUserIds.push(ict.user.id);
          }
        }
        // 添加任务教师
        for (const ctt of cls.taskTeachers) {
          if (ctt.taskTeacher?.user && !recipientUserIds.includes(ctt.taskTeacher.user.id)) {
            recipientUserIds.push(ctt.taskTeacher.user.id);
          }
        }
      }

      console.log("[Announcement API] 接收者数量（排除发布者前）:", recipientUserIds.length);
    } else if (type === "teacher_internal") {
      recipientUserIds = teacherIds;
    }

    // 排除发布者自己
    recipientUserIds = recipientUserIds.filter((id) => id !== currentUser.id);

    // 创建公告
    const announcement = await prisma.announcement.create({
      data: {
        title,
        content,
        authorId: currentUser.id,
        authorRole: currentUser.activeRole,
        type,
        isPinned: isPinned || false,
        // 关联班级
        targetClasses: type === "class" ? {
          create: classIds.map((classId: string) => ({
            classId,
          })),
        } : undefined,
        // 关联教师（内部公告）
        targetTeachers: type === "teacher_internal" ? {
          create: teacherIds.map((teacherId: string) => ({
            teacherId,
          })),
        } : undefined,
        // 创建接收者记录
        recipients: {
          create: recipientUserIds.map((userId) => ({
            userId,
          })),
        },
        // 附件
        attachments: attachments && attachments.length > 0 ? {
          create: attachments.map((att: any) => ({
            fileName: att.fileName,
            fileUrl: att.fileUrl,
            fileType: att.fileType,
            fileSize: att.fileSize,
          })),
        } : undefined,
      },
      include: {
        author: {
          select: {
            id: true,
            email: true,
            name: true,
          },
        },
        targetClasses: {
          include: {
            class: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        attachments: true,
        _count: {
          select: {
            recipients: true,
          },
        },
      },
    });

    // 发送邮件通知（异步，不阻塞响应）
    if (recipientUserIds.length > 0) {
      sendAnnouncementEmails(announcement.id, recipientUserIds, title, content).catch((err) => {
        console.error("发送公告邮件通知失败:", err);
      });
    }

    return NextResponse.json({
      ok: true,
      announcement: {
        ...announcement,
        recipientCount: announcement._count.recipients,
        _count: undefined,
      },
    });
  } catch (error: any) {
    console.error("创建公告失败:", error);
    return NextResponse.json(
      { ok: false, error: error.message || "创建公告失败" },
      { status: 500 }
    );
  }
}

// 发送公告邮件通知
async function sendAnnouncementEmails(
  announcementId: string,
  userIds: string[],
  title: string,
  content: string
) {
  // 获取用户邮箱
  const users = await prisma.user.findMany({
    where: {
      id: { in: userIds },
    },
    select: {
      email: true,
      name: true,
    },
  });

  // 批量发送邮件（每次最多 10 封）
  const batchSize = 10;
  for (let i = 0; i < users.length; i += batchSize) {
    const batch = users.slice(i, i + batchSize);
    await Promise.all(
      batch.map((user) =>
        sendEmail({
          to: user.email,
          subject: `【赫马智学】新公告: ${title}`,
          html: formatAnnouncementEmail(title, content, user.name || undefined),
        }).catch((err) => {
          console.error(`发送邮件到 ${user.email} 失败:`, err);
        })
      )
    );
  }
}
