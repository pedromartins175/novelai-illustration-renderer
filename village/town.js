// 🏘 From the places of a town to a village that is kept: streets in rows off an avenue, houses on lots, open grounds, plain houses between, trees and lamps.
// Made once (makeTown) and then only brought in step (syncTown): a new place gets a lot, one that is gone leaves it. Needs village.js.
// N = { v, w, h, rows: ground letters, ax: left block of the avenue, base: front line of each row, exit: [x, y, w], at: { tile id: lot }, fill: [lots of plain houses], props: [[kind, x, y, variant, owner, palette]], fences: [[x0, y0, x1, y1, options, owner]] }
// lot = { x, y: front left block, w, d, k: kind, s: size, o: what the house looks like }; an open ground has open: 1.
const TOWNS = { japan: 1 };
const OPEN = { yard: [13, 9], plaza: [11, 7], forest: [12, 8], water: [12, 7], farm: [13, 8], camp: [11, 7], market: [14, 7] };
const ROOFS = ['#6a5244', '#55606e', '#3f6a5c', '#34476e'], WALLS = ['#ece4d2', '#e2d2b0', '#e6dcc8'];
const theName = (n) => (/['’]s\b|^(the|my|your)\b/i.test(n) ? n : 'the ' + n);
// t: { id, n, k: kind, s: size, d, x, y in %, roof?, wall? }
function lotFor(t) {
  const i = { s: 0, m: 1, l: 2, xl: 3 }[t.s] ?? 1, text = (t.n + ' ' + (t.d || '')).toLowerCase(), q = seeded(seedOf(t.id || t.n)), pick = (l) => l[Math.floor(q() * l.length)];
  if (OPEN[t.k]) { const [w, d] = OPEN[t.k]; return { w: w + (i - 1) * 2, d: d + (i > 1 ? 1 : i < 1 ? -1 : 0), open: 1, o: {} }; }
  let w = [5, 7, 10, 12][i], d = [4, 4, 5, 5][i], o = { h: 60, floors: i > 1 ? 2 : 1, roof: pick(ROOFS), wall: pick(WALLS) };
  if (t.k === 'hall') { w = [8, 12, 16, 18][i]; d = i > 1 ? 6 : 5; o = { h: i > 1 ? 78 : 66, floors: 2, roof: '#34476e', wall: '#b8443a', red: 1, post: '#6b1f1a', sign: 'crest' }; if (/shrine|temple|chapel|church/.test(text)) o = { h: 66, floors: 1, roof: '#3f6a5c', wall: '#ece4d2', post: '#8a2a20', sign: 'crest' }; }
  else if (t.k === 'tower') { w = 4 + Math.min(1, i); d = 4; o.floors = 2; o.h = 76; } else if (t.k === 'smith') { o.roof = '#55606e'; o.sign = 'anvil'; } else if (t.k === 'cave') { w = 7; d = 4; o = { cave: 1 }; }
  else if (t.k === 'tavern') { o.noren = '#a33a3a'; o.sign = 'bowl'; } else if (t.k === 'shop') { o.noren = pick(['#4f6fae', '#4f7a4a', '#8a5a9a']); o.sign = 'crest'; }
  if (!o.cave) { if (/academy|school|library/.test(text)) { w = [9, 12, 14, 16][i]; d = 5; delete o.red; delete o.post; Object.assign(o, { h: 64, floors: 2, roof: '#34476e', wall: '#ece4d2', sign: 'book' }); } else if (/hospital|clinic|healer|infirmary/.test(text)) { w = [7, 11, 13, 15][i]; d = 5; delete o.red; delete o.post; Object.assign(o, { h: 64, floors: 2, roof: '#a33a3a', wall: '#ece4d2', sign: 'herb' }); }
    else if (/ramen|noodle|food stall|dango|takoyaki/.test(text)) Object.assign(o, { open: 1, floors: 1, roof: '#34476e', noren: '#c9473f', sign: 'bowl' }); else if (/\btea\b/.test(text)) Object.assign(o, { noren: '#4f7a4a', sign: 'tea' }); else if (/cloth|tailor|kimono|dress/.test(text)) Object.assign(o, { noren: '#4f6fae', sign: 'cloth' }); else if (/carpent|workshop/.test(text)) o.sign = 'saw';
    if (t.roof) o.roof = t.roof; if (t.wall) { o.wall = t.wall; delete o.red; } if (!o.open) o.door = Math.floor((w - 2) / 2); if (o.h < 64 && w > 9) o.h = 64; }
  return { w, d, o };
}
const grid = (N) => N.rows.map((r) => r.split(''));
const keepGrid = (N, m) => { N.rows = m.map((r) => r.join('')); };
const lots = (N) => Object.values(N.at).concat(N.fill);
const tallOf = (l) => (l.open ? l.d : l.o.cave ? 6 : Math.ceil((l.d * T * 0.56 + 30 + l.o.h + (l.o.floors === 2 ? l.o.h * 0.72 + 34 : 0)) / T)); // blocks a house reaches up the picture
const sizeOf = (k) => { const o = DRAW[k][3]; return o.s || (o.legs ? [DRAW[k][0], 1] : [1, 1]); };
function solidCells(N, without) { // blocks nobody can walk on
  const s = new Set(), put = (x, y) => s.add(y * 1000 + x); for (const l of lots(N)) if (l !== without && !l.open) for (let y = l.y - l.d + 1; y <= l.y; y++) for (let x = l.x; x < l.x + l.w; x++) put(x, y);
  for (const p of N.props) { if (p === without || DRAW[p[0]][3].flat || DRAW[p[0]][3].legs) continue; const [w, d] = sizeOf(p[0]); for (let y = p[2] - d + 1; y <= p[2]; y++) for (let x = p[1]; x < p[1] + w; x++) put(x, y); }
  for (const f of N.fences) if (f !== without) for (let y = f[1]; y <= f[3]; y++) for (let x = f[0]; x <= f[2]; x++) put(x, y); return s;
}
const WALKS = 'grpstdbf';
const frontOf = (l) => [l.open || l.o.door === undefined ? l.x + Math.floor(l.w / 2) : l.x + l.o.door, l.y + 1];
function flood(N) { const s = solidCells(N), seen = new Set(), q = [[N.exit[0] + 2, N.h - 2]]; seen.add((N.h - 2) * 1000 + N.exit[0] + 2); while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + a, v = y + b, k = v * 1000 + u; if (u < 0 || v < 0 || u >= N.w || v >= N.h || seen.has(k) || s.has(k) || !WALKS.includes(N.rows[v][u])) continue; seen.add(k); q.push([u, v]); } } return seen; }
const townSound = (N) => { const s = flood(N); return lots(N).every((l) => { const [x, y] = frontOf(l); return s.has(y * 1000 + x) || s.has(y * 1000 + x + 1); }); }; // every door can be walked to
// May a lot lie there? Returns '' or why not
function lotFree(N, l, x, y, o = {}) {
  if (x < 2 || x + l.w > N.w - 2 || y - l.d < 1 || y > N.h - 7) return 'That is too close to the edge.';
  for (const q of lots(N)) if (q !== o.me && !(o.overFill && N.fill.includes(q)) && x < q.x + q.w + 1 && q.x < x + l.w + 1 && y - l.d < q.y + 1 && q.y - q.d < y + 1) return 'Another place stands there.';
  const mine = o.me && o.me.open ? o.me : null; for (let j = y - l.d + 1; j <= y; j++) for (let i = x; i < x + l.w; i++) { const k = N.rows[j][i]; if (k !== 'g' && !(mine && i >= mine.x && i < mine.x + mine.w && j > mine.y - mine.d && j <= mine.y)) return { w: 'There is water.', c: 'The ground rises there.', t: 'The stairs are there.', p: 'The street runs there.', r: 'The street runs there.' }[k] || 'Something else is there.'; }
  return '';
}
function clearLot(N, l) { N.props = N.props.filter((p) => { if (p[4] === l.id && l.id) return false; const [w, d] = sizeOf(p[0]); return p[1] + w <= l.x - 1 || p[1] >= l.x + l.w + 1 || p[2] <= l.y - l.d || p[2] - d >= l.y + 1; }); N.fences = N.fences.filter((f) => !(l.id && f[5] === l.id)); }
function pathTo(N, l) { // a way of earth from the door to the nearest street
  const m = grid(N), s = solidCells(N), [x0, y0] = frontOf(l), from = new Map([[y0 * 1000 + x0, -1]]), q = [[x0, y0]]; let end = null;
  for (let n = 0; n < q.length && !end; n++) { const [x, y] = q[n]; if (n && 'rptb'.includes(m[y][x])) { end = [x, y]; break; } if (!n && 'rptb'.includes((m[y] || [])[x])) return; for (const [a, b] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const u = x + a, v = y + b, k = v * 1000 + u; if (!m[v] || !m[v][u] || from.has(k) || s.has(k) || s.has(k + 1) || !WALKS.includes(m[v][u]) || m[v][u] === 'f') continue; from.set(k, y * 1000 + x); q.push([u, v]); } }
  if (!end) return; for (let k = end[1] * 1000 + end[0]; k !== -1; k = from.get(k)) { const x = k % 1000, y = Math.floor(k / 1000); for (const i of [0, 1]) if (m[y][x + i] === 'g') m[y][x + i] = 'r'; }
  keepGrid(N, m); N.props = N.props.filter((p) => m[p[2]][p[1]] === 'g' || p[4] || !/tree|pine|bush|rock|flowers|tuft/.test(p[0]));
}
function lay(N, l) { // puts what belongs to an open ground on its lot
  clearLot(N, l); if (!l.open) return; const m = grid(N), { x, y, w, d, id } = l, y0 = y - d + 1, fill = (k, a, b, c, e) => { for (let j = b; j <= e; j++) for (let i = a; i <= c; i++) if (m[j] && m[j][i] !== undefined) m[j][i] = k; }, P = (k, i, j, v = 0, pal) => N.props.push([k, i, j, v, id, ...(pal ? [pal] : [])]), mid = x + Math.floor(w / 2), F = (...f) => N.fences.push([...f, {}, id]), q = seeded(seedOf(id)); fill('g', x, y0, x + w - 1, y);
  const gateway = () => { F(x, y0, x + w - 1, y0); F(x, y0 + 1, x, y); F(x + w - 1, y0 + 1, x + w - 1, y); F(x, y, mid - 2, y); F(mid + 2, y, x + w - 1, y); };
  if (l.k === 'yard') { fill('s', x + 1, y0 + 1, x + w - 2, y - 1); fill('r', mid - 1, y, mid + 1, y); gateway(); for (let i = x + 2; i < x + w - 4; i += 3) P('dummy2', i, y0 + 2); P('target', x + w - 3, y0 + 3); P('target', x + w - 3, y0 + 5); P('rock', x + 2, y - 1, 1); }
  else if (l.k === 'farm') { fill('f', x + 1, y0 + 1, x + w - 2, y - 1); gateway(); P('barrel2', x + 2, y + 0 - 1); }
  else if (l.k === 'water') { for (let j = y0 + 1; j < y; j++) { const e = Math.abs(j - (y0 + y) / 2) / (d / 2), c = Math.round((w / 2 - 1) * Math.sqrt(Math.max(0.1, 1 - e * e))); fill('w', mid - c, j, mid + c - 1, j); } P('bench', mid - 1, y); P('lantern2', x, y0 + 1); P('lantern2', x + w - 1, y0 + 1); }
  else if (l.k === 'plaza') { fill('p', x, y0, x + w - 1, y); P('well', mid - 1, y0 + Math.floor(d / 2)); P('bench', x + 1, y); P('bench', x + w - 3, y); P('lamp', x, y0); P('lamp', x + w - 1, y0); }
  else if (l.k === 'market') { fill('p', x, y0, x + w - 1, y); for (let i = x + 1, n = 0; i + 3 < x + w; i += 4) { P('stall', i, y0 + 2, n++); if (d > 6) P('stall', i, y - 1, n++); } }
  else if (l.k === 'camp') { fill('d', x + 1, y0 + 1, x + w - 2, y); P('stall', x + 1, y0 + 2, 2); P('stall', x + w - 4, y0 + 2, 1); P('crate2', x + 1, y); P('barrel2', x + w - 2, y); P('lantern2', mid, y0 + 3); }
  else if (l.k === 'forest') { for (let j = y0 + 3; j <= y; j += 2) for (let i = x + (j % 4 ? 0 : 1); i < x + w - 1; i += 3) if (Math.abs(i - mid) > 1 || j < y - 2) P(q() < 0.35 ? 'pine' : 'tree', i, j, Math.floor(q() * 9), q() < 0.3 ? 'deep' : undefined); }
  keepGrid(N, m); P('signpost', mid + (l.k === 'yard' || l.k === 'farm' ? 3 : 2), y + (l.k === 'yard' || l.k === 'farm' ? 1 : 0)); }
const unlay = (N, l) => { clearLot(N, { ...l }); if (l.open) { const m = grid(N); for (let j = l.y - l.d + 1; j <= l.y; j++) for (let i = l.x; i < l.x + l.w; i++) if (m[j] && m[j][i] !== undefined) m[j][i] = 'g'; keepGrid(N, m); } };

function makeTown(tiles, seed) {
  const rnd = seeded(seedOf(seed + 'town')), L = tiles.map((t) => ({ t, ...lotFor(t), id: t.id, k: t.k, s: t.s || 'm', cx: (t.x ?? 50) + 7, cy: (t.y ?? 50) + 9 })), R = L.length < 4 ? 2 : L.length < 11 ? 3 : 4, need = L.reduce((a, l) => a + l.w + 2, 0);
  const crown = L.filter((l) => l.k === 'hall' && l.cy < 42 && Math.abs(l.cx - 50) < 24).sort((a, b) => b.w - a.w)[0] || null; let W = 84; while (W < 132 && need > 0.72 * R * (W - 28)) W += 6;
  const base = [13, 31, 47, 63].slice(0, R), H = base[R - 1] + 15, ax = Math.floor((W - 8) / 2) - 3, rx = W - 11, m = Array.from({ length: H }, () => Array(W).fill('g')), fill = (k, x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (m[y] && m[y][x] !== undefined) m[y][x] = k; };
  const N = { v: 1, w: W, h: H, ax, base, exit: [ax, H - 1, 6], at: {}, fill: [], props: [], fences: [], rows: [] };
  // ---- which row and side each place goes to, as near as can be to where it was
  const side = base.map((_, r) => [{ a: 4, b: ax - 3, l: [] }, { a: ax + 8, b: rx - 4, l: [] }].map((s, i) => { if (r === 0 && crown) { if (i === 0) s.b = ax + 3 - Math.ceil(crown.w / 2) - 3; else s.a = ax + 3 + Math.ceil(crown.w / 2) + 3; } return s; }));
  const room = (s) => s.b - s.a + 1 - s.l.reduce((a, l) => a + l.w + 2, 0);
  for (const l of L.filter((q) => q !== crown).sort((a, b) => b.w - a.w)) { const wr = Math.max(0, Math.min(R - 1, ((l.cy - 12) / 58) * (R - 1))), ws = l.cx < 50 ? 0 : 1; let best = null; for (let r = 0; r < R; r++) for (const i of [0, 1]) { const s = side[r][i]; if (room(s) < l.w) continue; const c = Math.abs(r - wr) * 3 + (i === ws ? 0 : 2 + Math.abs(l.cx - 50) / 12) + (l.open && r === 0 ? 1 : 0); if (!best || c < best.c) best = { c, s }; } if (best) best.s.l.push(l); }
  if (crown) Object.assign(crown, { x: ax + 3 - Math.floor(crown.w / 2), y: 12 });
  side.forEach((two, r) => two.forEach((s) => { s.l.sort((a, b) => a.cx - b.cx); let x = s.a; const free = room(s) + 1, n = s.l.length; s.l.forEach((l, i) => { const want = Math.round((l.cx / 100) * (rx - 4)) - Math.floor(l.w / 2), rest = s.l.slice(i).reduce((a, q) => a + q.w + 2, 0) - 2; l.x = Math.max(x, Math.min(s.b + 1 - rest, want)); l.y = base[r]; x = l.x + l.w + 2; }); }));
  const placed = L.filter((l) => l.x !== undefined);
  // ---- ground
  const cl = 20, riverAt = (y) => (y > cl - 3 && y < cl + 4 ? rx : Math.round(rx + Math.sin(y / 6.5) * 1.6 + Math.sin(y / 3.1) * 0.5));
  fill('c', 0, cl, W - 1, cl + 1); for (let y = 0; y < H; y++) { const c = riverAt(y); fill('w', c - 1, y, c + (Math.abs(y - cl) < 4 || y % 9 < 5 ? 2 : 1), y); } fill('v', rx - 1, cl, rx + 2, cl + 1);
  const top = placed.filter((l) => l.y <= 13 && l !== crown), x0 = Math.min(ax, ...top.map((l) => l.x)), x1 = Math.max(ax + 5, ...top.map((l) => l.x + l.w - 1)); fill('r', x0, 14, x1, 16);
  if (crown) { fill('p', Math.min(crown.x - 1, ax - 2), 13, Math.max(crown.x + crown.w, ax + 7), 16); fill('p', ax - 2, 17, ax + 7, cl - 1); } else fill('p', ax, 14, ax + 5, cl - 1);
  fill('t', ax + 1, cl, ax + 4, cl + 2); fill('p', ax, cl + 3, ax + 5, H - 1); for (const r of base.slice(1)) { fill('r', 4, r + 1, rx - 4, r + 3); fill('p', ax, r + 1, ax + 5, r + 3); }
  const last = base[R - 1]; fill('b', rx - 3, last + 1, rx + 4, last + 3); fill('r', rx + 5, last + 1, W - 2, last + 3);
  if (R > 2 || !placed.some((l) => l.y === last && Math.abs(l.x + l.w / 2 - ax - 3) < 12)) { const y = base[1] + 5; if (y + 5 < last) fill('p', ax - 3, y, ax + 8, y + 5); }
  N.rows = m.map((r) => r.join('')); const put = (k, x, y, v = 0, pal) => N.props.push([k, x, y, v, '', ...(pal ? [pal] : [])]);
  for (const l of placed) { const q = { id: l.id, x: l.x, y: l.y, w: l.w, d: l.d, k: l.k, s: l.s, o: l.o, ...(l.open ? { open: 1 } : {}) }; N.at[l.id] = q; lay(N, q); }
  // ---- plain houses between them
  base.forEach((y, r) => { for (const s of side[r]) for (let x = s.a + Math.floor(rnd() * 3); x < s.b - 4;) { const w = 5 + Math.floor(rnd() * 2), f = { x, y, w, d: 4, o: { h: 60, roof: ROOFS[Math.floor(rnd() * 4)], wall: WALLS[Math.floor(rnd() * 3)], door: 1 + Math.floor(rnd() * (w - 3)) } }; if (x + w - 1 <= s.b && !lotFree(N, f, x, y)) { if (rnd() < (r ? 0.8 : 0.5)) { N.fill.push(f); x += w + 1; } else x += 4; } else x++; } });
  // ---- side stairs, lamps, a square with stalls, gate and wall
  for (const c of [12, 10, 15, 18, 7]) if (top.length && x0 <= c && !lots(N).some((l) => c + 2 > l.x && c < l.x + l.w && (l.y === 31 || l.y > 16 && l.y < 24))) { const g2 = grid(N); for (let y = 17; y < 32; y++) for (const i of [c, c + 1]) g2[y][i] = y >= cl && y < cl + 3 ? 't' : 'r'; keepGrid(N, g2); break; }
  const houseOver = (x, y, w, h) => lots(N).some((l) => x < l.x + l.w && l.x < x + w && y - h < l.y && l.y - tallOf(l) < y), clear = (x, y, w = 1, d = 1) => { for (let j = y - d + 1; j <= y; j++) for (let i = x; i < x + w; i++) if (!N.rows[j] || N.rows[j][i] !== 'g') return false; return !houseOver(x, y, w, d) && !N.props.some((p) => { const [a, b] = sizeOf(p[0]); return x < p[1] + a && p[1] < x + w && y - d < p[2] && p[2] - b < y; }) && !N.fences.some((f) => x + w > f[0] && x <= f[2] && y >= f[1] && y - d < f[3]); };
  const before = (k, x, y) => /tree|pine/.test(k) && lots(N).some((l) => y > l.y && y - l.y < 5 && x + 1 >= l.x && x - 1 < l.x + l.w), tryPut = (k, x, y, v, pal) => { const [a, b] = sizeOf(k); if (!before(k, x, y) && clear(x, y, a, b)) { put(k, x, y, v, pal); return true; } return false; };
  for (let y = cl + 5; y < H - 6; y += 8) for (const x of [ax - 1, ax + 6]) tryPut('lamp', x, y); for (const r of base.slice(1)) for (let x = 7; x < rx - 6; x += 15) tryPut('lamp', x, r + 4); if (crown) for (const x of [ax - 4, ax + 9]) if (N.rows[16][x] === 'p') put('lamp', x, 16);
  const sq = base[1] + 5; if (N.rows[sq][ax - 3] === 'p') { put('well', ax + 2, sq + 3); let n = 0; for (const y of [sq, sq + 4]) for (const x of [ax - 6, ax + 9]) tryPut('stall', x, y, n++); tryPut('bench', ax - 2, sq + 6); tryPut('bench', ax + 6, sq + 6); } tryPut('board', ax - 3, cl + 4);
  const wy = H - 4; N.fences.push([0, wy, ax - 3, wy, { wall: 1, h: 74 }, '#'], [ax + 7, wy, riverAt(wy) - 2, wy, { wall: 1, h: 74 }, '#'], [riverAt(wy) + 3, wy, W - 1, wy, { wall: 1, h: 74 }, '#']); N.props.push(['gate', ax - 2, wy, 0, '#']);
  const sy = last - 7; put('shrine', W - 7, sy); { const g2 = grid(N); for (let y = sy + 1; y <= last; y++) for (const i of [W - 6, W - 5]) if (g2[y][i] === 'g') g2[y][i] = 'p'; keepGrid(N, g2); } put('torii', W - 8, last - 1);
  // ---- south of the last street: a field and a pond
  { const g2 = grid(N), f = last + 6; for (let y = f; y < f + 4; y++) for (let x = 6; x < Math.min(18, ax - 6); x++) g2[y][x] = 'f'; [[0, 2, 6], [1, 0, 8], [2, 0, 9], [3, 2, 7]].forEach(([j, a, b]) => { for (let i = a; i <= b; i++) if (ax + 12 + i < rx - 4) g2[f + j][ax + 12 + i] = 'w'; }); keepGrid(N, g2); tryPut('bench', ax + 15, last + 5); }
  // ---- green
  for (const [x, y] of [[ax - 4, 24], [ax + 8, 24], [ax - 7, 27], [ax + 11, 27], [ax - 5, H - 6], [ax + 9, H - 6], [ax - 6, last - 2], [ax + 10, last - 2], [6, 17], [rx - 5, 17]]) tryPut('tree', x, y, x + y, 'sakura');
  for (let x = 1; x < W - 2; x += 2) for (const y of [2, 4]) tryPut(x % 3 ? 'pine' : 'tree', x + (y === 4 ? 1 : 0), y + Math.floor(rnd() * 2), x % 12); for (let y = 7; y < wy; y += 2) for (const x of [1, W - 2]) tryPut(rnd() < 0.5 ? 'pine' : 'tree', x - (x > 9 && rnd() < 0.5 ? 1 : 0), y, y % 12);
  for (let k = 0; k < W * 26; k++) { const x = 3 + Math.floor(rnd() * (W - 6)), y = 6 + Math.floor(rnd() * (H - 11)), q = rnd(); if (!clear(x - 1, y + 1, 3, 3)) continue; if (q < 0.15 && before('tree', x, y)) continue; q < 0.1 ? put('tree', x, y, k % 12) : q < 0.15 ? put('pine', x, y, k % 12) : q < 0.26 ? put('bush', x, y, k % 12) : q < 0.3 ? put('rock', x, y, k % 12) : q < 0.7 ? put('flowers', x, y, k % 12) : put('tuft', x, y, k % 12); }
  for (let g = 0; g < 30 && !townSound(N); g++) { const s = flood(N), bad = lots(N).find((l) => { const [x, y] = frontOf(l); return !s.has(y * 1000 + x) && !s.has(y * 1000 + x + 1); }); const [x, y] = frontOf(bad); N.props = N.props.filter((p) => p[4] || Math.hypot(p[1] - x, p[2] - y) > 2 + g); } // (nothing before a door)
  return syncTown(N, tiles, seed);
}
function spotForLot(N, l, t) { // the free lot nearest to where the place is on the map; plain houses make way, if need be
  const cx = (((t.x ?? 50) + 7) / 100) * N.w, cy = (((t.y ?? 50) + 9) / 100) * N.h; for (const overFill of [0, 1]) for (const anyRow of [0, 1]) { let best = null; for (let y = 8; y < N.h - 6; y++) { if (!anyRow && !N.base.includes(y)) continue; for (let x = 2; x < N.w - l.w - 2; x++) { if (lotFree(N, l, x, y, { overFill })) continue; const [fx, fy] = [x + Math.floor(l.w / 2), y + 1]; if (!WALKS.includes((N.rows[fy] || '')[fx] || '')) continue; const c = Math.hypot(x + l.w / 2 - cx, (y - l.d / 2 - cy) * 1.3); if (!best || c < best.c) best = { c, x, y }; } } if (best) { N.fill = N.fill.filter((q) => !(best.x < q.x + q.w + 1 && q.x < best.x + l.w + 1 && best.y - l.d < q.y + 1 && q.y - q.d < best.y + 1)); return best; } }
  return null;
}
function grow(N) { N.w += 14; const add = 14, rx = N.w - 14 - 11; /* the new land lies in the west, so that the river keeps its bank */ N.rows = N.rows.map((r) => { const k = r[2]; return (k === 'c' || k === 'r' ? k : 'g').repeat(add) + r; }); N.rows = N.rows.map((r, y) => (N.base.slice(1).some((b) => y > b && y < b + 4) ? r.slice(0, 4) + 'r'.repeat(add + 2) + r.slice(add + 6) : r)); for (const l of lots(N)) l.x += add; for (const p of N.props) p[1] += add; for (const f of N.fences) { f[0] = f[4].wall && f[0] === 0 ? 0 : f[0] + add; f[2] += add; } N.ax += add; N.exit[0] += add; N.shift = (N.shift || 0) + add; return rx; }
function syncTown(N, tiles, seed) {
  for (const id of Object.keys(N.at)) if (!tiles.some((t) => t.id === id)) { unlay(N, N.at[id]); delete N.at[id]; }
  for (const t of tiles) { const want = lotFor(t), old = N.at[t.id], look = { o: want.o, k: t.k, s: t.s || 'm' };
    if (old && old.w === want.w && old.d === want.d && !!old.open === !!want.open && (!want.open || old.k === t.k)) { Object.assign(old, look); continue; }
    const l = { id: t.id, w: want.w, d: want.d, ...look, ...(want.open ? { open: 1 } : {}) }; let at = null;
    if (old) { unlay(N, old); delete N.at[t.id]; for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4]) { const x = old.x + Math.floor((old.w - l.w) / 2) + k; if (!lotFree(N, l, x, old.y)) { at = { x, y: old.y }; break; } } }
    for (let k = 0; k < 4 && !at; k++) { at = spotForLot(N, l, t); if (!at) grow(N); } if (!at) continue; l.x = at.x; l.y = at.y; N.at[t.id] = l; lay(N, l); pathTo(N, l); }
  return N;
}
// ---- changes by hand. Each returns '' or why it cannot be (then nothing has changed)
const tryTown = (N, f) => { const was = JSON.stringify(N), back = (why) => { const o = JSON.parse(was); for (const k of Object.keys(N)) delete N[k]; Object.assign(N, o); return why; }, r = f(); if (r) return back(r); return townSound(N) ? '' : back('Somebody could no longer reach a door.'); };
const moveLot = (N, l, x, y) => tryTown(N, () => { const why = lotFree(N, l, x, y, { me: l }); if (why) return why; if (!WALKS.includes((N.rows[y + 1] || '')[x + Math.floor(l.w / 2)] || '')) return 'Nobody could get to its door there.'; if (l.id) unlay(N, l); l.x = x; l.y = y; if (l.id) lay(N, l); else clearLot(N, l); pathTo(N, l); return ''; });
const propFree = (N, k, x, y, me) => { const [w, d] = sizeOf(k), s = solidCells(N, me); for (let j = y - d + 1; j <= y; j++) for (let i = x; i < x + w; i++) if (!N.rows[j] || !WALKS.includes(N.rows[j][i] || '') || s.has(j * 1000 + i) || (me !== undefined && N.props.some((p) => p !== me && DRAW[p[0]][3].flat && DRAW[k][3].flat && p[1] === i && p[2] === j))) return 'There is no space for it there.'; return ''; };
const moveProp = (N, p, x, y) => tryTown(N, () => { const why = propFree(N, p[0], x, y, p); if (why) return why; p[1] = x; p[2] = y; if (p[4] && p[4] !== '#') p[4] = ''; return ''; });
const addProp = (N, k, x, y, v, pal) => tryTown(N, () => { const why = propFree(N, k, x, y, null); if (why) return why; N.props.push([k, x, y, v || 0, '', ...(pal ? [pal] : [])]); return ''; });
const paintTownCell = (N, k, x, y) => { // one block of ground; streets, grass, water, a field
  if (x < 0 || y < 0 || x >= N.w || y >= N.h - 4 || 'ctvb'.includes(N.rows[y][x])) return false; if (N.rows[y][x] === k || lots(N).some((l) => x >= l.x && x < l.x + l.w && y > l.y - l.d && y <= l.y)) return false; if (k === 'w' && solidCells(N).has(y * 1000 + x)) return false;
  N.rows[y] = N.rows[y].slice(0, x) + k + N.rows[y].slice(x + 1); if (k !== 'g') N.props = N.props.filter((p) => p[4] || p[1] !== x || p[2] !== y || !/tree|pine|bush|rock|flowers|tuft/.test(p[0])); return true; };
// what is drawn and walked on
function assembleTown(N, tiles) {
  const houses = [], areas = [], props = N.props.map((p) => { const t = p[0] === 'signpost' && tiles.find((q) => q.id === p[4]); return [p[0], p[1], p[2], p[3], { src: p, ...(p[5] ? { pal: p[5] } : {}), ...(t ? { act: t.sub ? 'Go into ' + theName(t.n) : 'Spend time at ' + theName(t.n), name: t.n, tile: t.id } : {}) }]; });
  for (const l of Object.values(N.at)) { const t = tiles.find((q) => q.id === l.id); if (!t) continue; if (l.open) areas.push({ id: t.id, n: t.n, in: 'at ' + theName(t.n), d: t.d || '', x: l.x, y: l.y - l.d + 1, w: l.w, h: l.d + 1 }); else if (l.o.cave) props.push(['cavern', l.x, l.y, 0, { src: l, act: 'Go into ' + theName(t.n), name: t.n, tile: t.id }]); else houses.push({ ...l.o, x: l.x, y: l.y, w: l.w, d: l.d, sign: SIGN[l.o.sign], n: theName(t.n), title: t.n, tile: t.id, src: l }); }
  for (const l of N.fill) houses.push({ ...l.o, x: l.x, y: l.y, w: l.w, d: l.d, src: l });
  return { rows: N.rows, houses, props, fences: N.fences.map((f) => [f[0], f[1], f[2], f[3], { ...f[4], src: f }]), folk: [], areas, doors: [], exit: N.exit, start: [N.exit[0] + 3, N.h - 1.4, 'up'] };
}
// the light of the hour over the part you see; lit panes shine
function paintTown(cv, B, x0, y0, hour, sky) {
  const g = cv.getContext('2d'), a = { day: [255, 253, 246], dawn: [250, 214, 200], dusk: [236, 178, 150], night: [70, 82, 142] }[hour] || [255, 253, 246], f = { dusk: 0.5, dawn: 0.25, night: 0.95 }[hour] || 0, s = { rain: [0.74, 0.79, 0.88], storm: [0.56, 0.6, 0.72], fog: [0.88, 0.9, 0.92], snow: [0.9, 0.95, 1] }[sky] || [1, 1, 1];
  g.globalCompositeOperation = 'source-over'; g.fillStyle = `rgb(${a.map((v, i) => Math.round(v * s[i]))})`; g.fillRect(0, 0, cv.width, cv.height); if (!f) return; g.globalCompositeOperation = 'lighter';
  const glow = (x, y, r, c, q) => { x -= x0; y -= y0; if (x + r < 0 || y + r < 0 || x - r > cv.width || y - r > cv.height) return; const d = g.createRadialGradient(x, y, 2, x, y, r); d.addColorStop(0, `rgba(${c},${q})`); d.addColorStop(0.45, `rgba(${c},${q * 0.42})`); d.addColorStop(1, `rgba(${c},0)`); g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2); };
  for (const t of B.things) { if (t.y > y0 + cv.height + 200 || t.base < y0 - 200) continue; if (t.K.light) glow(t.x + t.K.light.x, t.y + t.K.light.y + 22, t.K.light.r, t.K.light.c, f); if (t.wins) { for (const [x, y] of t.wins) glow(t.x + x, t.y + y + 10, 46, [255, 196, 110], f * 0.42); if (!t.faded) { g.globalCompositeOperation = 'source-over'; g.globalAlpha = f; g.drawImage(litPanes(t), Math.round(t.x - x0), Math.round(t.y - y0)); g.globalAlpha = 1; g.globalCompositeOperation = 'lighter'; } } }
}
const panes = new Map();
function litPanes(t) { let c = panes.get(t.lit); if (!c) { c = canvas(t.cv.width, t.cv.height); const q = c.getContext('2d'), a = t.lit.getContext('2d').getImageData(0, 0, c.width, c.height), b = t.art.getContext('2d').getImageData(0, 0, c.width, c.height); for (let i = 0; i < a.data.length; i += 4) if (!a.data[i + 3] || b.data[i] + b.data[i + 1] + b.data[i + 2] <= 560) a.data[i + 3] = 0; q.putImageData(a, 0, 0); panes.set(t.lit, c); } return c; } // (only the panes that nothing hangs before)
function bakeTown(B) { // ground, flowers and the shadows under everything: one picture
  const g = B.cv.getContext('2d'); for (const t of B.things) if (t.K.flat) g.drawImage(t.cv, t.x, t.y);
  for (const t of B.things) for (const s of t.solids) { if (t.k === 'house') { g.fillStyle = 'rgba(16,10,40,.24)'; g.beginPath(); g.moveTo(s.x + s.w, t.base - 2); g.lineTo(s.x + s.w + 24, t.base - 14); g.lineTo(s.x + s.w + 24, t.base - s.h * 0.8); g.lineTo(s.x + s.w, t.base - s.h * 0.95); g.fill(); g.fillRect(s.x, t.base - 2, s.w, 5); } else if (t.k !== 'fence' && t.k !== 'post') disc(g, 'rgba(16,10,40,.24)', s.x + s.w / 2 + (t.tall ? 8 : 4), t.base - 5, t.k === 'lamp' ? 10 : s.w * (t.tall ? 0.95 : 0.55), t.k === 'lamp' ? 5 : t.tall ? 10 : 7); }
  return B.cv;
}
const petalsT = [];
function waterFx(g, B, cx, cy, vw, vh, now) {
  const t = now / 420; for (let y = Math.floor(cy / 16) * 16; y < cy + vh; y += 16) for (let x = Math.floor(cx / 16) * 16; x < cx + vw; x += 16) { const q = B.ground(x + 8, y + 8), s = nz(x >> 4, y >> 4); if (q === 'v') R(g, 'rgba(255,255,255,.55)', x - cx + 2 + s * 10, y - cy + ((now / 6 + s * 90) % 16), 2, 9); else if (q === 'w' && Math.sin(t + s * 40) > 0.72) { const e = x + 3 + s * 6, f = y + 4 + s * 7; if (B.ground(e + 8, f) === 'w' && !B.things.some((o) => o.k === 'house' && e > o.x && e < o.x + o.cv.width && f > o.y && f < o.base)) { R(g, 'rgba(235,250,255,.8)', e - cx, f - cy, 6, 1); R(g, 'rgba(235,250,255,.45)', e - cx + 1, f - cy + 1, 3, 1); } } }
  while (petalsT.length < 30) petalsT.push({ x: Math.random() * 2000, y: Math.random() * 2000, v: 9 + Math.random() * 13, w: Math.random() * 6 }); for (const p of petalsT) { const q = now / 1000, x = (((p.x + q * 11 + Math.sin(q + p.w) * 14 - cx) % vw) + vw) % vw, y = (((p.y + q * p.v - cy) % vh) + vh) % vh; R(g, Math.sin(q * 3 + p.w) > 0 ? '#fbd5e2' : '#f0a6c2', x, y, Math.sin(q * 2 + p.w) > 0 ? 3 : 2, 2); }
}
