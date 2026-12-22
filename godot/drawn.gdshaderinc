// Surfaces drawn by hand, so to say: flat colours in a few tones with thin lines, no photographs.
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
	return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p) { return vnoise(p) * 0.55 + vnoise(p * 2.13 + 7.1) * 0.3 + vnoise(p * 4.7 + 3.3) * 0.15; }
// a line of half width w where d is 0; px: how much of p one pixel covers (far away the line fades instead of flickering)
float ln(float d, float w, float px) { return (1.0 - smoothstep(w, w + px * 1.3, abs(d))) * clamp(w * 2.6 / max(px, 1e-5), 0.0, 1.0); }
float edge(float v, float at, float px) { return smoothstep(at - px, at + px, v); }
// distance to the nearest line of a grid of cells of size s
vec2 grid(vec2 p, vec2 s) { return (0.5 - abs(fract(p / s) - 0.5)) * s; }
vec3 deep(vec3 c, float k) { return mix(c, c * vec3(0.52, 0.50, 0.66), k); } // darker the way a drawing does it: towards violet
vec3 pale(vec3 c, float k) { return mix(c, vec3(1.0, 0.98, 0.93), k); }
vec3 tones(vec3 c, float h) { return h < 0.22 ? deep(c, 0.17) : (h > 0.80 ? pale(c, 0.13) : c); }
// a short pen stroke in some cells of a grid
float strokes(vec2 p, vec2 s, float some, float w, float px) {
	vec2 id = floor(p / s), f = (fract(p / s) - 0.5) * s;
	vec2 o = (vec2(h21(id), h21(id + 7.0)) - 0.5) * s * 0.5;
	float len = s.x * (0.12 + 0.16 * h21(id + 3.0));
	return step(h21(id + 11.0), some) * ln(f.y - o.y, w, px) * step(abs(f.x - o.x), len);
}

const int PLASTER = 0; const int CONCRETE = 1; const int BRICK = 2; const int PLANKS = 3; const int BOARDS = 4;
const int PAVING = 5; const int STONE = 6; const int TILES = 7; const int ASPHALT = 8; const int GRAVEL = 9; const int SAND = 10; const int BARK = 11; const int GRASS = 12; const int COBBLE = 13;

vec3 drawn(int k, vec2 p, vec3 c, float px) {
	vec3 o = c;
	float n = px * 1.0;
	if (k == PLASTER) {
		o = mix(o, deep(c, 0.12), edge(vnoise(p * vec2(0.55, 0.8) + 3.0), 0.66, 0.02 + n));
		o = mix(o, deep(c, 0.30), strokes(p, vec2(1.7, 1.1), 0.30, 0.010, px));
	} else if (k == CONCRETE) {
		vec2 s = vec2(2.4, 1.55), g = grid(p, s); vec2 id = floor(p / s);
		o = tones(o, h21(id + 2.0));
		o = mix(o, deep(c, 0.10), edge(fbm(p * 0.7 + id), 0.60, 0.02 + n));
		o = mix(o, pale(c, 0.22), ln(g.y - 0.030, 0.010, px) * step(fract(p.y / s.y), 0.5));
		o = mix(o, deep(c, 0.62), max(ln(g.x, 0.012, px), ln(g.y, 0.012, px)));
		vec2 q = abs(fract(p / s) - 0.5) * s; vec2 b = q - (s * 0.5 - 0.22);
		o = mix(o, deep(c, 0.45), 1.0 - smoothstep(0.030, 0.030 + px, length(b)));
	} else if (k == BRICK) {
		vec2 s = vec2(0.50, 0.21), q = p; q.x += s.x * 0.5 * mod(floor(q.y / s.y), 2.0);
		vec2 g = grid(q, s), id = floor(q / s); float h = h21(id);
		vec3 b = h < 0.16 ? deep(c, 0.34) : (h > 0.86 ? pale(c, 0.20) : tones(c, h21(id + 5.0)));
		float far = clamp(px * 14.0, 0.0, 1.0);
		b = mix(b, pale(b, 0.20), ln(g.y - 0.030, 0.007, px) * step(0.5, fract(q.y / s.y)));
		o = mix(b, pale(c, 0.34) * 0.86, max(1.0 - smoothstep(0.011, 0.011 + px, g.x), 1.0 - smoothstep(0.011, 0.011 + px, g.y)) * (1.0 - far * 0.6));
		o = mix(o, c, far * 0.5);
	} else if (k == PLANKS || k == BOARDS) {
		vec2 q = k == PLANKS ? p : p.yx; // (planks run along x, boards stand)
		float w = k == PLANKS ? 0.21 : 0.30, l = k == PLANKS ? 2.6 : 40.0;
		float row = floor(q.y / w); q.x += l * h21(vec2(row, 3.0));
		vec2 id = vec2(floor(q.x / l), row), g = grid(q, vec2(l, w)); float h = h21(id);
		o = h < 0.3 ? deep(c, 0.17) : (h > 0.7 ? pale(c, 0.10) : c);
		float wob = (vnoise(vec2(q.x * 1.5, row * 7.0)) - 0.5) * w * 0.5;
		float gy = (fract(q.y / w) - 0.5) * w;
		float part = step(0.42, vnoise(vec2(q.x * 0.9 + row * 3.0, row)));
		o = mix(o, deep(c, 0.36), part * max(ln(gy - wob, 0.005, px), ln(gy - wob * 0.6 + w * 0.22, 0.004, px)));
		o = mix(o, pale(c, 0.24), ln(g.y - 0.017, 0.006, px) * step(fract(q.y / w), 0.5));
		o = mix(o, deep(c, 0.85), max(ln(g.y, 0.008, px), k == PLANKS ? ln(g.x, 0.007, px) : 0.0));
	} else if (k == PAVING) {
		vec2 s = vec2(0.90, 0.60), q = p; q.x += s.x * 0.5 * mod(floor(q.y / s.y), 2.0);
		vec2 g = grid(q, s), id = floor(q / s);
		o = tones(c, h21(id + 1.0));
		o = mix(o, pale(c, 0.35), max(ln(g.y - 0.034, 0.011, px) * step(0.5, fract(q.y / s.y)), ln(g.x - 0.034, 0.011, px) * step(fract(q.x / s.x), 0.5)));
		o = mix(o, deep(c, 0.62), max(ln(g.x, 0.013, px), ln(g.y, 0.013, px)));
		o = mix(o, deep(c, 0.42), strokes(p + 0.3, vec2(1.9, 1.3), 0.22, 0.010, px));
	} else if (k == STONE) {
		vec2 s = vec2(0.95, 0.48), q = p; q.x += s.x * (0.5 * mod(floor(q.y / s.y), 2.0) + 0.2 * h21(vec2(floor(q.y / s.y), 1.0)));
		vec2 g = grid(q, s), id = floor(q / s); float h = h21(id);
		o = h < 0.3 ? deep(c, 0.20) : (h > 0.72 ? pale(c, 0.14) : c);
		o = mix(o, pale(c, 0.30), ln(g.y - 0.045, 0.012, px) * step(0.5, fract(q.y / s.y)));
		o = mix(o, deep(c, 0.70), max(ln(g.x, 0.018, px), ln(g.y, 0.018, px)));
	} else if (k == TILES) {
		vec2 s = vec2(0.34, 0.30), q = p; q.x += s.x * 0.5 * mod(floor(q.y / s.y), 2.0);
		vec2 f = fract(q / s), id = floor(q / s);
		float arc = (f.y - 0.42 * pow(abs(f.x - 0.5) * 2.0, 2.0)) * s.y;
		o = tones(c, h21(id));
		o = mix(o, pale(c, 0.22), ln(arc - 0.05, 0.010, px));
		o = mix(o, deep(c, 0.80), max(ln(arc, 0.016, px), ln((0.5 - abs(f.x - 0.5)) * s.x, 0.006, px) * step(0.35, f.y)));
	} else if (k == ASPHALT) {
		o = mix(o, deep(c, 0.16), edge(fbm(p * 0.32 + 4.0), 0.57, 0.012 + n));
		o = mix(o, pale(c, 0.06), edge(fbm(p * 0.45 + 19.0), 0.66, 0.012 + n));
		vec2 id = floor(p / 0.5), f = (fract(p / 0.5) - 0.5) * 0.5 - (vec2(h21(id), h21(id + 9.0)) - 0.5) * 0.36;
		o = mix(o, pale(c, 0.20), step(h21(id + 4.0), 0.30) * (1.0 - smoothstep(0.014, 0.014 + px, length(f))) * clamp(0.03 / max(px, 1e-4), 0.0, 1.0));
		vec2 cid = floor(p / 7.0); vec2 cf = p - (cid + 0.5) * 7.0; // here and there a crack
		float zig = (abs(fract(cf.x * 1.1 + h21(cid)) - 0.5) - 0.25) * 0.55 + (abs(fract(cf.x * 0.43) - 0.5) - 0.25) * 0.9;
		o = mix(o, deep(c, 0.70), step(h21(cid + 2.0), 0.45) * ln(cf.y - zig - (h21(cid + 5.0) - 0.5) * 3.0, 0.011, px) * step(abs(cf.x), 0.9 + h21(cid + 6.0)));
	} else if (k == GRAVEL || k == COBBLE) {
		vec2 s = vec2(k == GRAVEL ? 0.17 : 0.30), q = p; q.x += s.x * 0.5 * mod(floor(q.y / s.y), 2.0);
		vec2 id = floor(q / s), f = (fract(q / s) - 0.5) + (vec2(h21(id), h21(id + 3.0)) - 0.5) * 0.18;
		float d = length(f * vec2(0.9, 1.1)) * s.x, r = s.x * (0.34 + 0.08 * h21(id + 8.0));
		float far = clamp(px * 9.0 / s.x * 0.17, 0.0, 1.0);
		o = mix(deep(c, 0.45), tones(c, h21(id + 1.0)), 1.0 - smoothstep(r, r + px, d));
		o = mix(o, deep(c, 0.18), far);
	} else if (k == SAND) {
		float w = p.y * 2.4 + 0.5 * sin(p.x * 1.1 + 2.0 * vnoise(p * 0.5));
		o = mix(o, deep(c, 0.09), edge(vnoise(p * 0.6), 0.58, 0.015 + n));
		o = mix(o, deep(c, 0.22), ln((fract(w) - 0.5) / 2.4, 0.010, px) * step(0.62, vnoise(p * vec2(0.8, 2.1) + 5.0)));
		vec2 id = floor(p / 0.4), f = (fract(p / 0.4) - 0.5) * 0.4 - (vec2(h21(id), h21(id + 9.0)) - 0.5) * 0.25;
		o = mix(o, deep(c, 0.26), step(h21(id + 4.0), 0.22) * (1.0 - smoothstep(0.016, 0.016 + px, length(f))));
	} else if (k == BARK) {
		float x = p.x + 0.06 * sin(p.y * 4.0);
		o = tones(c, h21(vec2(floor(x / 0.12), floor(p.y / 0.8))));
		o = mix(o, deep(c, 0.6), ln((fract(x / 0.12) - 0.5) * 0.12, 0.008, px));
	} else if (k == GRASS) {
		o = mix(o, deep(c, 0.18), edge(fbm(p * 0.5), 0.52, 0.015 + n));
		o = mix(o, pale(c, 0.12), edge(fbm(p * 0.6 + 30.0), 0.64, 0.015 + n));
		vec2 id = floor(p / 0.45), f = (fract(p / 0.45) - 0.5) * 0.45; // little tufts
		float t = max(ln(f.x - f.y * 0.35, 0.012, px), ln(f.x + f.y * 0.35, 0.012, px)) * step(abs(f.y), 0.07);
		o = mix(o, deep(c, 0.42), step(h21(id + 2.0), 0.28) * t);
	}
	return o;
}
