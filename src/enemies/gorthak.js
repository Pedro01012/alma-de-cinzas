// Gorthak, o Rei-Lobo — o duelo impossível do prólogo (desenho §5.6; ROTEIRO §8.2). A ficha é só dados: o comportamento está em enemy.js
// e o duelo (a arena, a barra de chefe, o piso de vida de Aldren, o fim) em src/historia/duelo.js.
//
// O que o faz "impossível": a vida é de 3000 e todo dano chega ×0,05 (um golpe de 100 tira 5), ele não cambaleia com golpe pesado nem com
// poder (`semCambalear`) e aparar só o faz recuar 1 s (`aparado`), sem abrir a janela de dano. O duelo ainda segura a barra dele acima de 85 %.
// O que o faz justo: três golpes do montante com aviso de 0,6 a 0,9 s, cada acerto tira 22 dos 100 de vida de Aldren (`danoFixo`: o mesmo
// valor nos três, os multiplicadores 1,0 · 1,1 · 1,6 do montante não valem aqui) e o golpe de cima ("Queda do Juramento") quebra a guarda.
//
// Os três golpes são os três leves do montante (src/weapons.js): "Talho Diagonal" (0), "Varredura" (1, o golpe largo) e "Queda do
// Juramento" (2, de cima, `stagger` 3, quebra a guarda). Com `windSpeed` 0,64 o aviso de cada um (hit[0] / windSpeed) é 0,63 · 0,66 · 0,86 s.
export const GORTHAK = {
  id: 'gorthak', nome: 'Gorthak, o Rei-Lobo', kit: 'gorthak', weapon: 'montante', shield: false,
  equip: { trail: [1.0, 0.3, 0.16] },                                       // trilha de brasa
  hp: 3000, poise: 9999, poiseDmg: 0, poiseDelay: 99, poiseRegen: 0,        // o poise nunca cai: ele não cambaleia (e `semCambalear` garante)
  res: { phys: 0.05, fire: 0.05, ice: 0.05, lightning: 0.05, holy: 0.05, shadow: 0.05 },
  semCambalear: true, aparado: 1.0, passivo: true, danoFixo: true,          // aparado: recua 1 s em `recover`, sem janela de dano; passivo: só acorda por wake()
  dmg: 22, radius: 0.85, height: 2.8,                                       // sem `cinzas`: matá-lo (nem dá, na prática) não paga nada
  walk: 1.8, run: 3.7, circle: 1.5, back: 1.2, turn: 5.2, ring: 3.6, engage: 12, lunge: 1.0, reachMul: 0.92,
  windSpeed: 0.64, strikeSpeed: 1.0, cool: [0.6, 1.5], recover: [0.7, 1.2], chain: 0.25,
  guardChance: 0, guardArc: 0, absorb: 0, guardStam: 0, guardCost: 0, guardCool: 0, counter: 0,
  sight: 40, fov: 6.28, sense: 40, lose: 999, alertR: 0, dormant: 999, hide: 999, corpse: 6,
};
