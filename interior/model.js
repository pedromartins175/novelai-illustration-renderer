// 🏗 The building that is kept: once made, a plan stays as it is, and a change touches only the room it is about.
// A floor F = { rooms: [{ id, x, y, w, h, k: kind, s: size, f: asked furniture, hall?: name of a room the script added, mine?: 1 = arranged by hand }],
//   doors: [{ a, b: the two rooms, v: 1 = through a wall you look at, p: where along the wall, w }], exit: { r, x, w } | null, things: [[kind, x, y, {…}]] }
// plan = { v: 2, style, fl: { '0': F, '1': F, '-1': F } }. Walls, floors and corridors follow from that (see assemble).
const seedOf = (s) => [...String(s)].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619), 2166136261);
const roomOf = (F, id) => F.rooms.find((r) => r.id === id);
const infoOf = (q, tiles) => { const t = tiles.find((x) => x.id === q.id); return t ? { ...t, kind: q.id && q.hall ? 'hall' : kindOfRoom(t) } : { id: q.id, n: q.hall || 'Hallway', k: 'hall', kind: 'hall', auto: 1, d: '' }; };
const pubOf = (kind) => (ROOM[kind] || ROOM.room)[2];
const wantOf = (t) => [...new Set([...(t.f || []), ...WORDS.filter(([, re]) => re.test((t.n + ' ' + (t.d || '')).toLowerCase())).map((x) => x[0])])].filter((k) => KINDS[k] && !KINDS[k].wall);
const clash = (a, b) => a.x < b.x + b.w + 1 && b.x < a.x + a.w + 1 && a.y < b.y + b.h + 3 && b.y < a.y + a.h + 3; // no room for the wall between them (a wall you look at is three blocks deep)
const laneOf = (F) => { const r = F.exit && roomOf(F, F.exit.r); return r ? { x: F.exit.x - 1, y: r.y + r.h, w: F.exit.w + 2, h: 60 } : null; }; // nothing is built before the way out
function doorRect(F, d) { // the doorway – or the corridor, when the rooms lie further apart. null when it cannot be
  const a = roomOf(F, d.a), b = roomOf(F, d.b); if (!a || !b) return null; let q;
  if (d.v) { const [u, l] = a.y < b.y ? [a, b] : [b, a], y = u.y + u.h, h = l.y - y; if (h < 3 || h > 18 || d.p < Math.max(u.x, l.x) || d.p + d.w > Math.min(u.x + u.w, l.x + l.w)) return null; q = [d.p, y, d.w, h, 1]; }
  else { const [l, r] = a.x < b.x ? [a, b] : [b, a], x = l.x + l.w, w = r.x - x; if (w < 1 || w > 18 || d.p < Math.max(l.y, r.y) || d.p + 2 > Math.min(l.y + l.h, r.y + r.h)) return null; q = [x, d.p, w, 2, 0]; }
  const Q = { x: q[0], y: q[1], w: q[2], h: q[3] };
  for (const o of F.rooms) if (o !== a && o !== b && clash(Q, o)) return null;
  const e = F.exit && roomOf(F, F.exit.r); if (e && Q.y >= e.y + e.h && Q.x < F.exit.x + F.exit.w + 1 && F.exit.x < Q.x + Q.w + 1) return null;
  return q;
}
function findDoor(F, a, b, tiles, near) { // the shortest way from one room to another; near: where you would like it
  const rects = F.doors.map((d) => doorRect(F, d)).filter(Boolean), pa = pubOf(infoOf(a, tiles).kind), pb = pubOf(infoOf(b, tiles).kind); let best = null;
  const touches = (q) => rects.some((o) => q[0] < o[0] + o[2] + 1 && o[0] < q[0] + q[2] + 1 && q[1] < o[1] + o[3] + 1 && o[1] < q[1] + q[3] + 1);
  const look = (v, lo, hi, w) => { const c = near && near.v === v ? near.p : (lo + hi - w) / 2; for (const m of [1, 0]) { const l = []; for (let p = lo + m; p + w <= hi - m; p++) l.push(p); l.sort((x, y) => Math.abs(x - c) - Math.abs(y - c)); for (const p of l) { const d = { a: a.id, b: b.id, v, p, w }, q = doorRect(F, d); if (!q || touches(q)) continue; const len = (v ? q[3] - 3 : q[2] - 1) + (near && near.v !== v ? 50 : 0); if (!best || len < best.len) best = { len, d }; return; } } };
  const x0 = Math.max(a.x, b.x), x1 = Math.min(a.x + a.w, b.x + b.w), y0 = Math.max(a.y, b.y), y1 = Math.min(a.y + a.h, b.y + b.h);
  if (x1 > x0) { if (x1 - x0 > 6 && Math.min(pa, pb) > 4) look(1, x0, x1, 2); if (!best) look(1, x0, x1, 1); }
  if (y1 - y0 >= 2) look(0, y0, y1, 2);
  return best;
}
const reached = (F, from) => { const s = new Set(from ? [from] : []); for (let grew = !!from; grew;) { grew = false; for (const d of F.doors) if (s.has(d.a) !== s.has(d.b) && doorRect(F, d)) { s.add(d.a); s.add(d.b); grew = true; } } return s; };
const rootOf = (F) => (F.exit && roomOf(F, F.exit.r) ? F.exit.r : F.rooms.length ? F.rooms[0].id : '');
function shiftRoom(F, r, dx, dy) { for (const t of F.things) if (t[1] >= r.x && t[1] < r.x + r.w && t[2] >= r.y - 1 && t[2] < r.y + r.h) { t[1] += dx; t[2] += dy; } r.x += dx; r.y += dy; }
function spotFor(F, w, h, t, tiles, seed) { // where a further room goes: against a public one, where the building grows least
  const rnd = seeded(seedOf(seed)), lane = laneOf(F), rects = F.doors.map((d) => doorRect(F, d)).filter(Boolean).map((q) => ({ x: q[0], y: q[1], w: q[2], h: q[3] })), X0 = Math.min(...F.rooms.map((r) => r.x)), Y0 = Math.min(...F.rooms.map((r) => r.y)), X1 = Math.max(...F.rooms.map((r) => r.x + r.w)), Y1 = Math.max(...F.rooms.map((r) => r.y + r.h)), list = [];
  for (const r of F.rooms) { const i = infoOf(r, tiles), like = (t.to && t.to.toLowerCase() === i.n.toLowerCase()) || (i.to && i.to.toLowerCase() === t.n.toLowerCase()) ? 30 : 0, c = [];
    for (let x = r.x - w + 3; x <= r.x + r.w - 3; x++) c.push([x, r.y - h - 3], [x, r.y + r.h + 3]); for (let y = r.y - h + 3; y <= r.y + r.h - 3; y++) c.push([r.x - w - 1, y], [r.x + r.w + 1, y]);
    for (const [x, y] of c) { const q = { x, y, w, h }; if (F.rooms.some((o) => clash(q, o)) || rects.some((o) => clash(q, o)) || (lane && clash(q, lane))) continue;
      const nw = Math.max(X1, x + w) - Math.min(X0, x), nh = Math.max(Y1, y + h) - Math.min(Y0, y), grow = nw * nh - (X1 - X0) * (Y1 - Y0); list.push([grow / 12 + Math.max(0, nw / nh - 2.2) * 9 + Math.max(0, nh / nw - 1.1) * 9 - pubOf(i.kind) * 1.6 - like + (x === r.x || x + w === r.x + r.w || y === r.y || y + h === r.y + r.h ? 0 : 1.5) + rnd(), x, y, r]); } }
  list.sort((a, b) => a[0] - b[0]);
  for (const [, x, y, r] of list.slice(0, 900)) { const q = { id: t.id, x, y, w, h }; F.rooms.push(q); const d = findDoor(F, q, r, tiles); F.rooms.pop(); if (d) return { x, y, w, h, door: d.d }; }
  return null;
}
function connect(F, tiles, style) { // every room can be walked to: doors that no longer fit are moved or replaced. → ids of the rooms whose doors changed
  const was = new Set(); let keep = [];
  const all = F.doors; F.doors = [];
  for (const d of all) { if (doorRect(F, d)) { F.doors.push(d); continue; } const a = roomOf(F, d.a), b = roomOf(F, d.b); if (a && b) keep.push([a, b, d]); }
  for (const [a, b, d] of keep) { const n = findDoor(F, a, b, tiles, d); was.add(a.id); was.add(b.id); if (n && n.len < 8) F.doors.push(n.d); }
  for (let guard = 0; guard < 40; guard++) { const s = reached(F, rootOf(F)); if (s.size >= F.rooms.length) break; let best = null;
    for (const a of F.rooms) if (s.has(a.id)) for (const b of F.rooms) if (!s.has(b.id)) { const d = findDoor(F, a, b, tiles); if (!d) continue; const c = d.len * 0.7 - pubOf(infoOf(a, tiles).kind) - pubOf(infoOf(b, tiles).kind) * 0.3; if (!best || c < best.c) best = { c, d: d.d }; }
    if (best) { F.doors.push(best.d); was.add(best.d.a); was.add(best.d.b); continue; }
    const r = F.rooms.find((q) => !s.has(q.id)), at = (() => { const i = F.rooms.indexOf(r); F.rooms.splice(i, 1); const p = spotFor({ ...F, rooms: F.rooms.filter((q) => s.has(q.id)).concat(F.rooms.filter((q) => !s.has(q.id))) }, r.w, r.h, infoOf(r, tiles), tiles, r.id); F.rooms.push(r); return p; })();
    if (!at) break; shiftRoom(F, r, at.x - r.x, at.y - r.y); F.doors = F.doors.filter((d) => doorRect(F, d)); was.add(r.id); } // (cut off on every side: the room moves)
  return was;
}
function setExit(F, tiles) { // the way out is in the wall at the front of the most public room that has nothing before it
  const ok = (r) => { const w = r.w > 6 ? 2 : 1; for (let k = 0; k < r.w; k++) for (const s of [1, -1]) { const x = r.x + Math.floor((r.w - w) / 2) + k * s; if (x < r.x || x + w > r.x + r.w) continue; const lane = { x: x - 1, y: r.y + r.h, w: w + 2, h: 60 }; if (F.rooms.some((o) => o !== r && clash(lane, o)) || F.doors.some((d) => { const q = doorRect(F, d); return q && q[1] >= r.y + r.h && q[0] < x + w + 1 && x < q[0] + q[2] + 1; })) continue; return { r: r.id, x, w }; } return null; };
  const now = F.exit && roomOf(F, F.exit.r); if (now) { if (F.exit.x >= now.x && F.exit.x + F.exit.w <= now.x + now.w) { const lane = laneOf(F); if (!F.rooms.some((o) => o !== now && clash(lane, o))) return false; } const e = ok(now); if (e) { F.exit = e; return true; } }
  F.exit = null; for (const r of F.rooms.slice().sort((a, b) => pubOf(infoOf(b, tiles).kind) - pubOf(infoOf(a, tiles).kind) || b.y + b.h - a.y - a.h)) { const e = ok(r); if (e) { F.exit = e; return true; } }
  return true;
}
const freeBy = (F, t, rooms) => { // a free block beside a piece (the stairs you came by), or in the first room
  const no = new Set(); for (const q of F.things) if (!KINDS[q[0]].flat && !KINDS[q[0]].wall) for (let j = 0; j < KINDS[q[0]].d; j++) for (let i = 0; i < KINDS[q[0]].w; i++) no.add((q[1] + i) + ',' + (q[2] + j)); const r = (t && rooms.find((x) => inRoom(x, t))) || rooms[0], l = [];
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (!no.has(x + ',' + y)) l.push([t ? Math.hypot(x + 0.5 - t[1] - KINDS[t[0]].w / 2, (y - t[2] - KINDS[t[0]].d) * 0.8) : 0, x, y]); l.sort((a, b) => a[0] - b[0]); return l.length ? [l[0][1] + 0.5, l[0][2] + 0.7] : [r.x + 0.5, r.y + 0.7]; };
// what is drawn and walked on: rooms with their floor and walls, doorways as rectangles
function assemble(F, tiles, style, o = {}) {
  const st = STYLES[style] || STYLES.in_wood, rooms = F.rooms.map((q) => { const i = infoOf(q, tiles), r = dress({ kind: i.kind, n: i.n }, style); return { id: q.id, n: i.n, k: i.kind, kind: i.kind, auto: i.auto, in: i.auto ? phraseIn(i.n.toLowerCase()) : phraseIn(i.n), x: q.x, y: q.y, w: q.w, h: q.h, floor: r.floor, face: r.face, d: i.d || '', f: i.f }; });
  const doors = F.doors.map((d) => doorRect(F, d)).filter(Boolean), er = F.exit && rooms.find((r) => r.id === F.exit.r), exit = er ? [F.exit.x, er.y + er.h, F.exit.w] : null;
  const up = F.things.find((t) => t[3] && t[3].to !== undefined), start = exit ? [exit[0] + exit[2] / 2, exit[1] - 0.25, 'up'] : [...freeBy(F, up, rooms), 'down'];
  return { w: Math.max(...rooms.map((r) => r.x + r.w)) + 1, h: Math.max(...rooms.map((r) => r.y + r.h)) + 2, floor: st.floor, face: st.face, top: st.top, post: st.post, style, rooms, doors, exit, things: F.things, folk: [], start, top0: Math.min(...rooms.map((r) => r.y)), dark: !!o.dark };
}
function normalise(F) { const dx = 1 - Math.min(...F.rooms.map((r) => r.x)), dy = 3 - Math.min(...F.rooms.map((r) => r.y)); if (dx || dy) { for (const r of F.rooms) { r.x += dx; r.y += dy; } for (const t of F.things) { t[1] += dx; t[2] += dy; } for (const d of F.doors) d.p += d.v ? dx : dy; if (F.exit) F.exit.x += dx; } return [dx, dy]; }
// ---- caves and dungeons: chambers off a winding way, the mouth at the front, the deepest place at the back
const FIRST = /entrance|entry|gate|mouth|threshold|front|stairs|vestibule|lobby/i, DEEP = /throne|boss|lair|heart|altar|deep|inner|sanct|nest|core|master|vault|treasur/i;
function caveLayout(tiles, seed, o) {
  const rnd = seeded(seedOf(seed)); let l = tiles.slice(0, 16).map((t) => ({ ...t, kind: kindOfRoom(t) })); const first = l.find((t) => FIRST.test(t.n)) || l.find((t) => t.kind === 'entry') || l[0], rest = l.filter((t) => t !== first), deep = rest.find((t) => DEEP.test(t.n)) || rest.find((t) => t.kind === 'throne') || rest[rest.length - 1];
  l = [first, ...rest.filter((t) => t !== deep), ...(deep ? [deep] : [])].filter(Boolean);
  const names = o.built ? ['Dark passage', 'Side chamber', 'Collapsed passage', 'Old gallery'] : ['Narrow tunnel', 'Side cave', 'Winding tunnel', 'Low gallery']; for (let k = 0; l.length < (o.small ? 3 : 5); k++) l.splice(Math.max(1, l.length - 1 - (k % 2)), 0, { id: 'h:p' + k, n: names[k % 4], kind: 'hall', auto: 1, s: 's' });
  const cols = l.length < 5 ? 2 : l.length < 10 ? 3 : 4, rows = Math.ceil(l.length / cols), F = { rooms: [], doors: [], exit: null, things: [] };
  l.forEach((t, i) => { const row = Math.floor(i / cols), c0 = i % cols, c = row % 2 ? cols - 1 - c0 : c0, big = { s: 0, m: 2, l: 4, xl: 4 }[t.s || 'm'] || 0, w = Math.min(11, 6 + big + Math.floor(rnd() * 2)), h = Math.min(9, 5 + Math.round(big * 0.75) + Math.floor(rnd() * 2));
    F.rooms.push({ id: t.id, ...(t.auto ? { hall: t.n } : {}), x: 1 + c * 14 + Math.floor(rnd() * Math.min(12 - w, 5)), y: 3 + (rows - 1 - row) * 13 + Math.floor(rnd() * Math.min(10 - h, 4)), w, h }); });
  const go = (i, j) => { const a = F.rooms[i], b = F.rooms[j]; if (!a || !b) return false; const d = findDoor(F, a, b, tiles); if (d) F.doors.push(d.d); return !!d; };
  if (!o.upper) { const r = F.rooms[0], w = 2; F.exit = { r: r.id, x: r.x + Math.floor((r.w - w) / 2), w }; }
  for (let i = 1; i < l.length; i++) go(i - 1, i);
  const ring = []; for (let i = 0; i < l.length; i++) for (let j = i + 3; j < l.length; j++) { const row = (k) => Math.floor(k / cols), col = (k) => (row(k) % 2 ? cols - 1 - (k % cols) : k % cols); if (row(j) - row(i) === 1 && col(i) === col(j)) ring.push([i, j]); } // a second way round, so it is not one long line
  for (let k = 0, n = 0; ring.length && n < (l.length > 8 ? 2 : 1) && k < 9; k++) if (go(...ring.splice(Math.floor(rnd() * ring.length), 1)[0])) n++;
  F.deep = l[l.length - 1].id; connect(F, tiles); if (!o.upper) setExit(F, tiles); return F;
}
const CAVE = { // furniture of chambers, by kind: first · more when it is large · on the wall
  in_cave: { _: [['*stalagmite', '*rubble', '*stalagmite', '*mushrooms'], ['*stalagmite', '*rubble', '*mushrooms'], []], store: [['*crate', '*barrel', '*crate', '*sacks', '*rubble'], ['*barrel', '*rubble'], []], bed: [['hay', '*hay', '*crate', '*bones'], ['*hay', '*rubble'], []], hall: [['*rubble'], [], []] },
  crypt: { _: [['.pillar', '.pillar', '*rubble', '*barrel', '*bones'], ['.pillar', '*rubble', '*crate'], ['chains', 'banner']], store: [['boxes', '*crate', '*barrel', '*barrel', '*sacks'], ['*crate', '*rubble'], []], bed: [['hay', '*hay', '*crate'], ['*hay'], ['chains']], hall: [['*rubble'], ['.pillar', '*bones'], ['chains']], study: [['shelf', 'shelf', '=desk', '*candles'], ['shelf', '*candles'], []] },
};
for (const k of ['in_cave', 'crypt']) Object.assign(CAVE[k], { cell: [['bars', '_hay', 'bars', '*bones'], ['*hay', '*bones'], ['chains', 'chains']], throne: [['=throne', '*candles', '*candles', '.pillar', '.pillar'], ['.pillar', '*candles'], ['banner', 'banner']], kitchen: [['cauldron', '*barrel', '*sacks', '=table'], ['*crate'], []], bath: [['.pool', '*rubble'], ['*rubble'], []], forge: [['furnace', '.anvil', 'workbench', '*barrel'], ['*crate'], ['tools']] });
const kindList = (style, kind) => { const c = CAVE[style]; if (!c) return {}; const l = c[kind] || c._; return { list: l[0], fill: l[1], deco: l[2] }; };
function fillRoom(F, tiles, style, id, seed, o = {}, only) { const P = assemble(F, tiles, style, o), r = P.rooms.find((q) => q.id === id); if (!r) return 0; const n = furnish(P, r, style, seeded(seedOf(seed + ':' + id + ':' + r.kind)), { ...kindList(style, r.kind), dark: o.dark, only });
  if (only) { const wide = F.things.filter((t) => t[2] === r.y && !KINDS[t[0]].flat && !KINDS[t[0]].wall && KINDS[t[0]].h - KINDS[t[0]].d * T > 12); F.things = F.things.filter((t) => !(KINDS[t[0]].wall && t[2] === r.y - 1 && inRoom(r, t) && wide.some((q) => q[1] < t[1] + KINDS[t[0]].w && t[1] < q[1] + KINDS[q[0]].w))); } // (nothing hangs behind a tall piece)
  return n; }
const inRoom = (r, t) => t[1] >= r.x && t[1] < r.x + r.w && (KINDS[t[0]].wall ? t[2] === r.y - 1 : t[2] >= r.y - (KINDS[t[0]].flat ? 1 : 0) && t[2] < r.y + r.h);
const isKey = (t) => !!t[3] && (t[3].to !== undefined || !!t[3].loot || !!t[3].tile); // stairs in use, a chest of a dungeon, something you bought: never thrown out with the rest
const emptyRoom = (F, r) => { const gone = F.things.filter((t) => inRoom(r, t)); F.things = F.things.filter((t) => !gone.includes(t)); return gone; };
// After a change: what stands outside, in a doorway or blocks the way is put elsewhere in the same room – or taken out. → names of what had to go
function settle(F, tiles, style, id, seed, o = {}, owner) { // owner: thing → the room it stood in before, when walls have moved
  const r = roomOf(F, id); if (!r) return []; const mine = owner ? F.things.filter((t) => owner.get(t) === id) : emptyRoom(F, r); if (owner) F.things = F.things.filter((t) => !mine.includes(t)); const P = assemble(F, tiles, style, o), R1 = P.rooms.find((q) => q.id === id), api = furnish(P, R1, style, seeded(1), { api: 1, free: 1 }), out = [];
  const key = (x) => (isKey(x) ? 0 : 1); for (const t of mine.filter((x) => !KINDS[x[0]].wall).sort((a, b) => key(a) - key(b))) { const K = KINDS[t[0]]; if (K.flat) { if (t[1] >= r.x && t[1] + K.w <= r.x + r.w && t[2] >= r.y - 1 && t[2] + K.d <= r.y + r.h) F.things.push(t); continue; } if (!api.fits([[t[0], t[1], t[2], t[3]]])) out.push(t); }
  for (const t of mine.filter((x) => KINDS[x[0]].wall)) if (!api.wall(t[0], t[1], t[3])) out.push(t);
  const first = out.filter((t) => !key(t)); if (first.length) { const rest = emptyRoom(F, r); for (const t of first) if (!fillRoom(F, tiles, style, id, seed, o, [{ k: t[0], more: t[3] }])) rest.unshift(t); const a2 = furnish(assemble(F, tiles, style, o), R1, style, seeded(1), { api: 1, free: 1 }); for (const t of rest) if (KINDS[t[0]].flat) F.things.push(t); else if (!(KINDS[t[0]].wall ? a2.wall(t[0], t[1], t[3]) : a2.fits([[t[0], t[1], t[2], t[3]]]))) out.push(t); } // (stairs come before everything else)
  const gone = []; for (const t of out.filter((x) => !first.includes(x))) if (!fillRoom(F, tiles, style, id, seed + t[1], o, [{ k: t[0], more: t[3] }]) && KINDS[t[0]].name) gone.push((t[3] && t[3].name) || KINDS[t[0]].name);
  return gone;
}
function addRoom(F, t, tiles, style, seed, o = {}) {
  const kind = t.kind || kindOfRoom(t), b = ROOM[kind] || ROOM.room, q = { s: 0.8, m: 1, l: 1.3, xl: 1.45 }[t.s] || 1, w = t.kw || Math.max(5, Math.round((b[0] || 7) * q)), h = t.kh || Math.max(4, Math.round(b[1] * q));
  const at = spotFor(F, w, h, t, tiles, seed + t.id) || spotFor(F, 5, 4, t, tiles, seed + t.id); if (!at) return false;
  F.rooms.push({ id: t.id, ...(t.auto ? { hall: t.n } : {}), x: at.x, y: at.y, w: at.w, h: at.h, k: kind, s: t.s || 'm', f: wantOf(t).join() }); F.doors.push(at.door); const n = at.door.a === t.id ? at.door.b : at.door.a;
  settle(F, tiles, style, n, seed, o); fillRoom(F, tiles, style, t.id, seed, o); return true;
}
function dropRoom(F, id, tiles, style, seed, o = {}) {
  const r = roomOf(F, id); if (!r || F.rooms.length < 2) return false; const snap = JSON.stringify(F); const next = F.doors.filter((d) => d.a === id || d.b === id).map((d) => (d.a === id ? d.b : d.a));
  emptyRoom(F, r); F.rooms = F.rooms.filter((q) => q !== r); F.doors = F.doors.filter((d) => d.a !== id && d.b !== id); if (F.exit && F.exit.r === id) F.exit = null;
  const root = rootOf(F), cut = reached(F, root).size < F.rooms.length; let was = new Set(next);
  if (cut) { let ok = true; for (let g = 0; g < 20 && ok; g++) { const s = reached(F, root); if (s.size >= F.rooms.length) break; let best = null; for (const a of F.rooms) if (s.has(a.id)) for (const b of F.rooms) if (!s.has(b.id)) { const d = findDoor(F, a, b, tiles); if (d && (!best || d.len < best.len)) best = d; } if (best && best.len < 12) { F.doors.push(best.d); was.add(best.d.a); was.add(best.d.b); } else ok = false; }
    if (!ok) { const G = JSON.parse(snap); Object.assign(F, { rooms: G.rooms, doors: G.doors, exit: G.exit, things: G.things }); const q = roomOf(F, id); emptyRoom(F, q); q.id = 'h:' + id; q.hall = 'Hallway'; q.k = 'hall'; for (const d of F.doors) { if (d.a === id) d.a = q.id; if (d.b === id) d.b = q.id; } if (F.exit && F.exit.r === id) F.exit.r = q.id; fillRoom(F, tiles, style, q.id, seed, o); return 'hall'; } } // (the way to others led through it: it stays as a hallway)
  if (!o.upper && !F.exit) { setExit(F, tiles); if (F.exit) was.add(F.exit.r); }
  for (const h of F.rooms.filter((q) => q.hall && !/^h:(st|p)/.test(q.id) && !(F.exit && F.exit.r === q.id))) if (F.rooms.length > 1 && F.doors.filter((d) => d.a === h.id || d.b === h.id).length < 2 && !F.things.some((t) => inRoom(h, t) && t[3] && t[3].to !== undefined)) dropRoom(F, h.id, tiles, style, seed, o); // (a hallway that leads nowhere)
  for (const n of was) settle(F, tiles, style, n, seed, o); return true;
}
// One wall of a room, moved by n blocks outward (n < 0: inward). The neighbour gives way down to 3 × 3; doors become longer or move along. → { ok, why, gone }
function moveWall(F, id, side, n, tiles, style, seed, o = {}) {
  const owner = new Map(); for (const q of F.rooms) for (const t of F.things) if (inRoom(q, t)) owner.set(t, q.id);
  const snap = JSON.stringify(F), no = (why) => { const G = JSON.parse(snap); for (const k of Object.keys(F)) delete F[k]; Object.assign(F, G); return { ok: false, why }; };
  const push = (r, s, k, deep) => { // → false when it cannot be
    const x0 = r.x, y0 = r.y, touched = [r]; if (s === 'n') { r.y -= k; r.h += k; } else if (s === 's') r.h += k; else if (s === 'w') { r.x -= k; r.w += k; } else r.w += k;
    if (r.w < 3 || r.h < 3 || r.w > 24 || r.h > 18) return false;
    if (s === 'n') for (const t of F.things) if (t[1] >= r.x && t[1] < r.x + r.w && (t[2] === y0 - 1 || (t[2] === y0 && KINDS[t[0]].h - KINDS[t[0]].d * T > 12 && !KINDS[t[0]].flat))) t[2] -= k; // (what stands or hangs at the back wall goes with it)
    if (k > 0) for (const q of F.rooms) if (q !== r && clash(r, q)) { if (deep) return false; const back = { n: 's', s: 'n', w: 'e', e: 'w' }[s]; let c = 0; while (clash(r, q) && c < 20) { c++; if (!push2(q, back)) return false; } touched.push(q); }
    return touched; };
  const push2 = (q, s) => { const y0 = q.y; if (s === 'n') { q.y++; q.h--; for (const t of F.things) if (t[1] >= q.x && t[1] < q.x + q.w && (t[2] === y0 - 1 || (t[2] === y0 && KINDS[t[0]].h - KINDS[t[0]].d * T > 12 && !KINDS[t[0]].flat))) t[2]++; } else if (s === 's') q.h--; else if (s === 'w') { q.x++; q.w--; } else q.w--; return q.w >= 3 && q.h >= 3; };
  const r = roomOf(F, id); if (!r) return no('That room is gone.');
  const t = push(r, side, n); if (!t) return no(n < 0 ? 'A room is at least 3 × 3 blocks.' : 'There is no space: the next room cannot get smaller.');
  const was = new Set([...connect(F, tiles), ...t.map((q) => q.id)]); if (!o.upper) { setExit(F, tiles); if (!F.exit) return no('The way out would be blocked.'); was.add(F.exit.r); }
  if (reached(F, rootOf(F)).size < F.rooms.length) return no('Some room could not be reached any more.');
  const gone = []; for (const q of was) gone.push(...settle(F, tiles, style, q, seed, o, owner)); return { ok: true, gone };
}
function moveDoor(F, i, p, tiles, style, seed, o = {}) { const d = F.doors[i], old = d && d.p; if (!d) return { ok: false }; d.p = p; const q = doorRect(F, d); if (!q || F.doors.some((e, j) => { if (j === i) return false; const z = doorRect(F, e); return z && q[0] < z[0] + z[2] + 1 && z[0] < q[0] + q[2] + 1 && q[1] < z[1] + z[3] + 1 && z[1] < q[1] + q[3] + 1; })) { d.p = old; return { ok: false }; } return { ok: true, gone: [...settle(F, tiles, style, d.a, seed, o), ...settle(F, tiles, style, d.b, seed, o)] }; }
function addDoor(F, a, b, tiles, style, seed, o = {}) { const A = roomOf(F, a), B = roomOf(F, b); if (!A || !B || A === B) return { ok: false, why: 'Pick two rooms.' }; if (F.doors.some((d) => (d.a === a && d.b === b) || (d.a === b && d.b === a))) return { ok: false, why: 'These two already have a door.' }; const d = findDoor(F, A, B, tiles); if (!d) return { ok: false, why: 'No straight way between these two rooms.' }; F.doors.push(d.d); return { ok: true, gone: [...settle(F, tiles, style, a, seed, o), ...settle(F, tiles, style, b, seed, o)] }; }
function cutDoor(F, i) { const d = F.doors.splice(i, 1)[0]; if (reached(F, rootOf(F)).size < F.rooms.length) { F.doors.splice(i, 0, d); return { ok: false, why: 'That is the only way to some room.' }; } return { ok: true, gone: [] }; }
// May a piece stand there? thing: one of F.things (then it does not stand in its own way) or null for a new one of this kind. → the room, or null
function mayStand(F, k, x, y, thing, tiles, style, put) {
  const K = KINDS[k], r = F.rooms.find((q) => x >= q.x && x < q.x + q.w && (K.wall ? y >= q.y - 2 && y < q.y : y >= q.y && y < q.y + q.h)); if (!r) return null;
  const keep = F.things, more = thing && thing[3]; F.things = keep.filter((t) => t !== thing); const P = assemble(F, tiles, style), api = furnish(P, P.rooms.find((q) => q.id === r.id), style, seeded(1), { api: 1, free: 1 }), n = F.things.length, ok = K.wall ? api.wall(k, x, more) : api.fits([[k, x, y, more]]);
  if (!ok || !put) { F.things.length = n; F.things = keep; } return ok ? r : null;
}
// ---- floors
const FLOOR_NAME = { '-1': 'Basement', 0: 'Ground floor', 1: 'Upstairs', 2: 'Top floor' };
function floorsOf(tiles) { // which floor each room is on: as set, or by its name; three at most
  const m = new Map(); for (const t of tiles) m.set(t.id, Number.isInteger(t.fl) ? Math.max(-1, Math.min(2, t.fl)) : /\b(basement|cellar|underground|undercroft|downstairs)\b/i.test(t.n) ? -1 : /\b(upstairs|upper|attic|loft|second[- ]floor|first[- ]floor room)\b/i.test(t.n) ? 1 : 0);
  let used = [...new Set(m.values())]; if (!used.includes(0)) { for (const k of m.keys()) m.set(k, 0); used = [0]; }
  if (used.includes(2) && (!used.includes(1) || used.includes(-1))) for (const [k, v] of m) if (v === 2) m.set(k, 1);
  return m;
}
function linkStairs(plan, tiles, seed, o) {
  const fl = Object.keys(plan.fl).map(Number).sort((a, b) => a - b), on = (f) => tiles.filter((t) => o.of.get(t.id) === f);
  for (const f of fl) { const F = plan.fl[f]; F.things = F.things.filter((t) => !(t[3] && t[3].a && t[3].to !== undefined && (!fl.includes(t[3].to) || Math.abs(t[3].to - f) !== 1))); for (const t of F.things) if (t[3] && t[3].to !== undefined && !fl.includes(t[3].to)) t[3] = undefined; }
  for (const [f, to] of fl.flatMap((x) => [[x, x - 1], [x, x + 1]])) { if (!fl.includes(to)) continue; const F = plan.fl[f], k = to > f ? 'stairs' : 'stairsDown', has = F.things.filter((t) => t[0] === k && t[3] && t[3].to === to); if (has.length) { if (has.length > 1) F.things = F.things.filter((t) => t === has[0] || !has.includes(t)); continue; }
    const dz = o.dungeon, more = { to, a: 1, name: to > f ? 'Stairs up' : 'Stairs down', act: to === 0 ? (to > f ? 'Go back up' : 'Go back down') : to > f ? 'Go upstairs' : dz ? 'Go deeper' : 'Go down to the ' + FLOOR_NAME[to].toLowerCase() };
    const old = F.things.find((t) => t[0] === k && !(t[3] && t[3].to !== undefined)); if (old) { old[3] = { ...more, a: undefined }; delete old[3].a; continue; }
    const opt = { dark: o.dark, upper: f !== 0 }, rank = (r) => { const i = infoOf(r, tiles); return (i.kind === 'stairs' ? 30 : 0) + (i.auto ? 12 : 0) + (dz ? (r.id === F.deep ? 20 : 0) + F.rooms.indexOf(r) : pubOf(i.kind)) - (F.exit && F.exit.r === r.id && dz ? 30 : 0) + (i.kind === 'hall' && r.h < 4 ? -4 : 0); };
    let done = false; for (const r of F.rooms.slice().sort((a, b) => rank(b) - rank(a))) if (fillRoom(F, on(f), plan.style, r.id, seed, opt, [{ k, more }])) { done = true; break; }
    if (!done) for (const r of F.rooms.slice().sort((a, b) => rank(b) - rank(a))) { if (r.mine) continue; const was = JSON.stringify(F.things), keep = emptyRoom(F, r).filter(isKey); F.things.push(...keep); if (fillRoom(F, on(f), plan.style, r.id, seed, opt, [{ k, more }])) { fillRoom(F, on(f), plan.style, r.id, seed, opt); done = true; break; } F.things = JSON.parse(was); } // (the stairs first, then the furniture round them)
    if (!done) for (const r of F.rooms.slice().sort((a, b) => rank(b) - rank(a))) { for (let y = r.y; y < r.y + r.h && !done; y++) for (let x = r.x; x < r.x + r.w && !done; x++) if (mayStand(F, k, x, y, null, on(f), plan.style, 1)) { F.things[F.things.length - 1][3] = more; done = true; } if (done) break; }
    if (!done) { const t = { id: 'h:st' + to, n: 'Stairwell', kind: 'hall', auto: 1, s: 'm', kw: 7, kh: 5 }; if (addRoom(F, t, on(f), plan.style, seed, opt)) { const r = roomOf(F, t.id); emptyRoom(F, r); fillRoom(F, on(f), plan.style, t.id, seed, opt, [{ k, more }]); } } }
}
// The plan of a building, made the first time and afterwards only brought in step with its rooms.
// o: { dungeon, built (walls made by people), dark }. → { plan, moved: { floor: [dx, dy] }, fresh }
function syncPlan(old, tiles, style, seed, o = {}) {
  const look = o.dungeon && style === 'in_cave' && o.built ? 'crypt' : STYLES[style] ? style : 'in_wood', of = floorsOf(tiles), plan = old && old.v === 2 ? old : { v: 2, style: look, fl: {} }, restyle = plan.style !== look, moved = {}, used = [...new Set(of.values())]; let fresh = !(old && old.v === 2); plan.style = look;
  for (const f of Object.keys(plan.fl)) if (!used.includes(+f)) delete plan.fl[f];
  for (const f of used) { const on = tiles.filter((t) => of.get(t.id) === f), opt = { dark: o.dark, upper: f !== 0, below: f < 0, built: o.built, small: f !== 0 }, sd = seed + (f ? ':' + f : ''); let F = plan.fl[f];
    if (!F || !F.rooms || !on.some((t) => roomOf(F, t.id))) { F = plan.fl[f] = o.dungeon ? caveLayout(on, sd, opt) : rowLayout(on, look, sd, opt);
      for (const r of F.rooms) { const i = infoOf(r, on); r.k = i.kind; if (!r.hall) { r.s = i.s || 'm'; r.f = wantOf(i).join(); } } for (const t of on) if (!roomOf(F, t.id)) addRoom(F, t, on, look, sd, opt); if (!o.dungeon) connect(F, on); for (const r of F.rooms) if (!F.things.some((t) => inRoom(r, t))) fillRoom(F, on, look, r.id, sd, opt);
      if (o.dungeon) fillRoom(F, on, look, F.deep, sd, opt, [{ k: 'chest', more: { loot: 1, name: 'Old chest' } }]); }
    else { for (const r of F.rooms.slice()) if (!r.hall && !on.some((t) => t.id === r.id)) dropRoom(F, r.id, on, look, sd, opt);
      if (restyle) for (const r of F.rooms) if (!r.mine) { const st = emptyRoom(F, r).filter(isKey); for (const t of st) F.things.push(t); fillRoom(F, on, look, r.id, sd, opt); }
      for (const t of on) { const r = roomOf(F, t.id), kind = kindOfRoom(t), f0 = wantOf(t); if (!r) { addRoom(F, t, on, look, sd, opt); continue; }
        if (r.k !== kind) { const keep = emptyRoom(F, r).filter(isKey); F.things.push(...keep); r.k = kind; delete r.mine; fillRoom(F, on, look, r.id, sd, opt); } // another kind of room: furnished anew
        else if ((r.f || '') !== f0.join()) { const had = (r.f || '').split(','); const add = f0.filter((k) => !had.includes(k) && !F.things.some((x) => x[0] === k && inRoom(r, x))); if (add.length) fillRoom(F, on, look, r.id, sd, opt, add.map((k) => (SWAP[look] && SWAP[look][k]) || k)); }
        r.f = f0.join();
        if ((r.s || 'm') !== (t.s || 'm')) { const q = (s) => ({ s: 0.8, m: 1, l: 1.3, xl: 1.45 }[s] || 1), g = q(t.s) / q(r.s), dw = Math.round(r.w * g) - r.w, dh = Math.round(r.h * g) - r.h; r.s = t.s || 'm'; for (const [n, sides] of [[dw, ['e', 'w']], [dh, ['s', 'n']]]) for (let k = 0; k < Math.abs(n); k++) for (const s of sides) if (moveWall(F, r.id, s, Math.sign(n), on, look, sd, opt).ok) break; } }
      if (!opt.upper && !F.exit) setExit(F, on); } }
  for (let k = 0; k < 2; k++) linkStairs(plan, tiles, seed, { of, dungeon: o.dungeon, dark: o.dark });
  for (const f of used) { const n = normalise(plan.fl[f]); if (n[0] || n[1]) moved[f] = n; }
  return { plan, moved, fresh, of };
}
const makePlan = (rooms, style, seed, o = {}) => { const ts = rooms.length ? rooms : [{ id: 'r0', n: 'Room', k: 'room' }], q = syncPlan(null, ts, style, seed, o), f = o.floor || 0; return assemble(q.plan.fl[f], ts.filter((t) => q.of.get(t.id) === f), q.plan.style, o); };
