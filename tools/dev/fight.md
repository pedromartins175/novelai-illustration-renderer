# Combate nos telhados – desenho (0.40, depois 0.42)

Decidido com o usuário em 23/12/2026. A 0.42 saiu em 24/12/2026 (a seção dela está no fim).
Sem armas, sem sangue: socos e chutes, dela e deles. Ninguém cai do telhado. Nada de barras, números ou pontos na tela.

## 0.40 – o que entra
1. **Golpes dela**, em qualquer luta (telhado ou boneco de treino).
2. **Boneco de treino** no telhado da casa dela; na primeira vez ensina os botões, um de cada vez.
3. **Resgate "threatened"**: cerca de 1 em cada 3 chamados (nunca o primeiro da história), com uma pista no aviso. **Um** adversário comum.
4. **Perder custa dinheiro.**

Ficou para a 0.42: 2–3 adversários, tipos pesado e rápido, conversar antes, fuga pela porta do telhado, golpes da Coragem
(voadora, chute da parede, rasteira do deslize, contra-ataque girando, golpe final em câmera lenta), inimigos que voltam.
O código da 0.40 já trata os adversários como **lista**, com um dicionário por tipo, para a 0.42 só acrescentar.

## Controles (só valem com um adversário de pé a até ~7 m, no mesmo telhado, ou junto do boneco)
| Ação | Tecla |
|---|---|
| Soco, em sequência (3) | Clique esquerdo |
| Chute forte: empurra e quebra a guarda | Segurar o esquerdo (~0,28 s) |
| Guarda; no momento certo, apara | Botão direito |
| Esquiva | Espaço + direção (sem direção: para trás) |
| Pulo | Shift + Espaço |

- Fora da luta tudo continua como está (clique anda, Espaço pula, Q dá o dash).
- Arrastar o mouse continua girando a câmera **também na luta**. O soco sai no aperto do botão, não na soltura, para não parecer atrasado;
  arrastar com o esquerdo depois disso gira a câmera sem dar chute. Com o direito apertado ela se guarda e a câmera também gira.
- Um clique na história, em painel ou campo de texto nunca é golpe.
- Comando dado um pouco cedo fica guardado (~0,2 s) e sai assim que der. Esquiva e guarda cancelam o fim de um soco; golpe já lançado não se cancela.

## Regras
- **Mira:** sem trava. Ela se vira sozinha para o adversário que está na direção do WASD (relativa à câmera); sem direção, o mais perto. O golpe desliza até ~1,2 m para alcançar.
- **Câmera:** abre devagar para caber ela e os adversários; não gira sozinha.
- **Vez de atacar:** um por vez; os outros rodeiam.
- **Aviso:** brilho no punho (ou no pé) + som antes do golpe. **Branco** = dá para aparar. **Vermelho** = só esquivar. O aviso dura 0,45–0,7 s. Forma e som também diferem, não só a cor.
- **Aparar** = guarda apertada até 0,2 s antes do contato: ele cambaleia e fica aberto. Guarda segurada = o golpe entra fraco e empurra. Vermelho atravessa a guarda.
- **Fôlego dela:** uns 4 golpes. Postura mais curvada, borda da tela escurece, respiração. Recupera depois de ~4 s sem apanhar.
- **Ele se defende** (é isso que dá a dificuldade, não a quantidade de golpes): costuma levantar a guarda contra socos soltos, e mais ainda contra quem só martela o botão; depois de dois socos cobre-se, a não ser que esteja aberto
  (aparado, desequilibrado, tonto, guarda quebrada): aí a sequência inteira entra. Dois socos na guarda = é a vez dele, e quem martela não o interrompe. Um chute isolado costuma entrar; chutes seguidos ele evita e responde.
  Uma parede o deixa tonto no máximo uma vez a cada 6 s. Golpes em até três seguidos. Acha o caminho em volta das caixas (`_lay_net`, `_via`).
- **Pausa:** com o livro aberto, escrevendo ou com outra janela na frente ele não começa golpe. No chão ou recém-atingida, nem pulo nem dash a tiram dali. Outra história aberta no meio: acaba sem nada tirado nem contado.
- **Ele:** uns 6–8 socos ou o equivalente; mostra pelo corpo (cambaleia, mão no rosto, respira curvado).
- **Beirada:** ninguém cai. Empurrado até a borda, ele perde o equilíbrio, volta para dentro e fica aberto a um golpe. Ela também é segurada por dentro da borda **enquanto luta**; se quiser sair pulando, pode.
- **Fim dele:** nocauteado no chão, ou desiste e vai embora mancando (sorteio; quem apanhou pouco no fim desiste). Depois de um tempo longe da vista, some.
- **Fugir:** ela se afasta (outro telhado ou a rua) por ~8 s e a luta acabou sem vencedor; a pessoa ainda precisa dela, ele fica.
- **Perder:** ela cai, a tela escurece, acorda no mesmo telhado (os dois já foram), sem número na tela. Levam **20% do dinheiro dela, no mínimo ¥1.000 e no máximo ¥5.000, nunca mais do que ela tem**. A noite continua.
- **Dificuldade:** uma só, que se ajusta discretamente (perdeu: aviso mais longo e intervalo maior; ganhou sem apanhar: o contrário, pouco). Guardada por história.
- **A pessoa ameaçada** fica encolhida num canto, não se machuca nem apanha. Às vezes avisa com um gesto. Nenhuma fala pronta.
- **Coisas do telhado:** caixas d'água, dutos e muros continuam sólidos para todos; empurrado contra um deles, ele fica tonto um instante.

## História
- O jogo dá fatos; quem são, o que querem e o que acontece depois é da IA. Nada interrompe a luta e nada espera por ela.
- **Um turno, no fim**, quando ela fala com o resgatado (E): quem ele é, que um homem o ameaçava (aparência), como terminou (nocauteado / foi embora), se ela apanhou.
- Perdeu: um turno quando acorda (o que levaram, em ienes; que os dois não estão mais lá). Não venceu e foi embora: conta como hoje um chamado sem resposta, com o fato de que ela esteve lá.
- Vitória: confiança e Coragem (via `traits.did("rescue")` e `bonds`), sem prêmio em dinheiro. O registro (`known`) guarda o tipo "threatened".
- Limites de texto: 260 (event) e 900 (about).

## Modelos
- Os adversários usam `npc/thug_<casual|floral|notie|khaki|suit>.glb` (roupa escura) da pasta do usuário; se faltar, o modelo comum; se faltar também, o boneco simples com roupa escura.
  Nunca o mesmo corpo da pessoa ameaçada. Policial, cozinheiro e zelador nunca são adversários.
- As animações ficam nos próprios arquivos (Protagonist.glb e npc/*.glb) com o prefixo `Fight_`. **Sem elas a luta tem de funcionar e ser legível**: `figure.gd` e os esqueletos `.vrm`/`.glb` ganham poses por código.

| Nome | Ela | Eles |
|---|---|---|
| `Fight_Walk`, `Fight_Back` | sim | sim (parado em guarda = 1º quadro de um golpe) |
| `Fight_Jab_L`, `Fight_Jab_R`, `Fight_Upper` | sequência de 3 | – |
| `Fight_Kick` | chute forte | chute (vermelho) |
| `Fight_Hook`, `Fight_Straight` | – | gancho e direto (brancos) |
| `Fight_Block` | guarda | guarda |
| `Fight_Parry`, `Fight_Dodge` | sim | – |
| `Fight_Hit_Body`, `Fight_Hit_Face` | sim | sim |
| `Fight_Down` | derrota | nocaute |
| `Fight_Balance`, `Fight_GetUp`, `Fight_Limp`, `Fight_Threat`, `Fight_Alert` | – | beirada, levantar, ir embora, ameaçando a pessoa, encarando |

O momento do contato de cada golpe é medido na própria animação (mão ou pé mais longe do quadril) e ela toca mais depressa ou devagar para casar com o tempo da regra.

## Som
`sound.gd`, sintético como o resto: soco, chute, bloqueio, aparar (metálico curto), aviso branco (agudo), aviso vermelho (grave), esquiva, queda.

## Testes
`--fight=start|train|edge|win|lose` para fotos e uma suíte `gfight` (e `fight_play.gd --part=bots --who=mash,kick,wild,guard,human,good --n=40 [--level=0] [--series] [--trace]`: quantas lutas cada tipo de jogador ganha) que joga por script: sequência, chute, guarda, aparar, esquiva, vermelho, beirada (ninguém cai em 200 empurrões, em todos os telhados usados),
derrota com 0 / ¥800 / ¥4.000 / ¥60.000, fuga, turno único no fim, clique fora da luta igual a antes, Espaço igual a antes, percurso e encontro não abrem luta.

## 0.42 – grupos, conversa, fuga, golpes da Coragem
Regras em `fight.gd`; quem vem, a conversa, a fuga e o que se conta em `gang.gd`.
- **Quantos** (`Gang.draw`): 1 comum até a primeira vitória; com 1–2 vitórias até 2; depois até 3, nunca dois gigantes. Um a menos se ela vem perdendo ou se o telhado é pequeno. Fôlego de cada um ×0,8 (dois) ou ×0,66 (três).
- **Um golpe por vez**, com uma pausa curta entre a vez de um e a do outro (`_lull`). Derrubar um devolve um pouco do fôlego dela. Golpe de fora da imagem: seta na borda, branca ou vermelha.
- **Rápido** (`fast`): sai dos socos, golpes mais curtos, chute alto vermelho. **Gigante** (`heavy`): soco não o interrompe (só chute, ou quando está aberto), empurrão com as duas mãos (branco, empurra longe) e **investida** (vermelha):
  corre reto; esquivou, ele fica aberto, bate na parede, balança na borda ou derruba um dos seus. O modelo é o mesmo, 10% maior (o rápido, 6% menor).
- **Antes** (`mood`): ela chega andando → eles olham para ela por até 7 s. E = falar com eles (`decide`, tipo `stand`, Living World 1.14; sem resposta em 22 s, ou sem o script novo, sorte + Coragem e Empatia).
  Bater, chegar a 2,3 m ou não fazer nada = começa. Chegar correndo = começa na hora. Recusaram uma vez, não se pergunta de novo.
- **Fuga** (`esc`): E ao lado da pessoa → ela corre junto; um deles tenta segurá-la (bater nele solta). E no alçapão (0,9 s, um golpe interrompe) → os dois na rua. Lugares em `HATCH`, achados por `tools/dev/hatches.gd` (rodar de novo se mudar algo nos telhados).
- **Golpes** (`DARES`, passo da Coragem): 1 voadora, 2 chute girando depois de aparar (todos em volta), 3 rasteira (deslize), 4 chute saindo da parede (todos perto dele). O boneco ensina o que há de novo (`data.moves`).
- **Último golpe** em câmera lenta (`_slow`, 0,8 s, só dentro da luta).
- **Quem volta** (`data.men`, os 6 últimos): outra noite, 25% (vencidos) ou 45% (quem venceu ou ficou de pé). A história ouve onde e como se encontraram.
- **Robôs de teste** (`fight_play.gd --part=bots --who=human --kinds=heavy,common`): só clicar perde sempre; jogador comum ganha ~70% do comum, 90% do rápido, 85% do gigante, 60–65% de dois, 50–60% de três; bom jogador ganha todas.
- **Animações novas** (Meshy, 39 créditos): ela `Fight_Fly`, `Fight_Spin`, `Fight_Talk`; eles `Fight_Charge`, `Fight_Shove`, `Fight_Run`, `Fight_Round`, `Fight_Pound`, `Fight_Talk`. Acrescentadas com `fight_merge.py … --keep` (e `fists.py` para ela). Sem elas: a mais parecida (`OTHER` em `vrm_figure.gd`) ou pose por código.
- **Fotos:** `--fight=face|talk|group|charge|shove|round|fly|flywall|spin|sweep|run|hatch,telhado[,segundos em que tudo para]`.
