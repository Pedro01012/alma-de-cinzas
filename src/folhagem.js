// Recortes procedurais para o trigo e para reinos sem cartões PBR locais.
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
  const n=copa?32:3;
  for(let i=0;i<n;i++) {
    const y=copa?2*(i+.5)/n-1:0, h=Math.sqrt(1-y*y);
    const a=i*(copa?2.4:Math.PI/3), c=Math.cos(a), s=Math.sin(a);
    const raio=copa?.68+rng()*.46:0;
    const larg=copa?.43+rng()*.28:.78, alt=copa?larg*(.78+.49*rng()):.76;
    const incl=copa?y*.78:0, escala=Math.sqrt(1-incl*incl);
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) {
      const t=(u*2-1)*larg, b=copa?(v*2-1)*alt:v*alt;
      const d=h*raio-b*incl;
      pos.push(c*d-s*t,y*raio+b*escala,s*d+c*t);
      uv.push(u,v);
      const N=new T.Vector3(c*h*.67,y*.48+.76,s*h*.67).normalize();
      normal.push(copa?N.x:0,copa?N.y:1,copa?N.z:0);
      const luz=copa?.89+.44*y+.29*v:.21+.93*v;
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

// Espirais de ramos. A raiz do cartão fica junto ao tronco e a ponta se curva para fora.
function ramosDePinheiro() {
  const pos=[],normais=[],uv=[],cores=[],idx=[],rng=mulberry32(7181);
  for(let i=0;i<114;i++) {
    const t=i/114, a=i*2.4, c=Math.cos(a), s=Math.sin(a);
    const y=2.58+5.79*t, raio=(2.84-2.29*t)*(.88+rng()*.26);
    const torcao=(i%2?1:-1)*(.26+rng()*.52), queda=1.02-1.48*t+.36*rng();
    const n=new T.Vector3(c*.71,.93,s*.71).normalize();
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) {
      const l=(u-.5)*raio*1.17, r=raio*v;
      pos.push(c*r-s*l,y-queda*v+torcao*l,s*r+c*l);
      normais.push(n.x,n.y,n.z);
      uv.push(u,v);
      const f=.47+.38*t+.39*v;
      cores.push(f,f,f);
    }
    const b=i*4;
    idx.push(b,b+1,b+2,b,b+2,b+3);
  }
  const g=new T.BufferGeometry();
  for(const [nome,d,n] of [['position',pos,3],['color',cores,3],['normal',normais,3],['uv',uv,2]])
    g.setAttribute(nome,new T.Float32BufferAttribute(d,n));
  g.setIndex(idx);
  return g;
}

function material(copa,tempo,trigo=false,cartao=null) {
  const mat=cartao??new T.MeshStandardMaterial({
    vertexColors:true, side:T.DoubleSide, roughness:1,
    map:textura(trigo?2:copa?0:1), alphaTest:copa?.37:.28,
  });
  if(cartao) {
    mat.vertexColors=true;
    mat.alphaTest=.41;
    mat.normalScale.setScalar(.45);
    // O albedo do ramo já é verde. O tom por instância distingue as espécies.
    mat.color.setRGB(8.2,5.75,9.2);
    mat.aoMapIntensity=.48;
  }
  const relva=cartao?.name==='pbr:grama_tufo';
  mat.customProgramCacheKey=()=>trigo?'trigo':copa?'folha':relva?'capim-pbr':'relva';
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
    // A base do albedo já tem sombra. Compensar a segunda sombra da cor por vértice
    // para que a raiz se misture ao tom dos prados, mesmo contra o sol.
    if(cartao?.name==='pbr:flores') {
      sh.vertexShader=sh.vertexShader.replace('#include <project_vertex>',`#ifdef FLORES_FEERIA
        float ritmo=sin(uVento*1.65+raiz.z*.68+raiz.x*.37);
        transformed.y*=1.+.13*ritmo;
        transformed.xz*=1.-.09*ritmo;
        vColor.rgb*=1.42+.39*ritmo;
        #endif
        #include <project_vertex>`);
    }
    if(cartao?.name==='pbr:folhas') {
      // Luz que atravessa a folha no contraluz. A fonte acompanha o sol real.
      sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`
        #if NUM_DIR_LIGHTS > 0
          float contra=max(0.,dot(-directionalLights[0].direction,normalize(vViewPosition)));
          float transmissao=.054+.36*pow(contra,3.);
          outgoingLight+=diffuseColor.rgb*directionalLights[0].color*transmissao*vec3(.94,.78,.26);
        #endif
        #include <opaque_fragment>`);
    }
    if(relva)sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',
      `#include <color_fragment>
       diffuseColor.rgb+=vec3(.067,.088,.017)*(1.-smoothstep(.09,.85,vMapUv.y));`);
    sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal *= faceDirection;');
  };
  return mat;
}

export class Folhagem {
  constructor(tempo,pbr) {
    this.geo=geometria(true);
    const feeria=pbr?.reino==='feeria';
    this.mat=material(true,tempo,false,pbr?.cartao(feeria?'folhas_feeria':'folhas'));
    if(feeria) {
      this.mat.color.setRGB(1.8,1.65,1.55);
      this.mat.emissiveIntensity=.43;
    } else if(pbr) {
      this.agulhas=material(true,tempo,false,pbr.cartao('folhas_pinheiro'));
      this.agulhas.color.setRGB(3.4,3.15,3.2);
      this.ramos=ramosDePinheiro();
    }
    this.relva=geometria(false);
    this.capim=material(false,tempo,false,pbr?.cartao(feeria?'samambaia':'grama_tufo'));
    if(pbr) {
      if(feeria)this.capim.color.setRGB(7.4,4.8,6.5);
      else this.capim.color.setRGB(4.3,3.6,6.1);
      this.capim.alphaTest=.33;
      this.flores=material(false,tempo,false,pbr.cartao('flores'));
      this.flores.color.setRGB(2.4,2.2,2.3);
      this.flores.alphaTest=.33;
      if(feeria) {
        this.flores.defines.FLORES_FEERIA=1;
        this.flores.emissiveMap=this.flores.map;
        this.flores.emissive.setRGB(.54,.61,.89);
      }
    }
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
    this.agrupar(grupo,chunk.copas,this.mat,'Folhas ao vento',this.geo,chunk.size<=64 && !!this.agulhas);
    this.agrupar(grupo,chunk.pinheiros,this.agulhas,'Ramos de pinheiro',this.ramos);
    chunk.copas=chunk.pinheiros=null;
  }
  agrupar(grupo,lista,mat,nome,geo=this.geo,sombra=false) {
    if(!lista?.length) return;
    const folhas=new T.InstancedMesh(geo,mat,lista.length);
    folhas.name=nome;
    const m=new T.Matrix4(), cor=new T.Color(), escala=new T.Vector3();
    for(let i=0;i<lista.length;i++) {
      const [x,y,z,r,h,tinta,giro]=lista[i];
      m.makeRotationY(giro||0).scale(escala.set(r,h,r));
      folhas.setMatrixAt(i,m.setPosition(x,y,z));
      folhas.setColorAt(i,cor.set(tinta));
    }
    folhas.receiveShadow=true;
    folhas.castShadow=sombra || geo===this.ramos;
    folhas.computeBoundingSphere();
    folhas.boundingSphere.radius+=.5;
    grupo.add(folhas);

  }
  dispose() {
    this.geo.dispose();
    this.ramos?.dispose();
    this.relva.dispose();
    for(const m of [this.mat,this.agulhas,this.capim,this.flores,this.trigo]) {
      if(!m)continue;
      if(!m.normalMap)m.map.dispose();
      m.dispose();
    }
  }
}
