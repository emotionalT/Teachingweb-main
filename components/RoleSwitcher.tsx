"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

type Role = {
  role: string;
  isPrimary: boolean;
};

// 角色显示名称和图标
const roleConfig: Record<string, { label: string; icon: string; color: string }> = {
  student: { label: "学生", icon: "S", color: "#1e40af" },
  parent: { label: "家长", icon: "P", color: "#7c3aed" },
  task_teacher: { label: "任务教师", icon: "T", color: "#0f766e" },
  in_class_teacher: { label: "随堂教师", icon: "C", color: "#c2410c" },
  admin: { label: "管理员", icon: "A", color: "#dc2626" },
};

type Props = {
  currentRole: string;
  variant?: "light" | "dark";
};

export default function RoleSwitcher({ currentRole, variant = "light" }: Props) {
  const router = useRouter();
  const [roles, setRoles] = useState<Role[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // 获取用户所有角色
  useEffect(() => {
    fetch("/api/user/roles")
      .then((res) => res.json())
      .then((data) => {
        if (data.roles) {
          setRoles(data.roles);
        }
      })
      .catch(console.error);
  }, []);

  // 点击外部关闭下拉菜单
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // 如果只有一个角色，不显示切换按钮
  if (roles.length <= 1) {
    return null;
  }

  const handleSwitch = async (role: string) => {
    if (role === currentRole || loading) return;

    setLoading(true);
    try {
      const res = await fetch("/api/user/switch-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });

      const data = await res.json();
      if (data.success && data.redirectPath) {
        router.push(data.redirectPath);
        router.refresh();
      } else {
        alert(data.error || "切换失败");
      }
    } catch (error) {
      console.error("切换角色失败:", error);
      alert("切换失败，请稍后再试");
    } finally {
      setLoading(false);
      setIsOpen(false);
    }
  };

  const currentConfig = roleConfig[currentRole] || { label: currentRole, icon: "?", color: "#666" };
  const isDark = variant === "dark";

  return (
    <div ref={dropdownRef} style={{ position: "relative" }}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        disabled={loading}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          padding: "8px 14px",
          borderRadius: 999,
          border: isDark ? "1px solid rgba(255,255,255,0.2)" : "1px solid #e2e8f0",
          background: isDark ? "rgba(255,255,255,0.1)" : "#f8fafc",
          color: isDark ? "#ffffff" : "#334155",
          fontSize: 13,
          fontWeight: 700,
          cursor: loading ? "wait" : "pointer",
          transition: "all 0.15s ease",
        }}
      >
        <span
          style={{
            width: 20,
            height: 20,
            borderRadius: "50%",
            background: currentConfig.color,
            color: "#fff",
            display: "grid",
            placeItems: "center",
            fontSize: 11,
            fontWeight: 900,
          }}
        >
          {currentConfig.icon}
        </span>
        <span>{currentConfig.label}</span>
        <svg
          width="12"
          height="12"
          viewBox="0 0 12 12"
          fill="none"
          style={{
            transform: isOpen ? "rotate(0deg)" : "rotate(180deg)",
            transition: "transform 0.15s ease",
          }}
        >
          <path
            d="M2.5 7.5L6 4L9.5 7.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {isOpen && (
        <div
          style={{
            position: "absolute",
            bottom: "calc(100% + 8px)",
            left: 0,
            minWidth: 160,
            background: isDark ? "#2D3250" : "#ffffff",
            borderRadius: 12,
            boxShadow: isDark
              ? "0 -10px 40px rgba(0,0,0,0.4)"
              : "0 -10px 40px rgba(0,0,0,0.15)",
            border: isDark ? "1px solid #7077A1" : "1px solid #e2e8f0",
            padding: 6,
            zIndex: 1000,
          }}
        >
          <div
            style={{
              padding: "8px 12px",
              fontSize: 11,
              fontWeight: 700,
              color: isDark ? "#7077A1" : "#94a3b8",
              textTransform: "uppercase",
              letterSpacing: "0.5px",
            }}
          >
            切换角色
          </div>
          {roles.map((r) => {
            const config = roleConfig[r.role] || { label: r.role, icon: "?", color: "#666" };
            const isActive = r.role === currentRole;

            return (
              <button
                key={r.role}
                onClick={() => handleSwitch(r.role)}
                disabled={isActive || loading}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  width: "100%",
                  padding: "10px 12px",
                  border: "none",
                  borderRadius: 8,
                  background: isActive
                    ? isDark ? "rgba(112, 119, 161, 0.2)" : "#f1f5f9"
                    : "transparent",
                  color: isDark ? "#E5E7EB" : "#334155",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: isActive ? "default" : "pointer",
                  textAlign: "left",
                  transition: "background 0.15s ease",
                }}
                onMouseEnter={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.background = isDark
                      ? "rgba(112, 119, 161, 0.15)"
                      : "#f8fafc";
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.background = "transparent";
                  }
                }}
              >
                <span
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: "50%",
                    background: config.color,
                    color: "#fff",
                    display: "grid",
                    placeItems: "center",
                    fontSize: 12,
                    fontWeight: 900,
                  }}
                >
                  {config.icon}
                </span>
                <span style={{ flex: 1 }}>{config.label}</span>
                {isActive && (
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                    <path
                      d="M3.5 8.5L6.5 11.5L12.5 5.5"
                      stroke={config.color}
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
