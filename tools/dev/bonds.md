# Bonds: relations, dates, traits (0.37 – 0.39) – agreed with the player on 2026-12-23

The player wants something like Persona's social side, but the STORY (NovelAI) decides what happens; the game keeps the facts,
gives the rhythm and hands facts over. UI of the game in English. All people are adults, all NPCs men, the protagonist a woman (hero name from the story).

## What was decided
- Two measures per person: **trust** 0–4 (stranger, acquaintance, friend, close friend, confidant), **heart** 0–3 (none, interested, flirting, in love).
  "Together" is a fact apart, only ever by the player's choice (he may confess first; she answers). More than one romance is allowed: the story is told the fact.
- Who moves them: the AI judges the scene ONCE when a talk is over (she walks away, changes place, talks to someone else); the game adds a little for facts
  (served at work, rescued, a gift, a date kept). They can go down because of what happened, never because time passed.
- No numbers or bars on the screen: K shows level names, together or not, why it last changed, what was learned about him.
- A level is not taken by itself: when enough has gathered, a discreet sign is over him, and the next talk is a turning scene (the AI is told so). It can go wrong
  (then the gathered part falls back somewhat, and it can be tried again another day).
- Everybody can have a bond (residents, customers, rescued men). Eight have a personal story: mariko (Marcus Vance), goro, hugo, noel, saeko (Dr. Mizuno), daigo,
  leo, aya (Akira Kisaragi).
- The personal story: made by the AI at the first real talk, 4 steps (one per trust level gained), kept in the story's LOREBOOK in an entry that is switched OFF
  ("<Name> – secret"), so the AI does not read it while writing; at each turning scene of trust the game hands the next step to the scene; once shown it moves into
  the entry that is ON ("<Name> – bond"), which also tells the relation in words. The player may edit both. If the story contradicts the plan the AI rewrites the steps that remain.
  NEVER touch entries we did not make (the Lantern Street Builder makes "Hugo Tanabe" etc.: leave those alone).
- Everything belongs to the STORY (NovelAI story id), not to the heroine's name; what is known so far moves over to the first story that connects.
- Dates (0.38): from "friend" on. She invites (E menu), or he does: he comes up to her in the street, or leaves a note at her door. The AI decides whether he says yes. One a day,
  afternoon or night; at night it is he or the rescue calls (a call during a date can be answered: he is left standing, the story knows). He walks with her; 2–3 things to do at
  places the player picks, each a scene. Each man has likes and dislikes, found out by and by.
- Gifts (0.38): bought at the mart, won at the crane game; given in a talk; the AI judges how he takes it.
- Confessing: offered when he is in love (heart 3); he may do it first. She can end it any time; he may too if something grave happened. Trust does not go to zero.
- Traits (0.39): Charm (karaoke, bar, dates), Courage (rescues, parkour), Empathy (work well done, good talks). Few steps with names, told to the AI in words, never block anything.
- Favours of close friends (trust 3+) (0.39): Marcus a drink on the house; Goro free ramen on a bad day; Hugo drives her to a rescue; Noel plays when she passes;
  Dr. Mizuno sees to her after an ugly fall; Daigo tells where someone is in trouble; Leo a free karaoke room; Akira draws a fortune with her before the night.
- Always: hand over facts, not phrases; no canned lines in anyone's mouth; the game works as before when NovelAI, the new script or the AI is missing.
- Limits: event 260, about 900 characters per turn. The AI allowance of a script is 2048 output tokens per 4 minutes, shared with other uses: be frugal.

## The way there and back
Game (Godot) → bridge userscript, as an event: `{t:"ask", id:"g…", what:"judge", …fields}`.
Bridge → `S.sendCastRequest({ bizbond: { id, what, … } })` (the Story Illustrator already forwards every `biz…` request, so only LIVING WORLD must be imported anew).
Living World → `showMapAnswer(id, {...})`; the bridge polls `S.readMapAnswer(id)` and hands it to the game in the next sync body: `answers: [{id, data}]` until the game has acknowledged
(the game replies `got: [ids]`). No answer after ~75 s (`hello`: 20 s): `data: {err:"timeout"}`. Other errors of the bridge itself: `no panel` (the Illustration panel is closed),
`another story was opened`, `too many requests` (more than 40 waiting). Ids need to be new only within one run of the game. One request at a time, the others wait in a queue (sendCastRequest shares one text box with the turns: a turn goes first –
asks wait until its text is in the story, 32 s at most).
Body also gains `storyId` (the NovelAI story's id if it is known for sure, else ""). 
A new chapter (Story Tools) is a new story id but the same bonds: Living World keeps the id of the story they began in (`lw-bondRoot`, carried into the chapter) and tells it as `root`
in the answers of `hello` and `mark`. **The game keys its save by `root`**, and by `storyId` only while there is no script. Ask `hello` again whenever `storyId` changes; take over a `root` that
differs in the answer of a `mark` (the chapter was set up after the hello). A copy of the story made by hand, and any other story, has a root of its own.

| what | fields | answer |
|---|---|---|
| `hello` | – | `{ok, v:"1.14.0", root:"<story id>", ai:true/false}` (root "" when the story is not known for sure; ai: false = switched off in the Illustrator's settings) at once, no AI. The game asks once per connection: no answer = old script → a hint once ("import Living World 1.11 anew"), the game goes on without the AI's part |
| `mark` | – | `{ok, root}`; remembers the end of the story now: a talk begins (no AI). Ask it BEFORE the turn that opens the talk: the bridge notes the end of the story at that moment (`tail`), so it holds even if the turn is written first |
| `judge` | `name, role, bond` (relation in words), `kind` ("talk","work","date","gift","turn-trust","turn-heart","confess","breakup"), `facts` (≤300), `step` (text of the secret's step handed to this scene, or "") | `{ok, trust:-2..2, heart:-2..2, why:"≤12 words", turned:true/false (only turn-…/confess), shown:true/false (the step came out), like:"", dislike:"" (something learned about him), grave:true/false}`. Reads the story from the mark (at most ~5000 characters); too little text → `{ok, trust:0, heart:0, why:"", little:true}` without AI, after ~7 s of waiting for text. A scene still being written is waited for (30 s). A judged scene is not judged twice (the mark moves on); after an `err` it can be. `turned`/`shown` are left out when not asked for; `grave` only with a loss of trust or heart |
| `secret` | `name, role, about, bond, have` (0–4 steps already shown) | makes "<Name> – secret" (OFF) unless it is there; `{ok, steps:4, likes:n}` (`had:true`, and as many steps as the player left in it, if it was there). With `remake:true` the steps after `have` are written anew to fit the story |
| `step` | `name, n` (1–4) | reads the entry as it is now (the player may have edited it): `{ok, text}`, or `{err}` if there is no such step |
| `bond` | `name, keys[], text` (what the relation is, by the game, ≤600), `shown` (number of steps shown) | writes/updates "<Name> – bond" (ON) from the text and the shown steps, no AI; `{ok}` (`same:true`: nothing new, not touched) or `{err}`. Lines the player added below the first stay; the first is ours and is written anew when text or shown steps change |
| `known` (1.12) | `name` (the protagonist), `text` (≤500) | writes/updates "<Her name> – known for" (ON, category Bonds, one line "World: what … is known for. …") as `bond` does, no AI; `{ok}`, `same:true` or `{err}`. The game asks it only when hello says 1.12 or newer |
| `decide` | `name, role, bond, kind` ("invite","confess","gift","makeup", 1.14: "stand" – men on a roof whom she asks to let someone go; name = what they look like), `facts` (≤400) | `{ok, yes:true/false, taste:-1/0/1 (gift), why:"≤14 words"}` as that man, from the end of the story, the bond and his secret entry's likes |
| `note` | `name, role, bond, kind` ("invite","sorry","end"), `facts` | `{ok, text:"≤40 words"}` a note in his own hand, in the story's language |

All texts cleaned of brackets/quotes as `bizClean` does. Every AI call: `glmGenerate(..., 'background')`, small max_tokens, `Label: value` lines, tolerant parsing, retry once if unusable.
Errors of Living World: `no AI tokens left just now`, `the AI is switched off in the Illustrator settings`, `the AI gave no usable answer`, `permission to edit the Lorebook was not granted`, …

**The entries.** Category "Bonds". Ours are known by the exact displayName AND the first words of the text ("Bond secret of …" / "World: the bond between …") or an id we made.
The ON entry begins with "World:" and is ONE line on purpose: the Story Illustrator (unchanged) takes any other enabled entry for a character or a place and would draw "<Name> – bond";
of a World entry it puts everything but the first line into the pictures' background.
Tests: `node tools/tests/lwbond.js` (3 min), `node tools/tests/bondbridge.js` (3 min).

## Saved by the game
`user://lantern_bonds.cfg`, one section per story (`root`, see above): key (as in known.gd) → {trust, heart, pt, ph (gathered), ready ("", "trust", "heart"), together, likes, dislikes, shown, why, …}.
`known.gd`'s book moves over to the story likewise (the old file stays as it is).
