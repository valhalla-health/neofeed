// Lightweight inline SVG icons (24x24, 1.6 stroke)
const Icon = ({ name, size = 16, color = "currentColor", stroke = 1.6 }) => {
  const paths = {
    dashboard: "M3 13h7V3H3v10zm0 8h7v-6H3v6zm11 0h7V11h-7v10zm0-18v6h7V3h-7z",
    calc:      "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm2 4v3h10V7H7zm0 6h2v2H7v-2zm4 0h2v2h-2v-2zm4 0h2v6h-2v-6zm-8 4h2v2H7v-2zm4 0h2v2h-2v-2z",
    // Stroked sibling of `calc`, for the quick-calc floating button.
    // `calc` is in the `filled` list below, and its screen and keys are
    // subpaths wound the same way as its body — so under the default
    // nonzero fill-rule they fill in rather than cut out. At rail size, in
    // ink on a pale background, that reads fine; at 22px in white on the
    // solid brand button it was one featureless rounded square. Drawn in
    // strokes instead (body, screen, two rows of keys as round-capped
    // zero-length segments), so it stays a calculator at any size on any
    // background. `calc` itself is untouched — the nav rail and the mobile
    // Calc tab still use it.
    calculator: "M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM8.5 7h7v3h-7zM9 14h.01M12 14h.01M15 14h.01M9 17.5h.01M12 17.5h.01M15 17.5h.01",
    chart:     "M3 3v18h18M7 14l4-5 4 3 5-7",
    log:       "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm3 4h8M8 12h8M8 16h5",
    bell:      "M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2zm6-6V11a6 6 0 1 0-12 0v5l-2 2v1h16v-1l-2-2z",
    users:     "M16 11a4 4 0 1 0-4-4 4 4 0 0 0 4 4zm-8 1a3 3 0 1 0-3-3 3 3 0 0 0 3 3zm0 2c-2.67 0-8 1.34-8 4v3h9v-2.5c0-1.2.6-2.3 1.5-3-1-1-2.2-1.5-2.5-1.5zm8 0c-.3 0-.8 0-1.4.1A4.5 4.5 0 0 1 17 18v2h7v-3c0-2.66-5.33-3-8-3z",
    settings:  "M19.4 13a7 7 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-1.7-1L15 3h-4l-.3 3a7 7 0 0 0-1.7 1l-2.4-1-2 3.4L6.6 11a7 7 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 1.7 1L11 21h4l.3-3a7 7 0 0 0 1.7-1l2.4 1 2-3.4-2-1.6zM12 15.5A3.5 3.5 0 1 1 15.5 12 3.5 3.5 0 0 1 12 15.5z",
    // Rim (r8 minus the r6 lens, evenodd below) and a handle 2.6 wide, from
    // the rim's tangent at 45° outwards. The handle used to be a line drawn out
    // and straight back, which encloses no area, so in fill it vanished and
    // the glyph read as a plain "O" — on the topbar's search button too
    // (2026-09-25, "ค้นหายาก"). Starting at the tangent keeps it clear of the
    // rim, where evenodd would cut the overlap back out.
    search:    "M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0zM16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0zM14.74 16.58L16.58 14.74L21.72 19.88L19.88 21.72z",
    plus:      "M12 5v14M5 12h14",
    swap:      "M7 4l-4 4 4 4V9h14V7H7V4zm10 16l4-4-4-4v3H3v2h14v3z",
    save:      "M17 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7l-4-4zm-5 16a3 3 0 1 1 3-3 3 3 0 0 1-3 3zm3-10H5V5h10v4z",
    arrow:     "M5 12h14M13 6l6 6-6 6",
    // The patient card's expand / collapse (app.jsx PatientStrip).
    chevronDown:  "M5 9l7 7 7-7",
    chevronUp:    "M5 15l7-7 7 7",
    // A push pin: the ward page's Pin button.
    pin:       "M8 3h8l-1.5 7 3.5 4H6l3.5-4L8 3zM12 14v7",
    check:     "M5 13l4 4L19 7",
    x:         "M6 6l12 12M18 6l-12 12",
    info:      "M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-6h2zm0-8h-2V7h2z",
    // A speech bubble with a question mark: the topbar's help button.
    help:      "M4 4.5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8.5L7 20.5v-4H4a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1zM9.8 8.6a2.3 2.3 0 1 1 3.2 2.1c-.6.3-1 .8-1 1.4v.3M12 14.6h.01",
    drop:      "M12 2s-7 8-7 13a7 7 0 0 0 14 0c0-5-7-13-7-13z",
    milk:      "M8 2h8v3l-1 2v4l2 4v7a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2v-7l2-4V7L8 5V2z",
    weight:    "M6 8h12l2 12H4L6 8zm3 0a3 3 0 1 1 6 0",
    pdf:       "M8 2h7l5 5v13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 9v8h2v-3h1a2 2 0 0 0 0-4H8zm5 0v8h2c1.5 0 3-1 3-4s-1.5-4-3-4h-2z",
    trash:     "M4 7h16M9 7V4h6v3M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13M10 11v6M14 11v6",
    // The two shapes a severity needs besides `check`: a triangle for warn, an
    // octagon for crit. Stroked, with the dot as a zero-length round-capped
    // segment, so both stay legible at 13px and in greyscale. They replace the
    // warning emoji, which the OS paints in its own colours, not --warn / --crit.
    warn:      "M12 3l10 18H2L12 3zM12 10v5M12 18h.01",
    stop:      "M8 3h8l5 5v8l-5 5H8l-5-5V8l5-5zM12 8v5M12 16h.01",
  };
  const d = paths[name];
  if (!d) return null;
  // some icons are stroked, some filled
  const filled = ["calc","bell","users","settings","search","drop","milk","weight","pdf"].includes(name);
  // The magnifier is an annulus (rim r8 minus lens r6) plus a handle: its two
  // circle subpaths wind the same way, so under the default nonzero rule the
  // lens does not cut a hole and it renders as a solid blob instead of a lens.
  // evenodd draws the ring correctly. Scoped to this glyph so the other filled
  // icons (single closed shapes) are untouched.
  const evenOdd = name === "search";
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : "none"} stroke={filled ? "none" : color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} fillRule={evenOdd ? "evenodd" : undefined} />
    </svg>
  );
};

window.Icon = Icon;

// ── A question a phone cannot swallow (2026-11-29) ───────────────────────
// iPhone Safari and Chrome drop a tap's permission after an await, and LINE's
// browser and other in-app webviews often show no dialog at all. window.confirm
// then answers false at once without showing anything, and the action quietly
// does nothing; window.alert shows nothing (#314, #316; Pp, 2026-11-29: "ลอง
// แก้ไข เรื่องแนวนี้ทั้งหมด ให้แก้ในมือถือได้เลย"). askThen asks with the browser's
// own dialog first, so a desktop, and a phone that shows it, behave exactly as
// before, yes running in the same tick. A "no" back faster than anyone can read
// and tap (NATIVE_UNSEEN_MS) was never shown, so the same words are asked again
// on the page. The page dialog is a .modal-backdrop, so Back and a tap outside
// it answer "no" as they close any dialog (app.jsx goBack). One at a time: a
// second question while one is open is answered "no", as a double tap, so a caller
// waiting on it settles and undoes what it did first (Vera, 2026-11-29). The dialog
// lives outside React, so a session that ends (idle, Unauthorized) closes it as "no"
// through dismissAll: its words name an infant, and its yes would run the ended
// session's action (app.jsx endSession; Vera, 2026-11-29).
const NATIVE_UNSEEN_MS = 50;
let closeOpenAsk = null;
function askOnPage(message, { onYes, onNo, alertOnly } = {}) {
  if (typeof document === "undefined") return;
  if (closeOpenAsk || document.querySelector(".ask-backdrop")) { if (onNo) onNo(); return; }
  const back = document.createElement("div");
  back.className = "modal-backdrop ask-backdrop";
  back.style.zIndex = "70";
  back.setAttribute("role", "alertdialog");
  back.setAttribute("aria-modal", "true");
  const box = document.createElement("div");
  box.className = "modal-box";
  const body = document.createElement("div");
  body.className = "modal-body";
  body.style.whiteSpace = "pre-line";
  body.style.fontSize = "14px";
  body.style.lineHeight = "1.55";
  body.textContent = message;
  const foot = document.createElement("div");
  foot.className = "modal-foot";
  const button = (text, primary) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = primary ? "btn primary" : "btn";
    b.style.minHeight = "40px";
    b.textContent = text;
    return b;
  };
  const yesBtn = button(alertOnly ? "ตกลง" : "ยืนยัน", true);
  const noBtn = alertOnly ? null : button("ยกเลิก", false);
  let open = true;
  const onKey = (e) => { if (e.key === "Escape") { e.preventDefault(); close(false); } };
  const close = (yes) => {
    if (!open) return;
    open = false;
    if (closeOpenAsk === close) closeOpenAsk = null;
    document.removeEventListener("keydown", onKey, true);
    if (back.parentNode) back.parentNode.removeChild(back);
    if (yes) { if (onYes) onYes(); } else if (onNo) onNo();
  };
  yesBtn.addEventListener("click", () => close(true));
  if (noBtn) noBtn.addEventListener("click", () => close(false));
  back.addEventListener("click", (e) => { if (e.target === back) close(!!alertOnly); });
  document.addEventListener("keydown", onKey, true);
  if (noBtn) foot.appendChild(noBtn);
  foot.appendChild(yesBtn);
  box.appendChild(body);
  box.appendChild(foot);
  back.appendChild(box);
  document.body.appendChild(back);
  closeOpenAsk = close;
  try { yesBtn.focus(); } catch {}
}
// Closes an open page question as "no" (a notice as read).
function dismissAll() {
  if (closeOpenAsk) closeOpenAsk(false);
  if (typeof document !== "undefined") document.querySelectorAll(".ask-backdrop").forEach((el) => el.remove());
}
// Yes runs onYes, no runs onNo (either may be left out).
function askThen(message, onYes, onNo) {
  const t0 = Date.now();
  let ok = false;
  try { ok = typeof window.confirm === "function" && !!window.confirm(message); } catch { ok = false; }
  if (ok) { if (onYes) onYes(); return; }
  if (Date.now() - t0 >= NATIVE_UNSEEN_MS) { if (onNo) onNo(); return; }
  askOnPage(message, { onYes, onNo });
}
// A message with only OK, shown on the page when the browser's alert showed nothing.
function tell(message) {
  const t0 = Date.now();
  try { if (typeof window.alert === "function") window.alert(message); } catch {}
  if (Date.now() - t0 < NATIVE_UNSEEN_MS) askOnPage(message, { alertOnly: true });
}
window.NEOFEED_ASK = { askThen, tell, dismissAll, NATIVE_UNSEEN_MS };

// The two off-normal severities as a shape, so a status is never carried by
// colour alone (WCAG 1.4.1; Hallmark audit 2026-10-11, C1). One mapping for the
// calculator's tiles and the registry's stat strip. `ok` has no shape on
// purpose: a normal value is the quiet state (Pp, 2026-10-11). The words belong
// to the Tile (calculator.jsx statusWord); the colours stay --ok / --warn /
// --crit, which the ward has already learned.
window.STATUS_ICON = { warn: "warn", crit: "stop" };
