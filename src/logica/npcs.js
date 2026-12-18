// NPCs (desenho §5.8): personagens que andam, olham e fazem poses sob o comando das cenas (Diretor). Não lutam e não colidem;
// ficam em G.npcs (nunca em G.enemies). A lógica decide posição e pose; o visual é o corpo de `criarModelo` (ARQUITETURA §9.1).
import * as THREE from 'three';
import { G } from '../state.js';
import { criarModelo } from '../modelos/index.js';
import { dampAngle } from '../util.js';

const ANDAR = 1.6, CORRER = 4;               // m/s
const CHEGADA = 0.4;                         // m: a menos disso do destino o NPC "chegou" e para
const OLHAR_DIST2 = 6 * 6;                   // parado, olha para o jogador a menos de 6 m
const GIRO_ANDANDO = 10, GIRO_OLHANDO = 6;   // 1/s (dampAngle): rápido ao andar, calmo ao se virar para alguém
const OLHOS_NPC = 1.5, OLHOS_JOGADOR = 1.6;  // m acima do chão: altura do ponto para onde a cabeça olha
const CHEGADA_VOO = 0.25;                    // m: a menos disso do ponto que acompanha, o NPC que voa pousou

const alturaEm = (x, z) => (G.world && typeof G.world.height === 'function' ? G.world.height(x, z) : 0);
const erro = (msg) => { throw new TypeError(`Npc: ${msg}`); };

export class Npc {
  // `modelo`: id para criarModelo (catálogo do GPT, kit ou boneco). `semente`: varia o visual de forma determinística.
  constructor({ id, modelo, x, z, yaw = 0, escala = 1, semente = 0 } = {}) {
    if (typeof id !== 'string' || !id) erro('falta o id (texto)');
    if (typeof modelo !== 'string' || !modelo) erro(`"${id}" precisa de modelo (texto)`);
    if (!Number.isFinite(x) || !Number.isFinite(z)) erro(`"${id}" precisa de x e z numéricos`);
    if (!Number.isFinite(yaw) || !(escala > 0) || !Number.isFinite(escala)) erro(`"${id}" com yaw ou escala inválidos`);
    this.id = id; this.modelo = modelo; this.escala = escala;
    this.pos = new THREE.Vector3(x, alturaEm(x, z), z);
    this.vel = new THREE.Vector3();
    this.yaw = yaw;
    this.hp = 1; this.maxHp = 1; this.alive = true; this.st = {};
    this.olharAuto = true;                                // parado e a menos de 6 m, vira-se para o jogador; as cenas desligam quando não convém
    // O estado público que o corpo lê (ARQUITETURA §9.1). Fica num objeto à parte porque `pose` aqui é o MÉTODO das cenas;
    // `pos`, `vel` e `st` são os mesmos objetos do NPC, e `yaw` é copiado a cada quadro.
    this.estado = { pos: this.pos, vel: this.vel, yaw, hp: 1, maxHp: 1, alive: true, st: this.st, pose: { anim: 'parado', t: 0, dur: 0, golpe: '', fase: 0, olhar: null } };
    this._base = 'parado';                                // pose quando não está andando (a que pose() define)
    this._dest = null; this._correr = false; this._chegou = true;
    this._segue = null;                                   // o ponto vivo que acompanha (acompanhar): { onde, suave }
    this._mira = { x: 0, y: 0, z: 0 };                    // saída de `onde` (reusada: nada de alocar por quadro)
    this._rumo = yaw;                                     // yaw de quem anda
    this._alvo = null;                                    // alvo explícito do olhar (guardado por referência: um alvo vivo é acompanhado)
    this._olhar = new THREE.Vector3();                    // o ponto do olhar, reaproveitado (nada de alocar por quadro)
    this._descartado = false; this._animarFalhou = false;
    this.corpo = criarModelo(modelo, { escala, semente });
    this.corpo.root.position.copy(this.pos);
    this.corpo.root.rotation.y = yaw;
    if (G.scene) G.scene.add(this.corpo.root);
    G.npcs.push(this);
  }

  get chegou() { return this._chegou; }

  // Anda em linha reta até (x, z); `chegou` cai na hora e volta a verdadeiro a 0,4 m do destino. Um novo irPara troca o destino.
  irPara(x, z, { correr = false } = {}) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) erro(`irPara("${this.id}") precisa de x e z numéricos`);
    if (this._descartado) return;
    this._segue = null;                                   // quem manda andar quer andar: solta o ponto que acompanhava
    this._dest = { x, z }; this._correr = !!correr; this._chegou = false;
  }

  // Acompanha um ponto vivo do mundo (o ombro de alguém, a chama da Lanterna): `onde(saida)` põe o ponto em `saida` ({x, y, z}) e devolve
  // false se não há ponto agora (aí o NPC fica onde está). Sem `suave` ele gruda no ponto a cada quadro, no ar, sem pisar no chão; com `suave`
  // (1/s) voa até ele e o segue de longe: a pose é `voar` e `chegou` só volta a verdadeiro a 0,25 m do ponto. `null` solta o NPC no chão.
  acompanhar(onde, { suave = 0 } = {}) {
    if (onde !== null && typeof onde !== 'function') erro(`acompanhar("${this.id}") precisa de uma função (saida) => boolean, ou null`);
    if (!Number.isFinite(suave) || suave < 0) erro(`acompanhar("${this.id}") com suave inválido`);
    if (this._descartado) return;
    this._dest = null;
    if (onde === null) { this._segue = null; this._chegou = true; return; }
    this._segue = { onde, suave };
    this._chegou = !(suave > 0);
  }

  // Alvo do olhar: {x, z} (guardado por referência, então um alvo que se mexe é acompanhado) ou null para soltar.
  // Parado, o corpo se vira para ele; a cabeça sempre olha na altura dos olhos. Sem alvo, vale o olharAuto.
  olhar(alvo) {
    if (alvo == null) { this._alvo = null; return; }
    if (typeof alvo !== 'object' || !Number.isFinite(alvo.x) || !Number.isFinite(alvo.z)) erro(`olhar("${this.id}") precisa de {x, z} ou null`);
    this._alvo = alvo;
  }

  // Pose-base (parado, ler, amarrada…): o que o corpo faz quando não está andando. Pose que o modelo não conhece vira parado.
  pose(anim) { this._base = typeof anim === 'string' && anim ? anim : 'parado'; }

  update(dt, jogador) {
    if (this._descartado || !(dt > 0)) return;
    const pos = this.pos, vel = this.vel, e = this.estado, pose = e.pose;
    // 1) seguir um ponto vivo (ele manda na posição, no ar) ou andar
    let movendo = false, voando = false;
    const seg = this._segue;
    if (seg) {
      let ha = false;
      try { ha = !!seg.onde(this._mira); } catch (err) {
        this._segue = null; this._chegou = true;
        console.error(`[npcs] o ponto que "${this.id}" acompanhava lançou erro; o NPC foi solto`, err);
      }
      if (ha) {
        const m = this._mira;
        if (seg.suave > 0) {
          const dx = m.x - pos.x, dy = m.y - pos.y, dz = m.z - pos.z, k = 1 - Math.exp(-seg.suave * dt);
          pos.x += dx * k; pos.y += dy * k; pos.z += dz * k;
          vel.set(dx * k / dt, dy * k / dt, dz * k / dt);
          voando = Math.hypot(dx, dy, dz) * (1 - k) > CHEGADA_VOO;
          if (voando && dx * dx + dz * dz > 1e-4) this._rumo = Math.atan2(dx, dz);
          if (!voando) vel.set(0, 0, 0);
        } else { pos.set(m.x, m.y, m.z); vel.set(0, 0, 0); }
        this._chegou = !voando;
      }
    } else if (this._dest) {
      const d = this._dest, dx = d.x - pos.x, dz = d.z - pos.z, dist = Math.hypot(dx, dz);
      if (dist <= CHEGADA) { this._dest = null; this._chegou = true; vel.set(0, 0, 0); }
      else {
        const passo = Math.min((this._correr ? CORRER : ANDAR) * dt, dist), ux = dx / dist, uz = dz / dist;   // nunca passa do destino, nem num quadro enorme
        pos.x += ux * passo; pos.z += uz * passo;
        vel.set(ux * passo / dt, 0, uz * passo / dt);
        this._rumo = Math.atan2(ux, uz);
        if (dist - passo <= CHEGADA) { this._dest = null; this._chegou = true; vel.set(0, 0, 0); }
        else movendo = true;
      }
    } else vel.set(0, 0, 0);
    if (!this._segue) pos.y = alturaEm(pos.x, pos.z);        // no ar, quem acompanha um ponto não pisa no chão
    // 2) para onde olha: o alvo explícito; senão, parado e com olharAuto, o jogador a menos de 6 m
    let temAlvo = false, tx = 0, ty = 0, tz = 0;
    const alvo = this._alvo;
    if (alvo) { tx = alvo.x; tz = alvo.z; ty = pos.y + OLHOS_NPC; temAlvo = Number.isFinite(tx) && Number.isFinite(tz); }
    else if (!movendo && this.olharAuto && jogador && jogador.pos) {
      const p = jogador.pos, dx = p.x - pos.x, dz = p.z - pos.z;
      if (dx * dx + dz * dz <= OLHAR_DIST2) { tx = p.x; tz = p.z; ty = p.y + OLHOS_JOGADOR; temAlvo = true; }
    }
    // 3) girar: andando, de frente para onde vai; parado, para quem olha (sem tremer quando o alvo está em cima dele)
    if (movendo || voando) this.yaw = dampAngle(this.yaw, this._rumo, GIRO_ANDANDO, dt);
    else if (temAlvo) {
      const dx = tx - pos.x, dz = tz - pos.z;
      if (dx * dx + dz * dz > 0.0025) this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), GIRO_OLHANDO, dt);
    }
    // 4) pose e estado público
    const anim = voando ? 'voar' : movendo ? (this._correr ? 'correr' : 'andar') : this._base;
    if (anim !== pose.anim) { pose.anim = anim; pose.t = 0; }
    pose.t += dt;
    if (temAlvo) { this._olhar.set(tx, ty, tz); pose.olhar = this._olhar; } else pose.olhar = null;
    e.yaw = this.yaw;
    // 5) o corpo: a lógica põe a raiz no lugar, o modelo só mexe nos filhos
    const root = this.corpo.root;
    root.position.copy(pos); root.rotation.y = this.yaw;
    if (!this._animarFalhou) {
      try { this.corpo.animar(e, dt); } catch (err) {         // um modelo de fora com defeito não derruba o jogo: o NPC fica como está
        this._animarFalhou = true;
        console.error(`[npcs] o modelo de "${this.id}" lançou erro em animar; o NPC fica na última pose`, err);
      }
    }
  }

  // Tira da cena e de G.npcs e libera o corpo. Seguro repetir; solta quem espera `chegou`.
  dispose() {
    if (this._descartado) return;
    this._descartado = true; this._dest = null; this._segue = null; this._chegou = true;
    const i = G.npcs.indexOf(this);
    if (i >= 0) G.npcs.splice(i, 1);
    this.corpo.root.removeFromParent();
    try { this.corpo.descartar(); } catch (err) { console.error(`[npcs] o modelo de "${this.id}" lançou erro em descartar`, err); }
  }
}

// Atualiza todos (sem alocar). Um NPC que sai da lista durante o quadro (ele mesmo ou um anterior) não faz o seguinte ser pulado.
export function atualizarNpcs(lista, dt, jogador) {
  for (let i = 0; i < lista.length; i++) {
    const n = lista[i];
    n.update(dt, jogador);
    if (lista[i] !== n) i--;
  }
}
