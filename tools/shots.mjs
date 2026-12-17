// Vários passos de teste numa única sessão do jogo, com uma captura depois de cada um, montados numa folha de contato.
// uso: node tools/shots.mjs <saida.png> <colunas> <largura> <altura> <js1> [js2 ...]   (URL: variável de ambiente URL; padrão http://localhost:8123/index.html?start=1)
// Cada argumento js é executado na página (pode devolver um valor, que é impresso) e a tela é capturada em seguida.
// Dica: o primeiro passo costuma ser "__dev.start(), __dev.freeze(true)"; depois use __dev.run(segundos, { keys, mouse, look, keep }).
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [,, out, cols = '3', W = '640', H = '360', ...steps] = process.argv;
const url = process.env.URL || 'http://localhost:8123/index.html?start=1';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: +W, height: +H }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => { const t = m.text(); if (!/GPU stall|GL Driver|ReadPixels/.test(t)) logs.push(`[${m.type()}] ${t}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${(e.stack || '').split('\n').slice(0, 5).join('\n')}`));
await page.goto(url, { waitUntil: 'domcontentloaded' });   // o evento load espera as texturas PBR, que chegam aos poucos com o jogo já rodando; __ready basta
await page.waitForFunction(() => window.__ready, null, { timeout: 90000 }).catch(() => logs.push('[timeout] __ready'));
const shots = [];
for (let i = 0; i < steps.length; i++) {
  try {
    const r = await page.evaluate(steps[i]);
    if (r !== undefined) logs.push(`[${i + 1}] ` + JSON.stringify(r));
  } catch (e) { logs.push(`[${i + 1} erro] ${e.message}`); }
  await page.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))));
  shots.push((await page.screenshot()).toString('base64'));
}
// monta a grade no próprio navegador
const c = Math.max(1, +cols), rows = Math.ceil(shots.length / c);
const sheet = await browser.newPage({ viewport: { width: +W * c, height: +H * rows }, deviceScaleFactor: 1 });
await sheet.setContent(`<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(${c},${W}px)">${shots.map((s, i) => `<div style="position:relative"><img src="data:image/png;base64,${s}" style="display:block"><span style="position:absolute;left:6px;top:4px;color:#fff;font:bold 13px monospace;text-shadow:0 0 3px #000,0 0 3px #000">${i + 1}</span></div>`).join('')}</body>`);
await sheet.waitForTimeout(300);
await sheet.screenshot({ path: out });
console.log(logs.slice(-40).join('\n'));
await browser.close();
