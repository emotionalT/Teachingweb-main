import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { logUserUpdate, logUserDelete } from "@/lib/audit";
import { getCurrentAdmin } from "@/lib/auth";

// PATCH - 编辑用户信息（邮箱、姓名）
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "未授权" }, { status: 401 });
  }

  const headersList = await headers();
  const ip = headersList.get("x-forwarded-for") || headersList.get("x-real-ip") || "unknown";

  try {
    const { id: userId } = await params;
    const { email, name } = await request.json();

    // 至少要提供一个字段
    if (email === undefined && name === undefined) {
      return NextResponse.json(
        { error: "请提供要修改的字段" },
        { status: 400 }
      );
    }

    // 查找用户
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        admin: true,
        taskTeacher: true,
        inClassTeacher: true,
        student: true,
        parent: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "用户不存在" },
        { status: 404 }
      );
    }

    // 检查用户是否已被删除
    if (user.deletedAt) {
      return NextResponse.json(
        { error: "用户已被删除，无法编辑" },
        { status: 400 }
      );
    }

    // 验证邮箱唯一性（如果要修改邮箱）
    if (email && email !== user.email) {
      const existingUser = await prisma.user.findUnique({
        where: { email },
      });
      if (existingUser) {
        return NextResponse.json(
          { error: "该邮箱已被其他用户使用" },
          { status: 400 }
        );
      }
    }

    // 记录变更
    const changes: { field: string; oldValue: string | null; newValue: string | null }[] = [];

    if (email !== undefined && email !== user.email) {
      changes.push({ field: "email", oldValue: user.email, newValue: email });
    }
    if (name !== undefined && name !== user.name) {
      changes.push({ field: "name", oldValue: user.name, newValue: name });
    }

    if (changes.length === 0) {
      return NextResponse.json({ success: true, message: "无需修改" });
    }

    // 更新用户信息
    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 更新主用户表
      const updateData: Prisma.UserUpdateInput = {};
      if (email !== undefined) updateData.email = email;
      if (name !== undefined) updateData.name = name;

      await tx.user.update({
        where: { id: userId },
        data: updateData,
      });

      // 同步更新角色表中的 name 和 email
      if (name !== undefined || email !== undefined) {
        // Admin 表
        if (user.admin) {
          await tx.admin.update({
            where: { id: user.admin.id },
            data: {
              ...(name !== undefined && { name }),
              ...(email !== undefined && { email }),
            },
          });
        }

        // TaskTeacher 表
        if (user.taskTeacher) {
          await tx.taskTeacher.update({
            where: { id: user.taskTeacher.id },
            data: {
              ...(name !== undefined && { name }),
              ...(email !== undefined && { email }),
            },
          });
        }

        // InClassTeacher 表
        if (user.inClassTeacher) {
          await tx.inClassTeacher.update({
            where: { id: user.inClassTeacher.id },
            data: {
              ...(name !== undefined && { name }),
              ...(email !== undefined && { email }),
            },
          });
        }

        // Student 表
        if (user.student) {
          await tx.student.update({
            where: { id: user.student.id },
            data: {
              ...(name !== undefined && { name }),
              ...(email !== undefined && { email }),
            },
          });
        }

        // Parent 表
        if (user.parent) {
          await tx.parent.update({
            where: { id: user.parent.id },
            data: {
              ...(name !== undefined && { name }),
              ...(email !== undefined && { email }),
            },
          });
        }
      }
    });

    // 记录审计日志
    await logUserUpdate(
      admin.id,
      admin.email,
      userId,
      email || user.email,
      changes,
      ip
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("修改用户信息失败:", error);
    return NextResponse.json(
      { error: "操作失败" },
      { status: 500 }
    );
  }
}

// DELETE - 软删除用户
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "未授权" }, { status: 401 });
  }

  const headersList = await headers();
  const ip = headersList.get("x-forwarded-for") || headersList.get("x-real-ip") || "unknown";

  try {
    const { id: userId } = await params;
    const { reason } = await request.json();

    if (!reason) {
      return NextResponse.json(
        { error: "请提供删除原因" },
        { status: 400 }
      );
    }

    // 不能删除自己
    if (userId === admin.id) {
      return NextResponse.json(
        { error: "不能删除自己的账号" },
        { status: 400 }
      );
    }

    // 查找用户
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { parent: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: "用户不存在" },
        { status: 404 }
      );
    }

    // 检查是否已被删除
    if (user.deletedAt) {
      return NextResponse.json(
        { error: "用户已被删除" },
        { status: 400 }
      );
    }

    // 软删除用户
    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 更新用户状态
      await tx.user.update({
        where: { id: userId },
        data: {
          status: "deleted",
          deletedAt: new Date(),
          deletedById: admin.id,
          deletedReason: reason,
        },
      });

      // 冻结家长绑定关系（如果是学生）
      const parentBindings = await tx.parentChild.findMany({
        where: { childId: userId, status: "active" },
      });

      if (parentBindings.length > 0) {
        await tx.parentChild.updateMany({
          where: { childId: userId, status: "active" },
          data: {
            status: "frozen",
            frozenAt: new Date(),
            frozenReason: `学生账号被删除: ${reason}`,
          },
        });
      }

      // 如果是家长被删除，冻结其所有绑定关系
      if (user.parent) {
        await tx.parentChild.updateMany({
          where: { parentId: user.parent.id, status: "active" },
          data: {
            status: "frozen",
            frozenAt: new Date(),
            frozenReason: `家长账号被删除: ${reason}`,
          },
        });
      }
    });

    // 记录审计日志
    await logUserDelete(
      admin.id,
      admin.email,
      userId,
      user.email,
      reason,
      ip
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("删除用户失败:", error);
    return NextResponse.json(
      { error: "操作失败" },
      { status: 500 }
    );
  }
}
