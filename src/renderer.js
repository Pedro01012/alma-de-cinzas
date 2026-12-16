// Renderer, composer (MSAA + bloom + tone mapping + grade final) e escala dinâmica de resolução.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Oclusao } from './oclusao.js';
import { G, QUALITY } from './state.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 },
    uSat: { value: 1.08 }, uContrast: { value: 1.06 }, uVignette: { value: 0.42 }, uGrain: { value: 0.007 },
    uAberr: { value: 0.0002 }, uHurt: { value: 0 }, uFade: { value: 0 }, uFadeColor: { value: new THREE.Color(0, 0, 0) },
    uTint: { value: new THREE.Color(1, 1, 1) }, uLift: { value: new THREE.Color(0, 0, 0) }, uGain: { value: new THREE.Color(1, 1, 1) },
    uDesat: { value: 0 }, uFlash: { value: 0 }, uFlashColor: { value: new THREE.Color(1, 1, 1) },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uSat, uContrast, uVignette, uGrain, uAberr, uHurt, uFade, uDesat, uFlash;
    uniform vec3 uFadeColor, uTint, uLift, uGain, uFlashColor; varying vec2 vUv;
    float hash(vec2 p){ p = fract(p*vec2(443.897,441.423)); p += dot(p,p+19.19); return fract(p.x*p.y); }
    void main(){
      vec2 c = vUv - .5; float r2 = dot(c,c);
      vec2 off = c * r2 * uAberr * 8.0;
      vec3 col; col.r = texture2D(tDiffuse, vUv + off).r; col.g = texture2D(tDiffuse, vUv).g; col.b = texture2D(tDiffuse, vUv - off).b;
      float l = dot(col, vec3(.299,.587,.114));
      col = mix(vec3(l), col, uSat * (1.0 - uDesat));
      col = (col - .5) * uContrast + .5;
      col = col * uGain + uLift; col *= uTint;
      col *= 1.0 - uVignette * smoothstep(.22, .95, length(c) * 1.45);
      col = mix(col, vec3(.62,.03,.04), uHurt * smoothstep(.15, .95, length(c) * 1.6));
      col = mix(col, uFlashColor, uFlash);
      col += (hash(vUv * vec2(1920.,1080.) + fract(uTime) * 91.7) - .5) * uGrain;
      col = mix(col, uFadeColor, uFade);
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }`,
};

export function createRenderer(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false, alpha: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x05060a, 1);
  container.appendChild(renderer.domElement);
  G.renderer = renderer;
  G.resScale = 1;
  return renderer;
}

export function buildComposer(scene, camera) {
  const renderer = G.renderer;
  const q = QUALITY[G.settings.quality] || QUALITY.alto;
  if (G.composer) {
    for (const pass of G.composer.passes) pass.dispose?.();
    G.composer.dispose();
    G.composer = null;
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2) * q.pr * G.resScale;
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: q.msaa });
  const oclusao = q.msaa >= 4;
  if (oclusao) rt.depthTexture = new THREE.DepthTexture(size.x, size.y);
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(dpr);
  composer.setSize(window.innerWidth, window.innerHeight);
  const rp = new RenderPass(scene, camera);
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.55, 0.6, 0.85);
  bloom.enabled = q.bloom;
  const out = new OutputPass();
  const grade = new ShaderPass(GradeShader);
  composer.addPass(rp);
  if (oclusao) composer.addPass(new Oclusao(camera, G.settings.quality === 'ultra' ? 20 : 12));
  composer.addPass(bloom); composer.addPass(out); composer.addPass(grade);
  G.composer = composer; G.bloom = bloom; G.grade = grade.uniforms; G.renderPass = rp;
  return composer;
}

export function resize() {
  if (!G.renderer || !G.composer) return;
  const w = window.innerWidth, h = window.innerHeight;
  G.renderer.setSize(w, h);
  G.composer.setSize(w, h);
  if (G.camera) { G.camera.aspect = w / h; G.camera.updateProjectionMatrix(); }
}

// Escala dinâmica: mantém a taxa de quadros estável em máquinas mais fracas.
let ftAcc = 0, ftN = 0, cool = 0;
export function adaptiveScale(dt) {
  if (!G.settings.adaptive && G.settings.adaptive !== undefined) return;
  ftAcc += dt; ftN++; cool -= dt;
  if (ftN < 90) return;
  const avg = ftAcc / ftN; ftAcc = 0; ftN = 0;
  if (cool > 0) return;
  let s = G.resScale;
  if (avg > 0.026 && s > 0.55) s = Math.max(0.55, s - 0.1);
  else if (avg < 0.0145 && s < 1) s = Math.min(1, s + 0.05);
  if (Math.abs(s - G.resScale) > 0.01) {
    G.resScale = s; cool = 4;
    const q = QUALITY[G.settings.quality] || QUALITY.alto;
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * q.pr * s;
    G.renderer.setPixelRatio(dpr); G.composer.setPixelRatio(dpr);
    G.composer.setSize(window.innerWidth, window.innerHeight);
  }
}
