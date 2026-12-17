// Confere uma expressão no jogo de verdade (Chromium sem GPU) e diz OK ou FALHOU.
// uso: node tools/verifica.mjs "<js>" [esperaMs] [url]
//   <js>      expressão avaliada no navegador depois de window.__ready; aceita `await` e usa __dev (ARQUITETURA §8)
//   esperaMs  tempo extra antes de ler os erros (padrão 300)
// Imprime `OK <json>` se o resultado for verdadeiro e não tiver `ok: false`; senão `FALHOU <json>` (e sai com 1).
// Também imprime console.error e pageerror; qualquer pageerror faz sair com 1.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const [,, js = 'true', esperaMs = '300', url = 'http://localhost:8123/index.html'] = process.argv;
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 });
const erros = [];
let paginaComErro = false;
page.on('console', (m) => {
  const t = m.text();
  if (m.type() === 'error' && !/GPU stall|GL Driver|ReadPixels|Failed to load resource/.test(t)) erros.push(`[console.error] ${t}`);
});
page.on('pageerror', (e) => {
  paginaComErro = true;
  erros.push(`[pageerror] ${e.message}\n${(e.stack || '').split('\n').slice(0, 5).join('\n')}`);
});

let saida = 1;
try {
  await page.goto(url, { waitUntil: 'domcontentloaded' });   // o evento load espera as texturas PBR; __ready basta
  await page.waitForFunction(() => window.__ready, null, { timeout: 60000 });
  // `await` na expressão: embrulha numa função assíncrona dentro da página
  const r = await page.evaluate(async (codigo) => {
    const fn = new (Object.getPrototypeOf(async function () {}).constructor)(`return (${codigo});`);
    return await fn();
  }, js);
  await page.waitForTimeout(+esperaMs);
  const json = JSON.stringify(r === undefined ? null : r);
  const verdadeiro = !!r && !(typeof r === 'object' && r.ok === false);
  console.log(`${verdadeiro && !paginaComErro ? 'OK' : 'FALHOU'} ${json}`);
  saida = verdadeiro && !paginaComErro ? 0 : 1;
} catch (e) {
  console.log(`FALHOU ${JSON.stringify({ erro: String(e && e.message || e) })}`);
  saida = 1;
}
if (erros.length) console.log(erros.slice(-20).join('\n'));
await browser.close();
process.exit(saida);
