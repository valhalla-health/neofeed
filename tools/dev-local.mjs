#!/usr/bin/env node
// tools/dev-local.mjs — runs a NeoFeed tree on this machine against the REAL
// backend code, before a release (Pp, 2026-10-12: "ให้ dev local ก่อน deploy").
//
// Serves the files the hosts publish (index.html, boot.js, data.js, compiled/,
// vendor/, icons/, manifest.json, moved.html) from a temporary copy whose
// boot.js points at this server, and answers POST /gas with gas-backend.gs
// running in test/gas-vm-sandbox.cjs. The sandbox is seeded with made-up
// infants and two made-up accounts, so nothing reaches production and no real
// patient is on screen.
//
//   node tools/dev-local.mjs                      # this checkout, http://127.0.0.1:8155
//   node tools/dev-local.mjs --port 8156          # another port
//   node tools/dev-local.mjs --tree <dir>         # another tree, e.g. a release PR's head
//   node tools/dev-local.mjs --paed               # PAED_ENABLED is "true", as after Pp opens it on the live
//                                                 # project: สก.'s older-child form registers. Without it the
//                                                 # switch is unset, as a new deploy leaves it.
//   node tools/dev-local.mjs --nursing            # NURSING_LOG_ENABLED is "true": the nurses' I/O card shows, and a
//                                                 # nurse's order save is refused. Without it the switch is unset, as
//                                                 # on the live project, and no page has the card.
//
// Open http://127.0.0.1:<port>, not localhost: the fetch is same-origin only
// there. Sign in with "เข้าด้วย email อื่น" and an account the server prints at
// start; the passwords are new every run. See REFERENCE.md § Frontend,
// "Dev local before every release".
//
// Seeded for today (ward time), so the release-day screens are all reachable:
//   NICU 1 AA  submitted under this tree's CONSTANTS_VERSION   → prints
//   NICU 2 BB  draft                                            → not on the print list
//   NICU 3 CC  submitted under an older CONSTANTS_VERSION       → held: saved again first
//   NICU 4 DD  nothing today                                    → Needs entry
//   SCN 1  SS  submitted                                        → prints
//   SCN 2  TT  nothing today                                    → Needs entry
// A pharmacy account opens /tpn-room.html on the same data: AA and SS have sticker
// figures (design D14), BB is a draft, CC is under an older CONSTANTS_VERSION.

import { randomBytes } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SERVED = ["index.html", "boot.js", "data.js", "manifest.json", "moved.html", "compiled", "vendor", "icons",
  "tpn-room.html", "tpn-room-check.html", "tpn-room-check.js", "tpn-room-core.js", "tpn-room-store.js", "tpn-room.css", "fonts"];
const GAS_URL_LINE = /window\.NEOFEED_GAS_URL\s*=\s*"https:\/\/script\.google\.com\/macros\/s\/[^"]+";/;
const GSI_SCRIPT = /[ \t]*<script src="https:\/\/accounts\.google\.com\/gsi\/client"[^>]*><\/script>\r?\n?/;
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json",
  ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon",
};
// A day's order whose saved figures reproduce on reload (test/verify-ward-print-1012.cjs).
const CALC = { curWtG: 900, fluidTargetPerKg: 150, otherIV_mL: 0, drug_mL: 0, ioInput: 130, ioOutput: 60, drainContent: 0,
  totalTPN_mL: 110, dexPct: 12.5, aaPerKg: 3, lipidPerKg: 3, naCl: 2, kCl: 1, caPerKg: 60, glycophosP: 1 };
const OLDER_CONSTANTS = "2000-01-01.1";

// The served copy, with boot.js pointed at `gasUrl`. Throws rather than serve a
// copy that could still reach production.
function servedCopy(tree, gasUrl) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "neofeed-dev-"));
  for (const f of SERVED) {
    const src = path.join(tree, f);
    if (fs.existsSync(src)) fs.cpSync(src, path.join(dir, f), { recursive: true });
  }
  const boot = path.join(dir, "boot.js");
  const src = fs.readFileSync(boot, "utf8");
  if (!GAS_URL_LINE.test(src)) throw new Error("boot.js: the NEOFEED_GAS_URL line was not found");
  const out = src.replace(GAS_URL_LINE, `window.NEOFEED_GAS_URL = "${gasUrl}";`);
  if (/script\.google\.com\/macros/.test(out)) throw new Error("boot.js still names the production backend");
  fs.writeFileSync(boot, out);
  // Google Sign-In cannot work here (the sandbox refuses every Google token), and
  // a Google window seen on a dev-local run (PR #163) blocked the Browser pane
  // until a person closed it. The login page's red "could not load" alert is expected.
  const shell = path.join(dir, "index.html");
  const html = fs.readFileSync(shell, "utf8");
  if (!GSI_SCRIPT.test(html)) throw new Error("index.html: the Google Sign-In script tag was not found");
  fs.writeFileSync(shell, html.replace(GSI_SCRIPT, ""));
  return dir;
}

function seed(tree) {
  const require = createRequire(pathToFileURL(path.join(tree, "test", "x.cjs")));
  const SBX = require("./gas-vm-sandbox.cjs");
  const g = SBX.boot({ src: path.join(tree, "gas-backend.gs") });
  const constants = (fs.readFileSync(path.join(tree, "data.js"), "utf8").match(/CONSTANTS_VERSION\s*=\s*"([^"]+)"/) || [])[1];
  if (!constants) throw new Error("data.js: CONSTANTS_VERSION not found");

  const accounts = [
    { email: "doctor@dev.local", role: "doctor", name: "Dr Dev" },
    { email: "nurse@dev.local", role: "nurse", name: "Nurse Dev" },
  ].map(a => ({ ...a, password: randomBytes(9).toString("base64url") }));
  // Ward-scoped access (2026-11-24): a tree whose backend has the migration seeds the doctor and nurse with no ward
  // and runs it, as the live Sheet will be, so they hold NICU,SCN the way every existing account will.
  const migrates = typeof g.sb.applyStaffWardsMigration === "function";
  for (const a of accounts) g.addStaff(a.email, a.role, a.password, { name: a.name, ...(migrates ? { wards: "" } : {}) });
  const pharmacy = { email: "pharmacy@dev.local", role: "pharmacy", name: "Pharmacist Dev", password: randomBytes(9).toString("base64url") };
  g.addStaff(pharmacy.email, pharmacy.role, pharmacy.password, { name: pharmacy.name });
  // One account per ward-scope case, after the migration: an admin (every ward, and the Admin page's ward card), a
  // nurse who holds SCN only, and a doctor added later, with no ward. A tree from before ward scope gets none of them.
  const wardAccounts = !migrates ? [] : [
    { email: "admin@dev.local", role: "admin", name: "Admin Dev", wards: "" },
    { email: "scn.nurse@dev.local", role: "nurse", name: "SCN Nurse Dev", wards: "SCN" },
    { email: "new.doctor@dev.local", role: "doctor", name: "New Doctor Dev", wards: "" },
  ].map(a => ({ ...a, password: randomBytes(9).toString("base64url") }));
  if (migrates) {
    g.sb.applyStaffWardsMigration();
    for (const a of wardAccounts) g.addStaff(a.email, a.role, a.password, { name: a.name, wards: a.wards });
  }

  for (const [sid, name, bed] of [["AA-1", "AA", "NICU 1"], ["BB-1", "BB", "NICU 2"], ["CC-1", "CC", "NICU 3"],
    ["DD-1", "DD", "NICU 4"], ["SS-1", "SS", "SCN 1"], ["TT-1", "TT", "SCN 2"]]) {
    g.sheet("Patient_Registry").data.push(g.patRow(sid, { 1: name, 2: name, 10: bed }));
  }
  const today = SBX.wardToday();
  // The calculator reads an order's version from calcInput (data.js
  // savedCalcVersionOf), as real saves stamp it; the sheet column is a copy.
  const order = (status, version) => ({
    2: 5, 3: 900, 13: "TPN central", 14: status, 15: "doctor@dev.local",
    24: JSON.stringify({ ...CALC, constantsVersion: version }), 26: today + "T02:00:00.000Z",
    27: "doctor@dev.local", 28: 130, 29: 60, 30: 0, 31: version,
  });
  const day = SBX.bkkMidnight(today);
  const logSheet = g.sheet("Daily_Log");
  logSheet.maxColumns = 39;
  logSheet.data[0][38] = "printJson";
  const log = logSheet.data;
  // From this checkout's test/, not the tree's: --tree may be a commit from before it.
  const FX = createRequire(pathToFileURL(path.join(HERE, "..", "test", "x.cjs")))("./tpn-room-fixture.cjs");
  const figures = (version) => JSON.stringify({ ...FX.printJson(FX.loadData(tree), today), constantsVersion: version });
  log.push(g.logRow("AA-1", day, { ...order("submitted", constants), 38: figures(constants) }));
  log.push(g.logRow("BB-1", day, order("draft", constants)));
  log.push(g.logRow("CC-1", day, { ...order("submitted", OLDER_CONSTANTS), 38: figures(OLDER_CONSTANTS) }));
  log.push(g.logRow("SS-1", day, { ...order("submitted", constants), 38: figures(constants) }));
  return { g, accounts, pharmacy, wardAccounts, constants, today };
}

// Start the server. `port` 0 picks a free one. Resolves to { url, accounts, pharmacy,
// constants, today, g, stop, dir } (`dir`: the served copy, removed by stop).
export async function start({ tree = path.join(HERE, ".."), port = 8155, quiet = false, paed = false, nursing = false } = {}) {
  tree = path.resolve(tree);
  const { g, accounts, pharmacy, wardAccounts, constants, today } = seed(tree);
  if (paed) g.props.set("PAED_ENABLED", "true");
  if (nursing) g.props.set("NURSING_LOG_ENABLED", "true");
  // The TPN room's pages run under the hosts' real policy, with only the backend's
  // address swapped: a page that breaks under it fails here, not on the host.
  const headersFile = path.join(tree, "_headers");
  const roomCsp = fs.existsSync(headersFile) ? (fs.readFileSync(headersFile, "utf8").match(/^\s*Content-Security-Policy:\s*(.+)$/m) || [])[1] : "";
  let dir = null;
  const server = http.createServer((req, res) => {
    if (req.method === "POST" && req.url.split("?")[0] === "/gas") {
      let body = "";
      req.on("data", c => { body += c; });
      req.on("end", () => {
        let out;
        try { out = g.postText(body); } catch (e) { out = JSON.stringify({ status: "error", error: String(e) }); }
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(out);
      });
      return;
    }
    const rel = decodeURIComponent(req.url.split("?")[0]);
    const file = path.resolve(dir, "." + (rel === "/" ? "/index.html" : rel));
    // path.resolve on both sides: a '/'-joined root never prefixes a '\' path on Windows.
    if (!file.startsWith(path.resolve(dir) + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); res.end("not found"); return;
    }
    const headers = { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" };
    if (/^\/tpn-room(-check)?\.html$/.test(rel) && roomCsp) headers["Content-Security-Policy"] = roomCsp.trim();
    res.writeHead(200, headers);
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((ok, fail) => { server.once("error", fail); server.listen(port, "127.0.0.1", ok); });
  const url = `http://127.0.0.1:${server.address().port}`;
  dir = servedCopy(tree, url + "/gas");
  const stop = () => new Promise(ok => server.close(() => { fs.rmSync(dir, { recursive: true, force: true }); ok(); }));
  if (!quiet) {
    console.log(`NeoFeed dev-local: ${url}  (tree ${tree})`);
    console.log(`  backend: gas-backend.gs in the sandbox · CONSTANTS_VERSION ${constants} · ward day ${today}`);
    for (const a of [...accounts, pharmacy]) console.log(`  ${a.role.padEnd(8)} ${a.email}  ${a.password}`);
    for (const a of wardAccounts) console.log(`  ${a.role.padEnd(8)} ${a.email}  ${a.password}  (wards: ${a.wards || "none"})`);
    console.log(`  TPN room: ${url}/tpn-room.html (the pharmacy account)`);
    if (paed) console.log("  PAED_ENABLED true: the older-child form of สก. registers (the admin account holds every ward).");
    if (nursing) console.log("  NURSING_LOG_ENABLED true: the nurses' I/O card shows on an infant's Dashboard.");
    console.log("  Ctrl+C stops it. Made-up infants AA–DD (NICU) and SS–TT (SCN); see the header of this file.");
  }
  return { url, accounts, pharmacy, wardAccounts, constants, today, g, stop, dir };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
  start({ tree: arg("--tree") || path.join(HERE, ".."), port: Number(arg("--port") || 8155), paed: process.argv.includes("--paed"),
    nursing: process.argv.includes("--nursing") })
    .catch(e => { console.error("dev-local: " + e.message); process.exit(1); });
}
