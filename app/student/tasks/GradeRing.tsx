"use client";

export default function GradeRing({
  score,
  outOf,
  size = 72,
}: {
  score: number;
  outOf: number;
  size?: number;
}) {
  const pct = outOf > 0 ? Math.max(0, Math.min(1, score / outOf)) : 0;

  const stroke = 4;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = c * pct;

  // 统一使用蓝色
  const ringColor = "#1e3a8a";

  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 12 }}>
      <svg width={size} height={size}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="rgba(15, 23, 42, 0.12)"
          strokeWidth={stroke}
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={ringColor}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c - dash}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        <text
          x="50%"
          y="50%"
          dominantBaseline="middle"
          textAnchor="middle"
          style={{ fontWeight: 950, fontSize: 16, fill: "var(--navy-900)" }}
        >
          {Math.round(pct * 100)}%
        </text>
      </svg>

      <div>
        <div style={{ fontWeight: 950, color: "var(--navy-900)" }}>
          {score}/{outOf}
        </div>
        <div style={{ marginTop: 2, fontSize: 12, fontWeight: 850, color: "var(--muted)" }}>
          分数
        </div>
      </div>
    </div>
  );
}
