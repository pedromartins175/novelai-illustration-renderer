class_name Water
extends RefCounted
## Running water, drawn like the rest: a surface with rings that spread from where a jet falls in, the jet itself
## (streaks running down it) and a few drops that jump up.

const SURFACE := "shader_type spatial;
render_mode specular_disabled;
uniform vec2 size = vec2(1.0);
uniform vec2 hit = vec2(0.0); // where the jet falls in, in metres from the middle
varying vec2 p;
float h(vec2 q) { q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); }
float n2(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f);
	return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
void vertex() { p = VERTEX.xz; }
void fragment() {
	float px = max(length(fwidth(p)), 0.0005);
	float d = length(p - hit);
	vec2 w = p + 0.018 * vec2(sin(p.y * 21.0 + TIME * 1.7), cos(p.x * 17.0 + TIME * 1.4));
	vec3 deep = vec3(0.030, 0.270, 0.440), mid = vec3(0.075, 0.480, 0.640), light = vec3(0.420, 0.860, 0.930), white = vec3(0.920, 0.990, 1.000);
	vec3 c = mix(deep, mid, smoothstep(0.42 - px * 8.0, 0.46 + px * 8.0, n2(w * 7.0 + TIME * 0.22)));
	// a net of light, moving
	float a = abs(n2(w * 13.0 + vec2(TIME * 0.35, 0.0)) - 0.5) + abs(n2(w * 11.0 - vec2(0.0, TIME * 0.30)) - 0.5);
	c = mix(c, light, (1.0 - smoothstep(0.045, 0.060 + px * 6.0, a)) * 0.75);
	// the rings
	float ring = sin(d * 62.0 - TIME * 7.5 + n2(p * 9.0) * 0.9);
	c = mix(c, light, smoothstep(0.55, 0.75 + px * 20.0, ring) * smoothstep(0.52, 0.10, d) * 0.85);
	// foam where it falls in
	float foam = n2((p - hit) * 46.0 + vec2(TIME * 2.6, -TIME * 2.1));
	c = mix(c, white, step(d, 0.045 + 0.050 * foam));
	c = mix(c, white, step(0.62, foam) * step(d, 0.135));
	// a light rim along the stone
	vec2 e = size * 0.5 - abs(p);
	c = mix(c, light, 1.0 - smoothstep(0.010, 0.014 + px, min(e.x, e.y) + 0.006 * sin((p.x + p.y) * 30.0 + TIME * 2.0)));
	ALBEDO = c;
	EMISSION = c * 0.16;
	ROUGHNESS = 1.0;
}
"
const JET := "shader_type spatial;
render_mode cull_disabled, specular_disabled, shadows_disabled;
float h(float x) { return fract(sin(x * 91.7) * 4375.5); }
void vertex() {
	VERTEX += NORMAL * 0.004 * sin(UV.y * 26.0 - TIME * 17.0 + UV.x * 6.28);
}
void fragment() {
	float col = floor(UV.x * 7.0);
	float run = fract(UV.y * (1.1 + h(col)) - TIME * (2.3 + 1.2 * h(col + 3.0)) + h(col + 9.0));
	vec3 c = mix(vec3(0.22, 0.70, 0.86), vec3(0.92, 0.99, 1.0), step(run, 0.46));
	ALBEDO = c;
	EMISSION = c * 0.22;
	ROUGHNESS = 1.0;
}
"


## A basin: "pos" the middle of its surface, "size" of it, "from" the mouth of the pipe (the jet leaves it towards +z).
static func basin(parent: Node3D, pos: Vector3, size: Vector2, from: Vector3) -> void:
	var fall := from.y - pos.y
	var t1 := sqrt(2.0 * fall / 9.8)
	var land := Vector3(from.x, pos.y, from.z + 0.45 * t1)
	var top := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = size
	top.mesh = pm
	var m := AnimeProps._mat(SURFACE)
	m.set_shader_parameter("size", size)
	m.set_shader_parameter("hit", Vector2(land.x - pos.x, land.z - pos.z))
	top.material_override = m
	top.position = pos
	top.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(top)
	# the jet: a bent tube, thinner as it falls
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rows := 10
	var sides := 8
	for i in rows + 1:
		var k := float(i) / rows
		var t := t1 * k
		var c := from + Vector3(0, -4.9 * t * t, 0.45 * t)
		var dir := Vector3(0, -9.8 * t, 0.45).normalized()
		var up := dir.cross(Vector3.RIGHT).normalized()
		for j in sides + 1:
			var a := TAU * j / sides
			var nn := Vector3.RIGHT * cos(a) + up * sin(a)
			st.set_normal(nn)
			st.set_uv(Vector2(float(j) / sides, k))
			st.add_vertex(c + nn * lerpf(0.026, 0.017, k))
	for i in rows:
		for j in sides:
			var q := i * (sides + 1) + j
			for v in [q, q + 1, q + sides + 1, q + 1, q + sides + 2, q + sides + 1]:
				st.add_index(v)
	var jet := MeshInstance3D.new()
	jet.mesh = st.commit()
	jet.material_override = AnimeProps._mat(JET)
	jet.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(jet)
	# drops
	var ps := CPUParticles3D.new()
	var ball := SphereMesh.new()
	ball.radius = 0.011
	ball.height = 0.022
	ball.radial_segments = 6
	ball.rings = 3
	ps.mesh = ball
	var dm := StandardMaterial3D.new()
	dm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	dm.albedo_color = Color("c4eef8")
	ps.material_override = dm
	ps.amount = 16
	ps.lifetime = 0.26
	ps.preprocess = 0.5
	ps.direction = Vector3.UP
	ps.spread = 42.0
	ps.gravity = Vector3(0, -9.8, 0)
	ps.initial_velocity_min = 0.7
	ps.initial_velocity_max = 1.25
	ps.scale_amount_min = 0.5
	ps.position = land + Vector3(0, 0.01, 0)
	ps.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	ps.visibility_range_end = 30.0
	parent.add_child(ps)
