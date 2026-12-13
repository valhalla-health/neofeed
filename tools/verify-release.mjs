#!/usr/bin/env node
// tools/verify-release.mjs — proves what a NeoFeed release actually serves.
//
// Neither host builds anything: tools/build.mjs runs on a developer machine and
// in CI, and its output is committed. So after a `main` → `release` merge, every
// file a host publishes must be byte-identical to git at the release commit.
// Cloudflare serves the app; GitHub Pages, since 2026-12-03, serves only what
// sends an old bookmark to moved.html. Per host, this checks:
//   - the shell (`/` is index.html)
//   - Cloudflare only: every same-origin script and link the shell names, and every ?v= token
//     against the first 10 hex of its file's sha256. vendor/ carries its React
//     version in the file name instead of a token, so it is checked by bytes.
//   - manifest.json, moved.html and every file under icons/ at that commit, and
//     on Pages boot.js and the two TPN-room pages
//   - the files that must not be published answer 404 (see hiddenFor)
//   - Cloudflare only: the CSP's script-src allows no 'unsafe-inline' and no
//     'unsafe-eval'. style-src keeps 'unsafe-inline' on purpose, for the
//     shell's own <style> block, so the header as a whole is not the test.
//
//   node tools/verify-release.mjs             # against the tip of `release`
//   node tools/verify-release.mjs <commit>    # against any commit or branch
//   node tools/verify-release.mjs --wait[=N]  # right after merging a release PR: check
//                                             # again every 30 s until both hosts serve
//                                             # the tip of `release`, for up to N min (10)
//
// Exit 0 only if every check passes. Needs Node 18+ and the network, and no
// npm install. Set GH_TOKEN to lift GitHub's anonymous API rate limit (two
// calls a run). See REFERENCE.md § Frontend, "Proving what a release serves".
//
// Trust a pass only after you have seen it fail. Pointed at a commit the hosts
// are NOT serving, such as `main` while it is ahead of `release`, it must fail
// on exactly the served files that differ, and on nothing else.

import { createHash, randomBytes } from "node:crypto";

const REPO = "valhalla-health/neofeed";
const HOSTS = [
  { base: "https://neofeed.valhalla-health.workers.dev/", csp: true },
  // Publishes only what sends an old bookmark to moved.html (_config.yml, 2026-12-03).
  // Cannot set response headers, so no CSP here (REFERENCE.md § Frontend, `_headers`).
  { base: "https://valhalla-health.github.io/neofeed/", csp: false, movedOnly: true },
];
const MOVED = ["boot.js", "moved.html", "manifest.json", "tpn-room.html", "tpn-room-check.html"];
// Files a host must answer 404 for, from the commit's own tree. A commit from
// before 2026-12-03 published the sources and put the app on Pages too, so a
// rollback to one is checked by the rules that commit shipped with.
function hiddenFor(paths, trimmed, movedOnly) {
  const always = ["gas-backend.gs", "REFERENCE.md"];
  if (!trimmed) return always;
  const sources = paths.filter((p) => p.endsWith(".jsx"));
  const app = movedOnly ? paths.filter((p) => /^(compiled|vendor|fonts)\//.test(p) || /^(data\.js|tpn-room[^/]*\.(js|css))$/.test(p)) : [];
  return [...always, "wrangler.jsonc", ...sources, ...app];
}
const ALWAYS = ["manifest.json", "moved.html", // plus every file under icons/
  // The TPN room's page. index.html does not link it, so it is named here.
  "tpn-room.html", "tpn-room-check.html", "tpn-room-check.js", "tpn-room-core.js", "tpn-room-store.js", "tpn-room.css",
  "compiled/tpn-room.js", "compiled/tpn-room-version.js",
  "fonts/sarabun/sarabun-thai-400-normal.woff2", "fonts/sarabun/sarabun-thai-700-normal.woff2",
  "fonts/sarabun/sarabun-latin-400-normal.woff2", "fonts/sarabun/sarabun-latin-700-normal.woff2", "fonts/sarabun/OFL.txt"];

const args = process.argv.slice(2);
const waitArg = args.find((a) => a === "--wait" || a.startsWith("--wait="));
const WAIT_MIN = waitArg ? Number(waitArg.split("=")[1] ?? 10) : 0;
const RETRY_MS = 30_000;

let failures = 0;
// While an attempt runs its output is held, so a --wait attempt that the hosts
// have not caught up with prints one line instead of every check.
let held = null;
const out = (m) => (held ? held.push(m) : console.log(m));
const pass = (m) => out(`  PASS ${m}`);
const fail = (m) => { failures++; out(`  FAIL ${m}`); };
const note = (m) => out(`  note ${m}`);
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// A dropped connection or a 5xx is retried twice; a 4xx and a byte mismatch
// never are. So a network blip cannot read as a failed release, and a real
// failure cannot be retried away. (The first run hit one "fetch failed" on
// GitHub Pages that did not recur in nine further requests.)
async function get(url, init = {}) {
  let why = "";
  for (let attempt = 1; attempt <= 3; attempt++) {
    if (attempt > 1) { note(`retrying ${url} after: ${why}`); await sleep(1500 * (attempt - 1)); }
    let res, buf;
    try {
      // follow: Cloudflare answers /x.html with a 307 to /x (its html_handling).
      res = await fetch(url, { ...init, redirect: "follow", signal: AbortSignal.timeout(30_000) });
      buf = Buffer.from(await res.arrayBuffer());
    } catch (e) {
      why = e.cause ? `${e.message}: ${e.cause.code || e.cause.message}` : e.message;
      continue;
    }
    if (res.status >= 500) { why = `HTTP ${res.status}`; continue; }
    if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
    return { buf, headers: res.headers };
  }
  throw new Error(`${why} (3 tries)`);
}

async function github(path) {
  const headers = { accept: "application/vnd.github+json" };
  const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
  if (token) headers.authorization = `Bearer ${token}`;
  try {
    return JSON.parse((await get(`https://api.github.com/repos/${REPO}/${path}`, { headers })).buf);
  } catch (e) {
    throw new Error(`GitHub API ${path}: ${e.message}`);
  }
}

// A random query on every request, so no CDN copy can answer for the host.
// Static hosts ignore it, and an existing ?v= is kept.
function fresh(url) {
  const u = new URL(url);
  u.searchParams.append("cb", randomBytes(6).toString("hex"));
  return u.href;
}

async function main() {
  if (waitArg && !(WAIT_MIN > 0)) throw new Error(`--wait takes minutes, as in --wait=15 (got ${waitArg})`);
  const ref = args.find((a) => !a.startsWith("--")) || "release";
  const sha = (await github(`commits/${encodeURIComponent(ref)}`)).sha;
  const releaseTip = ref === "release" ? sha : (await github("commits/release")).sha;
  console.log(`Checking both hosts against ${sha}${ref === sha ? "" : ` (${ref})`}`);
  if (sha !== releaseTip) {
    if (WAIT_MIN) {
      throw new Error(`--wait waits for the hosts to serve ${ref}, but they deploy release ` +
        `(${releaseTip.slice(0, 7)}), so it could never pass. Merge the release PR first, or drop --wait.`);
    }
    note(`not the tip of release (${releaseTip.slice(0, 7)}), which is what the hosts serve: expect failures`);
  }

  const tree = await github(`git/trees/${sha}?recursive=1`);
  if (tree.truncated) note("git tree listing truncated: icons/ may be incomplete");
  const iconPaths = tree.tree
    .filter((e) => e.type === "blob" && e.path.startsWith("icons/"))
    .map((e) => e.path);
  const blobs = tree.tree.filter((e) => e.type === "blob").map((e) => e.path);

  const gitCache = new Map();
  const gitBytes = (path) => {
    if (!gitCache.has(path)) {
      const enc = path.split("/").map(encodeURIComponent).join("/");
      gitCache.set(path, get(`https://raw.githubusercontent.com/${REPO}/${sha}/${enc}`).then((r) => r.buf));
    }
    return gitCache.get(path);
  };

  async function compare(path, served) {
    let git;
    try { git = await gitBytes(path); }
    catch (e) { fail(`${path}: not readable from git at ${sha.slice(0, 7)} (${e.message})`); return; }
    if (served.equals(git)) pass(`${path} == git`);
    else fail(`${path} differs from git (served ${served.length} B, git ${git.length} B)`);
  }

  const trimmed = /^\*\.jsx\s*$/m.test((await gitBytes(".assetsignore")).toString("utf8"));
  if (trimmed && !blobs.some((p) => p.endsWith(".jsx"))) throw new Error("no .jsx in the git tree: nothing to check as hidden");

  const start = Date.now();
  const deadline = start + WAIT_MIN * 60_000;
  for (let attempt = 1; ; attempt++) {
    failures = 0;
    held = [];
    await checkHosts();
    const lines = held;
    held = null;
    if (failures === 0 || !WAIT_MIN || Date.now() + RETRY_MS > deadline) {
      for (const m of lines) console.log(m);
      if (failures && WAIT_MIN) {
        console.log(`  gave up after ${Math.round((Date.now() - start) / 1000)} s, with no time left in ` +
          `--wait=${WAIT_MIN} for another try: the hosts still differ from ${sha.slice(0, 7)}`);
      }
      break;
    }
    console.log(`  try ${attempt} at ${new Date().toTimeString().slice(0, 8)}: ${failures} failure(s), ` +
      `the hosts are not serving ${sha.slice(0, 7)} yet; again in ${RETRY_MS / 1000} s`);
    await sleep(RETRY_MS);
  }

  console.log(`=== ${failures} failure(s)`);
  process.exitCode = failures ? 1 : 0;

  async function checkHosts() {
    for (const host of HOSTS) {
      const { base, csp } = host;
      const movedOnly = !!host.movedOnly && trimmed;
      out(`=== ${base}`);
      const basePath = new URL(base).pathname;
      let shell;
      try { shell = await get(fresh(base)); }
      catch (e) { fail(`shell: ${e.message}`); continue; }
      await compare("index.html", shell.buf);

      const seen = new Set(["index.html"]);
      const html = movedOnly ? "" : shell.buf.toString("utf8");
      for (const [, attr, value] of html.matchAll(/\s(src|href)="([^"]+)"/g)) {
        const url = new URL(value, base);
        if (!/^https?:$/.test(url.protocol)) continue;
        if (url.origin !== new URL(base).origin) {
          if (attr === "src") note(`skip external script ${value}`);
          continue;
        }
        if (!url.pathname.startsWith(basePath)) { fail(`${value} points outside the app`); continue; }
        const path = decodeURIComponent(url.pathname.slice(basePath.length));
        if (path === "" || seen.has(path)) continue;
        seen.add(path);

        let served;
        try { served = (await get(fresh(url.href))).buf; }
        catch (e) { fail(`${path}: ${e.message} from host`); continue; }
        await compare(path, served);

        const token = url.searchParams.get("v");
        if (!token) continue;
        const got = sha256(served).slice(0, 10);
        if (got === token) pass(`${path} ?v=${token} matches its hash`);
        else if (path.startsWith("vendor/")) note(`${path} ?v=${token}, hash ${got}: vendor/ is checked by name`);
        else fail(`${path} ?v=${token} but the served file hashes to ${got}`);
      }

      for (const path of [...(movedOnly ? MOVED : ALWAYS), ...iconPaths]) {
        if (seen.has(path)) continue;
        seen.add(path);
        let served;
        try { served = (await get(fresh(new URL(path, base).href))).buf; }
        catch (e) { fail(`${path}: ${e.message} from host`); continue; }
        await compare(path, served);
      }

      for (const path of hiddenFor(blobs, trimmed, movedOnly)) {
        try { await get(fresh(new URL(path, base).href)); fail(`${path} is published, and must not be`); }
        catch (e) {
          if (e.status === 404) pass(`${path} is not published`);
          else fail(`${path}: expected 404, got ${e.message}`);
        }
      }

      if (!csp) { note("no CSP check: this host cannot set response headers"); continue; }
      const header = shell.headers.get("content-security-policy");
      if (!header) { fail("no Content-Security-Policy header"); continue; }
      const directives = header.split(";").map((d) => d.trim()).filter(Boolean);
      const named = (n) => directives.find((d) => d.split(/\s+/)[0].toLowerCase() === n);
      const scriptSrc = named("script-src") || named("default-src");
      if (!scriptSrc) fail("CSP has neither script-src nor default-src");
      else if (/'unsafe-(inline|eval)'/i.test(scriptSrc)) fail(`CSP allows inline script or eval: ${scriptSrc}`);
      else pass(`CSP ${scriptSrc}, no 'unsafe-inline' or 'unsafe-eval'`);
    }
  }
}

main().catch((e) => {
  console.error(`verify-release: ${e.message}`);
  process.exitCode = 2;
});
