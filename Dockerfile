# ===========================================
# TeachingWeb Dockerfile
# 多阶段构建，优化镜像大小
# ===========================================

# ===== 基础镜像 =====
FROM node:20-alpine AS base
RUN apk add --no-cache libc6-compat openssl

# ===== 依赖安装阶段 =====
FROM base AS deps
WORKDIR /app

# 复制依赖文件
COPY package.json package-lock.json* ./
COPY prisma ./prisma/

# 安装依赖 (包括 canvas 等原生模块需要的构建工具)
RUN apk add --no-cache python3 make g++ cairo-dev pango-dev jpeg-dev giflib-dev
RUN npm ci

# 生成 Prisma Client
RUN npx prisma generate

# ===== 构建阶段 =====
FROM base AS builder
WORKDIR /app

# 复制依赖
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# 设置环境变量
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

# 构建应用
RUN npm run build

# ===== 生产运行阶段 =====
FROM base AS runner
WORKDIR /app

# 创建非 root 用户
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# 安装运行时依赖 (canvas 等原生模块)
RUN apk add --no-cache cairo pango jpeg giflib

# 复制必要文件
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/scripts ./scripts

# 复制构建产物 (standalone 模式)
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# 复制 node_modules (包含 Prisma Client)
COPY --from=deps --chown=nextjs:nodejs /app/node_modules ./node_modules

# 创建上传目录
RUN mkdir -p /app/uploads && chown -R nextjs:nodejs /app/uploads

# 设置环境变量
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# 切换用户
USER nextjs

# 暴露端口
EXPOSE 3000

# 启动命令
CMD ["node", "server.js"]
