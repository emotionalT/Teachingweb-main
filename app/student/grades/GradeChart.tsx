"use client";

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

type GradeData = {
  id: string;
  taskTitle: string;
  subject: string;
  grade: number | null;
  gradedAt: Date | string;
  feedback: string | null;
};

type Props = {
  data: GradeData[];
  height?: number;
  showLegend?: boolean;
};

export default function GradeChart({ data, height = 300, showLegend = true }: Props) {
  // 转换数据格式
  const chartData = data.map((item, index) => ({
    name: `#${index + 1}`,
    taskTitle: item.taskTitle,
    grade: item.grade || 0,
    date: new Date(item.gradedAt).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" }),
    subject: item.subject,
  }));

  if (chartData.length === 0) {
    return (
      <div
        style={{
          height,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#6b7280",
          fontWeight: 800,
        }}
      >
        暂无成绩数据
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
        <XAxis 
          dataKey="date" 
          stroke="#6b7280" 
          style={{ fontSize: 12, fontWeight: 700 }}
        />
        <YAxis 
          stroke="#6b7280" 
          style={{ fontSize: 12, fontWeight: 700 }}
          domain={[0, 100]}
        />
        <Tooltip
          content={({ active, payload }) => {
            if (!active || !payload || !payload[0]) return null;
            
            const item = payload[0].payload;
            
            return (
              <div
                style={{
                  background: "#ffffff",
                  border: "1px solid #e5e7eb",
                  borderRadius: 12,
                  padding: 12,
                  fontWeight: 800,
                }}
              >
                <div style={{ fontWeight: 950, marginBottom: 4 }}>{item.taskTitle}</div>
                <div style={{ color: "#6b7280" }}>成绩: {item.grade} 分</div>
                <div style={{ color: "#6b7280", fontSize: 12 }}>{item.subject}</div>
                <div style={{ color: "#9ca3af", fontSize: 11, marginTop: 4 }}>日期: {item.date}</div>
              </div>
            );
          }}
        />
        {showLegend && <Legend />}
        <Line
          type="monotone"
          dataKey="grade"
          stroke="#2563eb"
          strokeWidth={3}
          dot={{ fill: "#2563eb", r: 5 }}
          activeDot={{ r: 7 }}
          name="成绩"
        />
      </LineChart>
    </ResponsiveContainer>
  );
}