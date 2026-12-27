// ============================================================
// Fenton 2025 Growth Chart — third-generation preterm growth
// Fenton TR, Elmrayed S, Alshaikh BN. PMID: 40534585
// Born before 37+0: Fenton to 50 weeks PMA, then WHO Child Growth Standards
// 2006 at corrected age. Born at term: WHO from birth, at age since birth.
// ============================================================
const D_F = window.NEOFEED_DATA;
// Where Fenton's growth-monitoring rows end and WHO begins for an infant born
// preterm (FentonChart's FENTON_END; the printed page's foot names it too).
const FENTON_GROWTH_END_WK = 50;

function Segmented({ value, onChange, options }) {
  return (
    <div className="seg">
      {options.map(o =>
        <button key={o.value} className={value === o.value ? "on" : ""} onClick={() => onChange(o.value)}>{o.label}</button>
      )}
    </div>
  );
}

function FentonChart({ patient, entries, currentDol, onUpdate, printMetric, onPrint }) {
  // The reference tables are keyed "boys"/"girls" and nothing else. Any other
  // value — "M" typed into the sheet, a blank cell — made FENTON_WEIGHT[sex]
  // undefined, `.filter` threw, and with no error boundary the WHOLE app went
  // blank (review UP-S4). app.jsx normalises the common spellings at sync;
  // what is still unknown gets a message here instead of a guessed curve set.
  const sex = patient?.sex;
  const sexValid = !!(sex && D_F.FENTON_WEIGHT[sex] && D_F.FENTON_LENGTH_GROWTH_LMS[sex] && D_F.FENTON_HC_GROWTH_LMS[sex]);
  const [metricState, setMetric] = React.useState("weight"); // weight | length | hc
  // printMetric (GrowthPrintSheet below): one chart fixed on that measure,
  // drawn at its design scale (on paper it fills the page's width, close to
  // the 760 it was designed at), with no tab, zoom or entry controls.
  const metric = printMetric || metricState;
  const [view, setView] = React.useState(null); // {x,y,w,h} viewBox override
  const dragRef = React.useRef(null);
  // The measurement whose label is open: { key, dol }. Null = the newest one.
  const [picked, setPicked] = React.useState(null);

  // The SVG is drawn in a fixed 760-wide coordinate space, then scaled to fit
  // its container via `width: 100%`. On a phone the container is often under
  // half that wide, so a "font-size 11" label shrinks to ~5 on-screen px —
  // unreadable. Track the actual rendered width so text (and anything sized
  // to sit next to it) can be inflated in coordinate-space to counteract the
  // shrink and land back at its intended on-screen size.
  const svgWrapRef = React.useRef(null);
  const [renderedWidth, setRenderedWidth] = React.useState(760);
  React.useEffect(() => {
    const el = svgWrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(entries => {
      const w = entries[0]?.contentRect?.width;
      if (w) setRenderedWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  // sexValid: the <svg> only exists once there is a chart to draw, so a record
  // corrected from an unknown sex must attach the observer then.
  }, [sexValid]);
  // On a phone the chart is taller than it is wide: at the desktop shape the
  // five curves had about 125 px of height between them (Pp, 2026-12-24).
  const tall = !printMetric && renderedWidth < 520;
  // A zoom belongs to the shape it was made in (a phone turned on its side).
  React.useEffect(() => { setView(null); }, [tall]);

  if (!sexValid) {
    return (
      <div className="card">
        <div className="card-h fenton-card-h">
          <Icon name="chart" size={14} color="var(--brand)" />
          Fenton 2025 growth chart
        </div>
        <div className="card-b">
          <div role="alert" className="fenton-sex-invalid" style={{ padding: "12px 14px", background: "var(--warn-bg)",
            border: "1px solid var(--warn-line)", borderRadius: 8, marginBottom: 12,
            fontSize: 13, color: "var(--warn-ink)", lineHeight: 1.5 }}>
            <strong>เพศในทะเบียนไม่ถูกต้อง — แก้ที่ Edit session</strong>
            <div style={{ fontSize: 12, marginTop: 2 }}>
              กราฟ Fenton แยกตามเพศ จึงแสดงไม่ได้จนกว่าจะระบุ Male หรือ Female
              {sex ? ` (ค่าที่บันทึกไว้: "${String(sex)}")` : ""} · ยังบันทึกน้ำหนัก/ความยาว/HC ได้ตามปกติ
            </div>
          </div>
          {/* Measurements do not depend on sex — a weights round is not
              blocked by a registry typo. */}
          {onUpdate && <div style={{ maxWidth: 320 }}>
            <MeasurementLogger key={patient.sessionId} patient={patient} currentDol={currentDol} onUpdate={onUpdate} />
          </div>}
        </div>
      </div>
    );
  }

  // Two ends. GA_MAX, 42 weeks, is where Fenton's Birth size evaluation ends
  // and where the axis ends until the infant has a measurement past it.
  // FENTON_END, 50 weeks, is where Fenton's growth-monitoring curves end (Pp,
  // 2026-12-27: "เรื่อง fenton to who ลองทำถึง 50 wk"; the rows past 42 were
  // solved from Fenton's own calculator that day). Past it the chart reads the
  // WHO Child Growth Standards (2006) by sex, as far as the WHO rows go (26
  // weeks of age). Pp, 2026-12-26: "หลัง 42 wk PMA อยากให้ใช้กราฟ who ต่อ …
  // แยกหญิงชาย". Until then the chart stopped at 42 and said how many
  // measurements it was not showing (2026-08-10 (4)).
  //
  // The age a measurement is read at on WHO: born before 37+0, corrected age
  // (PMA − WHO_TERM weeks); born at 37+0 or later, age since birth, which is
  // what the standard is defined on. Read at PMA − 40, a boy born at 37+0
  // weighing 3500 g at 36 days read about the 28th centile; at his age he is
  // under the 3rd (Vera, 2026-12-26).
  //
  // An infant born at term is on WHO from birth (Pp, 2026-12-27: "ถ้าเด็กครบ
  // กำหนด ใช้ตาม who เลยได้"): once there is a measurement after DOL 1 the
  // chart is WHO alone, on an axis of age since birth. Read on Fenton by PMA
  // and on WHO after, Fenton's 50th weight at 42+0 read WHO's 12th for a boy
  // born at 37+0 and the 82nd for one born at 41+0. The DOL-1 point is still a
  // size at birth, read on Fenton's Birth size evaluation (Pp, 2026-10-17 and
  // 2026-11-16), and while it is the only measurement the chart is Fenton's,
  // as before.
  //
  // The two references nearly meet at 50 weeks, and not quite. Fenton's curve
  // at PMA 50.0 is WHO's at 9.5 weeks of age, to the gram (boys' 50th: 5733 g
  // both), so Fenton joins WHO with its age 0 at PMA 40.5. This chart reads
  // WHO at corrected age, PMA − 40, where the 50th is 5835 g: WHO's curves
  // sit half a week of growth above Fenton's at the line (weight 75–118 g,
  // length 0.3–0.4 cm, head 0.1–0.2 cm), and Fenton's 50th reads WHO's 43rd to
  // 45th. So the curves are still drawn as two pieces with a line between
  // them, and every reading past the line says "WHO". At 42 weeks, where the
  // line was on 2026-12-26, the step was 196 to 309 g. Whether WHO should be
  // read at PMA − 40.5 past the line, as Fenton's chart does, is Pp's to say
  // (BACKLOG).
  const GA_MAX = 42;
  const FENTON_END = FENTON_GROWTH_END_WK;
  const WHO_TERM = 40;
  const TERM_BORN_FROM = 37;

  // The Fenton 2025 rows are COMPLETED weeks: the row for 25 holds infants of
  // 25+0 to 25+6, whose mean age is 25.5. The official chart is drawn by
  // "adding 0.5 weeks to the completed weeks age" (Fenton 2025, § 2.5
  // Synthesis, PMC12391854), and so is this one, because the infant is
  // plotted at exact PMA (pma0 + (DOL − 1)/7, below). Drawing row GA at x = GA
  // put every curve half a week early: 33–144 g too heavy at 23–36 wk, so an
  // infant on the official 10th read about the 5th (provenance audit,
  // 2026-10-17). Nothing is extrapolated: the curves start at 22.5, where the
  // first row sits, and end at GA_MAX, between the last row inside it and the
  // next. A measurement on DOL 1 is read the same way, at exact GA, as
  // Fenton's own Birth size evaluation does (fentongrowth.ca 2.1.3.0: 18 DOL-1
  // points within 4.2 centile points; a completed-week reading was up to 21
  // off. Pp, 2026-10-17).
  const REF_AGE_OFFSET = 0.5;
  // Weight's size-at-birth rows are FENTON_WEIGHT, below. Length and head
  // circumference have theirs as L, M, S (FENTON_LENGTH_BIRTH_LMS,
  // FENTON_HC_BIRTH_LMS, from 35.0 weeks; birthLms below).
  const table = metric === "weight" ? D_F.FENTON_WEIGHT[sex] : [];
  const sizeAtBirthRows = (() => {
    const rows = table.map(r => [r[0] + REF_AGE_OFFSET, ...r.slice(1)]);
    const inside = rows.filter(r => r[0] <= GA_MAX);
    const last = inside[inside.length - 1];
    const next = rows.find(r => r[0] > GA_MAX);
    if (!last || !next || last[0] === GA_MAX) return inside;
    const f = (GA_MAX - last[0]) / (next[0] - last[0]);
    return [...inside, [GA_MAX, ...last.slice(1).map((v, i) => v + f * (next[i + 1] - v))]];
  })();

  // Weight from 36.5 weeks: Fenton's growth-monitoring curve, not the
  // size-at-birth rows. Fenton's chart leaves those rows at about 37 weeks and
  // bends towards WHO at 50, and read against them the app was up to 10 centile
  // points off Fenton's own calculator (2026-10-17). FENTON_WEIGHT_GROWTH_LMS
  // (data.js) is that calculator's curve as L, M, S at each half week. The
  // curves are drawn from it, and a weight there is read as an LMS z-score.
  // A DOL-1 weight is a size at birth and stays on birthDataset, as Fenton's
  // Birth size evaluation does. Before 36.5 the two are the same rows.
  //
  // Length and head circumference: the whole curve is L, M, S, at each whole
  // week (FENTON_LENGTH_GROWTH_LMS from 24.0, FENTON_HC_GROWTH_LMS from 23.0,
  // both to 50.0), solved from the same calculator on 2026-11-16 and, past
  // 42, on 2026-12-27. They replace
  // five-centile rows every 4 weeks that were never checked against a source:
  // their 50th was right at their rows up to 38.5 weeks, and past that length
  // was drawn too high and head too low.
  const growthLms = (
    metric === "weight" ? D_F.FENTON_WEIGHT_GROWTH_LMS?.[sex]
  : metric === "length" ? D_F.FENTON_LENGTH_GROWTH_LMS?.[sex]
  : D_F.FENTON_HC_GROWTH_LMS?.[sex]
  ) || null;
  const lmsStart = growthLms ? growthLms[0][0] : Infinity;
  // L, M, S of `rows` ([x, L, M, S]) at x = t, straight line between rows.
  // At or past the last row it is the last row, never a line run on from the
  // first two (Vera, 2026-12-26).
  const lmsBetween = (rows, t) => {
    if (t >= rows[rows.length - 1][0]) return rows[rows.length - 1].slice(1);
    const i = Math.max(0, rows.findIndex(r => r[0] >= t) - 1);
    const lo = rows[i], hi = rows[Math.min(i + 1, rows.length - 1)];
    const f = hi[0] === lo[0] ? 0 : (t - lo[0]) / (hi[0] - lo[0]);
    return [1, 2, 3].map(j => lo[j] + f * (hi[j] - lo[j]));
  };
  const fentonLmsAt = (t) =>
    !growthLms || t < lmsStart || t > growthLms[growthLms.length - 1][0] ? null : lmsBetween(growthLms, t);
  // True decimal-week PMA at birth (for x-axis plotting); ga is WW.D shorthand
  const pma0 = D_F.gaToDecimalWeeks(patient?.ga || 28);
  // WHO from FENTON_END on. Rows are [age in days, L, M, S]; whoAgeZero is the PMA
  // that is age 0 on them: 40 weeks for an infant born preterm, birth for one
  // born at term.
  const bornAtTerm = pma0 >= TERM_BORN_FROM;
  const whoAgeZero = bornAtTerm ? pma0 : WHO_TERM;
  const whoLms = (
    metric === "weight" ? D_F.WHO_WEIGHT_LMS?.[sex]
  : metric === "length" ? D_F.WHO_LENGTH_LMS?.[sex]
  : D_F.WHO_HC_LMS?.[sex]
  ) || null;
  const WHO_LAST_DAY = whoLms ? whoLms[whoLms.length - 1][0] : 0;
  const WHO_MAX = whoLms ? whoAgeZero + WHO_LAST_DAY / 7 : FENTON_END;
  // Age on WHO in whole days. Every PMA on this chart is a whole number of
  // days, and the sum in weeks does not always come back to one: born at 38+5,
  // (38+5/7 + 182/7 − (38+5/7)) × 7 is 182.00000000000006, which is past the
  // last row.
  const whoDay = (t) => Math.round((t - whoAgeZero) * 7);
  const whoLmsAt = (t) => {
    if (!whoLms || (!bornAtTerm && t < FENTON_END)) return null;
    const day = whoDay(t);
    return day < 0 || day > WHO_LAST_DAY ? null : lmsBetween(whoLms, day);
  };
  // A measurement at exactly FENTON_END is still Fenton's. Born at term, a
  // measurement after DOL 1 is never Fenton's.
  const lmsAt = (t) => bornAtTerm && whoLms ? whoLmsAt(t) : fentonLmsAt(t) || whoLmsAt(t);
  const lmsZ = ([L, M, S], v) => Math.abs(L) < 1e-6 ? Math.log(v / M) / S : (Math.pow(v / M, L) - 1) / (L * S);
  const lmsValue = ([L, M, S], z) => Math.abs(L) < 1e-6 ? M * Math.exp(S * z) : M * Math.pow(1 + L * S * z, 1 / L);
  const CENTILE_Z = [-1.88079, -1.28155, 0, 1.28155, 1.88079];   // 3rd, 10th, 50th, 90th, 97th
  const monitorDataset = growthLms
    ? [...sizeAtBirthRows.filter(r => r[0] < lmsStart),
       ...growthLms.filter(r => r[0] <= FENTON_END).map(([t, ...lms]) => [t, ...CENTILE_Z.map(z => lmsValue(lms, z))])]
    : sizeAtBirthRows;
  // What a DOL-1 point is read against: size at birth. For weight that is
  // sizeAtBirthRows. For length and head circumference it is Fenton's Birth
  // size evaluation as L, M, S (data.js, 2026-11-16), from 35.0 weeks; before
  // that the calculator's birth-size curve is the monitoring one (M within
  // 0.002 cm at 33–35 weeks), so the monitoring rows serve. From 36 weeks the
  // two part: a boy born at 41+0 with the monitoring 50th head (35.9 cm) is
  // the 69th at birth. The evaluation ends at 41 4/7: from 41+5 to GA_MAX a
  // DOL-1 point is read on that last row, held (Pp, 2026-11-16: "ใช้แถว 41+4 ต่อ").
  const birthLms = (
    metric === "length" ? D_F.FENTON_LENGTH_BIRTH_LMS?.[sex]
  : metric === "hc" ? D_F.FENTON_HC_BIRTH_LMS?.[sex]
  : null
  ) || null;
  const birthLmsStart = birthLms ? birthLms[0][0] : Infinity;
  const birthLmsAt = (t) => {
    if (!birthLms || t < birthLmsStart || t > GA_MAX) return null;
    const last = birthLms[birthLms.length - 1];
    if (t >= last[0]) return last.slice(1);
    const i = Math.max(0, birthLms.findIndex(r => r[0] >= t) - 1);
    const lo = birthLms[i], hi = birthLms[i + 1];
    const f = (t - lo[0]) / (hi[0] - lo[0]);
    return [1, 2, 3].map(j => lo[j] + f * (hi[j] - lo[j]));
  };
  const birthDataset = metric === "weight" ? sizeAtBirthRows
    : !birthLms ? monitorDataset
    : (() => {
        const rows = birthLms.map(([t, ...lms]) => [t, ...CENTILE_Z.map(z => lmsValue(lms, z))]);
        const last = rows[rows.length - 1];
        return [...monitorDataset.filter(r => r[0] < birthLmsStart), ...rows,
                ...(last[0] < GA_MAX ? [[GA_MAX, ...last.slice(1)]] : [])];
      })();

  // Patient plot
  // Weight uses patient.weights[].w
  // Length/HC: data lives in patient.lengths[]/patient.hcs[] (separate arrays),
  //   OR inline as w.l/w.hc on weights entries (saved by MeasurementLogger) — merge both.
  const allPoints = (() => {
    if (metric === "weight") {
      // D_F.weightSeries, not patient.weights[] alone: an order's dosing
      // weight is a weight someone put on a scale, and a ward that records it
      // only there used to get a single-point growth chart (2026-09-23). A
      // deliberate measurement still wins on any day that has both.
      return D_F.weightSeries(patient, entries).map(w => ({
        pma: pma0 + (w.dol - 1) / 7, value: w.w, dol: w.dol, src: w.src,
      }));
    }
    const standalone = (metric === "length" ? (patient?.lengths || []) : (patient?.hcs || []))
      .map(e => ({ dol: e.dol, value: e.v }));
    const inline = (patient?.weights || [])
      .filter(w => (metric === "length" ? w.l : w.hc) != null)
      .map(w => ({ dol: w.dol, value: metric === "length" ? w.l : w.hc }));
    const byDol = new Map(standalone.map(e => [e.dol, e.value]));
    inline.forEach(e => byDol.set(e.dol, e.value)); // inline (fresher) wins
    return [...byDol.entries()]
      .map(([dol, value]) => ({ pma: pma0 + (dol - 1) / 7, value, dol }))
      .sort((a, b) => a.dol - b.dol);
  })().filter(p => p.value != null);

  // The axis ends at GA_MAX until the infant has a measurement past it. Then it
  // runs on in steps of 4 weeks (46, 50, 54 …) to the first tick at or after
  // the newest measurement, and no further than the WHO rows (WHO_MAX: PMA 66
  // for an infant born preterm). An infant not yet past 42 weeks sees the
  // chart as it was; from 42 to 50 the axis runs on and the curves are still
  // Fenton's alone.
  const newestPma = Math.max(0, ...allPoints.map(p => p.pma));
  // Born at term with a measurement after DOL 1: WHO alone, from birth. The
  // axis is age since birth, in steps of 4 weeks to the first tick at or after
  // the newest measurement, and no further than the WHO rows (26 weeks).
  const whoOnly = !!whoLms && bornAtTerm && allPoints.some(p => p.dol > 1);
  const whoOnlyWeeks = whoOnly ? Math.min(WHO_LAST_DAY / 7, Math.max(4, 4 * Math.ceil(Math.round((newestPma - pma0) * 7) / 28))) : 0;
  const xMin = whoOnly ? pma0 : 22;
  const xMax = whoOnly ? pma0 + whoOnlyWeeks
    : newestPma > GA_MAX
    ? Math.min(WHO_MAX, GA_MAX + 4 * Math.ceil((newestPma - GA_MAX) / 4))
    : GA_MAX;

  // A measurement past the end of the axis cannot be plotted. Dropping it
  // silently would leave a chart that looks complete while hiding the most
  // recent point — and the long-stay infants this affects are exactly the ones
  // being watched most closely. Count them so the UI can say so out loud.
  // In whole days, for the same reason as whoDay.
  const pastMax = (p) => Math.round((p.pma - xMax) * 7) > 0;
  const points = allPoints.filter(p => p.pma >= xMin && !pastMax(p));
  const hiddenPastMax = allPoints.filter(pastMax).length;
  // The newest measurement there IS, plotted or not. Only the chart is clamped
  // to the reference; the readouts beside it are not (see GrowthVelocity).
  const latestPoint = allPoints.length ? allPoints[allPoints.length - 1] : null;

  // While the newest point is DOL 1 (a size at birth, the only weight yet),
  // draw the size-at-birth rows it is read against, so the dot and the number
  // agree. From DOL 2 the chart is the growth-monitoring one (Vera, 2026-10-19:
  // a boy born 41+4 at 4400 g read ~92nd under a drawn 90th of about 4577 g).
  const birthOnly = !whoOnly && points.length > 0 && points[points.length - 1].dol === 1;
  const whoOnlyDataset = whoOnly
    ? whoLms.filter(r => r[0] <= whoOnlyWeeks * 7).map(([day, ...lms]) => [pma0 + day / 7, ...CENTILE_Z.map(z => lmsValue(lms, z))])
    : [];
  // Fenton's monitoring rows run to FENTON_END; the axis may end before them.
  const dataset = whoOnly ? whoOnlyDataset : birthOnly ? birthDataset : monitorDataset.filter(r => r[0] <= xMax);
  // The WHO piece, from FENTON_END to the end of the axis: one row at each
  // WHO row and one at each end. Not
  // while the newest point is DOL 1: that is a size at birth, read on Fenton's
  // birth-size rows, which end at 42 weeks.
  const whoRows = (() => {
    if (!whoLms || whoOnly || xMax <= FENTON_END || birthOnly) return [];
    const from = FENTON_END;
    const ts = [from, ...whoLms.map(r => whoAgeZero + r[0] / 7).filter(t => t > from && t < xMax), xMax];
    return ts.map(t => [t, ...CENTILE_Z.map(z => lmsValue(whoLmsAt(t), z))]);
  })();
  const mixed = whoRows.length > 0;
  // Which reference a plotted measurement is read against, once there are two.
  const refOf = (p) => !p || !(mixed || whoOnly) ? null
    : p.dol === 1 ? "Fenton"
    : whoOnly || (!fentonLmsAt(p.pma) && whoLmsAt(p.pma)) ? "WHO" : "Fenton";

  const yLabel =
    metric === "weight" ? "Weight (g)"
  : metric === "length" ? "Length (cm)"
  : "Head Circumference (cm)";

  // What can be drawn: a cell typed as "37 cm" or left as "" has no height on
  // the chart, and one of them broke the line and every dot after it. The
  // readouts still read `points`.
  const drawn = points.filter(p => String(p.value).trim() !== "" && Number.isFinite(Number(p.value)));

  // domain
  const yVals = [...dataset.flatMap(r => r.slice(1)), ...whoRows.flatMap(r => r.slice(1)), ...drawn.map(p => Number(p.value))];
  // Weight: 500 g lines on the tall phone chart, until the WHO piece takes the
  // axis past 6 kg and they would crowd.
  const yStep = metric !== "weight" ? 5 : tall && Math.max(...yVals) <= 6000 ? 500 : 1000;
  // Length and head circumference start at the 5 cm line under the lowest
  // curve or measurement. From 0 cm, half the plot was empty and the five
  // curves were squeezed together (Pp, 2026-12-24). Weight starts at 0.
  const yMin = metric === "weight" ? 0 : Math.max(0, Math.floor((Math.min(...yVals) - 0.5) / yStep) * yStep);
  const yMax = yMin + (Math.max(...yVals) - yMin) * 1.05;

  // chart geometry
  const W = 760, H = tall ? 840 : 460;
  // scale <1 once the rendered SVG is narrower than its 760 design width;
  // px() inflates a coordinate-space size so it still renders at its intended
  // on-screen size (capped at 1 so desktop, which never shrinks, is untouched).
  const chartScale = printMetric ? 1 : Math.min(1, Math.max(renderedWidth / W, 0.35));
  const px = (v) => v / chartScale;
  // r has extra room (vs. the plot's own tick marks) to fit the percentile
  // labels ("97th" etc.) sitting just past the right edge — see
  // percentileLabelYs below. Too tight here clips those labels on phones.
  const pad = { l: px(64), r: px(42), t: px(24), b: px(44) };

  const xScale = x => pad.l + ((x - xMin) / (xMax - xMin)) * (W - pad.l - pad.r);
  const yScale = y => H - pad.b - ((y - yMin) / (yMax - yMin)) * (H - pad.t - pad.b);

  // build curves
  const PERCENTILES = [
    { idx: 1, label: "3rd",  color: "oklch(62% 0.06 145)", w: 1.2, dash: "4 3" },
    { idx: 2, label: "10th", color: "oklch(52% 0.055 155)",   w: 1.4, dash: "" },
    { idx: 3, label: "50th", color: "oklch(38.5% 0.047 170)", w: 2.0, dash: "" },
    { idx: 4, label: "90th", color: "oklch(52% 0.055 155)",   w: 1.4, dash: "" },
    { idx: 5, label: "97th", color: "oklch(62% 0.06 145)", w: 1.2, dash: "4 3" },
  ];

  // Proper Catmull-Rom → cubic Bezier (tension 0.5) for smooth monotonic curves
  const curvePath = (rows, idx) => {
    const pts = rows.map(r => [xScale(r[0]), yScale(r[idx])]);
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

  // band fill (between 10th and 90th)
  const bandPath = (rows) => {
    // smooth top edge (90th) + smooth bottom edge (10th) joined
    const top = curvePath(rows, 4);
    // reverse path for 10th — build with reversed points
    const pts = rows.slice().reverse().map(r => [xScale(r[0]), yScale(r[2])]);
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

  // The two pieces of the reference: Fenton to FENTON_END, then WHO. Each is its
  // own path, so no curve is drawn across the step between them.
  const curveSets = mixed ? [dataset, whoRows] : [dataset];

  // X tick weeks, every 4 from 22 — the last tick is xMax (42, or a step of 4
  // past it), so the axis reads as deliberately ending there rather than
  // truncated mid-interval.
  const xTicks = [];
  for (let t = xMin; t <= xMax + 1e-9; t += 4) xTicks.push(t);
  // WHO's rows end at 26 weeks of age, between two steps: the axis still ends on a tick.
  if (xMax - xTicks[xTicks.length - 1] > 1e-9) xTicks.push(xMax);
  // Born at term the ticks count weeks of age, 0 at birth.
  const xTickLabel = (t) => whoOnly ? Math.round(t - pma0) : t;

  // Y ticks - auto by data
  const yTicks = [];
  for (let v = yMin; v <= yMax; v += yStep) yTicks.push(v);

  // 3rd, 11th, 12th, 13th, 21st, 22nd, 51st: the readout used to append "th"
  // to every centile ("~51th", "~3th"; fentongrowth.ca check, 2026-10-17).
  const ordinal = (n) => {
    const ones = n % 10, tens = n % 100;
    const suffix = tens >= 11 && tens <= 13 ? "th"
      : ones === 1 ? "st" : ones === 2 ? "nd" : ones === 3 ? "rd" : "th";
    return `${n}${suffix}`;
  };

  // The percentile of `value` among one row's five centile values [p3 … p97].
  // Between two curves it is read on the z scale: weight at one age is close
  // to normal, so a weight halfway from the 10th to the 50th is z = −0.64, the
  // 26th. Until 2026-12-24 the centile itself went in a straight line and that
  // weight read "~30th": right at the five curves, up to 5 points off Fenton's
  // own calculator near the 25th and the 75th
  // (test/verify-fenton-weight-centile-z-1224.cjs).
  const centileAmong = (vals, value) => {
    if (value < vals[0]) return "<3rd";
    if (value >= vals[4]) return ">97th";
    for (let i = 0; i < 4; i++) {
      if (value >= vals[i] && value < vals[i+1]) {
        const ff = (value - vals[i]) / (vals[i+1] - vals[i]);
        const p = 100 * phi(CENTILE_Z[i] + ff * (CENTILE_Z[i+1] - CENTILE_Z[i]));
        // The curves are the 3rd and the 97th, so inside them the reading stays 3 to 97.
        return `~${ordinal(Math.min(97, Math.max(3, Math.round(p))))}`;
      }
    }
    return null;
  };

  // The five centile values of `rows` at x = t, linear between rows; null
  // outside them.
  const rowAt = (rows, t) => {
    const lo = rows.find((r, i) => rows[i+1] ? r[0] <= t && rows[i+1][0] >= t : r[0] === t);
    if (!lo) return null;
    const hi = rows[rows.indexOf(lo) + 1] || lo;
    const f = hi[0] === lo[0] ? 0 : (t - lo[0]) / (hi[0] - lo[0]);
    return [1,2,3,4,5].map(i => lo[i] + f * (hi[i] - lo[i]));
  };

  // Φ, the standard normal CDF (Abramowitz & Stegun 7.1.26, error < 1.5e-7).
  const phi = (z) => {
    const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
    const e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z / 2);
    return z >= 0 ? (1 + e) / 2 : (1 - e) / 2;
  };
  // The same words as centileAmong: below the 3rd, above the 97th, else ~Nth.
  const centileOfZ = (z) => {
    const p = 100 * phi(z);
    if (p < 3) return "<3rd";
    if (p >= 97) return ">97th";
    return `~${ordinal(Math.round(p))}`;
  };

  // The percentile of one plotted measurement: the newest one for the readout,
  // the tapped one for its label.
  const percentileOf = (last) => {
    if (!last) return null;
    // A DOL-1 point is a size at birth, read on Fenton's birth-size rows: never WHO.
    const lms = last.dol !== 1 ? lmsAt(last.pma)
      : metric === "weight" ? null
      : (birthLmsAt(last.pma) || fentonLmsAt(last.pma));
    if (lms) return centileOfZ(lmsZ(lms, last.value));
    // Length and head circumference have no rows to read between: outside the
    // curve there is no percentile (the "starts at" line below says where).
    if (metric !== "weight" || (whoOnly && last.dol !== 1)) return null;
    const vals = rowAt(last.dol === 1 ? birthDataset : monitorDataset, last.pma);
    return vals ? centileAmong(vals, last.value) : null;
  };
  const currentPercentile = percentileOf(points[points.length - 1]);
  const currentRef = currentPercentile ? refOf(points[points.length - 1]) : null;
  // The curves start after the axis does (weight at 22.5 weeks, head at 23.0,
  // length at 24.0), so a measurement in between has no reference to be read
  // against. Say where it begins, rather
  // than a bare "—" or a value extrapolated past the first row.
  const referenceStart = dataset.length ? D_F.fmtGA(D_F.daysToGA(Math.ceil(dataset[0][0] * 7))) : null;
  const beforeReference = points.length > 0 && dataset.length > 0 && points[points.length - 1].pma < dataset[0][0];
  // Born past 42 weeks with only the birth measurement: the size-at-birth rows
  // end at GA_MAX, and WHO is not read for a DOL-1 point.
  const birthPastReference = birthOnly && points[points.length - 1].pma > GA_MAX;

  // Right-edge percentile labels can sit closer together than the (now larger,
  // see px() above) label text is tall where curves converge — e.g. 10th/3rd
  // at late PMA. PERCENTILES is already ordered bottom (3rd) to top (97th), so
  // walk it once nudging each label up just enough to clear the one below it.
  const percentileLabelYs = (() => {
    const minGap = px(12);
    const endRows = curveSets[curveSets.length - 1];
    const ys = PERCENTILES.map(p => yScale(endRows[endRows.length - 1][p.idx]) + px(4));
    for (let i = 1; i < ys.length; i++) {
      if (ys[i - 1] - ys[i] < minGap) ys[i] = ys[i - 1] - minGap;
    }
    // If the whole stack got nudged above the plot's top edge (curves all
    // converge near term), shift it back down as a group so "97th" never
    // climbs into the axis title above the chart.
    const minY = pad.t + px(10);
    const topY = ys[ys.length - 1];
    if (topY < minY) {
      const shift = minY - topY;
      for (let i = 0; i < ys.length; i++) ys[i] += shift;
    }
    return ys;
  })();

  // The curves' strokes and the infant's own line, dots and label are sized in
  // screen pixels at every zoom: markPx() is px() times the zoom. Sized with
  // the chart, dots a day apart overlapped just as much zoomed in as out, and
  // each dot's white ring hid the dot before it (Pp, 2026-12-24).
  const vb = view || { x: 0, y: 0, w: W, h: H };
  const markPx = (v) => px(v) * (vb.w / W);
  const marks = drawn.map(p => ({ ...p, x: xScale(p.pma), y: yScale(p.value) }));

  // The line runs through every measurement. A dot is drawn only where it
  // stands clear of the dot before it, so a stretch with no dots is a stretch
  // with no measurements; zooming in brings the rest out. Paper cannot be
  // zoomed or tapped, so the printed chart has them all.
  const dotMarks = (() => {
    if (printMetric) return marks;
    const shown = [];
    marks.forEach(m => {
      const prev = shown[shown.length - 1];
      if (!prev || Math.hypot(m.x - prev.x, m.y - prev.y) >= markPx(7)) shown.push(m);
    });
    return shown;
  })();

  // The labelled point: the one tapped, else the newest.
  const pickKey = `${patient.sessionId}|${metric}`;
  const newestMark = marks[marks.length - 1] || null;
  const activeMark = (picked && picked.key === pickKey && marks.find(m => m.dol === picked.dol)) || newestMark;

  // Its label stays inside the visible plot, clear of the centile names at the
  // right edge, on whichever side covers fewest of the infant's own points.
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
    const covered = (b) => marks.filter(q =>
      q.x > b.x - near && q.x < b.x + w + near && q.y > b.y - near && q.y < b.y + h + near).length;
    const best = [
      // Under the infant's line first: that side is usually clear of the curves.
      ...[1, 3, 5, 7, 9, 11, 13].map(k => [m.x + gap, m.y + gap * k]), [m.x - gap - w, m.y - gap - h],
      [m.x + gap, m.y - gap - h], [m.x - gap - w, m.y + gap],
    ].map(([x, y]) => ({
      // Panned until the plot is narrower than the label, the view's edge wins.
      x: Math.min(vb.x + vb.w - edge - w, Math.max(left, Math.min(right, x))),
      y: Math.min(vb.y + vb.h - edge - h, Math.max(top, Math.min(bottom, y))),
    }))
      .reduce((a, b) => (covered(b) < covered(a) ? b : a));
    return { ...best, w, h, text };
  })();

  // A tap (not a drag) opens the nearest measurement within a fingertip;
  // anywhere else goes back to the newest.
  const pickAt = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dist = (m) => Math.hypot(
      (m.x - vb.x) / vb.w * rect.width - (e.clientX - rect.left),
      (m.y - vb.y) / vb.h * rect.height - (e.clientY - rect.top));
    const hit = marks.reduce((a, m) => (!a || dist(m) < dist(a) ? m : a), null);
    setPicked(hit && dist(hit) <= 24 ? { key: pickKey, dol: hit.dol } : null);
  };

  return (
    <div className={printMetric ? "growth-print-chart" : "card"} data-metric={metric}>
      <div className="card-h fenton-card-h">
        <Icon name="chart" size={14} color="var(--brand)" />
        {whoOnly ? "WHO 2006 growth chart" : "Fenton 2025 growth chart"} · <span className="mono">{sex === "boys" ? "Male" : "Female"}</span>
        {mixed && <span className="fenton-who-head"> · WHO 2006 หลัง {FENTON_END} wk</span>}
        {printMetric && <span> · {yLabel}</span>}
        <span className="h-meta fenton-ctrl" style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Segmented value={metric} onChange={setMetric} options={[
            { value: "weight", label: "Weight" },
            { value: "length", label: "Length" },
            { value: "hc",     label: "HC" },
          ]} />
          {/* Prints weight, length and HC together (GrowthPrintSheet). */}
          {onPrint && <button type="button" className="btn sm fenton-print-btn" onClick={onPrint}>พิมพ์กราฟ</button>}
        </span>
      </div>
      <div className="card-b">
        {hiddenPastMax > 0 && (
          <div style={{ padding: "10px 12px", background: "var(--warn-bg)",
            border: "1px solid var(--warn-line)", borderRadius: 8, marginBottom: 10,
            fontSize: 12.5, color: "var(--warn)", display: "flex", alignItems: "center", gap: 8 }}>
            <Icon name="info" size={13} color="var(--warn)" />
            <span>
              {whoOnly ? `มีค่าที่วัดหลังอายุ ${whoOnlyWeeks} สัปดาห์ ` : `มีค่าที่วัดหลัง PMA ${Number.isInteger(xMax) ? xMax : D_F.fmtGA(D_F.daysToGA(Math.round(xMax * 7)))} สัปดาห์ `}
              <strong>{hiddenPastMax}</strong> ค่า ไม่ได้แสดงบนกราฟ —
              {whoOnly || xMax > FENTON_END
                ? ` กราฟนี้มีเส้น WHO ถึงอายุ ${D_F.displayNum(xMax - whoAgeZero, 0)} สัปดาห์${bornAtTerm ? "" : " (corrected age)"} เท่านั้น`
                : ` Fenton 2025 มีข้อมูลอ้างอิงถึง ${FENTON_END} สัปดาห์เท่านั้น`}
            </span>
          </div>
        )}
        <div className="fenton-grid" style={{ display: "grid", gridTemplateColumns: "1fr 200px", gap: 18 }}>
          <div>
            <div className="fenton-zoom" style={{ display: "flex", justifyContent: "flex-end", gap: 4, marginBottom: 6 }}>
              <button className="btn sm" onClick={() => {
                const v = view || { x: 0, y: 0, w: W, h: H };
                const cx = v.x + v.w / 2, cy = v.y + v.h / 2;
                const nw = v.w * 0.75, nh = v.h * 0.75;
                setView({ x: cx - nw / 2, y: cy - nh / 2, w: nw, h: nh });
              }} title="Zoom in">＋</button>
              <button className="btn sm" onClick={() => {
                const v = view || { x: 0, y: 0, w: W, h: H };
                const cx = v.x + v.w / 2, cy = v.y + v.h / 2;
                const nw = Math.min(W, v.w / 0.75), nh = Math.min(H, v.h / 0.75);
                setView({ x: cx - nw / 2, y: cy - nh / 2, w: nw, h: nh });
              }} title="Zoom out">−</button>
              <button className="btn sm" onClick={() => setView(null)} title="Fit view">⤢ Fit</button>
            </div>
            <svg
              ref={svgWrapRef}
              viewBox={view ? `${view.x} ${view.y} ${view.w} ${view.h}` : `0 0 ${W} ${H}`}
              style={{ width: "100%", height: "auto", maxWidth: 760, cursor: dragRef.current ? "grabbing" : "grab", userSelect: "none", touchAction: "none", border: "1px solid var(--line)", borderRadius: 6 }}
              onWheel={(e) => {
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
              }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                const v = view || { x: 0, y: 0, w: W, h: H };
                const rect = e.currentTarget.getBoundingClientRect();
                dragRef.current = { sx: e.clientX, sy: e.clientY, v, scaleX: v.w / rect.width, scaleY: v.h / rect.height };
              }}
              onPointerMove={(e) => {
                if (!dragRef.current) return;
                const d = dragRef.current;
                // A fingertip wobbles: under 5 px it is still a tap.
                if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 5) return;
                d.moved = true;
                const dx = (e.clientX - d.sx) * d.scaleX;
                const dy = (e.clientY - d.sy) * d.scaleY;
                setView({ x: d.v.x - dx, y: d.v.y - dy, w: d.v.w, h: d.v.h });
              }}
              onPointerUp={(e) => {
                const tapped = dragRef.current && !dragRef.current.moved;
                dragRef.current = null;
                e.currentTarget.releasePointerCapture(e.pointerId);
                if (tapped) pickAt(e);
              }}
              onPointerCancel={() => { dragRef.current = null; }}
            >
              {/* background grid */}
              <rect x={pad.l} y={pad.t} width={W - pad.l - pad.r} height={H - pad.t - pad.b} fill="var(--surface)" />
              {yTicks.map(t => (
                <line key={`y${t}`} x1={pad.l} x2={W - pad.r} y1={yScale(t)} y2={yScale(t)} stroke="oklch(94% 0.008 198)" />
              ))}
              {xTicks.flatMap(t => t + 2 < xMax ? [t, t + 2] : [t]).map(t => (
                <line key={`x${t}`} y1={pad.t} y2={H - pad.b} x1={xScale(t)} x2={xScale(t)} stroke="oklch(94% 0.008 198)" />
              ))}
              {/* 10th-90th band */}
              {curveSets.map((rows, k) => (
                <path key={`band${k}`} d={bandPath(rows)} fill="oklch(55.7% 0.047 170 / .08)" />
              ))}

              {/* percentile curves */}
              {curveSets.flatMap((rows, k) => PERCENTILES.map(p => (
                <path key={`${p.label}-${k}`} className={k || whoOnly ? "fenton-curve-who" : "fenton-curve"} d={curvePath(rows, p.idx)} stroke={p.color} strokeWidth={markPx(p.w)} fill="none" strokeDasharray={p.dash && `${markPx(4)} ${markPx(3)}`} />
              )))}

              {/* Where Fenton ends and WHO begins: the curves step a little here. */}
              {mixed && (
                <g className="fenton-who-join">
                  <line x1={xScale(FENTON_END)} x2={xScale(FENTON_END)} y1={pad.t} y2={H - pad.b} stroke="var(--ink-3)" strokeWidth={markPx(1)} strokeDasharray={`${markPx(2)} ${markPx(3)}`} />
                  <text x={xScale(FENTON_END) - px(5)} y={pad.t + px(12)} fontSize={px(9.5)} textAnchor="end" fill="var(--ink-3)" fontFamily="IBM Plex Mono, monospace">Fenton</text>
                  <text x={xScale(FENTON_END) + px(5)} y={pad.t + px(12)} fontSize={px(9.5)} textAnchor="start" fill="var(--ink-3)" fontFamily="IBM Plex Mono, monospace">WHO</text>
                </g>
              )}

              {/* axes */}
              <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} stroke="var(--ink-3)" />
              <line x1={pad.l} x2={pad.l} y1={pad.t} y2={H - pad.b} stroke="var(--ink-3)" />

              {/* x labels */}
              {xTicks.map(t => (
                <text key={`xl${t}`} x={xScale(t)} y={H - pad.b + px(16)} fontSize={px(11)} textAnchor="middle" fill="var(--ink-3)" fontFamily="IBM Plex Mono, monospace">{xTickLabel(t)}</text>
              ))}
              <text x={(W - pad.r + pad.l) / 2} y={H - px(8)} fontSize={px(11)} textAnchor="middle" fill="var(--ink-3)">{whoOnly ? "Age since birth (weeks)" : "Post-menstrual age (weeks)"}</text>

              {/* y labels */}
              {yTicks.map(t => (
                <text key={`yl${t}`} x={pad.l - px(8)} y={yScale(t) + px(3)} fontSize={px(11)} textAnchor="end" fill="var(--ink-3)" fontFamily="IBM Plex Mono, monospace">
                  {metric === "weight" ? t.toLocaleString() : t}
                </text>
              ))}
              <text x={px(14)} y={(H - pad.b + pad.t) / 2} fontSize={px(11)} textAnchor="middle" fill="var(--ink-3)" transform={`rotate(-90 ${px(14)} ${(H - pad.b + pad.t) / 2})`}>{yLabel}</text>

              {/* percentile labels at right edge */}
              {PERCENTILES.map((p, i) => (
                <text key={`pl${p.label}`} x={W - pad.r + px(6)} y={percentileLabelYs[i]} fontSize={px(9.5)} fill={p.color} fontFamily="IBM Plex Mono, monospace">{p.label}</text>
              ))}

              {/* patient path */}
              {marks.length > 1 && (
                <path
                  className="fenton-infant-line"
                  d={marks.map((m, i) => `${i === 0 ? "M" : "L"} ${m.x} ${m.y}`).join(" ")}
                  stroke="oklch(50% 0.18 25)"
                  strokeWidth={markPx(2)}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  fill="none"
                />
              )}
              {dotMarks.map((m, i) => (
                <circle key={i} className="fenton-dot" cx={m.x} cy={m.y} r={markPx(printMetric ? 2 : 2.4)} fill="oklch(50% 0.18 25)" />
              ))}
              {/* Only the newest and the tapped point are large and ringed. */}
              {[newestMark, activeMark !== newestMark && activeMark].filter(Boolean).map(m => (
                <circle key={`big${m.dol}`} className="fenton-dot-big" cx={m.x} cy={m.y} r={markPx(4.5)} fill="oklch(50% 0.18 25)" stroke="#fff" strokeWidth={markPx(1.5)} />
              ))}
              {markLabel && (
                <g className="fenton-mark-label">
                  {/* Ties the label to its point when it sits further down. */}
                  {markLabel.y > activeMark.y + markPx(10) && (
                    <line x1={activeMark.x} x2={Math.max(markLabel.x + markPx(6), Math.min(markLabel.x + markLabel.w - markPx(6), activeMark.x))}
                      y1={activeMark.y + markPx(5.5)} y2={markLabel.y} stroke="oklch(24% 0.022 205)" strokeWidth={markPx(1)} />
                  )}
                  <rect x={markLabel.x} y={markLabel.y} width={markLabel.w} height={markLabel.h} fill="oklch(24% 0.022 205 / .93)" rx={markPx(4)} />
                  <text x={markLabel.x + markPx(6)} y={markLabel.y + markPx(13.5)} fontSize={markPx(10)} fill="#fff" fontFamily="IBM Plex Mono, monospace">{markLabel.text}</text>
                </g>
              )}
            </svg>
            {/* On screen and on paper: which reference is which, and that a
                centile does not carry across the line between them. */}
            {whoOnly && (
              <div className="fenton-who-note" style={{ fontSize: 11.5, color: "var(--ink-3)", lineHeight: 1.5, marginTop: 6 }}>
                ทารกเกิดครบกำหนด (GA ตั้งแต่ {TERM_BORN_FROM} สัปดาห์) ใช้ WHO Child Growth Standards 2006 แยกเพศ ตามอายุหลังเกิด ตั้งแต่แรกเกิด
                {" "}· จุด DOL 1 เป็นขนาดแรกเกิด อ่านตาม Fenton
              </div>
            )}
            {mixed && (
              <div className="fenton-who-note" style={{ fontSize: 11.5, color: "var(--ink-3)", lineHeight: 1.5, marginTop: 6 }}>
                หลัง PMA {FENTON_END} สัปดาห์ใช้ WHO Child Growth Standards 2006 แยกเพศ ตาม corrected age (PMA − {WHO_TERM} สัปดาห์)
                {" "}· เส้น WHO อยู่สูงกว่าเส้น Fenton เล็กน้อยที่ {FENTON_END} สัปดาห์ (50th ของ Fenton อ่านได้ราว 44th ของ WHO) percentile ก่อนและหลังเส้นแบ่งจึงต่างกันได้เล็กน้อย
              </div>
            )}
          </div>

          {/* side panel */}
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div className="fenton-trajectory" style={{ textAlign: "right" }}>
              <div className="sub-h">Current trajectory</div>
              <div style={{ fontSize: 28, fontFamily: "IBM Plex Mono, monospace", fontWeight: 500, letterSpacing: "-0.02em" }}>
                {currentPercentile || "—"}
              </div>
              <div style={{ fontSize: 11, color: "var(--ink-3)" }}>
                {beforeReference ? `เส้นอ้างอิงเริ่มที่ PMA ${referenceStart}`
                  : birthPastReference ? `ไม่มีเส้นอ้างอิงขนาดแรกเกิดหลัง PMA ${GA_MAX} สัปดาห์`
                  : currentRef ? `percentile band · ${currentRef}` : "percentile band"}
              </div>
            </div>

            <div style={{ textAlign: "right" }}>
              <div className="sub-h">Latest measurement</div>
              {latestPoint ? (
                <div style={{ fontSize: 13 }}>
                  <div className="num" style={{ fontSize: 18, fontWeight: 500 }}>
                    {metric === "weight" ? latestPoint.value.toLocaleString() : latestPoint.value}
                    <span style={{ color: "var(--ink-3)", fontSize: 11, marginLeft: 4 }}>
                      {metric === "weight" ? "g" : "cm"}
                    </span>
                  </div>
                  <div style={{ fontSize: 11.5, color: "var(--ink-3)", marginTop: 2 }}>
                    PMA <span className="num">{D_F.fmtGA(D_F.daysToGA(Math.round(latestPoint.pma * 7)))}</span> wk · DOL {latestPoint.dol}
                    {/* The series joins the orders' weights (weightSeries), so
                        the latest point may be an order's, not a measurement. */}
                    {latestPoint.src === "order" ? " · จากใบสั่ง" : ""}
                  </div>
                </div>
              ) : <div style={{ fontSize: 12, color: "var(--ink-3)" }}>No measurements yet</div>}
            </div>

            <div style={{ textAlign: "right" }}>
              <div className="sub-h">Growth velocity</div>
              {/* allPoints, not the axis-clamped `points`: the chart stops at
                  the end of the references, but a
                  measurement past term is still a measurement. Reading the
                  clamped array froze both this figure and "latest measurement"
                  at whatever was recorded before 42 weeks — on exactly the
                  long-stay infants whose growth is watched hardest
                  (2026-09-23). The chart keeps its clamp and its banner. */}
              <GrowthVelocity points={allPoints} metric={metric} patient={patient} entries={entries} />
            </div>

            {/* key: a new instance per patient (review UP-S2). The logger's
                DOL is state seeded once, so switching patient from the topbar
                picker kept the PREVIOUS infant's DOL — and a weights round
                then filed the next infant's weight under that DOL, overwriting
                a historical measurement instead of adding today's. */}
            {onUpdate && <MeasurementLogger key={patient.sessionId} patient={patient} currentDol={currentDol} onUpdate={onUpdate} />}

            <div className="legend" style={{ flexDirection: "column", gap: 6 }}>
              <div className="s"><span className="b" style={{ background: "oklch(38.5% 0.047 170)" }}></span>50th percentile</div>
              <div className="s"><span className="b" style={{ background: "oklch(52% 0.055 155)" }}></span>10th & 90th</div>
              <div className="s"><span className="b" style={{ background: "oklch(62% 0.06 145)", borderTop: "2px dashed oklch(62% 0.06 145)" }}></span>3rd & 97th</div>
              <div className="s"><span className="b" style={{ background: "oklch(50% 0.18 25)" }}></span>Patient</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function GrowthVelocity({ points, metric = "weight", patient, entries }) {
  // Weight: defer to data.js growthVelocity — it measures from the regain of
  // birth weight and refuses to grade during the physiological-loss window or
  // past the Fenton reference (42 wk PMA). The Alerts page reads the same
  // source, so the two screens can no longer disagree (this readout showed a
  // red "critically low" where Alerts said "not assessed" — 2026-09-24).
  if (metric === "weight") {
    const gv = D_F.growthVelocity(patient, entries);
    if (gv.status === "insufficientData")
      return <div style={{ fontSize: 12, color: "var(--ink-3)" }}>Need ≥ 2 measurements</div>;
    // Not yet above birth weight: say so in words, not as a g/kg/d figure (Pp,
    // 2026-09-24: "ถ้าน้ำหนักยังไม่ gain BW … ให้ขึ้นว่า Weight below birth
    // weight แทน"). Grading starts only once a weight rises above birth weight
    // (data.js growthVelocity, point 3). A weight exactly AT birth weight says
    // "at", because "below" would contradict the two numbers on screen. Amber
    // past DOL 14, matching the Alerts page's caution; neutral before it.
    // "belowBirthWeight": fell back under it after rising above, inside the
    // 5-day span; red, matching the Alerts page (Pp, 2026-12-21).
    if (gv.status === "physiologicalLoss" || gv.status === "notRegained" || gv.status === "belowBirthWeight") {
      const late = gv.status === "notRegained";
      const fell = gv.status === "belowBirthWeight";
      const pct = (gv.to.w - gv.bw) / gv.bw * 100;
      return (
        <div>
          <div style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.3, color: fell ? "var(--crit)" : late ? "var(--warn-ink)" : "var(--ink-2)" }}>
            {gv.atBirthWeight ? "Weight at birth weight" : "Weight below birth weight"}
          </div>
          <div style={{ fontSize: 11.5, color: "var(--ink-3)", marginTop: 2 }}>
            BW <span className="num">{Number(gv.bw).toLocaleString()}</span> g
            {!gv.atBirthWeight && <> · <span className="num">{D_F.displayNum(pct, 1)}%</span></>}
            {late && ` · ${gv.atBirthWeight ? "not above BW" : "not regained"} by DOL ${D_F.REGAIN_EXPECTED_BY_DOL}`}
          </div>
        </div>
      );
    }
    if (gv.vel == null)
      return <div style={{ fontSize: 11.5, color: "var(--ink-3)", lineHeight: 1.45, maxWidth: 230 }}>{gv.reason || "ยังประเมินอัตราการเจริญเติบโตไม่ได้"}</div>;
    const color = gv.status === "ok" ? "var(--ok)" : gv.status === "low" ? "var(--warn-ink)" : "var(--crit)";
    return (
      <div>
        <div className="num" style={{ fontSize: 22, fontWeight: 500, color }}>
          {D_F.displayNum(gv.vel, 1)}<span style={{ fontSize: 11, color: "var(--ink-3)", marginLeft: 4 }}>g/kg/d</span>
        </div>
        <div style={{ fontSize: 11.5, color: "var(--ink-3)", marginTop: 2, lineHeight: 1.45 }}>
          <span className="num">{D_F.displayNum(gv.gPerDay, 0)}</span> g/day · {gv.days} วัน (DOL {gv.from.dol}→{gv.to.dol})
          <br />Target {gv.target}
        </div>
      </div>
    );
  }

  // length / HC — cm/wk (no data.js equivalent; the reference caveats above are
  // weight-specific, so this keeps its own simple slope).
  if (points.length < 2) {
    return <div style={{ fontSize: 12, color: "var(--ink-3)" }}>Need ≥ 2 measurements</div>;
  }
  // At least LEN_HC_MIN_DAYS between the two measurements (Pp, 2026-12-20).
  // The slope ran over the last five points whatever their spacing, so two
  // lengths a day apart with a 0.5 cm measuring difference read 3.5 cm/wk in
  // red. Length and head are measured weekly on the ward, and a tape can
  // differ from a length board by about 2 cm (Fenton TR et al., Adv Nutr
  // 2024;15:100220). When the last five points span less than a week, the
  // slope starts at the newest point a week or more before the last one; with
  // none, there is no figure.
  const LEN_HC_MIN_DAYS = 7;
  const recent = points.slice(-Math.min(points.length, 5));
  const last = recent[recent.length - 1];
  const spanDays = (p) => (last.pma - p.pma) * 7;
  // pma is decimal weeks, so allow a hair under 7 days for float error.
  const farEnough = (p) => spanDays(p) >= LEN_HC_MIN_DAYS - 1e-6;
  const first = farEnough(recent[0]) ? recent[0] : points.slice(0, -1).filter(farEnough).pop();
  if (!first) {
    return <div style={{ fontSize: 12, color: "var(--ink-3)", lineHeight: 1.45, maxWidth: 230 }}>
      {`ต้องวัดห่างกันอย่างน้อย ${LEN_HC_MIN_DAYS} วัน ถึงจะคำนวณได้`}
    </div>;
  }
  const days = spanDays(first);
  const dCm = last.value - first.value;
  const wks = days / 7;
  const cmPerWk = dCm / wks;
  // Length faster than 1.3 cm/wk is amber with a prompt to measure again, not
  // red (Pp, 2026-12-20): a jump that size is more often a measuring
  // difference than growth. Her call named length only, so head circumference
  // above 1.3 cm/wk stays red: fast head growth can be the first sign of
  // post-haemorrhagic ventricular dilatation.
  const tooFast = metric === "length" && cmPerWk > 1.3;
  const status = cmPerWk >= 0.5 && cmPerWk <= 1 ? "ok" : (cmPerWk >= 0.3 && cmPerWk < 0.5) ? "warn"
    : (cmPerWk > 1 && cmPerWk <= 1.3) || tooFast ? "warn" : "crit";
  return (
    <div>
      <div className="num" style={{ fontSize: 22, fontWeight: 500, color:
        status === "ok" ? "var(--ok)" : status === "warn" ? "var(--warn-ink)" : "var(--crit)" }}>
        {D_F.displayNum(cmPerWk, 2)}<span style={{ fontSize: 11, color: "var(--ink-3)", marginLeft: 4 }}>cm/wk</span>
      </div>
      <div style={{ fontSize: 11.5, color: "var(--ink-3)", marginTop: 2 }}>Target 0.5–1 cm/wk · {D_F.displayNum(days, 0)} วัน</div>
      {tooFast && <div className="velocity-remeasure" style={{ fontSize: 11.5, color: "var(--warn-ink)", marginTop: 2 }}>เพิ่มเร็วกว่าปกติ ลองวัดซ้ำ</div>}
    </div>
  );
}

function MeasurementLogger({ patient, currentDol, onUpdate }) {
  const weights = patient.weights || [];
  // The highest DOL any row is filed on — only the fallback for a record with
  // no DOL anchor. Null-safe: a stored array can carry a null element.
  const lastDol = weights.reduce((m, x) => Math.max(m, Number(x?.dol) || 0), 0) || 1;
  // Today's DOL (App's liveDol, the one every screen shows) is where a new
  // measurement goes, and the cap. It used to be max(last stored row, today),
  // so a row filed above today — an anchor corrected before rows followed it —
  // became the default and the cap, and the morning's weight was filed days
  // ahead of the order written beside it (2026-09-24).
  const maxDol = currentDol || lastDol;
  const [dol, setDol] = React.useState(maxDol);
  const [w, setW] = React.useState("");
  const [l, setL] = React.useState("");
  const [hc, setHc] = React.useState("");
  // Set when a history row is clicked — lets us show an "editing" banner and
  // a way back to a blank entry, mirroring the Daily Log's edit-entry pattern.
  const [editingDol, setEditingDol] = React.useState(null);

  // Follow today's DOL. A tab left open on the growth chart past midnight kept
  // yesterday's DOL in the box, so the morning weight was filed a day early
  // (UP-S2). Only while the box still holds the previous maximum and no
  // history row is being corrected — a deliberately typed earlier DOL stays.
  const prevMaxDolRef = React.useRef(maxDol);
  React.useEffect(() => {
    const prev = prevMaxDolRef.current;
    prevMaxDolRef.current = maxDol;
    if (prev === maxDol || editingDol != null) return;
    setDol(d => (d === prev || d === "" ? maxDol : Math.min(d, maxDol)));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxDol]);

  const loadRow = (x) => {
    setDol(x.dol);
    setW(x.w != null ? String(x.w) : "");
    setL(x.l != null ? String(x.l) : "");
    setHc(x.hc != null ? String(x.hc) : "");
    setEditingDol(x.dol);
  };
  const cancelEdit = () => {
    setDol(maxDol); setW(""); setL(""); setHc(""); setEditingDol(null);
  };

  const save = () => {
    let n = parseInt(dol, 10);
    if (!n || n < 1) return;
    // The cap is for a NEW measurement. Correcting a row keeps its own DOL
    // (the box is locked while editing), even one filed above today: capping
    // it would file a second row on today instead of updating that one.
    if (editingDol == null && n > maxDol) n = maxDol;
    // Negative measurements are physically impossible and would silently
    // corrupt the Fenton percentile / growth-velocity math for this patient —
    // drop the offending field rather than saving a bad value.
    let wt = parseFloat(w) || null;
    let len = parseFloat(l) || null;
    let head = parseFloat(hc) || null;
    if (wt != null && wt < 0) wt = null;
    if (len != null && len < 0) len = null;
    if (head != null && head < 0) head = null;
    if (!wt && !len && !head) return;
    const existing = weights.find(x => x.dol === n);
    const merged = existing
      ? weights.map(x => x.dol === n ? { ...x, ...(wt != null ? { w: wt } : {}), ...(len != null ? { l: len } : {}), ...(head != null ? { hc: head } : {}) } : x)
      // A length/HC-only entry must not fabricate a weight for that day — leaving
      // `w: null` keeps it out of the weight chart/growth-velocity calc instead of
      // silently duplicating the last known weight as if it were re-measured today.
      : [...weights, { dol: n, w: wt, l: len ?? null, hc: head ?? null }].sort((a, b) => a.dol - b.dol);
    // false = the app did not attempt the save (an earlier write's result is
    // still being checked); keep what was typed so it can be saved again.
    if (onUpdate(merged) === false) return;
    setW(""); setL(""); setHc(""); setEditingDol(null);
  };

  return (
    <div style={{ background: "var(--bg-2)", border: "1px solid var(--line)", borderRadius: 10, padding: 12 }}>
      {editingDol != null && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, color: "var(--brand-2)",
          background: "var(--brand-bg)", border: "1px solid var(--brand-line)", borderRadius: 8,
          padding: "6px 10px", marginBottom: 8 }}>
          <span>Editing DOL <strong>{editingDol}</strong></span>
          <button className="btn sm" style={{ marginLeft: "auto", padding: "2px 8px" }} onClick={cancelEdit}>Cancel</button>
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <div className="field" style={{ gridColumn: "1 / -1" }}>
          <label style={{ fontSize: 10.5 }}>DOL <span className="unit">(max {maxDol})</span></label>
          <input type="number" min={1} max={maxDol} className="inp num" value={dol} disabled={editingDol != null}
            onChange={e => {
              const v = parseInt(e.target.value, 10);
              if (isNaN(v)) setDol("");
              else setDol(Math.min(maxDol, Math.max(1, v)));
            }} style={{ height: 30, opacity: editingDol != null ? 0.6 : 1 }} />
        </div>
        <div className="field">
          <label style={{ fontSize: 10.5 }}>Wt <span className="unit">(g)</span></label>
          <input type="number" min="0" className="inp num" value={w} onChange={e => setW(e.target.value)} style={{ height: 30 }} placeholder="—" />
        </div>
        <div className="field">
          <label style={{ fontSize: 10.5 }}>Length <span className="unit">(cm)</span></label>
          <input type="number" step="0.1" min="0" className="inp num" value={l} onChange={e => setL(e.target.value)} style={{ height: 30 }} placeholder="—" />
        </div>
        <div className="field" style={{ gridColumn: "1 / -1" }}>
          <label style={{ fontSize: 10.5 }}>HC <span className="unit">(cm)</span></label>
          <input type="number" step="0.1" min="0" className="inp num" value={hc} onChange={e => setHc(e.target.value)} style={{ height: 30 }} placeholder="—" />
        </div>
      </div>
      <button className="btn primary sm" style={{ width: "100%", marginTop: 8, justifyContent: "center" }} onClick={save}>
        <Icon name="save" size={12} color="#fff" /> {editingDol != null ? "Update measurement" : "Save measurement"}
      </button>
      {weights.length > 0 && (
        <div style={{ marginTop: 10, borderTop: "1px solid var(--line-2)", paddingTop: 8 }}>
          <div style={{ fontSize: 10, color: "var(--ink-3)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 4 }}>History <span style={{ textTransform: "none", letterSpacing: 0 }}>· tap a row to correct it</span></div>
          <div style={{ maxHeight: 140, overflowY: "auto" }}>
            {weights.slice().reverse().map((x, i) => (
              <div key={i} onClick={() => loadRow(x)} title={`Tap to edit DOL ${x.dol}`}
                style={{ display: "grid", gridTemplateColumns: "36px 1fr 1fr 1fr", gap: 4, fontSize: 11,
                  fontFamily: "IBM Plex Mono, monospace", padding: "3px 4px", margin: "0 -4px",
                  borderBottom: "1px dashed var(--line-2)", cursor: "pointer", borderRadius: 4,
                  background: editingDol === x.dol ? "var(--brand-bg)" : "transparent" }}>
                <span style={{ color: "var(--ink-3)" }}>{x.dol}</span>
                <span>{x.w ? x.w + "g" : "—"}</span>
                <span>{x.l ? x.l + "cm" : "—"}</span>
                <span>{x.hc ? x.hc + "cm" : "—"}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// The three charts on paper (Pp, 2026-11-16: "ให้มีปุ่ม ปริ้นท กราฟที่ plot fenton
// ออกมาได้ด้วย เผื่อเอาออกมาดู"; all three in one go, and the header the printed
// order carries). One chart to a page, as wide as the printable area so its labels
// stay readable, and every page starts with the patient block: three charts
// under one header ran onto pages that named nobody (Vera, 2026-11-16).
// Hidden on screen; the print stylesheet in the two shells shows it and hides
// the rest of the page. It adds no figure: each chart is FentonChart itself,
// fixed on one measure.
function GrowthPrintSheet({ patient, entries, currentDol }) {
  if (!patient) return null;
  const sexOk = !!(patient.sex && D_F.FENTON_WEIGHT[patient.sex]);
  const cell = { padding: "1px 4px 1px 0", verticalAlign: "top" };
  // The identity block of the printed order (calculator.jsx #print-form): name,
  // NeoFeed ID, and a box for the HN/AN sticker NeoFeed does not hold.
  const idBlock = () => (
    <>
      <div style={{ textAlign: "center", borderBottom: "2px solid #000", paddingBottom: 4, marginBottom: 6 }}>
        {/* No reference and no axis is named here: a page may be Fenton's by PMA, Fenton then WHO, or
            WHO alone by age since birth (born at term), and each chart's own heading says which
            (Vera, 2026-12-27). */}
        <div style={{ fontWeight: 700, fontSize: 13 }}>GROWTH CHART</div>
        <div style={{ fontSize: 11 }}>Weight, length and head circumference</div>
      </div>
      <table className="growth-print-id" style={{ width: "100%", borderCollapse: "collapse", marginBottom: 6, fontSize: 10.5 }}>
        <tbody>
          <tr>
            <td style={{ ...cell, width: "45%" }}>ชื่อ: <strong>{D_F.patientName(patient) || "—"}</strong>
              {patient.twinSuffix && <strong> (Twin {patient.twinSuffix})</strong>}</td>
            <td style={{ ...cell, width: "30%" }}>NeoFeed ID: <strong>{patient.sessionId || "—"}</strong></td>
            <td style={cell}>วันที่พิมพ์: <strong>{D_F.todayLocal()}</strong></td>
          </tr>
          {/* The HN/AN sticker box, as on the TPN order (calculator.jsx PrintOrderForm): 62 × 21 mm for
              the hospital's 6 × 2 cm sticker, under the name and NeoFeed ID, never over them (Pp, 2026-12-01:
              "ช่องแปะ sticker ขนาดเท่า tpn 2*6 cm"). This sheet has no print zoom, so the size is plain mm. */}
          <tr>
            <td style={cell}>
              <div className="growth-print-sticker-box" style={{ width: "62mm", height: "21mm", border: "1px dashed #555",
                boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "center",
                justifyContent: "center", color: "#888", fontSize: 10, lineHeight: 1.3 }}>
                <div>เขียนหรือติดสติกเกอร์</div>
                <div style={{ fontSize: 9 }}>HN · AN</div>
              </div>
            </td>
            <td style={cell} colSpan={2}>อายุ: DOL <strong>{currentDol || "—"}</strong> &nbsp; ตึก: <strong>{window.NEOFEED_DATA.bedLabelOf(patient.currentBed) || "—"}</strong>
              <br />GA แรกเกิด: <strong>{D_F.fmtGA(patient.ga)}</strong> &nbsp;
              เพศ: <strong>{patient.sex === "boys" ? "Male" : patient.sex === "girls" ? "Female" : "—"}</strong> &nbsp;
              น้ำหนักแรกเกิด: <strong>{!String(patient.bw == null ? "" : patient.bw).trim() || Number(patient.bw) === 0 ? "—" : Number.isFinite(Number(patient.bw)) ? `${D_F.displayNum(patient.bw, 0)} g` : String(patient.bw)}</strong></td>
          </tr>
        </tbody>
      </table>
    </>
  );
  const foot = (
    <div style={{ fontSize: 9, color: "#555", marginTop: 4 }}>
      NeoFeed · Fenton TR et al. 2025 (PMID 40534585) · เส้น length และ HC คำนวณจาก fentongrowth.ca · ทารกเกิดก่อนกำหนด หลัง PMA {FENTON_GROWTH_END_WK} สัปดาห์ และทารกเกิดครบกำหนด: WHO Child Growth Standards 2006
    </div>
  );
  return (
    <div className="growth-print" data-session-id={patient.sessionId || ""}
      style={{ fontFamily: "'IBM Plex Sans','Sarabun',serif", fontSize: 10.5, color: "#000" }}>
      {sexOk
        ? ["weight", "length", "hc"].map((m) => (
            <div key={m} className="growth-print-page" data-metric={m}>
              {idBlock()}
              <FentonChart patient={patient} entries={entries} currentDol={currentDol} printMetric={m} />
              {foot}
            </div>
          ))
        : <div className="growth-print-page">
            {idBlock()}
            <div>เพศในทะเบียนไม่ถูกต้อง จึงพิมพ์กราฟ Fenton ไม่ได้ แก้ที่ Edit session</div>
          </div>}
    </div>
  );
}

window.FentonChart = FentonChart;
window.GrowthPrintSheet = GrowthPrintSheet;
