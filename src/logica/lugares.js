// Marcadores do mundo, achatamentos de terreno e o carregador de Lugares (contrato de docs/ARQUITETURA.md §9.1; desenho §5.10).
//
// Quem desenha (o GPT) entrega Lugares em src/mundo/catalogo.js: { id, reino, x, z, raio, montar(ctx), desmontar() }.
// Quem decide ONDE e QUANDO é esta lógica: os marcadores abaixo dizem onde cada coisa do prólogo fica, e o carregador monta o Lugar
// quando o jogador chega perto e o desmonta quando ele vai embora (histerese: monta a raio+120 m, só desmonta além de raio+160 m).
// Sem Lugar no catálogo (ou com um que lança ao montar), entra a peça provisória cinza de provisorio.js: o jogo nunca fica sem a estaca ou a mesa.
//
// ctx = { world, grupo, marcadores, altura }: `world` (addCollider/removeCollider/height), `grupo` (onde pôr a malha; já está na cena),
// `marcadores` (os do reino atual) e `altura(x, z)` (a altura do chão). O marcador de mesmo id manda na posição e no giro do Lugar.
//
// Este arquivo NÃO importa reinos.js (é reinos.js quem importa daqui).
import * as THREE from 'three';
import { G } from '../state.js';
import { addFlat } from '../realms/valdoria.js';
import { LUGARES } from '../mundo/catalogo.js';
import { PROVISORIOS } from './provisorio.js';

// ---------- marcadores ----------

// 'bando' é o tipo novo (os grupos de soldados da Legião na estrada); os demais são os do §9.1.
export const TIPOS_DE_MARCADOR = Object.freeze(['vela', 'npc', 'porta', 'bau', 'memoria', 'portal', 'arena', 'cena', 'bando']);

const M = (id, tipo, reino, x, z, yaw, raio) => Object.freeze({ id, tipo, x, z, yaw, raio, reino });

// Alinhados com o que o GPT construiu em Vale-Claro e na ponte (medidos: todos em terra firme, fora de encosta e sem colisor encostado).
// yaw 0 olha para +Z (sul); o lado direito de quem olha é −X; o norte é −Z.
export const MARCADORES = Object.freeze([
  // Valdoria: o prólogo
  M('ponte', 'cena', 'valdoria', -59, 520, 0, 6),                         // ponta da ponte do GPT voltada para a aldeia: Aldren sai dela (a ~180 m da praça)
  M('praca', 'arena', 'valdoria', -80, 700, 0, 16),                       // o centro de Vale-Claro; o duelo com Gorthak é aqui
  M('estaca', 'cena', 'valdoria', -80, 700, Math.PI, 2),                  // Aveline (a atriz) olha para o norte, para quem chega pela ponte; o poste fica atrás dela
  M('janelaAveline', 'vela', 'valdoria', -90.9, 699.24, -1.3416, 2.5),   // ponto livre junto à janela com a vela, na casa de Aveline
  M('forja', 'npc', 'valdoria', -70.5, 700.9, 1.28, 2),                   // Hilda, diante da bigorna
  M('capela', 'npc', 'valdoria', -82.8, 688.4, 0.32, 2),                  // Anselmo, diante da porta da capela
  M('tobiasEsconderijo', 'npc', 'valdoria', -70, 676, -0.395, 2),         // o beco a nordeste da praça
  M('bando1', 'bando', 'valdoria', -33, 395, 0, 12),                      // a estrada ao norte da ponte
  M('bando2', 'bando', 'valdoria', 10, 160, 0, 12),                       // mais ao norte, na mesma estrada
  M('arvoreMorta', 'cena', 'valdoria', -300, -250, 0, 40),                // o "Fim do prólogo" é a 40 m dela
  // Limbo
  M('mesa', 'cena', 'limbo', 0, 0, 0, 6),
  M('morte', 'npc', 'limbo', 0, -3.5, 0, 2),
]);

const POR_ID = new Map(MARCADORES.map((m) => [m.id, m]));
const POR_REINO = new Map();
for (const m of MARCADORES) {
  if (!POR_REINO.has(m.reino)) POR_REINO.set(m.reino, []);
  POR_REINO.get(m.reino).push(m);
}
for (const lista of POR_REINO.values()) Object.freeze(lista);
const NENHUM = Object.freeze([]);

export function marcador(id) {
  const m = POR_ID.get(id);
  if (!m) throw new Error(`marcador desconhecido: "${id}" (os marcadores são: ${MARCADORES.map((x) => x.id).join(', ')})`);
  return m;
}

// Os marcadores de um reino; a mesma lista sempre (é o `marcadores` do ctx dos Lugares).
export function marcadoresDoReino(reino) {
  return POR_REINO.get(reino) ?? NENHUM;
}

// ---------- achatamentos ----------

const PRACA = marcador('praca');
const ACHATAMENTOS = Object.freeze([Object.freeze({ x: PRACA.x, z: PRACA.z, r: 35, pad: 12 })]);

export function achatamentos() {
  return ACHATAMENTOS;
}

const APLICADOS = new WeakMap();   // quem recebeu o quê: cada achatamento entra uma só vez em cada `adicionar`

// Põe os achatamentos no terreno da Valdoria. Tem de rodar ANTES de construir o mundo (o terreno já gerado não muda).
// Não chama clearFlats(): isso apagaria os achatamentos que o reino do GPT registra (Pedra-Fria, fortaleza, círculo, a vila).
// E é idempotente: o terreno aplica os achatamentos em sequência, então um repetido mudaria o anel de transição.
export function aplicarAchatamentos(adicionar = addFlat) {
  let feitos = APLICADOS.get(adicionar);
  if (!feitos) APLICADOS.set(adicionar, feitos = new Set());
  for (const a of ACHATAMENTOS) {
    const chave = `${a.x},${a.z},${a.r},${a.pad}`;
    if (feitos.has(chave)) continue;
    feitos.add(chave);
    adicionar(a.x, a.z, a.r, a.pad);
  }
}

// ---------- histerese ----------

export const DIST_MONTAR = 120;      // m além do raio do Lugar
export const DIST_DESMONTAR = 160;   // m além do raio do Lugar (maior que a de montar: sem montar e desmontar na fronteira)

// Já montado fica até raio+160 m; desmontado só monta de raio+120 m para dentro.
export function deveMontar(montado, d, raio) {
  return d < raio + (montado ? DIST_DESMONTAR : DIST_MONTAR);
}

// ---------- ponto livre ----------

const _q = new THREE.Vector3(), _n = new THREE.Vector3();

// Primeiro ponto livre (sem colisores num raio r, chão firme e seco) numa espiral em volta de (x, z); determinístico.
// Sem ponto bom até maxR devolve o próprio (x, z).
export function findOpen(x, z, r, maxR) {
  const wd = G.world;
  if (!wd) return { x, z };
  const wl = wd.def.waterLevel;
  for (let rad = 0; rad <= maxR; rad += 5) {
    const steps = rad === 0 ? 1 : Math.ceil(rad * 0.45);
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2, px = x + Math.cos(a) * rad, pz = z + Math.sin(a) * rad;
      if (wd.height(px, pz) < wl + 0.6 || wd.normalAt(px, pz, _n).y < 0.93) continue;
      _q.set(px, 0, pz); if (wd.resolve(_q, r)) continue;
      return { x: px, z: pz };
    }
  }
  return { x, z };
}

// ---------- o carregador ----------

// Roda uma vez por quadro (simulate): `update(px, pz)` com a posição de quem olha (o jogador; a câmera no modo livre de testes).
// Não aloca no quadro: o plano do reino é montado uma vez por mundo.
export class Lugares {
  // cena: onde fica o grupo dos Lugares; mundo: () => o mundo atual; catalogo e provisorios só mudam nos testes
  constructor({ cena, mundo, catalogo = LUGARES, provisorios = PROVISORIOS }) {
    this.mundo = mundo;
    this.catalogo = catalogo;
    this.provisorios = provisorios;
    this.grupo = new THREE.Group();
    this.grupo.name = 'lugares';
    cena.add(this.grupo);
    this._mundo = null;      // o mundo para o qual o plano foi feito
    this._plano = [];        // uma entrada por Lugar do reino atual
    this._ctx = null;
  }

  update(px, pz) {
    const mundo = this.mundo() ?? null;
    if (mundo !== this._mundo) {         // troca de reino, ou um mundo novo no mesmo reino (Portais, novo jogo)
      this.reiniciar();
      this._mundo = mundo;
      if (mundo) {
        this._plano = this._planejar(mundo);
        this._ctx = { world: mundo, grupo: this.grupo, marcadores: marcadoresDoReino(mundo.id), altura: (x, z) => mundo.height(x, z) };
      }
    }
    if (!mundo) return;
    const plano = this._plano;
    for (let i = 0; i < plano.length; i++) {
      const e = plano[i], d = Math.hypot(px - e.x, pz - e.z);
      if (e.atual) { if (!deveMontar(true, d, e.raio)) this._desmontar(e); }
      else if (e.bloqueado) { if (!deveMontar(true, d, e.raio)) e.bloqueado = false; }   // quem falhou só tenta de novo depois que o jogador vai embora e volta
      else if (deveMontar(false, d, e.raio)) this._montar(e);
    }
  }

  // Tira tudo do mundo (troca de reino, novo jogo, voltar ao título). Pode ser repetido.
  reiniciar() {
    for (const e of this._plano) if (e.atual) this._desmontar(e);
    this.grupo.clear();                  // o que um Lugar deixou para trás não pode aparecer no reino seguinte
    this._plano = [];
    this._mundo = null;
    this._ctx = null;
  }

  // ids dos Lugares montados agora
  montados() {
    return this._plano.filter((e) => e.atual).map((e) => e.id);
  }

  // o que o Lugar devolveu ao montar (ex.: os objetos da mesa, com a Lanterna); null se ele não está montado
  objetosDe(id) {
    const e = this._plano.find((x) => x.id === id);
    return e?.atual ? e.objetos : null;
  }

  _planejar(mundo) {
    const reino = mundo.id, plano = [], noCatalogo = new Set();
    for (const l of this.catalogo) {
      if (l.reino !== reino) continue;
      noCatalogo.add(l.id);
      plano.push(this._entrada(l, this.provisorios.find((p) => p.id === l.id && p.reino === reino) ?? null));
    }
    for (const p of this.provisorios) if (p.reino === reino && !noCatalogo.has(p.id)) plano.push(this._entrada(p, null));
    return plano;
  }

  // O marcador do mesmo id (do mesmo reino) manda no ponto; o x e z do Lugar são só o padrão.
  _entrada(lugar, reserva) {
    const m = POR_ID.get(lugar.id), ponto = m && m.reino === lugar.reino ? m : lugar;
    return { id: lugar.id, principal: lugar, reserva, x: ponto.x, z: ponto.z, raio: lugar.raio ?? m?.raio ?? 0, atual: null, objetos: null, bloqueado: false };
  }

  _montar(e) {
    if (this._tentar(e, e.principal)) return;
    if (e.reserva && this._tentar(e, e.reserva)) return;
    e.bloqueado = true;
  }

  // Monta `lugar` na entrada. Um Lugar que lança é desmontado (limpa o que deixou pela metade) e avisado, sem derrubar o jogo.
  _tentar(e, lugar) {
    try {
      e.objetos = lugar.montar(this._ctx) ?? {};
      e.atual = lugar;
      return true;
    } catch (erro) {
      console.error(`[lugares] "${e.id}" não montou${lugar.provisorio ? ' (peça provisória)' : ''}:`, erro);
      try { lugar.desmontar?.(); } catch (outro) { console.error(`[lugares] "${e.id}" não limpou depois de falhar:`, outro); }
      e.objetos = null;
      e.atual = null;
      return false;
    }
  }

  _desmontar(e) {
    const lugar = e.atual;
    e.atual = null;
    e.objetos = null;
    try { lugar.desmontar(); } catch (erro) { console.error(`[lugares] "${e.id}" não desmontou:`, erro); }
  }
}
