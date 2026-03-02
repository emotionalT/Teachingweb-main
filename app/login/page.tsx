"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import "./login.css";

interface LoginStats {
  todayTasks: number;
  submissionRate: number;
  todayAIInteractions: number;
}

const roleEmojis: Record<string, string> = {
  admin: "\uD83D\uDC54",
  task_teacher: "\uD83D\uDCDA",
  in_class_teacher: "\uD83C\uDF93",
  student: "\uD83D\uDCD6",
  parent: "\uD83D\uDC68\u200D\uD83D\uDC69\u200D\uD83D\uDC67",
};

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "";
  const expired = searchParams.get("expired") === "1";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(expired ? "登录已过期，请重新登录" : null);
  const [remainingAttempts, setRemainingAttempts] = useState<number | null>(null);
  const [unlockTime, setUnlockTime] = useState<string | null>(null);

  // 浮动卡片真实数据
  const [stats, setStats] = useState<LoginStats | null>(null);

  useEffect(() => {
    fetch("/api/public/login-stats")
      .then((r) => r.json())
      .then((d) => { if (d.ok) setStats(d); })
      .catch(() => {});
  }, []);

  // 多角色选择状态
  const [showRoleSelection, setShowRoleSelection] = useState(false);
  const [roles, setRoles] = useState<Array<{
    role: string;
    label: string;
    isPrimary: boolean;
    homePath: string;
  }>>([]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setRemainingAttempts(null);
    setUnlockTime(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, rememberMe }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "登录失败");
        if (data.remainingAttempts !== undefined) {
          setRemainingAttempts(data.remainingAttempts);
        }
        if (data.unlockTime) {
          setUnlockTime(data.unlockTime);
        }
        return;
      }

      if (data.mustChangePassword) {
        window.location.href = "/change-password";
        return;
      }

      if (data.requiresRoleSelection) {
        setRoles(data.roles);
        setShowRoleSelection(true);
        return;
      }

      window.location.href = redirect || data.redirectPath || "/";
    } catch {
      setError("登录失败，请稍后再试");
    } finally {
      setLoading(false);
    }
  };

  const handleRoleSelect = async (role: string, homePath: string) => {
    setLoading(true);
    try {
      await fetch("/api/user/switch-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      window.location.href = redirect || homePath;
    } catch {
      window.location.href = redirect || homePath;
    }
  };

  const formatUnlockTime = (isoString: string) => {
    const date = new Date(isoString);
    const now = new Date();
    const diffMs = date.getTime() - now.getTime();
    const diffMins = Math.ceil(diffMs / 60000);
    if (diffMins <= 0) return "即将解锁";
    if (diffMins === 1) return "1 分钟后";
    return `${diffMins} 分钟后`;
  };

  // 角色选择界面
  if (showRoleSelection) {
    return (
      <div className="loginPage">
        <div className="accentBars">
          <span /><span /><span /><span /><span />
        </div>
        <div className="loginGrid" style={{ gridTemplateColumns: "1fr" }}>
          <div className="loginRight" style={{ minHeight: "100vh" }}>
            <div className="roleSelectionCard">
              <h2>选择身份</h2>
              <p>您拥有多个角色，请选择要使用的身份</p>
              {roles.map((r) => (
                <button
                  key={r.role}
                  onClick={() => handleRoleSelect(r.role, r.homePath)}
                  disabled={loading}
                  className="roleOption"
                >
                  <div className="roleOptionLeft">
                    <div className="roleEmoji">{roleEmojis[r.role] || "👤"}</div>
                    <div>
                      <div className="roleOptionName">{r.label}</div>
                      {r.isPrimary && <div className="roleOptionSub">默认身份</div>}
                    </div>
                  </div>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round">
                    <path d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="loginPage">
      {/* Top accent bars */}
      <div className="accentBars">
        <span /><span /><span /><span /><span />
      </div>

      {/* Giant background text */}
      <div className="bgText">LEARN</div>

      {/* Role-colored circle shapes */}
      <div className="roleShape rs1" />
      <div className="roleShape rs2" />
      <div className="roleShape rs3" />
      <div className="roleShape rs4" />
      <div className="roleShape rs5" />

      {/* Floating data cards */}
      <div className="floatCard fc1">
        <div className="colorBar" style={{ background: "var(--color-primary)" }} />
        <div>
          <div className="fcNum">{stats ? `${stats.todayTasks} 项` : "— 项"}</div>
          <div className="fcLabel">今日新任务已布置</div>
        </div>
      </div>

      <div className="floatCard fc2">
        <div className="colorBar" style={{ background: "var(--color-green)" }} />
        <div>
          <div className="fcNum">{stats ? `${stats.submissionRate}%` : "—%"}</div>
          <div className="fcLabel">本周作业提交率</div>
        </div>
      </div>

      <div className="floatCard fc3">
        <div className="colorBar" style={{ background: "var(--color-amber)" }} />
        <div>
          <div className="fcNum">{stats ? `${stats.todayAIInteractions} 次` : "— 次"}</div>
          <div className="fcLabel">今日 AI 答疑互动</div>
        </div>
      </div>

      <div className="loginGrid">
        {/* LEFT */}
        <div className="loginLeft">
          <div className="loginNav">
            <div className="brandWrap">
              <div className="brandMark">
                <svg viewBox="0 0 24 24"><path d="M12 3L1 9l4 2.18v6L12 21l7-3.82v-6l2-1.09V17h2V9L12 3z" /></svg>
              </div>
              <span className="brandName">赫马智学</span>
            </div>
            <div className="navLinks">
              <Link href="/about">关于平台</Link>
              <Link href="/features">功能介绍</Link>
              <Link href="/help">帮助中心</Link>
            </div>
          </div>

          <div className="loginHero">
            <div className="heroTag">
              <span className="liveDot" />
              赫马智学 · 教学管理平台
            </div>

            <h1 className="loginHeroTitle">
              让每一次学习
              <span className="line2">都<span className="highlight">有迹可循</span></span>
            </h1>

            <p className="heroDesc">
              「相信吧，快乐的日子将会来临。」
            </p>
          </div>

          <div className="loginLeftFooter">
            <div className="rolePills">
              <span className="rolePill"><span className="rdot" style={{ background: "#1E3A8A" }} />学生</span>
              <span className="rolePill"><span className="rdot" style={{ background: "#116530" }} />任务教师</span>
              <span className="rolePill"><span className="rdot" style={{ background: "#92400E" }} />随堂教师</span>
              <span className="rolePill"><span className="rdot" style={{ background: "#6B21A8" }} />家长</span>
              <span className="rolePill"><span className="rdot" style={{ background: "#2D3250" }} />管理员</span>
            </div>
            <a className="loginCopyright" href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">粤ICP备2026003473号-1</a>
          </div>
        </div>

        {/* RIGHT — LOGIN */}
        <div className="loginRight">
          <div className="loginCard">
            <div className="loginCardHeader">
              <div className="avatarRing">
                <div className="avatarInner">
                  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#0F172A" strokeWidth="2" strokeLinecap="round">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                </div>
              </div>
              <h2>欢迎回来</h2>
              <p>登录以继续你的学习之旅</p>
            </div>

            {error && (
              <div className="loginError">
                <div className="errorMsg">{error}</div>
                {remainingAttempts !== null && remainingAttempts > 0 && (
                  <div className="errorSub">剩余尝试次数: {remainingAttempts}</div>
                )}
                {unlockTime && (
                  <div className="errorSub">解锁时间: {formatUnlockTime(unlockTime)}</div>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="formGroup">
                <label className="formLabel">邮箱</label>
                <div className="inputWrap">
                  <svg className="inputIcon" viewBox="0 0 24 24">
                    <rect x="2" y="4" width="20" height="16" rx="2" />
                    <path d="M22 4L12 13 2 4" />
                  </svg>
                  <input
                    type="email"
                    className="formInput"
                    placeholder="your@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                  />
                </div>
              </div>

              <div className="formGroup">
                <label className="formLabel">密码</label>
                <div className="inputWrap">
                  <svg className="inputIcon" viewBox="0 0 24 24">
                    <rect x="3" y="11" width="18" height="11" rx="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <input
                    type="password"
                    className="formInput"
                    placeholder="输入密码"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                  />
                </div>
              </div>

              <div className="formRow">
                <label className="checkboxLabel">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  记住我
                </label>
                <Link href="/forgot-password" className="forgotLink">
                  忘记密码？
                </Link>
              </div>

              <button type="submit" disabled={loading} className="btnLogin">
                <span className="btnText">{loading ? "登录中..." : "登 录"}</span>
                {!loading && <span className="btnArrow">→</span>}
              </button>
            </form>

            <div className="signupText">
              没有账号？请联系管理员或使用邀请链接注册
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function LoginLoading() {
  return (
    <div className="loginPage">
      <div className="accentBars">
        <span /><span /><span /><span /><span />
      </div>
      <div className="loginGrid" style={{ gridTemplateColumns: "1fr" }}>
        <div className="loginRight" style={{ minHeight: "100vh" }}>
          <div className="loginCard" style={{ opacity: 1, animation: "none" }}>
            <div style={{ textAlign: "center", padding: "40px 0", opacity: 1, animation: "none" }}>
              <div style={{
                width: 56, height: 56, borderRadius: "50%",
                background: "#E2E8F0", margin: "0 auto 18px",
              }} />
              <div style={{ height: 24, background: "#E2E8F0", borderRadius: 8, width: "60%", margin: "0 auto 8px" }} />
              <div style={{ height: 16, background: "#F1F5F9", borderRadius: 6, width: "80%", margin: "0 auto" }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginLoading />}>
      <LoginForm />
    </Suspense>
  );
}
