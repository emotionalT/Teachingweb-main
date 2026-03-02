import { prisma } from "@/lib/prisma";
import Link from "next/link";
import UserTable from "./UserTable";
import AdminFilters from "../components/AdminFilters";

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; role?: string; search?: string; page?: string }>;
}) {
  const params = await searchParams;
  const status = params.status || "all";
  const role = params.role || "all";
  const search = params.search || "";
  const page = parseInt(params.page || "1");
  const pageSize = 20;

  // 构建查询条件
  const where: Record<string, unknown> = {};

  if (status !== "all") {
    where.status = status;
  }

  if (search) {
    where.OR = [
      { email: { contains: search } },
      { name: { contains: search } },
    ];
  }

  // 如果按角色筛选，需要通过 roles 关联查询
  if (role !== "all") {
    where.roles = {
      some: {
        role: role,
        isActive: true,
      },
    };
  }

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      include: {
        roles: true,
        student: { select: { name: true } },
        parent: { select: { name: true } },
        taskTeacher: { select: { name: true } },
        inClassTeacher: { select: { name: true } },
        admin: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.user.count({ where }),
  ]);

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div>
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 32,
      }}>
        <h1 style={{ fontSize: 28, fontWeight: 800, color: "#FFFFFF" }}>
          用户管理
        </h1>
        <Link
          href="/admin/users/create"
          className="btn-primary"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            textDecoration: "none",
          }}
        >
          <span style={{ fontSize: 18 }}>+</span>
          创建用户
        </Link>
      </div>

      {/* 筛选器 */}
      <AdminFilters
        basePath="/admin/users"
        searchPlaceholder="搜索邮箱或姓名..."
        filters={[
          {
            name: "status",
            label: "状态",
            options: [
              { value: "all", label: "全部状态" },
              { value: "active", label: "活跃" },
              { value: "pending_activation", label: "待激活" },
              { value: "disabled", label: "已禁用" },
            ],
          },
          {
            name: "role",
            label: "角色",
            options: [
              { value: "all", label: "全部角色" },
              { value: "student", label: "学生" },
              { value: "parent", label: "家长" },
              { value: "task_teacher", label: "任务教师" },
              { value: "in_class_teacher", label: "随堂教师" },
              { value: "admin", label: "管理员" },
            ],
          },
        ]}
      />

      {/* 统计信息 */}
      <div style={{
        marginBottom: 16,
        fontSize: 14,
        color: "#9CA3AF",
      }}>
        共 {total} 个用户
        {search && `，搜索 "${search}"`}
        {status !== "all" && `，状态: ${status}`}
        {role !== "all" && `，角色: ${role}`}
      </div>

      {/* 用户表格 */}
      <UserTable users={users} />

      {/* 分页 */}
      {totalPages > 1 && (
        <div style={{
          display: "flex",
          justifyContent: "center",
          gap: 8,
          marginTop: 24,
        }}>
          {page > 1 && (
            <Link
              href={`/admin/users?page=${page - 1}&status=${status}&role=${role}&search=${search}`}
              className="btn-secondary"
              style={{ textDecoration: "none" }}
            >
              上一页
            </Link>
          )}
          <span style={{
            padding: "10px 20px",
            color: "#9CA3AF",
          }}>
            {page} / {totalPages}
          </span>
          {page < totalPages && (
            <Link
              href={`/admin/users?page=${page + 1}&status=${status}&role=${role}&search=${search}`}
              className="btn-secondary"
              style={{ textDecoration: "none" }}
            >
              下一页
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
