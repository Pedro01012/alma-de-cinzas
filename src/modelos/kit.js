// Kits provisórios: os humanoides de src/rig.js vestidos no contrato Corpo (docs/ARQUITETURA.md §9.1).
// Dão rosto aos personagens do prólogo até o GPT entregar os modelos de verdade (src/modelos/<id>.js).
import * as THREE from 'three';
import { Rig } from '../rig.js';
import { Animator, deathAnim, staggerAnim } from '../anim.js';
import { mulberry32 } from '../util.js';

// id do personagem → kit de rig.js (desenho §6.16)
const KIT_DE = new Map([
  ['aveline', 'aveline'], ['gorthak', 'gorthak'], ['corvino', 'priest'], ['tobias', 'boy'], ['hilda', 'smith'],
  ['anselmo', 'priest'], ['morte', 'death'], ['eremita', 'hermit'], ['soldado', 'legion'],
]);
const ALDEOES = ['fisher', 'smith', 'boy'];

// kit de um id, ou null se ele não tem kit (silencio e desconhecidos vão para o boneco); o aldeão varia pela semente
export function kitDe(id, semente = 0) {
  if (id === 'aldeao' || id === 'aldea') { const s = Number.isFinite(semente) ? Math.floor(semente) : 0; return ALDEOES[((s % 3) + 3) % 3]; }
  return KIT_DE.get(id) ?? null;
}

// animações compiladas uma vez e compartilhadas por todos os corpos (como em enemies/enemy.js)
let _morte = null, _cambaleio = null;
const morte = () => (_morte ??= deathAnim('fall'));
const cambaleio = () => (_cambaleio ??= staggerAnim());

const SEM_ESTADO = 0, MORRENDO = 1, CAMBALEANDO = 2;

// `nome` é um kit de rig.js; opcoes = { escala, semente } (variante não muda um kit)
export function criarKit(nome, { escala = 1, semente = 0 } = {}) {
  const rig = new Rig(nome, { scale: escala });
  const an = new Animator(rig);
  const rnd = mulberry32(((semente || 1) * 2654435761) >>> 0);
  an.phase = rnd() * 6; an.t = rnd() * 10;                         // o Animator sorteia com Math.random: refeito pela semente (captura igual a cada vez; NPCs do mesmo kit não respiram juntos)
  const st = { speed: 0, vF: 0, vS: 0, crouch: 0, air: 0, stride: 1 };   // reaproveitado a cada quadro
  // encaixes por nome; as mãos são os encaixes handR/handL (hR/hL do Rig são os QUADRIS)
  const encaixes = new Map([['cabeca', rig.j.head], ['peito', rig.j.spine], ['mao_d', rig.handR], ['mao_e', rig.handL]]);
  let estado = SEM_ESTADO, descartado = false;

  return {
    root: rig.root,
    // posa o corpo a partir do estado público da entidade (só leitura): e.vel, e.yaw, e.grounded e e.pose.anim
    animar(e, dt) {
      const anim = e.pose ? e.pose.anim : 'parado', v = e.vel;
      if (v && (anim === 'andar' || anim === 'correr' || anim === 'parado')) {
        const sy = Math.sin(e.yaw), cy = Math.cos(e.yaw);
        st.speed = Math.hypot(v.x, v.z); st.vF = v.x * sy + v.z * cy; st.vS = -v.x * cy + v.z * sy;
      } else { st.speed = 0; st.vF = 0; st.vS = 0; }                // qualquer outra animação (golpe, uivar…) o kit não tem: fica parado
      st.air = e.grounded === false ? 1 : 0;
      // morte e cambaleio tomam o corpo inteiro: entram uma vez ao mudar de estado e saem limpando
      const quer = anim === 'morrer' || anim === 'morto' ? MORRENDO : anim === 'cambalear' || anim === 'atordoado' ? CAMBALEANDO : SEM_ESTADO;
      if (quer !== estado) {
        if (estado !== SEM_ESTADO) an.clearOvr();
        if (quer === MORRENDO) { an.stopMove(); an.playOvr(morte(), 1, true); }
        else if (quer === CAMBALEANDO) { an.stopMove(); an.mspeed = 1; an.playOvr(cambaleio(), 1, true); }
        estado = quer;
      }
      an.update(dt, st);
      rig.updateCape(dt, 0, 0, 0);                                  // a capa (gorthak) segue o movimento real da raiz; sem capa, não faz nada
    },
    piscar(r, g, b, t) { rig.flash(r, g, b, t); },
    // posição de mundo de um encaixe, escrita em `out`; null se o kit não tem esse encaixe
    ponto(nome, out) {
      const no = encaixes.get(nome);
      return no ? no.getWorldPosition(out || new THREE.Vector3()) : null;
    },
    descartar() { if (descartado) return; descartado = true; rig.dispose(); },
  };
}
