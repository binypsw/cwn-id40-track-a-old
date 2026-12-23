// vast_backcheck.mp4: ONE continuous <=60 s video: Billing page (instance row with our label) -> empty Instances page.
// Corner overlay: UTC clock (seconds) + nonce. Email / balance / API key blurred. Run on YOUR machine within 60 min after the instance is deleted.
//   node record_vast_backcheck.mjs [--out vast_backcheck.mp4] [--nonce <n>] [--state-file <json>]
//        [--billing-s 28] [--instances-s 20] [--billing-url ..] [--instances-url ..] [--mock <base>=http://127.0.0.1:19040/mock]
// Needs system ffmpeg with libx264 (or run it in the docker image, see README).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { installPrivacy, installClockOverlay, verifyPrivacy } from './lib/privacy.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(fs.readFileSync(path.join(HERE, 'config.json'), 'utf8'));
const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
const mockBase = opt('--mock', null);
const OUT = path.resolve(opt('--out', 'vast_backcheck.mp4'));
const NONCE = opt('--nonce', cfg.nonce);
const STATE = opt('--state-file', process.env.STATE_FILE || path.resolve(HERE, '../../../../_private/vast_state.json'));
const BILL_S = Number(opt('--billing-s', 28)); const INST_S = Number(opt('--instances-s', 20));
const BILL_URL = opt('--billing-url', mockBase ? `${mockBase}/vast-billing` : 'https://cloud.vast.ai/billing/');
const INST_URL = opt('--instances-url', mockBase ? `${mockBase}/vast-empty` : 'https://cloud.vast.ai/instances/');
if (BILL_S + INST_S > 56) { console.error('billing-s + instances-s must be <= 56 (video must stay <= 60 s)'); process.exit(2); }
if (!mockBase && !fs.existsSync(STATE)) { console.error(`no storage state at ${STATE} - run: node save_vast_state.mjs`); process.exit(2); }
if (spawnSync('ffmpeg', ['-version']).status !== 0) { console.error('ffmpeg not found on PATH (needed for mp4/H.264). Install it or use the docker image (README).'); process.exit(2); }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'backcheck-'));
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, recordVideo: { dir: tmp, size: { width: 1280, height: 720 } }, ...(mockBase ? {} : { storageState: STATE }) });
await installPrivacy(ctx); await installClockOverlay(ctx, NONCE);
const page = await ctx.newPage();
const video = page.video();
let failed = null;
async function show(url, seconds, label) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  if ((await page.locator('input[type=password]').count()) > 0) throw new Error(`${label}: login form shown - storage state expired`);
  await verifyPrivacy(page, label);
  if (label === 'billing') {            // real Billing page: show the Transaction History row (instance id + cost) after a short look at the top
    await page.waitForTimeout(6000);
    await page.getByText('Transaction History').first().scrollIntoViewIfNeeded().catch(() => {});
    await page.evaluate(() => { const h = [...document.querySelectorAll('*')].find((e) => e.children.length === 0 && /^Transaction History$/.test((e.textContent || '').trim())); if (h) h.scrollIntoView({ block: 'start' }); });
    await page.waitForTimeout(500);
  }
  const end = Date.now() + seconds * 1000; let y = 0;
  while (Date.now() < end) {            // slow scroll down then up so a long list is visible
    await page.mouse.wheel(0, (Date.now() - (end - seconds * 1000)) < seconds * 500 ? 60 : -60); y++;
    await page.waitForTimeout(700);
  }
  await verifyPrivacy(page, label + ' (end)');
}
try { await show(BILL_URL, BILL_S, 'billing'); await show(INST_URL, INST_S, 'instances'); } catch (e) { failed = String(e.message); }
await ctx.close(); const webm = await video.path(); await browser.close();
if (failed) { console.error('ABORTED: ' + failed); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(1); }

let crf = 28; let size = 0;
for (const c of [28, 32, 36]) {
  crf = c;
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-ss', '0.4', '-i', webm, '-t', '59', '-vf', 'scale=1280:720', '-r', '15', '-c:v', 'libx264', '-crf', String(c), '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', OUT]);
  size = fs.statSync(OUT).size; if (size <= 9.5e6) break;
}
let dur = '?'; try { dur = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', OUT]).toString().trim(); } catch {}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`wrote ${OUT}: ${size} bytes, ${dur} s, crf ${crf}. LOOK AT IT before pushing (blur + nonce + billing row).`);
if (size > 10e6 || Number(dur) > 60) { console.error('LIMIT EXCEEDED (10 MB / 60 s)'); process.exit(1); }
