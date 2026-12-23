// Background traffic through the web while recording the failover scene.
// /telemetry only learns an upstream is down when the dispatcher fails a call, so the web needs steady traffic.
// usage: ITEMS_DIR=<folder of jpg/png> node feed_items.mjs [--seconds 80] [--batch 4] [--every 1500]
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const WEB = (process.env.WEB_URL || 'http://127.0.0.1:3430').replace(/\/$/, '');
const SEC = Number(arg('--seconds', 80)), BATCH = Number(arg('--batch', 4)), EVERY = Number(arg('--every', 1500));
const dir = process.env.ITEMS_DIR; if (!dir) throw new Error('set ITEMS_DIR');
const imgs = fs.readdirSync(dir).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort().map((f) => path.join(dir, f));
const browser = await chromium.launch(); const ctx = await browser.newContext(); const page = await ctx.newPage();
await page.goto(`${WEB}/login`, { waitUntil: 'domcontentloaded' });
await page.locator('[data-testid="login-username"]').fill(process.env.STAFF_USER || 'staff1');
await page.locator('[data-testid="login-password"]').fill(process.env.STAFF_PASS || 'Hw-test-pass');
await page.locator('[data-testid="login-submit"]').click();
await page.waitForURL((u) => !/\/login/.test(u.pathname), { timeout: 15000 });
const end = Date.now() + SEC * 1000; let sent = 0, rej = 0, k = 0;
while (Date.now() < end) {
  const multipart = {};
  for (let i = 0; i < BATCH; i++) { const f = imgs[k++ % imgs.length]; multipart[`f${i}`] = { name: path.basename(f), mimeType: 'image/jpeg', buffer: fs.readFileSync(f) }; }
  const r = await ctx.request.post(`${WEB}/api/batches`, { multipart }).catch(() => null);
  if (r && r.status() < 300) sent += BATCH; else rej++;
  await new Promise((s) => setTimeout(s, EVERY));
}
console.log(`feed done: items_sent=${sent} rejected_batches=${rej}`);
await browser.close();
