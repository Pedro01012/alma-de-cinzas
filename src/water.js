// Água / lava / mar de nuvens: um plano gigante que segue a câmera, com shader próprio compatível com a névoa.
import * as THREE from 'three';
import { G } from './state.js';

const VERT = `
#include <fog_pars_vertex>
varying vec3 vWP;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0); vWP = wp.xyz;
  vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAG = `
#include <fog_pars_fragment>
varying vec3 vWP;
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
    float e = 0.12; float h0 = hf(p, t);
    float hx = hf(p + vec2(e,0.), t), hz = hf(p + vec2(0.,e), t);
    vec3 N = normalize(vec3(-(hx-h0)/e*0.42, 1.0, -(hz-h0)/e*0.42));
    float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0) * 0.92 + 0.04;
    vec3 R = reflect(-V, N);
    vec3 sky = mix(uHorizon, uTop, clamp(R.y * 1.6, 0.0, 1.0));
    float var = vn(p * 0.02) ;
    vec3 body = mix(uShallow, uDeep, smoothstep(0.2, 0.8, var));
    vec3 col = mix(body, sky, fres);
    float spec = pow(max(dot(R, normalize(uSunDir)), 0.0), 260.0);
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

export class Water {
  constructor(world) {
    const s = world.def.waterStyle; this.mesh = null; this.world = world;
    if (!s) return;
    const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 }, uOpacity: { value: s.opacity ?? 0.8 }, uStyle: { value: s.style ?? 0 }, uSpeed: { value: s.speed ?? 1 }, uGlowAmt: { value: s.glowAmt ?? 0 },
      uDeep: { value: new THREE.Color(s.deep ?? '#0b3a5a') }, uShallow: { value: new THREE.Color(s.shallow ?? '#2a8aa0') },
      uHorizon: { value: new THREE.Color('#bcd') }, uTop: { value: new THREE.Color('#58b') }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color('#fff') },
      uGlow: { value: new THREE.Color(s.glow ?? '#000') },
    }]);
    this.mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: (s.style ?? 0) === 0, depthWrite: (s.style ?? 0) !== 0, fog: true });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(5200, 5200, 1, 1).rotateX(-Math.PI / 2), this.mat);
    this.mesh.position.y = world.def.waterLevel; this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
    world.group.add(this.mesh);
  }
  update(dt, cam) {
    if (!this.mesh) return;
    const u = this.mat.uniforms; u.uTime.value += dt;
    this.mesh.position.x = Math.round(cam.x / 50) * 50; this.mesh.position.z = Math.round(cam.z / 50) * 50;
    const a = G.light && G.light.cur;
    if (a) { u.uHorizon.value.copy(a.horizon); u.uTop.value.copy(a.top); u.uSunDir.value.copy(a.sunDir.y >= 0 ? a.sunDir : G.light.sky.uniforms.uMoonDir.value);
      u.uSunCol.value.copy(G.light.sun.color).multiplyScalar(Math.min(1, G.light.sun.intensity * 0.55)); }
  }
  dispose() { if (this.mesh) { this.mesh.geometry.dispose(); this.mat.dispose(); } }
}
