// Física de corpos que andam (jogador e inimigos): inclinação máxima, água funda como parede, limites do mundo, colisores e chão.
// Um corpo é qualquer objeto com { pos: Vector3, vel: Vector3, radius, grounded }. Sem alocações por quadro.
import * as THREE from 'three';
import { G } from './state.js';

const _n = new THREE.Vector3();

// Parâmetros padrão (o jogador passa o seu T, que tem os mesmos nomes e pode ser ajustado em jogo)
export const BODY = { grav: 24, maxSlope: 1.25, dropFall: 0.5, deepWater: 1.2 };

// limite do mundo ou água funda demais (só bloqueia quando a nova posição é mais funda que a atual)
export function blockedAt(x, z, d0, P = BODY) {
  const wd = G.world, lim = wd.def.size - 8;
  if (x > lim || x < -lim || z > lim || z < -lim) return true;
  const d = wd.def.waterLevel - wd.height(x, z);
  return d > P.deepWater && d > d0;
}

// Avança um corpo por dt, depois de a velocidade horizontal já ter sido definida por quem o controla.
// Devolve a velocidade de impacto (m/s) se ele pousou neste passo; 0 nos demais.
export function stepBody(b, dt, P = BODY) {
  const wd = G.world, p = b.pos, v = b.vel;
  // inclinação: em terreno íngreme demais não sobe; desliza pela curva de nível
  if (b.grounded) {
    wd.normalAt(p.x, p.z, _n);
    const tan = Math.hypot(_n.x, _n.z) / Math.max(_n.y, 1e-3);
    if (tan > P.maxSlope) {
      const l = Math.hypot(_n.x, _n.z) || 1, ux = -_n.x / l, uz = -_n.z / l;          // direção morro acima
      const up = v.x * ux + v.z * uz; if (up > 0) { v.x -= ux * up; v.z -= uz * up; }
    }
  }
  // horizontal (com tentativa por eixo quando a água funda ou o limite do mundo bloqueia)
  let nx = p.x + v.x * dt, nz = p.z + v.z * dt;
  const d0 = wd.def.waterLevel - wd.height(p.x, p.z);
  if (blockedAt(nx, nz, d0, P)) {
    if (!blockedAt(nx, p.z, d0, P)) nz = p.z; else if (!blockedAt(p.x, nz, d0, P)) nx = p.x; else { nx = p.x; nz = p.z; }
    if (nx === p.x) v.x = 0;
    if (nz === p.z) v.z = 0;
  }
  p.x = nx; p.z = nz;
  wd.resolve(p, P.radius ?? b.radius);
  // vertical
  const gy = wd.height(p.x, p.z);
  let impact = 0;
  if (b.grounded) {
    if (p.y - gy > P.dropFall) { b.grounded = false; v.y = 0; } else { p.y = gy; v.y = 0; }
  }
  if (!b.grounded) {
    v.y -= P.grav * dt; p.y += v.y * dt;
    if (p.y <= gy && v.y <= 0) { impact = -v.y; p.y = gy; v.y = 0; b.grounded = true; }
  }
  return impact;
}
