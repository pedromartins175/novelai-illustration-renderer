// 🎨 The art of the interiors: every block and piece of furniture is drawn here by code (32-pixel blocks, no image files).
// A piece of furniture is an entry of KINDS: w × d blocks on the floor, h pixels tall, and how it is drawn.
const T = 32;
const shade = (c, a) => { // a < 0 darker, a > 0 lighter
  const n = parseInt(c.slice(1), 16), t = a < 0 ? 0 : 255, k = Math.abs(a);
  const f = (v) => Math.round(v + (t - v) * k);
  return '#' + ((1 << 24) + (f(n >> 16) << 16) + (f((n >> 8) & 255) << 8) + f(n & 255)).toString(16).slice(1);
};
const seeded = (s) => () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hash = (x, y) => seeded(x * 7349 + y * 9151 + 17)();
const R = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w === undefined ? 1 : w), Math.round(h === undefined ? 1 : h)); };
const disc = (g, c, x, y, rx, ry) => { // a filled ellipse without soft edges
  g.fillStyle = c; ry = ry || rx;
  for (let j = -Math.floor(ry); j <= ry; j++) { const hw = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry)))); if (hw >= 0) g.fillRect(Math.round(x) - hw, Math.round(y) + j, hw * 2 + 1, 1); }
};
// a box seen a little from above: its top, its front (f pixels high), a dark outline, light from the upper left
function block(g, x, y, w, h, f, c, o = {}) {
  const line = shade(c, -0.62), top = shade(c, 0.16), front = shade(c, -0.14);
  R(g, line, x, y + 1, w, h - 2); R(g, line, x + 1, y, w - 2, h);
  R(g, top, x + 1, y + 1, w - 2, h - f - 1); R(g, shade(c, 0.42), x + 1, y + 1, w - 2, 1); R(g, shade(c, 0.28), x + 1, y + 2, 1, h - f - 3);
  R(g, front, x + 1, y + h - f, w - 2, f - 1); R(g, shade(c, -0.02), x + 1, y + h - f, w - 2, 1); R(g, shade(c, -0.34), x + 1, y + h - 2, w - 2, 1); R(g, shade(c, -0.28), x + w - 2, y + h - f + 1, 1, f - 2);
  if (o.grain) { for (let k = 0; k < (w * h) / 130; k++) { const r = hash(k * 3 + w, h + k), q = hash(k, w * 5 + h); R(g, shade(c, q > 0.5 ? -0.02 : 0.07), x + 3 + r * (w - 14), y + 3 + q * Math.max(1, h - f - 5), 4 + r * 7, 1); R(g, shade(c, -0.22), x + 3 + q * (w - 14), y + h - f + 3 + r * Math.max(1, f - 6), 4 + q * 7, 1); } }
}
const door2 = (g, x, y, w, h, c, knob) => { R(g, shade(c, -0.45), x, y, w, h); R(g, shade(c, -0.05), x + 1, y + 1, w - 2, h - 2); R(g, shade(c, 0.2), x + 1, y + 1, w - 2, 1); R(g, shade(c, -0.2), x + 3, y + 4, w - 6, h - 8); R(g, shade(c, -0.1), x + 4, y + 5, w - 7, h - 9); R(g, '#e8d08a', knob, y + h / 2, 2, 3); };
const legs = (g, c, W, H, n = 3) => { for (const x of [2, W - 2 - n]) { R(g, shade(c, -0.6), x - 1, H - 9, n + 2, 9); R(g, shade(c, -0.22), x, H - 9, n, 8); } };
const pot = (g, x, y) => { R(g, '#4b2416', x - 8, y - 13, 16, 13); R(g, '#b3623a', x - 7, y - 12, 14, 11); R(g, '#d5835a', x - 7, y - 12, 14, 3); R(g, '#8a4526', x + 3, y - 9, 4, 8); };
const WOOD = '#9a6236', DARK = '#6e4324', WHITE = '#e6e8ea', STEEL = '#aeb6bf';

// ---- blocks ----
// stones: every pixel belongs to the nearest of a jittered grid of points; the gap between two stones is dark, each stone is lit from the upper left
function stonePixel(x, y, size, pal, sy = 1) {
  const cx = Math.floor(x / size), cy = Math.floor((y * sy) / size);
  let a = 1e9, b = 1e9, ax = 0, ay = 0, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const gx = cx + i, gy = cy + j, px = (gx + 0.15 + 0.7 * hash(gx, gy)) * size, py = (gy + 0.15 + 0.7 * hash(gy + 99, gx)) * size;
    const d = Math.hypot(x - px, y * sy - py);
    if (d < a) { b = a; a = d; ax = x - px; ay = y * sy - py; id = hash(gx * 3 + 1, gy * 5 + 2); } else if (d < b) b = d;
  }
  const edge = b - a;
  if (edge < 1.3) return pal[0];
  const lit = -(ax + ay) / size + (hash(x, y) - 0.5) * 0.28 + (id - 0.5) * 0.9;
  if (edge < 2.6) return lit > 0.1 ? pal[4] : pal[1];
  return pal[lit > 0.42 ? 4 : lit > 0.02 ? 3 : 2];
}
const PAL = { cobble: ['#3a3833', '#5b574e', '#777166', '#8a8477', '#a39d8e'], rock: ['#1f1f23', '#35353b', '#4a4a52', '#5c5d66', '#757783'] };
const FLOORS = {
  planks(g, X, Y, c = '#b57f4b') {
    for (let r = 0; r < 4; r++) {
      const row = Y * 4 + r, off = (row * 37) % 96;
      for (let x = 0; x < T; x++) {
        const wx = X * T + x + off, id = Math.floor(wx / 96), v = (hash(id, row) - 0.5) * 0.2, j = wx % 96 === 0;
        R(g, shade(c, j ? -0.42 : v), X * T + x, Y * T + r * 8, 1, 8);
        R(g, shade(c, j ? -0.42 : v + 0.13), X * T + x, Y * T + r * 8, 1, 1);
      }
      R(g, shade(c, -0.38), X * T, Y * T + r * 8 + 7, T, 1);
      for (let k = 0; k < 3; k++) R(g, shade(c, -0.14), X * T + hash(X * 9 + k, row) * 22, Y * T + r * 8 + 2 + k * 1.6, 5 + hash(row, X + k) * 7, 1);
    }
  },
  tiles(g, X, Y, a = '#c9dbe0', b = '#dbe8ea', s = 16) {
    for (let j = 0; j < T / s; j++) for (let i = 0; i < T / s; i++) {
      const c = (X * (T / s) + i + Y * (T / s) + j) % 2 ? a : b, x = X * T + i * s, y = Y * T + j * s, v = (hash(x, y) - 0.5) * 0.06;
      R(g, shade(a, -0.3), x, y, s, s); R(g, shade(c, v), x, y, s - 1, s - 1); R(g, shade(c, 0.45), x, y, s - 1, 1); R(g, shade(c, 0.3), x, y, 1, s - 1); R(g, shade(c, -0.09), x + 1, y + s - 2, s - 2, 1);
    }
  },
  cobble(g, X, Y) { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) R(g, stonePixel(X * T + x, Y * T + y, 11, PAL.cobble), X * T + x, Y * T + y); },
};
// the face of a wall: two blocks high. part 0 = upper, 1 = lower
const FACES = {
  plaster(g, X, Y, part, c = '#e3d3b4') {
    const x = X * T, y = Y * T; R(g, c, x, y, T, T);
    for (let k = 0; k < 9; k++) R(g, shade(c, k % 2 ? -0.05 : 0.2), x + hash(X * 5 + k, Y) * 28, y + hash(Y * 5 + k, X) * 30, 3, 1);
    if (!part) { R(g, '#4e2f1a', x, y, T, 7); R(g, '#8a5a34', x, y + 1, T, 4); R(g, '#b07c4c', x, y + 1, T, 1); R(g, shade(c, -0.22), x, y + 7, T, 3); }
    else { // panelling
      R(g, '#4e2f1a', x, y + 6, T, 26); R(g, '#b07c4c', x, y + 6, T, 1); R(g, '#8a5a34', x, y + 7, T, 2);
      for (let i = 0; i < 4; i++) { R(g, '#7b4f2d', x + i * 8, y + 11, 7, 15); R(g, '#94633a', x + i * 8, y + 11, 1, 15); R(g, '#94633a', x + i * 8, y + 11, 7, 1); }
      R(g, '#8a5a34', x, y + 27, T, 3); R(g, '#a87546', x, y + 27, T, 1);
    }
  },
  tiles(g, X, Y, part, c = '#dfeaec') {
    const x = X * T, y = Y * T; R(g, shade(c, -0.24), x, y, T, T);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const v = (hash(X * 4 + i, Y * 4 + j) - 0.5) * 0.07, k = part && j === 0 ? '#5f9fb0' : shade(c, v); R(g, k, x + i * 8, y + j * 8, 7, 7); R(g, shade(k, 0.5), x + i * 8, y + j * 8, 7, 1); }
    if (!part) { R(g, '#53636a', x, y, T, 4); R(g, '#8da0a8', x, y + 1, T, 2); R(g, shade(c, -0.34), x, y + 4, T, 2); } else R(g, '#7f9097', x, y + 29, T, 3);
  },
  brick(g, X, Y, part, c = '#6b5648') {
    const x = X * T, y = Y * T; R(g, '#2a211d', x, y, T, T);
    for (let r = 0; r < 4; r++) for (let px = 0; px < T; px++) {
      const wx = X * T + px + (r % 2) * 8, id = Math.floor(wx / 16), m = wx % 16; if (m === 15) continue;
      const v = (hash(id, Y * 4 + r) - 0.5) * 0.36; R(g, shade(c, v), x + px, y + r * 8, 1, 7); R(g, shade(c, v + 0.16), x + px, y + r * 8, 1, 1); R(g, shade(c, v - 0.2), x + px, y + r * 8 + 6, 1, 1); if (m === 0) R(g, shade(c, v + 0.1), x + px, y + r * 8, 1, 6);
    }
    if (!part) { g.fillStyle = 'rgba(0,0,0,.34)'; g.fillRect(x, y, T, 6); }
    else if (hash(X, Y) < 0.5) for (let k = 0; k < 9; k++) R(g, k % 2 ? '#4d6a3c' : '#3a5230', x + hash(X + k, 3) * 28, y + 24 + hash(k, X) * 7, 3, 2);
  },
};
const TOPS = { // seen from above
  wood(g, X, Y) { const x = X * T, y = Y * T; R(g, '#54341f', x, y, T, T); for (let k = 0; k < 7; k++) R(g, k % 2 ? '#5f3c24' : '#4a2d1a', x + hash(X * 3 + k, Y) * 24, y + hash(Y * 3 + k, X) * 31, 8, 1); },
  rock(g, X, Y) { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) R(g, stonePixel(X * T + x, Y * T + y, 10, PAL.rock), X * T + x, Y * T + y); },
};

// ---- furniture ---- act: what E offers; say: the words for the story; flat = lies on the floor; wall = hangs on a wall (y = the lower wall block)
const KINDS = {
  bed: { w: 2, d: 2, h: 86, name: 'Bed', act: 'Lie down for a while', light: 0, draw(g, W, H) {
    block(g, 1, 0, W - 2, 30, 20, DARK, { grain: 1 }); R(g, '#3d2413', 2, 26, W - 4, H - 28); R(g, '#eef0f4', 4, 22, W - 8, H - 30);
    for (const x of [6, W / 2 + 1]) { R(g, '#aab2c0', x, 23, W / 2 - 8, 15); R(g, '#ffffff', x + 1, 23, W / 2 - 10, 12); R(g, '#dfe4ec', x + 2, 31, W / 2 - 12, 3); }
    R(g, '#274a78', 3, 42, W - 6, H - 50); R(g, '#3c6ea8', 4, 42, W - 8, H - 52); R(g, '#dfe9f5', 4, 42, W - 8, 6); R(g, '#a9bed8', 4, 47, W - 8, 1);
    for (let k = 0; k < 5; k++) { R(g, '#346298', 9 + k * 11, 50, 1, H - 62); R(g, '#4f83bf', 10 + k * 11, 50, 1, H - 64); }
    block(g, 1, H - 14, W - 2, 14, 10, DARK, { grain: 1 }); } },
  nightstand: { w: 1, d: 1, h: 52, name: 'Lamp', act: 'Switch the lamp on or off', light: { x: 16, y: 10, r: 92, c: [255, 190, 110] }, draw(g, W, H) {
    block(g, 3, 20, 26, 32, 21, WOOD, { grain: 1 }); R(g, '#4b2c17', 6, 35, 20, 12); R(g, '#a66d3f', 7, 36, 18, 10); R(g, '#e8d08a', 15, 40, 3, 2);
    R(g, '#5a4630', 15, 16, 3, 10); R(g, '#8a6c49', 11, 25, 11, 2); R(g, '#7c5a22', 8, 3, 17, 14); R(g, '#ffe7a8', 9, 4, 15, 12); R(g, '#fff6d6', 11, 5, 6, 10); } },
  wardrobe: { w: 2, d: 1, h: 84, name: 'Wardrobe', act: 'Change clothes', draw(g, W, H) { block(g, 1, 0, W - 2, H, H - 12, WOOD, { grain: 1 }); door2(g, 5, 17, 26, H - 24, WOOD, 27); door2(g, 33, 17, 26, H - 24, WOOD, 35); } },
  desk: { w: 2, d: 1, h: 48, name: 'Desk', act: 'Sit down and work at the desk', draw(g, W, H) {
    legs(g, WOOD, W, H); block(g, 0, 12, W, 30, 7, WOOD, { grain: 1 }); R(g, '#2b2f38', 20, 3, 25, 17); R(g, '#8fd0e8', 22, 5, 21, 12); R(g, '#c9eef8', 23, 6, 8, 3); R(g, '#5d9fc0', 24, 12, 12, 1); R(g, '#3a3f4a', 18, 20, 29, 7); R(g, '#6a7180', 20, 21, 25, 4);
    R(g, '#f5f1e4', 50, 20, 9, 11); R(g, '#b6b09c', 51, 23, 6, 1); R(g, '#b6b09c', 51, 26, 6, 1); R(g, '#b3443c', 6, 19, 8, 9); R(g, '#d96a60', 7, 19, 5, 7); } },
  chair: { w: 1, d: 1, h: 42, draw(g, W, H) { R(g, '#3d2413', 6, H - 16, 20, 15); R(g, '#7b4f2d', 7, H - 13, 3, 11); R(g, '#7b4f2d', 22, H - 13, 3, 11); block(g, 6, H - 26, 20, 14, 4, WOOD); R(g, '#b8503f', 8, H - 24, 16, 7); R(g, '#d8705c', 8, H - 24, 16, 1); } },
  chairBack: { w: 1, d: 1, h: 46, name: 'Desk', act: 'Sit down and work at the desk', draw(g, W, H) { R(g, '#3d2413', 6, H - 14, 4, 14); R(g, '#3d2413', 22, H - 14, 4, 14); block(g, 6, H - 24, 20, 14, 4, WOOD); block(g, 5, H - 42, 22, 24, 20, WOOD); for (let k = 0; k < 3; k++) R(g, '#4b2c17', 9 + k * 5, H - 35, 3, 13); } },
  shelf: { w: 2, d: 1, h: 82, name: 'Bookshelf', act: 'Pick a book and read', draw(g, W, H) {
    block(g, 1, 0, W - 2, H, H - 10, DARK, { grain: 1 }); const r = seeded(5);
    for (let s = 0; s < 3; s++) { const y = 14 + s * 22; R(g, '#2b180c', 5, y, W - 10, 18); let x = 6; while (x < W - 11) { const w = 3 + Math.floor(r() * 3), h = 11 + Math.floor(r() * 6); if (r() < 0.1) { x += 5; continue; } const c = ['#a33b36', '#3f62a8', '#4e8a46', '#c79a3a', '#7a559e', '#d9d2bd', '#3a8a8a'][Math.floor(r() * 7)]; R(g, shade(c, -0.35), x, y + 18 - h, w, h); R(g, c, x, y + 18 - h, w - 1, h); R(g, shade(c, 0.35), x, y + 18 - h, 1, h); R(g, '#efe3b8', x, y + 21 - h, w - 1, 1); x += w; } R(g, '#a06a3e', 5, y + 18, W - 10, 2); } } },
  sofa: { w: 3, d: 1, h: 50, name: 'Sofa', act: 'Sit on the sofa', draw(g, W, H) {
    const c = '#4f7f78'; block(g, 4, 2, W - 8, 30, 14, c); for (let k = 0; k < 2; k++) { block(g, 11 + k * 37, 22, 37, 22, 9, shade(c, 0.08)); } block(g, 0, 12, 13, 36, 24, c); block(g, W - 13, 12, 13, 36, 24, c);
    R(g, '#7c4a24', 20, 12, 15, 15); R(g, '#e0a050', 21, 12, 13, 13); R(g, '#f0c07a', 21, 12, 13, 2); R(g, '#2f2016', 3, H - 2, 4, 2); R(g, '#2f2016', W - 7, H - 2, 4, 2); } },
  lowtable: { w: 2, d: 1, h: 34, name: 'Low table', act: 'Have a cup of tea at the table', draw(g, W, H) { legs(g, WOOD, W, H); block(g, 1, 4, W - 2, 24, 5, WOOD, { grain: 1 }); disc(g, '#5a6570', 20, 12, 5, 3); disc(g, '#eef1f4', 20, 11, 5, 3); disc(g, '#9a6a34', 20, 11, 3, 1.5); R(g, '#b3443c', 38, 9, 13, 9); R(g, '#f3ecd8', 39, 16, 11, 1); } },
  tv: { w: 2, d: 1, h: 66, name: 'TV', act: 'Turn on the TV', light: { x: 32, y: 20, r: 60, c: [120, 170, 255], night: 1 }, draw(g, W, H) { block(g, 2, 38, W - 4, 28, 18, DARK, { grain: 1 }); R(g, '#301c0e', 8, 52, 22, 10); R(g, '#301c0e', 34, 52, 22, 10); R(g, '#15171c', 7, 2, 50, 34); R(g, '#3a3f4a', 7, 2, 50, 1); R(g, '#1f3550', 9, 4, 46, 29); R(g, '#35557c', 9, 4, 46, 9); for (let k = 0; k < 9; k++) R(g, '#4f7cae', 12 + k * 2, 28 - k * 2, 9, 1); R(g, '#15171c', 27, 36, 10, 5); } },
  rug: { w: 5, d: 3, h: 96, flat: 1, draw(g, W, H) { const c = '#a5443c'; R(g, shade(c, -0.5), 2, 4, W - 4, H - 8); R(g, c, 4, 6, W - 8, H - 12); R(g, '#e7c98a', 8, 10, W - 16, H - 20); R(g, shade(c, -0.14), 10, 12, W - 20, H - 24); for (let x = 20; x < W - 16; x += 24) for (let y = 24; y < H - 16; y += 24) { disc(g, '#e7c98a', x + 4, y, 6, 6); disc(g, c, x + 4, y, 4, 4); disc(g, '#e7c98a', x + 4, y, 1.5, 1.5); } for (let y = 6; y < H - 6; y += 3) { R(g, '#e7d9b4', 0, y, 3, 1); R(g, '#e7d9b4', W - 3, y, 3, 1); } } },
  mat: { w: 2, d: 1, h: 32, flat: 1, draw(g, W, H) { R(g, '#2f5f74', 6, 5, W - 12, 21); R(g, '#6fb0c8', 7, 6, W - 14, 19); R(g, '#a5d6e6', 9, 8, W - 18, 15); for (let x = 12; x < W - 10; x += 5) R(g, '#6fb0c8', x, 10, 2, 11); } },
  doormat: { w: 2, d: 1, h: 32, flat: 1, draw(g, W, H) { R(g, '#3c2a18', 5, 5, W - 10, 22); R(g, '#8b6a3e', 6, 6, W - 12, 20); for (let y = 8; y < 25; y += 3) R(g, '#a5834f', 7, y, W - 14, 1); } },
  plant: { w: 1, d: 1, h: 62, name: 'Plant', act: 'Water the plant', draw(g, W, H) { const r = seeded(9); for (const [n, c] of [[26, '#1f4a2a'], [22, '#2f6b38'], [16, '#4a9148'], [8, '#7fc063']]) for (let k = 0; k < n; k++) { const a = r() * 6.28, q = r() * (c === '#7fc063' ? 8 : 14); disc(g, c, 16 + Math.cos(a) * q * 0.9 - (c === '#7fc063' ? 2 : 0), 22 + Math.sin(a) * q * 1.25 - (c === '#7fc063' ? 4 : 0), 3, 2); } R(g, '#5b3a20', 15, 36, 3, 14); pot(g, 16, H - 1); } },
  lamp: { w: 1, d: 1, h: 74, name: 'Floor lamp', act: 'Switch the lamp on or off', light: { x: 16, y: 14, r: 125, c: [255, 195, 120] }, draw(g, W, H) { disc(g, '#26211c', 16, H - 4, 8, 3); disc(g, '#5a5148', 16, H - 5, 7, 2); R(g, '#26211c', 14, 20, 4, H - 25); R(g, '#8a7c6a', 15, 20, 2, H - 26); for (let y = 0; y < 20; y++) { const w = 7 + y * 0.3; R(g, '#7c5a22', 16 - w - 1, y + 2, w * 2 + 2, 1); R(g, y > 2 && y < 18 ? '#ffe7a8' : '#e0b868', 16 - w, y + 2, w * 2, 1); R(g, '#fff6d6', 16 - w + 3, y + 2, 5, 1); } } },
  counter: { w: 1, d: 1, h: 46, draw(g, W, H) { kitchenUnit(g, W, H); R(g, '#7b4f2d', 7, 6, 18, 11); R(g, '#c99a62', 8, 6, 16, 9); R(g, '#d9473c', 11, 8, 5, 4); R(g, '#f0f0ea', 19, 8, 2, 6); } },
  drawers: { w: 1, d: 1, h: 46, draw(g, W, H) { kitchenUnit(g, W, H); disc(g, '#3a3f46', 11, 10, 5, 4); disc(g, '#8fa0ae', 11, 9, 5, 4); R(g, '#c9a53a', 20, 3, 5, 12); R(g, '#f0d070', 21, 3, 2, 12); } },
  sink: { w: 2, d: 1, h: 50, name: 'Kitchen sink', act: 'Wash the dishes', draw(g, W, H) { kitchenUnit(g, W, H, 4); R(g, '#5d676f', 14, 8, 36, 14); R(g, '#8d99a3', 15, 9, 34, 12); R(g, '#6c7881', 16, 10, 32, 5); R(g, '#c8d2d9', 15, 20, 34, 1); R(g, '#3e464d', 30, 0, 5, 12); R(g, '#dbe3e8', 31, 1, 2, 10); R(g, '#dbe3e8', 31, 1, 7, 2); } },
  stove: { w: 1, d: 1, h: 46, name: 'Stove', act: 'Cook something', light: 0, draw(g, W, H) { block(g, 0, 0, W, H, 26, '#8b939c'); R(g, '#23262b', 3, 3, 26, 15); for (const [x, y] of [[9, 7], [22, 7], [9, 14], [22, 14]]) { disc(g, '#4a5058', x, y, 4, 2.4); disc(g, '#15171a', x, y, 2, 1); } for (let k = 0; k < 4; k++) R(g, '#22262b', 5 + k * 6, 22, 3, 3); R(g, '#22262b', 4, 28, 24, 13); R(g, '#3d4650', 6, 30, 20, 9); R(g, '#d8dfe4', 5, 27, 22, 1); R(g, '#2a2d31', 4, 1, 12, 9); R(g, '#b8503f', 5, 1, 10, 7); R(g, '#d8705c', 5, 1, 10, 2); } },
  fridge: { w: 1, d: 1, h: 82, name: 'Fridge', act: 'Look for something to eat', draw(g, W, H) { block(g, 1, 0, W - 2, H, H - 10, '#d5dbe0'); R(g, '#8a949c', 2, 36, W - 4, 2); R(g, '#77818a', 24, 18, 3, 14); R(g, '#77818a', 24, 42, 3, 18); R(g, '#ffffff', 4, 13, 2, 20); R(g, '#ffffff', 4, 42, 2, 28); R(g, '#f0d070', 9, 16, 7, 7); R(g, '#e07a6a', 12, 46, 6, 8); } },
  cabinet: { w: 2, d: 1, h: 34, wall: 1, up: 18, draw(g, W, H) { block(g, 0, 0, W, H, H - 5, WOOD); door2(g, 3, 7, 28, H - 10, WOOD, 27); door2(g, 33, 7, 28, H - 10, WOOD, 35); } },
  table: { w: 2, d: 2, h: 70, name: 'Dining table', act: 'Sit down to eat', draw(g, W, H) { legs(g, WOOD, W, H, 5); block(g, 0, 12, W, 52, 7, WOOD, { grain: 1 }); R(g, '#c9dfe2', 18, 14, 28, 42); R(g, '#e9f4f5', 19, 14, 26, 41); for (const y of [23, 46]) { disc(g, '#8b98a0', 32, y + 1, 8, 5); disc(g, '#ffffff', 32, y, 8, 5); disc(g, '#dfe6ea', 32, y, 5, 3); } disc(g, '#5b3a20', 32, 35, 7, 4); disc(g, '#b07c4c', 32, 34, 7, 4); disc(g, '#d9473c', 29, 32, 3); disc(g, '#e8b23a', 34, 33, 3); disc(g, '#6fae4a', 32, 30, 2.5); } },
  shower: { w: 2, d: 2, h: 128, name: 'Shower', act: 'Take a shower', draw(g, W, H) { // a stall: the tiled corner behind, the tray, and glass in front of it
    R(g, '#8fb4c0', 2, 12, W - 4, 52); for (let j = 0; j < 7; j++) for (let i = 0; i < 8; i++) { const c = (i + j) % 2 ? '#8cc4d4' : '#a9d8e4'; R(g, c, 3 + i * 7.3, 13 + j * 7.3, 6, 6); R(g, '#d8f2f7', 3 + i * 7.3, 13 + j * 7.3, 6, 1); }
    R(g, '#55646b', 2, 62, W - 4, 62); R(g, '#e9f0f2', 3, 62, W - 6, 58); R(g, '#cddadd', 7, 67, W - 14, 46); R(g, '#dde8ea', 8, 69, W - 16, 42); for (let k = 0; k < 5; k++) R(g, '#c3d2d6', 11, 74 + k * 8, W - 22, 1); disc(g, '#68767c', 32, 90, 4, 3); disc(g, '#2f383c', 32, 90, 2, 1.4);
    R(g, '#4a555b', 47, 18, 4, 38); R(g, '#dbe5ea', 48, 18, 2, 38); R(g, '#4a555b', 30, 16, 20, 4); R(g, '#dbe5ea', 31, 17, 18, 2); R(g, '#4a555b', 24, 19, 14, 6); R(g, '#c0ccd2', 25, 19, 12, 4); R(g, '#c0483e', 45, 46, 4, 4); R(g, '#3f6fb0', 50, 46, 4, 4);
    g.fillStyle = 'rgba(200,235,245,.55)'; for (let k = 0; k < 6; k++) g.fillRect(26 + k * 2, 26 + (k % 2) * 3, 1, 50);
    g.fillStyle = 'rgba(170,220,235,.34)'; g.fillRect(2, 48, W - 4, 76); g.fillStyle = 'rgba(255,255,255,.5)'; for (let k = 0; k < 22; k++) { g.fillRect(10 + k, 96 - k * 1.6, 3, 2); g.fillRect(40 + k * 0.8, 112 - k * 1.6, 2, 2); }
    for (const [x, y, w, h] of [[1, 46, W - 2, 4], [1, 122, W - 2, 5], [1, 46, 4, 80], [W - 5, 46, 4, 80], [31, 48, 3, 76]]) { R(g, '#4a555b', x, y, w, h); R(g, '#c9d5da', x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2)); } R(g, '#4a555b', 36, 84, 3, 14); } },
  basin: { w: 1, d: 1, h: 78, name: 'Washbasin', act: 'Look in the mirror and freshen up', draw(g, W, H) { R(g, '#5f6e75', 4, 0, 24, 30); R(g, '#9fd0e0', 6, 2, 20, 26); R(g, '#d5f0f7', 7, 3, 7, 24); R(g, '#eefbff', 9, 3, 2, 24); block(g, 2, 42, 28, 36, 22, '#a87a50'); R(g, '#eef3f5', 2, 42, 28, 12); R(g, '#8b989e', 2, 54, 28, 1); disc(g, '#9aa9b0', 16, 48, 9, 4); disc(g, '#cfe6ee', 16, 48, 7, 3); R(g, '#59666c', 14, 37, 4, 8); R(g, '#dbe5ea', 15, 37, 2, 7); door2(g, 5, 58, 11, 16, '#a87a50', 12); door2(g, 16, 58, 11, 16, '#a87a50', 18); } },
  toilet: { w: 1, d: 1, h: 58, name: 'Toilet', act: 'Use the toilet', draw(g, W, H) { block(g, 6, 4, 20, 26, 18, WHITE); R(g, '#9aa5ab', 14, 6, 5, 2); disc(g, '#5f6a70', 16, 40, 11, 12); disc(g, '#f6f8f9', 16, 39, 10, 11); disc(g, '#b8c4ca', 16, 39, 7, 8); disc(g, '#86b8cc', 16, 41, 5, 5); R(g, '#5f6a70', 9, 50, 14, 8); R(g, '#d5dce0', 10, 49, 12, 8); } },
  washer: { w: 1, d: 1, h: 50, name: 'Washing machine', act: 'Do the laundry', draw(g, W, H) { block(g, 1, 0, W - 2, H, 34, WHITE); R(g, '#8a949c', 4, 19, 24, 1); R(g, '#3f6fb0', 5, 17, 7, 1); disc(g, '#5f6a70', 16, 34, 10, 10); disc(g, '#b9c4ca', 16, 34, 9, 9); disc(g, '#2c4a66', 16, 34, 7, 7); disc(g, '#5f93bd', 14, 32, 3, 3); } },
  basket: { w: 1, d: 1, h: 36, name: 'Laundry basket', act: 'Sort the laundry', draw(g, W, H) { R(g, '#5b3f1f', 4, 10, 24, 25); R(g, '#b88d52', 5, 11, 22, 23); for (let y = 12; y < 33; y += 4) for (let x = 5; x < 27; x += 4) R(g, '#94693a', x + (y % 8 ? 2 : 0), y, 2, 3); disc(g, '#3c6ea8', 12, 10, 7, 4); disc(g, '#e6e8ea', 21, 9, 6, 4); disc(g, '#c0483e', 16, 7, 5, 3); } },
  shoes: { w: 2, d: 1, h: 42, name: 'Shoe rack', act: 'Put on or take off your shoes', draw(g, W, H) { block(g, 1, 0, W - 2, H, 28, WOOD, { grain: 1 }); R(g, '#2b180c', 5, 18, W - 10, 9); R(g, '#2b180c', 5, 30, W - 10, 9); ['#c0483e', '#e6e8ea', '#3c3f46', '#7b4f2d'].forEach((c, k) => { R(g, c, 8 + k * 13, 23, 9, 4); R(g, shade(c, -0.3), 8 + k * 13, 26, 9, 1); R(g, c, 8 + k * 13, 35, 9, 4); }); R(g, '#5f8f4a', 44, 2, 6, 5); } },
  window: { w: 2, d: 1, h: 42, wall: 1, up: 12, win: 1, draw(g, W, H) { R(g, '#3d2413', 4, 0, W - 8, 40); R(g, '#a87546', 5, 1, W - 10, 37); R(g, '#3d2413', 8, 4, W - 16, 30); R(g, '#a87546', 30, 4, 4, 30); R(g, '#a87546', 8, 18, W - 16, 2); R(g, '#c89a68', 2, 37, W - 4, 3); R(g, '#3d2413', 2, 40, W - 4, 2); } },
  picture: { w: 1, d: 1, h: 26, wall: 1, up: 20, draw(g, W, H) { R(g, '#4b2c17', 2, 0, 28, 24); R(g, '#d3a94e', 3, 1, 26, 22); R(g, '#8fc4e0', 6, 4, 20, 16); R(g, '#5f9a56', 6, 13, 20, 7); disc(g, '#3f7a44', 12, 13, 5, 4); R(g, '#fff2b0', 20, 6, 4, 3); } },
  clock: { w: 1, d: 1, h: 20, wall: 1, up: 24, draw(g) { disc(g, '#2b180c', 16, 10, 9); disc(g, '#f3eee0', 16, 10, 7); R(g, '#2b180c', 16, 5, 1, 6); R(g, '#b3443c', 16, 10, 5, 1); } },
  hooks: { w: 2, d: 1, h: 44, wall: 1, up: 6, draw(g, W) { R(g, '#4b2c17', 2, 0, W - 4, 6); R(g, '#a87546', 3, 1, W - 6, 4); for (const [x, c] of [[8, '#5a6b4a'], [34, '#8a3f46']]) { R(g, shade(c, -0.5), x, 5, 19, 34); R(g, c, x + 1, 6, 17, 32); R(g, shade(c, 0.2), x + 2, 7, 3, 29); R(g, shade(c, -0.25), x + 9, 8, 1, 30); } } },
  // ---- dungeon ----
  torch: { w: 1, d: 1, h: 44, wall: 1, up: 8, fire: 1, light: { x: 16, y: 10, r: 150, c: [255, 160, 70], always: 1 }, draw(g) { R(g, '#17130f', 13, 18, 7, 24); R(g, '#7b4f2d', 14, 19, 5, 22); R(g, '#55595f', 11, 20, 11, 5); R(g, '#8b9199', 11, 20, 11, 1); } },
  barrel: { w: 1, d: 1, h: 44, name: 'Barrel', act: 'Look inside the barrel', draw(g, W, H) { for (let y = 8; y < H; y++) { const k = Math.sin(((y - 8) / (H - 8)) * 3.14), w = 10 + k * 3.4; R(g, '#2b180c', 16 - w - 1, y, w * 2 + 2, 1); for (let x = -w; x < w; x++) { const s = Math.floor((x + 16) / 5); R(g, shade('#96602f', (x < -3 ? 0.14 : x > 6 ? -0.3 : 0) + (s % 2 ? 0.05 : -0.05) - ((Math.floor(x) + 16) % 5 === 0 ? 0.25 : 0)), 16 + x, y); } } for (const y of [14, 33]) { R(g, '#33373d', 4, y, 24, 4); R(g, '#8b9199', 5, y, 14, 1); } disc(g, '#2b180c', 16, 9, 11, 6); disc(g, '#b57b43', 16, 8, 10, 5); disc(g, '#7b4f2d', 16, 8, 8, 3.6); R(g, '#a06a3a', 9, 8, 14, 1); } },
  crate: { w: 1, d: 1, h: 44, name: 'Crate', act: 'Break the crate open', draw(g, W, H) { block(g, 1, 0, W - 2, H, 28, '#a3733f', { grain: 1 }); R(g, '#5b3a1c', 4, 19, 24, 22); R(g, '#b98a52', 5, 20, 22, 20); R(g, '#8a5f33', 7, 23, 18, 14); for (let k = 0; k < 15; k++) { R(g, '#5b3a1c', 7 + k * 1.2, 36 - k, 4, 1); R(g, '#c99a62', 7 + k * 1.2, 35 - k, 4, 1); } } },
  chest: { w: 1, d: 1, h: 38, name: 'Chest', act: 'Open the chest', draw(g, W, H) { block(g, 2, 2, 28, H - 2, 20, '#8f5326', { grain: 1 }); R(g, '#3a2110', 2, 17, 28, 2); for (const x of [5, 24]) { R(g, '#6d5414', x - 1, 2, 5, H - 3); R(g, '#e2b93f', x, 3, 3, H - 5); } R(g, '#6d5414', 12, 14, 9, 11); R(g, '#f2d262', 13, 15, 7, 9); R(g, '#3a2110', 16, 18, 2, 4); } },
  pillar: { w: 1, d: 1, h: 98, draw(g, W, H) { const c = '#7d7a72'; for (let y = 12; y < H - 12; y++) for (let x = -10; x < 11; x++) R(g, shade(c, (x < -5 ? 0.16 : x > 5 ? -0.34 : 0) + (hash(x + 40, y) - 0.5) * 0.1 - ((y % 20 === 0) ? 0.3 : 0)), 16 + x, y); R(g, '#22211f', 5, 12, 1, H - 24); R(g, '#22211f', 27, 12, 1, H - 24); block(g, 1, 0, 30, 16, 7, c); block(g, 1, H - 20, 30, 20, 10, c); } },
  hay: { w: 2, d: 1, h: 34, name: 'Straw bed', act: 'Search the straw', draw(g, W, H) { const r = seeded(3); disc(g, '#5f4a1c', 32, 19, 30, 13); disc(g, '#b8943f', 32, 17, 29, 12); for (let k = 0; k < 110; k++) { const a = r() * 6.28, q = Math.sqrt(r()); R(g, ['#d9b95c', '#f0d684', '#94742e', '#c7a54a'][k % 4], 30 + Math.cos(a) * q * 26, 17 + Math.sin(a) * q * 10, 5 + r() * 5, 1); } } },
  bars: { w: 2, d: 1, h: 76, name: 'Iron bars', act: 'Try the iron bars', draw(g, W, H) { for (const y of [6, 40, H - 8]) { R(g, '#131518', 0, y, W, 6); R(g, '#5d646d', 0, y + 1, W, 3); R(g, '#8b939c', 0, y + 1, W, 1); } for (let x = 3; x < W; x += 8) { R(g, '#131518', x, 0, 5, H); R(g, '#5d646d', x + 1, 0, 3, H - 1); R(g, '#9aa3ac', x + 1, 0, 1, H - 1); } } },
  bones: { w: 1, d: 1, h: 26, flat: 1, name: 'Bones', act: 'Look at the bones', draw(g) { disc(g, '#3a382f', 12, 12, 7, 6); disc(g, '#d9d3bd', 12, 11, 6, 5); R(g, '#3a382f', 9, 11, 3, 3); R(g, '#3a382f', 14, 11, 3, 3); for (const [x, y] of [[17, 19], [5, 21], [20, 9]]) { R(g, '#3a382f', x, y, 10, 4); R(g, '#d9d3bd', x + 1, y + 1, 8, 2); } } },
  altar: { w: 3, d: 1, h: 60, name: 'Stone altar', act: 'Examine the altar', light: { x: 48, y: 8, r: 70, c: [150, 120, 255], always: 1 }, draw(g, W, H) { block(g, 2, 14, W - 4, H - 14, 28, '#6b6872'); R(g, '#3a2454', 34, 16, 28, 40); R(g, '#6a439a', 35, 16, 26, 38); R(g, '#d8b84a', 35, 50, 26, 2); disc(g, '#d8b84a', 48, 38, 6, 6); disc(g, '#6a439a', 48, 38, 3, 3); for (const x of [12, 82]) { R(g, '#e9e3cd', x, 6, 5, 14); R(g, '#b9b199', x + 3, 6, 2, 14); R(g, '#ffd36a', x + 1, 0, 3, 6); R(g, '#fff6c8', x + 2, 2, 1, 3); } disc(g, '#2a1b40', 48, 11, 8, 9); disc(g, '#9a78f0', 48, 10, 7, 8); disc(g, '#d9caff', 46, 7, 3, 3); } },
  puddle: { w: 2, d: 1, h: 32, flat: 1, draw(g) { disc(g, '#27343a', 30, 17, 25, 10); disc(g, '#3f5a66', 30, 17, 23, 9); disc(g, '#57798a', 26, 15, 13, 4); R(g, '#a9c8d6', 18, 12, 9, 1); R(g, '#a9c8d6', 34, 20, 6, 1); } },
  banner: { w: 1, d: 1, h: 54, wall: 1, up: 4, draw(g) { R(g, '#17130f', 3, 0, 26, 4); R(g, '#9a7838', 4, 1, 24, 2); for (let y = 3; y < 50; y++) { const cut = y > 40 ? (y - 40) : 0; R(g, '#3f1216', 5, y, 22, 1); R(g, '#8a2a30', 6, y, 20, 1); if (cut) g.clearRect(16 - cut, y, cut * 2, 1); } R(g, '#a8434a', 7, 4, 3, 36); disc(g, '#d8b84a', 16, 20, 6, 7); disc(g, '#8a2a30', 16, 19, 3, 3); } },
  chains: { w: 1, d: 1, h: 46, wall: 1, up: 10, draw(g) { for (const [x, n] of [[9, 9], [21, 7]]) for (let k = 0; k < n; k++) { R(g, '#131518', x - 1, k * 4, 5, 5); R(g, k % 2 ? '#8b939c' : '#5d646d', x, k * 4, 3, 4); R(g, '#131518', x + 1, k * 4 + 1, 1, 2); } } },
};
function kitchenUnit(g, W, H, y0 = 0) { block(g, 0, y0, W, H - y0, 26, '#c9ced2'); R(g, '#5d676f', 0, y0 + 19 - (y0 ? 3 : 0), W, 1); const n = W / 32; R(g, '#3d2413', 0, H - 25, W, 25); for (let k = 0; k < n; k++) door2(g, k * 32 + 1, H - 24, 30, 21, WOOD, k * 32 + 24); R(g, '#2b180c', 0, H - 3, W, 3); }

// 🧍 People: 32 × 46, from the same facts the map already knows (hair, style, clothes, ears). dir: down · up · left · right; step: 0 standing, 1 and 2 walking
function drawPerson(L, dir, step) {
  const cv = document.createElement('canvas'); cv.width = 32; cv.height = 48; const g = cv.getContext('2d');
  const back = dir === 'up', side = dir === 'left' || dir === 'right', h = L.hair, hd = shade(h, -0.3), hl = shade(h, 0.3), s = L.skin, sd = shade(s, -0.18), c = L.shirt, cd = shade(c, -0.25), cl = shade(c, 0.2), p = L.pants, pd = shade(p, -0.3);
  const a = step === 1 ? 2 : 0, b = step === 2 ? 2 : 0;
  if (L.style === 'long' && !back) { R(g, hd, 6, 12, 20, 17); R(g, h, 7, 12, 18, 16); }
  // legs
  if (side) { const o = step ? 3 : 0; R(g, pd, 15 - o, 36, 5, 8 - (o ? 1 : 0)); R(g, '#33221a', 15 - o, 43 - (o ? 1 : 0), 6, 3); R(g, p, 13 + o, 36, 5, 8); R(g, '#4a3226', 13 + o, 43, 6, 3); }
  else { R(g, p, 11, 36, 5, 8 - a); R(g, pd, 14, 36, 2, 8 - a); R(g, p, 17, 36, 5, 8 - b); R(g, pd, 20, 36, 2, 8 - b); R(g, '#4a3226', 10, 43 - a, 6, 3); R(g, '#4a3226', 17, 43 - b, 6, 3); }
  // body and arms
  if (side) { R(g, c, 11, 25, 11, 12); R(g, cl, 12, 25, 3, 11); R(g, cd, 19, 26, 3, 11); R(g, cd, 11, 35, 11, 2); const o = step === 1 ? 2 : step === 2 ? -2 : 0; R(g, cd, 14 + o, 26, 5, 8); R(g, c, 14 + o, 26, 4, 7); R(g, s, 14 + o, 33, 4, 3); }
  else { R(g, c, 10, 25, 13, 12); R(g, cl, 11, 25, 4, 10); R(g, cd, 20, 26, 3, 11); R(g, cd, 10, 35, 13, 2); R(g, c, 7, 26, 4, 8 - b); R(g, cl, 7, 26, 1, 7 - b); R(g, s, 7, 33 - b, 4, 3); R(g, cd, 22, 26, 4, 8 - a); R(g, s, 22, 33 - a, 4, 3); if (!back) { R(g, s, 14, 24, 5, 2); } }
  // head
  R(g, sd, 7, 9, 19, 15); R(g, s, 8, 9, 17, 14); R(g, s, 7, 11, 19, 10); R(g, sd, 9, 22, 15, 2);
  g.clearRect(7, 22, 2, 2); g.clearRect(24, 22, 2, 2);
  if (!back) {
    const ex = dir === 'left' ? [9, 15] : dir === 'right' ? [15, 21] : [11, 19];
    for (const x of ex) { R(g, '#241c26', x, 14, 3, 6); R(g, L.eyes || '#4a7ab0', x, 17, 3, 2); R(g, '#ffffff', x, 15, 1, 2); }
    R(g, '#e8a08c', dir === 'left' ? 8 : 9, 20, 2, 1); R(g, '#e8a08c', dir === 'right' ? 23 : 22, 20, 2, 1); R(g, shade(s, -0.4), dir === 'left' ? 12 : dir === 'right' ? 19 : 15, 21, 3, 1);
    if (L.beard) { R(g, hd, 9, 20, 15, 4); R(g, h, 10, 21, 13, 4); R(g, s, 14, 20, 5, 1); }
  }
  // hair
  R(g, hd, 8, 3, 17, 3); R(g, hd, 6, 5, 21, 7); R(g, h, 9, 3, 15, 4); R(g, h, 7, 5, 19, 6); R(g, hl, 10, 5, 9, 2); R(g, hl, 9, 7, 4, 1); R(g, shade(h, 0.5), 12, 5, 4, 1);
  if (back) { R(g, h, 7, 9, 19, L.style === 'short' ? 11 : 15); R(g, hd, 7, L.style === 'short' ? 19 : 23, 19, 1); for (let x = 9; x < 25; x += 4) R(g, hd, x, 11, 1, L.style === 'short' ? 7 : 12); if (L.style === 'long') { R(g, h, 8, 22, 17, 5); R(g, h, 10, 27, 13, 3); R(g, h, 12, 30, 9, 2); R(g, hd, 8, 26, 2, 1); R(g, hd, 23, 26, 2, 1); R(g, hd, 10, 29, 2, 1); R(g, hd, 21, 29, 2, 1); R(g, hd, 12, 31, 9, 1); for (let x = 13; x < 22; x += 4) R(g, hd, x, 21, 1, 9); } }
  else { const f = dir === 'left' ? [[7, 4], [11, 3], [15, 2], [20, 9], [23, 10]] : dir === 'right' ? [[7, 10], [10, 9], [15, 2], [19, 3], [23, 4]] : [[7, 6], [10, 3], [14, 2], [18, 3], [22, 6]]; for (const [x, n] of f) { R(g, h, x, 10, 4, n); R(g, hd, x + 3, 10, 1, n); } if (L.style !== 'short') { R(g, h, 5, 9, 3, 12); R(g, hd, 5, 20, 3, 1); R(g, h, 25, 9, 3, 12); R(g, hd, 27, 9, 1, 12); } if (L.style === 'long') { R(g, h, 6, 20, 2, 8); R(g, h, 25, 20, 2, 8); R(g, hd, 26, 20, 1, 8); } }
  if (L.hat === 'helmet') { R(g, '#4a515a', 6, 2, 21, 10); R(g, '#8f99a4', 7, 3, 19, 7); R(g, '#c9d2da', 9, 3, 7, 3); R(g, '#5f6872', 6, 10, 21, 3); R(g, '#b0413a', 15, 0, 3, 4); }
  const im = g.getImageData(0, 0, 32, 48), d = im.data, on = (x, y) => x >= 0 && y >= 0 && x < 32 && y < 48 && d[(y * 32 + x) * 4 + 3] > 0, edge = [];
  for (let y = 0; y < 48; y++) for (let x = 0; x < 32; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) edge.push([x, y]);
  for (const [x, y] of edge) R(g, '#1d1620', x, y);
  return cv;
}
