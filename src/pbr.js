// O catálogo fornece os metros por repetição. Cada conjunto usa só três
// amostradores, mesmo nas GPUs que limitam o fragmento a 16 unidades.
import * as T from 'three';
import { MATERIAIS } from './texturas_catalogo.js';
import { materialPBR, prontoPBR, descartaPBR } from './texturas.js';

export class TexturasDoReino {
  constructor(reino) {
    this.reino=reino;
    this.ativas=true;
    this.lotes=[];
    this.cargas=[];
    this.nomes=new Set();
  }
  get pronto() { return Promise.all(this.cargas); }
  cartao(nome) {
    const original=materialPBR(nome);
    this.nomes.add(nome);
    this.cargas.push(prontoPBR(original).catch(erro=>{
      if(this.ativas) {
        this.falha=erro;
        console.error(erro);
      }
    }));
    return original.clone();
  }
  carregar(nomes,instalar) {
    for(const nome of nomes)this.nomes.add(nome);
    const carregar=async arq=>{
      const lado=1024, passo=lado*lado*4;
      const pixels=new Uint8Array(nomes.length*passo);
      const ctx=new OffscreenCanvas(lado,lado).getContext('2d',{willReadFrequently:true});
      // O eixo V dos mapas OpenGL cresce para cima, a imagem começa no canto superior.
      ctx.setTransform(1,0,0,-1,0,lado);
      const loader=new T.ImageLoader();
      for(let i=0;i<nomes.length;i++) {
        if(!this.ativas)return;
        const img=await loader.loadAsync('texturas/'+nomes[i]+'/'+arq+'.jpg');
        if(!this.ativas)return;
        ctx.drawImage(img,0,0,lado,lado);
        pixels.set(ctx.getImageData(0,0,lado,lado).data,i*passo);
      }
      const mapa=new T.DataArrayTexture(pixels,lado,lado,nomes.length);
      mapa.name=this.reino+' • '+arq+' • '+nomes.join(', ');
      mapa.wrapS=mapa.wrapT=T.RepeatWrapping;
      mapa.magFilter=T.LinearFilter;
      mapa.minFilter=T.LinearMipmapLinearFilter;
      mapa.generateMipmaps=true;
      mapa.anisotropy=4;
      if(arq==='albedo')mapa.colorSpace=T.SRGBColorSpace;
      mapa.needsUpdate=true;
      this.lotes.push(mapa);
      return mapa;
    };
    this.cargas.push(Promise.all(['albedo','normal','orm'].map(carregar)).then(mapas=>{
      if(this.ativas)instalar(mapas);
    }).catch(erro=>{
      if(this.ativas) {
        this.falha=erro;
        console.error('Falha ao carregar as texturas de '+nomes.join(', '),erro);
      }
    }));
  }
  dispose() {
    this.ativas=false;
    this.predios?.dispose();
    for(const t of this.lotes)t.dispose();
    this.lotes.length=this.cargas.length=0;
    this.nomes.clear();
    descartaPBR();
  }
}

// As normais são transformadas para o espaço da câmera com os eixos das UV.
// Isso também funciona em peças giradas e em telhados com os dois lados espelhados.
export function aplicarPBR(sh,mapas,trecho) {
  sh.uniforms.corPBR={value:mapas[0]};
  sh.uniforms.normaPBR={value:mapas[1]};
  sh.uniforms.ormPBR={value:mapas[2]};
  sh.fragmentShader=sh.fragmentShader
    .replace('#include <common>',`#include <common>
      uniform highp sampler2DArray corPBR;
      uniform highp sampler2DArray normaPBR;
      uniform highp sampler2DArray ormPBR;
      struct Amostra {vec3 cor; vec3 n; vec3 orm;};
      Amostra lerPBR(float camada, vec2 uv, vec2 dx, vec2 dy) {
        vec3 p=vec3(uv,camada);
        return Amostra(textureGrad(corPBR,p,dx,dy).rgb,
          textureGrad(normaPBR,p,dx,dy).xyz*2.-1.,
          textureGrad(ormPBR,p,dx,dy).rgb);
      }
      Amostra combinar(Amostra a,Amostra b,float k) {
        return Amostra(mix(a.cor,b.cor,k),mix(a.n,b.n,k),mix(a.orm,b.orm,k));
      }
      vec3 relevoPBR(vec3 N,vec2 uv,vec3 detalhe) {
        vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
        vec2 u=dFdx(uv),v=dFdy(uv);
        vec3 x=cross(dy,N),y=cross(N,dx);
        vec3 t=x*u.x+y*v.x, b=x*u.y+y*v.y;
        float k=inversesqrt(max(1.e-14,max(dot(t,t),dot(b,b))));
        return normalize(N*max(.36,detalhe.z)+(t*detalhe.x+b*detalhe.y)*k);
      }`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      float intensidade=0.;
      vec2 eixos=vec2(0.);
      Amostra superficiePBR=Amostra(vec3(1.),vec3(0.,0.,1.),vec3(1.,1.,0.));
      ${trecho}
      normal=normalize(mix(normal,relevoPBR(normal,eixos,superficiePBR.n),intensidade));
      roughnessFactor=mix(roughnessFactor,superficiePBR.orm.g,intensidade);
      metalnessFactor=mix(metalnessFactor,superficiePBR.orm.b,intensidade);`)
    .replace('#include <aomap_fragment>',`#include <aomap_fragment>
      float oclusao=mix(1.,superficiePBR.orm.r,intensidade);
      reflectedLight.indirectDiffuse*=oclusao;
      reflectedLight.indirectSpecular*=oclusao;`);
}

export const escala=nome=>(1/MATERIAIS[nome].m).toFixed(6);

export function soloValdoria(pbr,mat) {
  const inicial=mat.onBeforeCompile;
  pbr.carregar(['grama','terra','rocha','cascalho'],mapas=>{
    mat.customProgramCacheKey=()=>'solo-valdoria-pbr';
    mat.onBeforeCompile=sh=>{
      inicial(sh);
      // A névoa é mais densa nos vales. Um paredão alto não deve se tornar
      // uma mancha uniforme da cor do horizonte à frente das serras.
      sh.fragmentShader=sh.fragmentShader.replace('#include <fog_fragment>', `
        #ifdef USE_FOG
          float pico=smoothstep(46.,175.,vWP.y);
          float longe=smoothstep(290.,920.,vFogDepth);
          float vapor=vFogDepth*fogDensity;
          float nevoa=1.-exp(-vapor*vapor);
          vec3 distante=fogColor*vec3(.56,.69,.86);
          vec3 atmosfera=mix(fogColor,distante,pico*longe);
          vec3 pedraFria=mix(gl_FragColor.rgb,gl_FragColor.rgb*vec3(.42,.5,.63),pico*longe);
          gl_FragColor.rgb=mix(pedraFria,atmosfera,nevoa*(1.-.32*pico));
        #endif`);
      aplicarPBR(sh,mapas,`
        vec3 N=abs(inverseTransformDirection(nonPerturbedNormal,viewMatrix));
        float rocha=smoothstep(.10,.36,1.-N.y+.08*(amplo-.5));
        float caminho=1.-smoothstep(2.45,5.1,estrada);
        float seco=1.-smoothstep(.45,2.6,vWP.y);
        float pisado=max(caminho,seco);
        float saibro=clamp(.08+.42*medio+.37*smoothstep(1.7,3.7,estrada),0.,.96);
        eixos=vWP.xz;
        // Projeção na face dominante nos paredões para não esticar a pedra.
        if(N.y<.66)eixos=N.x>N.z?vWP.zy:vWP.xy;
        vec2 dxUV=dFdx(eixos),dyUV=dFdy(eixos);
        float metros=length(vViewPosition);
        float detalhe=1.-smoothstep(100.,335.,metros);
        if(detalhe>0.) {
          Amostra relva=lerPBR(0.,eixos*${escala('grama')},dxUV*${escala('grama')},dyUV*${escala('grama')});
          Amostra terra=lerPBR(1.,eixos*${escala('terra')},dxUV*${escala('terra')},dyUV*${escala('terra')});
          Amostra brita=lerPBR(3.,eixos*${escala('cascalho')},dxUV*${escala('cascalho')},dyUV*${escala('cascalho')});
          Amostra pedraBruta=lerPBR(2.,eixos*${escala('rocha')},dxUV*${escala('rocha')},dyUV*${escala('rocha')});
          // Calibra o albedo em luz linear mantendo a paleta e as transições dos biomas.
          relva.cor/=vec3(.054,.079,.014);
          terra.cor/=vec3(.09,.059,.033);
          brita.cor/=vec3(.157,.139,.116);
          pedraBruta.cor/=vec3(.176,.153,.121);
          // As rodas compactam duas faixas da estrada. A relva reaparece
          // entre elas em manchas irregulares, sem apagar a trilha de longe.
          float passagem=1.-smoothstep(23.,87.,metros);
          float centro=vTrilha+.23*(amplo-.5)+.13*(medio-.5);
          float sulco=(1.-smoothstep(.13,.44,abs(centro-1.46)))*passagem;
          float mato=(1.-smoothstep(.42,1.16,centro))*smoothstep(.32,.73,amplo+.16*(grao-.5))*passagem;
          mato*=1.-seco;
          pisado*=1.-.7*mato;
          saibro=clamp(saibro-.16*sulco+.13*mato,0.,1.);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.52,.87,.31),mato);
          diffuseColor.rgb*=1.-sulco*(.16+.19*medio);
          superficiePBR=combinar(combinar(relva,combinar(terra,brita,saibro),pisado),pedraBruta,rocha);
          superficiePBR.orm.g*=1.-sulco*.18;
          mat2 giro=mat2(.8,.6,-.6,.8)*.115;
          float camada=rocha>.5?2.:(pisado>.5?1.:0.);
          vec3 largo=textureGrad(corPBR,vec3(giro*eixos,camada),giro*dxUV,giro*dyUV).rgb;
          float media=camada>1.5?.155:.067;
          float variacao=clamp(dot(largo,vec3(.29,.60,.11))/media,.48,1.52);
          vec3 albedo=clamp(superficiePBR.cor,vec3(.21),vec3(2.5));
          float neve=smoothstep(100.,153.,vWP.y)*(1.-rocha);
          intensidade=detalhe*(1.-.82*neve);
          diffuseColor.rgb*=mix(vec3(1.),albedo*(.76+.24*variacao),.85*intensidade);
          superficiePBR.n.xy*=.68;
        }`);
    };
    mat.needsUpdate=true;
  });
}

// Em Feéria os caminhos são de chão de floresta e as encostas ficam cobertas de musgo.
export function soloFeeria(pbr,mat) {
  const inicial=mat.onBeforeCompile;
  pbr.carregar(['musgo','chao_floresta','rocha_musgo'],mapas=>{
    mat.customProgramCacheKey=()=>'solo-feeria-pbr';
    mat.onBeforeCompile=sh=>{
      inicial(sh);
      aplicarPBR(sh,mapas,`
        eixos=vWP.xz+vWP.y*vec2(.35,-.17);
        vec2 du=dFdx(eixos),dv=dFdy(eixos);
        float declive=1.-abs(inverseTransformDirection(nonPerturbedNormal,viewMatrix).y);
        intensidade=1.-smoothstep(85.,205.,length(vViewPosition));
        if(intensidade>0.) {
          float a=${escala('musgo')},b=${escala('chao_floresta')},c=${escala('rocha_musgo')};
          Amostra musgoF=lerPBR(0.,eixos*a,du*a,dv*a);
          Amostra folhas=lerPBR(1.,eixos*b,du*b,dv*b);
          Amostra pedraF=lerPBR(2.,eixos*c,du*c,dv*c);
          superficiePBR=combinar(combinar(musgoF,folhas,1.-smoothstep(1.,4.,estrada)),
                                 pedraF,smoothstep(.09,.38,declive));
          float tomF=dot(superficiePBR.cor,vec3(2.5,5.8,1.7));
          diffuseColor.rgb*=mix(1.,clamp(.52+.63*tomF,.5,1.65),intensidade);
          superficiePBR.n.xy*=.55;
        }`);
    };
    mat.needsUpdate=true;
  });
}
