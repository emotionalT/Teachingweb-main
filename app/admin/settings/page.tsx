"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";

// 管理员配色
const COLORS = {
  bgDark: "#2D3250",
  bgMedium: "#424769",
  border: "#7077A1",
  accent: "#F6B17A",
  textWhite: "#FFFFFF",
  textLight: "#E5E7EB",
  textMuted: "#9CA3AF",
  success: "#4ADE80",
  warning: "#FBBF24",
  danger: "#F87171",
};

type SettingItem = {
  id: string;
  label: string;
  description: string;
  type: "toggle" | "input" | "select";
  value: boolean | string;
  options?: { value: string; label: string }[];
};

// 默认设置配置
const defaultSettings: Record<string, SettingItem[]> = {
  general: [
    {
      id: "siteName",
      label: "系统名称",
      description: "显示在页面标题和邮件中的名称",
      type: "input",
      value: "教学管理系统",
    },
    {
      id: "allowRegistration",
      label: "开放注册",
      description: "允许新用户通过注册页面创建账号",
      type: "toggle",
      value: false,
    },
    {
      id: "requireEmailVerification",
      label: "邮箱验证",
      description: "新用户注册后需要验证邮箱才能登录",
      type: "toggle",
      value: true,
    },
    {
      id: "defaultRole",
      label: "默认角色",
      description: "新注册用户的默认角色",
      type: "select",
      value: "student",
      options: [
        { value: "student", label: "学生" },
        { value: "parent", label: "家长" },
      ],
    },
  ],
  security: [
    {
      id: "sessionTimeout",
      label: "会话超时（分钟）",
      description: "用户无操作后自动登出的时间",
      type: "input",
      value: "60",
    },
    {
      id: "maxLoginAttempts",
      label: "最大登录尝试次数",
      description: "连续登录失败后锁定账号",
      type: "input",
      value: "5",
    },
    {
      id: "enableTwoFactor",
      label: "两步验证",
      description: "管理员账号强制启用两步验证",
      type: "toggle",
      value: false,
    },
    {
      id: "auditLogRetention",
      label: "审计日志保留天数",
      description: "超过此天数的日志将被自动清理",
      type: "input",
      value: "90",
    },
  ],
  email: [
    {
      id: "emailProvider",
      label: "邮件服务商",
      description: "用于发送系统邮件的服务",
      type: "select",
      value: "mock",
      options: [
        { value: "resend", label: "Resend" },
        { value: "smtp", label: "SMTP" },
        { value: "mock", label: "模拟（开发用）" },
      ],
    },
    {
      id: "senderEmail",
      label: "发件人地址",
      description: "系统邮件的发件人地址",
      type: "input",
      value: "noreply@example.com",
    },
    {
      id: "senderName",
      label: "发件人名称",
      description: "显示在邮件中的发件人名称",
      type: "input",
      value: "教学管理系统",
    },
  ],
};

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState("general");
  const [settings, setSettings] = useState<Record<string, SettingItem[]>>(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testEmail, setTestEmail] = useState("");
  const [sendingTest, setSendingTest] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // TOTP 设置状态
  const [totpEnabled, setTotpEnabled] = useState(false);
  const [totpSetupData, setTotpSetupData] = useState<{
    qrCode: string;
    secret: string;
  } | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [totpLoading, setTotpLoading] = useState(false);

  const tabs = [
    { id: "general", label: "通用设置" },
    { id: "security", label: "安全设置" },
    { id: "email", label: "邮件设置" },
  ];

  // 加载 TOTP 状态
  const loadTotpStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/settings/2fa/setup");
      if (res.ok) {
        const data = await res.json();
        setTotpEnabled(data.enabled === true);
      }
    } catch (error) {
      console.error("加载 TOTP 状态失败:", error);
    }
  }, []);

  // 加载设置
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const res = await fetch("/api/admin/settings");
        if (res.ok) {
          const data = await res.json();
          if (data.settings) {
            // 合并数据库设置到默认设置
            const merged = JSON.parse(JSON.stringify(defaultSettings));
            for (const category of Object.keys(merged)) {
              merged[category] = merged[category].map((item: SettingItem) => {
                const dbKey = `${category}.${item.id}`;
                const categorySettings = data.settings[category];
                if (categorySettings && categorySettings[dbKey] !== undefined) {
                  const dbValue = categorySettings[dbKey];
                  // 根据类型转换值
                  if (item.type === "toggle") {
                    return { ...item, value: dbValue === "true" || dbValue === true };
                  }
                  return { ...item, value: dbValue };
                }
                return item;
              });
            }
            setSettings(merged);
          }
        }
      } catch (error) {
        console.error("加载设置失败:", error);
      } finally {
        setLoading(false);
      }
    };

    loadSettings();
    loadTotpStatus();
  }, [loadTotpStatus]);

  // 开始设置 TOTP
  const handleStartTotpSetup = async () => {
    setTotpLoading(true);
    setMessage(null);

    try {
      const res = await fetch("/api/admin/settings/2fa/setup");
      const data = await res.json();

      if (res.ok && !data.enabled) {
        setTotpSetupData({
          qrCode: data.qrCode,
          secret: data.secret,
        });
      } else if (data.enabled) {
        setTotpEnabled(true);
      } else {
        setMessage({ type: "error", text: data.error || "获取二维码失败" });
      }
    } catch {
      setMessage({ type: "error", text: "获取二维码失败" });
    } finally {
      setTotpLoading(false);
    }
  };

  // 验证并启用 TOTP
  const handleEnableTotp = async () => {
    if (totpCode.length !== 6) {
      setMessage({ type: "error", text: "请输入6位验证码" });
      return;
    }

    setTotpLoading(true);
    setMessage(null);

    try {
      const res = await fetch("/api/admin/settings/2fa/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: totpCode }),
      });

      const data = await res.json();

      if (res.ok) {
        setTotpEnabled(true);
        setTotpSetupData(null);
        setTotpCode("");
        setMessage({ type: "success", text: "两步验证已启用" });
      } else {
        setMessage({ type: "error", text: data.error || "验证失败" });
      }
    } catch {
      setMessage({ type: "error", text: "验证失败" });
    } finally {
      setTotpLoading(false);
    }
  };

  // 禁用 TOTP
  const handleDisableTotp = async () => {
    if (!confirm("确定要禁用两步验证吗？这会降低您账号的安全性。")) {
      return;
    }

    setTotpLoading(true);
    setMessage(null);

    try {
      const res = await fetch("/api/admin/settings/2fa/setup", {
        method: "DELETE",
      });

      const data = await res.json();

      if (res.ok) {
        setTotpEnabled(false);
        setMessage({ type: "success", text: "两步验证已禁用" });
      } else {
        setMessage({ type: "error", text: data.error || "禁用失败" });
      }
    } catch {
      setMessage({ type: "error", text: "禁用失败" });
    } finally {
      setTotpLoading(false);
    }
  };

  // 取消 TOTP 设置
  const handleCancelTotpSetup = () => {
    setTotpSetupData(null);
    setTotpCode("");
  };

  const handleToggle = async (category: string, settingId: string) => {
    // 获取当前值并切换
    const currentItem = settings[category].find(s => s.id === settingId);
    if (!currentItem) return;

    const newValue = !currentItem.value;

    // 更新本地状态
    setSettings((prev) => ({
      ...prev,
      [category]: prev[category].map((s) =>
        s.id === settingId ? { ...s, value: newValue } : s
      ),
    }));

    // 立即保存到服务器
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: {
            [category]: { [settingId]: newValue }
          }
        }),
      });

      if (!res.ok) {
        // 如果保存失败，回滚状态
        setSettings((prev) => ({
          ...prev,
          [category]: prev[category].map((s) =>
            s.id === settingId ? { ...s, value: !newValue } : s
          ),
        }));
        setMessage({ type: "error", text: "保存失败" });
      }
    } catch {
      // 如果保存失败，回滚状态
      setSettings((prev) => ({
        ...prev,
        [category]: prev[category].map((s) =>
          s.id === settingId ? { ...s, value: !newValue } : s
        ),
      }));
      setMessage({ type: "error", text: "保存失败" });
    }
  };

  const handleInputChange = (category: string, settingId: string, value: string) => {
    setSettings((prev) => ({
      ...prev,
      [category]: prev[category].map((s) =>
        s.id === settingId ? { ...s, value } : s
      ),
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);

    try {
      // 转换为 API 格式
      const apiSettings: Record<string, Record<string, string | boolean>> = {};
      for (const [category, items] of Object.entries(settings)) {
        apiSettings[category] = {};
        for (const item of items) {
          apiSettings[category][item.id] = item.value;
        }
      }

      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: apiSettings }),
      });

      if (res.ok) {
        setMessage({ type: "success", text: "设置保存成功" });
      } else {
        const data = await res.json();
        setMessage({ type: "error", text: data.error || "保存失败" });
      }
    } catch {
      setMessage({ type: "error", text: "保存失败，请稍后重试" });
    } finally {
      setSaving(false);
    }
  };

  const handleSendTestEmail = async () => {
    if (!testEmail) {
      setMessage({ type: "error", text: "请输入测试邮箱地址" });
      return;
    }

    setSendingTest(true);
    setMessage(null);

    try {
      const res = await fetch("/api/admin/settings/test-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: testEmail }),
      });

      const data = await res.json();

      if (res.ok) {
        setMessage({ type: "success", text: data.message || "测试邮件已发送" });
      } else {
        setMessage({ type: "error", text: data.error || "发送失败" });
      }
    } catch {
      setMessage({ type: "error", text: "发送失败，请稍后重试" });
    } finally {
      setSendingTest(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: 60, color: COLORS.textMuted }}>
        加载中...
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
        <h1 style={{ fontSize: 28, fontWeight: 800, color: COLORS.textWhite }}>
          系统设置
        </h1>
        <button
          className="btn-primary"
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? "保存中..." : "保存设置"}
        </button>
      </div>

      {/* 消息提示 */}
      {message && (
        <div
          style={{
            padding: "12px 16px",
            borderRadius: 8,
            marginBottom: 24,
            background: message.type === "success"
              ? "rgba(74, 222, 128, 0.15)"
              : "rgba(248, 113, 113, 0.15)",
            border: `1px solid ${message.type === "success" ? COLORS.success : COLORS.danger}`,
            color: message.type === "success" ? COLORS.success : COLORS.danger,
          }}
        >
          {message.text}
        </div>
      )}

      {/* 标签页 */}
      <div className="tabs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            className={`tab ${activeTab === tab.id ? "active" : ""}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 设置内容 */}
      <div className="admin-card">
        {settings[activeTab]?.map((setting) => (
          <div key={setting.id} className="setting-item">
            <div style={{ flex: 1 }}>
              <div className="setting-label">{setting.label}</div>
              <div className="setting-description">{setting.description}</div>
            </div>

            {setting.type === "toggle" && (
              <div
                className={`toggle ${setting.value ? "active" : ""}`}
                onClick={() => handleToggle(activeTab, setting.id)}
              />
            )}

            {setting.type === "input" && (
              <input
                type="text"
                className="admin-input"
                style={{ width: 200 }}
                value={setting.value as string}
                onChange={(e) => handleInputChange(activeTab, setting.id, e.target.value)}
              />
            )}

            {setting.type === "select" && (
              <select
                className="admin-select"
                style={{ width: 200 }}
                value={setting.value as string}
                onChange={(e) => handleInputChange(activeTab, setting.id, e.target.value)}
              >
                {setting.options?.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            )}
          </div>
        ))}
      </div>

      {/* 危险区域 */}
      {activeTab === "general" && (
        <div className="admin-card" style={{ marginTop: 24, borderColor: COLORS.danger }}>
          <div className="admin-card-header" style={{ borderBottomColor: COLORS.danger }}>
            <div className="admin-card-title" style={{ color: COLORS.danger }}>
              危险操作
            </div>
          </div>
          <div className="setting-item">
            <div style={{ flex: 1 }}>
              <div className="setting-label">清空所有数据</div>
              <div className="setting-description">
                删除系统中的所有用户、任务和提交记录。此操作不可恢复！
              </div>
            </div>
            <button className="btn-danger" disabled>
              清空数据
            </button>
          </div>
          <div className="setting-item">
            <div style={{ flex: 1 }}>
              <div className="setting-label">重置系统</div>
              <div className="setting-description">
                将系统恢复到初始状态，保留管理员账号但删除所有其他数据。
              </div>
            </div>
            <button className="btn-danger" disabled>
              重置系统
            </button>
          </div>
          <p style={{ fontSize: 13, color: COLORS.textMuted, marginTop: 16 }}>
            危险操作已禁用。如需执行这些操作，请联系开发团队。
          </p>
        </div>
      )}

      {/* 邮件测试 */}
      {activeTab === "email" && (
        <div className="admin-card" style={{ marginTop: 24 }}>
          <div className="admin-card-header">
            <div className="admin-card-title">邮件测试</div>
          </div>
          <div style={{ display: "flex", gap: 16, alignItems: "flex-end" }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: COLORS.textMuted, marginBottom: 8 }}>
                测试邮箱地址
              </label>
              <input
                type="email"
                className="admin-input"
                placeholder="输入邮箱地址..."
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
              />
            </div>
            <button
              className="btn-primary"
              onClick={handleSendTestEmail}
              disabled={sendingTest || !testEmail}
            >
              {sendingTest ? "发送中..." : "发送测试邮件"}
            </button>
          </div>
          <p style={{ fontSize: 13, color: COLORS.textMuted, marginTop: 16 }}>
            提示：如果使用「模拟」模式，邮件不会实际发送，仅记录日志。使用 Resend 需要在环境变量中配置 RESEND_API_KEY。
          </p>
        </div>
      )}

      {/* 两步验证设置 */}
      {activeTab === "security" && (
        <div className="admin-card" style={{ marginTop: 24 }}>
          <div className="admin-card-header">
            <div className="admin-card-title">我的两步验证 (TOTP)</div>
          </div>

          {totpEnabled ? (
            <div>
              <div style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "16px 0",
              }}>
                <div style={{
                  width: 40,
                  height: 40,
                  borderRadius: "50%",
                  background: "rgba(74, 222, 128, 0.2)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: COLORS.success,
                  fontSize: 20,
                }}>
                  &#10003;
                </div>
                <div>
                  <div style={{ fontWeight: 600, color: COLORS.textWhite }}>
                    两步验证已启用
                  </div>
                  <div style={{ fontSize: 13, color: COLORS.textMuted }}>
                    您的账号使用身份验证器应用进行额外验证
                  </div>
                </div>
              </div>
              <button
                className="btn-danger"
                onClick={handleDisableTotp}
                disabled={totpLoading}
                style={{ marginTop: 8 }}
              >
                {totpLoading ? "处理中..." : "禁用两步验证"}
              </button>
            </div>
          ) : totpSetupData ? (
            <div>
              <p style={{ fontSize: 14, color: COLORS.textLight, marginBottom: 16 }}>
                请使用身份验证器应用（如 Google Authenticator、Microsoft Authenticator）扫描下方二维码，然后输入显示的验证码完成设置。
              </p>
              <div style={{
                display: "flex",
                gap: 32,
                alignItems: "flex-start",
                flexWrap: "wrap",
              }}>
                <div style={{
                  background: "white",
                  padding: 16,
                  borderRadius: 8,
                }}>
                  <Image
                    src={totpSetupData.qrCode}
                    alt="TOTP QR Code"
                    width={200}
                    height={200}
                    style={{ display: "block" }}
                  />
                </div>
                <div style={{ flex: 1, minWidth: 280 }}>
                  <div style={{ marginBottom: 16 }}>
                    <label style={{
                      display: "block",
                      fontSize: 13,
                      fontWeight: 600,
                      color: COLORS.textMuted,
                      marginBottom: 8,
                    }}>
                      无法扫描？手动输入密钥：
                    </label>
                    <code style={{
                      display: "block",
                      padding: "12px 16px",
                      background: COLORS.bgDark,
                      borderRadius: 8,
                      fontSize: 14,
                      color: COLORS.accent,
                      wordBreak: "break-all",
                      fontFamily: "monospace",
                    }}>
                      {totpSetupData.secret}
                    </code>
                  </div>
                  <div style={{ marginBottom: 16 }}>
                    <label style={{
                      display: "block",
                      fontSize: 13,
                      fontWeight: 600,
                      color: COLORS.textMuted,
                      marginBottom: 8,
                    }}>
                      输入验证码确认
                    </label>
                    <input
                      type="text"
                      className="admin-input"
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="输入6位验证码"
                      maxLength={6}
                      style={{
                        fontSize: 24,
                        letterSpacing: "0.3em",
                        textAlign: "center",
                        width: 200,
                      }}
                    />
                  </div>
                  <div style={{ display: "flex", gap: 12 }}>
                    <button
                      className="btn-primary"
                      onClick={handleEnableTotp}
                      disabled={totpLoading || totpCode.length !== 6}
                    >
                      {totpLoading ? "验证中..." : "启用两步验证"}
                    </button>
                    <button
                      className="btn-secondary"
                      onClick={handleCancelTotpSetup}
                      disabled={totpLoading}
                    >
                      取消
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div>
              <p style={{ fontSize: 14, color: COLORS.textLight, marginBottom: 16 }}>
                启用两步验证后，登录时除了密码还需要输入身份验证器应用中的验证码，大幅提高账号安全性。
              </p>
              <button
                className="btn-primary"
                onClick={handleStartTotpSetup}
                disabled={totpLoading}
              >
                {totpLoading ? "加载中..." : "设置两步验证"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* 安全设置说明 */}
      {activeTab === "security" && (
        <div className="admin-card" style={{ marginTop: 24, background: COLORS.bgDark }}>
          <p style={{ fontSize: 13, color: COLORS.textMuted, margin: 0 }}>
            <strong style={{ color: COLORS.textLight }}>安全设置说明：</strong><br />
            - 会话超时：用户登录后，超过设定时间无操作将自动登出<br />
            - 最大登录尝试次数：连续登录失败超过此次数后，账号将被锁定15分钟<br />
            - 两步验证：开启后，所有管理员登录时需要进行额外验证（已设置TOTP的用户使用验证器，未设置的用户使用邮箱验证码）<br />
            - 审计日志保留天数：超过此天数的日志将被自动清理
          </p>
        </div>
      )}
    </div>
  );
}
