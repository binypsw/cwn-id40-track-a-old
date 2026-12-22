// Rehearsal only: writes a fake rented-machine tree (~/hw/PHASE, results/train/*.csv, results/quality/*.jsonl, fake nvidia-smi csv,
// ~/evidence git repo) that changes over time, so probe.py / dashboard / capture can be exercised without a GPU.
//   node mock_remote.mjs --home <dir> [--phases setup:5,train:90,eval:60,teardown:600] [--track A|B]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const a = process.argv.slice(2); const arg = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
const home = path.resolve(arg('--home', './.mock/home'));
const phases = arg('--phases', 'setup:5,train:90,eval:60,teardown:100000').split(',').map((s) => { const [n, d] = s.split(':'); return [n, Number(d)]; });
const cfg = JSON.parse(fs.readFileSync(new URL('./config.json', import.meta.url), 'utf8'));
const total = cfg.eval_total; const tag = cfg.tag;
const res = path.join(home, 'hw', 'results'); const tr = path.join(res, 'train'); const q = path.join(res, 'quality');
fs.mkdirSync(tr, { recursive: true }); fs.mkdirSync(q, { recursive: true });
const frames = path.join(home, 'evidence', 'evidence', 'live', 'timelapse', 'frames'); fs.mkdirSync(frames, { recursive: true });
for (const f of [path.join(tr, 'train-log.csv'), path.join(tr, 'val-log.csv'), path.join(q, 'baseline_predictions.jsonl'), path.join(q, 'predictions.jsonl')]) fs.rmSync(f, { force: true });
fs.writeFileSync(path.join(tr, 'train-log.csv'), 'tag,ts_utc,step,epoch,train_loss,lr,gpu_mem_mb\n');
fs.writeFileSync(path.join(tr, 'val-log.csv'), 'tag,ts_utc,epoch,step,val_loss,val_metric\n');
const git = (...x) => execFileSync('git', ['-C', path.join(home, 'evidence'), '-c', 'user.name=mock', '-c', 'user.email=m@m', ...x], { stdio: 'ignore' });
try { git('init', '-q'); fs.writeFileSync(path.join(home, 'evidence', 'README'), 'mock'); git('add', '-A'); git('commit', '-q', '-m', 'init'); } catch (e) { console.error('git unavailable:', e.message); }
const now = () => new Date().toISOString();
const t0 = Date.now(); let step = 0; let epoch = 0; const STEPS_PER_EPOCH = 15;
let phase = ''; const setPhase = (p) => { if (p !== phase) { phase = p; fs.mkdirSync(path.join(home, 'hw'), { recursive: true }); fs.writeFileSync(path.join(home, 'hw', 'PHASE'), p + '\n'); console.log(now(), 'PHASE', p); } };
const counts = { baseline: 0, trained: 0 };
function tick() {
  const el = (Date.now() - t0) / 1000; let acc = 0; let cur = phases[phases.length - 1][0]; let into = 0;
  for (const [n, d] of phases) { if (el < acc + d) { cur = n; into = el - acc; break; } acc += d; }
  setPhase(cur);
  const util = (cur === 'train' || cur === 'eval') ? 85 + Math.random() * 14 : 2;
  const gpu = (i) => `${i}, NVIDIA GeForce RTX 4090, ${Math.max(0, Math.round(util - i * 5))}, ${cur === 'train' ? 18000 + i * 700 + Math.round(Math.random() * 300) : 900}, 24564, ${60 + i * 3 + Math.round(Math.random() * 4)}, ${Math.round(250 + Math.random() * 90)}\n`;
  fs.writeFileSync(path.join(home, '.fake_nvidia_smi.csv'), gpu(0) + gpu(1));
  if (cur === 'train') {
    for (let k = 0; k < 2; k++) { step++; epoch = Math.floor(step / STEPS_PER_EPOCH); const loss = 2.2 * Math.exp(-step / 70) + 0.15 + Math.random() * 0.05;
      fs.appendFileSync(path.join(tr, 'train-log.csv'), `${tag},${now()},${step},${epoch},${loss.toFixed(4)},0.0007,${18000 + Math.round(Math.random() * 500)}\n`);
      if (step % STEPS_PER_EPOCH === 0) fs.appendFileSync(path.join(tr, 'val-log.csv'), `${tag},${now()},${epoch},${step},${(2.0 * Math.exp(-step / 80) + 0.25).toFixed(4)},${(0.85 * (1 - Math.exp(-step / 60))).toFixed(4)}\n`); }
  }
  if (cur === 'eval') {
    const target = Math.min(total, Math.floor(into / 25 * total)); const tb = Math.min(total, Math.floor(into / 20 * total));
    for (const [k, file, tg] of [['baseline', 'baseline_predictions.jsonl', tb], ['trained', 'predictions.jsonl', target]]) {
      while (counts[k] < tg) { counts[k]++; const bad = counts[k] % 37 === 0; fs.appendFileSync(path.join(q, file), JSON.stringify({ tag, id: 'x' + counts[k], model: k, x_upstream: bad ? null : `127.0.0.1:820${1 + (counts[k] % 2)}`, status: bad ? 500 : 200, t_recv: now(), error: bad ? 'HTTP 500' : null }) + '\n'); }
    }
  }
}
setInterval(tick, 1000); tick();
console.log('mock remote writing under', home);
