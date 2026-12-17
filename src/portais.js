import { G } from './state.js';
import { World } from './world.js';
import valdoria, { PLACES, atmoAt } from './realms/valdoria.js';
import feeria, { ARCO } from './realms/feeria.js';

const rumo=Math.atan2(130,60);
const circulo=PLACES.circulo;
const ida={centro:circulo,destino:feeria,chegada:feeria.spawns.chegada};
const volta={centro:ARCO,destino:valdoria,chegada:{
  x:circulo.x+6*Math.sin(rumo),z:circulo.z+6*Math.cos(rumo),yaw:rumo
}};

// O mesmo jogador atravessa o arco. Só os habitantes do reino saem da cena.
export class Portais {
  constructor() {
    this.emCurso=null;
    this.moradores=new Map();
    this.origem={...G.player.spawn};
    this.aviso=document.createElement('div');
    this.aviso.id='portal';
    this.aviso.hidden=true;
    document.body.append(this.aviso);
  }
  atualizar(inp,dt) {
    if(this.emCurso) {
      const u=G.grade.uFade;
      if(this.fase==='saindo') {
        u.value=Math.min(1,u.value+dt*2.8);
        if(u.value===1)this.fase='escuro';
      } else if(this.fase==='escuro') {
        this.fase='carregando';
        this.trocar(this.emCurso);
      } else if(this.fase==='entrando') {
        u.value=Math.max(0,u.value-dt*1.9);
        if(!u.value) {
          this.emCurso=null;
          this.aviso.hidden=true;
          G.hud.showHud(G.mode==='play');
        }
      }
      return true;
    }
    const p=G.player, id=G.world.id, rota=id==='valdoria'?ida:id==='feeria'?volta:null;
    const perto=rota && G.mode==='play' && !G.paused && !G.mapa.aberto &&
      p.state==='free' && p.grounded && !p.charging && !p.aiming &&
      Math.hypot(rota.centro.x-p.pos.x,rota.centro.z-p.pos.z)<4.5;
    if(!perto) {
      if(!this.aviso.hidden)this.aviso.hidden=true;
      return false;
    }
    if(this.aviso.hidden || this.dispositivo!==inp.lastDevice) {
      this.dispositivo=inp.lastDevice;
      this.aviso.textContent=(this.dispositivo==='pad'?'X':'E')+'  ·  Atravessar para '+rota.destino.name;
      this.aviso.hidden=false;
    }
    if(!inp.hit('KeyE') && !(inp.ghit('X') && !inp.gdown('LB')))return false;
    this.emCurso=rota;
    this.fase='saindo';
    this.aviso.textContent=rota.destino.name;
    G.hud.showHud(false);
    return true;
  }
  trocar({destino,chegada}) {
    G.powers.clear();
    G.arrows.clear();
    G.player.target=null;
    const antigos=G.enemies.splice(0);
    for(const e of antigos)G.scene.remove(e.rig.root);
    this.moradores.set(G.world.id,{lista:antigos,atacantes:G.combat.attackers});
    G.world.dispose();
    G.world=new World(destino);
    G.world.preload(chegada.x,chegada.z);
    const residentes=this.moradores.get(destino.id);
    G.combat.attackers=residentes?.atacantes??0;
    if(residentes) {
      for(const e of residentes.lista) {
        G.enemies.push(e);
        G.scene.add(e.rig.root);
      }
      this.moradores.delete(destino.id);
    }
    Object.assign(G.player.spawn,destino===valdoria?this.origem:chegada);
    G.player.teleport(chegada.x,chegada.z,chegada.yaw);
    G.camRig.snap(G.player,chegada.yaw);
    G.light.apply(destino.atmoFixed??atmoAt(G.phase));
    G.sky.bakeEnv();
    G.audio.music(destino.music??destino.id);
    // O gerenciador também encerra as cargas que falham. O terreno procedural
    // continua disponível sem prender o jogador numa tela preta.
    const pronto=G.world.pbr?.pronto??Promise.resolve();
    pronto.then(()=>{ this.fase='entrando'; });
  }
}
