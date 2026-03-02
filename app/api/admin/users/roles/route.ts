import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const me = await getCurrentUser();

    // 验证管理员权限
    if (!me || !me.admin) {
      return NextResponse.json({ error: "未授权" }, { status: 401 });
    }

    const { userId, roles } = await request.json();

    if (!userId || !Array.isArray(roles)) {
      return NextResponse.json({ error: "参数无效" }, { status: 400 });
    }

    // 获取目标用户
    const targetUser = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        roles: true,
        student: true,
        parent: true,
        taskTeacher: true,
        inClassTeacher: true,
        admin: true,
      },
    });

    if (!targetUser) {
      return NextResponse.json({ error: "用户不存在" }, { status: 404 });
    }

    // 获取当前激活的角色
    const currentActiveRoles = targetUser.roles
      .filter((r: typeof targetUser.roles[number]) => r.isActive)
      .map((r: typeof targetUser.roles[number]) => r.role);

    // 计算需要添加和移除的角色
    const rolesToAdd = roles.filter((r: string) => !currentActiveRoles.includes(r));
    const rolesToRemove = currentActiveRoles.filter((r: string) => !roles.includes(r));

    // 准备用户名和邮箱
    const userName = targetUser.name || targetUser.email?.split("@")[0] || "未命名";
    const baseEmail = targetUser.email || `user_${userId}@placeholder.local`;
    const emailParts = baseEmail.split("@");

    // 开始事务
    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 处理需要添加的角色
      for (const role of rolesToAdd) {
        // 检查是否已有该角色（可能是未激活的）
        const existingRole = targetUser.roles.find((r: typeof targetUser.roles[number]) => r.role === role);

        if (existingRole) {
          // 重新激活
          await tx.userRole.update({
            where: { id: existingRole.id },
            data: { isActive: true },
          });
        } else {
          // 创建新角色
          await tx.userRole.create({
            data: {
              userId,
              role,
              isActive: true,
              isPrimary: currentActiveRoles.length === 0 && rolesToAdd.indexOf(role) === 0,
            },
          });
        }

        // 为每个角色实体生成唯一的 email
        const roleEmail = `${emailParts[0]}+${role}@${emailParts[1] || "placeholder.local"}`;

        // 创建对应的角色实体并关联到 User（如果不存在）
        if (role === "student" && !targetUser.student) {
          const newStudent = await tx.student.create({
            data: {
              name: userName,
              email: roleEmail,
            },
          });
          await tx.user.update({
            where: { id: userId },
            data: { studentId: newStudent.id },
          });
        } else if (role === "parent" && !targetUser.parent) {
          const newParent = await tx.parent.create({
            data: {
              name: userName,
              email: roleEmail,
            },
          });
          await tx.user.update({
            where: { id: userId },
            data: { parentId: newParent.id },
          });
        } else if (role === "task_teacher" && !targetUser.taskTeacher) {
          const newTaskTeacher = await tx.taskTeacher.create({
            data: {
              name: userName,
              email: roleEmail,
            },
          });
          await tx.user.update({
            where: { id: userId },
            data: { taskTeacherId: newTaskTeacher.id },
          });
        } else if (role === "in_class_teacher" && !targetUser.inClassTeacher) {
          const newInClassTeacher = await tx.inClassTeacher.create({
            data: {
              name: userName,
              email: roleEmail,
            },
          });
          await tx.user.update({
            where: { id: userId },
            data: { inClassTeacherId: newInClassTeacher.id },
          });
        } else if (role === "admin" && !targetUser.admin) {
          const newAdmin = await tx.admin.create({
            data: {
              name: userName,
              email: roleEmail,
            },
          });
          await tx.user.update({
            where: { id: userId },
            data: { adminId: newAdmin.id },
          });
        }
      }

      // 处理需要移除的角色（设置为未激活，而不是删除）
      for (const role of rolesToRemove) {
        const existingRole = targetUser.roles.find((r: typeof targetUser.roles[number]) => r.role === role);
        if (existingRole) {
          await tx.userRole.update({
            where: { id: existingRole.id },
            data: { isActive: false },
          });
        }
      }

      // 确保至少有一个主要角色
      if (roles.length > 0) {
        const activeRoles = await tx.userRole.findMany({
          where: { userId, isActive: true },
        });

        const hasPrimary = activeRoles.some((r: typeof activeRoles[number]) => r.isPrimary);
        if (!hasPrimary && activeRoles.length > 0) {
          await tx.userRole.update({
            where: { id: activeRoles[0].id },
            data: { isPrimary: true },
          });
        }
      }
    });

    // 记录审计日志
    await prisma.auditLog.create({
      data: {
        actorId: me.id,
        actorEmail: me.email || "",
        targetId: userId,
        category: "role",
        action: "update",
        description: `修改用户角色: ${roles.join(", ")}`,
        severity: "info",
        success: true,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("修改用户角色失败:", error);

    // 返回更详细的错误信息
    const errorMessage = error instanceof Error ? error.message : "未知错误";

    // 检查是否是唯一约束冲突
    if (errorMessage.includes("Unique constraint")) {
      return NextResponse.json({
        error: "该用户的邮箱已被其他角色使用，请联系管理员处理"
      }, { status: 400 });
    }

    return NextResponse.json({ error: `操作失败: ${errorMessage}` }, { status: 500 });
  }
}
