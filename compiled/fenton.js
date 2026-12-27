"use strict";
const D_F = window.NEOFEED_DATA;
const FENTON_GROWTH_END_WK = 50;
function Segmented({ value, onChange, options }) {
  return /* @__PURE__ */ React.createElement("div", { className: "seg" }, options.map(
    (o) => /* @__PURE__ */ React.createElement("button", { key: o.value, className: value === o.value ? "on" : "", onClick: () => onChange(o.value) }, o.label)
  ));
}
function FentonChart({ patient, entries, currentDol, onUpdate, printMetric, onPrint }) {
  const sex = patient?.sex;
  const sexValid = !!(sex && D_F.FENTON_WEIGHT[sex] && D_F.FENTON_LENGTH_GROWTH_LMS[sex] && D_F.FENTON_HC_GROWTH_LMS[sex]);
  const [metricState, setMetric] = React.useState("weight");
  const metric = printMetric || metricState;
  const [view, setView] = React.useState(null);
  const dragRef = React.useRef(null);
  const [picked, setPicked] = React.useState(null);
  const svgWrapRef = React.useRef(null);
  const [renderedWidth, setRenderedWidth] = React.useState(760);
  React.useEffect(() => {
    const el = svgWrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries2) => {
      const w = entries2[0]?.contentRect?.width;
      if (w) setRenderedWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [sexValid]);
  const tall = !printMetric && renderedWidth < 520;
  React.useEffect(() => {
    setView(null);
  }, [tall]);
  if (!sexValid) {
    return /* @__PURE__ */ React.createElement("div", { className: "card" }, /* @__PURE__ */ React.createElement("div", { className: "card-h fenton-card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "chart", size: 14, color: "var(--brand)" }), "Fenton 2025 growth chart"), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, /* @__PURE__ */ React.createElement("div", { role: "alert", className: "fenton-sex-invalid", style: {
      padding: "12px 14px",
      background: "var(--warn-bg)",
      border: "1px solid var(--warn-line)",
      borderRadius: 8,
      marginBottom: 12,
      fontSize: 13,
      color: "var(--warn-ink)",
      lineHeight: 1.5
    } }, /* @__PURE__ */ React.createElement("strong", null, "เพศในทะเบียนไม่ถูกต้อง — แก้ที่ Edit session"), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12, marginTop: 2 } }, "กราฟ Fenton แยกตามเพศ จึงแสดงไม่ได้จนกว่าจะระบุ Male หรือ Female", sex ? ` (ค่าที่บันทึกไว้: "${String(sex)}")` : "", " · ยังบันทึกน้ำหนัก/ความยาว/HC ได้ตามปกติ")), onUpdate && /* @__PURE__ */ React.createElement("div", { style: { maxWidth: 320 } }, /* @__PURE__ */ React.createElement(MeasurementLogger, { key: patient.sessionId, patient, currentDol, onUpdate }))));
  }
  const GA_MAX = 42;
  const FENTON_END = FENTON_GROWTH_END_WK;
  const WHO_TERM = 40;
  const TERM_BORN_FROM = 37;
  const REF_AGE_OFFSET = 0.5;
  const table = metric === "weight" ? D_F.FENTON_WEIGHT[sex] : [];
  const sizeAtBirthRows = (() => {
    const rows = table.map((r) => [r[0] + REF_AGE_OFFSET, ...r.slice(1)]);
    const inside = rows.filter((r) => r[0] <= GA_MAX);
    const last = inside[inside.length - 1];
    const next = rows.find((r) => r[0] > GA_MAX);
    if (!last || !next || last[0] === GA_MAX) return inside;
    const f = (GA_MAX - last[0]) / (next[0] - last[0]);
    return [...inside, [GA_MAX, ...last.slice(1).map((v, i) => v + f * (next[i + 1] - v))]];
  })();
  const growthLms = (metric === "weight" ? D_F.FENTON_WEIGHT_GROWTH_LMS?.[sex] : metric === "length" ? D_F.FENTON_LENGTH_GROWTH_LMS?.[sex] : D_F.FENTON_HC_GROWTH_LMS?.[sex]) || null;
  const lmsStart = growthLms ? growthLms[0][0] : Infinity;
  const lmsBetween = (rows, t) => {
    if (t >= rows[rows.length - 1][0]) return rows[rows.length - 1].slice(1);
    const i = Math.max(0, rows.findIndex((r) => r[0] >= t) - 1);
    const lo = rows[i], hi = rows[Math.min(i + 1, rows.length - 1)];
    const f = hi[0] === lo[0] ? 0 : (t - lo[0]) / (hi[0] - lo[0]);
    return [1, 2, 3].map((j) => lo[j] + f * (hi[j] - lo[j]));
  };
  const fentonLmsAt = (t) => !growthLms || t < lmsStart || t > growthLms[growthLms.length - 1][0] ? null : lmsBetween(growthLms, t);
  const pma0 = D_F.gaToDecimalWeeks(patient?.ga || 28);
  const bornAtTerm = pma0 >= TERM_BORN_FROM;
  const whoAgeZero = bornAtTerm ? pma0 : WHO_TERM;
  const whoLms = (metric === "weight" ? D_F.WHO_WEIGHT_LMS?.[sex] : metric === "length" ? D_F.WHO_LENGTH_LMS?.[sex] : D_F.WHO_HC_LMS?.[sex]) || null;
  const WHO_LAST_DAY = whoLms ? whoLms[whoLms.length - 1][0] : 0;
  const WHO_MAX = whoLms ? whoAgeZero + WHO_LAST_DAY / 7 : FENTON_END;
  const whoDay = (t) => Math.round((t - whoAgeZero) * 7);
  const whoLmsAt = (t) => {
    if (!whoLms || !bornAtTerm && t < FENTON_END) return null;
    const day = whoDay(t);
    return day < 0 || day > WHO_LAST_DAY ? null : lmsBetween(whoLms, day);
  };
  const lmsAt = (t) => bornAtTerm && whoLms ? whoLmsAt(t) : fentonLmsAt(t) || whoLmsAt(t);
  const lmsZ = ([L, M, S], v) => Math.abs(L) < 1e-6 ? Math.log(v / M) / S : (Math.pow(v / M, L) - 1) / (L * S);
  const lmsValue = ([L, M, S], z) => Math.abs(L) < 1e-6 ? M * Math.exp(S * z) : M * Math.pow(1 + L * S * z, 1 / L);
  const CENTILE_Z = [-1.88079, -1.28155, 0, 1.28155, 1.88079];
  const monitorDataset = growthLms ? [
    ...sizeAtBirthRows.filter((r) => r[0] < lmsStart),
    ...growthLms.filter((r) => r[0] <= FENTON_END).map(([t, ...lms]) => [t, ...CENTILE_Z.map((z) => lmsValue(lms, z))])
  ] : sizeAtBirthRows;
  const birthLms = (metric === "length" ? D_F.FENTON_LENGTH_BIRTH_LMS?.[sex] : metric === "hc" ? D_F.FENTON_HC_BIRTH_LMS?.[sex] : null) || null;
  const birthLmsStart = birthLms ? birthLms[0][0] : Infinity;
  const birthLmsAt = (t) => {
    if (!birthLms || t < birthLmsStart || t > GA_MAX) return null;
    const last = birthLms[birthLms.length - 1];
    if (t >= last[0]) return last.slice(1);
    const i = Math.max(0, birthLms.findIndex((r) => r[0] >= t) - 1);
    const lo = birthLms[i], hi = birthLms[i + 1];
    const f = (t - lo[0]) / (hi[0] - lo[0]);
    return [1, 2, 3].map((j) => lo[j] + f * (hi[j] - lo[j]));
  };
  const birthDataset = metric === "weight" ? sizeAtBirthRows : !birthLms ? monitorDataset : (() => {
    const rows = birthLms.map(([t, ...lms]) => [t, ...CENTILE_Z.map((z) => lmsValue(lms, z))]);
    const last = rows[rows.length - 1];
    return [
      ...monitorDataset.filter((r) => r[0] < birthLmsStart),
      ...rows,
      ...last[0] < GA_MAX ? [[GA_MAX, ...last.slice(1)]] : []
    ];
  })();
  const allPoints = (() => {
    if (metric === "weight") {
      return D_F.weightSeries(patient, entries).map((w) => ({
        pma: pma0 + (w.dol - 1) / 7,
        value: w.w,
        dol: w.dol,
        src: w.src
      }));
    }
    const standalone = (metric === "length" ? patient?.lengths || [] : patient?.hcs || []).map((e) => ({ dol: e.dol, value: e.v }));
    const inline = (patient?.weights || []).filter((w) => (metric === "length" ? w.l : w.hc) != null).map((w) => ({ dol: w.dol, value: metric === "length" ? w.l : w.hc }));
    const byDol = new Map(standalone.map((e) => [e.dol, e.value]));
    inline.forEach((e) => byDol.set(e.dol, e.value));
    return [...byDol.entries()].map(([dol, value]) => ({ pma: pma0 + (dol - 1) / 7, value, dol })).sort((a, b) => a.dol - b.dol);
  })().filter((p) => p.value != null);
  const newestPma = Math.max(0, ...allPoints.map((p) => p.pma));
  const whoOnly = !!whoLms && bornAtTerm && allPoints.some((p) => p.dol > 1);
  const whoOnlyWeeks = whoOnly ? Math.min(WHO_LAST_DAY / 7, Math.max(4, 4 * Math.ceil(Math.round((newestPma - pma0) * 7) / 28))) : 0;
  const xMin = whoOnly ? pma0 : 22;
  const xMax = whoOnly ? pma0 + whoOnlyWeeks : newestPma > GA_MAX ? Math.min(WHO_MAX, GA_MAX + 4 * Math.ceil((newestPma - GA_MAX) / 4)) : GA_MAX;
  const pastMax = (p) => Math.round((p.pma - xMax) * 7) > 0;
  const points = allPoints.filter((p) => p.pma >= xMin && !pastMax(p));
  const hiddenPastMax = allPoints.filter(pastMax).length;
  const latestPoint = allPoints.length ? allPoints[allPoints.length - 1] : null;
  const birthOnly = !whoOnly && points.length > 0 && points[points.length - 1].dol === 1;
  const whoOnlyDataset = whoOnly ? whoLms.filter((r) => r[0] <= whoOnlyWeeks * 7).map(([day, ...lms]) => [pma0 + day / 7, ...CENTILE_Z.map((z) => lmsValue(lms, z))]) : [];
  const dataset = whoOnly ? whoOnlyDataset : birthOnly ? birthDataset : monitorDataset.filter((r) => r[0] <= xMax);
  const whoRows = (() => {
    if (!whoLms || whoOnly || xMax <= FENTON_END || birthOnly) return [];
    const from = FENTON_END;
    const ts = [from, ...whoLms.map((r) => whoAgeZero + r[0] / 7).filter((t) => t > from && t < xMax), xMax];
    return ts.map((t) => [t, ...CENTILE_Z.map((z) => lmsValue(whoLmsAt(t), z))]);
  })();
  const mixed = whoRows.length > 0;
  const refOf = (p) => !p || !(mixed || whoOnly) ? null : p.dol === 1 ? "Fenton" : whoOnly || !fentonLmsAt(p.pma) && whoLmsAt(p.pma) ? "WHO" : "Fenton";
  const yLabel = metric === "weight" ? "Weight (g)" : metric === "length" ? "Length (cm)" : "Head Circumference (cm)";
  const drawn = points.filter((p) => String(p.value).trim() !== "" && Number.isFinite(Number(p.value)));
  const yVals = [...dataset.flatMap((r) => r.slice(1)), ...whoRows.flatMap((r) => r.slice(1)), ...drawn.map((p) => Number(p.value))];
  const yStep = metric !== "weight" ? 5 : tall && Math.max(...yVals) <= 6e3 ? 500 : 1e3;
  const yMin = metric === "weight" ? 0 : Math.max(0, Math.floor((Math.min(...yVals) - 0.5) / yStep) * yStep);
  const yMax = yMin + (Math.max(...yVals) - yMin) * 1.05;
  const W = 760, H = tall ? 840 : 460;
  const chartScale = printMetric ? 1 : Math.min(1, Math.max(renderedWidth / W, 0.35));
  const px = (v) => v / chartScale;
  const pad = { l: px(64), r: px(42), t: px(24), b: px(44) };
  const xScale = (x) => pad.l + (x - xMin) / (xMax - xMin) * (W - pad.l - pad.r);
  const yScale = (y) => H - pad.b - (y - yMin) / (yMax - yMin) * (H - pad.t - pad.b);
  const PERCENTILES = [
    { idx: 1, label: "3rd", color: "oklch(62% 0.06 145)", w: 1.2, dash: "4 3" },
    { idx: 2, label: "10th", color: "oklch(52% 0.055 155)", w: 1.4, dash: "" },
    { idx: 3, label: "50th", color: "oklch(38.5% 0.047 170)", w: 2, dash: "" },
    { idx: 4, label: "90th", color: "oklch(52% 0.055 155)", w: 1.4, dash: "" },
    { idx: 5, label: "97th", color: "oklch(62% 0.06 145)", w: 1.2, dash: "4 3" }
  ];
  const curvePath = (rows, idx) => {
    const pts = rows.map((r) => [xScale(r[0]), yScale(r[idx])]);
    if (pts.length === 0) return "";
    if (pts.length === 1) return `M ${pts[0][0]} ${pts[0][1]}`;
    let d = `M ${pts[0][0]} ${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2] || p2;
      const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
      const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
      const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
      const cp2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2[0]} ${p2[1]}`;
    }
    return d;
  };
  const bandPath = (rows) => {
    const top = curvePath(rows, 4);
    const pts = rows.slice().reverse().map((r) => [xScale(r[0]), yScale(r[2])]);
    if (!pts.length || !top) return "";
    let bottom = `L ${pts[0][0]} ${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2] || p2;
      const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
      const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
      const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
      const cp2y = p2[1] - (p3[1] - p1[1]) / 6;
      bottom += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2[0]} ${p2[1]}`;
    }
    return `${top} ${bottom} Z`;
  };
  const curveSets = mixed ? [dataset, whoRows] : [dataset];
  const xTicks = [];
  for (let t = xMin; t <= xMax + 1e-9; t += 4) xTicks.push(t);
  if (xMax - xTicks[xTicks.length - 1] > 1e-9) xTicks.push(xMax);
  const xTickLabel = (t) => whoOnly ? Math.round(t - pma0) : t;
  const yTicks = [];
  for (let v = yMin; v <= yMax; v += yStep) yTicks.push(v);
  const ordinal = (n) => {
    const ones = n % 10, tens = n % 100;
    const suffix = tens >= 11 && tens <= 13 ? "th" : ones === 1 ? "st" : ones === 2 ? "nd" : ones === 3 ? "rd" : "th";
    return `${n}${suffix}`;
  };
  const centileAmong = (vals, value) => {
    if (value < vals[0]) return "<3rd";
    if (value >= vals[4]) return ">97th";
    for (let i = 0; i < 4; i++) {
      if (value >= vals[i] && value < vals[i + 1]) {
        const ff = (value - vals[i]) / (vals[i + 1] - vals[i]);
        const p = 100 * phi(CENTILE_Z[i] + ff * (CENTILE_Z[i + 1] - CENTILE_Z[i]));
        return `~${ordinal(Math.min(97, Math.max(3, Math.round(p))))}`;
      }
    }
    return null;
  };
  const rowAt = (rows, t) => {
    const lo = rows.find((r, i) => rows[i + 1] ? r[0] <= t && rows[i + 1][0] >= t : r[0] === t);
    if (!lo) return null;
    const hi = rows[rows.indexOf(lo) + 1] || lo;
    const f = hi[0] === lo[0] ? 0 : (t - lo[0]) / (hi[0] - lo[0]);
    return [1, 2, 3, 4, 5].map((i) => lo[i] + f * (hi[i] - lo[i]));
  };
  const phi = (z) => {
    const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
    const e = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z / 2);
    return z >= 0 ? (1 + e) / 2 : (1 - e) / 2;
  };
  const centileOfZ = (z) => {
    const p = 100 * phi(z);
    if (p < 3) return "<3rd";
    if (p >= 97) return ">97th";
    return `~${ordinal(Math.round(p))}`;
  };
  const percentileOf = (last) => {
    if (!last) return null;
    const lms = last.dol !== 1 ? lmsAt(last.pma) : metric === "weight" ? null : birthLmsAt(last.pma) || fentonLmsAt(last.pma);
    if (lms) return centileOfZ(lmsZ(lms, last.value));
    if (metric !== "weight" || whoOnly && last.dol !== 1) return null;
    const vals = rowAt(last.dol === 1 ? birthDataset : monitorDataset, last.pma);
    return vals ? centileAmong(vals, last.value) : null;
  };
  const currentPercentile = percentileOf(points[points.length - 1]);
  const currentRef = currentPercentile ? refOf(points[points.length - 1]) : null;
  const referenceStart = dataset.length ? D_F.fmtGA(D_F.daysToGA(Math.ceil(dataset[0][0] * 7))) : null;
  const beforeReference = points.length > 0 && dataset.length > 0 && points[points.length - 1].pma < dataset[0][0];
  const birthPastReference = birthOnly && points[points.length - 1].pma > GA_MAX;
  const percentileLabelYs = (() => {
    const minGap = px(12);
    const endRows = curveSets[curveSets.length - 1];
    const ys = PERCENTILES.map((p) => yScale(endRows[endRows.length - 1][p.idx]) + px(4));
    for (let i = 1; i < ys.length; i++) {
      if (ys[i - 1] - ys[i] < minGap) ys[i] = ys[i - 1] - minGap;
    }
    const minY = pad.t + px(10);
    const topY = ys[ys.length - 1];
    if (topY < minY) {
      const shift = minY - topY;
      for (let i = 0; i < ys.length; i++) ys[i] += shift;
    }
    return ys;
  })();
  const vb = view || { x: 0, y: 0, w: W, h: H };
  const markPx = (v) => px(v) * (vb.w / W);
  const marks = drawn.map((p) => ({ ...p, x: xScale(p.pma), y: yScale(p.value) }));
  const dotMarks = (() => {
    if (printMetric) return marks;
    const shown = [];
    marks.forEach((m) => {
      const prev = shown[shown.length - 1];
      if (!prev || Math.hypot(m.x - prev.x, m.y - prev.y) >= markPx(7)) shown.push(m);
    });
    return shown;
  })();
  const pickKey = `${patient.sessionId}|${metric}`;
  const newestMark = marks[marks.length - 1] || null;
  const activeMark = picked && picked.key === pickKey && marks.find((m) => m.dol === picked.dol) || newestMark;
  const markLabel = (() => {
    const m = activeMark;
    if (!m || m.x < vb.x || m.x > vb.x + vb.w || m.y < vb.y || m.y > vb.y + vb.h) return null;
    const centile = percentileOf(m);
    const ref = centile ? refOf(m) : null;
    const text = `DOL ${m.dol} · ${m.value} ${metric === "weight" ? "g" : "cm"}${centile ? ` · ${centile}${ref ? ` ${ref}` : ""}` : ""}`;
    const w = markPx(text.length * 6.1 + 12), h = markPx(20), gap = markPx(9), edge = markPx(3);
    const left = Math.max(pad.l, vb.x) + edge, right = Math.min(W - pad.r, vb.x + vb.w) - edge - w;
    const top = Math.max(pad.t, vb.y) + edge, bottom = Math.min(H - pad.b, vb.y + vb.h) - edge - h;
    const near = markPx(3);
    const covered = (b) => marks.filter((q) => q.x > b.x - near && q.x < b.x + w + near && q.y > b.y - near && q.y < b.y + h + near).length;
    const best = [
      // Under the infant's line first: that side is usually clear of the curves.
      ...[1, 3, 5, 7, 9, 11, 13].map((k) => [m.x + gap, m.y + gap * k]),
      [m.x - gap - w, m.y - gap - h],
      [m.x + gap, m.y - gap - h],
      [m.x - gap - w, m.y + gap]
    ].map(([x, y]) => ({
      // Panned until the plot is narrower than the label, the view's edge wins.
      x: Math.min(vb.x + vb.w - edge - w, Math.max(left, Math.min(right, x))),
      y: Math.min(vb.y + vb.h - edge - h, Math.max(top, Math.min(bottom, y)))
    })).reduce((a, b) => covered(b) < covered(a) ? b : a);
    return { ...best, w, h, text };
  })();
  const pickAt = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dist = (m) => Math.hypot(
      (m.x - vb.x) / vb.w * rect.width - (e.clientX - rect.left),
      (m.y - vb.y) / vb.h * rect.height - (e.clientY - rect.top)
    );
    const hit = marks.reduce((a, m) => !a || dist(m) < dist(a) ? m : a, null);
    setPicked(hit && dist(hit) <= 24 ? { key: pickKey, dol: hit.dol } : null);
  };
  return /* @__PURE__ */ React.createElement("div", { className: printMetric ? "growth-print-chart" : "card", "data-metric": metric }, /* @__PURE__ */ React.createElement("div", { className: "card-h fenton-card-h" }, /* @__PURE__ */ React.createElement(Icon, { name: "chart", size: 14, color: "var(--brand)" }), whoOnly ? "WHO 2006 growth chart" : "Fenton 2025 growth chart", " · ", /* @__PURE__ */ React.createElement("span", { className: "mono" }, sex === "boys" ? "Male" : "Female"), mixed && /* @__PURE__ */ React.createElement("span", { className: "fenton-who-head" }, " · WHO 2006 หลัง ", FENTON_END, " wk"), printMetric && /* @__PURE__ */ React.createElement("span", null, " · ", yLabel), /* @__PURE__ */ React.createElement("span", { className: "h-meta fenton-ctrl", style: { display: "flex", gap: 8, alignItems: "center" } }, /* @__PURE__ */ React.createElement(Segmented, { value: metric, onChange: setMetric, options: [
    { value: "weight", label: "Weight" },
    { value: "length", label: "Length" },
    { value: "hc", label: "HC" }
  ] }), onPrint && /* @__PURE__ */ React.createElement("button", { type: "button", className: "btn sm fenton-print-btn", onClick: onPrint }, "พิมพ์กราฟ"))), /* @__PURE__ */ React.createElement("div", { className: "card-b" }, hiddenPastMax > 0 && /* @__PURE__ */ React.createElement("div", { style: {
    padding: "10px 12px",
    background: "var(--warn-bg)",
    border: "1px solid var(--warn-line)",
    borderRadius: 8,
    marginBottom: 10,
    fontSize: 12.5,
    color: "var(--warn)",
    display: "flex",
    alignItems: "center",
    gap: 8
  } }, /* @__PURE__ */ React.createElement(Icon, { name: "info", size: 13, color: "var(--warn)" }), /* @__PURE__ */ React.createElement("span", null, whoOnly ? `มีค่าที่วัดหลังอายุ ${whoOnlyWeeks} สัปดาห์ ` : `มีค่าที่วัดหลัง PMA ${Number.isInteger(xMax) ? xMax : D_F.fmtGA(D_F.daysToGA(Math.round(xMax * 7)))} สัปดาห์ `, /* @__PURE__ */ React.createElement("strong", null, hiddenPastMax), " ค่า ไม่ได้แสดงบนกราฟ —", whoOnly || xMax > FENTON_END ? ` กราฟนี้มีเส้น WHO ถึงอายุ ${D_F.displayNum(xMax - whoAgeZero, 0)} สัปดาห์${bornAtTerm ? "" : " (corrected age)"} เท่านั้น` : ` Fenton 2025 มีข้อมูลอ้างอิงถึง ${FENTON_END} สัปดาห์เท่านั้น`)), /* @__PURE__ */ React.createElement("div", { className: "fenton-grid", style: { display: "grid", gridTemplateColumns: "1fr 200px", gap: 18 } }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "fenton-zoom", style: { display: "flex", justifyContent: "flex-end", gap: 4, marginBottom: 6 } }, /* @__PURE__ */ React.createElement("button", { className: "btn sm", onClick: () => {
    const v = view || { x: 0, y: 0, w: W, h: H };
    const cx = v.x + v.w / 2, cy = v.y + v.h / 2;
    const nw = v.w * 0.75, nh = v.h * 0.75;
    setView({ x: cx - nw / 2, y: cy - nh / 2, w: nw, h: nh });
  }, title: "Zoom in" }, "＋"), /* @__PURE__ */ React.createElement("button", { className: "btn sm", onClick: () => {
    const v = view || { x: 0, y: 0, w: W, h: H };
    const cx = v.x + v.w / 2, cy = v.y + v.h / 2;
    const nw = Math.min(W, v.w / 0.75), nh = Math.min(H, v.h / 0.75);
    setView({ x: cx - nw / 2, y: cy - nh / 2, w: nw, h: nh });
  }, title: "Zoom out" }, "−"), /* @__PURE__ */ React.createElement("button", { className: "btn sm", onClick: () => setView(null), title: "Fit view" }, "⤢ Fit")), /* @__PURE__ */ React.createElement(
    "svg",
    {
      ref: svgWrapRef,
      viewBox: view ? `${view.x} ${view.y} ${view.w} ${view.h}` : `0 0 ${W} ${H}`,
      style: { width: "100%", height: "auto", maxWidth: 760, cursor: dragRef.current ? "grabbing" : "grab", userSelect: "none", touchAction: "none", border: "1px solid var(--line)", borderRadius: 6 },
      onWheel: (e) => {
        e.preventDefault();
        const rect = e.currentTarget.getBoundingClientRect();
        const fx = (e.clientX - rect.left) / rect.width;
        const fy = (e.clientY - rect.top) / rect.height;
        const v = view || { x: 0, y: 0, w: W, h: H };
        const factor = e.deltaY < 0 ? 0.85 : 1.18;
        const nw = Math.min(W * 1.5, Math.max(60, v.w * factor));
        const nh = Math.min(H * 1.5, Math.max(40, v.h * factor));
        const pointX = v.x + v.w * fx;
        const pointY = v.y + v.h * fy;
        setView({ x: pointX - nw * fx, y: pointY - nh * fy, w: nw, h: nh });
      },
      onPointerDown: (e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        const v = view || { x: 0, y: 0, w: W, h: H };
        const rect = e.currentTarget.getBoundingClientRect();
        dragRef.current = { sx: e.clientX, sy: e.clientY, v, scaleX: v.w / rect.width, scaleY: v.h / rect.height };
      },
      onPointerMove: (e) => {
        if (!dragRef.current) return;
        const d = dragRef.current;
        if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return;
        d.moved = true;
        const dx = (e.clientX - d.sx) * d.scaleX;
        const dy = (e.clientY - d.sy) * d.scaleY;
        setView({ x: d.v.x - dx, y: d.v.y - dy, w: d.v.w, h: d.v.h });
      },
      onPointerUp: (e) => {
        const tapped = dragRef.current && !dragRef.current.moved;
        dragRef.current = null;
        e.currentTarget.releasePointerCapture(e.pointerId);
        if (tapped) pickAt(e);
      },
      onPointerCancel: () => {
        dragRef.current = null;
      }
    },
    /* @__PURE__ */ React.createElement("rect", { x: pad.l, y: pad.t, width: W - pad.l - pad.r, height: H - pad.t - pad.b, fill: "var(--surface)" }),
    yTicks.map((t) => /* @__PURE__ */ React.createElement("line", { key: `y${t}`, x1: pad.l, x2: W - pad.r, y1: yScale(t), y2: yScale(t), stroke: "oklch(94% 0.008 198)" })),
    xTicks.flatMap((t) => t + 2 < xMax ? [t, t + 2] : [t]).map((t) => /* @__PURE__ */ React.createElement("line", { key: `x${t}`, y1: pad.t, y2: H - pad.b, x1: xScale(t), x2: xScale(t), stroke: "oklch(94% 0.008 198)" })),
    curveSets.map((rows, k) => /* @__PURE__ */ React.createElement("path", { key: `band${k}`, d: bandPath(rows), fill: "oklch(55.7% 0.047 170 / .08)" })),
    curveSets.flatMap((rows, k) => PERCENTILES.map((p) => /* @__PURE__ */ React.createElement("path", { key: `${p.label}-${k}`, className: k || whoOnly ? "fenton-curve-who" : "fenton-curve", d: curvePath(rows, p.idx), stroke: p.color, strokeWidth: markPx(p.w), fill: "none", strokeDasharray: p.dash && `${markPx(4)} ${markPx(3)}` }))),
    mixed && /* @__PURE__ */ React.createElement("g", { className: "fenton-who-join" }, /* @__PURE__ */ React.createElement("line", { x1: xScale(FENTON_END), x2: xScale(FENTON_END), y1: pad.t, y2: H - pad.b, stroke: "var(--ink-3)", strokeWidth: markPx(1), strokeDasharray: `${markPx(2)} ${markPx(3)}` }), /* @__PURE__ */ React.createElement("text", { x: xScale(FENTON_END) - px(5), y: pad.t + px(12), fontSize: px(9.5), textAnchor: "end", fill: "var(--ink-3)", fontFamily: "IBM Plex Mono, monospace" }, "Fenton"), /* @__PURE__ */ React.createElement("text", { x: xScale(FENTON_END) + px(5), y: pad.t + px(12), fontSize: px(9.5), textAnchor: "start", fill: "var(--ink-3)", fontFamily: "IBM Plex Mono, monospace" }, "WHO")),
    /* @__PURE__ */ React.createElement("line", { x1: pad.l, x2: W - pad.r, y1: H - pad.b, y2: H - pad.b, stroke: "var(--ink-3)" }),
    /* @__PURE__ */ React.createElement("line", { x1: pad.l, x2: pad.l, y1: pad.t, y2: H - pad.b, stroke: "var(--ink-3)" }),
    xTicks.map((t) => /* @__PURE__ */ React.createElement("text", { key: `xl${t}`, x: xScale(t), y: H - pad.b + px(16), fontSize: px(11), textAnchor: "middle", fill: "var(--ink-3)", fontFamily: "IBM Plex Mono, monospace" }, xTickLabel(t))),
    /* @__PURE__ */ React.createElement("text", { x: (W - pad.r + pad.l) / 2, y: H - px(8), fontSize: px(11), textAnchor: "middle", fill: "var(--ink-3)" }, whoOnly ? "Age since birth (weeks)" : "Post-menstrual age (weeks)"),
    yTicks.map((t) => /* @__PURE__ */ React.createElement("text", { key: `yl${t}`, x: pad.l - px(8), y: yScale(t) + px(3), fontSize: px(11), textAnchor: "end", fill: "var(--ink-3)", fontFamily: "IBM Plex Mono, monospace" }, metric === "weight" ? t.toLocaleString() : t)),
    /* @__PURE__ */ React.createElement("text", { x: px(14), y: (H - pad.b + pad.t) / 2, fontSize: px(11), textAnchor: "middle", fill: "var(--ink-3)", transform: `rotate(-90 ${px(14)} ${(H - pad.b + pad.t) / 2})` }, yLabel),
    PERCENTILES.map((p, i) => /* @__PURE__ */ React.createElement("text", { key: `pl${p.label}`, x: W - pad.r + px(6), y: percentileLabelYs[i], fontSize: px(9.5), fill: p.color, fontFamily: "IBM Plex Mono, monospace" }, p.label)),
    marks.length > 1 && /* @__PURE__ */ React.createElement(
      "path",
      {
        className: "fenton-infant-line",
        d: marks.map((m, i) => `${i === 0 ? "M" : "L"} ${m.x} ${m.y}`).join(" "),
        stroke: "oklch(50% 0.18 25)",
        strokeWidth: markPx(2),
        strokeLinejoin: "round",
        strokeLinecap: "round",
        fill: "none"
      }
    ),
    dotMarks.map((m, i) => /* @__PURE__ */ React.createElement("circle", { key: i, className: "fenton-dot", cx: m.x, cy: m.y, r: markPx(printMetric ? 2 : 2.4), fill: "oklch(50% 0.18 25)" })),
    [newestMark, activeMark !== newestMark && activeMark].filter(Boolean).map((m) => /* @__PURE__ */ React.createElement("circle", { key: `big${m.dol}`, className: "fenton-dot-big", cx: m.x, cy: m.y, r: markPx(4.5), fill: "oklch(50% 0.18 25)", stroke: "#fff", strokeWidth: markPx(1.5) })),
    markLabel && /* @__PURE__ */ React.createElement("g", { className: "fenton-mark-label" }, markLabel.y > activeMark.y + markPx(10) && /* @__PURE__ */ React.createElement(
      "line",
      {
        x1: activeMark.x,
        x2: Math.max(markLabel.x + markPx(6), Math.min(markLabel.x + markLabel.w - markPx(6), activeMark.x)),
        y1: activeMark.y + markPx(5.5),
        y2: markLabel.y,
        stroke: "oklch(24% 0.022 205)",
        strokeWidth: markPx(1)
      }
    ), /* @__PURE__ */ React.createElement("rect", { x: markLabel.x, y: markLabel.y, width: markLabel.w, height: markLabel.h, fill: "oklch(24% 0.022 205 / .93)", rx: markPx(4) }), /* @__PURE__ */ React.createElement("text", { x: markLabel.x + markPx(6), y: markLabel.y + markPx(13.5), fontSize: markPx(10), fill: "#fff", fontFamily: "IBM Plex Mono, monospace" }, markLabel.text))
  ), whoOnly && /* @__PURE__ */ React.createElement("div", { className: "fenton-who-note", style: { fontSize: 11.5, color: "var(--ink-3)", lineHeight: 1.5, marginTop: 6 } }, "ทารกเกิดครบกำหนด (GA ตั้งแต่ ", TERM_BORN_FROM, " สัปดาห์) ใช้ WHO Child Growth Standards 2006 แยกเพศ ตามอายุหลังเกิด ตั้งแต่แรกเกิด", " ", "· จุด DOL 1 เป็นขนาดแรกเกิด อ่านตาม Fenton"), mixed && /* @__PURE__ */ React.createElement("div", { className: "fenton-who-note", style: { fontSize: 11.5, color: "var(--ink-3)", lineHeight: 1.5, marginTop: 6 } }, "หลัง PMA ", FENTON_END, " สัปดาห์ใช้ WHO Child Growth Standards 2006 แยกเพศ ตาม corrected age (PMA − ", WHO_TERM, " สัปดาห์)", " ", "· เส้น WHO อยู่สูงกว่าเส้น Fenton เล็กน้อยที่ ", FENTON_END, " สัปดาห์ (50th ของ Fenton อ่านได้ราว 44th ของ WHO) percentile ก่อนและหลังเส้นแบ่งจึงต่างกันได้เล็กน้อย")), /* @__PURE__ */ React.createElement("div", { style: { display: "flex", flexDirection: "column", gap: 14 } }, /* @__PURE__ */ React.createElement("div", { className: "fenton-trajectory", style: { textAlign: "right" } }, /* @__PURE__ */ React.createElement("div", { className: "sub-h" }, "Current trajectory"), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 28, fontFamily: "IBM Plex Mono, monospace", fontWeight: 500, letterSpacing: "-0.02em" } }, currentPercentile || "—"), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11, color: "var(--ink-3)" } }, beforeReference ? `เส้นอ้างอิงเริ่มที่ PMA ${referenceStart}` : birthPastReference ? `ไม่มีเส้นอ้างอิงขนาดแรกเกิดหลัง PMA ${GA_MAX} สัปดาห์` : currentRef ? `percentile band · ${currentRef}` : "percentile band")), /* @__PURE__ */ React.createElement("div", { style: { textAlign: "right" } }, /* @__PURE__ */ React.createElement("div", { className: "sub-h" }, "Latest measurement"), latestPoint ? /* @__PURE__ */ React.createElement("div", { style: { fontSize: 13 } }, /* @__PURE__ */ React.createElement("div", { className: "num", style: { fontSize: 18, fontWeight: 500 } }, metric === "weight" ? latestPoint.value.toLocaleString() : latestPoint.value, /* @__PURE__ */ React.createElement("span", { style: { color: "var(--ink-3)", fontSize: 11, marginLeft: 4 } }, metric === "weight" ? "g" : "cm")), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11.5, color: "var(--ink-3)", marginTop: 2 } }, "PMA ", /* @__PURE__ */ React.createElement("span", { className: "num" }, D_F.fmtGA(D_F.daysToGA(Math.round(latestPoint.pma * 7)))), " wk · DOL ", latestPoint.dol, latestPoint.src === "order" ? " · จากใบสั่ง" : "")) : /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12, color: "var(--ink-3)" } }, "No measurements yet")), /* @__PURE__ */ React.createElement("div", { style: { textAlign: "right" } }, /* @__PURE__ */ React.createElement("div", { className: "sub-h" }, "Growth velocity"), /* @__PURE__ */ React.createElement(GrowthVelocity, { points: allPoints, metric, patient, entries })), onUpdate && /* @__PURE__ */ React.createElement(MeasurementLogger, { key: patient.sessionId, patient, currentDol, onUpdate }), /* @__PURE__ */ React.createElement("div", { className: "legend", style: { flexDirection: "column", gap: 6 } }, /* @__PURE__ */ React.createElement("div", { className: "s" }, /* @__PURE__ */ React.createElement("span", { className: "b", style: { background: "oklch(38.5% 0.047 170)" } }), "50th percentile"), /* @__PURE__ */ React.createElement("div", { className: "s" }, /* @__PURE__ */ React.createElement("span", { className: "b", style: { background: "oklch(52% 0.055 155)" } }), "10th & 90th"), /* @__PURE__ */ React.createElement("div", { className: "s" }, /* @__PURE__ */ React.createElement("span", { className: "b", style: { background: "oklch(62% 0.06 145)", borderTop: "2px dashed oklch(62% 0.06 145)" } }), "3rd & 97th"), /* @__PURE__ */ React.createElement("div", { className: "s" }, /* @__PURE__ */ React.createElement("span", { className: "b", style: { background: "oklch(50% 0.18 25)" } }), "Patient"))))));
}
function GrowthVelocity({ points, metric = "weight", patient, entries }) {
  if (metric === "weight") {
    const gv = D_F.growthVelocity(patient, entries);
    if (gv.status === "insufficientData")
      return /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12, color: "var(--ink-3)" } }, "Need ≥ 2 measurements");
    if (gv.status === "physiologicalLoss" || gv.status === "notRegained" || gv.status === "belowBirthWeight") {
      const late = gv.status === "notRegained";
      const fell = gv.status === "belowBirthWeight";
      const pct = (gv.to.w - gv.bw) / gv.bw * 100;
      return /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 15, fontWeight: 600, lineHeight: 1.3, color: fell ? "var(--crit)" : late ? "var(--warn-ink)" : "var(--ink-2)" } }, gv.atBirthWeight ? "Weight at birth weight" : "Weight below birth weight"), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11.5, color: "var(--ink-3)", marginTop: 2 } }, "BW ", /* @__PURE__ */ React.createElement("span", { className: "num" }, Number(gv.bw).toLocaleString()), " g", !gv.atBirthWeight && /* @__PURE__ */ React.createElement(React.Fragment, null, " · ", /* @__PURE__ */ React.createElement("span", { className: "num" }, D_F.displayNum(pct, 1), "%")), late && ` · ${gv.atBirthWeight ? "not above BW" : "not regained"} by DOL ${D_F.REGAIN_EXPECTED_BY_DOL}`));
    }
    if (gv.vel == null)
      return /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11.5, color: "var(--ink-3)", lineHeight: 1.45, maxWidth: 230 } }, gv.reason || "ยังประเมินอัตราการเจริญเติบโตไม่ได้");
    const color = gv.status === "ok" ? "var(--ok)" : gv.status === "low" ? "var(--warn-ink)" : "var(--crit)";
    return /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "num", style: { fontSize: 22, fontWeight: 500, color } }, D_F.displayNum(gv.vel, 1), /* @__PURE__ */ React.createElement("span", { style: { fontSize: 11, color: "var(--ink-3)", marginLeft: 4 } }, "g/kg/d")), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11.5, color: "var(--ink-3)", marginTop: 2, lineHeight: 1.45 } }, /* @__PURE__ */ React.createElement("span", { className: "num" }, D_F.displayNum(gv.gPerDay, 0)), " g/day · ", gv.days, " วัน (DOL ", gv.from.dol, "→", gv.to.dol, ")", /* @__PURE__ */ React.createElement("br", null), "Target ", gv.target));
  }
  if (points.length < 2) {
    return /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12, color: "var(--ink-3)" } }, "Need ≥ 2 measurements");
  }
  const LEN_HC_MIN_DAYS = 7;
  const recent = points.slice(-Math.min(points.length, 5));
  const last = recent[recent.length - 1];
  const spanDays = (p) => (last.pma - p.pma) * 7;
  const farEnough = (p) => spanDays(p) >= LEN_HC_MIN_DAYS - 1e-6;
  const first = farEnough(recent[0]) ? recent[0] : points.slice(0, -1).filter(farEnough).pop();
  if (!first) {
    return /* @__PURE__ */ React.createElement("div", { style: { fontSize: 12, color: "var(--ink-3)", lineHeight: 1.45, maxWidth: 230 } }, `ต้องวัดห่างกันอย่างน้อย ${LEN_HC_MIN_DAYS} วัน ถึงจะคำนวณได้`);
  }
  const days = spanDays(first);
  const dCm = last.value - first.value;
  const wks = days / 7;
  const cmPerWk = dCm / wks;
  const tooFast = metric === "length" && cmPerWk > 1.3;
  const status = cmPerWk >= 0.5 && cmPerWk <= 1 ? "ok" : cmPerWk >= 0.3 && cmPerWk < 0.5 ? "warn" : cmPerWk > 1 && cmPerWk <= 1.3 || tooFast ? "warn" : "crit";
  return /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("div", { className: "num", style: { fontSize: 22, fontWeight: 500, color: status === "ok" ? "var(--ok)" : status === "warn" ? "var(--warn-ink)" : "var(--crit)" } }, D_F.displayNum(cmPerWk, 2), /* @__PURE__ */ React.createElement("span", { style: { fontSize: 11, color: "var(--ink-3)", marginLeft: 4 } }, "cm/wk")), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11.5, color: "var(--ink-3)", marginTop: 2 } }, "Target 0.5–1 cm/wk · ", D_F.displayNum(days, 0), " วัน"), tooFast && /* @__PURE__ */ React.createElement("div", { className: "velocity-remeasure", style: { fontSize: 11.5, color: "var(--warn-ink)", marginTop: 2 } }, "เพิ่มเร็วกว่าปกติ ลองวัดซ้ำ"));
}
function MeasurementLogger({ patient, currentDol, onUpdate }) {
  const weights = patient.weights || [];
  const lastDol = weights.reduce((m, x) => Math.max(m, Number(x?.dol) || 0), 0) || 1;
  const maxDol = currentDol || lastDol;
  const [dol, setDol] = React.useState(maxDol);
  const [w, setW] = React.useState("");
  const [l, setL] = React.useState("");
  const [hc, setHc] = React.useState("");
  const [editingDol, setEditingDol] = React.useState(null);
  const prevMaxDolRef = React.useRef(maxDol);
  React.useEffect(() => {
    const prev = prevMaxDolRef.current;
    prevMaxDolRef.current = maxDol;
    if (prev === maxDol || editingDol != null) return;
    setDol((d) => d === prev || d === "" ? maxDol : Math.min(d, maxDol));
  }, [maxDol]);
  const loadRow = (x) => {
    setDol(x.dol);
    setW(x.w != null ? String(x.w) : "");
    setL(x.l != null ? String(x.l) : "");
    setHc(x.hc != null ? String(x.hc) : "");
    setEditingDol(x.dol);
  };
  const cancelEdit = () => {
    setDol(maxDol);
    setW("");
    setL("");
    setHc("");
    setEditingDol(null);
  };
  const save = () => {
    let n = parseInt(dol, 10);
    if (!n || n < 1) return;
    if (editingDol == null && n > maxDol) n = maxDol;
    let wt = parseFloat(w) || null;
    let len = parseFloat(l) || null;
    let head = parseFloat(hc) || null;
    if (wt != null && wt < 0) wt = null;
    if (len != null && len < 0) len = null;
    if (head != null && head < 0) head = null;
    if (!wt && !len && !head) return;
    const existing = weights.find((x) => x.dol === n);
    const merged = existing ? weights.map((x) => x.dol === n ? { ...x, ...wt != null ? { w: wt } : {}, ...len != null ? { l: len } : {}, ...head != null ? { hc: head } : {} } : x) : [...weights, { dol: n, w: wt, l: len ?? null, hc: head ?? null }].sort((a, b) => a.dol - b.dol);
    if (onUpdate(merged) === false) return;
    setW("");
    setL("");
    setHc("");
    setEditingDol(null);
  };
  return /* @__PURE__ */ React.createElement("div", { style: { background: "var(--bg-2)", border: "1px solid var(--line)", borderRadius: 10, padding: 12 } }, editingDol != null && /* @__PURE__ */ React.createElement("div", { style: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    fontSize: 11,
    color: "var(--brand-2)",
    background: "var(--brand-bg)",
    border: "1px solid var(--brand-line)",
    borderRadius: 8,
    padding: "6px 10px",
    marginBottom: 8
  } }, /* @__PURE__ */ React.createElement("span", null, "Editing DOL ", /* @__PURE__ */ React.createElement("strong", null, editingDol)), /* @__PURE__ */ React.createElement("button", { className: "btn sm", style: { marginLeft: "auto", padding: "2px 8px" }, onClick: cancelEdit }, "Cancel")), /* @__PURE__ */ React.createElement("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 } }, /* @__PURE__ */ React.createElement("div", { className: "field", style: { gridColumn: "1 / -1" } }, /* @__PURE__ */ React.createElement("label", { style: { fontSize: 10.5 } }, "DOL ", /* @__PURE__ */ React.createElement("span", { className: "unit" }, "(max ", maxDol, ")")), /* @__PURE__ */ React.createElement(
    "input",
    {
      type: "number",
      min: 1,
      max: maxDol,
      className: "inp num",
      value: dol,
      disabled: editingDol != null,
      onChange: (e) => {
        const v = parseInt(e.target.value, 10);
        if (isNaN(v)) setDol("");
        else setDol(Math.min(maxDol, Math.max(1, v)));
      },
      style: { height: 30, opacity: editingDol != null ? 0.6 : 1 }
    }
  )), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", { style: { fontSize: 10.5 } }, "Wt ", /* @__PURE__ */ React.createElement("span", { className: "unit" }, "(g)")), /* @__PURE__ */ React.createElement("input", { type: "number", min: "0", className: "inp num", value: w, onChange: (e) => setW(e.target.value), style: { height: 30 }, placeholder: "—" })), /* @__PURE__ */ React.createElement("div", { className: "field" }, /* @__PURE__ */ React.createElement("label", { style: { fontSize: 10.5 } }, "Length ", /* @__PURE__ */ React.createElement("span", { className: "unit" }, "(cm)")), /* @__PURE__ */ React.createElement("input", { type: "number", step: "0.1", min: "0", className: "inp num", value: l, onChange: (e) => setL(e.target.value), style: { height: 30 }, placeholder: "—" })), /* @__PURE__ */ React.createElement("div", { className: "field", style: { gridColumn: "1 / -1" } }, /* @__PURE__ */ React.createElement("label", { style: { fontSize: 10.5 } }, "HC ", /* @__PURE__ */ React.createElement("span", { className: "unit" }, "(cm)")), /* @__PURE__ */ React.createElement("input", { type: "number", step: "0.1", min: "0", className: "inp num", value: hc, onChange: (e) => setHc(e.target.value), style: { height: 30 }, placeholder: "—" }))), /* @__PURE__ */ React.createElement("button", { className: "btn primary sm", style: { width: "100%", marginTop: 8, justifyContent: "center" }, onClick: save }, /* @__PURE__ */ React.createElement(Icon, { name: "save", size: 12, color: "#fff" }), " ", editingDol != null ? "Update measurement" : "Save measurement"), weights.length > 0 && /* @__PURE__ */ React.createElement("div", { style: { marginTop: 10, borderTop: "1px solid var(--line-2)", paddingTop: 8 } }, /* @__PURE__ */ React.createElement("div", { style: { fontSize: 10, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 4 } }, "History ", /* @__PURE__ */ React.createElement("span", { style: { textTransform: "none", letterSpacing: 0 } }, "· tap a row to correct it")), /* @__PURE__ */ React.createElement("div", { style: { maxHeight: 140, overflowY: "auto" } }, weights.slice().reverse().map((x, i) => /* @__PURE__ */ React.createElement(
    "div",
    {
      key: i,
      onClick: () => loadRow(x),
      title: `Tap to edit DOL ${x.dol}`,
      style: {
        display: "grid",
        gridTemplateColumns: "36px 1fr 1fr 1fr",
        gap: 4,
        fontSize: 11,
        fontFamily: "IBM Plex Mono, monospace",
        padding: "3px 4px",
        margin: "0 -4px",
        borderBottom: "1px dashed var(--line-2)",
        cursor: "pointer",
        borderRadius: 4,
        background: editingDol === x.dol ? "var(--brand-bg)" : "transparent"
      }
    },
    /* @__PURE__ */ React.createElement("span", { style: { color: "var(--ink-3)" } }, x.dol),
    /* @__PURE__ */ React.createElement("span", null, x.w ? x.w + "g" : "—"),
    /* @__PURE__ */ React.createElement("span", null, x.l ? x.l + "cm" : "—"),
    /* @__PURE__ */ React.createElement("span", null, x.hc ? x.hc + "cm" : "—")
  )))));
}
function GrowthPrintSheet({ patient, entries, currentDol }) {
  if (!patient) return null;
  const sexOk = !!(patient.sex && D_F.FENTON_WEIGHT[patient.sex]);
  const cell = { padding: "1px 4px 1px 0", verticalAlign: "top" };
  const idBlock = () => /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { style: { textAlign: "center", borderBottom: "2px solid #000", paddingBottom: 4, marginBottom: 6 } }, /* @__PURE__ */ React.createElement("div", { style: { fontWeight: 700, fontSize: 13 } }, "GROWTH CHART"), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 11 } }, "Weight, length and head circumference")), /* @__PURE__ */ React.createElement("table", { className: "growth-print-id", style: { width: "100%", borderCollapse: "collapse", marginBottom: 6, fontSize: 10.5 } }, /* @__PURE__ */ React.createElement("tbody", null, /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: { ...cell, width: "45%" } }, "ชื่อ: ", /* @__PURE__ */ React.createElement("strong", null, D_F.patientName(patient) || "—"), patient.twinSuffix && /* @__PURE__ */ React.createElement("strong", null, " (Twin ", patient.twinSuffix, ")")), /* @__PURE__ */ React.createElement("td", { style: { ...cell, width: "30%" } }, "NeoFeed ID: ", /* @__PURE__ */ React.createElement("strong", null, patient.sessionId || "—")), /* @__PURE__ */ React.createElement("td", { style: cell }, "วันที่พิมพ์: ", /* @__PURE__ */ React.createElement("strong", null, D_F.todayLocal()))), /* @__PURE__ */ React.createElement("tr", null, /* @__PURE__ */ React.createElement("td", { style: cell }, /* @__PURE__ */ React.createElement("div", { className: "growth-print-sticker-box", style: {
    width: "62mm",
    height: "21mm",
    border: "1px dashed #555",
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    color: "#888",
    fontSize: 10,
    lineHeight: 1.3
  } }, /* @__PURE__ */ React.createElement("div", null, "เขียนหรือติดสติกเกอร์"), /* @__PURE__ */ React.createElement("div", { style: { fontSize: 9 } }, "HN · AN"))), /* @__PURE__ */ React.createElement("td", { style: cell, colSpan: 2 }, "อายุ: DOL ", /* @__PURE__ */ React.createElement("strong", null, currentDol || "—"), "   ตึก: ", /* @__PURE__ */ React.createElement("strong", null, window.NEOFEED_DATA.bedLabelOf(patient.currentBed) || "—"), /* @__PURE__ */ React.createElement("br", null), "GA แรกเกิด: ", /* @__PURE__ */ React.createElement("strong", null, D_F.fmtGA(patient.ga)), "   เพศ: ", /* @__PURE__ */ React.createElement("strong", null, patient.sex === "boys" ? "Male" : patient.sex === "girls" ? "Female" : "—"), "   น้ำหนักแรกเกิด: ", /* @__PURE__ */ React.createElement("strong", null, !String(patient.bw == null ? "" : patient.bw).trim() || Number(patient.bw) === 0 ? "—" : Number.isFinite(Number(patient.bw)) ? `${D_F.displayNum(patient.bw, 0)} g` : String(patient.bw)))))));
  const foot = /* @__PURE__ */ React.createElement("div", { style: { fontSize: 9, color: "#555", marginTop: 4 } }, "NeoFeed · Fenton TR et al. 2025 (PMID 40534585) · เส้น length และ HC คำนวณจาก fentongrowth.ca · ทารกเกิดก่อนกำหนด หลัง PMA ", FENTON_GROWTH_END_WK, " สัปดาห์ และทารกเกิดครบกำหนด: WHO Child Growth Standards 2006");
  return /* @__PURE__ */ React.createElement(
    "div",
    {
      className: "growth-print",
      "data-session-id": patient.sessionId || "",
      style: { fontFamily: "'IBM Plex Sans','Sarabun',serif", fontSize: 10.5, color: "#000" }
    },
    sexOk ? ["weight", "length", "hc"].map((m) => /* @__PURE__ */ React.createElement("div", { key: m, className: "growth-print-page", "data-metric": m }, idBlock(), /* @__PURE__ */ React.createElement(FentonChart, { patient, entries, currentDol, printMetric: m }), foot)) : /* @__PURE__ */ React.createElement("div", { className: "growth-print-page" }, idBlock(), /* @__PURE__ */ React.createElement("div", null, "เพศในทะเบียนไม่ถูกต้อง จึงพิมพ์กราฟ Fenton ไม่ได้ แก้ที่ Edit session"))
  );
}
window.FentonChart = FentonChart;
window.GrowthPrintSheet = GrowthPrintSheet;
