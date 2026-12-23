class_name Town
extends Node3D
## Builds the town of the story from what the map sends: every place of the map is a house with its name on a sign,
## the streets and trees are where the map has them, and in a city the streets are lined with houses of their own.
## Positions come in % of the map; one % is K metres wide and KZ metres deep.

const K := 1.5
const KZ := 1.25
const SIZE_H := {"s": 6.5, "m": 8.5, "l": 11.0, "xl": 14.0}
const NEON: Array[Color] = [Color("ff3d8b"), Color("27e0ff"), Color("ffb32b"), Color("b56bff"), Color("3dff9e"), Color("ff5a3d"), Color("5a8bff")]
const URBAN_WALLS: Array[Color] = [Color("b9a48c"), Color("a86f5c"), Color("7f95a0"), Color("b88a72"), Color("8c86a6"), Color("a9a59a"), Color("86a08c")]
const WALL_COLOR := {"stone": Color("8b8d94"), "brick": Color("93543f"), "wood": Color("7a5636"), "plaster": Color("d9cfba")}
const WALL_KIND := {"concrete": 0, "brick": 1, "plaster": 2, "wood": 3, "stone": 4, "adobe": 5}
const ROAD_KIND := {"asphalt": 0, "cobble": 1, "rubble": 1, "paving": 2, "dirt": 3, "sand": 4, "gravel": 5, "boardwalk": 6, "snow": 7, "neon": 8}
const TREES := {
	"oak": {"th": 2.4, "tr": 0.22, "crown": "ball", "cr": 1.9, "cy": 3.6, "c": Color("3f7d32")}, "street": {"th": 2.8, "tr": 0.13, "crown": "ball", "cr": 1.25, "cy": 3.6, "c": Color("3a6f3a")},
	"planter": {"th": 1.1, "tr": 0.09, "crown": "ball", "cr": 0.75, "cy": 1.6, "c": Color("4a8a44")}, "sakura": {"th": 2.3, "tr": 0.2, "crown": "ball", "cr": 1.8, "cy": 3.4, "c": Color("f2a7c3")},
	"pine": {"th": 1.6, "tr": 0.2, "crown": "cone", "cr": 1.5, "ch": 4.6, "cy": 3.7, "c": Color("25552f")}, "snowpine": {"th": 1.6, "tr": 0.2, "crown": "cone", "cr": 1.5, "ch": 4.6, "cy": 3.7, "c": Color("dfe9ee")},
	"palm": {"th": 4.6, "tr": 0.15, "crown": "cone", "cr": 2.3, "ch": 0.9, "cy": 4.9, "c": Color("3f8a3a")}, "cactus": {"th": 2.1, "tr": 0.3, "tc": Color("4f8f4a")}, "dead": {"th": 3.0, "tr": 0.16, "tc": Color("3a3230")}}

var world: Dictionary = {}
var th: Dictionary = {}
var urban := false
var sunk := false              # the roads lie a step lower than the pavement (the game's own town)
var boxes: Array = []          # what stands: {x1, x2, z1, z2, h, tile}
var doors := {}                # tile id → where its door is
var glow_mats: Array = []      # the walls: their windows shine by "glow"
var emit_mats: Array = []      # things that shine: [material, energy at night]
var lights: Array = []         # lamps and signs: [light, energy at night]
var ground_mat: ShaderMaterial
var portal_ring: MeshInstance3D
var _mats := {}
var _facade: Shader = preload("res://facade.gdshader")
var _ground: Shader = preload("res://ground.gdshader")
var _surface: Shader = preload("res://surface.gdshader")
var _sign_code: Shader = preload("res://sign.gdshader")
var _rng := RandomNumberGenerator.new()
var _font: Font


static func wx(x: float) -> float:
	return x * K


static func wz(y: float) -> float:
	return y * KZ


func _seeded(text: String) -> RandomNumberGenerator:
	var r := RandomNumberGenerator.new()
	r.seed = hash(text)
	return r


func _std(color: Color, rough := 0.9, metal := 0.0) -> StandardMaterial3D:
	var key := "%s|%.2f|%.2f" % [color.to_html(), rough, metal]
	if not _mats.has(key):
		var m := StandardMaterial3D.new()
		m.albedo_color = color
		m.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON # (two tones of light, like everything here)
		m.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
		m.roughness = 0.75
		m.metallic_specular = 0.0
		_mats[key] = m
	return _mats[key]


func _emit(color: Color, energy: float) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = color.darkened(0.6)
	m.emission_enabled = true
	m.emission = color
	m.emission_energy_multiplier = energy
	emit_mats.append([m, energy])
	return m


func _mesh(parent: Node3D, mesh: Mesh, mat: Material, pos: Vector3, scl := Vector3.ONE) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = mat
	mi.position = pos
	mi.scale = scl
	parent.add_child(mi)
	return mi


# (house: which of the blocks on its roof stands elsewhere than the dice say, and where)
const ASIDE := {"bakery": [1, 82.3, 75.9], "tailor": [1, 62.7, 60.9]}


func _box(parent: Node3D, size: Vector3, pos: Vector3, mat: Material) -> MeshInstance3D:
	return _mesh(parent, _unit_box, mat, pos, size)


func _light(parent: Node3D, pos: Vector3, color: Color, energy: float, reach: float) -> OmniLight3D:
	var l := OmniLight3D.new()
	l.position = pos
	l.light_color = color
	l.light_energy = energy
	l.omni_range = reach
	l.omni_attenuation = 1.3
	l.light_specular = 1.0
	l.shadow_enabled = false
	parent.add_child(l)
	lights.append([l, energy])
	return l


func _solid(x1: float, x2: float, z1: float, z2: float, h: float, tile := "") -> void:
	var body := StaticBody3D.new()
	var shape := CollisionShape3D.new()
	var bs := BoxShape3D.new()
	bs.size = Vector3(x2 - x1, h, z2 - z1)
	shape.shape = bs
	body.position = Vector3((x1 + x2) / 2.0, h / 2.0, (z1 + z2) / 2.0)
	body.add_child(shape)
	body.collision_layer = 17 # (1: solid; 16: something big, which the camera does not pass through either)
	if tile != "":
		body.set_meta("tile", tile)
	add_child(body)
	boxes.append({"x1": x1, "x2": x2, "z1": z1, "z2": z2, "h": h, "tile": tile})


var _unit_box := BoxMesh.new()
var _unit_cyl := CylinderMesh.new()
var _unit_sphere := SphereMesh.new()


func _ready() -> void:
	_unit_cyl.top_radius = 1.0
	_unit_cyl.bottom_radius = 1.0
	_unit_cyl.height = 1.0
	_unit_cyl.radial_segments = 12
	_unit_sphere.radius = 1.0
	_unit_sphere.height = 2.0
	_unit_sphere.radial_segments = 16
	_unit_sphere.rings = 8
	_font = Kit.FONT


## Four walls (no floor, no lid). UV in metres; COLOR.r marks the side that faces the street (0 south, 1 east, 2 north, 3 west).
func _walls(w: float, d: float, h: float, front := 0) -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var corners := [Vector3(-w / 2, 0, d / 2), Vector3(w / 2, 0, d / 2), Vector3(w / 2, 0, -d / 2), Vector3(-w / 2, 0, -d / 2)]
	var normals := [Vector3(0, 0, 1), Vector3(1, 0, 0), Vector3(0, 0, -1), Vector3(-1, 0, 0)]
	for i in 4:
		var a: Vector3 = corners[i]
		var b: Vector3 = corners[(i + 1) % 4]
		var ln := a.distance_to(b)
		var up := Vector3(0, h, 0)
		var col := Color(1.0 if i == front else 0.0, 0, 0)
		var pts := [[a, Vector2(0, 0)], [a + up, Vector2(0, h)], [b + up, Vector2(ln, h)], [a, Vector2(0, 0)], [b + up, Vector2(ln, h)], [b, Vector2(ln, 0)]]
		for p in pts:
			st.set_normal(normals[i])
			st.set_color(col)
			st.set_uv(p[1])
			st.add_vertex(p[0])
	st.generate_tangents()
	return st.commit()


func _wall_mat(wall: Color, kind: int, h: float, base_h: float, lit: float, shop: Color, trim: Color, beams := false, floor_h := 3.1) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = _facade
	m.set_shader_parameter("wall", wall)
	m.set_shader_parameter("trim", trim)
	m.set_shader_parameter("shop", shop)
	m.set_shader_parameter("kind", kind)
	m.set_shader_parameter("lit", lit)
	m.set_shader_parameter("seed", _rng.randf() * 50.0)
	m.set_shader_parameter("height", h)
	m.set_shader_parameter("base_h", base_h)
	m.set_shader_parameter("floor_h", floor_h)
	m.set_shader_parameter("beams", 1.0 if beams else 0.0)
	m.set_shader_parameter("snow", 1.0 if th.get("snowy", false) else 0.0)
	glow_mats.append(m)
	return m


## The drawn surfaces (surface.gdshader): what each is called, and its own colour, which "tint" is laid over.
const DRAWN := {"plaster_a": [0, "e8dcc6"], "concrete_a": [1, "b9b7b4"], "concrete_b": [1, "a5a4a6"], "brick_a": [2, "b0664e"], "brick_b": [2, "a3786a"], "wood_a": [3, "cfab84"], "wood_b": [3, "b8947a"],
	"boards": [4, "c4a58a"], "pave_a": [5, "cdbfae"], "stone_a": [6, "a3a1a6"], "stone_b": [6, "9b9a94"], "roof_a": [7, "c0694a"], "roof_b": [7, "7f8ca6"], "asphalt_a": [8, "5c6278"],
	"gravel_a": [9, "b5aea4"], "sand_a": [10, "e2d2b0"], "bark_a": [11, "8d6a50"], "grass_a": [12, "7fb05a"]}
var _drawn := {}


## A drawn surface for anything, laid over it by where it stands.
func _photo(base: String, tint: Color, turn := false) -> ShaderMaterial:
	var key := "%s|%s|%s" % [base, tint.to_html(), turn]
	if not _drawn.has(key):
		var d: Array = DRAWN.get(base, [0, "cccccc"])
		var m := ShaderMaterial.new()
		m.shader = _surface
		if base.begins_with("roof"): # (a roof is a sheet: seen from below too)
			m.shader = Shader.new()
			m.shader.code = _surface.code.replace("cull_back", "cull_disabled")
		m.set_shader_parameter("kind", int(d[0]))
		var c := Color(str(d[1])).srgb_to_linear()
		var t := tint.srgb_to_linear()
		m.set_shader_parameter("col", Color(minf(c.r * t.r, 1.0), minf(c.g * t.g, 1.0), minf(c.b * t.b, 1.0)).linear_to_srgb())
		m.set_shader_parameter("turn", 1.0 if turn else 0.0)
		_drawn[key] = m
	return _drawn[key]


func _gable(w: float, d: float, rise: float, over: float) -> ArrayMesh:
	var x := w / 2 + over
	var z := d / 2 + over
	var y0 := -over * (rise / (d / 2))
	var p := [Vector3(-x, y0, z), Vector3(x, y0, z), Vector3(x, rise, 0), Vector3(-x, rise, 0), Vector3(-x, y0, -z), Vector3(x, y0, -z)]
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for t in [[0, 3, 2], [0, 2, 1], [5, 2, 3], [5, 3, 4], [4, 3, 0], [1, 2, 5]]:
		var n: Vector3 = (p[t[2]] - p[t[0]]).cross(p[t[1]] - p[t[0]]).normalized()
		for i in t:
			st.set_normal(n)
			st.add_vertex(p[i])
	return st.commit()


## The name of a place: neon in a city, a painted board elsewhere.
func _sign(parent: Node3D, text: String, color: Color, max_w: float, pos: Vector3, neon: bool, hgt := 1.0, art := "", icon := "") -> void:
	var holder := Node3D.new()
	holder.position = pos
	parent.add_child(holder)
	if art != "" and _picture(holder, art, max_w):
		_light(holder, Vector3(0, -0.6, 1.6), color, 1.6 if neon else 0.9, 9.0)
		return
	var label := Label3D.new()
	label.text = text
	label.font = _font
	label.font_size = 96
	var px := hgt * 0.62 / 96.0
	var tw := _font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, 96).x * px
	if tw > max_w - 0.8:
		px *= (max_w - 0.8) / tw
		tw = max_w - 0.8
	label.pixel_size = px
	label.shaded = false
	label.double_sided = false
	label.modulate = color.lerp(Color.WHITE, 0.72) if neon else Color("f6e7c4")
	label.outline_modulate = color.darkened(0.25) if neon else Color("2a1c10")
	label.outline_size = 14 if neon else 8
	label.position = Vector3(0, 0, 0.09)
	label.set_meta("neon", neon)
	holder.add_child(label)
	var bw := tw + 1.0
	if icon == "house":
		var pic := Node3D.new()
		pic.position = Vector3(-bw / 2 - 0.25, 0, 0.1)
		holder.add_child(pic)
		_picture(pic, "icon_home", 1.1)
	_box(holder, Vector3(bw, hgt, 0.14), Vector3.ZERO, _std(Color("07080c") if neon else Color("5b3d22"), 0.6))
	if neon:
		var tube := _emit(color, 3.2)
		for s in [-1.0, 1.0]:
			_box(holder, Vector3(bw + 0.1, 0.06, 0.06), Vector3(0, s * (hgt / 2 + 0.02), 0.08), tube)
			_box(holder, Vector3(0.06, hgt + 0.1, 0.06), Vector3(s * (bw / 2 + 0.02), 0, 0.08), tube)
		_light(holder, Vector3(0, -0.6, 1.6), color, 1.6, 9.0)
	else:
		_box(holder, Vector3(bw + 0.16, hgt + 0.16, 0.08), Vector3(0, 0, -0.04), _std(Color("2a1c10"), 0.8))


## A sign that is a drawing (signs/<name>.png, 160 dots a metre; made by tools/signs): the picture in front, its own
## outline in the dark a few times behind it, which gives the board its thickness. False when there is none.
func _picture(parent: Node3D, art: String, max_w: float, both := false, max_h := 99.0) -> bool:
	var path := "res://signs/%s.png" % art
	if not ResourceLoader.exists(path):
		return false
	var tex: Texture2D = load(path)
	var s := Vector2(tex.get_width(), tex.get_height()) / 160.0
	s *= minf(1.0, minf(max_w / s.x, max_h / s.y))
	var q := QuadMesh.new()
	q.size = s
	for i in 5:
		for side in ([0, 1] if both else [0]):
			var m := ShaderMaterial.new()
			m.shader = _sign_code
			m.set_shader_parameter("art", tex)
			m.set_shader_parameter("back", 0.0 if i == 4 else 1.0)
			var z := 0.02 + i * 0.022 + (0.004 if i == 4 else 0.0)
			var mi := _mesh(parent, q, m, Vector3(0, 0, -z if side == 1 else z))
			mi.rotation.y = PI if side == 1 else 0.0
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			if i == 4:
				glow_mats.append(m)
	return true


## An awning over a shop front: cloth in a bright shade of the shop's colour, pulled out of its case on two arms.
## It is made of lengths of about a metre, so it fits any house. "pos": the middle of its case, on the wall.
func _awning(parent: Node3D, w: float, pos: Vector3, tc: Color) -> void:
	var col := Color.from_hsv(tc.h, clampf(tc.s * 1.1, 0.58, 0.82), clampf(tc.v * 1.1, 0.86, 0.96))
	var h := Node3D.new()
	h.position = pos
	parent.add_child(h)
	var n := maxi(1, int(round(w)))
	var cloth: Array[Transform3D] = []
	for i in n:
		cloth.append(Transform3D(Basis.from_scale(Vector3(w / n, 1, 1)), Vector3(-w / 2 + w / n * (i + 0.5), 0, 0)))
	if not AnimeProps.many(h, "awning_mid", cloth, col):
		_box(h, Vector3(w, 0.07, 1.4), Vector3(0, -0.27, 0.6), _std(col, 0.8)).rotation.x = 0.3
		return
	var arms: Array[Transform3D] = []
	for x in ([-w / 2, 0.0, w / 2] if w > 6.5 else [-w / 2, w / 2]):
		arms.append(Transform3D(Basis(), Vector3(x, 0, 0)))
	AnimeProps.many(h, "awning_end", arms)


func _post(parent: Node3D, t: Dictionary, color: Color, pos: Vector3) -> void:
	var g := Node3D.new()
	g.position = pos
	parent.add_child(g)
	_mesh(g, _unit_cyl, _std(Color("3a2a1c")), Vector3(0, 1.2, 0), Vector3(0.07, 2.4, 0.07))
	_sign(g, _label_of(t), color, 6.0, Vector3(0, 2.6, 0), false, 0.7)


func _label_of(t: Dictionary) -> String:
	var danger: bool = t.get("dz", "") in ["on", "quest"]
	var ic := str(t.get("ic", ""))
	return ("☠ " if danger else "") + (ic + " " if ic != "" else "") + str(t.get("n", "")) + (" ★%d" % int(t.lvl) if int(t.get("lvl", 1)) > 1 else "")


func _style(t: Dictionary, r: RandomNumberGenerator) -> Dictionary:
	var danger: bool = t.get("dz", "") in ["on", "quest"]
	var sign := Color("ff3a2e") if danger else (Color("ffcf4a") if t.get("biz", false) else NEON[absi(hash(str(t.get("id", t.n)))) % NEON.size()])
	var tc := Color(str(t.get("c", "#888888")))
	var look := str(t.get("style", ""))
	if look == "house":
		return {"urban": false, "roof": "eaves", "wall": Color("e6dfd0"), "kind": 2, "lit": 0.55, "sign": sign, "lantern": Color("ffcf8a"), "tall": 1.0, "trim": Color("2b1e15"), "beams": true}
	if look == "sento":
		return {"urban": false, "roof": "eaves", "wall": Color("d9d2c2"), "kind": 2, "lit": 0.5, "sign": sign, "lantern": Color("ffcf8a"), "tall": 1.0, "trim": Color("2b1e15"), "beams": true}
	if look == "bar":
		return {"urban": false, "roof": "eaves", "wall": Color("5a3d28"), "kind": 3, "lit": 0.5, "sign": sign, "lantern": Color("ff4a2e"), "tall": 1.0, "trim": Color("1d130c"), "beams": false}
	if urban:
		var wc: Color = URBAN_WALLS[r.randi() % URBAN_WALLS.size()]
		if th.get("build", "") == "scifi":
			wc = Color("1c2230").lerp(tc, 0.12)
		return {"urban": true, "roof": "flat", "wall": wc, "kind": 1 if r.randf() < 0.35 else 0, "lit": 0.42, "sign": sign, "lantern": sign, "tall": 1.35 if th.get("build", "") == "store" else 1.75, "trim": Color("0c0e13"), "beams": false}
	var wall := str(t.get("wall", "plaster"))
	var st := {"urban": false, "roof": "gable", "wall": WALL_COLOR.get(wall, WALL_COLOR.plaster), "kind": WALL_KIND.get(wall, 2), "lit": 0.6, "sign": sign, "lantern": Color("ffb45a"), "tall": 1.0, "trim": Color("3a2a1e"), "beams": wall == "plaster"}
	match str(th.get("build", "")):
		"japanese":
			st.merge({"wall": Color("e6dfd0"), "kind": 2, "trim": Color("2b1e15"), "lantern": Color("ff6a4a"), "roof": "eaves", "beams": true}, true)
		"adobe":
			st.merge({"wall": Color("c7a574"), "kind": 5, "trim": Color("6b4a2a"), "roof": "flat", "beams": false}, true)
		"stone":
			if wall == "plaster":
				st.merge({"wall": Color("9a9ca3"), "kind": 4, "beams": false}, true)
		"barn":
			st.merge({"wall": Color("8a3a2e"), "kind": 3, "trim": Color("e8e0d0"), "beams": false}, true)
		"ruin":
			st.merge({"wall": Color("8d9299"), "kind": 4, "lit": 0.0, "roof": "ruin", "beams": false}, true)
		"tent", "hut":
			st["roof"] = "tent"
	return st


func _place(t: Dictionary) -> void:
	var r := _seeded(str(t.get("id", t.n)))
	_rng.seed = r.randi()
	var st := _style(t, r)
	var tc := Color(str(t.get("c", "#888888")))
	var foot: Dictionary = t.foot
	var x1 := wx(t.x + t.w * foot.x1)
	var x2 := wx(t.x + t.w * foot.x2)
	var z1 := wz(t.y + t.h * foot.y1)
	var z2 := wz(t.y + t.h * foot.y2)
	var face := int(t.get("face", 0)) # which way its front looks: 0 south, 1 east, 2 north, 3 west
	var w := maxf(3.0, (z2 - z1) if face % 2 == 1 else (x2 - x1))
	var dp := maxf(3.0, (x2 - x1) if face % 2 == 1 else (z2 - z1))
	var cx := (x1 + x2) / 2.0
	var cz := (z1 + z2) / 2.0
	var g := Node3D.new()
	g.name = "Place_" + str(t.get("id", ""))
	g.rotation.y = face * PI / 2.0
	add_child(g)
	var out_dir := Vector3(0, 0, 1).rotated(Vector3.UP, face * PI / 2.0)
	doors[str(t.id)] = Vector3(wx(t.door.x), 0, wz(t.door.y)) if t.has("door") else Vector3(cx, 0, cz) + out_dir * (dp / 2.0 + 1.6)
	var is_urban: bool = st.urban
	var look := str(t.get("style", ""))
	if not t.get("solid", true):
		# an open place (a plaza, a market, a pond, a field): its name on a post, and a few things of its own
		var px := wx(t.x + t.w / 2.0)
		var pz := wz(t.y + t.h * 0.5)
		g.position = Vector3(px, 0, pz)
		_post(g, t, st.sign, Vector3(-t.w * K * 0.32, 0, t.h * KZ * 0.36))
		match str(t.get("kind", "")):
			"plaza":
				_mesh(g, _unit_cyl, _photo("pave_a", Color("e9e6dd")), Vector3(0, 0.02, 0), Vector3(t.w * K * 0.46, 0.05, t.h * KZ * 0.42)) # the paved square
				_mesh(g, _unit_cyl, _std(Color("8d9299"), 0.8), Vector3(0, 0.35, 0), Vector3(1.5, 0.7, 1.5))
				_mesh(g, _unit_cyl, _std(Color("2a5f8a"), 0.05), Vector3(0, 0.66, 0), Vector3(1.35, 0.1, 1.35))
				_mesh(g, _unit_cyl, _std(Color("8d9299"), 0.8), Vector3(0, 0.9, 0), Vector3(0.18, 1.8, 0.18))
			"water":
				_mesh(g, _unit_cyl, _std(Color("1d4f7a"), 0.03, 0.2), Vector3(0, 0.03, 0), Vector3(t.w * K * 0.42, 0.06, t.h * KZ * 0.38))
			"market":
				_box(g, Vector3(t.w * K * 0.8, 0.05, t.h * KZ * 0.6), Vector3(0, 0.02, 0), _std(Color("7a6a52"), 0.9))
				for i in 4:
					var sx: float = (1.0 if i % 2 else -1.0) * t.w * K * 0.22
					var sz: float = (-1.0 if i < 2 else 1.0) * t.h * KZ * 0.16
					var col: Color = [tc, Color("e0564a"), Color("3f9fd8"), Color("f0b23e")][i]
					_box(g, Vector3(2.6, 0.9, 1.3), Vector3(sx, 0.45, sz), _std(Color("6b4a2a")))
					var cloth := _box(g, Vector3(3.0, 0.1, 1.9), Vector3(sx, 2.3, sz), _std(col, 0.8))
					cloth.rotation.x = 0.12
					for ox in [-1.25, 1.25]:
						_mesh(g, _unit_cyl, _std(Color("3a2a1c")), Vector3(sx + ox, 1.15, sz - 0.6), Vector3(0.05, 2.3, 0.05))
			"camp":
				for i in 3:
					var a := i * 2.1 + 0.4
					var tent := _cone(g, [tc, Color("b9a070"), Color("8a9a6a")][i], Vector3(cos(a) * 4.5, 1.3, sin(a) * 3.2), 2.1, 2.6, 4)
					tent.rotation.y = a
				_mesh(g, _unit_sphere, _emit(Color("ff8a2e"), 3.0), Vector3(0, 0.3, 0), Vector3(0.28, 0.36, 0.28))
				_light(g, Vector3(0, 1.0, 0), Color("ff8a2e"), 2.5, 10.0)
			"forest":
				for i in 7:
					var s := 0.9 + r.randf() * 0.6
					var tp := Vector3((r.randf() - 0.5) * t.w * K * 0.8, 0, (r.randf() - 0.5) * t.h * KZ * 0.7)
					_mesh(g, _unit_cyl, _std(Color("4a3422")), tp + Vector3(0, 1.2 * s, 0), Vector3(0.2 * s, 2.4 * s, 0.2 * s))
					_cone(g, Color("25552f"), tp + Vector3(0, 4.2 * s, 0), 1.6 * s, 4.4 * s, 8)
		return
	g.position = Vector3(cx, 0, cz)
	var kind := str(t.get("kind", ""))
	var h: float = float(SIZE_H.get(str(t.get("s", "m")), 8.5)) * float(st.tall) * (2.0 if kind == "tower" else (1.25 if kind == "hall" else 1.0)) + (int(t.get("lvl", 1)) - 1) * 0.5
	if is_urban:
		h = 3.6 + maxf(1.0, roundf((h + r.randi_range(0, 2) * 3.1 - 3.6) / 3.1)) * 3.1 + 0.7
		if t.has("floors"):
			h = 3.6 + float(t.floors) * 3.1 + 0.7
	elif t.has("floors"):
		h = float(t.floors) * 2.9 + 0.6
	if kind == "cave":
		_mesh(g, _unit_sphere, _std(Color("4a4a52"), 1.0), Vector3(0, 1.0, 0), Vector3(w * 0.62, 4.6, dp * 0.9))
		_mesh(g, _unit_sphere, _std(Color("020203"), 1.0), Vector3(0, 1.0, dp * 0.74), Vector3(1.6, 2.0, 0.5))
		_post(g, t, st.sign, Vector3(3.2, 0, dp * 0.9 + 0.8))
		_solid(x1, x2, z1, z2, 4.0, str(t.id))
		return
	if st.roof == "tent":
		var rr := minf(w, dp * 1.6) / 2.0
		var tent := _cone(g, tc, Vector3(0, 2.6, 0), rr * 1.15, 5.2, 4)
		tent.rotation.y = PI / 4
		_box(g, Vector3(1.5, 2.2, 0.1), Vector3(0, 1.1, rr * 0.62), _std(Color("0a0806"))).rotation.x = -0.5
		_mesh(g, _unit_sphere, _emit(st.lantern, 3.0), Vector3(1.4, 1.9, rr * 0.75), Vector3(0.16, 0.22, 0.16))
		_light(g, Vector3(1.4, 1.9, rr * 0.9), st.lantern, 1.6, 7.0)
		_post(g, t, st.sign, Vector3(-rr - 0.6, 0, rr * 0.75))
		_solid(cx - rr * 0.75, cx + rr * 0.75, cz - rr * 0.75, cz + rr * 0.6, 4.0, str(t.id))
		return
	var wall_h := h * 0.5 if st.roof == "ruin" else h
	var base_h := 3.5 if is_urban else 0.0
	var shop_c := Color("f2f6ff") if look in ["konbini", "laundry", "koban", "clinic"] else tc
	var mat := _wall_mat(st.wall, st.kind, wall_h, base_h, 0.15 if look == "closed" else st.lit, shop_c, st.trim, st.beams, 3.1 if is_urban else 2.9)
	if look == "closed":
		mat.set_shader_parameter("shop", Color(0.02, 0.02, 0.025))
	var walls := _mesh(g, _walls(w, dp, wall_h), mat, Vector3.ZERO)
	walls.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_DOUBLE_SIDED
	_relief(g, w, dp, wall_h, base_h, 3.1 if is_urban else 2.9, st, r, tc, (1.0 if face == 1 else -1.0) if t.get("escape", false) else 0.0)
	var roof_c := Color("eef3f7") if th.get("snowy", false) else Color(str(t.get("roof", "#8a4a3a")))
	var label := _label_of(t)
	if is_urban:
		_box(g, Vector3(w + 0.3, 0.35, dp + 0.3), Vector3(0, wall_h + 0.1, 0), _photo("concrete_b", Color("a9b0c4")))
		if look == "konbini": # the three stripes of a convenience store over its windows
			for i in 3:
				_box(g, Vector3(w - 0.3, 0.16, 0.1), Vector3(0, 3.42 - i * 0.2, dp / 2 + 0.3), _emit([Color("2fbf6a"), Color("f4f4f4"), Color("ff7a2e")][i], 1.6))
			_light(g, Vector3(0, 2.6, dp / 2 + 2.6), Color("f2f6ff"), 2.2, 11.0)
		if look == "closed": # a shutter, pulled down for the night
			_box(g, Vector3(w - 0.9, 2.85, 0.07), Vector3(0, 1.62, dp / 2 + 0.05), _std(Color("6a6e76"), 0.45, 0.7))
			for i in 9:
				_box(g, Vector3(w - 0.9, 0.03, 0.09), Vector3(0, 0.4 + i * 0.3, dp / 2 + 0.06), _std(Color("3f4249"), 0.5, 0.6))
		for i in (0 if t.get("bare_roof", false) else r.randi_range(1, 3)):
			var on_roof := _box(g, Vector3(1.0 + r.randf() * 1.6, 0.9 + r.randf() * 0.9, 1.0 + r.randf()), Vector3((r.randf() - 0.5) * (w - 3.0), wall_h + 0.7, (r.randf() - 0.5) * (dp - 3.0)), _photo("concrete_a", Color("d9d6d2")))
			if ASIDE.has(str(t.id)) and int(ASIDE[str(t.id)][0]) == i: # (out of the way of a run: course.gd)
				on_roof.position = g.transform.affine_inverse() * Vector3(ASIDE[str(t.id)][1], on_roof.position.y, ASIDE[str(t.id)][2])
			var firm := StaticBody3D.new() # (solid, like all that stands on a roof: nobody walks or is thrown through it)
			var fs := CollisionShape3D.new()
			var fb := BoxShape3D.new()
			fb.size = on_roof.scale
			fs.shape = fb
			firm.position = on_roof.position
			firm.add_child(fs)
			g.add_child(firm)
		_mesh(g, _unit_sphere, _emit(Color("ff2a2a"), 4.0), Vector3(w / 2 - 0.3, wall_h + 0.4, -dp / 2 + 0.3), Vector3.ONE * 0.09)
		# the shop: an awning, a glass door, the name in neon
		# (a house with a fire escape up its front keeps that corner – the north one – free of awning, sign and all;
		# a house behind a scaffold has no awning)
		var esc := 3.35 if t.get("escape", false) else 0.0
		var esc_side := 1.0 if face == 1 else -1.0
		var esc_x := -esc_side * esc / 2.0
		if look != "konbini" and not t.get("scaffold", false):
			_awning(g, w - 0.7 - esc, Vector3(esc_x, 3.42, dp / 2 + 0.03), tc)
		if look != "closed":
			_box(g, Vector3(1.7, 2.6, 0.12), Vector3(0, 1.3, dp / 2 + 0.02), _std(Color("0c0e13"), 0.4))
			_box(g, Vector3(1.4, 2.3, 0.06), Vector3(0, 1.25, dp / 2 + 0.08), _emit(shop_c.lerp(Color("ffe2b0"), 0.5), 1.4))
		_box(g, Vector3(2.2, 0.12, 0.8), Vector3(0, 0.06, dp / 2 + 0.4), _std(Color("55585f")))
		_sign(g, label, st.sign, minf(w - 0.5 - esc, 12.0), Vector3(esc_x, 4.4, dp / 2 + 0.2), true, 1.15, str(t.id))
		if look != "closed":
			_light(g, Vector3(0, 2.2, dp / 2 + 2.2), shop_c.lerp(Color("ffe2b0"), 0.5), 1.3, 8.0)
		# a sign down the corner, letter under letter
		var letters := ""
		for ch in str(t.n).to_upper():
			if ch.strip_edges() != "" and letters.length() < 7:
				letters += ch + "\n"
		if wall_h > 9.0 and letters != "":
			var side := -1.0 if r.randf() < 0.5 else 1.0
			if esc > 0.0:
				side = -esc_side
			var blade := Node3D.new()
			blade.position = Vector3(side * (w / 2 + 0.1), 0, dp / 2 + 0.55)
			blade.rotation.y = PI / 2 * side
			g.add_child(blade)
			var n := letters.count("\n")
			var bh := minf(wall_h - 5.6, n * 0.95)
			var pic := Node3D.new()
			pic.position = Vector3(-0.12 * side, 5.1 + bh / 2, 0)
			blade.add_child(pic)
			var has_pic := _picture(pic, str(t.id) + "_v", 1.2, true, bh + 0.3)
			if not has_pic:
				_box(blade, Vector3(0.95, bh, 0.12), Vector3(0, 5.0 + bh / 2, 0), _std(Color("07080c"), 0.6))
			for s2 in ([] if has_pic else [-1.0, 1.0]):
				var l3 := Label3D.new()
				l3.text = letters.strip_edges()
				l3.font = _font
				l3.font_size = 96
				l3.pixel_size = bh / n * 0.72 / 96.0
				l3.line_spacing = -18
				l3.shaded = false
				l3.modulate = st.sign.lerp(Color.WHITE, 0.7)
				l3.outline_modulate = st.sign
				l3.outline_size = 12
				l3.position = Vector3(0, 5.0 + bh / 2, 0.08 * s2)
				l3.rotation.y = 0.0 if s2 > 0 else PI
				l3.set_meta("neon", true)
				blade.add_child(l3)
			_light(blade, Vector3(0, 4.2, 0), st.sign, 1.2, 7.0)
		# a drinks machine, a plant
		if r.randf() < 0.75 or look == "laundry":
			var vx := (-1.0 if r.randf() < 0.5 else 1.0) * minf(w / 2 - 1.0, 2.8 + r.randf() * 2.0)
			if esc > 0.0 and vx * esc_side > w / 2 - esc - 0.6:
				vx = -vx
			if not sunk: # (a street laid out by hand furnishes its own pavement: Street._furnish)
				_vending(g, Vector3(vx, 0, dp / 2 + 0.42), r)
			else:
				r.randi()
		if r.randf() < 0.6:
			var px2 := (-1.0 if r.randf() < 0.5 else 1.0) * (w / 2 - 0.5)
			if esc > 0.0:
				px2 = -esc_side * (w / 2 - 0.5)
			var turn := r.randf() * 0.2
			if not sunk and AnimeProps.place(g, "shrub_pot", Vector3(px2, 0, dp / 2 + 0.5), turn, Vector3(0.95, 1.1, 0.95)) == null:
				_mesh(g, _unit_cyl, _std(Color("5a4636")), Vector3(px2, 0.25, dp / 2 + 0.5), Vector3(0.3, 0.5, 0.3))
				_mesh(g, _unit_sphere, _std(Color("2f6a2f")), Vector3(px2, 0.85, dp / 2 + 0.5), Vector3(0.42, 0.5, 0.42))
	else:
		if st.roof == "flat":
			_box(g, Vector3(w + 0.25, 0.3, dp + 0.25), Vector3(0, wall_h + 0.1, 0), _std((st.wall as Color).darkened(0.3)))
		elif st.roof == "ruin":
			for i in 4:
				_mesh(g, _unit_cyl, _std(Color("a8acb3")), Vector3(-w / 2 + 0.8 + (w - 1.6) * i / 3.0, h * 0.3, dp / 2 + 1.2), Vector3(0.35, h * (0.5 + r.randf() * 0.45), 0.35))
		elif kind == "tower":
			var rise := maxf(w, dp) * 0.9
			_cone(g, roof_c, Vector3(0, wall_h + rise / 2, 0), maxf(w, dp) * 0.78, rise, 4).rotation.y = PI / 4
		else:
			var rise := minf(dp * 0.55, 4.2)
			# tiles the colour of the roof (clay for warm roofs, slate for the others)
			var warm := roof_c.r > roof_c.b * 1.25
			var rslot := "roof_a" if warm else "roof_b"
			var rmat: Material = _std(roof_c, 0.85)
			if not th.get("snowy", false):
				rmat = _photo(rslot, Color.WHITE.lerp(roof_c * (1.5 if warm else 2.4), 0.6))
			_mesh(g, _gable(w, dp, rise, 1.1 if st.roof == "eaves" else 0.55), rmat, Vector3(0, wall_h, 0))
			if r.randf() < 0.6 and st.roof == "gable":
				_box(g, Vector3(0.7, 1.6, 0.7), Vector3(w * 0.28, wall_h + rise * 0.7, -dp * 0.2), _std((st.wall as Color).darkened(0.3)))
		# the door under a little roof, a lantern, the name on a board, a barrel and a crate
		if st.roof != "ruin":
			if look == "bar":
				_awning(g, 2.7, Vector3(0, 3.02, dp / 2 + 0.03), tc)
			else:
				var cn := _box(g, Vector3(2.1, 0.09, 1.0), Vector3(0, 2.62, dp / 2 + 0.42), _std(roof_c, 0.85))
				cn.rotation.x = 0.32
				for sx in [-1.0, 1.0]:
					_box(g, Vector3(0.09, 2.5, 0.09), Vector3(sx * 0.95, 1.25, dp / 2 + 0.78), _std(st.trim))
		_box(g, Vector3(1.5, 2.4, 0.14), Vector3(0, 1.2, dp / 2 + 0.02), _std(st.trim))
		_box(g, Vector3(1.25, 2.2, 0.08), Vector3(0, 1.1, dp / 2 + 0.08), _std(Color("1b1410") if th.get("build", "") == "japanese" else (st.trim as Color).lightened(0.25), 0.7))
		if th.get("build", "") == "japanese" or look in ["bar", "sento"]:
			_box(g, Vector3(1.9, 0.8, 0.04), Vector3(0, 2.0, dp / 2 + 0.16), _std(tc, 0.9)) # the curtain over the door
			for i in range(1, 4):
				_box(g, Vector3(0.03, 0.55, 0.05), Vector3(-0.95 + i * 0.475, 1.9, dp / 2 + 0.17), _std(tc.darkened(0.4), 0.9))
		if look == "bar": # red paper lanterns along the eaves
			for i in 4:
				var lx := -w / 2 + 1.0 + (w - 2.0) * i / 3.0
				if absf(lx) < 1.2:
					continue
				AnimeProps.place(g, "lantern", Vector3(lx, 2.72, dp / 2 + 0.55), 0.0, Vector3.ONE * 1.45, Color("ff5a40"))
			_light(g, Vector3(0, 2.4, dp / 2 + 1.6), Color("ff5a3a"), 2.0, 9.0)
		if look == "house": # a low wall and a gate in front
			for sx in [-1.0, 1.0]:
				_box(g, Vector3(w / 2 - 1.2, 1.1, 0.25), Vector3(sx * (w / 4 + 0.6), 0.55, dp / 2 + 1.2), _photo("stone_a", Color("f4f0e8")))
				_box(g, Vector3(0.3, 1.35, 0.3), Vector3(sx * 1.2, 0.68, dp / 2 + 1.2), _std(Color("8d8d88")))
			if not sunk and AnimeProps.place(g, "shrub_pot", Vector3(-w / 2 + 1.4, 0, dp / 2 + 0.56), 0.1, Vector3(0.95, 1.1, 0.95)) == null:
				_mesh(g, _unit_sphere, _std(Color("2f6a2f")), Vector3(-w / 2 + 1.4, 0.7, dp / 2 + 0.85), Vector3(0.7, 0.7, 0.6))
		var danger: bool = t.get("dz", "") in ["on", "quest"]
		var lc: Color = Color("ff4a3a") if danger else st.lantern
		_mesh(g, _unit_sphere, _emit(lc, 3.2), Vector3(1.25, 2.0, dp / 2 + 0.3), Vector3(0.15, 0.22, 0.15))
		_light(g, Vector3(1.25, 2.0, dp / 2 + 0.9), lc, 1.7, 8.0)
		_sign(g, label, st.sign, minf(w - 0.6, 9.0), Vector3(0, 3.62 if ResourceLoader.exists("res://signs/%s.png" % t.id) else 3.35, dp / 2 + 0.38), false, 0.85, str(t.id), look)
		var bx := (-1.0 if r.randf() < 0.5 else 1.0) * minf(w / 2 - 0.8, 2.3 + r.randf() * 1.5)
		if not sunk: # (on the drawn street they would stand in the flower boxes under the windows)
			_mesh(g, _unit_cyl, _std(Color("7a5232")), Vector3(bx, 0.45, dp / 2 + 0.5), Vector3(0.36, 0.9, 0.36))
			_box(g, Vector3(0.7, 0.7, 0.7), Vector3(bx + 0.85, 0.35, dp / 2 + 0.55), _std(Color("8a6a3c"))).rotation.y = 0.3
	if int(t.get("lvl", 1)) > 2 and st.roof != "ruin":
		for sx in [-1.0, 1.0]:
			var bh2 := minf(3.2, wall_h * 0.3)
			_box(g, Vector3(0.7, bh2, 0.04), Vector3(sx * (w / 2 - 0.9), wall_h - bh2 / 2 - 0.6, dp / 2 + 0.06), _std(tc, 0.9))
	_solid(x1, x2, z1, z2, wall_h + (0.275 if is_urban else 0.0), str(t.id)) # (in a city: up to the top of the slab of the roof)
	# (what its roof is like, for those who get up there)
	var sloped: bool = not is_urban and str(st.roof) in ["eaves", "gable"] and kind != "tower"
	(boxes[-1] as Dictionary).merge({"urban": is_urban, "roof": "slopes" if sloped else "flat", "face": face, "wall_h": wall_h,
		"rise": minf(dp * 0.55, 4.2) if sloped else 0.0, "over": (1.1 if str(st.roof) == "eaves" else 0.55) if sloped else 0.0, "depth": dp})


## What stands out from the front of a house, so that it is not a flat box: ledges under each floor, balconies with
## railings, air conditioners and a drainpipe in a city; shutters, sills and flower boxes elsewhere. The windows are where
## the wall's own drawing has them (columns of col_w metres, floors of floor_h metres above base_h).
func _relief(g: Node3D, w: float, dp: float, wall_h: float, base_h: float, floor_h: float, st: Dictionary, r: RandomNumberGenerator, tc: Color, esc_side := 0.0) -> void:
	var col_w := 2.4
	var z := dp / 2.0
	var y0 := base_h
	var rows := int(floor((wall_h - y0 - 0.5) / floor_h))
	var cols := int(floor(w / col_w))
	var metal := _std(Color("14161b"), 0.45, 0.6)
	var ledge := _std((st.wall as Color).darkened(0.25), 0.85)
	if st.urban:
		for row in range(rows + 1):
			_box(g, Vector3(w + 0.16, 0.14, 0.22), Vector3(0, y0 + row * floor_h + 0.06, z + 0.08), ledge)
		_mesh(g, _unit_cyl, metal, Vector3((w / 2 - 0.25) * (1.0 if esc_side < 0.0 else -1.0), wall_h / 2, z + 0.1), Vector3(0.07, wall_h, 0.07)) # (the drainpipe: not where a fire escape is)
	for row in rows:
		for col in cols:
			var u := (col + 0.5) * col_w
			if u + col_w * 0.32 > w:
				continue
			var x := -w / 2 + u
			var wy := y0 + row * floor_h + floor_h * 0.3 # the bottom of the pane
			var ww := col_w * 0.6
			var wh := floor_h * 0.5
			if st.urban:
				var k := r.randf()
				if esc_side != 0.0 and x * esc_side > w / 2 - 3.7: # (where the fire escape is: nothing sticks out of the wall)
					k = 1.0
				if row > 0 and k < 0.22: # a balcony
					_box(g, Vector3(ww + 0.5, 0.1, 0.85), Vector3(x, wy - 0.12, z + 0.42), ledge)
					_box(g, Vector3(ww + 0.5, 0.05, 0.04), Vector3(x, wy + 0.85, z + 0.83), metal)
					for bx in 7:
						_box(g, Vector3(0.03, 0.95, 0.03), Vector3(x - (ww + 0.5) / 2 + 0.03 + bx * (ww + 0.44) / 6.0, wy + 0.38, z + 0.83), metal)
					for sx in [-1.0, 1.0]:
						_box(g, Vector3(0.04, 0.05, 0.85), Vector3(x + sx * (ww + 0.5) / 2, wy + 0.85, z + 0.42), metal)
					if r.randf() < 0.5:
						var bal := Vector3(x + (r.randf() - 0.5) * ww * 0.6, wy, z + 0.6)
						if AnimeProps.place(g, "shrub_pot", bal - Vector3(0, 0.07, 0), 0.0, Vector3.ONE * 0.5) == null:
							_mesh(g, _unit_sphere, _std(Color("2f6a2f")), bal + Vector3(0, 0.2, 0), Vector3(0.22, 0.26, 0.22))
				elif k < 0.38 and row > 0: # an air conditioner under the window (not where the shop's sign hangs)
					if AnimeProps.place(g, "aircon", Vector3(x + ww * 0.18, wy - 0.68, z + 0.24), 0.0, Vector3(0.65, 0.65, 0.6)) != null:
						_box(g, Vector3(0.7, 0.04, 0.4), Vector3(x + ww * 0.18, wy - 0.7, z + 0.2), metal) # (the bracket it sits on)
					elif Assets.has_prop("aircon") and Assets.place_prop(g, "aircon", Vector3(x + ww * 0.18, wy - 0.68, z + 0.2), 0.0, 0.0, 0.8) != null:
						_box(g, Vector3(0.7, 0.04, 0.3), Vector3(x + ww * 0.18, wy - 0.7, z + 0.16), metal) # (the bracket it sits on)
					else:
						_box(g, Vector3(0.78, 0.5, 0.42), Vector3(x + ww * 0.18, wy - 0.42, z + 0.24), _std(Color("b9bcc2"), 0.5, 0.2))
						_box(g, Vector3(0.5, 0.36, 0.02), Vector3(x + ww * 0.18, wy - 0.42, z + 0.46), _std(Color("3a3d44"), 0.6))
				else:
					_box(g, Vector3(ww + 0.2, 0.07, 0.16), Vector3(x, wy - 0.06, z + 0.07), ledge) # a sill
			else:
				if absf(x) < 1.3 and row == 0:
					continue # (the door)
				_box(g, Vector3(ww + 0.24, 0.08, 0.2), Vector3(x, wy - 0.07, z + 0.09), _std(st.trim, 0.8))
				if st.roof != "ruin":
					for sx in [-1.0, 1.0]: # shutters, open
						_box(g, Vector3(ww * 0.42, wh + 0.1, 0.05), Vector3(x + sx * (ww / 2 + ww * 0.23), wy + wh / 2, z + 0.04), _std(tc.darkened(0.25), 0.8))
					if r.randf() < 0.35:
						_box(g, Vector3(ww, 0.2, 0.24), Vector3(x, wy - 0.02, z + 0.2), _std(Color("5a3d22"), 0.9))
						for fx in 5:
							_mesh(g, _unit_sphere, _std([Color("d8483c"), Color("f0b23e"), Color("e87aa8"), Color("f4f4f4")][r.randi() % 4], 0.8), Vector3(x - ww * 0.4 + fx * ww * 0.2, wy + 0.14, z + 0.2), Vector3(0.09, 0.09, 0.09))


func _cone(parent: Node3D, color: Color, pos: Vector3, radius: float, hgt: float, sides: int) -> MeshInstance3D:
	var c := CylinderMesh.new()
	c.top_radius = 0.0
	c.bottom_radius = radius
	c.height = hgt
	c.radial_segments = sides
	return _mesh(parent, c, _std(color, 0.9), pos)


func _vending(parent: Node3D, pos: Vector3, r: RandomNumberGenerator) -> void:
	var body: Color = [Color("c8332b"), Color("2b5fc8"), Color("e8e8ea"), Color("1f8a5a")][r.randi() % 4]
	var kind_v: String = ["vending_red", "vending_blue", "vending_mint"][absi(hash(body.to_html())) % 3]
	if AnimeProps.place(parent, kind_v, pos) != null:
		_light(parent, pos + Vector3(0, 1.2, 1.0), Color("cfe6ff"), 1.0, 5.0)
		return
	if Assets.has_prop("vending") and Assets.place_prop(parent, "vending", pos, 0.0, 1.85) != null: # (the player's own model of one)
		_light(parent, pos + Vector3(0, 1.2, 1.0), Color("cfe6ff"), 1.0, 5.0)
		return
	_box(parent, Vector3(1.0, 1.85, 0.7), pos + Vector3(0, 0.925, 0), _std(body, 0.4, 0.3))
	_box(parent, Vector3(0.84, 1.0, 0.04), pos + Vector3(0, 1.25, 0.36), _emit(Color("dff0ff"), 1.8))
	for row in 3:
		for i in 5:
			_box(parent, Vector3(0.1, 0.2, 0.03), pos + Vector3(-0.3 + i * 0.15, 0.92 + row * 0.3, 0.385), _std([Color("e0483c"), Color("3f8fd8"), Color("f0b23e"), Color("4fc06a"), Color("b56bff")][(row * 2 + i) % 5], 0.3))
	_light(parent, pos + Vector3(0, 1.2, 1.0), Color("cfe6ff"), 1.0, 5.0)


func clear() -> void:
	for c in get_children():
		remove_child(c)
		c.queue_free()
	boxes.clear()
	doors.clear()
	glow_mats.clear()
	emit_mats.clear()
	lights.clear()
	_mats.clear()
	portal_ring = null


func build(w: Dictionary, avoid: Array) -> void:
	clear()
	world = w
	sunk = w.get("designed", false)
	th = w.get("th", {})
	urban = str(th.get("build", "")) in ["modern", "store", "scifi"]
	var rnd := _seeded("town" + str(w.get("id", "")))
	var W0 := 100.0 * K
	var D0 := 100.0 * KZ
	for t in w.get("tiles", []):
		_place(t)
	var roads: Array = []
	for r in w.get("roads", []):
		roads.append({"x1": wx(r.x), "x2": wx(r.x + r.w), "z1": wz(r.y), "z2": wz(r.y + r.h)})
	_build_ground(roads, W0, D0)
	if urban:
		if not w.get("designed", false): # (a street laid out by hand has its own houses)
			_fill_streets(roads, w, rnd, W0, D0, avoid)
		_wires(roads)
	_lamps(roads, rnd, W0, D0)
	_trees(w.get("trees", []))
	_around(rnd, W0, D0)
	if w.get("portal") != null:
		var p := Node3D.new()
		p.position = Vector3(wx(w.portal.x), 0, wz(w.portal.y - 2.0))
		add_child(p)
		var tm := TorusMesh.new()
		tm.inner_radius = 1.34
		tm.outer_radius = 1.56
		portal_ring = _mesh(p, tm, _emit(Color("27e0ff"), 3.5), Vector3(0, 1.75, 0))
		portal_ring.rotation.x = PI / 2
		_light(p, Vector3(0, 1.8, 0.5), Color("27e0ff"), 2.0, 9.0)
	if w.get("chest") != null:
		var c := Node3D.new()
		c.position = Vector3(wx(w.chest.x), 0, wz(w.chest.y))
		add_child(c)
		_box(c, Vector3(0.85, 0.5, 0.55), Vector3(0, 0.25, 0), _std(Color("7a4a22")))
		_box(c, Vector3(0.9, 0.2, 0.6), Vector3(0, 0.58, 0), _std(Color("8a5a2a")))
		_box(c, Vector3(0.14, 0.72, 0.62), Vector3(0, 0.36, 0), _emit(Color("ffcf4a"), 2.0))
		_light(c, Vector3(0, 1.0, 0), Color("ffcf4a"), 1.0, 5.0)


func _build_ground(roads: Array, W0: float, D0: float) -> void:
	var img := Image.create(1024, int(round(1024.0 * KZ / K)), false, Image.FORMAT_RGBA8)
	img.fill(Color(0, 0, 0, 1))
	var s := 1024.0 / W0
	var all := roads.duplicate()
	if str(th.get("edge", "")) == "street":
		var tk := 2.9
		all.append_array([{"x1": 0.0, "x2": W0, "z1": 0.0, "z2": tk, "ring": true}, {"x1": 0.0, "x2": W0, "z1": D0 - tk, "z2": D0, "ring": true}, {"x1": 0.0, "x2": tk, "z1": 0.0, "z2": D0, "ring": true}, {"x1": W0 - tk, "x2": W0, "z1": 0.0, "z2": D0, "ring": true}])
	var rect := func(r: Dictionary, pad: float) -> Rect2i:
		return Rect2i(int((r.x1 - pad) * s), int((r.z1 - pad) * s), int(ceil((r.x2 - r.x1 + pad * 2) * s)), int(ceil((r.z2 - r.z1 + pad * 2) * s)))
	if urban:
		for r in all:
			img.fill_rect(rect.call(r, 2.5 if sunk else 1.9), Color(0, 1, 0, 1))
	for r in all:
		img.fill_rect(rect.call(r, 0.0), Color(1, 1, 0, 1))
	if str(th.get("road", "")) == "asphalt":
		for r in all:
			if r.get("ring", false):
				continue
			var horiz: bool = r.x2 - r.x1 >= r.z2 - r.z1
			var wd: float = (r.z2 - r.z1) if horiz else (r.x2 - r.x1)
			var ln: float = (r.x2 - r.x1) if horiz else (r.z2 - r.z1)
			if wd < 2.6:
				continue
			var a := 1.0
			while a < ln - 2.0:
				if horiz:
					img.fill_rect(Rect2i(int((r.x1 + a) * s), int(((r.z1 + r.z2) / 2 - 0.08) * s), int(2.0 * s), maxi(1, int(0.16 * s))), Color(1, 1, 1, 1))
				else:
					img.fill_rect(Rect2i(int(((r.x1 + r.x2) / 2 - 0.08) * s), int((r.z1 + a) * s), maxi(1, int(0.16 * s)), int(2.0 * s)), Color(1, 1, 1, 1))
				a += 4.6
	img.generate_mipmaps()
	ground_mat = ShaderMaterial.new()
	ground_mat.shader = _ground
	ground_mat.set_shader_parameter("mask", ImageTexture.create_from_image(img))
	ground_mat.set_shader_parameter("map_size", Vector2(W0, D0))
	var gc: Array = th.get("ground", ["#5aa63c", "#63b244", "#4f9835"])
	ground_mat.set_shader_parameter("ground_a", Color(str(gc[0])).darkened(0.42))
	ground_mat.set_shader_parameter("ground_b", Color(str(gc[2])).darkened(0.52))
	ground_mat.set_shader_parameter("road_kind", int(ROAD_KIND.get(str(th.get("road", "dirt")), 3)))
	ground_mat.set_shader_parameter("urban", 1.0 if urban else 0.0)
	ground_mat.set_shader_parameter("sunk", 1.0 if sunk else 0.0)
	# the ground in pieces: each is lit by the lamps near it (in the game's own town cut along the roads, which lie lower)
	var xs: Array = [0.0, W0]
	var zs: Array = [0.0, D0]
	if sunk:
		for r in roads:
			xs.append_array([r.x1, r.x2])
			zs.append_array([r.z1, r.z2])
	xs.sort()
	zs.sort()
	var cut := func(a: Array, most: float) -> Array: # no piece longer than "most"
		var out: Array = [a[0]]
		for v in a:
			var from: float = out[-1]
			if float(v) - from < 0.01:
				continue
			var n := int(ceil((float(v) - from) / most))
			for q in n:
				out.append(from + (float(v) - from) * (q + 1) / n)
		return out
	xs = cut.call(xs, 25.0)
	zs = cut.call(zs, 25.0)
	for i in xs.size() - 1:
		for j in zs.size() - 1:
			var pm := PlaneMesh.new()
			pm.size = Vector2(xs[i + 1] - xs[i], zs[j + 1] - zs[j])
			var cx: float = (xs[i] + xs[i + 1]) / 2.0
			var cz: float = (zs[j] + zs[j + 1]) / 2.0
			_mesh(self, pm, ground_mat, Vector3(cx, -Street.ROAD_DEEP if sunk and Street.on_road(cx, cz) else 0.0, cz))
	for o in [[W0 / 2, -400.0, 2000.0, 800.0], [W0 / 2, D0 + 400.0, 2000.0, 800.0], [-400.0, D0 / 2, 800.0, D0], [W0 + 400.0, D0 / 2, 800.0, D0]]:
		var pm2 := PlaneMesh.new()
		pm2.size = Vector2(o[2], o[3])
		_mesh(self, pm2, ground_mat, Vector3(o[0], 0, o[1]))
	var floor_body := StaticBody3D.new()
	var fs := CollisionShape3D.new()
	var wb := WorldBoundaryShape3D.new()
	if sunk:
		wb.plane = Plane(Vector3.UP, -Street.ROAD_DEEP)
	fs.shape = wb
	floor_body.add_child(fs)
	floor_body.set_meta("ground", true)
	add_child(floor_body)


func _in_box(x: float, z: float, pad: float) -> bool:
	for b in boxes:
		if x > b.x1 - pad and x < b.x2 + pad and z > b.z1 - pad and z < b.z2 + pad:
			return true
	return false


## In a city the streets are lined with houses: nobody of the story lives in them, but they make the streets.
func _fill_streets(roads: Array, w: Dictionary, rnd: RandomNumberGenerator, W0: float, D0: float, avoid: Array) -> void:
	var keep: Array = []
	for t in w.get("tiles", []):
		if t.get("solid", true):
			keep.append({"x1": wx(t.x + t.w * t.foot.x1) - 1.5, "x2": wx(t.x + t.w * t.foot.x2) + 1.5, "z1": wz(t.y + t.h * t.foot.y1) - 1.5, "z2": wz(t.y + t.h) + 8.0})
		else:
			keep.append({"x1": wx(t.x) - 1.0, "x2": wx(t.x + t.w) + 1.0, "z1": wz(t.y) - 1.0, "z2": wz(t.y + t.h) + 5.0})
	for r in roads:
		keep.append({"x1": r.x1 - 2.1, "x2": r.x2 + 2.1, "z1": r.z1 - 2.1, "z2": r.z2 + 2.1})
	var spots: Array = avoid.duplicate()
	if w.get("portal") != null:
		spots.append([wx(w.portal.x), wz(w.portal.y - 2.0), 10.0])
	if w.get("chest") != null:
		spots.append([wx(w.chest.x), wz(w.chest.y), 4.0])
	var fill: Array = []
	var free := func(b: Dictionary) -> bool:
		if b.x1 < 4.0 or b.x2 > W0 - 4.0 or b.z1 < 4.0 or b.z2 > D0 - 4.0:
			return false
		for o in keep:
			if b.x1 < o.x2 and b.x2 > o.x1 and b.z1 < o.z2 and b.z2 > o.z1:
				return false
		for o in fill:
			if b.x1 < o.x2 + 0.3 and b.x2 > o.x1 - 0.3 and b.z1 < o.z2 + 0.3 and b.z2 > o.z1 - 0.3:
				return false
		for p in spots:
			if p[0] > b.x1 - p[2] and p[0] < b.x2 + p[2] and p[1] > b.z1 - p[2] and p[1] < b.z2 + p[2]:
				return false
		return true
	for r in roads:
		var horiz: bool = r.x2 - r.x1 >= r.z2 - r.z1
		for side in [-1, 1]:
			var a: float = (r.x1 if horiz else r.z1) + rnd.randf() * 3.0
			var end: float = r.x2 if horiz else r.z2
			while a < end - 6.0 and fill.size() < 110:
				var ln := 8.0 + rnd.randf() * 7.0
				var dp := 7.0 + rnd.randf() * 4.0
				var gap := 2.3
				var b := {}
				if horiz:
					b = {"x1": a, "x2": a + ln, "z1": (r.z1 - gap - dp) if side < 0 else (r.z2 + gap), "z2": (r.z1 - gap) if side < 0 else (r.z2 + gap + dp), "front": 0 if side < 0 else 2}
				else:
					b = {"x1": (r.x1 - gap - dp) if side < 0 else (r.x2 + gap), "x2": (r.x1 - gap) if side < 0 else (r.x2 + gap + dp), "z1": a, "z2": a + ln, "front": 1 if side < 0 else 3}
				if free.call(b):
					fill.append(b)
					a += ln + (1.5 + rnd.randf() * 3.0 if rnd.randf() < 0.3 else 0.4)
				else:
					a += 3.0
	var gz := 8.0
	while gz < D0 - 14.0 and fill.size() < 130:
		var gx := 8.0
		while gx < W0 - 14.0:
			var b2 := {"x1": gx + rnd.randf() * 2.0, "z1": gz + rnd.randf() * 2.0, "front": -1}
			b2["x2"] = b2.x1 + 9.0 + rnd.randf() * 3.5
			b2["z2"] = b2.z1 + 8.0 + rnd.randf() * 3.0
			if free.call(b2):
				fill.append(b2)
			gx += 13.5
		gz += 12.5
	var signs := 0
	for b in fill:
		var w2: float = b.x2 - b.x1
		var d2: float = b.z2 - b.z1
		var h: float = 3.6 + rnd.randi_range(2, 6) * 3.1 + 0.7
		var cx: float = (b.x1 + b.x2) / 2
		var cz: float = (b.z1 + b.z2) / 2
		var g := Node3D.new()
		g.position = Vector3(cx, 0, cz)
		add_child(g)
		var shop: Color = NEON[rnd.randi() % NEON.size()]
		var has_shop: bool = b.front >= 0 and rnd.randf() < 0.6
		_rng.seed = rnd.randi()
		var mat := _wall_mat(URBAN_WALLS[rnd.randi() % URBAN_WALLS.size()], 1 if rnd.randf() < 0.4 else 0, h, 3.5 if has_shop else 0.9, 0.3, shop, Color("0c0e13"))
		var walls := _mesh(g, _walls(w2, d2, h, maxi(0, int(b.front))), mat, Vector3.ZERO)
		walls.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_DOUBLE_SIDED
		_box(g, Vector3(w2 + 0.3, 0.35, d2 + 0.3), Vector3(0, h + 0.1, 0), _std(Color("15171c"), 0.8))
		if has_shop and rnd.randf() < 0.7:
			# a sign of light on the street side, and what it throws on the wet street
			var bh := 2.0 + rnd.randf() * 3.5
			var along := rnd.randf() - 0.5
			var y := 4.6 + bh / 2 + rnd.randf() * 2.0
			var out := Vector3(0, 0, d2 / 2 + 0.45)
			var size := Vector3(0.14, bh, 0.85)
			match int(b.front):
				0: out = Vector3(along * (w2 - 1.2), y, d2 / 2 + 0.45)
				2: out = Vector3(along * (w2 - 1.2), y, -d2 / 2 - 0.45)
				1:
					out = Vector3(w2 / 2 + 0.45, y, along * (d2 - 1.2))
					size = Vector3(0.85, bh, 0.14)
				3:
					out = Vector3(-w2 / 2 - 0.45, y, along * (d2 - 1.2))
					size = Vector3(0.85, bh, 0.14)
			_box(g, size, out, _emit(shop, 2.6))
			if signs < 16:
				signs += 1
				var lp := out * Vector3(1.0, 0.0, 1.0)
				_light(g, lp + lp.normalized() * 1.4 + Vector3(0, 3.2, 0), shop, 1.4, 9.0)
		_solid(b.x1, b.x2, b.z1, b.z2, h)


func _wires(roads: Array) -> void:
	var hz: Array = roads.filter(func(r): return r.x2 - r.x1 > r.z2 - r.z1 and r.x2 - r.x1 > 40.0)
	hz.sort_custom(func(a, b): return a.x2 - a.x1 > b.x2 - b.x1)
	var vt: Array = roads.filter(func(r): return r.z2 - r.z1 > r.x2 - r.x1 and r.z2 - r.z1 > 40.0)
	vt.sort_custom(func(a, b): return a.z2 - a.z1 > b.z2 - b.z1)
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_LINES)
	var any := false
	var pole_mat := _std(Color("17191e"), 0.7)
	for pass_i in 2:
		var list: Array = (hz if pass_i == 0 else vt).slice(0, 2)
		for r in list:
			var pts: Array = []
			var a: float = (r.x1 if pass_i == 0 else r.z1) + 5.0
			var end: float = (r.x2 if pass_i == 0 else r.z2) - 2.0
			while a < end:
				var p := Vector2(a, r.z1 - 0.45) if pass_i == 0 else Vector2(r.x2 + 0.45, a) # (at the kerb: clear of the awnings)
				if not _in_box(p.x, p.y, 0.4):
					pts.append(p)
					if urban:
						AnimeProps.place(self, "utility_pole", Vector3(p.x, 0, p.y), PI / 2 if pass_i == 0 else 0.0)
						a += 21.0
						continue
					_mesh(self, _unit_cyl, pole_mat, Vector3(p.x, 4.0, p.y), Vector3(0.1, 8.0, 0.1))
					_box(self, Vector3(0.1 if pass_i == 0 else 1.7, 0.1, 1.7 if pass_i == 0 else 0.1), Vector3(p.x, 7.55, p.y), pole_mat)
				a += 21.0
			for i in range(pts.size() - 1):
				if (pts[i + 1] as Vector2).distance_to(pts[i]) > 40.0:
					continue
				for o in [-0.65, 0.0, 0.65]:
					var off := Vector3(0, 0, o) if pass_i == 0 else Vector3(o, 0, 0)
					for k in 8:
						for tt in [k / 8.0, (k + 1) / 8.0]:
							var q: Vector2 = (pts[i] as Vector2).lerp(pts[i + 1], tt)
							st.add_vertex(Vector3(q.x, 7.5 - sin(tt * PI) * 0.75, q.y) + off)
							any = true
	if any:
		var m := StandardMaterial3D.new()
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		m.albedo_color = Color("0a0b0f")
		_mesh(self, st.commit(), m, Vector3.ZERO)


func _lamps(roads: Array, rnd: RandomNumberGenerator, W0: float, D0: float) -> void:
	var lamps: Array = []
	for r in roads:
		var horiz: bool = r.x2 - r.x1 >= r.z2 - r.z1
		var ln: float = (r.x2 - r.x1) if horiz else (r.z2 - r.z1)
		var k := 0
		var a := 6.0
		while a < ln - 2.5:
			var side := 1.0 if k % 2 else -1.0
			var off: float = ((r.z2 - r.z1) if horiz else (r.x2 - r.x1)) / 2.0 + 0.5 # (at the kerb: clear of the awnings)
			var p := Vector3(r.x1 + a, 0, (r.z1 + r.z2) / 2 + side * off) if horiz else Vector3((r.x1 + r.x2) / 2 + side * off, 0, r.z1 + a)
			var arm := Vector3(0, 0, -side) if horiz else Vector3(-side, 0, 0)
			var ok := p.x > 3.0 and p.x < W0 - 3.0 and p.z > 3.0 and p.z < D0 - 3.0 and not _in_box(p.x, p.z, 1.0)
			for l in lamps:
				if (l[0] as Vector3).distance_to(p) < (13.0 if urban else 11.0):
					ok = false
			if ok:
				lamps.append([p, arm])
			a += 18.0
			k += 1
	if lamps.size() > 24:
		var kept: Array = []
		for i in lamps.size():
			if int(i * 24.0 / lamps.size()) != int((i - 1) * 24.0 / lamps.size()):
				kept.append(lamps[i])
		lamps = kept
	var hgt := 5.4 if urban else 3.3
	var pole := _std(Color("1d2027") if urban else Color("2a2018"), 0.6, 0.4)
	for l in lamps:
		var p: Vector3 = l[0]
		var arm: Vector3 = l[1] * (1.1 if urban else 0.32)
		var c := (Color("bfe8ff") if rnd.randf() < 0.25 else Color("ffe2b8")) if urban else Color("ffb45a")
		if urban:
			AnimeProps.place(self, "lamp", p, atan2(-arm.z, arm.x), Vector3.ONE, c)
		else:
			_mesh(self, _unit_cyl, pole, p + Vector3(0, hgt / 2, 0), Vector3(0.07, hgt, 0.07))
			_box(self, Vector3(absf(arm.x) + 0.08, 0.07, absf(arm.z) + 0.08), p + arm * 0.5 + Vector3(0, hgt, 0), pole)
			_mesh(self, _unit_sphere, _emit(c, 4.0), p + arm + Vector3(0, hgt - 0.3, 0), Vector3(0.17, 0.22, 0.17))
		var light := _light(self, p + arm + Vector3(0, hgt - 0.5, 0), c, 3.2 if urban else 2.4, 15.0 if urban else 11.0)
		light.set_meta("lamp", true)


func _trees(list: Array) -> void:
	var by := {}
	for t in list:
		var x := wx(t.x)
		var z := wz(t.y)
		if _in_box(x, z, 0.6):
			continue
		var type := str(t.get("type", "oak"))
		if not by.has(type):
			by[type] = []
		by[type].append([x, z, float(t.get("s", 1.0))])
	for type in by:
		var def: Dictionary = TREES.get(type, TREES.oak)
		var arr: Array = by[type]
		var drawn: String = {"oak": "tree_green", "street": "tree_green", "planter": "tree_green", "sakura": "tree_sakura", "pine": "tree_pine"}.get(type, "")
		if drawn != "":
			var at: Array[Transform3D] = []
			for i in arr.size():
				var r0 := _seeded(type + str(i) + str(arr[i][0]))
				var s0: float = arr[i][2] * (1.05 + r0.randf() * 0.35)
				var hi: float = ((def.cy + def.ch * 0.5) / 3.67 if def.crown == "cone" else (def.cy + def.cr * 0.9) / 4.0) * s0
				var wi: float = hi * (0.8 if type == "street" else 1.0) # (a street tree is slim: it keeps off the house fronts)
				at.append(Transform3D(Basis(Vector3.UP, r0.randf() * TAU).scaled(Vector3(wi, hi, wi)), Vector3(arr[i][0], 0, arr[i][1])))
			if AnimeProps.many(self, drawn, at):
				continue
		var trunk := MultiMesh.new()
		trunk.transform_format = MultiMesh.TRANSFORM_3D
		trunk.mesh = _unit_cyl
		trunk.instance_count = arr.size()
		var crown: MultiMesh = null
		if def.has("crown"):
			crown = MultiMesh.new()
			crown.transform_format = MultiMesh.TRANSFORM_3D
			if def.crown == "cone":
				var cm := CylinderMesh.new()
				cm.top_radius = 0.0
				cm.bottom_radius = 1.0
				cm.height = 1.0
				cm.radial_segments = 8
				crown.mesh = cm
			else:
				var sm := SphereMesh.new()
				sm.radius = 1.0
				sm.height = 2.0
				sm.radial_segments = 8
				sm.rings = 4
				crown.mesh = sm
			crown.instance_count = arr.size()
		for i in arr.size():
			var r := _seeded(type + str(i) + str(arr[i][0]))
			var s: float = arr[i][2] * (1.05 + r.randf() * 0.35)
			var rot := Basis(Vector3.UP, r.randf() * TAU)
			trunk.set_instance_transform(i, Transform3D(rot.scaled(Vector3(def.tr * s, def.th * s, def.tr * s)), Vector3(arr[i][0], def.th * s / 2, arr[i][1])))
			if crown:
				var sc := Vector3(def.cr * s, def.ch * s, def.cr * s) if def.crown == "cone" else Vector3(def.cr * s, def.cr * s * 0.9, def.cr * s)
				crown.set_instance_transform(i, Transform3D(rot.scaled(sc), Vector3(arr[i][0], def.cy * s, arr[i][1])))
		var ti := MultiMeshInstance3D.new()
		ti.multimesh = trunk
		ti.material_override = _photo("bark_a", Color("f0e4d4")) if not def.has("tc") else _std(def.get("tc", Color("4a3422")), 0.95)
		add_child(ti)
		if crown:
			var ci := MultiMeshInstance3D.new()
			ci.multimesh = crown
			ci.material_override = _std(def.c, 0.95)
			add_child(ci)


## What lies around the map: more city, or hills.
func _around(rnd: RandomNumberGenerator, W0: float, D0: float) -> void:
	if urban:
		for i in 54:
			var a := float(i) / 54.0 * TAU + rnd.randf() * 0.08
			var ring := 1.0 + (i % 3) * 0.42 + rnd.randf() * 0.2
			var hh := 16.0 + rnd.randf() * 34.0 * ring
			var sz := Vector3(13.0 + rnd.randf() * 15.0, hh, 13.0 + rnd.randf() * 15.0)
			var pos := Vector3(W0 / 2 + cos(a) * (W0 * 0.39 + 34.0) * ring, 0, D0 / 2 + sin(a) * (D0 * 0.39 + 34.0) * ring)
			_rng.seed = rnd.randi()
			var m := _wall_mat(URBAN_WALLS[rnd.randi() % URBAN_WALLS.size()].darkened(0.3), 0, hh, 0.9, 0.22, Color.WHITE, Color("0c0e13"))
			_mesh(self, _walls(sz.x, sz.z, hh), m, pos)
			_box(self, Vector3(sz.x, 0.3, sz.z), pos + Vector3(0, hh, 0), _std(Color("101216")))
	else:
		var gc: Array = th.get("ground", ["#5aa63c", "#63b244", "#4f9835"])
		var hm := _std(Color(str(gc[2])).darkened(0.6), 1.0)
		for i in 14:
			var a := float(i) / 14.0 * TAU + rnd.randf() * 0.3
			var rr := 150.0 + rnd.randf() * 90.0
			_mesh(self, _unit_sphere, hm, Vector3(W0 / 2 + cos(a) * rr, -3, D0 / 2 + sin(a) * rr), Vector3(60.0 + rnd.randf() * 70.0, 14.0 + rnd.randf() * 26.0, 60.0 + rnd.randf() * 70.0))


## The hour of the story: how much the windows, signs and lamps shine (1 at night, little by day), and the weather on the ground.
func set_mood(glow: float, wet: float, rain: float, snow: float) -> void:
	for m in glow_mats:
		(m as ShaderMaterial).set_shader_parameter("glow", glow)
	for e in emit_mats:
		(e[0] as StandardMaterial3D).emission_energy_multiplier = e[1] * lerpf(0.25, 1.0, glow)
	for l in lights:
		(l[0] as OmniLight3D).light_energy = l[1] * glow
		(l[0] as OmniLight3D).visible = glow > 0.05
	if ground_mat:
		ground_mat.set_shader_parameter("wet", wet)
		ground_mat.set_shader_parameter("rain", rain)
		ground_mat.set_shader_parameter("snow", snow)
