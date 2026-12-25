// ==UserScript==
// @name         NovelAI Living Map – Godot bridge
// @namespace    https://novelai.net/
// @version      1.6.0
// @homepageURL  https://github.com/pedromartins175/novelai-illustration-renderer
// @updateURL    https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/nai-godot-bridge.user.js
// @downloadURL  https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/nai-godot-bridge.user.js
// @description  Add-on to the NovelAI Living Map – 🎮 shows the town in the Living Map 3D game window (a Godot program on this computer). Its own street: you walk there, and what you do becomes a turn of your story here, whose text is shown there. Or (started with --map-town) the town of the map.
// @match        https://novelai.net/*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        unsafeWindow
// @connect      127.0.0.1
// @connect      localhost
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';
  const W = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  // Waits for the 🎨 NovelAI Illustration Renderer and the 🗺 Living Map (1.8.1 or newer) – this script is an add-on to them.
  let tries = 0;
  (function wait() {
    const S = W.__NAIIL;
    if (!S || !S.parts || !S.parts.base || !S.parts.map) {
      if (++tries === 150) console.warn('[NovelAI Godot bridge] waiting for: base, map – is the 🗺 Living Map and the 🎨 NovelAI Illustration Renderer installed and on?');
      setTimeout(wait, 200);
      return;
    }
    if (S.parts.godot) return; // already running (installed twice)
    start(S);
  })();
  function start(S) {
  // 🎮 The game window is a program of its own (made with Godot) that listens on this computer only (127.0.0.1).
  // Nothing of the game moves there: the map, the people, the fights and the story stay here. About eight times a second
  // this script tells it what the map looks like right now, and it answers where you walked and what you pressed:
  //   → { open, world? (the whole town: only when it changed or was asked for), people, hero, mood, prompt, hint, pos? (when the map moved you) }
  //   ← { need? ('world'), pos {x, y}, events [ {t:'use'} | {t:'tap', id} | {t:'tile', id} | {t:'close'} | {t:'map'} (open the map again) ] }
  const BR = { url: 'http://127.0.0.1:47811/sync', every: 125, retry: 2500, timeout: 4000 };
  const cfg = { on: S.GM_getValue('godotOn', true) !== false };
  const st = { connected: false, busy: false, seq: 0, sig: '', needWorld: true, applied: null, lastOk: 0, lastTry: 0, fails: 0, sent: 0, ver: '', mode: '' };
  // A tab that lies behind another window (the game's, most often) is "hidden", and the browser slows its clocks down to one beat
  // a second, after five minutes to one a minute. An answer from the game is not a clock: while the tab is hidden the game holds
  // each one back for an eighth of a second (hold → held), and the next round begins when it comes in.
  const asleep = () => { try { return !!W.document.hidden; } catch (e) { return false; } };
  const send = async (body) => { body.hidden = asleep(); if (body.hidden) body.hold = true; const r = await post(body); st.held = !!r.held; return r; };
  const xhr = (typeof GM_xmlhttpRequest !== 'undefined' && GM_xmlhttpRequest) || W.GM_xmlhttpRequest; // eslint-disable-line no-undef
  const post = (body) => new Promise((res, rej) => { try { (W.__godotXhr || xhr)({ method: 'POST', url: BR.url, data: JSON.stringify(body), headers: { 'Content-Type': 'application/json', 'X-NAI-Bridge': '1' }, timeout: BR.timeout,
    onload: (r) => { if (r.status !== 200) { rej(new Error('status ' + r.status)); return; } try { res(JSON.parse(r.responseText)); } catch (e) { rej(e); } }, onerror: () => rej(new Error('no answer')), ontimeout: () => rej(new Error('timeout')) }); } catch (e) { rej(e); } });
  // the whole town, as the game window needs it (everything in % of the map, as the map itself keeps it)
  const LW = 480, LH = 400;
  const worldOf = (v3, w) => {
    const out = { id: w.id, name: w.name, level: w.level, theme: w.theme, th: { build: w.th.build, road: w.th.road, ground: w.th.ground, edge: w.th.edge || '', sea: !!w.th.sea, snowy: !!w.th.snowy, trees: w.th.trees || [], name: w.th.name || '' },
      tiles: w.tiles.map((t) => ({ id: t.id, n: t.n, ic: t.ic, c: t.c, d: t.d, s: t.s, lvl: t.lvl, x: t.x, y: t.y, w: t.w, h: t.h, door: t.door, kind: t.kind, roof: t.roof, wall: t.wall, solid: t.solid, foot: t.foot, here: t.here, dz: t.dz, biz: t.biz })),
      portal: w.portal, chest: w.chest, roads: [], trees: [] };
    if (w.level === 'town' && S.mapPaintTown) { try { const doc = v3.board.ownerDocument, cv = doc.createElement('canvas');
      const up = S.mapPaintTown(cv, LW, LH, w.tiles.map((t) => Object.assign({}, t.raw, { px: (t.x / 100) * LW, py: (t.y / 100) * LH, ps: (t.w / 100) * LW })), w.id, w.theme, { flat: true });
      out.roads = (up.roads || []).map((r) => ({ x: r.x / LW * 100, y: r.y / LH * 100, w: r.w / LW * 100, h: r.h / LH * 100 })); out.trees = (up.trees || []).map((t) => ({ x: t.x / LW * 100, y: t.y / LH * 100, s: t.s, type: t.type })); } catch (e) { console.error('[NovelAI Godot bridge]', e); } }
    return out;
  };
  const sigOf = (w) => JSON.stringify([w.id, w.level, w.theme, w.tiles.map((t) => [t.id, t.n, t.ic, t.c, t.s, t.lvl, Math.round(t.x), Math.round(t.y), t.dz, t.biz ? 1 : 0, t.kind]), w.portal ? 1 : 0, w.chest ? [Math.round(w.chest.x), Math.round(w.chest.y)] : 0]);
  // 📖 The game window with its own town ("native"): nothing of the map goes there. It sends what you do as a turn of the
  // story ({t:'turn', kind:'do'|'say', text, event?, about?}); this script puts it in ✍️ Your turn (with event/about the AI
  // writes it into the story itself), and tells the game window the new text of the story once it has stopped growing.
  const nat = { len: -1, end: null, txt: '', at: 0, shown: -1, err: '', note: '' };
  // 🖼 The picture of the scene: the 🎨 renderer draws it as always (nothing changes in what it draws or when); the newest one
  // is sent to the game window once, as a JPEG no wider than 1280. { pic: {id, drawing, err}, image?: {id, jpg, w, h} }
  const pic = { url: '', id: '', jpg: '', w: 0, h: 0, busy: false, sentAt: 0, checked: 0, n: 0 };
  const picLook = async () => {
    if (pic.busy || !S.sceneNowUrl) return; pic.busy = true;
    try { const url = await S.sceneNowUrl();
      if (url && url !== pic.url) {
        const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('the picture could not be read')); i.src = url; });
        const k = Math.min(1, 1280 / img.naturalWidth), cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        pic.jpg = cv.toDataURL('image/jpeg', 0.9).split(',')[1] || ''; pic.w = cv.width; pic.h = cv.height; pic.url = url; pic.id = 'p' + (++pic.n) + '-' + Date.now().toString(36);
      } } catch (e) { console.error('[NovelAI Godot bridge]', e); }
    pic.busy = false;
  };
  const picJobs = () => { let drawing = false, err = ''; try { if (S.jobs) for (const j of S.jobs.values()) { if (j.state === 'loading') drawing = true; else if (j.state === 'error' && !err) err = String(j.msg || ''); } } catch (e) { /* no jobs */ } return { drawing, err: drawing ? '' : err }; };
  // 🤝 What the game asks the NovelAI side (Living World 1.11+) outside of a turn: { t:'ask', id, what, … } goes there as a
  // { bizbond } request, one at a time and never while a turn is being written; the answer goes back in "answers" until the
  // game says it has it ("got": [ids]). A game window that never asks sees nothing new of this but the story's id.
  const ASK = { wait: 75000, hello: 20000, noPanel: 6000, keep: 300000 };
  const ask = { q: [], now: null, out: [], known: [], n: 0, story: '', turnAt: 0, turnLen: 0, moved: 0 };
  const askDone = (e, data) => { ask.out.push({ id: e.id, data, at: Date.now() }); if (ask.out.length > 24) ask.out.shift(); };
  const askReset = () => { ask.q.length = 0; ask.now = null; ask.out.length = 0; ask.known.length = 0; ask.turnAt = 0; };
  const askTake = (r, text) => {
    if (Array.isArray(r.got) && r.got.length) { const g = r.got.map(String); ask.out = ask.out.filter((a) => !g.includes(a.id)); }
    for (const e of r.events || []) { if (!e || e.t !== 'ask' || !e.id || !e.what || ask.known.includes(String(e.id))) continue;
      const f = Object.assign({}, e, { id: String(e.id), at: Date.now() }); delete f.t;
      if (f.what === 'mark') f.tail = text.replace(/\s+/g, ' ').trim().slice(-300); // the talk begins HERE – by the time it is this one's turn, the story may have gone on
      ask.known.push(f.id); if (ask.known.length > 200) ask.known.shift(); ask.q.push(f); if (ask.q.length > 40) askDone(ask.q.shift(), { err: 'too many requests' }); }
  };
  const askStory = () => { let k = ''; try { k = (S.storyKey && S.storyKey()) || ''; if (!S.storyKeySolid) k = ''; } catch (e) { k = ''; }
    k = String(k).replace(/^id:/, '');
    if (k && ask.story && k !== ask.story) { for (const e of (ask.now ? [ask.now] : []).concat(ask.q)) askDone(e, { err: 'another story was opened' }); ask.q.length = 0; ask.now = null; ask.turnAt = 0; }
    if (k) ask.story = k; return k; };
  const askPump = (text) => {
    const now = Date.now();
    ask.out = ask.out.filter((a) => now - a.at < ASK.keep);
    if (ask.now) { const e = ask.now, a = S.readMapAnswer && S.readMapAnswer(e.nid);
      if (a) { askDone(e, a); ask.now = null; } else if (now - e.sent > (e.what === 'hello' ? ASK.hello : ASK.wait)) { askDone(e, { err: 'timeout' }); ask.now = null; }
      return; }
    if (turn.q.length || (turn.now && turn.now.phase === 'ask')) return;
    if (ask.turnAt) { // a turn goes first: until its text is in the story (the map script reads its own answer from the same place)
      if (!ask.moved && text.length !== ask.turnLen) ask.moved = now;
      if (ask.moved ? now - ask.moved < 1500 : now - ask.turnAt < 32000) return;
      ask.turnAt = 0; }
    const e = ask.q[0]; if (!e) return;
    const nid = 'gb' + (++ask.n) + '-' + now.toString(36), body = Object.assign({}, e, { id: nid }); delete body.at;
    if (e.what === 'hello' || e.what === 'mark') body.story = askStory();
    if (e.what === 'judge') { const next = ask.q.find((x) => x.what === 'mark'); if (next) body.end = next.tail; } // (another talk has begun since)
    let ok = false; try { ok = !!(S.sendCastRequest && S.sendCastRequest({ bizbond: body })); } catch (err) { console.error('[NovelAI Godot bridge]', err); }
    if (ok) { ask.q.shift(); e.nid = nid; e.sent = now; ask.now = e; }
    else { if (!e.tried) e.tried = now; if (now - e.tried > ASK.noPanel) { ask.q.shift(); askDone(e, { err: 'no panel' }); } } // (the panel is redrawn now and then)
  };
  // ✍️ What you do in the game window goes to the story one thing at a time: the next one waits until the last is written to its end.
  //   'ask': Living World writes your move into the story ({fightline} with cont: it does not go on by itself) → 'gen': ▶ Continue
  //   story is pressed here, once, and NovelAI writes → done, when the text has stopped growing. body.busy tells the game window
  //   so; body.stalled that nothing came ({why}) – it offers to press ▶ Continue story again ({t:'continue'}).
  const TURN = { ask: 45000, gen: 30000, quiet: 2200, last: 150000 };
  const turn = { q: [], now: null, stalled: null, n: 0 };
  // The text that came after `was` (a story as it stood before): found by its words, never by its length – NovelAI takes the top of a
  // long story off the page while the end grows. null: nothing of it is there any more.
  const since = (was, now) => {
    const a = String(was).replace(/\s+/g, ' ').trim(), b = String(now).replace(/\s+/g, ' ').trim();
    if (!a) return b;
    for (const n of [300, 150, 70, 35]) { const t = a.slice(-n), at = b.lastIndexOf(t); if (at >= 0) return b.slice(at + t.length).trim(); }
    return null;
  };
  const pressContinue = () => { const c = S.findTurnControls && S.findTurnControls(S.liveViewer && S.liveViewer()); if (!c || !c.cont) return false; c.cont.click(); return true; };
  const NO_BOX = 'Can\'t find the ✍️ Your turn box on the NovelAI page – open your story and keep the script\'s 🎨 Illustration panel open.';
  const turnEnd = (why) => { const t = turn.now; turn.now = null; if (why) { turn.stalled = { id: t.n, why }; } };
  const turnPlain = (t, text) => { // the move as it is, through ✍️ Your turn: the Story Illustrator adds it and goes on itself
    if (!S.sendTurn(S.liveViewer && S.liveViewer(), t.text, t.kind)) { nat.err = NO_BOX; turnEnd(''); return; }
    t.phase = 'gen'; t.base = text; t.own = t.text.length + 60; t.at = Date.now(); t.moved = 0; t.plain = true; };
  const turnStart = (t, text) => {
    turn.now = t; turn.stalled = null; t.n = ++turn.n; t.at = t.born = Date.now(); t.last = text; t.changed = t.at;
    ask.turnAt = t.at; ask.turnLen = text.length; ask.moved = 0; nat.at = t.at;
    if (t.cont) { t.phase = 'gen'; t.base = text; t.own = 0; if (!pressContinue()) { nat.err = NO_BOX; turnEnd(''); } return; }
    if (!t.event || !S.sendCastRequest || !S.scriptAtLeast || !S.scriptAtLeast(3, 34) || !(S.findTurnControls && S.findTurnControls(S.liveViewer && S.liveViewer()))) { turnPlain(t, text); return; }
    const hint = S.takeHint ? S.takeHint() : ''; t.phase = 'ask'; t.id = 'gt' + t.n + '-' + t.at.toString(36); t.hint = hint;
    if (!S.sendCastRequest({ fightline: { id: t.id, event: t.event.slice(0, 260), about: t.about.slice(0, 900), hint, cont: 1, until: t.at + TURN.ask - 3000 } })) { if (hint) S.GM_setValue('sceneHint', hint); turnPlain(t, text); }
  };
  const turnTake = (r) => { for (const e of r.events || []) {
    if (e.t === 'continue') { if (!turn.now) { turn.stalled = null; turn.q.unshift({ cont: true, text: '', event: '', about: '' }); } continue; }
    if (e.t !== 'turn' || !String(e.text || '').trim()) continue;
    if (turn.q.length < 12) turn.q.push({ kind: e.kind === 'say' ? 'say' : 'do', text: String(e.text), event: String(e.event || ''), about: String(e.about || '') }); } };
  const turnPump = (text) => {
    const now = Date.now(), t = turn.now;
    if (!t) { if (turn.q.length) turnStart(turn.q.shift(), text); return; }
    if (text !== t.last) { t.last = text; t.changed = now; }
    if (t.phase === 'ask') {
      const a = S.readMapAnswer && S.readMapAnswer(t.id);
      if (a && a.ok) { t.phase = 'gen'; t.at = now; t.line = String(a.line || ''); t.base = null; t.press = !!a.cont; }
      else if (a || now - t.at > TURN.ask) { if (a && /out of ai tokens/i.test(String(a.err))) nat.note = 'tokens'; if (t.hint) S.GM_setValue('sceneHint', t.hint); turnPlain(t, text); }
      return;
    }
    if (t.base === null) { // the move is in the story: from here on the rest is NovelAI's
      const seen = t.line && since(t.line, text) !== null; if (!seen && now - t.at < 3000) return;
      t.base = text; t.own = 0;
      if (t.press) { t.at = now; if (!pressContinue()) { turnEnd('no button'); return; } }
      else { const more = t.line ? since(t.line, text) : ''; t.moved = more && more.length > 20 ? now : 0; } // (a Living World before 1.13 goes on by itself)
      return;
    }
    const more = since(t.base, text);
    if (t.plain && !t.first && text !== t.base) t.first = now; // (your own line comes in at one stroke: whatever changes after that is NovelAI writing, however short)
    if (!t.moved && ((t.first && t.changed > t.first + 150) || (more === null ? text !== t.base : more.length > t.own))) t.moved = now;
    if (t.moved && now - t.changed > TURN.quiet) { turnEnd(''); return; }
    if (!t.moved && !t.press && !t.plain && !t.cont && now - t.at > 9000) { t.press = true; t.at = now; pressContinue(); return; } // (…or could not: NovelAI let it do so three times only)
    if (!t.moved && now - Math.max(t.at, t.changed) > TURN.gen) { turnEnd('nothing came'); return; }
    if (now - t.born > TURN.last + TURN.ask) turnEnd('');
  };
  const tickNative = async () => {
    const text = String((S.storyText && S.storyText()) || ''), now = Date.now();
    if (text !== nat.txt) { nat.txt = text; nat.len = text.length; nat.at = now; }
    const settled = now - nat.at > 2200;
    const cd = (S.readCastData && S.readCastData()) || (S.lb && S.lb.castData) || null;
    const body = { v: 1, seq: ++st.seq, native: true, ready: !!(S.findTurnControls && S.findTurnControls(S.liveViewer && S.liveViewer())), heroName: (cd && cd.hero) || '', story: { len: text.length, settled } };
    if (settled && text && (text.length !== nat.shown || (nat.end !== null && text.slice(-120) !== nat.end))) body.story.tail = text.slice(-6000); // (…and the same length may still be another text)
    turnPump(text); body.busy = !!turn.now || turn.q.length > 0; if (turn.stalled) body.stalled = turn.stalled;
    if (nat.note) { body.note = nat.note; nat.note = ''; }
    if (nat.err) { body.turnError = nat.err; nat.err = ''; }
    if (nat.taken) { body.taken = nat.taken; nat.taken = null; } // (the game asked which of its names the story has already)
    body.storyId = askStory(); // (known for sure, else "")
    askPump(text); if (ask.out.length) body.answers = ask.out.map((a) => ({ id: a.id, data: a.data }));
    if (now - pic.checked > 700) { pic.checked = now; picLook(); }
    body.pic = Object.assign({ id: pic.id }, picJobs());
    if (pic.jpg && nat.picHas !== pic.id && now - pic.sentAt > 3000) { body.image = { id: pic.id, jpg: pic.jpg, w: pic.w, h: pic.h }; pic.sentAt = now; }
    const r = await send(body); askTake(r, text);
    if (typeof r.pic === 'string') nat.picHas = r.pic; st.sent++; st.lastOk = Date.now(); st.mode = r.mode || 'map';
    if (typeof r.shown === 'number') nat.shown = r.shown; nat.end = typeof r.end === 'string' ? r.end : null;
    if (Array.isArray(r.names) && r.names.length) { const hay = text.toLowerCase(); nat.taken = r.names.slice(0, 400).map(n => String(n)).filter(n => /^[A-Za-z]{2,24}$/.test(n) && new RegExp('\\b' + n.toLowerCase() + '\\b').test(hay)); }
    turnTake(r);
  };
  const round = async () => {
    if (!cfg.on || st.busy) return;
    const now = Date.now(); if (!st.connected && now - st.lastTry < BR.retry) return;
    st.busy = true; st.lastTry = now;
    try {
      if (st.mode === 'native') { await tickNative(); st.fails = 0; st.busy = false; return; }
      const ui = S.mapUi, v3 = ui && ui.v3, body = { v: 1, seq: ++st.seq, open: !!v3 };
      let w = null;
      if (v3) { w = v3.world(); const sig = sigOf(w);
        if (sig !== st.sig || st.needWorld) { body.world = worldOf(v3, w); st.sig = sig; st.needWorld = false; st.applied = null; }
        body.map = w.id; body.level = w.level; body.place = w.name; body.editing = !!w.editing;
        body.mood = S.GM_getValue('mapAlive', true) === false ? { time: 'day', sky: 'clear' } : w.mood;
        body.hero = { name: w.hero.name, look: w.hero.look };
        body.people = v3.people(); body.prompt = v3.prompt ? v3.prompt() : ''; body.hint = v3.hint ? v3.hint() : ''; body.card = v3.hasCard();
        body.fight = !!(S.fight && S.fight.el && v3.board.contains(S.fight.el));
        // the map moved you itself (a door, a click, the keys in the browser): the game window follows
        const p = v3.pos; if (!st.applied || Math.abs(p.x - st.applied.x) + Math.abs(p.y - st.applied.y) > 0.02) body.pos = { x: p.x, y: p.y, tp: !st.applied || Math.hypot(p.x - st.applied.x, (p.y - st.applied.y) / 1.2) > 7 };
      }
      const at0 = v3 ? { x: v3.pos.x, y: v3.pos.y } : null;
      const r = await send(body); st.sent++; st.mode = r.mode || 'map';
      if (st.mode === 'native') { if (!st.connected) { askReset(); askTake(r, String((S.storyText && S.storyText()) || '')); turnTake(r); } if (!st.connected) { st.connected = true; st.fails = 0; st.ver = r.ver || ''; chip(); if (S.mapUi && S.mapUi.say) S.mapUi.say('🎮 The game window is connected. It has its own street: what you do there becomes a turn of this story.'); } st.lastOk = Date.now(); st.needWorld = true; st.applied = null; st.busy = false; return; }
      if (!st.connected) { st.connected = true; st.fails = 0; st.ver = r.ver || ''; S.map3dHold = true; chip(); if (S.mapUi && S.mapUi.say) S.mapUi.say('🎮 The game window is connected: the town is shown there. Walk there or here – E, the people and the doors work in both.'); }
      st.lastOk = Date.now();
      if (r.need === 'world') st.needWorld = true;
      const ui2 = S.mapUi, v = ui2 && ui2.v3;
      if (v && ui2 === ui && w && w.level === 'town') {
        const still = at0 && Math.abs(v.pos.x - at0.x) + Math.abs(v.pos.y - at0.y) < 0.02; // (you started to walk here while the answer was on its way: your walk comes first)
        if (r.pos && typeof r.pos.x === 'number' && !body.pos && still) { if (v.setPos && v.setPos(r.pos.x, r.pos.y)) st.applied = { x: v.pos.x, y: v.pos.y }; }
        else if (body.pos) st.applied = { x: body.pos.x, y: body.pos.y };
        for (const e of r.events || []) { try { if (e.t === 'use') v.use(); else if (e.t === 'tap') v.tapNpc(String(e.id)); else if (e.t === 'tile') v.tapTile(String(e.id)); else if (e.t === 'close') v.closeCard(); } catch (err) { console.error('[NovelAI Godot bridge]', err); } }
      } else if (v && body.pos) st.applied = { x: body.pos.x, y: body.pos.y };
      // the map is closed here (after you act, one screen shows the story instead): walking in the game window opens it again
      if (!v && (r.events || []).some((e) => e.t === 'map')) { const b = W.document.querySelector('.nai-il-mapbtn'); if (b) b.click(); }
    } catch (e) {
      if (st.connected) { st.fails++; if (st.fails >= 4) { st.connected = false; st.mode = ''; st.needWorld = true; st.applied = null; S.map3dHold = false; chip(); if (S.mapUi && S.mapUi.say) S.mapUi.say('🎮 The game window is gone – the map carries on here. Start it again and it connects by itself.'); } }
    }
    st.busy = false;
  };
  const tick = async () => {
    if (st.loop) return; st.loop = true;
    try { let bad = 0;
      do { st.held = false; const f = st.fails; await round(); if (st.connected && st.fails > f) { if (++bad > 3) break; } else { bad = 0; if (!st.held) break; } } while (cfg.on && st.connected && asleep());
    } finally { st.loop = false; }
  };
  // a small light on the map: is the game window there?
  let chipEl = null;
  const chip = () => {
    const ui = S.mapUi; if (!ui || !ui.v3) return; const d = ui.doc, board = ui.v3.board;
    if (!chipEl || chipEl.ownerDocument !== d) { chipEl = d.createElement('button'); chipEl.type = 'button'; chipEl.className = 'nai-il-godot-chip';
      chipEl.style.cssText = 'position:absolute;left:8px;bottom:8px;z-index:7;font:600 11px sans-serif;padding:4px 9px;border-radius:9px;border:1px solid rgba(255,255,255,.3);background:rgba(14,17,27,.82);color:#fff;cursor:pointer';
      for (const ev of ['pointerdown', 'pointerup']) chipEl.addEventListener(ev, (e) => e.stopPropagation());
      chipEl.addEventListener('click', (e) => { e.stopPropagation(); cfg.on = !cfg.on; S.GM_setValue('godotOn', cfg.on); if (!cfg.on) { st.connected = false; st.mode = ''; st.needWorld = true; st.applied = null; S.map3dHold = false; } chip(); if (ui.say) ui.say(cfg.on ? '🎮 Looking for the game window (Living Map 3D, the Godot program) on this computer…' : '🎮 The game window is not used any more. Click again to look for it.'); }); }
    if (chipEl.parentNode !== board) board.appendChild(chipEl);
    chipEl.textContent = !cfg.on ? '🎮 Game window: off' : st.connected ? '🎮 Game window: connected' : '🎮 Game window: not running';
    chipEl.title = 'The Living Map 3D game window (a Godot program on this computer). ' + (st.connected ? (st.mode === 'native' ? 'Connected – what you do on its street becomes a turn of this story.' : 'Connected – the town is shown there.') : cfg.on ? 'Start the program and it connects by itself.' : 'Click to use it.');
    chipEl.style.borderColor = st.connected ? '#3dff9e' : 'rgba(255,255,255,.3)';
  };
  setInterval(tick, BR.every);
  try { W.document.addEventListener('visibilitychange', () => { tick(); }); } catch (e) { /* its clock comes round by itself */ }
  setInterval(chip, 1500);
  S.godot = { state: () => Object.assign({ on: cfg.on }, st), url: BR.url };
  S.parts.godot = '1.6.0';
  }
})();
