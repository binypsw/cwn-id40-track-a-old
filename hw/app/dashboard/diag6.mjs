import { chromium } from 'playwright'; import { installPrivacy } from './lib/privacy.mjs';
const b = await chromium.launch(); const ctx = await b.newContext({ viewport:{width:1280,height:1800}, storageState: process.env.STATE });
await installPrivacy(ctx); const p = await ctx.newPage();
await p.goto('https://cloud.vast.ai/billing/', { waitUntil:'domcontentloaded', timeout:30000 }); await p.waitForTimeout(6000);
await p.getByText('Instance', { exact: true }).first().click().catch(()=>{}); await p.waitForTimeout(2500);
const txt = await p.evaluate(() => document.body.innerText);
console.log('label', txt.includes('hw-40a'), 'id', txt.includes('67364067'), 'len', txt.length);
console.log(txt.split('\n').filter(l=>/invoice|charge|date|instance|usage|ID/i.test(l)).slice(0,25).join(' | ').slice(0,900));
await p.screenshot({ path: process.env.SHOT }); await b.close();
