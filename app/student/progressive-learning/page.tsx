"use client";

import { useState } from "react";

const GRADES = ["初一", "初二", "初三", "高一", "高二", "高三"];
const SUBJECTS = ["语文", "数学", "英语", "物理", "化学", "生物", "历史", "地理", "政治"];

export default function ProgressiveLearningPage() {
  const [selectedGrade, setSelectedGrade] = useState<string | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [courseData, setCourseData] = useState<any>(null);
  const [currentStep, setCurrentStep] = useState(0);

  const handleStart = async () => {
    if (!selectedGrade || !selectedSubject) return;
    setIsGenerating(true);
    setCourseData(null);
    setCurrentStep(0);

    try {
      const res = await fetch("/api/progressive-learning", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ grade: selectedGrade, subject: selectedSubject }),
      });
      const result = await res.json();
      if (res.ok) {
        setCourseData(result.data); // 🌟 对接后端的结构化数据
      } else {
        alert("生成失败：" + (result.error || "请检查后端报错"));
      }
    } catch (error) {
      alert("网络连接失败！");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div style={{ padding: "40px 24px", maxWidth: "800px", margin: "0 auto", fontFamily: "sans-serif" }}>
      {!courseData ? (
        <div style={{ textAlign: "center", animation: "fadeIn 0.5s" }}>
          <h1 style={{ fontSize: "28px", fontWeight: "bold", marginBottom: "32px" }}>📖 渐进学习中心</h1>
          <div style={{ backgroundColor: "#fff", borderRadius: "16px", padding: "32px", border: "1px solid #eee", boxShadow: "0 4px 10px rgba(0,0,0,0.05)" }}>
            <div style={{ marginBottom: "24px", textAlign: "left" }}>
              <p style={{ fontWeight: "600", marginBottom: "12px" }}>第一步：选择年级</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                {GRADES.map(g => (
                  <button key={g} onClick={() => setSelectedGrade(g)} style={{ padding: "10px 18px", borderRadius: "8px", border: "1px solid #ddd", cursor: "pointer", backgroundColor: selectedGrade === g ? "#111" : "#fff", color: selectedGrade === g ? "#fff" : "#111" }}>{g}</button>
                ))}
              </div>
            </div>
            <div style={{ marginBottom: "32px", textAlign: "left" }}>
              <p style={{ fontWeight: "600", marginBottom: "12px" }}>第二步：选择学科</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                {SUBJECTS.map(s => (
                  <button key={s} onClick={() => setSelectedSubject(s)} style={{ padding: "10px 18px", borderRadius: "8px", border: "1px solid #ddd", cursor: "pointer", backgroundColor: selectedSubject === s ? "#3b82f6" : "#fff", color: selectedSubject === s ? "#fff" : "#111" }}>{s}</button>
                ))}
              </div>
            </div>
            <button onClick={handleStart} disabled={isGenerating || !selectedGrade || !selectedSubject} style={{ width: "100%", padding: "16px", borderRadius: "12px", backgroundColor: isGenerating ? "#f3f4f6" : "#fbbf24", color: "#111", border: "none", fontWeight: "bold", fontSize: "16px", cursor: isGenerating ? "not-allowed" : "pointer" }}>
              {isGenerating ? "⏳ Gemini Pro 正在深度思考..." : "🚀 开启学习之旅"}
            </button>
          </div>
        </div>
      ) : (
        <div style={{ animation: "slideUp 0.5s" }}>
          {/* 进度条展示 */}
          <div style={{ marginBottom: "32px" }}>
             <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
                <span style={{ fontWeight: "bold" }}>{courseData.title}</span>
                <span>进度：{currentStep + 1} / {courseData.modules.length}</span>
             </div>
             <div style={{ height: "8px", backgroundColor: "#e5e7eb", borderRadius: "4px", overflow: "hidden" }}>
                <div style={{ height: "100%", backgroundColor: "#fbbf24", transition: "width 0.4s", width: `${((currentStep + 1) / courseData.modules.length) * 100}%` }}></div>
             </div>
          </div>

          <div style={{ backgroundColor: "#fff", borderRadius: "16px", padding: "32px", border: "1px solid #eee", boxShadow: "0 10px 25px rgba(0,0,0,0.1)" }}>
            <h2 style={{ fontSize: "22px", fontWeight: "bold", marginBottom: "20px" }}>{courseData.modules[currentStep].name}</h2>
            <div style={{ backgroundColor: "#f9fafb", padding: "20px", borderRadius: "12px", marginBottom: "24px", borderLeft: "4px solid #fbbf24" }}>
              <p style={{ fontWeight: "bold", marginBottom: "8px" }}>💡 核心概念</p>
              <p style={{ lineHeight: "1.6" }}>{courseData.modules[currentStep].concept}</p>
            </div>
            <p style={{ marginBottom: "32px" }}><strong>🏠 生活实例：</strong> {courseData.modules[currentStep].example}</p>

            {/* 随堂挑战 */}
            <div style={{ borderTop: "1px solid #eee", paddingTop: "24px" }}>
              <p style={{ fontWeight: "bold", marginBottom: "16px" }}>📝 随堂挑战：{courseData.modules[currentStep].quiz.question}</p>
              <div style={{ display: "grid", gap: "10px" }}>
                {courseData.modules[currentStep].quiz.options.map((opt: string) => (
                  <button key={opt} onClick={() => alert(opt === courseData.modules[currentStep].quiz.answer ? "🎉 回答正确！" : "❌ 再想想看？")} style={{ padding: "12px", borderRadius: "8px", border: "1px solid #eee", textAlign: "left", cursor: "pointer", backgroundColor: "#fff" }}>{opt}</button>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", marginTop: "24px" }}>
            <button disabled={currentStep === 0} onClick={() => setCurrentStep(currentStep - 1)} style={{ padding: "10px 20px", borderRadius: "8px", border: "1px solid #ddd" }}>⬅️ 上一个</button>
            <button onClick={() => currentStep < courseData.modules.length - 1 ? setCurrentStep(currentStep + 1) : setCourseData(null)} style={{ padding: "10px 24px", borderRadius: "8px", backgroundColor: "#111", color: "#fff", border: "none" }}>{currentStep < courseData.modules.length - 1 ? "理解了，下一个 ➡️" : "完成本次学习 ✅"}</button>
          </div>
        </div>
      )}
    </div>
  );
}