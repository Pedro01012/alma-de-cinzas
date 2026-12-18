import * as T from 'three';
import { mulberry32 } from '../util.js';
import { G } from '../state.js';

// Bancos de névoa acima dos canais, com as bordas erodidas por duas escalas
// de ruído. Uma chamada de desenho. Nenhuma textura ou atualização por quadro.
export function bruma(mundo,grupo,centro){
  if(!mundo.ambiente?.mat || G.settings.quality==='baixo')return;
  const sorte=mulberry32(171351), nuvens=[];
  for(let i=0;i<52;i++){
    const a=i*2.39996, d=15+sorte()*30;
    const x=centro.x+Math.cos(a)*d*1.17,z=centro.z+Math.sin(a)*d;
    if(mundo.height(x,z)>.42)continue;
    nuvens.push(x,.44+sorte()*.48,z,sorte());
  }
  const geo=new T.InstancedBufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  geo.setIndex([0,1,2,0,2,3]);
  geo.setAttribute('banco',new T.InstancedBufferAttribute(new Float32Array(nuvens),4));
  geo.instanceCount=nuvens.length/4;
  geo.boundingSphere=new T.Sphere(new T.Vector3(centro.x,0,centro.z),77);
  const mat=new T.ShaderMaterial({
    uniforms:mundo.ambiente.mat.uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float relogio;
      attribute vec4 banco;
      varying vec2 local;
      varying float s, peso;
      void main(){
        s=banco.w;
        float t=relogio*.097+s*48.;
        vec3 centro=banco.xyz+vec3(sin(t)*3.6,sin(t*1.2)*.17,cos(t*.72)*2.1);
        vec4 olho=modelViewMatrix*vec4(centro,1.);
        peso=smoothstep(2.,15.,-olho.z)*(1.-smoothstep(80.,154.,-olho.z));
        olho.xy+=position.xy*vec2(8.+s*8.,1.62+s*1.38);
        gl_Position=projectionMatrix*olho;
        local=position.xy;
      }`,
    fragmentShader:`
      uniform float relogio,noite;
      varying vec2 local;
      varying float s,peso;
      float h(vec2 p){
        p=fract(p*vec2(123.34,458.91));p+=dot(p,p+37.7);
        return fract(p.x*p.y);
      }
      float n(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);
      }
      void main(){
        vec2 p=local*vec2(4.,2.)+s*94.;
        float r=n(p-vec2(relogio*.081,0.))*.64+n(2.82*p+relogio*.072)*.36;
        float a=(1.-smoothstep(.01,1.,dot(local,local)))*smoothstep(.06,.91,r);
        vec3 tom=mix(vec3(.48,.55,.49),vec3(.105,.145,.21),noite);
        gl_FragColor=vec4(tom,peso*a*.39);
      }`
  });
  const malha=new T.Mesh(geo,mat);
  malha.name='Bruma sobre o Pântano';
  malha.renderOrder=5;
  malha.userData.ownGeo=malha.userData.ownMat=true;
  grupo.add(malha);
}
