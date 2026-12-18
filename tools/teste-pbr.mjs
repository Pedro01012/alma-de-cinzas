// Após o build, execute node tools/teste-pbr.mjs. Acesso local como no Electron.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium }=createRequire(import.meta.url)('playwright');
const navegador=await chromium.launch({args:['--allow-file-access-from-files','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const pagina=await navegador.newPage({offline:true,viewport:{width:512,height:288}});
  const erros=[],arquivos=new Set();
  pagina.on('pageerror',e=>erros.push(e.message));
  pagina.on('console',m=>{ if(m.type()==='error')erros.push(m.text()); });
  pagina.on('requestfailed',r=>erros.push(r.url()));
  pagina.on('request',r=>{
    if(!r.url().startsWith('file:'))erros.push(r.url());
    if(r.url().includes('/texturas/'))arquivos.add(r.url().split('/texturas/')[1]);
  });
  // Controlar o instante do primeiro quadro, mesmo no renderizador por software.
  await pagina.addInitScript(()=>{
    const pedir=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=cb=>cb.name==='frame'?0:pedir(cb);
  });
  await pagina.goto(new URL('../game/index.html?dev=1',import.meta.url).href,{waitUntil:'domcontentloaded',timeout:90000});
  await pagina.waitForFunction(()=>window.__ready,null,{timeout:90000});
  const res=await pagina.evaluate(async()=>{
    const {G}=__dev, mundo=G.world, pbr=mundo.pbr;
    await pbr.pronto;
    if(pbr.falha)throw pbr.falha;
    const nomes=[...pbr.nomes];
    const folhas=mundo.flora.folhas;
    const texturas=new Set(pbr.lotes);
    for(const mat of [folhas.mat,folhas.agulhas,folhas.capim,folhas.flores]) {
      if(!mat.alphaTest||!mat.normalMap||mat.aoMap!==mat.roughnessMap)throw new Error('Cartão sem canais PBR');
      for(const t of [mat.map,mat.normalMap,mat.aoMap])texturas.add(t);
    }
    let descartes=0;
    for(const t of texturas)t.addEventListener('dispose',()=>descartes++);
    __dev.ground(414,460,1.7,448,440,4);
    __dev.prep();
    mundo.update(0,G.camera.position);
    G.light.follow(G.camera.position);
    G.composer.render(0);
    const gl=G.renderer.getContext();
    gl.finish();
    const erro=gl.getError(), total=texturas.size;
    mundo.dispose();
    if(pbr.ativas||pbr.lotes.length)throw new Error('Conjunto ativo após o descarte');
    // Outro reino sem catálogo de Valdoria não deve iniciar as mesmas cargas.
    G.settings.quality='baixo';
    const baixo=new mundo.constructor(mundo.def);
    baixo.preload(-79,719);
    await baixo.pbr.pronto;
    if(baixo.pbr.falha)throw baixo.pbr.falha;
    if(baixo.pbr.nomes.size!==11||baixo.flora.folhas)throw new Error('Cartões no modo baixo');
    baixo.dispose();
    const outro=new mundo.constructor({...mundo.def,id:'teste',chunkProps:null});
    if(outro.pbr)throw new Error('Texturas do reino anterior reaproveitadas por engano');
    outro.dispose();
    return {nomes,descartes,total,erro};
  });
  assert.deepEqual(erros,[]);
  assert.equal(res.erro,0);
  assert.equal(res.total,18);
  assert.equal(res.descartes,res.total);
  assert.equal(arquivos.size,45);
  assert.equal(res.nomes.length,15);
  for(const f of arquivos)assert(res.nomes.includes(f.split('/')[0]),f);
  console.log('Valdoria offline com 15 materiais, 45 arquivos, 18 texturas liberadas e zero erros WebGL. Modo baixo com 11 materiais, sem cartões.');
} finally {await navegador.close();}
