// app/api/auth/mock-login/route.ts
// 开发环境模拟登录接口
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "../../../../lib/prisma";
import bcrypt from "bcryptjs";

type Body = {
  email?: string;
  role?: string;
};

function safeJsonParse(raw: string): { ok: true; data: unknown } | { ok: false; error: string } {
  try {
    return { ok: true, data: JSON.parse(raw) };
  } catch (e: unknown) {
    return { ok: false, error: e instanceof Error ? e.message : "JSON.parse failed" };
  }
}

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get("content-type") || "";

    const raw = await req.text();
    const parsed = safeJsonParse(raw);

    if (!parsed.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: "Invalid JSON body",
          detail: parsed.error,
          hint: "请确认 Thunder Client 的 Body 是 JSON，并且请求头 Content-Type=application/json",
          receivedContentType: contentType,
          receivedRaw: raw,
        },
        { status: 400 }
      );
    }

    const body: Body = (parsed.data as Body) ?? {};
    const email = body.email;
    const role = body.role;

    if (!email || !role) {
      return NextResponse.json(
        {
          ok: false,
          error: "email and role are required",
          received: { email: email ?? null, role: role ?? null },
          receivedContentType: contentType,
          receivedRaw: raw,
        },
        { status: 400 }
      );
    }

    // 查找或创建用户
    let user = await prisma.user.findUnique({
      where: { email },
      include: { roles: true },
    });

    if (!user) {
      // 创建新用户
      const hashedPassword = await bcrypt.hash("mock123456", 10);
      user = await prisma.user.create({
        data: {
          email,
          password: hashedPassword,
          name: email.split("@")[0],
          status: "active",
          activatedAt: new Date(),
        },
        include: { roles: true },
      });
    }

    // 检查是否已有该角色
    const hasRole = user.roles.some((r: typeof user.roles[number]) => r.role === role && r.isActive);

    if (!hasRole) {
      // 添加角色
      await prisma.userRole.create({
        data: {
          userId: user.id,
          role,
          isPrimary: user.roles.length === 0,
          isActive: true,
        },
      });

      // 为角色创建详情表记录
      if (role === "admin") {
        await prisma.admin.upsert({
          where: { email },
          update: {},
          create: {
            name: user.name || email.split("@")[0],
            email,
            user: { connect: { id: user.id } },
          },
        });
      } else if (role === "task_teacher") {
        await prisma.taskTeacher.upsert({
          where: { email },
          update: {},
          create: {
            name: user.name || email.split("@")[0],
            email,
            user: { connect: { id: user.id } },
          },
        });
      } else if (role === "in_class_teacher") {
        await prisma.inClassTeacher.upsert({
          where: { email },
          update: {},
          create: {
            name: user.name || email.split("@")[0],
            email,
            user: { connect: { id: user.id } },
          },
        });
      } else if (role === "parent") {
        await prisma.parent.upsert({
          where: { email },
          update: {},
          create: {
            name: user.name || email.split("@")[0],
            email,
            user: { connect: { id: user.id } },
          },
        });
      } else if (role === "student") {
        await prisma.student.upsert({
          where: { email },
          update: {},
          create: {
            name: user.name || email.split("@")[0],
            email,
            user: { connect: { id: user.id } },
          },
        });
      }
    }

    // 设置登录 cookie
    const cookieStore = await cookies();
    cookieStore.set("userId", user.id, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
    });

    // 重新获取用户信息
    const updatedUser = await prisma.user.findUnique({
      where: { id: user.id },
      include: { roles: true },
    });

    return NextResponse.json({ ok: true, user: updatedUser }, { status: 200 });
  } catch (err: unknown) {
    console.error("POST /api/auth/mock-login error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}
