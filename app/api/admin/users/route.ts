import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { logUserCreate } from "@/lib/audit";
import { sendActivationEmail } from "@/lib/email";
import { getCurrentAdmin } from "@/lib/auth";
import crypto from "crypto";

// GET: 获取用户列表
export async function GET(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "未授权" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const role = searchParams.get("role");
  const search = searchParams.get("search");
  const page = parseInt(searchParams.get("page") || "1");
  const pageSize = parseInt(searchParams.get("pageSize") || "20");

  const where: Record<string, unknown> = {};

  if (status && status !== "all") {
    where.status = status;
  }

  if (search) {
    where.OR = [
      { email: { contains: search } },
      { name: { contains: search } },
    ];
  }

  if (role && role !== "all") {
    where.roles = {
      some: {
        role: role,
        isActive: true,
      },
    };
  }

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      include: {
        roles: true,
        student: { select: { id: true, name: true } },
        parent: { select: { id: true, name: true } },
        taskTeacher: { select: { id: true, name: true } },
        inClassTeacher: { select: { id: true, name: true } },
        admin: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.user.count({ where }),
  ]);

  return NextResponse.json({
    users,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  });
}

// POST: 创建新用户
export async function POST(request: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "未授权" }, { status: 401 });
  }

  const headersList = await headers();
  const ip = headersList.get("x-forwarded-for") || headersList.get("x-real-ip") || "unknown";

  try {
    const body = await request.json();
    const { email, name, roles } = body;

    if (!email || !Array.isArray(roles) || roles.length === 0) {
      return NextResponse.json(
        { error: "请提供邮箱和至少一个角色" },
        { status: 400 }
      );
    }

    // 学生角色不能与其他角色组合
    if (roles.includes("student") && roles.length > 1) {
      return NextResponse.json(
        { error: "学生角色不能与其他角色组合" },
        { status: 400 }
      );
    }

    // 检查邮箱是否已存在
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "该邮箱已被注册" },
        { status: 400 }
      );
    }

    // 生成激活令牌
    const activationToken = crypto.randomBytes(32).toString("hex");
    const activationTokenExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24小时

    // 创建用户和角色
    const user = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 创建用户
      const newUser = await tx.user.create({
        data: {
          email,
          name,
          status: "pending_activation",
          activationToken,
          activationTokenExpiresAt,
        },
      });

      // 创建角色
      await tx.userRole.createMany({
        data: roles.map((role: string, index: number) => ({
          userId: newUser.id,
          role,
          isPrimary: index === 0, // 第一个角色为主要角色
          isActive: true,
        })),
      });

      // 为每种角色创建对应的详情表记录
      for (const role of roles) {
        if (role === "admin") {
          await tx.admin.create({
            data: {
              name: name || email.split("@")[0],
              email,
              user: { connect: { id: newUser.id } },
            },
          });
        } else if (role === "task_teacher") {
          await tx.taskTeacher.create({
            data: {
              name: name || email.split("@")[0],
              email,
              user: { connect: { id: newUser.id } },
            },
          });
        } else if (role === "in_class_teacher") {
          await tx.inClassTeacher.create({
            data: {
              name: name || email.split("@")[0],
              email,
              user: { connect: { id: newUser.id } },
            },
          });
        } else if (role === "parent") {
          await tx.parent.create({
            data: {
              name: name || email.split("@")[0],
              email,
              user: { connect: { id: newUser.id } },
            },
          });
        }
      }

      return newUser;
    });

    // 发送激活邮件
    const emailResult = await sendActivationEmail(
      email,
      name || email.split("@")[0],
      activationToken
    );

    // 记录审计日志
    await logUserCreate(
      admin.id,
      admin.email,
      user.id,
      email,
      roles,
      ip
    );

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        roles,
      },
      emailSent: emailResult.success,
      emailError: emailResult.error,
    });
  } catch (error) {
    console.error("创建用户失败:", error);
    return NextResponse.json(
      { error: "创建用户失败" },
      { status: 500 }
    );
  }
}
