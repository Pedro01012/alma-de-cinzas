import { G } from '../state.js';
import { pantano, leito } from './pantano.js';
import { clareira, TRILHA } from './arvore-morta.js';
import { Fauna } from './fauna.js';
import { margens } from './margens.js';
import { cultivo, semear } from './campos.js';
import { dentroDaVila, pedraFria } from './pedra-fria.js';
import { ponte, pisoPonte } from './ponte.js';
import { litoral, pisoCais } from './litoral.js';
import { marcos } from './marcos.js';
// Valdoria — o reino dos vivos. Mundo aberto grande (≈2,5 km), com biomas, rios, estradas e marcos.
import { valeClaro } from './vale-claro.js';
import * as THREE from 'three';
import { fbm, ridged, noise2, smooth, lerp, gauss, distPoly, clamp, C } from '../util.js';
import { makeAtmo, blendAtmo, cloneAtmo } from '../sky.js';

export const PLACES = {
  valeClaro: { x: -80, z: 700 }, pedraFria: { x: 480, z: 420 }, floresta: { x: -640, z: 200 }, circulo: { x: -830, z: 150 },
  montanhas: { x: 740, z: -20 }, mina: { x: 880, z: -140 }, fortaleza: { x: 0, z: -860 }, pantano: { x: -700, z: -640 },
  encruz: { x: -770, z: -700 }, abismo: { x: 770, z: -770 }, pico: { x: 330, z: -330 }, farol: { x: -400, z: 1000 },
  arvore: { x: -300, z: -250 }, encruzInicio: { x: -60, z: 520 },
};
export const RIVER1 = [[780, -440], [600, -270], [430, -110], [300, 60], [160, 250], [40, 410], [-110, 515], [-250, 610], [-335, 760], [-385, 900], [-425, 1080]];
export const RIVER2 = [[-780, 70], [-640, 180], [-490, 330], [-340, 495], [-250, 610]];
export const FORDS = [[-70, 470], [330, 30], [-190, 560], [-455, 372]];
const LITORAL = [[-80,700],[-80,750],[-156,804],[-244,846],[-312,895],[-341,935],[-374,958],[-400,1000]];
export const ROADS = [
  [[-80, 700], [20, 660], [150, 620], [290, 540], [400, 470], [480, 420]],
  [[-80, 700], [-130, 640], [-190, 560], [-300, 490], [-430, 400], [-560, 300], [-700, 210], [-830, 150]],
  [[480, 420], [540, 300], [620, 170], [720, 40], [820, -70], [880, -140]],
  [[-80, 700], [-70, 600], [-60, 520], [-30, 380], [10, 160], [10, -100], [-10, -380], [0, -640], [0, -860]],
  [[-60, 520], [60, 440], [190, 330], [290, 150], [330, 30], [330, -150], [330, -330]],
  [[0, -640], [-200, -640], [-420, -680], [-640, -690], [-770, -700]],
  [[0, -640], [220, -690], [440, -720], [640, -750], [770, -770]],
  LITORAL,
];
const _p = [-60, 520];

// ---------- zonas (com distorção de domínio para bordas orgânicas) ----------
const Z = { x: 1e9, z: 1e9, forest: 0, mount: 0, swamp: 0, burnt: 0, fort: 0, peak: 0, plains: 1, coast: 0 };
export function zones(x, z) {
  if (Z.x === x && Z.z === z) return Z;
  Z.x = x; Z.z = z;
  const wx = x + fbm(x * 0.0025, z * 0.0025, 2) * 140, wz = z + fbm(x * 0.0025 + 40, z * 0.0025, 2) * 140;
  const zone = (cx, cz, r) => 1 - smooth(r * 0.45, r, Math.hypot(wx - cx, wz - cz));
  const groves = smooth(0.26, 0.62, fbm(x * 0.0032 + 50, z * 0.0032 - 20, 3)) * 0.7;
  Z.mount = Math.max(zone(740, -20, 500), zone(-40, -1000, 380) * 0.9, zone(330, -330, 210) * 0.6);
  Z.swamp = zone(-700, -640, 400);
  Z.burnt = Math.max(zone(770, -790, 330), zone(-80, 700, 150) * 0.5);
  Z.fort = zone(0, -860, 300);
  Z.peak = zone(330, -330, 200);
  Z.forest = Math.max(zone(-640, 200, 440), groves * (1 - Z.mount) * (1 - Z.swamp));
  Z.coast = smooth(840, 960, z);
  Z.plains = clamp(1 - Z.forest - Z.mount - Z.swamp - Z.burnt, 0, 1);
  return Z;
}

// ---------- relevo ----------
function riverD(x, z) { return Math.min(distPoly(x, z, RIVER1), distPoly(x, z, RIVER2)); }
function fordMask(x, z) {
  let m = 0;
  for (let i = 0; i < FORDS.length; i++) { const d = Math.hypot(x - FORDS[i][0], z - FORDS[i][1]); m = Math.max(m, 1 - smooth(9, 24, d)); }
  return m;
}
function roadD(x, z) {
  let d = x> -340 && x<50 && z> -290 && z< -60 ? distPoly(x,z,TRILHA)*1.65 : 1e9;
  for (let i = 0; i < ROADS.length; i++) d = Math.min(d,distPoly(x,z,ROADS[i]));
  return d;
}
export { roadD, riverD };

const LAND = []; // regiões planas (marcos): {x,z,r,pad,y?}
export function addFlat(x, z, r, pad, y) { LAND.push({ x, z, r, pad, y }); }
export function clearFlats() { LAND.length = 0; }

const centro = PLACES.valeClaro;
addFlat(centro.x, centro.z, 44, 24);
addFlat(PLACES.pedraFria.x, PLACES.pedraFria.z,68,28);
addFlat(centro.x+13, centro.z-57, 6, 9);
addFlat(PLACES.fortaleza.x, PLACES.fortaleza.z, 48, 27);
addFlat(PLACES.circulo.x, PLACES.circulo.z, 14, 8);
addFlat(PLACES.arvore.x, PLACES.arvore.z, 15, 12);
const areaConstruida = (x,z) => (x-PLACES.arvore.x)**2+(z-PLACES.arvore.z)**2<16**2 ||
  (Math.abs(x-PLACES.pantano.x)<8 && z>PLACES.pantano.z-56 && z<PLACES.pantano.z+16) ||
  cultivo(x,z)>-4 || dentroDaVila(x-480,z-420) ||
  (x+400)**2+(z-1000)**2 < 21**2 ||
  (x>=-376 && x<=-337 && Math.abs(z-1008)<7) ||
  (x-PLACES.circulo.x)**2 + (z-PLACES.circulo.z)**2 < 15*15 ||
  (x-PLACES.fortaleza.x)**2 + (z-PLACES.fortaleza.z)**2 < 52*52 ||
  (x-centro.x)**2 + (z-centro.z)**2 < 43*43 ||
  (x-centro.x-13)**2 + (z-centro.z+57)**2 < 11*11;

function baseHeight(x, z, low = false) {
  let h = 17 + fbm(x * 0.0008 + 3.1, z * 0.0008 - 1.7, 4) * 24;
  h += fbm(x * 0.0055 + 9, z * 0.0055 + 2, 3) * 4.2;
  if (!low) h += fbm(x * 0.028, z * 0.028, 2) * 0.55;
  const zn = zones(x, z);
  if (zn.mount > 0.001) h += zn.mount * (ridged(x * 0.0028 + 5, z * 0.0028, low ? 3 : 4) * 100 + 18);
  if (zn.fort > 0.001) h = lerp(h, 58 + fbm(x * 0.01, z * 0.01, 3) * 5, zn.fort * 0.9);
  if (zn.peak > 0.001) h += zn.peak * (135 + ridged(x * 0.006, z * 0.006, 3) * 40);
  const sw = zn.swamp; if (sw > 0.001) h = lerp(h, 2.6 + fbm(x * 0.02, z * 0.02, 3) * 1.6, sw * 0.88);
  const bu = zones(x, z).burnt; if (bu > 0.2 && x > 400) { const ch = Math.hypot(x - 770, z + 790); h -= (1 - smooth(60, 230, ch)) * 42; }
  return h;
}
const SIZE = 1300;
export function height(x, z) {
  let h = baseHeight(x, z);
  // estradas: suaviza o terreno
  const rd = roadD(x, z);
  if (rd < 22) { const hl = baseHeight(x, z, true); h = lerp(h, hl, (1 - smooth(5, 22, rd)) * 0.85); }
  // marcos planos
  for (let i = 0; i < LAND.length; i++) {
    const f = LAND[i], d = Math.hypot(x - f.x, z - f.z);
    if (d < f.r + f.pad) { if (f.y === undefined) f.y = baseHeight(f.x, f.z, true); h = lerp(h, f.y, 1 - smooth(f.r, f.r + f.pad, d)); }
  }
  // rios (vale em V com vaus)
  const d = riverD(x, z);
  if (d < 260) {
    const fm = fordMask(x, z);
    const bed = lerp(-1.7 - noise2(x * 0.03, z * 0.03) * 0.3, -0.38, fm);
    const wid = lerp(7, 5, fm);
    const vh = bed + Math.max(0, d - wid) * (0.16 + fm * 0.05);
    const k = 6; const a = Math.max(k - Math.abs(h - vh), 0) / k; h = Math.min(h, vh) - a * a * k * 0.25;
  }
  // litoral sul e muralha de montanhas nas outras bordas
  h -= smooth(860, 1100, z) * 42;
  const edge = Math.max(Math.abs(x), -z);
  if (edge > 1060) h += smooth(1060, 1230, edge) * (110 + ridged(x * 0.004, z * 0.004, 3) * 70);
  if (z > 960) h -= smooth(960, 1100, z) * 10;
  // A estrada sobe por um espigão de pedra. A enseada a leste termina no cais.
  if (z>862 && z<1080 && x>-480 && x< -245) {
    const dx=x-PLACES.farol.x, dz=z-PLACES.farol.z;
    const d=Math.hypot(dx,dz), faixa=distPoly(x,z,LITORAL);
    const n=noise2(x*.053,z*.053);
    const costao=8 - Math.max(0,d-18+n*3)*.39 - Math.max(0,d-40)*.68;
    const crista=1.94+smooth(921,985,z)*6.06 - Math.max(0,faixa-5+n*1.8)*.45;
    const praia=1.18 - Math.max(0,Math.hypot(dx-35,dz-8)-6)*.29;
    const litoral=Math.max(costao,crista,praia);
    const peso=smooth(862,894,z)*(1-smooth(45,66,faixa));
    h=lerp(h,Math.max(h,litoral),peso);
  }
  return leito(x-PLACES.pantano.x,z-PLACES.pantano.z,h);
}

// ---------- cores ----------
const cGrassLo = C('#6f9a2f'), cGrassHi = C('#b1cf4e'), cDry = C('#cdb55c'), cForestLo = C('#27431f'), cForestHi = C('#3f6a2c');
const cSwampLo = C('#34452a'), cSwampHi = C('#5c6a3a'), cRockLo = C('#68635b'), cRockHi = C('#a79f91'), cSnow = C('#f2f6fb');
const cSand = C('#d9c690'), cWet = C('#8f8160'), cAshLo = C('#2f2c2a'), cAshHi = C('#6a6058'), cEmber = C('#84391b'), cRoad = C('#a88e63'), cRoadDk = C('#86704d');
const cBank = C('#6c5c3c'), cMud = C('#4b412c');
const _t = new THREE.Color();
export function color(x, z, h, ny, out, size) {
  const zn = zones(x, z);
  const n = fbm(x * 0.012, z * 0.012, 3) * 0.5 + 0.5, n2 = noise2(x * 0.055, z * 0.055) * 0.5 + 0.5;
  out.copy(cGrassLo).lerp(cGrassHi, smooth(0.25, 0.85, n));
  const dry = smooth(0.52, 0.8, fbm(x * 0.004 + 30, z * 0.004, 3) * 0.5 + 0.5) * zn.plains;
  out.lerp(cDry, dry * 0.7);
  if (zn.forest > 0.01) out.lerp(_t.copy(cForestLo).lerp(cForestHi, n2), clamp(zn.forest * 0.88, 0, 0.88));
  if (zn.swamp > 0.01) out.lerp(_t.copy(cSwampLo).lerp(cSwampHi, n2), clamp(zn.swamp * 0.9, 0, 0.9));
  if (zn.burnt > 0.01) { out.lerp(_t.copy(cAshLo).lerp(cAshHi, n2), clamp(zn.burnt * 0.92, 0, 0.92)); const em = smooth(0.7, 0.95, noise2(x * 0.03, z * 0.03) * 0.5 + 0.5) * zn.burnt; out.lerp(cEmber, em * 0.45); }
  const slope = 1 - ny;
  const rockAmt = smooth(0.2, 0.42, slope) + smooth(70, 120, h) * 0.5 * zn.mount;
  out.lerp(_t.copy(cRockLo).lerp(cRockHi, n2), clamp(rockAmt, 0, 1) * 0.95);
  const snow = smooth(105, 150, h + n * 14) * (1 - smooth(0.3, 0.6, slope));
  out.lerp(cSnow, snow);
  // margem dos rios e praia
  const wl = smooth(2.0, 0.0, h);
  if (wl > 0) out.lerp(h < 0.12 ? (h < -0.3 ? cMud : cWet) : (z > 880 ? cSand : cBank), wl * 0.85);
  if (z > 860) out.lerp(cSand, smooth(0, 14, 16 - h) * 0.9 * zn.coast);
  if (z>890 && x< -275) {
    const relva = smooth(1.4,5,h) * (1-smooth(42,60,Math.hypot(x+400,z-1000)));
    out.lerp(_t.copy(cGrassLo).lerp(cDry,n2*.67),relva*.87);
  }
  const campo=cultivo(x,z);
  if(campo>-1.5) out.lerp(_t.copy(cRoadDk).lerp(cDry,.38+.56*n2),smooth(-1.5,1.5,campo));
  // estradas
  const rd = roadD(x, z);
  if (rd < 7) out.lerp(_t.copy(cRoad).lerp(cRoadDk, n2), (1 - smooth(2.4, 6.5, rd)) * 0.92);
  if (dentroDaVila(x-480,z-420)) {
    const peso=1-smooth(36,58,Math.hypot(x-480,z-420));
    out.lerp(_t.copy(cRockLo).lerp(cRoadDk,n2),.45+.52*peso);
  }
  const dx=x-PLACES.arvore.x, dz=z-PLACES.arvore.z;
  if(dx*dx+dz*dz<20*20){
    const sombra=1-smooth(2.6,7.5,Math.hypot(dx-2,dz+6)+n2*1.9);
    const horta=1-smooth(1.6,4,Math.hypot(Math.abs(dx-1.05)-7.95,dz-2.14+dx*.185));
    out.lerp(cMud,Math.max(sombra*.9,horta*.82));
  }
  const prac = Math.hypot(x-centro.x,z-centro.z);
  if ((x-PLACES.fortaleza.x)**2 + (z-PLACES.fortaleza.z)**2 < 52*52) {
    const dist = Math.hypot(x-PLACES.fortaleza.x, z-PLACES.fortaleza.z);
    out.lerp(_t.copy(cAshLo).lerp(cAshHi,n2), (1-smooth(33,52,dist))*0.85);
  }
  if (prac < 18) out.lerp(cRoadDk, 1-smooth(10,18,prac));
  // escurece o fundo dos vales (oclusão ambiente falsa)
  const vv = 0.84 + 0.16 * smooth(-2, 9, h);
  out.multiplyScalar(vv);
  return rd;
}

// ---------- flora ----------
const noRoad = (x, z) => !areaConstruida(x,z) && roadD(x, z) > 7;
const naMata=(x,z)=>x< -210 && x> -1080 && z> -212 && z<626 &&
  zones(x,z).forest>.38 && !areaConstruida(x,z);
const dry = (h) => h > 0.5;
export const flora = {
  seed: 11, semear,
  palette: {},
  species: [
    { sp: 'oak', cell: 6.2, scale: [0.85, 1.35], big: true, w: (x, z, h, ny) => { const f = zones(x, z); return (ny > 0.8 && dry(h) && noRoad(x, z)) ? f.forest * 0.7 + f.plains * 0.025 : 0; } },
    { sp: 'birch', cell: 8, scale: [0.9, 1.3], w: (x, z, h, ny) => { const f = zones(x, z); return (ny > 0.82 && dry(h) && noRoad(x, z) && h < 90) ? f.plains * 0.16 + f.forest * 0.2 : 0; } },
    { sp: 'pine', cell: 6, scale: [0.8, 1.5], w: (x, z, h, ny) => { const f = zones(x, z); return (ny > 0.72 && h > 1 && h < 110 && noRoad(x, z)) ? f.mount * 0.85 + f.forest * 0.12 + f.fort * 0.1 : 0; } },
    { sp: 'dead', cell: 8.5, scale: [0.85, 1.4], w: (x, z, h, ny) => { const f = zones(x, z); return (ny > 0.78 && dry(h) && noRoad(x, z)) ? f.swamp * 0.55 + f.burnt * 0.45 + f.fort * 0.08 : 0; } },
    { sp: 'willow', cell: 14, scale: [0.9, 1.3], w: (x, z, h, ny) => (h > 0.4 && h < 4.5 && ny > 0.85 && riverD(x, z) < 60 && noRoad(x, z)) ? 0.55 : 0 },
    { sp: 'bush', cell: 5, maxLod: 1, scale: [0.7, 1.3], w: (x, z, h, ny) => { const f = zones(x, z); return (ny > 0.8 && dry(h) && noRoad(x, z)) ? 0.08 + f.forest * 0.3 + f.plains * 0.08 : 0; } },
    { sp: 'rock', cell: 5.5, maxLod: 1, scale: [0.6, 1.6], shadow: true, w: (x, z, h, ny) => { const f = zones(x, z); return dry(h) && noRoad(x, z) ? 0.03 + (1 - ny) * 1.6 + f.mount * 0.14 + f.burnt * 0.1 : 0; } },
    { sp: 'boulder', cell: 24, maxLod: 2, scale: [0.8, 1.6], w: (x, z, h, ny) => { const f = zones(x, z); return dry(h) && noRoad(x, z) && h < 135 ? 0.04 + f.mount * 0.28 + f.burnt * 0.15 : 0; } },
    { sp: 'reed', cell: 3.6, maxLod: 0, shadow: false, scale: [0.8, 1.3], w: (x, z, h, ny) => (h > -0.4 && h < 0.7 && ny > 0.8) ? 0.8 : 0 },
    { sp: 'flores', cell: 3.7, maxLod: 0, shadow: false, scale: [.8,1.27], w(x,z,h,ny) {
      if(ny<.88 || h<.67 || h>76 || areaConstruida(x,z)) return 0;
      const d=roadD(x,z), f=zones(x,z);
      if(d<3.75 || f.swamp>.32 || f.burnt>.3 || f.coast>.31) return 0;
      return (d<7?.74:.31)*smooth(-.23,.3,noise2(x*.042,z*.042));
    } },
    {sp:'samambaia',cell:5.15,maxLod:0,shadow:false,regiao:naMata,scale:[.64,1.38],
      w:(x,z,h,ny)=>h>.59 && ny>.91 && roadD(x,z)>4.8?.39:0},
    {sp:'cogumelos',cell:7,maxLod:0,regiao:naMata,scale:[.65,1.16],
      w:(x,z,h,ny)=>h>.65 && ny>.973 && roadD(x,z)>4.6?.39:0},
    {sp:'serrapilheira',cell:2.87,maxLod:0,shadow:false,regiao:(x,z)=>naMata(x,z) && roadD(x,z)<6,
      w:(x,z,h,ny)=>h>.29 && ny>.982?.67:0},
  ],
  grass: {
    count: 1800, lo: C('#7aa63a'), hi: C('#d4e46e'),
    w: (x, z, h, ny) => { const f = zones(x, z); if (ny < 0.8 || h > 95 || areaConstruida(x,z) || roadD(x, z) < 4.5) return 0; return clamp(0.2 + f.plains * 0.7 + f.forest * 0.45 - f.burnt * 0.8 - f.swamp * 0.3 - f.mount * 0.35, 0, 1); },
  },
};

// ---------- atmosfera: ciclo dia/noite ----------
const sd = (phi) => new THREE.Vector3(Math.cos(phi) * 0.82, Math.sin(phi) * 0.95, 0.42).normalize();
const KEYS = [
  [-Math.PI / 2, { top: '#040918', mid: '#0a1430', horizon: '#18254a', ground: '#0a1020', sunCol: '#7c93da', sunInt: 0.7, hemiSky: '#2a3d72', hemiGround: '#0c121e', hemiInt: 0.5, fogCol: '#0d1528', fogDen: 0.0017, cloudCol: '#38456a', cloudShade: '#0d1222', cloud: 0.38, stars: 1, exposure: 1.2, bloomS: 0.8, envInt: 0.35, sat: 1.0, vignette: 0.5, tint: '#d8e2ff' }],
  [-0.4, { top: '#101a42', mid: '#34406e', horizon: '#6a5a86', ground: '#141a30', sunCol: '#8aa0e0', sunInt: 0.5, hemiSky: '#3a4a86', hemiGround: '#181a26', hemiInt: 0.5, fogCol: '#4a4a74', fogDen: 0.0018, cloudCol: '#8a78a0', cloudShade: '#2a2a4a', cloud: 0.45, stars: 0.5, exposure: 1.15, bloomS: 0.7, envInt: 0.4, tint: '#ece4ff' }],
  [0.06, { top: '#4a5a98', mid: '#dc8c7c', horizon: '#ffc48a', ground: '#4a3a3a', sunCol: '#ffb070', sunInt: 2.5, hemiSky: '#a8a8d8', hemiGround: '#5a4440', hemiInt: 0.85, fogCol: '#eab494', fogDen: 0.0021, cloudCol: '#ffd2b4', cloudShade: '#8a6a82', cloud: 0.55, stars: 0, exposure: 1.0, bloomS: 0.65, envInt: 0.6, sat: 1.14, tint: '#fff0e2' }],
  [0.6, { top: '#3a70c8', mid: '#86b4ee', horizon: '#e4ecfa', ground: '#586a40', sunCol: '#fff0cc', sunInt: 3.4, hemiSky: '#a8c8ff', hemiGround: '#6a7a3a', hemiInt: 1.0, fogCol: '#c8dcee', fogDen: 0.0014, cloudCol: '#ffffff', cloudShade: '#a4b0c8', cloud: 0.5, stars: 0, exposure: 1.0, bloomS: 0.5, envInt: 0.7 }],
  [Math.PI / 2, { top: '#2c70d8', mid: '#72aef0', horizon: '#d2e6ff', ground: '#586a40', sunCol: '#fff4d8', sunInt: 3.8, hemiSky: '#a8c8ff', hemiGround: '#6a7a3a', hemiInt: 1.05, fogCol: '#bcd4ec', fogDen: 0.0013, cloudCol: '#ffffff', cloudShade: '#a0acc4', cloud: 0.5, stars: 0, exposure: 1.0, bloomS: 0.45, envInt: 0.75 }],
  [2.55, { top: '#234999', mid: '#639cde', horizon: '#ffe3c6', ground: '#516348', sunCol: '#ffda9f', sunInt: 3.55, hemiSky: '#a1c6ff', hemiGround: '#8b7973', hemiInt: 1.12, fogCol: '#babfdb', fogDen: 0.0016, cloudCol: '#ffefd6', cloudShade: '#8d94b2', cloud: 0.5, stars: 0, exposure: 1.04, bloomS: 0.43, envInt: 0.62, sat: 1.06, tint: '#fffaf4' }],
  [3.12, { top: '#2b3472', mid: '#d8664a', horizon: '#ffae5a', ground: '#4a3028', sunCol: '#ff9650', sunInt: 2.8, hemiSky: '#8a88c0', hemiGround: '#5a3a2c', hemiInt: 0.78, fogCol: '#e09a6a', fogDen: 0.0019, cloudCol: '#ffb084', cloudShade: '#6a486a', cloud: 0.62, stars: 0.05, exposure: 1.0, bloomS: 0.7, envInt: 0.55, sat: 1.16, tint: '#ffeadc' }],
  [3.55, { top: '#121c48', mid: '#46407a', horizon: '#9a5a7a', ground: '#1c1a2c', sunCol: '#8c9ee0', sunInt: 0.5, hemiSky: '#3a4a86', hemiGround: '#1a1a26', hemiInt: 0.55, fogCol: '#4a4070', fogDen: 0.0018, cloudCol: '#8a6a96', cloudShade: '#2a2646', cloud: 0.5, stars: 0.4, exposure: 1.15, bloomS: 0.75, envInt: 0.4, tint: '#ece0ff' }],
];
const KEYATMO = KEYS.map(([p, o]) => [p, makeAtmo({ ...o, sunDir: sd(p) })]);
KEYATMO.push([-Math.PI / 2 + Math.PI * 2, KEYATMO[0][1]]);
const _a = cloneAtmo(KEYATMO[0][1]);
// phase: ângulo do sol em radianos
export function atmoAt(phase) {
  let p = phase; while (p < -Math.PI / 2) p += Math.PI * 2; while (p >= Math.PI * 1.5) p -= Math.PI * 2;
  let i = 0; while (i < KEYATMO.length - 2 && p >= KEYATMO[i + 1][0]) i++;
  const [p0, a0] = KEYATMO[i], [p1, a1] = KEYATMO[i + 1];
  const t = clamp((p - p0) / (p1 - p0), 0, 1), s = t * t * (3 - 2 * t);
  blendAtmo(_a, a0, a1, s);
  _a.sunDir.copy(sd(p));
  return _a;
}

export default {
  id: 'valdoria', name: 'Valdoria', size: SIZE, waterLevel: 0,
  waterStyle: { style: 0, brejo:PLACES.pantano, deep: '#0c4a68', shallow: '#3aa3a8', opacity: 0.82, speed: 1 },
  height, color, flora, zones,
  piso(x,z,h) { return pisoPonte(x,z,pisoCais(x,z,h)); },
  chunkProps(mundo, chunk, grupo, lod) {
    if(mundo.ambiente && mundo.group)mundo.ambiente.fauna??=new Fauna(mundo.group,height,G.settings.quality);
    pantano(mundo,chunk,grupo,lod,PLACES.pantano);
    clareira(mundo,chunk,grupo,lod,PLACES.arvore);
    valeClaro(mundo, chunk, grupo, lod, centro);
    marcos(mundo, chunk, grupo, lod, PLACES);
    litoral(mundo,chunk,grupo,lod,PLACES.farol);
    ponte(mundo,chunk,grupo,lod);
    margens(mundo,chunk,grupo,lod,riverD,roadD);
    pedraFria(mundo,chunk,grupo,lod,PLACES.pedraFria);
  },
  dayCycle: true,
};
