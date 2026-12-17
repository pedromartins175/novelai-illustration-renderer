// ==UserScript==
// @name         NovelAI Battle
// @namespace    https://novelai.net/
// @version      1.0.0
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
    if (e.charged) return 'smash';
    if (e.skills && e.skills.length && !e.justSkill && Math.random() < 0.3) { // 🐾 a creature uses its class's skills
      const fit = e.skills.filter((s) => !(s.heal && !s.pow && e.hp >= e.max * 0.7) && !(s.buff && e.buff[s.buff.k]));
      if (fit.length) { e.next = fit[Math.floor(Math.random() * fit.length)]; e.justSkill = true; return 'skill'; }
    }
    e.justSkill = false;
    let r = Math.random();
    for (const [k, p] of TURN.intents) { if ((r -= p) < 0) return k; }
    return 'attack';
  };
  const intentOf = (e) => (e.intent === 'skill' && e.next ? [e.next.icon, 'uses ' + e.next.n] : INTENT[e.intent]);
  const INTENT = { skill: ['✨', 'uses a skill'], attack: ['🗡', 'attacks'], charge: ['💢', 'winds up a heavy blow'], smash: ['💥', 'SMASH ×' + TURN.smash], guard: ['🛡', 'guards (takes half)'] };
  function turnStart(f, v) { // the fight becomes turn-based
    const me = f.side[0];
    me.hp = v.hp; me.max = S.heroHp(v); me.mp = me.mpMax = S.heroMana(v);
    me.buff = {}; me.dex = v.dex;
    me.dmgBy = [0, 1, 2].map((t) => (t === v.type ? S.heroDmg(v) : S.heroDmg(v, t))); // your weapon's attack, and the others' for skills of another type
    f.side = [me];
    f.spells = [];
    me.st = {};
    for (const e of f.foes) {
      e.dmg = Math.round(e.dmg * TURN.foeHit); e.st = {}; e.buff = {};
      const b = e.q.beast && BEAST_BY[e.q.beast];
      if (b) { e.cls = b.cls; e.icon = b.icon; e.skills = SKILLS[b.cls].filter((s, i) => !i || s.lvl <= e.lv); }
      e.intent = pickIntent(e);
    }
    f.turn = { n: 1, log: ['⚔️ ' + fightFoeNames(f) + (f.foes.length > 1 ? ' face you.' : ' faces you.') + ' Choose what to do.'], skills: skillsOf(v), start: v.hp, busy: false };
  }
  const tlog = (f, line) => { f.turn.log.push(line); if (f.turn.log.length > 6) f.turn.log.shift(); };
  function turnHit(f, e, skill) { // your blow on one enemy: the damage done
    const me = f.side[0];
    const type = !skill || skill.type === 'w' ? me.type : skill.type;
    let pow = skill ? skill.pow || 0 : 1;
    if (skill && skill.exec && e.hp / e.max < skill.exec[0]) pow *= skill.exec[1];
    let n = me.dmgBy[type] * pow * S.typeMult(type, e.type) * (0.85 + Math.random() * 0.3);
    const critP = 0.05 + 0.01 * (me.dex || 0) + (skill && skill.crit || 0);
    const crit = Math.random() < critP;
    if (crit) n *= TURN.crit;
    if (me.buff.atk) n *= 1.5;
    if (e.st.mark) n *= 1.5;
    if (e.intent === 'guard') n *= TURN.guard;
    if (e.buff && e.buff.shield) n *= 0.5;
    if (e.buff && e.buff.evade && Math.random() < 0.75) return { n: 0, crit: false, m: 1, miss: true };
    n = Math.max(1, Math.round(n));
    e.hp = Math.max(0, e.hp - n);
    if (e.st.sleep) delete e.st.sleep; // a blow wakes it
    return { n, crit, m: S.typeMult(type, e.type) };
  }
  function turnAct(kind, skill, item) { // your turn, then theirs
    const f = S.fight;
    if (!f || f.over || !f.turn || f.turn.busy) return;
    const me = f.side[0];
    const live = () => f.foes.filter((e) => e.hp > 0);
    let tg = f.foes[f.target] && f.foes[f.target].hp > 0 ? f.foes[f.target] : live()[0];
    const word = (r) => (r.miss ? ' – it dodges!' : (r.m > 1 ? ' – strong!' : r.m < 1 ? ' – weak…' : '') + (r.crit ? ' Critical!' : ''));
    const held = me.st.stun || me.st.sleep; // 💫 💤 a creature's skill can cost you a turn
    me.guard = false;
    if (held) tlog(f, (me.st.stun ? '💫 You are stunned' : '💤 You are asleep') + ' and lose your turn.');
    else if (kind === 'flee') {
      if (Math.random() < TURN.flee + 0.03 * (me.dex || 0)) { f.fled = true; tlog(f, '🏃 You get away.'); turnFinish(f, null); return; }
      tlog(f, '🏃 You try to run – they cut you off.');
    } else if (kind === 'guard') {
      me.guard = true;
      const g = Math.round(me.mpMax * TURN.mpGuard);
      me.mp = Math.min(me.mpMax, me.mp + g);
      tlog(f, '🛡 You guard (+' + g + ' MP).');
    } else if (kind === 'item') {
      const h = Math.min(me.max - me.hp, potionHeal(me.max));
      me.hp += h;
      S.invLose(item.n);
      tlog(f, S.invIcon(item) + ' You use the ' + item.n + ': +' + h + ' ❤️.');
    } else if (kind === 'attack') {
      const r = turnHit(f, tg);
      tlog(f, '⚔️ You hit ' + tg.n + ': ' + r.n + word(r));
    } else if (skill) {
      if (me.mp < skill.mp) return;
      me.mp -= skill.mp;
      const parts = [];
      if (skill.cost) { const c = Math.round(me.max * skill.cost); me.hp = Math.max(1, me.hp - c); parts.push('−' + c + ' ❤️'); }
      if (skill.pow) {
        for (const e of skill.all ? live() : [tg]) {
          let sum = 0, crit = false, m = 1;
          for (let k = 0; k < (skill.hits || 1) && e.hp > 0; k++) { const r = turnHit(f, e, skill); sum += r.n; crit = crit || r.crit; m = r.m; }
          parts.push(e.n + ' ' + sum + word({ m, crit }));
        }
      }
      if (skill.state) for (const e of skill.all ? live() : [tg]) if (e.hp > 0 && Math.random() < (skill.state.p || 1)) { e.st[skill.state.k] = skill.state.t; parts.push(e.n + ' ' + STATES[skill.state.k][0] + ' ' + STATES[skill.state.k][1]); }
      if (skill.heal) { const h = Math.min(me.max - me.hp, Math.round(me.max * skill.heal)); me.hp += h; parts.push('+' + h + ' ❤️'); }
      if (skill.cure) { me.st = {}; const w = S.rpgGet(); if (w.cond.length) { S.rpgSet({ ...w, cond: w.cond.slice(1) }); parts.push('🩹 ' + w.cond[0].n + ' healed'); } }
      if (skill.buff) { me.buff[skill.buff.k] = skill.buff.t + 1; parts.push(BUFFS[skill.buff.k][0] + ' ' + BUFFS[skill.buff.k][1]); }
      if (skill.mpGain) { const g = Math.round(me.mpMax * skill.mpGain); me.mp = Math.min(me.mpMax, me.mp + g); parts.push('+' + g + ' MP'); }
      tlog(f, skill.icon + ' ' + skill.n + ': ' + parts.join(', ') + '.');
    }
    if (!live().length) { turnFinish(f, true); return; }
    // their turn
    for (const e of live()) {
      if (e.st.stun || e.st.sleep) { tlog(f, (e.st.stun ? '💫 ' : '💤 ') + e.n + ' cannot act.'); if (e.intent === 'smash') e.charged = true; continue; }
      if (e.intent === 'charge') { e.charged = true; continue; }
      if (e.intent === 'guard') continue;
      const smash = e.intent === 'smash';
      const sk = e.intent === 'skill' ? e.next : null;
      e.charged = false;
      if (sk) { // ✨ its skill
        const parts = [];
        if (sk.heal) { const h = Math.min(e.max - e.hp, Math.round(e.max * sk.heal)); e.hp += h; parts.push('+' + h + ' HP'); }
        if (sk.buff) { e.buff[sk.buff.k] = sk.buff.t + 1; parts.push(BUFFS[sk.buff.k][0] + ' ' + BUFFS[sk.buff.k][1]); }
        if (sk.cost) e.hp = Math.max(1, e.hp - Math.round(e.max * sk.cost));
        if (!sk.pow && !sk.state) { tlog(f, sk.icon + ' ' + e.n + ' uses ' + sk.n + ': ' + parts.join(', ') + '.'); continue; }
      }
      if (me.buff.evade) { tlog(f, '💨 ' + e.n + (sk ? '\'s ' + sk.n : '') + ' misses you.'); continue; }
      let n = 0;
      if (!sk || sk.pow) {
        n = e.dmg * (smash ? TURN.smash : sk ? sk.pow * (sk.hits || 1) : 1) * (0.85 + Math.random() * 0.3) * S.typeMult(sk && sk.type !== 'w' ? sk.type : e.type, me.type);
        if (sk && sk.exec && me.hp / me.max < sk.exec[0]) n *= sk.exec[1] / 2;
        if (sk && sk.crit && Math.random() < sk.crit) n *= TURN.crit;
        if (e.buff.atk) n *= 1.5;
        if (me.st.mark) n *= 1.5;
        if (me.guard) n *= TURN.guard;
        if (me.buff.shield) n *= 0.5;
        n = Math.max(1, Math.round(n));
        me.hp = Math.max(0, me.hp - n);
        delete me.st.sleep; // a blow wakes you
      }
      if (sk && sk.state && me.hp > 0 && Math.random() < (sk.state.p || 0.7)) me.st[sk.state.k] = sk.state.t + (sk.state.k === 'poison' || sk.state.k === 'mark' ? 0 : 1);
      tlog(f, (sk ? sk.icon + ' ' + e.n + ' – ' + sk.n + (n ? ': ' + n : '') + (me.st[sk.state && sk.state.k] ? ', you are ' + STATES[sk.state.k][1] : '')
        : smash ? '💥 ' + e.n + ' smashes you: ' + n : '🗡 ' + e.n + ' hits you: ' + n) + (me.guard && n ? ' (guarded)' : ''));
      if (me.hp <= 0) break;
    }
    // the end of the round
    for (const e of live()) {
      if (e.st.poison) { const p = Math.max(1, Math.round(e.max * 0.08)); e.hp = Math.max(0, e.hp - p); tlog(f, '☠️ ' + e.n + ' takes ' + p + ' poison.'); }
      for (const k of Object.keys(e.st)) if (--e.st[k] <= 0) delete e.st[k];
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
    if (me.hp <= 0) { turnFinish(f, false); return; }
    if (!live().length) { turnFinish(f, true); return; }
    for (const e of live()) e.intent = pickIntent(e);
    if (!f.foes[f.target] || f.foes[f.target].hp <= 0) f.target = f.foes.indexOf(live()[0]);
    f.turn.n++;
    drawFight();
  }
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
    const bar = (label, n, max, cls, tail) => {
      const r = d.createElement('div'); r.className = 'hp' + (cls ? ' ' + cls : '') + (n <= 0 && cls !== 'mana' ? ' out' : '');
      const a = d.createElement('span'); a.textContent = label;
      const b = d.createElement('span'); b.className = 'bar';
      const fill = d.createElement('i'); fill.style.width = Math.max(0, Math.min(100, n / max * 100)) + '%'; if (cls !== 'mana' && n / max <= 0.3) fill.className = 'low';
      const num = d.createElement('em'); num.textContent = n + ' / ' + max + (tail ? '  ' + tail : '');
      b.append(fill, num); r.append(a, b);
      return r;
    };
    const buffs = Object.keys(me.buff).map((k) => BUFFS[k][0] + me.buff[k]).concat(Object.keys(me.st).map((k) => STATES[k][0] + me.st[k])).join(' ');
    const rows = [bar('You ' + S.TYPES[me.type][1], me.hp, me.max, '', buffs), bar('MP', me.mp, me.mpMax, 'mana')];
    const foeRows = f.foes.map((e, j) => {
      const aimed = many && j === f.target && e.hp > 0;
      const states = Object.keys(e.st).map((k) => STATES[k][0]).join('') + Object.keys(e.buff).map((k) => BUFFS[k][0]).join('');
      const intent = e.hp > 0 ? (e.st.stun || e.st.sleep ? (e.st.stun ? '💫' : '💤') : intentOf(e)[0]) : '';
      const r = bar((aimed ? '🎯 ' : '') + (e.icon ? e.icon + ' ' : '') + e.n + ' Lv ' + e.lv + ' ' + S.TYPES[e.type][1] + (e.cls ? ' · ' + S.CLASSES.find((c) => c.id === e.cls).n : ''), e.hp, e.max, 'foe' + (aimed ? ' aim' : '') + (many && e.hp > 0 ? ' pick' : ''), states + ' ' + intent);
      r.title = e.hp > 0 ? e.n + ' ' + (e.st.stun ? 'is stunned' : e.st.sleep ? 'is asleep' : intentOf(e)[1]) + (states ? ' · ' + Object.keys(e.st).map((k) => STATES[k][1] + ' ' + e.st[k]).join(', ') : '') : 'down';
      if (many && e.hp > 0) r.addEventListener('click', (ev) => { ev.stopPropagation(); f.target = j; drawFight(); });
      return r;
    });
    const next = f.foes.filter((e) => e.hp > 0 && !e.st.stun && !e.st.sleep).map((e) => intentOf(e)[0] + ' ' + e.n + ' ' + intentOf(e)[1]).join(' · ');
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
    const items = S.invGet().filter((it) => S.HEAL_WORDS.test(it.n + ' ' + (it.d || '')));
    if (items.length) { const it = items[0]; const b = S.fightBtn(d, '🧪 ' + it.n + (items.length > 1 ? ' (' + items.length + ')' : ''), 'Drink or use it: +' + potionHeal(me.max) + ' ❤️, used up', () => turnAct('item', null, it)); b.disabled = me.hp >= me.max; btns.appendChild(b); }
    btns.appendChild(S.fightBtn(d, '🏃 Flee', 'Try to get away (' + Math.round(Math.min(1, TURN.flee + 0.03 * (me.dex || 0)) * 100) + '%): no reward and no cost; if it fails, they get a free turn', () => turnAct('flee')));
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
    box.append(h, ...rows, ...foeRows, log, btns, sk);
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
  const fightAim = (f) => { if (!f.foes[f.target] || f.foes[f.target].hp <= 0) f.target = Math.max(0, f.foes.findIndex((e) => e.hp > 0)); return f.foes[f.target]; };
  function fightNextTarget() { // T: aim at the next enemy who still stands
    const f = S.fight;
    if (!f || f.over) return;
    for (let k = 1; k <= f.foes.length; k++) { const j = (f.target + k) % f.foes.length; if (f.foes[j].hp > 0) { f.target = j; break; } }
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
    const gain = won ? Math.round(f.foes.reduce((a, e) => a + S.RPG.reward(e.s), 0) * pay) : 0;
    const expGain = won ? Math.round(f.foes.reduce((a, e) => a + S.LEVEL.exp(e.lv || S.foeLevel(v.lvl, e.s)), 0) * pay) : 0;
    const loss = won || f.dice || f.turn ? 0 : Math.floor(v.money / 2); // 🎲 with dice a loss costs a setback instead
    const foes = { ...v.foes };
    const gone = [];
    let hit = null, bonus = 0; // 📜 quest enemies: the quest counts down, and its last one pays the bonus
    if (won) for (const e of f.foes) {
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
    const note = f.hit ? (f.hit.done ? 'That was the last of the ' + S.questPlural({ count: 2, enemy: f.hit.quest.enemy }) + ': the task is done.' : f.hit.quest.left + ' more ' + (f.hit.quest.left > 1 ? S.questPlural(f.hit.quest) : f.hit.quest.enemy) + ' ' + (f.hit.quest.left > 1 ? 'are' : 'is') + ' still out there.') : '';
    const id = 'f' + Date.now().toString(36);
    const costs = lost && S.scriptAtLeast(3, 46) ? f.costs.map((o) => o.text) : undefined;
    if (f.mode ? !S.sendCastRequest({ fightline: { id, won: !!f.won, gaveUp: !!f.gaveUp, act: f.mode.act, stat: S.STATS[f.mode.stat].n.toLowerCase(), foes: q.thing ? '' : q.n, setbacks: costs,
      how: f.gaveUp ? '' : f.won ? (me.hp / me.max > 0.6 ? 'easily' : me.hp / me.max < 0.3 ? 'only just' : 'with some effort') : left < 0.3 ? 'after very nearly managing it' : left > 0.75 ? 'getting nowhere at all' : 'despite a good try' } })
      : !S.sendCastRequest({ fightline: { id, won: !!f.won, gaveUp: !!f.gaveUp, foes: fightFoeNames(f), foeKind: f.foes.length > 1 && job ? f.foes.length + ' ' + S.questPlural({ count: 2, enemy: job }) : f.foes.length === 1 && q.job && (q.foe || q.gang) ? 'a ' + q.job : '',
      setbacks: costs, how, hero: (S.classOf(v) ? 'a ' + S.classOf(v).n.toLowerCase() + ', ' : '') + (v.w ? 'a ' + S.gearName('weapon', v.w, v).toLowerCase() + ' (' + S.TYPES[v.type][0] + ')' : S.TYPES[v.type][0] + (v.type === 2 ? '' : ' attacks')), foe: foeTypes, note } })) { plain(); return; }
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
        if (f.fled) log.textContent = f.log + '.  🏃 You got away – no reward, no cost.' + hpTxt;
      }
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
    S.fight = { q, host, mode: mode || null, spells: mode ? [] : S.spellsOf(v), side: [me, ...S.partyNow(q).filter((a) => !all.some((p) => String(p.n).trim().toLowerCase() === a.n.toLowerCase()))], foes, target: 0, rounds: 0, log: '', over: false, el: box,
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
          bonus: S.diceBonus(v, S.heroStat(v), [['🗡 ' + S.gearName('weapon', v.w, v), v.w], [S.TYPES[v.type][1] + ' ' + (m > 1 ? 'strong' : 'weak'), m > 1 ? S.RPG.dice.edge : m < 1 ? -S.RPG.dice.edge : 0]]) };
        me.hp = v.hp; me.max = S.heroHp(v);
        f.side = [me];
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
  S.parts.rpg = '1.0.0';
  }
})();
