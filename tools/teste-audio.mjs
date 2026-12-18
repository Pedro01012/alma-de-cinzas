// Após npm run build, execute node tools/teste-audio.mjs com o Playwright de tools/shot.mjs.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args:['--allow-file-access-from-files','--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
try {
  const page = await browser.newPage({ offline:true, viewport:{ width:480, height:270 } });
  const erros = [];
  page.on('pageerror', e => erros.push(e.message));
  page.on('request', r => { if (!r.url().startsWith('file:')) erros.push(r.url()); });
  await page.addInitScript(() => {
    const agendar=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=cb=>agendar(t=>{
      if(window.__dev) __dev.G.composer.render=()=>{};
      cb(t);
    });
    window.ciclos = [];
    window.AudioContext = class extends AudioContext {
      createBufferSource() {
        const fonte = super.createBufferSource();
        const iniciar = fonte.start.bind(fonte);
        fonte.start = (...args) => {
          if (fonte.loop) {
            const v = fonte.buffer.getChannelData(0), inicio = Math.round(fonte.loopStart*fonte.buffer.sampleRate);
            let pico=0, salto=0;
            for (let i=inicio; i<v.length; i++) {
              pico = Math.max(pico, Math.abs(v[i]));
              salto = Math.max(salto, Math.abs(v[i]-v[i-1]));
            }
            ciclos.push({ pico, salto, emenda:Math.abs(v[inicio]-v[v.length-1]) });
          }
          iniciar(...args);
        };
        return fonte;
      }
    };
  });
  await page.goto(new URL('../game/index.html', import.meta.url).href,{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(() => window.__ready);
  await page.evaluate(() => {
    // A imagem já foi carregada. Não disputar CPU com o GL por software durante as medições.
    __dev.G.composer.render = () => {};
    if (ciclos.length) throw new Error('Música antes do primeiro clique');
  });
  await page.getByRole('menuitem',{name:'Campo de treino'}).click();
  // O próprio botão de início abre o contexto e toca o tema do reino.
  await page.waitForFunction(() => __dev.G.mode==='play' && ciclos.length===1);
  assert(await page.evaluate(() => __dev.G.audio.initAudio()));
  const temas = ['valdoria','menu','feeria','subterra','cinzentas','abismo','elisia','combate','aveline',
    'gorthak','aelindra','grimbolt','valerian','cerbero','belzamor'];
  for (const [i,id] of temas.entries()) {
    assert(await page.evaluate(id => __dev.G.audio.music(id) && __dev.G.audio.music(id), id));
    await page.waitForFunction(n => ciclos.length >= n, i+1, { timeout:12000 });
  }
  const ciclos = await page.evaluate(() => window.ciclos);
  assert.equal(ciclos.length, temas.length);
  for (const [i,c] of ciclos.entries()) {
    assert(c.pico > 0.01 && c.pico < 1 && c.emenda <= c.salto, temas[i]);
  }
  const efeitos = await page.evaluate(() => {
    const a = __dev.G.audio;
    a.music(null);
    a.setVolumes({ volume:0.8, music:0.55, sfx:0 });
    if (a.sfx('passo')) return false;
    a.setVolumes(0.8,0.55,0.7);
    return !a.music('inexistente') && !a.sfx('inexistente') && !a.sfx('memoria',{ verso:13 }) &&
      ['ataque','esquiva','bloqueio','dano','cura','selecao','confirmar','voltar','andorinha','mergulho','folhas','vento','agua','insetos','coruja',
       'fogo','gelo','raio','sombra','luz','impacto','passo'].every(id => a.sfx(id)) &&
      a.sfx('chefe',{id:'aelindra'}) && a.sfx('memoria',{verso:12});
  });
  assert(efeitos);
  assert.deepEqual(erros, []);
  console.log('Áudio local no build. Verificadas 15 faixas, 24 efeitos e as funções expostas em G.audio.');
} finally {
  await browser.close();
}
