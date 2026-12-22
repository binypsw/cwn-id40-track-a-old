// The three GPU GIF scenes of README_central step 6, recorded against OUR web app (AI_MODE=gpu, behind the SSH tunnel):
//   node capture_gpu_scenes.mjs e2e      -> gpu-e2e.gif       (phase serve: submit 10 items -> /results final -> /telemetry both upstreams up)
//   node capture_gpu_scenes.mjs load     -> gpu-load.gif      (phase load, config c3: /telemetry while loadgen runs; start both together)
//   node capture_gpu_scenes.mjs failover -> gpu-failover.gif  (phase failover: use --delay 25 --duration 20 => seconds 25-45)
// Options: --web <base url> (env WEB_URL, default http://127.0.0.1:3430)  --out <dir> (default ./out/gif)
//          --duration 18 (load/failover recording seconds)  --delay 0 (seconds to wait before recording starts)  --items 10
// Env: STAFF_USER/STAFF_PASS (submitter, default staff1), ADMIN_USER/ADMIN_PASS (default admin1) - public test password is the default
//      ITEMS_DIR (track A: folder of images, first N sorted) or ITEMS_FILE (track B: text file, 1 item per line)
// GIF: 10 fps, width <= 960, <= 3 MB, <= 20 s (palettegen; width/colours reduced automatically; long e2e runs are sped up to fit 20 s).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { chromium } from 'playwright';

const a = process.argv.slice(2);
const scene = a[0];
const opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
if (!['e2e', 'load', 'failover'].includes(scene)) { console.error('usage: node capture_gpu_scenes.mjs e2e|load|failover [--web URL] [--out DIR] [--duration S] [--delay S] [--items N]'); process.exit(2); }
const WEB = (opt('--web', process.env.WEB_URL || 'http://127.0.0.1:3430')).replace(/\/$/, '');
const OUT = path.resolve(opt('--out', './out/gif'));
const DUR = Number(opt('--duration', scene === 'failover' ? 20 : 18)); const DELAY = Number(opt('--delay', 0)); const N = Number(opt('--items', 10));
const OUTFILE = path.join(OUT, { e2e: 'gpu-e2e.gif', load: 'gpu-load.gif', failover: 'gpu-failover.gif' }[scene]);
const staff = { u: process.env.STAFF_USER || 'staff1', p: process.env.STAFF_PASS || 'Hw-test-pass' };
const admin = { u: process.env.ADMIN_USER || 'admin1', p: process.env.ADMIN_PASS || 'Hw-test-pass' };
if (spawnSync('ffmpeg', ['-version']).status !== 0) { console.error('ffmpeg not found on PATH'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const tid = (page, id) => page.locator(`[data-testid="${id}"]`);

async function login(page, who) {
  await page.goto(`${WEB}/login`, { waitUntil: 'domcontentloaded' });
  await tid(page, 'login-username').fill(who.u); await tid(page, 'login-password').fill(who.p); await tid(page, 'login-submit').click();
  await page.waitForURL((u) => !/\/login/.test(u.pathname), { timeout: 15000 });
}
async function showStamp(page) {
  const st = tid(page, 'build-stamp').first();
  await st.scrollIntoViewIfNeeded().catch(() => {});
  const txt = (await st.textContent().catch(() => null)) || '';
  if (!txt) console.warn('WARN build-stamp not found on', page.url());
  else console.log('build-stamp:', txt.trim().replace(/\s+/g, ' '));
  return txt;
}
async function sleep(ms) { await new Promise((r) => setTimeout(r, ms)); }

const browser = await chromium.launch();
// 1) login OUTSIDE the recording (so the GIF starts on the page that matters), keep the session
const pre = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const prePage = await pre.newPage();
await login(prePage, scene === 'e2e' ? staff : admin);
const storage = await pre.storageState(); await pre.close();
if (DELAY > 0) { console.log(`waiting ${DELAY}s before recording (start your load/failover command NOW)`); for (let s = DELAY; s > 0; s -= 5) { console.log(`  ${s}s`); await sleep(Math.min(5, s) * 1000); } }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'scene-'));
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: storage, recordVideo: { dir: tmp, size: { width: 1280, height: 720 } } });
const page = await ctx.newPage(); const video = page.video();
const t0 = Date.now();
if (scene === 'e2e') {
  await page.goto(`${WEB}/submit`, { waitUntil: 'domcontentloaded' });
  const files = tid(page, 'submit-files');
  if ((await files.count()) && (process.env.ITEMS_DIR || !(await tid(page, 'submit-text').count()))) {
    const dir = process.env.ITEMS_DIR; if (!dir) throw new Error('set ITEMS_DIR (folder of images; first N sorted are sent)');
    const list = fs.readdirSync(dir).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort().slice(0, N).map((f) => path.join(dir, f));
    if (list.length < N) console.warn(`WARN only ${list.length} images in ITEMS_DIR`);
    await files.setInputFiles(list);
  } else {
    const lines = process.env.ITEMS_FILE ? fs.readFileSync(process.env.ITEMS_FILE, 'utf8').split(/\r?\n/).filter(Boolean).slice(0, N)
      : Array.from({ length: N }, (_, i) => `sample item ${i + 1}`);
    await tid(page, 'submit-text').fill(lines.join('\n'));
  }
  await page.waitForTimeout(800);
  await tid(page, 'submit-send').click();
  // track A redirects to /results; track B stays on /submit and shows a success note -> wait for either, then open /results
  await Promise.race([page.waitForURL(/results/, { timeout: 6000 }), tid(page, 'submit-ok').or(tid(page, 'submit-success')).first().waitFor({ timeout: 6000 })]).catch(() => {});
  if (!/results/.test(page.url())) await page.goto(`${WEB}/results`, { waitUntil: 'domcontentloaded' });
  const rows = tid(page, 'result-row');
  const deadline = Date.now() + 150000;
  for (;;) {
    const st = await rows.evaluateAll((els) => els.slice(0, 40).map((e) => e.getAttribute('data-status')));
    if (st.length >= N && st.slice(0, N).every((s) => s && !/QUEUED|PROCESSING|PENDING/i.test(s))) break;
    if (Date.now() > deadline) { console.warn('WARN timeout waiting for final statuses'); break; }
    await page.waitForTimeout(500);
  }
  const rid = await rows.evaluateAll((els) => els.slice(0, 20).map((e) => e.getAttribute('data-request-id')).filter(Boolean));
  fs.writeFileSync(path.join(OUT, 'gpu-e2e.request_ids.txt'), rid.join('\n') + '\n');
  console.log(`request_ids found in rows: ${rid.length} (-> gpu-e2e.request_ids.txt; each must appear in nginx_access.log)`);
  await showStamp(page); await page.waitForTimeout(2500);
  // telemetry needs the admin/reviewer role
  await ctx.clearCookies(); await login(page, admin);
  await page.goto(`${WEB}/telemetry`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(1500);
  const up = await tid(page, 'upstream-row').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-upstream')}=${e.getAttribute('data-state')}`));
  console.log('upstreams:', up.join(' '));
  await showStamp(page); await page.waitForTimeout(3500);
} else {
  await page.goto(`${WEB}/telemetry`, { waitUntil: 'domcontentloaded' });
  await showStamp(page);
  const end = t0 + DUR * 1000; let last = '';
  while (Date.now() < end) {
    const up = await tid(page, 'upstream-row').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-upstream')}:${e.getAttribute('data-state')}:${e.getAttribute('data-count')}`)).catch(() => []);
    if (up.join() !== last) { last = up.join(); console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s ${last}`); }
    await page.waitForTimeout(1000);
  }
}
await ctx.close(); const webm = await video.path(); await browser.close();

// 2) webm -> gif (10 fps, <=960 wide, <=3 MB, <=20 s)
const dur = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', webm]).toString().trim()) - 0.5;
const speed = dur > 19.5 ? 19.5 / dur : 1; if (speed < 1) console.warn(`WARN recording ${dur.toFixed(1)} s > 20 s: sped up x${(1 / speed).toFixed(2)} to fit (build-stamp clock still shows real time)`);
let ok = false;
for (const [w, colors] of [[960, 64], [960, 40], [800, 40], [720, 32], [640, 24]]) {
  const vf = `setpts=${speed}*(PTS-STARTPTS),fps=10,scale=${w}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=${colors}:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`;
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-ss', '0.5', '-i', webm, '-t', '20', '-vf', vf, '-loop', '0', OUTFILE]);
  if (spawnSync('gifsicle', ['--version']).status === 0) spawnSync('gifsicle', ['-O3', '--lossy=60', '-b', OUTFILE]);
  const size = fs.statSync(OUTFILE).size;
  console.log(`gif width=${w} colors=${colors}: ${size} bytes`);
  if (size <= 3 * 1024 * 1024) { ok = true; break; }
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`${ok ? 'wrote' : 'TOO BIG:'} ${OUTFILE} ${fs.statSync(OUTFILE).size} bytes`);
process.exit(ok ? 0 : 1);
