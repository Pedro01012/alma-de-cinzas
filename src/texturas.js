// Materiais PBR prontos a partir das texturas de game/texturas/ (geradas por tools/texturas/gerar.py).
// Lista, tamanhos e mapas de cada material: src/texturas_catalogo.js (gerado) e game/texturas/LEIA-ME.md.
//
//   import { materialPBR, repeticoes } from './texturas.js';
//   const piso = materialPBR('lajota', { repetir: repeticoes('lajota', 12, 8) }); // piso de 12 m × 8 m
//   const folhas = materialPBR('folhas');                                       // cartão com alfa, frente e verso
//   const lava = materialPBR('lava', { brilho: 3 });                            // com mapa emissivo (bloom)
//
// O mesmo orm.jpg vai em aoMap (R = oclusão), roughnessMap (G) e metalnessMap (B). Albedo e emissivo são sRGB.
// Os materiais ficam em cache (mesmo nome + opções = mesmo objeto); não os descarte nem os altere direto:
// para variar cor por objeto, use material.clone().
import * as THREE from 'three';
import { MATERIAIS } from './texturas_catalogo.js';

const PASTA = 'texturas/';
const carregador = new THREE.TextureLoader();
const imagens = new Map(); // url -> { base, filhos }: cada arquivo é carregado e enviado à GPU uma vez só
const prontos = new Map(); // chave das opções -> material
const cargas = new Map();
const criadas = []; // todas as Texture criadas aqui (para descartaPBR)

function textura(url, cor, rx, ry) {
  let e = imagens.get(url);
  if (!e) {
    e = { base: null, filhos: [] };
    let fim;
    const pronto = new Promise(resolve => { fim = resolve; });
    e.base = carregador.load(url, () => {
      for (const f of e.filhos) f.needsUpdate = true;
      e.filhos.length = 0;
      fim(true);
    }, undefined, () => fim(false));
    cargas.set(e.base.source, pronto);
    e.base.wrapS = e.base.wrapT = THREE.RepeatWrapping;
    e.base.anisotropy = 8;
    if (cor) e.base.colorSpace = THREE.SRGBColorSpace;
    imagens.set(url, e);
    criadas.push(e.base);
  }
  if (rx === 1 && ry === 1) return e.base;
  // Outra repetição: textura nova que compartilha a mesma imagem (Source) — sem nova cópia na GPU.
  const t = new THREE.Texture();
  t.source = e.base.source;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.colorSpace = e.base.colorSpace;
  t.repeat.set(rx, ry);
  if (e.base.image) t.needsUpdate = true;
  else e.filhos.push(t);
  criadas.push(t);
  return t;
}

/**
 * MeshStandardMaterial com albedo, normal e ORM (e emissivo/alfa quando o material tiver).
 * op.repetir: [rx, ry] repetições na UV 0..1 (veja repeticoes()).
 * op.brilho: emissiveIntensity dos materiais com emissivo (padrão 2.5).
 * op.relevo: multiplicador do deslocamento real (1 = escala real) — liga displacementMap; exige malha densa.
 */
export function materialPBR(nome, op = {}) {
  const info = MATERIAIS[nome];
  if (!info) throw new Error(`textura desconhecida: ${nome} (lista em src/texturas_catalogo.js)`);
  const [rx, ry] = op.repetir || [1, 1];
  const chave = `${nome}|${rx}|${ry}|${op.brilho ?? ''}|${op.relevo ?? ''}`;
  let m = prontos.get(chave);
  if (m) return m;
  const T = (arq, cor) => textura(PASTA + nome + '/' + arq, cor, rx, ry);
  const orm = T('orm.jpg', false);
  m = new THREE.MeshStandardMaterial({
    name: 'pbr:' + nome,
    map: T(info.cartao ? 'albedo.png' : 'albedo.jpg', true),
    normalMap: T('normal.jpg', false),
    aoMap: orm,
    roughnessMap: orm,
    roughness: 1,
    metalness: info.metal ? 1 : 0,
  });
  if (info.metal) m.metalnessMap = orm;
  if (info.cartao) {
    m.alphaTest = 0.5;
    m.side = THREE.DoubleSide;
  }
  if (info.emissivo) {
    m.emissiveMap = T('emissivo.jpg', true);
    m.emissive.set(0xffffff);
    m.emissiveIntensity = op.brilho ?? 2.5;
  }
  if (op.relevo) {
    m.displacementMap = T('altura.jpg', false);
    m.displacementScale = info.relevo * op.relevo;
    m.displacementBias = -0.5 * m.displacementScale;
  }
  prontos.set(chave, m);
  return m;
}

/** Repetições para cobrir largura × altura metros na escala real do material (UV 0..1 no objeto todo). */
export function repeticoes(nome, largura, altura = largura) {
  const info = MATERIAIS[nome];
  if (!info) throw new Error(`textura desconhecida: ${nome}`);
  return [largura / info.m, altura / info.m];
}

export const NOMES_TEXTURAS = Object.keys(MATERIAIS);

// Espera cópias do material sem depender do gerenciador global de carregamento.
export async function prontoPBR(m) {
  const resultados = await Promise.all([m.map, m.normalMap, m.aoMap, m.emissiveMap, m.displacementMap]
    .filter(Boolean).map(t => cargas.get(t.source)));
  if (!resultados.every(Boolean)) throw new Error('Falha ao carregar ' + m.name);
}

/** Libera da GPU todos os materiais e texturas criados aqui (ex.: ao trocar de reino). */
export function descartaPBR() {
  for (const m of prontos.values()) m.dispose();
  for (const t of criadas) t.dispose();
  cargas.clear();
  prontos.clear();
  imagens.clear();
  criadas.length = 0;
}
