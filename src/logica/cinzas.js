// Cinzas ganhas no jogo (desenho §5.7): um inimigo que morre, um baú, uma Memória. Soma em `G.prog` e avisa `cinzas {total, delta}`.
// Quem carrega as Cinzas é o progresso; no campo de treino (sem progresso) não há onde somar e nada acontece.
// Perder Cinzas (a morte) e recuperar as da Sombra têm os próprios avisos (`morte`, `sombra:recuperada`).
import { G } from '../state.js';
import { ganharCinzas } from './progresso.js';

// Devolve quantas Cinzas somou (0 se não somou nada).
export function receberCinzas(n) {
  const prog = G.prog;
  if (!prog || !Number.isFinite(n) || !(n > 0)) return 0;   // valor inválido nunca chega ao jogo salvo (um NaN estragaria o arquivo)
  const total = ganharCinzas(prog, n);
  if (G.events) G.events.emit('cinzas', { total, delta: n });
  return n;
}
