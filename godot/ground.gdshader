shader_type spatial;
// The ground of a town: open ground in the colours of the map, and the streets from a mask the game draws
// (R street, G pavement, B paint on the street). Nothing here is a picture: stones, slabs, tar and puddles are worked out.
#include "res://drawn.gdshaderinc"

uniform sampler2D mask : filter_linear, repeat_disable, hint_default_black;
uniform vec2 map_size = vec2(150.0, 125.0);
uniform vec3 ground_a : source_color = vec3(0.2, 0.4, 0.15);
uniform vec3 ground_b : source_color = vec3(0.25, 0.45, 0.2);
uniform int road_kind = 0; // 0 asphalt · 1 cobble · 2 paving · 3 dirt · 4 sand · 5 gravel · 6 boardwalk · 7 snow · 8 neon
uniform float urban = 0.0;
uniform float sunk = 0.0;
uniform float wet = 0.0;
uniform float rain = 0.0;
uniform float snow = 0.0;
varying vec3 wp;

void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }

void fragment() {
	vec2 p = wp.xz;
	vec2 uv = p / map_size;
	float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
	vec4 m = texture(mask, clamp(uv, 0.001, 0.999)) * inside;
	float px = max(length(fwidth(p)) * 0.7, 1e-4);
	bool sandy = road_kind == 4;
	vec3 col = drawn(sandy ? SAND : GRASS, p, mix(ground_a, ground_b, 0.5), px);
	if (urban > 0.5) col = drawn(CONCRETE, p, vec3(0.34, 0.33, 0.36), px); // bare lots between the houses
	float g = smoothstep(0.35, 0.65, m.g), rd = smoothstep(0.35, 0.65, m.r);
	if (sunk > 0.5) { rd = wp.y < -0.08 ? 1.0 : 0.0; } // (where the road lies lower than the pavement its edge is the kerb's)
	col = mix(col, drawn(PAVING, p, vec3(0.60, 0.53, 0.46), px), g); // the pavement: warm slabs, so the road reads as something else
	float rough = 0.95;
	vec3 rc;
	if (road_kind == 0) rc = drawn(ASPHALT, p, vec3(0.105, 0.118, 0.165), px);
	else if (road_kind == 8) { rc = drawn(ASPHALT, p, vec3(0.05, 0.055, 0.09), px); vec2 q = grid(p, vec2(4.0)); rc += vec3(0.05, 0.6, 0.75) * max(ln(q.x, 0.03, px), ln(q.y, 0.03, px)); }
	else if (road_kind == 1) rc = drawn(COBBLE, p, vec3(0.32, 0.31, 0.33), px);
	else if (road_kind == 2) rc = drawn(PAVING, p, vec3(0.60, 0.52, 0.40), px);
	else if (road_kind == 4) rc = drawn(SAND, p, vec3(0.70, 0.56, 0.33), px);
	else if (road_kind == 5) rc = drawn(GRAVEL, p, vec3(0.45, 0.42, 0.38), px);
	else if (road_kind == 6) rc = drawn(PLANKS, p, vec3(0.42, 0.27, 0.15), px);
	else if (road_kind == 7) rc = drawn(PLASTER, p, vec3(0.82, 0.87, 0.94), px);
	else rc = drawn(SAND, p, vec3(0.36, 0.23, 0.13), px);
	rc = mix(rc, vec3(0.80, 0.62, 0.16), smoothstep(0.35, 0.65, m.b) * 0.95);
	col = mix(col, rc, rd);
	col = mix(col, vec3(0.86, 0.9, 0.95), snow * edge(fbm(p * 0.4), 0.25, 0.05));
	// rain: the ground darkens, puddles with a clear rim mirror the lights
	float pud = smoothstep(0.50, 0.525, fbm(p * 0.16 + 3.7));
	float wk = wet * mix(0.35, 1.0, pud);
	col = mix(col, deep(col, 0.8), wk * 0.8);
	rough = mix(rough, 0.035, wk);
	vec2 rip = (vec2(vnoise(p * 5.0 + TIME * 2.3), vnoise(p.yx * 5.0 - TIME * 2.1)) - 0.5) * 0.5 * rain * pud;
	ALBEDO = col;
	ROUGHNESS = rough;
	SPECULAR = 0.5 * wk + 0.05;
	NORMAL_MAP = vec3(0.5 + rip, 1.0);
	NORMAL_MAP_DEPTH = 1.0;
}
#include "res://lit.gdshaderinc"
