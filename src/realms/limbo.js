// O Limbo (desenho §5.10): onde a Morte espera. PROVISÓRIO: só o necessário para a troca de reino e o pacto funcionarem.
// O desenho de verdade — o chão, a água, os marcos, a névoa, o céu — é do GPT (src/mundo/limbo.js ou deste arquivo, como ele preferir).
// O que a lógica usa e o GPT precisa manter: `id: 'limbo'`, o ponto de chegada (`spawns.chegada`), `height()` plano em torno do centro
// (o cavaleiro anda ~100 m sem cair), `flora: null`, `dayCycle: false` e `atmo()` sem sol (`sunInt 0`, `sunCol` preto: o disco some).
import * as THREE from 'three';
import { makeAtmo } from '../sky.js';

const CHAO = -0.25;                    // m: a água (nível 0) cobre o chão em um palmo
const COR_DO_CHAO = '#2b2438';         // cinza-violeta escuro, igual em todo lugar

// A atmosfera é uma só, em qualquer hora do dia: o Limbo não tem hora. Sem sol, quem ilumina é o céu (hemiInt) e a névoa.
const ATMO = makeAtmo({
  top: '#1a0f33', mid: '#3a2466', horizon: '#6a4a9a', ground: '#120a22',
  sunDir: new THREE.Vector3(0.2, 0.9, 0.3), sunCol: '#000000', sunInt: 0, sunSize: 0.045,
  hemiSky: '#9a7ce0', hemiGround: '#1e1236', hemiInt: 1.5,
  fogCol: '#2a1b50', fogDen: 0.014,
  cloud: 0, stars: 0, haze: 1,
  exposure: 1.0, envInt: 0.5,
  bloomS: 0.4, bloomR: 0.6, bloomT: 0.85,
  sat: 1.1, contrast: 1.1, vignette: 0.55,
});

export default {
  id: 'limbo',
  name: 'Limbo',
  size: 160,                            // meia-largura; as paredes invisíveis ficam a size − 8
  waterLevel: 0,
  waterStyle: { style: 0, deep: '#010004', shallow: '#06030c', opacity: 0.96, speed: 0.22 },
  height: () => CHAO,
  color(x, z, h, ny, out) { out.set(COR_DO_CHAO); return 10; },   // 10 = longe de qualquer trilha (o terreno só usa isso para misturar a trilha)
  flora: null,
  dayCycle: false,
  music: 'limbo',
  spawns: { chegada: { x: 0, z: 40, yaw: Math.PI } },             // olhando para o centro (+Z é para onde o cavaleiro olha com yaw 0; π = para −Z)
  atmo: () => ATMO,
};
