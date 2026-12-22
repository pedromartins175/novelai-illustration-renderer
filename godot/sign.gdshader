shader_type spatial;
render_mode unshaded, cull_back;
// A drawn sign: by day a painted board, at night lit from inside.
uniform sampler2D art : source_color, filter_linear_mipmap_anisotropic, repeat_disable;
uniform float glow = 1.0;
uniform float back = 0.0; // 1: the dark board behind the picture (its thickness)
void fragment() {
	vec4 t = texture(art, UV);
	float m = max(t.r, max(t.g, t.b));
	ALBEDO = back > 0.5 ? vec3(0.024, 0.016, 0.050) : t.rgb * mix(0.86, 1.02 + 0.55 * smoothstep(0.45, 1.0, m), glow);
	ALPHA = t.a;
	ALPHA_SCISSOR_THRESHOLD = 0.5;
}
