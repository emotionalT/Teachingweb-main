"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";

export type UserRole = "student" | "teacher" | "parent" | "admin";

export type AuthUser = {
  id: string;
  email: string;
  role: UserRole;
  createdAt: string;
  studentClassId?: string | null;
};

type UserContextValue = {
  user: AuthUser | null;
  loading: boolean;
  refresh: () => Promise<void>;
};

const UserContext = createContext<UserContextValue | null>(null);

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/me", { credentials: "include" });
      if (!res.ok) {
        setUser(null);
        setLoading(false);
        return;
      }
      const data = await res.json();
      if (data?.ok && data.user) {
        setUser(data.user);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  // 只在进入 student 区域时，读取"当前登录用户"
  useEffect(() => {
    refresh();
  }, [refresh]);

  // 检查学生是否加入班级
  useEffect(() => {
    if (loading || !user) return;

    // 如果已经在加入班级页面,不重定向
    if (pathname === "/student/join-class") return;

    // 如果是学生且未加入班级,重定向到加入班级页面
    if (user.role === "student" && !user.studentClassId) {
      router.push("/student/join-class");
    }
  }, [loading, user, pathname, router]);

  const value = useMemo(
    () => ({ user, loading, refresh }),
    [user, loading, refresh]
  );

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
}

export function useUser() {
  const ctx = useContext(UserContext);
  if (!ctx) {
    throw new Error("useUser must be used within <UserProvider />");
  }
  return ctx;
}
