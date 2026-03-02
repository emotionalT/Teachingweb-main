import { Resend } from 'resend';
import { prisma } from './prisma';
import { env, buildActivationUrl, buildPasswordResetUrl } from './env';

// 环境变量配置
const RESEND_API_KEY = env.RESEND_API_KEY;
const DEFAULT_FROM_EMAIL = env.EMAIL_FROM || 'noreply@yourdomain.com';
const DEFAULT_APP_NAME = env.APP_NAME || '教学管理系统';

// 邮件模板类型
export interface EmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
  mock?: boolean;
}

// 邮件配置类型
export interface EmailConfig {
  provider: 'resend' | 'smtp' | 'mock';
  senderEmail: string;
  senderName: string;
}

// 获取邮件配置（从数据库或环境变量）
export async function getEmailConfig(): Promise<EmailConfig> {
  try {
    const configs = await prisma.systemConfig.findMany({
      where: {
        key: {
          in: ['email.emailProvider', 'email.senderEmail', 'email.senderName']
        }
      }
    });

    const configMap: Record<string, string> = {};
    for (const config of configs) {
      configMap[config.key] = config.value;
    }

    return {
      provider: (configMap['email.emailProvider'] as EmailConfig['provider']) || 'mock',
      senderEmail: configMap['email.senderEmail'] || DEFAULT_FROM_EMAIL,
      senderName: configMap['email.senderName'] || DEFAULT_APP_NAME,
    };
  } catch {
    // 如果数据库查询失败，使用默认配置
    return {
      provider: 'mock',
      senderEmail: DEFAULT_FROM_EMAIL,
      senderName: DEFAULT_APP_NAME,
    };
  }
}

// 获取 Resend 客户端
function getResendClient(): Resend | null {
  if (!RESEND_API_KEY) return null;
  return new Resend(RESEND_API_KEY);
}

// Mock 发送函数（开发环境使用）
function mockSend(to: string, subject: string): EmailResult {
  console.log(`[MOCK EMAIL] To: ${to}, Subject: ${subject}`);
  return { success: true, messageId: `mock-${Date.now()}`, mock: true };
}

/**
 * 发送通用邮件
 */
export async function sendEmail(options: {
  to: string;
  subject: string;
  html: string;
}): Promise<EmailResult> {
  const config = await getEmailConfig();

  // Mock 模式
  if (config.provider === 'mock') {
    console.log(`[MOCK EMAIL] To: ${options.to}, Subject: ${options.subject}`);
    console.log(`[MOCK EMAIL] Content preview: ${options.html.slice(0, 200)}...`);
    return mockSend(options.to, options.subject);
  }

  // Resend 模式
  if (config.provider === 'resend') {
    const resend = getResendClient();
    if (!resend) {
      return {
        success: false,
        error: 'Resend API Key 未配置，请在环境变量中设置 RESEND_API_KEY'
      };
    }

    try {
      const { data, error } = await resend.emails.send({
        from: `${config.senderName} <${config.senderEmail}>`,
        to: [options.to],
        subject: options.subject,
        html: options.html,
      });

      if (error) {
        console.error('Resend 发送失败:', error);
        return { success: false, error: error.message };
      }

      return { success: true, messageId: data?.id };
    } catch (err) {
      console.error('发送邮件异常:', err);
      return { success: false, error: err instanceof Error ? err.message : '发送失败' };
    }
  }

  // SMTP 模式（暂未实现）
  if (config.provider === 'smtp') {
    return { success: false, error: 'SMTP 模式暂未实现' };
  }

  return { success: false, error: '未知的邮件服务商配置' };
}

/**
 * 发送两步验证码邮件
 */
export async function sendTwoFactorCodeEmail(
  to: string,
  name: string,
  code: string
): Promise<EmailResult> {
  const config = await getEmailConfig();
  const appName = config.senderName || DEFAULT_APP_NAME;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>两步验证码</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #4F46E5; color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
        .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
        .code { font-size: 32px; font-weight: bold; letter-spacing: 8px; background: #e5e7eb; padding: 20px; text-align: center; border-radius: 8px; margin: 20px 0; color: #4F46E5; }
        .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 14px; }
        .warning { background: #FEF3C7; border: 1px solid #F59E0B; padding: 12px; border-radius: 6px; margin-top: 20px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>${appName}</h1>
        </div>
        <div class="content">
          <h2>您好，${name}！</h2>
          <p>您的两步验证码是：</p>
          <div class="code">${code}</div>
          <div class="warning">
            <strong>注意：</strong>
            <ul style="margin: 10px 0 0 0; padding-left: 20px;">
              <li>此验证码将在 5 分钟后失效</li>
              <li>请勿将验证码告知他人</li>
              <li>如果您没有尝试登录，请立即修改密码</li>
            </ul>
          </div>
        </div>
        <div class="footer">
          <p>此邮件由系统自动发送，请勿回复。</p>
          <p>&copy; ${new Date().getFullYear()} ${appName}</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to,
    subject: `${appName} - 两步验证码`,
    html,
  });
}

/**
 * 发送账号激活邮件
 */
export async function sendActivationEmail(
  to: string,
  name: string,
  activationToken: string
): Promise<EmailResult> {
  const config = await getEmailConfig();
  const appName = config.senderName || DEFAULT_APP_NAME;
  const activationUrl = buildActivationUrl(activationToken);

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>账号激活</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #4F46E5; color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
        .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
        .button { display: inline-block; background: #4F46E5; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
        .button:hover { background: #4338CA; }
        .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 14px; }
        .warning { background: #FEF3C7; border: 1px solid #F59E0B; padding: 12px; border-radius: 6px; margin-top: 20px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>${appName}</h1>
        </div>
        <div class="content">
          <h2>您好，${name}！</h2>
          <p>您的账号已创建成功。请点击下方按钮激活账号并设置密码：</p>
          <p style="text-align: center;">
            <a href="${activationUrl}" class="button">激活账号</a>
          </p>
          <p>或者复制以下链接到浏览器中打开：</p>
          <p style="word-break: break-all; background: #e5e7eb; padding: 10px; border-radius: 4px; font-size: 14px;">
            ${activationUrl}
          </p>
          <div class="warning">
            <strong>注意：</strong>此链接将在 24 小时后失效。如链接失效，请联系管理员重新发送。
          </div>
        </div>
        <div class="footer">
          <p>此邮件由系统自动发送，请勿回复。</p>
          <p>&copy; ${new Date().getFullYear()} ${appName}</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to,
    subject: `欢迎加入${appName} - 请激活您的账号`,
    html,
  });
}

/**
 * 发送密码重置邮件
 */
export async function sendPasswordResetEmail(
  to: string,
  name: string,
  resetToken: string
): Promise<EmailResult> {
  const config = await getEmailConfig();
  const appName = config.senderName || DEFAULT_APP_NAME;
  const resetUrl = buildPasswordResetUrl(resetToken);

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>密码重置</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #DC2626; color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
        .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
        .button { display: inline-block; background: #DC2626; color: white !important; padding: 14px 28px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
        .button:hover { background: #B91C1C; }
        .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 14px; }
        .warning { background: #FEE2E2; border: 1px solid #EF4444; padding: 12px; border-radius: 6px; margin-top: 20px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>密码重置</h1>
        </div>
        <div class="content">
          <h2>您好，${name}！</h2>
          <p>我们收到了您的密码重置请求。请点击下方按钮重置您的密码：</p>
          <p style="text-align: center;">
            <a href="${resetUrl}" class="button">重置密码</a>
          </p>
          <p>或者复制以下链接到浏览器中打开：</p>
          <p style="word-break: break-all; background: #e5e7eb; padding: 10px; border-radius: 4px; font-size: 14px;">
            ${resetUrl}
          </p>
          <div class="warning">
            <strong>安全提示：</strong>
            <ul style="margin: 10px 0 0 0; padding-left: 20px;">
              <li>此链接将在 1 小时后失效</li>
              <li>如果您没有请求重置密码，请忽略此邮件</li>
              <li>请勿将此链接分享给他人</li>
            </ul>
          </div>
        </div>
        <div class="footer">
          <p>此邮件由系统自动发送，请勿回复。</p>
          <p>&copy; ${new Date().getFullYear()} ${appName}</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to,
    subject: `${appName} - 密码重置请求`,
    html,
  });
}

/**
 * 发送账号禁用通知邮件
 */
export async function sendAccountDisabledEmail(
  to: string,
  name: string,
  reason?: string
): Promise<EmailResult> {
  const config = await getEmailConfig();
  const appName = config.senderName || DEFAULT_APP_NAME;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>账号状态变更</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #6B7280; color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
        .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
        .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 14px; }
        .info { background: #E5E7EB; padding: 12px; border-radius: 6px; margin-top: 20px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>账号状态变更</h1>
        </div>
        <div class="content">
          <h2>您好，${name}！</h2>
          <p>您在${appName}的账号已被暂时禁用。</p>
          ${reason ? `<p><strong>原因：</strong>${reason}</p>` : ''}
          <div class="info">
            <p>如有疑问，请联系系统管理员。</p>
          </div>
        </div>
        <div class="footer">
          <p>此邮件由系统自动发送，请勿回复。</p>
          <p>&copy; ${new Date().getFullYear()} ${appName}</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to,
    subject: `${appName} - 账号状态变更通知`,
    html,
  });
}

/**
 * 发送角色变更通知邮件
 */
export async function sendRoleChangeEmail(
  to: string,
  name: string,
  addedRoles: string[],
  removedRoles: string[]
): Promise<EmailResult> {
  const config = await getEmailConfig();
  const appName = config.senderName || DEFAULT_APP_NAME;

  const roleNameMap: Record<string, string> = {
    student: '学生',
    parent: '家长',
    in_class_teacher: '随堂教师',
    task_teacher: '任务教师',
    admin: '管理员',
  };

  const formatRoles = (roles: string[]) => roles.map(r => roleNameMap[r] || r).join('、');

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>角色变更</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #4F46E5; color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
        .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
        .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 14px; }
        .added { color: #059669; }
        .removed { color: #DC2626; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>角色权限变更</h1>
        </div>
        <div class="content">
          <h2>您好，${name}！</h2>
          <p>您在${appName}的角色权限已更新：</p>
          ${addedRoles.length > 0 ? `<p class="added"><strong>新增角色：</strong>${formatRoles(addedRoles)}</p>` : ''}
          ${removedRoles.length > 0 ? `<p class="removed"><strong>移除角色：</strong>${formatRoles(removedRoles)}</p>` : ''}
          <p style="margin-top: 20px;">请重新登录以使用新的权限。</p>
        </div>
        <div class="footer">
          <p>此邮件由系统自动发送，请勿回复。</p>
          <p>&copy; ${new Date().getFullYear()} ${appName}</p>
        </div>
      </div>
    </body>
    </html>
  `;

  return sendEmail({
    to,
    subject: `${appName} - 角色权限变更通知`,
    html,
  });
}

/**
 * 格式化公告邮件 HTML
 */
export function formatAnnouncementEmail(
  title: string,
  content: string,
  recipientName?: string
): string {
  // 截取内容预览（最多 500 字符）
  const contentPreview = content.length > 500
    ? content.slice(0, 500) + '...'
    : content;

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>新公告通知</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #1e3a8a; color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
        .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
        .title { font-size: 20px; font-weight: bold; color: #1e3a8a; margin-bottom: 16px; }
        .preview { background: white; padding: 16px; border-radius: 8px; border: 1px solid #e5e7eb; white-space: pre-wrap; }
        .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 14px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>📣 新公告</h1>
        </div>
        <div class="content">
          ${recipientName ? `<p>您好，${recipientName}！</p>` : '<p>您好！</p>'}
          <p>您收到一条新公告：</p>
          <div class="title">${title}</div>
          <div class="preview">${contentPreview}</div>
          <p style="margin-top: 20px; color: #6b7280; font-size: 14px;">
            请登录系统查看完整内容。
          </p>
        </div>
        <div class="footer">
          <p>此邮件由系统自动发送，请勿回复。</p>
          <p>&copy; ${new Date().getFullYear()} 赫马智学</p>
        </div>
      </div>
    </body>
    </html>
  `;
}
