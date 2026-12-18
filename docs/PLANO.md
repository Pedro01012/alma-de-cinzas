# Plano do projeto — estado, tarefas e divisão de trabalho

> Este é o **quadro de controle** do projeto. Quem terminar algo marca o checkbox **no mesmo commit** que entrega a tarefa.
> Legenda: ✅ pronto e visto funcionando · 🟡 escrito e compila, **nunca visto rodando** · ⬜ não começou.
> Última atualização do estado: 2026-12-17.

## 1. Onde estamos (sem enfeite)

**Já há uma luta de teste e uma travessia entre dois reinos.** Ao abrir aparece a tela de título (o cavaleiro numa clareira de Valdoria, câmera orbitando); com um clique
você controla o cavaleiro em 3ª pessoa: anda, corre, rola, pula, troca entre as 6 armas, golpeia (leves em combo, pesados com carga, golpe de corrida, pancada de escudo), bloqueia, **apara**, trava a mira, usa **cinco poderes** (`Q` fogo, `R` gelo, `F` raio, `C` Passo da Morte, `V` Luz) e atira **flechas** com o Arco de Luar (botão direito mira, esquerdo segurado puxa a corda);
a ~34 m ao norte há três **soldados da Legião** que perseguem, cercam (no máximo 2 atacam por vez), erguem o escudo, cambaleiam, morrem — e matam você: o jogador renasce e eles voltam para casa.
Com M você abre a carta e pode escolher **Guiar até o portal**. No Círculo de Pedras, use E para entrar em Feéria. Siga os cristais até o salgueiro-catedral ou volte pelo arco.
**Ainda faltam a IA dos novos inimigos, o duelo com Gorthak, a história, a interface completa, a ligação do áudio aos eventos e o save.** Os sete modelos da entrega 02 já podem ser ligados à lógica. Consulte [o repasse](Repasse-Claude-02.md).

| Área | Estado | Observação |
|---|---|---|
| Renderização (WebGL2, MSAA, bloom, ACES, grade de cor) | ✅ | `src/renderer.js` |
| Céu procedural, ciclo dia/noite, luz e sombras | ✅ | troca suave entre sol e lua, oclusão no alto e ultra |
| Terreno em quadtree com LOD, colisores 2D, streaming | ✅ | `src/world.js` |
| Água / lava / mar de nuvens (shader) | ✅ | espuma nas margens dos rios e do mar |
| Vegetação e rochas instanciadas (3 LODs, vento) | ✅ | `src/flora.js` |
| Texturas PBR em 1K | ✅ | 38 superfícies e 8 cartões em `game/texturas/`. Valdoria usa até 15 materiais do médio ao ultra e 11 no baixo. |
| Reino **Valdoria** — relevo, rios com vaus, estradas, biomas, 8 atmosferas | ✅ | Vale-Claro, Moinho Parado, Pedra-Fria, Fortaleza de Cinzas, Círculo de Pedras e Farol vistos em captura. O Círculo de Pedras já leva a Feéria. Ainda sem NPCs de história. |
| Entrada (teclado, mouse com pointer lock, gamepad) | 🟡 | `src/input.js` — teclado/mouse **vistos em jogo** (entrada simulada pelo `__dev.run`); caminhos do gamepad escritos e **nunca testados** |
| Personagens humanoides procedurais (22 kits, capa com física de tecido) | 🟡 | `src/rig.js` — **cavaleiro visto em jogo** (capa: parada, andando, correndo, rolando, morrendo); capitão, Valerian, Gorthak e fada vistos só na folha; os outros kits ainda não |
| Animação (locomoção, poses-chave, camadas) | ✅ | `src/anim.js` — andar, correr, golpes, rolagem, pulo, guarda, morte e queda **vistos em jogo**; `locomotion()` (pernas) ainda a reescrever |
| 6 armas (modelo 3D + golpes) | ✅ | `src/weapons.js` — as 6 **vistas em jogo** (troca por 1–6, golpes); o **Arco de Luar** foi refeito (modelo, corda que segue a mão, pose de mira reta, para cima e para baixo) e **visto em jogo**; falta a variante do arco da Legião |
| Casca Electron (tela cheia, F11, single-instance) | ✅ | abre e captura tela; **não** testado no Windows |
| Jogador (andar/correr/rolar/pular, estamina, vida, golpes) e câmera orbital | ✅ | `src/player.js`, `src/camera.js` — vistos em jogo: colisão com troncos, água funda é parede (> 1,2 m), inclinação máxima, câmera com colisão, morte e renascimento; trava de mira (Tab) com alvos e barras de vida dos inimigos |
| Interface mínima (título, pausa, barras, arma) | 🟡 | `src/hud.js` — **provisório**; a interface de verdade é da Trilha C (`ui.js`) |
| Combate: dano, guarda/aparar, poise, hit-stop, FX de impacto e trilhas | ✅ | `src/combat.js`, `src/fx.js`, `src/body.js` — **vistos em jogo** contra o Soldado da Legião (números e capturas); **faltam marcações de ataque de chefe (telegraph), luzes pontuais e flechas** |
| Poderes (fogo, gelo, raio, sombra, luz) e estados alterados | ✅ | `src/powers.js`, `src/proj.js`, `src/status.js` — **os 5 vistos em jogo** contra o Soldado da Legião (números e capturas: dano, congelar/estilhaçar, raio em cadeia e na água, salto às costas, cura e Medo); **gamepad (`LB` + botões) nunca testado**; sem inimigo morto-vivo para a Luz ferir (testado com `cfg.tags` injetado) |
| Arco e flechas (mira, tensão, disparo, perfuração, flechas cravadas) | ✅ | `src/arrows.js`, `Combat.arrow`, `weapons.js` — **visto em jogo** (mirar, meia tensão e tensão total com o anel dourado, soltar, rastro, impacto, flecha cravada) e por números (26 no peito, ×1,5 na cabeça, perfura 26 → 19,5, a guarda bloqueia); **gamepad (`LT`/`RT`/`RB`) nunca testado**; ainda **nenhum inimigo atira** |
| Modelos do prólogo e da Legião | ✅ | Lobo, arqueiro, bruto, capitão, esqueleto, Gorthak e Silêncio vistos na vitrine. O catálogo ainda depende da integração com os encontros. |
| Objetos do prólogo | ✅ | Estaca, Lanterna, mesa e duas cadeiras vistas em estúdio. Carregamento por marcador e descarte testados. |
| Inimigos, IA, chefes | 🟡 | `src/enemies/` — **só o Soldado da Legião** (visto em jogo); arqueiro, bruto, capitão, lobo, esqueleto… e todos os chefes ⬜; sem desvio de obstáculos (pode prender em troncos) |
| Feéria — cenário inicial e portal | ✅ | Círculo de Pedras, lagos, floresta violeta e Trono de Prata vistos no jogo. Faltam a Névoa do Esquecimento, os encontros e a história. |
| Subterra, Terras Cinzentas, Abismo, Elísia | ⬜ | ainda sem cenários |
| História, diálogos, cutscenes, finais | ⬜ | **roteiro e rascunho dos diálogos já escritos** em `docs/ROTEIRO.md`; falta implementar no jogo |
| Fontes e módulo de áudio | ✅ | Fontes conferidas em tela. Música no primeiro clique. Sinal das 15 trilhas e chamadas dos 21 efeitos testados em Chromium. Falta ligar os efeitos ao combate. |
| Mapa e bússola | ✅ | Tecla M. Sete lugares em Valdoria e dois em Feéria. Descoberta por proximidade e guia opcional para o portal, durante a sessão. |
| Menus completos e save | ⬜ | |
| Empacotamento Windows/Linux (.exe / zip portátil) | ⬜ | plano em §6 |

**Escopo realista**: Three.js + Electron produz um jogo 3D estilizado bom, não um AAA como *Crimson Desert*. A meta é
chegar o mais perto possível em atmosfera, escala percebida e iluminação, com combate e chefes divertidos.

## 2. Decisões já tomadas (não reabrir sem motivo forte)

- **App de download** em Electron (Chromium + WebGL2); nada de depender de internet. Windows (zip portátil com `.exe`) é o alvo principal; Linux também; macOS "se der".
- **Three.js r187** empacotado por esbuild. Texto, interface e documentação em **pt-BR**.
- **Visual**: estilizado ("cartunesco") + iluminação realista, neblina volumétrica falsa, bloom, céu vivo. Modelos e animações **procedurais** (sem arquivos de modelo). **Texturas**: o dono pediu (2026-12-17) texturas ultra-realistas de todo o cenário, então há arquivos em `game/texturas/` (46 materiais PBR em 1K, ~58 MB), **gerados por código** em `tools/texturas/` (sem fotos) e regeráveis em 2K/4K.
- **Gameplay**: 3ª pessoa, 6 armas, 5 poderes, estamina, bloqueio/rolagem, trava de mira. Detalhes em `docs/DESIGN.md`.
- **Divisão de trabalho entre os agentes** (decisão do dono em 2026-12-17, substitui a anterior): o **Claude** faz **toda a lógica** — combate, IA, chefes, história e cenas, missões, salvar, Velas, Marca da Morte, progressão, portais, NPCs, o funcionamento da interface — além de empacotamento, testes, desempenho e **integrar** as entregas do GPT.
  O **GPT** faz as **formas, os desenhos e os modelos 3D** — personagens, criaturas, chefes, construções, props, o visual dos reinos, texturas, efeitos visuais, o visual da interface e o áudio. Contratos de encaixe: `docs/ARQUITETURA.md` §9.1; como entregar: `docs/CANAL.md`.
- **Estrutura de mundo**: Valdoria é o mundo aberto central (~2,6 km) com portais para os outros 5 reinos; ordem: Feéria e Subterra desde o início → Terras Cinzentas (após os dois selos) → Abismo → Elísia.
- **Nomes e história** (Sir Aldren, Aveline, A Morte, Gorthak, Aelindra, Grimbolt, Valerian, Belzamor…) foram **propostos por Claude** a partir do pedido do dono do projeto. Podem ser trocados — mas é uma decisão do dono, não dos agentes.

## 3. Marcos (ordem sugerida)

- [x] **M0 — Motor**: renderer, céu, mundo, flora, água, Valdoria (terreno).
- [x] **M1 — Cavaleiro andando**: ver rig/armas na tela, jogador com câmera, colisão, pulo/rolagem, HUD mínimo, loop título→jogo. *(2026-12-16; visto em capturas de tela do navegador headless — **não** testado com GPU real, nem no Windows, nem com gamepad)*
- [ ] **M2 — Combate**: dano/defesa, 6 armas funcionando, FX (trilhas, faíscas, hit-stop), 5 poderes, inimigos da Legião, lobo, esqueleto. *(**M2a feito** em 2026-12-16: dano/defesa/poise/hit-stop/FX e o Soldado da Legião, visto em jogo; **M2b feito** em 2026-12-17: os 5 poderes e os estados alterados, vistos em jogo; **M2c-1 feito** em 2026-12-17: o Arco de Luar e as flechas, vistos em jogo; faltam o arqueiro e os demais inimigos)*
- [ ] **M3 — Valdoria jogável**: vilas e construções, NPCs, velas (checkpoints), mapa, Lanterna, Memórias de Aveline, prólogo com Gorthak e pacto com a Morte.
- [ ] **M4 — Feéria e Subterra**: reinos, inimigos, chefes Aelindra e Grimbolt, Selos de Prata e de Ouro.
- [ ] **M5 — Terras Cinzentas, Abismo, Elísia**: reinos, Valerian, Cérbero, Belzamor (3 fases), final.
- [ ] **M6 — Acabamento**: menus, opções de qualidade, áudio procedural, save/continuar, Marca da Morte, finais e Grimório.
- [ ] **M7 — Entrega**: empacotar Windows/Linux, testar, notas de versão.

## 4. Quadro de tarefas

> Desde 2026-12-17 (§2): a **lógica** de todas as trilhas é do Claude; o **visual** (modelos, construções, reinos, texturas, visual da interface) é do GPT. As trilhas abaixo continuam valendo como lista do que falta.

### Trilha A — Gameplay / motor de personagens (arquivos: `rig.js`, `anim.js`, `weapons.js`, `input.js`, `player.js`, `camera.js`, `combat.js`, `fx.js`, `enemies/`, `bosses/`)
- [x] Refinar as mãos, as botas articuladas, as bolsas e o tabardo de Aldren. Visto na praça ao fim da tarde.
- [x] Compor os modelos de Hilda, Tobias, aldeão e aldeã, conferir poses e integração com Npc e criarModelo. Retratos conferidos na praça.
- [x] Aldren com capa bordada, elmo e placas articuladas. Vistos de frente e de costas na praça.
- [x] Modelo de Silêncio com asas, pés, bico e olhar articulados no catálogo.
- [x] Gorthak com machado, máscara e pele de lobo. Esqueleto articulado com reconstrução. Falta o duelo na lógica.
- [x] Kits da Legião e poses do arco, do malho e da espada com escudo no catálogo. IA pendente.
- [x] Lobo cinzento articulado no catálogo de modelos, com mordida, uivo e apoio das patas. Falta ligá-lo à IA.
- [x] **Folha de contato** (`game/sheet.html` + `src/sheet.js`, usada com `tools/shot.mjs`; ver `docs/ARQUITETURA.md` §8): cavaleiro + 6 armas + andar/correr/golpes/rolagem/morte **vistos e corrigidos** (frisos dourados, morte que levantava, rolagem atravessando o chão, IK da mão esquerda). **Falta** passar pelos outros 21 kits e pelo arco.
- [ ] Reescrever o trecho confuso de `locomotion()` (abdução lateral das pernas) depois de ver o resultado.
- [x] `player.js`: andar/correr/esquivar/pular, colisão com `world.resolve`, estamina, vida, essência; ligar `Animator` e `Rig` (visto em jogo, 2026-12-16; contrato em `docs/ARQUITETURA.md` §7.1). **Falta** golpe de arco/flechas (M2), essência e poderes, interação (`E`).
- [x] `hud.js` provisório + laço título → jogo → pausa em `main.js` (Trilha C troca por `ui.js` mantendo `Hud.onStart/onResume/update(p)`).
- [x] `camera.js`: órbita em 3ª pessoa, colisão com o terreno/água/troncos, efeitos (tremor, FOV ao correr/mirar), órbita do título (visto em jogo).
- [x] Trava de mira (Tab/botão do meio): escolhe o alvo no cone da câmera, a câmera e o corpo o encaram, golpes saem na direção dele; marca e barra de vida no HUD (visto em jogo). **Falta** trocar de alvo sem soltar a trava (analógico direito).
- [x] `combat.js`: janelas de acerto por arma (`hit`, `arc`, `reach`), pacote de dano, bloqueio/parry, quebra de poise, hit-stop, golpe pelas costas e crítico em atordoado, ficha de ataque (visto em jogo, 2026-12-16; contrato em `docs/ARQUITETURA.md` §7.2).
- [x] `fx.js`: partículas (faíscas, clarões, poeira) e trilhas de lâmina (visto em jogo).
- [x] `fx.js`: raios (fitas), cristais e cascas de gelo, fumaça de sombra, pulso de luz (vistos em jogo, 2026-12-17).
- [ ] `fx.js` (resto): luzes pontuais em pool e marcações de ataque no chão (telegraph) — precisam dos chefes.
- [x] 5 poderes: Fogo (Q), Gelo (R), Raio (F), Sombra/Passo da Morte (C), Luz (V) + estados queimadura, frio, congelado, choque e Medo (`powers.js`, `proj.js`, `status.js`; visto em jogo, 2026-12-17; contrato em `docs/ARQUITETURA.md` §7.3). **Falta** testar com controle, carregar o poder segurando a tecla (versão ampliada, `docs/DESIGN.md` §5) e as combinações restantes (Fogo + madeira; Luz + espectros precisa do espectro).
- [x] Inimigo: **soldado da Legião** (`enemies/`, ficha em `legion.js`).
- [x] **Arco de Luar e flechas** (`arrows.js`, `weapons.js`, `player.js`; visto em jogo, 2026-12-17; contrato em `docs/ARQUITETURA.md` §7.3). **Falta** testar com controle e a variante do arco da Legião.
- [ ] Inimigos: arqueiro (as flechas já existem: `G.arrows.shoot`), bruto e capitão da Legião; lobo; esqueleto; espectro; fada; goblin; diabrete; golem de engrenagens.
- [ ] Chefes: Gorthak, Aelindra, Grimbolt (sobre golem), Valerian, Cérbero, Belzamor (3 fases).
- [ ] Suporte a controle (gamepad) em todo o jogo.

### Trilha B — Mundo / conteúdo (arquivos: `realms/*.js`, `flora.js`, `world.js`, `water.js`, `sky.js`)
- [x] Empacotar somente o lote 05 sobre o prólogo com Ponte e Praça. Guia no Repasse-Claude-05.md.
- [x] Preparar cenas em Blender para os retratos de Aldren e da ampulheta. Prévias conferidas.
- [x] Ligar o rosto, as pálpebras e a ampulheta da Morte às poses no Limbo. Vistos com Silêncio em duas capturas.
- [x] Modelar elmo, peitoral e ombreiras no Blender e vestir o Rig com peças GLB locais. Vistos em Vale-Claro.
- [x] Orientar copas por galho e calcular a luz no verso das folhas. Visto na estrada do portal e na clareira.
- [x] Dar relevo próprio à casca e bifurcações à Árvore Morta. Vista na clareira ao sol e ao anoitecer.
- [x] Montanhas além dos limites de Valdoria com perfis por qualidade, dia e neblina de altitude. Conferidas na ponte e na clareira.
- [x] Reunir os lotes visuais 03 e 04 sobre o prólogo do Claude e documentar a integração em Repasse-Claude-04.md.
- [x] Sombra com armadura, espada, manto e 48 partículas instanciadas. Vista em Vale-Claro ao anoitecer.
- [x] Modelo da Morte com capuz, ampulheta e ponto para Silêncio. Visto no Limbo.
- [x] Limbo com véu violeta, névoa de horizonte, reflexo, ondas de passos e luz fria na mesa. Ida e volta conferidas sem rede.
- [x] Sulcos, manchas de relva e sombras curtas na base dos troncos, rochas e construções. Vistos na estrada da floresta e na clareira.
- [x] Água turva com transição local, nenúfares e bruma em movimento no Pântano. Conferi os canais de dia e ao pôr do sol.
- [x] Pântano em (−700, −640) com canais, ilha, arcadas de pedra, rosácea vazada e acesso pela estrada do norte. Visto na tela.
- [x] Samambaias e cogumelos instanciados, folhas secas assentadas nos triângulos do solo. Capturas de perto e teste em declive.
- [x] Raízes, ramificações e grupos de folhas orientados por árvore. Testei três distâncias e vi os modos alto e baixo.
- [x] Clareira do Eremita, abrigo, hortas, lampiões e trilha pela estrada da fortaleza. Vistos de dia e ao anoitecer.
- [x] Preparar o repasse da entrega 03 com as diferenças da branch do prólogo, fotos, efeitos e o que a lógica pode reaproveitar.
- [x] Animar a fauna de Valdoria com seis cardumes, quatro bandos, respingos, ondas e sons por distância. Visto na ponte.
- [x] Corrigir valores inválidos no reflexo e no material das construções em ângulos rasantes. Conferir o salto e a revoada com o brilho ligado.
- [x] Remover volumes soltos nas bordas das árvores com folhagem recortada. Visto na praça de Vale-Claro.
- [x] Desgastar cantos e juntas das lajes, detalhar canteiros, ajustar vidraças e halos dos lampiões conforme a luz. Visto de dia e à noite.
- [x] Conferir a integração da entrega 02 com o Campo de treino e adaptar quatro testes offline à branch prologo-jogavel.
- [x] Margens dos rios com taboas, flores, nenúfares, seixos e musgo. Capturas junto à ponte conferidas.
- [x] Repasse acumulado com módulos prontos, pontos de interação testados e limites da integração em docs/Repasse-Claude-02.md.
- [x] Montagem e descarte de estaca e mesa via LUGARES, duas cadeiras, Lanterna com chama e apoio para Silêncio.
- [x] Ferramenta de captura offline sem HUD, com enquadramentos verticais e horizontais.
- [x] Entrega do trabalho anterior à nova divisão, conciliada com o plano do prólogo e as texturas da main em cad7dab.
- [x] Salgueiro-catedral, rosácea, trono com joias e arena circular de Feéria. Verificados o piso e os obstáculos.
- [x] Véu animado nos arcos, raízes, pingentes, vaga-lumes e pulsação das flores de Feéria. Caminho de 206 m nos dois sentidos.
- [x] Primeira área de Feéria e travessia nos dois sentidos, com troca de música, atmosfera, texturas e renascimento por reino.
- [x] Tufos e flores PBR com vento nas trilhas e nos prados. Carga offline, modo baixo e descarte cobertos por teste.
- [x] Cartões PBR nas árvores de folhas largas e nos pinheiros próximos. Conferidos no moinho e nas encostas.
- [x] Reboco, pedra, vigas, paralelepípedos e coberturas de telha, ardósia e palha com PBR nas vilas.
- [x] Terreno de Valdoria com grama, terra, rocha e cascalho em escala de mundo. Estrada de Pedra-Fria conferida em captura offline.
- [x] Lavouras, carroça, feno, cercas e galeria do Moinho Parado. Posições das espigas conferidas na troca de nível de detalhe.
- [x] Exterior de Pedra-Fria com muralhas, poço, pátio e dois acessos. Colisões verificadas nos dois níveis de detalhe.
- [x] Lampiões de proximidade, iluminação da forja e do cais, fumaça de chaminés e fagulhas animadas.
- [x] Casco curvo, velas costuradas, cabos de amarração, rede de pesca e estacas do cais apoiadas no leito.
- [x] Reflexos da cena no rio e no mar nos presets alto e ultra, com ondulação e recorte na linha da água.
- [x] Copas, arbustos, jardins e relva com folhas geradas localmente e vento. Lote por trecho, com versão leve no baixo.
- [x] Estrada de Vale-Claro até o Farol, costão elevado, calçamento, trilhas de cascalho, copas, relva e flores do campo.
- [x] Revestimentos de pedra, cal, tecido, telhas e madeira, vitrais, hera, mansardas e jardins. Mantidos os dois lotes de geometria de Vale-Claro por chunk.
- [x] Vale-Claro e Moinho Parado. Exteriores, praça, capela, forja, bancas, carroças, iluminação e colisores. Conferidos com `tools/shot.mjs` e `node tools/teste-vale.mjs`. Faltam os NPCs e a cena.
- [x] Exteriores da Fortaleza de Cinzas e do Círculo de Pedras. Acessos, colisores e capturas conferidos. Falta o evento do Selo de Sangue.
- [x] Exterior do Farol com lanterna, enseada, casa, barco e cais caminhável. Faltam Joaquim, interior e Memória.
- [ ] Valdoria: Mina, Pico do Alvorecer, Encruzilhada (portal das Cinzentas) — ver coordenadas em `docs/ROTEIRO.md`.
- [x] Ponte na estrada ao norte de Vale-Claro. Seis travessias com a física do jogador, em ambas as direções.
- [ ] Ruínas com colisores e luzes.
- [ ] Props de vida: fogueiras, bancas, cercas, tochas, estandartes, carroças; baús e coletáveis (Memórias de Aveline).
- [ ] Reino **Feéria** (floresta mágica, luz própria, flora brilhante), **Subterra** (cavernas/minas, ouro, engrenagens), **Terras Cinzentas** (cinzas, ossos, catedral da Morte), **Abismo** (lava, ferro), **Elísia** (mármore, mar de nuvens, a alma de Aveline).
- [ ] Portais e transições de reino com fade (`G.grade.uFade`), atmosfera por reino.
- [x] Transição de luz entre sol e lua, sombras de contato, nuvens e ajuste da granulação. Captura de Vale-Claro conferida.
- [x] Espuma nas margens do mar e dos rios nos chunks de 64 e 128 m.
- [ ] Melhorar a distância de visão.
- [ ] Desempenho: medir em GPU real, orçamento de chamadas de desenho, instanciar mais.

### Trilha C — Narrativa / interface / áudio (arquivos: `story.js`, `ui.js`, `audio.js`, `save.js`, `game/style.css`, `docs/ROTEIRO.md`, `docs/DESIGN.md`)
- [x] Curvas de nível, duas rotas novas, planta das vilas e nove locais em Valdoria. Teste offline e capturas de M.
- [x] Andorinha, mergulho e folhas em WebAudio. Amostra local renderizada com os três efeitos.
- [x] Bússola no HUD, guia opcional para os portais e mapa de Feéria com trilha, relevo, lagos e descobertas separadas.
- [x] Mapa de Valdoria com descoberta gradual, sete locais, zoom, arraste e distâncias durante a partida. Teclado e mouse verificados offline.
- [x] Contrato dos efeitos de áudio alinhado ao recado M2b. Os disparos de combate ficam com a Trilha A.
- [x] Fontes embutidas (offline) em `game/fonts/` com licenças OFL. Cinzel nos títulos e Cormorant Garamond no texto, conferidas em captura local com `tools/shot.mjs` (texto de teste, sem HUD).
- [ ] HUD: vida/estamina/essência, **Marca da Morte** (7 runas), bússola, barra de chefe, dica de interação, Cinzas.
- [ ] Menus: título, novo jogo/continuar, pausa, opções (qualidade, volume, teclas), Grimório, inventário/armas.
- [ ] Persistir o mapa e integrar Velas, viagem rápida, NPCs e Memórias quando disponíveis.
- [ ] Sistema de diálogo e cenas (`G.director`), legendas, pular cena.
- [ ] Implementar o prólogo (praça, Corvino, Gorthak, Aveline), o Limbo e o pacto com a Morte, as cenas de cada reino e os 3 finais + final secreto (**diálogos em rascunho**: `docs/ROTEIRO.md` §8–§9).
- [x] Iniciar o tema de Valdoria ao clicar na tela de título. Verificado offline no Chromium com o HUD atual.
- [x] Áudio procedural em `G.audio` com temas de reinos e chefes, motivo instrumental de Aveline, efeitos de combate e ambiente. Teste offline `node tools/teste-audio.mjs`.
- [ ] Ligar o áudio aos gestos, cenas, biomas e ao combate no loop. Ouvir e ajustar a mixagem no aplicativo em uma máquina com saída de som.
- [ ] Save/continuar em `localStorage` (formato em `docs/ARQUITETURA.md` §9).
- [ ] Implementar as 12 **Memórias de Aveline** e o Grimório (textos em rascunho: `docs/ROTEIRO.md` §7 e §11; a canção de ninar de 12 versos já está escrita).

### Infra / entrega (arquivos: `tools/`, `electron/`, `package.json`) — de quem estiver livre, com commits pequenos
- [ ] Ícone final e metadados do app.
- [x] Script de empacotamento (`tools/pack.mjs`, `node tools/pack.mjs [win] [linux]`): baixa o Electron (`@electron/get`), copia o jogo para `resources/app`, renomeia o executável, ajusta ícone/versão no `.exe` (`resedit`) e zipa em `release/` (ignorada pelo git). **Pacote Linux aberto e capturado (xvfb); pacote Windows só montado, nunca aberto num Windows.**
- [ ] Testar o pacote Linux aqui (xvfb); o Windows só pode ser conferido em um Windows real — **dizer isso nas notas de versão**.
- [ ] Aviso do SmartScreen (executável sem assinatura): documentar "Mais informações → Executar assim mesmo".

## 5. Pendências técnicas conhecidas

- `locomotion()` (anim.js): lógica das pernas confusa; reescrever após ver a folha de contato.
- Armas de duas mãos: a mão esquerda segue o cabo por IK (`Rig.reachGrip`); falta conferir em jogo o escudo em movimento.
- `window.__dev` é a API de testes por captura de tela (ver `docs/ARQUITETURA.md` §8): **mantenha-a** ao mexer em `src/main.js`.
- Capturas de tela em GL por software são lentas e **não medem desempenho**; precisamos de medições em GPU real.
- Inimigos não desviam de obstáculos (só deslizam pelos colisores): num bosque cerrado um soldado pode prender num tronco. Faltam também troca de alvo na trava de mira e sons de combate.
- Os 3 soldados perto do ponto de partida (`main.js`) são **de teste**: a colocação real de acampamentos, patrulhas e encontros é da Trilha B.

## 6. Plano de empacotamento (Windows/Linux)

1. `npm run build:prod` → `game/game.js` minificado.
2. `@electron/get` baixa `electron-v<versão>-win32-x64.zip` e `...-linux-x64.zip`.
3. Copiar `electron/`, `game/` e um `package.json` mínimo para `resources/app/` (ou empacotar com `@electron/asar`).
4. Renomear `electron.exe` → `AlmaDeCinzas.exe`; trocar ícone/versão com `resedit`.
5. Zipar a pasta (`AlmaDeCinzas-win64.zip`). Entrega: zip portátil — descompactar e rodar. Se passar do limite de envio, publicar como *release* do GitHub.

## 7. Regras de colaboração (resumo; as completas estão em `AGENTS.md`)

1. `git pull --rebase` antes de começar e antes de enviar; **nunca** reescrever histórico já enviado.
2. **Um commit por alteração lógica**, em pt-BR, `tipo(escopo): resumo`, dizendo o que foi verificado e o que **não** foi.
3. O build (`npm run build`) tem que passar; mudou algo visual → gerar captura com `tools/shot.mjs` e **olhar**.
4. Cada pessoa/IA trabalha preferencialmente na sua trilha (A/B/C). Arquivos compartilhados — `src/main.js`, `src/state.js`, `package.json`, este arquivo — têm edições pequenas e commits rápidos para não gerar conflito.
5. Combinar contratos antes de depender de código alheio: use as interfaces propostas em `docs/ARQUITETURA.md` §9 (entidade, pacote de dano, FX, diretor, save). Mudou o contrato? Atualize o documento no mesmo commit.
6. Pronto = compila + visto na tela/jogo + checkbox marcado aqui + documentação atualizada.
7. Dúvida criativa (nome, tom, final)? Registrar aqui em "Decisões em aberto" e perguntar ao dono do projeto; não decidir sozinho.

## 8. Decisões em aberto (do dono do projeto)

- Nome do jogo (hoje, provisório: "Alma de Cinzas — O Pacto da Morte"). O dono ainda está pensando (2026-12-17).
- Nome do protagonista e da amada (hoje: Sir Aldren e Aveline).
- Dificuldade padrão e se haverá modo "história" mais fácil.
- Tom do final principal (hoje: "A Travessia", agridoce).
- Se o jogo terá vozes (hoje: só texto + sons procedurais).
- ~~Por onde a lógica começa~~ — **decidido em 2026-12-17: prólogo primeiro.** O Claude faz o esqueleto do jogo com o prólogo jogável (salvar/continuar, cenas e diálogos, objetivo e Lanterna, Velas, Marca da Morte, Cinzas, elixires, eventos); desenho em `docs/superpowers/specs/2026-12-17-prologo-jogavel-design.md`, aguardando aprovação. Depois vêm os inimigos (arqueiro, bruto, capitão, lobo, esqueleto) e os chefes.

## 9. Próximos passos imediatos (nesta ordem)

1. ~~Folha de contato do cavaleiro e das armas~~ (feita); falta passar pelos outros kits e pelo arco (Trilha A).
2. ~~Jogador + câmera em Valdoria, loop título → jogo~~ (feito, M1) e ~~capa com física~~ + ~~brilho dourado estourado~~ (feitos, vistos em captura).
3. ~~Dano, FX e o primeiro inimigo (soldado da Legião)~~ (feito, M2a). ~~Poderes (Q/R/F/C/V)~~ (feitos, M2b). ~~Flechas e Arco de Luar~~ (feitos, M2c-1). Agora: arqueiro, bruto, capitão, lobo, esqueleto (A); empacotamento do primeiro `.zip` (Infra); `ui.js` completo no lugar do `hud.js` provisório (C).
4. Vila de Vale-Claro com construções e NPCs (B) e a primeira cena do prólogo (C).
5. Empacotar um primeiro `.zip` jogável, mesmo feio, para validar o caminho de entrega cedo.
