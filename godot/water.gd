class_name Water
extends RefCounted
## Running water, drawn like the rest: a surface with rings that spread from where a jet falls in, the jet itself
## (streaks running down it) and a few drops that jump up.

const SURFACE := "shader_type spatial;
render_mode specular_disabled;
uniform vec2 size = vec2(1.0);
uniform vec2 hit = vec2(99.0); // where the jet falls in, in metres from the middle (and a second one)
uniform vec2 hit2 = vec2(99.0);
uniform vec3 bubbles = vec3(0.0); // a place where air comes up: x, z, how far it reaches
uniform float zoom = 1.0;         // how fine the drawing is
uniform float reach = 0.5;        // how far the rings run
uniform float tiles = 0.0;        // > 0: a tiled floor of that size to be seen through it
uniform float shine = 0.16;
uniform vec3 deep = vec3(0.030, 0.270, 0.440);
uniform vec3 mid = vec3(0.075, 0.480, 0.640);
uniform vec3 light = vec3(0.420, 0.860, 0.930);
varying vec2 p;
float h(vec2 q) { q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); }
float n2(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f);
	return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
void vertex() { p = VERTEX.xz; }
vec3 fall(vec3 c, vec2 at, float px) {
	float d = length(p - at);
	float ring = sin(d * 62.0 * mix(1.0, zoom, 0.8) - TIME * 7.5 + n2(p * 9.0 * zoom) * 0.9);
	c = mix(c, light, smoothstep(0.55, 0.75 + px * 20.0, ring) * smoothstep(reach + 0.02, reach * 0.2, d) * 0.85);
	float k = reach * 2.0;
	float foam = n2((p - at) * 46.0 / k + vec2(TIME * 2.6, -TIME * 2.1));
	c = mix(c, vec3(0.92, 0.99, 1.0), step(d, (0.045 + 0.050 * foam) * k));
	return mix(c, vec3(0.92, 0.99, 1.0), step(0.62, foam) * step(d, 0.135 * k));
}
void fragment() {
	float px = max(length(fwidth(p)), 0.0005);
	float pz = px * zoom;
	vec2 z = p * zoom;
	vec2 w = z + 0.018 * vec2(sin(z.y * 21.0 + TIME * 1.7), cos(z.x * 17.0 + TIME * 1.4));
	vec3 c = mix(deep, mid, smoothstep(0.42 - pz * 8.0, 0.46 + pz * 8.0, n2(w * 7.0 + TIME * 0.22)));
	vec2 e = size * 0.5 - abs(p);
	if (tiles > 0.0) { // the floor, wavering, and lighter towards the edge where there is a step to sit on
		vec2 q = p + 0.030 * vec2(sin(p.y * 5.0 + TIME * 1.1) + sin(p.x * 9.0 - TIME * 0.8) * 0.5, cos(p.x * 4.3 + TIME * 0.9) + sin(p.y * 8.0 + TIME) * 0.5);
		vec2 g = (0.5 - abs(fract(q / tiles) - 0.5)) * tiles;
		float line = 1.0 - smoothstep(0.008, 0.012 + px, min(g.x, g.y));
		c = mix(c, mix(mid, light, 0.35), (1.0 - smoothstep(0.34, 0.36 + px, min(e.x, e.y) + 0.02 * sin(p.x * 6.0 + TIME))) * 0.55);
		c = mix(c, deep * 0.8, line * 0.40);
	}
	// a net of light, moving
	float a = abs(n2(w * 13.0 + vec2(TIME * 0.35, 0.0)) - 0.5) + abs(n2(w * 11.0 - vec2(0.0, TIME * 0.30)) - 0.5);
	c = mix(c, light, (1.0 - smoothstep(0.045, 0.060 + pz * 6.0, a)) * 0.75);
	if (hit.x < 50.0) { c = fall(c, hit, px); }
	if (hit2.x < 50.0) { c = fall(c, hit2, px); }
	if (bubbles.z > 0.0) {
		float d = length(p - bubbles.xy) / bubbles.z;
		for (int i = 0; i < 2; i++) { // rings that open and burst, each in its own cell
			vec2 q = p * (9.0 + float(i) * 5.0) + float(i) * 3.7;
			vec2 id = floor(q);
			float t = fract(TIME * (0.9 + h(id)) + h(id + 5.0));
			float rr = length(fract(q) - 0.5 - (vec2(h(id + 2.0), h(id + 8.0)) - 0.5) * 0.4);
			float some = step(d + h(id + 11.0) * 0.6, 0.95);
			c = mix(c, vec3(0.92, 0.99, 1.0), some * step(rr, 0.32 * t) * step(0.32 * t - 0.09 - 0.1 * (1.0 - t), rr));
		}
	}
	// a light rim along the stone
	c = mix(c, light, 1.0 - smoothstep(0.010, 0.014 + px, min(e.x, e.y) / max(1.0, 2.0 - zoom) + 0.006 * sin((p.x + p.y) * 30.0 * zoom + TIME * 2.0)));
	// seen flat, it mirrors the light of the room
	c = mix(c, light, pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 3.0) * 0.45);
	ALBEDO = c;
	EMISSION = c * shine;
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


const STEAM := "shader_type spatial;
render_mode unshaded, shadows_disabled, depth_draw_never;
uniform vec3 col = vec3(1.0);
uniform float amount = 0.3;
varying float seed;
float h(vec2 q) { q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); }
float n2(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f);
	return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
void vertex() { // always turned to you
	float s = length(MODEL_MATRIX[0].xyz);
	seed = float(INSTANCE_ID) * 3.7;
	MODELVIEW_MATRIX = VIEW_MATRIX * mat4(INV_VIEW_MATRIX[0] * s, INV_VIEW_MATRIX[1] * s, INV_VIEW_MATRIX[2] * s, MODEL_MATRIX[3]);
}
void fragment() {
	vec2 q = UV - 0.5;
	float d = length(q) + (n2(UV * 4.0 + seed + vec2(0.0, TIME * 0.25)) - 0.5) * 0.28;
	ALBEDO = col;
	ALPHA = (smoothstep(0.46, 0.30, d) * 0.6 + smoothstep(0.30, 0.22, d) * 0.4) * amount * COLOR.a * smoothstep(0.5, 0.42, length(q));
}
"


## A surface of water with nothing falling in: "look" sets what the shader takes (deep, mid, light, zoom, tiles, bubbles …).
static func surface(parent: Node3D, pos: Vector3, size: Vector2, look := {}) -> MeshInstance3D:
	var top := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = size
	top.mesh = pm
	var m := AnimeProps._mat(SURFACE)
	m.set_shader_parameter("size", size)
	for k in look:
		m.set_shader_parameter(k, look[k])
	top.material_override = m
	top.position = pos
	top.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(top)
	return top


## Steam over something hot: soft puffs that rise from a box (its middle, its half size), grow and fade.
static func steam(parent: Node3D, pos: Vector3, ext: Vector3, amount: int, big: float, strong := 0.3, life := 3.0, rise := 0.28) -> void:
	var ps := CPUParticles3D.new()
	var q := QuadMesh.new()
	q.size = Vector2(big, big)
	ps.mesh = q
	var m := AnimeProps._mat(STEAM)
	m.set_shader_parameter("amount", strong)
	ps.material_override = m
	ps.amount = amount
	ps.lifetime = life
	ps.preprocess = life
	ps.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	ps.emission_box_extents = ext
	ps.direction = Vector3.UP
	ps.spread = 18.0
	ps.gravity = Vector3.ZERO
	ps.initial_velocity_min = rise * 0.6
	ps.initial_velocity_max = rise
	ps.scale_amount_min = 0.7
	ps.scale_amount_max = 1.2
	var grow := Curve.new()
	grow.add_point(Vector2(0, 0.45))
	grow.add_point(Vector2(1, 1.0))
	ps.scale_amount_curve = grow
	var fade := Gradient.new()
	fade.offsets = PackedFloat32Array([0.0, 0.25, 0.6, 1.0])
	fade.colors = PackedColorArray([Color(1, 1, 1, 0), Color(1, 1, 1, 1), Color(1, 1, 1, 0.7), Color(1, 1, 1, 0)])
	ps.color_ramp = fade
	ps.position = pos
	ps.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(ps)


## A basin: "pos" the middle of its surface, "size" of it, "from" the mouth of the pipe (the jet leaves it towards +z).
static func basin(parent: Node3D, pos: Vector3, size: Vector2, from: Vector3) -> void:
	var land := jet(parent, from, pos.y)
	surface(parent, pos, size, {"hit": Vector2(land.x - pos.x, land.z - pos.z)})


## A jet that leaves a pipe or a trough ("wide": half its width) towards +z; gives back where it falls in.
static func jet(parent: Node3D, from: Vector3, level: float, thick := 0.026, wide := 0.0) -> Vector3:
	var fall := from.y - level
	var t1 := sqrt(2.0 * fall / 9.8)
	var land := Vector3(from.x, level, from.z + 0.45 * t1)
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
			st.set_uv(Vector2(float(j) / sides * (1.0 + roundf(wide * 14.0)), k))
			st.add_vertex(c + nn * thick * lerpf(1.0, 0.65, k) + Vector3.RIGHT * cos(a) * wide * lerpf(1.0, 0.85, k))
	for i in rows:
		for j in sides:
			var q := i * (sides + 1) + j
			for v in [q, q + 1, q + sides + 1, q + 1, q + sides + 2, q + sides + 1]:
				st.add_index(v)
	var tube := MeshInstance3D.new()
	tube.mesh = st.commit()
	tube.material_override = AnimeProps._mat(JET)
	tube.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(tube)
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
	ps.amount = 16 + int(wide * 160.0)
	if wide > 0.0:
		ps.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
		ps.emission_box_extents = Vector3(wide, 0, 0.03)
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
	return land
