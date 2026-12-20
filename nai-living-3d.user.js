// ==UserScript==
// @name         NovelAI Living Map 3D
// @namespace    https://novelai.net/
// @version      1.1.1
// @homepageURL  https://github.com/pedromartins175/novelai-illustration-renderer
// @updateURL    https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/nai-living-3d.user.js
// @downloadURL  https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/nai-living-3d.user.js
// @description  Add-on to the NovelAI Living Map – 🧊 walk the town in 3D: a third-person camera, streets and buildings built from the map, night, neon, rain and wet streets, a minimap.
// @match        https://novelai.net/*
// @require      https://raw.githubusercontent.com/pedromartins175/novelai-illustration-renderer/main/lib/nai-three.js?v=1
// @grant        GM_getValue
// @grant        unsafeWindow
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';
  const W = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  // Waits for the 🎨 NovelAI Illustration Renderer and the 🗺 Living Map (1.8 or newer) – this script is an add-on to them.
  let tries = 0;
  (function wait() {
    const S = W.__NAIIL;
    const T = (typeof NAI_THREE !== 'undefined' && NAI_THREE) || (typeof NAI_THREE_LIB !== 'undefined' && NAI_THREE_LIB && NAI_THREE_LIB.default) || W.NAI_THREE || null; // eslint-disable-line no-undef
    if (!S || !S.parts || !S.parts.base || !S.parts.map || !T) {
      if (++tries === 150) console.warn('[NovelAI Living Map 3D] waiting for: ' + (!T ? 'three.js (the @require), ' : '') + 'base, map – is the 🗺 Living Map and the 🎨 NovelAI Illustration Renderer installed and on?');
      setTimeout(wait, 200);
      return;
    }
    if (S.parts.map3d) return; // already running (installed twice)
    start(S, T);
  })();
  function start(S, THREE) {
  // 🧊 The town in 3D. Nothing of the game changes: the same map, places, people, walking, doors, fights and quests –
  // this add-on only shows them another way. It reads the map through S.mapUi.v3 and steers the walk through
  // S.map3d.drive. Towns only: a region and the inside of a place stay as they are.
  //   the board is 100 × 100 %; in the world 1 % is K metres wide and KZ metres deep (the board is 1.2 times as wide as high)
  const K = 1.5, KZ = 1.25;
  const V3 = { walk: 4, run: 7.4, // % of the map's width a second: about 6 and 11 m/s (the flat map walks at 24)
    dist: 7.5, distMin: 3.5, distMax: 22, pitch: 0.24, pitchMin: 0.04, pitchMax: 1.25, follow: 1.4,
    lamps: 22, pools: 40, // street lamps at most; pools of light on the ground at most (lamps, doors, signs)
    rain: 2600, rainLow: 900, slow: 55, slowFrames: 90 }; // ms a frame: slower than this for a while and the view goes to the light quality
  const cfg = { on: S.GM_getValue('map3d', true) !== false, q: S.GM_getValue('map3dQ', 'high') === 'low' ? 'low' : 'high', night: !!S.GM_getValue('map3dNight', false), ok: true };
  const wx = (x) => x * K, wz = (y) => y * KZ;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  const hash = (str) => { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rndOf = (seed) => { let h = hash(seed); return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const urbanOf = (th) => th.build === 'modern' || th.build === 'store' || th.build === 'scifi';
  const NEON = ['#ff3d8b', '#27e0ff', '#ffb32b', '#b56bff', '#3dff9e', '#ff5a3d', '#5a8bff'];

  // 🌗 The hour and the weather come from the story, as on the map (🌃 "Night look" keeps it a rainy night).
  const MOODS = {
    night: { sky: 0x05070f, fog: 0x070a14, dens: 0.011, amb: 0x2a3554, ambI: 0.62, sun: 0x8fa3d8, sunI: 0.22, glow: 1, bloom: 0.72, dark: 0.34 },
    dusk: { sky: 0x2a1c38, fog: 0x3a2638, dens: 0.008, amb: 0x7a5a6a, ambI: 0.8, sun: 0xff9a5a, sunI: 0.55, glow: 0.8, bloom: 0.8, dark: 0.6 },
    dawn: { sky: 0x5a6a8c, fog: 0x8a8296, dens: 0.008, amb: 0x8a8aa0, ambI: 0.85, sun: 0xffc9a0, sunI: 0.6, glow: 0.5, bloom: 0.6, dark: 0.75 },
    day: { sky: 0x8ec3ee, fog: 0xb9d3e8, dens: 0.0035, amb: 0xdfe8f5, ambI: 0.8, sun: 0xfff3dc, sunI: 0.85, glow: 0.12, bloom: 0.35, dark: 1 },
  };
  const moodOf = (w) => {
    const time = cfg.night ? 'night' : MOODS[w.mood.time] ? w.mood.time : 'day';
    const sky = cfg.night ? 'rain' : w.alive === false ? 'clear' : w.mood.sky || 'clear';
    const m = Object.assign({}, MOODS[time], { time, weather: sky });
    m.wet = sky === 'rain' ? 1 : sky === 'storm' ? 1 : sky === 'fog' ? 0.35 : sky === 'snow' ? 0.15 : time === 'night' ? 0.3 : 0.06;
    if (sky === 'rain' || sky === 'storm') { m.dens *= 1.5; m.ambI *= 0.85; m.sunI *= 0.45; if (time === 'day') { m.sky = 0x77838f; m.fog = 0x8b97a3; m.glow = 0.4; m.dark = 0.8; } }
    if (sky === 'fog') { m.dens *= 3; m.sunI *= 0.6; }
    if (sky === 'snow') { m.dens *= 1.6; if (time === 'day') { m.sky = 0xc9d6e2; m.fog = 0xd5dfe8; } }
    return m;
  };

  // ───────────────────────────────────────────── textures drawn here (nothing is downloaded)
  const texOf = (cv, repeat) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } return t; };
  const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); };
  const mixHex = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
  const fitText = (g, text, maxW, size, font) => { let s = size; do { g.font = font.replace('%', String(s)); if (g.measureText(text).width <= maxW) break; s -= 1; } while (s > 8); return s; };
  // a wall of a place: its front (door, sign, shop window) or a plain side – and what of it shines at night
  function facade(d, t, st, wM, hM, front, rnd) {
    const PX = 26, Wp = Math.max(64, Math.round(wM * PX)), Hp = Math.max(64, Math.round(hM * PX));
    const a = d.createElement('canvas'), b = d.createElement('canvas'); a.width = b.width = Wp; a.height = b.height = Hp;
    const g = a.getContext('2d'), e = b.getContext('2d');
    e.fillStyle = '#000'; e.fillRect(0, 0, Wp, Hp);
    const m = (v) => v * PX; // metres → pixels
    const glow = (x, y, r, col, k) => { const gr = e.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); e.globalAlpha = k; e.fillStyle = gr; e.fillRect(x - r, y - r, r * 2, r * 2); e.globalAlpha = 1; };
    const both = (fn) => { fn(g); fn(e); };
    const sign = st.sign;
    if (st.urban) {
      const wall = st.wallc;
      g.fillStyle = wall; g.fillRect(0, 0, Wp, Hp);
      for (let i = 0; i < Wp * Hp / 900; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.04)'; g.fillRect(Math.floor(rnd() * Wp), Math.floor(rnd() * Hp), 2 + Math.floor(rnd() * 5), 1 + Math.floor(rnd() * 14)); } // streaks of rain and soot
      const floorH = m(3.1), base = front ? m(3.6) : m(0.6);
      const floors = Math.max(1, Math.floor((Hp - base - m(0.5)) / floorH));
      const cols = Math.max(2, Math.floor((Wp - m(1)) / m(2.3))), cw = (Wp - m(1)) / cols;
      for (let f = 0; f < floors; f++) {
        const y0 = Hp - base - (f + 1) * floorH + m(0.7);
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y0 + m(2.0), Wp, 2); // the floor line
        for (let c = 0; c < cols; c++) {
          const x0 = m(0.5) + c * cw + cw * 0.14, ww = cw * 0.72, wh = m(1.5);
          const lit = rnd() < st.lit, warm = rnd() < 0.62;
          g.fillStyle = '#10141c'; g.fillRect(x0 - 2, y0 - 2, ww + 4, wh + 4);
          g.fillStyle = lit ? (warm ? '#f2c97a' : '#a9d8f0') : '#1b2433'; g.fillRect(x0, y0, ww, wh);
          if (!lit) { g.fillStyle = 'rgba(140,170,210,.10)'; g.fillRect(x0, y0, ww * 0.45, wh); }
          else { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x0, y0 + wh * (0.25 + rnd() * 0.5), ww, wh); // a blind, half down
            e.fillStyle = warm ? '#d9a04a' : '#6fb0d8'; e.globalAlpha = 0.55 + rnd() * 0.4; e.fillRect(x0, y0, ww, wh); e.globalAlpha = 1; }
          g.fillStyle = '#10141c'; g.fillRect(x0 + ww / 2 - 1, y0, 2, wh);
          if (rnd() < 0.16) { g.fillStyle = '#c9ccd2'; g.fillRect(x0 + ww * 0.1, y0 + wh + 3, ww * 0.5, m(0.38)); g.fillStyle = '#8a8d94'; g.fillRect(x0 + ww * 0.1, y0 + wh + 3 + m(0.3), ww * 0.5, 2); } // an air conditioner
        }
      }
      if (front) {
        const gy = Hp - m(3.3);
        // the shop front: a lit window, the door, an awning in the colour of the place
        const dw = m(1.5), dx = Wp / 2 - dw / 2;
        g.fillStyle = '#0c0f15'; g.fillRect(m(0.4), gy, Wp - m(0.8), m(3.3));
        const inner = mixHex(t.c, '#ffd9a0', 0.55);
        both((c) => { c.fillStyle = c === g ? mixHex(inner, '#ffffff', 0.25) : inner; c.globalAlpha = c === g ? 1 : 0.85; c.fillRect(m(0.8), gy + m(0.75), dx - m(1.2), m(1.9)); c.fillRect(dx + dw + m(0.4), gy + m(0.75), Wp - dx - dw - m(1.2), m(1.9)); c.globalAlpha = 1; });
        g.fillStyle = 'rgba(0,0,0,.35)'; for (let x = m(0.8); x < Wp - m(0.8); x += m(1.15)) g.fillRect(x, gy + m(0.75), 3, m(1.9)); // window bars and shelves
        g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(m(0.8), gy + m(1.75), Wp - m(1.6), 3);
        g.fillStyle = '#0c0f15'; g.fillRect(dx - m(0.2), gy + m(0.4), dw + m(0.4), m(2.9));
        both((c) => { c.fillStyle = c === g ? '#e9d8b0' : '#b08a4a'; c.globalAlpha = c === g ? 0.9 : 0.6; c.fillRect(dx, gy + m(0.75), dw, m(2.55)); c.globalAlpha = 1; });
        g.fillStyle = '#0c0f15'; g.fillRect(Wp / 2 - 1, gy + m(0.75), 2, m(2.55));
        g.fillStyle = t.c; g.fillRect(m(0.3), gy - m(0.05), Wp - m(0.6), m(0.55));
        g.fillStyle = 'rgba(255,255,255,.75)'; for (let x = m(0.3); x < Wp - m(0.6); x += m(0.9)) g.fillRect(x, gy - m(0.05), m(0.45), m(0.55));
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(m(0.3), gy + m(0.5), Wp - m(0.6), 3);
        glow(Wp / 2, Hp - m(1.2), m(5.5), inner, 0.35);
        // the sign: the name of the place in neon
        const sh = m(1.25), sy = gy - m(0.35) - sh, sw = Math.min(Wp - m(1.2), m(11)), sx = Wp / 2 - sw / 2;
        g.fillStyle = '#07080c'; g.fillRect(sx, sy, sw, sh); g.strokeStyle = sign; g.lineWidth = 3; g.strokeRect(sx + 3, sy + 3, sw - 6, sh - 6);
        e.strokeStyle = sign; e.lineWidth = 3; e.strokeRect(sx + 3, sy + 3, sw - 6, sh - 6);
        const label = (t.dz === 'on' || t.dz === 'quest' ? '☠ ' : '') + t.n + (t.lvl > 1 ? ' ★' + t.lvl : '');
        both((c) => { const fs = fitText(c, label, sw - m(1.6), Math.round(sh * 0.62), '700 %px "Segoe UI", system-ui, sans-serif'); c.textAlign = 'left'; c.textBaseline = 'middle';
          const tw = c.measureText(label).width, icw = fs * 1.25, x0 = sx + (sw - tw - icw) / 2;
          c.font = fs + 'px "Segoe UI Emoji", "Noto Color Emoji", sans-serif'; c.fillStyle = '#fff'; c.fillText(t.ic, x0, sy + sh / 2 + 1);
          c.font = '700 ' + fs + 'px "Segoe UI", system-ui, sans-serif'; c.shadowColor = sign; c.shadowBlur = 14; c.fillStyle = c === g ? '#ffffff' : sign; c.fillText(label, x0 + icw, sy + sh / 2 + 1); c.fillText(label, x0 + icw, sy + sh / 2 + 1); c.shadowBlur = 0; });
        glow(Wp / 2, sy + sh / 2, sw * 0.7, sign, 0.4);
      }
      g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, 0, Wp, m(0.25)); // the edge of the roof
    } else {
      const wall = st.wallc;
      g.fillStyle = wall; g.fillRect(0, 0, Wp, Hp);
      if (st.wall === 'stone') { g.fillStyle = 'rgba(0,0,0,.2)'; for (let y = 0, k = 0; y < Hp; y += m(0.42), k++) { g.fillRect(0, y, Wp, 2); for (let x = k % 2 ? m(0.4) : 0; x < Wp; x += m(0.8)) g.fillRect(x, y, 2, m(0.42)); } }
      else if (st.wall === 'brick') { g.fillStyle = 'rgba(0,0,0,.22)'; for (let y = 0, k = 0; y < Hp; y += m(0.2), k++) { g.fillRect(0, y, Wp, 1); for (let x = k % 2 ? m(0.22) : 0; x < Wp; x += m(0.44)) g.fillRect(x, y, 1, m(0.2)); } }
      else if (st.wall === 'wood') { g.fillStyle = 'rgba(0,0,0,.24)'; for (let x = 0; x < Wp; x += m(0.34)) g.fillRect(x, 0, 2, Hp); }
      else { g.fillStyle = st.beam; for (let x = 0; x <= Wp; x += Math.max(m(2.2), Wp / Math.max(2, Math.round(wM / 2.6)))) g.fillRect(Math.min(Wp - m(0.18), x), 0, m(0.18), Hp); g.fillRect(0, Hp - m(3), Wp, m(0.16)); g.fillRect(0, 0, Wp, m(0.2)); }
      for (let i = 0; i < Wp * Hp / 700; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.05)'; g.fillRect(Math.floor(rnd() * Wp), Math.floor(rnd() * Hp), 3, 2); }
      g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, Hp - m(0.45), Wp, m(0.45)); // the footing
      const win = (x, y, w2, h2) => { const lit = rnd() < st.lit; g.fillStyle = st.beam; g.fillRect(x - 3, y - 3, w2 + 6, h2 + 6); g.fillStyle = lit ? '#f4cf82' : '#222a36'; g.fillRect(x, y, w2, h2);
        if (lit) { e.fillStyle = '#e0a24a'; e.globalAlpha = 0.6 + rnd() * 0.35; e.fillRect(x, y, w2, h2); e.globalAlpha = 1; glow(x + w2 / 2, y + h2 / 2, w2 * 1.6, '#e0a24a', 0.22); }
        g.fillStyle = st.beam; g.fillRect(x + w2 / 2 - 1, y, 2, h2); g.fillRect(x, y + h2 / 2 - 1, w2, 2); };
      const rows = Math.max(1, Math.floor((hM - 0.6) / 3)), cols = Math.max(1, Math.floor((wM - 1.2) / 3.2));
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const cx = m(0.6) + (Wp - m(1.2)) * (c + 0.5) / cols, cy = Hp - m(1.9) - r * m(3);
        if (front && r === 0 && Math.abs(cx - Wp / 2) < m(1.6)) continue; // the door is here
        win(cx - m(0.5), cy - m(0.6), m(1), m(1.15));
      }
      if (front) {
        const dw = m(1.3), dh = m(2.3), dx = Wp / 2 - dw / 2, dy = Hp - dh;
        g.fillStyle = st.beam; g.fillRect(dx - m(0.14), dy - m(0.14), dw + m(0.28), dh + m(0.14));
        g.fillStyle = st.noren ? '#1b1410' : shade(st.beam, 1.5); g.fillRect(dx, dy, dw, dh);
        if (st.noren) { g.fillStyle = t.c; g.fillRect(dx - m(0.3), dy - m(0.05), dw + m(0.6), m(0.85)); g.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 1; i < 4; i++) g.fillRect(dx - m(0.3) + (dw + m(0.6)) * i / 4, dy + m(0.2), 2, m(0.6));
          g.font = Math.round(m(0.5)) + 'px "Segoe UI Emoji", "Noto Color Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(t.ic, Wp / 2, dy + m(0.4)); }
        else { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(dx + dw / 2 - 1, dy, 2, dh); g.fillStyle = '#d9b25a'; g.fillRect(dx + dw * 0.78, dy + dh * 0.52, 4, 4); }
        // a lantern by the door
        const lx = dx + dw + m(0.55), ly = dy + m(0.45), lc = t.dz === 'on' || t.dz === 'quest' ? '#ff4a3a' : st.lantern;
        g.fillStyle = '#1c1612'; g.fillRect(lx - 1, ly - m(0.35), 2, m(0.35));
        both((c) => { c.fillStyle = c === g ? mixHex(lc, '#ffffff', 0.45) : lc; c.beginPath(); c.ellipse(lx, ly + m(0.2), m(0.16), m(0.24), 0, 0, 7); c.fill(); });
        glow(lx, ly + m(0.2), m(2.6), lc, 0.5);
        // the sign: a board with the name
        const label = (t.dz === 'on' || t.dz === 'quest' ? '☠ ' : '') + t.n + (t.lvl > 1 ? ' ★' + t.lvl : '');
        const sh = m(0.85), sw = Math.min(Wp - m(0.8), m(8.5)), sx = Wp / 2 - sw / 2, sy = dy - m(0.5) - sh;
        g.fillStyle = '#2a1c10'; g.fillRect(sx - 3, sy - 3, sw + 6, sh + 6); g.fillStyle = '#6b4a2a'; g.fillRect(sx, sy, sw, sh); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(sx, sy + sh / 2, sw, 2);
        both((c) => { const fs = fitText(c, label, sw - m(1.5), Math.round(sh * 0.66), '700 %px Georgia, "Times New Roman", serif'); c.textAlign = 'left'; c.textBaseline = 'middle';
          const tw = c.measureText(label).width, icw = fs * 1.25, x0 = sx + (sw - tw - icw) / 2;
          c.font = fs + 'px "Segoe UI Emoji", "Noto Color Emoji", sans-serif'; c.fillStyle = '#fff'; if (c === g) c.fillText(t.ic, x0, sy + sh / 2 + 1);
          c.font = '700 ' + fs + 'px Georgia, "Times New Roman", serif'; c.fillStyle = c === g ? '#f6e7c4' : '#6b5a3a'; c.fillText(label, x0 + icw, sy + sh / 2 + 1); });
        glow(Wp / 2, sy + sh, sw * 0.6, st.lantern, 0.22);
      }
    }
    return { map: texOf(a), emis: texOf(b) };
  }
  // the surface of a street, as a tile that repeats
  function roadTile(d, kind, rnd) {
    const c = d.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const fill = (col) => { g.fillStyle = col; g.fillRect(0, 0, 128, 128); };
    const speck = (n, cols, sz) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(rnd() * cols.length)]; g.fillRect(rnd() * 128, rnd() * 128, sz * (0.5 + rnd()), sz * (0.5 + rnd())); } };
    if (kind === 'asphalt') { fill('#33353a'); speck(1100, ['rgba(255,255,255,.07)', 'rgba(0,0,0,.16)', 'rgba(255,255,255,.03)'], 2); }
    else if (kind === 'neon') { fill('#222735'); speck(500, ['rgba(255,255,255,.05)', 'rgba(0,0,0,.2)'], 2); g.fillStyle = 'rgba(73,224,255,.4)'; g.fillRect(0, 62, 128, 2); g.fillRect(62, 0, 2, 128); }
    else if (kind === 'walk') { fill('#74777e'); speck(500, ['rgba(255,255,255,.05)', 'rgba(0,0,0,.08)'], 2); g.fillStyle = 'rgba(0,0,0,.28)'; for (let i = 0; i < 128; i += 16) { g.fillRect(i, 0, 1, 128); g.fillRect(0, i, 128, 1); } }
    else if (kind === 'cobble' || kind === 'rubble') { fill('#56564f'); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = 110 + Math.floor(rnd() * 60); g.fillStyle = 'rgb(' + v + ',' + v + ',' + (v - 8) + ')'; g.beginPath(); g.ellipse(x * 16 + 8 + (y % 2 ? 8 : 0) + (rnd() - 0.5) * 3, y * 16 + 8 + (rnd() - 0.5) * 3, 6.4 + rnd() * 1.2, 6 + rnd() * 1.2, 0, 0, 7); g.fill(); } if (kind === 'rubble') speck(60, ['rgba(0,0,0,.35)'], 6); }
    else if (kind === 'paving') { fill('#c6bca5'); speck(400, ['rgba(255,255,255,.08)', 'rgba(0,0,0,.06)'], 2); g.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 128; i += 32) { g.fillRect(i, 0, 1, 128); g.fillRect(0, i, 128, 1); } }
    else if (kind === 'boardwalk') { fill('#9a7446'); g.fillStyle = 'rgba(40,24,8,.45)'; for (let i = 0; i < 128; i += 10) g.fillRect(0, i, 128, 1); for (let i = 0; i < 40; i++) g.fillRect(rnd() * 128, Math.floor(rnd() * 13) * 10, 1, 10); speck(300, ['rgba(255,255,255,.06)', 'rgba(0,0,0,.1)'], 3); }
    else if (kind === 'snow') { fill('#e4ebf1'); speck(500, ['rgba(160,190,220,.25)', 'rgba(255,255,255,.6)'], 3); }
    else if (kind === 'sand') { fill('#d8c48a'); speck(900, ['rgba(255,255,255,.12)', 'rgba(120,90,30,.14)'], 2); }
    else if (kind === 'gravel') { fill('#aaa596'); speck(1500, ['rgba(255,255,255,.18)', 'rgba(0,0,0,.2)', 'rgba(90,80,60,.25)'], 2.5); }
    else { fill('#80603c'); speck(900, ['rgba(255,255,255,.07)', 'rgba(0,0,0,.14)', 'rgba(60,40,15,.3)'], 3); } // dirt
    return c;
  }
  // 🛣 the streets of the town, drawn sharp over the map's own (coarser) drawing: surface, pavements, lines
  function streetLayer(d, th, roads, rnd) {
    const SW = 2048, SH = Math.round(SW * KZ / K), c = d.createElement('canvas'); c.width = SW; c.height = SH; const g = c.getContext('2d'), s = SW / (100 * K), urban = urbanOf(th);
    const all = roads.slice(); if (th.edge === 'street') { const t = 2.9, W0 = 100 * K, D0 = 100 * KZ; all.push({ x1: 0, x2: W0, z1: 0, z2: t, ring: 1 }, { x1: 0, x2: W0, z1: D0 - t, z2: D0, ring: 1 }, { x1: 0, x2: t, z1: 0, z2: D0, ring: 1 }, { x1: W0 - t, x2: W0, z1: 0, z2: D0, ring: 1 }); }
    const rect = (r, pad) => g.fillRect((r.x1 - pad) * s, (r.z1 - pad) * s, (r.x2 - r.x1 + pad * 2) * s, (r.z2 - r.z1 + pad * 2) * s);
    if (urban) { g.fillStyle = g.createPattern(roadTile(d, 'walk', rnd), 'repeat'); for (const r of all) rect(r, 1.9); g.fillStyle = '#3f4146'; for (const r of all) rect(r, 0.2); } // the pavement and its kerb
    else { g.fillStyle = 'rgba(0,0,0,.28)'; for (const r of all) rect(r, 0.22); }
    { const pat = g.createPattern(roadTile(d, th.road, rnd), 'repeat'); if (!urban) { try { pat.setTransform(new (d.defaultView || window).DOMMatrix([0.42, 0, 0, 0.42, 0, 0])); } catch (e) { /* the stones stay large */ } } g.fillStyle = pat; for (const r of all) rect(r, 0); }
    if (th.road === 'asphalt') for (const r of all) { const horiz = r.x2 - r.x1 >= r.z2 - r.z1, wd = horiz ? r.z2 - r.z1 : r.x2 - r.x1, len = horiz ? r.x2 - r.x1 : r.z2 - r.z1; if (wd < 2.6 || r.ring) continue;
      g.fillStyle = 'rgba(226,204,104,.85)'; for (let a = 1; a < len - 2; a += 4.6) { if (horiz) g.fillRect((r.x1 + a) * s, ((r.z1 + r.z2) / 2 - 0.07) * s, 2 * s, 0.14 * s); else g.fillRect(((r.x1 + r.x2) / 2 - 0.07) * s, (r.z1 + a) * s, 0.14 * s, 2 * s); }
      for (let i = 0; i < len / 30; i++) { const a = 4 + rnd() * (len - 8), o = (rnd() - 0.5) * wd * 0.5; g.fillStyle = 'rgba(20,21,24,.9)'; g.beginPath(); g.arc((horiz ? r.x1 + a : (r.x1 + r.x2) / 2 + o) * s, (horiz ? (r.z1 + r.z2) / 2 + o : r.z1 + a) * s, 0.42 * s, 0, 7); g.fill(); g.strokeStyle = 'rgba(120,124,132,.7)'; g.lineWidth = 1.5; g.stroke(); } } // a manhole now and then
    const t = texOf(c); t.anisotropy = 8; return t;
  }
  // 🌒 where a house or a tree keeps the light off the ground (the light comes from the upper left of the map)
  function shadeLayer(d, boxes, trees, sun) {
    const SW = 512, SH = Math.round(SW * KZ / K), c = d.createElement('canvas'); c.width = SW; c.height = SH; const g = c.getContext('2d'), s = SW / (100 * K), kx = -sun.x / sun.y, kz = -sun.z / sun.y;
    g.fillStyle = '#000'; g.fillRect(0, 0, SW, SH); try { g.filter = 'blur(2.2px)'; } catch (e) { /* no blur here */ } g.fillStyle = '#fff';
    const poly = (pts) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0] * s, p[1] * s) : g.moveTo(p[0] * s, p[1] * s))); g.closePath(); g.fill(); };
    for (const b of boxes) { const h = Math.max(1, (b.h || 6) - 2), ox = kx * h, oz = kz * h, P = [[b.x1, b.z1], [b.x2, b.z1], [b.x2, b.z2], [b.x1, b.z2]], Q = P.map((p) => [p[0] + ox, p[1] + oz]);
      poly(P); poly(Q); for (let i = 0; i < 4; i++) poly([P[i], P[(i + 1) % 4], Q[(i + 1) % 4], Q[i]]); }
    for (const t of trees) { g.beginPath(); g.ellipse((t.x + kx * 2.6) * s, (t.z + kz * 2.6) * s, 2.3 * t.s * s, 1.9 * t.s * s, 0, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t;
  }
  // one texture for the far buildings around an urban map
  function farWall(d, rnd) {
    const c = d.createElement('canvas'), e = d.createElement('canvas'); c.width = e.width = 128; c.height = e.height = 256;
    const g = c.getContext('2d'), h = e.getContext('2d'); g.fillStyle = '#14171f'; g.fillRect(0, 0, 128, 256); h.fillStyle = '#000'; h.fillRect(0, 0, 128, 256);
    for (let y = 6; y < 250; y += 12) for (let x = 6; x < 122; x += 12) { const lit = rnd() < 0.26; g.fillStyle = lit ? '#e8c57a' : '#1c2230'; g.fillRect(x, y, 7, 7); if (lit) { h.fillStyle = rnd() < 0.7 ? '#d9a04a' : '#6fb0d8'; h.fillRect(x, y, 7, 7); } }
    const out = { map: texOf(c, true), emis: texOf(e, true) }; out.map.repeat.set(2, 2); out.emis.repeat.set(2, 2); return out;
  }
  // a line of text as a picture (names over heads, markers)
  function textTex(d, text, color, glowC) {
    const c = d.createElement('canvas'), g = c.getContext('2d'); const fs = 44; g.font = '700 ' + fs + 'px "Segoe UI", system-ui, "Noto Color Emoji", sans-serif';
    c.width = Math.ceil(g.measureText(text).width) + 28; c.height = fs + 22;
    g.font = '700 ' + fs + 'px "Segoe UI", system-ui, "Noto Color Emoji", sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,.85)'; g.lineJoin = 'round'; g.strokeText(text, c.width / 2, c.height / 2 + 2);
    if (glowC) { g.shadowColor = glowC; g.shadowBlur = 10; }
    g.fillStyle = color; g.fillText(text, c.width / 2, c.height / 2 + 2);
    const t = texOf(c); t.userData = { ar: c.width / c.height }; return t;
  }

  // ───────────────────────────────────────────── what stands in the town
  const SIZE_H = { s: 6.5, m: 8.5, l: 11, xl: 14 };
  const WALLC = { stone: '#8b8d94', brick: '#93543f', wood: '#7a5636', plaster: '#d9cfba' };
  const URBAN_WALLS = ['#2b2f3a', '#3a3432', '#27323a', '#40302e', '#2f2a38', '#353a40', '#3b3640'];
  function styleOf(t, th, rnd) {
    const danger = t.dz === 'on' || t.dz === 'quest';
    const sign = danger ? '#ff3a2e' : t.biz ? '#ffcf4a' : NEON[hash(t.id || t.n) % NEON.length];
    if (urbanOf(th)) return { urban: true, roofT: 'flat', wallc: th.build === 'scifi' ? mixHex('#1c2230', t.c, 0.12) : URBAN_WALLS[Math.floor(rnd() * URBAN_WALLS.length)], lit: 0.42, sign, lantern: sign, tall: th.build === 'store' ? 1.35 : 1.75 };
    const b = th.build;
    const st = { urban: false, wall: t.wall, wallc: WALLC[t.wall] || WALLC.plaster, beam: '#4a3626', lit: 0.6, sign, lantern: '#ffb45a', roofT: 'gable', tall: 1 };
    if (b === 'japanese') { st.wall = 'plaster'; st.wallc = '#e6dfd0'; st.beam = '#33241a'; st.noren = true; st.lantern = '#ff6a4a'; st.roofT = 'eaves'; }
    else if (b === 'adobe') { st.wall = 'adobe'; st.wallc = '#c7a574'; st.beam = '#6b4a2a'; st.roofT = 'flat'; }
    else if (b === 'stone') { if (t.wall === 'plaster') { st.wall = 'stone'; st.wallc = '#9a9ca3'; } }
    else if (b === 'barn') { st.wall = 'wood'; st.wallc = '#8a3a2e'; st.beam = '#e8e0d0'; }
    else if (b === 'ruin') { st.wall = 'stone'; st.wallc = '#8d9299'; st.lit = 0; st.roofT = 'ruin'; }
    else if (b === 'tent' || b === 'hut') st.roofT = 'tent';
    if (th.snowy) st.snow = true;
    return st;
  }
  // the roof of a house: a ridge along its width, the eaves reaching a little past the walls
  function gableGeo(w, d, rise, over) {
    const x = w / 2 + over, z = d / 2 + over, y0 = -over * (rise / (d / 2)), g = new THREE.BufferGeometry();
    const P = [[-x, y0, z], [x, y0, z], [x, rise, 0], [-x, rise, 0], [-x, y0, -z], [x, y0, -z]];
    const tri = (a, b, c) => [...P[a], ...P[b], ...P[c]];
    g.setAttribute('position', new THREE.Float32BufferAttribute([].concat(tri(0, 1, 2), tri(0, 2, 3), tri(5, 4, 3), tri(5, 3, 2), tri(4, 0, 3), tri(1, 5, 2)), 3));
    g.computeVertexNormals();
    return g;
  }
  function makeKit(d) {
    const mats = new Map();
    const kit = {
      d, glow: [], // (materials that shine at night: their strength follows the hour)
      lam: (hex, extra) => { const k = hex + JSON.stringify(extra || ''); if (!mats.has(k)) mats.set(k, new THREE.MeshLambertMaterial(Object.assign({ color: new THREE.Color(hex) }, extra || {}))); return mats.get(k); },
      shine: (hex, k) => { const m = new THREE.MeshBasicMaterial({ color: 0xffffff }); m.userData = { base: new THREE.Color(hex), k: k || 1.8 }; kit.glow.push(m); return m; },
      box: new THREE.BoxGeometry(1, 1, 1), plane: new THREE.PlaneGeometry(1, 1), sph: new THREE.SphereGeometry(1, 14, 10), cyl: new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), ico: new THREE.IcosahedronGeometry(1, 1),
      cone: new THREE.ConeGeometry(1, 1, 8, 1, true), cone4: new THREE.ConeGeometry(1, 1, 4, 1, true), ring: new THREE.RingGeometry(0.42, 0.6, 28), disc: new THREE.CircleGeometry(1, 20),
    };
    { // four walls without a floor or a lid (x and z from -0.5 to 0.5, y from 0 to 1)
      const pos = [], uv = [], side = (ax, az, bx, bz) => { pos.push(ax, 0, az, bx, 0, bz, bx, 1, bz, ax, 0, az, bx, 1, bz, ax, 1, az); uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); };
      side(-0.5, 0.5, 0.5, 0.5); side(0.5, 0.5, 0.5, -0.5); side(0.5, -0.5, -0.5, -0.5); side(-0.5, -0.5, -0.5, 0.5);
      kit.walls = new THREE.BufferGeometry(); kit.walls.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); kit.walls.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); kit.walls.computeVertexNormals(); }
    kit.free = () => { for (const v of Object.values(kit)) if (v && v.isBufferGeometry) v.dispose(); if (kit.fig) for (const v of Object.values(kit.fig)) v.dispose(); for (const m of mats.values()) m.dispose(); };
    kit.solid = new THREE.CylinderGeometry(1, 1, 1, 12);
    kit.vend = () => { if (kit.vendMat) return kit.vendMat; const c = d.createElement('canvas'); c.width = 64; c.height = 128; const q = c.getContext('2d'); q.fillStyle = '#dfeaf2'; q.fillRect(0, 0, 64, 128); q.fillStyle = '#0d1016'; q.fillRect(0, 84, 64, 44); q.fillStyle = '#39404c'; q.fillRect(8, 100, 48, 14);
      const cols = ['#e0483c', '#3f8fd8', '#f0b23e', '#4fc06a', '#f4f4f4', '#b56bff']; for (let r = 0; r < 4; r++) { q.fillStyle = '#b9c6d0'; q.fillRect(4, 6 + r * 20 + 15, 56, 2); for (let i = 0; i < 6; i++) { q.fillStyle = cols[(r * 2 + i * 5) % 6]; q.fillRect(6 + i * 9, 6 + r * 20, 7, 14); } }
      const m = new THREE.MeshBasicMaterial({ map: texOf(c) }); m.userData = { base: new THREE.Color('#ffffff'), k: 1.35 }; kit.glow.push(m); kit.vendMat = m; return m; };
    kit.mesh = (geo, mat, sx, sy, sz, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x || 0, y || 0, z || 0); return m; };
    return kit;
  }
  function wallMat(kit, tex, glowK) { const m = new THREE.MeshLambertMaterial({ map: tex.map, emissiveMap: tex.emis, emissive: 0xffffff, emissiveIntensity: 1 }); m.userData = { glowK: glowK || 1.5 }; kit.glow.push(m); return m; }
  // a post with the name of a place (for an open place, a tent, a cave)
  function signPost(kit, t, color) {
    const g = new THREE.Group();
    g.add(kit.mesh(kit.cyl, kit.lam('#3a2a1c'), 0.07, 2.4, 0.07, 0, 1.2, 0));
    const tex = textTex(kit.d, t.ic + ' ' + t.n + (t.lvl > 1 ? ' ★' + t.lvl : ''), '#fff4d8', color);
    const w = Math.min(5.5, 0.62 * tex.userData.ar);
    const board = new THREE.Mesh(kit.plane, new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })); board.scale.set(w, 0.62, 1); board.position.set(0, 2.55, 0.02);
    const back = kit.mesh(kit.box, kit.lam('#2a1c10'), w + 0.2, 0.78, 0.06, 0, 2.55, -0.02);
    g.add(back, board);
    return g;
  }
  function buildPlace(kit, t, th, sol, pools) {
    const rnd = rndOf(t.id || t.n), st = styleOf(t, th, rnd), g = new THREE.Group();
    const f = t.foot, x1 = sol ? sol.x1 + 1 : t.x + t.w * f.x1, x2 = sol ? sol.x2 - 1 : t.x + t.w * f.x2, y1 = sol ? sol.y1 : t.y + t.h * f.y1, y2 = sol ? sol.y2 - 0.4 : t.y + t.h * f.y2;
    const w = Math.max(3, (x2 - x1) * K), dp = Math.max(3, (y2 - y1) * KZ), cx = wx((x1 + x2) / 2), cz = wz((y1 + y2) / 2);
    g.position.set(cx, 0, cz);
    g.userData.pick = { tile: t.id };
    const doorPool = () => pools.push({ x: wx(t.door.x), z: cz + dp / 2 + 2.2, r: st.urban ? 7.5 : 5.5, c: new THREE.Color(st.urban ? st.sign : st.lantern), i: st.urban ? 0.95 : 0.7 });
    if (!t.solid) { // an open place (a plaza, a market, a pond, a field): it is painted on the ground – here only its name and a few things
      const r = rndOf('o' + t.id), px = wx(t.x + t.w / 2), pz = wz(t.y + t.h * 0.5);
      g.position.set(px, 0, pz);
      const post = signPost(kit, t, st.sign); post.position.set(-t.w * K * 0.32, 0, t.h * KZ * 0.36); g.add(post);
      if (t.kind === 'plaza') { g.add(kit.mesh(kit.cyl, kit.lam('#8d9299'), 1.5, 0.7, 1.5, 0, 0.35, 0)); g.add(kit.mesh(kit.disc, kit.lam('#3a6f9a'), 1.4, 1.4, 1, 0, 0.62, 0).rotateX(-Math.PI / 2)); g.add(kit.mesh(kit.cyl, kit.lam('#8d9299'), 0.18, 1.6, 0.18, 0, 0.8, 0)); }
      if (t.kind === 'market') for (let i = 0; i < 4; i++) { const sx = (i % 2 ? 1 : -1) * t.w * K * 0.22, sz = (i < 2 ? -1 : 1) * t.h * KZ * 0.16, col = [t.c, '#e0564a', '#3f9fd8', '#f0b23e'][i];
        g.add(kit.mesh(kit.box, kit.lam('#6b4a2a'), 2.6, 0.9, 1.3, sx, 0.45, sz)); g.add(kit.mesh(kit.box, kit.lam(col), 3, 0.12, 1.8, sx, 2.3, sz)); for (const ox of [-1.25, 1.25]) g.add(kit.mesh(kit.cyl, kit.lam('#3a2a1c'), 0.05, 2.3, 0.05, sx + ox, 1.15, sz - 0.6)); }
      if (t.kind === 'camp') { for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4; g.add(kit.mesh(kit.cone4, kit.lam([t.c, '#b9a070', '#8a9a6a'][i], { side: THREE.DoubleSide }), 2.1, 2.6, 2.1, Math.cos(a) * 4.5, 1.3, Math.sin(a) * 3.2)); }
        g.add(kit.mesh(kit.sph, kit.shine('#ff8a2e', 2.4), 0.28, 0.36, 0.28, 0, 0.3, 0)); pools.push({ x: px, z: pz, r: 8, c: new THREE.Color('#ff8a2e'), i: 1 }); }
      if (t.kind === 'forest') for (let i = 0; i < 7; i++) { const tx = (r() - 0.5) * t.w * K * 0.8, tz = (r() - 0.5) * t.h * KZ * 0.7, s = 0.9 + r() * 0.6; g.add(kit.mesh(kit.cyl, kit.lam('#4a3422'), 0.2 * s, 2.4 * s, 0.2 * s, tx, 1.2 * s, tz)); g.add(kit.mesh(kit.cone, kit.lam('#25552f', { flatShading: true }), 1.6 * s, 4.4 * s, 1.6 * s, tx, 4.2 * s, tz)); }
      return g;
    }
    let h = (SIZE_H[t.s] || 8.5) * st.tall * (t.kind === 'tower' ? 2 : t.kind === 'hall' ? 1.25 : 1) + (t.lvl - 1) * 0.5 + (st.urban ? Math.floor(rnd() * 3) * 3.1 : 0);
    if (st.urban) h = 3.6 + Math.max(1, Math.round((h - 3.6) / 3.1)) * 3.1 + 0.7;
    if (t.kind === 'cave') { // a mouth in the rock
      const rock = kit.mesh(kit.ico, kit.lam('#4a4a52', { flatShading: true }), w * 0.62, 5.5, dp * 0.9, 0, 1.2, 0); g.add(rock);
      g.add(kit.mesh(kit.disc, new THREE.MeshBasicMaterial({ color: 0x020203 }), 1.7, 2.2, 1, 0, 1.5, dp * 0.62));
      const post = signPost(kit, t, st.sign); post.position.set(3.2, 0, dp * 0.62 + 0.8); g.add(post); doorPool();
      return g;
    }
    if (st.roofT === 'tent') {
      const r = Math.min(w, dp * 1.6) / 2;
      g.add(kit.mesh(kit.cone4, kit.lam(t.c, { side: THREE.DoubleSide, flatShading: true }), r * 1.15, 5.2, r * 1.15, 0, 2.6, 0).rotateY(Math.PI / 4));
      g.add(kit.mesh(kit.plane, new THREE.MeshBasicMaterial({ color: 0x0a0806 }), 1.5, 2.3, 1, 0, 1.15, r * 0.56).rotateX(-0.5));
      g.add(kit.mesh(kit.sph, kit.shine(st.lantern, 2.2), 0.16, 0.22, 0.16, 1.4, 1.9, r * 0.7));
      const post = signPost(kit, t, st.sign); post.position.set(-r - 0.6, 0, r * 0.75); g.add(post); doorPool();
      return g;
    }
    const wallH = st.roofT === 'ruin' ? h * 0.5 : h;
    const front = facade(kit.d, t, st, w, wallH, true, rnd), side = facade(kit.d, t, st, dp, wallH, false, rnd), back = facade(kit.d, t, st, w, wallH, false, rnd);
    const mF = wallMat(kit, front, st.urban ? 1.3 : 1.2), mS = wallMat(kit, side, 1.3), mB = wallMat(kit, back, 1.3);
    const wall = (mat, ww, x, z, ry) => { const m = new THREE.Mesh(kit.plane, mat); m.scale.set(ww, wallH, 1); m.position.set(x, wallH / 2, z); m.rotation.y = ry; g.add(m); };
    wall(mF, w, 0, dp / 2, 0); wall(mB, w, 0, -dp / 2, Math.PI); wall(mS, dp, w / 2, 0, Math.PI / 2); wall(mS, dp, -w / 2, 0, -Math.PI / 2);
    // what stands out from the front: an awning and a drinks machine in a city; a little roof over the door, a barrel and a crate elsewhere
    if (st.urban) {
      const aw = kit.mesh(kit.box, kit.lam(t.c), w - 0.7, 0.07, 1.3, 0, 3.2, dp / 2 + 0.6); aw.rotation.x = 0.3; g.add(aw);
      g.add(kit.mesh(kit.box, kit.lam('#55585f'), 2.2, 0.12, 0.7, 0, 0.06, dp / 2 + 0.35));
      if (rnd() < 0.7) { const vx = (rnd() < 0.5 ? -1 : 1) * Math.min(w / 2 - 1, 2.6 + rnd() * 2), body = ['#c8332b', '#2b5fc8', '#e8e8ea', '#1f8a5a'][Math.floor(rnd() * 4)];
        g.add(kit.mesh(kit.box, kit.lam(body), 1.0, 1.85, 0.7, vx, 0.925, dp / 2 + 0.4)); g.add(kit.mesh(kit.plane, kit.vend(), 0.86, 1.66, 1, vx, 0.95, dp / 2 + 0.76));
        pools.push({ x: cx + vx, z: cz + dp / 2 + 1.6, r: 3.2, c: new THREE.Color('#cfe6ff'), i: 0.5 }); }
      if (rnd() < 0.5) { const px2 = (rnd() < 0.5 ? -1 : 1) * (w / 2 - 0.5); g.add(kit.mesh(kit.solid, kit.lam('#5a4636'), 0.3, 0.5, 0.3, px2, 0.25, dp / 2 + 0.5)); g.add(kit.mesh(kit.ico, kit.lam('#3f7d3a', { flatShading: true }), 0.42, 0.5, 0.42, px2, 0.85, dp / 2 + 0.5)); }
    } else if (st.roofT === 'gable' || st.roofT === 'eaves') {
      const cn = kit.mesh(kit.box, kit.lam(st.snow ? '#eef3f7' : t.roof), 2.1, 0.09, 1.0, 0, 2.62, dp / 2 + 0.42); cn.rotation.x = 0.32; g.add(cn);
      for (const sx of [-1, 1]) g.add(kit.mesh(kit.box, kit.lam(st.beam), 0.09, 2.5, 0.09, sx * 0.95, 1.25, dp / 2 + 0.78));
      const bx = (rnd() < 0.5 ? -1 : 1) * Math.min(w / 2 - 0.8, 2.3 + rnd() * 1.5);
      g.add(kit.mesh(kit.solid, kit.lam('#7a5232'), 0.36, 0.9, 0.36, bx, 0.45, dp / 2 + 0.5)); g.add(kit.mesh(kit.box, kit.lam('#8a6a3c'), 0.7, 0.7, 0.7, bx + 0.85, 0.35, dp / 2 + 0.55).rotateY(0.3));
    }
    const roofC = st.snow ? '#eef3f7' : t.roof;
    if (st.roofT === 'flat') {
      g.add(kit.mesh(kit.plane, kit.lam(st.urban ? '#15171c' : shade(st.wallc, 0.7)), w, dp, 1, 0, wallH - 0.45, 0).rotateX(-Math.PI / 2));
      if (st.urban) {
        for (let i = 0, n = 1 + Math.floor(rnd() * 3); i < n; i++) { const bw = 1 + rnd() * 1.6; g.add(kit.mesh(kit.box, kit.lam('#3a3d44'), bw, 0.9 + rnd() * 0.9, 1 + rnd(), (rnd() - 0.5) * (w - 3), wallH + 0.1, (rnd() - 0.5) * (dp - 3))); }
        if (rnd() < 0.5) g.add(kit.mesh(kit.cyl, kit.lam('#22252c'), 0.04, 3.5, 0.04, (rnd() - 0.5) * (w - 2), wallH + 1.6, -dp * 0.3));
        if (rnd() < 0.6) g.add(kit.mesh(kit.sph, kit.shine('#ff2a2a', 2.4), 0.09, 0.09, 0.09, w / 2 - 0.3, wallH + 0.15, -dp / 2 + 0.3)); // a red light on the corner of the roof
        // a blade sign down the corner: the name, letter under letter
        const letters = t.n.replace(/[^\p{L}\p{N}]/gu, '').toUpperCase().slice(0, 7);
        if (letters && wallH > 8) { const c = kit.d.createElement('canvas'); c.width = 64; c.height = 64 * letters.length + 16; const q = c.getContext('2d'); q.fillStyle = '#07080c'; q.fillRect(0, 0, c.width, c.height);
          q.strokeStyle = st.sign; q.lineWidth = 4; q.strokeRect(3, 3, c.width - 6, c.height - 6); q.font = '700 44px "Segoe UI", system-ui, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.shadowColor = st.sign; q.shadowBlur = 12; q.fillStyle = '#fff';
          [...letters].forEach((ch, i) => { q.fillText(ch, 32, 40 + i * 64); q.fillText(ch, 32, 40 + i * 64); });
          const bm = new THREE.MeshBasicMaterial({ map: texOf(c), side: THREE.DoubleSide }); bm.userData = { base: new THREE.Color('#ffffff'), k: 1.5 }; kit.glow.push(bm);
          const bh = Math.min(wallH - 5.2, letters.length * 0.95), blade = new THREE.Mesh(kit.plane, bm); blade.scale.set(0.9, bh, 1); blade.position.set((rnd() < 0.5 ? -1 : 1) * (w / 2 + 0.05), 4.6 + bh / 2, dp / 2 + 0.55); blade.rotation.y = Math.PI / 2; g.add(blade);
          pools.push({ x: cx + blade.position.x, z: cz + dp / 2 + 1.5, r: 6, c: new THREE.Color(st.sign), i: 0.55 }); }
      }
    } else if (st.roofT === 'ruin') {
      for (let i = 0; i < 4; i++) g.add(kit.mesh(kit.cyl, kit.lam('#a8acb3'), 0.35, h * (0.5 + rnd() * 0.45), 0.35, -w / 2 + 0.8 + (w - 1.6) * i / 3, h * 0.3, dp / 2 + 1.2));
    } else {
      const rise = t.kind === 'tower' ? Math.max(w, dp) * 0.9 : Math.min(dp * 0.55, 4.2), over = st.roofT === 'eaves' ? 1.1 : 0.55;
      if (t.kind === 'tower') g.add(kit.mesh(kit.cone4, kit.lam(roofC, { flatShading: true }), Math.max(w, dp) * 0.78, rise, Math.max(w, dp) * 0.78, 0, wallH + rise / 2, 0).rotateY(Math.PI / 4));
      else { const roof = new THREE.Mesh(gableGeo(w, dp, rise, over), kit.lam(roofC, { flatShading: true, side: THREE.DoubleSide })); roof.position.y = wallH; g.add(roof);
        if (rnd() < 0.6 && st.roofT === 'gable') g.add(kit.mesh(kit.box, kit.lam(shade(st.wallc, 0.7)), 0.7, 1.6, 0.7, w * 0.28, wallH + rise * 0.7, -dp * 0.2)); } // a chimney
    }
    if (t.lvl > 2 && st.roofT !== 'ruin') { // ⭐ a place of some fame: banners down the front
      for (const sx of [-1, 1]) g.add(kit.mesh(kit.plane, kit.lam(t.c, { side: THREE.DoubleSide }), 0.7, Math.min(3.2, wallH * 0.3), 1, sx * (w / 2 - 0.9), wallH - Math.min(3.2, wallH * 0.3) / 2 - 0.6, dp / 2 + 0.06));
    }
    doorPool();
    g.userData.h = wallH; g.userData.box = { x1: cx - w / 2, x2: cx + w / 2, z1: cz - dp / 2, z2: cz + dp / 2, h: wallH + 2 };
    return g;
  }
  const TREES = { oak: { th: 2.4, tr: 0.22, crown: 'ico', cr: 1.9, cy: 3.6, c: '#3f7d32' }, street: { th: 2.8, tr: 0.13, crown: 'ico', cr: 1.25, cy: 3.6, c: '#3a6f3a' }, planter: { th: 1.1, tr: 0.09, crown: 'ico', cr: 0.75, cy: 1.6, c: '#4a8a44' },
    sakura: { th: 2.3, tr: 0.2, crown: 'ico', cr: 1.8, cy: 3.4, c: '#f2a7c3' }, pine: { th: 1.6, tr: 0.2, crown: 'cone', cr: 1.5, ch: 4.6, cy: 3.7, c: '#25552f' }, snowpine: { th: 1.6, tr: 0.2, crown: 'cone', cr: 1.5, ch: 4.6, cy: 3.7, c: '#dfe9ee' },
    palm: { th: 4.6, tr: 0.15, crown: 'cone', cr: 2.3, ch: 0.9, cy: 4.9, c: '#3f8a3a' }, cactus: { th: 2.1, tr: 0.3, tc: '#4f8f4a' }, dead: { th: 3, tr: 0.16, tc: '#3a3230' } };
  function buildTrees(kit, list) {
    const g = new THREE.Group(), by = {};
    for (const t of list) (by[t.type] = by[t.type] || []).push(t);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Sc = new THREE.Vector3();
    for (const type of Object.keys(by)) {
      const def = TREES[type] || TREES.oak, arr = by[type];
      const trunk = new THREE.InstancedMesh(kit.cyl, kit.lam(def.tc || '#4a3422'), arr.length);
      const crown = def.crown ? new THREE.InstancedMesh(def.crown === 'cone' ? kit.cone : kit.ico, kit.lam(def.c, { flatShading: true }), arr.length) : null;
      arr.forEach((t, i) => { const r = rndOf(type + i + ':' + t.x), s = t.s * (1.05 + r() * 0.35);
        Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.28); P.set(t.x, def.th * s / 2, t.z); Sc.set(def.tr * s, def.th * s, def.tr * s); trunk.setMatrixAt(i, M.compose(P, Q, Sc));
        if (crown) { P.set(t.x, def.cy * s, t.z); if (def.crown === 'cone') Sc.set(def.cr * s, def.ch * s, def.cr * s); else Sc.set(def.cr * s, def.cr * s * 0.9, def.cr * s); crown.setMatrixAt(i, M.compose(P, Q, Sc)); } });
      g.add(trunk); if (crown) g.add(crown);
    }
    return g;
  }
  function buildLamps(kit, lamps, urban) {
    const g = new THREE.Group(), n = lamps.length; if (!n) return g;
    const H = urban ? 5.4 : 3.3;
    const pole = new THREE.InstancedMesh(kit.cyl, kit.lam(urban ? '#1d2027' : '#2a2018'), n), arm = new THREE.InstancedMesh(kit.box, kit.lam(urban ? '#1d2027' : '#2a2018'), n);
    const bulb = new THREE.InstancedMesh(urban ? kit.box : kit.sph, kit.shine('#ffffff', 2.6), n);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Sc = new THREE.Vector3();
    lamps.forEach((l, i) => {
      P.set(l.x, H / 2, l.z); Sc.set(urban ? 0.07 : 0.06, H, urban ? 0.07 : 0.06); pole.setMatrixAt(i, M.compose(P, Q, Sc));
      P.set(l.x + l.ax * 0.5, H, l.z + l.az * 0.5); Sc.set(urban ? Math.abs(l.ax) * 1 + 0.08 : 0.3, 0.07, urban ? Math.abs(l.az) * 1 + 0.08 : 0.3); arm.setMatrixAt(i, M.compose(P, Q, Sc));
      P.set(l.x + l.ax, H - (urban ? 0.1 : 0.28), l.z + l.az); if (urban) Sc.set(0.5 + Math.abs(l.ax) * 0.3, 0.1, 0.5 + Math.abs(l.az) * 0.3); else Sc.set(0.17, 0.22, 0.17); bulb.setMatrixAt(i, M.compose(P, Q, Sc)); bulb.setColorAt(i, l.c);
    });
    g.add(pole, arm, bulb);
    return g;
  }
  // 🧍 a person: a small figure in the colours of their sprite on the map (hair, skin, clothes, ears, hat) – knees and elbows bend
  function buildFigure(kit, look) {
    const L = look || {}, g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const skinC = L.skin || '#eec39a', hairC = L.hair || '#4a3020', skin = kit.lam(skinC), hair = kit.lam(hairC), shirt = kit.lam(L.shirt || '#8aa0c8'), pants = kit.lam(L.dress ? skinC : (L.pants || '#3b4a6b')), dark = kit.lam('#1b1c22'), white = kit.lam('#f4f4f4');
    const G = kit.fig || (kit.fig = { thigh: new THREE.CapsuleGeometry(0.078, 0.28, 3, 10), shin: new THREE.CapsuleGeometry(0.062, 0.3, 3, 10), uarm: new THREE.CapsuleGeometry(0.052, 0.2, 3, 8), farm: new THREE.CapsuleGeometry(0.044, 0.2, 3, 8),
      torso: new THREE.CapsuleGeometry(0.165, 0.24, 4, 12), skirt: new THREE.CylinderGeometry(0.2, 0.36, 0.52, 14, 1, true), cap: new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), tail: new THREE.CylinderGeometry(0.17, 0.1, 1, 10), solid: new THREE.CylinderGeometry(1, 1, 1, 14) });
    const part = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); parent.add(m); return m; };
    const joint = (parent, x, y, z) => { const p = new THREE.Group(); p.position.set(x || 0, y || 0, z || 0); parent.add(p); return p; };
    const leg = (sx) => { const hip = joint(body, sx * 0.092, 0.86, 0); part(hip, G.thigh, pants, 0, -0.2, 0); const knee = joint(hip, 0, -0.41, 0); part(knee, G.shin, pants, 0, -0.2, 0); const shoe = part(knee, kit.box, dark, 0, -0.42, 0.045); shoe.scale.set(0.13, 0.08, 0.24); return { hip, knee }; };
    const arm = (sx) => { const sh = joint(body, sx * 0.24, 1.33, 0); part(sh, G.uarm, shirt, 0, -0.13, 0); const el = joint(sh, 0, -0.27, 0); part(el, G.farm, skin, 0, -0.12, 0); const hand = part(el, kit.sph, skin, 0, -0.27, 0); hand.scale.setScalar(0.05); sh.rotation.z = sx * 0.09; return { sh, el }; };
    const legL = leg(-1), legR = leg(1), armL = arm(-1), armR = arm(1);
    const torso = part(body, G.torso, shirt, 0, 1.12, 0); torso.scale.set(1, 1, 0.68);
    if (L.dress) part(body, G.skirt, kit.lam(L.shirt || '#8aa0c8', { side: THREE.DoubleSide }), 0, 0.7, 0);
    else { const hips = part(body, G.torso, pants, 0, 0.9, 0); hips.scale.set(0.98, 0.42, 0.68); }
    const neck = part(body, G.solid, skin, 0, 1.4, 0); neck.scale.set(0.055, 0.1, 0.055);
    const head = joint(body, 0, 1.565, 0);
    const skull = part(head, kit.sph, skin); skull.scale.set(0.178, 0.19, 0.178);
    for (const sx of [-1, 1]) { const e = part(head, kit.sph, white, sx * 0.068, 0.005, 0.152); e.scale.set(0.036, 0.046, 0.018); const iris = part(head, kit.sph, kit.lam(L.hero ? '#2a4a8a' : '#2a2018'), sx * 0.068, 0.002, 0.164); iris.scale.set(0.021, 0.033, 0.012); }
    let tail = null;
    if (L.style !== 'bald') {
      const cap = part(head, G.cap, hair, 0, 0.014, -0.012); cap.scale.set(0.196, 0.208, 0.2); cap.rotation.x = -0.4;
      const fringe = part(head, kit.box, hair, 0, 0.1, 0.15); fringe.scale.set(0.3, 0.075, 0.07); fringe.rotation.x = 0.35;
      if (L.style === 'long') { const len = L.hero ? 1.0 : 0.66; tail = joint(head, 0, 0.03, -0.12); const m = part(tail, G.tail, hair, 0, -len / 2, 0); m.scale.set(1, len, 0.42); for (const sx of [-1, 1]) { const lock = part(head, kit.box, hair, sx * 0.172, -0.12, 0.03); lock.scale.set(0.05, 0.34, 0.13); } }
      else if (L.style === 'pony') { tail = joint(head, 0, 0.09, -0.19); const k = part(tail, kit.sph, hair); k.scale.setScalar(0.07); const m = part(tail, G.tail, hair, 0, -0.3, -0.04); m.scale.set(0.42, 0.52, 0.42); }
      else if (L.style === 'twin') for (const sx of [-1, 1]) { const m = part(head, G.tail, hair, sx * 0.21, -0.24, -0.03); m.scale.set(0.4, 0.6, 0.4); }
      else if (L.style === 'bob') { const m = part(head, kit.sph, hair, 0, -0.06, -0.04); m.scale.set(0.2, 0.17, 0.19); }
    }
    if (L.ears) for (const sx of [-1, 1]) { const e = part(head, kit.cone, kit.lam(hairC, { side: THREE.DoubleSide }), sx * 0.11, 0.215, 0); e.scale.set(0.07, 0.17, 0.05); e.rotation.z = -sx * 0.25; }
    if (L.beard) { const m = part(head, kit.sph, hair, 0, -0.12, 0.1); m.scale.set(0.11, 0.09, 0.08); }
    if (L.hat === 'helmet') { const m = part(head, G.cap, kit.lam('#9aa0aa'), 0, 0.03, 0); m.scale.set(0.205, 0.22, 0.205); }
    else if (L.hat === 'cap') { const m = part(head, G.solid, kit.lam(L.shirt || '#26335c'), 0, 0.165, 0); m.scale.set(0.185, 0.09, 0.185); const b = part(head, kit.box, dark, 0, 0.125, 0.2); b.scale.set(0.2, 0.02, 0.14); }
    else if (L.hat === 'straw') { const m = part(head, G.solid, kit.lam('#d9c27a'), 0, 0.135, 0); m.scale.set(0.37, 0.03, 0.37); const b = part(head, G.solid, kit.lam('#d9c27a'), 0, 0.2, 0); b.scale.set(0.17, 0.12, 0.17); }
    else if (L.hat === 'chef') { const m = part(head, G.solid, white, 0, 0.29, 0); m.scale.set(0.15, 0.24, 0.15); }
    const fig = { g, body, ph: Math.random() * 6, t: Math.random() * 9, move: 0 };
    fig.tick = (dt, moving, fast) => { fig.move = lerp(fig.move, moving ? 1 : 0, Math.min(1, dt * 9)); const m = fig.move, amp = fast ? 0.95 : 0.62; fig.t += dt; fig.ph += dt * (fast ? 12.5 : 8.2) * m;
      const s = Math.sin(fig.ph), c = Math.cos(fig.ph), br = Math.sin(fig.t * 1.6) * 0.03;
      legL.hip.rotation.x = -s * amp * m; legR.hip.rotation.x = s * amp * m;
      legL.knee.rotation.x = Math.max(0, c) * (fast ? 1.5 : 1.0) * m; legR.knee.rotation.x = Math.max(0, -c) * (fast ? 1.5 : 1.0) * m;
      armL.sh.rotation.x = s * amp * 0.8 * m + br; armR.sh.rotation.x = -s * amp * 0.8 * m - br;
      armL.el.rotation.x = armR.el.rotation.x = -(0.12 + (fast ? 1.1 : 0.4) * m);
      body.position.y = -Math.abs(s) * 0.02 * m * (fast ? 2 : 1); body.rotation.x = (fast ? 0.2 : 0.05) * m; body.rotation.y = s * 0.06 * m; head.rotation.y = -s * 0.04 * m;
      if (tail) tail.rotation.x = 0.08 + (fast ? 0.5 : 0.25) * m + Math.sin(fig.t * 2.2) * 0.03; };
    return fig;
  }

  // ───────────────────────────────────────────── 🧍 your own 3D models (.vrm – the format of VRoid Studio)
  // A model is kept in this browser (IndexedDB), under 'hero' or under the name of a person; nothing is uploaded anywhere.
  const IDB = (typeof indexedDB !== 'undefined' && indexedDB) || W.indexedDB;
  const DB = {
    tx: (mode, fn) => new Promise((res, rej) => { let r; try { r = IDB.open('nai-il-m3', 1); } catch (e) { rej(e); return; }
      r.onupgradeneeded = () => r.result.createObjectStore('models'); r.onerror = () => rej(r.error);
      r.onsuccess = () => { const db = r.result, t = db.transaction('models', mode), q = fn(t.objectStore('models')); t.oncomplete = () => { db.close(); res(q ? q.result : undefined); }; t.onerror = t.onabort = () => { db.close(); rej(t.error); }; }; }),
    get: (k) => DB.tx('readonly', (s) => s.get(k)), put: (k, v) => DB.tx('readwrite', (s) => s.put(v, k)), del: (k) => DB.tx('readwrite', (s) => s.delete(k)), keys: () => DB.tx('readonly', (s) => s.getAllKeys()),
  };
  const modelKey = (name) => (name === 'hero' ? 'hero' : 'n:' + String(name || '').trim().toLowerCase());
  // Reads a .vrm and gives back someone who can stand in the town: { g, tick(dt, moving, fast), free() }
  async function loadVrm(buf) {
    const U = (typeof URL !== 'undefined' && URL) || W.URL, make = U.createObjectURL, blobs = new Map();
    const loader = new THREE.GLTFLoader();
    // the pictures inside the file are decoded straight from memory (the page's rules may not let a script fetch them by address)
    loader.register((parser) => { parser.textureLoader = { isImageBitmapLoader: true, setOptions() { return this; }, setCrossOrigin() { return this; }, setRequestHeader() { return this; }, setPath() { return this; },
      load(url, onLoad, onProgress, onError) { const b = blobs.get(url); if (!b) { if (onError) onError(new Error('picture not found in the file')); return; } createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).then(onLoad, onError); } }; return { name: 'NAI_pictures' }; });
    loader.register((parser) => new THREE.VRMLoaderPlugin(parser));
    U.createObjectURL = function (b) { const u = make.call(U, b); try { blobs.set(u, b); } catch (e) { /* ignore */ } return u; };
    let gltf; try { gltf = await new Promise((res, rej) => loader.parse(buf.slice(0), '', res, rej)); } finally { U.createObjectURL = make; }
    const vrm = gltf.userData.vrm; if (!vrm || !vrm.humanoid) throw new Error('this file has no VRM character in it');
    THREE.VRMUtils.rotateVRM0(vrm); // (older VRM files look the other way)
    const g = new THREE.Group(), lean = new THREE.Group(); g.add(lean); lean.add(vrm.scene);
    vrm.scene.traverse((o) => { o.frustumCulled = false; });
    const H = (n) => vrm.humanoid.getNormalizedBoneNode(n), Rw = (n) => vrm.humanoid.getRawBoneNode(n), v0 = new THREE.Vector3(), v1 = new THREE.Vector3();
    const B = { hips: H('hips'), spine: H('spine'), chest: H('chest') || H('spine'), head: H('head'), lUL: H('leftUpperLeg'), rUL: H('rightUpperLeg'), lLL: H('leftLowerLeg'), rLL: H('rightLowerLeg'), lUA: H('leftUpperArm'), rUA: H('rightUpperArm'), lLA: H('leftLowerArm'), rLA: H('rightLowerArm') };
    if (!B.lUL || !B.lUA) throw new Error('this character has no arms or legs to move');
    // which way each joint turns differs between files: try each one and look where the hand or the foot goes
    const where = (n, out) => { vrm.humanoid.update(); g.updateMatrixWorld(true); return (Rw(n) || Rw('hips')).getWorldPosition(out); };
    const probe = (bone, axis, end, good) => { if (!bone) return 1; const a = where(end, v0).clone(); bone.rotation[axis] = 0.5; const b = where(end, v1).clone(); bone.rotation[axis] = 0; return good(b.sub(a)) ? 1 : -1; };
    const kz = probe(B.lUA, 'z', 'leftHand', (dv) => dv.y < 0);                       // + lowers the left arm
    const kx = probe(B.lUL, 'x', 'leftFoot', (dv) => dv.z > 0);                       // + swings a leg forward
    const kk = probe(B.lLL, 'x', 'leftFoot', (dv) => dv.z < 0);                       // + bends a knee
    B.lUA.rotation.z = kz * 1.25; const ka = probe(B.lUA, 'x', 'leftHand', (dv) => dv.z > 0); // + swings an arm forward
    const ke = probe(B.lLA, 'y', 'leftHand', (dv) => dv.z > 0); B.lUA.rotation.z = 0;  // + bends an elbow
    // their height: as they are, unless far from a person's
    vrm.humanoid.update(); g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(vrm.scene), hgt = Math.max(0.2, box.max.y - box.min.y), sc = clamp(hgt, 1.35, 1.85) / hgt; vrm.scene.scale.multiplyScalar(sc); vrm.scene.position.y = -box.min.y * sc;
    const hipY = B.hips ? B.hips.position.y : 0;
    const a = { g, vrm, isVrm: true, ph: Math.random() * 6, move: 0, t: Math.random() * 9, blink: 2 + Math.random() * 4, height: hgt * sc };
    a.tick = (dt, moving, fast) => {
      a.move = lerp(a.move, moving ? 1 : 0, Math.min(1, dt * 8)); const m = a.move, amp = fast ? 0.95 : 0.6; a.t += dt; a.ph += dt * (fast ? 12.5 : 8.2) * m;
      const s = Math.sin(a.ph), c = Math.cos(a.ph), br = Math.sin(a.t * 1.6) * 0.025;
      B.lUL.rotation.x = kx * s * amp * m; B.rUL.rotation.x = -kx * s * amp * m;
      if (B.lLL) B.lLL.rotation.x = kk * Math.max(0, c) * (fast ? 1.5 : 1.0) * m; if (B.rLL) B.rLL.rotation.x = kk * Math.max(0, -c) * (fast ? 1.5 : 1.0) * m; // (a knee bends while its leg comes forward)
      B.lUA.rotation.z = kz * (1.26 + br); B.rUA.rotation.z = -kz * (1.26 + br);
      B.lUA.rotation.x = -ka * s * amp * 0.75 * m; B.rUA.rotation.x = ka * s * amp * 0.75 * m;
      if (B.lLA) B.lLA.rotation.y = ke * (0.12 + (fast ? 1.1 : 0.4) * m); if (B.rLA) B.rLA.rotation.y = -ke * (0.12 + (fast ? 1.1 : 0.4) * m);
      if (B.spine) B.spine.rotation.y = s * 0.07 * m; if (B.chest) B.chest.rotation.x = br * 0.8;
      if (B.hips) B.hips.position.y = hipY - Math.abs(s) * 0.018 * m * (fast ? 2 : 1);
      lean.rotation.x = (fast ? 0.2 : 0.05) * m;
      if (vrm.expressionManager) { a.blink -= dt; const v = a.blink < 0 ? (a.blink > -0.13 ? 1 : 0) : 0; if (a.blink < -0.13) a.blink = 2.5 + Math.random() * 4; try { vrm.expressionManager.setValue('blink', v); } catch (e) { /* this face cannot blink */ } }
      vrm.update(Math.min(dt, 0.05));
    };
    a.free = () => { try { THREE.VRMUtils.deepDispose(vrm.scene); } catch (e) { /* ignore */ } };
    a.tick(0.016, false, false);
    return a;
  }

  // ───────────────────────────────────────────── shaders
  const NOISE = `
    float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p){ return vnoise(p) * 0.55 + vnoise(p * 2.13 + 7.1) * 0.3 + vnoise(p * 4.7 + 3.3) * 0.15; }`;
  const GROUND_VS = 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  const GROUND_FS = `
    #define NP ${V3.pools}
    uniform sampler2D tMap; uniform sampler2D tStreet; uniform sampler2D tShade; uniform sampler2D tRefl; uniform mat4 reflVP; uniform vec2 mapSize; uniform vec3 outside;
    uniform vec4 pool[NP]; uniform vec3 poolC[NP]; uniform int poolN;
    uniform vec3 ambient; uniform vec3 sunC; uniform vec3 sunDir; uniform vec3 fogC; uniform float fogD; uniform float wet; uniform float rain; uniform float reflOn; uniform float time; uniform float snow; uniform float dark;
    varying vec3 vW;
    ${NOISE}
    void main(){
      vec2 uv = vec2(vW.x / mapSize.x, 1.0 - vW.z / mapSize.y);
      float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
      vec3 base = mix(outside, texture2D(tMap, clamp(uv, 0.002, 0.998)).rgb, inside);
      float grain = vnoise(vW.xz * 2.6) * 0.5 + vnoise(vW.xz * 9.0) * 0.5;
      base *= 0.78 + 0.44 * grain;
      vec4 street = texture2D(tStreet, clamp(uv, 0.001, 0.999)) * inside;       // the streets, drawn sharp
      base = mix(base, street.rgb * (0.9 + 0.2 * grain), street.a);
      float shade = texture2D(tShade, clamp(uv, 0.001, 0.999)).r * inside;       // where a house or a tree keeps the light off
      base *= dark;
      base = mix(base, vec3(0.86, 0.9, 0.95), snow * (0.55 + 0.3 * grain));
      float pud = smoothstep(0.42, 0.62, fbm(vW.xz * 0.16 + 3.7));
      float wetK = wet * mix(0.42, 1.0, pud);
      base *= mix(1.0, 0.5, wetK);                              // wet ground is darker
      vec3 V = normalize(cameraPosition - vW);
      float dist = length(cameraPosition - vW);
      vec2 rip = vec2(vnoise(vW.xz * 5.0 + time * 2.3), vnoise(vW.zx * 5.0 - time * 2.1)) - 0.5;
      vec3 N = normalize(vec3(rip.x * 0.10 * rain * pud, 1.0, rip.y * 0.10 * rain * pud));
      vec3 lit = base * (ambient * (1.0 - 0.3 * shade) + sunC * max(dot(N, sunDir), 0.0) * (1.0 - shade));
      vec3 spec = vec3(0.0);
      for (int i = 0; i < NP; i++) { if (i >= poolN) break;
        vec2 dl = vW.xz - pool[i].xy; float d2 = dot(dl, dl), r = pool[i].z;
        float a = pool[i].w * exp(-d2 / (r * r * 0.36));
        lit += base * poolC[i] * a * 0.85;
        // the light itself, stretched towards you on the wet ground
        vec3 Ldir = normalize(vec3(pool[i].x, 4.5, pool[i].y) - vW); vec3 Hh = normalize(Ldir + V);
        spec += poolC[i] * pool[i].w * pow(max(dot(N, Hh), 0.0), 60.0) * exp(-d2 / (r * r * 3.0)) * 0.9; }
      float fres = pow(1.0 - max(dot(V, N), 0.0), 4.0); fres = mix(0.025, 1.0, fres);
      vec4 rp = reflVP * vec4(vW, 1.0); vec2 ruv = rp.xy / rp.w * 0.5 + 0.5 + rip * (0.004 + 0.02 * rain * pud);
      vec2 edge = smoothstep(vec2(0.0), vec2(0.06), ruv) * smoothstep(vec2(0.0), vec2(0.06), 1.0 - ruv);
      vec3 refl = mix(fogC * 1.4, min(texture2D(tRefl, clamp(ruv, 0.001, 0.999)).rgb, vec3(2.5)), reflOn * edge.x * edge.y * step(0.0, rp.w));
      float k = wetK * fres;
      vec3 col = lit * (1.0 - 0.4 * k) + refl * k * 1.15 + spec * wetK;
      float fog = 1.0 - exp(-fogD * fogD * dist * dist);
      gl_FragColor = vec4(mix(col, fogC, fog), 1.0);
      #include <colorspace_fragment>
    }`;
  const RAIN_VS = `
    attribute float aEnd; uniform float time; uniform vec3 box; uniform float len; uniform float speed; uniform float sway; varying float vA;
    void main(){ vec3 p = position; float k = fract(p.x * 37.7 + p.z * 11.3);
      p.y = fract(p.y - time * speed * (0.85 + 0.3 * k));
      vec2 xz = cameraPosition.xz + (fract(p.xz - cameraPosition.xz / box.xz) - 0.5) * box.xz;
      vec3 w = vec3(xz.x + sin(time * 0.9 + k * 40.0) * sway, p.y * box.y, xz.y + cos(time * 0.7 + k * 31.0) * sway);
      w += aEnd * vec3(-0.05, len, 0.02);
      vec4 mv = viewMatrix * vec4(w, 1.0); vA = clamp(1.0 - (-mv.z) / (box.x * 0.5), 0.0, 1.0) * (0.5 + 0.5 * k);
      gl_PointSize = clamp(90.0 / max(1.0, -mv.z), 1.5, 5.0);
      gl_Position = projectionMatrix * mv; }`;
  const RAIN_FS = 'uniform vec3 color; uniform float alpha; varying float vA; void main(){ gl_FragColor = vec4(color, alpha * vA);\n#include <colorspace_fragment>\n}';
  const POST_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const BRIGHT_FS = 'uniform sampler2D t; uniform float th; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(th, th + 0.6, l), 1.0); }';
  const BLUR_FS = `uniform sampler2D t; uniform vec2 dir; varying vec2 vUv;
    void main(){ vec3 c = texture2D(t, vUv).rgb * 0.227027;
      c += (texture2D(t, vUv + dir * 1.3846).rgb + texture2D(t, vUv - dir * 1.3846).rgb) * 0.316216;
      c += (texture2D(t, vUv + dir * 3.2308).rgb + texture2D(t, vUv - dir * 3.2308).rgb) * 0.070270;
      gl_FragColor = vec4(c, 1.0); }`;
  const FINAL_FS = `uniform sampler2D t; uniform sampler2D b1; uniform sampler2D b2; uniform sampler2D b3; uniform float bloom; uniform float time; uniform float expo; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
    void main(){ vec3 c = texture2D(t, vUv).rgb;
      c += (texture2D(b1, vUv).rgb * 0.55 + texture2D(b2, vUv).rgb * 0.5 + texture2D(b3, vUv).rgb * 0.45) * bloom;
      c *= expo;
      c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);          // filmic curve
      vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.55;                        // darker corners
      c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
      c += (h(gl_FragCoord.xy) - 0.5) / 160.0;                               // a little grain: no bands in the dark
      gl_FragColor = vec4(c, 1.0); }`;

  // ───────────────────────────────────────────── the view
  let V = null;
  const CSS = '.nai-il-m3{position:absolute;inset:0;z-index:6;display:none;overflow:hidden;border-radius:inherit;background:#05070f}'
    + '.nai-il-m3 canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block;cursor:grab;touch-action:none;outline:none}'
    + '.nai-il-m3.drag canvas{cursor:grabbing}'
    + '.nai-il-m3-mini{position:absolute;right:10px;bottom:10px;width:150px;height:150px;border-radius:50%;z-index:7;pointer-events:none;box-shadow:0 0 0 2px rgba(255,255,255,.22),0 4px 14px rgba(0,0,0,.6);display:none;background:#0b0d14}'
    + '.nai-il-m3-bar{position:absolute;right:170px;bottom:10px;z-index:7;display:none;gap:4px;flex-direction:column;align-items:flex-end}'
    + '.nai-il-m3-bar.flat{right:10px}'
    + '.nai-il-m3-bar button{font:600 11px sans-serif!important;padding:4px 9px!important;border-radius:9px!important;border:1px solid rgba(255,255,255,.3)!important;background:rgba(14,17,27,.82)!important;color:#fff!important;cursor:pointer;white-space:nowrap}'
    + '.nai-il-m3-bar button.on{border-color:#27e0ff!important;color:#bff4ff!important}'
    + '.nai-il-m3-models{position:absolute;right:10px;bottom:176px;z-index:8;width:330px;max-width:calc(100% - 20px);max-height:60%;overflow:auto;background:rgba(14,17,27,.95);border:1px solid rgba(255,255,255,.25);border-radius:12px;padding:10px 12px;font:13px sans-serif;color:#fff;box-sizing:border-box}'
    + '.nai-il-m3-models .row{display:flex;align-items:center;gap:6px;padding:4px 0;border-top:1px solid rgba(255,255,255,.08)}.nai-il-m3-models .row>span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.nai-il-m3-models .row small{color:#9aa3b8;display:block;overflow:hidden;text-overflow:ellipsis}'
    + '.nai-il-m3-models button{font:600 11px sans-serif!important;padding:3px 8px!important;border-radius:8px!important;border:1px solid rgba(255,255,255,.3)!important;background:rgba(255,255,255,.08)!important;color:#fff!important;cursor:pointer}.nai-il-m3-models p{margin:6px 0 2px;color:#b9c0d4;font-size:12px;line-height:1.35}'
    + '.nai-il-m3-tip{position:absolute;left:50%;top:10px;transform:translateX(-50%);z-index:7;font:600 12px sans-serif;color:#fff;background:rgba(14,17,27,.8);border-radius:10px;padding:5px 11px;pointer-events:none;white-space:nowrap;transition:opacity .6s;max-width:92%;overflow:hidden;text-overflow:ellipsis}'
    + '.nai-il-map-board.v3d>.nai-il-map-tile,.nai-il-map-board.v3d>.nai-il-map-depth,.nai-il-map-board.v3d>.nai-il-map-sky,.nai-il-map-board.v3d>.nai-il-map-chest,.nai-il-map-board.v3d>.nai-il-map-cv,.nai-il-map-board.v3d>.nai-il-map-portal{visibility:hidden!important;pointer-events:none!important}'
    + '.nai-il-map-board.v3d>.nai-il-map-enter{left:50%!important;top:auto!important;bottom:4%!important;transform:translateX(-50%)!important;font-size:14px!important}'
    + '.nai-il-map-board.v3d>.nai-il-map-card{left:auto!important;right:10px!important;top:44px!important;bottom:auto!important}';
  function createView(ui) {
    const v3 = ui.v3, d = ui.doc, view = v3.view, board = v3.board;
    if (!d.getElementById('nai-il-m3-css')) { const st = d.createElement('style'); st.id = 'nai-il-m3-css'; st.textContent = CSS; (d.head || d.documentElement).appendChild(st); }
    const mk = (tag, cls) => { const e = d.createElement(tag); if (cls) e.className = cls; return e; };
    const wrap = mk('div', 'nai-il-m3'), canvas = mk('canvas'), mini = mk('canvas', 'nai-il-m3-mini'), bar = mk('div', 'nai-il-m3-bar'), tip = mk('div', 'nai-il-m3-tip');
    canvas.tabIndex = -1; wrap.appendChild(canvas); mini.width = mini.height = 300;
    const btn = (title, fn) => { const b = mk('button'); b.type = 'button'; b.title = title; for (const ev of ['pointerdown', 'pointerup']) b.addEventListener(ev, (e) => e.stopPropagation()); b.addEventListener('click', (e) => { e.stopPropagation(); fn(); b.blur(); }); bar.appendChild(b); return b; };
    const say = (m) => { if (ui.say) ui.say(m); };
    const me = { ui, active: false, err: 0 };
    let R = null; // the renderer and what it draws with – made the first time the 3D view is shown
    let town = null, kit = null, sig = '', world = null, mood = null, moodKey = '', flat = null, places = [], boxes = [], pools = [], lampN = 0;
    let yaw = 0, pitch = V3.pitch, dist = V3.dist, heading = Math.PI, run = false, drag = null, raf = 0, last = 0, frameN = 0, slow = 0, slowN = 0, fpsAvg = 16, tipUntil = 0;
    let hero = null, heroSig = '', heroAt = null, heroMoving = 0;
    const actors = new Map();
    let peopleAt = 0, worldAt = 0, lightsAt = 0, driveAt = 0;
    // 🧍 your own models: which names have one in this browser, and the ones already read
    const have = new Map(), models = new Map(); let panel = null;
    DB.keys().then(async (ks) => { for (const k of ks || []) { try { const r = await DB.get(k); have.set(k, { file: (r && r.file) || 'model.vrm', name: (r && r.name) || '' }); } catch (e) { /* ignore */ } } heroSig = ''; }).catch(() => { /* no storage here: the built-in figures stay */ });
    const wantModel = (key) => { if (!have.has(key) || models.has(key)) return; models.set(key, 'wait');
      DB.get(key).then((r) => loadVrm(r.buf)).then((a) => { a.g.add(vrmBlob()); models.set(key, a); heroSig = ''; }).catch((e) => { console.error('[NovelAI Living Map 3D] model', key, e); models.set(key, null); say('🧍 The model for ' + (key === 'hero' ? 'you' : key.slice(2)) + ' could not be read (' + String(e && e.message || e).slice(0, 90) + ') – the built-in figure stays.'); }); };
    const vrmOf = (key) => { const m = models.get(key); return m && m.isVrm ? m : null; };
    const vrmBlob = () => { const r = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.scale.set(0.36, 0.36, 1); r.position.y = 0.03; r.layers.set(1); return r; };
    me.setModel = async (key, buf, file, name) => { const a = await loadVrm(buf); await DB.put(key, { buf, file: file || 'model.vrm', name: name || '', at: Date.now() }); have.set(key, { file: file || 'model.vrm', name: name || '' });
      const old = vrmOf(key); if (old) { if (old.g.parent) old.g.parent.remove(old.g); old.free(); } a.g.add(vrmBlob()); models.set(key, a); heroSig = ''; peopleAt = 0; worldAt = 0; return true; };
    me.delModel = async (key) => { await DB.del(key); have.delete(key); const old = vrmOf(key); if (old) { if (old.g.parent) old.g.parent.remove(old.g); old.free(); } models.delete(key); heroSig = ''; peopleAt = 0; worldAt = 0; };
    const pickFile = (key, name) => { const inp = d.createElement('input'); inp.type = 'file'; inp.accept = '.vrm,.glb,model/gltf-binary'; inp.style.display = 'none'; (d.body || d.documentElement).appendChild(inp);
      inp.addEventListener('change', async () => { const f = inp.files && inp.files[0]; inp.remove(); if (!f) return;
        try { showTip('🧍 Reading ' + f.name + '…', 60000); const buf = await f.arrayBuffer(); await me.setModel(key, buf, f.name, name); showTip('🧍 ' + (key === 'hero' ? 'You are' : name + ' is') + ' now shown with ' + f.name, 5000); }
        catch (e) { console.error('[NovelAI Living Map 3D]', e); showTip('🧍 That file could not be used: ' + String(e && e.message || e).slice(0, 90), 9000); }
        if (panel) openModels(); });
      inp.click(); };
    const openModels = () => {
      if (panel) panel.remove(); panel = mk('div', 'nai-il-m3-models'); for (const ev of ['click', 'pointerdown', 'pointerup', 'wheel']) panel.addEventListener(ev, (e) => e.stopPropagation());
      const head = mk('div'); head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;font-weight:700'; head.textContent = '🧍 3D models'; const x = mk('button'); x.textContent = '✕'; x.addEventListener('click', () => { panel.remove(); panel = null; }); head.appendChild(x); panel.appendChild(head);
      const rows = [{ key: 'hero', label: 'You' + (world && world.hero.name ? ' (' + world.hero.name + ')' : ''), name: (world && world.hero.name) || '' }];
      const seen = new Set(['hero']); for (const q of v3.people()) { if (q.beast) continue; const k = modelKey(q.n); if (seen.has(k)) continue; seen.add(k); rows.push({ key: k, label: q.n, name: q.n }); }
      for (const [k, r] of have) if (!seen.has(k)) rows.push({ key: k, label: r.name || k.slice(2), name: r.name || k.slice(2), away: true });
      for (const r of rows) { const row = mk('div', 'row'), sp = mk('span'), h = have.get(r.key); sp.textContent = r.label + (r.away ? ' (not here)' : ''); const sm = mk('small'); sm.textContent = h ? h.file : 'built-in figure'; sp.appendChild(sm); row.appendChild(sp);
        const b = mk('button'); b.textContent = h ? '📂 Change' : '📂 Load .vrm'; b.title = 'Choose a .vrm file for ' + r.label; b.addEventListener('click', () => pickFile(r.key, r.name)); row.appendChild(b);
        if (h) { const rm = mk('button'); rm.textContent = '✖'; rm.title = 'Back to the built-in figure'; rm.addEventListener('click', async () => { await me.delModel(r.key); openModels(); }); row.appendChild(rm); }
        panel.appendChild(row); }
      const note = mk('p'); note.textContent = 'A .vrm is a 3D character – make one for free in VRoid Studio (hair, face, clothes; no modelling) and export it. A model is kept in this browser only, for the person of that name in any story.'; panel.appendChild(note);
      board.appendChild(panel);
    };

    const b3d = btn('Switch between the flat map and the 3D view of the town', () => { cfg.on = !cfg.on; S.GM_setValue('map3d', cfg.on); v3.repaint(); sync(true); say(cfg.on ? '🧊 The town in 3D: W A S D walk (Shift runs), drag to look around, the wheel zooms, click a door or a person. 🗺 2D brings the flat map back.' : '🗺 The flat map is back. 🧊 3D shows the town in 3D again.'); });
    const bNight = btn('🌃 Night look: always a rainy night with the signs lit. Off: the hour and the weather of the story, as on the map', () => { cfg.night = !cfg.night; S.GM_setValue('map3dNight', cfg.night); moodKey = ''; sync(true); say(cfg.night ? '🌃 Night look: the town is always shown on a rainy night.' : '🌗 The hour and the weather follow the story again.'); });
    const bModels = btn('🧍 Show yourself or anyone here with a 3D model of your own (a .vrm file, as VRoid Studio makes them)', () => { if (panel) { panel.remove(); panel = null; } else openModels(); });
    const bQ = btn('Picture quality. High: glow, reflections on the wet ground, more rain. Light: none of them – for a slower computer', () => { cfg.q = cfg.q === 'high' ? 'low' : 'high'; S.GM_setValue('map3dQ', cfg.q); slowN = 0; slow = 0; resize(true); showBar(); say(cfg.q === 'high' ? '✨ High quality: glow and reflections.' : '🍃 Light quality: no glow and no reflections – easier on the computer.'); });
    const showBar = () => {
      const isTown = !!world && world.level === 'town' && !world.editing;
      bar.style.display = isTown ? 'flex' : 'none';
      bar.classList.toggle('flat', !me.active);
      b3d.textContent = !cfg.ok ? '🧊 3D not available' : me.active ? '🗺 2D' : '🧊 3D'; b3d.classList.toggle('on', me.active);
      bNight.style.display = bQ.style.display = bModels.style.display = me.active ? '' : 'none'; bModels.textContent = '🧍 Models'; if (!me.active && panel) { panel.remove(); panel = null; }
      bNight.textContent = cfg.night ? '🌃 Night look' : '🌗 Story hour'; bNight.classList.toggle('on', cfg.night);
      bQ.textContent = cfg.q === 'high' ? '✨ High' : '🍃 Light';
      mini.style.display = me.active ? 'block' : 'none';
      tip.style.display = me.active ? '' : 'none';
    };
    const showTip = (text, ms) => { tip.textContent = text; tip.style.opacity = '1'; tipUntil = Date.now() + (ms || 6000); };

    // ── the renderer
    const makeR = () => {
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
      const gl2 = renderer.capabilities.isWebGL2, hdr = gl2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
      const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05070f); scene.fog = new THREE.FogExp2(0x070a14, 0.011);
      const camera = new THREE.PerspectiveCamera(58, 1.5, 0.25, 1200); camera.layers.enable(1);
      const reflCam = new THREE.PerspectiveCamera(58, 1.5, 0.25, 1200);
      const amb = new THREE.AmbientLight(0xffffff, 1), sun = new THREE.DirectionalLight(0xffffff, 1); sun.position.set(-0.45, 0.8, 0.4);
      const heroLight = new THREE.PointLight(0xc9d6ff, 0, 11, 1.6);
      const near = []; for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffffff, 0, 22, 1.7); near.push(l); scene.add(l); }
      scene.add(amb, sun, heroLight);
      const rtOpt = { type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true };
      const rtMain = new THREE.WebGLRenderTarget(4, 4, rtOpt), rtRefl = new THREE.WebGLRenderTarget(4, 4, rtOpt);
      const rtB = []; for (let i = 0; i < 6; i++) rtB.push(new THREE.WebGLRenderTarget(4, 4, Object.assign({}, rtOpt, { depthBuffer: false })));
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); quad.frustumCulled = false;
      const pscene = new THREE.Scene(); pscene.add(quad); const pcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const sm = (fs, u) => new THREE.ShaderMaterial({ vertexShader: POST_VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
      const mBright = sm(BRIGHT_FS, { t: { value: null }, th: { value: 1.0 } }), mBlur = sm(BLUR_FS, { t: { value: null }, dir: { value: new THREE.Vector2() } });
      const mFinal = sm(FINAL_FS, { t: { value: null }, b1: { value: null }, b2: { value: null }, b3: { value: null }, bloom: { value: 1 }, time: { value: 0 }, expo: { value: 1 } });
      const pass = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(pscene, pcam); };
      // the ground
      const gU = { tMap: { value: null }, tStreet: { value: null }, tShade: { value: null }, tRefl: { value: rtRefl.texture }, reflVP: { value: new THREE.Matrix4() }, mapSize: { value: new THREE.Vector2(100 * K, 100 * KZ) }, outside: { value: new THREE.Color(0x222222) },
        pool: { value: Array.from({ length: V3.pools }, () => new THREE.Vector4()) }, poolC: { value: Array.from({ length: V3.pools }, () => new THREE.Vector3()) }, poolN: { value: 0 },
        ambient: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(-0.45, 0.8, 0.4).normalize() }, fogC: { value: new THREE.Color() }, fogD: { value: 0.01 },
        wet: { value: 0 }, rain: { value: 0 }, reflOn: { value: 1 }, time: { value: 0 }, snow: { value: 0 }, dark: { value: 1 } };
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.ShaderMaterial({ vertexShader: GROUND_VS, fragmentShader: GROUND_FS, uniforms: gU }));
      ground.rotation.x = -Math.PI / 2; ground.position.set(50 * K, 0, 50 * KZ); ground.layers.set(1); ground.frustumCulled = false; scene.add(ground);
      // rain and snow
      const fall = (n, lines) => { const g = new THREE.BufferGeometry(), per = lines ? 2 : 1, pos = new Float32Array(n * per * 3), end = new Float32Array(n * per);
        for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); for (let k = 0; k < per; k++) { pos.set([x, y, z], (i * per + k) * 3); end[i * per + k] = k; } }
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
        const m = new THREE.ShaderMaterial({ vertexShader: RAIN_VS, fragmentShader: RAIN_FS, transparent: true, depthWrite: false, blending: lines ? THREE.AdditiveBlending : THREE.NormalBlending,
          uniforms: { time: { value: 0 }, box: { value: new THREE.Vector3(46, 26, 46) }, len: { value: lines ? 0.75 : 0 }, speed: { value: lines ? 1.25 : 0.09 }, sway: { value: lines ? 0 : 0.6 }, color: { value: new THREE.Color(lines ? 0x9fb4d8 : 0xffffff) }, alpha: { value: lines ? 0.5 : 0.9 } } });
        const o = lines ? new THREE.LineSegments(g, m) : new THREE.Points(g, m); o.frustumCulled = false; o.layers.set(1); o.visible = false; scene.add(o); return o; };
      const rainO = fall(V3.rain, true), snowO = fall(1400, false);
      // the sky at night
      const sg = new THREE.BufferGeometry(), sp = new Float32Array(700 * 3); for (let i = 0; i < 700; i++) { const a = Math.random() * 6.283, e = 0.08 + Math.random() * 1.4, r = 900; sp.set([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r], i * 3); }
      sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
      const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.7, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9 })); stars.frustumCulled = false; scene.add(stars);
      const moon = new THREE.Mesh(new THREE.CircleGeometry(26, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.75, 1.9), fog: false })); moon.position.set(-320, 420, -620); scene.add(moon);
      const people = new THREE.Group(), extras = new THREE.Group(); scene.add(people, extras);
      return { renderer, hdr, scene, camera, reflCam, amb, sun, heroLight, near, rtMain, rtRefl, rtB, pass, mBright, mBlur, mFinal, gU, ground, rainO, snowO, stars, moon, people, extras, w: 0, h: 0 };
    };
    const post = () => cfg.q === 'high' && R.hdr;
    const resize = (force) => {
      if (!R) return;
      const pr = Math.min(view.devicePixelRatio || 1, cfg.q === 'high' ? 1.5 : 1), w = Math.max(2, Math.round(wrap.clientWidth * pr)), h = Math.max(2, Math.round(wrap.clientHeight * pr));
      if (!force && w === R.w && h === R.h) return;
      R.w = w; R.h = h; R.renderer.setSize(w, h, false);
      R.camera.aspect = R.reflCam.aspect = w / h; R.camera.updateProjectionMatrix(); R.reflCam.updateProjectionMatrix();
      if (post()) { R.rtMain.setSize(w, h); R.rtRefl.setSize(Math.round(w / 2), Math.round(h / 2)); [2, 2, 4, 4, 8, 8].forEach((k, i) => R.rtB[i].setSize(Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k)))); }
      R.gU.reflOn.value = post() ? 1 : 0;
      R.rainO.geometry.setDrawRange(0, (cfg.q === 'high' ? V3.rain : V3.rainLow) * 2);
    };

    // ── the town, built from the map
    const freeTree = (o) => o.traverse((x) => { if (x.geometry && !Object.values(kit || {}).includes(x.geometry) && !(kit && kit.fig && Object.values(kit.fig).includes(x.geometry))) x.geometry.dispose(); const ms = x.material ? (Array.isArray(x.material) ? x.material : [x.material]) : []; for (const m of ms) { for (const k of ['map', 'emissiveMap']) if (m[k]) m[k].dispose(); m.dispose(); } });
    const buildTown = (w) => {
      if (town) { R.scene.remove(town); freeTree(town); if (kit) kit.free(); }
      for (const a of actors.values()) R.people.remove(a.g); actors.clear(); if (hero) { R.people.remove(hero.g); hero = null; heroSig = ''; }
      R.extras.clear();
      kit = makeKit(d); town = new THREE.Group(); places = []; boxes = []; pools = [];
      const th = w.th, urban = urbanOf(th), rnd = rndOf('town' + w.id);
      // the ground: the map's own drawing of the streets, squares and fields – without what stands up
      const LW = 480, LH = 400; flat = d.createElement('canvas');
      const up = S.mapPaintTown(flat, LW, LH, w.tiles.map((t) => Object.assign({}, t.raw, { px: (t.x / 100) * LW, py: (t.y / 100) * LH, ps: (t.w / 100) * LW })), w.id, w.theme, { flat: true });
      const gt = texOf(flat); gt.magFilter = THREE.LinearFilter; gt.generateMipmaps = true; if (R.gU.tMap.value) R.gU.tMap.value.dispose(); R.gU.tMap.value = gt;
      R.gU.outside.value.set(th.ground[0]).convertSRGBToLinear(); R.gU.dark.value = urban ? 0.5 : 1;
      const cw = (px) => px / LW * 100 * K, cz2 = (py) => py / LH * 100 * KZ;
      for (const t of w.tiles) { const sol = w.solids.find((s) => s.id === t.id) || null; const g = buildPlace(kit, t, th, t.solid ? sol : null, pools); town.add(g); places.push(g); if (g.userData.box) boxes.push(g.userData.box); }
      const inBox = (x, z, pad) => boxes.some((b) => x > b.x1 - pad && x < b.x2 + pad && z > b.z1 - pad && z < b.z2 + pad);
      // 🏙 in a city the streets are lined with houses: nobody lives in them for the story, but you cannot walk through them
      const fill = [];
      if (urban) {
        const W0 = 100 * K, D0 = 100 * KZ, roads = (up.roads || []).map((r) => ({ x1: cw(r.x), x2: cw(r.x + r.w), z1: cz2(r.y), z2: cz2(r.y + r.h) }));
        const keepOut = w.tiles.map((t) => (t.solid ? { x1: wx(t.x + t.w * t.foot.x1) - 1.5, x2: wx(t.x + t.w * t.foot.x2) + 1.5, z1: wz(t.y + t.h * t.foot.y1) - 1.5, z2: wz(t.y + t.h) + 8 } : { x1: wx(t.x) - 1, x2: wx(t.x + t.w) + 1, z1: wz(t.y) - 1, z2: wz(t.y + t.h) + 5 })).concat(roads.map((r) => ({ x1: r.x1 - 1.6, x2: r.x2 + 1.6, z1: r.z1 - 1.6, z2: r.z2 + 1.6 })));
        const spots = v3.people().map((q) => ({ x: wx(q.x), z: wz(q.y), r: 4 })).concat([{ x: wx(v3.pos.x), z: wz(v3.pos.y), r: 7 }], w.portal ? [{ x: wx(w.portal.x), z: wz(w.portal.y - 2), r: 10 }] : [], w.chest ? [{ x: wx(w.chest.x), z: wz(w.chest.y), r: 4 }] : []);
        const free = (b) => b.x1 > 4 && b.x2 < W0 - 4 && b.z1 > 4 && b.z2 < D0 - 4 && !keepOut.some((o) => b.x1 < o.x2 && b.x2 > o.x1 && b.z1 < o.z2 && b.z2 > o.z1) && !fill.some((o) => b.x1 < o.x2 + 0.3 && b.x2 > o.x1 - 0.3 && b.z1 < o.z2 + 0.3 && b.z2 > o.z1 - 0.3)
          && !spots.some((p) => p.x > b.x1 - p.r && p.x < b.x2 + p.r && p.z > b.z1 - p.r && p.z < b.z2 + p.r);
        for (const r of roads) { const horiz = r.x2 - r.x1 >= r.z2 - r.z1;
          for (const side of [-1, 1]) { let a = (horiz ? r.x1 : r.z1) + rnd() * 3; const end = horiz ? r.x2 : r.z2;
            while (a < end - 6 && fill.length < 110) { const len = 8 + rnd() * 7, dp2 = 7 + rnd() * 4, set = 2.2;
              const b = horiz ? { x1: a, x2: a + len, z1: side < 0 ? r.z1 - set - dp2 : r.z2 + set, z2: side < 0 ? r.z1 - set : r.z2 + set + dp2 } : { x1: side < 0 ? r.x1 - set - dp2 : r.x2 + set, x2: side < 0 ? r.x1 - set : r.x2 + set + dp2, z1: a, z2: a + len };
              if (free(b)) { b.face = horiz ? (side < 0 ? 'S' : 'N') : (side < 0 ? 'E' : 'W'); b.v = Math.floor(rnd() * 4); fill.push(b); a += len + (rnd() < 0.3 ? 1.5 + rnd() * 3 : 0.4); } else a += 3; } } }
        for (let gz = 8; gz < D0 - 14 && fill.length < 130; gz += 12.5) for (let gx = 8; gx < W0 - 14; gx += 13.5) { // …and the blocks behind them
          const len = 9 + rnd() * 3.5, dp2 = 8 + rnd() * 3, b = { x1: gx + rnd() * 2, z1: gz + rnd() * 2 }; b.x2 = b.x1 + len; b.z2 = b.z1 + dp2;
          if (free(b)) { b.face = 'S'; b.v = Math.floor(rnd() * 4); b.back = true; fill.push(b); } }
        const VH = [10.5, 13.6, 16.7, 22.9], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Sc = new THREE.Vector3();
        for (let v = 0; v < 4; v++) { const arr = fill.filter((b) => b.v === v); if (!arr.length) continue;
          const tex = facade(d, { c: NEON[v], n: '', ic: '', lvl: 1, dz: '' }, { urban: true, wallc: URBAN_WALLS[(v * 2 + Math.floor(rnd() * 3)) % URBAN_WALLS.length], lit: 0.3, sign: NEON[v] }, 12, VH[v], false, rndOf('fill' + v + w.id));
          const im = new THREE.InstancedMesh(kit.walls, wallMat(kit, tex, 1.25), arr.length), roof = new THREE.InstancedMesh(kit.plane, kit.lam('#15171c'), arr.length);
          arr.forEach((b, i) => { b.h = VH[v] + 2; P.set((b.x1 + b.x2) / 2, 0, (b.z1 + b.z2) / 2); Sc.set(b.x2 - b.x1, VH[v], b.z2 - b.z1); Q.identity(); im.setMatrixAt(i, M.compose(P, Q, Sc));
            P.y = VH[v] - 0.4; Q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2); Sc.set(b.x2 - b.x1, b.z2 - b.z1, 1); roof.setMatrixAt(i, M.compose(P, Q, Sc)); });
          town.add(im, roof); }
        // signs of light on some of them, and what they throw on the wet street
        const signs = fill.filter((b) => !b.back && rnd() < 0.6); if (signs.length) { const sm2 = new THREE.InstancedMesh(kit.box, kit.shine('#ffffff', 1.7), signs.length * 2); let k = 0;
          signs.forEach((b, i) => { const c = new THREE.Color(NEON[Math.floor(rnd() * NEON.length)]), bh = 2 + rnd() * 3.5, along = rnd(), y = 3.2 + bh / 2 + rnd() * 2;
            const fxp = b.face === 'S' ? [lerp(b.x1 + 0.6, b.x2 - 0.6, along), b.z2 + 0.45] : b.face === 'N' ? [lerp(b.x1 + 0.6, b.x2 - 0.6, along), b.z1 - 0.45] : b.face === 'E' ? [b.x2 + 0.45, lerp(b.z1 + 0.6, b.z2 - 0.6, along)] : [b.x1 - 0.45, lerp(b.z1 + 0.6, b.z2 - 0.6, along)];
            const ns = b.face === 'S' || b.face === 'N';
            Q.identity(); P.set(fxp[0], y, fxp[1]); Sc.set(ns ? 0.12 : 0.8, bh, ns ? 0.8 : 0.12); sm2.setMatrixAt(k, M.compose(P, Q, Sc)); sm2.setColorAt(k++, c);
            // a lit shop front under it
            const wlen = 3 + rnd() * 3; P.set(ns ? fxp[0] : (b.face === 'E' ? b.x2 + 0.03 : b.x1 - 0.03), 1.7, ns ? (b.face === 'S' ? b.z2 + 0.03 : b.z1 - 0.03) : fxp[1]); Sc.set(ns ? wlen : 0.05, 2.1, ns ? 0.05 : wlen); sm2.setMatrixAt(k, M.compose(P, Q, Sc)); sm2.setColorAt(k++, c.clone().lerp(new THREE.Color('#ffd9a0'), 0.6).multiplyScalar(0.55));
            if (i < 14) pools.push({ x: fxp[0] + (b.face === 'E' ? 2 : b.face === 'W' ? -2 : 0), z: fxp[1] + (b.face === 'S' ? 2 : b.face === 'N' ? -2 : 0), r: 6.5, c, i: 0.6 }); });
          town.add(sm2); }
        for (const b of fill) boxes.push({ x1: b.x1, x2: b.x2, z1: b.z1, z2: b.z2, h: b.h, fill: true });
      }
      v3.setSolids(fill.map((b) => ({ id: 'f', x1: b.x1 / K - 0.5, x2: b.x2 / K + 0.5, y1: b.z1 / KZ - 0.3, y2: b.z2 / KZ + 0.5 })));
      // poles and wires over the longest streets of a city
      if (urban) { const rs = (up.roads || []).map((r) => ({ x1: cw(r.x), x2: cw(r.x + r.w), z1: cz2(r.y), z2: cz2(r.y + r.h) })), hz = rs.filter((r) => r.x2 - r.x1 > r.z2 - r.z1 && r.x2 - r.x1 > 40).sort((a, b) => (b.x2 - b.x1) - (a.x2 - a.x1)).slice(0, 2), vt = rs.filter((r) => r.z2 - r.z1 > r.x2 - r.x1 && r.z2 - r.z1 > 40).sort((a, b) => (b.z2 - b.z1) - (a.z2 - a.z1)).slice(0, 2);
        const lines = [], poles = [], pm = kit.lam('#17191e');
        const run = (pts, horiz) => { const ok2 = pts.filter((p) => !inBox(p[0], p[1], 0.4)); ok2.forEach((p) => poles.push([p[0], p[1], horiz]));
          for (let i = 0; i + 1 < ok2.length; i++) { const a = ok2[i], b = ok2[i + 1]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 40) continue;
            for (const o of [-0.65, 0, 0.65]) for (let k = 0; k < 8; k++) { const t0 = k / 8, t1 = (k + 1) / 8, sag = (tt) => 7.5 - Math.sin(tt * Math.PI) * 0.75; const ox = horiz ? 0 : o, oz = horiz ? o : 0;
              lines.push(lerp(a[0], b[0], t0) + ox, sag(t0), lerp(a[1], b[1], t0) + oz, lerp(a[0], b[0], t1) + ox, sag(t1), lerp(a[1], b[1], t1) + oz); } } };
        for (const r of hz) { const pts = []; for (let a = r.x1 + 5; a < r.x2 - 2; a += 21) pts.push([a, r.z1 - 0.9]); run(pts, true); }
        for (const r of vt) { const pts = []; for (let a = r.z1 + 5; a < r.z2 - 2; a += 21) pts.push([r.x2 + 0.9, a]); run(pts, false); }
        if (poles.length) { const im = new THREE.InstancedMesh(kit.cyl, pm, poles.length), bar = new THREE.InstancedMesh(kit.box, pm, poles.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Sc = new THREE.Vector3();
          poles.forEach((p, i) => { P.set(p[0], 4, p[1]); Sc.set(0.1, 8, 0.1); im.setMatrixAt(i, M.compose(P, Q, Sc)); P.y = 7.55; Sc.set(p[2] ? 0.1 : 1.7, 0.1, p[2] ? 1.7 : 0.1); bar.setMatrixAt(i, M.compose(P, Q, Sc)); });
          const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)); town.add(im, bar, new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x0a0b0f }))); } }
      // street lamps along the streets
      const lamps = [];
      const lampAt = (x, z, ax, az) => { if (x < 3 || x > 100 * K - 3 || z < 3 || z > 100 * KZ - 3 || inBox(x, z, 1.2) || lamps.some((l) => Math.hypot(l.x - x, l.z - z) < (urban ? 13 : 11))) return; lamps.push({ x, z, ax: ax * (urban ? 1 : 0.3), az: az * (urban ? 1 : 0.3), c: new THREE.Color(urban ? (rnd() < 0.25 ? '#bfe8ff' : '#ffe2b8') : '#ffb45a') }); };
      for (const r of up.roads || []) { const horiz = r.w >= r.h, len = horiz ? r.w : r.h; let k = 0;
        for (let a = 20; a < len - 8; a += 58, k++) { const side = k % 2 ? 1 : -1, off = (horiz ? r.h : r.w) / 2 + 4;
          if (horiz) lampAt(cw(r.x + a), cz2(r.y + r.h / 2 + side * off), 0, -side * 1.1); else lampAt(cw(r.x + r.w / 2 + side * off), cz2(r.y + a), -side * 1.1, 0); } }
      const keep = lamps.length > V3.lamps ? lamps.filter((l, i) => Math.floor(i * V3.lamps / lamps.length) !== Math.floor((i - 1) * V3.lamps / lamps.length)) : lamps;
      lampN = keep.length; town.add(buildLamps(kit, keep, urban));
      for (const l of keep) pools.unshift({ x: l.x + l.ax, z: l.z + l.az, r: urban ? 10.5 : 7.5, c: l.c, i: 1 });
      // trees, where the map has them
      town.add(buildTrees(kit, (up.trees || []).map((t) => ({ x: cw(t.x), z: cz2(t.y), s: t.s, type: t.type })).filter((t) => !inBox(t.x, t.z, 0.6))));
      { const treeList = (up.trees || []).map((t) => ({ x: cw(t.x), z: cz2(t.y), s: t.s }));
        for (const k of ['tStreet', 'tShade']) if (R.gU[k].value) R.gU[k].value.dispose();
        R.gU.tStreet.value = streetLayer(d, th, (up.roads || []).map((r) => ({ x1: cw(r.x), x2: cw(r.x + r.w), z1: cz2(r.y), z2: cz2(r.y + r.h) })), rndOf('st' + w.id));
        R.gU.tShade.value = shadeLayer(d, boxes, treeList, R.gU.sunDir.value); }
      // what lies around the map
      if (urban) { const far = farWall(d, rnd), fm = wallMat(kit, far, 1.2), n = 54, im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), fm, n); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), Sc = new THREE.Vector3();
        for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + rnd() * 0.08, ring = 1 + (i % 3) * 0.42 + rnd() * 0.2, hx = 50 * K + Math.cos(a) * (75 * K * 0.78 + 34) * ring, hz = 50 * KZ + Math.sin(a) * (75 * KZ * 0.78 + 34) * ring, hh = 16 + rnd() * 34 * ring;
          P.set(hx, hh / 2, hz); Sc.set(13 + rnd() * 15, hh, 13 + rnd() * 15); im.setMatrixAt(i, M.compose(P, Q, Sc)); }
        town.add(im);
      } else { const hm = kit.lam(shade(th.ground[2], 0.55), { flatShading: true }); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283 + rnd() * 0.3, rr = 150 + rnd() * 90; town.add(kit.mesh(kit.ico, hm, 60 + rnd() * 70, 14 + rnd() * 26, 60 + rnd() * 70, 50 * K + Math.cos(a) * rr, -3, 50 * KZ + Math.sin(a) * rr)); } }
      // 🌀 the way out, 🎁 a chest
      if (w.portal) { const g = new THREE.Group(); g.position.set(wx(w.portal.x), 0, wz(w.portal.y - 2)); g.userData.pick = { at: { x: w.portal.x, y: w.portal.y - 1.5 } };
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.11, 8, 30), kit.shine('#27e0ff', 2.4)); ring.position.y = 1.75; g.add(ring);
        const inner = new THREE.Mesh(kit.disc, new THREE.MeshBasicMaterial({ color: 0x27e0ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })); inner.scale.set(1.4, 1.4, 1); inner.position.y = 1.75; inner.layers.set(1); g.add(inner);
        g.userData.spin = ring; town.add(g); pools.push({ x: g.position.x, z: g.position.z, r: 7, c: new THREE.Color('#27e0ff'), i: 0.9 }); }
      if (w.chest) { const g = new THREE.Group(); g.position.set(wx(w.chest.x), 0, wz(w.chest.y)); g.userData.pick = { at: { x: w.chest.x, y: w.chest.y + 1 } };
        g.add(kit.mesh(kit.box, kit.lam('#7a4a22'), 0.85, 0.5, 0.55, 0, 0.25, 0)); g.add(kit.mesh(kit.box, kit.lam('#8a5a2a'), 0.9, 0.2, 0.6, 0, 0.58, 0)); g.add(kit.mesh(kit.box, kit.shine('#ffcf4a', 1.9), 0.14, 0.72, 0.6, 0, 0.36, 0.01));
        town.add(g); pools.push({ x: g.position.x, z: g.position.z, r: 3.5, c: new THREE.Color('#ffcf4a'), i: 0.7 }); }
      R.scene.add(town);
      // the pools of light on the ground (the lamps first; the rest by how strong they are)
      const use = pools.slice(0, V3.pools);
      use.forEach((p, i) => { R.gU.pool.value[i].set(p.x, p.z, p.r, p.i); R.gU.poolC.value[i].set(p.c.r, p.c.g, p.c.b); });
      R.gU.poolN.value = use.length;
      heroAt = null;
    };
    const signature = (w) => JSON.stringify([w.id, w.theme, w.look, w.tiles.map((t) => [t.id, t.n, t.ic, t.c, t.s, t.lvl, Math.round(t.x), Math.round(t.y), t.dz, t.biz ? 1 : 0, t.kind]), w.solids.length, w.portal ? 1 : 0, w.chest ? [Math.round(w.chest.x), Math.round(w.chest.y)] : 0]);

    // ── the hour and the weather
    const applyMood = (w) => {
      const m = moodOf(w), key = m.time + '|' + m.weather; if (key === moodKey) return; moodKey = key; mood = m;
      const P = Math.PI, night = m.time === 'night';
      R.scene.background.setHex(m.sky); R.scene.fog.color.setHex(m.fog); R.scene.fog.density = m.dens;
      R.amb.color.setHex(m.amb); R.amb.intensity = m.ambI * P; R.sun.color.setHex(m.sun); R.sun.intensity = m.sunI * P;
      R.gU.ambient.value.setHex(m.amb).multiplyScalar(m.ambI * (night ? 0.55 : 0.6)); R.gU.sunC.value.setHex(m.sun).multiplyScalar(m.sunI * 0.7); R.gU.fogC.value.setHex(m.fog); R.gU.fogD.value = m.dens;
      R.gU.wet.value = m.wet; R.gU.rain.value = m.weather === 'rain' || m.weather === 'storm' ? 1 : 0; R.gU.snow.value = m.weather === 'snow' || (world && world.th.snowy) ? 0.8 : 0;
      R.rainO.visible = m.weather === 'rain' || m.weather === 'storm'; R.snowO.visible = m.weather === 'snow';
      R.stars.visible = night && (m.weather === 'clear' || !m.weather); R.moon.visible = R.stars.visible;
      R.heroLight.intensity = lerp(0.6, 0, m.dark) * 3;
      R.mFinal.uniforms.bloom.value = m.bloom; R.mFinal.uniforms.expo.value = night ? 1.05 : m.time === 'day' ? 0.95 : 1.1; R.mBright.uniforms.th.value = night ? 1.0 : 1.15;
      glowAll();
    };
    const glowAll = () => { if (!kit || !mood) return; const hi = post();
      for (const m of kit.glow) { if (m.isMeshLambertMaterial) m.emissiveIntensity = mood.glow * m.userData.glowK * (hi ? 1 : 0.75); else m.color.copy(m.userData.base).multiplyScalar(lerp(0.35, hi ? m.userData.k : 1, mood.glow)); } };

    // ── you and everyone else
    const ringOf = (hex) => { const r = new THREE.Mesh(kit.ring, new THREE.MeshBasicMaterial({ color: new THREE.Color(hex), transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.y = 0.05; r.layers.set(1); return r; };
    const blob = () => { const r = new THREE.Mesh(kit.disc, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.scale.set(0.36, 0.36, 1); r.position.y = 0.03; r.layers.set(1); return r; };
    const label = (text, color, glowC, y, hgt) => { const t = textTex(d, text, color, glowC), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); s.scale.set((hgt || 0.36) * t.userData.ar, hgt || 0.36, 1); s.position.y = y; s.layers.set(1); return s; };
    const pickBox = (g, h) => { const m = new THREE.Mesh(kit.box, new THREE.MeshBasicMaterial({ visible: false })); m.scale.set(0.9, h, 0.9); m.position.y = h / 2; g.add(m); };
    const syncHero = (w) => {
      wantModel('hero'); const mdl = vrmOf('hero');
      const s = JSON.stringify(w.hero.look) + w.hero.name + (mdl ? '|vrm' : ''); if (hero && s === heroSig) return; heroSig = s;
      const ry = hero ? hero.g.rotation.y : heading; if (hero) R.people.remove(hero.g);
      if (mdl) hero = mdl; else { hero = buildFigure(kit, w.hero.look); hero.g.add(blob()); }
      hero.g.rotation.y = ry; R.people.add(hero.g);
    };
    const syncPeople = () => {
      const list = v3.people(), seen = new Set();
      for (const q of list) {
        seen.add(q.id);
        let a = actors.get(q.id);
        const mKey = q.beast ? '' : modelKey(q.n); if (mKey) wantModel(mKey); const mdl = mKey ? vrmOf(mKey) : null;
        const s = [q.n, q.foe, q.goal, q.withYou, q.beast, q.boss, mdl ? 'vrm' : ''].join('|');
        if (a && a.sig !== s) { R.people.remove(a.g); actors.delete(q.id); a = null; }
        if (!a) {
          const g = new THREE.Group(); a = { g, sig: s, id: q.id, fig: null, q, moving: 0, face: Math.random() * 6.28 };
          if (q.beast) { const t = textTex(d, q.beast, '#fff', ''), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true })); sp.scale.set(1.5 * t.userData.ar, 1.5, 1); sp.position.y = 0.8; a.sprite = sp; g.add(sp); }
          else { a.fig = mdl || buildFigure(kit, q.look); if (mdl && mdl.g.parent) mdl.g.parent.remove(mdl.g); a.fig.g.position.set(0, 0, 0); g.add(a.fig.g); a.fig.g.scale.setScalar(q.boss ? 1.18 : 1); }
          if (!mdl) g.add(blob()); pickBox(g, q.beast ? 1.6 : 1.9);
          if (q.foe) g.add(ringOf('#ff3a2e')); else if (q.withYou) g.add(ringOf('#3dff9e')); else if (q.goal) g.add(ringOf('#ffcf4a'));
          a.name = label((q.boss ? '☠ ' : '') + q.n, q.foe ? '#ff9a8a' : q.lore ? '#ffe08a' : '#eef2f8', q.foe ? '#ff3a2e' : '', q.beast ? 1.85 : q.boss ? 2.4 : 2.08); g.add(a.name);
          if (q.goal) { a.mark = label('❗', '#ffcf4a', '#ffcf4a', 2.7, 0.6); g.add(a.mark); }
          g.userData.pick = { npc: q.id };
          g.position.set(wx(q.x), 0, wz(q.y)); R.people.add(g); actors.set(q.id, a);
        }
        a.q = q; a.tx = wx(q.x); a.tz = wz(q.y);
        for (const b of boxes) if (a.tx > b.x1 - 0.5 && a.tx < b.x2 + 0.5 && a.tz > b.z1 - 0.5 && a.tz < b.z2 + 0.5) { // (the flat map lets them stand "behind" a house: here they step out of it)
          const dl = a.tx - b.x1, dr = b.x2 - a.tx, du = a.tz - b.z1, dd2 = b.z2 - a.tz, mn = Math.min(dl, dr, du, dd2); if (mn === dd2) a.tz = b.z2 + 0.9; else if (mn === du) a.tz = b.z1 - 0.9; else if (mn === dl) a.tx = b.x1 - 0.9; else a.tx = b.x2 + 0.9; }
      }
      for (const [id, a] of actors) if (!seen.has(id)) { R.people.remove(a.g); actors.delete(id); }
    };

    // ── a frame
    const cam = new THREE.Vector3(), tgt = new THREE.Vector3(), tmpM = new THREE.Matrix4();
    const inAnyBox = (p) => boxes.some((b) => p.x > b.x1 - 0.4 && p.x < b.x2 + 0.4 && p.z > b.z1 - 0.4 && p.z < b.z2 + 0.4 && p.y < b.h);
    const frame = (now) => {
      raf = view.requestAnimationFrame(frame);
      if (!me.active || !R || !town) return;
      try {
        const dt = Math.min(0.1, Math.max(0.001, (now - (last || now)) / 1000)); last = now; frameN++;
        const fighting = !!(S.fight && S.fight.el && board.contains(S.fight.el));
        if (fighting && frameN % 6) return; // (a fight is on top: the town only ticks over)
        resize(false);
        const t = now / 1000;
        if (now - worldAt > 900) { worldAt = now; const w = v3.world(); if (w.level !== 'town' || w.editing || S.map3dHold || signature(w) !== sig) { sync(false); return; } world = w; applyMood(w); syncHero(w); }
        if (now - peopleAt > 200) { peopleAt = now; syncPeople(); }
        if (!hero) return;
        // you
        v3.tick();
        const hx = wx(v3.pos.x), hz = wz(v3.pos.y);
        if (!heroAt) heroAt = { x: hx, z: hz };
        const mvx = hx - heroAt.x, mvz = hz - heroAt.z, sp = Math.hypot(mvx, mvz) / dt;
        if (sp > 60) { heroAt.x = hx; heroAt.z = hz; } // (you were set down somewhere else)
        else { const k = Math.min(1, dt * 16); heroAt.x += mvx * k; heroAt.z += mvz * k; }
        const moving = sp > 0.6 && sp <= 60; heroMoving = lerp(heroMoving, moving ? 1 : 0, Math.min(1, dt * 10));
        if (moving) heading = Math.atan2(mvx, mvz);
        hero.g.position.set(heroAt.x, 0, heroAt.z);
        hero.g.rotation.y += angDiff(heading, hero.g.rotation.y) * Math.min(1, dt * 11);
        hero.tick(dt, moving, sp > 8.5);
        // the camera: behind you, turning with you unless you hold it
        if (moving && !drag) { const yawH = Math.atan2(mvx, -mvz); yaw += Math.sin(angDiff(yawH, yaw)) * V3.follow * dt; }
        tgt.set(heroAt.x, 1.5, heroAt.z);
        const fx = Math.sin(yaw), fz = -Math.cos(yaw), cp = Math.cos(pitch), spt = Math.sin(pitch);
        let useD = dist;
        for (let i = 1; i <= 12; i++) { const k = (i / 12) * dist; cam.set(tgt.x - fx * cp * k, tgt.y + spt * k + 0.35, tgt.z - fz * cp * k); if (inAnyBox(cam)) { useD = Math.max(1.2, ((i - 1) / 12) * dist); break; } }
        me.camD = lerp(me.camD || useD, useD, Math.min(1, dt * (useD < (me.camD || useD) ? 20 : 4)));
        cam.set(tgt.x - fx * cp * me.camD, tgt.y + spt * me.camD + 0.35, tgt.z - fz * cp * me.camD);
        R.camera.position.copy(cam); R.camera.lookAt(tgt.x + fx * 2.2, tgt.y + 0.15, tgt.z + fz * 2.2);
        R.heroLight.position.set(heroAt.x - fx * 1.5, 2.6, heroAt.z - fz * 1.5);
        // everyone else
        for (const a of actors.values()) {
          const g = a.g, dx = a.tx - g.position.x, dz = a.tz - g.position.z, dd = Math.hypot(dx, dz);
          const speed = a.q.withYou ? clamp(dd * 2.2, 2.5, 13) : 2.6;
          if (dd > 40) g.position.set(a.tx, 0, a.tz);
          else if (dd > 0.08) { const stepD = Math.min(dd, speed * dt); g.position.x += (dx / dd) * stepD; g.position.z += (dz / dd) * stepD; a.face = Math.atan2(dx, dz); }
          const walking = dd > 0.12, toHero = Math.hypot(heroAt.x - g.position.x, heroAt.z - g.position.z);
          if (!walking && toHero < 6.5 && !a.q.withYou) a.face = Math.atan2(heroAt.x - g.position.x, heroAt.z - g.position.z); // turns to you
          if (a.fig) { a.fig.g.rotation.y += angDiff(a.face, a.fig.g.rotation.y) * Math.min(1, dt * 8); a.fig.tick(dt, walking, speed > 6 && walking); }
          else if (a.sprite) a.sprite.position.y = 0.8 + Math.abs(Math.sin(t * 3 + a.face)) * (walking ? 0.16 : 0.05);
          a.name.visible = toHero < (a.q.foe || a.q.goal || a.q.withYou ? 42 : 17);
          if (a.mark) a.mark.position.y = 2.7 + Math.sin(t * 3) * 0.1;
        }
        for (const g of town.children) if (g.userData.spin) g.userData.spin.rotation.z = t * 0.9;
        // the lamps nearest to you light the walls and the people too
        if (now - lightsAt > 300) { lightsAt = now; const nearest = pools.map((p) => ({ p, d: Math.hypot(p.x - heroAt.x, p.z - heroAt.z) })).sort((a, b) => a.d - b.d).slice(0, R.near.length);
          R.near.forEach((l, i) => { const n = nearest[i]; if (!n || !mood) { l.intensity = 0; return; } l.position.set(n.p.x, 3.6, n.p.z); l.color.copy(n.p.c); l.intensity = n.p.i * mood.glow * 9; l.distance = n.p.r * 2.4; }); }
        R.gU.time.value = t; R.rainO.material.uniforms.time.value = t; R.snowO.material.uniforms.time.value = t; R.mFinal.uniforms.time.value = t % 60;
        // draw
        const r = R.renderer;
        if (post()) {
          if (R.gU.wet.value > 0.1) { // what the wet ground mirrors: the town seen from below the street
            R.reflCam.position.set(cam.x, -cam.y, cam.z); R.reflCam.up.set(0, 1, 0); R.reflCam.lookAt(tgt.x + fx * 2.2, -(tgt.y + 0.15), tgt.z + fz * 2.2); R.reflCam.updateMatrixWorld();
            R.gU.reflVP.value.multiplyMatrices(R.reflCam.projectionMatrix, tmpM.copy(R.reflCam.matrixWorld).invert());
            r.setRenderTarget(R.rtRefl); r.render(R.scene, R.reflCam);
          }
          r.setRenderTarget(R.rtMain); r.render(R.scene, R.camera);
          const B = R.rtB, blur = (src, tmp, dst) => { R.mBlur.uniforms.t.value = src.texture; R.mBlur.uniforms.dir.value.set(1 / tmp.width, 0); R.pass(R.mBlur, tmp); R.mBlur.uniforms.t.value = tmp.texture; R.mBlur.uniforms.dir.value.set(0, 1 / dst.height); R.pass(R.mBlur, dst); };
          R.mBright.uniforms.t.value = R.rtMain.texture; R.pass(R.mBright, B[0]); blur(B[0], B[1], B[0]); blur(B[0], B[2], B[3]); blur(B[3], B[4], B[5]);
          R.mFinal.uniforms.t.value = R.rtMain.texture; R.mFinal.uniforms.b1.value = B[0].texture; R.mFinal.uniforms.b2.value = B[3].texture; R.mFinal.uniforms.b3.value = B[5].texture; R.pass(R.mFinal, null);
        } else { r.setRenderTarget(null); r.render(R.scene, R.camera); }
        if (frameN % 3 === 0) drawMini();
        if (tipUntil && Date.now() > tipUntil) { tip.style.opacity = '0'; tipUntil = 0; }
        bubbles();
        // a computer that cannot keep up gets the light quality by itself
        fpsAvg = lerp(fpsAvg, dt * 1000, 0.05);
        if (cfg.q === 'high' && frameN > 30 && !fighting) { slowN++; if (dt * 1000 > V3.slow) slow++; if (slowN >= V3.slowFrames) { if (slow > V3.slowFrames * 0.7) { cfg.q = 'low'; resize(true); glowAll(); showBar(); say('🍃 The 3D view went to the light quality (no glow, no reflections): the computer was not keeping up. ✨ in the corner brings the high quality back.'); } slowN = 0; slow = 0; } }
        me.err = 0;
      } catch (e) {
        console.error('[NovelAI Living Map 3D]', e);
        if (++me.err >= 3) { cfg.ok = false; sync(true); say('🧊 The 3D view ran into a problem and was switched off for now – the flat map is back. (' + String(e && e.message || e).slice(0, 120) + ')'); }
      }
    };
    // the greetings of the people float over their heads here too
    const pv = new THREE.Vector3();
    const bubbles = () => {
      const els = board.querySelectorAll('.nai-il-map-say'); if (!els.length) return;
      for (const el of els) {
        if (!el._m3) el._m3 = { x: parseFloat(el.style.left), y: parseFloat(el.style.top) };
        let best = null, bd = 1e9; for (const a of actors.values()) { const dd = Math.hypot(a.q.x - el._m3.x, a.q.y - el._m3.y); if (dd < bd) { bd = dd; best = a; } }
        if (best) pv.set(best.g.position.x, 2.35, best.g.position.z); else pv.set(wx(el._m3.x), 2.35, wz(el._m3.y));
        pv.project(R.camera);
        const vis = pv.z < 1 && Math.abs(pv.x) < 1.1 && Math.abs(pv.y) < 1.1;
        el.style.visibility = vis ? '' : 'hidden'; el.style.left = clamp((pv.x * 0.5 + 0.5) * 100, 6, 94) + '%'; el.style.top = clamp((-pv.y * 0.5 + 0.5) * 100, 8, 94) + '%';
      }
    };
    // 🧭 the minimap: the map itself, turned the way you look
    const drawMini = () => {
      if (!flat) return; const g = mini.getContext('2d'), Sz = mini.width, c = Sz / 2, sc = Sz / (62 * K); // (62 % of the map's width across)
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, Sz, Sz); g.save(); g.beginPath(); g.arc(c, c, c, 0, 7); g.clip();
      g.fillStyle = '#0b0d14'; g.fillRect(0, 0, Sz, Sz);
      g.translate(c, c); g.rotate(-yaw); g.translate(-heroAt.x * sc, -heroAt.z * sc);
      g.globalAlpha = 0.55; g.imageSmoothingEnabled = true; g.drawImage(flat, 0, 0, 100 * K * sc, 100 * KZ * sc); g.globalAlpha = 1;
      g.fillStyle = 'rgba(8,10,16,.45)'; g.fillRect(0, 0, 100 * K * sc, 100 * KZ * sc);
      for (const b of boxes) { g.fillStyle = b.fill ? '#4b505c' : '#9aa0ae'; g.fillRect(b.x1 * sc, b.z1 * sc, (b.x2 - b.x1) * sc, (b.z2 - b.z1) * sc); }
      if (world) for (const tl of world.tiles) { g.fillStyle = tl.dz === 'on' || tl.dz === 'quest' ? '#ff5a4a' : tl.biz ? '#ffcf4a' : '#27e0ff'; g.beginPath(); g.arc(wx(tl.door.x) * sc, wz(tl.door.y - 1.5) * sc, 3.2, 0, 7); g.fill(); }
      if (world && world.portal) { g.strokeStyle = '#27e0ff'; g.lineWidth = 3; g.beginPath(); g.arc(wx(world.portal.x) * sc, wz(world.portal.y - 2) * sc, 6, 0, 7); g.stroke(); }
      for (const a of actors.values()) { g.fillStyle = a.q.foe ? '#ff3a2e' : a.q.withYou ? '#3dff9e' : a.q.goal ? '#ffcf4a' : '#f2f4f8'; g.beginPath(); g.arc(a.g.position.x * sc, a.g.position.z * sc, a.q.foe || a.q.goal ? 5 : 3.6, 0, 7); g.fill(); }
      g.restore();
      g.save(); g.translate(c, c); g.rotate(angDiff(Math.atan2(Math.sin(heading), -Math.cos(heading)), yaw)); g.fillStyle = '#4fc3ff'; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.fill(); g.stroke(); g.restore();
      const nx = c + Math.sin(-yaw) * (c - 16), ny = c - Math.cos(-yaw) * (c - 16); g.fillStyle = 'rgba(10,12,20,.85)'; g.beginPath(); g.arc(nx, ny, 13, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '700 18px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', nx, ny + 1);
    };

    // ── the mouse: drag to look, the wheel to zoom, a click on a person, a door or the ground
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    const pickAt = (e) => {
      const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, R.camera);
      const hits = ray.intersectObjects([R.people, town], true);
      for (const h of hits) { if (h.object.isSprite || h.object.isInstancedMesh) continue; let o = h.object; while (o && !(o.userData && o.userData.pick)) o = o.parent; if (o) return { pick: o.userData.pick, d: h.distance }; }
      const o = ray.ray.origin, dr = ray.ray.direction; if (dr.y < -0.01) { const k = -o.y / dr.y; return { ground: { x: (o.x + dr.x * k) / K, y: (o.z + dr.z * k) / KZ }, d: k }; }
      return null;
    };
    canvas.addEventListener('pointerdown', (e) => { if (e.button > 1) return; e.preventDefault(); e.stopPropagation(); drag = { x: e.clientX, y: e.clientY, yaw, pitch, moved: false, id: e.pointerId }; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ } });
    canvas.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 6) return; drag.moved = true; wrap.classList.add('drag'); yaw = drag.yaw + dx * 0.0055; pitch = clamp(drag.pitch + dy * 0.004, V3.pitchMin, V3.pitchMax); });
    const up = (e) => { if (!drag) return; const was = drag; drag = null; wrap.classList.remove('drag'); e.stopPropagation(); if (was.moved || e.type === 'pointercancel' || !me.active || !R || !town) return;
      const hit = pickAt(e); if (!hit) return;
      if (hit.pick && hit.pick.npc) { v3.tapNpc(hit.pick.npc); return; }
      if (v3.hasCard()) { v3.closeCard(); return; }
      if (hit.pick && hit.pick.tile) v3.tapTile(hit.pick.tile); else if (hit.pick && hit.pick.at) v3.walkTo(hit.pick.at.x, hit.pick.at.y); else if (hit.ground && hit.d < 140) v3.walkTo(hit.ground.x, hit.ground.y); };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('click', (e) => e.stopPropagation());
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); e.stopPropagation(); dist = clamp(dist * (e.deltaY > 0 ? 1.12 : 0.89), V3.distMin, V3.distMax); }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    const onShift = (e) => { if (e.key === 'Shift') run = e.type === 'keydown'; };
    d.addEventListener('keydown', onShift, true); d.addEventListener('keyup', onShift, true);
    const onBlur = () => { run = false; }; view.addEventListener('blur', onBlur);

    // ── on and off
    const sync = (force) => {
      let w; try { w = v3.world(); } catch (e) { return; }
      world = w;
      const want = cfg.on && cfg.ok && w.level === 'town' && !w.editing && !S.map3dHold; // (🎮 a game window outside the browser shows the town: no need to draw it twice)
      if (want && !R) { try { R = makeR(); } catch (e) { console.error('[NovelAI Living Map 3D]', e); cfg.ok = false; say('🧊 The 3D view needs WebGL, which this browser did not give – the flat map stays.'); showBar(); return; } }
      if (want) {
        const was = me.active; me.active = true;
        board.classList.add('v3d'); wrap.style.display = 'block';
        const s = signature(w);
        if (s !== sig || force || !town) { const sameMap = sig && JSON.parse(sig)[0] === w.id; sig = s; moodKey = ''; resize(true); buildTown(w); if (!sameMap) { yaw = 0; pitch = V3.pitch; } }
        applyMood(w); syncHero(w); syncPeople(); resize(false);
        if (!was) { v3.repaint(); last = 0; showTip('W A S D walk · Shift runs · drag to look · wheel zooms · click a door or a person', 9000); }
      } else if (me.active) { me.active = false; v3.setSolids([]); board.classList.remove('v3d'); wrap.style.display = 'none'; v3.repaint(); for (const el of board.querySelectorAll('.nai-il-map-say')) el.style.visibility = ''; }
      showBar();
    };
    me.attach = () => { if (wrap.parentNode !== board) board.appendChild(wrap); board.append(mini, bar, tip); if (panel) board.appendChild(panel); };
    me.sync = sync;
    me.drive = (held) => {
      if (!me.active) return null;
      // the walk goes by the clock, not by how often the map's own timer gets its turn
      const now = view.performance.now(), gap = (now - driveAt) / 1000; driveAt = now;
      const f = (held.has('up') ? 1 : 0) - (held.has('down') ? 1 : 0), r = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0), sp = (run ? V3.run : V3.walk) * (gap > 1.5 ? 0.03 : Math.min(gap, 0.5)); // (after a pause: one small step)
      if (!f && !r) return { x: 0, y: 0, sp, keep: false };
      const fx = Math.sin(yaw), fz = -Math.cos(yaw), mx = fx * f + Math.cos(yaw) * r, mz = fz * f + Math.sin(yaw) * r, len = Math.hypot(mx, mz) || 1;
      return { x: mx / len, y: mz / len, sp, keep: false };
    };
    me.state = () => ({ active: me.active, q: cfg.q, post: !!R && post(), yaw, pitch, dist, hero: heroAt ? { x: heroAt.x, z: heroAt.z } : null, places: places.length, boxes: boxes.length, lamps: lampN, pools: pools.length, actors: actors.size, mood: moodKey, frames: frameN, ms: Math.round(fpsAvg), err: me.err, calls: R ? R.renderer.info.render.calls : 0, tris: R ? R.renderer.info.render.triangles : 0 });
    me.screenOf = (id) => { const a = actors.get(id); if (!a || !R) return null; const r = canvas.getBoundingClientRect(); pv.set(a.g.position.x, 1.1, a.g.position.z).project(R.camera); return { x: r.left + (pv.x * 0.5 + 0.5) * r.width, y: r.top + (-pv.y * 0.5 + 0.5) * r.height, front: pv.z < 1 }; }; // (for tests)
    me.models = () => ({ have: [...have.keys()], read: [...models].map(([k, m]) => k + ':' + (m && m.isVrm ? 'vrm' : m)), hero: !!(hero && hero.isVrm) });
    me.look = (y, p, dd) => { if (typeof y === 'number') yaw = y; if (typeof p === 'number') pitch = p; if (typeof dd === 'number') dist = dd; }; // (for tests)
    me.dispose = () => {
      view.cancelAnimationFrame(raf); d.removeEventListener('keydown', onShift, true); d.removeEventListener('keyup', onShift, true); view.removeEventListener('blur', onBlur);
      try { board.classList.remove('v3d'); wrap.remove(); mini.remove(); bar.remove(); tip.remove(); if (panel) panel.remove(); } catch (e) { /* its window is gone */ }
      for (const m of models.values()) if (m && m.isVrm) m.free();
      if (R) { try { if (town) freeTree(town); for (const t of [R.rtMain, R.rtRefl, ...R.rtB]) t.dispose(); R.renderer.dispose(); R.renderer.forceContextLoss(); } catch (e) { /* ignore */ } R = null; }
    };
    raf = view.requestAnimationFrame(frame);
    return me;
  }

  S.map3d = {
    on: () => cfg.on && cfg.ok,
    active: () => !!V && V.active,
    drive: (held) => (V ? V.drive(held) : null),
    onDraw: () => {
      const ui = S.mapUi; if (!ui || !ui.v3) return;
      if (V && V.ui !== ui) { V.dispose(); V = null; }
      if (!V) V = createView(ui);
      V.attach(); V.sync(false);
    },
    state: () => (V ? V.state() : { active: false }),
    look: (y, p, dd) => { if (V) V.look(y, p, dd); },
    screenOf: (id) => (V ? V.screenOf(id) : null),
    setModel: (key, buf, file, name) => V.setModel(key, buf, file, name), delModel: (key) => V.delModel(key), models: () => (V ? V.models() : null),
  };
  // the map was closed, or opened before this add-on was ready
  let held0 = false;
  setInterval(() => { if (V && S.mapUi !== V.ui) { V.dispose(); V = null; } if (!V && S.mapUi && S.mapUi.v3) S.map3d.onDraw(); if (V && !!S.map3dHold !== held0) { held0 = !!S.map3dHold; V.sync(false); } }, 1000);
  S.parts.map3d = '1.1.1';
  }
})();
