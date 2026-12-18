// Céu procedural (gradiente, sol, lua, estrelas, nuvens, fenda dourada) + gerenciador de atmosfera.
import * as THREE from 'three';
import { G, QUALITY } from './state.js';
import { clamp, lerp, C, smooth } from './util.js';

const VERT = `
varying vec3 vDir;
void main(){ vDir = position; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`;

const FRAG = `
precision highp float;
varying vec3 vDir;
uniform vec3 uTop, uMid, uHorizon, uGround, uSunDir, uSunCol, uCloudCol, uCloudShade, uMoonDir, uMoonCol, uRiftDir, uRiftRight, uRiftUp, uRiftCol;
uniform float uVeu, uSunSize, uCloud, uStars, uTime, uHaze, uRift, uCloudSpeed, uBelow;
uniform vec2 uWind;
float hash21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float hash31(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),u.x), mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=p*2.03+vec2(7.1,3.7); a*=.5; } return s; }
void main(){
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.19, h));
  col = mix(col, uTop, smoothstep(0.09, 0.64, h));
  col = mix(col, uGround, smoothstep(0.0, -0.25, h) * (1.0 - uBelow) + smoothstep(0.0,-0.25,h)*uBelow*0.0);
  float sd = max(dot(d, uSunDir), 0.0);
  float disc = smoothstep(cos(uSunSize), cos(uSunSize*0.82), sd);
  col += uSunCol * (pow(sd, 5.0)*0.22 + pow(sd, 48.0)*0.55 + disc * 7.0);
  col += uSunCol * pow(sd, 2.5) * (1.0 - smoothstep(0.0, 0.55, h)) * 0.28 * uHaze;
  // estrelas e lua
  if (uStars > 0.01 && h > -0.1) {
    vec3 sp = d * 220.0; vec3 ip = floor(sp); vec3 fp = fract(sp) - 0.5;
    float hh = hash31(ip);
    float star = step(0.987, hh) * smoothstep(0.38, 0.0, length(fp));
    star *= 0.55 + 0.45 * sin(uTime * 2.0 + hh * 60.0);
    col += vec3(0.85, 0.9, 1.0) * star * uStars * smoothstep(-0.02, 0.2, h);
    float md = max(dot(d, uMoonDir), 0.0);
    col += uMoonCol * (smoothstep(cos(0.034), cos(0.028), md) * 1.6 + pow(md, 60.0) * 0.35 + pow(md, 6.0) * 0.06) * uStars;
  }
  // nuvens
  if (h > 0.0 && uCloud > 0.01 && uVeu==0.) {
    // Camadas em perspectiva. A projeção curva segura o detalhe no horizonte.
    vec2 vento=uWind*uTime*.007*uCloudSpeed;
    vec2 uv=d.xz/(.084+h*.84);
    vec2 p=uv*.82+vento;
    float frente=fbm(p*.72);
    float massa=fbm(p*2.45+frente*.73);
    float fino=fbm(uv*10.8+vento*8.7+massa*.75);
    float campo=frente*.61+massa*.30+fino*.09;
    float dens=smoothstep(1.-uCloud-.021,1.-uCloud+.098,campo);
    vec2 sol=normalize(uSunDir.xz+vec2(.0001))*.068;
    float adj=fbm((p+sol)*2.45+frente*.73);
    float luz=clamp(.58+(massa-adj)*1.91+(fino-.5)*.61,.02,1.);
    float borda=pow(1.-dens,2.)*pow(sd,4.);
    vec3 nuvem=mix(uCloudShade*.75,uCloudCol*1.17,luz)+uSunCol*(.59*borda+.16*pow(sd,10.));
    vec2 veios=uv*vec2(1.35,6.8)+vento*1.77+frente*.93;
    float cirro=smoothstep(.39,.74,fbm(veios))*smoothstep(.04,.49,h);
    col=mix(col,uCloudCol,cirro*.22);
    col=mix(col,nuvem,dens*smoothstep(.01,.22,h)*.96);
  } else if (h > 0.0 && uCloud > 0.01) {
    vec2 cuv = d.xz / (h * 0.9 + 0.13);
    cuv = cuv * 1.08 + uWind * uTime * 0.012 * uCloudSpeed;
    float n = fbm(cuv);
    float n2 = fbm(cuv * 2.3 + 3.3 + uTime * 0.004);
    float dens = smoothstep(1.0 - uCloud, 1.0 - uCloud + 0.18, n * 0.76 + n2 * 0.29);
    vec2 sstep = normalize(uSunDir.xz + 1e-4) * 0.06;
    float nl = fbm(cuv + sstep);
    float light = clamp((n - nl) * 5.2 + 0.52, 0.0, 1.0);
    vec3 cc = mix(uCloudShade, uCloudCol, light);
    cc += uSunCol * (pow(sd, 6.0) * .42 + light * .23) * (1.0 - dens * 0.75);
    col = mix(col, cc, dens * smoothstep(0.0, 0.16, h) * 0.96);
  }
  // Luz difusa entre as camadas do céu violeta. A direção em 3D evita
  // uma costura no horizonte quando a câmera completa uma volta.
  if(uVeu>0. && h>0.){
    vec2 a=d.xz/(.49+h);
    float t=uTime*.029;
    float fio=fbm(a*1.92+vec2(t,-t*.27));
    float n=fbm(a*5.4+vec2(fio*1.47+t*.18,t*.74));
    float faixa=h-.18-.109*sin(2.81*d.x-2.*d.z+t)-.34*(fio-.5);
    float halo=exp(-abs(faixa)*6.5);
    float cortina=exp(-abs(faixa+.091*(n-.5))*27.);
    float trama=vnoise(a*vec2(79.,13.)+fio*9.+t);
    vec3 lilas=mix(vec3(.27,.104,.6),vec3(.51,.18,.44),fio);
    vec3 veu=lilas*(halo*.46+cortina*.72)*(.31+.74*n+.38*trama);
    veu+=vec3(.065,.1,.21)*smoothstep(.42,.86,n)*halo;
    col+=uVeu*veu*smoothstep(0.,.085,h);
    col=mix(col,uHorizon,(1.-smoothstep(0.,.056,h))*.37);
  }
  // fenda dourada (a alma presa)
  if (uRift > 0.001) {
    float u = dot(d, uRiftRight), v = dot(d, uRiftUp), f = dot(d, uRiftDir);
    if (f > 0.0) {
      float jag = (vnoise(vec2(v * 90.0, uTime * 0.6)) - 0.5) * 0.004 + (vnoise(vec2(v * 22.0, 4.0)) - 0.5) * 0.012;
      float slit = exp(-pow((u + jag) * 70.0, 2.0)) * smoothstep(0.34, 0.0, abs(v));
      float glow = exp(-(u * u * 260.0 + v * v * 14.0));
      col += uRiftCol * (slit * 5.0 + glow * 0.55) * uRift;
    }
  }
  gl_FragColor = vec4(col, 1.0);
}`;

export class Sky {
  constructor(scene) {
    const u = (v) => ({ value: v });
    this.uniforms = {
      uTop: u(new THREE.Color()), uMid: u(new THREE.Color()), uHorizon: u(new THREE.Color()), uGround: u(new THREE.Color()),
      uSunDir: u(new THREE.Vector3(0, 1, 0)), uSunCol: u(new THREE.Color()), uSunSize: u(0.045),
      uCloudCol: u(new THREE.Color()), uCloudShade: u(new THREE.Color()), uCloud: u(0.5), uCloudSpeed: u(1),
      uMoonDir: u(new THREE.Vector3(0, -1, 0)), uMoonCol: u(new THREE.Color(0.7, 0.78, 1.0)),
      uVeu: u(0), uStars: u(0), uTime: u(0), uHaze: u(1), uWind: u(new THREE.Vector2(1, 0.35)), uBelow: u(0),
      uRift: u(0), uRiftDir: u(new THREE.Vector3(0, 0, -1)), uRiftRight: u(new THREE.Vector3(1, 0, 0)), uRiftUp: u(new THREE.Vector3(0, 1, 0)), uRiftCol: u(new THREE.Color(1.0, 0.82, 0.45)),
    };
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false });
    this.material.depthFunc = THREE.LessEqualDepth;
    const geo = new THREE.SphereGeometry(1, 40, 20);
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.scale.setScalar(3000); this.mesh.frustumCulled = false; this.mesh.renderOrder = -10;
    scene.add(this.mesh);
    this.envScene = new THREE.Scene();
    const em = new THREE.Mesh(geo, this.material); em.scale.setScalar(50); em.frustumCulled = false;
    this.envScene.add(em);
    this.pmrem = new THREE.PMREMGenerator(G.renderer);
    this.envRT = null; this.envTimer = 99;
  }
  setRift(dirVec, intensity) {
    const u = this.uniforms;
    u.uRiftDir.value.copy(dirVec).normalize();
    u.uRiftRight.value.crossVectors(new THREE.Vector3(0, 1, 0), u.uRiftDir.value).normalize();
    u.uRiftUp.value.crossVectors(u.uRiftDir.value, u.uRiftRight.value).normalize();
    u.uRift.value = intensity;
  }
  bakeEnv() {
    if (this.envRT) this.envRT.dispose();
    this.envRT = this.pmrem.fromScene(this.envScene, 0.02, 0.1, 100);
    G.scene.environment = this.envRT.texture;
  }
  update(dt, camPos) {
    this.mesh.position.copy(camPos);
    this.uniforms.uTime.value += dt;
    this.envTimer += dt;
  }
}

// ---------- Atmosfera ----------
// Estrutura: cores (THREE.Color), vetores e números. Interpolada por blendAtmo.
export function makeAtmo(o) {
  const col = (v, d) => (v instanceof THREE.Color ? v.clone() : new THREE.Color(v ?? d));
  return {
    top: col(o.top, 0x2e6fd0), mid: col(o.mid, 0x6fa8e8), horizon: col(o.horizon, 0xcfe6ff), ground: col(o.ground, 0x405040),
    sunDir: (o.sunDir || new THREE.Vector3(0.4, 0.8, 0.3)).clone().normalize(), sunCol: col(o.sunCol, 0xfff1d0), sunInt: o.sunInt ?? 3.2, sunSize: o.sunSize ?? 0.045,
    hemiSky: col(o.hemiSky, 0x9cc4ff), hemiGround: col(o.hemiGround, 0x5a6b3a), hemiInt: o.hemiInt ?? 0.9,
    fogCol: col(o.fogCol, 0xb9d3ea), fogDen: o.fogDen ?? 0.0014,
    cloudCol: col(o.cloudCol, 0xffffff), cloudShade: col(o.cloudShade, 0x9aa6bd), cloud: o.cloud ?? 0.5, stars: o.stars ?? 0, haze: o.haze ?? 1,
    exposure: o.exposure ?? 1.0, envInt: o.envInt ?? 0.6,
    bloomS: o.bloomS ?? 0.5, bloomR: o.bloomR ?? 0.6, bloomT: o.bloomT ?? 0.85,
    sat: o.sat ?? 1.08, contrast: o.contrast ?? 1.06, vignette: o.vignette ?? 0.4, tint: col(o.tint, 0xffffff), lift: col(o.lift, 0x000000), gain: col(o.gain, 0xffffff),
    veu: o.veu ?? 0, below: o.below ?? 0, shadowStrength: o.shadowStrength ?? 1,
  };
}
export function blendAtmo(out, a, b, t) {
  for (const k in a) {
    const va = a[k], vb = b[k];
    if (va instanceof THREE.Color) out[k].copy(va).lerp(vb, t);
    else if (va instanceof THREE.Vector3) out[k].copy(va).lerp(vb, t).normalize();
    else out[k] = lerp(va, vb, t);
  }
  return out;
}
export function cloneAtmo(a) {
  const o = {};
  for (const k in a) o[k] = a[k] && a[k].clone ? a[k].clone() : a[k];
  return o;
}

export class Lighting {
  constructor(scene, sky) {
    this.sky = sky;
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.00016; this.sun.shadow.radius = 1.6;
    this.sun.shadow.camera.near = 10; this.sun.shadow.camera.far = 600;
    scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x445533, 0.9);
    scene.add(this.hemi);
    scene.fog = new THREE.FogExp2(0xb9d3ea, 0.0014);
    this.fog = scene.fog;
    this.cur = null; this.extent = 80; this.fogMul = 1;
    this.setShadow(QUALITY[G.settings.quality].shadow);
    this._tmp = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._up = new THREE.Vector3();
  }
  setShadow(size) {
    this.sun.shadow.mapSize.set(size, size);
    this.sun.shadow.normalBias = 1.15 * (2 * this.extent / size);
    if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    const e = this.extent; const c = this.sun.shadow.camera;
    c.left = -e; c.right = e; c.top = e; c.bottom = -e; c.updateProjectionMatrix();
  }
  apply(a) {
    this.cur = a;
    const u = this.sky.uniforms;
    u.uTop.value.copy(a.top); u.uMid.value.copy(a.mid); u.uHorizon.value.copy(a.horizon); u.uGround.value.copy(a.ground);
    u.uSunDir.value.copy(a.sunDir); u.uSunCol.value.copy(a.sunCol); u.uSunSize.value = a.sunSize;
    u.uMoonDir.value.set(-a.sunDir.x, Math.abs(a.sunDir.y) * 0.6 + 0.25, -a.sunDir.z).normalize();
    u.uCloudCol.value.copy(a.cloudCol); u.uCloudShade.value.copy(a.cloudShade); u.uCloud.value = a.cloud; u.uStars.value = a.stars; u.uHaze.value = a.haze;
    u.uVeu.value = a.veu;
    u.uBelow.value = a.below;
    // Só trocamos o lado das sombras quando a luz direta já se apagou.
    const dia = a.sunDir.y >= 0;
    const direta = smooth(0, dia ? 0.13 : 0.25, Math.abs(a.sunDir.y));
    this.sun.color.copy(a.sunCol);
    if (!dia) this.sun.color.lerp(u.uMoonCol.value, 0.65);
    this.sun.intensity = a.sunInt * direta;
    this.hemi.color.copy(a.hemiSky); this.hemi.groundColor.copy(a.hemiGround); this.hemi.intensity = a.hemiInt + (1 - direta) * 0.35;
    this.fog.color.copy(a.fogCol); this.fog.density = a.fogDen * this.fogMul;
    G.renderer.toneMappingExposure = a.exposure;
    if (G.scene) G.scene.environmentIntensity = a.envInt;
    if (G.bloom) { G.bloom.strength = a.bloomS; G.bloom.radius = a.bloomR; G.bloom.threshold = a.bloomT; }
    const g = G.grade;
    if (g) { g.uSat.value = a.sat; g.uContrast.value = a.contrast; g.uVignette.value = a.vignette * 0.75; g.uTint.value.copy(a.tint); g.uLift.value.copy(a.lift); g.uGain.value.copy(a.gain); }
  }
  // posiciona a luz principal seguindo o alvo, com snap para evitar tremulação das sombras
  follow(target, camera) {
    const a = this.cur; if (!a) return;
    const sd = a.sunDir;
    // quando o sol está abaixo do horizonte a luz principal vira a "lua" (direção oposta)
    const d = this._tmp.copy(sd);
    if (d.y < 0) d.copy(this.sky.uniforms.uMoonDir.value);
    const texel = (this.extent * 2) / this.sun.shadow.mapSize.x;
    const right = this._right.set(d.z,0,-d.x).normalize();
    const up = this._up.crossVectors(d, right).normalize();
    let px = target.dot(right), py = target.dot(up);
    const pd = target.dot(d);
    px = Math.round(px / texel) * texel; py = Math.round(py / texel) * texel;
    const snapped = right.multiplyScalar(px).add(up.multiplyScalar(py)).addScaledVector(d,pd);
    this.sun.target.position.copy(snapped);
    this.sun.position.copy(snapped).addScaledVector(d, 300);
    this.sun.target.updateMatrixWorld();
  }
}
