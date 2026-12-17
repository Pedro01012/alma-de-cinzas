# Texturas PBR de Alma de Cinzas

46 materiais em **1024 px** para o Three.js do jogo: **38 superfícies que repetem sem costura** (pedra, chão, madeira, telhados,
metais, tecidos e os materiais dos reinos) e **8 cartões com transparência** para a vegetação (folhas de verão e de outono,
pinheiro, Feéria, grama alta, flores, samambaia e hera).

- **Como foram feitas**: geradas por código (`tools/texturas/gerar.py`, Python + numpy), **sem fotos e sem IA de imagem**. Cada material
  é uma receita (ruído, Voronoi e "carimbos" de lâminas de grama, folhas, pedrinhas…) com a altura em escala real, da qual saem o
  mapa normal e a oclusão. É determinístico: rodar de novo gera as mesmas imagens, e dá para gerar em 2K ou 4K (fim deste arquivo).
- **Pedido do dono (2026-12-17)**: "texturas ultra realistas de tudo do cenário, folhas, pedra, tudo". Isso substitui, só para
  texturas, a decisão antiga "sem arquivos de textura" (`docs/PLANO.md` §2).
- **Conferido** numa galeria com o Three.js r187 do jogo (ACES, sol com sombras, ambiente PMREM, navegador sem GPU): cores, relevo,
  brilho, metais, emissivos e recorte de alfa (inclusive nas sombras) corretos. **Ainda não estão ligadas ao mundo**: escolher onde
  usar cada uma é trabalho de criação. Não foram vistas no Windows nem numa GPU de verdade.

## Arquivos de cada material (`game/texturas/<nome>/`)

| Arquivo | Conteúdo | Cor | No Three.js |
|---|---|---|---|
| `albedo.jpg` (nos cartões: `albedo.png`, com alfa) | cor da superfície, sem luz nem sombra | sRGB | `map` com `colorSpace = THREE.SRGBColorSpace` |
| `normal.jpg` | relevo fino, convenção OpenGL (verde = +Y), a padrão do Three.js | linear | `normalMap` |
| `orm.jpg` | **R** = oclusão, **G** = rugosidade, **B** = metal | linear | o mesmo arquivo em `aoMap`, `roughnessMap` e `metalnessMap`, com `roughness: 1` e `metalness: 1` (ou 0 se não for metal) |
| `altura.jpg` | altura 0..1 (vale `relevo_m` metros) | linear | `displacementMap` (só com malha densa) ou parallax |
| `emissivo.jpg` (só `cinzas`, `lava`, `cristal`, `folhas_feeria`) | brilho próprio | sRGB | `emissiveMap`, `emissive: 0xffffff`, `emissiveIntensity` 2–4 (bloom) |

`catalogo.json` lista tudo (categoria, tamanho real, `relevo_m`, descrição, uso, arquivos). `src/texturas_catalogo.js` é a mesma lista
como módulo JS, para o catálogo já estar pronto quando o jogo carrega, sem esperar um `fetch()` (que também funciona no Electron em `file://`: testado no Electron do jogo). Os dois são gerados; não edite à mão.

## Usar no jogo

`src/texturas.js` monta o material com as regras acima:

```js
import * as THREE from 'three';
import { materialPBR, repeticoes, descartaPBR } from './texturas.js';

// piso de lajotas de 12 m × 8 m (PlaneGeometry: UV 0..1 no objeto todo)
const piso = new THREE.Mesh(new THREE.PlaneGeometry(12, 8), materialPBR('lajota', { repetir: repeticoes('lajota', 12, 8) }));

// muro de pedra de 6 m × 3 m (BoxGeometry: UV 0..1 em cada face; use a face maior)
const muro = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 0.8), materialPBR('pedra_muro', { repetir: repeticoes('pedra_muro', 6, 3) }));

// cartão de folhas (alphaTest 0.5 e frente/verso já ligados) e lava com brilho forte
const ramo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), materialPBR('folhas'));
const lava = materialPBR('lava', { brilho: 3 });

descartaPBR(); // ao trocar de reino: libera da GPU tudo o que foi carregado
```

- `materialPBR(nome, { repetir, brilho, relevo })` devolve um `MeshStandardMaterial` **em cache** (mesmo nome + opções = mesmo objeto).
  Para mudar a cor de um objeto só: `const m = materialPBR('folhas').clone(); m.color.set('#c8e08a');` (`color` multiplica o albedo).
- `relevo: 1` liga o `displacementMap` na escala real (`relevo_m`); só vale em malha bem subdividida.
- Para um material próprio (ex.: `ShaderMaterial` do terreno), carregue os arquivos seguindo a tabela acima.
- **Memória de GPU**: cada material de 1K ocupa ~17 MB (3 mapas com mipmaps). Carregue só os do reino atual (10–15) e chame
  `descartaPBR()` na troca. O ambiente do céu (`scene.environment`, já feito em `src/sky.js`) é o que faz os metais refletirem.

## Escala e repetição

- `tamanho_m` (no catálogo JS: `m`) = metros reais que **uma** repetição cobre. Repetições = tamanho do objeto ÷ `tamanho_m`
  (é o que `repeticoes()` calcula). Exemplos: `grama` 2 m, `rocha` 3 m, `tijolo` 2 m, `ouro` 0,5 m.
- **Terreno**: UV de mundo no shader (`posMundo.xz / tamanho_m`) e mistura por inclinação e altura: `grama` no plano, `rocha` nas encostas
  (> ~35°), `terra`/`cascalho` nas trilhas, `neve` no alto, `areia`/`lama` na margem da água. Para esconder a repetição em áreas grandes,
  amostre a mesma textura em duas escalas (×1 e ×0,23, girada) e misture por ruído; em encostas muito fortes, projeção triplanar.
- Relevo fraco ou forte demais num lugar específico: `material.normalScale.set(k, k)` (1 = real).

## Cartões de vegetação

- O desenho já vem "plantado": base do tufo na borda de baixo (grama, flores, samambaia) ou galho entrando por baixo (folhas, pinheiro).
- **Copas**: 20–60 cartões `folhas`, `folhas_outono` ou `folhas_pinheiro` espalhados e girados dentro do volume da copa atual
  (`src/flora.js`), com as normais apontando para fora da copa para a luz ficar macia. Com `InstancedMesh`, um draw call por espécie.
- **Grama alta, flores e samambaia**: 2–3 planos cruzados em estrela; balance os vértices de cima com o vento no vertex shader.
  A base já vem escura, para se fundir com a textura `grama`.
- **Hera**: repete sem costura; plano encostado no muro (com `polygonOffset`) ou como decalque.
- **Sombras**: com `castShadow`, o Three.js recorta a sombra pelo alfa (`alphaTest`). A cor dos pixels transparentes já foi espalhada a
  partir das folhas, para os mipmaps não criarem contorno escuro.

## Sugestão por reino

| Reino | Materiais |
|---|---|
| Valdoria | `grama`, `grama_seca`, `terra`, `cascalho`, `lama`, `rocha`, `rocha_musgo`, `pedra_muro`, `paralelepipedo`, `reboco`, `madeira_tabuas`, `madeira_viga`, `telhado_telha`, `telhado_ardosia`, `telhado_palha`, `casca`, `casca_pinheiro`, `casca_betula`, `agua`, `tecido`, `tecido_estandarte`, `ferro` + cartões `folhas`, `folhas_outono`, `folhas_pinheiro`, `grama_tufo`, `flores`, `samambaia`, `hera` |
| Feéria | `musgo`, `chao_floresta`, `casca_betula`, `cristal`, `agua`, `folhas_feeria`, `samambaia` (tingida de azul-violeta), `flores` |
| Subterra | `pedra_caverna`, `cristal`, `ouro`, `bronze`, `ferro`, `madeira_viga`, `cascalho`, `lama` |
| Terras Cinzentas | `cinzas`, `osso`, `rocha`, `grama_seca`, `lajota` e `pedra_muro` (ruínas), `ferro` |
| Abismo | `lava`, `obsidiana`, `osso`, `cinzas`, `ferro`, `bronze` |
| Elísia | `marmore`, `ouro`, `lajota`, `grama`, `flores`, `agua`, `tecido_estandarte` |

## Materiais

### Rocha e caverna

| Material | 1 repetição | O que é | Onde usar |
|---|---|---|---|
| `rocha` | 3 m | Rocha de penhasco/rochedo cinza-amarronzada, com faces lascadas, fraturas e líquen. | Penhascos, rochedos, montanhas, Pico do Alvorecer, círculo de pedras. Ótima com projeção triplanar. |
| `rocha_musgo` | 3 m | Rocha com almofadas de musgo nas reentrâncias e partes mais abrigadas; a pedra fica escura e úmida em volta do musgo. | Florestas, Feéria, beira de rio, Pântano, ruínas antigas. Misture com "rocha" para variar. |
| `pedra_caverna` | 3 m | Rocha escura de caverna/mina, em camadas, úmida, com veios finos de quartzo. | Subterra, Mina de Valdoria, grutas, masmorras naturais. Partes úmidas brilham (rugosidade baixa). |

### Construção: muros, pisos e paredes

| Material | 1 repetição | O que é | Onde usar |
|---|---|---|---|
| `pedra_muro` | 2 m | Muro medieval de blocos de pedra rústicos em fileiras, juntas fundas de argamassa e musgo. | Muralhas, Fortaleza de Cinzas, casas de pedra, pontes, poços, torres, ruínas. 1 repetição = 2 m. |
| `tijolo` | 1 m | Tijolos de barro cozido feitos à mão, amarração corrida, quinas gastas e lascadas, eflorescência leve. | Casas, chaminés, fornos, fortes, bordas de poço. 1 repetição ≈ 1 m (4 tijolos por fileira). |
| `paralelepipedo` | 2 m | Calçamento de seixos arredondados e polidos pelo uso, com terra, pedrinhas e musgo nas juntas. | Ruas de Vale-Claro e Pedra-Fria, praças, pátio da fortaleza, pontes. 1 repetição = 2 m. |
| `lajota` | 3 m | Piso de lajes grandes de pedra, gastas e polidas pelo uso, quinas lascadas, algumas rachadas. | Pisos de castelo, catedral da Morte, salões, pátios, criptas. 1 repetição = 3 m. |
| `reboco` | 2 m | Reboco caiado com marcas de colher, trincas finas, manchas de água e buracos que mostram a pedra por baixo. | Paredes de casas da vila, igrejas, tavernas (combine com madeira_viga para enxaimel). 1 repetição = 2 m. |
| `marmore` (metal) | 2 m | Mármore branco polido com veios cinzentos sinuosos e veios dourados finos. | Elísia (palácios, colunas, escadarias), altares, túmulos nobres, salão do trono. Bem liso: reflete o ambiente. |

### Chão e terreno

| Material | 1 repetição | O que é | Onde usar |
|---|---|---|---|
| `grama` | 2 m | Gramado denso visto de cima: milhares de folhas de grama em camadas, verdes variados e algumas secas. | Chão principal de Valdoria (campos, vales, beira de estrada). 1 repetição = 2 m. Misture com terra pela altura/inclinação. |
| `grama_seca` | 2 m | Capim seco e amarelado, mais ralo, com terra aparecendo. | Planícies secas, Encruzilhada, arredores da Árvore Morta, fim de outono, colinas ventosas. |
| `terra` | 2 m | Terra marrom com torrões, pedrinhas e gravetos. | Estradas e trilhas, hortas, chão de aldeia, margens, base para misturar com grama. 1 repetição = 2 m. |
| `lama` | 2 m | Lama molhada com poças rasas que refletem, bolhas e marcas. | Pântano, estradas depois da chuva, curral, margem de rio. As poças têm rugosidade quase zero. |
| `cascalho` | 1 m | Cascalho/brita solta: pedrinhas arredondadas e lascadas de tamanhos e cores variados. | Caminhos de jardim, leito seco de rio, pátios, beira de estrada, fundo de poço raso. 1 repetição = 1 m. |
| `areia` | 2 m | Areia fina com ondulações do vento, grãos brilhantes e conchinhas/pedrinhas raras. | Praias, margens, dunas, arena, leito de rio. 1 repetição = 2 m. |
| `neve` | 2 m | Neve moldada pelo vento: cristas (sastrugi), ondulações finas, crosta de gelo lisa, sombras azuladas e cristais que cintilam. | Pedra-Fria, Pico do Alvorecer, topo de montanhas, telhados no inverno. O vento corre no sentido do U. |
| `musgo` | 1 m | Tapete de musgo em almofadas, com fios finos e cápsulas avermelhadas. | Chão da Feéria, florestas úmidas, pedras e troncos caídos, telhados velhos, Pântano. 1 repetição = 1 m. |
| `chao_floresta` | 2 m | Chão de floresta: folhas secas de vários tipos e cores, gravetos, agulhas de pinheiro e terra escura. | Florestas de Valdoria, trilhas no bosque, arredores da Árvore Morta (outono). 1 repetição = 2 m. |

### Madeira e cascas de árvore

| Material | 1 repetição | O que é | Onde usar |
|---|---|---|---|
| `madeira_tabuas` (metal) | 2 m | Assoalho/parede de tábuas com veios, nós, frestas, pregos e desgaste. | Pisos e paredes de casas, tavernas, celeiros, pontes, docas, carroças, baús, portas. Tábuas no sentido do U. |
| `madeira_viga` | 2 m | Viga lavrada a enxó: veio longo quase reto, conchas rasas das batidas da enxó, rachaduras de secagem, nós e pátina cinza. | Enxaimel (com reboco), vigas, postes, escoras da mina, palanques, cercas grossas, pontes, mesas rústicas. Veio no sentido do U. |
| `casca` | 1 m | Casca de árvore (carvalho/castanheira): sulcos verticais profundos, placas fibrosas, líquen e musgo. | Troncos de árvores caducas de Valdoria, Árvore Morta (escurecida), toras, lenha. Sulcos no sentido do V. |
| `casca_pinheiro` | 1 m | Casca de pinheiro: placas grossas em camadas, laranja-avermelhadas por dentro, fendas escuras. | Pinheiros e abetos (Pedra-Fria, encostas), toras de pinho, paliçadas. |
| `casca_betula` | 1 m | Casca de bétula: branca-creme, lenticelas escuras horizontais, cicatrizes pretas e lascas descascando. | Bétulas claras (bosques de Valdoria, Feéria pálida), toras decorativas. Lenticelas no sentido do U. |

### Telhados

| Material | 1 repetição | O que é | Onde usar |
|---|---|---|---|
| `telhado_telha` | 1,5 m | Telhado de telhas planas de barro com ponta arredondada (rabo-de-castor), sobrepostas, com musgo e sujeira. | Telhados de casas e igrejas de Vale-Claro. A ponta arredondada aponta para +V (beiral para baixo na textura). |
| `telhado_ardosia` | 1 m | Telhado de ardósia: placas escuras retangulares, bordas lascadas, camadas de clivagem e líquen. | Fortaleza, torres, Pedra-Fria, casas nobres, catedral. Fileiras sobrepostas no sentido do V (beiral para baixo). |
| `telhado_palha` | 2 m | Telhado de palha/sapê em camadas: feixes de colmo, pontas irregulares, tons dourados e acinzentados. | Casas de camponeses, celeiros, estábulos, cabanas. Palha descendo no sentido +V (beiral para baixo). |

### Metais

| Material | 1 repetição | O que é | Onde usar |
|---|---|---|---|
| `ferro` (metal) | 1 m | Ferro forjado/batido com marcas de martelo, carepa escura, riscos e ferrugem em placas. | Portões, grades, dobradiças, armaduras velhas, correntes, engrenagens de Subterra, Abismo, cravos e chapas. |
| `bronze` (metal) | 1 m | Bronze fundido envelhecido: brilho dourado-avermelhado com pátina verde (azinhavre) nas reentrâncias. | Sinos, estátuas, portas de templo, engrenagens e golens de Subterra, candelabros, escudos ornamentados. |
| `ouro` (metal) | 0,5 m | Ouro batido: polido nas partes altas, levemente escurecido nas reentrâncias, com riscos finos. | Tesouros de Subterra (Grimbolt), cálices, coroas, molduras, detalhes de Elísia, moedas. |

### Tecidos e couro

| Material | 1 repetição | O que é | Onde usar |
|---|---|---|---|
| `tecido` | 0,3 m | Linho/lã rústica tecida à mão (tela): fios grossos e irregulares, cor mesclada, fiapos e manchas. | Roupas de camponeses, sacos, toldos, velas, cortinas, tendas, panos de mesa. Pode tingir com material.color. |
| `tecido_estandarte` | 0,3 m | Sarja de lã clara (diagonais bem marcadas) com dobras leves, para estandartes, bandeiras, capas e tapeçarias — feita para tingir. | Estandartes da Legião, bandeiras de Valdoria, capas, tapeçarias, tendas nobres. Albedo quase branco: use material.color para a cor. |
| `couro` | 0,5 m | Couro curtido com grão em relevo, vincos de dobra, rugas finas, partes gastas mais claras e lisas e arranhões. | Selas, arreios, cintos, bainhas, botas, bolsas, encadernações, escudos de couro, cadeiras. |

### Reinos

| Material | 1 repetição | O que é | Onde usar |
|---|---|---|---|
| `cinzas` (emissivo) | 2 m | Chão de cinzas finas com crosta rachada, pedaços carbonizados, lascas de osso e brasas raras. | Terras Cinzentas (reino da Morte), campos queimados, ruínas incendiadas. O mapa emissivo traz brasas (opcional). |
| `lava` (emissivo) | 2 m | Lava: crosta de basalto escuro rachada em placas, com fendas incandescentes e poças derretidas. | Abismo (reino de Belzamor), vulcões, forjas infernais. Use o emissivo com emissiveIntensity 2–4 para o bloom. |
| `obsidiana` | 1 m | Obsidiana: vidro vulcânico preto com fraturas conchoidais, arestas vivas e brilho arroxeado. | Abismo (trono, altares, espinhos, pilares), lâminas, portais sombrios. Bem lisa: reflete o ambiente. |
| `cristal` (emissivo) | 1 m | Cristal facetado translúcido (azul-ciano) com brilho interno nas arestas e veios. | Subterra (veios de cristal, lanternas), Feéria (tinja o emissivo de violeta/rosa), portais, relíquias. |
| `osso` | 0,5 m | Osso velho: marfim amarelado, fibras longitudinais, rachaduras ao longo da fibra, poros alongados, descamação e manchas de terra. | Terras Cinzentas (pilhas de ossos, tronos e arcos de ossos), esqueletos, relíquias, cabos de armas. Fibras no sentido do U. |
| `agua` | 4 m | Ondulações de água (use só o normal; role dois deslocamentos em sentidos diferentes para animar). | Rios, lagos, Pântano, poças, fontes, mar de nuvens (Elísia) com cor clara. Albedo/orm são neutros. |

### Cartões de vegetação (RGBA, com alfa)

| Material | 1 repetição | O que é | Onde usar |
|---|---|---|---|
| `folhas` (alfa) | 1 m (cartão) | Ramo de folhas largas (verão) com galhos, nervuras, manchas e furinhos de inseto. Cartão RGBA. | Copas de carvalho e árvores de folha larga, arbustos e cercas vivas: vários cartões cruzados ou em leque dentro do volume da copa. Tinja com material.color para variar a espécie (bétula: mais amarelo). |
| `folhas_outono` (alfa) | 1 m (cartão) | Ramo de folhas lobadas (carvalho) em cores de outono: vermelho, laranja, amarelo e algumas ainda verdes. | Copas de outono, bosques do caminho para as Terras Cinzentas, folhas caídas em cartões deitados. |
| `folhas_feeria` (emissivo, alfa) | 1 m (cartão) | Ramo de folhas em coração de Feéria: violeta e rosa, com nervuras e bordas que brilham (mapa emissivo). | Árvores e arbustos do reino das fadas (Aelindra). Use emissiveMap + emissiveIntensity 1.5–3 para o brilho. |
| `folhas_pinheiro` (alfa) | 0,8 m (cartão) | Ramo de pinheiro: galho com raminhos cobertos de agulhas, pontas mais claras (brotos novos). Cartão RGBA. | Copas de pinheiros e abetos (Picos Gelados, bosques do norte), guirlandas e coroas de Natal medievais. |
| `grama_tufo` (alfa) | 0,6 m (cartão) | Tufo de grama visto de lado: lâminas curvas, algumas secas, pontas claras e hastes com sementes. Cartão RGBA. | Grama alta em cartões cruzados (2 ou 3 planos em estrela) espalhados sobre a textura "grama"; base escura para se fundir com o chão. Balance os vértices de cima com o vento. |
| `flores` (alfa) | 0,6 m (cartão) | Moita de flores do campo vista de lado: margaridas, papoulas, centáureas, botões-de-ouro e lavanda, com caules e folhas. Cartão RGBA. | Prados de Valdoria, jardins de aldeia, túmulos, beira de estradas, campos de Elísia. Use 2 planos cruzados. |
| `samambaia` (alfa) | 1 m (cartão) | Samambaia: várias frondes arqueadas saindo do centro, folíolos recortados, pontas novas mais claras. Cartão RGBA. | Sub-bosque de florestas úmidas, beira de riachos, Feéria (tinja de azul-violeta), ruínas sombreadas. Use 2–3 planos cruzados ou um leque de cartões. |
| `hera` (alfa) | 1 m | Hera cobrindo parede: ramos que se cruzam e folhas de 5 lobos com nervuras claras; repete sem costura (alfa transparente entre as folhas). | Por cima de muros, torres, ruínas e troncos: plano com polygonOffset na frente da parede, ou decalque. Ajuste a densidade cortando o alfa com alphaTest mais alto. |

## Gerar de novo, em 2K ou 4K

```bash
pip install numpy pillow                                        # Python 3.10+
python3 tools/texturas/gerar.py                                 # tudo: calcula em 2K e grava 1K em game/texturas/ (~3 min com 4 núcleos)
python3 tools/texturas/gerar.py --mestre ~/texturas_2k          # também guarda a versão 2K (~170 MB) fora do repositório
python3 tools/texturas/gerar.py --res 4096 --mestre ~/texturas_4k --repo ""
python3 tools/texturas/gerar.py --so rocha,grama --previa /tmp/previas   # conferir só alguns, com prévias iluminadas
```

Gerar todos reescreve `catalogo.json` e `src/texturas_catalogo.js`. Material novo: copie uma receita de `tools/texturas/mat_*.py`
(decorador `@material`); alturas em px na escala de 1024 ("px-1024"), cores com `rgb()` e `ramp()`, carimbos com `Layer.put`.
