// Coordenadas em metros, no referencial da peça antes de girar ou agrupar.
// Os IDs são constantes por face. Não há uma textura nem uma chamada por casa.
import { aplicarPBR, escala } from '../pbr.js';

export const CAL = 1, PEDRA = 2, TABUA = 3, TELHA = 4, TECIDO = 5, ARDOSIA = 6, PALHA = 7, PISO = 8, CASCA = 9;
export const cobertura=tipo=>tipo===TELHA || tipo===ARDOSIA || tipo===PALHA;
const revestimentos=['reboco','pedra_muro','madeira_viga','telhado_telha','telhado_ardosia','telhado_palha','paralelepipedo'];

// Mesmo material em todos os setores, sem uma malha por textura.
export function fachadas(pbr,base) {
  if(pbr?.reino!=='valdoria')return base;
  if(pbr.predios)return pbr.predios;
  const mat=pbr.predios=base.clone();
  mat.onBeforeCompile=acabamento;
  pbr.carregar(revestimentos,mapas=>{
    mat.customProgramCacheKey=()=>'fachadas-pbr';
    mat.onBeforeCompile=sh=>{
      acabamento(sh,true);
      aplicarPBR(sh,mapas,`
        // Os IDs das faces são constantes no triângulo. Tecido conserva a trama procedural.
        float indice=floor(tipo+.5);
        float camada=indice<5.?indice-1.:indice-2.;
        float escalaUV=1.;
        vec3 media=vec3(1.);
        if(indice==1.) { escalaUV=${escala('reboco')}; media=vec3(.52,.47,.38); }
        if(indice==2.) { escalaUV=${escala('pedra_muro')}; media=vec3(.163,.147,.119); }
        if(indice==3.) { escalaUV=${escala('madeira_viga')}; media=vec3(.116,.069,.036); }
        if(indice==4.) { escalaUV=${escala('telhado_telha')}; media=vec3(.245,.093,.052); }
        if(indice==6.) { escalaUV=${escala('telhado_ardosia')}; media=vec3(.059,.063,.071); }
        if(indice==7.) { escalaUV=${escala('telhado_palha')}; media=vec3(.17,.128,.064); }
        if(indice==8.) { escalaUV=${escala('paralelepipedo')}; media=vec3(.168,.149,.132); }
        eixos=coord*escalaUV;
        vec2 dU=dFdx(eixos), dV=dFdy(eixos);
        if(indice>0. && indice<=8. && indice!=5.) {
          superficiePBR=lerPBR(camada,eixos,dU,dV);
          intensidade=1.-smoothstep(.08,.48,pixel);
          vec3 textura=clamp(superficiePBR.cor/media,vec3(.15),vec3(2.55));
          // O reboco já tem manchas escuras. Preserve a cor clara das casas.
          float contraste=indice==1.?.38:(indice==8.?.24:.92);
          diffuseColor.rgb*=mix(vec3(1.),textura,intensidade*contraste);
          superficiePBR.n.xy*=indice==1.?.41:(indice==8.?.28:.75);
        }`);
    };
    mat.needsUpdate=true;
  });
  return mat;
}

export function acabamento(shader,ativo=false) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>
      attribute vec3 superficie;
      varying vec3 vSuperficie;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vSuperficie = superficie;`);

  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
      varying vec3 vSuperficie;
      float sorte(vec2 p) {
        vec3 a = fract(p.xyx * vec3(.1031,.1030,.0973));
        a += dot(a, a.yzx + 33.33);
        return fract((a.x+a.y)*a.z);
      }
      float mancha(vec2 p) {
        vec2 i = floor(p), f = smoothstep(vec2(0.),vec2(1.),fract(p));
        return mix(mix(sorte(i),sorte(i+vec2(1,0)),f.x),
                   mix(sorte(i+vec2(0,1)),sorte(i+vec2(1,1)),f.x), f.y);
      }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      vec2 coord = vSuperficie.xy;
      float tipo = vSuperficie.z;
      float pixel = length(fwidth(coord));
      float perto = 1. - smoothstep(.04,.21,pixel);
      float relevo = 0.;
      if ((${ativo===true?'abs(tipo-5.)<.5 || tipo>8.5':'tipo > .5'}) && perto > 0.) {
        float poro = mancha(coord*38.);
        float n = mancha(coord*2.3);
        float veio = mancha(coord*9.1);
        float fino = 1. - smoothstep(.012,.055,pixel);
        float tom = 1. + .27*(n-.5) + .18*(veio-.5) + .32*(poro-.5)*fino;
        relevo = .007*veio + .004*poro*fino;
        if (tipo > 1.5 && tipo < 2.5) {
          // Juntas desencontradas de alvenaria. Chanfro com filtro pela distância.
          vec2 fiada = (coord + .023*vec2(veio,n) + .008*poro*fino) / vec2(.74,.355);
          fiada.x += sorte(vec2(floor(fiada.y),5.)) * 3.;
          vec2 face = .5 - abs(fract(fiada)-.5);
          float junta = min(face.x*.74, face.y*.355);
          float bloco = sorte(floor(fiada));
          float borda = smoothstep(.005,.038+pixel*.39,junta);
          tom *= (.65+.35*borda) * (.76+.46*bloco);
          relevo += .025*borda + .01*bloco;
        } else if (tipo > 2.5 && tipo < 3.5) {
          float fibras = coord.y + .019*n + .004*veio;
          float v = mancha(vec2(coord.x*2., fibras*61.));
          tom *= .83 + .26*v + .11*sin(fibras*190.+n*4.)*fino;
          relevo += .006*v;
        } else if (tipo>8.5) {
          // A casca é contínua ao longo do ramo. As fissuras se interrompem
          // em alturas diferentes, sem as emendas transversais das tábuas.
          float ondula=mancha(coord*vec2(.44,1.4));
          float torcao=coord.y+.13*ondula+.043*n+.006*veio;
          float crista=mancha(vec2(coord.x*1.3,torcao*14.));
          float sulco=mancha(vec2(coord.x*3.6,torcao*33.));
          float corte=smoothstep(.23,.42,.75*crista+.25*sulco);
          float liquen=smoothstep(.62,.77,.51*n+.26*veio+.23*poro);
          tom=(.51+.55*crista+.23*sulco+.23*veio)*(.55+.49*corte);
          relevo=.032*crista+.009*corte+.005*sulco+.003*poro*fino;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.174,.072),liquen*perto*.72);
        } else if (tipo > 3.5 && abs(tipo-5.)>.5) {
          vec2 linha = coord / vec2(.37,.46);
          linha.x += .5*mod(floor(linha.y),2.);
          vec2 f = fract(linha);
          float junta = min(min(f.x,1.-f.x)*.37, min(f.y,1.-f.y)*.46);
          float telha = sorte(floor(linha));
          float arco = sin(f.x*3.14159);
          float borda = smoothstep(.0,.024+pixel*.25,junta);
          tom *= (.69+.31*borda)*(.74+.34*telha+.18*arco);
          relevo += .026*borda + .017*arco + .018*f.y;
        } else if (tipo > 4.5) {
          float dobra = sin(21.*coord.x+2.*n);
          tom *= .94 + .14*dobra;
          relevo += .012*dobra;
        }
        diffuseColor.rgb *= mix(1.,tom,perto);
      }`)
    // Em uma face quase de perfil a derivada de posição pode se anular
    // na câmera refletida. Evite propagar uma normal indefinida para o brilho.
    .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      if(any(isnan(normal)) || any(isinf(normal)))normal=vec3(0.,0.,1.);
      nonPerturbedNormal=normal;`)
    .replace('#include <opaque_fragment>', `
      if(any(isnan(outgoingLight)) || any(isinf(outgoingLight)))
        outgoingLight=diffuseColor.rgb*.52;
      #include <opaque_fragment>`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      // Gradiente na própria superfície para argamassa, veios e telhas.
      vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
      vec3 tx = cross(dy,normal), ty = cross(normal,dx);
      float det = dot(dx,tx);
      vec3 grad = (tx*dFdx(relevo) + ty*dFdy(relevo)) * sign(det);
      normal = normalize(normal - grad*perto*.66 / max(1.e-8,abs(det)));`);
}
