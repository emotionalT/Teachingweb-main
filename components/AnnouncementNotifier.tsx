"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import { AnnouncementToast } from "./ToastBanner";

type NewAnnouncement = {
  id: string;
  title: string;
  authorName: string;
  className: string | null;
  createdAt: string;
};

type Props = {
  basePath: string; // e.g., "/student", "/teacher", "/in-class-teacher"
};

export default function AnnouncementNotifier({ basePath }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [notification, setNotification] = useState<NewAnnouncement | null>(null);
  const lastCheckRef = useRef<Date | null>(null); // null = first check
  const [notifiedIds, setNotifiedIds] = useState<Set<string>>(new Set());

  const checkNewAnnouncements = useCallback(async () => {
    try {
      // 首次检查不带 since 参数，获取未读公告
      // 后续检查带 since 参数，只获取新发布的公告
      const url = lastCheckRef.current
        ? `/api/announcements/new?since=${lastCheckRef.current.toISOString()}`
        : `/api/announcements/new`;

      const res = await fetch(url);
      const data = await res.json();

      if (data.ok && data.announcements.length > 0) {
        // Find the first announcement we haven't notified about yet
        const newOne = data.announcements.find(
          (a: NewAnnouncement) => !notifiedIds.has(a.id)
        );

        if (newOne) {
          setNotification(newOne);
          setNotifiedIds((prev) => new Set([...prev, newOne.id]));
        }
      }

      lastCheckRef.current = new Date();
    } catch {
      // Ignore errors
    }
  }, [notifiedIds]);

  useEffect(() => {
    // Don't poll if we're on an announcement page (user is already viewing)
    if (pathname?.includes("/announcements/")) {
      return;
    }

    // Initial check after a short delay
    const initialTimer = setTimeout(checkNewAnnouncements, 5000);

    // Poll every 30 seconds
    const interval = setInterval(checkNewAnnouncements, 30000);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [checkNewAnnouncements, pathname]);

  const handleClick = () => {
    if (notification) {
      router.push(`${basePath}/announcements/${notification.id}`);
      setNotification(null);
    }
  };

  const handleClose = () => {
    setNotification(null);
  };

  if (!notification) return null;

  const message = notification.className
    ? `${notification.className} 有一条新公告：${notification.title}`
    : `${notification.authorName} 发布了新公告：${notification.title}`;

  return (
    <AnnouncementToast
      message={message}
      onClick={handleClick}
      onClose={handleClose}
    />
  );
}
