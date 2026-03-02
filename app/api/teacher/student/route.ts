import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const students = await prisma.user.findMany({
    where: {
      roles: { some: { role: "student", isActive: true } },
    },
    select: { id: true, email: true, name: true },
    orderBy: [{ email: "asc" }],
  });

  return NextResponse.json({ ok: true, students });
}
