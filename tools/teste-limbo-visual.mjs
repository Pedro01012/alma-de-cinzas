// Valida a troca da lógica com os materiais, a mesa e o espelho reais do jogo.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const nav=await chromium.launch({args:['--allow-file-access-from-files','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
try{
  const erros=[];
  const pag=await nav.newPage({offline:true,viewport:{width:540,height:304}});
  pag.on('pageerror',e=>erros.push(e.message));
  pag.on('console',m=>{if(m.type()==='error')erros.push(m.text());});
  pag.on('request',r=>{if(!r.url().startsWith('file:'))erros.push(r.url());});
  await pag.addInitScript(()=>{
    const pedir=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=f=>f.name==='frame'?0:pedir(f);
  });
  await pag.goto(new URL('../game/index.html?dev=1',import.meta.url).href,{waitUntil:'domcontentloaded'});
  await pag.waitForFunction(()=>window.__ready,null,{timeout:90000});
  const dados=await pag.evaluate(async()=>{
    const {G,logica}=__dev;
    await G.world.pbr.pronto;
    __dev.start();__dev.freeze();
    logica.mudarReino('limbo',logica.REINOS.limbo.spawns.chegada);
    const w=G.world, lista=w.ambiente.focos;
    const luzes=lista.length, lanterna=!!G.lugares.objetosDe('mesa')?.lanterna;
    const a=G.sky.uniforms.uVeu.value;
    w.update(.016,G.player.pos);
    for(let i=0;i<10;i++){__dev.run(.1,{keys:['KeyW']});w.update(.1,G.camera.position);}
    const passos=w.water.passos.filter(p=>p.w>0 && w.water.mat.uniforms.uTime.value-p.z<2.35).length;
    const z=G.player.pos.z,y=G.player.pos.y;
    G.composer.render(.016);
    const erro=G.renderer.getContext().getError();
    G.player.teleport(0,10,0);
    w.update(.016,G.player.pos);
    const antigos=w.water.passos.filter(p=>p.w>0).length;
    logica.mudarReino('valdoria',{x:-60,z:520,yaw:0});
    await G.world.pbr.pronto;
    return {a,luzes,lanterna,passos,z,y,erro,antigos,resto:lista.length,ceu:G.sky.uniforms.uVeu.value,
      reino:G.world.id,recursos:G.world.pbr.nomes.size};
  });
  assert.deepEqual(erros,[]);
  assert(dados.a>0 && dados.luzes===1 && dados.lanterna && dados.passos>0 && dados.z<39.35,JSON.stringify(dados));
  assert(dados.erro===0 && dados.antigos===0 && dados.resto===0 && dados.ceu===0);
  assert(dados.reino==='valdoria' && dados.recursos===15);
  console.log('Limbo offline, passos na água, Lanterna, descarte e retorno a Valdoria conferidos.');
}finally{await nav.close();}
