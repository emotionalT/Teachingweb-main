"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

const COLORS = {
  text: "#334155",
  border: "#e2e8f0",
  primary: "#1e3a8a",
  danger: "#dc2626",
};

type Props = {
  announcementId: string;
  isWithdrawn: boolean;
  isPinned: boolean;
};

export default function AnnouncementActions({
  announcementId,
  isWithdrawn,
  isPinned,
}: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleWithdraw = async () => {
    if (!confirm("确定要撤回此公告吗？")) return;

    setLoading(true);
    try {
      const res = await fetch(`/api/announcements/${announcementId}/withdraw`, {
        method: "POST",
      });
      const data = await res.json();

      if (data.ok) {
        router.refresh();
      } else {
        alert(data.error || "撤回失败");
      }
    } catch (err) {
      alert("撤回失败");
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/announcements/${announcementId}/restore`, {
        method: "POST",
      });
      const data = await res.json();

      if (data.ok) {
        router.refresh();
      } else {
        alert(data.error || "恢复失败");
      }
    } catch (err) {
      alert("恢复失败");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("确定要永久删除此公告吗？此操作不可恢复。")) return;

    setLoading(true);
    try {
      const res = await fetch(`/api/announcements/${announcementId}`, {
        method: "DELETE",
      });
      const data = await res.json();

      if (data.ok) {
        router.push("/in-class-teacher/announcements");
      } else {
        alert(data.error || "删除失败");
      }
    } catch (err) {
      alert("删除失败");
    } finally {
      setLoading(false);
    }
  };

  const handlePin = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/announcements/${announcementId}/pin`, {
        method: "POST",
      });
      const data = await res.json();

      if (data.ok) {
        router.refresh();
      } else {
        alert(data.error || "操作失败");
      }
    } catch (err) {
      alert("操作失败");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        marginTop: 24,
        paddingTop: 16,
        borderTop: `1px solid ${COLORS.border}`,
        display: "flex",
        gap: 12,
      }}
    >
      {!isWithdrawn ? (
        <>
          <button
            onClick={handlePin}
            disabled={loading}
            style={{
              padding: "10px 20px",
              borderRadius: 8,
              border: `1px solid ${COLORS.border}`,
              background: "transparent",
              color: COLORS.text,
              fontSize: 14,
              fontWeight: 600,
              cursor: loading ? "wait" : "pointer",
            }}
          >
            {isPinned ? "取消置顶" : "置顶"}
          </button>
          <Link
            href={`/in-class-teacher/announcements/${announcementId}/edit`}
            style={{
              padding: "10px 20px",
              borderRadius: 8,
              border: `1px solid ${COLORS.primary}`,
              background: "transparent",
              color: COLORS.primary,
              fontSize: 14,
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            编辑
          </Link>
          <button
            onClick={handleWithdraw}
            disabled={loading}
            style={{
              padding: "10px 20px",
              borderRadius: 8,
              border: `1px solid ${COLORS.danger}`,
              background: "transparent",
              color: COLORS.danger,
              fontSize: 14,
              fontWeight: 600,
              cursor: loading ? "wait" : "pointer",
            }}
          >
            撤回
          </button>
        </>
      ) : (
        <>
          <button
            onClick={handleRestore}
            disabled={loading}
            style={{
              padding: "10px 20px",
              borderRadius: 8,
              border: `1px solid ${COLORS.primary}`,
              background: "transparent",
              color: COLORS.primary,
              fontSize: 14,
              fontWeight: 600,
              cursor: loading ? "wait" : "pointer",
            }}
          >
            恢复
          </button>
          <button
            onClick={handleDelete}
            disabled={loading}
            style={{
              padding: "10px 20px",
              borderRadius: 8,
              border: `1px solid ${COLORS.danger}`,
              background: COLORS.danger,
              color: "#fff",
              fontSize: 14,
              fontWeight: 600,
              cursor: loading ? "wait" : "pointer",
            }}
          >
            永久删除
          </button>
        </>
      )}
    </div>
  );
}
