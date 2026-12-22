import { test, expect } from '../lib/fixtures';
import { Api, caption, loginOk, rowsUi, waitRowsFinal } from '../lib/sg';
import type { Page } from '@playwright/test';

const ALERT_FILE = 'p5_nh1_nm0_nv0_ov.jpg';

async function setup(page: Page) {
  const s1 = await Api.as('staff1');
  await s1.submit([{ name: ALERT_FILE }]);
  await s1.waitFinal(1);
  await loginOk(page, 'reviewer1');
  await page.goto('/results');
  await waitRowsFinal(page, 1);
  return s1;
}
/** open dialog on the single row, choose status, type reason, press save; returns 'ok' (dialog closed) or 'error' */
async function override(page: Page, status: string, reason: string): Promise<'ok' | 'error'> {
  await page.getByTestId('override-open').first().click();
  await page.getByTestId('override-status').selectOption(status);
  await page.getByTestId('override-reason').fill(reason);
  await page.getByTestId('override-submit').click();
  const err = page.getByTestId('override-error');
  const closed = page.getByRole('dialog');
  await expect.poll(async () => (await err.isVisible()) || !(await closed.isVisible()), { timeout: 15_000 }).toBe(true);
  return (await err.isVisible()) ? 'error' : 'ok';
}
const state = async (page: Page) => (await rowsUi(page))[0];

test('TC-G8-1 reason of 9 characters is rejected, status unchanged (G8, FR-12, V12)', async ({ page }) => {
  await setup(page);
  expect(await override(page, 'OK', '123456789')).toBe('error');
  await page.getByRole('button', { name: 'ยกเลิก' }).click();
  const r = await state(page);
  expect([r.status, r.original]).toEqual(['ALERT', 'ALERT']);
});

test('TC-G8-2 reason of exactly 10 characters is accepted; original status kept (G8, FR-12)', async ({ page }) => {
  await setup(page);
  expect(await override(page, 'OK', '1234567890')).toBe('ok');
  await expect(page.getByTestId('result-row').first()).toHaveAttribute('data-status', 'OK');
  const r = await state(page);
  expect([r.status, r.original]).toEqual(['OK', 'ALERT']);
});

test('TC-G8-3 reason of 11 characters is accepted (G8)', async ({ page }) => {
  await setup(page);
  expect(await override(page, 'WARN', '12345678901')).toBe('ok');
  await expect(page.getByTestId('result-row').first()).toHaveAttribute('data-status', 'WARN');
});

test('TC-G8-4 Thai reason of 9 code points is rejected (G8 Unicode count)', async ({ page }) => {
  await setup(page);
  expect(await override(page, 'OK', 'ประชดค่ะ!')).toBe('error'); // ป ร ะ ช ด ค ่ ะ ! = 9 code points
  await page.getByRole('button', { name: 'ยกเลิก' }).click();
  expect((await state(page)).status).toBe('ALERT');
});

test('TC-G8-5 Thai reason of 10 code points is accepted (G8 Unicode count)', async ({ page }) => {
  await setup(page);
  expect(await override(page, 'OK', 'ประชดค่ะ!!')).toBe('ok');
  await expect(page.getByTestId('result-row').first()).toHaveAttribute('data-status', 'OK');
});

test('TC-G8-6 8 characters padded with spaces is rejected: trim before counting (G8)', async ({ page }) => {
  await setup(page);
  expect(await override(page, 'OK', '   12345678   ')).toBe('error');
  await page.getByRole('button', { name: 'ยกเลิก' }).click();
  expect((await state(page)).status).toBe('ALERT');
});

test('TC-G8-7 two overrides: original_status is still the first model result (G8, FR-12)', async ({ page }) => {
  await setup(page);
  expect(await override(page, 'OK', '1234567890')).toBe('ok');
  await expect(page.getByTestId('result-row').first()).toHaveAttribute('data-status', 'OK');
  expect(await override(page, 'WARN', 'second edit ok!')).toBe('ok');
  await expect(page.getByTestId('result-row').first()).toHaveAttribute('data-status', 'WARN');
  const r = await state(page);
  expect([r.status, r.original]).toEqual(['WARN', 'ALERT']);
  // QA-04: still the same after a reload (persisted, not a client-side state)
  await page.reload();
  await waitRowsFinal(page, 1);
  const r2 = await state(page);
  expect([r2.status, r2.original]).toEqual(['WARN', 'ALERT']);
});

test('TC-G8-8 only reviewer may override: staff1, admin1, anonymous get 403/401 and nothing changes (G8, G12, V12)', async ({ page }) => {
  const s1 = await setup(page);
  const id = (await s1.items())[0].id;
  const body = { status: 'OK', reason: 'long enough reason' };
  expect((await s1.post(`/api/items/${id}/override`, body)).status).toBe(403);
  const adm = await Api.as('admin1');
  expect((await adm.post(`/api/items/${id}/override`, body)).status).toBe(403);
  const s2 = await Api.as('staff2');
  expect((await s2.post(`/api/items/${id}/override`, body)).status).toBe(403);
  expect([401, 403]).toContain((await (await Api.anon()).post(`/api/items/${id}/override`, body)).status);
  await page.reload();
  await waitRowsFinal(page, 1);
  expect((await state(page)).status).toBe('ALERT');
  await caption(page, 'API overrides by staff/admin/anon refused');
});

test('TC-G8-9 override-open is shown on finished items to reviewer, never to staff (G8, G12)', async ({ page }) => {
  const s1 = await setup(page);
  await expect(page.getByTestId('override-open')).toHaveCount(1);
  await page.context().clearCookies();
  await loginOk(page, 'staff1');
  await page.goto('/results');
  await waitRowsFinal(page, 1);
  await expect(page.getByTestId('override-open')).toHaveCount(0);
  await s1.dispose();
});

// QA-16: the reason is counted in Unicode code points, not UTF-16 units. '😀' is 1 code point but 2 UTF-16 units, so a naive .length counts 10 here.
test('TC-G8-10 reason "12345678😀" is 9 code points (10 UTF-16 units) and is rejected (G8 code-point count)', async ({ page }) => {
  await setup(page);
  expect(await override(page, 'OK', '12345678\u{1F600}')).toBe('error');
  await page.getByRole('button', { name: 'ยกเลิก' }).click();
  expect((await state(page)).status).toBe('ALERT');
});

test('TC-G8-11 reason "123456789😀" is 10 code points and is accepted (G8 code-point count)', async ({ page }) => {
  await setup(page);
  expect(await override(page, 'OK', '123456789\u{1F600}')).toBe('ok');
  await expect(page.getByTestId('result-row').first()).toHaveAttribute('data-status', 'OK');
});
