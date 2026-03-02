/**
 * Self-Study Event Handler
 *
 * Handles learning events (SESSION_START, SESSION_END) and provides
 * utilities for processing learning behavior data.
 */

import { prisma } from "@/lib/prisma";
import { LearningEventType, Prisma } from "@prisma/client";

/**
 * Record a learning event
 */
export async function recordLearningEvent(
  studentId: string,
  sectionId: string,
  classId: string,
  eventType: LearningEventType,
  metadata?: Record<string, unknown>
): Promise<{ id: string; timestamp: Date }> {
  const event = await prisma.learningEvent.create({
    data: {
      studentId,
      sectionId,
      classId,
      eventType,
      metadata: metadata ? (metadata as Prisma.InputJsonValue) : Prisma.JsonNull
    }
  });

  return {
    id: event.id,
    timestamp: event.timestamp
  };
}

/**
 * Get learning sessions for a student on a section
 * A session is defined as a SESSION_START followed by SESSION_END
 */
export async function getLearningSessions(
  studentId: string,
  sectionId: string,
  classId: string
): Promise<{
  sessions: {
    id: string;
    startTime: Date;
    endTime: Date | null;
    durationSeconds: number | null;
    metadata: Record<string, unknown> | null;
  }[];
  totalSessions: number;
  completedSessions: number;
  totalDurationSeconds: number;
}> {
  const events = await prisma.learningEvent.findMany({
    where: {
      studentId,
      sectionId,
      classId
    },
    orderBy: { timestamp: "asc" }
  });

  const sessions: {
    id: string;
    startTime: Date;
    endTime: Date | null;
    durationSeconds: number | null;
    metadata: Record<string, unknown> | null;
  }[] = [];

  let currentSession: {
    id: string;
    startTime: Date;
    metadata: Record<string, unknown> | null;
  } | null = null;

  for (const event of events) {
    if (event.eventType === "SESSION_START") {
      // If there's an unclosed session, close it with null end time
      if (currentSession) {
        sessions.push({
          id: currentSession.id,
          startTime: currentSession.startTime,
          endTime: null,
          durationSeconds: null,
          metadata: currentSession.metadata
        });
      }
      currentSession = {
        id: (event.metadata as Record<string, unknown>)?.sessionId as string || event.id,
        startTime: event.timestamp,
        metadata: event.metadata as Record<string, unknown> | null
      };
    } else if (event.eventType === "SESSION_END" && currentSession) {
      const durationSeconds = Math.floor(
        (event.timestamp.getTime() - currentSession.startTime.getTime()) / 1000
      );
      sessions.push({
        id: currentSession.id,
        startTime: currentSession.startTime,
        endTime: event.timestamp,
        durationSeconds,
        metadata: currentSession.metadata
      });
      currentSession = null;
    }
  }

  // Handle unclosed session
  if (currentSession) {
    sessions.push({
      id: currentSession.id,
      startTime: currentSession.startTime,
      endTime: null,
      durationSeconds: null,
      metadata: currentSession.metadata
    });
  }

  const completedSessions = sessions.filter(s => s.endTime !== null);
  const totalDurationSeconds = completedSessions.reduce(
    (sum, s) => sum + (s.durationSeconds || 0),
    0
  );

  return {
    sessions,
    totalSessions: sessions.length,
    completedSessions: completedSessions.length,
    totalDurationSeconds
  };
}

/**
 * Get heartbeat statistics for a session
 */
export async function getSessionHeartbeats(
  studentId: string,
  sectionId: string,
  sessionId: string
): Promise<{
  heartbeats: {
    timestamp: Date;
    scrollBucket: number;
    isActive: boolean;
    intervalMs: number;
  }[];
  totalHeartbeats: number;
  activeHeartbeats: number;
  totalActiveSeconds: number;
  coverageBuckets: number[];
}> {
  const heartbeats = await prisma.learningHeartbeat.findMany({
    where: {
      studentId,
      sectionId,
      sessionId
    },
    orderBy: { timestamp: "asc" }
  });

  const bucketSet = new Set<number>();
  let totalActiveSeconds = 0;
  let activeHeartbeats = 0;

  for (const hb of heartbeats) {
    bucketSet.add(hb.scrollBucket);
    if (hb.isActive) {
      activeHeartbeats++;
      totalActiveSeconds += Math.floor(hb.intervalMs / 1000);
    }
  }

  return {
    heartbeats: heartbeats.map(hb => ({
      timestamp: hb.timestamp,
      scrollBucket: hb.scrollBucket,
      isActive: hb.isActive,
      intervalMs: hb.intervalMs
    })),
    totalHeartbeats: heartbeats.length,
    activeHeartbeats,
    totalActiveSeconds,
    coverageBuckets: Array.from(bucketSet).sort((a, b) => a - b)
  };
}

/**
 * Get aggregated learning statistics for a student on a section
 */
export async function getLearningStatistics(
  studentId: string,
  sectionId: string,
  classId: string
): Promise<{
  totalSessions: number;
  totalActiveSeconds: number;
  coverageBuckets: number[];
  coverageRate: number;
  lastActivity: Date | null;
  firstActivity: Date | null;
}> {
  // Get all heartbeats for this student on this section
  const heartbeats = await prisma.learningHeartbeat.findMany({
    where: {
      studentId,
      sectionId
    },
    orderBy: { timestamp: "asc" }
  });

  if (heartbeats.length === 0) {
    return {
      totalSessions: 0,
      totalActiveSeconds: 0,
      coverageBuckets: [],
      coverageRate: 0,
      lastActivity: null,
      firstActivity: null
    };
  }

  // Count unique sessions
  const sessionIds = new Set(heartbeats.map(hb => hb.sessionId));

  // Calculate active seconds
  let totalActiveSeconds = 0;
  const bucketSet = new Set<number>();

  for (const hb of heartbeats) {
    bucketSet.add(hb.scrollBucket);
    if (hb.isActive) {
      totalActiveSeconds += Math.floor(hb.intervalMs / 1000);
    }
  }

  const coverageBuckets = Array.from(bucketSet).sort((a, b) => a - b);

  return {
    totalSessions: sessionIds.size,
    totalActiveSeconds,
    coverageBuckets,
    coverageRate: coverageBuckets.length / 10,
    firstActivity: heartbeats[0]?.timestamp || null,
    lastActivity: heartbeats[heartbeats.length - 1]?.timestamp || null
  };
}

/**
 * Clean up orphaned sessions (sessions older than 24 hours without end event)
 * This can be run as a cron job
 */
export async function cleanupOrphanedSessions(
  maxAgeHours: number = 24
): Promise<{ cleaned: number }> {
  const cutoff = new Date(Date.now() - maxAgeHours * 60 * 60 * 1000);

  // Find orphaned SESSION_START events
  const orphanedStarts = await prisma.learningEvent.findMany({
    where: {
      eventType: "SESSION_START",
      timestamp: { lt: cutoff }
    },
    select: {
      id: true,
      studentId: true,
      sectionId: true,
      classId: true,
      metadata: true,
      timestamp: true
    }
  });

  let cleaned = 0;

  for (const start of orphanedStarts) {
    const sessionId = (start.metadata as Record<string, unknown>)?.sessionId as string;
    if (!sessionId) continue;

    // Check if there's a corresponding end event
    const endEvent = await prisma.learningEvent.findFirst({
      where: {
        studentId: start.studentId,
        sectionId: start.sectionId,
        classId: start.classId,
        eventType: "SESSION_END",
        timestamp: { gt: start.timestamp },
        metadata: {
          path: ["sessionId"],
          equals: sessionId
        }
      }
    });

    // If no end event, create one based on last heartbeat
    if (!endEvent) {
      const lastHeartbeat = await prisma.learningHeartbeat.findFirst({
        where: {
          studentId: start.studentId,
          sectionId: start.sectionId,
          sessionId
        },
        orderBy: { timestamp: "desc" }
      });

      if (lastHeartbeat) {
        await prisma.learningEvent.create({
          data: {
            studentId: start.studentId,
            sectionId: start.sectionId,
            classId: start.classId,
            eventType: "SESSION_END",
            metadata: {
              sessionId,
              autoClosedByCleanup: true,
              originalEndTime: lastHeartbeat.timestamp
            },
            timestamp: lastHeartbeat.timestamp
          }
        });
        cleaned++;
      }
    }
  }

  return { cleaned };
}
