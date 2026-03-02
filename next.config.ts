import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 启用 standalone 输出模式，用于 Docker 部署
  output: "standalone",

  // 图片优化配置
  images: {
    // 如果使用 CDN 或外部图片，添加域名
    // domains: ['example.com'],
    unoptimized: false,
  },

  // 服务端组件外部包（原生模块）
  serverExternalPackages: ["better-sqlite3", "pdfjs-dist", "pdf-parse", "canvas"],

  // API 请求体大小限制 (默认 4MB，这里增加到 50MB)
  experimental: {
    serverActions: {
      bodySizeLimit: "50mb",
    },
  },

  // Turbopack 配置（Next.js 16+ 默认使用 Turbopack）
  turbopack: {
    // 解析别名 - 将 canvas 指向 mock 模块
    resolveAlias: {
      canvas: "./lib/canvas-mock.js",
    },
  },
};

export default nextConfig;
