"use client";

import { useState } from "react";

interface DragDropItem {
  id: string;
  text: string;
  category: string;
}

interface DragDropTarget {
  id: string;
  label: string;
}

interface DragDropWidgetProps {
  config: {
    items: DragDropItem[];
    targets: DragDropTarget[];
    correctMapping: Record<string, string>; // itemId -> targetId
  };
  preview?: boolean;
}

export default function DragDropWidget({ config, preview = false }: DragDropWidgetProps) {
  const [draggedItem, setDraggedItem] = useState<string | null>(null);
  const [itemPlacements, setItemPlacements] = useState<Record<string, string>>({});
  const [showResult, setShowResult] = useState(false);

  const handleDragStart = (itemId: string) => {
    setDraggedItem(itemId);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (targetId: string) => {
    if (!draggedItem) return;

    setItemPlacements(prev => ({
      ...prev,
      [draggedItem]: targetId,
    }));
    setDraggedItem(null);
  };

  const handleCheck = () => {
    setShowResult(true);
  };

  const handleReset = () => {
    setItemPlacements({});
    setShowResult(false);
  };

  const getItemsInTarget = (targetId: string) => {
    return config.items.filter(item => itemPlacements[item.id] === targetId);
  };

  const getUnplacedItems = () => {
    return config.items.filter(item => !itemPlacements[item.id]);
  };

  const isCorrect = (itemId: string) => {
    return itemPlacements[itemId] === config.correctMapping[itemId];
  };

  const allCorrect = config.items.every(item => isCorrect(item.id));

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
        marginBottom: 16,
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
          拖拽分类
        </span>
        <span style={{
          fontSize: 13,
          color: "#64748b",
        }}>
          将下方项目拖动到对应分类中
        </span>
      </div>

      {/* 未放置的项目 */}
      {getUnplacedItems().length > 0 && (
        <div style={{
          marginBottom: 16,
          padding: 16,
          background: "#f8fafc",
          borderRadius: 8,
          border: "2px dashed #e2e8f0",
        }}>
          <div style={{
            fontSize: 12,
            fontWeight: 700,
            color: "#64748b",
            marginBottom: 8,
          }}>
            待分类项目
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {getUnplacedItems().map(item => (
              <div
                key={item.id}
                draggable={!preview && !showResult}
                onDragStart={() => handleDragStart(item.id)}
                style={{
                  padding: "8px 12px",
                  background: "white",
                  border: "2px solid #ADBC9F",
                  borderRadius: 8,
                  cursor: preview || showResult ? "not-allowed" : "grab",
                  fontWeight: 600,
                  fontSize: 14,
                  color: "#12372A",
                  userSelect: "none",
                }}
              >
                {item.text}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 分类目标区域 */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12, marginBottom: 16 }}>
        {config.targets.map(target => {
          const itemsInTarget = getItemsInTarget(target.id);
          return (
            <div
              key={target.id}
              onDragOver={handleDragOver}
              onDrop={() => handleDrop(target.id)}
              style={{
                padding: 16,
                background: "#fbfbea",
                border: "2px solid #ADBC9F",
                borderRadius: 12,
                minHeight: 120,
              }}
            >
              <div style={{
                fontSize: 14,
                fontWeight: 900,
                color: "#12372A",
                marginBottom: 12,
                textAlign: "center",
              }}>
                {target.label}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {itemsInTarget.map(item => {
                  const correct = showResult ? isCorrect(item.id) : null;
                  return (
                    <div
                      key={item.id}
                      draggable={!preview && !showResult}
                      onDragStart={() => handleDragStart(item.id)}
                      style={{
                        padding: "8px 12px",
                        background: correct === null
                          ? "white"
                          : correct
                          ? "#f0fdf4"
                          : "#fef2f2",
                        border: `2px solid ${
                          correct === null
                            ? "#ADBC9F"
                            : correct
                            ? "#22c55e"
                            : "#ef4444"
                        }`,
                        borderRadius: 8,
                        cursor: preview || showResult ? "default" : "grab",
                        fontWeight: 600,
                        fontSize: 13,
                        color: correct === null
                          ? "#12372A"
                          : correct
                          ? "#16a34a"
                          : "#dc2626",
                        userSelect: "none",
                      }}
                    >
                      {item.text}
                      {correct !== null && (correct ? " ✓" : " ✗")}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* 操作按钮 */}
      {!preview && (
        <div style={{ display: "flex", gap: 8 }}>
          {!showResult ? (
            <button
              onClick={handleCheck}
              disabled={getUnplacedItems().length > 0}
              style={{
                padding: "10px 20px",
                background: getUnplacedItems().length === 0 ? "#436850" : "#94a3b8",
                color: "white",
                border: "none",
                borderRadius: 8,
                fontWeight: 900,
                cursor: getUnplacedItems().length === 0 ? "pointer" : "not-allowed",
              }}
            >
              检查答案
            </button>
          ) : (
            <button
              onClick={handleReset}
              style={{
                padding: "10px 20px",
                background: "#ADBC9F",
                color: "#12372A",
                border: "none",
                borderRadius: 8,
                fontWeight: 900,
                cursor: "pointer",
              }}
            >
              重新练习
            </button>
          )}
        </div>
      )}

      {/* 结果提示 */}
      {showResult && (
        <div style={{
          marginTop: 16,
          padding: 16,
          background: allCorrect ? "#f0fdf4" : "#fef2f2",
          border: `2px solid ${allCorrect ? "#22c55e" : "#ef4444"}`,
          borderRadius: 8,
        }}>
          <div style={{
            fontWeight: 900,
            color: allCorrect ? "#16a34a" : "#dc2626",
            marginBottom: 4,
          }}>
            {allCorrect ? "全部正确！" : "✗ 还有错误，请重新尝试"}
          </div>
          <div style={{ fontSize: 13, color: "#334155" }}>
            {allCorrect
              ? "太棒了！所有项目都分类正确。"
              : `正确: ${config.items.filter(item => isCorrect(item.id)).length} / ${config.items.length}`
            }
          </div>
        </div>
      )}

      {preview && (
        <div style={{
          marginTop: 12,
          padding: 8,
          background: "#f1f5f9",
          borderRadius: 6,
          fontSize: 12,
          color: "#64748b",
          textAlign: "center",
        }}>
          预览模式 - 学生端可拖拽
        </div>
      )}
    </div>
  );
}
