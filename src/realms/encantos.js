// Efeitos de cenário em lotes. O relógio já pertence ao ambiente do reino.
import * as T from 'three';
import { mulberry32 } from '../util.js';

// Arco circular sobre duas colunas, visto pelos dois lados. A cortina sobe em
// faixas de luz e a parte central deixa o jogador ver a saída pela passagem.
export function veu(p,largura,base,altura,z,ida) {
  const mat=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
    uniforms:{tempo:p.mundo.ambiente.mat.uniforms.relogio,cor:{value:new T.Color(ida?0xb46aff:0x4ebfee)}},
    vertexShader:`
      varying vec2 v;
      void main(){
        v=vec2(uv.x*2.-1.,(uv.y*${(altura+base).toFixed(2)}-${base.toFixed(2)})/${altura.toFixed(2)});
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform float tempo;
      uniform vec3 cor;
      void main(){
        float r=length(vec2(v.x,max(0.,v.y)));
        if(r>1.)discard;
        float a=tempo*.57+v.y*3.;
        float curva=v.x+.11*sin(a+v.x*4.)+.058*cos(2.4*a-v.x*6.);
        float f=.5+.5*sin(14.*curva+1.8*sin(7.*curva-2.2*a));
        vec2 ceu=vec2(v.x,v.y-.09*tempo)*vec2(12.,15.);
        vec2 ponto=fract(ceu)-.5;
        float estrela=fract(sin(dot(floor(ceu),vec2(47.7,12.8)))*872.9);
        float luz=pow(max(0.,1.-length(ponto)*8.),2.)*step(.78,estrela);
        float borda=smoothstep(.74,.99,r);
        vec3 c=mix(cor*.21,cor,.64*f+.25*sin(a)*sin(a));
        c+=vec3(.42,.86,1.)*(borda*1.35+pow(f,9.)*.33+3.*luz);
        gl_FragColor=vec4(c,.58+.18*f+.21*borda);
      }`
  });
  const malha=new T.Mesh(new T.PlaneGeometry(largura,altura+base),mat);
  malha.name='Véu entre os reinos';
  malha.applyMatrix4(p.origem);
  malha.translateY((altura+base)*.5-.04);
  malha.translateZ(z);
  malha.userData.ownGeo=malha.userData.ownMat=true;
  p.grupo.add(malha);
}

// Deslocamento, luminosidade e cintilação são calculados na GPU.
export function vagalumes(mundo,ch,grupo,lod) {
  const rng=mulberry32(48211+ch.x0*571+ch.z0);
  const pontos=[];
  for(let i=0;i<(lod===0?135:85);i++) {
    const x=ch.x0+rng()*ch.size,z=ch.z0+rng()*ch.size;
    const y=Math.max(0,mundo.height(x,z))+.63+rng()**2*7;
    pontos.push(x,y,z);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pontos,3));
  geo.computeBoundingSphere();
  geo.boundingSphere.radius+=3;
  const mat=mundo.ambiente.vagalumes??=new T.ShaderMaterial({
    uniforms:mundo.ambiente.mat.uniforms,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float relogio,altura;
      varying float pulso,fase;
      void main(){
        fase=fract(position.x*.313+position.y*2.31);
        float a=relogio*(.43+fase*.59)+position.z;
        vec3 p=position+vec3(1.4*sin(a),.44*sin(2.7*a),1.36*cos(.78*a));
        vec4 v=modelViewMatrix*vec4(p,1.);
        pulso=(.32+.68*pow(.5+.5*cos(3.*a),2.))*(1.-smoothstep(48.,93.,-v.z));
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(altura*(.18+.47*fase)/max(.01,-v.z),1.,50.);
      }`,
    fragmentShader:`
      varying float pulso,fase;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        vec3 c=mix(vec3(.19,1.,1.),vec3(1.,.65,.2),step(.54,fase));
        gl_FragColor=vec4(c,pulso*(.58*exp(-6.*d*d)+4.7*exp(-78.*d*d)));
      }`
  });
  const nuvem=new T.Points(geo,mat);
  nuvem.name='Vagalumes';
  nuvem.userData.ownGeo=true;
  grupo.add(nuvem);
}
