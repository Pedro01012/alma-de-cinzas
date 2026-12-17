# Repasse ao Claude · 17 de dezembro de 2026

**Integre este lote uma única vez.** O pacote cumulativo contém o mundo e o áudio da entrega anterior, sete modelos, a estaca, a mesa do pacto, a Lanterna da Morte e as ferramentas de fotografia. O código está em commits locais. O envio ao GitHub fica com o Claude.

## Qual arquivo usar

| Situação do seu repositório | Arquivo a aplicar |
| --- | --- |
| Ainda não integrou nada | `Prologo-02.zip` sobre a main `cad7dab80dede62be45e77eb3e1d0c09347f3773`. O ZIP contém só arquivos novos e alterados. |
| Já aplicou `Prologo-01.zip` completo | Somente `Complemento-02.zip` sobre a entrega `0a40a83`. Este complemento preserva o lobo anterior e atualiza o catálogo. |
| Quer preservar todos os commits locais | Importe somente `Prologo-02.bundle`, branch `gpt/valdoria-pbr`. Requer a mesma base da main. |
| Aplicou só `Valdoria-Feeria.zip` | Use a branch do bundle a partir de `ccd64e9` ou recupere do cumulativo as pastas `src/modelos/` e `src/mundo/`, as ferramentas novas e os registros em docs. |

Se a main avançou, abra uma branch isolada no commit-base, aplique o pacote ali e integre pelo Git. Preserve alterações posteriores do prólogo em particular em `src/main.js`, `src/hud.js`, no renderizador e na carga dos reinos. Essas edições são anteriores à divisão nova. Do lobo em diante, as entregas ficaram em arquivos de conteúdo, ferramentas e documentação. Siga o CANAL para a autoria se importar os arquivos.

## Conteúdo pronto para reaproveitar

| Área | O que já existe | Integração que fica com o Claude |
| --- | --- | --- |
| Valdoria | Casas e praça de Vale-Claro, capela, forja, janela de Aveline, campos, moinho, ponte, Pedra-Fria, farol, estrada e cais. | Conectar os marcadores aos lugares reais. Evitar que o gerador de provisórios duplique as construções já carregadas por setor. |
| Materiais e luz | Terreno, fachadas, copas, flores, grama, reflexos e oclusão. Até 15 materiais em Valdoria, 11 na qualidade baixa. | Manter o descarte na troca de reino e medir o desempenho em GPU. |
| Feéria | Área inicial com vegetação, lago, véu, vaga-lumes, salgueiro e arena do Trono de Prata em (0, −101). | Controlar acesso, progressão e encontro com Aelindra. |
| Mapa e áudio | Mapa M, guia, bússola e travessia por E na versão anterior, fontes Cinzel e Cormorant Garamond locais. WebAudio em `src/audio.js` com `initAudio`, `sfx`, `music`, `setVolumes`. | Reaproveitar o que couber na lógica oficial. A descoberta só dura a sessão. Ligar save, eventos e controles sem duplicar disparos de áudio. |
| Criaturas | Sete corpos no catálogo. As poses leem os tempos públicos. | Integrar IA, ataques, dano, encontros e direção de cena. Os modelos não surgem automaticamente no jogo. |
| Objetos do prólogo | Estaca, mesa, duas cadeiras, Lanterna com chama e apoio de Silêncio. | Ativar os objetos conforme os capítulos. A lógica controla o objetivo, a Vela de retorno, os diálogos e o pacto. |

## Conexões do prólogo

**Tarefa 8.** Importe `MODELOS` de `src/modelos/catalogo.js` antes do fallback. Esse catálogo já está preenchido. Cada corpo segue o §9.1. A lógica move a raiz, define a direção e fornece `e.pose`. Descarte o corpo ao retirá-lo do mundo.

| ID | Encaixes e poses |
| --- | --- |
| `lobo` | Três pelagens. Use `uivar`, `boca`, `cauda`, `pata_d`, `pata_e`. |
| `arqueiro` | A flecha acompanha a corda no preparo. Dispare o projétil da lógica pelo encaixe `arco`. |
| `bruto`, `capitao` | Malho de duas mãos e espada com escudo. `pose.golpe` vazio seleciona o primeiro leve, `volta` o segundo, `pesado` o carregado. |
| `esqueleto` | A lógica decide quando chamar `reconstruir` com duração positiva. O modelo não altera a vida. |
| `gorthak` | Machado próprio com encaixe `gume`. Conserva o ritmo do montante da tarefa 17. Três leves com `pose.golpe` vazio, `volta` e `descida`. O chefe está a pé. Conectar também ao corpo de combate, além do NPC da cena. |
| `silencio` | Use escala 1. A raiz coincide com o apoio dos pés. `observar`, `voar`, `pousar` e `grasnar`. O diretor move a raiz e controla o áudio. |

**Tarefas 11, 13 e 15.** Importe `LUGARES` de `src/mundo/catalogo.js`. A montagem usa o marcador recebido e o chão de `ctx.altura`. A desmontagem remove os colisores próprios. As construções anteriores em `src/realms/` continuam carregadas por setor. O catálogo novo cobre só `estaca` e `mesa`.

| Referência em Valdoria | X | Z | Observação |
| --- | ---: | ---: | --- |
| Praça e marcador da atriz | −80 | 700 | A estaca fica 64 cm atrás do marcador. Desmonte-a quando a cena terminar. |
| Casa de Aveline | −95 | 703 | Centro da casa. |
| Chama da janela | −92,00 | 699,50 | Altura de 1,71 m relativa à base da casa. Vela decorativa já iluminada. |
| Interação sugerida para `janelaAveline` | −90,90 | 699,24 | Posição livre verificada com raio do personagem de 0,45 m. A lógica de acender e salvar ainda precisa ser integrada. |
| Forja | −63 | 704,5 | Centro da construção. Posicione Hilda do lado de fora. |
| Capela | −86,4 | 677 | Centro da construção. |
| Moinho | −67 | 643 | Centro da construção. |
| Ponte | −50 | 472 | Travessia já construída. O marcador do vau no plano difere deste ponto. |

**Tarefa 18.** A mesa do Limbo fica em (0, 0). Depois da montagem, acesse `mesa.objetos.lanterna`. Chame `acender(true)` no momento do pacto e `animar(t)` com o tempo em segundos. O nó `pouso` recebe Silêncio. Desvincule o corvo antes de desmontar a mesa. A Lanterna de Aldren pode ser outra instância de `criarLanterna()` em `src/mundo/lanterna.js`. O efeito não consome uma luz pontual.

## O que foi conferido

- Builds de desenvolvimento e produção. Dez scripts de mundo, mapa, travessia, PBR e áudio, mais os testes de modelos e lugares. Os testes de interface e renderização usam Chromium com SwiftShader. O áudio foi exercitado pela API, sem avaliação auditiva da mixagem.
- Repetição, acesso e descarte em três rotações para a mesa e a estaca. Apoio das patas, reconstrução, encaixes, poses e descarte de materiais nos modelos.
- Vi as folhas geradas por `node tools/vitrine.mjs` com os parâmetros individuais `lobo`, `legiao`, `cinzas`, `silencio` e `pacto`. A folha do pacto usa fundo de estúdio. As fotos dos inimigos em Valdoria têm poses dirigidas.
- Para capturar, use as dependências de desenvolvimento de `tools/shot.mjs` com Playwright e Chromium disponíveis. Exemplo de uso em `tools/fotografar.mjs`. As imagens ficam em `dist/fotos/`. A preparação de Feéria depende da travessia por E da entrega anterior.

**Ainda em aberto.** O céu e a água do Limbo, o cavalo, os encontros, as cenas completas, o save, o restante dos reinos e o instalador. O Electron não abriu neste ambiente por uma restrição de socket. Não validei Windows, controle ou placa de vídeo física. O título segue provisório.
