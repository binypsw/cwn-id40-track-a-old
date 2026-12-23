import { chromium } from 'playwright'; import { installPrivacy } from './lib/privacy.mjs';
const b = await chromium.launch(); const ctx = await b.newContext({ viewport:{width:1280,height:720}, storageState: process.env.STATE });
await installPrivacy(ctx); const p = await ctx.newPage();
await p.goto('https://cloud.vast.ai/billing/', { waitUntil:'domcontentloaded', timeout:30000 }); await p.waitForTimeout(6000);
console.log(await p.evaluate(() => { const out=[]; for (const e of document.body.querySelectorAll('*')) { if(!/^\\\$\\d+\\.\\d\\d$/.test((e.textContent||'').trim())) continue; const r=e.getBoundingClientRect(); const own=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.nodeValue.length); out.push(e.tagName+'|fs='+getComputedStyle(e).fontSize+'|tc='+(e.textContent||'').length+'|ownTextNodes='+own.join(',')+'|cls='+(e.classList.contains('__pii')?'PII':'-')+'|ch='+e.children.length); } return out.join('\n'); }));
await b.close();

