import { NextRequest, NextResponse } from "next/server";
import { verifyLogin, setUserSession } from "../../../lib/auth-help";

export async function POST(request: NextRequest) {
  try {
    const { email, password } = await request.json();

    const user = await verifyLogin(email, password);

    if (!user) {
      return NextResponse.json(
        { error: "邮箱或密码错误" },
        { status: 401 }
      );
    }

    await setUserSession(user.id);

    return NextResponse.json({ success: true, user });
  } catch (error) {
    console.error("登录错误:", error);
    return NextResponse.json(
      { error: "登录失败" },
      { status: 500 }
    );
  }
}