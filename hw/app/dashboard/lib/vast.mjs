// Capture of the Vast.ai Instances page (panel 1) with the privacy layer. Never throws; writes .state/vast_status.json
import fs from 'node:fs';
import path from 'node:path';
import { installPrivacy, verifyPrivacy } from './privacy.mjs';

export const VAST_URL = 'https://cloud.vast.ai/instances/';

export function writeStatus(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + '.tmp', JSON.stringify({ ts_utc: new Date().toISOString(), ...obj }));
  fs.renameSync(file + '.tmp', file);
}

/** opts: {browser, stateFile, url, outFile, statusFile, allowNoState} */
export async function refreshVast({ browser, stateFile, url = VAST_URL, outFile, statusFile, allowNoState = false }) {
  const hasState = stateFile && fs.existsSync(stateFile);
  if (!hasState && !allowNoState) {
    writeStatus(statusFile, { ok: false, message: 'no vast state' });
    return { ok: false, message: 'no vast state' };
  }
  let ctx;
  try {
    ctx = await browser.newContext({ viewport: { width: 900, height: 412 }, deviceScaleFactor: 1, ...(hasState ? { storageState: stateFile } : {}) });
    await installPrivacy(ctx);
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(1500);
    if (/login|sign-?in/i.test(new URL(page.url()).pathname) || (await page.locator('input[type=password]').count()) > 0) {
      writeStatus(statusFile, { ok: false, message: 'vast login expired - rerun save_vast_state.mjs' });
      return { ok: false, message: 'login expired' };
    }
    await verifyPrivacy(page, 'vast instances');
    const buf = await page.screenshot({ type: 'jpeg', quality: 65 });
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile + '.tmp', buf);
    fs.renameSync(outFile + '.tmp', outFile);
    writeStatus(statusFile, { ok: true, message: 'ok', bytes: buf.length });
    return { ok: true, bytes: buf.length };
  } catch (e) {
    const msg = String(e.message || e).split('\n')[0].slice(0, 160);
    writeStatus(statusFile, { ok: false, message: msg });
    return { ok: false, message: msg };
  } finally {
    if (ctx) await ctx.close().catch(() => {});
  }
}
