// End-to-end smoke test against a running stack (plain Node fetch, no browser).
//   BASE_URL=http://127.0.0.1:3440 node hw/test/smoke.mjs
// Optional env: TEST_KEY (hw-test-key), PASSWORD (Hw-test-pass), COMPOSE_PROJECT (sg40a, used for the
// failover step), SMOKE_FAILOVER=0 to skip stopping mock-ai-1, NGINX_LOG (path of nginx_access.log).
// Mutates data: it calls /api/test/reset repeatedly. Run only against a throwaway stack.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeImage, MB5, RULE_FILES } from './gen-images.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const BASE = (process.env.BASE_URL || 'http://127.0.0.1:3440').replace(/\/+$/, '');
const TEST_KEY = process.env.TEST_KEY || 'hw-test-key';
const PASSWORD = process.env.PASSWORD || 'Hw-test-pass';
const PROJECT = process.env.COMPOSE_PROJECT || 'sg40a';
const NGINX_LOG = process.env.NGINX_LOG || path.resolve(here, '../app/logs/nginx_access.log');

let passed = 0;
const failures = [];
function check(name, cond, detail = '') {
  if (cond) {
    passed += 1;
    console.log(`  PASS ${name}`);
  } else {
    failures.push(name);
    console.log(`  FAIL ${name} ${detail}`);
  }
}
const section = (t) => console.log(`\n== ${t}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- http helpers
async function login(username, password = PASSWORD) {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const cookie = (res.headers.getSetCookie?.() || []).map((c) => c.split(';')[0]).join('; ');
  return { status: res.status, cookie };
}
async function api(cookie, method, url, body, extra = {}) {
  const res = await fetch(`${BASE}${url}`, {
    method,
    redirect: 'manual',
    headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}), ...extra },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try {
    json = await res.clone().json();
  } catch {
    /* not json */
  }
  return { status: res.status, json, res };
}
const testApi = (method, url, body) => api(null, method, url, body, { 'X-Test-Key': TEST_KEY });
async function submit(cookie, files, urgent = false) {
  const fd = new FormData();
  for (const f of files) fd.append('files', new Blob([f.bytes || makeImage('jpg')]), f.name);
  fd.append('urgent', urgent ? 'true' : 'false');
  const res = await fetch(`${BASE}/api/batches`, { method: 'POST', headers: { Cookie: cookie }, body: fd });
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* ignore */
  }
  return { status: res.status, json, retryAfter: res.headers.get('retry-after') };
}
const names = (prefix, n, ext = 'jpg') => Array.from({ length: n }, (_, i) => ({ name: `${prefix}_${String(i + 1).padStart(3, '0')}.${ext}` }));
const results = async (cookie) => (await api(cookie, 'GET', '/api/results')).json?.items || [];
async function waitFinal(cookie, expectedCount, timeoutMs = 60000) {
  const t0 = Date.now();
  for (;;) {
    const items = await results(cookie);
    const done = items.filter((i) => !['QUEUED', 'PROCESSING'].includes(i.status));
    if (items.length >= expectedCount && done.length === items.length) return { items, ms: Date.now() - t0 };
    if (Date.now() - t0 > timeoutMs) return { items, ms: Date.now() - t0, timeout: true };
    await sleep(250);
  }
}
const reset = async () => {
  const r = await testApi('POST', '/api/test/reset');
  if (r.status !== 200) throw new Error(`reset failed ${r.status}`);
};

async function main() {
  console.log(`SiteGate smoke test -> ${BASE}`);

  section('health, login, RBAC basics');
  const h = await api(null, 'GET', '/api/health');
  check('health 200 {"status":"ok"}', h.status === 200 && h.json?.status === 'ok');
  const users = {};
  for (const u of ['staff1', 'staff2', 'reviewer1', 'admin1']) {
    const r = await login(u);
    users[u] = r.cookie;
    check(`login ${u}`, r.status === 200 && r.cookie.includes('sg_session'));
  }
  const bad = await login('staff1', 'wrong-password');
  check('wrong password rejected (401, no cookie)', bad.status === 401 && !bad.cookie);
  const pg = await fetch(`${BASE}/login`).then((r) => r.text());
  check('build-stamp on /login', /data-testid="build-stamp"[^>]*>hw-40a-jfk4by/.test(pg));
  for (const id of ['login-username', 'login-password', 'login-submit']) check(`login page has ${id}`, pg.includes(`data-testid="${id}"`));

  section('test API protection');
  check('reset without key -> 403', (await api(null, 'POST', '/api/test/reset')).status === 403);
  check('dispatcher without key -> 403', (await api(null, 'POST', '/api/test/dispatcher', { paused: false })).status === 403);
  await reset();

  section('30-image batch (G1) finishes < 60 s, two upstreams used');
  const t0 = Date.now();
  const b30 = await submit(users.staff1, names('p5_nh0_nm0_nv0_b', 30));
  check('30 files accepted (201)', b30.status === 201, JSON.stringify(b30.json));
  const fin = await waitFinal(users.staff1, 30);
  const wall = Date.now() - t0;
  check(`all 30 final within 60 s (took ${(wall / 1000).toFixed(1)} s)`, !fin.timeout && wall < 60000);
  check('all 30 are OK', fin.items.length === 30 && fin.items.every((i) => i.status === 'OK'));
  check('rows carry seq 1..30', new Set(fin.items.map((i) => i.seq)).size === 30 && Math.min(...fin.items.map((i) => i.seq)) === 1);
  check('rows carry upstream and request_id', fin.items.every((i) => i.upstream && /^[0-9a-f]{32}$/.test(i.request_id || '')));
  const tel = (await api(users.admin1, 'GET', '/api/telemetry')).json;
  const rowsUp = tel?.upstreams || [];
  check('telemetry: 2 upstream rows, both count > 0', rowsUp.length === 2 && rowsUp.every((u) => u.count > 0), JSON.stringify(rowsUp));
  check('telemetry: both up', rowsUp.every((u) => u.state === 'up'));
  check('telemetry-pending 0 after finish', tel?.pending === 0);
  if (fs.existsSync(NGINX_LOG)) {
    const addrs = new Set(
      fs.readFileSync(NGINX_LOG, 'utf8').split('\n').filter((l) => l.includes('|/detect|')).map((l) => l.split('|')[2]).filter((a) => a && a !== '-'),
    );
    check('nginx_access.log has 2 upstream addresses', addrs.size >= 2, [...addrs].join(','));
    const line = fs.readFileSync(NGINX_LOG, 'utf8').split('\n').find((l) => l.includes('|/detect|'));
    check('nginx log format ends with tag', line?.endsWith('|hw-40a-jfk4by'), line);
    const ids = new Set(fs.readFileSync(NGINX_LOG, 'utf8').split('\n').map((l) => l.split('|')[0]));
    check('every request_id in results is in nginx_access.log', fin.items.every((i) => ids.has(i.request_id)));
  } else {
    console.log(`  SKIP nginx log checks (${NGINX_LOG} not found)`);
  }

  section('G1 / G2 / G3 rejections store nothing');
  await reset();
  const countAll = async () => (await results(users.reviewer1)).length;
  check('G1 0 files rejected', (await submit(users.staff1, [])).status === 400);
  check('G1 31 files rejected', (await submit(users.staff1, names('p5_nh0_nm0_nv0_x', 31))).status === 400);
  check('G1 nothing stored', (await countAll()) === 0);
  check('G1 1 file accepted', (await submit(users.staff1, [{ name: 'p5_nh0_nm0_nv0.jpg' }])).status === 201);
  await waitFinal(users.staff1, 1);
  await reset();
  check('G2 exactly 5 MiB accepted', (await submit(users.staff1, [{ name: 'p5_nh0_nm0_nv0_e.jpg', bytes: makeImage('jpg', MB5) }])).status === 201);
  check('G2 5 MiB - 1 accepted', (await submit(users.staff1, [{ name: 'p5_nh0_nm0_nv0_m.jpg', bytes: makeImage('jpg', MB5 - 1) }])).status === 201);
  const before = await countAll();
  check('G2 5 MiB + 1 rejected', (await submit(users.staff1, [{ name: 'p5_nh0_nm0_nv0_o.jpg', bytes: makeImage('jpg', MB5 + 1) }])).status === 400);
  check('G2 .png accepted', (await submit(users.staff1, [{ name: 'p5_nh0_nm0_nv0_n.png', bytes: makeImage('png') }])).status === 201);
  const mixed = await submit(users.staff1, [...names('p5_nh0_nm0_nv0_g', 5), { name: 'bad.gif', bytes: makeImage('gif') }]);
  check('G2 5 good + 1 .gif rejects whole batch', mixed.status === 400);
  check('G2 .jpg name with GIF bytes rejected', (await submit(users.staff1, [{ name: 'fake.jpg', bytes: makeImage('gif') }])).status === 400);
  await waitFinal(users.staff1, before + 1);
  check('G2 rejects stored nothing (3 accepted items only)', (await countAll()) === 3);
  await reset();
  check('G3 urgent 6 rejected', (await submit(users.staff1, names('p5_nh0_nm0_nv0_u', 6), true)).status === 400);
  check('G3 urgent 5 accepted', (await submit(users.staff1, names('p5_nh0_nm0_nv0_u', 5), true)).status === 201);
  check('G3 urgent 4 accepted', (await submit(users.staff1, names('p5_nh0_nm0_nv0_v', 4), true)).status === 201);
  check('G3 normal 6 accepted', (await submit(users.staff1, names('p5_nh0_nm0_nv0_w', 6), false)).status === 201);
  const fin3 = await waitFinal(users.staff1, 15);
  check('G3 data-urgent flags correct (9 urgent, 6 normal)', fin3.items.filter((i) => i.urgent).length === 9 && fin3.items.filter((i) => !i.urgent).length === 6);

  section('R1-R4 + G7 end to end (every TEST-DATA row)');
  await reset();
  const ruleExpect = {
    p5_nh0_nm0_nv0: 'OK', p5_nh1_nm0_nv0: 'ALERT', p5_nh2_nm0_nv0: 'ALERT', p5_nh0_nm1_nv0: 'WARN', p5_nh0_nm2_nv0: 'ALERT',
    p5_nh0_nm3_nv0: 'ALERT', p4_nh0_nm0_nv1: 'WARN', p4_nh0_nm0_nv2: 'WARN', p4_nh0_nm0_nv3: 'ALERT', p3_nh0_nm0_nv1: 'WARN',
    p3_nh0_nm0_nv2: 'ALERT', p1_nh0_nm0_nv1: 'ALERT', p0_nh0_nm0_nv0: 'INVALID', p1_nh0_nm0_nv0: 'OK', p2_nh0_nm0_nv0: 'OK',
    p15_nh0_nm0_nv0: 'OK', p16_nh0_nm0_nv0: 'INVALID', p17_nh0_nm0_nv0: 'INVALID', p16_nh1_nm0_nv0: 'INVALID',
    p5_nh0_nm1_nv3: 'ALERT', p0_nh1_nm0_nv0: 'INVALID',
  };
  const ruleFiles = [...RULE_FILES.map((n) => `${n}.jpg`), 'gate.jpg', 'p6_nh0_nm1_nv4_a.jpg'];
  ruleExpect['gate.jpg'] = 'OK';
  ruleExpect['p6_nh0_nm1_nv4_a.jpg'] = 'ALERT';
  const rb = await submit(users.staff1, ruleFiles.map((name) => ({ name })));
  check('rule batch accepted', rb.status === 201, JSON.stringify(rb.json));
  const rf = await waitFinal(users.staff1, ruleFiles.length);
  let wrong = [];
  for (const it of rf.items) {
    const key = it.item.replace(/\.jpg$/, '');
    const exp = ruleExpect[key] ?? ruleExpect[it.item];
    if (it.status !== exp) wrong.push(`${it.item}=${it.status}(want ${exp})`);
  }
  check(`all ${ruleFiles.length} rule files give the expected status`, wrong.length === 0, wrong.join(' '));

  section('G4 ordering (paused -> 10 normal + 5 urgent + 5 urgent -> resume)');
  await reset();
  check('pause dispatcher', (await testApi('POST', '/api/test/dispatcher', { paused: true })).status === 200);
  await submit(users.staff1, names('p5_nh0_nm0_nv0_n', 10), false);
  await submit(users.staff1, names('p5_nh0_nm0_nv0_ua', 5), true);
  await submit(users.staff2, names('p5_nh0_nm0_nv0_ub', 5), true);
  await sleep(700);
  const held = await results(users.reviewer1);
  check('paused: nothing picked (no seq, all QUEUED)', held.length === 20 && held.every((i) => i.seq === null && i.status === 'QUEUED'));
  await testApi('POST', '/api/test/dispatcher', { paused: false });
  const f4 = await waitFinal(users.reviewer1, 20);
  const order = [...f4.items].sort((a, b) => a.seq - b.seq);
  check('seq is 1..20 without gaps', order.every((it, i) => it.seq === i + 1));
  let run = 0;
  let maxRunWithNormalWaiting = 0;
  order.forEach((it, i) => {
    if (it.urgent) run += 1;
    else run = 0;
    const normalsLeft = order.slice(i + 1).some((x) => !x.urgent);
    if (it.urgent && normalsLeft) maxRunWithNormalWaiting = Math.max(maxRunWithNormalWaiting, run);
  });
  check(`no more than 4 urgent in a row while normal waits (max ${maxRunWithNormalWaiting})`, maxRunWithNormalWaiting <= 4);
  const normals = order.filter((i) => !i.urgent);
  const lastUrgentSeq = Math.max(...order.filter((i) => i.urgent).map((i) => i.seq));
  check('every urgent picked before the 3rd normal', lastUrgentSeq < normals[2].seq, `lastUrgent=${lastUrgentSeq} n3=${normals[2].seq}`);
  check('first four picks are urgent, fifth is normal (4:1)', order.slice(0, 4).every((i) => i.urgent) && !order[4].urgent);
  // same group sorted by receive time: normals in file order within a batch
  const normalNames = normals.map((i) => i.item);
  check('normals picked in received order', normalNames.join() === names('p5_nh0_nm0_nv0_n', 10).map((n) => n.name).join());

  section('G5 retries (fail2 -> OK attempts 3, poison -> ERROR attempts 3)');
  await reset();
  await submit(users.staff1, [{ name: 'p5_nh1_nm0_nv0_fail2.jpg' }, { name: 'p5_nh1_nm0_nv0_poison.jpg' }, ...names('p5_nh0_nm0_nv0_z', 5)]);
  const f5 = await waitFinal(users.staff1, 7);
  const byName = Object.fromEntries(f5.items.map((i) => [i.item, i]));
  const fail2 = byName['p5_nh1_nm0_nv0_fail2.jpg'];
  const poison = byName['p5_nh1_nm0_nv0_poison.jpg'];
  check('fail2: ALERT with attempts=3', fail2?.status === 'ALERT' && fail2.attempts === 3, JSON.stringify(fail2));
  check('poison: ERROR with attempts=3', poison?.status === 'ERROR' && poison.attempts === 3, JSON.stringify(poison));
  check('the 5 normal items complete OK', f5.items.filter((i) => i.item.startsWith('p5_nh0_nm0_nv0_z')).every((i) => i.status === 'OK' && i.attempts === 1));
  await submit(users.staff1, [{ name: 'p5_nh1_nm0_nv0_poison.jpg' }]);
  const f5b = await waitFinal(users.staff1, 8);
  check('resubmitted poison is a new row and ERRORs again', f5b.items.filter((i) => i.item.includes('poison') && i.status === 'ERROR' && i.attempts === 3).length === 2);

  section('G8 override and G12 RBAC on override');
  await reset();
  await submit(users.staff1, [{ name: 'p5_nh1_nm0_nv0.jpg' }]);
  const f8 = await waitFinal(users.staff1, 1);
  const target = f8.items[0];
  const ov = (cookie, reason, status = 'OK') => api(cookie, 'POST', `/api/items/${target.id}/override`, { status, reason });
  check('G8 reason of 9 chars rejected', (await ov(users.reviewer1, '123456789')).status === 400);
  check('G8 Thai 9 code points rejected', (await ov(users.reviewer1, 'ประชดค่ะ!')).status === 400);
  check('G8 8 chars padded with spaces rejected', (await ov(users.reviewer1, '   12345678   ')).status === 400);
  let cur = (await results(users.reviewer1))[0];
  check('G8 rejected overrides leave status unchanged', cur.status === 'ALERT' && cur.original_status === 'ALERT');
  check('G8 10 chars accepted', (await ov(users.reviewer1, '1234567890', 'OK')).status === 200);
  cur = (await results(users.reviewer1))[0];
  check('G8 status now OK, original_status still ALERT', cur.status === 'OK' && cur.original_status === 'ALERT');
  check('G8 11 chars accepted (second edit)', (await ov(users.reviewer1, '12345678901', 'WARN')).status === 200);
  cur = (await results(users.reviewer1))[0];
  check('G8 after 2 edits original_status is still the first model result', cur.status === 'WARN' && cur.original_status === 'ALERT');
  check('G8 staff1 override -> 403', (await ov(users.staff1, '1234567890')).status === 403);
  check('G8 admin1 override -> 403', (await ov(users.admin1, '1234567890')).status === 403);
  check('G8 anonymous override -> 401', (await ov(null, '1234567890')).status === 401);

  section('G9 / G10 / G11 report and CSV');
  await reset();
  await submit(users.staff1, [...names('p5_nh0_nm0_nv0_r', 9), { name: 'p5_nh1_nm0_nv0_r.jpg' }]);
  await submit(users.staff2, [...names('p0_nh0_nm0_nv0_i', 5), { name: 'p5_nh1_nm0_nv0_poison.jpg' }, { name: 'p5_nh1_nm0_nv0_poison_b.jpg' }]);
  const f9 = await waitFinal(users.reviewer1, 17);
  check('report data finished', !f9.timeout);
  const rep = async () => (await api(users.reviewer1, 'GET', '/api/report')).json;
  let r = await rep();
  const u1 = () => r.rows.find((x) => x.unit === 'U1');
  const u2 = () => r.rows.find((x) => x.unit === 'U2');
  check('D-G9-1 U1: OK 9 ALERT 1 -> 90.0, not red', u1().ok_rate === '90.0' && !u1().red && u1().total === 10);
  check('D-G9-5 U2: INVALID 5 ERROR 2 -> NA, total 7', u2().ok_rate === 'NA' && !u2().red && u2().total === 7 && u2().invalid === 5 && u2().error === 2);
  const alertItem = f9.items.find((i) => i.unit === 'U1' && i.status === 'ALERT');
  await api(users.reviewer1, 'POST', `/api/items/${alertItem.id}/override`, { status: 'WARN', reason: 'หัวหน้ากะยืนยันแล้วว่าใส่หมวก' });
  r = await rep();
  check('override ALERT->WARN keeps 9/10 = 90.0', u1().ok_rate === '90.0' && u1().warn === 1 && u1().alert === 0);
  await api(users.reviewer1, 'POST', `/api/items/${f9.items.find((i) => i.unit === 'U1' && i.status === 'OK').id}/override`, { status: 'ALERT', reason: 'ตรวจซ้ำพบว่าไม่ใส่เสื้อ' });
  r = await rep();
  check('override OK->ALERT gives 8/10 = 80.0 red', u1().ok_rate === '80.0' && u1().red === true);
  const csv = await fetch(`${BASE}/api/report/csv`, { headers: { Cookie: users.reviewer1 } });
  const csvText = await csv.text();
  const lines = csvText.trim().split('\n');
  check('CSV header exact', lines[0] === 'date,unit,total,ok,warn,alert,invalid,error,ok_rate', lines[0]);
  check('CSV content-type text/csv + attachment', /text\/csv/.test(csv.headers.get('content-type')) && /attachment/.test(csv.headers.get('content-disposition')));
  const csvU1 = lines.find((l) => l.split(',')[1] === 'U1')?.split(',');
  check('CSV U1 row matches report', csvU1 && csvU1[2] === String(u1().total) && csvU1[3] === String(u1().ok) && csvU1[8] === u1().ok_rate);
  const csvU2 = lines.find((l) => l.split(',')[1] === 'U2')?.split(',');
  check('CSV U2 ok_rate is NA', csvU2 && csvU2[8] === 'NA' && csvU2[6] === '5' && csvU2[7] === '2');
  const otherDay = (await api(users.reviewer1, 'GET', '/api/report?date=2020-01-01')).json;
  check('report for another day is empty (NA)', otherDay.rows.every((x) => x.total === 0 && x.ok_rate === 'NA'));
  // day boundary in Asia/Bangkok (test hook X-Test-Time)
  await reset();
  const stamp = async (iso, nm) => {
    const fd = new FormData();
    fd.append('files', new Blob([makeImage('jpg')]), nm);
    return fetch(`${BASE}/api/batches`, { method: 'POST', headers: { Cookie: users.staff1, 'X-Test-Key': TEST_KEY, 'X-Test-Time': iso }, body: fd });
  };
  await stamp('2026-03-10T16:59:59.000Z', 'p5_nh0_nm0_nv0_day1.jpg'); // 23:59:59+07 on 2026-03-10
  await stamp('2026-03-10T17:00:00.000Z', 'p5_nh0_nm0_nv0_day2.jpg'); // 00:00:00+07 on 2026-03-11
  await waitFinal(users.reviewer1, 2);
  const d1 = (await api(users.reviewer1, 'GET', '/api/report?date=2026-03-10')).json.rows.find((x) => x.unit === 'U1');
  const d2 = (await api(users.reviewer1, 'GET', '/api/report?date=2026-03-11')).json.rows.find((x) => x.unit === 'U1');
  check('D-G9-8 23:59:59+07 and 00:00:00+07 fall on different days', d1.total === 1 && d2.total === 1);

  section('G12 visibility and page guards');
  await reset();
  await submit(users.staff1, [{ name: 'p5_nh0_nm0_nv0_s1.jpg' }]);
  await submit(users.staff2, [{ name: 'p5_nh0_nm0_nv0_s2.jpg' }]);
  await waitFinal(users.reviewer1, 2);
  const s1 = await results(users.staff1);
  const s2 = await results(users.staff2);
  const rv = await results(users.reviewer1);
  check('staff1 sees only U1', s1.length === 1 && s1.every((i) => i.unit === 'U1'));
  check('staff2 sees only U2 (not U1)', s2.length === 1 && s2.every((i) => i.unit === 'U2'));
  check('reviewer1 sees U1 and U2', new Set(rv.map((i) => i.unit)).size === 2);
  check('admin1 GET /api/results -> 403', (await api(users.admin1, 'GET', '/api/results')).status === 403);
  check('staff1 GET /api/report -> 403', (await api(users.staff1, 'GET', '/api/report')).status === 403);
  check('staff1 GET /api/telemetry -> 403', (await api(users.staff1, 'GET', '/api/telemetry')).status === 403);
  check('reviewer1 GET /api/telemetry -> 403', (await api(users.reviewer1, 'GET', '/api/telemetry')).status === 403);
  check('reviewer1 POST /api/batches -> 403', (await submit(users.reviewer1, [{ name: 'a.jpg' }])).status === 403);
  check('admin1 POST /api/batches -> 403', (await submit(users.admin1, [{ name: 'a.jpg' }])).status === 403);
  check('anonymous GET /api/results -> 401', (await api(null, 'GET', '/api/results')).status === 401);
  const guarded = async (cookie, p) => {
    const res = await fetch(`${BASE}${p}`, { redirect: 'manual', headers: cookie ? { Cookie: cookie } : {} });
    const loc = res.headers.get('location') || '';
    return res.status === 403 || (res.status >= 300 && res.status < 400 && loc.includes('/login'));
  };
  for (const p of ['/submit', '/results', '/report']) check(`admin1 ${p} -> /login or 403`, await guarded(users.admin1, p));
  for (const p of ['/telemetry', '/report']) check(`staff1 ${p} -> /login or 403`, await guarded(users.staff1, p));
  check('reviewer1 /submit -> /login or 403', await guarded(users.reviewer1, '/submit'));
  check('anonymous /results -> /login', await guarded(null, '/results'));
  for (const [who, p] of [['staff1', '/submit'], ['staff1', '/results'], ['reviewer1', '/report'], ['admin1', '/telemetry']]) {
    const html = await fetch(`${BASE}${p}`, { headers: { Cookie: users[who] } }).then((x) => x.text());
    check(`${who} ${p} renders with build-stamp`, html.includes('data-testid="build-stamp"'));
  }

  section('G6 queue ceiling (paused dispatcher)');
  await reset();
  await testApi('POST', '/api/test/dispatcher', { paused: true });
  const who = [users.staff1, users.staff2];
  let okAll = true;
  for (let i = 0; i < 6; i += 1) okAll = (await submit(who[i % 2], names(`p5_nh0_nm0_nv0_q${i}`, 30))).status === 201 && okAll;
  check('P=180 reached with 6 batches of 30', okAll);
  const r210 = await submit(users.staff1, names('p5_nh0_nm0_nv0_q9', 30));
  check('D-G6-4 P=180 + 30 = 210 -> 429 Retry-After 120', r210.status === 429 && r210.retryAfter === '120', `${r210.status} ${r210.retryAfter}`);
  check('429 stored nothing', (await results(users.reviewer1)).length === 180);
  const r200 = await submit(users.staff2, names('p5_nh0_nm0_nv0_qa', 20));
  check('D-G6-2 P+n = 200 accepted', r200.status === 201, JSON.stringify(r200.json));
  const r201 = await submit(users.staff1, [{ name: 'p5_nh0_nm0_nv0_qb.jpg' }]);
  check('D-G6-3 P=200 + 1 = 201 -> 429 Retry-After 60', r201.status === 429 && r201.retryAfter === '60', `${r201.status} ${r201.retryAfter}`);
  check('D-G6-5 urgent 5 accepted at P=200', (await submit(users.staff1, names('p5_nh0_nm0_nv0_qu', 5), true)).status === 201);
  const r201b = await submit(users.staff2, [{ name: 'p5_nh0_nm0_nv0_qc.jpg' }]);
  check('D-G6-6 urgent pending is not counted: normal 1 still 429', r201b.status === 429 && r201b.retryAfter === '60');
  check('telemetry-pending counts only normal (200)', (await api(users.admin1, 'GET', '/api/telemetry')).json?.pending === 200);
  await testApi('POST', '/api/test/dispatcher', { paused: false });
  const f6 = await waitFinal(users.reviewer1, 205, 120000);
  check('after resume all 205 items reach a final status', !f6.timeout && f6.items.length === 205, `n=${f6.items.length} ${f6.ms} ms`);
  const accepted = await submit(users.staff1, [{ name: 'p5_nh0_nm0_nv0_qd.jpg' }]);
  check('after drain a new normal batch is accepted again', accepted.status === 201);

  if (process.env.SMOKE_FAILOVER !== '0') {
    section(`failover: stop mock-ai-1 (compose project ${PROJECT})`);
    const compose = (...a) => execFileSync('docker', ['compose', '-p', PROJECT, ...a], { cwd: path.resolve(here, '../app'), encoding: 'utf8' });
    let stopped = false;
    try {
      await reset();
      compose('stop', 'mock-ai-1');
      stopped = true;
      await sleep(10000);
      const sub = await submit(users.staff1, names('p5_nh0_nm0_nv0_fo', 20));
      check('20 items accepted while mock-ai-1 is down', sub.status === 201);
      const ff = await waitFinal(users.staff1, 20, 90000);
      check('D-FO-2 no ERROR, all 20 final non-ERROR', !ff.timeout && ff.items.length === 20 && ff.items.every((i) => i.status === 'OK'));
      const t2 = (await api(users.admin1, 'GET', '/api/telemetry')).json?.upstreams || [];
      check('D-FO-2 one upstream-row is down', t2.some((u) => u.state === 'down'), JSON.stringify(t2));
      check('D-FO-2 the other upstream is up and answered', t2.some((u) => u.state === 'up' && u.count > 0), JSON.stringify(t2));
    } catch (e) {
      check('failover step ran (docker available)', false, String(e.message).slice(0, 200));
    } finally {
      if (stopped) {
        try {
          compose('start', 'mock-ai-1');
          console.log('  (mock-ai-1 started again)');
        } catch (e) {
          console.log(`  could not restart mock-ai-1: ${e.message}`);
        }
      }
    }
  } else {
    console.log('\n(failover step skipped: SMOKE_FAILOVER=0)');
  }

  await reset();
  console.log(`\nRESULT: ${passed} passed, ${failures.length} failed`);
  if (failures.length) {
    console.log('FAILED:\n - ' + failures.join('\n - '));
    process.exit(1);
  }
}

main().catch((e) => {
  console.error('smoke aborted:', e);
  process.exit(2);
});
