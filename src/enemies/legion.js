// Fichas dos inimigos da Legião do Cinza. Cada ficha é só dados: o comportamento está em enemy.js.
// Números: tempo em s, distância em m, dano em pontos de vida (o jogador tem 100).

// Soldado da Legião — infantaria de espada e escudo. Aprende-se a ler: prepara o golpe devagar, ataca rápido, deixa-se aparar.
export const SOLDADO = {
  id: 'soldado', nome: 'Soldado da Legião', kit: 'legion', weapon: 'espada', shield: true,
  equip: { style: 'legion', trail: [1.0, 0.42, 0.26] },                 // espada de ferro escuro, escudo carmesim, trilha de brasa
  hp: 70, poise: 36, poiseDmg: 13, poiseDelay: 2.4, poiseRegen: 9,        // golpe leve (stagger 1) tira 13 de poise: três golpes seguidos o desequilibram
  dmg: 15, cinzas: 35, radius: 0.46, height: 1.9,                         // `cinzas`: o que ele dá ao morrer (desenho §5.7)
  walk: 1.9, run: 4.5, circle: 1.7, back: 1.5, turn: 7.5, ring: 4.4, engage: 9, lunge: 0.85, reachMul: 0.92,
  windSpeed: 0.62, strikeSpeed: 1.0, cool: [0.5, 1.5], recover: [0.45, 0.9], chain: 0.3,
  guardChance: 0.5, guardArc: 2.6, absorb: 0.85, guardStam: 45, guardCost: 0.7, guardCool: 0.9, counter: 0.6,
  sight: 24, fov: 2.4, sense: 7, lose: 48, alertR: 18, dormant: 90, hide: 150, corpse: 7,
};
