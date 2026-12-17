// O mesmo corpo serve à vitrine e ao carregador de entidades (§9.1).
import { Vector3 } from 'three';
import { Rig, JOINTS, SCALARS, makePose, setPose } from '../rig.js';
import { applyMasked, sampleKF, staggerAnim, deathAnim } from '../anim.js';
import { equip, getWeapon, unequip, bowPose, poseBow } from '../weapons.js';
import { clamp, lerp, mulberry32, smooth, TAU } from '../util.js';
import { Oficina, junta } from './oficina.js';
import { protecoes } from './kits.js';

const queda=deathAnim(), dor=staggerAnim(), inteiro=[...JOINTS,...SCALARS];
export function humano(id,kit,arma,vestir){
  function criar({escala=1,variante=0,semente=0}={}){
    const rig=new Rig(kit,{scale:escala}), {root,j}=rig;
    const sorte=mulberry32(semente+941*variante), defasagem=sorte()*TAU;
    root.name=id;
    if(rig.cape)rig.cape.t=defasagem;
    const w=getWeapon(arma), eq=equip(rig,arma,{style:'legion'});
    const pontos={cabeca:junta(j.head,0,.14,0),peito:junta(j.spine,0,.357,.10),
      boca:junta(j.head,0,.072,.145),mao_d:rig.handR,mao_e:rig.handL,arma:eq.bow||rig.wpnR};
    const metal=new Oficina(), tecido=new Oficina();
    if(rig.kit.torso!=='bone')protecoes(rig,metal,tecido);
    const detalhe=vestir({rig,j,metal,tecido,eq,pontos,sorte,variante});
    const soltarMetal=metal.montar(rig.matMetal), soltarTecido=tecido.montar(rig.matCloth);
    detalhe?.preparar?.();
    const alvo=new Vector3(), amostra=makePose(), p=rig.pose;
    function animar(e,dt){
      const {anim,t,dur,olhar,golpe}=e.pose;
      const u=dur>0?clamp(t/dur,0,1):0;
      const cai=anim==='morrer'||anim==='morto', fim=anim==='morto'?1:cai?u:0;
      const andar=anim==='andar', correr=anim==='correr', mov=andar||correr;
      const aviso=anim==='preparar', ataque=anim==='golpe', volta=anim==='recuperar';
      const sn=Math.sin(e.yaw),cs=Math.cos(e.yaw);
      const frente=e.vel.x*sn+e.vel.z*cs,lado=e.vel.x*cs-e.vel.z*sn;
      const velocidade=Math.hypot(lado,frente);
      setPose(p,w.ready);
      if(mov){
        const fase=t*(correr?11.7:7.7)+defasagem, passo=Math.sin(fase), apoio=Math.cos(fase);
        const largo=(correr?.79:.44)*(velocidade>.001?frente/velocidade:1);
        const lateral=(velocidade>.001?lado/velocidade:0)*.35;
        p.hR[0]=-passo*largo; p.hL[0]=passo*largo;
        p.hR[2]=passo*lateral;p.hL[2]=-passo*lateral;
        p.kR[0]=Math.max(0,apoio)*(correr?1.12:.54);
        p.kL[0]=Math.max(0,-apoio)*(correr?1.12:.54);
        p.fR[0]=-p.hR[0]-.65*p.kR[0];p.fL[0]=-p.hL[0]-.65*p.kL[0];
        p.hy=-.031-(correr?.15:.065)*passo*passo;
        p.spine[0]+=correr?.15:.05;p.spine[1]+=.10*passo;
        p.hips[1]-=.10*passo;p.sR[0]+=.07*passo;
      } else if(!cai) {
        const folego=.019*Math.sin(t*2.1+defasagem);
        p.spine[0]+=folego;p.head[0]-=folego;p.sR[0]+=folego;
      }
      let mira=0;
      if(aviso||ataque||volta){
        if(w.ranged){
          mira=aviso?smooth(0,.39,u):ataque?1:1-smooth(0,1,u);
          const tensao=aviso?smooth(.25,.98,u):ataque?1-smooth(0,.24,u):0;
          applyMasked(p,w.drawH.pose,w.drawH.mask,mira);
          bowPose(p,w,mira,tensao,0,ataque?Math.sin(Math.PI*u):0);
        }else{
          // Interpolar dentro da janela da arma. A lógica controla a duração de cada trecho.
          const m=golpe==='descida'&&w.lightC[2]?w.lightC[2]:golpe==='pesado'&&w.heavyC?w.heavyC:golpe==='volta'&&w.lightC[1]?w.lightC[1]:w.lightC[0];
          const tempo=aviso?u*m.hit[0]:ataque?lerp(m.hit[0],m.hit[1],u):lerp(m.hit[1],m.dur,u);
          applyMasked(p,sampleKF(amostra,m.c,tempo/m.dur),m.c.mask,1);
        }
      }
      if(olhar&&!cai){
        root.worldToLocal(alvo.copy(olhar));
        p.head[1]+=clamp(Math.atan2(alvo.x,alvo.z)-p.spine[1]-p.hips[1],-.66,.66);
        p.head[0]+=clamp(Math.atan2(1.74-alvo.y,Math.hypot(alvo.x,alvo.z)),-.41,.46);
      }
      if(anim==='cambalear'||anim==='atordoado'){
        const atordoado=anim==='atordoado';
        applyMasked(p,sampleKF(amostra,dor,atordoado?.33:u),inteiro,atordoado?1:1-smooth(.76,1,u));
      }
      if(cai)applyMasked(p,sampleKF(amostra,queda,fim),inteiro,smooth(0,.12,fim));
      detalhe?.repor?.();
      rig.apply(p);
      if(eq.grip2&&fim<.38)rig.reachGrip(1-smooth(0,.38,fim));
      if(eq.bow)poseBow(rig,aviso?mira:0,aviso&&mira>.44);
      detalhe?.posar?.(e,u,fim);
      rig.update(dt);
      if(dt>0 && !e.st?.freeze)rig.updateCape(dt,lado,frente,e.vel.y);
    }
    return {root,animar,
      ponto(nome,out){const no=pontos[nome];return no?.isObject3D?no.getWorldPosition(out):null;},
      piscar(r,g,b,t=.12){rig.flash(r,g,b,Math.max(t,.001));rig.update(0);},
      descartar(){
        root.removeFromParent();detalhe?.liberar?.();
        soltarMetal();soltarTecido();unequip(rig);rig.dispose();
      }
    };
  }
  return {id,criar};
}
