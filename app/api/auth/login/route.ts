/**
 * 统一登录 API
 *
 * POST /api/auth/login
 * Body: { email, password }
 *
 * 返回：
 * - 成功单角色: { success: true, redirectPath: "/xxx" }
 * - 成功多角色: { success: true, requiresRoleSelection: true, roles: [...] }
 * - 失败: { error: "...", locked?: boolean, unlockTime?: string }
 */

import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { setUserSession } from "@/lib/auth-help";

// 角色首页映射
const roleHomeMap: Record<string, string> = {
  admin: "/admin",
  task_teacher: "/teacher/task",
  in_class_teacher: "/in-class-teacher/dashboard",
  student: "/student/dashboard",
  parent: "/parent/dashboard",
};

// 角色显示名称
const roleLabels: Record<string, string> = {
  admin: "管理员",
  task_teacher: "任务教师",
  in_class_teacher: "随堂教师",
  student: "学生",
  parent: "家长",
};

export async function POST(request: NextRequest) {
  try {
    const { email, password, rememberMe } = await request.json();

    // 验证输入
    if (!email || !password) {
      return NextResponse.json(
        { error: "请输入邮箱和密码" },
        { status: 400 }
      );
    }

    // 查找用户
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        password: true,
        status: true,
        mustChangePassword: true,
        roles: {
          where: { isActive: true },
          select: {
            role: true,
            isPrimary: true,
          },
        },
      },
    });

    // 用户不存在
    if (!user) {
      return NextResponse.json(
        { error: "邮箱或密码错误" },
        { status: 401 }
      );
    }

    // 检查用户状态
    if (user.status === "pending_activation") {
      return NextResponse.json(
        { error: "账号尚未激活，请检查邮箱中的激活链接" },
        { status: 403 }
      );
    }

    if (user.status === "disabled") {
      return NextResponse.json(
        { error: "账号已被禁用，请联系管理员" },
        { status: 403 }
      );
    }

    // 检查密码是否设置
    if (!user.password) {
      return NextResponse.json(
        { error: "账号尚未设置密码，请使用激活链接设置密码" },
        { status: 403 }
      );
    }

    // 验证密码
    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return NextResponse.json(
        { error: "邮箱或密码错误" },
        { status: 401 }
      );
    }

    // 获取用户角色
    const activeRoles = user.roles;

    if (activeRoles.length === 0) {
      return NextResponse.json(
        { error: "账号没有可用的角色" },
        { status: 403 }
      );
    }

    // 检查是否需要强制改密
    if (user.mustChangePassword) {
      // 设置 session（使用主要角色）
      const primaryRole = activeRoles.find((r: typeof activeRoles[number]) => r.isPrimary) || activeRoles[0];
      await setUserSession(user.id, primaryRole.role, !!rememberMe);

      return NextResponse.json({
        success: true,
        mustChangePassword: true,
        redirectPath: "/change-password",
      });
    }

    // 单角色直接登录
    if (activeRoles.length === 1) {
      const role = activeRoles[0].role;
      await setUserSession(user.id, role, !!rememberMe);

      return NextResponse.json({
        success: true,
        redirectPath: roleHomeMap[role] || "/",
      });
    }

    // 多角色，需要选择
    // 先创建临时 session（使用主要角色，但返回需要选择的标志）
    const primaryRole = activeRoles.find((r: typeof activeRoles[number]) => r.isPrimary) || activeRoles[0];
    await setUserSession(user.id, primaryRole.role, !!rememberMe);

    return NextResponse.json({
      success: true,
      requiresRoleSelection: true,
      roles: activeRoles.map((r: typeof activeRoles[number]) => ({
        role: r.role,
        label: roleLabels[r.role] || r.role,
        isPrimary: r.isPrimary,
        homePath: roleHomeMap[r.role] || "/",
      })),
    });
  } catch (error) {
    console.error("登录失败:", error);
    return NextResponse.json(
      { error: "登录失败，请稍后再试" },
      { status: 500 }
    );
  }
}
