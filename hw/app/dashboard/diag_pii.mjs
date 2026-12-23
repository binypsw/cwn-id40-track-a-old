import fs from 'node:fs'; import { chromium } from 'playwright'; import { installPrivacy } from './lib/privacy.mjs';
const b = await chromium.launch(); const ctx = await b.newContext({ viewport:{width:1280,height:720}, storageState: process.env.STATE });
await installPrivacy(ctx); const p = await ctx.newPage();
await p.goto('https://cloud.vast.ai/billing/', { waitUntil:'domcontentloaded', timeout:30000 }); await p.waitForTimeout(6000);
console.log(await p.evaluate(() => {
  const EMAIL=/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/; const out=[];
  for (const e of document.body.querySelectorAll('*')) { if(/^(SCRIPT|STYLE|NOSCRIPT)$/.test(e.tagName)) continue; const t=e.textContent; if(!t||!EMAIL.test(t)) continue; let d=false; for(const c of e.children) if(EMAIL.test(c.textContent||'')){d=true;break;} if(d) continue;
    const r=e.getBoundingClientRect(); let bl=false; for(let x=e;x;x=x.parentElement) if(x.classList&&x.classList.contains('__pii')) bl=true;
    const path=[]; for(let x=e;x&&path.length<5;x=x.parentElement) path.push(x.tagName+(x.id?'#'+x.id:'')+(x.className&&typeof x.className==='string'?'.'+x.className.split(' ').slice(0,2).join('.'):''));
    out.push({blurred:bl,tag:e.tagName,w:Math.round(r.width),h:Math.round(r.height),top:Math.round(r.top),left:Math.round(r.left),vis:getComputedStyle(e).visibility+'/'+getComputedStyle(e).display,path:path.join(' < '),len:t.length}); }
  return JSON.stringify(out,null,1); }));
await p.screenshot({ path: process.env.SHOT }); await b.close();
