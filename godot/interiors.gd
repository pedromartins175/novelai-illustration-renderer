class_name Interiors
extends Node3D
## The insides of the places of the street. Each is a room of its own, far from the town (and high above it), that you
## step into through its door. Their walls are drawn from the inside only, so the camera can stand behind one and look in.
## Each room says where you can walk, what you can do there (spots) and who is there (people).

const ORDER := ["home", "mart", "bar", "laundry", "ramen", "arcade", "karaoke", "sento", "clinic", "koban"]
const HIGH := 100.0

var town: Town
var zones := {}
var spots: Array = []
var people: Array = []
var seats: Array = []   # where you can sit down: {zone, pos, h (the top of the seat), rot (the way you face; NAN: as you came), out}
var rooms := {}
var _k: Kit
var _o := Vector3.ZERO
var _id := ""
var _name := ""
var _root: Node3D
var _p := Vector3.ZERO
var _r := 0.0
var _rng := RandomNumberGenerator.new()


func build(t: Town, hero_name: String) -> void:
	town = t
	var i := 0
	for id in ORDER:
		_o = Vector3(300.0 + i * 60.0, HIGH, 420.0)
		i += 1
		_id = id
		_root = Node3D.new()
		_root.name = "Room_" + id
		_root.position = _o
		add_child(_root)
		rooms[id] = _root
		_k = Kit.new()
		_rng.seed = hash("room" + id)
		call("_room_" + id, hero_name)
		_k.commit(_root, 2.0)


func show_only(id: String) -> void:
	for k in rooms:
		(rooms[k] as Node3D).visible = k == id


# ---- the pen: where the next piece of furniture stands and which way it looks (its front is +z before turning) ----
func _pen(x: float, z: float, rot := 0.0, y := 0.0) -> void:
	_p = Vector3(x, y, z)
	_r = rot


func _b(lc: Vector3, s: Vector3, col: Color, glow := false, tilt := 0.0) -> void:
	_k.box(_p + lc.rotated(Vector3.UP, _r), s, col, _r, glow, tilt)


func _c(lc: Vector3, r: float, h: float, col: Color, glow := false, sides := 10, top := 1.0) -> void:
	_k.cyl(_p + lc.rotated(Vector3.UP, _r), r, h, col, glow, Basis(), sides, top)


func _sol(lc: Vector3, s: Vector3) -> void:
	var q := s
	if absf(sin(_r)) > 0.7:
		q = Vector3(s.z, s.y, s.x)
	var c := _p + lc.rotated(Vector3.UP, _r)
	_k.solid(Vector3(c.x, s.y / 2.0, c.z), q)


func _spot(sid: String, x: float, z: float, label: String, text: String, event: String, about: String, r := 1.9) -> void:
	spots.append({"id": _id + "." + sid, "zone": _id, "pos": _o + Vector3(x, 0, z), "label": label, "text": text, "event": event, "about": about, "kind": "act", "r": r})


func _person(pid: String, n: String, x: float, z: float, job: String, about: String, look: Dictionary) -> void:
	people.append({"id": pid, "n": n, "x": _o.x + x, "z": _o.z + z, "y": _o.y, "zone": _id, "job": job, "about": about, "look": look, "where": "inside " + _name})


## A ready-made model from the player's asset pack, if they have it (see Assets): standing at x, z of the room.
func _asset(path: String, x: float, z: float, rot := 0.0, h := 0.0, y := 0.0) -> bool:
	return Assets.place(_root, path, Vector3(x, y, z), rot, h) != null


func _mat(slot: String, tint: Color, flat: Color) -> Material:
	if slot != "" and town._tex(slot + "_albedo"):
		return town._photo(slot, tint, town._tex_size(slot))
	return town._std(flat, 0.85)


func _lamp(x: float, z: float, y: float, col: Color, energy := 1.3, reach := 9.0, shade := true) -> void:
	var l := OmniLight3D.new()
	l.position = Vector3(x, y - 0.35, z)
	l.light_color = col
	l.light_energy = energy
	l.omni_range = reach
	l.omni_attenuation = 1.1
	l.shadow_enabled = false
	_root.add_child(l)
	if shade:
		_k.box(Vector3(x, y - 0.04, z), Vector3(0.9, 0.05, 0.3), col.lerp(Color.WHITE, 0.5), 0.0, true)


## The room itself: floor, four walls, ceiling, the dark around it, the way out (in the south wall), and its record.
func _shell(w: float, d: float, h: float, floor_slot: String, floor_tint: Color, wall_slot: String, wall_tint: Color, door_x: float, place: String, amb := 0.45, ceil := Color("e9e6df")) -> void:
	_name = place
	var fm := _mat(floor_slot, floor_tint, floor_tint if floor_slot == "" else floor_tint.darkened(0.35))
	var wm := _mat(wall_slot, wall_tint, wall_tint if wall_slot == "" else wall_tint.darkened(0.15))
	var cm := town._std(ceil, 0.95)
	var fl := PlaneMesh.new()
	fl.size = Vector2(w, d)
	town._mesh(_root, fl, fm, Vector3(w / 2, 0, d / 2))
	town._mesh(_root, fl, cm, Vector3(w / 2, h, d / 2)).rotation.x = PI
	var qa := QuadMesh.new()
	qa.size = Vector2(w, h)
	var qb := QuadMesh.new()
	qb.size = Vector2(d, h)
	town._mesh(_root, qa, wm, Vector3(w / 2, h / 2, 0))
	town._mesh(_root, qa, wm, Vector3(w / 2, h / 2, d)).rotation.y = PI
	town._mesh(_root, qb, wm, Vector3(0, h / 2, d / 2)).rotation.y = PI / 2
	town._mesh(_root, qb, wm, Vector3(w, h / 2, d / 2)).rotation.y = -PI / 2
	var dark := BoxMesh.new()
	dark.size = Vector3(w + 70.0, 50.0, d + 70.0)
	dark.flip_faces = true
	var dm := StandardMaterial3D.new()
	dm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	dm.albedo_color = Color(0.012, 0.012, 0.018)
	var shell := town._mesh(_root, dark, dm, Vector3(w / 2, 10.0, d / 2))
	shell.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	_k.solid(Vector3(w / 2, -0.1, d / 2), Vector3(w + 4.0, 0.2, d + 4.0)) # (the floor, for a click to land on)
	# a skirting board all around
	for s in [[Vector3(w / 2, 0.06, 0.03), Vector3(w, 0.12, 0.06)], [Vector3(w / 2, 0.06, d - 0.03), Vector3(w, 0.12, 0.06)], [Vector3(0.03, 0.06, d / 2), Vector3(0.06, 0.12, d)], [Vector3(w - 0.03, 0.06, d / 2), Vector3(0.06, 0.12, d)]]:
		_k.box(s[0], s[1], Color("2a2622"))
	# the door out
	_pen(door_x, d - 0.07)
	_b(Vector3(-0.62, 1.1, 0), Vector3(0.1, 2.2, 0.14), Color("26221e"))
	_b(Vector3(0.62, 1.1, 0), Vector3(0.1, 2.2, 0.14), Color("26221e"))
	_b(Vector3(0, 2.22, 0), Vector3(1.34, 0.1, 0.14), Color("26221e"))
	_b(Vector3(0, 2.42, -0.02), Vector3(0.5, 0.16, 0.04), Color("3dff9e"), true)
	_b(Vector3(0, 0.012, -0.55), Vector3(1.1, 0.02, 0.6), Color("5a4636"))
	zones[_id] = {"kind": "in", "y": _o.y, "rects": [Rect2(_o.x + 0.4, _o.z + 0.4, w - 0.8, d - 0.8)], "spawn": _o + Vector3(door_x, 0, d - 1.25), "amb": amb, "name": place, "size": Vector3(w, h, d)}
	spots.append({"id": _id + ".out", "zone": _id, "pos": _o + Vector3(door_x, 0, d - 0.6), "label": "E · Go back out", "kind": "exit", "r": 1.3})


## Lines on a plain floor, so that it reads as tiles.
func _tiles(w: float, d: float, line: Color, size := 0.6) -> void:
	var a := size
	while a < w - 0.05:
		_k.box(Vector3(a, 0.004, d / 2), Vector3(0.02, 0.006, d), line)
		a += size
	a = size
	while a < d - 0.05:
		_k.box(Vector3(w / 2, 0.004, a), Vector3(w, 0.006, 0.02), line)
		a += size


# ---- furniture ----
func _table(x: float, z: float, w: float, d: float, h: float, col: Color, rot := 0.0, solid := true) -> void:
	_pen(x, z, rot)
	_b(Vector3(0, h - 0.03, 0), Vector3(w, 0.06, d), col)
	for sx in [-1.0, 1.0]:
		for sz in [-1.0, 1.0]:
			_b(Vector3(sx * (w / 2 - 0.07), (h - 0.06) / 2, sz * (d / 2 - 0.07)), Vector3(0.06, h - 0.06, 0.06), col.darkened(0.35))
	if solid:
		_sol(Vector3.ZERO, Vector3(w, h, d))


func _chair(x: float, z: float, rot: float, col: Color) -> void:
	_pen(x, z, rot)
	seats.append({"zone": _id, "pos": _o + Vector3(x, 0, z) + Vector3(0, 0, 0.04).rotated(Vector3.UP, rot), "h": 0.465, "rot": rot, "out": 0.0, "what": "chair"})
	_b(Vector3(0, 0.44, 0), Vector3(0.42, 0.05, 0.42), col)
	_b(Vector3(0, 0.72, -0.19), Vector3(0.42, 0.5, 0.05), col)
	for sx in [-1.0, 1.0]:
		for sz in [-1.0, 1.0]:
			_b(Vector3(sx * 0.17, 0.21, sz * 0.17), Vector3(0.04, 0.42, 0.04), col.darkened(0.4))


## (face: the way someone sitting on it looks, when the stool stands at something – a counter; otherwise the way they came)
func _stool(x: float, z: float, col: Color, h := 0.62, face := NAN) -> void:
	_pen(x, z)
	seats.append({"zone": _id, "pos": _o + Vector3(x, 0, z), "h": h + 0.035, "rot": face, "out": 0.0, "what": "stool"})
	_c(Vector3(0, h, 0), 0.19, 0.07, col)
	_c(Vector3(0, h / 2, 0), 0.035, h, Color("2b2d33"))
	_c(Vector3(0, 0.02, 0), 0.17, 0.04, Color("2b2d33"))


func _counter(x: float, z: float, ln: float, rot: float, body: Color, top: Color, h := 1.0, dp := 0.6) -> void:
	_pen(x, z, rot)
	_b(Vector3(0, (h - 0.05) / 2, 0), Vector3(ln, h - 0.05, dp), body)
	_b(Vector3(0, h - 0.025, 0.03), Vector3(ln + 0.06, 0.05, dp + 0.12), top)
	_sol(Vector3.ZERO, Vector3(ln, h, dp))


## A shelf of goods (a gondola): boards full of small coloured packs.
func _shelf(x: float, z: float, ln: float, rot: float, h := 1.7, both := true, cols: Array = []) -> void:
	_pen(x, z, rot)
	var pal: Array = cols if not cols.is_empty() else [Color("e0483c"), Color("f0b23e"), Color("3f8fd8"), Color("4fc06a"), Color("f4f1e8"), Color("b56bff"), Color("ff8a4a"), Color("2b9aa0")]
	_b(Vector3(0, 0.08, 0), Vector3(ln, 0.16, 0.9 if both else 0.5), Color("d8d8d4"))
	_b(Vector3(0, h / 2, 0 if both else -0.22), Vector3(ln, h, 0.05), Color("cfcfca"))
	for side in ([1.0, -1.0] if both else [1.0]):
		var z0: float = side * 0.24 if both else 0.02
		var rows := int((h - 0.3) / 0.36)
		for row in rows:
			var y := 0.2 + row * 0.36
			_b(Vector3(0, y, z0), Vector3(ln, 0.03, 0.42), Color("e4e4e0"))
			var a := -ln / 2 + 0.12
			while a < ln / 2 - 0.1:
				var pw := 0.12 + _rng.randf() * 0.1
				var ph := 0.14 + _rng.randf() * 0.14
				var pc: Color = pal[_rng.randi() % pal.size()]
				_b(Vector3(a + pw / 2, y + 0.015 + ph / 2, z0 + side * 0.04), Vector3(pw, ph, 0.26), pc.darkened(_rng.randf() * 0.2))
				a += pw + 0.02
	_sol(Vector3.ZERO, Vector3(ln, h, 0.9 if both else 0.5))


func _plant(x: float, z: float, s := 1.0) -> void:
	_pen(x, z)
	_c(Vector3(0, 0.2 * s, 0), 0.2 * s, 0.4 * s, Color("7a5a44"), false, 8, 0.8)
	_c(Vector3(0, 0.75 * s, 0), 0.34 * s, 0.7 * s, Color("2f6a3a"), false, 7, 0.5)
	_c(Vector3(0, 1.15 * s, 0), 0.22 * s, 0.5 * s, Color("3a7f46"), false, 7, 0.2)


## A picture, a poster or a notice on a wall: 0 north, 1 east, 2 south, 3 west.
func _poster(wall: int, a: float, y: float, w: float, h: float, col: Color, glow := false) -> void:
	var sz: Vector3 = zones[_id].size
	match wall:
		0: _k.box(Vector3(a, y, 0.025), Vector3(w, h, 0.03), col, 0.0, glow)
		2: _k.box(Vector3(a, y, sz.z - 0.025), Vector3(w, h, 0.03), col, 0.0, glow)
		3: _k.box(Vector3(0.025, y, a), Vector3(0.03, h, w), col, 0.0, glow)
		1: _k.box(Vector3(sz.x - 0.025, y, a), Vector3(0.03, h, w), col, 0.0, glow)


func _words(text: String, x: float, y: float, z: float, hgt: float, col: Color, rot := 0.0) -> void:
	Kit.words(_root, text, Vector3(x, y, z), hgt, col, rot)


# ---- the rooms ----
func _room_home(hero_name: String) -> void:
	_shell(8.0, 7.0, 2.7, "wood_a", Color("d9c3a0"), "", Color("efe6d6"), 5.6, (hero_name + "'s home") if hero_name != "" else "your home", 0.4)
	_lamp(2.6, 3.0, 2.7, Color("ffd9a8"), 1.5, 8.5)
	_lamp(6.0, 4.6, 2.7, Color("ffd9a8"), 1.2, 7.5)
	# the step at the door, shoes
	_k.box(Vector3(5.6, 0.05, 5.55), Vector3(2.0, 0.1, 0.1), Color("8a6a48"))
	_k.box(Vector3(6.25, 0.06, 6.3), Vector3(0.12, 0.08, 0.28), Color("3a3f55"))
	_k.box(Vector3(6.45, 0.06, 6.32), Vector3(0.12, 0.08, 0.28), Color("3a3f55"))
	_pen(7.6, 6.0, -PI / 2)
	_b(Vector3(0, 0.45, 0), Vector3(1.0, 0.9, 0.35), Color("8a6a48"))
	_sol(Vector3.ZERO, Vector3(1.0, 0.9, 0.35))
	# the kitchen along the west wall
	_counter(0.38, 4.6, 3.2, PI / 2, Color("e8e2d4"), Color("5a5d63"), 0.9, 0.62)
	_pen(0.38, 4.6, PI / 2)
	_b(Vector3(-0.9, 0.93, 0), Vector3(0.6, 0.04, 0.42), Color("1b1c20"))       # the hob
	_b(Vector3(0.7, 0.9, 0), Vector3(0.7, 0.03, 0.4), Color("aeb4bb"))          # the sink
	_c(Vector3(-0.9, 1.03, 0.05), 0.13, 0.14, Color("c8483c"))                   # a pot
	_b(Vector3(0, 1.85, -0.14), Vector3(3.2, 0.6, 0.34), Color("e8e2d4"))       # cupboards
	_pen(0.42, 2.5, PI / 2)
	if not _asset("HouseAppliances/Prefabs/modernrefrigerator_01_A", 0.5, 2.5, PI / 2, 1.9):
		_b(Vector3(0, 0.9, 0), Vector3(0.7, 1.8, 0.68), Color("dfe3e6"))            # the fridge
		_b(Vector3(0.28, 1.1, 0.35), Vector3(0.04, 0.5, 0.03), Color("8a8f96"))
	_sol(Vector3.ZERO, Vector3(0.7, 1.8, 0.68))
	_asset("HouseAppliances/Prefabs/microwave_01_A", 0.36, 5.75, PI / 2, 0.3, 0.9)
	_asset("HouseAppliances/Prefabs/kettle_01_A", 0.4, 5.1, PI / 2, 0.26, 0.9)
	_asset("HouseAppliances/Prefabs/ricecooker_01_A", 0.4, 4.2, PI / 2, 0.26, 0.9)
	_asset("HouseAppliances/Prefabs/airconditioner_01_A", 7.55, 4.6, -PI / 2, 0.75)
	# the low table with cushions, the sofa and the TV
	_k.box(Vector3(3.3, 0.011, 4.0), Vector3(3.0, 0.02, 2.2), Color("8a3f3a"))   # the rug
	_table(3.3, 4.0, 1.3, 0.8, 0.38, Color("7a5636"))
	for q in [[2.3, 4.0, Color("3f5f8a")], [4.3, 4.0, Color("c9a53a")], [3.3, 4.75, Color("3f8a5a")]]:
		_k.box(Vector3(q[0], 0.05, q[1]), Vector3(0.5, 0.08, 0.5), q[2])
	_k.cyl(Vector3(3.1, 0.43, 3.95), 0.05, 0.1, Color("f4f1e8"))
	_pen(3.3, 6.45, PI)
	_b(Vector3(0, 0.25, 0), Vector3(2.0, 0.5, 0.8), Color("4a5a7a"))
	_b(Vector3(0, 0.62, -0.32), Vector3(2.0, 0.5, 0.18), Color("435270"))
	_b(Vector3(-0.92, 0.45, 0), Vector3(0.16, 0.5, 0.8), Color("435270"))
	_b(Vector3(0.92, 0.45, 0), Vector3(0.16, 0.5, 0.8), Color("435270"))
	_sol(Vector3.ZERO, Vector3(2.0, 0.8, 0.8))
	_pen(3.3, 2.15)
	_b(Vector3(0, 0.25, 0), Vector3(1.6, 0.5, 0.4), Color("5a4030"))
	_b(Vector3(0, 0.95, 0), Vector3(1.3, 0.75, 0.06), Color("0c0d10"))
	_b(Vector3(0, 0.95, 0.035), Vector3(1.2, 0.66, 0.01), Color("27408a"), true)
	_sol(Vector3.ZERO, Vector3(1.6, 0.9, 0.4))
	# a screen wall, and behind it the bed, the desk and the books
	_k.box(Vector3(3.0, 0.7, 1.9), Vector3(4.2, 1.4, 0.06), Color("e6dcc6"))
	_k.box(Vector3(3.0, 1.42, 1.9), Vector3(4.3, 0.06, 0.1), Color("5a4030"))
	for i in 5:
		_k.box(Vector3(1.0 + i * 1.0, 0.7, 1.9), Vector3(0.05, 1.4, 0.08), Color("5a4030"))
	_k.solid(Vector3(3.0, 0.7, 1.9), Vector3(4.2, 1.4, 0.1))
	_pen(1.15, 0.95)
	if not _asset("TownCity/Prefabs/Props/Bed_01", 1.15, 0.95, 0.0, 0.95):
		_b(Vector3(0, 0.2, 0), Vector3(2.0, 0.3, 1.2), Color("6b4a30"))
		_b(Vector3(0.1, 0.42, 0), Vector3(1.8, 0.16, 1.1), Color("e9e4f0"))
		_b(Vector3(0.35, 0.5, 0), Vector3(1.3, 0.1, 1.12), Color("5a79b8"))
		_b(Vector3(-0.72, 0.54, 0), Vector3(0.36, 0.1, 0.6), Color("f6f3ee"))
	_sol(Vector3.ZERO, Vector3(2.0, 0.55, 1.2))
	_table(6.6, 0.55, 1.5, 0.65, 0.74, Color("8a6a48"))
	_chair(6.6, 1.25, PI, Color("3a3f55"))
	_k.box(Vector3(6.5, 1.02, 0.38), Vector3(0.62, 0.4, 0.04), Color("0c0d10"))
	_k.box(Vector3(6.5, 1.02, 0.405), Vector3(0.56, 0.34, 0.01), Color("9fd0ff"), 0.0, true)
	_k.cyl(Vector3(7.15, 0.95, 0.4), 0.09, 0.4, Color("f0b23e"), true, Basis(), 8, 0.5)
	_shelf(4.4, 0.3, 1.5, 0.0, 1.9, false, [Color("8a3f3a"), Color("3f5f8a"), Color("3f8a5a"), Color("c9a53a"), Color("e8e2d4"), Color("5a4030")])
	if not _asset("TownCity/Prefabs/Props/Plant_01_A", 7.5, 2.3, 0.0, 1.0):
		_plant(7.5, 2.3, 0.9)
	_asset("TownCity/Prefabs/Props/Lamp_01_A", 7.15, 0.4, 2.4, 0.42, 0.74)
	# windows onto the night, a picture, a clock
	_poster(1, 3.4, 1.55, 1.6, 1.0, Color("1c2c52"), true)
	_poster(3, 0.9, 1.6, 1.0, 0.8, Color("1c2c52"), true)
	_poster(0, 2.6, 1.7, 0.7, 0.5, Color("c98a5a"))
	_spot("bed", 1.6, 1.4, "E · Go to bed", "Go to bed.", "lie down in their own bed at home and sleep", "The day ends here; the story may skip to the next morning, or a dream, or a knock on the door.", 1.5)
	_spot("kitchen", 1.25, 4.6, "E · Cook something", "Cook something in the kitchen.", "cook a simple meal in the small kitchen at home", "A small kitchen with a hob, a sink and a fridge that may or may not have what is needed.", 1.5)
	_spot("desk", 6.6, 1.45, "E · Sit at the desk", "Sit down at the desk.", "sit down at the desk at home, with the computer and their own things", "A desk with a computer, notes and letters; a good place to think, write or look something up.", 1.4)


func _room_mart(_h: String) -> void:
	_shell(12.0, 9.0, 3.1, "", Color("efefe9"), "", Color("f4f6f8"), 6.0, "Mimasu Mart", 0.42, Color("f6f6f6"))
	_tiles(12.0, 9.0, Color("cfcfc8"))
	for x in [2.5, 6.0, 9.5]:
		for z in [2.6, 6.2]:
			_lamp(x, z, 3.1, Color("f2f6ff"), 0.62, 8.0)
	# the fridges along the north wall
	for i in 7:
		_pen(1.0 + i * 1.5, 0.36)
		_b(Vector3(0, 1.05, 0), Vector3(1.42, 2.1, 0.66), Color("2b2f36"))
		_b(Vector3(0, 1.1, 0.335), Vector3(1.26, 1.8, 0.02), Color("cfe9ff"), true)
		for row in 4:
			var a := -0.55
			while a < 0.55:
				_b(Vector3(a, 0.45 + row * 0.44, 0.36), Vector3(0.09, 0.24, 0.03), [Color("e0483c"), Color("3f8fd8"), Color("4fc06a"), Color("f0b23e"), Color("f4f1e8"), Color("7a4a2a")][_rng.randi() % 6])
				a += 0.13
	_k.solid(Vector3(6.0, 1.05, 0.36), Vector3(10.6, 2.1, 0.7))
	# three rows of shelves
	for x in [2.2, 4.6, 7.0]:
		_shelf(x, 4.3, 3.6, PI / 2, 1.55)
	_shelf(0.3, 4.4, 4.6, PI / 2, 1.9, false)
	# the counter by the door, the till, the hot case, cigarettes behind
	_counter(9.9, 5.2, 3.4, PI / 2, Color("f0f0ee"), Color("2fbf6a"), 0.95, 0.75)
	_pen(9.9, 5.2, PI / 2)
	_b(Vector3(0.9, 1.12, 0), Vector3(0.42, 0.3, 0.4), Color("26282e"))
	_b(Vector3(0.9, 1.32, -0.08), Vector3(0.36, 0.26, 0.03), Color("9fe8c0"), true, -0.3)
	_b(Vector3(-0.8, 1.25, 0), Vector3(1.0, 0.55, 0.5), Color("e8e8e4"))
	_b(Vector3(-0.8, 1.25, 0.26), Vector3(0.9, 0.44, 0.02), Color("ffc46a"), true)
	_shelf(11.7, 5.2, 3.2, -PI / 2, 2.1, false, [Color("f4f1e8"), Color("c8332b"), Color("26282e"), Color("c9a53a"), Color("2b5fc8")])
	# magazines along the front window, the copier and the cash machine
	_shelf(2.6, 8.68, 3.4, PI, 1.25, false, [Color("ff3d8b"), Color("27e0ff"), Color("ffb32b"), Color("f4f1e8"), Color("b56bff")])
	_pen(9.3, 8.5, PI)
	if not _asset("TownCity/Prefabs/Props/FoodMachine_01_A", 9.2, 8.45, PI, 1.9):
		_b(Vector3(0, 0.55, 0), Vector3(0.9, 1.1, 0.7), Color("dcdcd8"))
		_b(Vector3(0, 1.14, 0.1), Vector3(0.5, 0.06, 0.3), Color("27408a"), true)
	_sol(Vector3.ZERO, Vector3(0.9, 1.1, 0.7))
	_asset("ProvincialCity/Prefabs/Trash_Can", 7.9, 8.5, 0.0, 0.7)
	_pen(10.6, 8.5, PI)
	_b(Vector3(0, 0.8, 0), Vector3(0.7, 1.6, 0.6), Color("2f4a8a"))
	_b(Vector3(0, 1.2, 0.31), Vector3(0.44, 0.34, 0.02), Color("9fd0ff"), true)
	_sol(Vector3.ZERO, Vector3(0.7, 1.6, 0.6))
	_poster(1, 2.2, 1.9, 1.6, 0.9, Color("ff7a2e"), true)
	_words("OPEN 24 HOURS", 11.96, 1.9, 2.2, 0.2, Color("ffffff"), -PI / 2)
	_person("daichi", "Daichi Mori", 10.9, 5.2, "clerk of Mimasu Mart", "the new clerk at the till of Mimasu Mart, the convenience store",
		{"skin": "#eec39a", "hair": "#1f1a17", "style": "short", "shirt": "#2fbf6a", "pants": "#2b2f3a", "dress": false})
	_spot("shelves", 3.4, 4.3, "E · Look along the shelves", "Look along the shelves.", "walk along the shelves of the convenience store, looking for something to buy", "Shelves of snacks, instant noodles, bread, toiletries and small things for every need.", 1.6)
	_spot("fridge", 5.0, 1.45, "E · Take a drink from the fridges", "Take a drink from the fridges.", "open one of the fridges of the convenience store and pick a drink", "Tall glass fridges of tea, coffee, soda, beer and chilled meals, humming in white light.", 1.5)
	_spot("mags", 2.6, 7.9, "E · Read the magazines", "Stand at the magazine rack and read.", "stand at the magazine rack by the window of the convenience store and leaf through a magazine", "Magazines and manga along the front window; from here you see the street, and the street sees you.", 1.4)


func _room_bar(_h: String) -> void:
	_shell(15.0, 11.0, 2.9, "wood_b", Color("8a6a4a"), "wood_a", Color("6a4a32"), 7.5, "Blue Hour Bar", 0.22, Color("2a1f18"))
	for q in [[2.4, 1.9, "ffb070", 1.1], [6.4, 1.9, "ffb070", 1.1], [11.8, 2.0, "ff5a3a", 0.8], [2.2, 5.6, "5a7bff", 0.7], [6.0, 6.8, "ffb070", 0.7],
			[10.4, 5.8, "ffb070", 0.7], [13.0, 8.6, "ff5a3a", 0.7], [3.0, 9.0, "5a7bff", 0.6]]:
		_lamp(q[0], q[1], 2.7, Color(str(q[2])), q[3], 6.0, false)
	# the counter with its stools, the bottles behind it in their own light
	_counter(4.7, 1.95, 7.4, 0.0, Color("3a2618"), Color("1b120c"), 1.08, 0.7)
	for i in 7:
		_stool(1.5 + i * 1.08, 2.75, Color("7a2a22"), 0.74, PI)
	_pen(4.7, 0.2)
	_b(Vector3(0, 1.5, 0), Vector3(7.4, 1.9, 0.3), Color("24170f"))
	for row in 3:
		_b(Vector3(0, 0.95 + row * 0.5, 0.17), Vector3(7.2, 0.04, 0.2), Color("ffd08a"), true)
		var a := -3.5
		while a < 3.5:
			var bc: Color = [Color("3f8a5a"), Color("c98a3a"), Color("8a3f3a"), Color("d8d8e8"), Color("2f4a8a"), Color("7a4a2a")][_rng.randi() % 6]
			var bh := 0.26 + _rng.randf() * 0.12
			_c(Vector3(a, 0.97 + row * 0.5 + bh / 2, 0.19), 0.04, bh, bc, false, 6)
			a += 0.14 + _rng.randf() * 0.08
	_k.solid(Vector3(4.7, 1.2, 0.2), Vector3(7.4, 2.4, 0.4))
	for i in 4:
		_k.cyl(Vector3(2.2 + i * 1.7, 1.18, 1.9), 0.05, 0.16, Color("f0d8a0"))
	_pen(9.0, 0.9)
	_c(Vector3(0, 0.55, 0), 0.3, 1.1, Color("6a4a2a"))                           # a beer keg and crates
	_b(Vector3(0.1, 0.18, 0.75), Vector3(0.5, 0.34, 0.36), Color("c9a53a"))
	_sol(Vector3.ZERO, Vector3(0.7, 1.1, 0.7))
	# the room: tables for two along the walls, tables for four in the middle, two more beside the counter
	var wood := Color("4a3020")
	var seat := Color("3a2618")
	for q in [[1.6, 5.2], [1.6, 7.6], [13.4, 5.4], [13.4, 7.8], [11.0, 1.7], [13.3, 1.7]]: # for two
		_table(q[0], q[1], 0.8, 0.8, 0.72, wood)
		_chair(q[0], q[1] - 0.72, 0.0, seat)
		_chair(q[0], q[1] + 0.72, PI, seat)
		_k.cyl(Vector3(q[0], 0.86, q[1]), 0.07, 0.2, Color("ff9a4a"), true, Basis(), 8)
	for q in [[4.6, 5.6], [4.4, 8.6], [10.4, 5.4], [10.6, 8.5]]: # for four
		_table(q[0], q[1], 1.3, 0.9, 0.72, wood)
		for sx in [-0.38, 0.38]:
			_chair(q[0] + sx, q[1] - 0.78, 0.0, seat)
			_chair(q[0] + sx, q[1] + 0.78, PI, seat)
		_k.cyl(Vector3(q[0], 0.86, q[1]), 0.07, 0.2, Color("ff9a4a"), true, Basis(), 8)
		_k.cyl(Vector3(q[0] + 0.35, 0.82, q[1] + 0.15), 0.035, 0.14, Color("c98a3a"))
	_table(1.5, 9.9, 0.9, 0.9, 0.72, wood)                                        # the corner table
	_chair(1.5 + 0.78, 9.9, -PI / 2, seat)
	_chair(1.5, 9.9 - 0.78, 0.0, seat)
	_k.cyl(Vector3(1.5, 0.86, 9.9), 0.07, 0.2, Color("5a7bff"), true, Basis(), 8)
	_plant(14.3, 10.3, 1.1)
	_plant(0.7, 3.9, 0.9)
	# red lanterns, a lucky cat, the menu on wooden slats
	for x in [1.5, 4.5, 7.5, 10.5, 13.5]:
		_k.cyl(Vector3(x, 2.3, 3.9), 0.18, 0.42, Color("ff3a22"), true)
		_k.cyl(Vector3(x, 2.57, 3.9), 0.08, 0.06, Color("15100c"))
	for x in [4.5, 10.5]:
		_k.cyl(Vector3(x, 2.3, 7.2), 0.18, 0.42, Color("ff3a22"), true)
		_k.cyl(Vector3(x, 2.57, 7.2), 0.08, 0.06, Color("15100c"))
	_k.cyl(Vector3(8.1, 1.25, 1.85), 0.1, 0.22, Color("f4f1e8"))
	_k.cyl(Vector3(8.1, 1.41, 1.85), 0.08, 0.1, Color("f4f1e8"))
	for i in 7:
		_poster(1, 3.4 + i * 0.3, 1.8, 0.2, 0.7, Color("d9c3a0"))
	_poster(3, 3.2, 1.7, 1.4, 0.9, Color("27408a"), true)
	_poster(2, 3.0, 1.6, 1.6, 1.0, Color("8a3f3a"))
	_poster(2, 11.6, 1.6, 1.2, 0.9, Color("c98a3a"))
	_words("BLUE HOUR", 0.06, 1.7, 3.2, 0.26, Color("cfe0ff"), PI / 2)
	_person("hugo", "Hugo Tanabe", 7.98, 2.85, "regular of Blue Hour Bar", "a taxi driver off shift; he drinks one slow beer at the end of the counter of Blue Hour Bar every night",
		{"skin": "#d9a577", "hair": "#2b2b33", "style": "short", "shirt": "#4a4f5a", "pants": "#23252b", "dress": false, "beard": true})
	_spot("counter", 3.1, 3.3, "E · Sit at the counter", "Sit at the counter and order a drink.", "sit down at the counter of the bar and order a drink", "A long dark counter, back-lit bottles, a few regulars; whoever tends the bar tonight hears everything.", 1.5)
	_spot("table", 2.4, 9.0, "E · Take the corner table", "Take the table in the corner.", "sit down at the quiet corner table of the bar", "A small table in the blue corner of a room full of tables, away from the counter; a place for a private talk or for watching the room.", 1.3)


func _room_laundry(_h: String) -> void:
	_shell(9.0, 6.0, 2.9, "", Color("dfe5ea"), "", Color("eef4f8"), 4.5, "Awa Coin Laundry", 0.42, Color("f4f4f4"))
	_tiles(9.0, 6.0, Color("b8c4cc"), 0.5)
	_lamp(2.5, 3.0, 2.9, Color("eaf4ff"), 0.85, 8.0)
	_lamp(6.5, 3.0, 2.9, Color("eaf4ff"), 0.85, 8.0)
	# washers along the west wall, dryers (two high) along the north
	for i in 5:
		_pen(0.42, 0.9 + i * 0.95, PI / 2)
		if _asset("TownCity/Prefabs/Props/Washer_01_A" if i == 3 else "HouseAppliances/Prefabs/washingmachine_01_A", 0.5, 0.9 + i * 0.95, PI / 2, 1.0):
			continue
		_b(Vector3(0, 0.55, 0), Vector3(0.86, 1.1, 0.8), Color("eceff2"))
		_b(Vector3(0, 0.52, 0.405), Vector3(0.5, 0.5, 0.02), Color("26384a"))
		_b(Vector3(0, 0.52, 0.42), Vector3(0.36, 0.36, 0.02), Color("5a8ab8") if i != 2 else Color("9fd0ff"), i == 2)
		_b(Vector3(0.2, 0.98, 0.405), Vector3(0.3, 0.1, 0.02), Color("3dff9e") if i == 2 else Color("2a2d33"), i == 2)
	_k.solid(Vector3(0.42, 0.55, 2.8), Vector3(0.84, 1.1, 4.8))
	for i in 4:
		for lv in 2:
			_pen(3.0 + i * 1.05, 0.42, 0.0, lv * 1.05)
			_b(Vector3(0, 0.52, 0), Vector3(1.0, 1.02, 0.8), Color("d9dde2"))
			_b(Vector3(0, 0.5, 0.405), Vector3(0.6, 0.6, 0.02), Color("1c2a38"))
			var on := (i + lv) % 3 == 0
			_b(Vector3(0, 0.5, 0.42), Vector3(0.44, 0.44, 0.02), Color("ffb070") if on else Color("3a4a5a"), on)
	_k.solid(Vector3(4.6, 1.05, 0.42), Vector3(4.2, 2.1, 0.84))
	# the folding table, the bench, a basket cart, the soap and change machines
	_asset("HouseAppliances/Prefabs/laundrydryer_01_A", 7.0, 2.2, 0.35, 1.1)
	_asset("ProvincialCity/Prefabs/Trash_Can", 8.5, 0.5, 0.0, 0.7)
	_table(4.6, 3.2, 2.2, 0.9, 0.85, Color("e4e6e8"))
	_k.box(Vector3(4.2, 0.93, 3.2), Vector3(0.5, 0.12, 0.4), Color("f2a7c3"))
	_k.box(Vector3(5.0, 0.9, 3.15), Vector3(0.4, 0.07, 0.34), Color("5a79b8"))
	_pen(7.6, 5.55, PI)
	_b(Vector3(0, 0.42, 0), Vector3(2.2, 0.07, 0.42), Color("3f9fd8"))
	_b(Vector3(-0.9, 0.2, 0), Vector3(0.06, 0.4, 0.36), Color("2b2d33"))
	_b(Vector3(0.9, 0.2, 0), Vector3(0.06, 0.4, 0.36), Color("2b2d33"))
	_sol(Vector3.ZERO, Vector3(2.2, 0.45, 0.42))
	_pen(2.2, 4.4, 0.4)
	_b(Vector3(0, 0.5, 0), Vector3(0.7, 0.5, 0.5), Color("f0f0ee"))
	_b(Vector3(0, 0.82, 0), Vector3(0.6, 0.16, 0.42), Color("c8b8e8"))
	_pen(8.62, 1.4, -PI / 2)
	_b(Vector3(0, 0.9, 0), Vector3(0.8, 1.8, 0.6), Color("2b5fc8"))
	_b(Vector3(0, 1.25, 0.31), Vector3(0.6, 0.7, 0.02), Color("dff0ff"), true)
	_sol(Vector3.ZERO, Vector3(0.8, 1.8, 0.6))
	_pen(8.72, 2.6, -PI / 2)
	_b(Vector3(0, 1.1, 0), Vector3(0.5, 0.8, 0.36), Color("8a8f96"))
	_b(Vector3(0, 1.25, 0.19), Vector3(0.3, 0.16, 0.02), Color("3dff9e"), true)
	_poster(1, 4.2, 1.6, 1.3, 0.9, Color("c9a86a"))
	for i in 5:
		_poster(1, 3.75 + i * 0.22, 1.6 + (i % 2) * 0.12, 0.16, 0.22, [Color("f4f1e8"), Color("ffe08a"), Color("f2a7c3")][i % 3])
	_words("WASH 300 · DRY 100", 4.6, 2.5, 0.06, 0.18, Color("2b5fc8"))
	_spot("wash", 1.5, 2.8, "E · Do your laundry", "Put a load of laundry into a machine.", "put a load of laundry into a washing machine at the coin laundry and wait for it", "Coin machines that hum and tumble; the wait is long, and the laundry is where neighbours end up talking.", 1.5)
	_spot("bench", 7.6, 4.8, "E · Sit on the bench", "Sit on the bench and wait.", "sit down on the bench in the coin laundry and wait, watching the machines turn", "A blue bench under white light, the smell of soap, rain on the window.", 1.3)


func _room_ramen(_h: String) -> void:
	_shell(8.0, 6.0, 2.8, "concrete_b", Color("b9b2a8"), "wood_a", Color("b08a5a"), 5.8, "Kumo Ramen", 0.4, Color("3a2c22"))
	_lamp(2.2, 2.6, 2.6, Color("ffcf8a"), 1.3, 7.0, false)
	_lamp(5.6, 2.6, 2.6, Color("ffcf8a"), 1.3, 7.0, false)
	# the counter around the kitchen, stools, bowls
	_counter(3.4, 2.5, 5.6, 0.0, Color("5a3d28"), Color("c9a878"), 1.02, 0.6)
	for i in 6:
		_stool(1.1 + i * 0.92, 3.3, Color("c8332b"), 0.68, PI)
	for i in 3:
		_k.cyl(Vector3(1.6 + i * 1.8, 1.08, 2.55), 0.13, 0.1, Color("f4f1e8"), false, Basis(), 10, 0.6)
	# the kitchen: pots that steam, the back shelf
	_counter(3.4, 0.4, 5.6, 0.0, Color("8a8f96"), Color("aeb4bb"), 0.9, 0.7)
	for i in 3:
		_k.cyl(Vector3(1.8 + i * 1.3, 1.1, 0.42), 0.24, 0.4, Color("9aa0a8"))
		_k.cyl(Vector3(1.8 + i * 1.3, 1.31, 0.42), 0.21, 0.01, Color("ffe6b0"), true)
	_k.box(Vector3(3.4, 2.0, 0.2), Vector3(5.6, 0.05, 0.32), Color("5a3d28"))
	for i in 12:
		_k.cyl(Vector3(0.9 + i * 0.45, 2.1, 0.2), 0.1, 0.14, Color("f4f1e8") if i % 3 else Color("26282e"), false, Basis(), 8, 0.7)
	# the ticket machine by the door, the menu in strips, the curtain
	_pen(7.55, 4.6, -PI / 2)
	_b(Vector3(0, 0.85, 0), Vector3(0.75, 1.7, 0.55), Color("c8332b"))
	_b(Vector3(0, 1.15, 0.28), Vector3(0.6, 0.8, 0.02), Color("ffe6b0"), true)
	for row in 4:
		for i in 4:
			_b(Vector3(-0.21 + i * 0.14, 0.9 + row * 0.16, 0.295), Vector3(0.1, 0.1, 0.01), [Color("c8332b"), Color("f0b23e"), Color("f4f1e8")][(row + i) % 3])
	_sol(Vector3.ZERO, Vector3(0.75, 1.7, 0.55))
	for i in 8:
		_poster(3, 1.0 + i * 0.36, 1.95, 0.24, 0.8, Color("f1e6cc"))
	_k.box(Vector3(5.8, 2.1, 5.7), Vector3(1.5, 0.5, 0.03), Color("27408a"))
	_table(1.3, 5.0, 1.0, 0.8, 0.72, Color("7a5636"))
	_chair(0.55, 5.0, PI / 2, Color("5a3d28"))
	_chair(2.05, 5.0, -PI / 2, Color("5a3d28"))
	_person("goro", "Goro Kumo", 4.4, 1.35, "cook and owner of Kumo Ramen", "the cook and owner of Kumo Ramen, who has boiled the same broth for thirty years",
		{"skin": "#d9a577", "hair": "#f4f1e8", "style": "short", "shirt": "#f4f1e8", "pants": "#26282e", "dress": false})
	_spot("order", 3.4, 3.75, "E · Order a bowl", "Buy a ticket and order a bowl of ramen.", "buy a meal ticket from the machine and sit down at the counter of the ramen shop for a bowl", "A narrow ramen counter: steam, the smell of broth, six red stools, the cook working an arm's length away.", 1.6)


func _room_arcade(_h: String) -> void:
	_shell(11.0, 8.0, 3.1, "", Color("342c44"), "", Color("2a2438"), 5.5, "Pixel Den", 0.34, Color("15131c"))
	_tiles(11.0, 8.0, Color("5a3d7a"), 1.0)
	_lamp(3.0, 4.0, 3.0, Color("ff3d8b"), 1.3, 9.0, false)
	_lamp(8.0, 4.0, 3.0, Color("27e0ff"), 1.3, 9.0, false)
	var screens: Array = [Color("27e0ff"), Color("ff3d8b"), Color("ffb32b"), Color("3dff9e"), Color("b56bff"), Color("ff5a3d"), Color("5a8bff")]
	# rows of cabinets, back to back
	for row in 2:
		for i in 5:
			for side in 2:
				_pen(2.2 + i * 0.95, 2.4 + row * 2.6 + (0.38 if side else -0.38), PI if side == 0 else 0.0)
				var sc: Color = screens[(i + row * 3 + side * 2) % screens.size()]
				_b(Vector3(0, 0.85, 0), Vector3(0.8, 1.7, 0.7), Color("1c1a26"))
				_b(Vector3(0, 1.25, 0.36), Vector3(0.62, 0.5, 0.02), sc, true, -0.25)
				_b(Vector3(0, 0.88, 0.42), Vector3(0.74, 0.06, 0.3), Color("2a2836"), false, 0.15)
				_c(Vector3(-0.18, 0.95, 0.44), 0.025, 0.1, Color("c8332b"))
				_b(Vector3(0.14, 0.92, 0.46), Vector3(0.08, 0.02, 0.05), Color("f0b23e"), true)
				_b(Vector3(0, 1.64, 0.3), Vector3(0.76, 0.14, 0.1), sc.lerp(Color.WHITE, 0.3), true)
		_k.solid(Vector3(4.1, 0.85, 2.4 + row * 2.6), Vector3(4.6, 1.7, 1.5))
	# crane games with prizes, a rhythm game with a big screen
	for i in 2:
		_pen(8.6 + i * 1.25, 0.6)
		_b(Vector3(0, 0.45, 0), Vector3(1.1, 0.9, 0.95), Color("ff3d8b") if i == 0 else Color("27c0e0"))
		_b(Vector3(0, 1.9, 0), Vector3(1.1, 0.16, 0.95), Color("ff3d8b") if i == 0 else Color("27c0e0"))
		for sx in [-1.0, 1.0]:
			for sz in [-1.0, 1.0]:
				_b(Vector3(sx * 0.52, 1.35, sz * 0.44), Vector3(0.05, 0.95, 0.05), Color("e8e8ee"))
		_b(Vector3(0, 1.8, 0), Vector3(0.9, 0.04, 0.8), Color("fff6d8"), true)
		for k in 7:
			_c(Vector3(-0.35 + _rng.randf() * 0.7, 1.0, -0.3 + _rng.randf() * 0.6), 0.11, 0.2, [Color("f2a7c3"), Color("ffe08a"), Color("9fd0ff"), Color("b8f0c0")][k % 4], false, 8, 0.6)
		_sol(Vector3.ZERO, Vector3(1.1, 2.0, 0.95))
	_pen(9.2, 5.6, -PI / 2)
	_b(Vector3(0, 1.5, -0.5), Vector3(2.2, 1.3, 0.1), Color("0c0d10"))
	_b(Vector3(0, 1.5, -0.44), Vector3(2.05, 1.15, 0.02), Color("7a4aff"), true)
	_b(Vector3(0, 0.08, 0.5), Vector3(2.0, 0.16, 1.4), Color("26242e"))
	for k in 4:
		_b(Vector3(-0.75 + k * 0.5, 0.17, 0.5), Vector3(0.4, 0.02, 0.4), [Color("ff3d8b"), Color("27e0ff"), Color("3dff9e"), Color("ffb32b")][k], true)
	_sol(Vector3(0, 0, -0.5), Vector3(2.2, 2.2, 0.2))
	# the prize counter and the change machine
	_counter(1.35, 6.8, 1.8, PI / 2, Color("26242e"), Color("ff3d8b"), 1.0, 0.6)
	_shelf(0.3, 4.4, 2.6, PI / 2, 2.0, false, [Color("f2a7c3"), Color("ffe08a"), Color("9fd0ff"), Color("b8f0c0"), Color("ff3d8b")])
	_pen(7.6, 7.6, PI)
	_b(Vector3(0, 0.75, 0), Vector3(0.7, 1.5, 0.5), Color("3a3d44"))
	_b(Vector3(0, 1.15, 0.26), Vector3(0.44, 0.2, 0.02), Color("ffe08a"), true)
	_sol(Vector3.ZERO, Vector3(0.7, 1.5, 0.5))
	for i in 6:
		_k.box(Vector3(0.9 + i * 1.8, 3.02, 4.0), Vector3(1.2, 0.04, 0.06), screens[i], 0.0, true)
	_words("PIXEL DEN", 5.5, 2.5, 0.06, 0.4, Color("ffd0e8"))
	_person("mika", "Mikio Hoshino", 0.6, 6.8, "attendant of Pixel Den", "the attendant of the Pixel Den arcade, with a ring of keys at his belt and the high score on half the machines",
		{"skin": "#f6d3b3", "hair": "#b56bff", "style": "short", "shirt": "#26242e", "pants": "#ff3d8b", "dress": false})
	_spot("fight", 6.6, 3.7, "E · Play a cabinet", "Put a coin into a fighting-game cabinet.", "put a coin into a fighting-game cabinet in the arcade and play", "Rows of glowing cabinets, the noise of a dozen games; someone may sit down on the other side and challenge.", 1.5)
	_spot("crane", 9.2, 1.75, "E · Try the crane game", "Try the crane game.", "try to win a prize from the crane game in the arcade", "A glass box of soft toys under a claw that never grips quite hard enough.", 1.5)


func _room_karaoke(_h: String) -> void:
	_shell(9.0, 7.0, 2.8, "", Color("4a3c5e"), "", Color("3d3050"), 4.5, "Niji Karaoke", 0.42, Color("1c1626"))
	_lamp(2.5, 3.6, 2.7, Color("b56bff"), 0.9, 7.0, false)
	_lamp(6.5, 3.6, 2.7, Color("ff7ab8"), 0.9, 7.0, false)
	_lamp(7.2, 5.4, 2.7, Color("fff0d8"), 0.8, 5.0)
	# the front desk
	_counter(7.2, 4.6, 2.6, 0.0, Color("2a2238"), Color("b56bff"), 1.05, 0.65)
	_k.box(Vector3(7.6, 1.26, 4.6), Vector3(0.4, 0.3, 0.05), Color("0c0d10"))
	_k.box(Vector3(7.6, 1.26, 4.57), Vector3(0.34, 0.24, 0.01), Color("9fd0ff"), 0.0, true)
	_k.box(Vector3(6.5, 1.16, 4.7), Vector3(0.3, 0.2, 0.2), Color("f0b23e"))
	# the corridor of numbered rooms along the north wall
	var cols: Array = [Color("ff3d8b"), Color("27e0ff"), Color("ffb32b"), Color("3dff9e"), Color("b56bff")]
	for i in 5:
		var x := 1.0 + i * 1.75
		_k.box(Vector3(x, 1.05, 0.05), Vector3(0.95, 2.1, 0.06), Color("241c30"))
		_k.box(Vector3(x, 1.45, 0.085), Vector3(0.3, 0.7, 0.01), cols[i].darkened(0.35), 0.0, true)
		_k.box(Vector3(x, 2.3, 0.07), Vector3(0.6, 0.22, 0.05), cols[i], 0.0, true)
		_words(str(i + 1), x, 2.3, 0.11, 0.2, Color("15131c"), 0.0)
	_k.box(Vector3(4.5, 0.02, 1.0), Vector3(8.6, 0.02, 1.2), Color("7a2a4a"))
	# the sofa for waiting, the drink bar, the song lists
	_pen(1.9, 6.45, PI)
	_b(Vector3(0, 0.25, 0), Vector3(2.6, 0.5, 0.8), Color("7a2a5a"))
	_b(Vector3(0, 0.65, -0.32), Vector3(2.6, 0.5, 0.18), Color("6a2450"))
	_sol(Vector3.ZERO, Vector3(2.6, 0.8, 0.8))
	_table(1.9, 5.3, 1.1, 0.6, 0.42, Color("26242e"), 0.0, false)
	_k.box(Vector3(1.9, 0.46, 5.3), Vector3(0.5, 0.04, 0.36), Color("f4f1e8"))
	_counter(0.4, 3.2, 2.4, PI / 2, Color("2a2238"), Color("e8e8ee"), 0.95, 0.6)
	_pen(0.4, 3.2, PI / 2)
	_b(Vector3(-0.5, 1.3, 0), Vector3(0.8, 0.7, 0.45), Color("3a3d44"))
	for k in 4:
		_b(Vector3(-0.8 + k * 0.2, 1.4, 0.23), Vector3(0.14, 0.2, 0.01), [Color("ff8a2e"), Color("7a4a2a"), Color("3dff9e"), Color("f4f1e8")][k], true)
	for k in 6:
		_c(Vector3(0.3 + (k % 3) * 0.14, 1.03, -0.1 + (k / 3) * 0.16), 0.05, 0.12, Color("dff0ff"), false, 6)
	_poster(1, 2.0, 1.7, 2.2, 1.1, Color("ff7ab8"), true)
	_k.cyl(Vector3(4.5, 2.6, 3.6), 0.22, 0.3, Color("e8e8f8"), true, Basis(), 12)
	_words("NIJI KARAOKE", 8.94, 1.7, 2.0, 0.24, Color("2a1030"), -PI / 2)
	_person("leo", "Leo Navarro", 7.2, 3.85, "front desk of Niji Karaoke", "the night clerk at the front desk of Niji Karaoke, a music student",
		{"skin": "#c89468", "hair": "#2b2b33", "style": "short", "shirt": "#b56bff", "pants": "#23252b", "dress": false})
	_spot("room", 4.5, 1.6, "E · Take a room and sing", "Take a room and sing.", "take a karaoke room and sing", "Five small rooms behind padded doors, each with a screen, two microphones and a tambourine; who is in the next room is anyone's guess.", 1.7)
	_spot("drinks", 1.3, 3.2, "E · Get a drink from the drink bar", "Get a drink from the drink bar.", "pour a drink at the self-service drink bar of the karaoke", "A machine of sodas, teas and melon soda, free with the room.", 1.3)


func _room_sento(_h: String) -> void:
	_shell(11.0, 9.0, 3.4, "pave_a", Color("dfe8ee"), "", Color("e6eff2"), 5.5, "Tsuru-no-Yu", 0.4, Color("e6ecee"))
	_lamp(3.0, 2.8, 3.3, Color("f4fbff"), 0.75, 9.0)
	_lamp(8.0, 2.8, 3.3, Color("f4fbff"), 0.75, 9.0)
	_lamp(5.5, 7.0, 3.3, Color("ffe6c0"), 0.8, 8.0)
	# the big bath under the painted wall
	_pen(5.5, 1.35)
	_b(Vector3(0, 0.3, 1.05), Vector3(8.0, 0.6, 0.25), Color("9fc8d8"))
	_b(Vector3(-3.9, 0.3, 0), Vector3(0.25, 0.6, 2.3), Color("9fc8d8"))
	_b(Vector3(3.9, 0.3, 0), Vector3(0.25, 0.6, 2.3), Color("9fc8d8"))
	_b(Vector3(0, 0.46, -0.05), Vector3(7.6, 0.04, 2.0), Color("2f7a9a"), true)
	_sol(Vector3(0, 0, 0), Vector3(8.0, 0.6, 2.5))
	# the wall painting: a sky, a far mountain with snow on it, pines, a lake
	_poster(0, 5.5, 2.05, 9.0, 2.5, Color("8fc8f0"))
	for i in 9:
		var wv := 5.2 - i * 0.6
		_k.box(Vector3(5.8, 1.0 + i * 0.2, 0.05), Vector3(maxf(0.3, wv), 0.2, 0.02), Color("4a6a9a") if i < 6 else Color("f4f8ff"))
	_k.box(Vector3(5.5, 0.92, 0.06), Vector3(9.0, 0.24, 0.02), Color("2f7a9a"))
	for i in 5:
		_k.cyl(Vector3(1.4 + i * 0.5, 1.45, 0.1), 0.26, 0.9, Color("2f6a3a"), false, Basis(), 6, 0.0)
	# washing places along both sides
	for side in 2:
		for i in 4:
			_pen(0.3 if side == 0 else 10.7, 3.3 + i * 0.95, PI / 2 if side == 0 else -PI / 2)
			_b(Vector3(0, 0.9, 0), Vector3(0.6, 0.4, 0.06), Color("cfe9ff"), true)
			_b(Vector3(0, 0.55, 0.06), Vector3(0.7, 0.05, 0.2), Color("d8e4ea"))
			_c(Vector3(0.15, 0.7, 0.1), 0.025, 0.24, Color("aeb4bb"))
			_c(Vector3(0, 0.15, 0.55), 0.17, 0.3, Color("c9a86a"))
			_c(Vector3(-0.3, 0.1, 0.4), 0.13, 0.2, Color("f0d86a"), false, 8, 1.2)
	_k.solid(Vector3(0.2, 0.5, 4.7), Vector3(0.4, 1.0, 3.8))
	_k.solid(Vector3(10.8, 0.5, 4.7), Vector3(0.4, 1.0, 3.8))
	# the changing space: baskets, lockers, the watcher's high desk, the milk cooler, a scale
	_k.box(Vector3(5.5, 0.012, 7.6), Vector3(10.6, 0.02, 2.4), Color("b08a5a"))
	_shelf(2.2, 8.7, 3.2, PI, 1.6, false, [Color("c9a86a"), Color("b8945a"), Color("f4f1e8")])
	_pen(8.9, 8.68, PI)
	_b(Vector3(0, 0.95, 0), Vector3(2.6, 1.9, 0.5), Color("8a9aa8"))
	for k in 12:
		_b(Vector3(-1.1 + (k % 6) * 0.44, 0.5 + (k / 6) * 0.9, 0.255), Vector3(0.38, 0.8, 0.01), Color("a8b8c6"))
	_sol(Vector3.ZERO, Vector3(2.6, 1.9, 0.5))
	_counter(5.5, 6.7, 1.3, 0.0, Color("7a5636"), Color("5a3d28"), 1.25, 0.8)
	_pen(10.55, 7.3, -PI / 2)
	_b(Vector3(0, 0.9, 0), Vector3(0.9, 1.8, 0.6), Color("f4f4f0"))
	_b(Vector3(0, 1.1, 0.31), Vector3(0.74, 1.2, 0.02), Color("dff0ff"), true)
	for k in 8:
		_c(Vector3(-0.28 + (k % 4) * 0.19, 0.75 + (k / 4) * 0.5, 0.34), 0.05, 0.2, Color("f4f1e8") if k % 2 else Color("c9966a"), false, 6)
	_sol(Vector3.ZERO, Vector3(0.9, 1.8, 0.6))
	_pen(0.6, 7.2)
	_b(Vector3(0, 0.05, 0), Vector3(0.45, 0.1, 0.55), Color("5a5d63"))
	_c(Vector3(0, 0.75, -0.22), 0.03, 1.4, Color("5a5d63"))
	_c(Vector3(0, 1.45, -0.2), 0.14, 0.04, Color("f4f1e8"), false, 12)
	_k.box(Vector3(5.5, 0.75, 7.12), Vector3(1.0, 0.7, 0.03), Color("27408a"))
	_words("YU", 5.5, 0.75, 7.15, 0.4, Color("f4f8ff"))
	_person("fumiko", "Fumio Arai", 5.5, 6.0, "keeper of Tsuru-no-Yu bathhouse", "the old keeper of the Tsuru-no-Yu bathhouse; he sits at the high desk, takes the coins and has known three generations of every family on the street",
		{"skin": "#eec39a", "hair": "#c4c8d2", "style": "bald", "shirt": "#7a5a8a", "pants": "#3a3040", "dress": false, "beard": true})
	_spot("bath", 3.2, 3.2, "E · Soak in the big bath", "Wash, then soak in the big bath.", "wash and then soak in the big hot bath of the public bathhouse", "A wide tiled bath of very hot water under a painted mountain; steam, echoing voices, neighbours with their guard down.", 1.8)
	_spot("milk", 9.6, 7.3, "E · Drink a cold milk", "Buy a cold bottle of milk from the cooler.", "buy a cold bottle of milk from the cooler of the bathhouse and drink it after the bath", "The cooler by the lockers: plain milk, coffee milk, fruit milk, in small glass bottles.", 1.3)


func _room_clinic(_h: String) -> void:
	_shell(9.0, 7.0, 2.8, "", Color("e9ece9"), "", Color("f2f7f4"), 4.5, "Hinode Clinic", 0.42, Color("f6f6f6"))
	_tiles(9.0, 7.0, Color("c4ccc6"), 0.5)
	_lamp(2.5, 4.6, 2.8, Color("f4fbff"), 0.8, 8.0)
	_lamp(6.5, 4.6, 2.8, Color("f4fbff"), 0.8, 8.0)
	_lamp(6.4, 1.4, 2.8, Color("f4fbff"), 0.7, 6.0)
	# reception and the waiting chairs
	_counter(1.9, 3.3, 3.0, 0.0, Color("f0f0ee"), Color("3dbf7a"), 1.05, 0.6)
	_k.box(Vector3(1.4, 1.24, 3.3), Vector3(0.44, 0.32, 0.05), Color("0c0d10"))
	_k.box(Vector3(1.4, 1.24, 3.27), Vector3(0.38, 0.26, 0.01), Color("9fd0ff"), 0.0, true)
	for i in 4:
		_chair(0.5, 4.5 + i * 0.6, PI / 2, Color("3dbf7a"))
	for i in 3:
		_chair(1.6 + i * 0.6, 6.55, PI, Color("3dbf7a"))
	_table(1.4, 5.3, 0.6, 0.9, 0.42, Color("e4e6e8"), 0.0, false)
	_k.box(Vector3(1.4, 0.46, 5.3), Vector3(0.3, 0.03, 0.4), Color("ff7ab8"))
	_plant(8.5, 6.4, 1.1)
	# a wall between the waiting room and the doctor's room, with a curtain for a door
	_k.box(Vector3(2.9, 0.7, 2.9), Vector3(5.4, 1.4, 0.08), Color("e4ebe7"))
	_k.box(Vector3(2.9, 1.42, 2.9), Vector3(5.5, 0.05, 0.12), Color("3dbf7a"))
	_k.solid(Vector3(2.9, 0.7, 2.9), Vector3(5.4, 1.4, 0.12))
	_k.box(Vector3(8.4, 0.7, 2.9), Vector3(1.2, 1.4, 0.08), Color("e4ebe7"))
	_k.solid(Vector3(8.4, 0.7, 2.9), Vector3(1.2, 1.4, 0.12))
	# the doctor's room: the couch, the desk, the cabinet, the chart
	_pen(3.2, 0.6)
	_b(Vector3(0, 0.62, 0), Vector3(2.0, 0.12, 0.75), Color("26282e"))
	_b(Vector3(0, 0.3, 0), Vector3(1.8, 0.56, 0.6), Color("d8dde2"))
	_b(Vector3(-0.75, 0.72, 0), Vector3(0.4, 0.08, 0.5), Color("f4f8ff"))
	_sol(Vector3.ZERO, Vector3(2.0, 0.7, 0.75))
	_table(6.4, 0.55, 1.5, 0.7, 0.74, Color("d8c8a8"))
	_chair(6.4, 1.3, PI, Color("26282e"))
	_stool(5.0, 1.4, Color("3dbf7a"), 0.5)
	_k.box(Vector3(6.1, 1.0, 0.4), Vector3(0.5, 0.36, 0.05), Color("0c0d10"))
	_k.box(Vector3(6.1, 1.0, 0.43), Vector3(0.44, 0.3, 0.01), Color("dff0ff"), 0.0, true)
	_shelf(8.7, 1.4, 1.8, -PI / 2, 1.9, false, [Color("f4f1e8"), Color("9fd0ff"), Color("bfe6d0"), Color("c8483c")])
	_poster(0, 1.1, 1.7, 0.6, 0.9, Color("f6f6f2"))
	for i in 5:
		_poster(0, 1.1, 2.02 - i * 0.16, 0.44 - i * 0.07, 0.06, Color("26282e"))
	_poster(3, 1.4, 1.7, 0.9, 0.7, Color("f2c8b8"))
	_poster(2, 7.2, 1.7, 1.3, 0.9, Color("bfe6d0"))
	_words("HINODE CLINIC", 1.9, 0.6, 3.62, 0.16, Color("1f8a5a"))
	_person("saeko", "Dr. Seiji Mizuno", 6.4, 1.75, "doctor of Hinode Clinic", "the only doctor of the small Hinode Clinic, which keeps late hours",
		{"skin": "#f6d3b3", "hair": "#2b2b33", "style": "short", "shirt": "#f4f8ff", "pants": "#3a4a5a", "dress": false})
	_spot("reception", 1.9, 4.2, "E · Ask at the reception", "Ask at the reception to see the doctor.", "ask at the reception of the small clinic to see the doctor", "A quiet neighbourhood clinic that keeps late hours; a bell on the counter, a few green chairs, old magazines.", 1.4)
	_spot("exam", 4.2, 1.55, "E · Sit on the examination couch", "Sit down on the examination couch.", "sit down on the examination couch in the doctor's room to be examined", "The doctor's room: a couch with fresh paper, a blood-pressure cuff, a desk full of charts.", 1.4)


func _room_koban(_h: String) -> void:
	_shell(6.0, 5.0, 2.7, "", Color("d4d7d4"), "", Color("eceeec"), 3.0, "the Lantern Street police box", 0.42, Color("f2f2f2"))
	_tiles(6.0, 5.0, Color("b4b8b4"), 0.5)
	_lamp(3.0, 2.4, 2.7, Color("f4fbff"), 1.0, 8.0)
	_counter(3.0, 2.2, 2.6, 0.0, Color("8a8f96"), Color("3a3d44"), 0.85, 0.8)
	_k.box(Vector3(2.4, 0.93, 2.2), Vector3(0.5, 0.04, 0.36), Color("f4f1e8"))
	_k.box(Vector3(3.6, 0.95, 2.1), Vector3(0.26, 0.1, 0.22), Color("26282e"))
	_k.cyl(Vector3(3.95, 1.0, 2.3), 0.07, 0.3, Color("3f9fd8"), true, Basis(), 8, 0.6)
	_chair(3.0, 1.35, 0.0, Color("26282e"))
	_chair(2.3, 3.2, PI, Color("5a5d63"))
	_chair(3.7, 3.2, PI, Color("5a5d63"))
	# lockers, a filing cabinet, the map of the district lit from behind, the notice board
	_pen(0.35, 1.0, PI / 2)
	_b(Vector3(0, 0.95, 0), Vector3(1.6, 1.9, 0.5), Color("6a7a8a"))
	for k in 4:
		_b(Vector3(-0.6 + k * 0.4, 0.95, 0.255), Vector3(0.36, 1.8, 0.01), Color("7a8a9a"))
	_sol(Vector3.ZERO, Vector3(1.6, 1.9, 0.5))
	_pen(5.65, 0.9, -PI / 2)
	_b(Vector3(0, 0.65, 0), Vector3(0.9, 1.3, 0.55), Color("8a8f96"))
	_sol(Vector3.ZERO, Vector3(0.9, 1.3, 0.55))
	_poster(0, 3.0, 1.75, 2.4, 1.3, Color("dfe8d8"), true)
	for i in 6:
		_k.box(Vector3(2.0 + i * 0.36, 1.75, 0.045), Vector3(0.03, 1.2, 0.01), Color("8a9a8a"))
	for i in 4:
		_k.box(Vector3(3.0, 1.3 + i * 0.3, 0.045), Vector3(2.3, 0.03, 0.01), Color("8a9a8a"))
	_k.box(Vector3(3.3, 1.6, 0.05), Vector3(0.1, 0.1, 0.02), Color("ff3a2e"), 0.0, true)
	_poster(1, 3.2, 1.6, 1.6, 1.0, Color("b08a5a"))
	for i in 6:
		_poster(1, 2.6 + (i % 3) * 0.5, 1.82 - (i / 3) * 0.44, 0.36, 0.36, Color("f4f1e8"))
	_k.box(Vector3(0.6, 0.5, 4.3), Vector3(0.5, 1.0, 0.5), Color("5a5d63"))
	_words("KOBAN", 3.0, 2.45, 0.06, 0.16, Color("26282e"))
	_person("daigo", "Officer Daigo Hara", 3.0, 1.2, "police officer of the Lantern Street police box", "the police officer on night duty at the police box by the station; he has walked this beat for years",
		{"skin": "#eec39a", "hair": "#1f1a17", "style": "short", "shirt": "#2f4a8a", "pants": "#1f2a44", "dress": false, "hat": "cap"})
	_spot("desk", 3.0, 3.2, "E · Speak at the desk", "Go up to the desk to report something.", "go up to the desk of the police box to report something or ask for help", "A small neighbourhood police box: one desk, a telephone, a lost-and-found ledger, an officer who has heard it all.", 1.4)
	_spot("map", 1.8, 0.9, "E · Study the map of the district", "Study the map of the district on the wall.", "study the big lit map of the district on the wall of the police box", "A map of the whole district, street by street, with a red mark for \"you are here\".", 1.3)
