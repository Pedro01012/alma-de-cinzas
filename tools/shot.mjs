// uso: node tools/shot.mjs <out.png> <js-prep> [esperaMs] [w] [h]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [,, out, js = '', wait = '2500', W = '1280', H = '720', url = 'http://localhost:8123/index.html'] = process.argv;
const browser = await chromium.launch({ args: [...(url.startsWith('file:')?['--allow-file-access-from-files']:[]), '--use-angle=swiftshader','--use-gl=angle','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl','--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: +W, height: +H }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', m => { const t = m.text(); if (!/GPU stall|GL Driver|ReadPixels/.test(t)) logs.push(`[${m.type()}] ${t}`); });
page.on('pageerror', e => logs.push(`[pageerror] ${e.message}\n${(e.stack||'').split('\n').slice(0,5).join('\n')}`));
await page.goto(url, { waitUntil: 'domcontentloaded' });   // o evento load espera as texturas PBR, que chegam aos poucos com o jogo já rodando; __ready basta
await page.waitForFunction(() => window.__ready, null, { timeout: 60000 }).catch(() => logs.push('[timeout] __ready'));
if (js) { try { const r = await page.evaluate(js); if (r !== undefined) logs.push('[eval] ' + JSON.stringify(r)); } catch (e) { logs.push('[evalerr] ' + e.message); } }
await page.waitForTimeout(+wait);
await page.screenshot({ path: out });
console.log(logs.slice(-30).join('\n'));
await browser.close();
