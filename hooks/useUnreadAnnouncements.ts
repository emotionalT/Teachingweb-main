"use client";

import { useEffect, useState, useCallback } from "react";
import { onAnnouncementRead } from "@/lib/announcement-events";

/**
 * Shared hook for polling unread announcement count.
 * Used by sidebar configs for Student, Teacher, In-Class Teacher roles.
 */
export function useUnreadAnnouncements() {
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchUnreadCount = useCallback(async () => {
    try {
      const res = await fetch("/api/announcements/unread-count");
      const data = await res.json();
      if (data.ok) {
        setUnreadCount(data.count);
      }
    } catch {
      // Ignore errors
    }
  }, []);

  useEffect(() => {
    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, 30000);
    return () => clearInterval(interval);
  }, [fetchUnreadCount]);

  useEffect(() => {
    return onAnnouncementRead(fetchUnreadCount);
  }, [fetchUnreadCount]);

  return unreadCount;
}
