"use client";

import { useState, useMemo, useEffect } from "react";
import GradeChart from "./GradeChart";
import Link from "next/link";

// 匹配 GradeChart 的数据类型
type GradeData = {
  id: string;
  taskTitle: string;
  subject: string;
  grade: number | null;
  gradedAt: Date | string;
  feedback: string | null;
};

type Stats = {
  total: number;
  average: number;
  highest: number;
  lowest: number;
};

type Props = {
  initialGrades: GradeData[];
  initialStats: Stats;
  subjects: string[];
  userId: string | null;
};

function normalizeGrades(raw: any[]): GradeData[] {
  return (raw ?? []).map((g, index) => ({
    id: g.id || `grade-${index}`,
    gradedAt: g.gradedAt || g.date || "",
    feedback: g.feedback ?? null,
    grade: Number(g.grade ?? 0),
    taskTitle: String(g.taskTitle ?? ""),
    subject: String(g.subject ?? ""),
  }));
}

function statCardStyle(accent: string) {
  // 白底 + 克制阴影 + 深色体系 + 右上角小边角（淡三角）+ 左侧细强调边
  return {
    background: "#ffffff",
    border: "1px solid rgba(15, 23, 42, 0.10)",
    borderRadius: 14,
    padding: 16,
    boxShadow: "0 10px 30px rgba(15,23,42,0.08)",
    position: "relative" as const,
    overflow: "hidden" as const,
    borderLeft: `4px solid ${accent}`,
    backgroundImage: `linear-gradient(135deg, transparent 0 78%, ${accent}22 78% 100%)`,
  };
}

function titleStyle(accent: string) {
  return { fontSize: 13, color: "rgba(15,23,42,0.72)", fontWeight: 900 };
}

function valueStyle(accent: string, isNeutral?: boolean) {
  return {
    fontSize: 32,
    fontWeight: 950,
    color: isNeutral ? "#0b1220" : accent,
    marginTop: 8,
  };
}

function hintStyle(accent: string, isNeutral?: boolean) {
  return {
    fontSize: 12,
    color: isNeutral ? "rgba(15,23,42,0.45)" : `${accent}AA`,
    fontWeight: 800,
    marginTop: 4,
  };
}

export default function GradesClient({ initialGrades, initialStats, subjects, userId }: Props) {
  const [selectedSubject, setSelectedSubject] = useState(subjects[0] || "");
  const [timeRange, setTimeRange] = useState(30);

  const [grades, setGrades] = useState<GradeData[]>(normalizeGrades(initialGrades));
  const [stats, setStats] = useState(initialStats);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (subjects.length > 0 && !selectedSubject) {
      setSelectedSubject(subjects[0]!);
    }
  }, [subjects, selectedSubject]);

  useEffect(() => {
    if (!userId || !selectedSubject) return;

    async function fetchGrades() {
      setLoading(true);
      try {
        const res = await fetch(`/api/student/grades?userId=${userId}&subject=${selectedSubject}&days=${timeRange}`);
        const data = await res.json();

        if (data.ok) {
          setGrades(normalizeGrades(data.grades || []));
          setStats(data.stats || { total: 0, average: 0, highest: 0, lowest: 0 });
        }
      } catch (error) {
        console.error("获取成绩失败:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchGrades();
  }, [userId, selectedSubject, timeRange]);

  const filteredGrades = useMemo(() => grades, [grades]);

  // 深色科技感色系（不再“冰蓝”）
  const ACCENT_NEUTRAL = "#0b1220"; // 近黑蓝
  const ACCENT_BLUE = "#1e3a8a"; // 深蓝
  const ACCENT_GREEN = "#166534"; // 深绿
  const ACCENT_RED = "#991b1b"; // 深红

  return (
    <div style={{ padding: 24 }}>
      <div className="pageHeader">
        <div>
          <div className="pageTitleRow">
            <div style={{ fontSize: 22 }}>📈</div>
            <div className="pageTitle">成绩</div>
          </div>
          <div className="pageSubtitle">查看测验和考试的成绩趋势</div>
        </div>
      </div>

      <div
        style={{
          marginTop: 16,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontWeight: 900 }}>学科:</span>
          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            style={{
              padding: "8px 12px",
              borderRadius: 10,
              border: "1px solid rgba(15,23,42,0.12)",
              fontSize: 14,
              fontWeight: 800,
              cursor: "pointer",
              background: "#ffffff",
              color: "#0b1220",
            }}
          >
            {subjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          {[7, 30, 90].map((days) => (
            <button
              key={days}
              onClick={() => setTimeRange(days)}
              style={{
                padding: "8px 16px",
                borderRadius: 10,
                border: timeRange === days ? `2px solid ${ACCENT_BLUE}` : "1px solid rgba(15,23,42,0.12)",
                background: timeRange === days ? `${ACCENT_BLUE}12` : "#ffffff",
                color: timeRange === days ? ACCENT_BLUE : "rgba(15,23,42,0.55)",
                fontWeight: 950,
                cursor: "pointer",
                boxShadow: timeRange === days ? "0 10px 26px rgba(30,58,138,0.14)" : "none",
              }}
            >
              {days} 天
            </button>
          ))}
        </div>
      </div>

      <div
        style={{
          marginTop: 16,
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: 12,
        }}
      >
        {/* 总测评次数：中性深色（不再彩色底） */}
        <div style={statCardStyle(ACCENT_NEUTRAL)}>
          <div style={titleStyle(ACCENT_NEUTRAL)}>总测评次数</div>
          <div style={valueStyle(ACCENT_NEUTRAL, true)}>{stats.total}</div>
          <div style={hintStyle(ACCENT_NEUTRAL, true)}>已收到评分的任务</div>
        </div>

        {/* 平均分：深蓝 + 小边角 */}
        <div style={statCardStyle(ACCENT_BLUE)}>
          <div style={titleStyle(ACCENT_BLUE)}>平均分</div>
          <div style={valueStyle(ACCENT_BLUE)}>{stats.average}</div>
          <div style={hintStyle(ACCENT_BLUE)}>所选范围内平均成绩</div>
        </div>

        {/* 最高分：深绿 + 小边角 */}
        <div style={statCardStyle(ACCENT_GREEN)}>
          <div style={titleStyle(ACCENT_GREEN)}>最高分</div>
          <div style={valueStyle(ACCENT_GREEN)}>{stats.highest}</div>
          <div style={hintStyle(ACCENT_GREEN)}>最好的一次表现</div>
        </div>

        {/* 最低分：深红 + 小边角 */}
        <div style={statCardStyle(ACCENT_RED)}>
          <div style={titleStyle(ACCENT_RED)}>最低分</div>
          <div style={valueStyle(ACCENT_RED)}>{stats.lowest}</div>
          <div style={hintStyle(ACCENT_RED)}>需要加强的地方</div>
        </div>
      </div>

      <div
        style={{
          marginTop: 16,
          background: "#ffffff",
          border: "1px solid rgba(15,23,42,0.10)",
          borderRadius: 18,
          padding: 16,
          boxShadow: "0 10px 30px rgba(15,23,42,0.08)",
        }}
      >
        <div style={{ fontWeight: 950, fontSize: 16, marginBottom: 12, color: "#0b1220" }}>成绩趋势图</div>
        {loading ? (
          <div style={{ padding: 40, textAlign: "center", color: "rgba(15,23,42,0.55)", fontWeight: 900 }}>
            加载中...
          </div>
        ) : filteredGrades.length === 0 ? (
          <div style={{ padding: 40, textAlign: "center", color: "rgba(15,23,42,0.55)", fontWeight: 900 }}>
            所选范围内暂无成绩记录
          </div>
        ) : (
          <GradeChart data={filteredGrades} height={400} />
        )}
      </div>

      {filteredGrades.length > 0 && (
        <div
          style={{
            marginTop: 16,
            background: "#ffffff",
            border: "1px solid rgba(15,23,42,0.10)",
            borderRadius: 18,
            padding: 16,
            boxShadow: "0 10px 30px rgba(15,23,42,0.08)",
          }}
        >
          <div style={{ fontWeight: 950, fontSize: 16, marginBottom: 12, color: "#0b1220" }}>成绩详情</div>
          <div style={{ display: "grid", gap: 10 }}>
            {filteredGrades.map((g, idx) => {
              const dateLabel =
                typeof g.gradedAt === "string" ? g.gradedAt : new Date(g.gradedAt).toLocaleDateString();

              // 分数颜色也改成更“深”的体系（保留语义）
              const v = g.grade ?? 0;
              const gradeColor =
                v >= 90 ? "#166534" : v >= 80 ? "#1e3a8a" : v >= 60 ? "#92400e" : "#991b1b";

              return (
                <div
                  key={idx}
                  style={{
                    border: "1px solid rgba(15,23,42,0.10)",
                    borderRadius: 12,
                    padding: 12,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 10,
                    background: "#ffffff",
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 900, color: "#0b1220" }}>{g.taskTitle}</div>
                    <div style={{ fontSize: 13, color: "rgba(15,23,42,0.55)", fontWeight: 800, marginTop: 2 }}>
                      {g.subject} · {dateLabel}
                    </div>
                    {g.feedback ? (
                      <div style={{ fontSize: 12, color: "rgba(15,23,42,0.45)", fontWeight: 800, marginTop: 4 }}>
                        评语：{g.feedback}
                      </div>
                    ) : null}
                  </div>
                  <div
                    style={{
                      fontSize: 24,
                      fontWeight: 950,
                      color: gradeColor,
                    }}
                  >
                    {g.grade}
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ marginTop: 14 }}>
            <Link
              href="/student/dashboard"
              style={{ fontWeight: 900, color: ACCENT_BLUE, textDecoration: "none" }}
            >
              ← 返回仪表盘
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
