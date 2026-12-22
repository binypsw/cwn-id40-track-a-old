// Self-tests used by rehearse.sh (also runnable by hand):
//   node selftest.mjs privacy --base http://127.0.0.1:19040/mock --out out/selftest   blur proof on the FAKE Vast page (+ fail-closed tests)
//   node selftest.mjs frames --dir out/frames                                          size / width / JPEG quality / numbering of captured frames
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { installPrivacy, verifyPrivacy } from './lib/privacy.mjs';

const [cmd, ...rest] = process.argv.slice(2);
const opt = (k, d) => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] : d; };
let fails = 0; const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); if (!ok) fails++; };

if (cmd === 'frames') {
  const dir = opt('--dir', 'out/frames'); const files = fs.readdirSync(dir).filter((f) => f.endsWith('.jpg')).sort();
  console.log(`${files.length} frames in ${dir}`);
  const idx = {};
  for (const f of files) {
    const b = fs.readFileSync(path.join(dir, f)); let w = 0; let h = 0; let q = null; let i = 2;
    while (i < b.length) { if (b[i] !== 0xff) { i++; continue; } const m = b[i + 1]; const len = b.readUInt16BE(i + 2);
      if (m === 0xdb && q === null) { const v = b[i + 5]; const scale = (v * 100 - 50) / 16; q = scale <= 100 ? Math.round((200 - scale) / 2) : Math.round(5000 / scale); }
      if (m >= 0xc0 && m <= 0xc2) { h = b.readUInt16BE(i + 5); w = b.readUInt16BE(i + 7); break; } i += 2 + len; }
    console.log(`  ${f}  ${b.length} B (${(b.length / 1024).toFixed(1)} KB)  ${w}x${h}  est.quality=${q}`);
    check(b.length <= 150 * 1024, `${f} <= 150 KB`); check(w === 1280, `${f} width 1280`); check(q >= 68 && q <= 72, `${f} quality ~70 (est ${q})`);
    const m = /^(train|eval)_(\d{4})\.jpg$/.exec(f); check(!!m, `${f} name pattern`); if (m) (idx[m[1]] ||= []).push(Number(m[2]));
  }
  for (const [k, v] of Object.entries(idx)) check(v.every((n, i) => n === i + 1), `${k}: numbering continuous 1..${v.length} (${v.join(',')})`);
  process.exit(fails ? 1 : 0);
}

if (cmd === 'privacy') {
  const base = opt('--base'); const out = path.resolve(opt('--out', 'out/selftest')); fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const shot = async (blur, url, name) => {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 620 } }); if (blur) await installPrivacy(ctx);
    const page = await ctx.newPage(); await page.goto(url); await page.waitForTimeout(1500);
    // regions that carry the fake PII
    const boxes = await page.evaluate(() => {
      const find = (re) => { const r = []; for (const e of document.querySelectorAll('span,code,b,div,td')) { if (e.children.length === 0 && re.test(e.textContent)) { const b = e.getBoundingClientRect(); r.push([b.x, b.y, b.width, b.height]); } } return r; };
      return { email: find(/@example\.com/), key: find(/^[a-f0-9]{60,}$/), balance: find(/^\$123\.45$/), rate: find(/\/hr/), tag: find(/^hw-\d+[ab]-[a-z0-9]+$/), amount: find(/^\$1\.18$/), billdate: find(/^2026-12-22 09:30$/) };
    });
    const png = await page.screenshot({ path: path.join(out, name) }); await ctx.close(); return { png, boxes };
  };
  const raw = await shot(false, `${base}/vast`, 'vast_raw.png');
  const blr = await shot(true, `${base}/vast`, 'vast_blurred.png');
  const rawB = await shot(false, `${base}/vast-billing`, 'billing_raw.png');
  const blrB = await shot(true, `${base}/vast-billing`, 'billing_blurred.png');
  // sharpness = mean |dx| gradient inside a region (text = high, blur = low) computed in a canvas
  const pg = await (await browser.newContext()).newPage();
  const sharp = async (png, box) => pg.evaluate(async ([b64, box]) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const [x, y, w, h] = box.map(Math.round); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, x, y, w, h, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data; let s = 0; for (let j = 0; j < h; j++) for (let i = 1; i < w; i++) { const k = (j * w + i) * 4; s += Math.abs(d[k] - d[k - 4]); } return s / (w * h);
  }, [png.toString('base64'), box]);
  for (const kind of ['email', 'key', 'balance', 'rate']) {
    const box = blr.boxes[kind][0]; if (!box) { check(false, `${kind}: element not found`); continue; }
    const a = await sharp(raw.png, box); const b = await sharp(blr.png, box);
    if (kind === 'rate') check(b > 0.6 * a, `$/hr cell stays readable: sharpness raw=${a.toFixed(2)} blurred-run=${b.toFixed(2)}`);
    else check(b < 0.25 * a, `${kind} region blurred: sharpness raw=${a.toFixed(2)} -> ${b.toFixed(2)}`);
  }
  // the BILLING evidence (instance label / end time / amount of the row) must stay readable, the account balance must not
  for (const kind of ['tag', 'billdate', 'amount']) {
    const box = blrB.boxes[kind][0]; if (!box) { check(false, `billing ${kind}: element not found`); continue; }
    const a = await sharp(rawB.png, box); const b = await sharp(blrB.png, box);
    check(b > 0.6 * a, `billing row ${kind} stays readable: sharpness raw=${a.toFixed(2)} blurred-run=${b.toFixed(2)}`);
  }
  { const box = blrB.boxes.balance[0]; if (!box) check(false, 'billing balance: element not found'); else { const a = await sharp(rawB.png, box); const b = await sharp(blrB.png, box); check(b < 0.25 * a, `billing balance blurred: sharpness raw=${a.toFixed(2)} -> ${b.toFixed(2)}`); } }
  // verifyPrivacy: passes with the layer, throws (fail closed) without it, handles an email split over inline nodes
  for (const p of ['vast', 'vast-billing', 'vast-empty', 'vast-split']) {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 620 } }); await installPrivacy(ctx); const page = await ctx.newPage(); await page.goto(`${base}/${p}`);
    let ok = true; try { await verifyPrivacy(page, p); } catch (e) { ok = false; console.log('   ', e.message); } check(ok, `verifyPrivacy passes on /${p}`);
    if (p === 'vast-split') await page.screenshot({ path: path.join(out, 'vast_split_blurred.png') });
    await ctx.close();
  }
  { const ctx = await browser.newContext(); const page = await ctx.newPage(); await page.goto(`${base}/vast`); let threw = false; try { await verifyPrivacy(page, 'no-layer'); } catch { threw = true; } check(threw, 'verifyPrivacy FAILS CLOSED when the privacy layer is missing'); await ctx.close(); }
  await browser.close(); process.exit(fails ? 1 : 0);
}
console.error('usage: selftest.mjs privacy|frames'); process.exit(2);
