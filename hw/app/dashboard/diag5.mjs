import { chromium } from 'playwright'; import { installPrivacy } from './lib/privacy.mjs';
const b = await chromium.launch(); const ctx = await b.newContext({ viewport:{width:1280,height:720}, storageState: process.env.STATE });
await installPrivacy(ctx); const p = await ctx.newPage();
await p.goto('https://cloud.vast.ai/billing/', { waitUntil:'domcontentloaded', timeout:30000 }); await p.waitForTimeout(6000);
await p.mouse.wheel(0, 620); await p.waitForTimeout(1500); await p.screenshot({ path: process.env.SHOT });
console.log(await p.evaluate(() => document.body.innerText.includes('hw-40a-jfk4by')));
await b.close();
