import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession, destroySession } from "@/lib/session";

// 安全配置类型
export interface SecurityConfig {
  sessionTimeout: number; // 分钟
  maxLoginAttempts: number;
  enableTwoFactor: boolean;
  auditLogRetention: number; // 天
}

/**
 * 获取安全配置（从数据库）
 */
export async function getSecurityConfig(): Promise<SecurityConfig> {
  try {
    const configs = await prisma.systemConfig.findMany({
      where: {
        key: {
          in: [
            'security.sessionTimeout',
            'security.maxLoginAttempts',
            'security.enableTwoFactor',
            'security.auditLogRetention'
          ]
        }
      }
    });

    const configMap: Record<string, string> = {};
    for (const config of configs) {
      configMap[config.key] = config.value;
    }

    return {
      sessionTimeout: parseInt(configMap['security.sessionTimeout'] || '60', 10),
      maxLoginAttempts: parseInt(configMap['security.maxLoginAttempts'] || '5', 10),
      enableTwoFactor: configMap['security.enableTwoFactor'] === 'true',
      auditLogRetention: parseInt(configMap['security.auditLogRetention'] || '90', 10),
    };
  } catch {
    // 如果数据库查询失败，使用默认配置
    return {
      sessionTimeout: 60,
      maxLoginAttempts: 5,
      enableTwoFactor: false,
      auditLogRetention: 90,
    };
  }
}

/**
 * 设置用户登录 session（加密）
 * @param userId 用户ID
 * @param activeRole 当前活跃角色
 * @param rememberMe 记住我（延长 session 至 30 天）
 */
export async function setUserSession(userId: string, activeRole?: string, rememberMe?: boolean) {
  // 如果没有传入 activeRole，查询用户的主要角色
  let role = activeRole;
  if (!role) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        roles: {
          where: { isActive: true },
          select: { role: true, isPrimary: true },
        },
      },
    });
    if (user?.roles) {
      const primaryRole = user.roles.find(r => r.isPrimary) || user.roles[0];
      role = primaryRole?.role || "";
    }
  }

  // 记住我：30 天；否则使用数据库配置的超时时间
  const timeoutMinutes = rememberMe
    ? 30 * 24 * 60 // 30 天
    : (await getSecurityConfig()).sessionTimeout;

  await createSession(userId, role || "", timeoutMinutes);
}

/**
 * 清除用户登录 session
 */
export async function clearUserSession() {
  await destroySession();
}

/**
 * 记录登录尝试
 */
export async function recordLoginAttempt(
  email: string,
  success: boolean,
  ipAddress?: string,
  reason?: string
) {
  await prisma.loginAttempt.create({
    data: {
      email,
      success,
      ipAddress,
      reason,
    },
  });
}

/**
 * 检查账号是否被锁定（登录尝试次数过多）
 * 返回 { locked: boolean, remainingAttempts: number, unlockTime?: Date }
 */
export async function checkAccountLockout(email: string): Promise<{
  locked: boolean;
  remainingAttempts: number;
  unlockTime?: Date;
}> {
  const securityConfig = await getSecurityConfig();
  const maxAttempts = securityConfig.maxLoginAttempts;

  // 获取最近 15 分钟内的登录失败记录
  const lockoutWindow = new Date(Date.now() - 15 * 60 * 1000);

  const recentFailures = await prisma.loginAttempt.count({
    where: {
      email,
      success: false,
      createdAt: { gte: lockoutWindow },
    },
  });

  if (recentFailures >= maxAttempts) {
    // 找到最近一次失败的时间
    const lastFailure = await prisma.loginAttempt.findFirst({
      where: {
        email,
        success: false,
        createdAt: { gte: lockoutWindow },
      },
      orderBy: { createdAt: 'desc' },
    });

    const unlockTime = lastFailure
      ? new Date(lastFailure.createdAt.getTime() + 15 * 60 * 1000)
      : new Date(Date.now() + 15 * 60 * 1000);

    return {
      locked: true,
      remainingAttempts: 0,
      unlockTime,
    };
  }

  return {
    locked: false,
    remainingAttempts: maxAttempts - recentFailures,
  };
}

/**
 * 清除登录失败记录（登录成功后调用）
 */
export async function clearLoginAttempts(email: string) {
  // 只清除 15 分钟内的失败记录
  const lockoutWindow = new Date(Date.now() - 15 * 60 * 1000);

  await prisma.loginAttempt.deleteMany({
    where: {
      email,
      success: false,
      createdAt: { gte: lockoutWindow },
    },
  });
}

/**
 * 验证用户登录
 */
export async function verifyLogin(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      password: true,
      status: true,
      roles: {
        where: { isActive: true },
        select: { role: true, isPrimary: true },
      },
    },
  });

  if (!user) return null;
  if (!user.password) return null;
  if (user.status !== "active") return null;

  const isValid = await bcrypt.compare(password, user.password);
  if (!isValid) return null;

  const primaryRole = user.roles.find(r => r.isPrimary)?.role || user.roles[0]?.role || "";

  return {
    id: user.id,
    email: user.email,
    role: primaryRole,
    roles: user.roles,
  };
}

/**
 * 创建新用户（注册）
 */
export async function createUser(data: {
  email: string;
  password: string;
  role: string;
  name: string;
}) {
  const hashedPassword = await bcrypt.hash(data.password, 10);

  // 创建用户
  const user = await prisma.user.create({
    data: {
      email: data.email,
      password: hashedPassword,
      name: data.name,
      status: "active",
      activatedAt: new Date(),
    },
  });

  // 创建角色
  await prisma.userRole.create({
    data: {
      userId: user.id,
      role: data.role,
      isPrimary: true,
      isActive: true,
    },
  });

  // 根据角色创建对应的详情表记录
  switch (data.role) {
    case "student": {
      const student = await prisma.student.create({
        data: {
          name: data.name,
          email: data.email,
          user: { connect: { id: user.id } },
        },
      });
      await prisma.user.update({
        where: { id: user.id },
        data: { studentId: student.id },
      });
      break;
    }
    case "parent": {
      const parent = await prisma.parent.create({
        data: {
          name: data.name,
          email: data.email,
          user: { connect: { id: user.id } },
        },
      });
      await prisma.user.update({
        where: { id: user.id },
        data: { parentId: parent.id },
      });
      break;
    }
    case "in_class_teacher": {
      const teacher = await prisma.inClassTeacher.create({
        data: {
          name: data.name,
          email: data.email,
          user: { connect: { id: user.id } },
        },
      });
      await prisma.user.update({
        where: { id: user.id },
        data: { inClassTeacherId: teacher.id },
      });
      break;
    }
    case "task_teacher": {
      const teacher = await prisma.taskTeacher.create({
        data: {
          name: data.name,
          email: data.email,
          user: { connect: { id: user.id } },
        },
      });
      await prisma.user.update({
        where: { id: user.id },
        data: { taskTeacherId: teacher.id },
      });
      break;
    }
    case "admin": {
      const admin = await prisma.admin.create({
        data: {
          name: data.name,
          email: data.email,
          user: { connect: { id: user.id } },
        },
      });
      await prisma.user.update({
        where: { id: user.id },
        data: { adminId: admin.id },
      });
      break;
    }
    default:
      throw new Error(`Invalid role: ${data.role}`);
  }

  return user;
}
