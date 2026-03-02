import { prisma } from "@/lib/prisma";
import Link from "next/link";
import BindingTable from "./BindingTable";
import AdminFilters from "../components/AdminFilters";

export default async function BindingsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; status?: string; search?: string; page?: string }>;
}) {
  const params = await searchParams;
  const type = params.type || "parent_child";
  const status = params.status || "all";
  const search = params.search || "";
  const page = parseInt(params.page || "1");
  const pageSize = 20;

  let bindings: unknown[] = [];
  let total = 0;

  if (type === "parent_child") {
    // 家长-孩子绑定
    const where: Record<string, unknown> = {};

    if (status !== "all") {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { parent: { email: { contains: search } } },
        { parent: { name: { contains: search } } },
        { child: { email: { contains: search } } },
        { child: { name: { contains: search } } },
      ];
    }

    [bindings, total] = await Promise.all([
      prisma.parentChild.findMany({
        where,
        include: {
          parent: {
            include: {
              user: { select: { email: true, status: true } },
            },
          },
          child: {
            select: {
              id: true,
              email: true,
              name: true,
              status: true,
              student: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.parentChild.count({ where }),
    ]);
  } else if (type === "teacher_class") {
    // 随堂教师-班级绑定
    const where: Record<string, unknown> = {};

    if (search) {
      where.OR = [
        { name: { contains: search } },
        { email: { contains: search } },
        { class: { name: { contains: search } } },
      ];
    }

    [bindings, total] = await Promise.all([
      prisma.inClassTeacher.findMany({
        where: {
          classId: { not: null },
          ...where,
        },
        include: {
          user: { select: { email: true, status: true } },
          class: { select: { id: true, name: true, code: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.inClassTeacher.count({
        where: {
          classId: { not: null },
          ...where,
        },
      }),
    ]);
  } else if (type === "task_teacher_class") {
    // 任务教师-班级绑定（包含创建者 + 协作教师）

    // 1. 查询班级创建者（Class.teacherId → User → taskTeacher）
    const ownerWhere: Record<string, unknown> = {
      archived: false,
      teacher: { taskTeacher: { isNot: null } },
    };
    if (search) {
      ownerWhere.OR = [
        { teacher: { taskTeacher: { name: { contains: search } } } },
        { teacher: { taskTeacher: { email: { contains: search } } } },
        { name: { contains: search } },
      ];
    }
    const ownerClasses = await prisma.class.findMany({
      where: ownerWhere,
      include: {
        teacher: {
          select: {
            taskTeacher: {
              select: {
                id: true,
                name: true,
                email: true,
                user: { select: { email: true, status: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    const ownerBindings = ownerClasses
      .filter((c) => c.teacher.taskTeacher)
      .map((c) => ({
        id: `owner-${c.id}`,
        joinedAt: c.createdAt,
        role: "creator" as const,
        taskTeacher: c.teacher.taskTeacher!,
        class: { id: c.id, name: c.name, code: c.code },
      }));

    // 2. 查询协作教师（ClassTaskTeacher）
    const collabWhere: Record<string, unknown> = {};
    if (search) {
      collabWhere.OR = [
        { taskTeacher: { name: { contains: search } } },
        { taskTeacher: { email: { contains: search } } },
        { class: { name: { contains: search } } },
      ];
    }
    const collabBindings = await prisma.classTaskTeacher.findMany({
      where: collabWhere,
      include: {
        taskTeacher: {
          select: {
            id: true,
            name: true,
            email: true,
            user: { select: { email: true, status: true } },
          },
        },
        class: { select: { id: true, name: true, code: true } },
      },
      orderBy: { joinedAt: "desc" },
    });
    const collabMapped = collabBindings.map((b) => ({
      ...b,
      role: "collaborator" as const,
    }));

    // 3. 合并并排序
    const allBindings = [...ownerBindings, ...collabMapped].sort(
      (a, b) => new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime()
    );
    total = allBindings.length;
    bindings = allBindings.slice((page - 1) * pageSize, page * pageSize);
  }

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: 800, marginBottom: 32, color: "#FFFFFF" }}>
        绑定关系管理
      </h1>

      {/* 类型切换 */}
      <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
        <Link
          href="/admin/bindings?type=parent_child"
          style={{
            padding: "10px 20px",
            borderRadius: 999,
            fontWeight: 700,
            fontSize: 14,
            textDecoration: "none",
            background: type === "parent_child" ? "#F6B17A" : "#424769",
            color: type === "parent_child" ? "#2D3250" : "#E5E7EB",
          }}
        >
          家长-孩子
        </Link>
        <Link
          href="/admin/bindings?type=teacher_class"
          style={{
            padding: "10px 20px",
            borderRadius: 999,
            fontWeight: 700,
            fontSize: 14,
            textDecoration: "none",
            background: type === "teacher_class" ? "#F6B17A" : "#424769",
            color: type === "teacher_class" ? "#2D3250" : "#E5E7EB",
          }}
        >
          随堂教师-班级
        </Link>
        <Link
          href="/admin/bindings?type=task_teacher_class"
          style={{
            padding: "10px 20px",
            borderRadius: 999,
            fontWeight: 700,
            fontSize: 14,
            textDecoration: "none",
            background: type === "task_teacher_class" ? "#F6B17A" : "#424769",
            color: type === "task_teacher_class" ? "#2D3250" : "#E5E7EB",
          }}
        >
          任务教师-班级
        </Link>
      </div>

      {/* 筛选器 */}
      <AdminFilters
        basePath="/admin/bindings"
        searchPlaceholder="搜索邮箱或姓名..."
        filters={type === "parent_child" ? [
          {
            name: "status",
            label: "状态",
            options: [
              { value: "all", label: "全部状态" },
              { value: "active", label: "活跃" },
              { value: "frozen", label: "已冻结" },
              { value: "unbound", label: "已解绑" },
            ],
          },
        ] : []
        }
      />

      {/* 统计信息 */}
      <div style={{
        marginBottom: 16,
        fontSize: 14,
        color: "#9CA3AF",
      }}>
        共 {total} 条绑定记录
      </div>

      {/* 绑定表格 */}
      <BindingTable bindings={bindings} type={type} />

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
              href={`/admin/bindings?type=${type}&page=${page - 1}&status=${status}&search=${search}`}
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
              href={`/admin/bindings?type=${type}&page=${page + 1}&status=${status}&search=${search}`}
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
