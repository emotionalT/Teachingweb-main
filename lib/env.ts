/**
 * 环境变量强校验
 *
 * 在应用启动时检查所有必填环境变量
 * 缺少任何必填变量将抛出清晰的错误信息
 */

interface EnvConfig {
  // 必填变量
  DATABASE_URL: string;
  SESSION_SECRET: string;
  NEXT_PUBLIC_APP_URL: string;

  // AI API Key（可选，如使用中转服务则不需要）
  AI_API_KEY?: string;

  // 可选变量
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  APP_NAME?: string;
  NODE_ENV?: string;

  // AI 中转服务配置（推荐使用）
  AI_GATEWAY_URL?: string;
  AI_GATEWAY_KEY?: string;

  // AI 模型版本配置
  AI_MODEL_VERSION?: string;  // "3" 或 "2.5"，默认 "3"
}

// 必填变量列表及说明
const REQUIRED_ENV_VARS: Array<{ key: keyof EnvConfig; description: string; hint: string }> = [
  {
    key: "DATABASE_URL",
    description: "数据库连接字符串",
    hint: "SQLite: file:./dev.db | PostgreSQL: postgresql://user:pass@host:5432/db",
  },
  {
    key: "SESSION_SECRET",
    description: "Session 加密密钥",
    hint: "至少32字符的随机字符串，可用 openssl rand -base64 32 生成",
  },
  {
    key: "NEXT_PUBLIC_APP_URL",
    description: "应用访问 URL",
    hint: "开发环境: http://localhost:3000 | 生产环境: https://your-domain.com",
  },
];

// 可选变量列表
const OPTIONAL_ENV_VARS: Array<{ key: keyof EnvConfig; description: string; default?: string }> = [
  { key: "AI_API_KEY", description: "AI 服务 API Key（如使用中转服务则不需要）" },
  { key: "RESEND_API_KEY", description: "Resend 邮件服务 API Key" },
  { key: "EMAIL_FROM", description: "发件人邮箱", default: "noreply@yourdomain.com" },
  { key: "APP_NAME", description: "应用名称", default: "TeachingWeb" },
  { key: "AI_GATEWAY_URL", description: "AI 中转服务地址（推荐配置）" },
  { key: "AI_GATEWAY_KEY", description: "AI 中转服务认证密钥" },
  { key: "AI_MODEL_VERSION", description: "AI 模型版本", default: "3" },
];

/**
 * 校验环境变量
 * 返回校验后的环境变量对象
 */
function validateEnv(): EnvConfig {
  const errors: string[] = [];
  const warnings: string[] = [];

  // 检查必填变量
  for (const { key, description, hint } of REQUIRED_ENV_VARS) {
    const value = process.env[key];
    if (!value || value.trim() === "") {
      errors.push(`  ❌ ${key}: ${description}\n     提示: ${hint}`);
    }
  }

  // 检查可选变量并给出警告
  for (const { key, description, default: defaultValue } of OPTIONAL_ENV_VARS) {
    const value = process.env[key];
    if (!value && defaultValue) {
      warnings.push(`  ⚠️  ${key}: ${description} (使用默认值: ${defaultValue})`);
    }
  }

  // 如果有错误，抛出详细信息
  if (errors.length > 0) {
    const errorMessage = `
╔══════════════════════════════════════════════════════════════════╗
║                    环境变量配置错误                               ║
╚══════════════════════════════════════════════════════════════════╝

以下必填环境变量未配置或为空:

${errors.join("\n\n")}

请在 .env 或 .env.local 文件中配置这些变量。
参考 .env.example 了解完整配置说明。

`;
    throw new Error(errorMessage);
  }

  // 输出警告
  if (warnings.length > 0 && process.env.NODE_ENV !== "production") {
    console.warn("\n⚠️  环境变量警告:\n" + warnings.join("\n") + "\n");
  }

  // 额外校验
  const sessionSecret = process.env.SESSION_SECRET!;
  if (sessionSecret.length < 32) {
    console.warn("⚠️  警告: SESSION_SECRET 长度小于32字符，建议使用更长的密钥");
  }

  if (process.env.NODE_ENV === "production") {
    // 生产环境额外检查
    const appUrl = process.env.NEXT_PUBLIC_APP_URL!;
    if (appUrl.includes("localhost") || appUrl.includes("127.0.0.1")) {
      console.warn("⚠️  警告: 生产环境中 NEXT_PUBLIC_APP_URL 仍指向 localhost");
    }
    if (!appUrl.startsWith("https://")) {
      console.warn("⚠️  警告: 生产环境建议使用 HTTPS");
    }
  }

  return {
    DATABASE_URL: process.env.DATABASE_URL!,
    SESSION_SECRET: process.env.SESSION_SECRET!,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL!,
    AI_API_KEY: process.env.AI_API_KEY,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    EMAIL_FROM: process.env.EMAIL_FROM || "noreply@yourdomain.com",
    APP_NAME: process.env.APP_NAME || "TeachingWeb",
    NODE_ENV: process.env.NODE_ENV,
    AI_GATEWAY_URL: process.env.AI_GATEWAY_URL,
    AI_GATEWAY_KEY: process.env.AI_GATEWAY_KEY,
    AI_MODEL_VERSION: process.env.AI_MODEL_VERSION || "3",
  };
}

// 导出校验后的环境变量
// 注意: 这会在模块加载时执行校验
let env: EnvConfig;

try {
  env = validateEnv();
} catch (error) {
  // 在开发环境打印错误，生产环境直接抛出
  if (process.env.NODE_ENV === "development") {
    console.error((error as Error).message);
    // 开发环境允许继续运行，但功能可能不完整
    env = {
      DATABASE_URL: process.env.DATABASE_URL || "",
      SESSION_SECRET: process.env.SESSION_SECRET || "",
      NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
      AI_API_KEY: process.env.AI_API_KEY,
      RESEND_API_KEY: process.env.RESEND_API_KEY,
      EMAIL_FROM: process.env.EMAIL_FROM || "noreply@yourdomain.com",
      APP_NAME: process.env.APP_NAME || "TeachingWeb",
      NODE_ENV: process.env.NODE_ENV,
      AI_GATEWAY_URL: process.env.AI_GATEWAY_URL,
      AI_GATEWAY_KEY: process.env.AI_GATEWAY_KEY,
      AI_MODEL_VERSION: process.env.AI_MODEL_VERSION || "3",
    };
  } else {
    throw error;
  }
}

export { env };

/**
 * 手动触发环境变量校验
 * 可在应用启动时调用以确保配置正确
 */
export function checkEnv(): void {
  validateEnv();
  console.log("✅ 环境变量校验通过");
}

/**
 * 获取应用基础 URL
 * 用于生成邮件链接等
 */
export function getAppUrl(): string {
  return env.NEXT_PUBLIC_APP_URL;
}

/**
 * 生成应用内的绝对 URL
 * @param path - 相对路径，如 "/activate" 或 "/reset-password"
 * @param params - URL 参数对象
 * @returns 完整的绝对 URL
 *
 * @example
 * buildUrl("/activate", { token: "abc123" })
 * // => "https://example.com/activate?token=abc123"
 */
export function buildUrl(path: string, params?: Record<string, string>): string {
  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, ""); // 移除尾部斜杠
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  let url = `${baseUrl}${normalizedPath}`;

  if (params && Object.keys(params).length > 0) {
    const searchParams = new URLSearchParams(params);
    url += `?${searchParams.toString()}`;
  }

  return url;
}

/**
 * 生成激活账号链接
 */
export function buildActivationUrl(token: string): string {
  return buildUrl("/activate", { token });
}

/**
 * 生成密码重置链接
 */
export function buildPasswordResetUrl(token: string): string {
  return buildUrl("/reset-password", { token });
}

/**
 * 生成家长注册链接
 */
export function buildParentRegisterUrl(code: string): string {
  return buildUrl("/register/parent", { code });
}

/**
 * 检查是否为生产环境
 */
export function isProduction(): boolean {
  return env.NODE_ENV === "production";
}

/**
 * 检查邮件服务是否可用
 */
export function isEmailEnabled(): boolean {
  return !!env.RESEND_API_KEY;
}
