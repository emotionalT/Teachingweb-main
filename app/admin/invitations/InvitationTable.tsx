"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type ParentInvitation = {
  id: string;
  code: string;
  status: string;
  expiresAt: Date;
  createdAt: Date;
  usedAt?: Date | null;
  revokedAt?: Date | null;
  revokedReason?: string | null;
  student: {
    id: string;
    email: string;
    name?: string | null;
    student?: { name: string } | null;
  };
  createdBy: {
    email: string;
    name?: string | null;
  };
};

type ClassInvitation = {
  id: string;
  name: string;
  code: string;
  codeStatus: string;
  codePausedAt?: Date | null;
  codePausedReason?: string | null;
  codeRevokedAt?: Date | null;
  createdAt: Date;
  teacher: {
    email: string;
    name?: string | null;
  };
  _count: {
    students: number;
  };
};

type Props = {
  invitations: unknown[];
  type: string;
};

const parentStatusLabels: Record<string, { label: string; className: string }> = {
  active: { label: "有效", className: "badge-active" },
  used: { label: "已使用", className: "badge-pending" },
  revoked: { label: "已撤销", className: "badge-disabled" },
  expired: { label: "已过期", className: "badge-disabled" },
};

const classStatusLabels: Record<string, { label: string; className: string }> = {
  active: { label: "有效", className: "badge-active" },
  paused: { label: "已暂停", className: "badge-pending" },
  revoked: { label: "已撤销", className: "badge-disabled" },
};

export default function InvitationTable({ invitations, type }: Props) {
  const router = useRouter();
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState<{
    id: string;
    action: "revoke" | "pause" | "resume" | "regenerate";
    description: string;
  } | null>(null);
  const [reason, setReason] = useState("");

  const handleAction = async () => {
    if (!showConfirm) return;

    setActionLoading(showConfirm.id);

    try {
      const endpoint =
        type === "parent"
          ? "/api/admin/invitations/parent"
          : "/api/admin/invitations/class";

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: showConfirm.id,
          action: showConfirm.action,
          reason: reason || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        alert(data.error || "操作失败");
        return;
      }

      router.refresh();
    } catch {
      alert("操作失败，请稍后重试");
    } finally {
      setActionLoading(null);
      setShowConfirm(null);
      setReason("");
    }
  };

  if (type === "parent") {
    const parentInvitations = invitations as ParentInvitation[];

    // 检查是否过期
    const getStatus = (inv: ParentInvitation) => {
      if (inv.status === "active" && new Date(inv.expiresAt) < new Date()) {
        return "expired";
      }
      return inv.status;
    };

    return (
      <>
        <div className="admin-card" style={{ padding: 0, overflow: "hidden" }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th>邀请码</th>
                <th>学生</th>
                <th>状态</th>
                <th>创建者</th>
                <th>过期时间</th>
                <th style={{ width: 150 }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {parentInvitations.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: 40, color: "#9CA3AF" }}>
                    暂无邀请码
                  </td>
                </tr>
              ) : (
                parentInvitations.map((inv) => {
                  const status = getStatus(inv);
                  return (
                    <tr key={inv.id}>
                      <td>
                        <code style={{
                          padding: "6px 12px",
                          background: "#2D3250",
                          borderRadius: 6,
                          fontSize: 15,
                          fontWeight: 700,
                          letterSpacing: 2,
                          color: "#F6B17A",
                        }}>
                          {inv.code}
                        </code>
                      </td>
                      <td>
                        <div>
                          <div style={{ fontWeight: 600, color: "#FFFFFF" }}>
                            {inv.student.student?.name || inv.student.name || "-"}
                          </div>
                          <div style={{ fontSize: 13, color: "#9CA3AF" }}>
                            {inv.student.email}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${parentStatusLabels[status]?.className || ""}`}>
                          {parentStatusLabels[status]?.label || status}
                        </span>
                        {inv.revokedReason && (
                          <div style={{ fontSize: 12, color: "#9CA3AF", marginTop: 4 }}>
                            {inv.revokedReason}
                          </div>
                        )}
                      </td>
                      <td>
                        {inv.createdBy.name || inv.createdBy.email}
                      </td>
                      <td>
                        {new Date(inv.expiresAt).toLocaleDateString("zh-CN")}
                      </td>
                      <td>
                        {status === "active" && (
                          <button
                            onClick={() => setShowConfirm({
                              id: inv.id,
                              action: "revoke",
                              description: `撤销邀请码 ${inv.code}`,
                            })}
                            disabled={actionLoading === inv.id}
                            style={{
                              padding: "6px 12px",
                              fontSize: 13,
                              color: "#F87171",
                              background: "transparent",
                              border: "none",
                              cursor: "pointer",
                              fontWeight: 600,
                            }}
                          >
                            撤销
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* 确认对话框 */}
        {showConfirm && (
          <div className="modal-overlay" onClick={() => setShowConfirm(null)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">确认撤销</div>

              <div style={{ marginBottom: 20 }}>
                <p style={{ color: "#E5E7EB", marginBottom: 16 }}>
                  {showConfirm.description}？撤销后该邀请码将无法使用。
                </p>

                <div>
                  <label style={{
                    display: "block",
                    fontSize: 13,
                    fontWeight: 600,
                    color: "#9CA3AF",
                    marginBottom: 8,
                  }}>
                    撤销原因 *
                  </label>
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="请输入撤销原因..."
                    required
                    className="admin-input"
                    style={{ minHeight: 80, resize: "vertical" }}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button
                  onClick={() => {
                    setShowConfirm(null);
                    setReason("");
                  }}
                  className="btn-secondary"
                >
                  取消
                </button>
                <button
                  onClick={handleAction}
                  disabled={actionLoading !== null || !reason}
                  className="btn-primary"
                  style={{ background: "#F87171" }}
                >
                  {actionLoading ? "处理中..." : "确认撤销"}
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  // 班级邀请码
  const classInvitations = invitations as ClassInvitation[];

  return (
    <>
      <div className="admin-card" style={{ padding: 0, overflow: "hidden" }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>班级代码</th>
              <th>班级名称</th>
              <th>学生数</th>
              <th>状态</th>
              <th>创建者</th>
              <th style={{ width: 200 }}>操作</th>
            </tr>
          </thead>
          <tbody>
            {classInvitations.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: "center", padding: 40, color: "#9CA3AF" }}>
                  暂无班级
                </td>
              </tr>
            ) : (
              classInvitations.map((cls) => (
                <tr key={cls.id}>
                  <td>
                    <code style={{
                      padding: "6px 12px",
                      background: "#2D3250",
                      borderRadius: 6,
                      fontSize: 15,
                      fontWeight: 700,
                      letterSpacing: 2,
                      color: "#F6B17A",
                    }}>
                      {cls.code}
                    </code>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600, color: "#FFFFFF" }}>
                      {cls.name}
                    </div>
                  </td>
                  <td>{cls._count.students}</td>
                  <td>
                    <span className={`badge ${classStatusLabels[cls.codeStatus]?.className || ""}`}>
                      {classStatusLabels[cls.codeStatus]?.label || cls.codeStatus}
                    </span>
                    {cls.codePausedReason && (
                      <div style={{ fontSize: 12, color: "#9CA3AF", marginTop: 4 }}>
                        {cls.codePausedReason}
                      </div>
                    )}
                  </td>
                  <td>
                    {cls.teacher.name || cls.teacher.email}
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: 8 }}>
                      {cls.codeStatus === "active" && (
                        <button
                          onClick={() => setShowConfirm({
                            id: cls.id,
                            action: "pause",
                            description: `暂停班级 ${cls.name} 的邀请码`,
                          })}
                          disabled={actionLoading === cls.id}
                          style={{
                            padding: "6px 12px",
                            fontSize: 13,
                            color: "#FBBF24",
                            background: "transparent",
                            border: "none",
                            cursor: "pointer",
                            fontWeight: 600,
                          }}
                        >
                          暂停
                        </button>
                      )}
                      {cls.codeStatus === "paused" && (
                        <button
                          onClick={() => setShowConfirm({
                            id: cls.id,
                            action: "resume",
                            description: `恢复班级 ${cls.name} 的邀请码`,
                          })}
                          disabled={actionLoading === cls.id}
                          style={{
                            padding: "6px 12px",
                            fontSize: 13,
                            color: "#4ADE80",
                            background: "transparent",
                            border: "none",
                            cursor: "pointer",
                            fontWeight: 600,
                          }}
                        >
                          恢复
                        </button>
                      )}
                      {cls.codeStatus !== "revoked" && (
                        <button
                          onClick={() => setShowConfirm({
                            id: cls.id,
                            action: "regenerate",
                            description: `重新生成班级 ${cls.name} 的邀请码（旧码将失效）`,
                          })}
                          disabled={actionLoading === cls.id}
                          style={{
                            padding: "6px 12px",
                            fontSize: 13,
                            color: "#F6B17A",
                            background: "transparent",
                            border: "none",
                            cursor: "pointer",
                            fontWeight: 600,
                          }}
                        >
                          重新生成
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* 确认对话框 */}
      {showConfirm && (
        <div className="modal-overlay" onClick={() => setShowConfirm(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              {showConfirm.action === "pause" && "确认暂停"}
              {showConfirm.action === "resume" && "确认恢复"}
              {showConfirm.action === "regenerate" && "确认重新生成"}
            </div>

            <div style={{ marginBottom: 20 }}>
              <p style={{ color: "#E5E7EB", marginBottom: 16 }}>
                {showConfirm.description}？
              </p>

              {showConfirm.action !== "resume" && (
                <div>
                  <label style={{
                    display: "block",
                    fontSize: 13,
                    fontWeight: 600,
                    color: "#9CA3AF",
                    marginBottom: 8,
                  }}>
                    原因 {showConfirm.action === "pause" && "*"}
                  </label>
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="请输入原因..."
                    required={showConfirm.action === "pause"}
                    className="admin-input"
                    style={{ minHeight: 80, resize: "vertical" }}
                  />
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button
                onClick={() => {
                  setShowConfirm(null);
                  setReason("");
                }}
                className="btn-secondary"
              >
                取消
              </button>
              <button
                onClick={handleAction}
                disabled={actionLoading !== null || (showConfirm.action === "pause" && !reason)}
                className="btn-primary"
                style={{
                  background: showConfirm.action === "resume" ? "#4ADE80" : "#F87171",
                }}
              >
                {actionLoading ? "处理中..." : "确认"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
