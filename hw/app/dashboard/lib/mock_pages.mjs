// Rehearsal only (--mock): fake Vast.ai pages WITH fake PII (to prove the blur) + a tiny fake "our web app" for the GPU scenes.
const FAKE_EMAIL = 'demo.person@example.com';
const FAKE_KEY = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90';
const css = `body{margin:0;font:14px system-ui,Arial;background:#f4f6fa;color:#1c2333}
.top{display:flex;gap:24px;align-items:center;height:56px;padding:0 20px;background:#fff;border-bottom:1px solid #d9deea}
.top .sp{margin-left:auto}.side{position:absolute;left:0;top:56px;bottom:0;width:150px;background:#eef1f8;padding:14px;font-size:13px}
.main{margin-left:170px;padding:24px 24px}table{border-collapse:collapse;width:100%;background:#fff}th,td{border:1px solid #d9deea;padding:8px 10px;text-align:left}th{background:#f0f3fa}
.pill{background:#e0f2e9;color:#146c43;padding:2px 8px;border-radius:10px}`;
const shell = (title, main, extra = '') => `<!doctype html><meta charset=utf-8><title>${title}</title><style>${css}</style>
<div class="top"><b>vast.ai (FAKE)</b><span>Instances</span><span>Billing</span><span>Account</span>
<span class="sp navbar-user">${FAKE_EMAIL}</span><span class="credit-box">Credit: $123.45</span></div>
<div class="side"><div>Menu</div><div>Account</div><div style="margin-top:20px">Balance<br><b>$123.45</b></div><div style="margin-top:20px">API Key<br><code>${FAKE_KEY}</code></div></div>
<div class="main">${main}</div>${extra}`;

export function mockRoutes({ cfg, port }) {
  const t0 = Date.now();
  let down = false;
  const html = (res, body) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(body); return true; };
  const json = (res, o) => { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); return true; };
  const items = [];
  const status = (it) => { const a = (Date.now() - it.t) / 1000; return a < 1 ? 'QUEUED' : a < 3 ? 'PROCESSING' : 'OK'; };
  const stamp = () => `<div data-testid="build-stamp" style="position:fixed;left:0;right:0;bottom:0;background:#111;color:#7cfc8a;padding:6px 12px;font:13px monospace">${cfg.tag} · AI_MODE=gpu · commit abc1234 · vast 1234567 · <span id=u></span> UTC</div><script>setInterval(()=>u.textContent=new Date().toISOString().slice(0,19).replace('T',' '),200)</script>`;
  const nav = '<p><a href=/mock/web/submit>submit</a> <a href=/mock/web/results>results</a> <a href=/mock/web/telemetry>telemetry</a></p>';
  return (req, res, u) => {
    const p = u.pathname;
    if (p === '/mock/vast') return html(res, shell('Instances', `<h2>Instances</h2><table><tr><th>Label</th><th>GPUs</th><th>Status</th><th>Uptime</th><th>$/hr</th><th>Total spent</th></tr>
      <tr><td>${cfg.tag}</td><td>2x RTX 4090</td><td><span class=pill>running</span></td><td>00:${String(12 + Math.floor((Date.now() - t0) / 60000)).padStart(2, '0')}:34</td><td>$0.784/hr</td><td>$0.16</td></tr></table>`));
    if (p === '/mock/vast-billing') return html(res, shell('Billing', `<h2>Billing</h2><p>Current balance: <b>$123.45</b></p><table><tr><th>Instance</th><th>Label</th><th>Start (UTC)</th><th>End (UTC)</th><th>Amount</th></tr>
      <tr><td>1234567</td><td>${cfg.tag}</td><td>2026-12-22 08:00</td><td>2026-12-22 09:30</td><td>$1.18</td></tr></table>`));
    if (p === '/mock/vast-empty') return html(res, shell('Instances', `<h2>Instances</h2><table><tr><th>Label</th><th>GPUs</th><th>Status</th></tr></table><p>No instances.</p>`));
    if (p === '/mock/vast-nopii') return html(res, '<!doctype html><title>x</title><body>plain</body>');
    if (p === '/mock/vast-split') return html(res, shell('Instances', '<p>contact: <span>zed.q</span><b>@</b><i>example.org</i></p>')); // email split over inline nodes
    // --- fake web app
    if (p === '/mock/web/' || p === '/mock/web') return html(res, `<h1>${cfg.title}</h1>${nav}${stamp()}`);
    if (p === '/mock/web/login') return html(res, `<h1>login</h1>${nav}<input data-testid=login-username><input data-testid=login-password type=password><button data-testid=login-submit onclick="location='/mock/web/submit'">login</button>${stamp()}`);
    if (p === '/mock/web/submit') return html(res, `<h1>submit</h1>${nav}<input data-testid=submit-files type=file multiple><textarea data-testid=submit-text rows=6></textarea><label><input type=checkbox data-testid=submit-urgent>urgent</label>
      <button data-testid=submit-send onclick="fetch('/mock/web/api/submit',{method:'POST',body:JSON.stringify({n:(document.querySelector('[data-testid=submit-text]').value.trim().split('\\n').filter(Boolean).length)||document.querySelector('[data-testid=submit-files]').files.length})}).then(()=>location='/mock/web/results')">send</button>${stamp()}`);
    if (p === '/mock/web/api/submit') { let b = ''; req.on('data', (d) => (b += d)); req.on('end', () => { const n = JSON.parse(b || '{}').n || 1; for (let i = 0; i < n; i++) items.push({ t: Date.now() + i * 300 }); json(res, { ok: true }); }); return true; }
    if (p === '/mock/web/api/results') return json(res, items.map((it, i) => ({ i: i + 1, s: status(it) })));
    if (p === '/mock/web/results') return html(res, `<h1>results</h1>${nav}<table id=t></table><script>async function f(){const r=await (await fetch('/mock/web/api/results')).json();t.innerHTML=r.map(x=>'<tr data-testid=result-row data-item='+x.i+' data-status='+x.s+'><td>'+x.i+'</td><td>'+x.s+'</td></tr>').join('')}setInterval(f,500);f()</script>${stamp()}`);
    if (p === '/mock/web/api/down') { down = u.searchParams.get('v') === '1'; return json(res, { down }); }
    if (p === '/mock/web/api/telemetry') { const s = (Date.now() - t0) / 1000; return json(res, [{ u: '127.0.0.1:8201', state: 'up', count: Math.floor(s * 7) }, { u: '127.0.0.1:8202', state: down ? 'down' : 'up', count: Math.floor(down ? 100 : s * 7) }]); }
    if (p === '/mock/web/telemetry') return html(res, `<h1>telemetry</h1>${nav}<div id=r></div><script>async function f(){const r=await (await fetch('/mock/web/api/telemetry')).json();document.getElementById('r').innerHTML=r.map(x=>'<div data-testid=upstream-row data-upstream='+x.u+' data-state='+x.state+' data-count='+x.count+' style="font-size:22px;margin:8px">'+x.u+' · '+x.state+' · count '+x.count+'</div>').join('')}setInterval(f,500);f()</script>${stamp()}`);
    return false;
  };
}
