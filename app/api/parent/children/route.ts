import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

/**
 * GET /api/parent/children
 * Get list of children linked to the parent
 */
export async function GET() {
  const me = await getCurrentUser();
  if (!me) {
    return NextResponse.json({ ok: false, error: "Not logged in" }, { status: 401 });
  }

  try {
    // Get the parent's User record
    const user = await prisma.user.findUnique({
      where: { id: me.id },
      include: {
        roles: true,
        parent: {
          include: {
            children: {
              include: {
                child: {
                  select: {
                    id: true,
                    name: true,
                    email: true,
                    studentClass: {
                      select: {
                        name: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!user || me.activeRole !== "parent" || !user.parent) {
      return NextResponse.json({ ok: false, error: "Not a parent" }, { status: 403 });
    }

    const children = user.parent.children.map((pc) => ({
      id: pc.child.id,
      name: pc.child.name || pc.child.email,
      email: pc.child.email,
      className: pc.child.studentClass?.name,
    }));

    return NextResponse.json({ ok: true, children });
  } catch (error) {
    console.error("Failed to fetch children:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to fetch children" },
      { status: 500 }
    );
  }
}
