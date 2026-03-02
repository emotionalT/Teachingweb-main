"use client";

import { useEffect, useRef, useCallback } from "react";

const HEARTBEAT_INTERVAL = 30_000; // 30s
const IDLE_TIMEOUT = 60_000; // 60s无活动暂停

export default function OnlineTracker() {
  const lastActivityRef = useRef(Date.now());
  const isActiveRef = useRef(true);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const sendHeartbeat = useCallback(async () => {
    try {
      await fetch("/api/student/online-heartbeat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
    } catch {
      // 静默失败，不影响用户
    }
  }, []);

  const markActive = useCallback(() => {
    lastActivityRef.current = Date.now();
    if (!isActiveRef.current) {
      isActiveRef.current = true;
      // 恢复活跃时立即发一次心跳
      sendHeartbeat();
    }
  }, [sendHeartbeat]);

  useEffect(() => {
    // 活跃检测事件
    const events = ["mousemove", "keydown", "scroll", "touchstart", "click"];
    events.forEach((e) => window.addEventListener(e, markActive, { passive: true }));

    // 页面可见性变化
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        markActive();
      } else {
        isActiveRef.current = false;
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    // 定时心跳
    timerRef.current = setInterval(() => {
      const idle = Date.now() - lastActivityRef.current;
      if (idle > IDLE_TIMEOUT) {
        isActiveRef.current = false;
        return;
      }
      if (document.visibilityState !== "visible") return;
      sendHeartbeat();
    }, HEARTBEAT_INTERVAL);

    // 首次立即发送
    sendHeartbeat();

    return () => {
      events.forEach((e) => window.removeEventListener(e, markActive));
      document.removeEventListener("visibilitychange", onVisibility);
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [markActive, sendHeartbeat]);

  // 不渲染任何 UI
  return null;
}
