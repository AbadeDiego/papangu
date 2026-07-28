# Papangu — protótipo jogável

Protótipo single-player do modo Papangu: escolha sua máscara numa galeria
de opções prontas e sobreviva 5 minutos dançando no meio do bloco,
misturando-se à multidão, arriscando peraltagens e fugindo da suspeita de
dois caçadores com IA própria.

## Rodar localmente

```bash
npm install
npm start
```

Acesse http://localhost:3000

## Deploy no Coolify (Hostinger)

1. Suba esta pasta inteira para um repositório Git (GitHub/GitLab) —
   o Coolify puxa o deploy a partir de um repositório, não de upload direto de zip.
2. No Coolify: **New Resource → Application → Public/Private Repository**.
3. Aponte para o repositório e a branch.
4. Build Pack: escolha **Dockerfile** (o Coolify detecta o `Dockerfile` na raiz automaticamente).
5. Porta exposta: **3000** (já configurada no Dockerfile e no docker-compose).
6. Não é necessário configurar variáveis de ambiente — `PORT` já tem valor padrão 3000.
7. Clique em **Deploy**. O Coolify builda a imagem e sobe o container.
8. Configure o domínio/subdomínio na aba **Domains** do recurso, dentro do Coolify.

Alternativa sem Git: o Coolify também aceita "Dockerfile" ou "Docker Compose"
como fonte apontando para um repositório privado que você mesmo hospeda — mas
o caminho mais simples continua sendo subir esta pasta para o GitHub (pode
ser um repositório privado) e conectar o Coolify a ele.

## O que é este protótipo (e o que não é)

Isto é um **protótipo single-player contra bots**, pensado para validar a
sensação do modo Papangu (escolher máscara, esconder-se dançando, suspeita,
peraltagem) com o menor custo possível — exatamente o primeiro passo que
faz sentido mostrar numa proposta de edital ou para um estúdio parceiro.

Não inclui: multiplayer real (salas, sincronização entre jogadores),
persistência de contas, backend de partidas. Isso é outro projeto, de
outra escala, a ser construído depois que o conceito estiver validado.

## Direção de arte (v2)

A paleta e a HUD foram atualizadas a partir de referências visuais fornecidas:
luz dourada de rua ensolarada, prédios coloniais coloridos ao fundo, confete
espalhado no chão, máscaras com fitas/franjas balançando, e uma interface com
relógio circular, ícones de máscara (peraltagens) e disco de suspeita em
forma de rosto — em vez das barras genéricas da primeira versão.

## Trilha de fundo integrada (v11)

- **Música em loop**: a trilha enviada pelo usuário (`bloco.mp3`, ~49s) toca
  em loop durante a partida, com **fade-in ao começar e fade-out ao
  terminar/pausar**, em volume de fundo (40%).
- **Controle de música**: botão de mudo no HUD (canto inferior esquerdo) e
  tecla `M`. A música pausa junto com o jogo (Esc) e retoma ao voltar.
- **Autoplay**: como navegadores bloqueiam áudio até o primeiro gesto do
  usuário, a trilha destrava automaticamente no primeiro clique/tecla.

Observação: cabe a quem publica o jogo garantir os direitos de uso da
faixa. O suporte técnico está pronto para qualquer trilha em
`assets/audio/bloco.mp3`.

## Cenário de arte e HUD amadeirada (v10)

Integração das outras duas pranchas (tiles/cenários e UI/VFX).

- **Fundos panorâmicos de arte**: as 3 faixas de cenário da prancha de
  tiles (rua diurna, sertão, praça noturna) viram o horizonte pintado ao
  fundo da rua, com leve parallax, mapeadas por tipo de trecho — rua e
  esquina usam a rua diurna, a praça usa o sertão de dia e a praça noturna
  no aperto final (após ~4 min). Quando o fundo de arte está ativo, os
  prédios vetoriais dão lugar a ele; o calçamento, as serpentinas, a
  multidão e os adereços seguem por cima.
- **HUD amadeirada**: os painéis do HUD (ousadia, objetivos de peraltagem,
  barra de trecho, badge de passo, toast de eventos) ganharam moldura de
  madeira com borda dourada, no estilo da prancha de UI — capturando aquele
  visual de couro/madeira entalhada sem precisar recortar cada peça.

### Nota honesta sobre esta etapa
Foquei no que dá mais retorno visual com menor risco: os 3 fundos (recorte
limpo, impacto grande) e a moldura de HUD via CSS (captura o estilo da
prancha). Os ~25 ícones e os props soltos da prancha de UI **não** foram
recortados um a um — são dezenas de elementos minúsculos numa prancha sem
grade regular, e o recorte manual traria risco de peças tortas para um
ganho pequeno. Os ícones atuais do HUD (relógio, disco de suspeita, etc.)
seguem desenhados em vetor, agora dentro das molduras amadeiradas. Se você
quiser, numa próxima etapa dá para recortar ícones específicos sob demanda.

## Jogabilidade, animação e tela inicial (v9)

- **Correção do "E" (peraltagem)**: as condições de ativação estavam
  apertadas demais (exigiam o jogador a ~60px do caçador), o que deixava a
  ação quase sempre indisponível. Foram afrouxadas e simplificadas — em
  teste automatizado, a disponibilidade subiu de ~16% para ~85% do tempo, e
  todos os tipos de peraltagem passaram a aparecer.
- **Animação real do jogador**: o jogador agora usa o sprite sheet pintado
  (idle, caminhada, corrida, pulo e ação), com máquina de estados que troca
  de animação conforme o movimento. A multidão segue com as figuras
  pintadas em balanço, agora mais expressivo (gingado, passo lateral,
  sobe-desce).
- **Novos controles**: `Shift` corre, `K` pula (além de WASD mover, Espaço
  entrar/sair do passo, E peraltagem, Esc pausar).
- **Tela inicial redesenhada** no estilo da referência: fundo noturno roxo,
  figuras de papangu nas laterais, título grande com sombra colorida
  deslocada, subtítulo e botões.
- **Galeria de máscaras em 3 linhas** (6 colunas × 3 linhas para as 18
  máscaras; 3 colunas no celular).
- **Gancho de música de fundo**: o jogo detecta e toca em loop um arquivo
  em `assets/audio/bloco.mp3`, se existir, com volume baixo, começando e
  parando junto com a partida. Nenhuma faixa é embutida — ver a observação
  sobre direitos autorais abaixo.

### Sobre a música (importante)
O repertório tocado por blocos como os Papangus de Bezerros é protegido por
direito autoral e **não pode ser embutido sem licenciamento**. O jogo já
tem o suporte pronto: basta colocar uma trilha LIVRE ou LICENCIADA (música
original encomendada, faixa Creative Commons, ou autorização da própria
agremiação) em `assets/audio/bloco.mp3`. Veja `assets/audio/LEIA-ME.txt`.

## Arte real integrada: máscaras e multidão pintadas (v8)

Integração dos assets de arte fornecidos pelo usuário (pranchas geradas por
IA, recortadas com alpha). Substitui parte do desenho vetorial por imagens
pintadas de verdade, mantendo o vetor como fallback automático caso os
arquivos não carreguem.

- **Galeria de seleção**: as 8 máscaras procedurais deram lugar às **18
  máscaras de madeira entalhada** recortadas do elenco (`assets/masks/`).
  Cada carta agora exibe a arte real; se a imagem falhar, cai no desenho
  procedural antigo.
- **Multidão pintada**: os figurantes, o jogador e os caçadores agora podem
  ser desenhados com **8 figuras de carnaval distintas** (`assets/crowd/`),
  recortadas do elenco, distribuídas entre os personagens para dar variação
  real — o jogador e os caçadores usam as mesmas figuras da multidão, então
  continuam indistinguíveis por aparência (a mecânica de disfarce se
  mantém). A "dança" das figuras é um balanço procedural (oscilação, sobe-
  desce e leve respiração) sobre a imagem estática, com cada personagem em
  fase diferente.
- **Pipeline de recorte**: os assets foram fatiados por detecção automática
  de ilhas de conteúdo (componentes conexos no canal alpha), com pivô
  alinhado aos pés e normalização de altura, e reduzidos a tamanhos
  gerenciáveis (~1,2 MB no total).

### Limitações honestas desta etapa
- As figuras da multidão são **imagens estáticas com balanço**, não
  animação quadro-a-quadro. Lê bem como bloco dançante, mas não é deformação
  real de membros. Um sprite sheet de caminhada existe (`papangu_sprite_
  sheet_alpha`, de perfil) e pode ser usado no futuro para o jogador, mas
  misturaria vista-de-perfil com vista-de-frente na multidão, então ficou
  de fora por ora.
- Os caçadores compartilham o mesmo conjunto de 8 figuras da multidão — de
  propósito, para não se destacarem. A "revelação" deles continua sendo por
  contorno temporário, não por aparência fixa.
- Cenário, HUD e efeitos ainda usam o desenho vetorial; os tiles/UI/VFX das
  outras pranchas são a próxima etapa natural de integração.

## Nova identidade visual (v7)

Atualização baseada em referências de imagem fornecidas pelo usuário (traje
entalhado tradicional, capas floridas, chapéus variados). Das referências,
segui a linha "carnaval de rua caloroso" (rosto expressivo, cores ricas) e
evitei deliberadamente a variante de máscara com olhos vazios/estampa de
cruzes de uma das referências, por ficar perto demais de estética de terror
— algo que o próprio documento de design já havia pedido pra evitar.

- **Rosto da máscara redesenhado**: sobrancelhas, bochechas coradas, brilho
  no olho, bigode opcional e boca — no lugar do rosto quase abstrato de
  antes (só 2 pontos e uma linha).
- **4 chapéus procedurais** (cone com pompom, aba larga, boina, feltro),
  sorteados para figurantes, caçadores e jogador — reforça a variedade de
  silhueta que as referências mostravam.
- **Túnica mais larga e estampada**, no lugar da camisa justa — lida mais
  como as capas floridas de referência, mantendo as pernas visíveis para
  não perder a leitura da dança.
- **Novo padrão de máscara "floral"** (pétalas), além dos 4 já existentes.
- **Paleta enriquecida** com verde-floresta e roxo mais profundos em fitas,
  destaques de máscara e chapéus.

## Reformulação de furtividade, IA e pontuação (v6)

Esta rodada reconstruiu a Fase 2 (jogo) quase inteira a partir de uma
especificação de design detalhada, mantendo a Fase 1 (escolha de máscara)
intocada. Resumo do que mudou — a lista completa de mecânicas, arquivos,
controles e limitações está no relatório de entrega enviado junto com esta
versão:

- **Suspeita deixou de ser só do jogador.** Agora todo mundo no bloco —
  jogador e figurantes — carrega o próprio nível de suspeita, calculado a
  partir do que os caçadores conseguem efetivamente enxergar (alcance,
  ângulo de visão e obstrução pela multidão).
- **Caçadores ganharam uma máquina de estados de verdade**: patrulhar,
  observar, selecionar suspeito, seguir, preparar acusação, acusar, reagir
  ao erro, ficar exposto e retomar a busca — incluindo erros plausíveis e
  memória de suspeitos antigos.
- **Entrar no passo** (Espaço) sincroniza o jogador a um grupo próximo,
  reduzindo a suspeita ao custo de menos liberdade de movimento e da
  peraltagem bloqueada.
- **Peraltagens contextuais** (2 a 3 sorteadas por partida, de 6
  implementadas) com condição própria de ativação, animação curta e
  retornos decrescentes por repetição.
- **Ousadia em risco vs. confirmada**, com confirmação automática nos
  pontos de checkpoint do percurso.
- **Percurso em 8 trechos** (rua, rua estreita, esquina, praça) cobrindo
  os 5 minutos da partida, com 5 eventos transientes sorteáveis (novos
  mascarados, confete, mudança de batida, divisão do bloco, parada
  repentina).
- **Caçadores agora se misturam visualmente ao bloco** (mesmo sistema de
  máscaras/roupas dos figurantes), só ficando temporariamente destacados
  por um contorno quando preparando/acusando/expostos.
- Bandeirinhas de festa junina viraram **serpentinas onduladas e faixas de
  tecido** de Carnaval de rua.
- Círculo permanente ao redor do jogador virou um **marcador discreto**.
- Tela de resultados expandida (estrelas, multiplicador, peraltagens,
  acusações evitadas, tempo no passo, suspeita crítica) e arquitetura de
  3 níveis de dificuldade pronta no código (só "normal" ativo).

## Escolha de máscara em vez de pintura livre (v5)

A pintura livre foi removida. No lugar, uma **galeria com 8 máscaras prontas**
— cada uma combinando um dos 4 formatos (teardrop com coroa de espinhos,
orelhas de gato, blocão geométrico, oval alongado) com uma cor de destaque e
um padrão pintado, com nomes temáticos (Coroa de Ouro, Chama Rosa, Gato
Preto, Gato Pintado, Bloco Azul, Fogo no Bloco, Careta Roxa, Bigode
Dourado). O jogador toca pra escolher e confirma em "Entrar no bloco"; a
escolha vale a rodada toda e pode ser trocada depois em "Trocar de máscara".

Isso também simplificou o código: a máscara do jogador passou a usar o
mesmo sistema procedural dos figurantes do bloco (`drawProceduralMask`,
agora recebendo o contexto de desenho como parâmetro, reutilizável tanto no
jogo quanto nas miniaturas da galeria), eliminando toda a dependência de
`Image`/`toDataURL` que a pintura livre exigia.

## Rua reforçada — quinta rodada (v5)

- **Telhados variados**: além do plano com beiral, ~26% dos prédios agora
  tem telhado triangular e ~16% parapeito escalonado.
- **Torre de igreja**: um prédio da rua, sorteado a cada rodada, vira uma
  torre com telhadinho piramidal, sineira e cruz — um marco visual único.
- **Venezianas de madeira** em boa parte das janelas.
- **Segundo varal, com lâmpadas coloridas acesas** (brilho quente,
  balançando em curva realista), além das bandeirinhas already existentes.
- **Dois adereços novos**: barraca com toldo listrado, e pilha de caixotes
  de feira com frutas — reforçando o clima de mercado de rua.

## Direção de arte (v4)

Quarta rodada de polimento, focada no que ainda lia como "vetor plano":

- **Máscaras do bloco deixaram de ser todas iguais.** Cada figurante agora
  sorteia um entre quatro formatos (teardrop com coroa de espinhos, orelhas
  de gato, blocão geométrico, oval alongado) e um entre quatro padrões
  pintados (bipartido, faixa, pontos, bigodes de gato), cada um com sua cor
  de destaque. A multidão agora lê como multidão, não como cópia repetida.
- **Volume e luz** — tronco e máscaras (do bloco e do jogador) ganharam
  gradiente de luz/sombra em vez de cor chapada, e a máscara pintada pelo
  jogador recebeu um verniz sutil de brilho por cima, sem lavar as cores que
  ele escolheu.
- **Sombra dos prédios na rua** — fachadas agora projetam sombra comprida
  sobre o calçamento, reforçando a luz baixa e dourada do fim de tarde.
- **Leve paralaxe** — o fundo (prédios + bandeirinhas) se desloca
  discretamente conforme o jogador anda, dando profundidade sem precisar de
  câmera com scroll de verdade.
- **Confete no ar** — além do confete parado no chão, agora há confete
  caindo devagar e girando, atravessando a cena.
- **Tela de pintura da máscara** ganhou sombra projetada, gradiente de
  entalhe nas bordas e veio de madeira sutil — a base agora parece madeira
  entalhada, não um vetor liso, e a textura aparece por baixo do que o
  jogador ainda não pintou.

## Direção de arte (v3)

O boneco deixou de ser um blob com máscara em cima e passou a ser uma figura
humana de verdade: pernas com passada animada (que muda entre caminhar e
dançar), sandálias, calça, braços que balançam e se erguem no ritmo da dança,
tronco com estampa leve, pescoço e variação de tom de pele entre os
figurantes. Os caçadores ganharam o mesmo tratamento, com manto escuro e
capuz, e passada de caminhada mais contida.

A rua também ficou mais rica: prédios com portas arqueadas, sacadas com
grade de ferro e beiral com sombra de contato; bandeirinhas de festa
balançando entre as fachadas; calçamento com pedras de tom levemente
variável em vez de uma grade genérica; e adereços estáticos (poste, vaso de
planta, barril) espalhados pela cena.

Vale registrar uma diferença honesta: as referências são concept art gerado
por IA (arte-conceito 3D fotorrealista), enquanto este protótipo é 2D em
canvas. O objetivo aqui foi aproximar paleta, composição e linguagem de
interface do que essas referências mostram — não simular um render 3D dentro
do navegador.

## Estrutura

```
papangu/
├── Dockerfile
├── docker-compose.yml
├── package.json
├── server.js          # servidor Express estático
└── public/
    ├── index.html
    ├── style.css
    └── game.js         # toda a lógica do jogo
```
