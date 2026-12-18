// Horizonte de Valdoria. A serra fica além do terreno jogável, em coordenadas
// de mundo para que a perspectiva mude na caminhada. O litoral sul fica aberto.
import * as T from 'three';
import { noise2, ridged, fbm, smooth } from '../util.js';

const vertice = `
  varying vec3 lugar, face;
  void main(){
    lugar=position;
    face=normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;

const rocha = `
  varying vec3 lugar, face;
  uniform vec3 uHorizon, uMid, uSunDir, uSunCol, uCloudShade, uCloudCol;
  uniform float uTime;
  float hash(vec2 p) {
    p=fract(p*vec2(.1053,.1471)); p+=dot(p,p.yx+31.);
    return fract((p.x+p.y)*p.x);
  }
  float ruido(vec2 p){
    vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  void main(){
    vec3 d=lugar-cameraPosition;
    vec3 n=normalize(face);
    vec3 faceta=normalize(cross(dFdx(d),dFdy(d)));
    if(dot(faceta,n)<0.)faceta=-faceta;
    n=normalize(mix(n,faceta,.38));
    float h=lugar.y;
    float dia=smoothstep(-.14,.22,uSunDir.y);
    vec3 luz=normalize(vec3(uSunDir.x,max(.04,uSunDir.y),uSunDir.z));
    vec2 plano=vec2(lugar.x*.91+lugar.z*.68+h*.39,h);
    float fratura=ruido(plano*vec2(.073,.016))+.47*ruido(plano*.12);
    float veio=ruido(plano*vec2(.019,.079)+fratura);
    float camada=smoothstep(385.,699.,h+95.*fratura-80.*veio);
    float neve=camada*smoothstep(.31,.74,n.y+.22*(fratura-.64)+.12*veio);
    float sol=max(dot(n,luz),0.);
    vec3 base=mix(uCloudShade*.19,uCloudCol*.48,neve);
    vec3 fria=base*(.29+.27*n.y+.15*fratura);
    vec3 quente=uSunCol*(.15+.12*veio+neve*.68)*sol*dia;
    vec3 pedra=fria+quente;
    float ar=.11+.24*smoothstep(1200.,5100.,length(d))+.32*(1.-smoothstep(90.,580.,h));
    float fiapo=ruido(lugar.xz*.0035+uTime*.004)+.23*ruido(plano*.021);
    float neblina=(1.-smoothstep(18.,116.,abs(h-315.+fiapo*100.)))*smoothstep(.26,.91,fiapo);
    vec3 ceu=mix(uHorizon,uMid,.62);
    vec3 col=mix(pedra,ceu,min(.98,ar+.16*neblina));
    col=mix(uHorizon,col,smoothstep(40.,207.,h));
    gl_FragColor=vec4(col,1.);
  }`;

// Dois alinhamentos de cumes. O primeiro recorta o sopé do segundo.
export function malhaDaSerra(simples) {
  const na=simples?384:896, nr=simples?24:56;
  const pos=[],idx=[];
  for(let j=0;j<=nr;j++) {
    const v=j/nr;
    for(let i=0;i<=na;i++) {
      const a=(i/na-.5)*Math.PI*1.49;
      const u=Math.sin(a), w=-Math.cos(a);
      const raio=1940+v*1910;
      const x=raio*u,z=raio*w;
      const alto=fbm(u*2.7+23,w*2.7,3);
      const crista=.71+.089*noise2(u*3.4,w*3.4);
      const perto=.31+.07*noise2(11+u*4,w*4);
      const peso=Math.max(0,1-Math.abs(v-crista)*3.4);
      const frente=Math.max(0,1-Math.abs(v-perto)*4.25);
      // Dobra larga de rocha e saliências finas em escalas distintas.
      const falha=ridged(x*.00097,z*.00097,6);
      const aresta=ridged(x*.004+32,z*.004,4);
      const h=(peso*(518+390*alto)+frente*259)*(.67+.53*falha)+
        (174*falha+64*aresta+75*noise2(u*7,w*7))*smooth(0,.17,v);
      pos.push(x, -40+(h+90)*smooth(0,.09,v)*smooth(1,.91,v)*smooth(.71,.27,w), z);
      if(i && j) {
        const k=j*(na+1)+i;
        idx.push(k-na-2,k-na-1,k,k-na-2,k,k-1);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export function instalarSerra(grupo, sky, qualidade) {
  const geo=malhaDaSerra(qualidade==='baixo'||qualidade==='medio');
  const mat=new T.ShaderMaterial({
    vertexShader:vertice,fragmentShader:rocha,uniforms:sky.uniforms,side:T.DoubleSide,
  });
  const serra=new T.Mesh(geo,mat);
  serra.name='Cordilheira de Valdoria';
  grupo.add(serra);
  return ()=>{serra.removeFromParent();geo.dispose();mat.dispose();};
}
