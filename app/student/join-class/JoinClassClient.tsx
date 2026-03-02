"use client";

import { useState, useEffect } from "react";
import { ROLE_COLORS, COMMON_COLORS } from "@/lib/colors";

const THEME = ROLE_COLORS.STUDENT;

type ClassInfo = {
  id: string;
  name: string;
  code: string;
  teacherEmail: string;
};

export default function JoinClassClient() {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [hasClass, setHasClass] = useState(false);
  const [currentClass, setCurrentClass] = useState<ClassInfo | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // 检查是否已加入班级
  useEffect(() => {
    async function checkClass() {
      try {
        const res = await fetch("/api/student/join-class", { cache: "no-store" });
        const data = await res.json();

        if (data.ok && data.hasClass) {
          setHasClass(true);
          setCurrentClass(data.class);
        }
      } catch (e) {
        console.error("检查班级失败", e);
      } finally {
        setChecking(false);
      }
    }

    checkClass();
  }, []);

  const handleJoin = async () => {
    if (!code.trim()) {
      setMessage({ type: "error", text: "请输入班级代码" });
      return;
    }

    setLoading(true);
    setMessage(null);

    try {
      const res = await fetch("/api/student/join-class", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim() }),
      });

      const data = await res.json();

      if (data.ok) {
        setMessage({ type: "success", text: `成功加入班级：${data.class.name}` });
        setHasClass(true);
        setCurrentClass(data.class);
        setCode("");
      } else {
        setMessage({ type: "error", text: data.error || "加入失败" });
      }
    } catch (e: any) {
      setMessage({ type: "error", text: e.message || "网络错误" });
    } finally {
      setLoading(false);
    }
  };

  if (checking) {
    return (
      <div style={{ textAlign: "center", padding: 60, color: COMMON_COLORS.textMuted }}>
        加载中...
      </div>
    );
  }

  return (
    <div>
      {/* 页面标题 */}
      <div className="pageHeader">
        <div>
          <div className="pageTitleRow">
            <div style={{ fontSize: 22 }}>🎓</div>
            <div className="pageTitle">加入班级</div>
          </div>
          <div className="pageSubtitle">
            输入班级代码，加入您的课程班级
          </div>
        </div>
      </div>

      {/* 当前班级信息 */}
      {hasClass && currentClass && (
        <div style={{
          background: THEME.primarySoft15,
          border: `2px solid ${THEME.primarySoft30}`,
          borderRadius: 14,
          padding: 20,
          marginBottom: 24,
        }}>
          <div style={{ fontSize: 14, fontWeight: 900, color: THEME.primary, marginBottom: 12 }}>
            你已加入班级
          </div>
          <div style={{ fontSize: 16, fontWeight: 900, color: COMMON_COLORS.textStrong, marginBottom: 6 }}>
            {currentClass.name}
          </div>
          <div style={{ fontSize: 13, fontWeight: 700, color: COMMON_COLORS.textMuted }}>
            教师：{currentClass.teacherEmail}
          </div>
          <div style={{ fontSize: 13, fontWeight: 700, color: COMMON_COLORS.textMuted, marginTop: 4 }}>
            班级代码：{currentClass.code}
          </div>

          <button
            onClick={() => window.location.href = "/student"}
            style={{
              marginTop: 16,
              width: "100%",
              height: 44,
              borderRadius: 10,
              border: "none",
              background: THEME.primary,
              color: "white",
              fontSize: 14,
              fontWeight: 900,
              cursor: "pointer",
              transition: "all 0.2s",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.opacity = "0.9";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.opacity = "1";
            }}
          >
            进入仪表盘 →
          </button>
        </div>
      )}

      {/* 消息提示 */}
      {message && (
        <div style={{
          padding: "12px 16px",
          borderRadius: 12,
          marginBottom: 20,
          background: message.type === "error" ? COMMON_COLORS.error.bg : COMMON_COLORS.success.bg,
          border: `1px solid ${message.type === "error" ? COMMON_COLORS.error.border : COMMON_COLORS.success.border}`,
          color: message.type === "error" ? COMMON_COLORS.error.text : COMMON_COLORS.success.text,
          fontSize: 13,
          fontWeight: 800,
        }}>
          {message.text}
        </div>
      )}

      {/* 加入表单 */}
      {!hasClass && (
        <div style={{
          background: "#ffffff",
          border: `1px solid ${COMMON_COLORS.border}`,
          borderRadius: 14,
          padding: 24,
          boxShadow: COMMON_COLORS.shadowCard,
        }}>
          <div style={{ marginBottom: 20 }}>
            <label style={{
              display: "block",
              fontSize: 14,
              fontWeight: 900,
              color: COMMON_COLORS.text,
              marginBottom: 8,
            }}>
              班级代码
            </label>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="例如：ABC123"
              disabled={loading}
              style={{
                width: "100%",
                height: 48,
                borderRadius: 10,
                border: `1px solid ${COMMON_COLORS.inputBorder}`,
                padding: "0 16px",
                fontSize: 16,
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "2px",
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleJoin();
              }}
            />
          </div>

          <button
            onClick={handleJoin}
            disabled={loading || !code.trim()}
            style={{
              width: "100%",
              height: 48,
              borderRadius: 10,
              border: "none",
              background: code.trim() ? THEME.primary : COMMON_COLORS.border,
              color: "white",
              fontSize: 15,
              fontWeight: 900,
              cursor: code.trim() ? "pointer" : "not-allowed",
              transition: "all 0.2s",
            }}
          >
            {loading ? "加入中..." : "加入班级"}
          </button>
        </div>
      )}

      {/* 说明 */}
      <div style={{
        marginTop: 24,
        padding: 16,
        background: "rgba(15, 23, 42, 0.03)",
        borderRadius: 10,
        fontSize: 12,
        fontWeight: 700,
        color: COMMON_COLORS.textMuted,
      }}>
        提示：一个学生只能加入一个班级。班级代码由教师提供，通常为6位字母和数字组合。
      </div>
    </div>
  );
}