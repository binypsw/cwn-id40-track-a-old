// Privacy layer for every Vast.ai capture: blur email / balance / credit / API key BEFORE any screenshot or video frame.
// Defence in depth:  (1) a blurred band over the page header (selector independent)
//                    (2) text scan: email, long key-like strings, "balance|credit|api key" labels, $ amounts in header/side areas
//                    (3) fail closed: verifyPrivacy() throws if an email / key-like string is visible without a blur ancestor.
// Balance is heuristic (Vast's DOM can change) -> ALWAYS look at the first captured image yourself (see README).
export const PAGE_SCRIPT = `(() => {
  if (window.__piiInstalled) return; window.__piiInstalled = true;
  const BAND = ${'${BAND}'};
  const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}/;
  const KEY = /(?:[A-Fa-f0-9]{32,}|[A-Za-z0-9_\\-]{40,})/;
  const MONEY = /[$€£]\\s?-?\\d[\\d,]*(?:\\.\\d+)?|-?\\d[\\d,]*\\.\\d{2}\\s?(?:USD|credits?)/i;
  const RATE = /\\/\\s?(?:h|hr|hrs|hour|day|d|gb|tb)\\b|per\\s+(?:hour|day)/i;
  const LABEL = /balance|credit|api[ _-]?key|e-?mail|secret|access[ _-]?token/i;
  const css = document.createElement('style');
  css.textContent = '.__pii{filter:blur(9px)!important;user-select:none!important}' +
    '#__pii_band{position:fixed;left:0;top:0;width:100%;height:' + BAND + 'px;z-index:2147483646;backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);background:rgba(20,20,20,.35);pointer-events:none}' +
    'input[type=password],input[type=email],input[name*=key i],input[name*=token i],input[name*=email i]{filter:blur(9px)!important}';
  const mark = (el) => { if (el && el.classList && el.nodeType === 1) el.classList.add('__pii'); };
  const topArea = (el) => { const r = el.getBoundingClientRect(); return r.top < 90 || !!el.closest('header,nav,aside,[role=navigation],[class*=sidebar i],[class*=navbar i],[class*=header i],[class*=balance i],[class*=credit i],[class*=account i],[class*=user i]'); };
  const SKIP = /^(SCRIPT|STYLE|NOSCRIPT|HEAD|META|LINK)$/;
  // smallest elements whose textContent matches re (also catches an email split over several inline nodes)
  const smallest = (re) => { const out = []; for (const e of document.body.querySelectorAll('*')) {
    if (SKIP.test(e.tagName) || e.id === '__pii_band' || e.id === '__clk') continue;
    const t = e.textContent; if (!t || !re.test(t)) continue;
    let deeper = false; for (const c of e.children) { if (re.test(c.textContent || '')) { deeper = true; break; } }
    if (!deeper) out.push(e); } return out; };
  function scan() {
    if (!document.body) return;
    if (BAND > 0 && !document.getElementById('__pii_band')) { const b = document.createElement('div'); b.id = '__pii_band'; document.documentElement.appendChild(b); }
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) { try {
      const t = n.nodeValue; if (!t || t.length < 3) continue;
      const el = n.parentElement; if (!el || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName)) continue;
      if (LABEL.test(t)) {
        mark(el);
        // Free-standing "Balance: $x" style label: also blur its value next to it. Inside a TABLE only the cell itself is
        // blurred - never the whole row / the table that follows (that is the billing evidence: label, start, end, amount).
        if (!el.closest('table')) {
          const BIG = /^(TABLE|THEAD|TBODY|TR|UL|OL|FORM|SECTION|MAIN|ARTICLE|BODY)$/;
          const p = el.parentElement;
          if (p && !BIG.test(p.tagName) && (p.innerText || '').length < 90) { mark(p); for (const s of p.children) if (!BIG.test(s.tagName)) mark(s); }
          const ns = el.nextElementSibling;
          if (ns && !BIG.test(ns.tagName) && (ns.innerText || '').length < 60) mark(ns);
        }
        continue;
      }
      if (MONEY.test(t) && !RATE.test(t) && !RATE.test(el.parentElement ? el.parentElement.innerText.slice(0, 80) : '') && topArea(el)) mark(el);
      // big standalone amount (e.g. the account balance headline): blur wherever it is; small table amounts (billing evidence) stay readable
      if (/^\\s*[$€£]\\s?-?\\d[\\d,]*(?:\\.\\d+)?\\s*$/.test(el.textContent || '') && parseFloat(getComputedStyle(el).fontSize) >= 22) mark(el);
    } catch (e) {} }
    for (const re of [EMAIL, KEY]) for (const e of smallest(re)) mark(e);
    for (const i of document.querySelectorAll('input,textarea')) { if (EMAIL.test(i.value || '') || KEY.test(i.value || '')) mark(i); }
  }
  let q = 0; const sched = () => { if (q) return; q = setTimeout(() => { q = 0; try { scan(); } catch (e) {} }, 60); };
  const boot = () => { (document.head || document.documentElement).appendChild(css); scan(); new MutationObserver(sched).observe(document.documentElement, { subtree: true, childList: true, characterData: true }); setInterval(scan, 800); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.__piiFindLeaks = () => {
    const leaks = { email: 0, key: 0 };
    const blurred = (el) => { for (let e = el; e; e = e.parentElement) { if (e.classList && e.classList.contains('__pii')) return true; } return false; };
    for (const e of smallest(EMAIL)) if (!blurred(e)) leaks.email++;
    for (const e of smallest(KEY)) if (!blurred(e)) leaks.key++;
    for (const i of document.querySelectorAll('input,textarea')) { if ((EMAIL.test(i.value || '') || KEY.test(i.value || '')) && !blurred(i)) leaks.email++; }
    return leaks;
  };
})();`;

/** Install on a BrowserContext: runs before the page's own scripts on every navigation/frame. */
export async function installPrivacy(context, { band = Number(process.env.PRIVACY_BAND ?? 72) } = {}) {
  await context.addInitScript({ content: PAGE_SCRIPT.replace('${BAND}', String(band)) });
}

/** Throws (fail closed) if anything email/key-like is visible un-blurred. Returns counts only - never the text. */
export async function verifyPrivacy(page, label = 'page') {
  await page.waitForTimeout(1100); // let the 400 ms scan + MutationObserver settle
  const leaks = await page.evaluate(() => (window.__piiFindLeaks ? window.__piiFindLeaks() : { email: -1, key: -1 }));
  if (leaks.email !== 0 || leaks.key !== 0) {
    throw new Error(`privacy check failed on ${label}: un-blurred email=${leaks.email} key=${leaks.key} (frame NOT saved)`);
  }
}

/** Corner overlay for the backcheck video: UTC clock (with seconds) + nonce. */
export async function installClockOverlay(context, nonce) {
  const js = `(() => { const boot = () => { if (document.getElementById('__clk')) return; const d = document.createElement('div'); d.id = '__clk';
    d.style.cssText = 'position:fixed;right:8px;bottom:8px;z-index:2147483647;background:#000c;color:#7CFC8A;font:600 15px/1.3 ui-monospace,Consolas,monospace;padding:6px 10px;border-radius:6px;pointer-events:none;text-align:right';
    document.documentElement.appendChild(d); const tick = () => { d.textContent = new Date().toISOString().replace('T',' ').slice(0,19) + ' UTC\\nnonce ' + ${JSON.stringify(nonce)}; d.style.whiteSpace='pre'; }; tick(); setInterval(tick, 200); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot(); })();`;
  await context.addInitScript({ content: js });
}
