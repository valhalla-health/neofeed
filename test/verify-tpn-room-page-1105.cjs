// verify-tpn-room-page-1105.cjs — the TPN room's page in real Chromium, under the hosts'
// real CSP, against the real gas-backend.gs in the sandbox (tools/dev-local.mjs).
// openspec/changes/tpn-room-stickers, PR B. Synthetic infants only.
//
// The folder picker needs a person, so the harness hands the page an origin-private
// folder in its place. It is a real FileSystemDirectoryHandle: createWritable, IndexedDB
// storage and the encryption are all the browser's own. What this cannot prove is the
// real PC's folder and permission: that is tasks.md 0.1, tpn-room-check.html.
//
// Set TPN_ROOM_PDF_OUT=<file> to keep the sample sheet (made-up infant, the unit's own
// fixed lines as shipped) for checking against a real sticker sheet (tasks.md 2.6).
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const Core = require('../tpn-room-core.js');

const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0, n = 0;
function eq(name, got, want) {
  const yes = JSON.stringify(got) === JSON.stringify(want);
  console.log(`  ${yes ? 'PASS' : 'FAIL'}  ${String(++n).padStart(3)}. ${name}${yes ? '' : `  got ${JSON.stringify(got)}  want ${JSON.stringify(want)}`}`);
  yes ? pass++ : fail++;
}
const ok = (name, cond) => eq(name, !!cond, true);
const section = (t) => console.log(`\n── ${t} ──`);

const SENTINEL = 'SENTINEL-NAME-7Q';
const SENTINEL_AN = '98765/69';
const PASSPHRASE = 'synthetic-room-passphrase';
const FIXED_BLANK = 'const PN_FIXED = { heading: "", storage: "", extension: "" };';
// The shipped declaration, whatever its lines: the unit's since 2026-11-16, blank before.
const FIXED_DECL = /const PN_FIXED = \{[\s\S]*?\};/;
const SHIPPED = {
  heading: 'Parenteral nutrition กลุ่มงานเภสัชกรรม โรงพยาบาลจุฬาลงกรณ์',
  storage: 'วิธีเก็บ: เก็บในตู้เย็นได้ 7 วัน, ถ้าใส่วิตามินแล้วจะเก็บ 1 วัน',
  extension: 'เบอร์ต่อหน่วย TPN: 73602',
};

const INIT = `
  window.__prints = 0;
  window.print = () => {
    window.__prints++;
    const s = document.getElementById('sticker-sheet');
    window.__sheet = s ? s.outerHTML : null;
  };
  window.showDirectoryPicker = async () => {
    const root = await navigator.storage.getDirectory();
    return root.getDirectoryHandle('tpn-room-test', { create: true });
  };
`;

(async () => {
  let chromium;
  try { chromium = require('playwright').chromium; }
  catch { console.log('  SKIP  playwright not installed'); process.exit(0); }
  const exe = ['/opt/pw-browsers/chromium'].find((p) => fs.existsSync(p));
  let browser;
  try { browser = await chromium.launch(exe ? { executablePath: exe } : {}); }
  catch (e) { console.log('  SKIP  could not launch Chromium (' + e.message.split('\n')[0] + ')'); process.exit(0); }

  const { start } = await import(pathToFileURL(path.join(ROOT, 'tools', 'dev-local.mjs')).href);
  const dev = await start({ port: 0, quiet: true });
  const { g, today, url, pharmacy } = dev;
  const requests = [];
  const problems = [];

  // One browser profile. `fixed` swaps another PN_FIXED in for the shipped one (the unit's
  // lines since 2026-11-16): FIXED_BLANK for the trial sheet, or made-up lines; null keeps it.
  async function newRoom({ fixed = null, versionFile = null } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
    await ctx.addInitScript(INIT);
    await ctx.route('**/*', async (route) => {
      const req = route.request();
      requests.push({ url: req.url(), headers: await req.allHeaders(), body: req.postData() || '' });
      const u = new URL(req.url());
      if (u.hostname !== '127.0.0.1') return route.abort();
      if (fixed && u.pathname === '/tpn-room-core.js') {
        const res = await route.fetch();
        const text = await res.text();
        if (!FIXED_DECL.test(text)) throw new Error('tpn-room-core.js has no PN_FIXED declaration to swap');
        const body = text.replace(FIXED_DECL, fixed);
        return route.fulfill({ response: res, body });
      }
      if (versionFile && versionFile.body && u.pathname === '/compiled/tpn-room-version.js') {
        return route.fulfill({ status: 200, contentType: 'text/javascript', body: versionFile.body });
      }
      return route.continue();
    });
    return ctx;
  }
  async function open(ctx) {
    const page = await ctx.newPage();
    page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|net::/.test(m.text())) problems.push('console: ' + m.text()); });
    await page.goto(url + '/tpn-room.html');
    return page;
  }
  async function signIn(page, email, password) {
    await page.fill('input[type=email]', email);
    await page.fill('input[type=password]', password);
    await page.click('button[type=submit]');
  }
  const text = (page, sel) => page.locator(sel).first().innerText();
  const row = (page, id) => page.locator(`li[data-session="${id}"]`);
  const calls = (action) => requests.filter((r) => { try { return JSON.parse(r.body).action === action; } catch { return false; } });
  const logRowOf = (sid) => g.sheet('Daily_Log').data.find((r) => r[1] === sid);
  const pjOf = (sid) => JSON.parse(logRowOf(sid)[38]);
  async function mapInfant(page, id, name, an) {
    await row(page, id).getByRole('button', { name: /ชื่อ \/ AN/ }).click();
    await page.getByLabel('ชื่อที่จะพิมพ์').fill(name);
    await page.getByLabel('AN', { exact: true }).fill(an);
    await page.getByRole('dialog').getByRole('button', { name: 'บันทึก' }).click();
  }
  async function createNameFile(page) {
    await page.getByRole('button', { name: 'เลือกโฟลเดอร์' }).click();
    await page.getByLabel(/^รหัสผ่านของห้อง TPN/).fill(PASSPHRASE);
    await page.getByLabel('รหัสผ่านอีกครั้ง').fill(PASSPHRASE);
    await page.getByRole('button', { name: 'สร้างไฟล์ชื่อ' }).click();
    await page.getByRole('status').filter({ hasText: 'ไฟล์เปิดอยู่' }).waitFor();
  }

  try {
    // Beds and a critical value on the seeded infants, as the registry and a Submit make them.
    const pat = g.sheet('Patient_Registry').data;
    pat.find((r) => r[0] === 'AA-1')[10] = 'iso 2-1';
    const twinRow = pat.find((r) => r[0] === 'SS-1');
    twinRow[8] = 'B'; twinRow[17] = 2;
    const ssPj = pjOf('SS-1');
    ssPj.critical = { alerts: ['GIR สูงกว่าเกณฑ์'], reason: 'เหตุผลตัวอย่างจากหมอ' };
    logRowOf('SS-1')[38] = JSON.stringify(ssPj);

    section('§1 the shell');
    const ctxA = await newRoom({ fixed: FIXED_BLANK });
    const raw = await ctxA.request.get(url + '/tpn-room.html');
    ok('served under the hosts\' CSP', /connect-src/.test(raw.headers()['content-security-policy'] || ''));
    const page = await open(ctxA);
    await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).waitFor();
    ok('Sarabun is served with the page', (await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.family.includes('Sarabun')).length; })) >= 4);
    ok('no Google or other third-party request', !requests.some((r) => !r.url.startsWith(url)));
    eq('nothing in sessionStorage before sign-in', await page.evaluate(() => sessionStorage.length), 0);

    section('§2 sign-in');
    await signIn(page, pharmacy.email, 'wrong-password');
    await page.getByRole('alert').waitFor();
    ok('a wrong password stays on the form', await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).isVisible());
    const doctor = dev.accounts.find((a) => a.role === 'doctor');
    await signIn(page, doctor.email, doctor.password);
    await page.getByText('บัญชีนี้ไม่มีสิทธิ์ใช้หน้าห้อง TPN').waitFor();
    eq('a doctor is turned away, and nothing is stored', await page.evaluate(() => sessionStorage.length), 0);
    requests.length = 0;
    await signIn(page, pharmacy.email, pharmacy.password);
    await page.getByRole('status').filter({ hasText: 'เข้าระบบ' }).waitFor();
    await row(page, 'AA-1').waitFor();
    eq('its own session key', await page.evaluate(() => Object.keys(sessionStorage)), ['neofeed_tpn_room_session']);
    eq('one read of the orders on open', calls('pharmacyOrders').length, 1);
    eq('…for today', JSON.parse(calls('pharmacyOrders')[0].body).date, today);
    const counts = await text(page, '.counts');
    ok('counts: 3 submitted, 1 draft', /3\s*Submit แล้ว/.test(counts) && /1\s*ฉบับร่าง/.test(counts));
    ok('no count of infants on the unit (Pp, 2026-11-14)', !/ผู้ป่วยในหน่วย/.test(await page.locator('body').innerText()));
    ok('and when they were loaded', /โหลดเมื่อ \d\d:\d\d/.test(counts));
    // One section per ward, as the registry's ward gate: iso 2-1 is NICU's.
    eq('ward sections NICU then SCN, none for a missing bed', await page.locator('section.ward').evaluateAll((s) => s.map((e) => e.dataset.ward)), ['NICU', 'SCN']);
    ok('NICU: 2 submitted, 1 draft', /Submit แล้ว 2 · ฉบับร่าง 1/.test(await text(page, 'section.ward[data-ward="NICU"] .ward-head')));
    ok('SCN: 1 submitted, 0 drafts', /Submit แล้ว 1 · ฉบับร่าง 0/.test(await text(page, 'section.ward[data-ward="SCN"] .ward-head')));
    // By bed inside a ward (currentOrders): NICU 3 before iso 2-1, the draft (NICU 2) folded below.
    eq('each order sits under its ward', await page.locator('section.ward').evaluateAll((s) => s.map((e) => [...e.querySelectorAll('li.order')].map((li) => li.dataset.session))),
      [['CC-1', 'AA-1', 'BB-1'], ['SS-1']]);
    ok('the draft is folded away', !(await row(page, 'BB-1').isVisible()));
    await page.locator('details.drafts summary').click();
    ok('…and opens', await row(page, 'BB-1').isVisible());
    ok('…with no print button', (await row(page, 'BB-1').getByRole('button', { name: 'พิมพ์สติกเกอร์' }).count()) === 0);
    const pick = page.locator('input[type=date]').first();
    eq('the date picker stays inside the server\'s window', [await pick.getAttribute('min') <= today, await pick.getAttribute('max') > today], [true, true]);
    ok('a submitted order names who submitted it (Submit โดย)', /Submit โดย/.test(await row(page, 'AA-1').innerText()));
    ok('the row shows BW and the weight used to calculate', /BW 1200 g/.test(await row(page, 'AA-1').innerText()) && /น้ำหนักที่ใช้คำนวณ 0\.9 kg/.test(await row(page, 'AA-1').innerText()));
    ok('a doctor-confirmed critical value shows on the row', /GIR สูงกว่าเกณฑ์/.test(await row(page, 'SS-1').innerText()) && /เหตุผลตัวอย่างจากหมอ/.test(await row(page, 'SS-1').innerText()));
    ok('the twin shows', /Twin B of 2/.test(await row(page, 'SS-1').innerText()));
    ok('the older constants version names its reason', /ปรับการคำนวณ/.test(await row(page, 'CC-1').innerText()));

    section('§3 the name file');
    ok('the page says the file is not open, and the list still shows', /ไฟล์ชื่อยังไม่เปิด/.test(await text(page, '.status-line')));
    ok('no print without it', /ไฟล์ชื่อยังไม่เปิด/.test(await row(page, 'AA-1').innerText()));
    await page.getByRole('button', { name: 'เลือกโฟลเดอร์' }).click();
    await page.getByLabel(/^รหัสผ่านของห้อง TPN/).fill(PASSPHRASE);
    await page.getByLabel('รหัสผ่านอีกครั้ง').fill('not-the-same-passphrase');
    await page.getByRole('button', { name: 'สร้างไฟล์ชื่อ' }).click();
    await page.getByText('รหัสผ่านสองช่องไม่ตรงกัน').waitFor();
    ok('two passphrases that differ make no file', true);
    await page.getByLabel(/^รหัสผ่านของห้อง TPN/).fill(PASSPHRASE);
    await page.getByLabel('รหัสผ่านอีกครั้ง').fill(PASSPHRASE);
    await page.getByRole('button', { name: 'สร้างไฟล์ชื่อ' }).click();
    await page.getByRole('status').filter({ hasText: 'ไฟล์เปิดอยู่' }).waitFor();
    const status = await text(page, '.status-line');
    ok('status line: count, open, folder, who', /ชื่อในไฟล์ 0 คน/.test(status) && /โฟลเดอร์ tpn-room-test/.test(status) && /Pharmacist Dev/.test(status));

    section('§4 mapping');
    await row(page, 'AA-1').getByRole('button', { name: /ชื่อ \/ AN/ }).click();
    const dialog = page.getByRole('dialog');
    const dtext = await dialog.innerText();
    ok('the dialog shows the bed, BW, DOL and the weight', /iso 2-1/.test(dtext) && /1200 g/.test(dtext) && /0\.9 kg/.test(dtext));
    await page.getByLabel('ชื่อที่จะพิมพ์').fill(SENTINEL);
    await page.getByLabel('AN', { exact: true }).fill('1234');
    await dialog.getByRole('button', { name: 'บันทึก' }).click();
    await dialog.getByRole('alert').waitFor();
    ok('an AN off the pattern is refused', /nnnnn\/yy/.test(await dialog.getByRole('alert').innerText()));
    await page.getByLabel('AN', { exact: true }).fill(SENTINEL_AN);
    await dialog.getByRole('button', { name: 'บันทึก' }).click();
    await row(page, 'AA-1').getByText(SENTINEL).waitFor();
    await row(page, 'SS-1').getByRole('button', { name: /ชื่อ \/ AN/ }).click();
    ok('twins: the letter in large type', /Twin B of 2/.test(await page.locator('.twin-big').innerText()));
    await page.getByLabel('ชื่อที่จะพิมพ์').fill('ทารกสังเคราะห์ บี');
    await page.getByLabel('AN', { exact: true }).fill(SENTINEL_AN);
    await dialog.getByRole('button', { name: 'บันทึก' }).click();
    await dialog.getByRole('alert').waitFor();
    ok('an AN on another ID names that ID', /AA-1/.test(await dialog.getByRole('alert').innerText()));
    ok('…and does not save yet', await dialog.isVisible());
    await page.getByLabel('AN', { exact: true }).fill('11111/69');
    await dialog.getByRole('button', { name: 'บันทึก' }).click();
    await row(page, 'SS-1').getByText('11111/69').waitFor();
    await row(page, 'AA-1').getByRole('button', { name: /ชื่อ \/ AN/ }).click();
    await page.getByLabel('AN', { exact: true }).fill('11111/69');
    await dialog.getByRole('button', { name: 'บันทึก' }).click();
    await dialog.getByRole('alert').waitFor();
    await dialog.getByRole('button', { name: 'บันทึก' }).click();
    await row(page, 'AA-1').getByText('11111/69').waitFor();
    ok('a second press confirms it', true);
    await row(page, 'AA-1').getByRole('button', { name: /ชื่อ \/ AN/ }).click();
    ok('the edit history shows', /ประวัติการแก้/.test(await dialog.innerText()) && dialog.getByText(SENTINEL_AN).first() !== null);
    await page.getByLabel('AN', { exact: true }).fill(SENTINEL_AN);
    await dialog.getByRole('button', { name: 'บันทึก' }).click();
    await row(page, 'AA-1').getByText(SENTINEL_AN).waitFor();

    section('§4b the names page (Pp, 2026-11-17: "หน้ารวมชื่อทุกคน")');
    {
      // A day with no orders on the list: the names page still lists everyone in the file. Tomorrow,
      // the last day the room may pick, is after the day both infants were last seen (today), so an
      // edit that counted as a sighting would move SS-1's day forward (Vera on this PR, 2026-11-17).
      const day = page.locator('input[type=date]').first();
      const tomorrow = new Date(Date.parse(today + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);
      const be = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${Number(d.slice(0, 4)) + 543}`;
      await day.fill(tomorrow);
      await page.locator('.note').filter({ hasText: 'รายการด้านล่าง' }).waitFor({ state: 'detached' }).catch(() => {});
      await page.waitForFunction(() => !document.querySelector('li[data-session="AA-1"]'), null, { timeout: 5000 }).catch(() => {});
      ok('the list for a day with no orders shows neither mapped infant', (await row(page, 'AA-1').count()) === 0 && (await row(page, 'SS-1').count()) === 0);
      await page.getByRole('button', { name: 'รายชื่อทั้งหมด' }).click();
      const names = page.getByRole('dialog', { name: 'รายชื่อในไฟล์ชื่อ' });
      await names.waitFor();
      const nameRow = (id) => names.locator(`tr[data-session="${id}"]`);
      ok('the names page heading counts the file', /รายชื่อในไฟล์ชื่อ 2 คน/.test(await names.innerText()));
      eq('…and lists both infants, with no order on this day', await names.locator('tbody tr').count(), 2);
      ok('…each with the name and AN from the file', /SENTINEL-NAME-7Q/.test(await nameRow('AA-1').innerText()) && /98765\/69/.test(await nameRow('AA-1').innerText())
        && /ทารกสังเคราะห์ บี/.test(await nameRow('SS-1').innerText()) && /11111\/69/.test(await nameRow('SS-1').innerText()));
      await names.getByPlaceholder('NeoFeed ID ชื่อ หรือ AN').fill('บี');
      eq('the search keeps the matching row', await names.locator('tbody tr').count(), 1);
      await names.getByPlaceholder('NeoFeed ID ชื่อ หรือ AN').fill('');
      await nameRow('SS-1').getByRole('button', { name: 'แก้ชื่อ / AN' }).click();
      const edit = page.getByRole('dialog', { name: 'ใส่ชื่อกับ AN' });
      await edit.waitFor();
      const etext = await edit.innerText();
      ok('the edit from the list shows the ID and the day last seen, and no order facts', /SS-1/.test(etext) && /เห็นใน order ล่าสุด/.test(etext) && !/เตียง/.test(etext) && !/BW/.test(etext));
      await edit.getByLabel('ชื่อที่จะพิมพ์').fill('ทารกสังเคราะห์ บี แก้จากหน้ารวม');
      await edit.getByRole('button', { name: 'บันทึก' }).click();
      await nameRow('SS-1').getByText('ทารกสังเคราะห์ บี แก้จากหน้ารวม').waitFor();
      ok('the saved name shows on the names page', true);
      ok('…and "แก้ล่าสุด" names who changed it, in ward time', /Pharmacist Dev \d{2}\/\d{2}\/25\d\d \d{2}:\d{2}/.test(await nameRow('SS-1').innerText()));
      eq('an edit from the names page is no sighting: the day last seen stays today, not the list\'s tomorrow',
        await nameRow('SS-1').locator('td').nth(3).innerText(), be(today));
      await names.getByRole('button', { name: 'กลับไปรายการ order' }).click();
      eq('back to the order list closes the page', await names.count(), 0);
      await day.fill(today);
      await row(page, 'SS-1').getByText('ทารกสังเคราะห์ บี แก้จากหน้ารวม').waitFor();
      ok('the order row on today\'s list shows the name changed there', true);
      // Put the name back for the sections after this one.
      await row(page, 'SS-1').getByRole('button', { name: /ชื่อ \/ AN/ }).click();
      await page.getByLabel('ชื่อที่จะพิมพ์').fill('ทารกสังเคราะห์ บี');
      await page.getByRole('dialog').getByRole('button', { name: 'บันทึก' }).click();
      await row(page, 'SS-1').getByText('ทารกสังเคราะห์ บี', { exact: true }).waitFor();
    }

    section('§5 blank fixed lines print a trial sheet (Pp, 2026-11-16)');
    ok('the row says the sheet prints as a trial', /แผ่นทดลอง ห้ามใช้จริง/.test(await row(page, 'AA-1').innerText()));
    const trialPrint = row(page, 'AA-1').getByRole('button', { name: 'พิมพ์สติกเกอร์' });
    await trialPrint.waitFor();
    ok('…and offers the print button', await trialPrint.isVisible());
    await trialPrint.click();
    await page.waitForFunction(() => window.__prints === 1);
    const trialSheet = await page.evaluate((pj) => {
      const sheet = document.getElementById('sticker-sheet');
      const label = sheet.querySelector('.part-label');
      const get = (p) => p.split('.').reduce((o, k) => (o ? o[k] : undefined), pj);
      const figs = [...sheet.querySelectorAll('[data-fig]')].map((e) => [e.dataset.fig, e.textContent]);
      // The mark and the placeholders stay in the swept text, so a digit in either shows.
      const copy = sheet.cloneNode(true);
      copy.querySelectorAll('[data-fig],[data-lbl],[data-mapped],[data-date]').forEach((e) => e.remove());
      return {
        figures: figs.length, wrong: figs.filter(([p, v]) => get(p) !== v), rest: copy.textContent,
        marked: label.classList.contains('part-trial'),
        mark: [...sheet.querySelectorAll('[data-trial]')].map((e) => [e.closest('.part').className, e.textContent]),
        fixed: [...label.querySelectorAll('[data-fixed]')].map((e) => e.textContent),
      };
    }, pjOf('AA-1'));
    ok(`every figure on the trial sheet (${trialSheet.figures}) is its printJson string`, trialSheet.figures > 30 && trialSheet.wrong.length === 0);
    eq('…and no number sits anywhere else on it, the mark and placeholders included', /\d/.test(trialSheet.rest), false);
    ok('the PN label is marked trial', trialSheet.marked);
    eq('one trial mark on each of the three parts', trialSheet.mark, ['part-worksheet', 'part-label', 'part-bag'].map((c) => [`part ${c} part-trial`, 'ทดลองพิมพ์ ห้ามใช้จริง']));
    ok('each blank line prints a placeholder that waits for the TPN unit',
      trialSheet.fixed.length === 3 && /รอหัวฉลาก/.test(trialSheet.fixed[0]) && trialSheet.fixed.slice(1).every((t) => /รอหน่วย TPN/.test(t)));
    await page.emulateMedia({ media: 'print' });
    const trialFits = await page.evaluate(() => [document.getElementById('sticker-sheet'), ...document.querySelectorAll('#sticker-sheet .part')].map((e) => e.scrollHeight <= e.clientHeight + 1));
    ok('the trial sheet and each part fit, measured under print', trialFits.length === 4 && trialFits.every(Boolean));
    const trialPdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    eq('the trial sheet is one A4 page', (trialPdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length, 1);
    if (process.env.TPN_ROOM_TRIAL_PDF_OUT) fs.writeFileSync(process.env.TPN_ROOM_TRIAL_PDF_OUT, trialPdf);
    await page.emulateMedia({ media: null });
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await row(page, 'AA-1').getByText(/พิมพ์แล้ว/).waitFor();
    ok('a trial print is logged, and the row says it was a trial', /พิมพ์แล้ว \(แผ่นทดลอง\)/.test(await row(page, 'AA-1').innerText()));
    await ctxA.close();

    section('§6 printing');
    const ctxB = await newRoom();
    const p2 = await open(ctxB);
    await signIn(p2, pharmacy.email, pharmacy.password);
    await row(p2, 'AA-1').waitFor();
    await createNameFile(p2);
    await mapInfant(p2, 'AA-1', SENTINEL, SENTINEL_AN);
    await row(p2, 'AA-1').getByText(SENTINEL).waitFor();
    await mapInfant(p2, 'SS-1', 'ทารกสังเคราะห์ บี', '11111/69');
    await row(p2, 'SS-1').getByText('11111/69').waitFor();
    const aaPrint = row(p2, 'AA-1').getByRole('button', { name: 'พิมพ์สติกเกอร์' });
    await aaPrint.waitFor();
    ok('the date box defaults to today', (await row(p2, 'AA-1').locator('input[type=date]').inputValue()) === today);
    const made = new Date(Date.parse(today + 'T00:00:00Z') + 2 * 86400000).toISOString().slice(0, 10);
    await row(p2, 'AA-1').locator('input[type=date]').fill(made);
    const before = calls('pharmacyOrders').length;
    await aaPrint.click();
    await p2.waitForFunction(() => window.__prints === 1);
    eq('the order is read once more just before printing', calls('pharmacyOrders').length, before + 1);
    const fig = pjOf('AA-1');
    const sheetCheck = await p2.evaluate((pj) => {
      const sheet = document.getElementById('sticker-sheet');
      const get = (p) => p.split('.').reduce((o, k) => (o ? o[k] : undefined), pj);
      const figs = [...sheet.querySelectorAll('[data-fig]')].map((e) => [e.dataset.fig, e.textContent]);
      const wrong = figs.filter(([p, v]) => get(p) !== v);
      const copy = sheet.cloneNode(true);
      copy.querySelectorAll('[data-fig],[data-lbl],[data-mapped],[data-date],[data-fixed]').forEach((e) => e.remove());
      return {
        figures: figs.length, wrong, rest: copy.textContent,
        bagWard: sheet.querySelector('.bag-ward').textContent,
        names: sheet.querySelectorAll('[data-mapped="name"]').length,
        dates: [...sheet.querySelectorAll('[data-date]')].map((e) => e.textContent),
        fixed: [...sheet.querySelectorAll('[data-fixed]')].map((e) => e.textContent),
        zero: [...sheet.querySelectorAll('[data-fig="stockMl.amiparen10"]')].map((e) => e.textContent),
        rowKeys: [...sheet.querySelectorAll('.stock [data-fig]')].map((e) => e.dataset.fig.replace('stockMl.', '')),
        ids: [...sheet.querySelectorAll('.part')].map((p) => [...p.querySelectorAll('[data-mapped="id"]')].map((e) => e.textContent)),
        ans: [...sheet.querySelectorAll('.part')].map((p) => [...p.querySelectorAll('[data-mapped="an"]')].map((e) => e.textContent)),
        prepared: [...sheet.querySelectorAll('.prepared')].map((s) => [s.closest('.part').classList[1], getComputedStyle(s.querySelector('.lbl')).fontWeight, getComputedStyle(s.querySelector('.fig')).fontWeight]),
        ws: (() => {
          const part = sheet.querySelector('.part-worksheet');
          const head = part.querySelector('.part-head');
          const facts = part.querySelector('.facts-line');
          const main = part.querySelector('.stock:not(.stock-side)');
          const nameOf = (key) => { const f = part.querySelector(`[data-fig="stockMl.${key}"]`); return f ? f.closest('tr').querySelector('.name').textContent : null; };
          const wfi = part.querySelector('.wfi');
          const d50 = part.querySelector('[data-fig="stockMl.d50w"]');
          const sw = part.querySelector('[data-fig="stockMl.wfi"]');
          return {
            text: part.textContent,
            head: [...head.children].map((c) => c.dataset.mapped || (c.hasAttribute('data-date') ? 'date' : c.querySelector('[data-mapped]') ? c.querySelector('[data-mapped]').dataset.mapped : '?')),
            factsFirst: facts.firstElementChild.className + ' ' + facts.firstElementChild.querySelector('.lbl').textContent,
            labels: [nameOf('d50w'), nameOf('caGluconate')],
            wfiLabel: wfi.querySelector('.lbl').textContent,
            wfiBox: getComputedStyle(wfi).borderTopStyle,
            swiBesideD50w: sw.getBoundingClientRect().left > main.getBoundingClientRect().right && Math.abs(sw.getBoundingClientRect().top - d50.getBoundingClientRect().top) < 12,
            sizes: [...new Set([...part.querySelectorAll('.stock td, .facts-line > span, .part-head > span')].map((e) => getComputedStyle(e).fontSize))],
            weights: (() => {
              const w = (sel) => [...new Set([...part.querySelectorAll(sel)].map((e) => getComputedStyle(e).fontWeight))];
              return {
                head: w('.part-head [data-mapped], .part-head [data-date], .part-head .lbl'),
                facts: w('.facts-line > span:not(.prepared) .lbl:not(.unit-lbl), .facts-line > span:not(.prepared) .fig'),
                prepared: w('.prepared .lbl:not(.unit-lbl), .prepared .fig'),
                stocks: w('.stock .name .lbl, .stock .num .fig'),
                swi: w('.wfi .lbl:not(.unit-lbl), .wfi .fig'),
                ml: w('.stock .unit .lbl, .prepared .lbl:last-child, .wfi .lbl:last-child'),
                kg: w('.unit-lbl'),
              };
            })(),
            indent: ['d50w', 'glycophos', 'kcl'].map((k) => { const name = part.querySelector(`[data-fig="stockMl.${k}"]`).closest('tr').querySelector('.name .lbl'); return Math.round(name.getBoundingClientRect().left - main.getBoundingClientRect().left); }),
            swiSize: getComputedStyle(part.querySelector('.wfi')).fontSize,
            units: [...new Set([...part.querySelectorAll('.stock .unit, .wfi .lbl:last-child, .prepared .lbl:last-child')].map((e) => e.textContent))],
            gapAfter: [...main.querySelectorAll('tr')].filter((tr) => tr.nextElementSibling && parseFloat(getComputedStyle(tr.nextElementSibling.querySelector('td')).paddingTop) > 5).map((tr) => tr.querySelector('[data-fig]').dataset.fig),
          };
        })(),
      };
    }, fig);
    // The TPN unit, through Pp, 2026-11-19: a stock the bag does not get prints no row, AN and the
    // NeoFeed ID print on every part, and Prepared is bold on the worksheet and the PN label.
    const nonZero = Core.STOCK_ROWS.map(([k]) => k).filter((k) => !/^0+(\.0+)?$/.test(fig.stockMl[k]));
    ok(`every figure on the sheet (${sheetCheck.figures}) is its printJson string`, sheetCheck.figures > 30 && sheetCheck.wrong.length === 0);
    eq('…and no number sits anywhere else on the sheet', /\d/.test(sheetCheck.rest), false);
    eq('an iso bed prints 9B2(NICU)', sheetCheck.bagWard, '9B2(NICU)');
    eq('the sample order has a zero stock (Amiparen), so the next check means something', fig.stockMl.amiparen10, '0');
    eq('a zero row prints no row at all', sheetCheck.zero, []);
    eq('the worksheet lists exactly the non-zero stocks, in the unit\'s order', sheetCheck.rowKeys, nonZero);
    eq('the name on all three parts', sheetCheck.names, 3);
    eq('the NeoFeed ID on all three parts', sheetCheck.ids, [['AA-1'], ['AA-1'], ['AA-1']]);
    eq('the AN on all three parts', sheetCheck.ans, [[SENTINEL_AN], [SENTINEL_AN], [SENTINEL_AN]]);
    eq('Prepared, label and figure, bold on the worksheet and the PN label', sheetCheck.prepared,
      [['part-worksheet', '700', '700'], ['part-label', '700', '700']]);
    // The TPN unit's mock-up, through Pp, 2026-12-01: the stock names D50W and Ca gluconate, no tick
    // boxes, name / ward / AN / TPN date / ID on the head line, Prepare vol. first on the next, SWI
    // beside D50W with no box, and the whole worksheet 14 pt bold (the sample has eleven rows).
    eq('the worksheet names D50W and Ca gluconate (2026-12-01)', sheetCheck.ws.labels, ['D50W', 'Ca gluconate']);
    eq('…prints no tick box', /☐/.test(sheetCheck.ws.text), false);
    eq('…puts name, ward, AN, TPN date and NeoFeed ID on the head line, in that order', sheetCheck.ws.head, ['name', 'ward', 'an', 'date', 'id']);
    eq('…starts the next line with Prepare vol., in bold', sheetCheck.ws.factsFirst, 'prepared Prepare vol.');
    eq('…labels the water SWI, with no box', [sheetCheck.ws.wfiLabel, sheetCheck.ws.wfiBox], ['SWI', 'none']);
    ok('…and prints it to the right of the stocks, level with D50W', sheetCheck.ws.swiBesideD50w);
    eq('…at 14 pt throughout', sheetCheck.ws.sizes, ['18.6667px']);
    // Pp, 2026-12-01: name, ward, AN, date, ID, bw, Factor and DOL regular; Prepare vol., the stocks
    // and SWI bold, with their "ml"; "kg" regular, like the weight.
    eq('…name, ward, AN, date and ID regular; bw, Factor and DOL regular; Prepare vol., the stocks and SWI bold with their ml',
      sheetCheck.ws.weights, { head: ['400'], facts: ['400'], prepared: ['700'], stocks: ['700'], swi: ['700'], ml: ['700'], kg: ['400'] });
    eq('…writes the unit "ml", as the mock-up does', sheetCheck.ws.units, ['ml']);
    ok(`…indents Glycophos, and KCl further, as the mock-up does (${sheetCheck.ws.indent.join(', ')} px from the column's left)`,
      sheetCheck.ws.indent[1] - sheetCheck.ws.indent[0] > 30 && sheetCheck.ws.indent[2] - sheetCheck.ws.indent[1] > 30);
    eq('…prints SWI a size up, at 16 pt', sheetCheck.ws.swiSize, '21.3333px');
    eq('…and leaves one gap, after the amino acid, before the electrolytes', sheetCheck.ws.gapAfter, ['stockMl.aminoven10']);
    const be = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${Number(d.slice(0, 4)) + 543}`;
    eq('Buddhist-era dates; date made comes from the box', sheetCheck.dates, [be(today), be(today), be(made), be(today)]);
    eq('the TPN unit’s three fixed lines print as shipped', sheetCheck.fixed, [SHIPPED.heading, SHIPPED.storage, SHIPPED.extension]);
    eq('filled lines print no trial mark', await p2.evaluate(() => document.querySelectorAll('#sticker-sheet [data-trial], #sticker-sheet .part-trial').length), 0);
    // The PN label's AN (Pp, 2026-11-17, from a render): on its own line under the name, centred,
    // and reaching no further right than the label's other lines, so a stuck-on label keeps it.
    const anLine = await p2.evaluate(() => {
      const label = document.querySelector('#sticker-sheet .part-label');
      const an = label && label.querySelector('[data-mapped="an"]');
      const line = an && an.closest('.an-line');
      if (!line) return null;
      const rights = [...label.querySelectorAll('.facts-line > span')].map((s) => s.getBoundingClientRect().right);
      const name = label.querySelector('[data-mapped="name"]');
      return {
        afterName: line.previousElementSibling === name,
        centred: getComputedStyle(line).justifyContent,
        anBelowName: an.getBoundingClientRect().top >= name.getBoundingClientRect().bottom - 1,
        withinOtherLines: an.getBoundingClientRect().right <= Math.max(...rights) + 0.5,
        text: [...line.children].map((c) => c.textContent.replace(/\s+/g, ' ').trim()).join(' '),
      };
    });
    eq('the PN label prints the AN on its own line right under the name', anLine && [anLine.afterName, anLine.anBelowName], [true, true]);
    eq('…centred', anLine && anLine.centred, 'center');
    ok('…reaching no further right than the label\'s other lines', anLine && anLine.withinOtherLines);
    eq('…as "AN" and the mapped AN, then the NeoFeed ID (2026-11-19)', anLine && anLine.text, `AN ${SENTINEL_AN} NeoFeed ID AA-1`);
    await p2.emulateMedia({ media: 'print' });
    const fits = await p2.evaluate(() => [document.getElementById('sticker-sheet'), ...document.querySelectorAll('#sticker-sheet .part')].map((e) => e.scrollHeight <= e.clientHeight + 1));
    ok('the sheet and each part fit, measured under print', fits.length === 4 && fits.every(Boolean));
    eq('print shows the sheet and hides the screen', await p2.evaluate(() => [getComputedStyle(document.querySelector('.screen')).display, getComputedStyle(document.getElementById('sticker-sheet')).visibility, getComputedStyle(document.getElementById('sticker-sheet')).position]), ['none', 'visible', 'static']);
    const pdf = await p2.pdf({ preferCSSPageSize: true, printBackground: true });
    await p2.emulateMedia({ media: null });
    const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    eq('the sample order fits one A4 page', pages, 1);
    if (process.env.TPN_ROOM_PDF_OUT) fs.writeFileSync(process.env.TPN_ROOM_PDF_OUT, pdf);
    await p2.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await p2.waitForFunction(() => !document.getElementById('sticker-sheet'));
    ok('the sheet leaves the page after the print dialog', true);
    await row(p2, 'AA-1').getByText(/พิมพ์แล้ว/).waitFor();
    ok('the row says who printed it', /Pharmacist Dev/.test(await row(p2, 'AA-1').innerText()));
    eq('a print with the lines filled is not called a trial', /ทดลอง/.test(await row(p2, 'AA-1').innerText()), false);
    ok('and offers a reprint', await row(p2, 'AA-1').getByRole('button', { name: 'พิมพ์ซ้ำ' }).isVisible());

    section('§7 the order moves after printing');
    // The fullest worksheet: every one of the sixteen stocks non-zero, each a wide figure, which no
    // real order reaches (one amino acid product per bag; Addamel N holds the print). The page re-reads
    // the order before it prints, so the stored row is what reaches the sheet.
    const ssFull = pjOf('SS-1');
    Core.STOCK_ROWS.forEach(([k]) => { ssFull.stockMl[k] = '188.8'; });
    logRowOf('SS-1')[38] = JSON.stringify(ssFull);
    const ssPrint = row(p2, 'SS-1').getByRole('button', { name: 'พิมพ์สติกเกอร์' });
    await ssPrint.click();
    await p2.waitForFunction(() => window.__prints === 2);
    const bag = await p2.evaluate(() => document.querySelector('.bag-ward').textContent);
    eq('SCN prints 9B1(SCN) (TPN unit, 2026-11-19)', bag, '9B1(SCN)');
    eq('the fullest worksheet lists all sixteen stocks', await p2.evaluate(() => document.querySelectorAll('#sticker-sheet .stock tr').length), 16);
    // The step is measured (12 or 10.5 pt, whichever fits first), so this pins only that it stepped down.
    eq('…ZnSO4 and Addamel N in the right column, the other fourteen stepped down from 14 pt (2026-12-01)', await p2.evaluate(() => {
      const main = document.querySelector('#sticker-sheet .stock:not(.stock-side)');
      return [[...document.querySelectorAll('#sticker-sheet .stock-side [data-fig]')].map((e) => e.dataset.fig), main.querySelectorAll('tr').length, main.classList.contains('dense'), parseFloat(getComputedStyle(main.querySelector('td')).fontSize) < 18];
    }), [['stockMl.znso4', 'stockMl.addamel'], 14, true, true]);
    await p2.emulateMedia({ media: 'print' });
    const fullFits = await p2.evaluate(() => [document.getElementById('sticker-sheet'), ...document.querySelectorAll('#sticker-sheet .part')].map((e) => e.scrollHeight <= e.clientHeight + 1));
    const fullPdf = await p2.pdf({ preferCSSPageSize: true, printBackground: true });
    await p2.emulateMedia({ media: null });
    ok('…and every part still fits, measured under print', fullFits.length === 4 && fullFits.every(Boolean));
    eq('…on one A4 page', (fullPdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length, 1);
    if (process.env.TPN_ROOM_FULL_PDF_OUT) fs.writeFileSync(process.env.TPN_ROOM_FULL_PDF_OUT, fullPdf);
    await p2.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    const crypto = require('crypto');
    // A revision after the print: the server now holds a new row for this order.
    const aaLog = logRowOf('AA-1');
    aaLog[25] = crypto.randomUUID(); aaLog[35] = 2;
    await p2.getByRole('button', { name: 'รีเฟรช' }).click();
    await row(p2, 'AA-1').getByText('หมอแก้ order หลังพิมพ์ → ฉบับ 2').waitFor();
    ok('a revision after printing warns, and offers the new order', await row(p2, 'AA-1').getByRole('button', { name: 'พิมพ์สติกเกอร์' }).isVisible());
    if (process.env.TPN_ROOM_SHOT_DIR) {
      await p2.screenshot({ path: path.join(process.env.TPN_ROOM_SHOT_DIR, 'room-1200.png'), fullPage: true });
      await p2.setViewportSize({ width: 390, height: 800 });
      await p2.screenshot({ path: path.join(process.env.TPN_ROOM_SHOT_DIR, 'room-390.png'), fullPage: true });
      eq('no sideways scroll at phone width', await p2.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
      await p2.setViewportSize({ width: 1200, height: 900 });
    }
    // A revision between the list and the print: the re-read refuses.
    const printsBefore = await p2.evaluate(() => window.__prints);
    aaLog[25] = crypto.randomUUID(); aaLog[35] = 3;
    await row(p2, 'AA-1').getByRole('button', { name: 'พิมพ์สติกเกอร์' }).click();
    await p2.getByRole('alert').filter({ hasText: 'หมอแก้ order ระหว่างนี้' }).waitFor();
    eq('an order changed under the list does not print', await p2.evaluate(() => window.__prints), printsBefore);
    // Deleted after printing, or cancelled by a No TPN tick: gone from the reply.
    const logSheet = g.sheet('Daily_Log');
    logSheet.data.splice(logSheet.data.findIndex((r) => r[1] === 'SS-1'), 1);
    await p2.getByRole('button', { name: 'รีเฟรช' }).click();
    await p2.locator('[data-gone="SS-1"]').waitFor();
    ok('gone after printing says not to use the bag', /อย่าใช้ถุงนี้/.test(await p2.locator('[data-gone="SS-1"]').innerText()));
    eq('the reply really holds no SS-1', await row(p2, 'SS-1').count(), 0);

    section('§8 reopening');
    const p3 = await open(ctxB);
    await signIn(p3, pharmacy.email, pharmacy.password);
    await p3.getByRole('status').filter({ hasText: 'ไฟล์เปิดอยู่' }).waitFor();
    ok('the next day\'s open is silent, and the names are back', /ชื่อในไฟล์ 2 คน/.test(await text(p3, '.status-line')) && await row(p3, 'AA-1').getByText(SENTINEL).isVisible());
    await p3.close();
    await p2.close();
    // The browser's data is cleared: the device key and the folder handle go, the file stays.
    const p4 = await ctxB.newPage();
    await p4.goto(url + '/moved.html');
    await p4.evaluate(() => new Promise((res) => { const r = indexedDB.deleteDatabase('neofeed_tpn_room'); r.onsuccess = r.onerror = r.onblocked = () => res(); }));
    await p4.goto(url + '/tpn-room.html');
    await signIn(p4, pharmacy.email, pharmacy.password);
    await p4.getByRole('button', { name: 'เลือกโฟลเดอร์' }).click();
    await p4.getByRole('button', { name: 'เปิดไฟล์ชื่อ' }).waitFor();
    ok('a cleared device key asks for the passphrase', /ใส่รหัสผ่านของห้อง TPN/.test(await text(p4, '.panel')));
    await p4.getByLabel('รหัสผ่านของห้อง TPN').fill('wrong-passphrase-here');
    await p4.getByRole('button', { name: 'เปิดไฟล์ชื่อ' }).click();
    await p4.getByRole('alert').filter({ hasText: 'รหัสผ่านไม่ถูกต้อง' }).waitFor();
    ok('a wrong passphrase is refused, and no table opens', /ไฟล์ชื่อยังไม่เปิด/.test(await text(p4, '.status-line')));
    await p4.getByLabel('รหัสผ่านของห้อง TPN').fill(PASSPHRASE);
    await p4.getByRole('button', { name: 'เปิดไฟล์ชื่อ' }).click();
    await p4.getByRole('status').filter({ hasText: 'ไฟล์เปิดอยู่' }).waitFor();
    ok('the right one opens the names', /ชื่อในไฟล์ 2 คน/.test(await text(p4, '.status-line')));
    // A changed byte on disk: refused, never an empty table.
    await p4.evaluate(async () => {
      const root = await navigator.storage.getDirectory();
      const dir = await root.getDirectoryHandle('tpn-room-test');
      const fh = await dir.getFileHandle('neofeed-tpn-room-names.nfenc');
      const t = await (await fh.getFile()).text();
      const w = await fh.createWritable();
      await w.write(t.slice(0, t.length - 30) + (t[t.length - 30] === 'A' ? 'B' : 'A') + t.slice(t.length - 29));
      await w.close();
    });
    await p4.reload();
    await p4.getByText('ไฟล์ชื่อเปิดไม่ได้').waitFor();
    ok('a changed byte stops the file', /ไฟล์ชื่อยังไม่เปิด/.test(await text(p4, '.status-line')));
    ok('…with no empty table in its place', /ไม่เริ่มตารางเปล่าเอง/.test(await text(p4, '.panel')));
    // Start a new file: warns, keeps the old one, marks the window.
    await p4.getByRole('button', { name: 'เริ่มไฟล์ใหม่' }).click();
    ok('the flow warns that the print log goes', /ไม่มีบันทึกการพิมพ์/.test(await text(p4, '.panel')));
    await p4.getByLabel(/^รหัสผ่านของห้อง TPN/).fill('another-room-passphrase');
    await p4.getByLabel('รหัสผ่านอีกครั้ง').fill('another-room-passphrase');
    await p4.getByRole('button', { name: 'เริ่มไฟล์ใหม่' }).click();
    await p4.getByRole('alert').filter({ hasText: 'ติ๊กยอมรับ' }).waitFor();
    await p4.getByLabel(/เข้าใจแล้ว/).check();
    await p4.getByRole('button', { name: 'เริ่มไฟล์ใหม่' }).click();
    await p4.getByRole('status').filter({ hasText: 'ไฟล์เปิดอยู่' }).waitFor();
    ok('every order in the window goes against the paper first', /เทียบกับ order กระดาษก่อน/.test(await row(p4, 'AA-1').innerText()));
    eq('the old file stays beside the new one', await p4.evaluate(async () => {
      const root = await navigator.storage.getDirectory();
      const dir = await root.getDirectoryHandle('tpn-room-test');
      let c = 0;
      for await (const k of dir.keys()) if (k.endsWith('.nfenc')) c++;
      return c;
    }), 2);

    section('§9 session');
    await p4.evaluate(() => {
      const s = JSON.parse(sessionStorage.getItem('neofeed_tpn_room_session'));
      s.token = 'expired-synthetic-token';
      sessionStorage.setItem('neofeed_tpn_room_session', JSON.stringify(s));
    });
    await p4.reload();
    await p4.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).waitFor();
    ok('a dead token lands on sign-in with a reason', /หมดเวลาเข้าสู่ระบบ/.test(await p4.innerText('main')));
    eq('…and clears the stored session', await p4.evaluate(() => sessionStorage.length), 0);
    await ctxB.close();

    // A pharmacy row typed into Staff with a temporary password: forced to change it.
    g.addStaff('temp-ph@dev.local', 'pharmacy', 'Temporary-Pass-1', { name: 'เภสัชใหม่', mustChange: true });
    const ctxC = await newRoom();
    const p5 = await open(ctxC);
    await signIn(p5, 'temp-ph@dev.local', 'Temporary-Pass-1');
    await p5.getByRole('heading', { name: 'ตั้งรหัสผ่านใหม่ก่อนใช้งาน' }).waitFor();
    ok('a temporary password goes to the forced screen', true);
    await p5.getByLabel('รหัสผ่านเดิม').fill('Temporary-Pass-1');
    await p5.getByLabel('รหัสผ่านใหม่', { exact: true }).fill('Synthetic-New-Pass-9');
    await p5.getByLabel('รหัสผ่านใหม่อีกครั้ง').fill('Synthetic-New-Pass-9');
    await p5.getByRole('button', { name: 'บันทึก' }).click();
    await row(p5, 'AA-1').waitFor();
    ok('the rotated token reads the orders straight away', true);
    await p5.getByRole('button', { name: 'เปลี่ยนรหัสผ่าน' }).click();
    ok('a change-password button stays on the page', await p5.getByRole('heading', { name: 'เปลี่ยนรหัสผ่าน' }).isVisible());
    await p5.getByRole('button', { name: 'ยกเลิก' }).click();
    await p5.getByRole('button', { name: 'ออกจากระบบ' }).click();
    await p5.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).waitFor();
    eq('sign-out clears the session', await p5.evaluate(() => sessionStorage.length), 0);
    ok('…and takes the names off the screen', !/ชื่อในไฟล์/.test(await p5.innerText('body')));
    await ctxC.close();

    section('§9b Google sign-in by redirect (Pp, 2026-11-14), no Google script on the page');
    // An admin on a gmail address: no NeoFeed password, so Google is the only way in.
    g.addStaff('room-admin@gmail.com', 'admin', '', { name: 'แอดมิน Google' });
    const fakeJwt = (payload) => ['{"alg":"none"}', JSON.stringify(payload), 'sig']
      .map((x, i) => i === 2 ? x : Buffer.from(x).toString('base64url')).join('.');
    let mark = requests.length;
    const sinceMark = () => requests.slice(mark);
    const loginsSince = () => sinceMark().filter((r) => { try { return JSON.parse(r.body).action === 'login'; } catch { return false; } });
    const ctxG = await newRoom();
    const pg9 = await open(ctxG);
    await pg9.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).waitFor();
    ok('the sign-in screen loads nothing from Google', !sinceMark().some((r) => !r.url.startsWith(url)));
    eq('…and has no Google script tag', await pg9.locator('script[src*="google"]').count(), 0);
    await Promise.all([
      pg9.waitForRequest((r) => r.url().startsWith('https://accounts.google.com/')),
      pg9.getByRole('button', { name: 'เข้าสู่ระบบด้วย Google' }).click(),
    ]).catch(() => {});
    const authReq = sinceMark().filter((r) => r.url.startsWith('https://accounts.google.com/')).pop();
    const q = new URL(authReq.url).searchParams;
    eq('the button goes to Google\'s sign-in, asking for an ID token back to this page',
      [new URL(authReq.url).pathname, q.get('response_type'), q.get('redirect_uri'), q.get('scope'), !!q.get('client_id')],
      ['/o/oauth2/v2/auth', 'id_token', url + '/tpn-room.html', 'openid email profile', true]);
    const state = q.get('state'), nonce = q.get('nonce');
    ok('…with a fresh state and nonce', /^[0-9a-f]{32}$/.test(state) && /^[0-9a-f]{32}$/.test(nonce) && state !== nonce);

    // Google's answer with the wrong state: refused before anything reaches the server.
    mark = requests.length;
    await pg9.goto(url + '/tpn-room.html#id_token=' + fakeJwt({ nonce }) + '&state=not-the-state');
    await pg9.getByText('เข้าสู่ระบบด้วย Google ไม่สำเร็จ').waitFor();
    eq('a wrong state is refused, with no login call', loginsSince().length, 0);
    eq('…and the token is wiped from the address bar', new URL(pg9.url()).hash, '');
    // The right state with a token minted for another sign-in (its nonce differs): refused too.
    await Promise.all([pg9.waitForRequest((r) => r.url().startsWith('https://accounts.google.com/')), pg9.getByRole('button', { name: 'เข้าสู่ระบบด้วย Google' }).click()]).catch(() => {});
    const qn = new URL(sinceMark().filter((r) => r.url.startsWith('https://accounts.google.com/')).pop().url).searchParams;
    mark = requests.length;
    await pg9.goto(url + '/tpn-room.html#id_token=' + fakeJwt({ nonce: 'a-different-nonce' }) + '&state=' + qn.get('state'));
    await pg9.getByText('เข้าสู่ระบบด้วย Google ไม่สำเร็จ').waitFor();
    eq('a token with another nonce is refused, with no login call', loginsSince().length, 0);
    eq('…the token is wiped and the state used up', [new URL(pg9.url()).hash, await pg9.evaluate(() => sessionStorage.getItem('neofeed_tpn_room_oauth'))], ['', null]);

    // A good answer: state and nonce match, the server checks the token with Google.
    await Promise.all([pg9.waitForRequest((r) => r.url().startsWith('https://accounts.google.com/')), pg9.getByRole('button', { name: 'เข้าสู่ระบบด้วย Google' }).click()]).catch(() => {});
    const authReq2 = sinceMark().filter((r) => r.url.startsWith('https://accounts.google.com/')).pop();
    const q2 = new URL(authReq2.url).searchParams;
    ok('each try gets a new state', q2.get('state') !== state);
    g.env.urlFetch = { code: 200, body: JSON.stringify({ aud: 'client-id.apps.googleusercontent.com', iss: 'https://accounts.google.com',
      exp: String(Math.floor(Date.now() / 1000) + 3600), email: 'room-admin@gmail.com', email_verified: 'true' }) };
    mark = requests.length;
    await pg9.goto(url + '/tpn-room.html#id_token=' + fakeJwt({ nonce: q2.get('nonce') }) + '&state=' + q2.get('state'));
    await row(pg9, 'AA-1').waitFor();
    eq('a gmail admin is in the room', JSON.parse(loginsSince()[0].body).googleToken.split('.').length, 3);
    eq('…the address bar holds no token', new URL(pg9.url()).hash, '');
    eq('…the state is used up', await pg9.evaluate(() => sessionStorage.getItem('neofeed_tpn_room_oauth')), null);
    eq('…no change-password button for a Google session', await pg9.getByRole('button', { name: 'เปลี่ยนรหัสผ่าน' }).count(), 0);
    ok('…and nothing went to Google from the room', !sinceMark().some((r) => !r.url.startsWith(url)));
    await ctxG.close();

    section('§10 the ward app\'s refusal links here');
    const ctxD = await browser.newContext();
    await ctxD.route('**/*', (route) => (new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort()));
    const ward = await ctxD.newPage();
    await ward.goto(url + '/');
    await ward.getByRole('button', { name: /email/ }).first().click();
    await ward.locator('input[type=email]').fill(pharmacy.email);
    await ward.locator('input[type=password]').fill(pharmacy.password);
    await ward.locator('input[type=password]').press('Enter');
    await ward.getByText(/บัญชีเภสัช/).first().waitFor();
    eq('the line links to the page', await ward.getByRole('link', { name: 'เปิดหน้าห้อง TPN' }).getAttribute('href'), 'tpn-room.html');
    await ctxD.close();

    section('§11 *.github.io: gone before any storage');
    for (const host of ['valhalla-health.github.io', 'someone-else.github.io']) {
      const ctxE = await browser.newContext();
      const base = `https://${host}/neofeed/`;
      await ctxE.route('**/*', async (route) => {
        const u = new URL(route.request().url());
        if (u.hostname !== host) return route.abort();
        const rel = u.pathname.replace('/neofeed/', '');
        const file = path.join(ROOT, rel);
        if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'no' });
        return route.fulfill({ status: 200, contentType: rel.endsWith('.html') ? 'text/html; charset=utf-8' : rel.endsWith('.css') ? 'text/css' : 'text/javascript', body: fs.readFileSync(file) });
      });
      const hub = await ctxE.newPage();
      await hub.goto(base + 'tpn-room.html');
      await hub.waitForURL(/moved\.html/);
      const left = await hub.evaluate(async () => ({
        db: (await indexedDB.databases()).map((d) => d.name),
        ss: sessionStorage.length,
      }));
      eq(`${host}: moved, with no database and no session`, left, { db: [], ss: 0 });
      await ctxE.close();
    }

    section('§12 the sentinel never leaves');
    const leaked = requests.filter((r) => [r.url, JSON.stringify(r.headers), r.body].some((s) => s.includes(SENTINEL) || s.includes(SENTINEL_AN)));
    eq(`no request of ${requests.length} carries the name or the AN`, leaked.map((r) => r.url), []);
    const actions = [...new Set(requests.map((r) => { try { return JSON.parse(r.body).action; } catch { return null; } }).filter(Boolean))].sort();
    eq('the page sent only these actions', actions, ['changePassword', 'login', 'logout', 'pharmacyOrders']);
    const fields = new Set();
    for (const r of calls('pharmacyOrders')) Object.keys(JSON.parse(r.body)).forEach((k) => fields.add(k));
    eq('pharmacyOrders carries action, token and date, nothing else', [...fields].sort(), ['action', 'date', 'token']);

    section('§12b Vera on this PR, 2026-11-05: each failed on the first commit');
    const within = (loc, ms = 5000) => loc.waitFor({ timeout: ms }).then(() => true, () => false);
    {
      // A cleared browser and an empty folder look like a first run, so a new file marks the window.
      const c = await newRoom();
      const pg = await open(c);
      await signIn(pg, pharmacy.email, pharmacy.password);
      await row(pg, 'AA-1').waitFor();
      await createNameFile(pg);
      ok('a new file from the first-run view says to check the paper', /เทียบกับ order กระดาษก่อน/.test(await row(pg, 'AA-1').innerText()));

      // Printed, then the order goes back to a draft: the warning must not sit inside the fold.
      await mapInfant(pg, 'AA-1', 'ทารกสังเคราะห์', '22222/69');
      await row(pg, 'AA-1').getByText('22222/69').waitFor();
      await row(pg, 'AA-1').getByRole('button', { name: 'พิมพ์สติกเกอร์' }).click();
      await pg.waitForFunction(() => window.__prints === 1, null, { timeout: 8000 });
      await pg.evaluate(() => window.dispatchEvent(new Event('afterprint')));
      const live = logRowOf('AA-1');
      const saved = [live[25], live[14], live[38]];
      live[25] = require('crypto').randomUUID(); live[14] = 'draft'; live[38] = '';
      await pg.getByRole('button', { name: 'รีเฟรช' }).click();
      ok('a printed order now only a draft warns on the open screen', await within(pg.locator('.screen > .warn').filter({ hasText: 'AA-1' })));
      [live[25], live[14], live[38]] = saved;
      await c.close();
    }
    {
      // Too much text for the sheet: refuse, rather than cut the bag label off silently.
      const long = 'ข้อความยาวมาก '.repeat(40);
      const c = await newRoom({ fixed: `const PN_FIXED = { heading: "${long}", storage: "${long}", extension: "${long}" };` });
      const pg = await open(c);
      await signIn(pg, pharmacy.email, pharmacy.password);
      await row(pg, 'AA-1').waitFor();
      await createNameFile(pg);
      await mapInfant(pg, 'AA-1', 'ทารกสังเคราะห์ '.repeat(5).trim(), '33333/69');
      await row(pg, 'AA-1').getByText('33333/69').waitFor();
      await row(pg, 'AA-1').getByRole('button', { name: 'พิมพ์สติกเกอร์' }).click();
      ok('a sheet that does not fit refuses with a reason', await within(pg.getByRole('alert').filter({ hasText: 'ไม่พอ' })));
      eq('…and does not print', await pg.evaluate(() => window.__prints), 0);
      ok('…and the log does not call it printed', !/พิมพ์แล้ว/.test(await row(pg, 'AA-1').innerText()));
      await c.close();
    }
    {
      // A tab left open across a release that moved a figure.
      const versionFile = { body: null };
      const c = await newRoom({ versionFile });
      const pg = await open(c);
      await signIn(pg, pharmacy.email, pharmacy.password);
      await row(pg, 'AA-1').waitFor();
      await createNameFile(pg);
      await mapInfant(pg, 'AA-1', 'ทารกสังเคราะห์', '44444/69');
      await row(pg, 'AA-1').getByText('44444/69').waitFor();
      versionFile.body = '"use strict";\nwindow.TPN_ROOM_VERSIONS = { constantsVersion: "2099-01-01.1", stickerSchema: 1 };\n';
      await row(pg, 'AA-1').getByRole('button', { name: 'พิมพ์สติกเกอร์' }).click();
      ok('a tab older than the release says to reload', await within(pg.getByRole('alert').filter({ hasText: 'โหลดหน้านี้ใหม่' })));
      eq('…and does not print', await pg.evaluate(() => window.__prints), 0);
      await c.close();
    }
    {
      // The same, seen when the list loads, before anyone presses Print (2026-11-17): a page
      // left open across a release judged new orders against its old versions and told the
      // room to ask the doctor for another Submit, which could not help.
      // The page loads this release's file; the host serves a newer one from then on.
      const versionFile = { body: null };
      const c = await newRoom({ versionFile });
      const pg = await open(c);
      await pg.locator('input[type=email]').waitFor();
      versionFile.body = '"use strict";\nwindow.TPN_ROOM_VERSIONS = { constantsVersion: "2099-01-01.1", stickerSchema: 1 };\n';
      await signIn(pg, pharmacy.email, pharmacy.password);
      await row(pg, 'AA-1').waitFor();
      const stale = pg.locator('.stale-page');
      ok('on load, a page older than the release says so above the list', await within(stale.filter({ hasText: 'หน้านี้ยังเป็นรุ่นเก่า' })));
      ok('…with a reload button', await within(stale.getByRole('button', { name: 'โหลดหน้านี้ใหม่' })));
      // AA-1 is on this page's release, which the host no longer serves: the doctor submits
      // again on the new release, and the page reloads too (Vera on this PR, 2026-11-17).
      const rowText = await row(pg, 'AA-1').innerText();
      ok('…and an order on the old release asks the doctor to reload NeoFeed and Submit, and the room to reload',
        /ให้หมอกดโหลดหน้า NeoFeed ใหม่ก่อน/.test(rowText) && /กดโหลดหน้านี้ใหม่ด้วย/.test(rowText) && !/หมอไม่ต้อง Submit ใหม่/.test(rowText), rowText);
      versionFile.body = null;
      await pg.getByRole('button', { name: 'รีเฟรช' }).click();
      await pg.locator('.counts').waitFor();
      await pg.waitForFunction(() => !document.querySelector('.stale-page'), null, { timeout: 5000 }).catch(() => {});
      eq('a refresh that reads this page\'s own release clears it', await stale.count(), 0);
      await c.close();
    }

    section('§12c Vera on the ward split, 2026-11-14: failed on its first commit');
    {
      // Two live rows for one infant: the older submitted, a newer revision a draft. The list
      // keeps one row per infant (currentOrders), so the top must count that list, not the server's rows.
      const log = g.sheet('Daily_Log').data;
      // CC-1, since §7 deleted SS-1's row.
      const extra = g.logRow('CC-1', logRowOf('CC-1')[0], { 2: 5, 3: 900, 14: 'draft', 15: 'doctor@dev.local', 27: 'doctor@dev.local', 35: 2 });
      log.push(extra);
      const c = await newRoom();
      const pg = await open(c);
      await signIn(pg, pharmacy.email, pharmacy.password);
      await pg.locator('.counts').waitFor();
      await pg.locator('section.ward[data-ward="NICU"] details.drafts summary').click();
      await row(pg, 'CC-1').waitFor();
      const num = (s, re) => Number((s.match(re) || [])[1]);
      const top = await text(pg, '.counts');
      const heads = await pg.locator('section.ward .ward-head').allInnerTexts();
      const sum = (re) => heads.reduce((n, h) => n + num(h, re), 0);
      eq('CC-1 shows once, as its newer draft', [await row(pg, 'CC-1').count(), /ฉบับร่าง รอหมอ Submit/.test(await row(pg, 'CC-1').innerText())], [1, true]);
      eq('top counts are the sums of the ward headings', [num(top, /(\d+)\s*Submit แล้ว/), num(top, /(\d+)\s*ฉบับร่าง/)],
        [sum(/Submit แล้ว (\d+)/), sum(/ฉบับร่าง (\d+)/)]);
      log.splice(log.indexOf(extra), 1);
      await c.close();
    }

    section('§12d a name or AN edited after its sticker printed (Vera on the names page; Pp: "เพิ่มเลย")');
    {
      const c = await newRoom();
      const pg = await open(c);
      await signIn(pg, pharmacy.email, pharmacy.password);
      await row(pg, 'AA-1').waitFor();
      await createNameFile(pg);
      await mapInfant(pg, 'AA-1', 'ทารกสังเคราะห์ ดี', '44444/69');
      await row(pg, 'AA-1').getByText('44444/69').waitFor();
      const printAndClose = async (label, n) => {
        await row(pg, 'AA-1').getByRole('button', { name: label }).click();
        await pg.waitForFunction((k) => window.__prints === k, n);
        await pg.evaluate(() => window.dispatchEvent(new Event('afterprint')));
        await pg.waitForFunction(() => !document.getElementById('sticker-sheet'));
      };
      await printAndClose('พิมพ์สติกเกอร์', 1);
      await row(pg, 'AA-1').getByText(/พิมพ์แล้ว/).waitFor();
      eq('a print with the mapping before it: no flag', await row(pg, 'AA-1').locator('.renamed').count(), 0);
      // The AN corrected from the names page after the print.
      await pg.getByRole('button', { name: 'รายชื่อทั้งหมด' }).click();
      const names = pg.getByRole('dialog', { name: 'รายชื่อในไฟล์ชื่อ' });
      await names.locator('tr[data-session="AA-1"]').getByRole('button', { name: 'แก้ชื่อ / AN' }).click();
      await pg.getByLabel('AN', { exact: true }).fill('45444/69');
      await pg.getByRole('dialog', { name: 'ใส่ชื่อกับ AN' }).getByRole('button', { name: 'บันทึก' }).click();
      await names.locator('tr[data-session="AA-1"]').getByText('45444/69').waitFor();
      const be = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${Number(d.slice(0, 4)) + 543}`;
      ok('the names page flags the row: that day\'s bag has the old name or AN',
        new RegExp(`แก้หลังพิมพ์ ถุงของวันที่ ${be(today).replace(/\//g, '\\/')}`).test(await names.locator('tr[data-session="AA-1"] .renamed').innerText().catch(() => '')));
      await names.getByRole('button', { name: 'กลับไปรายการ order' }).click();
      ok('…and the order row says so, and to reprint', /แก้ชื่อหรือ AN หลังพิมพ์.*กดพิมพ์ซ้ำ/.test(await row(pg, 'AA-1').locator('.renamed').innerText().catch(() => '')));
      // บันทึก with nothing changed writes nothing: no new history line.
      await row(pg, 'AA-1').getByRole('button', { name: /ชื่อ \/ AN/ }).click();
      const historyLines = async () => pg.getByRole('dialog', { name: 'ใส่ชื่อกับ AN' }).locator('.history p').count();
      const before = await historyLines();
      await pg.getByRole('dialog', { name: 'ใส่ชื่อกับ AN' }).getByRole('button', { name: 'บันทึก' }).click();
      await pg.getByRole('dialog', { name: 'ใส่ชื่อกับ AN' }).waitFor({ state: 'detached' });
      await row(pg, 'AA-1').getByRole('button', { name: /ชื่อ \/ AN/ }).click();
      eq('บันทึก with nothing changed adds no history line', await historyLines(), before);
      await pg.getByRole('dialog', { name: 'ใส่ชื่อกับ AN' }).getByRole('button', { name: 'ยกเลิก' }).click();
      // A reprint after the edit clears it.
      await printAndClose('พิมพ์ซ้ำ', 2);
      await pg.waitForFunction(() => !document.querySelector('li[data-session="AA-1"] .renamed'), null, { timeout: 5000 }).catch(() => {});
      eq('a reprint after the edit clears the row\'s flag', await row(pg, 'AA-1').locator('.renamed').count(), 0);
      await pg.getByRole('button', { name: 'รายชื่อทั้งหมด' }).click();
      await names.locator('tr[data-session="AA-1"]').waitFor();
      eq('…and the names page\'s, with the page open', await names.locator('tr[data-session="AA-1"] .renamed').count(), 0);
      // The PC clock steps back an hour after that print, and the AN is corrected: the edit's time is now
      // earlier than the print's. Only the mapping the print recorded (mappingAt) shows the bag is stale
      // (Vera's third check: without that line in printOrder this passes no more).
      await names.getByRole('button', { name: 'กลับไปรายการ order' }).click();
      await pg.clock.setSystemTime(new Date(Date.now() - 3600000));
      await row(pg, 'AA-1').getByRole('button', { name: /ชื่อ \/ AN/ }).click();
      await pg.getByLabel('AN', { exact: true }).fill('46444/69');
      await pg.getByRole('dialog', { name: 'ใส่ชื่อกับ AN' }).getByRole('button', { name: 'บันทึก' }).click();
      await row(pg, 'AA-1').getByText('46444/69').waitFor();
      eq('a clock stepped back before the edit: the row is still flagged, from the mapping the print used',
        await row(pg, 'AA-1').locator('.renamed').count(), 1);
      await pg.getByRole('button', { name: 'รายชื่อทั้งหมด' }).click();
      await names.locator('tr[data-session="AA-1"]').waitFor();
      ok('…and the names page names today\'s bag',
        new RegExp(be(today).replace(/\//g, '\\/')).test(await names.locator('tr[data-session="AA-1"] .renamed').innerText().catch(() => '')));
      await c.close();
    }

    section('§12e the fullest real worksheet at full size, under a name that wraps (Vera on the 2026-11-19 stickers)');
    {
      // SS-1 is gone by now, so AA-1 (an iso bed) carries it. Thirteen stocks: one amino acid product, and no Addamel N (it holds the print). That is the most
      // a real order prints. Since 2026-12-01 (14 pt, ZnSO4 on the right) its twelve left rows under a long
      // name that wraps do not fit at 14 pt, so the page steps that column to 12 pt before printing.
      const aa13 = pjOf('AA-1');
      Core.STOCK_ROWS.forEach(([k]) => { aa13.stockMl[k] = ['amiparen10', 'aminoplasmal15', 'addamel'].includes(k) ? '0' : '188.8'; });
      logRowOf('AA-1')[38] = JSON.stringify(aa13);
      const c = await newRoom();
      const pg = await open(c);
      await signIn(pg, pharmacy.email, pharmacy.password);
      await row(pg, 'AA-1').waitFor();
      await createNameFile(pg);
      await mapInfant(pg, 'AA-1', 'ทารกสังเคราะห์ เอ ชื่อยาวมากสำหรับทดสอบการตัดบรรทัดบนสติกเกอร์ห้อง TPN', '55555/69');
      await row(pg, 'AA-1').getByText('55555/69').waitFor();
      await row(pg, 'AA-1').getByRole('button', { name: 'พิมพ์สติกเกอร์' }).click();
      await pg.waitForFunction(() => window.__prints === 1);
      const ws = await pg.evaluate(() => {
        const part = document.querySelector('#sticker-sheet .part-worksheet');
        const name = part.querySelector('.big-name');
        const main = part.querySelector('.stock:not(.stock-side)');
        return { rows: part.querySelectorAll('.stock tr').length, left: main.querySelectorAll('tr').length,
          side: part.querySelectorAll('.stock-side tr').length,
          step: [main.classList.contains('dense'), main.classList.contains('denser')],
          size: getComputedStyle(main.querySelector('td')).fontSize,
          nameLines: Math.round(name.getBoundingClientRect().height / parseFloat(getComputedStyle(name).lineHeight || '0')) };
      });
      // Since the 2026-12-01 mock-up (14 pt, ZnSO4 in the right column): twelve rows on the left,
      // one past the eleven that fit at 14 pt, so this bag prints its left column at 12 pt.
      eq('thirteen rows: twelve on the left, ZnSO4 on the right', [ws.rows, ws.left, ws.side], [13, 12, 1]);
      eq('…the left column steps to 12 pt, not to the 10.5 pt step', [ws.step, ws.size], [[true, false], '16px']);
      ok('the name wraps onto a second line, so the case means something', ws.nameLines >= 2);
      await pg.emulateMedia({ media: 'print' });
      const fit13 = await pg.evaluate(() => [document.getElementById('sticker-sheet'), ...document.querySelectorAll('#sticker-sheet .part')].map((e) => e.scrollHeight <= e.clientHeight + 1));
      const pdf13 = await pg.pdf({ preferCSSPageSize: true, printBackground: true });
      ok('every part fits, measured under print', fit13.length === 4 && fit13.every(Boolean));
      eq('…on one A4 page', (pdf13.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length, 1);
      if (process.env.TPN_ROOM_13_PDF_OUT) fs.writeFileSync(process.env.TPN_ROOM_13_PDF_OUT, pdf13);
      await c.close();
    }

    section('§12f the common eleven-stock bag under a name that wraps the head line (Vera on the 2026-12-01 worksheet)');
    {
      // One amino acid product, no K2HPO4, no trace element: eleven rows on the left, which fit at 14 pt
      // under a two-line head. §12e's long name wraps the head to three lines; counting rows would print
      // 14 pt and the page would refuse the sheet. The step is measured, so it prints smaller. (A name
      // near the field's 80 characters is refused by the PN label, as it was before this change.)
      const eleven = ['d50w', 'aminoven10', 'nacl20', 'glycophos', 'naAcetate', 'kcl', 'mgso4_10', 'caGluconate', 'soluvit', 'peditrace', 'heparin'];
      const aa11 = pjOf('AA-1');
      Core.STOCK_ROWS.forEach(([k]) => { aa11.stockMl[k] = eleven.includes(k) ? '18.8' : '0'; });
      logRowOf('AA-1')[38] = JSON.stringify(aa11);
      const longName = 'ทารกสังเคราะห์ เอ ชื่อยาวมากสำหรับทดสอบการตัดบรรทัดบนสติกเกอร์ห้อง TPN';
      const c = await newRoom();
      const pg = await open(c);
      await signIn(pg, pharmacy.email, pharmacy.password);
      await row(pg, 'AA-1').waitFor();
      await createNameFile(pg);
      await mapInfant(pg, 'AA-1', longName, '44444/69');
      await row(pg, 'AA-1').getByText('44444/69').waitFor();
      await row(pg, 'AA-1').getByRole('button', { name: 'พิมพ์สติกเกอร์' }).click();
      await pg.waitForFunction(() => window.__prints === 1);
      const ws11 = await pg.evaluate(() => {
        const part = document.querySelector('#sticker-sheet .part-worksheet');
        const head = part.querySelector('.part-head');
        return { left: part.querySelectorAll('.stock:not(.stock-side) tr').length, side: part.querySelectorAll('.stock-side').length,
          headLines: Math.round(head.getBoundingClientRect().height / parseFloat(getComputedStyle(head).lineHeight)),
          size: getComputedStyle(part.querySelector('.stock td')).fontSize };
      });
      eq('eleven rows on the left, no right-column table', [ws11.left, ws11.side], [11, 0]);
      ok(`the head line wraps to three lines (${ws11.headLines}), so the case means something`, ws11.headLines >= 3);
      eq('…and the left column stepped to 12 pt to fit', ws11.size, '16px');
      await pg.emulateMedia({ media: 'print' });
      const fit11 = await pg.evaluate(() => [document.getElementById('sticker-sheet'), ...document.querySelectorAll('#sticker-sheet .part')].map((e) => e.scrollHeight <= e.clientHeight + 1));
      ok('…it prints, and every part fits, measured under print', fit11.length === 4 && fit11.every(Boolean));
      await c.close();
    }

    section('§13 no page error, no CSP violation');
    eq('the console stayed clean', problems, []);
  } catch (e) {
    fail++;
    console.log('  FAIL  the run stopped: ' + (e && e.stack ? e.stack.split('\n').slice(0, 6).join(' | ') : e));
  } finally {
    await browser.close();
    await dev.stop();
  }
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
