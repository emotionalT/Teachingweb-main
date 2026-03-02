import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

/**
 * POST /api/parent/link-child
 * Link a child to parent account using invitation code
 */
export async function POST(req: Request) {
  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json({ ok: false, error: "Not logged in" }, { status: 401 });
  }

  try {
    const { code } = await req.json();

    if (!code) {
      return NextResponse.json(
        { ok: false, error: "Invitation code is required" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: me.id },
      include: {
        roles: true,
        parent: {
          include: {
            children: true,
          },
        },
      },
    });

    if (!user || me.activeRole !== "parent" || !user.parent) {
      return NextResponse.json({ ok: false, error: "Not a parent" }, { status: 403 });
    }

    if (user.parent.children.length >= 2) {
      return NextResponse.json(
        { ok: false, error: "You can only link up to 2 children" },
        { status: 400 }
      );
    }

    const invitation = await prisma.parentInvitation.findUnique({
      where: { code: code.toUpperCase() },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!invitation) {
      return NextResponse.json(
        { ok: false, error: "Invalid invitation code" },
        { status: 404 }
      );
    }

    if (invitation.expiresAt < new Date()) {
      return NextResponse.json(
        { ok: false, error: "Invitation code has expired" },
        { status: 400 }
      );
    }

    if (invitation.usedAt) {
      return NextResponse.json(
        { ok: false, error: "Invitation code has already been used" },
        { status: 400 }
      );
    }

    const existingLink = user.parent.children.find(
      (pc) => pc.childId === invitation.studentId
    );
    if (existingLink) {
      return NextResponse.json(
        { ok: false, error: "This child is already linked to your account" },
        { status: 400 }
      );
    }

    await prisma.$transaction([
      prisma.parentChild.create({
        data: {
          parentId: user.parent.id,
          childId: invitation.studentId,
        },
      }),
      prisma.parentInvitation.update({
        where: { id: invitation.id },
        data: {
          usedAt: new Date(),
          usedById: me.id,
        },
      }),
    ]);

    return NextResponse.json({
      ok: true,
      child: {
        id: invitation.student.id,
        name: invitation.student.name || invitation.student.email,
      },
      message: "Child linked successfully",
    });
  } catch (error) {
    console.error("Failed to link child:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to link child" },
      { status: 500 }
    );
  }
}
