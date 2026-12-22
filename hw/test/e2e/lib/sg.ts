import { expect, request as pwRequest, type APIRequestContext, type Page, type TestInfo } from '@playwright/test';
import fs from 'node:fs';

export const BASE = process.env.BASE_URL || 'http://host.docker.internal:3440';
export const TEST_KEY = process.env.TEST_KEY || 'hw-test-key';
export const PASSWORD = 'Hw-test-pass';
export const TAG = 'hw-40a-jfk4by';
export const NGINX_LOG = process.env.NGINX_LOG || '/logs/nginx_access.log';
export const MB5 = 5 * 1024 * 1024;

// ---- tiny images (same bytes as hw/test/gen-images.mjs)
const JPEG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
export function makeImage(kind: 'jpg' | 'png' | 'gif' = 'jpg', size = 0): Buffer {
  const base = kind === 'png' ? PNG : kind === 'gif' ? GIF : JPEG;
  if (!size || size <= base.length) return Buffer.from(base);
  return Buffer.concat([base, Buffer.alloc(size - base.length, 0)]);
}
export type F = { name: string; buffer?: Buffer };
const mime = (n: string) => (/\.png$/i.test(n) ? 'image/png' : /\.gif$/i.test(n) ? 'image/gif' : 'image/jpeg');
/** n files `<prefix>_001.jpg` ... */
export const names = (prefix: string, n: number, ext = 'jpg'): F[] =>
  Array.from({ length: n }, (_, i) => ({ name: `${prefix}_${String(i + 1).padStart(3, '0')}.${ext}` }));
export const one = (name: string): F[] => [{ name }];
const asPayload = (f: F) => ({ name: f.name, mimeType: mime(f.name), buffer: f.buffer || makeImage(/\.png$/i.test(f.name) ? 'png' : 'jpg') });

// ---- test API
export async function apiCtx(): Promise<APIRequestContext> {
  return pwRequest.newContext({ baseURL: BASE });
}
export async function reset(): Promise<void> {
  const c = await apiCtx();
  const r = await c.post('/api/test/reset', { headers: { 'X-Test-Key': TEST_KEY } });
  expect(r.status(), 'reset').toBe(200);
  await c.dispose();
}
export async function setPaused(paused: boolean): Promise<void> {
  const c = await apiCtx();
  const r = await c.post('/api/test/dispatcher', { headers: { 'X-Test-Key': TEST_KEY }, data: { paused } });
  expect(r.status(), 'dispatcher').toBe(200);
  await c.dispose();
}

// ---- API sessions (separate cookie jars, so one TC can act as several users)
export class Api {
  constructor(public ctx: APIRequestContext, public user: string, public cookie = '') {}
  static async as(user: string, password = PASSWORD): Promise<Api> {
    const ctx = await apiCtx();
    const r = await ctx.post('/api/auth/login', { data: { username: user, password } });
    expect(r.status(), `login ${user}`).toBe(200);
    const cookie = r.headersArray().filter((h) => h.name.toLowerCase() === 'set-cookie').map((h) => h.value.split(';')[0]).join('; ');
    return new Api(ctx, user, cookie);
  }
  static anon = async () => new Api(await apiCtx(), 'anon');
  /** multipart upload with several `files` parts (Playwright's own multipart cannot repeat a field) */
  async submit(files: F[], urgent = false, headers: Record<string, string> = {}) {
    const fd = new FormData();
    for (const f of files) {
      const p = asPayload(f);
      fd.append('files', new Blob([p.buffer]), p.name);
    }
    fd.append('urgent', urgent ? 'true' : 'false');
    const r = await fetch(`${BASE}/api/batches`, { method: 'POST', redirect: 'manual', headers: { ...(this.cookie ? { Cookie: this.cookie } : {}), ...headers }, body: fd });
    let json: any = null;
    try { json = await r.json(); } catch { /* not json */ }
    return { status: r.status, json, retryAfter: (r.headers.get('retry-after') ?? undefined) as string | undefined };
  }
  async get(url: string) {
    const r = await this.ctx.get(url, { maxRedirects: 0 });
    let json: any = null;
    try { json = await r.json(); } catch { /* */ }
    return { status: r.status(), json, res: r };
  }
  async post(url: string, data?: any) {
    const r = await this.ctx.post(url, { data, maxRedirects: 0 });
    let json: any = null;
    try { json = await r.json(); } catch { /* */ }
    return { status: r.status(), json };
  }
  async items(): Promise<any[]> { return (await this.get('/api/results')).json?.items || []; }
  async count(): Promise<number> { return (await this.items()).length; }
  async waitFinal(n: number, timeoutMs = 90_000): Promise<{ items: any[]; ms: number }> {
    const t0 = Date.now();
    for (;;) {
      const items = await this.items();
      if (items.length >= n && items.every((i) => !['QUEUED', 'PROCESSING'].includes(i.status))) return { items, ms: Date.now() - t0 };
      if (Date.now() - t0 > timeoutMs) throw new Error(`timeout waiting for ${n} final items; have ${items.length}, final ${items.filter((i) => !['QUEUED', 'PROCESSING'].includes(i.status)).length}`);
      await new Promise((r) => setTimeout(r, 250));
    }
  }
  async dispose() { await this.ctx.dispose(); }
}

/** Submit batches of <=30 until `count` normal items are queued (dispatcher must be paused). */
export async function fill(api: Api, count: number, prefix = 'p5_nh0_nm0_nv0_f', urgent = false) {
  let left = count, i = 0;
  while (left > 0) {
    const n = Math.min(30, left);
    const r = await api.submit(names(`${prefix}${i++}`, n), urgent);
    expect(r.status, `fill batch ${i}`).toBe(201);
    left -= n;
  }
}

// ---- UI helpers
export async function caption(page: Page, text: string) {
  await page.evaluate((t) => { sessionStorage.setItem('tc-note', t); (window as any).__renderNote?.(); }, text).catch(() => {});
}
export async function installCaption(page: Page, tcId: string) {
  await page.addInitScript((id) => {
    (window as any).__renderNote = () => {
      let d = document.getElementById('tc-note');
      if (!d) {
        d = document.createElement('div');
        d.id = 'tc-note';
        d.setAttribute('style', 'position:fixed;left:0;right:0;bottom:0;z-index:99999;background:#111;color:#ffe9a8;font:600 13px monospace;padding:4px 8px;opacity:.92;pointer-events:none');
        document.documentElement.appendChild(d);
      }
      d.textContent = `${id}  ${sessionStorage.getItem('tc-note') || ''}`;
    };
    window.addEventListener('DOMContentLoaded', () => (window as any).__renderNote());
    setInterval(() => (window as any).__renderNote(), 500);
  }, tcId);
}
/** page.goto that retries once on the sporadic net::ERR_ABORTED seen on the very first navigation of a fresh context */
export async function gotoSafe(page: Page, url: string) {
  try { await page.goto(url); } catch (e: any) {
    if (!/ERR_ABORTED/.test(String(e.message))) throw e;
    await page.waitForTimeout(500);
    await page.goto(url);
  }
}
/** API-only TCs: show the observed facts on a page so the video/GIF is not blank */
export async function evidence(page: Page, title: string, lines: string[]) {
  await gotoSafe(page, '/login');
  await page.evaluate(([t, l]) => {
    const d = document.createElement('pre');
    d.setAttribute('style', 'position:fixed;inset:60px 20px 40px 20px;background:#fff;border:2px solid #333;padding:12px;font:15px monospace;z-index:99998;overflow:auto;white-space:pre-wrap');
    d.textContent = `${t}\n\n${(l as string[]).join('\n')}`;
    document.documentElement.appendChild(d);
  }, [title, lines] as [string, string[]]);
  await page.waitForTimeout(2500);
}
export async function loginUi(page: Page, user: string, password = PASSWORD) {
  await gotoSafe(page, '/login');
  await page.getByTestId('login-username').fill(user);
  await page.getByTestId('login-password').fill(password);
  await page.getByTestId('login-submit').click();
}
export async function loginOk(page: Page, user: string) {
  await loginUi(page, user);
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
}
/** Pick files on /submit, optionally tick urgent, press send. Resolves when success or error text is shown. */
export async function submitUi(page: Page, files: F[], urgent = false): Promise<'ok' | 'error'> {
  if (!page.url().includes('/submit')) await page.goto('/submit');
  if (files.length) await page.getByTestId('submit-files').setInputFiles(files.map(asPayload));
  const box = page.getByTestId('submit-urgent');
  if ((await box.isChecked()) !== urgent) await box.setChecked(urgent);
  await page.getByTestId('submit-send').click();
  const ok = page.getByTestId('submit-success'), err = page.getByTestId('submit-error');
  await expect(ok.or(err)).toBeVisible({ timeout: 60_000 });
  return (await err.isVisible()) ? 'error' : 'ok';
}
export type Row = Record<string, string>;
export async function rowsUi(page: Page): Promise<Row[]> {
  return page.getByTestId('result-row').evaluateAll((els) =>
    els.map((e) => ({
      item: e.getAttribute('data-item') || '', unit: e.getAttribute('data-unit') || '', urgent: e.getAttribute('data-urgent') || '',
      status: e.getAttribute('data-status') || '', original: e.getAttribute('data-original-status') || '', seq: e.getAttribute('data-seq') || '',
      attempts: e.getAttribute('data-attempts') || '', upstream: e.getAttribute('data-upstream') || '', requestId: e.getAttribute('data-request-id') || '',
    })));
}
export const isFinal = (s: string) => !['QUEUED', 'PROCESSING'].includes(s);
/** Wait on /results until `n` rows exist and all are final. */
export async function waitRowsFinal(page: Page, n: number, timeout = 90_000): Promise<Row[]> {
  await expect
    .poll(async () => { const r = await rowsUi(page); return r.length >= n && r.every((x) => isFinal(x.status)); }, { timeout, intervals: [300, 500, 1000] })
    .toBe(true);
  return rowsUi(page);
}
/** Submit one file via the UI as `user` (default staff1) and return its final data-status. */
export async function statusOfFile(page: Page, fileName: string, user = 'staff1', file?: F): Promise<{ status: string; row: Row }> {
  await loginOk(page, user);
  const res = await submitUi(page, [file || { name: fileName }]);
  expect(res, 'submission accepted').toBe('ok');
  await page.goto('/results');
  const rows = await waitRowsFinal(page, 1);
  return { status: rows[0].status, row: rows[0] };
}
export async function openOverride(page: Page, itemName: string) {
  const row = page.getByTestId('result-row').filter({ has: page.locator(`td:text-is("${itemName}")`) });
  await row.getByTestId('override-open').click();
}
export function readNginxLog(): string[] {
  return fs.existsSync(NGINX_LOG) ? fs.readFileSync(NGINX_LOG, 'utf8').split('\n').filter(Boolean) : [];
}
export const tcNote = (info: TestInfo) => info.title.split(' ')[0];

// ---- nginx access-log helpers (the log file is never truncated by /api/test/reset, so every TC that reads it takes a baseline first: QA-29)
export type NginxLine = { requestId: string; upstream: string; status: number; uri: string };
export const logMark = (): number => readNginxLog().length;
export const logSince = (mark: number): NginxLine[] =>
  readNginxLog().slice(mark).map((l) => {
    const f = l.split('|');
    return { requestId: f[0], upstream: f[2], status: Number(f[5]), uri: f[7] };
  });
/** wait until the nginx log has at least `n` new lines since `mark` (access_log is written when the request finishes) */
export async function waitLog(mark: number, n: number, timeoutMs = 10_000): Promise<NginxLine[]> {
  const t0 = Date.now();
  for (;;) {
    const l = logSince(mark);
    if (l.length >= n || Date.now() - t0 > timeoutMs) return l;
    await new Promise((r) => setTimeout(r, 200));
  }
}
