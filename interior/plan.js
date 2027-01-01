// 📐 From a list of rooms to a building: rows of rooms, doors so that every room can be reached, furniture that never stands in the way.
// The same rooms always give the same plan. Needs KINDS of art.js for the sizes of the furniture.
// rooms: [{ id, n: name, k: kind, s: 's'|'m'|'l', d: description, f: [furniture asked for], to: name of the room it opens on }]
const STYLES = {
  in_wood: { floor: ['planks'], face: ['plaster'], top: ['wood'], wet: ['tiles', '#b9c8c6', '#cfdbd8'], post: '#8a5a34' },
  in_stone: { floor: ['flags'], face: ['ashlar'], top: ['slab', '#6f747e'], wet: ['flags', '#a3adb3'], post: '#7b4f2d' },
  in_modern: { floor: ['planks', '#c79f6e'], face: ['paint', '#e3ddd0'], top: ['slab', '#8e9299'], wet: ['tiles'], post: '#e9e6df' },
  in_japan: { floor: ['tatami'], face: ['timber'], top: ['wood'], wet: ['flags', '#9aa0a0'], post: '#5b3a24' },
  in_school: { floor: ['planks', '#cda873'], face: ['paint', '#ece6d2', '#8fb09a'], top: ['slab', '#8b8f86'], wet: ['tiles'], post: '#b98a52' },
  in_scifi: { floor: ['metal'], face: ['panel'], top: ['slab', '#39414f'], wet: ['metal', '#7b8698'], post: '#8fa0b8' },
  in_cave: { floor: ['earth'], face: ['rock'], top: ['rock', 'cave'], wet: ['earth', '#4c5658'], post: '#6d6a64' },
  crypt: { floor: ['cobble'], face: ['brick'], top: ['slab', '#4c4b52'], wet: ['cobble'], post: '#6d6a64' }, // (a cave somebody built: crypts, sewers, ruins)
};
// size of a room by kind (blocks), how public it is (the way in leads through public rooms), its furniture:
// 'name' at the back wall · '<' left · '>' right · '.' in the middle · '_' at the front · '*' any free edge · '=' composed (see GROUPS)
const ROOM = {
  entry: [6, 5, 9, ['shoes', '_doormat', '*plant', '>lamp']], living: [9, 6, 6, ['=lounge', 'shelf', '*plant', '>lamp', 'dresser', '*plant']],
  kitchen: [8, 5, 3, ['=kitchen', '=table']], bed: [7, 5, 0, ['bed', 'nightstand', 'wardrobe', '=desk', '*plant']],
  bath: [6, 5, 0, ['shower', 'basin', 'toilet', 'washer', '*basket', '=mat']], store: [7, 5, 0, ['boxes', 'boxes', '*crate', '*barrel', '*sacks', '*crate']],
  study: [7, 5, 2, ['shelf', 'shelf', '=desk', '>lamp', '*plant', 'shelf']], forge: [8, 6, 5, ['furnace', '.anvil', 'workbench', '*barrel', '*crate', 'weapons']],
  bar: [12, 8, 8, ['=bar', '=table', '=table', '*barrel', '*plant']], counter: [12, 7, 8, ['=shop', 'goods', '*plant']],
  stairs: [5, 5, 4, ['stairs', '*plant']], throne: [10, 8, 5, ['=throne', '*candles', '*candles', '=pews']], cell: [5, 5, 0, ['_hay', '*barrel']],
  garden: [10, 6, 1, ['tree', '.pond', '*flowers', '*lantern', '*flowers', 'pew', '*flowers']], class: [11, 7, 3, ['=class', '*plant', 'shelf']],
  tech: [9, 6, 3, ['console', 'server', 'server', 'console', '.console', '*server']], dojo: [11, 7, 7, ['=mats', 'weapons', '*dummy', '*dummy', 'weights', 'lockers']],
  clinic: [8, 6, 2, ['medbed', 'dresser', 'medbed', 'basin', '*plant']], room: [7, 5, 2, ['dresser', '=table', '*plant', 'shelf']], hall: [0, 3, 10, ['*plant', '*plant']],
};
const SWAP = { // the same piece in another world
  in_japan: { bed: 'futon', sofa: 'kotatsu', lounge: 'tea', shower: 'bathtub', lamp: 'lantern', wardrobe: 'dresser', doormat: 'doormat', table: 'tea' },
  in_wood: { shower: 'bathtub', washer: 'barrel', tv: 'fireplace', fridge: 'boxes', stove: 'cauldron', cooler: 'barrel', magazines: 'sacks', lockers: 'chest', weights: 'chest', register: 'display', toilet: 'basket', desk: 'writing', goods: 'wares' },
  in_stone: { shower: 'bathtub', washer: 'barrel', tv: 'fireplace', fridge: 'boxes', stove: 'cauldron', cooler: 'barrel', magazines: 'sacks', lockers: 'chest', weights: 'chest', register: 'display', toilet: 'basket', lamp: 'candles', desk: 'writing', goods: 'wares' },
  in_scifi: { shelf: 'server', fireplace: 'console', lamp: 'server', dresser: 'lockers', bottles: 'vending' },
  in_modern: {}, in_school: {},
};
SWAP.in_cave = SWAP.crypt = { ...SWAP.in_stone, lantern: 'torch', plant: 'rubble', tree: 'stalagmite', flowers: 'mushrooms' };
const WORDS = [
  ['mushrooms', /mushroom|fungus|fungi/], ['crystals', /crystal|gem vein/], ['rubble', /rubble|collapsed|debris/], ['bones', /\bbones?\b|skeleton|skull/], ['stalagmite', /stalagmite|stalactite/], ['bars', /\bbars of\b|iron bars|prison cell/], // furniture named in a description
  ['piano', /piano|organ\b/], ['fireplace', /fireplace|hearth/], ['bathtub', /bath ?tub|\btub\b/], ['pool', /hot spring|onsen|pool|hot bath|large bath/], ['shower', /shower/], ['tv', /\btv\b|television/],
  ['arcade', /arcade|game machine/], ['vending', /vending/], ['weapons', /weapon|sword|spear|armou?r/], ['dummy', /dumm(y|ies)/], ['weights', /weights|dumbbell|gym/], ['mats', /\bmats?\b|sparring/], ['altar', /altar/], ['throne', /throne/],
  ['shelf', /book/], ['cauldron', /cauldron|cooking pot|stew/], ['screen', /folding screen|byobu/], ['chest', /chest\b|treasure/], ['barrel', /barrel|keg/], ['sacks', /sack|grain|rice bag/], ['medbed', /hospital|sick ?bed|infirm|patient/],
  ['anvil', /anvil/], ['furnace', /furnace|forge/], ['workbench', /work ?bench/], ['tree', /tree|sakura|cherry/], ['pond', /pond|koi/], ['flowers', /flower/], ['candles', /candle/], ['display', /display case|showcase|jewel/], ['cooler', /drinks fridge|cooler|refrigerated/],
  ['magazines', /magazine|manga|comic/], ['console', /console|control panel|monitors/], ['server', /server/], ['lockers', /locker/], ['sofa', /sofa|couch/], ['kotatsu', /kotatsu/], ['plant', /plants?\b/], ['bed', /\bbeds?\b|bunk/], ['stairs', /\bstairs|staircase/],
];
const phraseIn = (n) => { const own = /['’]s\b|^(the|my|your|his|her|our)\b/i.test(n), t = own ? n.replace(/^The\b/, 'the') : 'the ' + (/^[A-Z][a-z]+( [a-z]+)*$/.test(n) ? n[0].toLowerCase() + n.slice(1) : n); return 'in ' + t; };
const kindOfRoom = (r) => { const t = (r.n + ' ' + (r.d || '')).toLowerCase(); if (/dojo|training (hall|room)|gym\b|sparring/.test(r.n.toLowerCase())) return 'dojo'; if (/infirmary|clinic|sick ?bay|med ?bay|nurse|hospital|ward\b/.test(t)) return 'clinic'; return ROOM[r.k] ? r.k : 'room'; };

function rowLayout(rooms, style, seed, o) { // o: { upper: a floor without a way out }
  const rnd = seeded([...String(seed || 'plan')].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619), 2166136261));
  if (o.upper && rooms.length > 1 && rooms.length < 6) rooms = [{ id: 'h:landing', n: o.below ? 'Cellar passage' : 'Landing', k: 'hall', s: 'm', auto: 1, kw: Math.max(7, rooms.length * 3), kh: 4 }].concat(rooms);
  const R0 = rooms.slice(0, 16).map((r) => { const kind = kindOfRoom(r), b = ROOM[kind], q = { s: 0.8, m: 1, l: 1.3, xl: 1.45 }[r.s] || 1; return { ...r, kind, w: r.kw || Math.max(5, Math.round(b[0] * q)), h: r.kh || Math.max(4, Math.round(b[1] * (q > 1 ? 1.2 : q))), pub: b[2] }; });
  if (!R0.length) R0.push({ id: '', n: 'Room', kind: 'room', k: 'room', w: 8, h: 6, pub: 2 });
  // ---- rows: the public rooms at the front, the private ones behind; a hallway between them when there are many
  const byPub = R0.slice().sort((a, b) => b.pub - a.pub), sum = (l) => l.reduce((a, r) => a + r.w + 1, 0), total = sum(R0);
  let front = [], back = [];
  if (R0.length < 3 && total < 26) front = byPub.slice();
  else for (const r of byPub) (!front.length || (sum(front) < total / 2 - r.w * 0.45 && r.kind !== 'garden') ? front : back).push(r);
  if (!back.length && front.length > 2) back = front.splice(Math.ceil(front.length / 2));
  const many = R0.length > 5, like = (a, b) => a && b && ((a.to && a.to.toLowerCase() === b.n.toLowerCase()) || (b.to && b.to.toLowerCase() === a.n.toLowerCase()) ? 5 : a.kind === 'kitchen' && /living|bar|room/.test(b.kind) ? 2 : a.kind === 'bath' && b.kind === 'bed' ? 2 : 0);
  const lay = (list, W) => { // widths stretched to the width of the building, but no room beyond half again its size
    const extra = W - (sum(list) - 1), base = list.reduce((a, r) => a + r.w, 0); let used = 0, x = 1;
    return list.map((r, i) => { const e = i === list.length - 1 ? extra - used : Math.round((extra * r.w) / base); used += e; const w = Math.min(r.w + e, Math.round(r.w * 1.35)); const o = { ...r, x, w }; x += w + 1; return o; });
  };
  const over = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const W = Math.max(sum(front), sum(back), many ? 20 : 0) - 1;
  let best = null;
  for (let t = 0; t < 160; t++) { // the order in a row: rooms that belong together touch
    const mix = (l) => l.map((r) => [rnd(), r]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), f = lay(mix(front), W), b = lay(mix(back), W); let sc = 0;
    for (let i = 1; i < f.length; i++) sc += like(f[i], f[i - 1]) + like(f[i - 1], f[i]); for (let i = 1; i < b.length; i++) sc += like(b[i], b[i - 1]) + like(b[i - 1], b[i]);
    if (!many) for (const u of b) { let good = -9; for (const v of f) if (over(u, v) >= 3) good = Math.max(good, v.pub > 2 ? 3 : 0); sc += good; for (const v of f) if (over(u, v) >= 3) sc += like(u, v) + like(v, u); }
    const mid = f.findIndex((r) => r.id === byPub[0].id); sc -= Math.abs(mid - (f.length - 1) / 2) * 0.5;
    if (!best || sc > best.sc) best = { sc, f, b };
  }
  const rows = [];
  if (best.b.length) rows.push(best.b);
  if (many && best.b.length) rows.push([{ id: 'h:hall', n: 'Hallway', k: 'hall', kind: 'hall', auto: 1, x: 1, w: W, h: 3, pub: 10 }]);
  rows.push(best.f);
  let y = 3; for (const row of rows) { const h = Math.max(...row.map((r) => r.h)); for (const r of row) { r.y = y; r.h = h; } y += h + 3; }
  const all = rows.flat(), width = Math.max(...all.map((r) => r.x + r.w)) + 1, height = y - 1;
  // ---- doors: from the way in, each room is joined through the most public neighbour
  const root = rows[rows.length - 1].slice().sort((a, b) => b.pub - a.pub)[0], doors = [], links = [], inSet = new Set([root]);
  const taken = (x, yy) => doors.some((d) => d[3] === 3 && d[1] === yy && Math.abs(d[0] - x) < 3);
  const join = (a, b) => { // a doorway between two rooms that touch; null when there is no place for it
    const [u, v] = a.y <= b.y ? [a, b] : [b, a];
    if (u.y === v.y) { const [l, r] = u.x < v.x ? [u, v] : [v, u]; if (r.x - (l.x + l.w) !== 1) return null; const dy = u.y + Math.max(1, Math.floor(u.h / 2)); return [l.x + l.w, Math.min(dy, u.y + u.h - 2), 1, 2]; }
    if (v.y - (u.y + u.h) !== 3) return null;
    const a0 = Math.max(u.x, v.x) + 1, a1 = Math.min(u.x + u.w, v.x + v.w) - 2; if (a1 < a0) return null;
    const c = Math.round((a0 + a1) / 2), wide = a1 - a0 > 4 && Math.min(a.pub, b.pub) > 4 ? 2 : 1;
    for (let k = 0; k <= a1 - a0 + 1; k++) for (const x of [c + k, c - k]) if (x >= a0 && x + wide - 1 <= a1 && !taken(x, u.y + u.h)) return [x, u.y + u.h, wide, 3]; return null;
  };
  const add = (a, b) => { const d = join(a, b); if (d) { doors.push(d); links.push([a, b, d]); } return !!d; };
  while (inSet.size < all.length) {
    let pick = null;
    for (const a of inSet) for (const b of all) if (!inSet.has(b)) { const d = join(a, b); if (!d) continue; const cost = (a.pub < 2 ? 9 - a.pub : 3 - a.pub * 0.2) + (a.y === b.y ? 0.6 : 0) - like(a, b) - like(b, a) + (b.pub > 4 ? -1 : 0); if (!pick || cost < pick.cost) pick = { cost, a, b }; }
    if (!pick) break; add(pick.a, pick.b); inSet.add(pick.b);
  }
  for (const a of all) for (const b of all) if (a !== b && a.to && a.to.toLowerCase() === b.n.toLowerCase() && !links.some((l) => l.includes(a) && l.includes(b))) add(a, b);
  const ew = root.w > 6 ? 2 : 1; let ex = root.x + Math.floor((root.w - ew) / 2);
  return { rooms: all.map((r) => ({ id: r.id, x: r.x, y: r.y, w: r.w, h: r.h, ...(r.auto ? { hall: r.n } : {}) })), doors: links.map(([a, b, d]) => ({ a: a.id, b: b.id, v: d[3] === 3 ? 1 : 0, p: d[3] === 3 ? d[0] : d[1], w: d[3] === 3 ? d[2] : 2 })), exit: o.upper ? null : { r: root.id, x: ex, w: ew }, things: [] };
}
// floor and walls of a room by its kind and the world it is in
function dress(r, style) {
  if (style === 'in_cave' || style === 'crypt') { if (r.kind === 'garden') r.floor = ['grass', '#4d6b46']; return r; }
  const st = STYLES[style] || STYLES.in_wood, own = { bath: [st.wet, ['tiles']], kitchen: [style === 'in_japan' ? ['planks', '#a8764a'] : style === 'in_stone' ? null : style === 'in_scifi' ? null : ['tiles', '#cfc3ae', '#e6dcc8'], null], garden: [['grass'], ['hedge']],
      store: [style === 'in_wood' || style === 'in_japan' ? ['planks', '#8f6a48'] : null, null], forge: [['cobble'], null], cell: [['cobble'], ['brick']], dojo: [['planks', '#c08a52'], null], bar: [style === 'in_japan' ? ['planks', '#a8764a'] : null, null], counter: [style === 'in_modern' ? ['tiles', '#d9dcdf', '#e8eaec', 16] : style === 'in_japan' ? ['planks', '#b57f4b'] : null, null],
      clinic: [['tiles', '#d3e2e0', '#e4eeec'], null], entry: [style === 'in_japan' ? ['flags', '#8e918c'] : null, null], hall: [style === 'in_japan' ? ['planks', '#a8764a'] : null, null] }[r.kind];
  if (own) { if (own[0]) r.floor = own[0]; if (own[1] && !(style === 'in_scifi' && r.kind === 'bath')) r.face = own[1]; }
  return r;
}
// Puts furniture into one room of an assembled floor F. o.only: just these pieces ({ k, more }); o.list / o.fill / o.deco: other lists than the room's usual ones
function furnish(F, r, style, rnd, o = {}) {
    const things = F.things, doors = F.doors;
    const g = new Map(), key = (x, yy) => yy * 200 + x, inside = (x, yy) => x >= r.x && yy >= r.y && x < r.x + r.w && yy < r.y + r.h, must = [], tall = new Set(), wallUsed = new Set(), noWall = new Set();
    const keep = (x, yy) => { if (inside(x, yy)) { g.set(key(x, yy), 'k'); must.push([x, yy]); } };
    for (const d of doors) for (let i = 0; i < (d[4] ? d[2] : 1); i++) {
      if (d[4]) { if (d[1] + d[3] === r.y) { keep(d[0] + i, r.y); keep(d[0] + i, r.y + 1); if (inside(d[0] + i, r.y)) { noWall.add(d[0] + i); } } if (d[1] === r.y + r.h) { keep(d[0] + i, r.y + r.h - 1); keep(d[0] + i, r.y + r.h - 2); } }
      else for (let j = 0; j < d[3]; j++) { if (d[0] === r.x + r.w) { keep(d[0] - 1, d[1] + j); keep(d[0] - 2, d[1] + j); } if (d[0] + d[2] === r.x) { keep(r.x, d[1] + j); keep(r.x + 1, d[1] + j); } }
    }
    if (F.exit && F.exit[1] === r.y + r.h && inside(F.exit[0], r.y + r.h - 1)) for (let i = 0; i < F.exit[2]; i++) { keep(F.exit[0] + i, r.y + r.h - 1); keep(F.exit[0] + i, r.y + r.h - 2); }
    const use = [], note = [], solidAt = (x, yy) => g.get(key(x, yy)) === 's';
    const sound = () => { // every free spot of the room can be walked to, and everything can be reached
      let n = 0, s0 = null; for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) if (!solidAt(r.x + i, r.y + j)) { n++; s0 = s0 || [r.x + i, r.y + j]; } if (must[0]) s0 = must[0]; if (!s0) return false;
      const seen = new Set([key(...s0)]), q = [s0]; while (q.length) { const [x, yy] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (inside(x + a, yy + b) && !solidAt(x + a, yy + b) && !seen.has(key(x + a, yy + b))) { seen.add(key(x + a, yy + b)); q.push([x + a, yy + b]); } }
      if (seen.size !== n) return false;
      return use.every((u) => { for (let i = 0; i < u.w; i++) if (seen.has(key(u.x + i, u.y + u.d)) || seen.has(key(u.x + i, u.y - 1))) return true; for (let j = 0; j < u.d; j++) if (seen.has(key(u.x - 1, u.y + j)) || seen.has(key(u.x + u.w, u.y + j))) return true; return false; });
    };
    const fits = (list) => { // all pieces at once, or none
      const was = new Map(g), n = use.length; let ok = true;
      for (const [k, x, yy] of list) { const K = KINDS[k]; for (let j = 0; j < K.d && ok; j++) for (let i = 0; i < K.w && ok; i++) { const c = key(x + i, yy + j); if (!inside(x + i, yy + j) || (!K.flat && g.has(c)) || (K.flat && solidAt(x + i, yy + j))) ok = false; else if (!K.flat) g.set(c, 's'); } if (!ok) break; if (!K.flat && K.act) use.push({ x, y: yy, w: K.w, d: K.d }); if (!o.free && !K.flat && K.h - K.d * T > 18 && yy > r.y && inside(x, yy - 1)) { const up = Math.ceil((K.h - K.d * T) / T); if (K.h > 66 && k !== 'lamp' && k !== 'plant' && k !== 'candles') ok = false; else for (let i = 0; i < K.w; i++) if (up > 1 && solidAt(x + i, yy - 1)) ok = false; } }
      if (ok && !sound()) ok = false;
      if (!ok) { g.clear(); for (const [a, b] of was) g.set(a, b); use.length = n; return false; }
      for (const [k, x, yy, more] of list) { things.push([k, x, yy, more]); note.push([r, k]); const K = KINDS[k]; if (yy === r.y && K.h - K.d * T > 12) for (let i = 0; i < K.w; i++) tall.add(x + i); }
      return true;
    };
    for (const t of things) if (inside(t[1], t[2]) && !KINDS[t[0]].wall) { const K = KINDS[t[0]]; if (!K.flat) { for (let j = 0; j < K.d; j++) for (let i = 0; i < K.w; i++) g.set(key(t[1] + i, t[2] + j), 's'); if (K.act) use.push({ x: t[1], y: t[2], w: K.w, d: K.d }); } if (t[2] === r.y && K.h - K.d * T > 12) for (let i = 0; i < K.w; i++) tall.add(t[1] + i); } else if (t[2] === r.y - 1 && t[1] >= r.x && t[1] < r.x + r.w) for (let i = 0; i < KINDS[t[0]].w; i++) wallUsed.add(t[1] + i);
    if (o.api) return { fits, // (for moving furniture by hand)
      wall: (k, x, more) => { const w = KINDS[k].w; for (let i = 0; i < w; i++) if (x + i < r.x || x + i >= r.x + r.w || tall.has(x + i) || wallUsed.has(x + i) || noWall.has(x + i)) return false; for (let i = 0; i < w; i++) wallUsed.add(x + i); things.push([k, x, r.y - 1, more]); return true; } };
    const swap = (k) => (SWAP[style] && SWAP[style][k]) || k;
    const spots = (w, d, where) => { const out = []; const x1 = r.x + r.w - w, y1 = r.y + r.h - d; for (let yy = r.y; yy <= y1; yy++) for (let x = r.x; x <= x1; x++) {
      const N = yy === r.y, S = yy === y1, L = x === r.x, Q = x === x1, cx = x + w / 2 - r.x - r.w / 2, cy = yy + d / 2 - r.y - r.h / 2; let sc = rnd() * 1.5;
      if (where === 'n') { if (!N) continue; const side = [solidAt(x - 1, yy), solidAt(x + w, yy)].filter(Boolean).length; sc += (L || Q ? 1.2 : 0) + side * 0.8; } else if (where === '<') { if (!L) continue; sc += N ? 0 : 0.6; } else if (where === '>') { if (!Q) continue; sc += N ? 0 : 0.6; }
      else if (where === '_') { if (!S) continue; sc -= Math.abs(cx) * 0.3; } else if (where === '.') { if (N || S || L || Q) continue; sc -= Math.hypot(cx, cy) * 1.2; } else if (where === '*') { if (!(N || S || L || Q)) continue; sc += (N || S) && (L || Q) ? 2 : 0; } else sc -= Math.hypot(cx, cy);
      if (where === '' || where === '.') for (let j = -1; j <= d; j++) for (let i = -1; i <= w; i++) if ((j < 0 || j === d || i < 0 || i === w) && solidAt(x + i, yy + j)) sc -= 1.1; // not pressed against what stands there
      out.push([sc, x, yy]); } return out.sort((a, b) => b[0] - a[0]); };
    const put = (k, where) => { if (!KINDS[k] || KINDS[k].wall) return false; for (const [, x, yy] of spots(KINDS[k].w, KINDS[k].d, where)) if (fits([[k, x, yy]])) return true; return false; };
    const group = (w, d, where, make) => { for (const [, x, yy] of spots(w, d, where)) { const l = make(x, yy); if (l && fits(l)) return true; } return false; };
    const GROUPS = {
      lounge: () => (group(5, 6, '', (x, yy) => (yy === r.y ? [['tv', x + 1, yy], ['lowtable', x + 1, yy + 2], ['sofa', x + 1, yy + 4]].map((p) => [swap(p[0]), p[1], p[2]]) : null)) && (things.push(['rug', things[things.length - 1][1] - 1, r.y + 1 + (r.h > 6 ? 1 : 0)]), true)) || group(4, 3, '', (x, yy) => [['lowtable', x + 1, yy], ['sofa', x, yy + 1]]) || put(swap('sofa'), '_'),
      tea: () => group(4, 2, '', (x, yy) => [['kotatsu', x + 1, yy], ['cushion', x, yy], ['cushion', x + 3, yy], ['cushion', x, yy + 1], ['cushion', x + 3, yy + 1]]) || put('kotatsu', ''),
      table: () => group(4, 2, '', (x, yy) => [['chair', x, yy + 1], ['table', x + 1, yy], ['chair', x + 3, yy + 1]]) || put('table', ''),
      desk: () => group(2, 2, 'n', (x, yy) => [[swap('desk'), x, yy], ['chairBack', x + (rnd() < 0.5 ? 0 : 1), yy + 1]]) || put(swap('desk'), 'n'),
      kitchen: () => { const u = [['fridge', 1], ['counter', 1], ['sink', 2], ['drawers', 1], ['stove', 1], ['drawers', 1]]; for (const cut of [0, 1, 2, 3]) { const l = cut === 3 ? [u[2], u[4]] : u.slice(0, u.length - cut).concat(cut > 1 ? [u[4]] : []), w = l.reduce((a, c) => a + c[1], 0); if (group(w, 1, 'n', (x, yy) => { let o = x; return l.map(([k, n]) => { const q = [swap(k), o, yy]; o += n; return q; }); })) return true; } return put(swap('stove'), 'n'); },
      mat: () => { const s = things.filter((t) => (t[0] === 'shower' || t[0] === 'bathtub') && inside(t[1], t[2])).pop(); return !!s && fits([['mat', s[1], s[2] + KINDS[s[0]].d]]); },
      bar: () => { // the counter along the back, room to stand behind it, stools before it, bottles on the wall
        for (let n = Math.min(8, r.w - 3); n >= 4; n--) for (const x0 of [r.x, r.x + r.w - n]) if (fits([...Array.from({ length: n }, (_, i) => ['bar', x0 + i, r.y + 2]), ...[1, 3, 5].filter((i) => i < n).map((i) => ['stool', x0 + i, r.y + 3])])) { for (let x = x0, c = 0; x < x0 + n - 1 && c < 3; x++) if (fits([['bottles', x, r.y]])) { c++; x++; } return true; }
        return put('bottles', 'n') && put('bar', '*'); },
      shop: () => { const modern = style === 'in_modern' || style === 'in_school' || style === 'in_scifi'; for (const flip of [0, 1]) { const x = flip ? r.x + 1 : r.x + r.w - 3; if (fits([[modern ? 'register' : 'display', x, r.y + r.h - 3]])) break; } if (modern) { put('cooler', 'n'); put('cooler', 'n'); put('magazines', 'n'); } for (let yy = r.y + 2; yy < r.y + r.h - 2; yy += 2) for (let x = r.x + 2; x + 2 < r.x + r.w - 3; x += 3) fits([[swap('goods'), x, yy]]); return true; },
      class: () => { const c = r.x + Math.floor(r.w / 2); fits([['desk', c - 1, r.y + 1]]); for (let yy = r.y + 3; yy < r.y + r.h; yy += 2) for (let x = r.x + 1; x < r.x + r.w - 1; x += 2) fits([['schooldesk', x, yy]]); return true; },
      mats: () => group(4, 3, '.', (x, yy) => [['mats', x, yy]]) || true, throne: () => { const k = /altar|shrine|chapel|temple|church|sanct|main hall/i.test(r.n + ' ' + (r.d || '')) ? 'altar' : 'throne', mid = r.x + Math.floor(r.w / 2) - 1;
        for (const o of [0, 1, -1, 2, -2, 3, -3, 4, -4]) if (fits([[k, mid + o - (k === 'altar' ? 0 : 0), r.y]])) { r.axis = mid + o; for (let yy = r.y + 1; yy + 4 <= r.y + r.h; yy += 4) fits([['carpet', mid + o + (k === 'altar' ? 0.5 : 0), yy]]); return true; } return false; },
      pews: () => { const c = r.axis || r.x + Math.floor(r.w / 2) - 1; for (let yy = r.y + 3; yy < r.y + r.h - 1; yy += 2) { fits([['pew', c - 3, yy]]); fits([['pew', c + 3, yy]]); } return true; },
    };
    const place = (e) => { const w = /^[<>._*=]/.test(e) ? e[0] : 'n', k = w === 'n' ? e : e.slice(1); if (w === '=') { const s = swap(k); return GROUPS[s] ? GROUPS[s]() : GROUPS[k] ? GROUPS[k]() : put(s, 'n'); } const s = swap(k); return put(s, w) || (w === 'n' ? put(s, KINDS[s] && KINDS[s].h > 62 ? 'n' : '*') : false); };
    if (o.only) { let n = 0; for (const e of o.only) { const k = typeof e === 'string' ? e : e.k, K = KINDS[k]; if (!K) continue; const t0 = things.length; let ok = false;
      if (K.wall) { for (let x = r.x; x <= r.x + r.w - K.w && !ok; x++) { ok = true; for (let i = 0; i < K.w; i++) if (tall.has(x + i) || wallUsed.has(x + i) || noWall.has(x + i)) ok = false; if (ok) things.push([k, x, r.y - 1]); } }
      else ok = (K.h > 62 || K.h - K.d * T > 30 ? put(k, 'n') : K.flat || /pond|anvil|pool|table|kotatsu|altar/.test(k) ? put(k, '.') || put(k, '*') : put(k, 'n') || put(k, '*')) || put(k, '');
      if (ok) { n++; if (e.more) things[t0][3] = { ...(things[t0][3] || {}), ...e.more }; } } return n; }
    // what was asked for comes first; then what such a room has
    const text = (r.n + ' ' + (r.d || '')).toLowerCase(), asked = [...new Set([...(r.f || []), ...WORDS.filter(([, re]) => re.test(text)).map((x) => x[0])])].filter((k, i, l) => KINDS[k] && !KINDS[k].wall && !(k === 'bed' && l.includes('medbed'))).slice(0, 7), base = (o.list || ROOM[r.kind][3]);
    const has = (k) => things.some((t) => inside(t[1], t[2]) && t[0] === k), area = r.w * r.h, full = () => things.filter((t) => inside(t[1], t[2]) && !KINDS[t[0]].flat).reduce((a, t) => a + KINDS[t[0]].w * KINDS[t[0]].d, 0) / area;
    const first = base.filter((e) => e[0] === '='), big = ['bed', 'shower', 'stairs', 'shoes', 'furnace', 'medbed', 'console', 'tree'];
    for (const e of first) if (!(asked.length && /table|desk/.test(e))) place(e);
    for (const k of asked) if (!has(k)) { if (KINDS[k].h - KINDS[k].d * T > 30) put(k, 'n'); else if (KINDS[k].flat || /pond|anvil|pool/.test(k)) put(k, '.') || put(k, '*'); else put(k, 'n') || put(k, '*'); }
    for (const e of base) { const k = e.replace(/^[<>._*=]/, ''); if (asked.includes(k) && has(k)) continue; if (e[0] === '=' && !(asked.length && /table|desk/.test(e))) continue; if (full() > 0.34 && !big.includes(k)) continue; place(e); }
    // a big room gets more of what belongs there, so it does not stand empty
    const more = o.list ? o.fill || [] : { bar: ['=table', '=table', '*barrel'], counter: ['*plant', 'goods', '*crate'], kitchen: ['=table', '*barrel', 'boxes'], living: ['=table', 'shelf', '*plant', '=desk'], room: ['=table', '*plant', 'shelf'], store: ['boxes', '*crate', '*barrel', '*sacks'], garden: ['tree', '*flowers', '*lantern'], entry: ['pew', '*plant', 'dresser'], throne: ['.pillar', '.pillar', '*candles'],
      study: ['=table', 'shelf', '*plant'], bed: ['dresser', '=table', '*plant'], clinic: ['medbed', '*plant', '=desk'], forge: ['*crate', '*barrel', 'workbench'], tech: ['.console', 'server'], bath: ['bathtub', '*plant'], dojo: ['*dummy', 'weapons'] }[r.kind] || [];
    for (let k = 0; k < 9 && more.length && area > 30 && full() < 0.2; k++) place(more[k % more.length]);
    // ---- on the back wall: windows where the wall is an outer one, pictures and the like elsewhere
    const outer = F.top0 === r.y && !o.dark, faceOk = (x, w) => { for (let i = 0; i < w; i++) if (x + i < r.x || x + i >= r.x + r.w || tall.has(x + i) || wallUsed.has(x + i) || noWall.has(x + i)) return false; return true; };
    const hang = (k, x) => { const w = KINDS[k].w; if (!faceOk(x, w)) return false; for (let i = -1; i <= w; i++) wallUsed.add(x + i); things.push([k, x, r.y - 1]); return true; };
    if (r.kind === 'class') for (const o of [0, 1, -1, 2, -2, 3, -3, 4, -4]) if (hang('board', r.x + Math.floor(r.w / 2) - 2 + o)) break;
    if (r.kind !== 'garden' && (r.kind !== 'cell' || o.list)) {
      const deco = o.list ? o.deco || [] : { entry: ['hooks', 'picture', 'clock'], kitchen: ['cabinet', 'clock'], forge: ['tools', 'tools'], throne: ['banner', 'banner', 'banner'], dojo: ['scroll', 'scroll'], store: ['tools'], bath: [] }[r.kind] || (style === 'in_japan' ? ['scroll', 'picture'] : style === 'in_stone' ? ['banner', 'picture'] : style === 'in_scifi' ? [] : ['picture', 'clock', 'picture']);
      if (outer && style !== 'in_scifi') { const n = Math.max(1, Math.round(r.w / 6)); for (let k = 0; k < n; k++) { const c = r.x + Math.round(((k + 0.5) * r.w) / n) - 1; for (const o of [0, 1, -1, 2, -2]) if (hang('window', c + o)) break; } }
      for (const k of deco) { const a = []; for (let x = r.x; x < r.x + r.w; x++) a.push([rnd(), x]); for (const [, x] of a.sort((p, q) => p[0] - q[0])) if (hang(k, x)) break; }
      if ((style === 'in_stone' && r.kind !== 'bath') || style === 'crypt' || style === 'in_cave') for (let x = r.x + 1; x < r.x + r.w; x++) if (hang('torch', x)) x += 5;
    }
}
// A building nobody described: its usual rooms, from its name and kind
const HOUSES = [
  [/konbini|convenience|7.?eleven|mini ?mart|supermarket|grocery/i, [['Shop floor', 'counter', 'l', 'shelves, drinks fridge, magazines'], ['Back room', 'store', 's', 'boxes, lockers'], ['Staff toilet', 'bath', 's', '']]],
  [/caf[eé]|restaurant|diner|ramen|izakaya|tavern|\binn\b|\bbar\b|\bpub\b|saloon|guild/i, [['Common room', 'bar', 'l', ''], ['Kitchen', 'kitchen', 'm', ''], ['Cellar', 'store', 's', 'barrels, sacks'], ['Upstairs room', 'bed', 's', '']]],
  [/dojo|training|gym\b/i, [['Training hall', 'dojo', 'l', 'mats, weapons, dummy'], ['Changing room', 'store', 's', 'lockers'], ['Bath', 'bath', 's', ''], ['Master\'s room', 'study', 's', ''], ['Entrance', 'entry', 's', '']]],
  [/shop|store|market|boutique|merchant|pharmacy|jewel/i, [['Shop floor', 'counter', 'l', ''], ['Storeroom', 'store', 's', ''], ['Back office', 'study', 's', '']]],
  [/smith|forge|workshop/i, [['Forge', 'forge', 'l', ''], ['Front shop', 'counter', 'm', 'weapons'], ['Living quarters', 'bed', 's', '']]],
  [/school|academy/i, [['Entrance hall', 'entry', 'm', 'lockers'], ['Classroom A', 'class', 'm', ''], ['Classroom B', 'class', 'm', ''], ['Library', 'study', 'm', ''], ['Staff room', 'study', 's', ''], ['Infirmary', 'bed', 's', 'sickbed'], ['Washroom', 'bath', 's', '']]],
  [/clinic|hospital|healer|infirm/i, [['Waiting room', 'entry', 'm', 'bench'], ['Ward', 'bed', 'l', 'hospital beds'], ['Doctor\'s office', 'study', 's', ''], ['Supplies', 'store', 's', '']]],
  [/temple|shrine|church|chapel|cathedral/i, [['Main hall', 'throne', 'l', 'altar, candles'], ['Priest\'s room', 'study', 's', ''], ['Garden', 'garden', 'm', '']]],
  [/\bcave|cavern|grotto|\bden\b|\blair\b|\bnest\b/i, [['Cave mouth', 'entry', 's', ''], ['Dripping gallery', 'room', 'm', 'pond'], ['Mushroom hollow', 'room', 'm', 'mushrooms'], ['Bone pit', 'store', 's', 'bones'], ['Sleeping hollow', 'bed', 's', ''], ['Deep lair', 'room', 'l', 'crystals']]],
  [/\bmines?\b|quarry/i, [['Mine entrance', 'entry', 's', ''], ['Old shaft', 'room', 'm', 'crates'], ['Tool store', 'store', 's', 'barrels'], ['Collapsed tunnel', 'room', 's', 'rubble'], ['Crystal vein', 'room', 'l', 'crystals']]],
  [/dungeon|crypt|catacomb|tomb|ruin|sewer|prison|labyrinth/i, [['Entrance stairs', 'entry', 's', ''], ['Guard room', 'room', 'm', 'weapons'], ['Cells', 'cell', 'm', ''], ['Storeroom', 'store', 's', 'barrels'], ['Ossuary', 'room', 's', 'bones'], ['Inner sanctum', 'throne', 'l', 'altar']]],
  [/castle|palace|keep|manor|mansion/i, [['Great hall', 'throne', 'l', 'throne'], ['Entrance hall', 'entry', 'm', ''], ['Kitchen', 'kitchen', 'm', ''], ['Library', 'study', 'm', ''], ['Bedchamber', 'bed', 'l', ''], ['Armoury', 'store', 's', 'weapons'], ['Bath', 'bath', 's', '']]],
  [/onsen|bath ?house|hot spring/i, [['Entrance', 'entry', 'm', 'lockers'], ['Women\'s bath', 'bath', 'l', 'hot spring'], ['Men\'s bath', 'bath', 'l', 'hot spring'], ['Rest room', 'living', 'm', 'vending machine']]],
  [/office|station|guard|police|headquarters|bank/i, [['Front desk', 'entry', 'm', 'bench'], ['Office', 'study', 'm', ''], ['Chief\'s office', 'study', 's', ''], ['Storage', 'store', 's', 'lockers']]],
  [/ship|station|lab|spaceship|base\b/i, [['Airlock', 'entry', 's', ''], ['Bridge', 'tech', 'l', ''], ['Crew quarters', 'bed', 'm', ''], ['Galley', 'kitchen', 's', ''], ['Med bay', 'bed', 's', 'sickbed'], ['Storage', 'store', 's', '']]],
  [/./, [['Living room', 'living', 'l', ''], ['Kitchen', 'kitchen', 'm', ''], ['Bedroom', 'bed', 'm', ''], ['Bathroom', 'bath', 's', ''], ['Entrance', 'entry', 's', '']]],
];
const usualRooms = (text) => (HOUSES.find(([re]) => re.test(text)) || HOUSES[HOUSES.length - 1])[1];
