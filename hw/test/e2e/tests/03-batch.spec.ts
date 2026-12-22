import { test, expect } from '../lib/fixtures';
import { Api, MB5, caption, evidence, loginOk, makeImage, names, one, rowsUi, setPaused, submitUi, waitRowsFinal } from '../lib/sg';

const P5 = 'p5_nh0_nm0_nv0';

async function rejectedWithNothingStored(page: any, files: any[], urgent = false) {
  await loginOk(page, 'staff1');
  const res = await submitUi(page, files, urgent);
  expect(res).toBe('error');
  await expect(page.getByTestId('submit-error')).not.toBeEmpty();
  const rev = await Api.as('reviewer1');
  expect(await rev.count(), 'rejected batch stores nothing').toBe(0);
  await page.goto('/results');
  await expect(page.getByTestId('result-row')).toHaveCount(0);
  await rev.dispose();
}
async function acceptedAndFinal(page: any, files: any[], urgent = false, final = true) {
  await loginOk(page, 'staff1');
  expect(await submitUi(page, files, urgent)).toBe('ok');
  await page.goto('/results');
  return final ? waitRowsFinal(page, files.length) : rowsUi(page);
}

test('TC-G1-1 empty batch (0 files) is rejected (G1, FR-04)', async ({ page }) => {
  await rejectedWithNothingStored(page, []);
  const api = await Api.as('staff1');
  expect((await api.submit([])).status, 'API also rejects 0 files').toBe(400);
});

test('TC-G1-2 batch of 1 is accepted (G1, FR-03)', async ({ page }) => {
  const rows = await acceptedAndFinal(page, one(`${P5}_one.jpg`));
  expect(rows).toHaveLength(1);
});

test('TC-G1-3 batch of 30 is accepted and all 30 reach a final state within 60 s (<= 60 s, timer starts at submit) (G1, NFR-05, V1)', async ({ page }) => {
  await loginOk(page, 'staff1');
  const t0 = Date.now(); // QA-25: monotonic-enough wall clock started right before the send click, stopped when all 30 distinct items are final
  expect(await submitUi(page, names(`${P5}_t`, 30))).toBe('ok');
  await page.goto('/results');
  const rows = await waitRowsFinal(page, 30, 60_000);
  const secs = (Date.now() - t0) / 1000;
  await caption(page, `30 items final in ${secs.toFixed(1)} s`);
  expect(rows).toHaveLength(30);
  expect(new Set(rows.map((r) => r.item)).size, '30 distinct items').toBe(30);
  expect(rows.every((r) => r.status === 'OK')).toBe(true);
  expect(secs, 'NFR-05: within 60 s (inclusive)').toBeLessThanOrEqual(60);
  console.log(`TC-G1-3 wall time ${secs.toFixed(1)} s`);
});

test('TC-G1-4 batch of 31 is rejected as a whole (G1, FR-04)', async ({ page }) => {
  await rejectedWithNothingStored(page, names(`${P5}_o`, 31));
});

test('TC-G2-1 image of exactly 5 MiB is accepted (G2)', async ({ page }) => {
  const rows = await acceptedAndFinal(page, [{ name: `${P5}_exact.jpg`, buffer: makeImage('jpg', MB5) }]);
  expect(rows).toHaveLength(1);
});

test('TC-G2-2 image of 5 MiB - 1 byte is accepted (G2)', async ({ page }) => {
  const rows = await acceptedAndFinal(page, [{ name: `${P5}_below.jpg`, buffer: makeImage('jpg', MB5 - 1) }]);
  expect(rows).toHaveLength(1);
});

test('TC-G2-3 image of 5 MiB + 1 byte is rejected (G2)', async ({ page }) => {
  await rejectedWithNothingStored(page, [{ name: `${P5}_over.jpg`, buffer: makeImage('jpg', MB5 + 1) }]);
});

test('TC-G2-4 one .gif among 5 good files rejects the whole batch (G2, FR-04)', async ({ page }) => {
  await rejectedWithNothingStored(page, [...names(`${P5}_g`, 5), { name: 'bad.gif', buffer: makeImage('gif') }]);
});

test('TC-G2-5 a .png image is accepted (G2)', async ({ page }) => {
  const rows = await acceptedAndFinal(page, [{ name: `${P5}_p.png`, buffer: makeImage('png') }]);
  expect(rows[0].status).toBe('OK');
});

test('TC-G2-6 a .jpg name with GIF bytes is rejected (G2 magic bytes)', async ({ page }) => {
  await rejectedWithNothingStored(page, [{ name: 'fake.jpg', buffer: makeImage('gif') }]);
});

test('TC-G2-7 one oversized file among good ones rejects the whole batch (G2)', async ({ page }) => {
  await rejectedWithNothingStored(page, [...names(`${P5}_h`, 3), { name: `${P5}_big.jpg`, buffer: makeImage('jpg', MB5 + 1) }]);
});

test('TC-G3-1 urgent batch of 4 is accepted, data-urgent=true (G3)', async ({ page }) => {
  const rows = await acceptedAndFinal(page, names(`${P5}_u`, 4), true);
  expect(rows).toHaveLength(4);
  expect(rows.every((r) => r.urgent === 'true')).toBe(true);
});

test('TC-G3-2 urgent batch of 5 is accepted (G3)', async ({ page }) => {
  const rows = await acceptedAndFinal(page, names(`${P5}_u`, 5), true);
  expect(rows).toHaveLength(5);
  expect(rows.every((r) => r.urgent === 'true')).toBe(true);
});

test('TC-G3-3 urgent batch of 6 is rejected as a whole (G3)', async ({ page }) => {
  await rejectedWithNothingStored(page, names(`${P5}_u`, 6), true);
});

test('TC-G3-4 normal batch of 6 is accepted, data-urgent=false (G3)', async ({ page }) => {
  const rows = await acceptedAndFinal(page, names(`${P5}_n`, 6), false);
  expect(rows).toHaveLength(6);
  expect(rows.every((r) => r.urgent === 'false')).toBe(true);
});

test('TC-STORE-1 accepted items are stored QUEUED with unit/urgent, no seq until picked (FR-06, FR-07)', async ({ page }) => {
  await setPaused(true);
  await loginOk(page, 'staff2');
  expect(await submitUi(page, names(`${P5}_q`, 3))).toBe('ok');
  expect(await submitUi(page, names(`${P5}_qu`, 2), true)).toBe('ok');
  await page.goto('/results');
  await expect(page.getByTestId('result-row')).toHaveCount(5);
  const rows = await rowsUi(page);
  expect(rows.every((r) => r.status === 'QUEUED' && r.unit === 'U2' && r.seq === '' && r.attempts === '0' && r.original === '')).toBe(true);
  expect(rows.filter((r) => r.urgent === 'true')).toHaveLength(2);
  // QA-08: receipt time is stored (API field created_at) and is 'now'; every stored row checked through the API as well
  const api = await (await Api.as('staff2')).items();
  expect(api).toHaveLength(5);
  for (const i of api) {
    expect(i.state, 'QUEUED while dispatcher is paused').toBe('QUEUED');
    expect(i.seq, 'no seq before it is picked').toBeNull();
    expect(i.unit).toBe('U2');
    expect(Math.abs(Date.now() - Date.parse(i.created_at)), 'created_at ~ now').toBeLessThan(120_000);
  }
  await setPaused(false);
  const fin = await waitRowsFinal(page, 5);
  expect(fin.every((r) => r.seq !== '' && r.upstream !== '' && r.requestId !== '')).toBe(true);
});

// ---- review follow-up (PLAN-REVIEW QA-20 / QA-21): server-side validation and the remaining batch boundaries
test('TC-G1-5 the submission API itself rejects every invalid batch and stores nothing, also when rows already exist (G1-G3, FR-04)', async ({ page }) => {
  const s1 = await Api.as('staff1'), rev = await Api.as('reviewer1');
  expect((await s1.submit(names(`${P5}_seed`, 2))).status).toBe(201);
  await rev.waitFinal(2);
  const cases: [string, Parameters<Api['submit']>[0], boolean][] = [
    ['31 files', names(`${P5}_o`, 31), false],
    ['0 files', [], false],
    ['gif extension among good files', [...names(`${P5}_g`, 2), { name: 'bad.gif', buffer: makeImage('gif') }], false],
    ['.jpg name with GIF bytes', [{ name: 'fake.jpg', buffer: makeImage('gif') }], false],
    ['5 MiB + 1 byte', [{ name: `${P5}_big.jpg`, buffer: makeImage('jpg', MB5 + 1) }], false],
    ['urgent 6', names(`${P5}_u`, 6), true],
    ['urgent 0', [], true],
  ];
  const log: string[] = [];
  for (const [label, files, urgent] of cases) {
    const r = await s1.submit(files, urgent);
    log.push(`${label} -> HTTP ${r.status}, rows stored: ${await rev.count()}`);
    expect(r.status, `${label} -> rejected`).toBe(400);
    expect(await rev.count(), `${label}: nothing stored`).toBe(2);
  }
  await evidence(page, 'TC-G1-5 POST /api/batches with invalid batches (2 rows already stored)', log);
});

test('TC-G2-8 two valid 3 MiB images in one batch (6 MiB in total) are accepted: the 5 MiB limit is per image (G2)', async ({ page }) => {
  const three = 3 * 1024 * 1024;
  const rows = await acceptedAndFinal(page, [{ name: `${P5}_a.jpg`, buffer: makeImage('jpg', three) }, { name: `${P5}_b.jpg`, buffer: makeImage('jpg', three) }]);
  expect(rows).toHaveLength(2);
});

test('TC-G3-5 urgent batch of 0 is rejected (G3 lower bound, G1)', async ({ page }) => {
  const s1 = await Api.as('staff1');
  const r = await s1.submit([], true);
  const n = await s1.count();
  await evidence(page, 'TC-G3-5 urgent batch of 0 files', [`POST /api/batches urgent=true, 0 files -> HTTP ${r.status}`, `rows stored: ${n}`]);
  expect(r.status).toBe(400);
  expect(n).toBe(0);
});

test('TC-G3-6 urgent batch of 1 is accepted, data-urgent=true (G3 lower bound)', async ({ page }) => {
  const rows = await acceptedAndFinal(page, one(`${P5}_u1.jpg`), true);
  expect(rows).toHaveLength(1);
  expect(rows[0].urgent).toBe('true');
});
