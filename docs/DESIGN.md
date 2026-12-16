# Design de jogo — Alma de Cinzas

> **Leia assim**: este documento é o **design-alvo** (o que queremos entregar). Os números das armas vêm de `src/weapons.js`
> (existem de verdade); todo o resto é **proposta ainda não implementada** — veja o estado real em `docs/PLANO.md`.
> Mudou uma regra? Altere aqui no mesmo commit. A história está em `docs/ROTEIRO.md`; as APIs, em `docs/ARQUITETURA.md`.

## 1. Pilares

1. **Atmosfera e escala**: luz, neblina, céu e distância de visão vendem o mundo (referência: *Crimson Desert*, no limite do que Three.js alcança).
2. **Combate com peso**: golpes têm anticipação, impacto (hit-stop, tremor, faíscas) e recuperação; chefes se leem e se aprendem.
3. **Cada reino é uma ideia diferente** — cores, regras de iluminação, inimigos e música próprios, não "o mesmo mapa com outra textura".
4. **A Morte como sistema**: o pacto é mecânica, não só cena — a **Marca da Morte** conecta história, risco e recompensa.
5. **Estilizado e bonito**: formas simples e legíveis, paleta forte por reino, tudo procedural e coeso.

## 2. Fluxo do jogo

`Título → Novo jogo / Continuar → Carregando → Prólogo (praça de Vale-Claro) → Limbo (pacto) → Valdoria (mundo aberto) → portais → reinos → Elísia → final → créditos`.
Salvar: automático ao acender uma Vela, ao trocar de reino e ao vencer um chefe; também manual pelo menu de pausa.

## 3. Controles (teclado e mouse; controle equivalente)

| Ação | Teclado/mouse | Controle (padrão Xbox) |
|---|---|---|
| Mover / olhar | `W A S D` / mouse | analógico esq. / dir. |
| Ataque leve (combo) | botão esquerdo | `RB` |
| Ataque pesado (segurar para carregar) | segurar botão esquerdo | segurar `RT` |
| Bloquear (arco: mirar) | botão direito (segurar) | `LT` |
| Rolar / esquivar | `Espaço` | `B` |
| Correr | `Shift` (segurar) | clique no analógico esq. |
| Pular | `Shift + Espaço` | `A` |
| Interagir | `E` | `X` |
| Elixir de Vela (cura) | `X` | `Y` |
| Poderes | `Q` Fogo · `R` Gelo · `F` Raio · `C` Sombra · `V` Luz | `LB` + `A/B/X/Y` e direcional |
| Trocar de arma | `1`–`6` / roda do mouse | direcional ← → |
| Trava de mira | `Tab` ou botão do meio | clique no analógico dir. |
| Lanterna (mostra o caminho do objetivo) | `G` | direcional ↑ |
| Mapa · Grimório · Pausa | `M` · `J` · `Esc` | `View` · `Menu` · `Start` |

Todas as teclas serão remapeáveis nas opções.

## 4. Recursos

- **Vida** — chegar a zero é morrer (ver Marca da Morte).
- **Estamina** — gasta ao atacar, correr, rolar e bloquear; regenera quando parado/andando; esgotada = guarda quebrada e golpes mais lentos.
- **Essência** — combustível dos poderes. Recarrega ao acertar golpes e com *Fragmentos de Essência* encontrados no mundo.
- **Elixir de Vela** — frascos de cura (começa com 3; Velas repõem; melhorias na forja).
- **Cinzas** — moeda e "experiência". Dropadas pelos inimigos; gastas na forja de Hilda. Perdidas na morte (ver §9).

## 5. Combate

**Ciclo de um golpe**: anticipação → **janela de acerto** (`hit:[t0,t1]`) → recuperação. Cada golpe define alcance (`reach`), arco, custo de estamina, quebra de poise (`stagger`) e avanço (`lunge`) — veja a tabela em `docs/ARQUITETURA.md` §6.4.

- **Combos leves**: encadeiam enquanto o botão for apertado dentro da janela de cancelamento; o último golpe de cada arma é o mais forte.
- **Pesado**: segurar carrega (a animação "congela" no segundo `charge`); soltar executa. Gasta mais estamina e quebra mais poise.
- **Corrida + ataque** (*sprint*): golpe de investida com grande avanço. **Escudo**: *Pancada de Escudo* cancela a guarda dos inimigos.
- **Bloqueio**: cada arma tem arco, absorção e custo de estamina próprios. **Aparar (parry)** nos primeiros ~0,2 s do bloqueio abre o inimigo para um golpe crítico.
- **Esquiva**: rolagem com quadros de invencibilidade (~0,35 s); gasta estamina; correr + esquiva = salto longo.
- **Poise**: cada inimigo tem uma barra invisível; golpes com `stagger` alto a esgotam e o inimigo cambaleia (ou cai, nos grandes).
- **Pelas costas**: ataques por trás de inimigos desatentos causam dano crítico (as **Presas Gêmeas** multiplicam por 3).
- **Estados**: Queimadura (dano ao longo do tempo), Congelado (lento; golpe pesado estilhaça), Choque (atordoa; encadeia), Sangramento (adagas), Medo (Luz/Sombra).
- **Sensação**: *hit-stop* de 40–120 ms proporcional ao dano, tremor de câmera, faíscas, piscar de dano, números opcionais.

### 5.1 Armas (valores reais de `src/weapons.js`)

`dano` é o dano base; cada golpe aplica `dano × dmg do golpe`. `vel.` multiplica a velocidade dos ataques; `mov.` a velocidade de movimento com a arma em punho.

| Arma | Tipo | Mãos | Dano | Vel. | Mov. | Bloqueio (arco · absorção · estamina) | Golpes |
|---|---|---|---|---|---|---|---|
| **Lâmina do Cervo** | espada longa + escudo | 1 + escudo | 22 | 1,00 | 0,90 | 2,6 rad · 88 % · ×0,8 | leves: Corte Horizontal, Corte de Volta, Golpe Descendente · pesado: Fenda do Cervo · corrida: Investida · escudo: Pancada de Escudo |
| **Grande Juramento** | montante | 2 | 34 | 0,90 | 0,82 | 2,0 · 55 % · ×1,3 | leves: Talho Diagonal, Varredura, Queda do Juramento · pesado: **Ciclone** (360°, vários acertos) · corrida: Estocada Pesada |
| **Lança do Corvo** | lança | 2 | 20 | 1,08 | 0,95 | 1,9 · 50 % · ×1,2 | leves: Estocada, Estocada Dupla, Varredura de Haste · pesado: **Mergulho do Corvo** (atravessa inimigos, alcance 4,6) · corrida: Carga |
| **Presas Gêmeas** | adagas duplas | 1 + 1 | 11 | 1,30 | 1,12 | 1,5 · 30 % · ×1,6 | leves: Talho Direito, Talho Esquerdo, Cruzado, Estocada Dupla · pesado: **Redemoinho de Presas** (360°) · corrida: Salto Mortal · golpe pelas costas ×3 |
| **Martelo Trovejante** | martelo de guerra | 2 | 38 | 0,78 | 0,78 | 2,0 · 60 % · ×1,2 | leves: Varredura Pesada, Martelada (onda de choque) · pesado: **Trovão da Terra** (onda de choque grande + trovão) · corrida: Carga Esmagadora |
| **Arco de Luar** | arco longo | 2 | 26 | 1,00 | 1,00 | — (sem guarda) | mira com botão direito, solta com o esquerdo; flecha de luz; o disparo carregado atravessa |

Papéis: **Cervo** = equilíbrio e segurança · **Juramento** = abre espaço e quebra guarda · **Lança** = controle de distância · **Presas** = velocidade e combos · **Martelo** = poise e área · **Arco** = alcance e alvos voadores.

**Onde encontrar (proposta)**: Cervo — inicial · Juramento — espólio do Capitão da Legião em Pedra-Fria · Presas — tesouro da gruta do Pântano · Arco — dádiva de Aelindra (Feéria) · Martelo — cofre de Grimbolt (Subterra) · Lança — presente de Silêncio, o corvo da Morte (Terras Cinzentas).

### 5.2 Poderes (consomem Essência)

| Poder | Tecla | Origem | Custo | Efeito (proposta) |
|---|---|---|---|---|
| **Passo da Morte** (Sombra) | `C` | o pacto com a Morte | 20 | atravessa ataques e reaparece atrás do alvo travado; abre golpe pelas costas. Quanto mais runas na Marca, maior o alcance |
| **Chama da Vela** (Fogo) | `Q` | Eremita Bartolomeu | 25 | cone/projétil de fogo; Queimadura; acende tochas e queima raízes/teias |
| **Geada de Aelindra** (Gelo) | `R` | Aelindra | 30 | onda de gelo no chão: lentidão e Congelado; congela água rasa (atalhos) |
| **Fúria de Grimbolt** (Raio) | `F` | Grimbolt | 35 | raio que salta entre até 3 inimigos; Choque; ativa mecanismos e golens |
| **Luz de Valerian** (Luz) | `V` | Sir Valerian / a chama da vela de Aveline | 40 | cura em área + dano sagrado contra mortos-vivos e demônios; revela espectros e passagens |

Poderes têm recarga curta (~1–3 s) e podem ser carregados (segurar a tecla) para versão ampliada. Combinações dão bônus (Gelo + golpe pesado, Fogo + madeira, Raio + água, Luz + espectros).

## 6. Inimigos (arquétipos)

IA: *patrulha → alerta (ouve/vê) → engajar → atacar (com **telegrafia** legível) → recuperar*. Em grupo, no máximo 2–3 atacam ao mesmo tempo (os outros circundam); recuam com vida baixa; aliados feridos podem ser socorridos.

| Inimigo | Onde | Comportamento / ponto fraco |
|---|---|---|
| **Soldado da Legião** | Valdoria | espada e escudo; guarda alta; quebra com Pancada de Escudo/pesado |
| **Arqueiro da Legião** | Valdoria | mantém distância, flechas telegrafadas; fraco de perto |
| **Bruto da Legião** | Valdoria | grande, martelo, golpes lentos; resiste a poise; Gelo funciona bem |
| **Capitão da Legião** | Valdoria | dá ordens (reforça o grupo), combos curtos; mini-chefe |
| **Lobo cinzento** | florestas | rápido, ataca em matilha, foge ferido |
| **Esqueleto** | Pântano, Cinzentas | reconstrói-se se não for "estilhaçado" (martelo/Luz) |
| **Espectro** | Cinzentas | atravessa paredes, só dano de Luz/Fogo é cheio; drena Essência |
| **Fada/Duende da corte** | Feéria | voa, ilusões e orbes; ofusca a câmera; Raio atordoa |
| **Goblin saqueador** | Subterra | rápido, bombas e armadilhas; rouba Cinzas se te pegar |
| **Golem de engrenagens** | Subterra | lento, resistente; Raio o desliga por alguns segundos |
| **Diabrete** | Abismo | voa, bola de fogo, foge; Gelo o derruba |
| **Demônio** | Abismo | corpo a corpo brutal, investida em linha reta (esquivável) |

## 7. Chefes

Cada chefe tem barra grande, arena delimitada por névoa/portão, **música própria**, 2–3 fases e uma "lição" (mecânica que aprendemos antes). Depois da derrota: cena curta, recompensa (poder/selo/arma) e Vela na arena.

| Chefe | Onde | Fases e mecânicas (proposta) | Recompensa |
|---|---|---|---|
| **Gorthak, o Rei-Lobo** (duelo do prólogo) | Praça de Vale-Claro | **cena jogável impossível de vencer**: ensina bloqueio/esquiva; quando a vida de Aldren chega a ~10 %, o jogo corta para a morte de Aveline | — |
| **Gorthak** (revanche, obrigatória antes de Elísia) | Fortaleza de Cinzas | F1 duelo com machado e fúria (investidas em linha); F2 chama a matilha e ataca em rotações; F3 "Rei-Lobo" (enfurecido, ataques de área) | **Urna de Aveline** (as cinzas dela — a âncora de que o Portão da Origem precisa) |
| **Aelindra, a Deusa-Fada** | Feéria | F1 ilusões e clones (um é o real; Luz revela); F2 chão que floresce e fere (zonas); F3 tentação — o chão vira um sono doce: resistir ao "canto" mantendo a guarda alta | **Selo de Prata**, Geada, Arco de Luar |
| **Grimbolt Mãos-de-Ouro** (sobre um golem) | Subterra | F1 golem de engrenagens (Raio o desliga, aí golpes pesados); F2 Grimbolt solta bombas e chuva de ouro; F3 sem o golem, rápido e covarde — persegue-o pelas minas | **Selo de Ouro**, Fúria, Martelo |
| **Sir Valerian, o Primeiro Cavaleiro** | Terras Cinzentas | duelo "espelho" em espaço fechado: usa as mesmas armas que o jogador. Não é maldade: é um teste ("amar é soltar"). Aparar é a chave | **Luz de Valerian**, Moeda do Barqueiro |
| **Cérbero** | Abismo | F1 três cabeças: uma cospe fogo, outra morde, outra uiva (atordoa) — dá para silenciar uma por vez; F2 duas cabeças + investida; F3 última cabeça, enlouquecida | passagem para Belzamor |
| **Belzamor, O Diabo** | Abismo (audiência) → Elísia (batalha final) | Audiência: não se luta — ele oferece o **Selo de Sangue** (armadilha). Final em Elísia, 3 fases: forma humana (duelo), forma demoníaca (arena de lava/colunas), forma celestial corrompida (voa; ataques de luz negra; Luz e Passo da Morte são essenciais) | final do jogo |

## 8. Mundo, exploração e progressão

- **Valdoria** (~2,6 km): mundo aberto; reinos ligados por **portais** (círculo de pedras, mina, encruzilhada, abismo, rift do Pico do Alvorecer).
- **Velas** (checkpoints): acender salva, repõe elixires/vida, reaparece inimigos comuns e libera **viagem rápida** entre Velas acesas (pelo mapa).
- **Lanterna** (`G`): uma chama-guia que flutua apontando o objetivo atual; **bússola** no topo com marcadores.
- **Mapa** (`M`): mapa pintado, descoberto aos poucos; marcadores de Velas, portais, NPCs, Memórias encontradas.
- **Memórias de Aveline** (12): relíquias escondidas pelo mundo (flores secas, versos, a fita de cabelo…). Cada uma mostra uma cena curta e um verso da canção de ninar. Com as 12, o final **A Travessia** ganha a canção completa.
- **Grimório** (`J`): enciclopédia que se preenche sozinha (criaturas, lugares, personagens, lendas).
- **Forja de Hilda** (Valdoria): melhora armas em 5 níveis (+8 % de dano por nível; custo em Cinzas crescente: 100 · 250 · 500 · 900 · 1500) e frascos.
- **Selos**: Prata (Aelindra) e Ouro (Grimbolt) abrem as Terras Cinzentas; o Selo de Sangue (Belzamor) é oferta envenenada.
- **Ordem dos reinos**: Feéria e Subterra desde o início → Terras Cinzentas (dois selos) → Abismo (audiência com Belzamor, que entrega o Selo de Sangue) → Fortaleza de Cinzas (o Selo de Sangue a abre; revanche com Gorthak e a urna de Aveline) → Elísia (por último).

## 9. A Marca da Morte (a mecânica do pacto)

A mão esquerda de Aldren ganha **7 runas**. **Cada morte grava uma runa**. A cada runa o mundo fica mais pálido e sussurrante (cor dessaturada, vinheta, sussurros).

- Ao morrer, Aldren acorda na última Vela acesa; uma **Sombra** com as Cinzas carregadas fica no local da morte (recupere-a para recuperar as Cinzas).
- Com **7 runas**, *A Morte cobra a dívida*: perde todas as Cinzas carregadas (incluindo as da Sombra) e a Marca zera. Silêncio, o corvo, comenta.
- **Alívio (proposta)**: acender uma Vela nova ou recolher uma Memória de Aveline apaga uma runa. Quanto mais runas, mais forte o **Passo da Morte** — risco × recompensa.
- Narrativa: a Marca é o preço literal de "uma vida pela outra" (ver roteiro).

## 10. Interface (HUD e menus)

```
┌──────────────────────────────────────────────────────────────────┐
│ ᚠ ᚢ ᚦ ᚨ ᚱ ᚲ ᚷ  (Marca)          ──── N ─── bússola ───      ✦ 1.250  │
│ ♥ ██████████████                                                  │
│ ▮ ███████████       (estamina)            ┌───────────────┐       │
│ ◆ ██████            (essência)            │ Chefe / alvo  │       │
│                                           └───────────────┘       │
│                              [E] Acender a Vela                    │
│ ① ② ③ ④ ⑤ ⑥  armas     Q R F C V  poderes          ⚗ ×3 elixires  │
└──────────────────────────────────────────────────────────────────┘
```

- Estilo: pergaminho/ferro/âmbar, fontes **Cinzel** (títulos) e **Cormorant Garamond** (texto), embutidas (offline).
- Dicas contextuais, legendas de diálogo, **cena pulável** (`Esc`/`Enter` segurado), tela de morte com a Marca.
- Opções: qualidade gráfica (baixo/médio/alto/ultra), resolução interna, FOV, volumes, remapeamento de teclas, tremor de câmera, legendas, tamanho do texto.
- Acessibilidade (meta): sem dependência só de cor; opção de **reduzir tremor/flash**; modo história (mais vida, menos dano).

## 11. Áudio (procedural, WebAudio)

- **Música** por reino (temas distintos): Valdoria (violão/sopros calmos → percussão em combate), Feéria (celesta e vozes), Subterra (metal e ritmos mecânicos), Terras Cinzentas (drones e sinos), Abismo (graves e coro), Elísia (coro etéreo).
- **Leitmotiv**: a canção de ninar de Aveline — aparece em Vale-Claro, nas Memórias e no final.
- **SFX**: golpes por material (metal/madeira/carne), passos por terreno, ambiente por bioma (vento, água, insetos, corujas), poderes e chefes com assinatura própria.

## 12. Metas técnicas

- 60 FPS em GPU média no preset *Médio* e boa aparência no *Alto*; o *Baixo* roda em notebook comum. Resolução dinâmica já existe (`adaptiveScale`).
- Sem hitches de streaming: terreno e flora em fatias de orçamento por quadro.
- Reinos carregam atrás de um fade; tela de carregamento com dicas.
- Tudo offline, empacotado no executável.
