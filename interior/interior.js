// 🧱 The interiors: a building is ONE plan. Only the floors are given (rooms and doorways) – the walls follow from them, two blocks
// high where they face you and one block seen from above, as in an RPG Maker map. Needs art.js.
// plan = { w, h, floor, face, top: [which, colour…], rooms: [{ n, in, x, y, w, h, floor?, face? }], doors: [[x, y, w, h]], exit: [x, y, w] or null on other floors, things: [[kind, x, y, {…}]], people, start, dark }
function buildInterior(plan) {
  const { w, h } = plan, cell = new Int16Array(w * h).fill(-1); // -1 nothing, 0… room, 1000 doorway, 1001 the way out
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : cell[y * w + x]);
  plan.rooms.forEach((r, i) => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) cell[y * w + x] = i; });
  for (const [x, y, dw, dh] of plan.doors) for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) cell[(y + j) * w + x + i] = 1000;
  const [ex, ey, ew] = plan.exit || [0, 0, 0]; for (let i = 0; i < ew; i++) cell[ey * w + ex + i] = 1001;
  const open = (x, y) => at(x, y) >= 0;
  const kindAt = (x, y) => { // what a block is: floor · face0 / face1 (upper and lower half of a wall you look at) · top · ''
    if (open(x, y)) return 'floor';
    if (open(x, y + 1) && at(x, y + 1) !== 1001) return 'face1';
    if (open(x, y + 2) && at(x, y + 2) !== 1001) return 'face0';
    for (let j = -1; j <= 3; j++) for (let i = -1; i <= 1; i++) if (at(x + i, y + j) >= 0 && at(x + i, y + j) !== 1001 && !(j > 0 && j < 3 && !i)) return 'top';
    return at(x - 1, y) === 1001 || at(x + 1, y) === 1001 ? 'top' : '';
  };
  const roomNear = (x, y) => { for (let j = 0; j < 4; j++) { const r = at(x, y + j); if (r >= 0 && r < 1000) return plan.rooms[r]; if (r === 1000) break; } for (const i of [-1, 1]) for (let j = 0; j < 3; j++) { const r = at(x + i, y + j); if (r >= 0 && r < 1000) return plan.rooms[r]; } return plan.rooms[0]; };
  const cv = document.createElement('canvas'); cv.width = w * T; cv.height = h * T; const g = cv.getContext('2d');
  const over = document.createElement('canvas'); over.width = w * T; over.height = h * T; const o = over.getContext('2d'); // what hangs above your head: the walls over the doorways
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = kindAt(x, y), r = at(x, y);
    if (k === 'floor') { const room = r < 1000 ? plan.rooms[r] : null, f = (room && room.floor) || plan.floor; FLOORS[f[0]](g, x, y, ...f.slice(1)); if (r === 1001) { const s = g.createLinearGradient(0, y * T, 0, y * T + T); s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.85)'); g.fillStyle = s; g.fillRect(x * T, y * T, T, T); } }
    else if (k === 'face0' || k === 'face1') { const f = roomNear(x, y).face || plan.face; FACES[f[0]](g, x, y, k === 'face1' ? 1 : 0, ...f.slice(1)); }
    else if (k === 'top') TOPS[plan.top[0]](g, x, y, ...plan.top.slice(1));
  }
  // edges and shadows
  const rock = plan.top[0] === 'rock', slab = plan.top[0] === 'slab' ? plan.top[1] || '#8b8f98' : '', lineC = rock ? '#0f0f12' : slab ? shade(slab, -0.66) : '#2a170b', hi = rock ? 'rgba(190,195,210,.5)' : slab ? shade(slab, 0.38) : '#8a5f3c';
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = kindAt(x, y), X = x * T, Y = y * T;
    if (k === 'top') { const not = (i, j) => kindAt(x + i, y + j) !== 'top';
      if (not(0, -1)) { R(g, lineC, X, Y, T, 2); R(g, hi, X, Y + 2, T, 2); } if (not(0, 1)) { R(g, hi, X, Y + T - 4, T, 1); R(g, lineC, X, Y + T - 3, T, 3); }
      if (not(-1, 0)) { R(g, lineC, X, Y, 2, T); R(g, hi, X + 2, Y, 2, T); } if (not(1, 0)) { R(g, lineC, X + T - 2, Y, 2, T); R(g, hi, X + T - 4, Y, 1, T); } }
    if (k === 'face0' || k === 'face1') { if (kindAt(x - 1, y) === 'top') { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(X, Y, 6, T); } if (kindAt(x + 1, y) === 'top') { g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(X + T - 3, Y, 3, T); } }
    if (k === 'floor' && at(x, y) !== 1001) { // the shadow a wall throws: to the right of it, as the light comes from the upper left, and at its foot
      if (!open(x - 1, y)) { g.fillStyle = 'rgba(10,5,20,.26)'; g.fillRect(X, Y, 12, T); g.fillStyle = 'rgba(10,5,20,.12)'; g.fillRect(X + 12, Y, 4, T); }
      if (kindAt(x, y - 1) === 'face1') { g.fillStyle = 'rgba(10,5,20,.3)'; g.fillRect(X, Y, T, 4); g.fillStyle = 'rgba(10,5,20,.13)'; g.fillRect(X, Y + 4, T, 5); } }
  }
  for (const [x, y0, dw, dh] of plan.doors) {
    const y = y0 + dh - 3; // (a longer way is a corridor: the wall over your head is at its lower end)
    const wd = plan.post || (rock ? '#6d6a64' : '#8a5a34');
    if (dh >= 3) { // through a wall you look at: two blocks of wall over your head, posts at the sides
      for (let i = 0; i < dw; i++) TOPS[plan.top[0]](o, x + i, y, ...plan.top.slice(1));
      R(o, lineC, x * T, y * T, dw * T, 2); R(o, hi, x * T, y * T + 2, dw * T, 2); R(o, lineC, x * T, y * T + T - 3, dw * T, 3);
      const Y = (y + 1) * T; R(o, lineC, x * T, Y, dw * T, 15); R(o, wd, x * T, Y + 1, dw * T, 12); R(o, shade(wd, 0.25), x * T, Y + 1, dw * T, 2); R(o, shade(wd, -0.25), x * T, Y + 10, dw * T, 2);
      for (const px of [x * T, (x + dw) * T - 6]) { R(g, lineC, px, Y, 6, 2 * T); R(g, wd, px + 1, Y, 4, 2 * T - 1); R(g, shade(wd, 0.25), px + 1, Y, 1, 2 * T - 1); }
      const s = g.createLinearGradient(0, Y, 0, Y + 44); s.addColorStop(0, 'rgba(0,0,0,.6)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(x * T + 6, Y, dw * T - 12, 44);
    }
  }
  // things
  const things = plan.things.map(([k, x, y, more]) => {
    const K = KINDS[k], W = K.w * T, c = document.createElement('canvas'); c.width = W; c.height = K.h; K.draw(c.getContext('2d'), W, K.h);
    const t = { k, K, cv: c, x: x * T, y: K.wall ? (y + 1) * T - K.up - K.h : (y + K.d) * T - K.h, base: K.wall ? 0 : (y + K.d) * T, on: true, ...(more || {}) };
    const b = K.flat ? null : K.wall ? null : { x: x * T + 2, y: y * T + (K.d === 1 ? 8 : 6), w: W - 4, h: K.d * T - (K.d === 1 ? 10 : 8) };
    t.solid = b; t.zone = b || { x: x * T, y: y * T, w: W, h: K.d * T }; t.act = (more && more.act) || K.act; t.name = (more && more.name) || K.name;
    return t;
  });
  const blocked = (x, y, skip) => { // feet: 14 × 7 pixels
    for (const [i, j] of [[-7, -6], [6, -6], [-7, 0], [6, 0]]) if (!open(Math.floor((x + i) / T), Math.floor((y + j) / T))) return true;
    for (const t of things) { const b = t.solid; if (b && x + 7 > b.x && x - 7 < b.x + b.w && y > b.y && y - 6 < b.y + b.h) return true; }
    for (const p of plan.folk || []) if (p !== skip && Math.abs(p.x - x) < 15 && Math.abs(p.y - y) < 10) return true;
    return false;
  };
  const roomAt = (x, y) => { const r = at(Math.floor(x / T), Math.floor((y - 2) / T)); return r >= 0 && r < 1000 ? r : -1; };
  const S = 16; // 👣 the way round walls and furniture, on a grid of half blocks
  const path = (x0, y0, x1, y1) => {
    const gw = (w * T) / S, gh = (h * T) / S, id = (i, j) => j * gw + i, mid = (i) => i * S + S / 2, free = (i, j) => i >= 0 && j >= 0 && i < gw && j < gh && !blocked(mid(i), mid(j) + 3);
    const near = (x, y) => { let best = null, bd = 1e9; const ci = Math.floor(x / S), cj = Math.floor((y - 3) / S); for (let r = 0; r < 7 && !best; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (free(ci + i, cj + j)) { const d = Math.hypot(mid(ci + i) - x, mid(cj + j) + 3 - y); if (d < bd) { bd = d; best = [ci + i, cj + j]; } } return best; };
    const a = near(x0, y0), b = near(x1, y1); if (!a || !b) return [];
    const from = new Map([[id(...a), -1]]), q = [a];
    for (let n = 0; n < q.length; n++) { const [i, j] = q[n]; if (i === b[0] && j === b[1]) break; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const u = i + di, v = j + dj; if (from.has(id(u, v)) || !free(u, v) || (di && dj && (!free(u, j) || !free(i, v)))) continue; from.set(id(u, v), id(i, j)); q.push([u, v]); } }
    if (!from.has(id(...b))) return [];
    const out = []; for (let c = id(...b); c !== -1; c = from.get(c)) out.unshift({ x: mid(c % gw), y: mid(Math.floor(c / gw)) + 3 }); return out;
  };
  const seenBy = (x, y) => { const s = new Set(); for (let j = -1; j <= 3; j++) for (let i = -1; i <= 1; i++) { const r = at(x + i, y + j); if (r >= 0 && r < 1000) s.add(r); } return s; };
  return { plan, cv, over, things, blocked, roomAt, path, at, seenBy, kindAt };
}
