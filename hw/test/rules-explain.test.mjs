// Unit tests for hw/app/web/lib/rules.js. Run: node --test hw/test/rules-explain.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeStatus,
  explain,
  computeOkRate,
  formatOkRate,
  isRed,
  retryAfterSeconds,
  reasonLength,
  isReasonValid,
  detectImageKind,
  parseMockName,
  isValidAnswer,
} from '../app/web/lib/rules.js';

const fromName = (n) => computeStatus(parseMockName(n));

// TEST-DATA.md section 1 (every row)
const RULE_ROWS = [
  ['D-R1-1', 'p5_nh0_nm0_nv0', 'OK'],
  ['D-R1-2', 'p5_nh1_nm0_nv0', 'ALERT'],
  ['D-R1-3', 'p5_nh2_nm0_nv0', 'ALERT'],
  ['D-R2-1', 'p5_nh0_nm1_nv0', 'WARN'],
  ['D-R2-2', 'p5_nh0_nm2_nv0', 'ALERT'],
  ['D-R2-3', 'p5_nh0_nm3_nv0', 'ALERT'],
  ['D-R3-1', 'p4_nh0_nm0_nv1', 'WARN'],
  ['D-R3-2', 'p4_nh0_nm0_nv2', 'WARN'],
  ['D-R3-3', 'p4_nh0_nm0_nv3', 'ALERT'],
  ['D-R3-4', 'p3_nh0_nm0_nv1', 'WARN'],
  ['D-R3-5', 'p3_nh0_nm0_nv2', 'ALERT'],
  ['D-R3-6', 'p1_nh0_nm0_nv1', 'ALERT'],
  ['D-R4-1', 'p0_nh0_nm0_nv0', 'INVALID'],
  ['D-R4-2', 'p1_nh0_nm0_nv0', 'OK'],
  ['D-R4-3', 'p2_nh0_nm0_nv0', 'OK'],
  ['D-R4-4', 'p15_nh0_nm0_nv0', 'OK'],
  ['D-R4-5', 'p16_nh0_nm0_nv0', 'INVALID'],
  ['D-R4-6', 'p17_nh0_nm0_nv0', 'INVALID'],
  ['D-G7-1', 'p16_nh1_nm0_nv0', 'INVALID'],
  ['D-G7-2', 'p5_nh0_nm1_nv3', 'ALERT'],
  ['D-G7-3', 'p0_nh1_nm0_nv0', 'INVALID'],
  ['D-MOCK-1', 'gate.jpg', 'OK'],
  ['D-MOCK-2', 'p6_nh0_nm1_nv4_a.jpg', 'ALERT'],
];

for (const [id, name, expected] of RULE_ROWS) {
  test(`${id} ${name} -> ${expected}`, () => {
    assert.equal(fromName(name), expected);
  });
}

test('explain lists every firing rule and the winner (G7)', () => {
  const e = explain({ P: 16, NH: 1, NM: 1, NV: 3 });
  assert.equal(e.status, 'INVALID');
  assert.deepEqual(e.hits.map((h) => h.rule).sort(), ['R1', 'R2', 'R3', 'R4']);
  const none = explain({ P: 5, NH: 0, NM: 0, NV: 0 });
  assert.equal(none.status, 'OK');
  assert.deepEqual(none.hits, []);
  assert.equal(explain({ P: 4, NH: 0, NM: 0, NV: 2 }).hits[0].status, 'WARN');
  assert.match(explain({ P: 4, NH: 0, NM: 0, NV: 3 }).hits[0].reason, /300 > 50\*P=200/);
});

test('parseMockName: defaults, trailing text, case, clamp to digits', () => {
  assert.deepEqual(parseMockName('gate.jpg'), { P: 3, NH: 0, NM: 0, NV: 0 });
  assert.deepEqual(parseMockName('p6_nh0_nm1_nv4_a.jpg'), { P: 6, NH: 0, NM: 1, NV: 4 });
  assert.deepEqual(parseMockName('P7_NH2_NM0_NV1.PNG'), { P: 7, NH: 2, NM: 0, NV: 1 });
  assert.deepEqual(parseMockName('p5_nh1_nm0_nv0_fail2.jpg'), { P: 5, NH: 1, NM: 0, NV: 0 });
  assert.deepEqual(parseMockName('x/y/p2_nh0_nm0_nv0.jpg'), { P: 2, NH: 0, NM: 0, NV: 0 });
});

test('BUG_MODE flips only R3 at exactly 50% (B1)', () => {
  assert.equal(computeStatus({ P: 4, NH: 0, NM: 0, NV: 2 }, { bugMode: true }), 'ALERT');
  assert.equal(computeStatus({ P: 4, NH: 0, NM: 0, NV: 2 }, { bugMode: false }), 'WARN');
  // away from the edge nothing changes
  assert.equal(computeStatus({ P: 4, NH: 0, NM: 0, NV: 1 }, { bugMode: true }), 'WARN');
  assert.equal(computeStatus({ P: 4, NH: 0, NM: 0, NV: 3 }, { bugMode: true }), 'ALERT');
  assert.equal(computeStatus({ P: 5, NH: 1, NM: 0, NV: 0 }, { bugMode: true }), 'ALERT');
});

test('isValidAnswer', () => {
  assert.ok(isValidAnswer({ P: 0, NH: 0, NM: 0, NV: 999 }));
  assert.ok(!isValidAnswer({ P: 1000, NH: 0, NM: 0, NV: 0 }));
  assert.ok(!isValidAnswer({ P: 1.5, NH: 0, NM: 0, NV: 0 }));
  assert.ok(!isValidAnswer({ P: 1, NH: 0, NM: 0 }));
  assert.ok(!isValidAnswer(null));
});

// G9 / G10 (TEST-DATA.md section 8)
const rate = (ok, warn, alert) => formatOkRate(computeOkRate({ ok, warn, alert }));
test('D-G9-1 OK 9 ALERT 1 -> 90.0, not red', () => {
  const t = computeOkRate({ ok: 9, warn: 0, alert: 1 });
  assert.equal(t, 900);
  assert.equal(formatOkRate(t), '90.0');
  assert.equal(isRed(t), false);
});
test('D-G9-2 OK 89 ALERT 11 -> 89.0 red', () => {
  const t = computeOkRate({ ok: 89, warn: 0, alert: 11 });
  assert.equal(formatOkRate(t), '89.0');
  assert.equal(isRed(t), true);
});
test('D-G9-3 OK 899 WARN 101 -> 89.9 red (G10 just below)', () => {
  const t = computeOkRate({ ok: 899, warn: 101, alert: 0 });
  assert.equal(formatOkRate(t), '89.9');
  assert.equal(isRed(t), true);
});
test('D-G9-4 OK 901 WARN 99 -> 90.1 not red (G10 just above)', () => {
  const t = computeOkRate({ ok: 901, warn: 99, alert: 0 });
  assert.equal(formatOkRate(t), '90.1');
  assert.equal(isRed(t), false);
});
test('D-G9-5 denominator 0 -> NA, never red', () => {
  const t = computeOkRate({ ok: 0, warn: 0, alert: 0 });
  assert.equal(t, null);
  assert.equal(formatOkRate(t), 'NA');
  assert.equal(isRed(t), false);
});
test('D-G9-6 INVALID/ERROR excluded: OK 8 only -> 100.0', () => {
  assert.equal(rate(8, 0, 0), '100.0');
});
test('D-G9-7 override changes the rate: 5/10 -> 50.0 red, then 9/10 -> 90.0 not red', () => {
  assert.equal(rate(5, 0, 5), '50.0');
  assert.equal(isRed(computeOkRate({ ok: 5, warn: 0, alert: 5 })), true);
  const after = computeOkRate({ ok: 9, warn: 0, alert: 1 });
  assert.equal(formatOkRate(after), '90.0');
  assert.equal(isRed(after), false);
});
test('D-G9-9 1 of 3 -> 33.3 red', () => {
  assert.equal(rate(1, 1, 1), '33.3');
  assert.equal(isRed(computeOkRate({ ok: 1, warn: 1, alert: 1 })), true);
});
test('D-G9-10 half-up: 1 of 16 -> 6.3 (not 6.2)', () => {
  assert.equal(rate(1, 7, 8), '6.3');
});
test('G9 half-up at 0.05 -> 0.1 and other rounding edges', () => {
  assert.equal(rate(1, 1999, 0), '0.1'); // 0.05 exactly
  assert.equal(rate(0, 5, 0), '0.0');
  assert.equal(rate(2, 1, 0), '66.7');
  assert.equal(rate(1, 0, 7), '12.5');
  assert.equal(rate(3, 1, 4), '37.5');
  assert.equal(rate(1, 15, 0), '6.3');
  assert.equal(rate(1999, 1, 0), '100.0'); // 99.95 rounds half-up to 100.0
});

test('isRed uses the rounded value (G10 edge 89.95 -> 90.0 is not red)', () => {
  const t = computeOkRate({ ok: 1799, warn: 201, alert: 0 }); // 89.95%
  assert.equal(formatOkRate(t), '90.0');
  assert.equal(isRed(t), false);
});

// G6 Retry-After
test('G6 retryAfterSeconds', () => {
  assert.equal(retryAfterSeconds(169, 30), 0); // 199
  assert.equal(retryAfterSeconds(170, 30), 0); // 200
  assert.equal(retryAfterSeconds(200, 1), 60); // 201
  assert.equal(retryAfterSeconds(180, 30), 120); // 210 -> ceil(10/8)=2
  assert.equal(retryAfterSeconds(178, 30), 60); // 208 -> ceil(8/8)=1
  assert.equal(retryAfterSeconds(179, 30), 120); // 209 -> ceil(9/8)=2
  assert.equal(retryAfterSeconds(200, 30), 240); // 230 -> ceil(30/8)=4
});

// G8
test('G8 reason length: code points after trim', () => {
  assert.equal(reasonLength('123456789'), 9);
  assert.equal(isReasonValid('123456789'), false);
  assert.equal(reasonLength('ประชดค่ะ!'), 9); // ป ร ะ ช ด ค ่ ะ !
  assert.equal(isReasonValid('ประชดค่ะ!'), false);
  assert.equal(isReasonValid('1234567890'), true);
  assert.equal(isReasonValid('12345678901'), true);
  assert.equal(isReasonValid('   12345678   '), false);
  assert.equal(isReasonValid('          '), false);
  assert.equal(reasonLength('😀😀😀😀😀😀😀😀😀😀'), 10);
});

// G2 magic bytes
test('G2 detectImageKind needs a valid extension and matching magic bytes', () => {
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0]);
  const gif = Buffer.from('GIF89a....');
  assert.equal(detectImageKind('a.jpg', jpg), 'jpg');
  assert.equal(detectImageKind('a.JPEG', jpg), 'jpg');
  assert.equal(detectImageKind('a.png', png), 'png');
  assert.equal(detectImageKind('a.gif', gif), null);
  assert.equal(detectImageKind('a.jpg', gif), null); // D-G2-5
  assert.equal(detectImageKind('a.png', jpg), null);
  assert.equal(detectImageKind('a.jpg', Buffer.alloc(0)), null);
});
