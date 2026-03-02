import { prisma } from "@/lib/prisma";
import Link from "next/link";
import InvitationTable from "./InvitationTable";

export default async function InvitationsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; status?: string; page?: string }>;
}) {
  const params = await searchParams;
  const type = params.type || "parent";
  const status = params.status || "all";
  const page = parseInt(params.page || "1");
  const pageSize = 20;

  let invitations: unknown[] = [];
  let total = 0;

  if (type === "parent") {
    // 家长邀请码
    const where: Record<string, unknown> = {};

    if (status !== "all") {
      where.status = status;
    }

    [invitations, total] = await Promise.all([
      prisma.parentInvitation.findMany({
        where,
        include: {
          student: {
            select: {
              id: true,
              email: true,
              name: true,
              student: { select: { name: true } },
            },
          },
          createdBy: {
            select: { email: true, name: true },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.parentInvitation.count({ where }),
    ]);
  } else if (type === "class") {
    // 班级邀请码
    const where: Record<string, unknown> = {};

    if (status !== "all") {
      where.codeStatus = status;
    }

    [invitations, total] = await Promise.all([
      prisma.class.findMany({
        where,
        include: {
          teacher: { select: { email: true, name: true } },
          _count: { select: { students: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.class.count({ where }),
    ]);
  }

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: 800, marginBottom: 32, color: "#FFFFFF" }}>
        邀请码管理
      </h1>

      {/* 类型切换 */}
      <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
        <Link
          href="/admin/invitations?type=parent"
          style={{
            padding: "10px 20px",
            borderRadius: 999,
            fontWeight: 700,
            fontSize: 14,
            textDecoration: "none",
            background: type === "parent" ? "#F6B17A" : "#424769",
            color: type === "parent" ? "#2D3250" : "#E5E7EB",
          }}
        >
          家长邀请码
        </Link>
        <Link
          href="/admin/invitations?type=class"
          style={{
            padding: "10px 20px",
            borderRadius: 999,
            fontWeight: 700,
            fontSize: 14,
            textDecoration: "none",
            background: type === "class" ? "#F6B17A" : "#424769",
            color: type === "class" ? "#2D3250" : "#E5E7EB",
          }}
        >
          班级邀请码
        </Link>
      </div>

      {/* 筛选器 */}
      <div className="admin-card" style={{ marginBottom: 24 }}>
        <form method="GET" style={{
          display: "flex",
          gap: 16,
          alignItems: "center",
          flexWrap: "wrap",
        }}>
          <input type="hidden" name="type" value={type} />

          {/* 状态筛选 */}
          <select
            name="status"
            defaultValue={status}
            className="admin-select"
            style={{ width: 150 }}
          >
            <option value="all">全部状态</option>
            <option value="active">有效</option>
            {type === "parent" && (
              <>
                <option value="used">已使用</option>
                <option value="revoked">已撤销</option>
                <option value="expired">已过期</option>
              </>
            )}
            {type === "class" && (
              <>
                <option value="paused">已暂停</option>
                <option value="revoked">已撤销</option>
              </>
            )}
          </select>

          <button type="submit" className="btn-secondary">
            筛选
          </button>

          {status !== "all" && (
            <Link
              href={`/admin/invitations?type=${type}`}
              className="btn-secondary"
              style={{ textDecoration: "none" }}
            >
              重置
            </Link>
          )}
        </form>
      </div>

      {/* 统计信息 */}
      <div style={{
        marginBottom: 16,
        fontSize: 14,
        color: "#9CA3AF",
      }}>
        共 {total} 条记录
      </div>

      {/* 邀请码表格 */}
      <InvitationTable invitations={invitations} type={type} />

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
              href={`/admin/invitations?type=${type}&page=${page - 1}&status=${status}`}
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
              href={`/admin/invitations?type=${type}&page=${page + 1}&status=${status}`}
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
