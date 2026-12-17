// Folha de contato — ferramenta de desenvolvimento (NÃO faz parte do jogo).
// Mostra personagens, armas e poses de animação em quadros fixos, para conferir proporções, eixos e golpes sem precisar jogar.
// Uso:  node tools/shot.mjs out.png "__sheet.show(__sheet.seq('knight','espada','light0',[.1,.3,.5,.8]),{cols:4,az:-90})" 1500 1600 500 http://localhost:8123/sheet.html
// Célula: { kit, weapon, anim, t, az, el, dist, ty, fov, label }
//   anim: ready | walk | run | light0..3 | heavy | sprint | bash | block | draw | roll | death | collapse | stagger
//   t = 0..1 dentro da animação. az em graus: 0 = de frente, -90 = lado DIREITO do personagem (-X), 90 = lado esquerdo, 180 = de costas.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Rig, KITS } from './rig.js';
import { Animator, rollAnim, deathAnim, staggerAnim } from './anim.js';
import { getWeapon, equip, WEAPONS, poseBow, bowPose } from './weapons.js';

const D2R = Math.PI / 180;
const app = document.getElementById('app'), lbl = document.getElementById('lbl');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#586073');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;
scene.add(new THREE.HemisphereLight('#dbe6ff', '#6a5a48', 0.6));
const sun = new THREE.DirectionalLight('#fff1dc', 2.6); sun.position.set(2.5, 5, 4); scene.add(sun);
// chão e marcas de orientação: cone cinza = frente (+Z); esfera vermelha = lado direito do personagem (-X)
const ground = new THREE.Mesh(new THREE.CircleGeometry(2.4, 48), new THREE.MeshStandardMaterial({ color: '#3b3f4a', roughness: 1 }));
ground.rotation.x = -Math.PI / 2; scene.add(ground);
const nose = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 4), new THREE.MeshBasicMaterial({ color: '#c8ccd6' }));
nose.rotation.x = Math.PI / 2; nose.position.set(0, 0.04, 1.5); scene.add(nose);
const right = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: '#e0443a' }));
right.position.set(-1.5, 0.07, 0); scene.add(right);

const rigs = []; let layout = {};
function limpar() { for (const r of rigs) { scene.remove(r.rig.root); r.rig.dispose(); } rigs.length = 0; lbl.textContent = ''; }

const OVR = { roll: () => rollAnim(), death: () => deathAnim('fall'), collapse: () => deathAnim('collapse'), stagger: () => staggerAnim() };

// aplica a animação c.anim no instante c.t; devolve uma observação (texto) para o rótulo
function posar(r) {
  const { an, rig, w, c } = r; const a = c.anim || 'ready', t = Math.min(0.999, Math.max(0, c.t ?? 0.5));
  const st = { speed: 0, vF: 0, vS: 0 }; let vz = 0, nota = '';
  const golpe = (m) => { if (!m) { nota = 'sem esse golpe'; return; } an.move = m.c; an.mt = t; nota = m.nome || ''; };
  if (a === 'walk' || a === 'run') { const v = a === 'run' ? 6 : 1.5; st.speed = st.vF = vz = v; an.speedSm = v; an.run = a === 'run' ? 1 : 0; an.phase = t * Math.PI * 2; }
  else if (/^light\d$/.test(a)) golpe(w && w.lightC[+a[5]]);
  else if (a === 'heavy') golpe(w && w.heavyC);
  else if (a === 'sprint') golpe(w && w.sprintC);
  else if (a === 'bash') golpe(w && w.bashC);
  else if (a === 'block' || a === 'draw') { const h = w && (a === 'block' ? w.blockH : w.drawH); if (h) { an.setHold(h, 1); an.holdW = 1; } else nota = 'sem essa pose'; }
  else if (OVR[a]) { an.playOvr(OVR[a](), 1, true); an.ovrT = t; }
  else if (a !== 'ready') nota = 'anim desconhecida';
  if (w && w.ranged) an.extra = (P) => bowPose(P, w, an.holdW, c.k ?? 1, c.pit ?? 0, c.kick ?? 0);      // arco: k = tensão 0..1, pit = inclinação da mira, kick = coice
  an.update(1e-4, st);
  if (rig.equipped && rig.equipped.bow) poseBow(rig, an.holdW, a === 'draw' && c.arrow !== false);
  for (let i = 0; i < 40; i++) rig.updateCape(1 / 60, 0, vz, 0, an.pose.spine[0]); // assenta a capa
  return nota;
}

const cam = new THREE.PerspectiveCamera(28, 1, 0.05, 100);
function desenhar() {
  const W = innerWidth, H = innerHeight, n = rigs.length; if (!n) return;
  const cols = layout.cols || Math.ceil(Math.sqrt(n * W / H)), tw = W / cols, th = H / Math.ceil(n / cols);
  renderer.setSize(W, H);
  renderer.setScissorTest(true); renderer.setViewport(0, 0, W, H); renderer.setScissor(0, 0, W, H); renderer.clear();
  lbl.textContent = '';
  rigs.forEach((r, i) => {
    const c = r.c, s = r.rig.scale, x = (i % cols) * tw, y0 = Math.floor(i / cols) * th;
    const az = (c.az ?? 28) * D2R, el = (c.el ?? 8) * D2R, d = (c.dist ?? 4.8) * s, ty = (c.ty ?? 0.95) * s;
    cam.fov = c.fov ?? 28; cam.aspect = tw / th; cam.updateProjectionMatrix();
    cam.position.set(Math.sin(az) * Math.cos(el) * d, ty + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d); cam.lookAt(0, ty, 0);
    renderer.setViewport(x, H - y0 - th, tw, th); renderer.setScissor(x, H - y0 - th, tw, th);
    for (const q of rigs) q.rig.root.visible = q === r;
    renderer.render(scene, cam);
    const d2 = document.createElement('div'); d2.className = 'tile';
    d2.style.cssText = `left:${x}px;top:${y0}px;width:${tw}px;height:${th}px`; d2.textContent = r.texto; lbl.appendChild(d2);
  });
}

function show(cells, opts = {}) {
  limpar(); layout = opts;
  for (const c0 of cells) {
    const c = { ...opts, ...c0 }; const kit = c.kit || 'knight';
    const rig = new Rig(kit); rig.root.visible = false; scene.add(rig.root); if (rig.cape) rig.cape.useArgs = true;   // personagem parado: a corrida vira vento virtual na capa
    const an = new Animator(rig); an.t = 0;
    let w = null; if (c.weapon) { w = getWeapon(c.weapon); equip(rig, c.weapon); an.setReady(w.ready, w.readyMask); if (rig.equipped.grip2) an.grip = 1; }
    const r = { rig, an, w, c, texto: '' }; rigs.push(r);
    const nota = posar(r);
    r.texto = c.label ?? `${kit}${c.weapon ? ' · ' + c.weapon : ''} · ${c.anim || 'ready'}${c.anim && c.anim !== 'ready' ? ' ' + (c.t ?? 0.5).toFixed(2) : ''}${nota ? ' — ' + nota : ''}`;
  }
  desenhar();
  return rigs.map((r) => { // medidas (m) para conferir escala e contato com o chão
    r.rig.root.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(r.rig.root), f = (v) => +v.toFixed(2);
    return { l: r.texto, h: f(b.max.y - b.min.y), y: [f(b.min.y), f(b.max.y)], x: [f(b.min.x), f(b.max.x)], z: [f(b.min.z), f(b.max.z)] };
  });
}

const seq = (kit, weapon, anim, ts, extra = {}) => ts.map((t) => ({ kit, weapon, anim, t, ...extra }));
window.addEventListener('resize', desenhar);
window.__sheet = { show, seq, redo: desenhar, kits: Object.keys(KITS), weapons: Object.keys(WEAPONS), THREE, scene, rigs };
window.__ready = true;
