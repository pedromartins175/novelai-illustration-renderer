shader_type spatial;
// The walls of a house: what it is built of, its windows (some lit at night, each its own), and a shop front on the
// street side of a city house. UV is in metres along the wall and up from the ground; COLOR.r is 1 on the front.
#include "res://drawn.gdshaderinc"

uniform vec3 wall : source_color = vec3(0.2, 0.2, 0.24);
uniform vec3 trim : source_color = vec3(0.05, 0.05, 0.06);
uniform vec3 shop : source_color = vec3(1.0, 0.8, 0.5);
uniform int kind = 0; // 0 concrete · 1 brick · 2 plaster · 3 wood · 4 stone · 5 adobe
uniform float lit = 0.4;
uniform float glow = 1.0;
uniform float seed = 0.0;
uniform float height = 10.0;
uniform float base_h = 3.5; // the shop front on the street side (0: none)
uniform float floor_h = 3.1;
uniform float col_w = 2.4;
uniform float beams = 0.0;
uniform float snow = 0.0;

// A room behind a pane of glass: the wall is flat, but looking in you see a back wall, side walls, a floor and a ceiling
// that shift as you walk past. q: where on the pane (0–1), vt: the way you look, in the wall's own directions,
// size: the pane in metres, deep: the room in metres. Gives the light of the room at that spot (before its colour).
float room(vec2 q, vec3 vt, vec2 size, float deep, vec2 id, out float back) {
	vec3 r = vec3(-vt.x / size.x, -vt.y / size.y, max(vt.z, 0.05) / deep);
	float tx = r.x > 0.0 ? (1.0 - q.x) / r.x : (r.x < 0.0 ? -q.x / r.x : 1e5);
	float ty = r.y > 0.0 ? (1.0 - q.y) / r.y : (r.y < 0.0 ? -q.y / r.y : 1e5);
	float tz = 1.0 / r.z;
	float t = min(tz, min(tx, ty));
	vec3 hit = vec3(q, 0.0) + r * t;
	float light = 1.0;
	back = 0.0;
	if (t == tz) { // the back wall: a door or a shelf on it, a picture
		back = 1.0;
		float thing = step(h21(id + 4.0), 0.7) * step(abs(hit.x - (0.25 + 0.5 * h21(id + 5.0))), 0.16) * step(hit.y, 0.62);
		float frame = step(0.6, h21(id + 6.0)) * step(abs(hit.x - 0.72), 0.1) * step(abs(hit.y - 0.68), 0.1);
		light = 0.92 - 0.45 * thing - 0.3 * frame;
	} else if (t == tx) light = 0.62;   // a side wall
	else light = hit.y < 0.5 ? 0.42 : 1.0; // the floor, the ceiling (where the lamp is)
	return light * mix(1.0, 0.6, hit.z);
}

void fragment() {
	vec2 p = UV;
	vec3 vt = normalize(vec3(dot(VIEW, TANGENT), dot(VIEW, BINORMAL), dot(VIEW, NORMAL)));
	float front = step(0.5, COLOR.r);
	float px = max(length(fwidth(p)) * 0.7, 1e-4);
	float rough = 0.95; vec3 em = vec3(0.0);
	int surf = kind == 0 ? CONCRETE : (kind == 1 ? BRICK : (kind == 3 ? BOARDS : (kind == 4 ? STONE : PLASTER)));
	vec3 c = drawn(surf, p, wall, px);
	float day = 1.0 - glow;
	if (beams > 0.5) { // timber frame
		float bx = abs(fract(p.x / 2.6) - 0.5), by = abs(fract((p.y - 0.1) / floor_h) - 0.5);
		float beam = clamp(step(0.465, bx) + step(0.47, by), 0.0, 1.0);
		c = mix(c, trim, beam);
	}
	c = deep(c, 0.45 * (1.0 - edge(p.y, 0.42, px)) + 0.16 * (1.0 - edge(p.y, height - 0.35, px)) * step(height - 0.7, p.y)); // a plinth, and the shadow under the roof
	// the windows
	float y0 = mix(min(base_h, 0.9), base_h, front);
	float rows = floor((height - y0 - 0.5) / floor_h);
	vec2 cell = vec2(floor(p.x / col_w), floor((p.y - y0) / floor_h));
	vec2 f = vec2(fract(p.x / col_w), fract((p.y - y0) / floor_h));
	if (p.y > y0 && cell.y < rows) {
		vec2 lo = vec2(0.2, 0.3), hi = vec2(0.8, 0.8);
		vec2 q = (f - lo) / (hi - lo);
		if (q.x > -0.06 && q.x < 1.06 && q.y > -0.08 && q.y < 1.08) {
			if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 || abs(q.x - 0.5) < 0.025) { c = trim; rough = 0.6; }
			else {
				float r = h21(cell + seed);
				float warm = step(h21(cell * 1.7 + seed + 3.1), 0.64);
				vec2 pane = vec2(col_w * (hi.x - lo.x), floor_h * (hi.y - lo.y));
				float back;
				float lightin = room(q, vt, pane, 3.2, cell + seed, back);
				float curtain = step(h21(cell + seed + 9.0), 0.3); // some have a curtain drawn
				float fold = 0.8 + 0.2 * sin(q.x * 46.0 + h21(cell) * 6.0);
				float edge_ = (1.0 - 0.45 * smoothstep(0.86, 1.0, q.y)) * (1.0 - 0.3 * smoothstep(0.1, 0.0, q.x)); // the wall's own shadow on the pane: it sits back a little
				if (r < lit) {
					vec3 lc = mix(vec3(0.55, 0.8, 1.0), vec3(1.0, 0.74, 0.38), warm);
					vec3 wallc = mix(vec3(0.95, 0.9, 0.8), 0.5 + 0.5 * cos(6.28 * (h21(cell + seed + 2.0) + vec3(0.0, 0.33, 0.67))), 0.22);
					vec3 inside = mix(lc * wallc * lightin, lc * vec3(0.9, 0.82, 0.7) * fold * 0.8, curtain);
					c = inside * 0.3; em = inside * edge_ * glow * (1.1 + 1.2 * r / max(lit, 0.01)); rough = 0.25;
				} else {
					// dark inside: the sky in the pane, two streaks of light across it
					vec3 sky = mix(vec3(0.020, 0.032, 0.085), mix(vec3(0.10, 0.24, 0.40), vec3(0.34, 0.56, 0.72), smoothstep(0.0, 1.0, q.y)), day);
					float st = q.x * pane.x + (1.0 - q.y) * pane.y * 0.55 + h21(cell + seed) * 0.8;
					float streak = step(abs(fract(st / 1.5) - 0.30), 0.075) + step(abs(fract(st / 1.5) - 0.46), 0.022);
					c = mix(sky, sky * 1.35 + vec3(0.03, 0.035, 0.05), streak);
					c = mix(c, vec3(0.62, 0.56, 0.48) * (0.45 + 0.55 * day) * (fold > 0.86 ? 1.0 : 0.82), curtain * 0.9) * edge_;
				}
			}
		} else if (q.y < -0.08 && q.y > -0.16 && q.x > -0.1 && q.x < 1.1) { c *= 0.6 + 0.6 * snow; } // the sill
	}
	// the shop front
	if (front > 0.5 && base_h > 1.5 && p.y < base_h - 0.75) {
		float px = fract(p.x / 3.4);
		if (p.y < 0.45 || px < 0.07 || px > 0.93) { c = trim * 1.3; rough = 0.5; }
		else {
			vec3 sc = mix(shop, vec3(1.0, 0.86, 0.62), 0.6);
			vec2 sq = vec2((px - 0.07) / 0.86, (p.y - 0.45) / (base_h - 1.2));
			vec2 sid = vec2(floor(p.x / 3.4), 7.0) + seed;
			float back;
			float lightin = room(sq, vt, vec2(3.4 * 0.86, base_h - 1.2), 4.5, sid, back);
			// shelves with goods along the back wall, a counter
			vec3 rr = vec3(-vt.x / (3.4 * 0.86), -vt.y / (base_h - 1.2), max(vt.z, 0.05) / 4.5);
			float shelf = 1.0 - 0.3 * back * step(abs(fract(sq.y * 4.0) - 0.5), 0.07);
			float goods = mix(1.0, 0.72 + 0.28 * h21(floor(vec2(sq.x * 9.0, sq.y * 4.0)) + sid), back);
			c = sc * 0.28 * lightin * shelf * goods; em = sc * lightin * shelf * goods * glow * 1.6; rough = 0.15;
			if (abs(px - 0.5) < 0.012) { c = trim; em = vec3(0.0); }
		}
	}
	ALBEDO = c;
	ROUGHNESS = rough;
	SPECULAR = 0.15;
	EMISSION = em;
}
#include "res://lit.gdshaderinc"
