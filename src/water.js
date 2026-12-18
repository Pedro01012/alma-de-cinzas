// Água / lava / mar de nuvens: um plano gigante que segue a câmera, com shader próprio compatível com a névoa.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { G } from './state.js';

const VERT = `
#include <fog_pars_vertex>
varying vec3 vWP;
#ifdef ESPELHO
  varying vec4 vEspelho;
  uniform mat4 textureMatrix;
#endif
void main(){
  #ifdef ESPELHO
    vEspelho=textureMatrix*vec4(position,1.);
  #endif
  vec4 wp = modelMatrix * vec4(position, 1.0); vWP = wp.xyz;
  vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAG = `
#include <fog_pars_fragment>
varying vec3 vWP;
#ifdef ESPELHO
  varying vec4 vEspelho;
  uniform sampler2D tDiffuse;
  uniform float uReflexo;
#endif
#ifdef LIMBO
uniform vec4 uPassos[5];
#endif
uniform vec2 uBrejo;
uniform float uTime, uOpacity, uStyle, uSpeed, uGlowAmt;
uniform vec3 uDeep, uShallow, uHorizon, uTop, uSunDir, uSunCol, uGlow;
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x), u.y); }
float hf(vec2 p, float t){ return vn(p*0.32 + vec2(t*.11, t*.06)) + vn(p*0.85 + vec2(-t*.19, t*.12))*.5 + vn(p*2.2 + vec2(t*.3, -t*.26))*.25; }
void main(){
  float t = uTime * uSpeed;
  vec2 p = vWP.xz;
  vec3 V = normalize(cameraPosition - vWP);
  if (uStyle < 0.5) {
    float e = .14; float h0 = hf(p, t);
    float hx = hf(p + vec2(e,0.), t), hz = hf(p + vec2(0.,e), t);
    // Atenua ondulações menores que um pixel para estabilizar o reflexo distante.
    float ondulacao = mix(.28,.04,smoothstep(.028,.42,length(fwidth(p))));
    vec3 N = normalize(vec3(-(hx-h0)*ondulacao/e,1.,-(hz-h0)*ondulacao/e));
    #ifdef LIMBO
      // Cada passo fica preso à posição de contato, mesmo depois que Aldren sai.
      vec2 inclinacao=vec2(0.);
      float crista=0.;
      for(int i=0;i<5;i++){
        vec4 passo=uPassos[i];
        float idade=uTime-passo.z;
        if(idade<0. || idade>2.35 || passo.w<=0.)continue;
        vec2 delta=p-passo.xy;
        float d=length(delta), k=d-idade*1.15;
        float onda=exp(-k*k*24.)*smoothstep(.0,.18,idade)*(1.-smoothstep(.15,2.35,idade))*passo.w;
        inclinacao+=delta/max(.001,d)*cos(k*29.)*onda;
        crista+=max(0.,sin(k*29.))*onda;
      }
      N=normalize(vec3(N.x*.43+inclinacao.x*.058,1.,N.z*.43+inclinacao.y*.058));
    #endif
    float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 4.0) * 0.92 + 0.04;
    vec3 R = reflect(-V, N);
    vec3 sky = mix(uHorizon, uTop, clamp(R.y * 1.6, 0.0, 1.0));
    float var = vn(p * 0.02) ;
    vec3 body = mix(uShallow, uDeep, smoothstep(0.2, 0.8, var));
    #ifdef BREJO
      float pantano=1.-smoothstep(54.,85.,distance(p,uBrejo));
      vec3 turva=mix(vec3(.014,.052,.037),vec3(.099,.155,.056),var);
      body=mix(body,turva,pantano);
    #endif
    body *= .48 + .52*clamp(uSunCol,0.,1.);
    vec3 col = mix(body, sky, fres*.84);
    #ifdef ESPELHO
      vec2 uv=vEspelho.xy/vEspelho.w;
      vec2 desvio=vec2(N.x*.047,N.z*.072) * (.64+.36*sin(p.x*4.+t));
      vec2 borda=min(uv,1.-uv);
      float f=smoothstep(0.,.066,min(borda.x,borda.y));
      float alcance=1.-smoothstep(92.,180.,length(cameraPosition-vWP));
      vec3 reflexo=texture2D(tDiffuse,clamp(uv+desvio*f,.002,.998)).rgb;
      // Um texel inválido do espelho contaminaria a pirâmide inteira de bloom.
      if(any(isnan(reflexo)) || any(isinf(reflexo)))reflexo=col;
      col=mix(col,reflexo*vec3(.93,.99,1.),(.22+.65*fres)*f*uReflexo*alcance);
    #endif
    #ifdef LIMBO
      col+=crista*vec3(.17,.115,.28);
      col*=.69+.31*fres;
    #endif
    float spec = pow(max(dot(R, normalize(uSunDir)), 0.0), 180.0);
    col += uSunCol * spec * 2.2;
    col += uSunCol * step(0.993, vn(p * 7.0 + t * 1.3)) * fres * 0.6;
    col += uGlow * uGlowAmt * (0.35 + 0.65 * vn(p * 0.5 - t * 0.3));
    gl_FragColor = vec4(col, mix(uOpacity, 1.0, fres));
  } else if (uStyle < 1.5) {
    // lava
    float n = vn(p * 0.18 + vec2(t * 0.05, 0.0)) * 0.55 + vn(p * 0.55 - vec2(0.0, t * 0.08)) * 0.3 + vn(p * 1.6 + t * 0.12) * 0.15;
    float crust = smoothstep(0.42, 0.62, n);
    vec3 hot = mix(vec3(1.0, 0.32, 0.04), vec3(1.0, 0.85, 0.3), smoothstep(0.2, 0.0, n - 0.3));
    vec3 col = mix(hot * 2.4, uShallow * 0.5, crust);
    gl_FragColor = vec4(col, 1.0);
  } else {
    // mar de nuvens
    float n = vn(p * 0.012 + t * 0.02) * 0.55 + vn(p * 0.04 - t * 0.03) * 0.3 + vn(p * 0.13 + t * 0.05) * 0.15;
    vec3 col = mix(uDeep, uShallow, smoothstep(0.25, 0.75, n));
    col += uSunCol * 0.08 * pow(max(dot(vec3(0.,1.,0.), normalize(uSunDir)),0.),2.);
    gl_FragColor = vec4(col, 1.0);
  }
  #include <fog_fragment>
}`;

// Recorta a malha já amostrada do terreno. A profundidade interpolada segue
// exatamente a diagonal de cada triângulo, inclusive nas pequenas enseadas.
function materialMargem(agua) {
  return new THREE.ShaderMaterial({
    uniforms: agua.uniforms, fog: true, transparent: true, depthWrite: false,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 vCosta;
      void main() {
        vec4 wp = modelMatrix * vec4(position.x,0.,position.z,1.);
        vCosta = vec3(wp.xz,position.y);
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform vec3 uShallow, uHorizon;
      uniform float uTime;
      varying vec3 vCosta;
      float espuma(vec2 p) {
        vec2 t = sin(p + vec2(.3,-.2)*uTime);
        return dot(t,cos(p.yx*1.79+uTime*.31))*.25+.5;
      }
      void main() {
        float n = espuma(vCosta.xy*2.2), gr = espuma(vCosta.xy*10.);
        float fase = uTime*1.27 + n*2. + vCosta.x*.51 + vCosta.y*.23;
        float profundidade = vCosta.z;
        float onda = profundidade + .052*sin(fase) + .066*(n+gr-1.);
        float linha = (1.-smoothstep(.025,.097,abs(onda-.09)))
                    + (1.-smoothstep(.022,.075,abs(onda-.24))) * n*.62;
        float rasa = 1.-smoothstep(.04,.83,profundidade);
        float bolha = smoothstep(.58,.88,gr)*rasa;
        float branco = clamp(linha+.45*bolha,0.,1.);
        vec3 cor = mix(uShallow*1.27, uHorizon*vec3(.88,1.12,1.23), branco);
        gl_FragColor = vec4(cor, .28*rasa + branco*.6);
        #include <fog_fragment>
      }`,
  });
}

export class Water {
  constructor(world) {
    const s = world.def.waterStyle; this.mesh = null; this.world = world;
    this.trechos=[];
    if (!s) return;
    const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uOpacity: { value: s.opacity ?? 0.8 }, uStyle: { value: s.style ?? 0 }, uSpeed: { value: s.speed ?? 1 }, uGlowAmt: { value: s.glowAmt ?? 0 },
      uDeep: { value: new THREE.Color(s.deep ?? '#0b3a5a') }, uShallow: { value: new THREE.Color(s.shallow ?? '#2a8aa0') },
      uHorizon: { value: new THREE.Color('#bcd') }, uTop: { value: new THREE.Color('#58b') }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color('#fff') },
      uGlow: { value: new THREE.Color(s.glow ?? '#000') },
    }]);
    this.mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: (s.style ?? 0) === 0, depthWrite: true, fog: true });
    if(s.passos){
      this.mat.defines.LIMBO=1;
      this.passos=Array.from({length:5},()=>new THREE.Vector4(0,0,0,0));
      this.ultimo=new THREE.Vector2(Infinity,Infinity);
      this.indice=0;
      u.uPassos={value:this.passos};
    }
    if(s.brejo){
      this.mat.defines.BREJO=1;
      u.uBrejo={value:new THREE.Vector2(s.brejo.x,s.brejo.z)};
    }
    if ((s.style ?? 0)===0) this.espuma = materialMargem(this.mat);
    const geo=new THREE.PlaneGeometry(5200,5200);
    const ultra=G.settings.quality==='ultra';
    if (this.espuma && (ultra || G.settings.quality==='alto')) {
      // Uma câmera espelhada, com plano de corte na superfície e sombras reutilizadas.
      const largura=ultra?896:576;
      const espelho=this.mesh=new Reflector(geo,{textureWidth:largura,textureHeight:largura*9/16,multisample:0});
      const anterior=espelho.material;
      u.tDiffuse=anterior.uniforms.tDiffuse;
      u.textureMatrix=anterior.uniforms.textureMatrix;
      u.uReflexo={value:0};
      this.mat.defines.ESPELHO=1;
      espelho.material=this.mat;
      anterior.dispose();
      const refletir=espelho.onBeforeRender;
      const frustum=new THREE.Frustum(), matriz=new THREE.Matrix4(), caixa=new THREE.Box3();
      const nivel=world.def.waterLevel;
      espelho.onBeforeRender=(renderer,scene,camera)=>{
        u.uReflexo.value=0;
        if (camera.position.y<=nivel || camera.position.y>nivel+115) return;
        frustum.setFromProjectionMatrix(matriz.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
        // Ignora a água oculta sob o continente. Os limites consideram a altura
        // real do terreno, sem as saias verticais de correção de LOD.
        for(let i=0;i<this.trechos.length;i++) {
          const ch=this.trechos[i];
          if (ch.obsolete || !ch.built) continue;
          caixa.copy(ch.agua);
          if (caixa.distanceToPoint(camera.position)>145 || !frustum.intersectsBox(caixa)) continue;
          refletir.call(espelho,renderer,scene,camera);
          u.uReflexo.value=1;
          break;
        }
      };
    } else this.mesh=new THREE.Mesh(geo,this.mat);
    this.mesh.rotation.x=-Math.PI/2;
    this.mesh.position.y = world.def.waterLevel; this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
    world.group.add(this.mesh);
  }
  registrar(ch,pos,nv,passo) {
    if (!this.mesh?.isReflector) return;
    const y=this.world.def.waterLevel;
    let x0=Infinity, z0=Infinity, x1=-Infinity, z1=-Infinity;
    for(let i=0;i<3*nv;i+=3) {
      if (pos[i+1]>y) continue;
      x0=Math.min(x0,pos[i]); z0=Math.min(z0,pos[i+2]);
      x1=Math.max(x1,pos[i]); z1=Math.max(z1,pos[i+2]);
    }
    if(x0>x1) return;
    ch.agua=new THREE.Box3(
      new THREE.Vector3(ch.x0+x0-passo,y-.05,ch.z0+z0-passo),
      new THREE.Vector3(ch.x0+x1+passo,y+.05,ch.z0+z1+passo));
    this.trechos.push(ch);
  }
  remover(ch) {
    if (!ch.agua) return;
    const i=this.trechos.indexOf(ch);
    if (i>=0) this.trechos.splice(i,1);
    ch.agua=null;
  }
  margem(ch, pos, idx, quantidade) {
    if (!this.espuma || this.passos || ch.size > 128) return;
    const nivel = this.world.def.waterLevel;
    const pontos = [];
    for (let i=0;i<quantidade;i+=3) {
      const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
      if (Math.max(pos[a+1],pos[b+1],pos[c+1]) < nivel-.84 ||
          Math.min(pos[a+1],pos[b+1],pos[c+1]) > nivel) continue;
      for(let j=i;j<i+3;j++) {
        const k=idx[j]*3;
        pontos.push(pos[k],nivel-pos[k+1],pos[k+2]);
      }
    }
    if (!pontos.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pontos,3));
    const faixa = new THREE.Mesh(geo,this.espuma);
    faixa.name = 'Espuma da margem';
    faixa.position.y = nivel;
    faixa.renderOrder = 3;
    ch.mesh.add(faixa);
    ch.margem = faixa;
  }
  update(dt, cam) {
    if (!this.mesh) return;
    const u = this.mat.uniforms; u.uTime.value += dt;
    if(this.passos && G.player?.pos && !G.paused){
      const p=G.player.pos, dx=p.x-this.ultimo.x,dz=p.z-this.ultimo.y;
      const d=Math.hypot(dx,dz);
      if(d>3){
        for(const passo of this.passos)passo.w=0;
        this.indice=0;
        this.ultimo.set(p.x,p.z);
      }else if(d>.64 && p.y<this.world.def.waterLevel+.04){
        const lado=this.indice%2?-.125:.125;
        this.passos[this.indice%5].set(p.x+lado*dz/d,p.z-lado*dx/d,u.uTime.value,1);
        this.indice++;
        this.ultimo.set(p.x,p.z);
      }
    }
    this.mesh.position.x = Math.round(cam.x / 50) * 50; this.mesh.position.z = Math.round(cam.z / 50) * 50;
    const a = G.light && G.light.cur;
    if (a) {
      u.uHorizon.value.copy(a.horizon);
      u.uTop.value.copy(a.top);
      u.uSunDir.value.copy(a.sunDir.y >= 0 ? a.sunDir : G.light.sky.uniforms.uMoonDir.value);
      u.uSunCol.value.copy(G.light.sun.color).multiplyScalar(Math.min(1, G.light.sun.intensity * 0.55));
    }
  }
  dispose() { if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.getRenderTarget?.().dispose(); this.mat.dispose(); this.espuma?.dispose(); } }
}
