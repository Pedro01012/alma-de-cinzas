# Roteiro — Alma de Cinzas: O Pacto da Morte

> **Bíblia de história** do jogo: premissa, cosmologia, personagens, reinos, cenas, diálogos-chave, as 12 Memórias de Aveline e os finais.
> Tudo em pt-BR. Nomes e enredo foram **propostos a partir do pedido do dono do projeto** e podem mudar (ver `docs/PLANO.md` §8).
> As falas abaixo são o texto de trabalho para implementar em `src/story.js` com o Diretor (`docs/ARQUITETURA.md` §9).
> Mecânicas ligadas à história (Marca, Velas, Selos, armas, poderes) estão em `docs/DESIGN.md`.

## 1. Premissa

**Em uma frase.** A Legião de Cinzas queima injustamente a mulher que Sir Aldren ama — e a alma dela não consegue atravessar para o
mundo dos mortos: fica presa em Elísia, o Paraíso. Para alcançá-la, ele faz um pacto com A Morte e cruza todos os reinos, enfrentando
uma deusa-fada, um rei duende, o Primeiro Cavaleiro e o próprio Diabo.

**A pergunta do jogo.** O que se deve a quem já morreu: trazê-la de volta, ocupar o lugar dela… ou deixá-la ir?

**A reviravolta.** A alma de Aveline não ficou presa por acidente. Belzamor, o Diabo, precisa de duas "chaves" para abrir o **Portão da
Origem** (onde nasce toda alma): *um coração que nunca se partiu* (o de Aveline, que se ofereceu livremente, sem medo) e *alguém que
nunca soube soltar* (Aldren). A Legião de Cinzas, comandada por Gorthak — que vendeu a alma a Belzamor —, foi o instrumento. Todo o
caminho do cavaleiro, de reino em reino, o leva exatamente até onde o Diabo o quer… e o jogo é sobre usar isso contra ele.

**Tom.** Melancólico e bonito, com esperança teimosa. Perda sem sadismo; humor seco em pequenas doses (Grimbolt é o alívio
cômico, e ainda assim ameaçador). A Morte é cortês e cansada, nunca vilã. O Diabo é gentil — o que o torna pior.

## 2. Cosmologia (como o mundo funciona)

**A Roda.** Quando um ser vivo de Valdoria morre, sua alma *sobe* a **Elísia** (o Paraíso, onde é lembrada e pesada), atravessa o
**Portão da Origem** e *desce* ao rio das **Terras Cinzentas**, o domínio d'A Morte, onde descansa. Assim a roda gira.
Sob tudo fica o **Abismo** (Inferno), onde caem as almas que A Morte não pode levar: as que fizeram contratos.

- **Feéria** e **Subterra** são reinos *irmãos* de Valdoria, dos Antigos (fadas e duendes); abrem por portais entre-mundos.
- O **Portão da Origem** está fechado por três **Selos** — **Prata** (Aelindra), **Ouro** (Grimbolt) e **Sangue** (Belzamor) — e por dentro, por Belzamor.
  Sem o Portão, Aveline ficou em Elísia e não pôde descer: *"não conseguiu passar do mundo dos vivos para o dos mortos"*.
- **A Morte não entra em Elísia** (o Paraíso a rejeita). Mas um vivo que morreu há pouco ainda tem "fio" e pode entrar: daí o **pacto**.
- **Cinzas**: o que resta quando algo que ardia se apaga. Desde que a Legião as tornou lei, todo o reino as aceita como moeda.
  Para o jogador, são dinheiro e "experiência". Para Gorthak, são relíquias: guarda **a urna com as cinzas de Aveline** — âncora de que Belzamor precisa.
- **A Lanterna**: acesa por A Morte com a última chama da vela que Aveline deixava na janela. Aponta o caminho do objetivo — é o único elo vivo entre os dois.
- **Velas**: pequenos altares de vela que qualquer um pode acender; os mortos "dormem" perto delas. Para Aldren, são abrigo e ponto de retorno.

## 3. Personagens

### Protagonista
**Sir Aldren de Valdoria** — 32 anos, cavaleiro da casa do Cervo, ex-comandante da guarda do Vale. Estava na fronteira quando
Aveline foi acusada; chegou tarde. Fala pouco, com secura e respeito ("senhora", "senhor", "juro"). Culpa e teimosia o movem.
*Arco*: de "preciso tê-la de volta" a "preciso que ela esteja bem" — de possuir a soltar.

**Aveline de Vale-Claro** — 29 anos, herbolária. Calorosa, irônica, teimosa. Acendia uma vela na janela toda noite para ele voltar;
cantava a canção de ninar da mãe. Durante a epidemia, curou dezenas; a Legião chamou isso de bruxaria. **Ofereceu-se no lugar de 40 aldeões.**
Em Elísia está serena, lembra de tudo e sabe mais do que diz.

### Os poderes do outro lado
**A Morte** — mulher alta, capa cinza que parece feita de crepúsculo, ampulheta na mão, voz baixa e gentil. Cansada de séculos.
*"Eu não sou cruel. Sou apenas inevitável."* Acompanha-a **Silêncio**, um corvo que quase nunca grasna — e que fala uma única vez, no momento certo.
Precisa do pacto porque *ela* não pode entrar em Elísia. Na regra dela, tudo tem preço: **"uma vida pela outra"**.

**Belzamor, O Diabo** — alto, elegante, voz de diplomata, olhos dourados, veste vermelho-escuro e preto. *"Nunca menti. Apenas deixo que as pessoas ouçam o que querem."*
Quer o Portão da Origem para **ser dono da Roda** — de quem sobe e de quem desce. Trata o jogador como convidado de honra.

### Chefes
**Gorthak, o Rei-Lobo** — general da Legião de Cinzas; couro de lobo, armadura cinza, presa quebrada, machado enorme. Calmo, brutal, convicto.
Acredita "limpar" o mundo; na verdade serve a Belzamor. Guarda a urna de Aveline na **Fortaleza de Cinzas**.

**Irmão Corvino** — inquisidor da Legião, magro, de preto. Acreditou no que fazia; depois duvida. Pode ser encontrado em Pedra-Fria
(poupá-lo revela que Gorthak serve a um "patrão" — pista do que vem — e rende um verbete no Grimório; matá-lo não muda a história principal).

**Aelindra, a Deusa-Fada** — rainha de Feéria, prateada, antiga e solitária. Em Feéria ninguém sofre porque ninguém muda. Conheceu Aveline
(que uma vez curou uma fada ferida na orla da floresta) e vê nela e em Aldren o que perdeu. *Tentação*: "fique, e eu a trarei em sonho."

**Grimbolt Mãos-de-Ouro** — rei duende de Subterra. Baixinho, teatral, ganancioso, adorável e perigoso. Cavalga **Berta**, um golem de
engrenagens. Compra de tudo — inclusive lembranças. Guarda o Martelo Trovejante e o **Selo de Ouro**.

**Sir Valerian, o Primeiro Cavaleiro** — guardião das Terras Cinzentas, armadura branca-ouro rachada, elmo com uma chama pálida. Perdeu a esposa e
nunca a soltou; por isso nunca descansou. Testa quem quer passar: *"Amar é soltar."*

**Cérbero** — cão de três cabeças, guardião do Abismo: **Fome, Ira e Ruína**.

### Aliados da aldeia (Valdoria)
- **Eremita Bartolomeu** — velho herbolário rabugento, mestre da mãe de Aveline; ensina a **Chama da Vela** (Fogo). Mora junto à **Árvore Morta**.
- **Hilda, a ferreira** — viúva, riso alto, mãos de pedra; forja e melhora as armas (Vale-Claro).
- **Tobias** — menino de 9 anos que Aveline ensinou a ler ervas; guarda a fita azul dela. Vê o que os adultos não vêem.
- **Padre Anselmo** — sacerdote do vale; rezou baixo quando devia ter gritado. Confissão e cura.
- **Joaquim, o pescador** — tagarela do **Farol**; conhece a água, as lendas e todos os mortos do rio.

## 4. Estrutura em atos

| Ato | Onde | O que acontece | Recompensas |
|---|---|---|---|
| **Prólogo** | Praça de Vale-Claro | Aldren chega tarde; duelo impossível com Gorthak; Aveline é queimada; Aldren morre | — |
| **I — O Pacto** | Limbo | A Morte oferece "uma vida pela outra"; Marca da Morte; Lanterna | Passo da Morte |
| **II — O Vale** | Valdoria | Luto em Vale-Claro; Hilda, Eremita, Pedra-Fria; descoberta dos portais | Chama da Vela; Grande Juramento |
| **III — Os Antigos** | Feéria · Subterra (qualquer ordem) | Aelindra e Grimbolt; tentação; dois Selos | Selo de Prata, Selo de Ouro, Geada, Fúria, Arco, Martelo |
| **IV — O Reino dos Mortos** | Terras Cinzentas | Catedral da Morte; Valerian; Moeda do Barqueiro | Luz, Lança do Corvo |
| **V — O Contrato** | Abismo | Cérbero; audiência com Belzamor; **Selo de Sangue** (armadilha) | Selo de Sangue |
| **VI — As Cinzas** | Fortaleza de Cinzas (Valdoria) | O Selo de Sangue abre a fortaleza; revanche com Gorthak; a urna de Aveline | Urna de Aveline |
| **VII — O Paraíso** | Pico do Alvorecer → Elísia | Aveline; a verdade; Belzamor em 3 fases; a escolha | Finais |

**Duração-alvo** (referência para escopo): prólogo+limbo ~20 min · Valdoria 8–10 h · Feéria ~3 h · Subterra ~3 h · Cinzentas ~3 h · Abismo ~3 h · Fortaleza ~1 h · Elísia ~2 h.

## 5. Valdoria — mapa e lugares (coordenadas de `src/realms/valdoria.js`; norte = −Z)

| Lugar | x, z | Papel |
|---|---|---|
| **Vale-Claro** | −80, 700 | vila inicial; casa de Aveline, forja de Hilda, capela, praça do duelo; Vela de Aveline na janela |
| Encruzilhada inicial | −60, 520 | primeira estrada; primeira Vela livre |
| **Pedra-Fria** | 480, 420 | vila ocupada pela Legião; Capitão (→ Grande Juramento); Corvino |
| **Floresta / Círculo de Pedras** | −640, 200 · −830, 150 | portal para **Feéria** |
| **Montanhas / Mina** | 740, −20 · 880, −140 | portal para **Subterra** |
| **Árvore Morta** | −300, −250 | Eremita Bartolomeu (Chama da Vela) |
| **Pântano / Encruzilhada** | −700, −640 · −770, −700 | ruínas (Presas Gêmeas); portal para as **Terras Cinzentas** (após os dois Selos) |
| **Abismo** | 770, −770 | fenda ardente; portal para o **Abismo** (após as Terras Cinzentas) |
| **Fortaleza de Cinzas** | 0, −860 | quartel de Gorthak; abre com o Selo de Sangue |
| **Pico do Alvorecer** | 330, −330 | a fenda dourada no céu; portal para **Elísia** (três Selos + a urna) |
| **Farol** | −400, 1000 | Joaquim; mar; uma Memória |

Estradas ligam Vale-Claro aos demais; o jogador é livre para explorar desde o começo, mas a Lanterna sempre aponta o próximo passo.
O **céu tem uma fenda dourada** sobre o Pico do Alvorecer (`Sky.setRift`) — a alma presa — que fica mais nítida a cada runa da Marca.

## 6. Reinos

### 6.1 Valdoria — o reino dos vivos
Dia e noite reais; planícies de Vale-Claro, florestas, montanhas, pântano, terras queimadas, pico. Inimigos: Legião (soldado, arqueiro, bruto, capitão), lobos, esqueletos do pântano.
Principais: acordar em Vale-Claro; Hilda; a Lanterna aponta o Eremita (Árvore Morta) → Chama da Vela → portais.
Secundárias: libertar Pedra-Fria (e escolher o destino de Corvino); a gruta do pântano; o barco de Joaquim; **acampamentos da Legião** (cada um limpo reduz a "pressão" da região); Velas ocultas; Memórias.

### 6.2 Feéria — o crepúsculo que não termina
Entardecer violeta fixo; árvores prateadas, lagos que refletem outro céu, vagalumes do tamanho de lanternas, flores que respiram.
*Regra do reino*: **Névoa do Esquecimento** — manchas em que a bússola e a Marca na HUD "esquecem" onde estão; a Luz (e a Lanterna) as dissipam.
Inimigos: fadas, duendes da corte, cervos espectrais. Chefe: **Aelindra** no Trono de Prata (um salgueiro-catedral). Memórias: 2.
A tentação de Aelindra (final secreto) é uma **escolha de diálogo** ao fim da luta.

### 6.3 Subterra — o reino de ouro e engrenagens
Cavernas com veios de ouro, cristais, trilhos e trens de mineração; a cidade-cofre **Cofre-de-Ouro** e o **Salão das Engrenagens**.
Quebra-cabeças de alavancas e corrente elétrica (a Fúria de Grimbolt é a chave). Inimigos: goblins saqueadores, golens, morcegos, aranhas de cristal.
Chefe: **Grimbolt sobre Berta**. Memória: 1.

### 6.4 Terras Cinzentas — o domínio da Morte
Planícies de cinza, florestas mortas, rio sem correnteza, obeliscos em forma de ampulheta; **cinzas caem como neve**; céu cinza-azulado.
**Catedral da Morte** (osso preto e vitrais de ampulheta) — só abre com os dois Selos. Inimigos: esqueletos, espectros, cães de cinza.
Chefe: **Valerian** na **Ponte dos Juramentos**. Memória: 1. A Morte reaparece aqui, sem pressa, e Silêncio guia o jogador.

### 6.5 Abismo — o Inferno dos contratos
Ferro, correntes, lava, céu vermelho-escuro. **Tudo no Abismo é um contrato** (portões que se abrem com assinatura, pontes que cobram pedágio).
Inimigos: diabretes, demônios, condenados. Guardião: **Cérbero**. **Salão dos Contratos**: audiência com Belzamor — **não se luta**, se conversa. Memória: 1.

### 6.6 Elísia — o Paraíso
Mar de nuvens, mármore branco, ouro, jardins flutuantes, coro distante. Perfeito demais, silencioso demais; os "Guardiões Cegos" (estátuas-anjo) atacam o que não pertence.
**Jardim da Vela**: onde Aveline espera. **Portão da Origem** no ápice. Chefe final: **Belzamor** em 3 fases. Memória: 1 (dada por Aveline).

## 7. A canção de ninar (leitmotiv) e as 12 Memórias de Aveline

**A canção** (12 versos; cada Memória revela um; com todas, o final **A Travessia** a toca por inteiro):

> *Acende a vela, meu bem,*
> *que a noite vem devagar.*
> *Quem tem um lar no escuro*
> *nunca precisa chamar.*
>
> *O vento conta segredos*
> *aos galhos da cerejeira;*
> *dorme, que o sonho é um barco*
> *de vela e de madeira.*
>
> *E se a luz se for embora,*
> *guarda no peito um clarão:*
> *quem ama não se despede,*
> *só muda de direção.*

**Por que as Memórias estão espalhadas?** Quando Aveline tentou descer a Roda, a alma "deixou pedaços" por onde passou — brilhos que a Lanterna reconhece.

| # | Memória | Onde | Cena (texto curto do jogo) | Verso |
|---|---|---|---|---|
| 1 | **A Fita Azul** | Vale-Claro (Tobias) | Ela prende a fita no cabelo do menino: *"Pronto. Agora você parece um cavaleiro. Só falta ser tão teimoso quanto o meu."* | 1 |
| 2 | **O Herbário** | casa de Aveline | Como se conheceram: ela cuidou de uma febre dele depois da guerra e anotou na margem: *"paciente rabugento, bom coração."* | 2 |
| 3 | **A Cerejeira** | margem do rio, perto de Vale-Claro | Ela lhe pede a mão sob a árvore florida: *"Eu pergunto porque você ia levar dez anos."* | 3 |
| 4 | **O Poço dos Desejos** | Pedra-Fria | Ela joga uma moeda e não conta o desejo. *"Se eu contar, ele não volta."* | 4 |
| 5 | **O Moinho Parado** | Vale-Claro, ao norte | Dançam sozinhos, sem música. *"A música é você tropeçando."* | 5 |
| 6 | **O Farol** | Farol (Joaquim) | Ela tem medo do mar e sobe até o topo mesmo assim. *"Quero ver de onde você volta."* | 6 |
| 7 | **A Flor que Não Murcha** | Feéria | Uma fada ferida que ela curou lhe deu uma flor: *"Eu disse que não podia aceitar. Ela disse que não era presente, era dívida."* | 7 |
| 8 | **O Cervo Branco** | Feéria | Ela vê o cervo (emblema da casa dele) e sorri: *"Está de olho em mim também."* | 8 |
| 9 | **A Moeda Falsa** | Subterra | Um duende a enganou com uma moeda; ela devolveu o troco: *"Ele ficou tão sem graça que me deu o dobro."* | 9 |
| 10 | **O Sino de Cinza** | Terras Cinzentas | Ela, criança, ouve o sino do enterro da mãe: *"Mamãe disse que o sino era só a vela dos que ficam."* | 10 |
| 11 | **O Contrato Rasgado** | Abismo | Um demônio lhe ofereceu uma vida longa: *"Rasguei. Uma vida sem você nela não é longa, é comprida."* | 11 |
| 12 | **A Última Vela** | Elísia (dada por Aveline) | A vela da janela, a última noite: *"Se eu não me despedi, é porque eu sabia que você ia ouvir de qualquer jeito."* | 12 |

Cada Memória também **apaga uma runa** da Marca (ver `docs/DESIGN.md` §9) e soma um pedaço da canção ao menu.

## 8. Cenas e diálogos-chave

> Convenções: **ALDREN**, **AVELINE**, **MORTE**… em caixa-alta; *(ação)* entre parênteses; cada fala cabe em ~140 caracteres para ficar legível.

### 8.1 Abertura — a ponte (jogável curta, câmera baixa, chuva)
**ALDREN** *(voz)*: "Prometi voltar antes da primeira geada."
**ALDREN** *(voz)*: "Voltei depois da última vela."
*(Ele atravessa a ponte. Na casa de Aveline, a janela está escura; ao fundo, sinos e fumaça na praça.)*

### 8.2 A Praça (prólogo)
*(A praça de Vale-Claro. Quarenta aldeões de joelhos. Uma estaca no centro. Gorthak, a cavalo; Corvino lê o pergaminho.)*

**CORVINO**: "Por ordem da Legião de Cinzas e em nome da luz que nos resta: Aveline, herbolária de Vale-Claro, é acusada de bruxaria."
**CORVINO**: "Curou o que só Deus deveria curar. Que as cinzas dela paguem pelas dos outros."
**ALDREN**: "Soltem-na."
**GORTHAK**: "Sir Aldren. Disseram que estava na fronteira. Disseram também que era um homem sensato."
**ALDREN**: "Quarenta pessoas. Ela se ofereceu por quarenta. Eu peço por uma."
**GORTHAK**: "Peça com o aço, então. Um duelo. Vença, e ela caminha para casa."
**AVELINE**: "Aldren. Não faça isso."
**ALDREN**: "Já fiz."

*(DUELO — impossível de vencer: Gorthak sofre dano mínimo e a barra dele mal se move. Quando a vida de Aldren chega a ~10 %, o jogo corta para a cena seguinte.)*

**GORTHAK**: "Era uma boa lâmina. Pena a mão."
*(Aldren cai. Ao lado da estaca, Aveline o encontra com os olhos.)*
**AVELINE**: "Olhe para mim. Aldren. Olhe para mim."
**AVELINE**: "Eu não tenho medo do escuro. Tenho medo de que ninguém acenda a vela."
**AVELINE** *(cantando, baixo)*: "Acende a vela, meu bem…"
*(A tocha. O fogo. O verso se perde. A câmera sobe até a janela vazia da casa de Aveline: ainda há uma vela acesa, a última chama — que vai se apagar quando a música acabar.)*
**GORTHAK**: "Enterrem o cavaleiro com ela. E guardem as cinzas — o patrão as quer."

### 8.3 O Limbo — o pacto (Ato I)
*(Água rasa preta até o horizonte; um céu violeta sem sol; uma mesa pequena, duas cadeiras. A Morte, de pé, com o corvo no ombro.)*

**MORTE**: "Sir Aldren de Valdoria. Sente-se. Ninguém precisa — mas é costume."
**ALDREN**: "Onde ela está?"
**MORTE**: "Essa é a pergunta mais comum e a mais difícil."
**MORTE**: "Aveline não chegou até mim."
**ALDREN**: "Como assim?"
**MORTE**: "A alma dela não atravessou. Está presa no único lugar onde eu não posso entrar: Elísia."
**ALDREN**: "Então me deixe entrar."
**MORTE**: "Eu não deixo ninguém entrar. Eu apenas busco. Mas você morreu agora há pouco. Ainda há fio em você. Isso é… útil."
**MORTE**: "Posso emprestar-lhe esse fio. Você leva a minha Lanterna e vai buscá-la, reino por reino."
**ALDREN**: "Qual o preço?"
**MORTE**: "Uma vida pela outra. Quando o fio acabar, eu cobro. A sua — ou a dela."
**ALDREN**: "Aceito."
**MORTE**: "Você nem perguntou o que acontece se falhar."
**ALDREN**: "Não me interessa."
**MORTE**: "É por isso que gosto de cavaleiros. E é por isso que raramente lhes desejo boa sorte."
*(Ela toca a mão esquerda dele: sete runas negras surgem, só a primeira é nítida. A Lanterna se acende com uma chama pequena e quente.)*
**MORTE**: "Essa chama é a última da vela que ela deixava na janela. É a única coisa que ainda liga vocês dois. Cuide dela como cuidou da vela."
**MORTE**: "Cada vez que cair, eu gravo uma runa. Sete runas, e cobro o que você carrega. É só justo que você saiba."
*(Silêncio salta para a Lanterna e olha o cavaleiro.)*
**MORTE**: "Ele vai com você. Não fala. Mas ouve."

### 8.4 Vale-Claro, depois
*(Aldren acorda na praça, dias depois. A estaca queimada. Tobias, escondido, se aproxima.)*
**TOBIAS**: "Você tá vivo! Disseram que a Legião tinha levado seu corpo."
**ALDREN**: "Levaram o resto. Onde estão as cinzas dela?"
**TOBIAS**: "O homem do machado levou. Numa urna. Disse que ia pra uma fortaleza, lá no norte."
**TOBIAS** *(estendendo a fita azul)*: "Era dela. Eu guardei. Achei que… você devia guardar agora."
*(Memória 1: A Fita Azul.)*

**PADRE ANSELMO**: "Eu devia ter gritado, cavaleiro. Em vez disso, rezei baixo."
**ALDREN**: "Ainda dá tempo de rezar alto."
**PADRE ANSELMO**: "Para quem?"
**ALDREN**: "Para quem estiver ouvindo."

**HILDA**: "Cavaleiro sem lâmina é só um homem de armadura. Dê cá — e fale menos, que o ferro não gosta de conversa."

**EREMITA BARTOLOMEU** *(junto à Árvore Morta)*: "A sua dama acendia uma vela na janela, não é? Pois não era só vela. Foi isso que a Morte te deu pra levar. Chama de verdade se herda. Toma — queima o que ficar no caminho."
*(Ele ensina a Chama da Vela.)*

### 8.5 Feéria — Aelindra
*(No Trono de Prata. Aelindra desce, luminosa; as flores se abrem quando ela fala.)*
**AELINDRA**: "Você tem o cheiro dela. Curou uma das minhas, uma vez. Disse que era só ofício."
**ALDREN**: "Preciso do Selo de Prata."
**AELINDRA**: "Você precisa de muito mais do que um selo. Precisa deixar de doer."
**AELINDRA**: "Fique. Aqui ninguém envelhece, ninguém chora, ninguém chega tarde. Eu a trarei em sonho todas as noites."
**ALDREN**: "Em sonho."
**AELINDRA**: "Um sonho que nunca acorda é só uma vida mais gentil."
*(Luta, F1–F3. Na F3 o chão vira um sono doce: o jogador resiste mantendo a guarda alta.)*
*(Fim da luta. Aelindra, de joelhos, estende o Selo de Prata… e uma última oferta.)*
**AELINDRA**: "Eu perdi. Agora responda sem pressa: leve o selo, ou fique e esqueça a dor?"
→ **ESCOLHA**: [Levar o Selo] · [Ficar] (**final secreto: "Sono de Feéria"**).

### 8.6 Subterra — Grimbolt
**GRIMBOLT**: "Bem-vindo à Cofre-de-Ouro, cavaleiro! Aqui tudo tem preço — até a sua tristeza. Ainda não achei o valor dela, mas tenho um bom palpite."
**ALDREN**: "Quero o Selo de Ouro."
**GRIMBOLT**: "Querer é de graça. Ter é outro assunto. Berta, querida, mostre a ele o que acontece com quem pede sem pagar."
*(Ao fim, derrotado, sem o golem:)*
**GRIMBOLT**: "Tá bom, tá bom! Fica com o selo! Mas não conte pra ninguém que eu perdi, o meu crédito sai caro!"

### 8.7 Terras Cinzentas — Valerian
*(Ponte dos Juramentos. O cinza cai como neve. Valerian de costas, olhando o rio.)*
**VALERIAN**: "Você traz uma chama que não é sua."
**ALDREN**: "É dela."
**VALERIAN**: "Eu também carreguei uma assim, por mil anos. Não me deixou descansar."
**ALDREN**: "Preciso passar."
**VALERIAN**: "Para onde? Para trazê-la, ou para alcançá-la?"
**ALDREN**: "Não sei a diferença."
**VALERIAN**: "Então é isso que vim testar. Saque, cavaleiro."
*(Duelo espelhado.)*
**VALERIAN** *(ao cair)*: "Eu a amei até esquecer como se faz outra coisa. Amar é soltar, Aldren. Mas só é soltar se você souber o caminho de volta."
*(Entrega a Moeda do Barqueiro e a Luz.)*

### 8.8 Abismo — Belzamor (a audiência)
*(Salão dos Contratos. Uma mesa comprida; uma única cadeira vazia, de frente para Belzamor.)*
**BELZAMOR**: "Sir Aldren! Que honra. Sirvam vinho ao cavaleiro — ele vai recusar, mas o gesto importa."
**ALDREN**: "Onde ela está?"
**BELZAMOR**: "Em lugar seguro. Eu cuido bem do que é meu."
**ALDREN**: "Ela não é sua."
**BELZAMOR**: "Nunca disse que era. Disse *cuido*. Você ouviu *possuo*; é um defeito dos apaixonados."
**BELZAMOR**: "Tenho algo que lhe serve: o Selo de Sangue. Com ele o Portão se abre — e a fortaleza de Gorthak também, onde estão as cinzas."
**ALDREN**: "E o preço?"
**BELZAMOR**: "Nenhum. Não cobro de amigos. Digamos que… temos o mesmo objetivo."
*(Silêncio grasna uma única vez. A Lanterna balança.)*
**ALDREN** *(para si)*: "Isso foi fácil demais."
**BELZAMOR**: "A facilidade é o único luxo que o Inferno ainda oferece."

### 8.9 Fortaleza de Cinzas — a revanche
**GORTHAK**: "Você voltou. Com o cheiro da morte nas costas."
**ALDREN**: "Vim buscar o que é dela."
**GORTHAK**: "Na primeira vez, sua mão tremia. Hoje não treme. Isso é um erro."
*(Luta: F1 machado e fúria; F2 a matilha; F3 Rei-Lobo.)*
**GORTHAK** *(ao cair)*: "Ele disse que você viria… *(ri)* e que o amor é o mais leal dos cães."
*(Aldren recolhe a urna. A Lanterna esquenta.)*

### 8.10 Elísia — Aveline
*(Jardim da Vela: um pequeno quintal à imagem da casa dela, uma janela, uma vela acesa. Aveline está sentada na soleira.)*
**AVELINE**: "Você demorou."
**ALDREN**: "Cheguei tarde. De novo."
**AVELINE**: "Não. Tarde seria agora ser você que me olha de costas."
**ALDREN**: "Vim te levar embora."
**AVELINE**: "Eu sei. Eu queria que você soubesse uma coisa antes: eu não fiquei presa. Eu fiquei *esperando*. Há uma diferença."
**AVELINE**: "Elísia está errada, Aldren. Alguém a trancou por dentro. E eu acho que você sabe quem."
**BELZAMOR** *(surgindo, aplaudindo devagar)*: "Maravilhoso. O reencontro mais caro da minha coleção."
**BELZAMOR**: "Duas chaves, finalmente no mesmo lugar: o coração que nunca se partiu… e o cavaleiro que nunca soube soltar."
**ALDREN**: "Então era isso."
**BELZAMOR**: "Sempre foi isso."
*(Combate final em 3 fases: forma humana · demoníaca · celestial corrompida.)*

### 8.11 A escolha (diante do Portão da Origem)
*(O Portão se abre. Belzamor caído, a luz voltando ao mármore. A urna reluz. Aveline à direita, de pé. A Morte, à esquerda — pela primeira vez entra em Elísia, porque o Portão está aberto.)*
**MORTE**: "O Portão é o que é. Eu apenas cobro."
**MORTE**: "Uma vida pela outra, cavaleiro. Escolha."
→ **ESCOLHA** (as três opções; o selo e a urna são usados em todas):
1. **Deixá-la atravessar** → *A Travessia*
2. **Ocupar o lugar dela** → *A Última Vela*
3. **Usar o Selo de Sangue** → *A Coroa de Cinzas*

## 9. Os finais

### A Travessia (final principal — agridoce)
Aldren segura a mão de Aveline pela última vez. *"Só muda de direção"*, ela diz. O Portão a leva; ao atravessar, a Marca se desfaz da mão dele
(a Morte o libera: *"A dívida foi outra: aprender a soltar."*). Epílogo: Vale-Claro na primavera; Tobias e Anselmo reconstroem a praça;
Aldren acende uma vela na janela de Aveline todas as noites. Se o jogador reuniu as **12 Memórias**, a canção completa toca ao fim, e a vela se acende
sozinha uma vez, ao longe — como resposta.

### A Última Vela (troca — triste e bonito)
*"Uma vida pela outra."* Aldren dá o fio da vida a Aveline e fica no lugar dela. A Morte o conduz ao rio. Epílogo: Aveline desperta em Vale-Claro,
em carne e osso, com um clarão no peito que não sabe explicar; acende todas as noites uma vela na janela. Lá em cima, na fenda do Pico do Alvorecer,
uma chama que não se apaga nunca.

### A Coroa de Cinzas (sombrio)
Aldren usa o Selo de Sangue para tomar o lugar de Belzamor e forçar o Portão: Aveline volta — mas como um espectro de cinzas. Ele se torna o novo Rei
de Cinzas, com a Legião a seus pés. Epílogo: o trono no topo da Fortaleza; Aveline o olha, sem reconhecer o homem que ele se tornou; a vela na janela se apaga
e não acende mais.

### Sono de Feéria (secreto)
Na decisão de Aelindra (§8.5), Aldren escolhe **ficar**. Ele dorme em Feéria, e em sonho vê Aveline todas as noites — felizes, sem pressa. Créditos suaves, sem
fenda dourada no céu de Valdoria. Aparece no Grimório como *"o final em que ninguém chegou tarde — e ninguém chegou."*

## 10. Quadro-resumo: o que cada reino entrega

| Reino | Chefe | Selo | Poder | Arma | Memórias |
|---|---|---|---|---|---|
| Limbo | — (pacto) | — | Passo da Morte | — | — |
| Valdoria | Gorthak (duelo / revanche) | — | Chama da Vela (Eremita) | Juramento (Capitão), Presas (pântano) | 6 |
| Feéria | Aelindra | **Prata** | Geada | Arco de Luar | 2 |
| Subterra | Grimbolt | **Ouro** | Fúria | Martelo Trovejante | 1 |
| Terras Cinzentas | Valerian | — | Luz | Lança do Corvo (Silêncio) | 1 |
| Abismo | Cérbero · Belzamor (audiência) | **Sangue** | — | — | 1 |
| Elísia | Belzamor | — | — | — | 1 |

## 11. Grimório (exemplos de verbetes — o jogador os desbloqueia ao ver/derrotar/ler)

- **A Legião de Cinzas** — *Ordem militar e religiosa que queima o que não entende. Sua bandeira é uma chama cinza em campo preto. Dizem que seu general vendeu algo que não recuperará.*
- **A Marca da Morte** — *Sete runas negras na mão esquerda de Aldren. Não pesam; lembram.*
- **Silêncio** — *Corvo de A Morte. Quem já o ouviu grasnar costuma não contar a ninguém.*
- **Feéria** — *Onde o tempo parou por educação. Ninguém envelhece; ninguém aprende. Dizem que é bonito demais para ser bom.*
- **Cofre-de-Ouro** — *Cidade duende. Tudo tem preço, até o troco. A frase "é só um empréstimo" nunca foi dita ali sem rir.*
- **O Portão da Origem** — *Onde as almas nascem e retornam. Está trancado por dentro.*

## 12. Notas para quem escrever cenas e textos

- Falas curtas e concretas; evitar clichês de fantasia ("destino", "profecia") e explicações demais. Deixar espaço para o silêncio.
- Cada personagem tem uma marca de fala: **Aldren** (frases curtas, respeito), **Aveline** (ironia afetuosa), **A Morte** (cortesia cansada), **Belzamor** (elegância e meias-verdades), **Grimbolt** (comércio e exagero), **Aelindra** (doçura que pesa), **Valerian** (poucas palavras, de uma só vez).
- Termos fixos: *Cinzas, Velas, Lanterna, Marca da Morte, Memórias de Aveline, Selo de Prata/Ouro/Sangue, Portão da Origem, Elísia, Terras Cinzentas, Abismo, Feéria, Subterra, Valdoria, Legião de Cinzas, A Morte, Silêncio.*
- **Texto de interface e de fala em pt-BR** (acentuação correta); sem gírias que envelheçam rápido.
- Toda cena precisa ser **pulável** e ter legenda; falas importantes podem ter um "som de voz" procedural (timbre/ritmo por personagem) sem áudio gravado.
