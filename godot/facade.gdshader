shader_type spatial;
// The walls of a house: what it is built of, its windows (some lit at night, each its own), and a shop front on the
// street side of a city house. UV is in metres along the wall and up from the ground; COLOR.r is 1 on the front.
render_mode diffuse_burley, specular_schlick_ggx;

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
// a photographed surface for the wall, when the game has one for this kind of wall (else the wall is worked out)
uniform sampler2D wall_tex : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D wall_nrm : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform float tex_on = 0.0;
uniform float nrm_on = 0.0;
uniform float tex_size = 2.4;
uniform vec3 tex_tint : source_color = vec3(1.0);

float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
	return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }

void fragment() {
	vec2 p = UV;
	float front = step(0.5, COLOR.r);
	float n1 = vnoise(p * 3.0), n2 = vnoise(p * 23.0);
	vec3 c = wall; float rough = 0.9; vec3 em = vec3(0.0); vec2 bump = vec2(0.0);
	if (kind == 1) {
		vec2 b = vec2(p.x / 0.46, p.y / 0.19); b.x += 0.5 * mod(floor(b.y), 2.0);
		vec2 f = fract(b); float mortar = clamp(step(f.x, 0.06) + step(f.y, 0.13), 0.0, 1.0);
		c = mix(wall * (0.7 + 0.55 * h21(floor(b))) * (0.9 + 0.2 * n2), vec3(0.28, 0.26, 0.24), mortar); bump = vec2(mortar * 0.6);
	} else if (kind == 4) {
		vec2 b = vec2(p.x / 0.82, p.y / 0.42); b.x += 0.5 * mod(floor(b.y), 2.0);
		vec2 f = fract(b); float mortar = clamp(step(f.x, 0.035) + step(f.y, 0.07), 0.0, 1.0);
		c = mix(wall * (0.78 + 0.4 * h21(floor(b))) * (0.88 + 0.22 * n2), wall * 0.45, mortar); bump = vec2(mortar * 0.7);
	} else if (kind == 3) {
		float f = fract(p.x / 0.3);
		c = wall * (0.75 + 0.4 * h21(vec2(floor(p.x / 0.3), 2.0))) * (0.8 + 0.35 * vnoise(vec2(p.x * 26.0, p.y * 1.3))) * (1.0 - 0.55 * step(f, 0.07));
		bump = vec2(step(f, 0.07) * 0.7, 0.0);
	} else if (kind == 0) {
		vec2 f = fract(p / vec2(3.1, floor_h));
		float seam = clamp(step(f.x, 0.008) + step(f.y, 0.012), 0.0, 1.0);
		c = wall * (0.78 + 0.22 * n1 + 0.14 * n2) * (0.72 + 0.28 * vnoise(vec2(p.x * 2.6, p.y * 0.3))) * (1.0 - 0.4 * seam);
	} else {
		c = wall * (0.86 + 0.16 * n1 + 0.1 * n2) * (0.8 + 0.2 * vnoise(vec2(p.x * 1.4, p.y * 0.35)));
	}
	float is_wall = 1.0;
	vec3 tnrm = vec3(0.5, 0.5, 1.0);
	if (tex_on > 0.5) {
		vec2 tuv = p / tex_size;
		c = texture(wall_tex, tuv).rgb * tex_tint * (0.86 + 0.2 * n1) * (0.78 + 0.22 * vnoise(vec2(p.x * 1.9, p.y * 0.3)));
		tnrm = texture(wall_nrm, tuv).rgb; bump = vec2(0.0);
	}
	if (beams > 0.5) { // timber frame
		float bx = abs(fract(p.x / 2.6) - 0.5), by = abs(fract((p.y - 0.1) / floor_h) - 0.5);
		float beam = clamp(step(0.465, bx) + step(0.47, by), 0.0, 1.0);
		c = mix(c, trim * (0.8 + 0.4 * vnoise(vec2(p.x * 20.0, p.y * 20.0))), beam);
	}
	c *= mix(0.55, 1.0, smoothstep(0.0, 1.2, p.y)); // dirt near the ground
	// the windows
	float y0 = mix(min(base_h, 0.9), base_h, front);
	float rows = floor((height - y0 - 0.5) / floor_h);
	vec2 cell = vec2(floor(p.x / col_w), floor((p.y - y0) / floor_h));
	vec2 f = vec2(fract(p.x / col_w), fract((p.y - y0) / floor_h));
	if (p.y > y0 && cell.y < rows) {
		vec2 lo = vec2(0.2, 0.3), hi = vec2(0.8, 0.8);
		vec2 q = (f - lo) / (hi - lo);
		if (q.x > -0.06 && q.x < 1.06 && q.y > -0.08 && q.y < 1.08) {
			is_wall = 0.0;
			if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 || abs(q.x - 0.5) < 0.025) { c = trim; rough = 0.6; bump = vec2(0.5); }
			else {
				float r = h21(cell + seed);
				float warm = step(h21(cell * 1.7 + seed + 3.1), 0.64);
				if (r < lit) {
					vec3 lc = mix(vec3(0.55, 0.8, 1.0), vec3(1.0, 0.74, 0.38), warm);
					float blind = 0.35 + 0.6 * h21(cell + seed + 9.0);
					float room = mix(0.55, 1.0, step(q.y, blind)) * (0.75 + 0.25 * vnoise(q * vec2(3.0, 4.0) + cell)); // a blind half down, things in the room
					room *= 1.0 - 0.5 * step(0.62, h21(floor(q * vec2(3.0, 2.0)) + cell + seed)) * step(q.y, 0.45);
					c = lc * 0.35 * room; em = lc * room * glow * (1.3 + 1.4 * r / max(lit, 0.01)); rough = 0.3;
				} else { c = vec3(0.012, 0.018, 0.03); rough = 0.06; }
			}
		} else if (q.y < -0.08 && q.y > -0.16 && q.x > -0.1 && q.x < 1.1) { c *= 0.6 + 0.6 * snow; } // the sill
	}
	// the shop front
	if (front > 0.5 && base_h > 1.5 && p.y < base_h - 0.75) {
		is_wall = 0.0;
		float px = fract(p.x / 3.4);
		if (p.y < 0.45 || px < 0.07 || px > 0.93) { c = trim * 1.3; rough = 0.5; }
		else {
			vec3 sc = mix(shop, vec3(1.0, 0.86, 0.62), 0.6);
			float shelf = 1.0 - 0.35 * step(abs(fract(p.y / 0.62) - 0.5), 0.06);
			float goods = 0.7 + 0.3 * h21(floor(vec2(p.x / 0.28, p.y / 0.62)) + seed);
			c = sc * 0.3 * shelf * goods; em = sc * shelf * goods * glow * 1.5; rough = 0.2;
			if (abs(px - 0.5) < 0.012) { c = trim; em = vec3(0.0); }
		}
	}
	ALBEDO = c;
	ROUGHNESS = rough;
	SPECULAR = 0.5;
	EMISSION = em;
	NORMAL_MAP = mix(vec3(0.5 + bump.x * 0.25, 0.5 + bump.y * 0.25, 1.0), tnrm, is_wall * nrm_on * tex_on);
	NORMAL_MAP_DEPTH = 1.0 + 0.8 * is_wall * nrm_on * tex_on;
}
