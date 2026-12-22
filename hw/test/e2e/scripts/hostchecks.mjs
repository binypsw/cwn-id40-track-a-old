// SCRIPTED, NON-PLAYWRIGHT checks (PLAN-REVIEW follow-up). These need to control the compose stack itself
// (docker pause / restart / recreate / psql), which the Playwright runner container cannot do.
// They are NOT part of the 'bash hw/test/e2e/run.sh' count, have no GIF, and are reported separately (TC-HOST-*).
//
//   node hw/test/e2e/scripts/hostchecks.mjs <phase> [<phase> ...]
//   phases: store audit g6proc testapi-off restart failover-live timeout   (or: all)
// Needs: Docker Desktop + the sg40a stack up on :3440 (project sg40a). Touches only containers of the sg40a project.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(HERE, '../../../app');
const B = 'http://127.0.0.1:3440';
const KEY = { 'X-Test-Key': 'hw-test-key' };
const NGINX_LOG = path.join(APP, 'logs', 'nginx_access.log');
const env = { ...process.env, WEB_PORT: '3440', MSYS_NO_PATHCONV: '1', MSYS2_ARG_CONV_EXCL: '*' };
const sh = (cmd, extraEnv = {}) => execSync(cmd, { cwd: APP, env: { ...env, ...extraEnv }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const dc = (args, extraEnv) => sh(`docker compose -p sg40a ${args}`, extraEnv);
const psql = (q) => sh(`docker exec sg40a-db-1 psql -U sitegate -d sitegate -At -F "|" -c "${q.replace(/"/g, '\\"')}"`).trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const JPEG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

let failures = 0;
const say = (m) => console.log(`[${new Date().toISOString()}] ${m}`);
function check(label, cond, detail = '') {
  say(`${cond ? 'PASS' : 'FAIL'}  ${label}${detail ? '  :: ' + detail : ''}`);
  if (!cond) failures += 1;
}

async function reset() { const r = await fetch(`${B}/api/test/reset`, { method: 'POST', headers: KEY }); if (r.status !== 200) throw new Error('reset ' + r.status); }
async function paused(p) { const r = await fetch(`${B}/api/test/dispatcher`, { method: 'POST', headers: { ...KEY, 'content-type': 'application/json' }, body: JSON.stringify({ paused: p }) }); if (r.status !== 200) throw new Error('dispatcher ' + r.status); }
async function login(u) {
  const r = await fetch(`${B}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: u, password: 'Hw-test-pass' }) });
  if (r.status !== 200) throw new Error('login ' + u + ' ' + r.status);
  return r.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
}
async function submit(cookie, names, { urgent = false, png = false, headers = {} } = {}) {
  const fd = new FormData();
  for (const n of names) fd.append('files', new Blob([png ? PNG : JPEG]), n);
  fd.append('urgent', String(urgent));
  const r = await fetch(`${B}/api/batches`, { method: 'POST', headers: { Cookie: cookie, ...headers }, body: fd });
  return { status: r.status, retryAfter: r.headers.get('retry-after'), json: await r.json().catch(() => null) };
}
const items = async (cookie) => (await (await fetch(`${B}/api/results`, { headers: { Cookie: cookie } })).json()).items || [];
const mk = (prefix, n) => Array.from({ length: n }, (_, i) => `${prefix}_${String(i + 1).padStart(3, '0')}.jpg`);
async function waitFor(fn, timeoutMs, label, step = 300) {
  const t0 = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - t0 > timeoutMs) throw new Error(`timeout waiting for ${label}`);
    await sleep(step);
  }
}
const final = (i) => !['QUEUED', 'PROCESSING'].includes(i.status);
async function waitHealthy(ms = 120_000) { await waitFor(async () => { try { return (await fetch(`${B}/api/health`)).status === 200; } catch { return false; } }, ms, 'health', 1000); }
const nginxLines = () => (fs.existsSync(NGINX_LOG) ? fs.readFileSync(NGINX_LOG, 'utf8').split('\n').filter(Boolean) : []);

// ---------------------------------------------------------------------------------------------------------
// TC-HOST-1 (QA-08, QA-09, QA-28): stored fields, raw model result, per-attempt rows, X-Upstream/X-Request-Id persisted
async function phaseStore() {
  say('== TC-HOST-1 store: persisted fields (psql)');
  await reset(); await paused(true);
  const s1 = await login('staff1');
  await submit(s1, ['gate.jpg']); await submit(s1, ['p5_nh1_nm0_nv0_x.png'], { png: true }); await submit(s1, ['p5_nh1_nm0_nv0_fail2.jpg']);
  const rows0 = psql("select state, coalesce(seq::text,'-'), attempts, unit, urgent, (created_at > now() - interval '2 minutes') from items order by file_name");
  check('paused: all 3 rows QUEUED, no seq, attempts 0, unit U1, urgent f, created_at recent', rows0.split('\n').every((l) => l === 'QUEUED|-|0|U1|f|t'), rows0.replace(/\n/g, ' ; '));
  await paused(false);
  await waitFor(async () => (await items(s1)).length === 3 && (await items(s1)).every(final), 60_000, 'final');
  const mr = (name) => JSON.parse(psql(`select model_result::text from items where file_name='${name}'`));
  const ans = (j) => j.answer || j;
  const g = ans(mr('gate.jpg'));
  check('gate.jpg: raw model_result is exactly P=3 NH=0 NM=0 NV=0 (fallback parsing)', g.P === 3 && g.NH === 0 && g.NM === 0 && g.NV === 0, JSON.stringify(g));
  const p = ans(mr('p5_nh1_nm0_nv0_x.png'));
  check('PNG p5_nh1: raw P=5 NH=1 NM=0 NV=0 and status ALERT (non-OK fixture)', p.P === 5 && p.NH === 1 && p.NM === 0 && p.NV === 0 && psql("select status from items where file_name='p5_nh1_nm0_nv0_x.png'") === 'ALERT', JSON.stringify(p));
  const att = psql("select a.attempt_no, a.http_status, (a.upstream is not null and a.upstream<>'') , (a.request_id ~ '^[0-9a-f]{32}$') from item_attempts a join items i on i.id=a.item_id where i.file_name='p5_nh1_nm0_nv0_fail2.jpg' order by a.attempt_no").split('\n');
  check('fail2: exactly 3 attempt rows, statuses 500,500,200 with upstream + request id stored', att.length === 3 && att.map((l) => l.split('|')[1]).join() === '500,500,200' && att.every((l) => l.endsWith('|t|t')), att.join(' ; '));
  const last = psql("select (i.request_id = a.request_id), (i.upstream = a.upstream) from items i join item_attempts a on a.item_id=i.id and a.attempt_no=i.attempts where i.file_name='p5_nh1_nm0_nv0_fail2.jpg'");
  check('items.request_id / items.upstream equal the last attempt row', last === 't|t', last);
  const bad = psql("select count(*) from items where state='DONE' and (upstream is null or request_id is null or model_result is null)");
  check('every DONE item has upstream, request_id and raw model_result', bad === '0', 'rows missing: ' + bad);
}

// TC-HOST-2 (QA-04): override audit trail is stored, nothing overwritten
async function phaseAudit() {
  say('== TC-HOST-2 audit: override history (psql)');
  await reset();
  const s1 = await login('staff1'), rv = await login('reviewer1');
  const r = await submit(s1, ['p5_nh1_nm0_nv0_audit.jpg']);
  const id = r.json.item_ids[0];
  await waitFor(async () => (await items(s1)).every(final) && (await items(s1)).length === 1, 30_000, 'final');
  const ov = (status, reason) => fetch(`${B}/api/items/${id}/override`, { method: 'POST', headers: { Cookie: rv, 'content-type': 'application/json' }, body: JSON.stringify({ status, reason }) });
  const t0 = Date.now();
  check('override 1 ALERT->OK accepted', (await ov('OK', 'first reason, long enough')).status === 200);
  await sleep(1100);
  check('override 2 OK->WARN accepted', (await ov('WARN', 'second reason, long enough')).status === 200);
  const rows = psql(`select old_status, new_status, by_user, reason, extract(epoch from at)*1000 from overrides where item_id='${id}' order by id`).split('\n').map((l) => l.split('|'));
  check('two audit rows kept (first one not overwritten)', rows.length === 2, JSON.stringify(rows.map((x) => x.slice(0, 4))));
  check('old/new status chain ALERT>OK then OK>WARN', rows[0]?.[0] === 'ALERT' && rows[0]?.[1] === 'OK' && rows[1]?.[0] === 'OK' && rows[1]?.[1] === 'WARN');
  check('reviewer identity stored (reviewer1 on both)', rows.every((x) => x[2] === 'reviewer1'));
  check('both reasons stored verbatim', rows[0]?.[3] === 'first reason, long enough' && rows[1]?.[3] === 'second reason, long enough');
  check('timestamps are "now" and increasing', Number(rows[0]?.[4]) >= t0 - 2000 && Number(rows[1]?.[4]) > Number(rows[0]?.[4]) && Number(rows[1]?.[4]) <= Date.now() + 2000);
  const it = psql(`select original_status, status from items where id='${id}'`);
  check('items.original_status stays ALERT, status is WARN', it === 'ALERT|WARN', it);
  const exposed = JSON.stringify((await items(rv)).find((x) => x.id === id));
  say(`NOTE  /api/results exposes: ${exposed}  -> reviewer/time of an override are stored but NOT returned by the API and NOT shown in /results (US-12 'ย้อนดู ... ผู้แก้ และเวลาแก้')`);
}

// TC-HOST-3 (QA-02): PROCESSING items count toward P
async function phaseG6proc() {
  say('== TC-HOST-3 g6proc: 1 PROCESSING + 199 QUEUED -> normal 1 gets 429');
  await reset(); await paused(false);
  const s1 = await login('staff1'), s2 = await login('staff2');
  const mocks = 'sg40a-mock-ai-0-1 sg40a-mock-ai-1-1';
  try {
    sh(`docker pause ${mocks}`);
    const first = await submit(s1, ['p5_nh0_nm0_nv0_hold.jpg']);
    check('1 item accepted', first.status === 201);
    await waitFor(async () => (await items(s1)).some((i) => i.state === 'PROCESSING'), 15_000, 'PROCESSING', 50);
    await paused(true); // from now on nothing else is picked; the held item keeps PROCESSING (its upstream call hangs on the paused mock)
    const t0 = Date.now();
    let left = 198, k = 0;
    while (left > 0) { const n = Math.min(30, left); const r = await submit(k++ % 2 ? s2 : s1, mk(`p5_nh0_nm0_nv0_q${k}`, n)); if (r.status !== 201) throw new Error('fill ' + r.status); left -= n; }
    // P = 1 PROCESSING + 198 QUEUED = 199  -> n=1 is accepted (200)
    const ok = await submit(s1, ['p5_nh0_nm0_nv0_edge.jpg']);
    check('P=199 (1 PROCESSING + 198 QUEUED) + 1 -> accepted (200)', ok.status === 201, String(ok.status));
    const states = psql("select state, count(*) from items group by state order by state");
    say('states now: ' + states.replace(/\n/g, ' ; '));
    const over = await submit(s1, ['p5_nh0_nm0_nv0_over.jpg']);
    check('P=200 with 1 item PROCESSING + 199 QUEUED, +1 -> 429 Retry-After 60 (PROCESSING counts toward P)', over.status === 429 && over.retryAfter === '60', `${over.status} ${over.retryAfter}`);
    check('the held item was still PROCESSING during the check (done within the 60 s upstream timeout)', Date.now() - t0 < 55_000 && psql("select count(*) from items where state='PROCESSING'") === '1', `${((Date.now() - t0) / 1000).toFixed(1)} s`);
  } finally {
    sh(`docker unpause ${mocks}`);
    await paused(false);
  }
  await waitFor(async () => { const l = await items(await login('reviewer1')); return l.length === 200 && l.every(final); }, 150_000, 'drain', 1000);
  check('after unpausing, all 200 accepted items finish', true);
}

// TC-HOST-4 (QA-07): ENABLE_TEST_API=0
async function phaseTestApiOff() {
  say('== TC-HOST-4 testapi-off: ENABLE_TEST_API=0');
  try {
    dc('up -d --no-deps --force-recreate web', { ENABLE_TEST_API: '0' });
    await waitHealthy();
    const s1 = await login('staff1');
    const a = await fetch(`${B}/api/test/reset`, { method: 'POST', headers: KEY });
    const d = await fetch(`${B}/api/test/dispatcher`, { method: 'POST', headers: { ...KEY, 'content-type': 'application/json' }, body: JSON.stringify({ paused: true }) });
    check('reset with the CORRECT key is refused when the feature is off', a.status !== 200, String(a.status));
    check('dispatcher with the CORRECT key is refused when the feature is off', d.status !== 200, String(d.status));
    const r = await submit(s1, ['p5_nh0_nm0_nv0_t.jpg'], { headers: { ...KEY, 'X-Test-Time': '2026-03-10T23:59:59+07:00' } });
    await sleep(1500);
    const created = psql("select to_char(created_at at time zone 'Asia/Bangkok','YYYY-MM-DD') from items order by created_at desc limit 1");
    check('X-Test-Time is ignored when the feature is off (item dated today, not 2026-03-10)', r.status === 201 && created !== '2026-03-10', created);
    const stillRunning = (await items(s1)).every(final);
    check('dispatcher was not paused by the refused call (item finished)', stillRunning);
  } finally {
    dc('up -d --no-deps --force-recreate web', { ENABLE_TEST_API: '1' });
    await waitHealthy();
  }
  const back = await fetch(`${B}/api/test/reset`, { method: 'POST', headers: KEY });
  check('restored: ENABLE_TEST_API=1 again, reset works', back.status === 200);
}

// TC-HOST-5 (QA-12, NFR-09): web restart while items are PROCESSING
async function phaseRestart() {
  say('== TC-HOST-5 restart: web restarted while 3 items are PROCESSING (DESIGN 6.4: sweeper after 90 s)');
  await reset(); await paused(false);
  const s1 = await login('staff1'), rv = await login('reviewer1');
  const mocks = 'sg40a-mock-ai-0-1 sg40a-mock-ai-1-1';
  try {
    sh(`docker pause ${mocks}`);
    await submit(s1, mk('p5_nh0_nm0_nv0_rs', 3));
    await waitFor(async () => (await items(s1)).filter((i) => i.state === 'PROCESSING').length === 3, 15_000, '3 PROCESSING', 50);
    check('3 items held in PROCESSING (deterministic: upstream paused)', true);
    dc('restart web');
    await waitHealthy();
    sh(`docker unpause ${mocks}`);
    const t0 = Date.now();
    const rv2 = await login('reviewer1');
    await sleep(30_000);
    const mid = await items(rv2);
    check('30 s after restart the 3 items are still PROCESSING (not lost, not re-picked before the 90 s sweep)', mid.length === 3 && mid.every((i) => i.state === 'PROCESSING'), mid.map((i) => i.state).join());
    await waitFor(async () => { const l = await items(rv2); return l.length === 3 && l.every(final); }, 150_000, 'recovery');
    const secs = (Date.now() - t0) / 1000;
    const fin = await items(rv2);
    check('all 3 recovered to a final state; none lost, none duplicated', fin.length === 3 && new Set(fin.map((i) => i.id)).size === 3 && fin.every((i) => i.status === 'OK'), fin.map((i) => `${i.status}/a${i.attempts}`).join());
    check('recovery took roughly the 90 s sweep (60..140 s after restart)', secs >= 60 && secs <= 140, `${secs.toFixed(0)} s`);
    say(`attempts after recovery: ${fin.map((i) => i.attempts).join()} (DESIGN 6.4 says attempts is not incremented by the sweep)`);
    check('attempts <= 3 and seq 1..3 unique', fin.every((i) => i.attempts <= 3) && new Set(fin.map((i) => i.seq)).size === 3, fin.map((i) => i.seq).join());
  } finally { try { sh(`docker unpause ${mocks}`); } catch { /* already running */ } }
  void rv;
}

// TC-HOST-6 (QA-13): an upstream dies in the middle of sustained traffic
async function phaseFailoverLive() {
  say('== TC-HOST-6 failover-live: stop mock-ai-1 while 150 items are in flight');
  await reset(); await paused(false);
  const s1 = await login('staff1'), s2 = await login('staff2'), rv = await login('reviewer1'), ad = await login('admin1');
  try {
    for (let b = 0; b < 5; b += 1) { const r = await submit(b % 2 ? s2 : s1, mk(`p5_nh0_nm0_nv0_fl${b}`, 30)); if (r.status !== 201) throw new Error('submit ' + r.status); }
    await sleep(500);
    const inflight = (await items(rv)).filter((i) => !final(i)).length;
    sh('docker stop sg40a-mock-ai-1-1');
    say(`mock-ai-1 stopped with ${inflight} items still unfinished`);
    check('the stop really happened mid-traffic (items were still unfinished)', inflight > 0, String(inflight));
    await waitFor(async () => { const l = await items(rv); return l.length === 150 && l.every(final); }, 120_000, 'all 150 final', 500);
    const fin = await items(rv);
    check('150/150 finished without ERROR', fin.every((i) => i.status === 'OK'), [...new Set(fin.map((i) => i.status))].join());
    const t = await (await fetch(`${B}/api/telemetry`, { headers: { Cookie: ad } })).json();
    check('telemetry shows exactly one upstream down and one up', t.upstreams.filter((u) => u.state === 'down').length === 1 && t.upstreams.filter((u) => u.state === 'up').length === 1, JSON.stringify(t.upstreams));
    const after = fin.filter((i) => i.seq > 100).map((i) => i.upstream);
    check('late items (seq>100) were served by the surviving upstream only', new Set(after).size === 1, [...new Set(after)].join());
  } finally { dc('start mock-ai-1'); await sleep(3000); await waitHealthy(); }
  await sleep(12_000); // NGINX keeps a failed upstream out of rotation for fail_timeout=10s (DESIGN 7) -> give it time before checking that it is used again
  const s = await login('staff1');
  const had = (await items(s)).length;
  await submit(s, mk('p5_nh0_nm0_nv0_restored', 30));
  await waitFor(async () => { const l = await items(s); return l.length >= had + 30 && l.every(final); }, 60_000, 'restored traffic');
  const t2 = await (await fetch(`${B}/api/telemetry`, { headers: { Cookie: ad } })).json();
  check('cleanup: after restart both upstreams are up again', t2.upstreams.every((u) => u.state === 'up'), JSON.stringify(t2.upstreams));
}

// TC-HOST-7 (QA-11): 60 s upstream timeout. Controlled delay: 65 s (> 60 s) and 55 s (< 60 s). (exactly 60 s is not testable deterministically)
async function slowStack(delayMs) {
  dc('up -d --no-deps --force-recreate mock-ai-0 mock-ai-1', { MOCK_DELAY_MS: String(delayMs) });
  dc('restart nginx'); // the mocks may get new container IPs; nginx resolves them at start
  await sleep(3000);
  await waitHealthy();
}
async function phaseTimeout() {
  say('== TC-HOST-7 timeout: upstream delay 65 s (> 60 s timeout) and 55 s (< 60 s)');
  try {
    await slowStack(65_000);
    await reset(); await paused(false);
    const s1 = await login('staff1'), rv = await login('reviewer1');
    const before = nginxLines().length;
    const t0 = Date.now();
    await submit(s1, ['p5_nh0_nm0_nv0_slow65.jpg']);
    const row = await waitFor(async () => { const l = await items(rv); return l.length === 1 && final(l[0]) ? l[0] : null; }, 260_000, 'ERROR after 3 timeouts', 2000);
    const secs = (Date.now() - t0) / 1000;
    check('delay 65 s -> ERROR with attempts=3', row.status === 'ERROR' && row.attempts === 3, `${row.status} attempts=${row.attempts} after ${secs.toFixed(0)} s`);
    check('3 timeouts take about 3 x 60 s (170..215 s)', secs >= 170 && secs <= 215, secs.toFixed(0) + ' s');
    await sleep(5000);
    const calls = nginxLines().slice(before).filter((l) => l.includes('|/detect|'));
    check('exactly 3 /detect calls reached nginx, none after the ERROR (no 4th)', calls.length === 3, calls.map((l) => l.split('|')[5]).join());
    await sleep(70_000);
    check('still 3 calls 70 s later (no late 4th)', nginxLines().slice(before).filter((l) => l.includes('|/detect|')).length === 3);

    await slowStack(55_000);
    await reset(); await paused(false);
    const s2 = await login('staff1'), rv2 = await login('reviewer1');
    const t1 = Date.now();
    await submit(s2, ['p5_nh1_nm0_nv0_slow55.jpg']);
    const ok = await waitFor(async () => { const l = await items(rv2); return l.length === 1 && final(l[0]) ? l[0] : null; }, 90_000, 'slow 55 s item', 1000);
    check('delay 55 s (< 60 s) -> succeeds on the first attempt (ALERT, attempts=1)', ok.status === 'ALERT' && ok.attempts === 1, `${ok.status} attempts=${ok.attempts} after ${((Date.now() - t1) / 1000).toFixed(0)} s`);
  } finally {
    await slowStack(200);
    await reset(); await paused(false);
    const s = await login('staff1');
    await submit(s, ['p5_nh0_nm0_nv0_sane.jpg']);
    const ok = await waitFor(async () => { const l = await items(s); return l.length === 1 && final(l[0]) ? l[0] : null; }, 30_000, 'sanity');
    check('cleanup: default delay restored, a normal item finishes fast', ok.status === 'OK');
  }
}

const PHASES = { store: phaseStore, audit: phaseAudit, g6proc: phaseG6proc, 'testapi-off': phaseTestApiOff, restart: phaseRestart, 'failover-live': phaseFailoverLive, timeout: phaseTimeout };
let want = process.argv.slice(2);
if (want.includes('all')) want = Object.keys(PHASES);
if (!want.length) { console.log('phases: ' + Object.keys(PHASES).join(' ') + ' | all'); process.exit(2); }
for (const p of want) {
  if (!PHASES[p]) { console.log('unknown phase ' + p); process.exit(2); }
  try { await PHASES[p](); } catch (e) { failures += 1; say(`FAIL  phase ${p} aborted :: ${e.message}`); }
}
say(`SUMMARY: ${failures === 0 ? 'ALL PASS' : failures + ' FAILURE(S)'}  (phases: ${want.join(', ')})`);
process.exit(failures ? 1 : 0);
