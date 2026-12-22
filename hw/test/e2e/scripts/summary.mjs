// Print one line per TC from the json reporter files:  id<TAB>status<TAB>seconds<TAB>first error line
import fs from 'node:fs';
const files = (process.env.RESULTS_JSON || '/app/out/results.json').split(',').filter((f) => fs.existsSync(f));
function* tests(suite) {
  for (const s of suite.specs || []) for (const t of s.tests || []) yield { title: s.title, t };
  for (const sub of suite.suites || []) yield* tests(sub);
}
const out = [];
let pass = 0, fail = 0;
for (const f of files) {
  const json = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const suite of json.suites) for (const { title, t } of tests(suite)) {
    const r = t.results[t.results.length - 1];
    const ok = r.status === 'passed';
    ok ? (pass += 1) : (fail += 1);
    const err = (r.error?.message || '').replace(/\u001b\[[0-9;]*m/g, '').split('\n').filter(Boolean).slice(0, 3).join(' | ').slice(0, 400);
    out.push(`${title.split(' ')[0]}\t${ok ? 'PASS' : 'FAIL'}\t${(r.duration / 1000).toFixed(1)}\t${title.replace(/^\S+\s/, '')}\t${err}`);
  }
}
console.log(out.join('\n'));
console.log(`TOTAL ${pass + fail} PASS ${pass} FAIL ${fail}`);
