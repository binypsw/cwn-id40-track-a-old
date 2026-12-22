// Run ONCE on YOUR machine (headed browser). You log in to Vast.ai yourself; this script only saves the session
// (cookies + localStorage) to a Playwright storage-state JSON OUTSIDE the repo. Never commit it, never copy it to the rented machine.
//   node save_vast_state.mjs [out.json]      default: <CWN_id40>/_private/vast_state.json  (or env STATE_FILE)
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(process.argv[2] || process.env.STATE_FILE || path.resolve(HERE, '../../../../_private/vast_state.json'));
const rel = path.relative(HERE, out);
if (!rel.startsWith('..')) { console.error(`REFUSING: ${out} is inside the repo. Choose a path outside it (e.g. _private/vast_state.json).`); process.exit(2); }
fs.mkdirSync(path.dirname(out), { recursive: true });
const browser = await chromium.launch({ headless: false, channel: process.env.PW_CHANNEL || undefined });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
await page.goto('https://cloud.vast.ai/instances/');
console.log('\n1) Log in to Vast.ai in the opened window (2FA / captcha yourself).');
console.log('2) Wait until you SEE the Instances page, then come back here and press Enter.\n');
await new Promise((r) => readline.createInterface({ input: process.stdin }).once('line', r));
await page.goto('https://cloud.vast.ai/instances/', { waitUntil: 'domcontentloaded' }).catch(() => {});
await page.waitForTimeout(1500);
if (await page.locator('input[type=password]').count()) { console.error('Still on a login form - not saved. Log in first and rerun.'); await browser.close(); process.exit(1); }
await ctx.storageState({ path: out });
try { fs.chmodSync(out, 0o600); } catch {}
console.log(`saved session to ${out} (${fs.statSync(out).size} bytes). Keep it private - it is a login session.`);
await browser.close();
