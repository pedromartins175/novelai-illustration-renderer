// ==UserScript==
// @name         NovelAI Business
// @namespace    https://novelai.net/
// @version      1.6.0
// @homepageURL  https://github.com/pedromartins175/novelai-illustration-renderer
// @updateURL    https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/nai-business.user.js
// @downloadURL  https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/nai-business.user.js
// @description  Add-on to the NovelAI Living Map – 🏯 run a business (dojo, shop, tavern…): members, moods, staff, facilities, events and promotions.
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
      if (++tries === 150) console.warn('[NovelAI Business] waiting for: base, map – is the 🗺 Living Map and the 🎨 NovelAI Illustration Renderer installed and on?');
      setTimeout(wait, 200);
      return;
    }
    if (S.parts.biz) return; // already running (installed twice)
    start(S);
  })();
  function start(S) {
  Object.assign(S, { bizSet, openBizCard });

  // ─────────────────────────────── 🏯 Business ───────────────────────────────
  // The protagonist owns a business – a dojo, a shop, a tavern… Each member (student, regular, client…) pays a little
  // every day; the place costs its upkeep every day. Time is not a clock on the wall: the NovelAI script (3.51+) reads
  // the story as it grows and tells how much time passed in it ("the next morning", "three days later"), and whether the
  // story itself had someone join, quit, or money come in or go out. Recruiting is played with the stats (🎲 d20 + the
  // stat you pick, against how hard that person is to win over) and told by the AI. Members who grow unhappy (fees, empty
  // till) get a 💬 quest: talk to them in time or they leave. Kept per map, like the stats, bag and quests.
  const BIZ_KINDS = {
    dojo: { n: 'Dojo', icon: '🥋', who: 'student', whos: 'students', fee: 3, upkeep: 4, stat: 'str', show: 'with a display of your skill' },
    shop: { n: 'Shop', icon: '🛍️', who: 'regular customer', whos: 'regular customers', fee: 4, upkeep: 5, stat: 'int', show: 'with your best wares' },
    // 🏪 The convenience store: open day and night, many small sales – regulars who stop by every day. More upkeep
    // (stock, power, the coolers), and its own facilities, staff, events, promotions and days (see BIZ_FAC, BIZ_STAFF,
    // bizEventLocal, BIZ_PROMO and BIZ_DAY below).
    convenience: { n: 'Convenience store', icon: '🏪', who: 'regular', whos: 'regulars', fee: 3, upkeep: 6, stat: 'cha', show: 'with a free coffee and a smile at the counter' },
    tavern: { n: 'Tavern', icon: '🍺', who: 'regular', whos: 'regulars', fee: 3, upkeep: 5, stat: 'cha', show: 'with a round on the house' },
    smithy: { n: 'Smithy', icon: '⚒️', who: 'client', whos: 'clients', fee: 5, upkeep: 6, stat: 'str', show: 'with a piece of your finest work' },
    inn: { n: 'Inn', icon: '🛏', who: 'guest', whos: 'guests', fee: 5, upkeep: 6, stat: 'cha', show: 'with the best room in the house' },
    guild: { n: 'Guild', icon: '🛡', who: 'member', whos: 'members', fee: 4, upkeep: 5, stat: 'cha', show: 'with the guild\'s name' },
    other: { n: 'Business', icon: '🏠', who: 'member', whos: 'members', fee: 4, upkeep: 5, stat: 'cha', show: 'with what you offer' },
  };
  const BIZ = {
    size: [0, 6, 12, 20], grow: [0, 0, 150, 400], // how many members fit; what growing to that size costs
    fees: [{ n: 'Cheap', x: 0.6, d: -1, risk: 0.01 }, { n: 'Fair', x: 1, d: 0, risk: 0.03 }, { n: 'Pricey', x: 1.6, d: 1, risk: 0.08 }], // per member per day: risk of growing unhappy
    talkDays: 3, // an unhappy member waits this long for you to talk to them
    maxDays: 60, // one passage of time counts at most this much
    pay: 2, // 💰 members pay this many times their fee (a faster start)
    walkIn: [0, 8, 11, 14, 18, 22, 27, 32, 38, 45, 55], // 💰 a day from passers-by who are no members, by ⭐ level
  };
  const BIZ_APPROACH = {
    str: (n, b, k) => 'impress ' + n + ' with a show of strength so they join ' + b.name + ' as a ' + k.who,
    int: (n, b, k) => 'convince ' + n + ' with clear reasons to join ' + b.name + ' as a ' + k.who,
    cha: (n, b, k) => 'persuade ' + n + ' to join ' + b.name + ' as a ' + k.who,
    dex: (n, b, k) => 'win ' + n + ' over with a display of speed and skill, so they join ' + b.name + ' as a ' + k.who,
  };
  // 🏗 Facilities: what the place has. Each one bought shows up as a room or a corner on the map inside the business.
  // fx: cap = room for more members · fee = % more income · rec = + on recruiting rolls · calm = members grow unhappy less
  // (× this) · train = + stat experience on 🥋 A day at work · upkeep = 💰 a day.
  const BIZ_BASE_ROOM = { dojo: ['Training hall', '🥋'], shop: ['Shop floor', '🛍️'], convenience: ['Sales floor', '🏪'], tavern: ['Taproom', '🍺'], smithy: ['Forge', '⚒️'], inn: ['Common room', '🛏'], guild: ['Guild hall', '🛡'], other: ['Main room', '🏠'] };
  const BIZ_HOUSE_KIND = { dojo: 'hall', shop: 'shop', convenience: 'shop', tavern: 'tavern', smithy: 'smith', inn: 'tavern', guild: 'hall', other: 'house' };
  const BIZ_FAC = {
    dojo: [['Punching bags', '🥊', 60, { fee: 10, train: 2 }], ['Extra training room', '🏋️', 150, { cap: 6 }], ['Sparring ring', '🤼', 200, { rec: 2 }],
      ['Bathhouse', '♨️', 120, { calm: 0.5 }], ['Weapon rack', '🗡', 90, { fee: 15 }], ['Dormitory', '🛏', 250, { cap: 4, calm: 0.7 }]],
    shop: [['Shelves', '🧺', 60, { fee: 10 }], ['Storage room', '📦', 150, { cap: 6 }], ['Shop window', '🪟', 120, { rec: 2 }], ['Tea corner', '🍵', 100, { calm: 0.5 }], ['Painted sign', '🪧', 40, { rec: 1 }]],
    convenience: [['Drink coolers', '🧃', 80, { fee: 12 }], ['Hot food counter', '🍢', 140, { fee: 18 }], ['Coffee machine', '☕', 90, { fee: 8 }],
      ['Back storeroom', '📦', 150, { cap: 6 }], ['Eat-in corner', '🪑', 120, { cap: 3, calm: 0.7 }], ['Neon sign', '💡', 60, { rec: 1 }],
      ['ATM', '🏧', 180, { rec: 2, fee: 5 }], ['Security camera', '📹', 100, { calm: 0.6 }], ['Self-checkout', '🧾', 160, { cap: 4, fee: 6 }]],
    tavern: [['Kitchen', '🍲', 120, { fee: 20 }], ['Stage', '🎻', 150, { rec: 2 }], ['Back room', '🚪', 150, { cap: 6 }], ['Wine cellar', '🍷', 100, { fee: 10 }], ['Fireplace', '🔥', 80, { calm: 0.5 }]],
    smithy: [['Second anvil', '⚒', 150, { cap: 6 }], ['Bellows', '🌬', 80, { fee: 15 }], ['Display rack', '🗡', 100, { rec: 2 }], ['Quench trough', '💧', 60, { fee: 5, train: 2 }], ['Rest corner', '🪑', 80, { calm: 0.5 }]],
    inn: [['Guest rooms', '🛏', 200, { cap: 6 }], ['Kitchen', '🍲', 120, { fee: 20 }], ['Stable', '🐎', 120, { rec: 2 }], ['Bath', '♨️', 120, { calm: 0.5 }], ['Painted sign', '🪧', 40, { rec: 1 }]],
    guild: [['Meeting hall', '🏛', 200, { cap: 6 }], ['Notice board', '📋', 50, { rec: 2 }], ['Archives', '📚', 120, { fee: 10 }], ['Training yard', '🎯', 150, { train: 3 }], ['Lounge', '🛋', 100, { calm: 0.5 }]],
    other: [['Extra room', '🚪', 150, { cap: 6 }], ['Painted sign', '🪧', 40, { rec: 1 }], ['Storage room', '📦', 100, { fee: 10 }], ['Lounge', '🛋', 100, { calm: 0.5 }], ['Display', '🪟', 120, { rec: 2 }]],
  };
  // 💰 The price of your own idea, from what it does: each effect has its price, and the sum is rounded to 5.
  //   room 25 a place · income 6 a % · recruiting 60 a point · happier members 240 × how much calmer (0.5 → 120) · training 30 a point
  const BIZ_PRICE = { cap: 25, fee: 6, rec: 60, calm: 240, train: 30, min: 30 };
  const BIZ_LIMIT = { cap: 8, fee: 25, rec: 3, calm: 0.5, train: 4 }; // the most one facility can do
  const facPrice = (fx) => Math.max(BIZ_PRICE.min, Math.round(((fx.cap || 0) * BIZ_PRICE.cap + (fx.fee || 0) * BIZ_PRICE.fee + (fx.rec || 0) * BIZ_PRICE.rec +
    (fx.calm ? (1 - fx.calm) * BIZ_PRICE.calm : 0) + (fx.train || 0) * BIZ_PRICE.train) / 5) * 5);
  const facClamp = (fx) => {
    const o = {};
    const n = (v, hi) => Math.max(0, Math.min(hi, Math.round(Number(v) || 0)));
    if (n(fx.cap, BIZ_LIMIT.cap)) o.cap = n(fx.cap, BIZ_LIMIT.cap);
    if (n(fx.fee, BIZ_LIMIT.fee)) o.fee = n(fx.fee, BIZ_LIMIT.fee);
    if (n(fx.rec, BIZ_LIMIT.rec)) o.rec = n(fx.rec, BIZ_LIMIT.rec);
    if (n(fx.train, BIZ_LIMIT.train)) o.train = n(fx.train, BIZ_LIMIT.train);
    const c = Number(fx.calm);
    if (c && c < 1) o.calm = Math.round(Math.max(BIZ_LIMIT.calm, Math.min(0.95, c)) * 100) / 100;
    return o;
  };
  // without the AI: what the words say (a bigger room, things to sell, something people see, somewhere to rest, gear to train with)
  function facGuess(text) {
    const t = String(text || '').toLowerCase();
    const big = /\b(big|large|huge|grand|spacious|two[- ]stor|second floor|wing)\b/.test(t) ? 1.5 : /\b(small|tiny|little|corner)\b/.test(t) ? 0.6 : 1;
    const fx = {};
    if (/\b(room|hall|dorm|bunk|bed|floor|wing|space|loft|annex|quarters)/.test(t)) fx.cap = Math.round(4 * big);
    if (/\b(sell|shop|stall|counter|wares|goods|lesson|class|menu|kitchen|bar|service|premium|luxur|fine|exclusive)/.test(t)) fx.fee = Math.round(10 * big);
    if (/\b(sign|banner|window|display|statue|gate|poster|stage|show|famous|advert|visible|street)/.test(t)) fx.rec = big > 1 ? 2 : 1;
    if (/\b(garden|bath|onsen|spring|lounge|tea|rest|calm|quiet|meditat|pond|shrine|fireplace|music|comfort)/.test(t)) fx.calm = big > 1 ? 0.5 : 0.7;
    if (/\b(train|bag|dummy|dummies|weight|target|ring|mat|equipment|gear|rack|tool|anvil|forge|practice)/.test(t)) fx.train = Math.round(2 * big);
    if (!Object.keys(fx).length) fx.calm = 0.8;
    return facClamp(fx);
  }
  const facPriceText = (fx) => [fx.cap ? fx.cap + ' room × ' + BIZ_PRICE.cap : '', fx.fee ? fx.fee + '% × ' + BIZ_PRICE.fee : '', fx.rec ? fx.rec + ' recruiting × ' + BIZ_PRICE.rec : '',
    fx.calm ? 'calmer ' + Math.round((1 - fx.calm) * 100) + '% × ' + (BIZ_PRICE.calm / 100) : '', fx.train ? fx.train + ' training × ' + BIZ_PRICE.train : ''].filter(Boolean).join(' + ') + ' (at least ' + BIZ_PRICE.min + ')';
  const facUpkeep = (cost) => Math.max(1, Math.round(cost / 60)); // 💰 a day for what it costs to run
  const fxText = (fx) => [fx.cap ? '+' + fx.cap + ' room' : '', fx.fee ? '+' + fx.fee + '% income' : '', fx.rec ? '+' + fx.rec + ' recruiting' : '', fx.calm ? (fx.calm <= 0.55 ? 'much happier members' : fx.calm <= 0.75 ? 'happier members' : 'slightly happier members') : '', fx.train ? '+' + fx.train + ' training' : ''].filter(Boolean).join(', ');
  // ⬆ A facility can be made better twice (II from ⭐ level 5, III from level 8): each step adds half of what it does
  // (and of its upkeep) and costs about what it cost to build.
  const FAC_UP = { step: 0.5, cost: [0, 0.8, 1.2], mark: ['', ' II', ' III'], rep: 2 };
  const facTier = (f) => Math.max(0, Math.min(2, (f && f.up) || 0));
  function facFx(f) { // what it does at its tier
    const x = (f && f.fx) || {}, m = 1 + FAC_UP.step * facTier(f), o = {};
    if (x.cap) o.cap = Math.round(x.cap * m);
    if (x.fee) o.fee = Math.round(x.fee * m);
    if (x.rec) o.rec = Math.round(x.rec * m);
    if (x.train) o.train = Math.round(x.train * m);
    if (x.calm) o.calm = Math.round(Math.pow(x.calm, m) * 100) / 100;
    return o;
  }
  const facRun = (f) => Math.max(1, Math.round(facUpkeep(f.cost || 60) * (1 + FAC_UP.step * facTier(f)))); // 💰 a day
  const facUpCost = (f) => Math.round(((f.cost || 60) * FAC_UP.cost[facTier(f) + 1]) / 5) * 5;
  function bizFx(b) {
    const o = { cap: 0, fee: 0, rec: 0, calm: 1, train: 0, upkeep: 0 };
    for (const f of b.fac || []) { const x = facFx(f); o.cap += x.cap || 0; o.fee += x.fee || 0; o.rec += x.rec || 0; o.train += x.train || 0; if (x.calm) o.calm *= x.calm; o.upkeep += facRun(f); }
    return o;
  }
  // 🎓 A specialty (from ⭐ level 7): what the place is known for – one of three, changed only for a price.
  const SPEC = { quality: ['💎', 'Quality', 'the best there is: income +20%'], community: ['🫶', 'Community', 'a second home: everyone is happier (+8) and there is room for 4 more'],
    prestige: ['👑', 'Prestige', 'a name that opens doors: reputation comes 25% faster, and ★★★ people come more often'] };
  const SPEC_FX = { fee: 0.2, mood: 8, cap: 4, rep: 0.25, top: 0.35, change: 300 };
  // 🏬 Branches (the first at ⭐ level 6, then 8 and 10): a second house under your name somewhere else in town. Each brings a
  // share of what the main house makes, costs its own upkeep and spreads your name a little every day – half as much
  // without one of your senior people (Lv 3+) running it.
  const BRANCH = { cost: [500, 900, 1400], share: 0.25, noMgr: 0.5, upkeep: 10, rep: 0.4, mgrLv: 3, names: ['East side', 'Riverside', 'Old town'] };
  const branchMax = (b) => REP.branchLv.filter((L) => repLv(b) >= L).length;
  const branchMgr = (b, br) => (br.mgr ? (b.members || []).find((m) => m.n === br.mgr && lvlOf(b, m) >= BRANCH.mgrLv) || null : null);
  const bizCap = (b) => BIZ.size[b.size || 1] + bizFx(b).cap + REP.cap[repLv(b)] + (b.spec === 'community' ? SPEC_FX.cap : 0); // ⭐ each level makes room for more
  // a new place on a map record, at a free spot near the middle
  function bizPlaceTile(rec, name, ic, d, size) {
    rec.tiles = rec.tiles || [];
    const ratio = 480 / 336, w = S.MAP_SIZES[size] || S.MAP_SIZES.m, h = w * ratio;
    const taken = rec.tiles.map((t) => ({ x: t.x, y: t.y, w: S.MAP_SIZES[t.s] || S.MAP_SIZES.m, h: (S.MAP_SIZES[t.s] || S.MAP_SIZES.m) * ratio }));
    const free = (x, y) => !taken.some((o) => x < o.x + o.w + 2 && x + w + 2 > o.x && y < o.y + o.h + 3 && y + h + 3 > o.y);
    const order = [];
    for (let r = 0; r <= 1; r += 0.125) for (let c = 0; c <= 1; c += 0.125) order.push([c, r]);
    order.sort((a, b2) => Math.hypot(a[0] - 0.5, (a[1] - 0.5) * 0.8) - Math.hypot(b2[0] - 0.5, (b2[1] - 0.5) * 0.8));
    let at = null;
    for (const [c, r] of order) { const x = 4 + c * (92 - w), y = 8 + r * (84 - h); if (free(x, y)) { at = { x, y }; break; } }
    if (!at) at = { x: 4 + Math.random() * (92 - w), y: 8 + Math.random() * (84 - h) };
    const tile = { id: 't' + Date.now().toString(36) + rec.tiles.length, n: name, ic, c: S.MAP_COLORS[rec.tiles.length % S.MAP_COLORS.length], s: size || 'm', msg: '', d: d || '', x: Math.round(at.x * 10) / 10, y: Math.round(at.y * 10) / 10 };
    rec.tiles.push(tile);
    return tile;
  }
  // 🏯 the business as a building on the map you are looking at (a town map); → '' or why not
  // The town map the business belongs on: the one shown, or the town it lies in, or the story's first town.
  function bizTownMap(st) {
    const cur = S.mapRec(st);
    const lv = (r) => (S.MAP_LEVELS[r.level] ? r.level : 'town');
    for (let r = cur, n = 0; r && n < 8; r = r.parent ? st.list.find((x) => x.id === r.parent) : null, n++) if (lv(r) === 'town') return r;
    return S.mapMine(st).find((r) => lv(r) === 'town') || cur || null;
  }
  const bizPlaceOk = (b) => { if (!b || !b.at) return false; const rec = S.mapStore().list.find((r) => r.id === b.at.map); return !!(rec && (rec.tiles || []).some((t) => t.id === b.at.tile)); };
  // 🏯 The business gets its place on the town map – its own building (or the place of that name, if the map has one),
  // with a map inside and its main room. → '' or why not
  function bizBuild(b) {
    const st = S.mapStore();
    let rec = bizTownMap(st);
    if (!rec) { rec = { id: 'm' + Date.now().toString(36), name: 'Map 1', tiles: [], here: '', story: S.storyKey() || '' }; st.list.push(rec); S.useMap(st, rec.id); }
    const k = bizKind(b);
    let t = (rec.tiles || []).find((x) => x.n.toLowerCase() === b.name.toLowerCase());
    if (!t) { t = bizPlaceTile(rec, b.name, k.icon, 'your ' + k.n.toLowerCase(), 'l'); t.k = BIZ_HOUSE_KIND[b.kind] || 'house'; }
    S.GM_setValue('maps', st);
    b.at = { map: rec.id, tile: t.id, n: t.n };
    bizInside(b);
    bizPeople(b);
    return '';
  }
  // 👥 The members are there: people on the map inside the business (the ones who left go).
  function bizPeople(b) {
    if (!b || !b.at) return;
    const inside = bizInside(b);
    if (!inside) return;
    const st = S.mapStore();
    const rec = st.list.find((r) => r.id === inside);
    if (!rec) return;
    const all = [...(b.members || []).map((m) => ({ n: m.n, job: bizKind(b).who })), ...(b.staff || []).map((x) => ({ n: x.n, job: staffName(b, x.role).toLowerCase() }))];
    const names = new Set(all.map((m) => m.n));
    const was = Array.isArray(rec.people) ? rec.people : [];
    const vis = qevOpen(b) && b.quest.kind === 'visitors' ? qevVisitorsLeft(b) : []; // 🗺 visitors to show around
    const list = was.filter((p) => (p.visit ? vis.some((x) => x.n === p.n && p.visit === b.quest.id) : !p.biz || names.has(p.n)));
    for (const v of vis) if (!list.some((p) => p.n === v.n)) list.push({ id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36), n: v.n, g: Math.random() < 0.5 ? 'f' : 'm', job: 'visitor – ' + (v.d || 'curious'), c: '#d9a441', x: Math.round((12 + Math.random() * 72) * 10) / 10, y: Math.round((22 + Math.random() * 58) * 10) / 10, visit: b.quest.id });
    for (const m of all) {
      if (list.some((p) => p.n === m.n)) continue;
      list.push({ id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36), n: m.n, g: Math.random() < 0.5 ? 'f' : 'm', job: m.job,
        c: S.MAP_COLORS[list.length % S.MAP_COLORS.length], x: Math.round((12 + Math.random() * 72) * 10) / 10, y: Math.round((22 + Math.random() * 58) * 10) / 10, biz: 1, met: 1 });
    }
    if (list.length !== was.length || list.some((p, i) => p !== was[i])) { rec.people = list; S.GM_setValue('maps', st); }
  }
  // 🚪 the map inside the business (made the first time, with its main room); → its id or ''
  function bizInside(b) {
    if (!b.at) return '';
    let st = S.mapStore();
    const home = st.list.find((r) => r.id === b.at.map);
    const t = home && (home.tiles || []).find((x) => x.id === b.at.tile);
    if (!t) return '';
    let child = t.sub ? st.list.find((r) => r.id === t.sub) : null;
    if (!child) {
      const back = (S.mapRec(st) || {}).id;
      S.useMap(st, home.id);
      if (S.mapZoomIn(t.id)) return '';
      st = S.mapStore();
      child = S.mapRec(st);
      if (back && back !== child.id) S.useMap(st, back);
      st = S.mapStore();
      child = st.list.find((r) => r.id === child.id);
    }
    if (!(child.tiles || []).length) {
      const base = BIZ_BASE_ROOM[b.kind] || BIZ_BASE_ROOM.other;
      bizPlaceTile(child, base[0], base[1], 'the heart of ' + b.name, 'l');
      for (const f of b.fac || []) bizPlaceTile(child, f.n, f.ic, f.d || fxText(f.fx || {}), f.fx && f.fx.cap ? 'l' : 'm');
      S.GM_setValue('maps', st);
    }
    return child.id;
  }
  // 🏗 buy a facility: → '' or why not
  function bizBuy(b, f, say) {
    const v = S.rpgGet();
    if (v.money < f.cost) return f.n + ' costs ' + f.cost + ' 💰 – you have ' + v.money + '.';
    if ((b.fac || []).some((x) => x.n.toLowerCase() === f.n.toLowerCase())) return b.name + ' already has ' + f.n.toLowerCase() + '.';
    if (facLvNeed(f.cost, f.fx) > repLv(b)) return '🔒 ' + f.n + ' needs ' + b.name + ' at level ' + facLvNeed(f.cost, f.fx) + ' (⭐ reputation).';
    S.rpgSet({ ...v, money: v.money - f.cost });
    b.fac = (b.fac || []).concat({ n: f.n, ic: f.ic, cost: f.cost, fx: f.fx, d: f.d || '', day: bizDay(b) });
    bizLog(b, '🏗 ' + f.ic + ' ' + f.n + ' added (−' + f.cost + ' 💰): ' + fxText(f.fx));
    repAdd(b, REP.fac, f.n + ' built');
    const inside = bizInside(b);
    if (inside) { const st = S.mapStore(); const rec = st.list.find((r) => r.id === inside); if (rec && !(rec.tiles || []).some((t) => t.n.toLowerCase() === f.n.toLowerCase())) { bizPlaceTile(rec, f.n, f.ic, f.d || fxText(f.fx), f.fx && f.fx.cap ? 'l' : 'm'); S.GM_setValue('maps', st); } }
    bizSet(b);
    const told = bizTell('You have ' + f.n.toLowerCase() + ' added to ' + b.name + '.', { event: 'have ' + f.n.toLowerCase() + ' added to ' + b.name + ' (' + bizKind(b).n.toLowerCase() + ')', about: (f.d ? f.d + '; ' : '') + 'paying ' + f.cost + ' gold; the work being done, and how the ' + bizKind(b).whos + ' react to it' }, () => {});
    if (say) say('🏗 ' + f.ic + ' ' + f.n + ' – ' + fxText(f.fx) + '. ' + (inside ? 'It is on the map inside ' + b.name + '.' : ''));
    if (told === false && say) say('🏗 ' + f.n + ' is built – but it was not written into the story: keep the script\'s 🎨 Illustration panel open.');
    return '';
  }
  const bizWatch = new Set();
  S.bizWatch = bizWatch;
  function facUpgrade(b, name) { // → '' or why not
    const f = (b.fac || []).find((x) => x.n === name);
    if (!f) return 'No such facility.';
    const t = facTier(f);
    if (t >= 2) return f.n + ' is the best there is already.';
    if (repLv(b) < REP.upLv[t + 1]) return '🔒 ' + f.n + FAC_UP.mark[t + 1] + ' needs ' + b.name + ' at ⭐ level ' + REP.upLv[t + 1] + '.';
    const cost = facUpCost(f), v = S.rpgGet();
    if (v.money < cost) return 'Making ' + f.n + ' better costs ' + cost + ' 💰 – you have ' + v.money + '.';
    S.rpgSet({ ...v, money: v.money - cost });
    f.up = t + 1;
    bizLog(b, '⬆ ' + f.ic + ' ' + f.n + FAC_UP.mark[f.up] + ' (−' + cost + ' 💰): ' + fxText(facFx(f)));
    repAdd(b, FAC_UP.rep, f.n + FAC_UP.mark[f.up]);
    return '';
  }
  function branchOpen(b, name) { // → '' or why not
    const n = (b.branches || []).length;
    if (n >= branchMax(b)) return n >= REP.branchLv.length ? 'Three branches is as far as it goes.' : '🔒 ' + (n ? 'Another' : 'A') + ' branch needs ' + b.name + ' at ⭐ level ' + REP.branchLv[n] + '.';
    const cost = BRANCH.cost[n], v = S.rpgGet();
    if (v.money < cost) return 'Opening a branch costs ' + cost + ' 💰 – you have ' + v.money + '.';
    name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 40) || b.name + ' – ' + BRANCH.names[n];
    if ((b.branches || []).some((x) => x.n.toLowerCase() === name.toLowerCase()) || name.toLowerCase() === b.name.toLowerCase()) return 'That name is taken.';
    S.rpgSet({ ...v, money: v.money - cost });
    const br = { id: 'br' + Date.now().toString(36), n: name, since: bizDay(b), mgr: '' };
    b.branches = (b.branches || []).concat(br);
    try { // it stands on the town's map too
      const st = S.mapStore();
      const rec = b.at ? st.list.find((r) => r.id === b.at.map) : null;
      if (rec && !(rec.tiles || []).some((t) => t.n.toLowerCase() === name.toLowerCase())) { const t = bizPlaceTile(rec, name, bizKind(b).icon, 'a branch of ' + b.name, 'm'); if (t) { t.k = BIZ_HOUSE_KIND[b.kind] || 'house'; t.dz = 0; br.tile = t.id; S.GM_setValue('maps', st); } }
    } catch (e) { /* no room on the map: it is there all the same */ }
    bizLog(b, '🏬 ' + name + ' opens (−' + cost + ' 💰) – a branch of ' + b.name);
    repAdd(b, 6, 'a branch opened');
    return '';
  }
  const bizGet = () => { const v = S.GM_getValue(S.ownSlot('biz'), null); return v && v.name ? v : null; };
  S.bizGet = bizGet;
  const bizKind = (b) => { const k = BIZ_KINDS[b.kind] || BIZ_KINDS.other; return { ...k, icon: b.icon || k.icon, who: b.who || k.who, whos: b.whos || k.whos, n: b.kindName || k.n }; };
  S.bizKind = bizKind;
  // ⚔️ for the Battle add-on: someone who gave up a fight joins the business
  S.bizName = () => { const b = bizGet(); return b ? b.name : ''; };
  S.bizRecruit = (n, about, tier) => { const b = bizGet(); if (!b) return null; const m = bizJoin(b, n, about, 'after a fight', Math.min(repLv(b) >= REP.topLv ? 3 : 2, tier || 2)); bizSet(b); return m; };
  const bizDaily = (b) => {
    const fee = BIZ.fees[b.feeLv === 0 || b.feeLv === 2 ? b.feeLv : 1];
    const fx = bizFx(b);
    const gross = Math.round(((b.members || []).reduce((a, m) => a + memberFee(b, m) * moodPay(moodOf(m)), 0) * BIZ.pay * fee.x + BIZ.walkIn[repLv(b)]) * (1 + fx.fee / 100) * 10) / 10; // 😊 happy ones pay more; 🚶 passers-by
    const boss = staffOf(b, 'boss');
    const run = (boss ? 1 + STAFF.boss * staffWork(boss) : bizAway(b) ? STAFF.away : 1) // 🧑‍🏫 run well, or nobody runs it
      * (1 + STAFF.master * staffWork(staffOf(b, 'master'))) * (b.spec === 'quality' ? 1 + SPEC_FX.fee : 1); // 🎖 a master of the trade; 💎 known for quality
    const main = Math.round(gross * run * 10) / 10;
    const branches = Math.round((b.branches || []).reduce((a, br) => a + main * BRANCH.share * (branchMgr(b, br) ? 1 : BRANCH.noMgr), 0) * 10) / 10; // 🏬
    const upkeep = Math.round(((bizKind(b).upkeep * (b.size || 1) + fx.upkeep) * (1 - STAFF.book * staffWork(staffOf(b, 'book'))) + bizWages(b) + (b.branches || []).length * BRANCH.upkeep) * 10) / 10; // 🧮 the books kept well
    const g = Math.round((main + branches) * 10) / 10;
    return { gross: g, upkeep, net: Math.round((g - upkeep) * 10) / 10, branches };
  };
  S.bizDaily = bizDaily;
  const bizDay = (b) => Math.floor(b.day || 0) + 1;
  // 😊 Mood: every member has one, 0–100. Each day it moves toward what the place gives them: the fee, the facilities that
  // make them happier, a till that cannot pay the upkeep, a crowded place – and a temper of their own. Bad days come now
  // and then; the story itself can lift or sink someone; 💬 talking to them and 🥋 a day of work with them lift it.
  // Happy members pay a little more (tips, extra lessons) and now and then bring a friend; unhappy ones pay less, and
  // below 35 they want a talk (a 💬 quest) – missed, they leave.
  const MOOD = { start: 70, base: 60, fee: [12, 0, -18], calm: 40, unpaid: -25, crowd: -8, pace: 0.2, dip: 0.04, dipBy: 15, story: 15,
    talk: 20, quest: 25, work: 6, unhappy: 35, happy: 75, glad: 85, friend: 0.06 };
  const MOOD_DIPS = ['something at home weighs on them', 'they feel overlooked', 'a rival place tempts them', 'they had a quarrel with another member', 'they feel they are not getting better'];
  const moodOf = (m) => (typeof m.mood === 'number' ? m.mood : m.risk ? 30 : MOOD.start);
  const moodFace = (v) => (v >= MOOD.glad ? '😄' : v >= MOOD.happy ? '🙂' : v >= 50 ? '😐' : v >= MOOD.unhappy ? '😕' : v >= 20 ? '😟' : '😠');
  const moodWord = (v) => (v >= MOOD.glad ? 'delighted' : v >= MOOD.happy ? 'happy' : v >= 50 ? 'content' : v >= MOOD.unhappy ? 'unsure' : v >= 20 ? 'unhappy' : 'angry');
  const moodPay = (v) => (v >= MOOD.happy ? 1.2 : v < MOOD.unhappy ? 0.7 : 1);
  // ⭐ A member's status: how hard they were to win over. Easy ones pay less, hard ones more.
  const BIZ_TIER = [null, { n: 'Common', st: '★', pay: 0.7 }, { n: 'Respected', st: '★★', pay: 1 }, { n: 'Distinguished', st: '★★★', pay: 1.5 }];
  const tierOf = (m) => Math.max(1, Math.min(3, m.tier || 2));
  // 📈 Seniority: the longer they stay, the higher their level – they pay more, and expect more (their mood drifts lower
  // and bad days come more often).
  const SENIOR = { every: 7, max: 10, pay: 0.08, dip: 0.15, mood: 2 };
  const lvlOf = (b, m) => Math.min(SENIOR.max, 1 + Math.floor(Math.max(0, bizDay(b) - (m.since || 1)) / SENIOR.every));
  const memberFee = (b, m) => Math.round((m.fee || 0) * BIZ_TIER[tierOf(m)].pay * (1 + SENIOR.pay * (lvlOf(b, m) - 1)) * 10) / 10;
  // 💬 Members come up to you now and then: what they want depends on their mood.
  // 👔 Staff: people you pay a wage every day. The 🧑‍🏫 boss (instructor, shopkeeper, barkeep…) runs the place while you are
  // away – without one, after a few days nobody runs it: half the income, and the members feel it. The 🧹 caretaker
  // keeps the members happier. The 📣 crier brings in new people now and then. Skill ★ to ★★★ (and a higher wage);
  // a trait: steady, loyal (content more easily), lazy (does a bit less), ambitious (wants a raise now and then).
  // Staff have moods too; an unhappy one comes up to you, and one left too unhappy quits.
  const BIZ_STAFF = {
    boss: { icon: '🧑‍🏫', does: 'runs the place while you are away', names: { dojo: 'Instructor', shop: 'Shopkeeper', convenience: 'Store manager', tavern: 'Barkeep', smithy: 'Journeyman smith', inn: 'Innkeeper', guild: 'Steward', other: 'Manager' }, wage: [0, 4, 6, 9] },
    care: { icon: '🧹', does: 'keeps the members happy', names: { convenience: 'Cashier', other: 'Caretaker' }, wage: [0, 2, 3, 5] },
    crier: { icon: '📣', does: 'brings in new people', names: { convenience: 'Night-shift clerk', other: 'Crier' }, wage: [0, 2, 3, 5] },
    // ⭐ from level 5, 6 and 7:
    book: { icon: '🧮', does: 'keeps the books: the upkeep costs less', names: { dojo: 'Treasurer', convenience: 'Stock clerk', other: 'Bookkeeper' }, wage: [0, 3, 5, 7] },
    master: { icon: '🎖', does: 'a master of the trade: the place earns more', names: { dojo: 'Master-at-arms', shop: 'Master merchant', convenience: 'Head buyer', tavern: 'Master brewer', smithy: 'Master smith', inn: 'Head cook', guild: 'Quartermaster', other: 'Master' }, wage: [0, 5, 8, 11] },
    guard: { icon: '🛡', does: 'keeps trouble away: fewer bad days, and the rival gains less', names: { convenience: 'Security guard', tavern: 'Bouncer', inn: 'Doorman', other: 'Guard' }, wage: [0, 3, 5, 7] },
  };
  const STAFF_TRAIT = { steady: 'steady', loyal: 'loyal – content more easily', lazy: 'lazy – does a bit less', ambitious: 'ambitious – wants a raise now and then' };
  const STAFF = { neglect: 3, away: 0.5, boss: 0.05, care: 6, crier: 0.05, quit: 15, low: 30, raiseEvery: 21, book: 0.06, master: 0.05, guard: 0.1, guardDip: 0.15 };
  const aAn = (w) => (/^[aeiou]/i.test(String(w)) ? 'an ' : 'a ') + w;
  const staffName = (b, r) => BIZ_STAFF[r].names[b.kind] || BIZ_STAFF[r].names.other;
  const staffOf = (b, r) => (b.staff || []).find((s) => s.role === r) || null;
  const staffWork = (s) => (s ? Math.max(0.5, s.skill - (s.trait === 'lazy' ? 0.5 : 0)) : 0);
  const bizAway = (b) => !staffOf(b, 'boss') && bizDay(b) - (b.workDay || 1) > STAFF.neglect; // nobody has run it for days
  const bizWages = (b) => (b.staff || []).reduce((a, s) => a + (s.wage || 0), 0);
  function staffTarget(b, s) {
    let t = 60 + (s.trait === 'loyal' ? 12 : 0) + (b.unpaid ? MOOD.unpaid : 0);
    if (s.trait === 'ambitious' && bizDay(b) - (s.raised || s.since || 1) > STAFF.raiseEvery) t -= 35; // overdue a raise
    t += Math.max(-10, Math.min(10, ((s.wage || 0) - BIZ_STAFF[s.role].wage[s.skill]) * 4)); // paid above or below the going wage
    return Math.max(5, Math.min(95, t));
  }
  // ⚡ Events: something happens at the business now and then (about one in eight days), grown out of the story by the AI
  // (script 3.55+) – or one of these when the AI cannot. 2–3 ways to answer; left alone for 3 days, it answers itself.
  const BIZ_EVENT = { chance: 0.12, wait: 3 };
  function bizEventLocal(b) {
    const k = bizKind(b);
    const m = (b.members || [])[Math.floor(Math.random() * Math.max(1, (b.members || []).length))];
    const list = [
      { title: 'A rival comes calling', what: 'Someone from a rival place turns up at ' + b.name + ' and mocks it in front of the ' + k.whos + '.', choices: [
        { label: 'challenge them to prove it', kind: 'try', stat: 'Strength', d: 2, win: { gold: 30, mood: 12 }, lose: { gold: 0, mood: -12 } },
        { label: 'talk them down with a smile', kind: 'try', stat: 'Charisma', d: 2, win: { gold: 0, mood: 8 }, lose: { gold: 0, mood: -6 } },
        { label: 'ignore them', kind: 'ignore', win: { gold: 0, mood: -8 } }] },
      { title: 'The roof leaks', what: 'Rain finds its way through the roof of ' + b.name + ' and the ' + k.whos + ' grumble.', choices: [
        { label: 'pay a roofer to fix it', kind: 'pay', gold: 40, win: { gold: -40, mood: 6 } },
        { label: 'climb up and patch it yourself', kind: 'try', stat: 'Dexterity', d: 2, win: { gold: 0, mood: 8 }, lose: { gold: -20, mood: -6 } },
        { label: 'let it drip for now', kind: 'ignore', win: { gold: 0, mood: -10 } }] },
      { title: 'A wealthy visitor', what: 'A rich visitor offers good money for private time at ' + b.name + ' – the regulars would have to wait.', choices: [
        { label: 'take the money', kind: 'gain', gold: 60, win: { gold: 60, mood: -10 } },
        { label: 'win them over as a ' + k.who + ' instead', kind: 'try', stat: 'Charisma', d: 3, win: { gold: 40, mood: 5 }, lose: { gold: 0, mood: -4 } },
        { label: 'politely refuse', kind: 'ignore', win: { gold: 0, mood: 4 } }] },
      { title: 'Trouble between ' + k.whos, what: (m ? m.n + ' and another ' + k.who : 'Two ' + k.whos) + ' have fallen out, and the mood at ' + b.name + ' sours.', choices: [
        { label: 'settle it between them', kind: 'try', stat: 'Charisma', d: 2, win: { gold: 0, mood: 10 }, lose: { gold: 0, mood: -10 } },
        { label: 'treat everyone to a meal', kind: 'pay', gold: 30, win: { gold: -30, mood: 8 } },
        { label: 'let them sort it out', kind: 'ignore', win: { gold: 0, mood: -8 } }] },
    ];
    // 🏪 what happens at a convenience store (with one of the general ones now and then)
    if (b.kind === 'convenience' && Math.random() < 0.8) {
      const store = [
        { title: 'A shoplifter', what: 'Someone slips a handful of snacks into a jacket at ' + b.name + ' and heads for the door.', choices: [
          { label: 'run after them and catch them', kind: 'try', stat: 'Dexterity', d: 2, win: { gold: 10, mood: 8 }, lose: { gold: -10, mood: -4 } },
          { label: 'call out and talk them into paying', kind: 'try', stat: 'Charisma', d: 2, win: { gold: 5, mood: 6 }, lose: { gold: -10, mood: -2 } },
          { label: 'let it go', kind: 'ignore', win: { gold: -10, mood: -4 } }] },
        { title: 'The delivery truck is late', what: 'The morning delivery has not come, and the shelves of ' + b.name + ' are half empty as the commuters arrive.', choices: [
          { label: 'pay for an express delivery', kind: 'pay', gold: 35, win: { gold: -35, mood: 6 } },
          { label: 'rearrange the stock so nobody notices', kind: 'try', stat: 'Intelligence', d: 2, win: { gold: 0, mood: 6 }, lose: { gold: -15, mood: -8 } },
          { label: 'sell what is left', kind: 'ignore', win: { gold: -15, mood: -8 } }] },
        { title: 'A power cut', what: 'The lights go out at ' + b.name + ' and the coolers stop humming.', choices: [
          { label: 'rent a generator', kind: 'pay', gold: 40, win: { gold: -40, mood: 4 } },
          { label: 'find the fault and fix it yourself', kind: 'try', stat: 'Intelligence', d: 3, win: { gold: 0, mood: 8 }, lose: { gold: -30, mood: -6 } },
          { label: 'wait it out by candlelight', kind: 'ignore', win: { gold: -25, mood: -6 } }] },
        { title: 'The after-school rush', what: 'A crowd of students floods ' + b.name + ' at once – sales, but noise, and the ' + k.whos + ' can barely reach the counter.', choices: [
          { label: 'take the money and keep the line moving', kind: 'gain', gold: 30, win: { gold: 30, mood: -6 } },
          { label: 'keep order and serve everyone', kind: 'try', stat: 'Charisma', d: 2, win: { gold: 25, mood: 4 }, lose: { gold: 10, mood: -8 } },
          { label: 'close the door until it calms down', kind: 'ignore', win: { gold: 0, mood: 2 } }] },
        { title: 'Trouble on the night shift', what: 'Late at night a rowdy group hangs around the door of ' + b.name + ' and scares the night customers.', choices: [
          { label: 'see them off', kind: 'try', stat: 'Strength', d: 2, win: { gold: 0, mood: 10 }, lose: { gold: -15, mood: -8 } },
          { label: 'calm them down with free coffee', kind: 'pay', gold: 15, win: { gold: -15, mood: 6 } },
          { label: 'stay behind the counter', kind: 'ignore', win: { gold: 0, mood: -10 } }] },
        { title: 'The health inspector', what: 'An inspector arrives unannounced and starts checking the dates on everything at ' + b.name + '.', choices: [
          { label: 'walk them through every shelf', kind: 'try', stat: 'Intelligence', d: 2, win: { gold: 0, mood: 6 }, lose: { gold: -40, mood: -4 } },
          { label: 'charm them over a coffee', kind: 'try', stat: 'Charisma', d: 3, win: { gold: 0, mood: 4 }, lose: { gold: -50, mood: -6 } },
          { label: 'pay the small fine', kind: 'pay', gold: 25, win: { gold: -25, mood: 0 } }] },
        { title: 'A regular needs a hand', what: (m ? m.n : 'An old regular') + ' cannot pay for the week\'s groceries and asks if it can go on credit.', choices: [
          { label: 'let them pay later', kind: 'pay', gold: 20, win: { gold: -20, mood: 12 } },
          { label: 'offer a small job at the store instead', kind: 'try', stat: 'Charisma', d: 1, win: { gold: 0, mood: 10 }, lose: { gold: 0, mood: -4 } },
          { label: 'say no', kind: 'ignore', win: { gold: 0, mood: -8 } }] },
      ];
      return store[Math.floor(Math.random() * store.length)];
    }
    return list[Math.floor(Math.random() * list.length)];
  }
  // ─────────── 🗺 Events you play on the map ───────────
  // Some events happen on the map instead of in the card: visitors come to look around (walk up and show them the place –
  // won over, they join), troublemakers turn up (a 📜 quest to beat them), or someone needs you (a 📜 errand). The AI grows
  // them out of the story; ⚡ Look for opportunities always brings one of these. Three story days, then whoever is left goes.
  const QEV = { share: 0.4, days: 3, visitRep: 3, visitMood: 4, troubleRep: 5, troubleMood: 8, errandRep: 4, errandGold: 25, failMood: -6 };
  const QEV_LOCAL = {
    visitors: (b, k) => ({ title: 'Curious visitors', what: 'Some people from town came to see what ' + b.name + ' is about – show them around.', kind: 'visitors',
      people: ((t) => [0, 1, 2].map((i) => { const n = bizNewName(b, t) || 'Visitor ' + (i + 1); t.add(n); return { n, d: ['a curious neighbor', 'someone new in town', 'a friend of a friend'][i], diff: [1, 2, 2][i] }; }))(new Set(bizTaken(b))) }),
    trouble: (b, k) => ({ title: 'Trouble at the door', what: 'Rowdies are bothering the ' + k.whos + ' of ' + b.name + ' – drive them off.', kind: 'trouble', enemy: 'rowdy', count: 2, str: 2 }),
    errand: (b, k) => ({ title: 'A favor asked', what: 'Someone in town asks for help – and it would do ' + b.name + '\'s name good.', kind: 'errand', act: 'talk', who: bizNewName(b) || 'Old Hal' }),
  };
  const qevOpen = (b) => !!(b && b.quest && !b.quest.over);
  function qevVisitorsLeft(b) { return (b.quest.people || []).filter((p) => !p.done); }
  // the result, when everyone is seen to (or the time is up)
  function qevFinish(b, why) {
    const q = b.quest;
    if (!q || q.over) return '';
    q.over = 1;
    const k = bizKind(b);
    let line = '';
    if (q.kind === 'visitors') {
      const won = (q.people || []).filter((p) => p.done === 'won').length, all = (q.people || []).length;
      repAdd(b, QEV.visitRep * won, q.title + ': ' + won + '/' + all);
      if (won) for (const m of b.members || []) moodSet(m, moodOf(m) + QEV.visitMood);
      line = '🗺 ' + q.title + ': ' + won + ' of ' + all + ' won over' + (why ? ' (' + why + ')' : '') + (won ? ' – ⭐ +' + QEV.visitRep * won : '') + '.';
    } else if (q.kind === 'trouble') {
      const ok = !!q.won;
      if (ok) { repAdd(b, QEV.troubleRep, q.title); for (const m of b.members || []) moodSet(m, moodOf(m) + QEV.troubleMood); }
      else for (const m of b.members || []) moodSet(m, moodOf(m) + QEV.failMood);
      line = '🗺 ' + q.title + ': ' + (ok ? 'the ' + q.enemy + 's are gone – ⭐ +' + QEV.troubleRep + ', the ' + k.whos + ' are relieved' : (why || 'nobody dealt with it') + ' – the ' + k.whos + ' are shaken') + '.';
    } else {
      const ok = !!q.won;
      if (ok) { repAdd(b, QEV.errandRep, q.title); const v = S.rpgGet(); S.rpgSet({ ...v, money: v.money + QEV.errandGold }); b.earned = (b.earned || 0) + QEV.errandGold; }
      line = '🗺 ' + q.title + ': ' + (ok ? 'done – ⭐ +' + QEV.errandRep + ', +' + QEV.errandGold + ' 💰' : (why || 'nobody went') + ' – a chance missed') + '.';
    }
    if (q.qid) { const qs = S.getQuests(); if (qs.some((x) => x.id === q.qid && !x.done)) S.setQuests(qs.filter((x) => x.id !== q.qid)); }
    if (q.kind === 'visitors' || q.won) { b.evWon = (b.evWon || 0) + (q.won || (q.people || []).some((p) => p.done === 'won') ? 1 : 0); }
    bizLog(b, line);
    b.quest = null;
    return line;
  }
  // a map event begins: visitors stand inside, or the map's 📜 quests bring the rowdies / the person
  function qevStart(b, e, ai) {
    const k = bizKind(b);
    const q = { id: 'qe' + Date.now().toString(36), kind: e.kind, title: String(e.title || 'Something happens').slice(0, 60), what: String(e.what || '').slice(0, 200), until: bizDay(b) + QEV.days, ai: !!ai };
    if (e.kind === 'visitors') q.people = (e.people || []).slice(0, 3).map((p) => ({ n: String(p.n).slice(0, 30), d: String(p.d || '').slice(0, 60), diff: Math.max(1, Math.min(3, Number(p.diff) || 2)), tier: Math.max(1, Math.min(repLv(b) >= REP.topLv ? 3 : 2, Number(p.tier) || 2)) })).filter((p) => p.n);
    else if (e.kind === 'trouble') {
      q.enemy = String(e.enemy || 'rowdy').toLowerCase().slice(0, 30); q.count = Math.max(1, Math.min(4, Number(e.count) || 2));
      const mq = S.questAdd({ enemy: q.enemy, count: q.count, str: Math.max(1, Math.min(5, Number(e.str) || 2)), title: q.title, giver: b.name });
      if (!mq) return false; q.qid = mq.id;
    } else {
      q.act = e.act === 'deliver' ? 'deliver' : 'talk'; q.who = String(e.who || '').slice(0, 30); q.item = String(e.item || '').slice(0, 40);
      const mq = S.questAdd({ kind: q.act, who: q.who, item: q.item, title: q.title, giver: b.name });
      if (!mq) return false; q.qid = mq.id;
    }
    if (q.kind === 'visitors' && !(q.people || []).length) return false;
    b.quest = q;
    bizLog(b, '🗺 ' + q.title + ' – ' + q.what);
    return true;
  }
  // ✨ the AI grows one out of the story (or one of the game's own)
  let qevBusy = false;
  function qevAsk(force) {
    const b = bizGet();
    if (!b || qevOpen(b) || b.event || qevBusy) return;
    qevBusy = true;
    const k = bizKind(b);
    const put = (e, ai) => {
      qevBusy = false;
      const nb = bizGet();
      if (!nb || qevOpen(nb) || nb.event) return;
      let ok = e && qevStart(nb, e, ai);
      if (!ok) ok = qevStart(nb, QEV_LOCAL.visitors(nb, k)); // three quests open on the map already: visitors need none
      if (!ok) { if (force) bizEventAsk(); return; }
      bizSet(nb);
      const q = nb.quest;
      bizSay('🗺 ' + k.icon + ' ' + nb.name + ': ' + q.title + ' – ' + (q.kind === 'visitors' ? q.people.map((p) => p.n).join(', ') + ' are inside ' + nb.name + ' on the 🗺 map – walk up and show them around.' : q.kind === 'trouble' ? q.count + ' ' + q.enemy + (q.count > 1 ? 's are' : ' is') + ' on the 🗺 map (📜 quest).' : q.who + ' is marked ❗ on the 🗺 map (📜 quest).'));
    };
    const local = () => { const ks = ['visitors', 'visitors', 'trouble', 'errand']; return QEV_LOCAL[ks[Math.floor(Math.random() * ks.length)]](b, k); };
    const id = 'bq' + Date.now().toString(36);
    if (!S.scriptAtLeast(3, 67) || !S.sendCastRequest({ bizquest: { id, name: b.name, kind: k.n, who: k.who, whos: k.whos, members: (b.members || []).map((m) => m.n).slice(0, 20), lv: repLv(b), rival: rivalLine(b), skip: [...bizTaken(b)].slice(0, 40) } })) { put(local()); return; }
    let n = 0;
    const timer = setInterval(() => {
      const a = S.readMapAnswer(id);
      if (!a && ++n < 90) return;
      clearInterval(timer);
      if (a && a.ok && ['visitors', 'trouble', 'errand'].includes(a.kind)) put(a, true); else put(local());
    }, 1000);
  }
  // 🗣 on the map: walk up to a visitor and show them the place (the timing game or 🎲 dice, like recruiting)
  S.personActs = (q, ctx) => {
    const b = bizGet();
    if (!q || !q.visit || !qevOpen(b) || b.quest.id !== q.visit) return [];
    const p = (b.quest.people || []).find((x) => x.n === q.n && !x.done);
    if (!p) return [];
    const k = bizKind(b), v = S.rpgGet();
    const st = S.STATS.find((x) => x.k === k.stat);
    const extra = bizFx(b).rec ? [['🏗 facilities', bizFx(b).rec]] : [];
    if (moodRec(b)) extra.push([moodFace(moodAvg(b)) + ' word of mouth', moodRec(b)]);
    const ch = Math.round(S.diceChance(S.diceBonus(v, st.k, extra).total, S.RPG.dice.task(p.diff)) * 100);
    const act = 'show ' + p.n + ' around ' + b.name + ' ' + k.show + ', so they want to join as a ' + k.who;
    const btn = ctx.d.createElement('button');
    btn.type = 'button'; btn.className = 'rps';
    btn.textContent = st.icon + ' Show them ' + b.name + ' · ' + ch + '%';
    btn.title = (p.d ? p.d + ' – ' : '') + ['easy', 'medium', 'hard'][p.diff - 1] + '; won over, they join as ' + aAn(k.who) + ' (' + BIZ_TIER[p.tier].st + ')';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      ctx.close();
      const th = ctx.tryHost(q);
      const done0 = th.done, closed0 = th.closed;
      let counted = false;
      const result = (f) => {
        if (counted || !f || !f.over) return;
        counted = true;
        const nb = bizGet();
        if (!qevOpen(nb)) return;
        const pp = (nb.quest.people || []).find((x) => x.n === p.n);
        if (!pp || pp.done) return;
        pp.done = f.won ? 'won' : 'lost';
        let msg = '';
        if (f.won) {
          if ((nb.members || []).length < bizCap(nb)) { const m = bizJoin(nb, pp.n, pp.d, '🗺 ' + nb.quest.title, pp.tier); if (m) msg = '🤝 ' + m.n + ' joins ' + nb.name + '!'; }
          else { nb.friends = (nb.friends || []).concat({ n: pp.n, d: pp.d, by: nb.quest.title, tier: pp.tier }).slice(-8); msg = '🤝 ' + pp.n + ' wants to join – ' + nb.name + ' is full (🤝 Recruit when there is room).'; }
        } else { bizLog(nb, '🚪 ' + pp.n + ' was not convinced'); msg = '🚪 ' + pp.n + ' was not convinced.'; }
        if (!qevVisitorsLeft(nb).length) msg += ' ' + qevFinish(nb);
        bizSet(nb);
        if (ctx.say) ctx.say(msg);
      };
      th.done = (f, m) => { result(f); if (done0) done0(f, m); };
      th.closed = (f) => { result(f); if (closed0) closed0(f); };
      S.startTry(act, S.STATS.indexOf(st), th, q, ctx.people(), p.diff, extra);
    });
    return [btn];
  };
  // the map's 📜 quest of a trouble or errand event: done there → done here
  function qevCheck(b) {
    if (!qevOpen(b) || !b.quest.qid) return '';
    const mq = S.getQuests().find((x) => x.id === b.quest.qid);
    if (mq && mq.done) { b.quest.won = 1; return qevFinish(b); }
    if (!mq) return qevFinish(b, 'the quest was dropped');
    return '';
  }
  setInterval(() => { try { const b = bizGet(); if (qevOpen(b) && b.quest.qid) { const t = qevCheck(b); if (t) { bizSet(b); bizSay(t); } } } catch (e) { /* the map is busy */ } }, 4000);
  let bizEventBusy = false;
  function bizEventAsk() {
    const b = bizGet();
    if (!b || b.event || qevOpen(b) || bizEventBusy) return;
    bizEventBusy = true;
    const put = (e, ai) => {
      bizEventBusy = false;
      const nb = bizGet();
      if (!nb || nb.event || !e) return;
      nb.event = { ...e, id: 'e' + Date.now().toString(36), until: bizDay(nb) + BIZ_EVENT.wait, ai: !!ai };
      bizLog(nb, '⚡ ' + e.title + ' – ' + e.what);
      bizSet(nb);
      bizSay('⚡ ' + bizKind(nb).icon + ' ' + nb.name + ': ' + e.title + ' – open the business card to answer it.');
    };
    const k = bizKind(b);
    const id = 'be' + Date.now().toString(36);
    const rv = b.rival && !b.rival.beaten ? b.rival : null;
    const rivalTurn = !!rv && Math.random() < (rivalHard(b) ? RIVAL.evShareHard : RIVAL.evShare); // 🥊 the rival's move
    const local = () => (rivalTurn ? rivalEventLocal(b) : bizEventLocal(b));
    if (!S.scriptAtLeast(3, 55) || !S.sendCastRequest({ bizevent: { id, name: b.name, kind: k.n, who: k.who, whos: k.whos, members: (b.members || []).map((m) => m.n),
      staff: (b.staff || []).map((s) => s.n + ' (' + staffName(b, s.role).toLowerCase() + ')'), fac: (b.fac || []).map((f) => f.n), mood: moodWord(moodAvg(b)), money: S.rpgGet().money,
      ...(rv ? { rival: rivalLine(b), rivalHard: rivalTurn ? 1 : 0 } : {}) } })) { put(local()); return; }
    let n = 0;
    const timer = setInterval(() => {
      const a = S.readMapAnswer(id);
      if (!a && ++n < 90) return;
      clearInterval(timer);
      if (a && a.ok && Array.isArray(a.choices) && a.choices.length >= 2) put({ title: a.title, what: a.what, choices: a.choices.slice(0, 3), ...(rivalTurn ? { rival: 1 } : {}) }, true);
      else put(local());
    }, 1000);
  }
  // the effect of an answer: gold for you, mood for every member; → a short line
  function bizEventApply(b, eff, title, label) {
    const gold = Math.round(Number(eff && eff.gold) || 0), mood = Math.round(Number(eff && eff.mood) || 0);
    if (gold) { const v = S.rpgGet(); const pay = Math.max(-v.money, gold); S.rpgSet({ ...v, money: v.money + pay }); b.earned = (b.earned || 0) + pay; }
    if (mood) for (const m of b.members || []) moodSet(m, moodOf(m) + mood, mood < 0 ? title.toLowerCase() : '');
    const t = (gold ? (gold > 0 ? '+' : '−') + Math.abs(gold) + ' 💰' : '') + (gold && mood ? ', ' : '') + (mood ? (mood > 0 ? '😊 +' : '😞 −') + Math.abs(mood) + ' mood' : '');
    bizLog(b, '⚡ ' + title + ': ' + label + (t ? ' → ' + t : ''));
    return t;
  }
  // 🎉 Promotions: events you hold to bring new people in – played like a quest in steps (attempts with your stats,
  // a real fight quest on the map), told in the story. Each step won makes the result better: more newcomers, of a
  // higher status, and a happier place. Unfinished within its days, it fizzles.
  const BIZ_PROMO = {
    publicity: { n: 'Publicity day', icon: '📣', cost: 30, days: 5, about: 'flyers around town and an open day', steps: [
      { n: 'hand out flyers all over town', kind: 'try', stat: 'cha', d: 1 },
      { n: 'show what the place can do to the crowd on the open day', kind: 'try', stat: 'own', d: 2 }],
      reward: { base: 1, per: 1, tiers: [1, 2], mood: 6 } },
    championship: { n: 'Championship', icon: '🏆', cost: 80, days: 7, for: ['dojo', 'guild'], members: 2, about: 'a tournament at the place, with prizes – your students fight, you train and coach them', steps: [
      { n: 'announce the championship and draw fighters from all around', kind: 'try', stat: 'cha', d: 2 },
      { n: 'train the students hard for the tournament', kind: 'try', stat: 'own', d: 2, train: 1 },
      { n: 'the bouts: your best students fight the challengers', kind: 'bouts' },
      { n: 'the final: coach your best student to victory', kind: 'final', stat: 'cha', d: 3 }],
      reward: { base: 1, per: 1.2, tiers: [2, 3], mood: 15, gold: 60 } },
    // 💳 a store's own promotion: cards with stamps, so people come back
    loyalty: { n: 'Loyalty card', icon: '💳', cost: 40, days: 6, for: ['convenience', 'shop'], about: 'stamp cards – the tenth coffee is free', steps: [
      { n: 'design the stamp cards and the rewards', kind: 'try', stat: 'int', d: 1 },
      { n: 'sign up customers at the counter all week', kind: 'try', stat: 'cha', d: 2 },
      { n: 'run a stamp-rally weekend without running out of stock', kind: 'try', stat: 'int', d: 2 }],
      reward: { base: 2, per: 1.2, tiers: [1, 2], mood: 10 } },
    contest: { n: 'Contest', icon: '🏆', cost: 60, days: 7, for: ['smithy', 'shop', 'convenience', 'tavern', 'inn', 'other'], about: 'a contest everyone in town talks about', steps: [
      { n: 'spread the word about the contest', kind: 'try', stat: 'cha', d: 2 },
      { n: 'run the contest day without a hitch', kind: 'try', stat: 'int', d: 2 },
      { n: 'outshine the best entrant in the end', kind: 'try', stat: 'own', d: 3 }],
      reward: { base: 1, per: 1.5, tiers: [2, 3], mood: 12, gold: 40 } },
  };
  // what a day at work can bring, for the places that have their own (the rest use the general list)
  const BIZ_DAY = {
    convenience: ['the morning rush of commuters grabbing coffee and breakfast', 'the delivery truck arrives and the shelves are restocked', 'a regular lingers at the counter to chat',
      'a lost child waits at the store for a parent', 'a quiet night shift until a strange customer comes in', 'a group of students crowds the snack aisle', 'the coffee machine breaks in the middle of the rush'],
  };
  const CONTEST_NAME = { smithy: 'Forging contest', shop: 'Grand sale', convenience: 'Rice-ball eating contest', tavern: 'Music night', inn: 'Harvest feast', other: 'Grand contest' };
  const promoName = (b, id) => (id === 'contest' ? CONTEST_NAME[b.kind] || CONTEST_NAME.other : BIZ_PROMO[id].n);
  const promoFor = (b) => Object.keys(BIZ_PROMO).filter((id) => !BIZ_PROMO[id].for || BIZ_PROMO[id].for.includes(b.kind)); // (the 🔥 comeback and the 🥊 showdown are their own)
  const promoStat = (b, s) => (s === 'own' ? bizKind(b).stat : s);

  // ─────────────────────────────── ⭐ Reputation ───────────────────────────────
  // How well known the place is: five levels. Points come from good days, new members, promotions, events handled well,
  // new facilities and staff; they fall when members leave unhappy, the till runs dry or an event goes wrong. A level is
  // reached with its points AND its three goals – two fixed, one grown out of the story by the AI. A level once reached
  // is never lost, even when the points fall. Each level unlocks more, grows the building on the map, and gets a
  // painting of the place by NovelAI (kept in the 🖼 gallery), and the story tells the day it happens.
  // The pace, in story time: level 2 in about a week, 3 in three weeks, 4 in six, 5 in ten.
  const REP = {
    top: 10, // the last level
    need: [0, 0, 20, 70, 150, 260, 380, 520, 680, 860, 1060], // points to reach each level
    day: { good: 1.5, fair: 0.6 }, // a day with the members happy (mood 60+) / content (35+); nothing with nobody or an unhappy place
    join: 3, joinTop: 6, leave: -4, unpaid: -3, promoStep: 4, promoAll: 6, evWin: 3, evLose: -2, evOk: 1, fac: 2, hire: 2, champ: 5,
    cap: [0, 0, 2, 6, 10, 14, 18, 22, 26, 30, 36], // more room for members with each level (on top of the facilities)
    facMax: [0, 100, 150, 1e9, 1e9, 1e9, 1e9, 1e9, 1e9, 1e9, 1e9], // the dearest facility each level can build; level 1 builds no rooms for more members
    staffLv: { boss: 1, care: 2, crier: 2, book: 5, master: 6, guard: 7 }, // the level each job opens at
    upLv: [0, 5, 8], // ⬆ facilities can be made II from level 5, III from level 8
    champLv: 5, // 🤝 one of your people comes along with you (the party)
    branchLv: [6, 8, 10], // 🏬 a branch at each of these
    specLv: 7, // 🎓 a specialty
    promoLv: { publicity: 2 }, // the level each promotion opens at (the rest: 3)
    topLv: 4, // ★★★ members and ★★★ staff
  };
  const REP_NAMES = {
    dojo: ['Backstreet dojo', 'Neighborhood dojo', 'Respected dojo', 'Renowned dojo', 'Famous dojo', 'Great school', 'Grand academy', 'School of masters', 'Legendary academy', 'Dojo of legend'],
    convenience: ['Corner store', 'Neighborhood store', 'Busy store', 'Town favorite', 'Famous store', 'Small chain', 'City chain', 'Household name', 'Regional chain', 'Retail empire'],
    other: ['Humble {k}', 'Local {k}', 'Respected {k}', 'Renowned {k}', 'Famous {k}', 'Great {k}', 'Grand {k}', 'Celebrated {k}', 'Legendary {k}', 'The {k} of legend'],
  };
  const repLv = (b) => Math.max(1, Math.min(REP.top, (b && b.rlv) || 1));
  const repName = (b, lv) => (REP_NAMES[b.kind] || REP_NAMES.other)[Math.max(1, Math.min(REP.top, lv)) - 1].replace('{k}', bizKind(b).n.toLowerCase());
  const REP_UNLOCK = {
    2: (b) => 'the ' + staffName(b, 'care').toLowerCase() + ' and the ' + staffName(b, 'crier').toLowerCase() + ', the 📣 publicity day, facilities up to ' + REP.facMax[2] + ' 💰 (rooms too), room for ' + REP.cap[2] + ' more',
    3: () => 'the big promotions, the expensive facilities, room for ' + (REP.cap[3] - REP.cap[2]) + ' more',
    4: (b) => '★★★ ' + bizKind(b).whos + ' and ★★★ staff, a bigger building, room for ' + (REP.cap[4] - REP.cap[3]) + ' more',
    5: (b) => '⬆ facilities can be made better (II), the ' + staffName(b, 'book').toLowerCase() + ', 🤝 one of your ' + bizKind(b).whos + ' can come along with you, room for ' + (REP.cap[5] - REP.cap[4]) + ' more',
    6: (b) => '🏬 a first branch, the ' + staffName(b, 'master').toLowerCase() + ', room for ' + (REP.cap[6] - REP.cap[5]) + ' more',
    7: (b) => '🎓 a specialty (quality, community or prestige), the ' + staffName(b, 'guard').toLowerCase() + ', room for ' + (REP.cap[7] - REP.cap[6]) + ' more',
    8: () => '⬆ facilities can be made the best there is (III), 🏬 a second branch, room for ' + (REP.cap[8] - REP.cap[7]) + ' more',
    9: () => '🥊 the final showdown with your rival, room for ' + (REP.cap[9] - REP.cap[8]) + ' more',
    10: () => '🏬 a third branch – the top: a name people will still know in a hundred years, room for ' + (REP.cap[10] - REP.cap[9]) + ' more',
  };
  // the two fixed goals for reaching each level; the third comes from the story (REP_LOCAL when the AI cannot)
  const REP_GOALS = {
    2: [{ k: 'members', n: 4 }, { k: 'fac', n: 1 }],
    3: [{ k: 'members', n: 8 }, { k: 'boss' }],
    4: [{ k: 'perfect', n: 1 }, { k: 'fac', n: 4 }],
    5: [{ k: 'top', n: 1 }, { k: 'members', n: 14 }],
    6: [{ k: 'staff', n: 3 }, { k: 'up', n: 1 }],
    7: [{ k: 'branch', n: 1 }, { k: 'earned', n: 3000 }],
    8: [{ k: 'spec' }, { k: 'mlv', n: 7 }],
    9: [{ k: 'top', n: 3 }, { k: 'up3', n: 2 }],
    10: [{ k: 'rival' }, { k: 'branch', n: 2 }],
  };
  const REP_LOCAL = { 2: { k: 'evwin', n: 1 }, 3: { k: 'mood', n: 75 }, 4: { k: 'earned', n: 1000 }, 5: { k: 'mlv', n: 5 }, 6: { k: 'evwin', n: 4 }, 7: { k: 'mood', n: 80 }, 8: { k: 'perfect', n: 2 }, 9: { k: 'earned', n: 8000 }, 10: { k: 'mood', n: 85 } };
  // what a goal says, and how far along it is: → { t, have, need }
  function goalNow(b, g) {
    const k = bizKind(b);
    const mx = (b.members || []).reduce((a, m) => Math.max(a, lvlOf(b, m)), 0);
    switch (g.k) {
      case 'members': return { t: 'Have ' + g.n + ' ' + k.whos, have: (b.members || []).length, need: g.n };
      case 'fac': return { t: 'Have ' + g.n + ' facilit' + (g.n > 1 ? 'ies' : 'y'), have: (b.fac || []).length, need: g.n };
      case 'boss': return { t: 'Hire ' + aAn(staffName(b, 'boss').toLowerCase()), have: staffOf(b, 'boss') ? 1 : 0, need: 1 };
      case 'perfect': return { t: 'Hold a promotion where every step goes well', have: b.perfect || 0, need: g.n };
      case 'top': return { t: 'Win over a ★★★ ' + k.who, have: (b.members || []).filter((m) => tierOf(m) === 3).length, need: g.n };
      case 'evwin': return { t: 'Handle a ⚡ event well', have: b.evWon || 0, need: g.n };
      case 'mood': return { t: 'Make the ' + k.whos + ' happy (mood ' + g.n + '+ on average)', have: (b.members || []).length ? moodAvg(b) : 0, need: g.n };
      case 'earned': return { t: 'Earn ' + g.n + ' 💰 in all', have: Math.max(0, b.earned || 0), need: g.n };
      case 'mlv': return { t: 'One of the ' + k.whos + ' reaches Lv ' + g.n, have: mx, need: g.n };
      case 'staff': return { t: 'Have ' + g.n + ' people on the staff', have: (b.staff || []).length, need: g.n };
      case 'up': return { t: 'Make ' + g.n + ' facilit' + (g.n > 1 ? 'ies' : 'y') + ' better (⬆ II)', have: (b.fac || []).filter((f) => facTier(f) >= 1).length, need: g.n };
      case 'up3': return { t: 'Make ' + g.n + ' facilities the best there is (⬆ III)', have: (b.fac || []).filter((f) => facTier(f) >= 2).length, need: g.n };
      case 'branch': return { t: 'Have ' + g.n + ' branch' + (g.n > 1 ? 'es' : ''), have: (b.branches || []).length, need: g.n };
      case 'spec': return { t: 'Choose a 🎓 specialty', have: b.spec ? 1 : 0, need: 1 };
      case 'rival': return { t: b.rival ? 'Win the final showdown with ' + b.rival.place : 'Stand above every rival', have: !b.rival || b.rival.beaten ? 1 : 0, need: 1 };
      case 'story': return { t: g.t || '✨ The AI is finding a goal in the story…', have: g.ok ? 1 : 0, need: 1 };
      default: return { t: String(g.t || g.k), have: g.ok ? 1 : 0, need: 1 };
    }
  }
  const storyGoal = (b) => (b.goals || []).find((g) => g.k === 'story') || null;
  function repGoals(b) { // the goals for the next level
    const next = repLv(b) + 1;
    b.goals = next > REP.top ? [] : REP_GOALS[next].map((g) => ({ ...g })).concat(S.scriptAtLeast(3, 67) ? { k: 'story', t: '' } : { ...REP_LOCAL[next] });
    b.goalFor = next;
  }
  // an older business (or a new one): the level it has earned already, from what it has – nothing is taken away
  function repInit(b) {
    if (b.rlv) return;
    let lv = 1;
    for (let L = 2; L <= 4; L++) { if (REP_GOALS[L].every((g) => { const x = goalNow(b, g); return x.have >= x.need; })) lv = L; else break; }
    b.rlv = lv;
    b.rep = Math.max(b.rep || 0, REP.need[lv]);
    repGoals(b);
  }
  function repAdd(b, v, why) {
    if (!b || !v) return;
    repInit(b);
    if (v > 0 && b.spec === 'prestige') v *= 1 + SPEC_FX.rep; // 👑
    b.rep = Math.max(0, Math.round(((b.rep || 0) + v) * 10) / 10);
    if (why) b.repLog = (b.repLog || []).concat({ v: Math.round(v * 10) / 10, why: String(why).slice(0, 60), day: bizDay(b) }).slice(-5);
  }
  const repQueue = []; // levels just reached, to announce
  // goals reached stay reached; all of them and the points → the next level
  function repTick(b) {
    repInit(b);
    const lv = repLv(b);
    if (lv < REP.top && (b.goalFor !== lv + 1 || !(b.goals || []).length)) repGoals(b); // (a place that stood at the old top: the road goes on)
    for (const g of b.goals || []) if (!g.ok && g.k !== 'story') { const x = goalNow(b, g); if (x.have >= x.need) g.ok = 1; }
    if (lv >= REP.top || (b.goals || []).some((g) => !g.ok) || (b.rep || 0) < REP.need[lv + 1]) return;
    b.rlv = lv + 1;
    b.lvDays = { ...(b.lvDays || {}), [lv + 1]: bizDay(b) };
    bizLog(b, '⭐ ' + b.name + ' is level ' + (lv + 1) + ' – ' + repName(b, lv + 1) + '! Unlocked: ' + REP_UNLOCK[lv + 1](b));
    repGoals(b);
    repQueue.push(lv + 1);
  }
  // the building on the map: bigger, and dressed up for its level (the 🗺 Living Map draws it)
  function repBuilding(b) {
    if (!b || !b.at) return;
    try {
      const st = S.mapStore();
      const rec = st.list.find((r) => r.id === b.at.map);
      const t = rec && (rec.tiles || []).find((x) => x.id === b.at.tile);
      if (!t) return;
      const lv = repLv(b);
      let changed = false;
      if (t.lvl !== lv) { t.lvl = lv; changed = true; }
      if (lv >= REP.topLv && S.MAP_SIZES.xl && t.s !== 'xl') { // bigger – where it fits without covering another place (or it keeps its size)
        const ratio = 480 / 336, W2 = S.MAP_SIZES.xl, H2 = W2 * ratio;
        const others = (rec.tiles || []).filter((o) => o !== t).map((o) => { const w = S.MAP_SIZES[o.s] || S.MAP_SIZES.m; return { x: o.x, y: o.y, w, h: w * ratio }; });
        const free = (x, y) => x >= 1 && y >= 6 && x + W2 <= 99 && y + H2 <= 97 && !others.some((o) => x < o.x + o.w + 1 && x + W2 + 1 > o.x && y < o.y + o.h + 1 && y + H2 + 1 > o.y);
        const g0 = (W2 - (S.MAP_SIZES[t.s] || S.MAP_SIZES.m)) / 2;
        const tries = [];
        for (let dy = -12; dy <= 12; dy += 2) for (let dx = -12; dx <= 12; dx += 2) tries.push([t.x - g0 + dx, t.y - g0 + dy]);
        tries.sort((a, c) => Math.hypot(a[0] - t.x + g0, a[1] - t.y + g0) - Math.hypot(c[0] - t.x + g0, c[1] - t.y + g0));
        const at = tries.find(([x, y]) => free(x, y));
        if (at) { t.x = Math.round(at[0] * 10) / 10; t.y = Math.round(at[1] * 10) / 10; t.s = 'xl'; changed = true; } // no room: it tries again next time
      }
      if (changed) S.GM_setValue('maps', st);
    } catch (e) { /* the map is busy: next time */ }
  }
  // ✨ the story goal: the AI grows one out of the story; without it (or no answer) a goal of the game's own
  let goalAsking = false;
  function repGoalAsk() {
    const b = bizGet();
    const g = b && storyGoal(b);
    if (!g || g.t || goalAsking) return;
    const fallback = () => { goalAsking = false; const nb = bizGet(); const ng = nb && storyGoal(nb); if (!ng || ng.t) return; nb.goals = nb.goals.map((x) => (x === ng ? { ...REP_LOCAL[nb.goalFor] } : x)); bizSet(nb); };
    if (!S.scriptAtLeast(3, 67)) { fallback(); return; }
    goalAsking = true;
    const k = bizKind(b);
    const id = 'bg' + Date.now().toString(36);
    const lv = repLv(b);
    if (!S.sendCastRequest({ bizgoal: { id, name: b.name, kind: k.n, who: k.who, whos: k.whos, lv: lv + 1, now: repName(b, lv), next: repName(b, lv + 1), members: (b.members || []).map((m) => m.n).slice(0, 20), staff: (b.staff || []).map((s) => s.n + ' (' + staffName(b, s.role).toLowerCase() + ')'), skip: (b.goalsPast || []).slice(-6) } })) { goalAsking = false; return; }
    let n = 0;
    const timer = setInterval(() => {
      const a = S.readMapAnswer(id);
      if (!a && ++n < 90) return;
      clearInterval(timer);
      if (!a || !a.ok || !a.t) { fallback(); return; }
      goalAsking = false;
      const nb = bizGet();
      const ng = nb && storyGoal(nb);
      if (!ng || ng.t) return;
      ng.t = String(a.t).slice(0, 140); ng.why = String(a.why || '').slice(0, 140);
      nb.goalsPast = (nb.goalsPast || []).concat(ng.t).slice(-12);
      bizLog(nb, '🎯 A goal from the story: ' + ng.t);
      bizSet(nb);
      bizSay('🎯 ' + nb.name + ' – a goal for level ' + nb.goalFor + ': ' + ng.t);
    }, 1000);
  }
  // 🖌 a painting of the place at its level, with your image settings (the model, sampler, presets of your last picture);
  // at the normal size, no Anlas with Opus
  const REP_PAINT_KIND = { dojo: 'japanese martial arts dojo', convenience: 'convenience store, konbini, glass front', shop: 'shop with a display window', tavern: 'tavern', smithy: 'blacksmith forge', inn: 'inn', guild: 'guild hall', other: '' };
  const REP_LOOK = [
    'small humble {k}, plain, a little worn, hand-painted sign',
    'tidy {k}, fresh new sign, potted plants and lanterns by the door',
    'bigger well-kept {k}, colorful banners, freshly painted, busy street',
    'large handsome {k}, two stories, fine materials, glowing windows, decorated entrance',
    'famous {k}, landmark building, golden ornaments, festive banners, flags, grand entrance',
    'great {k} with a new wing, courtyard, lanterns along the street, people coming and going',
    'grand {k} complex of several buildings, tiled roofs, gardens, a gate with guards',
    'celebrated {k}, towering main hall, statues at the entrance, crowds of visitors, banners in the wind',
    'legendary {k}, vast estate, golden roofs, pilgrims and travelers from far away, festival day',
    'the {k} of legend at sunset, monumental, radiant, the heart of the city, fireworks above',
  ];
  let repPainting = 0;
  async function repPaint(lv, say) {
    if (repPainting) return;
    const b0 = bizGet();
    if (!b0) return;
    lv = lv || repLv(b0);
    repPainting = lv;
    for (const fn of [...bizWatch]) { try { fn(); } catch (e) { bizWatch.delete(fn); } }
    const tell = say || bizSay;
    try {
      const k = REP_PAINT_KIND[b0.kind] || bizKind(b0).n.toLowerCase();
      let theme = '';
      try { theme = (S.mapThemeOf && S.mapThemeOf(S.mapMeta().theme).paint) || ''; } catch (e) { /* no theme */ }
      const last = (S.latestEntry && S.getHistory && S.latestEntry(S.getHistory())) || null;
      const g = (last && last.data) || {};
      const req = { m: g.m, sa: g.sa, sc: g.sc, st: Math.min(28, g.st || 28), cr: g.cr, q: g.q, uc: g.uc, qt: g.qt, ut: g.ut, w: 1216, h: 832,
        p: 'no humans, scenery, ' + REP_LOOK[lv - 1].replace('{k}', k) + ', exterior, building facade, front view, street, detailed background' + (theme ? ', ' + theme : '') + (b0.at && b0.at.n ? ', the sign reads ' + b0.name : ''),
        n: 'people, person, 1girl, 1boy, text, watermark, signature' };
      const blob = await S.firstFileFromZip(await S.callImageApi(req));
      const id = 'bizart-' + Date.now().toString(36) + '-' + lv;
      await S.dbPut(id, blob);
      const nb = bizGet();
      if (nb) {
        const old = (nb.art || []).find((a) => a.lv === lv);
        nb.art = (nb.art || []).filter((a) => a.lv !== lv).concat({ lv, id, day: bizDay(nb) }).sort((x, y) => x.lv - y.lv);
        if (old) S.dbDel(old.id).catch(() => {});
        bizLog(nb, '🖌 A painting of ' + nb.name + ' as ' + aAn(repName(nb, lv).toLowerCase()) + ' – in the 🖼 gallery');
        repPainting = 0;
        bizSet(nb);
        tell('🖌 ' + nb.name + ' – the painting of level ' + lv + ' is ready (🖼 Gallery in the business card).');
      }
    } catch (e) {
      tell('🖌 The painting of ' + b0.name + ' could not be made: ' + (e && e.message ? e.message : e) + ' – 🖼 Gallery → 🖌 Paint, to try again.');
    }
    repPainting = 0;
    for (const fn of [...bizWatch]) { try { fn(); } catch (e) { bizWatch.delete(fn); } }
  }
  // ⭐ a level reached: the notice, the story's scene of it (pictured like any scene), and the painting
  function repAnnounce() {
    const lv = repQueue.shift();
    if (!lv) return;
    const b = bizGet();
    if (!b) return;
    const k = bizKind(b);
    bizSay('⭐ ' + k.icon + ' ' + b.name + ' is level ' + lv + ' – ' + repName(b, lv) + '! Unlocked: ' + REP_UNLOCK[lv](b) + '.');
    bizTell(b.name + ' has become ' + aAn(repName(b, lv).toLowerCase()) + '.', { event: 'see ' + b.name + ' become ' + aAn(repName(b, lv).toLowerCase()) + ' – its name is known around town now (level ' + lv + ' of ' + REP.top + ')',
      about: 'a moment worth remembering at the place, with ' + ((b.members || []).map((m) => m.n).slice(0, 4).join(', ') || 'the first ' + k.whos) + (b.staff && b.staff.length ? ' and ' + b.staff.map((s) => s.n).join(', ') : '') + '; what changed: ' + REP_UNLOCK[lv](b) }, () => {});
    setTimeout(() => repPaint(lv), 1500);
    if (repQueue.length) setTimeout(repAnnounce, 8000);
  }
  // 🔒 what the level allows
  const facLvNeed = (cost, fx) => { let L = 1; while (L < REP.top && (cost > REP.facMax[L] || (L < 2 && fx && fx.cap))) L++; return L; };
  const promoLvNeed = (id) => REP.promoLv[id] || 3;

  // 🎬 Scenes the story tells by itself (pictured like any scene): one after another, a little apart, never twice
  const sceneQ = [];
  function bizScene(plain, ev) {
    if (sceneQ.some((x) => x.plain === plain)) return;
    sceneQ.push({ plain, ev });
    if (sceneQ.length === 1) setTimeout(sceneNext, 4000);
  }
  function sceneNext() {
    const s = sceneQ.shift();
    if (!s) return;
    bizTell(s.plain, s.ev);
    if (sceneQ.length) setTimeout(sceneNext, 9000);
  }

  // ─────────────────────────────── 🔥 Crisis ───────────────────────────────
  // The till ran dry, or the members stayed unhappy (mood under 35 on average) for three days. Never the end: a 🔥
  // comeback – three easier steps, a plan grown out of the story by the AI – is always there. Won, the crisis is over,
  // spirits and the till get a lift and the place is known for pulling through; lost, it can be tried again a few days
  // later. A crisis that passes by itself (money again, happy for three days) ends too, without the fame.
  const CRISIS = { lowMood: 35, lowDays: 3, okMood: 50, retry: 3, days: 6, won: 2, rep: 8, mood: 15, gold: 40, d: [1, 1, 2] };
  const CRISIS_LOCAL = {
    money: { title: 'Back on its feet', what: 'Scrape together money and trust, one step at a time.', steps: [{ n: 'ask an old friend for a small loan', stat: 'cha' }, { n: 'cut the costs and sell what is not needed', stat: 'int' }, { n: 'work double shifts to bring money in', stat: 'str' }] },
    mood: { title: 'Win them back', what: 'Listen, fix what hurts, and give everyone a reason to smile again.', steps: [{ n: 'sit down with everyone and really listen', stat: 'cha' }, { n: 'fix what bothers them most with your own hands', stat: 'dex' }, { n: 'throw a small party to lift the spirits', stat: 'cha' }] },
  };
  const crisisWhy = (b, c) => (c.why === 'money' ? 'the till ran dry' : 'the ' + bizKind(b).whos + ' have been unhappy for days');
  function crisisStart(b, why, parts) {
    b.crisis = { why, since: bizDay(b), next: bizDay(b), tries: 0, plan: null };
    bizLog(b, '🔥 ' + b.name + ' is in crisis – ' + crisisWhy(b, b.crisis) + '. 🔥 A comeback can turn it around');
    if (parts) parts.push('🔥 crisis');
    const k = bizKind(b);
    bizScene('Hard times have come to ' + b.name + '.', { event: 'see hard times come to ' + b.name + ' – ' + crisisWhy(b, b.crisis), about: 'the ' + k.whos + (b.members && b.members.length ? ' (' + b.members.slice(0, 4).map((m) => m.n).join(', ') + ')' : '') + ' feel it; worried but not beaten – there is still a way to turn it around' });
    setTimeout(crisisPlanAsk, 600);
  }
  function crisisEnd(b, how) {
    const was = b.crisis;
    b.crisis = null; b.unpaid = 0; b.lowDays = 0; b.okDays = 0;
    bizLog(b, '🌤 The crisis at ' + b.name + ' is over' + (how ? ' – ' + how : ''));
    bizScene(b.name + ' is through the hard times.', { event: 'see ' + b.name + ' come through its hard times' + (how ? ' – ' + how : ''), about: 'relief and new hope among the ' + bizKind(b).whos + (was && was.plan && was.plan.title ? '; it worked: ' + was.plan.title : '') });
  }
  let crisisAsking = false;
  function crisisPlanAsk() { // the comeback's plan, from the story (or one of the game's own)
    const b = bizGet();
    if (!b || !b.crisis || b.crisis.plan || crisisAsking) return;
    const put = (plan, ai) => {
      crisisAsking = false;
      const nb = bizGet();
      if (!nb || !nb.crisis || nb.crisis.plan) return;
      nb.crisis.plan = { title: plan.title || CRISIS_LOCAL[nb.crisis.why].title, what: plan.what || '', steps: plan.steps.slice(0, 3).map((s) => ({ n: String(s.n).slice(0, 90), stat: ['str', 'int', 'cha', 'dex'].includes(s.stat) ? s.stat : 'cha' })), ai: !!ai };
      bizLog(nb, '🔥 A way out: ' + nb.crisis.plan.title + ' – ' + nb.crisis.plan.steps.map((s) => s.n).join(' → '));
      bizSet(nb);
    };
    crisisAsking = true;
    const k = bizKind(b);
    const id = 'bc' + Date.now().toString(36);
    if (!S.scriptAtLeast(3, 67) || !S.sendCastRequest({ bizcomeback: { id, name: b.name, kind: k.n, whos: k.whos, why: crisisWhy(b, b.crisis), members: (b.members || []).map((m) => m.n).slice(0, 20), staff: (b.staff || []).map((s) => s.n + ' (' + staffName(b, s.role).toLowerCase() + ')') } })) { put(CRISIS_LOCAL[b.crisis.why]); return; }
    let n = 0;
    const timer = setInterval(() => {
      const a = S.readMapAnswer(id);
      if (!a && ++n < 90) return;
      clearInterval(timer);
      const nb = bizGet();
      if (a && a.ok && Array.isArray(a.steps) && a.steps.length >= 2) put(a, true); else put(CRISIS_LOCAL[(nb && nb.crisis && nb.crisis.why) || 'money']);
    }, 1000);
  }
  function crisisGo(b) { // 🔥 the comeback starts: a promotion of its own, free and easier
    const c = b.crisis;
    if (!c || !c.plan || b.promo || bizDay(b) < (c.next || 0)) return false;
    b.promo = { id: 'comeback', name: c.plan.title, icon: '🔥', at: 0, until: bizDay(b) + CRISIS.days, steps: c.plan.steps.map((s, i) => ({ n: s.n, kind: 'try', stat: s.stat, d: CRISIS.d[i] || 1 })) };
    c.tries = (c.tries || 0) + 1;
    bizLog(b, '🔥 The comeback starts: ' + c.plan.title + ' – ' + c.plan.steps.map((s) => s.n).join(' → '));
    return true;
  }
  function crisisFinish(b, won, all, why) {
    b.promo = null;
    if (won >= Math.min(CRISIS.won, all) && all) {
      for (const m of b.members || []) moodSet(m, moodOf(m) + CRISIS.mood);
      const v = S.rpgGet(); S.rpgSet({ ...v, money: v.money + CRISIS.gold }); b.earned = (b.earned || 0) + CRISIS.gold;
      repAdd(b, CRISIS.rep, 'pulled through the crisis');
      b.crises = (b.crises || 0) + 1;
      crisisEnd(b, 'the comeback worked');
      return '🔥 The comeback worked (' + won + ' of ' + all + ')! The crisis is over: mood +' + CRISIS.mood + ', +' + CRISIS.gold + ' 💰, ⭐ +' + CRISIS.rep + ' reputation.';
    }
    if (b.crisis) { b.crisis.next = bizDay(b) + CRISIS.retry; b.crisis.plan = null; }
    const line = '🔥 The comeback ' + (why || 'did not work') + ' (' + won + ' of ' + all + ') – the crisis goes on. A new plan from day ' + (bizDay(b) + CRISIS.retry) + '.';
    bizLog(b, line);
    return line;
  }

  // ─────────────────────────────── 🥊 The rival ───────────────────────────────
  // Another place of the same kind in town – one from the story or the Lorebook, or one the AI makes up (📚 the
  // Lorebook Builder can write its owner's entry). It appears at ⭐ level 2, keeps pace with you, and acts through the ⚡
  // events; from level 4 it challenges you for real (more of its events, more at stake). ⚔️ Showdowns at levels 3 and 5 –
  // the last one settles it.
  const RIVAL = { from: 2, pace: 1.3, crisisPace: 2, evShare: 0.35, evShareHard: 0.6, hard: 5, showdown: [3, 6, 9], final: 9, retry: 7, win: { 3: 12, 6: 16, 9: 24 }, guard: 1, lose: -5, evPts: 3, showPts: 15, days: 7 };
  const rivalLv = (r) => { let L = 1; while (L < REP.top && (r.pts || 0) >= REP.need[L + 1]) L++; return L; };
  const rivalMembers = (r) => 3 + rivalLv(r) * 3 + Math.floor((r.pts || 0) % 3);
  const rivalHard = (b) => !!(b.rival && !b.rival.beaten && repLv(b) >= RIVAL.hard);
  const rivalLine = (b) => (b.rival ? b.rival.owner + ' of ' + b.rival.place + (b.rival.about ? ' – ' + b.rival.about : '') : '');
  let rivalAsking = false;
  function rivalAsk() {
    const b = bizGet();
    if (!b || b.rival || rivalAsking || repLv(b) < RIVAL.from) return;
    rivalAsking = true;
    const k = bizKind(b);
    const put = (r, ai) => {
      rivalAsking = false;
      const nb = bizGet();
      if (!nb || nb.rival) return;
      nb.rival = { place: r.place, owner: r.owner, about: r.about || '', from: ai ? r.from || 'new' : 'game', pts: Math.max(0, REP.need[repLv(nb)] - 5), wins: 0, losses: 0, show: {} };
      bizLog(nb, '🥊 A rival: ' + rivalLine(nb));
      if (nb.rival.from !== 'story') nb.lorePend = (nb.lorePend || []).filter((x) => x.n !== r.owner).concat({ n: r.owner, d: 'runs ' + r.place + ', a rival ' + k.n.toLowerCase() + ' to ' + nb.name + (r.about ? '; ' + r.about : '') }).slice(-6);
      bizSet(nb);
      bizSay('🥊 ' + nb.name + ' has a rival: ' + rivalLine(nb));
    };
    const local = () => { const o = bizNewName(b) || 'Morrow'; return { place: firstName(o).charAt(0).toUpperCase() + firstName(o).slice(1) + '\'s ' + k.n, owner: o, about: 'runs another ' + k.n.toLowerCase() + ' in town and wants to be the best' }; };
    const id = 'br' + Date.now().toString(36);
    if (!S.scriptAtLeast(3, 67) || !S.sendCastRequest({ bizrival: { id, name: b.name, kind: k.n, whos: k.whos, skip: [...bizTaken(b)].slice(0, 40) } })) { put(local()); return; }
    let n = 0;
    const timer = setInterval(() => {
      const a = S.readMapAnswer(id);
      if (!a && ++n < 90) return;
      clearInterval(timer);
      if (a && a.ok && a.place && a.owner) put(a, true); else put(local());
    }, 1000);
  }
  // ⚡ a rival's move, when the AI cannot make one
  function rivalEventLocal(b) {
    const k = bizKind(b), r = b.rival, hard = rivalHard(b), x = hard ? 1.5 : 1;
    const m = (b.members || [])[Math.floor(Math.random() * Math.max(1, (b.members || []).length))];
    const R = (v) => Math.round(v * x);
    const list = [
      { title: r.owner + ' tries to poach', what: r.owner + ' offers ' + (m ? m.n : 'one of your ' + k.whos) + ' a better deal at ' + r.place + '.', choices: [
        { label: 'talk ' + (m ? m.n : 'them') + ' into staying', kind: 'try', stat: 'Charisma', d: 2, win: { gold: 0, mood: R(8) }, lose: { gold: 0, mood: R(-10) } },
        { label: 'match the offer', kind: 'pay', gold: R(30), win: { gold: R(-30), mood: 6 } },
        { label: 'let them choose', kind: 'ignore', win: { gold: 0, mood: R(-8) } }] },
      { title: 'Rumors from ' + r.place, what: 'People from ' + r.place + ' spread rumors about ' + b.name + ' around town.', choices: [
        { label: 'set the record straight in public', kind: 'try', stat: 'Charisma', d: 2, win: { gold: 0, mood: R(10) }, lose: { gold: 0, mood: R(-8) } },
        { label: 'prove them wrong with your work', kind: 'try', stat: S.STATS.find((s) => s.k === k.stat).n, d: 2, win: { gold: R(15), mood: 8 }, lose: { gold: 0, mood: R(-8) } },
        { label: 'ignore the talk', kind: 'ignore', win: { gold: 0, mood: R(-8) } }] },
      { title: 'A price war', what: r.place + ' cuts its prices to lure your ' + k.whos + ' away.', choices: [
        { label: 'cut yours too for a while', kind: 'pay', gold: R(40), win: { gold: R(-40), mood: 6 } },
        { label: 'offer something ' + r.place + ' cannot', kind: 'try', stat: 'Intelligence', d: 2, win: { gold: R(20), mood: 8 }, lose: { gold: R(-15), mood: -6 } },
        { label: 'hold your prices', kind: 'ignore', win: { gold: R(-20), mood: -6 } }] },
    ];
    if (hard) list.push({ title: r.owner + ' throws down the gauntlet', what: r.owner + ' challenges you in front of everyone – the whole street watches.', choices: [
      { label: 'accept and prove ' + b.name + ' is better', kind: 'try', stat: S.STATS.find((s) => s.k === k.stat).n, d: 3, win: { gold: 40, mood: 15 }, lose: { gold: 0, mood: -15 } },
      { label: 'answer with words, not a fight', kind: 'try', stat: 'Charisma', d: 2, win: { gold: 0, mood: 10 }, lose: { gold: 0, mood: -10 } },
      { label: 'refuse', kind: 'ignore', win: { gold: 0, mood: -12 } }] });
    return { ...list[Math.floor(Math.random() * list.length)], rival: 1 };
  }
  // ⚔️ a showdown with the rival: a promotion of its own, at levels 3 and 5
  const showdownLv = (b) => { const r = b.rival; if (!r || r.beaten) return 0; for (const L of RIVAL.showdown) if (repLv(b) >= L && r.show[L] !== 'won') return L; return 0; };
  function showdownSteps(b, L) {
    const r = b.rival, k = bizKind(b);
    const fight = b.kind === 'dojo' || b.kind === 'guild';
    const steps = fight ? [{ n: 'call out ' + r.owner + ' in front of the town', kind: 'try', stat: 'cha', d: 2 }, { n: 'the bouts: your best ' + k.whos + ' against ' + r.place, kind: 'bouts' }, { n: 'the final: coach your best ' + k.who + ' against ' + r.place + '\'s champion', kind: 'final', stat: 'cha', d: 3 }]
      : [{ n: 'call out ' + r.owner + ' in front of the town', kind: 'try', stat: 'cha', d: 2 }, { n: 'show side by side what ' + b.name + ' can do', kind: 'try', stat: 'own', d: 2 }, { n: 'win over the judges', kind: 'try', stat: 'int', d: 3 }];
    if (L >= RIVAL.final) steps.splice(steps.length - 1, 0, { n: 'the last stand: everything ' + b.name + ' has become', kind: 'try', stat: 'own', d: 3 });
    return steps;
  }
  function showdownGo(b) {
    const L = showdownLv(b);
    if (!L || b.promo || bizDay(b) < (b.rival.next || 0)) return false;
    const steps = showdownSteps(b, L);
    b.promo = { id: 'showdown', lv: L, name: (L >= RIVAL.final ? 'The final showdown with ' : 'Showdown with ') + b.rival.place, icon: '🥊', at: 0, until: bizDay(b) + RIVAL.days, steps };
    bizLog(b, '🥊 ' + b.promo.name + ': ' + steps.map((s) => s.n).join(' → '));
    return true;
  }
  function showdownFinish(b, p, won, all, why) {
    b.promo = null;
    const r = b.rival;
    if (!r) return '';
    const L = p.lv || 3, k = bizKind(b);
    if (won * 2 > all) {
      r.show[L] = 'won'; r.wins = (r.wins || 0) + 1; r.pts = Math.max(0, (r.pts || 0) - RIVAL.showPts);
      repAdd(b, RIVAL.win[L] || 12, 'beat ' + r.place);
      for (const m of b.members || []) moodSet(m, moodOf(m) + 10);
      const names = [];
      for (let i = 0; i < (L >= RIVAL.final ? 2 : 1) && (b.friends || []).length < 8; i++) { const fn = bizNewName(b); if (!fn) break; b.friends = (b.friends || []).concat({ n: fn, d: 'came over from ' + r.place, by: r.place, tier: L >= RIVAL.final && repLv(b) >= REP.topLv ? 3 : 2 }); names.push(fn); }
      if (L >= RIVAL.final) r.beaten = 1;
      const line = '🥊 ' + b.name + ' won the ' + (L >= RIVAL.final ? 'final showdown' : 'showdown') + ' with ' + r.place + ' (' + won + ' of ' + all + ')! ⭐ +' + (RIVAL.win[L] || 12) + (names.length ? ' – ' + names.join(', ') + ' want to switch to ' + b.name : '') + (L >= RIVAL.final ? ' – the rivalry is settled.' : '.');
      bizLog(b, line);
      bizScene(b.name + ' wins the ' + (L >= RIVAL.final ? 'final showdown' : 'showdown') + ' with ' + r.place + '.', { event: 'see ' + b.name + ' beat ' + r.place + ' and ' + r.owner + ' in ' + (L >= RIVAL.final ? 'the final showdown – the rivalry is settled for good' : 'a showdown the whole town watched'), about: 'the ' + k.whos + ' celebrate; ' + r.owner + ' takes it in their own way' + (names.length ? '; ' + names.join(' and ') + ' want to switch over' : '') });
      return line;
    }
    r.show[L] = 'lost'; r.losses = (r.losses || 0) + 1; r.next = bizDay(b) + RIVAL.retry; r.pts = (r.pts || 0) + RIVAL.evPts;
    repAdd(b, RIVAL.lose, 'lost to ' + r.place);
    for (const m of b.members || []) moodSet(m, moodOf(m) - 5);
    const line = '🥊 ' + r.place + ' won the showdown ' + (why ? '(' + why + ') ' : '') + '(' + won + ' of ' + all + '). Another chance from day ' + r.next + '.';
    bizLog(b, line);
    bizScene(r.place + ' wins the showdown.', { event: 'see ' + r.owner + ' and ' + r.place + ' win the showdown against ' + b.name, about: 'a bitter evening for the ' + k.whos + ', but they want a rematch' });
    return line;
  }
  // the rival keeps pace (a little faster while you are in crisis)
  function rivalTime(b, days) {
    const r = b.rival;
    if (!r || r.beaten || !days) return;
    const was = rivalLv(r);
    r.pts = Math.round(((r.pts || 0) + days * (b.crisis ? RIVAL.crisisPace : RIVAL.pace) * Math.max(0.5, 1 - STAFF.guard * staffWork(staffOf(b, 'guard')))) * 10) / 10; // 🛡 a guard keeps their hands off your place
    if (rivalLv(r) > was) bizLog(b, '🥊 ' + r.place + ' grows – level ' + rivalLv(r));
  }

  // ─────────────────────────────── 📅 The day's focus ───────────────────────────────
  // Instead of only "a day at work": what you spend the day on. Once a story day; the story tells it, and the money
  // comes in when the day has passed in the story.
  const FOCUS = {
    work: { icon: '🛠', n: 'Work', tip: 'Run the place all day – everyone is glad you are there (mood +), and you train your skill' },
    recruit: { icon: '🤝', n: 'Find people', tip: 'Go around town looking for new members – 1–2 people come by (🤝 Recruit)' },
    train: { icon: '🥋', n: 'Train them', tip: 'Train the members – they grow faster (seniority), a little happier' },
    publicize: { icon: '📣', n: 'Spread the word', tip: 'Talk the place up around town – ⭐ reputation, maybe someone comes by' },
    rest: { icon: '😴', n: 'Rest', tip: 'A day off – your ❤️ HP comes back; the place runs without you' },
    events: { icon: '⚡', n: 'Look for opportunities', tip: 'Go looking for something to happen – an event you play on the 🗺 map comes, grown out of the story: visitors to show around, trouble to deal with, someone who needs you (one at a time)' },
  };
  // 🥋 how strong a student is in a bout: their level and status, how they feel, the training, the facilities
  function fighterPower(b, m, p) {
    const trained = p && (p.steps || []).some((s) => s.train && s.won);
    return lvlOf(b, m) + tierOf(m) * 1.5 + (moodOf(m) - 50) / 20 + (trained ? 2 : 0) + bizFx(b).train * 0.5 + (m.champ ? 1 : 0);
  }
  const fighters = (b, p) => [...(b.members || [])].sort((x, y) => fighterPower(b, y, p) - fighterPower(b, x, p));
  // ⚔️ the bouts: up to three of your best against challengers; the step goes well when at least half win
  function promoBouts(b) {
    const p = b.promo;
    const s = p.steps[p.at];
    const res = [];
    const taken = bizTaken(b, p.foes || []);
    for (const m of fighters(b, p).slice(0, 3)) {
      const foe = bizNewName(b, taken) || 'a challenger';
      p.foes = [...(p.foes || []), foe];
      const pow = fighterPower(b, m, p), foePow = 3 + Math.random() * 5;
      const won = Math.random() < Math.max(0.1, Math.min(0.9, 0.5 + (pow - foePow) / 8));
      res.push({ n: m.n, foe, won: won ? 1 : 0 });
      moodSet(m, moodOf(m) + (won ? 8 : -4));
    }
    const wins = res.filter((r) => r.won).length;
    s.res = res; s.done = 1; s.won = res.length && wins * 2 >= res.length ? 1 : 0;
    bizLog(b, p.icon + ' The bouts: ' + res.map((r) => r.n + (r.won ? ' beat ' : ' lost to ') + r.foe).join(', ') + (s.won ? ' ✅' : ' ❌'));
    p.at++;
    return res;
  }
  // the end: newcomers (walk-ins in 🤝 Recruit), mood, prize money
  function promoFinish(b, why) {
    const p = b.promo;
    if (!p) return '';
    const won = (p.steps || []).filter((s) => s.won).length, all = (p.steps || []).length;
    if (p.id === 'comeback') return crisisFinish(b, won, all, why); // 🔥
    if (p.id === 'showdown') return showdownFinish(b, p, won, all, why); // 🥊
    const def = BIZ_PROMO[p.id];
    const rw = def.reward;
    const n = Math.max(0, Math.round(rw.base + rw.per * won));
    const top = Math.min(repLv(b) >= REP.topLv ? 3 : 2, won === all ? rw.tiers[1] : rw.tiers[0]); // ★★★ newcomers from level 4
    const names = [];
    for (let i = 0; i < n && (b.friends || []).length < 8; i++) {
      const fn = bizNewName(b);
      if (!fn) break;
      const tier = i === 0 ? top : Math.max(1, top - (i % 2));
      b.friends = (b.friends || []).concat({ n: fn, d: 'came after the ' + p.name.toLowerCase(), by: p.name, tier });
      names.push(fn + ' ' + BIZ_TIER[tier].st);
    }
    const mood = Math.round(rw.mood * (all ? won / all : 0)) - (won ? 0 : 5);
    for (const m of b.members || []) moodSet(m, moodOf(m) + mood);
    let gold = 0;
    if (rw.gold && won === all) { gold = rw.gold; const v = S.rpgGet(); S.rpgSet({ ...v, money: v.money + gold }); b.earned = (b.earned || 0) + gold; }
    const line = p.icon + ' ' + p.name + (why ? ' ' + why : ' is over') + ': ' + won + ' of ' + all + ' steps went well' + (names.length ? ' – ' + names.length + ' newcomer' + (names.length > 1 ? 's' : '') + ' want to join (' + names.join(', ') + ')' : ' – nobody new came') +
      (mood ? ', mood ' + (mood > 0 ? '+' : '−') + Math.abs(mood) : '') + (gold ? ', +' + gold + ' 💰 from sponsors' : '');
    bizLog(b, line);
    b.promoDone = (b.promoDone || 0) + 1;
    repAdd(b, REP.promoStep * won + (won === all && all ? REP.promoAll : 0), p.name + ': ' + won + '/' + all);
    if (won === all && all) b.perfect = (b.perfect || 0) + 1;
    b.promo = null;
    if (why !== 'was called off') bizScene('The ' + p.name.toLowerCase() + ' of ' + b.name + ' is over.', { event: 'see how the ' + p.name.toLowerCase() + ' of ' + b.name + ' turned out – ' + won + ' of ' + all + ' steps went well', about: (names.length ? names.length + ' newcomer' + (names.length > 1 ? 's' : '') + ' want to join (' + names.map((x) => x.replace(/\s*★+$/, '')).join(', ') + ')' : 'nobody new came') + (gold ? '; sponsors pay ' + gold + ' gold' : '') }); // 🎬
    return line;
  }
  // a fight step: its quest on the map
  function promoQuest(b) {
    const p = b.promo;
    const s = p && p.steps[p.at];
    if (!s || s.kind !== 'quest' || s.q) return '';
    const q = S.questAdd({ enemy: s.enemy, count: s.count, str: s.str, title: p.name + ': beat the ' + s.enemy + 's', giver: b.name });
    if (!q) return '📜 Three quests are open already – finish one, then come back.';
    s.q = q.id;
    return '';
  }
  // has the fight quest been won (or given up)? → moves on
  function promoCheck(b) {
    const p = b.promo;
    const s = p && p.steps[p.at];
    if (!s || s.kind !== 'quest' || !s.q) return false;
    const q = S.getQuests().find((x) => x.id === s.q);
    if (q && !q.done) return false;
    s.done = 1; s.won = q ? 1 : 0;
    bizLog(b, p.icon + ' ' + p.name + ': ' + (q ? 'the ' + s.enemy + 's are beaten' : 'the fights were given up'));
    p.at++;
    return true;
  }
  const BIZ_ASK = { chance: 0.07, wait: 2, listen: 15, ignore: -8, max: 3,
    glad: ['wants to learn something new from you', 'has an idea for the place', 'wants to thank you', 'brought you a small gift', 'asks about your past'],
    fine: ['has a question about training', 'wants advice about something personal', 'brings some news from town', 'asks if they could bring a friend along one day'],
    low: ['complains about the fee', 'has trouble with another member', 'wonders if this place is right for them', 'feels nobody notices how hard they try'] };
  function moodTarget(b, m) { // where their mood is heading, and the biggest reason against it
    const fx = bizFx(b);
    const lv = b.feeLv === 0 || b.feeLv === 2 ? b.feeLv : 1;
    const parts = [[MOOD.fee[lv], lv === 2 ? 'the fee feels too high' : lv === 0 ? 'the fee is cheap' : ''], [(1 - fx.calm) * MOOD.calm, 'the facilities'],
      [b.unpaid ? MOOD.unpaid : 0, 'the place looks short of money'], [(b.members || []).length > bizCap(b) * 0.85 ? MOOD.crowd : 0, 'it is crowded'], [m.bias || 0, m.bias < 0 ? 'it is their nature to grumble' : ''], [-(lvlOf(b, m) - 1) * SENIOR.mood, 'after so long they expect more'],
      [staffOf(b, 'care') ? STAFF.care * staffWork(staffOf(b, 'care')) : 0, 'the caretaker'], [b.spec === 'community' ? SPEC_FX.mood : 0, ''], [bizAway(b) ? -10 : 0, 'nobody runs the place while you are away']];
    const t = Math.max(5, Math.min(95, MOOD.base + parts.reduce((a, p) => a + p[0], 0)));
    const worst = parts.filter((p) => p[0] < 0 && p[1]).sort((a, c) => a[0] - c[0])[0];
    return { t: Math.round(t), why: worst ? worst[1] : '' };
  }
  const moodAvg = (b) => ((b.members || []).length ? Math.round(b.members.reduce((a, m) => a + moodOf(m), 0) / b.members.length) : 0);
  const moodRec = (b) => { const a = moodAvg(b); return !(b.members || []).length ? 0 : a >= MOOD.happy ? 1 : a < 40 ? -1 : 0; }; // word of mouth
  function moodSet(m, v, why) { m.mood = Math.max(0, Math.min(100, Math.round(v))); if (why) m.why = String(why).slice(0, 60); }
  function bizLog(b, t) { b.log = (b.log || []).concat({ day: bizDay(b), t: String(t).slice(0, 140) }).slice(-30); }
  let bizSyncT = 0;
  function bizSync(b) { // the script needs the name, the kind and who the members are, to read the story for them
    if (!S.scriptAtLeast(3, 51)) return;
    clearTimeout(bizSyncT);
    bizSyncT = setTimeout(() => {
      const k = b ? bizKind(b) : null;
      S.sendCastRequest({ biz: b ? { name: b.name, kind: k.n, who: k.who, whos: k.whos, members: (b.members || []).map((m) => m.n).slice(0, 30), cap: bizCap(b), goal: (() => { const g = storyGoal(b); return g && g.t && !g.ok ? g.t : ''; })() } : null });
    }, 600);
  }
  function bizSet(b) {
    if (b) { repTick(b); repBuilding(b); }
    if (b && b.at) { try { bizPeople(b); } catch (e) { /* the map is busy: next time */ } }
    S.ownSet('biz', b);
    bizSync(b);
    if (repQueue.length) setTimeout(repAnnounce, 3000); // ⭐ a level reached: after what is being told now
    if (b) { const g = storyGoal(b); if (g && !g.t && !goalAsking) setTimeout(repGoalAsk, 400); }
    if (b && !b.rival && !rivalAsking && repLv(b) >= RIVAL.from) setTimeout(rivalAsk, 900); // 🥊 the rival appears at level 2
    if (b && b.crisis && !b.crisis.plan && !crisisAsking) setTimeout(crisisPlanAsk, 700); // 🔥 a (new) plan for the comeback
    for (const fn of [...bizWatch]) { try { fn(); } catch (e) { bizWatch.delete(fn); } }
  }
  // 📖 into the story, told by the AI; false (with a word to you) when the ✍️ Your turn box cannot be reached
  function bizTell(plain, ev, say) {
    if (S.sendLively(plain, 'do', ev)) return true;
    (say || bizSay)('📖 Not written into the story: can\'t find the ✍️ Your turn box – keep the script\'s 🎨 Illustration panel open (the change itself is done).');
    return false;
  }
  function bizSay(msg) { S.tellViewer(msg); if (S.mapUi && S.mapUi.say) S.mapUi.say(msg); }
  // 🪪 Everyone at the business has a name of their own: no two members, staff or newcomers share a first name, nor
  // with the story's characters, the people on the maps, or anyone who was there before. When the first names run out,
  // a family name makes the difference.
  const BIZ_SURNAMES = {
    fantasy: ['Ashdown', 'Brightwater', 'Calloway', 'Dunmore', 'Everhart', 'Fairweather', 'Greaves', 'Holloway', 'Ironwood', 'Kestrel', 'Larkin', 'Marsh', 'Northcott', 'Oakes', 'Pennick', 'Quill', 'Rook', 'Stroud', 'Thorne', 'Underhill', 'Vane', 'Wick', 'Yarrow'],
    modern: ['Alvarez', 'Bennett', 'Carter', 'Dalton', 'Ellis', 'Foster', 'Grant', 'Hayes', 'Irving', 'Jensen', 'Keller', 'Lowe', 'Mercer', 'Novak', 'Ortiz', 'Price', 'Quinn', 'Reyes', 'Sutton', 'Tate', 'Vaughn', 'Wells'],
    japan: ['Arai', 'Fujita', 'Hayashi', 'Ikeda', 'Kaneko', 'Kimura', 'Matsuda', 'Mori', 'Nakano', 'Ogawa', 'Sato', 'Takeda', 'Ueda', 'Watanabe', 'Yamada'],
  };
  const firstName = (n) => String(n || '').trim().toLowerCase().replace(/^(old|young|little|big|lady|lord|sir|dame|master|mistress|mother|father|brother|sister|granny|grandpa|grandma|uncle|aunt|mister|miss|mrs|mr|ms|dr|doctor|captain|elder)\s+/, '').split(/\s+/)[0]; // "Old Haru" is a Haru
  const bizPeopleAll = (b) => [...(b.members || []), ...(b.friends || []), ...(b.staff || [])];
  function bizTaken(b, extra) { // first names in use
    let t;
    try { t = S.mapNamesTaken(); } catch (e) { t = new Set(); }
    for (const y of bizPeopleAll(b)) t.add(firstName(y.n));
    for (const n of [...(b.past || []), ...(extra || [])]) t.add(firstName(n));
    return t;
  }
  function bizNewName(b, taken) {
    taken = taken || bizTaken(b);
    const set = S.mapNameSet(S.mapMeta().theme);
    { // a first name of the story's own kind (fantasy, modern, Japanese) nobody has yet
      const pool = S.MAP_NAMES[set] || S.MAP_NAMES.fantasy;
      const free = [...pool.f, ...pool.m].filter((n) => !taken.has(n.toLowerCase()));
      if (free.length) { const n = free[Math.floor(Math.random() * free.length)]; taken.add(n.toLowerCase()); return n; }
    }
    const firsts = [...(S.MAP_NAMES[set] || S.MAP_NAMES.fantasy).f, ...(S.MAP_NAMES[set] || S.MAP_NAMES.fantasy).m];
    const sur = BIZ_SURNAMES[set] || BIZ_SURNAMES.fantasy;
    const full = new Set([...bizPeopleAll(b).map((y) => y.n), ...(b.past || [])].map((x) => String(x).toLowerCase()));
    const here = new Set(bizPeopleAll(b).map((y) => firstName(y.n))); // a first name nobody at the business has right now
    for (let i = 0; i < 300; i++) {
      const f = firsts[Math.floor(Math.random() * firsts.length)];
      if (i < 200 && here.has(f.toLowerCase())) continue;
      const n = f + ' ' + sur[Math.floor(Math.random() * sur.length)];
      if (!full.has(n.toLowerCase()) && !taken.has(n.toLowerCase())) { taken.add(n.toLowerCase()); here.add(f.toLowerCase()); return n; }
    }
    return '';
  }
  // is that first name someone at the business already (or a newcomer waiting)?
  function bizJoin(b, n, about, how, tier) { // → the new member, or null (already in, or no room)
    const name = String(n || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!name || [...(b.members || []), ...(b.staff || [])].some((m) => firstName(m.n) === firstName(name))) return null; // already there (same name, same person)
    if ((b.members || []).length >= bizCap(b)) { bizLog(b, '🚪 ' + name + ' wanted to join, but there is no room – 🔨 grow the place'); return null; }
    const k = bizKind(b);
    const m = { n: name, d: String(about || '').slice(0, 80), fee: Math.max(1, k.fee + Math.round(Math.random() * 2 - 1)), since: bizDay(b), risk: 0, mood: MOOD.start, bias: Math.round(Math.random() * 20 - 10), tier: Math.max(1, Math.min(3, tier || 2)), lvl: 1 };
    b.friends = (b.friends || []).filter((f) => f.n.toLowerCase() !== name.toLowerCase());
    b.members = (b.members || []).concat(m);
    bizLog(b, '🤝 ' + name + ' (' + BIZ_TIER[m.tier].st + ' ' + BIZ_TIER[m.tier].n.toLowerCase() + ') joined as a ' + k.who + (how ? ' (' + how + ')' : '') + ': +' + memberFee(b, m) + ' 💰 a day');
    repAdd(b, m.tier === 3 ? REP.joinTop : REP.join, name + ' joined');
    return m;
  }
  function bizLeave(b, n, why) {
    let i = (b.members || []).findIndex((m) => m.n.toLowerCase() === String(n).toLowerCase());
    if (i < 0) { const same = (b.members || []).filter((m) => firstName(m.n) === firstName(n)); if (same.length === 1) i = b.members.indexOf(same[0]); }
    if (i < 0) return null;
    const m = b.members[i];
    b.members = b.members.filter((_, j) => j !== i);
    b.past = [...(b.past || []), m.n].slice(-60); // their name stays theirs
    bizLog(b, '👋 ' + m.n + ' left' + (why ? ' – ' + why : ''));
    const qs = S.getQuests();
    if (qs.some((q) => q.biz && !q.done && q.who === m.n)) S.setQuests(qs.filter((q) => !(q.biz && !q.done && q.who === m.n)));
    return m;
  }
  // ⏳ Time passed in the story: the day's income for every whole day, unhappy members, and what the story itself said.
  function bizTime(days, from, ev) {
    const b = bizGet();
    if (!b) return '';
    const parts = [];
    days = Math.max(0, Math.min(BIZ.maxDays, Number(days) || 0));
    // 💬 the members whose talk you missed leave; those you talked to are content again
    const qs = S.getQuests();
    for (const m of [...(b.members || [])]) {
      if (!m.risk) continue;
      const q = qs.filter((x) => x.biz && x.who === m.n && (!x.done || x.done >= (m.riskAt || 0))).sort((x, y) => y.at - x.at)[0]; // their talk quest (an open one, or one done since they grew unhappy)
      if (q && q.done) { m.risk = 0; moodSet(m, moodOf(m) + MOOD.quest); bizLog(b, '💬 You talked with ' + m.n + ' – ' + moodFace(m.mood) + ' they stay'); continue; }
      if (moodOf(m) >= MOOD.unhappy) { m.risk = 0; continue; } // they got over it
      if (bizDay(b) + days > m.risk) {
        bizLeave(b, m.n, 'nobody talked with them in time'); repAdd(b, REP.leave, m.n + ' left unhappy'); parts.push('👋 ' + m.n + ' left');
        if (tierOf(m) === 3) bizScene(m.n + ' leaves ' + b.name + '.', { event: 'see ' + m.n + ', the most prized ' + bizKind(b).who + ' of ' + b.name + ', leave for good', about: 'nobody talked with them in time – ' + (m.why || 'they felt overlooked') }); // 🎬
      }
    }
    if (days > 0) {
      const dl = bizDaily(b);
      const money0 = (b.carry || 0) + dl.net * days;
      const whole = money0 >= 0 ? Math.floor(money0) : Math.ceil(money0);
      b.carry = Math.round((money0 - whole) * 100) / 100;
      const v = S.rpgGet();
      let pay = whole;
      if (v.money + pay < 0) { // the till cannot pay the upkeep
        pay = -v.money;
        b.unpaid = (b.unpaid || 0) + 1;
        bizLog(b, '⚠️ Not enough money for the upkeep – the members notice');
        repAdd(b, REP.unpaid, 'the till ran dry');
      } else b.unpaid = 0;
      if (pay) S.rpgSet({ ...v, money: v.money + pay });
      b.day = (b.day || 0) + days;
      b.earned = (b.earned || 0) + pay;
      const span = days >= 1 ? (Math.round(days * 10) / 10) + ' day' + (days >= 2 ? 's' : '') : Math.round(days * 24) + ' hour' + (Math.round(days * 24) === 1 ? '' : 's');
      bizLog(b, '⏳ ' + span + (from ? ' (' + from + ')' : '') + ': ' + (pay >= 0 ? '+' : '−') + Math.abs(pay) + ' 💰');
      parts.push('⏳ ' + span + ' passed: ' + (pay >= 0 ? '+' : '−') + Math.abs(pay) + ' 💰');
      // 😊 every mood moves toward what the place gives them; now and then a bad day
      for (const m of b.members || []) {
        const tg = moodTarget(b, m);
        const was = moodOf(m);
        let mood = was + (tg.t - was) * (1 - Math.pow(1 - MOOD.pace, days));
        let why = tg.t < was ? tg.why : '';
        if (Math.random() < 1 - Math.pow(1 - MOOD.dip * (1 + SENIOR.dip * (lvlOf(b, m) - 1)) * Math.max(0.4, 1 - STAFF.guardDip * staffWork(staffOf(b, 'guard'))), days)) { mood -= MOOD.dipBy; why = MOOD_DIPS[Math.floor(Math.random() * MOOD_DIPS.length)]; }
        moodSet(m, mood, why || m.why);
        if (m.mood >= MOOD.happy) m.why = '';
        const L = lvlOf(b, m); // 📈 seniority
        if (L > (m.lvl || 1)) { m.lvl = L; bizLog(b, '📈 ' + m.n + ' is level ' + L + ' – pays more (+' + Math.round(SENIOR.pay * 100 * (L - 1)) + '%), expects more'); parts.push('📈 ' + m.n + ' Lv ' + L); }
      }
      { // ⭐ days with the members happy make the name
        const avg = (b.members || []).length ? moodAvg(b) : 0;
        const rate = (!(b.members || []).length ? 0 : avg >= 60 ? REP.day.good : avg >= MOOD.unhappy ? REP.day.fair : 0) + (b.branches || []).length * BRANCH.rep; // 🏬 each branch spreads the name
        if (rate) repAdd(b, rate * days, days >= 1 ? (avg >= 60 ? 'good days' : 'quiet days') : '');
      }
      rivalTime(b, days); // 🥊
      { // 🔥 a crisis begins – or passes by itself
        const has = (b.members || []).length;
        const avg = has ? moodAvg(b) : 100;
        b.lowDays = has && avg < CRISIS.lowMood ? (b.lowDays || 0) + days : 0;
        if (!b.crisis && (b.unpaid || b.lowDays >= CRISIS.lowDays)) crisisStart(b, b.unpaid ? 'money' : 'mood', parts);
        else if (b.crisis && !(b.promo && b.promo.id === 'comeback')) {
          b.okDays = !b.unpaid && avg >= CRISIS.okMood ? (b.okDays || 0) + days : 0;
          if (b.okDays >= CRISIS.lowDays) { crisisEnd(b, 'it passed'); parts.push('🌤 the crisis passed'); }
        }
      }
      // 👔 the staff: moods, quitting, the crier's new people
      for (const st of [...(b.staff || [])]) {
        const was = typeof st.mood === 'number' ? st.mood : 70;
        let md = was + (staffTarget(b, st) - was) * (1 - Math.pow(1 - MOOD.pace, days));
        if (Math.random() < 1 - Math.pow(1 - 0.03, days)) md -= 12;
        st.mood = Math.max(0, Math.min(100, Math.round(md)));
        if (st.mood < STAFF.quit) {
          b.staff = b.staff.filter((x) => x !== st);
          b.past = [...(b.past || []), st.n].slice(-60);
          b.asks = (b.asks || []).filter((a) => a.n !== st.n);
          bizLog(b, '👋 ' + st.n + ', the ' + staffName(b, st.role).toLowerCase() + ', quit'); parts.push('👋 ' + st.n + ' quit');
          bizScene(st.n + ' quits.', { event: 'see ' + st.n + ', the ' + staffName(b, st.role).toLowerCase() + ' of ' + b.name + ', quit', about: 'unhappy – ' + (st.trait === 'ambitious' ? 'no raise came' : 'it had been building for a while') + '; how they leave, and who is left' }); // 🎬
        } else if (st.mood < STAFF.low && !(b.asks || []).some((a) => a.n === st.n) && (b.asks || []).length < BIZ_ASK.max) {
          const topic = st.trait === 'ambitious' ? 'asks for a raise' : 'is thinking of leaving';
          b.asks = (b.asks || []).concat({ n: st.n, topic, until: bizDay(b) + BIZ_ASK.wait, low: 1, staff: 1 });
          bizLog(b, '💬 ' + st.n + ', the ' + staffName(b, st.role).toLowerCase() + ', ' + topic); parts.push('💬 ' + st.n + ' ' + topic);
        }
      }
      { const cr = staffOf(b, 'crier');
        if (cr && (b.friends || []).length < 3 && Math.random() < 1 - Math.pow(1 - STAFF.crier * staffWork(cr), days)) {
          const fn = bizNewName(b);
          if (fn) { const tr = Math.random() < 0.6 ? 1 : 2; b.friends = (b.friends || []).concat({ n: fn, d: 'heard ' + cr.n + ' the crier', by: cr.n, tier: tr }); bizLog(b, '📣 ' + cr.n + '\'s calling brought ' + fn + ' – 🤝 Recruit'); parts.push('📣 ' + fn + ' came by'); }
        } }
      if (bizAway(b) && !b.awayTold) { b.awayTold = 1; bizLog(b, '⚠️ Nobody has run ' + b.name + ' for days – half the income; the ' + bizKind(b).whos + ' feel it. 📅 Plan the day → 🛠 Work, or hire ' + aAn(staffName(b, 'boss').toLowerCase())); parts.push('⚠️ nobody runs it'); }
      // 🎉 a promotion: its fight step, and its last day
      if (b.promo) {
        promoCheck(b);
        if (b.promo && b.promo.at >= b.promo.steps.length) parts.push(promoFinish(b));
        else if (b.promo && bizDay(b) > b.promo.until) { const qid = (b.promo.steps[b.promo.at] || {}).q; if (qid) S.setQuests(S.getQuests().filter((q) => q.id !== qid)); parts.push(promoFinish(b, 'ran out of time')); }
      }
      // ⚡ an event: left alone too long, it answers itself; now and then a new one
      if (b.event && bizDay(b) > b.event.until) {
        const ig = (b.event.choices || []).find((c) => c.kind === 'ignore');
        const t = bizEventApply(b, ig ? ig.win : { mood: -6 }, b.event.title, 'nobody answered');
        parts.push('⚡ ' + b.event.title + ': left alone' + (t ? ' (' + t + ')' : ''));
        b.event = null;
      }
      // 🗺 a map event: its quest done on the map, or its time up
      if (qevOpen(b)) { const t = qevCheck(b) || (bizDay(b) > b.quest.until ? qevFinish(b, 'time ran out') : ''); if (t) parts.push(t); }
      if (!b.event && !qevOpen(b) && !bizEventBusy && !qevBusy && Math.random() < 1 - Math.pow(1 - BIZ_EVENT.chance, days)) setTimeout(() => (Math.random() < (S.qevShare ?? QEV.share) ? qevAsk() : bizEventAsk()), 300); // S.qevShare: tests pick the kind
      // 💬 who comes up to you: an approach waits a couple of days – ignored, it stings
      b.asks = (b.asks || []).filter((a) => {
        const m = (b.members || []).find((y) => y.n === a.n) || (b.staff || []).find((y) => y.n === a.n);
        if (!m) return false;
        if (bizDay(b) <= a.until) return true;
        moodSet(m, moodOf(m) + BIZ_ASK.ignore); bizLog(b, '😞 ' + m.n + ' gave up waiting to talk with you'); return false;
      });
      for (const m of b.members || []) {
        if (b.asks.length >= BIZ_ASK.max || b.asks.some((a) => a.n === m.n)) continue;
        if (Math.random() >= 1 - Math.pow(1 - BIZ_ASK.chance, days)) continue;
        const md = moodOf(m);
        const pool = md >= MOOD.happy ? BIZ_ASK.glad : md < 50 ? BIZ_ASK.low : BIZ_ASK.fine;
        const topic = pool[Math.floor(Math.random() * pool.length)].replace('the place', b.name);
        b.asks.push({ n: m.n, topic, until: bizDay(b) + BIZ_ASK.wait, low: md < 50 ? 1 : 0 });
        bizLog(b, '💬 ' + m.n + ' comes up to you – ' + topic);
        parts.push('💬 ' + m.n + ' wants to talk');
      }
    }
    // 📖 what the story itself told
    if (ev) for (const x of ev.mood || []) {
      const m = (b.members || []).find((y) => y.n.toLowerCase() === String(x.n).toLowerCase() || y.n.toLowerCase().split(' ')[0] === String(x.n).toLowerCase().split(' ')[0]);
      if (!m) continue;
      moodSet(m, moodOf(m) + (x.v > 0 ? 1 : -1) * MOOD.story, x.v < 0 ? x.why : '');
      bizLog(b, (x.v > 0 ? '😊 ' : '😞 ') + m.n + (x.v > 0 ? ' is pleased' : ' is upset') + (x.why ? ' – ' + x.why : '') + ' (in the story)');
      parts.push(moodFace(m.mood) + ' ' + m.n + (x.v > 0 ? ' pleased' : ' upset'));
    }
    if (days > 0 || (ev && (ev.mood || []).length)) {
      // 😟 unhappy: they want a talk – a 💬 quest; 😄 delighted: now and then they bring a friend (one at a time)
      let friended = false;
      for (const m of b.members || []) {
        if (moodOf(m) < MOOD.unhappy && !m.risk) {
          m.risk = bizDay(b) + BIZ.talkDays; m.riskAt = Date.now();
          const why = m.why || moodTarget(b, m).why || 'they feel overlooked';
          bizLog(b, '😟 ' + m.n + ' is unhappy – ' + why + '. Talk to them within ' + BIZ.talkDays + ' days');
          const q = S.questAdd({ kind: 'talk', who: m.n, title: 'Talk to ' + m.n + ' (' + why + ')', giver: b.name });
          if (q) { const all = S.getQuests(); const mine = all.find((x) => x.id === q.id); if (mine) { mine.biz = 1; S.setQuests(all); } }
          parts.push('😟 ' + m.n + ' is unhappy');
        }
        if (days > 0 && moodOf(m) >= MOOD.glad && (b.friends || []).length < 3 && Math.random() < 1 - Math.pow(1 - MOOD.friend, days)) {
          const fn = friended ? '' : bizNewName(b);
          if (fn && !friended) {
            friended = true;
            b.friends = (b.friends || []).concat({ n: fn, d: 'a friend of ' + m.n, by: m.n });
            bizLog(b, '👋 ' + m.n + ' told a friend about ' + b.name + ': ' + fn + ' wants to come by – 🤝 Recruit');
            parts.push('👋 ' + m.n + ' brought a friend');
          }
        }
      }
    }
    if (ev && ev.goal) { const g = storyGoal(b); if (g && g.t && !g.ok) { g.ok = 1; bizLog(b, '🎯 Goal reached in the story: ' + g.t); parts.push('🎯 goal reached: ' + g.t); } }
    if (ev) {
      for (const j of ev.join || []) { const m = bizJoin(b, j.n, j.d, 'in the story'); if (m) { parts.push('🤝 ' + m.n + ' joined'); b.lorePend = (b.lorePend || []).filter((x) => x.n !== m.n).concat({ n: m.n, d: (j.d ? j.d + '; ' : '') + 'a ' + bizKind(b).who + ' at ' + b.name }).slice(-6); } }
      for (const n of ev.leave || []) { const m = bizLeave(b, n, 'in the story'); if (m) parts.push('👋 ' + m.n + ' left'); }
      for (const x of ev.money || []) {
        const val = Math.max(-200, Math.min(200, Math.round(Number(x.v) || 0)));
        if (!val) continue;
        const v = S.rpgGet();
        const pay = Math.max(-v.money, val);
        S.rpgSet({ ...v, money: v.money + pay });
        b.earned = (b.earned || 0) + pay;
        bizLog(b, (pay >= 0 ? '💰 +' : '💸 −') + Math.abs(pay) + (x.why ? ' – ' + x.why : '') + ' (in the story)');
        parts.push((pay >= 0 ? '💰 +' : '💸 −') + Math.abs(pay) + (x.why ? ' (' + x.why + ')' : ''));
      }
    }
    bizSet(b);
    return parts.length ? bizKind(b).icon + ' ' + b.name + ': ' + parts.join(' · ') : '';
  }
  // 📖 the script's clock: what it read from the story, once each
  function bizClockWatch(cd) {
    const q = Array.isArray(cd.bq) ? cd.bq : [];
    if (!q.length) return;
    const b = bizGet();
    const seen = new Set((b && b.seen) || []);
    const done = [];
    for (const e of q) {
      if (!e || !e.id) continue;
      done.push(e.id);
      if (seen.has(e.id) || !b) continue;
      const msg = bizTime(e.days, 'read from the story', e);
      const now = bizGet();
      if (now) { now.seen = [...(now.seen || []), e.id].slice(-40); S.ownSet('biz', now); }
      if (msg) bizSay(msg);
    }
    if (done.length) S.sendCastRequest({ bizack: { ids: done } });
  }
  setInterval(() => {
    try { const cd = S.readCastData(); if (cd) bizClockWatch(cd); } catch (e) { /* next time */ }
    try { // 🎉 the promotion's fight quest won on the map → on to the next step
      const b = bizGet();
      if (b && b.promo && promoCheck(b)) {
        const msg = b.promo.at >= b.promo.steps.length ? promoFinish(b) : b.promo.icon + ' ' + b.promo.name + ': next – ' + b.promo.steps[b.promo.at].n + ' (🏯 business card).';
        bizSet(b); bizSay(msg);
      }
    } catch (e) { /* next time */ }
  }, 2500);

  // 📚 A new member: offer to add them to the Lorebook (the Lorebook Builder writes the entry from a few words).
  // Asks the script first whether they have an entry already; then a small card on the map.
  function bizLoreOffer(host, name, desc) {
    if (!S.scriptAtLeast(3, 54)) return;
    const id = 'c' + Date.now().toString(36);
    const show = () => {
      const d = host.d;
      const old = host.parent.querySelector('.nai-il-bizlore');
      if (old) old.remove();
      const box = d.createElement('div');
      box.className = 'nai-il-map-fight nai-il-gear nai-il-bizlore';
      for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup']) box.addEventListener(ev, (e) => e.stopPropagation());
      const h = d.createElement('b');
      h.textContent = '📚 Add ' + name + ' to the Lorebook?';
      const t = d.createElement('div');
      t.className = 'log';
      t.textContent = 'A few words about them – the Lorebook Builder writes the entry (personality, appearance) from it, so the story keeps them in mind.';
      const inp = d.createElement('textarea');
      inp.rows = 3;
      inp.value = desc || '';
      inp.style.cssText = 'width:100%;box-sizing:border-box;margin:6px 0;padding:6px 8px;border-radius:8px;border:1px solid rgba(255,255,255,.3);background:#0b0d14;color:#fff;font:13px sans-serif';
      const drop = (keep) => { const b = bizGet(); if (b) { b.lorePend = (b.lorePend || []).filter((x) => x.n !== name); if (keep) b.lorePend.push({ n: name, d: inp.value.trim() || desc || '' }); S.ownSet('biz', b); for (const fn of [...bizWatch]) { try { fn(); } catch (e) { bizWatch.delete(fn); } } } box.remove(); };
      const go = S.fightBtn(d, '📚 Create entry', 'The Lorebook Builder writes the entry from these words', () => {
        if (!S.sendCastRequest({ lore: { type: 'character', name, desc: inp.value.trim().slice(0, 400), update: false } })) { host.say('📚 Not sent: ' + S.CAST_MISSING); return; }
        drop(false);
        host.say('📚 Sent – the Lorebook Builder is writing the entry for ' + name + '.');
      });
      go.className = 'rps';
      const row = d.createElement('div');
      row.className = 'row';
      row.append(go, S.fightBtn(d, 'Later', 'Keep it for later – it waits in the business card', () => drop(true)), S.fightBtn(d, 'No', 'No entry for ' + name, () => drop(false)));
      box.append(h, t, inp, row);
      host.parent.appendChild(box);
      setTimeout(() => inp.focus(), 50);
    };
    if (!S.sendCastRequest({ lorecheck: { id, name } })) { show(); return; }
    let n = 0;
    const timer = setInterval(() => {
      const a = S.readMapAnswer(id);
      if (!a && ++n < 16) return;
      clearInterval(timer);
      if (a && a.has) { const b = bizGet(); if (b && (b.lorePend || []).some((x) => x.n === name)) { b.lorePend = b.lorePend.filter((x) => x.n !== name); S.ownSet('biz', b); } host.say('📚 ' + name + ' is already in the Lorebook.'); return; }
      show();
    }, 250);
  }
  // The 🏯 card. host = { d, parent, say, tryHost(q), people() }
  function openBizCard(host) {
    const d = host.d;
    if (S.gearBox) { const same = S.gearBox.parent === host.parent && S.gearBox.kind === 'biz'; S.gearBox.el.remove(); S.gearBox = null; if (same) return; }
    const box = d.createElement('div');
    box.className = 'nai-il-map-fight nai-il-gear nai-il-biz';
    for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup']) box.addEventListener(ev, (e) => e.stopPropagation());
    const win = d.defaultView || window;
    let view = 'main', cands = null, asking = '', err = '', pickKind = 'dojo', idea = null, who = null, ownIdea = { n: '', d: '', fx: null }, hireRole = '', hireCands = null;
    const close = () => { box.remove(); S.gearBox = null; bizWatch.delete(onBiz); };
    const ask = (req, id, got) => { // one request to the script, the answer to got(ans)
      if (!S.sendCastRequest(req)) { asking = ''; err = 'keep the script\'s 🎨 Illustration panel open'; paint(); return; }
      let n = 0;
      const wait = () => {
        if (!box.isConnected) return;
        const ans = S.readMapAnswer(id);
        if (ans && ans.ok) { asking = ''; got(ans); paint(); return; }
        if ((ans && ans.err) || ++n > 60) { asking = ''; err = (ans && ans.err) || 'the AI did not answer'; paint(); return; }
        win.setTimeout(wait, 1000);
      };
      win.setTimeout(wait, 1500);
    };
    const row = (...els) => { const r = d.createElement('div'); r.className = 'row'; r.append(...els); return r; };
    const line = (text, cls) => { const s = d.createElement('div'); s.className = cls || 'log'; s.textContent = text; return s; };
    // 📅 the day's focus: its effect now, and the story tells the day (the money comes when the story passes it)
    const dayFocus = (id) => {
      const b = bizGet();
      if (!b || b.focusDay === bizDay(b) || !FOCUS[id]) return;
      const k = bizKind(b);
      const names = (b.members || []).map((m) => m.n);
      const v = S.rpgGet();
      b.focusDay = bizDay(b); b.focus = id;
      let event = '', about = '', say = '';
      if (id !== 'rest') { b.awayTold = 0; if (b.workDay !== bizDay(b)) b.workDay = bizDay(b); }
      if (id === 'work') {
        for (const m of b.members || []) moodSet(m, moodOf(m) + MOOD.work);
        S.rpgSet(S.statAdd(v, k.stat, 3 + bizFx(b).train).v);
        const days = BIZ_DAY[b.kind] || ['an ordinary busy day', 'a visitor asks questions about the place', 'one of the ' + k.whos + ' shows real promise', 'something breaks and has to be mended', 'more people than usual show up'];
        event = 'spend a whole day, from morning to evening, running ' + b.name + ' (a ' + k.n.toLowerCase() + ')';
        about = (names.length ? 'with ' + names.slice(0, 6).join(', ') : 'no ' + k.whos + ' yet') + '; ' + days[Math.floor(Math.random() * days.length)];
        say = '🛠 A day at work';
      } else if (id === 'recruit') {
        const n = 1 + (Math.random() < 0.4 + 0.03 * (v.cha || 0) ? 1 : 0);
        const got = [];
        for (let i = 0; i < n && (b.friends || []).length < 8; i++) {
          const fn = bizNewName(b); if (!fn) break;
          const tier = repLv(b) >= REP.topLv && Math.random() < (b.spec === 'prestige' ? SPEC_FX.top : 0.2) ? 3 : Math.random() < 0.5 ? 2 : 1;
          b.friends = (b.friends || []).concat({ n: fn, d: 'met you around town', by: 'you', tier }); got.push(fn);
        }
        bizLog(b, '🤝 A day finding people: ' + (got.join(', ') || 'nobody') + ' – 🤝 Recruit');
        event = 'spend the day around town looking for new ' + k.whos + ' for ' + b.name;
        about = got.length ? 'meeting ' + got.join(' and ') + ', who might come by' : 'nobody bites today';
        say = '🤝 ' + (got.length ? got.join(', ') + ' will come by – 🤝 Recruit' : 'Nobody today');
      } else if (id === 'train') {
        for (const m of b.members || []) { m.since = (m.since || 1) - 2; moodSet(m, moodOf(m) + 4); } // 📈 two days' seniority
        S.rpgSet(S.statAdd(v, k.stat, 2).v);
        bizLog(b, '🥋 A day of training: everyone grows faster');
        event = 'spend the day training the ' + k.whos + ' of ' + b.name + ' hard';
        about = (names.length ? names.slice(0, 6).join(', ') : 'nobody yet') + ' – who struggles, who shines';
        say = '🥋 Training day – everyone grows faster';
      } else if (id === 'publicize') {
        const gain = 2 + Math.floor((v.cha || 0) / 4);
        repAdd(b, gain, 'word around town');
        let who = '';
        if (Math.random() < 0.35 && (b.friends || []).length < 8) { who = bizNewName(b) || ''; if (who) b.friends = (b.friends || []).concat({ n: who, d: 'heard about ' + b.name, by: 'you', tier: 1 }); }
        bizLog(b, '📣 A day spreading the word: ⭐ +' + gain + (who ? ', ' + who + ' wants to come by' : ''));
        event = 'spend the day talking up ' + b.name + ' around town';
        about = 'the market, the square, anyone who listens' + (b.rival && !b.rival.beaten ? '; ' + b.rival.place + ' is the talk of the town too' : '') + (who ? '; ' + who + ' is curious' : '');
        say = '📣 ⭐ +' + gain + ' reputation' + (who ? ' – ' + who + ' will come by' : '');
      } else if (id === 'events') { // ⚡ an event on the map, now
        if (b.event || qevOpen(b)) return;
        bizLog(b, '⚡ A day looking for opportunities');
        event = 'spend the day around ' + b.name + ' and town looking for an opportunity – a deal, a chance, trouble worth taking on';
        about = 'keep eyes and ears open' + (b.rival && !b.rival.beaten ? '; ' + b.rival.place + ' is up to something too' : '');
        say = '⚡ Something is coming – watch the 🗺 map and the business card';
        setTimeout(() => qevAsk(true), 300);
      } else if (id === 'rest') {
        const hp = S.heroHp(v);
        S.rpgSet({ ...v, hp });
        bizLog(b, '😴 A day off');
        event = 'take a day off from ' + b.name + ' and rest';
        about = 'a slow, quiet day; ' + (staffOf(b, 'boss') ? staffOf(b, 'boss').n + ' runs the place' : 'the place runs itself for a day');
        say = '😴 A day off – ❤️ ' + hp + '/' + hp;
      }
      bizSet(b);
      close();
      if (!S.scriptAtLeast(3, 51)) { const msg = bizTime(1, 'a day'); if (msg) host.say(msg); }
      if (bizTell('You spend the day ' + (id === 'rest' ? 'resting' : 'on ' + b.name) + '.', { event, about }, host.say)) host.say(say + ' – the story tells it; the money comes in when the day has passed in the story.');
    };
    const placeName = (b) => { if (!b.at) return ''; const rec = S.mapStore().list.find((r) => r.id === b.at.map); const t = rec && (rec.tiles || []).find((x) => x.id === b.at.tile); return t ? t.n : b.at.n || ''; };
    const paint = () => {
      box.textContent = '';
      const b = bizGet();
      const h = d.createElement('b');
      // ── no business yet: open one
      if (!b) {
        h.textContent = '🏯 Open a business';
        box.append(h, line('Own a dojo, a shop, a tavern… Each member pays a little every day; the place costs its upkeep. Time passes as the story tells it – the script reads "the next morning", "three days later" – and the day\'s money comes in. Recruit with your stats; the AI tells how it goes.' +
          (asking ? '  ✨ The AI is reading the story…' : err ? '  ⚠️ ' + err : '')));
        const kinds = d.createElement('div');
        kinds.className = 'kinds';
        for (const id of Object.keys(BIZ_KINDS)) {
          const k = BIZ_KINDS[id];
          const kb = S.fightBtn(d, k.icon + ' ' + k.n, k.whos + ' pay about ' + k.fee + ' 💰 a day each; upkeep ' + k.upkeep + ' 💰 a day', () => { pickKind = id; if (idea) idea.kind = id; paint(); });
          if (pickKind === id) kb.className = 'on';
          kinds.appendChild(kb);
        }
        box.appendChild(kinds);
        const nm = d.createElement('input');
        nm.placeholder = 'Its name, e.g. Blue Lotus Dojo';
        nm.value = idea ? idea.name : '';
        nm.style.cssText = 'width:100%;box-sizing:border-box;margin:6px 0;padding:6px 8px;border-radius:8px;border:1px solid rgba(255,255,255,.3);background:#0b0d14;color:#fff';
        box.appendChild(nm);
        if (idea && idea.why) box.appendChild(line('✨ ' + idea.why));
        const open = (tell) => {
          const name = nm.value.trim().slice(0, 40);
          if (name.length < 2) { err = 'give it a name'; paint(); return; }
          const nb = { name, kind: pickKind, size: 1, feeLv: 1, day: 0, members: [], log: [], fac: [], carry: 0, earned: 0, at: null, rlv: 1, rep: 0 };
          repGoals(nb);
          bizBuild(nb); // 🏯 its own place on the town map, with a map inside
          if (idea && idea.kind === pickKind) { if (idea.who) nb.who = idea.who; if (idea.whos) nb.whos = idea.whos; }
          if (pickKind === 'other' && idea && idea.kindName) nb.kindName = idea.kindName;
          bizLog(nb, bizKind(nb).icon + ' ' + name + ' opens' + (nb.at ? ' at ' + nb.at.n : ''));
          for (const m of (idea && idea.members) || []) bizJoin(nb, m.n, m.d, 'already in the story');
          bizSet(nb);
          host.say(bizKind(nb).icon + ' ' + name + ' is yours – its building is on the map (drag it where it belongs; 🚪 Go inside for its rooms). Recruit ' + bizKind(nb).whos + ' – each pays every day the story lets pass.');
          if (tell) bizTell('You open ' + name + '.', { event: 'open ' + name + ', a ' + bizKind(nb).n.toLowerCase() + ' of their own, a building of its own in town', about: 'the first day: getting the place ready, hoping for the first ' + bizKind(nb).whos }, host.say);
          paint();
        };
        box.appendChild(row(
          ...(S.scriptAtLeast(3, 51) && !asking ? [S.fightBtn(d, '✨ From the story', 'The AI reads the story and the Lorebook: if the protagonist already has a business, its name, kind and the members the story names', () => {
            asking = 'idea'; err = ''; paint();
            const id = 'bi' + Date.now().toString(36);
            ask({ bizidea: { id, kinds: Object.keys(BIZ_KINDS) } }, id, (a) => { idea = a; if (BIZ_KINDS[a.kind]) pickKind = a.kind; });
          })] : []),
          S.fightBtn(d, '🏯 Open it', 'Start it now: its building appears on the map (nothing is written in the story)', () => open(false)),
          S.fightBtn(d, '📖 Open it in the story', 'Start it, and the AI tells the opening day as the next lines of the story', () => open(true)),
          S.fightBtn(d, 'Close', '', close)));
        return;
      }
      if (!b.rlv) { repInit(b); S.ownSet('biz', b); bizSync(b); } // ⭐ an older business: the level it earned already
      repBuilding(b); // the building on the map dressed for its level
      { const sg = storyGoal(b); if (sg && !sg.t && !goalAsking) win.setTimeout(repGoalAsk, 300); } // ✨ its story goal, when it has none yet
      if (!b.rival && !rivalAsking && repLv(b) >= RIVAL.from) win.setTimeout(rivalAsk, 500); // 🥊 its rival, from level 2
      if (b.crisis && !b.crisis.plan && !crisisAsking) win.setTimeout(crisisPlanAsk, 500); // 🔥 a plan for the comeback
      if (!bizPlaceOk(b)) { bizBuild(b); S.ownSet('biz', b); bizSync(b); host.say(bizKind(b).icon + ' ' + b.name + ' has its building on the map now.'); win.setTimeout(() => { const nb = bizGet(); if (nb) bizSet(nb); }, 0); } // an older business, or its place was deleted
      const k = bizKind(b);
      const dl = bizDaily(b);
      const cap = bizCap(b);
      const fx = bizFx(b);
      // ── 🤝 recruiting: who, then how
      if (view === 'recruit') {
        h.textContent = '🤝 Recruit ' + k.whos;
        box.append(h);
        const v = S.rpgGet();
        const feeLv = BIZ.fees[b.feeLv === 0 || b.feeLv === 2 ? b.feeLv : 1];
        if (who) {
          box.appendChild(line('Win over ' + who.n + (who.d ? ' (' + who.d + ')' : '') + ' – ' + BIZ_TIER[who.tier || 2].st + ' ' + BIZ_TIER[who.tier || 2].n.toLowerCase() + ', would pay about ' + Math.round(k.fee * BIZ_TIER[who.tier || 2].pay * 10) / 10 + ' 💰 a day. Pick how – 🎲 d20 + that stat against ' + ['an easy', 'a medium', 'a hard'][who.diff - 1] + ' ' + S.RPG.dice.task(who.diff) + (feeLv.d ? ' (' + feeLv.n.toLowerCase() + ' fees: ' + (feeLv.d > 0 ? 'harder' : 'easier') + ')' : '') + '. Win or lose, the story tells it.'));
          const extra = fx.rec ? [['🏗 ' + (b.fac || []).filter((f) => f.fx && f.fx.rec).map((f) => f.n).join(', '), fx.rec]] : [];
          if (moodRec(b)) extra.push([moodFace(moodAvg(b)) + ' word of mouth', moodRec(b)]);
          for (const s of S.STATS) {
            const bonus = S.diceBonus(v, s.k, extra).total;
            const ch = Math.round(S.diceChance(bonus, S.RPG.dice.task(who.diff)) * 100);
            const act = s.k === k.stat ? 'win ' + who.n + ' over ' + k.show + ', so they join ' + b.name + ' as a ' + k.who : BIZ_APPROACH[s.k](who.n, b, k);
            const sb = S.fightBtn(d, s.icon + ' ' + act.charAt(0).toUpperCase() + act.slice(1) + '  ·  ' + ch + '%', s.n + ' ' + v[s.k] + ' (bonus ' + bonus + ')', () => {
              const target = { ...who };
              close();
              const th = host.tryHost(target.q || null);
              const done0 = th.done, closed0 = th.closed;
              let counted = false;
              const result = (f) => { // the result counts whether it is told in the story or not
                if (counted || !f || !f.over) return;
                counted = true;
                const nb = bizGet();
                if (!nb) return;
                if (f.won) { const m = bizJoin(nb, target.n, target.d, s.icon + ' ' + s.n, target.tier); bizSet(nb); if (m) { host.say('🤝 ' + m.n + ' joins ' + nb.name + ' (' + BIZ_TIER[m.tier].st + '): +' + memberFee(nb, m) + ' 💰 a day.'); bizLoreOffer(host, m.n, (target.d ? target.d + '; ' : '') + 'a ' + bizKind(nb).who + ' at ' + nb.name); } }
                else { bizLog(nb, '🚪 ' + target.n + ' said no'); bizSet(nb); }
              };
              th.done = (f, msg) => { result(f); if (done0) done0(f, msg); };
              th.closed = (f) => { result(f); if (closed0) closed0(f); };
              S.startTry(act, S.STATS.indexOf(s), th, target.q || { n: target.n, id: 'biz-' + target.n }, host.people(), target.diff, extra);
            });
            if (s.k === k.stat || s.k === who.stat) sb.className = 'rps';
            box.appendChild(sb);
          }
          box.appendChild(row(S.fightBtn(d, '← Someone else', '', () => { who = null; paint(); }), S.fightBtn(d, 'Close', '', close)));
          return;
        }
        box.appendChild(line((b.members || []).length >= cap ? '🚪 ' + b.name + ' is full (' + cap + ') – 🔨 grow it first.' : 'Who could join? People on this map, or ✨ the AI finds some in the story.' + (asking ? '  ✨ Reading the story…' : err ? '  ⚠️ ' + err : '')));
        if ((b.members || []).length < cap) {
          const mine = { has: (n) => [...(b.members || []), ...(b.staff || [])].some((m) => firstName(m.n) === firstName(n)) }; // already there
          const diffOf = (q) => { const base = q && q.foe ? 3 : 2; return Math.max(1, Math.min(3, base + feeLv.d)); };
          const topLock = repLv(b) < REP.topLv; // ★★★ people join a place of level 4 and up
          const lockTip = '🔒 ★★★ ' + k.whos + ' join a place of ⭐ level ' + REP.topLv + ' (' + repName(b, REP.topLv) + ')';
          const offer = (btn, tier) => { if (tier >= 3 && topLock) { btn.disabled = true; btn.title = lockTip; btn.textContent = '🔒 ' + btn.textContent; } box.appendChild(btn); };
          for (const p of host.people().filter((x) => x && x.n && !x.foe && !x.beast && !mine.has(x.n.toLowerCase())).slice(0, 6)) {
            const tp = p.foe ? 3 : 2;
            offer(S.fightBtn(d, '👤 ' + p.n + (p.job ? ' – ' + String(p.job).slice(0, 50) : '') + '  ·  ' + BIZ_TIER[tp].st, 'Someone on this map · ' + BIZ_TIER[tp].n + ': pays ×' + BIZ_TIER[tp].pay, () => { who = { n: p.n, d: p.job || '', diff: diffOf(p), stat: k.stat, q: p, tier: tp }; paint(); }), tp);
          }
          for (const f of b.friends || []) { // 👋 brought by a happy member: easy to win over
            if (mine.has(f.n.toLowerCase())) continue;
            offer(S.fightBtn(d, '👋 ' + f.n + ' – ' + f.d + '  ·  ' + ['easy', 'medium', 'hard'][(f.tier || 1) - 1] + '  ·  ' + BIZ_TIER[f.tier || 1].st, (/crier/.test(f.d) ? f.by + ' the crier brought them' : f.by + ' is happy at ' + b.name + ' and told them about it') + ' · ' + BIZ_TIER[f.tier || 1].n + ': pays ×' + BIZ_TIER[f.tier || 1].pay, () => { who = { n: f.n, d: f.d, diff: f.tier || 1, stat: 'cha', tier: f.tier || 1 }; paint(); }), f.tier || 1);
          }
          for (const c of cands || []) {
            if (mine.has(String(c.n).toLowerCase()) || (b.friends || []).some((f) => firstName(f.n) === firstName(c.n))) continue;
            const s = S.STATS.find((x) => x.n.toLowerCase() === String(c.stat || '').toLowerCase());
            const tc = Math.max(1, Math.min(3, c.d | 0 || 2)); // ⭐ how hard they are to win over is their status
            const diff = Math.max(1, Math.min(3, tc + feeLv.d));
            offer(S.fightBtn(d, '✨ ' + c.n + (c.about ? ' – ' + c.about : '') + '  ·  ' + ['easy', 'medium', 'hard'][diff - 1] + '  ·  ' + BIZ_TIER[tc].st, (c.why || 'Found in the story') + (s ? ' · best with ' + s.n : '') + ' · ' + BIZ_TIER[tc].n + ': pays ×' + BIZ_TIER[tc].pay, () => { who = { n: c.n, d: c.about || '', diff, stat: s ? s.k : k.stat, tier: tc }; paint(); }), tc);
          }
          if (S.scriptAtLeast(3, 51) && !asking) box.appendChild(row(S.fightBtn(d, cands ? '✨ Others from the story' : '✨ Find people in the story', 'The AI reads the story and the Lorebook for people who could become ' + k.whos + ' – and why (one short AI call)', () => {
            asking = 'find'; err = ''; paint();
            const id = 'bf' + Date.now().toString(36);
            ask({ bizfind: { id, name: b.name, kind: k.n, who: k.who, members: bizPeopleAll(b).map((m) => m.n).concat(b.past || []).slice(-60), skip: (cands || []).map((c) => c.n) } }, id, (a) => { cands = Array.isArray(a.c) ? a.c.slice(0, 3) : []; });
          })));
        }
        box.appendChild(row(S.fightBtn(d, '← Back', '', () => { view = 'main'; paint(); }), S.fightBtn(d, 'Close', '', close)));
        return;
      }
      // ── 🎉 promotions to choose from
      if (view === 'promo') {
        h.textContent = '🎉 Promotions for ' + b.name;
        const v = S.rpgGet();
        box.append(h, line('Hold an event to bring new people in – played in steps like a quest, told in the story. Every step that goes well brings more newcomers, of a higher status. 💰 ' + v.money));
        for (const id of promoFor(b)) {
          const def = BIZ_PROMO[id];
          const r = d.createElement('div'); r.className = 'gear';
          const a = d.createElement('div');
          a.append(Object.assign(d.createElement('strong'), { textContent: def.icon + ' ' + promoName(b, id) }),
            Object.assign(d.createElement('small'), { textContent: def.about + ' · ' + def.steps.length + ' steps in ' + def.days + ' days: ' + def.steps.map((s) => s.n).join(' → ') +
              ' · up to ' + Math.round(def.reward.base + def.reward.per * def.steps.length) + ' newcomers (' + BIZ_TIER[def.reward.tiers[1]].st + ' if all goes well)' + (def.reward.gold ? ', +' + def.reward.gold + ' 💰 from sponsors' : '') }));
          const sb = S.fightBtn(d, 'Hold it · ' + def.cost + ' 💰', '', () => {
            const nb = bizGet();
            if (nb.promo || (def.members && (nb.members || []).length < def.members)) return;
            const nv = S.rpgGet(); if (nv.money < def.cost || promoLvNeed(id) > repLv(nb)) return;
            S.rpgSet({ ...nv, money: nv.money - def.cost });
            const name = promoName(nb, id);
            nb.promo = { id, name, icon: def.icon, at: 0, until: bizDay(nb) + def.days, steps: def.steps.map((s) => ({ ...s })) };
            bizLog(nb, def.icon + ' ' + name + ' planned (−' + def.cost + ' 💰): ' + def.steps.map((s) => s.n).join(' → '));
            bizSet(nb);
            bizTell('You plan a ' + name.toLowerCase() + ' at ' + nb.name + '.', { event: 'plan a ' + name.toLowerCase() + ' at ' + nb.name + ' – ' + def.about, about: 'spending ' + def.cost + ' gold; what comes next: ' + def.steps.map((s) => s.n).join(', then ') }, host.say);
            view = 'main'; paint();
          });
          const few = def.members && (b.members || []).length < def.members;
          if (few) sb.title = 'You need at least ' + def.members + ' ' + bizKind(b).whos + ' to fight in it';
          const lockLv = promoLvNeed(id) > repLv(b);
          if (lockLv) { sb.textContent = '🔒 Level ' + promoLvNeed(id); sb.title = b.name + ' needs ⭐ level ' + promoLvNeed(id) + ' (' + repName(b, promoLvNeed(id)) + ') to hold it'; }
          sb.disabled = v.money < def.cost || !!b.promo || few || lockLv;
          if (!sb.disabled) sb.className = 'rps';
          r.append(a, sb);
          box.appendChild(r);
        }
        if (b.promo) box.appendChild(line('One at a time: finish the ' + b.promo.name.toLowerCase() + ' first.'));
        box.appendChild(row(S.fightBtn(d, '← Back', '', () => { view = 'main'; paint(); }), S.fightBtn(d, 'Close', '', close)));
        return;
      }
      // ── 👔 hiring
      if (view === 'hire') {
        h.textContent = '👔 Staff for ' + b.name;
        box.append(h, line('Staff are paid every day. ' + (asking ? '✨ The AI is reading the story…' : err ? '⚠️ ' + err : '')));
        if (!hireRole) {
          for (const r of Object.keys(BIZ_STAFF)) {
            const has = staffOf(b, r);
            const row2 = d.createElement('div'); row2.className = 'gear';
            const a = d.createElement('div');
            a.append(Object.assign(d.createElement('strong'), { textContent: BIZ_STAFF[r].icon + ' ' + staffName(b, r) + (has ? ' – ' + has.n : '') }),
              Object.assign(d.createElement('small'), { textContent: BIZ_STAFF[r].does + ' · wage ' + BIZ_STAFF[r].wage[1] + '–' + BIZ_STAFF[r].wage[3] + ' 💰/day by skill' }));
            row2.appendChild(a);
            const needLv = REP.staffLv[r] || 1;
            if (!has && needLv > repLv(b)) { const lk = S.fightBtn(d, '🔒 Level ' + needLv, b.name + ' needs ⭐ level ' + needLv + ' (' + repName(b, needLv) + ') for ' + aAn(staffName(b, r).toLowerCase()), () => {}); lk.disabled = true; row2.appendChild(lk); }
            else if (!has) row2.appendChild(S.fightBtn(d, 'Hire…', 'Find someone for this job', () => { hireRole = r; hireCands = null; err = ''; paint(); }));
            else row2.appendChild(Object.assign(d.createElement('small'), { textContent: '✓' }));
            box.appendChild(row2);
          }
          box.appendChild(row(S.fightBtn(d, '← Back', '', () => { view = 'main'; paint(); }), S.fightBtn(d, 'Close', '', close)));
          return;
        }
        const role = hireRole, rn = staffName(b, role);
        box.appendChild(line('Who could be the ' + rn.toLowerCase() + '? People on this map, or ✨ the AI finds some in the story.'));
        const busyNames = { has: (n) => [...(b.members || []), ...(b.staff || [])].some((x) => firstName(x.n) === firstName(n)) };
        const hire = (c) => {
          const nb = bizGet();
          if (staffOf(nb, role) || (REP.staffLv[role] || 1) > repLv(nb)) return;
          const skill = Math.max(1, Math.min(repLv(nb) >= REP.topLv ? 3 : 2, c.skill || 1)); // ★★★ staff from level 4
          const st = { n: c.n, role, skill, trait: STAFF_TRAIT[c.trait] ? c.trait : 'steady', wage: BIZ_STAFF[role].wage[skill], since: bizDay(nb), raised: bizDay(nb), mood: 70, d: c.about || '' };
          nb.staff = (nb.staff || []).concat(st);
          if (role === 'boss') nb.awayTold = 0;
          repAdd(nb, REP.hire, st.n + ' hired');
          bizLog(nb, '👔 ' + st.n + ' hired as ' + rn.toLowerCase() + ' (' + '★'.repeat(skill) + ', ' + st.trait + '): ' + st.wage + ' 💰 a day');
          bizSet(nb);
          bizTell('You hire ' + st.n + '.', { event: 'hire ' + st.n + ' as the ' + rn.toLowerCase() + ' of ' + nb.name, about: (c.about ? c.about + '; ' : '') + BIZ_STAFF[role].does + '; ' + st.wage + ' gold a day' }, host.say);
          host.say('👔 ' + st.n + ' is the ' + rn.toLowerCase() + ' of ' + nb.name + ' now (' + st.wage + ' 💰 a day).');
          hireRole = ''; view = 'main'; paint();
          bizLoreOffer(host, st.n, (c.about ? c.about + '; ' : '') + 'the ' + rn.toLowerCase() + ' of ' + nb.name);
        };
        for (const p of host.people().filter((x) => x && x.n && !x.foe && !x.beast && !busyNames.has(x.n.toLowerCase())).slice(0, 5)) {
          box.appendChild(S.fightBtn(d, '👤 ' + p.n + (p.job ? ' – ' + p.job : '') + '  ·  ★ · ' + BIZ_STAFF[role].wage[1] + ' 💰/day', 'Someone on this map: fair skill, steady', () => hire({ n: p.n, about: p.job || '', skill: 1, trait: 'steady' })));
        }
        for (const c of hireCands || []) {
          if (busyNames.has(String(c.n).toLowerCase())) continue;
          const lockTop = c.skill >= 3 && repLv(b) < REP.topLv;
          const cb = S.fightBtn(d, (lockTop ? '🔒 ' : '✨ ') + c.n + (c.about ? ' – ' + c.about : '') + '  ·  ' + '★'.repeat(c.skill) + ' ' + c.trait + ' · ' + BIZ_STAFF[role].wage[c.skill] + ' 💰/day', lockTop ? '★★★ staff come to a place of ⭐ level ' + REP.topLv + ' (' + repName(b, REP.topLv) + ')' : (c.why || '') + ' · ' + STAFF_TRAIT[c.trait], () => hire(c));
          cb.disabled = lockTop;
          box.appendChild(cb);
        }
        if (S.scriptAtLeast(3, 55) && !asking) box.appendChild(row(S.fightBtn(d, hireCands ? '✨ Others from the story' : '✨ Find people in the story', 'The AI reads the story for people who could take the job (one short AI call)', () => {
          asking = 'hire'; err = ''; paint();
          const id = 'bh' + Date.now().toString(36);
          ask({ bizhire: { id, name: b.name, kind: k.n, role: rn, does: BIZ_STAFF[role].does, staff: (b.staff || []).map((x) => x.n), members: bizPeopleAll(b).map((x) => x.n).concat(b.past || []).slice(-60), skip: (hireCands || []).map((x) => x.n) } }, id, (a2) => { hireCands = Array.isArray(a2.c) ? a2.c.slice(0, 3) : []; });
        })));
        box.appendChild(row(S.fightBtn(d, '← Back', '', () => { hireRole = ''; paint(); }), S.fightBtn(d, 'Close', '', close)));
        return;
      }
      // ── 🏬 branches
      if (view === 'branch') {
        h.textContent = '🏬 Branches of ' + b.name;
        const v = S.rpgGet();
        const dlb = bizDaily(b);
        box.append(h, line('A second house under your name, somewhere else in town. Each brings ' + Math.round(BRANCH.share * 100) + '% of what the main house makes, costs ' + BRANCH.upkeep + ' 💰 a day and spreads your name (⭐ +' + BRANCH.rep + ' a day) – half as much income without one of your senior ' + k.whos + ' (Lv ' + BRANCH.mgrLv + '+) running it. 💰 ' + v.money + (err ? '  ⚠️ ' + err : '')));
        const listB = d.createElement('div');
        listB.className = 'members';
        const busy = new Set((b.branches || []).map((x) => (branchMgr(b, x) ? x.mgr : '')).filter(Boolean));
        for (const br of b.branches || []) {
          const mg = branchMgr(b, br);
          const r = d.createElement('div'); r.className = 'gear on';
          const a = d.createElement('div');
          const share = Math.round(((dlb.gross - dlb.branches) * BRANCH.share * (mg ? 1 : BRANCH.noMgr)) * 10) / 10;
          a.append(Object.assign(d.createElement('strong'), { textContent: '🏬 ' + br.n }), Object.assign(d.createElement('small'), { textContent: (mg ? 'run by ' + mg.n + ' (Lv ' + lvlOf(b, mg) + ')' : '⚠️ nobody runs it – half the income') + ' · +' + share + ' 💰/day · since day ' + br.since }));
          const can = (b.members || []).filter((m) => lvlOf(b, m) >= BRANCH.mgrLv && (!busy.has(m.n) || m.n === br.mgr));
          const mb = S.fightBtn(d, '👤 ' + (mg ? 'Change' : 'Put someone in charge'), can.length ? 'Who runs ' + br.n + ': ' + can.map((m) => m.n + ' (Lv ' + lvlOf(b, m) + ')').join(', ') + ' – click to go through them' : 'None of your ' + k.whos + ' is Lv ' + BRANCH.mgrLv + ' yet (they grow with the days they stay)', () => {
            const nb = bizGet(); const x = (nb.branches || []).find((y) => y.id === br.id); if (!x || !can.length) return;
            const i = can.findIndex((m) => m.n === x.mgr);
            const nx = can[(i + 1) % can.length];
            x.mgr = nx.n; bizLog(nb, '🏬 ' + nx.n + ' runs ' + x.n + ' now'); bizSet(nb);
            bizTell(nx.n + ' takes charge of ' + x.n + '.', { event: 'put ' + nx.n + ' in charge of ' + x.n + ', the branch of ' + nb.name, about: nx.n + ' has been with ' + nb.name + ' for a long time' }, host.say);
            paint();
          });
          mb.disabled = !can.length;
          r.append(a, mb);
          listB.appendChild(r);
        }
        box.appendChild(listB);
        const nB = (b.branches || []).length;
        if (nB < REP.branchLv.length) {
          const needB = REP.branchLv[nB], cost = BRANCH.cost[nB];
          const inp = d.createElement('input');
          inp.type = 'text'; inp.maxLength = 40; inp.value = b.name + ' – ' + BRANCH.names[nB]; inp.placeholder = 'The name of the branch';
          inp.style.cssText = 'width:100%;box-sizing:border-box;margin:6px 0 4px;padding:5px 8px;border-radius:6px;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.25);color:inherit';
          for (const ev of ['keydown', 'keyup', 'keypress']) inp.addEventListener(ev, (e) => e.stopPropagation());
          const ob = S.fightBtn(d, needB > repLv(b) ? '🔒 Level ' + needB : '🏬 Open it · ' + cost + ' 💰', needB > repLv(b) ? (nB ? 'Another' : 'A') + ' branch needs ⭐ level ' + needB + ' (' + repName(b, needB) + ')' : 'Open a branch under this name – it appears on the town\'s map, and the story tells it', () => {
            const nb = bizGet(); err = branchOpen(nb, inp.value);
            if (!err) { const br = nb.branches[nb.branches.length - 1]; bizSet(nb); bizTell('You open ' + br.n + '.', { event: 'open ' + br.n + ', a new branch of ' + nb.name + ', somewhere else in town', about: nb.name + ' is ' + aAn(repName(nb, repLv(nb)).toLowerCase()) + ' now' }, host.say); }
            paint();
          });
          ob.disabled = needB > repLv(b) || v.money < cost; if (!ob.disabled) ob.className = 'rps';
          box.append(inp, row(ob));
        } else box.appendChild(line('Three branches – as far as it goes.'));
        box.appendChild(row(S.fightBtn(d, '← Back', '', () => { view = ''; err = ''; paint(); }), S.fightBtn(d, 'Close', '', close)));
        return;
      }
      // ── 🎓 specialty
      if (view === 'spec') {
        h.textContent = '🎓 What ' + b.name + ' is known for';
        const v = S.rpgGet();
        box.append(h, line((b.spec ? 'Known for ' + SPEC[b.spec][1].toLowerCase() + '. Changing it costs ' + SPEC_FX.change + ' 💰 – a name is not remade in a day.' : 'Choose one – it shapes the place from here on.') + ' 💰 ' + v.money + (err ? '  ⚠️ ' + err : '')));
        for (const id of Object.keys(SPEC)) {
          const sp = SPEC[id];
          const r = d.createElement('div'); r.className = 'gear' + (b.spec === id ? ' on' : '');
          const a = d.createElement('div');
          a.append(Object.assign(d.createElement('strong'), { textContent: sp[0] + ' ' + sp[1] + (b.spec === id ? ' ✓' : '') }), Object.assign(d.createElement('small'), { textContent: sp[2] }));
          r.appendChild(a);
          if (b.spec !== id) {
            const cost = b.spec ? SPEC_FX.change : 0;
            const cb = S.fightBtn(d, cost ? 'Change · ' + cost + ' 💰' : 'Choose', sp[2], () => {
              const nb = bizGet(); const w = S.rpgGet();
              if (repLv(nb) < REP.specLv) { err = 'A specialty needs ⭐ level ' + REP.specLv + '.'; paint(); return; }
              if (w.money < cost) { err = 'Changing it costs ' + cost + ' 💰.'; paint(); return; }
              if (cost) S.rpgSet({ ...w, money: w.money - cost });
              nb.spec = id; err = '';
              bizLog(nb, '🎓 ' + nb.name + ' is known for ' + sp[1].toLowerCase() + ' now' + (cost ? ' (−' + cost + ' 💰)' : ''));
              bizSet(nb);
              bizTell(nb.name + ' is known for ' + sp[1].toLowerCase() + ' now.', { event: 'decide what ' + nb.name + ' stands for from now on: ' + sp[1].toLowerCase(), about: sp[2] }, host.say);
              paint();
            });
            cb.disabled = v.money < cost; if (!cb.disabled) cb.className = 'rps';
            r.appendChild(cb);
          }
          box.appendChild(r);
        }
        box.appendChild(row(S.fightBtn(d, '← Back', '', () => { view = ''; err = ''; paint(); }), S.fightBtn(d, 'Close', '', close)));
        return;
      }
      // ── 🏗 facilities
      if (view === 'fac') {
        h.textContent = '🏗 Facilities of ' + b.name;
        const v = S.rpgGet();
        box.append(h, line('Each one shows up on the map inside ' + b.name + ' and costs a little upkeep every day. 💰 ' + v.money + (err ? '  ⚠️ ' + err : '')));
        const have = new Set((b.fac || []).map((f) => f.n.toLowerCase()));
        const listF = d.createElement('div');
        listF.className = 'members';
        for (const f of b.fac || []) {
          const r = d.createElement('div'); r.className = 'gear on';
          const a = d.createElement('div');
          a.append(Object.assign(d.createElement('strong'), { textContent: f.ic + ' ' + f.n + FAC_UP.mark[facTier(f)] + ' ✓' }), Object.assign(d.createElement('small'), { textContent: fxText(facFx(f)) + ' · upkeep ' + facRun(f) + ' 💰/day' }));
          r.appendChild(a);
          if (facTier(f) < 2) { // ⬆ better
            const t1 = facTier(f) + 1, needU = REP.upLv[t1], cost = facUpCost(f);
            const nxt = facFx({ ...f, up: t1 });
            const ub = S.fightBtn(d, needU > repLv(b) ? '🔒 ' + FAC_UP.mark[t1].trim() + ' · Level ' + needU : '⬆' + FAC_UP.mark[t1] + ' · ' + cost + ' 💰', needU > repLv(b) ? 'Making it better (' + FAC_UP.mark[t1].trim() + ') needs ⭐ level ' + needU + ' (' + repName(b, needU) + ')' : 'Make it better: ' + fxText(nxt) + ' (now ' + fxText(facFx(f)) + '), upkeep ' + facRun({ ...f, up: t1 }) + ' 💰/day', () => { const nb = bizGet(); err = facUpgrade(nb, f.n); if (!err) bizSet(nb); paint(); });
            ub.disabled = needU > repLv(b) || v.money < cost; if (!ub.disabled) ub.className = 'rps';
            r.appendChild(ub);
          }
          listF.appendChild(r);
        }
        for (const [n, ic, cost, fxx] of BIZ_FAC[b.kind] || BIZ_FAC.other) {
          if (have.has(n.toLowerCase())) continue;
          const r = d.createElement('div'); r.className = 'gear';
          const a = d.createElement('div');
          a.append(Object.assign(d.createElement('strong'), { textContent: ic + ' ' + n }), Object.assign(d.createElement('small'), { textContent: fxText(fxx) + ' · upkeep ' + facUpkeep(cost) + ' 💰/day' }));
          const needF = facLvNeed(cost, fxx);
          const bb = S.fightBtn(d, needF > repLv(b) ? '🔒 Level ' + needF : 'Buy · ' + cost + ' 💰', needF > repLv(b) ? b.name + ' needs ⭐ level ' + needF + ' (' + repName(b, needF) + ') for it' : '', () => { const nb = bizGet(); err = bizBuy(nb, { n, ic, cost, fx: fxx }, host.say); paint(); });
          bb.disabled = v.money < cost || needF > repLv(b); if (!bb.disabled) bb.className = 'rps';
          r.append(a, bb); listF.appendChild(r);
        }
        box.appendChild(listF);
        // ✏️ your own idea: a name and a few words about it → what it does (✨ read by the AI, or from the words) → its price by the formula
        const field = (ph, val, tall) => { const e = d.createElement(tall ? 'textarea' : 'input'); e.placeholder = ph; e.value = val || ''; if (tall) e.rows = 2;
          e.style.cssText = 'width:100%;box-sizing:border-box;margin:4px 0;padding:6px 8px;border-radius:8px;border:1px solid rgba(255,255,255,.3);background:#0b0d14;color:#fff;font:13px sans-serif;resize:vertical'; return e; };
        box.appendChild(Object.assign(d.createElement('div'), { className: 'log', textContent: '✏️ Your own idea – name it and say in a few words what it is. What it does comes from your words, and its price from what it does.' }));
        const own = field('Name, e.g. Meditation garden', ownIdea.n);
        const ownD = field('What it is, e.g. a quiet moss garden with a pond where students calm their minds after training', ownIdea.d, true);
        own.addEventListener('input', () => { ownIdea.n = own.value; ownIdea.fx = null; });
        ownD.addEventListener('input', () => { ownIdea.d = ownD.value; ownIdea.fx = null; });
        box.append(own, ownD);
        if (ownIdea.fx) {
          const price = facPrice(ownIdea.fx);
          const r = d.createElement('div'); r.className = 'gear pick';
          const a = d.createElement('div');
          a.append(Object.assign(d.createElement('strong'), { textContent: (ownIdea.ic || '✨') + ' ' + ownIdea.n }),
            Object.assign(d.createElement('small'), { textContent: fxText(ownIdea.fx) + ' · upkeep ' + facUpkeep(price) + ' 💰/day' + (ownIdea.why ? ' · ' + ownIdea.why : '') }));
          const bb = S.fightBtn(d, 'Build · ' + price + ' 💰', 'The price from what it does: ' + facPriceText(ownIdea.fx), () => {
            const nb = bizGet();
            err = bizBuy(nb, { n: ownIdea.n.charAt(0).toUpperCase() + ownIdea.n.slice(1), ic: ownIdea.ic || '✨', cost: price, fx: ownIdea.fx, d: ownIdea.d.trim().slice(0, 160) }, host.say);
            if (!err) ownIdea = { n: '', d: '', fx: null };
            paint();
          });
          const needO = facLvNeed(price, ownIdea.fx);
          if (needO > repLv(b)) { bb.textContent = '🔒 Level ' + needO; bb.title = 'At ⭐ level ' + repLv(b) + ' ' + b.name + ' can build up to ' + REP.facMax[repLv(b)] + ' 💰' + (repLv(b) < 2 ? ', and no rooms for more ' + k.whos : '') + ' – this needs level ' + needO; }
          bb.disabled = v.money < price || needO > repLv(b); if (!bb.disabled) bb.className = 'rps';
          r.append(a, bb);
          box.appendChild(r);
        }
        const work = () => {
          const n = own.value.replace(/\s+/g, ' ').trim().slice(0, 30), dd = ownD.value.replace(/\s+/g, ' ').trim().slice(0, 240);
          if (n.length < 3) { err = 'type a name for it first'; paint(); return; }
          ownIdea = { n, d: dd, fx: null };
          if (!S.scriptAtLeast(3, 52)) { ownIdea.fx = facGuess(n + ' ' + dd); ownIdea.ic = S.mapIconFor(n) === '📍' ? '✨' : S.mapIconFor(n); ownIdea.why = 'from the words (import Story Illustrator 3.52 for the AI)'; err = ''; paint(); return; }
          asking = 'fac'; err = ''; paint();
          const id = 'bx' + Date.now().toString(36);
          ask({ bizfac: { id, name: n, desc: dd, biz: b.name, kind: k.n, whos: k.whos, limit: BIZ_LIMIT } }, id, (a) => {
            ownIdea.fx = facClamp(a.fx || {});
            if (!Object.keys(ownIdea.fx).length) ownIdea.fx = facGuess(n + ' ' + dd);
            ownIdea.ic = String(a.ic || '').slice(0, 4) || (S.mapIconFor(n) === '📍' ? '✨' : S.mapIconFor(n));
            ownIdea.why = String(a.why || '').slice(0, 120);
          });
        };
        box.appendChild(row(asking === 'fac' ? Object.assign(d.createElement('small'), { textContent: '✨ The AI is reading your idea…' })
          : S.fightBtn(d, ownIdea.fx ? '✨ Work it out again' : '✨ What would it do?', 'One short AI call: it reads the name and the words and decides what it does – the price follows from that', work)));
        box.appendChild(row(S.fightBtn(d, '← Back', '', () => { view = 'main'; err = ''; paint(); }), S.fightBtn(d, 'Close', '', close)));
        return;
      }
      // ── 📅 the day's focus
      if (view === 'focus') {
        h.textContent = '📅 A day at ' + b.name;
        const today = b.focusDay === bizDay(b);
        box.append(h, line(today ? 'Today is planned already (' + FOCUS[b.focus || 'work'].icon + ' ' + FOCUS[b.focus || 'work'].n.toLowerCase() + ') – let the story pass the day first.' : 'What do you spend the day on? The story tells it; the money comes in when the day has passed in the story (' + (dl.net >= 0 ? '+' : '−') + Math.abs(dl.net) + ' 💰 a day).'));
        for (const id of Object.keys(FOCUS)) {
          const f = FOCUS[id];
          const r = d.createElement('div'); r.className = 'gear';
          const a = d.createElement('div');
          a.append(Object.assign(d.createElement('strong'), { textContent: f.icon + ' ' + f.n }), Object.assign(d.createElement('small'), { textContent: f.tip }));
          const busyEv = id === 'events' && (!!b.event || qevOpen(b));
          const go = S.fightBtn(d, today ? (b.focus === id ? '✔ Today' : '—') : busyEv ? (b.event ? 'Answer the ⚡ first' : 'Finish the 🗺 event first') : 'Do it', busyEv ? 'One event at a time – ' + (b.event ? 'answer the one in the card first' : 'finish the one on the map (or let it go)') : '', () => dayFocus(id));
          go.disabled = today || busyEv;
          if (!today) go.className = 'rps';
          r.append(a, go);
          box.appendChild(r);
        }
        box.appendChild(row(S.fightBtn(d, '← Back', '', () => { view = 'main'; paint(); }), S.fightBtn(d, 'Close', '', close)));
        return;
      }
      // ── 🖼 the gallery: a painting of the place at each level
      if (view === 'gallery') {
        h.textContent = '🖼 ' + b.name + ' through the years';
        box.append(h, line('A painting of the place for each ⭐ level it reached – made with your image settings (the model and presets of your last picture). ' + (repPainting ? '🖌 NovelAI is painting level ' + repPainting + '…' : '')));
        const grid = d.createElement('div');
        grid.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin:6px 0';
        for (let L = 1; L <= repLv(b); L++) {
          const art = (b.art || []).find((a) => a.lv === L);
          const cell = d.createElement('div');
          cell.className = 'gear art';
          cell.style.cssText = 'flex-direction:column;align-items:stretch;text-align:left';
          cell.appendChild(Object.assign(d.createElement('strong'), { textContent: '⭐ ' + L + ' – ' + repName(b, L) + (b.lvDays && b.lvDays[L] ? ' (day ' + b.lvDays[L] + ')' : '') }));
          if (art) {
            const img = d.createElement('img');
            img.alt = repName(b, L);
            img.style.cssText = 'width:100%;border-radius:8px;margin-top:4px;cursor:zoom-in';
            S.urlFor(art.id).then((u) => { if (u) img.src = u; else img.alt = '(the picture is gone from this browser)'; });
            img.addEventListener('click', () => { // full size, over everything; a click closes it
              if (!img.src) return;
              const ov = d.createElement('div');
              ov.className = 'nai-il-bizart-full';
              ov.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:rgba(0,0,0,.88);display:flex;align-items:center;justify-content:center;cursor:zoom-out';
              const big = d.createElement('img'); big.src = img.src; big.style.cssText = 'max-width:96vw;max-height:94vh;border-radius:10px';
              ov.appendChild(big);
              for (const ev of ['pointerdown', 'pointerup', 'keydown']) ov.addEventListener(ev, (e) => e.stopPropagation());
              ov.addEventListener('click', (e) => { e.stopPropagation(); ov.remove(); });
              d.body.appendChild(ov);
            });
            cell.appendChild(img);
          }
          const pb = S.fightBtn(d, art ? '🖌 Paint it again' : '🖌 Paint it', 'NovelAI paints ' + b.name + ' as ' + aAn(repName(b, L).toLowerCase()) + ' (1216×832 – no Anlas with Opus)', () => { repPaint(L, host.say); paint(); });
          pb.disabled = !!repPainting;
          cell.appendChild(pb);
          grid.appendChild(cell);
        }
        box.appendChild(grid);
        box.appendChild(row(S.fightBtn(d, '← Back', '', () => { view = 'main'; paint(); }), S.fightBtn(d, 'Close', '', close)));
        return;
      }
      // ── the business
      h.textContent = k.icon + ' ' + b.name;
      const pl = placeName(b);
      box.append(h, line(k.n + (pl ? ' at ' + pl : ' (not on the map)') + ' · day ' + bizDay(b) + ' · ' + (b.members || []).length + '/' + cap + ' ' + k.whos +
        (bizAway(b) ? ' · ⚠️ nobody runs it while you are away (half the income) – work a day there or hire ' + aAn(staffName(b, 'boss').toLowerCase()) : '') +
        ((b.members || []).length ? ' ' + moodFace(moodAvg(b)) + ' ' + moodWord(moodAvg(b)) + (moodRec(b) ? ' (word of mouth ' + (moodRec(b) > 0 ? '+1' : '−1') + ' on recruiting)' : '') : '') +
        ' · a day: +' + dl.gross + (dl.branches ? ' (🏬 ' + dl.branches + ')' : '') + ' − ' + dl.upkeep + ' upkeep = ' + (dl.net >= 0 ? '+' : '−') + Math.abs(dl.net) + ' 💰 · earned so far ' + (b.earned || 0) + ' 💰' +
        (S.scriptAtLeast(3, 51) ? '' : '  ⚠️ Import Story Illustrator 3.51+ so time is read from the story.')));
      { // ⭐ reputation: the level, the points, the goals for the next one
        const lv = repLv(b);
        const r = d.createElement('div'); r.className = 'gear rep';
        r.style.cssText = 'outline:1px solid #ffd43b;text-align:left;flex-wrap:wrap';
        const tx = d.createElement('div');
        tx.style.cssText = 'flex:1 1 100%';
        const lo = REP.need[lv], hi = lv < REP.top ? REP.need[lv + 1] : lo;
        const pts = Math.floor(b.rep || 0);
        tx.appendChild(Object.assign(d.createElement('strong'), { textContent: '⭐ Level ' + lv + '/' + REP.top + ' – ' + repName(b, lv) + (lv < REP.top ? '  ·  ' + pts + '/' + hi + ' reputation' : '  ·  ' + pts + ' reputation – the top') }));
        const bar = d.createElement('span');
        bar.className = 'moodbar repbar';
        bar.style.cssText = 'display:block;height:6px;border-radius:3px;margin:3px 0';
        const pc = lv < REP.top ? Math.max(0, Math.min(100, Math.round(((pts - lo) / (hi - lo)) * 100))) : 100;
        bar.style.background = 'linear-gradient(90deg,#ffd43b ' + pc + '%,rgba(255,255,255,.15) ' + pc + '%)';
        bar.title = 'Reputation comes from good days, new ' + k.whos + ', promotions, events handled well, facilities and staff; it falls when ' + k.whos + ' leave unhappy, the till runs dry or an event goes wrong. A level reached stays.';
        tx.appendChild(bar);
        const small = (t, css) => { const e = d.createElement('small'); e.textContent = t; e.style.cssText = 'display:block;' + (css || ''); return e; };
        if (lv < REP.top) {
          tx.appendChild(small('Goals for level ' + (lv + 1) + ' – ' + repName(b, lv + 1) + ':', 'margin-top:2px;opacity:.85'));
          for (const g of b.goals || []) {
            const x = goalNow(b, g);
            const done = !!g.ok || (g.k !== 'story' && x.have >= x.need);
            const gl = d.createElement('div');
            gl.className = 'goal' + (done ? ' done' : '');
            gl.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:13px;margin:1px 0';
            gl.appendChild(Object.assign(d.createElement('span'), { textContent: (done ? '✅ ' : '◻ ') + (g.k === 'story' ? '🎯 ' : '') + x.t + (x.need > 1 && !done ? ' (' + Math.min(x.have, x.need) + '/' + x.need + ')' : ''), title: g.k === 'story' ? (g.why ? g.why + ' – ' : '') + 'A goal from the story: when the story shows it happening, the script notices' : '' }));
            if (g.k === 'story' && g.t && !g.ok) {
              const yes = S.fightBtn(d, '✔ It happened', 'Mark it done – when the story showed it but the script missed it', () => { const nb = bizGet(); const ng = storyGoal(nb); if (!ng) return; ng.ok = 1; bizLog(nb, '🎯 Goal reached: ' + ng.t); bizSet(nb); paint(); });
              const again = S.fightBtn(d, '🔄 Another', 'Ask the AI for another goal from the story', () => { const nb = bizGet(); const ng = storyGoal(nb); if (!ng) return; ng.t = ''; ng.why = ''; bizSet(nb); paint(); });
              for (const bt of [yes, again]) bt.style.cssText = 'padding:1px 6px;font-size:11px';
              gl.append(yes, again);
            }
            tx.appendChild(gl);
          }
          const allDone = (b.goals || []).every((g) => g.ok || (g.k !== 'story' && goalNow(b, g).have >= goalNow(b, g).need));
          if (allDone && pts < hi) tx.appendChild(small('All goals done – ' + (hi - pts) + ' more reputation to go.', 'color:#ffd43b'));
          tx.appendChild(small('Level ' + (lv + 1) + ' unlocks: ' + REP_UNLOCK[lv + 1](b) + '.', 'opacity:.75'));
        }
        if ((b.repLog || []).length) tx.appendChild(small('Lately: ' + b.repLog.slice(-3).reverse().map((x) => (x.v > 0 ? '+' : '−') + Math.abs(x.v) + ' ' + x.why).join(' · '), 'opacity:.7'));
        r.appendChild(tx);
        box.appendChild(r);
      }
      // 🔥 the crisis, and the way out
      if (b.crisis) {
        const c = b.crisis;
        const r = d.createElement('div'); r.className = 'gear event crisis';
        r.style.cssText = 'outline:2px solid #ff6b4a;text-align:left;flex-wrap:wrap';
        const tx = d.createElement('div'); tx.style.cssText = 'flex:1 1 100%';
        tx.append(Object.assign(d.createElement('strong'), { textContent: '🔥 Crisis since day ' + c.since + ' – ' + crisisWhy(b, c) }),
          Object.assign(d.createElement('small'), { textContent: 'Never the end: a comeback turns it around – three easier steps; won, the crisis is over (mood +' + CRISIS.mood + ', +' + CRISIS.gold + ' 💰, ⭐ +' + CRISIS.rep + ').' + (c.plan ? ' The plan: ' + c.plan.title + (c.plan.what ? ' – ' + c.plan.what : '') + ' (' + c.plan.steps.map((x) => x.n).join(' → ') + ')' : ''), style: 'display:block' }));
        r.appendChild(tx);
        if (b.promo && b.promo.id === 'comeback') { /* under way: shown below */ }
        else if (!c.plan) r.appendChild(Object.assign(d.createElement('small'), { textContent: '✨ The AI is finding a way out in the story…' }));
        else if (bizDay(b) < (c.next || 0)) r.appendChild(Object.assign(d.createElement('small'), { textContent: '🔥 A new try from day ' + c.next + '.' }));
        else if (b.promo) r.appendChild(Object.assign(d.createElement('small'), { textContent: '🔥 Finish or call off the ' + b.promo.name.toLowerCase() + ' first.' }));
        else {
          const go = S.fightBtn(d, '🔥 Start the comeback: ' + c.plan.title, 'Free; ' + c.plan.steps.length + ' steps in ' + CRISIS.days + ' days, easier than a promotion – the story tells it', () => {
            const nb = bizGet(); if (!nb || !crisisGo(nb)) return;
            bizSet(nb);
            bizTell('You make a plan to turn things around at ' + nb.name + '.', { event: 'decide to fight for ' + nb.name + ' and turn things around: ' + nb.crisis.plan.title + (nb.crisis.plan.what ? ' – ' + nb.crisis.plan.what : ''), about: 'what comes next: ' + nb.crisis.plan.steps.map((x) => x.n).join(', then ') }, host.say);
            paint();
          });
          go.className = 'rps';
          r.appendChild(go);
        }
        box.appendChild(r);
      }
      // 🥊 the rival
      if (b.rival) {
        const rv = b.rival;
        const r = d.createElement('div'); r.className = 'gear rival';
        r.style.cssText = 'text-align:left;flex-wrap:wrap';
        const tx = d.createElement('div'); tx.style.cssText = 'flex:1 1 100%';
        tx.append(Object.assign(d.createElement('strong'), { textContent: '🥊 Rival: ' + rv.place + ' – ' + rv.owner + (rv.beaten ? '  ·  🏆 settled: ' + b.name + ' won' : '  ·  ⭐ ' + rivalLv(rv) + ' · about ' + rivalMembers(rv) + ' ' + k.whos) }),
          Object.assign(d.createElement('small'), { textContent: (rv.about ? rv.about + ' · ' : '') + 'You ' + (rv.losses || 0) + ' – ' + (rv.wins || 0) + ' ' + rv.place + (rivalHard(b) ? ' · 🔥 the rivalry is fierce: more of its moves, more at stake' : rv.beaten ? '' : ' · it acts through the ⚡ events'), style: 'display:block' }));
        r.appendChild(tx);
        const L = showdownLv(b);
        if (L && !(b.promo && b.promo.id === 'showdown')) {
          if (bizDay(b) < (rv.next || 0)) r.appendChild(Object.assign(d.createElement('small'), { textContent: '🥊 A rematch from day ' + rv.next + '.' }));
          else if (b.promo) r.appendChild(Object.assign(d.createElement('small'), { textContent: '🥊 A showdown is due – finish the ' + b.promo.name.toLowerCase() + ' first.' }));
          else {
            const go = S.fightBtn(d, '🥊 ' + (L >= RIVAL.final ? 'The final showdown' : 'Showdown') + ' with ' + rv.place, (L >= RIVAL.final ? 'Settle the rivalry for good' : 'The town watches') + ' – ' + showdownSteps(b, L).length + ' steps in ' + RIVAL.days + ' days; won: ⭐ +' + (RIVAL.win[L] || 12) + ' and some of their people switch over; lost: a rematch a week later', () => {
              const nb = bizGet(); if (!nb || !showdownGo(nb)) return;
              bizSet(nb);
              bizTell('You challenge ' + rv.owner + ' and ' + rv.place + '.', { event: 'challenge ' + rv.owner + ' of ' + rv.place + ' to a ' + (L >= RIVAL.final ? 'final showdown that will settle the rivalry' : 'showdown the whole town will watch'), about: 'what comes next: ' + nb.promo.steps.map((x) => x.n).join(', then ') }, host.say);
              paint();
            });
            go.className = 'rps';
            r.appendChild(go);
          }
        }
        box.appendChild(r);
      }
      // 🎉 a promotion under way: its steps, and the next one to play
      if (b.promo) {
        if (promoCheck(b)) { if (b.promo.at >= b.promo.steps.length) host.say(promoFinish(b)); S.ownSet('biz', b); bizSync(b); }
      }
      if (b.promo) {
        const p = b.promo;
        const r = d.createElement('div'); r.className = 'gear event promo';
        const tx = d.createElement('div');
        tx.append(Object.assign(d.createElement('strong'), { textContent: p.icon + ' ' + p.name + ' – finish by day ' + p.until }),
          Object.assign(d.createElement('small'), { textContent: p.steps.map((s, i) => (s.done ? (s.won ? '✅ ' : '❌ ') : i === p.at ? '▶ ' : '◻ ') + s.n).join(' · ') }));
        r.appendChild(tx);
        const s = p.steps[p.at];
        if (s && s.kind === 'try') {
          const sk = promoStat(b, s.stat);
          const si = S.STATS.findIndex((x) => x.k === sk);
          const vv = S.rpgGet();
          const ch = Math.round(S.diceChance(S.diceBonus(vv, sk, []).total, S.RPG.dice.task(s.d)) * 100);
          const go = S.fightBtn(d, S.STATS[si].icon + ' ' + s.n.charAt(0).toUpperCase() + s.n.slice(1) + '  ·  ' + ch + '%', S.STATS[si].n + ', ' + ['easy', 'medium', 'hard'][s.d - 1] + ' – win or lose, the story tells it; a step won makes the ' + p.name.toLowerCase() + ' better', () => {
            close();
            const th = host.tryHost(null);
            const done0 = th.done, closed0 = th.closed;
            let counted = false;
            const result = (f) => {
              if (counted || !f || !f.over) return; counted = true;
              const nb = bizGet(); if (!nb || !nb.promo || nb.promo.id !== p.id || nb.promo.at !== p.at) return;
              const st2 = nb.promo.steps[nb.promo.at]; st2.done = 1; st2.won = f.won ? 1 : 0;
              bizLog(nb, p.icon + ' ' + p.name + ': ' + s.n + (f.won ? ' ✅' : ' ❌'));
              nb.promo.at++;
              let msg = '';
              if (nb.promo.at >= nb.promo.steps.length) msg = promoFinish(nb);
              else if (nb.promo.steps[nb.promo.at].kind === 'quest') msg = promoQuest(nb) || '⚔️ Next: ' + nb.promo.steps[nb.promo.at].n + ' – they are on the map (📜 quest).';
              bizSet(nb);
              if (msg) setTimeout(() => host.say(msg), 400);
            };
            th.done = (f, msg) => { result(f); if (done0) done0(f, msg); };
            th.closed = (f) => { result(f); if (closed0) closed0(f); };
            S.startTry(s.n + ' (the ' + p.name.toLowerCase() + ' of ' + b.name + ')', si, th, null, host.people(), s.d);
          });
          go.className = 'rps';
          r.appendChild(go);
        } else if (s && s.kind === 'bouts') {
          const fs = fighters(b, p).slice(0, 3);
          const go = S.fightBtn(d, '⚔️ Watch the bouts: ' + (fs.map((m) => m.n).join(', ') || 'nobody') + ' fight', 'Your best students fight the challengers – how strong each is: level, status, mood, the training' + (p.steps.some((x) => x.train && x.won) ? ' (trained ✅)' : '') + ', the facilities. The story tells it', () => {
            const nb = bizGet(); if (!nb || !nb.promo || nb.promo.at !== p.at) return;
            const res = promoBouts(nb);
            const msg = nb.promo.at >= nb.promo.steps.length ? promoFinish(nb) : '';
            bizSet(nb);
            bizTell('You watch the bouts.', { event: 'watch from the side as the students of ' + nb.name + ' fight the championship bouts', about: res.map((r) => r.n + (r.won ? ' beats ' : ' loses to ') + r.foe).join('; ') + ' – the protagonist only watches and cheers; the students fight' }, host.say);
            host.say(p.icon + ' ' + res.map((r) => (r.won ? '✅ ' : '❌ ') + r.n + ' vs ' + r.foe).join(' · ') + (msg ? ' – ' + msg : ''));
            paint();
          });
          go.className = 'rps';
          go.disabled = !fs.length;
          r.appendChild(go);
        } else if (s && s.kind === 'final') {
          const champ = fighters(b, p)[0];
          if (champ) {
            const pow = fighterPower(b, champ, p);
            const extra = [['🥋 ' + champ.n + ' (Lv ' + lvlOf(b, champ) + ' ' + BIZ_TIER[tierOf(champ)].st + ')', Math.max(0, Math.min(6, Math.round(pow / 2)))]];
            const si = S.STATS.findIndex((x) => x.k === s.stat);
            const vv = S.rpgGet();
            const ch = Math.round(S.diceChance(S.diceBonus(vv, s.stat, extra).total, S.RPG.dice.task(s.d)) * 100);
            const go = S.fightBtn(d, '📣 Coach ' + champ.n + ' in the final from the corner  ·  ' + ch + '%', champ.n + ' fights; you coach – 🎲 your ' + S.STATS[si].n + ' + how strong ' + champ.n + ' is (+' + extra[0][1] + '), hard. The story tells it', () => {
              close();
              const th = host.tryHost(null);
              const done0 = th.done, closed0 = th.closed;
              let counted = false;
              const result = (f) => {
                if (counted || !f || !f.over) return; counted = true;
                const nb = bizGet(); if (!nb || !nb.promo || nb.promo.at !== p.at) return;
                const st2 = nb.promo.steps[nb.promo.at]; st2.done = 1; st2.won = f.won ? 1 : 0;
                const cm = (nb.members || []).find((y) => y.n === champ.n);
                if (cm) { moodSet(cm, moodOf(cm) + (f.won ? 20 : -5)); if (f.won) cm.champ = (cm.champ || 0) + 1; }
                if (f.won) repAdd(nb, REP.champ, champ.n + ' the champion');
                bizLog(nb, p.icon + ' The final: ' + champ.n + (f.won ? ' won – the champion of ' + nb.name + '! ✅' : ' lost ❌'));
                nb.promo.at++;
                const msg = nb.promo.at >= nb.promo.steps.length ? promoFinish(nb) : '';
                bizSet(nb);
                setTimeout(() => host.say((f.won ? '🏆 ' + champ.n + ' is the champion! ' : '🥈 ' + champ.n + ' lost the final. ') + msg), 400);
              };
              th.done = (f, msg) => { result(f); if (done0) done0(f, msg); };
              th.closed = (f) => { result(f); if (closed0) closed0(f); };
              S.startTry('coach ' + champ.n + ' from the corner as ' + champ.n + ' fights the championship final of ' + b.name + ' (' + champ.n + ' fights, not you)', si, th, null, host.people(), s.d, extra);
            });
            go.className = 'rps';
            r.appendChild(go);
          }
        } else if (s && s.kind === 'quest') {
          if (!s.q) r.appendChild(S.fightBtn(d, '⚔️ Start: ' + s.n, 'The ' + s.enemy + 's come to fight – a 📜 quest on the map', () => { const nb = bizGet(); const why = promoQuest(nb); bizSet(nb); host.say(why || '⚔️ The ' + s.enemy + 's are on the map – beat them all (📜 Quests).'); paint(); }));
          else r.appendChild(Object.assign(d.createElement('small'), { textContent: '⚔️ ' + s.n + ': beat them on the map – 📜 Quests shows how many are left.' }));
        }
        r.appendChild(S.fightBtn(d, 'Call it off', 'Stop the ' + p.name.toLowerCase() + ' now – what went well still counts a little', () => { const nb = bizGet(); const msg = promoFinish(nb, 'was called off'); bizSet(nb); host.say(msg); paint(); }));
        box.appendChild(r);
      }
      // ⚡ the event waiting for an answer
      if (qevOpen(b)) { // 🗺 an event on the map
        const q = b.quest;
        const r = d.createElement('div'); r.className = 'gear event mapevent';
        r.style.cssText = 'outline:2px solid #d9a441;text-align:left;flex-wrap:wrap';
        const tx = d.createElement('div'); tx.style.cssText = 'flex:1 1 100%';
        const here = q.kind === 'visitors' ? q.people.map((p) => (p.done === 'won' ? '✅ ' : p.done ? '🚪 ' : '👤 ') + p.n + (p.d ? ' (' + p.d + ')' : '')).join(' · ') + ' – inside ' + b.name + ' on the 🗺 map: walk up to each and show them around'
          : q.kind === 'trouble' ? q.count + ' ' + q.enemy + (q.count > 1 ? 's' : '') + ' on the 🗺 map – the 📜 quest' : q.who + ' is marked ❗ on the 🗺 map – the 📜 quest';
        tx.append(Object.assign(d.createElement('strong'), { textContent: '🗺 ' + q.title + '  ·  until day ' + q.until }), Object.assign(d.createElement('small'), { textContent: q.what + ' ' + here + '.', style: 'display:block' }));
        r.appendChild(tx);
        const gv = S.fightBtn(d, 'Let it go', 'End it now – whoever is left goes away', () => { const nb = bizGet(); if (!qevOpen(nb)) return; const t = qevFinish(nb, 'you let it go'); bizSet(nb); host.say(t); paint(); });
        r.appendChild(gv);
        box.appendChild(r);
      }
      if (b.event) {
        const e = b.event;
        const r = d.createElement('div'); r.className = 'gear event';
        const tx = d.createElement('div');
        tx.append(Object.assign(d.createElement('strong'), { textContent: '⚡ ' + e.title }), Object.assign(d.createElement('small'), { textContent: e.what + ' · answer by day ' + e.until }));
        r.appendChild(tx);
        const vv = S.rpgGet();
        const effTxt = (x) => { if (!x) return ''; const g = x.gold | 0, m = x.mood | 0; return [g ? (g > 0 ? '+' : '−') + Math.abs(g) + ' 💰' : '', m ? (m > 0 ? '😊+' : '😞−') + Math.abs(m) : ''].filter(Boolean).join(' '); };
        const done = (c, msg) => { const nb = bizGet(); if (!nb || !nb.event || nb.event.id !== e.id) return ''; const t = bizEventApply(nb, msg === 'won' ? c.win : msg === 'lost' ? c.lose : c.win, e.title, c.label + (msg === 'lost' ? ' – and it went wrong' : ''));
          const well = msg === 'won' || (msg === 'chosen' && c.kind !== 'ignore' && ((c.win && c.win.mood) || 0) >= 0); // ⭐ handled well
          if (well) nb.evWon = (nb.evWon || 0) + 1;
          repAdd(nb, msg === 'won' ? REP.evWin : msg === 'lost' ? REP.evLose : well ? REP.evOk : 0, e.title);
          if (e.rival && nb.rival) { const r = nb.rival; if (well) { r.pts = Math.max(0, (r.pts || 0) - RIVAL.evPts); r.losses = (r.losses || 0) + 1; } else { r.pts = (r.pts || 0) + RIVAL.evPts; r.wins = (r.wins || 0) + 1; } } // 🥊
          nb.event = null; bizSet(nb); return t; };
        for (const c of e.choices || []) {
          let label = c.label.charAt(0).toUpperCase() + c.label.slice(1), tip = '';
          const si = S.STATS.findIndex((x) => x.n.toLowerCase() === String(c.stat || '').toLowerCase());
          if (c.kind === 'try' && si >= 0) {
            const ch = Math.round(S.diceChance(S.diceBonus(vv, S.STATS[si].k, []).total, S.RPG.dice.task(c.d || 2)) * 100);
            label = S.STATS[si].icon + ' ' + label + '  ·  ' + ch + '%';
            tip = S.STATS[si].n + ', ' + ['easy', 'medium', 'hard'][(c.d || 2) - 1] + ' – works: ' + (effTxt(c.win) || 'nothing more') + ' · fails: ' + (effTxt(c.lose) || 'nothing more');
          } else tip = effTxt(c.win) || 'nothing more';
          if (c.kind === 'pay') label = '💰 ' + label + '  ·  −' + c.gold;
          if (c.kind === 'gain') label = '🪙 ' + label + '  ·  +' + c.gold;
          if (c.kind === 'ignore') label = '🤷 ' + label;
          const cb = S.fightBtn(d, label, tip, () => {
            if (c.kind === 'pay' && S.rpgGet().money < c.gold) { host.say('💰 That costs ' + c.gold + ' – you have ' + S.rpgGet().money + '.'); return; }
            if (c.kind === 'try' && si >= 0) {
              close();
              const th = host.tryHost(null);
              const done0 = th.done, closed0 = th.closed;
              let counted = false;
              const result = (f) => { if (counted || !f || !f.over) return; counted = true; const t = done(c, f.won ? 'won' : 'lost'); if (t) host.say('⚡ ' + e.title + ': ' + t); };
              th.done = (f, msg) => { result(f); if (done0) done0(f, msg); };
              th.closed = (f) => { result(f); if (closed0) closed0(f); };
              S.startTry(c.label + ' (' + e.title.toLowerCase() + ' at ' + b.name + ')', si, th, null, host.people(), c.d || 2);
              return;
            }
            const t = done(c, 'chosen');
            bizTell(label, { event: c.label + ' – ' + e.title.toLowerCase() + ' at ' + b.name, about: e.what + (c.kind === 'pay' ? '; paying ' + c.gold + ' gold' : c.kind === 'gain' ? '; taking ' + c.gold + ' gold' : '') }, host.say);
            host.say('⚡ ' + e.title + ': ' + c.label + (t ? ' – ' + t : '') + '.');
            paint();
          });
          if (c.kind === 'pay') cb.disabled = vv.money < c.gold;
          r.appendChild(cb);
        }
        box.appendChild(r);
      }
      // 💬 who wants to talk, 📚 who still has no Lorebook entry
      for (const a of b.asks || []) {
        const r = d.createElement('div'); r.className = 'gear ask';
        const tx = d.createElement('div');
        tx.append(Object.assign(d.createElement('strong'), { textContent: '💬 ' + a.n + ' comes up to you' }), Object.assign(d.createElement('small'), { textContent: a.topic + ' · waits until day ' + a.until }));
        const listen = S.fightBtn(d, '💬 Listen', 'Hear them out – the story tells it; their mood goes up (+' + BIZ_ASK.listen + ')', () => {
          const nb = bizGet(); const mm = (nb.members || []).find((y) => y.n === a.n) || (nb.staff || []).find((y) => y.n === a.n);
          nb.asks = (nb.asks || []).filter((x) => x !== a && !(x.n === a.n && x.topic === a.topic));
          if (mm) {
            moodSet(mm, moodOf(mm) + BIZ_ASK.listen); mm.talked = bizDay(nb);
            if (mm.risk && moodOf(mm) >= MOOD.unhappy) { mm.risk = 0; const qs = S.getQuests(); for (const q of qs) if (q.biz && !q.done && q.who === mm.n) { q.done = Date.now(); q.left = 0; } S.setQuests(qs); }
            bizLog(nb, '💬 You listened to ' + mm.n + ' – ' + moodFace(mm.mood) + ' ' + moodWord(mm.mood));
          }
          bizSet(nb);
          bizTell('You listen to ' + a.n + '.', { event: 'listen to ' + a.n + ', ' + (a.staff && mm ? 'the ' + staffName(nb, mm.role).toLowerCase() : 'one of the ' + k.whos) + ' of ' + nb.name + ', who comes up to them and ' + a.topic, about: mm ? a.n + ' is ' + moodWord(moodOf(mm)) + (mm.d ? '; ' + mm.d : '') : '' }, host.say);
          paint();
        });
        listen.className = 'rps';
        r.append(tx, listen, S.fightBtn(d, 'Not now', 'Send them away – it stings (' + BIZ_ASK.ignore + ' mood)', () => {
          const nb = bizGet(); const mm = (nb.members || []).find((y) => y.n === a.n) || (nb.staff || []).find((y) => y.n === a.n);
          nb.asks = (nb.asks || []).filter((x) => !(x.n === a.n && x.topic === a.topic));
          if (mm) { moodSet(mm, moodOf(mm) + BIZ_ASK.ignore); bizLog(nb, '🙅 Not now, ' + mm.n + ' – ' + moodFace(mm.mood)); }
          bizSet(nb); paint();
        }));
        box.appendChild(r);
      }
      for (const lp of b.lorePend || []) {
        const r = d.createElement('div'); r.className = 'gear';
        r.append(Object.assign(d.createElement('small'), { textContent: '📚 ' + lp.n + ' has no Lorebook entry yet' }),
          S.fightBtn(d, '📚 Add', 'Write a few words – the Lorebook Builder makes the entry', () => bizLoreOffer(host, lp.n, lp.d)));
        box.appendChild(r);
      }
      const list = d.createElement('div');
      list.className = 'members';
      if (!(b.members || []).length) list.appendChild(line('No ' + k.whos + ' yet – 🤝 recruit some.', 'empty'));
      for (const m of b.members || []) {
        const r = d.createElement('div');
        const md = moodOf(m);
        r.className = 'gear' + (m.risk ? ' risk' : '');
        const a = d.createElement('div');
        const nm = d.createElement('strong');
        nm.textContent = moodFace(md) + ' ' + m.n + '  ' + BIZ_TIER[tierOf(m)].st + ' · Lv ' + lvlOf(b, m) + (m.champ ? ' · 🏆' + (m.champ > 1 ? '×' + m.champ : '') : '');
        nm.title = BIZ_TIER[tierOf(m)].n + ' (pays ×' + BIZ_TIER[tierOf(m)].pay + ') · level ' + lvlOf(b, m) + ' after ' + Math.max(0, bizDay(b) - (m.since || 1)) + ' days: +' + Math.round(SENIOR.pay * 100 * (lvlOf(b, m) - 1)) + '% fee, and they expect more';
        const bar = d.createElement('span');
        bar.className = 'moodbar';
        bar.title = moodWord(md) + ' (' + md + '/100)';
        bar.style.setProperty('--m', md + '%');
        bar.style.setProperty('--c', md >= MOOD.happy ? '#69db7c' : md >= 50 ? '#ffd43b' : md >= MOOD.unhappy ? '#ffa94d' : '#ff6b6b');
        const fx = d.createElement('small');
        fx.textContent = moodWord(md) + (md < 50 && m.why ? ' – ' + m.why : '') + ' · +' + Math.round(memberFee(b, m) * moodPay(md) * 10) / 10 + ' 💰/day' + (moodPay(md) > 1 ? ' (tips)' : moodPay(md) < 1 ? ' (pays less)' : '') +
          ' · since day ' + m.since + (m.d ? ' · ' + m.d : '') + (m.risk ? ' · talk to them by day ' + m.risk : '');
        a.append(nm, bar, fx);
        const talked = m.talked === bizDay(b);
        const tb = S.fightBtn(d, '💬', talked ? 'You already talked with ' + m.n + ' today (in the story\'s time)' : 'Talk with ' + m.n + ' – the story tells it; their mood goes up (+' + MOOD.talk + ')', () => {
          const nb = bizGet(); const mm = (nb.members || []).find((y) => y.n === m.n); if (!mm) return;
          const how = moodWord(moodOf(mm)) + (mm.why ? ', because ' + mm.why : '');
          moodSet(mm, moodOf(mm) + MOOD.talk); mm.talked = bizDay(nb);
          if (mm.risk) { mm.risk = 0; const qs = S.getQuests(); for (const q of qs) if (q.biz && !q.done && q.who === mm.n) { q.done = Date.now(); q.left = 0; } S.setQuests(qs); }
          bizLog(nb, '💬 You talked with ' + mm.n + ' – ' + moodFace(mm.mood) + ' ' + moodWord(mm.mood));
          bizSet(nb);
          bizTell('You talk with ' + mm.n + '.', { event: 'take ' + mm.n + ' aside at ' + nb.name + ' and talk with them about how they are doing', about: mm.n + ' is ' + how + (mm.d ? '; ' + mm.d : '') }, host.say);
          paint();
        });
        tb.disabled = talked;
        if (S.partyJoin && S.partyHas) { // 🤝 one of your people at your side (from ⭐ level 5)
          const withYou = S.partyHas(m.n), lock = repLv(b) < REP.champLv;
          const pb = S.fightBtn(d, withYou ? '👋' : lock ? '🔒🤝' : '🤝', withYou ? m.n + ' goes back to ' + b.name + ' (leaves your party)' : lock ? 'From ⭐ level ' + REP.champLv + ' (' + repName(b, REP.champLv) + ') one of your ' + k.whos + ' can come along with you' : 'Take ' + m.n + ' along: they walk with you on the map and fight at your side (your party, up to ' + ((S.PARTY || {}).max || 3) + ')', () => {
            if (withYou) { S.partyLeave(m.n); host.say('👋 ' + m.n + ' goes back to ' + b.name + '.'); paint(); return; }
            if (lock) return;
            const st = bizKind(b).stat;
            if (!S.partyJoin(m.n, { cls: st === 'str' ? 'warrior' : st === 'int' ? 'mage' : st === 'dex' ? 'ranger' : 'bard' })) { host.say('🛡 Your party is full – part ways with someone first.'); return; }
            const nb = bizGet(); const mm = (nb.members || []).find((y) => y.n === m.n); if (mm) { moodSet(mm, moodOf(mm) + 6); bizLog(nb, '🤝 ' + m.n + ' comes along with you'); bizSet(nb); }
            bizTell(m.n + ' comes along with you.', { event: 'ask ' + m.n + ' of ' + b.name + ' to come along and stand at your side', about: m.n + ' is proud to be asked' + (m.d ? '; ' + m.d : '') }, host.say);
            paint();
          });
          pb.disabled = lock && !withYou;
          r.append(a, tb, pb, S.fightBtn(d, '✖', 'Let ' + m.n + ' go', () => { const nb = bizGet(); bizLeave(nb, m.n, 'you let them go'); bizSet(nb); paint(); }));
          list.appendChild(r);
          continue;
        }
        r.append(a, tb, S.fightBtn(d, '✖', 'Let ' + m.n + ' go', () => { const nb = bizGet(); bizLeave(nb, m.n, 'you let them go'); bizSet(nb); paint(); }));
        list.appendChild(r);
      }
      box.appendChild(list);
      // 👔 the staff
      if ((b.staff || []).length) {
        const sl = d.createElement('div');
        sl.className = 'members';
        for (const st of b.staff) {
          const r = d.createElement('div'); r.className = 'gear staff';
          const a = d.createElement('div');
          const md = typeof st.mood === 'number' ? st.mood : 70;
          a.append(Object.assign(d.createElement('strong'), { textContent: moodFace(md) + ' ' + BIZ_STAFF[st.role].icon + ' ' + st.n + ' – ' + staffName(b, st.role) + '  ' + '★'.repeat(st.skill) }),
            Object.assign(d.createElement('small'), { textContent: moodWord(md) + ' · ' + STAFF_TRAIT[st.trait || 'steady'] + ' · wage ' + st.wage + ' 💰/day · ' + BIZ_STAFF[st.role].does }));
          const up = S.fightBtn(d, '💰 +1', 'Raise ' + st.n + '\'s wage to ' + (st.wage + 1) + ' a day – happier (+20)', () => { const nb = bizGet(); const s2 = (nb.staff || []).find((x) => x.n === st.n); if (!s2) return; s2.wage += 1; s2.raised = bizDay(nb); s2.mood = Math.min(100, (s2.mood || 70) + 20); bizLog(nb, '💰 ' + s2.n + '\'s wage is now ' + s2.wage + ' a day'); nb.asks = (nb.asks || []).filter((x) => !(x.n === s2.n && /raise/.test(x.topic))); bizSet(nb); paint(); });
          r.append(a, up, S.fightBtn(d, '✖', 'Let ' + st.n + ' go', () => { const nb = bizGet(); nb.staff = (nb.staff || []).filter((x) => x.n !== st.n); nb.past = [...(nb.past || []), st.n].slice(-60); bizLog(nb, '👋 You let ' + st.n + ' go'); bizSet(nb); paint(); }));
          sl.appendChild(r);
        }
        box.appendChild(sl);
      }

      // the fee
      const fees = d.createElement('div');
      fees.className = 'kinds';
      fees.appendChild(Object.assign(d.createElement('small'), { textContent: 'Fees: ' }));
      BIZ.fees.forEach((f, i) => {
        const fb = S.fightBtn(d, f.n, '×' + f.x + ' income; recruiting ' + (f.d > 0 ? 'harder' : f.d < 0 ? 'easier' : 'as it is') + '; members grow unhappy ' + (i === 2 ? 'often' : i === 0 ? 'rarely' : 'now and then'), () => { const nb = bizGet(); nb.feeLv = i; bizLog(nb, '🏷 Fees set to ' + f.n.toLowerCase()); bizSet(nb); paint(); });
        if ((b.feeLv === 0 || b.feeLv === 2 ? b.feeLv : 1) === i) fb.className = 'on';
        fees.appendChild(fb);
      });
      box.appendChild(fees);
      const acts = row(
        S.fightBtn(d, '🤝 Recruit', 'Win someone over as a ' + k.who + ' – with your stats, told by the AI', () => { view = 'recruit'; who = null; err = ''; paint(); }),
        S.fightBtn(d, '📅 ' + (b.focusDay === bizDay(b) ? 'Today: ' + FOCUS[b.focus || 'work'].icon + ' done' : 'Plan the day'), 'What you spend the day on: work, finding people, training them, spreading the word, or rest – the story tells it (once a story day)', () => { view = 'focus'; err = ''; paint(); }),
        S.fightBtn(d, '🏗 Facilities (' + (b.fac || []).length + ')', 'Buy rooms and equipment – each one appears on the map inside ' + b.name, () => { view = 'fac'; err = ''; paint(); }),
        S.fightBtn(d, '🎉 Promotions', 'Hold a publicity day or a ' + promoName(b, promoFor(b).includes('championship') ? 'championship' : 'contest').toLowerCase() + ' to bring new people in – a quest in steps', () => { view = 'promo'; err = ''; paint(); }),
        S.fightBtn(d, '👔 Staff (' + (b.staff || []).length + ')', 'Hire ' + aAn(staffName(b, 'boss').toLowerCase()) + ' to run it while you are away, a caretaker, a crier', () => { view = 'hire'; hireRole = ''; err = ''; paint(); }),
        S.fightBtn(d, (repLv(b) < REP.branchLv[0] ? '🔒 ' : '') + '🏬 Branches (' + (b.branches || []).length + ')', repLv(b) < REP.branchLv[0] ? 'A second house under your name – from ⭐ level ' + REP.branchLv[0] + ' (' + repName(b, REP.branchLv[0]) + ')' : 'Open and run branches elsewhere in town: more income, your name spread wider', () => { view = 'branch'; err = ''; paint(); }),
        S.fightBtn(d, (repLv(b) < REP.specLv ? '🔒 ' : '') + '🎓 ' + (b.spec ? SPEC[b.spec][1] : 'Specialty'), repLv(b) < REP.specLv ? 'What the place is known for – from ⭐ level ' + REP.specLv + ' (' + repName(b, REP.specLv) + ')' : 'What the place is known for: quality, community or prestige', () => { if (repLv(b) < REP.specLv) { host.say('🔒 A specialty needs ⭐ level ' + REP.specLv + ' (' + repName(b, REP.specLv) + ').'); return; } view = 'spec'; err = ''; paint(); }),
        S.fightBtn(d, '🖼 Gallery (' + (b.art || []).length + ')', 'A painting of ' + b.name + ' for each ⭐ level', () => { view = 'gallery'; err = ''; paint(); }));
      box.appendChild(acts);
      const log = d.createElement('div');
      log.className = 'log bizlog';
      log.textContent = (b.log || []).slice(-6).reverse().map((x) => 'Day ' + x.day + ': ' + x.t).join('\n');
      box.appendChild(log);
      box.appendChild(row(
        ...(pl && host.enter ? [S.fightBtn(d, '🚪 Go inside', 'Open the map inside ' + b.name + ' – its rooms and facilities', () => { const nb = bizGet(); const id = bizInside(nb); bizSet(nb); if (!id) { host.say('Can\'t find ' + b.name + ' on the map.'); return; } close(); host.enter(id); host.say('🚪 Inside ' + b.name + '. 🔎 Zoom out goes back to town.'); })] : []),
        S.fightBtn(d, '🗑 Close it down', 'Give up the business (press twice)', (e) => {
          const t = e.currentTarget;
          if (t.dataset.sure !== '1') { t.dataset.sure = '1'; t.textContent = '🗑 Sure? Press again'; return; }
          S.ownSet('biz', null); bizSync(null); bizSay(bizKind(b).icon + ' ' + b.name + ' is closed.'); paint();
        }),
        S.fightBtn(d, 'Close', '', close)));
    };
    const onBiz = () => { if (box.isConnected && (view === 'main' || view === 'gallery')) paint(); else if (!box.isConnected) bizWatch.delete(onBiz); };
    bizWatch.add(onBiz);
    paint();
    host.parent.appendChild(box);
    S.gearBox = { el: box, parent: host.parent, kind: 'biz' };
  }
  S.parts.biz = '1.6.0';
  }
})();
