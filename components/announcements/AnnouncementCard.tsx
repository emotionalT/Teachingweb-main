"use client";

type Props = {
  title: string;
  authorName: string;
  createdAt: Date;
  classNames: string[];
  isPinned: boolean;
  isRead: boolean;
  hasAttachments: boolean;
  version: number;
  isWithdrawn?: boolean;
};

const COLORS = {
  textStrong: "#0f172a",
  text: "#334155",
  textMuted: "#64748b",
  border: "#e2e8f0",
  bg: "#ffffff",
  bgMuted: "#f8fafc",
  primary: "#1e3a8a",
  danger: "#dc2626",
  warning: "#d97706",
};

export default function AnnouncementCard({
  title,
  authorName,
  createdAt,
  classNames,
  isPinned,
  isRead,
  hasAttachments,
  version,
  isWithdrawn = false,
}: Props) {
  const formatDate = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - new Date(date).getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (days === 0) {
      const hours = Math.floor(diff / (1000 * 60 * 60));
      if (hours === 0) {
        const minutes = Math.floor(diff / (1000 * 60));
        return minutes <= 1 ? "刚刚" : `${minutes} 分钟前`;
      }
      return `${hours} 小时前`;
    }
    if (days === 1) return "昨天";
    if (days < 7) return `${days} 天前`;
    return new Date(date).toLocaleDateString("zh-CN", {
      month: "short",
      day: "numeric",
    });
  };

  return (
    <div
      style={{
        background: isWithdrawn ? "#fef2f2" : COLORS.bg,
        border: `1px solid ${isWithdrawn ? "#fecaca" : COLORS.border}`,
        borderRadius: 12,
        padding: 16,
        opacity: isWithdrawn ? 0.7 : 1,
        cursor: "pointer",
        transition: "box-shadow 0.2s",
      }}
    >
      {/* 顶部信息 */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          marginBottom: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          {/* 未读标记 */}
          {!isRead && !isWithdrawn && (
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: COLORS.primary,
              }}
            />
          )}

          {/* 置顶标记 */}
          {isPinned && (
            <span
              style={{
                padding: "2px 8px",
                borderRadius: 999,
                background: "#fef3c7",
                color: COLORS.warning,
                fontSize: 11,
                fontWeight: 700,
              }}
            >
              置顶
            </span>
          )}

          {/* 撤回标记 */}
          {isWithdrawn && (
            <span
              style={{
                padding: "2px 8px",
                borderRadius: 999,
                background: "#fee2e2",
                color: COLORS.danger,
                fontSize: 11,
                fontWeight: 700,
              }}
            >
              已撤回
            </span>
          )}

          {/* 班级标签 */}
          {classNames.map((name, i) => (
            <span
              key={i}
              style={{
                padding: "2px 8px",
                borderRadius: 999,
                background: "#e0e7ff",
                color: COLORS.primary,
                fontSize: 11,
                fontWeight: 600,
              }}
            >
              {name}
            </span>
          ))}
        </div>

        {/* 时间和版本 */}
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div style={{ fontSize: 12, color: COLORS.textMuted }}>
            {formatDate(createdAt)}
          </div>
          {version > 1 && (
            <div style={{ fontSize: 11, color: COLORS.textMuted }}>
              v{version}
            </div>
          )}
        </div>
      </div>

      {/* 标题 */}
      <h3
        style={{
          fontSize: 16,
          fontWeight: 700,
          color: COLORS.textStrong,
          marginBottom: 8,
          lineHeight: 1.4,
        }}
      >
        {title}
      </h3>

      {/* 底部信息 */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          paddingTop: 12,
          borderTop: `1px solid ${COLORS.border}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {/* 作者 */}
          <div style={{ fontSize: 13, color: COLORS.textMuted }}>
            {authorName}
          </div>

          {/* 附件标记 */}
          {hasAttachments && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                fontSize: 13,
                color: COLORS.textMuted,
              }}
            >
              📎
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
