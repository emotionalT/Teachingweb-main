// app/student/feedback/FeedbackClient.tsx
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useUser } from "../UserProvider";
import Modal from "../ui/Modal";
import { saveFeedback } from "./storage";
import "./feedback.css";

type Diff = "easy" | "ok" | "hard";
type Mood = "bad" | "meh" | "ok" | "good" | "great";

const MOOD_OPTIONS: { value: Mood; emoji: string; label: string }[] = [
  { value: "bad", emoji: "😞", label: "不好" },
  { value: "meh", emoji: "😐", label: "一般" },
  { value: "ok", emoji: "😊", label: "还行" },
  { value: "good", emoji: "😄", label: "很好" },
  { value: "great", emoji: "🤩", label: "超棒" },
];

type TodayFeedback = {
  id: string;
  dateISO: string;
  difficulty: string;
  mood: string;
  completedCount: number;
  helpNeeded: boolean;
  difficultyNote: string;
  helpDetail: string;
  selfScore: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  userId: string;
};

type Draft = {
  v: 1;
  dateISO: string;
  updatedAt: string;
  difficulty?: Diff;
  mood?: Mood;
  doneCountInput: string;
  selfScore?: 1 | 2 | 3 | 4 | 5;
  needHelp: boolean;
  hardPoint: string;
  helpDetail: string;
  note: string;
};

function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

function mapDifficultyToLabel(d: Diff) {
  if (d === "easy") return "简单";
  if (d === "ok") return "中等";
  return "困难";
}
function mapLabelToDifficulty(label?: string): Diff | undefined {
  if (!label) return undefined;
  if (label.includes("简")) return "easy";
  if (label.includes("中")) return "ok";
  if (label.includes("难")) return "hard";
  return undefined;
}

function mapMoodToLabel(m: Mood) {
  const found = MOOD_OPTIONS.find((o) => o.value === m);
  return found ? found.label : "还行";
}
function mapLabelToMood(label?: string): Mood | undefined {
  if (!label) return undefined;
  // Match against known labels
  const found = MOOD_OPTIONS.find((o) => o.label === label);
  if (found) return found.value;
  // Backward compat: old 3-option labels
  if (label.includes("不")) return "bad";
  if (label.includes("还")) return "ok";
  if (label.includes("很")) return "good";
  if (label.includes("超") || label.includes("棒")) return "great";
  if (label.includes("一般")) return "meh";
  return undefined;
}

function clampInt(n: number, min: number, max: number) {
  if (Number.isNaN(n)) return min;
  return Math.min(max, Math.max(min, Math.trunc(n)));
}

function draftKey(userId: string, dateISO: string) {
  return `student:feedback:draft:${userId}:${dateISO}`;
}

export default function FeedbackClient() {
  const { user, loading: userLoading } = useUser();

  const [mounted, setMounted] = useState(false);
  const [existingDb, setExistingDb] = useState<TodayFeedback | null>(null);

  const [difficulty, setDifficulty] = useState<Diff | undefined>(undefined);
  const [mood, setMood] = useState<Mood | undefined>(undefined);
  const [doneCountInput, setDoneCountInput] = useState<string>("0");
  const [selfScore, setSelfScore] = useState<1 | 2 | 3 | 4 | 5 | undefined>(undefined);
  const [needHelp, setNeedHelp] = useState<boolean>(false);
  const [hardPoint, setHardPoint] = useState<string>("");
  const [helpDetail, setHelpDetail] = useState<string>("");
  const [note, setNote] = useState<string>("");

  const doneCount = useMemo(() => {
    if (!doneCountInput) return 0;
    const n = Number.parseInt(doneCountInput, 10);
    if (Number.isNaN(n)) return 0;
    return Math.max(0, n);
  }, [doneCountInput]);

  const dateISO = useMemo(() => (mounted ? todayISO() : ""), [mounted]);
  const userId = user?.id ?? null;

  const [saving, setSaving] = useState(false);
  const [errOpen, setErrOpen] = useState(false);
  const [errText, setErrText] = useState("");
  const [okOpen, setOkOpen] = useState(false);
  const [okText, setOkText] = useState("已保存到数据库，并同步给老师。");

  const hydratedRef = useRef(false);

  useEffect(() => setMounted(true), []);

  // --- Progress calculation ---
  const answeredCount = useMemo(() => {
    let count = 0;
    if (difficulty) count++;
    if (mood) count++;
    if (doneCountInput && doneCountInput !== "0") count++;
    if (selfScore) count++;
    if (hardPoint.trim().length >= 5) count++;
    if (needHelp || (!needHelp && difficulty)) count++; // Q6 always counts once picked
    if (note.trim().length > 0) count++;
    return count;
  }, [difficulty, mood, doneCountInput, selfScore, hardPoint, needHelp, note]);

  const totalQuestions = 7;
  const progressPct = Math.round((answeredCount / totalQuestions) * 100);

  // --- Draft management ---
  function readDraft(uid: string, dISO: string): Draft | null {
    try {
      const raw = localStorage.getItem(draftKey(uid, dISO));
      if (!raw) return null;
      const obj = JSON.parse(raw) as Draft;
      if (!obj || obj.v !== 1 || obj.dateISO !== dISO) return null;
      return obj;
    } catch { return null; }
  }

  function writeDraft(uid: string, dISO: string) {
    const draft: Draft = {
      v: 1, dateISO: dISO, updatedAt: new Date().toISOString(),
      difficulty, mood, doneCountInput: doneCountInput ?? "0",
      selfScore, needHelp, hardPoint, helpDetail, note,
    };
    try { localStorage.setItem(draftKey(uid, dISO), JSON.stringify(draft)); } catch {}
  }

  function clearDraft(uid: string, dISO: string) {
    try { localStorage.removeItem(draftKey(uid, dISO)); } catch {}
  }

  function applyDraft(d: Draft) {
    setDifficulty(d.difficulty);
    setMood(d.mood);
    setDoneCountInput(d.doneCountInput ?? "0");
    setSelfScore(d.selfScore);
    setNeedHelp(Boolean(d.needHelp));
    setHardPoint(d.hardPoint ?? "");
    setHelpDetail(d.helpDetail ?? "");
    setNote(d.note ?? "");
  }

  // Auto-save draft
  useEffect(() => {
    if (!mounted || userLoading || !userId || !dateISO || !hydratedRef.current) return;
    const uid = userId;
    const dISO = dateISO;
    const t = window.setTimeout(() => writeDraft(uid, dISO), 600);
    return () => window.clearTimeout(t);
  }, [difficulty, mood, doneCountInput, selfScore, needHelp, hardPoint, helpDetail, note, mounted, userLoading, userId, dateISO]);

  // Load from DB / draft on mount
  useEffect(() => {
    if (!mounted || userLoading || !userId) return;
    const uid = userId;
    const dISO = todayISO();
    let cancelled = false;

    async function run() {
      hydratedRef.current = false;
      const draft = readDraft(uid, dISO);
      try {
        const headers = new Headers();
        headers.set("Content-Type", "application/json");
        headers.set("x-user-id", uid);
        const res = await fetch(`/api/student/feedback/today`, { method: "GET", headers, cache: "no-store" });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.ok) throw new Error(data?.error || "读取今日反馈失败");
        if (cancelled) return;

        const fb: TodayFeedback | null = data.feedback ?? null;
        setExistingDb(fb);

        if (fb) {
          setDifficulty(mapLabelToDifficulty(fb.difficulty));
          setMood(mapLabelToMood(fb.mood));
          setDoneCountInput(String(typeof fb.completedCount === "number" ? fb.completedCount : 0));
          setNeedHelp(Boolean(fb.helpNeeded));
          setHardPoint(typeof fb.difficultyNote === "string" ? fb.difficultyNote : "");
          setHelpDetail(typeof fb.helpDetail === "string" ? fb.helpDetail : "");
          const ss = clampInt(Number(fb.selfScore ?? 0), 1, 5);
          setSelfScore((ss >= 1 && ss <= 5 ? ss : undefined) as any);
          setNote(typeof fb.notes === "string" ? fb.notes : "");
        } else if (draft) {
          applyDraft(draft);
        }
      } catch (err: any) {
        console.error("读取今日反馈失败:", err);
        if (!cancelled && draft) applyDraft(draft);
      } finally {
        hydratedRef.current = true;
      }
    }
    run();
    return () => { cancelled = true; };
  }, [mounted, userLoading, userId]);

  function validate(): string {
    if (!difficulty) return "请选择难度";
    if (!mood) return "请选择心情";
    if (!selfScore) return "请选择自评分数（1~5）";
    const hp = hardPoint.trim();
    if (hp.length < 5) return "请填写今天的难点（至少 5 个字）";
    if (hp.length > 300) return "今天的难点太长了（最多 300 字）";
    if (needHelp) {
      const hd = helpDetail.trim();
      if (hd.length < 10) return "你选择了需要帮助，请写清楚哪里需要帮助（至少 10 个字）";
      if (hd.length > 500) return "需要帮助的说明太长了（最多 500 字）";
    }
    if (note.trim().length > 500) return "备注太长了（最多 500 字）";
    if (doneCount < 0) return "完成任务数不能为负数";
    if (doneCount > 200) return "完成任务数太夸张了（最多 200）";
    return "";
  }

  async function onSaveToDb() {
    const err = validate();
    if (err) { setErrText(err); setErrOpen(true); return; }

    const uid = userId as string;
    const hp = hardPoint.trim();
    const hd = helpDetail.trim();
    const notePlain = note.trim();

    setSaving(true);

    const payload = {
      difficulty: mapDifficultyToLabel(difficulty!),
      mood: mapMoodToLabel(mood!),
      completedCount: doneCount,
      helpNeeded: needHelp,
      difficultyNote: hp,
      helpDetail: needHelp ? hd : "",
      selfScore: selfScore!,
      notes: notePlain ? notePlain : null,
      dateISO: todayISO(),
    };

    try {
      const headers = new Headers();
      headers.set("Content-Type", "application/json");
      headers.set("x-user-id", uid);
      const res = await fetch(`/api/student/feedback/today`, { method: "POST", headers, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) throw new Error(data?.error || "保存失败");

      saveFeedback({
        difficulty: difficulty!,
        mood: mood!,
        doneCount,
        selfScore: selfScore!,
        needHelp,
        helpDetail: needHelp ? hd : "",
        note: notePlain,
      });

      setOkText("已保存到数据库，并同步给老师。");
      setOkOpen(true);
      if (data?.feedback) setExistingDb(data.feedback as TodayFeedback);
      clearDraft(uid, payload.dateISO);
    } catch (e: any) {
      setErrText(e?.message || "保存失败");
      setErrOpen(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <Modal open={errOpen} title="填写有问题" description={errText} confirmText="我知道了" cancelText="关闭" onClose={() => setErrOpen(false)} onConfirm={() => setErrOpen(false)} />
      <Modal open={okOpen} title="保存成功" description={okText} confirmText="确认" cancelText="关闭" onClose={() => setOkOpen(false)} onConfirm={() => setOkOpen(false)} />

      {/* Header */}
      <div className="fb-page-header">
        <div className="fb-header-top">
          <h1 className="fb-page-title">今日反馈</h1>
          <span className="fb-page-date">{mounted ? dateISO : ""}</span>
        </div>
        <p className="fb-page-desc">记录今天的学习状态，帮助老师了解你的需求</p>
      </div>

      {/* Progress */}
      <div className="fb-progress">
        <div className="fb-progress-bg">
          <div className="fb-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
        <div className="fb-progress-label">已完成 {answeredCount} / {totalQuestions} 项</div>
      </div>

      {/* Form cards */}
      <div className="fb-form-cards">

        {/* Q1: Difficulty */}
        <div className="fb-form-card">
          <div className="fb-q-label">
            <span className="fb-q-num">1</span>
            难度
          </div>
          <div className="fb-pill-options">
            {(["easy", "ok", "hard"] as Diff[]).map((d) => (
              <button key={d} className={`fb-pill-option${difficulty === d ? " selected" : ""}`} onClick={() => setDifficulty(d)}>
                {d === "easy" ? "简单" : d === "ok" ? "中等" : "困难"}
              </button>
            ))}
          </div>
        </div>

        {/* Q2: Mood (5 emoji options) */}
        <div className="fb-form-card">
          <div className="fb-q-label">
            <span className="fb-q-num">2</span>
            心情
          </div>
          <div className="fb-emoji-options">
            {MOOD_OPTIONS.map((opt) => (
              <div key={opt.value} className="fb-emoji-wrap">
                <button className={`fb-emoji-option${mood === opt.value ? " selected" : ""}`} onClick={() => setMood(opt.value)}>
                  {opt.emoji}
                </button>
                <span className="fb-emoji-label">{opt.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Q3: Tasks completed */}
        <div className="fb-form-card">
          <div className="fb-q-label">
            <span className="fb-q-num">3</span>
            今天完成了几项任务
          </div>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            className="fb-num-input"
            value={doneCountInput}
            onChange={(e) => {
              const raw = e.target.value;
              if (raw === "") { setDoneCountInput(""); return; }
              if (!/^\d+$/.test(raw)) return;
              setDoneCountInput(String(Number(raw)));
            }}
            onBlur={() => { if (doneCountInput === "") setDoneCountInput("0"); }}
          />
        </div>

        {/* Q4: Self rating */}
        <div className="fb-form-card">
          <div className="fb-q-label">
            <span className="fb-q-num">4</span>
            自评分数
            <span className="fb-q-required">必填</span>
          </div>
          <div className="fb-star-options">
            {([1, 2, 3, 4, 5] as const).map((n) => (
              <button key={n} className={`fb-star-option${selfScore !== undefined && n <= selfScore ? " selected" : ""}`} onClick={() => setSelfScore(n)}>
                {n}
              </button>
            ))}
          </div>
        </div>

        {/* Q5: Difficulty point */}
        <div className="fb-form-card">
          <div className="fb-q-label">
            <span className="fb-q-num">5</span>
            今天难点在哪里
            <span className="fb-q-required">必填</span>
          </div>
          <textarea
            className="fb-textarea"
            value={hardPoint}
            onChange={(e) => setHardPoint(e.target.value)}
            placeholder="例如：二次函数配方法不会，容易漏掉符号"
          />
          <div className="fb-char-count">{hardPoint.length} / 300</div>
        </div>

        {/* Q6: Need help */}
        <div className="fb-form-card">
          <div className="fb-q-label">
            <span className="fb-q-num">6</span>
            需要老师帮助吗？
          </div>
          <div className="fb-pill-options">
            <button className={`fb-pill-option${!needHelp ? " selected" : ""}`} onClick={() => setNeedHelp(false)}>不需要</button>
            <button className={`fb-pill-option${needHelp ? " selected" : ""}`} onClick={() => setNeedHelp(true)}>需要帮助</button>
          </div>

          {needHelp && (
            <div className="fb-help-sub">
              <div className="fb-help-sub-label">哪里需要帮助（必填）</div>
              <textarea
                className="fb-textarea"
                value={helpDetail}
                onChange={(e) => setHelpDetail(e.target.value)}
                placeholder="例如：希望老师帮我指出卡住的那一步，并给出正确推导链"
              />
              <div className="fb-char-count">{helpDetail.length} / 500</div>
            </div>
          )}
        </div>

        {/* Q7: Notes */}
        <div className="fb-form-card">
          <div className="fb-q-label">
            <span className="fb-q-num">7</span>
            备注
            <span className="fb-q-optional">可选</span>
          </div>
          <textarea
            className="fb-textarea"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="随便写点备注也可以（最多 500 字）"
          />
          <div className="fb-char-count">{note.length} / 500</div>
        </div>

      </div>

      {/* Submit */}
      <div className="fb-submit">
        <button className="fb-submit-btn" onClick={onSaveToDb} disabled={saving || userLoading || !userId}>
          {saving ? "保存中…" : existingDb ? "更新今日反馈" : "提交今日反馈"}
        </button>
        <div className="fb-autosave-hint">
          <svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>
          {saving ? "处理中…" : existingDb ? "已存在今日记录（再次保存会覆盖）" : "页面会自动保存草稿，可放心离开"}
        </div>
      </div>
    </div>
  );
}
