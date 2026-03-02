# TeachingWeb 部署指南

## 目录

1. [环境要求](#环境要求)
2. [快速开始 (Docker)](#快速开始-docker)
3. [手动部署](#手动部署)
4. [SSL 证书配置](#ssl-证书配置)
5. [数据库迁移](#数据库迁移)
6. [初始管理员](#初始管理员)
7. [常见问题](#常见问题)

---

## 环境要求

- **Node.js**: 20.x 或更高版本
- **数据库**: PostgreSQL 15+ (推荐) 或 SQLite (仅开发)
- **Docker**: 24.x+ (可选，推荐)
- **内存**: 最低 1GB，推荐 2GB+
- **存储**: 最低 10GB (视上传文件量而定)

---

## 快速开始 (Docker)

### 1. 准备环境变量

```bash
# 复制环境变量模板
cp .env.production.example .env

# 编辑环境变量
nano .env
```

**必须配置的变量:**

```env
NODE_ENV=production
DATABASE_URL=postgresql://teachingweb:your-password@db:5432/teachingweb
NEXT_PUBLIC_APP_URL=https://your-domain.com
SESSION_SECRET=<生成: openssl rand -base64 32>
AI_GATEWAY_URL=http://your-gateway-server:3001
AI_GATEWAY_KEY=your-gateway-key
```

### 2. 启动服务

```bash
# 构建并启动所有服务
docker-compose up -d

# 查看日志
docker-compose logs -f app
```

### 3. 初始化数据库

```bash
# 运行数据库迁移
docker-compose exec app npx prisma migrate deploy

# 创建初始管理员
docker-compose exec app npx tsx scripts/seedAdmin.ts
```

### 4. 验证部署

访问 `https://your-domain.com` 并使用初始管理员账号登录。

---

## 手动部署

### 1. 安装依赖

```bash
npm ci --production=false
```

### 2. 配置环境变量

```bash
cp .env.production.example .env.production
# 编辑 .env.production 配置所有必填项
```

### 3. 生成 Prisma Client

```bash
npx prisma generate
```

### 4. 运行数据库迁移

```bash
npx prisma migrate deploy
```

### 5. 构建应用

```bash
npm run build
```

### 6. 创建初始管理员

```bash
npx tsx scripts/seedAdmin.ts
```

### 7. 启动应用

```bash
# 生产环境启动
npm start

# 或使用 PM2
pm2 start npm --name "teachingweb" -- start
```

---

## SSL 证书配置

### 使用 Let's Encrypt (推荐)

```bash
# 创建证书目录
mkdir -p nginx/ssl

# 使用 certbot 获取证书
certbot certonly --webroot -w /var/www/certbot -d your-domain.com

# 复制证书到 nginx 目录
cp /etc/letsencrypt/live/your-domain.com/fullchain.pem nginx/ssl/
cp /etc/letsencrypt/live/your-domain.com/privkey.pem nginx/ssl/
```

### 自动续期

添加到 crontab:

```bash
0 0 1 * * certbot renew --quiet && docker-compose restart nginx
```

---

## 数据库迁移

### 生产环境迁移

```bash
# 应用所有迁移
npx prisma migrate deploy
```

### 数据库备份

```bash
# PostgreSQL 备份
pg_dump -U teachingweb teachingweb > backup_$(date +%Y%m%d).sql

# 恢复
psql -U teachingweb teachingweb < backup_20240101.sql
```

---

## 初始管理员

首次部署后，运行以下命令创建初始管理员:

```bash
npx tsx scripts/seedAdmin.ts
```

**默认账号:**
- 邮箱: `yuzhiyan0319@gmail.com`
- 密码: `admin123`
- **首次登录后会强制修改密码**

可通过环境变量自定义:

```bash
ADMIN_EMAIL=admin@example.com \
ADMIN_PASSWORD=your-password \
ADMIN_NAME=管理员 \
npx tsx scripts/seedAdmin.ts
```

---

## 环境变量说明

| 变量 | 必填 | 说明 |
|------|------|------|
| `NODE_ENV` | 是 | 设为 `production` |
| `DATABASE_URL` | 是 | PostgreSQL 连接字符串 |
| `NEXT_PUBLIC_APP_URL` | 是 | 应用访问 URL (HTTPS) |
| `SESSION_SECRET` | 是 | 至少32字符的随机密钥 |
| `AI_GATEWAY_URL` | 推荐 | AI 中转服务地址 |
| `AI_GATEWAY_KEY` | 推荐 | AI 中转服务密钥 |
| `RESEND_API_KEY` | 推荐 | 邮件服务 API Key |
| `EMAIL_FROM` | 推荐 | 发件人邮箱 |
| `APP_NAME` | 否 | 应用显示名称 |

---

## 常见问题

### Q: Docker 构建失败，提示 canvas 相关错误

A: canvas 需要原生依赖，确保 Dockerfile 中包含必要的构建工具:

```dockerfile
RUN apk add --no-cache python3 make g++ cairo-dev pango-dev jpeg-dev giflib-dev
```

### Q: 数据库连接失败

A: 检查以下几点:
1. PostgreSQL 服务是否启动
2. DATABASE_URL 格式是否正确
3. 防火墙是否允许 5432 端口

### Q: 邮件发送失败

A: 确保:
1. RESEND_API_KEY 正确
2. 发件人域名已在 Resend 验证
3. EMAIL_FROM 使用已验证的域名

### Q: AI 批改超时

A: 在 Nginx 配置中增加超时时间:

```nginx
location /api {
    proxy_read_timeout 180s;
    proxy_send_timeout 180s;
}
```

### Q: 如何查看日志

```bash
# Docker 环境
docker-compose logs -f app

# PM2 环境
pm2 logs teachingweb
```

---

## 监控建议

1. **应用监控**: 接入 Sentry 或类似服务
2. **服务器监控**: 使用 Prometheus + Grafana
3. **日志收集**: 配置 ELK Stack 或 Loki
4. **数据库备份**: 设置每日自动备份

---

## 安全检查清单

- [ ] 所有 API Key 已更新为生产密钥
- [ ] SESSION_SECRET 已重新生成
- [ ] HTTPS 已启用
- [ ] 数据库密码足够强
- [ ] 防火墙仅开放必要端口 (80, 443)
- [ ] 定期备份已配置
- [ ] 日志监控已启用
