import { test, expect } from '../lib/fixtures';
import { Api, TEST_KEY, caption, evidence, loginOk, makeImage, names, setPaused } from '../lib/sg';
import type { Page } from '@playwright/test';
import fs from 'node:fs';

const OK = 'p5_nh0_nm0_nv0', WARN = 'p5_nh0_nm1_nv0', ALERT = 'p5_nh1_nm0_nv0', INVALID = 'p0_nh0_nm0_nv0', ERR = 'p5_nh0_nm0_nv0_poison';

/** send `n` items of the given mock rule through the API, split in batches of <=30 */
async function send(api: Api, rule: string, n: number, tag: string) {
  let left = n, i = 0;
  while (left > 0) {
    const k = Math.min(30, left);
    for (;;) {
      const r = await api.submit(names(`${rule}_${tag}${i}`, k));
      if (r.status === 201) break;
      if (r.status !== 429) throw new Error(`send failed ${r.status} ${JSON.stringify(r.json)}`);
      await new Promise((x) => setTimeout(x, 2000));
    }
    i += 1; left -= k;
  }
}
async function reportUi(page: Page, total: number) {
  await loginOk(page, 'reviewer1');
  const rev = await Api.as('reviewer1');
  await rev.waitFinal(total, 120_000);
  await page.goto('/report');
  await rev.dispose();
}
const rowOf = (page: Page, unit: string) => page.locator(`[data-testid=report-row][data-unit=${unit}]`);
async function expectRow(page: Page, unit: string, exp: Record<string, string>) {
  const row = rowOf(page, unit);
  for (const [k, v] of Object.entries(exp)) await expect(row, `${unit} ${k}`).toHaveAttribute(`data-${k}`, v, { timeout: 15_000 });
}

test('TC-G9-1 rate = OK/(OK+WARN+ALERT), INVALID/ERROR in total only: 7 OK 1 WARN 1 ALERT 1 INVALID 1 ERROR -> 77.8 (G9, FR-13)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  await send(s1, OK, 7, 'a'); await send(s1, WARN, 1, 'b'); await send(s1, ALERT, 1, 'c'); await send(s1, INVALID, 1, 'd'); await send(s1, ERR, 1, 'e');
  await reportUi(page, 11);
  await expectRow(page, 'U1', { total: '11', 'n-ok': '7', 'n-warn': '1', 'n-alert': '1', 'n-invalid': '1', 'n-error': '1', 'ok-rate': '77.8', alert: 'red' });
});

test('TC-G9-2 only INVALID and ERROR -> ok_rate NA, total 7, not red (G9, G11)', async ({ page }) => {
  const s2 = await Api.as('staff2');
  await send(s2, INVALID, 5, 'a'); await send(s2, ERR, 2, 'b');
  await reportUi(page, 7);
  await expectRow(page, 'U2', { total: '7', 'ok-rate': 'NA', alert: 'none', 'n-invalid': '5', 'n-error': '2' });
});

test('TC-G9-3 INVALID and ERROR are not counted: 8 OK 5 INVALID 2 ERROR -> 100.0 (G9)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  await send(s1, OK, 8, 'a'); await send(s1, INVALID, 5, 'b'); await send(s1, ERR, 2, 'c');
  await reportUi(page, 15);
  await expectRow(page, 'U1', { 'ok-rate': '100.0', alert: 'none', total: '15' });
});

test('TC-G9-4 report follows overrides: 5 OK 5 ALERT = 50.0 red -> override 4 ALERT to OK -> 90.0 (G9, V13)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  await send(s1, OK, 5, 'a'); await send(s1, ALERT, 5, 'b');
  await reportUi(page, 10);
  await expectRow(page, 'U1', { 'ok-rate': '50.0', alert: 'red' });
  const rev = await Api.as('reviewer1');
  const alerts = (await rev.items()).filter((i) => i.status === 'ALERT').slice(0, 4);
  for (const a of alerts) expect((await rev.post(`/api/items/${a.id}/override`, { status: 'OK', reason: 'reviewed on site, vest worn' })).status).toBe(200);
  await expectRow(page, 'U1', { 'ok-rate': '90.0', alert: 'none', 'n-ok': '9', 'n-alert': '1' });
});

test('TC-G9-5 day boundary in Asia/Bangkok: 23:59:59+07 and 00:00:00+07 fall on different days (G9)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  const a = await s1.submit([{ name: `${OK}_day1.jpg` }], false, { 'X-Test-Key': TEST_KEY, 'X-Test-Time': '2026-03-10T23:59:59+07:00' });
  const b = await s1.submit([{ name: `${OK}_day2.jpg` }], false, { 'X-Test-Key': TEST_KEY, 'X-Test-Time': '2026-03-11T00:00:00+07:00' });
  expect([a.status, b.status]).toEqual([201, 201]);
  await reportUi(page, 2);
  await page.getByTestId('report-date').fill('2026-03-10');
  await expectRow(page, 'U1', { total: '1', 'n-ok': '1' });
  await caption(page, 'date 2026-03-10: total 1');
  await page.getByTestId('report-date').fill('2026-03-11');
  await expectRow(page, 'U1', { total: '1', 'n-ok': '1' });
  await caption(page, 'date 2026-03-11: total 1');
  await page.getByTestId('report-date').fill('2026-03-12');
  await expectRow(page, 'U1', { total: '0', 'ok-rate': 'NA' });
  // QA-23: items finished (and are overridden) NOW, months after their submit date -> they must stay attributed to the SUBMISSION date
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
  await page.getByTestId('report-date').fill(today);
  await expectRow(page, 'U1', { total: '0', 'ok-rate': 'NA' });
  const rev = await Api.as('reviewer1');
  const day1 = (await rev.items()).find((i) => i.item.includes('_day1'))!;
  expect((await rev.post(`/api/items/${day1.id}/override`, { status: 'ALERT', reason: 'override done today, not on 10 March' })).status).toBe(200);
  await page.getByTestId('report-date').fill('2026-03-10');
  await expectRow(page, 'U1', { total: '1', 'n-ok': '0', 'n-alert': '1', 'ok-rate': '0.0', alert: 'red' });
  await page.getByTestId('report-date').fill(today);
  await expectRow(page, 'U1', { total: '0', 'ok-rate': 'NA' });
  await caption(page, 'completion + override today: still counted on the submission date');
});

test('TC-G9-6 rounding: 1 OK of 3 -> 33.3 (G9)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  await send(s1, OK, 1, 'a'); await send(s1, ALERT, 2, 'b');
  await reportUi(page, 3);
  await expectRow(page, 'U1', { 'ok-rate': '33.3', alert: 'red' });
});

test('TC-G9-7 half-up rounding: 1 OK of 16 = 6.25 -> 6.3 (G9)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  await send(s1, OK, 1, 'a'); await send(s1, ALERT, 15, 'b');
  await reportUi(page, 16);
  await expectRow(page, 'U1', { 'ok-rate': '6.3', alert: 'red' });
});

test('TC-G9-8 report-date defaults to today in Asia/Bangkok (FR-13)', async ({ page }) => {
  await loginOk(page, 'reviewer1');
  await page.goto('/report');
  // QA-23: the reference clock is captured before AND after the page load, so a Bangkok midnight in between cannot fail the TC
  const day = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
  const before = day();
  await page.goto('/report');
  const shown = await page.getByTestId('report-date').inputValue();
  const after = day();
  expect([before, after], `report-date ${shown}`).toContain(shown);
});

test('TC-G9-9 one report-row per unit (U1 and U2), each with its own counts (FR-13)', async ({ page }) => {
  const s1 = await Api.as('staff1'), s2 = await Api.as('staff2');
  await send(s1, OK, 3, 'a'); await send(s2, ALERT, 2, 'b');
  await reportUi(page, 5);
  await expect(page.getByTestId('report-row')).toHaveCount(2);
  await expectRow(page, 'U1', { total: '3', 'n-ok': '3', 'ok-rate': '100.0' });
  await expectRow(page, 'U2', { total: '2', 'n-alert': '2', 'ok-rate': '0.0', alert: 'red' });
});

test('TC-G10-1 rate 89.0 (89 OK + 11 ALERT) is red (G10)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  await send(s1, OK, 89, 'a'); await send(s1, ALERT, 11, 'b');
  await reportUi(page, 100);
  await expectRow(page, 'U1', { total: '100', 'ok-rate': '89.0', alert: 'red' });
});

test('TC-G10-2 rate exactly 90.0 (9 OK + 1 ALERT) is NOT red (G10, V13)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  await send(s1, OK, 9, 'a'); await send(s1, ALERT, 1, 'b');
  await reportUi(page, 10);
  await expectRow(page, 'U1', { 'ok-rate': '90.0', alert: 'none' });
});

test('TC-G10-3 rate above the line 90.9 (10 OK + 1 WARN) is not red (G10)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  await send(s1, OK, 10, 'a'); await send(s1, WARN, 1, 'b');
  await reportUi(page, 11);
  await expectRow(page, 'U1', { 'ok-rate': '90.9', alert: 'none' });
});

test('TC-G10-4 rate just below the line 88.9 (8 OK + 1 ALERT) is red (G10)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  await send(s1, OK, 8, 'a'); await send(s1, ALERT, 1, 'b');
  await reportUi(page, 9);
  await expectRow(page, 'U1', { 'ok-rate': '88.9', alert: 'red' });
});

async function downloadCsv(page: Page): Promise<string[]> {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('report-export-csv').click()]);
  const text = fs.readFileSync(await dl.path(), 'utf8');
  return text.replace(/\r/g, '').trim().split('\n');
}

test('TC-G11-1 CSV export has the exact header columns (G11, FR-14)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  await send(s1, OK, 2, 'a');
  await reportUi(page, 2);
  const lines = await downloadCsv(page);
  expect(lines[0]).toBe('date,unit,total,ok,warn,alert,invalid,error,ok_rate');
  expect(lines.length).toBeGreaterThanOrEqual(2);
});

test('TC-G11-2 CSV numbers equal the report-row numbers, NA when no denominator (G11, V13)', async ({ page }) => {
  const s1 = await Api.as('staff1'), s2 = await Api.as('staff2');
  await send(s1, OK, 6, 'a'); await send(s1, WARN, 2, 'b'); await send(s1, ALERT, 1, 'c'); await send(s1, INVALID, 1, 'd');
  await send(s2, INVALID, 3, 'e'); await send(s2, ERR, 1, 'f');
  await reportUi(page, 14);
  await expectRow(page, 'U1', { total: '10' });
  await expectRow(page, 'U2', { total: '4', 'ok-rate': 'NA' });
  const lines = await downloadCsv(page);
  // QA-24: expected values calculated by hand, independent of the app: U1 = 6 OK 2 WARN 1 ALERT 1 INVALID -> 6/9 = 66.7 ; U2 = 3 INVALID 1 ERROR -> NA
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
  expect(lines.filter((l) => l.split(',')[1] === 'U1')).toEqual([`${today},U1,10,6,2,1,1,0,66.7`]);
  expect(lines.filter((l) => l.split(',')[1] === 'U2')).toEqual([`${today},U2,4,0,0,0,3,1,NA`]);
  for (const unit of ['U1', 'U2']) {
    const row = rowOf(page, unit);
    const g = async (k: string) => (await row.getAttribute(`data-${k}`)) as string;
    const csv = lines.find((l) => l.split(',')[1] === unit)!.split(',');
    expect(csv, `${unit} csv row`).toBeTruthy();
    expect(csv.slice(2)).toEqual([await g('total'), await g('n-ok'), await g('n-warn'), await g('n-alert'), await g('n-invalid'), await g('n-error'), await g('ok-rate')]);
  }
  expect(lines.find((l) => l.split(',')[1] === 'U2')!.split(',')[8]).toBe('NA');
});

test('TC-G11-3 CSV endpoint is reviewer-only (G11, G12)', async ({ page }) => {
  const s1 = await Api.as('staff1'), adm = await Api.as('admin1'), rev = await Api.as('reviewer1');
  const x = (await s1.get('/api/report/csv')).status, y = (await adm.get('/api/report/csv')).status;
  const ok = await rev.get('/api/report/csv');
  await evidence(page, 'TC-G11-3 GET /api/report/csv', [`staff1 -> ${x}`, `admin1 -> ${y}`, `reviewer1 -> ${ok.status} ${ok.res.headers()['content-type']}`]);
  expect(x).toBe(403);
  expect(y).toBe(403);
  expect(ok.status).toBe(200);
  expect(ok.res.headers()['content-type']).toContain('text/csv');
});

// QA-14 / QA-15: the 89.9 / 90.1 boundaries need only 99 / 101 items (89/99 = 89.899 -> 89.9 ; 91/101 = 90.099 -> 90.1), not 1,000.
test('TC-G10-5 rate 89.9 (89 OK + 10 WARN) is red (G10 line - 0.1)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  await send(s1, OK, 89, 'a'); await send(s1, WARN, 10, 'b');
  await reportUi(page, 99);
  await expectRow(page, 'U1', { total: '99', 'ok-rate': '89.9', alert: 'red' });
});

test('TC-G10-6 rate 90.1 (91 OK + 10 WARN) is not red (G10 line + 0.1)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  await send(s1, OK, 91, 'a'); await send(s1, WARN, 10, 'b');
  await reportUi(page, 101);
  await expectRow(page, 'U1', { total: '101', 'ok-rate': '90.1', alert: 'none' });
});

test('TC-G10-7 the rounded rate is compared, not the raw one: 188 OK of 209 valid = 89.952 -> 90.0 -> not red (G9, G10, US-16; DESIGN 11)', async ({ page }) => {
  test.setTimeout(240_000);
  const s1 = await Api.as('staff1');
  // send() waits and retries when the 200-item queue ceiling answers 429, so the queue drains while we seed
  await send(s1, OK, 188, 'a'); await send(s1, WARN, 21, 'b');
  await reportUi(page, 209);
  await expectRow(page, 'U1', { total: '209', 'n-ok': '188', 'n-warn': '21', 'ok-rate': '90.0', alert: 'none' });
});

test('TC-G11-4 CSV for a selected date: only that date, per unit, exact values (G11, FR-14)', async ({ page }) => {
  const s1 = await Api.as('staff1'), s2 = await Api.as('staff2');
  const at = (t: string) => ({ 'X-Test-Key': TEST_KEY, 'X-Test-Time': t });
  const sub = async (a: Api, rule: string, n: number, tag: string, t: string) => expect((await a.submit(names(`${rule}_${tag}`, n), false, at(t))).status).toBe(201);
  await sub(s1, OK, 2, 'a', '2026-03-10T09:00:00+07:00'); await sub(s1, ALERT, 1, 'b', '2026-03-10T09:05:00+07:00');
  await sub(s2, INVALID, 3, 'c', '2026-03-10T10:00:00+07:00');
  await sub(s1, WARN, 1, 'd', '2026-03-11T09:00:00+07:00');
  await reportUi(page, 7);
  await page.getByTestId('report-date').fill('2026-03-10');
  await expectRow(page, 'U1', { total: '3', 'ok-rate': '66.7' });
  const lines = await downloadCsv(page);
  expect(lines, 'selected date 2026-03-10: header + U1 + U2, nothing from 03-11').toEqual([
    'date,unit,total,ok,warn,alert,invalid,error,ok_rate',
    '2026-03-10,U1,3,2,0,1,0,0,66.7',
    '2026-03-10,U2,3,0,0,0,3,0,NA',
  ]);
});
