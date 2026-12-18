// O duelo impossível com Gorthak (desenho §5.6; ROTEIRO §8.2): a arena, a barra de chefe, o piso de vida de Aldren, as dicas e o fim.
// Aldren não pode vencer e não pode morrer: o duelo SEMPRE termina, de um de dois jeitos.
//   (a) o golpe que levaria Aldren abaixo de 10 % da vida o deixa em 10 % (`Player.hpPiso`, que avisa `jogador:piso`);
//   (b) aos 100 s, Gorthak ganha um golpe final: ele ataca como sempre (o aviso é o mesmo) e, na janela de acerto, o duelo leva a vida de
//       Aldren ao piso, sem olhar para guarda nem rolagem. Se o golpe não cair em 12 s (Aldren foge sem parar), o duelo o aplica sozinho.
// No fim: `player.hpPiso = 0`, `G.chefe = null`, Gorthak larga a luta e `duelo:fim` avisa. Quem escuta `terminou` conta a cena que vem a seguir.
//
//   const duelo = new Duelo({ x, z });   // o centro da arena (o marcador `praca`)
//   duelo.iniciar(gorthak);              // o Enemy de src/enemies/gorthak.js
//   duelo.update(dt);                    // todo quadro de jogo (modo play, fora da pausa): src/main.js
//   duelo.cancelar();                    // voltar ao título ou trocar de reino no meio do duelo: desfaz tudo e não conta a cena seguinte
//   await duelo.terminou;                // só se resolve no fim de verdade (nunca ao cancelar)
//
// A arena é um círculo de 16 m de DIÂMETRO em volta do centro da praça, com a estaca (Aveline) como pilar no meio: nem Aldren nem Gorthak
// saem do círculo nem passam pela estaca. Os aldeões e os soldados em volta são cenário e não colidem.
import { G } from '../state.js';

export const ARENA = Object.freeze({ raio: 8, pilar: 1.0 });              // m: 16 m de diâmetro; o pilar é a estaca com Aveline
export const DICAS = 'Botão direito: guarda · Espaço: rolar · Guarda no instante do golpe: aparar';
export const PISO_DE_VIDA = 0.1;                                          // fração da vida de Aldren (Player.hpPiso)
export const VIDA_MINIMA_DO_CHEFE = 0.85;                                 // fração da vida do Gorthak: a barra quase não se move
export const ESPERA_INICIAL = 1.5;                                        // s com Gorthak parado (a barra e as dicas aparecem) antes de ele acordar
export const TEMPO_DO_DUELO = 100;                                        // s até o golpe final
export const PRAZO_DO_GOLPE = 12;                                         // s depois disso: se o golpe ainda não caiu, o duelo aplica o piso sozinho
const FURIA = 4;                                                          // m/s a mais para Gorthak depois dos 100 s (o sprint de Aldren é 6,4: não dá para fugir para sempre)
const ALCANCE_EXTRA = 1.2;                                                // m: o golpe final ainda pega quem rolou um pouco para longe

export class Duelo {
  constructor({ x, z, raio = ARENA.raio, pilar = ARENA.pilar } = {}) {
    this.x = x; this.z = z; this.raio = raio; this.pilar = pilar;
    this._fase = 'pronto';                      // pronto → ativo → fim | cancelado
    this._g = null; this._t = 0; this._tArmado = 0;
    this._acordou = false; this._armado = false; this._acabou = false; this._dica = false;
    this._terminou = new Promise((resolver) => { this._resolver = resolver; });
    this._golpe = (g, m) => this._golpeFinal(g, m);                       // criados uma vez: nada de alocar por quadro
    this._piso = () => { this._acabou = true; };
  }

  get fase() { return this._fase; }
  get terminou() { return this._terminou; }

  iniciar(gorthak) {
    if (this._fase !== 'pronto' || !gorthak) return;
    this._fase = 'ativo'; this._g = gorthak; this._t = 0;
    if (G.player) G.player.hpPiso = PISO_DE_VIDA;
    gorthak.hpMin = gorthak.maxHp * VIDA_MINIMA_DO_CHEFE;
    G.chefe = gorthak;
    G.ajuda = DICAS; this._dica = true;
    if (G.events) {
      G.events.on('jogador:piso', this._piso);
      G.events.emit('chefe:inicio', { id: this._id(), nome: gorthak.nome });
    }
  }

  update(dt) {
    if (this._fase !== 'ativo' || !(dt > 0)) return;
    const g = this._g, P = G.player;
    this._t += dt;
    if (!this._acordou && this._t >= ESPERA_INICIAL) { this._acordou = true; g.wake(); }
    if (g.hp < g.hpMin) g.hp = g.hpMin;                                   // (o Enemy já segura `hpMin` nos golpes; isto cobre quem mexe na vida direto)
    if (this._dica && P && (P.guard || P.state === 'roll')) { this._dica = false; if (G.ajuda === DICAS) G.ajuda = ''; }
    if (!this._armado && this._t >= TEMPO_DO_DUELO) this._armar();
    if (this._armado && !this._acabou) this._cacar(dt);
    if (P) this._prender(P);
    this._prender(g);
    if (this._acabou) this._encerrar();
  }

  // Desfaz o duelo sem contar a cena que vem depois (voltar ao título, trocar de reino). Seguro repetir.
  cancelar() {
    if (this._fase === 'cancelado' || this._fase === 'fim') return;
    const comecou = this._fase === 'ativo';
    this._fase = 'cancelado';
    if (!comecou) return;
    this._desfazer();
    G.events?.emit('chefe:fim', { id: this._id() });
  }

  _id() { return (this._g && this._g.cfg && this._g.cfg.id) || 'gorthak'; }

  _desfazer() {
    const g = this._g, P = G.player;
    G.events?.off('jogador:piso', this._piso);
    if (P) P.hpPiso = 0;
    if (G.ajuda === DICAS) G.ajuda = '';
    if (G.chefe === g) G.chefe = null;
    if (g) { g.golpeImparavel = null; if (typeof g.pacificar === 'function') g.pacificar(); }
  }

  _encerrar() {
    if (this._fase !== 'ativo') return;
    this._fase = 'fim';
    this._desfazer();
    if (G.events) {
      G.events.emit('chefe:fim', { id: this._id() });
      G.events.emit('duelo:fim', {});
    }
    this._resolver();
  }

  // Aos 100 s: o próximo golpe de Gorthak é o final, e ele ataca já.
  _armar() {
    this._armado = true; this._tArmado = 0;
    const g = this._g;
    g.atkCool = 0;
    g.golpeImparavel = this._golpe;
  }

  // Depois dos 100 s: Gorthak corre atrás de Aldren mais depressa do que ele foge e, passado o prazo, o piso cai de qualquer jeito.
  _cacar(dt) {
    const g = this._g, P = G.player;
    this._tArmado += dt;
    if (this._tArmado >= PRAZO_DO_GOLPE) { this._aplicarPiso(g); return; }
    if (P && g.state === 'chase') {
      const dx = P.pos.x - g.pos.x, dz = P.pos.z - g.pos.z, d = Math.hypot(dx, dz);
      if (d > 2) { const k = FURIA * dt / d; g.pos.x += dx * k; g.pos.z += dz * k; }
    }
  }

  // Chamado pelo Enemy na janela de acerto do golpe final (Enemy.golpeImparavel). `true` = o golpe foi este; `false` = caiu no ar, ele tenta de novo.
  _golpeFinal(g, m) {
    const P = G.player;
    if (!P || this._fase !== 'ativo') return false;
    if (Math.hypot(P.pos.x - g.pos.x, P.pos.z - g.pos.z) - P.radius > m.reach + ALCANCE_EXTRA) return false;
    g.golpeImparavel = null;
    this._aplicarPiso(g);
    return true;
  }

  // Leva a vida de Aldren ao piso, sem guarda nem rolagem que valham, com tremor e clarão. O próprio golpe avisa `jogador:piso`; este duelo acaba de qualquer modo.
  _aplicarPiso(g) {
    this._acabou = true;
    const P = G.player;
    if (!P) return;
    P.invuln = false; P.graceT = 0;
    if (typeof P.damage === 'function') P.damage(P.hp, Math.atan2(g.pos.x - P.pos.x, g.pos.z - P.pos.z), 1.6);
    if (G.camRig && typeof G.camRig.shake === 'function') G.camRig.shake(1.6);
    if (G.fx && typeof G.fx.flash === 'function') G.fx.flash(P.pos.x, P.pos.y + 1.2, P.pos.z, 6, 2.6, 2.0, 1.5);
    if (G.grade && G.grade.uHurt) G.grade.uHurt.value = 1;
  }

  // Mantém o corpo dentro da arena (entre a estaca e a borda), cortando só a parte da velocidade que o empurra para fora.
  _prender(e) {
    const p = e.pos, v = e.vel;
    let dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz);
    const max = this.raio - e.radius, min = this.pilar + e.radius;
    if (d <= max && d >= min) return;
    if (d < 1e-6) { dx = 1; dz = 0; d = 1; }                              // exatamente em cima da estaca: sai para leste
    const nx = dx / d, nz = dz / d, fora = d > max, alvo = fora ? max : min;
    p.x = this.x + nx * alvo; p.z = this.z + nz * alvo;
    if (v) {
      const vn = v.x * nx + v.z * nz;
      if (fora ? vn > 0 : vn < 0) { v.x -= nx * vn; v.z -= nz * vn; }
    }
    if (e.grounded && G.world && typeof G.world.height === 'function') p.y = G.world.height(p.x, p.z);
    if (e.rig && e.rig.root) e.rig.root.position.copy(p);
  }
}
