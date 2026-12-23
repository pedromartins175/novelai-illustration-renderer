class_name AnimeProps
extends RefCounted
## The game's own props (modelled in Blender by script, tools/props): flat colours kept in the vertices, lit in two
## tones like a drawing, with a dark line round them. props/<name>.glb holds the mesh and, for most, its "Outline".

const TOON := "shader_type spatial;
render_mode cull_disabled, specular_disabled;
uniform float glow = 0.2;
uniform float sway = 0.0;
uniform vec3 tint = vec3(1.0); // (as written, not linear) for the parts marked for it
varying vec3 vn;
void vertex() {
	if (sway > 0.0) {
		vec3 w = (MODEL_MATRIX * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
		float k = max(VERTEX.y - 0.4, 0.0) * sway;
		VERTEX.x += sin(TIME * 1.3 + w.x + VERTEX.y * 1.7) * k;
		VERTEX.z += cos(TIME * 1.1 + w.z + VERTEX.x * 2.1) * k;
	}
	vn = normalize(MODELVIEW_NORMAL_MATRIX * NORMAL);
}
uniform float near = 0.0; // closer to the camera than this it is not drawn
void fragment() {
	if (near > 0.0 && -VERTEX.z < near) { discard; }
	vec3 c = pow(COLOR.rgb, vec3(2.2));
	NORMAL = normalize(vn);
	ROUGHNESS = 1.0;
	if (abs(COLOR.a - 0.5) < 0.4) {
		c *= pow(tint, vec3(2.2));
	}
	if (COLOR.a < 0.5) {
		ALBEDO = c * 0.45;
		EMISSION = c * mix(0.45, 1.7, glow);
	} else {
		ALBEDO = c;
	}
}
void light() {
	float lit = smoothstep(0.02, 0.12, dot(NORMAL, LIGHT));
	if (LIGHT_IS_DIRECTIONAL) {
		lit *= smoothstep(0.25, 0.6, ATTENUATION);
		DIFFUSE_LIGHT += LIGHT_COLOR / PI * mix(vec3(0.10, 0.13, 0.22), vec3(0.64), lit);
	} else {
		DIFFUSE_LIGHT += LIGHT_COLOR / PI * ATTENUATION * mix(0.15, 0.8, lit);
	}
}
"
const LINE := "shader_type spatial;
render_mode cull_front, unshaded, shadows_disabled;
uniform float width = 1.0;
void vertex() {
	float d = length((MODELVIEW_MATRIX * vec4(VERTEX, 1.0)).xyz);
	VERTEX += NORMAL * clamp(d * 0.0016, 0.004, 0.022) * width;
}
uniform float near = 0.0; // closer to the camera than this it is not drawn
void fragment() {
	if (near > 0.0 && -VERTEX.z < near) { discard; }
	ALBEDO = vec3(0.022, 0.02, 0.05);
}
"

static var taken: Array = []   # what stands where: [node, its box] (the people of the town walk round it)
static var _meshes := {}       # name → [mesh, outline mesh or null]
static var _toon: ShaderMaterial
static var _leaf: ShaderMaterial
static var _line: ShaderMaterial
static var _tinted := {}       # colour → material
static var _glow := 1.0
static var views: Array = []   # the panes of windows (Interiors): they show the hour too


static func _mat(code: String) -> ShaderMaterial:
	var s := Shader.new()
	s.code = code
	var m := ShaderMaterial.new()
	m.shader = s
	return m


static func _ready_mats() -> void:
	if _toon == null:
		_toon = _mat(TOON)
		_leaf = _mat(TOON)
		_leaf.set_shader_parameter("sway", 0.012)
		_line = _mat(LINE)


## [mesh, outline] of a prop; [] if there is none of that name.
static func meshes(name: String) -> Array:
	if not _meshes.has(name):
		_meshes[name] = []
		var path := "res://props/%s.glb" % name
		if ResourceLoader.exists(path):
			var root := (load(path) as PackedScene).instantiate()
			var body: Mesh = null
			var line: Mesh = null
			for n in root.find_children("*", "MeshInstance3D", true, false):
				if str(n.name).begins_with("Outline"):
					line = (n as MeshInstance3D).mesh
				else:
					body = (n as MeshInstance3D).mesh
			root.free()
			if body != null:
				_meshes[name] = [body, line]
	return _meshes[name]


static func material(name: String, tint := Color.WHITE) -> ShaderMaterial:
	_ready_mats()
	if tint != Color.WHITE:
		var key := tint.to_html(false)
		if not _tinted.has(key):
			var m := _toon.duplicate() as ShaderMaterial
			m.set_shader_parameter("tint", Vector3(tint.r, tint.g, tint.b))
			_tinted[key] = m
		return _tinted[key]
	return _leaf if name.begins_with("tree") or name.begins_with("shrub") else _toon


static func line_material() -> ShaderMaterial:
	_ready_mats()
	return _line


## The same for things that would fill the picture when the camera backs into them (the awnings).
static func _near(m: ShaderMaterial, key: String) -> ShaderMaterial:
	key += "|near"
	if not _tinted.has(key):
		_tinted[key] = m.duplicate()
		(_tinted[key] as ShaderMaterial).set_shader_parameter("near", 2.4)
	return _tinted[key]


## Puts one into the scene, standing on "pos". Null when there is none (the plain shapes are drawn then).
static func place(parent: Node3D, name: String, pos: Vector3, rot := 0.0, scl := Vector3.ONE, tint := Color.WHITE) -> Node3D:
	var m := meshes(name)
	if m.is_empty():
		return null
	var h := Node3D.new()
	h.transform = Transform3D(Basis(Vector3.UP, rot).scaled_local(scl), pos)
	parent.add_child(h)
	taken.append([h, _foot(name, m[0])])
	for i in 2:
		if m[i] == null:
			continue
		var mi := MeshInstance3D.new()
		mi.mesh = m[i]
		mi.material_override = material(name, tint) if i == 0 else line_material()
		if i == 1:
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			mi.visibility_range_end = 45.0
		h.add_child(mi)
	return h


## The room a thing takes up; of what stands on a pole or a trunk only that.
static func _foot(name: String, mesh: Mesh) -> AABB:
	var b := mesh.get_aabb()
	if name.begins_with("tree") or name in ["lamp", "park_lamp", "utility_pole"]:
		return AABB(Vector3(-0.25, b.position.y, -0.25), Vector3(0.5, b.size.y, 0.5))
	return b


## Many of one kind.
static func many(parent: Node3D, name: String, at: Array[Transform3D], tint := Color.WHITE) -> bool:
	var m := meshes(name)
	if m.is_empty():
		return false
	for i in 2:
		if m[i] == null:
			continue
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = m[i]
		mm.instance_count = at.size()
		for k in at.size():
			mm.set_instance_transform(k, at[k])
		var mi := MultiMeshInstance3D.new()
		mi.multimesh = mm
		if i == 0:
			for k in at:
				taken.append([mi, (k as Transform3D) * _foot(name, m[0])])
		mi.set_meta("at", at) # (where they stand, for tools/props/audit.gd)
		mi.material_override = material(name, tint) if i == 0 else line_material()
		if name.begins_with("awning"):
			mi.material_override = _near(mi.material_override, tint.to_html(false) if i == 0 else "line")
		if i == 1:
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		parent.add_child(mi)
	return true


## How much the lit parts shine (1 at night, little by day).
static func set_glow(glow: float) -> void:
	_ready_mats()
	_glow = clampf(glow, 0.0, 1.0)
	for m in [_toon] + _tinted.values():
		(m as ShaderMaterial).set_shader_parameter("glow", _glow)
	for m in views:
		(m as ShaderMaterial).set_shader_parameter("glow", _glow)
