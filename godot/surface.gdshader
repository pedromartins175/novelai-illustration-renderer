shader_type spatial;
render_mode cull_back;
// A drawn surface laid over anything by where it stands (no unwrapping needed).
#include "res://drawn.gdshaderinc"
uniform int kind = 0;
uniform vec3 col : source_color = vec3(0.6);
uniform float turn = 0.0;  // 1: the planks run north–south
varying vec3 wp;
varying vec3 wn;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = normalize(MODEL_NORMAL_MATRIX * NORMAL); }
void fragment() {
	vec3 a = abs(wn);
	vec2 p = a.y > 0.6 ? mix(wp.xz, wp.zx, turn) : (a.x > a.z ? vec2(wp.z, wp.y) : vec2(wp.x, wp.y));
	if (kind == TILES) p = vec2(a.x > a.z ? wp.z : wp.x, -wp.y * 1.3 / max(0.35, length(wn.xz)) * 0.8);
	float px = max(length(fwidth(p)) * 0.7, 1e-4);
	ALBEDO = drawn(kind, p, col, px);
	ROUGHNESS = 0.95;
	SPECULAR = 0.1;
}
#include "res://lit.gdshaderinc"
