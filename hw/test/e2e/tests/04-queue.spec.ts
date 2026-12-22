import { test, expect } from '../lib/fixtures';
import { Api, caption, evidence, logMark, loginOk, names, one, reset, rowsUi, setPaused, submitUi, waitLog, waitRowsFinal } from '../lib/sg';

const P5 = 'p5_nh0_nm0_nv0';
const bySeq = (rows: any[]) => [...rows].sort((a, b) => Number(a.seq) - Number(b.seq));
const pattern = (rows: any[]) => bySeq(rows).map((r) => (r.urgent === 'true' ? 'U' : 'N')).join('');

async function viewAsReviewer(page: any, n: number) {
  await loginOk(page, 'reviewer1');
  await page.goto('/results');
  return waitRowsFinal(page, n);
}

test('TC-G4-1 paused: 10 normal + 5 + 5 urgent, then resume: <=4 urgent in a row, all urgent before 3rd normal (G4, V9)', async ({ page }) => {
  const s1 = await Api.as('staff1'), s2 = await Api.as('staff2');
  await setPaused(true);
  expect((await s1.submit(names(`${P5}_n`, 10))).status).toBe(201);
  expect((await s1.submit(names(`${P5}_ua`, 5), true)).status).toBe(201);
  expect((await s2.submit(names(`${P5}_ub`, 5), true)).status).toBe(201);
  await setPaused(false);
  const rows = await viewAsReviewer(page, 20);
  const order = bySeq(rows);
  expect(order.map((r) => Number(r.seq))).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  let run = 0;
  order.forEach((r, i) => {
    run = r.urgent === 'true' ? run + 1 : 0;
    const normalLater = order.slice(i + 1).some((x) => x.urgent !== 'true');
    if (r.urgent === 'true' && normalLater) expect(run, `urgent run at seq ${r.seq}`).toBeLessThanOrEqual(4);
  });
  const normals = order.filter((r) => r.urgent !== 'true');
  const lastUrgent = Math.max(...order.filter((r) => r.urgent === 'true').map((r) => Number(r.seq)));
  expect(lastUrgent).toBeLessThan(Number(normals[2].seq));
  // QA-18: both groups wait the whole time -> the schedule is fully determined: 4 U, 1 N, 4 U, 1 N, the last 2 U, then the remaining 8 N
  expect(pattern(rows), 'exact 4:1 schedule').toBe('UUUUNUUUUNUUNNNNNNNN');
  await caption(page, `pick order: ${pattern(rows)}`);
});

test('TC-G4-2 4 urgent in a row while normal waits -> next must be normal (G4)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  await setPaused(true);
  await s1.submit(names(`${P5}_n`, 8));
  await s1.submit(names(`${P5}_ua`, 5), true);
  await s1.submit(names(`${P5}_ub`, 3), true);
  await setPaused(false);
  const rows = await viewAsReviewer(page, 16);
  const p = pattern(rows);
  await caption(page, `pick order: ${p}`);
  expect(p).toBe('UUUUNUUUUNNNNNNN');
});

test('TC-G4-3 3 urgent in a row with normal waiting -> next may be urgent (G4)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  await setPaused(true);
  await s1.submit(names(`${P5}_n`, 5));
  await s1.submit(names(`${P5}_u`, 3), true);
  await setPaused(false);
  const rows = await viewAsReviewer(page, 8);
  const p = pattern(rows);
  await caption(page, `pick order: ${p}`);
  expect(p).toBe('UUUNNNNN');
});

test('TC-G4-4 no normal waiting: urgent items may follow each other without limit (G4)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  await setPaused(true);
  await s1.submit(names(`${P5}_ua`, 5), true);
  await s1.submit(names(`${P5}_ub`, 5), true);
  await setPaused(false);
  const rows = await viewAsReviewer(page, 10);
  expect(pattern(rows)).toBe('UUUUUUUUUU');
  expect(bySeq(rows).map((r) => Number(r.seq))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

test('TC-G4-5 same group is picked in received order (G4)', async ({ page }) => {
  const s1 = await Api.as('staff1'), s2 = await Api.as('staff2');
  await setPaused(true);
  await s1.submit(names(`${P5}_na`, 4));
  await s2.submit(names(`${P5}_nb`, 4));
  await s1.submit(names(`${P5}_ua`, 2), true);
  await s2.submit(names(`${P5}_ub`, 2), true);
  await setPaused(false);
  const rows = await viewAsReviewer(page, 12);
  const o = bySeq(rows).map((r) => r.item.replace(/\.jpg$/, '').replace(`${P5}_`, ''));
  expect(o.filter((x) => x.startsWith('u'))).toEqual(['ua_001', 'ua_002', 'ub_001', 'ub_002']);
  expect(o.filter((x) => x.startsWith('n'))).toEqual(['na_001', 'na_002', 'na_003', 'na_004', 'nb_001', 'nb_002', 'nb_003', 'nb_004']);
});

test('TC-G4-6 seq starts at 1, +1 each, no gaps or duplicates; reset restarts at 1 (FR-07, FR-17)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  await s1.submit(names(`${P5}_a`, 7));
  let rows = await viewAsReviewer(page, 7);
  expect(bySeq(rows).map((r) => Number(r.seq))).toEqual([1, 2, 3, 4, 5, 6, 7]);
  await reset();
  await s1.submit(names(`${P5}_b`, 2));
  await page.goto('/results');
  rows = await waitRowsFinal(page, 2);
  expect(bySeq(rows).map((r) => Number(r.seq))).toEqual([1, 2]);
});

test('TC-G5-1 fail2: two failures then success -> ALERT (the fail2 file is p5_nh1), attempts=3, exactly 3 upstream calls (G5, V10)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  const mark = logMark();
  await s1.submit(one('p5_nh1_nm0_nv0_fail2.jpg'));
  const rows = await viewAsReviewer(page, 1);
  expect(rows[0].status).toBe('ALERT');
  expect(rows[0].attempts).toBe('3');
  await page.waitForTimeout(1500);
  const calls = (await waitLog(mark, 3)).filter((l) => l.uri === '/detect');
  expect(calls.map((c) => c.status), 'nginx saw 500, 500, 200 and nothing more').toEqual([500, 500, 200]);
  expect(rows[0].requestId, 'stored request id is the one of the successful call').toBe(calls[2].requestId);
});

test('TC-G5-2 poison: 3 failures -> ERROR, attempts stays 3, no 4th try (G5, V10)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  const mark = logMark();
  await s1.submit(one('p5_nh1_nm0_nv0_poison.jpg'));
  const rows = await viewAsReviewer(page, 1);
  expect(rows[0].status).toBe('ERROR');
  expect(rows[0].attempts).toBe('3');
  await page.waitForTimeout(4000);
  const again = await rowsUi(page);
  expect(again[0].status).toBe('ERROR');
  expect(again[0].attempts, 'no 4th attempt').toBe('3');
  // QA-19: attempts=3 alone cannot prove there was no 4th HTTP call -> count the calls nginx really received
  const calls = (await waitLog(mark, 3)).filter((l) => l.uri === '/detect');
  expect(calls.map((c) => c.status), 'exactly 3 upstream calls, all 500').toEqual([500, 500, 500]);
});

test('TC-G5-3 a poison item does not drag the rest of its batch down (G5, V10)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  await s1.submit([{ name: 'p5_nh1_nm0_nv0_poison.jpg' }, ...names(`${P5}_z`, 5)]);
  const rows = await viewAsReviewer(page, 6);
  expect(rows.filter((r) => r.status === 'ERROR')).toHaveLength(1);
  const rest = rows.filter((r) => r.item.includes('_z_'));
  expect(rest).toHaveLength(5);
  expect(rest.every((r) => r.status === 'OK' && r.attempts === '1')).toBe(true);
});

test('TC-G5-4 an ERROR item can be submitted again as a new item (FR-20)', async ({ page }) => {
  await loginOk(page, 'staff1');
  expect(await submitUi(page, one('p5_nh1_nm0_nv0_poison.jpg'))).toBe('ok');
  await page.goto('/results');
  await waitRowsFinal(page, 1);
  await page.goto('/submit');
  expect(await submitUi(page, one('p5_nh1_nm0_nv0_poison.jpg'))).toBe('ok');
  await page.goto('/results');
  const rows = await waitRowsFinal(page, 2);
  expect(rows).toHaveLength(2);
  expect(rows.every((r) => r.status === 'ERROR' && r.attempts === '3')).toBe(true);
  // QA-19: the resubmission is a NEW item in a NEW batch with fresh attempts; the first ERROR row is untouched
  const items = await (await Api.as('reviewer1')).items();
  expect(new Set(items.map((i) => i.id)).size, 'distinct item ids').toBe(2);
  expect(new Set(items.map((i) => i.batch_id)).size, 'distinct batch ids').toBe(2);
  expect(new Set(items.map((i) => i.request_id)).size, 'the 2nd item made its own fresh calls').toBe(2);
});

// ---- G6 (dispatcher paused so items stay QUEUED)
async function g6(prefill: number, urgentPrefill = 0) {
  const s1 = await Api.as('staff1'), s2 = await Api.as('staff2');
  await setPaused(true);
  let left = prefill, i = 0;
  while (left > 0) {
    const n = Math.min(30, left);
    const who = i++ % 2 ? s2 : s1;
    expect((await who.submit(names(`${P5}_f${i}`, n))).status).toBe(201);
    left -= n;
  }
  if (urgentPrefill) expect((await s1.submit(names(`${P5}_fu`, urgentPrefill), true)).status).toBe(201);
  return { s1, s2 };
}

test('TC-G6-1 P+n = 199 is accepted (G6, FR-05)', async ({ page }) => {
  await g6(169);
  await loginOk(page, 'staff1');
  expect(await submitUi(page, names(`${P5}_x`, 30))).toBe('ok');
  const adm = await Api.as('admin1');
  expect((await adm.get('/api/telemetry')).json.pending).toBe(199);
});

test('TC-G6-2 P+n = 200 is accepted (G6)', async ({ page }) => {
  await g6(170);
  await loginOk(page, 'staff1');
  expect(await submitUi(page, names(`${P5}_x`, 30))).toBe('ok');
  const adm = await Api.as('admin1');
  expect((await adm.get('/api/telemetry')).json.pending).toBe(200);
});

test('TC-G6-3 P+n = 201 -> 429 with Retry-After: 60, nothing stored (G6)', async ({ page }) => {
  const { s1 } = await g6(200);
  const r = await s1.submit(one(`${P5}_x.jpg`));
  expect(r.status).toBe(429);
  expect(r.retryAfter).toBe('60');
  await loginOk(page, 'staff1');
  expect(await submitUi(page, one(`${P5}_y.jpg`))).toBe('error');
  await expect(page.getByTestId('submit-error')).toContainText('60');
  const adm = await Api.as('admin1');
  expect((await adm.get('/api/telemetry')).json.pending).toBe(200);
  expect(await (await Api.as('reviewer1')).count()).toBe(200);
});

test('TC-G6-4 P=180, n=30 (210) -> 429 Retry-After: 120 (G6)', async ({ page }) => {
  const { s1 } = await g6(180);
  const r = await s1.submit(names(`${P5}_x`, 30));
  expect(r.status).toBe(429);
  expect(r.retryAfter).toBe('120');
  await loginOk(page, 'staff1');
  expect(await submitUi(page, names(`${P5}_y`, 30))).toBe('error');
  await expect(page.getByTestId('submit-error')).toContainText('120');
});

test('TC-G6-5 urgent batch is accepted even at P=200 (G6, G3)', async ({ page }) => {
  await g6(200);
  await loginOk(page, 'staff1');
  expect(await submitUi(page, names(`${P5}_u`, 5), true)).toBe('ok');
});

test('TC-G6-6 pending urgent items are not counted in P: 199 normal + 5 urgent -> 1 normal is accepted (200), the next is 429 (G6)', async ({ page }) => {
  // QA-01: the old design (P=200 + 5 urgent, then 1 normal) gives 429 whether or not urgent items are counted. With 199 normal + 5 urgent:
  //   urgent NOT counted -> 199+1 = 200 -> accepted ; urgent counted -> 204+1 -> 429
  const { s1 } = await g6(199, 5);
  const r = await s1.submit(one(`${P5}_x.jpg`));
  expect(r.status, 'urgent items must not count toward P').toBe(201);
  const adm = await Api.as('admin1');
  expect((await adm.get('/api/telemetry')).json.pending, 'telemetry-pending counts normal only').toBe(200);
  const r2 = await s1.submit(one(`${P5}_y.jpg`));
  expect(r2.status).toBe(429);
  expect(r2.retryAfter).toBe('60');
  await loginOk(page, 'reviewer1'); // reviewer sees both units (staff1 would only see its own U1 share)
  await page.goto('/results');
  await expect(page.getByTestId('result-row')).toHaveCount(205); // 199 + 5 urgent + 1 accepted
});

// QA-03: two requests must not both pass the capacity check (DESIGN 6.2: advisory lock)
test('TC-G6-9 concurrent submissions at P=199: exactly one 1-item batch is accepted, the others get 429 (G6, FR-05)', async ({ page }) => {
  const { s1, s2 } = await g6(199);
  const out = await Promise.all([s1, s2, s1, s2, s1, s2].map((who, i) => who.submit(one(`${P5}_c${i}.jpg`))));
  const codes = out.map((r) => r.status).sort();
  await evidence(page, 'TC-G6-9 6 simultaneous 1-item batches at P=199', [`status codes: ${codes.join(' ')}`]);
  expect(codes.filter((c) => c === 201), 'exactly one accepted').toHaveLength(1);
  expect(codes.filter((c) => c === 429), 'the rest refused').toHaveLength(5);
  const adm = await Api.as('admin1');
  expect((await adm.get('/api/telemetry')).json.pending, 'never above 200').toBe(200);
});

test('TC-G6-7 Retry-After formula: P+n=208 -> 60, 209 -> 120 (G6)', async ({ page }) => {
  const { s1 } = await g6(200);
  const a = await s1.submit(names(`${P5}_x`, 8));
  const b = await s1.submit(names(`${P5}_y`, 9));
  const c = await s1.submit(names(`${P5}_z`, 17));
  const d16 = await s1.submit(names(`${P5}_w`, 16)); // 216 -> ceil(16/8)=2 -> 120
  const d30 = await s1.submit(names(`${P5}_v`, 30)); // 230 -> ceil(30/8)=4 -> 240
  await evidence(page, 'TC-G6-7 Retry-After = max(60, ceil((P+n-200)/8)*60), P=200', [`n=8  (208) -> ${a.status} Retry-After ${a.retryAfter}`, `n=9  (209) -> ${b.status} Retry-After ${b.retryAfter}`, `n=17 (217) -> ${c.status} Retry-After ${c.retryAfter}`]);
  expect([a.status, a.retryAfter]).toEqual([429, '60']);
  expect([b.status, b.retryAfter]).toEqual([429, '120']);
  expect([c.status, c.retryAfter], '217 -> ceil(17/8)=3 -> 180').toEqual([429, '180']);
  expect([d16.status, d16.retryAfter], '216 -> 120').toEqual([429, '120']);
  expect([d30.status, d30.retryAfter], '230 -> ceil(30/8)=4 -> 240 (no cap at 120/180)').toEqual([429, '240']);
});

test('TC-G6-8 after the queue drains, normal batches are accepted again (G6, FR-05)', async ({ page }) => {
  const { s1 } = await g6(200);
  expect((await s1.submit(one(`${P5}_x.jpg`))).status).toBe(429);
  await setPaused(false);
  await loginOk(page, 'reviewer1');
  await page.goto('/results');
  await waitRowsFinal(page, 200, 120_000);
  expect((await s1.submit(one(`${P5}_after.jpg`))).status).toBe(201);
  await caption(page, 'after drain a new normal batch -> 201');
});

test('TC-TEL-1 telemetry-pending counts only normal QUEUED+PROCESSING items; admin only (FR-15)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  await setPaused(true);
  await s1.submit(names(`${P5}_n`, 5));
  await s1.submit(names(`${P5}_u`, 3), true);
  await loginOk(page, 'admin1');
  await page.goto('/telemetry');
  await expect(page.getByTestId('telemetry-pending')).toHaveText('5');
  await setPaused(false);
  await expect(page.getByTestId('telemetry-pending')).toHaveText('0');
});

test('TC-RES-1 /results lists >= 300 rows on one page, newest on top (FR-11)', async ({ page }) => {
  const s1 = await Api.as('staff1'), s2 = await Api.as('staff2');
  for (let i = 0; i < 10; i += 1) {
    const r = await (i % 2 ? s2 : s1).submit(names(`${P5}_b${String(i).padStart(2, '0')}`, 30));
    if (r.status === 429) { await new Promise((x) => setTimeout(x, 3000)); i -= 1; }
  }
  await loginOk(page, 'reviewer1');
  await page.goto('/results');
  await expect.poll(async () => (await rowsUi(page)).length, { timeout: 90_000 }).toBeGreaterThanOrEqual(300);
  const rows = await waitRowsFinal(page, 300, 90_000);
  expect(rows.length).toBeGreaterThanOrEqual(300);
  // QA-27: the complete expected set, each item exactly once, batches newest first
  expect(rows).toHaveLength(300);
  const expected = new Set(Array.from({ length: 10 }, (_, b) => Array.from({ length: 30 }, (_, k) => `${P5}_b${String(b).padStart(2, '0')}_${String(k + 1).padStart(3, '0')}.jpg`)).flat());
  expect(new Set(rows.map((r) => r.item))).toEqual(expected);
  const batchNo = rows.map((r) => Number(/_b(\d\d)_/.exec(r.item)![1]));
  expect(batchNo.every((n, i) => i === 0 || n <= batchNo[i - 1]), 'batches newest first').toBe(true);
  expect(rows[0].item, 'newest batch first').toContain('_b09_');
  expect(rows[rows.length - 1].item, 'oldest batch last').toContain('_b00_');
  await expect(page.locator('[data-testid=result-row]').first()).toBeVisible();
});

test('TC-RES-2 a later batch appears above an earlier one (FR-11)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  await s1.submit(names(`${P5}_first`, 2));
  await s1.waitFinal(2);
  await s1.submit(names(`${P5}_second`, 2));
  await s1.waitFinal(4);
  await loginOk(page, 'staff1');
  await page.goto('/results');
  const rows = await waitRowsFinal(page, 4);
  expect(rows[0].item).toContain('_second_');
  expect(rows[1].item).toContain('_second_');
  expect(rows[3].item).toContain('_first_');
});
