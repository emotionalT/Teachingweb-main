import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  // 返回用户信息，包括 mustChangePassword 和 activeRole
  return NextResponse.json({
    ok: true,
    ...user,
    user, // 保持向后兼容
  });
}
