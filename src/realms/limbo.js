// O Limbo do pacto. Um palmo de água negra, céu sem sol e o horizonte
// desocupado em todas as direções. A mesa chega pelo carregador de Lugares.
import * as THREE from 'three';
import { makeAtmo } from '../sky.js';

const CHAO = -0.25;                    // m: a água (nível 0) cobre o chão em um palmo
const COR_DO_CHAO = '#2b2438';         // cinza-violeta escuro, igual em todo lugar

// A atmosfera é uma só, em qualquer hora do dia: o Limbo não tem hora. Sem sol, quem ilumina é o céu (hemiInt) e a névoa.
const ATMO = makeAtmo({
  top: '#150d28', mid: '#31234f', horizon: '#997bc2', ground: '#120a22',
  sunDir: new THREE.Vector3(0.2, 0.9, 0.3), sunCol: '#000000', sunInt: 0, sunSize: 0.045,
  hemiSky: '#cebde1', hemiGround: '#433361', hemiInt: 1.91,
  fogCol: '#997bc2', fogDen: 0.012,
  veu: .91, cloud: .48, cloudCol: '#624377', cloudShade: '#201735', stars: 0, haze: 1,
  exposure: 1.0, envInt: 0.82,
  bloomS: 0.4, bloomR: 0.6, bloomT: 0.85,
  sat: 1.02, contrast: 1.06, vignette: 0.55,
});

export default {
  id: 'limbo',
  name: 'Limbo',
  size: 160,                            // meia-largura; as paredes invisíveis ficam a size − 8
  waterLevel: 0,
  waterStyle: { style: 0, passos: true, deep: '#010004', shallow: '#06030c', opacity: 0.96, speed: 0.22 },
  height: () => CHAO,
  color(x, z, h, ny, out) { out.set(COR_DO_CHAO); return 10; },   // 10 = longe de qualquer trilha (o terreno só usa isso para misturar a trilha)
  flora: null,
  dayCycle: false,
  music: 'limbo',
  spawns: { chegada: { x: 0, z: 40, yaw: Math.PI } },             // olhando para o centro (+Z é para onde o cavaleiro olha com yaw 0; π = para −Z)
  atmo: () => ATMO,
};
