"use client";

type Props = {
  name?: string | null;
  email: string;
  avatarUrl?: string | null;
  size?: number;
  bgColor?: string;
  textColor?: string;
};

/**
 * 用户头像组件
 * - 有头像时显示图片
 * - 无头像时显示首字母
 */
export default function UserAvatar({
  name,
  email,
  avatarUrl,
  size = 40,
  bgColor = "#F6B17A",
  textColor = "#2D3250",
}: Props) {
  // 获取首字母
  const initial = name
    ? name.charAt(0).toUpperCase()
    : email.charAt(0).toUpperCase();

  const containerStyle: React.CSSProperties = {
    width: size,
    height: size,
    borderRadius: "50%",
    overflow: "hidden",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    background: avatarUrl ? "transparent" : bgColor,
    color: textColor,
    fontSize: size * 0.4,
    fontWeight: 800,
  };

  if (avatarUrl) {
    return (
      <div style={containerStyle}>
        <img
          src={avatarUrl}
          alt={name || email}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
          }}
        />
      </div>
    );
  }

  return <div style={containerStyle}>{initial}</div>;
}
