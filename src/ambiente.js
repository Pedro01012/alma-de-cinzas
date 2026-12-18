// Fumaça, fagulhas e luzes de proximidade. Um lote de pontos por trecho habitado.
// O custo das luzes dinâmicas depende do preset, não da quantidade de janelas.
import * as T from 'three';
import { G } from './state.js';
import { vestirCavaleiro } from './modelos/cavaleiro.js';
import { smooth } from './util.js';

const VERT=`
  attribute vec3 parametros;
  uniform float relogio, altura;
  varying vec3 vDados;
  void main() {
    float tipo=parametros.x, escala=parametros.y, seed=parametros.z;
    float t=fract(seed+relogio*(tipo<.5?.129:.47));
    float fase=seed*44.+relogio;
    vec3 centro=position;
    float r;
    if(tipo>1.5) {
      r=2.35*escala;
    } else if(tipo<.5) {
      centro+=vec3(t*(.38*sin(fase)+t*2.3),t*5.4,t*.6*cos(fase*.74))*escala;
      r=(.44+2.8*t)*escala;
    } else {
      centro+=vec3(.27*sin(fase*2.),t*2.21,.22*cos(fase))*escala;
      r=(.023+.067*(1.-t))*escala;
    }
    vec4 mv=modelViewMatrix*vec4(centro,1.);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp(r*altura*.5*projectionMatrix[1][1]/max(1.,-mv.z),1.,256.);
    vDados=vec3(t,tipo,1.-smoothstep(64.,155.,-mv.z));
  }`;
const FRAG=`
  varying vec3 vDados;
  uniform float noite;
  void main() {
    vec2 p=gl_PointCoord*2.-1.;
    float t=vDados.x, r2=dot(p,p);
    float borda=1.-smoothstep(.04,1.,r2);
    float opacidade=vDados.z*(1.-t)*smoothstep(0.,.09,t);
    if(vDados.y>1.5){
      // Halo suave, o teste de profundidade esconde os lampiões atrás de paredes.
      float halo=exp(-r2*6.3)*borda;
      gl_FragColor=vec4(vec3(2.3,.86,.17),halo*vDados.z*noite*.22);
    } else if(vDados.y<.5) {
      vec3 cinza=mix(vec3(.62,.58,.54),vec3(.112,.145,.21),noite);
      gl_FragColor=vec4(cinza,opacidade*borda*(.22+.13*sin(p.x*5.+p.y*4.+t*6.)));
    } else gl_FragColor=vec4(vec3(4.,1.37,.18),borda*opacidade);
  }`;

export class Ambiente {
  constructor(grupo) {
    this.vidros=new T.MeshBasicMaterial({vertexColors:true});
    this.focos=[];
    this.ativos=[];
    this.res=new T.Vector2();
    const qtd=({baixo:1,medio:2,alto:4,ultra:6})[G.settings.quality] ?? 4;
    for(let i=0;i<qtd;i++) {
      const luz=new T.PointLight(0xffbe74,0,1);
      grupo.add(luz);
      this.ativos.push(luz);
    }
    this.mat=new T.ShaderMaterial({
      vertexShader:VERT, fragmentShader:FRAG, transparent:true, depthWrite:false,
      uniforms:{relogio:{value:0},altura:{value:720},noite:{value:0}},
    });
  }
  instalar(ch,grupo) {
    const lista=ch.fontes;
    if(!lista?.length) return;
    const pos=[], params=[];
    for (const [x,y,z,tipo,escala] of lista) {
      const n=tipo===2?1:tipo===0?14:23;
      for(let i=0;i<n;i++) {
        pos.push(x,y,z);
        params.push(tipo,escala,((i+.28)/n+x*.217+z*.143)%1);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('parametros',new T.Float32BufferAttribute(params,3));
    geo.computeBoundingSphere();
    geo.boundingSphere.radius+=12;
    const nuvem=new T.Points(geo,this.mat);
    nuvem.name='Fumaça e fagulhas';
    nuvem.renderOrder=4;
    nuvem.userData.ownGeo=true;
    grupo.add(nuvem);
    ch.fontes=null;
  }
  retirar(ch) {
    for(let i=this.focos.length-1;i>=0;i--) {
      if (this.focos[i].ch===ch) this.focos.splice(i,1);
    }
  }
  atualizar(dt,cam) {
    if(this.cavaleiro!==G.player?.rig){
      this.cavaleiro=G.player?.rig;
      vestirCavaleiro(this.cavaleiro,G.settings.quality);
    }
    const u=this.mat.uniforms;
    u.relogio.value+=dt;
    u.altura.value=G.renderer?.getDrawingBufferSize(this.res).y || 720;
    const noite=u.noite.value=1-smooth(-.14,.27,G.light?.cur?.sunDir.y ?? 1);
    // A intensidade da luz nas janelas acompanha o crepúsculo.
    this.fauna?.atualizar(G.paused||G.frozen?0:dt,cam,noite);
    this.vidros.color.setScalar(.32+.82*noite);
    // Seleção parcial estável, sem criar ou destruir luzes durante a caminhada.
    for(let i=0;i<this.focos.length;i++) {
      const f=this.focos[i];
      f.d2=f.pos.distanceToSquared(cam);
      f.peso=f.d2/f.raio;
    }
    for(let i=0;i<this.ativos.length;i++) {
      const luz=this.ativos[i];
      let menor=Infinity, alvo=null;
      for(let j=0;j<this.focos.length;j++) {
        const f=this.focos[j];
        if (f.peso<menor) { menor=f.peso; alvo=f; }
      }
      luz.intensity=0;
      if(!alvo) continue;
      alvo.peso=Infinity;
      const pulso=.97+.03*Math.sin(u.relogio.value*7+alvo.pos.z);
      luz.position.copy(alvo.pos);
      luz.color.copy(alvo.cor);
      luz.distance=alvo.raio;
      luz.intensity=alvo.forca*pulso*(alvo.noturno?.12+.88*noite:1)*(1-smooth(900,2704,alvo.d2));
    }
  }
  dispose() {
    this.focos.length=0;
    this.fauna?.dispose();
    this.vagalumes?.dispose();
    this.vidros.dispose();
    this.mat.dispose();
    for(const luz of this.ativos) luz.dispose();
  }
}
