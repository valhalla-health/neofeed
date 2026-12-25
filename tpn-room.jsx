// tpn-room.jsx — the TPN room's page (openspec/changes/tpn-room-stickers, PR B).
//
// Reads one date's orders with pharmacyOrders, keeps NeoFeed ID → name and AN in an
// encrypted file on this PC, and prints the unit's three stickers from printJson.
// Two things leave the PC: the sign-in, and { action: "pharmacyOrders", token, date }.
// Google sign-in is a redirect to Google and back, with no Google script on this page:
// a script on this origin could reach the name file's key (Pp, 2026-11-14).
// Everything from the server renders as React text, and nothing here computes a figure.
const Core = window.TPNRoomCore;
const NameStore = window.TPNRoomStore;
const VERSIONS = window.TPN_ROOM_VERSIONS || {};
const GAS_URL = window.NEOFEED_GAS_URL || "";

// Its own key, never neofeed_session: the ward app restores that one with no role
// check, so a pharmacy session stored there would open the ward shell (PR A, Task 6).
const SESSION_KEY = "neofeed_tpn_room_session";
// The state and nonce of a Google sign-in on its way, for one round trip.
const OAUTH_KEY = "neofeed_tpn_room_oauth";
const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const IDLE_LOGOUT_MS = 30 * 60 * 1000;
const REQUEST_MS = 30000;

// ── The server ───────────────────────────────────────────────
// `keepalive` lets a logout finish even when the page navigates away straight after.
async function gas(body, { keepalive = false } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), REQUEST_MS);
  try {
    const res = await fetch(GAS_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
      keepalive,
    });
    return await res.json();
  } catch (e) {
    throw new Error("ต่อ NeoFeed ไม่ได้ ลองใหม่อีกครั้ง");
  } finally {
    clearTimeout(timer);
  }
}

// compiled/tpn-room-version.js as the host serves it now: its text, "" for a reply that
// is not 2xx, or null when the request failed.
function servedVersionText() {
  return fetch("compiled/tpn-room-version.js", { cache: "no-store" }).then((r) => (r.ok ? r.text() : "")).catch(() => null);
}

function readSession() {
  try {
    const s = JSON.parse(sessionStorage.getItem(SESSION_KEY));
    return s && s.token ? s : null;
  } catch (e) { return null; }
}
function writeSession(u) { try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(u)); } catch (e) {} }
function clearSession() { try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {} }

// ── Google sign-in by redirect (OpenID Connect, response_type=id_token) ──
// The redirect URI is this page's own address without its query, exactly as it is
// listed on the OAuth client: https://neofeed.valhalla-health.workers.dev/tpn-room
// (the host answers /tpn-room.html with a 307 to /tpn-room).
const redirectUri = () => window.location.origin + window.location.pathname;
function randomHex(n) {
  return Array.from(window.crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, "0")).join("");
}
function startGoogle() {
  const state = randomHex(16), nonce = randomHex(16);
  try { sessionStorage.setItem(OAUTH_KEY, JSON.stringify({ state, nonce })); } catch (e) { return false; }
  const q = new URLSearchParams({
    client_id: window.NEOFEED_CLIENT_ID, redirect_uri: redirectUri(), response_type: "id_token",
    scope: "openid email profile", state, nonce, prompt: "select_account",
  });
  window.location.assign(GOOGLE_AUTH_URL + "?" + q.toString());
  return true;
}
// The JWT's payload, read only to compare its nonce: the server checks the token itself.
function jwtNonce(token) {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(part + "===".slice((part.length + 3) % 4))).nonce || "";
  } catch (e) { return ""; }
}
// Reads Google's answer from the fragment once and wipes it from the address bar and
// the history entry. Returns null (nothing came back), { error } or { token }.
function takeGoogleReturn() {
  const hash = window.location.hash.replace(/^#/, "");
  if (!/(^|&)(id_token|error|state)=/.test(hash)) return null;
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
  let want = null;
  try { want = JSON.parse(sessionStorage.getItem(OAUTH_KEY)); sessionStorage.removeItem(OAUTH_KEY); } catch (e) {}
  const h = new URLSearchParams(hash);
  if (!want || !want.state || h.get("state") !== want.state) return { error: "เข้าสู่ระบบด้วย Google ไม่สำเร็จ ลองใหม่อีกครั้ง" };
  if (h.get("error")) return { error: h.get("error") === "access_denied" ? "ยกเลิกการเข้าสู่ระบบด้วย Google แล้ว" : "เข้าสู่ระบบด้วย Google ไม่สำเร็จ ลองใหม่อีกครั้ง" };
  const token = h.get("id_token") || "";
  if (!token || jwtNonce(token) !== want.nonce) return { error: "เข้าสู่ระบบด้วย Google ไม่สำเร็จ ลองใหม่อีกครั้ง" };
  return { token };
}

// ── Sign-in: Google (gmail and Chula accounts, which have no NeoFeed password) by
//    redirect, or email and password. Both end in the same role check. ──
function SignIn({ onUser, notice, googleReturn }) {
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [busy, setBusy] = React.useState(!!(googleReturn && googleReturn.token));
  const [error, setError] = React.useState(googleReturn && googleReturn.error ? googleReturn.error : "");
  const login = async (body) => {
    setBusy(true); setError("");
    try {
      const r = await gas({ action: "login", surface: "tpnRoom", ...body });
      if (r.status !== "ok") { setError(String(r.error || "เข้าสู่ระบบไม่สำเร็จ")); return; }
      if (r.role !== "pharmacy" && r.role !== "admin") {
        gas({ action: "logout", token: r.token }).catch(() => {});
        setError("บัญชีนี้ไม่มีสิทธิ์ใช้หน้าห้อง TPN");
        return;
      }
      onUser({ name: r.name, role: r.role, email: r.email, token: r.token, authMethod: r.authMethod === "google" ? "google" : "password", mustChangePassword: !!r.mustChangePassword });
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  // Back from Google with a token: send it once.
  React.useEffect(() => { if (googleReturn && googleReturn.token) login({ googleToken: googleReturn.token }); }, []);
  const submit = (e) => {
    e.preventDefault();
    if (!email.trim() || !password) { setError("กรอก email และรหัสผ่าน"); return; }
    login({ email: email.trim(), password });
  };
  const google = () => { setError(""); if (!startGoogle()) setError("เบราว์เซอร์นี้เก็บข้อมูลชั่วคราวไม่ได้ ใช้ email และรหัสผ่านแทน"); };
  return (
    <main className="narrow">
      <h1>ห้อง TPN</h1>
      <p className="muted">NeoFeed สำหรับเภสัช ดู order และพิมพ์สติกเกอร์ แก้ข้อมูลใน NeoFeed จากหน้านี้ไม่ได้</p>
      {notice && <p className="note" role="status">{notice}</p>}
      {window.NEOFEED_CLIENT_ID && (
        <button type="button" className="google" onClick={google} disabled={busy}>เข้าสู่ระบบด้วย Google</button>
      )}
      <p className="or muted">หรือใช้ email และรหัสผ่านของ NeoFeed</p>
      <form onSubmit={submit} className="stack">
        <label>Email<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>รหัสผ่าน<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <p className="bad" role="alert">{error}</p>}
        <button type="submit" className="primary" disabled={busy}>{busy ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}</button>
      </form>
      <Contacts />
    </main>
  );
}

// ── Change password: forced on a temporary password, by button otherwise. It keeps
//    the rotated token, or the very next call would be refused. ──
function ChangePassword({ user, forced, onDone, onCancel, onLogout }) {
  const [oldPwd, setOld] = React.useState("");
  const [newPwd, setNew] = React.useState("");
  const [again, setAgain] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const submit = async (e) => {
    e.preventDefault();
    if (newPwd !== again) { setError("รหัสผ่านใหม่สองช่องไม่ตรงกัน"); return; }
    setBusy(true); setError("");
    try {
      const r = await gas({ action: "changePassword", token: user.token, oldPassword: oldPwd, newPassword: newPwd });
      if (!r.ok) { setError(String(r.error || "เปลี่ยนรหัสผ่านไม่สำเร็จ")); return; }
      onDone(r.token || user.token);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <main className="narrow">
      <h1>{forced ? "ตั้งรหัสผ่านใหม่ก่อนใช้งาน" : "เปลี่ยนรหัสผ่าน"}</h1>
      <form onSubmit={submit} className="stack">
        <label>รหัสผ่านเดิม<input type="password" autoComplete="current-password" value={oldPwd} onChange={(e) => setOld(e.target.value)} /></label>
        <label>รหัสผ่านใหม่<input type="password" autoComplete="new-password" value={newPwd} onChange={(e) => setNew(e.target.value)} /></label>
        <label>รหัสผ่านใหม่อีกครั้ง<input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} /></label>
        {error && <p className="bad" role="alert">{error}</p>}
        <div className="row">
          <button type="submit" className="primary" disabled={busy}>บันทึก</button>
          {forced ? <button type="button" onClick={onLogout}>ออกจากระบบ</button> : <button type="button" onClick={onCancel}>ยกเลิก</button>}
        </div>
      </form>
    </main>
  );
}

function Contacts() {
  const c = Core.CONTACTS;
  return (
    <footer className="contacts muted">
      {c.neofeed && <span>เรื่อง NeoFeed: {c.neofeed}</span>}
      {c.passphrase && <span>รหัสผ่านไฟล์ชื่อ: {c.passphrase}</span>}
      {c.wrongOrder && <span>order ผิด: โทรหา{c.wrongOrder}</span>}
    </footer>
  );
}

// ── The name file ────────────────────────────────────────────
// A panel over the list, not a wall in front of it: on a day the file cannot open
// the room still sees the counts and the orders, and only printing stops.
function PassphrasePair({ pass, setPass, again, setAgain }) {
  return (
    <>
      <label>รหัสผ่านของห้อง TPN (อย่างน้อย {NameStore.MIN_PASSPHRASE} ตัวอักษร)
        <input type="password" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} /></label>
      <label>รหัสผ่านอีกครั้ง
        <input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} /></label>
    </>
  );
}

function NameFilePanel({ store, onOpen }) {
  const [view, setView] = React.useState("checking");
  const [dir, setDir] = React.useState(null);
  const [pass, setPass] = React.useState("");
  const [again, setAgain] = React.useState("");
  const [ack, setAck] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");

  const tryOpen = async (folder, passphrase, fromPick) => {
    setDir(folder); setError("");
    try {
      const r = await store.openFile(folder, passphrase);
      if (r.file) { onOpen(r.file); return; }
      if (r.needsPassphrase) { setView("passphrase"); return; }
      setView(fromPick === "first" ? "create" : "missing");
    } catch (err) {
      if (err.kind === "wrongPassphrase") { setError(err.message); setView("passphrase"); return; }
      if (err.kind === "damaged") { setError(err.message); setView("damaged"); return; }
      setError(String(err.message || err)); setView("damaged");
    }
  };

  React.useEffect(() => {
    (async () => {
      if (typeof window.showDirectoryPicker !== "function") { setView("unsupported"); return; }
      const folder = await store.savedFolder().catch(() => null);
      if (!folder) { setView("first"); return; }
      setDir(folder);
      const perm = await folder.queryPermission({ mode: "readwrite" });
      if (perm === "granted") await tryOpen(folder);
      else setView("permission");
    })();
  }, []);

  const pick = async (first) => {
    let folder;
    try { folder = await window.showDirectoryPicker({ mode: "readwrite", id: "tpn-room" }); }
    catch (err) { return; }   // the picker was closed
    await tryOpen(folder, undefined, first ? "first" : "again");
  };
  const allow = async () => {
    const perm = await dir.requestPermission({ mode: "readwrite" });
    if (perm === "granted") await tryOpen(dir);
    else setError("ยังไม่ได้อนุญาตให้เปิดโฟลเดอร์นี้");
  };
  const checkPair = () => {
    if (pass !== again) { setError("รหัสผ่านสองช่องไม่ตรงกัน"); return false; }
    if (pass.length < NameStore.MIN_PASSPHRASE) { setError(`รหัสผ่านต้องยาวอย่างน้อย ${NameStore.MIN_PASSPHRASE} ตัวอักษร`); return false; }
    return true;
  };
  const run = async (fn) => {
    setBusy(true); setError("");
    try { await fn(); }
    catch (err) { setError(String(err.message || err)); }
    finally { setBusy(false); setPass(""); setAgain(""); }
  };
  const create = (e) => { e.preventDefault(); if (checkPair()) run(async () => onOpen(await store.createFile(dir, pass, Core.wardToday()))); };
  const unlock = (e) => { e.preventDefault(); run(() => tryOpen(dir, pass)); };
  const replace = (e) => {
    e.preventDefault();
    if (!ack) { setError("ติ๊กยอมรับก่อนเริ่มไฟล์ใหม่"); return; }
    if (checkPair()) run(async () => onOpen(await store.replaceFile(dir, pass)));
  };

  const folderLine = dir ? <p className="muted">โฟลเดอร์: {dir.name}</p> : null;
  return (
    <section className="panel" aria-label="ไฟล์ชื่อ">
      <h2>ไฟล์ชื่อ</h2>
      {view === "checking" && <p className="muted">กำลังเปิดไฟล์ชื่อ…</p>}
      {view === "unsupported" && <p className="bad">เบราว์เซอร์นี้เปิดไฟล์ชื่อไม่ได้ ใช้ Chrome หรือ Edge บนเครื่องห้อง TPN ระหว่างนี้ยังดูรายการได้ แต่ยังพิมพ์ไม่ได้</p>}
      {view === "first" && (
        <>
          <p>เลือกโฟลเดอร์สำหรับเก็บไฟล์ชื่อบนเครื่องนี้ ห้ามเป็น OneDrive หรือโฟลเดอร์ที่เครื่องล้างเอง ถ้าเคยมีไฟล์ชื่อแล้วให้เลือกโฟลเดอร์เดิม</p>
          <button className="primary" onClick={() => pick(true)}>เลือกโฟลเดอร์</button>
        </>
      )}
      {view === "permission" && (
        <>
          {folderLine}
          <p>เบราว์เซอร์ขออนุญาตเปิดโฟลเดอร์นี้อีกครั้ง</p>
          <button className="primary" onClick={allow}>เปิดไฟล์ชื่อ</button>
        </>
      )}
      {view === "create" && (
        <form onSubmit={create} className="stack">
          {folderLine}
          <p>ยังไม่มีไฟล์ชื่อในโฟลเดอร์นี้ ตั้งรหัสผ่านของห้องเพื่อสร้างไฟล์ รหัสนี้ใช้ตอนล้างเบราว์เซอร์หรือย้ายเครื่อง เก็บไว้ให้ดี ถ้าลืมจะเปิดไฟล์เดิมไม่ได้อีก</p>
          <PassphrasePair pass={pass} setPass={setPass} again={again} setAgain={setAgain} />
          <div className="row"><button type="submit" className="primary" disabled={busy}>สร้างไฟล์ชื่อ</button></div>
        </form>
      )}
      {view === "passphrase" && (
        <form onSubmit={unlock} className="stack">
          {folderLine}
          <p>เครื่องนี้ยังเปิดไฟล์เองไม่ได้ ใส่รหัสผ่านของห้อง TPN</p>
          <label>รหัสผ่านของห้อง TPN<input type="password" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} /></label>
          <div className="row">
            <button type="submit" className="primary" disabled={busy}>{busy ? "กำลังเปิด…" : "เปิดไฟล์ชื่อ"}</button>
            <button type="button" onClick={() => { setError(""); setView("replace"); }}>ลืมรหัสผ่าน</button>
          </div>
        </form>
      )}
      {(view === "missing" || view === "damaged") && (
        <>
          {folderLine}
          <p className="bad">{view === "missing" ? "ไม่พบไฟล์ชื่อในโฟลเดอร์นี้" : "ไฟล์ชื่อเปิดไม่ได้"} หน้านี้จะไม่เริ่มตารางเปล่าเอง</p>
          <div className="row">
            <button onClick={() => pick(false)}>เลือกโฟลเดอร์อื่น</button>
            <button onClick={() => { setError(""); setView("replace"); }}>เริ่มไฟล์ใหม่</button>
          </div>
        </>
      )}
      {view === "replace" && (
        <form onSubmit={replace} className="stack">
          {folderLine}
          <p className="bad">ไฟล์ใหม่ไม่มีชื่อเดิมและไม่มีบันทึกการพิมพ์ ต้องใส่ชื่อใหม่จาก order กระดาษ และหน้านี้จะบอกไม่ได้ว่าถุงไหนพิมพ์ไปแล้ว ทุก order ในช่วง 7 วันต้องเทียบกับ order กระดาษก่อน ไฟล์เดิมยังอยู่ในโฟลเดอร์ แต่เปิดไม่ได้ถ้าไม่มีรหัสเดิม</p>
          <PassphrasePair pass={pass} setPass={setPass} again={again} setAgain={setAgain} />
          <label className="check"><input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} /> เข้าใจแล้ว บันทึกการพิมพ์หายและต้องเทียบกับกระดาษ</label>
          <div className="row"><button type="submit" className="primary" disabled={busy}>เริ่มไฟล์ใหม่</button></div>
        </form>
      )}
      {error && <p className="bad" role="alert">{error}</p>}
    </section>
  );
}

// ── Mapping an infant, from the paper order, which carries the ID and the hospital sticker ──
function MappingDialog({ order, infants, onSave, onClose }) {
  const had = infants[order.sessionId];
  const [name, setName] = React.useState(had ? had.name : "");
  const [an, setAn] = React.useState(had ? had.an : "");
  const [confirmAn, setConfirmAn] = React.useState("");
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const pj = order.printJson;
  const twin = Core.twinLabel(order.twinSuffix, order.multiplesCount);
  const submit = async (e) => {
    e.preventDefault();
    const cleanName = name.trim(), cleanAn = an.trim();
    if (!cleanName) { setError("ใส่ชื่อที่จะพิมพ์"); return; }
    const bad = Core.anProblem(cleanAn);
    if (bad) { setError(bad); return; }
    const other = Core.anUsedBy(infants, cleanAn, order.sessionId);
    if (other && confirmAn !== cleanAn) {
      setConfirmAn(cleanAn);
      setError(`AN นี้ใส่ไว้กับ NeoFeed ID ${other} แล้ว ถ้าถูกต้องจริงให้กดบันทึกอีกครั้ง`);
      return;
    }
    setBusy(true); setError("");
    try { await onSave({ name: cleanName, an: cleanAn }); }
    catch (err) { setError(String(err.message || err)); setBusy(false); }
  };
  return (
    <div className="scrim">
      <div className="dialog" role="dialog" aria-modal="true" aria-label="ใส่ชื่อกับ AN">
        <h2>ใส่ชื่อกับ AN</h2>
        <p className="muted">ดูจาก order กระดาษ ซึ่งมีทั้ง NeoFeed ID และสติกเกอร์ผู้ป่วย</p>
        {/* From the names page there is no order: only the ID and the day it was last seen. */}
        <dl className="facts">
          <div><dt>NeoFeed ID</dt><dd>{order.sessionId}</dd></div>
          {order.fromList ? (
            had && had.lastSeen && <div><dt>เห็นใน order ล่าสุด</dt><dd>{Core.buddhistDate(had.lastSeen)}</dd></div>
          ) : (
            <>
              <div><dt>เตียง</dt><dd>{Core.bedText(order.bed) || "ไม่มีเตียง"}</dd></div>
              <div><dt>BW</dt><dd>{order.bw} g</dd></div>
              <div><dt>DOL</dt><dd>{order.dol}</dd></div>
              {pj && <div><dt>น้ำหนักที่ใช้คำนวณ</dt><dd>{pj.dosingWeightKg} kg</dd></div>}
            </>
          )}
        </dl>
        {twin && <p className="twin-big">{twin}</p>}
        <form onSubmit={submit} className="stack">
          <label>ชื่อที่จะพิมพ์<input autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></label>
          <label>AN<input autoComplete="off" value={an} onChange={(e) => setAn(e.target.value)} placeholder="nnnnn/yy" maxLength={8} /></label>
          {error && <p className="bad" role="alert">{error}</p>}
          <div className="row">
            <button type="submit" className="primary" disabled={busy}>บันทึก</button>
            <button type="button" onClick={onClose}>ยกเลิก</button>
          </div>
        </form>
        {had && (
          <div className="history">
            <h3>ประวัติการแก้</h3>
            <p className="muted">ล่าสุด: {had.by} {Core.wardDateTime(had.at) || had.at}</p>
            {had.history.slice().reverse().map((h, i) => (
              <p key={i} className="muted">{Core.wardDateTime(h.at) || h.at} {h.by}: {h.name} · {h.an}</p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Every infant in the name file (Pp, 2026-11-17: "หน้ารวมชื่อทุกคน") ──
// A sheet over the order list, with each name and AN editable, an infant with no order on
// the chosen date included. Nothing here leaves the PC: it reads the open name file only.
function NamesPage({ infants, printLog, onEdit, onClose }) {
  const [query, setQuery] = React.useState("");
  const rows = Core.namesList(infants, query);
  // A name or AN edited after a print: every day in the room's window whose bag still has the old one.
  const win = Core.dateWindow();
  const renamedBags = (id) => Core.renamedBagDates(infants[id], printLog, id, win);
  const total = Object.keys(infants).length;
  return (
    <div className="scrim">
      <div className="dialog names-page" role="dialog" aria-modal="true" aria-label="รายชื่อในไฟล์ชื่อ">
        <div className="row names-top">
          <h2>รายชื่อในไฟล์ชื่อ {total} คน</h2>
          <button onClick={onClose}>กลับไปรายการ order</button>
        </div>
        <p className="muted">ชื่อกับ AN อยู่ในไฟล์บนเครื่องนี้เท่านั้น ทารกที่ไม่มี order 30 วัน ไฟล์จะลบชื่อออกเอง</p>
        <label className="inline">ค้นหา
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="NeoFeed ID ชื่อ หรือ AN" autoComplete="off" />
        </label>
        {rows.length > 0 ? (
          <table className="names">
            <thead>
              <tr><th>NeoFeed ID</th><th>ชื่อที่จะพิมพ์</th><th>AN</th><th>เห็นใน order ล่าสุด</th><th>แก้ล่าสุด</th><th></th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.sessionId} data-session={r.sessionId}>
                  <td>{r.sessionId}</td>
                  <td>
                    <strong>{r.name}</strong>
                    {renamedBags(r.sessionId).length > 0 && (
                      <div className="warn renamed">แก้หลังพิมพ์ ถุงของวันที่ {renamedBags(r.sessionId).map(Core.buddhistDate).join(", ")} ยังมีชื่อหรือ AN เดิม</div>
                    )}
                  </td>
                  <td>{r.an}</td>
                  <td>{Core.buddhistDate(r.lastSeen)}</td>
                  <td className="muted">{r.by} {Core.wardDateTime(r.at)}</td>
                  <td><button onClick={() => onEdit(r.sessionId)}>แก้ชื่อ / AN</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="muted">{query.trim() ? "ไม่พบชื่อที่ค้นหา" : "ยังไม่มีชื่อในไฟล์"}</p>
        )}
      </div>
    </div>
  );
}

// ── One order on the list ────────────────────────────────────
function OrderRow({ order, date, file, onMap, onPrint, busy, served }) {
  const state = file ? file.state : null;
  const mapping = state ? state.infants[order.sessionId] : null;
  const reasons = Core.printReasons(order, {
    date, constantsVersion: VERSIONS.constantsVersion, stickerSchema: VERSIONS.stickerSchema,
    nameFileOpen: !!file, mapping, served,
  });
  const last = state ? Core.lastPrint(state.printLog, order.sessionId, date) : null;
  const changed = state ? Core.changedAfterPrint(order, state.printLog, date) : false;
  const renamed = Core.editedAfterPrint(mapping, last);
  const paper = state ? Core.needsPaperCheck(date, state.meta.logLostOn) : false;
  const trial = Core.trialNote();
  const crit = order.printJson && order.printJson.critical;
  const twin = Core.twinLabel(order.twinSuffix, order.multiplesCount);
  const [typedDate, setTypedDate] = React.useState("");
  const prepared = typedDate || Core.wardToday();
  const preparedOk = Core.preparedDateOk(prepared);
  return (
    <li className={"order" + (changed ? " order-changed" : "")} data-session={order.sessionId}>
      <div className="order-head">
        <strong className="bed">{Core.bedText(order.bed) || "ไม่มีเตียง"}</strong>
        <span className="id">{order.sessionId}</span>
        {twin && <span className="twin">{twin}</span>}
        {order.revision > 1 && <span className="tag">ฉบับ {order.revision}</span>}
        <span className="who">{mapping ? <><strong>{mapping.name}</strong> · {mapping.an}</> : <span className="muted">ยังไม่ได้ใส่ชื่อ</span>}</span>
      </div>
      <p className="muted order-facts">
        BW {order.bw} g · DOL {order.dol}
        {order.printJson && <> · น้ำหนักที่ใช้คำนวณ {order.printJson.dosingWeightKg} kg</>}
        {/* Who submitted a submitted order, not a nurse who added only I/O after it
            (P1, stakeholder walk 2026-11-07: gas-backend.gs pharmacyOrders). */}
        {order.prescriber && <> · {order.status === "draft" ? "บันทึกโดย" : "Submit โดย"} {order.prescriber}</>}
        {order.submittedAt && <> · Submit {Core.wardTime(order.submittedAt)}</>}
      </p>
      {crit && (
        <div className="crit" role="note">
          <strong>ค่าวิกฤตที่หมอยืนยัน:</strong> {crit.alerts.join(", ")}
          <div>เหตุผล: {crit.reason}</div>
        </div>
      )}
      {changed && <p className="warn">หมอแก้ order หลังพิมพ์ → ฉบับ {order.revision}</p>}
      {renamed && <p className="warn renamed">แก้ชื่อหรือ AN หลังพิมพ์ ถุงที่พิมพ์ไปยังมีชื่อหรือ AN เดิม กดพิมพ์ซ้ำ</p>}
      {paper && !last && <p className="warn">เทียบกับ order กระดาษก่อน ไฟล์ชื่อเริ่มใหม่ จึงไม่รู้ว่าพิมพ์ไปแล้วหรือยัง</p>}
      {last && !changed && <p className="muted">พิมพ์แล้ว{last.trial ? " (แผ่นทดลอง)" : ""} {Core.wardTime(last.at)} โดย {last.by}</p>}
      {!changed && Core.trialReprintDue(last) && <p className="warn">ที่พิมพ์ไปเป็นแผ่นทดลอง กดพิมพ์ซ้ำเพื่อได้สติกเกอร์จริง</p>}
      {reasons.length === 0 && trial && <p className="warn trial-note">{trial}</p>}
      {reasons.length > 0 && (
        <ul className="reasons">{reasons.map((r) => <li key={r}>{r}</li>)}</ul>
      )}
      <div className="row order-actions">
        {file && <button onClick={() => onMap(order)}>{mapping ? "แก้ชื่อ / AN" : "ใส่ชื่อ / AN"}</button>}
        {reasons.length === 0 && (
          <>
            <label className="inline">วันที่เตรียม TPN
              <input type="date" value={prepared} onChange={(e) => setTypedDate(e.target.value)} />
            </label>
            <button className="primary" disabled={busy || !preparedOk} onClick={() => onPrint(order, prepared)}>
              {last && !changed ? "พิมพ์ซ้ำ" : "พิมพ์สติกเกอร์"}
            </button>
          </>
        )}
      </div>
    </li>
  );
}

// The sheet and each of its parts hold their content without clipping any of it.
function sheetOverflows() {
  const sheet = document.getElementById("sticker-sheet");
  if (!sheet) return true;
  return [sheet, ...sheet.querySelectorAll(".part")].some((e) => e.scrollHeight > e.clientHeight + 1);
}

// ── The three stickers. `Fig` marks a printJson string, `Lbl` a fixed label; the
//    harness checks that nothing else on the sheet holds a number. ──
const Fig = ({ of, children }) => <span className="fig" data-fig={of}>{children}</span>;
const Lbl = ({ children }) => <span className="lbl" data-lbl="">{children}</span>;
// The weight's unit on the worksheet: a fixed label, printed regular like the weight (Pp, 2026-12-01).
// "ml" stays bold with its figure (Pp, 2026-12-01, after first asking for it regular).
const Unit = ({ children }) => <span className="lbl unit-lbl" data-lbl="">{children}</span>;

// Across each part of a trial sheet (blank fixed lines, design D18), so no part passes for a real one.
const TrialMark = () => <div className="trial-mark" data-trial="">{Core.PN_TRIAL.mark}</div>;

// One column of the worksheet's stocks: name, figure, unit ("ml", as the unit's mock-up writes
// it). Prints nothing when it has no row. A gap follows D50W and the amino acid, before the
// electrolytes, as on the mock-up (2026-12-01).
const BASE_KEYS = ["d50w", ...Core.AMINO_ROWS.map(([k]) => k)];
// Glycophos and KCl are indented, KCl further, as on the mock-up (Pp, 2026-12-01: "ย่อหน้ามาแบบตัวอย่าง").
const INDENT = { glycophos: "indent-1", kcl: "indent-2" };
function StockTable({ rows, className }) {
  if (!rows.length) return null;
  return (
    <table className={className}>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r.key} className={BASE_KEYS.includes(r.key) && rows[i + 1] && !BASE_KEYS.includes(rows[i + 1].key) ? "group-end" : undefined}>
            <td className={"name" + (INDENT[r.key] ? " " + INDENT[r.key] : "")}><Lbl>{r.label}</Lbl></td>
            <td className="num"><Fig of={"stockMl." + r.key}>{r.value}</Fig></td>
            <td className="unit"><Lbl>ml</Lbl></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function StickerSheet({ model: m, step }) {
  const left = m.stock.filter((r) => !r.side);
  return (
    <div className="sheet" id="sticker-sheet">
      <section className={"part part-worksheet" + (m.trial ? " part-trial" : "")}>
        {m.trial && <TrialMark />}
        {/* The unit's mock-up of 2026-12-01 (TPN unit through Pp): name, ward, AN, TPN date
            and NeoFeed ID on the first line; Prepare vol. first on the second; no tick boxes;
            SWI and the trace elements in a right column; 14 pt. The head and facts lines are
            regular weight; Prepare vol., the stocks and SWI bold, with their "ml" (Pp,
            2026-12-01). AN and the ID
            stay so the room can check the bag against the paper order (2026-11-19). */}
        <div className="part-head">
          <span className="big-name" data-mapped="name">{m.name}</span>
          <span data-mapped="ward">{m.ward}</span>
          <span><Lbl>AN</Lbl> <span data-mapped="an">{m.an}</span></span>
          <span data-date="">{m.orderDate}</span>
          <span><Lbl>ID</Lbl> <span data-mapped="id">{m.sessionId}</span></span>
        </div>
        <div className="facts-line">
          <span className="prepared"><Lbl>Prepare vol.</Lbl> <Fig of="preparedMl">{m.preparedMl}</Fig> <Lbl>ml</Lbl></span>
          <span><Lbl>bw</Lbl> <Fig of="dosingWeightKg">{m.dosingWeightKg}</Fig> <Unit>kg</Unit></span>
          <span><Lbl>Factor</Lbl> <Fig of="factor">{m.factor}</Fig></span>
          <span><Lbl>DOL</Lbl> <Fig of="dol">{m.dol}</Fig></span>
        </div>
        <div className="worksheet-body">
          {/* Zero rows left off (Core.zeroMl), each figure right beside its name (2026-11-19).
              14 pt; a sheet that does not fit steps the left column to 12 pt (`dense`), then
              10.5 pt (`denser`), before the print is refused (Room's print effect). */}
          <StockTable rows={left} className={"stock" + (step >= 2 ? " dense denser" : step >= 1 ? " dense" : "")} />
          <div className="ws-side">
            <div className="wfi">
              <Lbl>SWI</Lbl> <Fig of="stockMl.wfi">{m.wfiMl}</Fig> <Lbl>ml</Lbl>
            </div>
            <StockTable rows={m.stock.filter((r) => r.side)} className="stock stock-side" />
          </div>
        </div>
      </section>

      <section className={"part part-label" + (m.trial ? " part-trial" : "")}>
        {m.trial && <TrialMark />}
        <div className="fixed-line heading" data-fixed="">{m.heading}</div>
        <div className="big-name" data-mapped="name">{m.name}</div>
        <div className="an-line">
          <span><Lbl>AN</Lbl> <span data-mapped="an">{m.an}</span></span>
          <span><Lbl>NeoFeed ID</Lbl> <span data-mapped="id">{m.sessionId}</span></span>
        </div>
        <div className="facts-line">
          <span><Lbl>DOL</Lbl> <Fig of="dol">{m.dol}</Fig></span>
          <span><Lbl>Ward</Lbl> <span data-mapped="ward">{m.ward}</span></span>
          <span><Lbl>Order date</Lbl> <span data-date="">{m.orderDate}</span></span>
          <span><Lbl>เวลาที่เริ่มให้</Lbl> ____________</span>
        </div>
        <div className="facts-line">
          <span><Lbl>Delivered</Lbl> <Fig of="deliveredMl">{m.deliveredMl}</Fig> <Lbl>mL</Lbl></span>
          <span><Lbl>Dead space</Lbl> <Fig of="deadMl">{m.deadMl}</Fig> <Lbl>mL</Lbl></span>
          <span className="prepared"><Lbl>Prepared</Lbl> <Fig of="preparedMl">{m.preparedMl}</Fig> <Lbl>mL</Lbl></span>
        </div>
        <div className="amounts">
          <span><Lbl>Dextrose</Lbl> <Fig of="delivered.dextrosePct">{m.dextrosePct}</Fig> <Lbl>%</Lbl> <Fig of="delivered.dextroseG">{m.dextroseG}</Fig> <Lbl>g</Lbl></span>
          <span><Lbl>Amino acid</Lbl> <Fig of="delivered.aminoAcidPct">{m.aminoAcidPct}</Fig> <Lbl>%</Lbl></span>
          {m.amino.map((r) => (
            <span key={r.key}><Lbl>{r.label}</Lbl> <Fig of={"delivered.aminoAcidG." + r.key}>{r.value}</Fig> <Lbl>g</Lbl></span>
          ))}
          {m.delivered.map((r) => (
            <span key={r.key}><Lbl>{r.label}</Lbl> <Fig of={"delivered." + r.key}>{r.value}</Fig> <Lbl>{r.unit}</Lbl></span>
          ))}
          <span><Lbl>Osmolarity</Lbl> <Fig of="delivered.osmolarity">{m.osmolarity}</Fig> <Lbl>mOsm/L</Lbl></span>
          <span><Lbl>Calories</Lbl> <Fig of="delivered.kcal">{m.kcal}</Fig> <Lbl>kcal</Lbl></span>
        </div>
        <div className="facts-line">
          <span><Lbl>วันที่ผลิต</Lbl> <span data-date="">{m.preparedDate}</span></span>
          <span className="fixed-line" data-fixed="">{m.storage}</span>
          <span className="fixed-line" data-fixed="">{m.extension}</span>
        </div>
      </section>

      <section className={"part part-bag" + (m.trial ? " part-trial" : "")}>
        {m.trial && <TrialMark />}
        <div className="bag-name" data-mapped="name">{m.name}</div>
        <div className="bag-ward" data-mapped="ward">{m.ward}</div>
        <div className="facts-line">
          <span><Lbl>AN</Lbl> <span data-mapped="an">{m.an}</span></span>
          <span><Lbl>Date</Lbl> <span data-date="">{m.orderDate}</span></span>
          <span><Lbl>NeoFeed ID</Lbl> <span data-mapped="id">{m.sessionId}</span></span>
        </div>
      </section>
    </div>
  );
}

// ── The room's screen ────────────────────────────────────────
function Room({ user, store, onLogout, onExpired, onMustChange, onChangePassword }) {
  const win = Core.dateWindow();
  const [date, setDate] = React.useState(win.today);
  const [reply, setReply] = React.useState(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [file, setFile] = React.useState(null);
  const [, bump] = React.useReducer((n) => n + 1, 0);
  const [mappingFor, setMappingFor] = React.useState(null);
  const [namesOpen, setNamesOpen] = React.useState(false);
  const [printJob, setPrintJob] = React.useState(null);
  const [busy, setBusy] = React.useState(false);

  // One read of pharmacyOrders. On open and on a person's press only (design D8):
  // each call adds an Audit_Log row and reads two tabs uncached. The served version
  // file comes with it (2026-11-17): a page left open across a release judged every
  // new order against its old versions and told the room to ask the doctor for another
  // Submit, which could not help. `served` is the versions the host serves now, or null
  // when the file could not be read; the rows judge each order against it
  // (Core.printReasons). `stale`: it was read, and this page is not on it. A file it
  // cannot read leaves the list as it was, and Print still refuses (printOrder).
  const fetchDay = React.useCallback(async (day) => {
    const [r, servedText] = await Promise.all([
      gas({ action: "pharmacyOrders", token: user.token, date: day }),
      servedVersionText(),
    ]);
    if (r.error === "Unauthorized") { onExpired(); return null; }
    if (r.error === "PasswordChangeRequired") { onMustChange(); return null; }
    if (r.error === "Forbidden") { onExpired("บัญชีนี้ไม่มีสิทธิ์ใช้หน้าห้อง TPN"); return null; }
    if (!r.ok) throw new Error(String(r.error || "โหลด order ไม่สำเร็จ"));
    const served = Core.versionsOf(servedText);
    const stale = !!served && !Core.versionsMatch(servedText, VERSIONS);
    const next = { date: day, counts: r.counts, orders: Core.currentOrders(r.orders), loadedAt: Date.now(), served, stale };
    setReply(next);
    return next;
  }, [user.token]);

  const load = React.useCallback(async (day) => {
    setLoading(true); setError("");
    try { await fetchDay(day); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, [fetchDay]);

  React.useEffect(() => { load(date); }, []);

  // An infant the orders mention is still on TPN: keep it out of the 30-day purge.
  // Only a change writes, so a refresh does not rewrite the file.
  React.useEffect(() => {
    if (!file || !reply) return;
    const ids = reply.orders.map((o) => o.sessionId);
    const probe = JSON.parse(JSON.stringify(file.state));
    if (!NameStore.touchSeen(probe, ids, reply.date)) return;
    file.save((s) => NameStore.touchSeen(s, ids, reply.date)).then(bump).catch((err) => setError(err.message));
  }, [file, reply]);

  // Once the sheet is laid out and its font is ready: measure it, log it, print it. The
  // sheet hides what overflows, so a sheet that does not fit is refused here and never
  // printed with its bag label cut off. Before refusing, the worksheet's left column steps
  // down, 14 → 12 → 10.5 pt (`printJob.step`), measured, not counted: a long name that wraps
  // takes a row's height (Vera on the 2026-12-01 worksheet). The log goes before the print: a print the log
  // missed is the one the warning cannot see. The sheet leaves the page after the dialog
  // closes, so no name stays in the DOM for nothing.
  React.useEffect(() => {
    if (!printJob) return;
    let live = true;
    const done = () => { if (live) setPrintJob(null); };
    window.addEventListener("afterprint", done);
    const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    ready.then(async () => {
      if (!live) return;
      if (sheetOverflows()) {
        const step = printJob.step || 0;
        if (step < 2) { setPrintJob({ ...printJob, step: step + 1 }); return; }
        setError("ที่ว่างบนแผ่นสติกเกอร์ไม่พอ ชื่อหรือข้อความยาวเกินไป ย่อชื่อแล้วลองใหม่");
        setPrintJob(null);
        return;
      }
      await file.save((s) => NameStore.logPrint(s, printJob.entry));
      bump();
      if (live) window.print();
    }).catch((err) => { setError(err.message); setPrintJob(null); });
    return () => { live = false; window.removeEventListener("afterprint", done); };
  }, [printJob]);

  const who = user.name || user.email;

  const saveMapping = async (values) => {
    const order = mappingFor;
    // บันทึก with nothing changed writes nothing: a new edit time would flag a printed bag
    // as carrying an old name (editedAfterPrint) and add a history line that says nothing.
    const had = file.state.infants[order.sessionId];
    if (had && had.name === values.name && had.an === values.an) { setMappingFor(null); return; }
    // An edit from the names page is not a sighting in an order (Core.mappingSeenOn).
    const seenOn = Core.mappingSeenOn(had, order.fromList, reply && reply.date);
    await file.save((s) => NameStore.mapInfant(s, order.sessionId, values, who, new Date().toISOString(), seenOn));
    setMappingFor(null);
    bump();
  };

  const printOrder = async (order, preparedDate) => {
    setBusy(true); setError("");
    try {
      // A tab left open across a release still holds the old versions.
      const served = await servedVersionText();
      if (served === null) { setError("เช็กรุ่นของหน้านี้ไม่ได้ ลองใหม่อีกครั้ง"); return; }
      if (!Core.versionsMatch(served, VERSIONS)) { setError("NeoFeed ออกรุ่นใหม่แล้ว โหลดหน้านี้ใหม่ก่อนพิมพ์"); return; }
      // Read once more: the list may be minutes old (spec, "Checked again just before printing").
      const fresh = await fetchDay(reply.date);
      if (!fresh) return;
      const check = Core.recheck(order, fresh.orders);
      if (check.refuse) { setError(check.refuse); return; }
      const mapping = file.state.infants[order.sessionId];
      const reasons = Core.printReasons(check.order, {
        date: fresh.date, constantsVersion: VERSIONS.constantsVersion, stickerSchema: VERSIONS.stickerSchema,
        nameFileOpen: true, mapping, served: fresh.served || null,
      });
      if (reasons.length) { setError(reasons.join(" · ")); return; }
      setPrintJob({
        model: Core.stickerModel(check.order, mapping, preparedDate),
        entry: {
          sessionId: order.sessionId, date: fresh.date, entryId: check.order.entryId,
          revision: check.order.revision, preparedDate, by: who, at: new Date().toISOString(),
          trial: !Core.fixedLinesReady(),
          // The mapping this sticker printed, by its own time: Core.editedAfterPrint.
          mappingAt: mapping.at,
        },
      });
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const dateOk = Core.isRealDate(date) && date >= win.min && date <= win.max;
  const orders = reply ? reply.orders : [];
  // The counts at the top add up the ward headings, from the same list: the server counts
  // every row it sends, but the list keeps one per infant (currentOrders), so its numbers
  // could disagree with the headings below them (Vera, 2026-11-14).
  const wards = Core.ordersByWard(orders);
  const total = (k) => wards.reduce((n, w) => n + w[k].length, 0);
  const gone = reply && file ? Core.goneAfterPrint(orders, file.state.printLog, reply.date) : [];
  const count = file ? Object.keys(file.state.infants).length : 0;
  const backToDraft = reply && file ? Core.draftAfterPrint(orders, file.state.printLog, reply.date) : [];
  const rowProps = reply ? { date: reply.date, file, onMap: setMappingFor, onPrint: printOrder, busy: busy || !!printJob, served: reply.served || null } : null;

  return (
    <>
      <div className="screen">
        <header className="top">
          <h1>ห้อง TPN</h1>
          <div className="row">
            {file && <button onClick={() => setNamesOpen(true)}>รายชื่อทั้งหมด</button>}
            {user.authMethod !== "google" && <button onClick={onChangePassword}>เปลี่ยนรหัสผ่าน</button>}
            <button onClick={onLogout}>ออกจากระบบ</button>
          </div>
        </header>
        <p className="status-line" role="status">
          ชื่อในไฟล์ {count} คน · {file ? `ไฟล์เปิดอยู่ · โฟลเดอร์ ${file.folderName}` : "ไฟล์ชื่อยังไม่เปิด"} · เข้าระบบ {who}
        </p>
        {!file && <NameFilePanel store={store} onOpen={setFile} />}
        <section className="controls">
          <label className="inline">วันที่
            <input type="date" value={date} min={win.min} max={win.max}
              onChange={(e) => {
                const d = e.target.value;
                setDate(d);
                if (Core.isRealDate(d) && d >= win.min && d <= win.max) load(d);
              }} />
          </label>
          <button onClick={() => load(date)} disabled={loading || !dateOk}>{loading ? "กำลังโหลด…" : "รีเฟรช"}</button>
          {reply && (
            <div className="counts">
              <span><strong>{total("submitted")}</strong> Submit แล้ว</span>
              <span><strong>{total("drafts")}</strong> ฉบับร่าง</span>
              {/* No count of infants on the unit: the room works from orders (Pp, 2026-11-14). */}
              <span className="muted">โหลดเมื่อ {Core.wardTime(null, reply.loadedAt)}</span>
            </div>
          )}
        </section>
        {!dateOk && <p className="bad" role="alert">เลือกได้ตั้งแต่ {Core.buddhistDate(win.min)} ถึง {Core.buddhistDate(win.max)}</p>}
        {reply && reply.date !== date && dateOk && !loading && <p className="note">รายการด้านล่างเป็นของวันที่ {Core.buddhistDate(reply.date)}</p>}
        {error && <p className="bad" role="alert">{error}</p>}
        {reply && reply.stale && (
          <p className="bad stale-page" role="alert">
            NeoFeed ออกรุ่นใหม่แล้ว แต่หน้านี้ยังเป็นรุ่นเก่า กดโหลดหน้านี้ใหม่ก่อนเช็กรายการ โหลดแล้วต้องเปิดไฟล์ชื่ออีกครั้ง
            {" "}<button onClick={() => window.location.reload()}>โหลดหน้านี้ใหม่</button>
          </p>
        )}
        {gone.map((p) => (
          <p key={p.sessionId} className="warn gone" data-gone={p.sessionId}>
            {p.sessionId}: พิมพ์แล้ว แต่ถูกลบใน NeoFeed — อย่าใช้ถุงนี้
          </p>
        ))}
        {backToDraft.map((o) => (
          <p key={o.sessionId} className="warn">
            {o.sessionId}: พิมพ์แล้ว แต่ order เปลี่ยนเป็นฉบับร่าง อย่าใช้ถุงนี้จนกว่าหมอจะ Submit ฉบับใหม่
          </p>
        ))}
        {reply && wards.map((w) => (
          <section key={w.key} className="ward" data-ward={w.key} aria-label={w.label}>
            <h2 className="ward-head">
              {w.label}
              <span className="ward-counts">Submit แล้ว {w.submitted.length} · ฉบับร่าง {w.drafts.length}</span>
            </h2>
            {w.submitted.length === 0 && <p className="muted">ยังไม่มี order ที่ Submit แล้ว</p>}
            {w.submitted.length > 0 && (
              <ul className="orders">
                {w.submitted.map((o) => <OrderRow key={o.entryId || o.sessionId} order={o} {...rowProps} />)}
              </ul>
            )}
            {w.drafts.length > 0 && (
              <details className="drafts">
                <summary>ฉบับร่าง {w.drafts.length} รายการ</summary>
                <ul className="orders">
                  {w.drafts.map((o) => <OrderRow key={o.entryId || o.sessionId} order={o} {...rowProps} />)}
                </ul>
              </details>
            )}
          </section>
        ))}
        <Contacts />
      </div>
      {namesOpen && file && (
        <NamesPage infants={file.state.infants} printLog={file.state.printLog} onClose={() => setNamesOpen(false)}
          onEdit={(sessionId) => setMappingFor({ sessionId, fromList: true })} />
      )}
      {mappingFor && file && (
        <MappingDialog order={mappingFor} infants={file.state.infants} onSave={saveMapping} onClose={() => setMappingFor(null)} />
      )}
      {printJob && <StickerSheet model={printJob.model} step={printJob.step || 0} />}
    </>
  );
}

// ── The page ─────────────────────────────────────────────────
function TpnRoomApp({ store, googleReturn }) {
  const [user, setUser] = React.useState(readSession);
  const [notice, setNotice] = React.useState("");
  const [changing, setChanging] = React.useState(false);

  const signIn = (u) => { writeSession(u); setUser(u); setNotice(""); };
  const signOut = (why) => {
    clearSession();
    setUser(null);
    setChanging(false);
    setNotice(why || "");
  };
  const logout = () => {
    if (user) gas({ action: "logout", token: user.token }, { keepalive: true }).catch(() => {});
    signOut();
  };

  // The ward's rule (2026-09-17): 30 minutes with no real input signs out.
  React.useEffect(() => {
    if (!user) return;
    let lastInput = Date.now();
    const mark = () => { lastInput = Date.now(); };
    window.addEventListener("pointerdown", mark);
    window.addEventListener("keydown", mark);
    const tick = setInterval(() => {
      if (Date.now() - lastInput > IDLE_LOGOUT_MS) {
        gas({ action: "logout", token: user.token }).catch(() => {});
        signOut("ไม่ได้ใช้งาน 30 นาที ออกจากระบบแล้ว");
      }
    }, 60000);
    return () => { clearInterval(tick); window.removeEventListener("pointerdown", mark); window.removeEventListener("keydown", mark); };
  }, [user && user.token]);

  if (!user) return <SignIn onUser={signIn} notice={notice} googleReturn={googleReturn} />;
  if (user.mustChangePassword || changing) {
    return (
      <ChangePassword
        user={user}
        forced={!!user.mustChangePassword}
        onLogout={logout}
        onCancel={() => setChanging(false)}
        onDone={(token) => { signIn({ ...user, token, mustChangePassword: false }); setChanging(false); }}
      />
    );
  }
  return (
    <Room
      user={user}
      store={store}
      onLogout={logout}
      onExpired={(why) => signOut(why || "หมดเวลาเข้าสู่ระบบ เข้าใหม่อีกครั้ง")}
      onMustChange={() => signIn({ ...user, mustChangePassword: true })}
      onChangePassword={() => setChanging(true)}
    />
  );
}

// ── Start. On *.github.io, which every Pages site in the org shares, the page leaves
//    before it touches any storage: Pages sends no CSP, and IndexedDB there is
//    readable by every sibling site. boot.js has already started the redirect for
//    this org's host; this stops the page itself from running under it. ──
(function start() {
  if (/\.github\.io\.?$/i.test(window.location.hostname)) {
    window.location.replace("moved.html");
    return;
  }
  const mount = document.getElementById("root");
  if (!GAS_URL || !window.crypto || !window.crypto.subtle) {
    mount.textContent = "หน้านี้เปิดบนที่อยู่นี้ไม่ได้ ใช้ลิงก์ของ NeoFeed";
    return;
  }
  const store = NameStore.createStore({
    subtle: window.crypto.subtle,
    randomBytes: (n) => window.crypto.getRandomValues(new Uint8Array(n)),
    kv: NameStore.browserKv(window.indexedDB),
    today: () => Core.wardToday(),
  });
  // Read before the first render, so the token leaves the address bar at once.
  const googleReturn = takeGoogleReturn();
  ReactDOM.createRoot(mount).render(<TpnRoomApp store={store} googleReturn={googleReturn} />);
})();
