shader_type spatial;
// The ground of a town: open ground in the colours of the map, and the streets from a mask the game draws
// (R street, G pavement, B paint on the street). Nothing here is a picture: stones, slabs, tar and puddles are worked out.
render_mode diffuse_burley, specular_schlick_ggx;

uniform sampler2D mask : filter_linear, repeat_disable, hint_default_black;
uniform vec2 map_size = vec2(150.0, 125.0);
uniform vec3 ground_a : source_color = vec3(0.2, 0.4, 0.15);
uniform vec3 ground_b : source_color = vec3(0.25, 0.45, 0.2);
uniform int road_kind = 0; // 0 asphalt · 1 cobble · 2 paving · 3 dirt · 4 sand · 5 gravel · 6 boardwalk · 7 snow · 8 neon
uniform float urban = 0.0;
uniform float wet = 0.0;
uniform float rain = 0.0;
uniform float snow = 0.0;
// photographed surfaces, when the game was built with them (else everything is worked out)
uniform sampler2D pave_tex : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform float pave_on = 0.0;
uniform sampler2D open_tex : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D open_nrm : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform float open_on = 0.0;
uniform float open_size = 2.0;
uniform vec3 open_tint : source_color = vec3(1.0);
uniform sampler2D road_tex : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D road_nrm : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform float road_on = 0.0;
uniform float road_size = 2.0;
varying vec3 wp;

float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
	return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p) { return vnoise(p) * 0.55 + vnoise(p * 2.13 + 7.1) * 0.3 + vnoise(p * 4.7 + 3.3) * 0.15; }

void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }

void fragment() {
	vec2 uv = wp.xz / map_size;
	float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
	vec4 m = texture(mask, clamp(uv, 0.001, 0.999)) * inside;
	float n1 = vnoise(wp.xz * 2.5), n2 = vnoise(wp.xz * 11.0), n3 = vnoise(wp.xz * 37.0), big = fbm(wp.xz * 0.12);
	vec3 col = mix(ground_a, ground_b, smoothstep(0.3, 0.7, big)) * (0.72 + 0.3 * n1 + 0.26 * n2);
	vec3 tn = vec3(0.5, 0.5, 1.0); float tn_k = 0.0;
	if (open_on > 0.5) { // (two sizes over each other, so the eye does not find the repeat)
		vec3 g1 = texture(open_tex, wp.xz / open_size).rgb, g2 = texture(open_tex, wp.zx / (open_size * 4.3) + 0.37).rgb;
		col = mix(g1, g2, 0.4) * open_tint * (0.82 + 0.3 * big);
		tn = texture(open_nrm, wp.xz / open_size).rgb; tn_k = 1.0;
	}
	float rough = 0.95;
	vec2 bump = vec2(n2 - 0.5, n3 - 0.5) * 0.25;
	if (urban > 0.5) { // bare lots between the houses: concrete slabs
		vec2 t = fract(wp.xz / 2.4);
		float seam = clamp(step(t.x, 0.012) + step(t.y, 0.012), 0.0, 1.0);
		col = vec3(0.19, 0.2, 0.22) * (0.75 + 0.3 * n1 + 0.2 * n3) * (1.0 - 0.5 * seam);
		if (pave_on > 0.5) col = texture(pave_tex, wp.xz / 4.0).rgb * 0.5 * (0.8 + 0.3 * n1) * (1.0 - 0.5 * seam);
		tn_k = 0.0;
		rough = 0.85;
	}
	if (m.g > 0.01) { // the pavement: small slabs
		vec2 t = fract(wp.xz / 0.62);
		float seam = clamp(step(t.x, 0.035) + step(t.y, 0.035), 0.0, 1.0);
		vec3 pc = vec3(0.27, 0.28, 0.3) * (0.82 + 0.22 * h21(floor(wp.xz / 0.62)) + 0.12 * n3) * (1.0 - 0.5 * seam);
		if (pave_on > 0.5) pc = texture(pave_tex, wp.xz / 2.5).rgb * 0.8 * (0.85 + 0.2 * h21(floor(wp.xz / 0.62))) * (1.0 - 0.5 * seam);
		tn_k *= 1.0 - m.g;
		col = mix(col, pc, m.g); rough = mix(rough, 0.78, m.g); bump = mix(bump, vec2(seam * 0.5), m.g);
	}
	if (m.r > 0.01) {
		vec3 rc = vec3(0.05); float rr = 0.82; vec2 rb = bump;
		if (road_kind == 0 || road_kind == 8) {
			rc = vec3(0.075, 0.078, 0.086) * (0.7 + 0.5 * n2 + 0.5 * n3) + vec3(step(0.93, n3) * 0.05);
			if (road_kind == 8) { vec2 t = abs(fract(wp.xz / 4.0) - 0.5); rc += vec3(0.05, 0.6, 0.75) * step(max(t.x, t.y), 0.5) * step(0.49, max(t.x, t.y)); }
			rr = 0.72;
		} else if (road_kind == 1) {
			vec2 g = wp.xz / 0.24; g.x += 0.5 * mod(floor(g.y), 2.0);
			vec2 id = floor(g), f = fract(g) - 0.5; float d = length(f);
			float stone = smoothstep(0.5, 0.36, d);
			rc = mix(vec3(0.07, 0.07, 0.065), vec3(0.24, 0.235, 0.22) * (0.72 + 0.4 * h21(id)) * (0.85 + 0.3 * n3), stone);
			rb = f * (1.0 - stone) * 2.5; rr = 0.7;
		} else if (road_kind == 2) {
			vec2 t = fract(wp.xz / 1.2); float seam = clamp(step(t.x, 0.02) + step(t.y, 0.02), 0.0, 1.0);
			rc = vec3(0.5, 0.46, 0.38) * (0.8 + 0.25 * h21(floor(wp.xz / 1.2)) + 0.1 * n3) * (1.0 - 0.45 * seam); rr = 0.7;
		} else if (road_kind == 4) { rc = vec3(0.62, 0.52, 0.3) * (0.8 + 0.2 * n1 + 0.2 * n3); rr = 0.95;
		} else if (road_kind == 5) { rc = vec3(0.4, 0.38, 0.33) * (0.6 + 0.5 * n3 + 0.3 * n2); rr = 0.95;
		} else if (road_kind == 6) { float pl = fract(wp.z / 0.24); rc = vec3(0.3, 0.2, 0.1) * (0.75 + 0.4 * h21(vec2(floor(wp.z / 0.24), floor(wp.x / 2.6 + h21(vec2(floor(wp.z / 0.24), 1.0)))))) * (1.0 - 0.6 * step(pl, 0.06)); rr = 0.75;
		} else if (road_kind == 7) { rc = vec3(0.82, 0.86, 0.9) * (0.9 + 0.12 * n1); rr = 0.6;
		} else { rc = vec3(0.24, 0.16, 0.085) * (0.7 + 0.35 * n1 + 0.3 * n3); rr = 0.95; }
		if (road_on > 0.5) { rc = texture(road_tex, wp.xz / road_size).rgb * (0.9 + 0.2 * n1); rb = vec2(0.0); tn = mix(tn, texture(road_nrm, wp.xz / road_size).rgb, m.r); tn_k = mix(tn_k, 1.0, m.r); }
		else tn_k *= 1.0 - m.r;
		col = mix(col, rc, m.r); rough = mix(rough, rr, m.r); bump = mix(bump, rb, m.r);
		col = mix(col, vec3(0.62, 0.53, 0.2) * (0.8 + 0.3 * n3), m.b * m.r * 0.92);
	}
	col = mix(col, vec3(0.86, 0.9, 0.95), snow * (0.55 + 0.3 * n1));
	// rain: the ground darkens, puddles gather and mirror the lights
	float pud = smoothstep(0.42, 0.62, fbm(wp.xz * 0.16 + 3.7));
	float wk = wet * mix(0.4, 1.0, pud);
	col *= mix(1.0, 0.42, wk);
	rough = mix(rough, 0.035, wk);
	vec2 rip = (vec2(vnoise(wp.xz * 5.0 + TIME * 2.3), vnoise(wp.zx * 5.0 - TIME * 2.1)) - 0.5) * 0.5 * rain * pud;
	ALBEDO = col;
	ROUGHNESS = rough;
	SPECULAR = 0.5;
	vec3 nm = mix(vec3(0.5 + bump.x * 0.5, 0.5 + bump.y * 0.5, 1.0), tn, tn_k);
	nm.xy = mix(nm.xy, vec2(0.5), wk * pud) + rip; // (a puddle lies flat over what is under it)
	NORMAL_MAP = nm;
	NORMAL_MAP_DEPTH = 1.0;
}
