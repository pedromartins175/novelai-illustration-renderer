// ==UserScript==
// @name         NovelAI Living Map
// @namespace    https://novelai.net/
// @version      1.12.0
// @homepageURL  https://github.com/pedromartins175/novelai-illustration-renderer
// @updateURL    https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/nai-living-map.user.js
// @downloadURL  https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/nai-living-map.user.js
// @description  Add-on to the NovelAI Illustration Renderer – 🗺 the living map of the story: places, people, travel, your character (stats, level, inventory, equipment), quests and the saved game.
// @match        https://novelai.net/*
// @grant        GM_getValue
// @grant        unsafeWindow
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';
  const W = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  // Waits for the 🎨 NovelAI Illustration Renderer – this script is an add-on to it.
  let tries = 0;
  (function wait() {
    const S = W.__NAIIL;
    if (!S || !S.parts || !S.parts.base) {
      if (++tries === 150) console.warn('[NovelAI Living Map] waiting for: base – is the 🎨 NovelAI Illustration Renderer installed and on?');
      setTimeout(wait, 200);
      return;
    }
    if (S.parts.map) return; // already running (installed twice)
    start(S);
  })();
  function start(S) {
  Object.assign(S, { mapSpriteLook, mapSpriteDraw, mapHintFor, mapNamesTaken, mapNewPerson, mapStore, mapRec, mapMeta, mapZoomIn, useMap, ownSlot, questAdd, questHit, questDeliver, questScan, statAdd, fighterType, partyNow, classSet, diceBonus, rpgAddExp, rpgBuy, invLose, invScan, openInvCard, gameSaveNow, gameLoadNow, openStatsCard, startTry, openIdeas, diceRoll, setbackOptions, payCost, tellViewer, sendLively, openMap });


  // >>> interiors (made by build-interior.py from interior/*.js – edit there)
  const INT = (() => {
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
const PAL = { cave: ['#141110', '#2a2421', '#38312c', '#463d37', '#5a4f47'], cobble: ['#3a3833', '#5b574e', '#777166', '#8a8477', '#a39d8e'], rock: ['#1f1f23', '#35353b', '#4a4a52', '#5c5d66', '#757783'] };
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
  flags(g, X, Y, c = '#8e939b') { // worked stone slabs
    for (let j = 0; j < 2; j++) { const off = ((Y * 2 + j) % 2) * 16; for (let x = 0; x < T; x++) { const wx = X * T + x + off, id = Math.floor(wx / 32), v = (hash(id, Y * 2 + j) - 0.5) * 0.16, m = wx % 32; for (let y = 0; y < 16; y++) R(g, m === 31 || y === 15 ? shade(c, -0.42) : m === 0 || y === 0 ? shade(c, v + 0.2) : shade(c, v + (hash(wx, Y * 32 + j * 16 + y) - 0.5) * 0.08), X * T + x, Y * T + j * 16 + y); } }
  },
  tatami(g, X, Y, c = '#c9c184') { // mats of two blocks, laid crosswise
    const x = X * T, y = Y * T, flat = (X + Y * 2) % 4 < 2; R(g, c, x, y, T, T);
    for (let k = 0; k < T; k += 2) flat ? R(g, shade(c, -0.07), x, y + k, T, 1) : R(g, shade(c, -0.07), x + k, y, 1, T);
    for (let k = 0; k < 8; k++) R(g, shade(c, hash(X * 7 + k, Y) > 0.5 ? 0.12 : -0.13), x + hash(X + k, Y * 3) * 27, y + hash(Y + k, X * 3) * 30, 4, 1);
    if (flat) { R(g, '#4a5a3a', x, y, T, 2); R(g, '#4a5a3a', x, y + 30, T, 2); if ((X + Y * 2) % 4 === 0) R(g, shade(c, -0.4), x, y, 1, T); } else { R(g, '#4a5a3a', x, y, 2, T); R(g, '#4a5a3a', x + 30, y, 2, T); R(g, shade(c, -0.4), x, y, T, 1); }
  },
  metal(g, X, Y, c = '#566073') { const x = X * T, y = Y * T, v = (hash(X, Y) - 0.5) * 0.1; R(g, shade(c, -0.45), x, y, T, T); R(g, shade(c, v), x, y, T - 1, T - 1); R(g, shade(c, v + 0.18), x, y, T - 1, 1); R(g, shade(c, v + 0.12), x, y, 1, T - 1); for (const [a, b] of [[3, 3], [27, 3], [3, 27], [27, 27]]) { R(g, shade(c, -0.35), x + a, y + b, 2, 2); R(g, shade(c, 0.3), x + a, y + b, 1, 1); } if ((X + Y) % 3 === 0) for (let k = 0; k < 4; k++) R(g, shade(c, -0.25), x + 9, y + 9 + k * 4, 13, 1); },
  grass(g, X, Y, c = '#5f9c48') { const x = X * T, y = Y * T; R(g, c, x, y, T, T); for (let k = 0; k < 26; k++) { const a = hash(X * 31 + k, Y), b = hash(Y * 31 + k, X); R(g, shade(c, k % 3 ? -0.16 : 0.18), x + a * 30, y + b * 28, 1, 3); } if (hash(X, Y * 2) < 0.22) { const fx = x + 6 + hash(X, 5) * 18, fy = y + 6 + hash(Y, 5) * 18; R(g, '#f6f0d8', fx - 1, fy, 3, 1); R(g, '#f6f0d8', fx, fy - 1, 1, 3); R(g, '#f0c040', fx, fy); } },
  earth(g, X, Y, c = '#5a5048') { // trodden ground of a cave: soft patches and small stones, without a seam between blocks
    const x = X * T, y = Y * T; for (let j = 0; j < T; j += 2) for (let i = 0; i < T; i += 2) { const u = x + i, v = y + j, q = Math.sin(u * 0.071 + Math.sin(v * 0.053) * 2.1) + Math.sin(v * 0.083 + Math.sin(u * 0.047) * 1.9); R(g, shade(c, (q > 0.9 ? 0.09 : q < -0.9 ? -0.13 : 0) + (hash(u, v) - 0.5) * 0.07), u, v, 2, 2); }
    for (let k = 0; k < 3; k++) if (hash(X * 7 + k, Y * 3) > 0.45) { const a = x + 2 + hash(X + k, Y * 9) * 24, b = y + 3 + hash(X * 5, Y + k) * 24, w = 2 + Math.round(hash(k, X + Y) * 3); R(g, shade(c, -0.45), a, b + 1, w + 1, 3); R(g, shade(c, 0.24), a, b, w, 2); } },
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
Object.assign(FACES, {
  paint(g, X, Y, part, c = '#dcd6ca', low = '') { // a painted wall with a skirting board; low = another colour below
    const x = X * T, y = Y * T, d = part && low ? low : c; R(g, d, x, y, T, T); for (let k = 0; k < 5; k++) R(g, shade(d, 0.14), x + hash(X * 5 + k, Y) * 26, y + hash(Y * 5 + k, X) * 28, 4, 1);
    if (!part) { R(g, shade(c, -0.42), x, y, T, 3); R(g, '#f4f2ee', x, y + 3, T, 4); R(g, shade(c, -0.18), x, y + 7, T, 2); } else { if (low) R(g, shade(low, -0.3), x, y, T, 2); R(g, '#8b8c90', x, y + 25, T, 7); R(g, '#f4f2ee', x, y + 26, T, 4); R(g, '#c8c8ca', x, y + 30, T, 1); }
  },
  timber(g, X, Y, part, c = '#ece4d0') { // white plaster in a dark timber frame
    const x = X * T, y = Y * T; R(g, c, x, y, T, T); for (let k = 0; k < 6; k++) R(g, shade(c, -0.05), x + hash(X * 5 + k, Y) * 26, y + hash(Y * 5 + k, X) * 28, 4, 1);
    if (X % 3 === 0) { R(g, '#24160d', x, y, 7, T); R(g, '#5b3a24', x + 1, y, 5, T); R(g, '#7a5236', x + 1, y, 1, T); }
    if (!part) { R(g, '#24160d', x, y, T, 8); R(g, '#5b3a24', x, y + 1, T, 5); R(g, '#7a5236', x, y + 1, T, 1); } else { R(g, '#24160d', x, y + 5, T, 6); R(g, '#5b3a24', x, y + 6, T, 4); R(g, '#24160d', x, y + 25, T, 7); R(g, '#5b3a24', x, y + 26, T, 5); R(g, '#7a5236', x, y + 26, T, 1); }
  },
  ashlar(g, X, Y, part, c = '#8b909a') { // dressed stone
    const x = X * T, y = Y * T; R(g, shade(c, -0.5), x, y, T, T);
    for (let r = 0; r < 2; r++) for (let px = 0; px < T; px++) { const wx = X * T + px + ((r + part) % 2) * 12, id = Math.floor(wx / 24), m = wx % 24; if (m === 23) continue; const v = (hash(id, Y * 2 + r) - 0.5) * 0.2; R(g, shade(c, v), x + px, y + r * 16, 1, 15); R(g, shade(c, v + 0.22), x + px, y + r * 16, 1, 1); R(g, shade(c, v - 0.18), x + px, y + r * 16 + 14, 1, 1); if (!m) R(g, shade(c, v + 0.16), x + px, y + r * 16, 1, 14); }
    if (!part) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, y, T, 5); }
  },
  panel(g, X, Y, part, c = '#4c566b') { const x = X * T, y = Y * T; R(g, c, x, y, T, T); R(g, shade(c, -0.45), x, y, 1, T); R(g, shade(c, 0.2), x + 1, y, 1, T); if (!part) { R(g, shade(c, -0.5), x, y, T, 4); R(g, shade(c, -0.25), x + 5, y + 12, 22, 14); R(g, shade(c, -0.12), x + 6, y + 13, 20, 12); R(g, shade(c, 0.15), x + 6, y + 13, 20, 1); } else { R(g, '#1c2a38', x, y + 3, T, 5); R(g, '#3fd0f0', x, y + 4, T, 2); R(g, '#b8f4ff', x, y + 4, T, 1); for (let k = 0; k < 3; k++) R(g, shade(c, -0.3), x + 7, y + 13 + k * 4, 18, 2); R(g, shade(c, -0.5), x, y + 28, T, 4); } },
  rock(g, X, Y, part) { // the bare wall of a cave, darker towards the ceiling
    const x = X * T, y = Y * T; for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) R(g, shade(stonePixel(x + i, y + j, 15, ['#26211f', '#403833', '#574d46', '#6b6057', '#85786c'], 0.8), part ? (j > 25 ? -0.25 : 0) : -0.3 + j * 0.009), x + i, y + j); },
  hedge(g, X, Y, part) { const x = X * T, y = Y * T; R(g, '#2c5a30', x, y, T, T); for (let k = 0; k < 60; k++) R(g, ['#2f6b38', '#3f8446', '#244a28', '#5aa256'][k % 4], x + hash(X * 61 + k, Y) * 30, y + hash(Y * 61 + k, X) * 30, 3, 2); if (part) R(g, '#4a3020', x, y + 29, T, 3); },
});
const TOPS = { // seen from above
  slab(g, X, Y, c = '#8b8f98') { const x = X * T, y = Y * T; R(g, c, x, y, T, T); for (let k = 0; k < 6; k++) R(g, shade(c, k % 2 ? 0.06 : -0.06), x + hash(X * 3 + k, Y) * 24, y + hash(Y * 3 + k, X) * 31, 7, 1); },
  wood(g, X, Y) { const x = X * T, y = Y * T; R(g, '#54341f', x, y, T, T); for (let k = 0; k < 7; k++) R(g, k % 2 ? '#5f3c24' : '#4a2d1a', x + hash(X * 3 + k, Y) * 24, y + hash(Y * 3 + k, X) * 31, 8, 1); },
  rock(g, X, Y, pal = 'rock') { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) R(g, stonePixel(X * T + x, Y * T + y, 10, PAL[pal]), X * T + x, Y * T + y); },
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
const fruit = (g, x, y, n, cs) => { for (let k = 0; k < n; k++) { const c = cs[k % cs.length]; R(g, shade(c, -0.4), x + k * 6, y, 5, 6); R(g, c, x + k * 6, y, 4, 5); R(g, shade(c, 0.4), x + k * 6, y, 2, 1); } };
Object.assign(KINDS, {
  // ---- more for the home ----
  bathtub: { w: 3, d: 1, h: 46, name: 'Bathtub', act: 'Take a long bath', draw(g, W, H) { block(g, 1, 4, W - 2, H - 4, 18, WHITE); R(g, '#9aa7ae', 7, 9, W - 14, 16); R(g, '#7fc4dc', 8, 11, W - 16, 13); R(g, '#b5e4f0', 10, 12, 26, 2); R(g, '#b5e4f0', 50, 17, 18, 1); for (const [x, y, q] of [[22, 20, 4], [30, 21, 3], [68, 15, 4]]) disc(g, '#ffffff', x, y, q, q - 1); R(g, '#4a555b', W - 12, 0, 4, 10); R(g, '#dbe5ea', W - 11, 1, 2, 8); } },
  pool: { w: 3, d: 2, h: 66, name: 'Hot bath', act: 'Soak in the hot water', draw(g, W, H) { for (let y = 2; y < H; y++) for (let x = 0; x < W; x++) R(g, stonePixel(x + 7, y + 3, 11, PAL.rock), x, y); R(g, '#2f5f70', 9, 11, W - 18, H - 24); R(g, '#5fb0c6', 10, 13, W - 20, H - 27); for (let k = 0; k < 9; k++) R(g, '#a9dfea', 14 + (k * 29) % 62, 17 + k * 3, 9, 1); g.fillStyle = 'rgba(255,255,255,.3)'; for (let k = 0; k < 5; k++) g.fillRect(18 + k * 14, 4 + (k % 2) * 7, 8, 12); } },
  futon: { w: 2, d: 2, h: 62, name: 'Futon', act: 'Lie down for a while', draw(g, W, H) { R(g, '#6a6f7a', 4, 4, W - 8, H - 6); R(g, '#f0ede4', 5, 5, W - 10, H - 9); R(g, '#b9b4a6', 18, 8, 28, 12); R(g, '#ffffff', 19, 8, 26, 10); R(g, '#3a4f7a', 6, 24, W - 12, H - 30); R(g, '#4f6ba3', 7, 24, W - 14, H - 32); R(g, '#e9eef7', 7, 24, W - 14, 5); for (let k = 0; k < 6; k++) { const x = 13 + (k % 3) * 15, y = 36 + Math.floor(k / 3) * 11; disc(g, '#dfe7f5', x, y, 3, 3); disc(g, '#4f6ba3', x, y, 1, 1); } } },
  kotatsu: { w: 2, d: 2, h: 58, name: 'Low table', act: 'Sit down at the low table', draw(g, W, H) { R(g, '#5b2626', 1, 8, W - 2, H - 10); R(g, '#a04848', 2, 9, W - 4, H - 13); for (let x = 6; x < W - 6; x += 9) R(g, '#c77a6a', x, 46, 4, 4); block(g, 9, 2, W - 18, 36, 5, DARK, { grain: 1 }); disc(g, '#4a5a50', 24, 17, 5, 3); disc(g, '#7fa38a', 24, 16, 5, 3); disc(g, '#c7d8a8', 24, 16, 3, 1.5); fruit(g, 34, 15, 2, ['#e8902f']); R(g, '#f5f1e4', 20, 25, 12, 7); } },
  cushion: { w: 1, d: 1, h: 26, flat: 1, draw(g) { R(g, '#4a2048', 6, 5, 20, 17); R(g, '#8a4a86', 7, 6, 18, 14); R(g, '#a866a2', 7, 6, 18, 2); R(g, '#e0c060', 15, 12, 2, 2); } },
  dresser: { w: 2, d: 1, h: 52, name: 'Chest of drawers', act: 'Look through the drawers', draw(g, W, H) { block(g, 1, 6, W - 2, H - 6, 32, WOOD, { grain: 1 }); for (let k = 0; k < 3; k++) { R(g, '#4b2c17', 5, 21 + k * 9, W - 10, 8); R(g, '#a66d3f', 6, 22 + k * 9, W - 12, 6); R(g, '#e8d08a', 18, 24 + k * 9, 4, 2); R(g, '#e8d08a', 42, 24 + k * 9, 4, 2); } R(g, '#3f6f8a', 10, 0, 8, 12); R(g, '#6fa8c4', 11, 1, 5, 10); R(g, '#d96a80', 11, 0, 5, 3); R(g, '#d3a94e', 42, 1, 12, 12); R(g, '#f0dcc0', 44, 3, 8, 8); } },
  fireplace: { w: 2, d: 1, h: 80, name: 'Fireplace', act: 'Warm up at the fire', light: { x: 32, y: 40, r: 140, c: [255, 150, 70], always: 1 }, draw(g, W, H) { for (let y = 0; y < H; y++) for (let x = 4; x < W - 4; x++) R(g, stonePixel(x, y + 40, 10, PAL.cobble), x, y); block(g, 0, 18, W, 12, 7, DARK, { grain: 1 }); R(g, '#1a1210', 14, 38, 36, 38); R(g, '#4b2c17', 18, 68, 28, 6); R(g, '#7b4f2d', 20, 65, 24, 4); disc(g, '#c9431c', 32, 60, 10, 11); disc(g, '#f58a2a', 32, 62, 7, 9); disc(g, '#ffd75e', 32, 65, 4, 6); disc(g, '#f3eee0', 20, 12, 5, 6); R(g, '#b3443c', 38, 6, 8, 12); } },
  writing: { w: 2, d: 1, h: 48, name: 'Writing desk', act: 'Sit down and write', light: { x: 52, y: 4, r: 60, c: [255, 200, 120] }, draw(g, W, H) { legs(g, DARK, W, H, 4); block(g, 0, 12, W, 30, 12, WOOD, { grain: 1 }); R(g, '#4b2c17', 8, 33, 20, 7); R(g, '#a66d3f', 9, 34, 18, 5); R(g, '#e8d08a', 17, 36, 3, 2); R(g, '#f3ecd8', 16, 15, 18, 12); for (let k = 0; k < 3; k++) R(g, '#8a8068', 18, 17 + k * 3, 12 - k * 2, 1); R(g, '#1d1620', 38, 18, 6, 6); R(g, '#3f4a7a', 39, 19, 4, 4); for (let k = 0; k < 9; k++) R(g, '#f4f1ea', 42 + k * 0.5, 17 - k, 2, 1); R(g, '#a33b36', 4, 17, 9, 9); R(g, '#c9605a', 4, 17, 9, 2); R(g, '#8a6a1c', 48, 20, 9, 3); R(g, '#efe7d0', 50, 11, 5, 9); R(g, '#f58a2a', 51, 5, 3, 6); R(g, '#fff0a8', 52, 7, 1, 3); } },
  piano: { w: 2, d: 1, h: 60, name: 'Piano', act: 'Play the piano', draw(g, W, H) { block(g, 1, 0, W - 2, H, 48, '#3a2a28'); R(g, '#14100f', 4, 32, W - 8, 10); R(g, '#f4f1ea', 5, 33, W - 10, 7); for (let x = 9; x < W - 6; x += 4) R(g, '#14100f', x, 33, 2, 4); R(g, '#f5f1e4', 20, 17, 24, 11); for (let k = 0; k < 3; k++) R(g, '#8a8578', 22, 19 + k * 3, 20, 1); R(g, '#6b4f4a', 2, 2, W - 4, 1); } },
  stool: { w: 1, d: 1, h: 34, draw(g, W, H) { R(g, '#2b180c', 10, H - 16, 3, 15); R(g, '#2b180c', 19, H - 16, 3, 15); R(g, '#2b180c', 11, H - 8, 10, 2); disc(g, '#2b180c', 16, H - 19, 9, 5); disc(g, '#b8503f', 16, H - 20, 8, 4); disc(g, '#d8705c', 15, H - 21, 5, 2); } },
  // ---- shops and bars ----
  goods: { w: 2, d: 1, h: 64, name: 'Shelves', act: 'Look at what is on the shelves', draw(g, W, H) { block(g, 1, 0, W - 2, H, H - 8, '#c3c9ce'); const r = seeded(21); for (let s = 0; s < 3; s++) { const y = 11 + s * 17; R(g, '#5d676f', 4, y, W - 8, 14); let x = 5; while (x < W - 10) { const w = 4 + Math.floor(r() * 3), h = 7 + Math.floor(r() * 5), c = ['#d9473c', '#e8b23a', '#4f8ac9', '#5aa256', '#e07aa8', '#f0ede4', '#8a5ab0'][Math.floor(r() * 7)]; R(g, shade(c, -0.35), x, y + 14 - h, w, h); R(g, c, x, y + 14 - h, w - 1, h); R(g, shade(c, 0.45), x, y + 14 - h, w - 1, 2); x += w; } R(g, '#f4f6f7', 4, y + 14, W - 8, 2); R(g, '#e8b23a', 10 + s * 9, y + 14, 6, 2); } } },
  cooler: { w: 2, d: 1, h: 86, name: 'Drinks fridge', act: 'Take something to drink', light: { x: 32, y: 40, r: 70, c: [170, 215, 255] }, draw(g, W, H) { block(g, 0, 0, W, H, H - 10, '#6f7c88'); R(g, '#d9473c', 2, 11, W - 4, 7); R(g, '#ffffff', 10, 13, 18, 2); for (const dx of [2, 33]) { R(g, '#2c3a46', dx, 19, 29, H - 24); R(g, '#bfe2f2', dx + 2, 21, 25, H - 29); for (let s = 0; s < 4; s++) { const y = 23 + s * 14; for (let k = 0; k < 4; k++) { const c = ['#4f8ac9', '#d9473c', '#5aa256', '#e8902f', '#f0ede4'][(k + s * 2 + dx) % 5]; R(g, shade(c, -0.3), dx + 4 + k * 6, y + 2, 5, 9); R(g, c, dx + 4 + k * 6, y + 3, 4, 8); R(g, '#f4f6f7', dx + 5 + k * 6, y, 2, 3); } R(g, '#7f95a3', dx + 2, y + 11, 25, 2); } g.fillStyle = 'rgba(255,255,255,.28)'; for (let k = 0; k < 24; k++) g.fillRect(dx + 3 + k * 0.5, 64 - k * 1.7, 5, 2); } R(g, '#dbe3e8', 29, 44, 2, 14); R(g, '#dbe3e8', 33, 44, 2, 14); } },
  register: { w: 2, d: 1, h: 52, name: 'Counter', act: 'Step up to the counter', draw(g, W, H) { block(g, 0, 12, W, H - 12, 27, '#b8814f', { grain: 1 }); R(g, '#8a5a34', 4, 33, W - 8, 13); R(g, '#a06d42', 5, 34, W - 10, 11); R(g, '#23262b', 34, 2, 20, 18); R(g, '#4a5058', 35, 3, 18, 15); R(g, '#8fe0b0', 37, 5, 14, 5); for (let k = 0; k < 8; k++) R(g, '#dfe4e8', 37 + (k % 4) * 4, 12 + Math.floor(k / 4) * 3, 2, 2); R(g, '#d9473c', 8, 9, 15, 11); R(g, '#f0ede4', 10, 11, 11, 4); } },
  magazines: { w: 2, d: 1, h: 58, name: 'Magazine rack', act: 'Leaf through a magazine', draw(g, W, H) { block(g, 1, 0, W - 2, H, H - 6, '#98a0a8'); for (let s = 0; s < 3; s++) for (let k = 0; k < 4; k++) { const c = ['#d9473c', '#4f8ac9', '#e8b23a', '#5aa256', '#c96aa0', '#3a3f4a'][(k * 2 + s * 3) % 6]; R(g, shade(c, -0.4), 5 + k * 14, 8 + s * 15, 12, 13); R(g, c, 6 + k * 14, 8 + s * 15, 10, 12); R(g, '#ffffff', 7 + k * 14, 10 + s * 15, 8, 2); disc(g, '#f0d0b0', 11 + k * 14, 16 + s * 15, 2, 2); } } },
  display: { w: 2, d: 1, h: 46, name: 'Display case', act: 'Look into the display case', light: { x: 32, y: 14, r: 50, c: [255, 235, 190] }, draw(g, W, H) { block(g, 1, 0, W - 2, H, 16, DARK, { grain: 1 }); R(g, '#31424c', 4, 4, W - 8, 25); R(g, '#a9d2de', 5, 5, W - 10, 23); R(g, '#8a2a30', 6, 18, W - 12, 9); disc(g, '#e2b93f', 16, 19, 4, 4); disc(g, '#8a2a30', 16, 19, 2, 2); R(g, '#9a78f0', 29, 15, 6, 7); R(g, '#d9caff', 30, 15, 2, 3); disc(g, '#dfe4e8', 48, 19, 5, 3); g.fillStyle = 'rgba(255,255,255,.5)'; for (let k = 0; k < 12; k++) g.fillRect(8 + k, 17 - k, 4, 1); } },
  bar: { w: 1, d: 1, h: 46, name: 'Bar', act: 'Order a drink', draw(g, W, H) { block(g, 0, 0, W, H, 29, '#7b4a28', { grain: 1 }); R(g, '#b07c4c', 0, 15, W, 2); R(g, '#54301a', 4, 21, W - 8, 19); R(g, '#8a5a34', 5, 22, W - 10, 17); R(g, '#a9c8d6', 9, 3, 6, 9); R(g, '#e0a83a', 10, 6, 4, 5); R(g, '#f4f1ea', 10, 5, 4, 1); } },
  bottles: { w: 2, d: 1, h: 80, name: 'Bottles', act: 'Study the bottles on the shelf', draw(g, W, H) { block(g, 1, 0, W - 2, H, H - 8, DARK, { grain: 1 }); const r = seeded(8); for (let s = 0; s < 3; s++) { const y = 12 + s * 21; R(g, '#2b180c', 5, y, W - 10, 18); for (let x = 7; x < W - 10; x += 6) { const c = ['#3f8a4a', '#b0602a', '#d9c08a', '#8a2a3a', '#4f7ab0', '#e0a83a'][Math.floor(r() * 6)], h = 8 + Math.floor(r() * 4); R(g, shade(c, -0.35), x, y + 17 - h, 5, h); R(g, c, x, y + 17 - h, 4, h); R(g, shade(c, 0.5), x + 1, y + 18 - h, 1, h - 3); R(g, shade(c, -0.1), x + 1, y + 13 - h, 2, 4); } R(g, '#a06a3e', 5, y + 18, W - 10, 2); } } },
  vending: { w: 1, d: 1, h: 78, name: 'Vending machine', act: 'Buy a drink from the machine', light: { x: 16, y: 26, r: 62, c: [190, 225, 255] }, draw(g, W, H) { block(g, 1, 0, W - 2, H, H - 9, '#c9473f'); R(g, '#20303c', 4, 13, 24, 34); R(g, '#d5eef8', 5, 14, 22, 32); for (let s = 0; s < 3; s++) for (let k = 0; k < 4; k++) R(g, ['#4f8ac9', '#5aa256', '#e8902f', '#8a5ab0', '#d9473c'][(k + s * 3) % 5], 7 + k * 5, 17 + s * 10, 3, 7); R(g, '#f4f6f7', 5, 50, 15, 6); R(g, '#23262b', 23, 50, 4, 8); R(g, '#23262b', 6, 62, 20, 9); } },
  arcade: { w: 1, d: 1, h: 74, name: 'Arcade machine', act: 'Play a round', light: { x: 16, y: 20, r: 60, c: [200, 130, 255] }, draw(g, W, H) { block(g, 2, 0, 28, H, H - 8, '#3a3f78'); R(g, '#f0c040', 5, 10, 22, 6); R(g, '#d9473c', 7, 11, 18, 4); R(g, '#0f1420', 5, 18, 22, 20); R(g, '#2a7ab0', 7, 20, 18, 16); R(g, '#f0c040', 14, 28, 4, 4); for (let k = 0; k < 4; k++) R(g, '#ffffff', 9 + k * 4, 23, 2, 2); R(g, '#8a90c8', 4, 40, 24, 8); R(g, '#d9473c', 8, 41, 3, 4); R(g, '#f0c040', 18, 43, 3, 2); R(g, '#5aa256', 23, 43, 3, 2); R(g, '#14183a', 11, 54, 10, 12); } },
  // ---- storage and workshops ----
  wares: { w: 2, d: 1, h: 64, name: 'Wares', act: 'Look at the wares', draw(g, W, H) { block(g, 1, 0, W - 2, H, H - 8, WOOD, { grain: 1 }); for (let s = 0; s < 3; s++) { const y = 11 + s * 17; R(g, '#2b180c', 4, y, W - 8, 15); } for (const [x, c] of [[12, '#b3623a'], [25, '#4f7a8a'], [38, '#c9a46a'], [51, '#8a4a5a']]) { disc(g, shade(c, -0.5), x, 20, 5, 6); disc(g, c, x, 20, 4, 5); R(g, shade(c, 0.3), x - 2, 17, 2, 4); R(g, shade(c, -0.2), x - 2, 13, 4, 2); } for (let k = 0; k < 5; k++) { const c = ['#a33b36', '#3f62a8', '#d9b95c', '#4e8a46', '#e9e3cd'][k]; disc(g, shade(c, -0.4), 11 + k * 10, 36, 5, 5); disc(g, c, 11 + k * 10, 36, 4, 4); disc(g, shade(c, -0.25), 11 + k * 10, 36, 1, 1); } R(g, '#8a5a34', 8, 48, 20, 11); R(g, '#c98a5a', 9, 46, 5, 5); R(g, '#c98a5a', 16, 46, 5, 5); R(g, '#d9ad7a', 22, 47, 5, 4); fruit(g, 34, 52, 4, ['#c0392b', '#e8b23a', '#5aa256']); } },
  boxes: { w: 2, d: 1, h: 76, name: 'Storage shelf', act: 'Search the storage shelf', draw(g, W, H) { block(g, 1, 0, W - 2, H, H - 8, '#7d8790'); for (let s = 0; s < 3; s++) { const y = 11 + s * 21; R(g, '#39424a', 4, y, W - 8, 18); for (let k = 0; k < 3; k++) { const c = ['#b98a52', '#a3733f', '#c99a62'][(k + s) % 3], h = 11 + ((k * 5 + s * 3) % 5); R(g, shade(c, -0.45), 6 + k * 18, y + 18 - h, 16, h); R(g, c, 7 + k * 18, y + 19 - h, 14, h - 2); R(g, '#e8dcc0', 12 + k * 18, y + 19 - h, 3, h - 2); } R(g, '#aab3ba', 4, y + 18, W - 8, 2); } } },
  sacks: { w: 1, d: 1, h: 38, name: 'Sacks', act: 'Look into the sacks', draw(g, W, H) { for (const [x, y, c] of [[11, 24, '#b39b6a'], [22, 26, '#c9b27e']]) { disc(g, shade(c, -0.55), x, y, 10, 11); disc(g, c, x, y, 9, 10); disc(g, shade(c, 0.2), x - 2, y - 3, 5, 5); R(g, shade(c, -0.4), x - 4, y - 11, 8, 3); R(g, c, x - 5, y - 15, 10, 5); } } },
  workbench: { w: 2, d: 1, h: 48, name: 'Workbench', act: 'Work at the bench', draw(g, W, H) { legs(g, DARK, W, H, 5); block(g, 0, 8, W, 32, 9, '#8a6238', { grain: 1 }); R(g, '#5d646d', 8, 14, 16, 5); R(g, '#aeb6bf', 8, 14, 16, 2); R(g, '#7b4f2d', 24, 15, 12, 3); R(g, '#c9a53a', 42, 12, 13, 9); R(g, '#8a6a1c', 42, 20, 13, 2); R(g, '#4a5058', 50, 4, 9, 12); R(g, '#8b9199', 50, 4, 9, 4); } },
  furnace: { w: 2, d: 1, h: 84, name: 'Furnace', act: 'Work the furnace', light: { x: 32, y: 48, r: 150, c: [255, 140, 60], always: 1 }, draw(g, W, H) { for (let y = 0; y < H; y++) { const i = y < 26 ? Math.round((26 - y) * 0.5) : 0; for (let x = 2 + i; x < W - 2 - i; x++) R(g, stonePixel(x, y + 9, 10, PAL.rock), x, y); } disc(g, '#131518', 32, 56, 17, 17); R(g, '#131518', 15, 56, 35, 20); disc(g, '#c9431c', 32, 60, 13, 13); R(g, '#c9431c', 19, 60, 27, 14); disc(g, '#f58a2a', 32, 64, 10, 10); disc(g, '#ffd75e', 32, 68, 7, 7); R(g, '#2a2d31', 18, 74, 28, 4); R(g, '#5d646d', 12, 79, 40, 4); } },
  anvil: { w: 1, d: 1, h: 36, name: 'Anvil', act: 'Hammer away at the anvil', draw(g, W, H) { R(g, '#3d2413', 8, 20, 16, 15); R(g, '#7b4f2d', 9, 21, 14, 13); R(g, '#14161a', 2, 5, 28, 9); R(g, '#6a727b', 3, 6, 26, 6); R(g, '#a9b2ba', 3, 6, 26, 2); R(g, '#14161a', 10, 13, 12, 8); R(g, '#4a5058', 11, 13, 10, 7); } },
  tools: { w: 2, d: 1, h: 34, wall: 1, up: 14, draw(g, W) { R(g, '#3d2413', 2, 2, W - 4, 5); R(g, '#8a5a34', 3, 3, W - 6, 3); for (const [x, t] of [[9, 0], [22, 1], [36, 2], [50, 0]]) { R(g, '#3d2413', x, 7, 4, 24); R(g, '#a06d42', x + 1, 7, 2, 23); if (t === 0) { R(g, '#3a3f46', x - 4, 24, 12, 7); R(g, '#9aa3ac', x - 3, 25, 10, 4); } else if (t === 1) { R(g, '#3a3f46', x - 2, 8, 8, 18); R(g, '#c9d2da', x - 1, 9, 6, 16); } else { R(g, '#3a3f46', x - 3, 26, 10, 4); R(g, '#9aa3ac', x - 2, 27, 3, 6); R(g, '#9aa3ac', x + 3, 27, 3, 6); } } } },
  cauldron: { w: 1, d: 1, h: 46, name: 'Cooking pot', act: 'Stir the pot', light: { x: 16, y: 34, r: 90, c: [255, 150, 70], always: 1 }, draw(g, W, H) { R(g, '#4b2c17', 4, H - 7, 24, 5); disc(g, '#f58a2a', 16, H - 8, 8, 5); disc(g, '#ffd75e', 16, H - 7, 4, 3); disc(g, '#131518', 16, 24, 13, 13); disc(g, '#4a5058', 16, 23, 12, 12); disc(g, '#131518', 16, 14, 12, 5); disc(g, '#b0783a', 16, 14, 10, 4); disc(g, '#e0a85a', 13, 13, 3, 1.5); } },
  // ---- training halls ----
  weapons: { w: 2, d: 1, h: 62, name: 'Weapon rack', act: 'Take a weapon from the rack', draw(g, W, H) { block(g, 1, H - 20, W - 2, 20, 12, DARK, { grain: 1 }); R(g, '#3d2413', 3, 14, W - 6, 5); R(g, '#8a5a34', 4, 15, W - 8, 3); for (const [x, c] of [[9, '#c9a06a'], [20, '#a9b2ba'], [31, '#c9a06a'], [42, '#a9b2ba'], [53, '#8a5a34']]) { R(g, '#1d1620', x - 1, 0, 5, 48); R(g, c, x, 1, 3, 32); R(g, shade(c, 0.4), x, 1, 1, 32); R(g, '#8a2a30', x, 34, 3, 12); R(g, '#d8b84a', x - 2, 32, 7, 2); } } },
  dummy: { w: 1, d: 1, h: 62, name: 'Training dummy', act: 'Train at the dummy', draw(g, W, H) { disc(g, '#3d2413', 16, H - 4, 10, 3); disc(g, '#7b4f2d', 16, H - 5, 9, 3); R(g, '#3d2413', 13, 18, 7, H - 23); R(g, '#a06d42', 14, 18, 5, H - 24); R(g, '#3d2413', 1, 24, 30, 6); R(g, '#a06d42', 2, 25, 28, 4); block(g, 8, 20, 17, 22, 20, '#c9a46a'); for (let k = 0; k < 3; k++) R(g, '#8a6a3a', 9, 25 + k * 6, 15, 1); disc(g, '#4b3520', 16, 11, 9, 9); disc(g, '#d9b97c', 16, 11, 8, 8); R(g, '#8a2a30', 9, 8, 15, 3); } },
  mats: { w: 4, d: 3, h: 96, flat: 1, draw(g, W, H) { R(g, '#1f3a5a', 1, 1, W - 2, H - 2); for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { const c = (i + j) % 2 ? '#3f6fa8' : '#4f86c2'; R(g, c, 3 + i * 31, 3 + j * 30.4, 30, 29); R(g, shade(c, 0.22), 3 + i * 31, 3 + j * 30.4, 30, 1); R(g, shade(c, -0.2), 3 + i * 31, 31 + j * 30.4, 30, 1); } } },
  weights: { w: 2, d: 1, h: 36, name: 'Weights', act: 'Lift some weights', draw(g, W, H) { block(g, 1, 10, W - 2, H - 10, 12, '#4a5058'); for (let k = 0; k < 4; k++) { const x = 6 + k * 14; R(g, '#131518', x, 6, 5, 12); R(g, '#131518', x + 7, 6, 5, 12); R(g, '#5d646d', x + 1, 7, 3, 9); R(g, '#5d646d', x + 8, 7, 3, 9); R(g, '#c9d2da', x + 4, 11, 4, 3); } } },
  // ---- school, office, laboratory ----
  board: { w: 4, d: 1, h: 42, wall: 1, up: 10, draw(g, W, H) { R(g, '#5b3a1c', 2, 0, W - 4, 38); R(g, '#a06d42', 3, 1, W - 6, 36); R(g, '#1f4034', 6, 4, W - 12, 29); R(g, '#2f5a48', 7, 5, W - 14, 27); for (const [x, y, w] of [[14, 10, 34], [14, 16, 26], [14, 22, 30], [70, 11, 12]]) R(g, '#cfe0d4', x, y, w, 2); disc(g, '#cfe0d4', 96, 18, 8, 8); disc(g, '#2f5a48', 96, 18, 6, 6); R(g, '#a06d42', 2, 36, W - 4, 4); R(g, '#ffffff', 44, 36, 8, 2); } },
  schooldesk: { w: 1, d: 1, h: 42, name: 'School desk', act: 'Sit down at the desk', draw(g, W, H) { R(g, '#3a3f46', 5, 24, 3, 17); R(g, '#3a3f46', 24, 24, 3, 17); block(g, 2, 4, 28, 20, 6, '#c99a5f', { grain: 1 }); R(g, '#f5f1e4', 8, 7, 11, 7); R(g, '#4f8ac9', 21, 7, 5, 7); R(g, '#3a3f46', 8, 30, 16, 3); R(g, '#b07c4c', 7, 27, 18, 5); } },
  lockers: { w: 2, d: 1, h: 80, name: 'Lockers', act: 'Open a locker', draw(g, W, H) { block(g, 1, 0, W - 2, H, H - 9, '#6f8a9c'); for (let k = 0; k < 4; k++) { const x = 3 + k * 14.6; R(g, '#33454f', x, 12, 14, H - 16); R(g, '#7f9aac', x + 1, 13, 12, H - 18); R(g, '#a5bccb', x + 1, 13, 12, 1); for (let j = 0; j < 3; j++) R(g, '#33454f', x + 4, 18 + j * 3, 6, 1); R(g, '#e8d08a', x + 10, 42, 2, 5); } } },
  console: { w: 2, d: 1, h: 52, name: 'Console', act: 'Use the console', light: { x: 32, y: 14, r: 72, c: [90, 210, 255], always: 1 }, draw(g, W, H) { block(g, 0, 8, W, H - 8, 24, '#465066'); R(g, '#10161f', 5, 0, 24, 18); R(g, '#1f6a8a', 7, 2, 20, 14); R(g, '#8ff0ff', 9, 11, 3, 4); R(g, '#8ff0ff', 14, 7, 3, 8); R(g, '#8ff0ff', 19, 9, 3, 6); R(g, '#10161f', 35, 0, 24, 18); R(g, '#1f8a5a', 37, 2, 20, 14); disc(g, '#9fffc8', 47, 9, 5, 5); disc(g, '#1f8a5a', 47, 9, 3, 3); for (let k = 0; k < 14; k++) R(g, ['#ff6a5a', '#ffd75e', '#8ff0ff', '#dfe4e8'][k % 4], 6 + k * 4, 21 + (k % 2) * 3, 2, 2); R(g, '#3fd0f0', 3, 36, W - 6, 2); } },
  server: { w: 1, d: 1, h: 84, name: 'Machine', act: 'Check the machine', light: { x: 16, y: 40, r: 46, c: [90, 255, 190] }, draw(g, W, H) { block(g, 1, 0, 30, H, H - 9, '#39414f'); for (let k = 0; k < 8; k++) { R(g, '#1a202a', 4, 13 + k * 8, 24, 6); R(g, '#4a5568', 5, 14 + k * 8, 14, 4); R(g, k % 3 ? '#5affb0' : '#ffb84a', 21, 15 + k * 8, 2, 2); R(g, '#3fd0f0', 25, 15 + k * 8, 2, 2); } } },
  medbed: { w: 2, d: 2, h: 70, name: 'Sickbed', act: 'Lie down on the sickbed', draw(g, W, H) { block(g, 3, 0, W - 6, 18, 10, '#c3ccd2'); R(g, '#7f8c95', 3, 14, W - 6, H - 20); R(g, '#f4f7f8', 5, 14, W - 10, H - 24); R(g, '#c9d5da', 16, 17, 32, 12); R(g, '#ffffff', 17, 17, 30, 10); R(g, '#8fc4c0', 5, 34, W - 10, H - 46); R(g, '#b5deda', 5, 34, W - 10, 4); for (const x of [5, W - 9]) { R(g, '#5d676f', x, H - 8, 4, 7); } } },
  // ---- halls, temples ----
  throne: { w: 2, d: 1, h: 92, name: 'Throne', act: 'Stand before the throne', draw(g, W, H) { block(g, 8, 0, W - 16, H - 4, H - 12, '#b8923a'); R(g, '#5a1a20', 14, 12, W - 28, 42); R(g, '#a8343c', 15, 13, W - 30, 40); R(g, '#c9525a', 16, 14, 3, 38); block(g, 4, 50, 13, 36, 24, '#c9a53a'); block(g, W - 17, 50, 13, 36, 24, '#c9a53a'); R(g, '#a8343c', 17, 58, W - 34, 12); R(g, '#7a242a', 17, 70, W - 34, 12); disc(g, '#f2d262', 32, 6, 6, 5); disc(g, '#d9473c', 32, 6, 3, 3); block(g, 0, H - 8, W, 8, 5, '#8b909a'); } },
  carpet: { w: 2, d: 4, h: 128, flat: 1, draw(g, W, H) { R(g, '#4a1418', 5, 0, W - 10, H); R(g, '#a8343c', 6, 0, W - 12, H); R(g, '#d8b84a', 9, 0, 2, H); R(g, '#d8b84a', W - 11, 0, 2, H); for (let y = 6; y < H; y += 16) { R(g, '#c9525a', 30, y, 4, 4); R(g, '#c9525a', 28, y + 1, 8, 2); } } },
  candles: { w: 1, d: 1, h: 58, name: 'Candles', act: 'Light a candle', light: { x: 16, y: 8, r: 90, c: [255, 200, 120], always: 1 }, draw(g, W, H) { disc(g, '#3a2a10', 16, H - 4, 8, 3); disc(g, '#b8923a', 16, H - 5, 7, 2); R(g, '#3a2a10', 14, 22, 5, H - 27); R(g, '#d8b84a', 15, 22, 3, H - 28); R(g, '#3a2a10', 4, 20, 24, 4); R(g, '#d8b84a', 5, 21, 22, 2); for (const x of [5, 14, 23]) { R(g, '#efe7d0', x, 10, 5, 11); R(g, '#c9bf9f', x + 3, 10, 2, 11); R(g, '#f58a2a', x + 1, 3, 3, 7); R(g, '#fff0a8', x + 2, 5, 1, 4); } } },
  pew: { w: 2, d: 1, h: 42, name: 'Bench', act: 'Sit down on the bench', draw(g, W, H) { block(g, 1, 12, W - 2, 16, 6, WOOD, { grain: 1 }); block(g, 0, 20, W, H - 20, 18, DARK, { grain: 1 }); } },
  // what a business buys
  stage: { w: 4, d: 2, h: 92, name: 'Stage', act: 'Step onto the stage', light: { x: 64, y: 30, r: 110, c: [255, 190, 150], always: 1 }, draw(g, W, H) { block(g, 0, 28, W, H - 28, 16, '#a8693a', { grain: 1 }); for (let x = 8; x < W - 6; x += 15) { R(g, '#3a2110', x - 1, H - 13, 9, 9); R(g, '#e8b64a', x, H - 12, 7, 7); R(g, '#fff0b8', x + 1, H - 11, 3, 2); } R(g, '#131518', 63, 18, 4, 44); R(g, '#8b939c', 64, 18, 2, 43); disc(g, '#131518', 65, 62, 10, 3); disc(g, '#4a5058', 65, 61, 8, 2); disc(g, '#131518', 65, 15, 6, 7); disc(g, '#9aa3ad', 65, 14, 4, 5); R(g, '#dfe4e8', 63, 11, 2, 3); for (const x of [5, W - 27]) { block(g, x, 14, 22, 42, 36, '#33373f'); disc(g, '#14161a', x + 11, 43, 8); disc(g, '#5a626c', x + 11, 43, 5); disc(g, '#14161a', x + 11, 43, 2); disc(g, '#14161a', x + 11, 28, 4); } } },
  ring: { w: 4, d: 3, h: 96, flat: 1, name: 'Sparring ring', act: 'Step into the ring', draw(g, W, H) { R(g, '#1c2733', 0, 2, W, H - 2); R(g, '#35618a', 2, 4, W - 4, H - 8); R(g, '#467aa8', 2, 4, W - 4, 2); R(g, '#d8dde2', 12, 14, W - 24, H - 28); R(g, '#e9edf0', 12, 14, W - 24, 2); disc(g, '#35618a', 64, 48, 19, 16); disc(g, '#d8dde2', 64, 48, 16, 13); for (const [c, o] of [['#c9473f', 5], ['#f0ede4', 8]]) { R(g, c, 6, o, W - 12, 2); R(g, c, 6, H - 3 - o, W - 12, 2); R(g, c, o, 6, 2, H - 12); R(g, c, W - 2 - o, 6, 2, H - 12); } for (const [x, y] of [[1, 1], [W - 13, 1], [1, H - 14], [W - 13, H - 14]]) { R(g, '#2b1414', x, y, 12, 13); R(g, '#c9473f', x + 1, y + 1, 10, 10); R(g, '#ea8278', x + 1, y + 1, 10, 2); } } },
  atm: { w: 1, d: 1, h: 74, name: 'ATM', act: 'Use the ATM', light: { x: 16, y: 24, r: 60, c: [150, 210, 255], always: 1 }, draw(g, W, H) { block(g, 2, 0, 28, H, H - 9, '#3f6fa5'); R(g, '#f4f6f7', 5, 11, 22, 7); R(g, '#3f6fa5', 8, 13, 4, 3); R(g, '#3f6fa5', 14, 13, 10, 3); R(g, '#14202c', 6, 21, 20, 15); R(g, '#8fd0ee', 7, 22, 18, 13); R(g, '#e6f6fd', 9, 24, 11, 1); R(g, '#e6f6fd', 9, 27, 8, 1); block(g, 4, 38, 24, 11, 4, '#aeb6bf'); for (let k = 0; k < 8; k++) R(g, '#3a4048', 7 + (k % 4) * 3, 40 + Math.floor(k / 4) * 3, 2, 2); R(g, '#14161a', 21, 41, 5, 2); R(g, '#14161a', 8, 54, 16, 4); R(g, '#9fd08a', 10, 55, 12, 2); } },
  coffee: { w: 1, d: 1, h: 62, name: 'Coffee machine', act: 'Make a coffee', draw(g, W, H) { block(g, 0, 24, W, H - 24, 26, '#7b4f2d', { grain: 1 }); block(g, 4, 2, 24, 32, 25, '#3a3f47'); R(g, '#c9473f', 6, 10, 20, 4); R(g, '#9fe0b8', 8, 11, 6, 2); R(g, '#14161a', 8, 17, 16, 13); R(g, '#aeb6bf', 14, 17, 4, 3); R(g, '#5b3a1c', 15, 20, 2, 3); R(g, '#f4f1e8', 12, 23, 8, 6); R(g, '#f4f1e8', 20, 24, 2, 3); R(g, '#6b4226', 13, 23, 6, 1); for (const x of [6, 14, 22]) { R(g, '#f4f1e8', x, 42, 6, 7); R(g, '#c98a4a', x, 44, 6, 2); } } },
  hotfood: { w: 2, d: 1, h: 60, name: 'Hot food counter', act: 'Choose something hot to eat', light: { x: 32, y: 18, r: 75, c: [255, 200, 120], always: 1 }, draw(g, W, H) { block(g, 0, 26, W, H - 26, 28, '#c9473f'); R(g, '#f4f1e8', 4, 42, W - 8, 9); R(g, '#c9473f', 8, 45, 48, 3); R(g, '#3a4048', 3, 1, W - 6, 31); R(g, '#ffe2a8', 5, 5, W - 10, 25); R(g, '#fff6dc', 5, 5, W - 10, 2); R(g, '#8b939c', 5, 17, W - 10, 2); for (let k = 0; k < 6; k++) { R(g, '#7a3f1a', 8 + k * 8, 10, 6, 7); R(g, '#c9803a', 8 + k * 8, 10, 6, 4); R(g, '#8a5a2c', 10 + k * 8, 20, 2, 10); disc(g, '#a85a28', 11 + k * 8, 24, 3, 3); disc(g, '#e0a050', 10 + k * 8, 23, 1, 1); } R(g, 'rgba(255,255,255,.45)', 7, 6, 3, 23); } },
  checkout: { w: 1, d: 1, h: 66, name: 'Self-checkout', act: 'Use the self-checkout', draw(g, W, H) { block(g, 2, 30, 28, H - 30, 26, '#dfe4e8'); R(g, '#4f8a6a', 3, 46, 26, 4); R(g, '#3a4048', 14, 20, 4, 12); block(g, 5, 2, 22, 20, 18, '#3a4048'); R(g, '#8fe0b0', 7, 6, 18, 12); R(g, '#f4f6f7', 9, 8, 9, 2); R(g, '#3f7a5a', 9, 12, 14, 3); R(g, '#14161a', 7, 34, 11, 5); R(g, '#d9473c', 8, 36, 9, 1); R(g, '#3a4048', 21, 33, 6, 6); } },
  bellows: { w: 2, d: 1, h: 46, name: 'Bellows', act: 'Pump the bellows', draw(g, W, H) { disc(g, '#1c1a19', 30, H - 5, 27, 4); for (const x of [14, 40]) { R(g, '#2b180c', x - 1, 26, 7, H - 29); R(g, '#8a5a34', x, 26, 5, H - 30); } for (let x = 4; x < 48; x++) { const k = Math.round(4 + (48 - x) * 0.24), c = x % 6 < 2 ? '#4a2616' : x % 6 < 4 ? '#8a4a2a' : '#a8603a'; R(g, '#2b180c', x, 20 - k, 1, k * 2 + 2); R(g, c, x, 21 - k, 1, k * 2); } R(g, '#2b180c', 47, 17, 15, 6); R(g, '#8b939c', 48, 18, 13, 4); R(g, '#c8cfd6', 48, 18, 13, 1); R(g, '#2b180c', 2, 2, 16, 5); R(g, '#b07c4c', 3, 3, 14, 3); } },
  trough: { w: 2, d: 1, h: 40, name: 'Quench trough', act: 'Plunge something into the water', draw(g, W, H) { block(g, 1, 6, W - 2, H - 7, 20, '#8a5a34', { grain: 1 }); R(g, '#1d3a4a', 5, 9, W - 10, 9); R(g, '#3f86a8', 6, 10, W - 12, 7); R(g, '#a9d8ea', 10, 11, 13, 1); R(g, '#a9d8ea', 35, 14, 9, 1); for (const x of [8, W - 13]) { R(g, '#33373d', x, 6, 5, H - 8); R(g, '#8b939c', x + 1, 7, 2, H - 10); } } },
  notices: { w: 2, d: 1, h: 46, wall: 1, up: 8, name: 'Notice board', act: 'Read the notices', draw(g, W, H) { R(g, '#3a2110', 1, 0, W - 2, H - 2); R(g, '#8a5a34', 2, 1, W - 4, H - 4); R(g, '#c99a62', 5, 4, W - 10, H - 10); for (const [x, y, w, h, c] of [[8, 7, 13, 15, '#f4ecd4'], [25, 6, 11, 11, '#e8dcb4'], [40, 8, 15, 17, '#f4ecd4'], [10, 26, 17, 11, '#e8dcb4'], [31, 21, 7, 15, '#f4ecd4'], [42, 28, 12, 9, '#d9e4ea']]) { R(g, '#8a6a42', x + 1, y + 1, w, h); R(g, c, x, y, w, h); for (let k = 4; k < h - 1; k += 3) R(g, '#8a7a5c', x + 2, y + k, w - 4, 1); R(g, '#c9473f', x + (w >> 1), y, 2, 2); } } },
  woodsign: { w: 2, d: 1, h: 34, wall: 1, up: 20, name: 'Painted sign', act: 'Look at the sign', draw(g, W) { for (const x of [12, 50]) R(g, '#33373d', x, 0, 2, 7); R(g, '#3a2110', 2, 6, W - 4, 25); R(g, '#a06d42', 3, 7, W - 6, 23); R(g, '#c99a62', 3, 7, W - 6, 2); R(g, '#f2d262', 6, 11, W - 12, 1); R(g, '#f2d262', 6, 26, W - 12, 1); disc(g, '#c9473f', 15, 19, 5); disc(g, '#f2d262', 15, 19, 2); R(g, '#f4ecd4', 25, 15, 27, 3); R(g, '#f4ecd4', 25, 21, 19, 2); } },
  neon: { w: 2, d: 1, h: 30, wall: 1, up: 24, name: 'Neon sign', act: 'Look at the neon sign', light: { x: 32, y: 14, r: 110, c: [255, 90, 190], always: 1 }, draw(g, W) { R(g, '#14121c', 1, 0, W - 2, 28); R(g, '#2c2740', 2, 1, W - 4, 26); for (const [x, y, w, h] of [[5, 4, W - 10, 2], [5, 22, W - 10, 2], [5, 4, 2, 20], [W - 7, 4, 2, 20]]) { R(g, '#ff5ab8', x, y, w, h); R(g, '#ffd0ea', x, y, w, 1); } disc(g, '#5ae0ff', 18, 14, 5); disc(g, '#2c2740', 18, 14, 3); R(g, '#5ae0ff', 27, 10, 24, 2); R(g, '#d4f8ff', 27, 16, 18, 2); } },
  camera: { w: 1, d: 1, h: 22, wall: 1, up: 36, name: 'Security camera', act: 'Look up at the camera', draw(g) { R(g, '#3a4048', 3, 0, 8, 5); R(g, '#3a4048', 6, 4, 3, 7); block(g, 4, 8, 21, 11, 8, '#dfe4e8'); R(g, '#14161a', 23, 10, 6, 7); R(g, '#5a8ab0', 25, 12, 3, 3); R(g, '#ff4a3a', 8, 13, 2, 2); } },
  stairsDown: { w: 2, d: 2, h: 66, name: 'Stairs down', act: 'Go down the stairs', draw(g, W, H) { R(g, '#14100d', 2, 4, W - 4, H - 6); for (let k = 0; k < 7; k++) { const y = 8 + k * 7, c = shade('#94826c', -k * 0.13); R(g, shade(c, -0.5), 6, y, W - 12, 7); R(g, c, 6, y, W - 12, 4); R(g, shade(c, 0.25), 6, y, W - 12, 1); } R(g, '#060505', 6, H - 11, W - 12, 6); for (const x of [0, W - 6]) { R(g, '#1c1510', x, 1, 6, H - 2); R(g, '#8b7355', x + 1, 2, 4, H - 5); R(g, '#b0967a', x + 1, 2, 1, H - 5); } R(g, '#1c1510', 0, H - 5, W, 5); R(g, '#8b7355', 1, H - 4, W - 2, 2); } },
  stalagmite: { w: 1, d: 1, h: 52, name: 'Stalagmite', act: 'Touch the cold stone', draw(g, W, H) { disc(g, '#1f1b19', 16, H - 6, 13, 5); for (const [x, w, top] of [[10, 6, 22], [18, 9, 3], [25, 4, 30]]) for (let y = top; y < H - 4; y++) { const k = Math.max(1, Math.round((w * (y - top)) / (H - top))); R(g, '#26211f', x - k - 1, y, k * 2 + 2, 1); R(g, '#6b6057', x - k, y, k * 2, 1); R(g, '#8f8274', x - k, y, Math.max(1, Math.round(k * 0.6)), 1); R(g, '#4a413b', x + Math.round(k * 0.4), y, Math.max(1, Math.round(k * 0.6)), 1); } } },
  mushrooms: { w: 1, d: 1, h: 34, name: 'Glowing mushrooms', act: 'Look at the glowing mushrooms', light: { x: 16, y: 16, r: 95, c: [90, 220, 200], always: 1 }, draw(g, W, H) { disc(g, '#1f1b19', 16, H - 4, 12, 3); for (const [x, y, r] of [[9, 20, 5], [19, 13, 8], [25, 23, 4]]) { R(g, '#3d5a5c', x - 2, y, 4, H - 5 - y); R(g, '#b9d8cf', x - 1, y, 2, H - 6 - y); disc(g, '#12383f', x, y, r + 1, r * 0.6 + 1); disc(g, '#3fb9ad', x, y, r, r * 0.6); disc(g, '#9df3e0', x - 1, y - 1, r * 0.5, r * 0.25); } } },
  crystals: { w: 1, d: 1, h: 46, name: 'Crystals', act: 'Touch the crystals', light: { x: 16, y: 20, r: 85, c: [150, 130, 255], always: 1 }, draw(g, W, H) { disc(g, '#1f1b19', 16, H - 5, 12, 4); for (const [x, w, top, lean] of [[9, 4, 20, -0.15], [17, 5, 4, 0.05], [24, 4, 16, 0.2]]) for (let y = top; y < H - 5; y++) { const k = Math.min(w, 1 + (y - top)), X = Math.round(x + (H - y) * lean); R(g, '#241b4a', X - k - 1, y, k * 2 + 2, 1); R(g, '#6f5ad8', X - k, y, k * 2, 1); R(g, '#b9aaff', X - k, y, Math.max(1, k - 1), 1); R(g, '#4a38a4', X + k - 2, y, 2, 1); } } },
  rubble: { w: 1, d: 1, h: 28, name: 'Rubble', act: 'Search the rubble', draw(g, W, H) { disc(g, '#1c1a19', 16, H - 6, 15, 6); for (const [x, y, w, h] of [[2, 12, 11, 11], [12, 4, 12, 12], [18, 13, 12, 11], [9, 15, 9, 9]]) block(g, x, y, w, h, 5, hash(x, y) > 0.5 ? '#79736b' : '#67625c'); } },
  stairs: { w: 2, d: 2, h: 100, name: 'Stairs', act: 'Take the stairs', draw(g, W, H) { R(g, '#1d1209', 3, 0, W - 6, H - 2); for (let k = 0; k < 11; k++) { const y = H - 10 - k * 9, c = shade('#b07c4c', -k * 0.055); R(g, shade(c, -0.5), 5, y, W - 10, 9); R(g, c, 5, y, W - 10, 5); R(g, shade(c, 0.3), 5, y, W - 10, 1); } for (const x of [0, W - 7]) { R(g, '#2b180c', x, 4, 7, H - 4); R(g, '#8a5a34', x + 1, 5, 5, H - 7); R(g, '#b07c4c', x + 1, 5, 1, H - 7); } } },
  scroll: { w: 1, d: 1, h: 50, wall: 1, up: 6, draw(g) { R(g, '#3d2413', 5, 0, 22, 4); R(g, '#8a6a4a', 7, 3, 18, 40); R(g, '#f3ecd8', 9, 6, 14, 33); for (const [x, y, w, h] of [[14, 9, 2, 9], [11, 12, 9, 2], [12, 21, 8, 2], [15, 19, 2, 11], [12, 30, 8, 2]]) R(g, '#2b2420', x, y, w, h); R(g, '#b3443c', 19, 34, 3, 3); R(g, '#3d2413', 5, 43, 22, 4); } },
  screen: { w: 3, d: 1, h: 64, name: 'Folding screen', act: 'Look behind the folding screen', draw(g, W, H) { for (let k = 0; k < 3; k++) { const x = k * 32, y = k % 2 ? 3 : 0; R(g, '#24160d', x, y, 32, H - 6); R(g, '#5b3a24', x + 1, y + 1, 30, H - 8); R(g, '#ead9a8', x + 4, y + 4, 24, H - 15); } for (const [x, y] of [[14, 30], [22, 24], [44, 34], [56, 22], [72, 30], [84, 20]]) { disc(g, '#d98aa0', x, y, 4, 3); disc(g, '#f3c0cc', x - 1, y - 1, 2, 1.5); } R(g, '#5b4030', 8, 38, 26, 2); R(g, '#5b4030', 40, 42, 20, 2); R(g, '#5b4030', 68, 36, 22, 2); } },
  // ---- gardens ----
  tree: { w: 2, d: 1, h: 104, name: 'Tree', act: 'Rest under the tree', draw(g, W, H) { R(g, '#3a2413', 27, 62, 11, 40); R(g, '#7b4f2d', 28, 62, 9, 39); R(g, '#9a6a3e', 28, 62, 3, 38); disc(g, '#3a2413', 32, H - 4, 11, 3); const r = seeded(4); for (const [n, c, q] of [[34, '#1f4a2a', 29], [30, '#2f6b38', 27], [26, '#4a9148', 23], [14, '#7fc063', 15]]) for (let k = 0; k < n; k++) { const a = r() * 6.28, e = Math.sqrt(r()) * q; disc(g, c, 32 + Math.cos(a) * e - (q < 20 ? 5 : 0), 36 + Math.sin(a) * e * 1.05 - (q < 20 ? 8 : 0), 5, 4); } } },
  pond: { w: 3, d: 2, h: 64, name: 'Pond', act: 'Watch the fish in the pond', draw(g, W, H) { disc(g, '#4a4a44', 48, 33, 46, 28); for (let k = 0; k < 22; k++) { const a = k * 0.2856; disc(g, k % 2 ? '#8a8a80' : '#a5a598', 48 + Math.cos(a) * 42, 33 + Math.sin(a) * 25, 5, 4); } disc(g, '#2f6a86', 48, 33, 37, 21); disc(g, '#4f96b4', 48, 32, 35, 19); R(g, '#a5d6e6', 28, 24, 14, 1); R(g, '#a5d6e6', 52, 42, 12, 1); for (const [x, y, c] of [[38, 34, '#e8702f'], [60, 28, '#f4f1ea']]) { disc(g, c, x, y, 5, 2); R(g, c, x + 5, y - 2, 3, 4); } disc(g, '#3f8446', 66, 40, 6, 3); disc(g, '#5aa256', 66, 39, 5, 2.5); disc(g, '#f3c0cc', 68, 38, 2, 2); } },
  flowers: { w: 1, d: 1, h: 34, name: 'Flower bed', act: 'Tend the flowers', draw(g, W, H) { R(g, '#3a2413', 2, 18, 28, 14); R(g, '#6b4628', 3, 19, 26, 12); const r = seeded(6); for (let k = 0; k < 14; k++) { const x = 5 + r() * 20, y = 8 + r() * 15; R(g, '#3f8446', x + 1, y, 1, 9); } for (let k = 0; k < 11; k++) { const x = 5 + r() * 21, y = 5 + r() * 14, c = ['#e8607a', '#f0c040', '#f4f1ea', '#9a78f0'][k % 4]; disc(g, c, x, y, 2, 2); R(g, '#fff6c8', x, y); } } },
  lantern: { w: 1, d: 1, h: 58, name: 'Stone lantern', act: 'Look at the stone lantern', light: { x: 16, y: 20, r: 80, c: [255, 205, 130] }, draw(g, W, H) { const c = '#8d9088'; block(g, 6, H - 12, 20, 12, 7, c); R(g, '#33352f', 12, 30, 9, H - 42); R(g, c, 13, 30, 7, H - 42); block(g, 7, 14, 18, 18, 14, c); R(g, '#5a3a10', 11, 19, 10, 9); R(g, '#ffe0a0', 12, 20, 8, 7); R(g, '#33352f', 2, 9, 28, 7); R(g, shade(c, 0.15), 3, 10, 26, 4); R(g, '#33352f', 9, 4, 14, 6); R(g, shade(c, 0.2), 10, 5, 12, 5); disc(g, c, 16, 3, 2, 2); } },
});
function kitchenUnit(g, W, H, y0 = 0) { block(g, 0, y0, W, H - y0, 26, '#c9ced2'); R(g, '#5d676f', 0, y0 + 19 - (y0 ? 3 : 0), W, 1); const n = W / 32; R(g, '#3d2413', 0, H - 25, W, 25); for (let k = 0; k < n; k++) door2(g, k * 32 + 1, H - 24, 30, 21, WOOD, k * 32 + 24); R(g, '#2b180c', 0, H - 3, W, 3); }

// 🧍 People: 32 × 46, from the same facts the map already knows (hair, style, clothes, ears). dir: down · up · left · right; step: 0 standing, 1 and 2 walking
function drawPerson(L, dir, step) {
  const cv = document.createElement('canvas'); cv.width = 32; cv.height = 48; const g = cv.getContext('2d');
  const back = dir === 'up', side = dir === 'left' || dir === 'right', h = L.hair, hd = shade(h, -0.3), hl = shade(h, 0.3), s = L.skin, sd = shade(s, -0.18), c = L.shirt, cd = shade(c, -0.25), cl = shade(c, 0.2), p = L.pants, pd = shade(p, -0.3);
  const a = step === 1 ? 2 : 0, b = step === 2 ? 2 : 0;
  if (L.ears === 'cat' || L.ears === 'fox' || L.ears === 'wolf') { const x = dir === 'left' ? 22 : dir === 'right' ? 6 : back ? 18 : 23, q = dir === 'right' ? -1 : 1, t = L.ears === 'fox' ? '#ffffff' : h; R(g, hd, x, 33, 4, 4); R(g, h, x + q * 2, 29, 4, 6); R(g, h, x + q * 4, 25, 3, 6); R(g, t, x + q * 4, 23, 3, 3); }
  if (!back && L.style === 'twin') for (const x of [2, 26]) { R(g, hd, x, 11, 5, 18); R(g, h, x, 11, 4, 16); R(g, hl, x + 1, 12, 1, 9); }
  if (!back && L.style === 'pony') { const x = dir === 'left' ? 24 : dir === 'right' ? 3 : 25; R(g, hd, x, 8, 6, 20); R(g, h, x, 8, 5, 18); R(g, hl, x + 1, 9, 1, 11); }
  if (L.style === 'long' && !back) { R(g, hd, 6, 12, 20, 17); R(g, h, 7, 12, 18, 16); }
  // legs
  if (side) { const o = step ? 3 : 0; R(g, pd, 15 - o, 36, 5, 8 - (o ? 1 : 0)); R(g, '#33221a', 15 - o, 43 - (o ? 1 : 0), 6, 3); R(g, p, 13 + o, 36, 5, 8); R(g, '#4a3226', 13 + o, 43, 6, 3); }
  else { R(g, p, 11, 36, 5, 8 - a); R(g, pd, 14, 36, 2, 8 - a); R(g, p, 17, 36, 5, 8 - b); R(g, pd, 20, 36, 2, 8 - b); R(g, '#4a3226', 10, 43 - a, 6, 3); R(g, '#4a3226', 17, 43 - b, 6, 3); }
  // body and arms
  if (side) { R(g, c, 11, 25, 11, 12); R(g, cl, 12, 25, 3, 11); R(g, cd, 19, 26, 3, 11); R(g, cd, 11, 35, 11, 2); const o = step === 1 ? 2 : step === 2 ? -2 : 0; R(g, cd, 14 + o, 26, 5, 8); R(g, c, 14 + o, 26, 4, 7); R(g, s, 14 + o, 33, 4, 3); }
  else { R(g, c, 10, 25, 13, 12); R(g, cl, 11, 25, 4, 10); R(g, cd, 20, 26, 3, 11); R(g, cd, 10, 35, 13, 2); R(g, c, 7, 26, 4, 8 - b); R(g, cl, 7, 26, 1, 7 - b); R(g, s, 7, 33 - b, 4, 3); R(g, cd, 22, 26, 4, 8 - a); R(g, s, 22, 33 - a, 4, 3); if (!back) { R(g, s, 14, 24, 5, 2); } }
  if (L.dress) { const w = side ? 15 : 19, x = side ? 9 : 7; R(g, c, x, 34, w, 7); R(g, cl, x + 1, 34, 3, 6); R(g, cd, x + w - 3, 34, 3, 7); R(g, cd, x, 40, w, 1); R(g, s, side ? 13 : 11, 41, side ? 5 : 4, 2); if (!side) R(g, s, 18, 41, 4, 2); }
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
  if (L.style === 'bald') { R(g, s, 8, 5, 17, 5); R(g, shade(s, 0.35), 11, 6, 6, 1); R(g, sd, 7, 9, 1, 3); R(g, sd, 25, 9, 1, 3); } else {
  R(g, hd, 8, 3, 17, 3); R(g, hd, 6, 5, 21, 7); R(g, h, 9, 3, 15, 4); R(g, h, 7, 5, 19, 6); R(g, hl, 10, 5, 9, 2); R(g, hl, 9, 7, 4, 1); R(g, shade(h, 0.5), 12, 5, 4, 1);
  if (back) { R(g, h, 7, 9, 19, L.style === 'short' ? 11 : 15); R(g, hd, 7, L.style === 'short' ? 19 : 23, 19, 1); for (let x = 9; x < 25; x += 4) R(g, hd, x, 11, 1, L.style === 'short' ? 7 : 12); if (L.style === 'long') { R(g, h, 8, 22, 17, 5); R(g, h, 10, 27, 13, 3); R(g, h, 12, 30, 9, 2); R(g, hd, 8, 26, 2, 1); R(g, hd, 23, 26, 2, 1); R(g, hd, 10, 29, 2, 1); R(g, hd, 21, 29, 2, 1); R(g, hd, 12, 31, 9, 1); for (let x = 13; x < 22; x += 4) R(g, hd, x, 21, 1, 9); } }
  else { const f = dir === 'left' ? [[7, 4], [11, 3], [15, 2], [20, 9], [23, 10]] : dir === 'right' ? [[7, 10], [10, 9], [15, 2], [19, 3], [23, 4]] : [[7, 6], [10, 3], [14, 2], [18, 3], [22, 6]]; for (const [x, n] of f) { R(g, h, x, 10, 4, n); R(g, hd, x + 3, 10, 1, n); } if (L.style !== 'short') { R(g, h, 5, 9, 3, 12); R(g, hd, 5, 20, 3, 1); R(g, h, 25, 9, 3, 12); R(g, hd, 27, 9, 1, 12); } if (L.style === 'long') { R(g, h, 6, 20, 2, 8); R(g, h, 25, 20, 2, 8); R(g, hd, 26, 20, 1, 8); } }
  if (back && L.style === 'twin') for (const x of [3, 25]) { R(g, hd, x, 11, 5, 18); R(g, h, x, 11, 4, 16); }
  if (back && L.style === 'pony') { R(g, hd, 13, 10, 7, 22); R(g, h, 14, 10, 5, 21); R(g, hl, 15, 11, 1, 16); R(g, L.shirt, 13, 11, 7, 2); } }
  const ec = L.style === 'bald' ? '#8a5a3c' : h, ed = shade(ec, -0.3);
  if (L.ears === 'cat' || L.ears === 'fox' || L.ears === 'wolf') { const n = L.ears === 'cat' ? 0 : -1; for (const [x, q] of [[7, 1], [25, -1]]) { R(g, ec, x, 2 + n, 2, 6); R(g, ec, x + q * 2 - (q < 0 ? 0 : 0), 3 + n, 2, 4); R(g, ec, x + q * 4, 5 + n, 2, 2); if (!back) R(g, '#f0a0b0', x + (q > 0 ? 1 : 0), 4 + n, 2, 3); if (L.ears === 'fox') R(g, '#ffffff', x, 1, 2, 2); } }
  else if (L.ears === 'rabbit') for (const x of [10, 19]) { R(g, ec, x, 0, 4, 7); R(g, ed, x + 3, 0, 1, 7); if (!back) R(g, '#f0a0b0', x + 1, 1, 1, 5); }
  else if (L.ears === 'elf') { R(g, s, 4, 14, 3, 3); R(g, s, 2, 12, 3, 3); R(g, s, 26, 14, 3, 3); R(g, s, 28, 12, 3, 3); }
  if (L.hat === 'straw') { R(g, '#b8923a', 2, 8, 29, 4); R(g, '#e6c877', 3, 8, 27, 2); R(g, '#d9b55a', 8, 1, 17, 7); R(g, '#f0dc9a', 9, 2, 8, 2); R(g, '#b3443c', 8, 6, 17, 2); }
  else if (L.hat === 'cap') { R(g, '#1a2342', 7, 2, 19, 8); R(g, '#2f3f72', 8, 2, 17, 6); if (!back) { R(g, '#14182c', 6, 9, 21, 2); R(g, '#e8c860', 15, 4, 3, 3); } }
  else if (L.hat === 'chef') { R(g, '#d4d4d4', 8, 4, 17, 5); R(g, '#fafafa', 7, 0, 19, 5); R(g, '#ffffff', 8, 4, 16, 3); }
  if (L.hat === 'helmet') { R(g, '#4a515a', 6, 2, 21, 10); R(g, '#8f99a4', 7, 3, 19, 7); R(g, '#c9d2da', 9, 3, 7, 3); R(g, '#5f6872', 6, 10, 21, 3); R(g, '#b0413a', 15, 0, 3, 4); }
  const im = g.getImageData(0, 0, 32, 48), d = im.data, on = (x, y) => x >= 0 && y >= 0 && x < 32 && y < 48 && d[(y * 32 + x) * 4 + 3] > 0, edge = [];
  for (let y = 0; y < 48; y++) for (let x = 0; x < 32; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) edge.push([x, y]);
  for (const [x, y] of edge) R(g, '#1d1620', x, y);
  return cv;
}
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
// 🧍 What the map needs besides the plan: people as sprites, the light of the hour, and the building of a place.
const AIR = { day: [255, 252, 244], dawn: [246, 214, 206], dusk: [226, 184, 160], night: [104, 112, 168] };
const sets = new Map();
function personSprite(L, dir, step) { // drawn once per look, kept
  const id = JSON.stringify(L) + dir + step; let c = sets.get(id);
  if (!c) { if (sets.size > 900) sets.clear(); c = drawPerson({ ...L, style: L.style || 'short' }, dir, step); sets.set(id, c); }
  return c;
}
function paintWindow(t, hour) { // the glass shows the hour
  const g = t.cv.getContext('2d'), c = { day: ['#a9dcf5', '#e6f6fd'], dawn: ['#f3b6a4', '#fde3c4'], dusk: ['#e88f5a', '#f8cf8a'], night: ['#1b2550', '#33427c'] }[hour];
  for (const x of [9, 34]) { R(g, c[0], x, 5, 20, 12); R(g, c[1], x, 21, 20, 12); }
  if (hour === 'night') for (const [a, b] of [[13, 8], [22, 12], [41, 7], [48, 13]]) R(g, '#e8ecff', a, b); else { R(g, '#ffffff', 12, 7, 7, 1); R(g, '#ffffff', 38, 7, 7, 1); }
}
// the light in the part you see (x0, y0, in blocks' pixels), to be laid over the picture by multiplying
// dark: { seen: Set of room numbers, me: [x, y] } – a dungeon: black until you have been there, dim afterwards, and the light you carry
function paintDark(cv, B, x0, y0, dark) {
  const g = cv.getContext('2d'), P = B.plan, box = (x, y, w, h) => g.fillRect(x * T - x0, y * T - y0, w * T, h * T);
  g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgb(9,9,14)'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = 'rgb(82,84,112)';
  for (const i of dark.seen) { const r = P.rooms[i]; if (r) box(r.x - 0.5, r.y - 2.5, r.w + 1, r.h + 3); }
  for (const [x, y, w, h, v] of P.doors) { const by = P.rooms.some((r, i) => dark.seen.has(i) && (v ? (r.y + r.h === y || r.y === y + h) && x >= r.x && x < r.x + r.w : (r.x + r.w === x || r.x === x + w) && y >= r.y && y < r.y + r.h)); if (by) v ? box(x - 0.5, y, w + 1, h) : box(x, y - 2.5, w, h + 3); }
  g.globalCompositeOperation = 'lighter';
  const glow = (x, y, r, c, s) => { if (x + r < x0 || y + r < y0 || x - r > x0 + cv.width || y - r > y0 + cv.height) return; const q = g.createRadialGradient(x - x0, y - y0, 2, x - x0, y - y0, r); q.addColorStop(0, `rgba(${c},${s})`); q.addColorStop(0.5, `rgba(${c},${s * 0.5})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - x0 - r, y - y0 - r, r * 2, r * 2); };
  for (const t of B.things) { const L = t.K.light; if (L && t.on) { const i = B.roomAt(t.x + t.cv.width / 2, t.K.wall ? t.y + t.cv.height + T : t.base - 8); if (dark.seen.has(i)) glow(t.x + L.x, t.y + L.y + 22, L.r, L.c, 0.75); } }
  glow(dark.me[0], dark.me[1] - 18, 128, [255, 214, 160], 0.95);
}
function paintLight(cv, B, x0, y0, hour, dark) {
  if (dark) { paintDark(cv, B, x0, y0, dark); return; }
  const g = cv.getContext('2d'), a = AIR[hour] || AIR.day;
  g.globalCompositeOperation = 'source-over'; g.fillStyle = `rgb(${a})`; g.fillRect(0, 0, cv.width, cv.height); g.globalCompositeOperation = 'lighter';
  const f = { day: 0, dawn: 0.3, dusk: 0.45, night: 0.85 }[hour] || 0;
  const glow = (x, y, r, c, s) => { if (x + r < x0 || y + r < y0 || x - r > x0 + cv.width || y - r > y0 + cv.height) return; const q = g.createRadialGradient(x - x0, y - y0, 2, x - x0, y - y0, r); q.addColorStop(0, `rgba(${c},${s})`); q.addColorStop(0.45, `rgba(${c},${s * 0.45})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - x0 - r, y - y0 - r, r * 2, r * 2); };
  if (f) { for (const t of B.things) { const L = t.K.light; if (L && t.on && !(L.night && hour !== 'night')) glow(t.x + L.x, t.y + L.y + 22, L.r, L.c, f); } for (const r of B.plan.rooms) for (let k = 0, n = Math.max(1, Math.round(r.w / 9)); k < n; k++) glow((r.x + ((k + 0.5) * r.w) / n) * T, (r.y + r.h * 0.4) * T, Math.max(r.h, r.w / n) * 21, [255, 205, 140], f * 0.55); }
}
// daylight falling in through the windows
function paintBeams(cv, B, hour) {
  const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); if (hour === 'night') return;
  const c = { day: '255,244,205', dawn: '255,190,150', dusk: '255,150,80' }[hour];
  for (const t of B.things) if (t.K.win) { const y0 = t.y + 52, q = g.createLinearGradient(0, y0, 0, y0 + 84); q.addColorStop(0, `rgba(${c},.2)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; for (const o of [9, 34]) { g.beginPath(); g.moveTo(t.x + o, y0); g.lineTo(t.x + o + 20, y0); g.lineTo(t.x + o + 48, y0 + 84); g.lineTo(t.x + o + 24, y0 + 84); g.fill(); } }
}
const thingWords = (text) => [...new Set(WORDS.filter(([, re]) => re.test(String(text || '').toLowerCase())).map((x) => x[0]))];
// 🏘 The outside as one plan, like the interiors: ground in blocks, houses, trees and street furniture that stand on it. Needs interior/art.js.
// Everything is drawn here by code. A piece = { cv, x, y (upper left, pixels), base (where it stands), solid, zone, act, name, light… }, as in interior.js.
const noiseT = (() => { const r = seeded(77), a = new Float32Array(4096); for (let i = 0; i < 4096; i++) a[i] = r(); return a; })();
const nz = (x, y) => noiseT[((x * 73) ^ (y * 149)) & 4095];
const soft = (x, y, s) => { const u = x / s, v = y / s, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return (nz(i, j) * (1 - a) + nz(i + 1, j) * a) * (1 - b) + (nz(i, j + 1) * (1 - a) + nz(i + 1, j + 1) * a) * b; };
const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
function pixels(w, h, f) { // f(x, y) → [r, g, b] or null; much faster than one rectangle for each pixel
  const c = canvas(w, h), g = c.getContext('2d'), im = g.createImageData(c.width, c.height), d = im.data; let i = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++, i += 4) { const q = f(x, y); if (q) { d[i] = q[0]; d[i + 1] = q[1]; d[i + 2] = q[2]; d[i + 3] = 255; } }
  g.putImageData(im, 0, 0); return c;
}
const mix = (c, k) => (k < 0 ? [c[0] * (1 + k), c[1] * (1 + k), c[2] * (1 + k)] : [c[0] + (255 - c[0]) * k, c[1] + (255 - c[1]) * k, c[2] + (255 - c[2]) * k]);

// ---- the ground: letters in a grid → one picture. g grass · r earth road · p paving · w water · c cliff · s sand · f field · t stairs · b bridge · d dirt yard
const GROUND = {
  g: (x, y) => { const a = soft(x, y, 90) * 0.6 + soft(x + 500, y, 34) * 0.4, n = nz(x >> 1, y >> 1), c = a > 0.58 ? [112, 168, 74] : a < 0.4 ? [88, 146, 66] : [100, 158, 70]; if (n > 0.965) return mix(c, 0.22); if (nz(x >> 1, (y >> 1) + 1) > 0.965 || n < 0.03) return mix(c, -0.2); return mix(c, (nz(x, y) - 0.5) * 0.05); },
  r: (x, y) => { const a = soft(x, y, 60), n = nz((x >> 1) + 91, y >> 1), c = a > 0.6 ? [214, 188, 142] : a < 0.36 ? [194, 166, 122] : [205, 178, 132]; if (n > 0.975) return [168, 142, 104]; if (nz((x >> 1) + 91, (y >> 1) + 1) > 0.975) return [226, 204, 164]; return mix(c, (nz(x, y) - 0.5) * 0.06); },
  d: (x, y) => mix(soft(x, y, 50) > 0.5 ? [186, 158, 112] : [176, 147, 102], (nz(x, y) - 0.5) * 0.08),
  s: (x, y) => { const c = soft(x, y, 46) > 0.5 ? [226, 205, 156] : [218, 195, 145]; return (y + Math.floor(Math.sin(x / 19) * 3)) % 11 === 0 ? mix(c, -0.07) : mix(c, (nz(x, y) - 0.5) * 0.06); },
  p: (x, y) => { const row = Math.floor(y / 16), off = row % 2 ? 16 : 0, u = (x + off) % 32, v = y % 16, id = nz(Math.floor((x + off) / 32), row), c = mix([170, 166, 158], (id - 0.5) * 0.22); if (!u || !v) return [112, 108, 104]; if (u === 1 || v === 1) return mix(c, 0.2); if (u === 31 || v === 15) return mix(c, -0.13); return mix(c, (nz(x, y) - 0.5) * 0.07); },
  w: (x, y) => { const k = Math.sin(y * 0.19 + Math.sin(x * 0.06) * 2.2) + Math.sin(x * 0.045 + y * 0.03); return k > 1.45 ? [132, 196, 222] : k < -1.3 ? [50, 118, 160] : soft(x, y, 40) > 0.55 ? [66, 142, 184] : [58, 130, 172]; },
  v: (x, y) => { const k = nz((x + Math.floor(Math.sin(y / 13) * 2)) >> 1, (y >> 4) + (x & 3)), c = k > 0.72 ? [226, 244, 250] : k > 0.42 ? [150, 206, 228] : [92, 166, 204]; return c; }, // falling water
  f: (x, y) => { const v = y % 32; if (v < 5) return [96, 66, 42]; if (v < 7) return [150, 112, 74]; const k = (x + (Math.floor(y / 32) % 2) * 8) % 16; if (v > 8 && v < 24 && k > 2 && k < 13 && nz(x >> 1, y >> 1) > 0.22 + Math.abs(k - 8) * 0.08) return k < 8 ? [122, 182, 82] : [78, 142, 62]; return [126, 90, 58]; },
  c: (x, y) => rgb(stonePixel(x, y, 17, ['#3c3a38', '#57534e', '#716b62', '#8a8376', '#a79f8d'], 0.9)),
  b: (x, y) => { const v = x % 10, c = mix([168, 116, 70], (nz(Math.floor(x / 10), 5) - 0.5) * 0.2); return v === 0 ? [88, 56, 32] : v === 1 ? mix(c, 0.22) : mix(c, (nz(x >> 2, y) - 0.5) * 0.1); },
  t: (x, y) => { const v = y % 16, c = mix([176, 172, 162], (nz(x >> 4, y >> 4) - 0.5) * 0.1); return v < 2 ? mix(c, 0.3) : v > 10 ? mix(c, -0.34 + (15 - v) * 0.03) : c; },
};
const SOFT = { g: 0, w: 1, r: 2, d: 2, s: 2, f: 3 }; // these meet in an uneven line; the others are cut straight
const earthCache = { rows: null, cv: null, th: '' };
let earthG = GROUND, earthSoft = SOFT, earthTop = [96, 150, 64]; // the grounds of the style being painted
function paintGround(rows, th = 'japan') { // only what changed since the last time is painted again
  const C = earthCache, S = typeof STY === 'undefined' ? {} : STY[th] || {}; earthG = { ...GROUND, k: GROUND.p, ...(S.G || {}) }; earthSoft = {}; for (const k of 'gwrdsfp') if (!(S.hard || (S.hard === '' ? '' : 'p')).includes(k)) earthSoft[k] = 1; if (S.hard === undefined) delete earthSoft.p; earthTop = S.top || [96, 150, 64]; if (C.th !== th) C.rows = null; C.th = th;
  if (C.rows && C.rows.length === rows.length && C.rows[0].length === rows[0].length) { let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let y = 0; y < rows.length; y++) if (rows[y] !== C.rows[y]) for (let x = 0; x < rows[y].length; x++) if (rows[y][x] !== C.rows[y][x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (x1 >= 0) { x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(rows[0].length - 1, x1 + 1); y1 = Math.min(rows.length - 1, y1 + 2); C.cv.getContext('2d').drawImage(paintPart(rows, x0, y0, x1 - x0 + 1, y1 - y0 + 1), x0 * T, y0 * T); } } else C.cv = paintPart(rows, 0, 0, rows[0].length, rows.length);
  C.rows = rows.slice(); const out = canvas(C.cv.width, C.cv.height); out.getContext('2d').drawImage(C.cv, 0, 0); return out;
}
function paintPart(rows, px, py, pw, ph) {
  const w = rows[0].length, h = rows.length, at = (x, y) => rows[Math.max(0, Math.min(h - 1, y))][Math.max(0, Math.min(w - 1, x))];
  const kind = (x, y) => { const k = at(x >> 5, y >> 5); if (!(k in earthSoft)) return k; const n = (soft(x, y, 9) - 0.5) * 11, m = (soft(x + 300, y + 70, 9) - 0.5) * 11, q = at((x + n) >> 5, (y + m) >> 5); return q in earthSoft ? q : k; };
  const even = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = at(x, y); let same = 'grpkdsfw'.includes(k); for (let j = -1; j <= 1 && same; j++) for (let i = -1; i <= 1; i++) if (at(x + i, y + j) !== k) same = false; even[y * w + x] = same ? 1 : 0; }
  return pixels(pw * T, ph * T, (x, y) => {
    x += px * T; y += py * T; const X = x >> 5, Y = y >> 5; if (even[Y * w + X]) return earthG[rows[Y][X]](x, y);
    const k = kind(x, y), c = earthG[k](x, y); if (k === 'c' || k === 't' || k === 'b' || k === 'v') { if (k === 'c') { const top = kind(x, y - 32) !== 'c', v = y & 31; if (top && v < 7) return v < 5 ? mix(earthTop, v < 2 ? 0.2 : 0) : mix(earthTop, -0.45); if (!top) return mix(c, -0.12 - v * 0.006); } return c; }
    const up = kind(x, y - 4), l = kind(x - 3, y), d = kind(x, y + 2), r = kind(x + 2, y);
    if (k === 'w') { if (kind(x, y - 14) === 'v' || kind(x, y - 7) === 'v') return nz(x >> 1, y >> 1) > 0.45 ? [238, 248, 252] : [150, 206, 228]; if (up !== 'w' && up !== 'b' && up !== 'v') return kind(x, y - 2) !== 'w' ? mix(earthG.g(x, y), -0.5) : mix(earthG.g(x, y), -0.3); if (kind(x, y - 9) !== 'w' && kind(x, y - 9) !== 'b' && kind(x, y - 9) !== 'v') return mix(earthG.w(x, y), -0.3); if (l !== 'w' || r !== 'w' || d !== 'w') return mix(earthG.w(x, y), 0.45); return c; }
    if (k === 'g') { if (d !== 'g' && d !== 'c') return mix(c, -0.3); if (r !== 'g' && r !== 'c' || l !== 'g' && l !== 'c') return mix(c, -0.16); if (up === 'c') return mix(c, -0.25); return c; }
    if (!(k in earthSoft) && 'rpks'.includes(k)) { const e = (a) => a !== k && a !== 't' && !('rp'.includes(k) && 'rpb'.includes(a)) && !(k === 'k' && a === 'g' && earthG.g === earthG.k); if (e(up) || e(l) || e(d) || e(r)) return e(up) || e(l) ? mix(c, 0.34) : mix(c, -0.34); return c; }
    if (up === 'g') return mix(c, -0.24); if (up === 'c') return mix(c, -0.28); return c; });
}

// ---- roofs and houses
function roof(w, h, ridge, col, o = {}) { // a tiled roof with bent eaves; w wide at the eaves, ridge wide on top
  const c = rgb(col), lift = o.lift ?? 9; return pixels(w, h + 4, (x, y) => {
    const e = Math.abs(x + 0.5 - w / 2), q = Math.max(0, (e / (w / 2) - 0.7) / 0.3), yy = y + q * q * lift, t = yy / h; if (t < 0 || yy >= h) return null;
    const hw = ridge / 2 + ((w - ridge) / 2) * Math.pow(t, 1.3); if (e > hw) return null; if (e > hw - 2) return mix(c, -0.6);
    if (yy < 9 && e < ridge / 2 + 5) return yy < 1.5 ? mix(c, -0.6) : yy < 4 ? mix(c, 0.34) : yy < 7 ? mix(c, 0.06) : mix(c, -0.5);
    if (yy > h - 2) return mix(c, -0.7); if (yy > h - 8) { const k = Math.floor(x + 1000 - w / 2) % 8; return k < 1 ? mix(c, -0.55) : yy < h - 6 ? mix(c, 0.3) : k < 4 ? mix(c, 0.12) : mix(c, -0.12); }
    const side = e - ridge / 2 - (hw - ridge / 2) * 0.28, s = side > 0 ? (x < w / 2 ? 0.1 : -0.2) : 0; if (Math.abs(side) < 2 && t > 0.12) return mix(c, side < 0 ? 0.3 : -0.3); // the hips
    const rib = ((Math.floor(x - w / 2) % 8) + 8) % 8, row = Math.floor(yy) % 10; let k = rib === 0 ? -0.34 : rib === 1 ? 0.2 : rib === 2 ? 0.1 : rib > 5 ? -0.14 : 0; if (row === 0) k -= 0.24; else if (row === 1) k += 0.1;
    return mix(c, Math.max(-0.7, k + s + 0.1 - t * 0.14)); });
}
const pane = (g, x, y, w, h, lit) => { R(g, '#33211a', x - 2, y - 2, w + 4, h + 4); R(g, lit ? '#ffd98a' : '#e9e2cc', x, y, w, h); if (!lit) R(g, '#f7f2e2', x, y, w, 3); for (let a = x + 7; a < x + w - 2; a += 8) R(g, '#5b3a26', a, y, 1, h); for (let b = y + 8; b < y + h - 2; b += 9) R(g, '#5b3a26', x, b, w, 1); };
// o: { w, d blocks of ground, h: height of the wall, wall, roof, door: block of the door (or none), noren, sign, floors: 2, style }
const houseCache = new Map();
function house(o) { const k = {}; for (const q of Object.keys(o)) if (!['n', 'title', 'tile', 'src', 'x', 'y', 'sign', 'go', 'enter'].includes(q)) k[q] = o[q]; const id = JSON.stringify(k) + (o.sign ? Object.keys(SIGN).find((q) => SIGN[q] === o.sign) : ''); let q = houseCache.get(id); if (!q) { if (houseCache.size > 260) houseCache.clear(); q = o.b ? BUILD[o.b](o) : drawHouse(o); houseCache.set(id, q); } return q; }
function drawHouse(o) {
  const W = o.w * T, over = 15, wall = o.h || 60, rh = Math.round(o.d * T * 0.56 + 30), up = o.floors === 2 ? Math.round(wall * 0.72) + 34 : 0, H = Math.max(o.d * T + 20, rh + wall + up), cv = canvas(W + over * 2, H), g = cv.getContext('2d'), lit = canvas(W + over * 2, H), L = lit.getContext('2d'), wins = [], post = o.post || '#5b3a26', plain = o.wall || '#ece4d2';
  const face = (x, y, w, h, main) => { // a timbered wall
    R(g, shade(plain, -0.55), x, y, w, h); R(g, plain, x + 2, y, w - 4, h); R(g, shade(plain, -0.1), x + w - 12, y, 10, h); if (main && !o.red) { R(g, '#4b2f1f', x + 2, y + h - 22, w - 4, 19); for (let a = x + 4; a < x + w - 6; a += 8) { R(g, '#7a5236', a, y + h - 21, 7, 17); R(g, '#946846', a, y + h - 21, 1, 17); } }
    for (let a = 0; a <= w; a += T) { const px = Math.min(x + w - 7, Math.max(x + 1, x + a - 3)); R(g, shade(post, -0.45), px, y, 7, h); R(g, post, px + 1, y, 5, h); R(g, shade(post, 0.25), px + 1, y, 1, h); } R(g, shade(post, -0.3), x + 2, y + h - 3, w - 4, 3);
    g.fillStyle = 'rgba(20,10,30,.42)'; g.fillRect(x, y, w, 9); g.fillStyle = 'rgba(20,10,30,.2)'; g.fillRect(x, y + 9, w, 6); };
  const win = (x, y, w, h) => { pane(g, x, y, w, h); pane(L, x, y, w, h, 1); wins.push([x + w / 2, y + h / 2]); };
  const y0 = H - wall;
  if (up) { const uw = W - 2 * T, ux = over + T, uh = Math.round(wall * 0.72), uy = y0 - 30 - uh + 8; face(ux, uy, uw, uh); for (let b = 0; b < o.w - 2; b++) if (b % 2 === (o.w % 2 ? 1 : 0) || o.w < 6) win(ux + b * T + 7, uy + 17, 18, uh - 30); R(g, shade(post, -0.4), ux - 5, uy + uh - 9, uw + 10, 3); R(g, post, ux - 5, uy + uh - 8, uw + 10, 1); for (let a = ux - 4; a < ux + uw + 4; a += 7) R(g, shade(post, -0.2), a, uy + uh - 7, 2, 7); g.drawImage(roof(uw + 34, rh - 12, uw * 0.5, o.roof), ux - 17, uy - rh + 23); const low = roof(W + over * 2, 46, W - T, o.roof, { lift: 7 }); face(over, y0, W, wall, true); g.drawImage(low, 0, y0 - 32); } else { face(over, y0, W, wall, true); g.drawImage(roof(W + over * 2, rh, W * (o.ridge || 0.52), o.roof), 0, y0 - rh + 13); }
  const top = y0 + 15;
  if (o.open) { // a counter open to the street
    const x = over + T * 0.5, w = W - T; R(g, '#2b1a12', x, top, w, wall - 18); R(g, '#8a4a22', x + 2, top + 2, w - 4, wall - 22); R(L, '#ffc86e', x + 2, top + 2, w - 4, 24); R(g, '#c98a4a', x + 2, top + 2, w - 4, 7); for (let a = x + 6; a < x + w - 12; a += 13) { R(g, ['#e8e0cc', '#c9473f', '#4f7fae'][Math.floor(a) % 3], a, top + 9, 8, 9); R(g, '#3a2110', a, top + 18, 10, 2); } block(g, x - 3, H - 27, w + 6, 27, 20, '#a8693a', { grain: 1 }); for (let a = x + 12; a < x + w - 14; a += 30) { disc(g, '#2b1a12', a, H - 27, 7, 4); disc(g, '#d9473c', a, H - 28, 6, 3); disc(g, '#f3dfa2', a, H - 29, 4, 2); } wins.push([over + W / 2, H - 30]); }
  for (let b = 0; b < o.w; b++) { if (o.open) break; if (o.door !== undefined && (b === o.door || b === o.door + 1)) continue; if (o.w > 4 && b % 2 === (o.door || 0) % 2 && (b === 0 || b === o.w - 1)) continue; win(over + b * T + 7, top + 2, 18, wall - 42); }
  if (o.door !== undefined) { const x = over + o.door * T + 9, w = 46, dh = wall - 20; R(g, '#2b1a12', x - 3, H - dh - 3, w + 6, dh + 3); for (const k of [0, 1]) { const dx = x + k * 23; R(g, '#7a5236', dx, H - dh, 22, dh - 2); R(g, '#9a6c48', dx, H - dh, 1, dh - 2); pane(g, dx + 4, H - dh + 4, 14, Math.round(dh * 0.5)); pane(L, dx + 4, H - dh + 4, 14, Math.round(dh * 0.5), 1); } R(g, '#2b1a12', x + 24, H - dh * 0.42, 2, 6); R(g, '#8d8a84', x - 7, H - 3, w + 14, 3); R(g, '#b9b5ac', x - 7, H - 4, w + 14, 1); wins.push([x + w / 2, H - dh * 0.6]); }
  if (o.noren) { const n = o.open ? o.w - 1 : 2, x = o.open ? over + T * 0.5 : over + o.door * T, c = o.noren; R(g, '#3a2110', x - 2, top - 4, n * T + 4, 3); for (let k = 0; k < n * 2; k++) { R(g, shade(c, -0.35), x + k * 16, top - 2, 15, 17); R(g, c, x + k * 16, top - 2, 14, 16); R(g, shade(c, 0.25), x + k * 16, top - 2, 1, 16); disc(g, '#f7efdc', x + k * 16 + 7, top + 6, 3); } }
  if (o.sign) { const x = over + W / 2 - 26, y = y0 - (up ? 24 : 15); R(g, '#2b1a12', x, y, 52, 23); R(g, '#c99a62', x + 2, y + 2, 48, 19); R(g, '#e0b882', x + 2, y + 2, 48, 1); o.sign(g, x + 26, y + 11); }
  return { cv, lit, wins, over, H };
}
const SIGN = {
  anvil: (g, x, y) => { R(g, '#33373d', x - 11, y - 5, 22, 5); R(g, '#6d747d', x - 11, y - 5, 22, 1); R(g, '#33373d', x - 5, y, 10, 4); R(g, '#33373d', x - 8, y + 4, 16, 3); },
  crest: (g, x, y) => { disc(g, '#c9473f', x, y, 9); disc(g, '#f4ecd4', x, y, 5); R(g, '#c9473f', x - 1, y - 9, 3, 18); },
  bowl: (g, x, y) => { disc(g, '#7a2a24', x, y + 1, 10, 6); R(g, '#c99a62', x - 11, y - 6, 23, 6); disc(g, '#f3dfa2', x, y, 9, 2); R(g, '#c9473f', x - 9, y + 1, 19, 1); R(g, '#5b3a1c', x + 3, y - 8, 1, 8); R(g, '#5b3a1c', x + 6, y - 8, 1, 8); },
  book: (g, x, y) => { R(g, '#3a2110', x - 12, y - 6, 24, 13); R(g, '#f4ecd4', x - 11, y - 5, 10, 11); R(g, '#f4ecd4', x + 1, y - 5, 10, 11); for (let k = 0; k < 3; k++) { R(g, '#8a7a5c', x - 9, y - 3 + k * 3, 6, 1); R(g, '#8a7a5c', x + 3, y - 3 + k * 3, 6, 1); } },
  herb: (g, x, y) => { R(g, '#f7f4ea', x - 12, y - 8, 24, 16); R(g, '#3f8f5a', x - 2, y - 6, 5, 13); R(g, '#3f8f5a', x - 6, y - 2, 13, 5); },
  leaf: (g, x, y) => { disc(g, '#c9473f', x, y, 9); disc(g, '#f4ecd4', x, y, 5); R(g, '#c9473f', x - 1, y - 9, 3, 18); },
  tea: (g, x, y) => { disc(g, '#4f7a4a', x, y, 8, 6); R(g, '#3a2110', x + 8, y - 2, 5, 2); disc(g, '#a9cf7a', x, y - 2, 6, 2); },
  cloth: (g, x, y) => { R(g, '#4f6fae', x - 11, y - 6, 9, 13); R(g, '#c9607a', x - 1, y - 6, 9, 13); R(g, '#f4ecd4', x - 11, y - 1, 9, 2); R(g, '#f4ecd4', x - 1, y + 2, 9, 2); },
  saw: (g, x, y) => { R(g, '#8b9199', x - 12, y - 3, 17, 7); for (let k = 0; k < 6; k++) R(g, '#8b9199', x - 12 + k * 3, y + 4, 2, 2); R(g, '#6b4226', x + 5, y - 4, 7, 9); },
};
// ---- trees and what stands about
function leaves(g, cx, cy, r, pal, seed, flat = 0.85) { const q = seeded(seed), dots = []; for (const [n, c, k, dx, dy] of [[46, 0, 1, 0, 3], [40, 1, 0.93, 0, 0], [34, 2, 0.8, -r * 0.1, -r * 0.1], [16, 3, 0.52, -r * 0.24, -r * 0.3]]) for (let i = 0; i < n; i++) { const a = q() * 6.283, e = Math.sqrt(q()) * r * k; dots.push([pal[c], cx + dx + Math.cos(a) * e, cy + dy + Math.sin(a) * e * flat, r * 0.17 + q() * r * 0.07]); } for (const [c, x, y, s] of dots) disc(g, c, x, y, s, s * 0.8); }
const trunk = (g, x, y, h, w = 12) => { R(g, '#2f1d12', x - w / 2 - 1, y - h, w + 2, h); R(g, '#6b4630', x - w / 2, y - h, w, h - 1); R(g, '#8a5f42', x - w / 2, y - h, 3, h - 1); R(g, '#4a2f20', x + w / 2 - 3, y - h, 3, h); R(g, '#2f1d12', x - w / 2 - 4, y - 5, w + 8, 5); R(g, '#6b4630', x - w / 2 - 3, y - 4, w + 6, 2); };
const PALS = { sakura: ['#8a3f63', '#d57a9f', '#f0a6c2', '#fbd5e2'], green: ['#1f4a2c', '#33703a', '#4f9648', '#86c268'], deep: ['#153a2a', '#245a38', '#357a44', '#5d9f5a'], maple: ['#6b2418', '#b8482a', '#dd7434', '#f4ae58'] };
const ROUND = [34, 30, 37];
const DRAW = { // name: [w blocks, h pixels, draw(g, W, H, variant), { solid blocks, act, name, light, flat }]
  tree: [3, 132, (g, W, H, v, k = 'green') => { trunk(g, 48, H - 2, 52, 13); leaves(g, 48, 48, 42 + (v % 3) * 2, PALS[k], 11 + v); }, { s: [1, 1], act: 'Rest under the tree', name: 'Tree' }],
  bush: [1, 30, (g, W, H, v) => { leaves(g, 16, 16, 13, PALS[v % 4 === 3 ? 'sakura' : 'green'], 40 + v, 0.75); }, { s: [1, 1] }],
  pine: [2, 124, (g, W, H, v) => { trunk(g, 32, H - 2, 26, 10); for (let k = 0; k < 5; k++) { const y = 98 - k * 20, w = 29 - k * 4.6; for (let j = 0; j < 27; j++) { const e = (w * j) / 27; R(g, '#12322a', 32 - e - 1, y - 27 + j, e * 2 + 3, 1); R(g, j > 22 ? '#1d4a38' : '#2a6548', 32 - e, y - 27 + j, e * 2 + 1, 1); if (j > 4) R(g, '#4a8a5c', 32 - e, y - 27 + j, Math.max(1, e * 0.45), 1); } for (let j = -w; j < w; j += 6) R(g, '#12322a', 32 + j, y - 1, 3, 3); } }, { s: [1, 1] }],
  lamp: [1, 92, (g, W, H) => { R(g, '#17130f', 13, 14, 6, H - 16); R(g, '#5b3a26', 14, 14, 4, H - 17); R(g, '#8a5f42', 14, 14, 1, H - 17); block(g, 9, H - 9, 14, 9, 5, '#8d9088'); R(g, '#17130f', 5, 9, 23, 5); R(g, '#33507a', 6, 10, 21, 2); R(g, '#17130f', 12, 4, 9, 6); R(g, '#33507a', 13, 5, 7, 4); R(g, '#17130f', 8, 14, 16, 21); R(g, '#f0dfae', 10, 15, 12, 18); R(g, '#fff6d8', 11, 16, 3, 16); R(g, '#17130f', 15, 14, 2, 21); R(g, '#17130f', 8, 24, 16, 1); }, { s: [1, 1], light: [16, 26, 125, [255, 205, 130]] }],
  well: [2, 92, (g, W, H) => { for (const x of [5, 53]) { R(g, '#2b1a12', x - 1, 14, 8, H - 22); R(g, '#7a5236', x, 14, 6, H - 23); } g.drawImage(roof(64, 30, 26, '#6a5a4c', { lift: 3 }), 0, 0); R(g, '#2b1a12', 30, 28, 3, 32); disc(g, '#3a3833', 32, H - 20, 27, 18); disc(g, '#8b877c', 32, H - 21, 26, 17); for (let k = 0; k < 9; k++) R(g, '#5d594f', 8 + k * 6, H - 17 + (k % 2) * 5, 1, 7); disc(g, '#3a3833', 32, H - 28, 21, 10); disc(g, '#1d3a4a', 32, H - 27, 18, 8); R(g, '#8fc4da', 22, H - 29, 9, 1); R(g, '#5b3a1c', 26, 56, 12, 10); R(g, '#a06d42', 27, 57, 10, 8); }, { s: [2, 2], act: 'Draw water from the well', name: 'Well' }],
  stall: [3, 104, (g, W, H, v) => { const c = ['#c9473f', '#3f6fa5', '#4f8a5a'][v % 3]; for (const x of [4, W - 10]) { R(g, '#2b1a12', x - 1, 22, 8, H - 24); R(g, '#7a5236', x, 22, 6, H - 25); } block(g, 2, H - 42, W - 4, 42, 24, '#a8693a', { grain: 1 }); const r = seeded(v + 5); for (let k = 0; k < 5; k++) { const x = 7 + k * 17, q = [['#d9473c', '#f08a7a'], ['#e8902f', '#f8c06a'], ['#5aa256', '#a5d98a'], ['#8a5ab0', '#c49ae0'], ['#e8c95a', '#fbe9a0']][(k + v * 2) % 5]; R(g, '#5b3a1c', x - 1, H - 40, 16, 15); R(g, '#c99a62', x, H - 39, 14, 13); for (let j = 0; j < 9; j++) { const a = x + 2 + r() * 10, b = H - 37 + r() * 9; disc(g, q[0], a, b, 2); R(g, q[1], a - 1, b - 1, 1, 1); } } for (let a = 0; a < 12; a++) { const d = a % 2 ? '#f4ecd4' : c; R(g, shade(d, -0.35), a * 8, 6, 8, 30); R(g, d, a * 8, 6, 8, 28); R(g, shade(d, 0.2), a * 8, 6, 8, 4); disc(g, d, a * 8 + 4, 34, 3, 4); } R(g, 'rgba(30,10,20,.3)', 8, 38, W - 16, 8); }, { s: [3, 1], act: 'Look at what the stall sells', name: 'Market stall' }],
  board: [2, 74, (g, W, H) => { for (const x of [5, 53]) { R(g, '#2b1a12', x - 1, 16, 8, H - 17); R(g, '#7a5236', x, 16, 6, H - 18); } g.drawImage(roof(64, 20, 34, '#33507a', { lift: 3 }), 0, 0); R(g, '#2b1a12', 6, 20, 52, 36); R(g, '#c99a62', 8, 22, 48, 32); for (const [x, y, w, h] of [[11, 25, 13, 16], [27, 24, 11, 12], [41, 26, 12, 18], [26, 39, 13, 12]]) { R(g, '#f4ecd4', x, y, w, h); for (let k = 3; k < h - 1; k += 3) R(g, '#8a7a5c', x + 2, y + k, w - 4, 1); R(g, '#c9473f', x + (w >> 1), y, 2, 2); } }, { s: [2, 1], act: 'Read the notices', name: 'Notice board' }],
  bench: [2, 34, (g, W, H) => { for (const x of [7, 52]) R(g, '#33211a', x, H - 14, 6, 14); block(g, 1, 6, W - 2, 18, 6, '#a8693a', { grain: 1 }); }, { s: [2, 1], act: 'Sit down on the bench', name: 'Bench' }],
  torii: [5, 168, (g, W, H) => { const c = '#c0392b'; for (const x of [22, W - 38]) { R(g, '#4a120c', x - 1, 24, 18, H - 24); R(g, c, x, 24, 16, H - 30); R(g, shade(c, 0.25), x + 1, 24, 4, H - 30); R(g, shade(c, -0.3), x + 12, 24, 4, H - 30); R(g, '#1d1620', x - 3, H - 14, 22, 14); R(g, '#4a4654', x - 2, H - 13, 20, 4); } R(g, '#4a120c', 10, 47, W - 20, 14); R(g, c, 11, 48, W - 22, 11); R(g, shade(c, 0.25), 11, 48, W - 22, 3); for (let x = 0; x < W; x++) { const e = Math.abs(x - W / 2) / (W / 2), y = 14 - e * e * 11; R(g, '#1d1620', x, y, 1, 8); R(g, '#4a4654', x, y + 1, 1, 2); R(g, '#4a120c', x, y + 8, 1, 13); R(g, c, x, y + 8, 1, 11); } R(g, '#2b1a12', W / 2 - 11, 24, 22, 27); R(g, '#e8c95a', W / 2 - 9, 26, 18, 23); for (const y of [30, 35, 40]) R(g, '#2b1a12', W / 2 - 5, y, 10, 2); }, { legs: [[0.6, 0.7], [3.75, 0.7]] }],
  shrine: [4, 128, (g, W, H) => { block(g, 2, H - 34, W - 4, 34, 18, '#8d9088'); R(g, '#4a120c', 15, H - 84, W - 30, 62); R(g, '#a83428', 17, H - 84, W - 34, 60); for (let x = 17; x < W - 20; x += 23) { R(g, '#4a120c', x, H - 84, 7, 62); R(g, '#d9574a', x + 1, H - 84, 4, 61); } R(g, '#2b1a12', 46, H - 66, 36, 44); R(g, '#e9e2cc', 48, H - 64, 15, 40); R(g, '#e9e2cc', 65, H - 64, 15, 40); g.drawImage(roof(W, 62, 62, '#3f6a5c'), 0, 0); R(g, '#e8c95a', W / 2 - 5, H - 78, 10, 10); disc(g, '#b8923a', W / 2, H - 66, 4); block(g, 44, H - 22, 40, 16, 9, '#7a5236'); for (let k = 0; k < 5; k++) R(g, '#2b1a12', 50 + k * 7, H - 20, 2, 5); }, { s: [4, 2], act: 'Pray at the shrine', name: 'Shrine' }],
  target: [1, 62, (g, W, H) => { for (const x of [5, 23]) { R(g, '#2b1a12', x, 20, 4, H - 20); R(g, '#8a5f42', x + 1, 20, 2, H - 21); } for (const [r, c] of [[15, '#2b1a12'], [14, '#f4ecd4'], [10, '#c9473f'], [6, '#f4ecd4'], [3, '#c9473f']]) disc(g, c, 16, 20, r); R(g, '#33373d', 18, 17, 9, 2); }, { s: [1, 1], act: 'Throw at the target', name: 'Target' }],
  rock: [1, 36, (g, W, H, v) => { disc(g, '#2f2d2b', 16, H - 12, 15, 11); disc(g, '#77726a', 16, H - 13, 14, 10); disc(g, '#9a958a', 12, H - 17, 8, 5); disc(g, '#b8b2a4', 10, H - 19, 4, 2); if (v % 2) disc(g, '#5d8a4c', 20, H - 8, 7, 3); }, { s: [1, 1] }],
  laundry: [3, 72, (g, W, H) => { for (const x of [3, W - 8]) { R(g, '#2b1a12', x, 4, 5, H - 4); R(g, '#8a5f42', x + 1, 5, 3, H - 6); } R(g, '#e9e2cc', 6, 12, W - 12, 1); for (const [x, w, h, c] of [[13, 15, 26, '#f4f1e8'], [32, 13, 20, '#4f7fae'], [49, 17, 29, '#f0c6cf'], [69, 13, 21, '#f4f1e8']]) { R(g, shade(c, -0.35), x, 12, w + 1, h + 1); R(g, c, x, 12, w, h); R(g, shade(c, -0.12), x + w - 4, 13, 2, h - 2); } }, { s: [3, 1], act: 'Help with the laundry', name: 'Laundry' }],
  flowers: [1, 24, (g, W, H, v) => { const r = seeded(60 + v), P = [['#f0c040', '#f8e08a'], ['#e8607a', '#f8a5b5'], ['#9a78f0', '#cdb8fa'], ['#f4f1ea', '#ffffff']][v % 4]; for (let k = 0; k < 9; k++) { const x = 3 + r() * 25, y = 4 + r() * 13; R(g, '#3f8446', x, y, 1, 6); disc(g, P[0], x, y, 2); R(g, P[1], x - 1, y - 1, 1, 1); } }, { flat: 1 }],
  tuft: [1, 20, (g, W, H, v) => { const r = seeded(90 + v); for (let k = 0; k < 11; k++) { const x = 4 + r() * 23, h = 6 + r() * 8; R(g, k % 2 ? '#3f7a3c' : '#86b85a', x, H - h, 1, h); } }, { flat: 1 }],
  signpost: [1, 56, (g, W, H) => { R(g, '#2b1a12', 13, 12, 7, H - 13); R(g, '#7a5236', 14, 12, 5, H - 14); R(g, '#2b1a12', 1, 4, 30, 21); R(g, '#c99a62', 2, 5, 28, 19); R(g, '#e0b882', 2, 5, 28, 2); for (const [y, w] of [[10, 20], [14, 16], [18, 19]]) R(g, '#5b3a1c', 6, y, w, 2); }, { s: [1, 1], act: 'Read the sign', name: 'Sign' }],
  cavern: [7, 176, (g, W, H) => { for (let y = 0; y < H; y++) { const t = y / H, hw = W / 2 * Math.sqrt(Math.min(1, t * 1.25)) - 2; for (let x = Math.ceil(-hw); x < hw; x++) { const e = Math.abs(x) > hw - 3; R(g, e ? '#1f1b19' : stonePixel(x + 400, y, 19, ['#2f2d2b', '#57534e', '#716b62', '#8a8376', '#a79f8d']), W / 2 + x, y); } } for (let y = 88; y < H; y++) { const hw = 34 * Math.sqrt(Math.min(1, (y - 86) / 40)); R(g, '#2a2421', W / 2 - hw - 4, y, hw * 2 + 8, 1); R(g, '#0c0a0c', W / 2 - hw, y, hw * 2, 1); } leaves(g, 50, 46, 17, PALS.green, 5, 0.6); leaves(g, W - 56, 70, 14, PALS.deep, 8, 0.6); }, { s: [7, 4] }],
  gate: [10, 226, (g, W, H) => { for (const x of [18, W - 50]) { R(g, '#2b1a12', x - 1, 84, 34, H - 84); R(g, '#7a4a30', x, 84, 32, H - 86); R(g, '#9a6444', x, 84, 6, H - 86); R(g, '#5a3422', x + 25, 84, 7, H - 86); for (const y of [110, 190]) { R(g, '#33373d', x - 2, y, 36, 8); R(g, '#6d747d', x - 2, y + 1, 36, 2); } block(g, x - 7, H - 18, 46, 18, 11, '#8d9088'); } R(g, '#2b1a12', 8, 88, W - 16, 24); R(g, '#8a5538', 9, 89, W - 18, 21); R(g, '#a96f4c', 9, 89, W - 18, 4); for (let x = 20; x < W - 16; x += 22) { R(g, '#2b1a12', x, 74, 11, 16); R(g, '#a96f4c', x + 1, 75, 9, 14); } g.drawImage(roof(W, 80, W * 0.66, '#34476e', { lift: 12 }), 0, 0); R(g, '#2b1a12', W / 2 - 38, 84, 76, 32); R(g, '#c99a62', W / 2 - 36, 86, 72, 28); R(g, '#e8c95a', W / 2 - 32, 90, 64, 1); R(g, '#e8c95a', W / 2 - 32, 109, 64, 1); SIGN.leaf(g, W / 2, 100); for (const x of [70, W - 90]) { R(g, '#2b1a12', x + 9, 110, 2, 6); disc(g, '#2b1a12', x + 10, 130, 12, 16); disc(g, '#c9473f', x + 10, 130, 11, 15); disc(g, '#ea8278', x + 7, 127, 4, 9); R(g, '#2b1a12', x + 3, 114, 15, 3); R(g, '#2b1a12', x + 3, 144, 15, 3); } }, { legs: [[0.5, 1.2], [8.3, 1.2]], light: [160, 130, 190, [255, 190, 120]] }],
};
const sheet = new Map();
function prop(k, x, y, v = 0, more = {}) { // stands on block (x, y); x is the left block of what it covers
  const [wb, h, draw, o] = DRAW[k], id = k + (more.pal || '') + (v % 12); let cv = sheet.get(id); if (!cv) { cv = canvas(wb * T, h); draw(cv.getContext('2d'), wb * T, h, v, more.pal); sheet.set(id, cv); }
  const base = (y + 1) * T, sw = o.s ? o.s[0] : wb, sd = o.s ? o.s[1] : 1, left = x * T - ((wb - sw) * T) / 2, z = { x: x * T + 2, y: base - sd * T + 8, w: sw * T - 4, h: sd * T - 10 };
  return { k, K: { w: wb, d: 1, h, flat: o.flat, light: o.light ? { x: o.light[0], y: o.light[1] - 22, r: o.light[2], c: o.light[3] } : null }, cv, x: left, y: base - h, base: o.flat ? 0 : base, on: true, zone: k === 'cavern' ? { x: x * T + 80, y: base - 12, w: 64, h: 10 } : z, solids: o.flat || more.soft ? [] : o.legs ? o.legs.map(([a, w]) => ({ x: (x + a) * T, y: base - 16, w: w * T, h: 14 })) : [z], act: more.act || o.act, name: more.name || o.name, tall: h > 90 && !o.flat, src: more.src, tile: more.tile };
}
function fence(list, x0, y0, x1, y1, o = {}) { // a fence along a line of blocks; o.h: height
  const h = o.h || 34, c = o.c || '#8a5f42'; if (y0 === y1) { const w = (x1 - x0 + 1) * T, cv = typeof o.wall === 'string' ? townWall(o.wall, w, h) : canvas(w, h), g = cv.getContext('2d'); if (typeof o.wall === 'string') { /* drawn */ } else { for (const y of o.wall ? [] : [9, h - 13]) { R(g, '#2b1a12', 0, y, w, 6); R(g, c, 0, y + 1, w, 4); R(g, shade(c, 0.25), 0, y + 1, w, 1); } if (o.wall) { R(g, '#4b4640', 0, 12, w, h - 12); R(g, '#e2d9c4', 0, 12, w, h - 30); R(g, '#c4b99f', 0, h - 24, w, 6); for (let a = 0; a < w; a++) for (let b = h - 18; b < h; b++) R(g, stonePixel(a, b, 12, ['#3c3a38', '#57534e', '#716b62', '#8a8376', '#a79f8d']), a, b); for (let a = 0; a < w; a += 64) { R(g, '#3a2519', a, 12, 7, h - 30); R(g, '#6b4630', a + 1, 12, 4, h - 30); } for (let a = 0; a < w; a++) { const k = a % 8, q = k === 0 ? -0.5 : k < 3 ? 0.22 : k > 5 ? -0.2 : 0; R(g, '#131b2a', a, 0, 1, 14); R(g, shade('#3a4f78', q), a, 1, 1, 11); } R(g, '#5f78a8', 0, 1, w, 2); R(g, 'rgba(20,10,30,.35)', 0, 14, w, 6); } else for (let a = 2; a < w; a += 16) { R(g, '#2b1a12', a - 1, 0, 9, h); R(g, c, a, 1, 7, h - 2); R(g, shade(c, 0.28), a, 1, 2, h - 2); R(g, shade(c, 0.4), a, 1, 7, 2); } }
    list.push({ src: o.src, k: 'fence', K: { w: x1 - x0 + 1, d: 1, h }, cv, x: x0 * T, y: (y0 + 1) * T - h, base: (y0 + 1) * T, on: true, solids: [{ x: x0 * T, y: y0 * T + 12, w, h: 18 }], zone: { x: x0 * T, y: y0 * T, w, h: T } }); }
  else for (let y = y0; y <= y1; y++) { const cv = canvas(12, h + 8), g = cv.getContext('2d'); R(g, '#2b1a12', 1, 0, 9, h + 8); R(g, c, 2, 1, 7, h + 6); R(g, shade(c, 0.28), 2, 1, 2, h + 6); R(g, shade(c, 0.4), 2, 1, 7, 2); list.push({ src: o.src, k: 'post', K: { w: 1, d: 1, h: h + 8 }, cv, x: x0 * T + 10, y: (y + 1) * T - h - 8, base: (y + 1) * T - 2, on: true, solids: [{ x: x0 * T + 9, y: y * T, w: 14, h: T }], zone: { x: x0 * T, y: y * T, w: T, h: T } }); }
}
// plan: { rows: ground letters, houses: [{ x, y (front left block), w, d, n, act, … }], props: [[kind, x, y, v, more]], fences, folk, start }
function buildVillage(plan) {
  const w = plan.rows[0].length, h = plan.rows.length, things = [], WALK = 'grpstdbfk';
  for (const o of plan.houses) { const q = house(o), base = (o.y + 1) * T; things.push({ k: 'house', K: { w: o.w, d: o.d, h: q.H }, cv: q.cv, lit: q.lit, wins: q.wins, x: o.x * T - q.over, y: base - q.H, base, on: true, tall: 1, low: o.b === 'tent' ? 1 : 0, n: o.n, tile: o.tile, title: o.title, src: o.src, art: q.cv, go: o.go, enter: o.enter, act: o.n ? (o.open ? 'Go into ' : 'Enter ') + o.n : '', name: o.n || 'A house', solids: [{ x: o.x * T + 1, y: base - o.d * T + 10, w: o.w * T - 2, h: o.d * T - 12 }],
    zone: o.door !== undefined ? { x: (o.x + o.door) * T + 8, y: base - 12, w: 48, h: 10 } : { x: o.x * T + 8, y: base - 12, w: o.w * T - 16, h: 10 } }); }
  for (const p of plan.props) things.push(prop(...p)); for (const f of plan.fences || []) fence(things, ...f);
  const cell = Array.from({ length: w * h }, () => null); // what stands on each block, so that walking looks at little
  for (const t of things) for (const b of t.solids) for (let y = Math.floor(b.y / T); y <= Math.floor((b.y + b.h) / T); y++) for (let x = Math.floor(b.x / T); x <= Math.floor((b.x + b.w) / T); x++) if (x >= 0 && y >= 0 && x < w && y < h) (cell[y * w + x] = cell[y * w + x] || []).push(b);
  const ground = (x, y) => (x < 0 || y < 0 || x >= w * T || y >= h * T ? '' : plan.rows[Math.floor(y / T)][Math.floor(x / T)]);
  const blocked = (x, y, skip) => { for (const [i, j] of [[-7, -6], [6, -6], [-7, 0], [6, 0]]) { const X = x + i, Y = y + j, k = ground(X, Y); if (!k || !WALK.includes(k)) return true; const l = cell[Math.floor(Y / T) * w + Math.floor(X / T)]; if (l) for (const b of l) if (X > b.x && X < b.x + b.w && Y > b.y && Y < b.y + b.h) return true; } for (const p of plan.folk || []) if (p !== skip && Math.abs(p.x - x) < 15 && Math.abs(p.y - y) < 10) return true; return false; };
  const S = 16, path = (x0, y0, x1, y1) => { const gw = (w * T) / S, gh = (h * T) / S, mid = (i) => i * S + 8, memo = new Int8Array(gw * gh), free = (i, j) => { if (i < 0 || j < 0 || i >= gw || j >= gh) return false; const k = j * gw + i; if (!memo[k]) memo[k] = blocked(mid(i), mid(j) + 3) ? 2 : 1; return memo[k] === 1; };
    const near = (x, y) => { const ci = Math.floor(x / S), cj = Math.floor((y - 3) / S); for (let r = 0; r < 12; r++) { let b = null, bd = 1e9; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r && free(ci + i, cj + j)) { const d = Math.hypot(mid(ci + i) - x, mid(cj + j) + 3 - y); if (d < bd) { bd = d; b = [ci + i, cj + j]; } } if (b) return b; } return null; };
    const a = near(x0, y0), b = near(x1, y1); if (!a || !b) return []; const from = new Int32Array(gw * gh).fill(-2), q = [a[1] * gw + a[0]], end = b[1] * gw + b[0]; from[q[0]] = -1;
    for (let n = 0; n < q.length && from[end] === -2; n++) { const i = q[n] % gw, j = (q[n] - i) / gw; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const u = i + di, v = j + dj; if (!free(u, v) || from[v * gw + u] !== -2 || (di && dj && (!free(u, j) || !free(i, v)))) continue; from[v * gw + u] = q[n]; q.push(v * gw + u); } }
    if (from[end] === -2) return []; const out = []; for (let c = end; c !== -1; c = from[c]) out.unshift({ x: mid(c % gw), y: mid(Math.floor(c / gw)) + 3 }); return out; };
  return { town: 1, plan: { ...plan, w, h, rooms: plan.areas || [] }, cv: paintGround(plan.rows, plan.th), th: plan.th || 'japan', things, blocked, path, ground, roomAt: (x, y) => (plan.areas || []).findIndex((r) => x >= r.x * T && x < (r.x + r.w) * T && y >= r.y * T && y < (r.y + r.h) * T) };
}
for (const [k, from] of [['dummy2', 'dummy'], ['barrel2', 'barrel'], ['crate2', 'crate'], ['sacks2', 'sacks'], ['lantern2', 'lantern']]) { const K = KINDS[from]; DRAW[k] = [K.w, K.h, (g, w, h) => K.draw(g, w, h), { s: [1, 1], act: K.act, name: K.name, ...(K.light ? { light: [K.light.x, K.light.y + 22, 100, K.light.c] } : {}) }]; }
// 🏙 What the towns of each style look like: ground, houses, street furniture, and how the town is laid out (STY at the end). Needs village.js.
// ---- grounds
const meadow = (a, b, c) => (x, y) => { const q = soft(x, y, 90) * 0.6 + soft(x + 500, y, 34) * 0.4, n = nz(x >> 1, y >> 1), k = q > 0.58 ? a : q < 0.4 ? c : b; if (n > 0.965) return mix(k, 0.2); if (nz(x >> 1, (y >> 1) + 1) > 0.965 || n < 0.03) return mix(k, -0.18); return mix(k, (nz(x, y) - 0.5) * 0.05); };
const soil = (a, b, c) => (x, y) => { const q = soft(x, y, 60), n = nz((x >> 1) + 91, y >> 1), k = q > 0.6 ? a : q < 0.36 ? c : b; if (n > 0.975) return mix(k, -0.22); if (nz((x >> 1) + 91, (y >> 1) + 1) > 0.975) return mix(k, 0.2); return mix(k, (nz(x, y) - 0.5) * 0.06); };
const slabs = (c, sw, sh, o = {}) => (x, y) => { const row = Math.floor(y / sh), u = (x + (row % 2 && !o.grid ? sw / 2 : 0)) % sw, v = y % sh, id = nz(Math.floor((x + (row % 2 && !o.grid ? sw / 2 : 0)) / sw), row), k = mix(c, (id - 0.5) * (o.vary ?? 0.14)); if (o.crack && id > 0.7 && Math.abs(u - sw / 2 + Math.sin(v * 0.7 + id * 20) * 4) < 1) return mix(k, -0.4); if (o.moss && nz(x >> 2, y >> 2) > 0.93) return [104, 132, 74]; if (!u || !v) return mix(c, o.seam ?? -0.32); if (u === 1 || v === 1) return mix(k, 0.18); if (u === sw - 1 || v === sh - 1) return mix(k, -0.1); return mix(k, (nz(x, y) - 0.5) * 0.06); };
const stones = (pal, s = 13) => { let cv = null; return (x, y) => { if (!cv) { cv = new Array(128 * 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) cv[j * 128 + i] = rgb(stonePixel(i, j, s, pal, 0.8)); } return cv[(y & 127) * 128 + (x & 127)]; }; };
const boards = (c, n = 10, across) => (x, y) => { const a = across ? y : x, b = across ? x : y, v = a % n, id = nz(Math.floor(a / n), 5), k = mix(c, (id - 0.5) * 0.2); if (v === 0) return mix(c, -0.48); if ((b + Math.floor(id * 90)) % 96 === 0) return mix(c, -0.4); return v === 1 ? mix(k, 0.2) : mix(k, (nz(b >> 2, a) - 0.5) * 0.1); };
const tar = (c) => (x, y) => { const n = nz(x, y), q = soft(x, y, 70); return mix(c, (n - 0.5) * 0.16 + (q - 0.5) * 0.12); };
const sea = (deep, mid, light) => (x, y) => { const k = Math.sin(y * 0.19 + Math.sin(x * 0.06) * 2.2) + Math.sin(x * 0.045 + y * 0.03); return k > 1.45 ? light : k < -1.3 ? deep : soft(x, y, 40) > 0.55 ? mix(mid, 0.06) : mid; };
const metal = (c, glow) => (x, y) => { const u = x % 64, v = y % 64, k = mix(c, (nz(x >> 6, y >> 6) - 0.5) * 0.12); if (!u || !v) return mix(c, -0.45); if (u === 1 || v === 1) return mix(k, 0.2); if ((u === 7 || u === 57) && (v === 7 || v === 57)) return mix(k, 0.45); if (glow && ((v === 31 || v === 32) && u > 16 && u < 48)) return glow; return mix(k, (nz(x, y) - 0.5) * 0.05); };
// ---- textures for walls: a tile of 128 × 128, kept
const texes = new Map();
function tex(mat, col) { const id = mat + col; let c = texes.get(id); if (c) return c; const k = rgb(col), sp = ['#000', '#000', '#000', '#000', '#000'].map((_, i) => 'rgb(' + mix(k, [-0.55, -0.24, -0.08, 0.08, 0.26][i]).map(Math.round) + ')');
  c = mat === 'stone' ? (() => { const cv = canvas(128, 128), g = cv.getContext('2d'); for (let y = 0; y < 128; y++) { const row = Math.floor(y / 12); for (let x = 0; x < 128; x++) { const off = row % 2 ? 11 : 0, w = 22, u = (x + off) % w, v = y % 12, q = nz(Math.floor((x + off) / w) % 6, row); R(g, u === 0 || v === 0 ? sp[0] : v === 1 || u === 1 ? sp[4] : v === 11 ? sp[1] : q > 0.72 ? sp[3] : q < 0.25 ? sp[1] : sp[2], x, y); } } return cv; })()
    : pixels(128, 128, mat === 'brick' ? (x, y) => { const row = Math.floor(y / 6), u = (x + (row % 2 ? 8 : 0)) % 16, v = y % 6; return !u || !v ? mix(k, 0.28) : mix(k, (nz(Math.floor((x + (row % 2 ? 8 : 0)) / 16), row) - 0.5) * 0.3 + (v === 5 ? -0.14 : 0)); }
      : mat === 'wood' ? (x, y) => { const v = y % 9, id = nz(3, Math.floor(y / 9)); return v === 0 ? mix(k, -0.45) : mix(k, (id - 0.5) * 0.16 + (v === 1 ? 0.18 : 0) + (nz(x >> 2, y) - 0.5) * 0.08); }
      : mat === 'board' ? (x, y) => { const v = x % 9, id = nz(Math.floor(x / 9), 3); return v === 0 ? mix(k, -0.45) : mix(k, (id - 0.5) * 0.16 + (v === 1 ? 0.18 : 0) + (nz(x, y >> 2) - 0.5) * 0.08); }
      : mat === 'log' ? (x, y) => { const v = y % 12; return v === 0 ? mix(k, -0.6) : mix(k, 0.24 - v * 0.05 + (nz(x >> 3, y) - 0.5) * 0.1); }
      : mat === 'mud' ? (x, y) => mix(k, (soft(x, y, 16) - 0.5) * 0.16 + (nz(x, y) - 0.5) * 0.06)
      : mat === 'metal' ? (x, y) => { const u = x % 32; return u === 0 ? mix(k, -0.4) : u === 1 ? mix(k, 0.25) : mix(k, (nz(x >> 5, 1) - 0.5) * 0.08 + (y % 32 === 0 ? -0.2 : 0)); }
      : (x, y) => mix(k, (nz(x >> 1, y >> 1) - 0.5) * 0.05)); texes.set(id, c); return c; }
function wallOf(g, x, y, w, h, mat, col) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); const t = tex(mat, col); for (let j = 0; j < h; j += 128) for (let i = 0; i < w; i += 128) g.drawImage(t, x + i, y + j); g.restore(); }
const shadow = (g, x, y, w, k = 9) => { g.fillStyle = 'rgba(20,10,30,.4)'; g.fillRect(x, y, w, k); g.fillStyle = 'rgba(20,10,30,.18)'; g.fillRect(x, y + k, w, 6); };
const edgeBox = (g, x, y, w, h, c = '#1d1620') => { R(g, c, x, y, w, 1); R(g, c, x, y + h - 1, w, 1); R(g, c, x, y, 1, h); R(g, c, x + w - 1, y, 1, h); };
// ---- roofs: o.kind shingle · thatch · sheet; o.snow
function topRoof(w, h, ridge, col, o = {}) {
  const c = rgb(col), q0 = o.kind || 'shingle'; return pixels(w, h + 10, (x, y) => { const e = Math.abs(x + 0.5 - w / 2), t = y / h, rag = q0 === 'thatch' ? nz(x >> 1, 7) * 9 : 0; if (y >= h + rag) return null; const tt = Math.min(1, t), hw = ridge / 2 + ((w - ridge) / 2) * (q0 === 'thatch' ? Math.pow(tt, 0.8) : tt); if (e > hw) return null; if (e > hw - 2 || y < 2) return mix(c, -0.62);
    const side = x < w / 2 ? 0.05 : -0.05;
    if (o.snow) { const line = h * 0.62 + Math.sin(x * 0.07) * 7 + soft(x, 3, 13) * 16; if (y < line || y > h - 7) { const d = y > h - 7 ? 0 : line - y; return d < 2 && y < h - 7 ? [150, 176, 206] : d < 6 && y < h - 7 ? [206, 222, 238] : y > h - 2 ? [168, 192, 218] : mix([240, 246, 251], -t * 0.07 + side * 0.6); } }
    if (q0 === 'thatch') { const s = nz(x >> 1, y >> 3), b = Math.floor(y + nz(x >> 1, 2) * 6) % 17; return mix(c, (s - 0.5) * 0.34 + side - t * 0.12 + (b === 0 ? -0.34 : b === 1 ? 0.14 : 0) + (y < 8 ? 0.16 : 0) + (y > h - 2 ? -0.2 : 0)); }
    if (y < 7) return mix(c, y < 4 ? 0.3 : -0.1); if (y > h - 3) return mix(c, -0.6); if (y > h - 6) return mix(c, 0.22);
    if (q0 === 'sheet') { const u = x % 12; return mix(c, (u === 0 ? -0.34 : u === 1 ? 0.26 : 0) + side - t * 0.1); }
    const row = Math.floor(y / 8), v = y % 8, u = (x + (row % 2 ? 6 : 0)) % 12, id = nz(Math.floor((x + (row % 2 ? 6 : 0)) / 12), row); return mix(c, (v === 7 ? -0.42 : u === 0 ? -0.3 : v === 0 ? 0.16 : 0) + (id - 0.5) * 0.18 + side - t * 0.1); });
}
const gable = (w, h, mat, col, roofc, o = {}) => { const cv = canvas(w + 12, h + 8), g = cv.getContext('2d'), c = (w + 12) / 2; for (let y = 0; y < h; y++) { const hw = ((w / 2) * y) / h; if (hw > 1) wallOf(g, Math.round(c - hw), y + 7, Math.round(hw * 2), 1, mat, col); } for (let y = 0; y < h; y++) { const t = tex(mat, col), hw = Math.round(((w / 2) * y) / h); if (hw > 0) g.drawImage(t, 0, y % 128, Math.min(128, hw * 2), 1, Math.round(c - hw), y + 7, hw * 2, 1); } for (let y = 0; y < h + 6; y++) { const hw = ((w / 2) * y) / h; for (const s of [-1, 1]) { R(g, '#1d1620', c + s * hw - 4, y, 9, 2); R(g, o.snow ? '#eef4f9' : shade(roofc, s < 0 ? 0.16 : -0.1), c + s * hw - 3, y, 7, 2); } } return cv; };
const frameOf = (o, H, over = 15) => { const W = o.w * T, cv = canvas(W + over * 2, H), lit = canvas(W + over * 2, H); return { W, H, over, cv, g: cv.getContext('2d'), lit, L: lit.getContext('2d'), wins: [] }; };
const done = (F) => ({ cv: F.cv, lit: F.lit, wins: F.wins, over: F.over, H: F.H });
const GLASS = { old: ['#33211a', '#e9e2cc', '#f7f2e2', '#5b3a26'], new: ['#39424e', '#c4dcea', '#e6f3fa', '#8fa6b6'], sci: ['#141a26', '#b4f0fa', '#e2fcff', '#4fb0c8'] };
function windowAt(F, x, y, w, h, st = 'old', o = {}) { // and the same pane on the picture of what shines at night
  const [f, c, l, b] = GLASS[st], g = F.g; R(g, f, x - 2, y - 2, w + 4, h + 4); R(g, c, x, y, w, h); R(g, l, x, y, w, Math.min(3, h)); if (st !== 'old') for (let k = 0; k < h; k++) if (w > 9) R(g, l, x + 2 + Math.floor((h - k) * 0.4), y + k, 2, 1); for (let a = x + (o.cols || Math.ceil(w / 2)); a < x + w - 1; a += o.cols || 99) R(g, b, a, y, 1, h); if (!o.plain) R(g, b, x, y + Math.floor(h / 2), w, 1); R(F.L, st === 'sci' ? '#8ff0ff' : '#ffd98a', x, y, w, h); if (!o.dim) F.wins.push([x + w / 2, y + h / 2]);
  if (o.sill) { R(g, f, x - 4, y + h + 2, w + 8, 4); R(g, o.sill, x - 3, y + h + 2, w + 6, 2); } if (o.shut) for (const s of [x - 9, x + w + 3]) { R(g, '#1d1620', s, y - 2, 6, h + 4); R(g, o.shut, s + 1, y - 1, 4, h + 2); for (let k = y + 2; k < y + h; k += 4) R(g, shade(o.shut, -0.25), s + 1, k, 4, 1); }
  if (o.box) { R(g, '#5b3a26', x - 3, y + h + 2, w + 6, 5); for (let k = x - 2; k < x + w + 2; k += 4) { R(g, '#4f9648', k, y + h, 3, 3); R(g, ['#e8607a', '#f0c040', '#f4f1ea'][k % 3], k + 1, y + h - 1, 2, 2); } }
  if (o.snow) { R(g, '#eef4f9', x - 4, y + h + 1, w + 8, 3); R(g, '#eef4f9', x - 3, y - 4, w + 6, 2); } }
function doorAt(F, o, st = 'old', c = '#7a5236') { const x = F.over + o.door * T + 9, H = F.H, g = F.g; if (st === 'new' || st === 'sci') { const h = 46, G = GLASS[st]; R(g, G[0], x - 4, H - h - 4, 54, h + 4); for (const k of [0, 1]) { R(g, G[1], x + k * 23, H - h, 22, h - 2); R(g, G[2], x + k * 23, H - h, 22, 2); for (let q = 0; q < 30; q++) R(g, G[2], x + k * 23 + 16 - Math.floor(q * 0.4), H - h + 6 + q, 2, 1); R(g, G[0], x + k * 23 + (k ? 3 : 17), H - 26, 2, 10); R(F.L, st === 'sci' ? '#8ff0ff' : '#ffe2a0', x + k * 23, H - h, 22, h - 2); } R(g, '#5a5f68', x - 6, H - 3, 58, 3); F.wins.push([x + 23, H - 24]); return; }
  const w = 34, a = x + 6, h = 46; for (let y = 0; y < h + 4; y++) { const q = y < 12 ? Math.sqrt(Math.max(0, 1 - ((12 - y) / 12) ** 2)) : 1, hw = (w / 2 + 3) * q; R(g, '#1d1620', a + w / 2 - hw, H - h - 4 + y, hw * 2, 1); } for (let y = 0; y < h; y++) { const q = y < 11 ? Math.sqrt(Math.max(0, 1 - ((11 - y) / 11) ** 2)) : 1, hw = (w / 2) * q; R(g, c, a + w / 2 - hw, H - h + y, hw * 2, 1); } for (let k = a + 5; k < a + w - 2; k += 7) R(g, shade(c, -0.3), k, H - h + 9, 1, h - 11); for (const y of [H - 36, H - 12]) R(g, '#33373d', a + 1, y, w - 2, 3); R(g, '#e8c95a', a + w - 8, H - 24, 3, 4); R(g, '#8d8a84', x, H - 3, 46, 3); R(g, '#c4c0b6', x, H - 4, 46, 1); }
function signAt(F, o, x, y, back = '#c99a62') { if (!o.sign) return; R(F.g, '#2b1a12', x - 26, y - 11, 52, 23); R(F.g, back, x - 24, y - 9, 48, 19); R(F.g, shade(back, 0.25), x - 24, y - 9, 48, 1); o.sign(F.g, x, y); }
function openAt(F, o, top, h, st) { // a counter open to the street
  const g = F.g, x = F.over + 14, w = F.W - 28, H = F.H; R(g, '#2b1a12', x, top, w, h); R(g, '#8a4a22', x + 2, top + 2, w - 4, h - 4); R(F.L, '#ffc86e', x + 2, top + 2, w - 4, 22); R(g, '#c98a4a', x + 2, top + 2, w - 4, 6); for (let a = x + 6, k = 0; a < x + w - 12; a += 13, k++) { R(g, ['#e8e0cc', '#c9473f', '#4f7fae', '#5aa256'][k % 4], a, top + 9, 8, 9); R(g, '#3a2110', a, top + 18, 10, 2); } block(g, x - 3, H - 27, w + 6, 27, 20, st || '#a8693a', { grain: 1 }); F.wins.push([F.over + F.W / 2, H - 30]); }
function awning(g, x, y, w, c, c2 = '#f4f1e8', h = 17) { const n = Math.max(2, Math.round(w / 10)), s = w / n; for (let k = 0; k < n; k++) { const q = k % 2 ? c2 : c; R(g, shade(q, -0.4), x + k * s, y, s + 1, h + 3); R(g, q, x + k * s, y, s, h); R(g, shade(q, 0.2), x + k * s, y, s, 3); disc(g, q, x + k * s + s / 2, y + h, s / 2, 3); } R(g, 'rgba(20,10,30,.3)', x, y + h + 3, w, 5); }

// ---- houses by way of building. o as in house(); o.b names the way
const BUILD = {
  cottage(o) { // plaster and timber, stone, wood or brick; a shingled roof, a chimney, a gable over the door
    const wall = (o.floors === 2 ? 98 : 58) + (o.tall || 0), rh = Math.round(o.d * T * 0.5 + 26), F = frameOf(o, Math.max(o.d * T + 24, rh + wall + 12)), { g, W, over } = F, y0 = F.H - wall, mat = o.mat || 'plain', c = o.wall || '#eadfc8', tc = o.post || '#5b3a26', big = o.w > 8, mid = over + (o.door ?? o.w / 2 - 1) * T + 32;
    wallOf(g, over, y0, W, wall, mat, c); R(g, 'rgba(20,10,30,.16)', over + W - 9, y0, 9, wall); if (mat !== 'stone' && mat !== 'brick') { wallOf(g, over, F.H - 15, W, 15, 'stone', '#8f8b84'); }
    if (mat === 'plain' && !o.home) { for (let b = 0; b <= o.w; b += 2) { const x = Math.min(over + W - 6, over + b * T - (b ? 3 : 0)); R(g, shade(tc, -0.4), x, y0, 7, wall - 15); R(g, tc, x + 1, y0, 5, wall - 15); } for (const y of o.floors === 2 ? [y0 + 41, F.H - 19] : [F.H - 19]) { R(g, shade(tc, -0.4), over, y, W, 6); R(g, tc, over, y + 1, W, 4); } }
    edgeBox(g, over, y0, W, wall); const wopt = o.home ? { sill: '#f4f1ea' } : { shut: o.shut, box: o.box && !o.snow, sill: '#a98a62', snow: o.snow }, wy = (f) => y0 + (o.floors === 2 && f ? 15 : wall - 46);
    for (let f = 0; f < (o.floors || 1); f++) for (let b = o.w % 2; b < o.w - 1; b += 2) { const x = over + b * T + 23; if (!f && ((o.door !== undefined && b + 1 >= o.door - 0 && b <= o.door + 1) || o.open)) continue; windowAt(F, x, wy(f) + 2, 18, 20, o.home ? 'new' : 'old', wopt); }
    if (o.open) openAt(F, o, F.H - 52, 50); else if (o.door !== undefined) doorAt(F, o, 'old', o.doorc || '#7a5236'); shadow(g, over, y0, W);
    if (o.chimney !== 0) { const x = over + W * 0.78; wallOf(g, x, F.H - wall - rh + 2, 20, 34, 'brick', '#96584a'); edgeBox(g, x, F.H - wall - rh + 2, 20, 34); R(g, '#1d1620', x - 2, F.H - wall - rh, 24, 6); R(g, o.snow ? '#eef4f9' : '#b9786a', x - 1, F.H - wall - rh + 1, 22, 4); }
    g.drawImage(topRoof(W + over * 2, rh, W * (o.ridge || 0.86), o.roof, { kind: o.thatch ? 'thatch' : 'shingle', snow: o.snow }), 0, y0 - rh + 10);
    if (big || o.gab) { const gw = Math.min(W * 0.5, 132), gh = Math.round(gw * 0.42), gv = gable(gw, gh, mat === 'plain' ? 'plain' : mat, c, o.roof, o), x = mid - gv.width / 2, y = y0 - gh + 2; g.drawImage(gv, x, y); windowAt(F, mid - 8, y + gh * 0.5, 16, 14, 'old', { dim: 1 }); }
    signAt(F, o, big || o.gab ? mid : over + W / 2, y0 + (o.floors === 2 ? 40 : -4)); if (o.awn) awning(g, mid - 40, F.H - 62, 80, o.awn); if (o.noren) awning(g, over + 10, F.H - 62, W - 20, o.noren); return done(F); },
  keep(o) { // a castle: crenellated walls between round towers
    const wall = o.w > 9 ? 120 : 92, tw = Math.min(74, Math.round(o.w * T * 0.2) + 20), cone = Math.round(tw * 0.95), F = frameOf(o, Math.max(o.d * T + 30, wall + cone + 46)), { g, W, over, H } = F, c = o.wall || '#a9a79f', mid = over + o.door * T + 32;
    const cren = (x, y, w) => { for (let a = x; a < x + w - 6; a += 16) { wallOf(g, a, y - 10, 10, 12, 'stone', c); edgeBox(g, a, y - 10, 10, 12); } }; const bw = W - tw; wallOf(g, over + tw * 0.2, H - wall - 26, W - tw * 0.4, 40, 'stone', shade2(c, -0.14)); cren(over + tw * 0.3, H - wall - 26, W - tw * 0.6);
    wallOf(g, over + tw / 2, H - wall, bw, wall, 'stone', c); edgeBox(g, over + tw / 2, H - wall, bw, wall); cren(over + tw / 2, H - wall, bw); R(g, 'rgba(20,10,30,.2)', over + tw / 2, H - wall + 2, bw, 5); R(g, shade(c, -0.35), over + tw / 2, H - wall + 44, bw, 4); R(g, shade(c, 0.2), over + tw / 2, H - wall + 43, bw, 2);
    for (let x = over + tw + 14; x < over + W - tw - 20; x += 40) { if (Math.abs(x + 7 - mid) < 30) continue; windowAt(F, x, H - wall + 14, 14, 20, 'old', {}); windowAt(F, x, H - 56, 14, 22, 'old', {}); }
    if (o.door !== undefined) { const r = 27; for (let y = 0; y < 66; y++) { const q = y < r ? Math.sqrt(1 - ((r - y) / r) ** 2) : 1; R(g, '#1d1620', mid - (r + 5) * q, H - 70 + y, (r + 5) * 2 * q, 1); R(g, '#8a8880', mid - (r + 3) * q, H - 68 + y, (r + 3) * 2 * q, 1); } for (let y = 0; y < 60; y++) { const q = y < r ? Math.sqrt(1 - ((r - y) / r) ** 2) : 1; R(g, '#4a2f20', mid - r * q, H - 60 + y, r * 2 * q, 1); } for (let x = mid - 22; x < mid + 24; x += 9) R(g, '#33211a', x, H - 50, 1, 50); R(g, '#1d1620', mid - 1, H - 58, 2, 58); for (const y of [H - 40, H - 16]) R(g, '#33373d', mid - 25, y, 50, 4); }
    for (const x of [mid - 62, mid + 42]) if (x > over + tw && x < over + W - tw - 20) { R(g, '#33373d', x - 2, H - wall + 8, 24, 3); R(g, '#1d1620', x, H - wall + 11, 20, 46); R(g, o.roof, x + 1, H - wall + 11, 18, 44); R(g, '#e8c95a', x + 1, H - wall + 14, 18, 2); disc(g, '#e8c95a', x + 10, H - wall + 33, 6); disc(g, o.roof, x + 10, H - wall + 33, 3); for (let k = 0; k < 9; k++) g.clearRect(x + 10 - k, H - wall + 57 - k, 0, 0); }
    for (const x of [over - 6, over + W - tw + 6]) roundTower(F, x, H, tw, wall + 20, c, o.roof, cone); signAt(F, o, mid, H - 84); return done(F); },
  tower(o) { const F = frameOf(o, Math.max(o.d * T + 40, 250)), tw = Math.min(F.W - 8, 120); if (o.light) { lighthouse(F, tw); } else roundTower(F, F.over + (F.W - tw) / 2, F.H, tw, 160, o.wall || '#a9a79f', o.roof, 80); if (o.door !== undefined) doorAt(F, o, o.sci ? 'sci' : 'old'); signAt(F, o, F.over + F.W / 2, F.H - 62); return done(F); },
  modern(o) { // floors under a flat roof; o.face: grid · brick · plain · shop (the ground floor)
    const n = o.lv || 3, fh = 36, top = Math.round(o.d * T * 0.36 + 16), F = frameOf(o, Math.max(o.d * T + 20, top + n * fh + 30 + (o.tank ? 22 : 0)), 8), { g, W, over, H } = F, c = o.wall || '#cfd2d6', y0 = H - n * fh - 14, mid = o.door !== undefined ? over + o.door * T + 32 : over + W / 2;
    R(g, '#1d1620', over - 4, y0 - top, W + 8, top + 2); R(g, shade(c, 0.18), over - 3, y0 - top + 1, W + 6, top); R(g, shade(c, -0.28), over + 4, y0 - top + 8, W - 8, top - 14); R(g, shade(c, -0.4), over + 4, y0 - top + 8, W - 8, 4); for (let x = over + 8; x < over + W - 8; x += 24) R(g, shade(c, -0.34), x, y0 - top + 12, 1, top - 19);
    for (let x = over + 16, k = 0; x < over + W - 44; x += 74, k++) { const y = y0 - top + 10; block(g, x, y - 4, 30, 24, 12, '#b4bac0'); disc(g, '#4a515a', x + 15, y + 2, 7, 4); R(g, '#8b9199', x + 9, y + 2, 13, 1); if (k % 2 && o.tank) { block(g, x + 40, y - 22, 26, 38, 24, '#8a6a4a', { grain: 1 }); } }
    wallOf(g, over, y0, W, H - y0, o.face === 'brick' ? 'brick' : 'plain', c); R(g, 'rgba(20,10,30,.14)', over + W - 10, y0, 10, H - y0); R(g, shade(c, -0.35), over, y0, W, 2); edgeBox(g, over, y0, W, H - y0);
    for (let f = 1; f < n; f++) { const y = y0 + (f - 1) * fh + 8; if (o.face === 'grid') { for (let x = over + 6; x < over + W - 10; x += 20) windowAt(F, x, y, 16, 24, 'new', { plain: 1, dim: (x + f * 20) % 3 }); R(g, shade(c, 0.25), over + 1, y + 27, W - 2, 3); } else for (let b = 0; b < o.w; b++) { if (o.balc && (b % 2 || b === o.w - 1)) continue; windowAt(F, over + b * T + (o.balc ? 12 : 8), y, o.balc ? 36 : 16, 20, 'new', { sill: '#e6e8ea', dim: (b + f) % 2, cols: o.balc ? 18 : 0 }); if (o.balc) { R(g, '#1d1620', over + b * T + 6, y + 14, 50, 15); R(g, '#e8eaec', over + b * T + 7, y + 15, 48, 2); for (let x = over + b * T + 8; x < over + b * T + 54; x += 4) R(g, '#aeb4ba', x, y + 17, 1, 11); R(g, shade(c, -0.25), over + b * T + 6, y + 28, 50, 3); } } }
    const gy = H - 50; R(g, shade(c, -0.3), over, gy - 4, W, 4); if (o.open) openAt(F, o, H - 48, 46, '#dfe4e8'); else for (let b = 0; b < o.w; b++) { if (o.door !== undefined && b >= o.door && b <= o.door + 1) continue; if (o.face === 'shop' || o.glass) { windowAt(F, over + b * T + 4, H - 42, 24, 32, 'new', { plain: 1 }); if (!o.glass) { const k = (b * 7 + o.w) % 4; R(g, ['#c9473f', '#4f7fae', '#e8b64a', '#5aa256'][k], over + b * T + 8, H - 22, 7, 11); R(g, ['#f4ecd4', '#e8902f', '#8a5ab0', '#f08ab8'][k], over + b * T + 17, H - 26, 6, 15); } } else windowAt(F, over + b * T + 8, H - 38, 16, 20, 'new', { sill: '#e6e8ea' }); }
    R(g, shade(c, -0.45), over, H - 5, W, 5); if (o.door !== undefined) doorAt(F, o, 'new'); if (o.band) { R(g, '#1d1620', over, gy - 20, W, 18); R(g, o.band, over + 1, gy - 19, W - 2, 16); R(g, '#f4f6f7', over + 1, gy - 13, W - 2, 4); R(F.L, '#ffe9b0', over + 1, gy - 13, W - 2, 4); } if (o.awn) { if (o.face === 'shop') awning(g, over + 2, gy - 2, W - 4, o.awn); else awning(g, mid - 36, gy - 4, 72, o.awn); } if (o.clock) { disc(g, '#1d1620', mid, y0 + 10, 15); disc(g, '#f7f4ea', mid, y0 + 10, 13); R(g, '#1d1620', mid, y0 + 2, 1, 9); R(g, '#1d1620', mid, y0 + 10, 7, 1); } signAt(F, o, mid, o.clock ? y0 + 38 : gy - 12 - (o.band ? -1 : 6), '#f4f1ea'); return done(F); },
  hut(o) { // planks on posts, a roof of palm leaves
    const wall = 54, rh = Math.round(o.d * T * 0.52 + 30), F = frameOf(o, Math.max(o.d * T + 24, rh + wall + 16), 18), { g, W, over, H } = F, c = o.wall || '#c99a62', y0 = H - wall - 9; for (let x = over + 4; x < over + W; x += 46) { R(g, '#3a2519', x, H - 12, 8, 12); R(g, '#7a5236', x + 1, H - 12, 5, 11); } wallOf(g, over, y0, W, wall, 'board', c); R(g, 'rgba(20,10,30,.16)', over + W - 9, y0, 9, wall); edgeBox(g, over, y0, W, wall); R(g, '#3a2519', over - 6, H - 11, W + 12, 5); R(g, '#a87848', over - 5, H - 10, W + 10, 3);
    if (o.open) { openAt(F, o, H - 56, 50, '#b98a55'); } else { for (let b = 0; b < o.w - 1; b += 2) if (!(o.door !== undefined && b + 1 >= o.door && b <= o.door + 1)) windowAt(F, over + b * T + 22, y0 + 15, 20, 18, 'old', { shut: o.shut || '#3fa6a0', sill: '#e8d2a0' }); if (o.door !== undefined) doorAt(F, o, 'old', o.shut || '#3f8fa8'); } shadow(g, over, y0, W);
    g.drawImage(topRoof(W + over * 2, rh, W * 0.5, o.roof || '#c9a050', { kind: 'thatch' }), 0, y0 - rh + 10); if (o.board) for (const [x, k] of [[over + 6, '#e8607a'], [over + W - 20, '#4f9fd0']]) { disc(g, '#1d1620', x + 7, H - 30, 7, 28); disc(g, k, x + 7, H - 30, 6, 27); R(g, '#fff6d8', x + 6, H - 52, 2, 44); } signAt(F, o, over + W / 2, y0 - 5); return done(F); },
  adobe(o) { // clay with flat roofs, beams, cloth in the sun; a dome on what matters
    const up = o.floors === 2, wall = 62, top = Math.round(o.d * T * 0.4 + 14), dome = o.dome ? Math.round(Math.min(74, o.w * T * 0.17)) : 0, F = frameOf(o, Math.max(o.d * T + 24, top + wall + (up ? 48 : 0) + dome + 12), 8), { g, W, over, H } = F, c = o.wall || '#dcb27c', y0 = H - wall, mid = over + (o.door ?? o.w / 2 - 1) * T + 32;
    const box = (x, y, w, h, roof) => { R(g, '#3a2519', x - 1, y - roof - 1, w + 2, h + roof + 2); R(g, shade(c, 0.16), x, y - roof, w, roof); R(g, shade(c, -0.16), x + 7, y - roof + 7, w - 14, roof - 10); R(g, shade(c, -0.3), x + 7, y - roof + 7, w - 14, 4); wallOf(g, x, y, w, h, 'mud', c); R(g, shade(c, 0.24), x, y, w, 3); R(g, 'rgba(70,30,20,.16)', x + w - 10, y, 10, h); for (let a = x + 12; a < x + w - 8; a += 22) { R(g, '#3a2519', a, y + 9, 7, 7); R(g, '#8a5a34', a + 1, y + 10, 5, 5); R(g, 'rgba(70,30,20,.3)', a + 2, y + 16, 5, 7); } };
    box(over, y0, W, wall, top); if (up) { const w = W - 2 * T, y = y0 - top + 20 - 48; box(over + T, y, w, 56, 22); for (let x = over + T + 16; x < over + T + w - 20; x += 36) arch(F, x, y + 22, 13, 22); } if (dome) { const cy = up ? y0 - top + 20 - 48 - 18 : y0 - top + 8; for (let y = -dome; y < 8; y++) { const hw = y < 0 ? Math.sqrt(dome * dome - y * y) : dome; R(g, '#3a2519', mid - hw - 1, cy + y, hw * 2 + 2, 1); R(g, o.roof, mid - hw, cy + y, hw * 2, 1); R(g, shade(o.roof, 0.28), mid - hw * 0.66, cy + y, hw * 0.42, 1); R(g, shade(o.roof, -0.24), mid + hw * 0.42, cy + y, hw * 0.56, 1); } R(g, '#3a2519', mid - 2, cy - dome - 12, 4, 12); disc(g, '#e8c95a', mid, cy - dome - 12, 4); }
    for (let b = 0; b < o.w - 1; b += 2) { const x = over + b * T + 24; if (o.open || (o.door !== undefined && Math.abs(x + 7 - mid) < 40)) continue; arch(F, x, y0 + 24, 14, 20); } if (o.open) openAt(F, o, H - 46, 44); else if (o.door !== undefined) { const w = 32; for (let y = 0; y < 48; y++) { const q = y < 15 ? Math.sqrt(1 - ((15 - y) / 15) ** 2) : 1; R(g, '#3a2519', mid - (w / 2 + 4) * q, H - 50 + y, (w + 8) * q, 2); R(g, '#5a3320', mid - (w / 2) * q, H - 47 + y, w * q, 1); } for (let x = mid - 11; x < mid + 13; x += 7) R(g, '#3a2110', x, H - 36, 1, 36); R(g, '#e8c95a', mid + 8, H - 24, 3, 4); }
    if (o.awn) { const w = o.open ? W - 16 : 84; awning(g, mid - w / 2 < over ? over + 8 : o.open ? over + 8 : mid - w / 2, H - 62, w, o.awn, '#f0dfae'); } signAt(F, o, mid, y0 - (o.awn ? 13 : -6)); return done(F); },
  tent(o) { // canvas over poles; the large ones with a flag
    const big = o.w > 6, h = big ? 138 : 104, F = frameOf(o, Math.max(o.d * T + 18, h + (big ? 34 : 12)), 10), { g, W, over, H } = F, c = o.roof || '#d8c9a4', mid = over + W / 2; if (big) { R(g, '#3a2519', mid - 2, H - h - 30, 4, 40); R(g, '#1d1620', mid + 2, H - h - 30, 26, 15); R(g, o.flag || '#b0403a', mid + 2, H - h - 29, 25, 13); R(g, '#e8c95a', mid + 8, H - h - 24, 12, 3); }
    for (let y = 0; y < h; y++) { const t = y / h, hw = Math.min(W / 2 + 6, big ? (t < 0.55 ? (W / 2 + 6) * Math.pow(t / 0.55, 1.25) : W / 2 + 6) : (W / 2 + 6) * Math.pow(t, 0.92)), yy = H - h + y; if (hw < 1) continue; R(g, '#2b1a12', mid - hw - 1, yy, hw * 2 + 2, 1); const n = big ? 7 : 5; for (let k = 0; k < n; k++) { const q = (o.stripe && k % 2 ? o.stripe : c), a = mid - hw + (hw * 2 * k) / n; R(g, shade(q, (k < n / 2 ? 0.1 : -0.12) + (t > 0.55 && big ? -0.08 : 0) - Math.abs(k - (n - 1) / 2) * 0.03), a, yy, (hw * 2) / n + 1, 1); if (k) R(g, shade(c, -0.3), a, yy, 1, 1); } if (big && y === Math.round(h * 0.55)) { R(g, '#2b1a12', mid - hw, yy - 1, hw * 2, 2); } }
    if (big) for (let x = mid - W / 2 - 6, k = 0; x < mid + W / 2; x += 14, k++) { disc(g, '#2b1a12', x + 7, H - h * 0.45 + 4, 8, 7); disc(g, k % 2 ? o.stripe || shade2(c, -0.15) : shade2(c, 0.14), x + 7, H - h * 0.45 + 3, 7, 6); }
    const dh = 50; for (let y = 0; y < dh; y++) { const hw = 20 * Math.pow(y / dh, 0.7) + 2; R(g, '#2a1a14', mid - hw, H - dh + y, hw * 2, 1); R(F.L, '#ffc86e', mid - hw * 0.7, H - dh + y, hw * 1.4, 1); R(g, shade(c, 0.24), mid - hw - 5, H - dh + y, 6, 1); R(g, shade(c, -0.2), mid + hw, H - dh + y, 6, 1); if (y > 20) { R(g, '#f0d9a0', mid - 7, H - dh + y, y > 36 ? 15 : 0, 1); } } F.wins.push([mid, H - 20]);
    for (const s of [-1, 1]) { for (let k = 0; k < 16; k++) R(g, '#e8dcc0', mid + s * (W / 2 - 4 + k * 0.7), H - 20 + k, 1, 1); R(g, '#3a2519', mid + s * (W / 2 + 7) - 1, H - 6, 3, 6); } signAt(F, o, mid, H - 66); return done(F); },
  ruin(o) { // what is left of a stone house
    const wall = o.w > 8 ? 104 : 76, F = frameOf(o, Math.max(o.d * T + 16, wall + o.d * T * 0.45), 8), { g, W, over, H } = F, c = o.wall || '#a5a294', back = Math.round(o.d * T * 0.45), q = seeded(o.w * 31 + o.d + (o.door || 0) * 7), mid = over + (o.door ?? o.w / 2 - 1) * T + 32;
    const broken = (y, h, k, skipDoor) => { let t = h * (0.5 + q() * 0.4); for (let x = over; x < over + W; x += 8) { if (q() < 0.5) t += (q() - 0.5) * 30; t = Math.max(h * 0.28, Math.min(h, t)); if (Math.abs(x - over) < 20 || Math.abs(x - over - W) < 26) t = Math.max(t, h * 0.8); if (skipDoor && Math.abs(x + 4 - mid) < 44) t = h * 0.94; const hh = Math.round(t); wallOf(g, x, y - hh, 8, hh, 'stone', k); R(g, '#33312c', x, y - hh - 1, 8, 2); R(g, shade(k, 0.3), x, y - hh + 1, 8, 2); } }; broken(H - back, wall * 0.72, shade2(c, -0.3)); R(g, '#4a473d', over + 2, H - back, W - 4, back); for (let k = 0; k < o.w * 5; k++) { const x = over + 8 + q() * (W - 24), y = H - back + 4 + q() * (back - 26); R(g, q() > 0.5 ? '#6f6b5c' : '#5d7a44', x, y, 4 + q() * 8, 3 + q() * 4); } broken(H, wall * 0.9, c, true);
    for (let x = over + 22; x < over + W - 30; x += 58) if (Math.abs(x + 8 - mid) > 44) { for (let y = 0; y < 24; y++) { const a = y < 8 ? Math.sqrt(1 - ((8 - y) / 8) ** 2) : 1; R(g, '#2f2d28', x + 8 - 9 * a, H - 46 + y, 18 * a, 1); } } for (let y = 0; y < 54; y++) { const a = y < 21 ? Math.sqrt(1 - ((21 - y) / 21) ** 2) : 1; R(g, '#33312c', mid - 27 * a, H - 60 + y, 54 * a, 7); R(g, shade(c, 0.16), mid - 25 * a, H - 58 + y, 50 * a, 7); } for (let y = 0; y < 50; y++) { const a = y < 18 ? Math.sqrt(1 - ((18 - y) / 18) ** 2) : 1; R(g, '#17140f', mid - 19 * a, H - 50 + y, 38 * a, 1); R(F.L, '#e8a04a', mid - 8 * a, H - 50 + y, 0, 1); }
    for (let k = 0; k < o.w; k++) { const x = over + q() * W, h = 14 + q() * 34; for (let y = 0; y < h; y += 4) { disc(g, '#3f6a34', x + Math.sin(y * 0.3) * 4, H - wall * 0.5 + y - 10, 4, 3); disc(g, '#6a9a4c', x + Math.sin(y * 0.3) * 4 - 1, H - wall * 0.5 + y - 11, 2); } } signAt(F, o, mid, H - 74, '#a09a86'); return done(F); },
  barn(o) { // the red barn with its broken roof and crossed doors
    const wall = 66, rh = Math.round(o.d * T * 0.52 + 46), F = frameOf(o, Math.max(o.d * T + 24, rh + wall)), { g, W, over, H } = F, c = o.wall || '#a8443a', y0 = H - wall, mid = over + o.door * T + 32, r = o.roof || '#6b6f76'; wallOf(g, over, y0, W, wall, 'board', c); R(g, 'rgba(20,10,30,.16)', over + W - 9, y0, 9, wall); edgeBox(g, over, y0, W, wall); for (const x of [over, over + W - 6]) { R(g, '#1d1620', x, y0, 7, wall); R(g, '#f0ebe0', x + 1, y0, 5, wall - 1); }
    for (let b = 0; b < o.w - 1; b += 2) { const x = over + b * T + 23; if (Math.abs(x + 9 - mid) > 52) windowAt(F, x, y0 + 22, 18, 18, 'old', { sill: '#f0ebe0' }); } const dw = 74, dh = 54; R(g, '#1d1620', mid - dw / 2 - 2, H - dh - 2, dw + 4, dh + 2); for (const s of [0, 1]) { const x = mid - dw / 2 + s * (dw / 2), w = dw / 2 - 1; wallOf(g, x, H - dh, w, dh, 'board', shade2(c, -0.12)); for (const [a, b, i, j] of [[0, 0, w, 4], [0, dh - 4, w, 4], [0, 0, 4, dh], [w - 4, 0, 4, dh]]) R(g, '#f0ebe0', x + a, H - dh + b, i, j); for (let k = 0; k < dh; k++) { R(g, '#f0ebe0', x + 2 + ((w - 6) * k) / dh, H - dh + k, 4, 1); R(g, '#f0ebe0', x + 2 + ((w - 6) * (dh - k)) / dh, H - dh + k, 4, 1); } } shadow(g, over, y0, W);
    const up = Math.round(rh * 0.52); g.drawImage(topRoof(W + 30, rh - up + 6, W * 0.9, r, { kind: 'sheet' }), 0, y0 - (rh - up) + 4); g.drawImage(topRoof(Math.round(W * 0.92), up + 4, W * 0.74, shade2(r, 0.08), { kind: 'sheet' }), over + W * 0.04, y0 - rh + 3); const gw = 96, gh = 46, gv = gable(gw, gh, 'board', c, r, o); g.drawImage(gv, mid - gv.width / 2, y0 - gh + 2); R(g, '#1d1620', mid - 12, y0 - 22, 24, 22); R(g, '#3a2110', mid - 10, y0 - 20, 20, 20); R(g, '#e8c95a', mid - 9, y0 - 7, 18, 7); signAt(F, o, mid, y0 - 34); return done(F); },
  sci(o) { // a module of the colony: metal, light strips, a dome on the large ones
    const wall = o.w > 8 ? 84 : 62, top = Math.round(o.d * T * 0.42 + 16), dome = o.dome ? Math.min(76, o.w * T * 0.19) : 0, F = frameOf(o, Math.max(o.d * T + 20, wall + top + dome * 0.8 + 26), 8), { g, W, over, H } = F, c = o.wall || '#8f9bb0', n = o.roof || '#49c6d8', y0 = H - wall, mid = over + (o.door ?? o.w / 2 - 1) * T + 32; const nl = (x, y, w, h) => { R(g, n, x, y, w, h); R(g, shade(n, 0.6), x, y, w, Math.max(1, h >> 1)); R(F.L, n, x, y, w, h); };
    for (let y = 0; y < top; y++) { const q = Math.min(12, top - y > top - 12 ? 12 - y : 0); R(g, '#141a26', over - 2 + q, y0 - top + y, W + 4 - q * 2, 1); R(g, shade(c, 0.16 - y * 0.002), over + q, y0 - top + y, W - q * 2, 1); } R(g, shade(c, -0.25), over + 14, y0 - top + 9, W - 28, top - 16); for (let x = over + 22; x < over + W - 50; x += 66) { block(g, x, y0 - top + 6, 32, 22, 12, '#5d6a80'); nl(x + 5, y0 - top + 21, 22, 2); } if (dome) { const cy = y0 - top + 14; for (let y = -dome; y < 7; y++) { const hw = y < 0 ? Math.sqrt(dome * dome - y * y) : dome; R(g, '#141a26', mid - hw - 1, cy + y, hw * 2 + 2, 1); R(g, '#7fb8cc', mid - hw, cy + y, hw * 2, 1); R(g, '#c8f0fa', mid - hw * 0.66, cy + y, hw * 0.34, 1); R(g, '#4f88a4', mid + hw * 0.4, cy + y, hw * 0.58, 1); } for (const k of [-0.5, 0, 0.5]) for (let y = -dome; y < 7; y++) R(g, '#3a5a70', mid + k * 2 * Math.sqrt(Math.max(0, dome * dome - y * y)) * 0.5, cy + y, 1, 1); R(g, '#3a5a70', mid - dome * 0.86, cy - dome * 0.5, dome * 1.72, 1); }
    wallOf(g, over, y0, W, wall, 'metal', c); R(g, 'rgba(10,10,40,.2)', over + W - 10, y0, 10, wall); edgeBox(g, over, y0, W, wall, '#141a26'); nl(over + 2, y0 + 5, W - 4, 3); R(g, '#39445a', over, H - 12, W, 12); nl(over + 2, H - 13, W - 4, 2); for (let b = 0; b < o.w; b += 2) { const x = over + b * T + 10; if (o.open || Math.abs(x + 20 - mid) < 54 || x + 46 > over + W) continue; windowAt(F, x, y0 + 18, 42, 20, 'sci', { cols: 14, plain: 1 }); } if (o.open) openAt(F, o, H - 50, 48, '#6a7890'); else if (o.door !== undefined) { doorAt(F, o, 'sci'); nl(mid - 30, H - 54, 60, 3); } if (o.sign) { signAt(F, o, mid, y0 + (wall > 70 ? 20 : 2), '#dfe8f4'); } const ax = over + W - 22; R(g, '#141a26', ax, y0 - top - 20, 3, 30); disc(g, '#ff5a4a', ax + 1, y0 - top - 21, 3); return done(F); },
  watch(o) { // a lookout on four legs
    const F = frameOf(o, 236), { g, W, over, H } = F, w = Math.min(118, W - 8), x = over + (W - w) / 2, leg = (a, b) => { for (let y = 84; y < 236; y++) { const q = a + ((b - a) * (y - 84)) / 152; R(g, '#2b1a12', q - 5, y, 11, 1); R(g, '#8a5f42', q - 4, y, 9, 1); R(g, '#b08456', q - 4, y, 2, 1); } }; leg(x + 22, x + 8); leg(x + w - 22, x + w - 8); for (const [y, h] of [[104, 44], [156, 44]]) for (let k = 0; k < h; k++) for (const s of [0, 1]) { const a = x + 18 - ((y + k - 84) / 152) * 12, b = x + w - 18 + ((y + k - 84) / 152) * 12, t = s ? k / h : 1 - k / h; R(g, '#2b1a12', a + (b - a) * t - 3, y + k, 7, 2); R(g, '#7a5236', a + (b - a) * t - 2, y + k, 5, 2); } for (let y = 92; y < 232; y += 12) { R(g, '#2b1a12', over + W / 2 - 13, y, 26, 5); R(g, '#c99a62', over + W / 2 - 12, y + 1, 24, 3); } for (const k of [-13, 10]) { R(g, '#2b1a12', over + W / 2 + k, 86, 4, 150); R(g, '#a06d42', over + W / 2 + k + 1, 86, 2, 150); }
    R(g, '#2b1a12', x, 52, w, 36); wallOf(g, x + 1, 53, w - 2, 34, 'board', '#a87848'); R(g, '#2b1a12', x + 4, 28, w - 8, 26); R(g, '#4a3020', x + 6, 28, w - 12, 24); R(F.L, '#ffc86e', x + 20, 32, w - 40, 20); for (const k of [x + 4, x + w - 11, x + w / 2 - 3]) { R(g, '#2b1a12', k, 24, 8, 32); R(g, '#8a5f42', k + 1, 24, 6, 32); } g.drawImage(topRoof(w + 20, 34, 24, o.roof, { kind: 'thatch' }), x - 10, 0); F.wins.push([over + W / 2, 42]); signAt(F, o, over + W / 2, 70); return done(F); },
  silo(o) { const F = frameOf(o, 230), { g, W, over, H } = F, w = Math.min(104, W - 10), x = over + (W - w) / 2, c = '#c4c8cc'; if (o.mill) { for (let y = 0; y < 150; y++) { const hw = (w / 2) * (0.62 + 0.38 * (y / 150)); R(g, '#1d1620', over + W / 2 - hw - 1, H - 150 + y, hw * 2 + 2, 1); for (let a = -hw; a < hw; a += 1) { const t = tex('board', '#e6dcc8'); g.drawImage(t, Math.floor(a + 200) % 128, y % 128, 1, 1, over + W / 2 + a, H - 150 + y, 1, 1); } R(g, 'rgba(20,10,30,.14)', over + W / 2 + hw * 0.4, H - 150 + y, hw * 0.6, 1); } const r = topRoof(84, 42, 8, o.roof || '#8a4a3a'); g.drawImage(r, over + W / 2 - 42, H - 188); const cx = over + W / 2, cy = H - 142; for (let k = 0; k < 4; k++) { const a = 0.5 + (k * Math.PI) / 2; for (let q = 8; q < 72; q++) { const px = cx + Math.cos(a) * q, py = cy + Math.sin(a) * q; for (let j = 0; j < 15; j++) if (q > 18 && py + Math.cos(a) * j > 0) R(g, j === 14 || q % 9 === 0 ? '#7a5236' : '#f4ecd8', px - Math.sin(a) * j, py + Math.cos(a) * j, 2, 2); R(g, '#3a2519', px - 1, py - 1, 3, 3); } } disc(g, '#1d1620', cx, cy, 7); disc(g, '#8a5a34', cx, cy, 5); windowAt(F, cx - 8, H - 96, 16, 18, 'old', {}); }
    else { for (let y = 0; y < 180; y++) { const t = y < 38 ? Math.sqrt(1 - ((38 - y) / 38) ** 2) : 1, hw = (w / 2) * t; R(g, '#1d1620', over + W / 2 - hw - 1, H - 180 + y, hw * 2 + 2, 1); for (const [a, b, k] of [[-1, -0.6, -0.1], [-0.6, -0.2, 0.26], [-0.2, 0.4, 0.04], [0.4, 1, -0.24]]) R(g, shade(c, k + (y % 22 === 0 && y > 38 ? -0.25 : 0)), over + W / 2 + a * hw, H - 180 + y, (b - a) * hw + 1, 1); } } if (o.door !== undefined) doorAt(F, o); signAt(F, o, over + W / 2, H - 66); return done(F); },
};
function shade2(hex, k) { const q = mix(rgb(hex), k).map((v) => Math.max(0, Math.min(255, Math.round(v)))); return '#' + q.map((v) => v.toString(16).padStart(2, '0')).join(''); }
function arch(F, x, y, w, h) { for (let k = -2; k < h + 2; k++) { const q = k < w / 2 ? Math.sqrt(Math.max(0, 1 - ((w / 2 - k) / (w / 2 + 2)) ** 2)) : 1; R(F.g, '#3a2519', x + w / 2 - (w / 2 + 2) * q, y + k, (w + 4) * q, 1); } for (let k = 0; k < h; k++) { const q = k < w / 2 ? Math.sqrt(Math.max(0, 1 - ((w / 2 - k) / (w / 2)) ** 2)) : 1; R(F.g, '#efe2c0', x + w / 2 - (w / 2) * q, y + k, w * q, 1); R(F.L, '#ffd98a', x + w / 2 - (w / 2) * q, y + k, w * q, 1); } R(F.g, '#7a5236', x + w / 2, y + 2, 1, h - 2); R(F.g, '#7a5236', x, y + h * 0.55, w, 1); F.wins.push([x + w / 2, y + h / 2]); }
function roundTower(F, x, H, w, h, c, rc, cone) { const g = F.g, mid = x + w / 2, t = tex('stone', c); for (let a = 0; a < w; a++) { const k = (a - w / 2) / (w / 2), u = Math.floor((Math.asin(Math.max(-1, Math.min(1, k))) / Math.PI + 0.5) * w * 1.3) % 128; for (let y = 0; y < h; y += 128) g.drawImage(t, u, 0, 1, Math.min(128, h - y), x + a, H - h + y, 1, Math.min(128, h - y)); R(g, k > 0 ? `rgba(20,10,40,${0.42 * k})` : `rgba(255,250,230,${0.16 * (1 + k)})`, x + a, H - h, 1, h); } R(g, '#1d1620', x - 1, H - h, 1, h); R(g, '#1d1620', x + w, H - h, 1, h); R(g, '#1d1620', x - 5, H - h - 9, w + 10, 12); wallOf(g, x - 4, H - h - 8, w + 8, 10, 'stone', shade2(c, 0.08));
  for (let y = 0; y < cone; y++) { const hw = ((w / 2 + 9) * y) / cone, yy = H - h - 8 - cone + y; R(g, '#1d1620', mid - hw - 1, yy, hw * 2 + 2, 1); R(g, shade(rc, y % 9 === 0 ? -0.34 : 0.05), mid - hw, yy, hw * 2, 1); R(g, shade(rc, y % 9 === 0 ? -0.1 : 0.3), mid - hw * 0.7, yy, hw * 0.4, 1); R(g, shade(rc, -0.28), mid + hw * 0.45, yy, hw * 0.55, 1); } R(g, '#1d1620', mid - 1, H - h - cone - 24, 2, 20); R(g, '#1d1620', mid + 1, H - h - cone - 24, 17, 10); R(g, rc, mid + 1, H - h - cone - 23, 16, 8); windowAt(F, mid - 6, H - h + 22, 12, 20, 'old', {}); if (h > 120) windowAt(F, mid - 6, H - h + 68, 12, 20, 'old', {}); }
function lighthouse(F, tw) { const { g, H, over, W } = F, mid = over + W / 2; for (let y = 0; y < 168; y++) { const hw = (tw / 2) * (0.52 + 0.4 * (y / 168)), band = Math.floor(y / 28) % 2; R(g, '#1d1620', mid - hw - 1, H - 168 + y, hw * 2 + 2, 1); const c = band ? '#c9473f' : '#f4f1e8'; R(g, c, mid - hw, H - 168 + y, hw * 2, 1); R(g, shade(c, 0.2), mid - hw * 0.8, H - 168 + y, hw * 0.3, 1); R(g, shade(c, -0.2), mid + hw * 0.4, H - 168 + y, hw * 0.6, 1); } R(g, '#1d1620', mid - 42, H - 174, 84, 9); R(g, '#8b9199', mid - 41, H - 173, 82, 6); R(g, '#1d1620', mid - 25, H - 208, 50, 35); R(g, '#fff3c4', mid - 23, H - 206, 46, 32); R(F.L, '#ffe28a', mid - 23, H - 206, 46, 32); for (const x of [mid - 12, mid, mid + 12]) R(g, '#3a4048', x, H - 206, 2, 32); for (let y = 0; y < 24; y++) R(g, y < 2 ? '#1d1620' : '#a33a3a', mid - 29 * Math.sqrt(y / 24), H - 232 + y, 58 * Math.sqrt(y / 24), 1); R(g, '#1d1620', mid - 1, H - 244, 2, 14); F.wins.push([mid, H - 200]); windowAt(F, mid - 6, H - 112, 12, 16, 'old', {}); }

// ---- street furniture of the styles
const person3 = null;
const pole = (g, x, y, h, c = '#4a515a', w = 4) => { R(g, '#1d1620', x - 1, y, w + 2, h); R(g, c, x, y, w, h); R(g, shade(c, 0.35), x, y, 1, h); };
Object.assign(DRAW, {
  fountain: [3, 88, (g, W, H) => { disc(g, '#3a3833', 48, H - 22, 46, 21); disc(g, '#b4b0a4', 48, H - 24, 45, 20); disc(g, '#8b877c', 48, H - 24, 40, 17); disc(g, '#3f86a8', 48, H - 25, 37, 15); disc(g, '#7cc0da', 42, H - 29, 20, 6); R(g, '#3a3833', 42, H - 56, 12, 32); R(g, '#b4b0a4', 43, H - 56, 10, 30); disc(g, '#3a3833', 48, H - 56, 20, 8); disc(g, '#c8c4b8', 48, H - 58, 19, 7); disc(g, '#7cc0da', 48, H - 59, 15, 5); R(g, '#3a3833', 45, H - 78, 6, 20); R(g, '#c8c4b8', 46, H - 78, 4, 19); for (const s of [-1, 1]) for (let k = 0; k < 22; k++) { const x = 48 + s * (2 + k * 0.85), y = H - 84 + k * k * 0.055; R(g, '#d8f2fb', x, y, 2, 2); R(g, '#9fd8ec', 48 + s * (17 + k * 0.5), H - 54 + k * 1.3, 2, 2); } }, { s: [3, 2], act: 'Look into the fountain', name: 'Fountain' }],
  campfire: [2, 54, (g, W, H) => { for (let k = 0; k < 11; k++) { const a = (k / 11) * 6.283; disc(g, '#2f2d2b', 32 + Math.cos(a) * 24, H - 14 + Math.sin(a) * 10, 6, 5); disc(g, '#8a8376', 32 + Math.cos(a) * 24, H - 15 + Math.sin(a) * 10, 5, 4); } disc(g, '#241a14', 32, H - 14, 17, 7); for (const s of [-1, 1]) for (let k = -14; k < 15; k++) R(g, k % 5 ? '#6b4226' : '#3a2110', 32 + k, H - 15 + s * k * 0.3, 2, 4); for (const [c, w, h] of [['#d9473c', 13, 34], ['#f08a2c', 10, 27], ['#ffd45a', 6, 18], ['#fff6cc', 3, 9]]) for (let y = 0; y < h; y++) { const q = Math.sin((y / h) * Math.PI * 0.93) * w; R(g, c, 32 - q + Math.sin(y * 0.4) * 2, H - 14 - y, q * 2, 1); } }, { s: [2, 1], act: 'Sit down by the fire', name: 'Campfire', light: [32, 30, 170, [255, 160, 70]] }],
  street: [1, 112, (g, W, H) => { pole(g, 14, 12, H - 14, '#5d6670'); R(g, '#1d1620', 12, H - 7, 8, 7); R(g, '#1d1620', 3, 8, 24, 6); R(g, '#5d6670', 4, 9, 22, 4); R(g, '#1d1620', 2, 12, 11, 6); R(g, '#fff6d8', 3, 14, 9, 3); }, { s: [1, 1], light: [8, 20, 140, [255, 226, 170]] }],
  traffic: [1, 104, (g, W, H) => { pole(g, 14, 30, H - 32, '#4a515a'); R(g, '#1d1620', 12, H - 6, 8, 6); R(g, '#1d1620', 8, 2, 16, 36); R(g, '#33373d', 9, 3, 14, 34); for (const [y, c] of [[9, '#e0483c'], [20, '#6a5a20'], [31, '#2a5a3a']]) { disc(g, c, 16, y, 4); R(g, 'rgba(255,255,255,.5)', 14, y - 2, 2, 1); } }, { s: [1, 1] }],
  car: [3, 54, (g, W, H, v) => { const c = ['#c9473f', '#3f6fa5', '#e6e8ea', '#4a515a', '#e0b040', '#4f8a6a'][v % 6]; disc(g, 'rgba(10,6,20,.4)', 48, H - 4, 46, 5); R(g, '#1d1620', 2, H - 33, 92, 25); R(g, '#1d1620', 19, H - 52, 54, 22); R(g, c, 3, H - 31, 90, 21); R(g, shade(c, 0.28), 3, H - 31, 90, 3); R(g, shade(c, -0.24), 3, H - 15, 90, 5); R(g, shade(c, 0.1), 21, H - 50, 50, 20); R(g, shade(c, 0.35), 21, H - 50, 50, 2); R(g, '#8fc0d8', 24, H - 46, 20, 14); R(g, '#8fc0d8', 48, H - 46, 20, 14); R(g, '#d8f0fa', 26, H - 46, 5, 14); R(g, '#d8f0fa', 50, H - 46, 5, 14); R(g, '#fff2b0', 89, H - 27, 4, 7); R(g, '#e0483c', 3, H - 27, 3, 7); R(g, '#1d1620', 46, H - 30, 1, 19); R(g, '#e6e8ea', 38, H - 24, 6, 2); for (const x of [20, 74]) { disc(g, '#14161a', x, H - 9, 10, 9); disc(g, '#8b939c', x, H - 9, 5, 4); disc(g, '#dfe4e8', x, H - 9, 2, 2); } }, { s: [3, 1], act: 'Look at the car', name: 'Parked car' }],
  vend: [1, 72, (g, W, H, v) => { const c = ['#c9473f', '#3f6fa5'][v % 2]; block(g, 1, 0, 30, H, H - 8, c); R(g, '#e8f4fa', 4, 11, 18, 34); for (let k = 0; k < 9; k++) { const q = ['#e0483c', '#4fa05a', '#e0b040', '#4f7fae', '#8a5ab0'][(k * 2 + v) % 5]; R(g, q, 6 + (k % 3) * 5, 14 + Math.floor(k / 3) * 11, 4, 8); R(g, '#fff', 6 + (k % 3) * 5, 14 + Math.floor(k / 3) * 11, 1, 8); } R(g, '#14161a', 5, 51, 16, 8); R(g, '#dfe4e8', 24, 20, 5, 12); R(g, '#14161a', 25, 36, 3, 2); }, { s: [1, 1], act: 'Buy a drink from the machine', name: 'Vending machine', light: [13, 28, 70, [210, 235, 255]] }],
  hydrant: [1, 34, (g, W, H) => { R(g, '#1d1620', 9, 8, 14, H - 8); R(g, '#d9473c', 10, 9, 12, H - 11); R(g, '#f08a7a', 11, 9, 3, H - 11); disc(g, '#1d1620', 16, 8, 8, 6); disc(g, '#d9473c', 16, 8, 7, 5); R(g, '#1d1620', 4, 15, 24, 8); R(g, '#b8362c', 5, 16, 22, 6); R(g, '#1d1620', 7, H - 4, 18, 4); }, { s: [1, 1] }],
  bins: [1, 38, (g, W, H) => { for (const [x, c] of [[1, '#4f8a5a'], [16, '#4f7fae']]) { R(g, '#1d1620', x, 6, 15, H - 6); R(g, c, x + 1, 8, 13, H - 10); R(g, shade(c, 0.28), x + 1, 8, 3, H - 10); R(g, shade(c, -0.25), x, 5, 15, 5); R(g, '#f4f1e8', x + 5, 18, 6, 6); } }, { s: [1, 1] }],
  hedge: [2, 36, (g, W, H, v) => { R(g, '#16321e', 1, 8, W - 2, H - 9); R(g, '#33703a', 2, 9, W - 4, H - 12); const r = seeded(v + 3); for (let k = 0; k < 70; k++) disc(g, ['#275a30', '#3f8446', '#5da556'][k % 3], 4 + r() * (W - 8), 6 + r() * (H - 15), 3, 2); R(g, '#16321e', 2, H - 4, W - 4, 3); }, { s: [2, 1] }],
  planter: [2, 52, (g, W, H, v) => { block(g, 2, H - 24, W - 4, 24, 14, '#b9b5aa'); leaves(g, 20, H - 30, 14, PALS.green, v, 0.7); leaves(g, 44, H - 30, 14, v % 2 ? PALS.sakura : PALS.green, v + 3, 0.7); for (let k = 0; k < 7; k++) disc(g, ['#e8607a', '#f0c040', '#f4f1ea'][k % 3], 9 + k * 8, H - 24 - (k % 2) * 5, 2); }, { s: [2, 1] }],
  plane: [2, 118, (g, W, H, v) => { R(g, '#8d9088', 15, H - 7, 34, 7); R(g, '#4a3a2a', 17, H - 6, 30, 4); trunk(g, 32, H - 4, 50, 9); leaves(g, 32, 42, 29, PALS.green, 21 + v); }, { s: [1, 1] }],
  bike: [2, 40, (g, W, H, v) => { const c = ['#3f6fa5', '#c9473f', '#4f8a5a'][v % 3]; for (const x of [14, 48]) { disc(g, '#14161a', x, H - 13, 12); disc(g, '#8b939c', x, H - 13, 10); g.globalCompositeOperation = 'destination-out'; disc(g, '#000', x, H - 13, 8); g.globalCompositeOperation = 'source-over'; R(g, '#8b939c', x - 8, H - 13, 16, 1); R(g, '#8b939c', x, H - 21, 1, 16); } for (let k = 0; k < 18; k++) { R(g, c, 14 + k * 0.7, H - 13 - k, 3, 2); R(g, c, 26 + k, H - 30 + k * 0.1, 2, 3); R(g, c, 30 + k * 0.9, H - 13 - k, 3, 2); R(g, c, 14 + k, H - 13, 2, 2); } R(g, '#14161a', 20, H - 34, 12, 4); R(g, '#14161a', 42, H - 36, 11, 3); }, { s: [2, 1], act: 'Take the bicycle', name: 'Bicycle' }],
  busstop: [3, 92, (g, W, H) => { R(g, '#1d1620', 2, 8, W - 4, 9); R(g, '#3f6fa5', 3, 9, W - 6, 7); for (const x of [6, W - 10]) pole(g, x, 16, H - 17, '#8b9199'); R(g, 'rgba(190,225,240,.55)', 11, 20, W - 22, H - 46); R(g, 'rgba(255,255,255,.5)', 18, 22, 4, H - 50); block(g, 16, H - 26, W - 32, 18, 7, '#a8693a', { grain: 1 }); disc(g, '#1d1620', W - 16, 30, 9); disc(g, '#e0b040', W - 16, 30, 8); R(g, '#1d1620', W - 20, 27, 8, 6); }, { s: [3, 1], act: 'Wait for the bus', name: 'Bus stop' }],
  lane: [2, 32, (g, W, H) => { R(g, '#e8e6dc', 6, 14, 42, 4); }, { flat: 1 }], laneV: [2, 64, (g, W, H) => { R(g, '#e8e6dc', 30, 8, 4, 42); }, { flat: 1 }],
  zebra: [6, 32, (g, W, H) => { for (let x = 5; x < W - 8; x += 22) { R(g, '#e8e6dc', x, 2, 12, 28); R(g, 'rgba(80,80,90,.2)', x + 3, 9, 5, 4); } }, { flat: 1 }], zebraV: [1, 96, (g, W, H) => { for (let y = 4; y < H - 8; y += 20) R(g, '#e8e6dc', 2, y, 28, 11); }, { flat: 1 }],
  palm: [3, 136, (g, W, H, v) => { const s = v % 2 ? 1 : -1; for (let y = 0; y < 78; y++) { const x = 48 + s * Math.pow(y / 78, 2) * 15, w = 9 - y * 0.05; R(g, '#3a2519', x - w / 2 - 1, H - 3 - y, w + 2, 1); R(g, y % 8 < 2 ? '#6b4a2e' : '#a07a4c', x - w / 2, H - 3 - y, w, 1); R(g, '#c49c68', x - w / 2, H - 3 - y, 2, 1); } const cx = 48 + s * 15, cy = H - 82; for (const [a, l] of [[-2.9, 42], [-2.35, 42], [-1.75, 34], [-1.2, 36], [-0.65, 42], [-0.1, 42], [0.35, 32], [2.8, 32]]) for (let q = 0; q < l; q++) { const x = cx + Math.cos(a) * q, y = cy + Math.sin(a) * q * 0.8 + q * q * 0.018, w = Math.sin((q / l) * 3.0 + 0.1) * 8 + 2; R(g, '#173f2a', x - 1, y - w / 2 - 1, 3, w + 3); R(g, q % 4 ? '#3a8a46' : '#256234', x, y - w / 2, 2, w); R(g, '#7cc060', x, y - w / 2, 1, 2); } for (const [x, y] of [[-5, 3], [4, 5], [0, 7]]) { disc(g, '#3a2110', cx + x, cy + y, 4); disc(g, '#8a5a34', cx + x - 1, cy + y - 1, 2); } }, { s: [1, 1], act: 'Rest under the palm', name: 'Palm tree' }],
  cactus: [1, 72, (g, W, H, v) => { const q = (x, y, w, h) => { R(g, '#173f2a', x - 1, y - 1, w + 2, h + 2); R(g, '#3f8a50', x, y, w, h); R(g, '#6ab86a', x + 1, y, 2, h); R(g, '#2a6238', x + w - 2, y, 2, h); for (let k = y + 4; k < y + h; k += 7) R(g, '#e8f0c8', x + 4, k, 1, 2); }; q(11, 8, 11, H - 10); q(2, 24, 7, 18); q(2, 36, 12, 7); if (v % 2) { q(24, 16, 6, 18); q(19, 28, 11, 7); } disc(g, '#f08ab8', 16, 7, 4, 3); }, { s: [1, 1] }],
  deadtree: [3, 124, (g, W, H, v) => { const arm = (x, y, a, l, w) => { for (let k = 0; k < l; k++) { const q = a + Math.sin(k * 0.12 + v) * 0.25, px = x + Math.cos(q) * k, py = y + Math.sin(q) * k, ww = Math.max(1, w * (1 - k / l)); R(g, '#1f1712', px - ww / 2 - 1, py, ww + 2, 2); R(g, '#6a5a4c', px - ww / 2, py, ww, 2); R(g, '#8f7e6c', px - ww / 2, py, 1, 2); } }; for (let y = 0; y < 52; y++) { const w = 11 + Math.pow(1 - y / 52, 3) * 14; const q = H - 3 - y; R(g, '#1f1712', 48 - w / 2 - 1, q, w + 2, 1); R(g, '#6a5a4c', 48 - w / 2, q, w, 1); R(g, '#8f7e6c', 48 - w / 2, q, 3, 1); R(g, '#4a3e34', 48 + w / 2 - 3, q, 3, 1); } arm(48, H - 48, -1.5, 62, 10); arm(48, H - 54, -2.3, 42, 7); arm(48, H - 62, -0.75, 46, 7); arm(40, H - 80, -2.0, 26, 4); arm(62, H - 84, -1.1, 26, 4); }, { s: [1, 1] }],
  snowpine: [2, 124, (g, W, H, v) => { trunk(g, 32, H - 2, 26, 10); for (let k = 0; k < 5; k++) { const y = 98 - k * 20, w = 29 - k * 4.6; for (let j = 0; j < 27; j++) { const e = (w * j) / 27, sn = j < 15 + Math.sin(j + k * 3) * 2; R(g, '#12322a', 32 - e - 1, y - 27 + j, e * 2 + 3, 1); R(g, sn ? '#e8f1f8' : j > 22 ? '#1d4a48' : '#2f6a5a', 32 - e, y - 27 + j, e * 2 + 1, 1); if (sn) R(g, '#b9cfe2', 32 + e * 0.35, y - 27 + j, e * 0.65, 1); } for (let j = -w; j < w; j += 6) R(g, '#12322a', 32 + j, y - 1, 3, 3); } }, { s: [1, 1] }],
  snowman: [1, 54, (g, W, H) => { disc(g, '#8fa8c4', 16, H - 12, 14, 12); disc(g, '#f4f8fb', 16, H - 13, 13, 11); disc(g, '#8fa8c4', 16, 24, 10); disc(g, '#f4f8fb', 16, 23, 9); R(g, '#1d1620', 12, 20, 2, 3); R(g, '#1d1620', 19, 20, 2, 3); R(g, '#e8902f', 15, 24, 7, 2); R(g, '#c9473f', 7, 31, 18, 4); R(g, '#a8362e', 20, 33, 4, 10); R(g, '#1d1620', 8, 12, 16, 3); R(g, '#1d1620', 11, 2, 10, 11); R(g, '#c9473f', 11, 9, 10, 2); }, { s: [1, 1], act: 'Look at the snowman', name: 'Snowman' }],
  drift: [2, 22, (g, W, H, v) => { disc(g, '#a9c2da', 32, H - 7, 29, 7); disc(g, '#f6fafd', 30, H - 9, 27, 7); disc(g, '#ffffff', 22, H - 11, 13, 4); }, { flat: 1 }],
  parasol: [2, 92, (g, W, H, v) => { const c = ['#e8607a', '#4f9fd0', '#f0b040'][v % 3]; R(g, '#1d1620', 30, 30, 5, H - 34); R(g, '#f4f1e8', 31, 30, 3, H - 35); for (let y = 0; y < 30; y++) { const hw = 31 * Math.sqrt(1 - ((30 - y) / 30) ** 2); R(g, '#1d1620', 32 - hw - 1, 4 + y, hw * 2 + 2, 1); for (let k = 0; k < 6; k++) R(g, k % 2 ? '#f8f4ea' : c, 32 - hw + (k * hw) / 3, 4 + y, hw / 3 + 1, 1); } R(g, '#1d1620', 30, 0, 4, 5); R(g, '#1d1620', 3, H - 13, 58, 12); R(g, v % 2 ? '#f0c040' : '#7cc0da', 4, H - 12, 56, 9); for (let x = 8; x < 58; x += 10) R(g, '#f8f4ea', x, H - 12, 4, 9); }, { s: [2, 1], act: 'Lie down in the shade', name: 'Parasol' }],
  boards: [2, 78, (g, W, H) => { R(g, '#1d1620', 2, H - 22, 60, 5); R(g, '#a87848', 3, H - 21, 58, 3); for (const [x, c] of [[13, '#e8607a'], [32, '#4f9fd0'], [51, '#f0b040']]) { disc(g, '#1d1620', x, 38, 8, 37); disc(g, c, x, 38, 7, 36); R(g, '#fff6d8', x - 1, 6, 2, 62); R(g, shade(c, 0.3), x - 5, 20, 2, 34); } for (const x of [3, 57]) R(g, '#3a2519', x, H - 26, 4, 26); }, { s: [2, 1], act: 'Pick a surfboard', name: 'Surfboards' }],
  shell: [1, 20, (g, W, H, v) => { if (v % 3 === 0) { for (let k = 0; k < 5; k++) { const a = -1.57 + (k * 6.283) / 5; for (let q = 0; q < 8; q++) R(g, '#e8804a', 15 + Math.cos(a) * q, 10 + Math.sin(a) * q, 3, 3); } R(g, '#f8c08a', 15, 10, 2, 2); } else { disc(g, '#b98a78', 16, 12, 6, 5); disc(g, '#f8e4d8', 16, 11, 5, 4); for (const x of [13, 16, 19]) R(g, '#d8a898', x, 8, 1, 6); } }, { flat: 1 }],
  boat: [5, 96, (g, W, H, v) => { const c = ['#3f6fa5', '#c9473f', '#4f8a5a'][v % 3]; disc(g, 'rgba(10,20,50,.35)', 80, H - 8, 74, 8); pole(g, 78, 2, H - 34, '#8a5f42', 5); for (let y = 0; y < 50; y++) { R(g, '#1d1620', 84, 6 + y, y * 0.95 + 3, 1); R(g, y % 12 === 0 ? '#d8cfb8' : '#f4ecd8', 85, 6 + y, y * 0.95, 1); } for (let y = 0; y < 30; y++) { const q = 74 - Math.pow(y / 30, 2) * 22; R(g, '#1d1620', 80 - q - 1, H - 36 + y, q * 2 + 2, 1); R(g, y < 5 ? '#f4ecd8' : y < 9 ? shade(c, 0.25) : c, 80 - q, H - 36 + y, q * 2, 1); R(g, shade(y < 5 ? '#f4ecd8' : c, -0.25), 80 + q * 0.5, H - 36 + y, q * 0.5, 1); } R(g, '#5b3a26', 16, H - 38, 128, 4); }, { s: [5, 1], act: 'Go aboard the boat', name: 'Boat', wet: 1 }],
  nets: [2, 64, (g, W, H) => { for (const x of [3, 56]) { R(g, '#2b1a12', x, 4, 6, H - 4); R(g, '#8a5f42', x + 1, 5, 4, H - 6); } R(g, '#8a5f42', 4, 8, 56, 4); for (let x = 8; x < 56; x += 6) for (let y = 12; y < 46; y += 1) R(g, (x + y) % 6 === 0 || (x - y) % 6 === 0 ? '#c8b890' : 'rgba(0,0,0,0)', x + (y % 6), y, 1, 1); for (let x = 9; x < 56; x += 9) disc(g, '#e8902f', x, 46 + (x % 2) * 3, 3); }, { s: [2, 1], act: 'Mend the nets', name: 'Fishing nets' }],
  anchor: [2, 56, (g, W, H) => { R(g, '#1d1620', 28, 10, 8, 38); R(g, '#5d6670', 29, 11, 5, 36); disc(g, '#1d1620', 32, 7, 7); disc(g, '#5d6670', 32, 7, 5); disc(g, '#a9a79f', 32, 7, 2); R(g, '#1d1620', 18, 16, 28, 6); R(g, '#5d6670', 19, 17, 26, 3); for (let a = 0.25; a < 2.9; a += 0.03) { R(g, '#1d1620', 32 + Math.cos(a) * 23 - 3, 28 + Math.sin(a) * 21 - 2, 7, 7); } for (let a = 0.25; a < 2.9; a += 0.03) R(g, '#5d6670', 32 + Math.cos(a) * 23 - 1, 28 + Math.sin(a) * 21 - 1, 4, 4); }, { s: [2, 1] }],
  hay2: [2, 50, (g, W, H) => { disc(g, 'rgba(20,10,10,.3)', 32, H - 4, 29, 5); R(g, '#7a5a1c', 4, 8, 56, H - 12); R(g, '#d9b04a', 5, 9, 54, H - 14); disc(g, '#7a5a1c', 14, H / 2 + 1, 13, 20); disc(g, '#e8c860', 14, H / 2 + 1, 12, 19); for (let r = 16; r > 2; r -= 4) { disc(g, '#b8902f', 14, H / 2 + 1, r * 0.62, r); disc(g, '#e8c860', 14, H / 2 + 1, r * 0.62 - 1, r - 1); } for (let k = 0; k < 30; k++) R(g, k % 2 ? '#f2dc8a' : '#b8902f', 28 + ((k * 37) % 30), 11 + ((k * 23) % 32), 5, 1); for (const x of [34, 50]) R(g, '#a07a28', x, 9, 1, H - 14); }, { s: [2, 1], act: 'Sit on the hay', name: 'Hay bale' }],
  scarecrow: [2, 82, (g, W, H) => { R(g, '#5b3a26', 30, 20, 5, H - 20); R(g, '#5b3a26', 6, 36, 52, 5); R(g, '#1d1620', 16, 32, 33, 30); R(g, '#3f6fa5', 17, 33, 31, 28); R(g, '#c9473f', 17, 42, 31, 3); R(g, '#c9473f', 30, 33, 3, 28); R(g, '#3f6fa5', 5, 33, 13, 10); R(g, '#3f6fa5', 47, 33, 13, 10); for (const x of [2, 60]) for (let k = 0; k < 4; k++) R(g, '#e8c860', x, 34 + k * 3, 5, 1); disc(g, '#1d1620', 32, 23, 10); disc(g, '#e8d2a0', 32, 23, 9); R(g, '#1d1620', 27, 21, 3, 3); R(g, '#1d1620', 35, 21, 3, 3); R(g, '#1d1620', 28, 28, 9, 1); R(g, '#7a5a1c', 15, 14, 34, 4); R(g, '#d9b55a', 16, 14, 32, 2); R(g, '#7a5a1c', 23, 3, 18, 12); R(g, '#d9b55a', 24, 4, 16, 11); R(g, '#c9473f', 24, 11, 16, 3); }, { s: [1, 1], act: 'Straighten the scarecrow', name: 'Scarecrow' }],
  column: [1, 104, (g, W, H, v) => { const top = v % 3 ? 30 + (v % 5) * 9 : 0, c = '#b9b5a4'; R(g, '#33312c', 3, H - 12, 26, 12); R(g, c, 4, H - 11, 24, 9); R(g, shade(c, 0.25), 4, H - 11, 24, 2); R(g, '#33312c', 7, top + 6, 18, H - top - 16); R(g, c, 8, top + 6, 16, H - top - 17); for (const x of [10, 14, 18]) R(g, shade(c, -0.22), x, top + 6, 1, H - top - 17); R(g, shade(c, 0.25), 8, top + 6, 2, H - top - 17); R(g, shade(c, -0.25), 21, top + 6, 3, H - top - 17); if (!top) { R(g, '#33312c', 2, 0, 28, 9); R(g, c, 3, 1, 26, 6); R(g, shade(c, 0.3), 3, 1, 26, 2); } else for (let x = 7; x < 25; x += 3) R(g, '#33312c', x, top + 2 + ((x * 7 + v) % 5), 3, 6); for (let y = 0; y < 30; y += 4) disc(g, '#5d8a4c', 9 + Math.sin(y + v) * 3, H - 14 - y, 3, 2); }, { s: [1, 1], act: 'Look at the old column', name: 'Column' }],
  statue: [2, 116, (g, W, H) => { block(g, 6, H - 32, 52, 32, 15, '#a9a594'); R(g, '#8a8676', 18, H - 14, 28, 7); const c = '#9a9788', k = (x, y, w, h) => { R(g, '#33312c', x - 1, y - 1, w + 2, h + 2); R(g, c, x, y, w, h); R(g, shade(c, 0.28), x, y, 3, h); R(g, shade(c, -0.25), x + w - 3, y, 3, h); }; k(22, 34, 20, 54); k(16, 38, 7, 28); k(41, 38, 7, 28); disc(g, '#33312c', 32, 23, 11, 12); disc(g, c, 32, 23, 10, 11); disc(g, shade(c, 0.28), 28, 19, 4, 5); R(g, '#33312c', 46, 14, 4, 74); R(g, '#8a8676', 47, 15, 2, 72); R(g, '#33312c', 43, 8, 10, 12); disc(g, '#5d8a4c', 24, 80, 5, 3); disc(g, '#5d8a4c', 20, 42, 4, 3); }, { s: [2, 1], act: 'Look at the statue', name: 'Statue' }],
  flagpole: [1, 150, (g, W, H, v) => { const c = ['#a33a3a', '#3f5fb0', '#4f8a5a'][v % 3]; R(g, '#1d1620', 8, H - 10, 16, 10); R(g, '#a9a79f', 9, H - 9, 14, 7); pole(g, 14, 4, H - 12, '#c8c4b8', 3); disc(g, '#e8c95a', 15, 4, 4); for (let x = 0; x < 15; x++) { const y = 10 + Math.sin(x * 0.45) * 2; R(g, '#1d1620', 17 + x, y - 1, 1, 24); R(g, x > 4 && x < 10 ? '#f4ecd4' : c, 17 + x, y, 1, 22); } }, { s: [1, 1] }],
  banner2: [1, 96, (g, W, H, v) => { const c = ['#a33a3a', '#3f5fb0'][v % 2]; pole(g, 14, 4, H - 6, '#6b4630', 4); R(g, '#1d1620', 4, 8, 25, 4); R(g, '#6b4630', 5, 9, 23, 2); for (let y = 0; y < 48; y++) { const k = y > 38 ? (y - 38) : 0; R(g, '#1d1620', 5 + k, 12 + y, 23 - k * 2, 1); R(g, c, 6 + k, 12 + y, 21 - k * 2, 1); } R(g, '#e8c95a', 6, 15, 21, 2); disc(g, '#e8c95a', 16, 32, 6); disc(g, c, 16, 32, 3); }, { s: [1, 1] }],
  torchpost: [1, 78, (g, W, H) => { pole(g, 13, 24, H - 25, '#6b4630', 5); R(g, '#1d1620', 9, 20, 14, 8); R(g, '#5d6670', 10, 21, 12, 5); for (const [c, w, h] of [['#e0602c', 7, 20], ['#f8a83a', 5, 14], ['#fff0a8', 2, 8]]) for (let y = 0; y < h; y++) { const q = Math.sin((y / h) * 2.9) * w; R(g, c, 16 - q, 21 - y, q * 2, 1); } }, { s: [1, 1], light: [16, 14, 125, [255, 170, 80]] }],
  lantern3: [1, 88, (g, W, H) => { pole(g, 14, 20, H - 22, '#33373d', 4); R(g, '#1d1620', 11, H - 6, 10, 6); R(g, '#1d1620', 8, 4, 16, 22); R(g, '#ffe9b0', 10, 8, 12, 14); R(g, '#fff8e0', 11, 9, 3, 12); R(g, '#1d1620', 15, 7, 2, 16); R(g, '#1d1620', 6, 4, 20, 4); R(g, '#1d1620', 12, 0, 8, 5); }, { s: [1, 1], light: [16, 16, 130, [255, 205, 130]] }],
  logs: [2, 42, (g, W, H) => { for (const [x, y] of [[11, H - 9], [30, H - 9], [49, H - 9], [20, H - 24], [39, H - 24]]) { disc(g, '#2b1a12', x, y, 10, 9); disc(g, '#8a5f42', x, y, 9, 8); disc(g, '#d9b48a', x, y, 7, 6); disc(g, '#b98a5a', x, y, 4, 3); disc(g, '#d9b48a', x, y, 2, 2); } }, { s: [2, 1], act: 'Take some firewood', name: 'Firewood' }],
  racktrain: [2, 62, (g, W, H) => { for (const x of [4, 55]) { R(g, '#2b1a12', x, 14, 6, H - 14); R(g, '#7a5236', x + 1, 15, 4, H - 16); } R(g, '#7a5236', 5, 24, 54, 4); R(g, '#7a5236', 5, H - 16, 54, 4); for (const [x, c] of [[13, '#c8cfd6'], [25, '#c8cfd6'], [37, '#8a5f42'], [48, '#c8cfd6']]) { R(g, '#1d1620', x - 1, 4, 5, H - 10); R(g, c, x, 5, 3, H - 24); R(g, '#5b3a26', x, H - 20, 3, 13); R(g, '#e8c95a', x - 3, H - 22, 9, 2); } }, { s: [2, 1], act: 'Take a weapon from the rack', name: 'Weapon rack' }],
  hoop: [2, 112, (g, W, H) => { pole(g, 30, 30, H - 32, '#5d6670', 5); R(g, '#1d1620', 8, 2, 48, 36); R(g, '#f4f6f7', 9, 3, 46, 34); R(g, '#e0602c', 22, 14, 20, 16); R(g, '#f4f6f7', 24, 16, 16, 12); R(g, '#e0602c', 20, 35, 24, 3); for (let y = 0; y < 15; y++) for (let x = 22; x < 42; x += 4) R(g, '#f4f6f7', x + ((y % 4) >> 1) + (x < 32 ? y * 0.2 : -y * 0.2), 38 + y, 1, 1); }, { s: [1, 1], act: 'Shoot some hoops', name: 'Basketball hoop' }],
  goal: [4, 76, (g, W, H) => { R(g, 'rgba(240,244,248,.16)', 6, 8, W - 12, H - 10); for (let x = 6; x < W - 6; x += 7) R(g, 'rgba(240,244,248,.6)', x, 8, 1, H - 10); for (let y = 10; y < H - 4; y += 7) R(g, 'rgba(240,244,248,.6)', 6, y, W - 12, 1); R(g, '#1d1620', 1, 3, W - 2, 7); R(g, '#ffffff', 2, 4, W - 4, 4); for (const x of [1, W - 7]) { R(g, '#1d1620', x, 4, 6, H - 4); R(g, '#ffffff', x + 1, 5, 4, H - 6); } }, { s: [4, 1], act: 'Kick a ball at the goal', name: 'Goal' }],
  antenna: [2, 124, (g, W, H) => { block(g, 12, H - 24, 40, 24, 14, '#6a7890'); pole(g, 30, 30, H - 52, '#8f9bb0', 4); for (let a = -2.7; a < -0.2; a += 0.02) for (let r = 0; r < 24; r += 2) R(g, r > 20 ? '#141a26' : '#c8d4e4', 32 + Math.cos(a - 0.5) * r, 30 + Math.sin(a - 0.5) * r * 0.8, 2, 2); pole(g, 40, 6, 22, '#8f9bb0', 2); disc(g, '#ff5a4a', 41, 6, 4); disc(g, '#ffc0b0', 40, 5, 1); }, { s: [2, 1], act: 'Listen to the antenna', name: 'Antenna', light: [41, 6, 50, [255, 90, 70]] }],
  neonpost: [1, 88, (g, W, H, v) => { const c = ['#49e0f0', '#f05ac8'][v % 2]; R(g, '#141a26', 11, 4, 10, H - 4); R(g, '#5d6a80', 12, 5, 8, H - 6); R(g, c, 14, 8, 4, H - 22); R(g, '#f0feff', 15, 8, 2, H - 22); R(g, '#141a26', 7, H - 8, 18, 8); R(g, '#39445a', 8, H - 7, 16, 5); }, { s: [1, 1], light: [16, 40, 130, [110, 220, 255]] }],
  solar: [3, 62, (g, W, H) => { pole(g, 46, 34, H - 36, '#5d6a80', 5); for (let y = 0; y < 38; y++) { const o = Math.floor((38 - y) * 0.35); R(g, '#141a26', 2 + o, 3 + y, W - 16, 1); R(g, y % 12 === 0 ? '#c8d4e4' : '#2f5fa8', 4 + o, 3 + y, W - 20, 1); R(g, '#6aa0e0', 8 + o + y * 0.3, 3 + y, 8, 1); for (let x = 16; x < W - 20; x += 15) R(g, '#c8d4e4', x + o, 3 + y, 1, 1); } }, { s: [3, 1] }],
  pod: [3, 88, (g, W, H, v) => { const cy = H - 26; for (let y = -44; y < 0; y++) { const hw = Math.sqrt(44 * 44 - y * y); R(g, '#141a26', 48 - hw - 1, cy + y, hw * 2 + 2, 1); R(g, '#3f7a8c', 48 - hw, cy + y, hw * 2, 1); } leaves(g, 36, cy - 14, 13, PALS.green, v, 0.9); leaves(g, 60, cy - 17, 15, PALS.deep, v + 2, 0.9); R(g, '#4a3a2a', 10, cy - 5, 76, 6); for (let y = -44; y < 0; y++) { const hw = Math.sqrt(44 * 44 - y * y); R(g, 'rgba(200,245,255,.5)', 48 - hw * 0.75, cy + y, hw * 0.26, 1); } for (const x of [26, 48, 70]) R(g, 'rgba(200,230,245,.4)', x, cy - 38, 1, 38); R(g, '#141a26', 2, cy, W - 4, 20); R(g, '#8f9bb0', 3, cy + 1, W - 6, 17); R(g, '#49e0a0', 8, cy + 8, W - 16, 3); }, { s: [3, 1], act: 'Look at the plants in the dome', name: 'Plant dome', light: [48, 62, 90, [110, 255, 190]] }],
  crate3: [1, 44, (g, W, H, v) => { const c = ['#5d6a80', '#c98a3a'][v % 2]; block(g, 1, 2, 30, H - 2, H - 16, c); R(g, '#49e0f0', 6, H - 20, 20, 2); R(g, '#141a26', 10, H - 14, 12, 6); }, { s: [1, 1], act: 'Open the crate', name: 'Supply crate' }],
  rubble2: [1, 30, (g, W, H, v) => KINDS.rubble.draw(g, W, 28), { s: [1, 1] }], cart: [3, 62, (g, W, H) => { R(g, '#2b1a12', 4, 16, 72, 24); R(g, '#a06d42', 5, 17, 70, 22); for (let x = 8; x < 74; x += 11) R(g, '#7a5236', x, 17, 1, 22); disc(g, '#d9b04a', 24, 16, 18, 9); disc(g, '#e8c860', 50, 14, 20, 10); R(g, '#2b1a12', 74, 32, 20, 4); for (const x of [20, 58]) { disc(g, '#2b1a12', x, H - 15, 15); disc(g, '#8a5f42', x, H - 15, 13); disc(g, '#3a2519', x, H - 15, 9); for (let a = 0; a < 6; a++) for (let q = 0; q < 12; q++) R(g, '#a06d42', x + Math.cos(a * 1.047) * q, H - 15 + Math.sin(a * 1.047) * q, 2, 2); disc(g, '#2b1a12', x, H - 15, 3); } }, { s: [3, 1], act: 'Look at the cart', name: 'Cart' }],
});
// gates: ten blocks wide, legs at either side
const G0 = { legs: [[0.5, 1.2], [8.3, 1.2]] };
const posts = (g, W, H, top, draw) => { for (const x of [18, W - 50]) draw(x, top, 32, H - top); };
Object.assign(DRAW, {
  gate_wood: [10, 150, (g, W, H) => { posts(g, W, H, 30, (x, y, w, h) => { R(g, '#2b1a12', x + 6, y, 20, h); R(g, '#8a5f42', x + 7, y, 18, h - 1); R(g, '#b08456', x + 7, y, 4, h - 1); block(g, x, H - 14, 32, 14, 8, '#8d9088'); }); R(g, '#2b1a12', 10, 34, W - 20, 14); R(g, '#a06d42', 11, 35, W - 22, 11); R(g, '#c99a62', 11, 35, W - 22, 3); R(g, '#2b1a12', W / 2 - 56, 50, 112, 34); R(g, '#c99a62', W / 2 - 54, 52, 108, 30); R(g, '#e0b882', W / 2 - 54, 52, 108, 3); for (const [y, w] of [[60, 70], [68, 84], [75, 60]]) R(g, '#5b3a1c', W / 2 - w / 2, y, w, 3); for (const x of [26, W - 42]) { leaves(g, x + 8, 30, 15, PALS.green, x, 0.7); disc(g, '#e8607a', x, 26, 3); disc(g, '#f0c040', x + 14, 30, 3); } }, G0],
  gate_stone: [10, 226, (g, W, H) => { posts(g, W, H, 50, (x, y, w, h) => { const q = { g, L: canvas(2, 2).getContext('2d'), wins: [] }; for (let a = -12; a < 44; a++) { const k = Math.abs(a - 16) / 28, t = tex('stone', '#a9a79f'); g.drawImage(t, (a + 40) % 128, 0, 1, Math.min(128, h), x + a, y, 1, Math.min(128, h)); g.drawImage(t, (a + 40) % 128, 0, 1, Math.max(1, h - 128), x + a, y + 128, 1, Math.max(1, h - 128)); R(g, a > 16 ? `rgba(20,10,40,${0.4 * k})` : `rgba(255,250,230,${0.14 * k})`, x + a, y, 1, h); } edgeBox(g, x - 13, y, 58, h); for (let a = x - 15; a < x + 44; a += 15) { wallOf(g, a, y - 11, 10, 13, 'stone', '#a9a79f'); edgeBox(g, a, y - 11, 10, 13); } R(g, '#1d1620', x + 12, y + 40, 8, 24); }); wallOf(g, 62, 74, W - 124, 46, 'stone', '#9a988f'); edgeBox(g, 62, 74, W - 124, 46); for (let a = 64; a < W - 70; a += 16) { wallOf(g, a, 64, 10, 12, 'stone', '#a9a79f'); edgeBox(g, a, 64, 10, 12); } for (let x = 62; x < W - 62; x++) { const e = (x - W / 2) / ((W - 124) / 2), y = 120 + e * e * 30; R(g, '#9a988f', x, 118, 1, y - 118); R(g, '#1d1620', x, y, 1, 2); } for (let x = 70; x < W - 68; x += 14) { const e = (x - W / 2) / ((W - 124) / 2); R(g, '#33373d', x, 120 + e * e * 30, 3, 14 - e * e * 8); } R(g, '#1d1620', W / 2 - 14, 78, 28, 36); R(g, '#a33a3a', W / 2 - 13, 79, 26, 34); disc(g, '#e8c95a', W / 2, 95, 8); disc(g, '#a33a3a', W / 2, 95, 4); }, G0],
  gate_adobe: [10, 190, (g, W, H) => { const c = '#dcb27c'; posts(g, W, H, 40, (x, y, w, h) => { R(g, '#3a2519', x - 11, y - 1, 54, h + 1); wallOf(g, x - 10, y, 52, h, 'mud', c); R(g, shade(c, 0.24), x - 10, y, 52, 4); R(g, 'rgba(70,30,20,.2)', x + 30, y, 12, h); for (let a = x - 10; a < x + 40; a += 18) { R(g, '#3a2519', a - 1, y - 11, 14, 12); R(g, shade(c, 0.1), a, y - 10, 12, 11); } }); wallOf(g, 60, 58, W - 120, 40, 'mud', c); R(g, '#3a2519', 60, 57, W - 120, 1); for (let x = 60; x < W - 60; x++) { const e = (x - W / 2) / ((W - 120) / 2), y = 96 + Math.pow(Math.abs(e), 2.4) * 44; R(g, shade(c, -0.08), x, 96, 1, y - 96); R(g, '#3a2519', x, y, 1, 2); } for (let x = 80; x < W - 80; x += 20) for (let k = 0; k < 9; k++) R(g, k % 2 ? '#3f8fa0' : '#c9603a', x + k, 70 + Math.abs(k - 4), 1, 18 - Math.abs(k - 4) * 2); }, G0],
  gate_log: [10, 166, (g, W, H) => { posts(g, W, H, 14, (x, y, w, h) => { for (const k of [0, 15]) { R(g, '#2b1a12', x + k, y + 8, 17, h - 8); R(g, '#8a5f42', x + k + 1, y + 8, 15, h - 9); R(g, '#b08456', x + k + 2, y + 8, 4, h - 9); for (let q = 0; q < 9; q++) { R(g, '#2b1a12', x + k + 8 - q, y + q, q * 2 + 1, 1); R(g, '#d9b48a', x + k + 9 - q, y + q + 1, Math.max(0, q * 2 - 1), 1); } } R(g, '#c8b890', x - 1, y + 46, 34, 5); }); R(g, '#2b1a12', 14, 46, W - 28, 18); wallOf(g, 15, 47, W - 30, 16, 'log', '#8a5f42'); R(g, '#2b1a12', W / 2 - 24, 62, 48, 32); R(g, '#c99a62', W / 2 - 22, 64, 44, 28); SIGN.leaf(g, W / 2, 78); }, G0],
  gate_ruin: [10, 196, (g, W, H) => { const c = '#a5a294'; posts(g, W, H, 34, (x, y, w, h) => { const t = y + (x > 100 ? 34 : 0); wallOf(g, x - 4, t, 42, H - t, 'stone', c); edgeBox(g, x - 4, t, 42, H - t, '#33312c'); R(g, '#33312c', x - 9, H - 16, 52, 16); wallOf(g, x - 8, H - 15, 50, 14, 'stone', shade2(c, 0.1)); for (let k = 0; k < 60; k += 5) { disc(g, '#3f6a34', x + 4 + Math.sin(k) * 7, t + 10 + k, 5, 4); disc(g, '#6a9a4c', x + 2 + Math.sin(k) * 7, t + 9 + k, 2); } }); for (let x = 56; x < 196; x++) { const e = (x - W / 2) / 100, y = 38 + e * e * 50; const h = x > 184 ? 20 - (x - 184) : 24; R(g, '#33312c', x, y - 1, 1, h + 2); R(g, shade(c, (x >> 4) % 2 ? 0.08 : -0.06), x, y, 1, h); if (!((x - 56) % 16)) R(g, '#33312c', x, y, 1, h); } }, G0],
  gate_brick: [10, 128, (g, W, H) => { posts(g, W, H, 30, (x, y, w, h) => { wallOf(g, x, y, w, h, 'brick', '#a8604c'); edgeBox(g, x, y, w, h); R(g, '#1d1620', x - 4, y - 8, w + 8, 10); R(g, '#d8d4c8', x - 3, y - 7, w + 6, 8); disc(g, '#1d1620', x + 16, y - 14, 8); disc(g, '#ffe9b0', x + 16, y - 14, 7); R(g, '#1d1620', x + 6, y + 18, 20, 34); R(g, '#f4f1ea', x + 7, y + 19, 18, 32); for (const k of [24, 31, 38, 45]) R(g, '#4a515a', x + 11, y + k, 10, 2); }); for (const s of [0, 1]) { const x = s ? W - 84 : 52; for (let a = x; a < x + 30; a += 7) { R(g, '#1d1620', a, 52, 4, H - 54); R(g, '#4a515a', a + 1, 53, 2, H - 56); } R(g, '#1d1620', x, 60, 32, 5); R(g, '#1d1620', x, H - 16, 32, 5); } }, { ...G0, light: [34, 24, 90, [255, 226, 170]] }],
  gate_sci: [10, 176, (g, W, H) => { posts(g, W, H, 24, (x, y, w, h) => { wallOf(g, x - 6, y, 44, h, 'metal', '#8f9bb0'); edgeBox(g, x - 6, y, 44, h, '#141a26'); R(g, '#49e0f0', x + 12, y + 14, 8, h - 34); R(g, '#f0feff', x + 14, y + 14, 3, h - 34); R(g, '#141a26', x - 10, H - 16, 52, 16); R(g, '#5d6a80', x - 9, H - 15, 50, 13); }); wallOf(g, 14, 16, W - 28, 30, 'metal', '#7a879e'); edgeBox(g, 14, 16, W - 28, 30, '#141a26'); R(g, '#f05ac8', 30, 28, W - 60, 4); R(g, '#ffe0f6', 30, 29, W - 60, 1); R(g, '#141a26', W / 2 - 44, 8, 88, 46); R(g, '#1f3a52', W / 2 - 41, 11, 82, 40); for (const [y, w] of [[20, 50], [29, 62], [38, 40]]) R(g, '#8ff0ff', W / 2 - w / 2, y, w, 3); }, { ...G0, light: [160, 60, 200, [120, 220, 255]] }],
  gate_beach: [10, 150, (g, W, H) => { posts(g, W, H, 24, (x, y, w, h) => { R(g, '#3a2519', x + 8, y, 16, h); for (let k = 0; k < h; k++) R(g, k % 12 < 2 ? '#8a6a3a' : '#c9a45a', x + 9, y + k, 14, 1); R(g, '#e8d08a', x + 10, y, 3, h); }); for (const y of [34, 76]) { R(g, '#3a2519', 12, y, W - 24, 11); R(g, '#c9a45a', 13, y + 1, W - 26, 8); R(g, '#e8d08a', 13, y + 1, W - 26, 2); } R(g, '#3a2519', W / 2 - 62, 42, 124, 38); R(g, '#3fa6b8', W / 2 - 60, 44, 120, 34); for (let x = 0; x < 120; x++) { R(g, '#9fe0ea', W / 2 - 60 + x, 62 + Math.sin(x * 0.16) * 4, 1, 3); } disc(g, '#f8d05a', W / 2 + 34, 56, 8); for (const x of [26, W - 42]) for (const a of [-2.5, -1.9, -1.2, -0.6]) for (let q = 0; q < 26; q++) R(g, q % 3 ? '#3a8a46' : '#7cc060', x + 8 + Math.cos(a) * q, 24 + Math.sin(a) * q * 0.7 + q * q * 0.02, 3, 4); }, G0],
});
SIGN.anvil = SIGN.anvil; SIGN.cup = (g, x, y) => { R(g, '#3a2110', x - 8, y - 6, 15, 13); R(g, '#f4ecd4', x - 7, y - 5, 13, 11); R(g, '#7a4a2a', x - 7, y - 5, 13, 3); R(g, '#3a2110', x + 7, y - 3, 5, 7); R(g, '#c99a62', x + 7, y - 1, 3, 3); }; SIGN.mug = (g, x, y) => { R(g, '#3a2110', x - 8, y - 7, 14, 15); R(g, '#e8a83a', x - 7, y - 3, 12, 10); R(g, '#fff6e0', x - 8, y - 8, 14, 6); R(g, '#3a2110', x + 6, y - 3, 6, 8); R(g, '#c99a62', x + 6, y - 1, 3, 4); }; SIGN.bag = (g, x, y) => { R(g, '#3a2110', x - 9, y - 3, 18, 11); R(g, '#4f7fae', x - 8, y - 2, 16, 9); R(g, '#3a2110', x - 5, y - 8, 10, 6); R(g, '#c99a62', x - 3, y - 6, 6, 4); }; SIGN.star = (g, x, y) => { for (let k = 0; k < 5; k++) { const a = -1.57 + k * 1.2566; for (let q = 0; q < 9; q++) { const w = (9 - q) * 0.5; R(g, '#d98a1a', x + Math.cos(a) * q - w / 2, y + Math.sin(a) * q - w / 2, w + 1, w + 1); } } }; SIGN.ship = (g, x, y) => { R(g, '#5b3a26', x - 11, y + 2, 22, 5); R(g, '#3a2110', x, y - 8, 1, 10); for (let k = 0; k < 9; k++) R(g, '#f7f4ea', x + 2, y - 8 + k, k, 1); }; SIGN.bread = (g, x, y) => { disc(g, '#7a4a1a', x, y, 11, 6); disc(g, '#d99a4a', x, y - 1, 10, 5); for (const k of [-5, 0, 5]) R(g, '#f4d8a0', x + k, y - 4, 2, 6); };

// ---- the styles. G: grounds that differ · hard: grounds cut straight · top: what grows on the edge of a cliff
// lay: cliff, river, sea, walk (pavements), wall, gate, square, lamp, stall, trees [kind, palette, weight], ring (what stands round the town), scatter [weight, kind, palette], seats, deco (things along the streets), south ('fw': a field, a pond), fillRate
const TREE_G = [['tree', '', 5], ['pine', '', 2]], GREEN = [[7, 'bush'], [4, 'rock'], [32, 'flowers'], [20, 'tuft']];
const pickOf = (q, l) => l[Math.floor(q() * l.length)];
const STY = {
  japan: { lay: { cliff: 1, river: 1, shrine: 1, wall: 1, gate: 'gate', square: 'well', lamp: 'lamp', stall: 'stall', accent: ['tree', 'sakura'], south: 'fw', fx: 'petal' } },
  village: { G: { g: meadow([122, 182, 78], [108, 170, 72], [94, 156, 66]), p: stones(['#5a544c', '#8a8274', '#a39a88', '#b8ae9a', '#cfc6b2'], 14), r: soil([206, 176, 128], [194, 163, 116], [180, 150, 104]) }, lay: { river: 1, gate: 'gate_wood', square: 'fountain', lamp: 'lantern3', stall: 'stall', accent: ['tree', 'maple'], south: 'fw', deco: ['barrel2', 'crate2', 'cart', 'hay2', 'logs'], fence: '#d8cfb8', fx: 'leaf' },
    house: (o, k, i, q, n) => ({ b: k === 'tower' ? 'tower' : 'cottage', mat: k === 'hall' ? 'stone' : k === 'smith' ? 'stone' : k === 'tavern' ? 'plain' : pickOf(q, ['plain', 'plain', 'wood']), wall: k === 'hall' ? '#b8b2a4' : k === 'smith' ? '#98948a' : k === 'tower' ? '#b0aca0' : pickOf(q, ['#eadfc8', '#f0e4cc', '#e0d0b0']), roof: k === 'hall' ? '#4f6a9a' : k === 'tower' ? '#4f6a9a' : pickOf(q, ['#b5563a', '#a8683a', '#8a5a44', '#7a6a4c']), shut: pickOf(q, ['#4f7a4a', '#3f6a8a', '#a04a3a']), box: 1 }) },
  city: { G: { g: meadow([118, 168, 92], [110, 160, 86], [102, 151, 80]), k: slabs([186, 188, 190], 32, 32, { grid: 1, vary: 0.05, seam: -0.16 }), r: tar([84, 88, 96]), p: tar([84, 88, 96]), b: tar([84, 88, 96]), d: soil([170, 150, 120], [160, 140, 110], [150, 130, 100]) }, hard: 'rpk', lay: { walk: 1, square: 'fountain', lamp: 'street', stall: 'vend', accent: ['plane', ''], trees: [['plane', '', 5], ['tree', '', 2]], scatter: [[16, 'bush'], [10, 'flowers'], [20, 'tuft']], ring: [['plane', '', 3], ['hedge', '', 2]], deco: ['hydrant', 'bins', 'vend', 'bike', 'bench', 'planter', 'busstop'], cars: 1, fillRate: 0.95, south: '' },
    house: (o, k, i, q, n) => modernLook(o, k, i, q, n, 0) },
  shopping: { G: { g: slabs([222, 208, 182], 32, 32, { grid: 1, vary: 0.06, seam: -0.14 }), k: slabs([222, 208, 182], 32, 32, { grid: 1, vary: 0.06, seam: -0.14 }), r: slabs([204, 176, 148], 32, 16, { vary: 0.14, seam: -0.24 }), p: slabs([196, 150, 130], 16, 16, { vary: 0.16, seam: -0.2 }) }, hard: 'rpkg', lay: { square: 'fountain', lamp: 'lantern3', stall: 'stall', accent: ['plane', ''], trees: [['plane', '', 5]], scatter: [[9, 'planter'], [3, 'bench']], thin: 1, rare: 1, ring: [['plane', '', 2], ['planter', '', 1], ['hedge', '', 2]], deco: ['planter', 'bench', 'vend', 'bins', 'parasol', 'bike'], fillRate: 1, south: '' },
    house: (o, k, i, q, n) => modernLook(o, k, i, q, n, 1) },
  school: { G: { g: meadow([126, 176, 96], [118, 168, 90], [110, 160, 84]), k: slabs([206, 200, 188], 32, 32, { grid: 1, vary: 0.05, seam: -0.15 }), r: slabs([206, 200, 188], 32, 32, { grid: 1, vary: 0.05, seam: -0.15 }), p: slabs([188, 166, 150], 32, 16, { vary: 0.1, seam: -0.2 }) }, hard: 'rpk', lay: { wall: 'brick', gate: 'gate_brick', square: 'fountain', lamp: 'street', stall: 'vend', accent: ['tree', 'sakura'], trees: [['tree', '', 3], ['plane', '', 2]], scatter: [[14, 'bush'], [14, 'flowers'], [20, 'tuft']], deco: ['bike', 'bench', 'vend', 'planter', 'bins'], fillRate: 0, south: 'o', fx: 'petal' },
    house: (o, k, i, q, n) => ({ ...modernLook(o, k, i, q, n, 0), face: 'plain', wall: k === 'hall' ? '#ece6d8' : '#e0d8c8', ...(k === 'hall' ? { clock: 1, lv: 3 } : { lv: i > 1 ? 3 : 2 }) }) },
  castle: { G: { g: meadow([142, 162, 104], [130, 151, 96], [117, 138, 86]), p: slabs([164, 162, 156], 32, 16, { vary: 0.22, seam: -0.36 }), r: stones(['#4f4d49', '#77746c', '#8f8b82', '#a5a096', '#bab5a8'], 13) }, lay: { cliff: 1, wall: 'stone', gate: 'gate_stone', square: 'statue', lamp: 'torchpost', stall: 'stall', accent: ['banner2', ''], deco: ['barrel2', 'crate2', 'cart', 'racktrain', 'banner2', 'hay2'], south: 'f', fillRate: 0.9 },
    house: (o, k, i, q, n) => (k === 'hall' && !/academy|cathedral|church|temple|chapel|school|library|hospital/.test(n) ? { b: 'keep', wall: '#aaa79e', roof: '#a33a3a' } : { b: k === 'tower' ? 'tower' : 'cottage', mat: k === 'hall' || k === 'smith' || q() < 0.5 ? 'stone' : 'plain', wall: k === 'hall' ? '#b4b0a6' : k === 'tower' ? '#aaa79e' : pickOf(q, ['#a5a198', '#b0a896', '#9c988e']), roof: k === 'tower' ? '#3f5fb0' : k === 'hall' ? '#a33a3a' : pickOf(q, ['#566070', '#6a5a50', '#7a4a3c']), shut: '#5b4636' }) },
  snow: { G: { g: meadow([250, 252, 254], [238, 244, 249], [220, 231, 241]), r: soil([206, 204, 204], [192, 188, 188], [176, 172, 174]), p: slabs([176, 184, 196], 32, 16, { vary: 0.14, seam: -0.22 }), w: sea([120, 168, 204], [158, 202, 228], [232, 246, 252]), f: meadow([232, 240, 246], [222, 232, 241], [208, 221, 234]), c: stones(['#3c4250', '#5d6676', '#7a8494', '#98a2b0', '#c0cad6'], 17) }, top: [240, 246, 251], lay: { cliff: 1, river: 1, gate: 'gate_wood', wall: 'log', square: 'campfire', lamp: 'lantern3', stall: 'stall', accent: ['snowpine', ''], trees: [['snowpine', '', 6], ['deadtree', '', 1]], scatter: [[14, 'drift'], [6, 'rock']], deco: ['logs', 'snowman', 'barrel2', 'crate2'], south: 'w' },
    house: (o, k, i, q, n) => ({ b: k === 'tower' ? 'tower' : 'cottage', snow: 1, mat: k === 'hall' || k === 'smith' ? 'stone' : pickOf(q, ['log', 'wood', 'log']), wall: k === 'hall' ? '#9aa0aa' : k === 'smith' ? '#8b919c' : k === 'tower' ? '#a0a6b0' : pickOf(q, ['#9a6a44', '#8a5a3a', '#a87a50']), roof: pickOf(q, ['#5a4a5a', '#4f5a70', '#7a4a44']) }) },
  desert: { G: { g: (x, y) => { const a = soft(x, y, 110), k = (y + Math.sin(x / 38) * 9 + a * 30) % 46, c = a > 0.6 ? [238, 214, 160] : a < 0.38 ? [220, 190, 134] : [230, 203, 148]; return mix(c, (k < 2 ? -0.1 : k < 4 ? 0.1 : 0) + (nz(x, y) - 0.5) * 0.06); }, r: soil([214, 178, 122], [202, 165, 110], [188, 150, 98]), p: slabs([206, 172, 124], 32, 32, { vary: 0.2, seam: -0.28 }), c: stones(['#6a4028', '#95603c', '#b27a50', '#c89464', '#e0b484'], 18) }, top: [236, 210, 156], lay: { cliff: 1, wall: 'adobe', gate: 'gate_adobe', square: 'well', lamp: 'torchpost', stall: 'stall', accent: ['palm', ''], trees: [['palm', '', 3], ['cactus', '', 4]], scatter: [[8, 'cactus'], [9, 'rock']], thin: 1, deco: ['barrel2', 'sacks2', 'crate2', 'cart'], south: 'w', fillRate: 0.9 },
    house: (o, k, i, q, n) => (k === 'tower' ? { b: 'tower', wall: '#d2a672', roof: '#3f8fa0' } : { b: 'adobe', wall: pickOf(q, ['#dcb27c', '#e4c090', '#d0a06c', '#ead0a4']), roof: pickOf(q, ['#3f8fa0', '#c98a3a']), dome: k === 'hall' ? 1 : 0, ...(k !== 'hall' && (k === 'shop' || k === 'tavern' || q() < 0.3) ? { awn: pickOf(q, ['#c9473f', '#3f8fa0', '#8a5a9a', '#d98a2c']) } : {}) }) },
  beach: { G: { g: meadow([246, 230, 184], [240, 221, 170], [230, 208, 152]), r: boards([196, 150, 100], 10), p: boards([206, 162, 112], 12), b: boards([196, 150, 100], 10), w: sea([40, 150, 180], [70, 186, 206], [190, 240, 244]), s: meadow([236, 214, 160], [230, 206, 150], [222, 196, 138]) }, hard: 'rp', lay: { sea: 1, gate: 'gate_beach', square: 'campfire', lamp: 'torchpost', stall: 'parasol', accent: ['palm', ''], trees: [['palm', '', 1]], scatter: [[20, 'shell'], [4, 'rock']], deco: ['boards', 'parasol', 'barrel2', 'nets'], fence: '#f0e8d8', south: '', fillRate: 0.6 },
    house: (o, k, i, q, n) => ({ b: k === 'tower' ? 'tower' : 'hut', ...(k === 'tower' ? { light: 1 } : {}), wall: pickOf(q, ['#c99a62', '#d8b080', '#e8dcc0', '#9fc8c4']), roof: pickOf(q, ['#c9a050', '#b98f48']), shut: pickOf(q, ['#3fa6a0', '#e8804a', '#4f7fc0']), board: k === 'shop' || q() < 0.3 ? 1 : 0 }) },
  harbor: { G: { g: meadow([142, 158, 112], [132, 148, 104], [121, 137, 95]), r: stones(['#4c4b49', '#727069', '#8a877e', '#a19d92', '#b8b3a6'], 13), p: slabs([156, 152, 142], 32, 16, { vary: 0.2, seam: -0.34 }), b: boards([150, 112, 76], 10), w: sea([34, 92, 132], [48, 114, 156], [130, 188, 214]), s: slabs([150, 146, 136], 32, 32, { vary: 0.16, seam: -0.34 }) }, hard: 's', lay: { sea: 1, quay: 1, gate: 'gate_wood', square: 'well', lamp: 'lantern3', stall: 'stall', accent: ['tree', ''], trees: [['tree', '', 3], ['pine', '', 1]], deco: ['nets', 'anchor', 'barrel2', 'crate2', 'sacks2', 'cart'], south: 'f', fillRate: 0.95 },
    house: (o, k, i, q, n) => ({ b: k === 'tower' ? 'tower' : 'cottage', ...(k === 'tower' ? { light: 1 } : {}), mat: k === 'hall' ? 'brick' : pickOf(q, ['wood', 'wood', 'brick', 'plain']), wall: k === 'hall' ? '#a8604c' : pickOf(q, ['#7f9fb0', '#c8b08a', '#a8705a', '#8fa88f', '#d8d0bc']), roof: pickOf(q, ['#4f5a6a', '#5d4a44', '#3f5a70']), shut: '#f0ebe0' }) },
  camp: { G: { g: meadow([86, 132, 62], [76, 121, 56], [66, 108, 50]), r: soil([156, 124, 84], [144, 113, 75], [130, 101, 66]), p: soil([166, 134, 92], [152, 121, 81], [138, 108, 71]) }, hard: '', lay: { river: 1, wall: 'log', gate: 'gate_log', square: 'campfire', lamp: 'torchpost', stall: 'logs', accent: ['pine', ''], trees: [['pine', '', 5], ['tree', 'deep', 3]], scatter: [[12, 'bush'], [5, 'rock'], [16, 'tuft'], [8, 'flowers']], dense: 1, deco: ['racktrain', 'logs', 'barrel2', 'crate2', 'sacks2', 'banner2'], south: '', fillRate: 0.55, fx: 'leaf' },
    house: (o, k, i, q, n) => ({ b: k === 'tower' ? 'watch' : 'tent', roof: k === 'hall' ? pickOf(q, ['#c9483e', '#3f6a8a', '#4f7a4a']) : k === 'tower' ? '#b8954a' : pickOf(q, ['#d8c9a4', '#b8a888', '#8fa070', '#a08a6a', '#c4b090']), stripe: k === 'hall' ? '#f0e4cc' : k === 'tavern' || k === 'shop' ? '#b0603a' : '', flag: '#3f5fb0' }) },
  ruins: { G: { g: meadow([142, 158, 104], [130, 146, 96], [117, 132, 86]), r: slabs([150, 144, 126], 32, 16, { vary: 0.3, seam: -0.38, crack: 1, moss: 1 }), p: slabs([160, 154, 136], 32, 32, { vary: 0.28, seam: -0.36, crack: 1, moss: 1 }) }, lay: { cliff: 1, gate: 'gate_ruin', wall: 'ruin', square: 'statue', lamp: 'column', stall: 'rubble2', accent: ['deadtree', ''], trees: [['deadtree', '', 3], ['tree', 'deep', 2]], scatter: [[8, 'rubble2'], [5, 'column'], [7, 'rock'], [22, 'tuft']], deco: ['column', 'rubble2', 'rubble2'], south: 'w', fillRate: 0.7, nolamp: 1 },
    house: (o, k, i, q, n) => ({ b: 'ruin', wall: pickOf(q, ['#a5a294', '#b0a890', '#98968a']) }) },
  farm: { G: { g: meadow([156, 200, 96], [144, 190, 88], [131, 177, 80]), r: soil([196, 160, 112], [184, 148, 100], [170, 134, 88]), p: soil([204, 170, 120], [192, 157, 108], [178, 143, 96]) }, hard: '', lay: { river: 1, gate: 'gate_wood', square: 'well', lamp: 'lantern3', stall: 'hay2', accent: ['tree', ''], deco: ['hay2', 'cart', 'barrel2', 'sacks2', 'logs'], south: 'ff', plots: 1, fillRate: 0.3, fence: '#f0e8d8', fx: 'leaf' },
    house: (o, k, i, q, n) => (k === 'tower' ? { b: 'silo', mill: 1 } : k === 'hall' || /barn|stable|shed|cow|horse|chicken|silo/.test(n) ? { b: 'barn', wall: '#a8443a', roof: '#6b6f76' } : { b: 'cottage', mat: pickOf(q, ['wood', 'plain', 'wood']), wall: pickOf(q, ['#f0ebe0', '#e8dcc0', '#c8d4d8']), roof: pickOf(q, ['#8a5a44', '#6a6f76', '#7a6a4c']), shut: '#4f7a4a', box: 1 }) },
  scifi: { G: { g: (x, y) => { const a = soft(x, y, 80), c = a > 0.6 ? [98, 92, 122] : a < 0.38 ? [76, 72, 100] : [86, 81, 110], n = nz(x >> 1, y >> 1); return n > 0.97 ? mix(c, 0.3) : n < 0.03 ? mix(c, -0.3) : mix(c, (nz(x, y) - 0.5) * 0.08); }, k: metal([108, 120, 144]), r: metal([92, 104, 128], [90, 220, 240]), p: metal([120, 132, 156], [90, 220, 240]), w: sea([20, 130, 130], [34, 168, 160], [140, 250, 230]), f: (x, y) => { const v = y % 32; if (v < 6) return [60, 70, 90]; if (v < 8) return [90, 220, 160]; return nz(x >> 2, y >> 2) > 0.5 ? [70, 170, 120] : [46, 110, 92]; }, c: stones(['#2a2638', '#46405c', '#5d5676', '#766e92', '#968eb4'], 18) }, top: [120, 112, 150], hard: 'rpk', lay: { cliff: 1, wall: 'metal', gate: 'gate_sci', square: 'pod', lamp: 'neonpost', stall: 'crate3', accent: ['pod', ''], trees: [['antenna', '', 2], ['solar', '', 3]], scatter: [[10, 'rock'], [3, 'crate3']], thin: 1, ring: [['rock', '', 3], ['solar', '', 1]], deco: ['crate3', 'solar', 'antenna', 'neonpost'], south: 'fw', fillRate: 0.8, fx: 'spark', fence: '#8f9bb0' },
    house: (o, k, i, q, n) => ({ b: 'sci', wall: pickOf(q, ['#8f9bb0', '#a4aec0', '#7c8aa4']), roof: pickOf(q, ['#49c6d8', '#f05ac8', '#8af06a', '#f0a040']), dome: k === 'hall' || k === 'tower' ? 1 : 0 }) },
};
function modernLook(o, k, i, q, n, shops) {
  const c = ['#d8d4c8', '#b8705a', '#c8ccd2', '#e4d8c0', '#9aa8b4', '#a8604c'], wall = pickOf(q, c), brick = wall === '#b8705a' || wall === '#a8604c', aw = pickOf(q, ['#c9473f', '#3f6fa5', '#4f8a5a', '#d98a2c', '#8a5a9a', '#e8608a']);
  if (/convenience|konbini|mini ?mart|corner (?:shop|store)|7|24/.test(n)) return { b: 'modern', face: 'shop', glass: 1, lv: 1, wall: '#eef0f2', band: pickOf(q, ['#3f8a5a', '#d9602c', '#3f6fa5']) };
  if (/hospital|clinic/.test(n)) return { b: 'modern', face: 'plain', lv: 3 + (i > 1), wall: '#eceff0', glass: 1 };
  if (/police/.test(n)) return { b: 'modern', face: 'plain', lv: 2, wall: '#d4dae2', band: '#3a5a9a' };
  if (k === 'tower') return { b: 'modern', face: 'grid', lv: 5, wall: '#8fa4b8', glass: 1 };
  if (k === 'hall') return { b: 'modern', face: i > 1 || /office|hotel|mall|department/.test(n) ? 'grid' : 'plain', lv: 3 + (i > 1), wall: pickOf(q, ['#a4b4c4', '#d8d4c8', '#c0c8d0']), glass: 1, tank: 1 };
  if (k === 'house' && !shops) return n && /apartment|flat|dorm/.test(n) ? { b: 'modern', face: brick ? 'brick' : 'plain', balc: 1, lv: 3 + (i > 1), wall, tank: 1 } : n ? { b: 'cottage', home: 1, mat: pickOf(q, ['plain', 'wood']), wall: pickOf(q, ['#eef0ee', '#dfe6ea', '#f0e6d4']), roof: pickOf(q, ['#4f5a6a', '#7a4a40', '#5d5048']), chimney: 0, floors: 2, ridge: 0.8 } : { b: 'modern', face: brick ? 'brick' : 'plain', balc: q() < 0.5 ? 1 : 0, lv: 2 + Math.floor(q() * 2), wall, tank: q() < 0.4 ? 1 : 0 };
  return { b: 'modern', face: 'shop', n: shops ? 2 + Math.floor(q() * 2) : 2, wall, awn: aw };
}

// walls round a town, one strip w pixels long
function townWall(kind, w, h) {
  const cv = canvas(w, h), g = cv.getContext('2d'), q = seeded(w * 7 + h); if (kind === 'stone' || kind === 'adobe') { const c = kind === 'stone' ? '#a9a79f' : '#dcb27c', m = kind === 'stone' ? 'stone' : 'mud'; wallOf(g, 0, 11, w, h - 11, m, c); R(g, '#1d1620', 0, 11, w, 1); R(g, shade(c, 0.24), 0, 12, w, 3); R(g, 'rgba(20,10,40,.2)', 0, h - 8, w, 8); for (let x = 2; x < w - 6; x += 20) { wallOf(g, x, 1, 12, 13, m, c); edgeBox(g, x, 0, 12, 13); } for (let x = 40; x < w - 20; x += 96) if (kind === 'stone') R(g, '#1d1620', x, 28, 4, 18); else for (let k = 0; k < 9; k++) R(g, k % 2 ? '#3f8fa0' : '#c9603a', x + k, 28 + Math.abs(k - 4), 1, 16 - Math.abs(k - 4) * 2); }
  else if (kind === 'brick') { wallOf(g, 0, h - 26, w, 26, 'brick', '#a8604c'); R(g, '#1d1620', 0, h - 27, w, 1); R(g, '#d8d4c8', 0, h - 30, w, 4); for (let x = 2; x < w; x += 8) { R(g, '#1d1620', x, 14, 4, h - 43); R(g, '#4a515a', x + 1, 15, 2, h - 44); } R(g, '#1d1620', 0, 20, w, 4); for (let x = 0; x < w; x += 128) { wallOf(g, x, 8, 18, h - 8, 'brick', '#a8604c'); edgeBox(g, x, 8, 18, h - 8); R(g, '#1d1620', x - 2, 3, 22, 7); R(g, '#d8d4c8', x - 1, 4, 20, 5); } }
  else if (kind === 'log') { for (let x = 0; x < w; x += 14) { const t = 4 + Math.floor(q() * 7); R(g, '#2b1a12', x, t + 7, 14, h); R(g, '#8a5f42', x + 1, t + 7, 12, h); R(g, '#b08456', x + 2, t + 7, 3, h); R(g, '#6a452e', x + 10, t + 7, 3, h); for (let k = 0; k < 8; k++) { R(g, '#2b1a12', x + 7 - k, t + k, k * 2 + 1, 1); R(g, '#d9b48a', x + 8 - k, t + k + 1, Math.max(0, k * 2 - 1), 1); } } for (const y of [26, h - 22]) { R(g, '#2b1a12', 0, y, w, 6); R(g, '#a07a50', 0, y + 1, w, 4); } }
  else if (kind === 'ruin') { let t = 20; for (let x = 0; x < w; x += 8) { if (q() < 0.4) t = Math.max(4, Math.min(h - 14, t + (q() - 0.5) * 40)); const y = Math.round(t); wallOf(g, x, y, 8, h - y, 'stone', '#a5a294'); R(g, '#33312c', x, y - 1, 8, 2); R(g, '#c8c4b4', x, y + 1, 8, 2); } for (let x = 10; x < w; x += 50 + q() * 40) for (let y = 0; y < 26; y += 4) { disc(g, '#3f6a34', x + Math.sin(y) * 4, h - 6 - y, 5, 4); disc(g, '#6a9a4c', x - 1 + Math.sin(y) * 4, h - 7 - y, 2); } }
  else { wallOf(g, 0, 10, w, h - 10, 'metal', '#8f9bb0'); R(g, '#141a26', 0, 9, w, 2); R(g, '#c8d4e4', 0, 11, w, 2); R(g, '#141a26', 0, 30, w, 7); R(g, '#49e0f0', 0, 32, w, 3); R(g, '#39445a', 0, h - 10, w, 10); for (let x = 0; x < w; x += 128) { R(g, '#141a26', x, 2, 20, h - 2); R(g, '#a4b0c4', x + 1, 3, 18, h - 4); R(g, '#f05ac8', x + 7, 8, 6, 26); } } return cv; }
const LABEL = { tree: 'Tree', pine: 'Pine', snowpine: 'Snowy pine', plane: 'Street tree', deadtree: 'Dead tree', bush: 'Bush', flowers: 'Flowers', rock: 'Rock', lamp: 'Street lamp', street: 'Street light', lantern2: 'Stone lantern', lantern3: 'Lantern post', torchpost: 'Torch', traffic: 'Traffic light', hydrant: 'Hydrant', bins: 'Bins', hedge: 'Hedge', planter: 'Planter', cactus: 'Cactus', drift: 'Snow drift', shell: 'Shells', anchor: 'Anchor', flagpole: 'Flag', banner2: 'Banner', neonpost: 'Neon post', solar: 'Solar panels', rubble2: 'Rubble' };
function plantList(th) { // what ＋ Put offers in a town of this style
  const S = STY[th].lay, out = [], add = (k, pal) => { if (!k || out.some((x) => x[0] === k && (x[2] || '') === (pal || ''))) return; const n = LABEL[k] || (DRAW[k][3] && DRAW[k][3].name) || k; out.push([k, pal === 'sakura' ? 'Cherry tree' : pal === 'maple' ? 'Autumn tree' : n, pal || undefined]); };
  add(...S.accent); for (const t of S.trees || TREE_G) add(t[0], t[1]); for (const t of S.scatter || GREEN) add(t[1]); for (const k of [S.lamp, S.stall, S.square, ...(S.deco || []), ...(S.sea ? ['boat'] : []), ...(S.cars ? ['car', 'traffic'] : []), 'bench', ...(th === 'scifi' ? [] : ['well', 'fountain']), th === 'japan' ? 'board' : th === 'scifi' ? 'board4' : 'board3', 'flowers', 'rock', ...(th === 'farm' ? ['scarecrow'] : []), ...(th === 'school' ? ['flagpole', 'goal', 'hoop'] : []), ...(th === 'ruins' ? ['statue'] : [])]) add(k); if (th === 'japan') for (const k of ['lantern2', 'laundry', 'dummy2', 'target', 'barrel2', 'crate2', 'sacks2', 'torii', 'shrine']) add(k); else for (const k of ['barrel2', 'crate2', 'laundry']) if (!/city|shop|school|sci/.test(th)) add(k); out.push(['house', 'Plain house']); return out; }
const groundList = (th) => { const S = STY[th].lay, n = { city: ['Road', 'Avenue'], shopping: ['Paved street', 'Plaza'], beach: ['Boardwalk', 'Wide boardwalk'], scifi: ['Metal plates', 'Light plates'], castle: ['Cobbles', 'Paving'], harbor: ['Cobbles', 'Paving'] }[th] || ['Earth road', 'Paved street']; return [['', '✋ Move things'], ['r', '🟫 ' + n[0]], ['p', '⬜ ' + n[1]], ...(S.walk ? [['k', '◻ Pavement']] : []), ['g', '🟩 ' + ({ desert: 'Sand', beach: 'Sand', snow: 'Snow', shopping: 'Bright paving', scifi: 'Bare ground' }[th] || 'Grass')], ['w', '🟦 Water'], ['f', '🌱 Field']]; };

DRAW.board3 = [2, 66, (g, W, H) => { for (const x of [5, 53]) { R(g, '#2b1a12', x - 1, 4, 8, H - 4); R(g, '#7a5236', x, 5, 6, H - 6); } R(g, '#2b1a12', 3, 8, 58, 40); R(g, '#8a5f42', 4, 9, 56, 38); R(g, '#c99a62', 8, 13, 48, 30); for (const [x, y, w, h] of [[11, 16, 13, 16], [27, 15, 11, 12], [41, 17, 12, 18], [26, 29, 13, 12]]) { R(g, '#f4ecd4', x, y, w, h); for (let k = 3; k < h - 1; k += 3) R(g, '#8a7a5c', x + 2, y + k, w - 4, 1); R(g, '#c9473f', x + (w >> 1), y, 2, 2); } R(g, '#2b1a12', 0, 2, 64, 7); R(g, '#a06d42', 1, 3, 62, 5); }, DRAW.board[3]];
DRAW.board4 = [2, 66, (g, W, H) => { for (const x of [8, 52]) pole(g, x, 10, H - 11, '#8f9bb0', 4); R(g, '#141a26', 2, 4, 60, 40); R(g, '#1f3a52', 4, 6, 56, 36); for (const [x, y, w] of [[8, 11, 24], [8, 17, 34], [8, 23, 20], [8, 35, 44]]) R(g, '#8ff0ff', x, y, w, 2); R(g, '#f05ac8', 46, 10, 10, 18); }, { ...DRAW.board[3], light: [32, 24, 70, [120, 220, 255]] }];
LABEL.scarecrow = 'Scarecrow'; LABEL.tuft = 'Tall grass';
// 🏘 From the places of a town to a village that is kept: streets in rows off an avenue, houses on lots, open grounds, plain houses between, trees and lamps.
// Made once (makeTown) and then only brought in step (syncTown): a new place gets a lot, one that is gone leaves it. Needs village.js.
// N = { v, w, h, rows: ground letters, ax: left block of the avenue, base: front line of each row, exit: [x, y, w], at: { tile id: lot }, fill: [lots of plain houses], props: [[kind, x, y, variant, owner, palette]], fences: [[x0, y0, x1, y1, options, owner]] }
// lot = { x, y: front left block, w, d, k: kind, s: size, o: what the house looks like }; an open ground has open: 1.
const TOWNS = Object.fromEntries(Object.keys(STY).map((k) => [k, 1]));
const OPEN = { yard: [13, 9], plaza: [11, 7], forest: [12, 8], water: [12, 7], farm: [13, 8], camp: [11, 7], market: [14, 7] };
const ROOFS = ['#6a5244', '#55606e', '#3f6a5c', '#34476e'], WALLS = ['#ece4d2', '#e2d2b0', '#e6dcc8'];
const theName = (n) => (/['’]s\b|^(the|my|your)\b/i.test(n) ? n : 'the ' + n);
// t: { id, n, k: kind, s: size, d, x, y in %, roof?, wall? }
function lotFor(t, th = 'japan') { if (th === 'japan' || !STY[th]) return japanLot(t);
  const i = { s: 0, m: 1, l: 2, xl: 3 }[t.s] ?? 1, text = (t.n + ' ' + (t.d || '')).toLowerCase(), name = String(t.n || '').toLowerCase(), q = seeded(seedOf(t.id || t.n)); if (OPEN[t.k]) { const [w, d] = OPEN[t.k]; return { w: w + (i - 1) * 2, d: d + (i > 1 ? 1 : i < 1 ? -1 : 0), open: 1, o: {} }; }
  if (t.k === 'cave') return { w: 7, d: 4, o: { cave: 1 } }; const o = { floors: i > 1 && t.k !== 'smith' ? 2 : 1, ...STY[th].house({}, t.k, i, q, name) }; let w = [5, 7, 10, 12][i], d = [4, 4, 5, 5][i];
  if (t.k === 'hall' || /school|academy|hospital|library|hotel/.test(name)) { w = [8, 11, 14, 16][i]; d = [4, 5, 6, 6][i]; o.floors = 2; } if (o.b === 'keep') { w = [9, 12, 15, 18][i]; d = 5 + (i > 1); } if (t.k === 'tower') { w = o.b === 'modern' ? [5, 6, 7, 8][i] : 5; d = 4; } if (o.b === 'tent') { w = [4, 6, 8, 10][i] + (t.k === 'hall' ? 2 : 0); d = 4; } if (o.b === 'barn') w = [7, 9, 11, 13][i]; if (o.b === 'silo') { w = 5; d = 4; }
  for (const [re, sign] of [[/ramen|noodle|food|diner|restaurant|kitchen|soup|grill/, 'bowl'], [/\btea\b/, 'tea'], [/caf[eé]|coffee/, 'cup'], [/tavern|\bbar\b|pub|\binn\b|saloon/, 'mug'], [/baker|bread|cake|pastr/, 'bread'], [/school|academy|library|book|museum/, 'book'], [/hospital|clinic|pharma|heal|medic|apothec|infirm/, 'herb'], [/cloth|tailor|fashion|boutique|dress/, 'cloth'], [/carpent|workshop|garage|mechanic/, 'saw'], [/fish|harbou?r|dock|ship|sail|boat|surf/, 'ship'], [/smith|forge|armou?r|weapon/, 'anvil'], [/convenience|konbini|market|store|shop|merchant|mall/, 'bag'], [/guild|theat|cinema|arcade|game|club|karaoke/, 'star']]) if (!o.sign && re.test(name)) o.sign = sign; if (!o.sign && t.k === 'hall') o.sign = 'crest';
  if (/stall|stand\b|kiosk|ramen|food truck|beach bar|juice|ice cream|dango|takoyaki/.test(text) && /cottage|modern|hut|adobe|sci/.test(o.b) && t.k !== 'hall') { o.open = 1; o.floors = 1; delete o.glass; delete o.band; if (o.b === 'modern') { o.lv = 1; } w = Math.min(w, 7); }
  if (t.roof && o.b !== 'modern') o.roof = t.roof; if (t.wall && o.b !== 'sci') o.wall = t.wall; if (!o.open) o.door = Math.floor((w - 2) / 2); return { w, d, o }; }
const plainLot = (th, rnd) => { if (th === 'japan') { const w = 5 + Math.floor(rnd() * 2); return { w, d: 4, o: { h: 60, roof: ROOFS[Math.floor(rnd() * 4)], wall: WALLS[Math.floor(rnd() * 3)], door: 1 + Math.floor(rnd() * (w - 3)) } }; } const o = { floors: 1, ...STY[th].house({}, 'house', 1, rnd, '') }, w = o.b === 'tent' ? 4 + 2 * Math.floor(rnd() * 2) : 5 + Math.floor(rnd() * 2) + (o.b === 'modern' ? Math.floor(rnd() * 2) : 0); if (o.floors === 1 && o.b === 'cottage' && rnd() < 0.3) o.floors = 2; o.door = o.b === 'tent' ? w / 2 - 1 : 1 + Math.floor(rnd() * (w - 3)); return { w, d: 4, o }; }; // a house nobody named
function japanLot(t) {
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
const tallOf = (l) => (l.open ? l.d : l.o.cave ? 6 : Math.ceil(house({ ...l.o, sign: undefined, w: l.w, d: l.d }).H / T)); // blocks a house reaches up the picture
const sizeOf = (k) => { const o = DRAW[k][3]; return o.s || (o.legs ? [DRAW[k][0], 1] : [1, 1]); };
function solidCells(N, without) { // blocks nobody can walk on
  const s = new Set(), put = (x, y) => s.add(y * 1000 + x); for (const l of lots(N)) if (l !== without && !l.open) for (let y = l.y - l.d + 1; y <= l.y; y++) for (let x = l.x; x < l.x + l.w; x++) put(x, y);
  for (const p of N.props) { if (p === without || DRAW[p[0]][3].flat || DRAW[p[0]][3].legs) continue; const [w, d] = sizeOf(p[0]); for (let y = p[2] - d + 1; y <= p[2]; y++) for (let x = p[1]; x < p[1] + w; x++) put(x, y); }
  for (const f of N.fences) if (f !== without) for (let y = f[1]; y <= f[3]; y++) for (let x = f[0]; x <= f[2]; x++) put(x, y); return s;
}
const WALKS = 'grpstdbfk', styOf = (N) => STY[N.th || 'japan'];
const frontOf = (l) => [l.open || l.o.door === undefined ? l.x + Math.floor(l.w / 2) : l.x + l.o.door, l.y + 1];
function flood(N) { const s = solidCells(N), seen = new Set(), q = [[N.exit[0] + 2, N.h - 2]]; seen.add((N.h - 2) * 1000 + N.exit[0] + 2); while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + a, v = y + b, k = v * 1000 + u; if (u < 0 || v < 0 || u >= N.w || v >= N.h || seen.has(k) || s.has(k) || !WALKS.includes(N.rows[v][u])) continue; seen.add(k); q.push([u, v]); } } return seen; }
const townSound = (N) => { const s = flood(N); return lots(N).every((l) => { const [x, y] = frontOf(l); return s.has(y * 1000 + x) || s.has(y * 1000 + x + 1); }); }; // every door can be walked to
// May a lot lie there? Returns '' or why not
function lotFree(N, l, x, y, o = {}) {
  if (x < 2 || x + l.w > N.w - 2 || y - l.d < 1 || y > N.h - 7) return 'That is too close to the edge.';
  for (const q of lots(N)) if (q !== o.me && !(o.overFill && N.fill.includes(q)) && x < q.x + q.w + 1 && q.x < x + l.w + 1 && y - l.d < q.y + 1 && q.y - q.d < y + 1) return 'Another place stands there.';
  const mine = o.me && o.me.open ? o.me : null; for (let j = y - l.d + 1; j <= y; j++) for (let i = x; i < x + l.w; i++) { const k = N.rows[j][i]; if (k !== 'g' && k !== 'k' && !(mine && i >= mine.x && i < mine.x + mine.w && j > mine.y - mine.d && j <= mine.y)) return { w: 'There is water.', c: 'The ground rises there.', t: 'The stairs are there.', p: 'The street runs there.', r: 'The street runs there.' }[k] || 'Something else is there.'; }
  return '';
}
function clearLot(N, l) { N.props = N.props.filter((p) => { if (p[4] === l.id && l.id) return false; const [w, d] = sizeOf(p[0]); return p[1] + w <= l.x - 1 || p[1] >= l.x + l.w + 1 || p[2] <= l.y - l.d || p[2] - d >= l.y + 1; }); N.fences = N.fences.filter((f) => !(l.id && f[5] === l.id)); }
function pathTo(N, l) { // a way of earth from the door to the nearest street
  const m = grid(N), s = solidCells(N), [x0, y0] = frontOf(l), from = new Map([[y0 * 1000 + x0, -1]]), q = [[x0, y0]]; let end = null;
  for (let n = 0; n < q.length && !end; n++) { const [x, y] = q[n]; if (n && 'rptbk'.includes(m[y][x])) { end = [x, y]; break; } if (!n && 'rptbk'.includes((m[y] || [])[x])) return; for (const [a, b] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const u = x + a, v = y + b, k = v * 1000 + u; if (!m[v] || !m[v][u] || from.has(k) || s.has(k) || s.has(k + 1) || !WALKS.includes(m[v][u]) || m[v][u] === 'f') continue; from.set(k, y * 1000 + x); q.push([u, v]); } }
  if (!end) return; for (let k = end[1] * 1000 + end[0]; k !== -1; k = from.get(k)) { const x = k % 1000, y = Math.floor(k / 1000); for (const i of [0, 1]) if (m[y][x + i] === 'g') m[y][x + i] = styOf(N).lay.walk ? 'k' : 'r'; }
  keepGrid(N, m); N.props = N.props.filter((p) => m[p[2]][p[1]] === 'g' || p[4] || !/tree|pine|plane|palm|cactus|drift|shell|bush|rock|flowers|tuft/.test(p[0]));
}
function lay(N, l) { // puts what belongs to an open ground on its lot
  clearLot(N, l); if (!l.open) return; const m = grid(N), { x, y, w, d, id } = l, y0 = y - d + 1, fill = (k, a, b, c, e) => { for (let j = b; j <= e; j++) for (let i = a; i <= c; i++) if (m[j] && m[j][i] !== undefined) m[j][i] = k; }, P = (k, i, j, v = 0, pal) => N.props.push([k, i, j, v, id, ...(pal ? [pal] : [])]), mid = x + Math.floor(w / 2), F = (...f) => N.fences.push([...f, STY[N.th || 'japan'].lay.fence ? { c: STY[N.th || 'japan'].lay.fence } : {}, id]), q = seeded(seedOf(id)); fill('g', x, y0, x + w - 1, y);
  const gateway = () => { F(x, y0, x + w - 1, y0); F(x, y0 + 1, x, y); F(x + w - 1, y0 + 1, x + w - 1, y); F(x, y, mid - 2, y); F(mid + 2, y, x + w - 1, y); };
  const TH = N.th || 'japan', S = STY[TH].lay, modern = /city|shopping|school/.test(TH), tree = () => { const q0 = S.trees || TREE_G, all = q0.reduce((a, t) => a + t[2], 0); let r = q() * all; for (const t of q0) if ((r -= t[2]) <= 0) return t; return q0[0]; };
  if (TH !== 'japan' && /yard|plaza|market|camp|forest|water/.test(l.k)) {
    if (l.k === 'yard') { const k = modern ? 'd' : TH === 'scifi' ? 'p' : 's'; fill(k, x + 1, y0 + 1, x + w - 2, y - 1); fill(k, mid - 1, y, mid + 1, y); gateway(); if (modern || TH === 'beach') { P('goal', x + 2, y0 + 2); P('hoop', x + w - 4, y0 + 3); P('bench', x + 2, y - 1); } else { for (let i = x + 2; i < x + w - 5; i += 3) P('dummy2', i, y0 + 2); P('racktrain', x + w - 4, y0 + 2); P('target', x + w - 3, y0 + 5); } }
    else if (l.k === 'plaza') { fill('p', x, y0, x + w - 1, y); P(DRAW[S.square] && S.square !== 'pod' ? S.square : 'fountain', mid - 1, y0 + Math.floor(d / 2) + 1); P('bench', x + 1, y); P('bench', x + w - 3, y); P(S.lamp, x, y0 + 1); P(S.lamp, x + w - 1, y0 + 1); }
    else if (l.k === 'market') { fill('p', x, y0, x + w - 1, y); for (let i = x + 1, n = 0; i + 3 < x + w; i += 4) { P('stall', i, y0 + 2, n++); if (d > 6) P('stall', i, y - 1, n++); } }
    else if (l.k === 'camp') { fill('d', x + 1, y0 + 1, x + w - 2, y); P('campfire', mid - 1, y0 + Math.floor(d / 2)); P('logs', x + 1, y0 + 2); P('crate2', x + w - 2, y0 + 2); P('sacks2', x + 1, y); P('barrel2', x + w - 2, y); }
    else if (l.k === 'water') { for (let j = y0 + 1; j < y; j++) { const e = Math.abs(j - (y0 + y) / 2) / (d / 2), c = Math.round((w / 2 - 1) * Math.sqrt(Math.max(0.1, 1 - e * e))); fill('w', mid - c, j, mid + c - 1, j); } P('bench', mid - 1, y); }
    else for (let j = y0 + 3; j <= y; j += 2) for (let i = x + (j % 4 ? 0 : 1); i < x + w - 1; i += 3) if (Math.abs(i - mid) > 1 || j < y - 2) { const t = tree(); P(t[0], i, j, Math.floor(q() * 12), t[1] || undefined); }
  } else if (l.k === 'yard') { fill('s', x + 1, y0 + 1, x + w - 2, y - 1); fill('r', mid - 1, y, mid + 1, y); gateway(); for (let i = x + 2; i < x + w - 4; i += 3) P('dummy2', i, y0 + 2); P('target', x + w - 3, y0 + 3); P('target', x + w - 3, y0 + 5); P('rock', x + 2, y - 1, 1); }
  else if (l.k === 'farm') { fill('f', x + 1, y0 + 1, x + w - 2, y - 1); gateway(); P(TH === 'scifi' ? 'crate3' : 'barrel2', x + 2, y + 0 - 1); }
  else if (l.k === 'water') { for (let j = y0 + 1; j < y; j++) { const e = Math.abs(j - (y0 + y) / 2) / (d / 2), c = Math.round((w / 2 - 1) * Math.sqrt(Math.max(0.1, 1 - e * e))); fill('w', mid - c, j, mid + c - 1, j); } P('bench', mid - 1, y); P('lantern2', x, y0 + 1); P('lantern2', x + w - 1, y0 + 1); }
  else if (l.k === 'plaza') { fill('p', x, y0, x + w - 1, y); P('well', mid - 1, y0 + Math.floor(d / 2)); P('bench', x + 1, y); P('bench', x + w - 3, y); P('lamp', x, y0); P('lamp', x + w - 1, y0); }
  else if (l.k === 'market') { fill('p', x, y0, x + w - 1, y); for (let i = x + 1, n = 0; i + 3 < x + w; i += 4) { P('stall', i, y0 + 2, n++); if (d > 6) P('stall', i, y - 1, n++); } }
  else if (l.k === 'camp') { fill('d', x + 1, y0 + 1, x + w - 2, y); P('stall', x + 1, y0 + 2, 2); P('stall', x + w - 4, y0 + 2, 1); P('crate2', x + 1, y); P('barrel2', x + w - 2, y); P('lantern2', mid, y0 + 3); }
  else if (l.k === 'forest') { for (let j = y0 + 3; j <= y; j += 2) for (let i = x + (j % 4 ? 0 : 1); i < x + w - 1; i += 3) if (Math.abs(i - mid) > 1 || j < y - 2) P(q() < 0.35 ? 'pine' : 'tree', i, j, Math.floor(q() * 9), q() < 0.3 ? 'deep' : undefined); }
  keepGrid(N, m); P('signpost', mid + (l.k === 'yard' || l.k === 'farm' ? 3 : 2), y + (l.k === 'yard' || l.k === 'farm' ? 1 : 0)); }
const unlay = (N, l) => { clearLot(N, { ...l }); if (l.open) { const m = grid(N); for (let j = l.y - l.d + 1; j <= l.y; j++) for (let i = l.x; i < l.x + l.w; i++) if (m[j] && m[j][i] !== undefined) m[j][i] = 'g'; keepGrid(N, m); } };

function makeTown(tiles, seed, th = 'japan') {
  const S = STY[th].lay, rnd = seeded(seedOf(seed + 'town' + (th === 'japan' ? '' : th))), L = tiles.map((t) => ({ t, ...lotFor(t, th), id: t.id, k: t.k, s: t.s || 'm', cx: (t.x ?? 50) + 7, cy: (t.y ?? 50) + 9 })), R = L.length < 4 ? 2 : L.length < 11 ? 3 : 4, need = L.reduce((a, l) => a + l.w + 2, 0), east = S.sea ? 20 : S.river ? 11 : 3;
  const crown = L.filter((l) => l.k === 'hall' && l.cy < 42 && Math.abs(l.cx - 50) < 24).sort((a, b) => b.w - a.w)[0] || null; let W = S.sea ? 90 : S.river ? 84 : 76; while (W < 138 && need > 0.72 * R * (W - 17 - east)) W += 6;
  const base = (S.cliff ? [13, 31, 47, 63] : [13, 29, 45, 61]).slice(0, R), H = base[R - 1] + 15, rx = W - east, ax = S.sea ? Math.floor((rx + 4) / 2) - 3 : Math.floor((W - (S.river ? 8 : 0)) / 2) - 3, m = Array.from({ length: H }, () => Array(W).fill('g')), fill = (k, x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (m[y] && m[y][x] !== undefined) m[y][x] = k; };
  const N = { v: 1, th, w: W, h: H, ax, base, exit: [ax, H - 1, 6], at: {}, fill: [], props: [], fences: [], rows: [] }, x9 = rx - 4; // (x9: as far east as houses and streets go)
  // ---- which row and side each place goes to, as near as can be to where it was
  const side = base.map((_, r) => [{ a: 4, b: ax - 3, l: [] }, { a: ax + 8, b: x9, l: [] }].map((s, i) => { if (r === 0 && crown) { if (i === 0) s.b = ax + 3 - Math.ceil(crown.w / 2) - 3; else s.a = ax + 3 + Math.ceil(crown.w / 2) + 3; } return s; }));
  const room = (s) => s.b - s.a + 1 - s.l.reduce((a, l) => a + l.w + 2, 0);
  for (const l of L.filter((q) => q !== crown).sort((a, b) => b.w - a.w)) { const wr = Math.max(0, Math.min(R - 1, ((l.cy - 12) / 58) * (R - 1))), ws = l.cx < 50 ? 0 : 1; let best = null; for (let r = 0; r < R; r++) for (const i of [0, 1]) { const s = side[r][i]; if (room(s) < l.w) continue; const c = Math.abs(r - wr) * 3 + (i === ws ? 0 : 2 + Math.abs(l.cx - 50) / 12) + (l.open && r === 0 ? 1 : 0); if (!best || c < best.c) best = { c, s }; } if (best) best.s.l.push(l); }
  if (crown) Object.assign(crown, { x: ax + 3 - Math.floor(crown.w / 2), y: 12 });
  side.forEach((two, r) => two.forEach((s) => { s.l.sort((a, b) => a.cx - b.cx); let x = s.a; s.l.forEach((l, i) => { const want = Math.round((l.cx / 100) * x9) - Math.floor(l.w / 2), rest = s.l.slice(i).reduce((a, q) => a + q.w + 2, 0) - 2; l.x = Math.max(x, Math.min(s.b + 1 - rest, want)); l.y = base[r]; x = l.x + l.w + 2; }); }));
  const placed = L.filter((l) => l.x !== undefined), last = base[R - 1], foot = S.walk ? 5 : 4;
  // ---- ground
  const cl = S.cliff ? 20 : -9, riverAt = (y) => (Math.abs(y - cl) < 4 ? rx : Math.round(rx + Math.sin(y / 6.5) * 1.6 + Math.sin(y / 3.1) * 0.5)), shore = (y) => rx + (S.quay ? 3 : 2 + Math.round(Math.sin(y / 5) * 1.3 + Math.sin(y / 2.3) * 0.6)); if (S.cliff) fill('c', 0, cl, W - 1, cl + 1);
  if (S.river) { for (let y = 0; y < H; y++) { const c = riverAt(y); fill('w', c - 1, y, c + (Math.abs(y - cl) < 4 || y % 9 < 5 ? 2 : 1), y); } if (S.cliff) fill('v', rx - 1, cl, rx + 2, cl + 1); } if (S.sea) for (let y = 0; y < H; y++) { fill('w', shore(y), y, W - 1, y); if (S.quay) fill('s', rx - 2, y, shore(y) - 1, y); }
  const top = placed.filter((l) => l.y <= 13 && l !== crown), x0 = Math.min(ax, ...top.map((l) => l.x)), x1 = Math.max(ax + 5, ...top.map((l) => l.x + l.w - 1));
  if (S.walk) { for (const r of base) { fill('k', 3, r - 5, x9 + 1, r + 1); fill('r', 0, r + 2, W - 1, r + 4); fill('k', 3, r + 5, x9 + 1, r + 5); } if (crown) fill('k', crown.x - 2, 6, crown.x + crown.w + 1, 14); fill('k', ax - 1, 15, ax + 6, H - 1); fill('p', ax, 15, ax + 5, H - 1); for (const r of base) fill('r', 0, r + 2, W - 1, r + 4); fill('p', ax, 15, ax + 5, H - 1); }
  else { fill('r', x0, 14, x1, 16); const end = S.cliff ? cl - 1 : 18; if (crown) { fill('p', Math.min(crown.x - 1, ax - 2), 13, Math.max(crown.x + crown.w, ax + 7), 16); fill('p', ax - 2, 17, ax + 7, end); } else fill('p', ax, 14, ax + 5, end); if (S.cliff) fill('t', ax + 1, cl, ax + 4, cl + 2); fill('p', ax, S.cliff ? cl + 3 : 17, ax + 5, H - 1); for (const r of base.slice(1)) { fill('r', 4, r + 1, x9 + (S.river || S.sea ? 0 : 1), r + 3); fill('p', ax, r + 1, ax + 5, r + 3); } }
  if (S.river) { fill('b', rx - 3, last + 1, rx + 4, last + 3); fill('r', rx + 5, last + 1, W - 2, last + 3); } if (S.sea) { for (const r of base.slice(-2)) { if (S.quay) fill('r', x9, r + 1, rx - 3, r + 3); fill('b', S.quay ? rx - 2 : x9 + 1, r + 1, W - (r === last ? 3 : 8), r + 3); } }
  if (R > 2 || !placed.some((l) => l.y === last && Math.abs(l.x + l.w / 2 - ax - 3) < 12)) { const y = base[1] + 6; if (y + 5 < last && !S.walk) fill('p', ax - 3, y - 1, ax + 8, y + 4); }
  N.rows = m.map((r) => r.join('')); const put = (k, x, y, v = 0, pal, own = '') => N.props.push([k, x, y, v, own, ...(pal ? [pal] : [])]);
  for (const l of placed) { const q = { id: l.id, x: l.x, y: l.y, w: l.w, d: l.d, k: l.k, s: l.s, o: l.o, ...(l.open ? { open: 1 } : {}) }; N.at[l.id] = q; lay(N, q); }
  // ---- plain houses between them
  base.forEach((y, r) => { for (const s of side[r]) for (let x = s.a + Math.floor(rnd() * 3); x < s.b - 4;) { const f = { x, y, ...plainLot(th, rnd) }, w = f.w; if (x + w - 1 <= s.b && !lotFree(N, f, x, y)) { if (rnd() < (S.fillRate ?? 0.8) * (r ? 1 : 0.65)) { N.fill.push(f); x += w + 1; } else if (S.plots && x + 8 <= s.b && !lotFree(N, { w: 9, d: 5 }, x, y)) { const g2 = grid(N); for (let j = y - 3; j <= y - 1; j++) for (let i = x; i < x + 8; i++) g2[j][i] = 'f'; keepGrid(N, g2); put('scarecrow', x + 3, y - 2); x += 10; } else x += 4; } else x++; } });
  // ---- side stairs, lamps, a square, gate and wall
  if (S.cliff) for (const c of [12, 10, 15, 18, 7]) if (top.length && x0 <= c && !lots(N).some((l) => c + 2 > l.x && c < l.x + l.w && (l.y === 31 || l.y > 16 && l.y < 24))) { const g2 = grid(N); for (let y = 17; y < 32; y++) for (const i of [c, c + 1]) g2[y][i] = y >= cl && y < cl + 3 ? 't' : 'r'; keepGrid(N, g2); break; }
  const houseOver = (x, y, w, h) => lots(N).some((l) => x < l.x + l.w && l.x < x + w && y - h < l.y && l.y - tallOf(l) < y), clear = (x, y, w = 1, d = 1, on = 'g') => { for (let j = y - d + 1; j <= y; j++) for (let i = x; i < x + w; i++) if (!N.rows[j] || !on.includes(N.rows[j][i] || '#')) return false; return !houseOver(x, y, w, d) && !N.props.some((p) => { const [a, b] = sizeOf(p[0]); return x < p[1] + a && p[1] < x + w && y - d < p[2] && p[2] - b < y; }) && !N.fences.some((f) => x + w > f[0] && x <= f[2] && y >= f[1] && y - d < f[3]); };
  const TREES = /^tree|dead|pine|plane|palm|pod|antenna/, before = (k, x, y) => TREES.test(k) && lots(N).some((l) => y > l.y && y - l.y < 5 && x + 1 >= l.x && x - 1 < l.x + l.w), tryPut = (k, x, y, v, pal, on = 'gk') => { const [a, b] = sizeOf(k); if (!before(k, x, y) && clear(x, y, a, b, TREES.test(k) ? 'g' : on)) { put(k, x, y, v, pal); return true; } return false; }; // (no tree before a door)
  const wt = S.trees || TREE_G, some = (l, i) => { let r = rnd() * l.reduce((a, t) => a + t[i], 0); for (const t of l) if ((r -= t[i]) <= 0) return t; return l[0]; };
  if (S.walk) { const P2 = (k, x, y) => { if ('rp'.includes(N.rows[y][x] || '#')) put(k, x, y); }; for (const r of base) { for (let x = 1; x < W - 2; x += 3) if (x + 1 < ax - 2 || x > ax + 7) P2('lane', x, r + 3); for (const x of [ax - 2, ax + 7]) P2('zebraV', x, r + 4); if (r > 13) P2('zebra', ax, r + 1); P2('zebra', ax, r + 5); } for (let y = 20; y < H; y += 3) if (!base.some((r) => y > r - 1 && y < r + 8)) P2('laneV', ax + 2, y); }
  if (S.cars) for (const r of base) for (let x = 4; x < W - 6; x += 7 + Math.floor(rnd() * 8)) if (x + 3 < ax - 3 || x > ax + 9) put('car', x, r + (rnd() < 0.5 ? 2 : 4), Math.floor(rnd() * 6)); if (S.cars) for (const r of base.slice(1)) { tryPut('traffic', ax - 2, r + 5); tryPut('traffic', ax + 7, r + 1); }
  for (let y = (S.cliff ? cl : 17) + 5; y < H - 6; y += 8) for (const x of [ax - 1 - (S.walk ? 0 : 0), ax + 6]) tryPut(S.lamp, x, y, Math.floor(rnd() * 12)); for (const r of S.walk ? base : base.slice(1)) for (let x = 7; x < x9 - 2; x += 15) tryPut(S.lamp, x, r + foot, Math.floor(rnd() * 12)); if (crown && !S.walk) for (const x of [ax - 4, ax + 9]) if (N.rows[16][x] === 'p') put(S.lamp, x, 16);
  const sq = base[1] + 5; if (N.rows[sq][ax - 3] === 'p') { const [a] = sizeOf(S.square); put(S.square, ax + 3 - Math.ceil(a / 2), sq + 3); let n = 0; for (const y of [sq, sq + 4]) for (const x of [ax - 3 - sizeOf(S.stall)[0], ax + 9]) tryPut(S.stall, x, y, n++); tryPut('bench', ax - 2, sq + 6); tryPut('bench', ax + 6, sq + 6); } if (!S.walk) tryPut(th === 'japan' ? 'board' : th === 'scifi' ? 'board4' : 'board3', ax - 3, (S.cliff ? cl : 15) + 4);
  if (S.deco) for (const r of base) for (let x = 5 + Math.floor(rnd() * 4); x < x9 - 2; x += 4 + Math.floor(rnd() * 6)) tryPut(S.deco[Math.floor(rnd() * S.deco.length)], x, r + foot, Math.floor(rnd() * 12)); if (S.deco) for (const l of lots(N)) if (!l.open && rnd() < 0.4) tryPut(S.deco.filter((k) => sizeOf(k)[0] === 1)[Math.floor(rnd() * S.deco.filter((k) => sizeOf(k)[0] === 1).length)] || 'barrel2', l.x + l.w, l.y, Math.floor(rnd() * 12));
  const wy = H - 4, we = S.sea ? shore(wy) - 1 : W - 1, wl = { wall: S.wall, h: 74 }; if (S.wall) { N.fences.push([0, wy, ax - 3, wy, wl, '#']); if (S.river) N.fences.push([ax + 7, wy, riverAt(wy) - 2, wy, wl, '#'], [riverAt(wy) + 3, wy, W - 1, wy, wl, '#']); else N.fences.push([ax + 7, wy, we, wy, wl, '#']); } if (S.gate) N.props.push([S.gate, ax - 2, wy, 0, '#']);
  if (S.shrine) { const sy = last - 7; put('shrine', W - 7, sy); { const g2 = grid(N); for (let y = sy + 1; y <= last; y++) for (const i of [W - 6, W - 5]) if (g2[y][i] === 'g') g2[y][i] = 'p'; keepGrid(N, g2); } put('torii', W - 8, last - 1); }
  if (S.sea) for (const r of base.slice(-2)) { const a = shore(r) + (S.quay ? 2 : 5); if (a + 5 < W - 2) { put('boat', a, r + 4, r % 3); if (S.quay && a + 11 < W) put('boat', a + 6, r, (r + 1) % 3); } }
  // ---- south of the last street
  { const g2 = grid(N), f = last + foot + 2, so = S.south ?? 'fw'; if (so[0] === 'f') for (let y = f; y < f + 4; y++) for (let x = 6; x < Math.min(18, ax - 6); x++) g2[y][x] = 'f'; if (so === 'ff') for (let y = f; y < f + 4; y++) for (let x = ax + 12; x < Math.min(ax + 26, x9 - 2); x++) g2[y][x] = 'f'; if (so.includes('w')) [[0, 2, 6], [1, 0, 8], [2, 0, 9], [3, 2, 7]].forEach(([j, a, b]) => { for (let i = a; i <= b; i++) if (ax + 12 + i < x9) g2[f + j][ax + 12 + i] = 'w'; }); if (so === 'o') for (let y = f - 1; y < f + 4; y++) for (let x = 6; x < ax - 5; x++) g2[y][x] = 'd'; keepGrid(N, g2); if (so.includes('w')) tryPut('bench', ax + 15, f - 1); if (so === 'o') { for (const x of [ax - 6, ax + 11]) tryPut('flagpole', x, 18, x); put('goal', 8, f); put('goal', ax - 11, f); put('hoop', Math.floor(ax / 2), f); } }
  // ---- green
  if (S.accent[0]) for (const [x, y] of [[ax - 4, 24], [ax + 8, 24], [ax - 7, 27], [ax + 11, 27], [ax - 5, H - 6], [ax + 9, H - 6], [ax - 6, last - 2], [ax + 10, last - 2], [6, 17], [x9 - 1, 17]]) tryPut(S.accent[0], x, y, (x + y) % 12, S.accent[1] || undefined);
  const ring = S.ring || wt; for (let x = 1; x < (S.sea ? rx : W - 2); x += S.thin ? 4 : 2) for (const y of [2, 4]) { const t = some(ring, 2); tryPut(t[0], x + (y === 4 ? 1 : 0), y + Math.floor(rnd() * 2), x % 12, t[1] || undefined); } for (let y = 7; y < wy; y += S.thin ? 4 : 2) for (const x of S.sea ? [1] : [1, W - 2]) { const t = some(ring, 2); tryPut(t[0], x - (x > 9 && rnd() < 0.5 ? 1 : 0), y, y % 12, t[1] || undefined); }
  const sc = S.scatter || GREEN, tw = S.dense ? 45 : S.thin ? 6 : 14, all = sc.reduce((a, t) => a + t[0], 0); for (let k = 0; k < W * (S.rare ? 2.5 : S.thin ? 12 : 26); k++) { const x = 3 + Math.floor(rnd() * (W - 6)), y = 6 + Math.floor(rnd() * (H - 11)), isT = rnd() * (all + tw) < tw; if (!clear(x - 1, y + 1, 3, 3)) continue; if (isT) { const t = some(wt, 2); if (!before('tree', x, y)) tryPut(t[0], x, y, k % 12, t[1] || undefined); } else { const t = some(sc, 0); tryPut(t[1], x, y, k % 12); } }
  for (let g = 0; g < 30 && !townSound(N); g++) { const s = flood(N), bad = lots(N).find((l) => { const [x, y] = frontOf(l); return !s.has(y * 1000 + x) && !s.has(y * 1000 + x + 1); }); const [x, y] = frontOf(bad); N.props = N.props.filter((p) => p[4] || Math.hypot(p[1] - x, p[2] - y) > 2 + g); } // (nothing before a door)
  return syncTown(N, tiles, seed);
}
function spotForLot(N, l, t) { // the free lot nearest to where the place is on the map; plain houses make way, if need be
  const cx = (((t.x ?? 50) + 7) / 100) * N.w, cy = (((t.y ?? 50) + 9) / 100) * N.h; for (const overFill of [0, 1]) for (const anyRow of [0, 1]) { let best = null; for (let y = 8; y < N.h - 6; y++) { if (!anyRow && !N.base.includes(y)) continue; for (let x = 2; x < N.w - l.w - 2; x++) { if (lotFree(N, l, x, y, { overFill })) continue; const [fx, fy] = [x + Math.floor(l.w / 2), y + 1]; if (!WALKS.includes((N.rows[fy] || '')[fx] || '')) continue; const c = Math.hypot(x + l.w / 2 - cx, (y - l.d / 2 - cy) * 1.3); if (!best || c < best.c) best = { c, x, y }; } } if (best) { N.fill = N.fill.filter((q) => !(best.x < q.x + q.w + 1 && q.x < best.x + l.w + 1 && best.y - l.d < q.y + 1 && q.y - q.d < best.y + 1)); return best; } }
  return null;
}
function grow(N) { const add = 14; N.w += add; /* the new land lies in the west, so that the river or the sea keeps its bank */ N.rows = N.rows.map((r) => { const k = 'crk'.includes(r[2]) ? r[2] : 'g', n = k.repeat(add) + r, a = r[5]; return 'rk'.includes(a) && k === 'g' ? n.slice(0, 4) + a.repeat(add + 2) + n.slice(add + 6) : n; }); for (const l of lots(N)) l.x += add; for (const p of N.props) p[1] += add; for (const f of N.fences) { f[0] = f[4].wall && f[0] === 0 ? 0 : f[0] + add; f[2] += add; } N.ax += add; N.exit[0] += add; N.shift = (N.shift || 0) + add; }
function syncTown(N, tiles, seed) {
  for (const id of Object.keys(N.at)) if (!tiles.some((t) => t.id === id)) { unlay(N, N.at[id]); delete N.at[id]; }
  for (const t of tiles) { const want = lotFor(t, N.th), old = N.at[t.id], look = { o: want.o, k: t.k, s: t.s || 'm' };
    if (old && old.w === want.w && old.d === want.d && !!old.open === !!want.open && (!want.open || old.k === t.k)) { Object.assign(old, look); continue; }
    const l = { id: t.id, w: want.w, d: want.d, ...look, ...(want.open ? { open: 1 } : {}) }; let at = null;
    if (old) { unlay(N, old); delete N.at[t.id]; for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4]) { const x = old.x + Math.floor((old.w - l.w) / 2) + k; if (!lotFree(N, l, x, old.y)) { at = { x, y: old.y }; break; } } }
    for (let k = 0; k < 4 && !at; k++) { at = spotForLot(N, l, t); if (!at) grow(N); } if (!at) continue; l.x = at.x; l.y = at.y; N.at[t.id] = l; lay(N, l); pathTo(N, l); }
  return N;
}
// ---- changes by hand. Each returns '' or why it cannot be (then nothing has changed)
const tryTown = (N, f) => { const was = JSON.stringify(N), back = (why) => { const o = JSON.parse(was); for (const k of Object.keys(N)) delete N[k]; Object.assign(N, o); return why; }, r = f(); if (r) return back(r); return townSound(N) ? '' : back('Somebody could no longer reach a door.'); };
const moveLot = (N, l, x, y) => tryTown(N, () => { const why = lotFree(N, l, x, y, { me: l }); if (why) return why; if (!WALKS.includes((N.rows[y + 1] || '')[x + Math.floor(l.w / 2)] || '')) return 'Nobody could get to its door there.'; if (l.id) unlay(N, l); l.x = x; l.y = y; if (l.id) lay(N, l); else clearLot(N, l); pathTo(N, l); return ''; });
const propFree = (N, k, x, y, me) => { const [w, d] = sizeOf(k), s = solidCells(N, me); if (DRAW[k][3].wet) { for (let i = x; i < x + w; i++) if (!N.rows[y] || N.rows[y][i] !== 'w' || s.has(y * 1000 + i)) return 'A boat needs water.'; return ''; } for (let j = y - d + 1; j <= y; j++) for (let i = x; i < x + w; i++) if (!N.rows[j] || !WALKS.includes(N.rows[j][i] || '') || s.has(j * 1000 + i) || (me !== undefined && N.props.some((p) => p !== me && DRAW[p[0]][3].flat && DRAW[k][3].flat && p[1] === i && p[2] === j))) return 'There is no space for it there.'; return ''; };
const moveProp = (N, p, x, y) => tryTown(N, () => { const why = propFree(N, p[0], x, y, p); if (why) return why; p[1] = x; p[2] = y; if (p[4] && p[4] !== '#') p[4] = ''; return ''; });
const addProp = (N, k, x, y, v, pal) => tryTown(N, () => { const why = propFree(N, k, x, y, null); if (why) return why; N.props.push([k, x, y, v || 0, '', ...(pal ? [pal] : [])]); return ''; });
const paintTownCell = (N, k, x, y) => { // one block of ground; streets, grass, water, a field
  if (x < 0 || y < 0 || x >= N.w || y >= N.h - 4 || 'ctvb'.includes(N.rows[y][x])) return false; if (N.rows[y][x] === k || lots(N).some((l) => x >= l.x && x < l.x + l.w && y > l.y - l.d && y <= l.y)) return false; if (k === 'w' && solidCells(N).has(y * 1000 + x)) return false;
  N.rows[y] = N.rows[y].slice(0, x) + k + N.rows[y].slice(x + 1); if (k !== 'g') N.props = N.props.filter((p) => p[4] || p[1] !== x || p[2] !== y || !/tree|pine|plane|palm|cactus|drift|shell|bush|rock|flowers|tuft/.test(p[0])); return true; };
// what is drawn and walked on
function assembleTown(N, tiles) {
  const houses = [], areas = [], props = N.props.map((p) => { const t = p[0] === 'signpost' && tiles.find((q) => q.id === p[4]); return [p[0], p[1], p[2], p[3], { src: p, ...(p[5] ? { pal: p[5] } : {}), ...(t ? { act: t.sub ? 'Go into ' + theName(t.n) : 'Spend time at ' + theName(t.n), name: t.n, tile: t.id } : {}) }]; });
  for (const l of Object.values(N.at)) { const t = tiles.find((q) => q.id === l.id); if (!t) continue; if (l.open) areas.push({ id: t.id, n: t.n, in: 'at ' + theName(t.n), d: t.d || '', x: l.x, y: l.y - l.d + 1, w: l.w, h: l.d + 1 }); else if (l.o.cave) props.push(['cavern', l.x, l.y, 0, { src: l, act: 'Go into ' + theName(t.n), name: t.n, tile: t.id }]); else houses.push({ ...l.o, x: l.x, y: l.y, w: l.w, d: l.d, sign: SIGN[l.o.sign], n: theName(t.n), title: t.n, tile: t.id, src: l }); }
  for (const l of N.fill) houses.push({ ...l.o, x: l.x, y: l.y, w: l.w, d: l.d, src: l });
  return { th: N.th || 'japan', rows: N.rows, houses, props, fences: N.fences.map((f) => [f[0], f[1], f[2], f[3], { ...f[4], src: f }]), folk: [], areas, doors: [], exit: N.exit, start: [N.exit[0] + 3, N.h - 1.4, 'up'] };
}
// the light of the hour over the part you see; lit panes shine
function paintTown(cv, B, x0, y0, hour, sky) {
  const g = cv.getContext('2d'), a = { day: [255, 253, 246], dawn: [250, 214, 200], dusk: [236, 178, 150], night: [70, 82, 142] }[hour] || [255, 253, 246], f = { dusk: 0.5, dawn: 0.25, night: 0.95 }[hour] || 0, s = { rain: [0.74, 0.79, 0.88], storm: [0.56, 0.6, 0.72], fog: [0.88, 0.9, 0.92], snow: [0.9, 0.95, 1] }[sky] || [1, 1, 1];
  g.globalCompositeOperation = 'source-over'; g.fillStyle = `rgb(${a.map((v, i) => Math.round(v * s[i]))})`; g.fillRect(0, 0, cv.width, cv.height); if (!f) return; g.globalCompositeOperation = 'lighter';
  const glow = (x, y, r, c, q) => { x -= x0; y -= y0; if (x + r < 0 || y + r < 0 || x - r > cv.width || y - r > cv.height) return; const d = g.createRadialGradient(x, y, 2, x, y, r); d.addColorStop(0, `rgba(${c},${q})`); d.addColorStop(0.45, `rgba(${c},${q * 0.42})`); d.addColorStop(1, `rgba(${c},0)`); g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2); };
  for (const t of B.things) { if (t.y > y0 + cv.height + 200 || t.base < y0 - 200) continue; if (t.K.light) glow(t.x + t.K.light.x, t.y + t.K.light.y + 22, t.K.light.r, t.K.light.c, f); if (t.wins) { for (const [x, y] of t.wins) glow(t.x + x, t.y + y + 10, 46, [255, 196, 110], f * 0.42); if (!t.faded) { g.globalCompositeOperation = 'source-over'; g.globalAlpha = f; g.drawImage(litPanes(t), Math.round(t.x - x0), Math.round(t.y - y0)); g.globalAlpha = 1; g.globalCompositeOperation = 'lighter'; } } }
}
const panes = new Map();
function litPanes(t) { let c = panes.get(t.lit); if (!c) { c = canvas(t.cv.width, t.cv.height); const q = c.getContext('2d'), a = t.lit.getContext('2d').getImageData(0, 0, c.width, c.height), b = t.art.getContext('2d').getImageData(0, 0, c.width, c.height); for (let i = 0; i < a.data.length; i += 4) if (!a.data[i + 3] || b.data[i] + b.data[i + 1] + b.data[i + 2] <= 470) a.data[i + 3] = 0; q.putImageData(a, 0, 0); panes.set(t.lit, c); } return c; } // (only the panes that nothing hangs before)
function bakeTown(B) { // ground, flowers and the shadows under everything: one picture
  const g = B.cv.getContext('2d'); for (const t of B.things) if (t.K.flat) g.drawImage(t.cv, t.x, t.y);
  for (const t of B.things) for (const s of t.solids) { if (t.k === 'house') { if (t.low) { disc(g, 'rgba(16,10,40,.24)', s.x + s.w / 2 + 8, t.base - 4, s.w * 0.56, 8); continue; } g.fillStyle = 'rgba(16,10,40,.24)'; g.beginPath(); g.moveTo(s.x + s.w, t.base - 2); g.lineTo(s.x + s.w + 24, t.base - 14); g.lineTo(s.x + s.w + 24, t.base - s.h * 0.8); g.lineTo(s.x + s.w, t.base - s.h * 0.95); g.fill(); g.fillRect(s.x, t.base - 2, s.w, 5); } else if (t.k !== 'fence' && t.k !== 'post') disc(g, 'rgba(16,10,40,.24)', s.x + s.w / 2 + (t.tall ? 8 : 4), t.base - 5, t.k === 'lamp' ? 10 : s.w * (t.tall ? 0.95 : 0.55), t.k === 'lamp' ? 5 : t.tall ? 10 : 7); }
  return B.cv;
}
const petalsT = [];
function waterFx(g, B, cx, cy, vw, vh, now) {
  const t = now / 420; for (let y = Math.floor(cy / 16) * 16; y < cy + vh; y += 16) for (let x = Math.floor(cx / 16) * 16; x < cx + vw; x += 16) { const q = B.ground(x + 8, y + 8), s = nz(x >> 4, y >> 4); if (q === 'v') R(g, 'rgba(255,255,255,.55)', x - cx + 2 + s * 10, y - cy + ((now / 6 + s * 90) % 16), 2, 9); else if (q === 'w' && Math.sin(t + s * 40) > 0.72) { const e = x + 3 + s * 6, f = y + 4 + s * 7; if (B.ground(e + 8, f) === 'w' && !B.things.some((o) => o.k === 'house' && e > o.x && e < o.x + o.cv.width && f > o.y && f < o.base)) { R(g, 'rgba(235,250,255,.8)', e - cx, f - cy, 6, 1); R(g, 'rgba(235,250,255,.45)', e - cx + 1, f - cy + 1, 3, 1); } } }
  const fx = STY[B.th].lay.fx, C = { petal: ['#fbd5e2', '#f0a6c2'], leaf: ['#e8a83a', '#b8642a'], spark: ['#9ff4ff', '#49e0f0'] }[fx]; if (!C) return; while (petalsT.length < 30) petalsT.push({ x: Math.random() * 2000, y: Math.random() * 2000, v: 9 + Math.random() * 13, w: Math.random() * 6 }); for (const p of fx === 'petal' ? petalsT : petalsT.slice(0, 12)) { const q = now / 1000, up = fx === 'spark' ? -0.6 : 1, x = (((p.x + q * 11 + Math.sin(q + p.w) * 14 - cx) % vw) + vw) % vw, y = (((p.y + q * p.v * up - cy) % vh) + vh) % vh; R(g, Math.sin(q * 3 + p.w) > 0 ? C[0] : C[1], x, y, Math.sin(q * 2 + p.w) > 0 ? 3 : 2, 2); }
}

return { T, KINDS, STYLES, TOWNS, makeTown, syncTown, assembleTown, buildVillage, bakeTown, paintTown, waterFx, frontOf, tallOf, lots, lotFor, lotFree, moveLot, moveProp, addProp, propFree, paintTownCell, townSound, plantList, groundList, sizeOf, theName, syncPlan, normalise, assemble, usualRooms, roomOf, inRoom, doorRect, infoOf, moveWall, moveDoor, addDoor, cutDoor, mayStand, fillRoom, emptyRoom, settle, FLOOR_NAME, floorsOf, buildInterior, personSprite, paintWindow, paintLight, paintBeams, thingWords };
  })();
  // <<< interiors

  // ---------------------------------------------------------------
  // 🗺 Map: a top view of the story's places. Each place is a square you can drag where you like; a click on it
  // sends your move to the story through the NovelAI script's "Your turn" ("> You go to Selka's house.").
  // One map per story, kept in this browser.
  // ---------------------------------------------------------------
  // 👥 People on the map: random passers-by with a name of their own, to talk to.
  const MAP_NAMES = {
    fantasy: {
      f: ['Mira', 'Elowen', 'Tamsin', 'Brisa', 'Odette', 'Linnea', 'Maren', 'Ysolde', 'Petra', 'Corliss', 'Fenna', 'Hilde', 'Isaura', 'Jessamy', 'Kestrel', 'Liora', 'Nerys', 'Orla', 'Rosalind', 'Sabine', 'Thea', 'Wilhelmina', 'Zinnia', 'Greta', 'Annika', 'Dalia', 'Edda', 'Runa', 'Sunniva', 'Vesna'],
      m: ['Bram', 'Aldric', 'Corwin', 'Dunstan', 'Edric', 'Fintan', 'Garrick', 'Halvard', 'Ivo', 'Jorah', 'Kellan', 'Leofric', 'Merrick', 'Niall', 'Osric', 'Perrin', 'Quillon', 'Roderic', 'Soren', 'Tobias', 'Ulric', 'Wystan', 'Anselm', 'Benedikt', 'Cedric', 'Emeric', 'Lothar', 'Magnus', 'Rurik', 'Torsten'] },
    modern: {
      f: ['Alice', 'Bianca', 'Camila', 'Daphne', 'Elena', 'Fiona', 'Gabriela', 'Hannah', 'Ingrid', 'Julia', 'Karen', 'Larissa', 'Monica', 'Nicole', 'Olivia', 'Paula', 'Rachel', 'Sophie', 'Tessa', 'Valerie', 'Wendy', 'Yasmin', 'Zoe', 'Amanda', 'Clara', 'Diana', 'Helena', 'Irene', 'Lucia', 'Nadia'],
      m: ['Adam', 'Bruno', 'Caleb', 'Daniel', 'Ethan', 'Felix', 'Gustavo', 'Henry', 'Isaac', 'Jonas', 'Kevin', 'Lucas', 'Marcus', 'Nathan', 'Oscar', 'Patrick', 'Rafael', 'Samuel', 'Thomas', 'Victor', 'Walter', 'Xavier', 'Andre', 'Diego', 'Edgar', 'Hugo', 'Leon', 'Martin', 'Owen', 'Simon'] },
    japan: {
      f: ['Akane', 'Chiyo', 'Emi', 'Fumiko', 'Hana', 'Izumi', 'Kaede', 'Mai', 'Natsuki', 'Rin', 'Sayuri', 'Tomoe', 'Umeko', 'Yui', 'Ayame', 'Kiku', 'Mitsu', 'Nao', 'Suzu', 'Yae'],
      m: ['Daichi', 'Eiji', 'Goro', 'Haruto', 'Isamu', 'Jiro', 'Kenta', 'Masaru', 'Noboru', 'Ryota', 'Shinji', 'Takumi', 'Yasuo', 'Kazuo', 'Tetsuya', 'Hiroshi', 'Makoto', 'Renji', 'Sota', 'Genta'] },
  };
  S.MAP_NAMES = MAP_NAMES;
  const MAP_JOBS = {
    village: ['farmer', 'baker', 'blacksmith\'s apprentice', 'town guard', 'traveling merchant', 'herbalist', 'hunter', 'bard', 'carpenter', 'innkeeper\'s helper', 'shepherd', 'old storyteller', 'stable hand', 'weaver'],
    city: ['office worker', 'college student', 'barista', 'police officer', 'courier', 'street musician', 'photographer', 'taxi driver', 'journalist', 'nurse on a break', 'jogger', 'food truck cook', 'tourist', 'programmer'],
    shopping: ['shop clerk', 'shopper with too many bags', 'security guard', 'florist', 'street performer', 'fashion student', 'cafe waiter', 'bookseller', 'delivery worker', 'jeweler', 'tourist', 'toy shop owner'],
    beach: ['lifeguard', 'surfer', 'fisher', 'ice cream seller', 'tourist', 'boat mechanic', 'diver', 'beach bar bartender', 'shell collector', 'volleyball player', 'sailor', 'painter'],
    japan: ['shrine attendant', 'tea house owner', 'carpenter', 'wandering swordsman', 'monk', 'rice farmer', 'merchant', 'potter', 'fisher', 'calligrapher', 'festival drummer', 'innkeeper'],
    castle: ['town guard', 'knight', 'squire', 'court scribe', 'cloth merchant', 'stable master', 'herald', 'stonemason', 'baker', 'tax collector', 'minstrel', 'armorer'],
    snow: ['trapper', 'ice fisher', 'woodcutter', 'fur trader', 'hunter', 'innkeeper', 'sled driver', 'old storyteller', 'baker', 'mountain guide'],
    desert: ['caravan trader', 'water seller', 'spice merchant', 'camel driver', 'carpet weaver', 'town guard', 'fortune teller', 'potter', 'date farmer', 'storyteller'],
    harbor: ['sailor', 'dock worker', 'fishmonger', 'ship captain', 'net mender', 'harbour guard', 'shipwright', 'tavern cook', 'lighthouse keeper', 'smuggler in a nice coat'],
    camp: ['scout', 'camp cook', 'hunter', 'lookout guard', 'quartermaster', 'healer', 'fletcher', 'messenger', 'tracker', 'old veteran'],
    ruins: ['treasure hunter', 'wandering scholar', 'grave keeper', 'mapmaker', 'pilgrim', 'relic trader', 'hermit', 'ranger', 'stone carver'],
    farm: ['farmer', 'shepherd', 'miller', 'dairy farmer', 'beekeeper', 'farmhand', 'cart driver', 'orchard keeper', 'cook', 'horse breeder'],
    school: ['teacher', 'librarian', 'janitor', 'sports coach', 'school nurse', 'cafeteria cook', 'art teacher', 'security guard', 'music teacher', 'gardener'],
    scifi: ['engineer', 'shuttle pilot', 'android technician', 'security guard', 'trader', 'medic', 'hydroponics farmer', 'cargo loader', 'bartender', 'scientist'],
    region: ['traveling merchant', 'ranger', 'pilgrim', 'hunter', 'courier', 'wandering knight', 'mapmaker', 'herb gatherer', 'caravan guard', 'traveling bard', 'prospector', 'shepherd'],
    inside: ['cook', 'housekeeper', 'guest', 'caretaker', 'visitor', 'guard', 'servant', 'old friend of the house', 'repair worker', 'messenger'],
  };
  // 🧍 Little pixel people: everyone on the map (and you) is drawn as a small sprite. Hair, ears, skin and so on come from
  // what is known about the character (Lorebook entry or the scene's appearance tags); the rest is made up from the name, always the same.
  const MAP_HAIR_WORDS = [['dark brown', '#4a3020'], ['light brown', '#a8703a'], ['light blue', '#7fc4f0'], ['dark blue', '#2c4a9a'], ['black', '#2b2b33'], ['brown', '#7a4a2a'],
    ['brunette', '#6a4028'], ['blonde', '#e8c95a'], ['blond', '#e8c95a'], ['golden', '#e8c95a'], ['yellow', '#e8c95a'], ['auburn', '#8b3a1a'], ['ginger', '#d2691e'], ['orange', '#e07b28'],
    ['copper', '#b5612a'], ['red', '#c0392b'], ['crimson', '#b02a2a'], ['white', '#f2f2f2'], ['silver', '#c4c8d2'], ['grey', '#a9adb6'], ['gray', '#a9adb6'], ['blue', '#3f7fe0'],
    ['cyan', '#5cc8d8'], ['aqua', '#5cc8d8'], ['teal', '#3aa6a0'], ['turquoise', '#3fc0b8'], ['pink', '#f08ab8'], ['purple', '#9a6bd6'], ['violet', '#9a6bd6'], ['lavender', '#b79ae8'], ['green', '#4caf50']];
  const MAP_HAIR_RE = MAP_HAIR_WORDS.map((w) => w[0]).join('|');
  function mapLookFromText(text) {
    const t = ' ' + String(text || '').toLowerCase().replace(/\s+/g, ' ') + ' ';
    const out = { hair: '', style: '', ears: '', skin: '', beard: false, old: false, g: '' };
    const m = new RegExp('\\b(' + MAP_HAIR_RE + ')(?:[ -](?!eyes?\\b)[a-z]+){0,2}[ -]hair(?:ed)?\\b').exec(t)
      || new RegExp('\\bhair (?:is|was|are|were|of|:|colou?r:?)\\s*(?:[a-z]+ ){0,2}?(' + MAP_HAIR_RE + ')\\b').exec(t)
      || /\b(blonde|brunette)\b/.exec(t) || (/\bredhead\b/.test(t) ? [0, 'red'] : null);
    if (m) out.hair = (MAP_HAIR_WORDS.find((w) => w[0] === m[1]) || [0, ''])[1];
    if (/\b(bald|shaved head)\b/.test(t)) out.style = 'bald';
    else if (/\b(twintails?|twin tails?|pigtails?)\b/.test(t)) out.style = 'twin';
    else if (/\b(ponytail|braid|braided)\b/.test(t)) out.style = 'pony';
    else if (/\b(bob cut|bobbed hair|bob hair)\b/.test(t)) out.style = 'bob';
    else if (/\blong(?:[ -][a-z]+){0,2}[ -]hair\b/.test(t)) out.style = 'long';
    else if (/\b(short(?:[ -][a-z]+){0,2}[ -]hair|cropped hair|buzz cut)\b/.test(t)) out.style = 'short';
    if (/\b(cat[ -]?(?:girl|boy|ears|woman|man|folk)|catgirl|nekomimi|feline)\b/.test(t)) out.ears = 'cat';
    else if (/\b(fox[ -]?(?:girl|boy|ears|woman|man)|kitsune)\b/.test(t)) out.ears = 'fox';
    else if (/\b((?:wolf|dog)[ -]?(?:girl|boy|ears|woman|man)|werewolf)\b/.test(t)) out.ears = 'wolf';
    else if (/\b(?:rabbit|bunny)[ -]?(?:girl|boy|ears)\b/.test(t)) out.ears = 'rabbit';
    else if (/\b(elf|elven|pointy ears|pointed ears)\b/.test(t)) out.ears = 'elf';
    if (/\b(dark[ -]skin(?:ned)?|brown skin|ebony skin)\b/.test(t)) out.skin = 'dark';
    else if (/\b(tan(?:ned)?[ -]skin(?:ned)?|tanned|olive skin)\b/.test(t)) out.skin = 'tan';
    else if (/\b(?:pale|fair)[ -]skin(?:ned)?\b/.test(t)) out.skin = 'pale';
    out.beard = /\bbeard(?:ed)?\b/.test(t);
    out.old = /\b(old (?:man|woman)|elderly|wrinkled|grandmother|grandfather)\b/.test(t);
    out.g = /\b(1girl|girl|woman|female)\b/.test(t) ? 'f' : /\b(1boy|boy|man|male)\b/.test(t) ? 'm' : '';
    return out;
  }
  function mapSpriteLook(name, g, job, hint, color, hero) {
    let h = 2166136261;
    for (const ch of String(name || 'someone')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    const rnd = () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const t = mapLookFromText(hint);
    const j = String(job || '').toLowerCase();
    const sex = g || t.g || (rnd() < 0.5 ? 'f' : 'm');
    const r = { skin: pick(['#f6d3b3', '#f6d3b3', '#eec39a', '#eec39a', '#d9a577', '#b97f55']), hair: pick(['#2b2b33', '#4a3020', '#7a4a2a', '#7a4a2a', '#e8c95a', '#c0392b', '#d2691e', '#a8703a']),
      style: sex === 'f' ? pick(['long', 'long', 'pony', 'bob', 'twin']) : pick(['short', 'short', 'short', 'bob']), pants: pick(['#3b4a6b', '#4a3b2a', '#2f3a2f', '#5a5a66', '#6b2f3a']),
      dress: sex === 'f' && rnd() < 0.55, beard: sex === 'm' && rnd() < 0.18, shirt: color || pick(MAP_COLORS), ears: t.ears, hat: '', hero: !!hero };
    if (/\bold\b/.test(j) || t.old) { r.hair = '#c4c8d2'; if (sex === 'm') r.beard = true; }
    if (t.skin) r.skin = { dark: '#8a5a3a', tan: '#d2a074', pale: '#fbe3cf' }[t.skin];
    if (t.hair) r.hair = t.hair;
    if (t.style) r.style = t.style;
    if (hint) r.beard = t.beard; // known people only have a beard when it is said
    if (/guard|knight/.test(j)) { r.hat = 'helmet'; r.dress = false; }
    else if (/police/.test(j)) { r.hat = 'cap'; r.shirt = '#26335c'; r.pants = '#1f2847'; r.dress = false; }
    else if (/farmer|shepherd|fisher|herb gatherer/.test(j)) r.hat = 'straw';
    else if (/baker|cook\b/.test(j)) { r.hat = 'chef'; r.shirt = '#f4f1ea'; }
    else if (/monk/.test(j)) { r.style = 'bald'; r.shirt = '#d9822b'; r.dress = true; r.beard = false; }
    else if (/shrine/.test(j)) { r.shirt = '#f4f1ea'; r.pants = '#c0392b'; r.dress = false; }
    else if (/lifeguard/.test(j)) r.shirt = '#d0352b';
    return r;
  }
  // dir: down (facing you) · up (seen from behind) · left · right — frame: 0 standing, 1 and 2 walking
  function mapSpriteDraw(cv, L, dir, frame) {
    const g = cv.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, 16, 20);
    const px = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w || 1, h || 1); };
    const back = dir === 'up', sx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    const hair = L.hair, hairL = shadeHex(hair, 0.28), shirtD = shadeHex(L.shirt, -0.28);
    const furry = L.ears === 'cat' || L.ears === 'fox' || L.ears === 'wolf';
    if (furry) { const tx = sx < 0 ? 3 : 12, o = sx < 0 ? -1 : 1; px(hair, tx, 15); px(hair, tx + o, 13, 1, 2); px(L.ears === 'fox' ? '#ffffff' : hair, tx + o, 12); }
    const lf = frame === 1 ? 1 : 0, rf = frame === 2 ? 1 : 0; // the lifted foot
    const leg = L.dress ? L.skin : L.pants;
    px(leg, 5, 16, 2, 2 - lf); px(leg, 9, 16, 2, 2 - rf);
    px('#3a2a20', 5, 18 - lf, 2, 1); px('#3a2a20', 9, 18 - rf, 2, 1);
    px(L.shirt, 5, 11, 6, 5);
    if (L.dress) { px(L.shirt, 4, 14, 8, 3); px(shirtD, 4, 16, 8, 1); } else px(shirtD, 5, 15, 6, 1);
    px(L.shirt, 4, 11, 1, 3 - rf); px(L.skin, 4, 14 - rf, 1, 1); px(L.shirt, 11, 11, 1, 3 - lf); px(L.skin, 11, 14 - lf, 1, 1); // arms swing with the steps
    px(L.skin, 4, 5, 8, 6);
    g.clearRect(4, 10, 1, 1); g.clearRect(11, 10, 1, 1);
    if (!back) {
      px('#22222a', 6 + sx, 7, 1, 2); px('#22222a', 9 + sx, 7, 1, 2);
      if (L.beard) px(hair, 5, 9, 6, 2);
    }
    if (L.style !== 'bald') {
      px(hair, 5, 2, 6, 1); px(hair, 4, 3, 8, 2); px(hairL, 6, 3, 3, 1);
      if (back) px(hair, 4, 5, 8, L.style === 'short' ? 4 : 5);
      else { px(hair, 4, 5, 8, 1); px(hair, 4, 6, 1, 1); px(hair, 11, 6, 1, 1); if (sx) px(hair, sx < 0 ? 10 : 4, 6, 2, 2); }
      if (L.style === 'long') { px(hair, 3, 4, 1, 9); px(hair, 12, 4, 1, 9); if (back) px(hair, 4, 9, 8, 4); else { px(hair, 4, 6, 1, 4); px(hair, 11, 6, 1, 4); } }
      else if (L.style === 'bob') { px(hair, 3, 4, 1, 6); px(hair, 12, 4, 1, 6); if (back) px(hair, 4, 9, 8, 2); }
      else if (L.style === 'twin') { px(hair, 2, 5, 2, 7); px(hair, 12, 5, 2, 7); }
      else if (L.style === 'pony') { if (back) px(hair, 7, 9, 2, 5); else { const o = sx < 0 ? -1 : 1, bx = sx < 0 ? 2 : 12; px(hair, bx, 4, 2, 2); px(hair, bx + (o > 0 ? 1 : 0), 6, 1, 4); } }
    }
    if (L.ears === 'cat') { px(hair, 4, 1, 1, 2); px(hair, 5, 2); px(hair, 11, 1, 1, 2); px(hair, 10, 2); if (!back) { px('#f7a8b8', 4, 2); px('#f7a8b8', 11, 2); } }
    else if (L.ears === 'fox' || L.ears === 'wolf') { px(hair, 4, 0, 1, 3); px(hair, 5, 1, 1, 2); px(hair, 3, 1, 1, 2); px(hair, 11, 0, 1, 3); px(hair, 10, 1, 1, 2); px(hair, 12, 1, 1, 2); if (L.ears === 'fox') { px('#ffffff', 4, 0); px('#ffffff', 11, 0); } }
    else if (L.ears === 'rabbit') { px(hair, 5, 0, 1, 3); px(hair, 10, 0, 1, 3); if (!back) { px('#f7a8b8', 5, 1); px('#f7a8b8', 10, 1); } }
    else if (L.ears === 'elf') { px(L.skin, 3, 7); px(L.skin, 2, 6); px(L.skin, 12, 7); px(L.skin, 13, 6); }
    if (L.hat === 'straw') { px('#d9b55a', 2, 4, 12, 1); px('#e6c877', 5, 2, 6, 2); px('#b8923a', 5, 3, 6, 1); }
    else if (L.hat === 'helmet') { px('#9aa3ad', 4, 2, 8, 3); px('#c9d0d8', 5, 2, 3, 1); px('#6f7780', 4, 5, 8, 1); }
    else if (L.hat === 'cap') { px('#26335c', 4, 2, 8, 3); if (!back) { px('#1a2342', 4, 5, 8, 1); px('#e8c860', 7, 3, 2, 1); } }
    else if (L.hat === 'chef') { px('#fafafa', 5, 0, 6, 3); px('#fafafa', 4, 3, 8, 2); px('#d4d4d4', 4, 4, 8, 1); }
    // a dark line around the figure, so it reads on grass, stone and sand alike
    const im = g.getImageData(0, 0, 16, 20), a = im.data, edge = [];
    const solid = (x, y) => x >= 0 && y >= 0 && x < 16 && y < 20 && a[(y * 16 + x) * 4 + 3] > 0;
    for (let y = 0; y < 20; y++) for (let x = 0; x < 16; x++) if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) edge.push(x, y);
    for (let k = 0; k < edge.length; k += 2) px('#1c1a22', edge[k], edge[k + 1]);
    g.globalCompositeOperation = 'destination-over';
    px(L.hero ? 'rgba(61,123,255,.95)' : 'rgba(0,0,0,.38)', 3, 18, 10, 2); // the ground under the feet: blue is you
    g.globalCompositeOperation = 'source-over';
  }
  // what was last read from the Lorebook (names and looks of its characters) – kept per story
  function loreMem() {
    const all = S.GM_getValue('mapLore', null);
    const m = all && typeof all === 'object' ? all[S.storyKey() || ''] : null;
    return { names: m && Array.isArray(m.names) ? m.names : [], looks: m && m.looks && typeof m.looks === 'object' ? m.looks : {} };
  }
  function loreMemSet(names, looks) {
    let all = S.GM_getValue('mapLore', null);
    if (!all || typeof all !== 'object') all = {};
    all[S.storyKey() || ''] = { names, looks, at: Date.now() };
    const keys = Object.keys(all);
    if (keys.length > 30) for (const dead of keys.sort((a, b) => (all[a].at || 0) - (all[b].at || 0)).slice(0, keys.length - 30)) delete all[dead];
    S.GM_setValue('mapLore', all);
  }
  const mapLooksKnown = () => loreMem().looks;
  // What is known about how a named character looks: the Lorebook (read by 📚 Cast), else the appearance tags of the current scene.
  function mapHintFor(name) {
    const key = String(name || '').trim().toLowerCase();
    if (!key) return { a: '', g: '' };
    const known = mapLooksKnown()[key];
    if (known && known.a) return { a: String(known.a), g: known.g || '' };
    const cd = S.readCastData() || (S.lb && S.lb.castData) || null;
    const c = cd && (cd.c || []).find((x) => x && String(x.n || '').trim().toLowerCase() === key);
    return { a: c && c.l ? String(c.l) : '', g: (known && known.g) || '' };
  }
  const MAP_PEOPLE_MAX = 12;
  // ✨ The living map reads the hour and the weather from the latest text of the story.
  const MAP_TIME_WORDS = {
    night: /\b(night|tonight|midnight|moonlight|moonlit|the moon|starry|starlight|after dark|pitch[- ]dark)\b/g,
    dusk: /\b(dusk|sunset|twilight|evening|nightfall|sun (?:was |is )?setting)\b/g,
    dawn: /\b(dawn|sunrise|daybreak|first light|early morning)\b/g,
    day: /\b(noon|midday|morning|afternoon|sunlight|sunny|daylight|broad day|the sun (?:was |is )?(?:high|shining|bright))\b/g,
  };
  const MAP_SKY_WORDS = {
    rain: /\b(rain|rains|raining|rained|rainy|drizzle|drizzling|downpour|pouring)\b/g,
    storm: /\b(storm|thunder|thunderstorm|lightning)\b/g,
    snow: /\b(snow|snowing|snowed|snowy|snowfall|snowflakes?|blizzard)\b/g,
    fog: /\b(fog|foggy|mist|misty)\b/g,
    clear: /\b(clear sk(?:y|ies)|cloudless|sunshine|sunny|stopped raining|stopped snowing|the (?:rain|snow|storm|fog|mist) (?:had |has |finally |just |slowly )*(?:stopped|passed|ended|let up|lifted|cleared))\b/g,
  };
  function mapMoodFromStory() {
    const t = String(S.storyText() || '').slice(-2500).toLowerCase();
    const latest = (words, fallback) => {
      let best = fallback, bestAt = -1;
      for (const k of Object.keys(words)) {
        const re = words[k];
        re.lastIndex = 0;
        let m, at = -1;
        while ((m = re.exec(t))) at = m.index + m[0].length; // where the mention ends, so "the rain stopped" comes after "rain"
        if (at >= 0 && at >= bestAt) { bestAt = at; best = k; } // the one mentioned last counts ("clear" is checked last and wins a tie)
      }
      return best;
    };
    return { time: latest(MAP_TIME_WORDS, 'day'), sky: latest(MAP_SKY_WORDS, 'clear') };
  }
  const MAP_MOOD_LABEL = { night: '🌙 Night', dusk: '🌇 Evening', dawn: '🌅 Dawn', day: '☀️ Day', rain: '🌧 Rain', storm: '⛈ Storm', snow: '🌨 Snow', fog: '🌫 Fog', clear: '' };
  const MAP_HELLO = {
    met: ['Good to see you again!', 'Back already?', 'Oh, it\'s you!', 'Hello again!'],
    lore: ['There you are.', 'Hey!', 'I was hoping to see you.', '…'],
    fresh: ['Hello there!', 'Oh! A new face.', 'Need something?', 'Good day to you.', 'Hm? Yes?'],
    night: ['Out so late?', 'Careful in the dark.', 'Can\'t sleep either?'],
    dusk: ['Getting late, isn\'t it?', 'Lovely evening.'],
    dawn: ['Up early, I see.', 'Morning!'],
    rain: ['Awful weather…', 'You\'re soaked!'], storm: ['We should get inside!', 'Did you hear that thunder?'],
    snow: ['Cold enough for you?', 'Watch the ice.'], fog: ['Can barely see a thing…'],
  };
  const mapNameSet = (theme) => (/japan/.test(theme) ? 'japan' : /^(city|shopping|beach|in_modern|school|in_school|scifi|in_scifi)$/.test(theme) ? 'modern' : 'fantasy');
  S.mapNameSet = mapNameSet;
  const mapJobSet = (theme, level) => (level === 'region' ? 'region' : level === 'inside' ? (theme === 'in_school' ? 'school' : theme === 'in_scifi' ? 'scifi' : theme === 'in_cave' ? 'ruins' : 'inside') : MAP_JOBS[theme] ? theme : 'village');
  const mapPeople = () => { const rec = mapRec(mapStore()); return rec && Array.isArray(rec.people) ? rec.people : []; };
  // Every name in use: the story's characters and the people of every map.
  function mapNamesTaken() {
    const taken = new Set();
    const add = (n) => { const w = String(n || '').trim().toLowerCase().split(/\s+/)[0]; if (w) taken.add(w); };
    const cd = S.readCastData() || (S.lb && S.lb.castData) || null;
    if (cd) { add(cd.hero); for (const c of cd.c || []) add(c && c.n); }
    { const st = mapStore(); for (const rec of mapMine(st)) for (const q of rec.people || []) add(q.n); }
    for (const n of loreMem().names) add(n); // the Lorebook's characters, as last seen
    return taken;
  }
  // A random person nobody else is called like.
  function mapNewPerson(theme, level, taken) {
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    const g = Math.random() < 0.5 ? 'f' : 'm';
    const sets = [MAP_NAMES[mapNameSet(theme)], MAP_NAMES.fantasy, MAP_NAMES.modern, MAP_NAMES.japan];
    let name = '';
    for (const set of sets) { const free = set[g].filter((n) => !taken.has(n.toLowerCase())); if (free.length) { name = pick(free); break; } }
    if (!name) return null;
    taken.add(name.toLowerCase());
    return { id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36), n: name, g, job: pick(MAP_JOBS[mapJobSet(theme, level)]), c: pick(MAP_COLORS) };
  }
  const MAP_COLORS = ['#8a5a3c', '#a8443c', '#3f6fb0', '#5c8a3a', '#7a55a6', '#b08a2e', '#4a8f8f', '#6b6f7a'];
  S.MAP_COLORS = MAP_COLORS;
  const MAP_SIZES = { s: 11, m: 15, l: 21, xl: 26 }; // xl: a business of ⭐ level 4 and up
  S.MAP_SIZES = MAP_SIZES; // side of the square, in % of the board's width
  const MAP_ICONS = [[/house|home|cottage|hut|cabin/i, '🏠'], [/smith|forge/i, '⚒️'], [/tavern|inn|bar|pub/i, '🍺'], [/shop|store|market|merchant/i, '🛒'],
    [/castle|palace|keep|fort/i, '🏰'], [/temple|church|shrine|chapel/i, '⛪'], [/forest|wood|grove/i, '🌲'], [/cave|mine|dungeon/i, '🕳️'],
    [/lake|river|sea|beach|port|dock|harbor/i, '🌊'], [/mountain|hill|peak/i, '⛰️'], [/farm|field|barn/i, '🌾'], [/school|academy|library/i, '📚'],
    [/guild|hall|town|square|plaza/i, '🏛️'], [/camp|hideout|tent/i, '⛺'], [/tower/i, '🗼'], [/gate|bridge|road/i, '🚪'], [/hospital|healer|clinic/i, '⚕️']];
  MAP_ICONS.unshift([/lighthouse/i, '🗼'], [/bed|sleep|dorm/i, '🛏'], [/kitchen|pantry/i, '🍳'], [/bath|toilet|wash/i, '🛁'], [/stairs|upstairs|ladder/i, '🪜'], [/throne/i, '👑'], [/cell|prison|jail/i, '⛓'],
    [/living|lounge|sitting/i, '🛋'], [/study|library|office/i, '📚'], [/storage|cellar|attic|vault/i, '📦'], [/village|town\b|city|capital/i, '🏘']);
  const mapIconFor = (name) => (MAP_ICONS.find(([re]) => re.test(name)) || [null, '📍'])[1];
  S.mapIconFor = mapIconFor;
  // Maps are kept in one list, each with a name and the story it belongs to. A story sees its own maps only and
  // remembers which of them it is on; a story without a map starts with an empty one (and can copy another story's).
  function mapStore() {
    let st = S.GM_getValue('maps', null);
    if (st && Array.isArray(st.list)) { if (st.perStory !== 2) mapOwners(st); return st; }
    st = { list: [], link: {}, last: '' };
    // maps saved by 4.32–4.34 were kept one per story key – collect them
    try {
      const keys = typeof S.GM_listValues === 'function' ? S.GM_listValues() : ['map:default', 'map:' + (S.storyKey() || 'default')];
      for (const k of keys) {
        if (String(k).indexOf('map:') !== 0) continue;
        const m = S.GM_getValue(k, null);
        if (!m || !Array.isArray(m.tiles) || !m.tiles.length) continue;
        const id = 'm' + Date.now().toString(36) + st.list.length;
        st.list.push({ id, name: 'Map ' + (st.list.length + 1), tiles: m.tiles, here: m.here || '' });
        st.link[String(k).slice(4)] = id;
        st.last = id;
      }
    } catch (e) { /* start empty */ }
    S.GM_setValue('maps', st);
    return st;
  }
  // 📖 Every map belongs to the story it was made in; a story sees only its own maps (another story's can be copied in).
  // The maps made before this was added go, once, to the story that last used them.
  function mapOwners(st) {
    const k = S.storySure();
    if (!k) return; // not before the story can be told for sure (address id, or the tag of NovelAI script 3.26+)
    const rootOf = (rec) => { let r = rec; for (let n = 0; r && r.parent && n < 8; n++) { const up = st.list.find((x) => x.id === r.parent); if (!up) break; r = up; } return r; };
    const users = {}; // root map → the stories that used it, in the order they first did
    for (const sk of Object.keys(st.link || {})) {
      const rec = st.list.find((x) => x.id === st.link[sk]);
      if (rec) (users[rootOf(rec).id] = users[rootOf(rec).id] || []).push(sk);
    }
    // a map several stories used belongs to the story that is really built on it: the open one if it is a grown story,
    // otherwise (a story just being set up) the other story that used it most recently
    const grown = String(S.storyText() || '').length >= 1200;
    const pick = (list) => { if (!list || !list.length) return ''; if (list.length === 1) return list[0]; if (list.includes(k) && grown) return k; const rest = list.filter((x) => x !== k); return rest[rest.length - 1] || k; };
    for (const rec of st.list) {
      const list = users[rootOf(rec).id];
      if (rec.story === undefined) rec.story = pick(list);
      else if (st.perStory === 1 && list && list.length > 1) rec.story = pick(list); // 4.54 gave a shared map to whichever story was open
    }
    st.perStory = 2;
    S.GM_setValue('maps', st);
  }
  const mapMine = (st) => { const k = S.storyKey() || ''; return st.list.filter((x) => (x.story || '') === k); };
  S.mapMine = mapMine;
  // the top maps of other stories (with what is inside them), to copy from
  const mapOthers = (st) => { const k = S.storyKey() || ''; return st.list.filter((x) => (x.story || '') !== k && !(x.parent && st.list.some((y) => y.id === x.parent)) && ((x.tiles || []).length || st.list.some((y) => y.parent === x.id))); };
  function mapCopyTree(st, rootId) {
    const ids = [rootId];
    for (let grew = true; grew;) { grew = false; for (const r of st.list) if (r.parent && ids.includes(r.parent) && !ids.includes(r.id)) { ids.push(r.id); grew = true; } }
    const fresh = {};
    ids.forEach((id, i) => { fresh[id] = 'm' + Date.now().toString(36) + 'k' + i; });
    let top = null;
    for (const id of ids) {
      const src = st.list.find((x) => x.id === id);
      if (!src) continue;
      const c = JSON.parse(JSON.stringify(src));
      c.id = fresh[id];
      c.story = S.storyKey() || '';
      if (id === rootId) { c.parent = ''; c.ptile = ''; } else c.parent = fresh[c.parent] || '';
      for (const t of c.tiles || []) { if (t.sub && fresh[t.sub]) t.sub = fresh[t.sub]; else delete t.sub; }
      st.list.push(c);
      if (id === rootId) top = c;
    }
    return top;
  }
  function mapRec(st) {
    const k = S.storyKey() || '';
    const mine = st.list.filter((x) => (x.story || '') === k);
    const rec = mine.find((x) => x.id === st.link[k]) || mine.find((x) => !x.parent) || mine[0] || null;
    if (rec || S.storyKeySolid) return rec;
    // an older NovelAI script: the story cannot be told for sure (its key can drift), so the map used last is shown, as before
    return st.list.find((x) => x.id === st.link[k]) || st.list.find((x) => x.id === st.last) || st.list[0] || null;
  }
  const mapNow = () => { const r = mapRec(mapStore()); return r ? r.id : ''; };
  function getMap() {
    const rec = mapRec(mapStore());
    return rec ? { tiles: rec.tiles || [], here: rec.here || '' } : { tiles: [], here: '' };
  }
  function setMap(m) {
    const st = mapStore();
    let rec = mapRec(st);
    if (!rec) { rec = { id: 'm' + Date.now().toString(36), name: 'Map ' + (mapMine(st).length + 1), tiles: [], here: '', story: S.storyKey() || '' }; st.list.push(rec); }
    rec.tiles = m.tiles || [];
    rec.here = m.here || '';
    useMap(st, rec.id);
  }
  // Things kept with the map besides its places: how it is drawn, the town's description, a painted background.
  function mapMeta() {
    const rec = mapRec(mapStore());
    const level = rec && MAP_LEVELS[rec.level] ? rec.level : 'town';
    return { id: rec ? rec.id : 'new', look: (rec && rec.look) || 'tiles', desc: (rec && rec.desc) || '', bg: (rec && rec.bg) || '', level,
      name: rec ? rec.name : '', parent: (rec && rec.parent) || '',
      auto: rec ? rec.themeAuto === true || (rec.themeAuto === undefined && !rec.theme) : true, // ✨ the AI picks the look from the description
      theme: rec && MAP_THEMES[rec.theme] && MAP_THEMES[rec.theme].level === level ? rec.theme : MAP_LEVEL_THEME[level] };
  }
  function setMapMeta(change) {
    const st = mapStore();
    let rec = mapRec(st);
    if (!rec) { rec = { id: 'm' + Date.now().toString(36), name: 'Map ' + (mapMine(st).length + 1), tiles: [], here: '', story: S.storyKey() || '' }; st.list.push(rec); }
    Object.assign(rec, change);
    useMap(st, rec.id);
  }
  // 🔍 Zoom: a place can hold a map of its own (a town in a region, the rooms of a building).
  const MAP_DEEPER = { region: 'town', town: 'inside' };
  const MAP_WIDER = { inside: 'town', town: 'region' };
  // From the outermost map down to the current one.
  function mapPath() {
    const st = mapStore();
    const out = [];
    for (let rec = mapRec(st), n = 0; rec && n < 6; rec = st.list.find((x) => x.id === rec.parent) || null, n++) out.unshift({ id: rec.id, name: rec.name, level: MAP_LEVELS[rec.level] ? rec.level : 'town' });
    return out;
  }
  // The map inside a place, made the first time (not opened here). null for a room: the innermost level.
  function mapChild(st, cur, t) {
    let child = t.sub ? st.list.find((x) => x.id === t.sub) : null;
    if (child) return child;
    const level = MAP_LEVELS[cur.level] ? cur.level : 'town';
    const deeper = MAP_DEEPER[level];
    if (!deeper) return null;
    const kind = mapKindOf(t, level);
    const ct = MAP_THEMES[cur.theme] || MAP_THEMES.village;
    const theme = deeper === 'town' ? (mapThemeGuess(t.n + ' ' + (t.d || ''), 'town') || { r_desert: 'desert', r_snow: 'snow', r_dark: 'ruins', r_isles: 'harbor' }[cur.theme]
        || (kind === 'r_castle' ? 'castle' : kind === 'r_ruins' ? 'ruins' : kind === 'camp' ? 'camp' : kind === 'farm' ? 'farm' : 'village'))
      : ct.build === 'scifi' ? 'in_scifi' : ct.school ? 'in_school' : kind === 'cave' || ct.build === 'ruin' ? 'in_cave'
      : ct.build === 'japanese' ? 'in_japan' : ct.build === 'modern' || ct.build === 'store' ? 'in_modern' : kind === 'hall' || kind === 'tower' || ct.build === 'stone' ? 'in_stone' : 'in_wood';
    child = { id: 'm' + Date.now().toString(36) + 'c', story: cur.story || '', name: t.n, tiles: [], here: '', level: deeper, parent: cur.id, ptile: t.id, theme, themeAuto: true, desc: t.d || '' };
    st.list.push(child);
    t.sub = child.id;
    return child;
  }
  // Opens the map inside a place, making it the first time. Returns a message when it cannot.
  function mapZoomIn(tileId) {
    const st = mapStore();
    const cur = mapRec(st);
    const t = cur && (cur.tiles || []).find((x) => x.id === tileId);
    if (!t) return 'That place is gone.';
    const level = MAP_LEVELS[cur.level] ? cur.level : 'town';
    let child = t.sub ? st.list.find((x) => x.id === t.sub) : null;
    if (!child) {
      if (!MAP_DEEPER[level]) return 'A room is the innermost level.';
      child = mapChild(st, cur, t);
    }
    useMap(st, child.id);
    return '';
  }
  // Goes to the map this one lies in, making it the first time (the current map becomes one place on it).
  function mapZoomOut() {
    const st = mapStore();
    let cur = mapRec(st);
    if (!cur) { cur = { id: 'm' + Date.now().toString(36), name: 'Map 1', tiles: [], here: '', story: S.storyKey() || '' }; st.list.push(cur); }
    let parent = cur.parent ? st.list.find((x) => x.id === cur.parent) : null;
    if (!parent) {
      const wider = MAP_WIDER[MAP_LEVELS[cur.level] ? cur.level : 'town'];
      if (!wider) return 'The region is the outermost level.';
      const tid = 't' + Date.now().toString(36) + 'p';
      const ct = MAP_THEMES[cur.theme] || MAP_THEMES.village;
      parent = { id: 'm' + Date.now().toString(36) + 'p', story: cur.story || '', name: wider === 'region' ? 'Region' : 'Town', here: tid, level: wider, themeAuto: true,
        theme: wider === 'region' ? (ct.port ? 'r_isles' : ct.sea || ct.build === 'adobe' ? 'r_desert' : ct.snowy ? 'r_snow' : 'r_green')
          : cur.theme === 'in_school' ? 'school' : ct.floor === 'metal' ? 'scifi' : ct.floor === 'rock' ? 'ruins' : ct.floor === 'tatami' ? 'japan' : ct.floor === 'tile' ? 'city' : ct.floor === 'stone' ? 'castle' : 'village',
        tiles: [{ id: tid, n: cur.name, ic: mapIconFor(cur.name), c: MAP_COLORS[0], s: 'm', msg: '', d: cur.desc || '', x: 42, y: 40, sub: cur.id,
          k: wider === 'region' ? 'r_town' : '' }] };
      st.list.push(parent);
      cur.parent = parent.id;
      cur.ptile = tid;
    }
    useMap(st, parent.id);
    return '';
  }
  // This story uses this map from now on.
  function useMap(st, id) {
    const k = S.storyKey();
    if (k) st.link[k] = id;
    st.last = id;
    S.GM_setValue('maps', st);
  }
  // ---------------------------------------------------------------
  // ☠ Dungeons. A place can be HOSTILE GROUND: full of creatures and hostile people who set upon whoever walks in. It
  // does not have to be a cave – the AI reads the place's Lorebook entry and the story and decides (a bandit hideout, a
  // haunted manor, a cursed wood…), the first time you go there. A dungeon gets its own map inside the place, with the
  // areas the AI lays out, its dwellers (by how dangerous it is, 1–5) and sometimes the one who rules it. Coming close to
  // a dweller starts the fight; beating or talking down every one of them clears the place. Kept with the map:
  // tile.dz = 0 safe | 1 dungeon; rec.danger = { on, lv, why, kinds, hostiles, boss, by: 'ai' | 'guess' | 'you', filled, cleared }.
  // ---------------------------------------------------------------
  const DUNGEON = { beasts: [0, 3, 4, 5, 6, 6], hostiles: [0, 1, 2, 3, 3, 4], near: 5.5, calm: 9000, refill: 30 * 60 * 1000, gold: 30, wait: 40,
    words: /dungeon|lair\b|crypt|catacomb|tomb\b|hideout|bandit|haunted|cursed|infested|monster|goblin|\bden\b|abyss|necropolis|sewer/i };
  S.DUNGEON = DUNGEON;
  const dzOf = (rec) => (rec && rec.danger && rec.danger.on ? rec.danger : null);
  const dzLive = (rec) => { const z = dzOf(rec); return z && !z.cleared ? z : null; };
  S.dzOf = dzOf;
  // the game's own guess from the words of the place, when the AI cannot be asked
  function dzGuess(name, desc, force) {
    const w = name + ' ' + (desc || '');
    if (!force && !DUNGEON.words.test(w)) return { on: false, why: '' };
    const hostiles = /bandit|thie[fv]|hideout|robber/i.test(w) ? ['bandit'] : /cult|haunted manor|coven/i.test(w) ? ['cultist'] : /pirate|smuggler/i.test(w) ? ['pirate'] : [];
    return { on: true, lv: /abyss|necropolis|dragon|deadly/i.test(w) ? 4 : /crypt|catacomb|cursed|haunted|tomb/i.test(w) ? 3 : 2, why: '', kinds: [], hostiles, boss: null, areas: [] };
  }
  // the AI's answer, checked
  function dzClean(a) {
    if (!a.on) return { on: false, why: String(a.why || '').slice(0, 160) };
    const strs = (v, n, len) => (Array.isArray(v) ? v : []).map((x) => String(x || '').trim().slice(0, len)).filter(Boolean).slice(0, n);
    const boss = a.boss && a.boss.n ? { n: String(a.boss.n).slice(0, 30), job: String(a.boss.job || 'leader').slice(0, 40) } : null;
    return { on: true, lv: Math.max(1, Math.min(5, Number(a.lv) || 2)), why: String(a.why || '').slice(0, 160), kinds: strs(a.kinds, 3, 20).filter((k) => !S.BEAST_BY || S.BEAST_BY[k]), hostiles: strs(a.hostiles, 2, 24),
      boss: boss && !mapNamesTaken().has(boss.n.toLowerCase().split(/\s+/)[0]) ? boss : null, areas: (Array.isArray(a.areas) ? a.areas : []).filter((p) => Array.isArray(p) && p[0]).slice(0, 5) };
  }
  // Writes what a place is: on its tile, and on the map inside it (made now for a dungeon). o = { recId } or { parentId, tileId }
  function dzStore(o, res, by) {
    const st = mapStore();
    let rec = o.recId ? st.list.find((x) => x.id === o.recId) || null : null;
    const parent = st.list.find((x) => x.id === (rec ? rec.parent : o.parentId)) || null;
    const t = parent ? (parent.tiles || []).find((x) => x.id === (rec ? rec.ptile : o.tileId)) || null : null;
    if (!rec && t && t.sub) rec = st.list.find((x) => x.id === t.sub) || null;
    if (!res.on) {
      if (t) t.dz = 0;
      if (rec) { rec.people = (rec.people || []).filter((q) => !q.dz); rec.danger = { on: 0, why: res.why || '', by }; }
      S.GM_setValue('maps', st);
      return rec;
    }
    if (!rec && parent && t) rec = mapChild(st, parent, t);
    if (!rec) { if (t) { t.dz = 0; S.GM_setValue('maps', st); } return null; }
    if (t) t.dz = 1;
    rec.danger = { on: 1, lv: res.lv || 2, why: res.why || '', kinds: res.kinds || [], hostiles: res.hostiles || [], boss: res.boss || null, by, at: Date.now() };
    if ((res.areas || []).length && !(rec.tiles || []).length) rec.danger.areas = res.areas;
    S.GM_setValue('maps', st);
    return rec;
  }
  // ✨ Asks the AI what a place is (one short call; the game's own guess when it cannot be asked or does not answer).
  // o = { recId | parentId + tileId, name, desc, inside, level, force }; done(res, rec, by)
  const dzAsking = {};
  const dzKey = (o) => o.recId || o.parentId + ':' + o.tileId;
  function dzAsk(o, done) {
    const key = dzKey(o);
    if (dzAsking[key]) return false;
    const finish = (res, by) => { delete dzAsking[key]; const rec = dzStore(o, res, by); if (done) { try { done(res, rec, by); } catch (e) { /* the map was closed meanwhile */ } } };
    const local = () => finish(dzGuess(o.name, o.desc, o.force), o.force ? 'you' : 'guess');
    const id = 'fz' + Date.now().toString(36) + Math.floor(Math.random() * 1e3).toString(36);
    const names = mapKindNames(o.level);
    dzAsking[key] = 1;
    if (!S.scriptAtLeast(3, 68) || !S.sendCastRequest({ fightzone: { id, name: o.name, desc: String(o.desc || '').slice(0, 240), inside: o.inside || '', level: o.level, beasts: Object.keys(S.BEAST_BY || {}),
      kinds: Object.keys(names).map((k) => k + ' = ' + names[k]), skip: [...mapNamesTaken()].slice(0, 40), force: o.force ? 1 : 0 } })) { setTimeout(local, 0); return true; }
    let n = 0;
    const timer = setInterval(() => {
      const a = S.readMapAnswer(id);
      if (!a && ++n < DUNGEON.wait) return;
      clearInterval(timer);
      if (a && a.ok) finish(dzClean(a), o.force ? 'you' : 'ai'); else local();
    }, 1000);
    return true;
  }
  const dzStars = (z) => '★'.repeat(z.lv || 2);
  // ---------------------------------------------------------------
  // 📯 News: the world moves on while you play. Every few minutes the script is asked whether the story has gone far enough
  // since the last time (it keeps its own mark; nothing is generated until it has). Then the AI reads what was told and
  // makes one thing go wrong near you that grows out of it – a place of this town taken over, overrun or cursed (or a new
  // place just outside) – with who brings the news and what is asked: clear it, free someone held there, bring back what
  // was taken. The place becomes a ☠ dungeon with a 📜 quest on it; clearing it pays the quest too. One at a time.
  // Kept: rec.danger.quest = { title, news, giver, goal: { k, what }, gold, exp, done }; store.news = { at, titles }.
  // ---------------------------------------------------------------
  const NEWS = { every: 4 * 60 * 1000, gap: 10 * 60 * 1000, wait: 70, gold: 40, exp: 30 };
  S.NEWS = NEWS;
  let newsBusy = false;
  const newsOpen = (st) => (st || mapStore()).list.find((r) => dzLive(r) && r.danger.quest && !r.danger.quest.done) || null;
  S.newsOpen = () => { const r = newsOpen(); return r ? { place: r.name, ...r.danger.quest } : null; };
  function newsTown(st) { // the town you are in (also when you stand inside one of its places)
    let rec = mapRec(st);
    for (let k = 0; rec && rec.level === 'inside' && k < 3; k++) rec = st.list.find((x) => x.id === rec.parent);
    return rec && (rec.level === 'town' || !MAP_LEVELS[rec.level]) && !dzOf(rec) ? rec : null; // (a map without a level is a town)
  }
  function mapAddPlace(rec, name, desc) { // a new place on a free spot of a map (as the ✨ layout does)
    const ratio = 1.2, w = MAP_SIZES.m, h = w * ratio;
    const taken = (rec.tiles || []).map((t) => ({ x: t.x, y: t.y, w: MAP_SIZES[t.s] || MAP_SIZES.m, h: (MAP_SIZES[t.s] || MAP_SIZES.m) * ratio }));
    const free = (x, y) => !taken.some((o) => x < o.x + o.w + 2 && x + w + 2 > o.x && y < o.y + o.h + 3 && y + h + 3 > o.y);
    const low = mapThemeOf(rec.theme).sea ? 16 : 0;
    const spot = (col, row) => ({ x: Math.max(4, Math.min(96 - w, 6 + ((col - 1) / 4) * (88 - w))), y: Math.max(6, Math.min(92 - low - h, 8 + ((row - 1) / 3) * (82 - low - h))) });
    const order = [];
    for (let r = 1; r <= 4; r += 0.5) for (let c = 1; c <= 5; c += 0.5) order.push([c, r]);
    order.sort((a, b) => Math.max(Math.abs(b[0] - 3) / 2, Math.abs(b[1] - 2.5) / 1.5) - Math.max(Math.abs(a[0] - 3) / 2, Math.abs(a[1] - 2.5) / 1.5)); // the outskirts first
    let at = null;
    for (const [c, r] of order) { const s2 = spot(c, r); if (free(s2.x, s2.y)) { at = s2; break; } }
    if (!at) return null;
    const k = (rec.tiles || []).length;
    const tile = { id: 't' + Date.now().toString(36) + k, n: name.slice(0, 40), ic: mapIconFor(name), c: MAP_COLORS[k % MAP_COLORS.length], s: 'm', msg: '', d: String(desc || '').slice(0, 70), x: Math.round(at.x * 10) / 10, y: Math.round(at.y * 10) / 10 };
    rec.tiles = [...(rec.tiles || []), tile];
    return tile;
  }
  function newsApply(townId, a) {
    const st = mapStore();
    const town = st.list.find((x) => x.id === townId);
    const nm = String((a.place && a.place.n) || '').replace(/\s+/g, ' ').trim();
    const title = String(a.title || '').trim().slice(0, 50);
    if (!town || !nm || !title || newsOpen(st)) return false;
    const low = nm.toLowerCase();
    let t = (town.tiles || []).find((x) => x.n.toLowerCase() === low) || (town.tiles || []).find((x) => x.n.length > 3 && (x.n.toLowerCase().includes(low) || low.includes(x.n.toLowerCase())));
    const bz = S.bizGet?.();
    if (t && ((bz && bz.at && bz.at.tile === t.id) || dzLive(t.sub ? st.list.find((x) => x.id === t.sub) : null))) return false; // not your own business, not a place already hostile
    const fresh = !t;
    if (!t) t = mapAddPlace(town, nm, a.place.d);
    if (!t) return false;
    S.GM_setValue('maps', st);
    const news = String(a.news || '').slice(0, 220);
    const rec = dzStore({ parentId: town.id, tileId: t.id }, dzClean({ on: true, lv: a.lv, why: news, kinds: a.kinds, hostiles: a.hostiles, boss: a.boss, areas: a.areas }), 'ai');
    if (!rec) return false;
    const st2 = mapStore();
    const r2 = st2.list.find((x) => x.id === rec.id);
    const lv = r2.danger.lv || 2;
    const gk = a.goal && (a.goal.k === 'rescue' || a.goal.k === 'retrieve') && a.goal.what ? a.goal.k : 'clear';
    r2.danger.quest = { id: 'n' + Date.now().toString(36), title, news, giver: { n: String((a.giver && a.giver.n) || '').slice(0, 30), job: String((a.giver && a.giver.job) || '').slice(0, 40) },
      goal: { k: gk, what: gk === 'clear' ? '' : String(a.goal.what).slice(0, 50) }, gold: NEWS.gold * lv, exp: NEWS.exp * lv, at: Date.now(), done: 0 };
    st2.news = { at: Date.now(), titles: [...((st2.news && st2.news.titles) || []), title].slice(-8) };
    S.GM_setValue('maps', st2);
    const q = r2.danger.quest;
    questTell('📯 ' + (q.giver.n ? q.giver.n + (q.giver.job ? ' (' + q.giver.job + ')' : '') + ': ' : '') + news + ' 📜 New quest: ' + title + ' – ' + newsGoal(q, t.n) + '. ' + t.n + (fresh ? ' is new on the map, marked ☠' : ' is marked ☠ on the map') + ' (threat ' + dzStars(r2.danger) + '). Reward: +' + q.gold + ' 💰, +' + q.exp + ' exp.');
    if (S.mapUi && S.mapUi.redraw) { try { S.mapUi.redraw(); } catch (e) { /* closed meanwhile */ } }
    return true;
  }
  const newsGoal = (q, place) => (q.goal.k === 'rescue' ? 'free ' + q.goal.what + ', held in ' + place : q.goal.k === 'retrieve' ? 'bring back ' + q.goal.what + ' from ' + place : 'clear ' + place);
  // Asks for news. force: asked by hand (the story need not have gone further). Returns why not, or ''.
  function newsAsk(force) {
    if (newsBusy) return 'The world is being asked already…';
    if (!S.startFight) return 'News of dangerous places needs the ⚔️ NovelAI Battle add-on script.';
    if (!S.scriptAtLeast(3, 68)) return 'News needs the Story Illustrator 3.68+ and the Living World script.';
    const st = mapStore();
    const town = newsTown(st);
    if (!town || (town.tiles || []).length < 3) return 'News comes to a town with at least three places.';
    const open = newsOpen(st);
    if (open) return 'One thing at a time: ' + open.danger.quest.title + ' (' + open.name + ') is still open.';
    const meta = st.news || {};
    if (!force && Date.now() - (meta.at || 0) < NEWS.gap) return 'too soon';
    const bz = S.bizGet?.();
    const places = town.tiles.filter((t) => !(bz && bz.at && bz.at.tile === t.id)).map((t) => ({ n: t.n, d: String(t.d || '').slice(0, 60) })).slice(0, 14);
    const id = 'fn' + Date.now().toString(36);
    const names = mapKindNames('inside');
    if (!S.sendCastRequest({ fightnews: { id, town: town.name || '', places, beasts: Object.keys(S.BEAST_BY || {}), kinds: Object.keys(names).map((k) => k + ' = ' + names[k]), skip: [...mapNamesTaken()].slice(0, 40), past: (meta.titles || []).slice(-5), force: force ? 1 : 0 } })) return 'Can\'t reach the script – open the 🎨 Illustration panel.';
    newsBusy = true;
    let n = 0;
    const timer = setInterval(() => {
      const a = S.readMapAnswer(id);
      if (!a && ++n < NEWS.wait) return;
      clearInterval(timer);
      newsBusy = false;
      if (a && a.ok && !a.wait && a.title) { if (!newsApply(town.id, a) && force) questTell('📯 The news did not fit the map – try again.'); }
      else if (force) questTell(a && a.wait ? '📯 Nothing new yet – the story has to go a little further.' : '📯 No news: ' + ((a && a.err) || 'the script did not answer (Living World 1.9+ needed)') + '.');
    }, 1000);
    return '';
  }
  S.newsAsk = newsAsk;
  setInterval(() => { try { newsAsk(false); } catch (e) { /* next time */ } }, NEWS.every);
  // ⚔️ Battle asks, before a won fight is told: does this clear the dungeon you are in – and a quest on it?
  S.dzNote = (f) => {
    if (!f || !f.won) return '';
    const rec = mapRec(mapStore());
    const z = dzLive(rec);
    if (!z || !z.filled) return '';
    const ids = new Set((f.foes || []).map((e) => e.q && e.q.id));
    if ((rec.people || []).some((q) => q.dz && !ids.has(q.id))) return '';
    const q = z.quest && !z.quest.done ? z.quest : null;
    return 'With this, ' + rec.name + ' is cleared of everything hostile' + (q ? ' – ' + (q.goal.k === 'rescue' ? q.goal.what + ', who was held there, is free' : q.goal.k === 'retrieve' ? 'the protagonist recovers ' + q.goal.what : 'the task is done')
      + (q.giver && q.giver.n ? ' (' + q.giver.n + ' had asked for it)' : '') : '') + '. ';
  };
  const mapSay = (name, text) => String(text || '').trim().replace(/\{name\}/gi, name) || '';
  // ---------------------------------------------------------------
  // 🗺 The map drawn as a little top-view town: grass, trees, stone roads, and each place as a building, a market,
  // a yard, a plaza… Everything is painted with plain shapes on a small canvas that is shown enlarged with hard
  // pixels, so it reads like a tile map. What a place looks like comes from its name, its kind and its description.
  // ---------------------------------------------------------------
  const MAP_LW = 480; // the drawing is this many pixels wide, whatever the size on screen
  const MAP_KINDS = [
    ['plaza', /plaza|square|well\b|fountain|cent(er|re)\b|courtyard|bonfire/i], ['market', /market|bazaar|stalls?\b/i],
    ['yard', /training|yard|arena|barracks|practice|dojo|court\b|volleyball|playground|stadium|parking/i], ['forest', /forest|\bwoods\b|grove|jungle|thicket|\bpark\b|bamboo/i],
    ['water', /lake|pond|river|\bsea\b|beach|ocean|swamp|dock|harbou?r|\bport\b|spring/i], ['farm', /farm|field|orchard|ranch|garden|vineyard/i],
    ['cave', /cave|\bmine\b|dungeon|cavern|lair|crypt|ruins?\b/i], ['camp', /camp|hideout|tents?\b/i], ['tower', /tower|lighthouse|spire|pagoda|skyscraper|high-?rise/i],
    ['hall', /castle|palace|temple|church|shrine|cathedral|guild|hall\b|academy|school|library|manor|mansion|\bkeep\b|fort|hospital|office|station|department|mall|museum|theat(er|re)|cinema|hotel|onsen|bathhouse/i],
    ['smith', /smith|forge|garage|workshop|mechanic/i], ['tavern', /tavern|\binn\b|\bbar\b|\bpub\b|caf[eé]|restaurant|tea ?house|izakaya|ramen|diner/i],
    ['shop', /shop|store|merchant|apothecary|bakery|butcher|tailor|boutique|pharmacy|arcade|kiosk|salon/i],
    ['house', /house|home|cottage|hut|cabin|residence/i],
  ];
  const MAP_KIND_NAMES = { house: 'House', hall: 'Hall / temple / castle', smith: 'Blacksmith', tavern: 'Tavern / inn', shop: 'Shop', market: 'Market',
    yard: 'Training yard', plaza: 'Plaza with a well', forest: 'Forest', water: 'Lake / water', farm: 'Farm', cave: 'Cave / mine', camp: 'Camp', tower: 'Tower' };
  const mapKindOf = (t, level) => {
    if (t.k && mapKindNames(level)[t.k]) return t.k;
    const hit = mapKindTable(level).find(([, re]) => re.test(t.n || ''));
    return hit ? hit[0] : mapKindDefault(level);
  };
  const MAP_WORD_COLORS = [[/\bred\b|crimson|scarlet/i, '#b0403a'], [/\bblue\b|azure|navy/i, '#3f5fb0'], [/purple|violet|indigo/i, '#5a3f9a'],
    [/\bgreen\b|emerald|moss/i, '#4f8a3a'], [/orange|terracotta|clay/i, '#cf6b2e'], [/yellow|gold(en)?\b|straw|thatch/i, '#c9a53a'],
    [/white|marble|pale/i, '#d9d9d9'], [/\bgr[ae]y\b|slate|silver/i, '#8d9299'], [/black|dark|charred/i, '#3b3b44'], [/brown|wooden|timber/i, '#8a5a3c'], [/pink|rose\b/i, '#c9708f']];
  // Looks taken from the words of the name and the description.
  function mapStyleOf(t, th) {
    const text = (t.n || '') + ' ' + (t.d || '');
    const kind = mapKindOf(t, th ? th.level : 'town');
    const word = MAP_WORD_COLORS.find(([re]) => re.test(t.d || ''));
    const build = th ? th.build : 'cottage';
    // each preset has its own usual roof; a colour word in the description always wins
    const usual = build === 'stone' ? (kind === 'hall' ? '#b0403a' : kind === 'tower' ? '#3f5fb0' : '#566070') : build === 'barn' ? (kind === 'hall' ? '#5a4a40' : '#8a5a3c')
      : build === 'scifi' ? (t.c && t.c !== MAP_COLORS[0] ? t.c : '#49c6d8') : build === 'ruin' ? '#8d9299'
      : build === 'japanese' ? (kind === 'hall' ? '#2f3f4f' : '#3d4656') : build === 'hut' ? '#c9a53a'
      : build === 'cottage' && kind === 'hall' ? '#d9d9d9' : t.c || '#cf6b2e';
    const roof = word ? word[1] : usual;
    const wall = /stone|marble|granite|rock/i.test(text) || kind === 'hall' || kind === 'tower' ? 'stone'
      : /brick/i.test(text) || kind === 'tavern' ? 'brick' : /wood|timber|log|plank/i.test(text) || kind === 'smith' ? 'wood' : 'plaster';
    return { kind, roof, wall, text };
  }
  function shadeHex(hex, f) {
    const n = parseInt(String(hex).replace('#', ''), 16) || 0;
    const ch = (v) => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)));
    return 'rgb(' + ch((n >> 16) & 255) + ',' + ch((n >> 8) & 255) + ',' + ch(n & 255) + ')';
  }
  const MAP_WALLS = { stone: ['#b9bcc2', '#9a9da4'], brick: ['#a8573f', '#8a4432'], wood: ['#a9713c', '#8a5a2e'], plaster: ['#e2c9a4', '#c9ad86'] };

  // ---- 🔍 three levels of map: a REGION holds places (towns, forests…), a PLACE holds buildings, a building holds ROOMS ----
  const MAP_LEVELS = { region: { icon: '🌍', name: 'Region', verb: 'travel to ' }, town: { icon: '🏘', name: 'Place', verb: 'go to ' }, inside: { icon: '🏠', name: 'Inside', verb: 'go to ' } };
  S.MAP_LEVELS = MAP_LEVELS;
  const MAP_REGION_KINDS = [
    ['r_castle', /castle|capital|city|citadel|fortress|kingdom|palace|stronghold/i], ['r_town', /town|port|harbou?r|market|borough/i],
    ['r_ruins', /ruin|arena|battlefield|graveyard|cemetery|temple|shrine|monument/i], ['forest', /forest|\bwoods?\b|grove|jungle|thicket/i],
    ['water', /lake|pond|\bsea\b|bay|ocean|swamp|marsh|river|spring|oasis/i], ['farm', /farm|field|orchard|ranch|vineyard|plantation/i],
    ['r_mount', /mountain|peak|hill|cave|\bmine\b|cavern|volcano|cliff|canyon|pass\b/i], ['camp', /camp|hideout|tents?\b|outpost/i], ['tower', /tower|lighthouse|spire/i],
    ['r_village', /village|hamlet|settlement|home/i],
  ];
  const MAP_REGION_NAMES = { r_village: 'Village', r_town: 'Town', r_castle: 'Castle / city', r_ruins: 'Ruins / shrine', forest: 'Forest', water: 'Lake / sea', farm: 'Farmland',
    r_mount: 'Mountains / cave', camp: 'Camp', tower: 'Tower' };
  const MAP_ROOM_KINDS = [
    ['bed', /bed|sleep|dorm|quarters|guest room|nursery/i], ['kitchen', /kitchen|pantry|galley|cook/i], ['bath', /bath|toilet|wash|lavatory|onsen|shower/i],
    ['class', /class|lecture|homeroom/i], ['tech', /bridge|control|reactor|engine|\blab\b|laborator|server|cockpit|med ?bay|cryo|console|hangar/i],
    ['store', /storage|store ?room|cellar|basement|attic|closet|vault|armou?ry|warehouse|stock/i], ['study', /study|library|office|lab|archive|classroom/i],
    ['forge', /forge|smithy|workshop|furnace/i], ['bar', /\bbar\b|tavern|taproom|dining|mess hall|canteen|common room|restaurant|caf[eé]/i],
    ['counter', /counter|shop|sales|front desk|reception/i], ['stairs', /stairs|upstairs|downstairs|ladder|staircase/i],
    ['throne', /throne|altar|shrine|chapel|sanctum|audience/i], ['cell', /\bcell\b|prison|jail|dungeon|cage/i], ['garden', /garden|courtyard|balcony|terrace|yard|greenhouse/i],
    ['entry', /entrance|entry|foyer|hall|lobby|porch|corridor|genkan/i], ['living', /living|lounge|sitting|parlou?r|den\b|family room|tea room/i],
  ];
  const MAP_ROOM_NAMES = { room: 'Room', bed: 'Bedroom', kitchen: 'Kitchen', living: 'Living room', bath: 'Bathroom', store: 'Storage / cellar', study: 'Study / library', forge: 'Forge / workshop',
    bar: 'Bar / dining room', class: 'Classroom', tech: 'Control room / lab', counter: 'Shop counter', entry: 'Entrance / hall', stairs: 'Stairs', throne: 'Throne / altar', cell: 'Cell', garden: 'Garden / courtyard' };
  const mapKindTable = (level) => (level === 'region' ? MAP_REGION_KINDS : level === 'inside' ? MAP_ROOM_KINDS : MAP_KINDS);
  const mapKindNames = (level) => (level === 'region' ? MAP_REGION_NAMES : level === 'inside' ? MAP_ROOM_NAMES : MAP_KIND_NAMES);
  const mapKindDefault = (level) => (level === 'region' ? 'r_village' : level === 'inside' ? 'room' : 'house');

  // A tiny house for the region map.
  function mapTinyHouse(g, x, y, roof, s) {
    s = s || 1; const w = Math.round(8 * s), h = Math.round(7 * s);
    g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x + 1, y + h, w, 1);
    g.fillStyle = '#ead9b8'; g.fillRect(x, y + Math.round(h * 0.45), w, Math.round(h * 0.55));
    g.fillStyle = roof; g.beginPath(); g.moveTo(x - 1, y + Math.round(h * 0.5)); g.lineTo(x + w / 2, y); g.lineTo(x + w + 1, y + Math.round(h * 0.5)); g.closePath(); g.fill();
    g.fillStyle = '#5a3418'; g.fillRect(x + Math.round(w / 2) - 1, y + h - 3, 2, 3);
  }
  // 🌍 a place on the region map: a cluster of houses, a castle, mountains…
  function mapDrawRegionPlace(g, r, st, rnd, th) {
    const x = Math.round(r.x), y = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h);
    const cx = x + Math.round(w / 2), cy = y + Math.round(h / 2);
    const roofs = [st.roof, shadeHex(st.roof, -0.2), '#b0403a', '#8a5a3c', '#3f5fb0'];
    const cluster = (n, spread) => {
      const pts = [];
      for (let k = 0; k < n; k++) { const a = (k / n) * 6.283 + rnd() * 0.6, d = spread * (0.45 + rnd() * 0.55); pts.push([cx + Math.cos(a) * d * 1.2, cy + Math.sin(a) * d * 0.8]); }
      pts.sort((a, b) => a[1] - b[1]).forEach(([px, py], k) => mapTinyHouse(g, Math.round(px - 4), Math.round(py - 4), roofs[k % roofs.length], 1));
    };
    const patch = (c) => { g.fillStyle = c; g.beginPath(); g.ellipse(cx, cy + 2, w * 0.42, h * 0.34, 0, 0, 7); g.fill(); };
    switch (st.kind) {
      case 'r_town': patch('rgba(190,170,120,.75)'); cluster(7, w * 0.26); mapTinyHouse(g, cx - 5, cy - 6, st.roof, 1.4); return { x: cx, y: Math.round(cy + h * 0.36) };
      case 'r_castle': {
        patch('rgba(190,170,120,.6)');
        const s = Math.round(Math.min(w, h) * 0.5), wx = cx - Math.round(s / 2), wy = cy - Math.round(s / 2) + 2;
        g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(wx + 2, wy + s, s, 3);
        g.fillStyle = '#9a9da4'; g.fillRect(wx, wy, s, s); g.fillStyle = '#c3c6cc'; g.fillRect(wx + 3, wy + 3, s - 6, s - 6);
        g.fillStyle = '#7d8088'; for (const [tx, ty] of [[wx - 2, wy - 2], [wx + s - 4, wy - 2], [wx - 2, wy + s - 4], [wx + s - 4, wy + s - 4]]) { g.fillRect(tx, ty, 6, 6); g.fillStyle = st.roof; g.fillRect(tx + 1, ty - 2, 4, 3); g.fillStyle = '#7d8088'; }
        g.fillStyle = '#b9bcc2'; g.fillRect(cx - 5, cy - 7, 10, 12); g.fillStyle = st.roof; g.beginPath(); g.moveTo(cx - 7, cy - 7); g.lineTo(cx, cy - 15); g.lineTo(cx + 7, cy - 7); g.closePath(); g.fill();
        g.fillStyle = '#3a2a1a'; g.fillRect(cx - 2, wy + s - 5, 4, 5);
        mapTinyHouse(g, wx + 5, wy + s - 12, '#b0403a', 0.8); mapTinyHouse(g, wx + s - 12, wy + s - 12, '#8a5a3c', 0.8);
        return { x: cx, y: wy + s + 1 };
      }
      case 'r_ruins': {
        patch('rgba(150,150,140,.5)');
        for (let k = 0; k < 6; k++) { const px = cx - Math.round(w * 0.28) + Math.floor(rnd() * w * 0.56), py = cy - Math.round(h * 0.2) + Math.floor(rnd() * h * 0.4), ph = 4 + Math.floor(rnd() * 8);
          g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(px + 1, py + 1, 4, 2); g.fillStyle = '#b9bcc2'; g.fillRect(px, py - ph, 3, ph + 1); g.fillStyle = '#d9dce2'; g.fillRect(px - 1, py - ph - 1, 5, 2); }
        g.fillStyle = '#8d9299'; g.fillRect(cx - 8, cy + 6, 16, 3);
        return { x: cx, y: Math.round(cy + h * 0.3) };
      }
      case 'forest': {
        const n = Math.max(8, Math.round((w * h) / 300)); const pts = [];
        for (let k = 0; k < n; k++) pts.push([x + 6 + rnd() * (w - 12), y + 14 + rnd() * (h - 18)]);
        pts.sort((a, b) => a[1] - b[1]).forEach(([px, py]) => mapDrawTree(g, Math.round(px), Math.round(py), 0.55 + rnd() * 0.25, th.trees[Math.floor(rnd() * th.trees.length)]));
        return null;
      }
      case 'water': {
        g.fillStyle = th.ground[2]; g.beginPath(); g.ellipse(cx, cy, w / 2 - 2, h / 2 - 5, 0, 0, 7); g.fill();
        g.fillStyle = '#3f8fd8'; g.beginPath(); g.ellipse(cx, cy, w / 2 - 4, h / 2 - 7, 0, 0, 7); g.fill();
        g.fillStyle = '#5aa8ea'; g.beginPath(); g.ellipse(cx - 3, cy - 2, w / 2 - 12, h / 2 - 14, 0, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,.55)'; for (let k = 0; k < 7; k++) g.fillRect(x + 12 + Math.floor(rnd() * (w - 26)), y + 14 + Math.floor(rnd() * (h - 28)), 5, 1);
        return null;
      }
      case 'farm': {
        const cols = ['#d9c04a', '#7ab04a', '#b98a4a', '#9ac25a'];
        for (let k = 0; k < 4; k++) { const fx = x + 4 + (k % 2) * Math.round((w - 8) / 2), fy = y + 8 + Math.floor(k / 2) * Math.round((h - 16) / 2), fw = Math.round((w - 12) / 2), fh = Math.round((h - 20) / 2);
          g.fillStyle = cols[k]; g.fillRect(fx, fy, fw, fh); g.fillStyle = 'rgba(0,0,0,.12)'; for (let j = fy + 2; j < fy + fh; j += 3) g.fillRect(fx, j, fw, 1); }
        mapTinyHouse(g, cx - 5, cy - 5, '#b0403a', 1.2);
        return { x: cx, y: y + h - 6 };
      }
      case 'r_mount': {
        const snow = th.snow;
        for (const [dx, s] of [[-0.24, 0.8], [0.22, 0.9], [0, 1.15]]) { const px = cx + Math.round(w * dx), base = cy + Math.round(h * 0.28), ph = Math.round(h * 0.5 * s), pw = Math.round(w * 0.24 * s);
          g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(px + 3, base + 1, pw, 3, 0, 0, 7); g.fill();
          g.fillStyle = '#7f8086'; g.beginPath(); g.moveTo(px - pw, base); g.lineTo(px, base - ph); g.lineTo(px + pw, base); g.closePath(); g.fill();
          g.fillStyle = '#9fa0a6'; g.beginPath(); g.moveTo(px - pw, base); g.lineTo(px, base - ph); g.lineTo(px - pw * 0.1, base); g.closePath(); g.fill();
          g.fillStyle = snow ? '#ffffff' : '#f1f3f6'; g.beginPath(); g.moveTo(px - pw * 0.32, base - ph * 0.68); g.lineTo(px, base - ph); g.lineTo(px + pw * 0.32, base - ph * 0.68); g.lineTo(px + pw * 0.1, base - ph * 0.6); g.lineTo(px - pw * 0.12, base - ph * 0.72); g.closePath(); g.fill(); }
        if (/cave|mine|cavern|dungeon|lair/i.test(st.text || '')) { g.fillStyle = '#15151a'; g.beginPath(); g.ellipse(cx, cy + Math.round(h * 0.28), 5, 7, 0, Math.PI, 0); g.fill(); }
        return { x: cx, y: cy + Math.round(h * 0.3) };
      }
      case 'camp': case 'tower': return null; // drawn by the shared code
      default: patch('rgba(190,170,120,.55)'); cluster(4, w * 0.2); return { x: cx, y: Math.round(cy + h * 0.3) };
    }
  }
  // 🏠 a room of a building, seen from above: floor, walls with a door, furniture
  function mapDrawRoom(g, r, st, rnd, th) {
    const x = Math.round(r.x) + 2, y = Math.round(r.y) + 2, w = Math.round(r.w) - 4, h = Math.round(r.h) - 4;
    const cx = x + Math.round(w / 2), k = st.kind;
    const box = (bx, by, bw, bh, c) => { g.fillStyle = c; g.fillRect(Math.round(bx), Math.round(by), Math.round(bw), Math.round(bh)); };
    const disc = (dx, dy, rr, c) => { g.fillStyle = c; g.beginPath(); g.arc(dx, dy, rr, 0, 7); g.fill(); };
    // floor
    const tiled = k === 'kitchen' || k === 'bath', stone = k === 'store' || k === 'cell' || k === 'forge' || k === 'throne';
    box(x, y, w, h, k === 'garden' ? '#6ab44c' : tiled ? '#e8ecef' : stone ? '#9aa0a8' : shadeHex(th.ground[1], 0.16));
    if (tiled) { g.fillStyle = '#c9d3da'; for (let j = 0; j * 6 < h; j++) for (let i = j % 2; i * 6 < w; i += 2) g.fillRect(x + i * 6, y + j * 6, Math.min(6, w - i * 6), Math.min(6, h - j * 6)); }
    else if (stone) { g.fillStyle = 'rgba(0,0,0,.12)'; for (let i = x; i < x + w; i += 9) g.fillRect(i, y, 1, h); for (let j = y; j < y + h; j += 9) g.fillRect(x, j, w, 1); }
    else if (k === 'garden') { for (let i = 0; i < 14; i++) { g.fillStyle = ['#f2f2f2', '#ffd24a', '#e87aa8'][i % 3]; g.fillRect(x + 4 + Math.floor(rnd() * (w - 8)), y + 4 + Math.floor(rnd() * (h - 8)), 2, 2); } }
    else { g.fillStyle = 'rgba(0,0,0,.1)'; for (let j = y + 5; j < y + h; j += 6) g.fillRect(x, j, w, 1); }
    const sx = w / 66, sy = h / 66; // furniture is laid out for a 66-pixel room and stretched
    const F = (fx, fy, fw, fh, c) => box(x + fx * sx, y + fy * sy, Math.max(2, fw * sx), Math.max(2, fh * sy), c);
    const rug = (c) => { F(16, 22, 34, 24, c); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(Math.round(x + 18 * sx), Math.round(y + 24 * sy), Math.round(30 * sx), 1); g.fillRect(Math.round(x + 18 * sx), Math.round(y + 44 * sy), Math.round(30 * sx), 1); };
    const table = (fx, fy) => { disc(x + fx * sx, y + fy * sy, 6 * Math.min(sx, sy), '#8a5a2e'); disc(x + fx * sx, y + fy * sy, 4.5 * Math.min(sx, sy), '#b98450'); for (const [ax, ay] of [[-9, 0], [9, 0], [0, -9]]) disc(x + (fx + ax) * sx, y + (fy + ay) * sy, 2.2 * Math.min(sx, sy), '#6b4423'); };
    switch (k) {
      case 'bed': rug(shadeHex(st.roof, 0.35)); F(6, 6, 22, 34, '#6b4423'); F(8, 8, 18, 30, '#f4f1ea'); F(8, 18, 18, 20, st.roof); F(10, 9, 14, 7, '#ffffff'); F(31, 6, 9, 9, '#8a5a2e'); F(33, 8, 5, 3, '#ffe9a0'); F(46, 5, 16, 8, '#7a4a22'); break;
      case 'kitchen': F(4, 4, 58, 12, '#b9bcc2'); F(4, 14, 58, 2, '#8d9299'); F(8, 6, 12, 8, '#3c3c44'); disc(x + 11 * sx, y + 10 * sy, 2, '#e0564a'); disc(x + 17 * sx, y + 10 * sy, 2, '#e0564a'); F(28, 6, 12, 8, '#7fb6d9'); F(46, 5, 14, 10, '#eef0f3'); table(34, 40); break;
      case 'living': rug(shadeHex(st.roof, 0.3)); F(12, 6, 42, 12, shadeHex(st.roof, -0.2)); F(14, 8, 38, 8, st.roof); F(12, 6, 5, 12, shadeHex(st.roof, -0.35)); F(49, 6, 5, 12, shadeHex(st.roof, -0.35)); F(24, 30, 18, 9, '#8a5a2e'); F(4, 46, 8, 14, '#3c3c44'); F(6, 50, 4, 6, '#f08a2e'); disc(x + 58 * sx, y + 54 * sy, 4, '#3d8f33'); break;
      case 'bath': F(6, 6, 30, 18, '#ffffff'); F(9, 9, 24, 12, '#7fc4ea'); F(46, 6, 14, 10, '#ffffff'); disc(x + 53 * sx, y + 11 * sy, 3, '#7fc4ea'); F(48, 30, 10, 14, '#ffffff'); F(8, 40, 16, 10, st.roof); break;
      case 'store': for (let i = 0; i < 9; i++) { const fx = 5 + Math.floor(rnd() * 46), fy = 5 + Math.floor(rnd() * 40); if (i % 3 === 2) { disc(x + (fx + 5) * sx, y + (fy + 5) * sy, 5 * Math.min(sx, sy), '#7a4a22'); disc(x + (fx + 5) * sx, y + (fy + 5) * sy, 3 * Math.min(sx, sy), '#9a6a3a'); } else { F(fx, fy, 11, 11, '#8a5a2e'); F(fx + 1, fy + 1, 9, 9, '#b98450'); F(fx + 1, fy + 5, 9, 1, '#8a5a2e'); } } break;
      case 'study': F(4, 4, 58, 9, '#6b4423'); for (let i = 0; i < 13; i++) F(6 + i * 4.2, 5, 3, 7, ['#b0403a', '#3f5fb0', '#4f8a3a', '#c9a53a', '#7a55a6'][i % 5]); rug(shadeHex(st.roof, 0.3)); F(20, 26, 26, 12, '#8a5a2e'); F(22, 28, 10, 7, '#f4f1ea'); F(38, 28, 5, 5, '#ffe9a0'); F(29, 40, 8, 8, '#6b4423'); break;
      case 'forge': F(6, 5, 22, 16, '#3c3c44'); F(10, 9, 14, 9, '#f08a2e'); F(13, 11, 8, 5, '#ffd24a'); F(40, 26, 14, 7, '#55585f'); F(44, 33, 6, 5, '#3c3c44'); disc(x + 14 * sx, y + 44 * sy, 6 * Math.min(sx, sy), '#7a4a22'); disc(x + 14 * sx, y + 44 * sy, 4 * Math.min(sx, sy), '#3f8fd8'); F(46, 5, 14, 8, '#8a5a2e'); F(48, 6, 2, 6, '#c8c8d0'); F(53, 6, 2, 6, '#c8c8d0'); break;
      case 'bar': F(4, 4, 58, 6, '#6b4423'); for (let i = 0; i < 9; i++) F(7 + i * 6, 5, 3, 4, ['#7ac06a', '#e0564a', '#f0b23e'][i % 3]); F(4, 14, 58, 8, '#8a5a2e'); F(4, 14, 58, 2, '#b98450'); for (let i = 0; i < 4; i++) disc(x + (12 + i * 14) * sx, y + 26 * sy, 2.4, '#6b4423'); table(20, 44); table(48, 46); break;
      case 'counter': F(4, 4, 58, 9, '#6b4423'); for (let i = 0; i < 9; i++) F(7 + i * 6, 5, 4, 7, ['#e0564a', '#f0b23e', '#5aa0e0', '#7ac06a'][i % 4]); F(8, 24, 50, 9, '#8a5a2e'); F(8, 24, 50, 2, '#b98450'); F(14, 26, 6, 5, '#c9a53a'); F(40, 26, 10, 5, '#f4f1ea'); disc(x + 33 * sx, y + 18 * sy, 3, st.roof); break;
      case 'entry': F(24, 6, 18, 54, shadeHex(st.roof, -0.1)); F(26, 6, 14, 54, st.roof); disc(x + 9 * sx, y + 10 * sy, 4, '#3d8f33'); disc(x + 9 * sx, y + 12 * sy, 2.5, '#b0744a'); F(52, 6, 3, 14, '#6b4423'); F(49, 6, 9, 3, '#6b4423'); break;
      case 'stairs': for (let i = 0; i < 9; i++) F(18, 6 + i * 6, 30, 5, i % 2 ? '#b98450' : '#8a5a2e'); F(16, 5, 2, 56, '#5a3418'); F(48, 5, 2, 56, '#5a3418'); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx, y + 8 * sy); g.lineTo(cx - 5, y + 16 * sy); g.lineTo(cx + 5, y + 16 * sy); g.closePath(); g.fill(); break;
      case 'throne': F(26, 14, 14, 48, '#a8443c'); F(26, 14, 1, 48, '#e8c860'); F(39, 14, 1, 48, '#e8c860'); F(22, 4, 22, 5, '#8d9299'); F(27, 3, 12, 12, '#c9a53a'); F(29, 6, 8, 8, st.roof); for (const fx of [10, 52]) for (const fy of [20, 42]) { disc(x + fx * sx, y + fy * sy, 4, '#c3c6cc'); disc(x + fx * sx, y + fy * sy, 2.5, '#e4e6ea'); } break;
      case 'cell': F(6, 6, 20, 10, '#6b4423'); F(7, 7, 18, 8, '#b9b09a'); disc(x + 52 * sx, y + 12 * sy, 4, '#7a4a22'); g.fillStyle = '#3c3c44'; for (let i = x + 3; i < x + w - 2; i += 5) g.fillRect(i, Math.round(y + h * 0.72), 2, Math.round(h * 0.28)); g.fillRect(x, Math.round(y + h * 0.72), w, 2); break;
      case 'garden': mapDrawTree(g, Math.round(x + 16 * sx), Math.round(y + 26 * sy), 0.8, th.floor === 'tatami' ? 'sakura' : 'oak'); disc(x + 46 * sx, y + 22 * sy, 7 * Math.min(sx, sy), '#3f8fd8'); disc(x + 45 * sx, y + 21 * sy, 4 * Math.min(sx, sy), '#5aa8ea'); F(20, 46, 22, 5, '#8a5a2e'); break;
      case 'class': F(8, 4, 50, 4, '#2f4a3a'); F(10, 5, 46, 2, '#3f6a52'); F(27, 11, 12, 5, '#7a4a22'); for (let rr = 0; rr < 3; rr++) for (let cc = 0; cc < 4; cc++) { F(9 + cc * 13, 22 + rr * 13, 9, 5, '#c99a5a'); F(11 + cc * 13, 28 + rr * 13, 5, 3, '#5a6a8a'); } break;
      case 'tech': F(4, 4, 58, 8, '#2a3040'); for (let i = 0; i < 6; i++) F(7 + i * 9, 5, 6, 4, ['#49e0ff', '#7dffb0', '#ffb84a'][i % 3]); F(22, 28, 22, 14, '#3a4254'); F(24, 30, 18, 10, '#49e0ff'); F(26, 32, 14, 6, '#bff4ff');
        disc(x + 12 * sx, y + 50 * sy, 5 * Math.min(sx, sy), '#5a6478'); disc(x + 54 * sx, y + 50 * sy, 5 * Math.min(sx, sy), '#5a6478'); F(4, 22, 5, 30, '#2a3040'); F(5, 24, 3, 3, '#ff5a5a'); F(5, 30, 3, 3, '#7dffb0'); break;
      default: rug(shadeHex(st.roof, 0.25)); table(33, 34); F(6, 5, 16, 8, '#7a4a22'); disc(x + 56 * sx, y + 10 * sy, 4, '#3d8f33');
    }
    // walls, with the door at the bottom
    g.fillStyle = th.wallc || '#4a3422';
    g.fillRect(x - 2, y - 2, w + 4, 3); g.fillRect(x - 2, y - 2, 3, h + 4); g.fillRect(x + w - 1, y - 2, 3, h + 4); g.fillRect(x - 2, y + h - 1, w + 4, 3);
    g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x - 2, y - 2, w + 4, 1);
    g.fillStyle = shadeHex(th.ground[1], 0.16); g.fillRect(cx - 5, y + h - 1, 10, 3); // doorway
    g.fillStyle = '#7a4a22'; g.fillRect(cx - 5, y + h + 1, 2, 1); g.fillRect(cx + 3, y + h + 1, 2, 1);
    return { x: cx, y: y + h + 2 };
  }

  // ---- 🎨 presets: the same places, another world. A preset sets the ground, the roads, the plants and how buildings look. ----
  const MAP_THEMES = {
    village: { name: '🌳 Grassy village', ground: ['#5aa63c', '#63b244', '#4f9835'], level: 'town', edge: 'ring', road: 'cobble', rw: 12, build: 'cottage', trees: ['oak'],
      eg: 'a small town with a town hall in the north, a plaza with a well in the middle, a market to the west, a blacksmith to the east, a training yard in the south',
      paint: 'fantasy village, green grass, cobblestone paths, cottage rooftops, trees' },
    city: { name: '🏙 Modern city', ground: ['#a9adb3', '#b3b7bd', '#9ea2a8'], level: 'town', edge: 'street', road: 'asphalt', rw: 16, build: 'modern', trees: ['street'],
      eg: 'a city block with an office tower in the north, a park in the middle, apartments to the west, a cafe and a garage to the east, a sports court in the south',
      paint: 'modern city, asphalt roads, crosswalks, flat rooftops, office buildings, parked cars, street trees' },
    shopping: { name: '🛍 Shopping district', ground: ['#dccfb6', '#e5d9c2', '#d0c3a8'], level: 'town', edge: 'street', road: 'paving', rw: 14, build: 'store', trees: ['planter'],
      eg: 'a shopping street with a department store in the north, a fountain plaza in the middle, a bakery and a clothes shop to the west, a cafe and a bookstore to the east',
      paint: 'shopping district, pedestrian street, storefronts with awnings, paved plaza, fountain, benches, planters' },
    beach: { name: '🏖 Beach', ground: ['#ecd9a0', '#f4e4b4', '#e0cb8c'], level: 'town', edge: 'sea', sea: true, road: 'boardwalk', rw: 12, build: 'hut', trees: ['palm'],
      eg: 'a beach with a surf shop in the north, a beach bar to the west, a lifeguard tower to the east, a volleyball yard and a bonfire plaza near the water',
      paint: 'tropical beach, sand, turquoise ocean, waves, palm trees, wooden huts, boardwalk, parasols' },
    japan: { name: '⛩ Japanese village', ground: ['#6aa64c', '#74b056', '#5f9842'], level: 'town', edge: 'ring', road: 'gravel', rw: 12, build: 'japanese', trees: ['sakura', 'pine', 'sakura'],
      eg: 'a japanese village with a shrine in the north, a courtyard with a well in the middle, a tea house to the west, a dojo yard to the east, a koi pond in the south',
      paint: 'traditional japanese village, tiled curved roofs, torii gate, cherry blossom trees, stone paths, koi pond, lanterns' },
  };
  Object.assign(MAP_THEMES, {
    r_green: { name: '🌍 Green lands', level: 'region', edge: 'none', ground: ['#62a844', '#6cb44e', '#58993c'], road: 'dirt', rw: 6, build: 'region', trees: ['oak', 'pine', 'oak'],
      eg: 'a green valley with a castle city in the north, a village in the middle, a dark forest to the west, mountains with a mine to the east and a lake in the south',
      paint: 'fantasy world map, green plains, forests, mountains, small towns, dirt roads, lake' },
    r_desert: { name: '🏜 Desert', level: 'region', edge: 'none', ground: ['#e3c98a', '#ecd59a', '#d6ba78'], road: 'dirt', rw: 6, build: 'region', trees: ['palm'],
      eg: 'a desert with a walled city in the north, an oasis town in the middle, ruins to the west, a mountain pass to the east and a nomad camp in the south',
      paint: 'fantasy world map, desert, sand dunes, oasis, walled city, ruins, caravan roads' },
    r_snow: { name: '❄ Snowlands', level: 'region', edge: 'none', snow: true, ground: ['#e6edf2', '#f5f9fb', '#d5e0e8'], road: 'dirt', rw: 6, build: 'region', trees: ['pine'],
      eg: 'a frozen land with a fortress in the north, a fishing village in the middle, a pine forest to the west, high mountains to the east and a frozen lake in the south',
      paint: 'fantasy world map, snow, frozen lake, pine forests, mountains, small villages' },
    in_wood: { name: '🏠 Wooden house', level: 'inside', edge: 'walls', floor: 'planks', wallc: '#4a3422', ground: ['#b98a55', '#c39661', '#a87a48'], road: 'carpet', rw: 8, build: 'inside', trees: ['oak'],
      eg: 'a house with an entrance hall in the south, a living room in the middle, a kitchen to the west, a bedroom to the east and a storage room in the north',
      paint: 'top-down house interior floor plan, wooden floors, rooms with furniture, walls' },
    in_stone: { name: '🏰 Stone hall', level: 'inside', edge: 'walls', floor: 'stone', wallc: '#33373f', ground: ['#868c94', '#929aa2', '#787e86'], road: 'carpet', rw: 8, build: 'inside', trees: ['oak'],
      eg: 'a castle with a throne room in the north, a great hall in the middle, an armory to the west, a library to the east and cells in the south',
      paint: 'top-down castle interior floor plan, stone floors, throne room, pillars, red carpets' },
    in_modern: { name: '🏢 Modern flat', level: 'inside', edge: 'walls', floor: 'tile', wallc: '#5a5f68', ground: ['#e4ded2', '#eee9de', '#d8d1c3'], road: 'carpet', rw: 8, build: 'inside', trees: ['street'],
      eg: 'an apartment with an entrance in the south, a living room in the middle, a kitchen to the west, a bedroom and a bathroom to the east',
      paint: 'top-down modern apartment floor plan, light floors, furniture, rooms' },
    in_japan: { name: '🎎 Tatami house', level: 'inside', edge: 'walls', floor: 'tatami', wallc: '#3f2c1e', ground: ['#c8bf88', '#d4cb96', '#b9b07a'], road: 'carpet', rw: 8, build: 'inside', trees: ['sakura'],
      eg: 'a japanese house with a genkan entrance in the south, a tea room in the middle, a kitchen to the west, a bedroom to the east and a garden in the north',
      paint: 'top-down traditional japanese house floor plan, tatami mats, sliding doors, garden' },
  });
  Object.assign(MAP_THEMES, {
    castle: { name: '🏰 Castle town', level: 'town', ground: ['#93a07a', '#9dab84', '#88956f'], edge: 'rampart', road: 'cobble', rw: 13, build: 'stone', deco: 'castle', trees: ['oak'],
      eg: 'a walled town with the castle keep in the north, a market square with a well in the middle, the barracks to the west, a cathedral to the east and the gatehouse inn in the south',
      paint: 'medieval walled city, stone houses, slate roofs, castle keep, town walls, towers, banners' },
    snow: { name: '❄ Snowy village', level: 'town', snowy: true, ground: ['#eef3f7', '#fafcfd', '#dde7ee'], edge: 'ring', road: 'snow', rw: 12, build: 'cottage', deco: 'snow', trees: ['snowpine'],
      eg: 'a snowed-in village with a longhouse in the north, a frozen pond in the middle, a trapper hut to the west, a smithy to the east and a tavern in the south',
      paint: 'snowy mountain village, snow-covered roofs, pine trees, frozen pond, icicles' },
    desert: { name: '🏜 Desert town', level: 'town', ground: ['#e6cf96', '#efdaa6', '#d9c084'], edge: 'sparse', road: 'sand', rw: 12, build: 'adobe', deco: 'desert', trees: ['palm', 'cactus', 'palm'],
      eg: 'an oasis town with a domed palace in the north, a bazaar in the middle, a caravanserai to the west, a temple to the east and a well with palms in the south',
      paint: 'desert oasis town, sandstone houses, flat roofs, domes, bazaar awnings, palm trees, sand' },
    harbor: { name: '⚓ Harbour town', level: 'town', sea: true, port: true, ground: ['#a8a394', '#b3ae9f', '#9b9687'], edge: 'sea', road: 'cobble', rw: 12, build: 'cottage', deco: 'harbor', trees: ['oak'],
      eg: 'a port with the harbour master in the north, a fish market in the middle, a shipwright to the west, a sailors tavern to the east and a lighthouse by the water',
      paint: 'harbour town, docks, piers, sailing ships, warehouses, crates and barrels, lighthouse, sea' },
    camp: { name: '🏕 Forest camp', level: 'town', dense: true, ground: ['#4f8a3a', '#599544', '#457c32'], edge: 'ring', road: 'dirt', rw: 9, build: 'tent', deco: 'camp', trees: ['pine', 'pine', 'oak'],
      eg: 'a hidden camp with the leader tent in the north, a camp fire in the middle, a training yard to the west, a supply tent to the east and a lookout tower in the south',
      paint: 'hidden forest camp, tents, camp fire, log piles, tall pine trees, dirt paths' },
    ruins: { name: '🏛 Ruins', level: 'town', ground: ['#7f9a5c', '#8aa567', '#738d52'], edge: 'sparse', road: 'rubble', rw: 11, build: 'ruin', deco: 'ruins', trees: ['dead', 'oak', 'dead'],
      eg: 'old ruins with a fallen temple in the north, a broken plaza in the middle, a collapsed tower to the west, a crypt to the east and a dried-up pond in the south',
      paint: 'ancient overgrown ruins, broken columns, crumbling walls, moss, rubble, dead trees' },
    farm: { name: '🌾 Farmland', level: 'town', ground: ['#8fc25a', '#9acd65', '#84b650'], edge: 'fence', road: 'dirt', rw: 10, build: 'barn', deco: 'farm', trees: ['oak'],
      eg: 'a farm with the big barn in the north, the farmhouse in the middle, wheat fields to the west, an orchard to the east and a pond with a mill in the south',
      paint: 'countryside farm, red barn, silo, crop fields, hay bales, wooden fences, scarecrow' },
    school: { name: '🏫 School', level: 'town', school: true, ground: ['#c5cbb6', '#cfd5c0', '#bac0ab'], edge: 'street', road: 'paving', rw: 13, build: 'modern', trees: ['street'],
      eg: 'a school campus with the main building in the north, a courtyard with a fountain in the middle, the gym to the west, the library to the east and the sports field in the south',
      paint: 'school campus, main building, courtyard, sports field, gym, paved paths, trees' },
    scifi: { name: '🚀 Sci-fi colony', level: 'town', ground: ['#3a4152', '#434b5e', '#323848'], edge: 'street', road: 'neon', rw: 13, build: 'scifi', deco: 'scifi', trees: ['street'],
      eg: 'a colony with the command dome in the north, a plaza with a fountain in the middle, the hangar to the west, the med bay to the east and a neon bar in the south',
      paint: 'futuristic sci-fi colony, metal habitat modules, glass domes, neon lights, antennas, dark metal ground' },
    r_dark: { name: '🌋 Dark lands', level: 'region', lava: true, edge: 'none', ground: ['#4a3f4a', '#554958', '#3f353f'], road: 'ash', rw: 6, build: 'region', trees: ['dead'],
      eg: 'cursed lands with the dark fortress in the north, a ruined town in the middle, a dead forest to the west, a volcano to the east and a bone camp in the south',
      paint: 'dark fantasy world map, volcanic wasteland, lava pools, dead trees, black rocks, dark fortress' },
    r_isles: { name: '🏝 Islands', level: 'region', isles: true, edge: 'none', ground: ['#2f8fc4', '#3a9bd0', '#2783b6'], road: 'sail', rw: 6, build: 'region', trees: ['palm'],
      eg: 'an island sea with the port capital in the north, a fishing village in the middle, a jungle island to the west, a volcano island to the east and a pirate camp in the south',
      paint: 'fantasy sea chart, blue ocean, tropical islands, sandy shores, ship routes, palm trees' },
    in_cave: { name: '🕳 Cave / dungeon', level: 'inside', dark: true, edge: 'walls', floor: 'rock', wallc: '#231d1a', ground: ['#5f5a55', '#6a655f', '#544f4a'], road: 'dirt', rw: 8, build: 'inside', trees: ['oak'],
      eg: 'a dungeon with the boss chamber in the north, a crossroads hall in the middle, a treasure vault to the west, prison cells to the east and the entrance in the south',
      paint: 'top-down dungeon map, dark cave rock, torches, chambers and corridors, treasure' },
    in_school: { name: '🏫 School building', level: 'inside', edge: 'walls', floor: 'tile', wallc: '#5f5648', ground: ['#d9c9a3', '#e3d4b0', '#cdbd96'], road: 'carpet', rw: 8, build: 'inside', trees: ['street'],
      eg: 'a school with the entrance hall in the south, a corridor in the middle, classrooms to the west and east, the library in the north and the cafeteria beside it',
      paint: 'top-down school floor plan, classrooms with desks, corridors, library, cafeteria' },
    in_scifi: { name: '🛸 Starship / station', level: 'inside', edge: 'walls', floor: 'metal', wallc: '#1d2230', ground: ['#4a5266', '#535c72', '#414859'], road: 'neon', rw: 8, build: 'inside', trees: ['street'],
      eg: 'a starship with the bridge in the north, a central corridor in the middle, the engine room to the west, the med bay to the east and the airlock in the south',
      paint: 'top-down spaceship deck plan, metal floors, control consoles, glowing screens, corridors' },
  });
  const MAP_LEVEL_THEME = { town: 'village', region: 'r_green', inside: 'in_wood' };
  const mapThemeOf = (key) => MAP_THEMES[key] || MAP_THEMES.village;
  S.mapThemeOf = mapThemeOf;
  // A quick guess at the look from the words of a description – used until (or when) the AI does not say which look fits.
  function mapThemeGuess(desc, level) {
    const t = String(desc || '').toLowerCase();
    const pick = (list) => { const hit = list.find(([, re]) => re.test(t)); return hit ? hit[0] : ''; };
    if (level === 'region') return pick([['r_isles', /island|archipelago|\bisles?\b|pirate|\bsea\b|ocean|atoll/], ['r_dark', /volcan|lava|cursed|dark lands?|wasteland|demon|undead|hell|blight|ash\b/],
      ['r_desert', /desert|dunes?\b|\bsand|oasis|savanna/], ['r_snow', /snow|\bice\b|frozen|tundra|glacier|winter|arctic/]]);
    if (level === 'inside') return pick([['in_scifi', /starship|spaceship|space station|\bship'?s? bridge|airlock|reactor|sci-?fi|cyber|android|colony|\blab\b|laboratory/],
      ['in_school', /school|classroom|academy|campus|dormitor|college|university/], ['in_cave', /\bcave|cavern|dungeon|\bmine\b|crypt|catacomb|lair|sewer|tomb/],
      ['in_japan', /japan|ninja|dojo|shrine|tatami|samurai|shinobi|ryokan/], ['in_modern', /modern|office|apartment|hospital|mall|\bshop|station|hotel/],
      ['in_stone', /castle|temple|tower|stone|fortress|cathedral|palace|keep\b/]]);
    return pick([['scifi', /sci-?fi|space|colony|cyber|futuristic|android|starport|neon|mech\b/], ['school', /school|campus|academy|college|university/],
      ['japan', /japan|ninja|samurai|shinobi|kunoichi|shrine|dojo|pagoda|torii|sakura|\bedo\b|hidden village|onsen/],
      ['snow', /snow|frozen|\bice\b|icy|winter|frost|glacier|tundra/], ['desert', /desert|oasis|dunes?\b|bazaar|sandstone|caravan/],
      ['harbor', /harbou?r|\bport\b|docks?\b|shipyard|wharf|pier\b|fishing (town|village)|pirate/], ['beach', /beach|island|seaside|tropical|\bsurf|lagoon|resort/],
      ['castle', /castle|fortress|citadel|walled|capital|kingdom|stronghold|\bkeep\b|royal|medieval city/], ['ruins', /ruin|abandoned|ancient|forgotten|graveyard|cemetery|overgrown/],
      ['camp', /\bcamp\b|hideout|bandit|encampment|tents?\b|outpost|nomad/], ['farm', /farm|ranch|countryside|orchard|vineyard|pasture|fields\b/],
      ['shopping', /\bmall\b|shopping|boutique|storefront|market street|arcade/], ['city', /\bcity\b|modern|skyscraper|office|apartment|subway|downtown|metropolis|suburb/]]);
  }
  // What the AI is offered to choose from: the looks of one level, each with a few words on what it shows.
  const mapLookChoices = (level) => Object.keys(MAP_THEMES).filter((k) => MAP_THEMES[k].level === level)
    .map((k) => k + ' = ' + MAP_THEMES[k].name.replace(/^\S+\s/, '') + ' (' + String(MAP_THEMES[k].paint || '').slice(0, 52).replace(/,[^,]*$/, '') + ')');

  function mapDrawTree(g, x, y, s, type) {
    s = s || 1;
    g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(x + 1, y + 1, 7 * s, 3 * s, 0, 0, 7); g.fill();
    if (type === 'palm') {
      g.strokeStyle = '#8a6a3a'; g.lineWidth = Math.max(2, 2.4 * s); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 3 * s, y - 8 * s, x + 1 * s, y - 15 * s); g.stroke();
      const tx = x + 1 * s, ty = y - 15 * s;
      for (const [dx, dy, c] of [[-9, 2, '#2f8a3a'], [9, 2, '#2f8a3a'], [-7, -5, '#3da548'], [7, -5, '#3da548'], [0, -8, '#55bf55'], [-3, 5, '#2a7a33'], [4, 5, '#2a7a33']]) {
        g.strokeStyle = c; g.lineWidth = Math.max(2, 2.6 * s); g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + dx * 0.5 * s, ty + (dy - 4) * 0.6 * s, tx + dx * s, ty + dy * s); g.stroke();
      }
      g.fillStyle = '#6b4a22'; g.beginPath(); g.arc(tx, ty + 1, 1.6 * s, 0, 7); g.fill();
      return;
    }
    if (type === 'pine') {
      g.fillStyle = '#5a3a1e'; g.fillRect(Math.round(x - 1 * s), Math.round(y - 4 * s), Math.round(2 * s), Math.round(5 * s));
      for (const [k, c] of [[0, '#1f5a2c'], [1, '#27703a'], [2, '#318646']]) { const yy = y - (4 + k * 5) * s, w = (8 - k * 2) * s;
        g.fillStyle = c; g.beginPath(); g.moveTo(x - w, yy); g.lineTo(x, yy - 8 * s); g.lineTo(x + w, yy); g.closePath(); g.fill(); }
      return;
    }
    if (type === 'snowpine') {
      g.fillStyle = '#5a3a1e'; g.fillRect(Math.round(x - 1 * s), Math.round(y - 4 * s), Math.round(2 * s), Math.round(5 * s));
      for (const [k, c] of [[0, '#1f5a3c'], [1, '#27704a'], [2, '#318656']]) { const yy = y - (4 + k * 5) * s, w = (8 - k * 2) * s;
        g.fillStyle = c; g.beginPath(); g.moveTo(x - w, yy); g.lineTo(x, yy - 8 * s); g.lineTo(x + w, yy); g.closePath(); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x - w * 0.55, yy - 3.2 * s); g.lineTo(x, yy - 8 * s); g.lineTo(x + w * 0.55, yy - 3.2 * s); g.closePath(); g.fill(); }
      return;
    }
    if (type === 'dead') {
      g.strokeStyle = '#4a3a30'; g.lineWidth = Math.max(1.5, 2 * s); g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 12 * s); g.stroke();
      g.lineWidth = 1; for (const [dx, dy, by] of [[-6, -5, -7], [6, -6, -9], [-4, -4, -11], [5, -3, -12]]) { g.beginPath(); g.moveTo(x, y + by * s); g.lineTo(x + dx * s, y + (by + dy) * s); g.stroke(); }
      return;
    }
    if (type === 'cactus') {
      g.fillStyle = '#3f8a4a'; g.fillRect(Math.round(x - 1.5 * s), Math.round(y - 12 * s), Math.round(3 * s), Math.round(13 * s));
      g.fillRect(Math.round(x - 5 * s), Math.round(y - 8 * s), Math.round(4 * s), Math.round(2 * s)); g.fillRect(Math.round(x - 5 * s), Math.round(y - 11 * s), Math.round(2 * s), Math.round(4 * s));
      g.fillRect(Math.round(x + 1 * s), Math.round(y - 6 * s), Math.round(4 * s), Math.round(2 * s)); g.fillRect(Math.round(x + 3.5 * s), Math.round(y - 10 * s), Math.round(2 * s), Math.round(5 * s));
      g.fillStyle = '#5fb46a'; g.fillRect(Math.round(x - 1.5 * s), Math.round(y - 12 * s), 1, Math.round(13 * s));
      return;
    }
    if (type === 'street' || type === 'planter') {
      g.fillStyle = type === 'planter' ? '#b0744a' : '#6f757c'; g.fillRect(Math.round(x - 4 * s), Math.round(y - 3 * s), Math.round(8 * s), Math.round(5 * s));
      g.fillStyle = '#5a3a1e'; g.fillRect(Math.round(x - 1), Math.round(y - 8 * s), 2, Math.round(6 * s));
      g.fillStyle = '#2f7a34'; g.beginPath(); g.arc(x, y - 11 * s, 6 * s, 0, 7); g.fill();
      g.fillStyle = '#49a04a'; g.beginPath(); g.arc(x - 1 * s, y - 12 * s, 4 * s, 0, 7); g.fill();
      return;
    }
    const sak = type === 'sakura';
    g.fillStyle = sak ? '#5a3a2a' : '#6b4423'; g.fillRect(Math.round(x - 1.5 * s), Math.round(y - 5 * s), Math.round(3 * s), Math.round(6 * s));
    g.fillStyle = sak ? '#d9789c' : '#2c6e27'; g.beginPath(); g.arc(x, y - 11 * s, 8 * s, 0, 7); g.fill();
    g.fillStyle = sak ? '#f0a3bf' : '#3d8f33'; g.beginPath(); g.arc(x - 1 * s, y - 12.5 * s, 6 * s, 0, 7); g.fill();
    g.fillStyle = sak ? '#ffd3e2' : '#5ab446'; g.beginPath(); g.arc(x - 2.5 * s, y - 14 * s, 3 * s, 0, 7); g.fill();
  }
  function mapDrawBush(g, x, y) {
    g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(x, y + 2, 5, 2, 0, 0, 7); g.fill();
    g.fillStyle = '#2f7a2a'; g.beginPath(); g.arc(x, y - 2, 5, 0, 7); g.fill();
    g.fillStyle = '#4da53e'; g.beginPath(); g.arc(x - 1, y - 3, 3, 0, 7); g.fill();
  }
  function mapCobble(g, x, y, w, h, rnd, light) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    g.fillStyle = light ? '#b8b8b8' : '#9c9c9c'; g.fillRect(x, y, w, h);
    const n = Math.round((w * h) / 22);
    for (let i = 0; i < n; i++) {
      g.fillStyle = rnd() < 0.5 ? (light ? '#a6a6a6' : '#8a8a8a') : (light ? '#c9c9c9' : '#adadad');
      g.fillRect(x + Math.floor(rnd() * Math.max(1, w - 2)), y + Math.floor(rnd() * Math.max(1, h - 1)), 3, 2);
    }
  }
  // A stretch of road in the preset's material.
  function mapRoad(g, r, rnd, kind) {
    const x = Math.round(r.x), y = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h);
    const along = w >= h; // runs left-right
    if (kind === 'asphalt') {
      g.fillStyle = '#4b4e56'; g.fillRect(x, y, w, h);
      for (let i = 0; i < (w * h) / 60; i++) { g.fillStyle = rnd() < 0.5 ? '#555962' : '#42454c'; g.fillRect(x + Math.floor(rnd() * w), y + Math.floor(rnd() * h), 2, 1); }
      g.fillStyle = '#e9e4c8';
      if (along) for (let i = x + 4; i < x + w - 6; i += 12) g.fillRect(i, y + Math.floor(h / 2), 6, 1);
      else for (let j = y + 4; j < y + h - 6; j += 12) g.fillRect(x + Math.floor(w / 2), j, 1, 6);
    } else if (kind === 'paving') {
      g.fillStyle = '#c98a66'; g.fillRect(x, y, w, h);
      g.fillStyle = '#b3744f';
      for (let j = y; j < y + h; j += 4) g.fillRect(x, j, w, 1);
      for (let j = y, k = 0; j < y + h; j += 4, k++) for (let i = x + (k % 2 ? 4 : 0); i < x + w; i += 8) g.fillRect(i, j, 1, 4);
    } else if (kind === 'boardwalk') {
      g.fillStyle = '#c29a62'; g.fillRect(x, y, w, h);
      g.fillStyle = '#9c7743';
      if (along) for (let i = x + 3; i < x + w; i += 4) g.fillRect(i, y, 1, h); else for (let j = y + 3; j < y + h; j += 4) g.fillRect(x, j, w, 1);
      g.fillStyle = '#dcb984'; if (along) g.fillRect(x, y, w, 1); else g.fillRect(x, y, 1, h);
    } else if (kind === 'gravel') {
      g.fillStyle = '#d3ccba'; g.fillRect(x, y, w, h);
      for (let i = 0; i < (w * h) / 16; i++) { g.fillStyle = rnd() < 0.5 ? '#bfb8a4' : '#e3dccb'; g.fillRect(x + Math.floor(rnd() * w), y + Math.floor(rnd() * h), 1, 1); }
      g.fillStyle = '#9a9488';
      if (along) for (let i = x + 5; i < x + w - 5; i += 11) g.fillRect(i, y + Math.floor(h / 2) - 2, 6, 4);
      else for (let j = y + 5; j < y + h - 5; j += 11) g.fillRect(x + Math.floor(w / 2) - 2, j, 4, 6);
    } else if (kind === 'dirt') {
      g.fillStyle = '#c9a66b'; g.fillRect(x, y, w, h);
      for (let i = 0; i < (w * h) / 14; i++) { g.fillStyle = rnd() < 0.5 ? '#b8935a' : '#d9b87e'; g.fillRect(x + Math.floor(rnd() * w), y + Math.floor(rnd() * h), 2, 1); }
    } else if (kind === 'snow' || kind === 'sand' || kind === 'ash') {
      const c = kind === 'snow' ? ['#d3e0ea', '#c0d0dc', '#e8f0f6'] : kind === 'sand' ? ['#d9bd84', '#c9aa6e', '#e8d09c'] : ['#6b5f5e', '#5c5150', '#7c706e'];
      g.fillStyle = c[0]; g.fillRect(x, y, w, h);
      for (let i = 0; i < (w * h) / 14; i++) { g.fillStyle = rnd() < 0.5 ? c[1] : c[2]; g.fillRect(x + Math.floor(rnd() * w), y + Math.floor(rnd() * h), 2, 1); }
    } else if (kind === 'rubble') {
      mapCobble(g, x, y, w, h, rnd, false);
      for (let i = 0; i < (w * h) / 55; i++) { g.fillStyle = rnd() < 0.6 ? '#7f9a5c' : '#738d52'; g.fillRect(x + Math.floor(rnd() * Math.max(1, w - 3)), y + Math.floor(rnd() * Math.max(1, h - 2)), 3 + Math.floor(rnd() * 3), 2); } // grass through the stones
    } else if (kind === 'neon') {
      g.fillStyle = '#262b38'; g.fillRect(x, y, w, h);
      g.fillStyle = '#313849'; if (along) for (let i = x + 5; i < x + w; i += 10) g.fillRect(i, y, 1, h); else for (let j = y + 5; j < y + h; j += 10) g.fillRect(x, j, w, 1);
      g.fillStyle = '#49e0ff'; if (along) for (let i = x + 3; i < x + w - 5; i += 11) g.fillRect(i, y + Math.floor(h / 2), 6, 1); else for (let j = y + 3; j < y + h - 5; j += 11) g.fillRect(x + Math.floor(w / 2), j, 1, 6);
    } else if (kind === 'sail') { // a ship route: a dotted line over the water
      g.fillStyle = 'rgba(255,255,255,.8)'; if (along) for (let i = x + 2; i < x + w - 3; i += 8) g.fillRect(i, y + Math.floor(h / 2), 4, 1); else for (let j = y + 2; j < y + h - 3; j += 8) g.fillRect(x + Math.floor(w / 2), j, 1, 4);
    } else if (kind === 'carpet') {
      g.fillStyle = '#a8443c'; g.fillRect(x, y, w, h);
      g.fillStyle = '#e8c860'; if (along) { g.fillRect(x, y + 1, w, 1); g.fillRect(x, y + h - 2, w, 1); } else { g.fillRect(x + 1, y, 1, h); g.fillRect(x + w - 2, y, 1, h); }
    } else mapCobble(g, x, y, w, h, rnd, false);
  }
  const MAP_ROAD_EDGE = { snow: '#b3c5d3', sand: '#b89a62', ash: '#463c3c', rubble: '#6f7a5c', neon: '#49c6d8', sail: 'rgba(0,0,0,0)', cobble: '#6f7a5c', asphalt: '#d9dbdf', paving: '#8f5f42', boardwalk: '#8a6a3c', gravel: '#8f8a78', dirt: '#a8854f', carpet: '#6b2a24' };
  function mapSand(g, x, y, w, h, rnd) {
    g.fillStyle = '#c9b46a'; g.fillRect(x - 1, y - 1, w + 2, h + 2);
    g.fillStyle = '#e8d690'; g.fillRect(x, y, w, h);
    for (let i = 0; i < (w * h) / 40; i++) { g.fillStyle = rnd() < 0.5 ? '#dcc77c' : '#f2e3a6'; g.fillRect(x + Math.floor(rnd() * (w - 1)), y + Math.floor(rnd() * (h - 1)), 2, 1); }
  }
  function mapFence(g, x, y, w, h, gapX) {
    g.fillStyle = '#8a5a2e';
    for (let i = x; i <= x + w; i += 5) { if (gapX !== undefined && Math.abs(i - gapX) < 8) continue; g.fillRect(i, y - 3, 2, 5); g.fillRect(i, y + h - 2, 2, 5); }
    for (let j = y; j <= y + h; j += 5) { g.fillRect(x - 1, j - 2, 2, 5); g.fillRect(x + w, j - 2, 2, 5); }
    g.fillStyle = '#a9713c';
    g.fillRect(x, y - 1, w, 1); g.fillRect(x, y + h, w, 1); g.fillRect(x, y - 1, 1, h + 1); g.fillRect(x + w, y - 1, 1, h + 1);
    if (gapX !== undefined) { g.fillStyle = '#e8d690'; g.fillRect(gapX - 7, y + h - 2, 14, 5); }
  }
  // A building seen a little from the front, as tile maps show them: roof above, wall with windows and a door below.
  function mapDrawBuilding(g, r, st, rnd) {
    const kind = st.kind;
    const big = kind === 'hall';
    const bw = Math.round(r.w - 4), bh = Math.round(r.h * (big ? 0.82 : 0.7));
    const bx = Math.round(r.x + 2), by = Math.round(r.y + r.h - bh - r.h * 0.08);
    const roofH = Math.round(bh * (big ? 0.5 : 0.56)), wallH = bh - roofH;
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(bx + 3, by + bh - 1, bw, 4);
    // roof
    g.fillStyle = st.roof; g.fillRect(bx, by, bw, roofH);
    g.fillStyle = shadeHex(st.roof, -0.22);
    for (let yy = by + 3; yy < by + roofH; yy += 4) g.fillRect(bx, yy, bw, 1);
    for (let yy = by, k = 0; yy < by + roofH; yy += 4, k++) for (let xx = bx + (k % 2 ? 3 : 0); xx < bx + bw; xx += 6) g.fillRect(xx, yy, 1, 3);
    g.fillStyle = shadeHex(st.roof, 0.3); g.fillRect(bx, by, bw, 1);
    g.fillStyle = shadeHex(st.roof, -0.45); g.fillRect(bx, by + roofH - 1, bw, 1);
    // wall
    const [wc, wd] = MAP_WALLS[st.wall] || MAP_WALLS.plaster;
    const wy = by + roofH;
    g.fillStyle = wc; g.fillRect(bx, wy, bw, wallH);
    g.fillStyle = wd;
    if (st.wall === 'wood') for (let xx = bx + 4; xx < bx + bw; xx += 5) g.fillRect(xx, wy, 1, wallH);
    else if (st.wall !== 'plaster') {
      for (let yy = wy + 3; yy < wy + wallH; yy += 4) g.fillRect(bx, yy, bw, 1);
      for (let yy = wy, k = 0; yy < wy + wallH; yy += 4, k++) for (let xx = bx + (k % 2 ? 4 : 0); xx < bx + bw; xx += 8) g.fillRect(xx, yy, 1, 3);
    } else g.fillRect(bx, wy + wallH - 2, bw, 2);
    // door and windows
    const cx = Math.round(bx + bw / 2);
    const dh = Math.min(12, wallH - 2), dw = big ? 10 : 8;
    g.fillStyle = '#5a3418'; g.fillRect(cx - dw / 2, wy + wallH - dh, dw, dh);
    g.fillStyle = '#7a4a22'; g.fillRect(cx - dw / 2 + 1, wy + wallH - dh + 1, dw - 2, dh - 1);
    g.fillStyle = '#e8c860'; g.fillRect(cx + dw / 2 - 3, wy + wallH - Math.round(dh / 2), 1, 1);
    const win = (wx) => {
      const s = Math.min(8, wallH - 6), y0 = wy + Math.max(2, Math.round((wallH - s) / 2) - 1);
      g.fillStyle = '#5a3418'; g.fillRect(wx - s / 2 - 1, y0 - 1, s + 2, s + 2);
      g.fillStyle = '#f3d98a'; g.fillRect(wx - s / 2, y0, s, s);
      g.fillStyle = '#5a3418'; g.fillRect(wx - 0.5, y0, 1, s); g.fillRect(wx - s / 2, y0 + s / 2 - 0.5, s, 1);
      if (big) { g.fillStyle = '#5a3418'; g.fillRect(wx - s / 2 - 1, y0 - 2, s + 2, 1); }
    };
    if (bw > 44) { win(Math.round(bx + bw * 0.22)); win(Math.round(bx + bw * 0.78)); } else if (bw > 30) win(Math.round(bx + bw * 0.24));
    if (big && bw > 70) { win(Math.round(bx + bw * 0.38)); win(Math.round(bx + bw * 0.62)); }
    // what kind of house it is
    if (kind === 'smith') { g.fillStyle = '#3c3c44'; g.fillRect(cx + dw / 2 + 4, wy + 2, 10, 6); g.fillStyle = '#c8c8d0'; g.fillRect(cx + dw / 2 + 6, wy + 4, 6, 1); g.fillRect(cx + dw / 2 + 8, wy + 5, 2, 2);
      g.fillStyle = '#4a4a4a'; g.fillRect(bx + bw - 9, by - 5, 6, 7); g.fillStyle = 'rgba(230,230,230,.7)'; g.fillRect(bx + bw - 8, by - 9, 3, 3); g.fillRect(bx + bw - 6, by - 13, 3, 3); }
    if (kind === 'tavern') { g.fillStyle = '#5a3418'; g.fillRect(cx - dw / 2 - 12, wy + 1, 9, 8); g.fillStyle = '#f0c040'; g.fillRect(cx - dw / 2 - 10, wy + 3, 5, 4); g.fillStyle = '#fff'; g.fillRect(cx - dw / 2 - 10, wy + 3, 5, 1); }
    if (kind === 'shop') { for (let xx = cx - 10, k = 0; xx < cx + 10; xx += 4, k++) { g.fillStyle = k % 2 ? '#ffffff' : '#d04a4a'; g.fillRect(xx, wy + wallH - dh - 4, 4, 4); } }
    if (big) { g.fillStyle = '#8d9299'; for (let xx = bx; xx < bx + bw; xx += 6) g.fillRect(xx, by - 3, 3, 3);
      g.fillStyle = '#5a3418'; g.fillRect(cx, by - 12, 1, 10); g.fillStyle = '#d04a4a'; g.fillRect(cx + 1, by - 12, 6, 4); }
    g.strokeStyle = 'rgba(30,20,10,.75)'; g.lineWidth = 1; g.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    return { x: cx, y: by + bh };
  }
  // 🏙 flat roof, rows of glass
  function mapDrawModern(g, r, st, rnd) {
    const big = st.kind === 'hall';
    const bw = Math.round(r.w - 6), bh = Math.round(r.h * (big ? 0.88 : 0.74));
    const bx = Math.round(r.x + 3), by = Math.round(r.y + r.h - bh - r.h * 0.06);
    const roofH = Math.round(bh * (big ? 0.3 : 0.4)), wy = by + roofH, wallH = bh - roofH;
    const cx = Math.round(bx + bw / 2);
    g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(bx + 4, by + bh - 1, bw, 5);
    g.fillStyle = '#c9ccd2'; g.fillRect(bx, by, bw, roofH); // roof slab
    g.fillStyle = '#e4e6ea'; g.fillRect(bx + 2, by + 2, bw - 4, roofH - 4);
    g.fillStyle = '#9da1a8'; g.fillRect(bx + 5, by + 4, 8, 6); g.fillRect(bx + bw - 14, by + roofH - 10, 9, 5); // roof units
    g.fillStyle = '#7fb6d9'; g.fillRect(cx - 5, by + 4, 10, Math.max(3, roofH - 10)); // skylight
    g.fillStyle = st.roof; g.fillRect(bx, wy - 2, bw, 3); // coloured band
    g.fillStyle = st.wall === 'brick' ? '#a8573f' : '#eef0f3'; g.fillRect(bx, wy + 1, bw, wallH - 1);
    const rows = Math.max(1, Math.floor((wallH - 12) / 9));
    for (let k = 0; k < rows; k++) for (let xx = bx + 4; xx + 7 <= bx + bw - 3; xx += 10) {
      g.fillStyle = rnd() < 0.25 ? '#ffe9a0' : '#6aa7d6'; g.fillRect(xx, wy + 4 + k * 9, 7, 6); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(xx, wy + 4 + k * 9, 7, 1);
    }
    const dw = big ? 14 : 10, dh = 10;
    g.fillStyle = '#2f3a4a'; g.fillRect(cx - dw / 2 - 1, wy + wallH - dh - 1, dw + 2, dh + 1);
    g.fillStyle = '#9fd0ee'; g.fillRect(cx - dw / 2, wy + wallH - dh, dw / 2 - 1, dh); g.fillRect(cx + 1, wy + wallH - dh, dw / 2 - 1, dh);
    if (st.kind === 'smith') { g.fillStyle = '#6f757c'; g.fillRect(bx + 4, wy + wallH - 12, 16, 12); g.fillStyle = '#8d939a'; for (let j = wy + wallH - 11; j < wy + wallH; j += 3) g.fillRect(bx + 4, j, 16, 1); }
    if (st.kind === 'tavern' || st.kind === 'shop') { g.fillStyle = '#1d2230'; g.fillRect(cx - 14, wy + 2, 28, 7); g.fillStyle = st.kind === 'tavern' ? '#ff6ad5' : '#ffe36e'; g.fillRect(cx - 12, wy + 4, 24, 3); }
    g.strokeStyle = 'rgba(20,24,34,.8)'; g.lineWidth = 1; g.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    return { x: cx, y: by + bh };
  }
  // 🛍 a shop front: big window, striped awning, sign on the roof edge
  function mapDrawStore(g, r, st, rnd) {
    const big = st.kind === 'hall';
    const bw = Math.round(r.w - 4), bh = Math.round(r.h * (big ? 0.84 : 0.72));
    const bx = Math.round(r.x + 2), by = Math.round(r.y + r.h - bh - r.h * 0.07);
    const roofH = Math.round(bh * 0.38), wy = by + roofH, wallH = bh - roofH;
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(bx + 3, by + bh - 1, bw, 4);
    g.fillStyle = '#d8d2c6'; g.fillRect(bx, by, bw, roofH); g.fillStyle = '#ebe6dc'; g.fillRect(bx + 2, by + 2, bw - 4, roofH - 5);
    g.fillStyle = shadeHex(st.roof, -0.35); g.fillRect(bx + 3, by + roofH - 9, bw - 6, 8); // sign board
    g.fillStyle = '#fff6d8'; g.fillRect(bx + 7, by + roofH - 6, Math.max(6, bw - 14), 2);
    g.fillStyle = st.wall === 'brick' ? '#b5654a' : '#f3ead9'; g.fillRect(bx, wy, bw, wallH);
    const aw = 6; // awning
    for (let xx = bx - 1, k = 0; xx < bx + bw + 1; xx += 4, k++) { g.fillStyle = k % 2 ? '#ffffff' : st.roof; g.fillRect(xx, wy, Math.min(4, bx + bw + 1 - xx), aw); }
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(bx, wy + aw, bw, 1);
    const dh = Math.max(8, wallH - aw - 2), top = wy + wallH - dh;
    g.fillStyle = '#4a3a2a'; g.fillRect(bx + 3, top, bw - 6, dh);
    g.fillStyle = '#a8d8f0'; g.fillRect(bx + 4, top + 1, Math.round((bw - 8) * 0.55), dh - 3); // display window
    const goods = ['#e0564a', '#f0b23e', '#5aa0e0', '#7ac06a'];
    for (let k = 0; k < 4; k++) { g.fillStyle = goods[Math.floor(rnd() * 4)]; g.fillRect(bx + 6 + k * 6, top + dh - 7, 4, 4); }
    const dx = bx + 5 + Math.round((bw - 8) * 0.55) + 2, dw = Math.max(6, bx + bw - 4 - dx);
    g.fillStyle = '#7a5232'; g.fillRect(dx, top + 1, dw, dh - 1); g.fillStyle = '#c8e6f5'; g.fillRect(dx + 1, top + 2, dw - 2, Math.round(dh / 2));
    if (big) { g.fillStyle = '#d8d2c6'; g.fillRect(bx + 6, by - 8, bw - 12, 8); for (let xx = bx + 9; xx + 5 < bx + bw - 8; xx += 9) { g.fillStyle = '#6aa7d6'; g.fillRect(xx, by - 6, 6, 4); } }
    g.strokeStyle = 'rgba(40,30,20,.75)'; g.lineWidth = 1; g.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    return { x: Math.round(dx + dw / 2), y: by + bh };
  }
  // 🏖 a hut on short stilts with a thatched roof
  function mapDrawHut(g, r, st, rnd) {
    const big = st.kind === 'hall';
    const bw = Math.round(r.w * (big ? 0.92 : 0.8)), bh = Math.round(r.h * 0.66);
    const bx = Math.round(r.x + (r.w - bw) / 2), by = Math.round(r.y + r.h - bh - r.h * 0.1);
    const roofH = Math.round(bh * 0.55), wy = by + roofH, wallH = bh - roofH;
    const cx = Math.round(bx + bw / 2);
    g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(bx + 3, by + bh + 2, bw, 3);
    g.fillStyle = '#7a5a34'; for (const px of [bx + 3, bx + bw - 5, cx - 1]) g.fillRect(px, wy + wallH - 1, 2, 5); // stilts
    g.fillStyle = st.wall === 'plaster' ? '#f4efe2' : '#c79a62'; g.fillRect(bx + 3, wy, bw - 6, wallH);
    g.fillStyle = 'rgba(120,90,50,.45)'; for (let xx = bx + 7; xx < bx + bw - 4; xx += 5) g.fillRect(xx, wy, 1, wallH);
    g.fillStyle = '#3a2a1a'; g.fillRect(cx - 4, wy + wallH - Math.min(11, wallH - 1), 8, Math.min(11, wallH - 1));
    g.fillStyle = '#6fc3e6'; if (bw > 40) { g.fillRect(bx + 8, wy + 3, 7, 6); g.fillRect(bx + bw - 15, wy + 3, 7, 6); }
    g.fillStyle = st.roof; g.beginPath(); g.moveTo(bx - 3, wy + 2); g.lineTo(bx + bw * 0.22, by); g.lineTo(bx + bw * 0.78, by); g.lineTo(bx + bw + 3, wy + 2); g.closePath(); g.fill();
    g.strokeStyle = shadeHex(st.roof, -0.3); g.lineWidth = 1;
    for (let xx = bx; xx < bx + bw; xx += 4) { g.beginPath(); g.moveTo(xx + 0.5, wy + 2); g.lineTo(cx + (xx - cx) * 0.56, by + 1); g.stroke(); }
    g.fillStyle = shadeHex(st.roof, -0.45); g.fillRect(bx - 3, wy + 1, bw + 6, 2);
    if (st.kind === 'tavern' || st.kind === 'shop') { g.fillStyle = '#e0564a'; g.fillRect(bx + bw - 12, wy + 2, 9, 6); g.fillStyle = '#fff'; g.fillRect(bx + bw - 10, wy + 4, 5, 2); }
    if (st.kind === 'smith' || st.kind === 'shop') { g.fillStyle = '#4aa3d8'; g.fillRect(bx - 4, wy + wallH - 12, 3, 13); g.fillStyle = '#f0b23e'; g.fillRect(bx - 8, wy + wallH - 14, 3, 15); } // surf boards
    return { x: cx, y: by + bh + 3 };
  }
  // ⛩ wide tiled roof with turned-up corners, white walls in a dark timber frame
  function mapDrawJapanese(g, r, st, rnd) {
    const big = st.kind === 'hall';
    const bw = Math.round(r.w - 12), bh = Math.round(r.h * (big ? 0.8 : 0.68));
    const bx = Math.round(r.x + 6), by = Math.round(r.y + r.h - bh - r.h * 0.09);
    const roofH = Math.round(bh * 0.52), wy = by + roofH, wallH = bh - roofH;
    const cx = Math.round(bx + bw / 2);
    const roof = (x0, y0, w, h, over) => {
      g.fillStyle = st.roof; g.beginPath(); g.moveTo(x0 - over, y0 + h); g.quadraticCurveTo(x0 + w * 0.12, y0 + h * 0.55, x0 + w * 0.26, y0);
      g.lineTo(x0 + w * 0.74, y0); g.quadraticCurveTo(x0 + w * 0.88, y0 + h * 0.55, x0 + w + over, y0 + h); g.closePath(); g.fill();
      g.fillStyle = shadeHex(st.roof, -0.3); for (let yy = y0 + 3; yy < y0 + h; yy += 3) { const k = (yy - y0) / h; g.fillRect(Math.round(x0 + w * 0.26 * (1 - k) - over * k), yy, Math.round(w * (0.48 + 0.52 * k) + 2 * over * k), 1); }
      g.fillStyle = shadeHex(st.roof, 0.35); g.fillRect(Math.round(x0 + w * 0.24), y0 - 1, Math.round(w * 0.52), 2); // ridge
      g.fillStyle = shadeHex(st.roof, -0.5); g.fillRect(x0 - over, y0 + h - 1, w + 2 * over, 2);
      g.fillStyle = st.roof; g.fillRect(x0 - over - 2, y0 + h - 3, 3, 2); g.fillRect(x0 + w + over - 1, y0 + h - 3, 3, 2); // turned-up tips
    };
    g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(bx + 3, by + bh - 1, bw, 4);
    g.fillStyle = '#6a5a48'; g.fillRect(bx - 2, wy + wallH - 3, bw + 4, 3); // stone base
    g.fillStyle = big ? '#b83a2e' : '#f1ebdd'; g.fillRect(bx, wy, bw, wallH - 3);
    g.fillStyle = big ? '#7d241c' : '#3f2c1e'; g.fillRect(bx, wy, bw, 1);
    for (let xx = bx; xx <= bx + bw - 1; xx += Math.max(8, Math.round(bw / 5))) g.fillRect(xx, wy, 2, wallH - 3);
    g.fillRect(bx + bw - 2, wy, 2, wallH - 3);
    const dh = Math.max(6, wallH - 5);
    g.fillStyle = '#fbf6ea'; g.fillRect(cx - 7, wy + wallH - 3 - dh, 14, dh); // sliding paper door
    g.fillStyle = '#3f2c1e'; g.fillRect(cx - 0.5, wy + wallH - 3 - dh, 1, dh); g.fillRect(cx - 7, wy + wallH - 3 - Math.round(dh / 2), 14, 1); g.fillRect(cx - 4, wy + wallH - 3 - dh, 1, dh); g.fillRect(cx + 3, wy + wallH - 3 - dh, 1, dh);
    if (big) { roof(bx + Math.round(bw * 0.16), by - Math.round(roofH * 0.55), Math.round(bw * 0.68), Math.round(roofH * 0.6), 4); g.fillStyle = '#b83a2e'; g.fillRect(bx + Math.round(bw * 0.24), by - 2, Math.round(bw * 0.52), 4); }
    roof(bx, by, bw, roofH, 6);
    if (big && /shrine|temple|torii|jinja/i.test(st.text || '')) { // a red gate before a shrine
      const ty = by + bh + 2; g.fillStyle = '#c8362a'; g.fillRect(cx - 10, ty - 12, 2, 13); g.fillRect(cx + 8, ty - 12, 2, 13); g.fillRect(cx - 13, ty - 14, 26, 2); g.fillRect(cx - 10, ty - 9, 20, 2);
    }
    if (st.kind === 'tavern' || st.kind === 'shop') { g.fillStyle = '#2f4a7a'; g.fillRect(cx - 9, wy + 1, 18, 5); g.fillStyle = '#fff'; g.fillRect(cx - 6, wy + 3, 3, 1); g.fillRect(cx - 1, wy + 3, 3, 1); g.fillRect(cx + 4, wy + 3, 3, 1);
      g.fillStyle = '#d8442e'; g.beginPath(); g.arc(bx + bw - 3, wy + 6, 3, 0, 7); g.fill(); }
    return { x: cx, y: by + bh };
  }
  // Draws one place inside its square and returns where its road starts (null = no road goes there).
  const mapUrban = (th) => th.build === 'modern' || th.build === 'store' || th.build === 'scifi';
  // 🏰 stone houses with slate roofs; the hall is a keep with two towers and a gate
  function mapDrawStone(g, r, st, rnd) {
    if (st.kind !== 'hall') return mapDrawBuilding(g, r, Object.assign({}, st, { wall: st.wall === 'wood' || st.wall === 'brick' ? st.wall : 'stone' }), rnd);
    const x = Math.round(r.x), y = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h), cx = x + Math.round(w / 2);
    const top = y + Math.round(h * 0.26), bot = y + Math.round(h * 0.92), kw = Math.round(w * 0.6), kx = cx - Math.round(kw / 2), lift = Math.round(h * 0.13);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 6, bot - 1, w - 8, 5);
    const block = (bx, by, bw, bh) => {
      g.fillStyle = '#b9bcc2'; g.fillRect(bx, by, bw, bh);
      g.fillStyle = '#9a9da4'; for (let yy = by + 3; yy < by + bh; yy += 4) g.fillRect(bx, yy, bw, 1);
      for (let yy = by, k = 0; yy < by + bh; yy += 4, k++) for (let xx = bx + (k % 2 ? 4 : 0); xx < bx + bw; xx += 8) g.fillRect(xx, yy, 1, 3);
      g.fillStyle = '#c9ccd2'; for (let xx = bx; xx < bx + bw - 2; xx += 6) g.fillRect(xx, by - 3, 3, 3); // battlements
      g.strokeStyle = 'rgba(30,30,40,.7)'; g.lineWidth = 1; g.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    };
    block(kx, top, kw, bot - top);
    const tw = Math.max(10, Math.round(w * 0.2));
    for (const tx of [x + 3, x + w - 3 - tw]) {
      block(tx, top - lift, tw, bot - top + lift);
      g.fillStyle = st.roof; g.beginPath(); g.moveTo(tx - 2, top - lift - 3); g.lineTo(tx + tw / 2, y + 1); g.lineTo(tx + tw + 2, top - lift - 3); g.closePath(); g.fill();
      g.fillStyle = '#2a2f3a'; g.fillRect(tx + Math.round(tw / 2) - 1, top + 4, 2, 6);
    }
    g.fillStyle = '#3a2a1a'; g.fillRect(cx - 6, bot - 13, 12, 13); g.beginPath(); g.arc(cx, bot - 13, 6, Math.PI, 0); g.fill();
    g.fillStyle = '#6b4423'; g.fillRect(cx - 5, bot - 13, 4, 13); g.fillRect(cx + 1, bot - 13, 4, 13);
    g.fillStyle = '#f3d98a'; for (const dx of [-0.2, 0.2]) g.fillRect(cx + Math.round(kw * dx) - 2, top + 7, 4, 7);
    g.fillStyle = '#6f7780'; g.fillRect(cx, top - 15, 1, 13); g.fillStyle = st.roof; g.fillRect(cx + 1, top - 15, 8, 5);
    return { x: cx, y: bot };
  }
  // ❄ snow lying on a roof drawn by mapDrawBuilding (same measures), with icicles on the eave
  function mapSnowCap(g, r, st) {
    const big = st.kind === 'hall';
    const bw = Math.round(r.w - 4), bh = Math.round(r.h * (big ? 0.82 : 0.7)), bx = Math.round(r.x + 2), by = Math.round(r.y + r.h - bh - r.h * 0.08), roofH = Math.round(bh * (big ? 0.5 : 0.56));
    const sh = Math.round(roofH * 0.45);
    g.fillStyle = '#ffffff'; g.fillRect(bx - 1, by - 2, bw + 2, sh);
    for (let xx = bx - 1; xx < bx + bw; xx += 5) g.fillRect(xx, by - 2 + sh, 3, 1 + ((xx * 7) % 3));
    g.fillStyle = '#d5e2ec'; g.fillRect(bx + 2, by - 2 + sh - 2, bw - 6, 1);
    g.fillStyle = '#eef6fb'; for (let xx = bx + 2; xx < bx + bw - 2; xx += 7) g.fillRect(xx, by + roofH, 1, 2 + ((xx * 3) % 3));
  }
  // 🏜 sandstone houses with flat roofs; the hall has a dome
  function mapDrawAdobe(g, r, st, rnd) {
    const big = st.kind === 'hall';
    const bw = Math.round(r.w - 6), bh = Math.round(r.h * (big ? 0.6 : 0.5)), bx = Math.round(r.x + 3), by = Math.round(r.y + r.h - bh - r.h * 0.08), cx = Math.round(bx + bw / 2);
    const wall = '#e2c08a', dark = '#c9a56e', light = '#f2dbac';
    g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(bx + 4, by + bh - 1, bw, 4);
    if (big) { const dr = Math.round(bw * 0.24); g.fillStyle = st.roof; g.beginPath(); g.arc(cx, by + 1, dr, Math.PI, 0); g.fill(); g.fillStyle = shadeHex(st.roof, 0.35); g.beginPath(); g.arc(cx - 3, by - 1, Math.round(dr * 0.45), Math.PI, 0); g.fill(); g.fillStyle = '#c9a53a'; g.fillRect(cx, by - dr - 5, 1, 6); }
    else if (bw > 40) { const sw = Math.round(bw * 0.46), sh = Math.round(bh * 0.5); g.fillStyle = wall; g.fillRect(bx, by - sh, sw, sh + 1); g.fillStyle = light; g.fillRect(bx, by - sh, sw, 2); g.fillStyle = '#5a3a22'; g.fillRect(bx + Math.round(sw / 2) - 2, by - sh + 5, 4, 6); g.strokeStyle = 'rgba(90,60,30,.7)'; g.lineWidth = 1; g.strokeRect(bx + 0.5, by - sh + 0.5, sw - 1, sh); }
    g.fillStyle = wall; g.fillRect(bx, by, bw, bh);
    g.fillStyle = light; g.fillRect(bx, by, bw, 2);
    g.fillStyle = dark; g.fillRect(bx, by + 5, bw, 1); for (let xx = bx + 3; xx < bx + bw - 2; xx += 7) g.fillRect(xx, by + 6, 2, 2);
    for (let i = 0; i < (bw * bh) / 90; i++) { g.fillStyle = rnd() < 0.5 ? dark : light; g.fillRect(bx + 1 + Math.floor(rnd() * (bw - 3)), by + 9 + Math.floor(rnd() * Math.max(1, bh - 11)), 2, 1); }
    const dh = Math.max(6, Math.min(12, bh - 13)), dw = big ? 10 : 8;
    g.fillStyle = '#5a3a22'; g.fillRect(cx - dw / 2, by + bh - dh, dw, dh); g.beginPath(); g.arc(cx, by + bh - dh, dw / 2, Math.PI, 0); g.fill();
    g.fillStyle = '#3a2a1a'; for (const wx of [bx + 6, bx + bw - 11]) if (Math.abs(wx + 2 - cx) > dw) g.fillRect(wx, by + bh - dh - 1, 5, 6);
    g.fillStyle = st.roof; g.fillRect(cx - dw / 2 - 4, by + bh - dh - 8, dw + 8, 3); g.fillStyle = shadeHex(st.roof, 0.45); for (let xx = cx - dw / 2 - 4; xx < cx + dw / 2 + 4; xx += 4) g.fillRect(xx, by + bh - dh - 8, 2, 3); // awning
    g.strokeStyle = 'rgba(90,60,30,.75)'; g.lineWidth = 1; g.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    return { x: cx, y: by + bh };
  }
  // 🏕 a tent; the hall is the big one with a flag
  function mapDrawTent(g, r, st, rnd) {
    const big = st.kind === 'hall';
    const x = Math.round(r.x), y = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h), cx = x + Math.round(w / 2);
    const base = y + Math.round(h * 0.86), top = y + Math.round(h * (big ? 0.2 : 0.34)), half = Math.round(w * (big ? 0.44 : 0.36));
    g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(cx + 2, base + 1, half, 4, 0, 0, 7); g.fill();
    g.fillStyle = st.roof; g.beginPath(); g.moveTo(cx - half, base); g.lineTo(cx, top); g.lineTo(cx + half, base); g.closePath(); g.fill();
    g.fillStyle = shadeHex(st.roof, -0.25); g.beginPath(); g.moveTo(cx, top); g.lineTo(cx + half, base); g.lineTo(cx + Math.round(half * 0.35), base); g.closePath(); g.fill();
    g.fillStyle = shadeHex(st.roof, 0.3); g.beginPath(); g.moveTo(cx, top); g.lineTo(cx - Math.round(half * 0.55), base); g.lineTo(cx - half, base); g.closePath(); g.fill();
    g.fillStyle = '#2a1c10'; g.beginPath(); g.moveTo(cx - 5, base); g.lineTo(cx, base - Math.round((base - top) * 0.5)); g.lineTo(cx + 5, base); g.closePath(); g.fill();
    g.fillStyle = '#6b4a22'; g.fillRect(cx, top - 6, 1, 7); if (big) { g.fillStyle = '#e0564a'; g.fillRect(cx + 1, top - 6, 6, 3); }
    g.strokeStyle = '#8a6a3c'; g.lineWidth = 1; for (const sgn of [-1, 1]) { g.beginPath(); g.moveTo(cx + sgn * half * 0.7, base - (base - top) * 0.3); g.lineTo(cx + sgn * (half + 6), base + 2); g.stroke(); }
    if (st.kind === 'tavern' || st.kind === 'shop' || st.kind === 'smith') { g.fillStyle = '#7a4a22'; g.fillRect(cx + half - 3, base - 7, 7, 7); g.fillStyle = '#a9713c'; g.fillRect(cx + half - 3, base - 5, 7, 1); g.fillStyle = '#6f757c'; g.beginPath(); g.arc(cx - half + 2, base - 3, 3, 0, 7); g.fill(); }
    return { x: cx, y: base + 1 };
  }
  // 🏛 what is left of a building: a cracked floor, broken walls and columns, moss
  function mapDrawRuin(g, r, st, rnd) {
    const x = Math.round(r.x), y = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h), cx = x + Math.round(w / 2);
    const bw = w - 10, bh = Math.round(h * 0.62), bx = x + 5, by = y + h - bh - Math.round(h * 0.1), fy = by + Math.round(bh * 0.4);
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(bx + 3, by + bh - 1, bw, 4);
    g.fillStyle = '#a9a79c'; g.fillRect(bx, fy, bw, by + bh - fy);
    g.fillStyle = '#8f8d82'; for (let i = bx; i < bx + bw; i += 9) g.fillRect(i, fy, 1, by + bh - fy); for (let j = fy; j < by + bh; j += 7) g.fillRect(bx, j, bw, 1);
    const n = Math.max(4, Math.floor(bw / 9)), big = st.kind === 'hall' || st.kind === 'tower';
    for (let k = 0; k < n; k++) {
      if (k > 0 && k < n - 1 && rnd() < 0.22) continue; // a gap where the wall fell
      const ch = Math.round((fy - y - 2) * (0.25 + rnd() * (big ? 0.75 : 0.55))), px = bx + Math.round((k * (bw - 6)) / (n - 1));
      g.fillStyle = '#bdbbb0'; g.fillRect(px, fy - ch, 6, ch + 2);
      g.fillStyle = '#93917f'; for (let yy = fy - ch + 3; yy < fy; yy += 4) g.fillRect(px, yy, 6, 1);
      g.fillStyle = '#d6d4c8'; g.fillRect(px, fy - ch, 4, 1); g.fillStyle = '#bdbbb0'; g.fillRect(px + 4, fy - ch + 1, 2, 1);
      if (rnd() < 0.5) { g.fillStyle = '#5f9a44'; g.fillRect(px, fy - Math.round(ch * rnd()), 2, 3); }
    }
    if (big) { g.strokeStyle = '#bdbbb0'; g.lineWidth = 3; g.beginPath(); g.arc(cx, fy - 2, Math.round(bw * 0.2), Math.PI, 0); g.stroke(); g.fillStyle = st.roof; g.fillRect(cx - 3, fy + 4, 6, 8); g.fillStyle = shadeHex(st.roof, 0.4); g.fillRect(cx - 2, fy + 5, 4, 2); } // an arch and an altar stone
    for (let i = 0; i < 9; i++) { g.fillStyle = rnd() < 0.5 ? '#bdbbb0' : '#8f8d82'; g.fillRect(bx + Math.floor(rnd() * (bw - 3)), fy + 3 + Math.floor(rnd() * Math.max(1, by + bh - fy - 5)), 3, 2); }
    for (let i = 0; i < 6; i++) { g.fillStyle = '#5f9a44'; g.fillRect(bx + Math.floor(rnd() * bw), fy + Math.floor(rnd() * (by + bh - fy)), 2, 1); }
    return { x: cx, y: by + bh };
  }
  // 🌾 farmhouses in wood; the hall is the big red barn with a silo
  function mapDrawBarn(g, r, st, rnd) {
    if (st.kind !== 'hall') return mapDrawBuilding(g, r, Object.assign({}, st, { wall: 'wood' }), rnd);
    const x = Math.round(r.x), y = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h);
    const bw = Math.round(w * 0.68), bx = x + 4, bot = y + Math.round(h * 0.92), top = y + Math.round(h * 0.16), wallY = y + Math.round(h * 0.5), cx = bx + Math.round(bw / 2);
    g.fillStyle = 'rgba(0,0,0,.24)'; g.fillRect(bx + 4, bot - 1, w - 10, 5);
    g.fillStyle = '#c9ccd2'; g.fillRect(x + w - 16, y + Math.round(h * 0.3), 12, bot - y - Math.round(h * 0.3)); g.fillStyle = '#9da1a8'; for (let yy = y + Math.round(h * 0.3) + 5; yy < bot; yy += 6) g.fillRect(x + w - 16, yy, 12, 1);
    g.fillStyle = '#8d9299'; g.beginPath(); g.arc(x + w - 10, y + Math.round(h * 0.3), 6, Math.PI, 0); g.fill(); // silo
    g.fillStyle = '#a8322c'; g.fillRect(bx, wallY, bw, bot - wallY);
    g.fillStyle = '#8a2420'; for (let xx = bx + 4; xx < bx + bw; xx += 5) g.fillRect(xx, wallY, 1, bot - wallY);
    g.fillStyle = st.roof === '#b0403a' ? '#5a4a40' : st.roof; g.beginPath(); g.moveTo(bx - 3, wallY + 2); g.lineTo(bx + Math.round(bw * 0.16), top + Math.round((wallY - top) * 0.42)); g.lineTo(cx, top); g.lineTo(bx + Math.round(bw * 0.84), top + Math.round((wallY - top) * 0.42)); g.lineTo(bx + bw + 3, wallY + 2); g.closePath(); g.fill();
    g.fillStyle = '#a8322c'; g.beginPath(); g.moveTo(bx + 3, wallY + 2); g.lineTo(bx + Math.round(bw * 0.2), top + Math.round((wallY - top) * 0.5)); g.lineTo(cx, top + 5); g.lineTo(bx + Math.round(bw * 0.8), top + Math.round((wallY - top) * 0.5)); g.lineTo(bx + bw - 3, wallY + 2); g.closePath(); g.fill();
    g.fillStyle = '#f4f1ea'; g.fillRect(cx - 4, top + Math.round((wallY - top) * 0.55), 8, 7); g.fillStyle = '#3a2a1a'; g.fillRect(cx - 3, top + Math.round((wallY - top) * 0.55) + 1, 6, 5);
    const dw = Math.min(20, Math.round(bw * 0.4)), dh = Math.min(bot - wallY - 2, 16);
    g.fillStyle = '#f4f1ea'; g.fillRect(cx - dw / 2 - 1, bot - dh - 1, dw + 2, dh + 1); g.fillStyle = '#8a2420'; g.fillRect(cx - dw / 2, bot - dh, dw, dh);
    g.strokeStyle = '#f4f1ea'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx - dw / 2, bot - dh); g.lineTo(cx + dw / 2, bot); g.moveTo(cx + dw / 2, bot - dh); g.lineTo(cx - dw / 2, bot); g.moveTo(cx + 0.5, bot - dh); g.lineTo(cx + 0.5, bot); g.stroke();
    return { x: cx, y: bot };
  }
  // 🚀 a habitat module: pale metal, a glass dome or a slanted roof, light strips in the place's colour
  function mapDrawScifi(g, r, st, rnd) {
    const big = st.kind === 'hall';
    const bw = Math.round(r.w - 8), bh = Math.round(r.h * (big ? 0.6 : 0.5)), bx = Math.round(r.x + 4), by = Math.round(r.y + r.h - bh - r.h * 0.08), cx = Math.round(bx + bw / 2);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(bx + 4, by + bh - 1, bw, 5);
    if (big) { const dr = Math.round(bw * 0.3); g.fillStyle = '#7fd6ee'; g.beginPath(); g.arc(cx, by + 2, dr, Math.PI, 0); g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(cx - dr * 0.3, by - dr * 0.25, dr * 0.3, Math.PI, 0); g.fill(); g.strokeStyle = '#3a4254'; g.lineWidth = 1; g.beginPath(); g.arc(cx, by + 2, dr, Math.PI, 0); g.stroke(); g.beginPath(); g.moveTo(cx + 0.5, by - dr + 2); g.lineTo(cx + 0.5, by + 2); g.stroke(); }
    else { g.fillStyle = '#8d96a6'; g.beginPath(); g.moveTo(bx + 3, by + 1); g.lineTo(bx + Math.round(bw * 0.3), by - Math.round(r.h * 0.16)); g.lineTo(bx + bw - 3, by - Math.round(r.h * 0.1)); g.lineTo(bx + bw - 3, by + 1); g.closePath(); g.fill(); g.fillStyle = '#3f8fd8'; for (let xx = bx + Math.round(bw * 0.34); xx < bx + bw - 8; xx += 7) g.fillRect(xx, by - Math.round(r.h * 0.1) + 1, 5, Math.round(r.h * 0.08)); } // solar panels
    g.fillStyle = '#cfd5de'; g.fillRect(bx, by, bw, bh);
    g.fillStyle = '#e8ecf2'; g.fillRect(bx, by, bw, 2);
    g.fillStyle = '#aab2bf'; for (let xx = bx + 9; xx < bx + bw - 2; xx += 10) g.fillRect(xx, by + 2, 1, bh - 2);
    g.fillStyle = st.roof; g.fillRect(bx, by + 4, bw, 2); g.fillRect(bx, by + bh - 3, bw, 2);
    g.fillStyle = '#1d2230'; g.fillRect(bx + 4, by + 9, bw - 8, 5); g.fillStyle = '#7fe6ff'; for (let xx = bx + 5; xx < bx + bw - 6; xx += 6) if (rnd() < 0.8) g.fillRect(xx, by + 10, 4, 3);
    const dw = big ? 12 : 9, dh = Math.max(6, Math.min(11, bh - 16));
    g.fillStyle = st.roof; g.fillRect(cx - dw / 2 - 1, by + bh - dh - 1, dw + 2, dh + 1); g.fillStyle = '#2a3040'; g.fillRect(cx - dw / 2, by + bh - dh, dw, dh); g.fillStyle = '#49e0ff'; g.fillRect(cx, by + bh - dh, 1, dh);
    g.fillStyle = '#6f7780'; g.fillRect(bx + bw - 6, by - Math.round(r.h * 0.2), 1, Math.round(r.h * 0.2)); g.fillStyle = '#ff5a5a'; g.fillRect(bx + bw - 7, by - Math.round(r.h * 0.2) - 2, 3, 2);
    if (st.kind === 'tavern' || st.kind === 'shop') { g.fillStyle = '#1d2230'; g.fillRect(bx + 3, by + bh - dh - 1, 14, 6); g.fillStyle = st.kind === 'tavern' ? '#ff6ad5' : '#ffe36e'; g.fillRect(bx + 5, by + bh - dh + 1, 10, 2); }
    g.strokeStyle = 'rgba(20,24,34,.85)'; g.lineWidth = 1; g.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    return { x: cx, y: by + bh };
  }
  // The small things scattered on open ground, for the presets that have a "deco" of their own.
  function mapDeco(g, x, y, k, rnd, th) {
    const px = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(a, b, w || 1, h || 1); };
    const barrel = () => { px('rgba(0,0,0,.2)', x - 3, y + 3, 8, 2); px('#7a4a22', x - 3, y - 4, 6, 8); px('#a9713c', x - 2, y - 4, 2, 8); px('#3c3c44', x - 3, y - 2, 6, 1); px('#3c3c44', x - 3, y + 1, 6, 1); };
    const crate = () => { px('rgba(0,0,0,.2)', x - 3, y + 3, 9, 2); px('#a9713c', x - 4, y - 4, 8, 8); px('#7a4a22', x - 4, y - 4, 8, 1); px('#7a4a22', x - 4, y + 3, 8, 1); px('#7a4a22', x - 4, y - 4, 1, 8); px('#7a4a22', x + 3, y - 4, 1, 8); px('#7a4a22', x - 1, y - 3, 1, 6); };
    const rock = (c) => { g.fillStyle = c || '#8a8a8a'; g.beginPath(); g.ellipse(x, y, 4, 3, 0, 0, 7); g.fill(); px('rgba(255,255,255,.3)', x - 2, y - 2, 3, 1); };
    switch (th.deco) {
      case 'castle':
        if (k < 0.28) barrel(); else if (k < 0.52) crate();
        else if (k < 0.74) { px('#6f7780', x, y - 13, 1, 14); px(['#b0403a', '#3f5fb0', '#c9a53a'][Math.floor(rnd() * 3)], x + 1, y - 13, 6, 8); px('rgba(255,255,255,.35)', x + 1, y - 13, 6, 1); px('#6f7780', x - 1, y, 3, 1); } // banner
        else if (k < 0.88) mapDrawBush(g, x, y); else { px('#8d9299', x - 4, y - 2, 9, 4); px('#b9bcc2', x - 4, y - 2, 9, 1); px('#3f8fd8', x - 3, y - 1, 7, 2); } // trough
        return;
      case 'snow':
        if (k < 0.35) { g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, y, 7, 3, 0, 0, 7); g.fill(); px('#c9d6df', x - 5, y + 2, 10, 1); }
        else if (k < 0.5) { px('rgba(0,0,0,.15)', x - 3, y + 4, 8, 2); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); g.beginPath(); g.arc(x, y - 6, 3, 0, 7); g.fill(); px('#22222a', x - 1, y - 7); px('#22222a', x + 1, y - 7); px('#e07b28', x, y - 6, 2, 1); px('#b0403a', x - 3, y - 4, 6, 1); } // snowman
        else if (k < 0.75) mapDrawTree(g, x, y, 0.6, 'snowpine');
        else { for (let i = 0; i < 4; i++) px('#c3d2de', x + i * 4, y + (i % 2) * 2, 2, 1); } // footprints
        return;
      case 'desert':
        if (k < 0.3) mapDrawTree(g, x, y, 0.8, 'cactus');
        else if (k < 0.52) rock('#b89a6a');
        else if (k < 0.72) { px('rgba(0,0,0,.18)', x - 3, y + 3, 8, 2); px('#b5612a', x - 3, y - 3, 6, 7); px('#d98a4a', x - 2, y - 3, 2, 7); px('#8a4420', x - 2, y - 5, 4, 2); } // clay jar
        else if (k < 0.88) { px('#8f7a4a', x - 3, y, 7, 1); px('#8f7a4a', x - 1, y - 3, 1, 4); px('#8f7a4a', x + 2, y - 2, 1, 3); px('#8f7a4a', x - 3, y - 2, 1, 2); } // dry bush
        else { g.strokeStyle = '#c9a868'; g.lineWidth = 1; g.beginPath(); g.arc(x, y + 6, 9, 3.6, 5.8); g.stroke(); } // dune
        return;
      case 'harbor':
        if (k < 0.3) crate(); else if (k < 0.55) barrel();
        else if (k < 0.72) { g.strokeStyle = '#c9a86a'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 3, 0, 7); g.stroke(); px('#c9a86a', x + 3, y + 1, 3, 1); } // coiled rope
        else if (k < 0.86) { px('#6b4a22', x - 5, y - 7, 1, 9); px('#6b4a22', x + 5, y - 7, 1, 9); px('#6b4a22', x - 5, y - 7, 11, 1); for (let i = -3; i <= 3; i += 3) px('#9fb6c4', x + i, y - 6, 2, 4); } // fish rack
        else { px('#3c3c44', x, y - 6, 1, 8); px('#3c3c44', x - 2, y - 4, 5, 1); g.strokeStyle = '#3c3c44'; g.lineWidth = 1; g.beginPath(); g.arc(x + 0.5, y, 3.5, 0.2, 2.94); g.stroke(); } // anchor
        return;
      case 'camp':
        if (k < 0.22) { px('#5a3418', x - 4, y + 1, 8, 2); px('#5a3418', x - 1, y - 1, 2, 5); px('#f08a2e', x - 2, y - 4, 4, 4); px('#ffd24a', x - 1, y - 3, 2, 3); for (const [dx, dy] of [[-5, 0], [4, 0], [-3, 4], [3, 4]]) px('#8a8a8a', x + dx, y + dy, 2, 2); } // camp fire
        else if (k < 0.45) { px('rgba(0,0,0,.2)', x - 5, y + 3, 11, 2); px('#8a5a2e', x - 5, y - 1, 10, 4); px('#6b4423', x - 5, y + 1, 10, 1); px('#c99a5a', x - 5, y - 1, 2, 4); px('#8a5a2e', x - 3, y - 4, 8, 3); px('#c99a5a', x - 3, y - 4, 2, 3); } // log pile
        else if (k < 0.65) { px('#6b4423', x - 2, y - 2, 5, 4); px('#c99a5a', x - 2, y - 3, 5, 2); px('#a9713c', x - 1, y - 3, 2, 1); } // stump
        else if (k < 0.82) { px('#f4f1ea', x, y - 1, 1, 3); px('#d0352b', x - 2, y - 3, 5, 2); px('#ffffff', x - 1, y - 3); px('#ffffff', x + 1, y - 2); } // mushroom
        else mapDrawBush(g, x, y);
        return;
      case 'ruins':
        if (k < 0.3) { px('#a9a79c', x - 3, y - 1, 4, 3); px('#bdbbb0', x, y - 3, 4, 3); px('#8f8d82', x + 2, y, 3, 2); px('#5f9a44', x - 1, y - 2, 2, 1); } // rubble
        else if (k < 0.52) { const hgt = 6 + Math.floor(rnd() * 8); px('rgba(0,0,0,.18)', x - 3, y + 1, 8, 2); px('#bdbbb0', x - 2, y - hgt, 5, hgt + 1); px('#93917f', x + 2, y - hgt, 1, hgt + 1); px('#d6d4c8', x - 3, y - hgt - 1, 6, 1); px('#a9a79c', x - 3, y, 7, 2); } // broken column
        else if (k < 0.7) { px('#a9a79c', x - 5, y - 2, 10, 5); px('#8f8d82', x - 2, y - 2, 1, 5); px('#8f8d82', x - 5, y, 10, 1); px('#5f9a44', x + 2, y - 2, 3, 1); } // cracked slab
        else if (k < 0.85) mapDrawTree(g, x, y, 0.7, 'dead'); else mapDrawBush(g, x, y);
        return;
      case 'farm':
        if (k < 0.38) { px('#7a5230', x - 8, y - 5, 16, 10); for (let j = 0; j < 3; j++) { px('#5f3f24', x - 8, y - 3 + j * 4, 16, 1); for (let i = 0; i < 5; i++) px((i + j) % 3 ? '#5ab446' : '#e8c040', x - 7 + i * 3, y - 5 + j * 4, 2, 2); } } // a crop patch
        else if (k < 0.58) { px('rgba(0,0,0,.18)', x - 4, y + 3, 10, 2); px('#e0b84a', x - 5, y - 3, 10, 7); px('#c99a2e', x - 5, y - 1, 10, 1); px('#c99a2e', x - 5, y + 2, 10, 1); px('#f2d478', x - 4, y - 3, 3, 1); } // hay bale
        else if (k < 0.7) { px('#6b4423', x, y - 9, 1, 11); px('#6b4423', x - 4, y - 6, 9, 1); px('#c9a53a', x - 2, y - 11, 5, 3); px('#b0744a', x - 1, y - 8, 3, 4); px('#3f5fb0', x - 3, y - 6, 2, 2); px('#3f5fb0', x + 2, y - 6, 2, 2); } // scarecrow
        else if (k < 0.82) { g.fillStyle = '#e07b28'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); px('#3d8f33', x, y - 4, 1, 2); } // pumpkin
        else { const c = ['#f2f2f2', '#ffd24a', '#e87aa8'][Math.floor(rnd() * 3)]; px('#3d8f33', x, y, 1, 2); px(c, x - 1, y - 1, 3, 1); px(c, x, y - 2, 1, 3); }
        return;
      case 'scifi':
        if (k < 0.3) { px('#5a6478', x, y - 11, 1, 12); px('#5a6478', x - 1, y, 3, 1); px('#49e0ff', x - 1, y - 13, 3, 2); px('rgba(73,224,255,.25)', x - 3, y - 15, 7, 6); } // light post
        else if (k < 0.5) { px('#6f7780', x, y - 12, 1, 13); px('#aab2bf', x - 3, y - 12, 7, 1); px('#aab2bf', x - 2, y - 9, 5, 1); px('#ff5a5a', x, y - 14, 1, 2); px('#5a6478', x - 2, y, 5, 2); } // antenna
        else if (k < 0.72) { px('rgba(0,0,0,.3)', x - 3, y + 3, 9, 2); px('#5a6478', x - 4, y - 4, 8, 8); px('#7c879c', x - 4, y - 4, 8, 1); px('#7dffb0', x - 2, y - 1, 4, 2); } // cargo box
        else if (k < 0.88) { px('#2a3040', x - 4, y - 2, 9, 5); px('#49e0ff', x - 3, y - 1, 7, 1); px('#49e0ff', x - 3, y + 1, 7, 1); } // floor vent
        else mapDrawTree(g, x, y, 0.75, 'street');
        return;
      default:
    }
  }
  // ⭐ a business dressed up for its level: 2 lanterns and a sign · 3 flags on the roof · 4 a banner and lit windows ·
  // 5 a golden crest and a sparkle
  function mapDrawFame(g, r, lv) {
    const x = Math.round(r.x), y = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h);
    const cx = x + Math.round(w / 2), base = y + h - 6, roof = y + Math.round(h * 0.34); // the building stands in the lower part of its square
    if (lv >= 2) {
      for (const lx of [cx - Math.round(w * 0.2), cx + Math.round(w * 0.2)]) { g.fillStyle = '#3a2a1a'; g.fillRect(lx, base - 9, 1, 3); g.fillStyle = '#e8453c'; g.fillRect(lx - 2, base - 6, 5, 5); g.fillStyle = '#ffd27a'; g.fillRect(lx - 1, base - 5, 3, 2); }
      g.fillStyle = '#5a3a1e'; g.fillRect(cx + Math.round(w * 0.26), base - 16, 11, 7); g.fillStyle = '#e9c46a'; g.fillRect(cx + Math.round(w * 0.26) + 1, base - 15, 9, 5);
    }
    if (lv >= 3) {
      for (const [fx, c] of [[x + Math.round(w * 0.18), '#e8453c'], [x + Math.round(w * 0.82), '#3f7fc8']]) { g.fillStyle = '#3a3f4a'; g.fillRect(fx, roof - 12, 1, 16); g.fillStyle = c; g.beginPath(); g.moveTo(fx + 1, roof - 12); g.lineTo(fx + 9, roof - 9); g.lineTo(fx + 1, roof - 6); g.closePath(); g.fill(); }
    }
    if (lv >= 4) {
      const bw = Math.round(w * 0.5), bx = cx - Math.round(bw / 2), by = y + Math.round(h * 0.42);
      g.fillStyle = '#b0303a'; g.fillRect(bx, by, bw, 5); g.fillStyle = '#ffd43b'; g.fillRect(bx, by, bw, 1); g.fillRect(bx, by + 4, bw, 1);
      g.fillStyle = 'rgba(255,220,120,.85)'; for (let i = 0; i < 4; i++) g.fillRect(x + Math.round(w * (0.2 + i * 0.2)) - 1, y + Math.round(h * 0.6), 3, 3);
    }
    if (lv >= 5) {
      g.fillStyle = '#ffd43b'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 2.5 : 6; g.lineTo(cx + Math.cos(a) * rr, roof - 9 + Math.sin(a) * rr); } g.closePath(); g.fill();
      g.fillStyle = '#fff8d0'; for (const [sx, sy] of [[x + 4, roof + 2], [x + w - 5, roof + 6], [cx - 13, roof - 14], [cx + 14, roof - 10]]) { g.fillRect(sx - 1, sy, 3, 1); g.fillRect(sx, sy - 1, 1, 3); }
    }
    if (lv >= 6) { // a carpet to the door
      g.fillStyle = '#9b2335'; g.fillRect(cx - 3, base - 1, 7, 7); g.fillStyle = '#ffd43b'; g.fillRect(cx - 3, base - 1, 1, 7); g.fillRect(cx + 3, base - 1, 1, 7);
    }
    if (lv >= 7) { // golden trim along the roof
      g.fillStyle = '#ffd43b'; g.fillRect(x + Math.round(w * 0.1), roof + Math.round(h * 0.2), Math.round(w * 0.8), 1);
      g.fillStyle = '#fff3b0'; for (let i = 0; i < 5; i++) g.fillRect(x + Math.round(w * (0.14 + i * 0.18)), roof + Math.round(h * 0.2) - 1, 2, 1);
    }
    if (lv >= 8) { // two tall standards by the door
      for (const sx of [cx - Math.round(w * 0.34), cx + Math.round(w * 0.34)]) { g.fillStyle = '#3a3f4a'; g.fillRect(sx, base - 22, 1, 22); g.fillStyle = '#7a55a6'; g.fillRect(sx + 1, base - 22, 4, 9); g.fillStyle = '#ffd43b'; g.fillRect(sx + 1, base - 14, 4, 1); }
    }
    if (lv >= 9) { // a crown of stars
      g.fillStyle = '#ffd43b'; for (const dx of [-12, 12]) { g.fillRect(cx + dx - 1, roof - 9, 3, 1); g.fillRect(cx + dx, roof - 10, 1, 3); }
    }
    if (lv >= 10) { // the light of a legend
      g.fillStyle = 'rgba(255,225,120,.28)'; g.beginPath(); g.arc(cx, roof - 9, 13, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fffbe0'; g.fillRect(cx - 1, roof - 19, 3, 1); g.fillRect(cx, roof - 20, 1, 3);
    }
  }
  // 🧱 Depth. A building, a tower or a rock stands up from the ground: its foot (a part of its square, as fractions) cannot be
  // walked through, and whoever stands behind it is hidden by it. Open places (a plaza, a field, water, a camp…) stay flat.
  const MAP_FLAT_KINDS = ['forest', 'water', 'plaza', 'farm', 'yard', 'market', 'camp', 'entry'];
  const mapSolidKind = (kind) => !MAP_FLAT_KINDS.includes(kind);
  S.mapPaintTown = mapPaintTown;
  const mapFoot = (kind) => (kind === 'tower' ? { x1: 0.28, x2: 0.72, y1: 0.56, y2: 0.91 } : kind === 'cave' ? { x1: 0.14, x2: 0.86, y1: 0.56, y2: 0.84 } : kind === 'hall' ? { x1: 0.05, x2: 0.95, y1: 0.44, y2: 0.93 } : { x1: 0.05, x2: 0.95, y1: 0.52, y2: 0.93 });
  // One standing thing drawn alone on a clear canvas (only what is solid colour: no shadow), to lay over whoever is behind it
  function mapCutOut(d, w, h, drawIt) {
    const c = d.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    drawIt(g);
    try { const im = g.getImageData(0, 0, c.width, c.height); const a = im.data; for (let i = 3; i < a.length; i += 4) a[i] = a[i] > 235 ? 255 : 0; g.putImageData(im, 0, 0); } catch (e) { /* keep it as drawn */ }
    return c;
  }
  function mapDrawPlace(g, r, st, rnd, th) {
    const x = Math.round(r.x), y = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h);
    const cx = x + Math.round(w / 2);
    const tree = () => th.trees[Math.floor(rnd() * th.trees.length)];
    if (th.isles) { // every place of an island region lies on its own island
      const iy = y + Math.round(h * 0.56);
      g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(cx, iy + 2, w * 0.56, h * 0.44, 0, 0, 7); g.fill();
      g.fillStyle = '#ecd9a0'; g.beginPath(); g.ellipse(cx, iy, w * 0.54, h * 0.42, 0, 0, 7); g.fill();
      g.fillStyle = '#6ab44c'; g.beginPath(); g.ellipse(cx, iy - 1, w * 0.45, h * 0.33, 0, 0, 7); g.fill();
      g.fillStyle = '#5aa63c'; for (let i = 0; i < 10; i++) g.fillRect(cx - Math.round(w * 0.35) + Math.floor(rnd() * w * 0.7), iy - Math.round(h * 0.2) + Math.floor(rnd() * h * 0.4), 2, 1);
    }
    if (th.build === 'inside') return mapDrawRoom(g, r, st, rnd, th);
    if (th.build === 'region' && st.kind !== 'camp' && st.kind !== 'tower') return mapDrawRegionPlace(g, r, st, rnd, th);
    switch (st.kind) {
      case 'market': {
        if (mapUrban(th)) { g.fillStyle = '#cfc6b4'; g.fillRect(x + 2, y + 6, w - 4, h - 12); } else mapSand(g, x + 2, y + 6, w - 4, h - 12, rnd);
        const tx = x + Math.round(w * 0.28), ty = y + Math.round(h * 0.5), tr = Math.round(Math.min(w, h) * 0.2);
        g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(tx + 2, ty + tr * 0.7, tr, tr * 0.4, 0, 0, 7); g.fill();
        g.fillStyle = '#f1ece0'; g.beginPath(); g.moveTo(tx - tr, ty + tr * 0.6); g.lineTo(tx, ty - tr); g.lineTo(tx + tr, ty + tr * 0.6); g.closePath(); g.fill();
        g.fillStyle = st.roof; g.beginPath(); g.moveTo(tx - tr * 0.45, ty - tr * 0.3); g.lineTo(tx, ty - tr); g.lineTo(tx + tr * 0.45, ty - tr * 0.3); g.closePath(); g.fill();
        g.fillStyle = '#4a2f1a'; g.fillRect(tx - 3, ty + Math.round(tr * 0.6) - 8, 6, 8);
        const goods = ['#d0463c', '#e8922e', '#3f7fc8', '#6ab04c'];
        for (let k = 0; k < 4; k++) { const sx = x + Math.round(w * 0.56) + (k % 2) * 13, sy = y + Math.round(h * 0.36) + Math.floor(k / 2) * 13;
          g.fillStyle = '#8a5a2e'; g.fillRect(sx, sy, 12, 11); g.fillStyle = '#c99a5a'; g.fillRect(sx + 1, sy + 1, 10, 4); g.fillStyle = goods[k]; g.fillRect(sx + 2, sy + 2, 8, 2); }
        g.fillStyle = '#7a4a22'; g.beginPath(); g.arc(x + 9, y + h - 12, 4, 0, 7); g.fill(); g.beginPath(); g.arc(x + w - 9, y + h - 12, 4, 0, 7); g.fill();
        return { x: cx, y: y + h - 5 };
      }
      case 'yard': {
        if (mapUrban(th)) { // a sports court
          g.fillStyle = '#2f7a55'; g.fillRect(x + 4, y + 8, w - 8, h - 16); g.strokeStyle = '#f4f4f4'; g.lineWidth = 1;
          g.strokeRect(x + 6.5, y + 10.5, w - 13, h - 21); g.beginPath(); g.moveTo(cx + 0.5, y + 10); g.lineTo(cx + 0.5, y + h - 10); g.stroke(); g.beginPath(); g.arc(cx, y + h / 2, 6, 0, 7); g.stroke();
          g.fillStyle = '#e07a2e'; g.beginPath(); g.arc(cx + 9, y + h / 2 + 5, 2, 0, 7); g.fill();
          return { x: cx, y: y + h - 6 };
        }
        if (th.build === 'hut') { // beach volleyball
          g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect(x + 6.5, y + 12.5, w - 13, h - 25);
          g.fillStyle = '#6b4a22'; g.fillRect(cx - 1, y + 8, 2, h - 16); g.fillStyle = 'rgba(255,255,255,.75)'; for (let j = y + 12; j < y + h - 12; j += 3) g.fillRect(cx - 2, j, 4, 1);
          g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + 10, y + h / 2, 3, 0, 7); g.fill(); g.strokeStyle = '#e0564a'; g.beginPath(); g.arc(cx + 10, y + h / 2, 3, 0, 3); g.stroke();
          return null;
        }
        mapSand(g, x + 4, y + 8, w - 8, h - 16, rnd);
        mapFence(g, x + 4, y + 8, w - 8, h - 16, cx);
        for (const dx of [0.33, 0.67]) { const px = x + Math.round(w * dx), py = y + Math.round(h * 0.45);
          g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(px - 3, py + 7, 7, 2); g.fillStyle = '#8d9299'; g.fillRect(px - 1, py - 4, 2, 11); g.fillRect(px - 5, py - 1, 10, 2);
          g.fillStyle = '#c8c8d0'; g.beginPath(); g.arc(px, py - 6, 3, 0, 7); g.fill(); }
        g.fillStyle = '#7a4a22'; g.fillRect(x + Math.round(w * 0.2), y + Math.round(h * 0.7), 10, 4);
        return { x: cx, y: y + h - 5 };
      }
      case 'plaza': {
        const wy = y + Math.round(h * 0.55);
        if (th.build === 'hut') { // a deck with a bonfire
          mapRoad(g, { x: x + 3, y: y + 3, w: w - 6, h: h - 6 }, rnd, 'boardwalk');
          g.fillStyle = '#6a6a70'; g.beginPath(); g.arc(cx, wy, 8, 0, 7); g.fill(); g.fillStyle = '#3a2a1a'; g.beginPath(); g.arc(cx, wy, 6, 0, 7); g.fill();
          g.fillStyle = '#f08a2e'; g.beginPath(); g.moveTo(cx - 4, wy + 3); g.lineTo(cx, wy - 8); g.lineTo(cx + 4, wy + 3); g.closePath(); g.fill(); g.fillStyle = '#ffd24a'; g.fillRect(cx - 1, wy - 3, 2, 5);
          return null;
        }
        if (th.build === 'japanese') { g.fillStyle = '#d3ccba'; g.fillRect(x + 2, y + 2, w - 4, h - 4); for (let i = 0; i < (w * h) / 14; i++) { g.fillStyle = rnd() < 0.5 ? '#bfb8a4' : '#e3dccb'; g.fillRect(x + 2 + Math.floor(rnd() * (w - 5)), y + 2 + Math.floor(rnd() * (h - 5)), 1, 1); } }
        else if (th.road === 'snow' || th.road === 'sand' || th.road === 'dirt') { mapRoad(g, { x: x + 2, y: y + 2, w: w - 4, h: h - 4 }, rnd, th.road); }
        else if (!mapUrban(th)) { mapCobble(g, x + 2, y + 2, w - 4, h - 4, rnd, true); }
        else { g.fillStyle = th.build === 'store' ? '#e9dfcb' : '#c3c7cd'; g.fillRect(x + 2, y + 2, w - 4, h - 4); }
        g.fillStyle = 'rgba(255,255,255,.18)'; for (let i = x + 2; i < x + w - 2; i += 8) g.fillRect(i, y + 2, 1, h - 4); for (let j = y + 2; j < y + h - 2; j += 8) g.fillRect(x + 2, j, w - 4, 1);
        g.strokeStyle = 'rgba(60,60,60,.55)'; g.lineWidth = 1; g.strokeRect(x + 2.5, y + 2.5, w - 5, h - 5);
        g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(cx + 1, wy + 2, 9, 6, 0, 0, 7); g.fill();
        if (mapUrban(th)) { // a fountain
          g.fillStyle = '#d9dce2'; g.beginPath(); g.arc(cx, wy, 10, 0, 7); g.fill(); g.fillStyle = '#4aa3e0'; g.beginPath(); g.arc(cx, wy, 8, 0, 7); g.fill();
          g.fillStyle = '#bfe6ff'; g.beginPath(); g.arc(cx, wy, 3, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(cx - 0.5, wy - 6, 1, 5);
        } else { g.fillStyle = '#7a5a3a'; g.beginPath(); g.arc(cx, wy, 7, 0, 7); g.fill(); g.fillStyle = '#2a4a6a'; g.beginPath(); g.arc(cx, wy, 4, 0, 7); g.fill(); }
        for (const [lx, ly] of [[x + 7, y + 9], [x + w - 8, y + 9], [x + 7, y + h - 8], [x + w - 8, y + h - 8]]) {
          if (th.build === 'japanese') { g.fillStyle = '#8f8a80'; g.fillRect(lx - 1, ly - 5, 2, 6); g.fillRect(lx - 3, ly - 8, 6, 3); g.fillRect(lx - 2, ly, 4, 2); g.fillStyle = '#ffe9a0'; g.fillRect(lx - 1, ly - 7, 2, 1); }
          else { g.fillStyle = '#2f3a4a'; g.fillRect(lx - 1, ly - 9, 2, 10); g.fillRect(lx - 3, ly, 6, 2); g.fillStyle = '#ffe9a0'; g.fillRect(lx - 2, ly - 12, 4, 4); } }
        return null; // roads run up to its edge anyway
      }
      case 'forest': {
        const n = Math.max(5, Math.round((w * h) / 520));
        const pts = [];
        for (let k = 0; k < n; k++) pts.push([x + 8 + rnd() * (w - 16), y + 18 + rnd() * (h - 22)]);
        if (mapUrban(th)) { g.fillStyle = '#6ab44c'; g.fillRect(x + 3, y + 3, w - 6, h - 6); g.strokeStyle = '#4f9a3a'; g.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7); } // a park lawn
        pts.sort((a, b) => a[1] - b[1]).forEach(([px, py]) => mapDrawTree(g, Math.round(px), Math.round(py), 0.9 + rnd() * 0.5, mapUrban(th) ? 'oak' : tree()));
        return null;
      }
      case 'water': {
        g.fillStyle = mapUrban(th) ? '#d9dce2' : '#e8d690'; g.beginPath(); g.ellipse(cx, y + h / 2, w / 2 - 2, h / 2 - 6, 0, 0, 7); g.fill();
        g.fillStyle = th.snowy ? '#a9d6ec' : '#3f8fd8'; g.beginPath(); g.ellipse(cx, y + h / 2, w / 2 - 5, h / 2 - 9, 0, 0, 7); g.fill();
        g.fillStyle = th.snowy ? '#c9e8f6' : '#5aa8ea'; g.beginPath(); g.ellipse(cx - 3, y + h / 2 - 3, w / 2 - 13, h / 2 - 16, 0, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,.55)'; for (let k = 0; k < 6; k++) g.fillRect(x + 14 + Math.floor(rnd() * (w - 30)), y + 16 + Math.floor(rnd() * (h - 32)), 5, 1);
        if (th.build === 'japanese') for (const [dx, dy, c] of [[-6, -2, '#f08a2e'], [7, 3, '#f4f4f4'], [0, 6, '#e0564a']]) { g.fillStyle = c; g.fillRect(cx + dx, y + Math.round(h / 2) + dy, 4, 2); g.fillRect(cx + dx + 4, y + Math.round(h / 2) + dy, 1, 1); } // koi
        return null;
      }
      case 'farm': {
        g.fillStyle = '#7a5230'; g.fillRect(x + 4, y + 8, w - 8, h - 16);
        for (let j = y + 10; j < y + h - 10; j += 6) { g.fillStyle = '#5f3f24'; g.fillRect(x + 4, j + 3, w - 8, 1); for (let i = x + 7; i < x + w - 7; i += 6) { g.fillStyle = (i + j) % 4 ? '#5ab446' : '#e8c040'; g.fillRect(i, j, 2, 2); } }
        mapFence(g, x + 4, y + 8, w - 8, h - 16, cx);
        return { x: cx, y: y + h - 5 };
      }
      case 'cave': {
        g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(cx + 2, y + h * 0.8, w * 0.42, h * 0.12, 0, 0, 7); g.fill();
        g.fillStyle = '#7f8086'; g.beginPath(); g.moveTo(x + 4, y + h * 0.82); g.lineTo(x + w * 0.2, y + h * 0.38); g.lineTo(x + w * 0.42, y + h * 0.18); g.lineTo(x + w * 0.66, y + h * 0.3); g.lineTo(x + w - 4, y + h * 0.82); g.closePath(); g.fill();
        g.fillStyle = '#a3a4aa'; g.beginPath(); g.moveTo(x + w * 0.24, y + h * 0.42); g.lineTo(x + w * 0.42, y + h * 0.2); g.lineTo(x + w * 0.5, y + h * 0.42); g.closePath(); g.fill();
        g.fillStyle = '#15151a'; g.beginPath(); g.ellipse(cx, y + h * 0.8, w * 0.15, h * 0.26, 0, Math.PI, 0); g.fill();
        return { x: cx, y: Math.round(y + h * 0.84) };
      }
      case 'camp': {
        for (const [dx, col] of [[0.3, st.roof], [0.7, '#d9d2bd']]) { const px = x + Math.round(w * dx), py = y + Math.round(h * 0.55), s = Math.round(Math.min(w, h) * 0.17);
          g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(px + 2, py + s * 0.7, s, s * 0.35, 0, 0, 7); g.fill();
          g.fillStyle = col; g.beginPath(); g.moveTo(px - s, py + s * 0.6); g.lineTo(px, py - s); g.lineTo(px + s, py + s * 0.6); g.closePath(); g.fill();
          g.fillStyle = '#2a1c10'; g.beginPath(); g.moveTo(px - 3, py + s * 0.6); g.lineTo(px, py - s * 0.1); g.lineTo(px + 3, py + s * 0.6); g.closePath(); g.fill(); }
        g.fillStyle = '#5a3418'; g.fillRect(cx - 4, y + Math.round(h * 0.8), 8, 2); g.fillStyle = '#f08a2e'; g.fillRect(cx - 2, y + Math.round(h * 0.8) - 4, 4, 4); g.fillStyle = '#ffd24a'; g.fillRect(cx - 1, y + Math.round(h * 0.8) - 3, 2, 2);
        return { x: cx, y: y + h - 4 };
      }
      case 'tower': {
        const tw = Math.round(Math.min(w * 0.44, 40)), bx = cx - Math.round(tw / 2), top = y + Math.round(h * 0.1), bot = y + Math.round(h * 0.9);
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(bx + 3, bot - 1, tw, 4);
        if (mapUrban(th)) { // a glass high-rise
          g.fillStyle = '#dfe3e8'; g.fillRect(bx, top, tw, bot - top); g.fillStyle = st.roof; g.fillRect(bx, top, tw, 3);
          for (let j = top + 6; j < bot - 12; j += 7) for (let i = bx + 3; i + 5 <= bx + tw - 2; i += 8) { g.fillStyle = rnd() < 0.2 ? '#ffe9a0' : '#6aa7d6'; g.fillRect(i, j, 5, 4); }
          g.fillStyle = '#2f3a4a'; g.fillRect(cx - 4, bot - 9, 8, 9); g.fillStyle = '#9da1a8'; g.fillRect(cx - 1, top - 8, 1, 8);
        } else if (th.build === 'hut') { // a lighthouse
          for (let j = top + 10, k = 0; j < bot; j += 8, k++) { g.fillStyle = k % 2 ? '#e0564a' : '#f4f4f4'; g.fillRect(bx + 4, j, tw - 8, Math.min(8, bot - j)); }
          g.fillStyle = '#2f3a4a'; g.fillRect(bx + 2, top + 6, tw - 4, 4); g.fillStyle = '#ffe9a0'; g.fillRect(bx + 6, top, tw - 12, 6); g.fillStyle = '#e0564a'; g.fillRect(bx + 4, top - 3, tw - 8, 3);
          g.fillStyle = '#3a2a1a'; g.fillRect(cx - 3, bot - 8, 6, 8);
        } else if (th.build === 'japanese') { // a pagoda
          const tiers = 3, th2 = (bot - top) / tiers;
          for (let k = tiers - 1; k >= 0; k--) { const ty = top + k * th2, wv = Math.round(tw * (0.6 + k * 0.2));
            g.fillStyle = '#f1ebdd'; g.fillRect(cx - Math.round(wv / 2) + 3, ty + th2 * 0.45, wv - 6, th2 * 0.55 + 1); g.fillStyle = '#b83a2e'; g.fillRect(cx - Math.round(wv / 2) + 3, ty + th2 * 0.45, 2, th2 * 0.55); g.fillRect(cx + Math.round(wv / 2) - 5, ty + th2 * 0.45, 2, th2 * 0.55);
            g.fillStyle = st.roof; g.beginPath(); g.moveTo(cx - wv / 2 - 4, ty + th2 * 0.5); g.quadraticCurveTo(cx - wv * 0.3, ty + th2 * 0.3, cx - wv * 0.18, ty + 2); g.lineTo(cx + wv * 0.18, ty + 2); g.quadraticCurveTo(cx + wv * 0.3, ty + th2 * 0.3, cx + wv / 2 + 4, ty + th2 * 0.5); g.closePath(); g.fill(); }
          g.fillStyle = '#c9a53a'; g.fillRect(cx - 0.5, top - 6, 1, 8); g.fillStyle = '#3f2c1e'; g.fillRect(cx - 3, bot - 7, 6, 7);
        } else {
          g.fillStyle = '#b9bcc2'; g.fillRect(bx, top + 12, tw, bot - top - 12);
          g.fillStyle = '#9a9da4'; for (let yy = top + 15; yy < bot; yy += 4) g.fillRect(bx, yy, tw, 1);
          g.fillStyle = st.roof; g.beginPath(); g.moveTo(bx - 3, top + 14); g.lineTo(cx, top - 4); g.lineTo(bx + tw + 3, top + 14); g.closePath(); g.fill();
          g.fillStyle = '#f3d98a'; g.fillRect(cx - 2, top + 22, 4, 6); g.fillStyle = '#5a3418'; g.fillRect(cx - 3, bot - 10, 6, 10);
          g.strokeStyle = 'rgba(30,20,10,.7)'; g.lineWidth = 1; g.strokeRect(bx + 0.5, top + 12.5, tw - 1, bot - top - 13);
        }
        return { x: cx, y: bot };
      }
      default:
        if (th.build === 'stone') return mapDrawStone(g, r, st, rnd);
        if (th.build === 'adobe') return mapDrawAdobe(g, r, st, rnd);
        if (th.build === 'tent') return mapDrawTent(g, r, st, rnd);
        if (th.build === 'ruin') return mapDrawRuin(g, r, st, rnd);
        if (th.build === 'barn') return mapDrawBarn(g, r, st, rnd);
        if (th.build === 'scifi') return mapDrawScifi(g, r, st, rnd);
        if (th.snowy) { const door = mapDrawBuilding(g, r, st, rnd); mapSnowCap(g, r, st); return door; }
        return th.build === 'modern' ? mapDrawModern(g, r, st, rnd) : th.build === 'store' ? (st.kind === 'house' ? mapDrawModern(g, r, st, rnd) : mapDrawStore(g, r, st, rnd))
          : th.build === 'hut' ? mapDrawHut(g, r, st, rnd) : th.build === 'japanese' ? mapDrawJapanese(g, r, st, rnd) : mapDrawBuilding(g, r, st, rnd);
    }
  }
  // The whole place. tiles: [{…, px, py, ps}] with the squares already in drawing pixels.
  function mapPaintTown(cv, W, H, tiles, seed, themeKey, opt) {
    const flat = !!(opt && opt.flat); // 🧊 the 3D view: only the ground – what stands up is built there
    const th = mapThemeOf(themeKey);
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    const rnd = S.seeded(seed || 'map');
    g.fillStyle = th.ground[0]; g.fillRect(0, 0, W, H);
    for (let i = 0; i < (W * H) / 26; i++) { g.fillStyle = rnd() < 0.5 ? th.ground[1] : th.ground[2]; g.fillRect(Math.floor(rnd() * W), Math.floor(rnd() * H), 2, 1); }
    if (mapUrban(th)) { g.fillStyle = 'rgba(0,0,0,.07)'; for (let i = 0; i < W; i += 16) g.fillRect(i, 0, 1, H); for (let j = 0; j < H; j += 16) g.fillRect(0, j, W, 1); } // paving slabs
    if (th.floor === 'planks') { g.fillStyle = 'rgba(60,35,10,.22)'; for (let j = 5; j < H; j += 6) g.fillRect(0, j, W, 1); for (let j = 0, k = 0; j < H; j += 6, k++) for (let i = (k % 3) * 11; i < W; i += 34) g.fillRect(i, j, 1, 6); }
    if (th.floor === 'stone') { g.fillStyle = 'rgba(0,0,0,.16)'; for (let j = 11; j < H; j += 12) g.fillRect(0, j, W, 1); for (let j = 0, k = 0; j < H; j += 12, k++) for (let i = k % 2 ? 9 : 0; i < W; i += 18) g.fillRect(i, j, 1, 12); }
    if (th.floor === 'tile') { g.fillStyle = 'rgba(0,0,0,.07)'; for (let i = 0; i < W; i += 10) g.fillRect(i, 0, 1, H); for (let j = 0; j < H; j += 10) g.fillRect(0, j, W, 1); }
    if (th.floor === 'rock') { for (let i = 0; i < (W * H) / 240; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.07)'; g.beginPath(); g.ellipse(Math.floor(rnd() * W), Math.floor(rnd() * H), 4 + rnd() * 9, 2 + rnd() * 5, 0, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1; for (let i = 0; i < 14; i++) { const cx0 = Math.floor(rnd() * W), cy0 = Math.floor(rnd() * H); g.beginPath(); g.moveTo(cx0, cy0); g.lineTo(cx0 + 6 + rnd() * 10, cy0 + 3 - rnd() * 8); g.lineTo(cx0 + 12 + rnd() * 12, cy0 + 6 - rnd() * 6); g.stroke(); } }
    if (th.floor === 'metal') { g.fillStyle = 'rgba(0,0,0,.22)'; for (let i = 0; i < W; i += 20) g.fillRect(i, 0, 1, H); for (let j = 0; j < H; j += 20) g.fillRect(0, j, W, 1);
      g.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 3; i < W; i += 20) for (let j = 3; j < H; j += 20) g.fillRect(i, j, 1, 1);
      g.fillStyle = 'rgba(73,224,255,.18)'; for (let j = 40; j < H; j += 80) g.fillRect(0, j, W, 1); }
    if (th.build === 'scifi') { g.fillStyle = 'rgba(73,224,255,.10)'; for (let i = 0; i < W; i += 32) g.fillRect(i, 0, 1, H); for (let j = 0; j < H; j += 32) g.fillRect(0, j, W, 1); }
    if (th.floor === 'tatami') { g.fillStyle = '#5f6b3a'; for (let j = 0, k = 0; j < H; j += 14, k++) { g.fillRect(0, j, W, 1); for (let i = k % 2 ? 14 : 0; i < W; i += 28) g.fillRect(i, j, 1, 14); } }
    const seaY = th.sea ? H - Math.round(H * 0.15) : H;
    if (th.sea) {
      g.fillStyle = '#d9c68a'; g.fillRect(0, seaY - 5, W, 5); // wet sand
      g.fillStyle = '#35b2c9'; g.fillRect(0, seaY, W, H - seaY); g.fillStyle = '#2493b8'; g.fillRect(0, seaY + Math.round((H - seaY) * 0.5), W, H);
      g.fillStyle = '#f4fbff'; for (let i = 0; i < W; i += 3) g.fillRect(i, seaY - 1 + Math.round(Math.sin(i / 9) * 1.6), 3, 2);
      g.fillStyle = 'rgba(255,255,255,.55)'; for (let k = 0; k < 26; k++) g.fillRect(Math.floor(rnd() * W), seaY + 5 + Math.floor(rnd() * (H - seaY - 6)), 6, 1);
    }
    const squares = tiles.map((t) => ({ t, st: mapStyleOf(t, th), r: { x: t.px, y: t.py, w: t.ps, h: t.ps } }));
    // roads: from every door to a main street that leaves the place at the bottom
    const plaza = squares.find((s) => ['plaza', 'entry', 'r_castle', 'r_town'].includes(s.st.kind));
    const noDoor = th.build === 'inside' ? [plaza && plaza.st.kind === 'entry' ? 'entry' : ''] : ['forest', 'water', 'plaza'].concat(plaza ? [plaza.st.kind] : []);
    const doors = squares.filter((s) => !noDoor.includes(s.st.kind) && !(s.st.kind === 'yard' && th.build === 'hut')).map((s) => ({ s, x: Math.round(s.r.x + s.r.w / 2), y: Math.round(s.r.y + s.r.h) }));
    const hubX = plaza ? Math.round(plaza.r.x + plaza.r.w / 2) : doors.length ? Math.round(doors.reduce((a, d) => a + d.x, 0) / doors.length) : Math.round(W / 2);
    const hubY = plaza ? Math.round(plaza.r.y + plaza.r.h - (plaza.st.kind === 'plaza' ? 4 : 0)) : doors.length ? Math.min(...doors.map((d) => d.y)) : Math.round(H / 2);
    const RW = th.rw;
    const roads = [];
    const seg = (x1, y1, x2, y2) => roads.push({ x: Math.min(x1, x2) - RW / 2, y: Math.min(y1, y2) - RW / 2, w: Math.abs(x2 - x1) + RW, h: Math.abs(y2 - y1) + RW });
    if (squares.length) {
      seg(hubX, hubY, hubX, th.sea ? seaY + Math.round((H - seaY) * 0.55) : H + RW); // on a beach the main walk ends as a pier
      for (const d of doors) {
        const lane = Math.min(seaY - 12, Math.round((d.y + 12) / 26) * 26 + 6); // neighbours share a street
        seg(d.x, d.y - 2, d.x, lane);
        seg(d.x, lane, hubX, lane);
      }
    }
    if (th.port) {
      const ship = (sx, sy, big) => { const L = big ? 34 : 16;
        g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(sx - 2, sy + 5, L + 4, 1);
        g.fillStyle = '#6b4423'; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + L, sy); g.lineTo(sx + L - 4, sy + 5); g.lineTo(sx + 4, sy + 5); g.closePath(); g.fill();
        g.fillStyle = '#a9713c'; g.fillRect(sx + 1, sy, L - 2, 1);
        if (big) { g.fillStyle = '#4a3422'; g.fillRect(sx + 11, sy - 16, 1, 16); g.fillRect(sx + 23, sy - 13, 1, 13); g.fillStyle = '#f4f1ea'; g.fillRect(sx + 5, sy - 14, 13, 9); g.fillRect(sx + 19, sy - 11, 10, 7); g.fillStyle = '#d9d2bd'; g.fillRect(sx + 5, sy - 10, 13, 1); g.fillStyle = '#b0403a'; g.fillRect(sx + 12, sy - 18, 5, 2); }
        else { g.fillStyle = '#c99a5a'; g.fillRect(sx + 5, sy + 1, 6, 2); } };
      for (const fx of [0.2, 0.8]) { const pxr = Math.round(W * fx); if (Math.abs(pxr - hubX) < 34) continue;
        const pier = { x: pxr - 5, y: seaY - 6, w: 10, h: Math.round((H - seaY) * 0.62) + 6 }; g.fillStyle = '#8a6a3c'; g.fillRect(pier.x - 1, pier.y, pier.w + 2, pier.h + 1); mapRoad(g, pier, rnd, 'boardwalk');
        g.fillStyle = '#5a3a1e'; for (let j = pier.y + 6; j < pier.y + pier.h; j += 9) { g.fillRect(pier.x - 2, j, 2, 3); g.fillRect(pier.x + pier.w, j, 2, 3); }
        ship(fx < 0.5 ? pxr + 12 : pxr - 46, seaY + Math.round((H - seaY) * 0.3), true); }
      for (const fx of [0.38, 0.62, 0.94]) { const bxr = Math.round(W * fx); if (Math.abs(bxr - hubX) > 22) ship(bxr, seaY + Math.round((H - seaY) * (0.55 + rnd() * 0.25)), false); }
    }
    g.fillStyle = MAP_ROAD_EDGE[th.road] || '#6f7a5c'; for (const r of roads) g.fillRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2);
    for (const r of roads) mapRoad(g, r, rnd, th.road);
    const onRoad = (x, y, pad) => roads.some((r) => x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad + 8);
    const busy = (x, y, pad) => y > seaY - 10 || squares.some((s) => x > s.r.x - pad && x < s.r.x + s.r.w + pad && y > s.r.y - pad && y < s.r.y + s.r.h + pad + 6) || onRoad(x, y, pad);
    if (th.road === 'asphalt') { // a few parked cars
      for (const r of roads.filter((q) => q.w > 60).slice(0, 5)) { const cxr = Math.round(r.x + 14 + rnd() * (r.w - 34)), cyr = Math.round(r.y + 2);
        g.fillStyle = ['#d0463c', '#3f7fc8', '#f0b23e', '#f4f4f4', '#3a3f4a'][Math.floor(rnd() * 5)]; g.fillRect(cxr, cyr, 12, 6); g.fillStyle = '#bfe0f2'; g.fillRect(cxr + 3, cyr + 1, 6, 4); g.fillStyle = '#1d2230'; g.fillRect(cxr + 1, cyr + 6, 3, 1); g.fillRect(cxr + 8, cyr + 6, 3, 1); }
    }
    // small things where nothing else is
    for (let i = 0; i < 30; i++) {
      const x = 14 + Math.floor(rnd() * (W - 28)), y = 22 + Math.floor(rnd() * (H - 34));
      if (busy(x, y, 8)) continue;
      const k = rnd();
      if (th.build === 'inside') continue; // floors stay clear
      if (th.deco) { mapDeco(g, x, y, k, rnd, th); continue; }
      if (th.isles) {
        if (k < 0.55) { g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x, y, 6, 1); g.fillRect(x + 4, y + 3, 5, 1); }
        else if (k < 0.75) { g.fillStyle = '#ecd9a0'; g.beginPath(); g.ellipse(x, y, 8, 4, 0, 0, 7); g.fill(); g.fillStyle = '#6ab44c'; g.beginPath(); g.ellipse(x, y - 1, 5, 2, 0, 0, 7); g.fill(); mapDrawTree(g, x, y, 0.45, 'palm'); }
        else { g.fillStyle = '#6f7780'; g.beginPath(); g.moveTo(x - 4, y + 2); g.lineTo(x - 1, y - 5); g.lineTo(x + 2, y - 1); g.lineTo(x + 5, y + 2); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(x - 5, y + 2, 11, 1); }
        continue;
      }
      if (th.lava) {
        if (k < 0.28) { g.fillStyle = 'rgba(255,120,40,.3)'; g.beginPath(); g.ellipse(x, y, 11, 6, 0, 0, 7); g.fill(); g.fillStyle = '#e0541e'; g.beginPath(); g.ellipse(x, y, 8, 4, 0, 0, 7); g.fill(); g.fillStyle = '#ffb43a'; g.beginPath(); g.ellipse(x - 1, y, 4, 2, 0, 0, 7); g.fill(); }
        else if (k < 0.55) mapDrawTree(g, x, y, 0.6, 'dead');
        else if (k < 0.82) { g.fillStyle = '#2a2430'; g.beginPath(); g.moveTo(x - 4, y + 2); g.lineTo(x - 1, y - 9); g.lineTo(x + 1, y - 3); g.lineTo(x + 3, y - 7); g.lineTo(x + 5, y + 2); g.closePath(); g.fill(); g.fillStyle = '#4f4658'; g.fillRect(x - 1, y - 8, 1, 6); }
        else { g.fillStyle = '#d9d2c4'; g.fillRect(x - 2, y - 2, 4, 3); g.fillRect(x - 1, y + 1, 2, 1); g.fillStyle = '#2a2430'; g.fillRect(x - 1, y - 1, 1, 1); g.fillRect(x + 1, y - 1, 1, 1); }
        continue;
      }
      if (th.build === 'region') {
        if (th.snow) { if (k < 0.5) mapDrawTree(g, x, y, 0.55, 'pine'); else { g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, y, 7, 2.5, 0, 0, 7); g.fill(); g.fillStyle = '#c9d6df'; g.fillRect(x - 5, y + 2, 10, 1); } }
        else if (th.trees[0] === 'palm') { if (k < 0.2) mapDrawTree(g, x, y, 0.6, 'palm'); else if (k < 0.6) { g.strokeStyle = '#c9a868'; g.lineWidth = 1; g.beginPath(); g.arc(x, y + 6, 9, 3.6, 5.8); g.stroke(); } else { g.fillStyle = '#4f9a3a'; g.fillRect(x, y - 6, 2, 7); g.fillRect(x - 3, y - 3, 2, 3); g.fillRect(x - 3, y - 1, 3, 1); g.fillRect(x + 3, y - 5, 2, 3); g.fillRect(x + 2, y - 3, 3, 1); } }
        else if (k < 0.5) mapDrawTree(g, x, y, 0.5 + rnd() * 0.2, th.trees[Math.floor(rnd() * th.trees.length)]);
        else if (k < 0.8) { g.fillStyle = th.ground[2]; g.beginPath(); g.ellipse(x, y, 8, 4, 0, Math.PI, 0); g.fill(); g.fillStyle = th.ground[1]; g.beginPath(); g.ellipse(x - 1, y, 5, 2.5, 0, Math.PI, 0); g.fill(); }
        else { g.fillStyle = '#8a8a8a'; g.beginPath(); g.ellipse(x, y, 3, 2, 0, 0, 7); g.fill(); }
        continue;
      }
      if (th.build === 'cottage') {
        if (k < 0.4) mapDrawBush(g, x, y);
        else { const c = ['#f2f2f2', '#ffd24a', '#e87aa8', '#7ab0ff'][Math.floor(rnd() * 4)]; g.fillStyle = '#3d8f33'; g.fillRect(x, y, 1, 2); g.fillStyle = c; g.fillRect(x - 1, y - 1, 3, 1); g.fillRect(x, y - 2, 1, 3); }
      } else if (th.build === 'modern') {
        if (k < 0.35) mapDrawTree(g, x, y, 0.8, 'street');
        else if (k < 0.7) { g.fillStyle = '#2f3a4a'; g.fillRect(x, y - 10, 1, 11); g.fillRect(x - 1, y, 3, 1); g.fillStyle = '#ffe9a0'; g.fillRect(x - 1, y - 12, 3, 2); } // street lamp
        else { g.fillStyle = '#7a5232'; g.fillRect(x - 5, y, 10, 2); g.fillStyle = '#3a3f4a'; g.fillRect(x - 4, y + 2, 1, 2); g.fillRect(x + 3, y + 2, 1, 2); } // bench
      } else if (th.build === 'store') {
        if (k < 0.35) mapDrawTree(g, x, y, 0.8, 'planter');
        else if (k < 0.65) { g.fillStyle = '#7a5232'; g.fillRect(x - 5, y, 10, 2); g.fillStyle = '#3a3f4a'; g.fillRect(x - 4, y + 2, 1, 2); g.fillRect(x + 3, y + 2, 1, 2); }
        else { g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(x, y + 2, 6, 2, 0, 0, 7); g.fill(); g.fillStyle = '#f4f4f4'; g.beginPath(); g.arc(x, y - 3, 5, 0, 7); g.fill(); g.fillStyle = '#3a3f4a'; g.fillRect(x, y - 3, 1, 6); } // cafe table
      } else if (th.build === 'hut') {
        if (k < 0.4) { const c = ['#e0564a', '#3f9fd8', '#f0b23e', '#7ac06a'][Math.floor(rnd() * 4)]; g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(x + 2, y + 3, 8, 3, 0, 0, 7); g.fill();
          g.fillStyle = c; g.beginPath(); g.arc(x, y - 2, 7, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x, y - 2); g.arc(x, y - 2, 7, 0, 0.8); g.closePath(); g.fill(); g.beginPath(); g.moveTo(x, y - 2); g.arc(x, y - 2, 7, 2.1, 2.9); g.closePath(); g.fill(); g.beginPath(); g.moveTo(x, y - 2); g.arc(x, y - 2, 7, 4.2, 5); g.closePath(); g.fill(); } // parasol
        else if (k < 0.65) { g.fillStyle = ['#e0564a', '#3f9fd8', '#f4f4f4'][Math.floor(rnd() * 3)]; g.fillRect(x - 3, y - 5, 6, 10); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(x - 3, y - 2, 6, 1); g.fillRect(x - 3, y + 2, 6, 1); } // towel
        else { g.fillStyle = k < 0.85 ? '#f6b6a0' : '#fff'; g.fillRect(x, y, 2, 2); g.fillRect(x - 1, y + 1, 4, 1); } // shell
      } else {
        if (k < 0.3) { g.fillStyle = '#8f8a80'; g.fillRect(x - 1, y - 5, 2, 6); g.fillRect(x - 3, y - 8, 6, 3); g.fillRect(x - 2, y, 4, 2); g.fillStyle = '#ffe9a0'; g.fillRect(x - 1, y - 7, 2, 1); } // stone lantern
        else if (k < 0.55) { for (const dx of [-3, 0, 3]) { g.fillStyle = '#4f9a3a'; g.fillRect(x + dx, y - 12 - (dx ? 0 : 3), 1, 13 + (dx ? 0 : 3)); g.fillStyle = '#7ac06a'; g.fillRect(x + dx - 1, y - 9, 3, 1); g.fillRect(x + dx - 1, y - 5, 3, 1); } } // bamboo
        else if (k < 0.8) { g.fillStyle = '#8a8a8a'; g.beginPath(); g.ellipse(x, y, 4, 3, 0, 0, 7); g.fill(); g.fillStyle = '#a8a8a8'; g.fillRect(x - 2, y - 2, 3, 1); } // rock
        else { g.fillStyle = '#ffd3e2'; g.fillRect(x, y, 1, 1); g.fillRect(x + 3, y + 2, 1, 1); g.fillRect(x - 2, y + 3, 1, 1); } // fallen petals
      }
    }
    // the places, back to front
    const up = { th, solids: [], trees: [] }; // 🧱 what stands up from the ground: you cannot walk through it, and you can walk behind it
    const standing = th.build !== 'inside' && th.build !== 'region' && !th.isles;
    for (const s of squares) if (standing && mapSolidKind(s.st.kind)) { // the shadow a building casts (light from the upper left)
      const f = mapFoot(s.st.kind);
      if (!flat) { g.fillStyle = 'rgba(0,0,0,.16)';
      g.fillRect(Math.round(s.r.x + s.r.w * f.x1 + 5), Math.round(s.r.y + s.r.h * (f.y1 - 0.12) + 4), Math.round(s.r.w * (f.x2 - f.x1)), Math.round(s.r.h * (f.y2 - f.y1 + 0.12))); }
      up.solids.push(s);
    }
    squares.slice().sort((a, b) => a.r.y + a.r.h - (b.r.y + b.r.h)).forEach((s) => { if (flat && up.solids.includes(s)) return; mapDrawPlace(g, s.r, s.st, S.seeded(s.t.id || s.t.n), th); if (s.t.lvl > 1 && th.build !== 'inside') mapDrawFame(g, s.r, s.t.lvl); });
    for (const s of squares) if (th.level === 'town' && !['forest', 'water', 'plaza', 'farm', 'yard', 'market', 'cave', 'camp'].includes(s.st.kind) && rnd() < 0.7) {
      const side = rnd() < 0.5 ? s.r.x - 7 : s.r.x + s.r.w + 7, ty = s.r.y + s.r.h - 6;
      if (!busy(side, ty - 8, 2) && side > 12 && side < W - 12) { const tr = { x: Math.round(side), y: Math.round(ty), s: 0.85, type: th.trees[Math.floor(rnd() * th.trees.length)] }; if (!flat) mapDrawTree(g, tr.x, tr.y, tr.s, tr.type); if (standing) up.trees.push(tr); }
    }
    // the edge of the map
    const edge = [];
    if (th.edge === 'none') { /* open country */ }
    else if (th.edge === 'walls') { // the outer walls of the building, with windows and the front door
      const T = 7;
      g.fillStyle = th.wallc; g.fillRect(0, 0, W, T); g.fillRect(0, H - T, W, T); g.fillRect(0, 0, T, H); g.fillRect(W - T, 0, T, H);
      g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(0, 0, W, 1); g.fillRect(0, 0, 1, H);
      if (th.dark) { g.fillStyle = '#f08a2e'; for (let i = 50; i < W - 40; i += 90) { g.fillRect(i, T, 2, 3); g.fillRect(i - 1, T + 3, 4, 1); } } // torches instead of windows
      else { g.fillStyle = th.floor === 'metal' ? '#49e0ff' : '#9fd0ee'; for (let i = 40; i < W - 50; i += 70) { g.fillRect(i, 2, 22, 3); if (Math.abs(i + 11 - hubX) > 40) g.fillRect(i, H - 5, 22, 3); }
        for (let j = 50; j < H - 50; j += 70) { g.fillRect(2, j, 3, 22); g.fillRect(W - 5, j, 3, 22); } }
      g.fillStyle = th.dark ? '#0f0d10' : th.floor === 'metal' ? '#2a3040' : '#a8443c'; g.fillRect(hubX - 9, H - T, 18, T); g.fillStyle = '#e8c860'; g.fillRect(hubX - 9, H - T, 1, T); g.fillRect(hubX + 8, H - T, 1, T); // front door
    }
    else if (th.edge === 'rampart') { // the town wall: battlements, corner towers and the gate where the main street leaves
      const T = 9, gx = squares.length ? hubX : Math.round(W / 2);
      const wallSeg = (x0, y0, w0, h0) => { g.fillStyle = '#2f333c'; g.fillRect(x0 - 1, y0 - 1, w0 + 2, h0 + 2); g.fillStyle = '#aeb1b8'; g.fillRect(x0, y0, w0, h0);
        g.fillStyle = '#8f939b'; if (w0 >= h0) { for (let i = x0 + 4; i < x0 + w0; i += 8) g.fillRect(i, y0, 1, h0); g.fillRect(x0, y0 + Math.floor(h0 / 2), w0, 1); g.fillStyle = '#cfd2d8'; for (let i = x0; i < x0 + w0 - 2; i += 6) g.fillRect(i, y0, 3, 2); }
        else { for (let j = y0 + 4; j < y0 + h0; j += 8) g.fillRect(x0, j, w0, 1); g.fillRect(x0 + Math.floor(w0 / 2), y0, 1, h0); g.fillStyle = '#cfd2d8'; for (let j = y0; j < y0 + h0 - 2; j += 6) g.fillRect(x0, j, 2, 3); } };
      wallSeg(0, 0, W, T); wallSeg(0, 0, T, H); wallSeg(W - T, 0, T, H); wallSeg(0, H - T, gx - 12, T); wallSeg(gx + 12, H - T, W - gx - 12, T);
      const tower = (tx, ty, rr) => { g.fillStyle = '#2f333c'; g.beginPath(); g.arc(tx, ty, rr + 1, 0, 7); g.fill(); g.fillStyle = '#b9bcc2'; g.beginPath(); g.arc(tx, ty, rr, 0, 7); g.fill(); g.fillStyle = '#8f939b'; g.beginPath(); g.arc(tx, ty, rr - 3, 0, 7); g.fill(); g.fillStyle = '#cfd2d8'; for (let a = 0; a < 6.2; a += 0.8) g.fillRect(Math.round(tx + Math.cos(a) * (rr - 1)) - 1, Math.round(ty + Math.sin(a) * (rr - 1)) - 1, 2, 2); };
      for (const [tx, ty] of [[8, 8], [W - 8, 8], [8, H - 8], [W - 8, H - 8]]) tower(tx, ty, 9);
      for (const [tx, ty] of [[Math.round(W / 2), 6], [6, Math.round(H / 2)], [W - 6, Math.round(H / 2)]]) tower(tx, ty, 6);
      for (const sgn of [-1, 1]) { g.fillStyle = '#2f333c'; g.fillRect(gx + sgn * 16 - 6, H - T - 6, 12, T + 6); g.fillStyle = '#b9bcc2'; g.fillRect(gx + sgn * 16 - 5, H - T - 5, 10, T + 5); g.fillStyle = '#cfd2d8'; for (let i = -5; i < 4; i += 4) g.fillRect(gx + sgn * 16 + i, H - T - 7, 2, 2); g.fillStyle = '#b0403a'; g.fillRect(gx + sgn * 16 - 1, H - T - 13, 1, 7); g.fillRect(gx + sgn * 16, H - T - 13, 5, 3); }
    }
    else if (th.edge === 'fence') { // a wooden fence around the land, open at the road
      const gx = squares.length ? hubX : Math.round(W / 2);
      g.fillStyle = '#8a5a2e'; for (let i = 6; i <= W - 6; i += 6) { g.fillRect(i, 5, 2, 6); if (Math.abs(i - gx) > 12) g.fillRect(i, H - 9, 2, 6); } for (let j = 8; j <= H - 8; j += 6) { g.fillRect(5, j, 2, 5); g.fillRect(W - 7, j, 2, 5); }
      g.fillStyle = '#a9713c'; g.fillRect(6, 7, W - 12, 1); g.fillRect(6, H - 7, gx - 18, 1); g.fillRect(gx + 12, H - 7, W - gx - 18, 1); g.fillRect(5, 8, 1, H - 16); g.fillRect(W - 6, 8, 1, H - 16);
      for (let x = 30; x < W - 20; x += 70 + Math.floor(rnd() * 40)) edge.push([x, 22 + rnd() * 3]);
    }
    else if (th.edge === 'sparse') { // open land: a tree here and there along the edge
      for (let x = 14; x < W; x += 34 + Math.floor(rnd() * 26)) { edge.push([x, 17 + rnd() * 5]); if (rnd() < 0.5 && (Math.abs(x - hubX) > 22 || !squares.length)) edge.push([x + 9, H - 3 - rnd() * 3]); }
      for (let y = 44; y < H - 14; y += 36 + Math.floor(rnd() * 26)) { edge.push([9 + rnd() * 4, y]); edge.push([W - 9 - rnd() * 4, y + 8]); }
    }
    else if (th.edge === 'ring') { // a ring of trees, open where the main street leaves
      for (let x = 8; x < W; x += 15) { edge.push([x + rnd() * 3, 16 + rnd() * 2]); if (Math.abs(x - hubX) > 16 || !squares.length) edge.push([x + rnd() * 3, H - 2 - rnd() * 2]); }
      for (let y = 30; y < H - 8; y += 15) { edge.push([8 + rnd() * 2, y + rnd() * 3]); edge.push([W - 8 - rnd() * 2, y + rnd() * 3]); }
      if (th.dense) { // deep forest: a second row behind the first
        for (let x = 15; x < W; x += 15) { edge.push([x + rnd() * 3, 30 + rnd() * 3]); if (Math.abs(x - hubX) > 26 || !squares.length) edge.push([x + rnd() * 3, H - 15 - rnd() * 2]); }
        for (let y = 38; y < H - 20; y += 15) { edge.push([21 + rnd() * 3, y + rnd() * 3]); edge.push([W - 21 - rnd() * 3, y + rnd() * 3]); }
      }
    } else if (th.sea) { // palms along the land side
      for (let x = 10; x < W; x += 26) edge.push([x + rnd() * 8, 17 + rnd() * 3]);
      for (let y = 40; y < seaY - 20; y += 30) { edge.push([9 + rnd() * 3, y + rnd() * 6]); edge.push([W - 9 - rnd() * 3, y + rnd() * 6]); }
    } else { // a street around the block
      const ring = [{ x: 0, y: 0, w: W, h: 9 }, { x: 0, y: H - 9, w: W, h: 9 }, { x: 0, y: 0, w: 9, h: H }, { x: W - 9, y: 0, w: 9, h: H }];
      g.fillStyle = MAP_ROAD_EDGE[th.road]; for (const r of ring) g.fillRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2);
      for (const r of ring) mapRoad(g, r, rnd, th.road);
    }
    edge.sort((a, b) => a[1] - b[1]).forEach(([x, y]) => { const tr = { x: Math.round(x), y: Math.round(y), s: 1, type: th.trees[Math.floor(rnd() * th.trees.length)] }; if (!flat) mapDrawTree(g, tr.x, tr.y, tr.s, tr.type); if (standing) up.trees.push(tr); });
    up.roads = roads; up.squares = squares; up.hub = { x: hubX, y: hubY }; up.seaY = seaY;
    return up;
  }
  // Without the AI: the places are picked out of the description by their words ("a market to the west").
  function mapPlacesFromWords(text, level) {
    const TABLE = mapKindTable(level);
    const out = [];
    const used = new Set();
    for (const raw of String(text || '').split(/[,.;\n]|\band\b|\bwith\b/i)) {
      const part = raw.trim();
      if (!part) continue;
      const hit = TABLE.map(([k, re]) => ({ k, m: re.exec(part) })).filter((x) => x.m).sort((a, b) => a.m.index - b.m.index)[0];
      if (!hit) continue;
      const before = part.slice(0, hit.m.index).replace(/\b(a|an|the|there|is|are|has|have|its|some|one|two|small|big|large|little|town|village|city|of|in|at|on|to|near|by|beside|next)\b/gi, ' ')
        .replace(/\b(north|south|east|west|cent(er|re)|middle|left|right|top|bottom)(ern)?\b/gi, ' ').trim().split(/\s+/).filter(Boolean).slice(-2).join(' ');
      let name = (before + ' ' + hit.m[0]).trim().replace(/\s+/g, ' ');
      name = name.charAt(0).toUpperCase() + name.slice(1);
      if (used.has(name.toLowerCase())) continue;
      used.add(name.toLowerCase());
      const w = /\bwest|left\b/i.test(part), e = /\beast|right\b/i.test(part), n = /\bnorth|top\b/i.test(part), s = /\bsouth|bottom\b/i.test(part), c = /cent(er|re)|middle/i.test(part);
      out.push([name, hit.k, w ? 1 : e ? 5 : c ? 3 : 0, n ? 1 : s ? 4 : c ? 2 : 0, /\b(big|large|huge|great|grand)\b/i.test(part) ? 'L' : /\b(small|tiny|little)\b/i.test(part) ? 'S' : 'M', part.slice(0, 80)]);
    }
    return out.slice(0, 12);
  }

  // ---------------------------------------------------------------
  // 📜 Quests: when the story gives you enemies to defeat ("defeat the thugs around here"), the NovelAI script reads it
  // into a quest and the enemies come onto the map. Beating them in fights counts the quest down. Kept per story.
  //   quest = { id, title, enemy, count, left, str, giver, at, done }
  // ---------------------------------------------------------------
  const QUEST = { max: 3, bonus: (q) => 20 * q.count, wait: 45000 };
  S.QUEST = QUEST;
  const QUEST_WORDS = /\b(defeat|beat up|fight off|fight them|drive (?:them |it )?(?:off|out|away)|get rid of|deal with|take care of|take (?:them |him |her )?(?:down|out)|kill|slay|hunt(?: down)?|clear out|wipe out|chase (?:off|away)|bounty|ambush(?:ed)?|attack(?:s|ed|ing)?|surround(?:s|ed)?|block(?:s|ed)? (?:the|your|her|his) (?:way|path|road))\b/i;
  // …and words that sound like an errand: someone to go and talk to, something to bring to someone (needs script 3.30+)
  const ERRAND_WORDS = /\b((?:talk|speak) (?:to|with)|go (?:and )?(?:see|find|talk|ask)|deliver|(?:bring|take|carry|give|hand) (?:it|this|that|the|these|those|him|her|them)\b[^.!?]{0,60}\bto\b|look(?:ing)? for\b|report (?:back )?to|(?:letter|package|parcel|message|note) for\b|needs? to (?:see|meet|find|talk)|wants? to (?:see|meet|talk)|(?:is|are) (?:looking|waiting|asking) for you|should (?:see|meet|find|visit))/i;
  const ERRAND = { talk: { money: 15, exp: 10 }, deliver: { money: 30, exp: 20 } };
  S.ERRAND = ERRAND;
  const questIsErrand = (q) => q.kind === 'talk' || q.kind === 'deliver';
  S.questIsErrand = questIsErrand;
  const questProper = (q) => /^\p{Lu}/u.test(q.who || '') && !/^(The|A|An)\s/.test(q.who || ''); // "Tom", not "the blacksmith"
  // 🗺 Stats, inventory and quests belong to the map (its top map), not only to the story key: the map is found even when
  // the story key is not (the script panel closed, the story text off the page), and a saved game carries them with it.
  const ownCache = { at: 0, root: '', story: '' };
  function gameRoot() {
    if (Date.now() - ownCache.at < 1500) return ownCache.root;
    let root = '', story = '';
    try {
      const st = mapStore();
      let r = mapRec(st);
      for (let n = 0; r && r.parent && n < 20; n++) { const up = st.list.find((x) => x.id === r.parent); if (!up) break; r = up; }
      if (r) { root = r.id; story = r.story || ''; }
    } catch (e) { root = ''; }
    ownCache.at = Date.now(); ownCache.root = root; ownCache.story = story;
    return root;
  }
  // the story this map belongs to: the open story's key, or else the one written on the map
  const ownStory = () => (gameRoot() ? ownCache.story : '') || S.storyKey() || '';
  function ownSlot(kind) {
    const root = gameRoot();
    const k = S.storyKey() || ownCache.story || '';
    if (!root) return kind + ':' + (k || 'none');
    const slot = kind + ':map:' + root;
    if (S.GM_getValue(slot, undefined) === undefined) { // first time: what this story had so far moves along with its map
      for (const from of [ownCache.story, k, 'none']) { // the map's own story first: the open story's key can be a passing one
        const old = from ? S.GM_getValue(kind + ':' + from, undefined) : undefined;
        if (old !== undefined && old !== null) { S.GM_setValue(slot, old); break; }
      }
    }
    return slot;
  }
  const ownDrop = () => { ownCache.at = 0; };
  // written to the map's slot, and a copy under the story, so a new top map in this story starts from where you are
  const ownSet = (kind, v) => { S.GM_setValue(ownSlot(kind), v); const k = ownStory(); if (k && gameRoot()) S.GM_setValue(kind + ':' + k, v); };
  S.ownSet = ownSet;
  const questSlot = () => ownSlot('quests');
  const getQuests = () => { const v = S.GM_getValue(questSlot(), null); return Array.isArray(v) ? v : []; };
  S.getQuests = getQuests;
  const questWatch = new Set();
  const questBeaten = new Set();
  S.questBeaten = questBeaten; // the map people who were beaten: they are the ones to leave
  const setQuests = (list) => { ownSet('quests', list.slice(-12)); for (const fn of [...questWatch]) { try { fn(); } catch (e) { questWatch.delete(fn); } } };
  S.setQuests = setQuests;
  const questsOpen = () => getQuests().filter((q) => !q.done && q.left > 0);
  S.questsOpen = questsOpen;
  const questPlural = (q) => (q.count > 1 ? (/(s|x|ch|sh)$/.test(q.enemy) ? q.enemy + (/(ves|ies|men)$/.test(q.enemy) || /s$/.test(q.enemy) ? '' : 'es') : q.enemy + 's') : q.enemy);
  S.questPlural = questPlural;
  function questTell(msg) { tellViewer(msg); if (S.mapUi && S.mapUi.say) S.mapUi.say(msg); }
  function questAdd(a) {
    if (a.kind === 'talk' || a.kind === 'deliver') { // 💬 📦 go to someone
      const who = String(a.who || '').replace(/\s+/g, ' ').trim().slice(0, 40);
      if (!who) return null;
      const all = getQuests();
      if (all.some((q) => !q.done && questIsErrand(q) && String(q.who).toLowerCase() === who.toLowerCase())) return null;
      if (all.filter((q) => !q.done).length >= QUEST.max) return null;
      const item = a.kind === 'deliver' ? String(a.item || '').trim().slice(0, 40) : '';
      const q = { id: 'q' + Date.now().toString(36), kind: a.kind, who, item, title: String(a.title || (a.kind === 'deliver' ? 'Bring ' + (item || 'it') + ' to ' + who : 'Talk to ' + who)).slice(0, 50),
        count: 1, left: 1, str: 0, giver: String(a.giver || '').slice(0, 40), at: Date.now(), done: 0 };
      all.push(q);
      setQuests(all);
      questTell('📜 New quest: ' + q.title + ' – ' + who + ' is marked ❗ on the map. ' + (a.kind === 'deliver' ? 'Bring it' : 'Talk') + ' to them for +' + ERRAND[a.kind].money + ' 💰 and +' + ERRAND[a.kind].exp + ' exp.');
      return q;
    }
    const enemy = String(a.enemy || '').toLowerCase().replace(/[^a-z' -]/g, '').trim().slice(0, 30);
    if (!enemy) return null;
    const list = getQuests();
    if (list.some((q) => !q.done && q.enemy === enemy)) return null; // that one is running already
    if (list.filter((q) => !q.done).length >= QUEST.max) return null;
    const count = Math.max(1, Math.min(5, Math.round(a.count) || 3));
    const q = { id: 'q' + Date.now().toString(36), title: String(a.title || 'Defeat the ' + enemy).slice(0, 50), enemy, count, left: count,
      str: Math.max(1, Math.min(5, Math.round(a.str) || 2)), giver: String(a.giver || '').slice(0, 40), at: Date.now(), done: 0 };
    list.push(q);
    setQuests(list);
    questTell('📜 New quest: ' + q.title + ' – ' + q.count + ' ' + questPlural(q) + ' (💪 ' + q.str + ' each) are on the map. Beat them all for +' + QUEST.bonus(q) + ' 💰.');
    return q;
  }
  function questHit(id) { // one of its enemies was beaten
    const list = getQuests();
    const q = list.find((x) => x.id === id);
    if (!q || q.done) return null;
    q.left = Math.max(0, q.left - 1);
    if (!q.left) q.done = Date.now();
    setQuests(list);
    return { quest: q, done: !!q.done };
  }
  function questDrop(id) { setQuests(getQuests().filter((q) => q.id !== id)); }
  // The errand quest a person is the goal of (by the mark the map gave them, or by their name).
  function questFor(p) {
    const n = String((p && p.n) || '').trim().toLowerCase();
    return questsOpen().find((q) => questIsErrand(q) && ((p && p.goal === q.id) || (questProper(q) && n && n === String(q.who).trim().toLowerCase()))) || null;
  }
  function questDeliver(id) { // you reached the person: the quest is done, with its reward
    const list = getQuests();
    const q = list.find((x) => x.id === id);
    if (!q || q.done || !questIsErrand(q)) return null;
    q.left = 0; q.done = Date.now();
    const r = ERRAND[q.kind];
    const v = rpgGet();
    const up = rpgAddExp(v, r.exp);
    rpgSet({ ...v, money: v.money + r.money, lvl: up.lvl, exp: up.exp });
    setQuests(list);
    return { quest: q, money: r.money, exp: r.exp, lvlUp: up.lvl > v.lvl ? up.lvl : 0, learned: up.learned };
  }
  // Asks the script whether a piece of the story holds a quest. force: asked by hand (no keyword needed).
  let questAskedAt = 0, questAsking = false;
  const questSeen = new Set();
  function questScan(text, force) {
    const t = String(text || '').trim();
    if (questAsking || t.length < 30) return false;
    if (!S.scriptAtLeast(3, 29)) { if (force) questTell('📜 Quests need Story Illustrator 3.29 or newer – import the newest script.'); return false; }
    const key = S.squash(t).slice(-200);
    if (!force) {
      if (!(QUEST_WORDS.test(t) || (S.scriptAtLeast(3, 30) && ERRAND_WORDS.test(t))) || questSeen.has(key) || Date.now() - questAskedAt < QUEST.wait) return false;
      if (getQuests().filter((q) => !q.done).length >= QUEST.max) return false;
    }
    questSeen.add(key);
    questAskedAt = Date.now();
    questAsking = true;
    const id = 'q' + Date.now().toString(36);
    // (a moment later, so the script is done planning the picture of this text)
    setTimeout(() => {
      if (!S.sendCastRequest({ quest: { id, text: t.slice(-1200) } })) { questAsking = false; if (force) questTell('Can\'t reach the NovelAI script – keep its 🎨 Illustration panel open.'); return; }
      let n = 0;
      const timer = setInterval(() => {
        n++;
        const ans = S.readMapAnswer(id);
        if (!ans && n < 80) return;
        clearInterval(timer);
        questAsking = false;
        if (ans && ans.quest) { if (!questAdd(ans) && force) questTell('📜 That quest is already running, or three quests are open already.'); }
        else if (force) questTell(ans && ans.err ? '📜 No quest read: ' + ans.err + '.' : ans ? '📜 The AI found no task in the latest text.' : '📜 The NovelAI script did not answer.');
      }, 500);
    }, force ? 50 : 6000);
    return true;
  }
  const questLatestText = () => { const sc = S.getScenes(); return sc.length ? String(sc[sc.length - 1].t || '') : String(S.storyText() || '').slice(-1200); };
  S.questLatestText = questLatestText;
  function questAddByHand(win) {
    const t = (win || window).prompt('Who must be defeated, and how many? For example: 3 thugs', '3 ');
    const m = /^\s*(\d+)?\s*(.+?)\s*$/.exec(t || '');
    if (!m || m[2].length < 2) return;
    const count = Math.max(1, Math.min(5, parseInt(m[1] || '3', 10)));
    let enemy = m[2].toLowerCase().replace(/^(the|some|a|an)\s+/, '');
    if (count > 1 && /[^s]s$/.test(enemy) && !/(ss|us)$/.test(enemy)) enemy = enemy.replace(/ies$/, 'y').replace(/ves$/, 'f').replace(/(ch|sh|x)es$/, '$1').replace(/s$/, '');
    if (!questAdd({ enemy, count, title: 'Defeat the ' + m[2].toLowerCase().replace(/^(the|some|a|an)\s+/, '') })) questTell('📜 That quest is already running, or three quests are open already.');
  }

  // ---------------------------------------------------------------
  // ⚔️ Fights, on the map and in the scene view: melee, ranged and magic skills in a triangle. Kept per story:
  //   💪 Strength – your life points and damage in a fight (HP is full again in every fight)
  //   💰 Money    – won in fights, spent on training (+1 Strength)
  //   your skill's type – melee, ranged or magic
  // ---------------------------------------------------------------
  // The numbers of a fight. Strength is the one thing you train: it gives life points and damage.
  //   you:      100 HP at Strength 3 (±8 per point), damage 14 + 2 × Strength
  //   opponent: 76 + 8 × strength HP, damage 15 + 2 × strength
  //   a party member: 60 HP, damage 12
  // Every hit varies by ±40 %. Types: a strong type deals double, a weak one half, the same type normal.
  // Balanced by simulation (even types): an opponent of your own strength is beaten about 6 times in 10, one point
  // stronger about 1 in 4, one point weaker about 9 in 10. A weak type against an equal opponent is as good as lost.
  const RPG = { str: 3, money: 20, train: (s) => 20 * s, reward: (foe) => 10 * foe, party: 0, swing: 0.4, retype: 20,
    hp: (s) => Math.max(60, 100 + 8 * (s - 3)), dmg: (s) => 14 + 2 * s, foeHp: (s) => 76 + 8 * s, foeDmg: (s) => 15 + 2 * s, allyHp: 60, allyDmg: 12,
    gang: [1, 0.8, 0.7], gangPay: [1, 1.5, 2],
    atkCd: 1500, defCd: 1100, shield: 400, fire: 1700, flyMin: 450, flyMax: 1500,
    fierce: 0.22, fiercePow: 1.6,
    // 🎲 Dice (the default; ⏱ timed fights can be switched back on in 📊 Stats): one roll of d20 + your bonus against a
    // target. A fight's target is 3 + 3 × the opponent's strength (+2 for every extra enemy), an attempt's 6 + 3 × its
    // difficulty. A 1 always fails, a 20 always works. Your bonus: the stat + weapon tier + 1 per two levels, ±3 for a strong
    // or weak type, −2 for each wound on that stat, −2 when badly hurt (❤️ at 30 % or less).
    dice: { fight: (s) => 3 + 3 * s, task: (d) => 6 + 3 * d, crowd: 2, edge: 3, wound: 2, hurt: 2, low: 0.3 },
    // ❤️ HP stays between fights: a clear win (by 5 or more) costs 0.4 × the enemies' damage, a close one 1 ×, a loss 2 ×.
    // 🛏 An inn bed (10 💰) gives it all back and heals every wound; resting a while gives half of what is missing.
    inn: 10, rob: 0.25, potion: 40 };
  S.RPG = RPG; // ⏱ in ms: cooldown of Attack and of Defend, how long the guard stays up, how often an enemy shoots, how long a shot flies (each shot at a random speed between the two). 💥 fierce: the chance that a shot cannot be blocked, and how much harder it hits – luck, so a fight can be lost // 👥 2 or 3 enemies at once: each has that share of their HP and damage, and the win pays that much more
  // ⚔️ Melee beats 🏹 Ranged, 🏹 Ranged beats ✨ Magic, ✨ Magic beats ⚔️ Melee.
  const TYPES = [['melee', '⚔️', 'Melee'], ['ranged', '🏹', 'Ranged'], ['magic', '✨', 'Magic'],
    ['strength', '💪', 'Strength'], ['intelligence', '🧠', 'Intelligence'], ['charisma', '💬', 'Charisma'], ['dexterity', '🤸', 'Dexterity']];
  S.TYPES = TYPES; // 3–6: the stat of an attempt (no strong or weak)
  const typeMult = (a, b) => (a > 2 || b > 2 || a === b ? 1 : (a + 1) % 3 === b ? 2 : 0.5);
  S.typeMult = typeMult; // attacker a against defender b
  // 📊 Four stats. Each grows by being used (its own experience) or by training for money.
  //   💪 Strength: your HP and melee damage · feats of force      🧠 Intelligence: magic damage · puzzles and knowledge
  //   💬 Charisma: persuading, charming, bargaining               🤸 Dexterity: ranged damage · sneaking, stealing, climbing
  // 🎯 An attempt ("persuade Tom to let you in") is played as the same timing game as a fight, with the stat that fits.
  const STATS = [
    { k: 'str', icon: '💪', n: 'Strength', verb: 'Push', does: 'your HP and melee damage; forcing, lifting, breaking' },
    { k: 'int', icon: '🧠', n: 'Intelligence', verb: 'Think', does: 'magic damage; solving, studying, noticing' },
    { k: 'cha', icon: '💬', n: 'Charisma', verb: 'Talk', does: 'persuading, charming, bargaining, bluffing' },
    { k: 'dex', icon: '🤸', n: 'Dexterity', verb: 'Move', does: 'ranged damage; sneaking, stealing, climbing, dodging' },
  ];
  S.STATS = STATS;
  const STAT = { need: (v) => 30 * v, exp: (d) => 15 * d, ofType: ['str', 'dex', 'int'] };
  S.STAT = STAT; // exp for one more point; exp for a win; the stat behind melee / ranged / magic
  const STAT_WORDS = [
    /\b(push|pull|lift|carry|break|smash|force|pry|wrestl|overpower|shove|drag|kick (?:down|in|open)|hold (?:back|down)|bend|tear|arm.?wrestl|intimidat|threaten)/i,
    /\b(solve|decipher|decode|read|study|research|investigat|examin|inspect|analy[sz]e|figure out|work out|recall|remember|identif|recogni[sz]e|translate|repair|fix|craft|brew|hack|deduce|notice|search|find (?:out|a clue)|puzzle|riddle)/i,
    /\b(persuad|convinc|charm|flirt|seduc|bargain|haggl|negotiat|bluff|lie to|deceiv|trick|calm|comfort|reassur|beg|plead|ask|talk (?:\w+ )?into|sweet.?talk|flatter|impress|befriend|inspire|rally|bribe|distract)/i,
    /\b(sneak|steal|pickpocket|pick (?:the|a|his|her|their)? ?(?:lock|pocket)|lockpick|climb|dodge|jump|leap|hide|slip|balance|catch|grab|snatch|tiptoe|creep|vault|swing|juggle|disarm|untie|escape|squeeze|run|chase|outrun)/i,
  ];
  const statGuess = (text) => { for (const i of [2, 3, 1, 0]) if (STAT_WORDS[i].test(String(text || ''))) return i; return -1; };
  S.statGuess = statGuess;
  function statAdd(v, k, gain) { // v with `gain` experience added to stat k: { v, up } – up = the new value when it rose
    let val = v[k], exp = ((v.sx && v.sx[k]) || 0) + gain;
    while (exp >= STAT.need(val)) { exp -= STAT.need(val); val++; }
    return { v: { ...v, [k]: val, sx: { ...(v.sx || {}), [k]: exp } }, up: val > v[k] ? val : 0 };
  }
  const typeWord = (m) => (m > 1 ? 'strong ×2' : m < 1 ? 'weak ×½' : 'even');
  S.typeWord = typeWord;
  const TYPE_WORDS = [
    /\b(knight|warrior|sword|blade|guard|soldier|smith|fighter|thug|bandit|brute|axe|spear|barbarian|monk|brawler|pirate|samurai|wolf|wolves|bear|boar|orc|goblin|ogre|troll|zombie|skeleton|rat)/i,
    /\b(archer|bow|hunter|ranger|gun|rifle|pistol|sniper|crossbow|sling|thrower|scout|marksman|ninja|shinobi|kunai|shuriken|dart|spider|harpy|bat)/i,
    /\b(mage|wizard|witch|sorcer|warlock|priest|cleric|healer|shaman|druid|staff|wand|spell|magic|alchem|necromanc|scholar|sage|medic|ghost|spirit|demon|slime|fairy|elemental)/i,
  ];
  // The damage type of someone's skill: from what is known about them (job, Lorebook look), else settled by their name.
  function fighterType(name, text) {
    const t = String(text || '') + ' ' + String(name || '');
    for (let i = 2; i >= 0; i--) if (TYPE_WORDS[i].test(t)) return i;
    let h = 0;
    for (const ch of String(name || 'x').toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return h % 3;
  }
  const castLook = (name) => { const cd = S.readCastData() || (S.lb && S.lb.castData) || null; const c = cd && (cd.c || []).find((x) => String(x.n || '').trim().toLowerCase() === String(name || '').trim().toLowerCase()); return c ? String(c.l || '') + ' ' + String(c.o || '') : ''; };
  const beastClass = (q) => CLASSES.find((c) => c.id === ((S.BEAST_BY || {})[q.beast] || {}).cls) || { icon: '🐾', n: 'Creature' }; // (creatures: ⚔️ Battle add-on)
  const foeType = (q) => (q.beast && S.BEAST_BY && S.BEAST_BY[q.beast] ? S.BEAST_BY[q.beast].type : fighterType(q.n, (q.job || '') + ' ' + (q.lore ? mapHintFor(q.n).a : '') + ' ' + castLook(q.n)));
  S.foeType = foeType;
  // 🛡 Your party: Lorebook characters you asked to follow you (🤝 on their card – the AI reads who they are and how the
  // story stands and has them say yes or no; a no can still be talked round with 💬 Charisma). Up to three. They walk with
  // you on every map and fight at your side: in a turn-based fight each strikes once a turn and enemies sometimes go for
  // them instead of you; with 🎲 dice each gives +1; in the timed fight they shoot along. Kept with your stats (v.party).
  const PARTY = { max: 3, hp: 0.6, dmg: 0.5, aim: 0.3, dice: 1, wait: 30 };
  S.PARTY = PARTY;
  const partyHas = (n) => { const k = String(n || '').trim().toLowerCase(); return !!k && rpgGet().party.some((p) => p.n.toLowerCase() === k); };
  function partyJoin(n, info) {
    const v = rpgGet();
    n = String(n || '').trim();
    if (!n || partyHas(n) || v.party.length >= PARTY.max) return false;
    const cls = info && CLASSES.some((c) => c.id === info.cls) ? info.cls : '';
    rpgSet({ ...v, party: [...v.party, { n, cls, g: (info && info.g) || '', at: Date.now() }] });
    return true;
  }
  function partyLeave(n) {
    const v = rpgGet();
    const k = String(n || '').trim().toLowerCase();
    if (!v.party.some((p) => p.n.toLowerCase() === k)) return false;
    rpgSet({ ...v, party: v.party.filter((p) => p.n.toLowerCase() !== k) });
    return true;
  }
  // those who fight at your side now (not the one you fight): a part of your own life and damage, a skill type of their own
  function partyNow(foe) {
    const v = rpgGet();
    const fk = String((foe && foe.n) || '').trim().toLowerCase();
    return v.party.filter((p) => p.n.toLowerCase() !== fk).map((p) => {
      const cl = CLASSES.find((c) => c.id === p.cls);
      const hp = Math.max(30, Math.round(heroHp(v) * PARTY.hp));
      return { n: p.n, ally: 1, cls: p.cls || '', hp, max: hp, dmg: Math.max(4, Math.round(heroDmg(v) * PARTY.dmg)), type: cl && WEAPONS[cl.w[0]] ? WEAPONS[cl.w[0]].t : fighterType(p.n, castLook(p.n) + ' ' + mapHintFor(p.n).a) };
    });
  }
  Object.assign(S, { partyHas, partyJoin, partyLeave });
  const followNo = new Set(); // who said no to coming along (this session): they can still be talked round
  const rpgSlot = () => ownSlot('rpg');
  const heroTypeGuess = () => { const cd = S.readCastData() || (S.lb && S.lb.castData) || null; const n = (cd && cd.hero) || ''; return fighterType(n || 'you', castLook(n) + ' ' + mapHintFor(n).a); };
  const rpgGet = () => { const v = S.GM_getValue(rpgSlot(), null) || {}; const o = { str: Math.max(1, v.str || RPG.str), money: Math.max(0, v.money === undefined ? RPG.money : v.money), foes: v.foes || {},
    type: v.type === 0 || v.type === 1 || v.type === 2 ? v.type : heroTypeGuess(),
    w: Math.max(0, Math.min(5, v.w | 0)), a: Math.max(0, Math.min(5, v.a | 0)), // 🎒 weapon and armor tier
    lvl: Math.max(1, v.lvl | 0), exp: Math.max(0, v.exp | 0), // ⭐ level and experience
    int: Math.max(1, v.int || RPG.str), cha: Math.max(1, v.cha || RPG.str), dex: Math.max(1, v.dex || RPG.str), sx: v.sx || {} }; // 📊 the other stats, and each stat's experience
    o.fates = v.fates || {}; // 🧠 what became of those you fought (⚔️ Battle)
    o.party = Array.isArray(v.party) ? v.party.filter((p) => p && p.n).slice(0, 3) : []; // 🛡 who follows you
    o.cls = v.cls || ''; o.wk = v.wk || ''; o.ak = v.ak || ''; o.wn = v.wn || ''; o.an = v.an || '';
    { const cl = classOf(o); if (cl) { if (!cl.w.includes(o.wk)) { o.wk = cl.w[0]; o.wn = ''; } if (!cl.a.includes(o.ak)) { o.ak = cl.a[cl.a.length - 1]; o.an = ''; } o.type = WEAPONS[o.wk].t; } else { o.cls = ''; } }
    o.cond = Array.isArray(v.cond) ? v.cond.filter((c) => c && STATS.some((x) => x.k === c.k)).slice(0, 6) : []; // 🩹 wounds: −2 on that stat's rolls until you rest
    const max = heroHp(o);
    o.hp = typeof v.hp === 'number' ? Math.max(1, Math.min(max, Math.round(v.hp))) : max; // ❤️ stays between fights
    return o; };
  S.rpgGet = rpgGet;
  const rpgWatch = new Set(); // whoever shows the numbers
  const rpgSet = (v) => { ownSet('rpg', v); for (const fn of [...rpgWatch]) { try { fn(); } catch (e) { rpgWatch.delete(fn); } } };
  S.rpgSet = rpgSet;
  const foeStr = (q) => { if ((q.foe || q.gang || q.beast) && q.s) return q.s; const f = rpgGet().foes[String(q.n).toLowerCase()]; return f || (q.lore ? 2 : 1) + (parseInt(S.hashStr(String(q.n)), 36) || String(q.n).length) % 3; };
  S.foeStr = foeStr;
  const foeLine = (q) => { const s = foeStr(q), t = foeType(q), m = typeMult(rpgGet().type, t); return { s, t, m, short: '💪 ' + s + ' · ' + TYPES[t][1], long: RPG.foeHp(s) + ' HP, ' + TYPES[t][2] + ' ' + TYPES[t][1] + ' – your ' + TYPES[rpgGet().type][2] + ' is ' + typeWord(m) + ' against it' }; };
  S.foeLine = foeLine;
  // 🎒 Gear: a weapon (more damage) and an armor (more HP), five tiers each, bought one tier after the other.
  // The weapon follows your skill: the same tier is a sword for Melee, a bow for Ranged, a staff for Magic.
  const GEAR = {
    weapon: { icon: '🗡', plus: [0, 3, 6, 10, 14, 19], price: [0, 40, 90, 160, 250, 360], unit: 'damage',
      names: [['Fists', 'Wooden club', 'Iron sword', 'Steel sword', 'Knight\'s blade', 'Dragon blade'],
        ['Thrown stones', 'Sling', 'Short bow', 'Longbow', 'Crossbow', 'Elven bow'],
        ['Sparks', 'Apprentice wand', 'Oak staff', 'Crystal staff', 'Arcane staff', 'Archmage staff']] },
    armor: { icon: '🛡', plus: [0, 12, 26, 42, 60, 80], price: [0, 30, 70, 130, 210, 310], unit: 'HP',
      names: ['Plain clothes', 'Padded cloth', 'Leather armor', 'Chain mail', 'Plate armor', 'Dragon scale'] },
  };
  S.GEAR = GEAR;
  // 🎭 Classes (RPG Maker style). A class decides which weapons and armor you can use and gives +2 on every roll of its
  // skill stat. The weapon decides the attack: its type (melee / ranged / magic) and the stat it rolls (a dagger rolls
  // Dexterity, an axe Strength, a staff Intelligence, a lute Charisma). Tiers (★ 1–5) and prices stay as in GEAR – a
  // class only gives them names. Armor weight: robe 0.6 × the armor's HP, light 0.8 ×, medium 1 ×, heavy 1.3 × but −2 on
  // Dexterity rolls. Without a class everything works as before (the skill's type and the old gear names).
  const WEAPONS = {
    sword: { n: 'Sword', t: 0, k: 'str', names: ['Bare hands', 'Rusty sword', 'Iron sword', 'Steel sword', 'Knight\'s blade', 'Dragon blade'] },
    axe: { n: 'Axe', t: 0, k: 'str', names: ['Bare hands', 'Hatchet', 'Iron axe', 'Steel battleaxe', 'Runed axe', 'Dragon cleaver'] },
    spear: { n: 'Spear', t: 0, k: 'str', names: ['Bare hands', 'Wooden spear', 'Iron spear', 'Steel halberd', 'Runed lance', 'Dragon lance'] },
    mace: { n: 'Mace', t: 0, k: 'str', names: ['Bare hands', 'Wooden club', 'Iron mace', 'Steel flail', 'Blessed mace', 'Holy hammer'] },
    dagger: { n: 'Dagger', t: 0, k: 'dex', names: ['Bare hands', 'Rusty knife', 'Iron dagger', 'Steel stiletto', 'Shadow dagger', 'Assassin\'s fang'] },
    rapier: { n: 'Rapier', t: 0, k: 'dex', names: ['Bare hands', 'Practice foil', 'Iron rapier', 'Steel rapier', 'Duelist\'s rapier', 'Starlight rapier'] },
    fists: { n: 'Fist weapon', t: 0, k: 'str', names: ['Bare hands', 'Hand wraps', 'Iron knuckles', 'Steel claws', 'Tiger claws', 'Dragon fists'] },
    bow: { n: 'Bow', t: 1, k: 'dex', names: ['Thrown stones', 'Sling', 'Short bow', 'Longbow', 'Elven bow', 'Wind bow'] },
    crossbow: { n: 'Crossbow', t: 1, k: 'dex', names: ['Thrown stones', 'Hand crossbow', 'Light crossbow', 'Heavy crossbow', 'Repeating crossbow', 'Siege crossbow'] },
    staff: { n: 'Staff', t: 2, k: 'int', names: ['Sparks', 'Walking staff', 'Oak staff', 'Crystal staff', 'Arcane staff', 'Archmage staff'] },
    wand: { n: 'Wand', t: 2, k: 'int', names: ['Sparks', 'Apprentice wand', 'Ash wand', 'Crystal wand', 'Runed wand', 'Wand of stars'] },
    instrument: { n: 'Instrument', t: 2, k: 'cha', names: ['Humming', 'Old lute', 'Fine lute', 'Silver harp', 'Enchanted lyre', 'Harp of ages'] },
  };
  S.WEAPONS = WEAPONS;
  const ARMORS = {
    robe: { n: 'Robe', hp: 0.6, names: ['Plain clothes', 'Linen robe', 'Wool robe', 'Silk robe', 'Runed robe', 'Archmage robe'] },
    light: { n: 'Light armor', hp: 0.8, names: ['Plain clothes', 'Padded vest', 'Leather armor', 'Studded leather', 'Shadow leather', 'Night silk armor'] },
    medium: { n: 'Medium armor', hp: 1, names: ['Plain clothes', 'Hide armor', 'Chain shirt', 'Scale mail', 'Enchanted mail', 'Dragon scale'] },
    heavy: { n: 'Heavy armor', hp: 1.3, dex: -2, names: ['Plain clothes', 'Ring mail', 'Chain mail', 'Plate armor', 'Enchanted plate', 'Dragon plate'] },
  };
  S.ARMORS = ARMORS;
  const CLASSES = [
    { id: 'warrior', n: 'Warrior', icon: '⚔️', w: ['sword', 'axe', 'spear', 'mace'], a: ['light', 'medium', 'heavy'], skill: 'str', about: 'front-line fighter; any blade, axe, spear or mace, any armor' },
    { id: 'paladin', n: 'Paladin', icon: '🛡️', w: ['sword', 'mace'], a: ['medium', 'heavy'], skill: 'cha', about: 'holy knight; sword or mace, heavy armor, a commanding presence' },
    { id: 'assassin', n: 'Assassin', icon: '🗡️', w: ['dagger'], a: ['light'], skill: 'dex', about: 'silent killer from the shadows; daggers and light armor only' },
    { id: 'ranger', n: 'Ranger', icon: '🏹', w: ['bow', 'crossbow', 'dagger'], a: ['light', 'medium'], skill: 'dex', about: 'hunter and scout; bows, crossbows and a knife' },
    { id: 'mage', n: 'Mage', icon: '🔮', w: ['staff', 'wand'], a: ['robe'], skill: 'int', about: 'spellcaster and scholar; staffs and wands, robes only' },
    { id: 'cleric', n: 'Cleric', icon: '🕯️', w: ['mace', 'staff'], a: ['robe', 'light', 'medium'], skill: 'int', about: 'priest and healer; mace or staff, up to medium armor' },
    { id: 'monk', n: 'Monk', icon: '👊', w: ['fists', 'spear'], a: ['robe', 'light'], skill: 'str', about: 'martial artist; fists or a spear, robes or light armor' },
    { id: 'bard', n: 'Bard', icon: '🎻', w: ['instrument', 'rapier', 'dagger'], a: ['light'], skill: 'cha', about: 'performer and charmer; songs as magic, rapier or dagger, light armor' },
  ];
  S.CLASSES = CLASSES;
  const CLASS_SKILL = 2;
  S.CLASS_SKILL = CLASS_SKILL; // +2 on every roll of the class's skill stat
  const classOf = (v) => (v && v.cls ? CLASSES.find((c) => c.id === v.cls) || null : null);
  S.classOf = classOf;
  // the stat behind your attack: the weapon's (with a class), else the skill's
  const heroStat = (v) => (classOf(v) ? WEAPONS[v.wk].k : STAT.ofType[v.type]);
  S.heroStat = heroStat;
  // a gear name: with a class by weapon kind / armor weight (or the name of the thing you equipped from your bag)
  const gearName = (kind, tier, vt) => {
    const v = vt && typeof vt === 'object' ? vt : null;
    if (v && classOf(v)) {
      if (kind === 'weapon') return v.wn && tier === v.w ? v.wn : WEAPONS[v.wk].names[tier];
      return v.an && tier === v.a ? v.an : ARMORS[v.ak].names[tier];
    }
    const type = v ? v.type : vt;
    return kind === 'weapon' ? GEAR.weapon.names[type][tier] : GEAR.armor.names[tier];
  };
  S.gearName = gearName;
  // things found in the story that can be worn or wielded: their kind and a tier from the words
  const GEAR_WORDS = [[/cross\s*bow/i, 'crossbow'], [/\bbow\b|longbow|shortbow/i, 'bow'], [/dagger|knife|stiletto|dirk|kunai|tanto/i, 'dagger'], [/rapier|\bfoil\b|epee|épée/i, 'rapier'],
    [/sword|blade|sabre|saber|katana|scimitar|cutlass/i, 'sword'], [/\baxe|hatchet|cleaver/i, 'axe'], [/spear|lance|halberd|pike|trident|glaive/i, 'spear'], [/mace|hammer|club|flail|morning\s*star/i, 'mace'],
    [/knuckle|claws?\b|cestus/i, 'fists'], [/staff|stave/i, 'staff'], [/wand/i, 'wand'], [/lute|harp|lyre|flute|violin|fiddle|mandolin|ocarina/i, 'instrument']];
  const ARMOR_WORDS = [[/robe|vestment/i, 'robe'], [/plate|cuirass|breastplate|full armou?r/i, 'heavy'], [/chain|scale|mail|hide armou?r|brigandine/i, 'medium'], [/leather (armou?r|jerkin|vest|tunic|coat|cuirass|bracers)|padded (armou?r|vest|jacket)|jerkin|gambeson|light armou?r/i, 'light']];
  const gearTier = (t) => (/legendary|dragon|ancient|divine|god/i.test(t) ? 5 : /enchant|rune|magic|shadow|elven|silver|mithril|blessed|holy/i.test(t) ? 4 : /steel|fine|master|sharp/i.test(t) ? 3 : /iron|bronze|sturdy/i.test(t) ? 2 : 1);
  const gearFromItem = (it) => {
    const t = it.n + ' ' + (it.d || '');
    const wk = (GEAR_WORDS.find(([re]) => re.test(it.n)) || [])[1];
    if (wk) return { kind: 'weapon', wk, tier: gearTier(t) };
    const ak = /book|tome|bag|pouch|map|scroll|letter|boots?|gloves?|hat|cap|strap|belt/i.test(it.n) ? '' : (ARMOR_WORDS.find(([re]) => re.test(it.n)) || [])[1];
    if (ak) return { kind: 'armor', ak, tier: gearTier(t) };
    return null;
  };
  // equip a thing from the bag: it becomes your weapon or armor (its tier from its words, at least the one you had)
  function gearEquip(it, say) {
    const g = gearFromItem(it);
    const v = rpgGet();
    const cl = classOf(v);
    if (!g) return false;
    if (cl && g.kind === 'weapon' && !cl.w.includes(g.wk)) { say('🎭 A ' + cl.n + ' cannot use a ' + WEAPONS[g.wk].n.toLowerCase() + ' – only ' + cl.w.map((w) => WEAPONS[w].n.toLowerCase()).join(', ') + '.'); return false; }
    if (cl && g.kind === 'armor' && !cl.a.includes(g.ak)) { say('🎭 A ' + cl.n + ' cannot wear ' + ARMORS[g.ak].n.toLowerCase() + ' – only ' + cl.a.map((a) => ARMORS[a].n.toLowerCase()).join(', ') + '.'); return false; }
    const name = it.n.charAt(0).toUpperCase() + it.n.slice(1);
    if (g.kind === 'weapon') {
      const tier = Math.max(v.w, g.tier);
      rpgSet({ ...v, w: tier, wk: g.wk, wn: name, ...(cl ? {} : { type: WEAPONS[g.wk].t }) });
      say('🗡 You equip the ' + it.n + ' (' + WEAPONS[g.wk].n.toLowerCase() + ', ★' + tier + ': +' + GEAR.weapon.plus[tier] + ' damage, rolls ' + statOf(WEAPONS[g.wk].k).n + ').');
    } else {
      const tier = Math.max(v.a, g.tier);
      rpgSet({ ...v, a: tier, ak: g.ak, an: name });
      say('🛡 You put on the ' + it.n + ' (' + ARMORS[g.ak].n.toLowerCase() + ', ★' + tier + ').');
    }
    invLose(it.n);
    return true;
  }
  // set a class: weapon and armor keep their tier and become this class's kinds
  function classSet(id, wk, say) {
    const cl = CLASSES.find((c) => c.id === id);
    const v = rpgGet();
    if (!cl) { rpgSet({ ...v, cls: '', wn: '', an: '' }); if (say) say('🎭 No class: your skill is ' + TYPES[v.type][2] + ' again.'); return; }
    const w = cl.w.includes(wk) ? wk : cl.w.includes(v.wk) ? v.wk : cl.w[0];
    const a = cl.a.includes(v.ak) ? v.ak : cl.a[cl.a.length - 1];
    const keepW = cl.w.includes(v.wk) && w === v.wk, keepA = cl.a.includes(v.ak);
    rpgSet({ ...v, cls: cl.id, wk: w, ak: a, type: WEAPONS[w].t, wn: keepW ? v.wn : '', an: keepA ? v.an : '' });
    const n = rpgGet();
    if (say) say(cl.icon + ' ' + cl.n + ': ' + gearName('weapon', n.w, n) + ' and ' + gearName('armor', n.a, n) + '. +' + CLASS_SKILL + ' on every ' + statOf(cl.skill).n + ' roll.');
  }
  // ⭐ Levels: winning a fight gives experience (15 × the opponent's strength); a level needs 40 × the level you have.
  // Each level: +4 HP, +1 damage, +4 mana, and a new spell at levels 2, 3 and 4.
  // up to level 100: a level needs 30 + 12 × the level you have; a win gives 10 + 5 × the enemy's level. An enemy's level
  // follows yours by its strength (💪 1: 3 below you, 2: yours, 3: 3 above, 4: 6 above…) and so do its HP and damage
  // (× 1 + (level − 1) / 15, a little faster than you, as your gear and stats grow too) – about three fights a level.
  const LEVEL = { exp: (lv) => 10 + 5 * lv, need: (lvl) => 30 + 12 * lvl, max: 100, hp: 4, dmg: 1, mana: 4 };
  S.LEVEL = LEVEL;
  const foeLevel = (lvl, s) => Math.max(1, Math.min(LEVEL.max, lvl + 3 * (s - 2)));
  S.foeLevel = foeLevel;
  const foeScale = (lv) => 1 + (lv - 1) / 15;
  S.foeScale = foeScale;
  // 🔮 Spells cost mana (full again in every fight) and hit with a type of their own – whatever your skill is. The opponent
  // still hits back against your skill's type. Heal gives HP back instead of attacking.
  const SPELLS = [
    { id: 'fire', n: 'Fireball', icon: '🔥', type: 2, cost: 12, pow: 1.3, lvl: 1, key: 'q' },
    { id: 'blade', n: 'Spirit blade', icon: '🗡', type: 0, cost: 12, pow: 1.3, lvl: 2, key: 'w' },
    { id: 'arrow', n: 'Arcane arrow', icon: '🎯', type: 1, cost: 12, pow: 1.3, lvl: 3, key: 'e' },
    { id: 'heal', n: 'Heal', icon: '💚', heal: 35, cost: 15, lvl: 4, key: 'r' },
  ];
  const heroHp = (v) => RPG.hp(v.str) + Math.round(GEAR.armor.plus[v.a] * (classOf(v) ? ARMORS[v.ak].hp : 1)) + LEVEL.hp * (v.lvl - 1);
  S.heroHp = heroHp;
  const heroDmg = (v, type) => RPG.dmg(v[type === undefined ? heroStat(v) : STAT.ofType[type]]) + GEAR.weapon.plus[v.w] + LEVEL.dmg * (v.lvl - 1);
  S.heroDmg = heroDmg; // melee ← Strength, ranged ← Dexterity, magic ← Intelligence
  const heroMana = (v) => 30 + LEVEL.mana * (v.lvl - 1);
  S.heroMana = heroMana;
  const spellsOf = (v) => SPELLS.filter((sp) => v.lvl >= sp.lvl);
  S.spellsOf = spellsOf;
  // 🎲 Dice, ❤️ lasting HP and 🩹 wounds (see RPG.dice)
  const diceOn = () => S.fightMode?.() !== 'timed';
  S.diceOn = diceOn; // 🎯 attempts are dice rolls unless the timed game is chosen
  const WOUND_NAMES = { str: 'Bruised ribs', int: 'Dazed', cha: 'Shaken', dex: 'Twisted ankle' };
  const statOf = (k) => STATS.find((x) => x.k === k);
  S.statOf = statOf;
  const woundsOn = (v, k) => v.cond.filter((c) => c.k === k).length;
  const hurtBad = (v) => v.hp <= heroHp(v) * RPG.dice.low;
  const woundLine = (v) => v.cond.map((c) => '🩹 ' + c.n + ' (−' + RPG.dice.wound + ' ' + statOf(c.k).icon + ')').join(', ');
  const hpLine = (v) => '❤️ ' + v.hp + '/' + heroHp(v) + (hurtBad(v) ? ' (badly hurt: −' + RPG.dice.hurt + ' on rolls)' : '') + (v.cond.length ? '  ' + woundLine(v) : '');
  S.hpLine = hpLine;
  function diceBonus(v, k, extra) { // { total, text } – what is added to the d20
    const st = statOf(k);
    const parts = [[st.icon + ' ' + st.n, v[k]]];
    const lv = Math.floor((v.lvl - 1) / 2);
    if (lv) parts.push(['⭐ level', lv]);
    for (const e of extra || []) if (e[1]) parts.push(e);
    const cl = classOf(v);
    if (cl && cl.skill === k) parts.push([cl.icon + ' ' + cl.n, CLASS_SKILL]);
    if (cl && k === 'dex' && ARMORS[v.ak].dex) parts.push(['🛡 heavy armor', ARMORS[v.ak].dex]);
    const w = woundsOn(v, k);
    if (w) parts.push(['🩹 wound' + (w > 1 ? 's' : ''), -RPG.dice.wound * w]);
    if (hurtBad(v)) parts.push(['❤️ badly hurt', -RPG.dice.hurt]);
    const total = parts.reduce((a, x) => a + x[1], 0);
    return { total, text: parts.map((x, i) => x[0] + ' ' + (i && x[1] > 0 ? '+' : '') + String(x[1]).replace('-', '−')).join(', ') };
  }
  const diceChance = (b, dc) => Math.max(1, Math.min(19, 21 - (dc - b))) / 20;
  S.diceChance = diceChance; // a 1 always fails, a 20 always works
  // 🛏 Rest: 'inn' (RPG.inn money: all HP back, every wound healed) or 'short' (free: half of the missing HP). Told by the AI.
  function rpgRest(kind, say) {
    const v = rpgGet();
    const max = heroHp(v);
    if (kind === 'inn' && v.money < RPG.inn) { say('🛏 A bed at an inn costs ' + RPG.inn + ' 💰 – you have ' + v.money + '.'); return false; }
    if (v.hp >= max && (kind !== 'inn' || !v.cond.length)) { say('❤️ You are already fit' + (v.cond.length ? ' – only a night at an inn heals ' + woundLine(v) : '') + '.'); return false; }
    const hp = kind === 'inn' ? max : Math.min(max, v.hp + Math.ceil((max - v.hp) / 2));
    rpgSet({ ...v, hp, cond: kind === 'inn' ? [] : v.cond, money: v.money - (kind === 'inn' ? RPG.inn : 0) });
    const story = S.vnInputMode() === 'storyteller';
    const ctl = S.findTurnControls(S.liveViewer());
    const what = kind === 'inn' ? 'take a room at an inn and sleep the night through' : 'stop and rest a while to recover';
    sendLively(story ? 'You ' + what + '.' : what, story && ctl.buttons.write ? 'write' : 'do', { event: what, about: kind === 'inn' ? 'paying ' + RPG.inn + ' gold for the bed; waking up rested and healed' : 'catching breath, tending small hurts' });
    say(kind === 'inn' ? '🛏 A night at the inn (−' + RPG.inn + ' 💰): ❤️ ' + hp + '/' + max + ', all wounds healed.' : '🏕 You rest a while: ❤️ ' + v.hp + ' → ' + hp + '/' + max + '.');
    return true;
  }
  const HEAL_WORDS = /\b(potion|elixir|tonic|draught|salve|bandage|balm|remedy|medicine|herb|ointment|poultice)/i;
  S.HEAL_WORDS = HEAL_WORDS;
  function rpgAddExp(v, gain) { // the level and experience after gaining some, and the spells learned on the way
    let lvl = v.lvl, exp = v.exp + gain;
    const learned = [];
    while (lvl < LEVEL.max && exp >= LEVEL.need(lvl)) { exp -= LEVEL.need(lvl); lvl++; for (const sp of (S.skillList ? S.skillList(v) : [])) if (sp.lvl === lvl) learned.push(sp.icon + ' ' + sp.n); }
    if (lvl >= LEVEL.max) exp = 0;
    return { lvl, exp, learned };
  }
  const levelLine = (v) => '⭐ Lv ' + v.lvl + (v.lvl >= LEVEL.max ? ' (the highest)' : ' (' + v.exp + '/' + LEVEL.need(v.lvl) + ' exp)');
  S.levelLine = levelLine;
  function rpgBuy(kind, say) { // the next tier of the weapon or the armor
    const now = rpgGet();
    const key = kind === 'weapon' ? 'w' : 'a';
    const tier = now[key] + 1;
    if (tier > 5) { say('That is the best ' + kind + ' there is.'); return false; }
    const cost = GEAR[kind].price[tier];
    if (now.money < cost) { say('💰 ' + gearName(kind, tier, now) + ' costs ' + cost + ' – you have ' + now.money + '.'); return false; }
    rpgSet({ ...now, [key]: tier, money: now.money - cost, ...(kind === 'weapon' ? { wn: '' } : { an: '' }) });
    say(GEAR[kind].icon + ' You bought ' + gearName(kind, tier, now) + ' (tier ' + tier + '): +' + GEAR[kind].plus[tier] + ' ' + GEAR[kind].unit + ' in fights.');
    return true;
  }
  const classLabel = (v) => { const cl = classOf(v); return cl ? cl.icon + ' ' + cl.n : '🎭 Class'; };
  S.classLabel = classLabel;
  const classTip = (v) => { const cl = classOf(v); return cl ? cl.n + ' with ' + gearName('weapon', v.w, v) + ' (' + TYPES[v.type][2] + ', rolls ' + statOf(heroStat(v)).n + ') and ' + gearName('armor', v.a, v) + ' – click to see or change the class' : 'Pick a class (Warrior, Assassin, Mage…) – or let the AI pick one from the story. Now: ' + TYPES[v.type][2] + ' without a class'; };
  S.classTip = classTip;
  // The gear card: what you carry and what the next tier costs. host = { d, parent, say }
  S.gearBox = null;
  // The stats card: the four stats, their experience, and training. host = { d, parent, say }
  // 👜 Inventory: what the protagonist carries, kept per story. Things come in by themselves from the story (the AI
  // reads each new piece of text for things picked up, received or lost) and from shops, paid with gold. Using one
  // lets the AI write the next lines of the story with it, from where the story stands.
  const invSlot = () => ownSlot('inv');
  const invGet = () => { const l = S.GM_getValue(invSlot(), []); return Array.isArray(l) ? l : []; };
  S.invGet = invGet;
  const invSet = (l) => ownSet('inv', l.slice(-40));
  const INV_ICONS = [[/book|tome|journal|diary|grimoire/i, '📖'], [/scroll|letter|note|map|parchment/i, '📜'], [/key/i, '🗝️'], [/potion|elixir|vial|flask|tonic|draught/i, '🧪'],
    [/sword|dagger|knife|blade|axe/i, '🗡️'], [/armou?r\b|chain ?mail|plate armou?r|robe|jerkin|gambeson|cuirass/i, '🛡️'], [/ring|necklace|amulet|pendant|jewel|gem/i, '💍'], [/coin|purse|gold/i, '💰'], [/bread|apple|food|meat|cheese|ration/i, '🍞'],
    [/herb|flower|leaf|root/i, '🌿'], [/rope/i, '🪢'], [/lantern|torch|candle|lamp/i, '🏮'], [/bottle|wine|ale|sake/i, '🍶']];
  const invIcon = (it) => it.icon || (INV_ICONS.find(([re]) => re.test(it.n + ' ' + (it.d || ''))) || [0, '📦'])[1];
  S.invIcon = invIcon;
  // the same thing under a shorter or longer name ("old book" = "Old leather book"): every word of one is in the other
  const invWords = (t) => String(t).toLowerCase().match(/\p{L}+/gu)?.filter((w) => !/^(the|a|an|her|his|your|my|their|of)$/.test(w)) || [];
  const invSame = (a, b) => { const x = invWords(a), y = invWords(b); if (!x.length || !y.length) return false; const [s1, s2] = x.length <= y.length ? [x, y] : [y, x]; return s1.every((w) => s2.includes(w)); };
  function invAdd(it, from) {
    const l = invGet();
    if (!it || !it.n || l.some((x) => invSame(x.n, it.n))) return false;
    l.push({ id: 'i' + Date.now().toString(36) + l.length, n: String(it.n).slice(0, 40), icon: it.icon || '', d: String(it.d || '').slice(0, 80), from: from || '', at: Date.now() });
    invSet(l);
    return true;
  }
  function invLose(name) {
    const l = invGet();
    const k = l.findIndex((x) => invSame(x.n, name));
    if (k < 0) return null;
    const [gone] = l.splice(k, 1);
    invSet(l);
    return gone;
  }
  const ITEM_WORDS = /\b(pick(s|ed)? up|picks?|took|takes?|grab(s|bed)?|pocket(s|ed)?|finds?|found|receive[sd]?|hand(s|ed)? (her|him|you|them|over)|gives? (her|him|you|them)|gave (her|him|you|them)|bought|buys?|purchase[sd]?|steals?|stole|loot(s|ed)?|tuck(s|ed)?|stash(es|ed)?|lose[s]?|lost|drop(s|ped)?|sold|sells?|gave away|used up|slip(s|ped)? (it|the))\b/i;
  let invAsking = false, invAskedAt = 0;
  const invSeen = new Set();
  function invScan(text, force) {
    const t = String(text || '').trim();
    if (invAsking || t.length < 20) return false;
    if (!S.scriptAtLeast(3, 44)) { if (force) questTell('👜 The inventory needs Story Illustrator 3.44 or newer – import the newest script.'); return false; }
    const key = S.squash(t).slice(-200);
    if (!force && (!ITEM_WORDS.test(t) || invSeen.has(key) || Date.now() - invAskedAt < 15000)) return false;
    invSeen.add(key);
    invAskedAt = Date.now();
    invAsking = true;
    const id = 'v' + Date.now().toString(36);
    setTimeout(() => {
      if (!S.sendCastRequest({ items: { id, text: t.slice(-1400), have: invGet().map((x) => x.n) } })) { invAsking = false; return; }
      let n = 0;
      const timer = setInterval(() => {
        n++;
        const ans = S.readMapAnswer(id);
        if (!ans && n < 80) return;
        clearInterval(timer);
        invAsking = false;
        const got = [], gone = [];
        if (ans && Array.isArray(ans.add)) for (const it of ans.add) if (invAdd(it, 'from the story')) got.push(it.n);
        if (ans && Array.isArray(ans.lose)) for (const nm of ans.lose) { const x = invLose(nm); if (x) gone.push(x.n); }
        if (got.length || gone.length) questTell('👜 ' + [got.length ? 'Into your bag: ' + got.join(', ') : '', gone.length ? 'No longer carried: ' + gone.join(', ') : ''].filter(Boolean).join('. ') + '.');
        else if (force) questTell(ans && ans.err ? '👜 Could not look: ' + ans.err + '.' : '👜 Nothing picked up or lost in the latest text.');
        if (S.gearBox && S.gearBox.kind === 'inv' && S.gearBox.paint) S.gearBox.paint();
      }, 500);
    }, force ? 50 : 3000);
    return true;
  }
  // ✨ Using a thing: the AI writes it into the story from where the story stands (with "how", when you say).
  function invUse(it, how, host) {
    const story = S.vnInputMode() === 'storyteller';
    const ctl = S.findTurnControls(S.liveViewer());
    const kind = story && ctl && ctl.buttons.write ? 'write' : 'do';
    const what = 'use the ' + it.n + (how ? ' – ' + how : '');
    const plain = story ? 'You ' + what + '.' : what;
    let healed = '';
    if (HEAL_WORDS.test(it.n + ' ' + (it.d || ''))) { // 🧪 something that heals is used up: ❤️ back, and one wound gone
      const v = rpgGet();
      const hp = Math.min(heroHp(v), v.hp + RPG.potion);
      const gone = v.cond[0];
      rpgSet({ ...v, hp, cond: v.cond.slice(1) });
      invLose(it.n);
      healed = ' ❤️ ' + v.hp + ' → ' + hp + (gone ? ', 🩹 ' + gone.n + ' healed' : '') + '.';
    }
    if (!sendLively(plain, kind, { event: what, about: it.n + (it.d ? ': ' + it.d : '') })) { host.say('Can\'t find the ✍️ Your turn box – keep the script\'s 🎨 Illustration panel open.'); return; }
    const msg = invIcon(it) + ' Using the ' + it.n + '…' + healed;
    if (host.after) host.after(msg); else host.say(msg);
  }
  // The inventory card. host = { d, parent, say, after? }
  function openInvCard(host) {
    const d = host.d;
    if (S.gearBox) { const same = S.gearBox.parent === host.parent && S.gearBox.kind === 'inv'; S.gearBox.el.remove(); S.gearBox = null; if (same) return; }
    const box = d.createElement('div');
    box.className = 'nai-il-map-fight nai-il-gear nai-il-inv';
    for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup']) box.addEventListener(ev, (e) => e.stopPropagation());
    const close = () => { box.remove(); S.gearBox = null; };
    const paint = () => {
      box.textContent = '';
      const l = invGet();
      const h = d.createElement('b');
      h.textContent = '👜 Inventory  ·  💰 ' + rpgGet().money;
      const st = d.createElement('div');
      st.className = 'log';
      st.textContent = l.length ? 'What you carry. ✨ Use one and the story goes on with it.' : 'Nothing yet. Things picked up in the story land here by themselves – or buy something at a 🛒 Shop.';
      box.append(h, st);
      for (const it of l.slice().reverse()) {
        const r = d.createElement('div');
        r.className = 'gear inv-item';
        const a = d.createElement('div');
        const nm = d.createElement('strong');
        nm.textContent = invIcon(it) + ' ' + it.n;
        const ds = d.createElement('small');
        ds.textContent = [it.d, it.from].filter(Boolean).join(' · ');
        a.append(nm, ds);
        const use = fightBtn(d, '✨ Use', 'The AI writes how you use it, from where the story stands', () => {
          if (r.nextSibling && r.nextSibling.classList && r.nextSibling.classList.contains('inv-how')) { r.nextSibling.remove(); return; }
          const row = d.createElement('div');
          row.className = 'row inv-how';
          const inp = d.createElement('input');
          inp.type = 'text';
          inp.maxLength = 120;
          inp.placeholder = 'How? (optional) e.g. read it to find the spell';
          const go = () => { close(); invUse(it, inp.value.trim(), host); };
          inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
          const b = fightBtn(d, '✨ Use it', '', go);
          b.className = 'rps';
          row.append(inp, b);
          r.after(row);
          setTimeout(() => inp.focus(), 0);
        });
        use.className = 'rps';
        const drop = fightBtn(d, '🗑', 'Take it out of the inventory (the story is not told)', () => { invLose(it.n); paint(); });
        const btns = d.createElement('div');
        btns.className = 'inv-btns';
        btns.append(use);
        const g = gearFromItem(it);
        if (g) { // 🗡 / 🛡 something to wield or wear
          const cl = classOf(rpgGet());
          const fits = !cl || (g.kind === 'weapon' ? cl.w.includes(g.wk) : cl.a.includes(g.ak));
          const eq = fightBtn(d, g.kind === 'weapon' ? '🗡 Equip' : '🛡 Wear', (g.kind === 'weapon' ? WEAPONS[g.wk].n + ', rolls ' + statOf(WEAPONS[g.wk].k).n : ARMORS[g.ak].n) + ', ★' + g.tier + (fits ? ' – it becomes your ' + g.kind : ' – a ' + cl.n + ' cannot use it'), () => { if (gearEquip(it, host.say)) paint(); });
          eq.disabled = !fits;
          btns.appendChild(eq);
        }
        btns.appendChild(drop);
        r.append(a, btns);
        box.appendChild(r);
      }
      const foot = d.createElement('div');
      foot.className = 'row';
      foot.append(fightBtn(d, '🛒 Shop', 'Someone nearby sells a few things that fit where the story is – the AI picks them and their prices', () => { close(); openShopCard(host, []); }),
        fightBtn(d, '🔍 Look in the story', 'Ask the AI whether the latest text gave you something or took something away', () => { if (!invScan(S.storyText().slice(-1400), true)) host.say('👜 Already looking…'); else host.say('👜 Reading the latest text for things picked up or lost…'); }),
        fightBtn(d, 'Close', '', close));
      box.appendChild(foot);
    };
    paint();
    host.parent.appendChild(box);
    S.gearBox = { el: box, parent: host.parent, kind: 'inv', paint };
  }
  // 🛒 A shop where the story is: the AI picks the seller and four wares with prices; buying is told in the story.
  function openShopCard(host, avoid) {
    const d = host.d;
    if (!S.scriptAtLeast(3, 44)) { host.say('🛒 Shops need Story Illustrator 3.44 or newer – import the newest script.'); return; }
    if (S.gearBox) { S.gearBox.el.remove(); S.gearBox = null; }
    const id = 'h' + Date.now().toString(36);
    if (!S.sendCastRequest({ shop: { id, money: rpgGet().money, have: invGet().map((x) => x.n), avoid } })) { host.say('Can\'t reach the NovelAI script – keep its 🎨 Illustration panel open.'); return; }
    host.say('🛒 Looking for someone who sells things here…');
    let n = 0;
    const timer = setInterval(() => {
      n++;
      const ans = S.readMapAnswer(id);
      if (!ans && n < 60) return;
      clearInterval(timer);
      if (!ans || ans.err || !Array.isArray(ans.items) || !ans.items.length) { host.say('🛒 No shop this time' + (ans && ans.err ? ': ' + ans.err : ' – the script did not answer') + '.'); return; }
      const box = d.createElement('div');
      box.className = 'nai-il-map-fight nai-il-gear nai-il-inv';
      for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup']) box.addEventListener(ev, (e) => e.stopPropagation());
      const close = () => { box.remove(); S.gearBox = null; };
      const bought = [];
      const paint = () => {
        box.textContent = '';
        const v = rpgGet();
        const h = d.createElement('b');
        h.textContent = '🛒 ' + ans.shop + '  ·  💰 ' + v.money;
        const st = d.createElement('div');
        st.className = 'log';
        st.textContent = bought.length ? 'Bought: ' + bought.join(', ') + '. The story tells it.' : 'Buy what you like – it goes into your 👜 inventory, and the story tells it.';
        box.append(h, st);
        for (const it of ans.items) {
          const r = d.createElement('div');
          r.className = 'gear inv-item';
          const a = d.createElement('div');
          const nm = d.createElement('strong');
          nm.textContent = invIcon(it) + ' ' + it.n;
          const ds = d.createElement('small');
          ds.textContent = it.d || '';
          a.append(nm, ds);
          const have = bought.includes(it.n) || invGet().some((x) => invSame(x.n, it.n));
          const b = fightBtn(d, have ? '✓ Yours' : 'Buy · ' + it.price + ' 💰', have ? 'Already in your inventory' : v.money < it.price ? 'You have ' + v.money + ' gold' : 'Buy it for ' + it.price + ' gold', () => {
            const now = rpgGet();
            if (now.money < it.price) { host.say('💰 Not enough gold: ' + it.n + ' costs ' + it.price + ', you have ' + now.money + '.'); return; }
            rpgSet({ ...now, money: now.money - it.price });
            invAdd(it, 'bought from ' + ans.shop);
            bought.push(it.n);
            const story = S.vnInputMode() === 'storyteller';
            const ctl = S.findTurnControls(S.liveViewer());
            const what = 'buy the ' + it.n + ' from ' + ans.shop + ' for ' + it.price + ' gold';
            sendLively(story ? 'You ' + what + '.' : what, story && ctl && ctl.buttons.write ? 'write' : 'do', { event: what, about: it.n + (it.d ? ': ' + it.d : '') });
            paint();
          });
          b.disabled = have || v.money < it.price;
          if (!b.disabled) b.className = 'rps';
          r.append(a, b);
          box.appendChild(r);
        }
        const foot = d.createElement('div');
        foot.className = 'row';
        foot.append(fightBtn(d, '🔄 Other wares', 'Ask for other things (one more short AI call)', () => { close(); openShopCard(host, avoid.concat(ans.items.map((x) => x.n))); }),
          fightBtn(d, '👜 Inventory', '', () => { close(); openInvCard(host); }),
          fightBtn(d, 'Close', '', () => { close(); if (bought.length && host.after) host.after('🛒 Bought: ' + bought.join(', ') + '.'); }));
        box.appendChild(foot);
      };
      paint();
      host.parent.appendChild(box);
      S.gearBox = { el: box, parent: host.parent, kind: 'shop', paint };
      host.say('🛒 ' + ans.shop + ' has ' + ans.items.length + ' things for sale.');
    }, 500);
  }
  // 💾 Save game / 📂 Load game: this story's maps (with their people and chests), stats, inventory and quests are
  // kept in this browser only. Saved INTO the story (through the NovelAI script), they travel with the story to other
  // devices. Sent and read back in pieces, because the script's request box and answers hold only so much.
  const GAME_PIECE = 3500;
  const gameAtSlot = () => 'gameAt:' + (S.storyKey() || 'none');
  function gameBundle() {
    const st = mapStore();
    const k = S.storyKey() || '';
    ownDrop();
    const ids = mapMine(st).map((r) => r.id);
    if (!ids.length && gameRoot()) ids.push(gameRoot()); // the story key is a passing one: the map on screen
    for (let grew = true; grew;) { grew = false; for (const r of st.list) if (r.parent && ids.includes(r.parent) && !ids.includes(r.id)) { ids.push(r.id); grew = true; } }
    // every top map's own stats, bag and quests; the open one also at the top (read by 4.86)
    const own = {};
    for (const r of st.list) if (ids.includes(r.id) && !r.parent) {
      const g = (kind) => S.GM_getValue(kind + ':map:' + r.id, null);
      if (g('rpg') || g('inv') || g('quests') || g('biz')) own[r.id] = { rpg: g('rpg'), inv: g('inv') || [], quests: g('quests') || [], biz: g('biz') };
    }
    return { v: 2, at: Date.now(), cur: st.link[k] || '', maps: st.list.filter((r) => ids.includes(r.id)), own, rpg: S.GM_getValue(rpgSlot(), null), inv: invGet(), quests: getQuests(), biz: S.GM_getValue(ownSlot('biz'), null) };
  }
  function gameApply(b) {
    const st = mapStore();
    const k = S.storyKey() || '';
    const mine = mapMine(st).map((r) => r.id);
    for (let grew = true; grew;) { grew = false; for (const r of st.list) if (r.parent && mine.includes(r.parent) && !mine.includes(r.id)) { mine.push(r.id); grew = true; } }
    st.list = st.list.filter((r) => !mine.includes(r.id)).concat((b.maps || []).filter((r) => r && r.id).map((r) => ({ ...r, story: k })));
    if (b.cur && st.list.some((r) => r.id === b.cur)) { st.link[k] = b.cur; st.last = b.cur; }
    S.GM_setValue('maps', st);
    ownDrop();
    for (const id of Object.keys(b.own || {})) { const o = b.own[id] || {}; S.GM_setValue('rpg:map:' + id, o.rpg || null); S.GM_setValue('inv:map:' + id, Array.isArray(o.inv) ? o.inv : []); S.GM_setValue('quests:map:' + id, Array.isArray(o.quests) ? o.quests : []); S.GM_setValue('biz:map:' + id, o.biz || null); }
    if (b.rpg) rpgSet(b.rpg);
    invSet(Array.isArray(b.inv) ? b.inv : []);
    setQuests(Array.isArray(b.quests) ? b.quests : []);
    if ('biz' in b) S.bizSet?.(b.biz || null);
    S.GM_setValue(gameAtSlot(), b.at || Date.now());
  }
  const gameWhen = (at) => { try { return new Date(at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }); } catch (_) { return String(at); } };
  // done(err) – err is '' when saved
  function gameSaveNow(say, done) {
    if (!S.scriptAtLeast(3, 45)) { say('💾 Saving into the story needs Story Illustrator 3.45 or newer – import the newest script.'); return; }
    const b = gameBundle();
    const json = JSON.stringify(b);
    const id = 'g' + Date.now().toString(36);
    const n = Math.max(1, Math.ceil(json.length / GAME_PIECE));
    for (let k = 0; k < n; k++) if (!S.sendCastRequest({ gamesave: { id, part: k, of: n, data: json.slice(k * GAME_PIECE, (k + 1) * GAME_PIECE) } })) { say('Can\'t reach the NovelAI script – keep its 🎨 Illustration panel open.'); return; }
    say('💾 Saving the game into the story (' + Math.round(json.length / 1024) + ' KB' + (n > 1 ? ', ' + n + ' pieces' : '') + ')…');
    let t = 0;
    const timer = setInterval(() => {
      t++;
      const ans = S.readMapAnswer(id);
      if (!ans && t < 20 + n * 2) return;
      clearInterval(timer);
      if (ans && ans.ok) { S.GM_setValue(gameAtSlot(), b.at); say('💾 Saved into the story: ' + mapMine(mapStore()).length + ' map(s), level ' + ((b.rpg && b.rpg.lvl) || 1) + ' with 💰 ' + ((b.rpg && b.rpg.money) || 0) + ', ' + b.inv.length + ' thing(s) in the bag and ' + b.quests.filter((q) => !q.done).length + ' open quest(s). Open this story on another device and press 📂 Load.'); if (done) done(''); }
      else { const err = ans && ans.err ? ans.err : 'the NovelAI script did not answer'; say('💾 Not saved: ' + err + '.'); if (done) done(err); }
    }, 1000);
  }
  // Reads the save of this story; got(bundle or null, err)
  function gameRead(got) {
    if (!S.scriptAtLeast(3, 45)) { got(null, 'it needs Story Illustrator 3.45 or newer'); return; }
    const base = 'l' + Date.now().toString(36);
    const pieces = [];
    const ask = (part) => {
      const id = base + 'p' + part;
      if (!S.sendCastRequest({ gameload: { id, part } })) { got(null, 'the NovelAI script is not reachable'); return; }
      let t = 0;
      const timer = setInterval(() => {
        t++;
        const ans = S.readMapAnswer(id);
        if (!ans && t < 30) return;
        clearInterval(timer);
        if (!ans) { got(null, 'the NovelAI script did not answer'); return; }
        if (ans.none) { got(null, ''); return; }
        pieces[part] = String(ans.data || '');
        if (part + 1 < ans.of) { ask(part + 1); return; }
        try { const b = JSON.parse(pieces.join('')); b.at = b.at || ans.at; got(b, ''); } catch (_) { got(null, 'the save could not be read'); }
      }, 250);
    };
    ask(0);
  }
  // The card that asks before a save replaces what this browser has. host = { d, parent, say, done? }
  function gameOffer(host, b, why) {
    const d = host.d;
    if (S.gearBox) { S.gearBox.el.remove(); S.gearBox = null; }
    const box = d.createElement('div');
    box.className = 'nai-il-map-fight nai-il-gear';
    for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup']) box.addEventListener(ev, (e) => e.stopPropagation());
    const h = d.createElement('b');
    h.textContent = '📂 Saved game in this story';
    const roots = (b.maps || []).filter((r) => !r.parent);
    const st = d.createElement('div');
    st.className = 'log';
    st.textContent = (why ? why + ' ' : '') + 'Saved ' + gameWhen(b.at) + ': ' + roots.length + ' map(s)' + (roots.length ? ' (' + roots.map((r) => r.name).slice(0, 4).join(', ') + ')' : '') +
      ', level ' + ((b.rpg && b.rpg.lvl) || 1) + ', 💰 ' + ((b.rpg && b.rpg.money) || 0) + ', ' + (b.inv || []).length + ' thing(s) in the bag. Loading it replaces the maps, stats, inventory and quests of this story in this browser.';
    const row = d.createElement('div');
    row.className = 'row';
    const close = () => { box.remove(); S.gearBox = null; };
    const bLoad = fightBtn(d, '📂 Load it', '', () => { close(); gameApply(b); host.say('📂 Loaded the game saved ' + gameWhen(b.at) + '.'); if (host.done) host.done(); });
    bLoad.className = 'rps';
    row.append(bLoad, fightBtn(d, 'Not now', '', close));
    box.append(h, st, row);
    host.parent.appendChild(box);
    S.gearBox = { el: box, parent: host.parent, kind: 'game' };
  }
  function gameLoadNow(host) {
    host.say('📂 Reading the saved game from the story…');
    gameRead((b, err) => {
      if (!b) { host.say(err ? '📂 Could not load: ' + err + '.' : '📂 This story has no saved game yet – press 💾 Save on the device where you played.'); return; }
      gameOffer(host, b, '');
    });
  }
  // Opening the map: is there a save in the story that is newer than what this browser last saved or loaded?
  const gameChecked = new Set();
  function gameCheck(host) {
    const k = S.storyKey() || '';
    if (!k || gameChecked.has(k) || !S.scriptAtLeast(3, 45)) return;
    gameChecked.add(k);
    gameRead((b) => {
      if (!b || !(b.at > (S.GM_getValue(gameAtSlot(), 0) || 0) + 1000)) return;
      if ((S.storyKey() || '') !== k) return;
      gameOffer(host, b, 'This story has a newer saved game – probably from another device.');
    });
  }
  function rpgTrain(say, k) { // spend money on +1 of a stat
    const st = STATS.find((x) => x.k === (k || 'str'));
    const now = rpgGet();
    const c = RPG.train(now[st.k]);
    if (now.money < c) { say('💰 Training ' + st.n + ' costs ' + c + ' – you have ' + now.money + '. Win fights to earn more.'); return false; }
    rpgSet({ ...now, [st.k]: now[st.k] + 1, money: now.money - c });
    say(st.icon + ' You trained: ' + st.n + ' ' + (now[st.k] + 1) + '. The next training costs ' + RPG.train(now[st.k] + 1) + '.');
    return true;
  }  function openStatsCard(host) {
    const d = host.d;
    if (S.gearBox) { const same = S.gearBox.parent === host.parent && S.gearBox.kind === 'stats'; S.gearBox.el.remove(); S.gearBox = null; if (same) return; }
    const box = d.createElement('div');
    box.className = 'nai-il-map-fight nai-il-gear nai-il-statcard';
    for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup']) box.addEventListener(ev, (e) => e.stopPropagation());
    const paint = () => {
      box.textContent = '';
      const v = rpgGet();
      const h = d.createElement('b');
      h.textContent = '📊 Stats';
      const st = d.createElement('div');
      st.className = 'log';
      st.textContent = 'A stat grows when you use it – fights and 🎯 attempts give it experience – or by training.  💰 ' + v.money;
      box.append(h, st);
      { // ❤️ health, wounds and rest
        const r = d.createElement('div');
        r.className = 'gear';
        const a = d.createElement('div');
        const nm = d.createElement('strong');
        nm.textContent = '❤️ ' + v.hp + ' / ' + heroHp(v) + ' HP' + (hurtBad(v) ? ' – badly hurt (−' + RPG.dice.hurt + ' on every roll)' : '');
        const fx = d.createElement('small');
        fx.textContent = v.cond.length ? woundLine(v) + ' – a night at an inn heals wounds.' : 'No wounds. HP stays down after a fight until you rest or drink something that heals.';
        a.append(nm, fx);
        const bInn = fightBtn(d, '🛏 Inn · ' + RPG.inn + ' 💰', 'A night at an inn: all HP back and every wound healed. The story tells it', () => { if (rpgRest('inn', host.say)) paint(); });
        const bRest = fightBtn(d, '🏕 Rest a while', 'Free: half of the missing HP back (wounds stay). The story tells it', () => { if (rpgRest('short', host.say)) paint(); });
        bInn.disabled = v.money < RPG.inn || (v.hp >= heroHp(v) && !v.cond.length);
        bRest.disabled = v.hp >= heroHp(v);
        const col = d.createElement('div');
        col.style.cssText = 'display:flex;flex-direction:column;gap:4px';
        col.append(bInn, bRest);
        r.append(a, col);
        box.appendChild(r);
      }
      for (const s of STATS) {
        const val = v[s.k], exp = (v.sx && v.sx[s.k]) || 0, cost = RPG.train(val);
        const r = d.createElement('div');
        r.className = 'gear';
        const a = d.createElement('div');
        const nm = d.createElement('strong');
        nm.textContent = s.icon + ' ' + s.n + ' ' + val;
        const xp = d.createElement('span');
        xp.className = 'pips';
        xp.textContent = exp + '/' + STAT.need(val) + ' exp';
        const fx = d.createElement('small');
        fx.textContent = s.does;
        a.append(nm, xp, fx);
        const b = fightBtn(d, 'Train +1 · ' + cost + ' 💰', s.n + ' ' + val + ' → ' + (val + 1) + (v.money < cost ? ' – you have ' + v.money + ' money' : ''), () => { rpgTrain(host.say, s.k); paint(); });
        b.disabled = v.money < cost;
        if (v.money >= cost) b.className = 'rps';
        r.append(a, b);
        box.appendChild(r);
      }
      const foot = d.createElement('div');
      foot.className = 'row';
      const modes = Object.keys(S.FIGHT_MODES || {}); // (from the ⚔️ Battle add-on)
      const bMode = !modes.length ? null : fightBtn(d, 'Fights: ' + S.FIGHT_MODES[S.fightMode?.()], '⚔️ Turn-based: attack, skills, guard, items, turn by turn · 🎲 One dice roll with the odds shown · ⏱ Timed: the Attack / Defend game. Click for the next', () => { S.GM_setValue('fightMode', modes[(modes.indexOf(S.fightMode?.()) + 1) % modes.length]); paint(); });
      foot.append(...(bMode ? [bMode] : []), fightBtn(d, 'Close', '', () => { box.remove(); S.gearBox = null; }));
      box.appendChild(foot);
    };
    paint();
    host.parent.appendChild(box);
    S.gearBox = { el: box, parent: host.parent, kind: 'stats' };
  }
  // 🎯 Try something that is not a fight: "persuade Tom to let you into the prison". The stat comes from your words (or
  // the one you chose); the one you try it on – if any – is found by name. Played as the timing game; no money at stake.
  const tryClean = (text) => { const cd = S.readCastData() || (S.lb && S.lb.castData) || {}; const hero = String(cd.hero || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return String(text || '').replace(/\s+/g, ' ').trim().replace(new RegExp('^(?:(?:i|you|she|he|they' + (hero ? '|' + hero : '') + ')\\s+)?(?:(?:tr(?:y|ies|ied)|attempt(?:s|ed)?|want(?:s|ed)?)\\s+to\\s+)?', 'i'), '').replace(/[.!]+$/, '').slice(0, 120); };
  S.tryClean = tryClean;
  function tryTarget(text, people) { // someone named in the text: from the scene's cast, or from the map
    const t = ' ' + String(text || '').toLowerCase() + ' ';
    const cd = S.readCastData() || (S.lb && S.lb.castData) || {};
    const hero = String(cd.hero || '').trim().toLowerCase();
    const list = [...(cd.c || []).map((c) => ({ n: String((c && c.n) || '').trim(), lore: !!(c && c.lb) })), ...(people || [])];
    return list.find((p) => p.n && p.n.toLowerCase() !== hero && new RegExp('[^\\p{L}]' + p.n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^\\p{L}]', 'u').test(t)) || null;
  }
  function startTry(text, stat, host, person, people, diff, extra) {
    const act = tryClean(text);
    if (act.length < 3) return false;
    const who = person || tryTarget(act, people);
    const q = who ? { ...who, chal: 1 } : { n: 'The challenge', thing: 1, chal: 1 };
    const d = diff || (who ? foeStr(q) : 1 + (parseInt(S.hashStr(act), 36) || act.length) % 3); // 🎲 an idea from the AI brings its own difficulty
    S.startFight?.(q, host, [], { stat, act, d, extra: extra || [] });
    return true;
  }
  // 🎯 What do you do? – a visual-novel choice screen over the map: the picture of the scene behind, the choices as wide
  // bars, and the story's last line (who said it, if someone did) in the dialogue box below. The AI reads where the story
  // stands and offers three things to try, each with its stat and difficulty; the last bar is your own idea. Picking one
  // plays it out (🎲 dice or ⏱ timing, from ⚔️ Battle) and the story tells what comes of it.
  let ideasBox = null;
  const CHOICE_CSS = `
    .nai-il-choice{position:absolute;inset:0;z-index:12;overflow:hidden;border-radius:inherit;font-family:Georgia,'Times New Roman',serif;color:#fff;
      display:flex;flex-direction:column;justify-content:center;align-items:center;background:#0b1020}
    .nai-il-choice>.bg{position:absolute;inset:0;background:#141a2e center/cover no-repeat;filter:saturate(1.05)}
    .nai-il-choice.over-stage{background:transparent}
    .nai-il-choice.over-stage>.bg{background:rgba(5,8,20,.3)}
    .nai-il-choice>.bg::after{content:'';position:absolute;inset:0;background:linear-gradient(rgba(5,8,20,.25),rgba(5,8,20,.45) 60%,rgba(5,8,20,.7))}
    .nai-il-choice>.top{position:absolute;top:10px;right:12px;display:flex;gap:8px;z-index:2}
    .nai-il-choice.nai-il-ideas>.top button{font:600 clamp(12px,1.6vw,15px) sans-serif;color:#fff;background:rgba(10,14,30,.55);border:2px solid rgba(255,255,255,.85);
      border-radius:999px;padding:6px 16px;cursor:pointer;letter-spacing:.04em}
    .nai-il-choice.nai-il-ideas>.top button:hover{background:rgba(60,90,170,.6)}
    .nai-il-choice>.bars{position:relative;z-index:1;width:min(860px,90%);display:flex;flex-direction:column;gap:clamp(10px,2.2vh,22px);margin-bottom:clamp(90px,22%,190px)}
    .nai-il-choice.nai-il-ideas button.bar{position:relative;display:flex;align-items:center;justify-content:center;gap:12px;width:100%;box-sizing:border-box;border-radius:0;min-height:clamp(48px,9vh,86px);padding:8px 56px;
      background:rgba(0,0,0,.88);border:2px solid #9ec3ff;box-shadow:0 0 0 1px rgba(20,40,90,.9),0 0 14px rgba(120,170,255,.35);
      clip-path:polygon(18px 0,100% 0,100% calc(100% - 18px),calc(100% - 18px) 100%,0 100%,0 18px);cursor:pointer;color:#fff;text-align:center;
      font:500 clamp(16px,2.6vw,30px)/1.2 Georgia,'Times New Roman',serif;transition:background .15s,box-shadow .15s,transform .15s}
    .nai-il-choice.nai-il-ideas button.bar::before{content:'';position:absolute;inset:0;opacity:.18;pointer-events:none;
      background:repeating-linear-gradient(45deg,transparent 0 22px,rgba(255,255,255,.35) 22px 23px),repeating-linear-gradient(-45deg,transparent 0 22px,rgba(255,255,255,.35) 22px 23px)}
    .nai-il-choice.nai-il-ideas button.bar:hover,.nai-il-choice.nai-il-ideas button.bar:focus-visible{background:rgba(18,32,70,.95);box-shadow:0 0 0 1px #c9ddff,0 0 22px rgba(150,190,255,.7);transform:scale(1.012);outline:none}
    .nai-il-choice.nai-il-ideas button.bar .st{position:absolute;left:18px;font-size:.8em}
    .nai-il-choice.nai-il-ideas button.bar .ch{position:absolute;right:20px;font:600 clamp(11px,1.4vw,14px) sans-serif;color:#cfe0ff;opacity:.9}
    .nai-il-choice.nai-il-ideas button.bar.own{background:rgba(8,12,28,.78);border-style:dashed;font-style:italic}
    .nai-il-choice.nai-il-ideas button.bar.wait{cursor:default;color:rgba(255,255,255,.55);animation:nai-il-choice-wait 1.4s ease-in-out infinite}
    @keyframes nai-il-choice-wait{50%{opacity:.55}}
    .nai-il-choice>.talk{position:absolute;left:2%;right:2%;bottom:2.5%;z-index:1;min-height:clamp(70px,17%,170px);box-sizing:border-box;
      padding:clamp(14px,2.4vh,26px) clamp(18px,4%,70px);border-radius:6px;
      background:linear-gradient(rgba(30,60,130,.86),rgba(22,44,100,.9));border-top:2px solid rgba(160,200,255,.6);
      font:400 clamp(15px,2.3vw,28px)/1.35 Georgia,'Times New Roman',serif;text-shadow:0 1px 2px rgba(0,0,0,.6)}
    .nai-il-choice>.talk .who{position:absolute;left:-2px;top:0;transform:translateY(-82%);padding:4px 34px 4px 22px;
      background:linear-gradient(90deg,#3a6fd0,#2a56b0 70%,rgba(42,86,176,0));border-left:3px solid #c9ddff;
      clip-path:polygon(14px 0,100% 0,100% 100%,14px 100%,0 50%);font:500 clamp(16px,2.4vw,30px) Georgia,serif}
    .nai-il-choice>.talk .say{display:block;max-height:4.2em;overflow:hidden}
    .nai-il-choice>.talk .msg{display:block;margin-top:6px;font:500 clamp(11px,1.4vw,14px) sans-serif;color:#d8e6ff;opacity:.9}
  `;
  function choiceCss(d) {
    if (d.getElementById('nai-il-choice-css')) return;
    const st = d.createElement('style');
    st.id = 'nai-il-choice-css';
    st.textContent = CHOICE_CSS;
    (d.head || d.documentElement).appendChild(st);
  }
  // the story's last line for the dialogue box: the last thing someone said (and who, when a known name is next to it),
  // or else the last bit of narration
  function lastSpoken() {
    const cd = S.readCastData() || (S.lb && S.lb.castData) || {};
    const names = [String(cd.hero || '').trim(), ...(cd.c || []).map((c) => String((c && c.n) || '').trim())].filter(Boolean);
    const paras = String(S.storyText() || '').split('\n').map((t) => t.trim()).filter(Boolean).slice(-6);
    const esc = (n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const nameIn = (s, lastOne) => {
      let best = '', at = lastOne ? -1 : Infinity;
      for (const n of names) for (const m of s.matchAll(new RegExp('(^|[^\\p{L}])' + esc(n) + '(?![\\p{L}])', 'gu'))) if (lastOne ? m.index > at : m.index < at) { at = m.index; best = n; }
      return best;
    };
    for (let i = paras.length - 1; i >= 0 && i >= paras.length - 3; i--) {
      const p = paras[i];
      const qs = [...p.matchAll(/["“]([^"”]{2,260})["”]/g)];
      if (!qs.length) continue;
      const q = qs[qs.length - 1];
      const who = nameIn(p.slice(q.index + q[0].length, q.index + q[0].length + 50), false) || nameIn(p.slice(0, q.index), true);
      return { who, line: q[1].trim() };
    }
    let line = (paras[paras.length - 1] || '').replace(/^>\s*/, '');
    if (line.length > 240) { const cut = line.slice(-240); line = '…' + cut.slice(Math.max(0, cut.search(/[.!?]\s/) + 2)); }
    return { who: '', line };
  }
  function openIdeas(host, people) {
    if (ideasBox) { ideasBox.remove(); ideasBox = null; }
    const d = host.d;
    choiceCss(d);
    const box = d.createElement('div');
    box.className = 'nai-il-choice nai-il-ideas';
    for (const ev of ['click', 'pointerdown', 'pointerup', 'wheel']) box.addEventListener(ev, (e) => e.stopPropagation());
    const bg = d.createElement('div');
    bg.className = 'bg';
    // 🎭 over the layered view the stage itself (background and characters) shows through; otherwise the scene's picture
    const stageBox = host.parent.querySelector && host.parent.querySelector('.nai-il-vnstage');
    const hidden = [];
    if (stageBox) { // the stage's own text box steps aside while the choices are open (the line is in the dialogue box below)
      box.classList.add('over-stage');
      for (const el of stageBox.querySelectorAll('.nai-il-vn, .nai-il-vnname')) { hidden.push([el, el.style.visibility]); el.style.visibility = 'hidden'; }
    }
    else Promise.resolve(S.sceneNowUrl ? S.sceneNowUrl() : null).then((u) => { if (u) bg.style.backgroundImage = 'url("' + u + '")'; }).catch(() => {});
    const close = () => { box.remove(); if (ideasBox === box) ideasBox = null; for (const [el, v] of hidden) el.style.visibility = v; };
    const top = d.createElement('div');
    top.className = 'top';
    const again = Object.assign(d.createElement('button'), { type: 'button', textContent: '🎲 Other ideas', title: 'Three new ideas from the scene (one more short AI call)' });
    const shut = Object.assign(d.createElement('button'), { type: 'button', textContent: 'Close ✕', title: 'Back to the map' });
    shut.addEventListener('click', close);
    top.append(again, shut);
    const bars = d.createElement('div');
    bars.className = 'bars';
    const talk = d.createElement('div');
    talk.className = 'talk';
    const said = lastSpoken();
    if (said.who) talk.appendChild(Object.assign(d.createElement('span'), { className: 'who', textContent: said.who }));
    talk.appendChild(Object.assign(d.createElement('span'), { className: 'say', textContent: said.line || 'What do you do?' }));
    const msg = Object.assign(d.createElement('span'), { className: 'msg', textContent: '' });
    talk.appendChild(msg);
    box.append(bg, top, bars, talk);
    const v = rpgGet();
    const play = (act, i, diff) => { close(); startTry(act, i, host, null, people, diff); };
    const chance = (i, diff) => (diceOn() ? Math.round(diceChance(diceBonus(v, STATS[i].k, []).total, RPG.dice.task(diff)) * 100) + '%' : ['easy', 'medium', 'hard'][diff - 1]);
    const bar = (cls, label, tip, fn, st, ch) => {
      const b = d.createElement('button');
      b.type = 'button';
      b.className = 'bar' + (cls ? ' ' + cls : '');
      if (st) b.appendChild(Object.assign(d.createElement('span'), { className: 'st', textContent: st }));
      b.appendChild(Object.assign(d.createElement('span'), { textContent: label }));
      if (ch) b.appendChild(Object.assign(d.createElement('span'), { className: 'ch', textContent: ch }));
      b.title = tip || '';
      if (fn) b.addEventListener('click', fn);
      return b;
    };
    const ownBar = () => bar('own', '✏️ Something of my own…', 'Write what you try – sneak past the guard, pick the lock, solve the riddle. The stat comes from your words', () => {
      const win = d.defaultView || window;
      const act = tryClean(win.prompt('What do you try?\ne.g. sneak past the guard · pick the lock · solve the riddle on the door', '') || '');
      if (act.length < 3) return;
      let stat = statGuess(act);
      if (stat < 0) stat = askStat(win, act);
      if (stat < 0) return;
      play(act, stat, null);
    });
    const ask = () => {
      bars.replaceChildren();
      for (let k = 0; k < 3; k++) bars.appendChild(bar('wait', '…', 'Reading the scene', null));
      bars.appendChild(ownBar());
      if (!S.scriptAtLeast(3, 35)) { bars.querySelectorAll('.wait').forEach((x) => x.remove()); msg.textContent = '🎲 Ideas from the story need the Story Illustrator script 3.35 or newer.'; return; }
      const id = 'o' + Date.now().toString(36);
      if (!S.sendCastRequest({ options: { id } })) { bars.querySelectorAll('.wait').forEach((x) => x.remove()); msg.textContent = 'Can\'t reach the NovelAI script – keep its 🎨 Illustration panel open. You can still try something of your own.'; return; }
      msg.textContent = '🎲 Reading the scene for things you could try…';
      again.disabled = true;
      let n = 0;
      const timer = setInterval(() => {
        n++;
        if (!box.isConnected && !box._parent) { clearInterval(timer); return; }
        const ans = S.readMapAnswer(id);
        if (!ans && n < 60) return;
        clearInterval(timer);
        again.disabled = false;
        bars.querySelectorAll('.wait').forEach((x) => x.remove());
        if (!ans || !ans.ok || !Array.isArray(ans.opts) || !ans.opts.length) { msg.textContent = '🎲 No ideas this time' + (ans && ans.err ? ': ' + ans.err : ' – the script did not answer') + '. You can still try something of your own.'; return; }
        const own = bars.lastChild;
        for (const o of ans.opts.slice(0, 3)) {
          const i = STATS.findIndex((x) => x.n.toLowerCase() === String(o.stat).toLowerCase());
          if (i < 0 || !o.act) continue;
          const diff = Math.max(1, Math.min(3, o.d | 0 || 2));
          bars.insertBefore(bar('idea', String(o.act).charAt(0).toUpperCase() + String(o.act).slice(1) + '.',
            STATS[i].n + ' ' + v[STATS[i].k] + ' against difficulty ' + diff + ' (' + ['easy', 'medium', 'hard'][diff - 1] + '). Winning gives +' + STAT.exp(diff) + ' ' + STATS[i].n + ' experience; a failure costs something – the story decides what',
            () => play(o.act, i, diff), STATS[i].icon, chance(i, diff)), own);
        }
        msg.textContent = S.startFight ? '' : '🎯 Playing an attempt out needs the ⚔️ NovelAI Battle add-on script.';
      }, 500);
    };
    again.addEventListener('click', ask);
    box._parent = host.parent;
    host.parent.appendChild(box);
    ideasBox = box;
    ask();
    host.say('🎯 What do you do? – pick one, or write your own.');
  }
  const askStat = (win, act) => { // no telling word in the text: which stat is it?
    const a = (win || window).prompt('Which stat does "' + act + '" take?\n1 Strength   2 Intelligence   3 Charisma   4 Dexterity', '3');
    const i = parseInt(a, 10);
    return i >= 1 && i <= 4 ? i - 1 : -1;
  };
  const fightBtn = (d, text, tip, fn) => { const b = d.createElement('button'); b.type = 'button'; b.textContent = text; b.title = tip || ''; b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(e); }); return b; };
  S.fightBtn = fightBtn;
  // 🎲 The roll
  function diceRoll() {
    const f = S.fight;
    if (!f || f.over || !f.dice) return;
    const r = 1 + Math.floor(Math.random() * 20);
    const b = f.dice.bonus.total, dc = f.dice.dc, total = r + b;
    const won = r === 20 || (r !== 1 && total >= dc);
    const margin = total - dc;
    f.dice.roll = r;
    f.log = '🎲 ' + r + (b >= 0 ? ' + ' + b : ' − ' + -b) + ' = ' + total + ' against ' + dc + (r === 20 ? ' – a natural 20!' : r === 1 ? ' – a natural 1!' : '');
    const me = f.side[0];
    if (f.mode) me.hp = Math.round(me.max * (won ? (margin >= 5 ? 1 : margin >= 2 ? 0.5 : 0.2) : 1));
    else { // ❤️ what the fight costs, kept after it
      const base = f.foes.reduce((a, e) => a + e.dmg, 0);
      const loss = Math.round(base * (won ? (r === 20 ? 0 : margin >= 5 ? 0.4 : 1) : 2));
      const v = rpgGet();
      const hp = Math.max(1, v.hp - loss);
      rpgSet({ ...v, hp });
      f.hpLoss = v.hp - hp; me.hp = hp;
    }
    for (const e of f.foes) e.hp = won ? 0 : Math.round(e.max * Math.max(0.1, Math.min(0.9, -margin / 12)));
    S.fightEnd?.(won);
  }
  // 💀 What a loss costs: the AI picks the one that fits the story (script 3.46+); else a wound. Each: { text, pay(name) → message }
  function setbackOptions(f) {
    const v = rpgGet();
    const k = f.mode ? STATS[f.mode.stat].k : heroStat(v);
    const st = statOf(k);
    const out = [];
    const amt = Math.max(2, Math.round(v.money * RPG.rob));
    const money = (why) => ({ text: why + ': loses ' + amt + ' gold', pay: () => { const w = rpgGet(); rpgSet({ ...w, money: Math.max(0, w.money - amt) }); return '💰 −' + amt; } });
    if (!f.mode) {
      if (v.money >= 4) out.push(money('robbed, or made to pay'));
      const l = invGet();
      if (l.length) { const it = l[Math.floor(Math.random() * l.length)]; out.push({ text: 'loses the ' + it.n + ' (taken, dropped or broken)', pay: () => (invLose(it.n) ? invIcon(it) + ' the ' + it.n + ' is gone' : '') }); }
    }
    out.push({ wound: 1, text: 'hurt: an injury that weakens ' + (k === 'cha' ? 'nerve and composure' : st.n.toLowerCase()) + ' until rested',
      pay: (name) => {
        const w = rpgGet();
        const n = String(name || '').replace(/[^\p{L}' -]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 28) || WOUND_NAMES[k];
        const nm = n.charAt(0).toUpperCase() + n.slice(1);
        if (woundsOn(w, k) < 2) rpgSet({ ...w, cond: w.cond.concat([{ k, n: nm }]) });
        return '🩹 ' + nm + ' (−' + RPG.dice.wound + ' ' + st.icon + ' until you rest)';
      } });
    if (f.mode && v.money >= 4) out.push(money('it costs money (a fine, a bribe, damage to pay for)'));
    out.push({ text: f.mode ? 'it makes things worse: someone is alerted or angered, or a way is closed' : 'captured, chased off or humiliated – things get worse', pay: () => '📖 things got worse' });
    return out;
  }
  function payCost(f, pick, name) { // once per lost roll
    if (!(f.dice || f.turn) || f.won || f.paid || f.fled) return '';
    f.paid = true;
    const opts = f.costs || setbackOptions(f);
    const o = opts[(pick | 0) - 1] || opts.find((x) => x.wound);
    const m = o.pay(name);
    return m ? ' 💀 ' + m + '.' : '';
  }

  S.mapUi = null;
  // 🖥 One screen: the map opens inside the illustrator instead of in a window of its own. After you act on the map the
  // illustrator (picture + story text) is shown, and its 🗺 Map button (or the M key) brings the map back.
  const mapOneScreen = () => S.GM_getValue('mapOne', false) === true;
  S.mapOneScreen = mapOneScreen;
  let mapHello = ''; // a line for the map to say when it opens next
  function tellViewer(msg) {
    if (!msg || !S.lb) return;
    if (S.lb.mini) S.miniSay(msg, 3500);
    else { const mg = S.lb.tools.querySelector('.nai-il-tool-msg'); if (mg) mg.textContent = msg; }
  }
  function showIllustrator(msg) {
    if (!S.lb) { const v = S.liveViewer(); S.openLightbox(null, v ? v.dataset.current : null, null, v); } // the picture bar, when it is on, counts as the illustrator
    tellViewer(msg);
  }
  // 📖 NovelAI's own Lorebook window, opened from the map: the renderer presses NovelAI's "Lorebook" button on the page and
  // steps aside (the map and the viewer lie over the page); a "Back to the map" button brings them back.
  function naiLorebookButton() {
    const mine = (el) => !!el.closest('[class*="nai-il-"]');
    const seen = (el) => !!(el.offsetParent || el.getClientRects().length);
    let best = null, bestSize = Infinity;
    for (const el of document.querySelectorAll('button, [role="button"], a, div, span')) {
      if (mine(el) || !seen(el)) continue;
      const label = String(el.getAttribute('aria-label') || el.getAttribute('title') || '').trim();
      const text = String(el.textContent || '').trim();
      if (!/^lorebook$/i.test(text) && !/^(open )?lorebook$/i.test(label)) continue;
      const size = el.querySelectorAll('*').length; // the innermost match is the button itself
      if (size < bestSize) { best = el; bestSize = size; }
    }
    return best ? best.closest('button, [role="button"], a') || best : null;
  }
  let loreBack = null;
  function openNaiLorebook() {
    const b = naiLorebookButton();
    if (!b) return false;
    const hadMap = !!S.mapUi && !S.mapUi.win;
    const inPage = !!S.lb && !S.lb.win && !S.lb.mini;
    if (hadMap) closeMap();
    if (inPage) S.lb.el.style.display = 'none';
    b.click();
    if (loreBack) loreBack.remove();
    if (hadMap || inPage) {
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'nai-il-savebar nai-il-loreback';
      back.textContent = hadMap ? '🗺 Back to the map' : '🖼 Back to the picture';
      back.title = 'Close the Lorebook first if you like – this brings the ' + (hadMap ? 'map' : 'viewer') + ' back';
      back.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        back.remove(); loreBack = null;
        if (S.lb && inPage) S.lb.el.style.display = '';
        if (hadMap && !S.mapUi) openMap();
      });
      document.body.appendChild(back);
      loreBack = back;
    }
    return true;
  }
  function closeMap() {
    if (!S.mapUi) return;
    const ui = S.mapUi;
    S.mapUi = null;
    clearInterval(ui.watch);
    try { ui.el.remove(); ui.doc.removeEventListener('keydown', ui.onKey, true); if (ui.stop) ui.stop(); } catch (e) { /* its window is gone */ }
    if (ui.win) { try { if (!ui.win.closed) ui.win.close(); } catch (e) { /* already gone */ } }
    updateMapButton();
  }
  // 🗺 A round button at the bottom right of the page opens the map. Drag it if it is in the way; its place is remembered.
  let mapBtn = null;
  function updateMapButton() {
    const story = !!document.querySelector('.ProseMirror');
    if (!story) { if (mapBtn) { mapBtn.remove(); mapBtn = null; } return; }
    if (!mapBtn || !mapBtn.isConnected) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'nai-il-mapbtn';
      b.textContent = '🗺';
      b.title = 'Map of the story – click a place to go there (drag this button to move it)';
      const place = () => {
        const p = Object.assign({ r: 14, b: 130 }, S.GM_getValue('mapBtnPos', {}) || {});
        b.style.right = Math.max(4, Math.min(window.innerWidth - 50, p.r)) + 'px';
        b.style.bottom = Math.max(4, Math.min(window.innerHeight - 50, p.b)) + 'px';
      };
      place();
      window.addEventListener('resize', place);
      let from = null;
      let moved = false;
      for (const ev of ['keydown', 'keyup', 'keypress']) b.addEventListener(ev, (e) => e.stopPropagation());
      b.addEventListener('pointerdown', (e) => {
        if (e.button) return;
        const r = b.getBoundingClientRect();
        from = { x: e.clientX, y: e.clientY, r: window.innerWidth - r.right, b: window.innerHeight - r.bottom };
        moved = false;
        try { b.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
      });
      b.addEventListener('pointermove', (e) => {
        if (!from) return;
        const dx = e.clientX - from.x, dy = e.clientY - from.y;
        if (!moved && Math.abs(dx) + Math.abs(dy) < 7) return;
        moved = true;
        b.style.right = Math.max(4, Math.min(window.innerWidth - 50, from.r - dx)) + 'px';
        b.style.bottom = Math.max(4, Math.min(window.innerHeight - 50, from.b - dy)) + 'px';
      });
      const end = () => {
        if (!from) return;
        from = null;
        if (moved) S.GM_setValue('mapBtnPos', { r: parseFloat(b.style.right) || 14, b: parseFloat(b.style.bottom) || 130 });
      };
      b.addEventListener('pointerup', end);
      b.addEventListener('pointercancel', end);
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (moved) { moved = false; return; } openMap(); });
      document.body.appendChild(b);
      mapBtn = b;
    }
    mapBtn.classList.toggle('on', !!S.mapUi);
  }
  setInterval(updateMapButton, 2000);
  // 📖 New chapter (Story Illustrator 3.50+): the script asks, through its panel, for the game to be saved into the story
  // before it packs the chapter up ("chs"); in the new chapter ("chap") the saved game is taken over by itself – as a copy
  // with maps of its own, so playing on in the new chapter never changes the old one.
  const chapter = { saving: '', loading: '' };
  function chapterSay(msg) { tellViewer(msg); if (S.mapUi && S.mapUi.say) S.mapUi.say(msg); }
  function chapterCopy(b0) {
    let b = b0;
    const fresh = {};
    (b.maps || []).forEach((r, i) => { if (r && r.id) fresh[r.id] = 'm' + Date.now().toString(36) + 'c' + i; });
    const maps = (b.maps || []).filter((r) => r && r.id).map((r) => {
      const c = JSON.parse(JSON.stringify(r));
      c.id = fresh[r.id];
      c.parent = r.parent && fresh[r.parent] ? fresh[r.parent] : '';
      for (const t of c.tiles || []) { if (t.sub && fresh[t.sub]) t.sub = fresh[t.sub]; else delete t.sub; }
      return c;
    });
    const own = {};
    const bizAt = (z) => (z && z.at && fresh[z.at.map] ? { ...z, at: { ...z.at, map: fresh[z.at.map] }, seen: [] } : z ? { ...z, seen: [] } : z);
    for (const id of Object.keys(b.own || {})) if (fresh[id]) own[fresh[id]] = { ...b.own[id], biz: bizAt(b.own[id] && b.own[id].biz) };
    if (b.biz) b = { ...b, biz: bizAt(b.biz) };
    return { ...b, maps, own, cur: fresh[b.cur] || (maps.find((r) => !r.parent) || {}).id || '', at: Date.now() };
  }
  function chapterWatch() {
    const cd = S.readCastData();
    if (!cd) return;
    // ① the old chapter: save now
    if (cd.chs && cd.chs !== chapter.saving && S.GM_getValue('chSaved', '') !== cd.chs) {
      chapter.saving = cd.chs;
      const n = cd.chs;
      gameSaveNow(chapterSay, (err) => { S.GM_setValue('chSaved', n); S.sendCastRequest({ chaptersaved: { n, err: err || '' } }); });
    }
    // ② the new chapter: take the game over, once, while this story has no maps of its own
    const k = S.storyKey() || '';
    if (cd.chap && k && S.storyKeySolid && chapter.loading !== k && !S.GM_getValue('chapLoaded:' + k, false)) {
      if (mapMine(mapStore()).length) { S.GM_setValue('chapLoaded:' + k, true); return; }
      chapter.loading = k;
      gameRead((b, err) => {
        if (err) { chapter.loading = ''; return; } // the script is not reachable yet: try again later
        if ((S.storyKey() || '') !== k) { chapter.loading = ''; return; }
        S.GM_setValue('chapLoaded:' + k, true);
        if (!b) return;
        gameApply(chapterCopy(b));
        const roots = (b.maps || []).filter((r) => !r.parent).length;
        chapterSay('📖 Chapter ' + (cd.chap.n || '') + ': ' + roots + ' map(s), level ' + ((b.rpg && b.rpg.lvl) || 1) + ', 💰 ' + ((b.rpg && b.rpg.money) || 0) + ', ' +
          (b.inv || []).length + ' thing(s) in the bag and the open quests carried over from the last chapter.');
      });
    }
  }
  setInterval(() => { try { chapterWatch(); } catch (e) { /* next time */ } }, 3000);
  window.addEventListener('beforeunload', () => { if (S.mapUi && S.mapUi.win) { try { S.mapUi.win.close(); } catch (e) { /* ignore */ } } });
  // ✍️ A turn told by the AI: with script 3.34+ the script reads the end of the story and writes what you do ("go to the
  // Casino") as one or two sentences of story that grow out of what was just happening, then continues. If the script is
  // older, or the AI gives nothing usable, the plain turn is sent as before. ev = { event, about }. True when it was handed over.
  function sendLively(plain, kind, ev) {
    if (!ev || !ev.event || !S.scriptAtLeast(3, 34) || !S.findTurnControls(S.liveViewer())) return S.sendTurn(S.liveViewer(), plain, kind);
    const hint = S.takeHint(); // 💡 the hint rides along
    const id = 't' + Date.now().toString(36);
    const back = () => { if (hint) S.GM_setValue('sceneHint', hint); S.sendTurn(S.liveViewer(), plain, kind); };
    if (!S.sendCastRequest({ fightline: { id, event: String(ev.event).slice(0, 260), about: String(ev.about || '').slice(0, 900), hint } })) { if (hint) S.GM_setValue('sceneHint', hint); return S.sendTurn(S.liveViewer(), plain, kind); }
    let n = 0;
    const timer = setInterval(() => {
      n++;
      const ans = S.readMapAnswer(id);
      if (!ans && n < 60) return;
      clearInterval(timer);
      if (!(ans && ans.ok)) back();
    }, 500);
    return true;
  }
  // Sends the move to the story; returns a message for the user.
  function travelTo(tile) {
    const story = S.vnInputMode() === 'storyteller';
    const meta = mapMeta();
    const verb = MAP_LEVELS[meta.level].verb;
    const own = mapSay(tile.n, tile.msg); // your own words for this place are sent as they are
    const dzNote = (() => { const z = dzLive(tile.sub ? mapStore().list.find((x) => x.id === tile.sub) : null); return z ? 'hostile ground, dangerous to enter' + (z.why ? ' – ' + z.why.replace(/[.]$/, '') : '') : ''; })(); // ☠ the story is told it is dangerous
    const text = own || (story ? 'You ' + verb + tile.n + '.' : verb + tile.n);
    const ctl = S.findTurnControls(S.liveViewer());
    const kind = story && ctl && ctl.buttons.write ? 'write' : 'do';
    if (!(own ? S.sendTurn(S.liveViewer(), text, kind) : sendLively(text, kind, { event: verb + tile.n + (meta.level === 'inside' && meta.name ? ' (a part of ' + meta.name + ')' : ''), about: (tile.d || '') + (dzNote ? (tile.d ? '. ' : '') + dzNote : '') }))) return 'Can\'t find the ✍️ Your turn box – update the NovelAI script and keep its 🎨 Illustration panel open.';
    const m = getMap();
    m.here = tile.id;
    setMap(m);
    if (tile.sub && mapStore().list.some((x) => x.id === tile.sub)) mapZoomIn(tile.id); // you are inside it now
    return '';
  }
  function openMap() {
    if (S.mapUi) {
      if (S.mapUi.win && !S.mapUi.win.closed) { try { S.mapUi.win.focus(); } catch (e) { /* ignore */ } return; }
      closeMap();
      return;
    }
    // On a computer the map gets its own window, to keep beside the story. Phones, the visual-novel window and
    // 🖥 One screen show it in place.
    let win = null;
    const inVnWindow = !!(S.lb && S.lb.win && !S.lb.win.closed);
    const flips = mapOneScreen(); // one screen: after you act, the illustrator takes the map's place
    if (!inVnWindow && !flips && window.innerWidth >= 760) {
      try { win = window.open('', 'nai-il-map', 'popup=yes,width=1360,height=820'); } catch (e) { win = null; }
      if (win) {
        const wd = win.document;
        wd.open();
        wd.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Map – NovelAI · renderer ' + S.RENDERER_VERSION + '</title></head><body style="margin:0;background:#0b0d14;overflow:hidden"></body></html>');
        wd.close();
        const st = wd.createElement('style');
        st.textContent = S.css.textContent;
        wd.head.appendChild(st);
        S.ensureCss(st);
      }
    }
    const d = win ? win.document : inVnWindow ? S.lb.win.document : document;
    const el = d.createElement('div');
    el.className = 'nai-il-map' + (win ? ' nai-il-map-win' : '') + (flips ? ' nai-il-map-one' : '');
    for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup', 'keypress']) el.addEventListener(ev, (e) => e.stopPropagation());
    const head = d.createElement('div');
    head.className = 'nai-il-map-head';
    const title = d.createElement('b'); // where you are: 🌍 Region › 🏘 Town › 🏠 House
    title.style.cssText = 'display:inline-flex;flex-wrap:wrap;gap:4px;align-items:center';
    const fName = d.createElement('input');
    fName.type = 'text';
    fName.placeholder = 'New place, e.g. Selka\'s house';
    fName.style.flex = '1 1 110px';
    const fDesc = d.createElement('input');
    fDesc.type = 'text';
    fDesc.placeholder = 'Short description (optional) → makes or updates its 📚 Lorebook entry';
    fDesc.title = 'With a description, the place is also sent to the Lorebook: the Lorebook Builder writes the entry from it, or updates the entry the place already has';
    fDesc.style.flex = '2 1 150px';
    const mk = (text, tip, fn) => { const b = d.createElement('button'); b.type = 'button'; b.textContent = text; b.title = tip; b.addEventListener('click', fn); return b; };
    const hint = d.createElement('div');
    hint.className = 'nai-il-map-hint';
    const board = d.createElement('div');
    board.className = 'nai-il-map-board';
    const cv = d.createElement('canvas');
    cv.className = 'nai-il-map-cv';
    // second row: the whole town from one description, and how the map is drawn
    const head2 = d.createElement('div');
    head2.className = 'nai-il-map-head';
    const fTown = d.createElement('input');
    fTown.type = 'text';
    fTown.placeholder = 'Describe the whole town, e.g. a small town with a plaza in the middle, a market to the west, a training yard in the south…';
    fTown.title = 'The AI makes the places from this description and puts them where it says. It is also what NovelAI paints for the picture look';
    fTown.style.flex = '3 1 260px';
    fTown.value = mapMeta().desc;
    const look = d.createElement('select');
    look.title = 'How the map is drawn';
    look.style.cssText = 'font:13px sans-serif;padding:7px 6px;border-radius:8px;border:1px solid rgba(255,255,255,.28);background:#0e111b;color:#fff;max-width:190px';
    const preset = d.createElement('select');
    preset.title = 'Preset: the ground, the roads, the plants and how the buildings look';
    preset.style.cssText = look.style.cssText;
    const usePreset = () => {
      const meta = mapMeta();
      const th = mapThemeOf(meta.theme);
      preset.textContent = '';
      { const o = d.createElement('option'); o.value = 'auto'; o.textContent = meta.auto ? '✨ AI picks: ' + th.name.replace(/^\S+\s/, '') : '✨ Let the AI pick'; preset.appendChild(o); }
      for (const k of Object.keys(MAP_THEMES)) if (MAP_THEMES[k].level === meta.level) { const o = d.createElement('option'); o.value = k; o.textContent = MAP_THEMES[k].name; preset.appendChild(o); }
      preset.value = meta.auto ? 'auto' : meta.theme;
      preset.title = meta.auto ? 'The AI reads your description and picks the ground, roads, plants and buildings that fit it (press ✨ Build). Choose a look here to fix it yourself'
        : 'You fixed this look. Choose "✨ Let the AI pick" to have the AI choose it from your description';
      fTown.placeholder = 'Describe the whole ' + (meta.level === 'region' ? 'region' : meta.level === 'inside' ? 'building' : 'place') + ', e.g. ' + th.eg + '…';
      fName.placeholder = meta.level === 'region' ? 'New place, e.g. Riverwood' : meta.level === 'inside' ? 'New room, e.g. Kitchen' : 'New place, e.g. Selka\'s house';
      bTown.textContent = meta.level === 'region' ? '✨ Build region' : meta.level === 'inside' ? '✨ Build rooms' : '✨ Build town';
      fDesc.placeholder = meta.level === 'inside' ? 'Short description (optional) – how the room looks' : 'Short description (optional) → makes or updates its 📚 Lorebook entry';
    };
    preset.addEventListener('change', () => {
      const m0 = mapMeta();
      if (preset.value === 'auto') { // ✨ the AI decides: a quick guess from the words now, the AI's own choice with the next ✨ Build
        const guess = mapThemeGuess(fTown.value || m0.desc, m0.level);
        setMapMeta(guess ? { themeAuto: true, theme: guess } : { themeAuto: true });
        draw();
        if (fTown.value.trim()) buildTown();
        else say('✨ The AI will pick the look. Describe the place in the box (e.g. "a hidden ninja village in the mountains") and press ✨ Build.');
        return;
      }
      setMapMeta({ theme: preset.value, themeAuto: false, look: m0.look === 'squares' ? 'tiles' : m0.look });
      say(mapThemeOf(preset.value).name + ': same places, new look. ' + (getMap().tiles.length ? '' : 'Describe the place in the box and press ✨ Build town.'));
      draw();
    });
    const editor = d.createElement('div');
    editor.className = 'nai-il-map-edit';
    editor.style.display = 'none';
    let editing = false;
    let selected = '';
    const HINT_GO = 'Click a place or a person – or walk with the arrow keys and press E next to them · the 🌀 portal at the bottom leads out to the map around this one · drag things to move them' +
      (flips ? ' · 🖥 after you act, the picture and the story are shown – 🗺 Map there (or the M key) brings you back' : '');
    const HINT_IN = 'Arrow keys walk, Shift goes faster, E uses what stands next to you or talks – or click furniture, people and the floor · the way out is the door at the bottom';
    const HINT_TOWN = 'Arrow keys walk, Shift goes faster, E opens doors, talks and uses things – or click · the south gate leads out';
    const HINT_TED = 'Editing: drag houses, trees and things · click a house to change it · the second menu paints streets · ✏️ Edit when done';
    const HINT_PLAN = 'Editing: drag furniture, doors, or the ■ marks of a chosen room · click a room to change it · ✏️ Edit when done';
    const HINT_EDIT = 'Editing: click a place to change or delete it · drag to move it';
    const say = (t) => { hint.textContent = t; hint.classList.toggle('warn', /^(⚠️|Can't|The NovelAI script|Your NovelAI script)/.test(String(t))); };
    // 📍 Tells the NovelAI script which place of the map you are at now: it remembers each place's background and reuses it
    // (fewer AI tokens). Older scripts do not know this request, so it is only sent to 3.24 and newer.
    const tellPlace = (name, desc) => {
      const cd = S.readCastData() || (S.lb && S.lb.castData) || null;
      const v = cd && cd.sv ? String(cd.sv).split('.').map(Number) : [0, 0];
      if (!(v[0] > 3 || (v[0] === 3 && v[1] >= 24)) || !name || /^(map \d+|town|region)$/i.test(String(name).trim())) return;
      view0.setTimeout(() => { if ((!S.mapUi || S.mapUi.el === el) && !busyAsking) S.sendCastRequest({ place: { name: String(name).slice(0, 70), d: String(desc || '').slice(0, 160) } }); }, 900); // after the turn itself went out (the map may have closed by then)
    };
    // After a turn was handed to NovelAI: if the story has not moved a few seconds later, say so instead of leaving you guessing.
    let reactCheck = 0;
    const expectReaction = () => {
      const before = S.storyText();
      const mine = ++reactCheck;
      view0.setTimeout(() => {
        const gone = !S.mapUi; // 🖥 one screen: the illustrator is shown now
        if (mine !== reactCheck || (gone ? !flips : S.mapUi.el !== el)) return;
        S.storyDirty = true;
        if (S.storyText() !== before || S.liveText) return;
        const warn = '⚠️ NovelAI did not react to that. Look at the NovelAI tab: the story must be open there, the script\'s 🎨 Illustration panel loaded, and no other generation running.';
        if (gone) tellViewer(warn); else say(warn);
      }, 9000);
    };
    // What follows a turn sent from the map: the map stays (own window, or the story beside it), or it makes way –
    // for the illustrator in 🖥 one screen, for the page otherwise.
    const afterAct = (msg) => {
      const open = !!S.mapUi && S.mapUi.el === el;
      if (open && !flips && (S.mapUi.win || storyOn)) { say(msg); draw(); return; }
      if (open) closeMap();
      if (flips) showIllustrator(msg); else tellViewer(msg);
    };
    const save = (m) => { setMap(m); draw(); };
    const view0 = win || (inVnWindow ? S.lb.win : window);

    // 🧱 Inside a building the map is one plan with walls and furniture (INT), larger than the board: `depth`, which holds everyone,
    // becomes the whole building and moves under the board as you walk. Places are still kept in %, now of the building.
    // The plan is made once and kept (rec.plan, see interior/model.js): a change touches only the room it is about. rec.fl = the floor you
    // are on, rec.seen = the chambers of a dungeon you have been in, q.fl = the floor someone is on.
    let B = null, bSig = '', bHour = '', roomNow = '', bView = { x: 0, y: 0 }, fast = false, useBox = null, nearThing = null, route = [], routeGoal = null;
    let bZoom = Number(S.GM_getValue('mapInZoom', 0)) || 0; // 0: by the size of the board
    const bLights = new Map(); // lamps you switched
    const bBase = d.createElement('canvas'), bBeams = d.createElement('canvas'), bOver = d.createElement('canvas'), bLight = d.createElement('canvas');
    bLight.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:4;pointer-events:none;mix-blend-mode:multiply';
    const bTools = d.createElement('div');
    bTools.className = 'nai-il-map-bt';
    const isPlan = (rec) => !!rec && rec.level === 'inside' && (rec.tiles || []).length > 0;
    const BUILT = /crypt|temple|ruin|castle|dungeon|prison|tower|sewer|catacomb|fort|tomb|cellar|labyrinth|vault/i;
    const planKind = (rec) => (rec.theme === 'in_cave' ? { dungeon: 1, dark: 1, built: BUILT.test(rec.name + ' ' + (rec.desc || '')) ? 1 : 0 } : {});
    const planDark = (rec) => !editing && !!rec && (rec.theme === 'in_cave' || !!dzLive(rec));
    let bFl = 0, bOf = new Map(), bDark = false, bTiles = []; // the floor shown, which room is on which, is it dark, the rooms as the plan takes them
    const bScale = () => bZoom || Math.max(1, Math.round((board.clientWidth / (INT.T * 20)) * 2) / 2);
    const bPx = (x, y) => [(x / 100) * B.W, (y / 100) * B.H], bPc = (x, y) => [(x / B.W) * 100, (y / B.H) * 100];
    const bHourNow = () => (alive && INT && /^(night|dusk|dawn)$/.test(mood.time) ? mood.time : 'day');
    const bRoom = () => { const [x, y] = bPx(pos.x, pos.y); const i = B.roomAt(x, y); return i < 0 ? null : B.plan.rooms[i]; };
    const bPlace = () => (B.town ? townSpot() : bRoom());
    const bFree = (x, y, skip) => { // the free spot nearest to a place, in the building's pixels
      if (!B.blocked(x, y, skip)) return [x, y];
      for (let r = 8; r < Math.max(B.W, B.H); r += 8) for (let a = 0; a < 16; a++) { const px = x + Math.cos(a * 0.3927) * r, py = y + Math.sin(a * 0.3927) * r; if (!B.blocked(px, py, skip)) return [px, py]; }
      return [B.plan.start[0] * INT.T, B.plan.start[1] * INT.T];
    };
    const bClear = (x0, y0, x1, y1) => { for (let k = 1; k <= 8; k++) if (B.blocked(x0 + ((x1 - x0) * k) / 8, y0 + ((y1 - y0) * k) / 8)) return false; return true; };
    // 🏗 What your business bought: a room joins the plan, anything else is a piece of furniture in the main room
    const FAC = [[/neon/i, 'neon'], [/\bsign|banner|poster/i, 'woodsign'], [/punching|dumm/i, 'dummy'], [/\bring\b|spar/i, 'ring'], [/weapon|rack/i, 'weapons'], [/cooler|fridge/i, 'cooler'], [/self.?checkout/i, 'checkout'], [/hot food|food counter|grill|snack/i, 'hotfood'], [/coffee|espresso/i, 'coffee'], [/\batm\b|cash machine/i, 'atm'], [/arcade|game machine/i, 'arcade'], [/vending/i, 'vending'], [/stage/i, 'stage'], [/fireplace/i, 'fireplace'], [/anvil/i, 'anvil'], [/bellows/i, 'bellows'], [/trough/i, 'trough'], [/board/i, 'notices'], [/window/i, 'window'], [/shel(f|ves)/i, 'goods'], [/rest corner|sofa/i, 'sofa'], [/tea corner/i, 'kotatsu'], [/corner|tables?\b/i, 'table'], [/camera/i, 'camera'], [/display/i, 'display']];
    const FAC_ROOM = /rooms?\b|hall\b|house\b|dorm|kitchen|\bbaths?\b|cellar|basement|attic|stable|archive|library|lounge|yard|garden|office|studio|workshop|sauna|theat(er|re)|court\b|quarters|wing\b/i;
    const facKind = (t, rec) => { const bz = S.bizGet?.(); if (!bz || !bz.at || bz.at.tile !== rec.ptile || !(bz.fac || []).some((f) => f.n === t.n) || FAC_ROOM.test(t.n)) return ''; const f = FAC.find(([re]) => re.test(t.n)); return f ? f[1] : INT.thingWords(t.n)[0] || 'display'; }; // (an idea of your own that nobody drew: a showcase with its name)
    const facPut = (rec, rooms, k, t) => { // into the largest room with space; when every room is full, the largest grows for it
      const F = rec.plan.fl[0], on = rooms.filter((x) => bOf.get(x.id) === 0), by = () => F.rooms.filter((r) => !r.hall).sort((a, b) => b.w * b.h - a.w * a.h), more = { tile: t.id, name: t.n, ...(FAC.some(([re]) => re.test(t.n)) || INT.thingWords(t.n).length ? {} : { act: 'Look at the ' + t.n.toLowerCase() }), ...(k === 'window' || k === 'goods' ? { act: k === 'window' ? 'Look at the shop window' : 'Look along the shelves' } : {}) };
      const go = () => by().some((r) => INT.fillRoom(F, on, rec.plan.style, r.id, rec.id + t.id, {}, [{ k, more }]));
      if (go()) return true;
      if (INT.KINDS[k].wall) for (const r of by()) for (const t of F.things.filter((q) => INT.inRoom(r, q) && INT.KINDS[q[0]].wall && !(q[3] && q[3].tile))) { const all = F.things; F.things = all.filter((q) => q !== t); if (go()) return true; F.things = all; } // (a picture or a window gives way to a sign)
      for (let n = 0; n < 6; n++) { if (go()) return true; const r = by()[0]; if (!r || !['e', 'w', 's', 'n'].some((side) => INT.moveWall(F, r.id, side, 2, on, rec.plan.style, rec.id).ok)) return false; }
      return false;
    };
    const bMove = (rec, f, d, old, F) => { // the floor grew or moved: everyone stays where they stood, in the building's pixels
      const w = Math.max(...F.rooms.map((r) => r.x + r.w)) + 1, h = Math.max(...F.rooms.map((r) => r.y + r.h)) + 2; F.size = [w, h];
      if (!old || (old[0] === w && old[1] === h && !d)) return; const [dx, dy] = d || [0, 0], m = (x, y) => [Math.round((((x / 100) * old[0] + dx) / w) * 1e4) / 100, Math.round((((y / 100) * old[1] + dy) / h) * 1e4) / 100];
      for (const q of rec.people || []) if ((q.fl || 0) === f && q.x >= 0) [q.x, q.y] = m(q.x, q.y);
      if ((rec.fl || 0) === f) { if (typeof rec.px === 'number') [rec.px, rec.py] = m(rec.px, rec.py); if (pos.map === rec.id) [pos.x, pos.y] = m(pos.x, pos.y); }
    };
    // everyone on this floor stands on free ground, in a room that suits them
    const bSettle = (rec) => {
      const plan = B.plan, rnd = S.seeded(rec.id + plan.rooms.length + ':' + bFl), all = (rec.people || []).filter((q) => (q.fl || 0) === bFl); let moved = false;
      const want = (q) => { if (q.rm) { const r = plan.rooms.filter((x) => x.id === q.rm); delete q.rm; if (r.length) return r; } const j = String(q.job || '').toLowerCase(); const k = /cook|baker|chef/.test(j) ? 'kitchen' : /clerk|merchant|trader|cashier|shop/.test(j) ? 'counter' : /bartender|waiter|innkeep|barista/.test(j) ? 'bar' : /guard|guest|visitor|messenger/.test(j) ? 'entry' : /student|teacher/.test(j) ? 'class' : /smith/.test(j) ? 'forge' : ''; const l = plan.rooms.filter((r) => r.k === k); return l.length ? l : plan.rooms.filter((r) => !/bath|cell|store/.test(r.k)); };
      for (const q of all) { let [x, y] = bPx(q.x, q.y); if (q.x >= 0 && !B.blocked(x, y)) continue; const l = want(q), r = l.length ? l[Math.floor(rnd() * l.length)] : plan.rooms[0];
        for (let k = 0; k < 60; k++) { x = (r.x + 0.5 + rnd() * (r.w - 1)) * INT.T; y = (r.y + 1 + rnd() * (r.h - 1.2)) * INT.T; if (!B.blocked(x, y) && !all.some((o) => o !== q && o.x >= 0 && Math.hypot(bPx(o.x, o.y)[0] - x, bPx(o.x, o.y)[1] - y) < 34)) break; }
        [x, y] = bFree(x, y); const c = bPc(x, y); q.x = Math.round(c[0] * 100) / 100; q.y = Math.round(c[1] * 100) / 100; moved = true; }
      return moved;
    };
    // 🏘 A town as one plan, like a building: a village with streets, houses as large as people need them, trees and lamps (village/*.js, rec.town).
    // Places keep their tiles; where they stand in the village is rec.town.at. The 3D view and the game window still draw the town their own way,
    // from the tiles – while one of them is on, the old drawing is used here too. TOWNS says which styles have their village.
    const isTown = (rec) => !!rec && rec.level === 'town' && !!INT.TOWNS[rec.theme] && (rec.tiles || []).length > 0 && !(S.map3d && S.map3d.on && S.map3d.on()) && !(S.godot && S.godot.state && S.godot.state().connected);
    let tKept = null, tTiles = [], tFx = 0; // the village as last built (so that coming out of a house is quick)
    const bNames = d.createElement('div'); bNames.className = 'nai-il-map-tnames';
    const bFx = d.createElement('canvas'); bFx.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:4;pointer-events:none;image-rendering:pixelated';
    const tStill = (() => { try { return view0.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
    const townDoor = (rec, id) => { const N = rec && rec.town, l = N && N.at && N.at[id]; if (!l) return null; const [x, y] = INT.frontOf(l); return { x: ((x + (l.open || l.o.door === undefined ? 0.5 : 1)) / N.w) * 100, y: ((y + 0.55) / N.h) * 100 }; };
    const townSet = (rec, st) => {
      const th = mapThemeOf(rec.theme), before = JSON.stringify(rec.town || 0), was = rec.town ? [rec.town.w, rec.town.h, rec.town.shift || 0] : null;
      tTiles = rec.tiles.map((t) => { const k = mapKindOf(t, 'town'), word = MAP_WORD_COLORS.find(([re]) => re.test(t.d || '')), z = t.sub ? st.list.find((x) => x.id === t.sub) : null; return { id: t.id, n: t.n, k, s: t.s || 'm', d: t.d || '', x: t.x, y: t.y, sub: z && (z.tiles || []).length ? 1 : 0, ...(word && /roof/i.test(t.d) ? { roof: word[1] } : word ? { wall: word[1] } : {}) }; });
      if (rec.town && (rec.town.th || 'japan') !== rec.theme) { const old = rec.town, kept = rec.townWas && (rec.townWas.th || 'japan') === rec.theme ? rec.townWas : null; rec.townWas = old; if (kept) { rec.town = kept; delete rec.px; delete rec.py; pos.map = ''; } else delete rec.town; } // (another style: another plan; the last one is kept, so that going back brings it back)
      if (!rec.town) { if (!rec.beforeTown) rec.beforeTown = { px: rec.px, py: rec.py }; delete rec.px; delete rec.py; rec.town = INT.makeTown(tTiles, rec.id, rec.theme); const at = townDoor(rec, rec.here); if (at) { rec.px = at.x; rec.py = at.y; } pos.map = ''; }
      else { INT.syncTown(rec.town, tTiles, rec.id); const N = rec.town; if (was[0] !== N.w) { const dx = (N.shift || 0) - was[2], m = (x) => ((((x / 100) * was[0] + dx) / N.w) * 100); for (const q of rec.people || []) q.x = m(q.x); if (typeof rec.px === 'number') rec.px = m(rec.px); if (pos.map === rec.id) pos.x = m(pos.x); } }
      const sig = JSON.stringify([rec.id, rec.theme, tTiles.map((t) => [t.id, t.n, t.d, t.sub]), rec.town]); let changed = JSON.stringify(rec.town) !== before;
      if (!B || sig !== bSig) {
        if (tKept && tKept.sig === sig) B = tKept.B; else { B = INT.buildVillage(INT.assembleTown(rec.town, tTiles)); B.W = B.plan.w * INT.T; B.H = B.plan.h * INT.T; B.bake = INT.bakeTown(B); tKept = { sig, B }; }
        bSig = sig; bHour = ''; route = []; useClose(); nearThing = null; bBase.width = B.W; bBase.height = B.H; bBase.getContext('2d').drawImage(B.bake, 0, 0);
      }
      bFl = 0; bOf = new Map(); bTiles = []; bDark = false;
      for (const q of rec.people || []) { const [x, y] = bPx(q.x, q.y); if (q.x >= 0 && !B.blocked(x, y)) continue; const a = q.x >= 0 ? [x, y] : [(0.15 + Math.random() * 0.6) * B.W, (rec.town.base[1] + 2.5) * INT.T], c = bPc(...bFree(a[0], a[1])); q.x = Math.round(c[0] * 100) / 100; q.y = Math.round(c[1] * 100) / 100; changed = true; }
      if (changed) S.GM_setValue('maps', st);
      board.classList.remove('look-tiles', 'look-picture'); board.classList.add('plan', 'town'); board.style.backgroundImage = ''; depth.style.setProperty('--man', (INT.T / B.W) * 100 + '%');
      const at = (c, x, y, z) => { c.className = 'up'; c.style.left = (x / B.W) * 100 + '%'; c.style.top = (y / B.H) * 100 + '%'; c.style.width = (c.width / B.W) * 100 + '%'; c.style.height = (c.height / B.H) * 100 + '%'; c.style.zIndex = z; };
      at(bBase, 0, 0, '0'); depth.appendChild(bBase);
      for (const t of B.things) if (!t.K.flat && !t.el) { const c = d.createElement('canvas'); c.width = t.cv.width; c.height = t.cv.height; c.getContext('2d').drawImage(t.cv, 0, 0); at(c, t.x, t.y, zOf((t.base / B.H) * 100)); c.dataset.k = t.k; t.el = c; } else if (t.el && t.el.ownerDocument !== d) { const c = d.createElement('canvas'); c.width = t.cv.width; c.height = t.cv.height; c.getContext('2d').drawImage(t.cv, 0, 0); at(c, t.x, t.y, zOf((t.base / B.H) * 100)); t.el = c; }
      bNames.textContent = ''; const bz = S.bizGet?.();
      for (const t of rec.tiles) { const l = rec.town.at[t.id]; if (!l) continue; const e = d.createElement('div'), z = dzOf(t.sub ? st.list.find((x) => x.id === t.sub) : null), mine = bz && bz.at && bz.at.tile === t.id && bz.at.map === rec.id; e.textContent = (z ? (z.cleared ? '✅ ' : z.quest && !z.quest.done ? '❗☠ ' : '☠ ') : '') + t.n + (mine ? ' ' + (S.bizKind?.(bz).icon || '') + (bz.rlv > 1 ? '★' + bz.rlv : '') : ''); if (mine) e.className = 'mine'; e.dataset.id = t.id; e.style.left = ((l.x + l.w / 2) / rec.town.w) * 100 + '%'; e.style.top = ((l.open ? l.y - l.d + 0.4 : l.y + 1 - INT.tallOf(l) * 0.98) / rec.town.h) * 100 + '%'; bNames.appendChild(e); }
      board.append(bFx, bLight, bNames, bEd, bTools); if (editing) { edBarFill(); stats.style.visibility = questBox.style.visibility = 'hidden'; } else edBar.remove(); if (hintBox) { hintBox.remove(); hintBox = null; }
      if (!tFx && !tStill) tFx = view0.setInterval(townFx, 90);
      bHour = ''; return true;
    };
    const townOff = () => { if (tFx) { view0.clearInterval(tFx); tFx = 0; } bNames.remove(); bFx.remove(); board.classList.remove('town'); };
    const townPaint = (Z, px, py) => { // after the camera: only what is in view is on the page; what hides you turns to glass
      const x0 = -bView.x / Z - 60, y0 = -bView.y / Z - 60, x1 = x0 + board.clientWidth / Z + 120, y1 = y0 + board.clientHeight / Z + 120;
      for (const t of B.things) { if (!t.el) continue; const on = t.x < x1 && t.x + t.cv.width > x0 && t.y < y1 && t.base > y0; if (on !== t.el.isConnected) { if (on) depth.appendChild(t.el); else t.el.remove(); }
        const f = on && !editing && !!t.tall && py < t.base && px > t.x + 4 && px < t.x + t.cv.width - 4 && py - 14 > t.y; if (f !== !!t.faded) { t.faded = f; t.el.classList.toggle('glass', f); } }
      bNames.style.width = depth.style.width; bNames.style.height = depth.style.height; bNames.style.transform = depth.style.transform;
      const hour = editing ? 'day' : bHourNow(); bHour = hour; INT.paintTown(bLight, B, -bView.x / Z, -bView.y / Z, hour, alive && !editing ? mood.sky : 'clear');
    };
    const petals = [];
    const townFx = () => { // glints on the water, falling water, petals
      if (!B || !B.town || !S.mapUi || S.mapUi.el !== el || !board.clientWidth) { if (!S.mapUi || S.mapUi.el !== el) townOff(); return; } if (d.hidden) return;
      const Z = bScale(), w = Math.ceil(board.clientWidth / Z), h = Math.ceil(board.clientHeight / Z); if (bFx.width !== w || bFx.height !== h) { bFx.width = w; bFx.height = h; } const g = bFx.getContext('2d'); g.clearRect(0, 0, w, h); if (!editing) INT.waterFx(g, B, -bView.x / Z, -bView.y / Z, w, h, Date.now());
    };
    // going in: straight through the door. The story hears of the place with the first thing you do inside
    const enterPlace = (id) => {
      const st = mapStore(), rec = mapRec(st), t = rec && (rec.tiles || []).find((x) => x.id === id); if (!t) return; const at = townDoor(rec, id); rec.here = id; if (at) { rec.px = at.x; rec.py = at.y; } S.GM_setValue('maps', st); held.clear(); route = []; routeGoal = null;
      const problem = mapZoomIn(id); selected = ''; editor.style.display = 'none'; if (problem) { say(problem); return; } roomNow = ''; S.toldRoom = ''; draw(); const z = dzOf(mapRec(mapStore())); if (!z) say(theOf(t.n) + '. ' + (B ? HINT_IN : ''));
    };
    const theOf = (n) => (/['’]s\b|^the /i.test(n) ? n : 'The ' + n);
    const townSpot = () => { // where you are, in words: on a ground that has a name, or near a place
      const [px, py] = bPx(pos.x, pos.y), i = B.roomAt(px, py); if (i >= 0) return B.plan.rooms[i]; const rec = mapRec(mapStore()); let best = null, bd = 9 * INT.T; for (const t of rec.tiles) { const at = townDoor(rec, t.id); if (!at) continue; const q = bPx(at.x, at.y), dist = Math.hypot(q[0] - px, q[1] - py); if (dist < bd) { bd = dist; best = t; } } return best ? { n: best.n, in: 'near ' + INT.theName(best.n), d: '', far: 1 } : null; };
    // ✏️ The editor outside: houses, trees and street furniture are dragged; ground is painted
    let tBrush = ''; 
    const styleNow = () => { const r = mapRec(mapStore()); return (r && r.town && r.town.th) || 'japan'; };
    const townDo = (f, text) => { savePlayer(); edKeep(); const st = mapStore(), rec = mapRec(st), why = f(rec.town, rec); if (why) { edPast.pop(); edPaint(); say('✋ ' + why); return false; } S.GM_setValue('maps', st); draw(); say(text); return true; };
    const srcAt = (N, s) => { const l = INT.lots(N); return s.lot !== undefined ? l[s.lot] : N.props[s.prop]; }; // what is chosen, found again in the newest copy
    const tPick = (x, y) => { const rec = mapRec(mapStore()), N = rec.town, l = B.things.filter((t) => t.src && x >= t.x && x < t.x + t.cv.width && y >= t.y && y < t.y + t.cv.height && !(t.k === 'house' && y < t.base - t.cv.height + 10)).sort((a, b) => b.base - a.base || (a.K.flat ? 1 : 0) - (b.K.flat ? 1 : 0)); for (const t of l) { const s = JSON.stringify(t.src), i = INT.lots(N).findIndex((q) => JSON.stringify(q) === s); if (i >= 0) return { lot: i, t }; const j = N.props.findIndex((q) => JSON.stringify(q) === s); if (j >= 0 && N.props[j][4] !== '#') { const o = N.props[j][4]; if (o && o !== '#' && N.props[j][0] === 'signpost') continue; return { prop: j, t }; } } const a = Object.values(N.at).find((q) => q.open && x >= q.x * INT.T && x < (q.x + q.w) * INT.T && y >= (q.y - q.d + 1) * INT.T && y < (q.y + 1) * INT.T); return a ? { lot: INT.lots(N).indexOf(a), t: null } : null; };
    const townDown = (e) => {
      const [x, y] = edAt(e), base = { x0: e.clientX, y0: e.clientY, x, y, moved: false, town: 1 }; try { board.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
      if (tBrush) { savePlayer(); edKeep(); const st = mapStore(); edDrag = { ...base, kind: 'brush', st, N: mapRec(st).town, n: 0, cells: [] }; townMove(e); return; }
      const p = tPick(x, y); if (p) { const N = JSON.parse(JSON.stringify(mapRec(mapStore()).town)), q = srcAt(N, p), lot = p.lot !== undefined; edDrag = { ...base, kind: 'town', p, N, q, lot, bx: lot ? q.x : q[1], by: lot ? q.y : q[2], cx: lot ? q.x : q[1], cy: lot ? q.y : q[2], ok: true }; } else edDrag = { ...base, kind: 'floor', pan: { ...bPan } };
    };
    const townMove = (e) => {
      const g = edDrag, T = INT.T, [x, y] = edAt(e); if (g.kind === 'brush') { const cx = Math.floor(x / T), cy = Math.floor(y / T); for (const [i, j] of 'rpk'.includes(tBrush || '-') ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]]) if (INT.paintTownCell(g.N, tBrush, cx + i, cy + j)) { g.n++; g.cells.push([cx + i, cy + j]); } edPaint(); return; }
      if (!g.moved && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < 6) return; g.moved = true; if (g.kind === 'floor') { bPan.x = g.pan.x + e.clientX - g.x0; bPan.y = g.pan.y + e.clientY - g.y0; planPaint(); return; }
      const cx = g.bx + Math.round((x - g.x) / T), cy = g.by + Math.round((y - g.y) / T); if (cx !== g.cx || cy !== g.cy) { g.cx = cx; g.cy = cy; g.ok = g.lot ? !INT.lotFree(g.N, g.q, cx, cy, { me: g.q }) : !INT.propFree(g.N, g.q[0], cx, cy, g.q); } edPaint();
    };
    const townUp = (e) => {
      const g = edDrag; edDrag = null; if (!g || !B) return; if (g.kind === 'brush') { if (!g.n) { edPast.pop(); edPaint(); return; } if (!INT.townSound(g.N)) { edPast.pop(); edPaint(); say('✋ Somebody could no longer reach a door.'); return; } S.GM_setValue('maps', g.st); draw(); return; }
      if (e.type === 'pointercancel') { edPaint(); return; } if (g.kind === 'floor') { if (!g.moved) { edSel = null; editor.style.display = 'none'; edBarFill(); edPaint(); } return; }
      if (g.moved && (g.cx !== g.bx || g.cy !== g.by)) { edSel = null; townDo((N, rec) => { const q = srcAt(N, g.p), why = g.lot ? INT.moveLot(N, q, g.cx, g.cy) : INT.moveProp(N, q, g.cx, g.cy); if (why) return why; const t = g.lot && g.q.id && rec.tiles.find((z) => z.id === g.q.id); if (t) { t.x = Math.round(Math.max(1, Math.min(88, ((g.cx + g.q.w / 2) / N.w) * 100 - 7)) * 10) / 10; t.y = Math.round(Math.max(2, Math.min(84, (g.cy / N.h) * 100 - 9)) * 10) / 10; } return ''; }, '✏️ Moved.'); edBarFill(); return; }
      edSel = { town: g.p.lot !== undefined ? { lot: g.p.lot } : { prop: g.p.prop } }; const id = g.lot && g.q.id; if (id) openEditor(id); else editor.style.display = 'none'; edBarFill(); edPaint();
    };
    const townEdPaint = (g, X, Y, box) => {
      const rec = mapRec(mapStore()), T = INT.T, Z = bScale(), s = edSel && edSel.town && srcAt(rec.town, edSel.town); if (s) { if (Array.isArray(s)) { const [w] = INT.sizeOf(s[0]); box(s[1], s[2], w, 1, '#ffe282', 'rgba(255,226,130,.25)', [5, 4]); } else box(s.x, s.y - s.d + 1, s.w, s.d, '#ffe282', 'rgba(255,226,130,.14)', [7, 5]); }
      const q = edDrag; if (q && q.kind === 'brush') for (const [x, y] of q.cells) box(x, y, 1, 1, 'rgba(255,255,255,.5)', { r: 'rgba(205,178,132,.85)', p: 'rgba(170,166,158,.85)', g: 'rgba(100,158,70,.85)', w: 'rgba(58,130,172,.85)', f: 'rgba(126,90,58,.85)' }[tBrush]);
      if (q && q.kind === 'town' && q.moved) { const c = q.ok ? '#7dff9a' : '#ff6a5a', fill = q.ok ? 'rgba(125,255,154,.25)' : 'rgba(255,106,90,.35)', dx = q.cx - q.bx, dy = q.cy - q.by, t = q.p.t; if (t) { g.globalAlpha = 0.85; g.imageSmoothingEnabled = false; g.drawImage(t.cv, (t.x + dx * T) * Z + bView.x, (t.y + dy * T) * Z + bView.y, t.cv.width * Z, t.cv.height * Z); g.globalAlpha = 1; } if (q.lot) box(q.cx, q.cy - q.q.d + 1, q.q.w, q.q.d, c, fill); else { const [w, h] = INT.sizeOf(q.q[0]); box(q.cx, q.cy - h + 1, w, h, c, fill); } }
    };
    const townBar = (stop) => {
      const sel = (list, tip, f, v) => { const s = stop(d.createElement('select')); s.title = tip; list.forEach(([k, n], i) => { const o = d.createElement('option'); o.value = k; o.textContent = n; s.appendChild(o); }); if (v !== undefined) s.value = v; s.addEventListener('change', () => f(s)); edBar.append(s); return s; };
      const PLANT = INT.plantList(styleNow()); sel([['', '＋ Put…']].concat(PLANT.map((p, i) => [i, p[1]])), 'Puts something next to you or in the middle of what you see; then drag it where you want it', (s) => { const p = PLANT[s.value]; s.value = ''; if (!p) return; const Z = bScale(), T = INT.T, mx = Math.floor((board.clientWidth / 2 - bView.x) / Z / T), my = Math.floor((board.clientHeight / 2 - bView.y) / Z / T);
        townDo((N) => { let why = 'There is no space for it in view.'; for (let r = 0; r < 12; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const x = mx + i, y = my + j; if (p[0] === 'house') { const l = { x, y, w: 5, d: 4, o: INT.lotFor({ id: 'h' + Date.now(), n: '', k: 'house', s: 's' }, styleNow()).o }; if (INT.lotFree(N, l, x, y)) continue; N.fill.push(l); const w2 = INT.moveLot(N, l, x, y); if (!w2) return ''; N.fill.pop(); continue; } if ((N.rows[y] || '')[x] !== 'g' && /^tree|dead|pine|plane|palm|cactus|bush|flowers|rock/.test(p[0])) continue; why = INT.addProp(N, p[0], x, y, Math.floor(Math.random() * 12), p[2]); if (!why) return ''; } return why; }, '＋ ' + p[1] + '. Drag it where you want it.'); edBarFill(); });
      sel(INT.groundList(styleNow()), 'What dragging does: move things, or paint the ground', (s) => { tBrush = s.value; edSel = null; editor.style.display = 'none'; say(tBrush ? '🖌 Drag over the ground to paint it. Houses, cliffs and bridges stay.' : HINT_TED); edPaint(); }, tBrush);
      const q = edSel && edSel.town; if (q && (q.prop !== undefined || !srcAt(mapRec(mapStore()).town, q).id)) edBar.append(stop(mk('🗑 Take it out', 'Takes what you chose off the map', () => { edSel = null; townDo((N) => { const x = srcAt(N, q); if (Array.isArray(x)) N.props.splice(q.prop, 1); else N.fill.splice(N.fill.indexOf(x), 1); return ''; }, '🗑 Taken out.'); edBarFill(); edPaint(); })));
      edBar.append(stop(mk('↩ Undo', 'Takes back the last change', () => { edBack(); edBarFill(); }))); board.append(edBar);
    };
    // Which building is shown; made anew when its rooms change. Returns whether the map is a plan now.
    const planSet = () => {
      const st = mapStore(), rec = mapRec(st);
      if (isTown(rec)) return townSet(rec, st); if (B && B.town) { B = null; bSig = ''; route = []; useClose(); } townOff();
      if (!isPlan(rec)) { if (B) { B = null; bSig = ''; route = []; useClose(); } board.classList.remove('plan'); bTools.remove(); bLight.remove(); return false; }
      const things = [], rooms = rec.tiles.filter((t, i, l) => { const k = l.length > 1 && facKind(t, rec); if (k) { things.push([k, t]); return false; } return !(/\b(sign|signboard|poster|banner|flag)\b/i.test(t.n) && !t.k && l.length > 1); }).map((t) => ({ id: t.id, n: t.n, k: MAP_ROOM_NAMES[t.k] ? t.k : mapKindOf(t, 'inside'), s: t.s || 'm', d: t.d || '', f: t.f || [], to: t.to || '', ...(Number.isInteger(t.fl) ? { fl: t.fl } : {}) }));
      if (!rooms.length) { B = null; return false; }
      const before = JSON.stringify(rec.plan || 0), sizes = {}; if (rec.plan && rec.plan.fl) for (const f of Object.keys(rec.plan.fl)) sizes[f] = rec.plan.fl[f].size;
      const made = INT.syncPlan(rec.plan, rooms, rec.theme, rec.id, planKind(rec)); rec.plan = made.plan; bOf = made.of;
      for (const F of Object.values(rec.plan.fl)) F.things = F.things.filter((t) => !(t[3] && t[3].tile && !things.some(([, x]) => x.id === t[3].tile)));
      things.sort((a, b) => (INT.KINDS[a[0]].wall ? 1 : 0) - (INT.KINDS[b[0]].wall ? 1 : 0)); // (what hangs on the walls comes last)
      for (let n = 0; n < 4; n++) { const miss = things.filter(([k, t]) => !Object.values(rec.plan.fl).some((F) => F.things.some((x) => x[3] && x[3].tile === t.id && x[0] === k))); if (!miss.length) break; for (const [k, t] of miss) { for (const F of Object.values(rec.plan.fl)) F.things = F.things.filter((x) => !(x[3] && x[3].tile === t.id)); facPut(rec, rooms, k, t); } } // (again, should one have had to make way for another)
      for (const [f, F] of Object.entries(rec.plan.fl)) { const q = INT.normalise(F); if (q[0] || q[1]) { const m = made.moved[f] || [0, 0]; made.moved[f] = [m[0] + q[0], m[1] + q[1]]; } }
      for (const f of Object.keys(rec.plan.fl)) bMove(rec, +f, made.moved[f], sizes[f], rec.plan.fl[f]);
      for (const q of rec.people || []) { if (q.fl === undefined) q.fl = B && bSig.indexOf('["' + rec.id + '"') === 0 ? bFl : 0; if (!rec.plan.fl[q.fl]) { q.fl = 0; q.x = -1; } }
      if (!rec.plan.fl[rec.fl || 0]) { rec.fl = 0; delete rec.px; pos.map = ''; }
      bFl = rec.fl || 0; bTiles = rooms.filter((t) => bOf.get(t.id) === bFl); bDark = planDark(rec);
      let changed = JSON.stringify(rec.plan) !== before;
      const sig = JSON.stringify([rec.id, rec.theme, bFl, bTiles, rec.plan.fl[bFl]]);
      if (sig !== bSig) {
        const plan = INT.assemble(rec.plan.fl[bFl], bTiles, rec.plan.style, planKind(rec));
        B = INT.buildInterior(plan); B.W = plan.w * INT.T; B.H = plan.h * INT.T; bSig = sig; bHour = ''; route = []; useClose();
        for (const [to, from] of [[bBase, B.cv], [bOver, B.over]]) { to.width = B.W; to.height = B.H; to.getContext('2d').drawImage(from, 0, 0); }
        bBeams.width = B.W; bBeams.height = B.H;
        B.things.forEach((t, i) => { t.src = rec.plan.fl[bFl].things[i]; t.on = bLights.get(rec.id + ':' + t.k + ':' + t.x + ':' + t.y) !== false; });
        if (!rec.before) { // the first time: what the old drawing kept is put aside, and you come in by the door
          rec.before = { px: rec.px, py: rec.py, people: (rec.people || []).map((q) => ({ id: q.id, x: q.x, y: q.y })) };
          delete rec.px; delete rec.py; pos.map = '';
          for (const q of rec.people || []) q.x = -1;
        }
        changed = true;
      }
      if (bSettle(rec)) changed = true;
      if (changed) S.GM_setValue('maps', st);
      board.classList.remove('look-tiles', 'look-picture'); board.classList.add('plan'); board.style.backgroundImage = '';
      depth.style.setProperty('--man', (INT.T / B.W) * 100 + '%');
      const at = (c, x, y, z, w, h) => { c.className = 'up'; c.style.left = (x / B.W) * 100 + '%'; c.style.top = (y / B.H) * 100 + '%'; c.style.width = ((w || c.width) / B.W) * 100 + '%'; c.style.height = ((h || c.height) / B.H) * 100 + '%'; c.style.zIndex = z; depth.appendChild(c); };
      at(bBase, 0, 0, '0');
      for (const t of B.things) { if (t.cv.ownerDocument !== d) { const c = d.createElement('canvas'); c.width = t.cv.width; c.height = t.cv.height; c.getContext('2d').drawImage(t.cv, 0, 0); t.cv = c; }
        at(t.cv, t.x, t.y, t.K.flat ? '1' : t.K.wall ? '2' : zOf((t.base / B.H) * 100)); t.cv.dataset.k = t.k; }
      at(bBeams, 0, 0, '3'); bBeams.style.mixBlendMode = 'screen';
      at(bOver, 0, 0, '2000');
      board.append(bLight, bEd, bTools); if (editing) { edBarFill(); stats.style.visibility = questBox.style.visibility = 'hidden'; } else edBar.remove(); if (hintBox) { if (hintBox._rec === rec.id) board.append(hintBox); else hintBox = null; }
      bHour = '';
      return true;
    };
    const bSeen = () => { const rec = mapRec(mapStore()), l = ((rec && rec.seen) || {})[bFl] || []; return new Set(B.plan.rooms.map((r, i) => (l.includes(r.id) ? i : -1)).filter((i) => i >= 0)); };
    const bPan = { x: 0, y: 0 };
    const planPaint = () => { // the camera: you in the middle, as far as the building goes
      if (!B || !board.clientWidth) return;
      const Z = bScale(), vw = board.clientWidth, vh = board.clientHeight, w = B.W * Z, h = B.H * Z, [px, py] = bPx(pos.x, pos.y), m = B.town ? 0 : 40;
      const c = (p, v, all) => (all + m <= v ? (v - all) / 2 : Math.max(v - all - m, Math.min(m, v / 2 - p)));
      if (!editing) bPan.x = bPan.y = 0; bView = { x: Math.round(c(px * Z - bPan.x, vw, w)), y: Math.round(c((py - 16) * Z - bPan.y, vh, h)) };
      depth.style.inset = 'auto'; depth.style.left = '0'; depth.style.top = '0'; depth.style.width = w + 'px'; depth.style.height = h + 'px'; depth.style.transform = 'translate(' + bView.x + 'px,' + bView.y + 'px)';
      if (B.town) { const lw = Math.ceil(vw / Z), lh = Math.ceil(vh / Z); if (bLight.width !== lw || bLight.height !== lh) { bLight.width = lw; bLight.height = lh; } townPaint(Z, px, py); edPaint(); return; }
      const hour = bDark ? 'dark' : editing ? 'day' : bHourNow();
      if (hour !== bHour) { bHour = hour; for (const t of B.things) if (t.K.win) INT.paintWindow(t, bDark ? 'night' : hour); INT.paintBeams(bBeams, B, bDark ? 'night' : hour); }
      const lw = Math.ceil(vw / Z), lh = Math.ceil(vh / Z); if (bLight.width !== lw || bLight.height !== lh) { bLight.width = lw; bLight.height = lh; }
      INT.paintLight(bLight, B, -bView.x / Z, -bView.y / Z, hour, bDark ? { seen: bSeen(), me: [px, py] } : null);
      edPaint();
    };
    const bToView = (x, y) => { const Z = bScale(), [px, py] = bPx(x, y); return { x: ((px * Z + bView.x) / board.clientWidth) * 100, y: ((py * Z + bView.y) / board.clientHeight) * 100 }; }; // % of the building → % of the board
    const exitAt = () => { if (!B.plan.exit) { const c = bPc(B.plan.start[0] * INT.T, B.plan.start[1] * INT.T); return { x: c[0], y: c[1] }; } const [x, y, w] = B.plan.exit; const c = bPc((x + w / 2) * INT.T, (y + 0.3) * INT.T); return { x: c[0], y: c[1] }; };
    const planNear = () => { // what is next to you: someone, the way out, or a piece of furniture – rather what you look at
      const [px, py] = bPx(pos.x, pos.y), f = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[player._dir || 'up'];
      let who = null, whoD = 40, best = null, bd = 99;
      for (const q of peopleNow) { if (q.temp) continue; const at = wander.get(q.id) || q, [x, y] = bPx(at.x, at.y), dist = Math.hypot(x - px, y - py); if (dist < whoD) { whoD = dist; who = q; } }
      const e = bPx(exitAt().x, exitAt().y), atExit = !who && !!B.plan.exit && Math.abs(e[0] - px) < (B.plan.exit[2] * INT.T) / 2 + 10 && py > e[1] - 30;
      if (!who && !atExit) for (const t of B.things) { if (!t.act || editing || Math.abs(t.zone.y - py) > 160) continue; const z = t.zone, qx = Math.max(z.x, Math.min(z.x + z.w, px)), qy = Math.max(z.y, Math.min(z.y + z.h, py - 3)), dx = qx - px, dy = qy - py + 3, dist = Math.hypot(dx, dy), ahead = dist && (dx * f[0] + dy * f[1]) / dist > 0.8; if (dist < (ahead ? 40 : 27) && dist - (ahead ? 40 : 0) < bd) { bd = dist - (ahead ? 40 : 0); best = t; } }
      if (nearThing !== best) { const on = (t, v) => { const c = t && (t.el || t.cv); if (c && c.classList) c.classList.toggle('near', v); }; on(nearThing, false); nearThing = best; on(best, true); }
      if (who && (!nearNpc || nearNpc.id !== who.id)) greet(who);
      nearNpc = who; nearPortal = atExit; nearTile = null;
      for (const el2 of depth.querySelectorAll('.nai-il-map-npc')) el2.classList.toggle('near', !!who && el2.dataset.id === who.id);
      if (bDark) { const sn = bSeen(), here = B.roomAt(px, py); if (here >= 0 && !sn.has(here)) { const st = mapStore(), x = mapRec(st); x.seen = x.seen || {}; (x.seen[bFl] = x.seen[bFl] || []).push(B.plan.rooms[here].id); S.GM_setValue('maps', st); sn.add(here); planPaint(); }
        for (const q of peopleNow) { const el2 = [...depth.querySelectorAll('.nai-il-map-npc')].find((x) => x.dataset.id === q.id); if (!el2) continue; const at = wander.get(q.id) || q, [x, y] = bPx(at.x, at.y), i = B.roomAt(x, y); el2.style.visibility = (i >= 0 && sn.has(i)) || Math.hypot(x - px, y - py) < 110 ? '' : 'hidden'; } }
      const label = editing || useBox ? '' : who ? 'Talk to ' + who.n : atExit ? leaveText() : best ? best.act : '';
      enter.style.display = label ? '' : 'none'; if (label) { enter.textContent = 'E · ' + label; const v = bToView(pos.x, pos.y); const side = Math.min(48, (95 / board.clientWidth) * 100); enter.style.left = Math.max(side, Math.min(100 - side, v.x)) + '%'; enter.style.top = Math.max(9, v.y - ((56 * bScale()) / board.clientHeight) * 100) + '%'; }
      const r = bRoom();
      if (r && r.n !== roomNow) { roomNow = r.n; const rec = mapRec(mapStore()); if (r.id && rec && rec.here !== r.id) { const st = mapStore(), x = mapRec(st); x.here = r.id; S.GM_setValue('maps', st); } roomName(r.n); }
    };
    let roomTimer = 0;
    const roomEl = d.createElement('div'); roomEl.className = 'nai-il-map-room';
    const roomName = (n) => { roomEl.textContent = n; board.appendChild(roomEl); roomEl.classList.add('on'); view0.clearTimeout(roomTimer); roomTimer = view0.setTimeout(() => roomEl.classList.remove('on'), 1500); };
    // walking inside: smooth, in the building's pixels; round door posts by itself
    let bFrame = 0, bLast = 0, bFar = 0, bSaved = 0;
    const planWalk = (now) => {
      bFrame = 0; if (!B || !S.mapUi || S.mapUi.el !== el) { bLast = 0; return; }
      const dt = Math.min(0.05, bLast ? (now - bLast) / 1000 : 0.016); bLast = now;
      const v = (fast ? 215 : 118) * dt; let [x, y] = bPx(pos.x, pos.y), dx = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0), dy = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0), going = true;
      if (useBox) { dx = dy = 0; route = []; }
      if (dx || dy) { route = []; routeGoal = null; const q = dx && dy ? 0.7071 : 1; dx *= v * q; dy *= v * q; const x0 = x, y0 = y, stuck = B.blocked(x, y);
        const free = (a, b) => !B.blocked(a, b) || (stuck && a > 0 && b > 0 && a < B.W && b < B.H);
        if (dx && free(x + dx, y)) x += dx; else if (dx && !dy) { for (const o of [4, -4, 8, -8, 12, -12]) if (free(x + dx, y + o) && free(x, y + Math.sign(o) * v)) { y += Math.sign(o) * v; break; } }
        if (dy && free(x, y + dy)) y += dy; else if (dy && !dx) { for (const o of [4, -4, 8, -8, 12, -12]) if (free(x + o, y + dy) && free(x + Math.sign(o) * v, y)) { x += Math.sign(o) * v; break; } }
        player._dir = facing(dx, dy); if (x !== x0 || y !== y0) { bFar += Math.hypot(x - x0, y - y0); player._walkAt = Date.now(); } }
      else if (route.length) { const p = route[0], dist = Math.hypot(p.x - x, p.y - y); player._walkAt = Date.now(); if (dist <= v) { x = p.x; y = p.y; route.shift(); } else { player._dir = facing(p.x - x, p.y - y); x += ((p.x - x) / dist) * v; y += ((p.y - y) / dist) * v; } bFar += v;
        if (!route.length && routeGoal) { const o = routeGoal; routeGoal = null; const z = o.zone; if (z) player._dir = facing(z.x + z.w / 2 - x, z.y + z.h / 2 - y); [pos.x, pos.y] = bPc(x, y); planNear(); if (nearThing && nearThing.act === o.act) { const was = B; useOpen(nearThing); if (B !== was) { bLast = 0; return; } } } }
      else going = false;
      [pos.x, pos.y] = bPc(x, y);
      player.style.left = pos.x + '%'; player.style.top = pos.y + '%'; player.style.zIndex = zOf(pos.y);
      planPaint(); planNear(); dzAmbush(); if (!B) { bLast = 0; return; }
      if (going) { bFrame = view0.requestAnimationFrame(planWalk); if (now - bSaved > 2500) { bSaved = now; savePlayer(); } } else { bLast = 0; savePlayer(); }
    };
    const planGo = () => { if (!bFrame) bFrame = view0.requestAnimationFrame(planWalk); };
    const planClick = (e) => { // a click: on furniture – walk there and use it; on the floor – walk there, round what stands in the way
      const Z = bScale(), r = board.getBoundingClientRect(), x = (e.clientX - r.left - bView.x) / Z, y = (e.clientY - r.top - bView.y) / Z;
      if (useBox) { useClose(); return; }
      if (editing) return; // (the editor has its own hands: edDown)
      if (deleting && B.town) { const p = tPick(x, y), l = p && p.lot !== undefined && srcAt(mapRec(mapStore()).town, p), t = l && l.id && getMap().tiles.find((q) => q.id === l.id); if (t) askRemove(t); return; }
      if (deleting) { const k = B.plan.rooms.find((q) => x >= q.x * INT.T && x < (q.x + q.w) * INT.T && y >= (q.y - 2) * INT.T && y < (q.y + q.h) * INT.T); const t = k && getMap().tiles.find((q) => q.id === k.id); if (t) askRemove(t); return; }
      const me = bPx(pos.x, pos.y), t = B.things.filter((q) => q.act && x >= q.x && x < q.x + q.cv.width && y >= q.y && y < q.y + q.cv.height).sort((a, b) => b.base - a.base)[0];
      routeGoal = t || null;
      if (t && nearThing === t) { routeGoal = null; useOpen(t); return; }
      let to = [x, y];
      if (t) { const z = t.zone, l = [[z.x + z.w / 2, z.y + z.h + 12], [z.x - 14, z.y + z.h], [z.x + z.w + 14, z.y + z.h], [z.x + z.w / 2, z.y - 8]].filter(([a, b]) => !B.blocked(a, b)); to = l[0] || to; }
      route = B.path(me[0], me[1], to[0], to[1]); planGo();
    };
    // E at a piece of furniture: what it is for, ready to send – or your own words
    const useClose = () => { if (useBox) { useBox.remove(); useBox = null; } };
    const goFloor = (to) => { // silent: which floor you are on goes to the story with what you do there
      const from = bFl, st = mapStore(), rec = mapRec(st); if (!rec || !rec.plan.fl[to]) return; rec.fl = to; delete rec.px; delete rec.py; S.GM_setValue('maps', st); pos.map = ''; roomNow = ''; held.clear(); route = []; edSel = null; dzCalm = Math.max(dzCalm, Date.now() + 2500); draw();
      const t = B && B.things.find((x) => x.to === from); if (t) { [pos.x, pos.y] = bPc(...bFree(t.zone.x + t.zone.w / 2, t.zone.y + t.zone.h + 14)); player._dir = 'down'; placePlayer(); drawPeople(); depth.appendChild(player); planPaint(); findNear(); savePlayer(); }
    };
    const openLoot = (t) => { // 🎁 the old chest of a dungeon: once, and the story hears nothing of it
      const st = mapStore(), rec = mapRec(st), z = dzOf(rec), x = rec.plan.fl[bFl].things.find((q) => q[3] && q[3].loot && q[1] * INT.T === t.x); if (!x) return; x[3] = { name: 'Empty chest', act: 'Look into the empty chest' }; S.GM_setValue('maps', st);
      const coins = (CHEST.min + CHEST.step * Math.floor(Math.random() * CHEST.steps)) * (1 + ((z && z.lv) || 1)), v = rpgGet(); rpgSet({ ...v, money: v.money + coins }); draw(); say('🎁 You open the old chest: ' + coins + ' money!');
    };
    const useOpen = (t) => {
      if (B.town && t.tile) { const q = getMap().tiles.find((x) => x.id === t.tile); if (q && (t.k !== 'signpost' || tTiles.some((x) => x.id === q.id && x.sub))) { enterPlace(t.tile); return; } }
      if (t.to !== undefined) { goFloor(t.to); return; }
      if (t.loot) { openLoot(t); return; }
      useClose(); closeCard(); held.clear(); route = [];
      const room = bPlace(), b = useBox = d.createElement('div'); b.className = 'nai-il-map-use'; b._t = t;
      for (const ev of ['click', 'pointerdown', 'pointerup']) b.addEventListener(ev, (e) => e.stopPropagation());
      const h = d.createElement('b'); h.textContent = t.name || 'Use';
      const go = mk('E   ' + t.act, 'Sends this as your turn. Press E again to choose it', () => useSend('')); go.className = 'go';
      const row = d.createElement('div'); row.className = 'row';
      const inp = d.createElement('input'); inp.type = 'text'; inp.placeholder = 'or write what you do' + (room ? ' ' + room.in : '') + '…'; inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); useSend(inp.value); } });
      b._inp = inp; row.append(inp, mk('Send', 'Sends your own words as your turn', () => useSend(inp.value)), mk('✕', 'Never mind', () => { useClose(); planNear(); }));
      b.append(h, go, row); board.appendChild(b); enter.style.display = 'none';
    };
    const useSend = (own) => {
      const t = useBox && useBox._t; if (!t) return; own = String(own || '').trim().replace(/^(>|you |i )\s*/i, '');
      if (!own && /lamp on or off/.test(t.act)) { t.on = !t.on; bLights.set(mapMeta().id + ':' + t.k + ':' + t.x + ':' + t.y, t.on); useClose(); planPaint(); planNear(); return; } // (a switch is no scene)
      const meta = mapMeta(), room = bPlace(), story = S.vnInputMode() === 'storyteller', where = room ? room.in + (meta.name && !B.town ? ' of ' + (/['’]s\b|^the /i.test(meta.name) ? meta.name : 'the ' + meta.name) : '') : '';
      const act = own || t.act[0].toLowerCase() + t.act.slice(1), key = meta.id + ':' + (room ? room.n : ''), fresh = key !== S.toldRoom, plain = act.replace(/[.]$/, '') + (fresh && room && !act.toLowerCase().includes(room.in) ? ' (' + room.in + ')' : '');
      const text = story ? 'You ' + plain + '.' : plain, ctl = S.findTurnControls(S.liveViewer()), kind = story && ctl && ctl.buttons.write ? 'write' : 'do';
      const ok = own ? S.sendTurn(S.liveViewer(), text, kind) : sendLively(text, kind, { event: act + (where ? ', ' + where : ''), about: room && room.d ? room.n + ': ' + room.d : '' });
      if (!ok) { say('Can\'t find the ✍️ Your turn box – update the NovelAI script and keep its 🎨 Illustration panel open.'); return; }
      useClose(); expectReaction(); if (fresh && room) tellPlace((meta.name ? meta.name + ' – ' : '') + room.n, room.d); S.toldRoom = key; savePlayer();
      afterAct('✍️ ' + act[0].toUpperCase() + act.slice(1) + '…');
    };
    for (const [t, tip, f] of [['🏃', 'Walk faster – or hold Shift', () => { fast = !fast; S.GM_setValue('mapFast', fast); bTools.firstChild.classList.toggle('on', fast); }], ['−', 'See more of the building', () => zoomBy(-0.5)], ['+', 'See it closer', () => zoomBy(0.5)]]) { const b = mk(t, tip, (e) => { e.stopPropagation(); f(); }); b.addEventListener('pointerdown', (e) => e.stopPropagation()); bTools.appendChild(b); }
    const zoomBy = (k) => { bZoom = Math.max(1, Math.min(4, bScale() + k)); S.GM_setValue('mapInZoom', bZoom); planPaint(); planNear(); };
    fast = S.GM_getValue('mapFast', false) === true; bTools.firstChild.classList.toggle('on', fast);
    // ✏️ The editor of a plan: furniture, doors and walls are dragged; the rules of interior/model.js keep every room within reach.
    // edSel: what is chosen – { room } | { thing: number } | { door: number }; edDrag: what the pointer holds
    let edSel = null, edDrag = null, edDoor = null, edId = '';
    const edPast = []; // ↩ what it was before each change
    const bEd = d.createElement('canvas'); bEd.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:5;pointer-events:none';
    const edBar = d.createElement('div'); edBar.className = 'nai-il-map-edbar';
    const edKeep = () => { const r = mapRec(mapStore()); if (!r) return; edPast.push({ id: r.id, s: JSON.stringify({ tiles: r.tiles, plan: r.plan, town: r.town, people: r.people, px: r.px, py: r.py, fl: r.fl }) }); if (edPast.length > 40) edPast.shift(); };
    const edReset = () => { edSel = edDrag = edDoor = null; tBrush = ''; board.style.touchAction = editing && B ? 'none' : ''; if (!editing) edBar.remove(); stats.style.visibility = questBox.style.visibility = ''; };
    const edBack = () => { let p = edPast.pop(); while (p && p.id !== mapMeta().id) p = edPast.pop(); if (!p) { say('↩ Nothing to take back here.'); return; } const st = mapStore(), r = mapRec(st); Object.assign(r, { px: undefined, py: undefined, fl: undefined }, JSON.parse(p.s)); for (const k of ['px', 'py', 'fl']) if (r[k] === undefined) delete r[k]; S.GM_setValue('maps', st); pos.map = ''; edSel = null; editor.style.display = 'none'; draw(); say('↩ Taken back.'); };
    const edDo = (f, text) => { // one change of the plan shown; f(F, rooms, style, seed, o) → { ok, why, gone }
      savePlayer(); edKeep(); const st = mapStore(), rec = mapRec(st), F = rec.plan.fl[bFl], r = f(F, bTiles, rec.plan.style, rec.id + (bFl ? ':' + bFl : ''), { upper: bFl !== 0, dark: planKind(rec).dark });
      if (!r || !r.ok) { edPast.pop(); edPaint(); say('✋ ' + ((r && r.why) || 'That does not fit there.')); return false; }
      S.GM_setValue('maps', st); draw(); say((text || '✏️ Changed.') + (r.gone && r.gone.length ? ' No room was left for: ' + [...new Set(r.gone)].join(', ') + ' (↩ Undo brings it back).' : '')); return true;
    };
    const edAt = (e) => { const Z = bScale(), r = board.getBoundingClientRect(); return [(e.clientX - r.left - bView.x) / Z, (e.clientY - r.top - bView.y) / Z]; };
    const edKnobs = () => { const r = edSel && edSel.room && B.plan.rooms.find((q) => q.id === edSel.room); if (!r) return []; const T = INT.T, cx = (r.x + r.w / 2) * T, cy = (r.y + r.h / 2) * T; return [['n', cx, r.y * T], ['s', cx, (r.y + r.h) * T], ['w', r.x * T, cy], ['e', (r.x + r.w) * T, cy]]; };
    const edName = (k, t) => (t && t.name) || (INT.KINDS[k] && INT.KINDS[k].name) || k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
    const edDoors = () => { const rec = mapRec(mapStore()), F = rec.plan.fl[bFl]; return F.doors.map((q, i) => ({ i, d: q, r: INT.doorRect(F, q) })).filter((q) => q.r); };
    const edDown = (e) => {
      if (!editing || !B || e.button || (e.target !== board && e.target !== cv)) return; e.preventDefault(); if (card) closeCard(); if (B.town) { townDown(e); return; }
      const T = INT.T, Z = bScale(), [x, y] = edAt(e), near = (e.pointerType === 'touch' ? 22 : 13) / Z, k = edKnobs().find(([, a, b]) => Math.abs(a - x) < near && Math.abs(b - y) < near), base = { x0: e.clientX, y0: e.clientY, x, y, moved: false };
      const room = B.plan.rooms.find((q) => x >= q.x * T && x < (q.x + q.w) * T && y >= (q.y - 2) * T && y < (q.y + q.h) * T);
      try { board.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
      if (edDoor) { if (room) { if (!edDoor.a) { edDoor.a = room.id; edSel = { room: room.id }; say('🚪 From ' + room.n + ' – now click the room it leads to.'); edPaint(); } else { const a = edDoor.a; edDoor = null; edDo((F, ts, st, sd, o) => INT.addDoor(F, a, room.id, ts, st, sd, o), '🚪 A new door to ' + room.n + '.'); edBarFill(); } } return; }
      if (k) { edDrag = { ...base, kind: 'wall', side: k[0], n: 0 }; return; }
      const door = edDoors().find(({ r }) => x >= r[0] * T - 4 && x < (r[0] + r[2]) * T + 4 && y >= r[1] * T && y < (r[1] + r[3]) * T);
      if (door) { edDrag = { ...base, kind: 'door', i: door.i, p0: door.d.p, p: door.d.p, v: door.d.v, r: door.r }; return; }
      const l = B.things.map((t, i) => ({ t, i })).filter(({ t }) => x >= t.x && x < t.x + t.cv.width && y >= t.y && y < t.y + t.cv.height).sort((a, b) => (a.t.K.flat ? 1 : 0) - (b.t.K.flat ? 1 : 0) || b.t.base - a.t.base)[0];
      if (l) { const rec = mapRec(mapStore()), F = JSON.parse(JSON.stringify(rec.plan.fl[bFl])), th = F.things[l.i]; edDrag = { ...base, kind: 'thing', i: l.i, F, th, style: rec.plan.style, cx: th[1], cy: th[2], ok: true }; return; }
      edDrag = { ...base, kind: 'floor', room: room ? room.id : '', pan: { ...bPan } };
    };
    const edMove = (e) => {
      const g = edDrag; if (!g || !B) return; if (g.town) { townMove(e); return; } const T = INT.T; if (!g.moved && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < 6) return; g.moved = true; const [x, y] = edAt(e), Z = bScale();
      if (g.kind === 'floor') { bPan.x = g.pan.x + e.clientX - g.x0; bPan.y = g.pan.y + e.clientY - g.y0; planPaint(); return; }
      if (g.kind === 'wall') g.n = Math.round({ n: g.y - y, s: y - g.y, w: g.x - x, e: x - g.x }[g.side] / T);
      if (g.kind === 'door') g.p = g.p0 + Math.round((g.v ? x - g.x : y - g.y) / T);
      if (g.kind === 'thing') { const K = INT.KINDS[g.th[0]], cx = g.th[1] + Math.round((x - g.x) / T), cy = K.wall ? Math.floor(y / T) : g.th[2] + Math.round((y - g.y) / T); if (cx !== g.cx || cy !== g.cy) { g.cx = cx; g.cy = cy; g.ok = !!INT.mayStand(g.F, g.th[0], cx, cy, g.th, bTiles, g.style); } }
      edPaint();
    };
    const edUp = (e) => {
      if (edDrag && edDrag.town) { townUp(e); return; }
      const g = edDrag; edDrag = null; if (!g || !B) return; if (e.type === 'pointercancel') { edPaint(); return; }
      if (g.kind === 'wall') { if (g.n) edDo((F, ts, st, sd, o) => INT.moveWall(F, edSel.room, g.side, g.n, ts, st, sd, o), '🧱 The wall is moved.'); else edPaint(); return; }
      if (g.kind === 'door') { if (g.p !== g.p0) edDo((F, ts, st, sd, o) => INT.moveDoor(F, g.i, g.p, ts, st, sd, o), '🚪 The door is moved.'); else { edSel = { door: g.i }; editor.style.display = 'none'; edBarFill(); edPaint(); } return; }
      if (g.kind === 'thing') {
        if (!g.moved || (g.cx === g.th[1] && g.cy === g.th[2])) { edSel = { thing: g.i }; editor.style.display = 'none'; edBarFill(); edPaint(); return; }
        edSel = null; edDo((F, ts, st) => { const r = INT.mayStand(F, g.th[0], g.cx, g.cy, F.things[g.i], ts, st, 1); if (!r) return { ok: false, why: 'It would stand in the way there – of a door, another piece or the only way through.' }; r.mine = 1; return { ok: true }; }, '✏️ ' + edName(g.th[0], g.th[3]) + ' moved.'); edBarFill(); return; }
      if (g.moved) return; edSel = g.room ? { room: g.room } : null; const t = g.room && getMap().tiles.find((q) => q.id === g.room);
      if (t) openEditor(t.id); else { editor.style.display = 'none'; if (g.room) say('A hallway the plan made by itself. Drag its ■ marks to change it.'); } edBarFill(); edPaint();
    };
    board.addEventListener('pointerdown', edDown); board.addEventListener('pointermove', edMove); board.addEventListener('pointerup', edUp); board.addEventListener('pointercancel', edUp);
    function edPaint() {
      const w = board.clientWidth, h = board.clientHeight; if (bEd.width !== w || bEd.height !== h) { bEd.width = w; bEd.height = h; } const g = bEd.getContext('2d'); g.clearRect(0, 0, w, h); if (!editing || !B) return;
      const Z = bScale(), T = INT.T, X = (v) => v * T * Z + bView.x, Y = (v) => v * T * Z + bView.y, box = (x, y, bw, bh, c, fill, dash) => { g.setLineDash(dash || []); g.lineWidth = 2; if (fill) { g.fillStyle = fill; g.fillRect(X(x), Y(y), bw * T * Z, bh * T * Z); } g.strokeStyle = c; g.strokeRect(X(x), Y(y), bw * T * Z, bh * T * Z); };
      if (B.town) { townEdPaint(g, X, Y, box); return; }
      for (const { i, d: q, r } of edDoors()) { const on = (edSel && edSel.door === i) || (edDrag && edDrag.kind === 'door' && edDrag.i === i), o = on && edDrag && edDrag.kind === 'door' ? edDrag.p - edDrag.p0 : 0; box(r[0] + (q.v ? o : 0), r[1] + (q.v ? 0 : o), r[2], r[3], on ? '#ffe282' : 'rgba(140,210,255,.9)', on ? 'rgba(255,226,130,.25)' : 'rgba(140,210,255,.16)'); }
      const room = edSel && edSel.room && B.plan.rooms.find((q) => q.id === edSel.room);
      if (room) { const q = { x: room.x, y: room.y, w: room.w, h: room.h }, n = edDrag && edDrag.kind === 'wall' ? edDrag.n : 0; if (n) { const s = edDrag.side; if (s === 'n') { q.y -= n; q.h += n; } else if (s === 's') q.h += n; else if (s === 'w') { q.x -= n; q.w += n; } else q.w += n; }
        box(q.x, q.y, Math.max(1, q.w), Math.max(1, q.h), '#ffe282', 'rgba(255,226,130,.1)', [7, 5]); g.setLineDash([]); for (const [kx, ky] of [[q.x + q.w / 2, q.y], [q.x + q.w / 2, q.y + q.h], [q.x, q.y + q.h / 2], [q.x + q.w, q.y + q.h / 2]]) { g.fillStyle = '#2a1a10'; g.fillRect(X(kx) - 9, Y(ky) - 9, 18, 18); g.fillStyle = '#ffe282'; g.fillRect(X(kx) - 7, Y(ky) - 7, 14, 14); } }
      const t = edSel && edSel.thing !== undefined && B.things[edSel.thing]; if (t) box(t.x / T, t.y / T, t.cv.width / T, t.cv.height / T, '#ffe282', '', [5, 4]);
      if (edDrag && edDrag.kind === 'thing' && edDrag.moved) { const q = B.things[edDrag.i], K = q.K, px = edDrag.cx * T, py = K.wall ? (edDrag.cy + 1) * T - K.up - K.h : (edDrag.cy + K.d) * T - K.h, c = edDrag.ok ? '#7dff9a' : '#ff6a5a'; g.globalAlpha = 0.85; g.imageSmoothingEnabled = false; g.drawImage(q.cv, px * Z + bView.x, py * Z + bView.y, q.cv.width * Z, q.cv.height * Z); g.globalAlpha = 1; box(edDrag.cx, edDrag.cy, K.w, K.wall ? 1 : K.d, c, edDrag.ok ? 'rgba(125,255,154,.25)' : 'rgba(255,106,90,.35)'); }
    }
    const NO_PICK = /^(stairs|stairsDown|chairBack|carpet|drawers)$/;
    function edBarFill() {
      if (!B || !editing) { edBar.remove(); return; } edBar.textContent = '';
      const stop = (b) => { for (const ev of ['pointerdown', 'pointerup', 'click']) b.addEventListener(ev, (e) => e.stopPropagation()); return b; }; if (B.town) { townBar(stop); return; } const rec = mapRec(mapStore()), fl = Object.keys(rec.plan.fl).map(Number).sort((a, b) => a - b);
      const sel = stop(d.createElement('select')); sel.title = 'Puts a piece of furniture into the chosen room (or the one you stand in); then drag it where you want it';
      { const o = d.createElement('option'); o.value = ''; o.textContent = '＋ Furniture…'; sel.appendChild(o); } for (const [k, n] of Object.keys(INT.KINDS).filter((k) => !NO_PICK.test(k)).map((k) => [k, edName(k)]).sort((a, b) => a[1].localeCompare(b[1]))) { const o = d.createElement('option'); o.value = k; o.textContent = n; sel.appendChild(o); }
      sel.addEventListener('change', () => { const k = sel.value; sel.value = ''; const here = bRoom(), r = (edSel && edSel.room && B.plan.rooms.find((q) => q.id === edSel.room)) || here; if (!k || !r) return;
        if (edDo((F, ts, st, sd, o) => { const q = INT.roomOf(F, r.id); if (!INT.fillRoom(F, ts, st, r.id, sd + F.things.length, o, [k])) return { ok: false, why: 'There is no space left for that in ' + r.n + '. Take something out or make the room larger.' }; q.mine = 1; return { ok: true }; }, '＋ ' + edName(k) + ' in ' + r.n + '. Drag it where you want it.')) { edSel = { thing: B.things.length - 1 }; edBarFill(); edPaint(); } });
      const bd = mk('🚪 Add door', 'Click this, then the two rooms it joins', () => { edDoor = { a: edSel && edSel.room ? edSel.room : '' }; say(edDoor.a ? '🚪 Click the room it leads to.' : '🚪 Click the first room, then the one it leads to.'); }); stop(bd);
      const undo = stop(mk('↩ Undo', 'Takes back the last change', () => { edBack(); edBarFill(); })); edBar.append(sel, bd);
      const t = edSel && edSel.thing !== undefined && B.things[edSel.thing];
      if (t || (edSel && edSel.door !== undefined)) edBar.append(stop(mk('🗑 ' + (t ? edName(t.k, t) : 'This door'), 'Takes it out', () => { const s = edSel; edSel = null; edDo((F) => { if (s.door !== undefined) return INT.cutDoor(F, s.door); const q = F.things[s.thing]; if (q[3] && q[3].to !== undefined) return { ok: false, why: 'The stairs stay as long as there is another floor.' }; if (q[3] && q[3].tile) return { ok: false, why: 'That belongs to your business.' }; const r = F.rooms.find((x) => INT.inRoom(x, q)); F.things.splice(s.thing, 1); if (r) r.mine = 1; return { ok: true }; }, '🗑 Taken out.'); edBarFill(); edPaint(); })));
      edBar.append(undo);
      if (fl.length > 1) for (const f of fl) { const b = stop(mk(INT.FLOOR_NAME[f], 'Show this floor', () => { edSel = null; editor.style.display = 'none'; goFloor(f); edBarFill(); })); if (f === bFl) b.classList.add('on'); edBar.append(b); }
      board.append(edBar);
    }
    // 📖 The story speaks of something this building does not have: it is offered, never added by itself. rec.no = what you turned down
    const TOLD_ROOMS = [[/\b(?:basement|cellar)\b/, 'Basement', 'store', -1], [/\battic\b/, 'Attic', 'store', 1], [/\bpantry\b/, 'Pantry', 'store', 0], [/\bguest ?room\b/, 'Guest room', 'bed', 0], [/\blibrary\b/, 'Library', 'study', 0], [/\blaundry room\b/, 'Laundry room', 'bath', 0], [/\b(?:back|inner) ?(?:garden|yard)\b|\bcourtyard\b/, 'Courtyard', 'garden', 0]];
    const TOLD_THINGS = /\b(?:the|a|an|her|his|my|your|their|its|old|big|small|little|worn|wooden) (piano|fireplace|hearth|bathtub|sofa|couch|bookshel(?:f|ves)|altar|throne|television|kotatsu|cauldron|wardrobe|arcade machine|vending machine|weapon rack|aquarium|candelabra)\b/g;
    const TOLD_KIND = { hearth: 'fireplace', couch: 'sofa', television: 'tv', 'arcade machine': 'arcade', 'vending machine': 'vending', 'weapon rack': 'weapons', candelabra: 'candles' };
    let hintBox = null, hintText = '', hintAt = 0;
    const hintTick = () => {
      if (!B || B.town || editing || useBox || card || hintBox || S.fight || Date.now() - hintAt < 20000) return; const text = String(S.storyText() || '').slice(-900); if (text === hintText) return; hintText = text;
      const low = text.toLowerCase(), st = mapStore(), rec = mapRec(st); if (!rec || dzLive(rec) || rec.theme === 'in_cave') return; const no = rec.no || [], floors = Object.values(rec.plan.fl), room = bRoom(); let offer = null;
      for (const [re, n, k, f] of TOLD_ROOMS) if (!offer && re.test(low) && !no.includes(n) && !rec.tiles.some((t) => re.test(t.n.toLowerCase())) && (f === 0 || !floors.length || rec.plan.fl[f] || floors.length < 3)) offer = { n, text: 'a ' + n.toLowerCase(), add: () => { edKeep(); const s2 = mapStore(), r2 = mapRec(s2), i = r2.tiles.length; r2.tiles.push({ id: 't' + Date.now().toString(36) + i, n, ic: mapIconFor(n), c: MAP_COLORS[i % MAP_COLORS.length], s: 's', msg: '', d: '', k, x: 8 + (i % 5) * 18, y: 10 + Math.floor(i / 5) * 20, ...(f ? { fl: f } : {}) }); S.GM_setValue('maps', s2); draw(); return true; } };
      if (!offer && room) for (const m of low.matchAll(TOLD_THINGS)) { const w = m[1], k = TOLD_KIND[w] || (/^booksh/.test(w) ? 'shelf' : w); if (!INT.KINDS[k] || no.includes(k) || floors.some((F) => F.things.some((t) => t[0] === k))) continue; offer = { n: k, text: 'a ' + edName(k).toLowerCase(), where: room, add: () => edDo((F, ts, s3, sd, o) => (INT.fillRoom(F, ts, s3, room.id, sd + 'told', o, [k]) ? { ok: true } : { ok: false, why: 'There is no space for it in ' + room.n + '.' }), '📖 ' + edName(k) + ' added to ' + room.n + '.') }; break; }
      if (!offer) return; hintAt = Date.now(); const b = hintBox = d.createElement('div'); b._rec = rec.id; b.className = 'nai-il-map-told'; for (const ev of ['click', 'pointerdown', 'pointerup']) b.addEventListener(ev, (e) => e.stopPropagation());
      const shut = () => { b.remove(); hintBox = null; }, s = d.createElement('span'); s.textContent = '📖 The story speaks of ' + offer.text + '. Add it' + (offer.where ? ' ' + offer.where.in : '') + '?';
      b.append(s, mk('Add it', 'Puts it into the plan – ✏️ Edit moves it or takes it out again', () => { shut(); if (offer.add() && !offer.where) say('📖 ' + offer.n + ' added' + (bOf.size > 1 ? ' – ✏️ Edit changes it.' : '.')); }), mk('No', 'Do not ask about this again here', () => { shut(); const s2 = mapStore(), r2 = mapRec(s2); r2.no = (r2.no || []).concat(offer.n).slice(-30); S.GM_setValue('maps', s2); })); board.appendChild(b);
    };
    // ✨ The rooms of a building: the AI reads the place's Lorebook entry and the story and says which rooms there are, what stands in
    // them and how they join; without it (or with an older Living World) the building gets its usual rooms. o.desc = your own description
    const askedRooms = new Set();
    const buildRooms = (desc, usual) => {
      const meta = mapMeta(), id = 'r' + Date.now().toString(36); if (building && !usual) return;
      const put = (list, theme, why) => {
        if (building) { clearInterval(building); building = null; }
        const st = mapStore(), rec = st.list.find((x) => x.id === meta.id); if (!rec) return;
        if (theme && INT.STYLES[theme] && rec.themeAuto !== false) rec.theme = theme;
        let n = 0; for (const [name, kind, size, look, things, to, floor] of list) { const nm = String(name || '').trim().slice(0, 40); if (!nm || (rec.tiles || []).some((t) => t.n.toLowerCase() === nm.toLowerCase())) continue; const k = rec.tiles.length;
          const t = { id: 't' + Date.now().toString(36) + k, n: nm, ic: mapIconFor(nm), c: MAP_COLORS[k % MAP_COLORS.length], s: /^l/i.test(size) ? 'l' : /^s/i.test(size) ? 's' : 'm', msg: '', d: String(look || '').slice(0, 90), x: 8 + (k % 5) * 18, y: 10 + Math.floor(k / 5) * 26 };
          if (MAP_ROOM_NAMES[kind]) t.k = kind; const f = INT.thingWords(things); if (f.length) t.f = f.slice(0, 7); if (to) t.to = String(to).slice(0, 40); if (Number.isInteger(floor) && floor >= -1 && floor <= 2 && floor) t.fl = floor; rec.tiles.push(t); n++; }
        if (desc) rec.desc = desc; S.GM_setValue('maps', st);
        if (mapMeta().id !== meta.id || !S.mapUi || S.mapUi.el !== el) return;
        draw(); say(n ? why + ' ' + n + ' room' + (n === 1 ? '' : 's') + '. Walk with the arrow keys, Shift goes faster, E uses what stands next to you. ✏️ Edit, then a click on a room, changes it.' : 'Every room of that description is there already.');
      };
      const plain = (why) => put(desc ? (() => { const l = mapPlacesFromWords(desc, 'inside'); return l.length ? l.map((p) => [p[0], p[1], p[4], p[5], p[5]]) : INT.usualRooms(meta.name + ' ' + desc); })() : INT.usualRooms(meta.name + ' ' + (meta.desc || '')), '', why);
      if (usual) { plain('🏠 The usual rooms of such a place:'); return; }
      const names = mapKindNames('inside'), looks = mapMeta().auto && mapMeta().theme !== 'in_cave' ? Object.keys(INT.STYLES).filter((k) => MAP_THEMES[k] && k !== 'in_cave').map((k) => k + ' = ' + MAP_THEMES[k].name.replace(/^\S+\s/, '')) : [];
      // (a request whose name begins with "fight" is passed on to Living World by every Story Illustrator since 3.68)
      if (!S.sendCastRequest({ fightrooms: { id, name: meta.name, desc: String(desc || meta.desc || '').slice(0, 600), have: getMap().tiles.map((t) => t.n), kinds: Object.keys(names).map((k) => k + ' = ' + names[k]), looks } })) { plain('The NovelAI script is not reachable, so this is made from the name:'); return; }
      say('✨ The AI is drawing up the plan of ' + (meta.name || 'this building') + '…');
      let n = 0;
      building = setInterval(() => { n++; if (!S.mapUi || S.mapUi.el !== el) { clearInterval(building); building = null; return; } const a = S.readMapAnswer(id); if (!a && n < 45) return;
        if (a && Array.isArray(a.rooms) && a.rooms.length) put(a.rooms, a.look, '✨ The AI drew up the plan:'); else if (getMap().tiles.length) { clearInterval(building); building = null; say('⚠️ The AI gave no new rooms' + (a && a.err ? ' (' + a.err + ')' : '') + '.'); } else plain(a && a.err ? 'The AI could not do it (' + a.err + '), so these are its usual rooms:' : 'The AI did not answer (for plans made by the AI, import Living World 1.17), so these are its usual rooms:'); }, 1000);
    };
    // 🎨 the town picture under the places
    let paintQueued = false;
    let shown = [];
    const paint = () => {
      paintQueued = false;
      if (B) { planPaint(); return; }
      depthBuild(null, 0, 0); // (nothing stands up until the town is drawn)
      const meta = mapMeta();
      board.classList.toggle('look-tiles', meta.look === 'tiles');
      board.classList.toggle('look-picture', meta.look === 'picture');
      if (meta.look !== 'picture') board.style.backgroundImage = '';
      if (meta.look !== 'tiles') return;
      const bw = board.clientWidth, bh = board.clientHeight;
      if (!bw || !bh) return;
      const W = MAP_LW, H = Math.max(120, Math.round((MAP_LW * bh) / bw));
      const up = mapPaintTown(cv, W, H, shown.map((t) => { const side = MAP_SIZES[t.s] || MAP_SIZES.m; return Object.assign({}, t, { px: (t.x / 100) * W, py: (t.y / 100) * H, ps: (side / 100) * W }); }), meta.id, meta.theme);
      depthBuild(up, W, H);
    };
    // 🧱 Depth: everyone on the map and every standing thing share one layer, drawn back to front by where their feet are –
    // so you walk behind a house, a tower or a tree and in front of it. solids: where you cannot walk (in % of the board).
    const depth = d.createElement('div');
    depth.className = 'nai-il-map-depth';
    depth.style.cssText = 'position:absolute;inset:0;z-index:3;pointer-events:none';
    const depthCss = d.createElement('style');
    depthCss.textContent = '.nai-il-map-depth>.nai-il-map-npc,.nai-il-map-depth>.nai-il-map-portal{pointer-events:auto}'
      + '.nai-il-map-depth>.up{position:absolute;image-rendering:pixelated;image-rendering:crisp-edges;pointer-events:none}'
      + '.nai-il-map-depth>.nai-il-map-npc::before,.nai-il-map-depth>.nai-il-map-player::before{content:"";position:absolute;left:14%;right:14%;bottom:4%;height:12%;border-radius:50%;background:rgba(0,0,0,.3);z-index:-1}'
      + '.nai-il-map-depth>.nai-il-map-npc.beast::before{display:none}'
      + '.nai-il-map-board.plan{background:#0c090d;border-color:#3b2c24;isolation:isolate;border-radius:8px}.nai-il-map-board.plan .nai-il-map-cv{display:none}'
      + '.plan .nai-il-map-depth>.nai-il-map-npc,.plan .nai-il-map-depth>.nai-il-map-player{width:var(--man);aspect-ratio:32/48;transform:translate(-50%,-94%)}'
      + '.plan .nai-il-map-depth>.nai-il-map-npc.stroll{transition:left 1.5s linear,top 1.5s linear}'
      + '.plan .nai-il-map-depth>.up.near{filter:drop-shadow(0 0 1px #ffe282) drop-shadow(0 0 2px #ffe282)}'
      + '.nai-il-map-room{position:absolute;left:50%;top:12%;transform:translateX(-50%);z-index:7;font:600 20px sans-serif;color:#fff;text-shadow:0 2px 0 #000,0 0 8px #000;opacity:0;transition:opacity .4s;pointer-events:none}.nai-il-map-room.on{opacity:1}'
      + '.nai-il-map-bt{position:absolute;right:6px;bottom:6px;z-index:7;display:flex;gap:4px}.nai-il-map-bt button{min-width:36px;min-height:36px;padding:2px 8px!important;font-size:16px!important}'
      + '.nai-il-map-depth>.up.glass{opacity:.38}.town .nai-il-map-depth>.up{transition:opacity .2s}.town .nai-il-map-bt{bottom:48px}.town .nai-il-map-depth>.nai-il-map-chest{pointer-events:auto}.plan .nai-il-map-depth>.nai-il-map-chest{width:calc(var(--man)*.95)}'
      + '.nai-il-map-tnames{position:absolute;left:0;top:0;z-index:5;pointer-events:none}.nai-il-map-tnames div{position:absolute;transform:translate(-50%,-100%);white-space:nowrap;font:600 13px sans-serif;color:#fff;background:rgba(24,18,30,.78);border-radius:6px;padding:2px 8px}.nai-il-map-tnames .mine{background:rgba(242,199,106,.95);color:#2a1a10}'
      + '.nai-il-map-edbar{position:absolute;left:6px;top:6px;z-index:8;display:flex;flex-wrap:wrap;gap:4px;max-width:calc(100% - 60px)}.nai-il-map-edbar button,.nai-il-map-edbar select{min-height:34px;padding:3px 9px!important;font:13px sans-serif!important;border-radius:8px;border:1px solid rgba(255,255,255,.3);background:rgba(20,16,26,.94);color:#fff}.nai-il-map-edbar .on{background:#f2c76a!important;color:#2a1a10!important}'
      + '.nai-il-map-told{position:absolute;left:50%;top:44px;transform:translateX(-50%);z-index:8;max-width:92%;box-sizing:border-box;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;background:rgba(36,26,32,.96);border:2px solid #7a5a3c;color:#f3ead8;font:14px sans-serif}.nai-il-map-told button{min-height:34px}'
      + '.nai-il-map-use{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);z-index:9;width:min(460px,92%);box-sizing:border-box;padding:10px;border-radius:8px;background:rgba(36,26,32,.96);border:2px solid #7a5a3c;color:#f3ead8;display:flex;flex-direction:column;gap:7px;font:15px sans-serif}'
      + '.nai-il-map-use .go{text-align:left;background:#f2c76a!important;border-color:#f2c76a!important;color:#2a1a10!important;min-height:38px;font-size:15px!important}.nai-il-map-use .row{display:flex;gap:6px}.nai-il-map-use input{flex:1;min-width:0;font:16px sans-serif;padding:7px;border-radius:6px;border:1px solid #7a5a3c;background:#120c11;color:#fff}';
    let solids = [];
    const zOf = (y) => String(100 + Math.round(y * 10)); // (feet further down the board are nearer: drawn later)
    const depthBuild = (up, W, H) => {
      for (const c of [...depth.querySelectorAll('.up')]) c.remove();
      solids = [];
      if (!up || mapMeta().look !== 'tiles') { // 🧊 the 3D view builds every place, whatever the 2D look: they are solid there too
        if (S.map3d && S.map3d.on && S.map3d.on() && mapMeta().level === 'town') { const th3 = mapThemeOf(mapMeta().theme); for (const t of shown) { const k = mapStyleOf(t, th3).kind; if (!mapSolidKind(k)) continue; const f = mapFoot(k), r = rectOf(t); solids.push({ id: t.id, x1: r.x + r.w * f.x1 - 1, x2: r.x + r.w * f.x2 + 1, y1: r.y + r.h * f.y1, y2: r.y + r.h * f.y2 + 0.4 }); } }
        return; }
      const put = (c, x, y, baseY) => { c.className = 'up'; c.style.left = (x / W) * 100 + '%'; c.style.top = (y / H) * 100 + '%'; c.style.width = (c.width / W) * 100 + '%'; c.style.height = (c.height / H) * 100 + '%'; c.style.zIndex = zOf((baseY / H) * 100); depth.appendChild(c); };
      const M = 12; // (roofs, flags and eaves reach a little past the square)
      for (const s of up.solids) {
        const f = mapFoot(s.st.kind), r = s.r;
        solids.push({ id: s.t.id, x1: ((r.x + r.w * f.x1) / W) * 100 - 1, x2: ((r.x + r.w * f.x2) / W) * 100 + 1, y1: ((r.y + r.h * f.y1) / H) * 100, y2: ((r.y + r.h * f.y2) / H) * 100 + 0.4 });
        put(mapCutOut(d, r.w + M * 2, r.h + M * 2, (g) => { g.translate(M - Math.round(r.x), M - Math.round(r.y)); mapDrawPlace(g, r, s.st, S.seeded(s.t.id || s.t.n), up.th); if (s.t.lvl > 1) mapDrawFame(g, r, s.t.lvl);
          g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, M + Math.round(r.h * f.y1) + 2, r.w + M * 2, r.h + M * 2); }), Math.round(r.x) - M, Math.round(r.y) - M, r.y + r.h * f.y2); // (only what rises behind its foot: nobody stands further down behind it, and its name stays readable)
      }
      for (const t of up.trees) { const R = Math.ceil(26 * t.s); put(mapCutOut(d, R * 2, R * 2 + 4, (g) => { g.translate(R - t.x, R * 2 - t.y); mapDrawTree(g, t.x, t.y, t.s, t.type); }), t.x - R, t.y - R * 2, t.y + 2); }
    };
    // where you may stand: not inside the foot of a standing thing
    S.mapSolids = () => solids.map((o) => ({ ...o })); // (for tests)
    let solids3 = []; // 🧊 what only stands in the 3D view (the houses that line its streets)
    const blocked = (x, y) => solids.find((s) => x > s.x1 && x < s.x2 && y > s.y1 && y < s.y2) || (solids3.length && S.map3d && S.map3d.active && S.map3d.active() ? solids3.find((s) => x > s.x1 && x < s.x2 && y > s.y1 && y < s.y2) : null) || null;
    const queuePaint = () => { if (!paintQueued) { paintQueued = true; view0.requestAnimationFrame(paint); } };
    try { new view0.ResizeObserver(queuePaint).observe(board); } catch (e) { view0.addEventListener('resize', queuePaint); }
    const showPicture = async () => {
      const meta = mapMeta();
      if (meta.look !== 'picture' || !meta.bg) return;
      const url = await S.urlFor(meta.bg);
      if (url && S.mapUi && mapMeta().bg === meta.bg) board.style.backgroundImage = 'url("' + url + '")';
    };
    const fillLook = () => {
      const meta = mapMeta();
      look.textContent = '';
      const opt = (v, t) => { const o = d.createElement('option'); o.value = v; o.textContent = t; look.appendChild(o); };
      opt('tiles', '🏘 Look: drawn town');
      opt('squares', '⬜ Look: plain squares');
      if (meta.bg) opt('picture', '🖼 Look: painted picture');
      opt('+paint', meta.bg ? '🖌 Paint a new picture (NovelAI)…' : '🖌 Paint a picture with NovelAI…');
      look.value = meta.look === 'picture' && !meta.bg ? 'tiles' : meta.look;
    };
    // 🖌 NovelAI paints one top-view picture of the town; the places lie over it
    let painting = false;
    const paintPicture = async () => {
      if (painting) return;
      let desc = fTown.value.trim();
      if (!desc) desc = String(view0.prompt('Describe the town for the picture:', getMap().tiles.map((t) => t.n).join(', ')) || '').trim();
      if (!desc) { say('Type a description of the town first.'); return; }
      fTown.value = desc;
      setMapMeta({ desc });
      painting = true;
      say('🖌 NovelAI is painting the map… (about half a minute)');
      try {
        const buf = await S.callImageApi({
          p: 'top-down view, from above, bird\'s-eye view, rpg game map, 16-bit pixel art, tileset, town map, ' + mapThemeOf(mapMeta().theme).paint + ', ' + desc +
            ', scenery, no humans',
          n: 'people, person, 1girl, 1boy, text, watermark, signature, isometric, perspective, horizon, sky, side view, blurry, lowres, worst quality, jpeg artifacts',
          w: 1216, h: 832, st: 28, sc: 6,
        });
        const blob = await S.firstFileFromZip(buf);
        const id = 'mapbg-' + mapMeta().id + '-' + Date.now().toString(36);
        await S.dbPut(id, blob);
        const old = mapMeta().bg;
        setMapMeta({ bg: id, look: 'picture' });
        if (old) S.dbDel(old).catch(() => {});
        say('🖌 Painted. The places lie on top – drag them onto their buildings. The look menu switches back to the drawn town.');
      } catch (e) {
        say('🖌 The picture could not be made: ' + (e && e.message ? e.message : e));
      }
      painting = false;
      if (S.mapUi) draw();
    };
    look.addEventListener('change', () => {
      const v = look.value;
      if (v === '+paint') { fillLook(); paintPicture(); return; }
      setMapMeta({ look: v });
      say(v === 'tiles' ? 'Drawn town: each place is drawn from its name, kind and description; roads lead to every door.' : v === 'squares' ? 'Plain squares.' : 'Painted picture: drag the places onto their buildings.');
      draw();
    });

    // ✨ the whole town from one description
    const sideOf = (sz) => MAP_SIZES[sz === 'S' || sz === 's' ? 's' : sz === 'L' || sz === 'l' ? 'l' : 'm'];
    const applyPlaces = (list, quiet) => {
      const m = getMap();
      const ratio = (board.clientWidth || 4) / (board.clientHeight || 3);
      const taken = m.tiles.map((t) => ({ x: t.x, y: t.y, w: MAP_SIZES[t.s] || MAP_SIZES.m, h: (MAP_SIZES[t.s] || MAP_SIZES.m) * ratio }));
      const free = (x, y, w, h) => !taken.some((o) => x < o.x + o.w + 2 && x + w + 2 > o.x && y < o.y + o.h + 3 && y + h + 3 > o.y);
      let added = 0;
      let auto = 0;
      for (const p of list) {
        const name = String(p[0] || '').trim();
        if (!name || m.tiles.some((t) => t.n.toLowerCase() === name.toLowerCase())) continue;
        const kind = mapKindNames(mapMeta().level)[String(p[1] || '').toLowerCase()] ? String(p[1]).toLowerCase() : '';
        const size = String(p[4] || 'M').toUpperCase().charAt(0);
        const w = sideOf(size), h = w * ratio;
        const low = mapThemeOf(mapMeta().theme).sea ? 16 : 0; // on a beach the bottom strip is water
        const spot = (col, row) => ({ x: Math.max(4, Math.min(96 - w, 6 + ((col - 1) / 4) * (88 - w))), y: Math.max(6, Math.min(92 - low - h, 8 + ((row - 1) / 3) * (82 - low - h))) });
        const col = Number(p[2]) || 0, row = Number(p[3]) || 0;
        let at = null;
        // the wanted spot first, then the free spot nearest to it (half steps count too)
        const order = [];
        for (let r = 1; r <= 4; r += 0.5) for (let c = 1; c <= 5; c += 0.5) order.push([c, r]);
        const wantC = col || 3, wantR = row || 2.5;
        const far = ([c, r]) => (col ? Math.abs(c - wantC) : Math.abs(c - wantC) * 0.2) + (row ? Math.abs(r - wantR) * 1.2 : Math.abs(r - wantR) * 0.2);
        order.sort((a, b) => far(a) - far(b));
        for (const [c, r] of order) { const s2 = spot(c, r); if (free(s2.x, s2.y, w, h)) { at = s2; break; } }
        if (!at) at = spot(1 + (auto % 5), 1 + (Math.floor(auto / 5) % 4));
        auto++;
        const k = m.tiles.length;
        const tile = { id: 't' + Date.now().toString(36) + k, n: name, ic: mapIconFor(name), c: MAP_COLORS[k % MAP_COLORS.length], s: size === 'S' ? 's' : size === 'L' ? 'l' : 'm', msg: '',
          d: String(p[5] || '').trim(), x: Math.round(at.x * 10) / 10, y: Math.round(at.y * 10) / 10 };
        if (kind) tile.k = kind;
        m.tiles.push(tile);
        taken.push({ x: tile.x, y: tile.y, w, h });
        added++;
      }
      if (added) { if (quiet) setMap(m); else save(m); } // (quiet: while the map is being drawn)
      return added;
    };
    let building = null;
    let busyAsking = false;
    const buildTown = () => {
      const desc = fTown.value.trim();
      if (mapMeta().level === 'inside') { buildRooms(desc); return; }
      if (!desc) { fTown.focus(); say('Describe the place first, e.g. "' + mapThemeOf(mapMeta().theme).eg + '".'); return; }
      if (building) return;
      setMapMeta({ desc });
      const byWords = (why) => {
        const n = applyPlaces(mapPlacesFromWords(desc, mapMeta().level));
        say(n ? '✨ ' + why + ' Made ' + n + ' place' + (n === 1 ? '' : 's') + ' from the words of your description. Drag them to adjust.'
          : why + ' I found no place words (house, market, tavern, forest…) in the description.');
      };
      const id = 'g' + Date.now().toString(36);
      const meta = mapMeta();
      const setting = mapThemeOf(meta.theme).name.replace(/^\S+\s/, '');
      const looks = meta.auto ? mapLookChoices(meta.level) : []; // ✨ the AI also picks the look
      const lead = (meta.auto ? '' : 'Setting: ' + setting + '. ') + (meta.level === 'inside' ? 'This is the inside of ' + meta.name + '. ' : '');
      const pickLook = (aiLook) => { // returns the name of the look now used, when it changed
        const now = mapMeta();
        if (!now.auto) return '';
        const key = aiLook && MAP_THEMES[aiLook] && MAP_THEMES[aiLook].level === now.level ? aiLook : mapThemeGuess(desc, now.level);
        if (!key || key === now.theme) { if (key) setMapMeta({ themeAuto: true, theme: key }); return ''; }
        setMapMeta({ themeAuto: true, theme: key, look: now.look === 'squares' ? 'tiles' : now.look });
        return MAP_THEMES[key].name;
      };
      const names = mapKindNames(meta.level);
      const what = meta.level === 'region' ? 'region: its towns, villages and landmarks' : meta.level === 'inside' ? 'building: its rooms' : 'place: its buildings and spots';
      const kinds = Object.keys(names).map((k) => k + ' = ' + names[k]);
      if (!S.sendCastRequest({ mapgen: { id, desc: lead + desc, have: getMap().tiles.map((t) => t.n), what, kinds, looks } })) { const picked = pickLook(''); if (picked) draw(); byWords('The NovelAI script is not reachable, so the AI was not used.'); return; }
      say('✨ The AI is laying out the town…');
      let n = 0;
      building = setInterval(() => {
        n++;
        if (!S.mapUi) { clearInterval(building); building = null; return; }
        const ans = S.readMapAnswer(id);
        if (!ans && n < 60) { if (n === 12) say('✨ The AI is laying out the town… (if nothing comes, update the NovelAI script to 3.15.0)'); return; }
        clearInterval(building);
        building = null;
        const picked = pickLook(ans && ans.look ? String(ans.look) : '');
        const lookNote = picked ? '🎨 Look chosen from your description: ' + picked + '. ' : '';
        if (ans && Array.isArray(ans.places) && ans.places.length) {
          const made = applyPlaces(ans.places);
          if (picked && !made) draw();
          say(lookNote + (made ? '✨ The AI placed ' + made + ' place' + (made === 1 ? '' : 's') + '. Drag them to adjust; ✏️ Edit changes a single one.' : 'Every place of that description is already on the map.'));
        } else if (ans && ans.look && !ans.err) { draw(); say(lookNote + 'Every place of that description is already on the map.'); }
        else { byWords(ans && ans.err ? 'The AI could not do it (' + ans.err + ').' : 'The AI did not answer.'); if (picked) { draw(); say(lookNote + hint.textContent); } }
      }, 1000);
    };
    // ✨ The first map of a story: nothing is typed – the AI reads the Lorebook and the story and lays the map out.
    const startMap = () => {
      if (building) return;
      const cd = S.readCastData() || (S.lb && S.lb.castData) || null;
      const v = cd && cd.sv ? String(cd.sv).split('.').map(Number) : null;
      if (v && !(v[0] > 3 || (v[0] === 3 && v[1] >= 25))) { say('Your NovelAI script is version ' + cd.sv + ' – import Story Illustrator 3.25.0 so the AI can build the map from the Lorebook.'); return; }
      const id = 's' + Date.now().toString(36);
      const kinds = (level) => { const names = mapKindNames(level); return Object.keys(names).map((k) => k + ' = ' + names[k]); };
      if (!S.sendCastRequest({ mapstart: { id, looksPlace: mapLookChoices('town'), looksRegion: mapLookChoices('region'), kindsPlace: kinds('town'), kindsRegion: kinds('region') } })) {
        say('Can\'t reach the NovelAI script – keep its 🎨 Illustration panel open on the NovelAI page.'); return;
      }
      say('✨ The AI is reading the Lorebook and the story to build the map…');
      let n = 0;
      building = setInterval(() => {
        n++;
        if (!S.mapUi) { clearInterval(building); building = null; return; }
        const ans = S.readMapAnswer(id);
        if (!ans && n < 75) { if (n === 15) say('✨ The AI is reading the Lorebook and the story… (if nothing comes, import Story Illustrator 3.25.0)'); return; }
        clearInterval(building);
        building = null;
        if (!ans || ans.err || !Array.isArray(ans.places) || !ans.places.length) { say('⚠️ The map could not be built' + (ans && ans.err ? ' (' + ans.err + ')' : ': the NovelAI script did not answer') + '. Describe the place in the box and press ✨ Build instead.'); return; }
        const level = ans.level === 'region' ? 'region' : 'town';
        const theme = ans.look && MAP_THEMES[ans.look] && MAP_THEMES[ans.look].level === level ? ans.look
          : mapThemeGuess(String(ans.about || '') + ' ' + String(ans.name || ''), level) || MAP_LEVEL_THEME[level];
        setMapMeta({ level, theme, themeAuto: true, name: String(ans.name || '').trim() || mapMeta().name || 'Map', desc: String(ans.about || '').trim(), look: 'tiles' });
        fTown.value = String(ans.about || '').trim();
        const made = applyPlaces(ans.places);
        const m = getMap();
        const lower = (x) => String(x || '').trim().toLowerCase();
        const known = new Set((Array.isArray(ans.known) ? ans.known : []).map(lower));
        for (const t of m.tiles) if (known.has(lower(t.n))) t.lore = 1; // these have a Lorebook entry already
        const first = m.tiles.find((t) => lower(t.n) === lower(ans.start)) || null;
        if (first) m.here = first.id;
        setMap(m);
        if (first) { movePlayerTo(first); tellPlace(first.n, first.d); }
        selected = ''; editor.style.display = 'none';
        draw();
        say('✨ Built from your Lorebook and the story: ' + (level === 'region' ? 'the region' : 'the place') + ' "' + mapMeta().name + '" as ' + mapThemeOf(theme).name + ', ' + made + ' place' + (made === 1 ? '' : 's') +
          (first ? '. The story is at ' + first.n : '') + '. Drag places to adjust; ✏️ Edit changes one.');
      }, 1000);
    };
    fTown.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); buildTown(); } });
    const bTown = mk('✨ Build town', 'The AI reads the description and makes the places, each at the spot the description gives it', buildTown);
    head2.append(preset, fTown, bTown, look);
    // 🔍 Places the story talks about that are not on the map yet: the AI reads the story, you tick the ones to add.
    let findBox = null;
    const findPlaces = () => {
      if (findBox) { findBox.remove(); findBox = null; }
      if (!S.scriptAtLeast(3, 43)) { say('🔍 Finding places needs Story Illustrator 3.43 or newer – import the latest script.'); return; }
      const meta = mapMeta();
      const st = mapStore();
      const have = [...new Set(mapMine(st).flatMap((r) => [r.name, ...(r.tiles || []).map((t) => t.n)]).filter(Boolean))];
      const names = mapKindNames(meta.level);
      const what = meta.level === 'region' ? 'region: its towns, villages and landmarks' : meta.level === 'inside' ? 'building: its rooms' : 'place: its buildings and spots';
      const id = 'f' + Date.now().toString(36);
      if (!S.sendCastRequest({ mapfind: { id, what, name: meta.name, desc: meta.desc, have, kinds: Object.keys(names).map((k) => k + ' = ' + names[k]) } })) { say('Can\'t reach the NovelAI script – keep its 🎨 Illustration panel open on the NovelAI page.'); return; }
      bFind.disabled = true;
      say('🔍 Reading the story for places that are not on the map yet…');
      const mapId = meta.id;
      let n = 0;
      const t = setInterval(() => {
        n++;
        if (!S.mapUi) { clearInterval(t); return; }
        const ans = S.readMapAnswer(id);
        if (!ans && n < 75) return;
        clearInterval(t);
        bFind.disabled = false;
        if (!ans || ans.err) { say('🔍 Could not look' + (ans && ans.err ? ': ' + ans.err : ': the NovelAI script did not answer') + '.'); return; }
        const list = (Array.isArray(ans.places) ? ans.places : []).filter((p) => p && p[0] && !getMap().tiles.some((x) => x.n.toLowerCase() === String(p[0]).toLowerCase()));
        if (!list.length) { say('🔍 No new places in the story for this map – everything it talks about is already here.'); return; }
        if (mapNow() !== mapId) { const s2 = mapStore(); useMap(s2, mapId); draw(); }
        const box = d.createElement('div');
        box.className = 'nai-il-map-fight nai-il-find';
        for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup']) box.addEventListener(ev, (e) => e.stopPropagation());
        const h = d.createElement('b');
        h.textContent = '🔍 New places in the story';
        const note = d.createElement('div');
        note.className = 'log';
        note.textContent = 'Not on ' + (meta.name ? '"' + meta.name + '"' : 'this map') + ' yet. Tick the ones to add – they land on free spots, drag them where they belong.';
        box.append(h, note);
        const ticks = list.map((p) => {
          // our own tick, not a checkbox: NovelAI's page styles its checkboxes, which stretched them across the card
          const r = d.createElement('div');
          r.className = 'find-row on';
          r.setAttribute('role', 'checkbox');
          const c = { checked: true };
          const mark = d.createElement('span');
          mark.className = 'tick';
          mark.textContent = '✓';
          r.addEventListener('click', () => { c.checked = !c.checked; r.classList.toggle('on', c.checked); r.setAttribute('aria-checked', String(c.checked)); });
          r.setAttribute('aria-checked', 'true');
          const tx = d.createElement('span');
          tx.className = 'what';
          const nm = d.createElement('strong');
          nm.textContent = mapIconFor(String(p[0]) + ' ' + String(p[1] || '')) + ' ' + p[0];
          const ds = d.createElement('small');
          ds.textContent = [p[5], p[6] ? '📖 ' + p[6] : ''].filter(Boolean).join(' · ');
          tx.append(nm, ds);
          r.append(mark, tx);
          box.appendChild(r);
          return { c, p };
        });
        const row = d.createElement('div');
        row.className = 'row';
        const close = () => { box.remove(); findBox = null; };
        row.append(mk('＋ Add the ticked ones', 'Put them on this map', () => {
          const pick = ticks.filter((x) => x.c.checked).map((x) => x.p.slice(0, 6));
          close();
          if (!pick.length) { say('Nothing ticked – nothing added.'); return; }
          const made = applyPlaces(pick);
          say('🔍 Added ' + made + ' place' + (made === 1 ? '' : 's') + ' from the story: ' + pick.map((x) => x[0]).join(', ') + '. Drag them where they belong; ✏️ Edit changes one.');
        }), mk('Close', '', close));
        row.firstChild.classList.add('ok');
        box.appendChild(row);
        box._parent = board;
        board.appendChild(box);
        findBox = box;
        say('🔍 Found ' + list.length + ' place' + (list.length === 1 ? '' : 's') + ' in the story that ' + (list.length === 1 ? 'is' : 'are') + ' not on the map.');
      }, 1000);
    };
    const bFind = mk('🔍 Find in story', 'The AI reads the story and lists the places it talks about that are not on this map yet – you choose which to add', findPlaces);
    head2.insertBefore(bFind, look);

    const addPlace = () => {
      const name = fName.value.trim();
      if (!name) { fName.focus(); say('Type the name of the place first.'); return; }
      const m = getMap();
      if (m.tiles.some((t) => t.n.toLowerCase() === name.toLowerCase())) { say('"' + name + '" is already on the map.'); return; }
      const desc = fDesc.value.trim();
      applyPlaces([[name, '', 0, 0, 'M', desc]]); // lands on the free spot nearest the middle
      fName.value = '';
      fDesc.value = '';
      say('Added "' + name + '". Drag it where it belongs.' + (desc ? ' ' + sendLore(name, desc) : ''));
    };
    // 📚 hands the place to the NovelAI scripts, which make the Lorebook entry
    // Sets a note on one place of one map (the map shown may have changed in between).
    const noteTile = (mapId, tileId, change) => {
      const st = mapStore();
      const rec = st.list.find((x) => x.id === mapId);
      const tt = rec && (rec.tiles || []).find((x) => x.id === tileId);
      if (tt) { Object.assign(tt, change); S.GM_setValue('maps', st); }
    };
    const sendLore = (name, desc) => {
      if (mapMeta().level === 'inside') return ''; // rooms get no Lorebook entry – the description only shapes the drawing
      if (!S.sendCastRequest({ lore: { type: 'location', name, desc, update: true } })) return '📚 Not sent to the Lorebook: ' + S.CAST_MISSING;
      const meta = mapMeta();
      const tt = getMap().tiles.find((x) => x.n.toLowerCase() === name.toLowerCase());
      if (tt) noteTile(meta.id, tt.id, { lore: 1 });
      return '📚 Sent to the Lorebook – the entry is being written, or updated if the place already has one (see the script\'s status line).';
    };
    // 📚 Does this place have a Lorebook entry? Asks the NovelAI script; null = it did not say (older script).
    const loreKnown = (name) => new Promise((resolve) => {
      const id = 'c' + Date.now().toString(36);
      if (!S.sendCastRequest({ lorecheck: { id, name } })) { resolve(true); return; } // script not reachable: nothing to ask
      let n = 0;
      const timer = setInterval(() => {
        n++;
        const ans = S.readMapAnswer(id);
        if (!ans && n < 12) return;
        clearInterval(timer);
        resolve(ans ? !!ans.has : null);
      }, 250);
    });
    const LORE_WAIT = { first: 4000, every: 3000, tries: 20 }; // ms – about a minute at most before going anyway
    // The box that asks for a few words about a place that has no Lorebook entry yet.
    let askInp = null; // the text box of a Lorebook question, while one is on screen
    const asking = () => !!askInp && askInp.isConnected && editor.style.display !== 'none';
    const askLore = (mapId, t, done) => {
      selected = '';
      editor.textContent = '';
      editor.style.display = 'flex';
      const text = d.createElement('label');
      text.style.cssText = 'flex:1 1 100%;text-align:center;opacity:1;font-size:13px';
      text.textContent = '📚 "' + t.n + '" has no Lorebook entry yet. Describe it in a few words – the Lorebook Builder writes the entry from your idea, and you go there as soon as it is written:';
      const inp = d.createElement('input');
      inp.type = 'text';
      inp.placeholder = 'e.g. small wooden cottage at the edge of town, always smells of fish';
      inp.value = t.d || '';
      inp.style.flex = '3 1 260px';
      askInp = inp;
      const finish = (msg, made) => { askInp = null; editor.style.display = 'none'; editor.textContent = ''; if (msg) say(msg); if (done) done(!!made); };
      const create = () => {
        const desc = inp.value.trim();
        if (!desc) { inp.focus(); say('Type a few words first – or press Skip.'); return; }
        if (!S.sendCastRequest({ lore: { type: 'location', name: t.n, desc, update: true } })) { say('📚 Not sent to the Lorebook: ' + S.CAST_MISSING); return; }
        noteTile(mapId, t.id, { d: desc, lore: 1 });
        finish('📚 Sent – the Lorebook Builder is writing the entry for "' + t.n + '".', true);
        if (S.mapUi) draw();
      };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); create(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(''); } });
      const bGo = mk('📚 Create entry', 'The Lorebook Builder writes the entry from these words', create);
      bGo.classList.add('on');
      const bSkip = mk('Skip', 'Go without an entry – it asks again the next time you go there', () => finish(''));
      const bNever = mk('Not for this place', 'Never ask again for this place', () => { noteTile(mapId, t.id, { lore: 'no' }); finish('"' + t.n + '" will not be asked about again.'); });
      editor.append(text, inp, bGo, bSkip, bNever);
      setTimeout(() => inp.focus(), 50);
    };
    for (const f of [fName, fDesc]) f.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addPlace(); } });
    const bAdd = mk('＋ Add', 'Add this place to the map', addPlace);
    const bHere = mk('📍 Add where I am', 'Add the current location of the scene', () => {
      const cd = S.readCastData() || (S.lb && S.lb.castData) || null;
      const loc = String((cd && cd.loc) || '').split(',')[0].trim();
      if (!loc) { say('The script has not found a location yet – type the name instead.'); return; }
      fName.value = loc.charAt(0).toUpperCase() + loc.slice(1);
      addPlace();
    });
    const bEdit = mk('✏️ Edit', 'Change names, icons, colors, sizes, what a click sends – or delete places', () => {
      editing = !editing;
      if (editing && deleting) { deleting = false; bDelete.classList.remove('on'); board.classList.remove('deleting'); }
      selected = '';
      bEdit.classList.toggle('on', editing);
      editor.style.display = 'none';
      edReset(); say(editing ? (B ? (B.town ? HINT_TED : HINT_PLAN) : HINT_EDIT) : B ? (B.town ? HINT_TOWN : HINT_IN) : HINT_GO);
      draw();
    });
    // 🗑 Delete buildings: a mode – each click on a place asks, then removes it with the maps inside it
    let deleting = false;
    const removeTile = (id) => { // → the removed place, or null
      const st = mapStore();
      const rec = mapRec(st);
      const t = rec && (rec.tiles || []).find((x) => x.id === id);
      if (!t) return null;
      const gone = t.sub ? [t.sub] : [];
      for (let grew = true; grew;) { grew = false; for (const r of st.list) if (r.parent && gone.includes(r.parent) && !gone.includes(r.id)) { gone.push(r.id); grew = true; } }
      rec.tiles = rec.tiles.filter((x) => x.id !== id);
      if (rec.here === id) rec.here = '';
      st.list = st.list.filter((x) => !gone.includes(x.id));
      for (const k of Object.keys(st.link)) if (gone.includes(st.link[k])) st.link[k] = rec.id;
      S.GM_setValue('maps', st);
      return t;
    };
    const askRemove = (t) => {
      const bz = S.bizGet?.();
      const mine = bz && bz.at && bz.at.tile === t.id;
      const inside = t.sub && mapStore().list.some((r) => r.id === t.sub);
      if (!view0.confirm('Delete "' + t.n + '" from the map' + (inside ? ', with the map inside it' : '') + '?' + (mine ? '\n\nIt is your ' + S.bizKind?.(bz).n.toLowerCase() + ' – the business stays open and gets a new building when you open its card. To close it, use 🗑 Close it down there.' : '') + '\n\nThis cannot be undone.')) return false;
      removeTile(t.id);
      if (mine) { bz.at = null; ownSet('biz', bz); }
      say('🗑 Removed "' + t.n + '" from the map.' + (deleting ? ' Click another place to delete it, or 🗑 Delete again to stop.' : ''));
      draw();
      return true;
    };
    const bDelete = mk('🗑 Delete', 'Delete buildings: click this, then click a place on the map to remove it (it asks first)', () => {
      deleting = !deleting;
      if (deleting && editing) { editing = false; bEdit.classList.remove('on'); edReset(); }
      selected = ''; editor.style.display = 'none';
      bDelete.classList.toggle('on', deleting);
      board.classList.toggle('deleting', deleting);
      say(deleting ? '🗑 Click a place to delete it – it asks first. Press 🗑 Delete again to stop.' : HINT_GO);
      draw();
    });
    const bClose = mk('✕', 'Close the map', () => closeMap());
    const bOut = mk('🔎 Zoom out', 'Go to the wider map this one lies in – the place for a building, the region for a place. It is made the first time', () => {
      const problem = mapZoomOut();
      selected = ''; editor.style.display = 'none';
      say(problem || 'Zoomed out. This map is now one place here – add the others around it. 🔍 on a place opens its own map.');
      draw();
    });
    const fillCrumbs = () => {
      title.textContent = '';
      const path = mapPath();
      if (!path.length) { title.textContent = '🗺 Map'; return; }
      path.forEach((p, k) => {
        if (k) { const sep = d.createElement('span'); sep.textContent = '›'; sep.style.opacity = '.6'; title.appendChild(sep); }
        const last = k === path.length - 1;
        const b = d.createElement(last ? 'span' : 'button');
        b.textContent = MAP_LEVELS[p.level].icon + ' ' + p.name;
        if (!last) { b.type = 'button'; b.title = 'Back to ' + p.name; b.style.cssText = 'padding:4px 8px;font-size:12px'; b.addEventListener('click', () => { const st = mapStore(); useMap(st, p.id); selected = ''; editor.style.display = 'none'; say(HINT_GO); draw(); }); }
        title.appendChild(b);
      });
      bOut.style.display = MAP_WIDER[mapMeta().level] || mapMeta().parent ? '' : 'none';
    };
    // which map: pick another, start a new one, rename or delete
    const pick = d.createElement('select');
    pick.title = 'Which map this story uses';
    pick.style.cssText = 'font:13px sans-serif;padding:7px 6px;border-radius:8px;border:1px solid rgba(255,255,255,.28);background:#0e111b;color:#fff;max-width:170px';
    const view = win || (inVnWindow ? S.lb.win : window);
    const fillPick = () => {
      const st = mapStore();
      const cur = mapRec(st);
      pick.textContent = '';
      const opt = (v, t) => { const o = d.createElement('option'); o.value = v; o.textContent = t; pick.appendChild(o); return o; };
      const mine = mapMine(st);
      if (!mine.length) opt('', 'Map 1 (new)');
      // maps inside other maps are listed under them
      const walk = (parent, depth) => {
        for (const r of mine) {
          const p = r.parent && mine.some((x) => x.id === r.parent) ? r.parent : '';
          if (p !== parent || depth > 5) continue;
          opt(r.id, '\u00a0\u00a0'.repeat(depth) + (depth ? '└ ' : '') + MAP_LEVELS[MAP_LEVELS[r.level] ? r.level : 'town'].icon + ' ' + r.name + ' (' + (r.tiles || []).length + ')');
          walk(r.id, depth + 1);
        }
      };
      walk('', 0);
      opt('+new', '＋ New empty map');
      for (const r of mapOthers(st).slice(-8)) opt('copy:' + r.id, '📥 Copy "' + r.name + '" (' + (r.tiles || []).length + ') from another story');
      if (cur) { opt('+rename', '✏️ Rename this map…'); opt('+delete', '🗑 Delete this map…'); }
      pick.value = cur ? cur.id : '';
    };
    pick.addEventListener('change', () => {
      const st = mapStore();
      const cur = mapRec(st);
      const v = pick.value;
      if (v === '+new') {
        const rec = { id: 'm' + Date.now().toString(36), name: 'Map ' + (mapMine(st).length + 1), tiles: [], here: '', story: S.storyKey() || '' };
        st.list.push(rec);
        useMap(st, rec.id);
        say('New empty map "' + rec.name + '" for this story. The other maps are kept in the list.');
      } else if (v.indexOf('copy:') === 0) {
        const top = mapCopyTree(st, v.slice(5));
        if (top) { useMap(st, top.id); say('📥 "' + top.name + '" was copied into this story. Changes here do not touch the other story\'s map.'); }
      } else if (v === '+rename' && cur) {
        const name = String(view.prompt('Name of this map:', cur.name) || '').trim();
        if (name) { cur.name = name; S.GM_setValue('maps', st); }
      } else if (v === '+delete' && cur) {
        const gone = [cur.id]; // with every map inside it
        for (let grew = true; grew;) { grew = false; for (const r of st.list) if (r.parent && gone.includes(r.parent) && !gone.includes(r.id)) { gone.push(r.id); grew = true; } }
        if (view.confirm('Delete the map "' + cur.name + '" with its ' + (cur.tiles || []).length + ' places' + (gone.length > 1 ? ' and the ' + (gone.length - 1) + ' map' + (gone.length > 2 ? 's' : '') + ' inside it' : '') + '? This cannot be undone.')) {
          const up = cur.parent && st.list.find((x) => x.id === cur.parent);
          if (up) for (const t of up.tiles || []) if (t.sub === cur.id) delete t.sub;
          st.list = st.list.filter((x) => !gone.includes(x.id));
          for (const k of Object.keys(st.link)) if (gone.includes(st.link[k])) delete st.link[k];
          st.last = up ? up.id : st.list.length ? st.list[st.list.length - 1].id : '';
          S.GM_setValue('maps', st);
          say('Deleted "' + cur.name + '".');
        }
      } else if (v && st.list.some((x) => x.id === v)) {
        useMap(st, v);
        say('This story now uses "' + st.list.find((x) => x.id === v).name + '".');
      }
      selected = '';
      editor.style.display = 'none';
      draw();
    });
    const bPeople = mk('👥 People', 'Puts a few random people on this map, each with a name nobody else has. Click one to talk – it is sent as your turn', () => addPeople());
    const bBeasts = mk('🐾 Creatures', 'Puts a few creatures of the wild on this map – what lives in a forest, a cave, a swamp…, each with the class that fits it (a bear is a Warrior, a wolf an Assassin)', () => addBeasts());
    const bDz = mk('☠ Dungeon', 'Hostile ground: a place full of creatures and hostile people who attack when you come close. The AI decides it by itself the first time you go to a place (from its Lorebook entry and the story). Click to make this map a dungeon – or a safe place again', () => dzToggle());
    const bCast = mk('📚 Cast', 'Puts the characters of your Lorebook on this map: pick who stands here, then click one to talk', () => pickCast());
    head.append(title, bOut, pick, fName, fDesc, bAdd, bHere, bPeople, bBeasts, bDz, bCast, bEdit, bDelete, bClose);

    const openEditor = (id) => {
      const m = getMap();
      const t = m.tiles.find((x) => x.id === id);
      if (!t) { editor.style.display = 'none'; return; }
      selected = id;
      editor.textContent = '';
      editor.style.display = 'flex';
      const lab = (text) => { const l = d.createElement('label'); l.textContent = text; return l; };
      const inp = (value, ph, flex) => { const i = d.createElement('input'); i.type = 'text'; i.value = value; i.placeholder = ph; i.style.flex = flex; return i; };
      const iName = inp(t.n, 'Name', '1 1 130px');
      const iIcon = inp(t.ic || '', '🏠', '0 0 48px');
      iIcon.maxLength = 4;
      const iMsg = inp(t.msg || '', 'What a click sends – empty = "go to ' + t.n + '"  ({name} = the name)', '2 1 220px');
      const iDesc = inp(t.d || '', 'Short description – e.g. small stone house with a blue roof (drawn that way, and used for the Lorebook)', '2 1 220px');
      const iKind = d.createElement('select');
      iKind.title = 'What is drawn for this place in the "drawn town" look';
      iKind.style.cssText = 'font:13px sans-serif;padding:6px;border-radius:8px;border:1px solid rgba(255,255,255,.28);background:#0e111b;color:#fff';
      const lvl = mapMeta().level;
      const kn = mapKindNames(lvl);
      { const o = d.createElement('option'); o.value = ''; o.textContent = 'Automatic (' + kn[mapKindOf({ n: t.n }, lvl)] + ')'; iKind.appendChild(o); }
      for (const k of Object.keys(kn)) { const o = d.createElement('option'); o.value = k; o.textContent = kn[k]; iKind.appendChild(o); }
      iKind.value = kn[t.k] ? t.k : '';
      const sw = d.createElement('span');
      sw.style.cssText = 'display:inline-flex;gap:4px;align-items:center';
      let color = t.c;
      for (const c of MAP_COLORS) {
        const b = mk('', 'Color', () => { color = c; [...sw.children].forEach((x) => x.classList.toggle('on', x === b)); });
        b.className = 'nai-il-map-sw' + (c === color ? ' on' : '');
        b.style.background = c;
        sw.appendChild(b);
      }
      let size = t.s || 'm';
      const sizes = d.createElement('span');
      sizes.style.cssText = 'display:inline-flex;gap:4px';
      for (const k of ['s', 'm', 'l'].concat(size === 'xl' ? ['xl'] : [])) {
        const b = mk(k.toUpperCase(), 'Size', () => { size = k; [...sizes.children].forEach((x) => x.classList.toggle('on', x === b)); });
        if (k === size) b.classList.add('on');
        sizes.appendChild(b);
      }
      const iFl = d.createElement('select'); iFl.style.cssText = iKind.style.cssText; iFl.title = 'Which floor this room is on (three at most). The stairs come by themselves';
      for (const f of [-1, 0, 1, 2]) { const o = d.createElement('option'); o.value = f; o.textContent = INT.FLOOR_NAME[f]; iFl.appendChild(o); }
      iFl.value = bOf.has(id) ? bOf.get(id) : 0;
      const apply = () => {
        const mm = getMap();
        const tt = mm.tiles.find((x) => x.id === id);
        if (!tt) return;
        if (B) { edKeep(); if (Number(iFl.value) !== (bOf.get(id) || 0)) tt.fl = Number(iFl.value); }
        const name = iName.value.trim();
        if (!name) { say('The place needs a name.'); return; }
        Object.assign(tt, { n: name, ic: iIcon.value.trim() || mapIconFor(name), msg: iMsg.value.trim(), d: iDesc.value.trim(), c: color, s: size, k: iKind.value });
        selected = '';
        editor.style.display = 'none';
        save(mm);
        say('Saved "' + name + '".');
      };
      for (const i of [iName, iIcon, iMsg, iDesc]) i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } });
      let sure = false;
      const bDel = mk('🗑 Delete', 'Remove this place from the map', () => {
        if (!sure) { sure = true; bDel.textContent = 'Delete – sure?'; return; }
        const bz = S.bizGet?.();
        if (B) edKeep();
        removeTile(id);
        if (bz && bz.at && bz.at.tile === id) { bz.at = null; ownSet('biz', bz); }
        selected = '';
        editor.style.display = 'none';
        draw();
        say('Removed "' + t.n + '" from the map.');
      });
      const bSave = mk('💾 Save', 'Save the changes', apply);
      bSave.classList.add('on');
      const bLore = mk('📚 Update Lorebook', 'Send this place and its description to the Lorebook: a new entry is made, or the existing entry of this place is updated with the description', () => {
        const name = iName.value.trim();
        if (!name) { say('The place needs a name.'); return; }
        const desc = iDesc.value.trim();
        const mm = getMap();
        const tt = mm.tiles.find((x) => x.id === id);
        if (tt && tt.d !== desc) { tt.d = desc; setMap(mm); } // keep what was typed
        say(sendLore(name, desc));
      });
      editor.append(lab('Name'), iName, lab('Drawn as'), iKind, lab('Icon'), iIcon, sw, sizes, lab('About'), iDesc, lab('Sends'), iMsg);
      if (lvl !== 'inside') editor.append(bLore); else if (B) editor.append(lab('Floor'), iFl); // rooms have no Lorebook entry
      editor.append(bSave, bDel);
      draw();
    };

    // Going to a place: by a click on it, or by walking the dot next to it and pressing E.
    const visit = (t) => {
      movePlayerTo(t);
    const meta0 = mapMeta();
    const travel = () => {
      const problem = travelTo(t);
      if (problem) { say(problem); return; }
      expectReaction();
      tellPlace((meta0.level === 'inside' && meta0.name ? meta0.name + ' – ' : '') + t.n, t.d);
      { // ☠ the first time you go to a place the AI reads what it is: hostile ground gets its map and its dwellers, and you are in it
        const st = mapStore();
        const here = st.list.find((x) => x.id === meta0.id);
        const tt = here && (here.tiles || []).find((x) => x.id === t.id);
        const bz = S.bizGet?.();
        if (S.startFight && tt && tt.dz === undefined && !tt.sub && MAP_DEEPER[meta0.level] && !dzOf(here) && !(bz && bz.at && bz.at.tile === t.id)) dzAsk({ parentId: meta0.id, tileId: t.id, name: t.n, desc: t.d || '', inside: meta0.name, level: MAP_DEEPER[meta0.level] }, (res, rec) => {
          if (!res.on || !rec) return;
          const st2 = mapStore();
          const cur = mapRec(st2);
          if (!cur || cur.id !== meta0.id || cur.here !== t.id) return; // you went on meanwhile: the place is marked ☠ on the map
          useMap(st2, rec.id);
          if (S.mapUi && S.mapUi.el === el) draw();
        });
      }
      afterAct('🚶 Going to ' + t.n + '…'); // its own window – or the map with the story beside it – stays open
    };
    const go = (ask) => {
      if (!ask) { travel(); return; }
      // 📚 a place without a Lorebook entry: ask for a few words first, and go there only once the entry is written,
      // so the story already knows the place when Selka arrives (Skip goes at once, without an entry)
      draw();
      askLore(meta0.id, t, (made) => {
        if (!S.mapUi || S.mapUi.el !== el) return;
        if (!made) { travel(); return; }
        say('📚 Writing the Lorebook entry for "' + t.n + '" – you go there as soon as it is ready…');
        let n = 0;
        const wait = () => {
          if (!S.mapUi || S.mapUi.el !== el) return;
          loreKnown(t.n).then((has) => {
            n++;
            if (has === true || has === null) { travel(); return; } // written (or an older script that cannot tell)
            if (n >= LORE_WAIT.tries) { say('📚 The entry for "' + t.n + '" is taking long – going there now.'); travel(); return; }
            (el.ownerDocument.defaultView || window).setTimeout(wait, LORE_WAIT.every);
          });
        };
        (el.ownerDocument.defaultView || window).setTimeout(wait, LORE_WAIT.first);
      });
    };
    // rooms never get a Lorebook entry; places already sent or switched off are not asked about
    if (meta0.level === 'inside' || t.lore || busyAsking) { go(false); return; }
    busyAsking = true;
    say('📚 Looking up "' + t.n + '" in the Lorebook…');
    loreKnown(t.n).then((has) => {
      busyAsking = false;
      if (!S.mapUi) return;
      if (has === true) noteTile(meta0.id, t.id, { lore: 1 });
      go(has !== true);
    });
    };

    // 👥 People: random passers-by on the map. Click one (or walk up and press E) to talk; drag to move.
    let nearNpc = null;
    let card = null;
    const closeCard = () => { if (card) { card.remove(); card = null; } };
    const savePeople = (list) => setMapMeta({ people: list });
    const placeFor = (q) => { // the place this person stands next to, for the first mention in the story
      if (B) { const at = wander.get(q.id) || q, i = B.roomAt(...bPx(at.x, at.y)); return i < 0 ? '' : ' ' + B.plan.rooms[i].in; }
      let best = null, bestD = 26;
      for (const t of getMap().tiles) { const at = doorOf(t); const dist = Math.hypot(at.x - q.x, (at.y - q.y) / 1.2); if (dist < bestD) { bestD = dist; best = t; } }
      if (!best) return '';
      const lv = mapMeta().level;
      const the = lv === 'region' || /'s\b|^the /i.test(best.n) ? '' : 'the ';
      return (lv === 'inside' ? ' in ' : lv === 'region' ? ' on the road near ' : ' near ') + the + best.n;
    };
    const personSend = (q, what) => {
      const story = S.vnInputMode() === 'storyteller';
      const an = /^[aeiou]/i.test(q.job) ? 'an ' : 'a ';
      const who = q.met ? q.n : q.lore ? q.n + placeFor(q) : q.n + ', ' + an + q.job + placeFor(q) + ',';
      const pron = q.g === 'f' ? 'her' : q.g === 'm' ? 'him' : 'them';
      let text = what === 'look' ? 'take a good look at ' + who.replace(/,$/, '') : q.met ? 'talk to ' + q.n : 'walk up to ' + who + ' and talk to ' + pron;
      const errand = what === 'talk' ? questFor(q) : null; // 💬 📦 this is who a quest sent you to
      if (errand && errand.kind === 'deliver') text = 'walk up to ' + q.n + ' and give ' + pron + ' ' + (errand.item || 'what you were asked to bring');
      else if (errand) text = 'walk up to ' + q.n + ' and talk to ' + pron + ', as you were asked to';
      if (story) text = 'You ' + text + '.';
      const ctl = S.findTurnControls(S.liveViewer());
      const kind = story && ctl && ctl.buttons.write ? 'write' : 'do';
      closeCard();
      if (!S.sendTurn(S.liveViewer(), text, kind)) { say('Can\'t find the ✍️ Your turn box – update the NovelAI script and keep its 🎨 Illustration panel open.'); return; }
      expectReaction();
      const list = mapPeople();
      const mine = list.find((x) => x.id === q.id);
      if (mine) { mine.met = 1; savePeople(list); }
      { const at = wander.get(q.id) || q; pos.x = Math.max(1.5, Math.min(98.5, at.x + 2.6)); pos.y = at.y; if (B) { const c = bPx(at.x, at.y); [pos.x, pos.y] = bPc(...bFree(c[0] + 24, c[1])); } pos.map = mapMeta().id; walkTo = null; savePlayer(); }
      const got = errand ? questDeliver(errand.id) : null;
      afterAct(got ? '📜 Quest done: ' + got.quest.title + '! +' + got.money + ' 💰, +' + got.exp + ' exp' + (got.lvlUp ? ' – ⬆ Level ' + got.lvlUp + '!' + (got.learned.length ? ' New spell: ' + got.learned.join(', ') + '.' : '') : '.')
        : (what === 'look' ? '👀 Looking at ' : '💬 Talking to ') + q.n + '…');
    };
    const openCard = (q, dot) => {
      closeCard();
      card = d.createElement('div');
      card.className = 'nai-il-map-card';
      const at0 = wander.get(q.id) || q, at = B ? bToView(at0.x, at0.y) : at0;
      card.style.left = Math.max(2, Math.min(60, at.x - 14)) + '%';
      if (at.y > 55) card.style.bottom = (100 - at.y + 4) + '%'; else card.style.top = (at.y + 5) + '%';
      for (const ev of ['click', 'pointerdown', 'pointerup']) card.addEventListener(ev, (e) => e.stopPropagation());
      const nm = d.createElement('div');
      const face = d.createElement('div');
      face.className = 'face';
      face.appendChild(spriteCanvas());
      if (q.beast) { face.firstChild.style.display = 'none'; face.appendChild(Object.assign(d.createElement('span'), { className: 'emo', textContent: ((S.BEAST_BY || {})[q.beast] || {}).icon || '🐾' })); } else mapSpriteDraw(face.firstChild, lookOf(q), 'down', 0);
      card.appendChild(face);
      nm.innerHTML = '<b></b> <span></span>';
      nm.firstChild.textContent = q.n;
      nm.lastChild.textContent = '· ' + (q.beast ? S.beastLabel?.(q) + ' · ' + beastClass(q).icon + ' ' + beastClass(q).n + ' – a creature of the wild' : questFor(q) ? '❗ ' + questFor(q).title : q.hostile ? (q.boss ? '👑 ' + q.job + ' – rules this place' : '☠ ' + q.job + ' – hostile') + ' (💪 ' + (q.s || 1) + ')' : q.foe ? '⚔ ' + q.job + ' – quest enemy' : q.party ? '🛡 in your party – fights at your side' : q.temp ? '👣 with you in this scene' : (q.lore ? '📚 from the Lorebook' : q.job) + (q.met ? ' · met' : ''));
      { const fate = S.fateOf?.(q.n); if (fate) nm.lastChild.textContent += ' · ' + fate; } // 🧠 what became of them after a fight
      const row = d.createElement('div');
      row.className = 'row';
      row.append(
        questFor(q) ? mk(questFor(q).kind === 'deliver' ? '📦 Hand over ' + (questFor(q).item || 'the delivery') : '💬 Talk (quest)', 'Finishes the quest "' + questFor(q).title + '": +' + ERRAND[questFor(q).kind].money + ' money, +' + ERRAND[questFor(q).kind].exp + ' exp', () => personSend(q, 'talk'))
          : mk('💬 Talk', 'Sends "talk to ' + q.n + '" as your turn', () => personSend(q, 'talk')),
        mk('👀 Look', 'Sends "take a good look at ' + q.n + '" as your turn', () => personSend(q, 'look')),
        q.foe ? '' : mk('🎯 Try…', 'Try something with ' + q.n + ' that is not a fight – persuade (💬 Charisma), steal from (🤸 Dexterity), outwit (🧠 Intelligence), overpower (💪 Strength). Played as the timing game; winning gives that stat experience', () => tryHere(q)),
        ...(S.personActs?.(q, { d, say, tryHost, close: closeCard, people: () => mapPeople().map((x) => ({ ...x })) }) || []), // 🗺 an add-on's own (a visitor to show around…)
        q.temp || q.visit ? '' : mk('⚔️ Fight (' + foeLine(q).short + ')', q.n + ': ' + foeLine(q).long + (partyNow(q).length ? '. With you: ' + partyNow(q).map((x) => x.n + ' ' + TYPES[x.type][1]).join(', ') : '') + '. Win: +' + RPG.reward(foeStr(q)) + ' money. Lose: half your money', () => startFightHere(q)),
        ...(q.temp || q.visit ? [] : gangOf(q).slice(0, RPG.gang.length - 1).map((x, k) => mk('👥 Fight ' + (k + 2) + ' at once', 'Take on ' + q.n + ' and ' + (k + 1) + ' more ' + (k ? questPlural({ count: 2, enemy: q.job }) : q.job) + ' together. In a group each has ' + Math.round(RPG.gang[k + 1] * 100) + '% of their HP and damage, they all hit every round – and the win pays ×' + RPG.gangPay[k + 1], () => startFightHere(q, k + 2)))),
        q.party ? mk('👋 Part ways', q.n + ' leaves your party (you can ask again later)', () => partWays(q))
          : q.lore && !q.beast && !q.hostile && !q.foe && !q.visit && !questFor(q) ? mk('🤝 Ask to follow', 'Ask ' + q.n + ' to come with you: in your party they walk with you on every map and fight at your side (up to ' + PARTY.max + '). The AI reads who they are and how the story stands – they may say no', () => askFollow(q)) : '',
        !q.party && q.lore && followNo.has(q.n.toLowerCase()) ? mk('💬 Persuade to follow', q.n + ' said no – change their mind with 💬 Charisma', () => persuadeFollow(q)) : '',
        q.temp && !q.party ? mk('📌 Lives here', 'Keep ' + q.n + ' on this map, also when the story moves on', () => { pinPerson(q, wander.get(q.id) || q); closeCard(); draw(); say('📌 ' + q.n + ' stays on this map now. Drag to move.'); }) : '',
        q.lore || q.dz ? '' : mk('🎲 Other', q.beast ? 'Another creature of this place instead' : 'Another random person here: new name and occupation', () => {
          const list = mapPeople();
          const mine = list.find((x) => x.id === q.id);
          if (mine && q.beast) {
            const nb = S.newBeast?.(S.mapBiomes?.(mapRec(mapStore())), mapNamesTaken());
            if (!nb) { say('No other creature fits here.'); return; }
            Object.assign(mine, { n: nb.n, beast: nb.beast, job: nb.job, s: nb.s, met: 0 });
            savePeople(list);
            closeCard(); draw();
            say('🎲 Now it is ' + S.beastLabel?.(mine).split(' ')[0] + ' ' + mine.n + '.');
            return;
          }
          const meta = mapMeta();
          const fresh = mapNewPerson(meta.theme, meta.level, mapNamesTaken());
          if (!mine || !fresh) { say('No free names left.'); return; }
          Object.assign(mine, { n: fresh.n, g: fresh.g, job: fresh.job, c: fresh.c, met: 0 });
          savePeople(list);
          closeCard(); draw();
          say('🎲 Now it is ' + mine.n + ', ' + mine.job + '.');
        }),
        q.temp ? '' : mk('🗑', 'Remove ' + q.n + ' from the map', () => { savePeople(mapPeople().filter((x) => x.id !== q.id)); closeCard(); draw(); say(q.n + ' left the map.'); }),
        q.temp ? '' : mk('🧹 All', 'Remove everyone from this map', () => { savePeople([]); closeCard(); draw(); say('Everyone left this map. 👥 People brings new ones.'); }));
      card.append(nm, row);
      board.appendChild(card);
    };
    // ⚔️ Fights on the map (the fight itself is shared with the scene view): the numbers, and a fight against a person.
    // 📜 Quests on the map: the list under the numbers, and the enemies as people of this map.
    const questBox = d.createElement('div');
    questBox.className = 'nai-il-map-quests';
    for (const ev of ['click', 'pointerdown', 'pointerup']) questBox.addEventListener(ev, (e) => e.stopPropagation());
    const showQuests = () => {
      questBox.textContent = '';
      for (const q of questsOpen()) {
        const r = d.createElement('div');
        const a = d.createElement('span');
        if (questIsErrand(q)) {
          a.textContent = (q.kind === 'deliver' ? '📦 ' : '💬 ') + q.title;
          a.title = (q.giver ? 'From ' + q.giver + '. ' : '') + q.who + ' is marked ❗ on the map – walk up and ' + (q.kind === 'deliver' ? 'hand over ' + (q.item || 'the delivery') : 'talk') + '. Reward: +' + ERRAND[q.kind].money + ' money, +' + ERRAND[q.kind].exp + ' exp';
        } else {
          a.textContent = '📜 ' + q.title + ' · ' + (q.count - q.left) + '/' + q.count;
          a.title = (q.giver ? 'From ' + q.giver + '. ' : '') + q.left + ' ' + (q.left > 1 ? questPlural(q) : q.enemy) + ' (💪 ' + q.str + ') left on the map – click one and fight. All beaten: +' + QUEST.bonus(q) + ' money';
        }
        r.append(a, mk('✖', 'Give this quest up – what it put on the map leaves', (e) => { e.stopPropagation(); questDrop(q.id); }));
        questBox.appendChild(r);
      }
      { const nr = newsOpen(); // 📯 the news quest: a place to clear
        if (nr) { const q = nr.danger.quest; const r = d.createElement('div'); const a = d.createElement('span');
          a.textContent = '☠ ' + q.title + ' · ' + nr.name;
          a.title = (q.giver.n ? 'From ' + q.giver.n + (q.giver.job ? ' (' + q.giver.job + ')' : '') + '. ' : '') + q.news + ' – ' + newsGoal(q, nr.name) + ': ' + nr.name + ' is marked ☠ on the map (threat ' + dzStars(nr.danger) + '). Beat everyone hostile there. Reward: +' + q.gold + ' money, +' + q.exp + ' exp – on top of what clearing it pays';
          a.style.cursor = 'help';
          a.addEventListener('click', (e) => { e.stopPropagation(); say('📯 ' + q.news + ' 📜 ' + q.title + ': ' + newsGoal(q, nr.name) + ' – ☠ on the map.'); });
          r.append(a, mk('✖', 'Give this quest up – the place stays dangerous, but nobody waits for you', (e) => { e.stopPropagation(); const st = mapStore(); const x = newsOpen(st); if (x) { x.danger.quest.done = Date.now(); x.danger.quest.dropped = 1; S.GM_setValue('maps', st); } draw(); }));
          questBox.appendChild(r); } }
      const row = d.createElement('div');
      row.append(mk('📯', 'News: ask now whether something has happened in the world. It also happens by itself as the story goes on – a place turns dangerous and someone needs it dealt with', (e) => { e.stopPropagation(); const why = newsAsk(true); say(why || '📯 Listening for news of the world…'); }),
        mk('📜 Look for a quest', 'Ask the AI whether the latest story text gives you enemies to defeat. It also happens by itself when the text sounds like it', (e) => { e.stopPropagation(); say('📜 Reading the latest text for a quest…'); questScan(questLatestText(), true); }),
        mk('＋', 'Add a quest by hand, e.g. "3 thugs"', (e) => { e.stopPropagation(); questAddByHand(view0); }));
      questBox.appendChild(row);
    };
    // the enemies of the open quests stand on whichever map you are on: as many as are left
    const syncFoes = () => {
      const open = questsOpen().filter((q) => !questIsErrand(q));
      const errands = questsOpen().filter(questIsErrand);
      const every = getQuests();
      const list = mapPeople();
      const keep = [], n = {};
      let changed = false;
      for (const p of list) {
        if (p.goal) { // 💬 📦 someone a quest sent you to: stays as a neighbour once it is done, leaves when it was given up
          const q = every.find((x) => x.id === p.goal);
          if (!q) { changed = true; continue; }
          if (q.done) { delete p.goal; changed = true; }
          keep.push(p); continue;
        }
        if (!p.foe) { keep.push(p); continue; }
        if (questBeaten.has(p.id)) { changed = true; continue; }
        const q = open.find((x) => x.id === p.foe);
        if (q && (n[q.id] || 0) < q.left) { n[q.id] = (n[q.id] || 0) + 1; keep.push(p); } else changed = true;
      }
      if (open.length) {
        const meta = mapMeta();
        const taken = mapNamesTaken();
        const tiles = getMap().tiles;
        const free = (x, y) => !tiles.some((t) => { const r = rectOf(t); return x > r.x - 3 && x < r.x + r.w + 3 && y > r.y - 3 && y < r.y + r.h + 5; })
          && !keep.some((o) => Math.hypot(o.x - x, o.y - y) < 8) && Math.hypot(pos.x - x, pos.y - y) > 7;
        for (const q of open) {
          for (let k = n[q.id] || 0; k < q.left; k++) {
            const p = mapNewPerson(meta.theme, meta.level, taken);
            if (!p) break;
            p.job = q.enemy; p.foe = q.id; p.s = q.str; p.c = '#a8443c';
            let ok = false; // around you: near first, anywhere free after a few tries
            for (let tries = 0; tries < 80 && !ok; tries++) {
              const near = tries < 40;
              p.x = Math.round(Math.max(6, Math.min(94, near ? pos.x + (Math.random() * 2 - 1) * 28 : 6 + Math.random() * 88)) * 10) / 10;
              p.y = Math.round(Math.max(10, Math.min(92, near ? pos.y + (Math.random() * 2 - 1) * 24 : 10 + Math.random() * 82)) * 10) / 10;
              ok = free(p.x, p.y);
            }
            keep.push(p); changed = true;
          }
        }
      }
      if (errands.length) { // the person each errand leads to stands on this map (unless they already do, or are with you)
        const meta = mapMeta();
        const taken = mapNamesTaken();
        const tiles = getMap().tiles;
        const cd = S.readCastData() || (S.lb && S.lb.castData) || {};
        const withYou = new Set((cd.c || []).map((c) => String(c.n || '').trim().toLowerCase()));
        const free = (x, y) => !tiles.some((t) => { const r = rectOf(t); return x > r.x - 3 && x < r.x + r.w + 3 && y > r.y - 3 && y < r.y + r.h + 5; })
          && !keep.some((o) => Math.hypot(o.x - x, o.y - y) < 8) && Math.hypot(pos.x - x, pos.y - y) > 16;
        for (const q of errands) {
          const name = String(q.who).trim().toLowerCase();
          if (keep.some((p) => p.goal === q.id || (questProper(q) && String(p.n).trim().toLowerCase() === name))) continue;
          if (questProper(q) && withYou.has(name)) continue;
          const p = mapNewPerson(meta.theme, meta.level, taken);
          if (!p) continue;
          if (questProper(q)) { p.n = q.who; p.g = ''; } else p.job = String(q.who).replace(/^(the|a|an)\s+/i, '');
          p.goal = q.id; p.c = '#d9a441';
          let ok = false;
          for (let tries = 0; tries < 80 && !ok; tries++) {
            p.x = Math.round((8 + Math.random() * 84) * 10) / 10; p.y = Math.round((12 + Math.random() * 78) * 10) / 10;
            ok = free(p.x, p.y);
          }
          keep.push(p); changed = true;
        }
      }
      if (changed) savePeople(keep);
      return changed;
    };
    // 🎁 Now and then a chest lies somewhere on the map: walk to it and press E (or click it) for a little money.
    const CHEST = { every: 6 * 60000, near: 9, min: 10, step: 5, steps: 5 };
    const chestEl = d.createElement('button');
    chestEl.type = 'button';
    chestEl.className = 'nai-il-map-chest';
    chestEl.title = 'A chest! Walk to it and press E, or click it when you stand next to it';
    { const c = d.createElement('canvas'); c.width = 16; c.height = 13; const g = c.getContext('2d'); const px = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
      px('#3b2414', 1, 2, 14, 11); px('#8a5a2c', 2, 3, 12, 9); px('#a8713a', 2, 3, 12, 3); px('#3b2414', 1, 6, 14, 1); px('#e6c04a', 1, 2, 14, 1); px('#e6c04a', 3, 3, 1, 9); px('#e6c04a', 12, 3, 1, 9); px('#ffe36e', 7, 6, 2, 3); px('#3b2414', 7, 7, 2, 1);
      chestEl.appendChild(c); }
    for (const ev of ['pointerdown', 'pointerup']) chestEl.addEventListener(ev, (e) => e.stopPropagation());
    const chestHere = () => { const c = (mapRec(mapStore()) || {}).chest; return c && typeof c.x === 'number' ? c : null; };
    const chestNear = () => { const c = chestHere(); if (c && B) { const a = bPx(c.x, c.y), b = bPx(pos.x, pos.y); return Math.hypot(a[0] - b[0], a[1] - b[1]) < 46; } return !!c && Math.hypot(pos.x - c.x, (pos.y - c.y) / 1.2) <= CHEST.near; };
    const spawnChest = () => {
      const rec = mapRec(mapStore()) || {};
      const tiles = getMap().tiles;
      if (rec.chest || !tiles.length || mapMeta().level === 'inside') return false;
      if (rec.chestAt && (Date.now() - rec.chestAt < CHEST.every || Math.random() < 0.4)) return false; // the first one always comes
      const people = mapPeople();
      const free = (x, y) => !tiles.some((t) => { const r = rectOf(t); return x > r.x - 3 && x < r.x + r.w + 3 && y > r.y - 3 && y < r.y + r.h + 5; })
        && !people.some((o) => Math.hypot(o.x - x, o.y - y) < 7) && Math.hypot(pos.x - x, pos.y - y) > 22;
      if (B && B.town) { const me = bPx(pos.x, pos.y); for (let n = 0; n < 200; n++) { const x = (0.06 + Math.random() * 0.76) * B.W, y = (0.25 + Math.random() * 0.62) * B.H; if (B.blocked(x, y) || Math.hypot(x - me[0], y - me[1]) < 500 || !B.path(me[0], me[1], x, y).length) continue; const c = bPc(x, y); setMapMeta({ chest: { x: Math.round(c[0] * 100) / 100, y: Math.round(c[1] * 100) / 100, t: 1 } }); return true; } return false; }
      for (let tries = 0; tries < 80; tries++) {
        const x = Math.round((8 + Math.random() * 84) * 10) / 10, y = Math.round((14 + Math.random() * 70) * 10) / 10;
        if (free(x, y)) { setMapMeta({ chest: { x, y } }); return true; }
      }
      return false;
    };
    const openChest = () => {
      const c = chestHere();
      if (!c) return;
      const coins = CHEST.min + CHEST.step * Math.floor(Math.random() * CHEST.steps);
      setMapMeta({ chest: null, chestAt: Date.now() });
      const v = rpgGet();
      rpgSet({ ...v, money: v.money + coins });
      const pop = d.createElement('div');
      pop.className = 'nai-il-map-coins';
      pop.textContent = '+' + coins + ' 💰';
      pop.style.left = c.x + '%'; pop.style.top = c.y + '%';
      chestEl.remove();
      (B ? depth : board).appendChild(pop);
      view0.setTimeout(() => pop.remove(), 1600);
      say('🎁 You open the chest: ' + coins + ' money! Chests turn up on the map now and then.');
    };
    chestEl.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (chestNear()) openChest(); else say('🎁 Something glints over there… Walk to it with the arrow keys and press E.'); });
    const showChest = () => { const c = chestHere(); if (!c) { chestEl.remove(); return; } if (B) { const a = bPx(c.x, c.y); if (B.blocked(a[0], a[1])) { const q = bPc(...bFree(a[0], a[1])); c.x = q[0]; c.y = q[1]; setMapMeta({ chest: { ...c } }); } } chestEl.style.left = c.x + '%'; chestEl.style.top = c.y + '%'; chestEl.style.zIndex = B ? zOf(c.y) : ''; (B ? depth : board).appendChild(chestEl); };
    const onQuest = () => { if (!questBox.isConnected) { questWatch.delete(onQuest); return; } showQuests(); syncFoes(); draw(); };
    questWatch.add(onQuest);
    const onBizMap = () => { if (!questBox.isConnected) { S.bizWatch && S.bizWatch.delete(onBizMap); return; } draw(); }; // 🥋 its place on the map
    if (S.bizWatch) S.bizWatch.add(onBizMap);
    const stats = d.createElement('div');
    stats.className = 'nai-il-map-stats';
    for (const ev of ['click', 'pointerdown', 'pointerup']) stats.addEventListener(ev, (e) => e.stopPropagation());
    const showStats = () => {
      const v = rpgGet();
      stats.textContent = '';
      const a = d.createElement('span');
      a.textContent = '⭐ ' + v.lvl + '  ·  ❤️ ' + v.hp + (v.cond.length ? ' 🩹' + (v.cond.length > 1 ? v.cond.length : '') : '') + '  ·  ' + STATS.map((x) => x.icon + ' ' + v[x.k]).join(' ') + '  ·  💰 ' + v.money;
      if (v.party.length) a.textContent += '  ·  🛡 ' + v.party.map((m) => m.n.split(/\s+/)[0]).join(', ');
      a.title = (v.party.length ? 'With you: ' + v.party.map((m) => m.n).join(', ') + ' – they fight at your side. ' : '') + levelLine(v) + ' – winning fights gives experience. Strength ' + v.str + ', your level and your gear: ' + heroHp(v) + ' HP, about ' + heroDmg(v) + ' damage and ' + heroMana(v) + ' mana in a fight. Spells: ' + spellsOf(v).map((sp) => sp.icon + ' ' + sp.n).join(', ') + '. Money is won in fights and found in chests.';
      const gearB = mk('🎒 Gear', 'Your weapon (' + gearName('weapon', v.w, v) + ') and armor (' + gearName('armor', v.a, v) + ') – buy better ones', (e) => { e.stopPropagation(); S.openGearCard?.({ d, parent: board, say }); });
      const ty = mk(classLabel(v), classTip(v), (e) => { e.stopPropagation(); S.openClassCard?.({ d, parent: board, say }); });
      const b = mk('📊 Stats', STATS.map((x) => x.icon + ' ' + x.n + ' ' + v[x.k] + ' (' + ((v.sx && v.sx[x.k]) || 0) + '/' + STAT.need(v[x.k]) + ' exp)').join(' · ') + ' – click for what each does, and to train', (e) => { e.stopPropagation(); openStatsCard({ d, parent: board, say }); });
      const tryB = mk('🎯 Try', 'What do you do? Three ideas read from the scene, or one of your own – sneak past the guard, pick the lock, solve the riddle. Played with the stat that fits; winning gives that stat experience', (e) => { e.stopPropagation(); openIdeas(tryHost(null), mapPeople().map((x) => ({ ...x }))); });
      const invB = mk('👜 Inventory', 'What you carry (' + invGet().length + ') – things picked up in the story and bought at shops; ✨ use one and the story goes on with it', (e) => { e.stopPropagation(); openInvCard({ d, parent: board, say, after: (msg) => { expectReaction(); afterAct(msg); } }); });
      const bz = S.bizGet?.();
      const bizB = mk(bz ? S.bizKind?.(bz).icon + ' ' + (bz.name.length > 16 ? bz.name.slice(0, 15) + '…' : bz.name) + (bz.rlv ? ' ★' + bz.rlv : '') : '🏯 Business', bz ? (bz.members || []).length + ' ' + S.bizKind?.(bz).whos + ', ' + (S.bizDaily?.(bz).net >= 0 ? '+' : '−') + Math.abs(S.bizDaily?.(bz).net) + ' 💰 a day – recruit, set the fees, grow the place' : 'Own a business – a dojo, a shop, a tavern…: members pay every day the story lets pass', (e) => { e.stopPropagation(); S.openBizCard?.({ d, parent: board, say, tryHost, people: () => mapPeople().map((x) => ({ ...x })), enter: (id) => { useMap(mapStore(), id); selected = ''; editor.style.display = 'none'; draw(); } }); });
      // 🎒 gear and the class need the ⚔️ Battle add-on, 🏯 the business its own add-on
      const btns0 = [S.openClassCard ? ty : null, b, S.openGearCard ? gearB : null, invB, S.openBizCard ? bizB : null, tryB].filter(Boolean);
      stats.append(a, ...btns0);
      // 📱 too narrow for the whole bar (a phone): the buttons go into a ☰ list under it
      const fold = () => {
        if (!stats.isConnected || board.clientWidth < 80 || stats.scrollWidth <= board.clientWidth - 10) return;
        const btns = btns0;
        const list = d.createElement('div');
        list.className = 'nai-il-map-statmenu';
        list.append(...btns);
        const more = mk('☰', 'Skill, 📊 Stats, 🎒 Gear, 👜 Inventory, 🏯 Business, 🎯 Try and 🎲 Ideas', (e) => { e.stopPropagation(); stats.classList.toggle('open'); });
        more.className = 'more';
        list.addEventListener('click', () => stats.classList.remove('open'));
        stats.append(more, list);
      };
      stats.classList.remove('open');
      if (stats.isConnected) fold(); else (d.defaultView || window).setTimeout(fold, 0);
    };
    const loreBtn = mk('📖 Lorebook', 'Open NovelAI\'s own Lorebook window, to read and edit the entries by hand', (e) => {
      e.stopPropagation();
      const inWindow = !!(S.mapUi && S.mapUi.win);
      if (!openNaiLorebook()) { say('Can\'t find NovelAI\'s Lorebook button on the page – open the story\'s right-hand panel in the NovelAI tab (where the Lorebook button is) and press this again.'); return; }
      if (inWindow) { say('📖 The Lorebook is open in the NovelAI tab – switch to that tab.'); try { window.focus(); } catch (err) { /* the browser decides */ } }
    });
    loreBtn.className = 'nai-il-map-lore';
    for (const ev of ['pointerdown', 'pointerup']) loreBtn.addEventListener(ev, (e) => e.stopPropagation());
    const onRpg = () => { if (stats.isConnected) showStats(); else rpgWatch.delete(onRpg); };
    { let wasW = 0; try { new (d.defaultView || window).ResizeObserver(() => { const w = board.clientWidth; if (Math.abs(w - wasW) > 20 && stats.isConnected) { wasW = w; showStats(); } }).observe(board); } catch (e) { /* no observer: the bar is laid out when the map is drawn */ } }
    rpgWatch.add(onRpg);
    if (S.bizWatch) S.bizWatch.add(onRpg);
    // 👥 the other enemies of the same quest on this map, the nearest first
    const gangOf = (q) => (q.foe || q.beast || q.hostile ? mapPeople().filter((x) => (q.foe ? x.foe === q.foe : q.beast ? x.beast && x.beast === q.beast : x.hostile && !x.boss && x.job === q.job) && x.id !== q.id).map((x) => ({ x, at: wander.get(x.id) || x })).sort((a, b) => Math.hypot(a.at.x - q.x, a.at.y - q.y) - Math.hypot(b.at.x - q.x, b.at.y - q.y)).map((o) => o.x) : []);
    // 🎯 an attempt on the map: on someone (from their card) or on nothing in particular (the 🎯 Try button)
    const tryHost = (q) => ({ d, parent: board, say, closed: (f) => { const t = q && q.dz && f && f.won ? dzAfter(f, '☠ ' + q.n + ' is out of your way.', q) : ''; dzCalm = Date.now() + DUNGEON.calm; draw(); if (t) say(t); }, done: (f, msg) => {
      expectReaction();
      if (q && q.dz) { const gone = f && f.won; msg = dzAfter(f, (msg || '') + (gone ? ' ☠ ' + q.n + ' is out of your way.' : ''), q); } // ☠ a dweller talked down, tricked or scared off is gone too
      if (q) { const list = mapPeople(); const mine = list.find((x) => x.id === q.id); if (mine && !mine.met) { mine.met = 1; savePeople(list); } }
      afterAct(msg);
    } });
    const tryHere = (q) => {
      const win = d.defaultView || window;
      const t = win.prompt(q ? 'What do you try with ' + q.n + '?\ne.g. persuade ' + q.n + ' to let you in · steal ' + q.n + '\'s key · arm-wrestle ' + q.n : 'What do you try?\ne.g. sneak past the guard · pick the lock · solve the riddle on the door', q ? 'persuade ' + q.n + ' to ' : '');
      const act = tryClean(t);
      if (act.length < 3) return;
      let stat = statGuess(act);
      if (stat < 0) stat = askStat(win, act);
      if (stat < 0) return;
      closeCard();
      startTry(act, stat, tryHost(q), q || null, mapPeople().map((x) => ({ ...x })));
    };
    const startFightHere = (q, n) => {
      closeCard();
      S.startFight?.(q, { d, parent: board, say, closed: (f) => { const t = dzAfter(f, ''); draw(); if (t) say(t); }, done: (f, msg) => {
        expectReaction();
        msg = dzAfter(f, msg); // ☠ a dungeon dweller beaten is gone
        const list = mapPeople();
        const mine = list.find((x) => x.id === q.id);
        if (mine && !mine.met) { mine.met = 1; savePeople(list); }
        afterAct(msg);
      } }, n > 1 ? gangOf(q).slice(0, n - 1) : []);
    };
    const pinPerson = (q, at) => { const list = mapPeople().slice(); list.push({ id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36), n: q.n, g: q.g || '', job: '', lore: 1, met: 1, c: q.c, ...(B ? { fl: bFl } : {}), x: Math.round(at.x * 10) / 10, y: Math.round(at.y * 10) / 10 }); savePeople(list); };
    // Puts a few new random people on this map and returns who they are (nothing is redrawn here).
    const makePeople = () => {
      const meta = mapMeta();
      const list = mapPeople().slice();
      const want = Math.min(MAP_PEOPLE_MAX - list.filter((q) => !q.lore).length, meta.level === 'inside' ? 2 : meta.level === 'region' ? 3 : 4);
      const taken = mapNamesTaken();
      const tiles = getMap().tiles;
      const free = (x, y) => !tiles.some((t) => { const r = rectOf(t); return x > r.x - 3 && x < r.x + r.w + 3 && y > r.y - 3 && y < r.y + r.h + 5; })
        && !list.some((q) => Math.hypot(q.x - x, q.y - y) < 9) && Math.hypot(pos.x - x, pos.y - y) > 6;
      const added = [];
      for (let k = 0; k < want; k++) {
        const q = mapNewPerson(meta.theme, meta.level, taken);
        if (!q) break;
        let ok = false;
        for (let tries = 0; tries < 60 && !ok; tries++) { q.x = Math.round((6 + Math.random() * 88) * 10) / 10; q.y = Math.round((10 + Math.random() * 82) * 10) / 10; ok = free(q.x, q.y); }
        list.push(q); added.push(q.n + ' (' + q.job + ')');
      }
      if (added.length) savePeople(list);
      return added;
    };
    const addPeople = () => {
      const n = mapPeople().filter((q) => !q.lore).length;
      if (n >= MAP_PEOPLE_MAX) { say('This map already has ' + n + ' people. Click one and use 🗑 or 🧹 All to make room.'); return; }
      const added = makePeople();
      if (!added.length) { say('No free names left.'); return; }
      draw();
      say('👥 New here: ' + added.join(', ') + '. Click one – or walk up and press E – to talk.');
    };
    // 👥 Every map with places gets its people by itself, once (taking them off afterwards stays that way).
    // 🐾 a few creatures of the wild on this map (they fit its kind of place); returns who came
    const makeBeasts = (want) => {
      const rec = mapRec(mapStore());
      if (!S.mapBiomes) return null; // 🐾 creatures come with the ⚔️ Battle add-on
      const biomes = S.mapBiomes(rec);
      if (!biomes.length) return null;
      const list = mapPeople().slice();
      const n0 = list.filter((q) => q.beast).length;
      want = Math.min(S.BEAST_MAX - n0, want || 3);
      const taken = mapNamesTaken();
      const tiles = getMap().tiles;
      const free = (x, y) => !tiles.some((t) => { const r = rectOf(t); return x > r.x - 3 && x < r.x + r.w + 3 && y > r.y - 3 && y < r.y + r.h + 5; })
        && !list.some((q) => Math.hypot(q.x - x, q.y - y) < 8) && Math.hypot(pos.x - x, pos.y - y) > 12;
      const added = [];
      let packOf = null;
      for (let k = 0; k < want; k++) {
        // wolves, goblins and the like come in packs: the second one is often of the same kind
        const q = packOf && Math.random() < 0.5 ? (() => { const t = mapNamesTaken(); const free2 = S.BEAST_NAMES.filter((x) => !t.has(x.toLowerCase())); if (!free2.length) return null; const nm = free2[Math.floor(Math.random() * free2.length)]; return { id: 'b' + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36) + k, n: nm + ' the ' + packOf.k, beast: packOf.k, job: packOf.k, s: packOf.s, c: '#6b6f7a' }; })() : S.newBeast?.(biomes, taken);
        if (!q) break;
        taken.add(q.n.split(' ')[0].toLowerCase());
        packOf = S.BEAST_BY[q.beast];
        let ok = false;
        for (let tries = 0; tries < 60 && !ok; tries++) { q.x = Math.round((6 + Math.random() * 88) * 10) / 10; q.y = Math.round((10 + Math.random() * 82) * 10) / 10; ok = free(q.x, q.y); }
        list.push(q); added.push(S.beastLabel?.(q).split(' ')[0] + ' ' + q.n);
      }
      if (added.length) { savePeople(list); setMapMeta({ beastAt: Date.now() }); }
      return added;
    };
    // the first visit to a wild place, and later visits when few are left (after 10 minutes)
    const autoBeasts = () => {
      const rec = mapRec(mapStore());
      if (!rec || !(rec.tiles || []).length || !S.mapBiomes?.(rec).length) return;
      if (rec.danger && !rec.danger.on && rec.danger.by === 'you') return; // 🕊 you made this place safe: nothing comes by itself
      const have = (rec.people || []).filter((q) => q.beast).length;
      if (!rec.beastAt) makeBeasts(3);
      else if (have < 2 && Date.now() - rec.beastAt > 10 * 60 * 1000) makeBeasts(2);
    };
    const addBeasts = () => {
      const rec = mapRec(mapStore());
      if (!S.mapBiomes) { say('🐾 Creatures come with the ⚔️ NovelAI Battle add-on script – install it in Violentmonkey.'); return; }
      if (!S.mapBiomes(rec).length) { say('🐾 Creatures live in the wild: forests, caves, swamps, mountains, plains, beaches, deserts, snow, ruins and dark lands. Name or describe this map like one (e.g. "Whisperwood Forest").'); return; }
      if (mapPeople().filter((q) => q.beast).length >= S.BEAST_MAX) { say('🐾 This map already has ' + S.BEAST_MAX + ' creatures. Click one and use 🗑 to make room.'); return; }
      const added = makeBeasts(2);
      draw();
      say(added && added.length ? '🐾 In the ' + S.mapBiomes?.(rec).join(' and ') + ': ' + added.join(', ') + '. Click one to fight, look or try something.' : 'No free names left.');
    };
    const autoPeople = () => {
      const st = mapStore();
      const rec = mapRec(st);
      if (!rec || rec.auto || !(rec.tiles || []).length) return;
      rec.auto = 1;
      S.GM_setValue('maps', st);
      if ((rec.people || []).some((q) => !q.lore)) return;
      if (rec.level === 'inside' && /house|home|cottage|hut|cabin|apartment|bedroom|\broom\b|flat\b/i.test(rec.name || '')) return; // nobody strange in a private home
      makePeople();
    };
    // 📚 The Lorebook's characters come onto the map by themselves the first time (each one once, on the map that is open).
    const rememberLore = (ans) => {
      const before = JSON.stringify(mapLooksKnown());
      const looks = {};
      for (const x of ans.people) if (x && x.n) looks[x.n.trim().toLowerCase()] = { a: String(x.a || ''), g: x.g || '' };
      loreMemSet(ans.people.map((x) => x.n), looks);
      return JSON.stringify(looks) !== before;
    };
    const scriptTooOld = () => { // '' when fine, else the version found
      const cd = S.readCastData() || (S.lb && S.lb.castData) || null;
      const v = cd && cd.sv ? String(cd.sv) : '';
      if (!v) return '';
      const [a, b] = v.split('.').map(Number);
      return a < 3 || (a === 3 && b < 19) ? v : '';
    };
    let castAsked = 0;
    let oldTold = false;
    const autoCast = () => {
      if (!S.mapUi || S.mapUi.el !== el || busyAsking || editing || Date.now() - castAsked < 90000) return;
      if (!getMap().tiles.length) return; // nothing to stand next to yet: asked as soon as the map has places
      castAsked = Date.now();
      const old = scriptTooOld();
      if (old && oldTold) return;
      if (old) { oldTold = true; say('Your NovelAI script is version ' + old + ' – import Story Illustrator 3.20.0 to get your Lorebook characters on the map.'); return; }
      askLorePeople().then((ans) => {
        if (!ans || !S.mapUi || S.mapUi.el !== el) return;
        const changed = rememberLore(ans);
        const st = mapStore();
        const rec = mapRec(st);
        const cd = S.readCastData() || (S.lb && S.lb.castData) || null;
        const hero = String((cd && cd.hero) || '').trim().toLowerCase();
        const sk0 = S.storyKey() || '';
        const done = new Set((((st.castAutoBy || {})[sk0]) || []).map((n) => String(n).toLowerCase()));
        for (const r of mapMine(st)) for (const q of r.people || []) if (q.lore) done.add(String(q.n).trim().toLowerCase());
        const added = [];
        if (rec && (rec.tiles || []).length) {
          const list = (rec.people || []).slice();
          for (const x of ans.people) {
            const key = String((x && x.n) || '').trim().toLowerCase();
            if (!key || key === hero || done.has(key)) continue;
            if (added.length >= 10) break;
            const home = rec.tiles.find((t) => String(t.n).toLowerCase().includes(key)); // "Bram's forge" → Bram stands at its door
            const hd = home && isTown(rec) && townDoor(rec, home.id), at = hd ? { x: hd.x + 1.6, y: hd.y + 0.4 } : home ? { x: Math.max(3, Math.min(97, doorOf(home).x + 4)), y: Math.max(4, Math.min(96, doorOf(home).y + 1)) } : spotFor(list);
            list.push({ id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36), n: x.n, g: x.g || '', job: '', lore: 1, c: MAP_COLORS[list.length % MAP_COLORS.length], x: at.x, y: at.y });
            added.push(x.n);
            done.add(key);
          }
          if (added.length) { rec.people = list; st.castAutoBy = st.castAutoBy || {}; st.castAutoBy[sk0] = [...done]; S.GM_setValue('maps', st); }
        }
        if (added.length || changed) draw();
        if (added.length) say('📚 From your Lorebook: ' + added.join(', ') + (added.length === 1 ? ' is' : ' are') + ' on this map now. Drag them where they belong – 📚 Cast picks who is on which map.');
      });
    };
    // 📚 The Lorebook's characters: pick who stands on this map.
    const spotFor = (list) => {
      const tiles = getMap().tiles;
      const free = (x, y) => !tiles.some((t) => { const r = rectOf(t); return x > r.x - 3 && x < r.x + r.w + 3 && y > r.y - 3 && y < r.y + r.h + 5; })
        && !list.some((q) => Math.hypot(q.x - x, q.y - y) < 9) && Math.hypot(pos.x - x, pos.y - y) > 6;
      let x = 50, y = 50;
      for (let tries = 0; tries < 60; tries++) { x = Math.round((6 + Math.random() * 88) * 10) / 10; y = Math.round((10 + Math.random() * 82) * 10) / 10; if (free(x, y)) break; }
      return { x, y };
    };
    const askLorePeople = () => new Promise((resolve) => {
      const id = 'p' + Date.now().toString(36);
      if (!S.sendCastRequest({ lorepeople: { id } })) { resolve(null); return; }
      let n = 0;
      const timer = setInterval(() => {
        n++;
        const ans = S.readMapAnswer(id);
        if (!ans && n < 16) return;
        clearInterval(timer);
        resolve(ans && Array.isArray(ans.people) ? ans : null);
      }, 250);
    });
    const pickCast = () => {
      closeCard();
      say('📚 Reading the characters of the Lorebook…');
      askLorePeople().then((ans) => {
        if (!S.mapUi || S.mapUi.el !== el) return;
        if (!ans) { say('The NovelAI script did not answer – import Story Illustrator 3.20.0 and keep its 🎨 Illustration panel open on the NovelAI page.'); return; }
        rememberLore(ans);
        draw(); // everyone already on the map (and you) now looks like their entry says
        const cd = S.readCastData() || (S.lb && S.lb.castData) || null;
        const hero = String((cd && cd.hero) || '').trim().toLowerCase();
        const all = ans.people.filter((x) => x && x.n && x.n.trim().toLowerCase() !== hero); // the protagonist is the blue dot
        if (!all.length) { say('The Lorebook has no character entries' + (hero ? ' besides ' + cd.hero : '') + ' yet.'); return; }
        selected = '';
        editor.textContent = '';
        editor.style.display = 'flex';
        const text = d.createElement('label');
        text.style.cssText = 'flex:1 1 100%;text-align:center;opacity:1;font-size:13px';
        text.textContent = '📚 Who of the Lorebook is on this map? Click a name to put it on the map or take it off.' + (ans.more ? ' (' + ans.more + ' more did not fit in the list.)' : '');
        editor.appendChild(text);
        const same = (q, x) => q.lore && q.n.trim().toLowerCase() === x.n.trim().toLowerCase();
        const chips = [];
        const paintChips = () => { const list = mapPeople(); for (const c of chips) c.b.classList.toggle('on', list.some((q) => same(q, c.x))); };
        const put = (x, list) => { const at = spotFor(list); list.push({ id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36), n: x.n, g: x.g || '', job: '', lore: 1, c: MAP_COLORS[list.length % MAP_COLORS.length], x: at.x, y: at.y }); };
        for (const x of all) {
          const b = mk(x.n, 'Put ' + x.n + ' on this map, or take ' + (x.g === 'f' ? 'her' : x.g === 'm' ? 'him' : 'them') + ' off', () => {
            let list = mapPeople().slice();
            if (list.some((q) => same(q, x))) list = list.filter((q) => !same(q, x)); else put(x, list);
            savePeople(list); draw(); editor.style.display = 'flex'; paintChips();
          });
          chips.push({ b, x });
          editor.appendChild(b);
        }
        editor.append(
          mk('＋ Everyone', 'Put all of them on this map', () => { const list = mapPeople().slice(); for (const x of all) if (!list.some((q) => same(q, x))) put(x, list); savePeople(list); draw(); editor.style.display = 'flex'; paintChips(); }),
          mk('✓ Done', 'Close this list', () => { editor.style.display = 'none'; say(HINT_GO); }));
        paintChips();
        say('📚 ' + all.length + ' character' + (all.length === 1 ? '' : 's') + ' in the Lorebook. Drag them where they belong; click one on the map to talk.');
      });
    };
    // ✨ The living map: the hour and the weather of the story show on the map, people stroll about and greet you.
    let alive = S.GM_getValue('mapAlive', true) !== false;
    let mood = mapMoodFromStory();
    const wander = new Map(); // where each person stands right now (they stroll around their spot)
    const sky = d.createElement('canvas');
    sky.className = 'nai-il-map-sky';
    sky.width = 240; sky.height = 200;
    const sctx = sky.getContext('2d');
    const badge = d.createElement('button');
    badge.type = 'button';
    badge.className = 'nai-il-map-mood';
    for (const ev of ['pointerdown', 'pointerup']) badge.addEventListener(ev, (e) => e.stopPropagation());
    const drops = []; let tSkyWas = '';
    let skyTimer = null;
    let flash = 0;
    const falling = () => alive && mapMeta().level !== 'inside' && /^(rain|storm|snow)$/.test(mood.sky);
    const paintSky = () => {
      sctx.globalCompositeOperation = 'source-over';
      sctx.clearRect(0, 0, 240, 200);
      if (B && !B.town) { if (!bDark && !editing && bHour !== bHourNow()) planPaint(); return; } // (inside a plan the light is its own)
      if (B && B.town && !editing && tSkyWas !== bHourNow() + mood.sky + alive) { tSkyWas = bHourNow() + mood.sky + alive; planPaint(); }
      if (!alive) return;
      const inside = mapMeta().level === 'inside';
      const fill = (c) => { if (c) { sctx.fillStyle = c; sctx.fillRect(0, 0, 240, 200); } };
      if (!(B && B.town)) { // (a village has its own light)
      fill({ night: 'rgba(8,12,48,.64)', dusk: 'rgba(120,50,20,.30)', dawn: 'rgba(255,150,120,.16)', day: '' }[mood.time]);
      if (!inside) fill({ rain: 'rgba(40,50,70,.26)', storm: 'rgba(25,30,50,.40)', fog: 'rgba(214,219,228,.42)', snow: 'rgba(220,230,245,.16)', clear: '' }[mood.sky]);
      if (mood.time === 'night' || mood.time === 'dusk') { // 🏮 lantern light at every door and around you
        sctx.globalCompositeOperation = 'destination-out';
        const light = (x, y, r, a) => { const g = sctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(0,0,0,' + a + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); sctx.fillStyle = g; sctx.beginPath(); sctx.arc(x, y, r, 0, 7); sctx.fill(); };
        for (const t of shown || []) { const at = doorOf(t); light(at.x * 2.4, at.y * 2 - 4, 24, 0.7); }
        light(pos.x * 2.4, pos.y * 2, 30, 0.85);
        sctx.globalCompositeOperation = 'source-over';
      }
      }
      if (falling()) {
        const snow = mood.sky === 'snow';
        const want = snow ? 60 : mood.sky === 'storm' ? 110 : 80;
        while (drops.length < want) drops.push({ x: Math.random() * 260 - 10, y: Math.random() * 200, v: snow ? 0.5 + Math.random() * 0.8 : 5 + Math.random() * 3, w: Math.random() * 6 });
        drops.length = want;
        sctx.strokeStyle = 'rgba(200,218,255,.6)'; sctx.fillStyle = 'rgba(255,255,255,.85)'; sctx.lineWidth = 1;
        sctx.beginPath();
        for (const p of drops) {
          if (snow) { p.y += p.v; p.w += 0.05; p.x += Math.sin(p.w) * 0.35; sctx.fillRect(p.x, p.y, 1.6, 1.6); }
          else { p.y += p.v; p.x -= p.v * 0.22; sctx.moveTo(p.x, p.y); sctx.lineTo(p.x + 1.2, p.y - 5); }
          if (p.y > 204 || p.x < -12) { p.y = -6; p.x = Math.random() * 270 - 10; }
        }
        if (!snow) sctx.stroke();
        if (mood.sky === 'storm') { if (flash > 0) { flash--; sctx.fillStyle = 'rgba(255,255,255,' + (0.12 * flash) + ')'; sctx.fillRect(0, 0, 240, 200); } else if (Math.random() < 0.006) flash = 3; }
      }
    };
    const showMood = () => {
      const inside = mapMeta().level === 'inside';
      badge.textContent = alive ? [MAP_MOOD_LABEL[mood.time], inside ? '' : MAP_MOOD_LABEL[mood.sky]].filter(Boolean).join(' · ') : '✨ off';
      badge.title = alive ? 'The hour and the weather are read from the latest text of the story. Click to switch the living map off (no light, weather, strolling or greetings)' : 'Click to switch the living map on: the hour and weather of the story, people strolling and greeting you';
      if (falling() && !skyTimer) skyTimer = view0.setInterval(paintSky, 50);
      if (!falling() && skyTimer) { view0.clearInterval(skyTimer); skyTimer = null; drops.length = 0; }
      paintSky();
    };
    badge.addEventListener('click', (e) => {
      e.stopPropagation();
      alive = !alive;
      S.GM_setValue('mapAlive', alive);
      if (!alive) { wander.clear(); draw(); } else showMood();
      say(alive ? '✨ The living map is on: ' + (badge.textContent || 'day') + ' – read from the story.' : 'The living map is off.');
    });
    const moodTick = () => { const now = mapMoodFromStory(); if (now.time !== mood.time || now.sky !== mood.sky) { mood = now; showMood(); } };
    // people stroll a few steps around their spot (not while you stand next to them, drag them or have their card open)
    const stroll = () => {
      if (!alive || !S.mapUi || S.mapUi.el !== el) return;
      const tiles = getMap().tiles;
      for (const q of peopleNow) {
        if (card && card.dataset.id === q.id) continue;
        const b = [...board.querySelectorAll('.nai-il-map-npc')].find((x) => x.dataset.id === q.id);
        if (!b || b.classList.contains('drag')) continue;
        let x, y;
        if (q.temp) { // with you: comes along when you walk away
          const cur = wander.get(q.id) || q;
          x = Math.max(3, Math.min(97, pos.x + q.ox)); y = Math.max(4, Math.min(96, pos.y + q.oy));
          if (B) { const c = bPx(x, y), p = bPx(pos.x, pos.y), o = bPx(cur.x, cur.y); if (B.blocked(c[0], c[1]) || !bClear(p[0], p[1], c[0], c[1])) { c[0] = p[0] + (q.ox < 0 ? -20 : 20); c[1] = p[1]; if (B.blocked(c[0], c[1])) { c[0] = p[0]; c[1] = p[1] - 1; } } if (Math.hypot(o[0] - c[0], o[1] - c[1]) < 26) continue; [x, y] = bPc(c[0], c[1]); }
          else if (Math.hypot(cur.x - x, cur.y - y) < 2.5) continue;
        } else {
          if (Math.random() > 0.3 || (nearNpc && nearNpc.id === q.id)) continue;
          if (B) { const cur = wander.get(q.id) || q, [a, c] = bPx(cur.x, cur.y), [hx, hy] = bPx(q.x, q.y), nx = hx + (Math.random() * 2 - 1) * 60, ny = hy + (Math.random() * 2 - 1) * 44; if (!bClear(a, c, nx, ny)) continue; [x, y] = bPc(nx, ny); } else {
          x = Math.max(3, Math.min(97, q.x + (Math.random() * 2 - 1) * 4.5)); y = Math.max(4, Math.min(96, q.y + (Math.random() * 2 - 1) * 4.5));
          }
        }
        if (!B && !q.temp && tiles.some((t) => { const r = rectOf(t); return x > r.x - 1 && x < r.x + r.w + 1 && y > r.y - 1 && y < r.y + r.h + 2; })) continue;
        const from = wander.get(q.id) || q;
        b._dir = facing(x - from.x, y - from.y);
        b._walkUntil = Date.now() + 1500;
        wander.set(q.id, { x, y });
        b.classList.add('stroll');
        b.style.left = x + '%';
        b.style.top = y + '%';
        b.style.zIndex = zOf(y);
      }
      findNear();
    };
    const strollTimer = view0.setInterval(stroll, 1700);
    let bubble = null;
    const greet = (q) => {
      if (!alive || editing) return;
      if (bubble) bubble.remove();
      const pickOf = (a) => a[Math.floor(Math.random() * a.length)];
      const special = mapMeta().level !== 'inside' && MAP_HELLO[mood.sky] ? MAP_HELLO[mood.sky] : MAP_HELLO[mood.time];
      const line = special && Math.random() < 0.5 ? pickOf(special) : pickOf(q.met ? MAP_HELLO.met : q.lore ? MAP_HELLO.lore : MAP_HELLO.fresh);
      const at = wander.get(q.id) || q;
      const mine = bubble = d.createElement('div');
      mine.className = 'nai-il-map-say';
      mine.textContent = line;
      const v = B ? bToView(at.x, at.y) : at;
      mine.style.left = Math.max(8, Math.min(92, v.x)) + '%';
      mine.style.top = (B ? v.y - ((18 * bScale()) / board.clientHeight) * 100 : v.y) + '%';
      board.appendChild(mine);
      view0.setTimeout(() => { mine.remove(); if (bubble === mine) bubble = null; }, 2600);
    };
    // 🧍 sprites
    const spriteCanvas = () => { const c = d.createElement('canvas'); c.width = 16; c.height = 20; return c; };
    const bodyCanvas = () => { const c = spriteCanvas(); if (B) { c.width = 32; c.height = 48; } return c; }; // (inside a plan people are drawn larger)
    const bodyDraw = (c, L, dir, ph) => { if (c.width === 32) { const g = c.getContext('2d'); g.clearRect(0, 0, 32, 48); g.drawImage(INT.personSprite(L, dir, ph), 0, 0); } else mapSpriteDraw(c, L, dir, ph); };
    const lookOf = (q) => { const hint = q.lore ? mapHintFor(q.n) : { a: '', g: '' }; return mapSpriteLook(q.n, q.g || hint.g, q.lore ? '' : q.job, hint.a, q.c, false); };
    const heroLook = () => {
      const cd = S.readCastData() || (S.lb && S.lb.castData) || null;
      const name = (cd && cd.hero) || '';
      const hint = mapHintFor(name);
      const look = mapSpriteLook(name || 'you', hint.g, '', hint.a, '#f1ead8', true);
      look.pants = '#2f4a8a';
      return look;
    };
    const facing = (dx, dy) => (Math.abs(dx) > Math.abs(dy) * 1.2 ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
    const spriteTick = () => {
      if (!S.mapUi || S.mapUi.el !== el) return;
      const now = Date.now(), ph = 1 + (Math.floor(now / 170) % 2);
      for (const b of board.querySelectorAll('.nai-il-map-npc')) {
        const going = b._walkUntil > now;
        let dir = going ? b._dir : 'down';
        if (!going && nearNpc && nearNpc.id === b.dataset.id) dir = facing(pos.x - parseFloat(b.style.left), pos.y - parseFloat(b.style.top)); // turns to you
        const key = dir + (going ? ph : 0);
        if (b._drawn !== key && b._look && b.firstChild) { b._drawn = key; bodyDraw(b.firstChild, b._look, dir, going ? ph : 0); }
      }
      if (portal && portal.firstChild) { const pp = Math.floor(now / 420) % 2; if (portal._ph !== pp) { portal._ph = pp; portalPaint(portal.firstChild, pp); } }
      const going = now - (player._walkAt || 0) < 150;
      const key = (player._dir || 'down') + (going ? ph : 0);
      if (player._drawn !== key && player._look) { player._drawn = key; bodyDraw(player.firstChild, player._look, player._dir || 'down', going ? ph : 0); }
    };
    const spriteTimer = view0.setInterval(spriteTick, 85);
    // 🌀 The way out: every place and every building has a portal that leads to the map around it.
    let portal = null;
    let nearPortal = false;
    const portalAt = () => B ? exitAt() : ({ x: 50, y: mapThemeOf(mapMeta().theme).sea ? 76 : 94.5 });
    const portalPaint = (cv, ph) => {
      const g = cv.getContext('2d');
      g.clearRect(0, 0, 16, 16);
      const px = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w || 1, h || 1); };
      px('#1c1a22', 2, 1, 12, 15); px('#1c1a22', 3, 0, 10, 1);
      px('#8d9299', 3, 1, 10, 14); px('#b9bcc2', 4, 1, 8, 1); px('#6f7780', 3, 14, 10, 1);
      px('#1b1440', 5, 3, 6, 12);
      const swirl = ph ? ['#7fd0ff', '#b79ae8', '#5c7cff'] : ['#b79ae8', '#5c7cff', '#7fd0ff'];
      px(swirl[0], 5, 3, 6, 4); px(swirl[1], 5, 7, 6, 4); px(swirl[2], 5, 11, 6, 4);
      px('#ffffff', ph ? 6 : 9, ph ? 5 : 8); px('#ffffff', ph ? 9 : 6, ph ? 12 : 13);
    };
    const leaveText = () => {
      const meta = mapMeta();
      const named = !!meta.parent && meta.name;
      return meta.level === 'inside' ? (named ? 'Leave ' + meta.name : 'Go outside') : (named ? 'Leave ' + meta.name : 'Leave this place');
    };
    const leave = () => {
      if (editing) return;
      const meta = mapMeta();
      const named = !!meta.parent && meta.name;
      const the = named && !/'s\b|^the /i.test(meta.name) && meta.level === 'inside' ? 'the ' : '';
      let text = meta.level === 'inside' ? (named ? 'leave ' + the + meta.name + ' and step outside' : 'step outside') : (named ? 'leave ' + meta.name + ' and head out into the lands around it' : 'leave this place and head out into the lands around it');
      const story = S.vnInputMode() === 'storyteller';
      if (story) text = 'You ' + text + '.';
      const ctl = S.findTurnControls(S.liveViewer());
      const kind = story && ctl && ctl.buttons.write ? 'write' : 'do';
      closeCard();
      if (!sendLively(text, kind, { event: text.replace(/^You /, '').replace(/\.$/, '') })) { say('Can\'t find the ✍️ Your turn box – update the NovelAI script and keep its 🎨 Illustration panel open on the NovelAI page.'); return; }
      expectReaction();
      if (B) { const st = mapStore(), rec = mapRec(st); delete rec.px; delete rec.py; delete rec.fl; S.GM_setValue('maps', st); pos.map = ''; S.toldRoom = ''; roomNow = ''; } // (next time you come in by the door)
      const problem = mapZoomOut(); // the map around it (made the first time)
      if (problem) { say(problem); return; }
      const m = getMap();
      const door = m.tiles.find((t) => t.sub === meta.id);
      if (door) { m.here = ''; setMap(m); movePlayerTo(door); } // you stand in front of where you came out
      { const out = mapMeta(); tellPlace(out.name, out.desc); } // outside again: the place around it
      selected = ''; editor.style.display = 'none';
      draw();
      say('🌀 ' + (named ? 'You leave ' + meta.name + '.' : 'You step outside.') + ' The story continues…');
      if (flips) afterAct('🌀 ' + (named ? 'You leave ' + meta.name + '.' : 'You step outside.'));
    };
    const drawPortal = () => {
      portal = null;
      nearPortal = false;
      if (!MAP_WIDER[mapMeta().level]) return; // a region is the outermost map
      const at = portalAt();
      const b = d.createElement('div');
      b.className = 'nai-il-map-portal';
      if (B) b.style.display = 'none'; // (a plan has a real door)
      b.style.left = at.x + '%';
      b.style.top = at.y + '%';
      b.dataset.name = '🌀 ' + leaveText();
      b.title = 'The way out: ' + leaveText() + ' – it is sent as your turn and the map around this one opens.\nClick it, or walk up and press E';
      const cv2 = d.createElement('canvas');
      cv2.width = 16; cv2.height = 16;
      b.appendChild(cv2);
      portalPaint(cv2, 0);
      for (const ev of ['pointerdown', 'pointerup']) b.addEventListener(ev, (e) => e.stopPropagation());
      b.addEventListener('click', (e) => { e.stopPropagation(); leave(); });
      b.style.zIndex = zOf(at.y);
      depth.appendChild(b);
      portal = b;
    };
    // Who the story says is with you right now also stands on the map, next to you – on whatever map you are.
    let peopleNow = [];
    const presentNames = () => { const cd = S.readCastData() || (S.lb && S.lb.castData) || null; return (cd ? (cd.c || []).map((c) => String((c && c.n) || '').trim()).filter(Boolean).join('|') + '~' + (cd.hero || '') : '') + '~' + rpgGet().party.map((m) => m.n).join('|'); };
    let presentSig = presentNames();
    const isHero = (name) => { // the protagonist, also when only the first name is used
      const cd = S.readCastData() || (S.lb && S.lb.castData) || null, h = String((cd && cd.hero) || '').trim().toLowerCase(), n = String(name || '').trim().toLowerCase();
      return !!h && !!n && (h === n || (h.split(/\s+/)[0] === n) || (n.split(/\s+/)[0] === h));
    };
    const presentPeople = (residents) => {
      const cd = S.readCastData() || (S.lb && S.lb.castData) || null;
      const hero = String((cd && cd.hero) || '').trim().toLowerCase();
      const out = [];
      const add = (name, look, member) => {
        const n = String(name || '').trim();
        const key = n.toLowerCase();
        if (!n || key === hero || isHero(n) || out.some((q) => q.n.toLowerCase() === key) || (!member && residents.some((q) => String(q.n).trim().toLowerCase() === key))) return;
        const k = out.length, row = Math.floor(k / 2);
        const far = B && B.town ? 560 / B.W : 1, ox = (k % 2 ? 1 : -1) * (4.5 + row * 3.5) * far, oy = (1.5 - row * 3.5) * far;
        out.push({ id: 'here:' + key, n, g: mapHintFor(n).g || (member && member.g) || mapLookFromText(look).g, job: '', lore: 1, temp: 1, met: 1, party: member ? 1 : 0, ox, oy, c: MAP_COLORS[(k + 2) % MAP_COLORS.length],
          x: Math.max(3, Math.min(97, pos.x + ox)), y: Math.max(4, Math.min(96, pos.y + oy)) });
      };
      for (const m of rpgGet().party) add(m.n, castLook(m.n), m); // 🛡 your party walks with you on every map
      for (const c of (cd && cd.c) || []) { if (out.length >= 6) break; add(c && c.n, c && c.l, null); }
      return out;
    };
    // 🤝 Asking a Lorebook character to follow you. The AI reads who they are and how the story stands: they say yes or no
    // in their own words (and it picks the class they fight as). The story tells the moment. Without the AI they just come.
    let followBusy = '';
    const followTell = (q, yes, line) => {
      const story = S.vnInputMode() === 'storyteller';
      const ctl = S.findTurnControls(S.liveViewer());
      const text = (story ? 'You ask ' : 'ask ') + q.n + ' to come along with you' + (story ? '.' : '');
      if (sendLively(text, story && ctl && ctl.buttons.write ? 'write' : 'do', { event: 'ask ' + q.n + ' to come along and travel at your side', about: q.n + (yes ? ' agrees and joins you' : ' says no, for now') + (line ? ' – "' + line + '"' : '') })) expectReaction();
    };
    const followJoin = (q, info, line) => {
      if (!partyJoin(q.n, { cls: (info && info.cls) || '', g: q.g || '' })) { say('🛡 Your party is full (' + PARTY.max + ') – part ways with someone first.'); return false; }
      followNo.delete(q.n.toLowerCase());
      followTell(q, true, line);
      const cl = CLASSES.find((c) => c.id === (info && info.cls));
      afterAct('🤝 ' + q.n + ' joins you' + (cl ? ' as a ' + cl.icon + ' ' + cl.n : '') + (line ? ': "' + line + '"' : '.') + ' They walk with you and fight at your side.');
      return true;
    };
    const askFollow = (q) => {
      if (followBusy) { say('🤝 Still waiting for ' + followBusy + '\'s answer…'); return; }
      if (rpgGet().party.length >= PARTY.max) { say('🛡 Your party is full (' + PARTY.max + ') – part ways with someone first.'); return; }
      closeCard();
      const id = 'fa' + Date.now().toString(36);
      if (!S.scriptAtLeast(3, 68) || !S.sendCastRequest({ fightally: { id, name: q.n, party: rpgGet().party.map((m) => m.n), classes: CLASSES.map((c) => ({ id: c.id, n: c.n, about: c.about })) } })) { followJoin(q, null, ''); return; }
      followBusy = q.n;
      say('🤝 You ask ' + q.n + ' to come with you…');
      let n = 0;
      const timer = view0.setInterval(() => {
        const a = S.readMapAnswer(id);
        if (!a && ++n < PARTY.wait) return;
        view0.clearInterval(timer);
        followBusy = '';
        if (!S.mapUi || S.mapUi.el !== el) return;
        if (!a || !a.ok) { followJoin(q, null, ''); return; } // (no answer: an older Living World – they just come)
        const line = String(a.says || '').slice(0, 160);
        if (a.join) { followJoin(q, { cls: a.cls }, line); return; }
        followNo.add(q.n.toLowerCase());
        followTell(q, false, line);
        afterAct('🤝 ' + q.n + ' won\'t come' + (line ? ': "' + line + '"' : '.') + ' Their card now has 💬 Persuade – or ask again when the story has moved on.');
      }, 1000);
    };
    const persuadeFollow = (q) => {
      closeCard();
      const h = tryHost(q);
      const won = (f) => { if (!(f && f.won) || !partyJoin(q.n, { g: q.g || '' })) return ''; followNo.delete(q.n.toLowerCase()); return '🤝 ' + q.n + ' joins you – they walk with you and fight at your side.'; }; // (the attempt itself is told by the story)
      startTry('persuade ' + q.n + ' to come along with you', STATS.findIndex((x) => x.k === 'cha'), { ...h, done: (f, msg) => { const t = won(f); h.done(f, (msg || '') + (t ? ' ' + t : '')); }, closed: (f) => { const t = won(f); h.closed(f); if (t) say(t); } }, q, mapPeople().map((x) => ({ ...x })), 2);
    };
    const partWays = (q) => {
      closeCard();
      if (!partyLeave(q.n)) return;
      draw();
      say('👋 ' + q.n + ' goes their own way. Ask again whenever you like.');
    };
    const drawPeople = () => {
      nearNpc = null;
      closeCard();
      const residents = mapPeople().filter((q) => (!q.lore || !partyHas(q.n)) && !isHero(q.n) && (!B || (q.fl || 0) === bFl)); // (nor are you, should you have been put here before the story named you) // (🛡 someone in your party is at your side, not at home)
      peopleNow = residents.concat(presentPeople(residents));
      if (B) for (const q of peopleNow) { const c = bPx(q.x, q.y); if (q.temp || B.blocked(c[0], c[1])) { const p = q.temp ? bPx(pos.x, pos.y) : c; const f = q.temp && !B.blocked(c[0], c[1]) && bClear(p[0], p[1], c[0], c[1]) ? c : bFree(p[0] + (q.temp ? (q.ox < 0 ? -22 : 22) : 0), p[1]); [q.x, q.y] = bPc(f[0], f[1]); } }
      presentSig = presentNames();
      for (const q of peopleNow) {
        const b = d.createElement('div');
        b.className = 'nai-il-map-npc' + (q.met ? ' met' : '') + (q.lore ? ' lore' : '') + (q.temp ? ' with' : '') + (q.foe || q.hostile ? ' foe' : '') + (q.beast ? ' beast' : '') + (questFor(q) ? ' goal' : '');
        b.dataset.id = q.id;
        b.dataset.name = q.n;
        b.style.left = q.x + '%';
        b.style.top = q.y + '%';
        b.style.zIndex = zOf(q.y);
        b.appendChild(q.beast ? spriteCanvas() : bodyCanvas());
        if (q.beast) b.appendChild(Object.assign(d.createElement('span'), { className: 'emo', textContent: ((S.BEAST_BY || {})[q.beast] || {}).icon || '🐾' }));
        b._look = lookOf(q);
        b._walkUntil = 0;
        b._dir = 'down';
        b.title = q.n + ' – ' + (q.beast ? S.beastLabel?.(q) + ' · ' + beastClass(q).n + ' (💪 ' + q.s + ')' : q.hostile ? '☠ ' + q.job + (q.boss ? ' – rules this place' : ' – hostile') + ' (💪 ' + (q.s || 1) + ')' : q.foe ? '⚔ ' + q.job + ' (quest enemy, 💪 ' + (q.s || 1) + ')' : q.party ? '🛡 in your party' : q.temp ? 'with you in this scene' : q.lore ? 'from the Lorebook' : q.job) + '\nClick to ' + (q.foe || q.hostile ? 'fight, talk or look' : 'talk or look') + ' · drag to ' + (q.temp ? 'leave them here' : 'move');
        let start = null;
        b.addEventListener('click', (e) => e.stopPropagation());
        b.addEventListener('pointerdown', (e) => {
          if (e.button) return;
          e.preventDefault(); e.stopPropagation();
          const r = (B ? depth : board).getBoundingClientRect();
          const at0 = wander.get(q.id) || q; // where they stand right now
          start = { px: e.clientX, py: e.clientY, x: at0.x, y: at0.y, w: r.width, h: r.height, moved: false };
          try { b.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
        });
        b.addEventListener('pointermove', (e) => {
          if (!start) return;
          const dx = e.clientX - start.px, dy = e.clientY - start.py;
          if (!start.moved && Math.abs(dx) + Math.abs(dy) < 7) return;
          start.moved = true;
          closeCard();
          b.classList.add('drag');
          q.x = Math.max(2, Math.min(98, start.x + (dx / start.w) * 100));
          q.y = Math.max(3, Math.min(97, start.y + (dy / start.h) * 100));
          b.style.left = q.x + '%';
          b.style.top = q.y + '%';
          b.style.zIndex = zOf(q.y);
        });
        const end = (e) => {
          if (!start) return;
          const moved = start.moved;
          start = null;
          e.stopPropagation();
          b.classList.remove('drag');
          if (moved && q.temp && !q.party) { pinPerson(q, q); draw(); say('📌 ' + q.n + ' stays on this map now.'); return; } // dropped somewhere: lives here
          if (moved) {
            if (B) { [q.x, q.y] = bPc(...bFree(...bPx(q.x, q.y))); b.style.left = q.x + '%'; b.style.top = q.y + '%'; }
            wander.delete(q.id);
            const list = mapPeople();
            const mine = list.find((x) => x.id === q.id);
            if (mine) { mine.x = Math.round(q.x * 10) / 10; mine.y = Math.round(q.y * 10) / 10; savePeople(list); }
            findNear();
            return;
          }
          if (e.type === 'pointercancel') return;
          if (card && card.dataset.id === q.id) { closeCard(); return; }
          openCard(q, b);
          card.dataset.id = q.id;
        };
        b.addEventListener('pointerup', end);
        b.addEventListener('pointercancel', end);
        depth.appendChild(b);
      }
    };

    // ---------- ☠ Dungeons: hostile ground (see DUNGEON) ----------
    let dzCalm = 0; // no ambush before this time (right after a fight, or when you backed off)
    let dzHere = false; // this map is a dungeon with dwellers left
    const dzLine = (rec) => { const z = dzOf(rec); return z ? '☠ ' + rec.name + ' is hostile ground (threat ' + dzStars(z) + ')' + (z.why ? ' – ' + z.why.replace(/[.]$/, '') : '') + '. Its dwellers attack when you come close; beat them all to clear it. ' + (B ? 'The door you came by' : '🌀') + ' is the way out.' + (z.quest && !z.quest.done ? ' 📜 ' + z.quest.title + ': ' + newsGoal(z.quest, rec.name) + '.' : '') : ''; };
    // the areas the AI laid out, put on the map the first time it is shown
    const dzAreas = () => {
      const st = mapStore();
      const rec = mapRec(st);
      const z = dzOf(rec);
      if (!z || !z.areas) return;
      const areas = z.areas;
      delete z.areas;
      S.GM_setValue('maps', st);
      if (!(rec.tiles || []).length) applyPlaces(areas, true);
    };
    // Its dwellers move in: creatures (⚔️ Battle add-on) and hostile people, by how dangerous the place is – and the one
    // who rules it, once. again: fewer come back after it was cleared.
    const dzFill = (again) => {
      const st = mapStore();
      const rec = mapRec(st);
      const z = dzOf(rec);
      if (!z) return;
      const lv = z.lv || 2;
      // people who were here by chance leave; those you met, placed or need stay
      const out = (rec.people || []).filter((q) => q.lore || q.met || q.goal || q.foe || q.biz || q.visit || q.dz || (q.beast && !again));
      const taken = mapNamesTaken();
      const tiles = rec.tiles || [];
      const gate = portalAt();
      const free = (x, y) => !tiles.some((t) => { const r = rectOf(t); return x > r.x - 3 && x < r.x + r.w + 3 && y > r.y - 3 && y < r.y + r.h + 5; })
        && !out.some((q) => Math.hypot(q.x - x, q.y - y) < 7) && Math.hypot(pos.x - x, pos.y - y) > 16 && Math.hypot(gate.x - x, gate.y - y) > 18;
      const spots = B && rec.plan && rec.plan.fl ? Object.keys(rec.plan.fl).flatMap((f) => { const F = rec.plan.fl[f]; return F.rooms.filter((r) => !(F.exit && F.exit.r === r.id)).map((r) => ({ f: +f, id: r.id, w: F.exit ? Math.abs(r.y - F.rooms.find((x) => x.id === F.exit.r).y) + Math.abs(r.x - F.exit.x) : 60 })); }) : []; let turn = Math.floor(Math.random() * 9);
      const place = (q, deep) => { if (spots.length) { const r = deep ? spots.slice().sort((a, b) => b.w - a.w)[0] : spots[turn++ % spots.length]; q.fl = r.f; q.rm = r.id; q.x = -1; q.y = -1; return q; } let ok = false; for (let tries = 0; tries < 90 && !ok; tries++) { q.x = Math.round((6 + Math.random() * 88) * 10) / 10; q.y = Math.round((deep ? 8 + Math.random() * 26 : 9 + Math.random() * 70) * 10) / 10; ok = free(q.x, q.y); } return q; };
      const part = (n) => (again ? Math.ceil(n / 2) : n);
      const kinds = S.BEAST_BY ? (z.kinds || []).filter((k) => S.BEAST_BY[k]) : [];
      const biomes = S.mapBiomes?.(rec) || [];
      const jobs0 = (z.hostiles || []).filter(Boolean);
      const canBeast = !!(S.newBeast && S.BEAST_BY) && !(jobs0.length && !kinds.length && (z.by !== 'guess' || !biomes.length)); // people only, when the AI named people and no creature
      const jobs = jobs0.length ? jobs0 : canBeast ? [] : ['prowler'];
      const added = [];
      const have = out.filter((q) => q.beast).length;
      for (let k = have; canBeast && k < part(DUNGEON.beasts[lv]); k++) {
        let q = null;
        if (kinds.length) {
          const B = S.BEAST_BY[kinds[k % kinds.length]];
          const names = (S.BEAST_NAMES || []).filter((x) => !taken.has(x.toLowerCase()));
          if (!names.length) break;
          const nm = names[Math.floor(Math.random() * names.length)];
          taken.add(nm.toLowerCase());
          q = { id: 'b' + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36) + k, n: nm + ' the ' + B.k, beast: B.k, job: B.k, s: B.s, c: '#6b6f7a' };
        } else q = S.newBeast(biomes.length ? biomes : ['cave', 'ruins', 'dark'], taken);
        if (!q) break;
        q.dz = 1;
        out.push(place(q));
        added.push(q.n);
      }
      for (const q of out) if (q.beast && !q.dz) q.dz = 1; // the creatures that already lived here are its dwellers too
      const meta = mapMeta();
      for (let k = 0; jobs.length && k < part(DUNGEON.hostiles[lv]) + (canBeast ? 0 : 2); k++) {
        const p = mapNewPerson(meta.theme, meta.level, taken);
        if (!p) break;
        Object.assign(p, { job: jobs[k % jobs.length], hostile: 1, gang: 1, dz: 1, s: Math.max(1, Math.min(5, lv - 1 + (k % 2))), c: '#a8443c' });
        out.push(place(p));
        added.push(p.n + ' the ' + p.job);
      }
      if (!again && z.boss && z.boss.n && !z.bossDone && !out.some((q) => q.boss)) { // 👑 the one who rules the place waits in its depths
        const p = place({ id: 'p' + Date.now().toString(36) + 'boss', n: z.boss.n, g: Math.random() < 0.5 ? 'f' : 'm', job: z.boss.job || 'leader', hostile: 1, gang: 1, boss: 1, dz: 1, s: Math.min(5, lv + 1), c: '#7a1f1f' }, true);
        out.push(p);
        added.push('👑 ' + p.n);
      }
      rec.people = out;
      rec.auto = 1; // (no townsfolk by chance here)
      z.filled = Date.now();
      z.cleared = 0;
      if (B) bSettle(rec);
      S.GM_setValue('maps', st);
      return added;
    };
    // nobody hostile left: the place is cleared (a reward when the last one fell to you)
    const dzClearCheck = (reward) => {
      const st = mapStore();
      const rec = mapRec(st);
      const z = dzOf(rec);
      if (!z || !z.filled || z.cleared || (rec.people || []).some((q) => q.dz)) return '';
      z.cleared = Date.now();
      let gold = 0;
      if (reward) { z.clears = (z.clears || 0) + 1; gold = Math.round(DUNGEON.gold * (z.lv || 2) * (z.clears > 1 ? 0.5 : 1)); }
      const q = z.quest && !z.quest.done ? z.quest : null; // 📜 the news quest on this place
      if (q) q.done = Date.now();
      S.GM_setValue('maps', st);
      let more = '';
      if (gold || (q && reward)) {
        const v = rpgGet();
        const up = q && reward ? rpgAddExp(v, q.exp) : { lvl: v.lvl, exp: v.exp, learned: [] };
        rpgSet({ ...v, money: v.money + gold + (q && reward ? q.gold : 0), lvl: up.lvl, exp: up.exp });
        if (q && reward) {
          if (q.goal.k === 'retrieve') invAdd({ n: q.goal.what, icon: '📦', d: 'brought back from ' + rec.name }, rec.name);
          more = ' 📜 Quest done – ' + q.title + ': +' + q.gold + ' 💰, +' + q.exp + ' exp' + (q.goal.k === 'rescue' ? ' – ' + q.goal.what + ' is free' : q.goal.k === 'retrieve' ? ' – ' + q.goal.what + ' is in your 👜' : '') + (up.lvl > v.lvl ? ' – ⭐ level ' + up.lvl + '!' : '') + '.';
        }
      }
      return gold ? '🏆 ' + rec.name + ' is cleared – ' + gold + ' 💰 among what they left behind. It stays quiet for a while.' + more : '☠ Nobody hostile is left in ' + rec.name + '.';
    };
    // After a fight or an attempt in a dungeon: the hostile people you beat (or talked down) are gone; a loss throws you
    // back to the way in. Returns the message with what that brought.
    const dzAfter = (f, msg, tried) => {
      dzCalm = Date.now() + DUNGEON.calm;
      const st = mapStore();
      const rec = mapRec(st);
      const z = dzOf(rec);
      if (!z || !f) return msg;
      if (f.won) {
        const ids = tried ? (tried.dz ? [tried.id] : []) : (f.foes || []).map((e) => e.q).filter((q) => q && q.dz && !q.beast).map((q) => q.id); // (beaten creatures leave by themselves)
        if (ids.length) {
          if ((rec.people || []).some((q) => ids.includes(q.id) && q.boss)) z.bossDone = 1;
          rec.people = (rec.people || []).filter((q) => !ids.includes(q.id));
          S.GM_setValue('maps', st);
        }
        const t = dzClearCheck(true);
        return t ? (msg ? msg + ' ' : '') + t : msg;
      }
      if (!tried && !f.fled && B) { const r0 = mapRec(mapStore()); if (r0 && (r0.fl || 0) !== 0) { const st2 = mapStore(), r2 = mapRec(st2); r2.fl = 0; delete r2.px; delete r2.py; S.GM_setValue('maps', st2); pos.map = ''; view0.setTimeout(() => { if (S.mapUi && S.mapUi.el === el) draw(); }, 0); } else { [pos.x, pos.y] = bPc(...bFree(B.plan.start[0] * INT.T, B.plan.start[1] * INT.T)); route = []; placePlayer(); savePlayer(); } return msg; } // (beaten: back at the door)
      if (!tried && !f.fled) { const g = portalAt(); pos.x = g.x; pos.y = Math.max(4, g.y - 7); walkTo = null; savePlayer(); } // beaten: you drag yourself back to the way in
      return msg;
    };
    // ⚠️ A dweller you walk up to attacks (with those of its kind standing near)
    const dzAmbush = () => {
      if (!dzHere || editing || card || !S.startFight || Date.now() < dzCalm || S.fight || S.gearBox) return;
      let who = null, best = DUNGEON.near;
      for (const q of peopleNow) { if (!q.dz) continue; const at = wander.get(q.id) || q; const a = B && bPx(at.x, at.y), p = B && bPx(pos.x, pos.y), dist = B ? (Math.hypot(a[0] - p[0], a[1] - p[1]) < 84 && bClear(p[0], p[1], a[0], a[1]) ? Math.hypot(a[0] - p[0], a[1] - p[1]) / 84 * DUNGEON.near * 0.99 : 99) : Math.hypot(at.x - pos.x, (at.y - pos.y) / 1.2); if (dist < best) { best = dist; who = q; } }
      if (!who) return;
      held.clear(); walkTo = null;
      dzCalm = Date.now() + DUNGEON.calm;
      const at0 = wander.get(who.id) || who;
      const pack = gangOf(who).filter((x) => { const at = wander.get(x.id) || x; if (B) { const a = bPx(at.x, at.y), b = bPx(at0.x, at0.y); return Math.hypot(a[0] - b[0], a[1] - b[1]) < 170 && bClear(a[0], a[1], b[0], b[1]); } return Math.hypot(at.x - at0.x, (at.y - at0.y) / 1.2) < 18; }).length;
      startFightHere(who, 1 + Math.min(RPG.gang.length - 1, pack));
      say('⚠️ ' + who.n + (who.beast ? '' : ' the ' + who.job) + ' attacks' + (pack ? ' – and not alone' : '') + '!');
    };
    // What a map is, when it is shown. Returns true when its usual people and creatures must not come (a dungeon – or
    // the AI is still reading what it is).
    const dzOnDraw = () => {
      const st = mapStore();
      const rec = mapRec(st);
      dzHere = false;
      if (!rec || !S.startFight) return false; // (fights come with the ⚔️ Battle add-on: without it no place is a dungeon)
      if (rec.danger === undefined && rec.parent && rec.level !== 'region') {
        const parent = st.list.find((x) => x.id === rec.parent);
        const pt = parent && (parent.tiles || []).find((x) => x.id === rec.ptile);
        const bz = S.bizGet?.();
        if (!pt || pt.dz === 0 || dzOf(parent) || (bz && bz.at && bz.at.tile === rec.ptile) || (rec.people || []).some((q) => q.biz)) { rec.danger = { on: 0 }; S.GM_setValue('maps', st); return false; }
        if (!dzAsking[rec.id]) dzAsk({ recId: rec.id, name: rec.name, desc: rec.desc || pt.d || '', inside: parent.name, level: rec.level }, (res, r2) => {
          if (!S.mapUi || S.mapUi.el !== el || mapNow() !== rec.id) return;
          draw();
          if (res.on) say(dzLine(r2));
        });
        return !!dzAsking[rec.id] || !!dzOf(mapRec(mapStore()));
      }
      if (dzAsking[rec.id]) return true;
      const z = dzOf(rec);
      if (!z) return false;
      if (!z.filled) { const a = dzFill(false); say(dzLine(rec) + (a && a.length ? ' Inside: ' + a.join(', ') + '.' : '')); }
      else if (z.cleared && Date.now() - z.cleared > DUNGEON.refill) { const a = dzFill(true); if (a && a.length) say('☠ ' + rec.name + ' is no longer quiet: ' + a.join(', ') + ' moved in.'); else { const st2 = mapStore(); const r2 = mapRec(st2); if (dzOf(r2)) { r2.danger.cleared = Date.now(); S.GM_setValue('maps', st2); } } }
      else { const t = dzClearCheck(false); if (t) say(t); }
      dzHere = !!dzLive(mapRec(mapStore()));
      return true;
    };
    // the ☠ button: make this map a dungeon (the AI fills in what lives here), or safe again
    const dzToggle = () => {
      const st = mapStore();
      const rec = mapRec(st);
      if (!rec) return;
      if (!S.startFight) { say('☠ Dungeons need the ⚔️ NovelAI Battle add-on script – install it in Violentmonkey.'); return; }
      if (rec.level === 'region') { say('☠ A whole region is never a dungeon – open a place of it and mark that one.'); return; }
      if (dzAsking[rec.id]) { say('☠ The AI is still reading what this place is…'); return; }
      if (dzOf(rec)) {
        dzStore({ recId: rec.id }, { on: false }, 'you');
        draw();
        say('🕊 ' + rec.name + ' is a safe place now – its creatures and hostile people are gone. ☠ Dungeon makes it hostile ground again.');
        return;
      }
      const parent = st.list.find((x) => x.id === rec.parent);
      say('☠ Making ' + rec.name + ' hostile ground – the AI reads the Lorebook and the story for what lives here…');
      dzAsk({ recId: rec.id, name: rec.name, desc: rec.desc || '', inside: parent ? parent.name : '', level: rec.level, force: 1 }, (res, r2) => {
        if (!S.mapUi || S.mapUi.el !== el || mapNow() !== rec.id) return;
        draw();
      });
    };
    const dzTag = d.createElement('div');
    dzTag.style.cssText = 'position:absolute;right:6px;top:34px;z-index:7;font:600 11px sans-serif;padding:3px 8px;border-radius:10px;background:rgba(70,14,14,.88);color:#ffd9d9;pointer-events:none';
    const dzShow = () => {
      const rec = mapRec(mapStore());
      const z = dzOf(rec);
      bDz.textContent = z ? '☠ Dungeon ✓' : '☠ Dungeon';
      bDz.classList.toggle('on', !!z);
      bDz.style.display = rec && rec.level === 'region' ? 'none' : '';
      if (!z) { dzTag.remove(); return; }
      const left = (rec.people || []).filter((q) => q.dz).length;
      dzTag.textContent = z.cleared ? '✅ cleared · ' + dzStars(z) : '☠ ' + dzStars(z) + ' · ' + left + ' left';
      dzTag.style.background = z.cleared ? 'rgba(20,60,30,.88)' : 'rgba(70,14,14,.88)';
      board.appendChild(dzTag);
    };
    function draw() {
      dzAreas(); // ☠ a new dungeon: its areas
      { const r0 = mapRec(mapStore()); if (r0 && r0.level === 'inside' && dzOf(r0) && !dzOf(r0).areas && !(r0.tiles || []).length) applyPlaces(INT.usualRooms(r0.name + ' ' + (r0.desc || '') + (r0.theme === 'in_cave' ? ' cave' : '')).map((x) => [x[0], x[1], 0, 0, x[2], x[3]]), true); } // (nobody said which: the usual ones)
      const m = getMap();
      fillPick();
      fillLook();
      fillCrumbs();
      usePreset();
      if (S.mapUi && S.mapUi.shownMap !== mapMeta().id) { S.mapUi.shownMap = mapMeta().id; fTown.value = mapMeta().desc; } // another map: its own description
      board.textContent = '';
      depth.textContent = '';
      board.append(cv, depthCss, depth);
      depth.style.cssText = 'position:absolute;inset:0;z-index:3;pointer-events:none';
      shown = m.tiles;
      const wasPlan = !!B; planSet(); if (wasPlan !== !!B) { fit(); if (B) say(B.town ? HINT_TOWN : HINT_IN); }
      look.style.display = B ? 'none' : ''; preset.style.display = B && !B.town ? 'none' : '';
      nearTile = null; nearThing = null;
      enter.style.display = 'none';
      paint();
      showPicture();
      if (!m.tiles.length && !dzOf(mapRec(mapStore()))) {
        const e = d.createElement('div');
        e.className = 'nai-il-map-empty';
        const st0 = mapStore(), meta0 = mapMeta();
        if (!meta0.parent && meta0.level !== 'inside') { // a story's first map
          const txt = d.createElement('div');
          txt.textContent = 'This story has no map yet.';
          const row = d.createElement('div');
          row.className = 'row';
          const bAi = mk('✨ Let the AI build it from the Lorebook and the story', 'The AI reads the places and the world of your Lorebook and the story text, decides whether this is a region or one place, picks the look and lays out the places', () => startMap());
          bAi.classList.add('on');
          row.appendChild(bAi);
          for (const r of mapOthers(st0).slice(-4)) row.appendChild(mk('📥 Copy "' + r.name + '" (' + (r.tiles || []).length + ' places) from another story', 'Puts a copy of that map into this story; the other story keeps its own', () => {
            const st1 = mapStore();
            const top = mapCopyTree(st1, r.id);
            if (top) { st1.list = st1.list.filter((x) => !(mapMine(st1).includes(x) && x.id !== top.id && !x.parent && !(x.tiles || []).length && !st1.list.some((y) => y.parent === x.id))); useMap(st1, top.id); }
            draw();
            say('📥 "' + r.name + '" was copied into this story.');
          }));
          const more = d.createElement('div');
          more.style.cssText = 'margin-top:12px;font-size:12px;opacity:.85';
          more.textContent = 'Or describe the place in the second box and press ✨ Build – or add places one by one with ＋ Add.';
          e.append(txt, row, more);
          board.appendChild(e);
        } else if (meta0.level === 'inside' && mapRec(st0)) { // 🧱 a building nobody has been in yet
          const txt = d.createElement('div'); txt.textContent = building ? '✨ The AI is drawing up the plan…' : 'This building has no rooms yet.';
          const row = d.createElement('div'); row.className = 'row';
          row.append(mk('🏠 Use its usual rooms', 'Makes the rooms such a building usually has, at once and without the AI', () => buildRooms('', true)));
          if (!building) row.prepend(mk('✨ Let the AI draw up the plan', 'The AI reads the story and the Lorebook entry of this place and decides the rooms and what stands in them', () => { buildRooms(''); draw(); }));
          e.append(txt, row); board.appendChild(e);
          if (!building && !askedRooms.has(meta0.id)) view0.setTimeout(() => { const r1 = mapRec(mapStore()); if (askedRooms.has(meta0.id) || (r1 && r1.theme === 'in_cave' && dzAsking[r1.id])) return; if (S.mapUi && S.mapUi.el === el && mapMeta().id === meta0.id && !getMap().tiles.length) { askedRooms.add(meta0.id); buildRooms(''); draw(); } }, 60);
        } else {
        e.textContent = 'No places yet. Describe the whole town in the second box and press ✨ Build town – or add places one by one: type a name (Selka\'s house, Blacksmith, Tavern…), optionally a short description, and press ＋ Add. Drag a place to move it; a click on it sends "go to …" to your story.';
        board.appendChild(e);
        }
      }
      const stDz = mapStore();
      for (const t of B ? [] : m.tiles) { // (the rooms of a plan are walls and floor, not squares)
        const side = MAP_SIZES[t.s] || MAP_SIZES.m;
        const b = d.createElement('div');
        b.className = 'nai-il-map-tile' + (m.here === t.id ? ' here' : '');
        b.dataset.id = t.id;
        b.style.setProperty('--c', t.c || MAP_COLORS[0]);
        b.style.width = side + '%';
        b.style.left = t.x + '%';
        b.style.top = t.y + '%';
        if (editing && selected === t.id) b.style.outline = '3px dashed #fff';
        b.title = (editing ? 'Click to edit · drag to move' : 'Click to go to ' + t.n + ' · drag to move') + (t.d ? '\n' + t.d : '');
        const ic = d.createElement('span'); ic.className = 'ic'; ic.textContent = t.ic || '📍';
        const nm = d.createElement('span'); nm.className = 'nm'; nm.textContent = t.n;
        b.append(ic, nm);
        if (m.here === t.id) { const p = d.createElement('span'); p.className = 'pin'; p.textContent = '📍'; p.title = 'You are here'; b.appendChild(p); }
        { const bz = S.bizGet?.(); if (bz && bz.at && bz.at.tile === t.id && bz.at.map === mapMeta().id) { const p = d.createElement('span'); p.className = 'biz'; p.textContent = S.bizKind?.(bz).icon + (bz.rlv > 1 ? '★' + bz.rlv : ''); p.title = bz.name + ' – your ' + S.bizKind?.(bz).n.toLowerCase() + (bz.rlv ? ' (⭐ level ' + bz.rlv + ' of 5)' : ''); b.appendChild(p); } }
        { const zr = t.sub ? stDz.list.find((x) => x.id === t.sub) : null; const z = dzOf(zr); // ☠ hostile ground
          if (z) { const p = d.createElement('span'); p.className = 'dz'; p.textContent = z.cleared ? '✅' : z.quest && !z.quest.done ? '❗☠' : '☠'; p.style.cssText = 'position:absolute;bottom:-7px;left:-5px;font-size:15px;filter:drop-shadow(0 1px 2px #000)';
            p.title = z.cleared ? t.n + ' – cleared (it was hostile ground, threat ' + dzStars(z) + ')' : t.n + ' – hostile ground, threat ' + dzStars(z) + (z.why ? ': ' + z.why : ''); b.appendChild(p); } }
        if (MAP_DEEPER[mapMeta().level]) { // 🔍 the map inside this place
          const z = d.createElement('span');
          z.className = 'zoom' + (t.sub ? ' has' : '');
          z.textContent = '🔍';
          z.title = t.sub ? 'Open the map inside ' + t.n : 'Make a map of the inside of ' + t.n;
          for (const ev of ['pointerdown', 'pointerup', 'pointermove']) z.addEventListener(ev, (e) => e.stopPropagation());
          z.addEventListener('click', (e) => {
            e.stopPropagation();
            const fresh = !t.sub;
            const problem = mapZoomIn(t.id);
            selected = ''; editor.style.display = 'none';
            const lv = mapMeta().level;
            say(problem || (fresh ? 'A new map for the inside of ' + t.n + '. Add ' + (lv === 'inside' ? 'its rooms' : 'its places') + ' – or describe it and press ✨. 🔎 Zoom out goes back.' : 'Inside ' + t.n + '. 🔎 Zoom out goes back.'));
            draw();
          });
          b.appendChild(z);
        }
        // drag to move, click to go (or to edit)
        let start = null;
        b.addEventListener('pointerdown', (e) => {
          if (e.button) return;
          e.preventDefault();
          const r = board.getBoundingClientRect();
          start = { px: e.clientX, py: e.clientY, x: t.x, y: t.y, w: r.width, h: r.height, moved: false, bw: b.offsetWidth, bh: b.offsetHeight };
          try { b.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
        });
        b.addEventListener('pointermove', (e) => {
          if (!start) return;
          const dx = e.clientX - start.px, dy = e.clientY - start.py;
          if (!start.moved && Math.abs(dx) + Math.abs(dy) < 7) return;
          start.moved = true;
          b.classList.add('drag');
          t.x = Math.max(0, Math.min(100 - (start.bw / start.w) * 100, start.x + (dx / start.w) * 100));
          t.y = Math.max(0, Math.min(100 - (start.bh / start.h) * 100, start.y + (dy / start.h) * 100));
          b.style.left = t.x + '%';
          b.style.top = t.y + '%';
          queuePaint(); // the building and its road follow
        });
        const end = (e) => {
          if (!start) return;
          const moved = start.moved;
          start = null;
          b.classList.remove('drag');
          if (moved) {
            const mm = getMap();
            const tt = mm.tiles.find((x) => x.id === t.id);
            if (tt) { tt.x = Math.round(t.x * 10) / 10; tt.y = Math.round(t.y * 10) / 10; setMap(mm); }
            queuePaint();
            return;
          }
          if (e.type === 'pointercancel') return;
          if (deleting) { askRemove(t); return; }
          if (editing) { openEditor(t.id); return; }
          visit(t);
        };
        b.addEventListener('pointerup', end);
        b.addEventListener('pointercancel', end);
        board.appendChild(b);
      }
      wander.clear();
      placePlayer(); // where you stand decides where the people with you stand
      if (!editing && !dzOnDraw()) { autoPeople(); autoBeasts(); } // (☠ a dungeon has its own dwellers)
      drawPeople();
      drawPortal();
      depth.appendChild(player);
      board.append(sky, enter, badge, stats, questBox, loreBtn);
      dzShow();
      showQuests();
      showChest();
      if (S.fight && S.fight.host.parent === board) board.appendChild(S.fight.el); // a fight in progress stays on the redrawn board
      if (S.gearBox && S.gearBox.parent === board) board.appendChild(S.gearBox.el); // and so does the open gear card
      if (ideasBox && ideasBox._parent === board) board.appendChild(ideasBox); // …and the 🎲 ideas
      if (wb && !wb.el.isConnected) board.appendChild(wb.el); // …and the 🌍 world builder
      if (findBox && !findBox.isConnected) board.appendChild(findBox); // …and the 🔍 places found in the story
      showStats();
      placePlayer();
      showMood();
      findNear();
      if (B) { planPaint(); if (useBox) board.appendChild(useBox); }
      if (S.map3d && S.map3d.onDraw) S.map3d.onDraw(); // 🧊
    }
    // 🔵 The player: a dot for the protagonist. Arrow keys (or W A S D) walk it, a click on open ground sends it there;
    // next to a place, E goes to that place – the same as clicking the place.
    const player = d.createElement('div');
    player.className = 'nai-il-map-player';
    player.appendChild(spriteCanvas());
    const enter = d.createElement('button');
    enter.type = 'button';
    enter.className = 'nai-il-map-enter';
    enter.style.display = 'none';
    const pos = { x: 50, y: 86, map: '' };
    let nearTile = null;
    let walkTo = null;
    const held = new Set();
    let walking = null;
    const rectOf = (t) => { const w = MAP_SIZES[t.s] || MAP_SIZES.m; return { x: t.x, y: t.y, w, h: w * 1.2 }; };
    const doorOf = (t) => { const r = rectOf(t); return { x: Math.max(2, Math.min(98, r.x + r.w / 2)), y: Math.max(3, Math.min(97, r.y + r.h + 2.5)) }; };
    const placePlayer = () => {
      const meta = mapMeta();
      if (pos.map !== meta.id) { // another map: stand where this map remembers, or at the place you are in, or at the entrance
        const rec = mapRec(mapStore());
        const m = getMap();
        const here = m.tiles.find((t) => t.id === m.here);
        const at = rec && typeof rec.px === 'number' ? { x: rec.px, y: rec.py } : here ? doorOf(here) : { x: 50, y: mapThemeOf(meta.theme).sea ? 68 : 85 };
        pos.x = at.x; pos.y = at.y; pos.map = meta.id; walkTo = null;
        if (B && !(rec && typeof rec.px === 'number')) { [pos.x, pos.y] = bPc(B.plan.start[0] * INT.T, B.plan.start[1] * INT.T); player._dir = 'up'; }
      }
      if (B) { const q = bPx(pos.x, pos.y); if (B.blocked(q[0], q[1])) [pos.x, pos.y] = bPc(...bFree(q[0], q[1])); }
      if (player.firstChild.width !== (B ? 32 : 16)) { player.textContent = ''; player.appendChild(bodyCanvas()); }
      player.style.left = pos.x + '%';
      player.style.top = pos.y + '%';
      player.style.zIndex = zOf(pos.y);
      const cd = S.readCastData() || (S.lb && S.lb.castData) || null;
      player.title = ((cd && cd.hero) || 'You') + ' – arrow keys walk, E goes to the place next to you';
      player.dataset.name = (cd && cd.hero) || '';
      player._look = heroLook();
      player._drawn = '';
      spriteTick();
    };
    const findNear = () => {
      if (B) { planNear(); return; }
      let best = null, bestD = 4.2; // how close counts as "next to it"
      for (const t of shown) {
        const r = rectOf(t);
        const dx = Math.max(r.x - pos.x, 0, pos.x - (r.x + r.w)), dy = Math.max(r.y - pos.y, 0, pos.y - (r.y + r.h)) / 1.2;
        const dist = Math.hypot(dx, dy);
        if (dist < bestD) { bestD = dist; best = t; }
      }
      // a person right next to you comes before the place
      let who = null, whoD = 4.6;
      for (const q of peopleNow) { if (q.temp) continue; /* someone walking with you is always close: click them instead */ const at = wander.get(q.id) || q; const dist = Math.hypot(at.x - pos.x, (at.y - pos.y) / 1.2); if (dist < whoD) { whoD = dist; who = q; } }
      if (who) best = null;
      const pa = portal ? portalAt() : null;
      const atPortal = !!pa && !who && Math.hypot(pa.x - pos.x, (pa.y - 2 - pos.y) / 1.2) < 4.2;
      if (atPortal) best = null;
      if ((best && best.id) !== (nearTile && nearTile.id) || (who && who.id) !== (nearNpc && nearNpc.id) || atPortal !== nearPortal) {
        nearPortal = atPortal;
        if (portal) portal.classList.toggle('near', atPortal);
        if (who && (!nearNpc || nearNpc.id !== who.id)) greet(who);
        nearTile = best;
        nearNpc = who;
        for (const el2 of board.querySelectorAll('.nai-il-map-tile')) el2.classList.toggle('near', !!best && el2.dataset.id === best.id);
        for (const el2 of board.querySelectorAll('.nai-il-map-npc')) el2.classList.toggle('near', !!who && el2.dataset.id === who.id);
        if (who && !editing) { enter.textContent = 'E · Talk to ' + who.n; enter.style.display = ''; }
        else if (atPortal && !editing) { enter.textContent = 'E · ' + leaveText(); enter.style.display = ''; }
        else if (best && !editing) { enter.textContent = 'E · ' + (mapMeta().level === 'region' ? 'Travel to ' : 'Go to ') + best.n; enter.style.display = ''; } else enter.style.display = 'none';
      }
      placeEnter();
    };
    // the "E · …" prompt floats above your head (below it near the top edge), so it never hides a place or the portal
    const placeEnter = () => { if (B) return; enter.style.left = Math.max(9, Math.min(91, pos.x)) + '%'; enter.style.top = (pos.y < 16 ? pos.y + 9 : pos.y - 7) + '%'; };
    const savePlayer = () => { if (pos.map === mapMeta().id) { const st = mapStore(); const rec = mapRec(st); const x = Math.round(pos.x * 10) / 10, y = Math.round(pos.y * 10) / 10; if (rec && (rec.px !== x || rec.py !== y)) { rec.px = x; rec.py = y; S.GM_setValue('maps', st); } } };
    const movePlayerTo = (t) => { const r0 = mapRec(mapStore()), at = (isTown(r0) && townDoor(r0, t.id)) || doorOf(t); pos.x = at.x; pos.y = at.y; pos.map = mapMeta().id; walkTo = null; placePlayer(); savePlayer(); };
    let walkVia = null, walkStuck = 0; // a corner to go round first, and how long nothing moved
    const step = () => {
      if (B) { view0.clearInterval(walking); walking = null; planGo(); return; }
      let sp = fast ? 1.3 : 0.72; // % of the width per tick
      let dx = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0), dy = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
      const drive = S.map3d && S.map3d.drive ? S.map3d.drive(held) : null; // 🧊 in the 3D view the keys go by where the camera looks, at a walking pace
      if (drive) { dx = drive.x; dy = drive.y; sp = drive.sp; }
      if (dx || dy) { walkTo = null; walkVia = null; }
      else if (walkTo) {
        const to = walkVia || walkTo;
        const tx = to.x - pos.x, ty = (to.y - pos.y) / 1.2, dist = Math.hypot(tx, ty);
        if (dist < sp) { if (walkVia) walkVia = null; else { if (!blocked(walkTo.x, walkTo.y) || blocked(pos.x, pos.y)) { pos.x = walkTo.x; pos.y = walkTo.y; } walkTo = null; } }
        else { dx = tx / dist; dy = ty / dist; }
      }
      if (!dx && !dy && !walkTo && !(drive && drive.keep)) { walkVia = null; walkStuck = 0; view0.clearInterval(walking); walking = null; savePlayer(); return; }
      if (!dx && !dy && !walkTo) return; // (only turning) // (the timer lives in the map's own window)
      const len = Math.hypot(dx, dy) || 1;
      const len2 = drive ? Math.max(1, len) : len; // (the 3D view may ask for less than a full step)
      let nx = Math.max(1.5, Math.min(98.5, pos.x + (dx / len2) * sp)), ny = Math.max(2, Math.min(98, pos.y + (dy / len2) * sp * 1.2));
      // 🧱 a standing thing in the way: slide along it – and on a clicked walk, go round its nearer corner
      const wall = editing || blocked(pos.x, pos.y) ? null : blocked(nx, ny); // (already inside one – an old save, a place moved onto you: walk out freely)
      if (wall) {
        if (!blocked(nx, pos.y)) ny = pos.y; else if (!blocked(pos.x, ny)) nx = pos.x; else { nx = pos.x; ny = pos.y; }
        if (walkTo && !walkVia) {
          const beside = pos.x <= wall.x1 || pos.x >= wall.x2; // at its left or right side: go round over or under it
          if (beside) { const a = wall.y1 - 0.8, b = wall.y2 + 0.8; const via = Math.abs(pos.y - a) + Math.abs(walkTo.y - a) <= Math.abs(pos.y - b) + Math.abs(walkTo.y - b) ? a : b; walkVia = { x: pos.x, y: Math.max(2, Math.min(98, via)) }; }
          else { const a = wall.x1 - 0.8, b = wall.x2 + 0.8; const via = Math.abs(pos.x - a) + Math.abs(walkTo.x - a) <= Math.abs(pos.x - b) + Math.abs(walkTo.x - b) ? a : b; walkVia = { x: Math.max(1.5, Math.min(98.5, via)), y: pos.y }; }
          if (blocked(walkTo.x, walkTo.y)) { walkTo = null; walkVia = null; } // (the spot itself is inside it)
        }
      }
      if (walkTo) { walkStuck = Math.abs(nx - pos.x) + Math.abs(ny - pos.y) < 0.05 ? walkStuck + 1 : 0; if (walkStuck > 25) { walkTo = null; walkVia = null; walkStuck = 0; } }
      if (dx || dy) { player._dir = facing(dx, dy); player._walkAt = Date.now(); }
      pos.x = nx; pos.y = ny;
      player.style.left = pos.x + '%';
      player.style.top = pos.y + '%';
      player.style.zIndex = zOf(pos.y);
      if (alive && !skyTimer && (mood.time === 'night' || mood.time === 'dusk')) paintSky(); // your lantern comes along
      findNear();
      dzAmbush(); // ☠ in a dungeon, whoever you walk up to attacks
    };
    const startWalking = () => { if (B) { planGo(); return; } if (!walking) walking = view0.setInterval(step, 30); };
    const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
    const typing = (e) => { const t = e.target; return !!(t && t.closest && el.contains(t) && t.closest('input, textarea, select, [contenteditable="true"]')); };
    let shiftOn = false;
    const onWalkKey = (e) => {
      if (useBox && e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (e.type === 'keydown') { useClose(); planNear(); } return; }
      if (!S.mapUi || S.mapUi.el !== el || e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
      if (S.fight && S.fight.host.d === d && board.contains(S.fight.el)) { // ⚔️ a fight takes the keys: 1 2 3 choose, Enter continues
        e.preventDefault(); e.stopPropagation();
        if (e.type === 'keydown' && !e.repeat) S.fightKey?.(e);
        return;
      }
      if (e.key === 'Shift' && !e.repeat) { const on = e.type === 'keydown'; if (on !== shiftOn) { shiftOn = on; fast = on !== (S.GM_getValue('mapFast', false) === true); } return; } // 🏃
      const dir = KEYS[e.key] || KEYS[String(e.key).toLowerCase()];
      if (dir && useBox) { e.preventDefault(); e.stopPropagation(); return; }
      if (dir) {
        e.preventDefault(); e.stopPropagation();
        if (e.type === 'keydown') { held.add(dir); startWalking(); } else held.delete(dir);
        return;
      }
      if (String(e.key).toLowerCase() === 'e') {
        e.preventDefault(); e.stopPropagation();
        if (e.type === 'keydown' && !e.repeat && !editing) { if (useBox) useSend(''); else if (chestNear()) openChest(); else if (nearNpc) personSend(nearNpc, 'talk'); else if (nearPortal) leave(); else if (B && nearThing) useOpen(nearThing); else if (nearTile) visit(nearTile); }
      }
      if (flips && String(e.key).toLowerCase() === 'm') { // 🖥 one screen: M flips between the map and the scene
        e.preventDefault(); e.stopPropagation();
        if (e.type === 'keydown' && !e.repeat) afterAct('');
      }
    };
    d.addEventListener('keydown', onWalkKey, true);
    d.addEventListener('keyup', onWalkKey, true);
    view0.addEventListener('blur', () => { held.clear(); if (shiftOn) { shiftOn = false; fast = S.GM_getValue('mapFast', false) === true; } });
    enter.addEventListener('click', (e) => { e.stopPropagation(); if (editing) return; if (nearNpc) personSend(nearNpc, 'talk'); else if (nearPortal) leave(); else if (B && nearThing) useOpen(nearThing); else if (nearTile) visit(nearTile); });
    for (const ev of ['pointerdown', 'pointerup']) enter.addEventListener(ev, (e) => e.stopPropagation());
    board.addEventListener('click', (e) => { // a click on open ground: walk there
      if (e.target !== board && e.target !== cv) return;
      if (card) { closeCard(); return; }
      if (B) { planClick(e); return; }
      const r = board.getBoundingClientRect();
      walkTo = { x: Math.max(1.5, Math.min(98.5, ((e.clientX - r.left) / r.width) * 100)), y: Math.max(2, Math.min(98, ((e.clientY - r.top) / r.height) * 100)) };
      startWalking();
    });
    // the board keeps one shape (6 wide, 5 high) on every screen, so places stay where they were put
    const stage = d.createElement('div');
    stage.className = 'nai-il-map-stage';
    stage.appendChild(board);
    const fit = () => {
      const aw = stage.clientWidth, ah = stage.clientHeight;
      if (!aw || !ah) return;
      if (B) { board.style.width = Math.min(aw, 1600) + 'px'; board.style.height = Math.min(ah, 1100) + 'px'; queuePaint(); return; } // (a plan fills the room there is)
      const w = Math.floor(Math.min(aw, ah * 1.2, 1200));
      board.style.width = w + 'px';
      board.style.height = Math.floor(w / 1.2) + 'px';
      queuePaint();
    };
    try { new view0.ResizeObserver(fit).observe(stage); } catch (e) { view0.addEventListener('resize', fit); }
    // 📖 Story: the picture, the story text and your turn right beside the map – no need to go back to the NovelAI page.
    let storyOn = S.GM_getValue('mapStory', null);
    if (storyOn === null) storyOn = !!win || view0.innerWidth >= 760;
    const main = d.createElement('div');
    main.className = 'nai-il-map-main';
    const side = d.createElement('div');
    side.className = 'nai-il-map-story';
    for (const ev of ['keydown', 'keyup', 'keypress']) side.addEventListener(ev, (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
    const picBox = d.createElement('div');
    picBox.className = 'pic';
    const picImg = d.createElement('img');
    picImg.alt = '';
    picImg.title = 'Click to make the picture larger or smaller';
    picImg.style.display = 'none';
    picImg.addEventListener('click', () => picBox.classList.toggle('big'));
    const picChip = d.createElement('div');
    picChip.className = 'chip';
    picBox.append(picImg, picChip);
    const logBox = d.createElement('div');
    logBox.className = 'log';
    const turnBox = d.createElement('textarea');
    turnBox.placeholder = 'What do you do? Enter sends · Shift+Enter makes a new line';
    const turnRow = d.createElement('div');
    turnRow.className = 'row';
    const quickRow = d.createElement('div');
    quickRow.className = 'row';
    const storyMode = () => S.vnInputMode() === 'storyteller';
    const sendStory = (text, kind) => {
      const ctl = S.findTurnControls(S.liveViewer());
      if (!ctl) { say('Can\'t find the ✍️ Your turn box – update the NovelAI script and keep its 🎨 Illustration panel open on the NovelAI page.'); return false; }
      if (!ctl.buttons[kind]) kind = ctl.buttons.do ? 'do' : ctl.buttons.write ? 'write' : kind;
      if (!S.sendTurn(S.liveViewer(), text, kind)) { say(text.trim() ? 'The NovelAI script has no "' + kind + '" button – update it.' : 'Can\'t find NovelAI\'s Send button.'); return false; }
      say(text.trim() ? '✍️ Sent – the story continues…' : '▶ Continuing the story…');
      expectReaction();
      return true;
    };
    const sendBox = (kind) => { const t = turnBox.value.trim(); if (!t) { turnBox.focus(); return; } if (sendStory(t, kind)) turnBox.value = ''; };
    const kindBtns = {};
    for (const [kind, label, tip] of [['do', 'Do', 'Something you do: "open the door"'], ['say', 'Say', 'Something you say: "Hello, who are you?"'], ['story', 'Story', 'Something that happens in the story'], ['write', 'Write', 'Write what happens next']]) {
      kindBtns[kind] = mk(label, tip, () => sendBox(kind));
      turnRow.appendChild(kindBtns[kind]);
    }
    kindBtns.do.classList.add('primary'); kindBtns.write.classList.add('primary');
    turnRow.append(
      mk('▶ Continue', 'Let the story go on without a turn of yours', () => sendStory('', 'do')),
      mk('🔄 Picture', 'Draw the picture of this scene again', () => {
        const b = S.scriptButton(S.configRoot(S.liveViewer()), S.SCRIPT_BUTTONS.generate);
        if (b) { b.click(); say('🔄 Drawing it again…'); } else say('Can\'t find the 🎨 Illustration controls on the NovelAI page – open that panel once.');
      }));
    for (const [label, doText, tellText] of [['👀 Look around', 'look around', 'You look around.'], ['👂 Listen', 'stop and listen', 'You stop and listen.'], ['⏳ Wait', 'wait a moment', 'You wait a moment.']])
      quickRow.appendChild(mk(label, 'Sends "' + doText + '" as your turn', () => sendStory(storyMode() ? tellText : doText, storyMode() ? 'write' : 'do')));
    turnBox.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendBox(storyMode() ? 'write' : 'do'); }
    });
    side.append(picBox, logBox, quickRow, turnBox, turnRow);
    let shownPic = '', shownLog = '', shownBlocks = -1;
    const storyRefresh = () => {
      if (!storyOn || flips || !S.mapUi || S.mapUi.el !== el) return;
      const story = storyMode();
      kindBtns.do.style.display = kindBtns.say.style.display = kindBtns.story.style.display = story ? 'none' : '';
      kindBtns.write.style.display = story ? '' : 'none';
      turnBox.placeholder = (story ? 'What happens next?' : 'What do you do?') + ' Enter sends · Shift+Enter makes a new line';
      // the picture: the newest one that is finished
      const h = S.getHistory();
      const newest = S.latestEntry(h);
      let have = null;
      const sk1 = S.storySure();
      for (let i = h.length - 1; i >= 0 && !have; i--) if (!S.jobs.get(h[i].id) && !(h[i].data && h[i].data.redraw) && !(sk1 && h[i].k && h[i].k !== sk1)) have = h[i]; // this story's pictures only
      const drawing = [...S.jobs.values()].some((j) => j && j.state === 'loading');
      picChip.textContent = drawing ? '🎨 Drawing the new picture…' : have && newest && have.id === newest.id && S.vnPictureOlder(newest) ? '🖼 picture of the scene before' : '';
      const pid = have ? have.id : '';
      if (pid !== shownPic) {
        shownPic = pid;
        if (!pid) picImg.style.display = 'none';
        else S.urlFor(pid).then((url) => { if (shownPic !== pid || !url) return; picImg.src = url; picImg.style.display = ''; });
      }
      // the text: the last scenes, the newest one bright, and what is being written right now
      let scenes = S.getScenes().slice(-8).map((x) => String(x.t || ''));
      const live = S.liveText;
      if (live && scenes.length && S.squash(live).startsWith(S.squash(scenes[scenes.length - 1]).slice(0, 40))) scenes = scenes.slice(0, -1); // the same scene, still growing
      if (!scenes.length && !live && newest) { const t = S.vnTextFor(newest); if (t) scenes = [t]; }
      const sig = scenes.length + '|' + scenes.map((t) => t.length + t.slice(-12)).join('|') + '~' + live.length + live.slice(-12);
      if (sig === shownLog) return;
      shownLog = sig;
      const atEnd = logBox.scrollTop + logBox.clientHeight >= logBox.scrollHeight - 30;
      logBox.textContent = '';
      scenes.forEach((t, i) => { const b = d.createElement('div'); b.className = i < scenes.length - 1 || live ? 'old' : 'now'; b.textContent = t; logBox.appendChild(b); });
      if (live) { const b = d.createElement('div'); b.className = 'live'; b.textContent = live + ' ▌'; logBox.appendChild(b); }
      if (!logBox.firstChild) { const b = d.createElement('div'); b.className = 'none'; b.textContent = 'The story appears here as it is written. Click a place or a person on the map, or type what you do in the box below.'; logBox.appendChild(b); }
      const blocks = scenes.length + (live ? 1 : 0);
      if (blocks !== shownBlocks) { shownBlocks = blocks; const last = logBox.lastChild; logBox.scrollTop = last ? Math.max(0, last.offsetTop - logBox.offsetTop - 6) : 0; } // a new scene: show where it begins
      else if (atEnd) logBox.scrollTop = logBox.scrollHeight; // reading along at the end: stay there
    };
    const storyTimer = view0.setInterval(storyRefresh, 350);
    const showStory = () => { side.style.display = storyOn && !flips ? '' : 'none'; bStory.classList.toggle('on', storyOn); bStory.style.display = flips ? 'none' : ''; shownLog = ''; storyRefresh(); };
    const bStory = mk('📖 Story', 'Shows the picture, the story text and your turn beside the map, so you can play from here', () => {
      storyOn = !storyOn;
      S.GM_setValue('mapStory', storyOn);
      showStory();
      say(storyOn ? '📖 The story is beside the map: read, type your turn, click places and people – all from here.' : 'The story panel is hidden. The map closes again after a click, as before.');
    });
    head.insertBefore(bStory, bClose);
    // 🖥 One screen: the map and the illustrator take turns on the same screen
    const bOne = mk('🖥 One screen', flips
      ? 'On: the map and the illustrator share one screen. After you act, the picture and the story are shown; 🗺 Map there (or the M key) brings you back. Click to give the map its own window again'
      : 'For one screen: the map opens inside the illustrator instead of in its own window. After you act, the picture and the story are shown; the 🗺 Map button there (or the M key) brings you back to the map', () => {
      const on = !flips;
      S.GM_setValue('mapOne', on);
      if (on) S.GM_setValue('vnText', true); // the illustrator is where the story is read now
      mapHello = on ? '🖥 One screen is on: act on the map and the picture and the story are shown. 🗺 Map there (or the M key) brings you back.'
        : 'One screen is off: the map stays open' + (window.innerWidth >= 760 ? ' in its own window' : '') + ', with the 📖 Story beside it.';
      closeMap();
      openMap();
    });
    bOne.classList.toggle('on', flips);
    head.insertBefore(bOne, bClose);
    const bMood = mk(S.moodLabel(), 'How the story is written from now on – one plain sentence in the Author\'s Note (tense, cosy, comic…)', () => S.openMoodMenu(bMood, (m) => { say(m); view0.setTimeout(() => { if (bMood.isConnected) bMood.textContent = S.moodLabel(); }, 2500); }));
    head.insertBefore(bMood, bClose);
    // 🌍 World builder: a conversation that builds a whole map tree, one level at a time – the world (the outermost
    // map), its cities, then what is inside each city. Each step appears on the map as it is made, and can be kept or
    // asked again. A new world is a new map of this story; the maps it had stay in the map list.
    let wb = null;
    const closeWorldBuilder = () => { if (wb) { wb.el.remove(); wb = null; bWorld.classList.remove('on'); } };
    const dropTree = (st, id) => { // a map and everything inside it
      const ids = [id];
      for (let grew = true; grew;) { grew = false; for (const r of st.list) if (r.parent && ids.includes(r.parent) && !ids.includes(r.id)) { ids.push(r.id); grew = true; } }
      st.list = st.list.filter((r) => !ids.includes(r.id));
    };
    const clearTiles = (mapId) => { // empties a map, and drops the maps inside its places
      const st = mapStore();
      const rec = st.list.find((x) => x.id === mapId);
      if (!rec) return;
      for (const t of rec.tiles || []) if (t.sub) dropTree(st, t.sub);
      rec.tiles = []; rec.here = '';
      useMap(st, mapId);
    };
    const showMapId = (mapId) => { const st = mapStore(); useMap(st, mapId); selected = ''; editor.style.display = 'none'; try { fillPick(); } catch (_) { /* no list */ } draw(); };
    const openWorldBuilder = () => {
      if (wb) { closeWorldBuilder(); return; }
      if (!S.scriptAtLeast(3, 42)) { say('🌍 The world builder needs Story Illustrator 3.42 or newer – import the latest script.'); return; }
      const box = d.createElement('div');
      box.className = 'nai-il-map-fight nai-il-wb';
      for (const ev of ['click', 'pointerdown', 'pointerup', 'keydown', 'keyup', 'wheel']) box.addEventListener(ev, (e) => e.stopPropagation());
      const h = d.createElement('b');
      h.textContent = '🌍 World builder';
      const log = d.createElement('div');
      log.className = 'wb-log';
      const inp = d.createElement('input');
      inp.type = 'text';
      inp.maxLength = 300;
      const row = d.createElement('div');
      row.className = 'row wb-acts';
      box.append(h, log, inp, row);
      board.appendChild(box);
      bWorld.classList.add('on');
      const W = wb = { el: box, world: null, rootId: '', cities: [], ci: 0, enter: null };
      const bubble = (cls, text) => { const p = d.createElement('div'); p.className = cls; p.textContent = text; log.appendChild(p); log.scrollTop = log.scrollHeight; return p; };
      const bot = (text) => bubble('wb-bot', text);
      const me = (text) => bubble('wb-me', text);
      const acts = (list, ph, enter) => {
        row.textContent = '';
        for (const [label, tip, fn, cls] of list) { const b = mk(label, tip, fn); if (cls) b.classList.add(cls); row.appendChild(b); }
        inp.style.display = ph ? '' : 'none';
        inp.placeholder = ph || '';
        inp.value = '';
        W.enter = enter || null;
        if (ph) setTimeout(() => { try { inp.focus(); } catch (_) { /* gone */ } }, 0);
      };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && W.enter && !e.repeat) { e.preventDefault(); const go = W.enter; W.enter = null; go(); } });
      const ask = (kind, body, wait, done) => { // a question to the NovelAI script, and its answer (one at a time)
        if (W.waiting) return false;
        const id = 'w' + Date.now().toString(36);
        if (!S.sendCastRequest({ [kind]: { ...body, id } })) { bot('⚠️ I can\'t reach the NovelAI script – keep its 🎨 Illustration panel open on the NovelAI page.'); return false; }
        W.waiting = true;
        acts([], '');
        const waitP = bubble('wb-bot wb-wait', wait);
        let n = 0;
        const t = setInterval(() => {
          n++;
          if (wb !== W) { clearInterval(t); return; }
          const ans = S.readMapAnswer(id);
          if (!ans && n < 75) return;
          clearInterval(t);
          W.waiting = false;
          waitP.remove();
          done(ans);
        }, 1000);
        return true;
      };
      const failed = (ans, again) => { bot('⚠️ That didn\'t work' + (ans && ans.err ? ': ' + ans.err : ' – the NovelAI script did not answer') + '.'); acts([['🔄 Try again', '', again, 'ok'], ['Close', '', closeWorldBuilder]], ''); };
      const listOf = (tiles) => tiles.map((t, i) => (i + 1) + '. ' + t.n + (t.d ? ' – ' + t.d : '')).join('\n');

      // 1 – the world
      const stepWorld = (again) => {
        bot(again ? 'Tell me the new idea – or let me read your story.'
          : 'Hi! Let\'s build your world together, one level at a time: first the world itself, then its cities, then what is inside each city. You\'ll see everything appear on the map as we go.\n\nWhat is your world like? Type an idea – e.g. "a cold northern land of fjords and witches" – or let me read your Lorebook and story.');
        const go = () => makeWorld(inp.value.trim(), '');
        acts([['✨ Make it', 'The AI builds the world from your idea', go, 'ok'], ['📖 From my story', 'The AI reads your Lorebook and the story', () => makeWorld('', '')], ['Close', '', closeWorldBuilder]],
          'Your idea for the world…', go);
      };
      const makeWorld = (idea, avoid) => {
        me(idea || '📖 Read my story and Lorebook');
        ask('worldgen', { idea, avoid, looks: mapLookChoices('region') }, avoid ? '🌍 Imagining a different world…' : '🌍 Imagining your world…', (ans) => {
          if (!ans || ans.err || !ans.name) { failed(ans, () => makeWorld(idea, avoid)); return; }
          const st = mapStore();
          const theme = ans.look && MAP_THEMES[ans.look] && MAP_THEMES[ans.look].level === 'region' ? ans.look : mapThemeGuess(ans.name + ' ' + ans.about, 'region') || MAP_LEVEL_THEME.region;
          let rec = W.rootId ? st.list.find((x) => x.id === W.rootId) : null;
          if (!rec) { rec = { id: 'm' + Date.now().toString(36) + 'w', story: S.storyKey() || '', tiles: [], here: '', level: 'region', look: 'tiles' }; st.list.push(rec); W.rootId = rec.id; }
          Object.assign(rec, { name: ans.name, desc: ans.about, theme, themeAuto: true });
          S.GM_setValue('maps', st);
          W.world = { name: ans.name, about: ans.about, idea };
          showMapId(rec.id);
          bot('🌍 ' + ans.name + '\n' + ans.about);
          acts([['👍 Keep it', 'Go on to the cities', stepCities, 'ok'],
            ['🔄 Another world', 'Same idea, a different world', () => makeWorld(idea, [avoid, ans.name].filter(Boolean).join(', '))],
            ['✏️ New idea', '', () => stepWorld(true)]], '');
        });
      };
      // 2 – the cities
      const stepCities = () => {
        bot('How many cities should ' + W.world.name + ' have? You can add wishes first – e.g. "a port in the south and a fortress in the mountains".');
        const go = (n) => () => makeCities(n, inp.value.trim(), []);
        acts([1, 2, 3, 4, 5, 6].map((n) => [String(n), n + (n === 1 ? ' city' : ' cities'), go(n)]), 'Wishes for the cities (optional)…', go(3));
      };
      const makeCities = (n, wish, avoid) => {
        me(n + (n === 1 ? ' city' : ' cities') + (wish ? ' – ' + wish : ''));
        clearTiles(W.rootId);
        showMapId(W.rootId);
        const names = mapKindNames('region');
        const kinds = ['r_village', 'r_town', 'r_castle', 'camp'].filter((k) => names[k]).map((k) => k + ' = ' + names[k]);
        ask('mapgen', { desc: W.world.name + ': ' + W.world.about + (wish ? ' Wishes: ' + wish : ''), have: [], what: 'region: its towns, villages and landmarks', kinds, looks: [], count: n,
          only: 'all of them settlements – cities, towns, villages, ports or castles, no forests or lakes', avoid }, '🏘 Founding ' + n + (n === 1 ? ' city…' : ' cities…'), (ans) => {
          if (!ans || ans.err || !Array.isArray(ans.places) || !ans.places.length) { failed(ans, () => makeCities(n, wish, avoid)); return; }
          showMapId(W.rootId);
          applyPlaces(ans.places);
          const tiles = getMap().tiles;
          W.cities = tiles.map((t) => t.id);
          bot('The ' + (tiles.length === 1 ? 'city' : 'cities') + ' of ' + W.world.name + ':\n' + listOf(tiles));
          acts([['👍 Keep ' + (tiles.length === 1 ? 'it' : 'them'), 'Go inside each city, one by one', () => { W.ci = 0; stepInside(); }, 'ok'],
            ['🔄 Other cities', 'The same number, new ideas', () => makeCities(n, wish, avoid.concat(tiles.map((t) => t.n)))],
            ['🔢 Change the number', '', stepCities]], '');
        });
      };
      // 3 – inside each city
      const cityTile = () => { const st = mapStore(); const root = st.list.find((x) => x.id === W.rootId); return root && (root.tiles || []).find((t) => t.id === W.cities[W.ci]); };
      const stepInside = () => {
        const t = cityTile();
        if (!t) { if (W.ci < W.cities.length) { W.ci++; stepInside(); } else finish(); return; }
        showMapId(W.rootId);
        bot('City ' + (W.ci + 1) + ' of ' + W.cities.length + ': let\'s go inside ' + t.n + (t.d ? ' (' + t.d + ')' : '') + '. How many places should it have? Wishes are welcome – e.g. "a shady tavern and a temple".');
        const go = (n) => () => makeInside(n, inp.value.trim(), []);
        acts([...[3, 4, 5, 6, 8].map((n) => [String(n), n + ' places', go(n)]), ['⏭ Skip', 'Leave this city empty for now', () => { me('⏭ Skip ' + t.n); W.ci++; stepInside(); }]],
          'Wishes for ' + t.n + ' (optional)…', go(5));
      };
      const makeInside = (n, wish, avoid) => {
        const t = cityTile();
        if (!t) { finish(); return; }
        me(n + ' places' + (wish ? ' – ' + wish : ''));
        showMapId(W.rootId);
        const problem = mapZoomIn(t.id); // the city's own map, made the first time
        if (problem) { bot('⚠️ ' + problem); W.ci++; stepInside(); return; }
        const cityId = mapNow();
        clearTiles(cityId);
        setMapMeta({ desc: t.d || '', name: t.n });
        showMapId(cityId);
        const names = mapKindNames('town');
        ask('mapgen', { desc: t.n + ', a city of ' + W.world.name + '. ' + (t.d ? t.d + '. ' : '') + 'The land: ' + W.world.about + (wish ? ' Wishes: ' + wish : ''), have: [],
          what: 'place: its buildings and spots', kinds: Object.keys(names).map((k) => k + ' = ' + names[k]), looks: mapLookChoices('town'), count: n, avoid },
        '🏠 Building ' + t.n + '…', (ans) => {
          if (!ans || ans.err || !Array.isArray(ans.places) || !ans.places.length) { failed(ans, () => makeInside(n, wish, avoid)); return; }
          showMapId(cityId);
          if (ans.look && MAP_THEMES[ans.look] && MAP_THEMES[ans.look].level === 'town') setMapMeta({ theme: ans.look, themeAuto: true });
          applyPlaces(ans.places);
          const tiles = getMap().tiles;
          bot('Inside ' + t.n + ':\n' + listOf(tiles));
          const last = W.ci >= W.cities.length - 1;
          acts([[last ? '👍 Keep, finish' : '👍 Keep, next city', '', () => { W.ci++; stepInside(); }, 'ok'],
            ['🔄 Other places', 'The same number, new ideas', () => makeInside(n, wish, avoid.concat(tiles.map((x) => x.n)))],
            ['🏁 Stop here', 'Keep what is built and finish', finish]], '');
        });
      };
      const finish = () => {
        const st = mapStore();
        const root = st.list.find((x) => x.id === W.rootId);
        const cities = root ? (root.tiles || []) : [];
        let places = 0;
        for (const c of cities) { const sub = c.sub && st.list.find((x) => x.id === c.sub); if (sub) places += (sub.tiles || []).length; }
        if (root) showMapId(root.id);
        bot('🎉 ' + (W.world ? W.world.name : 'Your world') + ' is ready: ' + cities.length + (cities.length === 1 ? ' city' : ' cities') + ' and ' + places + ' places inside them.\n\n' +
          'Click a city and 🔍 to go in, 🔎 Zoom out to come back up. Your earlier maps are still in the map list. Places get their Lorebook entries the usual way, when you go there.');
        acts([['Close', '', closeWorldBuilder, 'ok']], '');
      };
      stepWorld(false);
    };
    const bWorld = mk('🌍 World builder', 'Build a whole world step by step with the AI: the world, then its cities, then what is inside each city. It talks you through it and shows each step on the map', openWorldBuilder);
    head.insertBefore(bWorld, bClose);
    const gameHost = () => ({ d, parent: board, say, done: () => { selected = ''; editor.style.display = 'none'; try { fillPick(); } catch (_) { /* no list */ } draw(); } });
    const bSaveGame = mk('💾 Save', 'Save this story\'s maps, stats, inventory and quests INTO the story, so you can go on with them on another device (📂 Load there)', () => gameSaveNow(say));
    const bLoadGame = mk('📂 Load', 'Load the game saved in this story – from another device, or an earlier save', () => gameLoadNow(gameHost()));
    head.insertBefore(bSaveGame, bClose);
    head.insertBefore(bLoadGame, bClose);
    setTimeout(() => { if (S.mapUi) gameCheck(gameHost()); }, 2500); // a newer save from another device? offer it
    if (flips) head.insertBefore(mk('🎬 Scene', 'Show the picture and the story (key M) – the map is one click away there', () => afterAct('')), bClose);
    // 📍 The map follows the story: when the scene moves to a place that is on this map, you are put there.
    let lastLoc = null;
    const followStory = () => {
      const cd = S.readCastData();
      const loc = cd ? String(cd.loc || '').trim().toLowerCase() : '';
      if (!loc || loc === lastLoc) return;
      const first = lastLoc === null;
      lastLoc = loc;
      if (first || editing) return;
      const norm = (x) => String(x).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\b(the|a|an|of|at|in|inside|outside)\b/g, ' ').replace(/\s+/g, ' ').trim();
      const L = norm(loc);
      const m = getMap();
      const hit = m.tiles.find((t) => { const n = norm(t.n); return n.length >= 4 && L.length >= 4 && (L.includes(n) || n.includes(L)); });
      if (!hit || hit.id === m.here) return;
      m.here = hit.id;
      setMap(m);
      movePlayerTo(hit);
      draw();
      say('📍 The story moved to ' + hit.n + '.');
    };
    main.append(stage, side);
    // the line of advice and the 💡 hint box share one row, so the board keeps its height
    const mapHint = S.hintBox(d);
    mapHint.classList.add('nai-il-map-hintin');
    const hintRow = d.createElement('div');
    hintRow.className = 'nai-il-map-hintrow';
    hintRow.append(hint, mapHint);
    el.append(head, head2, hintRow, main, editor);
    // ☰ Menu: everything but where you are, 🔎 Zoom out, 🎬 Scene and ✕ goes into a drop-down over the map, so the map keeps the room
    {
      const keep = new Set([title, bOut, bClose]);
      for (const c of [...head.children]) if (/🎬 Scene/.test(c.textContent || '') && c.tagName === 'BUTTON') keep.add(c);
      const wrap = d.createElement('div');
      wrap.className = 'nai-il-map-menuwrap';
      const menu = d.createElement('div');
      menu.className = 'nai-il-map-menu';
      const rowA = d.createElement('div');
      rowA.className = 'nai-il-map-head';
      const moved = [...head.children].filter((c) => !keep.has(c));
      menu.append(rowA);
      wrap.appendChild(menu);
      const bMenu = mk('☰ Menu', 'All the map\'s tools: add places, people, World builder, 💾 Save / 📂 Load, the town builder and the look. Choose "📌 Keep open" in it to show them all the time', () => setOpen(!wrap.classList.contains('open')));
      bMenu.className = 'nai-il-map-menubtn';
      const bPin = mk('📌 Keep open', 'Show the tools all the time above the map, as before, instead of in the ☰ drop-down', () => { const v = !S.GM_getValue('mapMenuPinned', false); S.GM_setValue('mapMenuPinned', v); pinned(v); });
      bPin.className = 'pin';
      moved.push(bPin);
      const setOpen = (on) => { wrap.classList.toggle('open', on); bMenu.classList.toggle('on', on); };
      // pinned: the tools go back where they were, so they take no more room than before; else into the drop-down
      const pinned = (v) => {
        if (v) { for (const c of moved) head.insertBefore(c, bMenu); wrap.after(head2); }
        else { for (const c of moved) rowA.appendChild(c); menu.appendChild(head2); }
        wrap.classList.toggle('pinned', v); bPin.textContent = v ? '📌' : '📌 Keep open'; bPin.title = v ? 'Put the tools back into the ☰ drop-down' : 'Show the tools all the time above the map, as before, instead of in the ☰ drop-down'; bPin.classList.toggle('on', v); bMenu.style.display = v ? 'none' : ''; setOpen(v); };
      head.insertBefore(bMenu, bClose);
      head.after(wrap);
      // a button in the drop-down does its thing and closes it (not the ones that only change what you are typing)
      menu.addEventListener('click', (e) => {
        const btn = e.target.closest && e.target.closest('button');
        if (!btn || btn === bPin || wrap.classList.contains('pinned')) return;
        setTimeout(() => setOpen(false), 0);
      });
      board.addEventListener('pointerdown', () => { if (!wrap.classList.contains('pinned')) setOpen(false); });
      pinned(!!S.GM_getValue('mapMenuPinned', false));
    }
    d.body.appendChild(el);
    const onKey = (e) => { if (e.key === 'Escape' && S.mapUi && !S.mapUi.win) { e.stopPropagation(); e.preventDefault(); closeMap(); } };
    d.addEventListener('keydown', onKey, true);
    S.mapUi = { el, doc: d, onKey, win, say, redraw: () => draw(), watch: null, slot: mapNow(), shownMap: mapMeta().id,
      stop: () => { d.removeEventListener('keydown', onWalkKey, true); d.removeEventListener('keyup', onWalkKey, true); if (walking) view0.clearInterval(walking); if (bFrame) view0.cancelAnimationFrame(bFrame); view0.clearInterval(strollTimer); view0.clearInterval(spriteTimer); view0.clearInterval(storyTimer); if (skyTimer) view0.clearInterval(skyTimer); } };
    let v3Save = 0;
    // 🧊 What the 3D view (its own add-on) needs: the same map, people and walking – only seen another way.
    S.mapUi.v3 = {
      board, view: view0, pos, held,
      world: () => { const meta = mapMeta(); const th = mapThemeOf(meta.theme); const bz = S.bizGet?.(); const st = mapStore();
        return { id: meta.id, name: meta.name || '', level: meta.level, theme: meta.theme, th, look: meta.look, editing: editing || deleting, alive, mood: { time: mood.time, sky: mood.sky },
          tiles: shown.map((t) => { const r = rectOf(t), dr = doorOf(t), stl = mapStyleOf(t, th); const zr = t.sub ? st.list.find((x) => x.id === t.sub) : null; const z = dzOf(zr);
            return { raw: t, id: t.id, n: t.n, ic: t.ic || '📍', c: t.c || MAP_COLORS[0], d: t.d || '', s: t.s || 'm', lvl: t.lvl || 1, x: r.x, y: r.y, w: r.w, h: r.h, door: dr, kind: stl.kind, roof: stl.roof, wall: stl.wall, solid: mapSolidKind(stl.kind), foot: mapFoot(stl.kind),
              here: getMap().here === t.id, dz: z ? (z.cleared ? 'cleared' : z.quest && !z.quest.done ? 'quest' : 'on') : '', biz: !!(bz && bz.at && bz.at.tile === t.id && bz.at.map === meta.id) }; }),
          solids: solids.map((o) => ({ ...o })), portal: portal ? portalAt() : null, chest: chestHere(), hero: { name: player.dataset.name || '', look: player._look || heroLook(), going: Date.now() - (player._walkAt || 0) < 150 } }; },
      people: () => peopleNow.map((q) => { const at = wander.get(q.id) || q; return { id: q.id, n: q.n, x: at.x, y: at.y, look: q.beast ? null : lookOf(q), beast: q.beast ? (((S.BEAST_BY || {})[q.beast] || {}).icon || '🐾') : '', foe: !!(q.foe || q.hostile), boss: !!q.boss, lore: !!q.lore, met: !!q.met, withYou: !!q.temp, goal: !!questFor(q), job: q.job || '' }; }),
      near: () => ({ npc: nearNpc ? nearNpc.id : '', tile: nearTile ? nearTile.id : '', portal: nearPortal }),
      walkTo: (x, y) => { if (editing) return; closeCard(); walkTo = { x: Math.max(1.5, Math.min(98.5, x)), y: Math.max(2, Math.min(98, y)) }; walkVia = null; startWalking(); },
      go: () => startWalking(), tick: () => { if (walking) step(); }, // (the 3D view walks you every frame, by the clock)
      tapNpc: (id) => { const q = peopleNow.find((x) => x.id === id); const b = [...board.querySelectorAll('.nai-il-map-npc')].find((x) => x.dataset.id === id); if (q && b && !editing) openCard(q, b); },
      tapTile: (id) => { const t = shown.find((x) => x.id === id); if (t && !editing) { const at = doorOf(t); closeCard(); walkTo = { x: at.x, y: at.y }; walkVia = null; startWalking(); } },
      closeCard: () => closeCard(), hasCard: () => !!card,
      // 🎮 for a game window outside the browser (the Godot bridge): it walks you, and presses E for you
      setPos: (x, y) => { if (editing || pos.map !== mapMeta().id) return false; const nx = Math.max(1.5, Math.min(98.5, +x)), ny = Math.max(2, Math.min(98, +y)); if (!isFinite(nx) || !isFinite(ny)) return false;
        if (Math.abs(nx - pos.x) + Math.abs(ny - pos.y) <= 0.01) return true; // (you stand there already: a walk you just began here goes on)
        player._dir = facing(nx - pos.x, ny - pos.y); player._walkAt = Date.now();
        pos.x = nx; pos.y = ny; walkTo = null; player.style.left = nx + '%'; player.style.top = ny + '%'; player.style.zIndex = zOf(ny); findNear(); dzAmbush();
        if (!v3Save) v3Save = view0.setTimeout(() => { v3Save = 0; savePlayer(); }, 2500); return true; },
      use: () => { if (editing) return; if (chestNear()) openChest(); else if (nearNpc) personSend(nearNpc, 'talk'); else if (nearPortal) leave(); else if (nearTile) visit(nearTile); },
      plan: () => (B ? { w: B.plan.w, h: B.plan.h, rooms: B.plan.rooms.map((r) => ({ ...r })), exit: B.plan.exit ? B.plan.exit.slice() : null, town: !!B.town, fl: bFl, floors: B.town ? [0] : Object.keys(mapRec(mapStore()).plan.fl).map(Number).sort((a, b) => a - b), dark: bDark, seen: [...bSeen()], doors: B.plan.doors.map((q) => q.slice()), things: B.things.map((t) => ({ k: t.k, act: t.act, name: t.name, to: t.to, loot: t.loot, tile: t.tile, x: t.x, y: t.y, zone: t.zone })), px: bPx(pos.x, pos.y), view: { ...bView, z: bScale() }, blocked: (x, y) => B.blocked(x, y), path: (x, y) => B.path(...bPx(pos.x, pos.y), x, y) } : null), // (for tests)
      prompt: () => (enter.style.display === 'none' ? '' : enter.textContent), hint: () => hint.textContent || '',
      repaint: () => queuePaint(), setSolids: (list) => { solids3 = Array.isArray(list) ? list : []; },
    };
    // the window was closed by hand, or another story was opened
    S.mapUi.watch = setInterval(() => {
      if (!S.mapUi) return;
      if (S.mapUi.win && S.mapUi.win.closed) { closeMap(); return; }
      moodTick(); hintTick(); if (!editing && !card && !useBox && !S.fight && !!(B && B.town) !== isTown(mapRec(mapStore())) && (isTown(mapRec(mapStore())) || (B && B.town))) draw();
      followStory();
      if (!editing && !card && !board.querySelector('.drag') && presentNames() !== presentSig) draw(); // someone joined or left the scene
      autoCast();
      const slot = mapNow();
      if (slot !== S.mapUi.slot) { S.mapUi.slot = slot; selected = ''; if (!asking()) editor.style.display = 'none'; draw(); } // (going into a place opens its own map: a Lorebook question about it stays)
    }, 1200);
    const hello0 = mapHello || HINT_GO.replace('press E next to them', 'press E next to them (Shift goes faster)');
    say(hello0);
    mapHello = '';
    showStory();
    fit();
    draw();
    view0.setTimeout(autoCast, 700);
    view0.setTimeout(() => { if (S.mapUi && S.mapUi.el === el && spawnChest()) draw(); }, 900); // 🎁
    view0.setTimeout(() => { if (S.mapUi && S.mapUi.el === el && syncFoes()) draw(); }, 400); // 📜 the enemies of open quests are here too
    updateMapButton();
    if (win) { try { win.focus(); } catch (e) { /* ignore */ } }
  }
  S.parts.map = '1.12.0';
  }
})();
