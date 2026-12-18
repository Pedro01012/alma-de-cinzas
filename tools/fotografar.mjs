// Fotografias do projeto para divulgação. Não injeta modelos nem altera a IA na versão distribuída.
// Uso: node tools/fotografar.mjs moradores salto revoada ocaso
import { build } from 'esbuild';
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { resolve, basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const fotos={
  rosto:{limbo:true,cam:[-.24,-2.03,1.99,.04,-3.5,1.953],fov:28,elenco:[['morte',0,-3.5,0,'falar',.3]]},
  elmo:{cam:[-79.74,709.62,1.674,-80,708,1.63],sol:1.01,fov:35,heroi:[-80,708,-.33]},
  armadura:{cam:[-78.25,711.8,1.18,-80,708,1.09],sol:1.08,fov:34,heroi:[-80,708,.04]},
  serra:{cam:[-103,521,2.12,109,319,58],sol:2.64,fov:48,paisagem:true,absoluta:true},
  cinzas:{cam:[-76.52,713.2,1.12,-78,709,1.02],sol:3.39,fov:34,paisagem:true,sombra:[-78,709]},
  limbo:{limbo:true,passos:true,cam:[1.2,15.7,1.57,0,0,1.69],heroi:[2.1,10.7,Math.PI],fov:48,paisagem:true},
  pacto:{limbo:true,cam:[-1.66,4.15,1.59,0,-.8,1.07],fov:40,paisagem:true,elenco:[['morte',0,-3.5,0,'parado',.4]]},
  ampulheta:{limbo:true,cam:[-1.07,-.17,1.78,0,-3.5,1.52],fov:35,elenco:[['morte',0,-3.5,0,'falar',.3]]},
  mapa:{carta:[-48,70,.501],paisagem:true},
  vila:{carta:[-80,665,10.8],paisagem:true},
  cidadela:{carta:[480,420,10.8],paisagem:true},
  canais:{cam:[-719,-657,.58,-700,-631,7.48],sol:3.35,fov:56,absoluta:true},
  pantano:{cam:[-700,-685,1.94,-700,-640,7.4],sol:3.25,fov:47,paisagem:true,heroi:[-700.59,-678,0]},
  rosacea:{cam:[-698.7,-652,1.24,-700,-629,9.48],sol:2.78,fov:58},
  ruinas:{cam:[-728,-658,3.68,-700,-638,6.65],sol:2.54,fov:48,paisagem:true,absoluta:true},
  fungos:{cam:[-743.97,198.55,.48,-745.93,197.36,.36],sol:2.03,fov:44,paisagem:true},
  folhedo:{cam:[-732.55,189.63,.78,-736.15,186.25,.55],sol:.92,fov:56,paisagem:true},
  mata:{cam:[-700,210,1.11,-732,195,3.35],sol:.38,fov:61,paisagem:true,heroi:[-705,207.4,4.28]},
  mataBaixo:{cam:[-741,194,.94,-747,190,3.39],sol:2.62,fov:62,paisagem:true,qualidade:'baixo'},
  carvalhos:{cam:[-741,194,.94,-747,190,3.39],sol:2.62,fov:62,paisagem:true},
  clareira:{cam:[-289,-220,2.21,-300,-253,8.2],sol:2.61,fov:50,paisagem:true,heroi:[-289.75,-226,3.56]},
  abrigo:{cam:[-299,-244,1.54,-307,-252,2.05],sol:.46,fov:52},
  lanternas:{cam:[-295,-234,1.4,-299,-255,8.9],sol:3.33,fov:58},
  salto:{cam:[-72.12,498.41,.76,-70.88,494.97,.46],fov:27,absoluta:true,sol:2.32,tempo:.575,paisagem:true},
  revoada:{cam:[-74.62,512.06,8.59,-71.33,507.2,8.23],fov:34,absoluta:true,sol:2.82,tempo:.15,paisagem:true},
  cardume:{cam:[-73.6,497.2,3.68,-71.8,493,.09],fov:56,absoluta:true,sol:2.38,tempo:1.27,paisagem:true},
  moradores:{cam:[-79.1,713.9,1.4,-79,706,.93],fov:34,sol:2.33,paisagem:true,
    elenco:[['aldea',-80.8,708.75,.54,'falar',.6],['tobias',-79.64,709.22,.27,'parado',1],['hilda',-78.55,708.83,-.32,'parado',.6],['aldeao',-77.1,708.34,-.54,'parado',.45]]},
  hilda:{cam:[-80.1,712.89,1.26,-79.16,708.15,.93],fov:33,sol:2.39,
    elenco:[['hilda',-79,708.95,.08,'falar',.3]]},
  ervas:{cam:[-79,712,.82,-80.15,709,.79],fov:32,sol:2.36,elenco:[['tobias',-80,709,.23,'falar',.3]]},
  ocaso:{cam:[-78.7,716.7,1.15,-82,690,4.15],sol:3.52,fov:51,paisagem:true,heroi:[-77.82,712.48,3.42]},
  calcada:{cam:[-76,707.85,.54,-81,686,3.2],sol:2.67,fov:56,paisagem:true},
  margem:{cam:[-74.2,512.9,1.27,-54,474,3.31],sol:2.48,fov:52,paisagem:true},
  lirios:{cam:[-68.1,504.4,.69,-59.3,486.1,1.76],sol:2.64,fov:48,absoluta:true},
  aldren:{cam:[-80.75,712.48,1.16,-80,707,1.12],fov:40,sol:2.54,heroi:[-80.33,708.07,.23]},
  cervo:{cam:[-79.8,717.95,1.26,-80,699,1.97],fov:44,sol:2.48,heroi:[-79.47,713.02,3.3]},
  capela:{cam:[-79.7,697.7,1.43,-84,684,4.85],fov:59,sol:2.63},
  praca:{cam:[-79.2,719,1.62,-80,699,3.58],fov:54,sol:2.47,heroi:[-79,713,Math.PI]},
  veu:{cam:[-3,87.5,1.83,0,104,3.19],fov:54,feeria:true,heroi:[-1.9,93.6,-.1]},
  trono:{cam:[-.5,-82.2,1.68,0,-114,6.8],fov:58,feeria:true,heroi:[.4,-88.6,Math.PI]},
  farol:{cam:[-335,1027,36,-384,1004,5.6],fov:55,sol:.54},
  bosque:{cam:[1,96,2.9,1,55,6],fov:54,feeria:true,paisagem:true},
  rio:{cam:[-95,503,4.8,-49,472,1.4],fov:47,sol:2.34,paisagem:true},
  matilha:{cam:[414,460,.68,419,457,.87],fov:44,sol:2.38,
    elenco:[['lobo',418,457.6,-1.39,'parado',.4],['lobo',420.5,457.44,-1.14,'uivar',.45],['lobo',418.6,455.77,-.76,'andar',.2]]},
  gorthak:{cam:[-79,717,1.28,-79,706,2.09],fov:43,sol:2.43,
    elenco:[['gorthak',-79,709,-.31,'parado',.6]]},
  legiao:{cam:[-79,717,1.14,-79,706,1.41],fov:38,sol:2.45,paisagem:true,
    elenco:[['capitao',-79,710,.29,'parado',.25],['bruto',-81.6,708.5,.41,'parado',.5],['arqueiro',-76.6,708.7,-.46,'preparar',.9]]}
};
const pedidos=process.argv.slice(2);
if(!pedidos.length||pedidos.some(n=>!Object.hasOwn(fotos,n)))throw new Error('Escolha entre '+Object.keys(fotos).join(', '));

async function fotografar({sombra,limbo,passos,carta,cam,fov,sol,feeria,heroi,elenco=[],absoluta,tempo=0}){
  const {G,THREE}=window.__dev;
  await G.world.pbr.pronto;
  __dev.start();__dev.freeze();__dev.clear();
  if(carta){
    // Simula a visita aos pontos só nesta captura, sem gravar no progresso.
    const m=G.mapa;
    for(const [,p] of m.locais)m.explorar(p);
    G.player.teleport(-60,520,Math.PI);
    m.abrir();
    await document.fonts.ready;
    m.x=carta[0];m.z=carta[1];
    m.escala=carta[2]>1?m.min*carta[2]:Math.max(m.min,carta[2]);
    m.desenhar();
    return {carta:m.reino,descobertas:m.visitas.size};
  }
  if(limbo){
    __dev.logica.mudarReino('limbo',__dev.logica.REINOS.limbo.spawns.chegada);
    if(!G.lugares.objetosDe('mesa')?.lanterna)throw new Error('Faltou a mesa do pacto.');
  }else if(feeria){
    G.world.preload(-830,150);G.player.teleport(-830,150,0);
    __dev.run(.65,{keys:['KeyE']});
    await G.world.pbr.pronto;
    __dev.run(.8);
  }else __dev.time(sol);
  if(G.world.id!==(limbo?'limbo':feeria?'feeria':'valdoria')||G.world.pbr?.falha)throw new Error('O cenário não ficou pronto.');
  if(passos){
    G.player.teleport(heroi[0],heroi[1]+3.1,heroi[2]);
    for(let i=0;i<12;i++){
      __dev.run(.1,{keys:['KeyW']});
      G.world.update(.1,G.camera.position);
    }
  }
  if(absoluta)__dev.cam(cam[0],cam[2],cam[1],cam[3],cam[5],cam[4]);
  else __dev.ground(...cam);
  __dev.prep();
  G.camera.fov=fov;G.camera.updateProjectionMatrix();
  if(heroi){
    if(!passos)G.player.teleport(...heroi);
    G.player.rig.root.visible=true;
    for(let i=0;i<80;i++)G.player.sync(1/60);
  }
  if(sombra){
    const [x,z]=sombra;
    const eco=new __dev.logica.Sombra({reino:'valdoria',x,z,cinzas:47});
    eco.visual.animar(1.03);
  }
  for(const [i,[id,x,z,yaw,anim,t]] of elenco.entries()){
    const ator=__dev.criarModelo(id,{semente:132+i,variante:i});
    const pos=new THREE.Vector3(x,G.world.height(x,z),z);
    const e={pos,vel:new THREE.Vector3(),yaw,hp:1,maxHp:1,alive:true,st:{},pose:{anim,t,dur:1,golpe:'',fase:1,olhar:null}};
    ator.root.position.copy(pos);ator.root.rotation.y=yaw;
    G.scene.add(ator.root);
    for(let k=0;k<36;k++)ator.animar(e,1/60);
    if(id==='morte' && ator.pouso){
      const corvo=__dev.criarModelo('silencio',{semente:167});
      ator.pouso.add(corvo.root);corvo.root.rotation.y=.96;
      for(let j=0;j<24;j++)corvo.animar(e,1/60);
    }
  }
  G.world.update(.1,G.camera.position);
  const pecas=[];
  G.scene.traverse(o=>{if(o.userData.pecaPronta)pecas.push(o.userData.pecaPronta);});
  if((await Promise.all(pecas)).includes(false))throw new Error('Uma das peças GLB não carregou.');
  if(tempo)G.world.ambiente.fauna.atualizar(tempo,G.camera.position,G.world.ambiente.mat.uniforms.noite.value);
  G.light.follow(new THREE.Vector3(cam[0],G.world.height(cam[0],cam[1]),cam[1]));
  G.sky.update(0,G.camera.position);
  // O WebGL pode aceitar um NaN sem sinalizar erro. Se ele chegar ao bloom,
  // um único ponto apaga o quadro inteiro. Leia o HDR somente na ferramenta.
  const bloom=G.bloom,anterior=bloom.render;
  if(bloom.enabled)bloom.render=function(renderer,escrita,leitura,...args){
    const {width:w,height:h}=leitura;
    const amostras=new Uint16Array(w*h*4);
    renderer.readRenderTargetPixels(leitura,0,0,w,h,amostras);
    for(let i=0;i<amostras.length;i++){
      if((amostras[i]&0x7c00)===0x7c00)throw new Error('Pixel HDR inválido antes do brilho em '+((i>>2)%w)+', '+Math.floor(i/(4*w)));
    }
    return anterior.call(this,renderer,escrita,leitura,...args);
  };
  G.composer.render(0);
  bloom.render=anterior;
  const gl=G.renderer.getContext();
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
  if(gl.getError()!==gl.NO_ERROR||G.grade.uFade.value>.001)throw new Error('Verifique o quadro e a transição.');
  return {reino:G.world.id,texturas:G.world.pbr?.nomes.size??0,atores:elenco.length,pecas:pecas.length};
}
await mkdir('dist/fotos',{recursive:true});
// O HTML temporário mantém os caminhos de texturas, CSS e fontes relativos a game/.
const pasta=await mkdtemp(resolve('game','.fotos-'));
const pagina=pasta+'.html';
try{
  await build({stdin:{contents:"import './src/main.js';",resolveDir:process.cwd()},
    bundle:true,outfile:pasta+'/jogo.js'});
  const original=await readFile('game/index.html','utf8');
  const limite='<script>const pedir=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==="frame"?0:pedir(f)</script>';
  await writeFile(pagina,original.replace('<script src="game.js"></script>',limite+'<script src="'+basename(pasta)+'/jogo.js"></script>'));
  for(const nome of pedidos){
    const foto=fotos[nome], [w,h]=foto.paisagem?['1920','1080']:['1080','1350'];
    const js='('+fotografar.toString()+')('+JSON.stringify(foto)+')';
    const r=spawnSync(process.execPath,['tools/shot.mjs','dist/fotos/'+nome+'.png',js,'350',w,h,pathToFileURL(pagina).href+'?dev=1'+(foto.qualidade?'&q='+foto.qualidade:'')],{encoding:'utf8'});
    console.log(nome,r.stdout);if(r.stderr)console.error(r.stderr);
    if(r.status!==0||/\[(timeout|pageerror|evalerr|error)\]/.test(r.stdout)||!r.stdout.includes('[eval]'))throw new Error('Falha ao fotografar '+nome);
  }
}finally{
  await rm(pasta,{recursive:true,force:true});await rm(pagina,{force:true});
}
