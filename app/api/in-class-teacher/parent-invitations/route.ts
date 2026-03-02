import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// 生成6位邀请码
function generateInviteCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// 获取学生的邀请码列表
export async function GET(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!currentUser.inClassTeacher) {
      return NextResponse.json({ error: "Not an in-class teacher" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const studentId = searchParams.get("studentId");

    if (!studentId) {
      return NextResponse.json({ error: "Student ID required" }, { status: 400 });
    }

    // 验证随堂教师身份
    const inClassTeacher = await prisma.inClassTeacher.findUnique({
      where: { id: currentUser.inClassTeacher.id },
    });

    if (!inClassTeacher || !inClassTeacher.classId) {
      return NextResponse.json({ error: "Not an in-class teacher or not assigned" }, { status: 403 });
    }

    // 验证学生属于该班级
    const student = await prisma.user.findUnique({
      where: { id: studentId },
    });

    if (!student || student.studentClassId !== inClassTeacher.classId) {
      return NextResponse.json({ error: "Student not in your class" }, { status: 403 });
    }

    // 获取该学生的有效邀请码
    const invitations = await prisma.parentInvitation.findMany({
      where: {
        studentId,
        expiresAt: { gt: new Date() },
        usedAt: null,
      },
      orderBy: { createdAt: "desc" },
    });

    // 获取已绑定的家长
    const linkedParents = await prisma.parentChild.findMany({
      where: { childId: studentId },
      include: {
        parent: {
          include: {
            user: {
              select: { name: true, email: true },
            },
          },
        },
      },
    });

    return NextResponse.json({
      ok: true,
      invitations: invitations.map(inv => ({
        id: inv.id,
        code: inv.code,
        expiresAt: inv.expiresAt.toISOString(),
        createdAt: inv.createdAt.toISOString(),
      })),
      linkedParents: linkedParents.map(lp => ({
        id: lp.id,
        parentName: lp.parent.user?.name || "Unknown",
        parentEmail: lp.parent.user?.email || "",
        linkedAt: lp.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("Get invitations error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// 创建新邀请码
export async function POST(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!currentUser.inClassTeacher) {
      return NextResponse.json({ error: "Not an in-class teacher" }, { status: 403 });
    }

    const { studentId } = await request.json();

    if (!studentId) {
      return NextResponse.json({ error: "Student ID required" }, { status: 400 });
    }

    // 验证随堂教师身份
    const inClassTeacher = await prisma.inClassTeacher.findUnique({
      where: { id: currentUser.inClassTeacher.id },
    });

    if (!inClassTeacher || !inClassTeacher.classId) {
      return NextResponse.json({ error: "Not an in-class teacher or not assigned" }, { status: 403 });
    }

    // 验证学生属于该班级
    const student = await prisma.user.findUnique({
      where: { id: studentId },
    });

    if (!student || student.studentClassId !== inClassTeacher.classId) {
      return NextResponse.json({ error: "Student not in your class" }, { status: 403 });
    }

    // 检查该学生已有的家长数量
    const existingParents = await prisma.parentChild.count({
      where: { childId: studentId },
    });

    if (existingParents >= 2) {
      return NextResponse.json({ error: "Student already has 2 parents linked" }, { status: 400 });
    }

    // 生成唯一邀请码
    let code: string;
    let attempts = 0;
    do {
      code = generateInviteCode();
      const existing = await prisma.parentInvitation.findFirst({
        where: { code, usedAt: null },
      });
      if (!existing) break;
      attempts++;
    } while (attempts < 10);

    if (attempts >= 10) {
      return NextResponse.json({ error: "Failed to generate unique code" }, { status: 500 });
    }

    // 创建邀请(7天有效期)
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    const invitation = await prisma.parentInvitation.create({
      data: {
        studentId,
        createdById: currentUser.id,
        code,
        expiresAt,
      },
    });

    return NextResponse.json({
      ok: true,
      invitation: {
        id: invitation.id,
        code: invitation.code,
        expiresAt: invitation.expiresAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("Create invitation error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
