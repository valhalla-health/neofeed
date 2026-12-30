"use strict";
const D_L = window.NEOFEED_DATA;
const n = (v, d = 1) => D_L.displayNum(v, d);
function trendStatus(metricKey, y, [lo, hi]) {
  if (y >= lo && y <= hi) return "ok";
  if (y > hi && metricKey === "kcal") return "warn";
  if (metricKey === "gir") return D_L.girStatus(y) === "crit" ? "crit" : "warn";
  const redAbove = metricKey === "pro" ? Math.max(hi * 1.3, D_L.PROTEIN_HARD_HI) : hi * 1.3;
  return y < lo * 0.7 || y > redAbove ? "crit" : "warn";
}
function pickTarget(metricKey, entry, patient) {
  const RT = D_L.ruleTablesFor(patient);
  if (!entry) return null;
  const isEN = D_L.isFullEn(entry);
  const dol = D_L.entryDol(patient, entry);
  const wt = entry.weight || patient?.bw || 1e3;
  if (isEN) {
    if (metricKey === "kcal") return RT.ENTERAL_TARGETS.kcal();
    if (metricKey === "pro") return RT.ENTERAL_TARGETS.protein();
    if (metricKey === "gir") return null;
    if (metricKey === "fluid") return RT.TARGETS.fluidBand(dol, wt, patient?.bw, patient?.ga);
    if (metricKey === "na") return RT.ENTERAL_TARGETS.na();
    if (metricKey === "k") return RT.ENTERAL_TARGETS.k();
    if (metricKey === "ca") return RT.ENTERAL_TARGETS.ca();
    if (metricKey === "p") return RT.ENTERAL_TARGETS.p();
  } else {
    if (metricKey === "kcal") return RT.TPN_TARGETS.kcal(dol, wt, patient?.bw, patient?.ga);
    if (metricKey === "pro") return RT.TPN_TARGETS.protein(dol, wt, patient?.bw, patient?.ga);
    if (metricKey === "gir") return RT.TARGETS.girTarget(dol, wt, patient?.bw, patient?.ga);
    if (metricKey === "fluid") return RT.TARGETS.fluidBand(dol, wt, patient?.bw, patient?.ga);
    if (metricKey === "na") return RT.TPN_TARGETS.na(dol, wt, patient?.bw, patient?.ga);
    if (metricKey === "k") return RT.TPN_TARGETS.k(dol, wt, patient?.bw, patient?.ga);
    if (metricKey === "ca") return RT.TPN_TARGETS.ca(dol, wt, patient?.bw, patient?.ga);
    if (metricKey === "p") return RT.TPN_TARGETS.p(dol, wt, patient?.bw, patient?.ga);
  }
  return null;
}
const METRICS = [
  // Weight leads the row (Pp, 2026-09-24: "ให้ weight มาอยู่ก่อนหน้า energy").
  // It sat last, behind eight nutrients, so on a phone it was reached only by
  // scrolling the chip row to its far end. Energy stays the default metric.
  { key: "weight", label: "Weight", unit: "g", color: "oklch(50% 0.12 25)", yMax: null, ticks: null },
  // Energy is blue, not the dark green it was: that green sat on top of the
  // green target band and the two read as one (Praew, 2026-09-23).
  { key: "kcal", label: "Energy", unit: "kcal/kg/d", color: "oklch(50% 0.15 250)", yMax: 160, ticks: [0, 30, 60, 90, 120, 150] },
  { key: "pro", label: "Protein", unit: "g/kg/d", color: "oklch(55% 0.13 155)", yMax: 5, ticks: [0, 1, 2, 3, 4, 5] },
  { key: "gir", label: "GIR", unit: "mg/kg/min", color: "oklch(58% 0.14 35)", yMax: 14, ticks: [0, 2, 4, 6, 8, 10, 12, 14] },
  { key: "fluid", label: "Fluid", unit: "mL/kg/d", color: "oklch(56% 0.11 280)", yMax: 200, ticks: [0, 40, 80, 120, 160, 200] },
  { key: "na", label: "Sodium", unit: "mEq/kg/d", color: "oklch(64% 0.13 60)", yMax: 8, ticks: [0, 2, 4, 6, 8] },
  { key: "k", label: "Potassium", unit: "mEq/kg/d", color: "oklch(60% 0.13 320)", yMax: 6, ticks: [0, 1, 2, 3, 4, 5, 6] },
  { key: "ca", label: "Calcium", unit: "mg/kg/d", color: "oklch(58% 0.12 95)", yMax: 220, ticks: [0, 50, 100, 150, 200] },
  { key: "p", label: "Phosphorus", unit: "mg/kg/d", color: "oklch(54% 0.13 340)", yMax: 130, ticks: [0, 25, 50, 75, 100, 125] }
];
function isMilkOnly(e) {
  const ci = e.calcInput || {};
  if (!("noTpn" in ci) && !("totalTPN_mL" in ci)) return D_L.isFullEn(e);
  const noTpn = D_L.orderIsNoTpn(e);
  return !ci.isMEN && Number(e.enVolPerKg) > 0 && !(Number(ci.otherIV_mL) > 0) && (noTpn || !(Number(ci.totalTPN_mL) > 0 || Number(ci.lipidPerKg) > 0));
}
function TrendGraph({ entries, patient }) {
  const [metricKey, setMetricKey] = React.useState("kcal");
  const [xMode, setXMode] = React.useState("dayAdmit");
  const [hover, setHover] = React.useState(null);
  const svgRef = React.useRef(null);
  const metric = METRICS.find((m) => m.key === metricKey);
  const admitDol = D_L.admissionDol(patient);
  const points = React.useMemo(() => metricKey === "weight" ? D_L.weightSeries(patient, entries).map((w) => ({
    x: xMode === "dayAdmit" ? w.dol - admitDol : w.dol,
    y: w.w,
    dol: w.dol,
    dayAdmit: w.dol - admitDol,
    ts: w.ts || "",
    src: w.src,
    raw: w.ts && entries.find((e) => D_L.normalizeDateStr(e.ts) === w.ts) || {},
    band: null
  })).filter((p) => xMode !== "dayAdmit" || p.x >= 0).sort((a, b) => a.x - b.x) : entries.filter((e) => e[metricKey] != null && isFinite(parseFloat(e[metricKey]))).map((e) => {
    const eDol = D_L.entryDol(patient, e);
    return {
      x: xMode === "dayAdmit" ? eDol - admitDol : eDol,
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
      milkOnly: metricKey === "gir" && parseFloat(e.gir) === 0 && isMilkOnly(e)
    };
  }).sort((a, b) => a.x - b.x), [entries, metricKey, xMode, admitDol, patient]);
  if (entries.length === 0) {
    return /* @__PURE__ */ React.createElement("div", { style: { padding: 24, textAlign: "center", color: "var(--ink-3)", fontSize: 13 } }, "No log entries yet — submit a daily log from the Calculator to start the trend.");
  }
  const drawn = points.filter((p) => !p.milkOnly);
  const W = 760, H = 280, pad = { l: 52, r: 24, t: 16, b: 36 };
  const xMin = Math.min(0, ...points.map((p) => p.x));
  const xMaxRaw = Math.max(...points.map((p) => p.x), xMode === "dayAdmit" ? 7 : admitDol + 7);
  const xMax = Math.max(xMaxRaw, xMin + 1);
  let yMin = 0, yMax;
  if (metric.key === "weight") {
    const ys = points.map((p) => p.y).filter((v) => v > 0);
    if (ys.length === 0) {
      yMin = 0;
      yMax = 1e3;
    } else {
      const lo = Math.min(...ys), hi = Math.max(...ys);
      const span = Math.max(hi - lo, 50);
      yMin = Math.max(0, lo - span * 0.15);
      yMax = hi + span * 0.15;
    }
  } else {
    const dataMax = drawn.length ? Math.max(...drawn.map((p) => p.y)) : 0;
    yMax = Math.max(metric.yMax, dataMax * 1.1);
  }
  const xScale = (x) => pad.l + (x - xMin) / (xMax - xMin) * (W - pad.l - pad.r);
  const yScale = (y) => H - pad.b - (y - yMin) / (yMax - yMin) * (H - pad.t - pad.b);
  const xSpan = xMax - xMin;
  const xTickStep = xSpan <= 10 ? 1 : xSpan <= 20 ? 2 : xSpan <= 40 ? 5 : 10;
  const xTicks = [];
  for (let t = Math.ceil(xMin / xTickStep) * xTickStep; t <= xMax; t += xTickStep) xTicks.push(t);
  const yTicks = metric.ticks || (() => {
    const step = (yMax - yMin) / 5;
    return Array.from({ length: 6 }, (_, i) => yMin + step * i);
  })();
  const linePath = () => points.map((p, i) => p.milkOnly ? "" : `${i === 0 || points[i - 1].milkOnly ? "M" : "L"} ${xScale(p.x)} ${yScale(p.y)}`).filter(Boolean).join(" ");
  const handleMove = (e) => {
    if (!drawn.length) return;
    const rect = svgRef.current.getBoundingClientRect();
    const sx = (e.clientX - rect.left) / rect.width * W;
    let nearest = drawn[0], best = Infinity;
    for (const p of drawn) {
      const d = Math.abs(xScale(p.x) - sx);
      if (d < best) {
        best = d;
        nearest = p;
      }
    }
    if (best < 80) setHover(nearest);
    else setHover(null);
  };
  const latest = points[points.length - 1];
  const targetBand = latest && !latest.milkOnly ? latest.band : null;
  const isENMode = latest && D_L.isFullEn(latest.raw);
  const status = latest && targetBand ? trendStatus(metric.key, latest.y, targetBand) : "empty";
  const statusColor = status === "ok" ? "var(--ok)" : status === "warn" ? "var(--warn)" : status === "crit" ? "var(--crit)" : "var(--ink-3)";
  const bandSteps = (() => {
    const withBand = points.filter((p) => p.band && !p.milkOnly);
    if (withBand.length === 0) return [];
    const out = [];
    let gap = false;
    for (const p of points) {
      if (p.milkOnly) {
        gap = true;
        continue;
      }
      if (!p.band) continue;
      const prev = gap ? null : out[out.length - 1];
      const afterGap = gap && out.length > 0;
      gap = false;
      if (prev && prev.lo === p.band[0] && prev.hi === p.band[1]) {
        prev.x1 = p.x;
        continue;
      }
      out.push({ x0: prev ? prev.x1 : p.x, x1: p.x, lo: p.band[0], hi: p.band[1], afterGap });
    }
    if (out.length && !points[0].milkOnly) out[0].x0 = xMin;
    if (out.length && !latest.milkOnly) out[out.length - 1].x1 = xMax;
    out.forEach((b, i) => {
      if (b.x1 > b.x0 || out[i + 1] && !out[i + 1].afterGap) return;
      b.x0 = Math.max(xMin, b.x0 - 0.5);
      b.x1 = Math.min(xMax, b.x1 + 0.5);
    });
    return out;
  })();
  const xAxisLabel = xMode === "dayAdmit" ? "Day of admission" : "Day of life (DOL)";
  return /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "trend-controls", style: { display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center", marginBottom: 14, paddingBottom: 12, borderBottom: "1px solid var(--line-2)" } }, /* @__PURE__ */ React.createElement("div", { className: "trend-chips", style: { display: "flex", gap: 6, flexWrap: "wrap" } }, METRICS.map((m) => {
    const active = m.key === metricKey;
    return /* @__PURE__ */ React.createElement(
      "button",
      {
        key: m.key,
        onClick: () => setMetricKey(m.key),
        className: "trend-chip",
        style: {
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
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
          fontFamily: "inherit"
        }
      },
      /* @__PURE__ */ React.createElement("span", { style: {
        width: 7,
        height: 7,
        borderRadius: 999,
        background: active ? "#fff" : m.color,
        opacity: active ? 0.95 : 1
      } }),
      m.label
    );
  })), /* @__PURE__ */ React.createElement("div", { className: "trend-xaxis", style: { marginLeft: "auto", display: "flex", alignItems: "center", gap: 10 } }, /* @__PURE__ */ React.createElement("span", { style: { fontSize: 10.5, color: "var(--ink-3)", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 600 } }, "X-axis"), /* @__PURE__ */ React.createElement("div", { className: "seg trend-xaxis-seg" }, /* @__PURE__ */ React.createElement("button", { className: xMode === "dayAdmit" ? "on" : "", onClick: () => setXMode("dayAdmit") }, "Admit day"), /* @__PURE__ */ React.createElement("button", { className: xMode === "dol" ? "on" : "", onClick: () => setXMode("dol") }, "DOL")))), latest && /* @__PURE__ */ React.createElement("div", { className: "trend-latest", style: { display: "flex", gap: 28, alignItems: "stretch", marginBottom: 14, padding: "4px 0" } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10.5, color: "var(--ink-3)", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 600 } }, "Latest"), latest.milkOnly ? /* @__PURE__ */ React.createElement("div", { style: { fontSize: 15, fontWeight: 600, color: "var(--ink-2)", marginTop: 4 } }, "นมล้วน ไม่มี IV/TPN") : /* @__PURE__ */ React.createElement("div", { style: { fontSize: 26, fontFamily: "IBM Plex Mono, monospace", fontWeight: 500, color: statusColor, lineHeight: 1.05, marginTop: 2 } }, n(latest.y, metric.key === "weight" ? 0 : 1), /* @__PURE__ */ React.createElement("span", { style: { fontSize: 11.5, color: "var(--ink-3)", marginLeft: 6, fontFamily: "inherit", fontWeight: 400 } }, metric.unit)), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--ink-3)", marginTop: 2, fontFamily: "IBM Plex Mono, monospace" } }, "DOL ", latest.dol, " · Day ", latest.dayAdmit, " of admission · ", latest.ts ? window.NEOFEED_FMT_DATE?.(latest.ts) || latest.ts : "growth chart")), targetBand && /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10.5, color: "var(--ink-3)", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 600, display: "flex", alignItems: "center", gap: 6 } }, "Target", /* @__PURE__ */ React.createElement("span", { style: {
    fontSize: 9.5,
    fontWeight: 700,
    padding: "1px 6px",
    borderRadius: 999,
    background: isENMode ? "oklch(94% 0.05 155)" : "var(--brand-bg-2)",
    color: isENMode ? "oklch(40% 0.13 155)" : "var(--brand-ink)",
    letterSpacing: "0.04em"
  } }, isENMode ? "EN" : "PN")), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 14, fontFamily: "IBM Plex Mono, monospace", color: "var(--ink-2)", marginTop: 6 } }, targetBand[0], "–", targetBand[1], " ", /* @__PURE__ */ React.createElement("span", { style: { color: "var(--ink-3)", fontSize: 11 } }, metric.unit))), points.length >= 2 && latest.y > 0 && points[points.length - 2].y > 0 && /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10.5, color: "var(--ink-3)", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 600 } }, "Δ vs prev"), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 14, fontFamily: "IBM Plex Mono, monospace", color: "var(--ink-2)", marginTop: 6 } }, (() => {
    const prev = points[points.length - 2];
    const d = latest.y - prev.y;
    const sign = d > 0 ? "+" : "";
    return `${sign}${n(d, metric.key === "weight" ? 0 : 1)} ${metric.unit}`;
  })())), !latest.milkOnly && points.length >= 2 && latest.y === 0 && points[points.length - 2].y > 0 && /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10.5, color: "var(--ink-3)", letterSpacing: "0.06em", textTransform: "uppercase", fontWeight: 600 } }, "Status"), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 13, color: "var(--warn)", fontWeight: 600, marginTop: 6 } }, "Route stopped ↓"))), /* @__PURE__ */ React.createElement("div", { style: { position: "relative" } }, /* @__PURE__ */ React.createElement(
    "svg",
    {
      ref: svgRef,
      viewBox: `0 0 ${W} ${H}`,
      style: { width: "100%", height: "auto", maxWidth: W, display: "block" },
      onMouseMove: handleMove,
      onMouseLeave: () => setHover(null)
    },
    /* @__PURE__ */ React.createElement("rect", { x: pad.l, y: pad.t, width: W - pad.l - pad.r, height: H - pad.t - pad.b, fill: "var(--surface)" }),
    bandSteps.map((b, i) => /* @__PURE__ */ React.createElement("g", { key: i }, /* @__PURE__ */ React.createElement(
      "rect",
      {
        x: xScale(b.x0),
        y: yScale(b.hi),
        width: Math.max(0, xScale(b.x1) - xScale(b.x0)),
        height: Math.max(0, yScale(b.lo) - yScale(b.hi)),
        fill: "oklch(52% 0.12 155 / .09)"
      }
    ), /* @__PURE__ */ React.createElement(
      "line",
      {
        x1: xScale(b.x0),
        x2: xScale(b.x1),
        y1: yScale(b.lo),
        y2: yScale(b.lo),
        stroke: "oklch(52% 0.12 155 / .35)",
        strokeWidth: "1",
        strokeDasharray: "3 3"
      }
    ), /* @__PURE__ */ React.createElement(
      "line",
      {
        x1: xScale(b.x0),
        x2: xScale(b.x1),
        y1: yScale(b.hi),
        y2: yScale(b.hi),
        stroke: "oklch(52% 0.12 155 / .35)",
        strokeWidth: "1",
        strokeDasharray: "3 3"
      }
    ), i > 0 && !b.afterGap && /* @__PURE__ */ React.createElement(
      "line",
      {
        x1: xScale(b.x0),
        x2: xScale(b.x0),
        y1: yScale(Math.max(b.hi, bandSteps[i - 1].hi)),
        y2: yScale(Math.min(b.lo, bandSteps[i - 1].lo)),
        stroke: "oklch(52% 0.12 155 / .22)",
        strokeWidth: "1",
        strokeDasharray: "3 3"
      }
    ))),
    bandSteps.length > 0 && /* @__PURE__ */ React.createElement(
      "text",
      {
        x: Math.max(pad.l + 44, xScale(bandSteps[bandSteps.length - 1].x1) - 4),
        y: yScale(bandSteps[bandSteps.length - 1].hi) - 4,
        fontSize: "9.5",
        textAnchor: "end",
        fill: "oklch(40% 0.12 155)",
        fontFamily: "IBM Plex Mono, monospace",
        fontWeight: "600",
        style: { letterSpacing: "0.04em" }
      },
      "TARGET"
    ),
    yTicks.map((t, i) => /* @__PURE__ */ React.createElement("g", { key: i }, /* @__PURE__ */ React.createElement(
      "line",
      {
        x1: pad.l,
        x2: W - pad.r,
        y1: yScale(t),
        y2: yScale(t),
        stroke: "oklch(93% 0.008 198)",
        strokeWidth: "1"
      }
    ), /* @__PURE__ */ React.createElement(
      "text",
      {
        x: pad.l - 8,
        y: yScale(t) + 3.5,
        fontSize: "10",
        textAnchor: "end",
        fill: "var(--ink-3)",
        fontFamily: "IBM Plex Mono, monospace"
      },
      metric.key === "weight" ? Math.round(t) : D_L.displayNum(t, 1)
    ))),
    xTicks.map((t) => /* @__PURE__ */ React.createElement("g", { key: t }, /* @__PURE__ */ React.createElement("line", { x1: xScale(t), x2: xScale(t), y1: H - pad.b, y2: H - pad.b + 4, stroke: "var(--ink-4)" }), /* @__PURE__ */ React.createElement(
      "text",
      {
        x: xScale(t),
        y: H - pad.b + 16,
        fontSize: "10",
        textAnchor: "middle",
        fill: "var(--ink-3)",
        fontFamily: "IBM Plex Mono, monospace"
      },
      t
    ))),
    /* @__PURE__ */ React.createElement("line", { x1: pad.l, x2: W - pad.r, y1: H - pad.b, y2: H - pad.b, stroke: "var(--ink-3)", strokeWidth: "1" }),
    /* @__PURE__ */ React.createElement("line", { x1: pad.l, x2: pad.l, y1: pad.t, y2: H - pad.b, stroke: "var(--ink-3)", strokeWidth: "1" }),
    drawn.length > 0 && /* @__PURE__ */ React.createElement(
      "path",
      {
        d: linePath(),
        stroke: metric.color,
        strokeWidth: "2",
        fill: "none",
        strokeLinecap: "round",
        strokeLinejoin: "round"
      }
    ),
    drawn.map((p, i) => /* @__PURE__ */ React.createElement(
      "circle",
      {
        key: i,
        cx: xScale(p.x),
        cy: yScale(p.y),
        r: hover?.x === p.x ? 5 : 3.5,
        fill: "#fff",
        stroke: metric.color,
        strokeWidth: "2",
        style: { transition: "r 0.15s" }
      }
    )),
    hover && /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(
      "line",
      {
        x1: xScale(hover.x),
        x2: xScale(hover.x),
        y1: pad.t,
        y2: H - pad.b,
        stroke: "var(--ink-3)",
        strokeWidth: "1",
        strokeDasharray: "2 2",
        opacity: "0.5"
      }
    ), /* @__PURE__ */ React.createElement(
      "circle",
      {
        cx: xScale(hover.x),
        cy: yScale(hover.y),
        r: "6",
        fill: metric.color,
        stroke: "#fff",
        strokeWidth: "2"
      }
    )),
    /* @__PURE__ */ React.createElement(
      "text",
      {
        x: pad.l + (W - pad.l - pad.r) / 2,
        y: H - 6,
        fontSize: "10.5",
        textAnchor: "middle",
        fill: "var(--ink-3)",
        style: { letterSpacing: "0.04em", textTransform: "uppercase", fontWeight: 600 }
      },
      xAxisLabel
    )
  ), hover && /* @__PURE__ */ React.createElement("div", { style: {
    position: "absolute",
    left: `${xScale(hover.x) / W * 100}%`,
    top: `${yScale(hover.y) / H * 100}%`,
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
    zIndex: 10
  } }, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 600, marginBottom: 2 } }, n(hover.y, metric.key === "weight" ? 0 : 1), " ", /* @__PURE__ */ React.createElement("span", { style: { opacity: 0.7, fontWeight: 400 } }, metric.unit)), /* @__PURE__ */ React.createElement("div", { style: { opacity: 0.7, fontSize: 10 } }, "DOL ", hover.dol, " · Day ", hover.dayAdmit, " admit"), hover.band && /* @__PURE__ */ React.createElement("div", { style: { opacity: 0.7, fontSize: 10 } }, "target ", n(hover.band[0], 1), "–", n(hover.band[1], 1), " ", metric.unit), /* @__PURE__ */ React.createElement("div", { style: { opacity: 0.55, fontSize: 9.5 } }, window.NEOFEED_FMT_DATE?.(hover.ts) || hover.ts))));
}
function DailyLog({ patient, log, dol, onAddToday, onEditEntry, onDeleteEntry, onCorrectWeight, nursing = null, onSaveNursing, onDeleteNursing }) {
  const entries = log[patient?.sessionId] || [];
  const [nursingOpen, setNursingOpen] = React.useState(void 0);
  const finalLog = D_L.finalEntries(entries);
  const [showDateModal, setShowDateModal] = React.useState(false);
  const [weightFix, setWeightFix] = React.useState(null);
  const handleDelete = (e, entry) => {
    e.stopPropagation();
    const label = `DOL ${D_L.entryDol(patient, entry)} (${window.NEOFEED_FMT_DATE?.(entry.ts) || entry.ts})`;
    const ask = D_L.isDraftEntry(entry) ? `ลบบันทึก ${label} ใช่หรือไม่? การลบนี้ไม่สามารถย้อนกลับได้` : `ลบคำสั่ง ${label} ใช่หรือไม่? คำสั่งนี้ Submit แล้ว จะลบทุกฉบับของคำสั่งนี้ รวมฉบับแก้ไขก่อนหน้า ถ้าเภสัชได้ใบสั่งไปแล้ว ต้องแจ้งเภสัชเอง การลบนี้ไม่สามารถย้อนกลับได้`;
    window.NEOFEED_ASK.askThen(ask, () => onDeleteEntry(entry));
  };
  return /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "page-head" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("h1", null, "Daily nutritional log")), onAddToday && /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("button", { className: "btn primary", onClick: () => setShowDateModal(true) }, /* @__PURE__ */ React.createElement(Icon, { name: "plus", size: 14, color: "#fff" }), " New log"))), showDateModal && /* @__PURE__ */ React.createElement(
    LogDateModal,
    {
      patient,
      dol,
      entries,
      onClose: () => setShowDateModal(false),
      onConfirm: (dateStr) => {
        setShowDateModal(false);
        onAddToday(dateStr);
      }
    }
  ), weightFix && onCorrectWeight && /* @__PURE__ */ React.createElement(WeightFixModal, { patient, entry: weightFix, onClose: () => setWeightFix(null), onConfirm: onCorrectWeight }), nursing && onSaveNursing && /* @__PURE__ */ React.createElement(
    NursingIOCard,
    {
      patient,
      records: nursing,
      entries,
      onOpen: (rec) => setNursingOpen(rec),
      onDelete: onDeleteNursing
    }
  ), nursingOpen !== void 0 && /* @__PURE__ */ React.createElement(
    NursingEntryModal,
    {
      patient,
      record: nursingOpen,
      entries,
      onClose: () => setNursingOpen(void 0),
      onSubmit: onSaveNursing
    }
  ), /* @__PURE__ */ React.createElement("div", { className: "card", style: { marginBottom: 14 } }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "chart", size: 14, color: "var(--brand)" }), "Trend graph", /* @__PURE__ */ React.createElement("span", { className: "h-meta" }, finalLog.length, " ", finalLog.length === 1 ? "record" : "records")), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, /* @__PURE__ */ React.createElement(TrendGraph, { entries: finalLog, patient }))), /* @__PURE__ */ React.createElement("div", { className: "card" }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "log", size: 14, color: "var(--brand)" }), "All entries", /* @__PURE__ */ React.createElement("span", { className: "h-meta" }, entries.length, " records")), entries.length === 0 ? /* @__PURE__ */ React.createElement("div", { className: "card-b", style: { textAlign: "center", color: "var(--ink-3)", fontSize: 13, padding: 24 } }, "No log entries yet.") : (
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
    /* @__PURE__ */ React.createElement("div", { className: "tbl-scroll" }, /* @__PURE__ */ React.createElement("table", { className: "tbl tbl-entries" }, /* @__PURE__ */ React.createElement("thead", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("th", null, "DOL"), /* @__PURE__ */ React.createElement("th", null, "Date"), /* @__PURE__ */ React.createElement(EntryTh, { label: "Weight", metric: "weight" }), /* @__PURE__ */ React.createElement(EntryTh, { label: "Energy", metric: "kcal" }), /* @__PURE__ */ React.createElement(EntryTh, { label: "Fluid", metric: "fluid" }), /* @__PURE__ */ React.createElement(EntryTh, { label: "Protein", metric: "pro" }), /* @__PURE__ */ React.createElement(EntryTh, { label: "GIR", metric: "gir" }), /* @__PURE__ */ React.createElement(EntryTh, { label: "Na / K", metric: "na" }), /* @__PURE__ */ React.createElement(EntryTh, { label: "Ca / P", metric: "ca" }), /* @__PURE__ */ React.createElement("th", null, "Route"), /* @__PURE__ */ React.createElement("th", null, "สถานะ"), onDeleteEntry && /* @__PURE__ */ React.createElement("th", null))), /* @__PURE__ */ React.createElement("tbody", null, (() => {
      const admitDol = D_L.admissionDol(patient);
      return entries.concat(D_L.carriedMilkRows(patient, entries)).sort((a, b) => String(b.ts || "").localeCompare(String(a.ts || ""))).map((e, i) => {
        const pending = /^(local_)?tmp_/.test(String(e.entryId || ""));
        const editable = !!(onEditEntry && e.entryId) && !pending;
        const eDol = D_L.entryDol(patient, e);
        const weightFixable = !!onCorrectWeight && !e.carried && !pending && !!e.entryId && !D_L.isDraftEntry(e) && Number(e.weight) > 0;
        return /* @__PURE__ */ React.createElement(
          "tr",
          {
            key: e.entryId || i,
            "data-admit-day": eDol - admitDol,
            "data-carried": e.carried ? "" : void 0,
            onClick: editable ? () => onEditEntry(e) : void 0,
            title: e.carried ? "แถวนี้ไม่ใช่ใบสั่ง แค่คำนวณให้ดู ใช้ปริมาณนมจากใบสั่ง DOL " + e.from + " กับน้ำหนักที่ชั่งวันนั้น" : pending ? "กำลังบันทึก…" : editable ? e.lastModifiedBy ? `แก้ไขล่าสุดโดย ${e.lastModifiedBy} — กดเพื่อแก้ไข` : "กดเพื่อแก้ไข" : "บันทึกเก่า — แก้ไขไม่ได้",
            style: { cursor: editable ? "pointer" : "default" }
          },
          /* @__PURE__ */ React.createElement("td", { className: "num", style: { fontWeight: 600 } }, eDol),
          /* @__PURE__ */ React.createElement("td", { style: { color: "var(--ink-3)", fontSize: 11.5 } }, window.NEOFEED_FMT_DATE?.(e.ts) || e.ts),
          /* @__PURE__ */ React.createElement("td", { className: "num", onClick: weightFixable ? (ev) => ev.stopPropagation() : void 0 }, weightFixable ? /* @__PURE__ */ React.createElement(
            "button",
            {
              type: "button",
              className: "wt-fix-btn",
              title: "แก้ Current weight",
              "aria-label": `แก้ Current weight DOL ${eDol} (${e.weight} g)`,
              onClick: () => setWeightFix(e),
              style: {
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                minHeight: 32,
                padding: "2px 8px",
                border: "1px solid var(--line)",
                borderRadius: "var(--r-sm)",
                background: "var(--surface)",
                font: "inherit",
                color: "inherit",
                cursor: "pointer"
              }
            },
            e.weight,
            /* @__PURE__ */ React.createElement("span", { style: { fontSize: 10.5, color: "var(--brand)", fontWeight: 600 } }, "แก้")
          ) : e.weight || "—"),
          /* @__PURE__ */ React.createElement("td", { className: "num" }, n(e.kcal, 0)),
          /* @__PURE__ */ React.createElement("td", { className: "num" }, n(e.fluid, 0)),
          /* @__PURE__ */ React.createElement("td", { className: "num" }, n(e.pro, 1)),
          /* @__PURE__ */ React.createElement("td", { className: "num" }, n(e.gir, 1)),
          /* @__PURE__ */ React.createElement("td", { className: "num" }, n(e.na, 1), " / ", n(e.k, 1)),
          /* @__PURE__ */ React.createElement("td", { className: "num" }, n(e.ca, 0), " / ", n(e.p, 0)),
          /* @__PURE__ */ React.createElement("td", { style: { color: "var(--ink-2)" } }, e.route),
          /* @__PURE__ */ React.createElement("td", null, e.carried ? /* @__PURE__ */ React.createElement("span", { className: "chip" }, /* @__PURE__ */ React.createElement("span", { className: "d" }), "ไม่มีใบสั่ง · คิดจากนม DOL ", e.from) : pending ? /* @__PURE__ */ React.createElement("span", { className: "chip" }, /* @__PURE__ */ React.createElement("span", { className: "d" }), "กำลังบันทึก…") : /* @__PURE__ */ React.createElement("span", { className: `chip${D_L.isDraftEntry(e) ? " warn" : " ok"}` }, /* @__PURE__ */ React.createElement("span", { className: "d" }), D_L.isDraftEntry(e) ? Number(e.weight) > 0 ? "Draft · ยังไม่ submit" : "Draft · ยังไม่ใส่น้ำหนัก" : Number(e.calcInput?.orderRev || e.revisionNumber) > 1 ? "Submitted · ฉบับแก้ไข" : "Submitted"), !e.carried && D_L.isTrialOrder(e) && /* @__PURE__ */ React.createElement("span", { className: "chip warn trial-chip", style: { marginLeft: 6 } }, !D_L.isDraftEntry(e) && !D_L.trialWard(patient) && D_L.normalizeDateStr(e.ts) >= D_L.todayLocal() ? "ลองคำนวณ · ต้อง Submit ใหม่" : "ลองคำนวณ")),
          onDeleteEntry && /* @__PURE__ */ React.createElement("td", { onClick: (e2) => e2.stopPropagation() }, e.entryId && !pending && /* @__PURE__ */ React.createElement("button", { className: "icon-btn", title: "ลบบันทึกนี้", onClick: (ev) => handleDelete(ev, e) }, /* @__PURE__ */ React.createElement(Icon, { name: "trash", size: 14, color: "var(--crit)" })))
        );
      });
    })())))
  )));
}
function EntryTh({ label, metric }) {
  const unit = METRICS.find((m) => m.key === metric).unit;
  return /* @__PURE__ */ React.createElement("th", null, label, /* @__PURE__ */ React.createElement("span", { className: "th-unit" }, unit));
}
function WeightFixModal({ patient, entry, onClose, onConfirm }) {
  const eDol = D_L.entryDol(patient, entry);
  const [val, setVal] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const check = D_L.weightFixCheck(patient, entry, val);
  const dosedG = Number(entry?.calcInput?.tpnWtG) || 0;
  const measured = (patient?.weights || []).find((w) => w && Number(w.dol) === eDol && w.w != null);
  const save = () => {
    if (busy || !check.ok) return;
    setError("");
    setBusy(true);
    Promise.resolve(onConfirm(entry, check.wtG)).then((res) => {
      setBusy(false);
      if (!res || res.ok !== true) {
        setError(res && res.error || "บันทึกไม่สำเร็จ — ลองใหม่อีกครั้ง");
        return;
      }
      onClose();
    }, (e) => {
      setBusy(false);
      setError(e && e.message || "บันทึกไม่สำเร็จ — ลองใหม่อีกครั้ง");
    });
  };
  const small = { fontSize: 12.5, lineHeight: 1.5 };
  return /* @__PURE__ */ React.createElement("div", { className: "picker-backdrop", onClick: busy || val !== "" ? void 0 : onClose }, /* @__PURE__ */ React.createElement(
    "div",
    {
      className: "picker weight-fix-modal",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": `แก้ Current weight DOL ${eDol}`,
      style: { width: 380 },
      onClick: (e) => e.stopPropagation()
    },
    /* @__PURE__ */ React.createElement("div", { className: "picker-h", style: { justifyContent: "space-between" } }, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 600, fontSize: 15 } }, "แก้ Current weight · DOL ", eDol), /* @__PURE__ */ React.createElement("button", { className: "icon-btn", "aria-label": "ปิด", onClick: onClose, disabled: busy }, /* @__PURE__ */ React.createElement(Icon, { name: "x", size: 14 }))),
    /* @__PURE__ */ React.createElement("div", { style: { padding: 18, display: "flex", flexDirection: "column", gap: 10 } }, /* @__PURE__ */ React.createElement("div", { className: "weight-fix-now", style: { ...small, color: "var(--ink-2)" } }, "ตอนนี้ ", /* @__PURE__ */ React.createElement("span", { className: "num" }, entry.weight), " g", dosedG > 0 && /* @__PURE__ */ React.createElement(React.Fragment, null, " · TPN calc. weight ", /* @__PURE__ */ React.createElement("span", { className: "num" }, dosedG), " g")), check.closed ? /* @__PURE__ */ React.createElement("div", { className: "weight-fix-closed", role: "alert", style: { ...small, color: "var(--crit)" } }, check.why) : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", { htmlFor: "weight-fix-input" }, "Current weight ที่ถูกต้อง", /* @__PURE__ */ React.createElement("span", { className: "unit" }, "(g)")), /* @__PURE__ */ React.createElement(
      "input",
      {
        id: "weight-fix-input",
        name: "weightFixG",
        type: "text",
        inputMode: "numeric",
        className: "inp num",
        placeholder: "—",
        autoFocus: true,
        value: val,
        disabled: busy,
        onChange: (e) => {
          setError("");
          setVal(e.target.value.replace(/[^0-9.]/g, ""));
        },
        onKeyDown: (e) => {
          if (e.key === "Enter") save();
        },
        style: { minHeight: 44 }
      }
    )), check.ok && /* @__PURE__ */ React.createElement("div", { className: "weight-fix-same", role: "status", style: { ...small, color: "var(--ink-2)" } }, check.heldG > 0 ? /* @__PURE__ */ React.createElement(React.Fragment, null, "TPN calc. weight คงไว้ที่ ", /* @__PURE__ */ React.createElement("span", { className: "num" }, check.dosedG), " g (น้ำหนักอัตโนมัติของ ", /* @__PURE__ */ React.createElement("span", { className: "num" }, check.wtG), " g คือ ", /* @__PURE__ */ React.createElement("span", { className: "num" }, check.autoG), " g) ") : /* @__PURE__ */ React.createElement(React.Fragment, null, "TPN calc. weight ", /* @__PURE__ */ React.createElement("span", { className: "num" }, check.dosedG), " g เท่าเดิม "), "ตัวเลข TPN ทุกตัวเท่าเดิม ยังเป็นฉบับเดิม ไม่ต้อง Submit ใหม่"), !check.ok && check.why && /* @__PURE__ */ React.createElement("div", { className: "weight-fix-why", role: "alert", style: { ...small, color: "var(--crit)" } }, check.why), check.ok && measured && Number(measured.w) !== check.wtG && /* @__PURE__ */ React.createElement("div", { className: "weight-fix-measured", style: { ...small, color: "var(--warn-ink)" } }, "หน้า Growth ลงน้ำหนัก DOL ", eDol, " ไว้ ", /* @__PURE__ */ React.createElement("span", { className: "num" }, measured.w), " g และกราฟใช้ค่านั้น — แก้ที่หน้า Growth ด้วย"), !check.far && /* @__PURE__ */ React.createElement("div", { className: "weight-fix-other", style: { fontSize: 11.5, color: "var(--ink-3)", lineHeight: 1.5 } }, "ถ้าต้องการให้ TPN คิดจากน้ำหนักใหม่ เปิดใบสั่งใน Calculator แล้ว Submit (เป็นฉบับใหม่)")), error && /* @__PURE__ */ React.createElement("div", { className: "weight-fix-error", role: "alert", style: { ...small, color: "var(--crit)" } }, error), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 } }, /* @__PURE__ */ React.createElement("button", { className: "btn", onClick: onClose, disabled: busy }, check.closed ? "ปิด" : "ยกเลิก"), !check.closed && /* @__PURE__ */ React.createElement("button", { className: "btn primary", onClick: save, disabled: busy || !check.ok }, busy ? "กำลังบันทึก…" : "บันทึกน้ำหนัก")))
  ));
}
function LogDateModal({ patient, dol, entries, onClose, onConfirm }) {
  const today = D_L.todayLocal();
  const [mode, setMode] = React.useState("today");
  const [date, setDate] = React.useState(today);
  const pickedDol = D_L.dolAtDate(patient, date);
  const target = mode === "pick" ? date : today;
  const existing = (entries || []).some((e) => D_L.normalizeDateStr(e.ts) === target && e.entryId && !String(e.entryId).startsWith("tmp_"));
  const checkMilk = !existing && D_L.latestOrderIsNoTpn(entries);
  return /* @__PURE__ */ React.createElement("div", { className: "picker-backdrop", onClick: onClose }, /* @__PURE__ */ React.createElement("div", { className: "picker", style: { width: 380 }, onClick: (e) => e.stopPropagation() }, /* @__PURE__ */ React.createElement("div", { className: "picker-h", style: { justifyContent: "space-between" } }, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 600, fontSize: 15 } }, "บันทึกข้อมูลโภชนาการ"), /* @__PURE__ */ React.createElement("button", { className: "icon-btn", onClick: onClose }, /* @__PURE__ */ React.createElement(Icon, { name: "x", size: 14 }))), /* @__PURE__ */ React.createElement("div", { style: { padding: 18, display: "flex", flexDirection: "column", gap: 10 } }, [
    { key: "today", label: `วันนี้ · DOL ${dol}` },
    { key: "pick", label: "เลือกวันที่ย้อนหลัง" }
  ].map((opt) => /* @__PURE__ */ React.createElement("label", { key: opt.key, style: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    width: "100%",
    padding: "14px 14px",
    fontSize: 14.5,
    cursor: "pointer",
    border: "1.5px solid " + (mode === opt.key ? "var(--brand)" : "var(--line)"),
    background: mode === opt.key ? "var(--brand-bg)" : "transparent",
    borderRadius: 10,
    transition: "border-color .15s ease, background .15s ease"
  } }, /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "radio",
      name: "logdate-mode",
      checked: mode === opt.key,
      onChange: () => setMode(opt.key),
      style: { width: 18, height: 18, flexShrink: 0 }
    }
  ), opt.label)), mode === "pick" && /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" } }, /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "date",
      className: "inp",
      min: patient?.admissionDate || void 0,
      max: today,
      value: date,
      onChange: (e) => setDate(e.target.value),
      style: { flex: "1 1 160px", minHeight: 44 }
    }
  ), /* @__PURE__ */ React.createElement("span", { className: "chip brand", style: { fontSize: 12 } }, "DOL ", pickedDol)), checkMilk && /* @__PURE__ */ React.createElement("div", { className: "logdate-milk", style: { fontSize: 12.5, color: "var(--ink-2)", lineHeight: 1.5 } }, "ใบสั่งล่าสุดไม่มี TPN หน้าถัดไปใส่นมเดิมไว้ให้แล้ว เช็กก่อน Submit ว่ายังกินเท่าเดิมไหม"), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 } }, /* @__PURE__ */ React.createElement("button", { className: "btn", onClick: onClose }, "ยกเลิก"), /* @__PURE__ */ React.createElement("button", { className: "btn primary", onClick: () => onConfirm(mode === "pick" ? date : today) }, /* @__PURE__ */ React.createElement(Icon, { name: "plus", size: 14, color: "#fff" }), " ดำเนินการต่อ")))));
}
const NURSING_FEED_OPTIONS = [...Object.entries(D_L.EN_DB).map(([k, v]) => [k, v.label]), ["MIXED", "หลายชนิด"]];
const nursingFeedLabel = (k) => k === "MIXED" ? "หลายชนิด" : D_L.EN_DB[k]?.label || k || "";
const NURSING_ML_FIELDS = [
  ["ivInMl", "IV เข้า"],
  ["enInMl", "นม/EN เข้า"],
  ["urineMl", "ปัสสาวะ"],
  ["drainMl", "Drain"]
];
const whoOf = (email) => String(email || "").split("@")[0];
const ml1 = (x) => Math.round(x * 10) / 10;
const nursingOutMl = (r) => r?.urineMl == null || r?.drainMl == null ? null : ml1(Number(r.urineMl) + Number(r.drainMl));
function urineBasis(entries, ts) {
  const g = D_L.ioTpnWeightOn(entries, ts);
  return g ? ` (น้ำหนักคำนวณ TPN ${D_L.displayNum(g, 0)} g)` : "";
}
function urineRate(patient, rec, entries) {
  if (rec?.urineMl == null) return null;
  const { g } = D_L.ioDivisorG(patient, D_L.dolAtDate(patient, rec.ts), null, entries, D_L.ioTpnWeightOn(entries, rec.ts));
  return g ? rec.urineMl / (g / 1e3) / 24 : null;
}
function NurseNum({ name, label, unit, value, onChange, integer = false, hint }) {
  return /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", { htmlFor: `nio-${name}` }, label, unit && /* @__PURE__ */ React.createElement("span", { className: "unit" }, "(", unit, ")")), /* @__PURE__ */ React.createElement(
    "input",
    {
      id: `nio-${name}`,
      name,
      type: "text",
      inputMode: integer ? "numeric" : "decimal",
      className: "inp num",
      placeholder: "—",
      value,
      onChange: (e) => {
        let s = e.target.value.replace(/[^0-9.]/g, "");
        const dot = s.indexOf(".");
        if (dot !== -1) s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, "");
        onChange(s);
      }
    }
  ), hint && /* @__PURE__ */ React.createElement("div", { className: "field-hint", style: { fontSize: 11, color: "var(--ink-3)", marginTop: 2 } }, hint));
}
function NursingEntryModal({ patient, record, entries, onClose, onSubmit }) {
  const today = D_L.todayLocal();
  const editing = !!record;
  const [date, setDate] = React.useState(record ? record.ts : today);
  const dol = D_L.dolAtDate(patient, date);
  const measuredAt = (d) => (patient?.weights || []).find((w) => w && w.dol === D_L.dolAtDate(patient, d) && w.w != null) || null;
  const str = (v) => v == null ? "" : String(v);
  const [f, setF] = React.useState(() => ({
    weightG: str(measuredAt(record ? record.ts : today)?.w),
    ivInMl: str(record?.ivInMl),
    enInMl: str(record?.enInMl),
    feedType: record?.feedType || "",
    urineMl: str(record?.urineMl),
    drainMl: str(record?.drainMl),
    stoolCount: str(record?.stoolCount)
  }));
  const [weightTouched, setWeightTouched] = React.useState(false);
  const set = (k) => (v) => setF((prev) => ({ ...prev, [k]: v }));
  const [opened] = React.useState(() => JSON.stringify({ date, f }));
  const pristine = JSON.stringify({ date, f }) === opened;
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const pickDate = (d) => {
    setDate(d);
    if (!weightTouched) setF((prev) => ({ ...prev, weightG: str(measuredAt(d)?.w) }));
  };
  const num = (s) => s === "" || s == null ? null : Number(s);
  const vals = {
    ivInMl: num(f.ivInMl),
    enInMl: num(f.enInMl),
    urineMl: num(f.urineMl),
    drainMl: num(f.drainMl),
    stoolCount: num(f.stoolCount)
  };
  const weight = num(f.weightG);
  const anyIO = Object.values(vals).some((v) => v != null);
  const measured = measuredAt(date);
  const weightChanged = weight != null && weight !== (measured?.w ?? null);
  const problems = [];
  NURSING_ML_FIELDS.forEach(([k, lbl]) => {
    if (vals[k] != null && !(vals[k] >= 0 && vals[k] <= 3e3)) problems.push(`${lbl} ต้องอยู่ระหว่าง 0–3000 mL`);
  });
  if (vals.stoolCount != null && !(Number.isInteger(vals.stoolCount) && vals.stoolCount <= 20)) problems.push("อุจจาระเป็นจำนวนเต็ม 0–20 ครั้ง");
  if (weight != null && !(weight >= 200 && weight <= 8e3)) problems.push("น้ำหนัก 200–8000 g");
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
      date,
      dol,
      entry: anyIO ? { ts: date, ...vals, feedType: f.feedType, appVersion: D_L.appVersion() } : null,
      weightG: weightChanged ? weight : null,
      record: record || null
    })).then((res) => {
      setBusy(false);
      if (res && res.ok === false) {
        setError(res.error || "บันทึกไม่สำเร็จ — ลองใหม่อีกครั้ง");
        return;
      }
      onClose();
    }, (e) => {
      setBusy(false);
      setError(e && e.message || "บันทึกไม่สำเร็จ — ลองใหม่อีกครั้ง");
    });
  };
  return /* @__PURE__ */ React.createElement("div", { className: "picker-backdrop", onClick: () => {
    if (pristine && !busy) onClose();
  } }, /* @__PURE__ */ React.createElement(
    "div",
    {
      className: "picker nursing-modal",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": editing ? "แก้ไข I/O ประจำวัน" : "บันทึก I/O ประจำวัน",
      style: { width: 460 },
      onClick: (e) => e.stopPropagation()
    },
    /* @__PURE__ */ React.createElement("div", { className: "picker-h", style: { justifyContent: "space-between" } }, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 600, fontSize: 15 } }, editing ? "แก้ไข I/O ประจำวัน" : "บันทึก I/O ประจำวัน", " · ", D_L.patientName(patient) || "—", /* @__PURE__ */ React.createElement("span", { style: { fontWeight: 400, color: "var(--ink-3)" } }, " · ", window.NEOFEED_DATA.bedLabelOf(patient?.currentBed) || "—")), /* @__PURE__ */ React.createElement("button", { className: "icon-btn", onClick: onClose, "aria-label": "ปิด", disabled: busy }, /* @__PURE__ */ React.createElement(Icon, { name: "x", size: 14 }))),
    /* @__PURE__ */ React.createElement("div", { style: { padding: 18, display: "flex", flexDirection: "column", gap: 12 } }, /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", { htmlFor: "nio-date" }, "ยอด 24 ชม. ที่ปิดยอดเช้าวันที่"), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" } }, /* @__PURE__ */ React.createElement(
      "input",
      {
        id: "nio-date",
        type: "date",
        className: "inp",
        value: date,
        disabled: editing,
        min: admitted || void 0,
        max: today,
        onChange: (e) => pickDate(e.target.value),
        style: { flex: "1 1 160px", minHeight: 44 }
      }
    ), /* @__PURE__ */ React.createElement("span", { className: "chip brand", style: { fontSize: 12 } }, "DOL ", dol)), /* @__PURE__ */ React.createElement("div", { className: "field-hint", style: { fontSize: 11, color: "var(--ink-3)", marginTop: 2 } }, "ใบสั่งของวันที่ ", window.NEOFEED_FMT_DATE?.(date) || date, " กดใช้ยอดนี้ได้ที่ Intake/Output ใน Calculator")), /* @__PURE__ */ React.createElement("div", { className: "nio-grid" }, /* @__PURE__ */ React.createElement(
      NurseNum,
      {
        name: "weightG",
        label: "น้ำหนักเช้านี้",
        unit: "g",
        value: f.weightG,
        onChange: (v) => {
          setWeightTouched(true);
          set("weightG")(v);
        },
        hint: measured ? `บันทึกไว้แล้ว ${measured.w} g — แก้ได้` : "ไม่บังคับ · เข้ากราฟการเจริญเติบโต"
      }
    ), /* @__PURE__ */ React.createElement(NurseNum, { name: "ivInMl", label: "IV เข้า", unit: "mL/24 ชม.", value: f.ivInMl, onChange: set("ivInMl") }), /* @__PURE__ */ React.createElement(NurseNum, { name: "enInMl", label: "นม/EN เข้า", unit: "mL/24 ชม.", value: f.enInMl, onChange: set("enInMl") }), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", { htmlFor: "nio-feed" }, "ชนิดนม"), /* @__PURE__ */ React.createElement("select", { id: "nio-feed", className: "sel", value: f.feedType, onChange: (e) => set("feedType")(e.target.value), style: { minHeight: 44 } }, /* @__PURE__ */ React.createElement("option", { value: "" }, "— ไม่ระบุ —"), NURSING_FEED_OPTIONS.map(([k, lbl]) => /* @__PURE__ */ React.createElement("option", { key: k, value: k }, lbl)))), /* @__PURE__ */ React.createElement(
      NurseNum,
      {
        name: "urineMl",
        label: "ปัสสาวะ",
        unit: "mL/24 ชม.",
        value: f.urineMl,
        onChange: set("urineMl"),
        hint: rate != null ? `${D_L.displayNum(rate, 1)} mL/kg/h${urineBasis(entries, date)}` : null
      }
    ), /* @__PURE__ */ React.createElement(NurseNum, { name: "drainMl", label: "Drain", unit: "mL/24 ชม.", value: f.drainMl, onChange: set("drainMl") }), /* @__PURE__ */ React.createElement(NurseNum, { name: "stoolCount", label: "อุจจาระ", unit: "ครั้ง", value: f.stoolCount, onChange: set("stoolCount"), integer: true })), /* @__PURE__ */ React.createElement("div", { className: "nio-sum", "aria-live": "polite" }, "เข้า ", /* @__PURE__ */ React.createElement("span", { className: "num" }, intake ?? "—"), " mL · ออก ", /* @__PURE__ */ React.createElement("span", { className: "num" }, out ?? "—"), " mL", intake != null && out != null && /* @__PURE__ */ React.createElement(React.Fragment, null, " · Balance ", /* @__PURE__ */ React.createElement("span", { className: "num" }, intake - out >= 0 ? "+" : "", ml1(intake - out)), " mL"), (intake == null || out == null) && (vals.ivInMl != null || vals.enInMl != null || vals.urineMl != null || vals.drainMl != null) && /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11.5, color: "var(--ink-3)" } }, "ยอดรวมต้องมีทั้งสองช่อง — ไม่ได้ให้/ไม่มี ใส่ 0")), /* @__PURE__ */ React.createElement("div", { className: "nio-note" }, "ช่องที่เว้นว่าง = ไม่ได้บันทึก (ไม่ใช่ 0) · ข้อมูลนี้ใช้คำนวณโภชนาการ แฟ้มผู้ป่วยยังเป็นบันทึกหลัก"), problems.length > 0 && /* @__PURE__ */ React.createElement("div", { className: "nio-problems", role: "alert", style: { fontSize: 12, color: "var(--crit-ink)", lineHeight: 1.5 } }, problems.join(" · ")), error && /* @__PURE__ */ React.createElement("div", { role: "alert", style: { fontSize: 12.5, color: "var(--crit-ink)", fontWeight: 600 } }, error), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", justifyContent: "flex-end", gap: 8 } }, /* @__PURE__ */ React.createElement("button", { className: "btn", onClick: onClose, disabled: busy }, "ยกเลิก"), /* @__PURE__ */ React.createElement("button", { className: "btn primary", disabled: busy || problems.length > 0, onClick: submit }, /* @__PURE__ */ React.createElement(Icon, { name: "save", size: 14, color: "#fff" }), " ", busy ? "กำลังบันทึก…" : "บันทึก")))
  ));
}
function NursingIOCard({ patient, records, entries, onOpen, onDelete }) {
  const today = D_L.todayLocal();
  const todays = D_L.nursingRecordOn(records, today);
  const shown = records.slice(0, 7);
  const v = (x) => x == null ? "—" : x;
  return /* @__PURE__ */ React.createElement("div", { className: "card nursing-io", style: { marginBottom: 14 } }, /* @__PURE__ */ React.createElement("div", { className: "card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "drop", size: 14, color: "var(--brand)" }), "I/O ประจำวัน (พยาบาล)", /* @__PURE__ */ React.createElement("span", { className: "h-meta" }, "ยอด 24 ชม. · ", records.length, " วัน")), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, /* @__PURE__ */ React.createElement("div", { className: "nio-head" }, /* @__PURE__ */ React.createElement("span", { className: "log-badge" + (todays ? " is-logged" : "") }, todays ? "✓ วันนี้บันทึกแล้ว" : "วันนี้ยังไม่ได้บันทึก"), /* @__PURE__ */ React.createElement("button", { className: "btn primary nio-add", onClick: () => onOpen(todays || null) }, /* @__PURE__ */ React.createElement(Icon, { name: todays ? "log" : "plus", size: 14, color: "#fff" }), " ", todays ? "แก้ไข I/O วันนี้" : "บันทึก I/O")), shown.length === 0 ? /* @__PURE__ */ React.createElement("div", { className: "nio-empty" }, "ยังไม่มีบันทึก I/O — กด “บันทึก I/O” (เลือกวันที่ย้อนหลังได้)") : /* @__PURE__ */ React.createElement("div", { className: "nio-list" }, shown.map((r) => {
    const intake = D_L.nursingIntakeMl(r);
    const rate = urineRate(patient, r, entries);
    const out = nursingOutMl(r);
    const bal = intake != null && out != null ? ml1(intake - out) : null;
    const inText = intake != null ? String(intake) : r.ivInMl != null || r.enInMl != null ? `— (IV ${v(r.ivInMl)} · นม/EN ${v(r.enInMl)})` : "—";
    return /* @__PURE__ */ React.createElement(
      "div",
      {
        key: r.entryId || r.ts,
        className: "nio-row",
        role: "button",
        tabIndex: 0,
        onClick: () => onOpen(r),
        onKeyDown: (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onOpen(r);
          }
        }
      },
      /* @__PURE__ */ React.createElement("div", { className: "nio-date" }, /* @__PURE__ */ React.createElement("strong", null, window.NEOFEED_FMT_DATE?.(r.ts) || r.ts), /* @__PURE__ */ React.createElement("span", { className: "nio-dol" }, "DOL ", D_L.dolAtDate(patient, r.ts))),
      /* @__PURE__ */ React.createElement("div", { className: "nio-vals num" }, /* @__PURE__ */ React.createElement("span", null, "เข้า ", inText, r.enInMl != null && r.feedType ? ` (${nursingFeedLabel(r.feedType)})` : ""), /* @__PURE__ */ React.createElement("span", null, "ปัสสาวะ ", v(r.urineMl), rate != null ? ` · ${D_L.displayNum(rate, 1)} mL/kg/h${urineBasis(entries, r.ts)}` : ""), /* @__PURE__ */ React.createElement("span", null, "Drain ", v(r.drainMl)), /* @__PURE__ */ React.createElement("span", null, "Bal ", bal == null ? "—" : `${bal >= 0 ? "+" : ""}${bal}`), /* @__PURE__ */ React.createElement("span", null, "อุจจาระ ", v(r.stoolCount))),
      /* @__PURE__ */ React.createElement("div", { className: "nio-who" }, whoOf(r.lastModifiedBy || r.enteredBy), onDelete && r.entryId && !String(r.entryId).startsWith("tmp_") && /* @__PURE__ */ React.createElement(
        "button",
        {
          className: "btn sm nio-del",
          "aria-label": `ลบ I/O ${r.ts}`,
          onClick: (e) => {
            e.stopPropagation();
            window.NEOFEED_ASK.askThen(`ลบบันทึก I/O วันที่ ${window.NEOFEED_FMT_DATE?.(r.ts) || r.ts} ใช่หรือไม่? การลบนี้ไม่สามารถย้อนกลับได้`, () => onDelete(r));
          }
        },
        /* @__PURE__ */ React.createElement(Icon, { name: "trash", size: 12, color: "var(--crit)" })
      ))
    );
  })), records.length > shown.length && /* @__PURE__ */ React.createElement("div", { className: "nio-more" }, "แสดง 7 วันล่าสุด จาก ", records.length, " วัน")));
}
window.DailyLog = DailyLog;
window.TrendGraph = TrendGraph;
window.NursingIOCard = NursingIOCard;
window.NursingEntryModal = NursingEntryModal;
