import { test, expect } from '../lib/fixtures';
import { Api, BASE, PASSWORD, TAG, TEST_KEY, caption, evidence, loginOk, loginUi, names, one, submitUi, waitRowsFinal } from '../lib/sg';
import { request } from '@playwright/test';

const HOME_NAV: Record<string, string> = { staff1: '/submit', staff2: '/submit', reviewer1: '/results', admin1: '/telemetry' };

test('TC-AUTH-1 four accounts can log in (FR-01, V1)', async ({ page }) => {
  for (const u of ['staff1', 'staff2', 'reviewer1', 'admin1']) {
    await caption(page, `login ${u}`);
    await loginOk(page, u);
    await expect(page.getByTestId('build-stamp')).toBeVisible();
    await expect(page.locator('header.top .who')).toContainText(u);
    await page.goto(HOME_NAV[u]);
    expect(new URL(page.url()).pathname, `${u} reaches its own page`).toBe(HOME_NAV[u]);
    await page.request.post('/api/auth/logout');
    await page.context().clearCookies();
  }
});

test('TC-AUTH-2 wrong password is rejected with login-error (FR-01)', async ({ page }) => {
  await loginUi(page, 'staff1', 'wrong-password');
  await expect(page.getByTestId('login-error')).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/login');
  await page.goto('/results');
  expect(new URL(page.url()).pathname, 'still not logged in').toBe('/login');
});

test('TC-AUTH-3 unknown user and empty credentials are rejected (FR-01)', async ({ page }) => {
  await loginUi(page, 'nobody', PASSWORD);
  await expect(page.getByTestId('login-error')).toBeVisible();
  await page.getByTestId('login-username').fill('');
  await page.getByTestId('login-password').fill('');
  await page.getByTestId('login-submit').click();
  await expect(page.getByTestId('login-error')).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/login');
});

test('TC-AUTH-4 logout ends the session (FR-01, FR-02)', async ({ page }) => {
  await loginOk(page, 'staff1');
  await page.goto('/results');
  await page.getByRole('button', { name: 'ออกจากระบบ' }).click();
  await page.waitForURL('**/login');
  await page.goto('/results');
  expect(new URL(page.url()).pathname).toBe('/login');
  const r = await page.request.get('/api/results', { maxRedirects: 0 });
  expect(r.status()).toBe(401);
});

test('TC-HEALTH-1 /api/health answers 200 {"status":"ok"} (FR-18, NFR-06)', async ({ page }) => {
  const t0 = Date.now();
  const r = await page.request.get('/api/health');
  expect(r.status()).toBe(200);
  expect(await r.json()).toEqual({ status: 'ok' });
  expect(Date.now() - t0).toBeLessThan(5000);
  await page.goto('/api/health');
  await caption(page, 'GET /api/health -> 200 {"status":"ok"}');
});

test('TC-STAMP-1 build-stamp on every page: tag, mode, commit, UTC time (FR-16)', async ({ page }) => {
  const pages: [string, string][] = [['/login', ''], ['/submit', 'staff1'], ['/results', 'staff1'], ['/report', 'reviewer1'], ['/telemetry', 'admin1']];
  let last = '';
  for (const [path, user] of pages) {
    if (user && user !== last) {
      await page.context().clearCookies();
      await loginOk(page, user);
      last = user;
    }
    await page.goto(path);
    const text = (await page.getByTestId('build-stamp').innerText()).trim();
    expect(text, `${path} stamp`).toContain(TAG);
    expect(text, `${path} AI_MODE`).toContain('mock');
    expect(text, `${path} commit`).toMatch(/\b([0-9a-f]{7,12}|nogit)\b/);
    expect(text, `${path} UTC time`).toMatch(/\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}/);
  }
});

test('TC-API-1 test API needs a valid X-Test-Key on both endpoints; rejected calls change nothing (FR-17)', async ({ page }) => {
  const c = await request.newContext({ baseURL: BASE });
  const log: string[] = [];
  // state to protect: 2 finished items, dispatcher running
  const s1 = await Api.as('staff1');
  expect((await s1.submit(names('p5_nh0_nm0_nv0_k', 2))).status).toBe(201);
  await s1.waitFinal(2);
  const st = async (label: string, p: Promise<{ status(): number }>) => { const n = (await p).status(); log.push(`${label} -> ${n}`); return n; };
  const rst = '/api/test/reset', dsp = '/api/test/dispatcher';
  const bad = [
    await st('reset (no key)', c.post(rst)),
    await st('reset (wrong key)', c.post(rst, { headers: { 'X-Test-Key': 'wrong' } })),
    await st('reset (empty key)', c.post(rst, { headers: { 'X-Test-Key': '' } })),
    await st('dispatcher pause (no key)', c.post(dsp, { data: { paused: true } })),
    await st('dispatcher pause (wrong key)', c.post(dsp, { headers: { 'X-Test-Key': 'wrong' }, data: { paused: true } })),
  ];
  // QA-07: rejected calls must leave state unchanged -> items still there, dispatcher still running (a new item still finishes)
  expect(await s1.count(), 'rejected reset kept the items').toBe(2);
  expect((await s1.submit(one('p5_nh0_nm0_nv0_after.jpg'))).status).toBe(201);
  await s1.waitFinal(3, 30_000);
  log.push('after rejected calls: 2 items kept, dispatcher still running (3rd item finished)');
  const ok1 = await st('dispatcher resume (key)', c.post(dsp, { headers: { 'X-Test-Key': TEST_KEY }, data: { paused: false } }));
  const ok2 = await st('reset (key)', c.post(rst, { headers: { 'X-Test-Key': TEST_KEY } }));
  await evidence(page, 'TC-API-1 test API protection', log);
  expect(bad).toEqual([403, 403, 403, 403, 403]);
  expect([ok1, ok2]).toEqual([200, 200]);
  expect(await s1.count()).toBe(0);
  await c.dispose();
});

test('TC-NGINX-1 NGINX refuses /detect without or with a wrong Bearer key (FR-08, NFR-07; replaces manual TC-MAN-3)', async ({ page }) => {
  // The runner is on the compose network, so it can reach nginx directly (not published to the host).
  const c = await request.newContext();
  const url = 'http://nginx:8080/detect';
  const none = (await c.post(url)).status();
  const wrong = (await c.post(url, { headers: { Authorization: 'Bearer definitely-wrong' } })).status();
  const basic = (await c.post(url, { headers: { Authorization: 'Basic abc' } })).status();
  await evidence(page, 'TC-NGINX-1 POST /detect (direct to nginx)', [`no Authorization -> ${none}`, `Bearer wrong -> ${wrong}`, `Basic scheme -> ${basic}`, 'positive control: every item in the other TCs reaches status 200 through the Dispatcher, so it sends the accepted key']);
  expect([none, wrong, basic]).toEqual([401, 401, 401]);
  // positive control inside this TC: a real item gets processed => the Dispatcher's own Authorization header is accepted
  const s1 = await Api.as('staff1');
  expect((await s1.submit(one('p5_nh1_nm0_nv0_auth.jpg'))).status).toBe(201);
  const { items } = await s1.waitFinal(1);
  expect(items[0].status).toBe('ALERT');
  await c.dispose();
});

test('TC-API-2 reset clears items and restarts seq at 1; users survive (FR-17)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  expect((await s1.submit(names('p5_nh0_nm0_nv0_a', 3))).status).toBe(201);
  await s1.waitFinal(3);
  expect((await s1.items()).map((i) => i.seq).sort()).toEqual([1, 2, 3]);
  const c = await request.newContext({ baseURL: BASE });
  expect((await c.post('/api/test/reset', { headers: { 'X-Test-Key': TEST_KEY } })).status()).toBe(200);
  expect(await s1.count()).toBe(0);
  expect((await s1.submit(names('p5_nh0_nm0_nv0_b', 2))).status).toBe(201);
  const fin = await s1.waitFinal(2);
  expect(fin.items.map((i) => i.seq).sort()).toEqual([1, 2]);
  await loginOk(page, 'staff1'); // account still valid after reset
  await page.goto('/results');
  await waitRowsFinal(page, 2);
  await s1.dispose(); await c.dispose();
});

test('TC-OK-1 an ordinary item gets OK (V1, FR-10)', async ({ page }) => {
  await loginOk(page, 'staff1');
  expect(await submitUi(page, one('p3_nh0_nm0_nv0_site.jpg'))).toBe('ok');
  await page.goto('/results');
  const rows = await waitRowsFinal(page, 1);
  expect(rows[0].status).toBe('OK');
  expect(rows[0].original).toBe('OK');
  expect(rows[0].unit).toBe('U1');
});
