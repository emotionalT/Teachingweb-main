"use client";

import { useEffect } from "react";
import { emitAnnouncementRead } from "@/lib/announcement-events";

// 这个组件在公告详情页挂载时触发已读事件
// 用于立即更新导航栏的未读数
export default function AnnouncementReadTrigger() {
  useEffect(() => {
    // 触发事件通知导航刷新未读数
    emitAnnouncementRead();
  }, []);

  return null;
}
