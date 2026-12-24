class_name FightView
extends Node
## What there is to see of a fight besides the two of them: the flash at a fist (white, a thin star) or a foot (red, a
## jagged burst in a ring) before a blow, a spark where one lands, the picture going dark at its edges when she is short
## of breath, and the few words by the dummy. No bars, no numbers.

const VIGNETTE := "shader_type canvas_item;
uniform float k = 0.0;
void fragment() {
	vec2 q = (UV - 0.5) * vec2(1.75, 1.6);
	float r = length(q);
	COLOR = vec4(0.03, 0.0, 0.03, smoothstep(1.05 - 0.78 * k, 1.35 - 0.40 * k, r) * min(1.0, k * 1.6) * 0.95);
}
"
var f: Fights
var dark: ColorRect
var words: Label
var keys: Label
var _k := 0.0
var _beat := 0.0
var edges: Control   # a blow that comes from outside the picture: a mark at its edge
var _flashes := {}   # id → {node, red, foe, t}
var _sparks: Array = []
var _meshes := {}


func setup(fights: Fights, root: Control) -> void:
	f = fights
	dark = ColorRect.new()
	dark.set_anchors_preset(Control.PRESET_FULL_RECT)
	dark.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var sh := Shader.new()
	sh.code = VIGNETTE
	var m := ShaderMaterial.new()
	m.shader = sh
	dark.material = m
	dark.visible = false
	root.add_child(dark)
	root.move_child(dark, 0) # (behind everything written)
	edges = Control.new()
	edges.mouse_filter = Control.MOUSE_FILTER_IGNORE
	edges.set_anchors_preset(Control.PRESET_FULL_RECT)
	edges.draw.connect(_edges)
	root.add_child(edges)
	words = Label.new()
	words.add_theme_font_size_override("font_size", 24)
	words.add_theme_stylebox_override("normal", f.g._panel(Color(0.05, 0.07, 0.11, 0.86)))
	words.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	words.mouse_filter = Control.MOUSE_FILTER_IGNORE
	words.visible = false
	root.add_child(words)
	keys = Label.new()
	keys.add_theme_font_size_override("font_size", 14)
	keys.add_theme_stylebox_override("normal", f.g._panel(Color(0.05, 0.07, 0.11, 0.6)))
	keys.mouse_filter = Control.MOUSE_FILTER_IGNORE
	keys.text = "Left click  punch  ·  hold it  kick  ·  Right button  guard  ·  Space + W A S D  dodge  ·  Shift + Space  jump"
	keys.visible = false
	root.add_child(keys)


## A flat star: so many points, how deep they are cut.
func _star(points: int, inner: float, thin := 1.0) -> ArrayMesh:
	var key := "%d|%s|%s" % [points, inner, thin]
	if not _meshes.has(key):
		var st := SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		var n := points * 2
		for i in n:
			for j: int in [-1, i, i + 1]:
				if j < 0:
					st.add_vertex(Vector3.ZERO)
				else:
					var a := PI / 2.0 - TAU * j / n
					var r := 1.0 if j % 2 == 0 else inner
					if j % 4 == 2 and thin != 1.0:
						r = thin
					st.add_vertex(Vector3(cos(a) * r, sin(a) * r, 0))
		_meshes[key] = st.commit()
	return _meshes[key]


func _mat(c: Color, energy: float, order: int) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_color = Color(c.r * energy, c.g * energy, c.b * energy, c.a)
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	m.billboard_keep_scale = true
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	m.no_depth_test = true
	m.disable_fog = true
	m.render_priority = order
	return m


func _bit(parent: Node3D, mesh: Mesh, c: Color, energy: float, size: float, order: int) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = _mat(c, energy, order)
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.scale = Vector3.ONE * size
	parent.add_child(mi)
	return mi


## A blow is coming: from which fist, or which foot.
func flash(foe: Dictionary, red: bool) -> void:
	unflash(foe)
	var n := Node3D.new()
	if red:
		_bit(n, _star(9, 0.55), Color(0.25, 0.0, 0.02, 0.85), 1.0, 0.46, 3)
		_bit(n, _star(9, 0.5), Color(1.0, 0.10, 0.06), 1.8, 0.38, 4)
		_bit(n, _star(9, 0.6), Color(1.0, 0.75, 0.5), 1.4, 0.15, 5)
	else:
		_bit(n, _star(4, 0.13, 0.55), Color(0.05, 0.07, 0.2, 0.7), 1.0, 0.64, 3)
		_bit(n, _star(4, 0.10, 0.55), Color(1.0, 1.0, 1.0), 2.0, 0.55, 4)
	f.g.people_root.add_child(n)
	_flashes[str(foe.id)] = {"node": n, "red": red, "foe": foe, "t": 0.0}
	_place(_flashes[str(foe.id)], 0.0)


func unflash(foe: Dictionary) -> void:
	var q: Variant = _flashes.get(str(foe.id))
	if q != null:
		if is_instance_valid(q.node): (q.node as Node3D).queue_free()
		_flashes.erase(str(foe.id))


func _place(q: Dictionary, dt: float) -> void:
	q.t += dt
	var foe: Dictionary = q.foe
	var at: Vector3 = foe.p + Vector3(0, 0.4 if q.red and foe.blow != "Fight_Charge" else 1.4, 0)
	if foe.type == "dummy":
		at = (f._arms["low" if q.red else "high"] as Node3D).global_transform * Vector3(0, 0, 0.95)
	elif foe.blow != "Fight_Charge" and f.g.people.has(foe.id) and f.g.people[foe.id].fig:
		var fig: Figure = f.g.people[foe.id].fig
		at = fig.tip(fig.blow_tip(foe.blow))
	(q.node as Node3D).global_position = at
	# (there at once, large; it draws together until the blow lands)
	var k := clampf(float(q.t) / maxf(0.1, minf(foe.warn, 0.7)), 0.0, 1.0)
	var s := lerpf(1.3, 0.85, smoothstep(0.0, 0.35, k))
	if q.red:
		s *= 1.0 + 0.16 * sin(q.t * 38.0)
	(q.node as Node3D).scale = Vector3.ONE * s * _far(at)


## (it stays large enough to be seen when the camera stands far off)
func _far(at: Vector3) -> float:
	return clampf(f.g.cam.global_position.distance_to(at) / 7.0, 0.55, 1.8)


## Where something lands: "hit" hers, "hurt" on her, "block", "parry".
func spark(at: Vector3, what: String) -> void:
	var n := Node3D.new()
	match what:
		"hit": _bit(n, _star(6, 0.24, 0.55), Color(1.0, 0.86, 0.45, 0.95), 1.6, 0.25, 5)
		"hurt": _bit(n, _star(6, 0.30, 0.6), Color(1.0, 0.45, 0.35, 0.95), 1.5, 0.27, 5)
		"block": _bit(n, _star(8, 0.42, 0.7), Color(0.8, 0.88, 1.0, 0.9), 1.2, 0.2, 5)
		"parry":
			_bit(n, _star(12, 0.35, 0.55), Color(0.55, 0.85, 1.0), 1.8, 0.34, 5)
			_bit(n, _star(4, 0.12), Color(1, 1, 1), 2.0, 0.5, 6)
	f.g.people_root.add_child(n)
	n.global_position = at
	n.scale = Vector3.ONE * 0.5
	_sparks.append([n, 0.0, 0.24 if what == "parry" else 0.12])


## Someone strikes whom she cannot see: from which side, and white or red.
func _edges() -> void:
	var cam: Camera3D = f.g.cam
	var vs: Vector2 = f.g.get_viewport().get_visible_rect().size
	for id in _flashes:
		var q: Dictionary = _flashes[id]
		if not is_instance_valid(q.node): continue
		var at: Vector3 = q.foe.p + Vector3(0, 1.0, 0)
		var sp := cam.unproject_position(at)
		var behind := cam.is_position_behind(at)
		if not behind and Rect2(Vector2(20, 20), vs - Vector2(40, 40)).has_point(sp): continue
		var to: Vector3 = cam.global_transform.basis.inverse() * (at - cam.global_position)
		var d := Vector2(to.x, 1.2 if behind else -to.y).normalized()
		var k := minf((vs.x / 2.0 - 46.0) / maxf(0.001, absf(d.x)), (vs.y / 2.0 - 46.0) / maxf(0.001, absf(d.y)))
		var c := vs / 2.0 + d * k
		var pts := PackedVector2Array()
		for p: Vector2 in ([Vector2(26, 0), Vector2(-14, -20), Vector2(-4, 0), Vector2(-14, 20)] if not q.red else [Vector2(28, 0), Vector2(6, -9), Vector2(4, -26), Vector2(-8, -10), Vector2(-20, 0), Vector2(-8, 10), Vector2(4, 26), Vector2(6, 9)]):
			pts.append(c + p.rotated(d.angle()))
		edges.draw_colored_polygon(pts, Color(1.0, 0.16, 0.10, 0.95) if q.red else Color(1, 1, 1, 0.95))
		edges.draw_polyline(pts + PackedVector2Array([pts[0]]), Color(0, 0, 0, 0.7), 2.0, true)


func tick(dt: float) -> void:
	edges.visible = not _flashes.is_empty()
	if edges.visible: edges.queue_redraw()
	for id in _flashes.keys():
		var q: Dictionary = _flashes[id]
		if not is_instance_valid(q.node) or not f.foes.any(func(x): return x.id == id and x.st == "blow" and not x.landed):
			unflash({"id": id})
		else:
			_place(q, dt * f._pace())
	for i in range(_sparks.size() - 1, -1, -1):
		var s: Array = _sparks[i]
		s[1] += dt
		if not is_instance_valid(s[0]) or s[1] >= s[2]:
			if is_instance_valid(s[0]): (s[0] as Node3D).queue_free()
			_sparks.remove_at(i)
			continue
		var k: float = s[1] / s[2]
		(s[0] as Node3D).scale = Vector3.ONE * (0.55 + 0.75 * sqrt(k)) * (1.0 - k * k * 0.9)
	# short of breath: dark at the edges, in time with the heart
	var low := 1.0 - f.breath / Fights.BREATH
	var want := 0.0 if low < 0.05 else 0.18 + low * 0.82
	_k = lerpf(_k, want, minf(1.0, dt * 3.0))
	_beat += dt * (1.0 + low)
	dark.visible = _k > 0.02
	if dark.visible:
		(dark.material as ShaderMaterial).set_shader_parameter("k", _k * (1.0 + 0.10 * low * pow(maxf(0.0, sin(_beat * 5.0)), 6.0)))
	var near := f.engaged()
	var t := f.teaching()
	var vs: Vector2 = f.g.get_viewport().get_visible_rect().size
	var w := vs.x - (574.0 if f.g.story_panel.visible else 0.0)
	words.visible = t != ""
	if t != "":
		if words.text != t:
			words.text = t
			words.reset_size()
		words.position = Vector2(w / 2.0 - words.size.x / 2.0, vs.y - 178.0)
	if keys.visible != near:
		keys.visible = near
		(f.g.hud.help as Label).visible = not near
	if near:
		keys.reset_size()
		keys.position = Vector2(12, vs.y - 12 - keys.size.y)
