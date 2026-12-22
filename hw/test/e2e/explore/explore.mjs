// Exploratory session (D1). Runs inside the Playwright container; prints + saves everything it observes.
// node explore/explore.mjs   -> /evidence/explore/observations.json + screenshots
import { chromium, request } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE_URL || 'http://host.docker.internal:3440';
const OUT = '/evidence/explore';
fs.mkdirSync(OUT, { recursive: true });
const obs = [];
const note = (probe, text) => { obs.push({ probe, text }); console.log(`[${probe}] ${text}`); };
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const KEY = { 'X-Test-Key': 'hw-test-key' };
async function postBatch(user, files, urgent = 'false') {
  const lr = await api.post('/api/auth/login', { data: { username: user, password: 'Hw-test-pass' } });
  const cookie = lr.headersArray().filter((h) => h.name.toLowerCase() === 'set-cookie').map((h) => h.value.split(';')[0]).join('; ');
  const fd = new FormData();
  for (const n of files) fd.append('files', new Blob([JPG], { type: 'image/jpeg' }), n);
  if (urgent !== null) fd.append('urgent', urgent);
  const r = await fetch(`${BASE}/api/batches`, { method: 'POST', headers: { Cookie: cookie }, body: fd });
  return { status: r.status, text: await r.text() };
}
const pad = (b, n) => Buffer.concat([b, Buffer.alloc(n - b.length)]);

const browser = await chromium.launch();
const mk = async () => { const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 1000, height: 625 }, locale: 'th-TH', timezoneId: 'Asia/Bangkok' }); return { ctx, page: await ctx.newPage() }; };
const api = await request.newContext({ baseURL: BASE });
const reset = () => api.post('/api/test/reset', { headers: KEY });
const pause = (p) => api.post('/api/test/dispatcher', { headers: KEY, data: { paused: p } });
const shot = (page, n) => page.screenshot({ path: `${OUT}/${n}.png` });
async function login(page, u, p = 'Hw-test-pass') {
  await page.goto('/login');
  await page.getByTestId('login-username').fill(u);
  await page.getByTestId('login-password').fill(p);
  await page.getByTestId('login-submit').click();
}
const safe = async (probe, fn) => { try { await fn(); } catch (e) { note(probe, `probe threw: ${String(e.message).split('\n')[0]}`); } };

await reset(); await pause(false);

// 1 login page
await safe('login-page', async () => {
  const { page, ctx } = await mk();
  await page.goto('/login');
  const ids = await page.locator('[data-testid]').evaluateAll((e) => e.map((x) => x.getAttribute('data-testid')));
  note('login-page', `title="${await page.title()}" testids=${ids.join(',')} password input type=${await page.getByTestId('login-password').getAttribute('type')}`);
  note('login-page', `build-stamp="${(await page.getByTestId('build-stamp').innerText()).trim()}"`);
  await shot(page, '01-login'); await ctx.close();
});

// 2 role x page matrix (UI)
const pages = ['/', '/login', '/submit', '/results', '/report', '/telemetry', '/nope'];
for (const u of ['staff1', 'staff2', 'reviewer1', 'admin1', null]) {
  await safe(`matrix-${u}`, async () => {
    const { page, ctx } = await mk();
    if (u) { await login(page, u); await page.waitForURL((x) => !x.pathname.startsWith('/login')); note(`matrix-${u}`, `landing after login: ${new URL(page.url()).pathname}; nav="${(await page.locator('header.top').innerText()).replace(/\s+/g, ' ')}"`); }
    const res = [];
    for (const p of pages) { const r = await page.goto(p); res.push(`${p}=>${r.status()}@${new URL(page.url()).pathname}`); }
    note(`matrix-${u}`, res.join('  '));
    if (u) await shot(page, `02-${u}-home`);
    await ctx.close();
  });
}
// API matrix
for (const u of ['staff1', 'reviewer1', 'admin1', null]) {
  await safe(`api-matrix-${u}`, async () => {
    const c = await request.newContext({ baseURL: BASE });
    if (u) await c.post('/api/auth/login', { data: { username: u, password: 'Hw-test-pass' } });
    const r = [];
    for (const p of ['/api/results', '/api/report', '/api/report/csv', '/api/telemetry', '/api/health']) r.push(`${p}=${(await c.get(p, { maxRedirects: 0 })).status()}`);
    note(`api-matrix-${u}`, r.join('  '));
    await c.dispose();
  });
}

// 3 login variants
await safe('login-variants', async () => {
  const { page, ctx } = await mk();
  const cases = [['staff1', 'wrong'], ['nobody', 'Hw-test-pass'], ['', ''], [' staff1 ', 'Hw-test-pass'], ['STAFF1', 'Hw-test-pass'], ['staff1', 'hw-test-pass'], ["' OR 1=1 --", 'x']];
  for (const [u, p] of cases) {
    await login(page, u, p);
    await page.waitForTimeout(700);
    const err = page.getByTestId('login-error');
    note('login-variants', `user=${JSON.stringify(u)} pw=${JSON.stringify(p)} -> ${(await err.count()) ? `error "${(await err.innerText()).trim()}"` : `no error, now at ${new URL(page.url()).pathname}`}`);
    await page.context().clearCookies();
  }
  await ctx.close();
});

// 4 submit page probes
await safe('submit', async () => {
  await reset();
  const { page, ctx } = await mk();
  await login(page, 'staff1'); await page.waitForURL('**/submit');
  await shot(page, '03-submit-empty');
  const send = async (files, urgent = false) => {
    if (files.length) await page.getByTestId('submit-files').setInputFiles(files); else await page.getByTestId('submit-files').setInputFiles([]);
    const box = page.getByTestId('submit-urgent'); if ((await box.isChecked()) !== urgent) await box.setChecked(urgent);
    await page.getByTestId('submit-send').click();
    await page.waitForTimeout(1200);
    const e = page.getByTestId('submit-error'), s = page.getByTestId('submit-success');
    return (await e.count()) ? `ERROR "${(await e.innerText()).trim()}"` : (await s.count()) ? `OK "${(await s.innerText()).trim()}"` : 'no message';
  };
  const f = (name, buf = JPG, mimeType = 'image/jpeg') => ({ name, mimeType, buffer: buf });
  note('submit', `no file chosen -> ${await send([])}`);
  note('submit', `31 files -> ${await send(Array.from({ length: 31 }, (_, i) => f(`p5_nh0_nm0_nv0_${i}.jpg`)))}`);
  note('submit', `gif -> ${await send([f('a.gif', GIF, 'image/gif')])}`);
  note('submit', `5MiB+1 -> ${await send([f('big.jpg', pad(JPG, 5 * 1048576 + 1))])}`);
  note('submit', `urgent 6 -> ${await send(Array.from({ length: 6 }, (_, i) => f(`p5_nh0_nm0_nv0_u${i}.jpg`)), true)}`);
  note('submit', `.txt with jpeg bytes -> ${await send([f('notes.txt')])}`);
  note('submit', `upper-case .JPG -> ${await send([f('p5_nh1_nm0_nv0_UP.JPG')])}`);
  note('submit', `Thai name -> ${await send([f('p2_nh0_nm0_nv0_ไทย.jpg')])}`);
  note('submit', `HTML in file name -> ${await send([f('p1_nh0_nm0_nv0_<img src=x onerror=alert(1)>.jpg')])}`);
  note('submit', `200-char file name -> ${await send([f(`p4_nh0_nm0_nv0_${'x'.repeat(190)}.jpg`)])}`);
  note('submit', `same name twice in one batch -> ${await send([f('dup_p5_nh0_nm1_nv0.jpg'), f('dup_p5_nh0_nm1_nv0.jpg')])}`);
  await shot(page, '04-submit-after');
  await page.goto('/results');
  await page.waitForTimeout(3000);
  const rows = await page.getByTestId('result-row').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-item').slice(0, 40)}|${e.getAttribute('data-status')}|u=${e.getAttribute('data-urgent')}|seq=${e.getAttribute('data-seq')}|att=${e.getAttribute('data-attempts')}`));
  note('submit', `rows stored after those attempts (${rows.length}): ${rows.join(' ;; ')}`);
  const xss = await page.evaluate(() => !!document.querySelector('img[src="x"]'));
  note('submit', `html in file name rendered as element on /results: ${xss}`);
  await shot(page, '05-results-after');
  await ctx.close();
});

// 5 double click on send
await safe('double-click', async () => {
  await reset();
  const { page, ctx } = await mk();
  await login(page, 'staff1'); await page.waitForURL('**/submit');
  await page.getByTestId('submit-files').setInputFiles([{ name: 'p5_nh0_nm0_nv0_dbl.jpg', mimeType: 'image/jpeg', buffer: JPG }]);
  await page.getByTestId('submit-send').dblclick();
  await page.waitForTimeout(2000);
  await page.goto('/results'); await page.waitForTimeout(1500);
  note('double-click', `rows after double-clicking send once with 1 file: ${await page.getByTestId('result-row').count()}`);
  await ctx.close();
});

// 6 timing, override dialog, report, telemetry
await safe('flow', async () => {
  await reset();
  const s1 = await request.newContext({ baseURL: BASE });
  await s1.post('/api/auth/login', { data: { username: 'staff1', password: 'Hw-test-pass' } });
  const t0 = Date.now();
  const flowPost = await postBatch('staff1', ['p5_nh1_nm0_nv0_a', 'p5_nh0_nm1_nv0_b', 'p0_nh0_nm0_nv0_c', 'p5_nh1_nm0_nv0_poison_d', 'p5_nh0_nm0_nv0_e'].map((n) => `${n}.jpg`));
  note('flow', `batch of 5 posted -> HTTP ${flowPost.status} ${flowPost.text}`);
  const { page, ctx } = await mk();
  await login(page, 'reviewer1'); await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  await page.goto('/results');
  await page.waitForTimeout(8000);
  note('flow', `rows after 8 s: ${(await page.getByTestId('result-row').evaluateAll((els) => els.map((e) => `${e.dataset.item.slice(0,24)}:${e.dataset.status}:att${e.dataset.attempts}`))).join(' ; ')}`);
  await page.waitForFunction(() => { const r = [...document.querySelectorAll('[data-testid=result-row]')]; return r.length === 5 && r.every((x) => !['QUEUED', 'PROCESSING'].includes(x.dataset.status)); }, null, { timeout: 60000 });
  note('flow', `5 items final after ${((Date.now() - t0) / 1000).toFixed(1)} s (incl. poison with 3 attempts)`);
  await shot(page, '06-results-reviewer');
  const first = page.getByTestId('result-row').first();
  note('flow', `override-open buttons on /results: ${await page.getByTestId('override-open').count()} (rows=5, one is ERROR)`);
  await page.getByTestId('result-row').filter({ hasText: 'p5_nh1_nm0_nv0_a' }).getByTestId('override-open').click();
  note('flow', `dialog default status="${await page.getByTestId('override-status').inputValue()}" options=${(await page.getByTestId('override-status').locator('option').allInnerTexts()).join('/')}`);
  await shot(page, '07-override-dialog');
  await page.getByTestId('override-submit').click(); await page.waitForTimeout(600);
  note('flow', `submit with empty reason -> ${(await page.getByTestId('override-error').count()) ? `"${(await page.getByTestId('override-error').innerText()).trim()}"` : 'no error'}`);
  await page.getByTestId('override-reason').fill('x'.repeat(5000));
  await page.getByTestId('override-status').selectOption('ALERT');
  await page.getByTestId('override-submit').click(); await page.waitForTimeout(800);
  note('flow', `override to the SAME status (ALERT) with 5000-char reason -> dialog ${(await page.getByRole('dialog').count()) ? 'still open' : 'closed'}; error=${(await page.getByTestId('override-error').count()) ? (await page.getByTestId('override-error').innerText()).trim() : 'none'}`);
  const kinds = await page.getByTestId('result-row').evaluateAll((els) => els.map((e) => `${e.dataset.item.slice(0, 22)}:${e.dataset.status}/${e.dataset.originalStatus}`));
  note('flow', `rows: ${kinds.join(' ; ')}`);
  await page.goto('/report'); await page.waitForTimeout(1500);
  note('flow', `report-date default=${await page.getByTestId('report-date').inputValue()} (today Bangkok=${new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' })}); rows=${await page.getByTestId('report-row').count()}`);
  note('flow', `report-row attrs: ${(await page.getByTestId('report-row').evaluateAll((els) => els.map((e) => [...e.attributes].filter((a) => a.name.startsWith('data-') && a.name !== 'data-testid').map((a) => `${a.name.slice(5)}=${a.value}`).join(' ')))).join(' || ')}`);
  await shot(page, '08-report');
  await page.getByTestId('report-date').fill('2020-01-01'); await page.waitForTimeout(2500);
  note('flow', `report for 2020-01-01: ${(await page.getByTestId('report-row').evaluateAll((els) => els.map((e) => `${e.dataset.unit} total=${e.dataset.total} rate=${e.dataset.okRate} alert=${e.dataset.alert}`))).join(' || ')}`);
  const csv = await (await s1.get('/api/report/csv')).status();
  const rv = await request.newContext({ baseURL: BASE }); await rv.post('/api/auth/login', { data: { username: 'reviewer1', password: 'Hw-test-pass' } });
  const body = await (await rv.get('/api/report/csv')).text();
  note('flow', `CSV as staff1 -> ${csv}; as reviewer1 body: ${JSON.stringify(body)}`);
  const csvBad = await rv.get('/api/report?date=not-a-date');
  note('flow', `GET /api/report?date=not-a-date -> ${csvBad.status()}`);
  await ctx.close();
  const a = await mk(); await login(a.page, 'admin1'); await a.page.waitForURL((u) => !u.pathname.startsWith('/login'));
  await a.page.goto('/telemetry'); await a.page.waitForTimeout(1500);
  note('flow', `telemetry pending="${await a.page.getByTestId('telemetry-pending').innerText()}" upstream rows: ${(await a.page.getByTestId('upstream-row').evaluateAll((els) => els.map((e) => `${e.dataset.upstream} ${e.dataset.state} count=${e.dataset.count}`))).join(' || ')}`);
  await shot(a.page, '09-telemetry');
  await a.ctx.close();
});

// 7 logout + back button
await safe('logout-back', async () => {
  const { page, ctx } = await mk();
  await login(page, 'staff1'); await page.waitForURL('**/submit');
  await page.goto('/results');
  await page.getByRole('button', { name: 'ออกจากระบบ' }).click(); await page.waitForURL('**/login');
  await page.goBack(); await page.waitForTimeout(1500);
  note('logout-back', `after logout + browser Back: url=${new URL(page.url()).pathname}; rows visible=${await page.getByTestId('result-row').count()}`);
  const r = await ctx.request.get('/api/results', { maxRedirects: 0 });
  note('logout-back', `GET /api/results after logout -> ${r.status()}`);
  await ctx.close();
});

// 8 odd API calls
await safe('odd-api', async () => {
  const c = await request.newContext({ baseURL: BASE });
  note('odd-api', `GET /api/test/reset -> ${(await c.get('/api/test/reset', { headers: KEY })).status()}`);
  note('odd-api', `POST /api/test/dispatcher bad body -> ${(await c.post('/api/test/dispatcher', { headers: KEY, data: { paused: 'maybe' } })).status()}`);
  note('odd-api', `POST /api/auth/login non-JSON body -> ${(await c.post('/api/auth/login', { data: 'x=1' })).status()}`);
  await c.post('/api/auth/login', { data: { username: 'staff1', password: 'Hw-test-pass' } });
  note('odd-api', `POST /api/batches without files field -> ${(await c.post('/api/batches', { multipart: { urgent: 'false' } })).status()}`);
  const y = await postBatch('staff1', ['p5_nh0_nm0_nv0.jpg'], 'yes'); note('odd-api', `POST /api/batches urgent="yes" -> ${y.status} ${y.text.slice(0, 80)}`);
  const nu = await postBatch('staff1', ['p5_nh0_nm0_nv0.jpg'], null); note('odd-api', `POST /api/batches without urgent field -> ${nu.status} ${nu.text.slice(0, 80)}`);
  note('odd-api', `POST override on unknown id -> ${(await c.post('/api/items/00000000-0000-0000-0000-000000000000/override', { data: { status: 'OK', reason: '1234567890' } })).status()}`);
  const h = (await c.get('/api/health')).headers();
  note('odd-api', `response headers on /api/health: ${Object.keys(h).join(',')}`);
});

await reset();
fs.writeFileSync(`${OUT}/observations.json`, JSON.stringify(obs, null, 2));
await browser.close(); await api.dispose();
console.log(`done: ${obs.length} observations`);
