// Timelapse capture: screenshot the dashboard every --interval s (default 20) during phases train/eval,
// JPEG q70 1280 px, train_0001.jpg / eval_0001.jpg ..., and push each frame to the rented machine right away.
//   node capture_timelapse.mjs                       # real run (env REMOTE_*, STATE_FILE for Vast.ai)
//   node capture_timelapse.mjs --vast-once           # capture only the blurred Vast panel image, then exit (check it by eye!)
//   --interval 20  --url http://127.0.0.1:19040/  --out ./out/frames  --remote-dir '~/evidence/evidence/live/timelapse/frames'
//   --no-upload  --vast-url <url>  --vast-every 20  --allow-no-state  --exit-on-phase teardown  --max-frames N
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { makeRemote } from './lib/remote.mjs';
import { refreshVast, VAST_URL } from './lib/vast.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(fs.readFileSync(path.join(HERE, 'config.json'), 'utf8'));
const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
const flag = (k) => a.includes(k);
const INTERVAL = Number(opt('--interval', 20)) * 1000;
const URL_ = opt('--url', `http://127.0.0.1:${cfg.port}/`);
const OUT = path.resolve(opt('--out', path.join(HERE, 'out', 'frames')));
const REMOTE_DIR = opt('--remote-dir', '~/evidence/evidence/live/timelapse/frames');
const STATE_DIR = process.env.DASH_STATE_DIR || path.join(HERE, '.state');
const STATE_FILE = process.env.STATE_FILE || path.resolve(HERE, '../../../../_private/vast_state.json');
const VAST_EVERY = Number(opt('--vast-every', 20)) * 1000;
const VAST_URL_ = opt('--vast-url', VAST_URL);
const PHASES = new Set(opt('--phases', 'train,eval').split(','));
const MAXQ = 1280; const CAP_BYTES = 150 * 1024;
const remote = makeRemote();
fs.mkdirSync(OUT, { recursive: true });

const log = (m) => { const l = `${new Date().toISOString()} ${m}`; console.log(l); try { fs.appendFileSync(path.join(OUT, '..', 'capture.log'), l + '\n'); } catch {} };
const vastOpts = (browser) => ({ browser, stateFile: STATE_FILE, url: VAST_URL_, outFile: path.join(STATE_DIR, 'vast_latest.jpg'), statusFile: path.join(STATE_DIR, 'vast_status.json'), allowNoState: flag('--allow-no-state') });

const browser = await chromium.launch();
if (flag('--vast-once')) {
  const r = await refreshVast(vastOpts(browser));
  log(`vast-once: ${JSON.stringify(r)} -> ${path.join(STATE_DIR, 'vast_latest.jpg')}`);
  await browser.close(); process.exit(r.ok ? 0 : 1);
}
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getState() {
  try { const r = await fetch(new URL('api/state', URL_), { signal: AbortSignal.timeout(4000) }); return await r.json(); } catch { return null; }
}
async function openPage() { await page.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 15000 }); await page.waitForFunction(() => window.__refresh, null, { timeout: 8000 }); }

const counters = {};
async function nextIndex(prefix) {
  let mx = 0;
  const re = new RegExp(`^${prefix}_(\\d+)\\.jpg$`);
  for (const f of fs.readdirSync(OUT)) { const m = re.exec(f); if (m) mx = Math.max(mx, Number(m[1])); }
  const r = await remote.run(`ls -1 ${REMOTE_DIR.replace(/^~\//, '$HOME/')} 2>/dev/null`, { timeoutMs: 10000 });
  if (r.code === 0 || r.stdout) for (const f of r.stdout.split('\n')) { const m = re.exec(f.trim()); if (m) mx = Math.max(mx, Number(m[1])); }
  else log(`WARN cannot list remote frames (${r.stderr.trim().slice(0, 120)}) - numbering from local files only`);
  return mx + 1;
}

const backlog = []; // frames whose upload failed: [{name, path, t}]
async function upload(name, file) {
  if (flag('--no-upload')) return { ok: true, skipped: true };
  const r = await remote.uploadFile(file, REMOTE_DIR, name);
  return { ok: r.code === 0, err: r.stderr.trim().slice(0, 160) };
}

let vastBusy = false; let vastLast = 0;
function maybeVast() {
  if (vastBusy || Date.now() - vastLast < VAST_EVERY) return;
  vastBusy = true;
  refreshVast(vastOpts(browser)).then((r) => { if (!r.ok) log(`vast panel: ${r.message}`); }).catch(() => {}).finally(() => { vastBusy = false; vastLast = Date.now(); });
}

async function capture(prefix, phase) {
  if (!(prefix in counters)) counters[prefix] = await nextIndex(prefix);
  const idx = counters[prefix]; const name = `${prefix}_${String(idx).padStart(4, '0')}.jpg`;
  try { await page.evaluate(() => window.__refresh()); } catch { await openPage().catch(() => {}); }
  const tShot = Date.now();
  const buf = await page.screenshot({ type: 'jpeg', quality: 70 });
  const file = path.join(OUT, name); fs.writeFileSync(file, buf);
  counters[prefix] = idx + 1;
  const size = buf.length;
  if (size > CAP_BYTES) log(`WARN ${name} is ${size} bytes > ${CAP_BYTES} (150 KB cap) - simplify the dashboard`);
  let res = await upload(name, file);
  const lat = (Date.now() - tShot) / 1000;
  if (!res.ok) { backlog.push({ name, file, t: tShot }); log(`UPLOAD FAIL ${name}: ${res.err} (queued, ${backlog.length} pending)`); }
  else log(`frame ${name} phase=${phase} ${size} B upload ${lat.toFixed(2)}s${lat > 30 ? ' WARN >30s (60s rule!)' : ''}`);
  fs.appendFileSync(path.join(OUT, '..', 'frames.tsv'), `${name}\t${new Date(tShot).toISOString()}\t${size}\t${res.ok ? 'ok' : 'FAIL'}\t${lat.toFixed(2)}\n`);
  return res.ok;
}
async function drainBacklog() {
  while (backlog.length) {
    const b = backlog[0]; const r = await upload(b.name, b.file);
    if (!r.ok) return; backlog.shift(); log(`late upload ok ${b.name} (${((Date.now() - b.t) / 1000).toFixed(0)}s after capture - outside the 60 s chain)`);
  }
}

log(`capture start interval=${INTERVAL / 1000}s url=${URL_} out=${OUT} remote=${remote.describe()}:${REMOTE_DIR} vastState=${fs.existsSync(STATE_FILE) ? 'present' : 'MISSING'}`);
vastLast = 0; maybeVast(); await sleep(100); for (let i = 0; i < 60 && vastBusy; i++) await sleep(250);
await openPage().catch((e) => log(`WARN open dashboard: ${e.message}`));
let prevPhase = null; let nextAt = 0; let taken = 0; const maxFrames = Number(opt('--max-frames', Infinity));
process.on('SIGINT', async () => { log('SIGINT - closing'); await browser.close().catch(() => {}); process.exit(0); });
while (taken < maxFrames) {
  const st = await getState();
  const phase = st && st.data && st.age_s != null && st.age_s < 90 ? st.data.phase : null;
  if (phase !== prevPhase) { log(`phase: ${prevPhase} -> ${phase}`); if (PHASES.has(phase)) nextAt = Date.now(); prevPhase = phase; }
  if (phase && flag('--exit-on-phase') && phase === opt('--exit-on-phase')) { log('exit-on-phase reached'); break; }
  if (phase && PHASES.has(phase) && Date.now() >= nextAt) {
    try { await capture(phase, phase); taken++; } catch (e) { log(`ERROR capture: ${String(e.message).split('\n')[0]}`); await openPage().catch(() => {}); }
    nextAt = Math.max(nextAt + INTERVAL, Date.now() + INTERVAL / 2);
    maybeVast(); drainBacklog().catch(() => {});
  }
  await sleep(500);
}
log(`done: ${taken} frames`); await browser.close();
