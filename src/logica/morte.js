// Morte do cavaleiro (desenho §5.7): a runa da Marca, a Sombra com as Cinzas, a tela de morte e o ponto onde ele renasce.
// O Player (src/player.js) avisa `jogador:morreu {x, z}` quando cai e `jogador:reviveu {}` quando levanta, 3,6 s depois;
// a conta (`morrer` em progresso.js) é feita na hora da queda, e o salvamento também: fechar o jogo na tela de morte não apaga a runa.
//   - Sem progresso (campo de treino): nada muda; só a tela, com o texto padrão.
//   - Antes do pacto: não há Marca. Aldren só volta ao ponto de renascer.
//   - Depois do pacto: runa, Sombra (as Cinzas carregadas ficam onde ele caiu) e, na 7ª runa, a cobrança.
// Avisos, nesta ordem: `morte {x, z}`, `runa {n}`, `sombra:criada {x, z, cinzas}` (se criou), `cobranca {}` (se cobrou).
import { G } from '../state.js';
import { morrer } from './progresso.js';
import { sincronizarSombra } from './sombra.js';
import { mudarReino, reinoConhecido } from './reinos.js';

const TELA_APOS = 0.8;   // s depois da queda: a animação de morte já tocou e a tela aparece

// O ponto onde Aldren renasce é `prog.retorno` (começo do capítulo ou última Vela). O jogador guarda o dele em `player.spawn`,
// e o `respawn()` dele teleporta para lá. Sem retorno (ou sem yaw nele), o que o jogador já tinha fica.
export function sincronizarRenascer() {
  const r = G.prog ? G.prog.retorno : null, p = G.player;
  if (!r || !p || !Number.isFinite(r.x) || !Number.isFinite(r.z)) return;
  p.spawn = { x: r.x, z: r.z, yaw: Number.isFinite(r.yaw) ? r.yaw : (p.spawn ? p.spawn.yaw : 0) };
}

// O retorno pode ser em outro reino (caiu no Limbo, a última Vela é da Valdoria): o `respawn()` do Player só o teleporta, no mundo que
// está carregado. Aqui o mundo certo nasce e Aldren vai para o retorno. Sem retorno, ou no mesmo reino, nada muda.
function renascerNoReinoDoRetorno() {
  const r = G.prog ? G.prog.retorno : null;
  if (!r || !reinoConhecido(r.reino) || !G.world || G.world.id === r.reino) return;
  try { mudarReino(r.reino, r); } catch (e) { console.error('[morte] não consegui levar o cavaleiro ao reino do retorno:', e); }
}

// Grava onde Aldren reaparece (ao Continuar e ao renascer): uma Vela, o começo de um capítulo. `ponto`: { x, z, yaw?, reino? }.
// Devolve o retorno gravado (uma cópia: o marcador de quem chama não vira o retorno), ou null sem progresso.
export function definirRetorno(ponto) {
  if (!ponto || !Number.isFinite(ponto.x) || !Number.isFinite(ponto.z)) throw new TypeError('definirRetorno: o ponto precisa de x e z numéricos');
  const prog = G.prog;
  if (!prog) return null;
  prog.retorno = { reino: ponto.reino ?? G.reino, x: ponto.x, z: ponto.z, yaw: Number.isFinite(ponto.yaw) ? ponto.yaw : 0 };
  sincronizarRenascer();
  return prog.retorno;
}

// Liga o tratamento da morte. Devolve { atualizar(jogador), parar() }:
//   atualizar: todo quadro do laço do jogo; mostra a tela de morte 0,8 s depois da queda e a esconde quando ele levanta.
//   parar: solta os ouvintes (testes).
export function iniciarMorte() {
  const eventos = G.events;
  let pendente = null;     // a morte em curso: { tela }; o que a tela diz
  let mostrando = false;

  const aoMorrer = ({ x, z }) => {
    sincronizarRenascer();
    pendente = { tela: {} };
    const prog = G.prog;
    if (!prog) return;                                      // campo de treino
    const r = morrer(prog, { reino: G.reino, x, z });
    if (r.runa === 0) return;                               // antes do pacto: nada mudou
    pendente.tela = { runa: r.runa, cobrou: r.cobrou };
    sincronizarSombra();                                    // a Sombra já existe quando `sombra:criada` sai (e a velha saiu de cena)
    eventos.emit('morte', { x, z });
    eventos.emit('runa', { n: r.runa });
    if (r.sombra) eventos.emit('sombra:criada', { x: r.sombra.x, z: r.sombra.z, cinzas: r.sombra.cinzas });
    if (r.cobrou) eventos.emit('cobranca', {});
    Promise.resolve(G.jogo.salvarAgora('morte')).catch((e) => console.error('[morte] não consegui salvar a runa:', e));
  };

  const aoRenascer = () => {
    pendente = null;
    if (mostrando) { mostrando = false; G.menus.ocultarMorte(); }
    renascerNoReinoDoRetorno();
  };

  eventos.on('jogador:morreu', aoMorrer);
  eventos.on('jogador:reviveu', aoRenascer);

  return {
    atualizar(jogador) {
      const morto = !!jogador && jogador.dead && jogador.deadT > TELA_APOS;
      if (morto === mostrando) return;
      mostrando = morto;
      if (morto) G.menus.mostrarMorte(pendente ? pendente.tela : {}); else G.menus.ocultarMorte();
    },
    parar() {
      eventos.off('jogador:morreu', aoMorrer);
      eventos.off('jogador:reviveu', aoRenascer);
    },
  };
}
