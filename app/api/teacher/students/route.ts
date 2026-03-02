/**
 * 老师创建学生账号 API
 *
 * POST /api/teacher/students
 * Body: {
 *   name: string,
 *   email?: string,        // 邮件激活方式必填
 *   method: 'email' | 'password',
 *   password?: string,     // 密码方式必填
 *   classId?: string       // 可选，自动加入班级
 * }
 */

import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, hasAnyRole } from "@/lib/auth";
import { sendActivationEmail } from "@/lib/email";

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { error: "未登录" },
        { status: 401 }
      );
    }

    // 验证权限：任务教师或管理员
    if (!hasAnyRole(user, ["task_teacher", "admin"])) {
      return NextResponse.json(
        { error: "没有权限创建学生账号" },
        { status: 403 }
      );
    }

    const { name, email, method, password, classId } = await request.json();

    // 验证必填字段
    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return NextResponse.json(
        { error: "请输入学生姓名" },
        { status: 400 }
      );
    }

    if (method !== "email" && method !== "password") {
      return NextResponse.json(
        { error: "无效的创建方式" },
        { status: 400 }
      );
    }

    // 邮件方式需要邮箱
    if (method === "email") {
      if (!email || typeof email !== "string") {
        return NextResponse.json(
          { error: "请输入学生邮箱" },
          { status: 400 }
        );
      }

      // 验证邮箱格式
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return NextResponse.json(
          { error: "邮箱格式无效" },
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
    }

    // 密码方式需要密码
    if (method === "password") {
      if (!password || typeof password !== "string" || password.length < 6) {
        return NextResponse.json(
          { error: "请设置至少6位的初始密码" },
          { status: 400 }
        );
      }
    }

    // 如果提供了班级ID，验证班级存在
    if (classId) {
      const classExists = await prisma.class.findUnique({
        where: { id: classId },
      });

      if (!classExists) {
        return NextResponse.json(
          { error: "班级不存在" },
          { status: 400 }
        );
      }
    }

    // 创建学生账号
    let newUser;

    if (method === "email") {
      // 邮件激活方式
      const activationToken = crypto.randomBytes(32).toString("hex");
      const activationTokenExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24小时

      newUser = await prisma.user.create({
        data: {
          email: email!,
          name: name.trim(),
          status: "pending_activation",
          activationToken,
          activationTokenExpiresAt,
          studentClassId: classId || null,
        },
      });

      // 创建学生详情
      const student = await prisma.student.create({
        data: {
          name: name.trim(),
          email: email!,
          user: { connect: { id: newUser.id } },
        },
      });

      // 更新用户关联
      await prisma.user.update({
        where: { id: newUser.id },
        data: { studentId: student.id },
      });

      // 创建角色
      await prisma.userRole.create({
        data: {
          userId: newUser.id,
          role: "student",
          isPrimary: true,
          isActive: true,
        },
      });

      // 发送激活邮件
      try {
        await sendActivationEmail(
          email!,
          name.trim(),
          activationToken
        );
      } catch (emailError) {
        console.error("发送激活邮件失败:", emailError);
        // 不影响创建流程
      }

      // 记录审计日志
      await prisma.auditLog.create({
        data: {
          actorId: user.id,
          actorEmail: user.email,
          category: "user",
          action: "create",
          targetType: "User",
          targetId: newUser.id,
          targetEmail: email,
          description: `创建学生账号（邮件激活方式）：${name.trim()}`,
          severity: "info",
          success: true,
        },
      });

      return NextResponse.json({
        success: true,
        method: "email",
        message: "学生账号已创建，激活邮件已发送",
        student: {
          id: newUser.id,
          name: name.trim(),
          email: email,
          status: "pending_activation",
        },
      });
    } else {
      // 密码方式
      // 生成一个临时邮箱（如果没有提供）
      const studentEmail = email || `student_${Date.now()}@temp.local`;
      const hashedPassword = await bcrypt.hash(password!, 10);

      newUser = await prisma.user.create({
        data: {
          email: studentEmail,
          name: name.trim(),
          password: hashedPassword,
          status: "active",
          activatedAt: new Date(),
          mustChangePassword: true, // 首次登录强制改密
          studentClassId: classId || null,
        },
      });

      // 创建学生详情
      const student = await prisma.student.create({
        data: {
          name: name.trim(),
          email: studentEmail,
          user: { connect: { id: newUser.id } },
        },
      });

      // 更新用户关联
      await prisma.user.update({
        where: { id: newUser.id },
        data: { studentId: student.id },
      });

      // 创建角色
      await prisma.userRole.create({
        data: {
          userId: newUser.id,
          role: "student",
          isPrimary: true,
          isActive: true,
        },
      });

      // 记录审计日志
      await prisma.auditLog.create({
        data: {
          actorId: user.id,
          actorEmail: user.email,
          category: "user",
          action: "create",
          targetType: "User",
          targetId: newUser.id,
          targetEmail: studentEmail,
          description: `创建学生账号（初始密码方式）：${name.trim()}`,
          severity: "info",
          success: true,
        },
      });

      return NextResponse.json({
        success: true,
        method: "password",
        message: "学生账号已创建",
        student: {
          id: newUser.id,
          name: name.trim(),
          email: studentEmail,
          status: "active",
          mustChangePassword: true,
        },
        credentials: {
          email: studentEmail,
          password: password, // 返回给老师，让老师告知学生
        },
      });
    }
  } catch (error) {
    console.error("创建学生账号失败:", error);
    return NextResponse.json(
      { error: "创建失败" },
      { status: 500 }
    );
  }
}
