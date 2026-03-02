"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

// 角色首页映射
const roleHomeMap: Record<string, string> = {
  admin: "/admin",
  task_teacher: "/teacher/task",
  in_class_teacher: "/in-class-teacher/dashboard",
  student: "/student/dashboard",
  parent: "/parent/dashboard",
};

export default function ChangePasswordPage() {
  const router = useRouter();

  const [mustChange, setMustChange] = useState(false);
  const [userRole, setUserRole] = useState("");
  const [loading, setLoading] = useState(true);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // 获取用户信息
  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await fetch("/api/me");
        if (res.ok) {
          const data = await res.json();
          setMustChange(data.mustChangePassword || false);
          setUserRole(data.activeRole || data.role || "");
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // 验证新密码
    if (newPassword.length < 6) {
      setError("新密码长度至少6位");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("两次输入的新密码不一致");
      return;
    }

    // 非强制改密时需要当前密码
    if (!mustChange && !currentPassword) {
      setError("请输入当前密码");
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: mustChange ? undefined : currentPassword,
          newPassword,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "修改失败");
        return;
      }

      setSuccess(true);

      // 2秒后跳转
      setTimeout(() => {
        const homePath = roleHomeMap[userRole] || "/";
        router.push(homePath);
      }, 2000);
    } catch {
      setError("修改失败，请稍后再试");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="text-neutral-500">加载中...</div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl shadow-sm border p-8 text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-green-100 flex items-center justify-center">
              <svg
                className="w-8 h-8 text-green-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
            <h1 className="text-xl font-semibold text-neutral-900 mb-2">
              密码修改成功
            </h1>
            <p className="text-sm text-neutral-600">
              正在跳转...
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50 flex items-center justify-center px-6 py-10">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-sm border p-8">
          {mustChange && (
            <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200">
              <div className="flex items-start gap-3">
                <svg
                  className="w-5 h-5 text-amber-500 mt-0.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
                <div>
                  <div className="text-sm font-medium text-amber-800">
                    需要修改密码
                  </div>
                  <div className="text-xs text-amber-700 mt-1">
                    您的账号使用临时密码创建，请设置新密码后继续使用
                  </div>
                </div>
              </div>
            </div>
          )}

          <h1 className="text-2xl font-semibold text-neutral-900 mb-2">
            {mustChange ? "设置新密码" : "修改密码"}
          </h1>
          <p className="text-sm text-neutral-600 mb-6">
            {mustChange
              ? "请设置您的新登录密码"
              : "输入当前密码和新密码"}
          </p>

          {error && (
            <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200">
              <div className="text-sm text-red-700">{error}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {!mustChange && (
              <div>
                <label
                  htmlFor="currentPassword"
                  className="block text-sm font-medium text-neutral-700 mb-1"
                >
                  当前密码
                </label>
                <input
                  id="currentPassword"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required={!mustChange}
                  autoComplete="current-password"
                  className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 focus:border-neutral-500 focus:ring-1 focus:ring-neutral-500 outline-none transition-colors"
                  placeholder="请输入当前密码"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="newPassword"
                className="block text-sm font-medium text-neutral-700 mb-1"
              >
                新密码
              </label>
              <input
                id="newPassword"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={6}
                autoComplete="new-password"
                className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 focus:border-neutral-500 focus:ring-1 focus:ring-neutral-500 outline-none transition-colors"
                placeholder="至少6位"
              />
            </div>

            <div>
              <label
                htmlFor="confirmPassword"
                className="block text-sm font-medium text-neutral-700 mb-1"
              >
                确认新密码
              </label>
              <input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={6}
                autoComplete="new-password"
                className="w-full px-4 py-2.5 rounded-xl border border-neutral-300 focus:border-neutral-500 focus:ring-1 focus:ring-neutral-500 outline-none transition-colors"
                placeholder="再次输入新密码"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 rounded-xl bg-neutral-900 text-white font-medium hover:bg-neutral-800 focus:ring-2 focus:ring-offset-2 focus:ring-neutral-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {submitting ? "提交中..." : "确认修改"}
            </button>
          </form>

          {!mustChange && (
            <div className="mt-6 text-center">
              <button
                type="button"
                onClick={() => router.back()}
                className="text-sm text-neutral-600 hover:text-neutral-900"
              >
                取消
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
