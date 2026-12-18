// Vida ambiente, sem IA de combate nem colisores. O mundo possui os lotes
// e os libera na travessia. Todas as matrizes são reutilizadas.
import * as T from 'three';
import { G } from '../state.js';
import { TAU, smooth, mulberry32 } from '../util.js';
import { Oficina } from '../modelos/oficina.js';

function peixe(){
  const b=new Oficina(),corpo={};
  b.perfil(corpo,[[-.265,0,.012,.024],[-.175,.002,.04,.061],
    [-.051,.009,.069,.096],[.094,.006,.07,.09],[.183,.005,.052,.059],[.24,-.007,.018,.015]],
    0xffedbc,0xab3518,14);
  for(const s of [-1,1]){
    // Raios sobrepostos dão forma à cauda bifurcada e à nadadeira peitoral.
    for(let i=0;i<7;i++){
      const u=i/6;
      b.barra(corpo,0,.019*s*u,-.235,0,s*(.006+.089*u),-.322-.064*u,.013,.006,
        i%2?0xe94f1f:0xe37726,0xffb348,5);
      b.barra(corpo,s*.063,-.009,.092,s*(.09+.017*u),-.071+.047*u,-.036+.021*u,
        .014,.003,i%2?0xffc368:0xf68628,0xce471b,5);
    }
    b.oval(corpo,.052*s,.023,.165,.014,.021,.021,0xffb63a,0xffdf90);
    b.oval(corpo,.06*s,.023,.165,.014,.015,.015,0x1c1722,0x0e1721);
    b.oval(corpo,.072*s,.029,.169,.004,.004,.004,0xffedd3);
    b.barra(corpo,s*.013,-.009,.24,s*.041,-.019,.192,.004,.002,0x4a271e,0x903628);
    b.barra(corpo,s*.059,.037,.113,s*.071,.002,.089,.004,.005,0x9c3316,0xffbf61);
    for(let k=0;k<9;k++){
      const z=.081-k*.026;
      b.oval(corpo,s*(.068-.005*Math.max(0,k-5)),.013+.005*Math.sin(k*.8),z,
        .003,.005,.009,k%2?0xe47e30:0xffebb7,0xffce6c);
    }
  }
  for(let k=0;k<11;k++){
    b.barra(corpo,0,.073,.05-.015*k,0,.151-.006*k,-.016-.014*k,.012,.005,
      k%2?0xfb862a:0xc95324,0xffbd55,5);
  }
  return b.lotes.get(corpo).build();
}
function ave(){
  const b=new Oficina(),corpo={},azul=0x132035;
  b.perfil(corpo,[[-.178,0,.021,.017],[-.06,.01,.048,.046],[.064,.016,.055,.049],
    [.124,.028,.031,.037],[.188,.021,.002,.002]],0xffede1,azul,9);
  b.oval(corpo,0,.043,.094,.044,.039,.052,0x883b21,azul);
  for(const s of [-1,1]){
    b.oval(corpo,s*.038,.049,.111,.006,.008,.009,0x111118);
    b.barra(corpo,s*.013,0,-.119,s*.081,.006,-.286,.024,.002,azul,0x384354,5);
    b.oval(corpo,s*.102,.027,.001,.136,.019,.091,0x968275,azul,0,s*.062);
    for(let k=0;k<7;k++){
      const f=k/6;
      b.barra(corpo,s*.126,.021,.069-.113*f,s*(.402-.196*f*f),.013,-.119-.074*f,
        .027,.004,0x1a223d,k%2?0x465875:0x273552,5);
    }
  }
  return b.lotes.get(corpo).build();
}

function criarLote(geometria,n,tempo,voo){
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:voo?.74:.34,metalness:voo?.04:.21});
  mat.customProgramCacheKey=()=>voo?'andorinhas':'peixes';
  mat.onBeforeCompile=sh=>{
    sh.uniforms.tempo=tempo;
    sh.vertexShader='uniform float tempo;\n'+sh.vertexShader.replace('#include <beginnormal_vertex>',
      '#include <beginnormal_vertex>\n'+(voo?`
        float t=tempo+float(gl_InstanceID)*.76;
        float d=abs(position.x);
        float bater=sin(t*18.-d*2.2)*smoothstep(-.65,.42,cos(t*1.53));
        float angulo=(.19+.84*bater)*sign(position.x)*smoothstep(.044,.22,d);
        mat2 giro=mat2(cos(angulo),sin(angulo),-sin(angulo),cos(angulo));
        objectNormal.xy=giro*objectNormal.xy;
      `:`
        float angulo=.46*sin(tempo*13.+float(gl_InstanceID)*.83+position.z*5.)*(1.-smoothstep(-.29,.03,position.z));
        mat2 giro=mat2(cos(angulo),sin(angulo),-sin(angulo),cos(angulo));
        objectNormal.xz=giro*objectNormal.xz;
      `)).replace('#include <begin_vertex>','#include <begin_vertex>\n'+(voo?
        'transformed.xy=giro*position.xy;':'transformed.xz=giro*position.xz;'));
  };
  const m=new T.InstancedMesh(geometria,mat,n);
  m.name=voo?'Andorinhas':'Peixes';
  m.frustumCulled=false;
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  m.receiveShadow=true;
  return m;
}

function inserir(m,aux,x,y,z,yaw,pitch,roll,escala){
  aux.position.set(x,y,z);aux.rotation.set(pitch,yaw,roll,'YXZ');
  aux.scale.setScalar(escala);aux.updateMatrix();
  m.setMatrixAt(m.count++,aux.matrix);
}

export class Fauna {
  constructor(grupo,altura,qualidade){
    const n=({baixo:4,medio:6,alto:9,ultra:12})[qualidade]??9;
    this.n=n;
    this.tempo={value:0};
    this.aux=new T.Object3D();
    this.rios=[[-72,493],[-25,457],[-99,511],[-242,605],[160,250],[-490,330]];
    this.bandos=[[-74,497,6.2,17],[-83,702,altura(-80,700)+15,13],
      [480,420,altura(480,420)+16,21],[-339,1009,12,28]];
    this.peixes=criarLote(peixe(),n*this.rios.length,this.tempo,false);
    this.aves=criarLote(ave(),n*this.bandos.length,this.tempo,true);
    const aro=new T.RingGeometry(.969,1,48);
    aro.rotateX(-Math.PI*.5);
    this.ondas=new T.InstancedMesh(aro,new T.MeshBasicMaterial({color:0xc1fcff,transparent:true,
      opacity:.55,depthWrite:false}),this.rios.length*4);
    this.ondas.material.onBeforeCompile=sh=>{
      sh.vertexShader='varying float intensidade;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float escala=length(instanceMatrix[0].xyz);
        intensidade=1.-smoothstep(.33,1.10,escala);
        transformed.xz*=1.+.019*sin(atan(position.z,position.x)*7.+escala*4.);
      `);
      sh.fragmentShader='varying float intensidade;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',
        'diffuseColor.a*=intensidade;\n#include <opaque_fragment>');
    };
    this.ondas.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.ondas.name='Ondas dos saltos';
    this.ondas.frustumCulled=false;this.ondas.renderOrder=4;
    this.gotas=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
      new T.MeshBasicMaterial({color:0xa1d8f3,transparent:true,opacity:.66,depthWrite:false}),this.rios.length*n*3);
    this.gotas.name='Respingos';
    this.gotas.frustumCulled=false;this.gotas.renderOrder=4;
    this.gotas.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.lotes=[this.peixes,this.aves,this.ondas,this.gotas];
    for(const m of this.lotes){m.count=0;grupo.add(m);}
    const rng=mulberry32(9419);
    this.variantes=[];
    for(let i=0;i<n;i++)this.variantes.push({fase:i?rng()*TAU:0,escala:i?.69+rng()*.55:1.21});
    this.pio=2;this.ramos=4;
  }
  atualizar(dt,cam,noite){
    const {peixes,aves,ondas,aux,n}=this;
    const anterior=this.tempo.value,t=this.tempo.value+=dt;
    peixes.count=aves.count=ondas.count=this.gotas.count=0;
    const som=dt>0&&G.mode==='play'&&!G.paused&&!G.frozen&&!G.player?.dead;
    let perto=Infinity;
    for(let k=0;k<this.rios.length;k++){
      const rio=this.rios[k],cx=rio[0],cz=rio[1],dist=(cam.x-cx)**2+(cam.z-cz)**2;
      if(dist>52*52)continue;
      // A cabeça do cardume salta por uma parábola. O contato com a superfície
      // fica no mesmo lugar enquanto cada onda se expande.
      const periodo=7.8,tempo=t+k*1.7,local=tempo%periodo;
      for(let i=0;i<n;i++){
        const v=this.variantes[i],a=tempo*.54+v.fase;
        const x=cx+Math.sin(a)*(3.35+i*.093),z=cz+Math.cos(a)*2.25;
        const vx=Math.cos(a)*(3.35+i*.093),vz=-Math.sin(a)*2.25;
        let y=-.19-.089*Math.sin(tempo*2.6+v.fase),pitch=0;
        if(!i&&local<1.11){
          const u=(local-.075)/.96;
          const impulso=smooth(0,.092,local)*(1-smooth(1.017,1.11,local));
          y+=(3.54*u*(1-u)-.19-y)*impulso;
          pitch=-impulso*Math.atan2(3.54*(1-2*u),Math.hypot(vx,vz)*.54*.96);
        }
        inserir(peixes,aux,x,y,z,Math.atan2(vx,vz),pitch,.1*Math.sin(2*t+i),v.escala);
      }
      for(let j=0;j<2;j++){
        const inicio=j?.981:.129,idade=local-inicio;
        if(idade<0||idade>1.41)continue;
        const a=(tempo-idade)*.54,x=cx+Math.sin(a)*3.35,z=cz+Math.cos(a)*2.25;
        if(j&&som&&idade<t-anterior&&dist<26*26)G.audio?.sfx('mergulho',.63*(1-smooth(6,26,Math.sqrt(dist))));
        if(idade<.78)for(let i=0;i<n*3;i++){
          const fase=i*2.4,d=(.55+.33*Math.sin(i*3.72))*idade;
          const y=idade*(2.27+1.35*Math.sin(i*4.01)-4.905*idade);
          if(y>.014)inserir(this.gotas,aux,x+Math.sin(fase)*d,y,z+Math.cos(fase)*d,0,0,fase,.008+.009*(i%4)/3);
        }
        for(let i=0;i<2;i++){
          const u=idade-.214*i;
          if(u<0||u>1.17)continue;
          inserir(ondas,aux,x,.017,z,0,0,0,.076+.88*u);
        }
      }
    }
    if(noite<.8)for(let k=0;k<this.bandos.length;k++){
      const b=this.bandos[k],dist=(cam.x-b[0])**2+(cam.z-b[1])**2;
      if(dist>158*158)continue;
      perto=Math.min(perto,dist);
      for(let i=0;i<n;i++){
        const v=this.variantes[i],a=t*.48+.37*i+v.fase*.39;
        const r=b[3]+4*Math.sin(i*1.38);
        const y=b[2]+Math.sin(t*1.24+v.fase)*1.34+2*Math.cos(i*3.17);
        inserir(aves,aux,b[0]+r*Math.sin(a),y,b[1]+.72*r*Math.cos(a),
          Math.atan2(Math.cos(a),-.72*Math.sin(a)),-.16*Math.cos(t*1.24+v.fase),-.36+.12*Math.sin(a),
          v.escala*(1-smooth(.49,.8,noite)));
      }
    }
    if(som){
      this.pio-=dt;this.ramos-=dt;
      if(this.pio<=0&&perto<58*58){
        G.audio?.sfx('andorinha',.46*(1-smooth(15,58,Math.sqrt(perto))));
        this.pio=6.6+2.4*Math.cos(t*.37);
      }
      if(this.ramos<=0&&peixes.count>0){
        G.audio?.sfx('folhas',.38);
        this.ramos=8.4+2*Math.sin(t);
      }
    }
    for(let i=0;i<this.lotes.length;i++){
      const m=this.lotes[i];
      m.visible=m.count>0;
      if(m.visible)m.instanceMatrix.needsUpdate=true;
    }
  }
  dispose(){
    for(const m of this.lotes){m.removeFromParent();m.dispose();m.geometry.dispose();m.material.dispose();}
    this.lotes.length=0;
  }
}
