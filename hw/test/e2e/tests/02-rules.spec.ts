import { test, expect } from '../lib/fixtures';
import { caption, statusOfFile, makeImage } from '../lib/sg';

// [TC id, file name given to the mock, expected status, description]
const RULES: [string, string, string, string][] = [
  ['TC-R1-1', 'p5_nh0_nm0_nv0.jpg', 'OK', 'R1 NH=0 -> OK'],
  ['TC-R1-2', 'p5_nh1_nm0_nv0.jpg', 'ALERT', 'R1 NH=1 -> ALERT'],
  ['TC-R1-3', 'p5_nh2_nm0_nv0.jpg', 'ALERT', 'R1 NH=2 -> ALERT'],
  ['TC-R2-1', 'p5_nh0_nm0_nv0_m.jpg', 'OK', 'R2 NM=0 -> OK'],
  ['TC-R2-2', 'p5_nh0_nm1_nv0.jpg', 'WARN', 'R2 NM=1 -> WARN'],
  ['TC-R2-3', 'p5_nh0_nm2_nv0.jpg', 'ALERT', 'R2 NM=2 -> ALERT'],
  ['TC-R2-4', 'p5_nh0_nm3_nv0.jpg', 'ALERT', 'R2 NM=3 -> ALERT'],
  ['TC-R3-1', 'p4_nh0_nm0_nv1.jpg', 'WARN', 'R3 P=4 NV=1 (25%) -> WARN'],
  ['TC-R3-2', 'p4_nh0_nm0_nv2.jpg', 'WARN', 'R3 P=4 NV=2 (50% exactly) -> WARN'],
  ['TC-R3-3', 'p4_nh0_nm0_nv3.jpg', 'ALERT', 'R3 P=4 NV=3 (75%) -> ALERT'],
  ['TC-R3-4', 'p3_nh0_nm0_nv1.jpg', 'WARN', 'R3 P=3 NV=1 (33%) -> WARN'],
  ['TC-R3-5', 'p3_nh0_nm0_nv2.jpg', 'ALERT', 'R3 P=3 NV=2 (66%) -> ALERT'],
  ['TC-R3-6', 'p1_nh0_nm0_nv1.jpg', 'ALERT', 'R3 P=1 NV=1 (100%) -> ALERT'],
  ['TC-R4-1', 'p0_nh0_nm0_nv0.jpg', 'INVALID', 'R4 P=0 -> INVALID'],
  ['TC-R4-2', 'p1_nh0_nm0_nv0.jpg', 'OK', 'R4 P=1 -> OK'],
  ['TC-R4-3', 'p2_nh0_nm0_nv0.jpg', 'OK', 'R4 P=2 -> OK'],
  ['TC-R4-4', 'p15_nh0_nm0_nv0.jpg', 'OK', 'R4 P=15 -> OK'],
  ['TC-R4-5', 'p16_nh0_nm0_nv0.jpg', 'INVALID', 'R4 P=16 -> INVALID'],
  ['TC-R4-6', 'p17_nh0_nm0_nv0.jpg', 'INVALID', 'R4 P=17 -> INVALID'],
  ['TC-PRI-1', 'p16_nh1_nm0_nv0.jpg', 'INVALID', 'G7 INVALID beats ALERT'],
  ['TC-PRI-2', 'p5_nh0_nm1_nv3.jpg', 'ALERT', 'G7 ALERT beats WARN'],
  ['TC-PRI-3', 'p0_nh1_nm0_nv0.jpg', 'INVALID', 'G7 P=0 beats NH'],
  ['TC-PRI-4', 'p4_nh0_nm1_nv1.jpg', 'WARN', 'G7 NM=1 (WARN) and NV=1 of 4 (WARN) together stay WARN (REQUIREMENTS G7 example p4_nm1_nv1)'],
  ['TC-PRI-5', 'p5_nh1_nm1_nv0.jpg', 'ALERT', 'G7 R1 ALERT (NH=1) beats R2 WARN (NM=1)'],
  ['TC-MOCK-1', 'gate.jpg', 'OK', 'mock: malformed file name -> p3_nh0_nm0_nv0 -> OK'],
  ['TC-MOCK-2', 'p6_nh0_nm1_nv4_a.jpg', 'ALERT', 'mock: suffix after the pattern is ignored (NM=1 WARN, NV 4/6 ALERT)'],
];
for (const [id, file, expected, desc] of RULES) {
  test(`${id} ${desc}`, async ({ page }) => {
    await caption(page, `${file} -> expect ${expected}`);
    const { status, row } = await statusOfFile(page, file);
    expect(status).toBe(expected);
    expect(row.original, 'original_status equals computed status').toBe(expected);
    expect(row.attempts).toBe('1');
  });
}

test('TC-MOCK-3 a PNG upload is classified the same way (G2, FR-19)', async ({ page }) => {
  const { status } = await statusOfFile(page, 'p5_nh1_nm0_nv0_x.png', 'staff1', { name: 'p5_nh1_nm0_nv0_x.png', buffer: makeImage('png') });
  expect(status).toBe('ALERT');
});
