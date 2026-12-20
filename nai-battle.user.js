// ==UserScript==
// @name         NovelAI Battle
// @namespace    https://novelai.net/
// @version      1.4.1
// @homepageURL  https://github.com/pedromartins175/novelai-illustration-renderer
// @updateURL    https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/nai-battle.user.js
// @downloadURL  https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/nai-battle.user.js
// @description  Add-on to the NovelAI Living Map – ⚔️ turn-based fights with classes, skills and spells, creatures on the map, training, and the class and gear screens.
// @match        https://novelai.net/*
// @grant        GM_getValue
// @grant        unsafeWindow
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';
  const W = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  // Waits for the 🎨 NovelAI Illustration Renderer and the 🗺 Living Map – this script is an add-on to them.
  let tries = 0;
  (function wait() {
    const S = W.__NAIIL;
    if (!S || !S.parts || !S.parts.base || !S.parts.map) {
      if (++tries === 150) console.warn('[NovelAI Battle] waiting for: base, map – is the 🗺 Living Map and the 🎨 NovelAI Illustration Renderer installed and on?');
      setTimeout(wait, 200);
      return;
    }
    if (S.parts.rpg) return; // already running (installed twice)
    start(S);
  })();
  function start(S) {
  Object.assign(S, { mapBiomes, newBeast, openClassCard, openGearCard, fightEnd, startFight, fightKey, openFightPicker });

  // ⚔️ Turn-based fights (RPG Maker style; the default – 🎲 dice and ⏱ timed can be chosen in 📊 Stats). Each turn you
  // pick ⚔️ Attack, a ✨ skill (costs MP), 🛡 Guard (half damage, some MP back), 🧪 an item that heals, or 🏃 Flee; then
  // every enemy does what it showed: 🗡 attack, 💢 wind up (next turn a 💥 smash, ×2.2 – guard or stun it), or 🛡 guard
  // (takes half). Damage = your attack × the skill × strong/weak (⚔️ > 🏹 > ✨ > ⚔️) × 0.85–1.15, a critical hit ×1.5
  // (5 % + 1 % per Dexterity). ❤️ HP is kept after the fight, MP is full at the start of each.
  const TURN = { foeHit: 0.7, smash: 2.2, guard: 0.5, crit: 1.5, mpTurn: 2, mpGuard: 0.1, flee: 0.45, potion: 0.3,
    intents: [['attack', 0.6], ['charge', 0.2], ['guard', 0.2]] };
  // 🧪 a healing thing: 30 % of your HP (at least RPG.potion)
  const potionHeal = (max) => Math.max(S.RPG.potion, Math.round(max * TURN.potion));
  // ✨ Skills. type: 0 melee, 1 ranged, 2 magic, 'w' = your weapon's. pow: × your attack; all: every enemy; hits: several
  // blows; heal: share of your HP; buff: { k: atk | shield | evade | regen, t: turns }; state on the enemy: { k: poison |
  // stun | sleep | mark, t: turns, p: chance }; crit: extra critical chance; exec: × pow when the enemy is below that share.
  const SK = (id, n, icon, lvl, mp, o) => ({ id, n, icon, lvl, mp, ...o });
  const SKILLS = {
    warrior: [SK('power', 'Power Strike', '💪', 1, 6, { type: 'w', pow: 1.8 }), SK('cleave', 'Cleave', '🌀', 8, 10, { type: 'w', pow: 1.0, all: 1 }),
      SK('warcry', 'War Cry', '📯', 20, 12, { buff: { k: 'atk', t: 3 } }), SK('wind', 'Second Wind', '💨', 40, 15, { heal: 0.35 }), SK('berserk', 'Berserk', '😤', 70, 20, { type: 'w', pow: 3.0, cost: 0.1 })],
    paladin: [SK('holy', 'Holy Strike', '✝️', 1, 6, { type: 2, pow: 1.6 }), SK('heal', 'Heal', '💚', 8, 12, { heal: 0.4 }),
      SK('wall', 'Shield Wall', '🛡️', 20, 12, { buff: { k: 'shield', t: 3 } }), SK('smite', 'Smite', '⚡', 40, 18, { type: 2, pow: 2.6 }), SK('grace', 'Divine Grace', '🌟', 70, 35, { heal: 1, cure: 1 })],
    assassin: [SK('backstab', 'Backstab', '🔪', 1, 6, { type: 'w', pow: 2.0, crit: 0.3 }), SK('poison', 'Poison Blade', '🧪', 8, 10, { type: 'w', pow: 0.8, state: { k: 'poison', t: 3 } }),
      SK('smoke', 'Smoke Bomb', '💨', 20, 12, { buff: { k: 'evade', t: 2 } }), SK('shadow', 'Shadow Strike', '🌑', 40, 18, { type: 'w', pow: 2.0, crit: 1 }), SK('mark', 'Death Mark', '💀', 70, 25, { type: 'w', pow: 1.5, exec: [0.35, 5] })],
    ranger: [SK('aimed', 'Aimed Shot', '🎯', 1, 6, { type: 1, pow: 2.0 }), SK('multi', 'Multishot', '🏹', 8, 10, { type: 1, pow: 0.9, all: 1 }),
      SK('snare', 'Snare', '🪤', 20, 12, { type: 1, pow: 0.6, state: { k: 'stun', t: 1 } }), SK('hunt', 'Hunter\'s Mark', '🔻', 40, 12, { type: 1, pow: 0.5, state: { k: 'mark', t: 3 } }), SK('rain', 'Arrow Rain', '🌧️', 70, 24, { type: 1, pow: 1.7, all: 1 })],
    mage: [SK('fire', 'Fireball', '🔥', 1, 7, { type: 2, pow: 2.0 }), SK('frost', 'Frost Nova', '❄️', 8, 12, { type: 2, pow: 0.9, all: 1, state: { k: 'stun', t: 1, p: 0.3 } }),
      SK('barrier', 'Barrier', '🔷', 20, 12, { buff: { k: 'shield', t: 3 } }), SK('chain', 'Chain Lightning', '⚡', 40, 20, { type: 2, pow: 1.5, all: 1 }), SK('meteor', 'Meteor', '☄️', 70, 32, { type: 2, pow: 4.0 })],
    cleric: [SK('heal', 'Heal', '💚', 1, 10, { heal: 0.4 }), SK('light', 'Holy Light', '🌞', 8, 8, { type: 2, pow: 1.7 }),
      SK('bless', 'Blessing', '🙏', 20, 12, { buff: { k: 'atk', t: 3 } }), SK('sanct', 'Sanctuary', '⛪', 40, 15, { buff: { k: 'regen', t: 4 }, cure: 1 }), SK('judge', 'Judgment', '⚖️', 70, 26, { type: 2, pow: 3.2 })],
    monk: [SK('flurry', 'Flurry', '👊', 1, 6, { type: 'w', pow: 0.7, hits: 3 }), SK('focus', 'Inner Focus', '🧘', 8, 0, { buff: { k: 'atk', t: 2 }, mpGain: 0.3 }),
      SK('palm', 'Stunning Palm', '🖐️', 20, 12, { type: 'w', pow: 1.2, state: { k: 'stun', t: 1 } }), SK('iron', 'Iron Body', '🪨', 40, 12, { buff: { k: 'shield', t: 3 } }), SK('hundred', 'Hundred Fists', '💥', 70, 26, { type: 'w', pow: 0.6, hits: 6 })],
    bard: [SK('inspire', 'Inspire', '🎺', 1, 6, { buff: { k: 'atk', t: 3 } }), SK('lullaby', 'Lullaby', '💤', 8, 10, { state: { k: 'sleep', t: 2 } }),
      SK('discord', 'Discord', '🎶', 20, 12, { type: 2, pow: 1.2, all: 1 }), SK('mend', 'Song of Healing', '🎵', 40, 14, { buff: { k: 'regen', t: 4 } }), SK('finale', 'Grand Finale', '🎼', 70, 28, { type: 2, pow: 2.2, all: 1 })],
    none: [SK('fire', 'Fireball', '🔥', 1, 12, { type: 2, pow: 1.3 }), SK('blade', 'Spirit blade', '🗡', 2, 12, { type: 0, pow: 1.3 }),
      SK('arrow', 'Arcane arrow', '🎯', 3, 12, { type: 1, pow: 1.3 }), SK('heal', 'Heal', '💚', 4, 15, { heal: 0.35 })],
  };
  const skillList = (v) => SKILLS[(S.classOf(v) || { id: 'none' }).id];
  S.skillList = skillList;
  const skillsOf = (v) => skillList(v).filter((s) => v.lvl >= s.lvl);
  const STATES = { poison: ['☠️', 'poisoned'], stun: ['💫', 'stunned'], sleep: ['💤', 'asleep'], mark: ['🔻', 'marked'] };
  const BUFFS = { atk: ['💪', 'attack up ×1.5'], shield: ['🛡️', 'damage taken ×0.5'], evade: ['💨', 'enemies miss'], regen: ['💚', '+8 % HP each turn'] };
  const fightMode = () => { const m = S.GM_getValue('fightMode', ''); return m === 'dice' || m === 'timed' || m === 'turns' ? m : S.GM_getValue('fightTimed', false) ? 'timed' : 'turns'; };
  S.fightMode = fightMode;
  const FIGHT_MODES = { turns: '⚔️ Turn-based', dice: '🎲 One dice roll', timed: '⏱ Timed' };
  S.FIGHT_MODES = FIGHT_MODES;
  const pickIntent = (e) => {
    if (e.ulted) return 'ult'; // ☠️ the ultimate it warned of
    if (e.charged) return 'smash';
    const sty = STYLES[e.style];
    if (e.skills && e.skills.length && !e.justSkill && Math.random() < (sty ? sty.sk : 0.3)) { // 🐾 🎭 its class's skills
      const fit = e.skills.filter((s) => !(s.heal && !s.pow && e.hp >= e.max * 0.7) && !(s.buff && e.buff[s.buff.k]));
      if (fit.length) { e.next = fit[Math.floor(Math.random() * fit.length)]; e.justSkill = true; return 'skill'; }
    }
    e.justSkill = false;
    let r = Math.random();
    for (const [k, p] of sty ? sty.w : TURN.intents) { if ((r -= p) < 0) return k; }
    return 'attack';
  };
  // 🔍 what it does after its next move – rolled ahead, shown once you have studied it
  function rollAfter(e) {
    if (e.intent === 'charge') { e.after = { i: 'smash', next: null }; return; }
    if (e.intent === 'ultc') { e.after = { i: 'ult', next: null }; return; }
    const cur = e.next, js = e.justSkill, ch = e.charged;
    e.justSkill = e.intent === 'skill';
    e.charged = false; // after a 💥 smash it has to wind up again
    const i = pickIntent(e);
    e.after = { i, next: i === 'skill' ? e.next : null };
    e.next = cur; e.justSkill = js; e.charged = ch;
  }
  function nextIntent(e) {
    if (e.big && (e.mo || 0) >= 100 && !e.ulted && !e.charged) { e.mo = 0; e.intent = 'ultc'; e.after = null; rollAfter(e); return; } // ⚡ a boss warns of its ultimate
    if (e.after && !e.charged && !e.ulted) { e.intent = e.after.i; if (e.after.next) e.next = e.after.next; e.justSkill = e.intent === 'skill'; } else e.intent = pickIntent(e);
    e.after = null;
    rollAfter(e);
  }
  const afterOf = (e) => (e.after ? (e.after.i === 'skill' && e.after.next ? [e.after.next.icon, 'uses ' + e.after.next.n] : INTENT[e.after.i]) : null);
  const moAdd = (me, n) => { me.mo = Math.min(MO.max, (me.mo || 0) + n); };
  function foeTalk(f) { // 💬 a line when it is hurt, and when it falls
    for (const e of f.foes) {
      if (!e.lines) continue;
      if (e.hp <= 0 && !e.fell) { e.fell = 1; if (e.lines.fall) tlog(f, '💬 ' + e.n + ': "' + e.lines.fall + '"'); }
      else if (e.hp > 0 && e.hp <= e.max * 0.5 && !e.hurtSaid) { e.hurtSaid = 1; if (e.lines.hurt) tlog(f, '💬 ' + e.n + ': "' + e.lines.hurt + '"'); }
    }
  }
  // ─────────── ⚔️ Deeper turn-based fights ───────────
  // 🎭 Every enemy has a style (how it fights), a class with two of its skills, a hidden weakness and three lines –
  // grown out of the story by the AI when the fight starts (script 3.68+), or drawn by the game. The place gives one or
  // two things to use once (cover, a hazard…). ⚡ Momentum fills as you fight well and unleashes your class's finisher.
  // 🔍 Study (Intelligence) reveals the weakness and what the enemy does after its next move. Items work by kind.
  const STYLES = {
    aggressive: { icon: '😠', n: 'aggressive', w: [['attack', 0.65], ['charge', 0.3], ['guard', 0.05]], sk: 0.3 },
    cautious: { icon: '🛡', n: 'cautious', w: [['attack', 0.45], ['charge', 0.15], ['guard', 0.4]], sk: 0.25 },
    treacherous: { icon: '🐍', n: 'treacherous', w: [['attack', 0.55], ['charge', 0.2], ['guard', 0.25]], sk: 0.5 },
    proud: { icon: '👑', n: 'proud', w: [['attack', 0.45], ['charge', 0.45], ['guard', 0.1]], sk: 0.2 },
    cowardly: { icon: '😰', n: 'cowardly', w: [['attack', 0.5], ['charge', 0.1], ['guard', 0.4]], sk: 0.2 },
    wild: { icon: '🐺', n: 'wild', w: [['attack', 0.6], ['charge', 0.25], ['guard', 0.15]], sk: 0.35 },
  };
  const WEAK = { 0: '⚔️ melee', 1: '🏹 ranged', 2: '✨ magic', poison: '☠️ poison', stun: '💫 stuns', sleep: '💤 sleep', mark: '🔻 marks' };
  const MO = { max: 100, guardHit: 25, weak: 20, crit: 15, hurt: 12, smashHurt: 20 }; // ⚡ momentum
  const DEEP = { hp: 1.3, hpBig: 2.0, weak: 1.5, studyBase: 0.4, studyInt: 0.05, studyFoe: 0.04, hazard: 1.2, itemHit: 1.6, bombAll: 0.9, buffT: 3 };
  // ⚡ the finisher of each class (and without one)
  const FINISHERS = {
    warrior: { n: 'Titan Strike', icon: '🗡️', type: 'w', pow: 4.2, about: 'one devastating blow' },
    paladin: { n: 'Judgment of Light', icon: '🌟', type: 2, pow: 2.4, all: 1, heal: 0.3, about: 'holy light on every enemy, and +30 % ❤️' },
    assassin: { n: 'Execution', icon: '💀', type: 'w', pow: 3.0, exec: 0.4, about: 'kills an enemy under 40 % outright, ×3 otherwise' },
    ranger: { n: 'Storm of Arrows', icon: '🌪️', type: 1, pow: 2.0, all: 1, about: 'arrows on every enemy' },
    mage: { n: 'Cataclysm', icon: '🌋', type: 2, pow: 2.8, all: 1, about: 'magic on every enemy' },
    cleric: { n: 'Miracle', icon: '😇', heal: 1, cure: 1, buff: { k: 'shield', t: 2 }, about: 'full ❤️, cured, damage halved for 2 turns' },
    monk: { n: 'Thousand Palms', icon: '🖐️', type: 'w', pow: 0.8, hits: 7, state: 'stun', about: '7 blows and a stun' },
    bard: { n: 'Encore', icon: '🎭', sleepAll: 2, buff: { k: 'atk', t: 3 }, about: 'every enemy asleep for 2 turns, your attack up' },
    none: { n: 'Desperate Strike', icon: '🔥', type: 'w', pow: 3.2, about: 'everything in one blow' },
  };
  const finisherOf = () => FINISHERS[(S.classOf(S.rpgGet()) || { id: 'none' }).id] || FINISHERS.none;
  // 🎒 what an item does in a fight, by its name (the AI names the rest once; kept)
  const ITEM_KIND_WORDS = [['escape', /\b(smoke|flash ?bang|flash powder|caltrops?)\b/i], ['attack', /\b(bomb|grenade|firebomb|explosive|dynamite|oil flask|flask of oil|molotov|throwing (knife|knives|star|axe)|darts?|shuriken|kunai)\b/i],
    ['cure', /\b(antidote|remedy|holy water|cure|panacea)\b/i], ['buff', /\b(war ?paint|stimulant|strength potion|potion of strength|rage|adrenaline|energy drink|coffee)\b/i]];
  const ITEM_KIND = { heal: ['🧪', 'heals'], cure: ['💊', 'cures poison and the like'], attack: ['💣', 'hurts the enemy'], escape: ['💨', 'gets you away for sure'], buff: ['💪', 'attack ×1.5 for 3 turns'] };
  function itemKind(it) {
    const s = it.n + ' ' + (it.d || '');
    for (const [k, re] of ITEM_KIND_WORDS) if (re.test(s)) return k;
    if (S.HEAL_WORDS.test(s)) return 'heal';
    const known = S.GM_getValue('itemKinds', {}) || {};
    return known[String(it.n).toLowerCase()] || '';
  }
  const itemAll = (it) => /\b(bomb|grenade|firebomb|explosive|dynamite|molotov|oil)\b/i.test(it.n);
  // 🎭 the game's own guess, until (or unless) the AI answers
  function foeGuess(e) {
    const j = String((e.q && (e.q.job || e.q.d || '')) || '') + ' ' + e.n;
    const cls = /guard|soldier|knight|warrior|captain|mercenar|brute|thug|bandit|pirate|berserk/i.test(j) ? (/knight|paladin|templar/i.test(j) ? 'paladin' : 'warrior')
      : /thief|rogue|assassin|cutpurse|spy|ninja/i.test(j) ? 'assassin' : /archer|hunter|ranger|sniper|scout/i.test(j) ? 'ranger'
      : /mage|wizard|witch|sorcer|warlock|necromanc|shaman/i.test(j) ? 'mage' : /priest|cleric|nun|monk(?!ey)/i.test(j) ? (/monk/i.test(j) ? 'monk' : 'cleric')
      : /bard|singer|minstrel|dancer/i.test(j) ? 'bard' : ['warrior', 'assassin', 'ranger', 'mage'][Math.floor(Math.random() * 4)];
    const style = /bandit|thug|brute|berserk|pirate/i.test(j) ? 'aggressive' : /guard|soldier|watch/i.test(j) ? 'cautious' : /thief|assassin|spy|rogue/i.test(j) ? 'treacherous'
      : /knight|captain|lord|lady|champion|master/i.test(j) ? 'proud' : ['aggressive', 'cautious', 'treacherous', 'proud', 'cowardly'][Math.floor(Math.random() * 5)];
    const types = [0, 1, 2].filter((t) => t !== e.type);
    const weak = Math.random() < 0.75 ? types[Math.floor(Math.random() * types.length)] : ['poison', 'stun', 'mark'][Math.floor(Math.random() * 3)];
    const LINES = { aggressive: ['You picked the wrong fight!', 'That… actually hurt.', 'This isn\'t over…'], cautious: ['Stay back. I\'m warning you.', 'Careful now…', 'Enough – enough!'],
      treacherous: ['Let\'s make this quick, shall we?', 'Clever. But not clever enough.', 'Curse you…'], proud: ['You dare stand against me?', 'Impossible – a scratch like that?', 'I… yield to no one…'],
      cowardly: ['W-wait, can\'t we talk about this?', 'Ow! Okay, okay!', 'Please… no more…'], wild: ['*a low growl*', '*a pained howl*', '*a last whimper*'] };
    const l = LINES[style];
    return { style, cls, weak, lines: { start: l[0], hurt: l[1], fall: l[2] } };
  }
  // 🏞 what the place offers to use once
  function placeGuess() {
    const cd = S.readCastData && S.readCastData();
    const loc = String((cd && cd.loc) || '');
    const P = [[/tavern|inn|bar\b|pub|saloon|restaurant|kitchen/i, [['Flip a table for cover', 'cover'], ['Hurl a bottle at them', 'hazard']]],
      [/forest|wood|grove|jungle|tree/i, [['Duck behind a thick tree', 'cover'], ['Kick dirt and leaves in their eyes', 'blind']]],
      [/cave|mine|tunnel|dungeon|ruin/i, [['Bring down loose rocks', 'hazard'], ['Douse the torch', 'blind']]],
      [/street|market|square|town|city|alley|road|plaza|village/i, [['Duck behind a cart', 'cover'], ['Topple a market stall onto them', 'hazard']]],
      [/shore|beach|river|lake|sea|harbor|dock|bridge/i, [['Splash water in their faces', 'blind'], ['Shove them toward the edge', 'trap']]],
      [/store|shop|mart|konbini/i, [['Hide behind the shelves', 'cover'], ['Knock a shelf over on them', 'hazard']]]];
    for (const [re, list] of P) if (re.test(loc)) return list.map(([n, k]) => ({ n, k, used: 0 }));
    return [{ n: 'Find cover', k: 'cover', used: 0 }, { n: 'Kick up dust in their eyes', k: 'blind', used: 0 }];
  }
  // 🎯 a fight with a goal other than a knockout (the AI sets one when the story calls for it)
  const GOALS = { protect: { def: 'someone', turns: 0 }, escape: { def: 'get away', turns: 3 }, hold: { def: 'help is coming', turns: 5 }, grab: { def: 'the prize', turns: 0 } };
  const goalText = (g) => (g.k === 'protect' ? 'Protect ' + g.what + ' – if they fall, you lose' : g.k === 'escape' ? 'Get away: from turn ' + g.turns + ' 🏃 Flee works for sure' : g.k === 'hold' ? 'Hold out ' + g.turns + ' turns – ' + g.what : 'Grab ' + g.what + ' (✋, Dexterity) – then it is won');
  const FEATURE = { cover: '🪵 cover – damage halved for 2 turns', hazard: '💥 hurts every enemy', blind: '🌫 the enemies miss this turn', trap: '🪤 the target loses a turn' };
  function foeSetup(e, g) { // 🎭 a style, a class with two skills, a weakness, three lines
    e.style = STYLES[g.style] ? g.style : 'aggressive';
    if (!e.q.beast) { const cls = SKILLS[g.cls] ? g.cls : 'warrior'; e.cls = cls; e.skills = SKILLS[cls].slice(0, 2); }
    if (!e.weakKnown) e.weak = g.weak === 0 || g.weak === 1 || g.weak === 2 || WEAK[g.weak] ? g.weak : 0;
    e.lines = g.lines || e.lines || {};
  }
  // ✨ the AI reads the scene: styles, classes, weaknesses, lines, the place's features, unknown items (script 3.68+)
  function fightPrep(f) {
    if (!S.scriptAtLeast(3, 68)) return;
    const known = S.GM_getValue('itemKinds', {}) || {};
    const items = S.invGet().filter((it) => !itemKind(it) && !(String(it.n).toLowerCase() in known)).map((it) => it.n).slice(0, 8);
    const humans = f.foes.filter((e) => !e.q.beast);
    const id = 'fp' + Date.now().toString(36);
    if (!S.sendCastRequest({ fightprep: { id, foes: f.foes.map((e) => ({ n: e.n, job: e.q.job || '', beast: e.q.beast ? 1 : 0, big: e.big ? 1 : 0, fate: fateOf(e.n).replace(/^\S+\s/, '') })), items } })) return;
    tlog(f, '✨ The AI reads the scene…');
    let n = 0;
    const timer = setInterval(() => {
      const a = S.readMapAnswer(id);
      if (!a && ++n < 60) return;
      clearInterval(timer);
      if (S.fight !== f || f.over || !a || !a.ok) return;
      for (const x of a.foes || []) {
        const e = f.foes.find((y) => y.n.toLowerCase() === String(x.n || '').toLowerCase()) || (humans.length === 1 && (a.foes || []).length === 1 ? humans[0] : null);
        if (!e) continue;
        const w = /melee/i.test(x.weak) ? 0 : /ranged/i.test(x.weak) ? 1 : /magic/i.test(x.weak) ? 2 : ['poison', 'stun', 'sleep', 'mark'].find((k) => new RegExp(k, 'i').test(x.weak || '')) ?? e.weak;
        foeSetup(e, { style: String(x.style || '').toLowerCase(), cls: e.q.beast ? '' : String(x.cls || '').toLowerCase(), weak: w, lines: { start: x.start || e.lines.start, hurt: x.hurt || e.lines.hurt, fall: x.fall || e.lines.fall, phase: x.phase || '' } });
        if (x.wants) e.wants = String(x.wants).slice(0, 80);
      }
      if (Array.isArray(a.place) && a.place.length) f.place = a.place.slice(0, 2).map((p) => ({ n: String(p.n).slice(0, 50), k: FEATURE[p.k] ? p.k : 'cover', used: 0 }));
      if (a.goal && GOALS[a.goal.k] && f.turn.n <= 1 && !f.goal) { // 🎯 when the story calls for more than a knockout
        const g = a.goal;
        f.goal = { k: g.k, what: String(g.what || '').slice(0, 60) || GOALS[g.k].def, turns: Math.max(2, Math.min(8, Number(g.turns) || GOALS[g.k].turns || 0)) };
        if (g.k === 'protect') { const me = f.side[0]; f.ward = { n: f.goal.what, hp: Math.round(me.max * 0.6), max: Math.round(me.max * 0.6) }; }
        tlog(f, '🎯 ' + goalText(f.goal));
      }
      if (a.items && typeof a.items === 'object') { const kk = { ...(S.GM_getValue('itemKinds', {}) || {}) }; for (const [nm, k] of Object.entries(a.items)) kk[String(nm).toLowerCase()] = ITEM_KIND[k] ? k : 'none'; S.GM_setValue('itemKinds', kk); }
      tlog(f, '✨ ' + f.foes.map((e) => STYLES[e.style].icon + ' ' + e.n + ' fights ' + STYLES[e.style].n + (e.wants ? ' – wants ' + e.wants : '')).join(' · '));
      const first = f.foes.find((e) => e.lines && e.lines.start && !e.said);
      if (first && f.turn.n <= 1) { first.said = 1; tlog(f, '💬 ' + first.n + ': "' + first.lines.start + '"'); }
      drawFight();
    }, 500);
  }
  // ─────────── 💔 Morale, 🗣 talk, and endings other than a knockout ───────────
  // Every enemy has 💔 morale as well as ❤️: it falls with the damage it takes, when an ally of its falls, and when you
  // intimidate it. At zero it acts by its style – the coward runs, the proud one fights on, the treacherous one pretends to
  // give up, the rest surrender. Then you decide: spare, capture, let go, take their purse, or take them in – and the
  // story tells it. Who was spared, captured or taken in is remembered.
  const MORALE = { hurt: 60, allyDown: 25, proud: 0.5, coward: 1.3, persuadeAt: 30, phase: 30, taunt: 5, open: 1.3, scare: 35 };
  const TALK = {
    taunt: { icon: '😤', n: 'Taunt', base: 0.45, tip: 'It comes at you – no guarding – and takes ×1.3 damage this turn' },
    intimidate: { icon: '😠', n: 'Intimidate', base: 0.35, tip: 'Breaks its will: −35 💔 morale' },
    persuade: { icon: '🕊', n: 'Persuade', base: 0.35, tip: 'Talk it into giving up – only once its 💔 morale is low (30 or less)' },
  };
  const TALK_STYLE = { aggressive: { taunt: 0.2 }, cowardly: { intimidate: 0.25, persuade: 0.2 }, proud: { intimidate: -0.25, persuade: -0.25, taunt: 0.15 }, cautious: { taunt: -0.2, persuade: 0.1 }, treacherous: { persuade: -0.1 }, wild: { persuade: -0.5, taunt: 0.1 } };
  const talkChance = (e, k) => Math.max(0.1, Math.min(0.95, TALK[k].base + 0.06 * (S.rpgGet().cha || 0) - 0.04 * (e.s || 1) + ((TALK_STYLE[e.style] || {})[k] || 0)));
  const FATES = {
    spare: { icon: '🤝', n: 'Spare them', note: 'owes you their life', tip: 'They walk away owing you their life – they may come back to help' },
    capture: { icon: '⛓', n: 'Take them prisoner', note: 'your prisoner', tip: 'Tie them up – a 📜 quest counts them, and the story decides what comes of it' },
    letgo: { icon: '🚪', n: 'Let them go', note: 'let go', tip: 'No more fighting – they leave' },
    take: { icon: '💰', n: 'Take their purse', note: 'robbed by you', tip: 'Their money is yours' },
    recruit: { icon: '🫂', n: 'Take them in', note: 'joined you', tip: 'They join you – the story makes them a companion' },
  };
  const fateOf = (name) => { const v = S.rpgGet(); const x = (v.fates || {})[String(name || '').toLowerCase()]; return !x ? '' : FATES[x.f] ? FATES[x.f].icon + ' ' + FATES[x.f].note : x.f === 'fled' ? '🏃 fled from you' : x.f === 'betrayed' ? '🐍 tricked you and ran' : x.f === 'biz' ? '🏯 joined your business' : ''; };
  S.fateOf = fateOf;
  function fateSave(list, fate) { // 🧠 remembered: who was spared, captured, taken in…
    const v = S.rpgGet();
    const fates = { ...(v.fates || {}) };
    for (const e of list) fates[String(e.n).toLowerCase()] = { f: fate, at: Date.now() };
    S.rpgSet({ ...v, fates });
  }
  // 🔥 important enemies (a quest's, a boss, a strong one): a second phase at half ❤️, and ⚡ an ultimate they warn of
  const BOSS = { phaseAt: 0.5, moTurn: 20, moHit: 10, ult: 3, help: 0.4 };
  const liveOf = (f) => f.foes.filter((e) => e.hp > 0 && !e.out);
  function moraleHit(e, n) {
    if (!e || e.out || e.hp <= 0 || !n) return;
    const k = e.style === 'proud' ? MORALE.proud : e.style === 'cowardly' ? MORALE.coward : 1;
    e.mor = Math.max(0, Math.round((e.mor ?? 100) - (n / e.max) * MORALE.hurt * k));
    if (e.big) e.mo = Math.min(100, (e.mo || 0) + BOSS.moHit);
  }
  // at zero morale: by its style
  function moraleCheck(f) {
    for (const e of liveOf(f)) {
      if ((e.mor ?? 100) > 0) continue;
      if (e.style === 'proud' || (e.big && e.style !== 'cowardly' && e.phase !== 2)) { if (!e.fightsOn) { e.fightsOn = 1; e.buff.atk = 3; tlog(f, '👑 ' + e.n + ' refuses to give up – and fights harder!'); } continue; }
      if (e.style === 'cowardly' || e.style === 'wild') { e.out = 'fled'; tlog(f, '🏃 ' + e.n + ' turns and runs!'); }
      else { e.out = 'surr'; if (e.style === 'treacherous') e.fake = 1; tlog(f, '🏳 ' + e.n + (e.style === 'treacherous' ? ' drops their weapon and begs for mercy…' : ' gives up!')); }
      for (const o of liveOf(f)) o.mor = Math.max(0, (o.mor ?? 100) - (o.style === 'proud' ? 10 : MORALE.allyDown));
    }
  }
  function fallCheck(f) { // an enemy down: the others lose heart
    for (const e of f.foes) if (e.hp <= 0 && !e.out && !e.downSeen) { e.downSeen = 1; for (const o of liveOf(f)) o.mor = Math.max(0, (o.mor ?? 100) - (o.style === 'proud' ? 10 : MORALE.allyDown)); }
  }
  // 🔥 the second phase
  function bossPhase(f) {
    for (const e of liveOf(f)) {
      if (!e.big || e.phase === 2 || e.hp > e.max * BOSS.phaseAt) continue;
      e.phase = 2;
      e.mor = Math.min(100, (e.mor ?? 100) + MORALE.phase);
      e.buff.atk = 3;
      const more = (SKILLS[e.cls] || []).find((s) => !(e.skills || []).some((x) => x.id === s.id) && (s.pow || s.state || s.buff));
      if (more) e.skills = [...(e.skills || []), more];
      tlog(f, '🔥 ' + e.n + ' gets serious!' + (e.lines && e.lines.phase ? ' "' + e.lines.phase + '"' : '') + (more ? ' – ' + more.icon + ' ' + more.n : ''));
      if (Math.random() < BOSS.help && f.foes.length < 4) { // 📯 reinforcements
        const p = fightGang(e.q.job || 'thug', 1, {})[0];
        if (p) {
          const v = S.rpgGet(), s = Math.max(1, (e.s || 2) - 1), lv = S.foeLevel(v.lvl, s), hp = Math.round(S.RPG.foeHp(s) * S.foeScale(lv) * DEEP.hp);
          const n = { q: p, n: p.n, hp, max: hp, dmg: Math.round(S.RPG.foeDmg(s) * S.foeScale(lv) * TURN.foeHit), type: S.foeType(p), s, lv, st: {}, buff: {}, mor: 80 };
          foeSetup(n, foeGuess(n)); n.intent = pickIntent(n); rollAfter(n);
          f.foes.push(n);
          tlog(f, '📯 ' + n.n + ' comes to help ' + e.n + '!');
        }
      }
    }
  }
  // 🔗 Chains, 💥 reactions, 🧱 posture. A different damaging move than last turn builds a chain (+10% a link, up to 3;
  // the same move twice breaks it). Reactions: a blow on a 💤 sleeper is an AMBUSH, ⚔️ melee on a 💫 stunned one a SHATTER,
  // ✨ magic on a ☠️ poisoned one DETONATES the poison, 🏹 ranged on a 🔻 marked one PINS it (the mark lasts longer). Every
  // blow also wears down the enemy's posture – more on its weak spot, on a critical, against its guard, with a reaction;
  // full: its guard BREAKS – it loses its turn, takes more damage until your next turn ends, and a wind-up or an
  // ULTIMATE it was preparing is interrupted.
  const COMBO = { chain: 0.1, chainMax: 3, mo: 10, ambush: 1.6, shatter: 1.4, detonate: 0.12, pinMax: 3 };
  const POSTURE = { max: 100, big: 160, hit: 20, weak: 2, crit: 1.5, strong: 1.3, guard: 1.5, react: 1.5, multi: 0.6, ally: 8, dmg: 1.5, rest: 3 };
  function postureHit(f, e, amt) { // → true when its guard breaks
    if (!f.turn || e.hp <= 0 || e.out || e.breakWait || !e.posMax) return false;
    e.pos = Math.min(e.posMax, (e.pos || 0) + Math.round(amt));
    if (e.pos < e.posMax) return false;
    e.pos = 0; e.broken = 2; e.breakWait = POSTURE.rest; e.st.stun = Math.max(e.st.stun || 0, 1);
    const cut = e.intent === 'ult' || e.intent === 'ultc' ? 'its ULTIMATE' : e.intent === 'smash' || e.intent === 'charge' ? 'its wind-up' : '';
    if (cut) { e.intent = 'attack'; e.charged = false; e.ulted = 0; e.mo = 0; }
    moAdd(f.side[0], COMBO.mo);
    f.turn.notes.push('🧱 ' + e.n + '\'s guard BREAKS – it loses its turn and is wide open (damage ×' + POSTURE.dmg + ')' + (cut ? ' – ' + cut + ' is interrupted!' : '.'));
    return true;
  }
  // 🛡 Your party takes orders (a click, it does not use your turn): ⚔ Focus – they strike who you aim at; 🛡 Protect – they
  // strike at half strength and step in front of blows meant for you; 💚 Support – they hold back and help, each by what
  // they are (a cleric or bard heals, a mage gives MP, an archer or assassin marks your target, a fighter covers you).
  // With the ⚡ momentum full you can spend it on a DUO strike with one of them instead of your own finisher.
  const ORDERS = { focus: ['⚔', 'Focus', 'your party strikes who you aim at'], protect: ['🛡', 'Protect', 'they strike at half strength and step in front of blows meant for you'],
    support: ['💚', 'Support', 'they hold back and help: a cleric heals, a mage gives MP, an archer marks your target, a fighter covers you'] };
  const PARTYCMD = { protectDmg: 0.5, aim: { focus: 0.3, protect: 0.6, support: 0.15 }, protectTake: 0.7, heal: 0.12, mp: 6, cover: 0.8, duoYou: 2.0, duoAlly: 3.0, duoPosture: 80 };
  const allyRole = (a) => (a.cls === 'cleric' || a.cls === 'bard' ? 'heal' : a.cls === 'mage' ? 'mp' : a.cls === 'ranger' || a.cls === 'assassin' ? 'mark' : a.cls ? 'cover' : a.type === 2 ? 'mp' : a.type === 1 ? 'mark' : 'cover');
  const ROLE_TIP = { heal: 'heals', mp: 'gives MP', mark: 'marks the target', cover: 'covers you' };
  // 🌪 A twist. Once in a fight that lasts, the AI reads the story and makes something happen in the middle of it – and you
  // choose how to answer. The kinds are the game's (so each choice does something); the words, the names and what fits the
  // story are the AI's: reinforcements arrive, the place turns dangerous, the enemy offers a deal, someone of the story
  // comes to help, the enemy leaves an opening.
  const TWIST = { turn: 2, wait: 45, mo: 40, flat: 0.15, hazard: 1.3, push: 1.7, pushSelf: 0.12, deal: 15, spur: 50, rest: 0.15, restMp: 0.3, press: 60 };
  const TWISTS = {
    reinforce: { icon: '📯', a: ['⚔ Stand your ground', 'They join the fight – and the danger fires you up (⚡ +' + TWIST.mo + ')'], b: ['🏃 Break away now', 'You use the moment to get away: the fight ends, no reward and no cost'] },
    hazard: { icon: '🔥', a: ['🤸 Dive clear', 'Dexterity: clear of it, only they are caught – or you are caught too'], b: ['💥 Drive them into it', 'They take much more – and you take some of it yourself'] },
    offer: { icon: '🤝', a: ['🤝 Take the deal', 'The fight ends here, on their terms'], b: ['✋ Refuse', 'They fight on in a rage (attack up) – but their heart is no longer in it (💔)'] },
    ally: { icon: '🛡', a: ['🤝 Fight together', 'They fight at your side until this fight is over'], b: ['✋ Stay back!', 'They keep out of it – and you fight like someone who has people to protect (⚡ +' + TWIST.spur + ', attack up)'] },
    opening: { icon: '🎯', a: ['⚔ Press the attack', 'Every enemy is marked and their guard shaken'], b: ['😮‍💨 Catch your breath', '+' + Math.round(TWIST.rest * 100) + '% ❤️ and +' + Math.round(TWIST.restMp * 100) + '% MP'] },
  };
  const intentOf = (e) =>(e.intent === 'skill' && e.next ? [e.next.icon, 'uses ' + e.next.n] : INTENT[e.intent]);
  const INTENT = { ultc: ['☠️', 'gathers all its power – ULTIMATE next turn'], ult: ['☠️', 'ULTIMATE ×' + 3], skill: ['✨', 'uses a skill'], attack: ['🗡', 'attacks'], charge: ['💢', 'winds up a heavy blow'], smash: ['💥', 'SMASH ×' + TURN.smash], guard: ['🛡', 'guards (takes half)'] };
  function turnStart(f, v) { // the fight becomes turn-based
    const me = f.side[0];
    me.hp = v.hp; me.max = S.heroHp(v); me.mp = me.mpMax = S.heroMana(v);
    me.buff = {}; me.dex = v.dex;
    me.dmgBy = [0, 1, 2].map((t) => (t === v.type ? S.heroDmg(v) : S.heroDmg(v, t))); // your weapon's attack, and the others' for skills of another type
    f.side = [me, ...f.side.slice(1)]; // 🛡 your party fights along: each strikes once a turn, and enemies sometimes go for them
    f.spells = [];
    me.st = {};
    for (const e of f.foes) {
      e.dmg = Math.round(e.dmg * TURN.foeHit); e.st = {}; e.buff = {};
      const b = e.q.beast && BEAST_BY[e.q.beast];
      if (b) { e.cls = b.cls; e.icon = b.icon; e.skills = SKILLS[b.cls].filter((s, i) => !i || s.lvl <= e.lv); }
      // ⏳ longer fights: an ordinary enemy lasts 4–6 turns, an important one (a quest's, a boss, a strong one) 8–12
      const big = !!(e.q.foe || e.q.boss || e.s >= 4);
      e.big = big;
      e.hp = e.max = Math.max(1, Math.round(e.max * (big ? DEEP.hpBig : DEEP.hp)));
      const g = foeGuess(e);
      if (b) g.style = 'wild';
      foeSetup(e, g);
      e.mor = 100; e.mo = 0; // 💔 morale, ⚡ a boss's momentum
      e.pos = 0; e.posMax = big ? POSTURE.big : POSTURE.max; // 🧱 its guard
      e.intent = pickIntent(e);
      rollAfter(e);
    }
    me.mo = 0; // ⚡
    me.chain = 0; me.lastMove = ''; // 🔗
    f.order = 'focus'; f.fx = []; // 🛡 the party's order; 🎬 what to show
    f.place = placeGuess(); // 🏞
    f.turn = { n: 1, log: ['⚔️ ' + fightFoeNames(f) + (f.foes.length > 1 ? ' face you.' : ' faces you.') + ' Choose what to do.'], skills: skillsOf(v), start: v.hp, busy: false, notes: [] };
    const e0 = f.foes.find((e) => !e.q.beast);
    if (e0 && !S.scriptAtLeast(3, 68)) { e0.said = 1; tlog(f, '💬 ' + e0.n + ': "' + e0.lines.start + '"'); }
    fightPrep(f);
  }
  function twistFoe(f, who, s) { // someone new on their side, set up as the fight's first enemies were
    const v = S.rpgGet();
    const q = { id: 'tw' + Date.now().toString(36), n: who.n, g: '', job: who.job || 'fighter', gang: 1, s, c: '#a8443c' };
    const lv = S.foeLevel(v.lvl, s), sc = S.foeScale(lv), hp0 = Math.round(S.RPG.foeHp(s) * sc);
    const e = { q, n: q.n, hp: hp0, max: hp0, dmg: Math.round(S.RPG.foeDmg(s) * sc * TURN.foeHit), type: S.foeType(q), s, lv, next: 0, st: {}, buff: {}, big: false };
    e.hp = e.max = Math.max(1, Math.round(e.max * DEEP.hp));
    foeSetup(e, foeGuess(e));
    e.mor = 100; e.mo = 0; e.pos = 0; e.posMax = POSTURE.max;
    e.intent = pickIntent(e);
    rollAfter(e);
    return e;
  }
  function twistAsk(f) { // once a fight, after its second turn
    if (f.twist || f.mode || !f.turn || !S.scriptAtLeast(3, 68)) return;
    f.twist = { state: 'asked' };
    const id = 'ft' + Date.now().toString(36);
    const pct = (a) => Math.round((a.hp / a.max) * 100);
    if (!S.sendCastRequest({ fighttwist: { id, turn: f.turn.n, hero: pct(f.side[0]), party: f.side.slice(1).filter((a) => a.hp > 0).map((a) => a.n),
      foes: liveOf(f).map((e) => ({ n: e.n, job: e.q.beast || e.q.job || '', hp: pct(e), boss: e.big ? 1 : 0, beast: e.q.beast ? 1 : 0 })), kinds: Object.keys(TWISTS), skip: f.foes.map((e) => e.n).concat(f.side.slice(1).map((a) => a.n)) } })) { f.twist.state = 'none'; return; }
    let n = 0;
    const timer = setInterval(() => {
      const a = S.readMapAnswer(id);
      if (!a && ++n < TWIST.wait) return;
      clearInterval(timer);
      if (S.fight !== f) return;
      if (f.over || !a || !a.ok || !TWISTS[a.kind] || !a.text || ((a.kind === 'reinforce' || a.kind === 'ally') && !(a.who && a.who.n))) { f.twist.state = 'none'; return; }
      f.twist = { state: 'open', kind: a.kind, text: String(a.text).slice(0, 220), who: a.who ? { n: String(a.who.n).slice(0, 30), job: String(a.who.job || '').slice(0, 40) } : null, offer: String(a.offer || '').slice(0, 160) };
      drawFight();
    }, 1000);
  }
  function twistApply(pick) { // your answer to it (it does not use your turn)
    const f = S.fight;
    if (!f || f.over || !f.twist || f.twist.state !== 'open') return;
    const t = f.twist, me = f.side[0];
    const top = liveOf(f).slice().sort((x, y) => y.s - x.s)[0] || f.foes[0];
    t.state = 'done';
    f.fx = [];
    let did = '';
    const hurtAll = (mult) => { const parts = []; for (const e of liveOf(f)) { const n = Math.max(1, Math.round(me.dmgBy[me.type] * mult * (0.85 + Math.random() * 0.3))); e.hp = Math.max(0, e.hp - n); delete e.st.sleep; moraleHit(e, n); fx(f, { t: e, n, big: 1 }); parts.push(e.n + ' ' + n); } return parts.join(', '); };
    const own = (part) => { const n = Math.round(me.max * part); me.hp = Math.max(1, me.hp - n); fx(f, { t: me, n }); return n; };
    if (t.kind === 'reinforce') {
      if (pick === 'b') { f.fled = true; f.twistNote = t.text + ' The protagonist used the moment to break away.'; tlog(f, '🏃 You break away before ' + t.who.n + ' can close in.'); turnFinish(f, null); return; }
      const e = twistFoe(f, t.who, Math.max(1, top.s - 1));
      f.foes.push(e);
      moAdd(me, TWIST.mo);
      did = 'stood their ground';
      tlog(f, '📯 ' + e.n + (e.q.job ? ' the ' + e.q.job : '') + ' joins them! (⚡ +' + TWIST.mo + ')');
    } else if (t.kind === 'hazard') {
      if (pick === 'a') {
        const ok = Math.random() < Math.max(0.2, Math.min(0.9, 0.45 + 0.06 * (me.dex || 0)));
        const lost = ok ? 0 : own(TWIST.flat);
        const p = hurtAll(ok ? TWIST.hazard : TWIST.hazard / 2);
        did = ok ? 'dived clear of it' : 'was caught in it too';
        tlog(f, (ok ? '🤸 You dive clear – ' : '🤸 Too slow: −' + lost + ' ❤️ – ') + p + '.');
      } else { const lost = own(TWIST.pushSelf); const p = hurtAll(TWIST.push); did = 'drove the enemy into it, at a price'; tlog(f, '💥 You drive them into it (−' + lost + ' ❤️): ' + p + '.'); }
    } else if (t.kind === 'offer') {
      if (pick === 'a') {
        const v = S.rpgGet();
        const cost = Math.min(v.money, TWIST.deal * top.s);
        S.rpgSet({ ...v, money: v.money - cost });
        f.fled = true; f.dealt = { cost, text: t.offer || t.text };
        f.twistNote = t.text + ' The protagonist took the deal' + (cost ? ' and paid ' + cost + ' gold' : '') + '.';
        tlog(f, '🤝 You take the deal' + (cost ? ' (−' + cost + ' 💰)' : '') + '.');
        turnFinish(f, null);
        return;
      }
      top.buff.atk = 4; top.mor = Math.max(0, (top.mor ?? 100) - 25);
      did = 'refused the deal';
      tlog(f, '✋ You refuse. ' + top.n + ' comes at you in a rage (💪) – but shaken (💔 ' + top.mor + ').');
    } else if (t.kind === 'ally') {
      if (pick === 'a') {
        const v = S.rpgGet();
        const hp = Math.max(30, Math.round(S.heroHp(v) * ((S.PARTY || {}).hp || 0.6)));
        f.side.push({ n: t.who.n, ally: 1, guest: 1, cls: '', hp, max: hp, dmg: Math.max(4, Math.round(S.heroDmg(v) * ((S.PARTY || {}).dmg || 0.5))), type: S.foeType({ n: t.who.n, job: t.who.job || '', lore: 1 }) });
        did = 'fought on together with ' + t.who.n;
        tlog(f, '🛡 ' + t.who.n + ' fights at your side!');
      } else { moAdd(me, TWIST.spur); me.buff.atk = 3; did = 'told ' + t.who.n + ' to stay back'; tlog(f, '✋ "Stay back!" – you fight for two now (⚡ +' + TWIST.spur + ', 💪).'); }
    } else if (pick === 'a') {
      for (const e of liveOf(f)) { e.st.mark = Math.max(e.st.mark || 0, 2); postureHit(f, e, TWIST.press); }
      did = 'pressed the attack';
      tlog(f, '🎯 You press them: marked, their guard shaken.');
    } else {
      const h = Math.min(me.max - me.hp, Math.round(me.max * TWIST.rest)), g = Math.min(me.mpMax - me.mp, Math.round(me.mpMax * TWIST.restMp));
      me.hp += h; me.mp += g;
      if (h) fx(f, { t: me, heal: h });
      did = 'used the moment to catch their breath';
      tlog(f, '😮‍💨 A breath: +' + h + ' ❤️, +' + g + ' MP.');
    }
    for (const n of f.turn.notes.splice(0)) tlog(f, n);
    f.twistNote = t.text + ' The protagonist ' + did + '.';
    fallCheck(f); moraleCheck(f);
    if (!liveOf(f).length) { turnFinish(f, true); return; }
    fightAim(f);
    drawFight();
  }
  // 🎬 The show. What happens in a round is noted as it is worked out (who strikes whom, for how much) and then played on
  // the stage above the bars: the striker lunges, the one struck flinches, the number flies up, a critical or a smash
  // shakes the card. It never makes you wait – your next move cuts it short.
  const fx = (f, o) => { if (f && f.fx) f.fx.push(o); };
  function battleCss(d) {
    if (d.getElementById('nai-il-battle-css')) return;
    const s = d.createElement('style');
    s.id = 'nai-il-battle-css';
    s.textContent = `
.nai-il-map-fight{max-height:calc(100% - 12px);overflow-y:auto;box-sizing:border-box;scrollbar-width:thin}
.nai-il-map-fight .tstage{position:relative;display:flex;align-items:flex-end;justify-content:space-between;gap:10px;height:96px;margin:0 0 8px;padding:6px 14px 8px;flex:0 0 auto;border-radius:10px;overflow:hidden;
  background:linear-gradient(#27324d 0,#27324d 58%,#3b4a35 58%,#2c3828 100%)}
.nai-il-map-fight .tstage .tside{display:flex;align-items:flex-end;gap:6px}
.nai-il-map-fight .tstage .tf{position:relative;display:flex;flex-direction:column;align-items:center;transition:transform .12s ease-out}
.nai-il-map-fight .tstage .tf canvas{width:46px;height:58px;image-rendering:pixelated;animation:nai-il-bob 1.6s ease-in-out infinite;transform-origin:50% 100%}
.nai-il-map-fight .tstage .tf.ally canvas{width:34px;height:42px}
.nai-il-map-fight .tstage .tf .emo{font-size:40px;line-height:58px;height:58px;filter:drop-shadow(0 2px 2px rgba(0,0,0,.5))}
.nai-il-map-fight .tstage .tf.foe{cursor:pointer}
.nai-il-map-fight .tstage .tf.aim canvas,.nai-il-map-fight .tstage .tf.aim .emo{filter:drop-shadow(0 0 3px #ffe36e) drop-shadow(0 0 2px #ffe36e)}
.nai-il-map-fight .tstage .tf .int{position:absolute;top:-4px;left:50%;transform:translateX(-50%);font-size:15px;line-height:1;background:rgba(10,12,20,.75);border-radius:8px;padding:1px 4px;white-space:nowrap}
.nai-il-map-fight .tstage .tf .pos{width:38px;height:4px;margin-top:2px;border-radius:2px;background:rgba(255,255,255,.18);overflow:hidden}
.nai-il-map-fight .tstage .tf .pos i{display:block;height:100%;background:#ffb74a}
.nai-il-map-fight .tstage .tf.broken canvas,.nai-il-map-fight .tstage .tf.broken .emo{animation:none;transform:rotate(14deg);filter:drop-shadow(0 0 4px #ffb74a) saturate(.6)}
.nai-il-map-fight .tstage .tf.broken .pos i{background:#ff5d4a;width:100%!important}
.nai-il-map-fight .tstage .tf.down canvas,.nai-il-map-fight .tstage .tf.down .emo{animation:none;transform:rotate(86deg) translateX(-6px);opacity:.45;filter:grayscale(.8)}
.nai-il-map-fight .tstage .tside.r .tf.down canvas,.nai-il-map-fight .tstage .tside.r .tf.down .emo{transform:rotate(-86deg) translateX(6px)}
.nai-il-map-fight .tstage .tf.gone{opacity:.3}
.nai-il-map-fight .tstage .tside.l .tf.lunge{animation:nai-il-tl .32s ease-out 1}
.nai-il-map-fight .tstage .tside.r .tf.lunge{animation:nai-il-tr .32s ease-out 1}
.nai-il-map-fight .tstage .tf.struck{animation:nai-il-ts .34s ease-out 1}
.nai-il-map-fight .tstage .tf .num{position:absolute;left:50%;top:6px;transform:translateX(-50%);font:800 15px sans-serif;color:#fff;text-shadow:0 1px 0 #000,0 0 4px #000;white-space:nowrap;pointer-events:none;animation:nai-il-tn .9s ease-out 1 forwards}
.nai-il-map-fight .tstage .tf .num.crit{font-size:21px;color:#ffd43b}
.nai-il-map-fight .tstage .tf .num.heal{color:#7dffa0}
.nai-il-map-fight .tstage .tf .num.tag{top:26px;font-size:12px;color:#ff9d5c;animation-duration:1.1s}
.nai-il-map-fight .tstage .tbanner{position:absolute;left:0;right:0;top:30%;padding:6px 0;text-align:center;font:800 17px Georgia,serif;letter-spacing:.06em;color:#ffe9a8;background:linear-gradient(90deg,transparent,rgba(120,20,20,.92) 18%,rgba(120,20,20,.92) 82%,transparent);
  text-shadow:0 2px 3px #000;pointer-events:none;animation:nai-il-tb 2.4s ease-in-out 1 forwards}
.nai-il-map-fight .tstage .tbanner small{display:block;font:600 11px sans-serif;letter-spacing:.12em;opacity:.85}
.nai-il-map-fight.shake{animation:nai-il-tk .3s linear 1}
.nai-il-map-fight .orders{display:flex;align-items:center;gap:5px;margin:0 0 6px;font-size:12px}
.nai-il-map-fight .orders button{padding:3px 8px!important;font-size:12px!important;opacity:.65}
.nai-il-map-fight .orders button.on{opacity:1;background:#2f6f4a!important;border-color:#9fe6b8!important}
.nai-il-map-fight .twist{margin:6px 0;padding:9px 10px;border-radius:10px;background:linear-gradient(135deg,rgba(120,70,10,.55),rgba(70,20,90,.55));border:1px solid rgba(255,215,130,.6)}
.nai-il-map-fight .twist p{margin:0 0 8px;font:600 14px/1.4 Georgia,serif;color:#fff3cf}
.nai-il-map-fight .twist small{display:block;opacity:.8;margin-bottom:8px}
@keyframes nai-il-tl{0%{transform:translateX(0)}40%{transform:translateX(26px)}100%{transform:translateX(0)}}
@keyframes nai-il-tr{0%{transform:translateX(0)}40%{transform:translateX(-26px)}100%{transform:translateX(0)}}
@keyframes nai-il-ts{0%{transform:translateX(0);filter:brightness(3)}25%{transform:translateX(5px)}50%{transform:translateX(-5px);filter:brightness(1.6)}75%{transform:translateX(3px)}100%{transform:translateX(0);filter:none}}
@keyframes nai-il-tn{0%{opacity:0;margin-top:8px}15%{opacity:1}100%{opacity:0;margin-top:-26px}}
@keyframes nai-il-tb{0%{opacity:0;transform:translateX(-40%)}14%{opacity:1;transform:translateX(0)}78%{opacity:1;transform:translateX(0)}100%{opacity:0;transform:translateX(30%)}}
@keyframes nai-il-tk{0%,100%{margin-left:0}20%{margin-left:-6px}40%{margin-left:6px}60%{margin-left:-4px}80%{margin-left:3px}}
@media (prefers-reduced-motion:reduce){.nai-il-map-fight .tstage .tf,.nai-il-map-fight .tstage .tf canvas,.nai-il-map-fight.shake{animation:none!important}}`;
    (d.head || d.documentElement).appendChild(s);
  }
  function turnStage(f) { // the fighters: you and your party on the left, they on the right
    const d = f.host.d;
    battleCss(d);
    const looks = f.looks || (f.looks = fightLooks(f.q));
    const spr = (look, dir) => { const c = d.createElement('canvas'); c.width = 16; c.height = 20; S.mapSpriteDraw(c, look, dir, 0); return c; };
    const wrap = (who, cls, body) => { const w = d.createElement('div'); w.className = 'tf ' + cls; w.appendChild(body); who._el = w; return w; };
    const stage = d.createElement('div');
    stage.className = 'tstage';
    const L = d.createElement('div'); L.className = 'tside l';
    const R = d.createElement('div'); R.className = 'tside r';
    for (const a of f.side.slice(1)) { const w = wrap(a, 'ally' + (a.hp <= 0 ? ' down' : ''), spr(looks.ally(a.n), 'right')); w.title = a.n; L.appendChild(w); }
    L.appendChild(wrap(f.side[0], 'me' + (f.side[0].hp <= 0 ? ' down' : ''), spr(looks.hero, 'right')));
    f.foes.forEach((e, j) => {
      const body = e.q.beast && e.icon ? Object.assign(d.createElement('span'), { className: 'emo', textContent: e.icon }) : e.q.thing ? Object.assign(d.createElement('span'), { className: 'emo', textContent: '🎯' }) : spr(e.look || (e.look = looks.foeOf(e.q)), 'left');
      const up = e.hp > 0 && !e.out;
      const w = wrap(e, 'foe' + (e.hp <= 0 ? ' down' : e.out ? ' gone' : '') + (up && e.broken ? ' broken' : '') + (up && f.foes.length > 1 && j === f.target ? ' aim' : ''), body);
      w.title = e.n;
      if (up) {
        const it = d.createElement('span'); it.className = 'int'; it.textContent = e.st.stun ? '💫' : e.st.sleep ? '💤' : intentOf(e)[0]; w.appendChild(it);
        const p = d.createElement('span'); p.className = 'pos'; p.title = 'Its guard: ' + (e.broken ? 'BROKEN' : Math.round(((e.pos || 0) / e.posMax) * 100) + '% worn down'); const pi = d.createElement('i'); pi.style.width = Math.round(((e.pos || 0) / e.posMax) * 100) + '%'; p.appendChild(pi); w.appendChild(p);
        w.addEventListener('click', (ev) => { ev.stopPropagation(); if (f.foes.length > 1) { f.target = j; drawFight(); } });
      }
      R.appendChild(w);
    });
    stage.append(L, R);
    if (!f.turn.intro) { // 👑 someone who matters is announced
      f.turn.intro = 1;
      const b = f.foes.find((e) => e.q.boss) || f.foes.find((e) => e.big && !e.q.beast) || f.foes.find((e) => e.big);
      if (b) { const bn = d.createElement('div'); bn.className = 'tbanner'; bn.textContent = b.n; const sm = d.createElement('small'); sm.textContent = (b.q.boss ? '👑 ' : '⚔ ') + String(b.q.beast || b.q.job || 'a dangerous opponent').toUpperCase(); bn.appendChild(sm); stage.appendChild(bn); }
    }
    return stage;
  }
  function playFx(f) {
    const list = f.fx || [];
    f.fx = [];
    const win = f.host.d.defaultView || window;
    if (f.fxTimer) { win.clearTimeout(f.fxTimer); f.fxTimer = 0; }
    if (!list.length) return;
    const d = f.host.d;
    const gap = Math.max(110, Math.min(300, 2600 / list.length));
    const again = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
    let i = 0;
    const next = () => {
      f.fxTimer = 0;
      if (S.fight !== f || !f.el.isConnected) return;
      const o = list[i++];
      if (!o) return;
      const A = o.a && o.a._el, T = o.t && o.t._el;
      if (A && A.isConnected) again(A, 'lunge');
      if (T && T.isConnected) {
        if (o.n && !o.miss) again(T, 'struck');
        const pop = (text, cls) => { const p = d.createElement('span'); p.className = 'num' + (cls ? ' ' + cls : ''); p.textContent = text; T.appendChild(p); win.setTimeout(() => p.remove(), 1100); };
        if (o.miss) pop('miss'); else if (o.heal) pop('+' + o.heal, 'heal'); else if (o.n) pop(String(o.n), o.crit || o.big ? 'crit' : '');
        if (o.broke) pop('BREAK!', 'tag'); else if (o.react) pop(o.react, 'tag');
      }
      if (o.crit || o.big || o.broke) again(f.el, 'shake');
      f.fxTimer = win.setTimeout(next, gap);
    };
    next();
  }
  const tlog = (f, line) => { f.turn.log.push(line); if (f.turn.log.length > 6) f.turn.log.shift(); };
  function turnHit(f, e, skill) { // your blow on one enemy: the damage done
    const me = f.side[0];
    const type = !skill || skill.type === 'w' ? me.type : skill.type;
    let pow = skill ? skill.pow || 0 : 1;
    if (skill && skill.exec && e.hp / e.max < skill.exec[0]) pow *= skill.exec[1];
    let n = me.dmgBy[type] * pow * S.typeMult(type, e.type) * (0.85 + Math.random() * 0.3);
    const weak = pow > 0 && e.weak === type; // 🎯 its weakness
    if (weak) n *= DEEP.weak;
    const critP = 0.05 + 0.01 * (me.dex || 0) + (skill && skill.crit || 0);
    const crit = Math.random() < critP;
    if (crit) n *= TURN.crit;
    if (me.buff.atk) n *= 1.5;
    if (e.st.mark) n *= 1.5;
    const guarding = !e.open && e.intent === 'guard';
    if (e.open) n *= MORALE.open; // 😤 taunted: wide open
    else if (guarding) n *= TURN.guard;
    if (e.buff && e.buff.shield) n *= 0.5;
    if (e.buff && e.buff.evade && Math.random() < 0.75) { fx(f, { a: me, t: e, miss: 1 }); return { n: 0, crit: false, m: 1, miss: true }; }
    if (me.chain) n *= 1 + COMBO.chain * me.chain; // 🔗 a chain of different moves
    let react = ''; // 💥 a reaction with the state it is in
    if (pow > 0 && e.st.sleep) { n *= COMBO.ambush; react = '😴 AMBUSH'; }
    else if (pow > 0 && e.st.stun && type === 0) { n *= COMBO.shatter; react = '🔨 SHATTER'; }
    if (e.broken) n *= POSTURE.dmg; // 🧱 its guard is broken
    n = Math.max(1, Math.round(n));
    e.hp = Math.max(0, e.hp - n);
    if (pow > 0 && e.hp > 0 && e.st.poison && type === 2) { const x = Math.max(1, Math.round(e.max * COMBO.detonate)); e.hp = Math.max(0, e.hp - x); delete e.st.poison; n += x; react = '🔥 DETONATE'; }
    else if (pow > 0 && e.st.mark && type === 1 && e.st.mark < COMBO.pinMax) { e.st.mark++; react = react || '📌 PIN'; }
    if (e.st.sleep) delete e.st.sleep; // a blow wakes it
    moraleHit(e, n); // 💔
    if (react) moAdd(me, COMBO.mo);
    const m = S.typeMult(type, e.type);
    const broke = pow > 0 && postureHit(f, e, POSTURE.hit * (weak ? POSTURE.weak : 1) * (crit ? POSTURE.crit : 1) * (m > 1 ? POSTURE.strong : 1) * (guarding ? POSTURE.guard : 1) * (react ? POSTURE.react : 1) * (skill && skill.hits > 1 ? POSTURE.multi : 1));
    fx(f, { a: me, t: e, n, crit, react, broke });
    return { n, crit, m, weak, react };
  }
  function turnAct(kind, skill, item) { // your turn, then theirs
    const f = S.fight;
    if (!f || f.over || !f.turn || f.turn.busy) return;
    if (f.twist && f.twist.state === 'open') return; // 🌪 answer the twist first
    f.fx = [];
    const me = f.side[0];
    const live = () => liveOf(f);
    const step = (id) => { me.chain = me.lastMove && me.lastMove !== id ? Math.min(COMBO.chainMax, (me.chain || 0) + 1) : 0; me.lastMove = id; }; // 🔗 another damaging move than last time: the chain grows
    const flush = () => { for (const n of f.turn.notes.splice(0)) tlog(f, n); };
    let tg = f.foes[f.target] && f.foes[f.target].hp > 0 && !f.foes[f.target].out ? f.foes[f.target] : live()[0];
    const word = (r) => (r.miss ? ' – it dodges!' : (r.m > 1 ? ' – strong!' : r.m < 1 ? ' – weak…' : '') + (r.weak ? ' 🎯 Its weak spot!' : '') + (r.crit ? ' Critical!' : '') + (r.react ? ' ' + r.react + '!' : '') + (me.chain ? ' 🔗×' + me.chain : ''));
    let gotWeak = false, gotCrit = false;
    const gain = (r, e) => { // ⚡ momentum for a hit on the weak spot, a critical
      if (r.weak) { if (!e.weakKnown) { e.weakKnown = 1; } if (!gotWeak) { gotWeak = true; moAdd(me, MO.weak); } }
      if (r.crit && !gotCrit) { gotCrit = true; moAdd(me, MO.crit); }
    };
    const held = me.st.stun || me.st.sleep; // 💫 💤 a creature's skill can cost you a turn
    me.guard = false; me.cover = 0;
    if (held) tlog(f, (me.st.stun ? '💫 You are stunned' : '💤 You are asleep') + ' and lose your turn.');
    else if (kind === 'flee') {
      if (f.goal && f.goal.k === 'escape' && f.turn.n >= f.goal.turns) { f.goal.done = 1; tlog(f, '🏃 You get away – just as planned.'); turnFinish(f, true); return; } // 🎯 the goal
      if (Math.random() < TURN.flee + 0.03 * (me.dex || 0)) { f.fled = true; tlog(f, '🏃 You get away.'); turnFinish(f, null); return; }
      tlog(f, '🏃 You try to run – they cut you off.');
    } else if (kind === 'guard') {
      me.guard = true;
      const g = Math.round(me.mpMax * TURN.mpGuard);
      me.mp = Math.min(me.mpMax, me.mp + g);
      tlog(f, '🛡 You guard (+' + g + ' MP).');
    } else if (kind === 'item') { // 🎒 by its kind
      const ik = itemKind(item) || 'heal';
      S.invLose(item.n);
      if (ik === 'escape') { f.fled = true; tlog(f, '💨 The ' + item.n + ' – and you are gone.'); turnFinish(f, null); return; }
      if (ik === 'heal') { const h = Math.min(me.max - me.hp, potionHeal(me.max)); me.hp += h; fx(f, { t: me, heal: h }); tlog(f, S.invIcon(item) + ' You use the ' + item.n + ': +' + h + ' ❤️.'); }
      else if (ik === 'cure') { const had = Object.keys(me.st).length; me.st = {}; const w = S.rpgGet(); let c = ''; if (w.cond && w.cond.length) { S.rpgSet({ ...w, cond: w.cond.slice(1) }); c = ', 🩹 ' + w.cond[0].n + ' healed'; } tlog(f, '💊 The ' + item.n + ': ' + (had ? 'cured' : 'nothing to cure') + c + '.'); }
      else if (ik === 'buff') { me.buff.atk = DEEP.buffT + 1; tlog(f, '💪 The ' + item.n + ': attack ×1.5 for ' + DEEP.buffT + ' turns.'); }
      else if (ik === 'attack') {
        const parts = [];
        step('item');
        for (const e of itemAll(item) ? live() : [tg]) { let n = Math.round(me.dmgBy[me.type] * (itemAll(item) ? DEEP.bombAll : DEEP.itemHit) * (0.85 + Math.random() * 0.3)); if (e.intent === 'guard') n = Math.round(n * TURN.guard); n = Math.max(1, n); e.hp = Math.max(0, e.hp - n); delete e.st.sleep; moraleHit(e, n); postureHit(f, e, POSTURE.hit); fx(f, { a: me, t: e, n, big: 1 }); parts.push(e.n + ' ' + n); }
        tlog(f, '💣 The ' + item.n + ': ' + parts.join(', ') + '.');
      }
    } else if (kind === 'talk') { // 🗣 Charisma: taunt, intimidate, persuade
      const k = item;
      if (!TALK[k] || (k === 'persuade' && (tg.mor ?? 100) > MORALE.persuadeAt)) return;
      const ok = Math.random() < talkChance(tg, k);
      if (k === 'taunt') { if (ok) { tg.open = 1; tg.taunted = 1; if (tg.intent === 'guard' || tg.intent === 'charge') { tg.intent = 'attack'; tg.charged = false; } tg.mor = Math.max(0, (tg.mor ?? 100) - MORALE.taunt); tlog(f, '😤 You taunt ' + tg.n + ' – they come at you, wide open!'); } else tlog(f, '😤 ' + tg.n + ' doesn\'t take the bait.'); }
      else if (k === 'intimidate') { if (ok) { tg.mor = Math.max(0, (tg.mor ?? 100) - MORALE.scare); tlog(f, '😠 You stare ' + tg.n + ' down – their nerve cracks (💔 ' + tg.mor + ').'); } else tlog(f, '😠 ' + tg.n + ' isn\'t impressed.'); }
      else if (ok) { tg.out = 'surr'; tg.talked = 1; tlog(f, '🕊 ' + tg.n + ' lowers their weapon. "…Fine. It\'s over."'); for (const o of live()) o.mor = Math.max(0, (o.mor ?? 100) - MORALE.allyDown); }
      else tlog(f, '🕊 ' + tg.n + ' won\'t hear it – not yet.');
    } else if (kind === 'grab') { // 🎯 the goal: grab it
      if (!f.goal || f.goal.k !== 'grab') return;
      if (Math.random() < Math.max(0.15, Math.min(0.9, 0.35 + 0.05 * (me.dex || 0) - 0.03 * live().length))) { f.goal.done = 1; tlog(f, '✋ You grab ' + f.goal.what + '!'); turnFinish(f, true); return; }
      tlog(f, '✋ You reach for ' + f.goal.what + ' – they block you.');
    } else if (kind === 'study') { // 🔍 Intelligence: its weakness, and what it does after its next move
      const ch = studyChance(tg);
      if (Math.random() < ch) { tg.studied = 1; tg.weakKnown = 1; const a = afterOf(tg); tlog(f, '🔍 You read ' + tg.n + ': weak to ' + WEAK[tg.weak] + (a ? '; after this it ' + a[1] : '') + '.'); }
      else tlog(f, '🔍 You watch ' + tg.n + ' closely, but can\'t read them yet.');
    } else if (kind === 'feature') { // 🏞 something of the place, once
      const p = f.place && f.place[item];
      if (!p || p.used) return;
      p.used = 1;
      if (p.k === 'cover') { me.buff.shield = 3; tlog(f, '🪵 ' + p.n + ': damage halved for 2 turns.'); }
      else if (p.k === 'blind') { me.buff.evade = 1; tlog(f, '🌫 ' + p.n + ': they can\'t see you this turn.'); }
      else if (p.k === 'trap') { step('feat'); tg.st.stun = 1; const n = Math.max(1, Math.round(me.dmgBy[me.type] * 0.5)); tg.hp = Math.max(0, tg.hp - n); moraleHit(tg, n); fx(f, { t: tg, n }); tlog(f, '🪤 ' + p.n + ': ' + tg.n + ' ' + n + ' and loses a turn.'); }
      else { const parts = []; step('feat'); for (const e of live()) { const n = Math.max(1, Math.round(me.dmgBy[me.type] * DEEP.hazard * (0.85 + Math.random() * 0.3))); e.hp = Math.max(0, e.hp - n); delete e.st.sleep; moraleHit(e, n); postureHit(f, e, POSTURE.hit); fx(f, { t: e, n, big: 1 }); parts.push(e.n + ' ' + n); } tlog(f, '💥 ' + p.n + ': ' + parts.join(', ') + '.'); }
    } else if (kind === 'finish') { // ⚡ the class's finisher
      if ((me.mo || 0) < MO.max) return;
      me.mo = 0;
      const F = finisherOf();
      const parts = [];
      if (F.pow) step('fin');
      if (F.pow) {
        for (const e of F.all ? live() : [tg]) {
          if (F.exec && e.hp / e.max < F.exec) { e.hp = 0; parts.push(e.n + ' falls'); continue; }
          let sum = 0, crit = false;
          for (let k = 0; k < (F.hits || 1) && e.hp > 0; k++) { const r = turnHit(f, e, { type: F.type, pow: F.pow }); sum += r.n; crit = crit || r.crit; if (r.weak) e.weakKnown = 1; }
          parts.push(e.n + ' ' + sum + (crit ? ' (critical)' : ''));
        }
      }
      if (F.state === 'stun' && tg.hp > 0) { tg.st.stun = 1; parts.push(tg.n + ' 💫 stunned'); }
      if (F.sleepAll) for (const e of live()) { e.st.sleep = F.sleepAll; parts.push(e.n + ' 💤'); }
      if (F.heal) { const h = Math.min(me.max - me.hp, Math.round(me.max * F.heal)); me.hp += h; parts.push('+' + h + ' ❤️'); }
      if (F.cure) me.st = {};
      if (F.buff) { me.buff[F.buff.k] = F.buff.t + 1; parts.push(BUFFS[F.buff.k][0] + ' ' + BUFFS[F.buff.k][1]); }
      tlog(f, '⚡ ' + F.icon + ' ' + F.n.toUpperCase() + '! ' + parts.join(', ') + '.');
    } else if (kind === 'duo') { // ⚡🤝 the momentum spent on a strike together with one of your party
      const a = f.side[item];
      if (!a || !a.ally || a.hp <= 0 || (me.mo || 0) < MO.max) return;
      me.mo = 0;
      step('duo');
      const r = turnHit(f, tg, { type: 'w', pow: PARTYCMD.duoYou });
      let n2 = 0;
      if (tg.hp > 0) { n2 = Math.max(1, Math.round(a.dmg * PARTYCMD.duoAlly * S.typeMult(a.type, tg.type) * (tg.broken ? POSTURE.dmg : 1))); tg.hp = Math.max(0, tg.hp - n2); moraleHit(tg, n2); postureHit(f, tg, PARTYCMD.duoPosture); fx(f, { a, t: tg, n: n2, big: 1 }); }
      tlog(f, '⚡🤝 You and ' + a.n + ' strike as one! ' + tg.n + ': ' + r.n + (n2 ? ' + ' + n2 : '') + word(r));
    } else if (kind === 'attack') {
      step('atk');
      const r = turnHit(f, tg);
      gain(r, tg);
      tlog(f, '⚔️ You hit ' + tg.n + ': ' + r.n + word(r));
    } else if (skill) {
      if (me.mp < skill.mp) return;
      me.mp -= skill.mp;
      const parts = [];
      if (skill.cost) { const c = Math.round(me.max * skill.cost); me.hp = Math.max(1, me.hp - c); parts.push('−' + c + ' ❤️'); }
      if (skill.pow) step('sk:' + skill.id);
      if (skill.pow) {
        for (const e of skill.all ? live() : [tg]) {
          let sum = 0, crit = false, m = 1;
          let wk = false, rc = '';
          for (let k = 0; k < (skill.hits || 1) && e.hp > 0; k++) { const r = turnHit(f, e, skill); sum += r.n; crit = crit || r.crit; m = r.m; wk = wk || r.weak; rc = rc || r.react; gain(r, e); }
          parts.push(e.n + ' ' + sum + word({ m, crit, weak: wk, react: rc }));
        }
      }
      if (skill.state) for (const e of skill.all ? live() : [tg]) {
        const wk = e.weak === skill.state.k; // 🎯 weak to it: it always takes, and lasts a turn longer
        if (e.hp > 0 && (wk || Math.random() < (skill.state.p || 1))) { e.st[skill.state.k] = skill.state.t + (wk ? 1 : 0); parts.push(e.n + ' ' + STATES[skill.state.k][0] + ' ' + STATES[skill.state.k][1] + (wk ? ' 🎯 its weak spot!' : '')); if (wk) { e.weakKnown = 1; if (!gotWeak) { gotWeak = true; moAdd(me, MO.weak); } } }
      }
      if (skill.heal) { const h = Math.min(me.max - me.hp, Math.round(me.max * skill.heal)); me.hp += h; if (h) fx(f, { t: me, heal: h }); parts.push('+' + h + ' ❤️'); }
      if (skill.cure) { me.st = {}; const w = S.rpgGet(); if (w.cond.length) { S.rpgSet({ ...w, cond: w.cond.slice(1) }); parts.push('🩹 ' + w.cond[0].n + ' healed'); } }
      if (skill.buff) { me.buff[skill.buff.k] = skill.buff.t + 1; parts.push(BUFFS[skill.buff.k][0] + ' ' + BUFFS[skill.buff.k][1]); }
      if (skill.mpGain) { const g = Math.round(me.mpMax * skill.mpGain); me.mp = Math.min(me.mpMax, me.mp + g); parts.push('+' + g + ' MP'); }
      tlog(f, skill.icon + ' ' + skill.n + ': ' + parts.join(', ') + '.');
    }
    flush();
    // 🛡 your party, by its order: ⚔ focus (strike who you aim at), 🛡 protect (half strength; they step in for you), 💚 support
    for (const a of f.side.slice(1)) {
      if (a.hp <= 0) continue;
      const e = tg && tg.hp > 0 && !tg.out ? tg : live()[0];
      if (f.order === 'support') {
        const role = allyRole(a);
        if (role === 'heal') { const who = [me, ...f.side.slice(1).filter((x) => x.hp > 0)].sort((x, y) => x.hp / x.max - y.hp / y.max)[0]; const h = Math.min(who.max - who.hp, Math.round(who.max * PARTYCMD.heal)); who.hp += h; if (h) fx(f, { a, t: who, heal: h }); tlog(f, '💚 ' + a.n + ' tends ' + (who === me ? 'you' : who.n) + ': +' + h + ' ❤️'); }
        else if (role === 'mp') { const g = Math.min(me.mpMax - me.mp, PARTYCMD.mp); me.mp += g; tlog(f, '✨ ' + a.n + ' lends you power: +' + g + ' MP'); }
        else if (role === 'mark') { if (e) { e.st.mark = Math.max(e.st.mark || 0, 2); tlog(f, '🔻 ' + a.n + ' marks ' + e.n + ' – your blows on it ×1.5'); } }
        else { me.cover = Math.max(0.6, (me.cover || 1) * PARTYCMD.cover); tlog(f, '🛡 ' + a.n + ' covers you: less damage this turn'); }
        continue;
      }
      if (!e) break;
      const m = S.typeMult(a.type, e.type);
      let n = a.dmg * m * (0.85 + Math.random() * 0.3) * (f.order === 'protect' ? PARTYCMD.protectDmg : 1);
      if (e.intent === 'guard') n *= TURN.guard;
      if (e.broken) n *= POSTURE.dmg;
      n = Math.max(1, Math.round(n));
      e.hp = Math.max(0, e.hp - n);
      delete e.st.sleep;
      moraleHit(e, n);
      const broke = postureHit(f, e, POSTURE.ally);
      fx(f, { a, t: e, n, broke });
      tlog(f, '🛡 ' + a.n + ' ' + S.TYPES[a.type][1] + ' hits ' + e.n + ': ' + n + (m > 1 ? ' – strong!' : m < 1 ? ' – weak…' : ''));
    }
    flush();
    foeTalk(f); fallCheck(f); bossPhase(f); moraleCheck(f);
    if (!live().length) { turnFinish(f, true); return; }
    // their turn
    for (const e of live()) {
      if (e.st.stun || e.st.sleep) { tlog(f, (e.st.stun ? '💫 ' : '💤 ') + e.n + ' cannot act.'); if (e.intent === 'smash') e.charged = true; continue; }
      if (e.intent === 'charge') { e.charged = true; continue; }
      if (e.intent === 'ultc') { e.ulted = 1; tlog(f, '☠️ ' + e.n + ' gathers all its power… (guard!)'); continue; }
      if (e.intent === 'guard') continue;
      const ult = e.intent === 'ult';
      if (ult) e.ulted = 0;
      const smash = e.intent === 'smash' || ult;
      const sk = e.intent === 'skill' ? e.next : null;
      e.charged = false;
      if (sk) { // ✨ its skill
        const parts = [];
        if (sk.heal) { const h = Math.min(e.max - e.hp, Math.round(e.max * sk.heal)); e.hp += h; parts.push('+' + h + ' HP'); }
        if (sk.buff) { e.buff[sk.buff.k] = sk.buff.t + 1; parts.push(BUFFS[sk.buff.k][0] + ' ' + BUFFS[sk.buff.k][1]); }
        if (sk.cost) e.hp = Math.max(1, e.hp - Math.round(e.max * sk.cost));
        if (!sk.pow && !sk.state) { tlog(f, sk.icon + ' ' + e.n + ' uses ' + sk.n + ': ' + parts.join(', ') + '.'); continue; }
      }
      { // 🛡 now and then they go for one of your party instead of you (not when you taunted them)
        const al = f.side.slice(1).filter((a) => a.hp > 0);
        if (al.length && (!sk || sk.pow) && !e.taunted && Math.random() < (PARTYCMD.aim[f.order] || 0.3)) {
          const a = al[Math.floor(Math.random() * al.length)];
          let na = e.dmg * (ult ? BOSS.ult : smash ? TURN.smash : sk ? sk.pow * (sk.hits || 1) : 1) * (0.85 + Math.random() * 0.3) * S.typeMult(sk && sk.type !== 'w' ? sk.type : e.type, a.type);
          if (e.buff.atk) na *= 1.5;
          if (f.order === 'protect') na *= PARTYCMD.protectTake; // 🛡 braced for it
          na = Math.max(1, Math.round(na));
          a.hp = Math.max(0, a.hp - na);
          fx(f, { a: e, t: a, n: na, big: ult || smash });
          tlog(f, (f.order === 'protect' ? '🛡 ' + a.n + ' steps in – ' : '') + (ult ? '☠️ ' + e.n + '\'s ULTIMATE hits ' : smash ? '💥 ' + e.n + ' smashes ' : sk ? sk.icon + ' ' + e.n + ' – ' + sk.n + ' on ' : '🗡 ' + e.n + ' hits ') + a.n + ': ' + na + (a.hp <= 0 ? ' – ' + a.n + ' is down!' : ''));
          continue;
        }
      }
      if (me.buff.evade) { tlog(f, '💨 ' + e.n + (sk ? '\'s ' + sk.n : '') + ' misses you.'); continue; }
      let n = 0;
      if (!sk || sk.pow) {
        n = e.dmg * (ult ? BOSS.ult : smash ? TURN.smash : sk ? sk.pow * (sk.hits || 1) : 1) * (0.85 + Math.random() * 0.3) * S.typeMult(sk && sk.type !== 'w' ? sk.type : e.type, me.type);
        if (sk && sk.exec && me.hp / me.max < sk.exec[0]) n *= sk.exec[1] / 2;
        if (sk && sk.crit && Math.random() < sk.crit) n *= TURN.crit;
        if (e.buff.atk) n *= 1.5;
        if (me.st.mark) n *= 1.5;
        if (me.guard) n *= TURN.guard;
        if (me.buff.shield) n *= 0.5;
        if (me.cover) n *= me.cover; // 🛡 your party covers you
        n = Math.max(1, Math.round(n));
        if (f.ward && f.ward.hp > 0 && !e.taunted && Math.random() < 0.4) { // 🎯 protect: they go for the one you protect
          f.ward.hp = Math.max(0, f.ward.hp - n);
          tlog(f, '🗡 ' + e.n + ' goes for ' + f.ward.n + ': ' + n + (f.ward.hp <= 0 ? ' – ' + f.ward.n + ' goes down!' : ''));
          if (f.ward.hp <= 0) break;
          continue;
        }
        me.hp = Math.max(0, me.hp - n);
        fx(f, { a: e, t: me, n, big: ult || smash });
        delete me.st.sleep; // a blow wakes you
        moAdd(me, smash ? MO.smashHurt : MO.hurt); // ⚡ taking it fills the momentum – guarding well, more
        if (me.guard) moAdd(me, MO.guardHit);
      }
      if (sk && sk.state && me.hp > 0 && Math.random() < (sk.state.p || 0.7)) me.st[sk.state.k] = sk.state.t + (sk.state.k === 'poison' || sk.state.k === 'mark' ? 0 : 1);
      tlog(f, (sk ? sk.icon + ' ' + e.n + ' – ' + sk.n + (n ? ': ' + n : '') + (me.st[sk.state && sk.state.k] ? ', you are ' + STATES[sk.state.k][1] : '')
        : ult ? '☠️ ' + e.n + '\'s ULTIMATE: ' + n : smash ? '💥 ' + e.n + ' smashes you: ' + n : '🗡 ' + e.n + ' hits you: ' + n) + (me.guard && n ? ' (guarded)' : ''));
      if (me.hp <= 0) break;
    }
    // the end of the round
    for (const e of live()) {
      if (e.st.poison) { const p = Math.max(1, Math.round(e.max * 0.08)); e.hp = Math.max(0, e.hp - p); fx(f, { t: e, n: p }); tlog(f, '☠️ ' + e.n + ' takes ' + p + ' poison.'); }
      for (const k of Object.keys(e.st)) if (--e.st[k] <= 0) delete e.st[k];
      if (e.broken) e.broken--; // 🧱 its guard comes back
      if (e.breakWait) e.breakWait--;
    }
    for (const e of live()) {
      if (e.buff.regen) { const h = Math.min(e.max - e.hp, Math.round(e.max * 0.08)); e.hp += h; }
      for (const k of Object.keys(e.buff)) if (--e.buff[k] <= 0) delete e.buff[k];
    }
    if (me.st.poison && me.hp > 0) { const p = Math.max(1, Math.round(me.max * 0.06)); me.hp = Math.max(0, me.hp - p); tlog(f, '☠️ Poison: −' + p + ' ❤️'); }
    for (const k of Object.keys(me.st)) if (--me.st[k] <= 0) delete me.st[k];
    if (me.buff.regen && me.hp > 0) { const h = Math.min(me.max - me.hp, Math.round(me.max * 0.08)); me.hp += h; if (h) tlog(f, '💚 +' + h + ' ❤️'); }
    for (const k of Object.keys(me.buff)) if (--me.buff[k] <= 0) delete me.buff[k];
    me.mp = Math.min(me.mpMax, me.mp + TURN.mpTurn);
    foeTalk(f); fallCheck(f); bossPhase(f); moraleCheck(f);
    for (const e of f.foes) { e.open = 0; e.taunted = 0; if (e.big && e.hp > 0 && !e.out && e.intent !== 'ultc' && !e.ulted) e.mo = Math.min(100, (e.mo || 0) + BOSS.moTurn); }
    if (f.ward && f.ward.hp <= 0) { tlog(f, '💔 You could not protect ' + f.ward.n + '.'); turnFinish(f, false); return; }
    if (me.hp <= 0) { turnFinish(f, false); return; }
    if (!live().length) { turnFinish(f, true); return; }
    if (f.goal && f.goal.k === 'hold' && f.turn.n >= f.goal.turns) { f.goal.done = 1; tlog(f, '⏳ You held out – ' + f.goal.what + '!'); turnFinish(f, true); return; } // 🎯
    for (const e of live()) nextIntent(e);
    if (!f.foes[f.target] || f.foes[f.target].hp <= 0 || f.foes[f.target].out) f.target = f.foes.indexOf(live()[0]);
    if (f.turn.n === TWIST.turn && live().reduce((a, e) => a + e.hp, 0) / live().reduce((a, e) => a + e.max, 0) > 0.35) twistAsk(f); // 🌪 a fight that lasts: something happens
    f.turn.n++;
    drawFight();
  }
  const studyChance = (e) => Math.max(0.2, Math.min(0.95, DEEP.studyBase + DEEP.studyInt * (S.rpgGet().int || 0) - DEEP.studyFoe * (e.s || 1)));
  function turnFinish(f, won) {
    const me = f.side[0];
    const v = S.rpgGet();
    S.rpgSet({ ...v, hp: Math.max(1, me.hp) }); // ❤️ kept after the fight
    f.hpLoss = Math.max(0, f.turn.start - Math.max(1, me.hp));
    f.log = '⚔️ ' + f.turn.n + ' turn' + (f.turn.n > 1 ? 's' : '');
    if (f.fled) { // no reward, no cost
      f.over = true; f.won = false; f.gain = 0; f.loss = 0; f.hit = null; f.bonus = 0; f.expGain = 0; f.lvlUp = 0; f.learned = []; f.statGain = 0; f.paid = true;
      drawFight();
      return;
    }
    fightEnd(!!won);
  }
  function drawTurn() { // the turn-based fight, while it lasts
    const f = S.fight;
    const d = f.host.d;
    const box = f.el;
    box.textContent = '';
    const me = f.side[0];
    const many = f.foes.length > 1;
    const tg = fightAim(f);
    const h = d.createElement('b');
    h.textContent = '⚔️ You vs ' + fightFoeNames(f) + '  ·  turn ' + f.turn.n;
    const goalEl = f.goal ? Object.assign(d.createElement('div'), { className: 'log goal', textContent: '🎯 ' + goalText(f.goal) + (f.goal.k === 'hold' ? ' (' + Math.max(0, f.goal.turns - f.turn.n + 1) + ' to go)' : '') }) : null;
    const bar = (label, n, max, cls, tail) => {
      const r = d.createElement('div'); r.className = 'hp' + (cls ? ' ' + cls : '') + (n <= 0 && cls !== 'mana' ? ' out' : '');
      const a = d.createElement('span'); a.textContent = label;
      const b = d.createElement('span'); b.className = 'bar';
      const fill = d.createElement('i'); fill.style.width = Math.max(0, Math.min(100, n / max * 100)) + '%'; if (cls !== 'mana' && n / max <= 0.3) fill.className = 'low';
      const num = d.createElement('em'); num.textContent = n + ' / ' + max + (tail ? '  ' + tail : '');
      b.append(fill, num); r.append(a, b);
      return r;
    };
    const buffs = Object.keys(me.buff).map((k) => BUFFS[k][0] + me.buff[k]).concat(Object.keys(me.st).map((k) => STATES[k][0] + me.st[k])).concat(me.chain ? ['🔗×' + me.chain] : []).join(' ');
    const rows = [bar('You ' + S.TYPES[me.type][1], me.hp, me.max, '', buffs), bar('MP', me.mp, me.mpMax, 'mana')];
    { // ⚡ momentum
      const mo = bar('⚡', me.mo || 0, MO.max, 'mana', (me.mo || 0) >= MO.max ? 'READY' : '');
      mo.classList.add('momentum');
      const fi = mo.querySelector('i'); if (fi) fi.style.background = (me.mo || 0) >= MO.max ? '#ffd43b' : '#e0a030';
      mo.title = 'Momentum: fills when you hit a weak spot, land a critical, take a blow – and most when you guard one. Full: ' + finisherOf().icon + ' ' + finisherOf().n + ' (' + finisherOf().about + ')';
      rows.push(mo);
    }
    for (const al of f.side.slice(1)) rows.push(bar('🛡 ' + al.n + ' ' + S.TYPES[al.type][1], al.hp, al.max, 'ally', al.hp <= 0 ? 'down' : '')); // 🛡 your party
    if (f.ward) rows.push(bar('🛡 ' + f.ward.n, f.ward.hp, f.ward.max, 'ally', 'protect'));
    const foeRows = f.foes.map((e, j) => {
      const aimed = many && j === f.target && e.hp > 0;
      const states = Object.keys(e.st).map((k) => STATES[k][0]).join('') + Object.keys(e.buff).map((k) => BUFFS[k][0]).join('');
      const intent = e.hp > 0 ? (e.st.stun || e.st.sleep ? (e.st.stun ? '💫' : '💤') : intentOf(e)[0]) : '';
      const sty = STYLES[e.style];
      const aft = e.studied && e.hp > 0 && !e.st.stun && !e.st.sleep ? afterOf(e) : null;
      const gone = e.out === 'surr' ? '🏳 gave up' : e.out === 'fled' ? '🏃 ran' : '';
      const r = bar((aimed ? '🎯 ' : '') + (e.icon ? e.icon + ' ' : '') + (sty && !e.q.beast ? sty.icon + ' ' : '') + e.n + ' Lv ' + e.lv + ' ' + S.TYPES[e.type][1] + (e.cls ? ' · ' + S.CLASSES.find((c) => c.id === e.cls).n : '') + (e.phase === 2 ? ' 🔥' : '') + (e.weakKnown ? ' · weak: ' + WEAK[e.weak] : ''), gone ? 0 : e.hp, e.max, 'foe' + (aimed ? ' aim' : '') + (many && e.hp > 0 && !e.out ? ' pick' : ''),
        gone || (e.hp > 0 ? '💔' + (e.mor ?? 100) + (e.big ? ' ⚡' + (e.mo || 0) : '') + ' 🧱' + (e.broken ? 'BROKEN' : Math.round(((e.pos || 0) / (e.posMax || 100)) * 100) + '%') + ' ' : '') + states + ' ' + intent + (aft ? ' → ' + aft[0] : ''));
      if (gone) r.classList.add('out');
      r.title = e.hp > 0 ? e.n + (sty ? ' (' + sty.n + ')' : '') + ' ' + (e.st.stun ? 'is stunned' : e.st.sleep ? 'is asleep' : intentOf(e)[1]) + (aft ? ', then ' + aft[1] : '') + (states ? ' · ' + Object.keys(e.st).map((k) => STATES[k][1] + ' ' + e.st[k]).join(', ') : '') + (e.weakKnown ? ' · weak to ' + WEAK[e.weak] : ' · 🔍 Study to find its weak spot') + (e.wants ? ' · wants ' + e.wants : '') : 'down';
      if (many && e.hp > 0 && !e.out) r.addEventListener('click', (ev) => { ev.stopPropagation(); f.target = j; drawFight(); });
      return r;
    });
    const next = f.foes.filter((e) => e.hp > 0 && !e.out && !e.st.stun && !e.st.sleep).map((e) => { const a = e.studied ? afterOf(e) : null; return intentOf(e)[0] + ' ' + e.n + ' ' + intentOf(e)[1] + (a ? ', then ' + a[1] : ''); }).join(' · ');
    const log = d.createElement('div');
    log.className = 'log turnlog';
    log.textContent = f.turn.log.slice(-4).join('\n') + (next ? '\nNext: ' + next + '.' : '');
    const btns = d.createElement('div');
    btns.className = 'row';
    const m = S.typeMult(me.type, tg.type);
    const atk = S.fightBtn(d, S.TYPES[me.type][1] + ' Attack · ' + S.typeWord(m), 'Hit ' + tg.n + ' with ' + S.TYPES[me.type][2] + ': about ' + Math.round(me.dmgBy[me.type] * m * (me.buff.atk ? 1.5 : 1)) + ' damage (key 1)', () => turnAct('attack'));
    atk.className = 'rps' + (m > 1 ? ' strong' : m < 1 ? ' weak' : '');
    const guard = S.fightBtn(d, '🛡 Guard', 'Take half damage this turn – a 💥 smash too – and get ' + Math.round(me.mpMax * TURN.mpGuard) + ' MP back (key 2)', () => turnAct('guard'));
    guard.className = 'rps guard';
    btns.append(atk, guard);
    if ((me.mo || 0) >= MO.max) { // ⚡ the finisher
      const F = finisherOf();
      const fb = S.fightBtn(d, '⚡ ' + F.icon + ' ' + F.n, F.about + ' – uses up the momentum', () => turnAct('finish'));
      fb.className = 'rps strong finisher';
      btns.insertBefore(fb, atk);
      const ai = f.side.findIndex((a, k) => k > 0 && a.hp > 0); // ⚡🤝 or a strike together
      if (ai > 0) { const a = f.side[ai]; const db = S.fightBtn(d, '⚡🤝 Duo · ' + a.n.split(/\s+/)[0], 'You and ' + a.n + ' strike ' + tg.n + ' as one: your blow ×' + PARTYCMD.duoYou + ', theirs ×' + PARTYCMD.duoAlly + ', and its guard all but breaks – uses up the momentum', () => turnAct('duo', null, ai)); db.className = 'rps strong finisher duo'; btns.insertBefore(db, atk); }
    }
    if (f.goal && f.goal.k === 'grab') { const gb = S.fightBtn(d, '✋ Grab ' + f.goal.what + ' · ' + Math.round(Math.max(0.15, Math.min(0.9, 0.35 + 0.05 * (me.dex || 0) - 0.03 * liveOf(f).length)) * 100) + '%', 'Dexterity – the fewer stand in your way, the easier; got it: the fight is won', () => turnAct('grab')); gb.className = 'rps'; btns.appendChild(gb); }
    const st = S.fightBtn(d, '🔍 Study · ' + Math.round(studyChance(tg) * 100) + '%', 'Intelligence: read ' + tg.n + ' – its weak spot, and what it does after its next move (uses your turn)', () => turnAct('study'));
    st.disabled = !!tg.studied;
    btns.appendChild(st);
    for (const [i, p] of (f.place || []).entries()) if (!p.used) { // 🏞 the place, once each
      const pb = S.fightBtn(d, '🏞 ' + p.n, FEATURE[p.k] + ' – once (uses your turn)', () => turnAct('feature', null, i));
      pb.className = 'feature';
      btns.appendChild(pb);
    }
    { // 🎒 items, by kind (one button a kind)
      const seen = new Set();
      for (const it of S.invGet()) {
        const ik = itemKind(it);
        if (!ITEM_KIND[ik] || seen.has(ik)) continue;
        seen.add(ik);
        const same = S.invGet().filter((x) => itemKind(x) === ik).length;
        const b = S.fightBtn(d, ITEM_KIND[ik][0] + ' ' + it.n + (same > 1 ? ' (' + same + ')' : ''), 'Use it: ' + (ik === 'heal' ? '+' + potionHeal(me.max) + ' ❤️' : ik === 'attack' && itemAll(it) ? 'hurts every enemy' : ITEM_KIND[ik][1]) + ' – used up (uses your turn)', () => turnAct('item', null, it));
        if (ik === 'heal') b.disabled = me.hp >= me.max;
        btns.appendChild(b);
      }
    }
    { const sure = f.goal && f.goal.k === 'escape' && f.turn.n >= f.goal.turns;
      const fl = S.fightBtn(d, sure ? '🏃 Escape – now!' : '🏃 Flee', sure ? 'The way is clear: you get away, and that is the win' : 'Try to get away (' + Math.round(Math.min(1, TURN.flee + 0.03 * (me.dex || 0)) * 100) + '%): no reward and no cost; if it fails, they get a free turn', () => turnAct('flee'));
      if (sure) fl.className = 'rps';
      btns.appendChild(fl); }
    const talk = d.createElement('div'); // 🗣 Charisma
    talk.className = 'row talk';
    for (const k of Object.keys(TALK)) {
      const T = TALK[k];
      const locked = k === 'persuade' && (tg.mor ?? 100) > MORALE.persuadeAt;
      const tb = S.fightBtn(d, T.icon + ' ' + T.n + (locked ? ' 🔒' : ' · ' + Math.round(talkChance(tg, k) * 100) + '%'), '💬 Charisma, uses your turn: ' + T.tip, () => turnAct('talk', null, k));
      tb.disabled = locked;
      talk.appendChild(tb);
    }
    const sk = d.createElement('div');
    sk.className = 'row spells';
    f.turn.skills.forEach((s, i) => {
      const sm = s.pow ? S.typeMult(s.type === 'w' ? me.type : s.type, tg.type) : 1;
      const what = [s.pow ? (s.hits ? s.hits + ' × ' : '') + Math.round(s.pow * 100) + '% ' + S.TYPES[s.type === 'w' ? me.type : s.type][2] + (s.all ? ' on all' : '') : '', s.heal ? '+' + Math.round(s.heal * 100) + '% ❤️' : '',
        s.buff ? BUFFS[s.buff.k][1] + ' for ' + s.buff.t + ' turns' : '', s.state ? STATES[s.state.k][1] + (s.state.p ? ' (' + Math.round(s.state.p * 100) + '%)' : '') + ' ' + s.state.t + ' turn' + (s.state.t > 1 ? 's' : '') : '',
        s.crit ? (s.crit >= 1 ? 'always critical' : '+' + Math.round(s.crit * 100) + '% critical') : '', s.exec ? '×' + s.exec[1] + ' below ' + Math.round(s.exec[0] * 100) + '% HP' : '', s.cost ? 'costs ' + Math.round(s.cost * 100) + '% ❤️' : '', s.mpGain ? '+' + Math.round(s.mpGain * 100) + '% MP' : ''].filter(Boolean).join(', ');
      const b = S.fightBtn(d, s.icon + ' ' + s.n + ' · ' + s.mp + ' MP', what + ' (key ' + (i + 3) + ')', () => turnAct('skill', s));
      b.className = 'spell' + (sm > 1 ? ' strong' : sm < 1 ? ' weak' : '');
      b.disabled = me.mp < s.mp || (s.heal && !s.pow && !s.buff && me.hp >= me.max);
      sk.appendChild(b);
    });
    const nx = skillList(S.rpgGet()).find((s) => s.lvl > S.rpgGet().lvl);
    if (nx) { const l = d.createElement('small'); l.className = 'next'; l.textContent = '🔒 ' + nx.icon + ' ' + nx.n + ' at Lv ' + nx.lvl; sk.appendChild(l); }
    const stage = turnStage(f); // 🎬
    let orders = null; // 🛡 the party's order
    if (f.side.slice(1).some((a) => a.hp > 0)) {
      orders = d.createElement('div');
      orders.className = 'orders';
      orders.appendChild(Object.assign(d.createElement('span'), { textContent: '🛡 Party:' }));
      for (const k of Object.keys(ORDERS)) {
        const O = ORDERS[k];
        const ob = S.fightBtn(d, O[0] + ' ' + O[1], O[1] + ': ' + O[2] + (k === 'support' ? ' (' + f.side.slice(1).filter((a) => a.hp > 0).map((a) => a.n.split(/\s+/)[0] + ' ' + ROLE_TIP[allyRole(a)]).join(', ') + ')' : '') + ' – changing the order does not use your turn', () => { f.order = k; f.fx = []; drawFight(); });
        if (f.order === k) ob.classList.add('on');
        orders.appendChild(ob);
      }
    }
    if (f.twist && f.twist.state === 'open') { // 🌪 a twist: answer it first
      const t = f.twist, T = TWISTS[t.kind];
      const tw = d.createElement('div');
      tw.className = 'twist';
      tw.appendChild(Object.assign(d.createElement('p'), { textContent: T.icon + ' ' + t.text }));
      const cost = t.kind === 'offer' ? Math.min(S.rpgGet().money, TWIST.deal * Math.max(...liveOf(f).map((e) => e.s))) : 0;
      if (t.kind === 'offer') tw.appendChild(Object.assign(d.createElement('small'), { textContent: (t.offer ? '"' + t.offer + '" – ' : '') + 'taking it costs ' + cost + ' 💰 and ends the fight.' }));
      const row = d.createElement('div');
      row.className = 'row';
      const ba = S.fightBtn(d, T.a[0] + (cost ? ' · −' + cost + ' 💰' : ''), T.a[1], () => twistApply('a')), bb = S.fightBtn(d, T.b[0], T.b[1], () => twistApply('b'));
      ba.className = 'rps strong'; bb.className = 'rps';
      row.append(ba, bb);
      tw.appendChild(row);
      box.append(h, ...(goalEl ? [goalEl] : []), stage, ...rows, ...foeRows, log, tw);
    } else box.append(h, ...(goalEl ? [goalEl] : []), stage, ...rows, ...foeRows, log, ...(orders ? [orders] : []), btns, talk, sk);
    playFx(f);
  }
  // 🐾 Creatures of the wild. A map whose name, description or look says forest, cave, swamp, mountain, plains, beach,
  // desert, snow, ruins or dark lands gets some (once, and again when you come back later and few are left). Each is one
  // of the classes – what fits the beast: a bear is a Warrior, a wolf an Assassin, a goblin a Ranger, a ghost a Mage, a
  // slime a Cleric that heals itself – and in a turn-based fight it uses that class's skills (as many as its level has).
  // Each gets a name of its own ("Fang the wolf"). Base strength 💪: how dangerous it is (a fox 1 … a young dragon 5).
  const BEASTS = [
    ['wolf', '🐺', 'assassin', 2, 'forest snow mountain plains'], ['bear', '🐻', 'warrior', 3, 'forest mountain snow'], ['boar', '🐗', 'warrior', 2, 'forest plains'],
    ['giant spider', '🕷️', 'assassin', 2, 'forest cave ruins'], ['fox', '🦊', 'bard', 1, 'forest plains snow'], ['stag', '🦌', 'monk', 1, 'forest plains'],
    ['pixie', '🧚', 'cleric', 1, 'forest swamp'], ['owl', '🦉', 'mage', 1, 'forest ruins'], ['treant', '🌳', 'paladin', 4, 'forest'],
    ['bee swarm', '🐝', 'ranger', 1, 'plains forest'], ['bat swarm', '🦇', 'ranger', 1, 'cave ruins dark'], ['goblin', '👺', 'ranger', 2, 'cave forest ruins mountain'],
    ['troll', '🧌', 'warrior', 4, 'cave mountain swamp'], ['slime', '🦠', 'cleric', 1, 'cave swamp'], ['golem', '🗿', 'paladin', 4, 'cave ruins mountain'],
    ['beetle', '🪲', 'paladin', 1, 'desert cave forest'], ['snake', '🐍', 'assassin', 2, 'swamp desert forest'], ['crocodile', '🐊', 'warrior', 3, 'swamp beach'],
    ['toad', '🐸', 'bard', 1, 'swamp'], ['eagle', '🦅', 'ranger', 2, 'mountain plains desert'], ['scorpion', '🦂', 'assassin', 2, 'desert cave'],
    ['crab', '🦀', 'paladin', 1, 'beach'], ['shark', '🦈', 'assassin', 3, 'beach'], ['yeti', '🦍', 'warrior', 3, 'snow mountain'],
    ['ice wisp', '❄️', 'mage', 2, 'snow'], ['skeleton', '💀', 'warrior', 2, 'ruins cave dark'], ['ghost', '👻', 'mage', 2, 'ruins dark swamp'],
    ['zombie', '🧟', 'monk', 2, 'ruins dark swamp'], ['imp', '😈', 'bard', 2, 'dark ruins'], ['young dragon', '🐉', 'mage', 5, 'mountain dark'],
  ].map(([k, icon, cls, s, where]) => ({ k, icon, cls, s, where: where.split(' '), type: { warrior: 0, paladin: 0, assassin: 0, monk: 0, ranger: 1, mage: 2, cleric: 2, bard: 2 }[cls] }));
  const BEAST_BY = Object.fromEntries(BEASTS.map((b) => [b.k, b]));
  S.BEAST_BY = BEAST_BY;
  const BEAST_NAMES = ['Fang', 'Ash', 'Bramble', 'Thorn', 'Moss', 'Ember', 'Grim', 'Shade', 'Rook', 'Flint', 'Briar', 'Cinder', 'Gloom', 'Hollow', 'Fern', 'Sable', 'Bristle', 'Talon', 'Murk', 'Rime',
    'Pebble', 'Nettle', 'Soot', 'Quill', 'Rust', 'Tusk', 'Gnarl', 'Dusk', 'Hush', 'Scar', 'Snag', 'Burr', 'Clove', 'Gale', 'Husk', 'Smudge', 'Mire', 'Crag', 'Wort', 'Spindle', 'Knot', 'Ruckus', 'Blot', 'Cobble', 'Drizzle'];
  S.BEAST_NAMES = BEAST_NAMES;
  const BIOMES = [['forest', /forest|wood|grove|jungle|thicket|glade|wilds?\b|camp/i], ['cave', /cave|cavern|mine\b|dungeon|tunnel|lair|grotto|in_cave/i], ['swamp', /swamp|marsh|bog|fen\b|mire/i],
    ['mountain', /mountain|peak|cliff|crag|\bpass\b|highland|hills?\b|volcano/i], ['plains', /field|meadow|plain|grassland|prairie|steppe|r_green|farm/i], ['beach', /beach|coast|shore|\bsea\b|island|isle|reef|r_isles/i],
    ['desert', /desert|dune|sand|oasis|wasteland|r_desert/i], ['snow', /snow|\bice\b|frost|glacier|tundra|frozen|r_snow/i], ['ruins', /ruin|grave|cemetery|crypt|tomb|haunted|ruins/i], ['dark', /dark|cursed|abyss|shadow|hell|r_dark/i]];
  const BEAST_MAX = 4;
  S.BEAST_MAX = BEAST_MAX;
  // the wild kinds of place a map is (none for a town, a city or a house)
  function mapBiomes(rec) {
    if (!rec) return [];
    const theme = String(rec.theme || '');
    const words = [rec.name, rec.desc, theme].join(' ');
    if (rec.level === 'inside' && theme !== 'in_cave' && !/cave|cavern|dungeon|crypt|tomb|lair|mine\b/i.test(words)) return [];
    if (/^(city|shopping|school|scifi|in_modern|in_school|in_scifi|in_wood|in_japan)$/.test(theme) && !/forest|wood|cave|swamp|ruin/i.test(rec.name + ' ' + rec.desc)) return [];
    return BIOMES.filter(([, re]) => re.test(words)).map(([k]) => k);
  }
  const beastLabel = (q) => { const b = BEAST_BY[q.beast]; return b ? b.icon + ' ' + b.k : ''; };
  S.beastLabel = beastLabel;
  // a new creature for these kinds of place: { n, beast, job, s, … } (no position)
  function newBeast(biomes, taken) {
    const kinds = BEASTS.filter((b) => b.where.some((w) => biomes.includes(w)));
    if (!kinds.length) return null;
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const b = pick(kinds);
    const free = BEAST_NAMES.filter((n) => !taken.has(n.toLowerCase()));
    if (!free.length) return null;
    const nm = pick(free);
    taken.add(nm.toLowerCase());
    return { id: 'b' + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36), n: nm + ' the ' + b.k, beast: b.k, job: b.k, s: b.s, c: '#6b6f7a' };
  }
  // 🐾 a beaten creature leaves the map
  function beastGone(ids) {
    const st = S.mapStore();
    let changed = false;
    for (const rec of st.list) if (Array.isArray(rec.people) && rec.people.some((q) => ids.includes(q.id))) { rec.people = rec.people.filter((q) => !ids.includes(q.id)); changed = true; }
    if (changed) S.GM_setValue('maps', st);
  }
  // 🎭 The class card: the eight classes, ✨ the AI's pick from the protagonist's Lorebook entry, and no class. host = { d, parent, say }
  function openClassCard(host) {
    const d = host.d;
    if (S.gearBox) { const same = S.gearBox.parent === host.parent && S.gearBox.kind === 'class'; S.gearBox.el.remove(); S.gearBox = null; if (same) return; }
    const box = d.createElement('div');
    box.className = 'nai-il-map-fight nai-il-gear nai-il-classes';
    for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup']) box.addEventListener(ev, (e) => e.stopPropagation());
    let pick = null, asking = false, err = '';
    const paint = () => {
      box.textContent = '';
      const v = S.rpgGet();
      const cur = S.classOf(v);
      const h = d.createElement('b');
      h.textContent = '🎭 Class' + (cur ? ': ' + cur.icon + ' ' + cur.n : '');
      const st = d.createElement('div');
      st.className = 'log';
      st.textContent = 'A class decides the weapons and armor you can use, and gives +' + S.CLASS_SKILL + ' on every roll of its skill. Your weapon decides the attack: a dagger rolls 🤸 Dexterity, an axe 💪 Strength, a staff 🧠 Intelligence. Weapon and armor keep their ★ tier when you change.' +
        (asking ? '  ✨ The AI is reading the Lorebook and the story…' : err ? '  ⚠️ ' + err : pick ? '  ✨ The AI suggests ' + (S.CLASSES.find((c) => c.id === pick.cls) || {}).n + (pick.why ? ': ' + pick.why : '') + '.' : '');
      box.append(h, st);
      if (!asking && S.scriptAtLeast(3, 47)) {
        const ai = S.fightBtn(d, '✨ Let the AI pick from the story', 'One short AI call: it reads your protagonist\'s Lorebook entry and the story, and picks the class and weapon that fit', () => {
          asking = true; err = ''; pick = null; paint();
          const id = 'hc' + Date.now().toString(36);
          const c = S.readCastData();
          if (!S.sendCastRequest({ heroclass: { id, hero: (c && c.hero) || '', classes: S.CLASSES.map((x) => ({ id: x.id, n: x.n, w: x.w, about: x.about })) } })) { asking = false; err = 'keep the script\'s 🎨 Illustration panel open'; paint(); return; }
          let n = 0;
          const wait = () => {
            if (!box.isConnected) return;
            const got = S.readMapAnswer(id);
            if (got && got.ok) { asking = false; pick = got; paint(); return; }
            if (got && got.err) { asking = false; err = got.err; paint(); return; }
            if (++n > 60) { asking = false; err = 'the AI did not answer'; paint(); return; }
            (d.defaultView || window).setTimeout(wait, 1000);
          };
          (d.defaultView || window).setTimeout(wait, 1500);
        });
        const row = d.createElement('div');
        row.className = 'row';
        row.appendChild(ai);
        box.appendChild(row);
      }
      for (const cl of S.CLASSES) {
        const r = d.createElement('div');
        r.className = 'gear' + (cur && cur.id === cl.id ? ' on' : '') + (pick && pick.cls === cl.id ? ' pick' : '');
        const a = d.createElement('div');
        const nm = d.createElement('strong');
        nm.textContent = cl.icon + ' ' + cl.n + (pick && pick.cls === cl.id ? '  ✨' : '');
        const fx = d.createElement('small');
        fx.textContent = cl.w.map((w) => S.WEAPONS[w].n + ' (' + S.statOf(S.WEAPONS[w].k).icon + ')').join(', ') + ' · ' + cl.a.map((x) => S.ARMORS[x].n.toLowerCase()).join(', ') + ' · +' + S.CLASS_SKILL + ' ' + S.statOf(cl.skill).icon + ' ' + S.statOf(cl.skill).n;
        a.append(nm, fx);
        r.appendChild(a);
        if (!cur || cur.id !== cl.id) {
          const b = S.fightBtn(d, 'Choose', cl.about, () => { S.classSet(cl.id, pick && pick.cls === cl.id ? pick.wk : '', host.say); paint(); });
          if (pick && pick.cls === cl.id) b.className = 'rps';
          r.appendChild(b);
        } else { const on = d.createElement('small'); on.textContent = 'your class'; r.appendChild(on); }
        box.appendChild(r);
      }
      const foot = d.createElement('div');
      foot.className = 'row';
      if (cur) foot.appendChild(S.fightBtn(d, 'No class', 'Play without a class: the old skills (melee / ranged / magic) and gear names', () => { S.classSet('', '', host.say); paint(); }));
      else foot.appendChild(S.fightBtn(d, 'Your skill: ' + S.TYPES[v.type][1] + ' ' + S.TYPES[v.type][2], 'Without a class: click to learn the next skill (melee → ranged → magic) for ' + S.RPG.retype + ' money', () => { rpgNextType(host.say); paint(); }));
      foot.appendChild(S.fightBtn(d, '🎒 Gear', 'Your weapon and armor', () => { box.remove(); S.gearBox = null; openGearCard(host); }));
      foot.appendChild(S.fightBtn(d, 'Close', '', () => { box.remove(); S.gearBox = null; }));
      box.appendChild(foot);
    };
    paint();
    host.parent.appendChild(box);
    S.gearBox = { el: box, parent: host.parent, kind: 'class' };
  } // the open gear card: { el, parent }
  function openGearCard(host) {
    const d = host.d;
    if (S.gearBox) { const same = S.gearBox.parent === host.parent; S.gearBox.el.remove(); S.gearBox = null; if (same) return; }
    const box = d.createElement('div');
    box.className = 'nai-il-map-fight nai-il-gear';
    for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup']) box.addEventListener(ev, (e) => e.stopPropagation());
    const paint = () => {
      box.textContent = '';
      const v = S.rpgGet();
      const h = d.createElement('b');
      h.textContent = '🎒 Gear';
      const st = d.createElement('div');
      st.className = 'log';
      const cl = S.classOf(v);
      st.textContent = (cl ? cl.icon + ' ' + cl.n + ': ' + cl.w.map((w) => S.WEAPONS[w].n.toLowerCase()).join(', ') + ' · ' + cl.a.map((x) => S.ARMORS[x].n.toLowerCase()).join(', ') + '. Your weapon rolls ' + S.statOf(S.heroStat(v)).n + '. ' : '') +
        'In a fight you have ' + S.heroHp(v) + ' HP and deal about ' + S.heroDmg(v) + ' damage.  💰 ' + v.money + (cl ? '' : '  · 🎭 Pick a class for weapons and armor of your own.');
      box.append(h, st);
      for (const kind of ['weapon', 'armor']) {
        const g = S.GEAR[kind];
        const tier = v[kind === 'weapon' ? 'w' : 'a'];
        const r = d.createElement('div');
        r.className = 'gear';
        const a = d.createElement('div');
        const nm = d.createElement('strong');
        nm.textContent = g.icon + ' ' + S.gearName(kind, tier, v);
        const pips = d.createElement('span');
        pips.className = 'pips';
        pips.textContent = '★'.repeat(tier) + '☆'.repeat(5 - tier);
        pips.title = 'Tier ' + tier + ' of 5';
        const fx = d.createElement('small');
        fx.textContent = tier ? '+' + g.plus[tier] + ' ' + g.unit : 'no bonus';
        a.append(nm, pips, fx);
        if (cl && (kind === 'weapon' ? cl.w : cl.a).length > 1) { // switch the kind: same ★ tier, free
          const sw = d.createElement('div');
          sw.className = 'kinds';
          for (const x of kind === 'weapon' ? cl.w : cl.a) {
            const on = (kind === 'weapon' ? v.wk : v.ak) === x;
            const b = S.fightBtn(d, kind === 'weapon' ? S.WEAPONS[x].n : S.ARMORS[x].n, kind === 'weapon' ? 'Fight with a ' + S.WEAPONS[x].n.toLowerCase() + ': ' + S.TYPES[S.WEAPONS[x].t][2] + ', rolls ' + S.statOf(S.WEAPONS[x].k).n + ' (same ★ tier, free)' : S.ARMORS[x].n + ': ' + Math.round(S.ARMORS[x].hp * 100) + '% of the armor\'s HP' + (S.ARMORS[x].dex ? ', ' + S.ARMORS[x].dex + ' on Dexterity rolls' : '') + ' (same ★ tier, free)', () => {
              const n = S.rpgGet();
              S.rpgSet(kind === 'weapon' ? { ...n, wk: x, wn: '', type: S.WEAPONS[x].t } : { ...n, ak: x, an: '' });
              paint();
            });
            if (on) b.className = 'on';
            sw.appendChild(b);
          }
          a.appendChild(sw);
        }
        r.appendChild(a);
        if (tier < 5) {
          const cost = g.price[tier + 1];
          const b = S.fightBtn(d, 'Buy ' + S.gearName(kind, tier + 1, v) + ' · ' + cost + ' 💰', 'Tier ' + (tier + 1) + ': +' + g.plus[tier + 1] + ' ' + g.unit + ' (now +' + g.plus[tier] + ')' + (v.money < cost ? ' – you have ' + v.money + ' money' : ''), () => { S.rpgBuy(kind, host.say); paint(); });
          b.disabled = v.money < cost;
          if (v.money >= cost) b.className = 'rps';
          r.appendChild(b);
        } else { const top = d.createElement('small'); top.textContent = 'the best there is'; r.appendChild(top); }
        box.appendChild(r);
      }
      const foot = d.createElement('div');
      foot.className = 'row';
      foot.appendChild(S.fightBtn(d, S.classLabel(v), S.classTip(v), () => { box.remove(); S.gearBox = null; openClassCard(host); }));
      foot.appendChild(S.fightBtn(d, 'Close', '', () => { box.remove(); S.gearBox = null; }));
      box.appendChild(foot);
    };
    paint();
    host.parent.appendChild(box);
    S.gearBox = { el: box, parent: host.parent };
  }


  function rpgNextType(say) { // learn another skill: melee → ranged → magic, for a little money
    const now = S.rpgGet();
    if (now.money < S.RPG.retype) { if (say) say('💰 Learning another skill costs ' + S.RPG.retype + ' – you have ' + now.money + '.'); return false; }
    const t = (now.type + 1) % 3;
    S.rpgSet({ ...now, type: t, money: now.money - S.RPG.retype });
    if (say) say('Your skill is ' + S.TYPES[t][1] + ' ' + S.TYPES[t][2] + ' now (−' + S.RPG.retype + ' 💰) – strong against ' + S.TYPES[(t + 1) % 3][2] + ', weak against ' + S.TYPES[(t + 2) % 3][2] + '.');
    return true;
  }
  // One fight at a time. host = { d, parent, say(msg), done(fight, msg), closed() } – the map or the scene view.
  //   fight.side = you and your party: { n, me, hp, max, dmg, type }; fight.foes = the enemies: { q, n, hp, max, dmg, type, s }; fight.target = who you aim at
  S.fight = null;
  function closeFight() { if (S.fight) { S.fight.el.remove(); S.fight = null; } }
  // The fighters as pixel people (the same sprites as on the map): you and your party on the left, the opponent on the right.
  function fightLooks(q) {
    const cd = S.readCastData() || (S.lb && S.lb.castData) || null;
    const heroName = (cd && cd.hero) || '';
    const hh = S.mapHintFor(heroName);
    const hero = S.mapSpriteLook(heroName || 'you', hh.g, '', hh.a, '#f1ead8', true);
    hero.pants = '#2f4a8a';
    const foeOf = (p) => { const ph = p.lore ? S.mapHintFor(p.n) : { a: '', g: '' }; return S.mapSpriteLook(p.n, p.g || ph.g, p.lore ? '' : p.job || '', ph.a, p.c || '#a8443c', false); };
    const foe = foeOf(q);
    const ally = (n) => { const h = S.mapHintFor(n); return S.mapSpriteLook(n, h.g, '', h.a, '#5c8a3a', false); };
    return { hero, foe, foeOf, ally };
  }
  function fightArena(f) {
    const d = f.host.d;
    const looks = f.looks || (f.looks = fightLooks(f.q));
    const arena = d.createElement('div');
    arena.className = 'arena' + (f.foes.length > 1 ? ' many' : '');
    const spr = (look, dir, cls) => { const c = d.createElement('canvas'); c.width = 16; c.height = 20; S.mapSpriteDraw(c, look, dir, 0); c.className = cls; return c; };
    const last = f.last; // { tg, out, m1, type, healed } of your last attack
    const struck = (a) => !!(a.me && f.flash.hero);
    const left = d.createElement('div');
    left.className = 'side';
    const me = f.side[0];
    for (const a of f.side.slice(1)) left.appendChild(spr(looks.ally(a.n), 'right', 'ally' + (a.hp <= 0 ? ' down' : struck(a) ? ' hit' : '')));
    const heroEl = spr(looks.hero, 'right', 'me' + (f.over ? (f.won ? ' win' : ' down') : me.hp <= 0 ? ' down' : struck(me) ? ' hit' : ''));
    left.appendChild(heroEl);
    if (f.ui) f.ui.hero = heroEl;
    const mid = d.createElement('div');
    mid.className = 'mid';
    if (last) {
      const a = d.createElement('span'); a.textContent = last.healed ? '💚' : S.TYPES[last.type][1]; a.className = last.m1 > 1 ? 'won' : '';
      const b = d.createElement('span'); b.textContent = S.TYPES[last.tg.type][1]; b.className = last.m1 < 1 ? 'won' : '';
      const x = d.createElement('i'); x.textContent = last.m1 > 1 ? '×2 ▶' : last.m1 < 1 ? '×½ ▶' : '▶';
      mid.append(a, x, b);
    } else mid.textContent = 'VS';
    const right = d.createElement('div');
    right.className = 'side';
    f.foes.forEach((e, j) => {
      const c = e.q.thing ? Object.assign(d.createElement('span'), { textContent: '🎯' }) : spr(e.look || (e.look = looks.foeOf(e.q)), 'left', 'foe' + (e.hp <= 0 ? ' down' : f.over && !f.won ? ' win' : f.flash.foe === e ? ' hit' : '') + (!f.over && f.foes.length > 1 && j === f.target && e.hp > 0 ? ' aim' : ''));
      if (e.q.thing) c.className = 'thing' + (e.hp <= 0 ? ' down' : f.flash.foe === e ? ' hit' : '');
      c.title = e.n;
      if (!f.over && e.hp > 0 && f.foes.length > 1) c.addEventListener('click', (ev) => { ev.stopPropagation(); f.target = j; drawFight(); });
      right.appendChild(c);
    });
    arena.append(left, mid, right);
    if (!f.over) arena.appendChild(f.lane); // the shots in flight keep flying through a redraw
    return arena;
  }
  const fightStanding = (f) => f.foes.filter((e) => e.hp > 0);
  const fightAim = (f) => { if (!f.foes[f.target] || f.foes[f.target].hp <= 0 || f.foes[f.target].out) f.target = Math.max(0, f.foes.findIndex((e) => e.hp > 0 && !e.out)); return f.foes[f.target]; };
  function fightNextTarget() { // T: aim at the next enemy who still stands
    const f = S.fight;
    if (!f || f.over) return;
    for (let k = 1; k <= f.foes.length; k++) { const j = (f.target + k) % f.foes.length; if (f.foes[j].hp > 0 && !f.foes[j].out) { f.target = j; break; } }
    drawFight();
  }
  // ⏱ The fight runs in real time. Every enemy still standing shoots at you again and again; each shot flies across the
  // arena as the sign of its damage type. 🛡 Defend raises your guard for a moment: a shot that lands while it is up is
  // blocked. ⚔️ Attack (or a spell) hits the enemy you aim at. Both have a cooldown, so you have to time them.
  function fightAttack(spell) {
    const f = S.fight;
    if (!f || f.over) return;
    const att = f.side[0];
    if (f.clock < f.atkReady) return; // still cooling down
    if (spell && att.mp < spell.cost) return;
    if (spell && spell.heal && att.hp >= att.max) return;
    const roll = () => 1 + (Math.random() * 2 - 1) * S.RPG.swing;
    const tg = fightAim(f);
    const type = spell && spell.type !== undefined ? spell.type : att.type; // the type of this attack
    let out = 0, m1 = 1, healed = 0, head;
    if (spell) att.mp -= spell.cost;
    if (spell && spell.heal) {
      healed = Math.min(att.max - att.hp, spell.heal);
      att.hp += healed;
      head = 'You cast ' + spell.icon + ' ' + spell.n + ': +' + healed + ' HP';
    } else {
      m1 = S.typeMult(type, tg.type);
      out = Math.max(1, Math.round((spell ? att.dmgBy[type] * spell.pow : att.dmg) * m1 * roll()));
      tg.hp = Math.max(0, tg.hp - out);
      head = (spell ? 'You cast ' + spell.icon + ' ' + spell.n + ' ' + S.TYPES[type][1] + ': ' + out + ' to ' + tg.n : (f.mode ? 'You ' + S.TYPES[type][1] + ' press ' + (tg.q.thing ? 'on' : tg.n) + ': ' + out : 'You ' + S.TYPES[type][1] + ' hit ' + tg.n + ' for ' + out)) + (m1 === 1 ? '' : ' (' + S.typeWord(m1) + ')') + (tg.hp <= 0 ? (f.mode ? '' : '. ' + tg.n + ' is down') : '');
      f.flash.foe = tg;
    }
    f.atkReady = f.clock + S.RPG.atkCd;
    f.rounds++;
    f.last = { tg, out, m1, type, healed };
    f.log = head;
    fightAim(f);
    if (!fightStanding(f).length) fightEnd(true);
    else drawFight();
  }
  function fightDefend() {
    const f = S.fight;
    if (!f || f.over || f.clock < f.defReady) return;
    f.shieldUntil = f.clock + S.RPG.shield;
    f.defReady = f.clock + S.RPG.defCd;
    fightPaint(f);
  }
  // what changes between two redraws: the cooldowns on the buttons and your raised guard
  function fightPaint(f) {
    const ui = f.ui;
    if (!ui) return;
    const cd = (ready, len) => Math.max(0, Math.min(100, (ready - f.clock) / len * 100)) + '%';
    for (const el of ui.atk) el.style.width = cd(f.atkReady, S.RPG.atkCd);
    if (ui.def) ui.def.style.width = cd(f.defReady, S.RPG.defCd);
    if (ui.hero) ui.hero.classList.toggle('shield', f.clock < f.shieldUntil);
  }
  function fightTick(f, now) {
    if (S.fight !== f || f.over) return;
    const win = f.host.d.defaultView || window;
    f.clock += Math.max(0, Math.min(100, now - (f.prev || now))); // a hidden tab pauses the fight instead of piling shots up
    f.prev = now;
    const c = f.clock;
    const me = f.side[0];
    const d = f.host.d;
    f.foes.forEach((e, j) => { // 🏹 each one shoots in their own rhythm
      if (e.hp <= 0 || c < e.next) return;
      const fierce = Math.random() < S.RPG.fierce; // 💥 now and then one that no guard stops
      const el = d.createElement('span');
      el.className = 'shot' + (fierce ? ' fierce' : '');
      el.textContent = S.TYPES[e.type][1];
      el.style.top = (38 + j * 16) + '%';
      f.lane.appendChild(el);
      f.shots.push({ foe: e, t0: c, t1: c + S.RPG.flyMin + Math.random() * (S.RPG.flyMax - S.RPG.flyMin), el, fierce });
      e.next = c + S.RPG.fire * (0.8 + Math.random() * 0.4);
    });
    let redraw = false;
    for (const s of [...f.shots]) {
      const p = (c - s.t0) / (s.t1 - s.t0);
      if (p < 1 && s.foe.hp > 0) { s.el.style.left = (86 - 73 * p) + '%'; continue; }
      s.el.remove();
      f.shots.splice(f.shots.indexOf(s), 1);
      if (s.foe.hp <= 0) continue; // the shot of someone you just brought down fizzles
      const icon = S.TYPES[s.foe.type][1];
      if (c < f.shieldUntil && !s.fierce) { // 🛡 blocked
        f.blocked++;
        const pop = d.createElement('span');
        pop.className = 'pop';
        pop.textContent = '🛡 Blocked!';
        f.lane.appendChild(pop);
        win.setTimeout(() => pop.remove(), 600);
        f.log = f.mode ? '🛡 You hold your ground ' + icon : '🛡 You block ' + s.foe.n + '\'s ' + icon;
        if (f.ui && f.ui.log) f.ui.log.textContent = f.log + '.';
        continue;
      }
      const m = S.typeMult(s.foe.type, me.type);
      const back = Math.max(1, Math.round(s.foe.dmg * m * (s.fierce ? S.RPG.fiercePow : 1) * (1 + (Math.random() * 2 - 1) * S.RPG.swing)));
      me.hp = Math.max(0, me.hp - back);
      f.taken++;
      if (s.fierce) f.fierce++;
      f.flash.hero = true;
      f.log = f.mode ? (s.foe.q.thing ? 'It' : s.foe.n) + ' ' + icon + ' ' + (s.fierce ? '💥 ' + (s.foe.q.thing ? 'goes badly wrong' : 'catches you off guard') : s.foe.q.thing ? 'goes against you' : 'pushes against you') + ': −' + back + (me.hp <= 0 ? ' – you cannot go on' : '')
        : s.fierce ? s.foe.n + ' ' + icon + ' 💥 ' + (c < f.shieldUntil ? 'breaks through your guard' : 'lands a fierce hit') + ': ' + back + (m === 1 ? '' : ' (' + S.typeWord(m) + ')') + (me.hp <= 0 ? ' – you are knocked out' : '')
        : s.foe.n + ' ' + icon + ' hits you for ' + back + (m === 1 ? '' : ' (' + S.typeWord(m) + ')') + (me.hp <= 0 ? ' – you are knocked out' : '');
      redraw = true;
      if (me.hp <= 0) { fightEnd(false); return; }
    }
    if (redraw) drawFight();
    fightPaint(f);
    win.requestAnimationFrame((t) => fightTick(f, t));
  }
  function fightEnd(won) {
    const f = S.fight;
    const v = S.rpgGet();
    if (f.mode) { // 🎯 an attempt: experience for its stat, nothing else at stake
      const st = S.STATS[f.mode.stat];
      const g = won ? S.STAT.exp(f.foes[0].s) : 0;
      const r = S.statAdd(v, st.k, g);
      if (g) S.rpgSet(r.v);
      f.statGain = g; f.statUp = r.up; f.statOf = st;
      f.over = true; f.won = won; f.gain = 0; f.loss = 0; f.hit = null; f.bonus = 0; f.expGain = 0; f.lvlUp = 0; f.learned = [];
      f.shots = []; f.lane.textContent = '';
      drawFight();
      return;
    }
    const pay = S.RPG.gangPay[Math.min(f.foes.length, S.RPG.gangPay.length) - 1];
    // 💰 money from those knocked out; ⭐ experience: full for knocked out or given up, half for those who ran (or still stood when the goal was won)
    const ko = (e) => e.hp <= 0 && !e.out;
    const expShare = (e) => (ko(e) || e.out === 'surr' ? 1 : 0.5);
    const gain = won ? Math.round(f.foes.filter((e) => !f.turn || ko(e)).reduce((a, e) => a + S.RPG.reward(e.s), 0) * pay) : 0;
    const expGain = won ? Math.round(f.foes.reduce((a, e) => a + S.LEVEL.exp(e.lv || S.foeLevel(v.lvl, e.s)) * (f.turn ? expShare(e) : 1), 0) * pay) : 0;
    f.surr = f.turn && won ? f.foes.filter((e) => e.out === 'surr') : [];
    f.ran = f.turn ? f.foes.filter((e) => e.out === 'fled') : [];
    if (f.ran.length) fateSave(f.ran, 'fled');
    const loss = won || f.dice || f.turn ? 0 : Math.floor(v.money / 2); // 🎲 with dice a loss costs a setback instead
    const foes = { ...v.foes };
    const gone = [];
    let hit = null, bonus = 0; // 📜 quest enemies: the quest counts down, and its last one pays the bonus
    if (won) for (const e of f.foes) {
      if (f.turn && !ko(e)) { if (e.out === 'fled' && !e.q.gang && !e.q.beast) foes[String(e.n).toLowerCase()] = e.s + 1; continue; } // 🏃 ran: back stronger; 🏳 gave up: you decide below
      if (e.q.foe) { if (e.q.id) S.questBeaten.add(e.q.id); const h = S.questHit(e.q.foe); if (h) { hit = h; if (h.done) bonus += S.QUEST.bonus(h.quest); } }
      else if (e.q.beast) gone.push(e.q.id); // 🐾 a beaten creature leaves the map
      else if (!e.q.gang) foes[String(e.n).toLowerCase()] = e.s + 1; // a beaten opponent comes back stronger
    }
    f.hit = hit; f.bonus = bonus;
    if (gone.length) beastGone(gone);
    // ⭐ experience for a win, and the levels it brings
    const { lvl, exp, learned } = S.rpgAddExp(v, expGain);
    f.expGain = expGain; f.lvlUp = lvl > v.lvl ? lvl : 0; f.learned = learned;
    // 📊 …and for the stat behind your skill (melee ← Strength, ranged ← Dexterity, magic ← Intelligence)
    const st = S.STATS.find((x) => x.k === S.heroStat(v));
    const sg = won ? Math.round(f.foes.reduce((a, e) => a + S.STAT.exp(e.s), 0) * pay) : 0;
    const r = S.statAdd({ ...v, money: v.money + gain + bonus - loss, foes, lvl, exp }, st.k, sg);
    f.statGain = sg; f.statUp = r.up; f.statOf = st;
    S.rpgSet(r.v);
    f.over = true; f.won = won; f.gain = gain; f.loss = loss;
    f.shots = []; f.lane.textContent = '';
    drawFight();
  }
  // 🏳 they gave up: what you do with them
  function fateApply(k) {
    const f = S.fight;
    if (!f || !f.over || f.fate || !(f.surr || []).length) return;
    const list = f.surr;
    const fakes = k === 'capture' ? [] : list.filter((e) => e.fake);
    const real = list.filter((e) => !fakes.includes(e));
    const parts = [];
    if (fakes.length) { // 🐍 it was a trick
      const v = S.rpgGet(), cut = Math.max(1, Math.round(S.heroHp(v) * 0.2));
      S.rpgSet({ ...v, hp: Math.max(1, (v.hp || 1) - cut) });
      fateSave(fakes, 'betrayed');
      f.betrayed = fakes.map((e) => e.n);
      parts.push('🐍 ' + listAnd(f.betrayed) + ' only pretended – a knife in your side (−' + cut + ' ❤️), and gone');
    }
    if (real.length) {
      if (k === 'capture') {
        let hit = null, bonus = 0;
        for (const e of real) if (e.q.foe) { if (e.q.id) S.questBeaten.add(e.q.id); const h = S.questHit(e.q.foe); if (h) { hit = h; if (h.done) bonus += S.QUEST.bonus(h.quest); } }
        if (bonus) { const v = S.rpgGet(); S.rpgSet({ ...v, money: v.money + bonus }); }
        if (hit) { f.hit = hit; f.bonus = bonus; }
      }
      if (k === 'take') { const add = real.reduce((a, e) => a + S.RPG.reward(e.s), 0); const v = S.rpgGet(); S.rpgSet({ ...v, money: v.money + add }); f.gain += add; parts.push('💰 +' + add + ' from their purse' + (real.length > 1 ? 's' : '')); }
      if (k === 'biz' && S.bizRecruit) for (const e of real) S.bizRecruit(e.n, (e.q.job ? 'a ' + e.q.job + ', ' : '') + 'who gave up a fight with you', e.s >= 4 ? 3 : 2);
      fateSave(real, k);
      parts.unshift((k === 'biz' ? '🏯' : FATES[k].icon) + ' ' + listAnd(real.map((e) => e.n)) + ' – ' + (k === 'biz' ? 'joins ' + ((S.bizName && S.bizName()) || 'your business') : FATES[k].note));
    }
    f.fate = k;
    f.fateLine = parts.join('. ');
    drawFight();
  }
  // the ending in words, for the story
  function endWords(f) {
    const out = [];
    if (f.goal && f.goal.done) out.push(f.goal.k === 'escape' ? 'gets away as planned' : f.goal.k === 'hold' ? 'holds out until ' + f.goal.what : f.goal.k === 'grab' ? 'grabs ' + f.goal.what : 'protects ' + f.goal.what);
    if (f.goal && f.goal.k === 'protect' && f.ward && f.ward.hp <= 0) out.push('could not protect ' + f.goal.what);
    const real = (f.surr || []).filter((e) => !(f.betrayed || []).includes(e.n));
    if (real.length) {
      const who = listAnd(real.map((e) => e.n));
      const w = { spare: 'spares ' + who + ', who now owes the protagonist their life', capture: 'takes ' + who + ' prisoner', letgo: 'lets ' + who + ' go', take: 'takes ' + who + '\'s purse and lets them go', recruit: 'takes ' + who + ' in – they join the protagonist', biz: 'offers ' + who + ' a place at ' + ((S.bizName && S.bizName()) || 'the business') + ', and they accept' }[f.fate || 'letgo'];
      out.push(who + (real.length > 1 ? ' give up' : ' gives up') + '; the protagonist ' + w);
    }
    if ((f.betrayed || []).length) out.push(listAnd(f.betrayed) + ' only pretended to give up, stabbed the protagonist and ran');
    if ((f.ran || []).length) out.push(listAnd(f.ran.map((e) => e.n)) + ' ran away');
    return out.join('; ');
  }
  const listAnd = (names) => (names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0] || '');
  const fightFoeNames = (f) => listAnd(f.foes.map((e) => e.n));
  function fightTell() { // the result becomes your turn, so the story tells the fight
    const f = S.fight;
    const q = f.q;
    const story = S.vnInputMode() === 'storyteller';
    const names = f.side.slice(1).map((a) => a.n);
    const withWho = names.length ? ' together with ' + listAnd(names) : '';
    const job = f.foes.every((e) => e.q.job && e.q.job === q.job && (e.q.foe || e.q.gang)) ? q.job : '';
    const whom = f.foes.length === 1 ? (q.foe && q.job ? q.n + ' the ' + q.job : q.n)
      : job ? 'the ' + f.foes.length + ' ' + S.questPlural({ count: 2, enemy: job }) + ' ' + fightFoeNames(f) : fightFoeNames(f);
    let text = f.mode ? 'try to ' + f.mode.act + ', and ' + (f.won ? 'succeed' : f.gaveUp ? 'give up' : 'fail') : 'fight ' + whom + withWho + ' and ' + (f.won ? 'win' : 'lose') + (f.gaveUp ? ', giving up' : '');
    const ending = f.turn ? endWords(f) : '';
    if (ending) text += ' – ' + ending.replace(/the protagonist/g, story ? 'you' : 'they');
    if (f.twistNote) text += ' (in the middle of it: ' + f.twistNote.replace(/The protagonist/g, story ? 'You' : 'They').replace(/\.$/, '') + ')'; // 🌪
    if (f.hit) text += f.hit.done ? '. That was the last one: the task is done' : '. ' + f.hit.quest.left + ' more ' + (f.hit.quest.left > 1 ? S.questPlural(f.hit.quest) : f.hit.quest.enemy) + ' to go';
    if (story) text = 'You ' + text + '.';
    const ctl = S.findTurnControls(S.liveViewer());
    const kind = story && ctl && ctl.buttons.write ? 'write' : 'do';
    closeFight();
    const msg = f.mode ? '🎯 ' + (f.won ? 'It worked' : 'It did not work') + '…' : '⚔️ ' + (f.won ? 'You beat ' + fightFoeNames(f) + ' (+' + f.gain + ' 💰)' : fightFoeNames(f) + ' beat you' + (f.loss ? ' (−' + f.loss + ' 💰)' : '')) + '…';
    const lost = (f.dice || f.turn) && !f.won && !f.fled;
    if (f.fled) f.gaveUp = true;
    if (lost) f.costs = S.setbackOptions(f);
    const plain = () => { // the short turn ("fight Bram and win"): the story's AI tells the rest
      const cost = S.payCost(f);
      if (!S.sendTurn(S.liveViewer(), text + (cost && /🩹/.test(cost) && f.costs ? (story ? ' You are hurt.' : ', and get hurt') : ''), kind)) { f.host.say('Can\'t find the ✍️ Your turn box – update the NovelAI script and keep its 🎨 Illustration panel open.' + cost); return; }
      f.host.done(f, msg + cost);
    };
    // ✍️ With script 3.31+ the AI reads the story and writes how the fight ended, as story text in the story's own voice
    if (!S.scriptAtLeast(3, f.mode ? 33 : 31)) { plain(); return; }
    const me = f.side[0];
    const v = S.rpgGet();
    const left = f.foes.reduce((a, e) => a + e.hp, 0) / f.foes.reduce((a, e) => a + e.max, 0);
    const how = f.gaveUp ? '' : f.won ? (me.hp / me.max > 0.6 ? 'without much trouble' : me.hp / me.max < 0.3 ? 'only barely, badly hurt' : 'after a hard fight')
      : left < 0.3 ? 'after very nearly winning' : left > 0.75 ? 'without landing much' : 'after a hard fight';
    const foeTypes = [...new Set(f.foes.map((e) => S.TYPES[e.type][0] + (e.type === 2 ? '' : ' attacks')))].join(' and ');
    const note = (f.twistNote ? 'In the middle of it: ' + f.twistNote + ' ' : '') + (S.dzNote?.(f) || '') + (ending ? 'How it ended: ' + ending + '. ' : '') + (f.hit ? (f.hit.done ? 'That was the last of the ' + S.questPlural({ count: 2, enemy: f.hit.quest.enemy }) + ': the task is done.' : f.hit.quest.left + ' more ' + (f.hit.quest.left > 1 ? S.questPlural(f.hit.quest) : f.hit.quest.enemy) + ' ' + (f.hit.quest.left > 1 ? 'are' : 'is') + ' still out there.') : '');
    const id = 'f' + Date.now().toString(36);
    const costs = lost && S.scriptAtLeast(3, 46) ? f.costs.map((o) => o.text) : undefined;
    if (f.mode ? !S.sendCastRequest({ fightline: { id, won: !!f.won, gaveUp: !!f.gaveUp, act: f.mode.act, stat: S.STATS[f.mode.stat].n.toLowerCase(), foes: q.thing ? '' : q.n, setbacks: costs,
      how: f.gaveUp ? '' : f.won ? (me.hp / me.max > 0.6 ? 'easily' : me.hp / me.max < 0.3 ? 'only just' : 'with some effort') : left < 0.3 ? 'after very nearly managing it' : left > 0.75 ? 'getting nowhere at all' : 'despite a good try' } })
      : !S.sendCastRequest({ fightline: { id, won: !!f.won, gaveUp: !!f.gaveUp, foes: fightFoeNames(f), foeKind: f.foes.length > 1 && job ? f.foes.length + ' ' + S.questPlural({ count: 2, enemy: job }) : f.foes.length === 1 && q.job && (q.foe || q.gang) ? 'a ' + q.job : '',
      setbacks: costs, how, hero: (S.classOf(v) ? 'a ' + S.classOf(v).n.toLowerCase() + ', ' : '') + (v.w ? 'a ' + S.gearName('weapon', v.w, v).toLowerCase() + ' (' + S.TYPES[v.type][0] + ')' : S.TYPES[v.type][0] + (v.type === 2 ? '' : ' attacks')), foe: foeTypes, note,
        party: names.length ? listAnd(names) + (f.side.slice(1).some((a) => a.hp <= 0) ? ' (' + listAnd(f.side.slice(1).filter((a) => a.hp <= 0).map((a) => a.n)) + ' was knocked down)' : '') : '' } })) { plain(); return; } // 🛡 who fought at your side
    f.host.say(f.mode ? '✍️ Writing how it turned out…' : '✍️ Writing how the fight ended…');
    let n = 0;
    const timer = setInterval(() => {
      n++;
      const ans = S.readMapAnswer(id);
      if (!ans && n < 60) return;
      clearInterval(timer);
      if (ans && ans.ok) f.host.done(f, msg + S.payCost(f, ans.pick, ans.name));
      else plain(); // no usable text from the AI: the short turn, as before
    }, 500);
  }
  function drawFight() {
    const f = S.fight;
    if (f.turn && !f.over) { drawTurn(); return; }
    const d = f.host.d;
    const box = f.el;
    box.textContent = '';
    const many = f.foes.length > 1;
    const tg = fightAim(f);
    f.ui = { atk: [], def: null, log: null, hero: null };
    const cool = (b, key) => { const i = d.createElement('i'); i.className = 'cd'; b.classList.add('cdb'); b.appendChild(i); if (key === 'def') f.ui.def = i; else f.ui.atk.push(i); return b; };
    const h = d.createElement('b');
    h.textContent = f.mode ? S.STATS[f.mode.stat].icon + ' ' + f.mode.act.charAt(0).toUpperCase() + f.mode.act.slice(1) : '⚔️ You vs ' + fightFoeNames(f);
    const row = (name, type, n, max, cls) => {
      const r = d.createElement('div'); r.className = 'hp' + (cls ? ' ' + cls : '') + (n <= 0 ? ' out' : '');
      const a = d.createElement('span'); a.textContent = name + ' ' + S.TYPES[type][1]; a.title = S.TYPES[type][2];
      const bar = d.createElement('span'); bar.className = 'bar';
      const fill = d.createElement('i'); fill.style.width = Math.max(0, Math.min(100, n / max * 100)) + '%'; if (n / max <= 0.3) fill.className = 'low';
      const num = d.createElement('em'); num.textContent = n + ' / ' + max;
      bar.append(fill, num);
      r.append(a, bar);
      return r;
    };
    const log = d.createElement('div');
    log.className = 'log';
    const btns = d.createElement('div');
    btns.className = 'row';
    const spells = d.createElement('div');
    spells.className = 'row spells';
    if (!f.over && f.dice) { // 🎲 before the roll: the odds and what is at stake
      const v = S.rpgGet();
      const dc = f.dice.dc, b = f.dice.bonus.total, pct = Math.round(S.diceChance(b, dc) * 100);
      const base = f.foes.reduce((a, e) => a + e.dmg, 0);
      log.textContent = '🎲 d20 ' + (b >= 0 ? '+ ' + b : '− ' + -b) + ' (' + f.dice.bonus.text + ')' + (f.mode ? '' : (f.foes.length > 1 ? ' against ' + f.foes.length + ' at once' : '')) + ' – you need ' + dc + ': ' + pct + '% chance. ' +
        (f.mode ? 'Success: +' + S.STAT.exp(f.foes[0].s) + ' ' + S.STATS[f.mode.stat].n + ' exp. A failure costs something – the story decides what.'
          : 'You have ' + S.hpLine(v) + '. A clear win costs about ' + Math.round(base * 0.4) + ' ❤️, a close one ' + Math.round(base) + ', a loss ' + Math.round(base * 2) + ' – and something more: gold, a thing you carry, or a wound.');
      const go = S.fightBtn(d, '🎲 Roll', 'Roll the d20 (key 1 or Enter)', () => S.diceRoll());
      go.className = 'rps';
      btns.append(go, S.fightBtn(d, '✖ Not now', 'Leave it – nothing happens', () => { const host = f.host; closeFight(); host.closed(); }));
    } else if (!f.over) {
      log.textContent = f.log ? f.log + '.' : f.mode ? 'A test of ' + S.STATS[f.mode.stat].icon + ' ' + S.STATS[f.mode.stat].n + ' (' + S.rpgGet()[S.STATS[f.mode.stat].k] + ') against difficulty ' + f.foes[0].s + '. Press ' + S.STATS[f.mode.stat].icon + ' ' + S.STATS[f.mode.stat].verb + ' whenever it is ready to wear the resistance down, and 🛡 Defend just before something lands on you – a red 💥 one cannot be stopped. Win: +' + S.STAT.exp(f.foes[0].s) + ' ' + S.STATS[f.mode.stat].n + ' experience. Nothing is lost if it fails.'
        : (many ? 'They shoot' : f.q.n + ' shoots') + ' at you: press 🛡 Defend just before a shot lands to block it – a red, glowing 💥 shot cannot be blocked. ⚔️ Attack whenever it is ready' + (many ? ' – click an enemy (or press T) to choose who you hit 🎯' : '') + '. ⚔️ beats 🏹, 🏹 beats ✨, ✨ beats ⚔️: strong deals double and takes half.';
      {
        const a = f.side[0];
        const m = S.typeMult(a.type, tg.type);
        const b = cool(S.fightBtn(d, f.mode ? S.STATS[f.mode.stat].icon + ' ' + S.STATS[f.mode.stat].verb : S.TYPES[a.type][1] + ' Attack · ' + S.typeWord(m), 'Hit ' + tg.n + ' with ' + S.TYPES[a.type][2] + ': about ' + Math.round(a.dmg * m) + ' damage. Ready again after ' + S.RPG.atkCd / 1000 + ' s (key 1)', () => fightAttack()));
        b.className += ' rps' + (m > 1 ? ' strong' : m < 1 ? ' weak' : '');
        const g = cool(S.fightBtn(d, '🛡 Defend', 'Raise your guard for a moment: a shot that lands while it is up does nothing. Ready again after ' + S.RPG.defCd / 1000 + ' s (key 2 or Space)', () => fightDefend()), 'def');
        g.className += ' rps guard';
        btns.append(b, g);
      }
      btns.appendChild(S.fightBtn(d, '🏳 Give up', 'Ends the fight as lost', () => { f.gaveUp = true; fightEnd(false); }));
      // 🔮 your spells
      const me = f.side[0];
      for (const sp of f.spells) {
        const m = sp.heal ? 1 : S.typeMult(sp.type, tg.type);
        const b = S.fightBtn(d, sp.icon + ' ' + sp.n + ' · ' + sp.cost + ' MP' + (sp.heal ? '' : ' · ' + S.TYPES[sp.type][1] + ' ' + S.typeWord(m)),
          (sp.heal ? 'Gives you ' + sp.heal + ' HP back' : S.TYPES[sp.type][2] + ' damage, about ' + Math.round(me.dmgBy[sp.type] * sp.pow * m)) + ' for ' + sp.cost + ' mana; uses the Attack cooldown (key ' + sp.key.toUpperCase() + ')', () => fightAttack(sp));
        cool(b);
        b.className += ' spell' + (m > 1 ? ' strong' : m < 1 ? ' weak' : '');
        b.disabled = me.hp <= 0 || me.mp < sp.cost || (sp.heal && me.hp >= me.max);
        spells.appendChild(b);
      }
    } else {
      const statLine = f.statGain ? ' ' + f.statOf.icon + ' +' + f.statGain + ' ' + f.statOf.n + ' exp.' + (f.statUp ? ' ⬆ ' + f.statOf.n + ' ' + f.statUp + '!' : '') : '';
      const grow = f.mode ? '' : f.won ? ' ⭐ +' + f.expGain + ' exp.' + (f.lvlUp ? ' ⬆ Level ' + f.lvlUp + '! +' + S.LEVEL.hp + ' HP, +' + S.LEVEL.dmg + ' damage, +' + S.LEVEL.mana + ' MP' + (f.learned.length ? ', new skill: ' + f.learned.join(', ') : '') + '.' : '') : '';
      const group = f.won && many ? ' (' + f.foes.length + ' at once: ×' + S.RPG.gangPay[Math.min(f.foes.length, S.RPG.gangPay.length) - 1] + ')' : '';
      log.textContent = (f.log ? f.log + '.  ' : '') + (f.mode ? (f.won ? '✅ It works!' : f.gaveUp ? '🏳 You give it up.' : '❌ It does not work. Train ' + f.statOf.n + ', or hold your ground more often.') : f.won && f.hit ? '🏆 You win! +' + f.gain + ' 💰' + group + '. ' + (f.hit.done ? '📜 Quest done: ' + f.hit.quest.title + '! +' + f.bonus + ' 💰 bonus.' : '📜 ' + f.hit.quest.title + ': ' + f.hit.quest.left + ' left.')
          : f.won ? '🏆 You win! +' + f.gain + ' 💰' + group + '. ' + (f.q.gang ? '' : f.q.n + ' will be stronger next time (💪 ' + (f.foes[0].s + 1) + ').')
        : '💀 You lose.' + (f.loss ? ' −' + f.loss + ' 💰 (half your money).' : '') + ' Block more shots, train, buy gear, or use a skill or spell that is strong against ' + S.TYPES[f.foes[0].type][2] + (many ? ' – or take on fewer at once' : '') + '.') + grow + statLine + (f.blocked + f.taken ? '  🛡 Blocked ' + f.blocked + ' of ' + (f.blocked + f.taken) + ' shots' + (f.fierce ? ' (' + f.fierce + ' 💥 could not be blocked)' : '') + '.' : '');
      if (f.dice || f.turn) {
        const hpTxt = f.mode ? '' : ' −' + (f.hpLoss || 0) + ' ❤️ (now ' + S.rpgGet().hp + '/' + S.heroHp(S.rpgGet()) + ').';
        log.textContent = f.log + (/!$/.test(f.log) ? '  ' : '.  ') + (f.mode ? (f.won ? '✅ It works!' : '❌ It does not work.') : f.won ? '🏆 You win! +' + f.gain + ' 💰' + group + '.' + (f.hit ? ' ' + (f.hit.done ? '📜 Quest done: ' + f.hit.quest.title + '! +' + f.bonus + ' 💰 bonus.' : '📜 ' + f.hit.quest.title + ': ' + f.hit.quest.left + ' left.') : '') : '💀 You lose.') +
          hpTxt + grow + statLine + (f.won ? '' : ' It costs you something more – 📖 the story tells what: gold, a thing you carry, or a wound.');
        if (f.fled) log.textContent = f.log + (f.dealt ? '.  🤝 You took the deal' + (f.dealt.cost ? ' (−' + f.dealt.cost + ' 💰)' : '') + ' – the fight is over.' : '.  🏃 You got away – no reward, no cost.') + hpTxt;
      }
      if (f.turn && f.turn.log.length) log.textContent = f.turn.log.slice(-2).join('\n') + '\n' + log.textContent; // how it ended
      if (f.turn && (f.surr || []).length && !f.fate) { // 🏳 they gave up: you decide
        const who = listAnd(f.surr.map((e) => e.n));
        log.textContent += '\n🏳 ' + who + (f.surr.length > 1 ? ' have' : ' has') + ' given up. What do you do?';
        for (const k of Object.keys(FATES)) { const b = S.fightBtn(d, FATES[k].icon + ' ' + FATES[k].n, FATES[k].tip, () => fateApply(k)); if (k === 'spare') b.className = 'rps'; btns.appendChild(b); }
        if (S.bizName && S.bizName()) btns.appendChild(S.fightBtn(d, '🏯 Offer a place at ' + S.bizName(), 'They join your business as a member', () => fateApply('biz')));
        const rows0 = f.side.map((a) => row(a.me ? 'You' : '🛡 ' + a.n, a.type, a.hp, a.max, a.me ? '' : 'ally'));
        box.append(h, ...rows0, log, btns);
        return;
      }
      if (f.fateLine) log.textContent += '\n' + f.fateLine + '.';
      if (f.turn && (f.ran || []).length) log.textContent += '\n🏃 ' + listAnd(f.ran.map((e) => e.n)) + ' ran – half the experience; they may be back, stronger.';
      if (f.goal && f.goal.done) log.textContent += '\n🎯 Goal: ' + goalText(f.goal) + ' ✅';
      const go = S.fightBtn(d, '📖 Continue the story', 'Sends the result as your turn, so the story tells the fight (Enter)', () => fightTell());
      go.className = 'rps';
      btns.append(go, S.fightBtn(d, 'Close', 'Keep the result, but do not put the fight into the story' + ((f.dice || f.turn) && !f.won && !f.fled ? ' (a loss then costs a wound)' : ''), () => { const host = f.host; const m = S.payCost(f); closeFight(); if (m) host.say(m.trim()); host.closed(f); }));
    }
    const rows = f.side.map((a) => row(a.me ? 'You' : '🛡 ' + a.n, a.type, a.hp, a.max, a.me ? '' : 'ally'));
    if (!f.mode && !f.dice && !f.turn) { // 🔷 your mana, under your HP
      const me = f.side[0];
      const r = d.createElement('div'); r.className = 'hp mana';
      const a = d.createElement('span'); a.textContent = 'Mana';
      const bar = d.createElement('span'); bar.className = 'bar';
      const fill = d.createElement('i'); fill.style.width = Math.max(0, me.mp / me.mpMax * 100) + '%';
      const num = d.createElement('em'); num.textContent = me.mp + ' / ' + me.mpMax;
      bar.append(fill, num); r.append(a, bar);
      rows.splice(1, 0, r);
    }
    const foeRows = f.foes.map((e, j) => {
      const aimed = many && !f.over && j === f.target && e.hp > 0;
      const r = row((aimed ? '🎯 ' : '') + (f.mode ? (e.q.thing ? 'Difficulty ' + e.s : e.n + ' resists') : e.n), e.type, e.hp, e.max, 'foe' + (aimed ? ' aim' : '') + (many && !f.over && e.hp > 0 ? ' pick' : ''));
      if (many && !f.over && e.hp > 0) { r.title = 'Aim at ' + e.n + ' (T: the next one)'; r.addEventListener('click', (ev) => { ev.stopPropagation(); f.target = j; drawFight(); }); }
      return r;
    });
    f.ui.log = log;
    if (f.dice || f.turn) box.append(h, ...(f.mode ? [] : rows), ...foeRows, log, btns);
    else box.append(h, fightArena(f), ...rows, ...foeRows, log, btns);
    if (spells.children.length) box.appendChild(spells);
    f.flash = { hero: false, foe: null };
    fightPaint(f);
  }
  // q = who you fight; more = others who fight at their side (up to RPG.gang.length in all). In a group each one is a
  // little weaker (RPG.gang), and beating a group pays more (RPG.gangPay).
  function startFight(q, host, more, mode) {
    closeFight();
    const v = S.rpgGet();
    const all = [q, ...(more || [])].slice(0, S.RPG.gang.length);
    const g = S.RPG.gang[all.length - 1];
    const box = host.d.createElement('div');
    box.className = 'nai-il-map-fight';
    for (const ev of ['click', 'pointerdown', 'pointerup']) box.addEventListener(ev, (e) => e.stopPropagation());
    const sv = mode ? v[S.STATS[mode.stat].k] : 0; // 🎯 an attempt is fought with its stat alone: no gear, no spells
    const me = mode ? { n: 'You', me: true, hp: S.RPG.hp(sv) + S.LEVEL.hp * (v.lvl - 1), max: S.RPG.hp(sv) + S.LEVEL.hp * (v.lvl - 1), dmg: S.RPG.dmg(sv) + S.LEVEL.dmg * (v.lvl - 1), dmgBy: [], type: 3 + mode.stat, mp: 0, mpMax: 0 }
      : { n: 'You', me: true, hp: S.heroHp(v), max: S.heroHp(v), dmg: S.heroDmg(v), dmgBy: [0, 1, 2].map((t) => S.heroDmg(v, t)), type: v.type, mp: S.heroMana(v), mpMax: S.heroMana(v) };
    const timed = fightMode() === 'timed'; // ⏱ the timed game keeps its own numbers
    const foes = all.map((p, j) => { const s = mode ? mode.d : S.foeStr(p), lv = mode ? 1 : S.foeLevel(v.lvl, s), sc = mode || timed ? 1 : S.foeScale(lv), hp = Math.round(S.RPG.foeHp(s) * g * sc); return { q: p, n: p.n, hp, max: hp, dmg: S.RPG.foeDmg(s) * g * sc, type: mode ? 3 + mode.stat : S.foeType(p), s, lv, next: 1300 + j * Math.round(S.RPG.fire / all.length) }; });
    const lane = host.d.createElement('div');
    lane.className = 'lane';
    lane.appendChild(Object.assign(host.d.createElement('i'), { className: 'mark' }));
    S.fight = { q, host, mode: mode || null, spells: mode ? [] : S.spellsOf(v), side: [me, ...(mode ? [] : S.partyNow(q).filter((a) => !all.some((p) => String(p.n).trim().toLowerCase() === a.n.toLowerCase())))], foes, target: 0, rounds: 0, log: '', over: false, el: box,
      lane, shots: [], clock: 0, prev: 0, atkReady: 0, defReady: 0, shieldUntil: 0, blocked: 0, taken: 0, fierce: 0, flash: { hero: false, foe: null }, ui: null };
    host.parent.appendChild(box);
    if (!mode && fightMode() === 'turns') { turnStart(S.fight, v); drawFight(); return; }
    if (S.diceOn()) { // 🎲 one roll instead of the timed fight
      const f = S.fight;
      f.spells = [];
      if (mode) {
        f.dice = { k: S.STATS[mode.stat].k, dc: S.RPG.dice.task(mode.d), bonus: S.diceBonus(v, S.STATS[mode.stat].k, mode.extra || []) };
      } else {
        const m = S.typeMult(v.type, foes[0].type);
        f.dice = { k: S.heroStat(v), dc: S.RPG.dice.fight(Math.max(...foes.map((e) => e.s))) + S.RPG.dice.crowd * (foes.length - 1),
          bonus: S.diceBonus(v, S.heroStat(v), [['🗡 ' + S.gearName('weapon', v.w, v), v.w], [S.TYPES[v.type][1] + ' ' + (m > 1 ? 'strong' : 'weak'), m > 1 ? S.RPG.dice.edge : m < 1 ? -S.RPG.dice.edge : 0],
            ...f.side.slice(1).map((a) => ['🛡 ' + a.n, (S.PARTY || {}).dice || 1])]) }; // 🛡 each one of your party at your side: +1
        me.hp = v.hp; me.max = S.heroHp(v);
        f.side = [me, ...f.side.slice(1)];
      }
      drawFight();
      return;
    }
    drawFight();
    { const f = S.fight; (host.d.defaultView || window).requestAnimationFrame((t) => fightTick(f, t)); }
  }
  // A group that is not on the map: n enemies of one kind, each with a name of their own.
  function fightGang(job, n, extra) {
    const taken = S.mapNamesTaken();
    const out = [];
    for (let k = 0; k < n; k++) {
      const p = S.mapNewPerson('grass', 'town', taken) || { n: job.charAt(0).toUpperCase() + job.slice(1) + ' ' + (k + 1) };
      taken.add(String(p.n).toLowerCase());
      out.push({ ...extra, n: p.n, g: p.g, job, lore: false, gang: 1 });
    }
    return out;
  }
  function fightKey(e) { // 1 attacks, 2 or Space defends, Q W E R cast, T aims, Enter continues; true when the key was the fight's
    if (!S.fight) return false;
    if (!S.fight.over && S.fight.turn) { const i = '1234567'.indexOf(e.key); if (i === 0) { turnAct('attack'); return true; } if (i === 1) { turnAct('guard'); return true; } if (i >= 2 && S.fight.turn.skills[i - 2]) { turnAct('skill', S.fight.turn.skills[i - 2]); return true; } return false; }
    if (!S.fight.over && S.fight.dice) { if (e.key === '1' || e.key === 'Enter') { S.diceRoll(); return true; } return false; }
    if (!S.fight.over && e.key === '1') { fightAttack(); return true; }
    if (!S.fight.over && (e.key === '2' || e.key === ' ')) { fightDefend(); return true; }
    const sp = !S.fight.over && S.fight.spells.find((x) => x.key === String(e.key).toLowerCase());
    if (sp) { fightAttack(sp); return true; }
    if (!S.fight.over && S.fight.foes.length > 1 && String(e.key).toLowerCase() === 't') { fightNextTarget(); return true; }
    if (S.fight.over && e.key === 'Enter') { fightTell(); return true; }
    return false;
  }
  // ⚔️ In the scene view: choose who to fight – someone in the scene, or a name from the story – and train.
  function openFightPicker() {
    if (!S.lb || S.lb.mini) return;
    const d = S.lb.doc;
    const old = S.lb.center.querySelector('.nai-il-fightpick');
    if (old) { old.remove(); return; }
    closeFight();
    const tell = (m) => { const mg = S.lb && S.lb.tools.querySelector('.nai-il-tool-msg'); if (mg) mg.textContent = m; };
    const host = { d, parent: S.lb.center, say: tell, done: (f, msg) => tell(msg), closed: () => {} };
    const box = d.createElement('div');
    box.className = 'nai-il-map-fight nai-il-fightpick';
    for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup', 'keypress']) box.addEventListener(ev, (e) => e.stopPropagation());
    const paint = () => {
      box.textContent = '';
      const v = S.rpgGet();
      const h = d.createElement('b');
      h.textContent = '⚔️ Fight – or 🎯 try something';
      const st = d.createElement('div');
      st.className = 'log';
      st.textContent = 'You: ' + S.levelLine(v) + '  ·  ' + S.STATS.map((x) => x.icon + ' ' + v[x.k]).join(' ') + ' (' + S.heroHp(v) + ' HP, damage ' + S.heroDmg(v) + ', ' + S.heroMana(v) + ' mana)  ·  💰 ' + v.money + '.  ⚔️ Melee beats 🏹 Ranged, 🏹 beats ✨ Magic, ✨ beats ⚔️: strong deals double, weak half.';
      const who = d.createElement('div');
      who.className = 'row';
      const cd = S.readCastData() || S.lb.castData || {};
      const hero = String(cd.hero || '').trim().toLowerCase();
      const seen = new Set();
      for (const c of cd.c || []) {
        const n = String((c && c.n) || '').trim();
        if (!n || n.toLowerCase() === hero || seen.has(n.toLowerCase())) continue;
        seen.add(n.toLowerCase());
        const q = { n, lore: !!c.lb };
        const b = S.fightBtn(d, n + ' (' + S.foeLine(q).short + ')', 'Fight ' + n + ': ' + S.foeLine(q).long + '. Win: +' + S.RPG.reward(S.foeStr(q)) + ' money', () => { box.remove(); startFight(q, host); });
        b.className = 'rps';
        who.appendChild(b);
      }
      const open = S.questsOpen().filter((q) => !S.questIsErrand(q));
      for (const quest of open) { // 📜 the enemies of your quests
        const b = S.fightBtn(d, '📜 A ' + quest.enemy + ' (💪 ' + quest.str + ' · ' + S.TYPES[S.fighterType('', quest.enemy)][1] + ') · ' + quest.left + ' left', quest.title + ' – beat them all for +' + S.QUEST.bonus(quest) + ' money', () => {
          const p = S.mapNewPerson('grass', 'town', S.mapNamesTaken()) || { n: 'A ' + quest.enemy };
          box.remove();
          startFight({ n: p.n, job: quest.enemy, foe: quest.id, s: quest.str, lore: false }, host);
        });
        b.className = 'rps';
        who.appendChild(b);
        for (let n = 2; n <= Math.min(quest.left, S.RPG.gang.length); n++) { // 👥 several of them at once
          who.appendChild(S.fightBtn(d, '👥 ×' + n, 'Fight ' + n + ' ' + S.questPlural({ count: 2, enemy: quest.enemy }) + ' at once: each has ' + Math.round(S.RPG.gang[n - 1] * 100) + '% of their HP and damage, they all hit every round – and the win pays ×' + S.RPG.gangPay[n - 1], () => {
            const g = fightGang(quest.enemy, n, { foe: quest.id, s: quest.str });
            for (const e of g) delete e.gang;
            box.remove();
            startFight(g[0], host, g.slice(1));
          }));
        }
      }
      const other = d.createElement('div');
      other.className = 'row';
      const inp = d.createElement('input');
      inp.type = 'text';
      inp.placeholder = seen.size ? 'Someone else: a name – or a group, e.g. 2 bandits' : 'Who? A name from the story – or a group, e.g. 2 bandits';
      inp.maxLength = 50;
      const goOther = () => {
        const n = inp.value.replace(/\s+/g, ' ').trim();
        if (n.length < 2) { inp.focus(); return; }
        box.remove();
        const m = /^(\d+|two|three)\s+(.{2,})$/i.exec(n); // 👥 "2 bandits": a group
        const cnt = m ? Math.min(S.RPG.gang.length, { two: 2, three: 3 }[m[1].toLowerCase()] || parseInt(m[1], 10)) : 1;
        if (cnt < 2) { startFight({ n: m ? m[2] : n, lore: false }, host); return; }
        let job = m[2].toLowerCase().replace(/^(the|some)\s+/, '');
        if (/[^s]s$/.test(job) && !/(ss|us)$/.test(job)) job = job.replace(/ies$/, 'y').replace(/ves$/, 'f').replace(/(ch|sh|x)es$/, '$1').replace(/s$/, '');
        const g = fightGang(job, cnt, { s: S.foeStr({ n: job }) });
        startFight(g[0], host, g.slice(1));
      };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); goOther(); } });
      other.append(inp, S.fightBtn(d, '⚔️ Fight', 'Fight the one you named', goOther));
      const foot = d.createElement('div');
      foot.className = 'row';
      const tr = S.fightBtn(d, '📊 Stats', 'Strength, Intelligence, Charisma and Dexterity: their experience, and training for money', () => { box.remove(); S.openStatsCard({ d, parent: S.lb.center, say: tell }); });
      // 🎯 try something that is not a fight
      const tryRow = d.createElement('div');
      tryRow.className = 'row try';
      const tin = d.createElement('input');
      tin.type = 'text';
      tin.placeholder = '🎯 Try something, e.g. persuade Tom to let you into the prison';
      tin.maxLength = 120;
      let chosen = -1, byHand = false;
      const sb = S.STATS.map((x, i) => { const b = S.fightBtn(d, x.icon, x.n + ' ' + v[x.k] + ': ' + x.does, () => { chosen = i; byHand = true; mark(); }); b.className = 'stat'; return b; });
      const mark = () => sb.forEach((b, i) => b.classList.toggle('on', i === chosen));
      tin.addEventListener('input', () => { if (!byHand) { chosen = S.statGuess(tin.value); mark(); } });
      const goTry = () => {
        if (S.tryClean(tin.value).length < 3) { tin.focus(); return; }
        if (chosen < 0) { tell('🎯 Choose the stat it takes: 💪 Strength, 🧠 Intelligence, 💬 Charisma or 🤸 Dexterity.'); return; }
        box.remove();
        S.startTry(tin.value, chosen, host);
      };
      tin.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); goTry(); } });
      tryRow.append(tin, ...sb, S.fightBtn(d, '🎯 Try', 'Play it out: the stat you chose against the difficulty. Winning gives that stat experience, and the story tells how it went', goTry),
        S.fightBtn(d, '🎲 Ideas', 'Not sure what to do? The AI reads the scene and offers three things you could try (one short AI call)', () => { box.remove(); S.openIdeas(host); }));
      foot.append(S.fightBtn(d, '👜 Inventory', 'What you carry – things from the story and from shops; ✨ use one and the story goes on with it', () => { box.remove(); S.openInvCard({ d, parent: S.lb.center, say: tell }); }),
        S.fightBtn(d, '🎒 Gear', 'Your weapon and armor – buy better ones', () => { box.remove(); openGearCard({ d, parent: S.lb.center, say: tell }); }),
        S.fightBtn(d, '💾 Save', 'Save this story\'s maps, stats, inventory and quests into the story, for your other devices', () => { box.remove(); S.gameSaveNow(tell); }),
        S.fightBtn(d, '📂 Load', 'Load the game saved in this story', () => { box.remove(); S.gameLoadNow({ d, parent: S.lb.center, say: tell }); }), S.fightBtn(d, S.classLabel(v), S.classTip(v), () => { box.remove(); openClassCard({ d, parent: S.lb.center, say: tell }); }), tr, S.fightBtn(d, '📜 Look for a quest', 'Ask the AI whether the latest story text gives you enemies to defeat', () => { tell('📜 Reading the latest text for a quest…'); S.questScan(S.questLatestText(), true); }),
        S.fightBtn(d, 'Close', '', () => box.remove()));
      box.append(h, st);
      const errands = S.questsOpen().filter(S.questIsErrand); // 💬 📦 the people your quests send you to
      if (errands.length) {
        const er = d.createElement('div');
        er.className = 'row';
        for (const quest of errands) {
          er.appendChild(S.fightBtn(d, (quest.kind === 'deliver' ? '📦 ' : '💬 ') + quest.title, 'Go to ' + quest.who + ' now: sends the turn and finishes the quest (+' + S.ERRAND[quest.kind].money + ' money, +' + S.ERRAND[quest.kind].exp + ' exp)', () => {
            const story = S.vnInputMode() === 'storyteller';
            let text = quest.kind === 'deliver' ? 'find ' + quest.who + ' and give them ' + (quest.item || 'what you were asked to bring') : 'find ' + quest.who + ' and talk to them';
            if (story) text = 'You ' + text + '.';
            const ctl = S.findTurnControls(S.liveViewer());
            if (!S.sendTurn(S.liveViewer(), text, story && ctl && ctl.buttons.write ? 'write' : 'do')) { tell('Can\'t find the ✍️ Your turn box – keep the script\'s 🎨 Illustration panel open.'); return; }
            const got = S.questDeliver(quest.id);
            box.remove();
            if (got) tell('📜 Quest done: ' + got.quest.title + '! +' + got.money + ' 💰, +' + got.exp + ' exp' + (got.lvlUp ? ' – ⬆ Level ' + got.lvlUp + '!' : '') + '.');
          }));
        }
        box.append(er);
      }
      if (seen.size || open.length) box.append(who);
      box.append(other, tryRow, foot);
    };
    paint();
    S.lb.center.appendChild(box);
  }
  S.parts.rpg = '1.4.1';
  }
})();
