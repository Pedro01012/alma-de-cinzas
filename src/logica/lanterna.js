// Lanterna (desenho §5.5): a chama-guia que flutua à frente de Aldren, na direção do objetivo, em linha reta.
// Só existe depois do pacto (a tecla G liga e desliga, e só com `flags.lanterna`: isso é do laço do jogo, em main.js).
// Some quando o alvo está a menos de 8 m. O visual é PROVISÓRIO: um brilho de sprite aditivo, sem luz própria (o visual final é do GPT).
// Avisa `lanterna {acesa}` quando liga ou desliga.
// Em cena a chama não guia ninguém (não há objetivo): a cena a segura num ponto vivo com `fixar(onde)` (a mão de Aldren no pacto) e a solta com `fixar(null)`.
import * as THREE from 'three';

export const DIST_DA_CHAMA = 5;   // m à frente do jogador, na direção do alvo
export const DIST_DE_CHEGADA = 8; // m: a menos disso do alvo o jogador chegou, e a chama some
const ALTURA = 1.6;               // m acima dos pés do jogador (ou do chão, se o terreno à frente for mais alto)

// Põe em `saida {x, z}` o ponto a 5 m do jogador (px, pz) na direção do alvo (ax, az) e devolve true.
// Devolve false, sem tocar em `saida`, se o alvo está a menos de 8 m, no mesmo lugar ou numa coordenada que não é número finito.
export function pontoDaLanterna(px, pz, ax, az, saida) {
  const dx = ax - px, dz = az - pz;
  const d2 = dx * dx + dz * dz;
  if (!Number.isFinite(d2) || d2 < DIST_DE_CHEGADA * DIST_DE_CHEGADA) return false;
  const k = DIST_DA_CHAMA / Math.sqrt(d2);
  saida.x = px + dx * k;
  saida.z = pz + dz * k;
  return true;
}

// Textura do brilho: miolo claro e halo largo, e alfa zero na borda (sem quadrado). Gerada no código (offline, sem DOM).
function texturaDoBrilho() {
  const N = 64, dados = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const r = Math.hypot((i + 0.5) / N * 2 - 1, (j + 0.5) / N * 2 - 1);
      const borda = Math.min(1, Math.max(0, (1 - r) * 4));
      const a = Math.min(1, 1.1 * Math.exp(-7 * r * r) + 0.45 * Math.exp(-1.6 * r * r)) * borda;
      const k = (j * N + i) * 4;
      dados[k] = 255; dados[k + 1] = 255; dados[k + 2] = 255; dados[k + 3] = Math.round(a * 255);
    }
  }
  const t = new THREE.DataTexture(dados, N, N, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

export class Lanterna {
  // `eventos`: o barramento G.events (sem ele, calada). `chao`: (x, z) → altura do terreno (sem ela, a chama segue a altura do jogador).
  constructor(scene, eventos = null, chao = null) {
    this._scene = scene;
    this._eventos = eventos;
    this._chao = chao;
    this._acesa = false;
    this._k = 0;                          // 0..1: o quanto a chama está à vista (sobe e desce suave)
    this._t = 0;
    this._tem = false;                    // a chama já tem posição (a primeira aparição nasce no lugar, sem voar até lá)
    this._pos = { x: 0, z: 0 };           // posição suavizada
    this._ponto = { x: 0, z: 0 };         // saída de pontoDaLanterna (reusada: sem alocação por quadro)
    this._fixa = null;                    // o ponto vivo que a cena segura: (saida {x, y, z}) => boolean
    this._alto = { x: 0, y: 0, z: 0 };    // saída de _fixa (reusada)
    this._y = 0;                          // altura suavizada da chama quando a cena a segura
    this._fixaFalhou = false;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: texturaDoBrilho(), color: 0xffb259, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }));
    this.sprite.name = 'lanterna';
    this.sprite.visible = false;
    this.sprite.renderOrder = 10;
    scene.add(this.sprite);
  }

  get acesa() { return this._acesa; }

  acender(on) {
    on = !!on;
    if (on === this._acesa) return;
    this._acesa = on;
    if (this._eventos) this._eventos.emit('lanterna', { acesa: on });
  }

  // A cena segura a chama num ponto do mundo: `onde(saida)` põe o ponto em `saida` ({x, y, z}) e devolve false se não há ponto agora.
  // Vale mais que o alvo do objetivo e só aparece com a Lanterna acesa. `null` solta: ela volta a guiar (ou a se apagar, sem alvo).
  fixar(onde) {
    if (onde !== null && typeof onde !== 'function') throw new TypeError('Lanterna.fixar: o ponto precisa ser uma função (saida) => boolean, ou null');
    this._fixa = onde;
    this._fixaFalhou = false;
  }

  _pontoDaCena() {
    try { return !!this._fixa(this._alto); } catch (e) {
      if (!this._fixaFalhou) { this._fixaFalhou = true; console.error('[lanterna] o ponto da cena lançou erro; a chama fica escondida', e); }
      return false;
    }
  }

  // Todo quadro (jogo e cena). `jogador`: { pos }. `alvo`: { x, z } ou null (o laço passa o alvo do objetivo no reino de agora).
  update(dt, jogador, alvo) {
    this._t += dt;
    const p = jogador.pos;
    const preso = this._acesa && this._fixa !== null && this._pontoDaCena();      // a cena a segura num ponto
    const guia = preso || (this._acesa && !!alvo && pontoDaLanterna(p.x, p.z, alvo.x, alvo.z, this._ponto));
    if (guia) {
      const mira = preso ? this._alto : this._ponto;
      if (!this._tem) { this._pos.x = mira.x; this._pos.z = mira.z; if (preso) this._y = mira.y; this._tem = true; }
      else {
        const a = 1 - Math.exp(-6 * dt);                      // a chama anda atrás do ponto em vez de pular
        this._pos.x += (mira.x - this._pos.x) * a;
        this._pos.z += (mira.z - this._pos.z) * a;
        if (preso) this._y += (mira.y - this._y) * a;
      }
    }
    this._k += ((guia ? 1 : 0) - this._k) * (1 - Math.exp(-8 * dt));   // acende e apaga suave
    if (!guia && this._k < 0.01) { this._k = 0; this._tem = false; }
    const s = this.sprite;
    s.visible = this._k > 0.01;
    if (!s.visible) return;
    const t = this._t;
    const base = preso ? this._y : (this._chao ? Math.max(this._chao(this._pos.x, this._pos.z), p.y) : p.y) + ALTURA;
    s.position.set(this._pos.x, base + 0.12 * Math.sin(t * 2.1), this._pos.z);
    s.scale.setScalar(1.3 * (0.35 + 0.65 * this._k) * (1 + 0.07 * Math.sin(t * 9.3) + 0.04 * Math.sin(t * 15.1)));
    s.material.opacity = this._k;
  }

  dispose() {
    this._scene.remove(this.sprite);
    this.sprite.material.map.dispose();
    this.sprite.material.dispose();
  }
}
