// Convert the Playwright video of every TC into evidence/gif/TC-<id>.gif (ffmpeg palettegen, 5 fps, width 800).
// env: RESULTS_JSON (comma separated list of json reporter files), GIF_DIR, ONLY_FAILED=1 (bug hunt: failed TCs only)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const files = (process.env.RESULTS_JSON || '/app/out/results.json').split(',').filter((f) => fs.existsSync(f));
const outDir = process.env.GIF_DIR || '/gif';
const onlyFailed = process.env.ONLY_FAILED === '1';
fs.mkdirSync(outDir, { recursive: true });
const hasGifsicle = spawnSync('gifsicle', ['--version']).status === 0;

function* tests(suite) {
  for (const s of suite.specs || []) for (const t of s.tests || []) yield { title: s.title, t };
  for (const sub of suite.suites || []) yield* tests(sub);
}
let n = 0, bytes = 0;
const rows = [];
for (const f of files) {
  const json = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const suite of json.suites) {
    for (const { title, t } of tests(suite)) {
      const id = title.split(' ')[0];
      if (!/^TC-/.test(id)) continue;
      const res = t.results[t.results.length - 1];
      const failed = res.status !== 'passed';
      if (onlyFailed && !failed) continue;
      const vid = (res.attachments || []).find((a) => a.name === 'video' && a.path);
      if (!vid || !fs.existsSync(vid.path)) { rows.push(`${id}\tNO-VIDEO`); continue; }
      const out = path.join(outDir, `${id}.gif`);
      const vf = 'fps=5,scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle';
      execFileSync('ffmpeg', ['-y', '-v', 'error', '-t', '40', '-i', vid.path, '-vf', vf, '-loop', '0', out]);
      // very short videos (API-only TCs of ~0.2 s) can make palettegen write an empty file -> retry once without the fps/palette filters (the fps filter yields 0 frames for a video shorter than 1 frame at 5 fps)
      if (!fs.existsSync(out) || fs.statSync(out).size === 0) {
        execFileSync('ffmpeg', ['-y', '-v', 'error', '-t', '40', '-i', vid.path, '-vsync', '0', '-vf', 'scale=800:-1:flags=lanczos', '-loop', '0', out]);
      }
      if (hasGifsicle) spawnSync('gifsicle', ['-O3', '--lossy=80', '-b', out]);
      const size = fs.statSync(out).size;
      n += 1; bytes += size;
      rows.push(`${id}\t${size}`);
    }
  }
}
console.log(rows.join('\n'));
console.log(`GIFS ${n} TOTAL_BYTES ${bytes} (${(bytes / 1048576).toFixed(1)} MiB) -> ${outDir}`);
