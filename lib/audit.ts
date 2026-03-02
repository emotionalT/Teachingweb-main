import { prisma } from './prisma';

// 审计日志类别
export type AuditCategory =
  | 'user'      // 用户管理
  | 'role'      // 角色管理
  | 'binding'   // 绑定关系
  | 'invitation'// 邀请码
  | 'auth'      // 认证相关
  | 'access'    // 访问控制
  | 'system';   // 系统操作

// 审计日志动作
export type AuditAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'disable'
  | 'enable'
  | 'login'
  | 'logout'
  | 'login_failed'
  | 'access_denied'
  | 'password_reset'
  | 'activate'
  | 'revoke'
  | 'bind'
  | 'unbind'
  | 'freeze'
  | 'unfreeze'
  | 'view_sensitive';

// 严重级别
export type AuditSeverity = 'info' | 'warning' | 'critical';

// 创建审计日志的参数
export interface CreateAuditLogParams {
  actorId?: string | null;
  actorEmail?: string;
  actorRoles?: string[];
  actorIp?: string;
  category: AuditCategory;
  action: AuditAction;
  targetType?: string;
  targetId?: string;
  targetEmail?: string;
  description: string;
  details?: Record<string, unknown>;
  reason?: string;
  success?: boolean;
  errorMessage?: string;
  severity?: AuditSeverity;
}

/**
 * 创建审计日志
 */
export async function createAuditLog(params: CreateAuditLogParams) {
  try {
    const log = await prisma.auditLog.create({
      data: {
        actorId: params.actorId,
        actorEmail: params.actorEmail,
        actorRoles: params.actorRoles ? JSON.stringify(params.actorRoles) : null,
        actorIp: params.actorIp,
        category: params.category,
        action: params.action,
        targetType: params.targetType,
        targetId: params.targetId,
        targetEmail: params.targetEmail,
        description: params.description,
        details: params.details ? JSON.stringify(params.details) : null,
        reason: params.reason,
        success: params.success ?? true,
        errorMessage: params.errorMessage,
        severity: params.severity ?? 'info',
      },
    });
    return log;
  } catch (error) {
    // 审计日志失败不应影响主流程，仅记录错误
    console.error('创建审计日志失败:', error);
    return null;
  }
}

/**
 * 记录用户创建
 */
export async function logUserCreate(
  actorId: string,
  actorEmail: string,
  targetId: string,
  targetEmail: string,
  roles: string[],
  actorIp?: string
) {
  return createAuditLog({
    actorId,
    actorEmail,
    actorIp,
    category: 'user',
    action: 'create',
    targetType: 'User',
    targetId,
    targetEmail,
    description: `创建用户 ${targetEmail}，角色: ${roles.join(', ')}`,
    details: { roles },
  });
}

/**
 * 记录用户禁用
 */
export async function logUserDisable(
  actorId: string,
  actorEmail: string,
  targetId: string,
  targetEmail: string,
  reason: string,
  actorIp?: string
) {
  return createAuditLog({
    actorId,
    actorEmail,
    actorIp,
    category: 'user',
    action: 'disable',
    targetType: 'User',
    targetId,
    targetEmail,
    description: `禁用用户 ${targetEmail}`,
    reason,
    severity: 'warning',
  });
}

/**
 * 记录用户启用
 */
export async function logUserEnable(
  actorId: string,
  actorEmail: string,
  targetId: string,
  targetEmail: string,
  actorIp?: string
) {
  return createAuditLog({
    actorId,
    actorEmail,
    actorIp,
    category: 'user',
    action: 'enable',
    targetType: 'User',
    targetId,
    targetEmail,
    description: `启用用户 ${targetEmail}`,
  });
}

/**
 * 记录角色变更
 */
export async function logRoleChange(
  actorId: string,
  actorEmail: string,
  targetId: string,
  targetEmail: string,
  addedRoles: string[],
  removedRoles: string[],
  actorIp?: string
) {
  const changes: string[] = [];
  if (addedRoles.length > 0) changes.push(`添加: ${addedRoles.join(', ')}`);
  if (removedRoles.length > 0) changes.push(`移除: ${removedRoles.join(', ')}`);

  return createAuditLog({
    actorId,
    actorEmail,
    actorIp,
    category: 'role',
    action: 'update',
    targetType: 'User',
    targetId,
    targetEmail,
    description: `变更用户 ${targetEmail} 的角色: ${changes.join('; ')}`,
    details: { addedRoles, removedRoles },
  });
}

/**
 * 记录登录成功
 */
export async function logLoginSuccess(
  userId: string,
  email: string,
  roles: string[],
  ip?: string
) {
  return createAuditLog({
    actorId: userId,
    actorEmail: email,
    actorRoles: roles,
    actorIp: ip,
    category: 'auth',
    action: 'login',
    description: `用户 ${email} 登录成功`,
  });
}

/**
 * 记录登录失败
 */
export async function logLoginFailed(
  email: string,
  reason: string,
  ip?: string
) {
  return createAuditLog({
    actorEmail: email,
    actorIp: ip,
    category: 'auth',
    action: 'login_failed',
    description: `登录失败: ${email}`,
    details: { reason },
    success: false,
    errorMessage: reason,
    severity: 'warning',
  });
}

/**
 * 记录权限拒绝
 */
export async function logAccessDenied(
  userId: string | null,
  email: string | null,
  resource: string,
  requiredRoles: string[],
  actualRoles: string[],
  ip?: string
) {
  return createAuditLog({
    actorId: userId,
    actorEmail: email || undefined,
    actorRoles: actualRoles,
    actorIp: ip,
    category: 'access',
    action: 'access_denied',
    targetType: resource,
    description: `权限拒绝: ${email || '未知用户'} 尝试访问 ${resource}`,
    details: { requiredRoles, actualRoles },
    success: false,
    severity: 'warning',
  });
}

/**
 * 记录绑定关系创建
 */
export async function logBindingCreate(
  actorId: string,
  actorEmail: string,
  bindingType: 'parent_child' | 'teacher_class',
  bindingId: string,
  details: Record<string, unknown>,
  actorIp?: string
) {
  return createAuditLog({
    actorId,
    actorEmail,
    actorIp,
    category: 'binding',
    action: 'bind',
    targetType: bindingType === 'parent_child' ? 'ParentChild' : 'ClassTeacher',
    targetId: bindingId,
    description: `创建${bindingType === 'parent_child' ? '家长-孩子' : '教师-班级'}绑定`,
    details,
  });
}

/**
 * 记录绑定关系解除
 */
export async function logBindingRemove(
  actorId: string,
  actorEmail: string,
  bindingType: 'parent_child' | 'teacher_class' | 'task_teacher_class',
  bindingId: string,
  reason: string,
  details: Record<string, unknown>,
  actorIp?: string
) {
  return createAuditLog({
    actorId,
    actorEmail,
    actorIp,
    category: 'binding',
    action: 'unbind',
    targetType: bindingType === 'parent_child' ? 'ParentChild' : 'ClassTeacher',
    targetId: bindingId,
    description: `解除${bindingType === 'parent_child' ? '家长-孩子' : '教师-班级'}绑定`,
    reason,
    details,
    severity: 'warning',
  });
}

/**
 * 记录邀请码生成
 */
export async function logInvitationCreate(
  actorId: string,
  actorEmail: string,
  invitationType: 'parent' | 'class',
  invitationId: string,
  code: string,
  targetEmail?: string,
  actorIp?: string
) {
  return createAuditLog({
    actorId,
    actorEmail,
    actorIp,
    category: 'invitation',
    action: 'create',
    targetType: invitationType === 'parent' ? 'ParentInvitation' : 'ClassInvitation',
    targetId: invitationId,
    targetEmail,
    description: `生成${invitationType === 'parent' ? '家长' : '班级'}邀请码: ${code}`,
    details: { code },
  });
}

/**
 * 记录邀请码撤销
 */
export async function logInvitationRevoke(
  actorId: string,
  actorEmail: string,
  invitationType: 'parent' | 'class',
  invitationId: string,
  code: string,
  reason: string,
  actorIp?: string
) {
  return createAuditLog({
    actorId,
    actorEmail,
    actorIp,
    category: 'invitation',
    action: 'revoke',
    targetType: invitationType === 'parent' ? 'ParentInvitation' : 'ClassInvitation',
    targetId: invitationId,
    description: `撤销${invitationType === 'parent' ? '家长' : '班级'}邀请码: ${code}`,
    reason,
    severity: 'warning',
  });
}

/**
 * 记录敏感数据访问（技术排障）
 */
export async function logSensitiveDataAccess(
  adminId: string,
  adminEmail: string,
  dataType: string,
  dataId: string,
  dataOwnerId: string | null,
  reason: string,
  fieldsAccessed: string[],
  ip?: string
) {
  // 同时记录到审计日志和专门的排障访问表
  await createAuditLog({
    actorId: adminId,
    actorEmail: adminEmail,
    actorIp: ip,
    category: 'access',
    action: 'view_sensitive',
    targetType: dataType,
    targetId: dataId,
    description: `管理员 ${adminEmail} 查看敏感数据 ${dataType}:${dataId}`,
    reason,
    details: { fieldsAccessed, dataOwnerId },
    severity: 'warning',
  });

  // 记录到专门的排障访问表
  try {
    await prisma.troubleshootAccess.create({
      data: {
        adminId,
        adminEmail,
        dataType,
        dataId,
        dataOwnerId,
        reason,
        fieldsAccessed: JSON.stringify(fieldsAccessed),
        ipAddress: ip,
      },
    });
  } catch (error) {
    console.error('记录排障访问失败:', error);
  }
}

/**
 * 记录用户信息修改（管理员修改用户邮箱/姓名）
 */
export async function logUserUpdate(
  adminId: string,
  adminEmail: string,
  targetUserId: string,
  targetUserEmail: string,
  changes: { field: string; oldValue: string | null; newValue: string | null }[],
  ip?: string
) {
  const changesDesc = changes.map(c => `${c.field}: "${c.oldValue}" → "${c.newValue}"`).join(', ');
  return createAuditLog({
    actorId: adminId,
    actorEmail: adminEmail,
    actorIp: ip,
    category: 'user',
    action: 'update',
    targetType: 'user',
    targetId: targetUserId,
    targetEmail: targetUserEmail,
    description: `管理员 ${adminEmail} 修改用户 ${targetUserEmail} 信息: ${changesDesc}`,
    details: { changes },
    severity: 'info',
  });
}

/**
 * 记录用户删除（软删除）
 */
export async function logUserDelete(
  adminId: string,
  adminEmail: string,
  targetUserId: string,
  targetUserEmail: string,
  reason: string,
  ip?: string
) {
  return createAuditLog({
    actorId: adminId,
    actorEmail: adminEmail,
    actorIp: ip,
    category: 'user',
    action: 'delete',
    targetType: 'user',
    targetId: targetUserId,
    targetEmail: targetUserEmail,
    description: `管理员 ${adminEmail} 删除用户 ${targetUserEmail}`,
    reason,
    severity: 'critical',
  });
}

/**
 * 查询审计日志
 */
export interface AuditLogQuery {
  category?: AuditCategory;
  action?: AuditAction;
  actorId?: string;
  targetId?: string;
  severity?: AuditSeverity;
  success?: boolean;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
}

export async function queryAuditLogs(query: AuditLogQuery) {
  const where: Record<string, unknown> = {};

  if (query.category) where.category = query.category;
  if (query.action) where.action = query.action;
  if (query.actorId) where.actorId = query.actorId;
  if (query.targetId) where.targetId = query.targetId;
  if (query.severity) where.severity = query.severity;
  if (query.success !== undefined) where.success = query.success;

  if (query.startDate || query.endDate) {
    where.createdAt = {};
    if (query.startDate) (where.createdAt as Record<string, Date>).gte = query.startDate;
    if (query.endDate) (where.createdAt as Record<string, Date>).lte = query.endDate;
  }

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: query.limit ?? 50,
      skip: query.offset ?? 0,
      include: {
        actor: {
          select: { id: true, email: true, name: true },
        },
        target: {
          select: { id: true, email: true, name: true },
        },
      },
    }),
    prisma.auditLog.count({ where }),
  ]);

  return { logs, total };
}

/**
 * 获取用户的操作历史
 */
export async function getUserAuditHistory(userId: string, limit = 50) {
  return prisma.auditLog.findMany({
    where: {
      OR: [
        { actorId: userId },
        { targetId: userId },
      ],
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
}

/**
 * 获取安全事件（登录失败、权限拒绝等）
 */
export async function getSecurityEvents(limit = 100, startDate?: Date) {
  return prisma.auditLog.findMany({
    where: {
      OR: [
        { action: 'login_failed' },
        { action: 'access_denied' },
        { severity: 'critical' },
      ],
      ...(startDate && { createdAt: { gte: startDate } }),
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: {
      actor: {
        select: { id: true, email: true, name: true },
      },
    },
  });
}
