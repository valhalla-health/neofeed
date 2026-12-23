// A sign-in lasts 3 days on the same device, and an account has one active device
// (Pp, 2026-12-18; it replaces the 12 h cap of SEC-B9 and the 30-minute idle logout).
//
//   • CacheService cannot hold a value past 6 h, so createSession also writes ONE
//     durable Script Property per user ("sess3_" + address hash); verifyToken
//     reloads the session from it when the cache has let go.
//   • The cap is absolute: 3 days from issue, then SessionMaxAge.
//   • A later sign-in bumps the device part of the epoch ("P.D"), so every earlier
//     token fails the SAME epoch comparison verifyToken already makes on each
//     request, cache hit or not, with reason SignedInElsewhere. No extra
//     Script Properties read.
//   • Logout, password-change revocation and the staff re-check still work.
//
// Unlike verify-gas-session-revocation.cjs this double has REAL SHA-256 and
// UUIDs, because the durable record is found by the token's own address hash.
// Run with plain `node test/verify-gas-session-3day.cjs`.
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const crypto = require('crypto');

let pass = 0, fail = 0;
function eq(name, got, want) {
  const ok = Object.is(got, want);
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(62)} got ${JSON.stringify(got)}  want ${JSON.stringify(want)}`);
  ok ? pass++ : fail++;
}
function ok(name, cond) { eq(name, !!cond, true); }

const STAFF_HEADER = ['email','role','name','active','password_hash','salt','must_change_password','temp_password'];
let staffRows = [];
const staffSheet = {
  getDataRange: () => ({ getValues: () => [STAFF_HEADER, ...staffRows].map(r => r.slice()) }),
  getRange() { return { setValue() {}, setValues() {}, clearContent() {}, getValue: () => '', getValues: () => [[]] }; },
  appendRow() {}, getMaxColumns: () => 8, getLastRow: () => staffRows.length + 1,
};

let cacheStore = new Map();
const cacheDouble = {
  get: (k) => (cacheStore.has(k) ? cacheStore.get(k) : null),
  put: (k, v) => { cacheStore.set(k, v); },
  remove: (k) => { cacheStore.delete(k); },
};
let props = new Map();
let propReads = [];
let propsThrow = false;
const propsApi = {
  getProperty: (k) => { if (propsThrow) throw new Error('Service error: PropertiesService'); propReads.push(k); return props.has(k) ? props.get(k) : null; },
  setProperty: (k, v) => { props.set(k, String(v)); },
  deleteProperty: (k) => { props.delete(k); },
  getProperties: () => Object.fromEntries(props),
};

// A clock the test moves: the context's Date.now() is realNow + skew.
let skew = 0;
let lockTaken = 0, lockHeld = false, lockOverlap = false;
const RealDate = Date;
class SkewDate extends RealDate {
  constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + skew); }
  static now() { return RealDate.now() + skew; }
}

const sandbox = {
  SpreadsheetApp: { openById: () => ({ getSheetByName: () => staffSheet, insertSheet: () => staffSheet }) },
  Utilities: {
    getUuid: () => crypto.randomUUID(),
    computeHmacSha256Signature: () => [], base64Encode: () => '',
    computeDigest: (alg, value) => Array.from(crypto.createHash('sha256').update(String(value), 'utf8').digest()).map(b => (b > 127 ? b - 256 : b)),
    DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
  },
  PropertiesService: { getScriptProperties: () => propsApi },
  CacheService: { getScriptCache: () => cacheDouble },
  LockService: { getScriptLock: () => ({ waitLock() { lockTaken++; if (lockHeld) lockOverlap = true; lockHeld = true; }, releaseLock() { lockHeld = false; } }) },
  UrlFetchApp: { fetch: () => ({ getResponseCode: () => 200, getContentText: () => '{}' }) },
  ContentService: { createTextOutput: (t) => ({ setMimeType() {}, text: t }), MimeType: { JSON: 'json' } },
  Logger: { log() {} },
  console,
  Date: SkewDate,
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas-backend.gs'), 'utf8'), sandbox);

function reset(rows) {
  staffRows = rows; cacheStore = new Map(); skew = 0; propReads = []; propsThrow = false;
  props = new Map([['SPREADSHEET_ID', 'sheet-id'], ['CLIENT_ID', 'client-id.apps.googleusercontent.com']]);
}
const H = 60 * 60 * 1000, DAY = 24 * H;
const DOCTOR = ['doc@hospital.th', 'doctor', 'Doc', true, 'h', 's', false, ''];
const NURSE  = ['nurse@hospital.th', 'nurse', 'Nan', true, 'h', 's', false, ''];
const login = (email = 'doc@hospital.th', role = 'doctor', name = 'Doc', must = false, how = 'password') =>
  sandbox.createSession(email, role, name, must, how);
const forgetStaff = () => [...cacheStore.keys()].filter(k => k.startsWith('staffrc_')).forEach(k => cacheStore.delete(k));
const check = (token) => { const info = {}; const u = sandbox.verifyToken(token, info); return { u, reason: info.reason, info }; };

console.log('\n── the durable record ──');
reset([DOCTOR]);
let a = login();
const recKey = 'sess3_' + crypto.createHash('sha256').update('doc@hospital.th').digest('hex');
ok('1.1 a token is "<uuid>.<address hash>"', /^[0-9a-f-]{36}\.[0-9a-f]{64}$/.test(a));
ok('1.2 the session is in the cache', cacheStore.has('sess_' + a));
ok('1.3 and in ONE per-user Script Property', props.has(recKey));
ok('1.4 the record holds the token hash, never the token', !props.get(recKey).includes(a) && props.get(recKey).includes(crypto.createHash('sha256').update(a).digest('hex')));
eq('1.5 the cap is 3 days', sandbox.SESSION_MAX_AGE_MS, 3 * DAY);
ok('1.6 the first sign-in sets epoch "0.<tag>"', /^0\.[0-9a-f]{12}$/.test(sandbox.getUserEpoch('doc@hospital.th')));
ok('1.7 the record keeps no role or name', !('role' in JSON.parse(props.get(recKey)).session) && !('name' in JSON.parse(props.get(recKey)).session));

console.log('\n── still signed in after the cache has let go (6 h) ──');
cacheStore.delete('sess_' + a);
let r = check(a);
ok('2.1 a cache miss reloads the session from the record', r.u !== null && r.u.email === 'doc@hospital.th');
ok('2.2 and puts it back in the cache', cacheStore.has('sess_' + a));
eq('2.3 same device 2 days later, cache long gone', (() => { skew = 2 * DAY; cacheStore.delete('sess_' + a); return check(a).u !== null; })(), true);
eq('2.4 no idle logout: 2 d 23 h still valid', (() => { skew = 3 * DAY - H; cacheStore.delete('sess_' + a); return check(a).u !== null; })(), true);

console.log('\n── the 3-day cap is absolute ──');
skew = 3 * DAY + 60 * 1000;
r = check(a);
eq('3.1 3 days + 1 min: refused', r.u, null);
eq('3.2 with reason SessionMaxAge', r.reason, 'SessionMaxAge');
ok('3.3 cache entry removed', !cacheStore.has('sess_' + a));
ok('3.4 durable record removed', !props.has(recKey));
// sliding use must not extend it: a session used every hour still ends at 3 days
reset([DOCTOR]);
a = login();
for (let h = 1; h <= 71; h++) { skew = h * H; if (check(a).u === null) break; }
ok('3.5 used hourly for 71 h: still valid', check(a).u !== null);
skew = 73 * H;
eq('3.6 …and refused at 73 h however busy', check(a).reason, 'SessionMaxAge');
// a cache-expired session past the cap says the same
reset([DOCTOR]);
a = login(); cacheStore.delete('sess_' + a); skew = 4 * DAY;
eq('3.7 cache gone + past the cap: SessionMaxAge', check(a).reason, 'SessionMaxAge');

console.log('\n── one active device per account ──');
reset([DOCTOR, NURSE]);
const devA = login();
const devAEpoch = sandbox.getUserEpoch('doc@hospital.th');
ok('4.1 device A is valid', check(devA).u !== null);
const devB = login();
ok('4.2 epoch moved to a new tag', sandbox.getUserEpoch('doc@hospital.th') !== devAEpoch && sandbox.getUserEpoch('doc@hospital.th').startsWith('0.'));
r = check(devA);
eq('4.3 device A (cache hit) is refused', r.u, null);
eq('4.4 …with reason SignedInElsewhere', r.reason, 'SignedInElsewhere');
ok('4.5 device B is valid', check(devB).u !== null);
// the old device's cache has also let go: the record's `prev` still tells it why
const devA2 = login('doc@hospital.th'); // third sign-in: A is now two back, B one back
cacheStore.delete('sess_' + devB);
r = check(devB);
eq('4.6 one back, cache gone: refused', r.u, null);
eq('4.7 …and still told why', r.reason, 'SignedInElsewhere');
ok('4.8 the newest device is valid', check(devA2).u !== null);
// another account is untouched
const nurseTok = login('nurse@hospital.th', 'nurse', 'Nan');
login('doc@hospital.th');
ok('4.9 another account\'s session is not affected', check(nurseTok).u !== null);
// an old token whose cache has let go and is two generations back: plain refusal, no reason
reset([DOCTOR]);
const g1 = login(); login(); login();
cacheStore.delete('sess_' + g1);
r = check(g1);
eq('4.10 two back + cache gone: refused', r.u, null);
eq('4.11 …without a reason (never a false "elsewhere")', r.reason, undefined);

console.log('\n── the supersession check reuses the epoch read ──');
reset([DOCTOR]);
const t = login();
check(t);                      // warm the staff cache
propReads = [];
check(t);
eq('5.1 a cache-hit request reads Script Properties once', propReads.length, 1);
ok('5.2 and that read is the epoch', propReads[0].startsWith('epoch2_'));

console.log('\n── logout ──');
reset([DOCTOR]);
const oldDev = login(), newDev = login();
// the old device signs out after being replaced: it must not end the new session
sandbox._dropSessionRecord(oldDev); cacheStore.delete('sess_' + oldDev);
ok('6.1 a superseded device\'s logout leaves the new session valid', check(newDev).u !== null);
ok('6.2 and its record', props.has(recKey));
sandbox._dropSessionRecord(newDev); cacheStore.delete('sess_' + newDev);
ok('6.3 the current device\'s logout removes the record', !props.has(recKey));
eq('6.4 and the token is refused even if it were still cached elsewhere', check(newDev).u, null);

console.log('\n── password change still revokes, with no "elsewhere" notice ──');
reset([DOCTOR]);
const p1 = login();
sandbox.bumpUserEpoch('doc@hospital.th');
r = check(p1);
eq('7.1 the old token is refused at once', r.u, null);
eq('7.2 plain Unauthorized, no SignedInElsewhere', r.reason, undefined);
const p2 = login();                       // what changePassword does after the bump
ok('7.3 epoch is "<password count>.<tag>" = "1.<tag>"', /^1\.[0-9a-f]{12}$/.test(sandbox.getUserEpoch('doc@hospital.th')));
ok('7.4 the re-issued token is valid', check(p2).u !== null);
const p3 = login();
r = check(p2);
eq('7.5 then another device still reads "elsewhere"', r.reason, 'SignedInElsewhere');
ok('7.6 and a legacy-format epoch compares as before', sandbox._epochParts('5.ab').p === '5' && sandbox._epochParts('7').d === '');

console.log('\n── staff re-check and the temp-password gate survive a record reload ──');
reset([DOCTOR]);
let s = login('doc@hospital.th', 'doctor', 'Doc', false, 'password');
cacheStore.delete('sess_' + s);
staffRows = [['doc@hospital.th', 'doctor', 'Doc', false, 'h', 's', false, '']];   // disabled
forgetStaff();
eq('8.1 a disabled account is refused after a record reload', check(s).u, null);
reset([['doc@hospital.th', 'doctor', 'Doc', true, 'h', 's', true, 'Temp1234']]);
s = login('doc@hospital.th', 'doctor', 'Doc', true, 'password');
cacheStore.delete('sess_' + s);
eq('8.2 a temp-password session still reads mustChangePassword', check(s).u?.mustChangePassword, true);
reset([['doc@hospital.th', 'nurse', 'Doc', true, 'h', 's', false, '']]);
s = login('doc@hospital.th', 'doctor', 'Doc'); cacheStore.delete('sess_' + s);
eq('8.3 a demotion is read fresh after a record reload', check(s).u?.role, 'nurse');

console.log('\n── two sign-ins that overlap still leave one device ──');
reset([DOCTOR]);
{
  // Both sign-ins read the epoch before either wrote it (what an unlocked overlap does).
  const real = propsApi.getProperty; let stale = null;
  const e0 = login(); // current epoch
  const before = sandbox.getUserEpoch('doc@hospital.th');
  propsApi.getProperty = (k) => (k.startsWith('epoch2_') && stale !== null ? stale : real(k));
  stale = before;
  const x = login(); const y = login();
  propsApi.getProperty = real;
  const okCount = [x, y].filter(tk => check(tk).u !== null).length;
  eq('9.0 of two overlapping sign-ins, exactly one token is live', okCount, 1);
}

console.log('\n── a pharmacy account is exempt (TPN room, shared PCs) ──');
reset([['rx@hospital.th', 'pharmacy', 'Rx', true, 'h', 's', false, '']]);
const rx1 = login('rx@hospital.th', 'pharmacy', 'Rx');
const rx2 = login('rx@hospital.th', 'pharmacy', 'Rx');
ok('9.1 two pharmacy PCs stay signed in together', check(rx1).u !== null && check(rx2).u !== null);
ok('9.2 and no durable record is written for them', !props.has('sess3_' + crypto.createHash('sha256').update('rx@hospital.th').digest('hex')));

console.log('\n── epoch writes run under the script lock; a re-enabled account is not revived ──');
reset([DOCTOR]);
lockTaken = 0; lockHeld = false; lockOverlap = false;
login();
ok('11.1 a sign-in takes the script lock', lockTaken >= 1);
eq('11.2 and releases it', lockHeld, false);
lockTaken = 0;
sandbox.bumpUserEpoch('doc@hospital.th');
ok('11.3 a password-change bump takes it too', lockTaken === 1 && !lockHeld);
eq('11.4 the lock is never taken twice at once (no re-entry)', lockOverlap, false);
reset([DOCTOR]);
const rv = login();
staffRows = [['doc@hospital.th', 'doctor', 'Doc', false, 'h', 's', false, '']]; forgetStaff();
eq('11.5 a disabled account is refused', check(rv).u, null);
ok('11.6 and its durable record is dropped', !props.has(recKey));
staffRows = [DOCTOR]; forgetStaff(); cacheStore.delete('sess_' + rv);
eq('11.7 re-enabled within 3 days, the old token stays dead', check(rv).u, null);

console.log('\n── a busy lock during a password change changes nothing ──');
reset([['doc@hospital.th', 'doctor', 'Doc', true, sandbox.hashPwdV2('Old-Password-1', 'salt-1'), 'salt-1', false, '']]);
{
  const tok = login();
  const getRange = staffSheet.getRange; let wrote = 0;
  staffSheet.getRange = () => ({ setValue() { wrote++; }, setValues() { wrote++; }, clearContent() {}, getValue: () => 'doc@hospital.th', getValues: () => [['doc@hospital.th']] });
  const realLock = sandbox.LockService.getScriptLock;
  let calls = 0;
  // the password-attempt counter takes the lock first; the epoch lock is the next one
  sandbox.LockService.getScriptLock = () => ({ waitLock() { calls++; if (calls > 1) throw new Error('Lock timeout'); }, releaseLock() {} });
  const res = JSON.parse(sandbox.doPost({ postData: { contents: JSON.stringify({ action: 'changePassword', token: tok, currentPassword: 'Old-Password-1', oldPassword: 'Old-Password-1', newPassword: 'New-Password-2026' }) } }).text);
  sandbox.LockService.getScriptLock = realLock; staffSheet.getRange = getRange;
  eq('12.1 the reply is Busy', res.code, 'Busy');
  eq('12.2 and the Staff row was not written', wrote, 0);
}

console.log('\n── the TPN room page does not end the main-app session ──');
reset([['boss@hospital.th', 'admin', 'Boss', true, 'h', 's', false, '']]);
{
  const main = login('boss@hospital.th', 'admin', 'Boss');
  const room = sandbox.createSession('boss@hospital.th', 'admin', 'Boss', false, 'password', 'tpnRoom');
  ok('13.1 the main-app session is still live', check(main).u !== null);
  ok('13.2 and the TPN room session is live', check(room).u !== null);
  const again = login('boss@hospital.th', 'admin', 'Boss');
  ok('13.3 a later main sign-in does not end the TPN room one', check(room).u !== null);
  eq('13.4 but ends the earlier main one', check(main).reason, 'SignedInElsewhere');
  const post = (action) => JSON.parse(sandbox.doPost({ postData: { contents: JSON.stringify({ action, token: room }) } }).text);
  eq('13.5 a TPN room session cannot read the registry', post('getActivePatients').error, 'Forbidden');
  sandbox.bumpUserEpoch('boss@hospital.th');
  eq('13.6 a password change still ends it', check(room).u, null);
  eq('13.7 and ends the main one', check(again).u, null);
}

console.log('\n── a TPN room sign-in carries no registry ──');
{
  const reply = (surface) => JSON.parse(sandbox._loginReply({ status: 'ok', role: 'admin', email: 'boss@hospital.th' }, { wantSync: true, surface }, sandbox._timer(), undefined).text);
  eq('13.8 no embedded sync for the TPN room', reply('tpnRoom').sync, undefined);
}

console.log('\n── old session records are swept ──');
reset([DOCTOR, NURSE]);
{
  const old = login();
  skew = 2 * DAY;
  const fresh = login('nurse@hospital.th', 'nurse', 'Nan');
  skew = 3 * DAY + H;
  const epochKeys = [...props.keys()].filter(k => k.startsWith('epoch')).length;
  eq('14.1 one record is past the cap and removed', sandbox.purgeSessionRecords(), 1);
  ok('14.2 the newer record stays', [...props.keys()].filter(k => k.startsWith('sess3_')).length === 1);
  eq('14.3 epoch keys and config are untouched', [...props.keys()].filter(k => k.startsWith('epoch')).length, epochKeys);
  ok('14.4 the newer session still works after a cache miss', (cacheStore.delete('sess_' + fresh), check(fresh).u !== null));
}

console.log('\n── odd tokens and a service failure ──');
reset([DOCTOR]);
const real = login();
// Always a different last digit: a fixed '0' was the real token one run in 16.
const forged = real.split('.')[0].replace(/.$/, c => (c === '0' ? '1' : '0')) + '.' + real.split('.')[1];
eq('9.1 a token with the right address hash but a wrong uuid is refused', check(forged).u, null);
eq('9.2 a token that is not our shape is refused', check('not-a-token-at-all-xx').u, null);
cacheStore.delete('sess_' + real);
propsThrow = true;
r = check(real);
eq('9.3 Script Properties failing is ServiceUnavailable, not a logout', r.info.serviceUnavailable, true);
propsThrow = false;
ok('9.4 and the session works again once it recovers', check(real).u !== null);
// a session issued before this deploy: cache only, plain epoch, no record
reset([DOCTOR]);
cacheStore.set('sess_legacy-token-12345', JSON.stringify({ email: 'doc@hospital.th', role: 'doctor', name: 'Doc', epoch: '0', mustChangePassword: false, authMethod: 'password', issuedAt: Date.now() }));
ok('9.5 a pre-deploy session keeps working', check('legacy-token-12345').u !== null);
login();
eq('9.6 and is signed out by the next login with the new reason', check('legacy-token-12345').reason, 'SignedInElsewhere');

console.log('\n── the answer the client reads ──');
reset([DOCTOR]);
const d1 = login(); login();
const answer = JSON.parse(sandbox.doPost({ postData: { contents: JSON.stringify({ action: 'getActivePatients', token: d1 }) } }).text);
eq('10.1 doPost answers Unauthorized', answer.error, 'Unauthorized');
eq('10.2 with reason SignedInElsewhere', answer.reason, 'SignedInElsewhere');

console.log(`\n${fail === 0 ? 'GAS SESSION 3-DAY: ALL PASS' : `GAS SESSION 3-DAY: ${fail} FAILED`} (${pass} passed)`);
process.exit(fail === 0 ? 0 : 1);
