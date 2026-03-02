import { NextResponse } from "next/server";

/**
 * 健康检查端点
 * 用于 Docker 健康检查和负载均衡器探针
 */
export async function GET() {
  return NextResponse.json(
    {
      status: "healthy",
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || "0.1.0",
    },
    { status: 200 }
  );
}
