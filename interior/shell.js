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
function paintLight(cv, B, x0, y0, hour) {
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
