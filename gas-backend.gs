// ============================================================
// NeoFeed V2 — Google Apps Script backend
// Hybrid auth:
//   • Gmail / Google Workspace → Google Sign-In JWT (no password)
//   • Any other email           → SHA-256 password + session token
// Both paths issue a session token: a CacheService entry (6 h sliding TTL — the
// max CacheService.put() allows; see SESSION_TTL_SECONDS below) backed by one
// durable Script Property per user, under an absolute 3-day cap from issue
// (SESSION_MAX_AGE_MS, 2026-12-18) and one active device per account.
// ============================================================
// Setup:
//   1. Create a Google Sheet, create/find the OAuth Client ID for Google
//      Sign-In, then run setConfig("<spreadsheetId>", "<clientId>") once
//      from the Apps Script editor — this writes both into Script
//      Properties instead of hardcoding them in source (see "Config" below).
//   2. Tabs auto-created: Patient_Registry, Daily_Log, Staff
//   3. Staff tab (A–H): email | role | name | active | password_hash | salt |
//      must_change_password | temp_password
//      Gmail/Workspace users: leave cols E–H blank (password not used)
//      Non-Gmail:   leave cols E–H blank when adding the row — the onEdit
//        trigger below (autoProvisionStaffPassword) generates a random
//        per-account temp password the moment the row is saved, sets
//        must_change_password=TRUE, and stamps the plaintext into col H
//        (temp_password) so whoever added the row can read it back and hand
//        it to the new staff member — see the comment above onEdit() for why
//        this replaced a single shared hardcoded default. login() reports
//        must_change_password back to the client, which forces the change-
//        password screen (can't be dismissed/skipped) before anything else
//        loads; a successful change clears both must_change_password and
//        temp_password. To set a specific password instead (no forced
//        change), run setInitialPassword("email","pwd") from the Apps
//        Script editor.
//   4. Deploy → Web app · Execute as: Me · Access: Anyone
//   5. Copy URL → NeoFeed.html window.NEOFEED_GAS_URL
//
// Patient_Registry (A–U): sessionId|name|initials|bw|ga|sex|dob|admissionDate|
//   twinSuffix|status|currentBed|diagnosis|weights|lengths|hcs|bedHistory|statusDate|
//   multiplesCount (R, added 2026-08-14 — 2/3/4, disambiguates twinSuffix's
//   A–D: "A" alone doesn't say whether the set is twins or triplets) |
//   pnIndication|liverDysfunction|renalDysfunction (S–U, added 2026-11-05)
// Daily_Log (A–AM): ts|sessionId|dol|weight|fluid|gir|pro|kcal|na|k|ca|p|
//   enVolPerKg|route|status|submittedBy|suppMTV..suppFeType|
//   calcInputJson|entryId|lastModified|lastModifiedBy|ioInput|ioOutput|drainContent|
//   constantsVersion|appVersion
//   |published|publishedBy|revisionNumber|revisionOf|supersededAt|printJson
//   (printJson, AM since 2026-10-30: the TPN room's sticker figures, as
//   calculator.jsx computed them — see _printJsonField.)
//   (calcInputJson = raw Calculator inputs, JSON — lets an entry be reopened
//   and edited exactly as entered, from any device, not just the one that
//   created it. entryId is the stable key updateDailyNutrition() matches on;
//   lastModified/lastModifiedBy back the optimistic-concurrency check there.
//   ioInput/ioOutput/drainContent (AC–AE) are the Calculator's Intake/Output
//   card, mL/day as entered — per-kg/day is re-derived client-side, never stored.)
// Staff (A–H): email | role | name | active | password_hash | salt |
//   must_change_password | temp_password
//   (must_change_password/temp_password only ever hold a value for accounts
//   mid-provisioning — see autoProvisionStaffPassword below; both are blank
//   for a normal established account.)
// Audit_Log (A–D): ts | action | sessionId | actorEmail
//   (accountability trail for PDPA-relevant actions — registry reads,
//   erasures — since Apps Script's own execution log expires after 7 days)
// Nursing_Log (A–M, since 2026-09-24; created on the first nursing save):
//   ts|sessionId|ivInMl|enInMl|feedType|urineMl|drainMl|stoolCount|
//   entryId|enteredBy|lastModified|lastModifiedBy|appVersion
//   (the nurses' daily Intake/Output totals, one row per patient per date —
//   see NURSING_HEADERS and docs/NURSING_FORM_SPEC.md)
// Usage_Log (A–D, NF-02; created on the first completed calculation):
//   ts|week|ward|type
//   (one row per TPN/EN order first saved as submitted, and no patient field —
//   see "Product metric NF-02" near the end of this file)
// Calc_Check_Log (A–E, since 2026-12-30; created on the first submitted order):
//   day|constantsVersion|result|count|fields
//   (whether the backend's own calculation gives an order's figures, and no
//   patient field — see "Calculation check" near the end of this file)
//
// PDPA lawful basis: Section 26(6) medical necessity + professional confidentiality
// ============================================================

// ── Config (Script Properties, not source) ────────────────────
// SPREADSHEET_ID/CLIENT_ID used to be hardcoded literals here, which meant
// anyone with read access to this file — e.g. this git repo — could read
// them straight out of source history. Moved to Script Properties (Apps
// Script editor → Project Settings → Script Properties), which are never
// synced by `clasp push`/git.
//
// Note on CLIENT_ID specifically: it's unavoidably public regardless — it's
// also inline in NeoFeed.html/index.html's window.NEOFEED_CLIENT_ID, since
// Google Identity Services needs it client-side, and OAuth web client IDs
// aren't secrets by design (Google's own docs say so). Moving it here is
// config hygiene / single source of truth, not secrecy.
// SPREADSHEET_ID is the one that actually benefits: it's an internal
// pointer to the document holding patient data, with no legitimate reason
// to sit in source/git history.
//
// One-time setup: run setConfig("<spreadsheetId>", "<clientId>") from the
// Apps Script editor (Run ▸ setConfig), or set both properties directly via
// Project Settings → Script Properties. Do not commit real values here.
function setConfig(spreadsheetId, clientId) {
  var props = PropertiesService.getScriptProperties();
  if (spreadsheetId) props.setProperty("SPREADSHEET_ID", spreadsheetId);
  if (clientId) props.setProperty("CLIENT_ID", clientId);
  Logger.log("Config saved to Script Properties.");
}
function _cfg(key) {
  var val = PropertiesService.getScriptProperties().getProperty(key);
  if (!val) throw new Error("Missing Script Property '" + key + "' — run setConfig(...) from the Apps Script editor first.");
  return val;
}
function SPREADSHEET_ID_() { return _cfg("SPREADSHEET_ID"); }
function CLIENT_ID_() { return _cfg("CLIENT_ID"); }

// ── One spreadsheet handle per request (login speed, 2026-09-24) ──────────
// Each SpreadsheetApp.openById is a round trip to the Sheets service, and one
// sign-in used to make four or five of them. They were the Staff read, the
// login's Audit_Log append, the sync's own open, the token check's Staff re-read
// and the sync's audit append. Inside a doPost request, every reader now shares
// one handle. doPost opens the scope and closes it in its `finally`, so a
// handle never outlives its request. Outside a request (an editor-run function,
// a trigger), _book() opens the file exactly as before.
var _requestBook = null;
var _inRequest = false;
function _book() {
  if (!_inRequest) return SpreadsheetApp.openById(SPREADSHEET_ID_());
  if (!_requestBook) _requestBook = SpreadsheetApp.openById(SPREADSHEET_ID_());
  return _requestBook;
}
function _beginRequest() { _requestBook = null; _inRequest = true; }
function _endRequest() { _requestBook = null; _inRequest = false; }

// ── Request timing (login speed, 2026-09-24) ────────────────────────────────
// Per-phase milliseconds for a sign-in and a sync, written as one JSON line
// to the execution log (Apps Script ▸ Executions), so where the time goes can
// be read instead of guessed. The line holds only milliseconds, a cache
// hit/miss and a character count. It never holds an email, a sessionId or a
// patient value.
function _timer() {
  var t0 = Date.now(), last = t0, ms = {};
  return {
    lap: function (phase) { var now = Date.now(); ms[phase] = (ms[phase] || 0) + (now - last); last = now; },
    total: function () { return Date.now() - t0; },
    log: function (action, extra) {
      var line = { timing: action, totalMs: Date.now() - t0, ms: ms };
      for (var k in (extra || {})) if (Object.prototype.hasOwnProperty.call(extra, k)) line[k] = extra[k];
      Logger.log(JSON.stringify(line));
    }
  };
}

// ── Nursing I/O go-live switch (UX roadmap #4) ─────────────────
// OFF unless the Script Property NURSING_LOG_ENABLED is exactly "true". Set it
// (Project Settings → Script Properties) only once the DPO has signed off the
// nursing form's PDPA review (docs/NURSING_FORM_SPEC.md § 6, decision D7) AND
// the frontend that carries the I/O card is released. Off, this backend
// behaves exactly as the one before the nursing form: the sync carries no
// `nursing`, the three nursing actions refuse (NotEnabled), and a nurse still
// saves orders — so deploying this code, e.g. with an unrelated backend fix,
// switches nothing on. On, the frontend sees `nursing` in the sync and moves
// nurses to the I/O card and a compute-only Calculator on the same sync as
// the server starts refusing a nurse's order write (D5). Deleting the
// property (or any value but "true") switches it back off within one sync.
// Read per request: nothing to redeploy either way. Never throws — a
// Properties outage reads as OFF, the behaviour this backend had before.
function _nursingEnabled() {
  try {
    return PropertiesService.getScriptProperties().getProperty("NURSING_LOG_ENABLED") === "true";
  } catch (e) {
    return false;
  }
}
var NURSING_NOT_ENABLED = { error: "ยังไม่เปิดใช้บันทึก I/O ของพยาบาล — ใช้ Calculator ตามเดิม", code: "NotEnabled" };

// ── Google ID token verifier (for Gmail/Workspace Sign-In path) ─
// SECURITY: the old implementation only base64-decoded the JWT payload and
// never checked the signature (3rd segment) or audience — anyone could POST
// a hand-crafted, unsigned "token" with any staff email + email_verified:true
// and log in as that user, admin included. Apps Script has no native
// RSA/JWKS verification, so we delegate signature + expiry validation to
// Google's tokeninfo endpoint (Google's documented server-side fallback for
// environments without a JWT library: https://developers.google.com/identity/sign-in/web/backend-auth)
// and additionally check `aud` ourselves so a token minted for a *different*
// Google OAuth client can't be replayed against this app.
//
// A token Google has verified is kept, by its SHA-256, for what is left of its
// life (attack pass 2026-10-30, A3). A Google ID token lives an hour, and anyone
// can get one for this public client ID by signing in on the login page with
// their own Google account, so every replay used to spend one UrlFetchApp call
// from the daily quota each staff Google sign-in needs. What is kept is the
// signature check only: login Path A reads the Staff row and decides again on
// every call. A refusal or an outage is not kept. A retry after an outage has to
// reach Google, and keeping a refusal would gain nothing, since a made-up token can
// simply be a different one next time. That stream still costs one fetch each, and
// no throttle could tell it from a ward signing in.
function _knownGoogleToken(idToken) {
  try {
    var hit = _parseJson(CacheService.getScriptCache().get("gtok_" + _sha256Hex(idToken)), null);
    return hit && hit.email ? { email: hit.email, hd: hit.hd || "", reason: null } : null;
  } catch (e) { return null; }
}
function _keepGoogleToken(idToken, verified, exp) {
  try {
    var left = Math.floor(Number(exp) - Date.now() / 1000);
    if (left < 1) return;
    CacheService.getScriptCache().put("gtok_" + _sha256Hex(idToken),
      JSON.stringify({ email: verified.email, hd: verified.hd }), left);
  } catch (e) { Logger.log("Google token not kept: " + e.message); }
}
function verifyGoogleIdToken(idToken) {
  if (!idToken || typeof idToken !== "string") return { email: null, reason: "no token sent" };
  // CLIENT_ID_() throws if the CLIENT_ID Script Property was never set
  // (see setConfig() above) — a deployment/config problem, not a bad token.
  // Read it outside the try/catch below so that distinction isn't lost: a
  // missing config value used to get swallowed into the same "invalid
  // token" result as an actually-bad token, which sent users chasing their
  // Google account instead of the real fix (run setConfig(...)).
  var clientId = CLIENT_ID_();
  var known = _knownGoogleToken(idToken);
  if (known) return known;
  // `reason` is for Logger.log only — doPost never sends it to the caller any
  // more (2026-09-17 review, nits/UP-B14). It used to echo the whole tokeninfo
  // body, the token's aud AND the expected client ID to an unauthenticated
  // request. `unavailable` marks Google's side failing (5xx, network), which
  // the caller reports as "try again" rather than as a bad token.
  try {
    var resp = UrlFetchApp.fetch(
      "https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(idToken),
      { muteHttpExceptions: true }
    );
    var code = resp.getResponseCode();
    if (code >= 500) return { email: null, reason: "tokeninfo returned HTTP " + code, unavailable: true };
    if (code !== 200) return { email: null, reason: "tokeninfo returned HTTP " + code };
    var payload;
    try { payload = JSON.parse(resp.getContentText()); }
    catch (parseErr) { return { email: null, reason: "tokeninfo body is not JSON", unavailable: true }; }
    if (!payload || payload.aud !== clientId) return { email: null, reason: "aud mismatch" };
    if (payload.iss !== "https://accounts.google.com" && payload.iss !== "accounts.google.com") return { email: null, reason: "bad iss" };
    if (!payload.exp || Number(payload.exp) < Math.floor(Date.now() / 1000)) return { email: null, reason: "token expired" };
    if (payload.email_verified !== "true" && payload.email_verified !== true) return { email: null, reason: "email not verified" };
    if (!payload.email) return { email: null, reason: "no email in payload" };
    // `hd` is present only for a Google Workspace account (see GOOGLE_HD_ENFORCE).
    var verified = { email: payload.email, hd: payload.hd ? String(payload.hd) : "", reason: null };
    _keepGoogleToken(idToken, verified, payload.exp);
    return verified;
  } catch (e) { return { email: null, reason: "tokeninfo fetch failed: " + e.message, unavailable: true }; }
}

// ── Password hashing ──────────────────────────────────────────
// v1 (legacy): single-round SHA-256(password+salt) — fast to brute-force
// offline if the Staff sheet ever leaks. Kept only so existing hashes still
// verify; every successful v1 login transparently rehashes to v2 below.
function hashPwdLegacy(password, salt) {
  var raw = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    password + salt,
    Utilities.Charset.UTF_8
  );
  return raw.map(function(b) {
    return ("0" + (b & 0xff).toString(16)).slice(-2);
  }).join("");
}
// v2: HMAC-SHA256 stretched over many iterations (PBKDF2-style) — Apps
// Script has no native bcrypt/Argon2/PBKDF2, so this loop is the closest
// equivalent using Utilities.computeHmacSha256Signature. Iteration count is
// a deliberate latency/security tradeoff: high enough to matter offline,
// low enough to keep a login request well under Apps Script's timeout.
var HASH_V2_ITERATIONS = 3000;
function hashPwdV2(password, salt) {
  var data = String(password) + ":" + String(salt);
  for (var i = 0; i < HASH_V2_ITERATIONS; i++) {
    var raw = Utilities.computeHmacSha256Signature(data, salt);
    data = raw.map(function(b) { return ("0" + (b & 0xff).toString(16)).slice(-2); }).join("");
  }
  return "v2$" + data;
}
// Verifies against either format; tells the caller whether the stored hash
// is still on the legacy (weak) format so it can be upgraded in place.
function verifyPwd(password, salt, storedHash) {
  storedHash = String(storedHash || "");
  if (storedHash.indexOf("v2$") === 0) {
    return { ok: safeEqual(hashPwdV2(password, salt), storedHash), legacy: false };
  }
  return { ok: safeEqual(hashPwdLegacy(password, salt), storedHash), legacy: true };
}
// Constant-time string comparison — plain !== leaks timing info proportional
// to the number of matching leading characters, which (over enough attempts)
// can help an attacker guess a hash/password byte-by-byte.
function safeEqual(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= (a.charCodeAt(i) ^ b.charCodeAt(i));
  return diff === 0;
}

// ── Brute-force lockout (shared by login + changePassword) ──────
// Locks a key for LOCKOUT_MS after 5 failures; the counter self-clears once
// the cooldown elapses so a handful of typos can't permanently brick an
// account (earlier versions of the login-only check had exactly that bug —
// see git history). Used for both the login password check and
// changePassword's oldPassword check, since a valid session token (leaked,
// or a shared unlocked NICU workstation) would otherwise let someone brute
// force the account's real password via changePassword with no rate limit.
var LOCKOUT_MS = 15 * 60 * 1000;
// One answer for "no such staff email" and "wrong password" — see login Path B.
var LOGIN_FAILED_MSG = "email หรือรหัสผ่านไม่ถูกต้อง";
// New-password floor. Existing passwords keep working; this applies the next
// time one is changed. Mirrored in app.jsx's ChangePasswordModal.
var MIN_PASSWORD_LENGTH = 10;
// Upper bound too (2026-09-17 review, SEC-B11): matches login's 256 cap, so a
// password that can be set can always be typed back in.
var MAX_PASSWORD_LENGTH = 256;
var LOCKOUT_MAX_FAILS = 5;
// Counters live in one of two stores. A real account's counter is a Script
// Property ("props"), as before. An address that is NOT a password account —
// unknown, or a Google/Workspace staff row with no hash — is counted in
// CacheService ("cache") for the same 15 minutes instead (SEC-B8): it gets the
// same lockout answer as a real account, without letting an unauthenticated
// caller create one Script Property per address it invents (2026-09-11, B3).
function _lockoutRead(key, store) {
  return store === "cache"
    ? CacheService.getScriptCache().get(key)
    : PropertiesService.getScriptProperties().getProperty(key);
}
function _lockoutStatus(key, store) {
  var raw = (_lockoutRead(key, store) || "0:0").split(":");
  var fails = parseInt(raw[0]) || 0;
  var failAt = parseInt(raw[1]) || 0;
  var locked = fails >= LOCKOUT_MAX_FAILS && (Date.now() - failAt) < LOCKOUT_MS;
  if (fails >= LOCKOUT_MAX_FAILS && !locked) fails = 0; // cooldown elapsed — fresh start
  return { fails: fails, locked: locked };
}
function _recordFailure(key, fails, store) {
  var value = (fails + 1) + ":" + Date.now();
  if (store === "cache") CacheService.getScriptCache().put(key, value, Math.ceil(LOCKOUT_MS / 1000));
  else PropertiesService.getScriptProperties().setProperty(key, value);
}
function _clearLockout(key, store) {
  if (store === "cache") CacheService.getScriptCache().remove(key);
  else PropertiesService.getScriptProperties().deleteProperty(key);
}
// Counts the attempt BEFORE the password is checked (2026-09-17 review,
// SEC-B5). The old order — read the counter, spend ~1 s on the 3000-round
// hash, then write — let every request of a parallel burst read the same
// count before any of them wrote, so twenty simultaneous guesses registered as
// one. The read+write pair now runs under a SHORT script lock (property I/O
// only, never the hash), so at most LOCKOUT_MAX_FAILS guesses reach the hash
// per window however they are timed. A correct password clears the counter
// afterwards. Returns { locked, fails } where fails is the count including
// this attempt. Throws a "Busy" coded error if the lock is not free in time.
var LOCKOUT_LOCK_WAIT_MS = 5000;
function _beginPasswordAttempt(key, store) {
  var lock = LockService.getScriptLock();
  _waitLockOrBusy(lock, LOCKOUT_LOCK_WAIT_MS);
  try {
    var st = _lockoutStatus(key, store);
    if (st.locked) return { locked: true, fails: st.fails };
    _recordFailure(key, st.fails, store);
    return { locked: false, fails: st.fails + 1 };
  } finally {
    lock.releaseLock();
  }
}
// Key names carry a SHA-256 of the address, never the address.
function _loginFailKey(email)      { return "fail_" + _emailKeyHash(email); }
function _unknownLoginKey(email)   { return "lfail_" + _emailKeyHash(email); }
function _pwdChangeFailKey(email)  { return "pwdchg_fail_" + _emailKeyHash(email); }
// The pre-2026-09-17 key shape, only so a successful sign-in can delete a
// counter left behind under it (no stranded properties after the deploy).
function _legacyFailKey(prefix, email) {
  return prefix + String(email || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "_");
}

// ── Script lock with a contract-shaped timeout ─────────────────
// LockService.waitLock throws a raw English "Lock timeout" error, which the
// bedside saw as "บันทึกไม่สำเร็จ: Lock timeout: another process…". Every
// caller takes the lock BEFORE its first write, so a timeout here guarantees
// nothing was written — which is what makes the "Busy" answer safe to retry
// (2026-09-17 client contract; review UP-B5).
var BUSY_MSG = "มีผู้ใช้อื่นกำลังบันทึก — ลองใหม่อีกครั้ง";
function _waitLockOrBusy(lock, ms) {
  try {
    lock.waitLock(ms);
  } catch (e) {
    Logger.log("script lock not acquired in " + ms + " ms: " + e.message);
    throw _codedError(BUSY_MSG, "Busy", true);
  }
}

// ── Session epoch ────────────────────────────────────────────
// A per-user counter (in ScriptProperties, so it survives past the cache's
// 6h TTL) embedded into every token issued for that user. Bumping it
// (on password change) makes every previously-issued token for that user
// fail verifyToken() immediately, even though the token itself is still
// sitting unexpired in the cache — this is how we revoke sessions we can't
// otherwise enumerate (CacheService has no "list keys for user" op).
//
// Key shape changed 2026-09-17 (review, nits). The old key replaced every
// non-alphanumeric character with "_", so a.b@x and a_b@x shared ONE epoch —
// a password change on either signed the other out — and the key name was the
// address itself. The new key is a SHA-256 of the address.
//
// Migration, so the deploy invalidates nobody: a user with no new-shape key
// yet reads the old key's value (every token issued before the deploy carries
// that value). bumpUserEpoch writes BOTH keys, with a value above either,
// so a rollback to a version that only reads the old key still sees every
// revocation made after the deploy. The only residual old-key effect is the
// one it always had: a bump for a.b@x can sign out a_b@x until a_b@x has a
// new-shape key of their own — the fail-safe direction.
function _epochKey(email) {
  return "epoch2_" + _emailKeyHash(email);
}
function _legacyEpochKey(email) {
  return "epoch_" + String(email).trim().toLowerCase().replace(/[^a-z0-9]/g, "_");
}
function getUserEpoch(email) {
  var props = PropertiesService.getScriptProperties();
  var current = props.getProperty(_epochKey(email));
  if (current != null && current !== "") return current;
  return props.getProperty(_legacyEpochKey(email)) || "0";
}
// One active device per account (Pp, 2026-12-18). The epoch is "P" or "P.D":
// P is the password-change counter (bumpUserEpoch), D tags the latest sign-in.
// createSession bumps D, so every token issued earlier carries an older epoch and
// fails the SAME comparison verifyToken already makes on every request, cache hit
// or not: no extra Script Properties read. A mismatch in D alone, with the same
// P, is "SignedInElsewhere"; a different P stays a plain Unauthorized.
// D is a random tag, not a counter: two sign-ins that overlap cannot read the same
// value and write the same successor, so the later write wins and every other token
// mismatches.
function _epochParts(epoch) {
  var bits = String(epoch == null ? "0" : epoch).split(".");
  return { p: bits[0] || "0", d: bits[1] || "" };
}
// Every write to the epoch runs under the script lock (cold review, 2026-12-18): a
// sign-in's read-then-write of "P.tag" could otherwise land after a password
// change's bump and bring the old P back, undoing the revocation. Not re-entrant:
// a caller already inside this lock just runs.
var _epochLockHeld = false;
function _withEpochLock(fn) {
  if (_epochLockHeld) return fn();
  var lock = LockService.getScriptLock();
  _waitLockOrBusy(lock, 10000);
  _epochLockHeld = true;
  try { return fn(); }
  finally { _epochLockHeld = false; lock.releaseLock(); }
}
function bumpDeviceEpoch(email) {
  var parts = _epochParts(getUserEpoch(email));
  var next = parts.p + "." + Utilities.getUuid().replace(/-/g, "").slice(0, 12);
  PropertiesService.getScriptProperties().setProperty(_epochKey(email), next);
  return next;
}
function bumpUserEpoch(email) {
  return _withEpochLock(function () { return _bumpUserEpochLocked(email); });
}
function _bumpUserEpochLocked(email) {
  var props = PropertiesService.getScriptProperties();
  var seen = parseInt(getUserEpoch(email), 10) || 0;
  var legacy = parseInt(props.getProperty(_legacyEpochKey(email)) || "0", 10) || 0;
  var next = String(Math.max(seen, legacy) + 1);
  props.setProperty(_epochKey(email), next);
  props.setProperty(_legacyEpochKey(email), next);
  return next;
}

// ── Session token ─────────────────────────────────────────────
// Generates a UUID-style token, stores {email,role,name,epoch} in
// ScriptCache. CacheService.put() has a hard server-enforced cap of 21600s
// (6h) on expirationInSeconds — a value above that throws "Argument too
// large: expirationInSeconds" at call time. This used to be set to 43200
// (12h), which is over the cap: createSession() would throw on every login
// (both auth paths), and verifyToken()'s sliding-window refresh would throw
// on every authenticated request. 21600 is the real max achievable via
// CacheService alone; a longer TTL would need session state to live
// somewhere other than CacheService (e.g. PropertiesService, which has no
// TTL semantics and would need its own expiry bookkeeping).
var SESSION_TTL_SECONDS = 21600; // 6h — CacheService's documented max

// Absolute session lifetime, whatever the activity. Pp's decision 2026-12-18
// (it replaces the 12 h cap of 2026-09-17, SEC-B9): a sign-in lasts 3 days on the
// same device, with no idle logout, then a fresh login is asked. CacheService
// cannot hold a value past 6 h, so the session also has ONE durable record per
// user in Script Properties (see _saveSessionRecord): verifyToken reloads the
// session from it when the cache has let go. createSession stamps issuedAt;
// verifyToken refuses (and removes) a session older than this and answers
// { error: "Unauthorized", reason: "SessionMaxAge" }. A session issued before
// this deploy has no issuedAt: it is stamped on its first verification instead.
var SESSION_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;
// A token is a UUID (36 chars). Anything far longer is not one of ours, and
// "sess_" + an over-long string would exceed CacheService's 250-char key limit
// and throw — which must read as "no such session", not as a service outage.
var MAX_TOKEN_LENGTH = 200;
var SERVICE_UNAVAILABLE_MSG = "ระบบไม่ว่างชั่วคราว — ลองใหม่อีกครั้ง";

// ── Daily-log edit lock ──────────────────────────────────────────
// A short, best-effort courtesy lock so two staff don't both work the same
// patient+date entry at once — see acquireLogLock/releaseLogLock below.
// Deliberately short and auto-expiring (CacheService's own TTL, not a manual
// timestamp check): a crashed tab or closed browser must never strand a
// patient's entry locked. The client re-acquires (heartbeats) roughly every
// half of this TTL while the Calculator stays open on that entry.
var LOG_LOCK_TTL_SECONDS = 90;

// How long verifyToken() may trust a cached Staff row. Bounds the window in
// which a disabled or demoted account can keep using a session it already
// holds. Straight sheet-read-per-request would make revocation instant, but
// verifyToken runs on EVERY authenticated call, so that is a full Staff-tab
// read on every save/sync/log entry — latency the ward feels and GAS quota
// spent. 60s trades a minute of stale access for one read per user per
// minute.
//
// Hand edits (role, `active`, a col G typed into the sheet) are seen within
// this TTL. The backend's own writes to a Staff row's cols E–H drop the
// cached copy at once (_forgetStaffRow), because the copy carries col G,
// must_change_password. Until 2026-09-22 nothing dropped it, and the claim
// here that password changes were unaffected was half true: bumping the user
// epoch (read from PropertiesService, never cached) still revoked every
// OTHER session at once, but a forced change was refused as
// PasswordChangeRequired for up to a minute after it succeeded.
var STAFF_RECHECK_TTL_SECONDS = 60;
// Caches ONLY what verifyToken reads — email, role, name, active,
// must_change_password — at their usual indices, with E/F/H blanked. It used to
// cache the whole Staff row: password_hash, salt and the plaintext temp
// password sat in ScriptCache for a minute per request (2026-09-17 review).
// Since ward-scoped access (2026-11-24) it also carries the account's `wards`
// cell, read by header (getStaffRow), so a ward an admin gives or takes is seen
// within the same TTL as a role change, and at once after setStaffWards.
function _staffRowForCache(found) {
  if (!found) return null;
  var d = found.data || [];
  return { row: found.row, data: [d[0], d[1], d[2], d[3], "", "", d[6], ""], wards: found.wards == null ? null : String(found.wards) };
}
// One key for the reader and for _forgetStaffRow. Trimmed and lowercased like
// getStaffRow's match, so an address typed into setInitialPassword in another
// case reaches the entry cached under the session's own (normalised) email.
function _staffCacheKey(email) {
  return "staffrc_" + String(email).trim().toLowerCase();
}
function _getStaffRowCached(email) {
  var cache = CacheService.getScriptCache();
  var key   = _staffCacheKey(email);
  var hit   = cache.get(key);
  // A miss returns null; a cached "not found" round-trips as the string
  // "null" and parses back to null, so a deleted staff row also revokes
  // within the TTL instead of being re-read every request.
  if (hit !== null) {
    try {
      var cached = JSON.parse(hit);
      // A row cached by a version before ward scope has no `wards` key: it is
      // read again, never taken as "no ward" or as every ward.
      if (cached === null || Object.prototype.hasOwnProperty.call(cached, "wards")) return cached;
    } catch (e) { /* fall through and re-read */ }
  }
  var found = _staffRowForCache(getStaffRow(email));
  try { cache.put(key, JSON.stringify(found), STAFF_RECHECK_TTL_SECONDS); }
  catch (e) { Logger.log("staff row cache put skipped: " + e.message); }
  return found;
}
// Every function that writes a Staff row's cols E–H calls this after the
// write (test/verify-staff-cache-password-writes.cjs § 8 checks). A stale
// copy failed both ways: a forced change stayed refused, and a newly
// provisioned temp password read col G blank and passed the gate. Best
// effort, like _forgetSchemaCheck: if the cache throws, the 60 s TTL is the
// bound again, and the caller still goes on to bump the user epoch.
function _forgetStaffRow(email) {
  try { CacheService.getScriptCache().remove(_staffCacheKey(email)); }
  catch (e) { Logger.log("staff row cache remove skipped: " + e.message); }
}
// A successful login has just read this user's Staff row, so the first token
// check after it need not read the tab again (login speed, 2026-09-24). That
// check is the sync every sign-in waits for, and it used to miss the cache and
// re-read Staff. Same shape and TTL as _getStaffRowCached, so the revocation
// bound is unchanged: a disable or demotion is still seen within
// STAFF_RECHECK_TTL_SECONDS. Best effort, like the other cache helpers.
function _primeStaffRow(email, found) {
  try { CacheService.getScriptCache().put(_staffCacheKey(email), JSON.stringify(_staffRowForCache(found)), STAFF_RECHECK_TTL_SECONDS); }
  catch (e) { Logger.log("staff row cache prime skipped: " + e.message); }
}

// Authorization values fail closed. A blank/misspelled Staff role used to be
// promoted to `doctor` (blank) or preserved as an unknown role that could still
// call getActivePatients. Only these four roles exist in the product model.
// hasOwnProperty, not a plain lookup: a role cell reading "constructor" or
// "__proto__" signed in and read the registry (attack pass, 2026-10-30).
var VALID_STAFF_ROLES = { admin: true, doctor: true, nurse: true, pharmacy: true };
function _staffRole(value) {
  var role = String(value == null ? "" : value).trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(VALID_STAFF_ROLES, role) ? role : null;
}

// The durable half of a session: one Script Property per user, "sess3_" + the
// address hash, holding the session and a SHA-256 of its token (never the token).
// A newer sign-in overwrites it, which keeps one device per account; `prev`
// keeps the one before, so the device just signed out can still be told why
// after the cache has forgotten it. A token is "<uuid>.<address hash>", so a
// cache miss finds the record without a lookup by email.
var SESSION_TOKEN_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[0-9a-f]{64}$/;
function _sessionRecordKey(emailHash) {
  return "sess3_" + emailHash;
}
function _saveSessionRecord(email, token, session) {
  var props = PropertiesService.getScriptProperties();
  var key = _sessionRecordKey(_emailKeyHash(email));
  var before = _parseJson(props.getProperty(key), null);
  props.setProperty(key, JSON.stringify({
    th: _sha256Hex(token),
    prev: before && before.th ? before.th : "",
    session: session,
  }));
}
// null = no usable record for this token; info.reason = "SignedInElsewhere" when
// the token is the one a later sign-in replaced.
function _loadSessionRecord(token, info) {
  if (!SESSION_TOKEN_RE.test(token)) return null;
  var rec = _parseJson(PropertiesService.getScriptProperties().getProperty(_sessionRecordKey(token.split(".")[1])), null);
  if (!rec || !rec.th || !rec.session) return null;
  var th = _sha256Hex(token);
  if (rec.th === th) return rec.session;
  if (rec.prev === th) info.reason = "SignedInElsewhere";
  return null;
}
function _dropSessionRecord(token) {
  if (!SESSION_TOKEN_RE.test(token)) return;
  var props = PropertiesService.getScriptProperties();
  var key = _sessionRecordKey(token.split(".")[1]);
  var rec = _parseJson(props.getProperty(key), null);
  if (rec && rec.th === _sha256Hex(token)) props.deleteProperty(key); // only the token's own record
}

// Records of sign-ins past the 3-day cap are useless and would fill the 500 KB
// Script Properties store (Pp, 2026-12-19). Run daily by a time-driven trigger
// added in the Apps Script editor (Triggers > Add trigger > purgeSessionRecords);
// an editor-made trigger needs no new OAuth scope in appsscript.json. Under the
// epoch lock, so a sign-in cannot write a record between the read and the delete.
function purgeSessionRecords() {
  return _withEpochLock(function () {
    var props = PropertiesService.getScriptProperties();
    var all = props.getProperties();
    var cutoff = Date.now() - SESSION_MAX_AGE_MS;
    var removed = 0;
    Object.keys(all).forEach(function (key) {
      if (key.indexOf("sess3_") !== 0) return;
      var rec = _parseJson(all[key], null);
      var issuedAt = rec && rec.session ? Number(rec.session.issuedAt) : 0;
      if (issuedAt > cutoff) return;
      props.deleteProperty(key);
      removed++;
    });
    Logger.log("purgeSessionRecords: removed " + removed);
    return removed;
  });
}

function createSession(email, role, name, mustChangePassword, authMethod, surface) {
  var token = Utilities.getUuid() + "." + _emailKeyHash(email);
  // The TPN room is exempt from one-device and from the durable record (Pp,
  // 2026-12-19): a pharmacy account is often one login on several PCs, and signing
  // in on the TPN room page (surface "tpnRoom") must not end the same account's
  // main-app session. It keeps the 6 h cache window, bounded by the 3-day cap, and
  // doPost limits such a session to PHARMACY_ACTIONS, so a client that sends the
  // flag to dodge one-device gets no more than a pharmacy account may do.
  var tpnRoom = surface === "tpnRoom";
  var oneDevice = role !== "pharmacy" && !tpnRoom;
  var session = {
    email: email,
    role: role,
    name: name,
    epoch: "",
    mustChangePassword: Boolean(mustChangePassword),
    authMethod: authMethod,   // "google" | "password": what proved it (_passwordSession)
    issuedAt: Date.now(),
  };
  if (tpnRoom) session.surface = "tpnRoom";
  if (oneDevice) {
    // The epoch and the record change together, under the lock, so two overlapping
    // sign-ins cannot leave the record from one and the epoch from the other.
    // The record keeps only what verifyToken cannot re-read from Staff.
    _withEpochLock(function () {
      session.epoch = bumpDeviceEpoch(email); // signs every earlier token of this account out
      _saveSessionRecord(email, token, { email: email, epoch: session.epoch, mustChangePassword: session.mustChangePassword, authMethod: authMethod, issuedAt: session.issuedAt });
    });
  } else {
    session.epoch = getUserEpoch(email);
  }
  CacheService.getScriptCache().put("sess_" + token, JSON.stringify(session), SESSION_TTL_SECONDS);
  return token;
}

// Only a session proved by a password can be running on a temp password, so
// only it is held by col G. A Google session never is: it has no password to
// change, and a temp password left on its row from before its domain was
// listed must not trap it (2026-09-22). Keying this on the email domain instead
// let a chula.ac.th temp password skip the change. A session minted before
// sessions recorded their method keeps the domain rule it was minted under.
function _passwordSession(session) {
  if (session.authMethod === "google") return false;
  if (session.authMethod === "password") return true;
  return !_usesGoogleSignIn(session.email);
}

// Returns the session, or null. `info` (optional) says WHY it is null, so
// doPost can answer by the 2026-09-17 contract:
//   info.reason = "SessionMaxAge" | "SignedInElsewhere" → { error: "Unauthorized", reason }
//   info.serviceUnavailable = true  → { code: "ServiceUnavailable", retryable }
// Until then a CacheService/PropertiesService/Sheets exception anywhere in
// here was swallowed into null, i.e. "Unauthorized" — and the client answers
// Unauthorized by clearing the session. A ten-second Google hiccup therefore
// signed out every ward device that happened to sync during it (review
// SEC-B13 / UP-B2). Null now means only a genuinely invalid session: none,
// corrupt, too old, epoch mismatch, inactive, or no valid role.
function verifyToken(token, info) {
  info = info || {};
  if (typeof token !== "string" || token.length < 10 || token.length > MAX_TOKEN_LENGTH) return null;
  var cache, val;
  try {
    cache = CacheService.getScriptCache();
    val = cache.get("sess_" + token);
  } catch (e) { return _sessionServiceFailure(info, e); }
  var parsed;
  if (val) {
    try { parsed = JSON.parse(val); } catch (e) { return null; } // { email, role, name, epoch, mustChangePassword, issuedAt }
  } else {
    // The cache lets go of a session after 6 h without a request; the durable
    // record is what keeps a 3-day session alive across that.
    try { parsed = _loadSessionRecord(token, info); } catch (e) { return _sessionServiceFailure(info, e); }
  }
  if (!parsed || typeof parsed !== "object" || !parsed.email) return null;
  try {
    var now = Date.now();
    var issuedAt = Number(parsed.issuedAt);
    if (!(issuedAt > 0)) { issuedAt = now; parsed.issuedAt = now; } // pre-cap session: stamped now, persisted below
    if (now - issuedAt > SESSION_MAX_AGE_MS) {
      cache.remove("sess_" + token);
      _dropSessionRecord(token);
      info.reason = "SessionMaxAge";
      return null;
    }
    var currentEpoch = getUserEpoch(parsed.email);
    // A TPN room session is not ended by a sign-in elsewhere, only by a password change.
    var exempt = parsed.surface === "tpnRoom" || parsed.role === "pharmacy";
    if (exempt ? _epochParts(parsed.epoch).p !== _epochParts(currentEpoch).p : String(parsed.epoch || "0") !== currentEpoch) {
      cache.remove("sess_" + token); // stale — password changed, or a later sign-in took over
      // Same password counter, a later sign-in: this device was replaced.
      if (_epochParts(parsed.epoch).p === _epochParts(currentEpoch).p) info.reason = "SignedInElsewhere";
      return null;
    }
    // Staff status and role are mutable. Re-check them so a disabled/demoted
    // account cannot retain its old PHI access for the session's full six
    // hours — via a short-TTL cache, so this costs one Staff-tab read per user
    // per minute rather than one per request (see STAFF_RECHECK_TTL_SECONDS).
    var found = _getStaffRowCached(parsed.email);
    if (!found || (found.data[3] !== true && String(found.data[3]).toUpperCase() !== "TRUE")) {
      cache.remove("sess_" + token); _dropSessionRecord(token); // a re-enabled account must not revive it
      return null;
    }
    var currentRole = _staffRole(found.data[1]);
    if (!currentRole) {
      cache.remove("sess_" + token); _dropSessionRecord(token);
      return null;
    }
    parsed.role = currentRole;
    parsed.name = String(found.data[2] || parsed.email);
    // The Staff row's wards cell, re-read like the role (ward-scoped access).
    // _wardScope turns it, with the role, into what this request may see.
    parsed.wardsCell = found.wards == null ? null : String(found.wards);
    parsed.mustChangePassword = _passwordSession(parsed) &&
      (found.data[6] === true || String(found.data[6] || "").toUpperCase() === "TRUE");
    cache.put("sess_" + token, JSON.stringify(parsed), SESSION_TTL_SECONDS); // sliding window — reset TTL on every use
    return parsed;
  } catch (e) { return _sessionServiceFailure(info, e); }
}
function _sessionServiceFailure(info, e) {
  Logger.log("verifyToken: service failure, answering ServiceUnavailable: " + (e && e.message));
  info.serviceUnavailable = true;
  return null;
}

// ── Staff sheet ───────────────────────────────────────────────
function getSheetStaff() {
  var ss = _book();
  var sh = ss.getSheetByName("Staff");
  if (!sh) {
    sh = ss.insertSheet("Staff");
    sh.appendRow(["email", "role", "name", "active", "password_hash", "salt", "must_change_password", "temp_password"]);
  }
  return sh;
}

// ── Staff lookup ──────────────────────────────────────────────
// `wards` is the row's cell under the header "wards" (any case), or null when
// the tab has no such column yet (before applyStaffWardsMigration). Read by
// header, not by position: the column was added after cols A–H, and a hand-
// added column before it must not move what an account may see.
function getStaffRow(email) {
  if (!email) return null;
  var rows = getSheetStaff().getDataRange().getValues();
  var wardsCol = _staffWardsCol(rows[0]);
  var el = email.trim().toLowerCase();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).trim().toLowerCase() === el) {
      return { row: i + 1, data: rows[i], wards: wardsCol < 0 ? null : String(rows[i][wardsCol] == null ? "" : rows[i][wardsCol]) };
    }
  }
  return null;
}

// ── setInitialPassword — run from Apps Script editor ─────────
// Usage: setInitialPassword("user@redcross.or.th", "MyP@ssw0rd")
//        setInitialPassword("new.rx@kcmh.go.th", "MyP@ssw0rd", "pharmacy")
// The role names a NEW account's role and is required for one: a new row used
// to be created as an active doctor, so a pharmacist provisioned this way read
// the registry (attack pass, 2026-10-30). An existing row keeps its role; the
// Staff tab is where a role changes.
function setInitialPassword(email, password, role) {
  if (!email || !password) { Logger.log("Usage: setInitialPassword('email@domain', 'password'[, 'role'])"); return; }
  var sh = getSheetStaff();
  var found = getStaffRow(email);
  var newRole = found ? null : _staffRole(role);
  if (!found && !newRole) {
    Logger.log("No Staff row for " + email + ": nothing written. Name its role: setInitialPassword('" + email +
      "', 'password', 'doctor' | 'nurse' | 'admin' | 'pharmacy')");
    return;
  }
  if (found && role && _staffRole(role) !== _staffRole(found.data[1])) {
    Logger.log("Role unchanged for " + email + ": change it in the Staff tab.");
  }
  var salt = Utilities.getUuid();
  var hash = hashPwdV2(password, salt);
  // Cols G/H (must_change_password/temp_password) cleared here too: an admin
  // explicitly choosing a password out-of-band supersedes any pending forced-
  // change state from auto-provisioning (e.g. re-running this after the temp
  // password already leaked/was mistyped to the wrong person).
  if (found) {
    sh.getRange(found.row, 5, 1, 4).setValues([[hash, salt, false, ""]]);
    Logger.log("Password updated for: " + email);
  } else {
    sh.appendRow([_sheetSafe(email), newRole, _sheetSafe(email.split("@")[0]), true, hash, salt, false, ""]);
    Logger.log("Staff added with password: " + email);
  }
  // Both branches: the cached copy may hold the old col G, or "not found".
  _forgetStaffRow(email);
  // An admin reset is exactly the moment an existing session must end: the
  // usual reason for one is "someone else got the temp password first". It
  // used to leave every session already issued on the old password working
  // (2026-09-17 review, SEC-B4).
  bumpUserEpoch(email);
}

// ── clearStaffPassword — run from Apps Script editor ──────────
// Usage: clearStaffPassword("user@chula.ac.th")
// Clears password_hash/salt/must_change_password/temp_password (cols E-H)
// back to blank — for an account that signs in via Google/Workspace and
// shouldn't have a password fallback, but picked one up anyway (e.g. via
// backfillDefaultPasswords, which can't tell "Workspace-enabled custom
// domain" apart from "non-Gmail, needs a password" — both just look like
// "not @gmail.com").
function clearStaffPassword(email) {
  var found = getStaffRow(email);
  if (!found) { Logger.log("No Staff row found for: " + email); return; }
  getSheetStaff().getRange(found.row, 5, 1, 4).clearContent();
  _forgetStaffRow(email);
  // Same as setInitialPassword: removing the password must also end every
  // session that was issued on it (2026-09-17 review, SEC-B4).
  bumpUserEpoch(email);
  Logger.log("Cleared password for: " + email);
}

// ── autoProvisionStaffPassword — simple onEdit trigger ─────────
// 2026-07-18: pasting a batch of new non-Gmail staff rows straight into the
// Staff tab (the normal workflow) left them with blank password_hash/salt —
// setInitialPassword() was documented as a required manual follow-up step
// per email, easy to forget, and 10 accounts silently couldn't log in until
// it was run by hand. This trigger does that step automatically: the moment
// a non-Gmail row is saved with an email but no password_hash yet, it
// provisions the account so it's usable immediately. Gmail/Workspace rows
// (no password by design) and rows that already have a hash are left alone —
// this only ever fills a blank, never overwrites a real password a user has
// since set for themselves via "เปลี่ยนรหัสผ่าน".
//
// 2026-07-18, same day, second pass: the first version of this trigger used
// one hardcoded shared password (DEFAULT_NEW_USER_PASSWORD = "nicunicu") for
// every auto-provisioned account. That's a standing vulnerability, not just
// a weak default — the app has no build step (app-walkthrough.md §7), so
// every non-secret file including this one is effectively public, and unlike
// SPREADSHEET_ID (which only needed to stop being a literal going forward)
// a *login credential* baked into source stays a working skeleton key for
// every future account until someone remembers to change it, with no
// mechanism forcing that to happen. Fixed by generating a random password
// per account (_genTempPassword) instead of reusing a constant, and by
// having login() report must_change_password so the client can force a
// change before granting any access — see login()'s Path B and app.jsx's
// post-login gate. The plaintext is stamped into col H (temp_password) only
// long enough for whoever added the row to relay it to the new staff member;
// it's cleared automatically the moment that person successfully changes it
// (see changePassword below), and it's no more exposed in the interim than
// password_hash/salt already are — Staff-tab access is the trust boundary
// here (HANDOFF.md's PDPA notes: Sheet ACLs, not obscurity, are what has to
// hold), same as it always was for those columns.
//
// `onEdit` is a *simple* trigger (the reserved name is enough — no manual
// trigger installation needed), which runs under restricted authorization.
// That's sufficient here since it only touches the spreadsheet it's bound to
// via SpreadsheetApp/Utilities; it does not need Script Properties, email,
// or UrlFetchApp. It fires only for edits made directly in the Sheets UI
// (typing or pasting), not for edits made via the Sheets API or another
// script — which covers the normal way staff rows get added.
function _genTempPassword() {
  // Utilities.getUuid() is a random (v4) UUID — 122 bits of entropy. 10 hex
  // chars off it (~40 bits) is already far past what a 5-attempt/15-min
  // lockout (_lockoutStatus) needs to make guessing infeasible, and short
  // enough for an admin to read aloud/retype when handing it off. This is a
  // use-once value the recipient is forced to replace on first login, not a
  // long-lived credential, so it doesn't need password-grade length.
  return Utilities.getUuid().replace(/-/g, "").slice(0, 10);
}

// Domains that authenticate via Google Sign-In despite not being gmail.com —
// e.g. Google Workspace on a custom domain. These never get a password_hash,
// same as gmail.com. 2026-07-18: peeraporn.po@chula.ac.th picked up a
// default password from backfillDefaultPasswords because "not @gmail.com"
// isn't the same test as "doesn't use Google Sign-In" — chula.ac.th is
// Workspace-enabled. Add a domain here (lowercase, no @) if the same
// happens for another one; use clearStaffPassword(email) to undo it for an
// account that already got one.
//
// 2026-09-22 (Praew): every Chula domain signs in with Google and gets no
// NeoFeed password. Each domain below has a Google Workspace sign-in page
// (google.com/a/<domain>/ServiceLogin; chula.ac.th and student.chula.ac.th hand
// on to Chula's Microsoft SSO). redcross.or.th has none, so it stays a password
// domain. Exact matches only: an unlisted subdomain is a password domain.
// Listing decides who gets a password, not who may sign in — that is still
// only an active Staff row (doPost's login).
var GOOGLE_WORKSPACE_DOMAINS = ["chula.ac.th", "student.chula.ac.th", "md.chula.ac.th", "docchula.com", "chulahospital.org"];
function _usesGoogleSignIn(email) {
  var domain = String(email).toLowerCase().split("@")[1] || "";
  return domain === "gmail.com" || GOOGLE_WORKSPACE_DOMAINS.indexOf(domain) !== -1;
}

// ── Google Sign-In `hd` restriction — ON since 2026-11-11 (Praew; prepared OFF 2026-09-17) ──
// Turned on after Praew checked every hd_seen_<domain> Script Property read "yes".
// The gap (review SEC-B7): Path A trusts any Google account whose verified
// email equals a Staff row. A Google account can be CREATED on any address —
// including a password account's @redcross.or.th address — so Google Sign-In
// currently bypasses that account's password and its lockout entirely.
// Enforced, Path A accepts only:
//   • gmail.com / googlemail.com addresses (Google owns those mailboxes), or
//   • an address in GOOGLE_WORKSPACE_DOMAINS whose token carries hd equal to
//     that domain (proves the Workspace tenant issued the account).
// Everything else is refused with a message pointing at the password path.
//
// Why it shipped OFF first: if some sign-ins on a listed domain arrive WITHOUT hd (a
// consumer Google account on a Workspace address), enforcing would lock those
// people out. So while it is off, every Workspace-domain Google sign-in records, with
// no personal data, whether its token carried the matching hd:
//   Script Property  hd_seen_<domain> = "yes" | "no"
// "no" is sticky — one sign-in without hd is enough to make enforcing unsafe.
//
// With the flag ON, hd_seen_<domain> is no longer written (_recordHdSeen runs
// only on the off branch), so those properties stay frozen at their last value.
// To turn it back off, set false and redeploy; telemetry resumes.
// How it was flipped (kept for reference): (1) Apps Script editor → Project Settings → Script
// Properties, and check hd_seen_<domain> for every GOOGLE_WORKSPACE_DOMAINS
// entry after a normal working week — a domain nobody signed in from has none.
// (2) Only if none reads "no", set GOOGLE_HD_ENFORCE = true, run the
// harnesses, and deploy the usual clasp way. If one reads "no", find out who
// signs in without a Workspace account before flipping — they would need a
// password account (setInitialPassword) first.
var GOOGLE_HD_ENFORCE = true;
var GOOGLE_HD_REFUSED_MSG = "บัญชีนี้ต้องเข้าสู่ระบบด้วย email และรหัสผ่าน";
function _googleAccountAllowed(email, hd) {
  var domain = String(email || "").toLowerCase().split("@")[1] || "";
  if (domain === "gmail.com" || domain === "googlemail.com") return true;
  var workspace = GOOGLE_WORKSPACE_DOMAINS.indexOf(domain) !== -1;
  var hdMatches = workspace && String(hd || "").toLowerCase() === domain;
  if (!GOOGLE_HD_ENFORCE) {
    if (workspace) _recordHdSeen(domain, hdMatches);
    return true;
  }
  return hdMatches;
}
// Telemetry must never block a sign-in, and must not write a property on every
// login: it writes only when the stored answer would change.
function _recordHdSeen(domain, hdMatches) {
  try {
    var props = PropertiesService.getScriptProperties();
    var key = "hd_seen_" + domain;
    var prev = props.getProperty(key);
    if (!hdMatches && prev !== "no") props.setProperty(key, "no");
    else if (hdMatches && prev == null) props.setProperty(key, "yes");
  } catch (e) { Logger.log("hd telemetry skipped: " + e.message); }
}

function onEdit(e) {
  try {
    if (!e || !e.range) return;
    var sheet = e.range.getSheet();
    var editedTab = sheet.getName();
    // A hand edit to either data tab makes the cached sync payload stale, and
    // an edit to row 1 may have fixed (or broken) a header the column guard
    // checks — drop both, so neither waits out its TTL. Neither helper throws.
    // (Structural edits — inserting/deleting a row or column — fire onChange,
    // not onEdit, and are caught by the TTLs and the per-write row re-check.)
    // Nursing_Log too, since 2026-09-24: its rows ride in the same sync payload.
    if (editedTab === "Daily_Log" || editedTab === "Patient_Registry" || editedTab === "Nursing_Log") {
      _bumpDataVersion();
      if (e.range.getRow() === 1) _forgetSchemaCheck(editedTab);
      return;
    }
    if (editedTab !== "Staff") return;

    var firstRow = e.range.getRow();
    var startRow = Math.max(firstRow, 2); // skip the header row
    var lastRow  = firstRow + e.range.getNumRows() - 1;
    if (startRow > lastRow) return;

    for (var r = startRow; r <= lastRow; r++) {
      var row = sheet.getRange(r, 1, 1, 6).getValues()[0]; // A–F (G/H not needed to decide)
      var email        = String(row[0] || "").trim();
      var active       = row[3];
      var existingHash = String(row[4] || "");
      if (!email) continue;
      if (_usesGoogleSignIn(email)) continue; // Google Sign-In — no password
      if (existingHash) continue; // already has a password — never overwrite
      if (active !== true && String(active).toUpperCase() !== "TRUE") continue; // row not active yet

      var pwd  = _genTempPassword();
      var salt = Utilities.getUuid();
      var hash = hashPwdV2(pwd, salt);
      sheet.getRange(r, 5, 1, 4).setValues([[hash, salt, true, pwd]]);
      _forgetStaffRow(email);
      Logger.log("Auto-provisioned temp password for: " + email + " (forced change on first login)");
    }
  } catch (err) {
    Logger.log("onEdit auto-provision failed: " + err.message);
  }
}

// ── backfillDefaultPasswords — run once from Apps Script editor ─
// onEdit above only catches *future* edits — it never fired for the batch
// of non-Gmail rows pasted in before this trigger existed, so those 10
// accounts (2026-07-18) are still stuck with no password_hash. One-time
// catch-up: same logic as onEdit, applied to every existing row instead of
// just the just-edited range. Already-provisioned/Gmail rows are untouched;
// safe to re-run. Kept its original name for continuity with the Staff-tab
// comment/HANDOFF references from earlier the same day, even though it now
// generates a random per-account password rather than one shared default.
function backfillDefaultPasswords() {
  var sheet = getSheetStaff();
  var data = sheet.getDataRange().getValues();
  var fixed = [];
  for (var i = 1; i < data.length; i++) {
    var email        = String(data[i][0] || "").trim();
    var active       = data[i][3];
    var existingHash = String(data[i][4] || "");
    if (!email) continue;
    if (_usesGoogleSignIn(email)) continue;
    if (existingHash) continue;
    if (active !== true && String(active).toUpperCase() !== "TRUE") continue;

    var pwd  = _genTempPassword();
    var salt = Utilities.getUuid();
    var hash = hashPwdV2(pwd, salt);
    sheet.getRange(i + 1, 5, 1, 4).setValues([[hash, salt, true, pwd]]);
    _forgetStaffRow(email);
    fixed.push(email);
  }
  // Emails and a count only (2026-09-17 review, SEC-B10). This used to log
  // "email (temp: <password>)" for every account — into the Apps Script
  // execution log, which every editor of the project can read, and which
  // outlives the moment the password is relayed. The temp passwords are in
  // Staff col H, where they always were (Praew's call to keep).
  Logger.log("Backfilled temp password for " + fixed.length + " account(s) — read them from Staff col H: " + fixed.join(", "));
  return { count: fixed.length, emails: fixed };
}

// ── Wards and beds (the ward table, 2026-11-22) ────────────────
// data.js WARDS is the one list of wards and beds (openspec/changes/
// paediatric-wards, design D1). Apps Script cannot load data.js, so the block
// below is a copy that tools/ward-table.cjs writes, and a blocking check in
// tools/checks.json fails when it differs. Everything here that names a ward
// or a bed prefix reads it: _normBed, the TPN room's bed (PHARMACY_WARD_BED),
// the usage ward (_usageWardGroup, USAGE_WARDS) and the QI wards
// (QI_SUBMIT_WARDS). Until 2026-11-22 each wrote NICU and SCN out by hand.
// ── Ward table: generated from data.js WARDS by tools/ward-table.cjs (digest 9cfd7d6ba3b5). ──
// Do not edit: change WARDS in data.js, then run `node tools/ward-table.cjs --write` (REFERENCE.md § Adding a ward).
var WARD_TABLE = {
  "wards": [
    {"key":"NICU","label":"NICU","stickerLabel":"9B2(NICU)"},
    {"key":"SCN","label":"SCN","stickerLabel":"9B1(SCN)"},
    {"key":"SK6","label":"สก 6 / IPCCU","stickerLabel":"","group":"สก","trialOnly":true},
    {"key":"SK14B","label":"สก 14 (Ped Surgery)","stickerLabel":"","group":"สก","trialOnly":true},
    {"key":"SK15A","label":"สก 15A","stickerLabel":"","group":"สก","trialOnly":true},
    {"key":"SK15B","label":"สก 15B","stickerLabel":"","group":"สก","trialOnly":true},
    {"key":"SK16A","label":"สก 16A","stickerLabel":"","group":"สก","trialOnly":true},
    {"key":"SK16B","label":"สก 16B","stickerLabel":"","group":"สก","trialOnly":true},
    {"key":"SK17A","label":"สก 17A","stickerLabel":"","group":"สก","trialOnly":true},
    {"key":"SK17B","label":"สก 17B","stickerLabel":"","group":"สก","trialOnly":true},
    {"key":"SK18A","label":"สก 18A","stickerLabel":"","group":"สก","trialOnly":true},
    {"key":"SK18B","label":"สก 18B","stickerLabel":"","group":"สก","trialOnly":true},
    {"key":"SKCVT","label":"สก CVT","stickerLabel":"","group":"สก","trialOnly":true},
    {"key":"PICU","label":"PICU","stickerLabel":"","group":"สก","trialOnly":true}
  ],
  "runs": [
    {"prefix":"NICU","ward":"NICU","rooms":false,"count":12},
    {"prefix":"iso","ward":"NICU","rooms":true},
    {"prefix":"SCN","ward":"SCN","rooms":false,"count":30},
    {"prefix":"SK6","ward":"SK6","rooms":false,"bedLabel":"สก 6","count":40},
    {"prefix":"IPCCU","ward":"SK6","rooms":false,"bedLabel":"IPCCU","count":40},
    {"prefix":"SK14B","ward":"SK14B","rooms":false,"bedLabel":"สก 14","count":40},
    {"prefix":"SK15A","ward":"SK15A","rooms":false,"bedLabel":"สก 15A","count":40},
    {"prefix":"SK15B","ward":"SK15B","rooms":false,"bedLabel":"สก 15B","count":40},
    {"prefix":"SK16A","ward":"SK16A","rooms":false,"bedLabel":"สก 16A","count":40},
    {"prefix":"SK16B","ward":"SK16B","rooms":false,"bedLabel":"สก 16B","count":40},
    {"prefix":"SK17A","ward":"SK17A","rooms":false,"bedLabel":"สก 17A","count":40},
    {"prefix":"SK17B","ward":"SK17B","rooms":false,"bedLabel":"สก 17B","count":40},
    {"prefix":"SK18A","ward":"SK18A","rooms":false,"bedLabel":"สก 18A","count":40},
    {"prefix":"SK18B","ward":"SK18B","rooms":false,"bedLabel":"สก 18B","count":40},
    {"prefix":"SKCVT","ward":"SKCVT","rooms":false,"bedLabel":"สก CVT","count":40},
    {"prefix":"PICU","ward":"PICU","rooms":false,"bedLabel":"PICU","count":40}
  ]
};
// ── end of the generated ward table ──
var WARD_KEYS = WARD_TABLE.wards.map(function (w) { return w.key; });
var WARD_BED_RUNS = WARD_TABLE.runs;
// The run a prefix names, any case, or null.
function _wardBedRun(prefix) {
  var p = String(prefix || "").toLowerCase();
  for (var i = 0; i < WARD_BED_RUNS.length; i++) if (WARD_BED_RUNS[i].prefix.toLowerCase() === p) return WARD_BED_RUNS[i];
  return null;
}
var WARD_BED_PREFIXES = WARD_BED_RUNS.map(function (r) { return r.prefix; }).join("|");
// A bed label in any of its spellings ("NICU 1-1", "nicu-3", "iso 2 - 1"), as normalizeBed reads it.
var WARD_BED_LABEL_RE = new RegExp("^(" + WARD_BED_PREFIXES + ")\\s*-?\\s*(\\d+)(?:\\s*-\\s*(\\d+))?$", "i");
var WARD_BED_WORD_RE = new RegExp("^(" + WARD_BED_PREFIXES + ")\\b", "i");

// ── Ward-scoped access (openspec/changes/paediatric-wards, design D2; Pp, 2026-11-24) ──
// A doctor or nurse reads and writes only the patients of the wards their Staff
// row holds; until 2026-11-24 every signed-in role but pharmacy received every
// ward's patients. An admin holds every ward by role, and pharmacy none (it reads
// pharmacyOrders only, as before). The wards are a Staff column read by header
// (`wards`: ward keys, comma separated), set by an admin through setStaffWards
// and filled once for the accounts that existed before by
// applyStaffWardsMigration. A cell that is blank, missing or names no ward of the
// table holds no ward: the account signs in and receives no patient.
//
// A patient's ward is the ward of their bed, or, while parked between beds, of the
// bed they last left (data.js patientWard). A patient with neither, or whose bed
// is in no ward of the table, reaches an admin only. The check runs on every path
// that carries or changes a patient (doPost, registerPatient, _bedConflict,
// _possibleDuplicate, getActivePatients) and fails closed when the registry
// cannot be read. Pinned by test/verify-ward-scope.cjs.
var STAFF_WARDS_HEADER = "wards";
// What the migration gives every doctor and nurse account that existed before it:
// the two wards everyone saw then (tasks.md 2.3).
var MIGRATION_WARDS = ["NICU", "SCN"];
var WARD_SCOPE_MSG = "Forbidden — ผู้ป่วยรายนี้ไม่อยู่ในหอที่บัญชีนี้ดูแล ถ้าต้องดูแลหอนี้ ให้ admin เพิ่มหอให้บัญชีก่อน";
var WARD_SCOPE_UNREADABLE_MSG = "ตรวจหอของผู้ป่วยไม่ได้ชั่วคราว — ยังไม่ได้บันทึก ลองใหม่อีกครั้ง";
var WARD_SCOPE_NO_WARD_EDIT_MSG = "บันทึกไม่ได้ — การแก้นี้ทำให้ผู้ป่วยไม่อยู่ในหอใดเลย (ไม่มีเตียงหรือเตียงก่อนหน้าในหอ) ให้เลือกเตียงในหอ หรือให้ admin เป็นผู้แก้";
var WARD_SCOPE_NEW_BED_MSG = "ลงทะเบียนได้เฉพาะเตียงในหอที่บัญชีนี้ดูแล — เลือกเตียงในหอของท่าน";
function _staffWardsCol(header) {
  var h = header || [];
  for (var i = 0; i < h.length; i++) {
    if (String(h[i] == null ? "" : h[i]).trim().toLowerCase() === STAFF_WARDS_HEADER) return i;
  }
  return -1;
}
// The table's key a word names, any case, or "".
function _wardKeyOf(word) {
  var w = String(word || "").trim().toLowerCase();
  for (var i = 0; i < WARD_KEYS.length; i++) if (WARD_KEYS[i].toLowerCase() === w) return WARD_KEYS[i];
  return "";
}
// The ward keys a Staff cell holds, in table order. Commas, semicolons and spaces
// separate them, in any case. A word that is no key of the table is dropped, and
// "*" is not a ward: only the admin role holds every ward.
function _wardsFromCell(cell) {
  var want = {};
  String(cell == null ? "" : cell).split(/[\s,;]+/).forEach(function (part) {
    var k = _wardKeyOf(part);
    if (k) want[k] = true;
  });
  return WARD_KEYS.filter(function (k) { return want[k] === true; });
}
// What a signed-in account may see: null for every patient (admin), or
// { keys, has } for the wards it holds. Pharmacy and an unknown role hold none.
function _wardScope(role, cell) {
  if (role === "admin") return null;
  var keys = (role === "doctor" || role === "nurse") ? _wardsFromCell(cell) : [];
  var has = {};
  keys.forEach(function (k) { has[k] = true; });
  return { keys: keys, has: has };
}
function _scopeWards(scope) { return scope === null ? WARD_KEYS.slice() : scope.keys.slice(); }
// The scope as a cache-key part: "*" every ward, "-" none, else the keys.
function _scopeKey(scope) { return scope === null ? "*" : (scope.keys.length ? scope.keys.join("+") : "-"); }
function _inScope(scope, ward) { return scope === null || (!!ward && scope.has[ward] === true); }
// The ward a bed is in, or "" (no bed, or a bed in no ward). Mirrors data.js wardGroup.
function _wardOfBed(bed) {
  var b = _normBed(bed);
  if (!b) return "";
  var m = b.match(WARD_BED_WORD_RE);
  var run = m ? _wardBedRun(m[1]) : null;
  return run ? run.ward : "";
}
// A registry row's ward: its bed's, or while parked the bed it last left. Mirrors
// data.js patientWard; "" where data.js says "other".
function _patientWardOfRow(row) {
  return row ? _patientWardOf(row[10], _parseJson(row[15], [])) : "";
}
// The same from a bed and a bedHistory list (a record not yet written).
function _patientWardOf(currentBed, bedHistory) {
  var bed = _normBed(currentBed);
  if (bed) return _wardOfBed(bed);
  var hops = _asArray(bedHistory);
  for (var i = hops.length - 1; i >= 0; i--) {
    var last = _normBed(hops[i] && hops[i].bed);
    if (last) return _wardOfBed(last);
  }
  return "";
}

// A bed as people read it, in a message only: "SK15A 1" is "สก 15A-1". Mirrors data.js bedLabelOf.
function _bedLabelOf(bed) {
  var s = _normBed(bed);
  var m = s.match(WARD_BED_LABEL_RE);
  var run = m ? _wardBedRun(m[1]) : null;
  return run && run.bedLabel ? run.bedLabel + "-" + m[2] : s;
}

// The newborn age line for the wards with a `group` (สก.; Pp, 2026-12-23 and 2026-12-25): under 28 days, or born
// before 37 weeks and under 44+0 weeks PMA. An older child needs rules that do not exist yet, so registerPatient
// refuses one registered from the Newborn form on those wards; the older child's own form is below (PAED_SET).
// NICU and SCN are as before, and a record already on the
// unit may be moved to สก. Mirrors data.js pastNewbornLine; test/verify-sk-wards-1225.cjs compares the two.
var OLDER_CHILD_MSG = "รายนี้พ้นช่วง newborn แล้ว ให้ลงทะเบียนด้วยฟอร์มเด็กโต ฟอร์ม Newborn รับเด็กอายุตอน admit ไม่ถึง 28 วัน ส่วนเด็กเกิดก่อน 37 สัปดาห์รับถ้า PMA ยังไม่ถึง 44 สัปดาห์";
// null when the dates do not say.
function _pastNewbornLine(dob, onDate, ga) {
  var a = Date.parse(String(_fmtDate(dob || "")).trim() + "T00:00:00Z");
  var b = Date.parse(String(_fmtDate(onDate || "")).trim() + "T00:00:00Z");
  if (isNaN(a) || isNaN(b) || b < a) return null;
  var age = Math.floor((b - a) / 86400000);
  if (age < 28) return false;
  var g = Number(ga);
  if (g > 0 && g < 37 && Math.floor(g) * 7 + Math.round((g - Math.floor(g)) * 10) + age < 44 * 7) return false;
  return true;
}
function _wardHasGroup(key) {
  return WARD_TABLE.wards.some(function (w) { return w.key === key && !!w.group; });
}

// ── Rule sets (openspec/changes/paediatric-wards, design D3; tasks group 3) ──
// A patient's rule set is the tables and limits their orders are computed under.
// It follows the age on the admission date of the record, is fixed for that
// admission, and never follows the bed or the ward. data.js ruleSetFor gives the
// same answer; test/verify-rule-set.cjs compares the two. Only the newborn set
// exists: until a paediatric set is signed (tasks group 4) every record is on it,
// with or without a date of birth, so no NICU or SCN order moves.
//
// registerPatient writes the set into Patient_Registry V (ruleSet) on every save.
// An order (RULE_SET_ACTIONS) is refused, before any sheet changes, when the
// stored set differs from the derived one (a cell typed by hand, or dates changed
// outside registerPatient), or when the set the tab computed under differs. A tab
// that sends none computed the newborn rules, so it is read as newborn.
var RULE_SETS_GS = ["newborn"];
var RULE_SET_COL = 21;   // Patient_Registry V, 0-based (PAT_HEADERS "ruleSet")
function _ruleSetOf(dob, admissionDate) {
  return "newborn";
}
function _ruleSetOfRow(row) {
  return _ruleSetOf(row ? row[6] : "", row ? row[7] : "");
}
// The set a row carries in V, lower case; "" for a row no save has written since V
// was added, which reads as newborn (_ruleSetRefusal).
function _storedRuleSet(row) {
  var v = row ? row[RULE_SET_COL] : "";
  return String(v == null ? "" : v).trim().toLowerCase();
}
var RULE_SET_STORED_MSG = "บันทึกไม่ได้ — ชุดเกณฑ์ที่เก็บไว้ของผู้ป่วยรายนี้ไม่ตรงกับอายุแรกรับ ให้ admin ตรวจวันเกิดกับวัน admit แล้วบันทึกข้อมูลผู้ป่วยใหม่";
var RULE_SET_SENT_MSG = "แอปในแท็บนี้คำนวณด้วยชุดเกณฑ์ที่ไม่ตรงกับผู้ป่วยรายนี้ — รีเฟรชหน้าแล้วบันทึกใหม่";
var RULE_SET_UNREADABLE_MSG = "ตรวจชุดเกณฑ์ของผู้ป่วยไม่ได้ชั่วคราว — ยังไม่ได้บันทึก ลองใหม่อีกครั้ง";
var RULE_SET_EDIT_MSG = "บันทึกไม่ได้ — การแก้นี้เปลี่ยนชุดเกณฑ์ของผู้ป่วยรายนี้ ให้ admin เป็นผู้แก้ และบันทึกใบสั่งใหม่ทุกใบ";
// A stored set this version has no tables for (a record a later release wrote, met after a rollback, or a
// cell typed by hand). It is refused for every role and never read as newborn; an admin's edit keeps it
// (registerPatient), so a bed move or a discharge cannot turn an older child into a newborn record.
var RULE_SET_UNKNOWN_MSG = "ยังไม่ได้บันทึก แอปรุ่นนี้ยังไม่มีชุดเกณฑ์ของผู้ป่วยรายนี้ รีเฟรชหน้าแล้วบันทึกใหม่ ถ้ายังไม่ได้ ให้สั่งบนกระดาษแล้วแจ้ง admin";
var RULE_SET_UNKNOWN_EDIT_MSG = "ยังไม่ได้บันทึก แอปรุ่นนี้ยังไม่มีชุดเกณฑ์ของผู้ป่วยรายนี้ ถ้าจะย้ายเตียงหรือแก้ข้อมูล ให้ admin เป็นผู้แก้";
function _ruleSetIsKnown(set) { return RULE_SETS_GS.indexOf(set) >= 0; }
// ── Older children on สก.: registered, not yet ordered for (Pp, 2026-12-29: "เปิดลงทะเบียนก่อน") ──
// The form สก. asked for registers a child past the newborn line under the set "paed": weight at the start (stored
// in grams like every weight), a date of birth, no GA and no multiples. The set has no tables, so RULE_SETS_GS does
// not list it and every order under it is refused (_ruleSetRefusal). registerPatient takes it only as a new record
// that says so, on a ward with a `group`, at 28 days or more on the admission date, and while PAED_ENABLED is open;
// once stored it stays the record's set. A doctor or a nurse may edit, move within สก. and discharge such a record.
// data.js keeps the same set name and limits (OLDER_CHILD_SET, OLDER_CHILD_LIMITS);
// test/verify-sk-older-child-1229.cjs compares them.
var PAED_SET = "paed";
var PAED_LIMITS = { weightKgMax: 300, heightCmMax: 250, hcCmMax: 100 };
var PAED_ORDER_MSG = "ยังไม่ได้บันทึก เพราะยังสั่ง TPN ให้เด็กโตใน NeoFeed ไม่ได้ ให้สั่งบนกระดาษไปก่อน";
var PAED_WARD_MSG = "ยังไม่ได้บันทึก เด็กโตลงทะเบียนและย้ายเตียงได้เฉพาะในวอร์ดของ สก. ให้เลือกเตียงในวอร์ดของ สก. แล้วบันทึกใหม่";
var PAED_AGE_MSG = "ยังไม่ได้บันทึก อายุตอน admit ยังไม่ถึง 28 วัน ให้ลงทะเบียนด้วยฟอร์ม Newborn";
var PAED_STALE_MSG = "ยังไม่ได้บันทึก แอปที่เปิดอยู่เป็นรุ่นเก่า ยังไม่มีฟอร์มเด็กโต รีเฟรชหน้าแล้วบันทึกใหม่";
// The newborn weight save (updateWeights) has the newborn limits and no screen of an older child sends it.
var PAED_WEIGHTS_MSG = "ยังไม่ได้บันทึก หน้านี้ยังไม่เปิดให้เด็กโต ถ้าจะแก้น้ำหนัก ให้แก้ใน Edit session";
var PAED_SET_FIXED_MSG = "ยังไม่ได้บันทึก รายนี้ลงทะเบียนเป็น newborn ไว้แล้ว ถ้าเป็นเด็กโต ให้ลงทะเบียนใหม่ด้วยฟอร์มเด็กโต";
function _claimsPaed(p) {
  return String(p && p.ruleSet != null ? p.ruleSet : "").trim().toLowerCase() === PAED_SET;
}
// An older child's record, checked on the merged record: a ward of สก. (by bed, or by the last bed once
// discharged), and 28 days or more on the admission date, the newborn line's. The oldest date of birth taken is
// _checkAdmissionDate's, as for every record.
// `ageStands`: the edit leaves both dates as stored, so the age is not asked again. It was asked when the record was
// registered, and a record erased under PDPA has no date of birth left to ask (pseudonymizePatient blanks it, and
// _mergePatient keeps it blank): without this such a child could be neither moved nor discharged (Vera, 2026-12-29).
// registerPatient says so only for an erased row, or a row whose stored date of birth is there and unchanged: a
// cell blanked by hand is asked, or the date the app derives for it (the admission day) would be stored unasked.
// A bed whose text names a ward of สก. and no readable number ("SK15B41A") counts as on สก. here: a new one is
// then refused by _checkBedNumber with its own message, and one typed into the Sheet by hand still saves, so the
// child can be corrected, moved or discharged (the cold reader, 2026-12-29).
function _checkPaedRecord(m, ageStands) {
  var bed = _normBed(m.currentBed);
  var onSk = bed ? _namesGroupWard(bed) : _wardHasGroup(_patientWardOf("", m.bedHistory));
  if (!onSk) throw _codedError(PAED_WARD_MSG, "PaedWard", false);
  if (ageStands) return;
  var past = _pastNewbornLine(m.dob, m.admissionDate, "");
  if (past === null) throw new Error(DOB_REQUIRED_MSG);
  if (past !== true) throw _codedError(PAED_AGE_MSG, "PaedAge", false);
}
// The switch on every set but newborn: the Script Property PAED_ENABLED, open only when it is exactly
// "true". Absent, any other value, or unreadable is closed. Closed refuses a new registration on the set,
// an edit that moves a record onto it, and a save or a Submit under it; what is stored stays readable.
// Newborn never asks. A rollback of the code does not roll this property back.
var RULE_SET_CLOSED_MSG = "ยังไม่ได้บันทึก ตอนนี้ยังไม่เปิดใช้ชุดเกณฑ์เด็กโต ให้สั่งบนกระดาษไปก่อน";
function _paedEnabled() {
  try {
    return PropertiesService.getScriptProperties().getProperty("PAED_ENABLED") === "true";
  } catch (e) {
    return false;
  }
}
function _ruleSetOpen(set) { return set === "newborn" || _paedEnabled(); }
// ── paedSwitch / openPaedSwitch / closePaedSwitch — run from the editor ──
// The editor's Project Settings page lists a project's first 50 Script Properties and is read-only past that
// ("To manage or view all of your properties, do so programmatically"). This project holds more: one per
// account's session epoch and sign-in record, and lockouts. So PAED_ENABLED can be neither set nor deleted on
// that page (found on 2026-12-29, the night the older-child form went live). These three are the way:
//   paedSwitch()        reads only, and logs which of three states the switch is in
//   openPaedSwitch()    stores exactly "true"
//   closePaedSwitch()   deletes the property; a child already registered stays readable, as above
// A change writes its audit row first, then the property, then reads the property back and throws if it did
// not take. Unlike _paedEnabled, a PropertiesService error is thrown here, so the person at the editor sees it.
// Safe to re-run: a run that finds the switch as asked writes nothing. Editor only: doPost has no action for them.
// The log lines are fixed sentences and the state is one of three words, never the stored text: no value read
// from PropertiesService goes to a log (tools/ci_bans.js, log-secret).
function _paedSwitchState() {
  var v = PropertiesService.getScriptProperties().getProperty("PAED_ENABLED");
  return v === "true" ? "true" : v === null ? "none" : "other";
}
function paedSwitch() {
  var stored = _paedSwitchState();
  if (stored === "true") Logger.log("PAED_ENABLED is open: the stored value is true.");
  else if (stored === "none") Logger.log("PAED_ENABLED is closed: nothing is stored.");
  else Logger.log("PAED_ENABLED is closed: a value other than true is stored. closePaedSwitch clears it.");
  return { open: stored === "true", stored: stored };
}
function _setPaedSwitch(open, ranAs) {
  var was = _paedSwitchState();
  // Closing also clears a value that is not "true" (it already reads as closed), so one state is left.
  var change = open ? was !== "true" : was !== "none";
  if (change) {
    _logAuditStrict("setPaedSwitch " + (open ? "open" : "closed"), "property:PAED_ENABLED", "editor:" + ranAs);
    var props = PropertiesService.getScriptProperties();
    if (open) props.setProperty("PAED_ENABLED", "true"); else props.deleteProperty("PAED_ENABLED");
    if (_paedSwitchState() !== (open ? "true" : "none")) throw new Error("PAED_ENABLED did not take. Run paedSwitch to read what is stored.");
  }
  if (open) {
    if (change) Logger.log("PAED_ENABLED is now open."); else Logger.log("PAED_ENABLED was already open. Nothing was written.");
  } else {
    if (change) Logger.log("PAED_ENABLED is now closed."); else Logger.log("PAED_ENABLED was already closed. Nothing was written.");
  }
  return { was: was, changed: change, open: open, stored: open ? "true" : "none" };
}
function openPaedSwitch() { return _setPaedSwitch(true, "openPaedSwitch"); }
function closePaedSwitch() { return _setPaedSwitch(false, "closePaedSwitch"); }
var RULE_SET_ACTIONS = { logDailyNutrition: true, updateDailyNutrition: true, publishLog: true, correctCurrentWeight: true };
// The two that send no order and are checked on the stored set alone.
var RULE_SET_STORED_ONLY = { publishLog: true, correctCurrentWeight: true };
// The refusal for an order on `row`, or null. `entry` is the order sent
// (logDailyNutrition, updateDailyNutrition); publishLog sends none and is checked
// on the stored set alone.
function _ruleSetRefusal(row, entry, checksEntry) {
  var derived = _ruleSetOfRow(row);
  var stored = _storedRuleSet(row);
  if (stored === PAED_SET) return { error: PAED_ORDER_MSG, code: "RuleSet" };
  if (stored && !_ruleSetIsKnown(stored)) return { error: RULE_SET_UNKNOWN_MSG, code: "RuleSet" };
  if (!_ruleSetOpen(derived)) return { error: RULE_SET_CLOSED_MSG, code: "RuleSetClosed" };
  // A blank V reads as newborn and as nothing else: an order of another set needs that set in V first, or
  // the parking script and an older release would take the record for a newborn (Vera, 2026-12-23).
  if (stored !== derived && (stored || derived !== "newborn")) return { error: RULE_SET_STORED_MSG, code: "RuleSet" };
  if (checksEntry) {
    var sentRaw = entry && typeof entry === "object" ? entry.ruleSet : undefined;
    var sent = sentRaw == null || String(sentRaw).trim() === "" ? "newborn" : String(sentRaw).trim().toLowerCase();
    if (sent !== derived) return { error: RULE_SET_SENT_MSG, code: "RuleSet" };
  }
  return null;
}

// A credible date of birth (design D3): a new record needs one, and no record may
// be born after its admission. The future and Buddhist-era years are
// _checkAdmissionDate's. An edit that leaves both dates as stored passes, by that
// function's rule: refusing a pair the editor never touched would lock a legacy
// record against every other correction.
var DOB_REQUIRED_MSG = "ต้องระบุวันเกิด (Date of birth) ก่อนลงทะเบียน";
function _checkDobCredible(m, stored) {
  var dob = String(_fmtDate(m.dob || "")).trim();
  var adm = String(_fmtDate(m.admissionDate || "")).trim();
  if (!stored && !dob) throw new Error(DOB_REQUIRED_MSG);
  var ymd = /^\d{4}-\d{2}-\d{2}$/;
  if (!ymd.test(dob) || !ymd.test(adm)) return;
  if (stored && dob === String(_fmtDate(stored[6])).trim() && adm === String(_fmtDate(stored[7])).trim()) return;
  if (dob > adm) {
    throw new Error("ค่า Date of birth (" + dob + ") อยู่หลัง Admit date (" + adm + ") — ตรวจสอบอีกครั้ง");
  }
}

// ── Sheet accessors ───────────────────────────────────────────
// The header rows are also what the column-drift guard (_assertSchema) checks
// the live tabs against — one list, so the two cannot disagree.
var PAT_HEADERS = [
  "sessionId","name","initials","bw","ga","sex",
  "dob","admissionDate","twinSuffix","status",
  "currentBed","diagnosis","weights","lengths","hcs","bedHistory",
  "statusDate","multiplesCount",
  // S–U, added 2026-11-05 (Pp, 2026-10-28 nutrition meeting): "Indication for
  // PN" and the Liver/Renal Dysfunction ticks next to Diagnosis. Blank on
  // every row until applyPatientRegistryHeaderColumns() is run — see its
  // comment — same as Daily_Log's AC–AE before applyLogHeaderColumns.
  "pnIndication","liverDysfunction","renalDysfunction",
  // V, added 2026-11-25 (paediatric-wards group 3): the rule set the record's
  // orders are computed under (_ruleSetOf), written by registerPatient. Blank on
  // a row no save has touched since; a blank cell reads as the derived set. The
  // header is written by ensurePatHeaderColumns(true); a blank header passes
  // the schema guard.
  "ruleSet"
];
var LOG_HEADERS = [
  "ts","sessionId","dol","weight","fluid","gir",
  "pro","kcal","na","k","ca","p","enVolPerKg","route","status","submittedBy",
  "suppMTV","suppVitD_IU","suppCa_mg","suppCaType",
  "suppPO4_mmol","suppPO4Type","suppFe_mg","suppFeType",
  "calcInputJson","entryId","lastModified","lastModifiedBy",
  "ioInput","ioOutput","drainContent","constantsVersion","appVersion",
  "published","publishedBy","revisionNumber","revisionOf","supersededAt","printJson"
];
var LOG_WIDTH = LOG_HEADERS.length; // 39, A–AM
// The ward sync reads A–AL only: printJson (AM) is for the TPN room, about
// 1–2 KB a row, and no ward screen reads it (login speed, 2026-09-24).
var LOG_SYNC_WIDTH = 38;
// Nursing_Log (A–M) — the nurses' daily Intake/Output totals (UX roadmap #4,
// docs/NURSING_FORM_SPEC.md; Pp's decisions 2026-09-24). ONE row per patient
// per date, daily totals only (D1). `ts` is the date the 24-hour total CLOSED —
// the morning the ward adds it up — so the order written that morning reads it
// as "the past 24 h" (the Calculator's Intake/Output prefill, D4). mL per 24 h
// as measured; blank means "not recorded", never 0. Per-kg figures are derived
// on display, never stored. No free-text column on purpose (PDPA minimisation).
// Weight is NOT here: a nurse's weight is a measurement and goes through
// updateWeights into Patient_Registry.weights, so there is one current weight,
// not three.
var NURSING_HEADERS = [
  "ts","sessionId","ivInMl","enInMl","feedType","urineMl","drainMl","stoolCount",
  "entryId","enteredBy","lastModified","lastModifiedBy","appVersion"
];
var NURSING_WIDTH = NURSING_HEADERS.length; // 13, A–M
// `ss` is optional: a caller that already opened the spreadsheet can pass it,
// so one execution opens the file once. No argument behaves exactly as before.
function getSheetPat(ss) {
  ss = ss || _book();
  var sh = ss.getSheetByName("Patient_Registry");
  if (!sh) {
    sh = ss.insertSheet("Patient_Registry");
    sh.appendRow(PAT_HEADERS.slice());
  }
  return sh;
}
function getSheetLog(ss) {
  ss = ss || _book();
  var sh = ss.getSheetByName("Daily_Log");
  if (!sh) {
    sh = ss.insertSheet("Daily_Log");
    sh.appendRow(LOG_HEADERS.slice());
  }
  return sh;
}
// Created on the first nursing WRITE, never by a read (getActivePatients looks
// the tab up by name and treats "absent" as "no records"). Trimmed to exactly
// its 13 columns: insertSheet makes 26, and Google counts empty grid cells
// against the workbook's 10 M-cell cap — the Audit_Log lesson (BACKLOG § Now).
function getSheetNursing(ss) {
  ss = ss || _book();
  var sh = ss.getSheetByName("Nursing_Log");
  if (!sh) {
    sh = ss.insertSheet("Nursing_Log");
    sh.appendRow(NURSING_HEADERS.slice());
    try {
      var extra = sh.getMaxColumns() - NURSING_WIDTH;
      if (extra > 0) sh.deleteColumns(NURSING_WIDTH + 1, extra);
    } catch (e) { Logger.log("Nursing_Log column trim skipped: " + e.message); }
  }
  return sh;
}

// ── Column-drift guard (Praew's decision 2026-09-17: REFUSE SAVES) ───────────
// Daily_Log and Patient_Registry are read and written BY INDEX; the header
// labels are otherwise cosmetic. So a column inserted or deleted by hand in the
// Sheets UI silently re-maps every later field — an entryId lands under
// lastModified, a dose under the wrong nutrient — and nothing notices (review
// UP-B4). Before any write to either tab, the row-1 labels are compared with
// the header list the code itself creates the tab with:
//   • blank label → accepted. The live Daily_Log has never had AC–AL labelled
//     (applyLogHeaderColumns was never run), and a blank is not a shift.
//   • the expected label (trimmed, any case) → accepted.
//   • ANY other label → refused with code "SchemaMismatch", nothing written.
// Every column is checked, not just the key ones: a shift anywhere moves a
// non-blank label into a checked position. Reads are NOT guarded — a wrong
// sync is visible, a wrong save is not.
//
// The result is cached for 10 minutes, so the check costs one cache read per
// save. A bad header therefore keeps refusing for up to 10 minutes after it is
// fixed, unless the fix is typed into row 1 (onEdit drops the cache) or
// sheetHealthReport() is run (it drops it too). Run sheetHealthReport() BEFORE
// switching the deployment, so this guard cannot surprise the ward.
var SCHEMA_CACHE_TTL_SECONDS = 600;
function _schemaCacheKey(tab) { return "schema1_" + tab; }
function _colLetter(n) {
  var s = "";
  for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s;
  return s;
}
function _expectedHeaders(tab) {
  return tab === "Daily_Log" ? LOG_HEADERS : tab === "Patient_Registry" ? PAT_HEADERS
    : tab === "Nursing_Log" ? NURSING_HEADERS : null;
}
// Pure check, no cache: null when fine, else { col, label } for the first bad cell.
function _schemaMismatch(sheet, tab) {
  var expected = _expectedHeaders(tab);
  var width = Math.min(expected.length, sheet.getMaxColumns());
  if (width < 1) return null;
  var labels = sheet.getRange(1, 1, 1, width).getValues()[0] || [];
  for (var c = 0; c < width; c++) {
    var got = String(labels[c] == null ? "" : labels[c]).trim();
    if (!got) continue;
    if (got.toLowerCase() !== expected[c].toLowerCase()) {
      return { col: _colLetter(c + 1), label: got.slice(0, 60) };
    }
  }
  return null;
}
function _assertSchema(sheet, tab) {
  var cache = null, cached = null;
  try { cache = CacheService.getScriptCache(); cached = cache.get(_schemaCacheKey(tab)); }
  catch (e) { cache = null; cached = null; }
  var result = null;
  if (cached) { try { result = JSON.parse(cached); } catch (e) { result = null; } }
  if (!result || typeof result !== "object") {
    var bad = _schemaMismatch(sheet, tab);
    result = bad ? { ok: false, col: bad.col, label: bad.label } : { ok: true };
    try { if (cache) cache.put(_schemaCacheKey(tab), JSON.stringify(result), SCHEMA_CACHE_TTL_SECONDS); }
    catch (e) { /* uncached: checked again next write */ }
  }
  if (result.ok !== true) throw _schemaError(tab, result);
}
function _schemaError(tab, bad) {
  return _codedError(
    "โครงสร้างคอลัมน์ใน Google Sheet ไม่ตรงกับที่ระบบคาด (" + tab + "!" + bad.col + ": พบ '" + bad.label +
    "') — หยุดบันทึกเพื่อป้องกันข้อมูลลงผิดช่อง แจ้ง admin",
    "SchemaMismatch", false);
}
function _forgetSchemaCheck(tab) {
  try { CacheService.getScriptCache().remove(_schemaCacheKey(tab)); } catch (e) { /* TTL covers it */ }
}

// ── Positional-write re-check (2026-09-17 review, UP-B3) ─────────────────────
// The script lock serialises this file's own writes, but not a human in the
// Sheets UI: a row deleted, inserted or sorted by hand between the read that
// found row N and the write to row N sends the write to a different record.
// One cell read immediately before each positional write closes almost all of
// that window. On a mismatch nothing is written and the caller gets a
// retryable refusal (sync, then try again).
var ROW_MOVED_MSG = "แถวข้อมูลถูกย้ายระหว่างบันทึก (มีการแก้ไขชีตโดยตรง) — ไม่ได้บันทึก กรุณาซิงก์แล้วลองใหม่";
function _assertRowStillHolds(sheet, rowNumber, col, expected) {
  var now = sheet.getRange(rowNumber, col, 1, 1).getValues()[0][0];
  if (String(now == null ? "" : now) !== String(expected == null ? "" : expected)) {
    throw _codedError(ROW_MOVED_MSG, "", true);
  }
}

// ── JSON output ───────────────────────────────────────────────
function jsonOut(data) {
  var out = ContentService.createTextOutput(JSON.stringify(data));
  out.setMimeType(ContentService.MimeType.JSON);
  return out;
}

// ── GET handler ───────────────────────────────────────────────
// Only the unauthenticated health-check lives on GET. Every authenticated
// action (including what used to be here — getActivePatients, an admin
// "debug" staff-list dump) is POST-only in doPost, which takes the session
// token from the JSON body instead of a URL query string. The client has
// only ever called these over POST (see app.jsx), so this used to be dead
// surface from the app's own UI — but the deployed web app still accepted
// GET requests with ?token=... regardless, and a bearer token in a URL query
// string risks ending up in browser history or infra access logs in a way a
// POST body doesn't. Removed rather than left "just in case."
function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) ? e.parameter.action : "";
  try {
    if (action === "ping") return jsonOut({ ok: true, ts: new Date().toISOString() });
    return jsonOut({ error: "Use POST for authenticated actions." });
  } catch (err) { return jsonOut({ error: err.message }); }
}

// ── POST handler ──────────────────────────────────────────────
var LOCKOUT_LOGIN_MSG = "ลองใหม่ในอีก 15 นาที — login ผิดพลาดหลายครั้ง";
var GOOGLE_UNAVAILABLE_MSG = "Google Sign-In ไม่พร้อมใช้งานชั่วคราว — ลองใหม่";
// What an UNAUTHENTICATED caller sees when something throws. It used to be
// err.message verbatim (2026-09-17 review, nits) — internal detail such as a
// missing Script Property name, handed to anyone who POSTs a malformed body.
// The detail goes to Logger.log instead. Authenticated callers still get the
// message: the validation errors a save can raise are written for the bedside.
var GENERIC_ERROR_MSG = "เกิดข้อผิดพลาดในระบบ — ลองใหม่อีกครั้ง";

// One loginFail row per checked wrong password, and one lockout row on the
// attempt that trips the lock (not one per refused attempt afterwards, which
// an unauthenticated flood could grow without bound). 2026-09-17, SEC-B15.
function _auditLoginFailure(email, failsIncludingThis) {
  logAudit("loginFail", "", email);
  if (failsIncludingThis === LOCKOUT_MAX_FAILS) logAudit("lockout", "", email);
}

// A caller with no account could still grow Audit_Log without limit (attack pass
// 2026-10-30, A3). The lockout counts per address, so an invented address changed
// every five tries wrote 6 rows per 5 requests for ever, and the Google path had
// no lockout at all. Audit_Log shares its workbook, and the 10-million-cell cap
// every save needs, with the patient tabs.
//
// So rows about an address with no proven account share one ceiling per hour,
// counted in CacheService: LOGIN_FAIL_AUDIT_MAX rows, then one loginFailCapped row
// with no address on it to say the rest went unwritten, then nothing until the
// next hour. A suspended account's sign-in, right password or not, is under it too.
// Expect 61 rows an hour, 5,856 cells a day. The worst case is higher: the count
// takes no lock, so requests that read the same count write one increment between
// them, and at Apps Script's 30 concurrent executions that is about 1,830 rows an
// hour (175,680 cells a day). A cache outage has no count, and writes without limit.
// - The reply never changes, so the ceiling cannot be seen from outside.
// - A wrong password for a real account is outside the ceiling
//   (_auditLoginFailure): it is the row an investigation wants, a flood of invented
//   addresses must not be able to hide it, and the lockout and the Staff tab
//   already bound it to 6 rows per account per LOCKOUT_MS.
// - No script lock around the count: that would add a second wait per request on the
//   lock every ward save waits on. The password form still takes it once per attempt
//   (_beginPasswordAttempt), which CHANGELOG 2026-11-02 lists as not closed, and why.
// - A cache outage writes the row: an audit row is worth more than the ceiling.
var LOGIN_FAIL_AUDIT_WINDOW_S = 3600;
var LOGIN_FAIL_AUDIT_MAX = 60;
function _auditUnderCeiling(action, email) {
  var used = 0;
  try {
    var cache = CacheService.getScriptCache();
    var key = "lfaudit_" + Math.floor(Date.now() / (LOGIN_FAIL_AUDIT_WINDOW_S * 1000));
    used = parseInt(cache.get(key), 10) || 0;
    if (used <= LOGIN_FAIL_AUDIT_MAX) cache.put(key, String(used + 1), LOGIN_FAIL_AUDIT_WINDOW_S);
  } catch (e) { used = 0; }
  if (used < LOGIN_FAIL_AUDIT_MAX) logAudit(action, "", email);
  else if (used === LOGIN_FAIL_AUDIT_MAX) logAudit("loginFailCapped", "", "");
}
function _auditNoAccountFailure(email, failsIncludingThis) {
  _auditUnderCeiling("loginFail", email);
  if (failsIncludingThis === LOCKOUT_MAX_FAILS) _auditUnderCeiling("lockout", email);
}

// A successful login's reply. It carries the first sync when the client asks
// for it with `wantSync` (login speed, 2026-09-24). Every sign-in used to wait
// for a second round trip: login, then getActivePatients with the new token,
// which meant another request, another token check and Staff read, and another
// trip through Apps Script's redirect.
//
// - The payload is exactly the ward sync the client would have asked for next
//   (getActivePatientsJson, the same cache). It is audited the same way and
//   before it is produced (readRegistry).
// - Never while a temp password is pending. doPost would refuse that sync, and
//   its gate is the only thing between a temp password and the registry.
// - A sync that throws is left out rather than failing the sign-in. The client
//   then asks for it the ordinary way and meets the error there.
// - An older client never sends wantSync and gets exactly the reply it always
//   did. `serverMs` and `syncChars` come only with wantSync, for the client's
//   timing readout.
// `scope` is _wardScope's answer for the account that just signed in.
function _loginReply(resp, body, tm, scope) {
  var sync = null, stats = {};
  if (body.wantSync === true) {
    // A pharmacy account never gets the registry: it carries every infant's
    // name, and the TPN room reads only pharmacyOrders (Pp, 2026-10-30).
    if (!resp.mustChangePassword && resp.role !== "pharmacy" && body.surface !== "tpnRoom") {
      try {
        logAudit("readRegistry", "", resp.email);
        sync = getActivePatientsJson({ includeArchived: false, scope: scope === undefined ? _wardScope(resp.role, "") : scope }, stats);
        tm.lap("sync");
      } catch (e) {
        Logger.log("login: embedded sync left out: " + e.message);
        sync = null;
      }
    }
    resp.serverMs = tm.total();
    if (sync) resp.syncChars = sync.length;
  }
  tm.log("login", { sync: sync ? stats.cache : "none", chars: sync ? sync.length : 0 });
  if (!sync) return jsonOut(resp);
  var out = ContentService.createTextOutput(JSON.stringify(resp).slice(0, -1) + ',"sync":' + sync + "}");
  out.setMimeType(ContentService.MimeType.JSON);
  return out;
}

function doPost(e) {
  _beginRequest();
  var tm = _timer();
  var action = "";
  var authed = false;
  try {
    var body = JSON.parse(e.postData.contents);
    if (!body || typeof body !== "object") throw new Error("request body is not a JSON object");
    action = typeof body.action === "string" ? body.action : "";

    // ── logout ────────────────────────────────────────────────
    if (action === "logout") {
      var logoutToken = body.token;
      if (typeof logoutToken === "string" && logoutToken && logoutToken.length <= MAX_TOKEN_LENGTH) {
        CacheService.getScriptCache().remove("sess_" + logoutToken);
        _dropSessionRecord(logoutToken); // not swallowed: a record left behind would reload the session
      }
      return jsonOut({ ok: true });
    }

    // ── login ─────────────────────────────────────────────────
    if (action === "login") {

      var email, role, name;

      // Path A: Google Sign-In JWT (gmail / Google Workspace)
      if (body.googleToken) {
        var gVerify;
        try {
          gVerify = verifyGoogleIdToken(body.googleToken);
        } catch (cfgErr) {
          // Config problem (e.g. CLIENT_ID Script Property never set via
          // setConfig(...)) — distinct from an actually-invalid token, so
          // whoever's debugging isn't sent chasing the wrong thing. The detail
          // is in the execution log, not in the response.
          Logger.log("login: server config problem: " + cfgErr.message);
          return jsonOut({ status: "error", error: "ระบบยังไม่ได้ตั้งค่า (server config) — แจ้ง admin" });
        }
        tm.lap("google");
        email = gVerify.email;
        if (!email) {
          Logger.log("Google sign-in refused: " + gVerify.reason);
          // Google's own outage is not a bad token — say "try again", not
          // "your token is invalid" (2026-09-17 review, UP-B14).
          if (gVerify.unavailable) {
            return jsonOut({ status: "error", error: GOOGLE_UNAVAILABLE_MSG, code: "ServiceUnavailable", retryable: true });
          }
          return jsonOut({ status: "unauthorized", error: "Google token ไม่ถูกต้อง" });
        }
        if (!_googleAccountAllowed(email, gVerify.hd)) {
          _auditUnderCeiling("loginFail", email);
          return jsonOut({ status: "unauthorized", error: GOOGLE_HD_REFUSED_MSG });
        }
        var gFound = getStaffRow(email);
        tm.lap("staff");
        if (!gFound) {
          _auditUnderCeiling("loginFail", email);
          return jsonOut({ status: "unauthorized", error: "ไม่พบบัญชีนี้ในระบบ" });
        }
        var gd = gFound.data;
        if (gd[3] !== true && String(gd[3]).toUpperCase() !== "TRUE") {
          _auditUnderCeiling("loginFail", email);
          return jsonOut({ status: "unauthorized", error: "บัญชีนี้ถูกระงับ" });
        }
        role = _staffRole(gd[1]);
        if (!role) return jsonOut({ status: "unauthorized", error: "บัญชีนี้ยังไม่ได้กำหนดสิทธิ์ที่ถูกต้อง — แจ้ง admin" });
        name = String(gd[2] || email);
        var tok = createSession(email, role, name, false, "google", body.surface);
        logAudit("login", "", email);
        _primeStaffRow(email, gFound);
        tm.lap("session");
        // A Google session is never held on a temp password (_passwordSession):
        // it has no password to change, so there's nothing to force — always false.
        return _loginReply({ status: "ok", name: name, role: role, email: email, token: tok, authMethod: "google", mustChangePassword: false }, body, tm,
          _wardScope(role, gFound.wards));
      }

      // Path B: email + password (non-Google accounts)
      // typeof checks (2026-09-17 review, SEC-B11): a number or object here
      // used to reach .trim() / the hash as whatever String() made of it.
      email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      var password = typeof body.password === "string" ? body.password : "";
      if (!email || !password) return jsonOut({ status: "unauthorized", error: "กรุณากรอก email และรหัสผ่าน" });
      // RFC 5321 caps an address at 254 characters. Anything longer is not a
      // staff account, and refusing it here also bounds the lockout key below.
      if (email.length > 254 || password.length > MAX_PASSWORD_LENGTH)
        return jsonOut({ status: "unauthorized", error: LOGIN_FAILED_MSG });

      var found = getStaffRow(email);
      tm.lap("staff");
      var d = found ? found.data : null;
      var storedHash = d ? String(d[4] || "") : "";
      var salt       = d ? String(d[5] || "") : "";

      // No password account behind this address: unknown email, a Google/
      // Workspace staff row, or a row not yet provisioned. All three used to be
      // told apart — "no such account" returned instantly with no hash, and a
      // hash-less row answered "ยังไม่ได้ตั้งรหัสผ่าน" — which let anyone test
      // which addresses are staff (2026-09-17 review, SEC-B8). Now: the same
      // message as a wrong password, a dummy hash so the response takes as long
      // as a real check, and the same 5-failure lockout, counted in
      // CacheService (15 min, key = SHA-256 of the address) so an invented
      // address still creates no Script Property (2026-09-11 review, B3).
      if (!storedHash) {
        var unknownKey = _unknownLoginKey(email);
        var unknownAttempt = _beginPasswordAttempt(unknownKey, "cache");
        if (unknownAttempt.locked) return jsonOut({ status: "unauthorized", error: LOCKOUT_LOGIN_MSG });
        hashPwdV2(password, "no-password-account");
        _auditNoAccountFailure(email, unknownAttempt.fails);
        return jsonOut({ status: "unauthorized", error: LOGIN_FAILED_MSG });
      }

      var failKey = _loginFailKey(email);
      var attempt = _beginPasswordAttempt(failKey, "props");
      tm.lap("lock");
      if (attempt.locked) {
        return jsonOut({ status: "unauthorized", error: LOCKOUT_LOGIN_MSG });
      }
      var pwCheck = verifyPwd(password, salt, storedHash);
      tm.lap("hash");
      if (!pwCheck.ok) {
        _auditLoginFailure(email, attempt.fails);
        return jsonOut({ status: "unauthorized", error: LOGIN_FAILED_MSG });
      }
      // The password is proven: the attempt counted above is cleared, and so
      // is any counter left under the pre-2026-09-17 key shape.
      _clearLockout(failKey, "props");
      _clearLockout(_legacyFailKey("fail_", email), "props");
      // Disabled status is reported only to someone who has just proved the
      // password — before, it was answered ahead of the password check.
      if (d[3] !== true && String(d[3]).toUpperCase() !== "TRUE") {
        _auditUnderCeiling("loginFail", email);
        return jsonOut({ status: "unauthorized", error: "บัญชีนี้ถูกระงับ" });
      }
      if (pwCheck.legacy) {
        // Transparent upgrade: user just proved they know the password, so
        // this is a safe moment to replace the weak v1 hash with v2. Guard the
        // positional write against a Staff-row shift (BE-2), and never let a
        // failed opportunistic upgrade block a valid login — it retries next time.
        try {
          var _staffUp = getSheetStaff();
          _assertRowStillHolds(_staffUp, found.row, 1, email);
          _staffUp.getRange(found.row, 5).setValue(hashPwdV2(password, salt));
        } catch (e) {}
      }

      role = _staffRole(d[1]);
      if (!role) return jsonOut({ status: "unauthorized", error: "บัญชีนี้ยังไม่ได้กำหนดสิทธิ์ที่ถูกต้อง — แจ้ง admin" });
      name = String(d[2] || email);
      // must_change_password (col G): set TRUE by auto-provisioning when this
      // account got a random temp password instead of one the user chose —
      // the client forces the change-password screen until this clears.
      var mustChange = (d[6] === true || String(d[6] || "").toUpperCase() === "TRUE");
      var token = createSession(email, role, name, mustChange, "password", body.surface);
      logAudit("login", "", email);
      _primeStaffRow(email, found);
      tm.lap("session");
      return _loginReply({ status: "ok", name: name, role: role, email: email, token: token, authMethod: "password", mustChangePassword: mustChange }, body, tm,
        _wardScope(role, found.wards));
    }

    // ── all other actions require valid session token ──────────
    // verifyToken says WHY it refused (see its comment): a Google service
    // failure is "try again", never "you are signed out".
    var authInfo = {};
    var user = verifyToken(body.token, authInfo);
    tm.lap("auth");
    if (!user) {
      if (authInfo.serviceUnavailable) {
        return jsonOut({ error: SERVICE_UNAVAILABLE_MSG, code: "ServiceUnavailable", retryable: true });
      }
      if (authInfo.reason === "SessionMaxAge" || authInfo.reason === "SignedInElsewhere") {
        return jsonOut({ error: "Unauthorized", reason: authInfo.reason });
      }
      return jsonOut({ error: "Unauthorized" });
    }
    authed = true;

    // ── a temp password buys nothing but the chance to replace it ──
    // Until 2026-08-21 this was enforced ONLY in the client: login() reported
    // mustChangePassword, verifyToken() recomputed it fresh from Staff col G on
    // every request, and then nothing on the server ever looked at it. The only
    // thing between an auto-provisioned ~40-bit temp password — sitting in clear
    // text in Staff col H for a human to relay — and the whole registry was
    // app.jsx choosing to render <ChangePasswordModal forced>. curl, a stale
    // bundle, or a second tab restored from sessionStorage skipped that render
    // and was fully authorised. app.jsx's own comment had named the danger:
    // "the token is already valid and would otherwise grant full access on the
    // temp password indefinitely."
    //
    // `changePassword` MUST stay reachable — it is the only way out, and a gate
    // with no exit is a permanent lockout. `logout` is answered above, before
    // verifyToken, so it is unaffected; do not move this check any earlier
    // without re-reading that. Google sessions never reach here with the flag
    // set: verifyToken clears it for them (_passwordSession), since they have
    // no password to change and so no way out of the gate.
    //
    // The condition reads from `user`, which verifyToken re-derives from the
    // sheet on every call rather than trusting the token's cached copy — so
    // flagging col G closes a session already in flight, and clearing it
    // restores that same session without a re-login. Pinned by
    // `test/verify-must-change-password.cjs`.
    if (user.mustChangePassword && action !== "changePassword") {
      return jsonOut({ error: "PasswordChangeRequired", mustChangePassword: true });
    }

    // ── a pharmacy account reads one list, and changes nothing ──
    // TPN room, Pp 2026-10-30: pharmacy staff, weekend cover from other units
    // included, must not be able to change anything in NeoFeed. An allow-list,
    // before every other action, so an action added later is refused to
    // pharmacy until it is named here. doGet answers ping; login and logout
    // are answered above, before the token is checked. hasOwnProperty, not a
    // plain lookup: toString, constructor and __proto__ must not pass as actions.
    var PHARMACY_ACTIONS = { changePassword: true, pharmacyOrders: true };
    if ((user.role === "pharmacy" || user.surface === "tpnRoom") && !Object.prototype.hasOwnProperty.call(PHARMACY_ACTIONS, action)) {
      return jsonOut({ error: "Forbidden" });
    }
    // The wards this request may see and change (ward-scoped access, 2026-11-24):
    // null for an admin, else the wards the Staff row holds, re-read by verifyToken.
    var scope = _wardScope(user.role, user.wardsCell);

    if (action === "getActivePatients") {
      // Only an admin may ask for the full archive (data-subject requests,
      // a readmission after the sync window) — see getActivePatients. An
      // honoured archive read is audited under its own action (2026-09-17,
      // SEC-B15). Audited BEFORE the payload is produced, so a read served from
      // the payload cache is audited exactly like one read off the sheet.
      var archive = user.role === "admin" && body.includeArchived === true;
      logAudit(archive ? "readRegistryArchive" : "readRegistry", "", user.email);
      tm.lap("audit");
      // The payload is JSON text straight from getActivePatientsJson — possibly
      // from its 5-minute cache — rather than an object re-serialised here.
      var syncStats = {};
      var syncText = getActivePatientsJson({ includeArchived: archive, scope: scope }, syncStats);
      tm.lap("payload");
      tm.log("getActivePatients", { cache: syncStats.cache, chars: syncText.length, archive: archive, scope: _scopeKey(scope) });
      var syncOut = ContentService.createTextOutput(syncText);
      syncOut.setMimeType(ContentService.MimeType.JSON);
      return syncOut;
    }

    // Every signed-in role but pharmacy may ask the team for help (see
    // sendHelpRequest; pharmacy is refused by the allow-list above).
    if (action === "sendHelpRequest") {
      var helpResult = sendHelpRequest(body, user);
      if (helpResult.error) return jsonOut(_errorBody(helpResult));
      return jsonOut({ ok: true });
    }

    // NF-02 on the Admin page (Pp, 2026-10-28): the last USAGE_ADMIN_WEEKS
    // weeks of completed calculations per ward and type. Admin only, refused
    // the way the other admin-only actions are, before the tab is read. The
    // reply is counts and week labels only, so it is not audited: Audit_Log
    // records reads of personal data, and nothing here is one.
    // Ward-scoped access (2026-11-24): the admin page's ward control. Both are
    // admin only, refused before Staff is read. getStaffWards lists each account's
    // email, name, role, active flag and wards, and never a password column;
    // setStaffWards replaces one doctor's or nurse's wards. Both are audited.
    if (action === "getStaffWards") {
      if (user.role !== "admin") return jsonOut({ error: "Forbidden" });
      logAudit("readStaffWards", "", user.email);
      return jsonOut(getStaffWards());
    }
    if (action === "setStaffWards") {
      if (user.role !== "admin") return jsonOut({ error: "Forbidden" });
      var setWardsResult = setStaffWards(body.email, body.wards, user.email);
      if (setWardsResult.error) return jsonOut(_errorBody(setWardsResult));
      return jsonOut({ ok: true, email: setWardsResult.email, wards: setWardsResult.wards });
    }

    if (action === "getUsageWeekly") {
      if (user.role !== "admin") return jsonOut({ error: "Forbidden" });
      var usage = _usageWeeklyFromTab(new Date(), USAGE_ADMIN_WEEKS);
      return jsonOut({ ok: true, weeks: usage.weeks, wards: usage.wards, types: usage.types });
    }

    // The TPN room's order list (Pp, 2026-10-30). Pharmacy, and admin so the
    // list can be checked without a pharmacy account. The date is checked
    // first (a real date, from 7 days ago to tomorrow: _pharmacyDateRefusal),
    // so a refused ask leaves no audit row. Audited before the log is read,
    // like a registry read.
    if (action === "pharmacyOrders") {
      if (user.role !== "pharmacy" && user.role !== "admin") return jsonOut({ error: "Forbidden" });
      var pharmacyDate = typeof body.date === "string" ? body.date : "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(pharmacyDate)) return jsonOut({ error: "date is required, as YYYY-MM-DD" });
      var pharmacyDateRefusal = _pharmacyDateRefusal(pharmacyDate);
      if (pharmacyDateRefusal) return jsonOut({ error: pharmacyDateRefusal });
      logAudit("readPharmacyOrders", "", user.email);
      return jsonOut(pharmacyOrders(pharmacyDate));
    }

    var canWrite = user.role === "doctor" || user.role === "admin" || user.role === "nurse";
    // TPN orders are written by prescribers (D5, Pp 2026-09-24: "พยาบาลบันทึกหรือ
    // submit ไม่ได้ ได้แค่ใช้ calculator"). A nurse still opens the Calculator and
    // computes, and records the day's Intake/Output in Nursing_Log instead —
    // which is why this narrowing holds exactly while the nursing actions below
    // are switched on (_nursingEnabled) and not before: until then the
    // Calculator's I/O card is the nurses' only way to record it, and a nurse's
    // order save is what it always was. Registry edits, bed moves and growth
    // measurements stay canWrite: those are nursing work.
    var canWriteOrder = user.role === "doctor" || user.role === "admin" || !_nursingEnabled();
    var ORDER_FORBIDDEN = { error: "พยาบาลใช้ Calculator ได้ แต่บันทึกหรือ Submit ใบสั่ง TPN ไม่ได้ — บันทึก I/O ที่ Dashboard", code: "Forbidden" };

    var accessRefusal = _patientAccessRefusal(action, body.sessionId, scope, user.role === "admin", body.entry);
    if (accessRefusal) {
      // Audited without a patient identifier: the action and who asked.
      if (accessRefusal.code === "WardScope") logAudit("wardScopeRefused:" + action, "", user.email);
      return jsonOut(_errorBody(accessRefusal));
    }
    if (action === "logDailyNutrition") {
      if (!canWrite) return jsonOut({ error: "Forbidden" });
      if (!canWriteOrder) return jsonOut(ORDER_FORBIDDEN);
      // N1: a nurse's new order is a draft for a doctor to Submit.
      if (user.role === "nurse" && (body.entry || {}).status !== "draft") return jsonOut(NURSE_SUBMIT_REFUSAL);
      var logResult = logDailyNutrition(body.sessionId, body.entry, user.email);
      // DuplicateDate carries the existing row's entryId, so a client can open
      // that entry instead of just reporting the refusal.
      if (logResult.error) return jsonOut(_errorBody(logResult));
      // NF-02, after the save's lock is released; it never fails the save.
      if (logResult.completed) _recordUsage(body.sessionId, (body.entry || {}).route);
      _calcCheck(logResult.toCheck, tm);   // records only, never fails the save
      return jsonOut({ ok: true, entryId: logResult.entryId, lastModified: logResult.lastModified });
    }
    if (action === "updateDailyNutrition") {
      if (!canWrite) return jsonOut({ error: "Forbidden" });
      if (!canWriteOrder) return jsonOut(ORDER_FORBIDDEN);
      var updResult = updateDailyNutrition(body.sessionId, body.entryId, body.expectedLastModified, body.entry, user.email,
        user.role === "nurse");
      if (updResult.error) return jsonOut(_errorBody(updResult));
      if (updResult.conflict) return jsonOut({ conflict: true, current: updResult.current });
      if (updResult.completed) _recordUsage(body.sessionId, (body.entry || {}).route);   // NF-02, as above
      _calcCheck(updResult.toCheck, tm);
      // An edit of a published row appends a NEW row (a revision). The client
      // branches on `revised` and needs the new entryId/revisionNumber to show
      // it; this branch used to forward only lastModified, so a revision
      // looked like an in-place edit until the next sync (2026-09-17 review,
      // UP-B7 / UP-S16).
      var updOut = { ok: true, lastModified: updResult.lastModified };
      if (updResult.orderRev) updOut.orderRev = updResult.orderRev;
      if (updResult.revised) {
        updOut.revised = true;
        updOut.entryId = updResult.entryId;
        updOut.revisionNumber = updResult.revisionNumber;
      }
      return jsonOut(updOut);
    }
    // Current weight corrected from the log page (Pp, 2026-12-27: "ปุ่มอยู่ที่หน้า log
    // หมอแก้เท่านั้น"). One number is taken from the request; the order is the stored
    // one (_weightFixEntry). A nurse is refused whatever NURSING_ENABLED says.
    if (action === "correctCurrentWeight") {
      if (user.role !== "doctor" && user.role !== "admin") return jsonOut(WEIGHT_FIX_FORBIDDEN);
      var fixResult = updateDailyNutrition(body.sessionId, body.entryId, body.expectedLastModified, null, user.email, false,
        body.curWtG === undefined ? null : body.curWtG);
      if (fixResult.error) return jsonOut(_errorBody(fixResult));
      if (fixResult.conflict) return jsonOut({ conflict: true, current: fixResult.current });
      return jsonOut({ ok: true, revised: true, entryId: fixResult.entryId, lastModified: fixResult.lastModified,
        revisionNumber: fixResult.revisionNumber, orderRev: fixResult.orderRev, weight: fixResult.weight,
        tpnWtOverrideG: fixResult.tpnWtOverrideG });
    }
    if (action === "publishLog") {
      if (!canWrite) return jsonOut({ error: "Forbidden" });
      if (!canWriteOrder) return jsonOut(ORDER_FORBIDDEN);
      var pubResult = publishDailyLog(body.sessionId, body.entryId, user.email, body.expectedLastModified,
        user.role === "nurse");
      if (pubResult.error) return jsonOut(_errorBody(pubResult));
      if (pubResult.conflict) return jsonOut({ conflict: true, current: pubResult.current });
      return jsonOut({ ok: true, publishedAt: pubResult.publishedAt, alreadyPublished: !!pubResult.alreadyPublished });
    }
    if (action === "registerPatient" || action === "updatePatient") {
      if (!canWrite) return jsonOut({ error: "Forbidden" });
      // Strict `=== true`: an older client sends no isNew at all, and undefined
      // must not read as a fresh registration or every edit would be refused.
      var isNewReg = action === "registerPatient" && body.isNew === true;
      // `base` = the patient as this device last received it; present only
      // from a client that knows the three-way merge (see registerPatient).
      var regBase = (!isNewReg && body.base && typeof body.base === "object" && !Array.isArray(body.base)) ? body.base : null;
      var regResult = registerPatient(body.patient, isNewReg, regBase, body.confirmOverwrite === true,
        body.confirmDuplicate === true, user.role === "admin",
        user.role === "doctor" || user.role === "admin", scope);
      if (regResult && regResult.code === "WardScope") {
        logAudit("wardScopeRefused:" + action, "", user.email);
        return jsonOut(_errorBody(regResult));
      }
      // A taken id, or an infant that looks like one already on file, and this
      // call did not confirm: pass the question back and write nothing. The
      // look-alike question tells the caller whether an infant is on file, so it
      // leaves a row (attack pass 2026-10-30, A5). matchedId goes to that row and
      // no further: the reply to someone outside the sync window must not carry it.
      if (regResult && regResult.needsConfirm) {
        if (regResult.code === "PossibleDuplicate") logAudit("possibleDuplicate", regResult.matchedId, user.email);
        return jsonOut({ needsConfirm: true, code: regResult.code, error: regResult.error });
      }
      // A changed BW or GA silently moves every dose target for this infant,
      // and the row itself keeps no who/when — so the audit trail does.
      logAudit(isNewReg ? "registerPatient" : "updatePatient", (body.patient && body.patient.sessionId) || "", user.email);
      return jsonOut({ ok: true });
    }
    if (action === "updateWeights") {
      if (!canWrite) return jsonOut({ error: "Forbidden" });
      var uwResult = updateWeights(body.sessionId, body.weights, Array.isArray(body.baseWeights) ? body.baseWeights : null, body.dob,
        user.role === "admin");
      if (uwResult && uwResult.error) return jsonOut(_errorBody(uwResult));
      logAudit("updateWeights", body.sessionId, user.email);
      return jsonOut({ ok: true });
    }
    if (action === "changePassword") {
      var oldPwd = body.oldPassword;
      var newPwd = body.newPassword;
      // typeof, not just length (2026-09-17 review, SEC-B11): newPassword 7
      // (a number) has no .length, so `undefined < 10` was false and a
      // one-character password was accepted.
      if (typeof newPwd !== "string" || newPwd.length < MIN_PASSWORD_LENGTH || newPwd.length > MAX_PASSWORD_LENGTH) {
        return jsonOut({ error: "รหัสผ่านใหม่ต้องมีอย่างน้อย " + MIN_PASSWORD_LENGTH + " ตัวอักษร (ไม่เกิน " + MAX_PASSWORD_LENGTH + ")" });
      }
      if (typeof oldPwd !== "string" || !oldPwd) return jsonOut({ error: "รหัสผ่านเดิมไม่ถูกต้อง" });
      var sf = getStaffRow(user.email);
      if (!sf) return jsonOut({ error: "ไม่พบบัญชี" });
      var sd = sf.data;
      if (!sd[4]) return jsonOut({ error: "บัญชี Google ไม่ใช้รหัสผ่านในระบบนี้" });
      // Same brute-force lockout as login, counted before the hash the same
      // way — a valid session token (leaked, or sitting unlocked on a shared
      // NICU workstation) shouldn't let someone guess the account's real
      // password via unlimited, or parallel, oldPassword attempts.
      var pwdChgKey = _pwdChangeFailKey(user.email);
      var pwdAttempt = _beginPasswordAttempt(pwdChgKey, "props");
      if (pwdAttempt.locked) {
        return jsonOut({ error: "ลองใหม่ในอีก 15 นาที — กรอกรหัสผ่านเดิมผิดหลายครั้ง" });
      }
      if (!verifyPwd(oldPwd, String(sd[5] || ""), String(sd[4] || "")).ok) {
        if (pwdAttempt.fails === LOCKOUT_MAX_FAILS) logAudit("lockout", "", user.email);
        return jsonOut({ error: "รหัสผ่านเดิมไม่ถูกต้อง" });
      }
      _clearLockout(pwdChgKey, "props");
      _clearLockout(_legacyFailKey("pwdchg_fail_", user.email), "props");
      var newSalt = Utilities.getUuid();
      var newHash = hashPwdV2(newPwd, newSalt);
      // Clears must_change_password/temp_password (cols G/H) in the same
      // write — a successful change always resolves any pending forced-
      // change state, whether this call came from the normal "เปลี่ยนรหัสผ่าน"
      // menu or from the forced first-login screen.
      // The lock is taken BEFORE the sheet write (cold re-check, 2026-12-19): if it
      // is busy, nothing has changed and the user can simply retry. Taken after the
      // write, a Busy left the new password saved and every old session alive.
      var rotatedToken;
      _withEpochLock(function () {
        var _staffChg = getSheetStaff();
        _assertRowStillHolds(_staffChg, sf.row, 1, user.email);   // BE-2: don't write to a shifted row
        _staffChg.getRange(sf.row, 5, 1, 4).setValues([[newHash, newSalt, false, ""]]);
        // This request came through verifyToken, so its cached copy of the row
        // still says col G TRUE: drop it, or the rotated token is refused as
        // PasswordChangeRequired for up to a minute (2026-09-22).
        _forgetStaffRow(user.email);
        // Bump the session epoch so every OTHER token issued for this user
        // (e.g. one that leaked, or is sitting on a shared NICU workstation)
        // is invalidated immediately — verifyToken() checks epoch on every
        // call. Re-issue a fresh token so *this* device stays logged in.
        bumpUserEpoch(user.email);
        rotatedToken = createSession(user.email, user.role, user.name, false, "password", user.surface);
      });
      logAudit("changePassword", "", user.email);
      return jsonOut({ ok: true, token: rotatedToken, mustChangePassword: false });
    }
    if (action === "pseudonymizePatient") {
      if (user.role !== "admin") return jsonOut({ error: "Forbidden" });
      var pseudoResult = pseudonymizePatient(body.sessionId, user.email);
      if (pseudoResult && pseudoResult.error) return jsonOut(_errorBody(pseudoResult));
      return jsonOut({ ok: true });
    }
    if (action === "deletePatient") {
      // Doctor or admin (Pp, 2026-11-15): a doctor deleting a patient the ward
      // registered by mistake had only the Previous beds lines to remove, and
      // the patient then dropped into "อื่นๆ" instead of going. A nurse still
      // cannot; a submitted order still needs the second yes below.
      if (user.role !== "admin" && user.role !== "doctor") return jsonOut({ error: "Forbidden" });
      // deletePatient writes its own "deletePatient:start" audit row before
      // it destroys anything; this row records that it finished.
      var delPatResult = deletePatient(body.sessionId, user.email, body.confirmPublished === true, user.role === "admin");
      if (delPatResult.error) return jsonOut(_errorBody(delPatResult));
      if (delPatResult.needsConfirm) {
        return jsonOut({ needsConfirm: true, code: delPatResult.code, publishedCount: delPatResult.publishedCount });
      }
      logAudit("deletePatient", body.sessionId, user.email);
      return jsonOut({ ok: true });
    }
    if (action === "deleteDailyNutrition") {
      if (user.role !== "admin") return jsonOut({ error: "Forbidden" });
      var delResult = deleteDailyNutrition(body.sessionId, body.entryId, user.email);
      if (delResult.error) return jsonOut(_errorBody(delResult));
      logAudit("deleteDailyLog", body.sessionId, user.email);
      return jsonOut({ ok: true });
    }
    // ── Nursing Intake/Output (UX roadmap #4) ──────────────────────────────
    // Refused outright until switched on (_nursingEnabled — the DPO's sign-off,
    // D7). Written by every role (D3: nurse, doctor, admin); deleted by admin
    // only, as Daily_Log is. Each write leaves an Audit_Log row (PDPA Sec 39):
    // the row itself also names who entered and last changed it. deletePatient
    // clears a patient's Nursing_Log rows whether or not the switch is on —
    // erasure must reach rows written while it was.
    if ((action === "logNursingEntry" || action === "updateNursingEntry" || action === "deleteNursingEntry")
        && !_nursingEnabled()) {
      return jsonOut(NURSING_NOT_ENABLED);
    }
    if (action === "logNursingEntry") {
      if (!canWrite) return jsonOut({ error: "Forbidden" });
      var nlog = logNursingEntry(body.sessionId, body.entry, user.email, user.role === "admin");
      if (nlog.error) return jsonOut(_errorBody(nlog));
      logAudit("logNursingEntry", body.sessionId, user.email);
      return jsonOut({ ok: true, entryId: nlog.entryId, lastModified: nlog.lastModified });
    }
    if (action === "updateNursingEntry") {
      if (!canWrite) return jsonOut({ error: "Forbidden" });
      var nupd = updateNursingEntry(body.sessionId, body.entryId, body.expectedLastModified, body.entry, user.email);
      if (nupd.error) return jsonOut(_errorBody(nupd));
      if (nupd.conflict) return jsonOut({ conflict: true, current: nupd.current });
      logAudit("updateNursingEntry", body.sessionId, user.email);
      return jsonOut({ ok: true, lastModified: nupd.lastModified });
    }
    if (action === "deleteNursingEntry") {
      if (user.role !== "admin") return jsonOut({ error: "Forbidden" });
      var ndel = deleteNursingEntry(body.sessionId, body.entryId, user.email);
      if (ndel.error) return jsonOut(_errorBody(ndel));
      logAudit("deleteNursingEntry", body.sessionId, user.email);
      return jsonOut({ ok: true });
    }
    // ── Daily-log edit lock (acquire on open + heartbeat, release on close) ──
    // Courtesy-only: it does not block a write. updateDailyNutrition's own
    // expectedLastModified check is what actually prevents a silent overwrite.
    if (action === "acquireLogLock") {
      if (!canWrite) return jsonOut({ error: "Forbidden" });
      return jsonOut(acquireLogLock(body.sessionId, body.date, user));
    }
    if (action === "releaseLogLock") {
      if (!canWrite) return jsonOut({ error: "Forbidden" });
      releaseLogLock(body.sessionId, body.date, user);
      return jsonOut({ ok: true });
    }

    return jsonOut({ error: "Unknown action: " + action });
  } catch (err) {
    var resp;
    if (err && err.neofeedSafe) {
      // Busy / SchemaMismatch / row moved — written for any caller.
      resp = { error: err.message };
      if (err.neofeedCode) resp.code = err.neofeedCode;
      if (err.retryable) resp.retryable = true;
    } else if (authed) {
      resp = { error: err && err.message };
    } else {
      Logger.log("doPost (" + (action || "no action") + ", unauthenticated) failed: " + (err && err.message));
      resp = { error: GENERIC_ERROR_MSG };
    }
    if (action === "login") resp.status = "error";
    return jsonOut(resp);
  } finally {
    _endRequest();
  }
}

// ── getActivePatients ─────────────────────────────────────────
// Data minimisation (PDPA Sec 22; 2026-09-11 review, B6): this used to return
// every patient ever registered and every Daily_Log row, to every role, on
// every tab focus — each device held every past infant's initials and DOB,
// and the payload grew by ~1–2 KB per logged day forever. It now returns the
// patients the ward can still see, plus a margin:
//   • status Active or blank — on the unit;
//   • status changed within ARCHIVE_SYNC_DAYS — the registry shows the last
//     7 days; 30 leaves room to find and reactivate a readmitted infant via
//     the patient picker.
// …and Daily_Log rows only for those patients. An admin can pass
// includeArchived for the full set (data-subject requests, older readmissions).
//
// A non-Active patient with NO usable statusDate (blank or unparseable) is
// OUTSIDE the window since 2026-09-17 (Praew's decision, review A1). Until then
// such a record "couldn't be aged, so it was kept" — forever, on every ward
// device, with every Daily_Log row it ever had: the legacy discharges from
// before statusDate existed were most of the sync payload and exactly the data
// minimisation this window exists for. They remain in the sheet and in the
// admin archive (includeArchived), where a readmission can still be found.
var ARCHIVE_SYNC_DAYS = 30;
// A write by someone who does not see the archive (a nurse or a doctor) to a record outside the
// ward's sync window is refused, as deletePatient refuses it (Vera, 2026-11-15). Code review,
// 2026-11-19 (H5): a hand-made updatePatient on an infant discharged 90 days ago overwrote the
// record (a blank dob passed the different-infant check) and brought it back as Active, and
// updateWeights and logNursingEntry wrote to it too. Only an admin edits the archive.
var OUTSIDE_WARD_LIST_MSG = "Forbidden — ผู้ป่วยรายนี้อยู่นอกรายชื่อของวอร์ด ให้ admin เป็นผู้แก้";
function _outsideWardList(row, seesArchive) {
  return seesArchive !== true && !!row && !_patientInSyncWindow(row[9], row[16], _wardDateKey());
}
// The order and nursing writes that name a sessionId check the same rule before they run (Vera on
// the H5 fix, 2026-11-19): pharmacyOrders lists every current order of a date whatever the
// infant's status, so a hand-made order for an archived infant reached the TPN room.
var WARD_LIST_WRITES = { logDailyNutrition: true, updateDailyNutrition: true, publishLog: true,
  correctCurrentWeight: true, updateNursingEntry: true, deleteNursingEntry: true };
// Every action that names a patient by `sessionId` and that a doctor or nurse may
// send (ward-scoped access, 2026-11-24). registerPatient and updatePatient carry
// the patient in `patient` and are checked inside registerPatient, under its lock,
// where the new bed is known. The admin-only actions need no ward: an admin holds
// every ward.
var WARD_SCOPED_ACTIONS = { logDailyNutrition: true, updateDailyNutrition: true, publishLog: true,
  correctCurrentWeight: true, updateWeights: true, deletePatient: true, logNursingEntry: true, updateNursingEntry: true,
  acquireLogLock: true, releaseLogLock: true };
// One registry read for the three checks, before any sheet changes: the caller's wards
// (WARD_SCOPED_ACTIONS), the H5 sync window (WARD_LIST_WRITES) and an order's rule
// set (RULE_SET_ACTIONS). A failed read refuses the ward and the rule-set checks. An unknown
// sessionId passes to the action, which answers it as before. When the read
// fails, the ward check refuses (it guards what one ward may see of another);
// the window check alone still lets it through, as before: the threat there is a
// hand-made request, and a Sheets hiccup must not stop an admin's save.
function _patientAccessRefusal(action, sessionId, scope, seesArchive, entry) {
  var checkScope = scope !== null && WARD_SCOPED_ACTIONS.hasOwnProperty(action);
  var checkWindow = seesArchive !== true && WARD_LIST_WRITES.hasOwnProperty(action);
  // The order's rule set (_ruleSetRefusal), from the same read, for every role.
  var checkSet = RULE_SET_ACTIONS.hasOwnProperty(action);
  if ((!checkScope && !checkWindow && !checkSet) || !_requiredString(sessionId)) return null;
  var rows;
  try { rows = getSheetPat().getDataRange().getValues(); }
  catch (e) {
    if (checkScope) {
      Logger.log("ward-scope check: the registry read failed, so the request was refused");
      return { error: WARD_SCOPE_UNREADABLE_MSG, code: "ServiceUnavailable", retryable: true };
    }
    // An order whose rule set cannot be read is refused too, an admin's included: no
    // later read checks the set (Vera, 2026-11-25). Retryable, like the ward check.
    if (checkSet) {
      Logger.log("rule-set check: the registry read failed, so the order was refused");
      return { error: RULE_SET_UNREADABLE_MSG, code: "ServiceUnavailable", retryable: true };
    }
    Logger.log("ward-list check skipped: the registry read failed");
    return null;
  }
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) !== String(sessionId)) continue;
    if (checkScope && !_inScope(scope, _patientWardOfRow(rows[i]))) return { error: WARD_SCOPE_MSG, code: "WardScope" };
    if (checkWindow && _outsideWardList(rows[i], seesArchive)) return { error: OUTSIDE_WARD_LIST_MSG };
    if (checkSet) return _ruleSetRefusal(rows[i], entry, !RULE_SET_STORED_ONLY.hasOwnProperty(action));
    return null;
  }
  return null;
}
function _patientInSyncWindow(statusValue, statusDateValue, todayKey) {
  if (_onUnitStatus(statusValue)) return true;
  if (!statusDateValue) return false;
  var changed = _wardDateKey(statusDateValue instanceof Date ? statusDateValue
    : String(statusDateValue).slice(0, 10));
  if (!changed) return false;
  var days = (Date.parse(todayKey + "T00:00:00Z") - Date.parse(changed + "T00:00:00Z")) / 86400000;
  return days <= ARCHIVE_SYNC_DAYS;
}

// ── Bounded Daily_Log read (2026-09-17 perf review, proven by equivalence) ──
// The sync used to read the WHOLE Daily_Log — every row, all 38 columns,
// calcInputJson included — and then throw away the rows of every patient
// outside the window. What is always true: rows are only ever added by
// appendRow (create, revision) and removed by deleteRow, both of which keep
// the relative order of every other row. So every row of the in-window
// patients is found by one narrow read of column B, then fetched as at most
// SYNC_MAX_BLOCKS contiguous blocks; the rows between blocks belong to
// patients outside the window and are never read.
//
// No lock (a sync must not queue behind saves), so a delete or a hand-inserted
// row between the column-B read and a block read could shift rows. Each
// block's column B is compared against the first read and the last row is
// re-checked; ANY disagreement falls back to the old full read. The result is
// therefore always identical to a getDataRange() snapshot taken at some instant.
var SYNC_MAX_BLOCKS = 4;
var SYNC_MIN_SPLIT_GAP = 200;   // rows; smaller gaps are cheaper to read through than to split

function _planLogBlocks(hits) {
  var gaps = [];
  for (var i = 1; i < hits.length; i++) {
    var g = hits[i] - hits[i - 1];
    if (g > SYNC_MIN_SPLIT_GAP) gaps.push({ at: i, size: g });
  }
  gaps.sort(function (a, b) { return b.size - a.size || a.at - b.at; });
  var cuts = gaps.slice(0, SYNC_MAX_BLOCKS - 1)
    .map(function (x) { return x.at; })
    .sort(function (a, b) { return a - b; });
  var blocks = [], from = 0;
  for (var c = 0; c < cuts.length; c++) {
    blocks.push([hits[from], hits[cuts[c] - 1]]);
    from = cuts[c];
  }
  blocks.push([hits[from], hits[hits.length - 1]]);
  return blocks;
}

// Returns Daily_Log data rows (header excluded) in sheet order: a superset of
// every row whose sessionId is in `inWindow`, and never a row out of order.
function _readLogRowsFor(sheet, inWindow) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  var n = lastRow - 1;
  var sidCol = sheet.getRange(2, 2, n, 1).getValues();
  var hits = [];
  for (var r = 0; r < n; r++) {
    var s = String(sidCol[r][0] || "");
    if (s && inWindow[s]) hits.push(r);
  }
  if (!hits.length) return [];
  var blocks = _planLogBlocks(hits);
  var width = Math.min(LOG_SYNC_WIDTH, sheet.getMaxColumns());
  var out = [];
  for (var b = 0; b < blocks.length; b++) {
    var start = blocks[b][0], end = blocks[b][1];
    var vals = sheet.getRange(2 + start, 1, end - start + 1, width).getValues();
    for (var k = 0; k < vals.length; k++) {
      if (String(vals[k][1] || "") !== String(sidCol[start + k][0] || "")) return _fullLogRows(sheet);
      out.push(vals[k]);
    }
  }
  if (sheet.getLastRow() !== lastRow) return _fullLogRows(sheet);
  return out;
}
function _fullLogRows(sheet) {
  return sheet.getLastRow() > 0
    ? sheet.getDataRange().getValues().slice(1).map(function (r) { return r.slice(0, LOG_SYNC_WIDTH); })
    : [];
}

// `opts.scope` (ward-scoped access, 2026-11-24) is _wardScope's answer for the
// caller. null, or no `scope` key, is every ward (an admin, and every editor-run
// caller); otherwise a patient outside the caller's wards is left out before
// anything of theirs is read, exactly like one outside the sync window.
function getActivePatients(opts) {
  var includeArchived = !!(opts && opts.includeArchived);
  var scope = (opts && opts.scope) ? opts.scope : null;
  var todayKey = _wardDateKey();
  var ss = _book();
  var sheetPat = getSheetPat(ss);
  var sheetLog = getSheetLog(ss);
  var patData = sheetPat.getLastRow() > 0 ? sheetPat.getDataRange().getValues() : [[]];

  // Decide the patient set first, so log rows for anyone outside it are
  // never read, let alone serialised.
  var inWindow = {}, anyInWindow = false;
  for (var k = 1; k < patData.length; k++) {
    var kid = String(patData[k][0] || "");
    if (!kid) continue;
    if (!_inScope(scope, _patientWardOfRow(patData[k]))) continue;
    if (includeArchived || _patientInSyncWindow(patData[k][9], patData[k][16], todayKey)) {
      inWindow[kid] = true;
      anyInWindow = true;
    }
  }

  // The archive wants every registered patient, so the column-B pass would
  // only add a read: it goes straight to the full snapshot, exactly as before.
  var logRows = !anyInWindow ? []
    : includeArchived ? _fullLogRows(sheetLog)
    : _readLogRowsFor(sheetLog, inWindow);
  var logMap = {};
  for (var i = 0; i < logRows.length; i++) {
    var row = logRows[i];
    var sid = String(row[1] || "");
    if (!sid || !inWindow[sid]) continue;
    if (!logMap[sid]) logMap[sid] = [];
    // A superseded row (AL set) is the old copy of a Submitted order, left
    // behind when a revision replaced it (updateDailyNutrition's revision
    // branch). The revision is its own row, and every client drops the old
    // copy on arrival (data.js normalizeLogEntries). So the ward sync no
    // longer sends it: a revised order used to cross the wire twice, full
    // calcInputJson and all (login speed, 2026-09-24). The ward payload is
    // therefore exactly the old one minus those rows, with the same keys in
    // the same order (the key is made first). The admin archive still sends
    // them, exactly as before.
    if (!includeArchived && String(row[37] || "")) continue;
    logMap[sid].push({
      // _fmtDate, not String(): Sheets parses the "YYYY-MM-DD" we append into a
      // real date value, so String() yields "Sun Aug 17 2026 00:00:00 GMT+0700
      // (Indochina Time)" — which matches no date string the client compares it
      // against, breaking "logged today", the needs-entry count and the
      // one-entry-per-date guard. Every other date column already goes through
      // this helper; this one was missed.
      ts:         _fmtDate(row[0]),
      dol:        Number(row[2]  || 0),
      weight:     Number(row[3]  || 0),
      fluid:      Number(row[4]  || 0),
      gir:        Number(row[5]  || 0),
      pro:        Number(row[6]  || 0),
      kcal:       Number(row[7]  || 0),
      na:         Number(row[8]  || 0),
      k:          Number(row[9]  || 0),
      ca:         Number(row[10] || 0),
      p:          Number(row[11] || 0),
      enVolPerKg: Number(row[12] || 0),
      route:      String(row[13] || ""),
      status:     String(row[14] || "submitted"),
      submittedBy:    String(row[15] || ""),
      calcInput:      _parseJson(row[24], null),
      entryId:        String(row[25] || ""),
      lastModified:   String(row[26] || ""),
      lastModifiedBy: String(row[27] || ""),
      ioInput:        Number(row[28] || 0),
      ioOutput:       Number(row[29] || 0),
      drainContent:   Number(row[30] || 0),
      published:      String(row[33] || ""),
      publishedBy:    String(row[34] || ""),
      revisionNumber: Number(row[35] || 1),
      revisionOf:     String(row[36] || ""),
      supersededAt:   String(row[37] || ""),
    });
  }

  // Nursing_Log rows for the same patient set (UX roadmap #4). The tab is looked
  // up by name and never created here — a read must not add a tab to the live
  // Sheet, and "no tab yet" simply means "no records yet". Blank cells come back
  // null, not 0: a blank is "not recorded", and neither the Calculator's
  // Intake/Output prefill nor a 24-h total may read it as a measured zero.
  // Every row for an in-window patient, like Daily_Log: a nursing row is a
  // tenth the size of an order row, and one per infant per day.
  // Only while the nursing form is switched on (_nursingEnabled). Off, the
  // payload keeps the shape it had before the nursing form — no `nursing` key
  // at all — which is what tells the frontend to keep the old workflow.
  var nursingOn = (opts && typeof opts.nursingOn === "boolean") ? opts.nursingOn : _nursingEnabled();
  var nursingMap = {};
  var sheetNursing = (anyInWindow && nursingOn) ? ss.getSheetByName("Nursing_Log") : null;
  var nLast = sheetNursing ? sheetNursing.getLastRow() : 0;
  if (nLast > 1) {
    var nRows = sheetNursing.getRange(2, 1, nLast - 1, Math.min(NURSING_WIDTH, sheetNursing.getMaxColumns())).getValues();
    for (var q = 0; q < nRows.length; q++) {
      var nr = nRows[q];
      var nsid = String(nr[1] || "");
      if (!nsid || !inWindow[nsid]) continue;
      if (!nursingMap[nsid]) nursingMap[nsid] = [];
      nursingMap[nsid].push({
        ts:             _fmtDate(nr[0]),
        ivInMl:         _numOrNull(nr[2]),
        enInMl:         _numOrNull(nr[3]),
        feedType:       String(nr[4] || ""),
        urineMl:        _numOrNull(nr[5]),
        drainMl:        _numOrNull(nr[6]),
        stoolCount:     _numOrNull(nr[7]),
        entryId:        String(nr[8] || ""),
        enteredBy:      String(nr[9] || ""),
        lastModified:   String(nr[10] || ""),
        lastModifiedBy: String(nr[11] || ""),
      });
    }
  }

  var patients = [];
  for (var j = 1; j < patData.length; j++) {
    var p = patData[j];
    var sessionId = String(p[0] || "");
    if (!sessionId || !inWindow[sessionId]) continue;
    patients.push({
      sessionId:     sessionId,
      name:          String(p[1] || ""),
      initials:      String(p[2] || ""),
      bw:            Number(p[3] || 0),
      ga:            Number(p[4] || 0),
      sex:           String(p[5] || "boys"),
      dob:           _fmtDate(p[6]),
      admissionDate: _fmtDate(p[7]),
      twinSuffix:    String(p[8] || ""),
      status:        String(p[9] || "Active"),
      currentBed:    String(p[10] || ""),
      diagnosis:     String(p[11] || ""),
      weights:       _parseJson(p[12], [{ dol: 1, w: Number(p[3] || 0) }]),
      lengths:       _parseJson(p[13], []),
      hcs:           _parseJson(p[14], []),
      bedHistory:    _parseJson(p[15], []),
      statusDate:    _fmtDate(p[16]),
      multiplesCount: Number(p[17] || 0),
      pnIndication:  String(p[18] || ""),
      liverDysfunction: p[19] === true,
      renalDysfunction: p[20] === true,
      // V as stored, "" when blank: data.js ruleSetKnown opens no patient page on a set it does not hold.
      ruleSet:       _storedRuleSet(p),
    });
  }
  var out = { patients: patients, log: logMap, ts: new Date().toISOString() };
  if (nursingOn) out.nursing = nursingMap;
  return out;
}

// ── Shared sync payload cache (Praew's decision 2026-09-17: 5 minutes) ───────
// N ward tabs polling every 4 minutes cost one sheet read per data change
// instead of N. Keyed on (variant, ward date, DATA_VERSION). DATA_VERSION is a
// Script Property replaced by every write to Patient_Registry or Daily_Log —
// in the `finally` of each locked write, so INSIDE the lock and after the
// write (see _bumpDataVersion) — which makes a save visible to the very next
// sync, from any device. The version is read BEFORE the sheets, so a payload
// built from a pre-write read can only ever be stored under the pre-write
// version, which no later reader asks for.
//
// Not seen by any write path: hand edits in the Sheets UI. onEdit bumps the
// version for typed edits to either tab; a STRUCTURAL hand edit (deleting or
// sorting rows, which fires no onEdit) is served stale for at most
// SYNC_CACHE_TTL_SECONDS.
//
// CacheService caps one value at 100 KB, so the JSON is gzipped, base64'd and
// split into chunks; the head (the chunk count) is written last, so a reader
// never sees a head without its chunks, and an evicted chunk is just a miss.
// Any cache failure degrades to an ordinary read — never to an error.
//
// Audit is unaffected: doPost writes the readRegistry row before asking for
// the payload, so a cache hit is audited exactly like a sheet read. Rolling
// back to a version without this code is clean: it neither reads DATA_VERSION
// nor the sync keys, which then simply expire.
//
// The prefix names the payload's SHAPE, and moves whenever the shape does, so
// a new deploy never serves a payload the code before it cached. sync2_ since
// 2026-09-24, when the payload gained `nursing` (UX roadmap #4), and "+n" in
// the variant while the nursing switch is on (_nursingEnabled): the frontend
// takes a payload WITH `nursing` as the sign that this backend refuses a
// nurse's order write (D5), so a payload of the other shape must never be
// served across a deploy or a flip of the switch — for up to
// SYNC_CACHE_TTL_SECONDS it would show nurses a Submit the server refuses, or
// hide the one it accepts.
var SYNC_CACHE_ENABLED = true;
var SYNC_CACHE_TTL_SECONDS = 300;
var SYNC_CACHE_CHUNK_CHARS = 90000;
var SYNC_CACHE_MAX_CHUNKS = 40;          // ~3.6 MB base64; beyond that, don't cache
var DATA_VERSION_KEY = "DATA_VERSION";

// sync3_ since ward-scoped access (2026-11-24): the payload is the caller's
// wards' patients, so the key carries the ward set (_scopeKey: "*" every ward,
// "-" none, else "NICU+SCN"), and one ward's reply is never served to another
// (test/verify-ward-scope.cjs § 3). `scopeKey` left out is "*".
// sync4_ since 2026-12-23, when each patient gained `ruleSet`.
function _syncCacheKey(includeArchived, todayKey, version, nursingOn, scopeKey) {
  // "+n": the nursing switch is part of the shape, so flipping it is seen on
  // the very next sync — no write has to bump DATA_VERSION first.
  return "sync4_" + (includeArchived ? "all" : "ward") + (nursingOn ? "+n" : "") + "@" + (scopeKey || "*") + "_" + todayKey + "_" + version;
}
// A DATA_VERSION that a write could not move: while this key is in the cache, no
// reply cached under that version is served, whichever ward set it is for
// (_syncCacheGet). It outlives every reply cached before it.
var SYNC_STALE_TTL_SECONDS = 2 * SYNC_CACHE_TTL_SECONDS;
function _syncStaleKey(version) {
  return "syncstale_" + version;
}
// Every ward set a reply can be cached under: every ward, none, and each
// non-empty set of the table's keys (2^n - 1 of them; 3 for NICU and SCN). Past
// six wards only "*" and "-" are listed, and the list only frees memory early:
// the new DATA_VERSION makes every older key one no reader asks for, and a
// version that could not be moved is marked stale (_syncStaleKey; thirteen
// wards since 2026-12-26).
function _scopeKeysToDrop() {
  var out = ["*", "-"];
  var n = WARD_KEYS.length;
  if (n > 6) return out;
  for (var mask = 1; mask < (1 << n); mask++) {
    var keys = [];
    for (var b = 0; b < n; b++) if (mask & (1 << b)) keys.push(WARD_KEYS[b]);
    out.push(keys.join("+"));
  }
  return out;
}
function _dataVersion() {
  return PropertiesService.getScriptProperties().getProperty(DATA_VERSION_KEY) || "0";
}
// Call inside the script lock, after (in practice: in the finally of) any
// write to Patient_Registry or Daily_Log — and from any editor-run function
// that writes either tab. Never throws: a failed bump must not fail a save that
// has already landed. The current heads are dropped first, and if setProperty
// then fails the old version is marked stale, so the next reader of any ward
// set misses and rebuilds from the sheet.
// Pinned by test/verify-review-0917-backend-sync.cjs, which fails if a
// function that takes the script lock and touches either tab does not bump.
function _bumpDataVersion() {
  try {
    var props = PropertiesService.getScriptProperties();
    var old = props.getProperty(DATA_VERSION_KEY) || "0";
    var today = _wardDateKey();
    try {
      // Every variant of the current heads — with and without the nursing
      // switch's "+n", whichever state the switch is in right now, and for
      // every ward set (a write drops every ward's cached reply).
      var heads = [];
      _scopeKeysToDrop().forEach(function (sk) {
        heads.push(_syncCacheKey(false, today, old, false, sk), _syncCacheKey(true, today, old, false, sk),
          _syncCacheKey(false, today, old, true, sk), _syncCacheKey(true, today, old, true, sk));
      });
      CacheService.getScriptCache().removeAll(heads);
    } catch (e1) { /* cache unavailable: nothing to drop */ }
    try {
      props.setProperty(DATA_VERSION_KEY, Utilities.getUuid());
    } catch (e2) {
      // The heads above cover every ward set only up to six wards. The version
      // has not moved, so mark it: replies cached under it are not served.
      CacheService.getScriptCache().put(_syncStaleKey(old), "1", SYNC_STALE_TTL_SECONDS);
      throw e2;
    }
  } catch (e) { Logger.log("_bumpDataVersion failed: " + e.message); }
}
// `staleKey` (_syncStaleKey of the key's version) is read in the same call as
// the head: a version marked stale is a miss.
function _syncCacheGet(key, staleKey) {
  try {
    var cache = CacheService.getScriptCache();
    var got = cache.getAll(staleKey ? [key, staleKey] : [key]);
    if (staleKey && got[staleKey] != null) return null;
    var head = got[key];
    var n = head ? parseInt(head, 10) : 0;
    if (!(n > 0) || n > SYNC_CACHE_MAX_CHUNKS) return null;
    var keys = [];
    for (var i = 0; i < n; i++) keys.push(key + "_" + i);
    var parts = cache.getAll(keys);
    var b64 = "";
    for (var j = 0; j < n; j++) {
      if (parts[keys[j]] == null) return null;
      b64 += parts[keys[j]];
    }
    return Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(b64), "application/x-gzip")).getDataAsString("UTF-8");
  } catch (e) { return null; }
}
function _syncCachePut(key, body) {
  try {
    var b64 = Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(body, "application/json")).getBytes());
    var n = Math.ceil(b64.length / SYNC_CACHE_CHUNK_CHARS);
    if (n < 1 || n > SYNC_CACHE_MAX_CHUNKS) return;
    var map = {};
    for (var i = 0; i < n; i++) map[key + "_" + i] = b64.substr(i * SYNC_CACHE_CHUNK_CHARS, SYNC_CACHE_CHUNK_CHARS);
    var cache = CacheService.getScriptCache();
    cache.putAll(map, SYNC_CACHE_TTL_SECONDS);
    cache.put(key, String(n), SYNC_CACHE_TTL_SECONDS);
  } catch (e) { Logger.log("sync cache put skipped: " + e.message); }
}

// The JSON text doPost returns for getActivePatients. Byte-identical to
// JSON.stringify(getActivePatients(opts)) — same keys, same order — except
// that `ts` is always fresh, including on a cache hit. `stats` (optional) is
// filled with { cache: "hit" | "miss" | "off" } for the timing line.
// `opts.scope` as getActivePatients. The reply also says which wards it holds
// (`wards`, table order; every ward for an admin), beside `ts` and outside the
// cache, so the ward page shows the caller's wards (ward-scoped access).
function getActivePatientsJson(opts, stats) {
  var includeArchived = !!(opts && opts.includeArchived);
  var scope = (opts && opts.scope) ? opts.scope : null;
  // The nursing switch is read ONCE for both the cache key and the payload: a
  // Script Properties hiccup between two reads would otherwise cache a payload
  // of one shape under the other shape's key, for SYNC_CACHE_TTL_SECONDS.
  var nursingOn = _nursingEnabled();
  var key = null, staleKey = null;
  if (SYNC_CACHE_ENABLED) {
    try {
      var version = _dataVersion();
      key = _syncCacheKey(includeArchived, _wardDateKey(), version, nursingOn, _scopeKey(scope));
      staleKey = _syncStaleKey(version);
    } catch (e) { key = null; }
  }
  var body = key ? _syncCacheGet(key, staleKey) : null;
  if (stats) stats.cache = !key ? "off" : body == null ? "miss" : "hit";
  if (body == null) {
    var payload = getActivePatients({ includeArchived: includeArchived, nursingOn: nursingOn, scope: scope });
    body = JSON.stringify({ patients: payload.patients, log: payload.log, nursing: payload.nursing });
    if (key) _syncCachePut(key, body);
  }
  return body.slice(0, -1) + ',"wards":' + JSON.stringify(_scopeWards(scope)) +
    ',"ts":' + JSON.stringify(new Date().toISOString()) + "}";
}

// ── Server-side plausibility validation ─────────────────────────
// The client forms cap ranges with <input min/max> (registry.jsx doesn't
// even set an upper bound), but doPost is reachable directly — curl, a
// stale bundle, or DevTools skips the browser entirely. Nothing before this
// stopped BW=50000 or GA=200 landing in Patient_Registry/Daily_Log.
// These are sanity bounds (physically-plausible NICU values), not clinical
// targets — targets stay in data.js/TPN_TARGETS and drive UI guidance, not
// write rejection. Throws; every call site here already runs inside
// doPost's try/catch, which turns the message into jsonOut({error}).
// EPSILON: these bounds are compared against figures the calculator derived by
// floating-point arithmetic, and an order whose energy read exactly
// 200 kcal/kg/d arrived as 200.00000000000003 and was refused — naming a number
// the ward could see was inside the range it was told it had left
// (2026-09-23). Nothing rounds a figure at write time (client or server), so
// this epsilon is the only thing keeping a plausibility check from splitting
// hairs in the twelfth decimal and refusing an order the ward was told was in
// range.
var RANGE_EPSILON = 1e-9;
// The refusal a nurse actually sees. It used to surface as raw English inside a
// Thai toast — "บันทึกไม่สำเร็จ: Energy (kcal/kg/d) out of range (0–200):
// 200.00000000000003" — at the bedside, mid-order. The label stays in the
// clinical English the ward's own forms use; the sentence around it does not.
function _rangeError(label, val, min, max) {
  return new Error(
    "ค่า " + label + " = " + val + " อยู่นอกช่วงที่ระบบรับได้ (" + min + "–" + max + ") — " +
    "ตรวจสอบตัวเลขอีกครั้ง หากค่านี้ถูกต้องจริง กรุณาแจ้งผู้ดูแลระบบ");
}
function _checkRange(val, min, max, label) {
  if (val === "" || val == null) return;
  var n = Number(val);
  if (!isFinite(n)) throw new Error("ค่า " + label + " ต้องเป็นตัวเลข: " + val);
  if (n < min - RANGE_EPSILON || n > max + RANGE_EPSILON) {
    throw _rangeError(label, val, min, max);
  }
}

// Mirrors data.js admissionDateIssue, with two concessions this side needs.
//
// Blank passes: a legacy row may genuinely have no admission date, and the
// client blocks saving one (registry.jsx) — refusing it here as well would
// only lock the record against the correction that fixes it.
//
// An UNCHANGED stored value passes, exactly as _checkSex allows a legacy sex
// through: this runs on every edit, so refusing a bad date the editor never
// touched would make that record uncorrectable in any other respect. A new or
// changed bad date is refused.
//
// "Future" allows one day of slack. The script's timezone and the ward
// workstation's need not agree, and a legitimate admission entered late in the
// evening must never be refused for being a few hours ahead of the server's
// idea of today. A Buddhist-era year is 543 years out and a typo is days or
// months out, so nothing this check exists for slips through the gap.
var ADMIT_DATE_MIN_GS = "2000-01-01";
function _checkAdmissionDate(val, storedOrNull, label) {
  if (val === "" || val == null) return;
  var s = String(_fmtDate(val)).trim();
  if (!s) return;
  if (storedOrNull != null && s === String(_fmtDate(storedOrNull)).trim()) return;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s))
    throw new Error("ค่า " + label + " ไม่ถูกต้อง (" + s + ") — ใช้รูปแบบ ปี-เดือน-วัน ค.ศ.");
  var today = _fmtDate(new Date());
  var year = Number(s.slice(0, 4)), nowYear = Number(String(today).slice(0, 4)) || year;
  if (year >= nowYear + 400)
    throw new Error("ค่า " + label + ": ปี " + year + " เป็นปี พ.ศ. — กรอกเป็น ค.ศ. (" + (year - 543) + ")");
  var tomorrow = _fmtDate(new Date(new Date().getTime() + 86400000));
  if (s > tomorrow)
    throw new Error("ค่า " + label + " (" + s + ") เป็นวันในอนาคต — ตรวจสอบอีกครั้ง");
  if (s < ADMIT_DATE_MIN_GS)
    throw new Error("ค่า " + label + " (" + s + ") เก่าเกินกว่าที่ระบบรับได้");
}

// Size caps on the registry's text (attack pass 2026-10-30, A10). None of these
// had one, and every ward device syncs them on every poll. A refusal here stops a
// save at the bedside, so each cap sits well above what the Register and Edit
// forms make: a name is two letters and two letters (5 characters, data.js
// composePatientName) and initials 2, a bed is at most "iso 12-3", a twin is one
// letter, a date 10. Diagnosis is the one box with no shape: a one-line input, so
// 2,000 is a long problem list several times over. An older record can hold more
// (a full name typed before 2026-09-25, a cell typed by hand), so an UNCHANGED stored
// value passes, by the rule _checkAdmissionDate gives: refusing what the editor never
// touched would make that record uncorrectable in any other respect. The date
// fields are here because the date check reads only their first ten characters, and
// the whole text is what gets written. The refusal never repeats the text.
var PATIENT_TEXT_MAX = {
  name: { max: 200, label: "Name" }, initials: { max: 40, label: "Initials" },
  diagnosis: { max: 2000, label: "Diagnosis" }, currentBed: { max: 60, label: "Bed" },
  twinSuffix: { max: 20, label: "Twin letter" }, dob: { max: 40, label: "Date of birth" },
  admissionDate: { max: 40, label: "Admit date" }, statusDate: { max: 40, label: "Status date" },
  // The dropdown's own 8 options top out at 21 characters ("Feeding intolerance");
  // 60 leaves room without opening this one up into a free-text box.
  pnIndication: { max: 60, label: "Indication for PN" },
};
function _checkPatientText(m, storedRow) {
  var same = function (v) { return String(v == null ? "" : v).trim().replace(/\s+/g, " "); };
  for (var f in PATIENT_TEXT_MAX) {
    if (!Object.prototype.hasOwnProperty.call(PATIENT_TEXT_MAX, f)) continue;
    var cap = PATIENT_TEXT_MAX[f], text = String(m[f] == null ? "" : m[f]);
    if (text.length <= cap.max) continue;
    if (storedRow && same(text) === same(_storedPatient(storedRow)[f])) continue;
    throw new Error("ค่า " + cap.label + " ยาวเกินที่ระบบรับได้ (" + text.length + " ตัวอักษร รับได้ไม่เกิน " + cap.max +
      ") — แก้ให้สั้นลงแล้วบันทึกอีกครั้ง");
  }
}

function _validatePatient(p) {
  // An older child's form (PAED_SET): the weight at the start, in grams on the record and read in kg, and neither a
  // GA nor multiples. Whether the record may be one is registerPatient's question, asked on the stored row.
  var paed = _claimsPaed(p);
  if (paed) {
    if (p.bw === "" || p.bw == null || !isFinite(Number(p.bw)) || !(Number(p.bw) > 0))
      throw new Error("กรอก Weight at start (kg) เป็นตัวเลขที่มากกว่า 0");
    _checkRange(Number(p.bw) / 1000, 0, PAED_LIMITS.weightKgMax, "Weight at start (kg)");
    var blankOrZero = function (v) { return v == null || String(v).trim() === "" || Number(v) === 0; };
    if (!blankOrZero(p.ga) || String(p.twinSuffix == null ? "" : p.twinSuffix).trim() !== "" || !blankOrZero(p.multiplesCount))
      throw new Error("ยังไม่ได้บันทึก มีค่า GA หรือ Multiples ติดมากับฟอร์มเด็กโต ฟอร์มนี้ไม่มีสองช่องนี้ รีเฟรชหน้าแล้วบันทึกใหม่");
  } else {
  if (p.bw === "" || p.bw == null || !isFinite(Number(p.bw)))
    throw new Error("ต้องระบุน้ำหนักแรกเกิด (g) เป็นตัวเลข");
  if (p.ga === "" || p.ga == null || !isFinite(Number(p.ga)))
    throw new Error("ต้องระบุ GA (สัปดาห์) เป็นตัวเลข");
  _checkRange(p.bw, 200, 6000, "Birth weight (g)");
  _checkRange(p.ga, 22, 44, "GA (weeks)");
  // GA is stored as WW.D shorthand, where D is a day count, not a decimal
  // fraction of a week. Reject 27.9/28.7 and extra precision at the API edge.
  var ga10 = Number(p.ga) * 10;
  var gaDay = Math.round(ga10) % 10;
  if (Math.abs(ga10 - Math.round(ga10)) > 0.000001 || gaDay > 6)
    throw new Error("GA ต้องอยู่ในรูป WW.D โดยวันเป็น 0–6: " + p.ga);
  _checkRange(p.multiplesCount, 0, 10, "multiplesCount");
  }
  // The dates are checked against the STORED row, so they are validated in
  // registerPatient beside _checkSex rather than here. See _checkAdmissionDate.
  // The measurement arrays are part of the record every ward device renders.
  // They were never validated here (2026-09-17 review, SEC-B3), so one
  // registerPatient with weights "x" or [null] was stored, synced to every
  // device, and threw inside the registry render — one API call took the whole
  // ward's Patients screen down. Same validator as updateWeights, so neither
  // path accepts what the other would refuse.
  _validateMeasureArray(p.weights, "weights", true, paed);
  _validateMeasureArray(p.lengths, "lengths", true, paed);
  _validateMeasureArray(p.hcs, "hcs", true, paed);
  _validateMeasureArray(p.bedHistory, "bedHistory", true);
}

// The stored name is two letters of the first name and two of the surname,
// "สม จด" (data.js namePart and composePatientName; registry.jsx cuts what is
// typed since 2026-09-25). The server cuts it the same way, so a hand-made
// POST, a client older than 2026-09-25 or any other caller cannot store a
// full name in Patient_Registry (Pp, 2026-11-20: "ทำเลย", asked whether the
// backend should cut names to 2+2 letters). A name an edit leaves exactly as
// stored is kept as it is: a two-letter name registered before 2026-09-25, a
// hand-typed cell or an erased row is not rewritten by an unrelated edit.
var NAME_PART_CHARS = 2;
var THAI_CONSONANTS_RE = /[\u0E01-\u0E23\u0E25\u0E27-\u0E2E]/g;
var THAI_SHORT_NAME_RE = /[\u0E01-\u0E2E\u0E30-\u0E39\u0E40-\u0E45]/g;
var HAS_THAI_RE = /[\u0E00-\u0E7F]/;
function _namePart(raw, foreign) {
  var s = String(raw == null ? "" : raw).normalize("NFC");
  if (foreign) {
    var letters = s.normalize("NFD").replace(/[\u0300-\u036F]/g, "").replace(/[^A-Za-z]/g, "")
      .slice(0, NAME_PART_CHARS);
    return letters.charAt(0).toUpperCase() + letters.slice(1).toLowerCase();
  }
  var thai = s.match(THAI_CONSONANTS_RE) || [];
  if (thai.length >= NAME_PART_CHARS) return thai.slice(0, NAME_PART_CHARS).join("");
  return (s.match(THAI_SHORT_NAME_RE) || []).slice(0, NAME_PART_CHARS).join("");
}
function _shortPatientName(name, storedName) {
  var typed = String(name == null ? "" : name).trim();
  if (storedName != null && typed === String(storedName).trim()) return storedName;
  var parts = typed.split(/\s+/).filter(function (x) { return x; });
  if (!parts.length) return "";
  var foreign = !HAS_THAI_RE.test(typed);
  return parts.slice(0, 2).map(function (x) { return _namePart(x, foreign); })
    .filter(function (x) { return x; }).join(" ");
}
// The initials column is two letters ("สจ", data.js nameInitials). The client's
// two letters pass through unchanged; any other value keeps only its first two
// letters (Thai letters and vowels, or Latin), which is not the client's
// per-part rule but stores no more than two characters, so a full name sent as
// initials cannot be stored either (Vera on this change: patientName() shows
// initials when name is blank). Unchanged on an edit, kept as stored.
function _shortInitials(initials, storedInitials) {
  var typed = String(initials == null ? "" : initials).trim();
  if (storedInitials != null && typed === String(storedInitials).trim()) return storedInitials;
  var foreign = !HAS_THAI_RE.test(typed);
  var letters = foreign ? typed.normalize("NFD").replace(/[\u0300-\u036F]/g, "").replace(/[^A-Za-z]/g, "")
    : (typed.match(THAI_SHORT_NAME_RE) || []).join("");
  return Array.from(letters).slice(0, 2).join("");
}

// sex is stored as "boys"/"girls" (the Fenton dataset key). A new registration
// must use one of them (2026-09-17 review, F / UP-S4). An EDIT may carry a
// legacy stored value through unchanged — refusing it would lock the record
// against every other correction — but may not introduce a new invalid one.
var VALID_SEX = { boys: true, girls: true };
function _checkSex(incoming, storedOrNull) {
  var v = String(incoming == null ? "" : incoming).trim();
  if (VALID_SEX[v] === true) return;
  if (storedOrNull !== null && _patientFieldNorm("sex", incoming) === _patientFieldNorm("sex", storedOrNull)) return;
  throw new Error("เพศต้องเป็น boys หรือ girls: " + String(incoming).slice(0, 40));
}

// Patient status is one of four canonical values. A blank or unrecognised value
// (a direct POST, or "Active" with a stray leading space) used to slip past the
// exact-string bed check and stay in the sync window forever while being
// invisible to every client "active" list — a permanent ghost (2026-09-24).
//
// How a status reads, on every server path: the same rule as patientStatus()
// in data.js (Pp, 2026-10-28: "แก้ backend ให้อ่าน status แบบเดียวกับ client").
// Blank is Active. One of the four, whatever its case or surrounding spaces,
// is that status. Anything else stays as typed and is not on the unit. Until
// then the sync window trimmed but matched case, the bed guard compared the
// raw cell, and the write turned an unknown word into Active, so a row typed
// "active" reached no ward device, "Active " held no bed, and "Expird" came
// back onto every ward list at its next save.
var VALID_STATUS = { Active: 1, Discharged: 1, Transferred: 1, Expired: 1 };
// Own keys only: VALID_STATUS["toString"] is Object.prototype's, and truthy,
// so a status of "toString" or "constructor" passed as one of the four and was
// stored (Vera, 2026-10-28).
function _isValidStatus(s) {
  return Object.prototype.hasOwnProperty.call(VALID_STATUS, s);
}
function _readStatus(v) {
  var s = String(v == null ? "" : v).trim();
  if (!s) return "Active";
  if (_isValidStatus(s)) return s;
  for (var k in VALID_STATUS) if (_isValidStatus(k) && k.toLowerCase() === s.toLowerCase()) return k;
  return s;
}
// On the unit: holds a bed, is synced to every ward device. isOnUnit() in data.js.
function _onUnitStatus(v) {
  return _readStatus(v) === "Active";
}
// The status a save writes: canonical, or refused. An unknown word used to be
// written as Active (2026-09-24, so the record surfaced rather than vanished);
// that revived a mistyped "Expird" as an infant holding a bed. Refused now, a
// direct POST cannot store one, and Edit session asks for a status when the
// stored one is not of the four (registry.jsx), so the ward can always save.
function _normStatus(v) {
  var s = _readStatus(v);
  if (!_isValidStatus(s)) {
    throw new Error("Status ต้องเป็น Active, Discharged, Transferred หรือ Expired — " +
      "เลือก status ใน Edit session ก่อนบันทึก");
  }
  return s;
}

// The size cap on calcInput (attack pass 2026-10-30, A10). It had none, and it syncs
// to every ward device on every poll; past 50,000 characters real Sheets refuses the
// cell with a raw English error. A refusal here stops a doctor's save at the bedside, so
// the cap sits well above what a real save makes, measured from the real <Calculator>
// on 2026-11-02: an ordinary bag 940 characters, every box left holding a 19-character
// decimal 1,484, a critical override with 8 alerts and its 300-character reason
// 1,557. test/verify-hardening-1102.cjs §8 fails if a real save passes half this cap.
var CALC_INPUT_MAX_CHARS = 10000;
// The cap is on what a client sent: the server's own orderBy/orderRev/orderAt
// stamp (_withOrderBy) is left out, so it never tips a full order over.
var SERVER_CALC_KEYS = { orderBy: 1, orderRev: 1, orderAt: 1 };
function _checkCalcInputSize(calcInput) {
  var measured = calcInput || {};
  if (typeof measured === "object" && Object.prototype.toString.call(measured) !== "[object Array]") {
    measured = {};
    for (var key in calcInput) {
      if (Object.prototype.hasOwnProperty.call(calcInput, key) && !SERVER_CALC_KEYS[key]) measured[key] = calcInput[key];
    }
  }
  var chars = JSON.stringify(measured).length;
  if (chars > CALC_INPUT_MAX_CHARS) {
    throw new Error("ข้อมูลใบสั่งยาวเกินที่ระบบรับได้ (" + chars + " ตัวอักษร รับได้ไม่เกิน " + CALC_INPUT_MAX_CHARS +
      ") — รีเฟรชหน้าแล้วบันทึกใหม่ ถ้ายังไม่ได้ให้แจ้ง admin");
  }
}

function _validateLogEntry(entry) {
  _checkCalcInputSize(entry.calcInput);
  if (entry.dol === "" || entry.dol == null || !isFinite(Number(entry.dol)))
    throw new Error("ต้องระบุ DOL เป็นตัวเลข");
  if (entry.weight === "" || entry.weight == null || !isFinite(Number(entry.weight)))
    throw new Error("ต้องระบุน้ำหนัก (g) เป็นตัวเลข");
  _checkRange(entry.dol,          1,   400,  "DOL");
  // Widened 2026-09-23, after three refusals of orders that were correct:
  //   • weight floor 300 → 200 g. NeoFeed is used at 22–23 weeks, where a
  //     birth weight in the 300s is ordinary and the smallest reported
  //     survivors are lighter still. 200 g remains a real floor against a
  //     mistyped 20.
  //   • GIR ceiling 20 → 30 mg/kg/min. 20 is not an upper bound on reality:
  //     congenital hyperinsulinism and refractory hypoglycaemia are managed at
  //     25–30, and those are the orders it is most important to be able to
  //     record.
  //   • energy ceiling 200 → 250 kcal/kg/d. A fortified high-density feed plus
  //     lipid passes 200 legitimately, and 200 exactly was refused outright
  //     (see RANGE_EPSILON).
  // These are plausibility bounds, not clinical targets: the calculator's own
  // alerts are what tell a doctor a figure is high. Their job here is only to
  // stop a typo or a direct POST from writing nonsense into the sheet.
  // A draft may come before the infant is weighed, stored as 0 (Pp, 2026-12-24).
  // A submitted order never: Submit, here and in publishDailyLog, needs one.
  if (!(entry.status === "draft" && Number(entry.weight) === 0))
    _checkRange(entry.weight,     200, 8000, "Weight (g)");
  _checkRange(entry.fluid,        0,   300,  "Fluid (mL/kg/d)");
  _checkRange(entry.gir,          0,   30,   "GIR (mg/kg/min)");
  _checkRange(entry.pro,          0,   8,    "Protein (g/kg/d)");
  _checkRange(entry.kcal,         0,   250,  "Energy (kcal/kg/d)");
  _checkRange(entry.na,           0,   15,   "Na (mEq/kg/d)");
  _checkRange(entry.k,            0,   10,   "K (mEq/kg/d)");
  _checkRange(entry.ca,           0,   300,  "Ca (mg/kg/d)");
  _checkRange(entry.p,            0,   200,  "P (mg/kg/d)");
  _checkRange(entry.enVolPerKg,   0,   250,  "EN volume (mL/kg/d)");
  _checkRange(entry.ioInput,      0,   3000, "I/O input (mL/d)");
  _checkRange(entry.ioOutput,     0,   3000, "I/O output (mL/d)");
  _checkRange(entry.drainContent, 0,   3000, "Drain content (mL/d)");
  // The dosing weight. entry.weight is the measured weight; the TPN calc.
  // weight typed over it, which every dose on the order follows, was never
  // checked: an outside review (2026-10-08) saved a 900 g infant's order
  // dosed at 8,500 g. Same bounds as entry.weight (data.js TPN_WT_RANGE_G).
  // tpnWtOverrideG 0 means "no override"; a blank tpnWtG is a row from
  // before UP-C2 recorded it, so neither is refused.
  var ci = entry.calcInput;
  if (ci && typeof ci === "object") {
    _checkRange(ci.tpnWtG, 200, 8000, "TPN calc. weight (g)");
    if (Number(ci.tpnWtOverrideG) !== 0) _checkRange(ci.tpnWtOverrideG, 200, 8000, "TPN calc. weight (g)");
  }
  // The stops (Pp, 2026-10-28). A submitted row is refused when a stop holds,
  // or when it comes with no list: see _stopRefusal. A draft is kept either way.
  if (entry.status !== "draft") {
    var refusal = _stopRefusal(ci, "แอปในแท็บนี้เป็นรุ่นเก่า รีเฟรชหน้าแล้วบันทึกใหม่");
    if (refusal) throw new Error(refusal);
    // A tab opened before the release that moved the printed figures (Pp,
    // 2026-10-29, after Vera): it sends a stop list, so the check above lets
    // it through, and it would go on printing the old sheet. Its draft lands.
    if (_constantsVersionBefore(entry.constantsVersion, MIN_SUBMIT_CONSTANTS_VERSION)) {
      throw new Error("แอปในแท็บนี้เป็นรุ่นเก่า รีเฟรชหน้าแล้วบันทึกใหม่");
    }
  }
}

// The oldest CONSTANTS_VERSION (data.js) a submitted order may be computed on.
// Raise it with a release whose old sheet must not print any more, and deploy
// the backend after that frontend, as with the stop list. 2026-11-18.1 since the release
// of PR #291 (IV lipid 10 kcal/g, the 120 / 75 % enteral switch), Pp, 2026-11-19: "ขยับ".
var MIN_SUBMIT_CONSTANTS_VERSION = "2026-11-18.1";
// "YYYY-MM-DD.N" before "YYYY-MM-DD.N", the number compared as a number. A
// blank or unreadable version is never "before": no live client sends one,
// and this guards against stale tabs, not against a hand-made POST.
function _constantsVersionBefore(v, min) {
  var re = /^(\d{4}-\d{2}-\d{2})\.(\d+)$/;
  var a = re.exec(String(v == null ? "" : v)), b = re.exec(String(min));
  if (!a || !b) return false;
  if (a[1] !== b[1]) return a[1] < b[1];
  return Number(a[2]) < Number(b[2]);
}

// The backend computes no stop (_calcCheck computes the totals, and only
// records), so the app sends the stops that hold, by the
// neofeed-clinical-rules skill's IDs, as calcInput.stops on every save
// (calculator.jsx submitStops). Returns "" when the list is there and empty,
// `staleMsg` when there is no list (a tab opened before the app
// sent one, still running the rules of its day), or the refusal naming the
// stops. Only rule IDs are echoed back. A hand-made POST can still send an
// empty list; no print path trusts it, each recomputes every stop from
// calcInput (calculator.jsx printable). Unlike the provenance columns, which let a
// cached bundle's save land, a submitted row from such a bundle is refused
// (Pp, 2026-10-28), so this check deploys after the frontend that sends the
// list (REFERENCE.md § Backend). Its draft still lands.
function _stopRefusal(ci, staleMsg) {
  var stops = ci && typeof ci === "object" ? ci.stops : undefined;
  if (!Array.isArray(stops)) return staleMsg;
  if (!stops.length) return "";
  var ids = stops.filter(function (s) { return typeof s === "string" && /^CR-[A-Z0-9-]{1,40}$/.test(s); });
  return "ใบสั่งนี้ติด stop" + (ids.length ? " (" + ids.join(", ") + ")" : "") + " ส่งไม่ได้ เก็บเป็น draft ได้";
}

// ── Growth measurement arrays: weights / lengths / hcs / bedHistory ─────────
// One validator for all four (2026-09-17 review, SEC-B3). The old
// _validateWeightsArray returned early for a non-array and skipped null items,
// and registerPatient never called it at all. Every element must be a non-null
// plain object; the arrays are bounded (a JSON cell holds at most 50,000
// characters, and 400 is the DOL ceiling used everywhere else); measurement
// values keep _checkRange's convention that blank/null means "not measured".
//   weights: dol 0–400 integer; w null or 300–8000 g (same bounds as a
//            Daily_Log weight); the inline l/hc MeasurementLogger writes use
//            the length/HC bounds below.
//   lengths: dol 0–400 integer; v null or 20–70 cm.
//   hcs:     dol 0–400 integer; v null or 15–50 cm.
// No length/HC bound existed anywhere in the app to reuse (fenton.jsx's logger
// only drops negatives), so these are the review's plausibility bounds: they
// cover a 22-week infant through a long-stay infant past a year of age.
//   bedHistory: objects whose values are short strings (a bed label, a date).
var MEASURE_ARRAY_MAX = 400;
//   An older child's record (`paed`, PAED_SET): w above 0 to 300 kg in grams, height to 250 cm, HC to 100 cm
//   (PAED_LIMITS); its first row is the start of the stay, filed on dol 1 with the admission date beside it.
function _validateMeasureArray(arr, kind, allowMissing, paed) {
  if (arr == null && allowMissing) return;
  if (!Array.isArray(arr)) throw new Error(kind + " must be an array");
  if (arr.length > MEASURE_ARRAY_MAX) throw new Error(kind + " has more than " + MEASURE_ARRAY_MAX + " entries");
  for (var i = 0; i < arr.length; i++) {
    var el = arr[i];
    var label = kind + "[" + i + "]";
    if (el === null || typeof el !== "object" || Array.isArray(el)) throw new Error(label + " must be an object");
    if (kind === "bedHistory") {
      for (var f in el) {
        if (!Object.prototype.hasOwnProperty.call(el, f)) continue;
        var val = el[f];
        if (val != null && typeof val !== "string" && typeof val !== "number") throw new Error(label + "." + f + " must be text");
        if (String(val == null ? "" : val).length > 100) throw new Error(label + "." + f + " is too long");
      }
      continue;
    }
    var dol = Number(el.dol);
    if (el.dol === "" || el.dol == null || !isFinite(dol) || dol !== Math.floor(dol) || dol < 0 || dol > 400) {
      throw new Error(label + ".dol must be a whole number 0–400: " + String(el.dol).slice(0, 20));
    }
    var lenMin = paed ? 1 : 20, lenMax = paed ? PAED_LIMITS.heightCmMax : 70;
    var hcMin = paed ? 1 : 15, hcMax = paed ? PAED_LIMITS.hcCmMax : 50;
    if (kind === "weights") {
      _checkRange(el.w, paed ? 1 : 200, paed ? PAED_LIMITS.weightKgMax * 1000 : 8000, label + ".w (g)");
      _checkRange(el.l, lenMin, lenMax, label + ".l (cm)");
      _checkRange(el.hc, hcMin, hcMax, label + ".hc (cm)");
    } else if (kind === "lengths") {
      _checkRange(el.v, lenMin, lenMax, label + ".v (cm)");
    } else {
      _checkRange(el.v, hcMin, hcMax, label + ".v (cm)");
    }
  }
}
// _validateMeasureArray's message as sheetHealthReport lists it: English, and
// without the stored value or a bedHistory key, either of which a hand-typed
// cell could fill with a name. "ค่า weights[1].w (g) = 12345 อยู่นอกช่วง…
// (200–8000) — …" reads "weights[1].w (g) is outside 200–8000".
function _measureProblem(msg) {
  return String(msg)
    .replace(/^ค่า /, "")
    .replace(/^(bedHistory\[\d+\])\.[\s\S]* must be text$/, "$1 has a value that is not text")
    .replace(/^(bedHistory\[\d+\])\.[\s\S]* is too long$/, "$1 has a value longer than 100 characters")
    .replace(/ = [\s\S]*?\(([^)]*)\)[\s\S]*$/, " is outside $1")
    .replace(/ ต้องเป็นตัวเลข[\s\S]*$/, " is not a number")
    .replace(/: [\s\S]*$/, "");
}
// Kept by name for anything still calling it; it is now the full validator.
function _validateWeightsArray(weights) {
  _validateMeasureArray(weights, "weights", false);
}

// ── Daily_Log entry date (2026-09-17 review, SEC-B12 / UP-B12) ──────────────
// entry.ts was taken as-is. "2026-9-16", " 2026-09-16" or "2026/09/16" never
// equalled the duplicate guard's "2026-09-16", so a second row for the same
// day was accepted — and Sheets then parsed the odd spelling into the SAME
// date, leaving two rows for one patient-day. It is now normalised (trimmed)
// and must be a real calendar date in YYYY-MM-DD before the guard runs, and
// may not be more than one day past the ward's today (a clock or keying slip,
// not a plan). No ts at all still means the ward's today, as before.
var LOG_DATE_BAD_MSG = "วันที่ของบันทึกไม่ถูกต้อง — ต้องเป็นวันที่จริงในรูปแบบ YYYY-MM-DD";
var LOG_DATE_FUTURE_MSG = "วันที่ของบันทึกเลยวันนี้เกิน 1 วัน — ตรวจสอบวันที่อีกครั้ง";
function _normaliseEntryDate(ts) {
  if (ts === undefined || ts === null || ts === "") return { ts: _wardDateKey() };
  if (typeof ts !== "string") return { error: LOG_DATE_BAD_MSG };
  var s = ts.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return { error: LOG_DATE_BAD_MSG };
  var at = Date.parse(s + "T00:00:00Z");
  if (!isFinite(at) || new Date(at).toISOString().slice(0, 10) !== s) return { error: LOG_DATE_BAD_MSG };
  if (at - Date.parse(_wardDateKey() + "T00:00:00Z") > 86400000) return { error: LOG_DATE_FUTURE_MSG };
  return { ts: s };
}

// Calendar date in the ward's fixed UTC+7 timezone. A server-side fallback is
// still needed even though the current client sends ts: old/cached clients and
// direct API calls can omit it, and UTC would label 00:00–06:59 ICT as yesterday.
function _wardDateKey(value) {
  var d = value instanceof Date ? value : (value == null ? new Date() : new Date(value));
  if (!d || isNaN(d.getTime())) return "";
  return new Date(d.getTime() + 7 * 60 * 60000).toISOString().slice(0, 10);
}

// ── Daily_Log row builder — columns shared by create + update ─
// Returns the first 24 columns (A–X); caller appends calcInputJson/entryId/
// lastModified/lastModifiedBy (Y–AB) since those differ between create/update,
// then ioInput/ioOutput/drainContent (AC–AE — see _ioLogFields below).
function _buildLogRow(sessionId, entry, submittedBy) {
  _validateLogEntry(entry);
  return [
    _sheetSafe(entry.ts || _wardDateKey()),
    _sheetSafe(sessionId),
    _numSafe(entry.dol), _numSafe(entry.weight), _numSafe(entry.fluid),
    _numSafe(entry.gir), _numSafe(entry.pro),    _numSafe(entry.kcal),
    _numSafe(entry.na),  _numSafe(entry.k),      _numSafe(entry.ca),
    _numSafe(entry.p),   _numSafe(entry.enVolPerKg), _sheetSafe(entry.route  || ""),
    _sheetSafe(entry.status === "draft" ? "draft" : "submitted"), _sheetSafe(submittedBy || ""),
    _numSafe(entry.suppMTV, 0), _numSafe(entry.suppVitD_IU, 0),
    _numSafe(entry.suppCa_mg, 0),  _sheetSafe(entry.suppCaType  || ""),
    _numSafe(entry.suppPO4_mmol, 0), _sheetSafe(entry.suppPO4Type || ""),
    _numSafe(entry.suppFe_mg, 0),  _sheetSafe(entry.suppFeType  || ""),
  ];
}

// Intake/Output card fields (AC–AE) — mL/day as entered. Kept as a small
// shared helper since both create and update append the same three columns.
function _ioLogFields(entry) {
  return [_numSafe(entry.ioInput, 0), _numSafe(entry.ioOutput, 0), _numSafe(entry.drainContent, 0)];
}

// Provenance columns AF–AG — which clinical constants and which frontend
// produced this row's numbers. Appended LAST, and nothing may ever be
// inserted ahead of them: Daily_Log is read and written by index (the header
// labels are cosmetic), so a mid-row insert silently reassigns every column
// after it.
//
// Both default to "" rather than throwing. The frontend deploys before the
// backend does, and a save arriving from a cached bundle with no version must
// still land — a failed save at the bedside is worse than a blank cell.
// See data.js CONSTANTS_VERSION for what the value means and when to bump it.
function _provenanceFields(entry) {
  return [_sheetSafe(entry.constantsVersion || ""), _sheetSafe(entry.appVersion || "")];
}

// Publish/revision columns AH–AL — the "Save / Submit / Print" design
// (approved 2026-09-10): a saved row starts as a draft (published blank),
// editable in place. An explicit Submit calls publishDailyLog() and locks
// it. Editing a published row afterward never overwrites it — see the
// branch in updateDailyNutrition — it appends a new row instead, with
// revisionNumber bumped and revisionOf pointing back at the row it replaces.
// Used only for a brand-new row (revision 1 of a fresh date); the revision
// path in updateDailyNutrition builds its own values for revisionNumber/
// revisionOf directly, since those depend on the row being replaced.
//
// All five are server-managed, so NOTHING here comes from the client
// (2026-09-17 review, SEC-B2). entry.revisionNumber/revisionOf used to be
// honoured: a create could claim to be "revision 7 of <anything>", and a
// revisionOf of "=IMPORTXML(...)" was stored as text, read back without its
// apostrophe, and written back live by the next ordinary draft edit.
function _revisionFields(entry) {
  return [
    "", // published — set only by publishDailyLog
    "", // publishedBy
    1,  // revisionNumber — a new row is always revision 1
    "", // revisionOf — set only by the revision path
    "", // supersededAt — set only when a later revision replaces this row
  ];
}

// Sticker figures, AM (TPN room, Pp 2026-10-30). What calculator.jsx computed
// for the TPN unit's three stickers, stored as sent once they pass the checks
// below. _calcCheck computes them again once the order is saved and records a
// mismatch, but nothing is refused on it. "" for a bag-less order, and for a
// tab from before the release, which sends none (the TPN-room page will not
// print such an order and says to save it again).
//
// The TPN-room page prints from these figures alone (design D1), so this is the
// last place that can refuse a wrong one. An attack pass on 2026-10-30 stored
// DOL 25 on a DOL 10 row, D50W -5, KCl "abc" and a patient name in here. What
// it checks is form and belonging, not whether a dose is right: a wrong but
// well-formed figure still lands, because judging it would take the bag
// arithmetic. A figure has no minus sign: no dose is negative, and
// stickerFigures has no figures for an order that would print one.
var PRINT_JSON_MAX_CHARS = 8000;
// These lists mirror stickerFigures in data.js and must move with it: Apps
// Script cannot import data.js. test/verify-pharmacy-backend-1030.cjs §13
// compares them with what stickerFigures makes, so a key added on one side only
// fails there. A changed schema also needs a new v.
var PRINT_JSON_TOP_FIGURES = ["dol", "dosingWeightKg", "factor", "deliveredMl", "deadMl", "preparedMl"];
var PRINT_JSON_TOP_KEYS = ["v", "constantsVersion", "orderDate"].concat(PRINT_JSON_TOP_FIGURES, ["stockMl", "delivered", "critical"]);
var PRINT_JSON_STOCK_KEYS = ["d50w", "aminoven10", "amiparen10", "aminoplasmal15", "nacl20", "glycophos", "k2hpo4",
  "naAcetate", "kcl", "mgso4_10", "caGluconate", "soluvit", "peditrace", "heparin", "wfi", "znso4", "addamel"];
var PRINT_JSON_DELIVERED_FIGURES = ["dextrosePct", "dextroseG", "aminoAcidPct", "naMeq", "kMeq", "caMg", "mgMg",
  "phosphateMg", "acetateMeq", "clMeq", "znMg", "soluvitMl", "peditraceMl", "addamelMl", "heparinUnits", "osmolarity", "kcal"];
var PRINT_JSON_DELIVERED_KEYS = PRINT_JSON_DELIVERED_FIGURES.concat(["aminoAcidG"]);
var PRINT_JSON_AMINO_KEYS = ["aminoven10", "amiparen10", "aminoplasmal15"];
var PRINT_JSON_CRITICAL_KEYS = ["alerts", "reason"];
// The calc has no volume for Addamel, so a ticked Addamel is the one figure
// stickerFigures leaves null. Anywhere else a null is a sticker with a gap.
var PRINT_JSON_NULLABLE = ["stockMl.addamel", "delivered.addamelMl"];
var PRINT_JSON_FIGURE_MAX_CHARS = 12;
// A save can raise 16 critical alerts at most (calculator.jsx, by reading, 2026-11-02).
var PRINT_JSON_MAX_ALERTS = 20;
var PRINT_JSON_MAX_ALERT_CHARS = 200;
// calculator.jsx cuts the doctor's reason at 300, so a real order never meets this.
var PRINT_JSON_MAX_REASON_CHARS = 500;

function _printJsonExactKeys(obj, keys, where) {
  if (obj === null || typeof obj !== "object") throw new Error("printJson: " + where + " is not an object");
  // The key itself stays out of the message: it is whatever the client sent,
  // and a patient name is what the attack pass put here.
  var have = Object.keys(obj);
  for (var i = 0; i < have.length; i++) {
    if (keys.indexOf(have[i]) < 0) throw new Error("printJson: unexpected key in " + where);
  }
  for (var j = 0; j < keys.length; j++) {
    if (!Object.prototype.hasOwnProperty.call(obj, keys[j])) throw new Error("printJson: " + where + " has no " + keys[j]);
  }
}

function _printJsonFigures(obj, keys, prefix) {
  for (var i = 0; i < keys.length; i++) {
    var path = prefix + keys[i], val = obj[keys[i]];
    if (val === null && PRINT_JSON_NULLABLE.indexOf(path) >= 0) continue;
    if (typeof val !== "string" || val.length > PRINT_JSON_FIGURE_MAX_CHARS || !/^\d+(\.\d+)?$/.test(val)) {
      throw new Error("printJson: " + path + " is not a figure");
    }
  }
}

function _printJsonCritical(critical) {
  if (critical === null) return;
  _printJsonExactKeys(critical, PRINT_JSON_CRITICAL_KEYS, "critical");
  var alerts = critical.alerts;
  if (!Array.isArray(alerts) || alerts.length > PRINT_JSON_MAX_ALERTS) throw new Error("printJson: critical.alerts is not a list of at most " + PRINT_JSON_MAX_ALERTS);
  for (var i = 0; i < alerts.length; i++) {
    if (typeof alerts[i] !== "string" || alerts[i].length > PRINT_JSON_MAX_ALERT_CHARS) throw new Error("printJson: a critical alert is not text of at most " + PRINT_JSON_MAX_ALERT_CHARS + " characters");
  }
  if (typeof critical.reason !== "string" || critical.reason.length > PRINT_JSON_MAX_REASON_CHARS) throw new Error("printJson: critical.reason is not text of at most " + PRINT_JSON_MAX_REASON_CHARS + " characters");
}

// `orderDate`: the date of the order these figures are saved on, as the ward
// sync gives it to the app. The caller has it: a create takes the normalised
// entry.ts, an edit takes the row's own date, because an edit never moves one.
function _printJsonField(entry, orderDate) {
  // Only a tab older or newer than this backend should ever land here, and
  // reloading is what fixes that, so the doctor is told so before the detail.
  try {
    return _printJsonChecked(entry, orderDate);
  } catch (err) {
    throw new Error("บันทึกไม่ได้: ตัวเลขสติกเกอร์ไม่ตรงกับคำสั่งนี้ โหลดหน้าใหม่แล้วบันทึกอีกครั้ง (" + err.message + ")");
  }
}
function _printJsonChecked(entry, orderDate) {
  var pj = entry ? entry.printJson : null;
  if (pj === null || pj === undefined || pj === "") return [""];
  if (typeof pj !== "object" || Array.isArray(pj) || pj.v !== 1) throw new Error("printJson: unknown shape");
  var text = JSON.stringify(pj);
  if (text.length > PRINT_JSON_MAX_CHARS) throw new Error("printJson: longer than " + PRINT_JSON_MAX_CHARS + " characters");

  _printJsonExactKeys(pj, PRINT_JSON_TOP_KEYS, "the sticker");
  _printJsonExactKeys(pj.stockMl, PRINT_JSON_STOCK_KEYS, "stockMl");
  _printJsonExactKeys(pj.delivered, PRINT_JSON_DELIVERED_KEYS, "delivered");
  _printJsonExactKeys(pj.delivered.aminoAcidG, PRINT_JSON_AMINO_KEYS, "delivered.aminoAcidG");
  _printJsonFigures(pj, PRINT_JSON_TOP_FIGURES, "");
  _printJsonFigures(pj.stockMl, PRINT_JSON_STOCK_KEYS, "stockMl.");
  _printJsonFigures(pj.delivered, PRINT_JSON_DELIVERED_FIGURES, "delivered.");
  _printJsonFigures(pj.delivered.aminoAcidG, PRINT_JSON_AMINO_KEYS, "delivered.aminoAcidG.");
  if (typeof pj.constantsVersion !== "string" || !/^\d{4}-\d{2}-\d{2}\.\d+$/.test(pj.constantsVersion)) throw new Error("printJson: constantsVersion is not a version");
  if (pj.orderDate !== "" && (typeof pj.orderDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(pj.orderDate))) throw new Error("printJson: orderDate is not a date");
  _printJsonCritical(pj.critical);

  // It belongs to the request it came with. Each check is skipped only when the
  // entry has nothing to compare: the real calculator sends every one of them.
  if (entry.constantsVersion && pj.constantsVersion !== entry.constantsVersion) throw new Error("printJson: constantsVersion is not the entry's");
  var dol = _numSafe(entry.dol, null);
  if (dol !== null && Number(pj.dol) !== Math.round(dol)) throw new Error("printJson: dol is not the entry's");
  // The sticker rounds the weight to 2 decimals, so 1005 g prints 1.01. That is
  // 0.005 off in decimal and a hair more in floating point, as it is for 220 of
  // the whole-gram weights from 200 to 8000 g, so the difference is rounded
  // before it is compared. Unrounded, those infants' orders could not be saved.
  var tpnWtG = entry.calcInput && typeof entry.calcInput === "object" ? _numSafe(entry.calcInput.tpnWtG, 0) : 0;
  if (tpnWtG > 0 && Math.round(Math.abs(Number(pj.dosingWeightKg) - tpnWtG / 1000) * 1e6) / 1e6 > 0.005) throw new Error("printJson: dosingWeightKg is not the order's weight");
  if (pj.orderDate !== "" && orderDate && pj.orderDate !== orderDate) throw new Error("printJson: orderDate is not the order's date");

  return [_sheetSafe(text)];
}

// Widen the grid on demand before any write that could exceed it.
// getRange() past the grid edge throws, and appendRow() rejects a row wider
// than the sheet — both surface at the bedside as a failed save. This is the
// same trap AC–AE hit in 2b7d2a4; making it a shared helper means the create
// path can no longer be forgotten while the update path is protected. No-op
// once the tab is wide enough, so it costs one getMaxColumns() per save.
function _ensureLogWidth(sheet, width) {
  var have = sheet.getMaxColumns();
  if (have < width) sheet.insertColumnsAfter(have, width - have);
}

// ── Narrow reads inside the script lock (2026-09-17 perf review, UP-B5) ─────
// Every locked write used to read the WHOLE Daily_Log (every row × 38 columns,
// calcInputJson included) while holding the one script lock every other save
// waits on — so lock time, and with it the chance of a "Busy" refusal, grew
// with the sheet forever. These return exactly what the old full-scan loops
// found (pinned by test/verify-review-0917-backend-writes.cjs against a
// full-scan reference), reading one or two columns plus the one row needed.

// _patientExists over column A only. Kept under its old name: several
// harnesses stand it in for a registry they do not model.
function _patientExists(sessionId) {
  var sid = String(sessionId || "");
  if (!sid) return false;
  var pat = getSheetPat();
  var lastRow = pat.getLastRow();
  if (lastRow < 2) return false;
  var ids = pat.getRange(2, 1, lastRow - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === sid) return true;
  return false;
}

// First Daily_Log row whose entryId (col Z) matches, as { row, data } with
// data = that row A..AM (narrower if the grid is); null when absent.
// { shifted: true } when the row moved between the two reads (a hand edit in
// the Sheets UI — the lock does not cover humans), so the caller refuses
// instead of acting on a different row.
function _findLogRowByEntryId(sheet, entryId) {
  var want = String(entryId);
  var lastRow = sheet.getLastRow();
  if (lastRow < 2 || sheet.getMaxColumns() < 26) return null;
  var ids = sheet.getRange(2, 26, lastRow - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) !== want) continue;
    var data = sheet.getRange(i + 2, 1, 1, Math.min(LOG_WIDTH, sheet.getMaxColumns())).getValues()[0];
    if (String(data[25]) !== want) return { shifted: true };
    return { row: i + 2, data: data };
  }
  return null;
}

// logDailyNutrition's one-entry-per-date guard over columns A:B only. Returns
// { entryId } of the first existing row for that patient on that ward date
// (entryId may be "" on a legacy row), or null.
function _findLogEntryOnDate(sheet, sessionId, targetDate) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  var ab = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
  var sid = String(sessionId);
  for (var i = 0; i < ab.length; i++) {
    if (String(ab[i][1]) !== sid) continue;
    if (_wardDateKey(ab[i][0]) !== targetDate) continue;
    var existingId = sheet.getMaxColumns() >= 26 ? sheet.getRange(i + 2, 26, 1, 1).getValues()[0][0] : "";
    return { entryId: String(existingId == null ? "" : existingId) };
  }
  return null;
}

function _requiredString(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 200;
}

// A Submitted row the TPN room holds: not a trial, with a bag or in place of one (data.js isRoomOrder, the same two fields).
function _isRoomOrder(row) {
  if (String(row[14] || "").trim().toLowerCase() === "draft" || _isTrialOrder(row)) return false;
  return /^TPN/.test(String(row[13] || "")) || (_parseJson(row[24], {}) || {}).replacesTpn === true;
}
// The trial mark a doctor's save must carry, by the ward the registry holds now (WARD_TABLE trialOnly). A tab that has not
// synced an infant's move would send PICU's order to the TPN room as real, or keep NICU's from it. `cur` is the stored row a save
// edits: an order the room holds stays real, whatever the ward. null when it is right, or for a patient not found here.
var TRIAL_MOVED_REFUSAL = { error: "ทารกย้ายวอร์ดแล้ว หน้านี้ยังเป็นวอร์ดเดิม โหลดหน้าใหม่แล้วบันทึกอีกครั้ง", code: "TrialWard" };
function _trialRefusal(sessionId, entry, cur) {
  var ci = entry && entry.calcInput;
  var marked = !!ci && typeof ci === "object" && ci.trialOrder === true;
  // A trial of a day gone by stays one: its bag was never made.
  if (cur && _isTrialOrder(cur) && _wardDateKey(cur[0]) < _wardDateKey(new Date())) return marked ? null : TRIAL_MOVED_REFUSAL;
  if (cur && _isRoomOrder(cur)) return marked ? TRIAL_MOVED_REFUSAL : null;
  var pat = getSheetPat(), n = pat.getLastRow() - 1;
  if (n < 1) return null;
  var ids = pat.getRange(2, 1, n, 1).getValues();
  for (var i = 0; i < n; i++) {
    if (String(ids[i][0]) !== String(sessionId)) continue;
    var row = pat.getRange(i + 2, 1, 1, Math.min(18, pat.getMaxColumns())).getValues()[0];
    if (String(row[0]) !== String(sessionId)) throw _codedError(ROW_MOVED_MSG, "", true);
    return (TRIAL_WARDS.indexOf(_patientWardOfRow(row)) >= 0) === marked ? null : TRIAL_MOVED_REFUSAL;
  }
  return null;
}

// ── logDailyNutrition (create) ─────────────────────────────────
// Locked like every other Daily_Log/Patient_Registry write in this file
// (updateDailyNutrition, deleteDailyNutrition, deletePatient, registerPatient)
// — this was the one write path without it, which left two devices submitting
// the same patient's first entry of a day free to both append with no mutual
// exclusion at all. The lock alone does not add the "one row per patient per
// date" business rule (tracked separately in BACKLOG.md) — it only makes this
// function's own append atomic with respect to every other locked write, the
// same guarantee its siblings already had.
function logDailyNutrition(sessionId, entry, submittedBy) {
  var lock = LockService.getScriptLock();
  _waitLockOrBusy(lock, 10000);
  try {
    // typeof, not truthiness (2026-09-17 review, SEC-B11): a numeric sessionId
    // used to match a stored "123" through String().
    if (!_requiredString(sessionId)) return { error: "sessionId is required" };
    // The entry's calendar date is normalised and checked BEFORE the
    // duplicate-date guard compares it — see _normaliseEntryDate.
    entry = (entry && typeof entry === "object") ? entry : {};
    var dateCheck = _normaliseEntryDate(entry.ts);
    if (dateCheck.error) return { error: dateCheck.error };
    entry = Object.assign({}, entry, { ts: dateCheck.ts });
    // _buildLogRow validates entry and throws on an implausible value
    // (_validateLogEntry) — that has to happen inside the lock too, not
    // before it, or a throwing call never takes the lock at all and the
    // "every write path takes the same lock" guarantee silently has a hole
    // on exactly the input that most needed catching.
    var entryId = Utilities.getUuid();
    var lastModified = new Date().toISOString();
    entry = _withOrderBy(entry, submittedBy, 1);
    var row = _buildLogRow(sessionId, entry, submittedBy)
      .concat([_sheetSafe(JSON.stringify(entry.calcInput || {})), entryId, lastModified, _sheetSafe(submittedBy || "")])
      .concat(_ioLogFields(entry))
      .concat(_provenanceFields(entry))
      .concat(_revisionFields(entry))
      .concat(_printJsonField(entry, entry.ts));
    // A row for an unregistered sessionId used to be accepted (2026-09-11
    // review, B5). Real path: a registration that failed on the network was
    // kept on screen as "local only", an order was saved against it, and the
    // next sync dropped the patient — leaving orphan rows keyed to an
    // initials+BW id that a different infant could register later.
    if (!_patientExists(sessionId)) {
      return { error: "ไม่พบผู้ป่วยรายนี้ในทะเบียน — ลงทะเบียนให้สำเร็จก่อนบันทึก (" + sessionId + ")" };
    }
    var moved = _trialRefusal(sessionId, entry, null);
    if (moved) return { error: moved.error, code: moved.code };
    var sheet = getSheetLog();
    _assertSchema(sheet, "Daily_Log");
    var targetDate = String(row[0] || "").slice(0, 10);
    var existing = _findLogEntryOnDate(sheet, sessionId, targetDate);
    if (existing) {
      // Same Thai message as before; the code and the existing row's entryId
      // are for a client that can open that entry instead (2026-09-17 contract).
      return {
        error: "มีบันทึกของผู้ป่วยรายนี้ในวันที่ " + targetDate + " แล้ว — กรุณาเปิดรายการเดิมเพื่อแก้ไข",
        code: "DuplicateDate", entryId: existing.entryId,
      };
    }
    _ensureLogWidth(sheet, row.length);
    sheet.appendRow(row);
    // NF-02: a new order saved as submitted is a completed calculation; doPost
    // writes its Usage_Log row once this lock is released. A draft is not one.
    return { entryId: entryId, lastModified: lastModified, completed: entry.status !== "draft",
      toCheck: entry.status !== "draft" ? entry : null };   // for _calcCheck, never sent
  } finally {
    _bumpDataVersion();
    lock.releaseLock();
  }
}

// ── N1: only a doctor submits a doctor's order (stakeholder walk, 2026-11-07) ──
// The walk signed in as a nurse, pressed Submit on an order NeoFeed had held
// for a new save, and the TPN room then listed the nurse as its saver. Pp,
// 2026-11-07: while the nursing log is off (_nursingEnabled; with it on a nurse
// writes no order at all), a nurse account records Intake/Output through the
// order, and that is all it may change: "บันทึกได้แค่ I/O". The backend refuses
// the rest because it otherwise trusts the client (BACKLOG, the 2026-10-08
// outside review). The words are the calculator's NURSE_SUBMIT_TEXT.
var NURSE_SUBMIT_REFUSAL = {
  error: "ใบสั่งนี้ต้องให้แพทย์ตรวจและกด Submit ใหม่ พยาบาลบันทึกได้เฉพาะ I/O",
  code: "DoctorSubmits",
};
// calcInput keys a nurse's save may change, or that every save writes anew
// without being part of the order: the three I/O boxes, the save's time and
// saver label, and figures derived from the order (stops, the sticker marker,
// replacesTpn, printedFigures, a draft's blank-box list).
// ioUseTpnWt, the "I/O ใช้น้ำหนักคำนวณ TPN" tick, is I/O too (Pp, 2026-11-15: "ถ้าแค่
// เกี่ยวกับ I/O ไม่เกี่ยวกับถุง TPN ไม่ต้องปรับเป็น revision ใหม่"), and a nurse sets it as a
// doctor does ("ทั้งของ doctor และ nurse ทำให้เหมือนกัน").
var IO_FREE_CALC_KEYS = { ioInput: 1, ioOutput: 1, drainContent: 1, ioUseTpnWt: 1, noDrain: 1, savedAt: 1, savedByLabel: 1,
  stops: 1, replacesTpn: 1, printJsonV: 1, printedFigures: 1, blankFields: 1, orderBy: 1, orderRev: 1, orderAt: 1 };
// Whose order a row is: calcInput.orderBy, the account that last changed it
// beyond I/O, with that save's revision number (orderRev) and time (orderAt).
// The server stamps them on every save but a nurse's I/O-only one, which keeps
// the stored values (_ioOnlyEntryFrom), so I/O never makes a doctor's draft a
// nurse's (Vera's third review, 2026-11-07), and the printed "Revision · ฉบับที่"
// and the TPN room's "ฉบับ" count only saves that changed the order (workflow
// check, 2026-11-07). A row from before falls back to its last saver (AB), then P.
function _orderByOf(cur) {
  var ci = _parseJson(cur[24], null);
  var by = ci && typeof ci === "object" && typeof ci.orderBy === "string" ? ci.orderBy : "";
  return String(by || cur[27] || cur[15] || "").trim().toLowerCase();
}
// Whose draft it is, for N1's rule, failing closed (Vera's fourth review): a row
// saved before orderBy is the account that both created and last saved it, and
// "" (no one's, so a nurse may change only I/O) when those differ.
function _draftOwnerOf(cur) {
  var ci = _parseJson(cur[24], null);
  if (ci && typeof ci === "object" && typeof ci.orderBy === "string" && ci.orderBy) return ci.orderBy.trim().toLowerCase();
  var p = String(cur[15] || "").trim().toLowerCase(), ab = String(cur[27] || "").trim().toLowerCase();
  return !ab || ab === p ? p : "";
}
// The order's own revision on a row: orderRev, else (a row from before it) its
// row number.
function _orderRevOf(cur) {
  var ci = _parseJson(cur[24], null);
  return (ci && typeof ci === "object" ? _numSafe(ci.orderRev, 0) : 0) || _numSafe(cur[35], 1);
}
function _withOrderBy(entry, by, rev) {
  entry = entry || {};
  // Only a calcInput that is an object takes the stamp: anything else is left for
  // _validateLogEntry to measure and refuse exactly as before.
  var ci = entry.calcInput;
  if (!ci || typeof ci !== "object" || Object.prototype.toString.call(ci) === "[object Array]") return entry;
  return Object.assign({}, entry, { calcInput: Object.assign({}, ci, {
    orderBy: String(by || "").trim().toLowerCase(), orderRev: rev, orderAt: new Date().toISOString() }) });
}
// One text per value whatever its key order, so two saves of one order compare equal.
function _canonicalJson(v) {
  if (v === null || typeof v !== "object") return JSON.stringify(v === undefined ? null : v);
  if (Object.prototype.toString.call(v) === "[object Array]") {
    var parts = [];
    for (var i = 0; i < v.length; i++) parts.push(_canonicalJson(v[i]));
    return "[" + parts.join(",") + "]";
  }
  var keys = Object.keys(v).sort(), out = [];
  for (var k = 0; k < keys.length; k++) {
    if (v[keys[k]] === undefined) continue;
    out.push(JSON.stringify(keys[k]) + ":" + _canonicalJson(v[keys[k]]));
  }
  return "{" + out.join(",") + "}";
}
function _orderWithoutIo(ci) {
  var o = {};
  for (var key in ci) {
    if (Object.prototype.hasOwnProperty.call(ci, key) && !IO_FREE_CALC_KEYS[key]) o[key] = ci[key];
  }
  return _canonicalJson(o);
}
// True when `entry` changes nothing of the submitted row `cur` but its I/O, on
// the same constants: an order the app holds (calculation moved, dosing weight
// moved) differs in constantsVersion or tpnWtG and is refused here.
function _ioOnlyRevision(cur, entry) {
  entry = entry || {};
  if (entry.status === "draft") return false;
  return _ioOnlyChange(cur, entry);
}
// The same order as `cur` apart from I/O, on the same constants, whatever status
// the entry asks for.
function _ioOnlyChange(cur, entry) {
  entry = entry || {};
  if (String(entry.constantsVersion || "") !== String(cur[31] || "")) return false;
  var was = _parseJson(cur[24], null), now = entry.calcInput;
  if (!was || typeof was !== "object" || !now || typeof now !== "object") return false;
  return _orderWithoutIo(was) === _orderWithoutIo(now);
}
// The two weight boxes of an order: Current weight, and a typed TPN calc. weight.
var WEIGHT_BOX_CALC_KEYS = { curWtG: 1, tpnWtOverrideG: 1 };
function _orderWithoutWeight(ci) {
  var o = {};
  for (var key in ci) {
    if (Object.prototype.hasOwnProperty.call(ci, key) && !IO_FREE_CALC_KEYS[key] && !WEIGHT_BOX_CALC_KEYS[key]) o[key] = ci[key];
  }
  return _canonicalJson(o);
}
// True when `entry` changes nothing of the submitted row `cur` but its Current
// weight (and I/O), and the TPN is the same (Pp, 2026-12-27: "ถ้า tpn เหมือนเดิม ไม่ต้อง
// เปน revision"). The dosing weight the order recorded (tpnWtG) is the one sent, and
// the two weight boxes still give it: a typed TPN calc. weight equal to it, or none
// and a Current weight no higher (the birth-weight floor, or the weight itself).
// The figures the sheet prints (printedFigures) are the stored ones, text for text.
// A row from before tpnWtG or printedFigures cannot show that and is revised, as
// is any other change of weight: it re-doses the bag. So is an order whose stored
// reason names the weight line (WEIGHT_LINE_TITLE): that line's gap moves with
// Current weight under the same title, so its reason is asked again (Vera,
// 2026-12-27). The caller also asks _sameStoredFigures (weight column aside)
// and, on a save, _sameStoredStops and _weightOnlyAtFloor.
// The Calculator's title for a typed TPN calc. weight far from the automatic one
// (calculator.jsx tpnWtFar), as a stored critOverride names it.
var WEIGHT_LINE_TITLE = "TPN calc. weight far from automatic";
function _weightOnlyRevision(cur, entry) {
  entry = entry || {};
  if (entry.status === "draft") return false;
  if (String(entry.constantsVersion || "") !== String(cur[31] || "")) return false;
  var was = _parseJson(cur[24], null), now = entry.calcInput;
  if (!was || typeof was !== "object" || !now || typeof now !== "object") return false;
  var dosed = Number(was.tpnWtG), curWt = Number(now.curWtG);
  var typed = now.tpnWtOverrideG == null || now.tpnWtOverrideG === "" ? 0 : Number(now.tpnWtOverrideG);
  if (!(dosed > 0) || Number(now.tpnWtG) !== dosed) return false;
  if (!(curWt > 0) || !isFinite(typed) || typed < 0) return false;
  if (typed > 0 ? typed !== dosed : curWt > dosed) return false;
  if (_numSafe(entry.weight, 0) !== curWt) return false;
  var reasons = [was.critOverride, now.critOverride];
  for (var r = 0; r < reasons.length; r++) {
    var named = reasons[r] && typeof reasons[r] === "object" ? reasons[r].alerts : null;
    if (named != null && (Object.prototype.toString.call(named) !== "[object Array]" || named.indexOf(WEIGHT_LINE_TITLE) !== -1)) return false;
  }
  if (!was.printedFigures || typeof was.printedFigures !== "object"
    || _canonicalJson(was.printedFigures) !== _canonicalJson(now.printedFigures === undefined ? null : now.printedFigures)) return false;
  return _orderWithoutWeight(was) === _orderWithoutWeight(now);
}

// With nothing typed in the TPN calc. weight box, a Current weight under the
// dosed weight is the same TPN only when the dosed weight is the birth weight
// (the floor; the automatic weight is the larger of the two). Under any other
// dosed weight the Calculator would dose on the new Current weight, so the
// payload's tpnWtG is not what it says and the save is a new version (Vera's
// question, 2026-12-27). Asked last, on a save only: it reads Patient_Registry.
function _weightOnlyAtFloor(sessionId, cur, entry) {
  var was = _parseJson(cur[24], null) || {}, now = (entry || {}).calcInput || {};
  var dosed = Number(was.tpnWtG);
  if (Number(now.tpnWtOverrideG) > 0 || Number(now.curWtG) === dosed) return true;
  return _birthWeightOf(sessionId) === dosed;
}
// The birth weight Patient_Registry holds (column D), 0 when there is none:
// column A, then the one cell.
function _birthWeightOf(sessionId) {
  var sid = String(sessionId || "");
  if (!sid) return 0;
  var pat = getSheetPat();
  var lastRow = pat.getLastRow();
  if (lastRow < 2) return 0;
  var ids = pat.getRange(2, 1, lastRow - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === sid) return Number(pat.getRange(i + 2, 4, 1, 1).getValues()[0][0]) || 0;
  }
  return 0;
}

// ── Current weight corrected from the log page (Pp, 2026-12-27) ──
// "ให้มีกฎแก้น้ำหนัก current weight ตรงที่ตัวกดน้ำหนักได้เลย ... ไม่ควรจะเป็นใบสั่งฉบับใหม่",
// then "ตรึงไม่เกิน 20% ปุ่มอยู่ที่หน้า log หมอแก้เท่านั้น". The request carries the
// weight and nothing of the order: the entry is the stored row with the new
// Current weight, and the TPN calc. weight stays the one the order was dosed
// on (calcInput.tpnWtG). Where the automatic weight for the new Current weight
// (the larger of it and the birth weight) is another figure, the dosed weight
// is kept as a typed one, as the Calculator keeps it, and only while the two are
// no more than WEIGHT_FIX_MAX_DIFF apart (data.js TPN_WT_MANUAL_MAX_DIFF): past
// that the Calculator's red weight line asks for a reason, which is a new
// version. Refused, each with where to go instead: a draft, a row from before
// tpnWtG or printedFigures, an order whose stored reason names the weight line
// (WEIGHT_LINE_TITLE), and a weight that is not a whole number of grams in the
// range _validateLogEntry takes.
var WEIGHT_FIX_MAX_DIFF = 0.2;
var WEIGHT_FIX_FORBIDDEN = { error: "แก้ Current weight ที่หน้า log ได้เฉพาะแพทย์", code: "WeightFixRole" };
var WEIGHT_FIX_OPEN_MSG = "ใบสั่งนี้แก้ Current weight ที่หน้า log ไม่ได้ — เปิดใบสั่งใน Calculator แล้วแก้ที่นั่น";
function _weightFixRefusal(msg) { return { error: msg, code: "WeightFix" }; }
function _weightFixEntry(sessionId, cur, curWtG) {
  var w = typeof curWtG === "number" ? curWtG : (typeof curWtG === "string" && /^\d+$/.test(curWtG.trim()) ? Number(curWtG.trim()) : NaN);
  if (!isFinite(w) || Math.floor(w) !== w) return _weightFixRefusal("Current weight ต้องเป็นตัวเลขจำนวนเต็ม (g)");
  if (w < 200 || w > 8000) return _weightFixRefusal("Current weight " + w + " g อยู่นอกช่วง 200–8000 g — ตรวจว่าพิมพ์ถูกหลัก");
  if (String(cur[14] || "").trim().toLowerCase() === "draft") {
    return _weightFixRefusal("ใบนี้ยังเป็น draft — ใส่น้ำหนักใน Calculator แล้ว Submit");
  }
  var was = _parseJson(cur[24], null);
  if (!was || typeof was !== "object") return _weightFixRefusal(WEIGHT_FIX_OPEN_MSG);
  var dosed = Number(was.tpnWtG);
  if (!(dosed > 0) || !was.printedFigures || typeof was.printedFigures !== "object") return _weightFixRefusal(WEIGHT_FIX_OPEN_MSG);
  if (w === Number(was.curWtG) && w === _numSafe(cur[3], 0)) return _weightFixRefusal("Current weight เท่าเดิม (" + w + " g) ไม่มีอะไรให้แก้");
  var named = was.critOverride && typeof was.critOverride === "object" ? was.critOverride.alerts : null;
  if (named != null && (Object.prototype.toString.call(named) !== "[object Array]" || named.indexOf(WEIGHT_LINE_TITLE) !== -1)) {
    return _weightFixRefusal("ใบสั่งนี้มีเหตุผลเรื่อง TPN calc. weight ห่างจากน้ำหนักอัตโนมัติ — แก้ Current weight ใน Calculator แล้ว Submit (เป็นฉบับใหม่)");
  }
  // A birth weight corrected since Submit moves the automatic weight, never the
  // weight the order was dosed on (Pp, 2026-12-30: "แก้ไข birth weight หรือ current
  // weight ใหม่ได้โดยที่ไม่ไปรบกวน TPN cal weight"). Until then such an order was refused here.
  var bw = _birthWeightOf(sessionId);
  var auto = bw > 0 && w < bw ? bw : w;
  var typed = 0;
  if (auto !== dosed) {
    var diff = Math.abs(dosed - auto) / auto;
    if (Number(diff.toPrecision(12)) > WEIGHT_FIX_MAX_DIFF) {
      return _weightFixRefusal("Current weight " + w + " g ห่างจาก TPN calc. weight " + dosed + " g เกิน 20% — เปิดใบสั่งใน Calculator แล้ว Submit (เป็นฉบับใหม่)");
    }
    typed = dosed;
  }
  var entry = _figuresOfRow(cur);
  var ci = _parseJson(cur[24], {}) || {};
  ci.curWtG = w;
  ci.tpnWtOverrideG = typed;
  entry.weight = w;
  entry.status = "submitted";
  entry.calcInput = ci;
  entry.constantsVersion = String(cur[31] == null ? "" : cur[31]);
  entry.appVersion = String(cur[32] == null ? "" : cur[32]);
  return { entry: entry };
}

// True when a doctor's entry carries exactly the figures `cur` stores: the
// figure columns (C–M), the route, the oral supplements (Q–X) and the sticker
// figures (AM). With the same order and constants they always are; anything
// else is a new version, written as sent. A nurse's save is never asked: hers
// is written from the stored row whatever it carries. `exceptWeight` leaves
// column D out, for a save that corrects Current weight alone (_weightOnlyRevision).
function _sameStoredFigures(cur, entry, exceptWeight) {
  entry = entry || {};
  var nums = [["dol", 2], ["weight", 3], ["fluid", 4], ["gir", 5], ["pro", 6], ["kcal", 7], ["na", 8], ["k", 9],
    ["ca", 10], ["p", 11], ["enVolPerKg", 12], ["suppMTV", 16], ["suppVitD_IU", 17], ["suppCa_mg", 18],
    ["suppPO4_mmol", 20], ["suppFe_mg", 22]];
  for (var i = 0; i < nums.length; i++) {
    if (exceptWeight && nums[i][0] === "weight") continue;
    if (_numSafe(entry[nums[i][0]], 0) !== _numSafe(cur[nums[i][1]], 0)) return false;
  }
  var strs = [["route", 13], ["suppCaType", 19], ["suppPO4Type", 21], ["suppFeType", 23]];
  for (var j = 0; j < strs.length; j++) {
    if (String(entry[strs[j][0]] == null ? "" : entry[strs[j][0]]).trim() !== String(cur[strs[j][1]] == null ? "" : cur[strs[j][1]]).trim()) return false;
  }
  var sentPj = entry.printJson === "" || entry.printJson === undefined ? null : entry.printJson;
  return _canonicalJson(sentPj) === _canonicalJson(_parseJson(cur[38], null));
}

// The stop list a doctor's entry carries is the stored one. `stops` is not part of
// the order's fingerprint (IO_FREE_CALC_KEYS), so without this an I/O-only save
// that reports a stop would be written from the stored row and the stop
// refusal (_validateLogEntry) never asked (CI, verify-backend-stops-1028).
function _sameStoredStops(cur, entry) {
  var was = _parseJson(cur[24], {}) || {};
  var now = (entry && entry.calcInput) || {};
  return _canonicalJson(was.stops === undefined ? null : was.stops) === _canonicalJson(now.stops === undefined ? null : now.stops);
}
// A stored row's figures in the shape _sameStoredFigures reads from an entry.
function _figuresOfRow(row) {
  return { dol: row[2], weight: row[3], fluid: row[4], gir: row[5], pro: row[6], kcal: row[7], na: row[8], k: row[9],
    ca: row[10], p: row[11], enVolPerKg: row[12], route: row[13], suppMTV: row[16], suppVitD_IU: row[17],
    suppCa_mg: row[18], suppCaType: row[19], suppPO4_mmol: row[20], suppPO4Type: row[21], suppFe_mg: row[22],
    suppFeType: row[23], printJson: _parseJson(row[38], null) };
}

// The entry a nurse's I/O save writes over the submitted row `cur`: every
// column as stored, the I/O figures from her calcInput (cells AC–AE too) and
// its save time, and the ioUseTpnWt tick (Pp, 2026-11-15: the same for a doctor
// and a nurse). Keeps the date updateDailyNutrition set.
function _ioOnlyEntryFrom(cur, entry, status) {
  var sent = (entry && entry.calcInput) || {};
  var ci = _parseJson(cur[24], {}) || {};
  var stored = _parseJson(cur[24], {}) || {};
  ci.orderBy = _orderByOf(cur);
  ci.orderRev = _orderRevOf(cur);
  ci.orderAt = typeof stored.orderAt === "string" && stored.orderAt ? stored.orderAt : String(cur[26] || "");
  ci.ioInput = sent.ioInput; ci.ioOutput = sent.ioOutput; ci.drainContent = sent.drainContent;
  if (sent.ioUseTpnWt === true) ci.ioUseTpnWt = true;
  else delete ci.ioUseTpnWt;
  // "ไม่มี drain" (Pp, 2026-12-18) is I/O too.
  if (sent.noDrain === true) ci.noDrain = true;
  else delete ci.noDrain;
  if (sent.savedAt) ci.savedAt = sent.savedAt;
  // Plain text: _buildLogRow and _provenanceFields escape it on the way in.
  var str = function (v) { return String(v == null ? "" : v); };
  return {
    ts: entry.ts, dol: cur[2], weight: cur[3], fluid: cur[4], gir: cur[5], pro: cur[6], kcal: cur[7],
    na: cur[8], k: cur[9], ca: cur[10], p: cur[11], enVolPerKg: cur[12], route: str(cur[13]), status: status,
    suppMTV: cur[16], suppVitD_IU: cur[17], suppCa_mg: cur[18], suppCaType: str(cur[19]),
    suppPO4_mmol: cur[20], suppPO4Type: str(cur[21]), suppFe_mg: cur[22], suppFeType: str(cur[23]),
    // AC–AE from the same three figures, so the cells and the reopened order agree.
    calcInput: ci, ioInput: sent.ioInput, ioOutput: sent.ioOutput, drainContent: sent.drainContent,
    constantsVersion: str(cur[31]), appVersion: str(cur[32]),
    printJson: _parseJson(cur[38], null),
  };
}
// The entry a doctor's Current-weight correction writes over the submitted row
// `cur` (_weightOnlyRevision): the stored order with its I/O as sent, as an
// I/O-only save, and the two weight boxes and column D from the entry. Its
// orderBy, orderRev and orderAt stay, so the printed "ฉบับที่" and the TPN room do
// not move; AB records who corrected the weight.
function _weightOnlyEntryFrom(cur, entry) {
  var out = _ioOnlyEntryFrom(cur, entry, "submitted");
  var sent = (entry && entry.calcInput) || {};
  var typed = sent.tpnWtOverrideG == null || sent.tpnWtOverrideG === "" ? 0 : Number(sent.tpnWtOverrideG);
  out.calcInput.curWtG = Number(sent.curWtG);
  out.calcInput.tpnWtOverrideG = typed;
  out.weight = Number(sent.curWtG);
  return out;
}

// ── updateDailyNutrition (optimistic-locked update by entryId) ─
// Rejects the write (rather than overwriting) if the row's lastModified has
// moved on since the client last fetched it — a concurrent edit from another
// device. submittedBy (col 16, the original creator) is preserved as-is;
// only lastModified/lastModifiedBy (col 27/28) track the editor.
// `weightFixG` (correctCurrentWeight): the order is not sent; it is the stored row
// with this Current weight (_weightFixEntry), written only as the same order.
function updateDailyNutrition(sessionId, entryId, expectedLastModified, entry, editedBy, nurseIoOnly, weightFixG) {
  if (!_requiredString(entryId)) return { error: "entryId is required" };
  if (!_requiredString(sessionId)) return { error: "sessionId is required" };
  var lock = LockService.getScriptLock();
  _waitLockOrBusy(lock, 10000);
  try {
    var sheet = getSheetLog();
    _assertSchema(sheet, "Daily_Log");
    var hit = _findLogRowByEntryId(sheet, entryId);
    if (hit && hit.shifted) throw _codedError(ROW_MOVED_MSG, "", true);
    if (!hit) return { error: "ไม่พบข้อมูลที่ต้องการแก้ไข — อาจถูกลบไปแล้ว" };
    var rowNum = hit.row;
    var cur = hit.data;
    if (String(cur[1]) !== String(sessionId)) return { error: "บันทึกนี้ไม่ตรงกับผู้ป่วยรายนี้" };

    var currentLastModified = String(cur[26] || "");
    if (currentLastModified !== String(expectedLastModified || "")) {
      return { conflict: true, current: {
        lastModified: currentLastModified,
        lastModifiedBy: String(cur[27] || ""),
      } };
    }

    // A superseded row is history, not an edit target. Two editors who both
    // opened the same published row used to BOTH pass the lastModified
    // check below and each append a "revision 2" — two current rows for one
    // patient-day with different doses (2026-09-11 review, B1).
    if (cur[37]) {
      return { conflict: true, current: {
        lastModified: currentLastModified,
        lastModifiedBy: String(cur[27] || ""),
        superseded: true,
      } };
    }

    var weightFix = weightFixG !== undefined;
    if (weightFix) {
      var fix = _weightFixEntry(sessionId, cur, weightFixG);
      if (fix.error) return fix;
      entry = fix.entry;
    }

    // The revision number this save will carry: a submitted or locked row is
    // revised (below), a draft is written in place (orderBy stamp).
    // Counted on the order's own revisions, so a nurse's I/O rows in between are
    // not counted (Pp: an I/O edit is not a numbered version; Vera's fourth review).
    var orderRevNext = (cur[33] || String(cur[14] || "").trim().toLowerCase() !== "draft")
      ? _orderRevOf(cur) + 1 : _orderRevOf(cur);
    // The first real Submit of a trial is number 1: the TPN room never had the trial.
    if (_isTrialOrder(cur) && !((entry || {}).calcInput || {}).trialOrder) orderRevNext = 1;
    if (!nurseIoOnly) {
      var moved = _trialRefusal(sessionId, entry, cur);
      if (moved) return { error: moved.error, code: moved.code };
    }

    // The order as sent, when this save makes a new version of it: what _calcCheck computes again.
    var toCheck = null;
    // N1: a nurse's write (see NURSE_SUBMIT_REFUSAL). On a draft it stays a
    // draft; on a submitted order it is Intake/Output only, on the constants the
    // order was computed with, and stays submitted (a draft revision would take
    // the order out of the TPN room).
    if (nurseIoOnly) {
      // By column O alone: a draft someone locked (AH) is still a draft, and a
      // nurse's save on it stays one (Vera's second review).
      var curSubmitted = String(cur[14] || "").trim().toLowerCase() !== "draft";
      // A draft another account saved, unless that account is a nurse's: I/O only
      // as well (Pp, 2026-11-07, "ได้แค่ I/O เหมือนกัน"), so a doctor's later Submit
      // never signs figures a nurse typed. An account the Staff tab does not know
      // counts as not a nurse.
      var draftSaver = _draftOwnerOf(cur);
      var me = String(editedBy || "").trim().toLowerCase();
      var saverRow = draftSaver && draftSaver !== me ? getStaffRow(draftSaver) : null;
      var othersDraft = !curSubmitted && draftSaver !== me
        && !(saverRow && _staffRole(saverRow.data[1]) === "nurse");
      var nurseRefused = curSubmitted ? !_ioOnlyRevision(cur, entry)
        : (entry || {}).status !== "draft" || (othersDraft && !_ioOnlyChange(cur, entry));
      if (nurseRefused) return { error: NURSE_SUBMIT_REFUSAL.error, code: NURSE_SUBMIT_REFUSAL.code };
      // Written from the stored row, its orderBy kept.
      if (curSubmitted) entry = _ioOnlyEntryFrom(cur, entry, "submitted");
      else if (othersDraft) entry = _ioOnlyEntryFrom(cur, entry, "draft");
      else {
        // Her own draft takes the ward's mark, as a doctor's does.
        var draftMoved = draftSaver === me ? _trialRefusal(sessionId, entry, cur) : null;
        if (draftMoved) return { error: draftMoved.error, code: draftMoved.code };
        entry = _withOrderBy(entry, editedBy, orderRevNext);
      }
    } else if (String(cur[14] || "").trim().toLowerCase() !== "draft" && _ioOnlyRevision(cur, entry)
        && _sameStoredFigures(cur, entry) && _sameStoredStops(cur, entry)) {
      // By column O alone, as the nurse branch: submitting a draft someone locked
      // (AH) is a signed new version, not I/O (Vera, 2026-11-15).
      // A doctor's save on a submitted order that changes only I/O (the three
      // boxes, the tick) is not a new version of the order (Pp, 2026-11-15): it
      // is written from the stored row, as a nurse's is, keeping its orderBy and
      // orderRev, so the printed "ฉบับที่" and the TPN room do not move.
      entry = _ioOnlyEntryFrom(cur, entry, "submitted");
    } else if (String(cur[14] || "").trim().toLowerCase() !== "draft" && _weightOnlyRevision(cur, entry)
        && _sameStoredFigures(cur, entry, true) && _sameStoredStops(cur, entry)
        && _weightOnlyAtFloor(sessionId, cur, entry)) {
      // A doctor's save on a submitted order that corrects Current weight and
      // leaves the TPN as it is (Pp, 2026-12-27) is not a new version either: the
      // stored order with the new weight, its orderBy and orderRev kept.
      entry = _weightOnlyEntryFrom(cur, entry);
    } else if (weightFix) {
      // Never a new version: only the Calculator's Submit makes one.
      return _weightFixRefusal(WEIGHT_FIX_OPEN_MSG);
    } else {
      entry = _withOrderBy(entry, editedBy, orderRevNext);
      toCheck = entry.status !== "draft" ? entry : null;
    }

    // An edit keeps the row's own calendar date. `entry.ts` from the client
    // is ignored here: accepting it let an update move an entry onto a date
    // that already had one, bypassing logDailyNutrition's one-row-per-date
    // guard (2026-09-11 review, B4). The current UI always resends the
    // original date, so this only changes what a direct POST can do.
    var storedDate = _wardDateKey(cur[0] instanceof Date ? cur[0] : String(cur[0] || "").slice(0, 10));
    entry = Object.assign({}, entry, { ts: storedDate || String(cur[0] || "") });
    // A sticker's orderDate is held to _fmtDate(cur[0]), not storedDate: that is the
    // date string the ward sync gives the app, which the calculator copies into it.

    var originalSubmittedBy = String(cur[15] || editedBy || "");
    var newLastModified = new Date().toISOString();

    // Published rows are immutable (the "Save / Submit / Print" design,
    // approved 2026-09-10): once Submit has locked a row, an edit must
    // never overwrite it — instead it appends a NEW row (a revision) and
    // marks this one superseded. This is the only branch in the function;
    // everything below it is the pre-existing overwrite-in-place path,
    // unchanged, for a row that is still a draft.
    // A row stored as submitted is revised too, locked or not (Pp,
    // 2026-10-29): pharmacy may hold it either way. The client used to lock
    // such a row before editing it, and publishDailyLog refuses one saved
    // before calcInput.stops existed, so those orders could never be edited.
    // A blank status reads as submitted, as the read path has it; "Draft" or
    // " draft" typed into the Sheet by hand reads as a draft, as the client
    // reads it (data.js isDraftEntry).
    if (cur[33] || String(cur[14] || "").trim().toLowerCase() !== "draft") {
      // A nurse's I/O save (checked above) is written from the stored row, not from
      // what her client sent: its figure columns and sticker figures stay the
      // doctor's, whatever a modified client puts beside an unchanged calcInput
      // (Vera on this change, 2026-11-07).
      var newEntryId = Utilities.getUuid();
      var nextRevisionNumber = _numSafe(cur[35], 1) + 1;
      var revisionRow = _buildLogRow(sessionId, entry, originalSubmittedBy)
        .concat([_sheetSafe(JSON.stringify(entry.calcInput || {})), newEntryId, newLastModified, _sheetSafe(editedBy || "")])
        .concat(_ioLogFields(entry))
        .concat(_provenanceFields(entry))
        .concat(["", "", nextRevisionNumber, _sheetSafe(entryId), ""])
        .concat(_printJsonField(entry, _fmtDate(cur[0])));
      _ensureLogWidth(sheet, revisionRow.length);
      sheet.appendRow(revisionRow);
      // Mark the row being replaced as superseded — AL — and advance its
      // lastModified — AA — so a second editor still holding the old stamp
      // fails the optimistic check even before the superseded guard above.
      // Its content, published/publishedBy and entryId stay exactly as printed.
      //
      // ONE setValues over AA..AL (2026-09-17 review, UP-B8). These used to be
      // two setValue calls after the append: a failure between the append and
      // them left the new revision AND the old row both current — two live
      // orders for one patient-day — and a retry kept the fork. AB..AK are
      // written back as read, through _sheetSafeRoundTrip (see _sheetSafe's
      // rule). If the supersede throws, the just-appended revision is removed
      // before the error is rethrown, so the day is never left forked.
      try {
        _assertRowStillHolds(sheet, rowNum, 26, entryId);
        var tail = [newLastModified];
        for (var c = 27; c <= 36; c++) tail.push(_sheetSafeRoundTrip(cur[c]));
        tail.push(newLastModified);
        sheet.getRange(rowNum, 27, 1, 12).setValues([tail]);
      } catch (supersedeErr) {
        _removeAppendedRevision(sheet, newEntryId);
        throw supersedeErr;
      }
      return {
        ok: true, revised: true,
        entryId: newEntryId, lastModified: newLastModified,
        revisionNumber: nextRevisionNumber,
        // The order's own number as stored, so the ward's copy prints what the
        // record holds rather than a guess (Vera, 2026-11-15).
        orderRev: _numSafe((entry.calcInput || {}).orderRev, 0),
        // What correctCurrentWeight wrote, for the log page's copy of the row.
        weight: weightFix ? _numSafe(entry.weight, 0) : undefined,
        tpnWtOverrideG: weightFix ? _numSafe((entry.calcInput || {}).tpnWtOverrideG, 0) : undefined,
        toCheck: toCheck,
      };
    }

    var row = _buildLogRow(sessionId, entry, originalSubmittedBy)
      .concat([_sheetSafe(JSON.stringify(entry.calcInput || {})), _sheetSafe(entryId), newLastModified, _sheetSafe(editedBy || "")])
      .concat(_ioLogFields(entry))
      .concat(_provenanceFields(entry))
      // Draft rows are still overwritten in place, so publish/revision
      // bookkeeping must be PRESERVED from the existing row, not
      // recomputed from `entry` (the client payload never carries these —
      // they are server-managed). A still-draft row is always its own
      // revision 1 with nothing superseded, but this reads the actual
      // cells rather than assuming that, so it stays correct even for a
      // draft that itself resulted from a revision (revisionOf must not
      // be dropped). Read back, so escaped again on the way out (SEC-B2).
      .concat([
        _sheetSafeRoundTrip(cur[33]), _sheetSafeRoundTrip(cur[34]),
        _numSafe(cur[35], 1), _sheetSafeRoundTrip(cur[36]), _sheetSafeRoundTrip(cur[37]),
      ])
      .concat(_printJsonField(entry, _fmtDate(cur[0])));
    // A Daily_Log tab created before the Intake/Output columns is only 28
    // columns wide (and one predating AF–AG only 31), and getRange() past
    // the grid edge throws — which would surface at the bedside as a failed
    // save on an EXISTING entry. Widen on demand so this can't depend on
    // whether the one-off ensureLogHeaderColumns migration has been run yet.
    // No-op once done. Shared with the create path — see _ensureLogWidth.
    _ensureLogWidth(sheet, row.length);
    _assertRowStillHolds(sheet, rowNum, 26, entryId);
    sheet.getRange(rowNum, 1, 1, row.length).setValues([row]);
    // NF-02: a draft saved as submitted is a completed calculation. An edit of
    // an order already submitted is the same calculation again, and so is a
    // second request for this promotion: it finds the row submitted.
    var wasDraft = String(cur[14] == null ? "" : cur[14]).trim() === "draft";
    return { ok: true, lastModified: newLastModified, completed: wasDraft && entry.status !== "draft", toCheck: toCheck,
      orderRev: _numSafe((entry.calcInput || {}).orderRev, 0) };
  } finally {
    _bumpDataVersion();
    lock.releaseLock();
  }
}
// Best effort, and never masks the error that made it necessary: removes the
// last row only if it really is the revision just appended.
function _removeAppendedRevision(sheet, newEntryId) {
  try {
    var last = sheet.getLastRow();
    if (last >= 2 && String(sheet.getRange(last, 26, 1, 1).getValues()[0][0]) === String(newEntryId)) {
      sheet.deleteRow(last);
    } else {
      Logger.log("revision rollback: last row is not " + newEntryId + " — left for manual review");
    }
  } catch (e) { Logger.log("revision rollback failed: " + e.message); }
}

// ── publishDailyLog (submit / lock a draft row) ─────────────────
// The only way a row's `published` column (AH) is ever set. From this point
// on, updateDailyNutrition will refuse to overwrite the row in place — any
// further edit creates a new revision instead (see the branch above). There
// is no unpublish: once locked, a row stays part of the permanent record.
// Submit is a signature on specific numbers, so it is optimistic-locked the
// same way an edit is (2026-09-11 review, B2): `expectedLastModified` must
// match, or someone else's later save would be locked under the submitter's
// name. A superseded row can't be submitted, and re-submitting an already
// published row is a no-op rather than a silent overwrite of who/when.
function publishDailyLog(sessionId, entryId, publishedBy, expectedLastModified, nurseIoOnly) {
  if (!_requiredString(entryId)) return { error: "entryId is required" };
  if (!_requiredString(sessionId)) return { error: "sessionId is required" };
  if (!expectedLastModified) return { error: "expectedLastModified is required" };
  var lock = LockService.getScriptLock();
  _waitLockOrBusy(lock, 10000);
  try {
    var sheet = getSheetLog();
    _assertSchema(sheet, "Daily_Log");
    var hit = _findLogRowByEntryId(sheet, entryId);
    if (hit && hit.shifted) throw _codedError(ROW_MOVED_MSG, "", true);
    if (!hit) return { error: "ไม่พบข้อมูลที่ต้องการส่ง — อาจถูกลบไปแล้ว" };
    var cur = hit.data;
    if (String(cur[1]) !== String(sessionId)) return { error: "บันทึกนี้ไม่ตรงกับผู้ป่วยรายนี้" };
    if (cur[37]) return { error: "รายการนี้มีฉบับแก้ไขใหม่แล้ว — เปิดฉบับล่าสุดก่อนส่ง" };
    // N1: a nurse locks nothing. Submit is a signature on specific numbers: a
    // lock on a draft read as submitted to her next save (Vera's second review),
    // and one on a doctor's submitted order set the TPN room's "Submit" time to
    // hers (pen test, 2026-11-07). Her I/O revision stays unlocked; a submitted
    // row is revised all the same.
    if (nurseIoOnly) return { error: NURSE_SUBMIT_REFUSAL.error, code: NURSE_SUBMIT_REFUSAL.code };
    if (cur[33]) return { ok: true, alreadyPublished: true, publishedAt: String(cur[33]) };
    var currentLastModified = String(cur[26] || "");
    if (currentLastModified !== String(expectedLastModified)) {
      return { conflict: true, current: {
        lastModified: currentLastModified,
        lastModifiedBy: String(cur[27] || ""),
      } };
    }
    // Submit signs the row as stored, so it reads the stops saved with it
    // (_stopRefusal). A draft from before the list existed is opened and
    // saved again first.
    var refusal = _stopRefusal(_parseJson(cur[24], null), "บันทึกนี้มาจากแอปรุ่นเก่า เปิดรายการแล้วบันทึกใหม่ก่อนส่ง");
    if (refusal) return { error: refusal };
    if (cur[3] !== "" && !(Number(cur[3]) > 0)) return { error: "ยังไม่ได้ใส่น้ำหนัก เปิดรายการ ใส่ Current weight แล้วค่อย Submit" };
    var publishedAt = new Date().toISOString();
    // Publish writes AH:AI only (columns 34–35), so a 38-column tab (A–AL) is
    // wide enough. It does not need AM (printJson), which a save widens for.
    _ensureLogWidth(sheet, 38);
    _assertRowStillHolds(sheet, hit.row, 26, entryId);
    // AH and AI in ONE write (2026-09-17 review, UP-B9). As two setValue
    // calls, a failure between them left a row locked with no publishedBy —
    // and since re-submitting a published row is a no-op, it could never be
    // signed afterwards.
    sheet.getRange(hit.row, 34, 1, 2).setValues([[publishedAt, _sheetSafe(publishedBy || "")]]);
    return { ok: true, publishedAt: publishedAt };
  } finally {
    _bumpDataVersion();
    lock.releaseLock();
  }
}

// ── pharmacyOrders (TPN room, Pp 2026-10-30) ──────────────────────────────────
// One ward date's TPN orders, current revisions only: counts, and per order the
// NeoFeed ID, bed, birth weight, DOL, status, revision, the prescriber's name,
// the times and, for a submitted order, the sticker figures (AM). No name,
// initials or date of birth: the TPN room links an ID to an infant from the
// paper order, on its own PC (openspec tpn-room-stickers, D5).
// Also the row's entryId and the infant's twin letter and set size
// (walkthrough, 2026-10-30): an order deleted after printing and written again
// is revision 1 again, so only its entryId tells the room it is a new order;
// twins share BW and DOL, and the paper order prints "(Twin A)".
//
// The date window (ruling for this change, 2026-10-30): from the ward's today
// minus 7 days to today plus 1. The TPN room needs today and a week back for a
// reprint; +1 is headroom for an order dated ahead (the ward app's New log
// offers today and earlier days only, so today it holds none); a pharmacy account
// must not read any older day's orders. A real calendar date by the same
// Date.parse round trip as _normaliseEntryDate (so 2026-13-45 and 2026-02-30
// are refused), with a past limit as well as a future one. "" when it passes.
var PHARMACY_DATE_MSG = "date must be a real date from 7 days ago to tomorrow";
function _pharmacyDateRefusal(dateKey) {
  var at = Date.parse(dateKey + "T00:00:00Z");
  if (!isFinite(at) || new Date(at).toISOString().slice(0, 10) !== dateKey) return PHARMACY_DATE_MSG;
  var today = Date.parse(_wardDateKey() + "T00:00:00Z");
  if (at < today - 7 * 86400000 || at > today + 86400000) return PHARMACY_DATE_MSG;
  return "";
}
//
// Read by column index, so both tabs' headers are checked first, uncached:
// a column deleted by hand shifted staff emails into savedAt and submittedAt,
// and one inserted before Z put calcInputJson (an email and client text) into
// entryId (attack pass and task review, 2026-10-30). The write guard's
// 10-minute cached verdict does not see a column moved since, and this read
// ends up on a bag label; about 57 header cells per call. The fields are held
// to shape as well, for a cell edited by hand: a time only as an ISO
// timestamp; entryId only as a UUID (Utilities.getUuid, every writer); the
// prescriber is the Staff name of the account the server stamped as the saver
// (AB), never what a client wrote into calcInput; a bed only when it is a
// ward bed (a free-text bed may hold anything, and the TPN-room page refuses a
// blank or free-text bed either way).
var PHARMACY_ISO_TS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
var PHARMACY_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// A ward bed, canonical: "<prefix> <n>" for each run of the ward table, and
// "<prefix> <room>-<bed>" too for a two-part run (the iso rooms). Today
// /^(NICU \d+|iso \d+(-\d+)?|SCN \d+)$/.
var PHARMACY_WARD_BED = new RegExp("^(" + WARD_BED_RUNS.map(function (r) {
  return r.prefix + " \\d+" + (r.rooms ? "(-\\d+)?" : "");
}).join("|") + ")$");
function _pharmacyTime(v) {
  var s = String(v == null ? "" : v);
  return PHARMACY_ISO_TS.test(s) ? s : "";
}
function _pharmacySchemaNow(sheet, tab) {
  var bad = _schemaMismatch(sheet, tab);
  if (bad) throw _schemaError(tab, bad);
}
// The Daily_Log rows dated `dateKey` (ward time), at full width (AM included):
// columns Z (entryId) and A (ts) first, then only the blocks that hold that
// date, planned as the ward sync plans its own (_planLogBlocks). Reading the
// whole tab at 39 columns on every call grew with the tab (walkthrough,
// 2026-10-30: 228,684 cells at 6,018 rows). Each block row is matched to the
// first read by its entryId, which is unique; a mismatch, or a row count that
// changed, means an edit landed between the reads: read the whole tab again
// at its current length instead. The caller filters by date again, so the
// rows between two hits do no harm.
function _pharmacyLogRows(sheet, dateKey) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  var n = lastRow - 1;
  var width = Math.min(LOG_WIDTH, sheet.getMaxColumns());
  var whole = function () {
    var last = sheet.getLastRow();
    return last < 2 ? [] : sheet.getRange(2, 1, last - 1, width).getValues();
  };
  // Z before A: the entryId check then covers every read after the first.
  var idCol = sheet.getRange(2, 26, n, 1).getValues();
  var tsCol = sheet.getRange(2, 1, n, 1).getValues();
  var hits = [];
  for (var r = 0; r < n; r++) {
    if (_wardDateKey(tsCol[r][0]) === dateKey) hits.push(r);
  }
  if (!hits.length) return [];
  var blocks = _planLogBlocks(hits);
  var out = [];
  for (var b = 0; b < blocks.length; b++) {
    var start = blocks[b][0], end = blocks[b][1];
    var vals = sheet.getRange(2 + start, 1, end - start + 1, width).getValues();
    for (var k = 0; k < vals.length; k++) {
      if (String(vals[k][25]) !== String(idCol[start + k][0])) return whole();
      out.push(vals[k]);
    }
  }
  if (sheet.getLastRow() !== lastRow) return whole();
  return out;
}
// The row that signed a submitted order: from `row`, back along revisionOf (AK)
// through every revision saved with only its I/O changed (_ioOnlyRevision and the
// same stored figures). Returns that row and the entryIds walked, `row`'s first.
// `byEntryId` maps entryId (Z) to row; a revision it lacks ends the walk. Shared
// by pharmacyOrders (whose "Submit" time and prescriber it is) and the QI submit
// summary, so the two can never read a different time for one order.
function _orderSignerWalk(row, byEntryId) {
  var ids = [String(row[25] || "")];
  for (var hops = 0; hops < 50; hops++) {
    var prev = byEntryId[String(row[36] || "")];
    if (!prev) break;
    var asEntry = { constantsVersion: String(row[31] || ""), calcInput: _parseJson(row[24], null), weight: row[3] };
    var figures = _figuresOfRow(row);
    // A Current-weight correction that kept the order's number (_weightOnlyEntryFrom)
    // is the same order too. By orderRev as well: a save from before 2026-12-27 that
    // changed only the weight was a signed new version, and still reads as one.
    if (!(_ioOnlyRevision(prev, asEntry) && _sameStoredFigures(prev, figures))
      && !(_orderRevOf(prev) === _orderRevOf(row) && _weightOnlyRevision(prev, asEntry) && _sameStoredFigures(prev, figures, true))) break;
    row = prev;
    ids.push(String(row[25] || ""));
  }
  return { row: row, ids: ids };
}
// An order written on a ward that only tries the calculation (WARD_TABLE trialOnly; Pp, 2026-12-25). The TPN room never
// sees it. Read from the order, not the bed: a NICU order stays on the room's list after the infant moves to PICU.
function _isTrialOrder(row) {
  var ci = _parseJson(row[24], null);
  return !!ci && typeof ci === "object" && ci.trialOrder === true;
}
var TRIAL_WARDS = WARD_TABLE.wards.filter(function (w) { return w.trialOnly; }).map(function (w) { return w.key; });
function pharmacyOrders(dateKey) {
  var ss = _book();
  var patSheet = getSheetPat(ss), sheet = getSheetLog(ss);
  _pharmacySchemaNow(patSheet, "Patient_Registry");
  _pharmacySchemaNow(sheet, "Daily_Log");
  var pat = patSheet.getDataRange().getValues();
  var bedOf = {}, bwOf = {}, twinOf = {}, setOf = {}, active = 0;
  for (var i = 1; i < pat.length; i++) {
    var sid = String(pat[i][0] || "");
    if (!sid) continue;
    var bed = _normBed(pat[i][10]);
    bedOf[sid] = PHARMACY_WARD_BED.test(bed) ? bed : "";
    bwOf[sid] = _numSafe(pat[i][3], 0);
    var twin = String(pat[i][8] || "").trim().toUpperCase();
    twinOf[sid] = /^[A-D]$/.test(twin) ? twin : "";
    setOf[sid] = _numSafe(pat[i][17], 0);
    if (_onUnitStatus(pat[i][9]) && TRIAL_WARDS.indexOf(_patientWardOfRow(pat[i])) < 0) active++;
  }
  var staff = getSheetStaff().getDataRange().getValues();
  var staffName = {}, staffIsNurse = {};
  for (var s = 1; s < staff.length; s++) {
    var email = String(staff[s][0] || "").trim().toLowerCase();
    var name = String(staff[s][2] || "").trim();
    if (name && name.indexOf("@") === -1) staffName[email] = name;
    if (_staffRole(staff[s][1]) === "nurse") staffIsNurse[email] = true;
  }
  var orders = [], submitted = 0, drafts = 0;
  var rows = _pharmacyLogRows(sheet, dateKey);
  var byEntryId = {};
  for (var b = 0; b < rows.length; b++) byEntryId[String(rows[b][25] || "")] = rows[b];
  // AB (lastModifiedBy), else P (submittedBy) for a row from before AB.
  var saverOf = function (row) { return String(row[27] || row[15] || "").trim().toLowerCase(); };
  // Who submitted a submitted order (P1, stakeholder walk 2026-11-07): a revision
  // saved with only its I/O changed (_ioOnlyRevision), by a nurse or, since
  // 2026-11-15, a doctor (Pp: an I/O-only save is not a new version), names the
  // account that submitted the order before it. Any other row names its own saver. `ids` are the
  // entryIds walked, the current row's first: every one of them carries the same bag,
  // so a print of any of them is not "changed after print" (tpn-room-core.js).
  var submitterRow = function (row) { return _orderSignerWalk(row, byEntryId); };
  if (rows.length) {
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r];
      if (_wardDateKey(row[0]) !== dateKey) continue;
      if (!/^TPN/.test(String(row[13] || ""))) continue;
      if (row[37]) continue;   // superseded by a later revision
      if (_isTrialOrder(row)) continue;
      var isDraft = String(row[14] || "").trim().toLowerCase() === "draft";
      if (isDraft) drafts++; else submitted++;
      var walked = isDraft ? { row: row, ids: [String(row[25] || "")] } : submitterRow(row);
      var signer = walked.row;
      // A draft names whose order it is (orderBy), not a nurse who added I/O to it.
      var saver = isDraft ? _orderByOf(row) : saverOf(signer);
      var prescriber = Object.prototype.hasOwnProperty.call(staffName, saver) ? staffName[saver] : "";
      var rowSid = String(row[1] || "");
      orders.push({
        sessionId: rowSid,
        entryId: PHARMACY_UUID.test(String(row[25] || "")) ? String(row[25]) : "",
        bed: bedOf[rowSid] || "",
        bw: bwOf[rowSid] || 0,
        twinSuffix: twinOf[rowSid] || "",
        multiplesCount: setOf[rowSid] || 0,
        dol: _numSafe(row[2], 0),
        status: isDraft ? "draft" : "submitted",
        // The revision that changed the order: a nurse's I/O-only revision keeps the
        // number pharmacy already has (workflow check, 2026-11-07).
        revision: _numSafe((_parseJson(row[24], {}) || {}).orderRev, 0) || _numSafe(signer[35], 1),
        prescriber: prescriber,
        savedAt: _pharmacyTime(row[26]),
        submittedAt: _pharmacyTime(signer[33]),
        sameBagEntryIds: walked.ids.filter(function (id) { return PHARMACY_UUID.test(id); }),
        printJson: isDraft ? null : _parseJson(row[38], null),
      });
    }
  }
  return { ok: true, date: dateKey, counts: { submitted: submitted, drafts: drafts, active: active }, orders: orders };
}

// ── deleteDailyNutrition (admin-only, permanent) ────────────────
// Used to remove erroneous/test rows (e.g. a mock entry saved by mistake).
// Not exposed to doctor/nurse roles — clinical history should normally be
// corrected via updateDailyNutrition, not removed.
// The audit row is written FIRST and the delete is abandoned if it cannot be
// (2026-09-17 review, SEC-B15): a destructive action must never happen
// unrecorded. doPost adds the "deleteDailyLog" row once it has succeeded.
// A submitted (published) order can be deleted too (Pp, 2026-10-29: an order
// saved on the wrong infant). Since every Submit locks the order, refusing a
// published row left no way to take one off. The delete removes the whole
// order: this row and every revision before it (revisionOf, AK). A
// superseded row left behind would stay on this infant's record unseen and
// hold the date against a new order (_findLogEntryOnDate).
function deleteDailyNutrition(sessionId, entryId, actorEmail) {
  if (!_requiredString(entryId)) return { error: "entryId is required" };
  if (!_requiredString(sessionId)) return { error: "sessionId is required" };
  var lock = LockService.getScriptLock();
  _waitLockOrBusy(lock, 10000);
  try {
    var sheet = getSheetLog();
    _assertSchema(sheet, "Daily_Log");
    var hit = _findLogRowByEntryId(sheet, entryId);
    if (hit && hit.shifted) throw _codedError(ROW_MOVED_MSG, "", true);
    if (!hit) return { error: "ไม่พบข้อมูลที่ต้องการลบ — อาจถูกลบไปแล้ว" };
    if (String(hit.data[1]) !== String(sessionId)) return { error: "Entry does not belong to this patient" };
    // History under a newer revision is deleted with that revision, never alone.
    if (hit.data[37]) return { error: "รายการนี้มีฉบับแก้ไขใหม่แล้ว — ลบจากฉบับล่าสุด" };
    var rows = _revisionChainRows(sheet, hit.row, entryId, String(hit.data[36] || ""), sessionId);
    // Every row is checked before any goes (Vera, 2026-10-29): a row that moved
    // halfway through would leave the older versions hidden, holding the date.
    for (var c = 0; c < rows.length; c++) _assertRowStillHolds(sheet, rows[c].row, 26, rows[c].entryId);
    _logAuditStrict("deleteDailyLog:start", sessionId, actorEmail || "");
    // Bottom row first, so the row numbers above it still hold.
    for (var i = 0; i < rows.length; i++) sheet.deleteRow(rows[i].row);
    return { ok: true };
  } finally {
    _bumpDataVersion();
    lock.releaseLock();
  }
}
// The row to delete and each row it revised, following revisionOf (AK) back
// to revision 1, for this patient only, sorted bottom row first.
function _revisionChainRows(sheet, row, entryId, revisionOf, sessionId) {
  var rows = [{ row: row, entryId: entryId }];
  if (!revisionOf) return rows;
  var lastRow = sheet.getLastRow();
  var width = Math.min(sheet.getMaxColumns(), 37);
  var all = lastRow >= 2 && width >= 26 ? sheet.getRange(2, 1, lastRow - 1, width).getValues() : [];
  var seen = {};
  seen[entryId] = true;
  var next = revisionOf;
  while (next && !seen[next]) {
    seen[next] = true;
    var found = null;
    for (var i = 0; i < all.length; i++) {
      if (String(all[i][25]) === next && String(all[i][1]) === String(sessionId)) { found = i; break; }
    }
    if (found === null) break;
    rows.push({ row: found + 2, entryId: next });
    next = String(all[found][36] || "");
  }
  rows.sort(function (a, b) { return b.row - a.row; });
  return rows;
}

// ── Nursing_Log: the nurses' daily Intake/Output (UX roadmap #4) ─────────────
// Mirrors the Daily_Log write paths on purpose — same lock, same schema guard,
// same one-row-per-patient-per-date rule with the same DuplicateDate contract,
// same optimistic-concurrency check, same re-check before a positional write,
// same DATA_VERSION bump so the next sync from any device sees the save.
// Plausibility bounds, not clinical targets: 0–3000 mL per 24 h (the order's own
// I/O bounds) and 0–20 stools. A blank field stays blank ("not recorded"); a
// record with nothing in it at all is refused, because it would read as a
// completed day. feedType is an EN_DB-style key or blank — never free text
// (PDPA minimisation: no column here can hold a name or a note).
var NURSING_ML_FIELDS = [
  ["ivInMl", "IV intake (mL/24 h)"], ["enInMl", "Enteral intake (mL/24 h)"],
  ["urineMl", "Urine (mL/24 h)"], ["drainMl", "Drain (mL/24 h)"],
];
var NURSING_FEED_KEY_RE = /^[A-Z][A-Z0-9_]{0,39}$/;
var NURSING_EMPTY_MSG = "ยังไม่ได้กรอกค่าใดเลย — กรอกอย่างน้อยหนึ่งช่องก่อนบันทึก";
function _validateNursingEntry(entry) {
  var any = false;
  for (var i = 0; i < NURSING_ML_FIELDS.length; i++) {
    var k = NURSING_ML_FIELDS[i][0];
    _checkRange(entry[k], 0, 3000, NURSING_ML_FIELDS[i][1]);
    if (entry[k] !== "" && entry[k] != null) any = true;
  }
  _checkRange(entry.stoolCount, 0, 20, "Stool (ครั้ง/24 ชม.)");
  if (entry.stoolCount !== "" && entry.stoolCount != null) {
    if (Math.floor(Number(entry.stoolCount)) !== Number(entry.stoolCount)) throw new Error("จำนวนครั้งอุจจาระต้องเป็นจำนวนเต็ม");
    any = true;
  }
  var feed = entry.feedType == null ? "" : entry.feedType;
  if (typeof feed !== "string" || (feed !== "" && !NURSING_FEED_KEY_RE.test(feed))) {
    throw new Error("ชนิดนมไม่ถูกต้อง — เลือกจากรายการ");
  }
  if (!any) throw new Error(NURSING_EMPTY_MSG);
}
function _buildNursingRow(sessionId, entry, entryId, enteredBy, lastModified, lastModifiedBy) {
  _validateNursingEntry(entry);
  return [
    _sheetSafe(entry.ts), _sheetSafe(sessionId),
    _numSafe(entry.ivInMl), _numSafe(entry.enInMl), _sheetSafe(entry.feedType || ""),
    _numSafe(entry.urineMl), _numSafe(entry.drainMl), _numSafe(entry.stoolCount),
    _sheetSafe(entryId), _sheetSafe(enteredBy || ""), lastModified, _sheetSafe(lastModifiedBy || ""),
    _sheetSafe(_nursingAppVersion(entry.appVersion)),
  ];
}
// Column M holds the build that wrote the row — data.js appVersion(), e.g.
// "b=f48894ce64;d=09ec74e9c7;…" or "2026-09-11-review" — and nothing else. It
// was the one column a hand-made request could fill with free text (a name, a
// note), which Nursing_Log promises never to hold; anything that is not a
// build token is stored as blank rather than refusing the nurses' save.
var NURSING_APP_VERSION_RE = /^[A-Za-z0-9][A-Za-z0-9=;._-]{0,199}$/;
function _nursingAppVersion(v) {
  return (typeof v === "string" && NURSING_APP_VERSION_RE.test(v)) ? v : "";
}
// entryId is column I (9). Same { row, data } / { shifted } contract as
// _findLogRowByEntryId.
function _findNursingRowByEntryId(sheet, entryId) {
  var want = String(entryId);
  var lastRow = sheet.getLastRow();
  if (lastRow < 2 || sheet.getMaxColumns() < 9) return null;
  var ids = sheet.getRange(2, 9, lastRow - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) !== want) continue;
    var data = sheet.getRange(i + 2, 1, 1, Math.min(NURSING_WIDTH, sheet.getMaxColumns())).getValues()[0];
    if (String(data[8]) !== want) return { shifted: true };
    return { row: i + 2, data: data };
  }
  return null;
}
function _findNursingOnDate(sheet, sessionId, targetDate) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  var rows = sheet.getRange(2, 1, lastRow - 1, Math.min(9, sheet.getMaxColumns())).getValues();
  var sid = String(sessionId);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][1]) !== sid) continue;
    if (_wardDateKey(rows[i][0]) !== targetDate) continue;
    return { entryId: String(rows[i][8] == null ? "" : rows[i][8]) };
  }
  return null;
}
function logNursingEntry(sessionId, entry, enteredBy, seesArchive) {
  var lock = LockService.getScriptLock();
  _waitLockOrBusy(lock, 10000);
  try {
    if (!_requiredString(sessionId)) return { error: "sessionId is required" };
    entry = (entry && typeof entry === "object") ? entry : {};
    var dateCheck = _normaliseEntryDate(entry.ts);
    if (dateCheck.error) return { error: dateCheck.error };
    entry = Object.assign({}, entry, { ts: dateCheck.ts });
    var entryId = Utilities.getUuid();
    var lastModified = new Date().toISOString();
    // Validates (and throws) inside the lock, as logDailyNutrition does.
    var row = _buildNursingRow(sessionId, entry, entryId, enteredBy, lastModified, enteredBy);
    if (seesArchive !== true) {
      var regRows = getSheetPat().getDataRange().getValues();
      for (var r = 1; r < regRows.length; r++) {
        if (String(regRows[r][0]) === String(sessionId) && _outsideWardList(regRows[r], seesArchive)) return { error: OUTSIDE_WARD_LIST_MSG };
      }
    }
    if (!_patientExists(sessionId)) {
      return { error: "ไม่พบผู้ป่วยรายนี้ในทะเบียน — ลงทะเบียนให้สำเร็จก่อนบันทึก (" + sessionId + ")" };
    }
    var sheet = getSheetNursing();
    _assertSchema(sheet, "Nursing_Log");
    var existing = _findNursingOnDate(sheet, sessionId, dateCheck.ts);
    if (existing) {
      return {
        error: "มีบันทึก I/O ของผู้ป่วยรายนี้ในวันที่ " + dateCheck.ts + " แล้ว — กรุณาเปิดรายการเดิมเพื่อแก้ไข",
        code: "DuplicateDate", entryId: existing.entryId,
      };
    }
    sheet.appendRow(row);
    return { entryId: entryId, lastModified: lastModified };
  } finally {
    _bumpDataVersion();
    lock.releaseLock();
  }
}
// An edit keeps the row's own date and its original enteredBy; only the values
// and lastModified/lastModifiedBy move. Refused, not overwritten, when the row
// changed since the client read it.
function updateNursingEntry(sessionId, entryId, expectedLastModified, entry, editedBy) {
  if (!_requiredString(entryId)) return { error: "entryId is required" };
  if (!_requiredString(sessionId)) return { error: "sessionId is required" };
  var lock = LockService.getScriptLock();
  _waitLockOrBusy(lock, 10000);
  try {
    var sheet = getSheetNursing();
    _assertSchema(sheet, "Nursing_Log");
    var hit = _findNursingRowByEntryId(sheet, entryId);
    if (hit && hit.shifted) throw _codedError(ROW_MOVED_MSG, "", true);
    if (!hit) return { error: "ไม่พบบันทึก I/O ที่ต้องการแก้ไข — อาจถูกลบไปแล้ว" };
    var cur = hit.data;
    if (String(cur[1]) !== String(sessionId)) return { error: "บันทึกนี้ไม่ตรงกับผู้ป่วยรายนี้" };
    var currentLastModified = String(cur[10] || "");
    if (currentLastModified !== String(expectedLastModified || "")) {
      return { conflict: true, current: { lastModified: currentLastModified, lastModifiedBy: String(cur[11] || "") } };
    }
    entry = (entry && typeof entry === "object") ? entry : {};
    entry = Object.assign({}, entry, { ts: _wardDateKey(cur[0] instanceof Date ? cur[0] : String(cur[0] || "").slice(0, 10)) });
    var newLastModified = new Date().toISOString();
    var row = _buildNursingRow(sessionId, entry, entryId, String(cur[9] || editedBy || ""), newLastModified, editedBy);
    _assertRowStillHolds(sheet, hit.row, 9, entryId);
    sheet.getRange(hit.row, 1, 1, row.length).setValues([row]);
    return { ok: true, lastModified: newLastModified };
  } finally {
    _bumpDataVersion();
    lock.releaseLock();
  }
}
function deleteNursingEntry(sessionId, entryId, actorEmail) {
  if (!_requiredString(entryId)) return { error: "entryId is required" };
  if (!_requiredString(sessionId)) return { error: "sessionId is required" };
  var lock = LockService.getScriptLock();
  _waitLockOrBusy(lock, 10000);
  try {
    var sheet = getSheetNursing();
    _assertSchema(sheet, "Nursing_Log");
    var hit = _findNursingRowByEntryId(sheet, entryId);
    if (hit && hit.shifted) throw _codedError(ROW_MOVED_MSG, "", true);
    if (!hit) return { error: "ไม่พบบันทึก I/O ที่ต้องการลบ — อาจถูกลบไปแล้ว" };
    if (String(hit.data[1]) !== String(sessionId)) return { error: "บันทึกนี้ไม่ตรงกับผู้ป่วยรายนี้" };
    _logAuditStrict("deleteNursingLog:start", sessionId, actorEmail || "");
    _assertRowStillHolds(sheet, hit.row, 9, entryId);
    sheet.deleteRow(hit.row);
    return { ok: true };
  } finally {
    _bumpDataVersion();
    lock.releaseLock();
  }
}

// ── deletePatient (doctor or admin, permanent) ──────────────────
// Removes the Patient_Registry row AND every Daily_Log row for that
// sessionId. Previously the "Delete session" button in the UI was
// deliberately local-only (see HANDOFF.md) — it only hid the patient in the
// current browser, so the next sync from GAS pulled the same row straight
// back in. This is the real, server-side counterpart: once called, the
// session no longer exists in the sheet, so a resync can't resurrect it.
// Daily_Log rows are deleted too, not just the registry row — sessionId is
// derived from initials+BW+twinSuffix (see data.js), so leaving old log rows
// behind under a sessionId that could later be regenerated for a different
// admission would silently attach one patient's clinical history to another.
//
// Since 2026-09-17 (review UP-B6, SEC-B14, SEC-B15), in this order:
//   1. a submitted order asks for a second yes (needsConfirm, since
//      2026-11-12; it used to refuse outright), and a caller who does not see
//      the archive (a doctor, 2026-11-15) is refused a record outside the ward's
//      sync window or a PDPA-erased one: Delete session is for the patients the
//      ward sees, and an erased row is kept for the medical-record duty;
//   2. write the "deletePatient:start" audit row, and stop if that fails;
//   3. delete the Daily_Log rows, bottom-up, re-checking each row first;
//   4. delete the registry row LAST;
// and doPost writes the "deletePatient" row once this returns ok.
// Registry-first used to mean a timeout part-way through left orphan log rows
// under an id nobody could see or delete — the retry answered "ไม่พบ session".
// Log-first means a partial failure leaves the patient visible, and a retry
// (registry row present or already gone) simply finishes the cleanup.
function deletePatient(sessionId, actorEmail, confirmPublished, seesArchive) {
  if (!_requiredString(sessionId)) return { error: "sessionId is required" };
  var lock = LockService.getScriptLock();
  _waitLockOrBusy(lock, 10000);
  try {
    var sid = String(sessionId);
    var patSheet = getSheetPat();
    var logSheet = getSheetLog();
    _assertSchema(patSheet, "Patient_Registry");
    _assertSchema(logSheet, "Daily_Log");
    var patData = patSheet.getDataRange().getValues();
    var patRows = [];
    for (var i = 1; i < patData.length; i++) {
      if (String(patData[i][0]) === sid) patRows.push(i + 1);
    }
    var logData = logSheet.getLastRow() > 0 ? logSheet.getDataRange().getValues() : [[]];
    var logRows = [];
    var publishedCount = 0;
    for (var j = 1; j < logData.length; j++) {
      if (String(logData[j][1]) !== sid) continue;
      logRows.push(j + 1);
      // A submitted order is column O, not only a locked one (AH): an order whose Submit lock
      // failed, or one from before release #201, is submitted with AH blank, and the TPN room lists
      // it (code review, 2026-11-19: such a patient was deleted on the first call).
      var status = String(logData[j][14] == null ? "" : logData[j][14]).trim().toLowerCase();
      if (logData[j][33] || status !== "draft") publishedCount++;
    }
    if (!patRows.length && !logRows.length) return { error: "ไม่พบ session นี้ในระบบ — อาจถูกลบไปแล้ว" };
    // A doctor deletes only what the ward sees (Vera, 2026-11-15): a registry
    // row inside the sync window and not PDPA-erased. Orphan log rows with no
    // registry row, archived records and erased rows stay an admin's call.
    if (seesArchive !== true) {
      var todayKey = _wardDateKey();
      var visible = patRows.length > 0 && patRows.every(function (r) {
        var row = patData[r - 1];
        return !_isPdpaErased(row) && _patientInSyncWindow(row[9], row[16], todayKey);
      });
      if (!visible) return { error: "Forbidden — ผู้ป่วยรายนี้อยู่นอกรายชื่อของวอร์ด ให้ admin เป็นผู้ลบ" };
    }
    // Submitted orders used to block the delete outright. Since 2026-11-12
    // (Pp) an admin, and since 2026-11-15 a doctor, may delete after a second yes: the first call returns
    // needsConfirm with the count, and only a call carrying
    // confirmPublished === true goes ahead. The count comes from the Sheet,
    // not the client's log, so an infant outside the sync window still asks.
    if (publishedCount > 0 && confirmPublished !== true) {
      return { needsConfirm: true, code: "HasPublished", publishedCount: publishedCount };
    }
    if (publishedCount > 0) _logAuditStrict("deletePatient:published=" + publishedCount, sid, actorEmail || "");
    // Nursing_Log rows go with the patient too (UX roadmap #4), for the same
    // reason as Daily_Log's: a sessionId can be re-issued to a different
    // infant, who must not inherit this one's Intake/Output. Found before
    // anything is deleted; no tab yet means nothing to find.
    var nurseSheet = _book().getSheetByName("Nursing_Log");
    var nurseRows = [];
    if (nurseSheet) {
      _assertSchema(nurseSheet, "Nursing_Log");
      var nLastRow = nurseSheet.getLastRow();
      var nIds = nLastRow > 1 ? nurseSheet.getRange(2, 2, nLastRow - 1, 1).getValues() : [];
      for (var n = 0; n < nIds.length; n++) if (String(nIds[n][0]) === sid) nurseRows.push(n + 2);
    }
    _logAuditStrict("deletePatient:start", sid, actorEmail || "");
    for (var k = logRows.length - 1; k >= 0; k--) {
      _assertRowStillHolds(logSheet, logRows[k], 2, sid);
      logSheet.deleteRow(logRows[k]);
    }
    for (var nk = nurseRows.length - 1; nk >= 0; nk--) {
      _assertRowStillHolds(nurseSheet, nurseRows[nk], 2, sid);
      nurseSheet.deleteRow(nurseRows[nk]);
    }
    for (var m = patRows.length - 1; m >= 0; m--) {
      _assertRowStillHolds(patSheet, patRows[m], 1, sid);
      patSheet.deleteRow(patRows[m]);
    }
    _qiClearExportTab();
    return { ok: true };
  } finally {
    _bumpDataVersion();
    lock.releaseLock();
  }
}

// ── Daily-log edit lock (acquireLogLock / releaseLogLock) ───────
// Keyed by sessionId+date (the same granularity as "one entry per calendar
// day"), not entryId — a brand-new entry has no entryId yet, and the whole
// point is to catch two people opening the SAME date before either has saved.
// Held in CacheService, whose own TTL is the only expiry mechanism (no
// manual "held.ts too old?" check) — that's what makes a crashed/closed tab
// self-heal instead of leaving the entry permanently locked.
function _logLockKey(sessionId, date) {
  return "loglock_" + String(sessionId || "") + "_" + String(date || "");
}
// A stored value that is not the JSON this file wrote reads as "not held"
// (2026-09-17 review, UP-B13): JSON.parse used to throw straight out of the
// request, so one corrupt cache value made the entry un-openable for everyone
// until its TTL expired. Arguments must be short strings — the key is built
// from them, and CacheService throws on a key over 250 characters.
function _logLockArgsOk(sessionId, date) {
  return typeof sessionId === "string" && sessionId.length > 0 && sessionId.length <= 100 &&
         typeof date === "string" && date.length > 0 && date.length <= 20;
}
function _parseLogLockHolder(raw) {
  try {
    var held = JSON.parse(raw);
    return (held && typeof held === "object" && typeof held.email === "string") ? held : null;
  } catch (e) { return null; }
}
function acquireLogLock(sessionId, date, user) {
  if (!_logLockArgsOk(sessionId, date)) return { ok: true, locked: false };
  var cache = CacheService.getScriptCache();
  var key = _logLockKey(sessionId, date);
  var raw = cache.get(key);
  var held = raw ? _parseLogLockHolder(raw) : null;
  if (held && held.email !== user.email) {
    return { ok: true, locked: true, holder: { name: held.name, email: held.email, ts: held.ts } };
  }
  // Not held, held by this same user (heartbeat), or unreadable — (re)acquire.
  cache.put(key, JSON.stringify({ email: user.email, name: user.name, ts: new Date().toISOString() }), LOG_LOCK_TTL_SECONDS);
  return { ok: true, locked: false };
}
function releaseLogLock(sessionId, date, user) {
  if (!_logLockArgsOk(sessionId, date)) return;
  var cache = CacheService.getScriptCache();
  var key = _logLockKey(sessionId, date);
  var raw = cache.get(key);
  if (!raw) return;
  var held = _parseLogLockHolder(raw);
  // Only the holder can release it; an unreadable value is simply cleared.
  if (!held || held.email === user.email) cache.remove(key);
}

// ── backfillLegacyEntryIds — run once from Apps Script editor ─
// Pre-migration Daily_Log rows predate the entryId/lastModified/
// lastModifiedBy columns (Z/AA/AB) and are left blank there, which makes
// the frontend treat them as read-only (see log.jsx: editable requires a
// truthy entryId). This assigns each such row a stable entryId (and a
// lastModified stamp if it doesn't already have one) so it becomes
// editable like any normal entry. Already-migrated rows are untouched;
// safe to re-run — it only ever fills in blanks, never overwrites.
//
// 2026-09-17: refuses on column drift like every other Daily_Log write,
// escapes the lastModified it writes back (it was read from the sheet — see
// _sheetSafe's rule), and bumps DATA_VERSION so ward devices see the newly
// editable rows on their next sync instead of after the payload cache expires.
function backfillLegacyEntryIds() {
  var sheet = getSheetLog();
  _assertSchema(sheet, "Daily_Log");
  var data  = sheet.getDataRange().getValues();
  var fixed = 0;
  for (var i = 1; i < data.length; i++) {
    var sessionId = String(data[i][1] || "");
    if (!sessionId) continue; // blank trailing row
    var entryId = String(data[i][25] || "");
    if (entryId) continue; // already migrated
    var newEntryId    = Utilities.getUuid();
    var lastModified  = String(data[i][26] || "") || new Date().toISOString();
    sheet.getRange(i + 1, 26, 1, 2).setValues([[newEntryId, _sheetSafe(lastModified)]]);
    fixed++;
  }
  if (fixed) _bumpDataVersion();
  Logger.log("Backfilled entryId for " + fixed + " legacy row(s).");
  return fixed;
}

// ── ensureStaffHeaderColumns — run once from the editor or clasp ─
// The Staff tab created before the forced-password-change work only has
// headers A–F. getSheetStaff() writes the full A–H header row, but ONLY when
// it has to create the sheet from scratch, so the live tab never gained
// labels for G (must_change_password) / H (temp_password). Auto-provisioning
// writes values into those columns regardless (setValues over E:H), so this
// is cosmetic — but an unlabelled column holding a plaintext temp password is
// exactly the kind of thing someone later mistakes for junk and deletes.
//
// Dry-run by default: call with no arguments to see what it WOULD do.
// Pass true to actually write. Only ever fills a blank header cell — if
// G1/H1 already contain anything at all it reports and changes nothing,
// so it is safe to re-run.
function ensureStaffHeaderColumns(apply) {
  var WANT = { 7: "must_change_password", 8: "temp_password" };
  var sh   = getSheetStaff();
  var out  = { applied: apply === true, sheetLastColumn: sh.getLastColumn(), changes: [], skipped: [] };

  Object.keys(WANT).forEach(function (colStr) {
    var col     = Number(colStr);
    var cell    = sh.getRange(1, col);
    var current = String(cell.getValue() || "").trim();
    if (current === WANT[col]) {
      out.skipped.push("col " + col + ": already '" + current + "'");
    } else if (current !== "") {
      // Someone put something else here — do not clobber it.
      out.skipped.push("col " + col + ": OCCUPIED by '" + current + "' — left alone");
    } else {
      out.changes.push("col " + col + ": '' -> '" + WANT[col] + "'");
      if (apply === true) cell.setValue(WANT[col]);
    }
  });

  out.headerRowAfter = sh.getRange(1, 1, 1, Math.max(8, sh.getLastColumn())).getValues()[0];
  Logger.log(JSON.stringify(out, null, 2));
  return out;
}

// Apply variant — the Apps Script editor's Run button can't pass arguments,
// so this exists purely so both the dry run and the real thing are pickable
// from the function dropdown. Same guarantees: only fills blank header cells.
function applyStaffHeaderColumns() {
  return ensureStaffHeaderColumns(true);
}

// ── Staff wards (ward-scoped access, 2026-11-24) ──────────────────────────
// The ward table, each account and its wards, for the admin page. No password
// column is read into the reply: email, name, role, active and wards only.
function getStaffWards() {
  var rows = getSheetStaff().getDataRange().getValues();
  var col = _staffWardsCol(rows[0]);
  var staff = [];
  for (var i = 1; i < rows.length; i++) {
    var email = String(rows[i][0] || "").trim();
    if (!email) continue;
    var role = _staffRole(rows[i][1]);
    staff.push({
      email: email,
      name: String(rows[i][2] || ""),
      role: role || "",
      active: rows[i][3] === true || String(rows[i][3]).toUpperCase() === "TRUE",
      wards: role === "admin" ? WARD_KEYS.slice() : col < 0 ? [] : _wardsFromCell(rows[i][col]),
    });
  }
  return {
    ok: true, columnReady: col >= 0,
    wardTable: WARD_TABLE.wards.map(function (w) { return { key: w.key, label: w.label }; }),
    staff: staff,
  };
}
var STAFF_WARDS_NO_COLUMN_MSG = "ชีต Staff ยังไม่มีคอลัมน์ wards — ให้ผู้ดูแลระบบรัน applyStaffWardsMigration ก่อน";
// Replaces one doctor's or nurse's wards. `wards` is a list of the table's keys,
// each once ([] takes every ward away). An admin holds every ward and pharmacy
// none, by role, so neither is set here. Under the script lock, and the audit row
// is written first: an access change must not happen unrecorded. The row records
// who changed whose account to which wards; no patient is named.
function setStaffWards(email, wards, adminEmail) {
  if (typeof email !== "string" || !email.trim() || email.length > 254) return { error: "email is required" };
  if (!Array.isArray(wards) || wards.length > WARD_KEYS.length) return { error: "wards must be a list of ward keys" };
  var seen = {};
  for (var w = 0; w < wards.length; w++) {
    var key = typeof wards[w] === "string" ? wards[w] : "";
    if (WARD_KEYS.indexOf(key) < 0) return { error: "ไม่มีหอ " + String(key).slice(0, 20) + " ในตารางหอ" };
    if (seen[key]) return { error: "หอ " + key + " ซ้ำ" };
    seen[key] = true;
  }
  var canon = WARD_KEYS.filter(function (k) { return seen[k] === true; });
  var lock = LockService.getScriptLock();
  _waitLockOrBusy(lock, 10000);
  try {
    var sh = getSheetStaff();
    var rows = sh.getDataRange().getValues();
    var col = _staffWardsCol(rows[0]);
    if (col < 0) return { error: STAFF_WARDS_NO_COLUMN_MSG };
    var el = email.trim().toLowerCase();
    var at = -1;
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0]).trim().toLowerCase() === el) { at = i; break; }
    }
    if (at < 0) return { error: "ไม่พบบัญชีนี้ในชีต Staff" };
    var role = _staffRole(rows[at][1]);
    if (role !== "doctor" && role !== "nurse") {
      return { error: role === "admin" ? "admin ดูแลทุกหออยู่แล้วโดยตำแหน่ง — ไม่ต้องกำหนดหอ"
        : "กำหนดหอได้เฉพาะบัญชี doctor และ nurse" };
    }
    var target = String(rows[at][0]).trim().toLowerCase();
    _logAuditStrict("setStaffWards " + (canon.join(",") || "none"), "staff:" + target, adminEmail);
    _assertRowStillHolds(sh, at + 1, 1, String(rows[at][0]));
    sh.getRange(at + 1, col + 1).setValue(canon.join(","));
    // The account's next request reads the new wards, not the cached row.
    _forgetStaffRow(target);
    return { ok: true, email: target, wards: canon };
  } finally {
    lock.releaseLock();
  }
}

// ── applyStaffWardsMigration — run once from the editor, before the deploy ──
// The backend that filters by ward gives an account with no ward no patient, so
// before that version is made live (REFERENCE.md § Backend, ward-scoped access):
//   1. adds the `wards` header after the last Staff column, if it is not there;
//   2. gives every doctor and nurse row whose cell is blank MIGRATION_WARDS
//      (NICU,SCN: the wards everyone saw before), and leaves a cell that holds
//      anything, admin rows and pharmacy rows as they are;
//   3. lists, by Patient_Registry row number, the patients on the unit or inside
//      the ward's sync window whose ward cannot be read (no bed and no previous
//      bed, or a bed in no ward). After the deploy only an admin sees them: give
//      each a bed first. Row numbers, not IDs: an ID issued before 2026-09-27
//      carries the initials (Vera, 2026-11-24).
// migrateStaffWards() is the dry run and changes nothing; the Run button cannot
// pass an argument, hence applyStaffWardsMigration. Safe to re-run: a filled
// cell is never written again. The log carries counts and row numbers, never
// an ID, a name or an email.
function migrateStaffWards(apply) {
  apply = apply === true;
  var out = { applied: apply, column: "", wouldFill: 0, filled: 0, staffRowsFilled: [], patientRowsWithNoWard: [] };
  var lock = apply ? LockService.getScriptLock() : null;
  if (lock) _waitLockOrBusy(lock, 30000);
  try {
    var sh = getSheetStaff();
    var rows = sh.getDataRange().getValues();
    var col = _staffWardsCol(rows[0]);
    if (col < 0) {
      col = Math.max(sh.getLastColumn(), (rows[0] || []).length);
      out.column = "added at column " + (col + 1) + (apply ? "" : " (dry run: not yet)");
      if (apply) {
        if (sh.getMaxColumns() < col + 1) sh.insertColumnsAfter(sh.getMaxColumns(), col + 1 - sh.getMaxColumns());
        sh.getRange(1, col + 1).setValue(STAFF_WARDS_HEADER);
      }
    } else {
      out.column = "found at column " + (col + 1);
    }
    var give = MIGRATION_WARDS.filter(function (k) { return WARD_KEYS.indexOf(k) >= 0; }).join(",");
    for (var i = 1; i < rows.length; i++) {
      var role = _staffRole(rows[i][1]);
      if (role !== "doctor" && role !== "nurse") continue;
      if (String(rows[i][col] == null ? "" : rows[i][col]).trim() !== "") continue;
      out.wouldFill++;
      if (!apply) continue;
      sh.getRange(i + 1, col + 1).setValue(give);
      out.filled++;
      out.staffRowsFilled.push(i + 1);
      _forgetStaffRow(String(rows[i][0] || ""));
    }
    var pats = getSheetPat().getDataRange().getValues();
    var todayKey = _wardDateKey();
    for (var j = 1; j < pats.length; j++) {
      if (!String(pats[j][0] || "") || !_patientInSyncWindow(pats[j][9], pats[j][16], todayKey)) continue;
      if (!_patientWardOfRow(pats[j])) out.patientRowsWithNoWard.push(j + 1);
    }
  } finally {
    // Every ward set's cached sync goes too: the wards an account holds have
    // just changed (and the harness rule: a locked reader of Patient_Registry bumps).
    if (lock) { _bumpDataVersion(); lock.releaseLock(); }
  }
  Logger.log(JSON.stringify(out, null, 2));
  return out;
}
function applyStaffWardsMigration() {
  return migrateStaffWards(true);
}

// ── applySkWardsGrant — run once from the editor, after the deploy that adds the wards ──
// Pp, 2026-12-25: every doctor named in the Staff sheet now may use all of สก.'s wards. Adds the wards of the
// table that have a `group` to every doctor row, keeping the wards the row already holds. Nurse, admin and
// pharmacy rows are left as they are, and so is an account made after a run: an admin gives it its wards.
// grantSkWards() is the dry run and changes nothing. Safe to re-run; run it again when another ward of สก. joins
// the table. A run gives every doctor row there is on that day every ward of สก., so it also gives back a ward
// of สก. an admin took from a doctor. Each account's audit row is written before its cell. The log carries counts
// and row numbers only.
function grantSkWards(apply) {
  apply = apply === true;
  var give = WARD_TABLE.wards.filter(function (w) { return !!w.group; }).map(function (w) { return w.key; });
  var out = { applied: apply, wards: give, doctors: 0, alreadyHeld: 0, staffRowsToChange: [], changed: 0 };
  var lock = apply ? LockService.getScriptLock() : null;
  if (lock) _waitLockOrBusy(lock, 30000);
  try {
    var sh = getSheetStaff();
    var rows = sh.getDataRange().getValues();
    var col = _staffWardsCol(rows[0]);
    if (col < 0) throw new Error(STAFF_WARDS_NO_COLUMN_MSG);
    for (var i = 1; i < rows.length; i++) {
      var email = String(rows[i][0] || "").trim().toLowerCase();
      if (!email || _staffRole(rows[i][1]) !== "doctor") continue;
      out.doctors++;
      var held = _wardsFromCell(rows[i][col]);
      var next = WARD_KEYS.filter(function (k) { return held.indexOf(k) >= 0 || give.indexOf(k) >= 0; });
      if (next.length === held.length) { out.alreadyHeld++; continue; }
      out.staffRowsToChange.push(i + 1);
      if (!apply) continue;
      _logAuditStrict("setStaffWards " + next.join(","), "staff:" + email, "editor:applySkWardsGrant");
      _assertRowStillHolds(sh, i + 1, 1, String(rows[i][0]));
      sh.getRange(i + 1, col + 1).setValue(next.join(","));
      _forgetStaffRow(email);
      out.changed++;
    }
  } finally {
    if (lock) { _bumpDataVersion(); lock.releaseLock(); }
  }
  Logger.log(JSON.stringify(out, null, 2));
  return out;
}
function applySkWardsGrant() {
  return grantSkWards(true);
}

// ── ensureLogHeaderColumns — run once from the editor or clasp ──
// Same gap as ensureStaffHeaderColumns above, one tab over: getSheetLog()
// writes the full A–AE header row, but ONLY when it has to create Daily_Log
// from scratch. The live tab predates the Intake/Output work, so it never
// gained labels for AC (ioInput) / AD (ioOutput) / AE (drainContent).
//
// It grows the GRID to 31 columns before labelling, because
// updateDailyNutrition() writes with getRange(row, 1, 1, 31) and that range
// is out of bounds on a sheet still 28 columns wide. (Creating is fine —
// appendRow widens the sheet itself.) That part is belt-and-braces now:
// updateDailyNutrition widens on demand itself (2b7d2a4), so this helper is
// effectively cosmetic — see the caveat about unlabelled columns in
// ensureStaffHeaderColumns's comment.
//
// Dry-run by default: call with no arguments to see what it WOULD do. Pass
// true to actually write. Only ever fills a BLANK header cell — if AC1/AD1/
// AE1 already contain anything it reports and changes nothing, so it is safe
// to re-run.
//
// It labels AC–AM now and widens the grid to 39 columns (AM, printJson, joined
// on 2026-10-30). To migrate the live tab, run applyLogHeaderColumns below.
function ensureLogHeaderColumns(apply) {
  var WANT = {
    29: "ioInput", 30: "ioOutput", 31: "drainContent",
    // AF–AG, added 2026-08-26 — see _provenanceFields
    32: "constantsVersion", 33: "appVersion",
    // AH–AL, added 2026-09-10 — see _revisionFields / the publish-lock design
    34: "published", 35: "publishedBy", 36: "revisionNumber",
    37: "revisionOf", 38: "supersededAt",
    // AM, added 2026-10-30 — the TPN room's sticker figures, see _printJsonField
    39: "printJson",
  };
  var sh   = getSheetLog();
  var out  = {
    applied: apply === true,
    sheetMaxColumns: sh.getMaxColumns(),
    sheetLastColumn: sh.getLastColumn(),
    changes: [], skipped: []
  };

  // 1. Widen the grid if needed — must happen before any getRange(.., 39).
  var need = 39 - sh.getMaxColumns();
  if (need > 0) {
    out.changes.push("grid: " + sh.getMaxColumns() + " -> 39 columns (+" + need + ")");
    if (apply === true) sh.insertColumnsAfter(sh.getMaxColumns(), need);
  } else {
    out.skipped.push("grid: already " + sh.getMaxColumns() + " columns — wide enough");
  }

  // 2. Label the headers. A dry run on a grid still too narrow checks the
  // columns that exist and lists those past the grid as labels the apply would
  // add (walkthrough, 2026-10-30: it used to list the grid alone, while the
  // apply on a 38-wide tab with blank AC–AL made twelve changes).
  var gridCols = sh.getMaxColumns();
  Object.keys(WANT).forEach(function (colStr) {
    var col = Number(colStr);
    if (col > gridCols) {
      out.changes.push("col " + col + ": '' -> '" + WANT[col] + "' (after the widening)");
      return;
    }
    var cell    = sh.getRange(1, col);
    var current = String(cell.getValue() || "").trim();
    if (current === WANT[col]) {
      out.skipped.push("col " + col + ": already '" + current + "'");
    } else if (current !== "") {
      // Someone put something else here — do not clobber it.
      out.skipped.push("col " + col + ": OCCUPIED by '" + current + "' — left alone");
    } else {
      out.changes.push("col " + col + ": '' -> '" + WANT[col] + "'");
      if (apply === true) cell.setValue(WANT[col]);
    }
  });

  // Capped at the grid: a dry run on a tab still 38 wide must not read AM.
  out.headerRowAfter = sh.getRange(1, 1, 1, Math.min(Math.max(39, sh.getLastColumn()), sh.getMaxColumns())).getValues()[0];
  Logger.log(JSON.stringify(out, null, 2));
  return out;
}

// Apply variant — see applyStaffHeaderColumns for why this exists.
function applyLogHeaderColumns() {
  return ensureLogHeaderColumns(true);
}

// ── ensurePatHeaderColumns — run once from the editor or clasp ──
// Same gap as ensureLogHeaderColumns above, one tab over: getSheetPat() only
// writes the full header row when it creates Patient_Registry from scratch,
// so a live tab predating multiplesCount (added 2026-08-14, R) never gained
// that label, and the same now holds for S–U (pnIndication, liverDysfunction,
// renalDysfunction, added 2026-11-05), and V (ruleSet, 2026-11-25). It still widens the grid to 22 columns
// before labelling, but that part is now belt-and-braces: registerPatient()
// widens on demand itself (2026-08-17), so a too-narrow grid no longer makes
// editing an existing patient throw and this helper is effectively cosmetic —
// see the caveat about unlabelled columns in ensureStaffHeaderColumns's comment.
//
// Dry-run by default: call with no arguments to see what it WOULD do. Pass
// true to actually write. Only ever fills a BLANK header cell — if R1
// already contains anything it reports and changes nothing, so it is safe
// to re-run.
function ensurePatHeaderColumns(apply) {
  var WANT = { 18: "multiplesCount", 19: "pnIndication", 20: "liverDysfunction", 21: "renalDysfunction",
    22: "ruleSet" };
  var sh   = getSheetPat();
  var out  = {
    applied: apply === true,
    sheetLastColumn: sh.getLastColumn(),
    changes: [], skipped: []
  };

  var need = 22 - sh.getMaxColumns();
  if (need > 0) {
    out.changes.push("grid: " + sh.getMaxColumns() + " -> 22 columns (+" + need + ")");
    if (apply === true) sh.insertColumnsAfter(sh.getMaxColumns(), need);
  } else {
    out.skipped.push("grid: already " + sh.getMaxColumns() + " columns — wide enough");
  }

  if (apply === true || need <= 0) {
    Object.keys(WANT).forEach(function (colStr) {
      var col     = Number(colStr);
      var cell    = sh.getRange(1, col);
      var current = String(cell.getValue() || "").trim();
      if (current === WANT[col]) {
        out.skipped.push("col " + col + ": already '" + current + "'");
      } else if (current !== "") {
        out.skipped.push("col " + col + ": OCCUPIED by '" + current + "' — left alone");
      } else {
        out.changes.push("col " + col + ": '' -> '" + WANT[col] + "'");
        if (apply === true) cell.setValue(WANT[col]);
      }
    });
  } else {
    out.skipped.push("headers: dry run on a too-narrow grid — re-run with apply to see them");
  }

  out.headerRowAfter = sh.getRange(1, 1, 1, Math.max(22, sh.getLastColumn())).getValues()[0];
  Logger.log(JSON.stringify(out, null, 2));
  return out;
}

// Apply variant — see applyStaffHeaderColumns for why this exists.
function applyPatHeaderColumns() {
  return ensurePatHeaderColumns(true);
}

// ── Parking the rows of every set but newborn (2026-12-23) ───────────────────
// For a rollback to a version that would read an older child as a newborn. Run it BEFORE that rollback:
// it moves each Patient_Registry row whose stored set (V) is neither blank nor "newborn", whole, to the tab
// Patient_Registry_Parked, and the unpark moves them back. A parked infant is on no screen, for an admin
// too, and their orders stay in Daily_Log untouched, because the sync sends only the orders of infants it
// lists. Erasing a parked infant's identifiers needs the row back in the registry first.
//
// Editor-run only; no web action reaches it. The bare functions are dry runs that write nothing; the
// apply… variants do the move. Results hold counts only, and each move leaves an Audit_Log row.
//
// A row is appended to the other tab and read back before it is deleted here, so a run that stops half-way
// leaves a copy in both tabs, never in neither; the next run finds the identical copy and only deletes. Two
// rows with one id that are NOT identical are left alone and counted (idTaken): a new registration can draw
// a parked id. An unpark also leaves a row whose bed another infant now holds (bedTaken).
var PARKED_TAB = "Patient_Registry_Parked";
function parkOlderChildRows(apply) { return _moveRuleSetRows(true, apply === true); }
function applyParkOlderChildRows() { return parkOlderChildRows(true); }
function unparkOlderChildRows(apply) { return _moveRuleSetRows(false, apply === true); }
function applyUnparkOlderChildRows() { return unparkOlderChildRows(true); }
// A row's content without its trailing blanks, so tabs of different widths compare.
function _rowKey(row) {
  var out = row.slice();
  while (out.length && (out[out.length - 1] === "" || out[out.length - 1] == null)) out.pop();
  return JSON.stringify(out);
}
function _rowsById(rows, id) {
  return rows.filter(function (r, i) { return i > 0 && String(r[0]) === id; });
}
function _moveRuleSetRows(parking, apply) {
  var lock = LockService.getScriptLock();
  _waitLockOrBusy(lock, 30000);
  try {
    var ss = _book();
    var reg = getSheetPat(ss);
    _assertSchema(reg, "Patient_Registry");
    var parked = ss.getSheetByName(PARKED_TAB);
    var out = { applied: apply, idTaken: 0 };
    out[parking ? "toPark" : "toUnpark"] = 0;
    if (!parking) out.bedTaken = 0;
    var regRows = reg.getDataRange().getValues();
    if (parking && apply && !parked) {
      parked = ss.insertSheet(PARKED_TAB);
      parked.appendRow(regRows[0].map(_sheetSafeRoundTrip));
    }
    var parkedRows = parked ? parked.getDataRange().getValues() : [];
    var from = parking ? reg : parked, fromRows = parking ? regRows : parkedRows;
    var to = parking ? parked : reg, toRows = parking ? parkedRows : regRows;
    var gone = [];   // sheet row numbers to delete, ascending
    for (var i = 1; i < fromRows.length; i++) {
      var row = fromRows[i], id = String(row[0] || ""), set = _storedRuleSet(row);
      if (!id || (parking && (!set || set === "newborn"))) continue;
      var there = _rowsById(toRows, id);
      var copied = there.length === 1 && _rowKey(there[0]) === _rowKey(row);
      if ((there.length && !copied) || _rowsById(fromRows, id).length > 1) { out.idTaken++; continue; }
      if (!parking && !copied && _bedConflict(toRows, { sessionId: id, status: row[9], currentBed: row[10] })) {
        out.bedTaken++; continue;
      }
      out[parking ? "toPark" : "toUnpark"]++;
      if (!copied) toRows.push(row);   // the next row's id and bed are checked against this one too
      if (!apply) continue;
      _logAuditStrict(parking ? "parkPatientRow" : "unparkPatientRow", id, "editor");
      if (!copied) to.appendRow(row.map(_sheetSafeRoundTrip));
      gone.push(i + 1);
    }
    if (apply) {
      SpreadsheetApp.flush();
      var landed = to ? to.getDataRange().getValues() : [];
      gone.forEach(function (n) {
        var back = _rowsById(landed, String(fromRows[n - 1][0]));
        if (back.length !== 1 || _rowKey(back[0]) !== _rowKey(fromRows[n - 1])) {
          throw new Error("A copied row does not match its original; nothing was deleted. Run the same function again, or compare the two tabs by hand.");
        }
      });
      for (var k = gone.length - 1; k >= 0; k--) {
        _assertRowStillHolds(from, gone[k], 1, fromRows[gone[k] - 1][0]);
        from.deleteRow(gone[k]);
      }
      out[parking ? "parked" : "unparked"] = gone.length;
    }
    Logger.log(JSON.stringify(out));
    return out;
  } finally {
    if (apply) _bumpDataVersion();
    lock.releaseLock();
  }
}

// ── sheetHealthReport — run from the Apps Script editor (2026-09-17) ─────────
// COUNTS, plus the sheet row and column of each measurement cell to fix: no
// email, name, initials, sessionId, bed or date of any patient or staff member,
// and no stored value, is ever in the result (pinned by
// test/verify-review-0917-backend-writes.cjs and verify-health-report-1030.cjs,
// which fail on any of them).
//
// Run it BEFORE switching the deployment to a version with the column-drift
// guard, and read `schema` first: any tab with ok:false would refuse EVERY
// save the moment that version goes live. It answers:
//   • schema — the header check per data tab: which columns carry a label
//     different from the code's, and how many are blank (blank is accepted).
//     It also drops the cached check result, so a header fixed by hand is
//     honoured by the next save rather than up to 10 minutes later;
//   • tabs / workbookGridCells / percentOfCellLimit — grid size (rows ×
//     columns, empty cells included) against Sheets' 10,000,000-cell ceiling,
//     which is what Audit_Log's 26-column grid was eating (review UP-B1);
//   • registry — records that change what the ward sees at this deploy:
//     archived patients with no usable statusDate (they leave the ward sync),
//     duplicate sessionIds, Active patients with no Daily_Log row in 30 days
//     ("forgotten Active"), records whose stored measurement arrays or sex a
//     client edit could no longer send back unchanged (SEC-B3 / sex rule);
//   • registry.measurementCellsToFix — where those arrays are (2026-10-30):
//     each cell of M–P that fails, by row and column, with the rule it breaks
//     and whether the record is on ward devices, so it can be fixed by hand.
//     It also lists M–P cells that are not JSON at all (curly quotes from a hand
//     edit): _parseJson reads such a cell as empty (M: the birth weight in D
//     only) without a word, the record passes the check, and the next ward edit
//     can save that reading over the history. They are counted in
//     measurementCellsNotJson, not as failing.
// Nothing is written except the schema-cache removal and the execution log.
function sheetHealthReport() {
  var ss = _book();
  var today = _wardDateKey();
  var out = {
    generatedAt: new Date().toISOString(),
    tabs: [], workbookGridCells: 0, cellLimit: 10000000, percentOfCellLimit: "",
    schema: [], registry: {}, dailyLog: {}
  };
  ss.getSheets().forEach(function (sh) {
    var cells = sh.getMaxRows() * sh.getMaxColumns();
    out.workbookGridCells += cells;
    out.tabs.push({ name: sh.getName(), lastRow: sh.getLastRow(), maxRows: sh.getMaxRows(),
      maxColumns: sh.getMaxColumns(), gridCells: cells });
  });
  out.percentOfCellLimit = (Math.round(out.workbookGridCells / out.cellLimit * 1000) / 10) + "%";

  var patSheet = getSheetPat(ss);
  var logSheet = getSheetLog(ss);
  [["Patient_Registry", patSheet], ["Daily_Log", logSheet]].forEach(function (pair) {
    var tab = pair[0], sh = pair[1], expected = _expectedHeaders(tab);
    var width = Math.min(expected.length, sh.getMaxColumns());
    var labels = width > 0 ? (sh.getRange(1, 1, 1, width).getValues()[0] || []) : [];
    var mismatched = [], blank = 0;
    for (var c = 0; c < expected.length; c++) {
      var got = c < width ? String(labels[c] == null ? "" : labels[c]).trim() : "";
      if (!got) { blank++; continue; }
      if (got.toLowerCase() !== expected[c].toLowerCase()) mismatched.push(_colLetter(c + 1) + " (expected " + expected[c] + ")");
    }
    out.schema.push({ tab: tab, ok: mismatched.length === 0, mismatchedColumns: mismatched,
      blankHeaderColumns: blank, gridColumns: sh.getMaxColumns(), expectedColumns: expected.length });
    _forgetSchemaCheck(tab);
  });

  var pat = patSheet.getLastRow() > 0 ? patSheet.getDataRange().getValues() : [[]];
  var r = { rows: Math.max(0, pat.length - 1), active: 0, archivedNoStatusDate: 0,
    archivedUnparseableStatusDate: 0, archivedWithin30d: 0, archivedOlder: 0, duplicateSessionIds: 0,
    activeWithNoEntryIn30d: 0, measurementArraysFailingValidation: 0, measurementCellsNotJson: 0,
    sexNotBoysOrGirls: 0, statusNotCanonical: 0, measurementCellsToFix: [] };
  var seen = {}, activeIds = {};
  for (var i = 1; i < pat.length; i++) {
    var sid = String(pat[i][0] || "");
    if (!sid) continue;
    if (seen[sid]) r.duplicateSessionIds++;
    seen[sid] = true;
    // A status cell that is not blank and not exactly one of the four: "active",
    // "Active ", "Expird". Since 2026-10-28 the first two are read as Active
    // (synced, holding a bed) and the last refuses every save until a status
    // is picked; worth finding before the deploy, and after.
    var rawStatus = String(pat[i][9] == null ? "" : pat[i][9]);
    if (rawStatus !== "" && !_isValidStatus(rawStatus)) r.statusNotCanonical++;
    if (_onUnitStatus(pat[i][9])) { r.active++; activeIds[sid] = true; }
    else if (!pat[i][16]) r.archivedNoStatusDate++;
    else if (!_wardDateKey(pat[i][16] instanceof Date ? pat[i][16] : String(pat[i][16]).slice(0, 10))) r.archivedUnparseableStatusDate++;
    else if (_patientInSyncWindow(pat[i][9], pat[i][16], today)) r.archivedWithin30d++;
    else r.archivedOlder++;
    var sp = _storedPatient(pat[i]), failed = false;
    var record = _onUnitStatus(pat[i][9]) ? "on the unit"
      : _patientInSyncWindow(pat[i][9], pat[i][16], today) ? "archived, still on ward devices" : "archived, not on ward devices";
    ["weights", "lengths", "hcs", "bedHistory"].forEach(function (f, idx) {
      var cell = pat[i][12 + idx];
      if (cell !== "" && cell != null) {
        try { JSON.parse(String(cell)); } catch (_) {
          r.measurementCellsNotJson++;
          r.measurementCellsToFix.push({ row: i + 1, column: _colLetter(13 + idx), field: f,
            problem: f === "weights" ? "not valid JSON, the app reads it as the birth weight (D) only"
              : "not valid JSON, the app reads it as empty", record: record });
        }
      }
      try {
        _validateMeasureArray(_parseJson(cell, f === "weights" ? sp.weights : []), f, false, _storedRuleSet(pat[i]) === PAED_SET);
      } catch (e) {
        failed = true;
        var bwFallback = f === "weights" && !cell;
        r.measurementCellsToFix.push({ row: i + 1, column: bwFallback ? "D" : _colLetter(13 + idx),
          field: bwFallback ? "bw (M is blank)" : f, problem: _measureProblem(e.message), record: record });
      }
    });
    if (failed) r.measurementArraysFailingValidation++;
    if (VALID_SEX[String(pat[i][5] || "").trim()] !== true) r.sexNotBoysOrGirls++;
  }
  var lastRow = logSheet.getLastRow();
  // 15 columns so column O (status, index 14) is available: a draft is not a
  // logged order, so it must not satisfy activeWithNoEntryIn30d — an infant with
  // only drafts for 30 days should still be flagged (BE-1, 2026-09-24).
  var ab = lastRow > 1 ? logSheet.getRange(2, 1, lastRow - 1, 15).getValues() : [];
  var lastEntry = {}, blankRows = 0, draftRows = 0;
  for (var j = 0; j < ab.length; j++) {
    var s = String(ab[j][1] || "");
    if (!s) { blankRows++; continue; }
    if (String(ab[j][14] || "").trim() === "draft") { draftRows++; continue; }
    var d = _wardDateKey(ab[j][0] instanceof Date ? ab[j][0] : String(ab[j][0]).slice(0, 10));
    if (d && (!lastEntry[s] || d > lastEntry[s])) lastEntry[s] = d;
  }
  Object.keys(activeIds).forEach(function (id) {
    var last = lastEntry[id];
    if (!last || (Date.parse(today + "T00:00:00Z") - Date.parse(last + "T00:00:00Z")) / 86400000 > 30) r.activeWithNoEntryIn30d++;
  });
  out.registry = r;
  out.dailyLog = { rows: ab.length, blankRows: blankRows, draftRows: draftRows };
  Logger.log(JSON.stringify(out, null, 2));
  return out;
}

// ── sessionId collision guard ─────────────────────────────────
// sessionId is generated CLIENT-side as initials+BW+twinSuffix (registry.jsx),
// so two UNRELATED infants who share both initials and an integer birth weight
// generate the SAME id. Without this guard registerPatient's upsert silently
// overwrites the first infant's registry row, and every Daily_Log row for both
// babies then keys to one id — two nutrition histories merged into one, with
// nothing in the sheet to show it happened. Twins are separated by twinSuffix;
// unrelated same-initial infants never were.
//
// Two independent signals, because the frontend and backend deploy separately
// and neither can be assumed to be the newer one:
//
//  1. `isNew` — the client states this is a fresh registration rather than an
//     edit (app.jsx handleAddPatient sends it, handleEditPatient does not). A
//     fresh registration landing on an existing row IS the collision. An older
//     client omits the flag entirely, which is exactly why signal 2 exists.
//  2. dob mismatch — a stored dob disagreeing with the incoming one means a
//     different infant whatever the client claims, so this holds for any client
//     version. Skipped when either side is blank, which includes a PDPA-erased
//     row (pseudonymizePatient clears dob).
//
// Returns { code, message } — a Thai message for the bedside — or null when the
// write is a genuine edit of the same infant:
//   IdTaken          a registration (isNew) on an id that exists. Since
//                    2026-09-27 the client draws the id at random ("NF-" and six
//                    digits, data.js newSessionId) and draws again on this reply,
//                    so it is a coincidence of the draw, never a person.
//   EditConflict     an edit carrying `base` whose stored dob is no longer the
//                    one that device saw, and which moves it again: two devices
//                    corrected the same record. registerPatient refuses it.
//   DifferentInfant  signal 2 for a write with no base at all (a client older
//                    than the 2026-09-17 merge).
//
// An edit carrying `base` whose stored dob is still the one that device saw is
// NOT a conflict when it moves dob: that is the Admit date or DOL แรกรับ being
// corrected. Until 2026-09-27 it read as "a different infant", so from release
// #106 (2026-09-23, when the Edit modal began moving dob with those fields) no
// admission date could be corrected at all — the refusal told the ward to fix
// the initials.
//
// The real fix the old comment here asked for — an opaque sessionId carrying no
// patient attributes (PDPA_SECURITY_AUDIT_2026-08-27.md §2.3, outside this
// repo) — is what new registrations get since 2026-09-27; ids issued before
// keep their initials+BW form. Keep this guard anyway: it costs one comparison
// and catches a duplicate id whatever the cause.
function _sessionIdConflict(existingRow, p, isNew, base) {
  if (isNew === true) {
    return { code: "IdTaken", message: "ID นี้ (" + p.sessionId + ") มีในระบบแล้ว — " +
             "รีเฟรชหน้าแล้วลงทะเบียนใหม่ ระบบจะออก ID ใหม่ให้" };
  }
  var existingDob = _fmtDate(existingRow[6]);
  var incomingDob = _fmtDate(p.dob);
  if (!existingDob || !incomingDob || existingDob === incomingDob) return null;
  if (base) {
    if (_fmtDate(base.dob) === existingDob) return null;
    return { code: "EditConflict", message: "มีคนแก้วันรับหรือ DOL แรกรับของรายนี้จากอีกเครื่องไปแล้ว — " +
             "ปิดหน้าต่างนี้ แล้วเปิดแก้ใหม่" };
  }
  return { code: "DifferentInfant", message: "ID ซ้ำ (" + p.sessionId + ") — วันเกิดไม่ตรงกับรายที่มีอยู่ " +
           "รีเฟรชหน้าแล้วลองใหม่" };
}

// A registration that may be an infant already on file (Pp, 2026-09-27): the
// same birth weight and date of birth under another id. A random id no longer
// lands two registrations of one baby on the same id, so this asks outright —
// a second device registering the same admission, or a readmission after a
// transfer out. Every row, not only the synced ones; never an erased row (its
// dob is gone). Returns { message, matchedId }, or null. This is the only copy
// of the rule and of its words (2026-09-27, single source of truth): the client
// asks nothing itself, and shows this sentence as it is.
//
// Every row is still searched, but since 2026-11-02 a row is NAMED only to a
// caller whose sync carries it. This reverses the 2026-09-27 design, which named
// any row (attack pass 2026-10-30, A5): non-admin syncs stop 30 days after
// discharge and the archive is admin-only, yet one registerPatient with an archived
// infant's BW and date of birth returned that infant's name, status, last bed and
// ID to a nurse or doctor, with no audit row. An old-style ID carries the BW. Outside
// the window the caller now hears that such an infant is on file, and to ask an
// admin, whose sync can carry every row. A named match wins over a hidden one
// wherever it sits in the tab: that is the record this device can open.
// Since ward-scoped access (2026-11-24) the same holds across wards: a match in a
// ward the caller does not hold (`scope`, optional) is said to be in another
// ward, with no name, bed or ID.
function _possibleDuplicate(data, p, seesArchive, scope) {
  if (scope === undefined) scope = null;
  var dob = _fmtDate(p.dob), bw = Number(p.bw);
  if (!dob || !(bw > 0)) return null;
  var who = _claimsPaed(p) ? "มีเด็กน้ำหนัก " + bw / 1000 + " kg เกิดวันที่ " : "มีเด็ก BW " + bw + " g เกิดวันที่ ";
  var todayKey = _wardDateKey();
  var hiddenId = "", otherWardId = "";
  for (var i = 1; i < data.length; i++) {
    var r = data[i];
    if (!r[0] || String(r[0]) === String(p.sessionId) || _isPdpaErased(r)) continue;
    if (Number(r[3]) !== bw || _fmtDate(r[6]) !== dob) continue;
    if (!_inScope(scope, _patientWardOfRow(r))) {
      otherWardId = otherWardId || String(r[0]);
      continue;
    }
    if (!seesArchive && !_patientInSyncWindow(r[9], r[16], todayKey)) {
      hiddenId = hiddenId || String(r[0]);
      continue;
    }
    var bed = _normBed(r[10]);
    return { matchedId: String(r[0]), message: who + dob + " อยู่ในระบบแล้ว: " +
      String(r[1] || r[2] || "—") + " (" + _readStatus(r[9]) + " " +
      (bed ? "เตียง " + _bedLabelOf(bed) : "ยังไม่ระบุเตียง") + " ID " + String(r[0]) + ") " +
      "ถ้าเป็นคนเดียวกัน ให้เปิด record เดิมแทนการลงทะเบียนใหม่" };
  }
  if (otherWardId) {
    return { matchedId: otherWardId, message: who + dob + " อยู่ในระบบแล้ว " +
      "ในหออื่น ถ้าอาจเป็นคนเดียวกัน ให้ถามหอนั้นหรือ admin ก่อนลงทะเบียน" };
  }
  if (!hiddenId) return null;
  return { matchedId: hiddenId, message: who + dob + " อยู่ในระบบแล้ว " +
    "แต่เป็น record เก่าที่พ้นช่วงที่หอเปิดดูได้ ถ้าอาจเป็นคนเดียวกัน ให้ถาม admin ก่อนลงทะเบียน" };
}

// ── One infant per bed ────────────────────────────────────────
// The client disables an occupied bed in every picker and refuses one on
// save, but each of those checks runs against a `patients` snapshot that can
// be minutes old — two tablets admitting at the same moment both believe the
// bed is free. This is the only check that sees every device's writes, so it
// is the one that actually holds the rule.
//
// Mirrors normalizeBed() in data.js. Kept as its own small function rather
// than shared, because Apps Script cannot import the client bundle: if the
// canonical bed spelling ever changes, BOTH have to move. Which prefixes
// exist, and which are two-part, is the ward table's (WARD_TABLE above).
function _normBed(bed) {
  var s = String(bed == null ? "" : bed).trim().replace(/\s+/g, " ");
  if (!s) return "";
  var m = s.match(WARD_BED_LABEL_RE);
  if (!m) return s;
  var run = _wardBedRun(m[1]);
  if (run.rooms) return m[3] ? run.prefix + " " + m[2] + "-" + m[3] : run.prefix + " " + m[2];
  return run.prefix + " " + m[2];
}

// A bed on a ward with a `group` (สก.) is a number from 1 to its run's count (สก., 2026-12-29: "กรอกเลข 1-40"). Asked
// of a new or a changed bed only: a bed already stored is never refused, so an old record still saves. NICU and SCN
// are as before. The form refuses the same number first (registry.jsx SkBedFields). A bed that names the ward and
// no such number ("SK15B", "SK15B 41A") is refused too, and so is "SK15B 040": _bedConflict compares the text,
// and two spellings of bed 40 would let two children hold it. Text that only starts with such a ward's run
// ("SK15B41A", "PICU_7") names the ward too, though _wardOfBed reads no ward in it. Returns the bed as it is
// to be stored ("sk15b-7" as "SK15B 7"), or null when the bed is not one of สก. An unchanged bed is never
// refused; on สก. it too is stored in the one spelling, as _mergePatient stores it.
function _namesGroupWard(normBed) {
  var low = String(normBed || "").toLowerCase();
  return !!low && (_wardHasGroup(_wardOfBed(normBed)) || WARD_BED_RUNS.some(function (r) {
    return _wardHasGroup(r.ward) && low.indexOf(r.prefix.toLowerCase()) === 0;
  }));
}
function _checkBedNumber(bed, storedBed) {
  var b = _normBed(bed);
  if (!b || !_namesGroupWard(b)) return null;
  if (b === _normBed(storedBed)) return b;
  var m = b.match(WARD_BED_LABEL_RE);
  var run = m ? _wardBedRun(m[1]) : null;
  var count = run && !run.rooms && run.count ? run.count : 0;
  if (!count || !/^[1-9]\d*$/.test(m[2]) || Number(m[2]) > count) {
    throw _codedError("ยังไม่ได้บันทึก " + (count ? "วอร์ดนี้มีเตียง 1–" + count : "เลขเตียงนี้อ่านไม่ได้") + " เช็กเลขเตียงอีกครั้ง", "BedNumber", false);
  }
  return b;
}

// Only a patient still on the unit holds a bed — a discharged/transferred/
// expired row keeps the bed it was in, but the bed itself is free. Same rule
// as isOnUnit() in data.js, read through _onUnitStatus. It applies to the
// record being saved too: correcting a discharged record whose old bed has
// since been reused takes that bed from nobody. Mirrors bedBlocker() in data.js.
// `scope` (optional, ward-scoped access): a holder in a ward the caller does not
// hold is not named; the bed is said to be taken, and nothing else.
function _bedConflict(data, p, scope) {
  if (scope === undefined) scope = null;
  if (!_onUnitStatus(p.status)) return null;
  var bed = _normBed(p.currentBed);
  if (!bed) return null;                       // unassigned is not an occupancy
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(p.sessionId)) continue;   // the patient's own row
    if (!_onUnitStatus(data[i][9])) continue;  // "Active " and "active" hold their bed
    if (_normBed(data[i][10]) !== bed) continue;
    if (!_inScope(scope, _patientWardOfRow(data[i]))) {
      return "เตียง " + _bedLabelOf(bed) + " มีผู้ป่วยอยู่แล้ว — ต้องให้หอนั้นย้ายผู้ป่วยออกก่อน " +
             "จึงจะบันทึกเตียงนี้ได้ (หนึ่งเตียงต่อหนึ่งราย)";
    }
    var who = String(data[i][1] || data[i][0]);
    return "เตียง " + _bedLabelOf(bed) + " มี " + who + " อยู่แล้ว — ต้องย้ายผู้ป่วยรายนั้นออกก่อน " +
           "จึงจะบันทึกเตียงนี้ได้ (หนึ่งเตียงต่อหนึ่งราย)";
  }
  return null;
}

// ── Three-way merge of a patient record (2026-09-17 review, UP-S1 server half) ──
// The problem: every edit path on the client (EditPatientModal, the bed
// transfer, MeasurementLogger) sends the WHOLE record as that device last
// synced it, and the upsert wrote it over the row. A device that synced at
// 08:00 and moved a bed at 08:03 silently erased the DOL-17 weight another
// device saved at 08:02 — and a stale edit flipped a discharge back to Active.
//
// A client that knows the merge sends `base` (registerPatient) or
// `baseWeights` (updateWeights): the record exactly as it last received it.
// Under the script lock, per field:
//   • scalars — if incoming equals base (after the same normalisation the
//     write uses: strings trimmed, numbers as numbers, dates as YYYY-MM-DD,
//     beds canonical), the client did not touch it, so the STORED value wins;
//     otherwise the client's value wins. status/statusDate follow the same
//     rule, so a stale device whose status still equals base cannot undo a
//     discharge made elsewhere.
//   • weights / lengths / hcs — merged per dol:
//       in incoming, not in base          → added here: take incoming
//       in both, different                → edited here: take incoming
//       in both, same                     → untouched: stored wins (incl. gone)
//       in base, not incoming             → deleted here: remove only if the
//                                           stored entry still equals base
//       in stored, not base, not incoming → added elsewhere: keep
//   • bedHistory — stored entries are kept, entries the client added (in
//     incoming, not in base) are appended, and an entry the client deleted
//     (in base, not in incoming) is removed from stored, once (Pp,
//     2026-11-11: delete a bed entered by mistake). Another device's added
//     entries are never touched by it.
// No base (older clients, new registrations) → the old whole-record write.
var PATIENT_SCALAR_FIELDS = ["name", "initials", "bw", "ga", "sex", "dob", "admissionDate",
  "twinSuffix", "status", "currentBed", "diagnosis", "statusDate", "multiplesCount",
  "pnIndication", "liverDysfunction", "renalDysfunction"];
function _patientFieldNorm(field, v) {
  switch (field) {
    case "bw": case "ga": case "multiplesCount": return _numSafe(v, 0);
    case "dob": case "admissionDate": case "statusDate": return String(_fmtDate(v)).trim();
    case "currentBed": return _normBed(v);
    case "sex": return String(v == null ? "" : v).trim() || "boys";
    case "status": return _readStatus(v);
    case "liverDysfunction": case "renalDysfunction": return v === true;
    default: return String(v == null ? "" : v).trim();
  }
}
// A stored row in the shape getActivePatients sends — which is the shape a
// client's `base` was built from, so the two compare like for like.
function _storedPatient(r) {
  return {
    sessionId: String(r[0] || ""), name: String(r[1] || ""), initials: String(r[2] || ""),
    bw: Number(r[3] || 0), ga: Number(r[4] || 0), sex: String(r[5] || "boys"),
    dob: _fmtDate(r[6]), admissionDate: _fmtDate(r[7]), twinSuffix: String(r[8] || ""),
    status: String(r[9] || "Active"), currentBed: String(r[10] || ""), diagnosis: String(r[11] || ""),
    weights: _asArray(_parseJson(r[12], [{ dol: 1, w: Number(r[3] || 0) }])),
    lengths: _asArray(_parseJson(r[13], [])),
    hcs: _asArray(_parseJson(r[14], [])),
    bedHistory: _asArray(_parseJson(r[15], [])),
    statusDate: _fmtDate(r[16]), multiplesCount: Number(r[17] || 0),
    pnIndication: String(r[18] || ""), liverDysfunction: r[19] === true, renalDysfunction: r[20] === true,
  };
}
function _asArray(v) { return Array.isArray(v) ? v : []; }
// Key-order-independent JSON, so "same entry" means same content.
function _canonJson(v) {
  if (v === undefined) return "null";
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return "[" + v.map(_canonJson).join(",") + "]";
  var keys = Object.keys(v).filter(function (k) { return v[k] !== undefined; }).sort();
  return "{" + keys.map(function (k) { return JSON.stringify(k) + ":" + _canonJson(v[k]); }).join(",") + "}";
}
function _groupByDol(arr) {
  var groups = {}, order = [];
  for (var i = 0; i < arr.length; i++) {
    var key = String(arr[i] && arr[i].dol);
    if (!Object.prototype.hasOwnProperty.call(groups, key)) { groups[key] = []; order.push(key); }
    groups[key].push(arr[i]);
  }
  return { groups: groups, order: order };
}
function _mergeByDol(stored, base, incoming) {
  var S = _groupByDol(_asArray(stored)), B = _groupByDol(_asArray(base)), I = _groupByDol(_asArray(incoming));
  var has = function (G, k) { return Object.prototype.hasOwnProperty.call(G.groups, k); };
  var keys = [], seenKey = {};
  [S.order, B.order, I.order].forEach(function (order) {
    order.forEach(function (k) { if (!seenKey[k]) { seenKey[k] = true; keys.push(k); } });
  });
  var kept = [];
  keys.forEach(function (k) {
    var inS = has(S, k), inB = has(B, k), inI = has(I, k);
    var group = null;
    if (inI && !inB) group = I.groups[k];                                                  // added here
    else if (inI && inB && _canonJson(I.groups[k]) !== _canonJson(B.groups[k])) group = I.groups[k]; // edited here
    else if (inI && inB) group = inS ? S.groups[k] : null;                                 // untouched here
    else if (inB) group = (inS && _canonJson(S.groups[k]) !== _canonJson(B.groups[k])) ? S.groups[k] : null; // deleted here
    else if (inS) group = S.groups[k];                                                     // added elsewhere
    if (group) kept.push({ dol: Number(k), key: k, items: group });
  });
  kept.sort(function (a, b) {
    var an = isFinite(a.dol), bn = isFinite(b.dol);
    if (an && bn) return a.dol - b.dol;
    return an ? -1 : bn ? 1 : 0;
  });
  var out = [];
  kept.forEach(function (g) { g.items.forEach(function (x) { out.push(x); }); });
  return out;
}
function _mergeAppendOnly(stored, base, incoming) {
  var out = _asArray(stored).slice();
  // Deleted here: in base, not in incoming (counted, so one copy of two goes).
  // Only while stored still holds every copy base had, so a replayed delete
  // (same base, same incoming) never takes a second identical line (Vera).
  var inCount = {}, baseCnt = {}, storedCnt = {};
  _asArray(incoming).forEach(function (e) { var c = _canonJson(e); inCount[c] = (inCount[c] || 0) + 1; });
  _asArray(base).forEach(function (e) { var c = _canonJson(e); baseCnt[c] = (baseCnt[c] || 0) + 1; });
  out.forEach(function (e) { var c = _canonJson(e); storedCnt[c] = (storedCnt[c] || 0) + 1; });
  _asArray(base).forEach(function (e) {
    var c = _canonJson(e);
    if (inCount[c] > 0) { inCount[c]--; return; }
    if ((storedCnt[c] || 0) < baseCnt[c]) return;   // already deleted: a retry
    storedCnt[c]--; baseCnt[c]--;
    for (var i = out.length - 1; i >= 0; i--) {
      if (_canonJson(out[i]) === c) { out.splice(i, 1); break; }
    }
  });
  var present = {};
  out.forEach(function (e) { present[_canonJson(e)] = true; });
  var baseCount = {};
  _asArray(base).forEach(function (e) { var c = _canonJson(e); baseCount[c] = (baseCount[c] || 0) + 1; });
  _asArray(incoming).forEach(function (e) {
    var c = _canonJson(e);
    if (baseCount[c] > 0) { baseCount[c]--; return; }   // was already there when this device synced
    if (present[c]) return;
    present[c] = true;
    out.push(e);
  });
  return out;
}
// True for a Patient_Registry row that pseudonymizePatient erased: its name
// cell carries the marker, and its blank initials and dob ARE the erasure, not
// a legacy gap. Every write path that could fill B, C or G asks this first.
function _isPdpaErased(row) {
  return String(row[1] || "").indexOf("[PDPA-erased") === 0;
}
// The record to write for an existing row. `base` may be null (no merge).
function _mergePatient(storedRow, incoming, base) {
  var s = _storedPatient(storedRow);
  var m = {};
  for (var key in incoming) {
    if (Object.prototype.hasOwnProperty.call(incoming, key)) m[key] = incoming[key];
  }
  if (base) {
    PATIENT_SCALAR_FIELDS.forEach(function (f) {
      if (_patientFieldNorm(f, incoming[f]) === _patientFieldNorm(f, base[f])) {
        m[f] = f === "currentBed" ? _normBed(s.currentBed) : s[f];
      }
    });
    ["weights", "lengths", "hcs"].forEach(function (f) {
      m[f] = Array.isArray(incoming[f]) ? _mergeByDol(s[f], base[f], incoming[f]) : s[f];
    });
    m.bedHistory = Array.isArray(incoming.bedHistory)
      ? _mergeAppendOnly(s.bedHistory, base.bedHistory, incoming.bedHistory) : s.bedHistory;
  }
  // PDPA erasure is one-way (2026-09-17 review, SEC-B6). pseudonymizePatient
  // clears name/initials/dob, but ANY later whole-record write from a device
  // that synced before the erasure — an ordinary bed move — wrote them all
  // straight back, silently undoing a data-subject request. With or without
  // base, a client write can no longer restore them; a deliberate un-erase is
  // out of scope for the API.
  if (_isPdpaErased(storedRow)) {
    m.name = String(storedRow[1]);
    m.initials = String(storedRow[2] || "");
    m.dob = _fmtDate(storedRow[6]);
  }
  return m;
}

// ── registerPatient (upsert) ──────────────────────────────────
// `isNew` is optional and defaults to a plain upsert, so an older client that
// does not send it keeps working exactly as before — see _sessionIdConflict.
// `base` is optional too — see the three-way merge above. `confirmDuplicate`
// is the client's "yes, a different infant" to _possibleDuplicate's question, and
// `seesArchive` says the caller's sync can carry every row (an admin).
//
// A row that does not exist yet needs an id in the form the app makes (R2, the
// cold-reader triage of 2026-10-31). Any text used to pass, so a direct POST could
// file an infant under a name or an HN, and that id then reaches every ward device,
// Audit_Log and the TPN room. Only a NEW row is held to it: ids issued before
// 2026-09-27 keep their initials+BW form on every read and edit (a residual Pp
// accepted, 2026-10-30). Mirrors newSessionId in data.js, which this file cannot
// import; test/verify-hardening-1102.cjs §7 runs that function against this rule.
var NEW_SESSION_ID_RE = /^NF-\d{6}$/;
var NEW_SESSION_ID_MSG = "ID ของผู้ป่วยรายใหม่ต้องเป็น NF- ตามด้วยเลข 6 หลัก — รีเฟรชหน้าแล้วลงทะเบียนใหม่ ระบบจะออก ID ใหม่ให้";
// Only a doctor or an admin deletes a "Previous beds" line (Pp, 2026-11-12).
// For anyone else every stored line is put back, with or without `base`, so a
// nurse's edit or an old client's whole-record write cannot drop one. Counted,
// so one of two identical lines is not lost either.
function _keepStoredHops(storedHops, outHops) {
  var out = _asArray(outHops).slice();
  var have = {};
  out.forEach(function (e) { var c = _canonJson(e); have[c] = (have[c] || 0) + 1; });
  _asArray(storedHops).forEach(function (e) {
    var c = _canonJson(e);
    if (have[c] > 0) { have[c]--; return; }
    out.push(e);
  });
  return out;
}
// `scope` (ward-scoped access, 2026-11-24): _wardScope's answer for the caller;
// undefined or null is every ward (an admin, and the editor-run callers). An
// edit or a transfer needs the ward the patient is in now, whatever bed it moves
// them to; a new record needs a bed in one of the caller's wards, or it would be
// a record only an admin sees. Each refusal is returned before anything is
// written, as { error, code: "WardScope" }, and names no one.
function registerPatient(p, isNew, base, confirmOverwrite, confirmDuplicate, seesArchive, canDeleteHop, scope) {
  if (scope === undefined) scope = null;
  if (!p || typeof p !== "object" || !_requiredString(p.sessionId) || !p.sessionId.trim()) {
    throw new Error("sessionId is required");
  }
  // A tab opened before the older child's form sends such a record without its set, and the newborn checks then
  // refuse its GA of 0 in words that explain nothing. That refusal waits for the stored row, a few lines down, so
  // the tab is told to reload; any other payload is refused here as before.
  var invalid = null;
  try { _validatePatient(p); } catch (e) { if (_claimsPaed(p)) throw e; invalid = e; }
  if (base != null && (typeof base !== "object" || Array.isArray(base))) base = null;
  // Serialised: the read (getDataRange) and the write (setValues/appendRow) are
  // a read-modify-write over the whole tab, so two nurses registering at once
  // could both scan a pre-append snapshot and each append the same sessionId,
  // leaving a duplicate row that the upsert's first-match loop then edits
  // inconsistently.
  var lock = LockService.getScriptLock();
  _waitLockOrBusy(lock, 10000);
  try {
    var sheet = getSheetPat();
    _assertSchema(sheet, "Patient_Registry");
    var data  = sheet.getDataRange().getValues();
    var rowIndex = -1;
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]) === String(p.sessionId)) { rowIndex = i; break; }
    }
    var stored = rowIndex >= 0 ? data[rowIndex] : null;
    // An edit, or an overwrite, of a record outside the ward's list. A new registration whose drawn
    // id is taken still gets IdTaken below, so the client draws another.
    if (_outsideWardList(stored, seesArchive) && (isNew !== true || confirmOverwrite === true)) throw new Error(OUTSIDE_WARD_LIST_MSG);
    // An edit of another ward's record is refused here. A NEW registration whose
    // drawn id is another ward's record still gets IdTaken below, which names no
    // one, so the client draws another id; only an overwrite of it is refused.
    if (stored && !_inScope(scope, _patientWardOfRow(stored)) && (isNew !== true || confirmOverwrite === true)) {
      return { error: WARD_SCOPE_MSG, code: "WardScope" };
    }
    // Not for a new registration on an id that is taken: that caller may be of another ward, and learns nothing
    // about the record that holds the id.
    if (invalid) throw (stored && isNew !== true && _storedRuleSet(stored) === PAED_SET ? _codedError(PAED_STALE_MSG, "RuleSet", false) : invalid);
    // An edit that carries `base` is an edit of a record this device saw. If
    // the row is gone, it was deleted elsewhere — writing would resurrect it.
    if (!stored && base && isNew !== true) {
      throw new Error("ไม่พบ session นี้ในระบบ — อาจถูกลบไปแล้ว (ไม่ได้บันทึกการแก้ไข)");
    }
    var m = stored ? _mergePatient(stored, p, isNew === true ? null : base) : p;
    if (stored && canDeleteHop !== true) {
      m.bedHistory = _keepStoredHops(_storedPatient(stored).bedHistory, m.bedHistory);
    }
    // Canonicalise status BEFORE the bed check reads it — a stray-space "Active"
    // must not skip the one-infant-per-bed guard (BE-4, 2026-09-24).
    m.status = _normStatus(m.status);
    if (stored) {
      // The id already exists. A registration on it (IdTaken) returns a
      // needs-confirm signal and writes nothing, unless this call carries
      // confirmOverwrite (Pp, 2026-09-24; no client sends it since 2026-09-27 —
      // it draws a new id instead). Two devices correcting one record's dob
      // (EditConflict) is refused outright: there is nothing to confirm.
      var conflict = _sessionIdConflict(stored, m, isNew, base);
      if (conflict && conflict.code === "EditConflict") throw new Error(conflict.message);
      if (conflict && confirmOverwrite !== true) return { needsConfirm: true, code: conflict.code, error: conflict.message };
    }
    _checkSex(m.sex, stored ? stored[5] : null);
    // Dates were never checked on this path (2026-09-23 review): every number
    // was bounded and no date at all, so a direct POST — or a client older than
    // the guards now in registry.jsx — could store a blank, future or
    // Buddhist-era admission date. Each pins DOL at 1, and with it the day-1
    // fluid, energy, Na, K, Ca and P bands, for an infant of any age. dob is
    // the anchor DOL is now computed from, so it is held to the same rule.
    _checkAdmissionDate(m.admissionDate, stored ? stored[7] : null, "Admit date");
    _checkAdmissionDate(m.dob,           stored ? stored[6] : null, "Date of birth");
    _checkDobCredible(m, stored);
    // The rule set, from the merged dates. A doctor's or nurse's edit that would
    // move a record onto another set is refused; an admin's goes through, and the
    // record's orders are then re-saved under the new set (design D3).
    var ruleSet = _ruleSetOf(m.dob, m.admissionDate);
    var storedSet = stored ? _storedRuleSet(stored) : "";
    // An older child's record (PAED_SET) keeps its set for the admission, whoever edits; a new record is one
    // when its form says so. No edit turns a newborn record into one, or back.
    if (storedSet === PAED_SET || (!stored && _claimsPaed(p))) {
      ruleSet = PAED_SET;
    } else if (storedSet && !_ruleSetIsKnown(storedSet)) {
      // A stored set this version does not hold stays as it is, whoever edits.
      if (scope !== null) throw _codedError(RULE_SET_UNKNOWN_EDIT_MSG, "RuleSet", false);
      ruleSet = storedSet;
    }
    if (_claimsPaed(p) !== (ruleSet === PAED_SET)) {
      throw _codedError(ruleSet === PAED_SET ? PAED_STALE_MSG : PAED_SET_FIXED_MSG, "RuleSet", false);
    }
    // While the switch is closed, an edit that leaves both dates as stored leaves the set as stored too: a
    // bed move or a discharge must not be refused because the dates now derive a closed set (Vera, 2026-12-23).
    // A date of birth filled into a blank cell counts as unchanged: the app derives one for a legacy record
    // and sends it with the first edit.
    var storedDob = stored ? _patientFieldNorm("dob", stored[6]) : "";
    var sameDates = !!stored && (!storedDob || _patientFieldNorm("dob", m.dob) === storedDob)
      && _patientFieldNorm("admissionDate", m.admissionDate) === _patientFieldNorm("admissionDate", stored[7]);
    if (sameDates && !_ruleSetOpen(ruleSet)) ruleSet = storedSet;
    if (storedSet && storedSet !== ruleSet && scope !== null) throw _codedError(RULE_SET_EDIT_MSG, "RuleSet", false);
    if (ruleSet !== storedSet && !_ruleSetOpen(ruleSet)) throw _codedError(RULE_SET_CLOSED_MSG, "RuleSetClosed", false);
    // สก. takes no child past the newborn line: not a new record, nor an edit of the dates or GA that would make
    // the record one. A date that cannot be read is refused too. A bed move from NICU or SCN leaves all three as stored,
    // and passes, and so does a corrected date or GA on a record already past the line,
    // unless it makes the child older still. A record that was on no ward
    // is asked as a new one.
    if (ruleSet === PAED_SET) _checkPaedRecord(m, sameDates && (!!storedDob || _isPdpaErased(stored)));
    var sameAge = sameDates && _patientFieldNorm("ga", m.ga) === _patientFieldNorm("ga", stored[4]);
    var newLine = _pastNewbornLine(m.dob, m.admissionDate, m.ga);
    var fromAWard = !!stored && WARD_KEYS.indexOf(_patientWardOfRow(stored)) >= 0;
    var ageDays = function (dob, on) { return Date.parse(_fmtDate(on || "")) - Date.parse(_fmtDate(dob || "")); };
    var ageStands = fromAWard && (sameAge || (newLine === true && _pastNewbornLine(stored[6], stored[7], stored[4]) === true
      && ageDays(m.dob, m.admissionDate) <= ageDays(stored[6], stored[7])));
    if (ruleSet !== PAED_SET && !ageStands && newLine !== false && _wardHasGroup(_patientWardOf(m.currentBed, m.bedHistory))) {
      throw _codedError(OLDER_CHILD_MSG, "OlderChild", false);
    }
    _checkPatientText(m, stored);
    // Two letters of each name part, as the client stores it (_shortPatientName),
    // after the length guard above, so an over-long name is still refused, not cut.
    m.name = _shortPatientName(m.name, stored ? stored[1] : null);
    m.initials = _shortInitials(m.initials, stored ? stored[2] : null);
    // Inside the lock and after the read, so the census it checks is the one
    // this write is about to land in — and on the MERGED record, so a stale
    // device's old "Active" status cannot claim a bed for a discharged patient.
    var bedAsRead = _checkBedNumber(m.currentBed, stored ? stored[10] : null);
    if (bedAsRead) m.currentBed = bedAsRead;
    var bedTaken = _bedConflict(data, m, scope);
    if (bedTaken) throw new Error(bedTaken);
    // A record that is new here lands in one of the caller's wards (its bed's).
    if (!stored && !_inScope(scope, _patientWardOf(m.currentBed, m.bedHistory))) {
      return { error: WARD_SCOPE_NEW_BED_MSG, code: "WardScope" };
    }
    // An edit by a doctor or nurse must leave the record in some ward (any ward:
    // a transfer out is allowed). Deleting a parked infant's last "Previous beds"
    // line, or a free-text bed, would put them in no ward, which only an admin
    // sees: the infant would leave every ward list without a word (Vera, 2026-11-24).
    if (stored && scope !== null && !_patientWardOf(m.currentBed, m.bedHistory)) {
      return { error: WARD_SCOPE_NO_WARD_EDIT_MSG, code: "WardScope" };
    }
    // Last of the refusals, so a save refused for another reason keeps its own message.
    if (!stored && !NEW_SESSION_ID_RE.test(p.sessionId)) throw new Error(NEW_SESSION_ID_MSG);
    // Asked last, of a registration that would otherwise be written: no
    // question about the baby for a save that is refused anyway.
    if (!stored && isNew === true && confirmDuplicate !== true) {
      var lookalike = _possibleDuplicate(data, m, seesArchive === true, scope);
      if (lookalike) return { needsConfirm: true, code: "PossibleDuplicate", error: lookalike.message, matchedId: lookalike.matchedId };
    }
    var rowOut = [
      _sheetSafe(m.sessionId), _sheetSafe(m.name || ""), _sheetSafe(m.initials || ""),
      _numSafe(m.bw, 0), _numSafe(m.ga, 0), _sheetSafe(m.sex || "boys"),
      _sheetSafe(m.dob || ""), _sheetSafe(m.admissionDate || ""), _sheetSafe(m.twinSuffix || ""),
      _sheetSafe(m.status), _sheetSafe(m.currentBed || ""), _sheetSafe(m.diagnosis || ""),
      _sheetSafe(JSON.stringify(m.weights    || [])),
      _sheetSafe(JSON.stringify(m.lengths    || [])),
      _sheetSafe(JSON.stringify(m.hcs        || [])),
      _sheetSafe(JSON.stringify(m.bedHistory || [])),
      _sheetSafe(m.statusDate || ""),
      _numSafe(m.multiplesCount, 0),
      // S–U, 2026-11-05: no formula-injection risk (a fixed enum and two
      // booleans, never free text), so plain values rather than _sheetSafe.
      _sheetSafe(m.pnIndication || ""), m.liverDysfunction === true, m.renalDysfunction === true,
      // V, 2026-11-25: the derived rule set (one of RULE_SETS_GS), or the stored one kept (2026-12-23).
      ruleSet,
    ];
    if (stored) {
      // A Patient_Registry tab narrower than the row would make this
      // getRange() out of bounds and throw — surfacing at the bedside as a
      // failed save when EDITING an existing patient. Widen on demand so the
      // upsert can't depend on whether the one-off applyPatientRegistryHeaderColumns
      // migration has been run yet, exactly as updateDailyNutrition does for
      // Daily_Log's AC–AE. No-op once wide enough (a sheet created by
      // insertSheet() starts at Sheets' 26-column default, so in practice
      // this only fires on a tab whose columns were trimmed by hand).
      // Creating is fine either way — appendRow widens the sheet itself.
      if (sheet.getMaxColumns() < rowOut.length) {
        sheet.insertColumnsAfter(sheet.getMaxColumns(), rowOut.length - sheet.getMaxColumns());
      }
      _assertRowStillHolds(sheet, rowIndex + 1, 1, p.sessionId);
      sheet.getRange(rowIndex + 1, 1, 1, rowOut.length).setValues([rowOut]);
      return;
    }
    sheet.appendRow(rowOut);
  } finally {
    _bumpDataVersion();
    lock.releaseLock();
  }
}

// ── updateWeights ─────────────────────────────────────────────
// Locked like every other Patient_Registry write in this file (registerPatient,
// deletePatient) — this was the other write path missing both a lock and a
// miss signal: two concurrent measurement submissions used to silently
// last-write-win, and a sessionId that didn't match anything returned
// `undefined` with no indication the write never happened.
// `baseWeights` (optional): the weights array as this device last received
// it — merged per dol against the stored array exactly like registerPatient's
// `base` (see the three-way merge above), so two devices logging different
// measurements no longer erase each other's. Every element is validated in
// full either way (SEC-B3).
function updateWeights(sessionId, weights, baseWeights, dob, seesArchive) {
  _validateWeightsArray(weights);
  if (!_requiredString(sessionId)) return { error: "sessionId is required" };
  var lock = LockService.getScriptLock();
  _waitLockOrBusy(lock, 10000);
  try {
    var sheet = getSheetPat();
    _assertSchema(sheet, "Patient_Registry");
    var data  = sheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]) === String(sessionId)) {
        if (_outsideWardList(data[i], seesArchive)) return { error: OUTSIDE_WARD_LIST_MSG };
        if (_storedRuleSet(data[i]) === PAED_SET) return { error: PAED_WEIGHTS_MSG, code: "RuleSet" };
        var toWrite = Array.isArray(baseWeights)
          ? _mergeByDol(_storedPatient(data[i]).weights, baseWeights, weights)
          : weights;
        _assertRowStillHolds(sheet, i + 1, 1, sessionId);
        sheet.getRange(i + 1, 13).setValue(_sheetSafe(JSON.stringify(toWrite)));
        // Persist a dob the client derived while weights[0] was still the
        // admission weight — into an EMPTY dob cell only, never over a real one
        // — so a dob-less legacy record stops re-dating once a birth measurement
        // is recorded (F2, 2026-09-24). A bad dob is skipped, never blocking the
        // weight save. Never into an erased row: its dob cell is empty because
        // the erasure emptied it, and the dob a device sends — derived from the
        // retained admission date, or held from before the erasure — is the
        // very birth date that was erased. The weight itself still saves.
        if (dob && !String(data[i][6] || "").trim() && !_isPdpaErased(data[i])) {
          try {
            _checkAdmissionDate(dob, null, "Date of birth");
            sheet.getRange(i + 1, 7).setValue(_sheetSafe(_fmtDate(dob)));
          } catch (e) {}
        }
        return { ok: true };
      }
    }
    return { error: "ไม่พบ session นี้ในระบบ — อาจถูกลบไปแล้ว" };
  } finally {
    _bumpDataVersion();
    lock.releaseLock();
  }
}

// ── pseudonymizePatient (PDPA Section 33 — right to erasure) ───
// Clears the direct identifiers held on Patient_Registry: name (B), initials
// (C), and dob (G) — a birthdate is, on a small NICU census, identifying on
// its own. Clinical fields (bw/ga/diagnosis/weights/etc.) are retained: the
// hospital's own record-retention duty (Medical Facility Act) and the
// Sec 26(6)/24 medical-necessity basis this system relies on both justify
// keeping de-identified clinical history rather than deleting it outright.
//
// Known residual risk: a sessionId issued before 2026-09-27 is initials+BW+
// twin suffix, so it is not a true pseudonym — on a small census it can still
// be reverse-mapped to the patient by staff who were present at admission.
// Erasure here removes the *stored* identifiers but cannot scrub that pattern
// from an already-issued sessionId without breaking every Daily_Log row keyed
// on it. Ids issued since then are random ("NF-" + six digits, data.js
// newSessionId) and carry nothing. Flagged in HANDOFF.md; do not treat this
// function as satisfying a full erasure request on its own.
//
// Since 2026-09-17: the "pseudonymize:start" audit row is written before
// anything is cleared, and the erasure is abandoned if it cannot be (SEC-B15);
// and B..G is ONE write (UP-B9) — as three setValue calls, a failure part-way
// left a record with the name erased but the dob still in place, reported as
// an error nobody would read as "half done". D..F (bw, ga, sex) are written
// back exactly as read, through _sheetSafeRoundTrip. Registry writes can no
// longer restore the cleared fields afterwards (see _mergePatient, SEC-B6).
function pseudonymizePatient(sessionId, adminEmail) {
  if (!_requiredString(sessionId)) return { error: "sessionId is required" };
  // Locked like every other Patient_Registry write — a concurrent upsert of
  // the same row could otherwise write the name/dob straight back.
  var lock = LockService.getScriptLock();
  _waitLockOrBusy(lock, 10000);
  try {
    var sheet = getSheetPat();
    _assertSchema(sheet, "Patient_Registry");
    var data  = sheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]) === String(sessionId)) {
        var note = "[PDPA-erased " + new Date().toISOString().slice(0, 10) + "]";
        _logAuditStrict("pseudonymize:start", sessionId, adminEmail || "");
        _assertRowStillHolds(sheet, i + 1, 1, sessionId);
        var cur = data[i];
        sheet.getRange(i + 1, 2, 1, 6).setValues([[
          note,                          // B name
          "",                            // C initials
          _sheetSafeRoundTrip(cur[3]),   // D bw  — unchanged
          _sheetSafeRoundTrip(cur[4]),   // E ga  — unchanged
          _sheetSafeRoundTrip(cur[5]),   // F sex — unchanged
          "",                            // G dob
        ]]);
        Logger.log("PDPA erasure: " + sessionId + " by " + adminEmail);
        logAudit("pseudonymize", sessionId, adminEmail);
        _qiClearExportTab();
        return { ok: true };
      }
    }
    // Used to fall through silently and report ok — an erasure request that
    // matched nothing must say so, not claim success.
    return { error: "ไม่พบ session นี้ในระบบ — ยังไม่ได้ลบข้อมูลใด ๆ" };
  } finally {
    _bumpDataVersion();
    lock.releaseLock();
  }
}

// ── Audit_Log (PDPA Section 39 accountability) ─────────────────
// Persistent record of PDPA-relevant actions — Logger.log entries expire
// after 7 days and aren't sufficient to demonstrate compliance on request.
//
// Grid size matters, not just rows: Sheets' 10,000,000-cell workbook ceiling
// counts every cell of the grid, empty or not, and insertSheet() makes a
// 26-column grid. This tab only ever uses A–D, so a new tab is trimmed to 4
// columns on creation (2026-09-17 review, UP-B1) — at a sync-per-tab-per-4-min
// write rate the 22 empty columns were most of the workbook's cell budget.
// The LIVE tab predates this and has to be trimmed by hand (see
// sheetHealthReport for the numbers).
function getSheetAudit() {
  var ss = _book();
  var sh = ss.getSheetByName("Audit_Log");
  if (!sh) {
    sh = ss.insertSheet("Audit_Log");
    sh.appendRow(["ts", "action", "sessionId", "actorEmail"]);
    try {
      var extra = sh.getMaxColumns() - 4;
      if (extra > 0) sh.deleteColumns(5, extra);
    } catch (e) { Logger.log("Audit_Log column trim skipped: " + e.message); }
  }
  return sh;
}
// Every cell is escaped: sessionId and actor come from the request (a
// registerPatient sessionId of "=HYPERLINK(...)" used to land here as a live
// formula — 2026-09-17 review, SEC-B1).
function _logAuditStrict(action, sessionId, actorEmail) {
  getSheetAudit().appendRow([
    new Date().toISOString(), _sheetSafe(action), _sheetSafe(sessionId || ""), _sheetSafe(actorEmail || "")
  ]);
}
// Fail-open for reads and routine writes: an Audit_Log hiccup must not block
// a bedside save (UP-B11 is Praew's call — unchanged). Destructive actions use
// _logAuditStrict BEFORE destroying anything instead, so they cannot happen
// unrecorded.
function logAudit(action, sessionId, actorEmail) {
  try {
    _logAuditStrict(action, sessionId, actorEmail);
  } catch (e) { Logger.log("logAudit failed: " + e.message); }
}

// ── QI export, pseudonymized at the source (Pp, 2026-11-07) ────────────────
// Pp wants NeoFeed's orders for quality-improvement analysis. Downloading the
// two tabs, names included, to a PC was the weakest step, so the export is
// pseudonymized here and only the result leaves the Sheet:
//   setupQiExportKey()      once per project: a random secret in Script Properties
//   exportQi()              one row per Daily_Log order → the QI_Export tab,
//                           which Pp downloads with File ▸ Download ▸ CSV
//   lookupResearchId(id)    an admin re-identification request, audited
// All three run from the Apps Script editor only. doPost has no action for
// them and doGet serves no HtmlService page, so no ward session and no
// google.script.run can reach them: editor access to the script is the gate.
// The design, the column table and the reasons: openspec/changes/qi-export/.
// Pinned by test/verify-qi-export-1107.cjs.
//
// Research IDs are HMAC-SHA256(key, kind + NUL + value), computed at export
// time and stored nowhere (option A, Pp 2026-11-07). One key per project, so a
// new project's IDs cannot be linked to an old one's. The result is
// pseudonymized, not anonymous: the key re-identifies every row, and on a
// census this small no banding reaches k = 5. It stays personal data under PDPA.
//
// The editor's Run button passes no argument, so `project` defaults to
// QI_EXPORT_DEFAULT_PROJECT. For another project, or for a lookup, wrap the
// call in a one-line function in the editor:
//   function runQi2()  { exportQi("QI2"); }
//   function whoIsIt() { lookupResearchId("R-0123456789ab"); }
// Reading who ran it needs the userinfo.email scope, which the manifest does
// not have, so the audit actor is "apps-script-editor:<project>".
var QI_EXPORT_DEFAULT_PROJECT = "QI1";
var QI_EXPORT_TAB = "QI_Export";
var QI_PROJECT_RE = /^[A-Z0-9]{1,16}$/;
var QI_RESEARCH_ID_RE = /^R-[0-9a-f]{12}$/;
var QI_CODE_RE = /^[RES]-[0-9a-f]{10,12}$/;
var QI_MIN_K = 5;
var QI_REDACTED = "[REDACTED]";
var QI_NUL = String.fromCharCode(0);
// The column choices mirror neofeed_pseudonymize.py (praewpp-workspace#80,
// 63f9949) so the two exports agree; its README holds the same table.
var QI_HEADERS = [
  "research_id", "sex", "ga_wk", "bw_band_g", "age_at_admit_d", "is_multiple", "pat_status", "status_day",
  "unit_current", "diagnosis", "pn_indication", "liver_dysfunction", "renal_dysfunction",
  "entry", "revision_of", "revisionNumber", "day", "dol", "weight", "fluid", "gir", "pro", "kcal", "na", "k", "ca", "p",
  "enVolPerKg", "route", "status", "staff", "suppMTV", "suppVitD_IU", "suppCa_mg", "suppCaType", "suppPO4_mmol",
  "suppPO4Type", "suppFe_mg", "suppFeType", "ioInput", "ioOutput", "drainContent", "constants_v",
  "last_modified_day", "last_modified_time", "last_modified_by", "published_day", "published_time", "published_by",
  "superseded_day", "superseded_time", "calc", "print"
];
// calcInputJson keys kept (the local script's CALC_KEYS). savedAt and
// savedByLabel (a staff name and e-mail) never leave; any other key is dropped
// and counted by name in the summary.
var QI_CALC_KEYS = [
  "wtG", "fluidTargetPerKg", "otherIV_mL", "drug_mL", "route", "totalTPN_mL", "dexPct", "aaPerKg",
  "lipidPerKg", "naCl", "naAcet", "glycophosP", "kCl", "k2hpo4", "mgPerKg", "caPerKg", "extraP_mg_kg",
  "enType", "enVol", "enFreq", "isMEN", "inclSoluvit", "inclPeditrace", "inclAddamel", "heparinUmL",
  "suppVitD", "suppCa", "suppCaType", "suppPO4", "suppPO4Type", "suppMTV", "suppFerdek", "suppFeType",
  "dol", "lipidDripHours", "ioInput", "ioOutput", "drainContent", "deadVol_mL", "mgStrength", "curWtG",
  "tpnWtOverrideG", "aaProduct", "znPerKg", "tpnWtG", "constantsVersion", "critOverride", "blankFields",
  "enType2", "enVol2", "enFreq2", "stops", "noTpn", "replacesTpn", "printJsonV"
];
var QI_CALC_DROP = ["savedAt", "savedByLabel"];
var QI_PRINT_KEYS = ["v", "dol", "dosingWeightKg", "factor", "deliveredMl", "deadMl", "preparedMl", "stockMl", "delivered"];
var QI_QUASI = ["sex", "ga_wk", "bw_band_g", "is_multiple"];
// The identifier scan's patterns (the local script's PHI_PATTERNS). Thai is
// built from char codes: an escape in this file can be turned into the
// literal character by an editor.
var QI_THAI_RE = new RegExp("[" + String.fromCharCode(0x0E00) + "-" + String.fromCharCode(0x0E7F) + "]");
var QI_IDENTIFIER_RES = [
  /[\w.+-]+@[\w-]+\.[\w.]+/,              // e-mail
  QI_THAI_RE,                              // Thai script
  /(?<![\d.])\d{13}(?![\d.])/,             // 13-digit national ID
  /(?<![\d.])\d[- ]\d{4}[- ]\d{5}[- ]\d{2}[- ]\d(?![\d.])/,  // the same, as printed: 1-2345-67890-12-3
  // A phone the way the ward writes one: 0812345678, 081-234-5678, 081 234 5678,
  // 02-123-4567, +66812345678.
  /(?<![\d.])(?:\+66[- ]?|0)\d{1,2}[- ]?\d{3}[- ]?\d{3,4}(?![\d.])/,
  /(?<![\d.])\d{4,}\/\d{2}(?!\d)/,         // HN / AN
  /\b(19|20)\d{2}-\d{2}-\d{2}/,            // calendar date, ISO
  /(?<![\d\/])\d{1,2}[\/-]\d{1,2}[\/-](?:\d{4}|\d{2})(?![\d\/])/,  // 30/08/2026, 5/9/69 (Buddhist year)
  /[0-9a-f]{8}-[0-9a-f]{4}-/i              // UUID (entryId)
];

function _qiProject(project) {
  var p = project == null || project === "" ? QI_EXPORT_DEFAULT_PROJECT : String(project);
  return QI_PROJECT_RE.test(p) ? p : null;
}
function _qiKeyName(project) { return "QI_EXPORT_KEY_" + project; }
function _qiActor(project) { return "apps-script-editor:" + project; }
var QI_PROJECT_MSG = "project must be 1-16 characters of A-Z and 0-9";

// Three UUIDs: Utilities.getUuid is java.util.UUID.randomUUID(), which draws
// from SecureRandom, so 3 × 122 = 366 random bits. An existing key is never
// replaced: a new one would orphan every earlier export. Rotating the key
// means a new project name. The secret is returned, logged and written nowhere
// but its Script Property.
function setupQiExportKey(project) {
  var p = _qiProject(project);
  if (!p) return { error: QI_PROJECT_MSG };
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty(_qiKeyName(p))) {
    Logger.log("QI export key for " + p + " already exists; unchanged.");
    return { ok: true, created: false, project: p };
  }
  var secret = [Utilities.getUuid(), Utilities.getUuid(), Utilities.getUuid()].join("").replace(/-/g, "").toLowerCase();
  _logAuditStrict("qiKeyCreated", "", _qiActor(p));
  props.setProperty(_qiKeyName(p), secret);
  Logger.log("QI export key for " + p + " created in Script Properties.");
  return { ok: true, created: true, project: p };
}

function _qiSecret(project) {
  return PropertiesService.getScriptProperties().getProperty(_qiKeyName(project)) || "";
}
function _qiHmacHex(secret, kind, value) {
  var raw = Utilities.computeHmacSha256Signature(kind + QI_NUL + value, secret, Utilities.Charset.UTF_8);
  return raw.map(function (b) { return ("0" + (b & 0xff).toString(16)).slice(-2); }).join("");
}
// One coder per kind. Two inputs that give one code stop the export: the
// analysis would merge two infants (48 bits: about 1 in 5 million at 10 000).
function _qiCoder(secret, kind, prefix, len, normalise) {
  var byInput = {}, byCode = {};
  return function (value) {
    var v = normalise(value);
    if (!v) return "";
    if (Object.prototype.hasOwnProperty.call(byInput, v)) return byInput[v];
    var code = prefix + _qiHmacHex(secret, kind, v).slice(0, len);
    if (Object.prototype.hasOwnProperty.call(byCode, code)) throw _codedError("QI export: two " + kind + " values share one code; nothing written", "CodeCollision", false);
    byCode[code] = true;
    byInput[v] = code;
    return code;
  };
}
function _qiTrim(v) { return String(v == null ? "" : v).trim(); }
function _qiEmail(v) { return _qiTrim(v).toLowerCase(); }

// Dates. A day is the Bangkok calendar date minus the admission date; a time
// is Bangkok HH:MM. Cells arrive as Dates, date strings or ISO strings.
function _qiDayKey(value) {
  var d = _sheetInstant_(value);
  return d ? _wardDateKey(d) : "";
}
function _qiDays(key, fromKey) {
  if (!key || !fromKey) return "";
  return Math.round((Date.parse(key + "T00:00:00Z") - Date.parse(fromKey + "T00:00:00Z")) / 86400000);
}
function _qiDayTime(value, admitKey) {
  var d = _sheetInstant_(value);
  if (!d || !admitKey) return ["", ""];
  var local = new Date(d.getTime() + WARD_UTC_OFFSET_MIN * 60000).toISOString();
  return [_qiDays(local.slice(0, 10), admitKey), local.slice(11, 16)];
}

function _qiHasIdentifier(s, names) {
  for (var i = 0; i < QI_IDENTIFIER_RES.length; i++) if (QI_IDENTIFIER_RES[i].test(s)) return true;
  var low = s.toLowerCase();
  for (var j = 0; j < (names || []).length; j++) if (low.indexOf(names[j]) >= 0) return true;
  return false;
}
// Free text (diagnosis, strings inside calcInputJson): kept when it holds no
// identifier and none of the infant's own name, else [REDACTED]. A Thai
// diagnosis is redacted too: free Thai text can hold a name, and that call is
// Pp's (openspec/changes/qi-export/design.md D6).
function _qiCleanText(v, names) {
  var s = _qiTrim(v);
  if (!s) return "";
  return _qiHasIdentifier(s, names) ? QI_REDACTED : s;
}
// A coded column (route, status, supp*, the PN ticks): a short ASCII code that
// holds no identifier and none of the infant's name passes; anything else could
// be typed text and is replaced. The server takes free text in these columns
// (pnIndication up to 60 characters), whatever the app's dropdown offers.
function _qiShortCode(v, names) {
  var s = _qiTrim(v);
  if (!s) return "";
  if (/^[A-Za-z0-9 _.\/+-]{1,40}$/.test(s) && !_qiHasIdentifier(s, names)) return s;
  return QI_REDACTED;
}
function _qiNum(v) {
  var n = _numOrNull(v);
  return n === null ? "" : n;
}
// The infant's name, as lower-case words of 3 characters or more, for the
// free-text check. The scan after it looks for whole names and ids of 5 or more.
function _qiNameWords(name) {
  return _qiTrim(name).toLowerCase().split(/\s+/).filter(function (w) { return w.length >= 3; });
}

function _qiBand(v, width) {
  var n = _numOrNull(v);
  if (n === null || n <= 0) return "";
  var lo = Math.floor(n / width) * width;
  return lo + "-" + (lo + width - 1);
}
function _qiUnit(bed) {
  var first = _qiTrim(bed).split(" ")[0].toUpperCase();
  return /^[A-Z]{2,6}$/.test(first) ? first : (first ? "OTHER" : "");
}

// "YYYY-MM-DD.N" in release order: the date, then N as a number (.9 before .10).
var QI_VERSION_RE = /^(\d{4}-\d{2}-\d{2})\.(\d+)$/;
function _qiVersionOrdinals(versions) {
  var list = Object.keys(versions).filter(function (v) { return QI_VERSION_RE.test(v); });
  list.sort(function (a, b) {
    var x = QI_VERSION_RE.exec(a), y = QI_VERSION_RE.exec(b);
    return x[1] !== y[1] ? (x[1] < y[1] ? -1 : 1) : Number(x[2]) - Number(y[2]);
  });
  var out = {};
  list.forEach(function (v, i) { out[v] = "C" + (i < 9 ? "0" : "") + (i + 1); });
  return out;
}

function _qiCount(map, key) { map[key] = (map[key] || 0) + 1; }
function _qiJsonValue(v, names, counts) {
  if (typeof v === "string") {
    var c = _qiCleanText(v, names);
    if (c === QI_REDACTED) _qiCount(counts.redacted, "calc");
    return c;
  }
  if (Array.isArray(v)) return v.map(function (x) { return _qiJsonValue(x, names, counts); });
  if (v && typeof v === "object") {
    var o = {};
    Object.keys(v).forEach(function (k) { if (/^[A-Za-z0-9_]{1,40}$/.test(k)) o[k] = _qiJsonValue(v[k], names, counts); });
    return o;
  }
  return v;
}
function _qiParseObject(text, col, counts) {
  var s = _qiTrim(text);
  if (!s) return null;
  var d = _parseJson(s, null);
  if (!d || typeof d !== "object" || Array.isArray(d)) { _qiCount(counts.unreadableJson, col); return null; }
  return d;
}
function _qiCalc(text, cmap, names, counts) {
  var d = _qiParseObject(text, "calcInputJson", counts);
  if (!d) return "";
  var out = {};
  Object.keys(d).forEach(function (k) {
    if (QI_CALC_DROP.indexOf(k) >= 0) return;
    if (QI_CALC_KEYS.indexOf(k) < 0) {
      // The key is whatever the client sent; only a plain name is echoed.
      _qiCount(counts.droppedCalcKeys, /^[A-Za-z0-9_]{1,40}$/.test(k) ? k : "(other)");
      return;
    }
    if (k === "critOverride") out[k] = !!d[k];
    else if (k === "constantsVersion") out[k] = cmap[_qiTrim(d[k])] || "";
    else out[k] = _qiJsonValue(d[k], names, counts);
  });
  return JSON.stringify(out);
}
function _qiPrint(text, cmap, admitKey, names, counts) {
  var d = _qiParseObject(text, "printJson", counts);
  if (!d) return "";
  var out = {};
  QI_PRINT_KEYS.forEach(function (k) { if (Object.prototype.hasOwnProperty.call(d, k)) out[k] = _qiJsonValue(d[k], names, counts); });
  out.constantsVersion = cmap[_qiTrim(d.constantsVersion)] || "";
  var od = _qiDays(_qiDayKey(d.orderDate), admitKey);
  out.order_day = od === "" ? null : od;
  var crit = d.critical;
  out.critical = !crit || typeof crit !== "object" ? null
    : { alerts: Array.isArray(crit.alerts) ? crit.alerts.length : 0, hasReason: !!_qiTrim(crit.reason) };
  return JSON.stringify(out);
}

// Per column, how many cells look like an identifier or hold an original id or
// name of 5 characters or more. Counts only: no value leaves here. The codes
// this export made are skipped, since 10 hex digits can read as a phone number.
function _qiScan(rows, originals) {
  var longs = (originals || []).filter(function (o) { return o && String(o).length >= 5; });
  var hits = {};
  rows.forEach(function (r) {
    Object.keys(r).forEach(function (col) {
      var v = String(r[col] == null ? "" : r[col]);
      if (!v || QI_CODE_RE.test(v)) return;
      var hit = false;
      for (var i = 0; i < QI_IDENTIFIER_RES.length && !hit; i++) hit = QI_IDENTIFIER_RES[i].test(v);
      for (var j = 0; j < longs.length && !hit; j++) hit = v.indexOf(longs[j]) >= 0;
      if (hit) _qiCount(hits, col);
    });
  });
  return hits;
}

function _qiKReport(infants) {
  var groups = {};
  infants.forEach(function (r) { _qiCount(groups, JSON.stringify(QI_QUASI.map(function (q) { return r[q]; }))); });
  var sizes = Object.keys(groups).map(function (k) { return groups[k]; });
  return {
    quasiIdentifiers: QI_QUASI.slice(), minK: QI_MIN_K, groups: sizes.length,
    smallestGroup: sizes.length ? Math.min.apply(null, sizes) : 0,
    infantsBelowK: sizes.filter(function (n) { return n < QI_MIN_K; }).reduce(function (a, n) { return a + n; }, 0),
    infants: infants.length
  };
}

// A tab's rows, A..(width), as values; [] when it holds only its header.
function _qiTabRows(sheet, width) {
  var last = sheet.getLastRow();
  var w = Math.min(width, sheet.getMaxColumns());
  return last >= 2 && w > 0 ? sheet.getRange(2, 1, last - 1, w).getValues() : [];
}
function _qiSourceTabs() {
  var ss = _book();
  var pat = ss.getSheetByName("Patient_Registry"), log = ss.getSheetByName("Daily_Log");
  if (!pat || !log) throw _codedError("QI export: Patient_Registry or Daily_Log is missing", "NoSource", false);
  // A shifted column could move a name into an exported one, so the headers are
  // checked as a save checks them (blank labels pass).
  [["Patient_Registry", pat], ["Daily_Log", log]].forEach(function (pair) {
    var bad = _schemaMismatch(pair[1], pair[0]);
    if (bad) throw _schemaError(pair[0], bad);
  });
  return { ss: ss, pat: pat, log: log };
}

function exportQi(project) {
  try {
    var summary = _exportQi(project);
    Logger.log("exportQi: " + JSON.stringify(summary));
    return summary;
  } catch (e) {
    Logger.log("exportQi stopped: " + e.message);
    return { error: e.message, code: e.neofeedCode || "" };
  }
}
function _exportQi(project) {
  var p = _qiProject(project);
  if (!p) return { error: QI_PROJECT_MSG, code: "BadProject" };
  var secret = _qiSecret(p);
  if (!secret) return { error: "No QI export key for " + p + ": run setupQiExportKey() first", code: "NoKey" };
  var src = _qiSourceTabs();
  var patRows = _qiTabRows(src.pat, PAT_HEADERS.length);
  var logRows = _qiTabRows(src.log, LOG_WIDTH);

  var patientCode = _qiCoder(secret, "patient", "R-", 12, _qiTrim);
  var entryCode = _qiCoder(secret, "entry", "E-", 12, _qiTrim);
  var staffCode = _qiCoder(secret, "staff", "S-", 10, _qiEmail);
  var counts = { redacted: {}, droppedCalcKeys: {}, unreadableJson: {} };
  var leftOut = { erasedInfantOrders: 0, ordersWithoutRegistryRow: 0 };
  var originals = [];

  var reg = {};
  patRows.forEach(function (r) {
    var sid = _qiTrim(r[0]);
    if (!sid || reg[sid]) return;
    reg[sid] = { row: r, erased: _isPdpaErased(r), admitKey: _qiDayKey(r[7]) };
    originals.push(sid, _qiTrim(r[1]));
  });

  var versions = {};
  logRows.forEach(function (r) {
    versions[_qiTrim(r[31])] = true;
    [24, 38].forEach(function (c) { var d = _parseJson(r[c], null); if (d && typeof d === "object") versions[_qiTrim(d.constantsVersion)] = true; });
    originals.push(_qiTrim(r[25]), _qiTrim(r[36]));
  });
  var cmap = _qiVersionOrdinals(versions);

  var infantFields = {};
  function infantOf(sid) {
    if (infantFields[sid]) return infantFields[sid];
    var r = reg[sid].row, admitKey = reg[sid].admitKey, names = _qiNameWords(r[1]);
    var dx = _qiCleanText(r[11], names);
    if (dx === QI_REDACTED) _qiCount(counts.redacted, "diagnosis");
    var mc = _numOrNull(r[17]);
    var f = {
      research_id: patientCode(sid),
      sex: _qiShortCode(_qiTrim(r[5]).toLowerCase()),
      ga_wk: _numOrNull(r[4]) > 0 ? Math.floor(Number(r[4])) : "",
      bw_band_g: _qiBand(r[3], 100),
      age_at_admit_d: _qiDays(admitKey, _qiDayKey(r[6])),
      is_multiple: (mc !== null && mc >= 2) || _qiTrim(r[8]) ? 1 : 0,
      pat_status: _qiShortCode(r[9], names),
      status_day: _qiDays(_qiDayKey(r[16]), admitKey),
      unit_current: _qiUnit(r[10]),
      diagnosis: dx,
      pn_indication: _qiShortCode(r[18], names),
      liver_dysfunction: _qiShortCode(r[19], names),
      renal_dysfunction: _qiShortCode(r[20], names)
    };
    ["pn_indication", "liver_dysfunction", "renal_dysfunction", "pat_status", "sex"].forEach(function (k) {
      if (f[k] === QI_REDACTED) _qiCount(counts.redacted, k);
    });
    infantFields[sid] = { fields: f, names: names, admitKey: admitKey };
    return infantFields[sid];
  }

  var rows = [], infantsSeen = {};
  logRows.forEach(function (r) {
    var sid = _qiTrim(r[1]);
    if (!sid) return;
    if (!reg[sid]) { leftOut.ordersWithoutRegistryRow++; return; }
    if (reg[sid].erased) { leftOut.erasedInfantOrders++; return; }
    var inf = infantOf(sid), admitKey = inf.admitKey;
    infantsSeen[sid] = inf.fields;
    var out = {};
    Object.keys(inf.fields).forEach(function (k) { out[k] = inf.fields[k]; });
    out.entry = entryCode(r[25]);
    out.revision_of = entryCode(r[36]);
    out.revisionNumber = _qiNum(r[35]);
    out.day = _qiDays(_qiDayKey(r[0]), admitKey);
    ["dol", "weight", "fluid", "gir", "pro", "kcal", "na", "k", "ca", "p", "enVolPerKg"].forEach(function (k, i) { out[k] = _qiNum(r[2 + i]); });
    out.route = _qiShortCode(r[13], inf.names);
    out.status = _qiShortCode(r[14], inf.names);
    out.staff = staffCode(r[15]);
    ["suppMTV", "suppVitD_IU", "suppCa_mg", "suppCaType", "suppPO4_mmol", "suppPO4Type", "suppFe_mg", "suppFeType"].forEach(function (k, i) {
      out[k] = _qiShortCode(r[16 + i], inf.names);
    });
    ["route", "status", "suppMTV", "suppVitD_IU", "suppCa_mg", "suppCaType", "suppPO4_mmol", "suppPO4Type", "suppFe_mg", "suppFeType"].forEach(function (k) {
      if (out[k] === QI_REDACTED) _qiCount(counts.redacted, k);
    });
    out.ioInput = _qiNum(r[28]);
    out.ioOutput = _qiNum(r[29]);
    out.drainContent = _qiNum(r[30]);
    out.constants_v = cmap[_qiTrim(r[31])] || "";
    var lm = _qiDayTime(r[26], admitKey), pub = _qiDayTime(r[33], admitKey), sup = _qiDayTime(r[37], admitKey);
    out.last_modified_day = lm[0]; out.last_modified_time = lm[1];
    out.last_modified_by = staffCode(r[27]);
    out.published_day = pub[0]; out.published_time = pub[1];
    out.published_by = staffCode(r[34]);
    out.superseded_day = sup[0]; out.superseded_time = sup[1];
    out.calc = _qiCalc(r[24], cmap, inf.names, counts);
    out.print = _qiPrint(r[38], cmap, admitKey, inf.names, counts);
    rows.push(out);
  });

  var hits = _qiScan(rows, originals);
  if (Object.keys(hits).length) {
    return { error: "QI export: the identifier scan found identifiers; nothing written", code: "IdentifierFound", hits: hits };
  }

  _logAuditStrict("qiExport", "", _qiActor(p));
  var values = [QI_HEADERS.slice()].concat(rows.map(function (o) { return QI_HEADERS.map(function (h) { return o[h]; }); }));
  // A leading ' keeps every string as text: "08:15" stays text, not a time,
  // "1/2" not a date, and nothing becomes a formula. Sheets drops the ' itself.
  values = values.map(function (row) { return row.map(function (v) { return typeof v === "string" && v !== "" ? "'" + v : v; }); });
  _qiWriteTab(src.ss, values);

  var infants = Object.keys(infantsSeen).map(function (k) { return infantsSeen[k]; });
  return {
    ok: true, project: p, tab: QI_EXPORT_TAB, rows: rows.length, infants: infants.length,
    leftOut: leftOut, redacted: counts.redacted, droppedCalcKeys: counts.droppedCalcKeys,
    unreadableJson: counts.unreadableJson, kReport: _qiKReport(infants),
    note: "Pseudonymized, not anonymous: the project key re-identifies every row. Personal data under PDPA."
  };
}
// Cleared and rewritten whole, then trimmed to exactly its rows and columns
// (the 10 M-cell workbook cap, as for Audit_Log).
function _qiWriteTab(ss, values) {
  var sh = ss.getSheetByName(QI_EXPORT_TAB) || ss.insertSheet(QI_EXPORT_TAB);
  sh.clearContents();
  var nr = values.length, nc = values[0].length;
  var mr = sh.getMaxRows(), mc = sh.getMaxColumns();
  if (mc < nc) sh.insertColumnsAfter(mc, nc - mc);
  else if (mc > nc) sh.deleteColumns(nc + 1, mc - nc);
  if (mr < nr) sh.insertRowsAfter(mr, nr - mr);
  sh.getRange(1, 1, nr, nc).setValues(values);
  if (mr > nr) sh.deleteRows(nr + 1, mr - nr);
}

// An erasure or a session delete clears the tab, so the infant's rows do not
// wait for the next export (Vera on c3db40f). Best effort, after the erasure:
// the erasure must not fail over this tab. Copies already downloaded are
// outside the Sheet; the erasure procedure has to reach them (BACKLOG).
var QI_CLEARED_NOTE = "Cleared after a PDPA erasure or a session delete: run exportQi() again.";
function _qiClearExportTab() {
  try {
    var sh = _book().getSheetByName(QI_EXPORT_TAB);
    if (!sh) return;
    sh.clearContents();
    sh.getRange(1, 1, 1, 1).setValues([[QI_CLEARED_NOTE]]);
  } catch (e) { Logger.log("QI_Export not cleared after an erasure: " + e.message); }
}

// An admin re-identification request: the sessionId behind a research ID of
// one project. Audited before it answers; a miss is audited too. An erased
// infant is never matched, since no export carries its orders. The editor's
// Run shows the log, not the return value, so the log points to the answer in
// Audit_Log rather than holding it: a sessionId issued before 2026-09-27 carries
// the infant's initials, and the execution log is readable by every editor.
function lookupResearchId(researchId, project) {
  try {
    var p = _qiProject(project);
    if (!p) return { error: QI_PROJECT_MSG };
    var id = _qiTrim(researchId);
    if (!QI_RESEARCH_ID_RE.test(id)) return { error: "researchId must be R- and 12 lower-case hex characters" };
    var secret = _qiSecret(p);
    if (!secret) return { error: "No QI export key for " + p };
    var pat = _qiSourceTabs().pat;
    var rows = _qiTabRows(pat, 2);
    for (var i = 0; i < rows.length; i++) {
      var sid = _qiTrim(rows[i][0]);
      if (!sid || _isPdpaErased(rows[i])) continue;
      if ("R-" + _qiHmacHex(secret, "patient", sid).slice(0, 12) === id) {
        _logAuditStrict("qiReidentify", sid, _qiActor(p));
        Logger.log("lookupResearchId " + id + " (" + p + "): match found; the sessionId is in the newest qiReidentify row of Audit_Log.");
        return { ok: true, sessionId: sid };
      }
    }
    _logAuditStrict("qiReidentifyMiss", "", _qiActor(p));
    Logger.log("lookupResearchId " + id + " (" + p + "): no match");
    return { error: "No registered infant has this research ID in project " + p };
  } catch (e) {
    Logger.log("lookupResearchId stopped: " + e.message);
    return { error: e.message, code: e.neofeedCode || "" };
  }
}

// ── Help requests (Pp, 2026-10-05) ─────────────────────────────
// Staff ask the Valhalla team for help from the user menu (ขอความช่วยเหลือ),
// and this mails the request to the team. The team's Gmail forwards anything
// whose subject carries HELP_SUBJECT_TAG to Praew's inbox, where a daily
// Claude task reads and summarises it. The tag is load-bearing: change it only
// together with that Gmail filter.
//
// The mail goes out as whoever cut the deployment (executeAs USER_DEPLOYING).
// The manifest therefore needs the script.send_mail scope, and the first
// deploy after this needs that account to approve it once. Until then MailApp
// throws and staff see MailFailed ("try again"); nothing else is affected.
//
// No patient identifiers, by design: the form asks for none, and the client
// attaches only the page, the app version, the browser and the time, never
// the patient on screen. The detail is free text, so this is asked for, not
// enforced. Pinned by test/verify-help-request-backend.cjs.
//
// One picture may come with it (Pp, 2026-10-09: "ให้แนบรูปที่ครอปไว้ ได้ด้วย"),
// a screenshot the sender has cropped. The form asks them to cut out names,
// beds and HN first, and shows what will go. Like the detail, that is asked
// for, not enforced: the reminder at the foot of the mail covers the picture
// too. The app re-encodes every picture as a JPEG of at most 1600 px, which
// also drops its EXIF (location, device). Here it must still decode to a
// JPEG, by its first bytes, and stay under HELP_IMAGE_MAX_BYTES.
var HELP_REQUEST_TO_DEFAULT = "valhalla.team.th@gmail.com";
var HELP_SUBJECT_TAG = "[NeoFeed help]";
var HELP_CATEGORIES = { bug: "ใช้งานไม่ได้", numbers: "ตัวเลขดูแปลก", feature: "อยากได้ฟีเจอร์", other: "อื่น ๆ" };
var HELP_DETAIL_MAX = 2000;
var HELP_RATE_MAX = 5;              // requests per person …
var HELP_RATE_WINDOW_MS = 3600000;  // … per rolling hour
var HELP_IMAGE_MAX_BYTES = 1500000; // mirrors app.jsx HELP_IMAGE_MAX_BYTES

// Script Property HELP_REQUEST_TO moves the recipient without a code change.
function _helpRecipient() {
  try {
    var v = String(PropertiesService.getScriptProperties().getProperty("HELP_REQUEST_TO") || "").trim();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return v;
  } catch (e) { /* unreadable: the default */ }
  return HELP_REQUEST_TO_DEFAULT;
}
// One line of client-supplied context: no control characters at all, so it
// cannot start a new line in the mail; capped; "-" when absent.
function _helpLine(v, max) {
  if (typeof v !== "string") return "-";
  var s = v.replace(/[\u0000-\u001f\u007f]/g, " ").trim();
  return s ? s.slice(0, max) : "-";
}
function _helpRateKey(email) { return "helprl_" + String(email).toLowerCase(); }
// Send times inside the window. A cache failure reads as none: the limit is
// there to stop a stuck button flooding the team, not to stand between staff
// and help, so it fails open.
function _helpRecentSends(email, now) {
  try {
    var arr = _parseJson(CacheService.getScriptCache().get(_helpRateKey(email)), []);
    if (!Array.isArray(arr)) return [];
    return arr.filter(function (t) { return typeof t === "number" && now - t < HELP_RATE_WINDOW_MS; });
  } catch (e) {
    Logger.log("help rate limit read failed, allowing: " + e.message);
    return [];
  }
}
function _helpRecordSend(email, sends) {
  try {
    CacheService.getScriptCache().put(_helpRateKey(email), JSON.stringify(sends), Math.ceil(HELP_RATE_WINDOW_MS / 1000));
  } catch (e) { Logger.log("help rate limit write failed: " + e.message); }
}

// The optional picture: { none: true }, { bytes } or a BadRequest.
// Checked before the rate limit, so a refused picture costs nothing.
function _helpImage(img) {
  if (img === undefined || img === null) return { none: true };
  var bad = { error: "รูปที่แนบใช้ไม่ได้ — ลบรูปแล้วแนบใหม่อีกครั้ง", code: "BadRequest" };
  if (typeof img !== "object" || Array.isArray(img) || img.mimeType !== "image/jpeg") return bad;
  var data = typeof img.data === "string" ? img.data : "";
  // Length first, so an oversized string is refused before the regex reads it.
  if (data.length > Math.ceil(HELP_IMAGE_MAX_BYTES / 3) * 4) {
    return { error: "รูปใหญ่เกินไป — ครอปให้เล็กลงแล้วแนบใหม่", code: "BadRequest" };
  }
  if (!data || !/^[A-Za-z0-9+\/]+={0,2}$/.test(data)) return bad;
  var bytes;
  try { bytes = Utilities.base64Decode(data); } catch (e) { return bad; }
  if (bytes.length > HELP_IMAGE_MAX_BYTES) {
    return { error: "รูปใหญ่เกินไป — ครอปให้เล็กลงแล้วแนบใหม่", code: "BadRequest" };
  }
  // A JPEG starts FF D8 FF. Anything else is not mailed, whatever it claims.
  if (bytes.length < 4 || (bytes[0] & 0xff) !== 0xff || (bytes[1] & 0xff) !== 0xd8 || (bytes[2] & 0xff) !== 0xff) return bad;
  return { bytes: bytes };
}

function sendHelpRequest(body, user) {
  var category = typeof body.category === "string" &&
    Object.prototype.hasOwnProperty.call(HELP_CATEGORIES, body.category) ? body.category : "";
  if (!category) return { error: "เลือกประเภทของเรื่องก่อนส่ง", code: "BadRequest" };
  // The detail is the one multi-line field: newlines and tabs stay, every
  // other control character goes.
  var detail = typeof body.detail === "string"
    ? body.detail.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim()
    : "";
  if (!detail) return { error: "เขียนรายละเอียดก่อนส่ง", code: "BadRequest" };
  if (detail.length > HELP_DETAIL_MAX) {
    return { error: "รายละเอียดยาวเกิน " + HELP_DETAIL_MAX + " ตัวอักษร — ตัดให้สั้นลงแล้วส่งอีกครั้ง", code: "BadRequest" };
  }

  var image = _helpImage(body.image);
  if (image.error) return image;

  var now = Date.now();
  var sends = _helpRecentSends(user.email, now);
  if (sends.length >= HELP_RATE_MAX) {
    return { error: "ส่งไปแล้ว " + HELP_RATE_MAX + " เรื่องในชั่วโมงที่ผ่านมา — รอสักพักแล้วค่อยส่งเรื่องถัดไป", code: "RateLimited" };
  }

  var ctx = body.context && typeof body.context === "object" && !Array.isArray(body.context) ? body.context : {};
  var label = HELP_CATEGORIES[category];
  var text = [
    "มีคำขอความช่วยเหลือจาก NeoFeed",
    "",
    "ประเภท: " + label,
    "ผู้ส่ง: " + _helpLine(user.name, 100) + " <" + user.email + "> (" + user.role + ")",
    "เวลา: " + new Date(now + WARD_UTC_OFFSET_MIN * 60000).toISOString().slice(0, 16).replace("T", " ") + " (Asia/Bangkok)",
    "",
    "รายละเอียด:",
    detail,
    "",
    "แอปแนบมาให้",
    "หน้า: " + _helpLine(ctx.view, 40),
    "version: " + _helpLine(ctx.appVersion, 200),
    "browser: " + _helpLine(ctx.userAgent, 300),
    "เวลาในเครื่อง: " + _helpLine(ctx.clientTime, 40),
    "รูปแนบ: " + (image.none ? "ไม่มี" : "1 รูป (" + Math.max(1, Math.round(image.bytes.length / 1024)) + " KB)"),
    "",
    "ฟอร์มนี้ขอไม่ให้ใส่ HN หรือชื่อผู้ป่วย ถ้าอีเมลนี้หรือรูปที่แนบมีข้อมูลที่ระบุตัวผู้ป่วย ให้ลบส่วนนั้นก่อน forward ต่อ",
    "ตอบกลับอีเมลนี้ จะถึงผู้ส่งโดยตรง",
  ].join("\n");

  var mail = { to: _helpRecipient(), subject: HELP_SUBJECT_TAG + " " + label, body: text,
    name: "NeoFeed", replyTo: user.email };
  if (!image.none) {
    var stamp = new Date(now + WARD_UTC_OFFSET_MIN * 60000).toISOString().slice(0, 16).replace(/[-:]/g, "").replace("T", "-");
    mail.attachments = [Utilities.newBlob(image.bytes, "image/jpeg", "neofeed-help-" + stamp + ".jpg")];
  }
  try {
    MailApp.sendEmail(mail);
  } catch (e) {
    // The raw message (a missing scope, a spent quota) is for the script log,
    // not the ward.
    Logger.log("sendHelpRequest: MailApp failed: " + e.message);
    return { error: "ส่งเรื่องไม่สำเร็จ — ลองใหม่อีกครั้ง ถ้ายังไม่ได้ ให้อีเมลหาทีมที่ " + HELP_REQUEST_TO_DEFAULT,
      code: "MailFailed", retryable: true };
  }
  sends.push(now);
  _helpRecordSend(user.email, sends);
  logAudit("helpRequest", "", user.email);
  return { ok: true };
}

// Run once from the Apps Script editor, signed in as the deploying account,
// after the deploy that adds the script.send_mail scope (REFERENCE.md §
// Backend). Calling MailApp raises the consent screen; it sends nothing.
function authorizeHelpMail() {
  var left = MailApp.getRemainingDailyQuota();
  Logger.log("MailApp authorised: " + left + " recipients left today");
  return left;
}

// ── Product metric M1: weekly active users ─────────────────────
// NeoFeed had no metrics at all until 2026-08-21. The data was already here —
// Audit_Log has recorded `readRegistry` with an actor email on every
// getActivePatients since the PDPA work — so this is a READ, not new
// instrumentation. Definition and rationale: `PRD.md` § 6.
// Pinned by `test/verify-usage-metrics.cjs`.
//
// 🔴 Two rules, both enforced by that harness rather than left to good manners:
//
//  1. DISTINCT actorEmail PER WEEK, NEVER ROW COUNTS. Since `syncFromGAS`
//     started firing on tab focus, Audit_Log gains a row per user per minute.
//     A row count measures how long a tab was left open. One nurse with the
//     app open all week is ONE weekly active user.
//  2. NO EMAIL LEAVES THIS FUNCTION. Audit_Log exists for PDPA Section 39
//     accountability and holds staff email; the lawful basis for holding it is
//     accountability, not analytics. Counts only — never a per-actor
//     breakdown, not even hashed. A number that could be used to ask "why is
//     this nurse's count low" is personnel monitoring under a different legal
//     basis, and needs a conversation with the ward before it exists.

// Asia/Bangkok, which has had no DST since 1976 — a fixed offset is correct
// here, not a simplification.
var WARD_UTC_OFFSET_MIN = 7 * 60;

// ISO-8601 week key ("2026-W34") for an instant, cut in WARD-LOCAL time.
// Bucketing in UTC would file a Monday 06:00 ward round (= Sunday 23:00 UTC)
// under the previous week and quietly move part of every week into the one
// before it. Accepts a Date, an epoch number, or a string, because Sheets
// coerces a date-looking column and getValues() returns Date objects for some
// rows and strings for others *in the same column*. Returns null if unparseable.
function _isoWeekKeyLocal_(value) {
  var d = _sheetInstant_(value);
  if (!d) return null;
  var t = new Date(d.getTime() + WARD_UTC_OFFSET_MIN * 60000);
  var dt = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()));
  var dayNum = dt.getUTCDay() || 7;              // Mon = 1 … Sun = 7
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);   // the Thursday of this week
  var yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  var week = Math.ceil((((dt - yearStart) / 86400000) + 1) / 7);
  // The year comes off the Thursday, not the original date — that is what makes
  // 29 Dec 2025 fall in 2026-W01 rather than a 2025 week.
  return dt.getUTCFullYear() + "-W" + (week < 10 ? "0" + week : String(week));
}
// A ts cell as a Date: a Date, an epoch number or a string. null if unparseable.
function _sheetInstant_(value) {
  var d;
  if (value instanceof Date) d = value;
  else if (typeof value === "number") d = new Date(value);
  else {
    var s = String(value == null ? "" : value).trim();
    if (!s) return null;
    d = new Date(s);
  }
  return d && !isNaN(d.getTime()) ? d : null;
}

// Pure: takes Audit_Log rows exactly as getDataRange().getValues() returns them
// (row 0 is the header) and returns aggregate counts. No sheet access, no I/O,
// no email in the result.
// Failed sign-ins are not use. Since 2026-09-17 (review SEC-B15) Audit_Log also
// records loginFail/lockout rows, whose actorEmail is whatever address was
// TYPED — an unknown or attacker-chosen string. Counting those would let one
// person with a wordlist inflate "weekly active users" without bound.
// The QI export's rows (exportQi and the rest, run from the editor) are not use either.
var NON_USAGE_AUDIT_ACTIONS = { loginFail: true, lockout: true,
  qiKeyCreated: true, qiExport: true, qiReidentify: true, qiReidentifyMiss: true };
function usageMetrics(rows) {
  var out = { weeks: [], totalDistinctUsers: 0, rowsScanned: 0, rowsSkipped: 0, triggerRows: 0 };
  if (!rows || !rows.length) return out;

  var byWeek = {};      // weekKey -> { emails: {}, events: n }
  var allEmails = {};   // local only — never returned

  for (var i = 1; i < rows.length; i++) {
    var r = rows[i] || [];
    out.rowsScanned++;
    if (NON_USAGE_AUDIT_ACTIONS[String(r[1] == null ? "" : r[1]).trim()] === true) { out.rowsSkipped++; continue; }
    // A time trigger (actor "trigger:...", e.g. the MyBreastmilk push) is not a user. It has its
    // own count, triggerRows, apart from rowsSkipped (the non-usage actions above, and rows with
    // no actor or no usable timestamp).
    if (String(r[3] == null ? "" : r[3]).trim().toLowerCase().indexOf("trigger:") === 0) { out.triggerRows++; continue; }
    var email = String(r[3] == null ? "" : r[3]).trim().toLowerCase();
    var wk = _isoWeekKeyLocal_(r[0]);
    // A row with no actor cannot be attributed, and a row with no usable
    // timestamp cannot be placed in a week. Counted as skipped rather than
    // dropped silently, so a sheet going wrong is visible in the output.
    if (!email || !wk) { out.rowsSkipped++; continue; }
    if (!byWeek[wk]) byWeek[wk] = { emails: {}, events: 0 };
    byWeek[wk].emails[email] = true;
    byWeek[wk].events++;
    allEmails[email] = true;
  }

  var keys = Object.keys(byWeek).sort();   // "2026-W01" sorts correctly as text
  for (var k = 0; k < keys.length; k++) {
    out.weeks.push({
      week: keys[k],
      activeUsers: Object.keys(byWeek[keys[k]].emails).length,
      events: byWeek[keys[k]].events
    });
  }
  // Across the whole range, not the sum of the weekly counts — one person
  // active in four weeks is one human, not four.
  out.totalDistinctUsers = Object.keys(allEmails).length;
  return out;
}

// Thin reader. Safe to run straight from the Apps Script editor for a
// one-off number — it needs no redeploy, because it is not on the doPost path.
function getUsageMetrics() {
  return usageMetrics(getSheetAudit().getDataRange().getValues());
}

// ── Product metric NF-02: completed calculations per ward per week ──────────
// One Usage_Log row per completed calculation, so Pp can see week by week
// whether each ward still uses NeoFeed: a falling count means a ward went back
// to paper (Pp's apply list, 2026-10-27). Pinned by test/verify-usage-log.cjs.
// The Admin page charts the last 12 weeks through the admin-only doPost action
// getUsageWeekly (Pp, 2026-10-28); a Sheet chart: REFERENCE.md § Backend (GAS).
//
// A completed calculation is a TPN/EN order that reaches "submitted" for the
// first time: a new order saved as submitted (logDailyNutrition), or a draft
// saved again as submitted (updateDailyNutrition). The save decides this under
// the script lock from what it reads, so a request fired twice writes one row:
// the second create is DuplicateDate, the second promotion finds the order
// already submitted. Not counted: a draft, an edit of a submitted order, the
// Submit lock, a revision, a print (it needs that saved order first, and a
// reprint is not a new calculation), a sync, a nursing I/O entry, and the
// quick calc, which sends nothing to this backend.
//
// Usage_Log (A–D): ts | week | ward | type
//   ts    the save's instant, ISO UTC, as in Audit_Log;
//   week  its ISO week cut in ward time ("2026-W44"), as text, so a Sheets
//         pivot or QUERY groups by it with no date formula. Readers here
//         recompute the week from ts and do not trust this column;
//   ward  a ward key of the ward table (NICU | SCN) or other: the ward list
//         the infant is on at the save (patientWard in data.js), never the bed;
//   type  TPN | EN | NPO | other: the order's route family.
// 🔴 No patient field, ever: no sessionId, entryId, bed, name, weight or date
// of birth, and not the saver's email. No row points at an infant, so erasure
// (pseudonymizePatient, deletePatient) has nothing here to reach. NF-31 (per-
// user counts, not built) would add a column E holding a salted SHA-256 of the
// signed-in email, never the email itself, after widening the tab (it is
// trimmed to 4 columns); the readers below already ignore any column past D.
// PRD.md § 6 constraint 2 (no per-staff figure) would have to change first.
//
// Written after the save has released the script lock, so no other save waits
// on it, and it never fails a save: any error is swallowed and noted in the
// execution log.
var USAGE_HEADERS = ["ts", "week", "ward", "type"];
var USAGE_WIDTH = USAGE_HEADERS.length; // 4, A–D
var USAGE_WARDS = WARD_KEYS.concat(["other"]);   // ["NICU", "SCN", "other"] today
var USAGE_TYPES = ["TPN", "EN", "NPO", "other"];

// Created on the first completed calculation, never by a read, and trimmed to
// its 4 columns like Audit_Log and Nursing_Log (the 10 M-cell workbook cap).
function getSheetUsage() {
  var ss = _book();
  var sh = ss.getSheetByName("Usage_Log");
  if (!sh) {
    sh = ss.insertSheet("Usage_Log");
    sh.appendRow(USAGE_HEADERS.slice());
    try {
      var extra = sh.getMaxColumns() - USAGE_WIDTH;
      if (extra > 0) sh.deleteColumns(USAGE_WIDTH + 1, extra);
    } catch (e) { Logger.log("Usage_Log column trim skipped: " + e.message); }
  }
  return sh;
}

// Mirrors wardGroup() in data.js: the ward of the bed's run, so the iso rooms
// are NICU's, and no bed or a free-text bed is "other". _normBed mirrors
// normalizeBed().
function _usageWardGroup(bed) {
  var m = _normBed(bed).match(WARD_BED_WORD_RE);
  if (!m) return "other";
  return _wardBedRun(m[1]).ward;
}
// Mirrors patientWard() in data.js: the bed's ward or, while an infant is
// parked mid-move, the ward of the last bed in bedHistory. A change to either
// rule moves both; test/verify-usage-log.cjs § 2 compares them.
function _usageWardOf(currentBed, bedHistory) {
  if (_normBed(currentBed)) return _usageWardGroup(currentBed);
  var h = Array.isArray(bedHistory) ? bedHistory : [];
  for (var i = h.length - 1; i >= 0; i--) {
    var b = _normBed(h[i] && h[i].bed);
    if (b) return _usageWardGroup(b);
  }
  return "other";
}
// Column A finds the infant, then K (currentBed) to P (bedHistory) of that one
// row. Only the ward leaves this function.
function _usageWardFor(sessionId) {
  var pat = getSheetPat();
  var lastRow = pat.getLastRow();
  if (lastRow < 2 || pat.getMaxColumns() < 16) return "other";
  var ids = pat.getRange(2, 1, lastRow - 1, 1).getValues();
  var sid = String(sessionId);
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) !== sid) continue;
    var kToP = pat.getRange(i + 2, 11, 1, 6).getValues()[0];
    return _usageWardOf(kToP[0], _parseJson(kToP[5], []));
  }
  return "other";
}
// The route calculator.jsx saves: "TPN central", "TPN peripheral" or "TPN"
// for a bag, "Enteral only", "NPO". Anything else came from a direct POST.
function _usageTypeOf(route) {
  var r = String(route == null ? "" : route).trim();
  if (/^TPN( |$)/.test(r)) return "TPN";
  if (r === "Enteral only") return "EN";
  if (r === "NPO") return "NPO";
  return "other";
}
function _recordUsage(sessionId, route) {
  try {
    var now = new Date();
    var ward = _usageWardFor(sessionId);
    var type = _usageTypeOf(route);
    getSheetUsage().appendRow([_sheetSafe(now.toISOString()), _sheetSafe(_isoWeekKeyLocal_(now)),
      _sheetSafe(ward), _sheetSafe(type)]);
  } catch (e) {
    Logger.log("Usage_Log row not written (NF-02): " + e.message);
  }
}

// Pure: Usage_Log rows exactly as getDataRange().getValues() returns them (row
// 0 is the header) → completed calculations per ISO week in ward time, per
// ward and type. Every ward and type is present in every week, and the weeks
// run without a gap from the first row's week to the week of `now` (or the
// last row's, if later): a week with no row reads 0. That zero is the signal,
// a ward back on paper, so it must never be a missing point. A ward or type
// not on the lists counts under "other"; a row with no usable ts is skipped
// and counted in rowsSkipped.
// `span` (the Admin page asks for USAGE_ADMIN_WEEKS) keeps only the last
// `span` weeks, ending at the week of `now`: they start at the first row's
// week when that is later, so the weeks before the deploy are not drawn as
// zeros, and they are all 0 when every row is older, which is a ward that
// stopped. A row after `now` is then left out.
function usageWeekly(rows, now, span) {
  var out = { weeks: [], wards: USAGE_WARDS.slice(), types: USAGE_TYPES.slice(), rowsScanned: 0, rowsSkipped: 0 };
  var counts = {};   // Monday -> "ward|type" -> n
  var first = null, last = null;
  for (var i = 1; i < (rows ? rows.length : 0); i++) {
    var r = rows[i] || [];
    out.rowsScanned++;
    var monday = _wardWeekMonday_(r[0]);
    if (!monday) { out.rowsSkipped++; continue; }
    var key = _usageListed(USAGE_WARDS, r[2]) + "|" + _usageListed(USAGE_TYPES, r[3]);
    if (!counts[monday]) counts[monday] = {};
    counts[monday][key] = (counts[monday][key] || 0) + 1;
    if (!first || monday < first) first = monday;
    if (!last || monday > last) last = monday;
  }
  if (!first) return out;
  var nowMonday = now == null ? null : _wardWeekMonday_(now);
  if (span > 0 && nowMonday) {
    last = nowMonday;
    var floor = _addDaysKey_(nowMonday, -7 * (span - 1));
    if (first < floor) first = floor;
  } else if (nowMonday && nowMonday > last) {
    last = nowMonday;
  }
  for (var m = first; m <= last; m = _addDaysKey_(m, 7)) {
    // Noon on that Monday in Bangkok is 05:00 UTC, well inside the week.
    var week = { week: _isoWeekKeyLocal_(m + "T05:00:00Z"), weekStart: m, total: 0, byWard: {} };
    for (var w = 0; w < USAGE_WARDS.length; w++) {
      var cell = { total: 0 };
      for (var t = 0; t < USAGE_TYPES.length; t++) {
        var n = (counts[m] && counts[m][USAGE_WARDS[w] + "|" + USAGE_TYPES[t]]) || 0;
        cell[USAGE_TYPES[t]] = n;
        cell.total += n;
      }
      week.byWard[USAGE_WARDS[w]] = cell;
      week.total += cell.total;
    }
    out.weeks.push(week);
  }
  return out;
}
function _usageListed(list, value) {
  var v = String(value == null ? "" : value).trim();
  return list.indexOf(v) >= 0 ? v : "other";
}
// The Monday (YYYY-MM-DD, ward time) of the week an instant falls in, or null.
function _wardWeekMonday_(value) {
  var d = _sheetInstant_(value);
  if (!d) return null;
  var t = new Date(d.getTime() + WARD_UTC_OFFSET_MIN * 60000);
  var back = (t.getUTCDay() || 7) - 1;
  return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() - back)).toISOString().slice(0, 10);
}
function _addDaysKey_(key, days) {
  return new Date(Date.parse(key + "T00:00:00Z") + days * 86400000).toISOString().slice(0, 10);
}

// The one reader of the tab, for the editor and for the Admin page. It only
// reads: before the first completed calculation there is no tab, and this
// does not make one.
var USAGE_ADMIN_WEEKS = 12;
function _usageWeeklyFromTab(now, span) {
  var sh = _book().getSheetByName("Usage_Log");
  return usageWeekly(sh ? sh.getDataRange().getValues() : [], now, span);
}
// Run from the Apps Script editor (Run ▸ getUsageWeekly): every week since the
// first row, as an object and as a table in the execution log. The doPost
// action of the same name (admin only) serves the Admin page's last
// USAGE_ADMIN_WEEKS weeks from the same reader.
function getUsageWeekly() {
  var out = _usageWeeklyFromTab(new Date());
  Logger.log(_usageWeeklyTable(out));
  return out;
}
function _usageWeeklyTable(out) {
  if (!out.weeks.length) return "NF-02: no completed calculation recorded yet (Usage_Log has no rows).";
  var col = function (v, width) { v = String(v); while (v.length < width) v = " " + v; return v; };
  // One column per usage ward, the first set 7 wide off the date, the rest 6.
  var wardCols = function (cell) {
    return USAGE_WARDS.map(function (wd, i) { return col(cell(wd), i === 0 ? 7 : 6); }).join("");
  };
  var lines = ["NF-02 completed calculations per week (weeks start Monday, Bangkok time)",
    "week      Monday" + "    " + wardCols(function (wd) { return wd; }) + " total    TPN    EN   NPO type?"];
  out.weeks.forEach(function (wk) {
    var byType = USAGE_TYPES.map(function (ty) {
      return USAGE_WARDS.reduce(function (s, wd) { return s + wk.byWard[wd][ty]; }, 0);
    });
    lines.push(wk.week + "  " + wk.weekStart + wardCols(function (wd) { return wk.byWard[wd].total; }) +
      col(wk.total, 6) + col(byType[0], 7) + col(byType[1], 6) + col(byType[2], 6) + col(byType[3], 6));
  });
  return lines.join("\n");
}

// ── Calculation check: the backend works out a submitted order's totals too ─
// Pp, 2026-12-30: until now the figures of an order were the ones the app sent, and nothing here
// could tell a tampered or stale one. After a submitted order is saved, _calcCheck computes it again
// from its own inputs (calcInput) with the app's calculation (_orderCalc, generated from data.js) and
// writes one Calc_Check_Log row. It only records: no order is refused, changed or answered
// differently. Refusing one is Pp's decision, after these rows have been read.
//
// Checked: a new order saved as submitted, a draft Submitted, and a new version of a submitted order.
// Not checked: a draft, and a save that keeps the stored order (I/O alone, Current weight alone, the
// Submit lock), whose figures were checked when they were first saved.
//
// Compared: the nine totals (Daily_Log E–M), the TPN room's sticker figures (AM) as printed, and the
// weights: `weight` against calcInput.curWtG, and tpnWtG against the box it was typed in, or never
// below Current weight when none was. Not compared: the stops (calcInput.stops), the front sheet's
// printedFigures, the route, and the birth weight behind an automatic TPN calc. weight.
// Rounding: the totals are sent unrounded and both sides run the same code, so only floating-point
// noise is let through (CALC_CHECK_TOLERANCE). Sticker figures are text and must be equal.
//
// Calc_Check_Log (A–E): day | constantsVersion | result | count | fields
//   day               the ward date of the check, no time of day;
//   constantsVersion  the app's, when it has a version's shape, else "other";
//   result            same | differs | input (an input is missing or not a number) | version (the
//                     app and this backend hold different constants, so nothing is compared) |
//                     error (the calculation failed);
//   count, fields     how many fields, and their names from the fixed lists below.
// 🔴 No patient detail, ever: no sessionId, entryId, ward, bed, time, staff email or figure, and no text the
// client wrote. "same" rows are kept so the differing ones have a denominator.
//
// It runs after the save has released the script lock and every failure is swallowed, so it cannot lose
// or change an order. It does run before the reply, which waits for it. It stops when the request is
// CALC_CHECK_LATEST_MS old, before it computes and again before it writes, 30 s short of the app's
// limit; only the one row written to the Sheet has no limit of its own, as with Usage_Log.
// Off: run calcCheckOff() in the editor, or set the Script Property CALC_CHECK to "off"; no redeploy.
// Reading it: calcCheckReport(). REFERENCE.md § The backend's own calculation; pinned by
// test/verify-calc-check-1230.cjs.
var CALC_CHECK_TAB = "Calc_Check_Log";
var CALC_CHECK_HEADERS = ["day", "constantsVersion", "result", "count", "fields"];
var CALC_CHECK_RESULTS = ["same", "differs", "input", "version", "error"];
var CALC_CHECK_TOLERANCE = 1e-6;     // of the larger figure, and never under 1e-6
var CALC_CHECK_LATEST_MS = 15000;
var CALC_CHECK_TOTALS = ["fluid", "gir", "pro", "kcal", "na", "k", "ca", "p", "enVolPerKg"];
// The calcInput numbers the calculation reads. The app sends every one on every save
// (calculator.jsx normalizeCalcInput), so a missing one is recorded, never filled in.
var CALC_CHECK_INPUTS = ["tpnWtG", "curWtG", "tpnWtOverrideG", "fluidTargetPerKg", "otherIV_mL", "drug_mL",
  "totalTPN_mL", "deadVol_mL", "dexPct", "aaPerKg", "lipidPerKg", "naCl", "naAcet", "glycophosP", "kCl", "k2hpo4",
  "mgPerKg", "caPerKg", "extraP_mg_kg", "enVol", "enFreq", "enVol2", "enFreq2", "znPerKg", "heparinUmL"];
var CALC_CHECK_FLAGS = ["isMEN", "inclSoluvit", "inclPeditrace", "inclAddamel"];

// On unless CALC_CHECK is "off". Never throws: a Properties outage reads as off.
function _calcCheckEnabled() {
  try {
    return String(PropertiesService.getScriptProperties().getProperty("CALC_CHECK") || "").trim().toLowerCase() !== "off";
  } catch (e) {
    return false;
  }
}

// What the calculation makes of an order's inputs: { totals, sticker }. Pure.
function _recomputeOrder(ci, dol) {
  var engine = _orderCalc();
  var order = Object.assign({}, ci, { wtKg: ci.tpnWtG / 1000, aaStockKey: ci.aaProduct, enFeeds: engine.orderFeeds(ci, false) });
  var calc = engine.computeOrder(order);
  return {
    totals: engine.orderTotalsOf(calc),
    sticker: engine.stickerFigures(Object.assign({}, ci, { calc: calc, dol: dol, orderDate: "", critOverride: null })),
  };
}

// The check itself: { result, fields }. Pure, and `entry` is only read.
function _calcCheckOf(entry) {
  var ci = entry && entry.calcInput && typeof entry.calcInput === "object" ? entry.calcInput : {};
  var version = String((entry && entry.constantsVersion) || "");
  if (version !== _orderCalc().CONSTANTS_VERSION) return { result: "version", fields: [] };

  var isNum = function (v) { return typeof v === "number" && isFinite(v); };
  var missing = CALC_CHECK_INPUTS.filter(function (k) { return !isNum(ci[k]) || (k === "tpnWtG" && !(ci[k] > 0)); })
    .concat(CALC_CHECK_FLAGS.filter(function (k) { return typeof ci[k] !== "boolean"; }))
    .concat(["aaProduct", "enType", "enType2"].filter(function (k) { return typeof ci[k] !== "string"; }));
  if (missing.length) return { result: "input", fields: missing };

  var near = function (a, b) {
    return isNum(a) && isNum(b) && Math.abs(a - b) <= CALC_CHECK_TOLERANCE * Math.max(1, Math.abs(a), Math.abs(b));
  };
  var mine = _recomputeOrder(ci, entry.dol);
  var fields = CALC_CHECK_TOTALS.filter(function (k) { return !near(entry[k], mine.totals[k]); });
  if (!near(entry.weight, ci.curWtG)) fields.push("weight");
  if (ci.tpnWtOverrideG > 0 ? !near(ci.tpnWtG, ci.tpnWtOverrideG) : ci.tpnWtG < ci.curWtG) fields.push("tpnWtG");
  fields = fields.concat(_stickerDiffs(entry.printJson, mine.sticker));
  return { result: fields.length ? "differs" : "same", fields: fields };
}
// The sticker figures that differ, by their fixed paths (PRINT_JSON_*). A sticker on one side only
// is one field, "sticker".
function _stickerDiffs(sent, mine) {
  sent = sent && typeof sent === "object" ? sent : null;
  if (!sent && !mine) return [];
  if (!sent || !mine) return ["sticker"];
  var out = [];
  var compare = function (a, b, keys, prefix) {
    keys.forEach(function (k) { if (!a || !b || a[k] !== b[k]) out.push(prefix + k); });
  };
  compare(sent, mine, PRINT_JSON_TOP_FIGURES, "sticker.");
  compare(sent.stockMl, mine.stockMl, PRINT_JSON_STOCK_KEYS, "sticker.stockMl.");
  compare(sent.delivered, mine.delivered, PRINT_JSON_DELIVERED_FIGURES, "sticker.delivered.");
  compare((sent.delivered || {}).aminoAcidG, mine.delivered.aminoAcidG, PRINT_JSON_AMINO_KEYS, "sticker.delivered.aminoAcidG.");
  return out;
}

// Called by doPost once an order is saved and the lock is released. `tm` is the request's _timer().
// Nothing it finds or fails to do reaches the reply.
function _calcCheck(entry, tm) {
  try {
    if (!entry || !_calcCheckEnabled()) return;
    var late = function () {
      if (tm.total() <= CALC_CHECK_LATEST_MS) return false;
      Logger.log("Calc_Check_Log: skipped, the request was already slow");
      return true;
    };
    if (late()) return;
    var out;
    try { out = _calcCheckOf(entry); } catch (e) { out = { result: "error", fields: [] }; }
    if (late()) return;
    var version = String(entry.constantsVersion || "");
    getSheetCalcCheck().appendRow([_wardDateKey(), /^\d{4}-\d{2}-\d{2}\.\d{1,3}$/.test(version) ? version : "other",
      out.result, out.fields.length, out.fields.join(" ")]);
  } catch (e) {
    // A fixed line: an error message here could quote what the order held.
    Logger.log("Calc_Check_Log: row not written");
  }
}
// Created on the first check and trimmed to its columns, as Usage_Log is.
function getSheetCalcCheck() {
  var ss = _book();
  var sh = ss.getSheetByName(CALC_CHECK_TAB);
  if (!sh) {
    sh = ss.insertSheet(CALC_CHECK_TAB);
    sh.appendRow(CALC_CHECK_HEADERS.slice());
    try {
      var extra = sh.getMaxColumns() - CALC_CHECK_HEADERS.length;
      if (extra > 0) sh.deleteColumns(CALC_CHECK_HEADERS.length + 1, extra);
    } catch (e) { Logger.log("Calc_Check_Log: column trim skipped"); }
  }
  return sh;
}

// ── Run from the Apps Script editor ──
function calcCheckOff() { PropertiesService.getScriptProperties().setProperty("CALC_CHECK", "off"); return calcCheckReport(); }
function calcCheckOn() { PropertiesService.getScriptProperties().deleteProperty("CALC_CHECK"); return calcCheckReport(); }
// The counts so far, and one made-up order computed here, which shows that the calculation runs on
// Apps Script and how long it takes. Reads the tab and never makes it.
function calcCheckReport() {
  var sh = _book().getSheetByName(CALC_CHECK_TAB);
  var out = calcCheckSummary(sh ? sh.getDataRange().getValues() : []);
  out.on = _calcCheckEnabled();
  out.selfTest = _calcCheckSelfTest();
  var pairs = function (counts) {
    return Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; })
      .map(function (k) { return k + " " + counts[k]; }).join(", ") || "none";
  };
  Logger.log(["Calculation check: " + (out.on ? "on" : "off") + ". Self-test: " + out.selfTest,
    "Orders checked: " + out.checked + (out.checked ? " (" + out.from + " to " + out.to + ")" : "")]
    .concat(Object.keys(out.versions).sort().map(function (v) { return "  " + v + ": " + pairs(out.versions[v]); }))
    .concat(["Differing fields: " + pairs(out.fields), "Missing inputs: " + pairs(out.inputs)]).join("\n"));
  return out;
}
// Pure: the tab's rows (row 0 is the header) → counts by version and result, and by field.
function calcCheckSummary(rows) {
  var out = { checked: 0, from: "", to: "", versions: {}, fields: {}, inputs: {} };
  for (var i = 1; i < (rows ? rows.length : 0); i++) {
    var r = rows[i] || [];
    var result = String(r[2] || "");
    if (CALC_CHECK_RESULTS.indexOf(result) < 0) continue;
    var day = _wardDateKey(r[0]);
    out.checked++;
    if (day && (!out.from || day < out.from)) out.from = day;
    if (day > out.to) out.to = day;
    var byResult = out.versions[String(r[1])] || (out.versions[String(r[1])] = {});
    byResult[result] = (byResult[result] || 0) + 1;
    var names = result === "differs" ? out.fields : result === "input" ? out.inputs : null;
    if (names) String(r[4] || "").split(" ").filter(Boolean).forEach(function (f) { names[f] = (names[f] || 0) + 1; });
  }
  return out;
}
// 1 kg, 120 mL of dextrose 10 %: 12 g a day, a GIR of 8.33 mg/kg/min.
function _calcCheckSelfTest() {
  try {
    var ci = { aaProduct: "aminoven10", enType: "BM_20", enType2: "BM_20", route: "central" };
    CALC_CHECK_INPUTS.forEach(function (k) { ci[k] = 0; });
    CALC_CHECK_FLAGS.forEach(function (k) { ci[k] = false; });
    ci.tpnWtG = ci.curWtG = 1000; ci.totalTPN_mL = 120; ci.dexPct = 10;
    var t0 = Date.now(), made = _recomputeOrder(ci, 5);
    return Math.abs(made.totals.gir - 12000 / 1440) < 0.01 && made.sticker ? "passed in " + (Date.now() - t0) + " ms" : "FAILED: wrong figures";
  } catch (e) { return "FAILED: the calculation did not run"; }
}

// ── QI: when each day's TPN orders reach the TPN room (Pp, 2026-11-18) ──────
// Pp, 2026-11-18: "งาน QI อยากดูเรื่องตั้งแต่การซับมิตครั้งสุดท้ายของวันว่าเป็นเวลาเท่าไหร่".
// Every Submit is already on record: since release #201 (2026-10-29, 18:34 ICT)
// Submit locks the row and stamps `published` (AH), and a change after it is a
// new revision row, the old one kept with `supersededAt` (AL). Nothing new is
// stored per order. This adds one summary tab, QI_SubmitTimes, rebuilt in full
// from Daily_Log on every run, so a run never adds to stale numbers.
//
// Pp chose, 2026-11-18: a tab in the Sheet, refreshed every night, admin only
// (the Sheet's owner), with the TPN room's cut-off at 14:00. Nothing here is
// reachable from doPost: qiSubmitTimesRefresh() runs from the editor and
// qiSubmitTimesNightly() from a time-driven trigger added by hand
// (REFERENCE.md § QI: submit times). The tab holds no patient field: a date, a
// ward, counts and times of day.
//
// One order = one infant's TPN order for one date: the current row (no AL) whose
// route (N) starts "TPN", as the TPN room's page counts them. Its submit time is
// the AH of the row that signed it (_orderSignerWalk: an I/O-only revision, a
// nurse's or a doctor's, is not a new version), so the tab and the TPN room's
// "Submit" column read one time for one order. The day is the order's own date
// (A, ward time); a submit after that midnight reads "HH:MM (+1)".
var QI_SUBMIT_TAB = "QI_SubmitTimes";
var QI_SUBMIT_CUTOFF = "14:00";      // Pp, 2026-11-18: the TPN room's cut-off
// The first whole day on which every Submit locked its order and a change was a
// new row: release #201 went live at 18:34 ICT on 2026-10-29.
var QI_SUBMIT_FROM = "2026-10-30";
// The whole-unit row ("ALL") counts these wards, every ward of the ward table:
// the TPN room makes them all. An order filed under "other" (no bed, or a
// free-text bed) gets its own row on a day it has one, outside ALL, so nothing
// is hidden and nothing test-like is added in.
// สก.'s wards (a `group`) are left out: the indicators and their "ALL" were set up for the newborn unit.
var QI_SUBMIT_WARDS = WARD_TABLE.wards.filter(function (w) { return !w.group; }).map(function (w) { return w.key; });   // ["NICU", "SCN"] today
var QI_SUBMIT_HEADERS = ["date", "weekday", "ward", "tpn_orders", "first_submit", "last_submit", "last_submit_min",
  "median_submit", "after_cutoff", "cutoff", "revised", "next_day", "drafts", "no_time", "updated_at",
  // Pp, 2026-12-12 (QI analysis plan, decisions 8.9 and 8.10): appended after
  // updated_at, so a reader of the first 15 columns reads what it read before.
  "admit_day_timed", "admit_day_after_cutoff", "last_submit_min_excl_admit",
  "next_day_revised", "next_day_late", "prev_day"];
var QI_SUBMIT_WIDTH = QI_SUBMIT_HEADERS.length;   // 21, A–U
var QI_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
var QI_DAY_MS = 86400000;

// "HH:MM" -> milliseconds after midnight, or null.
function _qiClockMs(hhmm) {
  var m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(hhmm == null ? "" : hhmm).trim());
  return m ? (Number(m[1]) * 60 + Number(m[2])) * 60000 : null;
}
// Milliseconds after the ward midnight that starts `dateKey` -> "HH:MM", with
// " (+1)" (or " (-1)") when it falls on another day. Seconds are dropped, never
// rounded up, so 13:59:59 reads 13:59 and is before a 14:00 cut-off.
function _qiClockText(offMs) {
  var day = Math.floor(offMs / QI_DAY_MS);
  var min = Math.floor((offMs - day * QI_DAY_MS) / 60000);
  var pad = function (n) { return (n < 10 ? "0" : "") + n; };
  return pad(Math.floor(min / 60)) + ":" + pad(min % 60) + (day === 0 ? "" : " (" + (day > 0 ? "+" : "") + day + ")");
}
// The ward midnight that starts `dateKey`, as epoch milliseconds.
function _qiMidnightMs(dateKey) {
  return Date.parse(dateKey + "T00:00:00Z") - WARD_UTC_OFFSET_MIN * 60000;
}
// The ward an infant was in at moment `ms`, from Patient_Registry K
// (currentBed) and P (bedHistory, append-only hops { bed, date, at }, the bed
// LEFT). The bed held at `ms` is the bed of the first hop made after it; with
// none, the current bed, or while parked the last bed left (patientWard). A hop
// with no `at` is taken as made at the end of its `date`. Wards as
// _usageWardGroup: a ward of the ward table (NICU with its iso rooms, SCN) or other.
function _qiWardAt(patRow, ms) {
  var hops = _parseJson(patRow && patRow[15], []);
  hops = Array.isArray(hops) ? hops : [];
  for (var i = 0; i < hops.length; i++) {
    var h = hops[i] || {};
    var left = _sheetInstant_(h.at);
    var leftMs = left ? left.getTime()
      : (/^\d{4}-\d{2}-\d{2}$/.test(String(h.date || "")) ? _qiMidnightMs(String(h.date)) + QI_DAY_MS : null);
    if (leftMs != null && leftMs > ms && _normBed(h.bed)) return _usageWardGroup(h.bed);
  }
  return _usageWardOf(patRow && patRow[10], hops);
}

// One ward-day's tally inside qiSubmitDays. offs and firsts hold every timed
// order (ms after the day's midnight); admitOffs and otherOffs split offs by
// whether the order is dated the infant's admission day.
function _qiEmptyCell() {
  return { offs: [], firsts: [], revised: 0, drafts: 0, noTime: 0,
    admitOffs: [], otherOffs: [], nextRevised: 0, nextLate: 0, prevDay: 0 };
}

// Pure: Daily_Log and Patient_Registry rows exactly as getValues() returns them
// (row 0 the header; Daily_Log A–AM: the walk compares AM, the sticker figures,
// as pharmacyOrders does) -> the tab's rows,
// one per day from `opts.from` to `opts.to` and per ward: "ALL" (QI_SUBMIT_WARDS
// together), then each of those wards, then "other" only on a day it has an
// order. A day with no order still has its rows, reading 0 and blank times, so a
// gap is never a missing point. `opts`: from, to ("YYYY-MM-DD", ward time;
// `to` defaults to the day before `now`), cutoff ("HH:MM"), now (a Date).
// Columns (QI_SUBMIT_HEADERS):
//   tpn_orders       submitted TPN orders dated that day (drafts not counted)
//   first_submit     the earliest Submit of any of them, any version
//   last_submit      the latest Submit of the version the TPN room makes
//   last_submit_min  the same, in minutes after that day's midnight (for a chart)
//   median_submit    the median of those Submits (the mean of the middle two)
//   after_cutoff     orders whose final version came after the cut-off, by the
//                    minute shown (14:01 is after 14:00; 14:00:59 is not)
//   cutoff           the cut-off used
//   revised          orders the TPN room got a later version of (orderRev > 1)
//   next_day         orders whose final version came after midnight
//   drafts           TPN orders of that day still a draft when the tab was built
//   no_time          submitted orders with no Submit stamp (a lock that failed)
//   updated_at       when the tab was built
// Pp, 2026-12-12: a late admission forces an order after the cut-off that is
// not a process failure, so T3 and T4 leave admission-day orders out and report
// how many there were. The admission day is the record's Admit date
// (Patient_Registry H), not DOL 1; a blank H is never an admission day. A
// readmission reuses the record, so its day counts as an ordinary day. These
// count timed orders only (a Submit stamp), in the same ward row as after_cutoff:
//   admit_day_timed            timed orders dated the infant's admission day
//   admit_day_after_cutoff     those of them after the cut-off (the same test)
//   last_submit_min_excl_admit last_submit_min without them; blank when the
//                              day has no other timed order
// Why a submit time crosses midnight (counts only; next_day = the first two):
//   next_day_revised  final version after midnight, first Submit before it
//   next_day_late     first Submit already after midnight
//   prev_day          final Submit before the order's own date began
// An infant whose record was erased (PDPA) is left out, as exportQi does.
function qiSubmitDays(logRows, patRows, opts) {
  opts = opts || {};
  var now = opts.now instanceof Date ? opts.now : new Date();
  var from = String(opts.from || QI_SUBMIT_FROM);
  var to = String(opts.to || _addDaysKey_(_wardDateKey(now), -1));
  var cutoff = opts.cutoff == null ? QI_SUBMIT_CUTOFF : String(opts.cutoff);
  var cutoffMs = _qiClockMs(cutoff);
  if (cutoffMs == null) throw new Error("cutoff must be HH:MM, 00:00 to 23:59");
  var out = { rows: [], orders: 0, skippedErased: 0, skippedNoPatient: 0 };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || to < from) return out;

  var pat = {};
  for (var i = 1; i < (patRows ? patRows.length : 0); i++) {
    var sid = String((patRows[i] || [])[0] || "");
    if (sid) pat[sid] = patRows[i];
  }
  var rows = (logRows || []).slice(1);
  var byEntryId = {};
  for (var b = 0; b < rows.length; b++) byEntryId[String(rows[b][25] || "")] = rows[b];
  var instantMs = function (v) { var d = _sheetInstant_(v); return d ? d.getTime() : null; };

  var cells = {};   // date -> ward -> bucket
  var bucket = function (date, ward) {
    if (!cells[date]) cells[date] = {};
    if (!cells[date][ward]) cells[date][ward] = _qiEmptyCell();
    return cells[date][ward];
  };
  var add = function (date, ward, fn) {
    fn(bucket(date, ward));
    if (QI_SUBMIT_WARDS.indexOf(ward) >= 0) fn(bucket(date, "ALL"));
  };

  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    if (row[37]) continue;                                   // superseded by a later revision
    if (!/^TPN/.test(String(row[13] || ""))) continue;       // the TPN room's orders only
    if (_isTrialOrder(row)) continue;                        // … which never include a trial
    var date = _wardDateKey(row[0]);
    if (!date || date < from || date > to) continue;
    var p = pat[String(row[1] || "")];
    if (!p) { out.skippedNoPatient++; continue; }
    if (_isPdpaErased(p)) { out.skippedErased++; continue; }
    var midnight = _qiMidnightMs(date);
    if (String(row[14] || "").trim().toLowerCase() === "draft") {
      var dMs = instantMs(row[26]);
      add(date, _qiWardAt(p, dMs == null ? midnight + QI_DAY_MS - 1 : dMs), function (c) { c.drafts++; });
      continue;
    }
    out.orders++;
    var signer = _orderSignerWalk(row, byEntryId).row;
    var finalMs = instantMs(signer[33]);
    if (finalMs == null) {
      var lmMs = instantMs(row[26]);
      add(date, _qiWardAt(p, lmMs == null ? midnight + QI_DAY_MS - 1 : lmMs), function (c) { c.noTime++; });
      continue;
    }
    // The first Submit of any version: every row back along AK.
    var firstMs = finalMs, cur = row;
    for (var hops = 0; hops < 50 && cur && !_isTrialOrder(cur); hops++) {
      var pub = instantMs(cur[33]);
      if (pub != null && pub < firstMs) firstMs = pub;
      cur = byEntryId[String(cur[36] || "")];
    }
    // The revision the TPN room has, as pharmacyOrders reads it.
    var rev = _numSafe((_parseJson(row[24], {}) || {}).orderRev, 0) || _numSafe(signer[35], 1);
    var off = finalMs - midnight, firstOff = firstMs - midnight;
    // The admission day, read as getPatients reads H (Sheets may hand back a Date).
    var admitDay = String(_fmtDate(p[7]) || "").trim();
    var isAdmitDay = admitDay !== "" && admitDay === date;
    add(date, _qiWardAt(p, finalMs), function (c) {
      c.offs.push(off);
      c.firsts.push(firstOff);
      if (rev > 1) c.revised++;
      (isAdmitDay ? c.admitOffs : c.otherOffs).push(off);
      if (off >= QI_DAY_MS) { if (firstOff < QI_DAY_MS) c.nextRevised++; else c.nextLate++; }
      if (off < 0) c.prevDay++;
    });
  }

  var updated = now.toISOString();
  // By the minute shown: 14:00:59 reads "14:00" and is not after a 14:00 cut-off.
  var afterCutoff = function (x) { return Math.floor(x / 60000) * 60000 > cutoffMs; };
  for (var day = from; day <= to; day = _addDaysKey_(day, 1)) {
    var wd = QI_WEEKDAYS[new Date(day + "T00:00:00Z").getUTCDay()];
    var wards = ["ALL"].concat(QI_SUBMIT_WARDS);
    if (cells[day] && cells[day].other) wards.push("other");
    for (var w = 0; w < wards.length; w++) {
      var c = (cells[day] && cells[day][wards[w]]) || _qiEmptyCell();
      var offs = c.offs.slice().sort(function (x, y) { return x - y; });
      var n = offs.length;
      var median = n ? (n % 2 ? offs[(n - 1) / 2] : Math.floor((offs[n / 2 - 1] + offs[n / 2]) / 2)) : null;
      var last = n ? offs[n - 1] : null;
      var first = c.firsts.length ? Math.min.apply(null, c.firsts) : null;
      out.rows.push([day, wd, wards[w], n + c.noTime,
        first == null ? "" : _qiClockText(first),
        last == null ? "" : _qiClockText(last),
        last == null ? "" : Math.floor(last / 60000),
        median == null ? "" : _qiClockText(median),
        offs.filter(afterCutoff).length,
        cutoff, c.revised,
        offs.filter(function (x) { return x >= QI_DAY_MS; }).length,
        c.drafts, c.noTime, updated,
        c.admitOffs.length,
        c.admitOffs.filter(afterCutoff).length,
        c.otherOffs.length ? Math.floor(Math.max.apply(null, c.otherOffs) / 60000) : "",
        c.nextRevised, c.nextLate, c.prevDay]);
    }
  }
  return out;
}

// Rebuilds QI_SubmitTimes from Daily_Log: clears the tab and writes every day
// from QI_SUBMIT_FROM to yesterday (ward time). Run ▸ qiSubmitTimesRefresh from
// the editor whenever; the nightly trigger calls the same. `cutoff` ("HH:MM")
// overrides QI_SUBMIT_CUTOFF for one run. It reads two tabs and writes only its
// own, takes no lock (a save landing mid-read is read right by the next run),
// and creates its tab on the first run. Logs counts only.
// Daily_Log is read at full width, AM included (Vera, 2026-11-18): a revision
// that differs from the one before only in its sticker figures is a new version
// to the TPN room (_sameStoredFigures reads AM), so without AM the walk would go
// past it and read an older Submit than the room's page shows.
function qiSubmitTimesRefresh(cutoff) {
  var ss = _book();
  var patSheet = getSheetPat(ss), logSheet = getSheetLog(ss);
  _pharmacySchemaNow(patSheet, "Patient_Registry");
  _pharmacySchemaNow(logSheet, "Daily_Log");
  var lastRow = logSheet.getLastRow();
  var width = Math.min(LOG_WIDTH, logSheet.getMaxColumns());
  var logRows = lastRow < 1 ? [] : logSheet.getRange(1, 1, lastRow, width).getValues();
  var out = qiSubmitDays(logRows, patSheet.getDataRange().getValues(), { now: new Date(), cutoff: cutoff });
  var sh = ss.getSheetByName(QI_SUBMIT_TAB);
  if (!sh) {
    sh = ss.insertSheet(QI_SUBMIT_TAB);
    try {
      var extra = sh.getMaxColumns() - QI_SUBMIT_WIDTH;
      if (extra > 0) sh.deleteColumns(QI_SUBMIT_WIDTH + 1, extra);
    } catch (e) { Logger.log("QI_SubmitTimes column trim skipped: " + e.message); }
  }
  // A tab built before 2026-12-12 was trimmed to 15 columns: widen it before
  // anything is cleared, so the write fits, and a widen that fails leaves last
  // night's tab as it was.
  var maxCols = sh.getMaxColumns();
  if (maxCols < QI_SUBMIT_WIDTH) sh.insertColumnsAfter(maxCols, QI_SUBMIT_WIDTH - maxCols);
  var values = [QI_SUBMIT_HEADERS.slice()].concat(out.rows);
  // Grow the grid before anything is cleared (Vera, 2026-11-18): a new tab has
  // 1000 rows, about 330 days at three rows a day, and a write past the grid
  // throws. Grown first, so the write fits, and a grow that fails leaves last
  // night's tab as it was.
  var maxRows = sh.getMaxRows();
  if (maxRows < values.length) sh.insertRowsAfter(maxRows, values.length - maxRows);
  sh.clearContents();
  var range = sh.getRange(1, 1, values.length, QI_SUBMIT_WIDTH);
  // Plain text, so the Sheet never turns "09:10 (+1)" or a date into something
  // else; the count columns and both minute columns stay numbers, for a chart.
  range.setNumberFormat("@");
  if (values.length > 1) {
    [4, 7, 9, 11, 12, 13, 14, 16, 17, 18, 19, 20, 21].forEach(function (col) {
      sh.getRange(2, col, values.length - 1, 1).setNumberFormat("0");
    });
  }
  range.setValues(values);
  Logger.log("QI_SubmitTimes: " + out.rows.length + " rows, " + out.orders + " submitted TPN orders, "
    + out.skippedErased + " erased and " + out.skippedNoPatient + " without a registry row left out.");
  return { ok: true, rows: out.rows.length, orders: out.orders, skippedErased: out.skippedErased,
    skippedNoPatient: out.skippedNoPatient };
}
// The time-driven trigger's function (Triggers ▸ Add trigger, Day timer). A
// failure throws, so Apps Script mails the trigger's owner.
function qiSubmitTimesNightly() {
  return qiSubmitTimesRefresh();
}

// ── QI: the unit's TPN orders per finished week, as totals (Pp, 2026-12-24) ──
// Pp, 2026-12-24: the totals as a draft, hidden when they come from fewer than
// 5 infants, with no ward split. One tab, QI_WeeklyTotals, for the whole unit
// (the wards of QI_SUBMIT_WARDS together, as QI_SubmitTimes' "ALL" row):
//   kind "week"   one row per week, Monday to Sunday: infants, orders, late
//                 (after the cut-off) and revised
//   kind "block"  four rows per 28 days, one per band of day of life: the
//                 mean of Daily_Log's kcal (H) and pro (G) columns
// An order is counted as qiSubmitDays counts it: the current row whose route
// starts "TPN", not a draft, of an infant with a registry row that is not
// erased, in a ward of the ward table at the moment of Submit.
//
// Three rules keep counts that come from 1 to 4 infants out of the tab. They
// do not cover a shown row whose infants are all alike: 5 infants, 5 orders
// and 5 late says each of the five had one order and it was late.
//  1. A row from fewer than QI_WEEKLY_MIN_INFANTS infants is hidden: "yes" in
//     `hidden` and every figure blank. A period with no order is hidden too.
//     What is kept back is the row's figures. That it has fewer than 5 infants
//     is what "hidden" says, and the shown week rows of the same 28 days can
//     narrow that (16 infants in a week over four hidden bands is 4 in each,
//     when every infant has an order with energy and protein).
//  2. Inside a shown row, a count that comes from 1 to 4 infants is blank, and
//     so is a count that leaves 1 to 4 infants behind it (orders minus late is
//     the orders on time). 0 is shown. This covers each count and the
//     differences that are themselves a count of orders. `late` and `revised`
//     overlap, so their difference in general counts no set of orders and is
//     not tested; where it does (revised 0, or late equal to orders) it equals
//     a count that is.
//  3. A finished period is written once and never again. The run only adds
//     the periods the tab does not hold yet; it never clears or rewrites a row.
//     Totals rebuilt after an erasure, a late revision or a discharge would
//     differ from the earlier ones by one infant, and the two subtracted would
//     show that infant. So a later change in Daily_Log does not reach a
//     written row, and an erasure does not lower one (REFERENCE.md § QI: weekly
//     totals has what that leaves open).
//
// Admission-day orders (Pp, 2026-12-12, as in QI_SubmitTimes): a late admission
// forces an order after the cut-off that is not a process failure, so `late`
// counts only timed orders not dated the infant's admission day (Patient_Registry
// H), and `late_of` is how many of those there were. `late_of` is blank when
// it comes from 1 to 4 infants, or when the orders outside it (admission-day
// ones and ones with no Submit stamp) do, since `orders` minus `late_of` is
// their count. `late` is blank too when `orders` minus `late` comes from 1 to 4.
//
// A period is written once it has been over for QI_WEEKLY_SETTLE_DAYS whole
// days, so a version sent after midnight on its last day is in.
// Nothing here is reachable from doPost: qiWeeklyTotalsRefresh() runs from the
// editor (REFERENCE.md § QI: weekly totals). The tab holds no patient field.
var QI_WEEKLY_TAB = "QI_WeeklyTotals";
var QI_WEEKLY_MIN_INFANTS = 5;       // Pp, 2026-12-24
// The first Monday on or after QI_SUBMIT_FROM: weeks and 28-day blocks are
// both counted from it, so a block is always four whole weeks of the tab.
var QI_WEEKLY_FROM = "2026-11-02";
var QI_WEEKLY_SETTLE_DAYS = 2;
var QI_WEEKLY_BLOCK_DAYS = 28;
var QI_WEEKLY_BANDS = [["DOL 1-3", 1, 3], ["DOL 4-7", 4, 7], ["DOL 8-14", 8, 14], ["DOL 15+", 15, Infinity]];
var QI_WEEKLY_HEADERS = ["kind", "from", "to", "group", "hidden", "infants", "orders", "late", "late_of", "late_pct",
  "revised", "kcal_mean", "protein_mean", "min_infants", "cutoff", "frozen_at"];
var QI_WEEKLY_WIDTH = QI_WEEKLY_HEADERS.length;   // 16, A–P

function _qiWeeklyCell() {
  return { ids: {}, orders: 0, late: 0, lateOf: 0, lateIds: {}, lateNot: {}, outIds: {},
    revised: 0, revIds: {}, revNot: {}, kcal: [], pro: [] };
}
function _qiWeeklyMean(list) {
  var sum = 0;
  for (var i = 0; i < list.length; i++) sum += list[i];
  return list.length ? Math.round(sum / list.length * 10) / 10 : "";
}

// Pure: Daily_Log and Patient_Registry rows exactly as getValues() returns them
// (row 0 the header; Daily_Log A–AM, as qiSubmitDays) -> { rows, leftOut }.
// `rows`: one array per QI_WEEKLY_HEADERS, every week from `opts.from` that ends
// on or before `opts.through`, then every 28-day block that does. `opts`: from
// (a Monday, default QI_WEEKLY_FROM), through ("YYYY-MM-DD", ward time; default
// QI_WEEKLY_SETTLE_DAYS + 1 days before `now`), minInfants, cutoff ("HH:MM"),
// now (a Date). `leftOut` counts, by reason, the TPN orders in those weeks that
// this build leaves out of every row, and in noNutrition the ones of a finished
// 28-day block that it counts in their week but leaves out of the means. It is for the run's log and is never
// written to the tab.
function qiWeeklyTotals(logRows, patRows, opts) {
  opts = opts || {};
  var now = opts.now instanceof Date ? opts.now : new Date();
  var k = opts.minInfants == null ? QI_WEEKLY_MIN_INFANTS : Number(opts.minInfants);
  if (!isFinite(k)) throw new Error("minInfants must be a number");
  var cutoff = opts.cutoff == null ? QI_SUBMIT_CUTOFF : String(opts.cutoff);
  var cutoffMs = _qiClockMs(cutoff);
  if (cutoffMs == null) throw new Error("cutoff must be HH:MM, 00:00 to 23:59");
  var from = String(opts.from || QI_WEEKLY_FROM);
  var through = String(opts.through || _addDaysKey_(_wardDateKey(now), -(QI_WEEKLY_SETTLE_DAYS + 1)));
  var out = { rows: [], leftOut: { noRegistryRow: 0, erased: 0, drafts: 0, otherWard: 0, noNutrition: 0 } };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(through)) return out;
  if (new Date(from + "T00:00:00Z").getUTCDay() !== 1) throw new Error("from must be a Monday");

  var weeks = [], blocks = [];
  for (var w = from; _addDaysKey_(w, 6) <= through; w = _addDaysKey_(w, 7)) weeks.push(_qiWeeklyCell());
  for (var b = from; _addDaysKey_(b, QI_WEEKLY_BLOCK_DAYS - 1) <= through; b = _addDaysKey_(b, QI_WEEKLY_BLOCK_DAYS)) {
    blocks.push(QI_WEEKLY_BANDS.map(_qiWeeklyCell));
  }
  if (!weeks.length) return out;
  var last = _addDaysKey_(from, 7 * weeks.length - 1);
  var fromMs = Date.parse(from + "T00:00:00Z");

  var pat = {};
  for (var i = 1; i < (patRows ? patRows.length : 0); i++) {
    var id = String((patRows[i] || [])[0] || "");
    if (id) pat[id] = patRows[i];
  }
  var rows = (logRows || []).slice(1);
  var byEntryId = {};
  for (var e = 0; e < rows.length; e++) byEntryId[String(rows[e][25] || "")] = rows[e];
  var instantMs = function (v) { var d = _sheetInstant_(v); return d ? d.getTime() : null; };

  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    if (row[37]) continue;                                   // superseded by a later revision
    if (!/^TPN/.test(String(row[13] || ""))) continue;       // the TPN room's orders only
    if (_isTrialOrder(row)) continue;                        // … which never include a trial
    var date = _wardDateKey(row[0]);
    if (!date || date < from || date > last) continue;
    var sid = String(row[1] || "");
    var p = pat[sid];
    if (!p) { out.leftOut.noRegistryRow++; continue; }
    if (_isPdpaErased(p)) { out.leftOut.erased++; continue; }
    if (String(row[14] || "").trim().toLowerCase() === "draft") { out.leftOut.drafts++; continue; }
    var midnight = _qiMidnightMs(date);
    var signer = _orderSignerWalk(row, byEntryId).row;
    var finalMs = instantMs(signer[33]);
    var seenMs = finalMs == null ? instantMs(row[26]) : finalMs;
    var ward = _qiWardAt(p, seenMs == null ? midnight + QI_DAY_MS - 1 : seenMs);
    if (QI_SUBMIT_WARDS.indexOf(ward) < 0) { out.leftOut.otherWard++; continue; }

    var day = Math.round((Date.parse(date + "T00:00:00Z") - fromMs) / QI_DAY_MS);
    var c = weeks[Math.floor(day / 7)];
    var timed = finalMs != null;
    var admitDay = String(_fmtDate(p[7]) || "").trim();
    var isAdmitDay = admitDay !== "" && admitDay === date;
    // By the minute shown, as QI_SubmitTimes' after_cutoff.
    var late = timed && Math.floor((finalMs - midnight) / 60000) * 60000 > cutoffMs;
    var rev = _numSafe((_parseJson(row[24], {}) || {}).orderRev, 0) || _numSafe(signer[35], 1);
    c.ids[sid] = 1; c.orders++;
    if (timed && !isAdmitDay) {
      c.lateOf++;
      if (late) { c.late++; c.lateIds[sid] = 1; } else c.lateNot[sid] = 1;
    } else c.outIds[sid] = 1;
    if (timed && rev > 1) { c.revised++; c.revIds[sid] = 1; } else c.revNot[sid] = 1;

    var bands = blocks[Math.floor(day / QI_WEEKLY_BLOCK_DAYS)];
    if (!bands) continue;                                    // its block is not over yet
    var dol = Number(row[2]), kcal = Number(row[7]), pro = Number(row[6]);
    if (row[7] === "" || row[6] === "" || row[7] == null || row[6] == null
        || !isFinite(kcal) || !isFinite(pro) || !isFinite(dol) || kcal <= 0 || pro < 0 || dol < 1) {
      out.leftOut.noNutrition++;
      continue;
    }
    // The first band whose last day is not before `dol`, so a day of life
    // that is not a whole number still falls in one band.
    for (var q = 0; q < QI_WEEKLY_BANDS.length; q++) {
      if (dol > QI_WEEKLY_BANDS[q][2]) continue;
      bands[q].ids[sid] = 1; bands[q].kcal.push(kcal); bands[q].pro.push(pro);
      break;
    }
  }

  var count = function (set) { return Object.keys(set).length; };
  var small = function (set) { var n = count(set); return n > 0 && n < k; };
  var union = function (a, b) { var u = {}, key; for (key in a) u[key] = 1; for (key in b) u[key] = 1; return u; };
  var frozenAt = now.toISOString();
  for (var wi = 0; wi < weeks.length; wi++) {
    var wk = weeks[wi], wFrom = _addDaysKey_(from, 7 * wi);
    var head = ["week", wFrom, _addDaysKey_(wFrom, 6), "ALL"];
    if (count(wk.ids) < k) {
      out.rows.push(head.concat(["yes", "", "", "", "", "", "", "", "", k, cutoff, frozenAt]));
      continue;
    }
    // Vera, 2026-12-24. `late` leaves two counts behind it: late_of minus late
    // (the orders on time) and orders minus late (those and the ones outside
    // late_of). `late_of` is a count of its own infants and leaves orders minus
    // late_of behind it.
    var lateN = small(wk.lateIds) || small(wk.lateNot) || small(union(wk.lateNot, wk.outIds)) ? "" : wk.late;
    var lateOf = small(wk.outIds) || small(union(wk.lateIds, wk.lateNot)) ? "" : wk.lateOf;
    var latePct = lateN === "" || lateOf === "" || wk.lateOf === 0 ? "" : Math.round(100 * wk.late / wk.lateOf);
    var revised = small(wk.revIds) || small(wk.revNot) ? "" : wk.revised;
    out.rows.push(head.concat(["no", count(wk.ids), wk.orders, lateN, lateOf, latePct, revised, "", "", k, cutoff, frozenAt]));
  }
  for (var bi = 0; bi < blocks.length; bi++) {
    var bFrom = _addDaysKey_(from, QI_WEEKLY_BLOCK_DAYS * bi), bTo = _addDaysKey_(bFrom, QI_WEEKLY_BLOCK_DAYS - 1);
    for (var g = 0; g < QI_WEEKLY_BANDS.length; g++) {
      var cell = blocks[bi][g], shown = count(cell.ids) >= k;
      // No infant count on a block row (cold check, 2026-12-24): a week's
      // `infants` less the shown bands' could bound a hidden band's count, and at 4 gave it.
      out.rows.push(["block", bFrom, bTo, QI_WEEKLY_BANDS[g][0], shown ? "no" : "yes", "", "", "", "", "", "",
        shown ? _qiWeeklyMean(cell.kcal) : "", shown ? _qiWeeklyMean(cell.pro) : "", k, cutoff, frozenAt]);
    }
  }
  return out;
}

// Adds to QI_WeeklyTotals the finished weeks and blocks it does not hold yet,
// from QI_WEEKLY_FROM. Run ▸ qiWeeklyTotalsRefresh from the editor. A period
// already in the tab (its kind and its `from`) is skipped whole, whatever
// Daily_Log says now: this function never clears, rewrites or deletes a row.
// A tab whose header is not QI_WEEKLY_HEADERS stops the run before anything is
// written. It reads two tabs and writes only its own, and takes no lock: run
// it from one editor window at a time, or two runs can add a week twice. Logs
// counts only.
function qiWeeklyTotalsRefresh() {
  var ss = _book();
  var patSheet = getSheetPat(ss), logSheet = getSheetLog(ss);
  _pharmacySchemaNow(patSheet, "Patient_Registry");
  _pharmacySchemaNow(logSheet, "Daily_Log");
  var sh = ss.getSheetByName(QI_WEEKLY_TAB);
  var have = [];
  var tabRows = sh ? sh.getLastRow() : 0;
  if (tabRows >= 1) {
    have = sh.getRange(1, 1, tabRows, Math.min(QI_WEEKLY_WIDTH, sh.getMaxColumns())).getValues();
    if (have[0].map(String).join("|") !== QI_WEEKLY_HEADERS.join("|")) {
      throw new Error("QI_WeeklyTotals: the tab's header is not this version's; nothing was written");
    }
  }
  var held = {};
  for (var h = 1; h < have.length; h++) {
    var f = have[h][1];
    held[String(have[h][0]) + "|" + (f instanceof Date ? _wardDateKey(f) : String(f))] = 1;
  }
  var lastRow = logSheet.getLastRow();
  var width = Math.min(LOG_WIDTH, logSheet.getMaxColumns());
  var logRows = lastRow < 1 ? [] : logSheet.getRange(1, 1, lastRow, width).getValues();
  var out = qiWeeklyTotals(logRows, patSheet.getDataRange().getValues(), { now: new Date() });
  var fresh = out.rows.filter(function (row) { return !held[row[0] + "|" + row[1]]; });

  if (!sh) {
    sh = ss.insertSheet(QI_WEEKLY_TAB);
    try {
      var extra = sh.getMaxColumns() - QI_WEEKLY_WIDTH;
      if (extra > 0) sh.deleteColumns(QI_WEEKLY_WIDTH + 1, extra);
    } catch (e) { Logger.log("QI_WeeklyTotals column trim skipped: " + e.message); }
  }
  var values = (tabRows >= 1 ? [] : [QI_WEEKLY_HEADERS.slice()]).concat(fresh);
  if (values.length) {
    var start = tabRows + 1;
    var maxRows = sh.getMaxRows();
    if (maxRows < tabRows + values.length) sh.insertRowsAfter(maxRows, tabRows + values.length - maxRows);
    var range = sh.getRange(start, 1, values.length, QI_WEEKLY_WIDTH);
    // Plain text, so the Sheet never turns a date into something else; the
    // counts stay numbers and the two means keep one decimal.
    range.setNumberFormat("@");
    [6, 7, 8, 9, 10, 11, 14].forEach(function (col) { sh.getRange(start, col, values.length, 1).setNumberFormat("0"); });
    [12, 13].forEach(function (col) { sh.getRange(start, col, values.length, 1).setNumberFormat("0.0"); });
    range.setValues(values);
  }
  var left = out.leftOut;
  Logger.log("QI_WeeklyTotals: " + fresh.length + " rows added, " + (have.length ? have.length - 1 : 0) + " kept. Left out: "
    + left.erased + " erased, " + left.noRegistryRow + " without a registry row, " + left.otherWard + " outside the wards, "
    + left.drafts + " drafts; " + left.noNutrition + " orders without energy or protein left out of the means.");
  return { ok: true, added: fresh.length, kept: have.length ? have.length - 1 : 0, leftOut: left };
}

// ── Utility ───────────────────────────────────────────────────
// Defuses Google Sheets/Excel formula injection: a cell value written via
// setValue()/setValues() that *starts* with =, +, -, or @ is interpreted as
// a formula when a human opens the sheet in the Sheets UI, not stored as
// literal text. Since name/diagnosis/route/etc. below come straight from
// client-submitted JSON (not just the app's own form — anyone with a valid
// session token can POST arbitrary field values), an entry like
// `=IMPORTXML(...)` or `=HYPERLINK(...)` could exfiltrate data or phish
// whoever next opens the spreadsheet. Prefixing with an apostrophe forces
// Sheets to treat it as plain text.
//
// 🔴 RULE (2026-09-17 review, SEC-B1/SEC-B2): EVERY string this file writes to
// a sheet goes through _sheetSafe — including values it just READ back with
// getValues(). Sheets strips the protective apostrophe on read, so a value
// that was stored safely as text comes back as the bare "=IMPORTXML(...)"
// and becomes a live formula the moment it is written again unescaped. That
// second-order path was real: revisionOf (AK) is read and rewritten by the
// draft-update path, and Audit_Log wrote sessionId raw. Write-backs use
// _sheetSafeRoundTrip, which keeps numbers/booleans/Dates as they are.
function _sheetSafe(val) {
  var s = String(val == null ? "" : val);
  return /^[=+\-@\t\r]/.test(s) ? ("'" + s) : s;
}
function _sheetSafeRoundTrip(val) {
  if (val == null) return "";
  if (typeof val === "number" || typeof val === "boolean") return val;
  if (Object.prototype.toString.call(val) === "[object Date]") return val;
  return _sheetSafe(val);
}

// Lowercase hex SHA-256. Used to derive Script Property / Cache key names from
// an email (2026-09-17 review, nits): the old "replace every non-alphanumeric
// with _" mapping made a.b@x and a_b@x share one epoch and one lockout
// counter, and put the address itself in the key name.
function _sha256Hex(value) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(value), Utilities.Charset.UTF_8);
  return raw.map(function (b) { return ("0" + (b & 0xff).toString(16)).slice(-2); }).join("");
}
function _emailKeyHash(email) {
  return _sha256Hex(String(email == null ? "" : email).trim().toLowerCase());
}

// An Error doPost may show to ANY caller as-is, with a machine-readable code.
// Only messages written here are ever marked safe; everything else thrown
// before authentication is replaced by a generic message (see doPost's catch).
// Codes are the 2026-09-17 client contract: "Busy", "SchemaMismatch" —
// retryable ones also carry retryable: true.
function _codedError(message, code, retryable) {
  var err = new Error(message);
  err.neofeedSafe = true;
  err.neofeedCode = code || "";
  err.retryable = !!retryable;
  return err;
}
function _errorBody(result) {
  var out = { error: result.error };
  if (result.code) out.code = result.code;
  if (result.entryId !== undefined) out.entryId = result.entryId;
  if (result.retryable) out.retryable = true;
  return out;
}
// Numeric columns were writing entry.p/gir/bw/etc. straight from client JSON
// with just `|| 0`/`|| ""` — a non-numeric string (e.g. "=IMPORTXML(...)")
// is truthy, so it skipped that fallback and landed in the sheet unescaped.
// Coercing through Number() means anything that isn't a real number becomes
// the fallback instead of being written verbatim.
function _numSafe(val, dflt) {
  if (dflt === undefined) dflt = "";
  if (val === "" || val == null) return dflt;
  var n = Number(val);
  return isFinite(n) ? n : dflt;
}
// A cell read back as a number, or null when it holds nothing — for columns
// where blank means "not recorded" and must stay distinguishable from 0
// (Nursing_Log). _numSafe's `|| 0` habit is exactly what that must not do.
function _numOrNull(val) {
  if (val === "" || val == null) return null;
  var n = Number(val);
  return isFinite(n) ? n : null;
}
function _parseJson(str, fallback) {
  try { if (!str) return fallback; return JSON.parse(String(str)); }
  catch (_) { return fallback; }
}
function _fmtDate(val) {
  if (!val) return "";
  if (val instanceof Date)
    return Utilities.formatDate(val, Session.getScriptTimeZone(), "yyyy-MM-dd");
  var s = String(val);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  try { return Utilities.formatDate(new Date(s), Session.getScriptTimeZone(), "yyyy-MM-dd"); }
  catch (_) { return s; }
}

// ── Sheet backup and restore drill (2026-11-15) ─────────────────
// Every record NeoFeed holds is in one spreadsheet, and a backend deploy runs
// against it with no staging. Until today the only way back was the Sheet's own
// version history, which lives inside the same file and had never been used to
// restore. This block keeps BACKUP_SLOTS backup spreadsheets and, once a night,
// copies every tab of the live book over an empty one, or else the oldest.
//
// Pp's two choices (2026-11-15):
//   • overwrite a fixed set of books, never make a new file per night. It needs
//     no Drive scope (Sheet.copyTo and SpreadsheetApp.create run on the
//     `spreadsheets` scope the manifest already has), and the number of books
//     holding patient data is fixed;
//   • 14 nights. A backup older than BACKUP_KEEP_DAYS has its tabs deleted by
//     the next run, so while the trigger runs nightly an infant erased with
//     pseudonymizePatient() leaves the listed backups in about 15 days
//     (REFERENCE.md names what can keep a name longer).
//
// What it does not cover, all in REFERENCE.md § Sheet backup and restore drill:
//   • the backup books belong to the same Google account as the live Sheet, so
//     losing that account loses both;
//   • each backup book has its own version history (File ▸ Version history),
//     which this code cannot reach: a deleted tab can be brought back from it
//     by the book's owner after the 14 days;
//   • a restore brings back whatever was erased or deleted after the backup.
//
// How it runs. Nothing here is reachable from doPost. setupSheetBackups(),
// repairSheetBackups(), sheetBackupStatus() and sheetRestoreDrill() are run
// from the Apps Script editor; backupSheetNightly() is run by a time-driven
// trigger added by hand in the editor (Triggers ▸ Add trigger). A trigger is
// not pinned to the web app's deployed version (REFERENCE.md). A failure
// throws, so Apps Script mails the trigger's owner.
//
// A slot is good only while its `at` holds a time. A run blanks `at` and saves
// that BEFORE it touches the book, and writes the time back only after the copy
// has been checked, so a run that dies half-way leaves a slot that is listed as
// empty, never one that looks whole. A drill that finds a difference leaves its
// slot listed as empty too. "Listed as empty" is about the list: such a book
// still holds what was copied into it until it is next written, and an empty
// slot is always written first.
//
// The copy holds the script lock, so no patient, order or nursing save can land
// between two tabs. Audit_Log, Usage_Log and Calc_Check_Log are appended WITHOUT that lock
// (every sync writes an audit row), so they can grow while the copy runs:
// BACKUP_APPEND_TABS are checked as "the copy has at least the rows the tab had
// when its copy began", and the drill compares the rows the copy holds.
//
// The log lines carry slot numbers, counts and ages. Never a book id (a Script
// Property) and never a cell. An error thrown from here has every book id
// taken out of its message first (_backupScrub): Google's own failure text
// names the document id, and a thrown message reaches the execution log and
// the failure mail.
var BACKUP_SLOTS = 14;
var BACKUP_KEEP_DAYS = 14;
var BACKUP_STATE_KEY = "SHEET_BACKUP_STATE";
var BACKUP_LOCK_WAIT_MS = 30000;
var BACKUP_FRESH_HOURS = 36;      // a nightly run that slipped by half a day is still fresh
var BACKUP_DRILL_DAYS = 90;       // sheetBackupStatus() asks for a drill after this long
var BACKUP_PLACEHOLDER_TAB = "_neofeed_backup_placeholder";
// The tabs the backend itself writes. Their row and column counts decide
// whether a backup is good, and their cells decide the drill. Any other tab (a
// chart Pp built by hand, with formulas that recalculate) is copied and
// compared too, but only reported.
var BACKUP_DATA_TABS = ["Staff", "Patient_Registry", "Patient_Registry_Parked", "Daily_Log", "Nursing_Log", "Audit_Log", "Usage_Log", "QI_Export", "Calc_Check_Log"];
// …of which these three are appended outside the script lock.
var BACKUP_APPEND_TABS = ["Audit_Log", "Usage_Log", "Calc_Check_Log"];

function _backupSlotLabel(i) { return (i + 1 < 10 ? "0" : "") + (i + 1); }

// A stored state that cannot be read is an error, never "no slots": treating
// it as empty would let setupSheetBackups() make 14 more books and orphan the
// 14 that hold data.
function _backupState() {
  var raw = PropertiesService.getScriptProperties().getProperty(BACKUP_STATE_KEY);
  if (raw === null || raw === undefined) return { slots: [], lastDrill: null };
  var st = null;
  try { st = JSON.parse(raw); } catch (_) { st = null; }
  if (!st || Object.prototype.toString.call(st.slots) !== "[object Array]") {
    throw new Error("The Script Property SHEET_BACKUP_STATE cannot be read. Do not run setupSheetBackups() again "
      + "(it would make new backup books and orphan the old ones). Tell Pp.");
  }
  return st;
}
function _saveBackupState(st) {
  PropertiesService.getScriptProperties().setProperty(BACKUP_STATE_KEY, JSON.stringify(st));
}

// Every book id this block knows, cut out of a message.
function _backupScrub(message) {
  var msg = String(message == null ? "" : message);
  var ids = [];
  try { ids.push(PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID")); } catch (_) { /* nothing to cut */ }
  try { _backupState().slots.forEach(function (s) { ids.push(s.id); }); } catch (_) { /* nothing to cut */ }
  // Longest first, so an id that begins with another id is cut whole.
  ids = ids.filter(function (id) { return !!id; }).map(String);
  ids.sort(function (x, y) { return y.length - x.length; });
  ids.forEach(function (id) { msg = msg.split(id).join("(book)"); });
  return msg;
}
function _backupGuarded(fn) {
  try { return fn(); } catch (e) { throw new Error(_backupScrub(e && e.message)); }
}

// A new book may not be in the live Sheet's time zone and locale, and a date
// cell read from a book in another zone is expected to come back shifted
// (neither was tested; the drill's cell compare would show it). Both
// are matched before every copy (not when the book is made: a failure there
// would leave a book no slot records).
function _backupMatchSettings(src, dest) {
  if (dest.getSpreadsheetTimeZone() !== src.getSpreadsheetTimeZone()) dest.setSpreadsheetTimeZone(src.getSpreadsheetTimeZone());
  if (dest.getSpreadsheetLocale() !== src.getSpreadsheetLocale()) dest.setSpreadsheetLocale(src.getSpreadsheetLocale());
}
function _backupNewBook(i) {
  return SpreadsheetApp.create("NeoFeed backup slot " + _backupSlotLabel(i) + " (empty)");
}

// Every slot id is checked before any book is opened or cleared: a slot that
// names the live Sheet would have every live tab deleted, and two slots that
// share a book would overwrite each other. One bad slot stops the whole run
// with nothing touched.
function _backupCheckSlots(st) {
  var live = SPREADSHEET_ID_(), seen = {};
  for (var i = 0; i < st.slots.length; i++) {
    var id = st.slots[i] && st.slots[i].id;
    var what = (typeof id !== "string" || !id) ? "has no book id" : id === live ? "points at the live Sheet"
      : seen[id] ? "shares its book with another slot" : "";
    if (what) {
      throw new Error("Sheet backup slot " + _backupSlotLabel(i) + " " + what + ". No backup book was touched. Tell Pp.");
    }
    seen[id] = true;
  }
}

// The slot's book, or null when it cannot be opened now. Nothing is
// remembered about a failure: an open may fail once and work the next night,
// and a book that opens tomorrow is used tomorrow.
function _backupOpenSlot(st, i) {
  try { return SpreadsheetApp.openById(st.slots[i].id); } catch (_) { return null; }
}

// One-time setup (Run ▸ setupSheetBackups), safe to run again: it creates only
// the backup books that are missing and never touches one that exists. The new
// books are private to the account that runs it.
function setupSheetBackups() {
  return _backupGuarded(function () {
    var lock = LockService.getScriptLock();
    lock.waitLock(BACKUP_LOCK_WAIT_MS);
    try {
      var st = _backupState();
      _backupCheckSlots(st);
      var created = 0;
      for (var i = st.slots.length; i < BACKUP_SLOTS; i++) {
        var book = _backupNewBook(i);
        st.slots.push({ id: book.getId(), at: "" });
        _saveBackupState(st);   // after each book, so a run that stops half-way orphans none
        created++;
      }
      Logger.log("sheet backup setup: " + BACKUP_SLOTS + " slots, " + created + " created now");
      return { slots: BACKUP_SLOTS, created: created };
    } finally {
      lock.releaseLock();
    }
  });
}

// Run ▸ repairSheetBackups when a nightly run reports a backup book it could
// not open. A slot is given a new empty book only when its book will not open
// AND it is not listed as holding a good backup: a good backup whose book
// failed to open once is left alone and counted in `goodButUnopened` (run it
// again later). The code cannot delete the book it replaced: if that file
// still exists in Drive or its trash, delete it there by hand (REFERENCE.md).
// It holds the script lock, so it cannot write the state while a backup runs.
function repairSheetBackups() {
  return _backupGuarded(function () {
    var lock = LockService.getScriptLock();
    lock.waitLock(BACKUP_LOCK_WAIT_MS);
    try {
      var st = _backupState();
      _backupCheckSlots(st);
      var replaced = 0, goodButUnopened = 0;
      for (var i = 0; i < st.slots.length; i++) {
        if (_backupOpenSlot(st, i)) continue;
        if (st.slots[i].at) { goodButUnopened++; continue; }
        var book = _backupNewBook(i);
        st.slots[i] = { id: book.getId(), at: "" };
        _saveBackupState(st);
        replaced++;
      }
      Logger.log("sheet backup repair: " + replaced + " slot(s) replaced, " + goodButUnopened + " good backup(s) not opened");
      return { replaced: replaced, goodButUnopened: goodButUnopened };
    } finally {
      lock.releaseLock();
    }
  });
}

// Leaves the book holding only the placeholder tab (a spreadsheet cannot have
// zero sheets), and returns that tab.
function _clearBackupBook(dest) {
  var holder = dest.getSheetByName(BACKUP_PLACEHOLDER_TAB) || dest.insertSheet(BACKUP_PLACEHOLDER_TAB);
  dest.getSheets().forEach(function (sh) {
    if (sh.getName() !== BACKUP_PLACEHOLDER_TAB) dest.deleteSheet(sh);
  });
  return holder;
}

function _backupCellsEqual(a, b) {
  var aDate = a instanceof Date, bDate = b instanceof Date;
  if (aDate || bDate) return aDate && bDate && a.getTime() === b.getTime();
  return a === b;
}

// How many cells of `dest` differ from `src`, over the larger of the two used
// ranges; a cell present on one side only counts as different. For a tab that
// is appended outside the lock, only the rows the copy holds are compared: rows
// the live tab gained since are not a fault of the copy.
function _backupTabDiff(src, dest, appendOnly) {
  var a = src.getLastRow() > 0 ? src.getDataRange().getValues() : [];
  var b = dest.getLastRow() > 0 ? dest.getDataRange().getValues() : [];
  var rows = appendOnly ? b.length : Math.max(a.length, b.length), diff = 0;
  for (var r = 0; r < rows; r++) {
    var ra = a[r] || [], rb = b[r] || [];
    var cols = Math.max(ra.length, rb.length);
    for (var c = 0; c < cols; c++) {
      var va = c < ra.length ? ra[c] : "", vb = c < rb.length ? rb[c] : "";
      if (!_backupCellsEqual(va, vb)) diff++;
    }
  }
  return diff;
}

// The header check sheetHealthReport() runs on the live book, run on a backup:
// would this copy be accepted by the column-drift guard if it became the live
// Sheet? A blank header is accepted there, so it is accepted here. The two tabs
// every NeoFeed book has must be in the copy; Nursing_Log is checked when it
// exists.
function _backupSchemaCheck(dest) {
  var out = [];
  ["Patient_Registry", "Daily_Log", "Nursing_Log"].forEach(function (tab) {
    var sh = dest.getSheetByName(tab), expected = _expectedHeaders(tab);
    if (!sh) {
      if (tab !== "Nursing_Log") out.push({ tab: tab, ok: false, mismatchedColumns: 0, missing: true });
      return;
    }
    var width = Math.min(expected.length, sh.getMaxColumns());
    var labels = width > 0 && sh.getLastRow() > 0 ? (sh.getRange(1, 1, 1, width).getValues()[0] || []) : [];
    var mismatched = 0;
    for (var c = 0; c < expected.length; c++) {
      var got = c < labels.length ? String(labels[c] == null ? "" : labels[c]).trim() : "";
      if (got && got.toLowerCase() !== expected[c].toLowerCase()) mismatched++;
    }
    out.push({ tab: tab, ok: mismatched === 0, mismatchedColumns: mismatched });
  });
  return out;
}

// One backup run. With `drill`, every cell of the copy is also compared with
// the live book before the lock is released.
function _runSheetBackup(drill) {
  var lock = LockService.getScriptLock();
  lock.waitLock(BACKUP_LOCK_WAIT_MS);
  try {
    var st = _backupState();
    if (st.slots.length < BACKUP_SLOTS) {
      throw new Error("Sheet backup is not set up: run setupSheetBackups() from the Apps Script editor first.");
    }
    _backupCheckSlots(st);
    var now = Date.now();
    var keepMs = BACKUP_KEEP_DAYS * 24 * 60 * 60 * 1000;

    // 1. Empty every slot past its 14 days. Its `at` is blanked and saved
    //    first, so a failure here still stops the slot being offered for a
    //    restore. A book that will not open is counted and the run goes on:
    //    one lost book must not stop the night's backup.
    var purged = 0, failedOpen = {};   // slot index → true, for a book that would not open tonight
    for (var i = 0; i < st.slots.length; i++) {
      var slotTime = st.slots[i].at ? Date.parse(st.slots[i].at) : NaN;
      if (st.slots[i].at && (isNaN(slotTime) || now - slotTime > keepMs)) {
        st.slots[i].at = "";
        _saveBackupState(st);
        var stale = _backupOpenSlot(st, i);
        if (!stale) { failedOpen[i] = true; continue; }
        _clearBackupBook(stale);
        stale.rename("NeoFeed backup slot " + _backupSlotLabel(i) + " (empty)");
        purged++;
      }
    }

    // 2. The slot to write: the first empty one whose book opens, or else the
    //    oldest. An empty slot goes first, so a book left half-written by a
    //    failed run, or kept from a failed drill, is the next one cleared.
    var order = [];
    for (var j = 0; j < st.slots.length; j++) if (!st.slots[j].at) order.push(j);
    var dated = [];   // slots that hold a backup, oldest first (insertion, no callback)
    for (var k2 = 0; k2 < st.slots.length; k2++) {
      if (!st.slots[k2].at) continue;
      var pos = dated.length;
      while (pos > 0 && Date.parse(st.slots[dated[pos - 1]].at) > Date.parse(st.slots[k2].at)) pos--;
      dated.splice(pos, 0, k2);
    }
    order = order.concat(dated);
    var slot = -1, dest = null;
    for (var o = 0; o < order.length && slot < 0; o++) {
      if (failedOpen[order[o]]) continue;           // already failed in the purge: not tried twice
      dest = _backupOpenSlot(st, order[o]);
      if (dest) slot = order[o]; else failedOpen[order[o]] = true;
    }
    var unopened = 0;
    for (var u = 0; u < st.slots.length; u++) if (failedOpen[u]) unopened++;
    if (slot < 0) {
      throw new Error("No backup book can be opened. Run repairSheetBackups() from the Apps Script editor.");
    }
    var label = _backupSlotLabel(slot);
    st.slots[slot].at = "";
    _saveBackupState(st);

    // 3. Copy. The old tabs go first: the live book may be past half of
    //    Sheets' 10,000,000-cell ceiling, and old and new together would not
    //    fit. Each tab's counts are read just before its copy.
    var src = _book();
    dest.rename("NeoFeed backup slot " + label + " (writing)");
    _backupMatchSettings(src, dest);
    var holder = _clearBackupBook(dest);
    var srcSheets = src.getSheets();
    var tabs = [];
    srcSheets.forEach(function (sh) {
      var row = { name: sh.getName(), rows: sh.getLastRow(), columns: sh.getLastColumn(), copied: false };
      var copy = sh.copyTo(dest);
      copy.setName(row.name);
      tabs.push(row);
    });
    dest.deleteSheet(holder);
    SpreadsheetApp.flush();

    // 4. Check the copy before calling the slot good.
    var bad = 0, judgedDiff = 0, otherDiff = 0;
    tabs.forEach(function (row, k) {
      var copy = dest.getSheetByName(row.name);
      var isData = BACKUP_DATA_TABS.indexOf(row.name) >= 0;
      var appendOnly = BACKUP_APPEND_TABS.indexOf(row.name) >= 0;
      if (!copy) { bad++; return; }   // a missing tab: counted here and by the tab count below
      var copyRows = copy.getLastRow(), copyCols = copy.getLastColumn();
      row.copied = !isData ? true
        : appendOnly ? (copyRows >= row.rows && copyCols >= row.columns)
        : (copyRows === row.rows && copyCols === row.columns);
      if (!row.copied) bad++;
      if (drill) {
        row.differingCells = _backupTabDiff(srcSheets[k], copy, appendOnly);
        if (isData) judgedDiff += row.differingCells; else otherDiff += row.differingCells;
      }
    });
    if (dest.getSheets().length !== srcSheets.length) bad++;
    if (bad > 0) {
      throw new Error("Sheet backup slot " + label + " does not match the live book (" + bad
        + " tab(s) missing or different in row or column count). The slot is left marked empty.");
    }

    var doneAt = new Date().toISOString();
    var out = { slot: slot + 1, at: doneAt, tabs: tabs, purgedSlots: purged, unopenedSlots: unopened };
    if (drill) {
      out.schema = _backupSchemaCheck(dest);
      out.differingCellsInDataTabs = judgedDiff;
      out.differingCellsInOtherTabs = otherDiff;
      out.restorable = judgedDiff === 0 && out.schema.every(function (s) { return s.ok; });
      st.lastDrill = { at: doneAt, ok: out.restorable };
      if (!out.restorable) {
        // Not a good backup: the slot stays empty and the next run rewrites it.
        _saveBackupState(st);
        dest.rename("NeoFeed backup slot " + label + " (failed drill)");
        return out;
      }
    }
    st.slots[slot].at = doneAt;
    _saveBackupState(st);
    dest.rename("NeoFeed backup slot " + label + " · " + _wardDateKey(new Date(doneAt)));
    return out;
  } finally {
    lock.releaseLock();
  }
}

function _backupRunLine(kind, out) {
  var rows = 0;
  out.tabs.forEach(function (t) { rows += t.rows; });
  return "sheet " + kind + ": slot " + out.slot + ", " + out.tabs.length + " tabs, " + rows + " rows, "
    + out.purgedSlots + " old slot(s) emptied, " + out.unopenedSlots + " book(s) not opened";
}

// The nightly trigger's function.
function backupSheetNightly() {
  return _backupGuarded(function () {
    var out = _runSheetBackup(false);
    Logger.log(_backupRunLine("backup", out));
    if (out.unopenedSlots > 0) {
      // The backup above is written and good. Throwing is how the trigger's
      // owner gets a mail: nobody reads this log every morning.
      throw new Error("Tonight's backup is good (slot " + out.slot + "), but " + out.unopenedSlots
        + " backup book(s) could not be opened. If this repeats, run repairSheetBackups() from the Apps Script editor.");
    }
    return out;
  });
}

// Run ▸ sheetRestoreDrill: takes a backup now and compares every cell of it
// with the live book while no save can land. `restorable: true` means the copy
// equals the live data tabs cell for cell and carries the headers the backend
// accepts. It writes to one backup slot and to nothing in the live book. It
// holds the script lock longer than a nightly run: run it at a quiet hour.
function sheetRestoreDrill() {
  return _backupGuarded(function () {
    var out = _runSheetBackup(true);
    Logger.log(_backupRunLine("restore drill", out) + ", differing cells in data tabs: "
      + out.differingCellsInDataTabs + ", in other tabs: " + out.differingCellsInOtherTabs
      + ", restorable: " + out.restorable);
    return out;
  });
}

// Run ▸ sheetBackupStatus: writes nothing. It reads the state and tries to
// open each backup book. `ok` is false when the newest backup is older than
// BACKUP_FRESH_HOURS (the trigger has stopped), when setup has not been run, or
// when a book will not open right now (`unopenedSlots`, see
// repairSheetBackups); `drillDue` when no drill has passed in
// BACKUP_DRILL_DAYS. A slot id that fails _backupCheckSlots stops it with that
// message.
function sheetBackupStatus() {
  return _backupGuarded(function () {
    var st = _backupState();
    _backupCheckSlots(st);
    var now = Date.now(), newest = NaN, good = 0, unopened = 0, slots = [];
    for (var i = 0; i < st.slots.length; i++) {
      var t = st.slots[i].at ? Date.parse(st.slots[i].at) : NaN;
      var hours = isNaN(t) ? null : Math.round((now - t) / 360000) / 10;
      if (hours !== null) { good++; if (isNaN(newest) || t > newest) newest = t; }
      var opens = !!_backupOpenSlot(st, i);
      if (!opens) unopened++;
      slots.push({ slot: i + 1, at: st.slots[i].at || "", ageHours: hours, opens: opens });
    }
    var newestHours = isNaN(newest) ? null : Math.round((now - newest) / 360000) / 10;
    var setUp = slots.length >= BACKUP_SLOTS;
    var fresh = setUp && newestHours !== null && newestHours <= BACKUP_FRESH_HOURS && unopened === 0;
    // The time of the last drill that passed; NaN when there is none.
    var passedDrill = Date.parse(st.lastDrill && st.lastDrill.ok ? st.lastDrill.at : "");
    var drillDue = isNaN(passedDrill) || now - passedDrill > BACKUP_DRILL_DAYS * 24 * 60 * 60 * 1000;
    // The log line is built from the counts and ages worked out above, never
    // from the stored state itself, which holds the backup books' ids.
    Logger.log("sheet backup status: ok " + fresh + ", " + good + " good backup(s), newest "
      + (newestHours === null ? "none" : newestHours + " h old") + ", " + unopened + " book(s) not opening, drill due " + drillDue);
    return {
      setUp: setUp,
      goodBackups: good,
      newestAgeHours: newestHours,
      ok: fresh,
      unopenedSlots: unopened,
      lastDrill: st.lastDrill ? { at: st.lastDrill.at, ok: !!st.lastDrill.ok } : null,
      drillDue: drillDue,
      slots: slots
    };
  });
}

// ── MyBreastmilk push (2026-11-27) ──────────────────────────────
// MyBreastmilk (MyBM) is the pumping app that the mothers of NICU and SCN
// infants use. On 2026-11-27 Pp chose that NeoFeed itself sends MyBM the two
// facts a mother asks for: how much the infant weighs, and what milk the
// current order plans. MyBM never calls NeoFeed, and doPost gains no action.
// A time trigger runs mybmPushRun(), which
//   1. asks MyBM which infants its ward staff have linked (ward-feed-links-v1):
//      a MyBM link id, the sessionId, and the DOB and admission date the nurse
//      copied from NeoFeed when linking;
//   2. reads Patient_Registry and Daily_Log once each, and holds no lock;
//   3. builds one envelope per link with wardFeedEnvelope(), which is pure;
//   4. posts them (ward-feed-v1) MYBM_PUSH_CHUNK at a time through fetchAll.
// An envelope carries MyBM's link id, never the sessionId, a name, initials,
// HN, AN, DOB, admission date, diagnosis, a TPN or IV figure, or a staff email.
// The DOB can be worked out from a weight's date and DOL; the DPO scope says so.
// Each request is signed (signature v2, tech and security review 2026-11-27, A1):
// x-nf-timestamp (ms), x-nf-key-id (MYBM_PUSH_KEY_ID) and x-nf-signature, the hex
// HMAC-SHA256 under MYBM_PUSH_SECRET of "nf-sig-v2\n" + key id + "\n" + timestamp
// + "\n" + MYBM_PUSH_URL + "\n" + body. The key id lets MyBM hold two keys while
// one is rotated; the URL makes a request good at one receiver only.
//
// Inert until the Script Property MYBM_PUSH_ENABLED is exactly "true"; deleting
// it stops the push at the next run. Every rule below is the signed design in
// the MyBM repo, docs/superpowers/specs/2026-11-27-neofeed-push-design.md, whose
// section numbers the comments use. Pinned by test/verify-mybm-push-1127.cjs.
var MYBM_PUSH_CHUNK = 20;
var MYBM_LINKS_MAX = 500;
var MYBM_SESSION_ID_MAX = 160;
var MYBM_WEIGHTS_MAX = 120;
var MYBM_VALID_MS = 26 * 60 * 60 * 1000;
var MYBM_BODY_MAX = 16384;
var MYBM_SECRET_MIN = 32;
var MYBM_KEY_ID = /^[a-z0-9][a-z0-9-]{0,31}$/;
// More identity failures (mismatch, which includes a DOB NeoFeed does not trust, or
// not_in_registry) than this in one run hold those envelopes unsent, and the run throws;
// every message it throws after the hold names the held MyBM link ids, and the execution
// log names them as soon as they are held (review 2026-11-27, A5). Matching links are sent
// as in any run, and up to this many failures a run are sent with their codes, so staff can
// correct them. Those codes tell MyBM, per link, whether the infant exists and which date
// differs or is not trusted; a MyBM that keeps to
// this many a run is never alarmed, so the alarm limits how fast it can probe, not what
// a probe learns.
var MYBM_PROBE_MAX = 5;
var MYBM_PUSH_ACTOR = "trigger:mybmPush";
// The only check codes an envelope may carry, in the order it lists them (§4.2).
var MYBM_CHECK_ORDER = ["not_in_registry", "dob_mismatch", "admission_mismatch", "weights_unreadable",
  "weights_future_date", "weights_out_of_range", "order_unreadable", "feed_out_of_range",
  "feed_incomplete", "twin_suffix_unreadable"];
// The receipts MyBM answers 200 with (§4.3). Each is counted, none is a failure.
var MYBM_RECEIPTS = { accepted: true, duplicate: true, superseded: true, unlinked: true, no_consent: true };
var MYBM_FEED_KEY = /^[A-Z][A-Z0-9_]{0,39}$/;
var MYBM_DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
var MYBM_LINK_KEYS = ["expectedAdmissionDate", "expectedDob", "linkId", "sessionId"];

function _mybmIsDateKey(s) {
  if (typeof s !== "string" || !MYBM_DATE_KEY.test(s)) return false;
  var at = Date.parse(s + "T00:00:00Z");
  return isFinite(at) && new Date(at).toISOString().slice(0, 10) === s;
}
function _mybmAddDays(key, n) {
  return new Date(Date.parse(key + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
}
function _mybmSortChecks(codes) {
  return MYBM_CHECK_ORDER.filter(function (c) { return codes.indexOf(c) !== -1; });
}

// The DOL of a date, counted from a DOB wardFeedEnvelope has already found
// trusted (data.js dolAtDate's first branch): DOL 1 is the day of birth.
function _mybmDolOf(dobKey, dateKey) {
  return Math.round((Date.parse(dateKey + "T00:00:00Z") - Date.parse(dobKey + "T00:00:00Z")) / 86400000) + 1;
}

// The weights a mother may see (§5.2): the one series every NeoFeed screen reads,
// data.js weightSeries (Pp, 2026-11-27: "แบบเดียวกับ NeoFeed"). It joins the
// growth chart's points (Patient_Registry M) and the weight of each final order
// (Daily_Log D, not a draft, not superseded), and a measurement wins over an
// order on the same DOL. The series is built first, exactly as weightSeries
// builds it; only the points that survive are then checked, so a bad order
// under a measurement, which no NeoFeed screen shows, withholds nothing.
// Where this differs from NeoFeed it only withholds, never shows more:
//   • an order dated after today waits for its day (NeoFeed's strip would
//     already show it, at tomorrow's DOL);
//   • weights null, with the code, for: a surviving weight outside 200–8000 g
//     (a "" or TRUE cell reads as 0 or 1 g, as weightSeries reads it); a chart
//     point dated after today; a point past DOL 400; a final order with a
//     weight but no readable date (NeoFeed would place it by column C, or at
//     the chart's last DOL); a status that trims to "draft" but is not
//     "draft", on an order with a weight; a chart cell that is not a list; a
//     chart element that is null, not an object, or a list; a chart DOL that is
//     blank, not a whole number or outside 0–400, even on a length-only point;
//     a chart weight that is not a number; an order dated before the birth
//     that no later point on DOL 1 hides, a chart point or an order dated the
//     day of birth (NeoFeed shows it under its own date). These checks run on
//     the whole series, before the newest-120 cut;
//   • the newest 120 points only (NeoFeed keeps the whole series);
//   • grams are whole (NeoFeed shows a decimal weight as stored).
// → { weights: [{dol, date, grams, registration}] | null, codes: [...] }
// The registry's own read fallback for a blank cell, [{dol: 1, w: bw}], is not
// used: that is a guess, not a weighing.
function _mybmWeights(cell, dobKey, bw, todayKey, orders) {
  var unreadable = { weights: null, codes: ["weights_unreadable"] };
  var list = (cell === "" || cell == null) ? null : _parseJson(cell, null);
  if (!Array.isArray(list)) return unreadable;
  var byDol = {}, dols = [];
  var put = function (point) {
    if (!Object.prototype.hasOwnProperty.call(byDol, point.dol)) dols.push(point.dol);
    byDol[point.dol] = point;
  };
  // The orders first, by date and in sheet order within a date, so the later row
  // on a date wins (data.js normalizeLogEntries sorts by date, stably). Dates are
  // read as the ward sync sends them (_fmtDate).
  var final = [];
  for (var j = 0; j < (orders || []).length; j++) {
    var r = orders[j];
    if (r[37]) continue;   // superseded (AL)
    var status = String(r[14] == null ? "" : r[14]);
    if (status.toLowerCase() === "draft") continue;   // a draft, as data.js isDraftEntry reads it
    var ow = Number(r[3] || 0);
    if (!isFinite(ow) || ow <= 0) continue;   // no weight on this order (weightSeries: w <= 0 or not a number)
    // A hand-typed " draft ": NeoFeed reads it as a final order and shows its
    // weight, the card here reads it as a draft. Neither reading is safe to send.
    if (status.trim().toLowerCase() === "draft") return unreadable;
    var key = _fmtDate(r[0]);
    if (!_mybmIsDateKey(key)) return unreadable;   // a weight NeoFeed would place by column C
    final.push({ key: key, w: ow, at: j });
  }
  final.sort(function (a, b) { return a.key < b.key ? -1 : (a.key > b.key ? 1 : a.at - b.at); });
  for (var f = 0; f < final.length; f++) {
    var o = final[f];
    if (o.key > todayKey) continue;   // an order already written for tomorrow waits for its day
    // dolAtDate never goes below DOL 1, so an order dated before the birth sits on
    // DOL 1, where a later point hides it: a chart point, or an order dated the day
    // of birth. If none does, NeoFeed shows it under the order's own date and the
    // envelope cannot: withheld below.
    var odol = _mybmDolOf(dobKey, o.key);
    put({ dol: Math.max(1, odol), w: o.w, first: false, beforeBirth: odol < 1 });
  }
  for (var i = 0; i < list.length; i++) {
    var p = list[i];
    if (p === null || typeof p !== "object" || Array.isArray(p)) return unreadable;
    var dol = Number(p.dol);
    if (p.dol === "" || p.dol == null || typeof p.dol === "boolean" || !isFinite(dol) || dol !== Math.floor(dol)
      || dol < 0 || dol > 400) return unreadable;
    if (p.w == null) continue;   // a length or HC only (weightSeries: m.w == null)
    var w = Number(p.w);   // "" reads as 0 g, as weightSeries reads it; the bound below refuses it
    if (!isFinite(w)) return unreadable;
    if (dol === 0) dol = 1;   // weightSeries reads a DOL 0 point as DOL 1 (Number(m.dol) || 1)
    // A measurement wins over an order on its DOL; of two measurements, the later in the list.
    put({ dol: dol, w: w, first: i === 0 });
  }
  dols.sort(function (a, b) { return a - b; });
  var points = dols.map(function (d) { return byDol[d]; });
  var fail = [];
  var bad = function (code) { if (fail.indexOf(code) === -1) fail.push(code); };
  for (var k = 0; k < points.length; k++) {
    var q = points[k];
    if (q.dol > 400 || q.beforeBirth) return unreadable;
    q.date = _mybmAddDays(dobKey, q.dol - 1);   // DOL 1 is the day of birth
    if (q.w < 200 || q.w > 8000) bad("weights_out_of_range");
    if (q.date > todayKey) bad("weights_future_date");
  }
  if (fail.length) return { weights: null, codes: fail };
  // The registration weight: the DOL 1 point; with none, the chart's first stored
  // point (weights[0], wherever it sorts) when it equals bw, the legacy filing of
  // the birth weight on the admission DOL. Nothing moves: the flag only stops MyBM
  // reading it as a new weighing.
  var reg = null;
  for (var m = 0; m < points.length; m++) if (points[m].dol === 1) reg = points[m];
  if (!reg) for (var n = 0; n < points.length; n++) if (points[n].first && Number(bw) === points[n].w) reg = points[n];
  points = points.slice(-MYBM_WEIGHTS_MAX);
  return {
    weights: points.map(function (x) { return { dol: x.dol, date: x.date, grams: Math.round(x.w), registration: x === reg }; }),
    codes: []
  };
}

// One feed of the order's enteral card, read as the Calculator reads it: given
// when volume × feeds a day is above 0 (calculator.jsx feed2Given, applied to
// both feeds). → { feed } | { none[, code] } | { code }
function _mybmFeed(type, vol, freq) {
  var v = (vol === undefined || vol === null || vol === "") ? 0 : Number(vol);
  var f = (freq === undefined || freq === null || freq === "") ? 0 : Number(freq);
  if (typeof vol === "boolean" || typeof freq === "boolean" || !isFinite(v) || !isFinite(f) || v < 0 || f < 0) {
    return { code: "feed_out_of_range" };
  }
  if (!(v * f > 0)) {
    // 0 mL × 8 is how an NPO day is often written: no feed, no flag. A volume
    // with no feeds a day is a slip staff should see.
    return v > 0 && f === 0 ? { none: true, code: "feed_incomplete" } : { none: true };
  }
  // calcInput's own default for a feed saved without a type (normalizeCalcInput).
  var key = (type === undefined || type === null) ? "BM_20" : type;
  if (typeof key !== "string" || !MYBM_FEED_KEY.test(key)) return { code: "order_unreadable" };
  var cents = Math.round(v * 100);
  if (v > 300 || Math.abs(v * 100 - cents) > 1e-6) return { code: "feed_out_of_range" };
  if (f !== Math.floor(f) || f < 1 || f > 24) return { code: "feed_out_of_range" };
  return { feed: { feedKey: key, mlPerFeed: cents / 100, feedsPerDay: f } };
}

// The feed card of the patient's current order (§5.1), from their Daily_Log rows.
// The card's DOL is worked out from the order's date and the DOB, which
// wardFeedEnvelope has already found trusted, as data.js entryDol does.
// Column C is the DOL when the row was saved and goes stale (Vera, 2026-11-27).
// → { card: {orderDate, dol, feeds} | null, codes: [...] }
function _mybmFeedCard(orders, todayKey, dobKey) {
  var best = null, bestKey = "", bestRev = 0;
  for (var i = 0; i < orders.length; i++) {
    var r = orders[i];
    if (r[37]) continue;   // superseded (AL), as pharmacyOrders skips it
    if (String(r[14] == null ? "" : r[14]).trim().toLowerCase() === "draft") continue;
    var key = _fmtDate(r[0]);   // as the ward sync sends the date
    if (!_mybmIsDateKey(key) || key > todayKey) continue;   // an order already written for tomorrow is not today's
    var rev = _numSafe(r[35], 0);
    // The newest date; on a tie the highest revisionNumber, then the later row.
    if (!best || key > bestKey || (key === bestKey && rev >= bestRev)) { best = r; bestKey = key; bestRev = rev; }
  }
  if (!best) return { card: null, codes: [] };
  var ci = _parseJson(best[24], null);
  var dol = _mybmDolOf(dobKey, bestKey);
  // An order dated before the birth cannot be shown against the DOB.
  if (!ci || typeof ci !== "object" || Array.isArray(ci) || !isFinite(dol) || dol < 1 || dol > 400) {
    return { card: null, codes: ["order_unreadable"] };
  }
  var feeds = [], codes = [];
  var parts = [_mybmFeed(ci.enType, ci.enVol, ci.enFreq), _mybmFeed(ci.enType2, ci.enVol2, ci.enFreq2)];
  for (var p = 0; p < parts.length; p++) {
    if (parts[p].feed) { feeds.push(parts[p].feed); continue; }
    if (parts[p].none) { if (parts[p].code) codes.push(parts[p].code); continue; }
    return { card: null, codes: [parts[p].code] };
  }
  return { card: { orderDate: bestKey, dol: dol, feeds: feeds }, codes: codes };
}

// One envelope (§4.2) for one link. Pure: no Sheets, no network, no clock but
// stamp's. `row` is the Patient_Registry row (sheet shape) or null, `orders` that
// patient's Daily_Log rows (A–AL), `link` one entry of the links answer,
// `todayKey` the ward's date, `stamp` { nowMs, deliveryId }.
// Identity comes before status (§3 step 4): a link to the wrong infant who has
// left shows staff a mismatch, not "not Active". Only `current` carries data.
function wardFeedEnvelope(row, orders, link, todayKey, stamp) {
  var env = {
    schema: "ward-feed-v1", sender: "neofeed", deliveryId: stamp.deliveryId, linkId: link.linkId,
    sequence: stamp.nowMs, generatedAt: new Date(stamp.nowMs).toISOString(),
    validUntil: new Date(stamp.nowMs + MYBM_VALID_MS).toISOString(),
    status: "current", sourceBed: null, multiple: null, weights: null, feedCard: null, checks: []
  };
  if (!row) { env.status = "inactive"; env.checks = ["not_in_registry"]; return env; }
  var dobKey = _fmtDate(row[6]), admKey = _fmtDate(row[7]);
  var codes = [];
  // NeoFeed counts DOL from the DOB only when it trusts it (data.js dobCredible:
  // a real date from 2000 on, not in the future, not after the admission date);
  // otherwise from the admission date. Every date this envelope sends hangs on
  // the DOB, so one NeoFeed does not trust fails closed as dob_mismatch, and
  // staff correct it in NeoFeed (re-check, 2026-11-27).
  var dobTrusted = _mybmIsDateKey(dobKey) && dobKey >= "2000-01-01" && dobKey <= todayKey
    && (admKey === "" || dobKey <= admKey);
  if (dobKey !== link.expectedDob || !dobTrusted) codes.push("dob_mismatch");
  if (admKey !== link.expectedAdmissionDate) codes.push("admission_mismatch");
  if (codes.length) { env.status = "mismatch"; env.checks = codes; return env; }
  if (_readStatus(row[9]) !== "Active") { env.status = "inactive"; return env; }

  // A ward bed only, canonical, as the TPN room reads it: free text never leaves.
  var bed = _normBed(row[10]);
  env.sourceBed = PHARMACY_WARD_BED.test(bed) ? bed : null;
  // A multiple: a twin letter, or a multiplesCount of 2–4 (§0 item 3: staff
  // confirm any infant NeoFeed records as a multiple before the mother sees data).
  var twin = String(row[8] == null ? "" : row[8]).trim().toUpperCase();
  var n = Number(row[17]);
  var count = (row[17] !== "" && (n === 2 || n === 3 || n === 4)) ? n : null;
  if (twin || count !== null) {
    var suffix = /^[A-D]$/.test(twin) ? twin : null;
    if (twin && suffix === null) codes.push("twin_suffix_unreadable");
    env.multiple = { suffix: suffix, count: count };
  }
  var w = _mybmWeights(row[12], dobKey, row[3], todayKey, orders || []);
  env.weights = w.weights;
  var fc = _mybmFeedCard(orders || [], todayKey, dobKey);
  env.feedCard = fc.card;
  env.checks = _mybmSortChecks(codes.concat(w.codes, fc.codes));
  return env;
}

// The links answer (§4.1), checked key by key. A bad entry is skipped and
// counted; an answer that is not the contract at all stops the run.
// One MyBM baby maps to one sessionId by one link. A sessionId or a linkId listed
// twice skips every entry that carries it: otherwise one answer could list an
// infant with several guessed DOBs and the right guess would get the data
// (Vera, 2026-11-27).
function _mybmLinks(body) {
  if (!body || typeof body !== "object" || Array.isArray(body) || !Array.isArray(body.links)) {
    throw new Error("mybm push: MyBM's links answer is not { links: [...] }; nothing sent");
  }
  if (body.links.length > MYBM_LINKS_MAX) {
    throw new Error("mybm push: MyBM listed more than " + MYBM_LINKS_MAX + " links; nothing sent");
  }
  var valid = [], skipped = 0, sidCount = {}, idCount = {};
  for (var i = 0; i < body.links.length; i++) {
    var l = body.links[i];
    var ok = !!l && typeof l === "object" && !Array.isArray(l)
      && Object.keys(l).sort().join(",") === MYBM_LINK_KEYS.join(",")
      && typeof l.linkId === "string" && PHARMACY_UUID.test(l.linkId)
      && typeof l.sessionId === "string" && l.sessionId.length >= 1 && l.sessionId.length <= MYBM_SESSION_ID_MAX
      // NF- and six digits only: an id issued before 2026-09-27 holds initials and the
      // birth weight and never leaves for MyBM (Pp, 2026-11-27; review A4). This makes
      // the length bound above redundant; it stays as a second guard.
      && NEW_SESSION_ID_RE.test(l.sessionId)
      && _mybmIsDateKey(l.expectedDob) && _mybmIsDateKey(l.expectedAdmissionDate);
    if (!ok) { skipped++; continue; }
    var sk = "s:" + l.sessionId, ik = "i:" + l.linkId.toLowerCase();
    sidCount[sk] = (sidCount[sk] || 0) + 1;
    idCount[ik] = (idCount[ik] || 0) + 1;
    valid.push(l);
  }
  var links = [];
  for (var j = 0; j < valid.length; j++) {
    var v = valid[j];
    if (sidCount["s:" + v.sessionId] > 1 || idCount["i:" + v.linkId.toLowerCase()] > 1) { skipped++; continue; }
    links.push({ linkId: v.linkId, sessionId: v.sessionId, expectedDob: v.expectedDob, expectedAdmissionDate: v.expectedAdmissionDate });
  }
  return { links: links, skipped: skipped };
}

// A signed POST, as UrlFetchApp.fetchAll takes it. The stamp is taken here,
// just before the request goes, so a long run cannot send a stale one.
function _mybmSigned(url, keyId, secret, payload) {
  var stamp = String(Date.now());
  var signed = "nf-sig-v2\n" + keyId + "\n" + stamp + "\n" + url + "\n" + payload;
  var sig = Utilities.computeHmacSha256Signature(signed, secret, Utilities.Charset.UTF_8)
    .map(function (b) { return ("0" + (b & 0xff).toString(16)).slice(-2); }).join("");
  return {
    url: url, method: "post", contentType: "application/json", payload: payload,
    headers: { "x-nf-timestamp": stamp, "x-nf-key-id": keyId, "x-nf-signature": sig },
    muteHttpExceptions: true, followRedirects: false
  };
}

// The time trigger's function (§3 step 3: hour 16 and hour 19, each added by
// hand in the editor). Reads only; writes one Audit_Log row per envelope sent.
// Throws, so the trigger's owner gets a mail: on a Script Property that is missing
// or malformed; a links request that cannot be signed, cannot reach MyBM, is refused
// (401) or answered otherwise than 200 with { links: [...] } of at most 500; a header
// on Patient_Registry or Daily_Log that differs from NeoFeed's (_pharmacySchemaNow), or
// a Sheets error while opening or reading them; an envelope that cannot be signed,
// cannot reach MyBM, is not recorded, or is over 16 KB (not sent); and the probe alarm,
// which every message thrown after the hold names too. The next run sends every link again.
function mybmPushRun() {
  var props = PropertiesService.getScriptProperties();
  if (props.getProperty("MYBM_PUSH_ENABLED") !== "true") {
    Logger.log("mybm push: off, nothing sent");
    return { ok: true, enabled: false };
  }
  var url = String(props.getProperty("MYBM_PUSH_URL") || "");
  var secret = String(props.getProperty("MYBM_PUSH_SECRET") || "");
  var keyId = String(props.getProperty("MYBM_PUSH_KEY_ID") || "");
  if (!/^https:\/\/\S+$/.test(url)) {
    throw new Error("mybm push: the Script Property MYBM_PUSH_URL is missing or not https; nothing sent");
  }
  if (secret.length < MYBM_SECRET_MIN) {
    throw new Error("mybm push: the Script Property MYBM_PUSH_SECRET is missing or shorter than " + MYBM_SECRET_MIN
      + " characters; nothing sent");
  }
  if (!MYBM_KEY_ID.test(keyId)) {
    throw new Error("mybm push: the Script Property MYBM_PUSH_KEY_ID is missing, or not 1 to 32 lowercase letters, digits "
      + "and hyphens starting with a letter or digit; nothing sent");
  }
  var unsigned = false;
  var heldLinks = [];
  var counts = { links: 0, skippedLinks: 0, current: 0, inactive: 0, mismatch: 0, tooLarge: 0, sent: 0,
    accepted: 0, duplicate: 0, superseded: 0, unlinked: 0, no_consent: 0, failed: 0, probes: 0, held: 0 };
  var failedCodes = {};

  var linksReq;
  try {
    linksReq = _mybmSigned(url, keyId, secret, JSON.stringify({
      schema: "ward-feed-links-v1", sender: "neofeed", requestId: Utilities.getUuid(), generatedAt: new Date().toISOString()
    }));
  } catch (e) { throw new Error("mybm push: the links request could not be signed; nothing sent, the next run tries again"); }
  var params = {};
  for (var name in linksReq) if (name !== "url") params[name] = linksReq[name];
  // Apps Script's own network error names the URL, and a thrown message reaches
  // the execution log and the trigger owner's mail (Vera, 2026-11-27).
  var resp;
  try { resp = UrlFetchApp.fetch(url, params); }
  catch (e) { throw new Error("mybm push: MyBM could not be reached on the links request; nothing sent, the next run tries again"); }
  var code = resp.getResponseCode();
  if (code === 401) {
    throw new Error("mybm push: MyBM refused the signature (401) on the links request; nothing sent. "
      + "Check MYBM_PUSH_KEY_ID and MYBM_PUSH_SECRET against MyBM's NEOFEED_PUSH_KEYS.");
  }
  if (code !== 200) throw new Error("mybm push: the links request answered HTTP " + code + "; nothing sent, the next run tries again");
  var parsed = _mybmLinks(_parseJson(resp.getContentText(), null));
  counts.links = parsed.links.length;
  counts.skippedLinks = parsed.skipped;

  if (parsed.links.length) {
    // Keys carry a prefix, so a sessionId of "__proto__" is an ordinary key.
    var want = {};
    parsed.links.forEach(function (l) { want["s:" + l.sessionId] = true; });
    var ss = _book();
    var patSheet = getSheetPat(ss), logSheet = getSheetLog(ss);
    _pharmacySchemaNow(patSheet, "Patient_Registry");
    _pharmacySchemaNow(logSheet, "Daily_Log");
    var rowOf = {}, ordersOf = {};
    var pat = patSheet.getDataRange().getValues();
    for (var i = 1; i < pat.length; i++) {
      var sid = "s:" + String(pat[i][0] == null ? "" : pat[i][0]);
      // The first row for a sessionId, as NeoFeed's screens find it (patients.find).
      if (want[sid] === true && !Object.prototype.hasOwnProperty.call(rowOf, sid)) rowOf[sid] = pat[i];
    }
    // One read of A–AL, as the ward sync reads it: one call cannot see half an edit.
    var last = logSheet.getLastRow();
    var width = Math.min(LOG_SYNC_WIDTH, logSheet.getMaxColumns());
    var logRows = last < 2 ? [] : logSheet.getRange(2, 1, last - 1, width).getValues();
    for (var r = 0; r < logRows.length; r++) {
      var lsid = "s:" + String(logRows[r][1] == null ? "" : logRows[r][1]);
      if (want[lsid] !== true) continue;
      (ordersOf[lsid] = ordersOf[lsid] || []).push(logRows[r]);
    }

    var today = _wardDateKey();
    var nowMs = Date.now();
    var queue = [];
    parsed.links.forEach(function (l) {
      var env = wardFeedEnvelope(rowOf["s:" + l.sessionId] || null, ordersOf["s:" + l.sessionId] || [], l, today,
        { nowMs: nowMs, deliveryId: Utilities.getUuid() });
      var payload = JSON.stringify(env);
      if (payload.length > MYBM_BODY_MAX) { counts.tooLarge++; return; }
      counts[env.status]++;
      queue.push({ sessionId: l.sessionId, linkId: l.linkId, payload: payload, deliveryId: env.deliveryId,
        identity: env.status === "mismatch" || env.checks.indexOf("not_in_registry") !== -1 });
    });
    var probes = queue.filter(function (q) { return q.identity; });
    counts.probes = probes.length;
    if (counts.probes > MYBM_PROBE_MAX) {
      counts.held = counts.probes;
      heldLinks = probes.map(function (q) { return q.linkId; });
      queue = queue.filter(function (q) { return !q.identity; });
      // Logged at once: a run the platform stops later (the 6-minute limit) still leaves the ids.
      Logger.log("mybm push: held MyBM link ids: " + heldLinks.join(", "));
    }

    var refused = false, unreachable = false;
    for (var c = 0; c < queue.length && !refused && !unreachable && !unsigned; c += MYBM_PUSH_CHUNK) {
      var chunk = queue.slice(c, c + MYBM_PUSH_CHUNK);
      // Signed before the network call: a signing error is not a network failure,
      // sends nothing of this chunk and audits nothing of it.
      var reqs;
      try { reqs = chunk.map(function (q) { return _mybmSigned(url, keyId, secret, q.payload); }); }
      catch (e) { unsigned = true; break; }
      var resps = null;
      try { resps = UrlFetchApp.fetchAll(reqs); }
      catch (e) {
        // Some of the chunk may have left: each is audited as sent, and the run stops.
        unreachable = true;
        for (var u = 0; u < chunk.length; u++) {
          counts.sent++;
          counts.failed++;
          logAudit("mybmPush " + chunk[u].deliveryId + " unreachable", chunk[u].sessionId, MYBM_PUSH_ACTOR);
        }
        failedCodes.unreachable = true;
        break;
      }
      for (var k = 0; k < chunk.length; k++) {
        counts.sent++;
        var rc = resps[k].getResponseCode();
        var receipt = rc === 200 ? (_parseJson(resps[k].getContentText(), null) || {}).status : null;
        var known = rc === 200 && typeof receipt === "string" && MYBM_RECEIPTS[receipt] === true;
        // The deliveryId is the one key the two apps' logs share (review 2026-11-27, A3).
        logAudit("mybmPush " + chunk[k].deliveryId + " " + (known ? receipt : "http-" + rc), chunk[k].sessionId, MYBM_PUSH_ACTOR);
        if (known) { counts[receipt]++; continue; }
        counts.failed++;
        failedCodes[String(rc)] = true;
        if (rc === 401) refused = true;
      }
    }
  }

  Logger.log("mybm push: " + JSON.stringify(counts));
  // The probe alarm rides on every message thrown after the hold, so the owner's mail names it
  // even when a 401, MyBM unreachable or a signing error stopped the run (re-check 2, 2026-11-27).
  // MyBM's own link ids, not patient identifiers: the owner finds the babies in MyBM's
  // neofeed_links. The mail names 20; the execution log all.
  var alarm = "";
  if (counts.held > 0) {
    alarm = counts.held + " links did not match NeoFeed (a date that differs or NeoFeed does not trust, or no such "
      + "infant), more than " + MYBM_PROBE_MAX + " in one run, so their envelopes were not sent. MyBM link ids: "
      + heldLinks.slice(0, 20).join(", ")
      + (heldLinks.length > 20 ? " and " + (heldLinks.length - 20) + " more, all in the execution log" : "")
      + ". Correct the dates in NeoFeed or the links in MyBM.";
  }
  var also = alarm ? " Also: " + alarm : "";
  if (failedCodes["401"]) {
    throw new Error("mybm push: MyBM refused the signature (401) after " + counts.sent + " envelope(s); the run stopped. "
      + "Check MYBM_PUSH_KEY_ID and MYBM_PUSH_SECRET against MyBM's NEOFEED_PUSH_KEYS." + also);
  }
  if (unsigned) {
    throw new Error("mybm push: an envelope could not be signed after " + counts.sent + " envelope(s) were sent; "
      + "the run stopped, the next run sends every link again." + also);
  }
  if (failedCodes.unreachable) {
    throw new Error("mybm push: MyBM could not be reached after " + counts.sent + " envelope(s) were sent or attempted; "
      + "the run stopped, the next run sends every link again." + also);
  }
  if (counts.held > 0) {
    var bad = [];
    if (counts.failed) bad.push(counts.failed + " not recorded (HTTP " + Object.keys(failedCodes).sort().join(", ") + ")");
    if (counts.tooLarge) bad.push(counts.tooLarge + " over 16 KB not sent");
    throw new Error("mybm push: " + alarm + " " + (counts.sent === 1 ? "The other envelope was sent"
      : counts.sent ? "The other " + counts.sent + " were sent" : "No other envelope was sent")
      + (bad.length ? "; " + bad.join(", ") : "") + ".");
  }
  if (counts.failed > 0 || counts.tooLarge > 0) {
    throw new Error("mybm push: " + counts.failed + " of " + counts.sent + " envelope(s) were not recorded (HTTP "
      + Object.keys(failedCodes).sort().join(", ") + ")" + (counts.tooLarge ? ", " + counts.tooLarge + " over 16 KB not sent" : "")
      + "; the next run sends every link again.");
  }
  return { ok: true, enabled: true, counts: counts };
}

// ── Order calculation: generated from data.js computeOrder by tools/order-calc.cjs (digest 1f47de5dddbc). ──
// Do not edit: change data.js, then run `node tools/order-calc.cjs --write` (REFERENCE.md § The backend's own calculation).
// Built on first use, inside _calcCheck's try: no request that saves no order runs it.
var _orderCalcBuilt = null;
function _orderCalc() { return _orderCalcBuilt || (_orderCalcBuilt = _buildOrderCalc()); }
function _buildOrderCalc() {
  const CONSTANTS_VERSION = "2026-12-25.1";
  const EN_DB = {
    "BM_20": {"kcal":67,"pro":1.2,"fat":3.4,"cho":6.7,"na":0.9,"k":1.3900000000000001,"ca":26.052,"p":14.865599999999997,"osm":null,"lf":false},
    "BM_PF_20": {"kcal":67,"pro":2.0100000000000002,"fat":3.417,"cho":7.37,"na":1.6903001304915182,"k":1.7135549872122762,"ca":80.4,"p":44.220000000000006,"osm":null,"lf":false},
    "BM_PF_22": {"kcal":73,"pro":2.19,"fat":3.723,"cho":8.03,"na":1.841670291431057,"k":1.867007672634271,"ca":87.6,"p":48.18,"osm":null,"lf":false},
    "BM_PF_24": {"kcal":80,"pro":2.4000000000000004,"fat":4.08,"cho":8.8,"na":2.018268812527186,"k":2.0460358056265986,"ca":96,"p":52.800000000000004,"osm":310,"lf":false},
    "BM_PF_26": {"kcal":87,"pro":2.61,"fat":4.436999999999999,"cho":9.57,"na":2.1948673336233147,"k":2.2250639386189257,"ca":104.4,"p":57.42,"osm":null,"lf":false},
    "BM_PF_27": {"kcal":90,"pro":2.7,"fat":4.59,"cho":9.9,"na":2.270552414093084,"k":2.3017902813299234,"ca":108,"p":59.4,"osm":null,"lf":false},
    "FBM_PF_22": {"kcal":73,"pro":2.19,"fat":3.723,"cho":8.03,"na":1.841670291431057,"k":1.867007672634271,"ca":87.6,"p":48.18,"osm":null,"lf":false},
    "PRENAN_22": {"kcal":73,"pro":2.117,"fat":3.796,"cho":7.810999999999999,"na":1.3653762505437148,"k":1.9230179028132992,"ca":94.89999999999999,"p":55.48,"osm":null,"lf":false},
    "ENFALAC_PREM_24": {"kcal":80,"pro":2.4000000000000004,"fat":4.08,"cho":8.8,"na":2.018268812527186,"k":2.0460358056265986,"ca":96,"p":52.800000000000004,"osm":310,"lf":false},
    "PRENAN_24": {"kcal":80,"pro":2.32,"fat":4.16,"cho":8.56,"na":1.4963027403218792,"k":2.1074168797953963,"ca":104,"p":60.800000000000004,"osm":263,"lf":false},
    "ENFALAC_PREM_20": {"kcal":67,"pro":2.0100000000000002,"fat":3.417,"cho":7.37,"na":1.6903001304915182,"k":1.7135549872122762,"ca":80.4,"p":44.220000000000006,"osm":null,"lf":false},
    "ENFALAC_PREM_27": {"kcal":90,"pro":2.7,"fat":4.59,"cho":9.9,"na":2.270552414093084,"k":2.3017902813299234,"ca":108,"p":59.4,"osm":null,"lf":false},
    "PRENAN_20": {"kcal":67,"pro":1.943,"fat":3.4840000000000004,"cho":7.169,"na":1.2531535450195739,"k":1.7649616368286445,"ca":87.10000000000001,"p":50.92,"osm":null,"lf":false},
    "PRENAN_27": {"kcal":90,"pro":2.61,"fat":4.680000000000001,"cho":9.629999999999999,"na":1.6833405828621142,"k":2.370843989769821,"ca":117,"p":68.4,"osm":null,"lf":false},
    "HIQLBW_20": {"kcal":67,"pro":2.211,"fat":3.216,"cho":7.705,"na":2.5063070900391478,"k":1.6964194373401533,"ca":82.41000000000001,"p":46.230000000000004,"osm":null,"lf":false},
    "HIQLBW_22": {"kcal":73,"pro":2.409,"fat":3.504,"cho":8.395,"na":2.7307525010874296,"k":1.8483375959079282,"ca":89.78999999999999,"p":50.37,"osm":null,"lf":false},
    "HIQLBW_27": {"kcal":90,"pro":2.9699999999999998,"fat":4.32,"cho":10.35,"na":3.3666811657242284,"k":2.2787723785166243,"ca":110.7,"p":62.1,"osm":null,"lf":false},
    "ENFALAC_PREM_26": {"kcal":87,"pro":2.61,"fat":4.436999999999999,"cho":9.57,"na":2.1948673336233147,"k":2.2250639386189257,"ca":104.4,"p":57.42,"osm":null,"lf":false},
    "PRENAN_26": {"kcal":87,"pro":2.523,"fat":4.524,"cho":9.309,"na":1.6272292301000435,"k":2.2918158567774936,"ca":113.1,"p":66.12,"osm":null,"lf":false},
    "HIQLBW_26": {"kcal":87,"pro":2.871,"fat":4.176,"cho":10.005,"na":3.254458460200087,"k":2.2028132992327363,"ca":107.01,"p":60.03,"osm":null,"lf":false},
    "FBM_PF_24": {"kcal":80,"pro":2.64,"fat":3.84,"cho":9.200000000000001,"na":2.9926054806437583,"k":2.0255754475703327,"ca":98.4,"p":55.2,"osm":360,"lf":false},
    "BM_HMF_24": {"kcal":81.3,"pro":2.3,"fat":4.39,"cho":7.140000000000001,"na":1.5937799043062202,"k":2.132710997442455,"ca":116.03200000000001,"p":59.855599999999995,"osm":null,"lf":false},
    "BM_PFP_22": {"kcal":73,"pro":1.4204999999999999,"fat":3.70685,"cho":7.3935,"na":1.090885167464115,"k":1.5596304347826087,"ca":35.9694,"p":20.293319999999998,"osm":null,"lf":false},
    "BM_PFP_24": {"kcal":80,"pro":1.6709999999999998,"fat":4.0647,"cho":8.197,"na":1.3069986950848194,"k":1.7548363171355499,"ca":47.0868,"p":26.381039999999995,"osm":null,"lf":false},
    "BM_PFP_27": {"kcal":90,"pro":2.052,"fat":4.5764,"cho":9.364,"na":1.6383123096998697,"k":2.0429462915601024,"ca":64.5216,"p":35.91648,"osm":null,"lf":false},
    "DONOR_BM": {"kcal":59,"pro":0.8,"fat":3.2,"cho":6.8,"na":0.4393214441061331,"k":1.1447570332480819,"ca":25.889999999999997,"p":13.4,"osm":null,"lf":false},
    "LF_20": {"kcal":67,"pro":1.608,"fat":3.4840000000000004,"cho":7.236000000000001,"na":0.9908655937364073,"k":1.370843989769821,"ca":42.88,"p":22.78,"osm":170,"lf":true},
    "LF_24": {"kcal":80,"pro":1.92,"fat":4.16,"cho":8.64,"na":1.1831230969986952,"k":1.6368286445012787,"ca":51.2,"p":27.200000000000003,"osm":null,"lf":true},
    "LF_27": {"kcal":90,"pro":2.16,"fat":4.680000000000001,"cho":9.72,"na":1.3310134841235322,"k":1.8414322250639386,"ca":57.6,"p":30.6,"osm":null,"lf":true},
    "LF_22": {"kcal":73,"pro":1.752,"fat":3.796,"cho":7.884,"na":1.0795998260113093,"k":1.4936061381074168,"ca":46.72,"p":24.82,"osm":null,"lf":true},
    "LF_26": {"kcal":87,"pro":2.088,"fat":4.524,"cho":9.396,"na":1.286646367986081,"k":1.7800511508951404,"ca":55.68,"p":29.58,"osm":null,"lf":true},
    "LF_30": {"kcal":100,"pro":2.4,"fat":5.2,"cho":10.8,"na":1.4789038712483689,"k":2.0460358056265986,"ca":64,"p":34,"osm":null,"lf":true},
    "LF_35": {"kcal":117,"pro":2.808,"fat":6.084,"cho":12.636,"na":1.7303175293605917,"k":2.39386189258312,"ca":74.88,"p":39.78,"osm":null,"lf":true},
    "LF_40": {"kcal":133,"pro":3.192,"fat":6.916,"cho":14.364000000000003,"na":1.9669421487603307,"k":2.721227621483376,"ca":85.12,"p":45.22,"osm":null,"lf":true},
    "HIQLF_20": {"kcal":67,"pro":1.608,"fat":3.4840000000000004,"cho":7.236000000000001,"na":0.9908655937364073,"k":1.370843989769821,"ca":42.88,"p":22.78,"osm":170,"lf":true},
    "HIQLF_24": {"kcal":80,"pro":1.92,"fat":4.16,"cho":8.64,"na":1.1831230969986952,"k":1.6368286445012787,"ca":51.2,"p":27.200000000000003,"osm":null,"lf":true},
    "HIQLF_27": {"kcal":90,"pro":2.16,"fat":4.680000000000001,"cho":9.72,"na":1.3310134841235322,"k":1.8414322250639386,"ca":57.6,"p":30.6,"osm":null,"lf":true},
    "HIQLF_22": {"kcal":73,"pro":1.752,"fat":3.796,"cho":7.884,"na":1.0795998260113093,"k":1.4936061381074168,"ca":46.72,"p":24.82,"osm":null,"lf":true},
    "HIQLF_26": {"kcal":87,"pro":2.088,"fat":4.524,"cho":9.396,"na":1.286646367986081,"k":1.7800511508951404,"ca":55.68,"p":29.58,"osm":null,"lf":true},
    "HIQLF_30": {"kcal":100,"pro":2.4,"fat":5.2,"cho":10.8,"na":1.4789038712483689,"k":2.0460358056265986,"ca":64,"p":34,"osm":null,"lf":true},
    "HIQLF_35": {"kcal":117,"pro":2.808,"fat":6.084,"cho":12.636,"na":1.7303175293605917,"k":2.39386189258312,"ca":74.88,"p":39.78,"osm":null,"lf":true},
    "HIQLF_40": {"kcal":133,"pro":3.192,"fat":6.916,"cho":14.364000000000003,"na":1.9669421487603307,"k":2.721227621483376,"ca":85.12,"p":45.22,"osm":null,"lf":true},
    "ENFALAC_20": {"kcal":67,"pro":1.4070000000000003,"fat":3.6180000000000003,"cho":7.102,"na":1.3405828621139626,"k":1.970588235294118,"ca":77.05000000000001,"p":51.59,"osm":200,"lf":true},
    "ENFALAC_24": {"kcal":80,"pro":1.6800000000000002,"fat":4.32,"cho":8.48,"na":1.6006959547629407,"k":2.3529411764705883,"ca":92,"p":61.6,"osm":null,"lf":true},
    "ENFALAC_27": {"kcal":90,"pro":1.8900000000000001,"fat":4.86,"cho":9.54,"na":1.800782949108308,"k":2.6470588235294117,"ca":103.5,"p":69.3,"osm":null,"lf":true},
    "ENFALAC_22": {"kcal":73,"pro":1.533,"fat":3.942,"cho":7.7379999999999995,"na":1.4606350587211832,"k":2.1470588235294117,"ca":83.95,"p":56.21,"osm":null,"lf":true},
    "ENFALAC_26": {"kcal":87,"pro":1.827,"fat":4.698,"cho":9.222,"na":1.740756850804698,"k":2.5588235294117645,"ca":100.05,"p":66.99,"osm":null,"lf":true},
    "ENFALAC_30": {"kcal":100,"pro":2.1,"fat":5.4,"cho":10.6,"na":2.000869943453676,"k":2.941176470588235,"ca":115,"p":77,"osm":null,"lf":true},
    "ENFALAC_35": {"kcal":117,"pro":2.457,"fat":6.318,"cho":12.402,"na":2.3410178338408003,"k":3.4411764705882346,"ca":134.54999999999998,"p":90.08999999999999,"osm":null,"lf":true},
    "ENFALAC_40": {"kcal":133,"pro":2.793,"fat":7.182000000000001,"cho":14.098,"na":2.661157024793389,"k":3.9117647058823533,"ca":152.95000000000002,"p":102.41000000000001,"osm":null,"lf":true},
    "NUTRAMIGEN_20": {"kcal":67,"pro":1.876,"fat":3.35,"cho":7.37,"na":1.3697259678120923,"k":2.090537084398977,"ca":75.71000000000001,"p":52.260000000000005,"osm":320,"lf":true},
    "HIQPEPTI_GASTRO_20": {"kcal":67,"pro":1.8090000000000002,"fat":3.551,"cho":6.968000000000001,"na":0.8160069595476295,"k":1.679283887468031,"ca":50.71900000000001,"p":28.341,"osm":220,"lf":true},
    "HIQPEPTI_GASTRO_22": {"kcal":73,"pro":1.971,"fat":3.8689999999999998,"cho":7.592,"na":0.8890822096563723,"k":1.8296675191815854,"ca":55.261,"p":30.878999999999998,"osm":null,"lf":true},
    "HIQPEPTI_GASTRO_24": {"kcal":80,"pro":2.16,"fat":4.24,"cho":8.32,"na":0.9743366681165726,"k":2.0051150895140664,"ca":60.56,"p":33.839999999999996,"osm":null,"lf":true},
    "HIQPEPTI_GASTRO_27": {"kcal":90,"pro":2.43,"fat":4.77,"cho":9.360000000000001,"na":1.096128751631144,"k":2.2557544757033248,"ca":68.13000000000001,"p":38.07,"osm":null,"lf":true},
    "INFATRINI_30": {"kcal":100,"pro":2.6,"fat":5.4,"cho":10.3,"na":1.6093953892996957,"k":2.557544757033248,"ca":99,"p":54,"osm":345,"lf":false},
    "FBM_INF_MIX": {"kcal":90.65,"pro":2.45,"fat":4.895,"cho":8.72,"na":1.601587646802958,"k":2.345127877237852,"ca":107.516,"p":56.9278,"osm":null,"lf":false}
  };
  const EN_NUTRIENTS = ["kcal","pro","fat","cho","na","k","ca","p"];
  function enFeedsUnknown(feeds) {
    return feeds.filter(f => f.mlPerDay > 0 && !EN_DB[f.key]).map(f => f.key);
  }
  function enMixPer100mL(feeds) {
    if (enFeedsUnknown(feeds).length > 0) return null;
    const given = feeds.filter(f => f.mlPerDay > 0);
    if (given.length < 2) return EN_DB[(given[0] || feeds[0]).key] || null;
    const total = given.reduce((s, f) => s + f.mlPerDay, 0);
    const mix = { osm: null, lf: given.every(f => EN_DB[f.key].lf) };
    for (const n of EN_NUTRIENTS) mix[n] = given.reduce((s, f) => s + EN_DB[f.key][n] * f.mlPerDay, 0) / total;
    return mix;
  }
  const ENTERAL_TARGETS = {
    protein: () => [3.5, 4.0],
    kcal: () => [115, 140],
    lipid: () => [4.8, 8.1],
    na: () => [3.0, 5.0],
    k: () => [2.3, 4.6],
    ca: () => [120, 200],
    p: () => [70, 115],
    peRatio: () => [2.8, 3.6],
    npePerG: () => [30, 40],
  };
  const KCMH_STOCK = {
    "d50w": {"gPerMl":0.5},
    "aminoven10": {"gPerMl":0.1},
    "aminoplasmal15": {"gPerMl":0.15},
    "smof20": {"gPerMl":0.2},
    "naCl": {"naMeqPerMl":3.42},
    "naAcetate": {"naMeqPerMl":3,"acetateMeqPerMl":null},
    "glycophos": {"naMeqPerMl":2,"pMgPerMl":31},
    "k2hpo4": {"kMeqPerMl":1,"pMgPerKMeq":15.5},
    "kCl": {"kMeqPerMl":2},
    "mgso4_10": {"mgMeqPerMl":0.812},
    "caGluconate": {"caMgPerMl":9.01755,"caMeqPerMl":0.45},
    "soluvit": {"mlPerKg":1,"maxMl":10},
    "peditrace": {"mlPerKg":1,"maxMl":15,"znMgPerMl":0.25},
    "znso4": {"znMgPerMl":1},
    "heparin": {"unitsPerMl":100}
  };
  const MG_MG_PER_MEQ = 12.1525;
  const FULL_EN_ML_KG = 120;
  const FULL_EN_NEEDS_FRACTION = 0.75;
  function fullEnNeeds(fraction = FULL_EN_NEEDS_FRACTION) {
    return { kcalKg: ENTERAL_TARGETS.kcal()[0] * fraction, proKg: ENTERAL_TARGETS.protein()[0] * fraction };
  }
  function fullEnReached({ mlKg = 0, kcalKg = 0, proKg = 0 } = {}, { fullMlKg = FULL_EN_ML_KG, fraction = FULL_EN_NEEDS_FRACTION } = {}) {
    const g = (v) => { const x = Number(v); return isFinite(x) ? Number(x.toPrecision(12)) : 0; };
    if (g(mlKg) >= fullMlKg) return true;
    const needs = fullEnNeeds(fraction);
    return g(kcalKg) >= needs.kcalKg && g(proKg) >= needs.proKg;
  }
  function displayNum(value, maxDecimals = 2) {
    if (value === null || value === undefined || value === "") return "—";
    const x = Number(value);
    if (!isFinite(x)) return "—";
    const p = Math.pow(10, maxDecimals);
    const scaled = Math.round(Math.abs(x) * p * 1e6) / 1e6;
    const r = Math.sign(x) * Math.round(scaled) / p;
    return String(r === 0 ? 0 : r);
  }
  const STICKER_SCHEMA_VERSION = 1;
  function stickerFigures(o) {
    const c = o && o.calc;
    if (!c || !c.solVol || !(c.totalTPN_mL > 0) || !(c.wtKg > 0) || c.wfiVol < 0) return null;
    const aaKey = c.aaStockKey;
    if (c.solVol.aa > 0 && aaKey !== "aminoven10" && aaKey !== "aminoplasmal15") return null;
    const n = displayNum;
    const wt = c.wtKg;
    const aa = (key, v) => (aaKey === key ? v : 0);
    const vit = (stock, inBag) => (inBag ? Math.min(stock.mlPerKg * wt, stock.maxMl) : 0);
    const date = normalizeDateStr(o.orderDate);
    const figures = {
      v: STICKER_SCHEMA_VERSION,
      constantsVersion: CONSTANTS_VERSION,
      orderDate: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "",
      dol: n(o.dol, 0),
      dosingWeightKg: n(wt, 2),
      factor: n(c.factor, 2),
      deliveredMl: n(c.totalTPN_mL, 1),
      deadMl: null,
      preparedMl: n(c.preparedVol, 1),
      stockMl: {
        d50w: n(c.d50wVol, 1),
        aminoven10: n(aa("aminoven10", c.solVol.aa), 1),
        amiparen10: "0",
        aminoplasmal15: n(aa("aminoplasmal15", c.solVol.aa), 1),
        nacl20: n(c.solVol.naCl, 1),
        glycophos: n(c.solVol.glycophos, 1),
        k2hpo4: n(c.solVol.k2hpo4, 1),
        naAcetate: n(c.solVol.naAcet, 1),
        kcl: n(c.solVol.kCl, 1),
        mgso4_10: n(c.solVol.mg, 1),
        caGluconate: n(c.solVol.ca, 1),
        soluvit: n(c.soluvitVol, 1),
        peditrace: n(c.peditrace_vol, 1),
        heparin: n(c.solVol.heparin, 1),
        wfi: n(c.wfiVol, 1),
        znso4: n(c.solVol.znso4, 1),
        addamel: o.inclAddamel ? null : "0",
      },
      delivered: {
        dextrosePct: n(o.dexPct, 2),
        dextroseG: n(c.dexG, 1),
        aminoAcidPct: n(c.osmIn ? c.osmIn.aaPct : 0, 2),
        aminoAcidG: {
          aminoven10: n(aa("aminoven10", c.aaG), 1),
          amiparen10: "0",
          aminoplasmal15: n(aa("aminoplasmal15", c.aaG), 1),
        },
        naMeq: n(c.naKg * wt, 1),
        kMeq: n(c.kKg * wt, 1),
        caMg: n(o.caPerKg * wt, 1),
        mgMg: n(o.mgPerKg * MG_MG_PER_MEQ * wt, 1),
        phosphateMg: n(c.pTotal_mg, 1),
        acetateMeq: n((o.naAcet || 0) * wt, 1),
        clMeq: n(((o.naCl || 0) + (o.kCl || 0)) * wt, 1),
        znMg: n(c.znTotal_mg, 1),
        soluvitMl: n(vit(KCMH_STOCK.soluvit, c.soluvitVol > 0), 1),
        peditraceMl: n(vit(KCMH_STOCK.peditrace, c.peditrace_vol > 0), 1),
        addamelMl: o.inclAddamel ? null : "0",
        heparinUnits: n(o.heparinUmL * c.totalTPN_mL, 1),
        osmolarity: n(c.osm, 0),
        kcal: n(c.dexKcal + c.aaKcal, 0),
      },
    };
    figures.deadMl = n(Number(figures.preparedMl) - Number(figures.deliveredMl), 1);
    const dash = (x) => x === "—" || (typeof x === "string" && (x[0] === "-" || x.length > 12)) || (x !== null && typeof x === "object" && Object.values(x).some(dash));
    const { constantsVersion, orderDate, ...printed } = figures;
    if (dash(printed)) return null;
    return {
      ...figures,
      critical: o.critOverride
        ? { alerts: (o.critOverride.alerts || []).map(String), reason: String(o.critOverride.reason || "") }
        : null,
    };
  }
  const LIPID_IV_KCAL_PER_G = 10;
  const DEX_PERIPHERAL_MAX_PCT = 12.5;
  function estimateOsmolarity({ dexPct, aaPct, naMeqPerL, kMeqPerL, caMgPerL = 0, mgMeqPerL = 0 }) {
    return (
      50  * dexPct     +
      100 * aaPct      +
      2   * naMeqPerL  +
      2   * kMeqPerL   +
      1.4 * (caMgPerL / 20) +
      1   * mgMeqPerL
    );
  }
  const _BKK_DATE_FMT = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Bangkok" });
  function normalizeDateStr(val) {
    if (val == null || val === "") return "";
    if (val instanceof Date) return isNaN(val) ? "" : _BKK_DATE_FMT.format(val);
    const s = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    const d = new Date(s);
    return isNaN(d) ? s : _BKK_DATE_FMT.format(d);
  }
  function vitaminMlPerDay(stockKey, wtKg) {
    const s = KCMH_STOCK[stockKey];
    return Math.min(s.mlPerKg * wtKg, s.maxMl);
  }
  function preparedVolFor(totalTPN_mL, deadVol_mL) {
    const delivered = Number(totalTPN_mL) || 0, dead = Number(deadVol_mL) || 0;
    if (!(delivered > 0)) return 0;
    if (!(dead > 0)) return delivered;
    const sum = Math.round((delivered + dead) * 100) / 100;
    return Math.floor(sum / 10) * 10 + 10;
  }
  const roundMl = (n) => Number(displayNum(n, 1));
  const roundWholeMl = (n) => Number(displayNum(n, 0));
  const EN_NO_FEED = {"kcal":0,"pro":0,"fat":0,"cho":0,"na":0,"k":0,"ca":0,"p":0,"osm":null,"lf":false};
  function orderFeeds(o, oneFeed) {
    return [
      { key: o.enType, mlPerDay: o.enVol * o.enFreq },
      { key: o.enType2, mlPerDay: oneFeed ? 0 : o.enVol2 * o.enFreq2 },
    ];
  }
  function computeOrder(D, {
    wtKg, fluidTargetPerKg, otherIV_mL, drug_mL,
    totalTPN_mL, deadVol_mL, dexPct, aaPerKg, aaStockKey, lipidPerKg,
    naCl, naAcet, glycophosP, kCl, k2hpo4, mgPerKg, caPerKg, extraP_mg_kg,
    enFeeds, isMEN, route, inclSoluvit, inclPeditrace, znPerKg, heparinUmL,
  }) {
    const S = D.KCMH_STOCK;
    if (!wtKg) {
      const en0 = D.enMixPer100mL(enFeeds) || EN_NO_FEED;
      const sv0 = { naCl:0, naAcet:0, glycophos:0, kCl:0, k2hpo4:0, ca:0, mg:0,
        heparin:0, znso4:0, aa:0, lipidSMOF:0 };
      return { wtKg:0, totalTPN_mL, lipidVol:0, lipidBagVol:0, vitalipidVol:0,
        enVolTotal:0, enVolPerKg:0, enKcal:0, enCounted:0, en:en0, useEnteralTargets:false,
        enFeedKg:{ kcal:0, pro:0, na:0, k:0, ca:0, p:0 }, aaStockKey,
        prescribedFluid:0, totalFluidPerKg:0, remaining:0,
        gir:0, dexG:0, aaG:0, lipidG:0,
        naKg:0, kKg:0, caKg:0, pKg:0, caP:0, caFromEN:0, pFromEN:0,
        naTotalDelivered:0, kTotalDelivered:0,
        proteinKg:0, lipidKgTotal:0, kcalKg:0, totalKcal:0, tpnKcal:0,
        kcalProtPct:0, kcalFatPct:0, kcalChoPct:0,
        npeN:0, peRatio:0, osm:300,
        pTotal_mg:0, p_glycophos:0, p_k2hpo4:0, na_glycophos:0, isMEN,
        d50wVol:0, soluvitVol:0, peditrace_vol:0, solVol:sv0,
        componentVol:0, wfiVol:0, dexGPerKg:0, kMeqPerL:0,
        preparedVol: D.preparedVolFor(totalTPN_mL, deadVol_mL), deadVol_mL, overfill:1, factor:0,
        deliveredFrac:1, dexG_bag:0, aaG_bag:0,
        bag:{ na_mEq:0, k_mEq:0, ca_mg:0, mg_mEq:0, p_mg:0, heparin_units:0 },
        znPeditrace_mg:0, znSO4_mg:0, znSO4_bag_mg:0, znTotal_mg:0,
      };
    }
    const preparedVol = D.preparedVolFor(totalTPN_mL, deadVol_mL);
    const overfill = totalTPN_mL > 0 ? preparedVol / totalTPN_mL : 1;
    const factor = wtKg * overfill;
    const deliveredFrac = overfill > 0 ? 1 / overfill : 1;
    const aaG = aaPerKg * wtKg;
    const aaG_bag = aaPerKg * factor;
    const lipidG = lipidPerKg * wtKg;
    const lipidVol = lipidG / 0.20;
    const vitalipidVol = lipidPerKg > 0 ? Math.max(1, Math.floor(Math.min(4 * wtKg, 10) + 1e-9)) : 0;
    const lipidBagVol = lipidVol + vitalipidVol;
    const dexG = totalTPN_mL * dexPct / 100;
    const dexG_bag = preparedVol * dexPct / 100;
    const gir = dexG * 1000 / (1440 * wtKg);
    const na_glycophos = glycophosP * S.glycophos.naMeqPerMl;
    const p_glycophos  = glycophosP * wtKg * S.glycophos.pMgPerMl;
    const p_k2hpo4 = k2hpo4 * wtKg * S.k2hpo4.pMgPerKMeq;
    const pTotal_mg = p_glycophos + p_k2hpo4 + extraP_mg_kg * wtKg;
    const naKg = naCl + naAcet + na_glycophos;
    const kKg = kCl + k2hpo4;
    const pKg_tpn = pTotal_mg / wtKg;
    const en = D.enMixPer100mL(enFeeds) || EN_NO_FEED;
    const enVolTotal = enFeeds.reduce((s, f) => s + f.mlPerDay, 0);
    const enVolPerKg = enVolTotal / wtKg;
    const enCounted = isMEN ? 0 : enVolTotal;
    const enKcal = enCounted / 100 * en.kcal;
    const enProteinG = enCounted / 100 * en.pro;
    const enLipidG = enCounted / 100 * en.fat;
    const useEnteralTargets = D.fullEnReached({ mlKg: enCounted / wtKg, kcalKg: enKcal / wtKg, proKg: enProteinG / wtKg },
      { fullMlKg: D.FULL_EN_ML_KG, fraction: D.FULL_EN_NEEDS_FRACTION });
    const enFeedKg = {
      kcal: enVolTotal / 100 * en.kcal / wtKg, pro: enVolTotal / 100 * en.pro / wtKg,
      na:   enVolTotal / 100 * en.na   / wtKg, k:   enVolTotal / 100 * en.k   / wtKg,
      ca:   enVolTotal / 100 * en.ca   / wtKg, p:   enVolTotal / 100 * en.p   / wtKg,
    };
    const targetFluid_mLd = fluidTargetPerKg * wtKg;
    const prescribedFluid = totalTPN_mL + lipidBagVol + otherIV_mL + drug_mL + enCounted;
    const remaining = targetFluid_mLd - prescribedFluid;
    const totalFluidPerKg = prescribedFluid / wtKg;
    const dexKcal = dexG * 3.4;
    const aaKcal = aaG * 4;
    const lipidKcal = lipidG * D.LIPID_IV_KCAL_PER_G;
    const tpnKcal = dexKcal + aaKcal + lipidKcal;
    const totalKcal = tpnKcal + enKcal;
    const kcalKg = totalKcal / wtKg;
    const totalProteinG = aaG + enProteinG;
    const proteinKg = totalProteinG / wtKg;
    const totalLipidG = lipidG + enLipidG;
    const lipidKgTotal = totalLipidG / wtKg;
    const kcalCho = (dexKcal + enCounted / 100 * en.cho * 4) / wtKg;
    const kcalPro = (aaKcal + enProteinG * 4) / wtKg;
    const kcalFat = (lipidKcal + enLipidG * 9) / wtKg;
    const kcalProtPct = kcalKg > 0 ? kcalPro / kcalKg * 100 : 0;
    const kcalFatPct = kcalKg > 0 ? kcalFat / kcalKg * 100 : 0;
    const kcalChoPct = kcalKg > 0 ? kcalCho / kcalKg * 100 : 0;
    const nonProteinKcal = totalKcal - totalProteinG * 4;
    const npeN = totalProteinG > 0 ? nonProteinKcal / totalProteinG : 0;
    const peRatio = totalKcal > 0 ? totalProteinG / totalKcal * 100 : 0;
    const naFromEN = en.na * enCounted / 100 / wtKg;
    const kFromEN = en.k * enCounted / 100 / wtKg;
    const caFromEN = en.ca * enCounted / 100 / wtKg;
    const pFromEN = en.p * enCounted / 100 / wtKg;
    const totalCaMg_combined = (caPerKg + caFromEN) * wtKg;
    const totalPMg_combined  = pTotal_mg + pFromEN * wtKg;
    const caP = totalPMg_combined > 0
      ? totalCaMg_combined / totalPMg_combined
      : (totalCaMg_combined > 0 ? Infinity : 0);
    const d50wExact = dexG_bag / S.d50w.gPerMl;
    let d50wVol = 0;
    if (dexG_bag > 0) {
      if (!(deadVol_mL > 0)) {
        d50wVol = roundMl(d50wExact);
      } else {
        d50wVol = roundWholeMl(d50wExact);
        const bagPct = (ml) => ml * S.d50w.gPerMl / preparedVol * 100;
        if (route !== "central" && dexPct <= D.DEX_PERIPHERAL_MAX_PCT && bagPct(d50wVol) > D.DEX_PERIPHERAL_MAX_PCT + 1e-9) {
          d50wVol = Math.floor(d50wExact + 1e-9);
        }
      }
    }
    const soluvitVol    = inclSoluvit   && totalTPN_mL > 0 ? roundMl(D.vitaminMlPerDay("soluvit",   wtKg) * overfill) : 0;
    const peditrace_vol = inclPeditrace && totalTPN_mL > 0 ? roundMl(D.vitaminMlPerDay("peditrace", wtKg) * overfill) : 0;
    const znPeditrace_mg = inclPeditrace && totalTPN_mL > 0
      ? D.vitaminMlPerDay("peditrace", wtKg) * S.peditrace.znMgPerMl : 0;
    const znSO4_mg = znPerKg * wtKg;
    const znSO4_bag_mg = znPerKg * factor;
    const znTotal_mg = znPeditrace_mg + znSO4_mg;
    const solVol = {
      naCl:      naCl   > 0 ? roundMl(naCl   * factor / S.naCl.naMeqPerMl     ) : 0,
      naAcet:    naAcet > 0 ? roundMl(naAcet * factor / S.naAcetate.naMeqPerMl) : 0,
      glycophos: roundMl(glycophosP * factor),
      kCl:       kCl    > 0 ? roundMl(kCl    * factor / S.kCl.kMeqPerMl       ) : 0,
      k2hpo4:    k2hpo4 > 0 ? roundMl(k2hpo4 * factor / S.k2hpo4.kMeqPerMl    ) : 0,
      ca:        caPerKg> 0 ? roundMl(caPerKg* factor / S.caGluconate.caMgPerMl) : 0,
      mg:        mgPerKg> 0 ? roundMl(mgPerKg* factor / S.mgso4_10.mgMeqPerMl ) : 0,
      heparin:   heparinUmL > 0 ? roundMl(heparinUmL * preparedVol / S.heparin.unitsPerMl) : 0,
      znso4:     znPerKg > 0 ? roundMl(znSO4_bag_mg / S.znso4.znMgPerMl) : 0,
      aa:        roundWholeMl(aaG_bag / S[aaStockKey].gPerMl),
      lipidSMOF: roundMl(lipidG / S.smof20.gPerMl),
    };
    const bag = {
      na_mEq: (naCl + naAcet + glycophosP * S.glycophos.naMeqPerMl) * factor,
      k_mEq:  (kCl + k2hpo4) * factor,
      ca_mg:  caPerKg * factor,
      mg_mEq: mgPerKg * factor,
      p_mg:   (glycophosP * S.glycophos.pMgPerMl + k2hpo4 * S.k2hpo4.pMgPerKMeq + extraP_mg_kg) * factor,
      heparin_units: heparinUmL * preparedVol,
    };
    const componentHundredths = Math.round((
      d50wVol + solVol.aa + solVol.naCl + solVol.naAcet + solVol.glycophos +
      solVol.k2hpo4 + solVol.kCl + solVol.mg + solVol.ca +
      soluvitVol + peditrace_vol + solVol.znso4 + solVol.heparin
    ) * 100);
    const componentVol = Math.round(componentHundredths / 10) / 10;
    const wfiExact = parseFloat((Number(D.displayNum(preparedVol, 1)) - componentVol).toFixed(1));
    const wfiVol = wfiExact < 0 ? wfiExact : roundWholeMl(wfiExact);
    const dexGPerKg = dexG / wtKg;
    const kMeqPerL  = preparedVol > 0 ? bag.k_mEq / (preparedVol / 1000) : 0;
    const osmIn = {
      dexPct,
      aaPct:      aaG > 0 && totalTPN_mL > 0 ? aaG / totalTPN_mL * 100 : 0,
      naMeqPerL:  totalTPN_mL > 0 ? naKg    * wtKg / (totalTPN_mL / 1000) : 0,
      kMeqPerL,
      caMgPerL:   totalTPN_mL > 0 ? caPerKg * wtKg / (totalTPN_mL / 1000) : 0,
      mgMeqPerL:  totalTPN_mL > 0 ? mgPerKg * wtKg / (totalTPN_mL / 1000) : 0,
    }, osm = D.estimateOsmolarity(osmIn);
    return {
      wtKg, totalTPN_mL, lipidVol, lipidBagVol, vitalipidVol,
      enVolTotal, enVolPerKg, enKcal, enCounted, en, useEnteralTargets, enFeedKg, aaStockKey, enProteinG,
      prescribedFluid, totalFluidPerKg, remaining,
      gir, dexG, aaG, lipidG, dexKcal, aaKcal, lipidKcal,
      naKg, kKg, caKg: caPerKg + caFromEN, pKg: pKg_tpn + pFromEN, caP,
      caFromEN, pFromEN,
      naTotalDelivered: naKg + naFromEN, kTotalDelivered: kKg + kFromEN,
      proteinKg, lipidKgTotal, kcalKg, totalKcal, tpnKcal,
      kcalProtPct, kcalFatPct, kcalChoPct,
      npeN, peRatio, osm, osmIn,
      pTotal_mg, p_glycophos, p_k2hpo4, na_glycophos, isMEN,
      d50wVol, soluvitVol, peditrace_vol, solVol,
      componentVol, wfiVol, dexGPerKg, kMeqPerL,
      preparedVol, deadVol_mL, overfill, factor, deliveredFrac, dexG_bag, aaG_bag, bag,
      znPeditrace_mg, znSO4_mg, znSO4_bag_mg, znTotal_mg,
    };
  }
  function orderTotalsOf(calc) {
    return {
      fluid: calc.totalFluidPerKg, gir: calc.gir,
      pro: calc.proteinKg, kcal: calc.kcalKg, na: calc.naTotalDelivered, k: calc.kTotalDelivered,
      ca: calc.caKg, p: calc.pKg, enVolPerKg: calc.enVolPerKg,
    };
  }
  const D = { DEX_PERIPHERAL_MAX_PCT, FULL_EN_ML_KG, FULL_EN_NEEDS_FRACTION, KCMH_STOCK, LIPID_IV_KCAL_PER_G, displayNum, enMixPer100mL, estimateOsmolarity, fullEnReached, preparedVolFor, vitaminMlPerDay };
  return { CONSTANTS_VERSION, computeOrder: (o) => computeOrder(D, o), orderFeeds, orderTotalsOf, stickerFigures };
}
// ── end of the generated order calculation ──
