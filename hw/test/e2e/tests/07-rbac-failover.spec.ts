import { test, expect } from '../lib/fixtures';
import { Api, caption, evidence, logMark, loginOk, names, one, rowsUi, waitLog, waitRowsFinal } from '../lib/sg';
import type { Page } from '@playwright/test';
import { BASE, makeImage, readNginxLog } from '../lib/sg';

const P5 = 'p5_nh0_nm0_nv0';

/** true when the page is refused: HTTP 403, or redirected to /login */
async function blocked(page: Page, path: string): Promise<boolean> {
  const r = await page.goto(path);
  return r?.status() === 403 || new URL(page.url()).pathname.startsWith('/login');
}
async function seedTwoUnits() {
  const s1 = await Api.as('staff1'), s2 = await Api.as('staff2');
  await s1.submit(names(`${P5}_u1`, 2)); await s2.submit(names(`${P5}_u2`, 3));
  await s1.waitFinal(2).catch(() => {});
  const rev = await Api.as('reviewer1');
  await rev.waitFinal(5);
  return { s1, s2, rev };
}

test('TC-G12-1 staff2 does not see U1 items in /results (G12, NFR-12, V14)', async ({ page }) => {
  await seedTwoUnits();
  await loginOk(page, 'staff2');
  await page.goto('/results');
  const rows = await waitRowsFinal(page, 3);
  expect(rows).toHaveLength(3);
  expect(rows.every((r) => r.unit === 'U2' && r.item.includes('_u2_'))).toBe(true);
});

test('TC-G12-2 staff1 sees only U1 through the API as well (G12, NFR-12)', async ({ page }) => {
  const { s1, s2 } = await seedTwoUnits();
  const a = await s1.items(), b = await s2.items();
  await evidence(page, 'TC-G12-2 GET /api/results per staff', [`staff1 -> ${a.length} items, units ${[...new Set(a.map((i) => i.unit))]}`, `staff2 -> ${b.length} items, units ${[...new Set(b.map((i) => i.unit))]}`]);
  expect(a).toHaveLength(2); expect(a.every((i) => i.unit === 'U1')).toBe(true);
  expect(b).toHaveLength(3); expect(b.every((i) => i.unit === 'U2')).toBe(true);
});

test('TC-G12-3 admin1 cannot use /submit /results /report and cannot submit (G12, V14)', async ({ page }) => {
  await loginOk(page, 'admin1');
  for (const p of ['/submit', '/results', '/report']) expect(await blocked(page, p), `admin1 ${p}`).toBe(true);
  const adm = await Api.as('admin1');
  expect((await adm.submit(one(`${P5}_a.jpg`))).status).toBe(403);
  expect((await adm.get('/api/results')).status).toBe(403);
  expect((await adm.get('/api/report')).status).toBe(403);
});

test('TC-G12-4 staff1 cannot open /telemetry or /report (G12, V14)', async ({ page }) => {
  await loginOk(page, 'staff1');
  for (const p of ['/telemetry', '/report']) expect(await blocked(page, p), `staff1 ${p}`).toBe(true);
  const s1 = await Api.as('staff1');
  expect((await s1.get('/api/telemetry')).status).toBe(403);
  expect((await s1.get('/api/report')).status).toBe(403);
});

test('TC-G12-5 reviewer1 sees U1 and U2 rows with override-open (G12)', async ({ page }) => {
  await seedTwoUnits();
  await loginOk(page, 'reviewer1');
  await page.goto('/results');
  const rows = await waitRowsFinal(page, 5);
  expect(new Set(rows.map((r) => r.unit))).toEqual(new Set(['U1', 'U2']));
  await expect(page.getByTestId('override-open')).toHaveCount(5);
});

test('TC-G12-6 reviewer1 cannot submit work (G12, FR-03)', async ({ page }) => {
  await loginOk(page, 'reviewer1');
  expect(await blocked(page, '/submit')).toBe(true);
  expect((await (await Api.as('reviewer1')).submit(one(`${P5}_r.jpg`))).status).toBe(403);
  expect((await (await Api.as('reviewer1')).get('/api/telemetry')).status).toBe(403);
});

test('TC-G12-7 anonymous visitors are sent to /login and get 401 from the API (G12, FR-02)', async ({ page }) => {
  for (const p of ['/submit', '/results', '/report', '/telemetry']) expect(await blocked(page, p), p).toBe(true);
  const anon = await Api.anon();
  for (const u of ['/api/results', '/api/report', '/api/telemetry']) expect([401, 403], u).toContain((await anon.get(u)).status);
  expect([401, 403]).toContain((await anon.submit(one('a.jpg'))).status);
});

test('TC-G12-8 admin1 sees /telemetry (FR-15, G12)', async ({ page }) => {
  await loginOk(page, 'admin1');
  await page.goto('/telemetry');
  expect(new URL(page.url()).pathname).toBe('/telemetry');
  await expect(page.getByTestId('telemetry-pending')).toBeVisible();
  await expect(page.getByTestId('build-stamp')).toBeVisible();
});

// ---- review follow-up (PLAN-REVIEW QA-05 / QA-06)
test('TC-G12-9 staff1 and staff2 see only their own unit in the UI and the API, both directions, with both units seeded (G12, NFR-12)', async ({ page }) => {
  await seedTwoUnits();
  await loginOk(page, 'staff1');
  await page.goto('/results');
  const r1 = await waitRowsFinal(page, 2);
  expect(r1.every((r) => r.unit === 'U1' && r.item.includes('_u1_'))).toBe(true);
  await page.context().clearCookies();
  await loginOk(page, 'staff2');
  await page.goto('/results');
  const r2 = await waitRowsFinal(page, 3);
  expect(r2.every((r) => r.unit === 'U2' && r.item.includes('_u2_'))).toBe(true);
  // no per-item route exists to fetch an item/image of another unit (DESIGN 8.4: only the list API; image bytes are cleared after processing)
  const s1 = await Api.as('staff1'), s2 = await Api.as('staff2');
  const foreign = (await s2.items())[0];
  for (const p of [`/api/items/${foreign.id}`, `/api/items/${foreign.id}/image`, `/api/results/${foreign.id}`]) expect([403, 404], `staff1 ${p}`).toContain((await s1.get(p)).status);
  expect((await s1.post(`/api/items/${foreign.id}/override`, { status: 'OK', reason: 'not allowed at all' })).status).toBe(403);
});

test('TC-G12-10 reviewer1 and staff2 cannot open the /telemetry page (G12, V14)', async ({ page }) => {
  await loginOk(page, 'reviewer1');
  expect(await blocked(page, '/telemetry'), 'reviewer1 /telemetry').toBe(true);
  await page.context().clearCookies();
  await loginOk(page, 'staff2');
  for (const p of ['/telemetry', '/report']) expect(await blocked(page, p), `staff2 ${p}`).toBe(true);
});

test('TC-G12-11 staff cannot submit for another unit: a spoofed unit field is ignored, the item stays in the staff unit (G12, FR-02)', async ({ page }) => {
  const s2 = await Api.as('staff2');
  const fd = new FormData();
  fd.append('files', new Blob([makeImage('jpg')]), `${P5}_spoof.jpg`);
  fd.append('urgent', 'false'); fd.append('unit', 'U1'); fd.append('submitted_by', 'staff1');
  const r = await fetch(`${BASE}/api/batches`, { method: 'POST', headers: { Cookie: s2.cookie }, body: fd });
  expect([201, 400, 403]).toContain(r.status);
  const rev = await Api.as('reviewer1');
  if (r.status === 201) await rev.waitFinal(1); // let the item finish so its upstream call cannot leak into the next TC's nginx-log window
  const items = await rev.items();
  expect(items.filter((i) => i.unit === 'U1'), 'nothing was filed under U1').toHaveLength(0);
  if (r.status === 201) expect(items.map((i) => i.unit)).toEqual(['U2']);
  await evidence(page, 'TC-G12-11 staff2 posts unit=U1 submitted_by=staff1', [`HTTP ${r.status}`, `stored rows: ${items.map((i) => `${i.item} unit=${i.unit}`).join(', ') || '(none)'}`]);
});

test('TC-FO-1 30 items use both upstreams: 2 upstream-rows with count>0, 2 addresses in nginx log (V15, FR-08, FR-15)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  const mark = logMark(); // QA-29: only lines written by THIS test count
  await s1.submit(names(`${P5}_t`, 30));
  await s1.waitFinal(30);
  await loginOk(page, 'admin1');
  await page.goto('/telemetry');
  const rows = page.getByTestId('upstream-row');
  await expect(rows).toHaveCount(2);
  for (let i = 0; i < 2; i += 1) {
    await expect(rows.nth(i)).toHaveAttribute('data-state', 'up');
    expect(Number(await rows.nth(i).getAttribute('data-count'))).toBeGreaterThan(0);
  }
  const total = (await rows.evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-count'))))).reduce((a, b) => a + b, 0);
  expect(total).toBeGreaterThanOrEqual(30);
  const ids = new Set((await s1.items()).map((i) => i.request_id));
  const lines = (await waitLog(mark, 30)).filter((l) => l.uri === '/detect' && ids.has(l.requestId)); // only the calls of THIS test's items
  expect(lines).toHaveLength(30);
  const addrs = new Set(lines.map((l) => l.upstream).filter((a) => a && a !== '-'));
  expect(addrs.size, `nginx upstream addresses: ${[...addrs].join(',')}`).toBeGreaterThanOrEqual(2);
  const items = await s1.items();
  expect(items.every((i) => i.upstream && i.request_id)).toBe(true);
});

test('TC-NFR8-1 every request_id in results appears exactly once in nginx_access.log; ids unique, upstream matches; retries add one line each (NFR-08, FR-08)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  const mark = logMark(); // QA-29: baseline - assertions only look at lines produced by this test
  await s1.submit([...names(`${P5}_t`, 19), { name: 'p5_nh1_nm0_nv0_fail2.jpg' }]); // 19 single-call items + 1 item that needs 3 calls
  const { items } = await s1.waitFinal(20);
  await loginOk(page, 'staff1');
  await page.goto('/results');
  const rows = await waitRowsFinal(page, 20);
  const mine = (await waitLog(mark, 22)).filter((l) => l.uri === '/detect');
  const ids = mine.map((l) => l.requestId);
  // QA-10: non-empty and unique across rows
  expect(rows.every((r) => /^[0-9a-f]{32}$/.test(r.requestId))).toBe(true);
  expect(new Set(rows.map((r) => r.requestId)).size, 'request ids are unique across the 20 rows').toBe(20);
  for (const r of rows) expect(ids.filter((x) => x === r.requestId), `request_id ${r.requestId}`).toHaveLength(1);
  // every upstream call of this test is one nginx line: 19 x 1 + fail2 x 3 = 22 ; the 2 failed calls are in the log but not in the results (they were retried)
  const attempts = items.reduce((n, i) => n + Number(i.attempts), 0);
  expect(attempts).toBe(22);
  expect(mine, 'one nginx line per attempt').toHaveLength(attempts);
  expect(mine.filter((l) => l.status !== 200)).toHaveLength(2);
  // QA-09: the stored X-Upstream equals the upstream address nginx logged for that request id
  for (const i of items) expect(mine.find((l) => l.requestId === i.request_id)!.upstream, `upstream of ${i.item}`).toBe(i.upstream);
  expect(readNginxLog().slice(mark).every((l) => l.endsWith('|hw-40a-jfk4by')), 'every line carries the student tag').toBe(true);
});

// Phase "failover": run.sh stops mock-ai-1, waits 10 s, then runs only @failover tests.
test('TC-FO-2 @failover mock-ai-1 stopped: 20 items all finish non-ERROR, its upstream-row is down (V16)', async ({ page }) => {
  await loginOk(page, 'staff1');
  expect(await submitFor20(page)).toBe('ok');
  await page.goto('/results');
  const rows = await waitRowsFinal(page, 20, 120_000);
  expect(rows.every((r) => r.status !== 'ERROR')).toBe(true);
  expect(rows.every((r) => r.status === 'OK')).toBe(true);
  await page.context().clearCookies();
  await loginOk(page, 'admin1');
  await page.goto('/telemetry');
  await expect(page.locator('[data-testid=upstream-row][data-state=down]')).toHaveCount(1, { timeout: 20_000 });
  await expect(page.locator('[data-testid=upstream-row][data-state=up]')).toHaveCount(1);
  await caption(page, 'one upstream down, other up');
});
import { submitUi } from '../lib/sg';
const submitFor20 = (page: Page) => submitUi(page, names(`${P5}_fo`, 20));
