// Velas (desenho §5.7): acender uma Vela (a primeira vez) ou descansar nela (depois). A Vela salva o jogo, enche vida, estamina,
// Essência e frascos, e vira o ponto onde Aldren volta ao morrer. A primeira Vela de todas libera os 3 frascos; uma Vela nova apaga uma runa.
// O visual da Vela (o modelo, a chama) é do GPT; aqui só há o ponto de interação e a regra.
// `marcador`: { id, x, z, yaw?, raio?, reino? } (os marcadores de src/logica/lugares.js).
import { G } from '../state.js';
import { acenderVela } from './progresso.js';
import { definirRetorno } from './morte.js';

const RAIO_PADRAO = 2.5;   // m, quando o marcador não diz

const quebrado = (msg) => { throw new TypeError(`Vela: ${msg}`); };

function conferir(m) {
  if (!m || typeof m !== 'object') quebrado('o marcador precisa ser um objeto { id, x, z }');
  if (typeof m.id !== 'string' || !m.id) quebrado('falta o id do marcador (texto)');
  if (!Number.isFinite(m.x) || !Number.isFinite(m.z)) quebrado(`"${m.id}" precisa de x e z numéricos`);
}

// Põe o ponto `[E] Acender a vela` (e `[E] Descansar` depois da primeira vez) no lugar da Vela.
// `pode()` (opcional) libera ou bloqueia a Vela a cada quadro: o capítulo decide quando ela já vale. Devolve o ponto registrado.
// Só vale com progresso (não no campo de treino) e no reino do marcador (sem `reino`, em qualquer um).
export function registrarVela(marcador, { pode } = {}) {
  conferir(marcador);
  if (pode !== undefined && typeof pode !== 'function') quebrado(`o pode de "${marcador.id}" precisa ser função`);
  return G.interacao.registrar({
    id: `vela:${marcador.id}`,
    x: marcador.x, z: marcador.z, raio: marcador.raio ?? RAIO_PADRAO,
    texto: () => (G.prog && G.prog.velas.includes(marcador.id) ? 'Descansar' : 'Acender a vela'),
    pode: () => !!G.prog && (!marcador.reino || marcador.reino === G.reino) && (!pode || !!pode()),
    usar: () => acender(marcador),
  });
}

// Acende (ou descansa). O jogo salvo e o ponto de renascer já ficam com a Vela. Os avisos saem ANTES de salvar:
// o que quem escuta mudar (o capítulo que começa com a primeira Vela) entra no arquivo.
// Devolve a promessa do salvamento (true se gravou); false, sem fazer nada, quando não há progresso.
export function acender(marcador) {
  conferir(marcador);
  const prog = G.prog;
  if (!prog) return Promise.resolve(false);
  const r = acenderVela(prog, marcador.id);
  if (G.player) G.player.recuperar();
  definirRetorno({ reino: marcador.reino, x: marcador.x, z: marcador.z, yaw: marcador.yaw });
  if (G.events) {
    if (r.nova) G.events.emit('vela:acesa', { id: marcador.id, primeira: r.primeira });
    else G.events.emit('vela:descanso', { id: marcador.id });
  }
  return G.jogo.salvarAgora('vela');
}
