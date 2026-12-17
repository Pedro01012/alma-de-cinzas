// Depois de npm run build. O teste controla o tempo de simulação e usa a entrada do jogador.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const navegador=await chromium.launch({args:['--allow-file-access-from-files','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const pagina=await navegador.newPage({offline:true,viewport:{width:480,height:270}});
  const erros=[];
  pagina.on('pageerror',e=>erros.push(e.message));
  pagina.on('requestfailed',r=>erros.push(r.url()));
  pagina.on('request',r=>{if(!r.url().startsWith('file:'))erros.push(r.url());});
  pagina.on('console',m=>{if(m.type()==='error')erros.push(m.text());});
  await pagina.addInitScript(()=>{
    const pedir=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=cb=>cb.name==='frame'?0:pedir(cb);
  });
  await pagina.goto(new URL('../game/index.html?start=1',import.meta.url).href);
  const resultado=await pagina.evaluate(async()=>{
    const {G,run}=__dev, jogador=G.player;
    function conferir(ok,etapa){if(!ok)throw new Error(etapa);}
    await G.world.pbr.pronto;
    const velhos=[...G.enemies],origem=JSON.stringify(jogador.spawn);
    jogador.hp=73;
    const arma=jogador.weaponId;
    run(.12,{keys:['KeyE']});
    conferir(!G.portais.emCurso,'Ativou fora do círculo');
    async function atravessar(x,z,destino) {
      const antes=G.world;
      antes.preload(x,z);
      jogador.teleport(x,z);
      run(.05);
      conferir(!G.portais.aviso.hidden,'Sem indicação de travessia');
      run(.58,{keys:['KeyE']});
      conferir(G.world.id===destino,'Destino incorreto');
      conferir(!antes.pbr.ativas && !antes.pbr.lotes.length && !antes.group.parent,'Reino retido');
      await G.world.pbr.pronto;
      if(G.world.pbr.falha)throw G.world.pbr.falha;
      run(.82);
      conferir(!G.portais.emCurso && !G.grade.uFade.value && G.portais.aviso.hidden,'Travessia pendente');
      conferir(jogador.grounded && jogador.hp===73 && jogador.weaponId===arma,'Perda de estado');
    }
    await atravessar(-830,150,'feeria');
    const nomes=[...G.world.pbr.nomes];
    conferir(G.light.cur===G.world.def.atmoFixed && !G.enemies.length && velhos.every(e=>!e.rig.root.parent),'Vazamento de Valdoria');
    conferir(jogador.spawn.z===97,'Renascimento fora de Feéria');
    run(.6,{keys:['KeyW']});
    conferir(jogador.pos.z<96,'Saída do arco bloqueada');
    await atravessar(0,104,'valdoria');
    conferir(G.combat.ents===G.enemies && G.enemies.length===velhos.length &&
      velhos.every(e=>G.enemies.includes(e)&&e.rig.root.parent===G.scene),'Guarnição alterada');
    conferir(JSON.stringify(jogador.spawn)===origem && G.world.pbr.nomes.has('pedra_muro'),'Retorno incompleto');
    return {nomes};
  });
  assert.deepEqual(erros,[]);
  assert.deepEqual(resultado.nomes.sort(),['chao_floresta','flores','folhas_feeria','musgo','rocha_musgo','samambaia']);
  console.log('Ida e volta por E, seis materiais em Feéria, descarte, movimento, luz, vida, arma, renascimento e soldados verificados.');
} finally {await navegador.close();}
