# Living Map 3D / Lantern Street – anotações do projeto

Leia isto antes de mexer no jogo. O resto do repositório (scripts do NovelAI, app de desktop) está no `README.md`.
Atualize este arquivo quando algo aqui mudar: decisões novas, pendências resolvidas, problemas descobertos.

**O que é:** janela de jogo em Godot 4.5.1 (`godot/`) ligada ao NovelAI. Uma rua com casas e salas; de dia a protagonista trabalha e
convive, à noite resgata gente nos telhados com parkour. O jogo dá os fatos; quem escreve a história é a IA.

**Lantern Street 2D (`godot2d/`):** teste à parte, a mesma rua vista de cima. Não mexe no jogo 3D; o que vale para ele está no fim deste arquivo.

## Como trabalhar com o usuário
- Responder em português. A interface do jogo é em inglês.
- Se ele pergunta ou avisa que vai pedir algo, responder primeiro e só executar quando ele pedir.
- Qualidade importa mais que economia. Ele dá as ideias, a execução é nossa.
- Toda versão publicada: mandar o link direto do zip e uma prévia tirada do jogo.
- Meshy: dizer quantos créditos vai custar antes de gerar.

## Decisões a respeitar
- A IA cria o contexto da história: mandar fatos, não frases prontas. O jogo não julga se um resgate deu certo e não mostra pontos.
- Objetos, paredes, chão e letreiros em estilo desenhado de anime. **Os NPCs não**: usam os modelos de meia-idade do usuário.
- Todos os NPCs são homens.
- Modelos do Meshy, `.vrm`, pacotes AnimPic e gravações de som ficam só no PC dele. **Este repositório é público: nunca enviar.** Exceção: sons CC0, em `godot/sfx` (0.41).
- Parkour: poucas teclas, sem stamina, sem dano de queda; toda borda sólida é agarrável; rotas sinalizadas só por pistas discretas.
- Relações (0.37+): pertencem à HISTÓRIA (raiz dada pelo script), não ao nome dela. Uma conversa = E até ela se afastar (6 m), mudar de lugar, falar com outro ou 90 s sem turno; julgada uma vez.
  Nível só sobe por cena de virada, só cai por algo grave; sem números nem barras na tela; nunca "juntos" sem escolha do jogador. Nada no jogo espera por uma resposta do script.
  Antes de uma cena de virada, a entrada ligada do Lorebook avisa (com a etapa seguinte do segredo) até a conversa ser julgada: é ela que chega a quem escreve a cena.
- Quem escreve a cena só lê o Lorebook, não o turno: o que acabou de acontecer entre os dois ("Right now: …", `Dates.line`) entra na entrada ligada ANTES do turno (`Bonds.hold`, espera no máximo 5 s) e sai depois.
- Encontros (0.38): tecla F ao lado de alguém. Se ELE aceita, quem diz é a história (`decide`); por ela só o jogador responde. Bilhete sem IA mostra só fatos, nunca palavras inventadas dele.
  Um encontro é uma conversa só (`kind: date`), julgada no fim. Lugar novo para dois: uma linha em `DO` (`dates.gd`) com o id do E do lugar.
- Traços (0.39): só crescem, no máximo 3 por dia cada, passos em `WORDS`; só a Coragem abre algo: golpes de luta (0.42). Vão ao Lorebook na entrada "<Nome> – known for" (pedido `known`, Living World 1.12+).
- Favores (0.39): confiança 3+, no máximo um por dia por homem, descansam se ele está ocupado ou 3 dias depois de algo grave. Nunca necessários.
- Quem pede socorro (0.40.2): sempre alguém da cidade (`Known.pick_caller`), nunca um desconhecido inventado, para não encher o livro de pessoas dela. Não é quem está perto dela, nem um dos 6 últimos, nem o Daigo (é ele quem avisa).
  Os desconhecidos de histórias antigas ficam como estão. Nos turnos de trabalho o jogo ainda inventa clientes.
- Lutas (0.40; desenho em `tools/dev/fight.md`): só socos e chutes, sem sangue, ninguém cai do telhado por causa delas. Só com alguém ameaçado (`threatened`, ~1 em 3 chamados, nunca o primeiro)
  ou com o boneco no telhado da casa dela. Desde a 0.42: grupos de até 3, gigante e rápido, conversar antes (E; a história diz se eles cedem), fugir com a pessoa pelo alçapão, golpes novos por passo da Coragem.
  Branco = dá para aparar, vermelho = só esquivar (Espaço + direção, nunca Q). A história ouve **um** turno, no fim. Perder leva 20% do dinheiro (¥1.000–5.000).
- Ligação com a história (0.39.1): o NovelAI só deixa um script continuar a história **3 vezes** até alguém usar um botão dele. Por isso o Living World só escreve a ação (`cont`) e
  a ponte aperta o **▶ Continue story** do Story Illustrator, uma vez por ação do jogador e nunca sozinha. Uma ação por vez (`turn` na ponte; o jogo ouve `busy` e `stalled`).
  Texto novo é achado pelo conteúdo (`story_text.gd`), nunca pelo tamanho: o NovelAI tira o começo de histórias longas da página.
- Conexão (0.42.1, ponte 1.6): com o jogo por cima do navegador, a aba fica "escondida" e o navegador atrasa os relógios dela (1 s; depois de 5 min, 1 vez por minuto). Por isso, escondida, a ponte pede `hold`: o jogo segura cada resposta 125 ms e a chegada dela começa a rodada seguinte.
  Só se diz que a página sumiu depois de 12 s de silêncio (75 s se a aba está escondida ou a ponte é antiga). Os textos do alto da tela passam por `_say_at_top`.
- Menu e jogos salvos (0.40.1): dias, dinheiro, resgates e telhados pertencem à HISTÓRIA aberta no NovelAI, como as relações (`saves.gd`, `part`/`keep`; antes iam pelo nome dela).
  Coisa nova que se guarda: pôr em `KINDS`, `snap` e `_put_in`. O texto do NovelAI nunca é tocado; ao carregar, as entradas do Lorebook são reescritas sozinhas.
  Carregar ou começar de novo guarda antes o que havia ("before"); toda manhã salva sozinho ("auto"); 3 de cada por história. Jogo de outra história só se carrega com o NovelAI desligado.
- Entrar e sair de um lugar (0.42.1) **não** vai para a história: ela inventava o que a protagonista foi fazer lá. O lugar vai com a primeira coisa feita lá dentro (`came()` em `main.gd`; numa linha digitada, "(in <lugar>)").
- Envios (0.40.2): escalar, subir a um telhado e cair **não** vão para a história (poluía). Um envio por vez e 5 s de intervalo depois que a história termina (`GAP`, `busy()`, `too_soon()` em `main.gd`);
  o que o jogo manda sozinho espera na fila; E logo depois de atender um cliente não abre conversa. Nova ação que envia: passar por `too_soon()`. Nos testes o intervalo é 0 (`{gap: 5}` liga).
- Sons (0.41): mundo discreto, batalha exagerada. O que soa onde está em `sound_map.gd` (pisos, salas, objetos, portas, o som de cada E); `sound.gd` toca. Arquivos: `tools/sounds/make.py <fontes> <pasta particular>`:
  CC0 → `godot/sfx/*.ogg` (publicado); Sonniss GDC 2026 → só `D:\modelos_vroid\sounds` (a licença proíbe repassar), com o mesmo nome, no lugar do livre. As fontes estão em `D:\modelos_vroid\sounds_originais`.
  Ninguém ouviu os sons aqui: o ouvido é o do usuário. Ele marca em Esc → Sound; **ler `D:\modelos_vroid\sounds\marcas.txt`** antes de mexer. `REC=<pasta> tools/tests/run.sh gsound` grava o que sai, para medir.
  Som novo: nome em `GROUPS` + arquivo; trilha de fundo não (ele lê enquanto joga); a voz dela é escolha dele (0 = muda).
- Texto (Living World 1.15, 25/12/2026): ele achou descritivo demais ("escrito como um livro") e escolheu o **equilibrado**: diálogo na frente, um pouco de narração. A tela já mostra a rua, a chuva e os rostos; o texto dá o resto.
  A linha que abre cada cena (`fightLine`) é curta, sem clima, luz, cheiro nem voz; a outra pessoa pode falar primeiro (nunca a protagonista, nunca numa cena de virada). Quem continua imita essa linha. O estilo da continuação vai no Author's Note, colado por ele: `tools/dev/style.md`.
- Percursos sem medalhas e sem contar nada à história.
- Trabalho (0.43): sem emprego fixo. Toda manhã, menos domingo, ela escolhe um dos quatro lugares (E no balcão, sem turno para a história); um turno por dia; faltar não existe mais.
  Terminar ensina (`gives` em `JOBS` de `work.gd`): bar = charme, ramen = coragem, lavanderia = empatia, mercado = um pouco dos três. 2 com todos atendidos, 1 com metade, 0 se sair no meio; cartão no fim, em palavras (`Traits.worked`).
- Turno de trabalho: 5–6 clientes sorteados com pedidos (4 se começar tarde); vira **um** turno da história, no fim, com fatos. Cliente não tem fala pronta: o cartão só diz o que ele quer.

## Arquivos (`godot/`)
| Assunto | Arquivos |
|---|---|
| Movimento, câmera, HUD, argumentos de teste, aviso de versão | `main.gd` |
| Ligação com o navegador (porta 47811); o que há de novo no texto da história | `bridge.gd`, `nai-godot-bridge.user.js` na raiz; `story_text.gd` |
| Corpos e animações | `figure.gd` (boneco simples), `vrm_figure.gd` (.vrm e .glb) |
| Relógio, trabalho e dinheiro, memória das pessoas, NPCs andando | `day.gd`, `work.gd`, `known.gd`, `roam.gd` |
| Relações: confiança e sentimento por pessoa, conversas julgadas pela IA, cenas de virada, segredos, Lorebook (protocolo em `tools/dev/bonds.md`) | `bonds.gd` |
| Livro das pessoas (K) e o balão de pensamento sobre quem tem algo a dizer | `bond_view.gd` |
| O que dizem dela (charme, coragem, empatia; em palavras) | `traits.gd` |
| Favores dos oito amigos próximos; o táxi do Hugo | `favours.gd` (o texto do K em `KNOWN`) |
| Encontros, presentes, namoro: convite, bilhete, cenas a dois, o par que anda junto (id `date`) | `dates.gd`, desenho em `date_board.gd`, caminhos em `walker.gd` |
| Lutas: quem vem, a conversa antes, a fuga pelo alçapão, quem volta, como se conta | `gang.gd` |
| Lutas: regras, golpes dela, os adversários (lista `foes`, um dicionário por tipo em `TYPES`), o boneco de treino, derrota | `fight.gd` |
| Clarões, borda escura, as frases do boneco; poses por código | `fight_view.gd`, `fight_pose.gd` |
| Pedidos dos clientes no turno (os quatro trabalhos são dados em `JOBS`), marcas e cartões na tela | `orders.gd`, `order_board.gd` |
| Menu (título e Esc; o jogo fica em pausa, a ponte não), jogos salvos | `menu.gd`, `saves.gd`; o título em `tools/signs/title.py` |
| Resgates, percursos | `rescue.gd`, `course.gd` |
| Cidade: planta e pessoas, casas, objetos da rua, salas | `city.gd`, `town.gd`, `street.gd`, `interiors.gd` |
| Móveis de caixas, props do Blender, água | `kit.gd`, `anime_props.gd`, `water.gd` |
| Superfícies desenhadas | `*.gdshader`, `*.gdshaderinc` |
| Modelos do usuário | `assets.gd` |
| Som: motor; pisos, salas, objetos e a lista de todos os sons | `sound.gd`; `sound_map.gd` |

- Props: `tools/props/lotN.py` (Blender por script, `anime.py` e `kit.py` são a base) → `tools/props/out/*.glb` → copiar para `godot/props/`.
- Letreiros, pôsteres e portas: `tools/signs/` → `godot/signs/`. `shop_art.py` precisa da fonte Fredoka (npm `@fontsource/fredoka`) instalada como "FredokaBold".
- Turnos: os lugares de trabalho e dos clientes vêm de `_mark(…)` em `interiors.gd` (`washer.N`, `fold`, `cust.N`, `seat.N`, `dish.N`, `pass`…); mudou um móvel, mude a marca.
  Os clientes (`customer.0`, `customer.1`…) acham o caminho sozinhos em volta do que é sólido; `gwork` acusa lugar sem caminho desde a porta.
- No Blender a frente é −y, que vira +z no Godot. As salas ficam em x 300 + 60·i, z 420.
- Animações de luta: nos arquivos `.glb`, com nome `Fight_…` (tabela em `tools/dev/fight.md`); `vrm_figure.gd` as guarda à parte e mede o momento do contato na própria animação. Sem elas valem as poses de `fight_pose.gd`.
  O adversário usa `npc/thug_<casual|floral|notie|khaki|suit>.glb`, depois o modelo comum, depois o boneco simples. A plataforma do boneco é `Street.DECK`.
- `Kit.solid` só vale antes de `_k.commit`.
- Limites de texto por turno: 260 (event) e 900 (about), em `nai-living-map.user.js` e `living-world.novelai-script.ts`.

## Preparar e testar (Linux)
```
tools/dev/setup.sh                      # baixa o Godot e importa o projeto; imprime o export GODOT=…
tools/dev/shot.sh /tmp/a.png --zone=mart --pos=6,7.4 --look=0,0.45,4.5 --mood=day     # foto rápida
DRIVER=vulkan tools/dev/shot.sh …       # foto com as cores do PC do usuário (--wait=6; ~2 min por foto; precisa do pacote mesa-vulkan-drivers)
tools/tests/run.sh [suite…]             # joga por script com um NovelAI simulado; tudo leva perto de uma hora
```
- `node tools/tests/lwbond.js` e `bondbridge.js`: o lado do NovelAI das relações (sem Godot; ~3 min cada).
- Suítes: `gturn` (39; o limite de 3 continuações, página que perde o começo, scripts de verdade) `gnative` (64) `gpk` (56) `gresc` (37) `gcourse` (34) `gday` (29) `gwork` (67) `gknown` (19) `groam` (15) `gbond` (71; fala com um script simulado e, no fim, pela ponte real) `gbondfull` (31; uma noite com os scripts de verdade do NovelAI, reinício do jogo e troca de história) `gdate` (59) `gdate2` (29) `gdatefull` (28; com os scripts de verdade) `gtrait` (51) `gfight` (202; sete partes jogadas dentro do jogo por `fight_play.gd`, com teclas e mouse de verdade, e a ponte) `gride` (6; o táxi do Hugo com a tela escurecendo de verdade) `gpace` (20; o intervalo entre envios, a conversa no telhado; sem navegador) `gsound` (19; pisos, salas, luta, a página de som; `OWNSND=<pasta>` com os do usuário) `gsave` (42; menu, salvar, carregar, jogo novo, duas histórias, reinício; sem navegador, menos de 2 min). Fora da lista padrão, com `ONLY=places`, `rough` ou `walk`: `gdateplay` (os 16 lugares, teclas apressadas, uma noite a pé em tempo real). Rode **uma por vez** (mesma porta).
- Mexeu na rua ou nas salas: `$GODOT --headless --path godot -s $PWD/tools/props/audit.gd -- --native`, depois `python3 tools/props/audit.py`
  (e `audit_rooms.gd` / `audit_rooms.py`). Mostram o que se atravessa, bloqueia passagem ou máquina, e quem está dentro de móvel.
- Os outros argumentos de teste (`--phase`, `--job=laundry,3` (três passos feitos sozinhos) com `--orders=fold,stain` e `--rush=4`, `--rescue`, `--course`, `--walkto`, `--learn=bar[,half]` (o cartão do fim do turno), `--gone=1|never` (sem a página), `--traits=start|middle|full|step` (com `--list=@me`), `--slip`, `--menu=title|pause|save|load|new|sound`, `--fight=start|white|straight|red|edge|dazed|hit|kick|tired|win|lose|far[,telhado]` (os da 0.42 em `fight.md`) ou `train` / `teach,0…4`, `--bonds=demo` com `--list=hugo` ou `--date=menu|give|shop|note,1|ask|on,hugo,ramen.order,sit`…) estão em `_ready()` de `main.gd`.

## Publicar
1. Commit; `git fetch`; `git merge origin/main`, mantendo o que veio de outra sessão.
2. Subir a versão em **dois lugares**: `config/version` em `godot/project.godot` e `VERSION` em `godot/bridge.gd` (número seguinte ao de `origin/main`).
3. Acrescentar a novidade em `godot/extras/README.txt`, testar com tudo junto e conferir uma foto.
4. `git push origin HEAD:main`, nunca com `--force`. Recusado: voltar ao passo 1 com número novo.
5. Todo push na `main` que mexe em `godot/` gera a release `godot-v<versão>` em cerca de 2 minutos; repetir o número troca o zip antigo. Zip:
   `https://github.com/pedromartins175/novelai-illustration-renderer/releases/download/godot-v<versão>/LivingMap3D-Windows-<versão>.zip`

## Trabalho em paralelo (agentes)
Um chat coordena; cada agente trabalha na sua cópia (git worktree) e **só o coordenador junta e publica**.
- Modelagem: `tools/props`, `tools/signs`, `godot/props`, `godot/signs`, `interiors.gd`, `street.gd`, `anime_props.gd`, `water.gd`.
- Jogo: `main.gd` e os demais `.gd`, scripts do navegador.
- Revisão: joga a versão junta e procura defeitos, sem ter participado dela.
- `tools/tests/run.sh` usa uma porta só: para testar ao mesmo tempo que outro agente, `tools/tests/alone.sh <pasta dos logs> [suíte…]` (rede, processos e saves separados).

## Pendências
**Abaixo do ideal:** uniforme do policial parece terno; roupa do zelador do santuário parece comum (depende de uma imagem nova que o usuário gera no Meshy).

**Interiores ainda simples:** ramen, fliperama e o bar (só o neon é novo). Casa, mercado, clínica, posto policial, lavanderia, karaokê e casa de banho já foram refeitos.

**Conferir quando ele jogar:** se o turno dura mesmo 3–4 minutos; se os braços carregando o cesto ficam bem com os modelos dele (`.vrm`/`.glb`).

**Conferir quando ele jogar (0.39.1):** se o clique da ponte no ▶ Continue story conta mesmo como uso do script no NovelAI real; se a cota do Living World (2.048 tokens, só volta com uso de um botão dele ou geração manual) acaba no meio do jogo.
**Ainda na ligação:** o jogo manda cada ação uma vez só (resposta perdida = o jogo avisa em 14 s, mas não repete); sem cota, os fatos não vão junto.

**Conferir quando ele jogar (0.37–0.39):** se a IA julga as conversas de modo justo; quantas cenas de virada dão certo; o ritmo dos níveis e dos atributos; com que frequência ele convida; o violão do Noel (som sintético, sem gravação ainda).

**Conferir quando ele jogar (0.40):** se o soco parece imediato; se os avisos (0,45–0,7 s) dão tempo; se uma luta de 10 a 20 s é curta ou longa demais, e difícil na medida (nos robôs de teste: só clicar perde, um jogador razoável ganha ~80%); se a câmera abre o bastante. 

**Conferir quando ele jogar (0.42):** se três ao mesmo tempo dá para ler na tela; se a investida do gigante é justa; se os 7 s antes da luta não cansam; com que frequência a IA deixa a conversa funcionar; se levar a pessoa ao alçapão compensa; a velocidade com que a Coragem abre os golpes (passos 2, 8, 20, 38; no máximo 3 por dia).

**Conferir quando ele jogar (0.40.1):** se a primeira história aberta depois de atualizar recebe os dias e o dinheiro de antes; as fotos dos jogos salvos com os modelos dele.

**Conferir quando ele jogar (0.41):** `marcas.txt`; qual voz ele escolheu; se os passos em telha e carpete convencem (montados com outros materiais); fliperama, karaokê e neon são sintetizados; não há música no bar nem na lavanderia (ele pode pôr `music_bar.mp3`).

**Conferir quando ele jogar (texto 1.15):** se a linha amarela ficou direta com o GLM real (aqui só dá para testar o pedido); se o Author's Note basta ou se convém o script pô-lo sozinho.

**Pequenas sobras:** fechar o jogo no meio de um encontro deixa "Right now" na entrada até abrir de novo; K abre na primeira pessoa, não na página dela; aviso do táxi diz "near Blue Hour Bar" mesmo se ficou na última casa.

**Confirmar com o usuário:** fachadas de loja com o Meshy – combinado antes do estilo anime.

**Só oferecido, sem resposta:** aceno dos resgatados com modelo; tecla para zerar os "telhados já vistos";
voz nos pulos; ajustar a duração das fases e os valores em ienes depois que ele jogar.

## Limites conhecidos
- Nunca testado aqui: NovelAI real, Windows, desempenho com placa de vídeo, sons de ouvido, os modelos e pacotes do usuário no lugar.
- O mercado tem muito mais objetos desde a 0.34: se ficar lento, simplificar `goods_noodles` e `goods_drinks`.
- Percursos nunca foram corridos inteiros em tempo real, só por trechos.
- Benji não anda: não há espaço atrás da barraca. No ramen só o shoyu (¥900) é cobrado.

## Interiores do Living Map 2D (navegador, desde 01/01/2027)
Combinado com ele em duas rodadas de perguntas; a arte foi aprovada numa amostra (`interior/index.html`).
- **Decidido:** um prédio é UMA planta com paredes e móveis sólidos, como no RPG Maker; câmera segue; movimento livre; Shift (ou 🏃) anda mais rápido, também na cidade. Arte própria por código (nada do RPG Maker: a licença não deixa e o repositório é público).
  A IA diz os cômodos, móveis e ligações; o script monta a planta. Sem IA: cômodos de costume. Trocar de cômodo não vai para a história; o lugar vai com a primeira ação. E no móvel = ação pronta ou texto próprio. Interruptor de lâmpada não vira turno.
  Sete estilos e mais um só do script (`crypt`: caverna feita por gente). O visual antigo não convive com o novo; o que havia fica em `rec.before`. Até três andares; a história só sugere mudanças, ele aceita.
- **Entregas:** 1 amostra (aprovada), 2 casas e lojas, IA e conversão (1.9.0), 3 e 4 juntas a pedido dele (Living Map 1.10.0, Living World 1.17.0): planta guardada, editor com arraste, andares, dungeons, melhorias do negócio, sugestões da história. Falta só o que ele pedir depois de jogar; a rua e a cidade ficaram para mais tarde.
- **Planta guardada (1.10):** `rec.plan = { v: 2, style, fl: { '0', '1', '-1' } }`, feita uma vez por `syncPlan` e depois só acertada com os cômodos (`rec.tiles`): uma mudança mexe só naquele cômodo. Portas são pares de cômodos; paredes, corredores e a porta da rua saem daí (`assemble`). `mine: 1` = cômodo arrumado à mão, não é remobiliado.
  Andares: `t.fl` do cômodo ou o nome (Upstairs, Attic, Cellar…), três no máximo; as escadas vêm sozinhas (`linkStairs`) e trocar de andar não vai para a história. `q.fl` = andar da pessoa, `rec.fl` = o dela.
  Dungeons (`in_cave`): câmaras e corredores (`caveLayout`), escuro até visitar (`rec.seen`), baú com moedas uma vez, chefe no cômodo mais fundo, ataque perto e com linha livre. Casa hostil usa a planta normal, no escuro. Sugestões da história: `hintTick`, só por palavras, recusas em `rec.no`.
  Negócio (1.10.1): cada melhoria é cômodo (`FAC_ROOM`) ou peça própria (`FAC`, desenhos em `art.js`), num lugar livre do cômodo maior; sem espaço, ele cresce. Ideia dele que ninguém desenhou = vitrine com o nome. Melhoria nova em `BIZ_FAC`: pôr em `FAC`; `interior2.js` confere todas.
- **Arquivos:** `interior/art.js` (blocos, móveis em `KINDS`, pessoas), `plan.js` (de uma lista de cômodos à planta: fileiras, portas, móveis em `ROOM`, palavras em `WORDS`), `model.js` (a planta guardada e as regras do editor), `interior.js` (paredes, colisão, caminho), `shell.js` (luz). Editar ali e rodar `python3 build-interior.py`, que os põe dentro de `nai-living-map.user.js`. O lado do mapa está em `openMap`, a partir de "Inside a building the map is one plan".
  Os cômodos continuam sendo `rec.tiles`. Posições seguem em %, agora do prédio. O pedido à IA chama-se `fightrooms` porque o Story Illustrator repassa tudo que começa com "fight".
- **Testar:** `node tools/tests/plans.js` (milhares de plantas e mudanças ao acaso, sem navegador; `SEED`, `N`), `node tools/tests/interior.js` e `interior2.js` (editor, andares, dungeon, negócio) (precisa de `python3 -m http.server 8765` numa pasta com `blank.html`; `SHOTS=pasta` guarda fotos).

## Exterior do Living Map 2D (desde 01/01/2027)
Ele disse sim a tudo e aprovou a amostra: a vila é uma planta como os interiores, maior que a tela, câmera segue, casas no tamanho das pessoas. Os lugares ficam mais ou menos onde estavam; casas de enchimento sem nome e fechadas entre eles; E na porta entra direto e a história só ouve a primeira ação; ✏️ Edit arrasta casas, árvores e enfeites e pinta ruas, com desfazer; mapa da região e visão 3D ficam como estão.
- **Entregas:** amostra (aprovada), vila japonesa no mapa de verdade (Living Map 1.11.0), os outros 13 estilos de cidade de uma vez, a pedido dele (1.12.0). Próximo, adiado por ele: personagens (roupa da cena, cor dos olhos e detalhes, corpo, editor de aparência). Ideias ainda fora: arrastar cercas e muro.
- **Estilos (1.12):** tudo em `STY` no fim de `village/styles.js`: `G` chão por letra, `lay` (penhasco, rio, mar, calçada, muro, portão, praça, poste, árvores, enfeites), `house` diz qual construtor de `BUILD` e cores. `rec.town.th` = estilo (sem ele = japan). Mudar o estilo faz outra planta; a última fica em `rec.townWas` e volta se ele voltar.
  Campo novo na casa não precisa de nada: a memória de `house()` usa todos os campos, menos os da lista ali (`n`, `title`…). Nome no botão ＋ Put: `LABEL`.
- **Guardado:** `rec.town` (ver o topo de `town.js`): chão em letras, `at` = lote de cada lugar, `fill` = casas comuns, `props`, `fences`. Feito uma vez (`makeTown`), depois só acertado (`syncTown`): lugar novo ganha lote e caminho, os outros não se mexem. `rec.beforeTown` = posição antiga. `tiles` seguem iguais (só mudam ao arrastar a casa), porque o 3D e a janela do jogo desenham por eles; com um deles ligado, a cidade volta ao desenho antigo (`isTown`).
- **Arquivos:** `village/village.js` (chão, telhados, casas, árvores, enfeites em `DRAW`, colisão), `styles.js` (os outros estilos), `town.js` (de lugares a vila, regras do editor, luz), `sample.js` e `index.html` (a amostra). Entram no mapa por `build-interior.py`; o lado do mapa começa em "A town as one plan".
- **Testar:** `python3 tools/tests/towns.py` (centenas de cidades, todos os estilos), `node tools/tests/town.js` e `styles.js` (como `interior.js`; `STYLES=city,farm`; o segundo leva uns 5 min).
- A arte é própria: nada que lembre um símbolo ou prédio de série conhecida; os nomes vêm do mapa dele.

## Setting Maker (Lorebook Builder 1.12.0, desde 01/01/2027)
Pedido por ele, inspirado na grill-me: a IA entrevista sobre uma ideia e monta o setting. Fica no Lorebook Builder (o `.naiscript` é a própria fonte), janela aberta pelo botão no topo do painel.
- **Decidido:** tudo em inglês, conversa incluída. Três rodadas (mundo, pessoas, vida) de 3 perguntas com sugestão marcada; "Yes to all", "That's enough", "More questions". Depois um esboço barato, que se muda por botão ou em palavras; só então as entradas, uma por chamada. Nada vai para o Lorebook, o Author's Note ou a história sem um clique.
  Nunca sobrescreve: nome que já existe fica de fora; personagem do Lorebook pode ser o protagonista e a entrada dele não muda. No Author's Note só o bloco `[ Setting: … ]` é trocado. O começo segue o `[ Style: … ]` dele, se houver.
- **Cada entrada (1.13.0):** ＋ Add (mantém tudo e desenvolve a ideia dele ali), 🔁 Change (só o que ele pedir; vazio = outra coisa), ↩ versão anterior, 💾 só essa. Mudada depois de salva, atualiza a mesma entrada do Lorebook.
- **Guardado:** `lb-set` e `lb-set-undo` na história, `lb-set-lib` (settings para outras histórias) no script. Mapa: só um texto para copiar.
- **Testar:** `node tools/tests/setting.js` (sem navegador; `HTML=/tmp/x` guarda a janela). A qualidade das perguntas do GLM real nunca foi vista aqui.

## Memória da história (Lorebook Builder 1.14.0, desde 02/01/2027)
Ele pediu "rotas de relacionamento" com um desenho de blocos e depois corrigiu: **nada de etapas que desbloqueiam**, só uma memória, o Lorebook orgânico com o que aconteceu.
- Ligada por história, no painel. Lê sozinha a cada ~1.500 letras novas (as últimas 700 esperam, podem ser refeitas) e guarda, por pessoa, a entrada "<Nome> – memories" (categoria Memories, chaves da pessoa): o que houve, como estão, o que ficou em aberto. A entrada da própria pessoa não muda. Mais de 6 lembranças: as antigas viram um resumo.
- O texto da entrada É a memória (`memRead`/`memText`): o que ele muda à mão vale. É UMA linha que começa com "World:" para o Story Illustrator não a tomar por personagem. Texto desfeito leva as lembranças junto (`memPlace`, últimas 12 leituras).
- **Rotas desenhadas (1.15.0):** pedido dele, como no esboço: a pessoa no topo, uma coluna por assunto, o que houve em ordem, o que está aberto no fim (tracejado). Só mostra, não desbloqueia. Cada lembrança é "Rota – o que houve" na entrada (`evOf`/`evText`, no máximo 5 rotas); o que foi resumido na entrada fica inteiro em `mem.log`, só para o desenho. Janela feita de caixas da interface do NovelAI (`routeParts`), sem imagem.
- No Builder, `loreEntries()` = Lorebook sem memórias nem "Bonds"; usar essa, não `api.v1.lorebook.entries()`.
- **Testar:** `node tools/tests/memory.js` (~1 min, sem navegador).

## Lantern Street 2D (`godot2d/`, desde 25/12/2026)
Teste pedido por ele: a mesma ideia vista de cima. **O 3D não é alterado por causa dele.** Vale a pena continuar se andar e pular for gostoso por si só e a conversa com a IA funcionar nessa câmera.
- **Decidido:** pixel art original, toda desenhada por script (sem Meshy, sem pacotes, nada da Nintendo nem de personagem existente); blocos de 16 px, gente de cerca de 24×32, vista de 270 px de altura ampliada por número inteiro; rua na horizontal, lojas de frente; câmera que segue; telhados como segundo andar, com pulo entre vãos; queda sem dano e fora da história.
  Luta em tempo real simples (soco, chute, esquiva; aviso branco e vermelho); sem dungeons, mas com segredos e atalhos abertos pela confiança das pessoas. Texto numa caixa embaixo, com retrato, letra nítida; Tab abre a história. História do NovelAI separada da do 3D; mesmo protocolo e mesma porta (não abrir os dois juntos).
  Todos os homens são de meia-idade: no 2D o Jun é contador e o Leo é músico que cuida da recepção (no 3D ficam como estão).
- **Movimento (0.1.1):** ele gostou da 0.1.0. Agarrar uma borda leva ao ponto mais próximo do topo, nunca a um "lado" do objeto (na 0.1.0 ela atravessava o telhado); no ar nada é pisado como degrau. O `--bot` acusa qualquer passo maior que 4 px.
- **Protagonista:** mulher de uns 30 anos, cabelo ruivo longo, jaqueta turquesa, calça azul-acinzentada. Desenho original; o nome vem da história.
- **Teclas:** WASD, Shift, Espaço, E, T escreve, Tab história; N dia/noite. Na luta: clique esquerdo soca, direito chuta, Espaço esquiva.
- **Entregas:** 1 amostra (aprovada), 2 rua jogável (0.1.0, corrigida na 0.1.1), 3 bar aberto, conversas com Marcus e Hugo e um resgate do Hugo à noite, sem luta (0.2.0), 4 luta (0.3.0), 5 os nove interiores numa entrega só (0.4.0), 6 trabalhos e resgate melhorado (0.5.0, feitos com ele fora; ele pediu para aproveitar o tempo). Ele joga cada uma antes da próxima. Depois: encontros, relações (níveis, segredos), jogos salvos com menu.
- **Luta (0.3.0):** em TODOS os resgates (escolha dele): 1 homem na primeira, 2 na segunda, até 3 depois; perder não faz crescer. Comum, pesado (lento, investida vermelha), rápido (sequências). Esquerdo soca, direito chuta, Espaço esquiva (Shift+Espaço pula). Aparar = um soco novo até 0,24 s antes do golpe branco cair; vermelho só esquivando.
  Hugo não apanha. A história não interrompe e ouve **um** turno, quando ela vai até ele (ou quando acorda na rua). Perder: levam o homem e 20% do dinheiro (¥1.000–5.000, `robbed()` em `main.gd`); no dia seguinte ele está de volta. Boneco de treino no telhado da casa dela, por isso a casa não tem resgates.
- **Área de teste (0.5.1, pedido dele):** portal na calçada à direita do bar → telhado da estação (`trial.gd`, luta própria, separada da dos resgates), sempre três homens, um de cada tipo; sino chama mais três, portal volta, perder volta à rua. Nada vai para a história, dinheiro, traços ou jogo salvo. A estação não entra nos resgates. Teste: `--play=PASTA --trial`.
- **Resgate (0.5.0):** quem chama é qualquer homem da rua menos o Daigo (o primeiro é o Hugo; não um dos 4 últimos). Os homens olham 7 s antes de vir (`face_for`; nos robôs do `--spar`, 1 s): **E fala com eles** e a história decide (`decide`, `kind: stand`, Living World 1.14+; sem resposta em 24 s ou sem NovelAI, sorteio que melhora com a coragem, sem inventar motivo).
  No meio da luta: **levar a pessoa** até o alçapão (`trap` em todo telhado de resgate, lugar achado por `city.py`; `traps` no JSON); um deles vai buscá-la (`fetch`/`hold`), bater nele a solta. Coisa roubada pode ser **arrancada** (`snatched`) antes do fim. `cur.how` = won | talked | fled | snatched decide como se conta.
  Quem ela encontra lá em cima é lembrado (`past`) e pode voltar.
- **Trabalho (0.5.0):** cópia adaptada do 3D: `work.gd` (regras, clientes, passos em `JOBS`, lugares em `MARKS`/`STANDS`), `board.gd` (marcas, cartões, anéis), `traits.gd` (charme, coragem, empatia, só em palavras; entrada "known" do Lorebook). Manhã até trabalhar ou anoitecer; domingo (dia % 7 = 0) não há trabalho. Mudou um móvel em `art/`, mudar `MARKS`/`STANDS`; o `--bot` acusa lugar sem caminho.
  Clientes: oito inventados fixos (`GUESTS`, corpos em `folk.py`) e quatro da rua. Preços em `PRICES`. Aluguel do 3D ficou de fora: perguntar.
- **Guardado (0.5.0):** `saves.gd`, um arquivo por história em `user://street2d`, sozinho. Coisa nova que se guarda: pôr em `KEYS`, `WORK` ou `NIGHT`, e em `fresh()`. Nos testes nada é guardado.
- **Interiores (0.4.0):** casa, mercado, ramen, lavanderia, clínica, posto, casa de banho, karaokê, fliperama, além do bar; os outros 13 prédios seguem fechados. `rooms.gd` diz como se chamam, quem está lá e quando (`MEN`) e o que o E faz em cada ponto (`DO`); `art/rooms.py` desenha (pontos em `R.spot`, homens em `R.man`; `air` = claridade da sala; janelas têm versão de dia); `art/folk.py` os dez homens novos, `faces.py` os retratos (`MEN`).
  Todos os homens têm mais de 40. Fazer algo vira um turno com fatos e quem está presente; só olhar (`k: look`) não é contado. **Banho: não se mostra, mas vai para a história** (a tela escurece). Dormir na cama não vai. 
  Cada homem ganha a entrada no Lorebook quando ela entra onde ele está (`story.meet`), não todos de uma vez.
- **Arquivos:** `art/` desenha tudo (`python3 art/city.py` refaz `data/`; `pencil.py` é o lápis, `people.py` a gente e suas poses). `hero.gd` é só o movimento, sem imagem nem teclas; `city.gd` o que é sólido; `main.gd` a cena, câmera e luz (`lit.gdshader`); `ui.gd` textos, marca amarela, livro da história e menu; `sound.gd` os sons CC0.
  `place.gd` um lugar (rua, bar) com suas imagens e luz; `man.gd` os dois homens; `story.gd` a ligação com o NovelAI; `box.gd` a caixa de conversa; `rescue.gd` a noite; `bridge.gd` e `story_text.gd` são cópias dos do 3D (mudou lá, mudar aqui). `art/bar.py` o interior, `art/faces.py` os retratos.
  Uma coisa está em (x, y) no chão e na altura z; aparece em (x, y − z). Casa nova: uma linha em `ROW` de `city.py`.
  `fight.gd` são só as regras (sem imagem nem teclas); `fight_view.gd` a imagem, os sons e as palavras sobre os homens (`WORDS`: mudou um corpo em `people.py`, mudar ali); `rescue.gd` põe os homens no telhado.
- **História (0.2.0):** as mesmas regras do 3D: fatos, 5 s entre envios, entrar no bar não é contado (vai com a primeira ação lá dentro), escalar e cair também não. Nenhum script mudou. E no fim do texto só fecha a caixa: um E a mais não vira cena.
  Cada homem tem uma entrada no Lorebook (pedido `bond`: "<Nome> – bond") com quem ele é e o que houve à noite; "Right now: …" entra antes da cena do resgate e sai depois. Sem níveis, julgamento nem segredos ainda.
- **Testar:** `--spar=40` luta centenas de vezes com jogadores de vários níveis e acusa quando fica fácil ou difícil demais (só clicar deve perder; um jogador comum ganha ~90%); `$GODOT --headless --path godot2d -- --bot` (todos os vãos, escadas e cantos; também roda antes de publicar); `test/shot.sh OUT.png --at=x,y,z --night`; `--play=PASTA` joga com teclas de verdade e guarda quadros (com `--talk`, só o bar e o resgate; com `--rooms`, todas as portas e a cama; com `--ways`, falar, fugir pelo alçapão e um turno); foto de um turno: `shot.sh OUT.png --work=bar,13`; `node godot2d/test/turn.js` joga tudo com os scripts reais e um NovelAI simulado (precisa de `python3 -m http.server 8765` numa pasta vazia; `SHOTS=pasta` com xvfb tira fotos).
- **Publicar:** versão em `godot2d/project.godot` e `VERSION` de `godot2d/bridge.gd`; o push na `main` gera a release `street2d-v<versão>` com `LanternStreet2D-Windows-<versão>.zip`.
