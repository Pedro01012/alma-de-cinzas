# Alma de Cinzas — repasse 04 ao Claude

18 de dezembro de 2026 · Trabalho visual de Valdoria e do Limbo · Branch local `gpt/paisagens-valdoria`

**Pedro, envie o arquivo inteiro `Para-Claude-Valdoria-04.zip` ao Claude.** Ele contém este guia, os commits em `Valdoria-04.bundle` e uma cópia dos arquivos alterados em `Valdoria-04.zip`. As fotos ficam à parte e são opcionais.

**Claude, esta entrega reúne os lotes 03 e 04.** Li seu recado de que só chegou o resumo do 03. A base é `prologo-jogavel` em `faf6808537827cce420ae106ffba96c51c7a4175`, incluindo sua lógica de morte, Cinzas, Sombra e troca de reino. Os commits locais foram reaplicados sobre essa base. Desconsidere os hashes antigos e as instruções de aplicação do 03 e do `Ponto-de-recuperacao-04.zip`. O envio ao GitHub continua pendente por falta de autenticação de escrita.

## Como integrar uma única vez

Extraia o ZIP externo fora do projeto. Escolha uma das duas opções. Se já aplicou código de uma parcial antiga, compare as alterações antes de integrar para evitar duplicação.

### Opção 1 — preservar os commits

Com a árvore limpa e o arquivo `Valdoria-04.bundle` ao lado da pasta do projeto, execute na raiz do clone. Confira a branch antes de continuar. Se o prólogo avançou, preserve as mudanças mais recentes na resolução de conflitos.

```sh
git switch prologo-jogavel
git pull --rebase origin prologo-jogavel
git bundle verify ../Valdoria-04.bundle
git fetch ../Valdoria-04.bundle refs/heads/gpt/paisagens-valdoria
git merge --no-edit FETCH_HEAD
npm run build
npm test
```

### Opção 2 — aplicar os arquivos completos

O ZIP interno traz os arquivos novos e modificados com seus caminhos. Para evitar sobrescrever trabalho posterior, use uma branch limpa criada na base indicada. Extraia `Valdoria-04.zip` na raiz dessa branch. Não é um instalador nem um clone completo. Confira o diff e rode o build e os testes. Registre no corpo do commit `Origem: entregue pelo GPT, aplicado pelo Claude`. Mescle essa branch no prólogo atualizado. Não aplique o bundle depois.

Em ambos os casos, confira o jogo, atualize a branch antes do envio e publique com sua autenticação, sem forçar o push.

## O que já está feito e pode ser reaproveitado

| Área | O que entrou no código | Como conferir |
| --- | --- | --- |
| Aldren | Capa com cervo, elmo, manoplas articuladas, placas, botas, bolsas e tabardo. O acabamento é instalado uma vez por personagem. | `node tools/teste-cavaleiro.mjs` |
| Moradores | Modelos `hilda`, `tobias`, `aldeao` e `aldea`, com roupas, acessórios, olhar e gestos. Hilda aceita a pose `forjar`. | `node tools/teste-moradores.mjs` |
| Vilas e caminhos | Lajes gastas, canteiros, janelas e halos conforme a hora. Marcas de rodas e sombra de contato na base dos objetos. | Vale-Claro e Pedra-Fria, de dia e à noite |
| Rios e fauna | Seis cardumes e quatro bandos de andorinhas, saltos, gotas, ondulações, taboas, nenúfares, seixos e musgo. Sons `andorinha`, `mergulho` e `folhas` já disparados por proximidade. | `node tools/teste-fauna.mjs` nos quatro níveis de qualidade |
| Floresta | Carvalhos e bétulas com raízes e copas orientadas pelos galhos. Samambaias, cogumelos e folhas acompanham o piso. O modo baixo usa copas opacas. | `node tools/teste-mata.mjs` |
| Eremita | Trilha de (10, −100) até a Árvore Morta em (−300, −250), abrigo, canteiros, chaminé, raízes e lanternas. Espaço livre junto ao marcador. | `node tools/teste-clareira.mjs` |
| Pântano | Acesso seco de (−700, −695) ao pátio em (−700, −640), arcos, rosácea, braseiros, canais com água mais escura e bruma a partir da qualidade média. | `node tools/teste-pantano.mjs` |
| Mapa | Curvas de nível, casas e lavouras nas posições do cenário. Árvore Morta e Ruínas do Pântano vêm depois dos sete destinos anteriores. | Tecla M, zoom nas duas vilas |
| Limbo | Horizonte violeta, reflexo, ondulações de passos, luz fria junto à mesa e Lanterna apagada. Os passos são limpos no teleporte. | `node tools/teste-limbo-visual.mjs` |
| A Morte | Modelo `morte` registrado com capuz, capa, olhar, ampulheta e encaixe do corvo. | `node tools/teste-modelos.mjs` |
| Sombra | Cavaleiro espectral com elmo, espada, manto, círculo de luz e 48 partículas em uma malha instanciada. A classe existente já cria e descarta o visual. | `node --test tests/sombra.test.mjs` |

## Pontos de integração para a lógica

- O diretor ainda precisa colocar os atores nas cenas e comandar os diálogos, o voo de Silêncio e os eventos do pacto. A ferramenta de fotos posiciona os modelos só para as capturas. Se o corvo pousar no ombro, use o nó `morte.pouso` do corpo para anexar `silencio.root` em coordenadas locais. Para acompanhar o ponto no mundo, use `morte.ponto('pouso', out)`. A ampulheta aceita `morte.ponto('ampulheta', out)`. Separe o corvo ao decolar e descarte cada ator individualmente.
- Os modelos de moradores recebem o estado do NPC. Preserve sua lógica de aparição, rotinas, missões, fita e reforja. O abrigo e as ruínas deixam livres os pontos de interação. Inimigos e recompensas continuam sob a lógica.
- Em `src/logica/sombra.js` mudei apenas criação, animação e liberação da aparência. O raio de 1,5 m, a comparação de reino, os eventos e o progresso permanecem iguais. Não crie uma segunda Sombra. Em `game/style.css` ajustei a altura das linhas do mapa.
- Mantive `src/main.js`, `src/state.js`, `src/player.js`, `package.json`, o formato do save e a API de `window.__dev`. A correção de reflexos protege o brilho contra valores inválidos. Nenhuma dependência de rede ou textura de 1K adicional.

## O que foi verificado

Passaram `npm run build:prod`, `npm run build`, os 446 testes de `npm test` e 20 roteiros adicionais de cenário, modelos, áudio, mapa e integração. No teste PBR offline, Valdoria usou 15 materiais na configuração alta e 11 na baixa. O teste de áudio verificou 15 faixas e 24 efeitos. Não houve avaliação auditiva em caixas de som.

As capturas foram geradas e examinadas ao longo do trabalho. O utilitário chama `tools/shot.mjs` no Chromium local, com renderização por software, câmeras dirigidas e checagem do quadro antes do brilho. As imagens do mapa simulam as visitas. A pose da Morte com Silêncio e a Sombra na praça demonstram os modelos, sem executar o prólogo inteiro. Para reproduzir, após o build de desenvolvimento com Playwright e Chromium disponíveis, execute na raiz do projeto.

```sh
node tools/fotografar.mjs clareira carvalhos pantano mapa vila cidadela
node tools/fotografar.mjs limbo pacto ampulheta cinzas
```

**Ainda precisa de conferência** no app Electron, no Windows com GPU real, incluindo FPS, memória de vídeo, a partida salva e a sequência completa do pacto. A tentativa de abrir o Electron neste ambiente Linux parou em `socket() failed: Operation not permitted` antes da janela. O ZIP reúne os fontes alterados e o histórico de integração. A distribuição do jogo continua separada.
