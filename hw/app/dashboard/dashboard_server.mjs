// Live Training Dashboard server. Runs on OUR machine; reads the rented machine over ssh (REMOTE_*), one probe call / 3 s.
//   node dashboard_server.mjs            real mode (needs REMOTE_HOST ...)
//   node dashboard_server.mjs --mock     rehearsal: also serves fake Vast.ai pages + fake web app under /mock/*
//                                        (REMOTE_MODE=local + LOCAL_HOME=<dir written by mock_remote.mjs>, or a mock sshd)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeRemote } from './lib/remote.mjs';
import { mockRoutes } from './lib/mock_pages.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(fs.readFileSync(path.join(HERE, 'config.json'), 'utf8'));
const argv = process.argv.slice(2);
const MOCK = argv.includes('--mock') || process.env.DASH_MOCK === '1';
const PORT = Number(process.env.DASH_PORT || cfg.port);
const HOST = process.env.DASH_BIND || '127.0.0.1';
const STATE_DIR = process.env.DASH_STATE_DIR || path.join(HERE, '.state');
const REFRESH_MS = Number(process.env.DASH_REFRESH_MS || 3000);
const remote = makeRemote();
const MAXPTS = Number(process.env.DASH_MAXPTS || 360);
const probeSrc = fs.readFileSync(path.join(HERE, 'probe.py'), 'utf8');

let last = null;        // last good probe result
let lastErr = null;     // last error text (no secrets)
let lastProbeMs = null; let lastOkAt = 0; let probing = false;

async function probe() {
  if (probing) return; probing = true;
  const t0 = Date.now();
  try {
    const r = await remote.run(`python3 - ${MAXPTS}`, { input: probeSrc, timeoutMs: 12000 });
    if (r.code !== 0) throw new Error(`probe exit ${r.code}: ${r.stderr.trim().split('\n').pop() || 'no stderr'}`);
    last = JSON.parse(r.stdout.trim().split('\n').pop());
    lastErr = null; lastOkAt = Date.now(); lastProbeMs = Date.now() - t0;
  } catch (e) {
    lastErr = String(e.message || e).slice(0, 300);
    console.error(new Date().toISOString(), 'probe failed:', lastErr);
  } finally { probing = false; }
}
setInterval(probe, REFRESH_MS); probe();

const send = (res, code, body, type = 'application/json', extra = {}) => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', ...extra }); res.end(body); };

function state() {
  const age = lastOkAt ? (Date.now() - lastOkAt) / 1000 : null;
  return { server_ts: new Date().toISOString(), cfg: { tag: cfg.tag, nonce: cfg.nonce, track: cfg.track, title: cfg.title, metric_label: cfg.metric_label, eval_total: cfg.eval_total },
    ok: !!last && !lastErr, age_s: age, probe_ms: lastProbeMs, error: lastErr, mock: MOCK, data: last };
}

const mock = MOCK ? mockRoutes({ cfg, port: PORT }) : null;
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  try {
    if (u.pathname === '/' || u.pathname === '/dashboard.html') return send(res, 200, fs.readFileSync(path.join(HERE, 'public', 'dashboard.html')), 'text/html; charset=utf-8');
    if (u.pathname === '/api/state') return send(res, 200, JSON.stringify(state()));
    if (u.pathname === '/api/vast') {
      const sf = path.join(STATE_DIR, 'vast_status.json'); const img = path.join(STATE_DIR, 'vast_latest.jpg');
      let st = { ok: false, message: 'no vast state' };
      try { st = JSON.parse(fs.readFileSync(sf, 'utf8')); } catch {}
      let img_age_s = null; try { img_age_s = (Date.now() - fs.statSync(img).mtimeMs) / 1000; } catch {}
      return send(res, 200, JSON.stringify({ ...st, has_image: img_age_s !== null, img_age_s }));
    }
    if (u.pathname === '/vast.jpg') {
      try { return send(res, 200, fs.readFileSync(path.join(STATE_DIR, 'vast_latest.jpg')), 'image/jpeg'); } catch { return send(res, 404, '{"error":"no vast image"}'); }
    }
    if (mock && u.pathname.startsWith('/mock/') && mock(req, res, u)) return;
    send(res, 404, '{"error":"not found"}');
  } catch (e) { send(res, 500, JSON.stringify({ error: String(e.message) })); }
}).listen(PORT, HOST, () => console.log(`dashboard ${cfg.tag} on http://${HOST}:${PORT}/  remote=${remote.describe()} mock=${MOCK} state=${STATE_DIR}`));
