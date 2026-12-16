// Coordenadas em metros, no referencial da peça antes de girar ou agrupar.
// Os IDs são constantes por face. Não há uma textura nem uma chamada por casa.
export const CAL = 1, PEDRA = 2, TABUA = 3, TELHA = 4, TECIDO = 5;

export function acabamento(shader) {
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
      if (tipo > .5 && perto > 0.) {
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
        } else if (tipo > 3.5 && tipo < 4.5) {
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
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      // Gradiente na própria superfície para argamassa, veios e telhas.
      vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
      vec3 tx = cross(dy,normal), ty = cross(normal,dx);
      float det = dot(dx,tx);
      vec3 grad = (tx*dFdx(relevo) + ty*dFdy(relevo)) * sign(det);
      normal = normalize(normal - grad*perto*.66 / max(1.e-8,abs(det)));`);
}
