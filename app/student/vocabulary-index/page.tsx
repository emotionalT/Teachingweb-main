"use client";

import { useState } from "react";
import { wordData } from "./wordData";

export default function VocabularyIndexPage() {
  const [keyword, setKeyword] = useState("");
  const [filter, setFilter] = useState("全部");
  
  // AI 状态管理
  const [aiResults, setAiResults] = useState<any[]>([]);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [hasTriggeredAi, setHasTriggeredAi] = useState(false);

  // 1. 本地极速过滤逻辑
  const localResults = wordData.filter((item) => {
    if (filter === "只看词根" && item.origin !== "词根") return false;
    if (keyword.trim()) {
      const kw = keyword.toLowerCase();
      return (
        item.root.toLowerCase().includes(kw) || 
        item.meaning.includes(kw) || 
        item.description.includes(kw)
      );
    }
    return true;
  });

  // 2. 触发 AI 搜索逻辑
  const handleAiSearch = async () => {
    setIsAiLoading(true);
    setHasTriggeredAi(true);
    setAiResults([]);

    try {
      const res = await fetch("/api/vocabulary-index", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyword }),
      });
      const data = await res.json();
      if (res.ok) {
        setAiResults(data.data);
      } else {
        alert("AI 查询失败：" + data.error);
      }
    } catch (error) {
      alert("网络错误，请检查后端");
    } finally {
      setIsAiLoading(false);
    }
  };

  // 3. 最终展示的数据：如果本地有就看本地，如果触发了 AI 就把 AI 的结果拼在后面
  const displayData = [...localResults, ...aiResults];

  return (
    <div style={{ padding: "40px 24px", maxWidth: "900px", margin: "0 auto", fontFamily: "sans-serif" }}>
      <h1 style={{ fontSize: "28px", fontWeight: "bold", marginBottom: "12px" }}>词汇/表达索引</h1>
      <p style={{ color: "#555", marginBottom: "32px" }}>本地词库与 Gemini Pro 联合检索，查你所想。</p>

      {/* 搜索框 */}
      <div style={{ display: "flex", gap: "10px", marginBottom: "40px" }}>
        <input
          type="text"
          value={keyword}
          onChange={(e) => {
            setKeyword(e.target.value);
            setAiResults([]); // 输入新词时清空之前的 AI 结果
            setHasTriggeredAi(false);
          }}
          placeholder="输入要查的词..."
          style={{ flex: 1, padding: "16px 24px", borderRadius: "30px", border: "1px solid #e5e7eb", outline: "none" }}
        />
      </div>

      {/* 结果展示与 AI 兜底 */}
      <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
        {displayData.map((item, idx) => (
          <div key={idx} style={{ backgroundColor: "#fff", borderRadius: "16px", padding: "32px", border: "1px solid #eaeaea", boxShadow: "0 4px 10px rgba(0,0,0,0.05)" }}>
            <h2 style={{ fontSize: "22px", fontWeight: "bold", marginBottom: "8px" }}>{item.root}</h2>
            <p style={{ color: "#555", marginBottom: "20px" }}>{item.origin} · {item.meaning}</p>
            <p style={{ color: "#333", lineHeight: "1.7" }}>{item.description}</p>
          </div>
        ))}

        {/* 🌟 当本地搜不到时，呼叫 AI */}
        {localResults.length === 0 && keyword.trim() !== "" && !isAiLoading && !hasTriggeredAi && (
          <div style={{ textAlign: "center", padding: "40px 0" }}>
            <p style={{ color: "#666", marginBottom: "16px" }}>本地词库未收录“{keyword}”</p>
            <button onClick={handleAiSearch} style={{ padding: "12px 24px", borderRadius: "20px", backgroundColor: "#111", color: "#fff", cursor: "pointer", border: "none" }}>
              ✨ 让 Gemini Pro 帮我生成
            </button>
          </div>
        )}

        {isAiLoading && <p style={{ textAlign: "center", padding: "20px", color: "#666" }}>Gemini Pro 正在高速撰写卡片...</p>}
      </div>
    </div>
  );
}