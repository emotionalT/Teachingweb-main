"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as math from "mathjs";

interface Parameter {
  name: string;
  label: string;
  min: number;
  max: number;
  step: number;
  default: number;
}

interface FunctionExpression {
  formula: string;
  color?: string;
  label?: string;
}

interface FunctionWidgetConfig {
  title?: string;
  expressions?: FunctionExpression[];
  formula?: string;
  parameters?: Parameter[];
  xRange?: [number, number];
  yRange?: [number, number];
  showGrid?: boolean;
  showZeros?: boolean;
  showIntersections?: boolean;
  showExtrema?: boolean;
  showDerivative?: boolean;
  showIntegral?: boolean;
  integralRange?: [number, number];
}

interface FunctionWidgetProps {
  config: FunctionWidgetConfig;
  preview?: boolean;
}

type XYPoint = { x: number; y: number };
type DragState = {
  sx: number;
  sy: number;
  xr: [number, number];
  yr: [number, number];
};

const DEFAULT_COLORS = ["#2563eb", "#16a34a", "#dc2626", "#d97706", "#7c3aed", "#0f766e"];
const ANALYSIS_COLORS = { zero: "#16a34a", extrema: "#f59e0b", intersection: "#0ea5e9", derivative: "#f97316", integral: "#60a5fa" };
const REVEAL_MS = 1000;
const PLOT_H = 460;

function clamp(v: number, min: number, max: number) { return Math.min(max, Math.max(min, v)); }
function fin(v: unknown, fb: number) { const n = typeof v === "number" ? v : Number(v); return Number.isFinite(n) ? n : fb; }
function fmt(v: number) { return Number.isFinite(v) ? Number(v.toFixed(4)).toString() : "0"; }

function normExpr(cfg: FunctionWidgetConfig): FunctionExpression[] {
  if (Array.isArray(cfg.expressions) && cfg.expressions.length > 0) {
    const out = cfg.expressions
      .map((e, i) => ({ formula: typeof e?.formula === "string" ? e.formula.trim() : "", color: e?.color || DEFAULT_COLORS[i % DEFAULT_COLORS.length], label: e?.label }))
      .filter((e) => !!e.formula);
    if (out.length > 0) return out;
  }
  if (typeof cfg.formula === "string" && cfg.formula.trim()) return [{ formula: cfg.formula.trim(), color: DEFAULT_COLORS[0], label: "Function 1" }];
  return [{ formula: "y = x", color: DEFAULT_COLORS[0], label: "Function 1" }];
}

function normParams(raw: unknown): Parameter[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((p, i) => {
    const name = typeof p?.name === "string" ? p.name.trim() : "";
    if (!name) return null;
    const min = fin(p?.min, -10);
    const max = fin(p?.max, 10);
    const step = Math.max(0.0001, Math.abs(fin(p?.step, 0.1)));
    const d = clamp(fin(p?.default, (min + max) / 2), Math.min(min, max), Math.max(min, max));
    return { name, label: typeof p?.label === "string" ? p.label : `Parameter ${i + 1}`, min: Math.min(min, max), max: Math.max(min, max), step, default: d };
  }).filter((p): p is Parameter => !!p);
}

function normRange(raw: unknown, fb: [number, number]): [number, number] {
  if (!Array.isArray(raw) || raw.length !== 2) return fb;
  const a = fin(raw[0], NaN), b = fin(raw[1], NaN);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a === b) return fb;
  return [Math.min(a, b), Math.max(a, b)];
}

function bodyOf(formula: string): string | null {
  const t = formula.trim();
  if (!t) return null;
  if (/^[^=]+[<>]=?[^=]+$/.test(t)) return null;
  const idx = t.indexOf("=");
  if (idx >= 0) return t.slice(idx + 1).trim() || null;
  return t;
}

function evalBody(body: string, x: number, params: Record<string, number>): number | null {
  try {
    const value = math.evaluate(body.replace(/\u03c0/g, "pi"), { x, pi: Math.PI, e: Math.E, ...params });
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  } catch { return null; }
}

function deriv(body: string, x: number, params: Record<string, number>): number | null {
  const h = Math.max(1e-4, Math.abs(x) * 1e-4);
  const l = evalBody(body, x - h, params), r = evalBody(body, x + h, params);
  return l === null || r === null ? null : (r - l) / (2 * h);
}

function bisect(fn: (x: number) => number | null, l0: number, r0: number): number | null {
  let l = l0, r = r0, fl = fn(l), fr = fn(r);
  if (fl === null || fr === null) return null;
  if (fl === 0) return l;
  if (fr === 0) return r;
  if (fl * fr > 0) return null;
  for (let i = 0; i < 34; i += 1) {
    const m = (l + r) / 2, fm = fn(m);
    if (fm === null) return null;
    if (Math.abs(fm) < 1e-8) return m;
    if (fl * fm <= 0) { r = m; fr = fm; } else { l = m; fl = fm; }
  }
  return (l + r) / 2;
}

function uniqSorted(vals: number[], tol = 0.08): number[] {
  const s = [...vals].sort((a, b) => a - b);
  const out: number[] = [];
  s.forEach((v) => { if (out.length === 0 || Math.abs(v - out[out.length - 1]) > tol) out.push(v); });
  return out;
}

function zeros(body: string, p: Record<string, number>, xr: [number, number]): XYPoint[] {
  const [a, b] = xr, n = 320, st = (b - a) / n, roots: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const x1 = a + i * st, x2 = x1 + st;
    const y1 = evalBody(body, x1, p), y2 = evalBody(body, x2, p);
    if (y1 === null || y2 === null) continue;
    if (Math.abs(y1) < 1e-4) roots.push(x1);
    if (y1 * y2 <= 0) { const r = bisect((x) => evalBody(body, x, p), x1, x2); if (r !== null) roots.push(r); }
  }
  return uniqSorted(roots).slice(0, 8).map((x) => ({ x, y: 0 }));
}

function extrema(body: string, p: Record<string, number>, xr: [number, number]): XYPoint[] {
  const [a, b] = xr, n = 240, st = (b - a) / n, xs: number[] = [];
  for (let i = 1; i < n; i += 1) {
    const x1 = a + (i - 1) * st, x2 = x1 + st;
    const d1 = deriv(body, x1, p), d2 = deriv(body, x2, p);
    if (d1 === null || d2 === null) continue;
    if (d1 * d2 <= 0) { const r = bisect((x) => deriv(body, x, p), x1, x2); if (r !== null) xs.push(r); }
  }
  return uniqSorted(xs).slice(0, 8).map((x) => ({ x, y: evalBody(body, x, p) ?? 0 }));
}

function intersects(bodies: string[], p: Record<string, number>, xr: [number, number]): XYPoint[] {
  if (bodies.length < 2) return [];
  const [a, b] = xr, n = 260, st = (b - a) / n;
  const out: XYPoint[] = [];
  for (let i = 0; i < bodies.length; i += 1) for (let j = i + 1; j < bodies.length; j += 1) {
    for (let k = 0; k < n; k += 1) {
      const x1 = a + k * st, x2 = x1 + st;
      const f1 = (() => { const l = evalBody(bodies[i], x1, p), r = evalBody(bodies[j], x1, p); return l === null || r === null ? null : l - r; })();
      const f2 = (() => { const l = evalBody(bodies[i], x2, p), r = evalBody(bodies[j], x2, p); return l === null || r === null ? null : l - r; })();
      if (f1 === null || f2 === null || f1 * f2 > 0) continue;
      const x = bisect((v) => { const l = evalBody(bodies[i], v, p), r = evalBody(bodies[j], v, p); return l === null || r === null ? null : l - r; }, x1, x2);
      if (x === null) continue;
      const y = evalBody(bodies[i], x, p);
      if (y === null) continue;
      if (!out.some((q) => Math.abs(q.x - x) < 0.1 && Math.abs(q.y - y) < 0.1)) out.push({ x, y });
      if (out.length >= 8) return out;
    }
  }
  return out;
}

function integral(body: string, p: Record<string, number>, r: [number, number]): number | null {
  const [a, b] = r, n = 800, h = (b - a) / n;
  let sum = 0, used = 0;
  for (let i = 0; i <= n; i += 1) {
    const x = a + i * h, y = evalBody(body, x, p);
    if (y === null) continue;
    sum += (i === 0 || i === n ? 0.5 : 1) * y; used += 1;
  }
  return used < n / 8 ? null : sum * h;
}

function sx(x: number, xr: [number, number], w: number) { return ((x - xr[0]) / (xr[1] - xr[0])) * w; }
function sy(y: number, yr: [number, number], h: number) { return ((yr[1] - y) / (yr[1] - yr[0])) * h; }
function wx(px: number, xr: [number, number], w: number) { return xr[0] + (px / w) * (xr[1] - xr[0]); }
function wy(py: number, yr: [number, number], h: number) { return yr[1] - (py / h) * (yr[1] - yr[0]); }

function curvePaths(fn: (x: number) => number | null, xr: [number, number], yr: [number, number], w: number, h: number, n: number): string[] {
  const out: string[] = [];
  const ymin = yr[0], ymax = yr[1], span = ymax - ymin;
  let seg: string[] = [], prev: number | null = null;
  for (let i = 0; i <= n; i += 1) {
    const x = xr[0] + (i / n) * (xr[1] - xr[0]), y = fn(x);
    const ok = y !== null && Number.isFinite(y) && y > ymin - 0.4 * span && y < ymax + 0.4 * span;
    if (!ok) { if (seg.length > 1) out.push(seg.join(" ")); seg = []; prev = null; continue; }
    if (prev !== null && Math.abs(y - prev) > 1.2 * span) { if (seg.length > 1) out.push(seg.join(" ")); seg = []; }
    seg.push(`${seg.length === 0 ? "M" : "L"} ${sx(x, xr, w).toFixed(2)} ${sy(y, yr, h).toFixed(2)}`);
    prev = y;
  }
  if (seg.length > 1) out.push(seg.join(" "));
  return out;
}

export default function FunctionWidget({ config, preview = false }: FunctionWidgetProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const revealPlayedRef = useRef(false);
  const revealTimerRef = useRef<number | null>(null);

  const cfgKey = useMemo(() => JSON.stringify(config || {}), [config]);
  const stable = useMemo<FunctionWidgetConfig>(() => { try { return JSON.parse(cfgKey); } catch { return {}; } }, [cfgKey]);
  const baseExpr = useMemo(() => normExpr(stable), [stable]);
  const baseParams = useMemo(() => normParams(stable.parameters), [stable.parameters]);
  const baseXR = useMemo(() => normRange(stable.xRange, [-10, 10]), [stable.xRange]);
  const baseYR = useMemo(() => normRange(stable.yRange, [-10, 10]), [stable.yRange]);

  const [expr, setExpr] = useState<FunctionExpression[]>(baseExpr);
  const [paramVals, setParamVals] = useState<Record<string, number>>({});
  const [xr, setXr] = useState<[number, number]>(baseXR);
  const [yr, setYr] = useState<[number, number]>(baseYR);
  const [size, setSize] = useState({ w: 0, h: PLOT_H });
  const [dragging, setDragging] = useState(false);
  const [reveal, setReveal] = useState<"hidden" | "playing" | "done">("hidden");

  useEffect(() => {
    const vals: Record<string, number> = {};
    baseParams.forEach((p) => { vals[p.name] = p.default; });
    setExpr(baseExpr);
    setParamVals(vals);
    setXr(baseXR);
    setYr(baseYR);
    setReveal(preview ? "done" : "hidden");
  }, [cfgKey, baseExpr, baseParams, baseXR, baseYR, preview]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => setSize({ w: Math.max(320, Math.floor(entries[0]?.contentRect.width || 0)), h: PLOT_H }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (size.w <= 0) return;
    if (preview) { setReveal("done"); return; }
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion || revealPlayedRef.current) { setReveal("done"); return; }
    revealPlayedRef.current = true;
    setReveal("playing");
    revealTimerRef.current = window.setTimeout(() => { setReveal("done"); revealTimerRef.current = null; }, REVEAL_MS);
    return () => { if (revealTimerRef.current !== null) window.clearTimeout(revealTimerRef.current); };
  }, [preview, size.w]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const d = dragRef.current;
      if (!d || preview || size.w <= 0) return;
      const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
      const xSpan = d.xr[1] - d.xr[0], ySpan = d.yr[1] - d.yr[0];
      setXr([d.xr[0] - (dx / size.w) * xSpan, d.xr[1] - (dx / size.w) * xSpan]);
      setYr([d.yr[0] + (dy / size.h) * ySpan, d.yr[1] + (dy / size.h) * ySpan]);
    };
    const onUp = () => { if (dragRef.current) { dragRef.current = null; setDragging(false); } };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => { window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
  }, [preview, size.h, size.w]);

  const scope = useMemo(() => {
    const s: Record<string, number> = {};
    baseParams.forEach((p) => { s[p.name] = Number.isFinite(paramVals[p.name]) ? paramVals[p.name] : p.default; });
    return s;
  }, [baseParams, paramVals]);

  const bodies = useMemo(() => expr.map((e) => bodyOf(e.formula)), [expr]);
  const validBodies = useMemo(() => bodies.filter((b): b is string => !!b), [bodies]);
  const sampleN = size.w < 700 ? 420 : 680;

  const mainCurves = useMemo(() => expr.map((e, i) => ({ color: e.color || DEFAULT_COLORS[i % DEFAULT_COLORS.length], paths: bodies[i] ? curvePaths((x) => evalBody(bodies[i]!, x, scope), xr, yr, size.w, size.h, sampleN) : [] })), [bodies, expr, scope, size.h, size.w, sampleN, xr, yr]);
  const derivCurves = useMemo(() => !stable.showDerivative ? [] : validBodies.map((b) => curvePaths((x) => deriv(b, x, scope), xr, yr, size.w, size.h, sampleN)), [scope, sampleN, size.h, size.w, stable.showDerivative, validBodies, xr, yr]);
  const zeroPts = useMemo(() => stable.showZeros && validBodies[0] ? zeros(validBodies[0], scope, xr) : [], [scope, stable.showZeros, validBodies, xr]);
  const extPts = useMemo(() => stable.showExtrema && validBodies[0] ? extrema(validBodies[0], scope, xr) : [], [scope, stable.showExtrema, validBodies, xr]);
  const intPts = useMemo(() => stable.showIntersections ? intersects(validBodies, scope, xr) : [], [scope, stable.showIntersections, validBodies, xr]);

  const integralInfo = useMemo(() => {
    if (!stable.showIntegral || !validBodies[0] || size.w <= 0) return { range: null as [number, number] | null, value: null as number | null, path: null as string | null };
    const r = normRange(stable.integralRange, [Math.max(xr[0], -2), Math.min(xr[1], 2)]);
    const left = clamp(r[0], xr[0], xr[1]), right = clamp(r[1], xr[0], xr[1]);
    if (right - left < 1e-5) return { range: null, value: null, path: null };
    const range: [number, number] = [left, right];
    const value = integral(validBodies[0], scope, range);
    const pts: XYPoint[] = [];
    for (let i = 0; i <= 220; i += 1) { const x = left + ((right - left) * i) / 220; const y = evalBody(validBodies[0], x, scope); if (y !== null && Number.isFinite(y)) pts.push({ x, y }); }
    if (pts.length < 2) return { range, value, path: null };
    let d = `M ${sx(pts[0].x, xr, size.w).toFixed(2)} ${sy(0, yr, size.h).toFixed(2)} `;
    pts.forEach((p) => { d += `L ${sx(p.x, xr, size.w).toFixed(2)} ${sy(p.y, yr, size.h).toFixed(2)} `; });
    d += `L ${sx(pts[pts.length - 1].x, xr, size.w).toFixed(2)} ${sy(0, yr, size.h).toFixed(2)} Z`;
    return { range, value, path: d };
  }, [scope, size.h, size.w, stable.integralRange, stable.showIntegral, validBodies, xr, yr]);

  const hasCurve = mainCurves.some((c) => c.paths.length > 0);

  return (
    <div style={{ padding: 14, border: "2px solid #d7e0ee", borderRadius: 12, background: "#fff", marginBottom: 16 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ background: "#e0ecff", color: "#1e3a8a", padding: "4px 10px", borderRadius: 6, fontSize: 12, fontWeight: 900 }}>Function</span>
          {config.title && <span style={{ fontSize: 13, fontWeight: 800, color: "#1e293b" }}>{config.title}</span>}
        </div>
      </div>

      <div
        ref={wrapRef}
        style={{ width: "100%", height: PLOT_H, borderRadius: 10, overflow: "hidden", border: "1px solid #e2e8f0", background: "#fff", cursor: preview ? "default" : dragging ? "grabbing" : "grab", clipPath: reveal === "done" ? "inset(0 0 0 0)" : "inset(0 100% 0 0)", animation: reveal === "playing" ? `function-widget-reveal ${REVEAL_MS}ms cubic-bezier(0.22, 1, 0.36, 1) forwards` : "none" }}
        onWheel={(e) => {
          if (preview || size.w <= 0) return;
          e.preventDefault();
          const rect = e.currentTarget.getBoundingClientRect();
          const px = clamp(e.clientX - rect.left, 0, rect.width), py = clamp(e.clientY - rect.top, 0, rect.height);
          const x = wx(px, xr, size.w), y = wy(py, yr, size.h), factor = e.deltaY > 0 ? 1.08 : 0.92;
          const nx = clamp((xr[1] - xr[0]) * factor, 0.25, 400), ny = clamp((yr[1] - yr[0]) * factor, 0.25, 400);
          const rx = px / size.w, ry = py / size.h;
          const x0 = x - nx * rx, y1 = y + ny * ry;
          setXr([x0, x0 + nx]); setYr([y1 - ny, y1]);
        }}
        onMouseDown={(e) => { if (preview || size.w <= 0) return; dragRef.current = { sx: e.clientX, sy: e.clientY, xr: [xr[0], xr[1]], yr: [yr[0], yr[1]] }; setDragging(true); }}
      >
        {size.w > 0 && (
          <svg width={size.w} height={size.h} viewBox={`0 0 ${size.w} ${size.h}`}>
            {stable.showGrid !== false && (
              <>
                {Array.from({ length: 10 }, (_, i) => xr[0] + ((xr[1] - xr[0]) * i) / 9).map((x, i) => <line key={`gx-${i}`} x1={sx(x, xr, size.w)} y1={0} x2={sx(x, xr, size.w)} y2={size.h} stroke="#e5e7eb" strokeWidth={1} />)}
                {Array.from({ length: 8 }, (_, i) => yr[0] + ((yr[1] - yr[0]) * i) / 7).map((y, i) => <line key={`gy-${i}`} x1={0} y1={sy(y, yr, size.h)} x2={size.w} y2={sy(y, yr, size.h)} stroke="#e5e7eb" strokeWidth={1} />)}
              </>
            )}
            {xr[0] <= 0 && xr[1] >= 0 && <line x1={sx(0, xr, size.w)} y1={0} x2={sx(0, xr, size.w)} y2={size.h} stroke="#64748b" strokeWidth={1.5} />}
            {yr[0] <= 0 && yr[1] >= 0 && <line x1={0} y1={sy(0, yr, size.h)} x2={size.w} y2={sy(0, yr, size.h)} stroke="#64748b" strokeWidth={1.5} />}
            {integralInfo.path && <path d={integralInfo.path} fill={ANALYSIS_COLORS.integral} fillOpacity={0.22} stroke="none" />}
            {mainCurves.map((c, i) => c.paths.map((d, j) => <path key={`c-${i}-${j}`} d={d} fill="none" stroke={c.color} strokeWidth={2.2} />))}
            {derivCurves.map((arr, i) => arr.map((d, j) => <path key={`d-${i}-${j}`} d={d} fill="none" stroke={ANALYSIS_COLORS.derivative} strokeWidth={1.7} strokeDasharray="8 6" opacity={0.85} />))}
            {zeroPts.map((p, i) => <circle key={`z-${i}`} cx={sx(p.x, xr, size.w)} cy={sy(p.y, yr, size.h)} r={4.2} fill={ANALYSIS_COLORS.zero} stroke="#fff" strokeWidth={1.2} />)}
            {extPts.map((p, i) => <circle key={`e-${i}`} cx={sx(p.x, xr, size.w)} cy={sy(p.y, yr, size.h)} r={4.2} fill={ANALYSIS_COLORS.extrema} stroke="#fff" strokeWidth={1.2} />)}
            {intPts.map((p, i) => <circle key={`i-${i}`} cx={sx(p.x, xr, size.w)} cy={sy(p.y, yr, size.h)} r={4.2} fill={ANALYSIS_COLORS.intersection} stroke="#fff" strokeWidth={1.2} />)}
          </svg>
        )}
      </div>

      {!hasCurve && <div style={{ marginTop: 8, padding: 10, borderRadius: 8, background: "#fee2e2", border: "1px solid #fca5a5", color: "#991b1b", fontSize: 12, fontWeight: 700 }}>No valid function expression to draw.</div>}

      {!preview && (
        <div style={{ marginTop: 10, display: "grid", gap: 12 }}>
          <div style={{ border: "1px solid #e2e8f0", borderRadius: 8, padding: 10, background: "#f8fafc" }}>
            <div style={{ fontSize: 12, fontWeight: 900, color: "#334155", marginBottom: 8 }}>Expressions</div>
            {expr.map((e, i) => (
              <div key={`expr-${i}`} style={{ display: "grid", gridTemplateColumns: "16px 1fr", gap: 8, marginBottom: 8 }}>
                <span style={{ width: 12, height: 12, borderRadius: 999, marginTop: 10, background: e.color || DEFAULT_COLORS[i % DEFAULT_COLORS.length] }} />
                <input type="text" value={e.formula} onChange={(ev) => { const n = [...expr]; n[i] = { ...n[i], formula: ev.target.value }; setExpr(n); }} style={{ width: "100%", padding: "8px 10px", borderRadius: 6, border: "1px solid #cbd5e1", fontSize: 13, fontFamily: "monospace" }} />
              </div>
            ))}
          </div>
          {baseParams.length > 0 && (
            <div style={{ border: "1px solid #e2e8f0", borderRadius: 8, padding: 10, background: "#f8fafc" }}>
              <div style={{ fontSize: 12, fontWeight: 900, color: "#334155", marginBottom: 8 }}>Parameters</div>
              {baseParams.map((p) => {
                const v = Number.isFinite(paramVals[p.name]) ? paramVals[p.name] : p.default;
                return (
                  <div key={`p-${p.name}`} style={{ marginBottom: 10 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: "#1f2937" }}>{p.label}</span>
                      <span style={{ fontSize: 12, fontWeight: 700, color: "#475569" }}>{p.name} = {fmt(v)}</span>
                    </div>
                    <input type="range" min={p.min} max={p.max} step={p.step} value={v} onChange={(ev) => { const n = parseFloat(ev.target.value); setParamVals((prev) => ({ ...prev, [p.name]: Number.isFinite(n) ? n : p.default })); }} style={{ width: "100%" }} />
                  </div>
                );
              })}
            </div>
          )}
          <div style={{ marginTop: 2, fontSize: 12, color: "#64748b", fontWeight: 700 }}>Drag to pan, scroll to zoom. You can edit formulas and sliders in real time.</div>
        </div>
      )}

      {(zeroPts.length > 0 || extPts.length > 0 || intPts.length > 0) && <div style={{ marginTop: 8, fontSize: 12, color: "#475569", fontWeight: 700 }}>Analysis: zeros {zeroPts.length}, extrema {extPts.length}, intersections {intPts.length}</div>}
      {integralInfo.range && integralInfo.value !== null && <div style={{ marginTop: 6, fontSize: 12, color: "#1e3a8a", fontWeight: 700 }}>Integral [{fmt(integralInfo.range[0])}, {fmt(integralInfo.range[1])}] = {fmt(integralInfo.value)}</div>}
      {preview && <div style={{ marginTop: 8, fontSize: 12, color: "#64748b", fontWeight: 700 }}>Preview mode</div>}

      <style>{`
        @keyframes function-widget-reveal {
          from { clip-path: inset(0 100% 0 0); opacity: 0.92; }
          to { clip-path: inset(0 0 0 0); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
