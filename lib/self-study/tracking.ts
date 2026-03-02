/**
 * Self-Study Tracking Utilities (Simplified)
 *
 * The complex video/PDF tracking has been removed.
 * Now uses simple "view = complete" logic for media content.
 * Time tracking only applies to text content.
 */

// Types for tracking state
export interface TrackingState {
  sessionId: string;
  sectionId: string;
  isActive: boolean;
  lastActivityTime: number;
  seenBuckets: Set<number>;
  currentBucket: number;
  heartbeatInterval: number; // ms
  inactivityThreshold: number; // ms
}

export interface HeartbeatPayload {
  sectionId: string;
  sessionId: string;
  scrollBucket: number;
  isActive: boolean;
  intervalMs: number;
  // Simplified: just track which media block was viewed
  viewedMediaBlockId?: string;
}

export interface VideoStatus {
  totalWatchedMs: number;
  totalRequiredMs: number;
  completedBlocks: number;
  totalBlocks: number;
  allCompleted: boolean;
}

export interface PdfStatus {
  completedBlocks: number;
  totalBlocks: number;
  allCompleted: boolean;
  details: {
    blockId: string;
    pagesViewed: number;
    requiredPages: number;
    effectivePages: number;
    completed: boolean;
  }[];
}

export interface HeartbeatResponse {
  ok: boolean;
  progress?: {
    totalActiveSeconds: number;
    coverageBuckets: number[];
    coverageRate: number;
    readingCompleted: boolean;
    practiceCompleted: boolean;
    sectionCompleted: boolean;
    mediaViewedCount?: number;
    totalMediaCount?: number;
    allMediaViewed?: boolean;
  };
  requirements?: {
    minActiveSeconds: number;
    minCoverageBuckets: number;
    minCoverageRate: number;
    totalMediaCount?: number;
  };
  error?: string;
}

/**
 * Generate a unique session ID
 */
export function generateSessionId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  // Fallback for older browsers
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Calculate scroll bucket (0-9) based on scroll position
 */
export function calculateScrollBucket(
  scrollTop: number,
  scrollHeight: number,
  clientHeight: number
): number {
  const maxScroll = scrollHeight - clientHeight;
  if (maxScroll <= 0) return 0;

  const scrollPercent = scrollTop / maxScroll;
  return Math.min(9, Math.floor(scrollPercent * 10));
}

/**
 * Get current scroll bucket from window
 */
export function getCurrentScrollBucket(): number {
  if (typeof window === "undefined") return 0;

  const scrollTop = window.scrollY || document.documentElement.scrollTop;
  const scrollHeight = document.documentElement.scrollHeight;
  const clientHeight = window.innerHeight;

  return calculateScrollBucket(scrollTop, scrollHeight, clientHeight);
}

/**
 * Format seconds into human-readable time
 */
export function formatTime(seconds: number): string {
  if (seconds < 60) return `${seconds}秒`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}分钟`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}小时${remainingMinutes}分钟`;
}

/**
 * Get coverage rate from bucket count
 */
export function getCoverageRate(bucketCount: number): number {
  return Math.min(1, bucketCount / 10);
}

// Legacy exports for backwards compatibility (no longer used)
export interface VideoTrackingState {
  blockId: string;
  watchedMs: number;
  lastUpdateTime: number;
  isPlaying: boolean;
}

export interface PdfTrackingState {
  blockId: string;
  currentPage: number;
  pageEntryTime: number;
  accumulatedDwell: Record<number, number>;
}

export function createVideoTrackingState(blockId: string): VideoTrackingState {
  return { blockId, watchedMs: 0, lastUpdateTime: 0, isPlaying: false };
}

export function createPdfTrackingState(blockId: string): PdfTrackingState {
  return { blockId, currentPage: 0, pageEntryTime: 0, accumulatedDwell: {} };
}

export function updateVideoTracking(state: VideoTrackingState, isPlaying: boolean): VideoTrackingState {
  return state;
}

export function getVideoWatchDelta(state: VideoTrackingState): { delta: number; newState: VideoTrackingState } {
  return { delta: 0, newState: state };
}

export function updatePdfTracking(state: PdfTrackingState, newPage: number): { state: PdfTrackingState; pageDwell: { page: number; dwellMs: number } | null } {
  return { state, pageDwell: null };
}

export function getCurrentPageDwell(state: PdfTrackingState): { page: number; dwellMs: number } | null {
  return null;
}
