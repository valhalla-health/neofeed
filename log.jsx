// ============================================================
// Daily log + trends view
// ============================================================
const D_L = window.NEOFEED_DATA;

// Safe number formatter — handles strings / null from GAS. At most `d`
// decimals and never a trailing zero: "3.0 g/kg" can be read as 30 (Praew,
// 2026-09-22) — D_L.displayNum.
const n = (v, d = 1) => D_L.displayNum(v, d);

// The colour of the latest figure on its band: red past 0.7 x the low end or
// 1.3 x the high end. Energy above its band is amber at any figure (Pp,
// 2026-12-25), and GIR is red only past GIR_HARD_HI, as in the Calculator: its
// band is by day since then, and 1.3 x a DOL 1 band is well inside the limit.
// Protein, for the same reason, is never red below PROTEIN_HARD_HI.
function trendStatus(metricKey, y, [lo, hi]) {
  if (y >= lo && y <= hi) return "ok";
  if (y > hi && metricKey === "kcal") return "warn";
  if (metricKey === "gir") return D_L.girStatus(y) === "crit" ? "crit" : "warn";
  const redAbove = metricKey === "pro" ? Math.max(hi * 1.3, D_L.PROTEIN_HARD_HI) : hi * 1.3;
  return y < lo * 0.7 || y > redAbove ? "crit" : "warn";
}

// ============================================================
// TrendGraph — single-metric trend with target zone + axis toggle
// ============================================================
// Metric configs: target zones derived from the rule set's tables (D_L.ruleTablesFor) / KCMH practice
// Score = entry[key]; x = DOL or DayAdmit (entry.dol - admitDol)
// ============================================================
// Target picker — switches between PN and EN regimes per entry.
// Trigger: Full EN (D_L.isFullEn, MEN never counts) → ENTERAL_TARGETS, else TPN_TARGETS.
// Returns [lo, hi] or null when no target band applies in that mode.
function pickTarget(metricKey, entry, patient) {
  // The bands of the patient's rule set (data.js ruleTablesFor), as the Calculator reads them.
  const RT = D_L.ruleTablesFor(patient);
  if (!entry) return null;
  const isEN = D_L.isFullEn(entry);
  // Re-derived from the row's date, not the stored snapshot — a stale `dol`
  // would pick the wrong day's TPN target band (see D_L.entryDol).
  const dol = D_L.entryDol(patient, entry);
  const wt  = entry.weight || patient?.bw || 1000;
  if (isEN) {
    if (metricKey === "kcal")  return RT.ENTERAL_TARGETS.kcal();
    if (metricKey === "pro")   return RT.ENTERAL_TARGETS.protein();
    if (metricKey === "gir")   return null; // GIR n/a when fully enteral
    if (metricKey === "fluid") return RT.TARGETS.fluidBand(dol, wt, patient?.bw, patient?.ga);
    if (metricKey === "na")    return RT.ENTERAL_TARGETS.na();
    if (metricKey === "k")     return RT.ENTERAL_TARGETS.k();
    if (metricKey === "ca")    return RT.ENTERAL_TARGETS.ca();
    if (metricKey === "p")     return RT.ENTERAL_TARGETS.p();
  } else {
    if (metricKey === "kcal")  return RT.TPN_TARGETS.kcal(dol, wt, patient?.bw, patient?.ga);
    if (metricKey === "pro")   return RT.TPN_TARGETS.protein(dol, wt, patient?.bw, patient?.ga);
    if (metricKey === "gir")   return RT.TARGETS.girTarget(dol, wt, patient?.bw, patient?.ga);
    if (metricKey === "fluid") return RT.TARGETS.fluidBand(dol, wt, patient?.bw, patient?.ga);
    // Na and K also take the weight group (Jochum 2018 < 1500 g), on the
    // fluid tier's weight, as the Calculator's tiles do.
    if (metricKey === "na")    return RT.TPN_TARGETS.na(dol, wt, patient?.bw, patient?.ga);
    if (metricKey === "k")     return RT.TPN_TARGETS.k(dol, wt, patient?.bw, patient?.ga);
    if (metricKey === "ca")    return RT.TPN_TARGETS.ca(dol, wt, patient?.bw, patient?.ga);
    if (metricKey === "p")     return RT.TPN_TARGETS.p(dol, wt, patient?.bw, patient?.ga);
  }
  return null;
}

const METRICS = [
  // Weight leads the row (Pp, 2026-09-24: "ให้ weight มาอยู่ก่อนหน้า energy").
  // It sat last, behind eight nutrients, so on a phone it was reached only by
  // scrolling the chip row to its far end. Energy stays the default metric.
  { key: "weight", label: "Weight",    unit: "g",         color: "oklch(50% 0.12 25)",   yMax: null, ticks: null },
  // Energy is blue, not the dark green it was: that green sat on top of the
  // green target band and the two read as one (Praew, 2026-09-23).
  { key: "kcal",   label: "Energy",    unit: "kcal/kg/d", color: "oklch(50% 0.15 250)", yMax: 160, ticks: [0, 30, 60, 90, 120, 150] },
  { key: "pro",    label: "Protein",   unit: "g/kg/d",    color: "oklch(55% 0.13 155)",  yMax: 5,   ticks: [0, 1, 2, 3, 4, 5] },
  { key: "gir",    label: "GIR",       unit: "mg/kg/min", color: "oklch(58% 0.14 35)",   yMax: 14,  ticks: [0, 2, 4, 6, 8, 10, 12, 14] },
  { key: "fluid",  label: "Fluid",     unit: "mL/kg/d",   color: "oklch(56% 0.11 280)",  yMax: 200, ticks: [0, 40, 80, 120, 160, 200] },
  { key: "na",     label: "Sodium",    unit: "mEq/kg/d",  color: "oklch(64% 0.13 60)",   yMax: 8,   ticks: [0, 2, 4, 6, 8] },
  { key: "k",      label: "Potassium", unit: "mEq/kg/d",  color: "oklch(60% 0.13 320)",  yMax: 6,   ticks: [0, 1, 2, 3, 4, 5, 6] },
  { key: "ca",     label: "Calcium",   unit: "mg/kg/d",   color: "oklch(58% 0.12 95)",   yMax: 220, ticks: [0, 50, 100, 150, 200] },
  { key: "p",      label: "Phosphorus",unit: "mg/kg/d",   color: "oklch(54% 0.13 340)",  yMax: 130, ticks: [0, 25, 50, 75, 100, 125] },
];

// Milk alone, as the order records it: a counted feed, no TPN bag, no lipid and
// no other IV fluid. Not D.isFullEn, which reads the feed only: it misses a
// milk-only infant under 120 mL/kg/d and hides one who still has a drip. A row
// that never recorded its TPN cannot say, so it falls back to Full EN.
function isMilkOnly(e) {
  const ci = e.calcInput || {};
  if (!("noTpn" in ci) && !("totalTPN_mL" in ci)) return D_L.isFullEn(e);
  const noTpn = D_L.orderIsNoTpn(e);
  return !ci.isMEN && Number(e.enVolPerKg) > 0 && !(Number(ci.otherIV_mL) > 0)
    && (noTpn || !(Number(ci.totalTPN_mL) > 0 || Number(ci.lipidPerKg) > 0));
}

function TrendGraph({ entries, patient }) {
  const [metricKey, setMetricKey] = React.useState("kcal");
  const [xMode, setXMode] = React.useState("dayAdmit"); // "dol" | "dayAdmit"
  const [hover, setHover] = React.useState(null);
  const svgRef = React.useRef(null);

  const metric = METRICS.find(m => m.key === metricKey);

  // The admission day's DOL, from the anchor (D_L.admissionDol) — not the first
  // weights[] row, which is the birth row for any record with a birth
  // measurement and put every point days too far into the admission.
  const admitDol = D_L.admissionDol(patient);

  // map entries → {x, y, raw}. Each point's DOL is re-derived from the row's
  // calendar date (D_L.entryDol) rather than read off the stored `dol`
  // column, so a row written before the admission date was set — or before a
  // later correction to it — plots on the day it was actually recorded
  // instead of collapsing onto DOL 1.
  const points = React.useMemo(() => metricKey === "weight"
    // Weight is the one series every screen reads (D_L.weightSeries): growth-
    // chart measurements and order weights, the measurement winning on a day
    // with both. It plotted the orders alone, so "Latest" here disagreed with
    // the patient strip and the growth chart on any day that was weighed on
    // the chart (2026-09-24). A measured point has no date of its own.
    ? D_L.weightSeries(patient, entries).map(w => ({
        x: xMode === "dayAdmit" ? (w.dol - admitDol) : w.dol,
        y: w.w,
        dol: w.dol,
        dayAdmit: w.dol - admitDol,
        ts: w.ts || "",
        src: w.src,
        raw: (w.ts && entries.find(e => D_L.normalizeDateStr(e.ts) === w.ts)) || {},
        band: null,
      }))
      // An outborn infant's birth weight predates the admission: on the
      // day-of-admission axis (which starts at 0) it has no place; the DOL
      // axis shows it.
      .filter(p => xMode !== "dayAdmit" || p.x >= 0)
      .sort((a, b) => a.x - b.x)
    : entries
    .filter(e => e[metricKey] != null && isFinite(parseFloat(e[metricKey])))
    .map(e => {
      const eDol = D_L.entryDol(patient, e);
      return {
        x: xMode === "dayAdmit" ? (eDol - admitDol) : eDol,
        y: parseFloat(e[metricKey]),
        dol: eDol,
        dayAdmit: eDol - admitDol,
        ts: e.ts,
        raw: e,
        // The band that applied on THIS day, under THIS day's regime. Almost
        // every TPN target steps with DOL (fluid, energy, protein, Na, K, Ca,
        // P), so one band cannot describe a history — see `bandPath` below.
        band: pickTarget(metricKey, e, patient),
        // GIR counts IV glucose only, so a day on milk alone is not a
        // low reading (Pp, 2026-12-26). It keeps its place on the x-axis and
        // is drawn as nothing: no dot, no line, no band.
        milkOnly: metricKey === "gir" && parseFloat(e.gir) === 0 && isMilkOnly(e),
      };
    })
    .sort((a, b) => a.x - b.x), [entries, metricKey, xMode, admitDol, patient]);

  if (entries.length === 0) {
    return (
      <div style={{ padding: 24, textAlign: "center", color: "var(--ink-3)", fontSize: 13 }}>
        No log entries yet — submit a daily log from the Calculator to start the trend.
      </div>
    );
  }

  const drawn = points.filter(p => !p.milkOnly);

  // ── domain & geometry ─────────────────────────────────────
  const W = 760, H = 280, pad = { l: 52, r: 24, t: 16, b: 36 };

  // From 0, or from the earliest point if that is earlier: an order dated
  // before the admission day (the admission date was corrected after it was
  // written) is on a negative admission day, and with the axis fixed at 0 it
  // was drawn off the left of the chart, where nobody could see it.
  const xMin = Math.min(0, ...points.map(p => p.x));
  const xMaxRaw = Math.max(...points.map(p => p.x), xMode === "dayAdmit" ? 7 : (admitDol + 7));
  const xMax = Math.max(xMaxRaw, xMin + 1);

  // dynamic Y: weight uses data range, others use metric.yMax (with auto-expand if exceeded)
  let yMin = 0, yMax;
  if (metric.key === "weight") {
    const ys = points.map(p => p.y).filter(v => v > 0);
    if (ys.length === 0) { yMin = 0; yMax = 1000; }
    else {
      const lo = Math.min(...ys), hi = Math.max(...ys);
      const span = Math.max(hi - lo, 50);
      yMin = Math.max(0, lo - span * 0.15);
      yMax = hi + span * 0.15;
    }
  } else {
    const dataMax = drawn.length ? Math.max(...drawn.map(p => p.y)) : 0;
    yMax = Math.max(metric.yMax, dataMax * 1.1);
  }

  const xScale = x => pad.l + ((x - xMin) / (xMax - xMin)) * (W - pad.l - pad.r);
  const yScale = y => H - pad.b - ((y - yMin) / (yMax - yMin)) * (H - pad.t - pad.b);

  // ticks
  const xSpan = xMax - xMin;
  const xTickStep = xSpan <= 10 ? 1 : xSpan <= 20 ? 2 : xSpan <= 40 ? 5 : 10;
  const xTicks = [];
  for (let t = Math.ceil(xMin / xTickStep) * xTickStep; t <= xMax; t += xTickStep) xTicks.push(t);

  const yTicks = metric.ticks || (() => {
    // weight: 6 ticks
    const step = (yMax - yMin) / 5;
    return Array.from({ length: 6 }, (_, i) => yMin + step * i);
  })();

  // ── path: a straight line from each recorded day to the next ──
  // It was a Catmull-Rom curve, whose bend at each point comes from the points
  // either side. Days are not evenly spaced (a week of orders, fifty days with
  // none, then two more), and there the curve ran past the newest point, off
  // the right of the axis, and looped back to it; between two equal days it
  // dipped below both. A curve also draws values between orders that nobody
  // recorded. Straight lines, as a growth chart joins its measurements
  // (Pp, 2026-10-30: "ทําไมกราฟมันถึงโค้งไปโค้งมา").
  // It breaks over a milk-only stretch rather than joining across it.
  const linePath = () => points
    .map((p, i) => p.milkOnly ? "" : `${i === 0 || points[i - 1].milkOnly ? "M" : "L"} ${xScale(p.x)} ${yScale(p.y)}`)
    .filter(Boolean)
    .join(" ");

  // ── hover handling ────────────────────────────────────────
  const handleMove = e => {
    if (!drawn.length) return;
    const rect = svgRef.current.getBoundingClientRect();
    const sx = (e.clientX - rect.left) / rect.width * W;
    // find nearest point
    let nearest = drawn[0], best = Infinity;
    for (const p of drawn) {
      const d = Math.abs(xScale(p.x) - sx);
      if (d < best) { best = d; nearest = p; }
    }
    if (best < 80) setHover(nearest);
    else setHover(null);
  };

  // ── status of latest point ────────────────────────────────
  const latest = points[points.length - 1];
  // Dynamic target band based on latest entry's regime (PN vs Full EN, D_L.isFullEn).
  // Used for the status dot and the legend — i.e. for the LATEST value only,
  // which is the one question it answers correctly. The band drawn on the
  // chart is per-day (bandSteps below).
  const targetBand = latest && !latest.milkOnly ? latest.band : null;
  const isENMode = latest && D_L.isFullEn(latest.raw);
  const status = latest && targetBand ? trendStatus(metric.key, latest.y, targetBand) : "empty";
  const statusColor = status === "ok" ? "var(--ok)" : status === "warn" ? "var(--warn)" : status === "crit" ? "var(--crit)" : "var(--ink-3)";

  // ── The target band, as it actually moved ─────────────────────────────
  // It used to be ONE rectangle, spanning the full width at the latest entry's
  // band. Nearly every target here steps with DOL, so a day that was exactly
  // on target for its own day was drawn far below "the" band — a DOL-2 energy
  // of 55 kcal/kg/d (target 50–60) read as less than half of the DOL-20 band
  // painted over it, and a nurse checking whether the week had gone well was
  // reading a comparison nobody had made (2026-09-23). Now each point's own
  // band (point.band) is drawn as a step, so the chart compares every day
  // against the day it was.
  //
  // Steps, not a smooth ribbon: the targets are step functions of DOL, and
  // interpolating between them would draw a band that never existed.
  // A plain computation, not a useMemo: this sits below the early return for
  // an empty log, and a hook there would change the hook order between renders.
  const bandSteps = (() => {
    const withBand = points.filter(p => p.band && !p.milkOnly);
    if (withBand.length === 0) return [];
    const out = [];
    let gap = false;
    for (const p of points) {
      if (p.milkOnly) { gap = true; continue; }
      if (!p.band) continue;
      const prev = gap ? null : out[out.length - 1];
      const afterGap = gap && out.length > 0;
      gap = false;
      // Merge consecutive days that share a band, so a long stretch on one
      // band is one rectangle rather than a row of abutting ones.
      if (prev && prev.lo === p.band[0] && prev.hi === p.band[1]) { prev.x1 = p.x; continue; }
      out.push({ x0: prev ? prev.x1 : p.x, x1: p.x, lo: p.band[0], hi: p.band[1], afterGap });
    }
    // Extend the first and last steps to the chart edges, so the band does not
    // appear to start and stop inside the plot area.
    // Not across milk-only days at either end.
    if (out.length && !points[0].milkOnly) out[0].x0 = xMin;
    if (out.length && !latest.milkOnly) out[out.length - 1].x1 = xMax;
    // A single IV day between milk days still shows its band, one day wide.
    out.forEach((b, i) => {
      if (b.x1 > b.x0 || (out[i + 1] && !out[i + 1].afterGap)) return;   // a band joins it on the right
      b.x0 = Math.max(xMin, b.x0 - 0.5);
      b.x1 = Math.min(xMax, b.x1 + 0.5);
    });
    return out;
  })();

  const xAxisLabel = xMode === "dayAdmit" ? "Day of admission" : "Day of life (DOL)";

  return (
    <div>
      {/* ── Controls: metric chips + x-axis toggle ── */}
      <div className="trend-controls" style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center", marginBottom: 14, paddingBottom: 12, borderBottom: "1px solid var(--line-2)" }}>
        <div className="trend-chips" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {METRICS.map(m => {
            const active = m.key === metricKey;
            return (
              <button
                key={m.key}
                onClick={() => setMetricKey(m.key)}
                className="trend-chip"
                style={{
                  display: "inline-flex", alignItems: "center", gap: 6,
                  padding: "6px 12px",
                  fontSize: 12,
                  fontWeight: active ? 600 : 500,
                  border: "1px solid",
                  borderColor: active ? m.color : "var(--line)",
                  background: active ? m.color : "var(--surface)",
                  color: active ? "#fff" : "var(--ink-2)",
                  borderRadius: 999,
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                  letterSpacing: "-0.005em",
                  boxShadow: active ? `0 1px 4px ${m.color}40` : "none",
                  fontFamily: "inherit",
                }}
              >
                <span style={{
                  width: 7, height: 7, borderRadius: 999,
                  background: active ? "#fff" : m.color,
                  opacity: active ? 0.95 : 1,
                }} />
                {m.label}
              </button>
            );
          })}
        </div>

        <div className="trend-xaxis" style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 10.5, color: "var(--ink-3)", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 600 }}>X-axis</span>
          <div className="seg trend-xaxis-seg">
            <button className={xMode === "dayAdmit" ? "on" : ""} onClick={() => setXMode("dayAdmit")}>Admit day</button>
            <button className={xMode === "dol" ? "on" : ""} onClick={() => setXMode("dol")}>DOL</button>
          </div>
        </div>
      </div>

      {/* ── Current reading: Latest / Target / Δ ── */}
      {latest && (
        <div className="trend-latest" style={{ display: "flex", gap: 28, alignItems: "stretch", marginBottom: 14, padding: "4px 0" }}>
          <div>
            <div style={{ fontSize: 10.5, color: "var(--ink-3)", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 600 }}>Latest</div>
            {latest.milkOnly ? (
              <div style={{ fontSize: 15, fontWeight: 600, color: "var(--ink-2)", marginTop: 4 }}>
                นมล้วน ไม่มี IV/TPN
              </div>
            ) : (
              <div style={{ fontSize: 26, fontFamily: "IBM Plex Mono, monospace", fontWeight: 500, color: statusColor, lineHeight: 1.05, marginTop: 2 }}>
                {n(latest.y, metric.key === "weight" ? 0 : 1)}
                <span style={{ fontSize: 11.5, color: "var(--ink-3)", marginLeft: 6, fontFamily: "inherit", fontWeight: 400 }}>{metric.unit}</span>
              </div>
            )}
            <div style={{ fontSize: 11, color: "var(--ink-3)", marginTop: 2, fontFamily: "IBM Plex Mono, monospace" }}>
              DOL {latest.dol} · Day {latest.dayAdmit} of admission · {latest.ts ? (window.NEOFEED_FMT_DATE?.(latest.ts) || latest.ts) : "growth chart"}
            </div>
          </div>
          {targetBand && (
            <div>
              <div style={{ fontSize: 10.5, color: "var(--ink-3)", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 600, display:"flex", alignItems:"center", gap:6 }}>
                Target
                <span style={{ fontSize: 9.5, fontWeight: 700, padding: "1px 6px", borderRadius: 999,
                  background: isENMode ? "oklch(94% 0.05 155)" : "var(--brand-bg-2)",
                  color: isENMode ? "oklch(40% 0.13 155)" : "var(--brand-ink)",
                  letterSpacing: "0.04em" }}>
                  {isENMode ? "EN" : "PN"}
                </span>
              </div>
              <div style={{ fontSize: 14, fontFamily: "IBM Plex Mono, monospace", color: "var(--ink-2)", marginTop: 6 }}>
                {targetBand[0]}–{targetBand[1]} <span style={{ color: "var(--ink-3)", fontSize: 11 }}>{metric.unit}</span>
              </div>
            </div>
          )}
          {points.length >= 2 && latest.y > 0 && points[points.length - 2].y > 0 && (
            <div>
              <div style={{ fontSize: 10.5, color: "var(--ink-3)", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 600 }}>Δ vs prev</div>
              <div style={{ fontSize: 14, fontFamily: "IBM Plex Mono, monospace", color: "var(--ink-2)", marginTop: 6 }}>
                {(() => {
                  const prev = points[points.length - 2];
                  const d = latest.y - prev.y;
                  const sign = d > 0 ? "+" : "";
                  return `${sign}${n(d, metric.key === "weight" ? 0 : 1)} ${metric.unit}`;
                })()}
              </div>
            </div>
          )}
          {/* Route-change indicator when current is 0 but had value before (PN stopped, etc.) */}
          {!latest.milkOnly && points.length >= 2 && latest.y === 0 && points[points.length - 2].y > 0 && (
            <div>
              <div style={{ fontSize: 10.5, color: "var(--ink-3)", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 600 }}>Status</div>
              <div style={{ fontSize: 13, color: "var(--warn)", fontWeight: 600, marginTop: 6 }}>
                Route stopped ↓
              </div>
            </div>
          )}
        </div>
      )}

      {/* chart */}
      <div style={{ position: "relative" }}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          style={{ width: "100%", height: "auto", maxWidth: W, display: "block" }}
          onMouseMove={handleMove}
          onMouseLeave={() => setHover(null)}
        >
          {/* plot area background — white, so the green target band is the
              only colour behind the line (Praew, 2026-09-23) */}
          <rect x={pad.l} y={pad.t} width={W - pad.l - pad.r} height={H - pad.t - pad.b} fill="var(--surface)" />

          {/* target zone — one step per band, following the DOL */}
          {bandSteps.map((b, i) => (
            <g key={i}>
              <rect
                x={xScale(b.x0)}
                y={yScale(b.hi)}
                width={Math.max(0, xScale(b.x1) - xScale(b.x0))}
                height={Math.max(0, yScale(b.lo) - yScale(b.hi))}
                fill="oklch(52% 0.12 155 / .09)"
              />
              <line x1={xScale(b.x0)} x2={xScale(b.x1)} y1={yScale(b.lo)} y2={yScale(b.lo)}
                    stroke="oklch(52% 0.12 155 / .35)" strokeWidth="1" strokeDasharray="3 3" />
              <line x1={xScale(b.x0)} x2={xScale(b.x1)} y1={yScale(b.hi)} y2={yScale(b.hi)}
                    stroke="oklch(52% 0.12 155 / .35)" strokeWidth="1" strokeDasharray="3 3" />
              {/* The risers that make it read as a step rather than two
                  unrelated bars. */}
              {i > 0 && !b.afterGap && (
                <line x1={xScale(b.x0)} x2={xScale(b.x0)}
                      y1={yScale(Math.max(b.hi, bandSteps[i - 1].hi))}
                      y2={yScale(Math.min(b.lo, bandSteps[i - 1].lo))}
                      stroke="oklch(52% 0.12 155 / .22)" strokeWidth="1" strokeDasharray="3 3" />
              )}
            </g>
          ))}
          {bandSteps.length > 0 && (
            <text x={Math.max(pad.l + 44, xScale(bandSteps[bandSteps.length - 1].x1) - 4)} y={yScale(bandSteps[bandSteps.length - 1].hi) - 4} fontSize="9.5" textAnchor="end"
                  fill="oklch(40% 0.12 155)" fontFamily="IBM Plex Mono, monospace" fontWeight="600"
                  style={{ letterSpacing: "0.04em" }}>
              TARGET
            </text>
          )}

          {/* y grid + labels */}
          {yTicks.map((t, i) => (
            <g key={i}>
              <line x1={pad.l} x2={W - pad.r} y1={yScale(t)} y2={yScale(t)}
                    stroke="oklch(93% 0.008 198)" strokeWidth="1" />
              <text x={pad.l - 8} y={yScale(t) + 3.5} fontSize="10" textAnchor="end"
                    fill="var(--ink-3)" fontFamily="IBM Plex Mono, monospace">
                {metric.key === "weight" ? Math.round(t) : D_L.displayNum(t, 1)}
              </text>
            </g>
          ))}

          {/* x ticks */}
          {xTicks.map(t => (
            <g key={t}>
              <line x1={xScale(t)} x2={xScale(t)} y1={H - pad.b} y2={H - pad.b + 4} stroke="var(--ink-4)" />
              <text x={xScale(t)} y={H - pad.b + 16} fontSize="10" textAnchor="middle"
                    fill="var(--ink-3)" fontFamily="IBM Plex Mono, monospace">{t}</text>
            </g>
          ))}

          {/* axes */}
          <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="var(--ink-3)" strokeWidth="1" />
          <line x1={pad.l} x2={pad.l} y1={pad.t} y2={H - pad.b} stroke="var(--ink-3)" strokeWidth="1" />

          {/* line only: the tinted area under it used to grey the white plot
              and muddy the target band (2026-09-23) */}
          {drawn.length > 0 && (
            <path d={linePath()} stroke={metric.color} strokeWidth="2" fill="none"
                  strokeLinecap="round" strokeLinejoin="round" />
          )}

          {/* data points */}
          {drawn.map((p, i) => (
            <circle key={i} cx={xScale(p.x)} cy={yScale(p.y)} r={hover?.x === p.x ? 5 : 3.5}
                    fill="#fff" stroke={metric.color} strokeWidth="2"
                    style={{ transition: "r 0.15s" }} />
          ))}

          {/* hover crosshair */}
          {hover && (
            <>
              <line x1={xScale(hover.x)} x2={xScale(hover.x)} y1={pad.t} y2={H - pad.b}
                    stroke="var(--ink-3)" strokeWidth="1" strokeDasharray="2 2" opacity="0.5" />
              <circle cx={xScale(hover.x)} cy={yScale(hover.y)} r="6"
                      fill={metric.color} stroke="#fff" strokeWidth="2" />
            </>
          )}

          {/* x-axis label */}
          <text x={pad.l + (W - pad.l - pad.r) / 2} y={H - 6} fontSize="10.5"
                textAnchor="middle" fill="var(--ink-3)"
                style={{ letterSpacing: "0.04em", textTransform: "uppercase", fontWeight: 600 }}>
            {xAxisLabel}
          </text>
        </svg>

        {/* hover tooltip */}
        {hover && (
          <div style={{
            position: "absolute",
            left: `${(xScale(hover.x) / W) * 100}%`,
            top: `${(yScale(hover.y) / H) * 100}%`,
            transform: `translate(${xScale(hover.x) > W * 0.7 ? "calc(-100% - 12px)" : "12px"}, -50%)`,
            background: "oklch(24% 0.022 205)",
            color: "#fff",
            padding: "8px 10px",
            borderRadius: 6,
            fontSize: 11,
            fontFamily: "IBM Plex Mono, monospace",
            lineHeight: 1.5,
            whiteSpace: "nowrap",
            pointerEvents: "none",
            boxShadow: "0 6px 16px oklch(25% 0.02 205 / .26)",
            zIndex: 10,
          }}>
            <div style={{ fontWeight: 600, marginBottom: 2 }}>
              {n(hover.y, metric.key === "weight" ? 0 : 1)} <span style={{ opacity: 0.7, fontWeight: 400 }}>{metric.unit}</span>
            </div>
            <div style={{ opacity: 0.7, fontSize: 10 }}>
              DOL {hover.dol} · Day {hover.dayAdmit} admit
            </div>
            {/* That day's own target, so the point can be read against the
                band that applied when it was written. */}
            {hover.band && (
              <div style={{ opacity: 0.7, fontSize: 10 }}>
                target {n(hover.band[0], 1)}–{n(hover.band[1], 1)} {metric.unit}
              </div>
            )}
            <div style={{ opacity: 0.55, fontSize: 9.5 }}>{window.NEOFEED_FMT_DATE?.(hover.ts) || hover.ts}</div>
          </div>
        )}
      </div>
    </div>
  );
}

// `nursing` is this infant's nursing I/O records, or null while the backend
// does not serve them (the card is then not shown at all — see NursingIOCard).
function DailyLog({ patient, log, dol, onAddToday, onEditEntry, onDeleteEntry, onCorrectWeight, nursing = null, onSaveNursing, onDeleteNursing }) {
  const entries = log[patient?.sessionId] || [];
  // undefined = closed; null = a new record; an object = that record.
  const [nursingOpen, setNursingOpen] = React.useState(undefined);
  // The trend graph plots submitted orders only; a draft is listed in the
  // table below (to open and finish) but is not a data point (D.isDraftEntry).
  const finalLog = D_L.finalEntries(entries);
  const [showDateModal, setShowDateModal] = React.useState(false);
  // The submitted order whose Current weight is being corrected (WeightFixModal).
  const [weightFix, setWeightFix] = React.useState(null);

  // Same prompt as the Calculator's delete: a submitted order goes with
  // every version of it (Pp, 2026-10-29).
  const handleDelete = (e, entry) => {
    e.stopPropagation();
    const label = `DOL ${D_L.entryDol(patient, entry)} (${window.NEOFEED_FMT_DATE?.(entry.ts) || entry.ts})`;
    const ask = D_L.isDraftEntry(entry)
      ? `ลบบันทึก ${label} ใช่หรือไม่? การลบนี้ไม่สามารถย้อนกลับได้`
      : `ลบคำสั่ง ${label} ใช่หรือไม่? คำสั่งนี้ Submit แล้ว จะลบทุกฉบับของคำสั่งนี้ รวมฉบับแก้ไขก่อนหน้า ถ้าเภสัชได้ใบสั่งไปแล้ว ต้องแจ้งเภสัชเอง การลบนี้ไม่สามารถย้อนกลับได้`;
    window.NEOFEED_ASK.askThen(ask, () => onDeleteEntry(entry));
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Daily nutritional log</h1>
        </div>
        {onAddToday && (
          <div>
            <button className="btn primary" onClick={() => setShowDateModal(true)}>
              <Icon name="plus" size={14} color="#fff" /> New log
            </button>
          </div>
        )}
      </div>

      {showDateModal && (
        <LogDateModal patient={patient} dol={dol} entries={entries}
          onClose={() => setShowDateModal(false)}
          onConfirm={(dateStr) => { setShowDateModal(false); onAddToday(dateStr); }} />
      )}

      {weightFix && onCorrectWeight && (
        <WeightFixModal patient={patient} entry={weightFix} onClose={() => setWeightFix(null)} onConfirm={onCorrectWeight} />
      )}

      {nursing && onSaveNursing && (
        <NursingIOCard patient={patient} records={nursing} entries={entries} onOpen={(rec) => setNursingOpen(rec)}
          onDelete={onDeleteNursing} />
      )}
      {nursingOpen !== undefined && (
        <NursingEntryModal patient={patient} record={nursingOpen} entries={entries} onClose={() => setNursingOpen(undefined)}
          onSubmit={onSaveNursing} />
      )}

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-h">
          <Icon name="chart" size={14} color="var(--brand)" />
          Trend graph
          <span className="h-meta">{finalLog.length} {finalLog.length === 1 ? "record" : "records"}</span>
        </div>
        <div className="card-b">
          <TrendGraph entries={finalLog} patient={patient} />
        </div>
      </div>

      <div className="card">
        <div className="card-h">
          <Icon name="log" size={14} color="var(--brand)" />
          All entries
          <span className="h-meta">{entries.length} records</span>
        </div>
        {entries.length === 0 ? (
          <div className="card-b" style={{ textAlign: "center", color: "var(--ink-3)", fontSize: 13, padding: 24 }}>
            No log entries yet.
          </div>
        ) : (
          // Scrolls inside the card when it is wider than the workspace (a
          // landscape phone, an iPad), instead of dragging the whole screen
          // sideways — 2026-09-25 phone sweep.
          //
          // Pp, 2026-10-01: every cell on one line ("6 / 2", a date) instead
          // of stacked three high on a phone — .tbl-entries is nowrap and the
          // box above scrolls; each unit once, under its column name, not
          // after every number (the Trend's METRICS units, so the two agree);
          // and no Day admit column. Energy before Fluid and Protein before GIR
          // since 2026-12-24 (Pp). The Trend still plots by admission day.
          <div className="tbl-scroll">
          <table className="tbl tbl-entries">
            <thead>
              <tr>
                <th>DOL</th>
                <th>Date</th>
                <EntryTh label="Weight" metric="weight" />
                <EntryTh label="Energy" metric="kcal" />
                <EntryTh label="Fluid" metric="fluid" />
                <EntryTh label="Protein" metric="pro" />
                <EntryTh label="GIR" metric="gir" />
                <EntryTh label="Na / K" metric="na" />
                <EntryTh label="Ca / P" metric="ca" />
                <th>Route</th>
                <th>สถานะ</th>
                {onDeleteEntry && <th></th>}
              </tr>
            </thead>
            <tbody>
              {(() => {
                // The admission day, counted from the admission day's DOL
                // (D_L.admissionDol) exactly as the Day admit column did. Not
                // shown since 2026-10-01; kept on the row as data-admit-day.
                const admitDol = D_L.admissionDol(patient);
                // Newest first by calendar date. Sorting on the stored `dol`
                // put rows out of order whenever that column was stale (the
                // same reason the DOL cell below is re-derived); `ts` is the
                // fact the row is actually filed under.
                // A day weighed on unchanged milk with no order gets a row of
                // its own, worked from the last order (D_L.carriedMilkRows).
                return entries.concat(D_L.carriedMilkRows(patient, entries))
                  .sort((a, b) => String(b.ts || "").localeCompare(String(a.ts || "")))
                  .map((e, i) => {
                  // A row still under app.jsx's optimistic "tmp_" id (or
                  // "local_tmp_" with no backend) has not been confirmed by
                  // the server. Opening it gave a printable order with an id
                  // no Daily_Log row has (review 2026-09-17, UP-C9) — so it is
                  // shown, marked as saving, and not opened or deleted until
                  // the real entryId arrives. calculator.jsx has the same test.
                  const pending = /^(local_)?tmp_/.test(String(e.entryId || ""));
                  const editable = !!(onEditEntry && e.entryId) && !pending;
                  const eDol = D_L.entryDol(patient, e);
                  // A doctor corrects a submitted order's Current weight here, with no
                  // Submit and no new version (Pp, 2026-12-27; WeightFixModal).
                  const weightFixable = !!onCorrectWeight && !e.carried && !pending && !!e.entryId
                    && !D_L.isDraftEntry(e) && Number(e.weight) > 0;
                  return (
                    <tr key={e.entryId || i} data-admit-day={eDol - admitDol} data-carried={e.carried ? "" : undefined}
                      onClick={editable ? () => onEditEntry(e) : undefined}
                      title={e.carried ? "แถวนี้ไม่ใช่ใบสั่ง แค่คำนวณให้ดู ใช้ปริมาณนมจากใบสั่ง DOL " + e.from + " กับน้ำหนักที่ชั่งวันนั้น" : pending ? "กำลังบันทึก…" : editable ? (e.lastModifiedBy ? `แก้ไขล่าสุดโดย ${e.lastModifiedBy} — กดเพื่อแก้ไข` : "กดเพื่อแก้ไข") : "บันทึกเก่า — แก้ไขไม่ได้"}
                      style={{ cursor: editable ? "pointer" : "default" }}>
                      <td className="num" style={{ fontWeight: 600 }}>{eDol}</td>
                      <td style={{ color: "var(--ink-3)", fontSize: 11.5 }}>{window.NEOFEED_FMT_DATE?.(e.ts) || e.ts}</td>
                      <td className="num" onClick={weightFixable ? (ev) => ev.stopPropagation() : undefined}>
                        {weightFixable ? (
                          <button type="button" className="wt-fix-btn" title="แก้ Current weight"
                            aria-label={`แก้ Current weight DOL ${eDol} (${e.weight} g)`}
                            onClick={() => setWeightFix(e)}
                            style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 32, padding: "2px 8px",
                              border: "1px solid var(--line)", borderRadius: "var(--r-sm)", background: "var(--surface)",
                              font: "inherit", color: "inherit", cursor: "pointer" }}>
                            {e.weight}<span style={{ fontSize: 10.5, color: "var(--brand)", fontWeight: 600 }}>แก้</span>
                          </button>
                        ) : (e.weight || "—")}
                      </td>
                      <td className="num">{n(e.kcal, 0)}</td>
                      <td className="num">{n(e.fluid, 0)}</td>
                      <td className="num">{n(e.pro, 1)}</td>
                      <td className="num">{n(e.gir, 1)}</td>
                      <td className="num">{n(e.na, 1)} / {n(e.k, 1)}</td>
                      <td className="num">{n(e.ca, 0)} / {n(e.p, 0)}</td>
                      <td style={{ color: "var(--ink-2)" }}>{e.route}</td>
                      <td>
                        {e.carried ? <span className="chip"><span className="d" />ไม่มีใบสั่ง · คิดจากนม DOL {e.from}</span> : pending
                          ? <span className="chip"><span className="d" />กำลังบันทึก…</span>
                          : <span className={`chip${D_L.isDraftEntry(e) ? " warn" : " ok"}`}>
                              <span className="d" />{D_L.isDraftEntry(e) ? (Number(e.weight) > 0 ? "Draft · ยังไม่ submit" : "Draft · ยังไม่ใส่น้ำหนัก")
                                : Number(e.calcInput?.orderRev || e.revisionNumber) > 1 ? "Submitted · ฉบับแก้ไข" : "Submitted"}
                            </span>}
                        {!e.carried && D_L.isTrialOrder(e) && <span className="chip warn trial-chip" style={{ marginLeft: 6 }}>
                          {!D_L.isDraftEntry(e) && !D_L.trialWard(patient) && D_L.normalizeDateStr(e.ts) >= D_L.todayLocal() ? "ลองคำนวณ · ต้อง Submit ใหม่" : "ลองคำนวณ"}</span>}
                      </td>
                      {onDeleteEntry && (
                        <td onClick={e2 => e2.stopPropagation()}>
                          {e.entryId && !pending && (
                            <button className="icon-btn" title="ลบบันทึกนี้" onClick={ev => handleDelete(ev, e)}>
                              <Icon name="trash" size={14} color="var(--crit)" />
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                });
              })()}
            </tbody>
          </table>
          </div>
        )}
      </div>
    </>
  );
}

// A column of the All entries table: its name, and under it the unit, from
// the Trend's METRICS so the table and the graph cannot disagree on one.
// Na / K and Ca / P share a unit, so the first of each pair names it.
function EntryTh({ label, metric }) {
  const unit = METRICS.find(m => m.key === metric).unit;
  return <th>{label}<span className="th-unit">{unit}</span></th>;
}

// Current weight of a submitted order, corrected from the All entries table (Pp,
// 2026-12-27: "ตรึงไม่เกิน 20% ปุ่มอยู่ที่หน้า log หมอแก้เท่านั้น"). One number goes to the
// backend; the order keeps the weight it was dosed on, so nothing on it moves
// and it stays the same version (D.weightFixCheck, gas-backend.gs
// correctCurrentWeight). What cannot be corrected here says where to go.
function WeightFixModal({ patient, entry, onClose, onConfirm }) {
  const eDol = D_L.entryDol(patient, entry);
  const [val, setVal] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const check = D_L.weightFixCheck(patient, entry, val);
  const dosedG = Number(entry?.calcInput?.tpnWtG) || 0;
  // The growth page's own weight of that day, which the chart reads before the
  // order's (D.weightSeries: "measured wins").
  const measured = (patient?.weights || []).find(w => w && Number(w.dol) === eDol && w.w != null);
  const save = () => {
    if (busy || !check.ok) return;
    setError("");
    setBusy(true);
    Promise.resolve(onConfirm(entry, check.wtG)).then((res) => {
      setBusy(false);
      if (!res || res.ok !== true) { setError((res && res.error) || "บันทึกไม่สำเร็จ — ลองใหม่อีกครั้ง"); return; }
      onClose();
    }, (e) => { setBusy(false); setError((e && e.message) || "บันทึกไม่สำเร็จ — ลองใหม่อีกครั้ง"); });
  };
  const small = { fontSize: 12.5, lineHeight: 1.5 };
  return (
    <div className="picker-backdrop" onClick={busy || val !== "" ? undefined : onClose}>
      <div className="picker weight-fix-modal" role="dialog" aria-modal="true" aria-label={`แก้ Current weight DOL ${eDol}`}
        style={{ width: 380 }} onClick={e => e.stopPropagation()}>
        <div className="picker-h" style={{ justifyContent: "space-between" }}>
          <div style={{ fontWeight: 600, fontSize: 15 }}>แก้ Current weight · DOL {eDol}</div>
          <button className="icon-btn" aria-label="ปิด" onClick={onClose} disabled={busy}><Icon name="x" size={14} /></button>
        </div>
        <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="weight-fix-now" style={{ ...small, color: "var(--ink-2)" }}>
            ตอนนี้ <span className="num">{entry.weight}</span> g
            {dosedG > 0 && <> · TPN calc. weight <span className="num">{dosedG}</span> g</>}
          </div>
          {check.closed ? (
            <div className="weight-fix-closed" role="alert" style={{ ...small, color: "var(--crit)" }}>{check.why}</div>
          ) : (
            <>
              <div className="field">
                <label htmlFor="weight-fix-input">Current weight ที่ถูกต้อง<span className="unit">(g)</span></label>
                <input id="weight-fix-input" name="weightFixG" type="text" inputMode="numeric" className="inp num" placeholder="—"
                  autoFocus value={val} disabled={busy}
                  onChange={e => { setError(""); setVal(e.target.value.replace(/[^0-9.]/g, "")); }}
                  onKeyDown={e => { if (e.key === "Enter") save(); }} style={{ minHeight: 44 }} />
              </div>
              {check.ok && (
                <div className="weight-fix-same" role="status" style={{ ...small, color: "var(--ink-2)" }}>
                  {check.heldG > 0
                    ? <>TPN calc. weight คงไว้ที่ <span className="num">{check.dosedG}</span> g (น้ำหนักอัตโนมัติของ <span className="num">{check.wtG}</span> g คือ <span className="num">{check.autoG}</span> g) </>
                    : <>TPN calc. weight <span className="num">{check.dosedG}</span> g เท่าเดิม </>}
                  ตัวเลข TPN ทุกตัวเท่าเดิม ยังเป็นฉบับเดิม ไม่ต้อง Submit ใหม่
                </div>
              )}
              {!check.ok && check.why && (
                <div className="weight-fix-why" role="alert" style={{ ...small, color: "var(--crit)" }}>{check.why}</div>
              )}
              {check.ok && measured && Number(measured.w) !== check.wtG && (
                <div className="weight-fix-measured" style={{ ...small, color: "var(--warn-ink)" }}>
                  หน้า Growth ลงน้ำหนัก DOL {eDol} ไว้ <span className="num">{measured.w}</span> g และกราฟใช้ค่านั้น — แก้ที่หน้า Growth ด้วย
                </div>
              )}
              {!check.far && (
                <div className="weight-fix-other" style={{ fontSize: 11.5, color: "var(--ink-3)", lineHeight: 1.5 }}>
                  ถ้าต้องการให้ TPN คิดจากน้ำหนักใหม่ เปิดใบสั่งใน Calculator แล้ว Submit (เป็นฉบับใหม่)
                </div>
              )}
            </>
          )}
          {error && <div className="weight-fix-error" role="alert" style={{ ...small, color: "var(--crit)" }}>{error}</div>}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
            <button className="btn" onClick={onClose} disabled={busy}>{check.closed ? "ปิด" : "ยกเลิก"}</button>
            {!check.closed && (
              <button className="btn primary" onClick={save} disabled={busy || !check.ok}>
                {busy ? "กำลังบันทึก…" : "บันทึกน้ำหนัก"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Choice shown when starting a new log entry — today, or back-dated to a
// past calendar date (so a missed day can still be logged).
function LogDateModal({ patient, dol, entries, onClose, onConfirm }) {
  const today = D_L.todayLocal();   // local date, not UTC — before 07:00 ICT the UTC date is yesterday
  const [mode, setMode] = React.useState("today"); // "today" | "pick"
  const [date, setDate] = React.useState(today);
  const pickedDol = D_L.dolAtDate(patient, date);
  // No TPN: ask whether the milk is still the same (Pp, 2026-12-24), unless the
  // day already has an order, which opens instead of a new one.
  const target = mode === "pick" ? date : today;
  const existing = (entries || []).some(e => D_L.normalizeDateStr(e.ts) === target && e.entryId && !String(e.entryId).startsWith("tmp_"));
  const checkMilk = !existing && D_L.latestOrderIsNoTpn(entries);

  return (
    <div className="picker-backdrop" onClick={onClose}>
      <div className="picker" style={{ width: 380 }} onClick={e => e.stopPropagation()}>
        <div className="picker-h" style={{ justifyContent: "space-between" }}>
          <div style={{ fontWeight: 600, fontSize: 15 }}>บันทึกข้อมูลโภชนาการ</div>
          <button className="icon-btn" onClick={onClose}><Icon name="x" size={14} /></button>
        </div>
        <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 10 }}>
          {[
            { key: "today", label: `วันนี้ · DOL ${dol}` },
            { key: "pick", label: "เลือกวันที่ย้อนหลัง" },
          ].map(opt => (
            <label key={opt.key} style={{
              display: "flex", alignItems: "center", gap: 10, width: "100%",
              padding: "14px 14px", fontSize: 14.5, cursor: "pointer",
              border: "1.5px solid " + (mode === opt.key ? "var(--brand)" : "var(--line)"),
              background: mode === opt.key ? "var(--brand-bg)" : "transparent",
              borderRadius: 10, transition: "border-color .15s ease, background .15s ease",
            }}>
              <input type="radio" name="logdate-mode" checked={mode === opt.key} onChange={() => setMode(opt.key)}
                style={{ width: 18, height: 18, flexShrink: 0 }} />
              {opt.label}
            </label>
          ))}
          {mode === "pick" && (
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <input type="date" className="inp" min={patient?.admissionDate || undefined} max={today} value={date}
                onChange={e => setDate(e.target.value)} style={{ flex: "1 1 160px", minHeight: 44 }} />
              <span className="chip brand" style={{ fontSize: 12 }}>DOL {pickedDol}</span>
            </div>
          )}
          {checkMilk && (
            <div className="logdate-milk" style={{ fontSize: 12.5, color: "var(--ink-2)", lineHeight: 1.5 }}>
              ใบสั่งล่าสุดไม่มี TPN หน้าถัดไปใส่นมเดิมไว้ให้แล้ว เช็กก่อน Submit ว่ายังกินเท่าเดิมไหม
            </div>
          )}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
            <button className="btn" onClick={onClose}>ยกเลิก</button>
            <button className="btn primary" onClick={() => onConfirm(mode === "pick" ? date : today)}>
              <Icon name="plus" size={14} color="#fff" /> ดำเนินการต่อ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// Nursing Intake/Output — the ward's daily totals (UX roadmap #4)
// ============================================================
// docs/NURSING_FORM_SPEC.md, built to Pp's decisions of 2026-09-24. ONE record
// per infant per date (D1: daily totals only), dated the morning the 24-hour
// total closed — so the order written that morning can take it with one tap
// (D4: the prescriber types Intake/Output; nothing fills itself).
// The chart stays the record of care; this is the nutrition worksheet. Shown
// only once the backend serves nursing records (App passes `nursing` = null
// until then), which is also when nurses stop saving orders (D5).
//
// What the ward can pick as the feed: the formulary's own keys plus "several".
// Never free text — the backend refuses anything that is not a key (PDPA
// minimisation: nothing in Nursing_Log can hold a name or a note).
const NURSING_FEED_OPTIONS = [...Object.entries(D_L.EN_DB).map(([k, v]) => [k, v.label]), ["MIXED", "หลายชนิด"]];
const nursingFeedLabel = (k) => k === "MIXED" ? "หลายชนิด" : (D_L.EN_DB[k]?.label || k || "");
const NURSING_ML_FIELDS = [
  ["ivInMl", "IV เข้า"], ["enInMl", "นม/EN เข้า"], ["urineMl", "ปัสสาวะ"], ["drainMl", "Drain"],
];
const whoOf = (email) => String(email || "").split("@")[0];
// Sums of typed decimals, to 0.1 mL — never "99.60000000000001".
const ml1 = (x) => Math.round(x * 10) / 10;
// Out = urine + drain, and only when BOTH were recorded: a blank drain is not
// "no drain" (blank ≠ 0 — the form asks for 0 when there is none).
const nursingOutMl = (r) => (r?.urineMl == null || r?.drainMl == null) ? null : ml1(Number(r.urineMl) + Number(r.drainMl));

// Urine in mL/kg/h against the same divisor the Calculator's Intake/Output card
// uses for the order of that date (D.ioDivisorG — the previous day's weight,
// floored at birth weight). Null when either is missing. `entries` is the
// patient's Daily_Log: the divisor reads yesterday's weight from the growth
// chart AND the orders, as the Calculator does (2026-09-24) — without it an
// order-only ward's card and Calculator divided by different weights. When that
// date's submitted order ticked "I/O ใช้น้ำหนักคำนวณ TPN", its TPN calc. weight
// (D.ioTpnWeightOn; Pp, 2026-11-15), as its Calculator card does.
// What the rate says beside it when that weight is the order's TPN calc.
// weight (Vera, 2026-11-15): the card's seven days can sit on different bases.
function urineBasis(entries, ts) {
  const g = D_L.ioTpnWeightOn(entries, ts);
  return g ? ` (น้ำหนักคำนวณ TPN ${D_L.displayNum(g, 0)} g)` : "";
}
function urineRate(patient, rec, entries) {
  if (rec?.urineMl == null) return null;
  const { g } = D_L.ioDivisorG(patient, D_L.dolAtDate(patient, rec.ts), null, entries, D_L.ioTpnWeightOn(entries, rec.ts));
  return g ? rec.urineMl / (g / 1000) / 24 : null;
}

// A box where EMPTY means "not recorded" — which is not 0. The form keeps the
// raw text; parsing happens once, on submit and for the live totals.
function NurseNum({ name, label, unit, value, onChange, integer = false, hint }) {
  return (
    <div className="field">
      <label htmlFor={`nio-${name}`}>{label}{unit && <span className="unit">({unit})</span>}</label>
      <input id={`nio-${name}`} name={name} type="text" inputMode={integer ? "numeric" : "decimal"}
        className="inp num" placeholder="—" value={value}
        onChange={e => {
          // Digits and one point, integer or not: a count typed as "1.5" must
          // be refused below, never silently rewritten to 15.
          let s = e.target.value.replace(/[^0-9.]/g, "");
          const dot = s.indexOf(".");
          if (dot !== -1) s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, "");
          onChange(s);
        }} />
      {hint && <div className="field-hint" style={{ fontSize: 11, color: "var(--ink-3)", marginTop: 2 }}>{hint}</div>}
    </div>
  );
}

function NursingEntryModal({ patient, record, entries, onClose, onSubmit }) {
  const today = D_L.todayLocal();
  const editing = !!record;
  const [date, setDate] = React.useState(record ? record.ts : today);
  const dol = D_L.dolAtDate(patient, date);
  const measuredAt = (d) => (patient?.weights || []).find(w => w && w.dol === D_L.dolAtDate(patient, d) && w.w != null) || null;
  const str = (v) => v == null ? "" : String(v);
  const [f, setF] = React.useState(() => ({
    weightG: str(measuredAt(record ? record.ts : today)?.w),
    ivInMl: str(record?.ivInMl), enInMl: str(record?.enInMl), feedType: record?.feedType || "",
    urineMl: str(record?.urineMl), drainMl: str(record?.drainMl), stoolCount: str(record?.stoolCount),
  }));
  const [weightTouched, setWeightTouched] = React.useState(false);
  const set = (k) => (v) => setF(prev => ({ ...prev, [k]: v }));
  // A tap outside the sheet closes it only while nothing has been typed — on a
  // phone the backdrop is the strip above a bottom sheet, one stray tap away
  // from losing a whole day's figures. Cancel and ✕ always close.
  const [opened] = React.useState(() => JSON.stringify({ date, f }));
  const pristine = JSON.stringify({ date, f }) === opened;
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");

  // A new record's weight follows the date until someone types one.
  const pickDate = (d) => {
    setDate(d);
    if (!weightTouched) setF(prev => ({ ...prev, weightG: str(measuredAt(d)?.w) }));
  };

  const num = (s) => (s === "" || s == null) ? null : Number(s);
  const vals = { ivInMl: num(f.ivInMl), enInMl: num(f.enInMl), urineMl: num(f.urineMl),
    drainMl: num(f.drainMl), stoolCount: num(f.stoolCount) };
  const weight = num(f.weightG);
  const anyIO = Object.values(vals).some(v => v != null);
  const measured = measuredAt(date);
  const weightChanged = weight != null && weight !== (measured?.w ?? null);
  const problems = [];
  NURSING_ML_FIELDS.forEach(([k, lbl]) => {
    if (vals[k] != null && !(vals[k] >= 0 && vals[k] <= 3000)) problems.push(`${lbl} ต้องอยู่ระหว่าง 0–3000 mL`);
  });
  if (vals.stoolCount != null && !(Number.isInteger(vals.stoolCount) && vals.stoolCount <= 20)) problems.push("อุจจาระเป็นจำนวนเต็ม 0–20 ครั้ง");
  if (weight != null && !(weight >= 200 && weight <= 8000)) problems.push("น้ำหนัก 200–8000 g");
  if (!date || date > today) problems.push("วันที่ต้องไม่เกินวันนี้");
  const admitted = D_L.normalizeDateStr(patient?.admissionDate || "");
  if (!editing && date && admitted && date < admitted) problems.push("วันที่ต้องไม่ก่อนวันรับเข้า");
  if (editing && !anyIO) problems.push("บันทึกต้องมีอย่างน้อยหนึ่งค่า — การลบทั้งรายการทำได้โดย admin");
  if (!editing && !anyIO && !weightChanged) problems.push("ยังไม่ได้กรอกค่าใดเลย");

  const intake = D_L.nursingIntakeMl(vals);
  const out = nursingOutMl(vals);
  const rate = urineRate(patient, { ts: date, urineMl: vals.urineMl }, entries);

  const submit = () => {
    if (busy || problems.length) return;
    setError("");
    setBusy(true);
    Promise.resolve(onSubmit({
      date, dol,
      entry: anyIO ? { ts: date, ...vals, feedType: f.feedType, appVersion: D_L.appVersion() } : null,
      weightG: weightChanged ? weight : null,
      record: record || null,
    })).then(res => {
      setBusy(false);
      if (res && res.ok === false) { setError(res.error || "บันทึกไม่สำเร็จ — ลองใหม่อีกครั้ง"); return; }
      onClose();
    }, (e) => { setBusy(false); setError((e && e.message) || "บันทึกไม่สำเร็จ — ลองใหม่อีกครั้ง"); });
  };

  return (
    <div className="picker-backdrop" onClick={() => { if (pristine && !busy) onClose(); }}>
      <div className="picker nursing-modal" role="dialog" aria-modal="true" aria-label={editing ? "แก้ไข I/O ประจำวัน" : "บันทึก I/O ประจำวัน"}
        style={{ width: 460 }} onClick={e => e.stopPropagation()}>
        <div className="picker-h" style={{ justifyContent: "space-between" }}>
          <div style={{ fontWeight: 600, fontSize: 15 }}>
            {editing ? "แก้ไข I/O ประจำวัน" : "บันทึก I/O ประจำวัน"} · {D_L.patientName(patient) || "—"}
            <span style={{ fontWeight: 400, color: "var(--ink-3)" }}> · {window.NEOFEED_DATA.bedLabelOf(patient?.currentBed) || "—"}</span>
          </div>
          {/* Not while a save is in flight: the save answers into this form
              (its writes are quiet), so closing it would hide a refusal. */}
          <button className="icon-btn" onClick={onClose} aria-label="ปิด" disabled={busy}><Icon name="x" size={14} /></button>
        </div>
        <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="field">
            <label htmlFor="nio-date">ยอด 24 ชม. ที่ปิดยอดเช้าวันที่</label>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <input id="nio-date" type="date" className="inp" value={date} disabled={editing}
                min={admitted || undefined} max={today}
                onChange={e => pickDate(e.target.value)} style={{ flex: "1 1 160px", minHeight: 44 }} />
              <span className="chip brand" style={{ fontSize: 12 }}>DOL {dol}</span>
            </div>
            <div className="field-hint" style={{ fontSize: 11, color: "var(--ink-3)", marginTop: 2 }}>
              ใบสั่งของวันที่ {window.NEOFEED_FMT_DATE?.(date) || date} กดใช้ยอดนี้ได้ที่ Intake/Output ใน Calculator
            </div>
          </div>
          <div className="nio-grid">
            <NurseNum name="weightG" label="น้ำหนักเช้านี้" unit="g" value={f.weightG}
              onChange={(v) => { setWeightTouched(true); set("weightG")(v); }}
              hint={measured ? `บันทึกไว้แล้ว ${measured.w} g — แก้ได้` : "ไม่บังคับ · เข้ากราฟการเจริญเติบโต"} />
            <NurseNum name="ivInMl" label="IV เข้า" unit="mL/24 ชม." value={f.ivInMl} onChange={set("ivInMl")} />
            <NurseNum name="enInMl" label="นม/EN เข้า" unit="mL/24 ชม." value={f.enInMl} onChange={set("enInMl")} />
            <div className="field">
              <label htmlFor="nio-feed">ชนิดนม</label>
              <select id="nio-feed" className="sel" value={f.feedType} onChange={e => set("feedType")(e.target.value)} style={{ minHeight: 44 }}>
                <option value="">— ไม่ระบุ —</option>
                {NURSING_FEED_OPTIONS.map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
              </select>
            </div>
            <NurseNum name="urineMl" label="ปัสสาวะ" unit="mL/24 ชม." value={f.urineMl} onChange={set("urineMl")}
              hint={rate != null ? `${D_L.displayNum(rate, 1)} mL/kg/h${urineBasis(entries, date)}` : null} />
            <NurseNum name="drainMl" label="Drain" unit="mL/24 ชม." value={f.drainMl} onChange={set("drainMl")} />
            <NurseNum name="stoolCount" label="อุจจาระ" unit="ครั้ง" value={f.stoolCount} onChange={set("stoolCount")} integer />
          </div>
          <div className="nio-sum" aria-live="polite">
            เข้า <span className="num">{intake ?? "—"}</span> mL · ออก <span className="num">{out ?? "—"}</span> mL
            {intake != null && out != null && <> · Balance <span className="num">{intake - out >= 0 ? "+" : ""}{ml1(intake - out)}</span> mL</>}
            {(intake == null || out == null) && (vals.ivInMl != null || vals.enInMl != null || vals.urineMl != null || vals.drainMl != null) &&
              <div style={{ fontSize: 11.5, color: "var(--ink-3)" }}>ยอดรวมต้องมีทั้งสองช่อง — ไม่ได้ให้/ไม่มี ใส่ 0</div>}
          </div>
          <div className="nio-note">
            ช่องที่เว้นว่าง = ไม่ได้บันทึก (ไม่ใช่ 0) · ข้อมูลนี้ใช้คำนวณโภชนาการ แฟ้มผู้ป่วยยังเป็นบันทึกหลัก
          </div>
          {problems.length > 0 && (
            <div className="nio-problems" role="alert" style={{ fontSize: 12, color: "var(--crit-ink)", lineHeight: 1.5 }}>
              {problems.join(" · ")}
            </div>
          )}
          {error && <div role="alert" style={{ fontSize: 12.5, color: "var(--crit-ink)", fontWeight: 600 }}>{error}</div>}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button className="btn" onClick={onClose} disabled={busy}>ยกเลิก</button>
            <button className="btn primary" disabled={busy || problems.length > 0} onClick={submit}>
              <Icon name="save" size={14} color="#fff" /> {busy ? "กำลังบันทึก…" : "บันทึก"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// The Dashboard card: today's state first (the round's question is "is it in
// yet?"), then the last seven days newest first, each opening its record.
function NursingIOCard({ patient, records, entries, onOpen, onDelete }) {
  const today = D_L.todayLocal();
  const todays = D_L.nursingRecordOn(records, today);
  const shown = records.slice(0, 7);
  const v = (x) => x == null ? "—" : x;
  return (
    <div className="card nursing-io" style={{ marginBottom: 14 }}>
      <div className="card-h">
        <Icon name="drop" size={14} color="var(--brand)" />
        I/O ประจำวัน (พยาบาล)
        <span className="h-meta">ยอด 24 ชม. · {records.length} วัน</span>
      </div>
      <div className="card-b">
        <div className="nio-head">
          <span className={"log-badge" + (todays ? " is-logged" : "")}>{todays ? "✓ วันนี้บันทึกแล้ว" : "วันนี้ยังไม่ได้บันทึก"}</span>
          <button className="btn primary nio-add" onClick={() => onOpen(todays || null)}>
            <Icon name={todays ? "log" : "plus"} size={14} color="#fff" /> {todays ? "แก้ไข I/O วันนี้" : "บันทึก I/O"}
          </button>
        </div>
        {shown.length === 0
          ? <div className="nio-empty">ยังไม่มีบันทึก I/O — กด “บันทึก I/O” (เลือกวันที่ย้อนหลังได้)</div>
          : <div className="nio-list">
              {shown.map(r => {
                const intake = D_L.nursingIntakeMl(r);
                const rate = urineRate(patient, r, entries);
                const out = nursingOutMl(r);
                const bal = intake != null && out != null ? ml1(intake - out) : null;
                // Only one half of the intake recorded: show the halves, never
                // a "total" that silently counts the blank one as 0.
                const inText = intake != null ? String(intake)
                  : (r.ivInMl != null || r.enInMl != null) ? `— (IV ${v(r.ivInMl)} · นม/EN ${v(r.enInMl)})` : "—";
                return (
                  <div key={r.entryId || r.ts} className="nio-row" role="button" tabIndex={0}
                    onClick={() => onOpen(r)}
                    onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(r); } }}>
                    <div className="nio-date">
                      <strong>{window.NEOFEED_FMT_DATE?.(r.ts) || r.ts}</strong>
                      <span className="nio-dol">DOL {D_L.dolAtDate(patient, r.ts)}</span>
                    </div>
                    <div className="nio-vals num">
                      <span>เข้า {inText}{r.enInMl != null && r.feedType ? ` (${nursingFeedLabel(r.feedType)})` : ""}</span>
                      <span>ปัสสาวะ {v(r.urineMl)}{rate != null ? ` · ${D_L.displayNum(rate, 1)} mL/kg/h${urineBasis(entries, r.ts)}` : ""}</span>
                      <span>Drain {v(r.drainMl)}</span>
                      <span>Bal {bal == null ? "—" : `${bal >= 0 ? "+" : ""}${bal}`}</span>
                      <span>อุจจาระ {v(r.stoolCount)}</span>
                    </div>
                    <div className="nio-who">
                      {whoOf(r.lastModifiedBy || r.enteredBy)}
                      {onDelete && r.entryId && !String(r.entryId).startsWith("tmp_") && (
                        <button className="btn sm nio-del" aria-label={`ลบ I/O ${r.ts}`}
                          onClick={e => {
                            e.stopPropagation();
                            window.NEOFEED_ASK.askThen(`ลบบันทึก I/O วันที่ ${window.NEOFEED_FMT_DATE?.(r.ts) || r.ts} ใช่หรือไม่? การลบนี้ไม่สามารถย้อนกลับได้`, () => onDelete(r));
                          }}>
                          <Icon name="trash" size={12} color="var(--crit)" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>}
        {records.length > shown.length &&
          <div className="nio-more">แสดง 7 วันล่าสุด จาก {records.length} วัน</div>}
      </div>
    </div>
  );
}

window.DailyLog = DailyLog;
window.TrendGraph = TrendGraph;
window.NursingIOCard = NursingIOCard;
window.NursingEntryModal = NursingEntryModal;
