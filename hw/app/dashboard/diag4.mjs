import { chromium } from 'playwright';
const b = await chromium.launch(); const ctx = await b.newContext({ viewport:{width:1280,height:720}, storageState: process.env.STATE });
const p = await ctx.newPage(); await p.goto('https://cloud.vast.ai/billing/', { waitUntil:'domcontentloaded', timeout:30000 }); await p.waitForTimeout(6000);
console.log(await p.evaluate(() => { const out=[]; for (const e of document.body.querySelectorAll('*')) { const t=(e.textContent||''); if(!/\d/.test(t) || t.length>12) continue; const fs=parseFloat(getComputedStyle(e).fontSize); if(fs<20) continue; out.push(e.tagName+' fs='+fs+' len='+t.length+' ch='+e.children.length+' ('+t.replace(/\d/g,'9')+')'); } return out.join('\n'); }));
await b.close();
