# Prólogo jogável e esqueleto do jogo — desenho

Data: 2026-12-17 · Lógica: Claude · Estado: **aguardando aprovação do dono do projeto**

## 1. Intenção

Em 2026-12-17 o dono decidiu que o Claude faz toda a lógica do jogo e o GPT faz formas, desenhos, modelos 3D, efeitos e áudio. Também escolheu começar pelo **prólogo jogável**: do título até Aldren acordar em Vale-Claro e acender a primeira Vela.
Junto vem o **esqueleto** que o jogo inteiro vai usar: salvar e continuar, cenas e falas, objetivo e Lanterna, Velas, Marca da Morte, Cinzas, elixires e eventos.

Por quê: hoje o jogo é um campo de testes (combate, poderes, mundo). Falta um jogo para jogar do começo ao fim, e o GPT não tem onde encaixar modelos e lugares.
O prólogo é o primeiro cliente desses sistemas. Se servirem para ele, servem para os reinos seguintes.

## 2. Metas, não-metas e anti-metas

**Metas**
- Jogar do título ao fim do prólogo sem console: Novo jogo → ponte → praça → duelo → Limbo → Vale-Claro → primeira Vela → objetivo "Encontre o Eremita na Árvore Morta".
- Fechar o jogo e voltar depois: **Continuar** retoma do último ponto salvo.
- Cada sistema num módulo, com contrato escrito para o GPT: eventos, diretor de cenas, falas, interação, NPCs, objetivo e Lanterna, Velas, Marca/Sombra/Cinzas, elixires, troca de reino, salvar.
- Tudo funciona **sem** os modelos do GPT (peças provisórias) e melhora sozinho quando os modelos e lugares dele chegam.
- O campo de testes de hoje continua no título como **Campo de treino**.

**Não-metas (ficam para depois)**
- Mapa, bússola, viagem rápida, forja (gastar Cinzas), Grimório, escolhas em diálogo, vozes gravadas.
- Cavalo e machado do Gorthak, andar sobre pontes, Ato II (Eremita e Chama da Vela), outros tipos de inimigo.
- A cena da Marca chegando a 7 runas, com a Morte aparecendo (por enquanto, só a regra e um aviso na tela).
- Passar Aldren e os inimigos para o contrato Modelo: eles continuam com o `Rig` direto. NPCs e o boneco de teste já nascem no contrato.
- O visual de tudo: casas, ponte, estaca, Vela, chama da Lanterna, Limbo, Silêncio, chuva, fogo, interface bonita. Isso é do GPT.

**Anti-metas (seria fracasso mesmo funcionando)**
- O duelo virar frustração. O jogador precisa entender que perder é de propósito, e o duelo nunca pode prendê-lo.
- Pular uma cena deixar o jogo num estado diferente de assistir à cena.
- Perder o jogo salvo (arquivo corrompido, jogo fechado no meio da gravação).
- A lógica depender da aparência: trocar um modelo não pode mudar tempo, dano ou colisão.
- Mostrar Aveline queimando.

## 3. Restrições

- Electron + Three.js r187, `npm run build` (esbuild), tudo offline, todo texto em pt-BR.
- AGENTS.md: sem `Math.random()` para coisas fixas, sem alocação por quadro, `window.__dev` mantido e documentado, um commit por mudança lógica, captura de tela para o que for visual.
- Contratos de `docs/ARQUITETURA.md` §9 e §9.1 (Modelo, Lugar, marcadores, Eventos). Este trabalho torna reais o Diretor, o Salvar e os Eventos e atualiza o §9 com o que mudar (§5.10).
- Não edito arquivos do GPT (`src/modelos/<id>.js` e `catalogo.js` dele, `src/mundo/*`, visual dos reinos, `src/audio.js`). O que eu fizer de provisório fica em arquivo meu, com nome claro.
- As falas vêm de `docs/ROTEIRO.md` §7 e §8.1–8.4, sem falas inventadas. Onde o roteiro não tem fala, a cena fica sem fala.

## 4. Abordagens consideradas

**Como escrever as cenas**
1. **Uma função `async` por cena (escolhida).** Cada cena é código (`await d.fala(...)`, `await d.cam(...)`), como o §9 de ARQUITETURA já propõe. Lê como roteiro e aceita qualquer caso: mover três NPCs juntos, esperar uma condição. Custo: quem escreve cena precisa saber um pouco de JS.
2. Cenas como dados (listas de passos interpretadas). O GPT poderia escrevê-las, mas o interpretador cresce a cada caso novo (passos em paralelo, condições, esperas). Para seis cenas, seria mais máquina que cena.
3. Grafo de história ou máquina de estados. Bom para missões com ramos; demais para um prólogo linear.

**Limbo: reino de verdade ou "palco"**
1. **Reino de verdade (escolhido).** Troca de reino com um `World` novo: terreno plano, sem flora, água rasa preta, céu violeta. É o caminho que Feéria, Subterra e os outros vão usar, e o prólogo já o testa. Custo: alguns segundos de carga na ida e na volta, escondidos pelo escurecimento.
2. Palco (grupo à parte, com Valdoria escondida). Instantâneo, mas precisa de água e céu próprios e não testa a troca de reino.

**Onde guardar o jogo salvo**
1. **Arquivo em disco pelo Electron (escolhido).** `userData/saves/jogo.json` via `window.native`; o `electron/preload.js` já existe. A gravação vai para um arquivo temporário e depois é renomeada, e a versão anterior fica como `jogo.bak.json`. É o normal num jogo baixado e sobrevive a limpezas do Chromium. Fora do Electron (testes no navegador), usa `localStorage` com as mesmas chaves.
2. Só `localStorage`. Mais simples, mas preso ao perfil do Chromium e sem cópia de segurança fácil.

## 5. O desenho

### 5.1 O que o jogador vive

**Título**: Novo jogo · Continuar (apagado sem jogo salvo) · Campo de treino · Sair (só no app).
Novo jogo com um jogo salvo pede confirmação ("Começar de novo apaga o jogo salvo").

**Capítulos** (`G.prog.capitulo`): `ponte` → `praca` → `duelo` → `limbo` → `vale` → `livre`. Cada capítulo tem `entrar()`, que monta o capítulo a partir de `G.prog`: reino, hora do dia, NPCs, objetivo, e as flags dizem o que já aconteceu. Continuar chama o `entrar()` do capítulo salvo.

1. **Ponte** (§8.1). Tela preta com as duas falas de Aldren em texto (a voz vem depois). Aldren aparece na margem da aldeia, saindo da ponte, no fim da tarde com chuva. A praça fica a ~180 m.
   - Objetivo: "Chegue à praça de Vale-Claro".
   - Aldren tem só a espada: sem Lanterna, sem elixir, sem poderes.
   - A casa de Aveline fica no caminho, com a janela escura. Sinos e fumaça saem como eventos para áudio e efeitos.
   - O jogador pode andar à vontade; longe da praça nada acontece.
2. **Praça** (§8.2). Ao entrar no raio da praça começa a cena, com faixas pretas na tela: aldeões de cabeça baixa, soldados da Legião, Gorthak, Corvino lendo, Aveline na estaca. As falas seguem o roteiro até "Já fiz.".
3. **Duelo** (§5.6). Barra de chefe "Gorthak, o Rei-Lobo" e dicas de guarda, rolagem e aparar. Ele sempre termina.
   Depois do corte, a cena final da praça:
   - "Era uma boa lâmina. Pena a mão." A espada de Aldren se parte.
   - As falas de Aveline e o primeiro verso da canção.
   - A tocha desce, e a câmera já sobe para a vela acesa na janela. Aveline queimando não aparece.
   - "Enterrem o cavaleiro com ela…" e a tela escurece.
4. **Limbo** (§8.3). Aldren de pé na água rasa preta, com controle livre. A única coisa no horizonte é a mesa, com a Morte de pé ao lado.
   - A 6 m da mesa começa a cena do pacto, com todas as falas. Aldren não se senta ("Ninguém precisa").
   - Na mão esquerda surge a **Marca**: 7 runas, com a primeira já gravada, porque a morte no duelo conta.
   - A Lanterna acende e Silêncio salta para ela. Aldren ganha o **Passo da Morte** (`C`).
5. **Vale-Claro** (§8.4). Dias depois, manhã cinzenta, estaca queimada, praça vazia. Aldren acorda caído.
   - Tobias vem correndo (cena), diz as falas dele e entrega a fita azul: **Memória 1 — A Fita Azul**. O cartão mostra o trecho do §7 e o primeiro verso da canção.
   - Objetivo "Leve a espada partida a Hilda", com a Lanterna apontando a forja. Hilda diz a fala dela, e a espada volta inteira.
   - Objetivo "Acenda a vela na janela de Aveline".
   - Padre Anselmo fica na capela, numa conversa opcional com as falas dele.
6. **Primeira Vela**. Na janela de Aveline, `[E] Acender a vela`: a chama da Lanterna acende a vela, o jogo salva, a vida enche e chegam os **3 Elixires de Vela**. O objetivo passa a ser "Encontre o Eremita na Árvore Morta", e o capítulo vira `livre`.
7. **Depois**: mundo aberto.
   - Dois bandos de soldados da Legião na estrada para o norte. Eles dão Cinzas e põem morte, Marca e Sombra em uso.
   - A 40 m da Árvore Morta aparece o cartão "Fim do prólogo", com "Continuar explorando" e "Voltar ao título". O Eremita é o Ato II.

**Campo de treino**: o jogo de hoje, com todas as armas e poderes e os 3 soldados perto de Vale-Claro. Não salva, não usa a Marca e não mexe no jogo salvo.

### 5.2 Módulos (todos da lógica, meus)

| Arquivo | Papel |
|---|---|
| `src/logica/eventos.js` | `G.events` com `on/off/emit`; a lista de eventos fica no topo (§5.9) |
| `src/logica/progresso.js` | `G.prog`, o estado salvável do jogo, e as **regras puras**: runa, alívio, cobrança, Cinzas, elixires. Sem THREE, testável em Node |
| `src/logica/salvar.js` | um espaço de salvamento, versão e migração, cópia de segurança, backend nativo ou `localStorage` |
| `src/logica/diretor.js` | `G.director`: uma cena por vez, a API das cenas, pular |
| `src/logica/interacao.js` | pontos de interação e o aviso `[E] …` do ponto mais próximo à frente |
| `src/logica/npcs.js` | `Npc`: parado, olhar para alguém, andar até um ponto, falar; usa o contrato Modelo |
| `src/logica/objetivo.js`, `src/logica/lanterna.js` | o objetivo atual e a chama-guia (`G`) |
| `src/logica/velas.js` | acender e descansar: salvar, curar, encher elixires, reaparecer inimigos, alívio |
| `src/logica/morte.js` | morte do jogador fora de cena: runa, Sombra, cobrança, volta à Vela |
| `src/logica/reinos.js` | registro de reinos e `trocarReino(id, chegada)` |
| `src/logica/lugares.js` | marcadores do prólogo e achatamentos do chão (`addFlat`) antes de construir o mundo |
| `src/historia/prologo.js`, `src/historia/falas.js` | os capítulos e as cenas; as falas copiadas do roteiro num lugar só |
| `src/modelos/index.js`, `boneco.js`, `kit.js` | `criarModelo(id, opcoes)`: o modelo do GPT se registrado; senão um kit de `rig.js`; senão o boneco de teste |
| `src/realms/limbo.js` | o Limbo mínimo (provisório; o visual é do GPT) |
| `src/enemies/gorthak.js` | a ficha do Gorthak do prólogo |
| `src/interface/*.js` | o lado lógico da interface (§5.8) |
| `electron/main.js`, `electron/preload.js` | `native.save.ler()` e `native.save.gravar(texto)` |

Arquivos que já existem e mudam:
- `src/main.js`: os estados `title/play/cutscene` e o uso dos módulos; os 3 soldados de teste saem do boot e vão para o Campo de treino.
- `src/player.js`: armas e poderes vindos do progresso; elixir em `X`; multiplicador de dano da espada partida; entrada travada durante as cenas.
- `src/camera.js`: o modo de cena.
- `src/hud.js`: perde título, pausa e tela de morte, que vão para `src/interface/`; barras, armas e poderes ficam.

### 5.3 Estado do jogo e salvar

`G.prog`, que é o que vai para o arquivo:
```
{ v: 1, capitulo, reino, retorno: { reino, x, z, yaw }, flags: {},
  marca: 0..7, mortes, cinzas, sombra: null | { reino, x, z, cinzas },
  elixires: { n, max }, armas: ['espada'], armaAtual, poderes: [],
  velas: [ids acesas], ultimaVela, memorias: [ids], objetivo: id | null,
  hp, tempoDeJogo, salvoEm }
```
- **Quando salva sozinho**: no começo de cada capítulo, ao acender ou descansar numa Vela e ao trocar de reino. Pela pausa, o jogador salva só nos capítulos `ponte`, `vale` e `livre`, e nunca durante cena ou luta de chefe.
- **`retorno`** é onde Aldren reaparece ao Continuar: o começo do capítulo, a Vela ou o ponto do salvamento manual.
- **Gravação segura**: grava `jogo.tmp`, renomeia para `jogo.json` e guarda o anterior como `jogo.bak.json`. No Windows, se o arquivo estiver preso (antivírus), tenta de novo algumas vezes.
  - Se `jogo.json` não abrir ou não passar na validação, usa o `.bak` e avisa.
  - Se nenhum dos dois abrir, Continuar fica apagado com a mensagem "O jogo salvo não pôde ser lido".
- **Versão**: `v` com migrações em sequência (`v1 → v2 …`). Um save de versão mais nova que o jogo não é aberto, e o arquivo não é sobrescrito.
- **Testes**: a variável `ALMA_SAVE_DIR` desvia os saves para outra pasta, para os testes por captura não tocarem o jogo do jogador.

### 5.4 Diretor e cenas

- Uma cena é `{ id, rodar(d), fim(d) }`.
  - **`fim` guarda todo o estado final da cena**: flags, capítulo, posições, armas, objetivo. Ele roda sempre, tanto quando a cena termina quanto quando é pulada.
  - **`rodar` só mostra**: falas, câmera, movimentos, esperas.
  - Assim, pular nunca deixa o jogo diferente de assistir (anti-meta).
- API de `d`:
  - `fala(quem, texto)`; `cam({ pos, alvo, dur })` e `camJogador(dur)`.
  - `espera(s)`, `esperaAte(fn)`, `escurecer(dur)`, `clarear(dur)`, `faixas(on)`.
  - `mover(npc, x, z, { correr })`, `olhar(npc, alvo)`, `pose(npc, anim)`, `flag(k, v)`.
  - Toda espera da API confere o pedido de pulo e, se houver, interrompe `rodar`.
- **Na cena**: `G.mode = 'cutscene'`. A entrada do jogador é ignorada, mas a física e a animação dele seguem; as barras somem e as faixas aparecem. Inimigos e NPCs continuam atualizando.
- **Falas**: caixa com nome e texto, que vai aparecendo letra a letra. `E`, `Espaço` ou clique completa o texto, e o toque seguinte avança. Há também `fala` sem espera para falas por cima da ação.
- **Pular**: no meio de uma cena, `Esc` abre a pausa com "Pular cena".
- **Voltar ao título** limpa NPCs, inimigos e a Sombra e volta para Valdoria se estiver em outro reino; o jogo salvo fica como estava.

### 5.5 Interação, NPCs, objetivo e Lanterna

- **Interação**: pontos `{ id, x, z, raio, texto, pode(), usar() }`. A cada quadro, sem alocar, a lógica escolhe o ponto mais próximo dentro do raio e à frente do jogador (produto escalar > 0,3), mostra `[E] Falar com Tobias` e chama `usar()` ao apertar `E`.
- **NPCs** ficam em `G.npcs` e não entram no combate (time `npc`).
  - Fazem: parado, olhar para o jogador a menos de 6 m, andar até um ponto em linha reta (as cenas escolhem caminhos livres) e falar.
  - A fala depende das flags. Falar de novo repete a última fala dele, sem fala inventada.
  - O corpo vem de `criarModelo(id)`; a lógica preenche `pose = { anim, t, dur, golpe, fase, olhar }` como no §9.1.
- **Modelos e substitutos provisórios** (o id é o que o GPT registra):

  | Id | Substituto provisório |
  |---|---|
  | `aveline` | kit `aveline` |
  | `gorthak` | kit `gorthak` |
  | `corvino` | kit `priest` |
  | `tobias` | kit `boy` |
  | `hilda` | kit `smith` |
  | `anselmo` | kit `priest` |
  | `morte` | kit `death` |
  | `eremita` | kit `hermit` |
  | `soldado` | kit `legion` (decoração da praça) |
  | `aldeao`, `aldea` | kits `fisher`, `smith` e `boy` com semente |
  | `silencio` | boneco pequeno |

  Animações extras que o prólogo pede ao GPT: `amarrada` (Aveline), `ler` (Corvino), `cabeca_baixa` (aldeões), `caido` e `levantar` (Aldren), `entregar` (Tobias), `martelar` (Hilda). Sem elas, o NPC fica parado.
- **Objetivo**: um ativo por vez, `{ id, texto, alvo: { reino, x, z } }`. Aparece na tela e emite o evento `objetivo`.
- **Lanterna** (`G`, só depois do pacto): liga e desliga uma chama-guia que flutua 4–6 m à frente de Aldren, na direção do alvo em linha reta, e some a menos de 8 m dele. O visual é do GPT; o provisório é um brilho simples, sem luz própria.

### 5.6 O duelo com Gorthak

- **Ficha** (`src/enemies/gorthak.js`): kit `gorthak`, montante, vida alta e dano recebido ×0,05. A barra quase não se move e nunca desce de 85%. Ele não cambaleia.
  - Três ataques com aviso claro (`preparar` de 0,6 a 0,9 s): golpe largo, golpe de cima que quebra a guarda e investida.
  - Cada acerto tira de 20% a 25% da vida de Aldren.
  - Aparar funciona (ensina) e o faz recuar 1 s, mas não abre janela de dano.
- **Arena**: círculo de 16 m na praça. Aldren e Gorthak ficam presos nele; os soldados parados na borda são só decoração.
- **Fim, sempre**:
  - (a) o golpe que levaria Aldren abaixo de 10% o deixa em 10% e corta para a cena;
  - (b) depois de ~100 s, Gorthak dá um golpe final que não se bloqueia e o leva aos 10%.
  - Aldren nunca morre de verdade aqui, e não há tela de morte.
- **Dicas** no começo, até o jogador bloquear ou rolar uma vez: "Botão direito: guarda · Espaço: rolar · Guarda no instante do golpe: aparar".
- Antes da cena, Gorthak fica passivo (sem percepção) até a cena chamar `wake()`.

### 5.7 Morte, Marca, Sombra, Cinzas e elixires

Regras do `docs/DESIGN.md` §9, com as minhas decisões do §6:
- **Antes do pacto não há Marca**: morrer volta ao começo do capítulo.
- **Depois do pacto**, cada morte:
  - grava uma runa (`marca + 1`) e emite `runa`;
  - deixa a **Sombra** com as Cinzas carregadas onde Aldren caiu. Uma Sombra antiga é substituída, e as Cinzas dela se perdem;
  - leva Aldren de volta à última Vela acesa (ou ao `retorno` do capítulo, se ainda não há Vela).
- **Recuperar as Cinzas**: tocar a Sombra devolve as Cinzas dela.
- **Aos 7 runas, a Morte cobra**: todas as Cinzas, inclusive as da Sombra, vão embora, e a Marca zera. Por enquanto é só um aviso na tela de morte; a cena fica para depois (§2).
- **Alívio**: uma Memória nova ou uma Vela nova apagam uma runa. É uma constante fácil de desligar.
- **Cinzas**: os inimigos dão Cinzas ao morrer (soldado: 35). Gastar Cinzas é na forja, que fica para depois.
- **Elixir de Vela** (`X`):
  - Só existe depois da primeira Vela: 3 frascos, que as Velas enchem.
  - Cura 45 em 1 s (`heal`).
  - Beber leva 0,8 s: nesse tempo não há golpe, rolagem nem poder, e Aldren anda à metade da velocidade.
  - Com a vida cheia ou sem frascos, nada acontece.
- **Velas**: acender ou descansar salva, enche vida e elixires e faz os soldados comuns voltarem. O texto é `[E] Acender a vela` na primeira vez e `[E] Descansar` depois.
- **Espada partida**: dá metade do dano até Hilda reforjar.
- **O mundo mais pálido a cada runa** (DESIGN §9) é efeito visual: o GPT escuta `runa`.

### 5.8 Interface (só a lógica; o visual é do GPT)

- **Elementos**:
  - caixa de fala, faixas de cena, escurecimento e cartões (capítulo, Memória, nova habilidade, fim do prólogo);
  - aviso de interação e linha do objetivo;
  - Marca (7 runas, n gravadas), contador de Cinzas, frascos de elixir e barra de chefe;
  - menus de título e de pausa (Continuar, Salvar, Pular cena, Voltar ao título, Sair);
  - tela de morte com a runa ("A Morte grava a 3ª runa" ou "A Morte cobra: as Cinzas são dela").
- **Como é feito**: HTML simples em `#ui`, com classes `ui-*`. O CSS base fica em `game/style.css`, e o GPT redesenha só pelo CSS e por imagens, sem mexer na lógica. A lista de classes vai para o `docs/ARQUITETURA.md`.
- **Teclas novas**: `E` interagir, `X` elixir, `G` Lanterna. As três estão livres hoje.

### 5.9 Eventos (para o áudio, os efeitos e a interface do GPT escutarem)

- **Cenas e capítulos**: `cena:inicio {id}`, `cena:fim {id, pulada}`, `fala {quem, texto}`, `capitulo {id}`.
- **Mundo**: `reino {de, para}`, `clima {tipo}`, `musica {faixa}`, `som {id, x, z}` (sinos, fogo).
- **Objetivo e interação**: `objetivo {texto, alvo}`, `interacao {id}`.
- **Velas, Memórias e elixires**: `vela:acesa {id, primeira}`, `vela:descanso {id}`, `memoria {id, n}`, `elixir {restam}`.
- **Cinzas, morte e Marca**: `cinzas {total, delta}`, `morte {x, z}`, `runa {n}`, `cobranca {}`, `sombra:criada {x, z, cinzas}`, `sombra:recuperada {cinzas}`.
- **Chefes, ganhos e outros**: `chefe:inicio {id, nome}`, `chefe:fim {id}`, `poder:novo {id}`, `arma:partida {id}`, `arma:reforjada {id}`, `lanterna {acesa}`, `salvo {motivo}`.

A lógica nunca espera resposta de um evento.

### 5.10 Marcadores, reinos e o que o GPT recebe

- **Marcadores do prólogo** em `src/logica/lugares.js`, no contrato do §9.1:
  - `ponte`: no vau (−190, 560);
  - `praca`: centro em PLACES.valeClaro (−80, 700), com a arena de 16 m e o achatamento de ~35 m;
  - `estaca`, `janelaAveline` (vela), `forja`, `capela`, `tobiasEsconderijo`;
  - `bando1` e `bando2` na estrada para o norte. O tipo `bando` é novo e entra no contrato;
  - `arvoreMorta` (−300, −250);
  - no Limbo: `mesa` e `morte`.
  As posições finas se ajustam com capturas, e o GPT constrói em volta.
- **Peças provisórias**, em cinza neutro com o id do Lugar ou do modelo: estaca, três casas simples (Aveline com janela, forja, capela), vela, mesa e cadeiras do Limbo. Se o GPT registrar o Lugar ou o modelo, a peça provisória não é montada.
- **Troca de reino**:
  1. escurece;
  2. limpa NPCs, inimigos, interações e a Sombra do reino que sai;
  3. `world.dispose()` e `new World(def)`;
  4. `light.apply`, `sky.bakeEnv` e `preload` em volta da chegada;
  5. põe Aldren na chegada e clareia.
  Antes de construir Valdoria, a lógica aplica os achatamentos.
- **Limbo provisório** (`src/realms/limbo.js`): terreno plano, `flora: null`, nível da água um palmo acima do chão, céu violeta sem sol, névoa. O GPT faz o visual de verdade.
- **Hora do dia**: escolhida por capítulo (`G.phase` fixo: fim de tarde na ponte e na praça, manhã cinzenta no vale). Ela volta a correr no `livre`. O GPT afina as atmosferas e faz a chuva a partir do evento `clima`.
- **Ao terminar**, deixo no `docs/CANAL.md` (e mando para o chat pelo dono):
  - os marcadores, os ids de modelo e as animações extras;
  - a lista de eventos e as classes `ui-*`;
  - o que é provisório e pode ser trocado.
  Também atualizo o `docs/ARQUITETURA.md` §9: Diretor, Salvar e Eventos ficam reais, as cenas passam a morar em `src/historia/` (antes `src/story.js`) e o salvar vai para arquivo.

### 5.11 Testes e verificação

- **`npm test`** com `node --test`, sem dependência nova, para `progresso.js` e `salvar.js` (com um backend falso). Os testes cobrem:
  - runa, alívio e cobrança aos 7;
  - Sombra substituída que perde as Cinzas;
  - elixir;
  - migração de versão;
  - arquivo corrompido que cai no `.bak`;
  - save mais novo que o jogo, que não é aberto.
- **`__dev` novo**: `cena(id)` (pula para um capítulo), `prog()`, `salvar()`, `carregar()`, `morrer()`, `pular()`. Fica documentado em ARQUITETURA §8.
- **Capturas**: uma folha de contato (`tools/shots.mjs`) por capítulo.
- **Passada completa no Electron**, pulando as cenas: chega ao fim do prólogo, Continuar volta ao lugar certo, e a morte com a Sombra funciona.
- Nada do que eu não vir na tela é marcado como pronto no PLANO.

## 6. Minhas decisões (para o dono conferir)

1. **Campo de treino** no título guarda o jogo de hoje (todas as armas e poderes, 3 soldados). Não salva.
2. **Novo jogo começa só com a espada.** O Passo da Morte vem no pacto; os outros poderes e armas, quando a história os der.
3. **Gorthak a pé e com o montante** até o GPT fazer o cavalo e o machado.
4. **Uns 16 aldeões de cabeça baixa** em vez de 40 de joelhos, por desempenho. A fala "Quarenta pessoas" continua.
5. **O duelo sempre termina**: em 10% de vida ou com ~100 s. Aldren não morre de verdade e não há tela de morte.
6. **Aveline queimando não aparece**: a tocha desce e a câmera já sobe para a janela.
7. **A espada se parte no duelo** ("Era uma boa lâmina…") e dá metade do dano até Hilda reforjá-la; esse é o "Dê cá" dela.
8. **A primeira runa já vem gravada** pela morte no duelo. **Alívio**: Memória ou Vela nova apaga uma runa, e a fita de Tobias apaga essa primeira.
9. **A primeira Vela é a da janela de Aveline** (a chama da Lanterna é a dela), e os 3 Elixires de Vela vêm dela.
10. **Tobias, Hilda e a Vela são obrigatórios, nessa ordem**; Padre Anselmo é opcional.
11. **Um só jogo salvo, em arquivo.** Salva sozinho em cada capítulo, Vela e troca de reino; pela pausa, fora de cena e de luta de chefe.
12. **Peças provisórias em cinza** até os modelos e lugares do GPT.
13. **Bússola, mapa, viagem rápida e forja ficam para depois.**
14. **Dois bandos da Legião** na estrada para o norte, para Cinzas, morte e Sombra terem uso já no prólogo.
15. **"Fim do prólogo"** perto da Árvore Morta, com "Continuar explorando" e "Voltar ao título".
16. **Sem falas novas.** Onde o roteiro não tem fala (acender a vela, chegar à Árvore Morta), fica sem fala.

## 7. O que fica para quem constrói

- **Posições**: as coordenadas finas dos marcadores e o caminho da ponte à praça, conferidos com capturas.
- **Números**: os do duelo (vida, dano, tempos), a velocidade do texto, a duração dos escurecimentos e o raio dos gatilhos. Afinar jogando.
- **Desempenho**: medir a praça cheia (~26 corpos). Se pesar, menos aldeões ou a animação deles a cada 2 quadros.
- **Poses que faltam**: Aldren caído usa a pose de morto do rig, e levantar pode ser um corte curto até existir a animação.
- **Ordem dos commits**:
  1. eventos e progresso, com testes;
  2. salvar (com o Electron);
  3. diretor, interface e interação;
  4. NPCs, modelos e reinos;
  5. cada capítulo, um por vez;
  6. a passada completa e os documentos.
