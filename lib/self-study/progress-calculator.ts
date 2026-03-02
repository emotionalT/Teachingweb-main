/**
 * Self-Study Progress Calculator
 *
 * 简化版本：
 * - 外部链接内容（视频、PDF、图片、音频）：查看即完成
 * - 纯文字内容：按字数计算阅读时间 + 覆盖率 ≥ 70%
 */

import { CompletionProfile } from "@prisma/client";

// ContentBlock type (subset of fields needed for calculation)
export interface ContentBlockForCalc {
  id?: string;
  content: string;
  mediaType?: string | null;
  mediaUrl?: string | null;
  estimatedMinutes?: number | null;
}

// Profile multipliers
const PROFILE_MULTIPLIERS: Record<CompletionProfile, number> = {
  LIGHT: 0.7,
  NORMAL: 1.0,
  HEAVY: 1.3
};

// Minimum required time (seconds)
const MIN_REQUIRED_SECONDS = 15;

// Minimum character count to require full coverage (70%)
// Below this threshold, coverage requirement is reduced or skipped
const MIN_CHARS_FOR_FULL_COVERAGE = 300;

// Default values
const DEFAULTS = {
  TEXT_MIN_SECONDS: 8
};

/**
 * Strip markdown syntax from content to get plain text
 */
export function stripMarkdown(content: string): string {
  if (!content) return "";

  return content
    // Remove images
    .replace(/!\[.*?\]\(.*?\)/g, "")
    // Remove links but keep text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    // Remove HTML img tags
    .replace(/<img[^>]*>/gi, "")
    // Remove code blocks
    .replace(/```[\s\S]*?```/g, "")
    // Remove inline code
    .replace(/`[^`]+`/g, "")
    // Remove formatting symbols
    .replace(/[#*_~`>]/g, "")
    // Remove LaTeX delimiters but keep content
    .replace(/\$\$[\s\S]*?\$\$/g, (match) => match.slice(2, -2))
    .replace(/\$[^$]+\$/g, (match) => match.slice(1, -1))
    // Normalize whitespace
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Check if content contains media links (PDF, video, image, audio)
 */
export function containsMediaLink(content: string): boolean {
  if (!content) return false;

  // Check for markdown links to media files
  // Pattern: [text](url) where url ends with media extension
  const mediaExtensions = /\.(pdf|mp4|webm|mov|avi|mp3|wav|ogg|png|jpg|jpeg|gif|webp|svg)(\?.*)?$/i;
  const linkPattern = /\[([^\]]*)\]\(([^)]+)\)/g;

  let match: RegExpExecArray | null;
  while ((match = linkPattern.exec(content)) !== null) {
    const url = match[2];
    if (mediaExtensions.test(url)) {
      return true;
    }
  }

  // Check for embedded iframe (video embeds)
  if (/<iframe[^>]+src=["'][^"']+["'][^>]*>/i.test(content)) {
    return true;
  }

  return false;
}

/**
 * Check if a content block is media type (video, pdf, image, audio)
 * Also checks if content contains media links
 */
export function isMediaBlock(block: ContentBlockForCalc): boolean {
  // Explicit media type
  if (
    block.mediaType === "video" ||
    block.mediaType === "pdf" ||
    block.mediaType === "image" ||
    block.mediaType === "audio"
  ) {
    return true;
  }

  // Has media URL
  if (block.mediaUrl) {
    return true;
  }

  // Content contains media links
  if (containsMediaLink(block.content)) {
    return true;
  }

  return false;
}

/**
 * Calculate required time for text content only
 * Media content requires no time - just viewing marks it complete
 */
export function calculateTextRequiredTime(block: ContentBlockForCalc): number {
  // Media blocks require no time tracking
  if (isMediaBlock(block)) {
    return 0;
  }

  // If teacher manually set estimatedMinutes, use it
  if (block.estimatedMinutes && block.estimatedMinutes > 0) {
    return block.estimatedMinutes * 60;
  }

  // Calculate based on character count
  const plainText = stripMarkdown(block.content);
  const charCount = plainText.length;

  // Text time based on character count
  let textSeconds: number;
  if (charCount < 150) {
    textSeconds = 10;
  } else if (charCount < 400) {
    textSeconds = 20;
  } else if (charCount < 800) {
    textSeconds = 35;
  } else {
    textSeconds = 45 + Math.floor((charCount - 800) / 50);
  }

  return Math.max(DEFAULTS.TEXT_MIN_SECONDS, textSeconds);
}

/**
 * Calculate total required time for text content in a section
 */
export function calculateSectionRequiredTime(
  contentBlocks: ContentBlockForCalc[]
): number {
  if (!contentBlocks || contentBlocks.length === 0) {
    return MIN_REQUIRED_SECONDS;
  }

  let totalSeconds = 0;
  for (const block of contentBlocks) {
    totalSeconds += calculateTextRequiredTime(block);
  }

  // If all blocks are media, require minimum time
  return Math.max(MIN_REQUIRED_SECONDS, totalSeconds);
}

/**
 * Get media blocks from content blocks
 */
export function getMediaBlocks(contentBlocks: ContentBlockForCalc[]): ContentBlockForCalc[] {
  return contentBlocks.filter(isMediaBlock);
}

/**
 * Calculate total text character count for a section
 */
export function calculateSectionCharCount(contentBlocks: ContentBlockForCalc[]): number {
  let totalChars = 0;
  for (const block of contentBlocks) {
    if (!isMediaBlock(block)) {
      const plainText = stripMarkdown(block.content);
      totalChars += plainText.length;
    }
  }
  return totalChars;
}

/**
 * Calculate effective minimum coverage rate based on content length
 * For very short content, reduce coverage requirement since page can't scroll much
 */
export function calculateEffectiveCoverageRate(
  contentBlocks: ContentBlockForCalc[],
  baseCoverageRate: number = 0.7
): number {
  const totalChars = calculateSectionCharCount(contentBlocks);

  // For very short content (< 300 chars), don't require coverage
  // This handles cases where page content is too short to scroll
  if (totalChars < MIN_CHARS_FOR_FULL_COVERAGE) {
    return 0; // No coverage requirement for short content
  }

  return baseCoverageRate;
}

/**
 * Check if reading is completed
 *
 * Rules:
 * - Text content: coverage >= effective rate AND time >= required
 *   (effective rate is 0 for short content < 300 chars, 70% otherwise)
 * - Media content: just need to be viewed (tracked separately)
 */
export function checkReadingCompleted(
  totalActiveSeconds: number,
  coverageBuckets: number[],
  contentBlocks: ContentBlockForCalc[],
  viewedMediaBlockIds: string[], // IDs of media blocks that have been viewed
  profile: CompletionProfile = "NORMAL",
  minCoverageRate: number = 0.7,
  customMinActiveSeconds?: number | null
): {
  completed: boolean;
  requiredSeconds: number;
  coverageRate: number;
  coverageMet: boolean;
  timeMet: boolean;
  mediaViewedCount: number;
  totalMediaCount: number;
  allMediaViewed: boolean;
  effectiveCoverageRate: number;
} {
  const coverageRate = (coverageBuckets?.length || 0) / 10;

  const effectiveCoverageRate = calculateEffectiveCoverageRate(contentBlocks, minCoverageRate);
  const coverageMet = coverageRate >= effectiveCoverageRate;

  let requiredSeconds: number;
  if (customMinActiveSeconds && customMinActiveSeconds > 0) {
    requiredSeconds = customMinActiveSeconds;
  } else {
    requiredSeconds = calculateSectionRequiredTime(contentBlocks);
  }

  const profileMultiplier = PROFILE_MULTIPLIERS[profile] || 1.0;
  requiredSeconds = Math.round(requiredSeconds * profileMultiplier);

  requiredSeconds = Math.max(MIN_REQUIRED_SECONDS, requiredSeconds);

  const timeMet = totalActiveSeconds >= requiredSeconds;

  const mediaBlocks = getMediaBlocks(contentBlocks);
  const totalMediaCount = mediaBlocks.length;
  const mediaViewedCount = mediaBlocks.filter(
    b => b.id && viewedMediaBlockIds.includes(b.id)
  ).length;
  const allMediaViewed = totalMediaCount === 0 || mediaViewedCount >= totalMediaCount;

  const hasTextContent = contentBlocks.some(b => !isMediaBlock(b));

  let completed: boolean;
  if (!hasTextContent && totalMediaCount > 0) {
    completed = allMediaViewed;
  } else {
    completed = coverageMet && timeMet && allMediaViewed;
  }

  return {
    completed,
    requiredSeconds,
    coverageRate,
    coverageMet,
    timeMet,
    mediaViewedCount,
    totalMediaCount,
    allMediaViewed,
    effectiveCoverageRate
  };
}

/**
 * Get debug info for progress calculation
 */
export function getProgressDebugInfo(
  contentBlocks: ContentBlockForCalc[],
  profile: CompletionProfile = "NORMAL"
): {
  blocks: {
    index: number;
    mediaType: string | null;
    isMedia: boolean;
    charCount: number;
    requiredSeconds: number;
  }[];
  totalRequiredSeconds: number;
  profileMultiplier: number;
  finalRequiredSeconds: number;
  mediaBlockCount: number;
  textBlockCount: number;
} {
  const blocks = contentBlocks.map((block, index) => {
    const plainText = stripMarkdown(block.content);
    const isMedia = isMediaBlock(block);
    return {
      index,
      mediaType: block.mediaType || null,
      isMedia,
      charCount: isMedia ? 0 : plainText.length,
      requiredSeconds: calculateTextRequiredTime(block)
    };
  });

  const totalRequiredSeconds = calculateSectionRequiredTime(contentBlocks);
  const profileMultiplier = PROFILE_MULTIPLIERS[profile] || 1.0;
  const finalRequiredSeconds = Math.max(
    MIN_REQUIRED_SECONDS,
    Math.round(totalRequiredSeconds * profileMultiplier)
  );

  return {
    blocks,
    totalRequiredSeconds,
    profileMultiplier,
    finalRequiredSeconds,
    mediaBlockCount: blocks.filter(b => b.isMedia).length,
    textBlockCount: blocks.filter(b => !b.isMedia).length
  };
}
