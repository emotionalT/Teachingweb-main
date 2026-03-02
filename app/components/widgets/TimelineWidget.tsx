"use client";

import { useState } from "react";

interface TimelineEvent {
  date: string;
  title: string;
  description: string;
  image?: string;
}

interface TimelineWidgetProps {
  config: {
    events: TimelineEvent[];
    interactive?: boolean;
    showImages?: boolean;
  };
  preview?: boolean;
}

export default function TimelineWidget({ config, preview = false }: TimelineWidgetProps) {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const toggleExpand = (index: number) => {
    if (config.interactive) {
      setExpandedIndex(expandedIndex === index ? null : index);
    }
  };

  return (
    <div style={{
      padding: 20,
      border: "2px solid #ADBC9F",
      borderRadius: 12,
      background: "white",
      marginBottom: 16,
      boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
    }}>
      {/* 标题栏 */}
      <div style={{
        display: "flex",
        alignItems: "center",
        marginBottom: 20,
        gap: 8,
      }}>
        <span style={{
          background: "#ADBC9F",
          color: "#12372A",
          padding: "4px 12px",
          borderRadius: 6,
          fontSize: 12,
          fontWeight: 900,
        }}>
          ⏳ 时间轴
        </span>
        {config.interactive && (
          <span style={{
            fontSize: 12,
            color: "#64748b",
          }}>
            点击展开详情
          </span>
        )}
      </div>

      {/* 时间轴 */}
      <div style={{ position: "relative" }}>
        {/* 垂直线 */}
        <div style={{
          position: "absolute",
          left: 24,
          top: 0,
          bottom: 0,
          width: 2,
          background: "linear-gradient(to bottom, #ADBC9F, #436850)",
        }} />

        {/* 事件列表 */}
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          {config.events.map((event, index) => {
            const isExpanded = expandedIndex === index;
            const isLast = index === config.events.length - 1;

            return (
              <div
                key={index}
                style={{
                  position: "relative",
                  paddingLeft: 60,
                  cursor: config.interactive ? "pointer" : "default",
                }}
                onClick={() => config.interactive && toggleExpand(index)}
              >
                {/* 圆点 */}
                <div style={{
                  position: "absolute",
                  left: 15,
                  top: 4,
                  width: 18,
                  height: 18,
                  borderRadius: "50%",
                  background: "#436850",
                  border: "3px solid white",
                  boxShadow: "0 0 0 2px #ADBC9F",
                  zIndex: 1,
                }} />

                {/* 内容卡片 */}
                <div style={{
                  padding: 16,
                  background: isExpanded ? "#fbfbea" : "#f8fafc",
                  border: `2px solid ${isExpanded ? "#ADBC9F" : "#e2e8f0"}`,
                  borderRadius: 12,
                  transition: "all 0.3s",
                }}>
                  {/* 日期 */}
                  <div style={{
                    display: "inline-block",
                    padding: "4px 12px",
                    background: "#436850",
                    color: "white",
                    borderRadius: 6,
                    fontSize: 12,
                    fontWeight: 900,
                    marginBottom: 8,
                  }}>
                    {event.date}
                  </div>

                  {/* 标题 */}
                  <div style={{
                    fontSize: 16,
                    fontWeight: 900,
                    color: "#12372A",
                    marginBottom: 8,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}>
                    <span>{event.title}</span>
                    {config.interactive && (
                      <span style={{
                        fontSize: 12,
                        color: "#64748b",
                        transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)",
                        transition: "transform 0.3s",
                      }}>
                        ▼
                      </span>
                    )}
                  </div>

                  {/* 描述（可展开） */}
                  {(!config.interactive || isExpanded) && (
                    <div style={{
                      fontSize: 14,
                      color: "#334155",
                      lineHeight: 1.6,
                      marginTop: 8,
                    }}>
                      {event.description}
                    </div>
                  )}

                  {/* 图片（如果有） */}
                  {config.showImages && event.image && (!config.interactive || isExpanded) && (
                    <div style={{
                      marginTop: 12,
                      borderRadius: 8,
                      overflow: "hidden",
                    }}>
                      <img
                        src={event.image}
                        alt={event.title}
                        style={{
                          width: "100%",
                          height: "auto",
                          display: "block",
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {preview && (
        <div style={{
          marginTop: 16,
          padding: 8,
          background: "#f1f5f9",
          borderRadius: 6,
          fontSize: 12,
          color: "#64748b",
          textAlign: "center",
        }}>
          预览模式 - 学生端{config.interactive ? "可点击展开" : "直接显示"}
        </div>
      )}
    </div>
  );
}
