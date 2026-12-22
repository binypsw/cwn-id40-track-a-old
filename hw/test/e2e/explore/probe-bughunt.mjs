// Black-box probe of the BUG_MODE=1 stack (D5): boundary behaviour only, via the public API.
import { request } from 'playwright';
import fs from 'node:fs';
const BASE = process.env.BASE_URL || 'http://host.docker.internal:3440';
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
const api = await request.newContext({ baseURL: BASE });
const K = { 'X-Test-Key': 'hw-test-key' };
const out = [];
const log = (s) => { out.push(s); console.log(s); };
async function login(u) {
  const r = await api.post('/api/auth/login', { data: { username: u, password: 'Hw-test-pass' } });
  return r.headersArray().filter((h) => h.name.toLowerCase() === 'set-cookie').map((h) => h.value.split(';')[0]).join('; ');
}
const C = { s1: await login('staff1'), s2: await login('staff2'), rv: await login('reviewer1') };
async function submit(c, names, urgent = false) {
  const fd = new FormData();
  for (const n of names) fd.append('files', new Blob([JPG], { type: 'image/jpeg' }), n);
  fd.append('urgent', urgent ? 'true' : 'false');
  const r = await fetch(`${BASE}/api/batches`, { method: 'POST', headers: { Cookie: c }, body: fd });
  return { s: r.status, ra: r.headers.get('retry-after') };
}
const reset = () => api.post('/api/test/reset', { headers: K });
const pause = (p) => api.post('/api/test/dispatcher', { headers: K, data: { paused: p } });
const nm = (p, n) => Array.from({ length: n }, (_, i) => `${p}_${i}.jpg`);
async function final(n) {
  for (let i = 0; i < 120; i += 1) {
    const items = (await (await fetch(`${BASE}/api/results`, { headers: { Cookie: C.rv } })).json()).items;
    if (items.length >= n && items.every((x) => !['QUEUED', 'PROCESSING'].includes(x.status))) return items;
    await new Promise((r) => setTimeout(r, 500));
  }
  return [];
}
await reset(); await pause(false);
log('## G3 urgent batch size (expect accept 1..5, reject 6)');
for (const n of [1, 2, 3, 4, 5, 6]) { await reset(); const r = await submit(C.s1, nm('p5_nh0_nm0_nv0_u', n), true); log(`urgent n=${n} -> ${r.s}`); }
log('## G1 normal batch size (expect accept 1 and 30, reject 31)');
for (const n of [1, 30, 31]) { await reset(); const r = await submit(C.s1, nm('p5_nh0_nm0_nv0_n', n)); log(`normal n=${n} -> ${r.s}`); }
log('## R-rules: file -> status');
await reset();
const files = ['p4_nh0_nm0_nv1', 'p4_nh0_nm0_nv2', 'p4_nh0_nm0_nv3', 'p2_nh0_nm0_nv1', 'p6_nh0_nm0_nv3', 'p10_nh0_nm0_nv5', 'p5_nh1_nm0_nv0', 'p5_nh0_nm1_nv0', 'p5_nh0_nm2_nv0', 'p0_nh0_nm0_nv0', 'p1_nh0_nm0_nv0', 'p15_nh0_nm0_nv0', 'p16_nh0_nm0_nv0', 'p16_nh1_nm0_nv0'];
await submit(C.s1, files.map((f) => `${f}.jpg`));
const items = await final(files.length);
for (const f of files) log(`${f} -> ${items.find((i) => i.item === `${f}.jpg`)?.status}`);
log('## G6 ceiling with dispatcher paused (P = queued normal)');
async function fill(p) { await reset(); await pause(true); let l = p; let i = 0; while (l > 0) { const n = Math.min(30, l); const r = await submit(i % 2 ? C.s2 : C.s1, nm(`p5_nh0_nm0_nv0_f${i++}`, n)); if (r.s !== 201) return `fill failed ${r.s} at remaining ${l}`; l -= n; } return 'ok'; }
for (const [p, n] of [[169, 30], [170, 30], [150, 49], [150, 50], [150, 51], [199, 1], [200, 1]]) {
  const f = await fill(p);
  if (f !== 'ok') { log(`P=${p} n=${n} (P+n=${p + n}) -> ${f}`); continue; }
  const r = await submit(C.s1, nm('p5_nh0_nm0_nv0_x', n));
  log(`P=${p} n=${n} (P+n=${p + n}) -> ${r.s}${r.ra ? ` Retry-After ${r.ra}` : ''}`);
}
{ const f = await fill(200); log(`fill 200 via 30-batches -> ${f}`); }
{ await reset(); await pause(true); let st = []; for (let i = 0; i < 6; i += 1) st.push((await submit(C.s1, nm(`p5_nh0_nm0_nv0_g${i}`, 30))).s); log(`six batches of 30 (180) statuses: ${st.join(',')}`); const r = await submit(C.s1, nm('p5_nh0_nm0_nv0_h', 20)); log(`then n=20 (P+n=200) -> ${r.s}`); const u = await submit(C.s1, nm('p5_nh0_nm0_nv0_u', 5), true); log(`then urgent 5 -> ${u.s}`); }
log('## G4 order (paused; normal 8 + urgent 4 + urgent 4, then resume), pattern by seq');
await reset(); await pause(true);
await submit(C.s1, nm('p5_nh0_nm0_nv0_n', 8)); await submit(C.s1, nm('p5_nh0_nm0_nv0_ua', 4), true); await submit(C.s1, nm('p5_nh0_nm0_nv0_ub', 4), true);
await pause(false);
const it = (await final(16)).sort((a, b) => a.seq - b.seq);
log(`pattern: ${it.map((x) => (x.urgent ? 'U' : 'N')).join('')}`);
await reset(); await pause(false);
fs.mkdirSync('/evidence/bughunt', { recursive: true });
fs.writeFileSync('/evidence/bughunt/probe.txt', out.join('\n') + '\n');
await api.dispose();
