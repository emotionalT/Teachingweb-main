import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export type UserRole = {
  id: string;
  role: string;
  isActive: boolean;
  isPrimary: boolean;
};

export type CurrentUser = {
  id: string;
  email: string;
  roles: UserRole[];
  // 为了向后兼容，保留 role 字段（返回主要角色）
  role: string;
  // 当前活跃角色（从 session 中获取）
  activeRole: string;
  studentClassId?: string | null;
  // 用户状态相关
  mustChangePassword?: boolean;
  // 根据角色返回对应的详细信息（可能为 null）
  student?: {
    id: string;
    name: string;
  } | null;
  parent?: {
    id: string;
    name: string;
  } | null;
  inClassTeacher?: {
    id: string;
    name: string;
  } | null;
  taskTeacher?: {
    id: string;
    name: string;
  } | null;
  admin?: {
    id: string;
    name: string;
  } | null;
} | null;

export async function getCurrentUser(): Promise<CurrentUser> {
  const session = await getSession();

  if (!session) return null;

  const { userId, activeRole } = session;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      mustChangePassword: true,
      roles: {
        select: {
          id: true,
          role: true,
          isActive: true,
          isPrimary: true,
        },
      },
      studentClassId: true,
      student: {
        select: {
          id: true,
          name: true,
        },
      },
      parent: {
        select: {
          id: true,
          name: true,
        },
      },
      inClassTeacher: {
        select: {
          id: true,
          name: true,
        },
      },
      taskTeacher: {
        select: {
          id: true,
          name: true,
        },
      },
      admin: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  if (!user) return null;

  // 计算主要角色（用于向后兼容）
  const activeRoles = user.roles.filter(r => r.isActive);
  const primaryRole = activeRoles.find(r => r.isPrimary) || activeRoles[0];
  const role = primaryRole?.role || "";

  return {
    ...user,
    role,
    activeRole: activeRole || role, // 优先使用 session 中的 activeRole
  };
}

/**
 * 检查用户是否拥有指定角色
 */
export function hasRole(user: CurrentUser, roleName: string): boolean {
  if (!user) return false;
  return user.roles.some(r => r.role === roleName && r.isActive);
}

/**
 * 检查用户是否拥有任一指定角色
 */
export function hasAnyRole(user: CurrentUser, roleNames: string[]): boolean {
  if (!user) return false;
  return roleNames.some(roleName => hasRole(user, roleName));
}

/**
 * 获取当前管理员用户
 * 用于 admin API 认证
 */
export async function getCurrentAdmin() {
  const currentUser = await getCurrentUser();

  if (!currentUser) return null;

  // 检查是否是管理员角色
  if (currentUser.activeRole !== "admin") return null;

  const user = await prisma.user.findUnique({
    where: { id: currentUser.id },
    include: { admin: true, roles: true },
  });

  return user;
}

/**
 * 获取当前用户(任务教师或管理员)
 * 用于替换 next-auth 的 getServerSession
 */
export async function getCurrentTaskTeacher() {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: currentUser.id },
    include: { taskTeacher: true, admin: true, roles: true },
  });

  if (!user) {
    return null;
  }

  // 计算主要角色
  const activeRoles = user.roles.filter(r => r.isActive);
  const primaryRole = activeRoles.find(r => r.isPrimary) || activeRoles[0];
  const role = primaryRole?.role || "";

  return {
    user: {
      id: user.id,
      email: user.email,
      role: role,
      activeRole: currentUser.activeRole,
      roles: user.roles,
      taskTeacher: user.taskTeacher,
      admin: user.admin,
    },
  };
}
