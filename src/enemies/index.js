// Registro de inimigos: `spawn(tipo, x, z, yaw)` cria o inimigo, põe na cena e registra em G.combat.
import { G } from '../state.js';
import { Enemy } from './enemy.js';
import { SOLDADO } from './legion.js';
import { GORTHAK } from './gorthak.js';

export const TIPOS = { soldado: SOLDADO, gorthak: GORTHAK };

export function spawn(tipo, x, z, yaw = 0, seed = 0) {
  const cfg = TIPOS[tipo]; if (!cfg) throw new Error('inimigo desconhecido: ' + tipo);
  const e = new Enemy(cfg, x, z, yaw, seed); G.combat.add(e);
  return e;
}
