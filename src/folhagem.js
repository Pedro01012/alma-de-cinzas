// Recortes gerados uma vez no carregamento. Nenhuma imagem do disco ou da rede.
// O canal alfa guarda a silhueta e o RGB modula a cor local, já em espaço linear.
import * as T from 'three';
import { mulberry32 } from './util.js';

function textura(tipo) {
  const n=256, pixels=new Uint8Array(n*n*4), rng=mulberry32(381+tipo);
  for(let i=0;i<pixels.length;i+=4) pixels[i]=pixels[i+1]=pixels[i+2]=162;
  function pintar(x,y,luz) {
    if(x<0 || x>=n || y<0 || y>=n) return;
    const i=(x+y*n)*4;
    pixels[i]=Math.min(255,luz*1.04);
    pixels[i+1]=Math.min(255,luz);
    pixels[i+2]=Math.min(255,luz*.89);
    pixels[i+3]=255;
  }
  // Cada pincelada afina em direção à ponta e recebe uma dobra de luz.
  function lamina(x,y,dx,dy,r,curva,cor) {
    const l=Math.hypot(dx,dy), nx=-dy/l, ny=dx/l;
    const passos=Math.ceil((l+Math.abs(curva)*2)*1.75);
    for(let i=0;i<=passos;i++) {
      const t=i/passos, v=4*t*(1-t);
      const largura=r*(tipo===0?v:1-t*t)+.31;
      for(let j=-largura;j<=largura;j+=.64) {
        const off=j+curva*v;
        const brilho=(j>0?.85:1.04)*(.65+t*.46)+(Math.abs(j)<.58?.16:0);
        pintar(Math.round(x+dx*t+nx*off),Math.round(y+dy*t+ny*off),cor*brilho);
      }
    }
  }
  if (tipo===0) {
    for(let k=0;k<11;k++) {
      const a=(k-5)*.257, l=75+rng()*35, x=128+rng()*28-14, y=108+rng()*31-20;
      const dx=l*Math.sin(a), dy=l*Math.cos(a);
      lamina(x,y-23,dx,dy+23,2.5,0,87);
      for(let j=0;j<12;j++) {
        const t=.07+j*.073, giro=a+(j%2?1:-1)*(.32+rng()*.98);
        const b=17+19*rng();
        lamina(x+t*dx,y+t*dy,Math.sin(giro)*b,Math.cos(giro)*b,5.3+4*rng(),rng()*4,132+115*rng());
      }
    }
    for(let j=0;j<65;j++) {
      const a=j*2.4,l=rng()*87;
      lamina(128+l*Math.sin(a),110+l*Math.cos(a),Math.sin(a)*24,Math.cos(a)*24,9,4,129+112*rng());
    }
  } else if(tipo===2) {
    // Espigas com fileiras alternadas de grãos, folhas e aristas.
    for(let k=0;k<19;k++) {
      const x=17+rng()*221, y=124+rng()*65, dx=(x-128)*.162+rng()*13-6;
      lamina(x-dx,0,dx,y+48,2.41,dx*.12,220);
      for(let s=-1;s<=1;s+=2)
        lamina(x-dx*.56,y*.42+s*17,s*(11+rng()*15),y*.41,3.72,s*6,160);
      for(let j=0;j<11;j++) {
        const s=j%2?1:-1, h=y+j*3.9, a=x+dx*(h-y-48)/(y+48);
        lamina(a,h,s*5,10,2.76,.44*s,254);
        lamina(a+s*3,h+6,s*4,19,.72,0,219);
      }
    }
  } else {
    for(let j=0;j<36;j++) {
      const d=rng()-.5, x=128+d*196;
      const h=(.6+.4*(1-2*Math.abs(d)))*(.31+.68*rng())*252;
      lamina(x,0,d*52+rng()*52-21,h,1.6+rng()*2.6,-d*29+rng()*6,147+rng()*108);
    }
  }
  const tex=new T.DataTexture(pixels,n,n);
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;
  tex.generateMipmaps=true;
  tex.needsUpdate=true;
  return tex;
}

// As normais seguem o volume da copa em vez de cada plano individual.
function geometria(copa) {
  const pos=[], uv=[], normal=[], cores=[], idx=[], rng=mulberry32(617);
  const n=copa?22:3;
  for(let i=0;i<n;i++) {
    const y=copa?2*(i+.5)/n-1:0, h=Math.sqrt(1-y*y);
    const a=i*(copa?2.4:Math.PI/3), c=Math.cos(a), s=Math.sin(a);
    const raio=copa?.78+rng()*.18:0;
    const larg=copa?.49+rng()*.23:.78, alt=copa?larg:.76;
    const incl=copa?y*.78:0, escala=Math.sqrt(1-incl*incl);
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) {
      const t=(u*2-1)*larg, b=copa?(v*2-1)*alt:v*alt;
      const d=h*raio-b*incl;
      pos.push(c*d-s*t,y*raio+b*escala,s*d+c*t);
      uv.push(u,v);
      const N=new T.Vector3(c*h*.67,y*.48+.76,s*h*.67).normalize();
      normal.push(copa?N.x:0,copa?N.y:1,copa?N.z:0);
      const luz=copa?.93+.36*y+.29*v:.21+.93*v;
      cores.push(copa?luz:luz*.84,luz,copa?luz:luz*1.13);
    }
    const j=i*4;
    idx.push(j,j+1,j+2,j,j+2,j+3);
  }
  const g=new T.BufferGeometry();
  for(const [nome,arr,t] of [['position',pos,3],['normal',normal,3],['color',cores,3],['uv',uv,2]])
    g.setAttribute(nome,new T.Float32BufferAttribute(arr,t));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

function material(copa,tempo,trigo=false) {
  const mat=new T.MeshStandardMaterial({
    vertexColors:true, side:T.DoubleSide, roughness:1,
    map:textura(trigo?2:copa?0:1), alphaTest:copa?.37:.28,
  });
  mat.customProgramCacheKey=()=>trigo?'trigo':copa?'folha':'relva';
  mat.onBeforeCompile=sh=>{
    sh.uniforms.uVento=tempo;
    sh.vertexShader=sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uVento;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 raiz=instanceMatrix[3].xyz;
        float pulso=sin(uVento*1.8+raiz.x*.55+raiz.z*.24)+.36*cos(raiz.x*.29+uVento*3.1);
        float dist=length(raiz-cameraPosition);
        ${copa?`
          transformed.x+=.029*pulso*(1.+uv.y);
          transformed.y+=.028*uv.y*sin(4.*uVento+3.*position.z+raiz.x);
        `:`
          transformed.x+=.22*pulso*uv.y*uv.y;
          transformed.z+=.074*cos(uVento*1.7+raiz.x)*uv.y;
          transformed*=1.-smoothstep(${trigo?'79.,128.':'41.,75.'},dist);
        `}`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal *= faceDirection;');
  };
  return mat;
}

export class Folhagem {
  constructor(tempo) {
    this.geo=geometria(true);
    this.mat=material(true,tempo);
    this.relva=geometria(false);
    this.capim=material(false,tempo);
    this.trigo=material(false,tempo,true);
  }
  plantar(grupo,lista) {
    if(!lista.length) return;
    const mes=new T.InstancedMesh(this.relva,this.trigo,lista.length);
    const cor=new T.Color(), ocre=new T.Color(0xe8a032), palha=new T.Color(0xffe487);
    const m=new T.Matrix4(), escala=new T.Vector3();
    mes.name='Trigo';
    for(let i=0;i<lista.length;i++) {
      const [x,y,z,a,b]=lista[i], k=.85+b*.24;
      m.makeRotationY(a*6.28).scale(escala.set(k,1.5+.41*a,k)).setPosition(x,y,z);
      mes.setMatrixAt(i,m);
      mes.setColorAt(i,cor.copy(ocre).lerp(palha,b*.76+.13+.11*Math.sin(z*.43+x*.25)));
    }
    mes.receiveShadow=true;
    mes.computeBoundingSphere();
    mes.boundingSphere.radius+=.6;
    grupo.add(mes);
  }
  montar(chunk,grupo) {
    const lista=chunk.copas;
    if(!lista?.length) return;
    const folhas=new T.InstancedMesh(this.geo,this.mat,lista.length);
    folhas.name='Folhas ao vento';
    const m=new T.Matrix4(), cor=new T.Color();
    for(let i=0;i<lista.length;i++) {
      const [x,y,z,r,h,tinta]=lista[i];
      folhas.setMatrixAt(i,m.makeScale(r,h,r).setPosition(x,y,z));
      folhas.setColorAt(i,cor.set(tinta));
    }
    folhas.receiveShadow=true;
    folhas.computeBoundingSphere();
    folhas.boundingSphere.radius+=.5;
    grupo.add(folhas);
    chunk.copas=null;
  }
  dispose() {
    this.geo.dispose();
    this.relva.dispose();
    for(const m of [this.mat,this.capim,this.trigo]) {
      m.map.dispose();
      m.dispose();
    }
  }
}
