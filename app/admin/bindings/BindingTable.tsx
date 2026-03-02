"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type ParentChildBinding = {
  id: string;
  status: string;
  createdAt: Date;
  frozenAt?: Date | null;
  frozenReason?: string | null;
  unboundAt?: Date | null;
  unboundReason?: string | null;
  parent: {
    id: string;
    name: string;
    user?: { email: string; status: string } | null;
  };
  child: {
    id: string;
    email: string;
    name?: string | null;
    status: string;
    student?: { name: string } | null;
  };
};

type TeacherClassBinding = {
  id: string;
  name: string;
  classId: string | null;
  createdAt: Date;
  user?: { email: string; status: string } | null;
  class?: { id: string; name: string; code: string } | null;
};

type TaskTeacherClassBinding = {
  id: string;
  joinedAt: Date;
  role: "creator" | "collaborator";
  taskTeacher: {
    id: string;
    name: string;
    email: string;
    user?: { email: string; status: string } | null;
  };
  class: { id: string; name: string; code: string };
};

type Props = {
  bindings: unknown[];
  type: string;
};

const statusLabels: Record<string, { label: string; className: string }> = {
  active: { label: "活跃", className: "badge-active" },
  frozen: { label: "已冻结", className: "badge-disabled" },
  unbound: { label: "已解绑", className: "badge-pending" },
};

export default function BindingTable({ bindings, type }: Props) {
  const router = useRouter();
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState<{
    bindingId: string;
    action: "unbind" | "unfreeze" | "remove_from_class" | "remove_task_teacher";
    description: string;
  } | null>(null);
  const [reason, setReason] = useState("");

  const handleAction = async () => {
    if (!showConfirm) return;

    setActionLoading(showConfirm.bindingId);

    try {
      const endpoint =
        showConfirm.action === "unbind"
          ? "/api/admin/bindings/unbind"
          : showConfirm.action === "unfreeze"
          ? "/api/admin/bindings/unfreeze"
          : showConfirm.action === "remove_task_teacher"
          ? "/api/admin/bindings/remove-task-teacher"
          : "/api/admin/bindings/remove-from-class";

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bindingId: showConfirm.bindingId,
          reason: reason || undefined,
          type,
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

  if (type === "parent_child") {
    const parentChildBindings = bindings as ParentChildBinding[];

    return (
      <>
        <div className="admin-card" style={{ padding: 0, overflow: "hidden" }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th>家长</th>
                <th>孩子</th>
                <th>状态</th>
                <th>绑定时间</th>
                <th style={{ width: 150 }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {parentChildBindings.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", padding: 40, color: "#9CA3AF" }}>
                    暂无绑定记录
                  </td>
                </tr>
              ) : (
                parentChildBindings.map((binding) => (
                  <tr key={binding.id}>
                    <td>
                      <div>
                        <div style={{ fontWeight: 600, color: "#FFFFFF" }}>
                          {binding.parent.name}
                        </div>
                        <div style={{ fontSize: 13, color: "#9CA3AF" }}>
                          {binding.parent.user?.email}
                        </div>
                      </div>
                    </td>
                    <td>
                      <div>
                        <div style={{ fontWeight: 600, color: "#FFFFFF" }}>
                          {binding.child.student?.name || binding.child.name || "-"}
                        </div>
                        <div style={{ fontSize: 13, color: "#9CA3AF" }}>
                          {binding.child.email}
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${statusLabels[binding.status]?.className || ""}`}>
                        {statusLabels[binding.status]?.label || binding.status}
                      </span>
                      {binding.frozenReason && (
                        <div style={{ fontSize: 12, color: "#9CA3AF", marginTop: 4 }}>
                          {binding.frozenReason}
                        </div>
                      )}
                    </td>
                    <td>
                      {new Date(binding.createdAt).toLocaleDateString("zh-CN")}
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 8 }}>
                        {binding.status === "active" && (
                          <button
                            onClick={() => setShowConfirm({
                              bindingId: binding.id,
                              action: "unbind",
                              description: `解除 ${binding.parent.name} 和 ${binding.child.student?.name || binding.child.email} 的绑定`,
                            })}
                            disabled={actionLoading === binding.id}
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
                            解绑
                          </button>
                        )}
                        {binding.status === "frozen" && (
                          <button
                            onClick={() => setShowConfirm({
                              bindingId: binding.id,
                              action: "unfreeze",
                              description: `解冻 ${binding.parent.name} 和 ${binding.child.student?.name || binding.child.email} 的绑定`,
                            })}
                            disabled={actionLoading === binding.id}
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
                            解冻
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
                {showConfirm.action === "unbind" ? "确认解绑" : "确认解冻"}
              </div>

              <div style={{ marginBottom: 20 }}>
                <p style={{ color: "#E5E7EB", marginBottom: 16 }}>
                  {showConfirm.description}？
                </p>

                {showConfirm.action === "unbind" && (
                  <div>
                    <label style={{
                      display: "block",
                      fontSize: 13,
                      fontWeight: 600,
                      color: "#9CA3AF",
                      marginBottom: 8,
                    }}>
                      解绑原因 *
                    </label>
                    <textarea
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="请输入解绑原因..."
                      required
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
                  disabled={actionLoading !== null || (showConfirm.action === "unbind" && !reason)}
                  className="btn-primary"
                  style={{
                    background: showConfirm.action === "unbind" ? "#F87171" : "#4ADE80",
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

  // 任务教师-班级绑定
  if (type === "task_teacher_class") {
    const taskTeacherBindings = bindings as TaskTeacherClassBinding[];

    return (
      <>
        <div className="admin-card" style={{ padding: 0, overflow: "hidden" }}>
          <table className="admin-table">
            <thead>
              <tr>
                <th>任务教师</th>
                <th>关系</th>
                <th>班级</th>
                <th>班级代码</th>
                <th>时间</th>
                <th style={{ width: 150 }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {taskTeacherBindings.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: 40, color: "#9CA3AF" }}>
                    暂无绑定记录
                  </td>
                </tr>
              ) : (
                taskTeacherBindings.map((binding) => (
                  <tr key={binding.id}>
                    <td>
                      <div>
                        <div style={{ fontWeight: 600, color: "#FFFFFF" }}>
                          {binding.taskTeacher.name}
                        </div>
                        <div style={{ fontSize: 13, color: "#9CA3AF" }}>
                          {binding.taskTeacher.user?.email || binding.taskTeacher.email}
                        </div>
                      </div>
                    </td>
                    <td>
                      <span style={{
                        padding: "3px 10px",
                        borderRadius: 999,
                        fontSize: 12,
                        fontWeight: 700,
                        background: binding.role === "creator" ? "#166534" : "#1e40af",
                        color: "#fff",
                      }}>
                        {binding.role === "creator" ? "创建者" : "协作教师"}
                      </span>
                    </td>
                    <td>
                      {binding.class.name}
                    </td>
                    <td>
                      <code style={{
                        padding: "4px 8px",
                        background: "#2D3250",
                        borderRadius: 4,
                        fontSize: 13,
                        color: "#F6B17A",
                      }}>
                        {binding.class.code}
                      </code>
                    </td>
                    <td>
                      {new Date(binding.joinedAt).toLocaleDateString("zh-CN")}
                    </td>
                    <td>
                      {binding.role === "collaborator" ? (
                        <button
                          onClick={() => setShowConfirm({
                            bindingId: binding.id,
                            action: "remove_task_teacher",
                            description: `将 ${binding.taskTeacher.name} 从班级 ${binding.class.name} 中移除`,
                          })}
                          disabled={actionLoading === binding.id}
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
                          移出班级
                        </button>
                      ) : (
                        <span style={{ fontSize: 13, color: "#6B7280" }}>—</span>
                      )}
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
              <div className="modal-header">确认移除</div>

              <div style={{ marginBottom: 20 }}>
                <p style={{ color: "#E5E7EB", marginBottom: 16 }}>
                  {showConfirm.description}？
                </p>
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
                  disabled={actionLoading !== null}
                  className="btn-primary"
                  style={{ background: "#F87171" }}
                >
                  {actionLoading ? "处理中..." : "确认移除"}
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  // 随堂教师-班级绑定
  const teacherClassBindings = bindings as TeacherClassBinding[];

  return (
    <>
      <div className="admin-card" style={{ padding: 0, overflow: "hidden" }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>随堂教师</th>
              <th>班级</th>
              <th>班级代码</th>
              <th>加入时间</th>
              <th style={{ width: 150 }}>操作</th>
            </tr>
          </thead>
          <tbody>
            {teacherClassBindings.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: "center", padding: 40, color: "#9CA3AF" }}>
                  暂无绑定记录
                </td>
              </tr>
            ) : (
              teacherClassBindings.map((binding) => (
                <tr key={binding.id}>
                  <td>
                    <div>
                      <div style={{ fontWeight: 600, color: "#FFFFFF" }}>
                        {binding.name}
                      </div>
                      <div style={{ fontSize: 13, color: "#9CA3AF" }}>
                        {binding.user?.email}
                      </div>
                    </div>
                  </td>
                  <td>
                    {binding.class?.name || "-"}
                  </td>
                  <td>
                    <code style={{
                      padding: "4px 8px",
                      background: "#2D3250",
                      borderRadius: 4,
                      fontSize: 13,
                      color: "#F6B17A",
                    }}>
                      {binding.class?.code || "-"}
                    </code>
                  </td>
                  <td>
                    {new Date(binding.createdAt).toLocaleDateString("zh-CN")}
                  </td>
                  <td>
                    <button
                      onClick={() => setShowConfirm({
                        bindingId: binding.id,
                        action: "remove_from_class",
                        description: `将 ${binding.name} 从班级 ${binding.class?.name} 中移除`,
                      })}
                      disabled={actionLoading === binding.id}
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
                      移出班级
                    </button>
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
            <div className="modal-header">确认移除</div>

            <div style={{ marginBottom: 20 }}>
              <p style={{ color: "#E5E7EB", marginBottom: 16 }}>
                {showConfirm.description}？
              </p>

              <div>
                <label style={{
                  display: "block",
                  fontSize: 13,
                  fontWeight: 600,
                  color: "#9CA3AF",
                  marginBottom: 8,
                }}>
                  移除原因
                </label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="请输入原因（可选）..."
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
                disabled={actionLoading !== null}
                className="btn-primary"
                style={{ background: "#F87171" }}
              >
                {actionLoading ? "处理中..." : "确认移除"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
