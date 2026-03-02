"use client";

type PageHeaderProps = {
  title: string;
  description: string;
  icon?: string;
};

export default function PageHeader({ title, description, icon }: PageHeaderProps) {
  return (
    <div style={{ marginBottom: 24 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
        {icon && <span style={{ fontSize: 24 }}>{icon}</span>}
        <h1 style={{
          fontSize: 24,
          fontWeight: 950,
          color: "#0f172a",
          margin: 0,
        }}>
          {title}
        </h1>
      </div>
      <p style={{
        fontSize: 14,
        fontWeight: 700,
        color: "#64748b",
        margin: 0,
        marginBottom: 16,
      }}>
        {description}
      </p>
      <div style={{
        height: 1,
        background: "linear-gradient(to right, rgba(15, 23, 42, 0.1), transparent)",
      }} />
    </div>
  );
}
