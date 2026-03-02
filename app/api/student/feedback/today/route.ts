// app/api/student/feedback/today/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function isoDateLocal(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

async function resolveUserIdFromRequest(req: Request): Promise<{ ok: true; userId: string } | { ok: false; status: number; error: string }> {
  const raw = req.headers.get("x-user-id")?.trim() || "";

  if (!raw) {
    return { ok: false, status: 401, error: "missing x-user-id" };
  }

  // 允许两种传法：
  // 1) 直接传 User.id（cuid）
  // 2) 传 email（student1@test.com）
  let user = await prisma.user.findUnique({ where: { id: raw } });

  if (!user && raw.includes("@")) {
    user = await prisma.user.findUnique({ where: { email: raw } });
  }

  if (!user) {
    return { ok: false, status: 404, error: "user not found for x-user-id" };
  }

  return { ok: true, userId: user.id };
}

export async function GET(req: Request) {
  try {
    const r = await resolveUserIdFromRequest(req);
    if (!r.ok) {
      return NextResponse.json({ ok: false, error: r.error }, { status: r.status });
    }

    const dateISO = isoDateLocal(new Date());

    const feedback = await prisma.feedback.findUnique({
      where: {
        userId_dateISO: {
          userId: r.userId,
          dateISO,
        },
      },
    });

    return NextResponse.json({ ok: true, dateISO, feedback: feedback ?? null });
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message ? String(e.message) : "server error" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const r = await resolveUserIdFromRequest(req);
    if (!r.ok) {
      return NextResponse.json({ ok: false, error: r.error }, { status: r.status });
    }

    const dateISO = isoDateLocal(new Date());

    const body = (await req.json().catch(() => null)) as any;
    if (!body || typeof body !== "object") {
      return NextResponse.json({ ok: false, error: "invalid json body" }, { status: 400 });
    }

    const {
      difficulty,
      mood,
      completedCount,
      helpNeeded,
      difficultyNote,
      helpDetail,
      selfScore,
      notes,
    } = body;

    // 基础校验（防止脏数据）
    if (typeof difficulty !== "string" || !difficulty.trim()) {
      return NextResponse.json({ ok: false, error: "difficulty is required" }, { status: 400 });
    }
    if (typeof mood !== "string" || !mood.trim()) {
      return NextResponse.json({ ok: false, error: "mood is required" }, { status: 400 });
    }
    const completedCountNum = typeof completedCount === "number" ? completedCount : Number(completedCount ?? 0);
    if (!Number.isFinite(completedCountNum) || completedCountNum < 0) {
      return NextResponse.json({ ok: false, error: "completedCount must be >= 0" }, { status: 400 });
    }
    if (typeof helpNeeded !== "boolean") {
      return NextResponse.json({ ok: false, error: "helpNeeded must be boolean" }, { status: 400 });
    }
    if (typeof difficultyNote !== "string" || difficultyNote.trim().length < 5) {
      return NextResponse.json({ ok: false, error: "difficultyNote is required (min 5 chars)" }, { status: 400 });
    }

    const selfScoreNum = typeof selfScore === "number" ? selfScore : Number(selfScore);
    if (![1, 2, 3, 4, 5].includes(selfScoreNum)) {
      return NextResponse.json({ ok: false, error: "selfScore must be 1~5" }, { status: 400 });
    }

    const notesStr = typeof notes === "string" && notes.trim().length > 0 ? notes.trim() : null;

    let helpDetailStr: string | null = null;
    if (helpNeeded) {
      if (typeof helpDetail !== "string" || helpDetail.trim().length < 10) {
        return NextResponse.json({ ok: false, error: "helpDetail is required when helpNeeded=true (min 10 chars)" }, { status: 400 });
      }
      helpDetailStr = helpDetail.trim();
    } else {
      // 不需要帮助时，允许为空
      helpDetailStr = null;
    }

    // ✅ 最关键：写入前 userId 已确认存在，避免外键 500
    const feedback = await prisma.feedback.upsert({
      where: {
        userId_dateISO: {
          userId: r.userId,
          dateISO,
        },
      },
      create: {
        dateISO,
        difficulty: String(difficulty).trim(),
        mood: String(mood).trim(),
        completedCount: completedCountNum,
        helpNeeded,
        difficultyNote: String(difficultyNote).trim(),
        helpDetail: helpDetailStr,
        selfScore: selfScoreNum,
        notes: notesStr,
        userId: r.userId,
      },
      update: {
        difficulty: String(difficulty).trim(),
        mood: String(mood).trim(),
        completedCount: completedCountNum,
        helpNeeded,
        difficultyNote: String(difficultyNote).trim(),
        helpDetail: helpDetailStr,
        selfScore: selfScoreNum,
        notes: notesStr,
      },
    });

    return NextResponse.json({ ok: true, dateISO, feedback });
  } catch (e: any) {
    // 这里不要把 Prisma 的外键错误原样抛 500
    // 但正常情况下，上面 resolveUserId 已经避免外键问题了
    return NextResponse.json(
      { ok: false, error: e?.message ? String(e.message) : "server error" },
      { status: 500 }
    );
  }
}
