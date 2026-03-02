// 公告事件系统 - 用于在阅读公告后立即更新导航未读数

const ANNOUNCEMENT_READ_EVENT = "announcement:read";

// 触发公告已读事件
export function emitAnnouncementRead() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(ANNOUNCEMENT_READ_EVENT));
  }
}

// 监听公告已读事件
export function onAnnouncementRead(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const handler = () => callback();
  window.addEventListener(ANNOUNCEMENT_READ_EVENT, handler);

  // 返回清理函数
  return () => {
    window.removeEventListener(ANNOUNCEMENT_READ_EVENT, handler);
  };
}
