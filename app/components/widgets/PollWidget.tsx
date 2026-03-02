"use client";

import { useState, useEffect } from "react";

interface PollWidgetProps {
  config: {
    question: string;
    options: string[];
    showResults?: boolean;
    anonymous?: boolean;
  };
  preview?: boolean;
  widgetId?: string;
  taskId?: string;
}

export default function PollWidget({ config, preview = false, widgetId, taskId }: PollWidgetProps) {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [hasVoted, setHasVoted] = useState(false);
  const [voting, setVoting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [results, setResults] = useState<Record<string, number>>(() => {
    // 初始化为空结果
    const init: Record<string, number> = {};
    config.options.forEach(opt => {
      init[opt] = 0;
    });
    return init;
  });

  // 加载投票数据
  useEffect(() => {
    if (preview || !widgetId || !taskId) {
      setLoading(false);
      return;
    }

    const loadResults = async () => {
      try {
        const res = await fetch(`/api/student/poll?widgetId=${widgetId}&taskId=${taskId}`);
        const data = await res.json();

        if (data.ok) {
          // 合并后端结果与本地选项（确保所有选项都有值）
          const merged: Record<string, number> = {};
          config.options.forEach(opt => {
            merged[opt] = data.results[opt] || 0;
          });
          setResults(merged);
          setHasVoted(data.hasVoted);
          if (data.userOption) {
            setSelectedOption(data.userOption);
          }
        }
      } catch (error) {
        console.error("加载投票数据失败:", error);
      } finally {
        setLoading(false);
      }
    };

    loadResults();
  }, [widgetId, taskId, preview, config.options]);

  const handleVote = async () => {
    if (!selectedOption || voting) return;

    // 预览模式直接本地更新
    if (preview || !widgetId || !taskId) {
      setResults(prev => ({
        ...prev,
        [selectedOption]: (prev[selectedOption] || 0) + 1,
      }));
      setHasVoted(true);
      return;
    }

    setVoting(true);
    try {
      const res = await fetch("/api/student/poll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          widgetId,
          taskId,
          option: selectedOption,
        }),
      });

      const data = await res.json();

      if (data.ok) {
        const merged: Record<string, number> = {};
        config.options.forEach(opt => {
          merged[opt] = data.results[opt] || 0;
        });
        setResults(merged);
        setHasVoted(true);
      } else {
        alert(data.error || "投票失败");
      }
    } catch (error) {
      console.error("投票失败:", error);
      alert("投票失败，请重试");
    } finally {
      setVoting(false);
    }
  };

  const totalVotes = Object.values(results).reduce((sum, count) => sum + count, 0);

  const getPercentage = (option: string) => {
    if (totalVotes === 0) return 0;
    return Math.round((results[option] / totalVotes) * 100);
  };

  if (loading) {
    return (
      <div style={{
        padding: 20,
        border: "2px solid #ADBC9F",
        borderRadius: 12,
        background: "white",
        marginBottom: 16,
        textAlign: "center",
        color: "#64748b",
      }}>
        加载投票数据...
      </div>
    );
  }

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
          投票
        </span>
        {config.anonymous && (
          <span style={{
            fontSize: 12,
            color: "#64748b",
          }}>
            匿名投票
          </span>
        )}
      </div>

      {/* 问题 */}
      <div style={{
        fontSize: 16,
        fontWeight: 700,
        color: "#12372A",
        marginBottom: 16,
        lineHeight: 1.6,
      }}>
        {config.question}
      </div>

      {/* 选项 */}
      {!hasVoted && !preview ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
          {config.options.map((option, index) => {
            const isSelected = selectedOption === option;
            return (
              <button
                key={index}
                onClick={() => setSelectedOption(option)}
                style={{
                  padding: "12px 16px",
                  border: `2px solid ${isSelected ? "#ADBC9F" : "#e2e8f0"}`,
                  borderRadius: 8,
                  background: isSelected ? "#fbfbea" : "white",
                  textAlign: "left",
                  cursor: "pointer",
                  transition: "all 0.2s",
                  fontSize: 14,
                  fontWeight: isSelected ? 700 : 400,
                  color: "#334155",
                }}
              >
                {option}
              </button>
            );
          })}
        </div>
      ) : (
        <div style={{ marginBottom: 16 }}>
          {config.options.map((option, index) => {
            const percentage = getPercentage(option);
            const count = results[option] || 0;
            const isWinner = count > 0 && count === Math.max(...Object.values(results));

            return (
              <div key={index} style={{ marginBottom: 12 }}>
                <div style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: 4,
                  fontSize: 13,
                  fontWeight: 600,
                  color: isWinner ? "#16a34a" : "#334155",
                }}>
                  <span>{option}</span>
                  <span>{percentage}% ({count}票)</span>
                </div>
                <div style={{
                  height: 8,
                  background: "#e2e8f0",
                  borderRadius: 4,
                  overflow: "hidden",
                }}>
                  <div style={{
                    height: "100%",
                    width: `${percentage}%`,
                    background: isWinner
                      ? "linear-gradient(to right, #22c55e, #16a34a)"
                      : "linear-gradient(to right, #ADBC9F, #436850)",
                    transition: "width 0.5s ease",
                  }} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 操作按钮 */}
      {!hasVoted && !preview && (
        <button
          onClick={handleVote}
          disabled={!selectedOption || voting}
          style={{
            padding: "10px 20px",
            background: selectedOption && !voting ? "#436850" : "#94a3b8",
            color: "white",
            border: "none",
            borderRadius: 8,
            fontWeight: 900,
            cursor: selectedOption && !voting ? "pointer" : "not-allowed",
            transition: "all 0.2s",
          }}
        >
          {voting ? "提交中..." : "提交投票"}
        </button>
      )}

      {/* 总票数 */}
      {(hasVoted || config.showResults || preview) && (
        <div style={{
          marginTop: 12,
          padding: 8,
          background: "#f8fafc",
          borderRadius: 6,
          fontSize: 12,
          color: "#64748b",
          textAlign: "center",
        }}>
          总计 {totalVotes} 票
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
          预览模式 - 学生端可投票
        </div>
      )}
    </div>
  );
}
