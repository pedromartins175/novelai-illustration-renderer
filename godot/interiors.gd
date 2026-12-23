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
var marks := {}         # room → name → {pos: where one stands (in the world), face: the way one looks there, top: where a thing is put down}: what work.gd goes by
var machines := {}      # room → name → [its node, the prop when it stands still, the prop when it runs]
var _k: Kit
var _o := Vector3.ZERO
var _id := ""
var _name := ""
var _root: Node3D
var _p := Vector3.ZERO
var _r := 0.0
var _afloat: Array = []
var _hung: Array = []     # [node, room, wall (0 north, 1 east, 2 south, 3 west; 4 the ceiling; 5 across the room, then also: at which z)]
var _door_x := 0.0
var _wk := {}             # wall → the Kit of what is fixed to it (see _hung)
var _np := 0
var _np_id := ""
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
		_wk = {}
		_rng.seed = hash("room" + id)
		call("_room_" + id, hero_name)
		_door(_door_x)
		_k.commit(_root, 2.0)
		for w in _wk:
			var n := Node3D.new()
			_root.add_child(n)
			(_wk[w] as Kit).commit(n, 2.0)
			_hung.append([n, _id, w])


func _process(_dt: float) -> void: # (the ducks in the big bath, drifting on the spot)
	var t := Time.get_ticks_msec() / 1000.0
	# what hangs on a wall (or from the ceiling) is not drawn while the camera looks in from behind that wall
	var cam := get_viewport().get_camera_3d()
	if cam != null:
		for q in _hung:
			var room := rooms[q[1]] as Node3D
			if not room.visible:
				continue
			var c := cam.global_position - room.global_position
			var sz: Vector3 = zones[q[1]].size
			if q[2] == 5: # (what hangs across a room, at q[3]: gone while it is between the camera and you)
				(q[0] as Node3D).visible = (c.z > q[3]) == ((cam.get_parent() as Node3D).global_position.z - room.global_position.z > q[3])
				continue
			(q[0] as Node3D).visible = [c.z > 0.1, c.x < sz.x - 0.1, c.z < sz.z - 0.1, c.x > 0.1, c.y < sz.y - 0.65][q[2]]
	for i in _afloat.size():
		var d := _afloat[i] as Node3D
		d.position.y = 0.49 + sin(t * 1.7 + i * 2.1) * 0.008
		d.rotation = Vector3(sin(t * 1.4 + i) * 0.07, d.rotation.y + sin(t * 0.23 + i * 1.9) * 0.0025, cos(t * 1.2 + i) * 0.07)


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


## A place that has a name, for the work done here: where one stands, which way one looks, where a thing is put down.
func _mark(key: String, x: float, z: float, face := 0.0, top := Vector3.INF) -> void:
	if not marks.has(_id):
		marks[_id] = {}
	marks[_id][key] = {"pos": _o + Vector3(x, 0, z), "face": face, "top": _o + (top if top != Vector3.INF else Vector3(x, 0, z))}


## A machine that can be set running (machine()), standing by the pen.
func _machine(key: String, idle: String, busy: String) -> void:
	var n := AnimeProps.place(_root, idle, _p, _r)
	if not machines.has(_id):
		machines[_id] = {}
	machines[_id][key] = [n, idle, busy]


func machine(room: String, key: String, on: bool) -> void:
	var m: Array = machines.get(room, {}).get(key, [])
	if m.is_empty() or m[0] == null:
		return
	var ms := AnimeProps.meshes(m[2] if on else m[1])
	for i in mini((m[0] as Node3D).get_child_count(), ms.size()):
		((m[0] as Node3D).get_child(i) as MeshInstance3D).mesh = ms[i]


## A ready-made model from the player's asset pack, if they have it (see Assets): standing at x, z of the room.
func _asset(path: String, x: float, z: float, rot := 0.0, h := 0.0, y := 0.0) -> bool:
	return Assets.place(_root, path, Vector3(x, y, z), rot, h) != null


## One of the game's own props, standing by the pen (its place there, how it is turned besides, size, colour of its own).
func _prop(name: String, at := Vector3.ZERO, tint := Color.WHITE, scl := Vector3.ONE, turn := 0.0) -> void:
	AnimeProps.place(_root, name, _p + at.rotated(Vector3.UP, _r), _r + turn, scl, tint)


## The same by its place in the room.
func _put(name: String, x: float, y: float, z: float, rot := 0.0, tint := Color.WHITE, scl := Vector3.ONE) -> void:
	AnimeProps.place(_root, name, Vector3(x, y, z), rot, scl, tint)


func _mat(slot: String, tint: Color, flat: Color) -> Material:
	if slot != "":
		return town._photo(slot, tint)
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
		_on(4).box(Vector3(x, y - 0.04, z), Vector3(0.9, 0.05, 0.3), col.lerp(Color.WHITE, 0.5), 0.0, true)


## One of the game's props on a wall ("a": how far along it, y: how high) or, with 4, hanging from the ceiling at a, y (then: x, z).
func _wall(name: String, wall: int, a: float, y: float, tint := Color.WHITE, scl := Vector3.ONE) -> Node3D:
	var sz: Vector3 = zones[_id].size
	var pos: Vector3 = [Vector3(a, y, 0), Vector3(sz.x, y, a), Vector3(a, y, sz.z), Vector3(0, y, a), Vector3(a, sz.y, y)][wall]
	var n := AnimeProps.place(_root, name, pos, [0.0, -PI / 2, PI, PI / 2, 0.0][wall], scl, tint)
	if n != null:
		_hung.append([n, _id, wall])
	return n


const VIEW := "shader_type spatial;
render_mode unshaded, cull_back;
uniform vec2 size = vec2(1.6, 1.1);
uniform float glow = 1.0; // 1: night
varying vec3 dir;
float h(vec2 q) { q = fract(q * vec2(123.34, 456.21)); q += dot(q, q + 45.32); return fract(q.x * q.y); }
void vertex() { // the way one looks through the pane, in the pane's own directions
	dir = VERTEX - (inverse(MODEL_MATRIX) * vec4(CAMERA_POSITION_WORLD, 1.0)).xyz;
}
void fragment() {
	vec3 d = dir / max(-dir.z, 0.05);
	d.x = clamp(d.x, -2.0, 2.0) * 0.6;
	d.y = clamp(d.y, -1.0, 1.0) * 0.10; // (looked at from above, it still shows the sky)
	vec2 q = (UV - 0.5) * vec2(size.x, -size.y);
	vec2 sky = q + d.xy * 6.0; // (far away: it moves along with you)
	float up = clamp(0.4 + sky.y * 0.9, 0.0, 1.0);
	vec3 c = mix(mix(vec3(0.72, 0.90, 0.98), vec3(0.20, 0.52, 0.86), up), mix(vec3(0.16, 0.12, 0.34), vec3(0.020, 0.030, 0.110), up), glow);
	vec2 sun = sky - vec2(0.42, 0.24);
	c = mix(c, mix(vec3(1.0, 0.96, 0.80), vec3(1.0, 0.92, 0.62), glow), 1.0 - smoothstep(0.10, 0.108, length(sun)));
	vec2 s = floor(sky * 14.0);
	c = mix(c, vec3(1.0, 0.96, 0.85), glow * step(0.93, h(s)) * (1.0 - smoothstep(0.05, 0.09, length(fract(sky * 14.0) - 0.5))));
	float cl = sin(sky.x * 1.7 + TIME * 0.02) * 0.18 + sin(sky.x * 4.1) * 0.07;
	c = mix(c, mix(vec3(1.0), vec3(0.20, 0.18, 0.40), glow), smoothstep(0.02, 0.0, abs(sky.y - 0.38 - cl * 0.2) - 0.03 - cl * 0.16) * 0.8);
	for (int i = 0; i < 2; i++) { // two rows of houses, the nearer one lower and darker
		float fi = float(i);
		vec2 p = q + d.xy * (5.0 - fi * 2.6) + vec2(fi * 7.3, 0.0);
		float w = 0.42 + fi * 0.26;
		float id = floor(p.x / w);
		float top = -0.05 + h(vec2(id, 3.0 + fi)) * 0.42 - fi * 0.42;
		float inside = step(p.y, top);
		vec3 wall = mix(mix(vec3(0.46, 0.60, 0.76), vec3(0.72, 0.50, 0.44), fi), mix(vec3(0.075, 0.075, 0.190), vec3(0.030, 0.026, 0.080), fi), glow);
		vec2 g = vec2(fract(p.x / w) * 4.0, p.y * (8.0 - fi * 2.0));
		vec2 f = fract(g);
		float pane = step(0.25, f.x) * step(f.x, 0.75) * step(0.25, f.y) * step(f.y, 0.80) * step(p.y, top - 0.05);
		vec3 lit = mix(wall * 0.72, mix(vec3(0.05, 0.05, 0.12), vec3(1.0, 0.72, 0.32), step(0.52, h(floor(g) + id * 7.0 + fi))), glow);
		c = mix(c, mix(wall, lit, pane), inside);
		c = mix(c, vec3(0.02, 0.02, 0.06), (1.0 - smoothstep(0.006, 0.011, abs(p.y - top))) * 0.8);
	}
	vec2 st = UV * size; // two streaks on the glass
	float k = st.x + st.y * 0.8;
	c = mix(c, vec3(1.0), (step(0.62, k) * step(k, 0.74) + step(0.79, k) * step(k, 0.83)) * mix(0.16, 0.06, glow));
	ALBEDO = c;
}
"


## A window with its curtains, and the town behind it: by day, by night (AnimeProps turns it with the hour).
func _window(wall: int, a: float, y: float, sx: float, cloth: Color) -> void:
	_wall("home_window", wall, a, y, cloth, Vector3(sx, 1, 1))
	_view(wall, a, y, Vector2(1.6 * sx, 1.1))


func _view(wall: int, a: float, y: float, size: Vector2) -> void:
	var q := QuadMesh.new()
	q.size = size
	var m := AnimeProps._mat(VIEW)
	m.set_shader_parameter("size", q.size)
	AnimeProps.views.append(m)
	var sz: Vector3 = zones[_id].size
	var mi := town._mesh(_root, q, m, [Vector3(a, y, 0.012), Vector3(sz.x - 0.012, y, a), Vector3(a, y, sz.z - 0.012), Vector3(0.012, y, a)][wall])
	mi.rotation.y = [0.0, -PI / 2, PI, PI / 2][wall]
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF


## Boards along the foot of all four walls, with a rail on top; like the walls, seen from the inside only.
func _wainscot(h: float, boards: Color, rail: Color) -> void:
	var sz: Vector3 = zones[_id].size
	for i in 4:
		var ln: float = sz.x if i % 2 == 0 else sz.z
		for k in 2:
			var q := QuadMesh.new()
			q.size = Vector2(ln, h if k == 0 else 0.07)
			var o := 0.006 + k * 0.003
			var yy: float = h / 2.0 if k == 0 else h
			var mi := town._mesh(_root, q, town._photo("boards", boards) if k == 0 else town._std(rail, 0.9),
				[Vector3(sz.x / 2, yy, o), Vector3(sz.x - o, yy, sz.z / 2), Vector3(sz.x / 2, yy, sz.z - o), Vector3(o, yy, sz.z / 2)][i])
			mi.rotation.y = [0.0, -PI / 2, PI, PI / 2][i]


## The room itself: floor, four walls, ceiling, the dark around it, the way out (in the south wall), and its record.
func _shell(w: float, d: float, h: float, floor_slot: String, floor_tint: Color, wall_slot: String, wall_tint: Color, door_x: float, place: String, amb := 0.45, ceil := Color("e9e6df")) -> void:
	_name = place
	var fm := _mat(floor_slot, floor_tint, floor_tint if floor_slot == "" else floor_tint.darkened(0.35))
	var wm := _mat("boards" if wall_slot.begins_with("wood") else wall_slot, wall_tint, wall_tint if wall_slot == "" else wall_tint.darkened(0.15))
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
	_door_x = door_x
	_pen(door_x, d - 0.07)
	var own: bool = _id == "home"
	var frame := _on(2)
	for q in [[Vector3(-0.62, 1.1, 0), Vector3(0.1, 2.2, 0.14)], [Vector3(0.62, 1.1, 0), Vector3(0.1, 2.2, 0.14)], [Vector3(0, 2.22, 0), Vector3(1.34, 0.1, 0.14)]]:
		frame.box(_p + q[0], q[1], {"home": Color("b9804f"), "mart": Color("23955a"), "clinic": Color("e3b985"), "koban": Color("3f5c8a"), "karaoke": Color("6a4fc0"), "sento": Color("8a5a3c")}.get(_id, Color("26221e")))
	if _id != "home": # (the green sign over the way out: not in one's own house)
		frame.box(_p + Vector3(0, 2.42, -0.02), Vector3(0.5, 0.16, 0.04), Color("3dff9e"), 0.0, true)
	_b(Vector3(0, 0.012, -0.55), Vector3(1.1, 0.02, 0.6), Color("d9a066") if own else Color("5a4636"))
	zones[_id] = {"kind": "in", "y": _o.y, "rects": [Rect2(_o.x + 0.4, _o.z + 0.4, w - 0.8, d - 0.8)], "spawn": _o + Vector3(door_x, 0, d - 1.25), "amb": amb, "name": place, "size": Vector3(w, h, d)}
	spots.append({"id": _id + ".out", "zone": _id, "pos": _o + Vector3(door_x, 0, d - 0.6), "label": "E · Go back out", "kind": "exit", "r": 1.3})


## The leaf of the door out, as each place has it.
func _door(door_x: float) -> void:
	if _id != "home":
		_hang(2, door_x, 1.085, 1.14, {"mart": "in_door_mart", "clinic": "in_door_clinic", "koban": "in_door_koban", "laundry": "in_door_glass", "arcade": "in_door_glass", "karaoke": "in_door_karaoke", "sento": "in_door_sento"}.get(_id, "in_door_wood"))


## A shop window: the town behind a plain pane in its frame ("w" by "h" metres).
func _pane(wall: int, a: float, y: float, w: float, h: float, frame: Color) -> void:
	_view(wall, a, y, Vector2(w, h))
	var sz: Vector3 = zones[_id].size
	var put := func(da: float, dy: float, sa: float, sy: float) -> void:
		var side: bool = wall % 2 == 1
		var at: Vector3 = [Vector3(a + da, y + dy, 0.03), Vector3(sz.x - 0.03, y + dy, a + da), Vector3(a + da, y + dy, sz.z - 0.03), Vector3(0.03, y + dy, a + da)][wall]
		_on(wall).box(at, Vector3(0.06, sy, sa) if side else Vector3(sa, sy, 0.06), frame)
	put.call(0.0, h / 2, w + 0.12, 0.07)
	put.call(0.0, -h / 2, w + 0.12, 0.09)
	var n := maxi(1, int(round(w / 1.3)))
	for i in n + 1:
		put.call(-w / 2 + w * i / n, 0.0, 0.07, h)


## A coloured band along the north, east and west walls (like them, seen from the inside only).
func _band(y: float, h: float, col: Color) -> void:
	var sz: Vector3 = zones[_id].size
	for i in [0, 1, 3]:
		var q := QuadMesh.new()
		q.size = Vector2(sz.x if i == 0 else sz.z, h)
		var mi := town._mesh(_root, q, town._std(col, 0.9), [Vector3(sz.x / 2, y, 0.007), Vector3(sz.x - 0.007, y, sz.z / 2), Vector3.ZERO, Vector3(0.007, y, sz.z / 2)][i])
		mi.rotation.y = [0.0, -PI / 2, PI, PI / 2][i]


## A sign hung over an aisle, with its word on both sides.
func _aisle(x: float, z: float, word: String, col: Color) -> void:
	var n := _wall("hang_sign", 4, x, z, col)
	if n != null:
		for k in 2:
			Kit.words(n, word, Vector3(0, -0.42, 0.034 if k == 0 else -0.034), 0.19, Color("39415e"), 0.0 if k == 0 else PI, Color("fff6e4"))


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
	_prop("chair", Vector3.ZERO, col.lightened(0.18))


## (face: the way someone sitting on it looks, when the stool stands at something – a counter; otherwise the way they came)
func _stool(x: float, z: float, col: Color, h := 0.62, face := NAN) -> void:
	_pen(x, z)
	seats.append({"zone": _id, "pos": _o + Vector3(x, 0, z), "h": h + 0.035, "rot": face, "out": 0.0, "what": "stool"})
	_prop("stool", Vector3.ZERO, col.lightened(0.15), Vector3(1, h + 0.035, 1))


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
	_prop("shrub_tall", Vector3.ZERO, Color.WHITE, Vector3.ONE * s, x)


## A picture, a poster or a notice on a wall: 0 north, 1 east, 2 south, 3 west.
## Boxes for what is fixed to a wall (0 – 3) or the ceiling (4): they go when the camera looks in from behind it.
func _on(wall: int) -> Kit:
	if not _wk.has(wall):
		_wk[wall] = Kit.new()
	return _wk[wall]


func _poster(wall: int, a: float, y: float, w: float, h: float, col: Color, glow := false) -> void:
	var sz: Vector3 = zones[_id].size
	_np = _np + 1 if _np_id == _id else 0 # (each a hair in front of the one before: papers on a board)
	_np_id = _id
	var out := 0.025 + _np * 0.0015
	match wall:
		0: _on(wall).box(Vector3(a, y, out), Vector3(w, h, 0.03), col, 0.0, glow)
		2: _on(wall).box(Vector3(a, y, sz.z - out), Vector3(w, h, 0.03), col, 0.0, glow)
		3: _on(wall).box(Vector3(out, y, a), Vector3(0.03, h, w), col, 0.0, glow)
		1: _on(wall).box(Vector3(sz.x - out, y, a), Vector3(0.03, h, w), col, 0.0, glow)


## A drawing on a wall (signs/<name>.png, made by tools/signs), "w" metres wide: a picture in its frame, or a sign lit from inside.
func _hang(wall: int, a: float, y: float, w: float, art: String, lit := false) -> void:
	var tex: Texture2D = load("res://signs/%s.png" % art)
	var sz: Vector3 = zones[_id].size
	var q := QuadMesh.new()
	q.size = Vector2(w, w * tex.get_height() / tex.get_width())
	var rot: float = [0.0, -PI / 2, PI, PI / 2][wall]
	for i in 5: # (its own outline in the dark a few times behind it: the thickness)
		var front := i == 4
		var out := 0.012 + i * 0.010
		var mi := MeshInstance3D.new()
		mi.mesh = q
		if front and not lit:
			var m := StandardMaterial3D.new()
			m.albedo_texture = tex
			m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
			m.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
			m.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
			m.emission_enabled = true # (a little light of its own, or a dim room swallows it)
			m.emission_texture = tex
			m.emission_energy_multiplier = 0.28
			mi.material_override = m
		else:
			var m := ShaderMaterial.new()
			m.shader = town._sign_code
			m.set_shader_parameter("art", tex)
			m.set_shader_parameter("back", 0.0 if front else 1.0)
			mi.material_override = m
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.position = [Vector3(a, y, out), Vector3(sz.x - out, y, a), Vector3(a, y, sz.z - out), Vector3(out, y, a)][wall]
		mi.rotation.y = rot
		_root.add_child(mi)


func _words(text: String, x: float, y: float, z: float, hgt: float, col: Color, rot := 0.0) -> void:
	Kit.words(_root, text, Vector3(x, y, z), hgt, col, rot)


# ---- the rooms ----
func _room_home(hero_name: String) -> void:
	_shell(8.0, 7.0, 2.7, "wood_a", Color("e6cfae"), "", Color("c3d8da"), 5.6, (hero_name + "'s home") if hero_name != "" else "your home", 0.33)
	_wainscot(0.92, Color("fbf3e4"), Color("b9804f"))
	_lamp(3.3, 4.0, 2.3, Color("ffdcaa"), 0.85, 8.5, false)
	_lamp(6.2, 4.2, 2.6, Color("ffe0b8"), 0.55, 7.0, false)
	_lamp(2.3, 0.9, 1.5, Color("ffc98a"), 0.55, 3.6, false)
	_lamp(6.4, 1.0, 1.7, Color("ffe0b4"), 0.45, 3.5, false)
	_wall("paper_lamp", 4, 3.3, 4.0)
	# the entrance: tiles a step lower, shoes, umbrellas, a cupboard with a mirror over it, coats on their hooks
	var tl := PlaneMesh.new()
	tl.size = Vector2(3.4, 1.4)
	town._mesh(_root, tl, _mat("pave_a", Color("b9c6d6"), Color("8a94a4")), Vector3(6.3, 0.006, 6.3))
	_k.box(Vector3(6.3, 0.035, 5.6), Vector3(3.4, 0.07, 0.1), Color("b9804f"))
	_k.box(Vector3(4.6, 0.035, 6.28), Vector3(0.1, 0.07, 1.44), Color("b9804f"))
	_put("shoes", 6.75, 0.0, 5.92)
	_put("umbrella_stand", 4.85, 0.0, 6.72)
	_put("shoe_cabinet", 7.77, 0.0, 6.0, -PI / 2)
	_k.solid(Vector3(7.77, 0.45, 6.0), Vector3(0.36, 0.9, 1.05))
	_wall("wall_mirror", 1, 6.0, 1.78)
	_wall("coat_hooks", 2, 6.95, 1.72)
	_hang(2, 5.6, 1.09, 1.14, "in_door")
	# the kitchen along the west wall
	_pen(0.38, 4.6, PI / 2)
	_prop("home_kitchen")
	_prop("kitchen_top", Vector3(0, 0.908, 0))
	_sol(Vector3.ZERO, Vector3(3.2, 0.92, 0.66))
	_wall("home_cupboards", 3, 4.6, 0.0)
	_pen(0.42, 2.5, PI / 2)
	_prop("fridge_home")
	_sol(Vector3.ZERO, Vector3(0.7, 1.8, 0.68))
	# the living room: a heated table under its quilt, cushions, the sofa, the television
	_put("home_rug", 3.3, 0.0, 4.0)
	_put("kotatsu", 3.3, 0.02, 4.0)
	_k.solid(Vector3(3.3, 0.2, 4.0), Vector3(1.5, 0.4, 1.15))
	_put("zabuton", 1.98, 0.02, 4.05, 0.1, Color("4f8ad6"))
	_put("zabuton", 4.62, 0.02, 3.95, -0.12, Color("ffc93c"))
	_put("zabuton", 3.2, 0.02, 5.05, 0.05, Color("e8806a"))
	_pen(3.3, 6.45, PI)
	_prop("sofa", Vector3.ZERO, Color("a58fe6"))
	_sol(Vector3.ZERO, Vector3(2.0, 0.8, 0.8))
	for sx in [2.75, 3.5]:
		seats.append({"zone": _id, "pos": _o + Vector3(sx, 0, 6.38), "h": 0.47, "rot": PI, "out": 0.75, "what": "sofa"})
	_hang(2, 3.3, 1.62, 0.78, "in_roofs")
	_plant(1.7, 6.5, 1.0)
	_pen(3.3, 2.2)
	_prop("tv_set")
	_sol(Vector3.ZERO, Vector3(1.6, 0.9, 0.4))
	# by the big window: a mat to stretch on
	_put("yoga_corner", 6.95, 0.0, 3.2, PI / 2)
	_window(1, 3.2, 1.55, 1.0, Color("a58fe6"))
	_wall("home_aircon", 1, 5.0, 2.4)
	_plant(7.5, 1.72, 0.9)
	# a paper screen, and behind it the bed, a rail of clothes, the books, the desk
	_put("shoji_screen", 3.0, 0.0, 1.9)
	_k.solid(Vector3(3.0, 0.75, 1.9), Vector3(4.2, 1.5, 0.1))
	_pen(1.17, 0.74)
	_prop("home_bed")
	_sol(Vector3.ZERO, Vector3(2.05, 0.55, 1.2))
	_put("night_table", 2.45, 0.0, 0.24)
	_k.solid(Vector3(2.45, 0.25, 0.24), Vector3(0.42, 0.5, 0.38))
	_wall("fairy_lights", 0, 1.3, 2.2)
	_window(3, 0.74, 1.72, 0.5, Color("f2a0b8"))
	_put("clothes_rack", 3.14, 0.0, 0.32)
	_put("home_books", 4.42, 0.0, 0.18)
	_k.solid(Vector3(4.42, 0.97, 0.18), Vector3(1.5, 1.95, 0.36))
	_hang(0, 5.5, 1.62, 0.46, "in_koi")
	_put("home_desk", 6.65, 0.0, 0.40)
	_k.solid(Vector3(6.65, 0.37, 0.40), Vector3(1.55, 0.74, 0.68))
	_chair(6.55, 1.2, PI, Color("8a6fd6"))
	_put("desk_pc", 6.72, 0.74, 0.42)
	_put("desk_lamp", 7.28, 0.74, 0.32, 0.3)
	_wall("peg_board", 0, 6.65, 1.72)
	_spot("bed", 1.6, 1.4, "E · Go to bed", "Go to bed.", "lie down in their own bed at home and sleep", "The day ends here; the story may skip to the next morning, or a dream, or a knock on the door.", 1.5)
	_spot("kitchen", 1.25, 4.6, "E · Cook something", "Cook something in the kitchen.", "cook a simple meal in the small kitchen at home", "A small kitchen with a hob, a sink and a fridge that may or may not have what is needed.", 1.5)
	_spot("desk", 6.6, 1.45, "E · Sit at the desk", "Sit down at the desk.", "sit down at the desk at home, with the computer and their own things", "A desk with a computer, notes and letters; a good place to think, write or look something up.", 1.4)


func _room_mart(_h: String) -> void:
	_shell(12.0, 9.0, 3.1, "", Color("f1ede4"), "", Color("e6ebe6"), 6.0, "Mimasu Mart", 0.34, Color("f2f2ee"))
	_tiles(12.0, 9.0, Color("d3cdc0"))
	for x in [2.5, 6.0, 9.5]:
		for z in [2.6, 6.2]:
			_lamp(x, z, 3.1, Color("fff6e6"), 0.46, 8.0)
	_band(2.86, 0.16, Color("2fbf6a"))
	_band(2.72, 0.08, Color("ffffff"))
	_band(2.62, 0.10, Color("ff8a3d"))
	# the fridges along the north wall
	for i in 7:
		_pen(1.0 + i * 1.5, 0.36)
		_prop("cooler")
	_k.solid(Vector3(6.0, 1.05, 0.36), Vector3(10.6, 2.1, 0.7))
	# three double rows of shelves, an offer at each end, and one along the west wall
	var goods := [[["goods_chips", "goods_candy", "goods_chips"], ["goods_candy", "goods_chips", "goods_bread"]],
		[["goods_noodles", "goods_bread", "goods_noodles"], ["goods_bread", "goods_noodles", "goods_candy"]],
		[["goods_drinks", "goods_home", "goods_drinks"], ["goods_home", "goods_drinks", "goods_chips"]]]
	for i in 3:
		var x: float = [2.2, 4.6, 7.0][i]
		for side in 2:
			for k in 3:
				_put(goods[i][side][k], x, 0.0, 3.1 + k * 1.2, PI / 2 if side == 0 else -PI / 2)
		_put("shelf_end", x, 0.0, 6.12)
		_put("shelf_end", x, 0.0, 2.48, PI)
		_k.solid(Vector3(x, 0.78, 4.3), Vector3(0.92, 1.56, 4.44))
		_aisle(x, 4.3, ["SNACKS", "NOODLES", "DRINKS"][i], [Color("ff8a3d"), Color("f2606a"), Color("4f9fe0")][i])
	for k in 4:
		_put(["goods_home", "goods_candy", "goods_noodles", "goods_home"][k], 0.02, 0.0, 2.6 + k * 1.2, PI / 2)
	_k.solid(Vector3(0.24, 0.75, 4.4), Vector3(0.46, 1.5, 4.8))
	# the counter by the door, the till, the hot case, shelves behind
	_pen(9.9, 5.2, -PI / 2)
	_prop("mart_counter")
	_sol(Vector3.ZERO, Vector3(3.4, 0.95, 0.75))
	_pen(9.9, 5.2, PI / 2)
	_prop("till", Vector3(-1.05, 0.95, 0))
	_prop("hot_case", Vector3(0.72, 0.95, 0), Color.WHITE, Vector3.ONE, PI)
	_put("back_shelf", 11.98, 0.0, 5.2, -PI / 2)
	_k.solid(Vector3(11.8, 1.05, 5.2), Vector3(0.36, 2.1, 3.2))
	# magazines under the front window, baskets by the door, the copier and the cash machine
	_put("magazine_rack", 2.6, 0.0, 8.98, PI)
	_k.solid(Vector3(2.6, 0.62, 8.74), Vector3(3.4, 1.25, 0.48))
	_put("basket_stack", 4.72, 0.0, 8.7)
	_k.solid(Vector3(4.72, 0.3, 8.7), Vector3(0.46, 0.6, 0.36))
	_pen(9.3, 8.5, PI)
	_prop("copier")
	_sol(Vector3.ZERO, Vector3(0.9, 1.1, 0.7))
	_asset("ProvincialCity/Prefabs/Trash_Can", 7.9, 8.5, 0.0, 0.7)
	_pen(10.6, 8.5, PI)
	_prop("atm")
	_sol(Vector3.ZERO, Vector3(0.7, 1.6, 0.6))
	_pane(2, 2.6, 2.02, 3.9, 1.25, Color("23955a"))
	_pane(2, 9.2, 2.2, 3.9, 0.9, Color("23955a"))
	_hang(1, 2.1, 1.75, 1.5, "in_onigiri")
	_hang(1, 7.85, 1.75, 1.35, "in_coffee")
	_hang(3, 3.2, 2.05, 1.1, "in_coffee")
	_hang(3, 5.6, 2.05, 1.1, "in_onigiri")
	_wall("wall_clock", 1, 3.2, 2.3)
	_person("daichi", "Daichi Mori", 10.9, 5.2, "clerk of Mimasu Mart", "the new clerk at the till of Mimasu Mart, the convenience store",
		{"skin": "#eec39a", "hair": "#1f1a17", "style": "short", "shirt": "#2fbf6a", "pants": "#2b2f3a", "dress": false})
	_spot("shelves", 3.4, 4.3, "E · Look along the shelves", "Look along the shelves.", "walk along the shelves of the convenience store, looking for something to buy", "Shelves of snacks, instant noodles, bread, toiletries and small things for every need.", 1.6)
	_spot("fridge", 5.0, 1.45, "E · Take a drink from the fridges", "Take a drink from the fridges.", "open one of the fridges of the convenience store and pick a drink", "Tall glass fridges of tea, coffee, soda, beer and chilled meals, humming in white light.", 1.5)
	_spot("mags", 2.6, 7.9, "E · Read the magazines", "Stand at the magazine rack and read.", "stand at the magazine rack by the window of the convenience store and leaf through a magazine", "Magazines and manga along the front window; from here you see the street, and the street sees you.", 1.4)
	for i in 3:
		_mark("cust.%d" % i, 9.05, [6.25, 5.3, 4.35][i], PI / 2, Vector3(9.8, 0.95, [6.25, 5.3, 4.35][i]))
	_mark("till", 10.75, 6.25, -PI / 2, Vector3(9.9, 1.25, 6.25))
	_mark("hot", 10.75, 4.48, -PI / 2, Vector3(9.9, 1.4, 4.48))
	for q in [["tea", 2.5], ["coffee", 5.5], ["lunch", 8.5]]:
		_mark(q[0], q[1], 1.3, PI, Vector3(q[1], 1.5, 0.6))
	_mark("mags", 2.6, 8.0, 0.0, Vector3(2.6, 1.1, 8.7))
	_mark("chips", 3.35, 3.1, -PI / 2, Vector3(2.5, 1.3, 3.1))
	_mark("bread", 3.45, 5.5, PI / 2, Vector3(4.3, 1.3, 3.1 + 2.4))
	_mark("noodles", 5.75, 5.5, -PI / 2, Vector3(4.9, 1.3, 5.5))
	_mark("home", 8.15, 4.3, -PI / 2, Vector3(7.3, 1.3, 4.3))
	_mark("box", 5.6, 8.1, 0.0, Vector3(5.35, 0.0, 8.6))
	_mark("stock", 0.95, 4.4, -PI / 2, Vector3(0.3, 1.3, 4.4))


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
		_put("beer", 2.2 + i * 1.7, 1.08, 1.98, i * 1.1)
	_pen(9.0, 0.9)
	_prop("keg")
	_prop("crate_beer", Vector3(0.1, 0, 0.75), Color("f0b84a"))
	_prop("crate_beer", Vector3(0.13, 0.3, 0.75), Color("e2585c"))
	_sol(Vector3.ZERO, Vector3(0.7, 1.1, 0.7))
	# the room: tables for two along the walls, tables for four in the middle, two more beside the counter
	var wood := Color("4a3020")
	var seat := Color("3a2618")
	for q in [[1.6, 5.2], [1.6, 7.6], [13.4, 5.4], [13.4, 7.8], [11.0, 1.7], [13.3, 1.7]]: # for two
		_table(q[0], q[1], 0.8, 0.8, 0.72, wood)
		_chair(q[0], q[1] - 0.72, 0.0, seat)
		_chair(q[0], q[1] + 0.72, PI, seat)
		_put("table_lamp", q[0], 0.72, q[1], 0.0, Color("ffb060"))
	for q in [[4.6, 5.6], [4.4, 8.6], [10.4, 5.4], [10.6, 8.5]]: # for four
		_table(q[0], q[1], 1.3, 0.9, 0.72, wood)
		for sx in [-0.38, 0.38]:
			_chair(q[0] + sx, q[1] - 0.78, 0.0, seat)
			_chair(q[0] + sx, q[1] + 0.78, PI, seat)
		_put("table_lamp", q[0], 0.72, q[1], 0.0, Color("ffb060"))
		_put("beer", q[0] + 0.35, 0.72, q[1] + 0.15)
	_table(1.5, 9.9, 0.9, 0.9, 0.72, wood)                                        # the corner table
	_chair(1.5 + 0.78, 9.9, -PI / 2, seat)
	_chair(1.5, 9.9 - 0.78, 0.0, seat)
	_put("table_lamp", 1.5, 0.72, 9.9, 0.0, Color("7f9aff"))
	_plant(14.3, 10.3, 1.1)
	_plant(0.7, 3.9, 0.9)
	# red lanterns, a lucky cat, the menu on wooden slats
	for x in [1.5, 4.5, 7.5, 10.5, 13.5]:
		_hung.append([AnimeProps.place(_root, "lantern", Vector3(x, 2.3, 3.9), 0.0, Vector3.ONE * 1.4, Color("ff5a40")), _id, 4])
	for x in [4.5, 10.5]:
		_hung.append([AnimeProps.place(_root, "lantern", Vector3(x, 2.3, 7.2), 0.0, Vector3.ONE * 1.4, Color("ff5a40")), _id, 4])
	_put("lucky_cat", 8.1, 1.08, 1.9)
	_hang(1, 2.3, 1.75, 1.5, "in_moon")
	_hang(1, 4.5, 1.72, 0.95, "in_koi")
	_hang(1, 6.6, 1.75, 1.3, "in_cat")
	_hang(1, 8.8, 1.75, 1.5, "in_alley")
	_neon_light(3, 5.55, 1.86, Vector2(5.4, 3.6), Color("3f6dff")) # the bar's own neon: its light on the wall, a painted board, the tubes before it
	_hang(3, 5.55, 1.86, 2.5, "in_blue_hour")
	_wall("neon_blue_hour", 3, 5.55, 1.86)
	_lamp(0.8, 5.55, 2.2, Color("5a86ff"), 1.1, 3.6, false)
	_hang(2, 3.0, 1.7, 1.0, "in_sax")
	_person("hugo", "Hugo Tanabe", 7.44, 2.95, "regular of Blue Hour Bar", "a taxi driver off shift; he drinks one slow beer at the end of the counter of Blue Hour Bar every night",
		{"skin": "#d9a577", "hair": "#2b2b33", "style": "short", "shirt": "#4a4f5a", "pants": "#23252b", "dress": false, "beard": true})
	_spot("counter", 3.1, 3.3, "E · Sit at the counter", "Sit at the counter and order a drink.", "sit down at the counter of the bar and order a drink", "A long dark counter, back-lit bottles, a few regulars; whoever tends the bar tonight hears everything.", 1.5)
	_spot("table", 2.4, 9.0, "E · Take the corner table", "Take the table in the corner.", "sit down at the quiet corner table of the bar", "A small table in the blue corner of a room full of tables, away from the counter; a place for a private talk or for watching the room.", 1.3)
	for i in 3: # (who comes for lunch waits by the door to be shown to a table)
		_mark("queue.%d" % i, [6.5, 8.6, 7.5][i], [9.2, 9.2, 8.2][i], PI)
	var at := [[4.6, 5.6, -0.38, 0.78], [10.4, 5.4, -0.38, 0.78], [4.4, 8.6, -0.38, 0.78], [10.6, 8.5, -0.38, 0.78], [1.6, 5.2, 0.0, 0.72], [13.4, 5.4, 0.0, 0.72]]
	for i in at.size():
		var q: Array = at[i]
		_mark("seat.%d" % i, q[0] + q[2], q[1] - q[3] - 0.5, 0.0, Vector3(q[0] + q[2], 0.465, q[1] - q[3] + 0.04))
		_mark("dish.%d" % i, q[0] + q[2], q[1] + 0.2, PI, Vector3(q[0] + q[2], 0.72, q[1] - 0.22))
	_mark("tap", 9.0, 2.35, -PI / 2, Vector3(7.75, 1.08, 1.95))
	_mark("hatch", 3.12, 2.95, PI, Vector3(3.3, 1.08, 1.98))
	_mark("sink", 5.28, 2.95, PI, Vector3(5.28, 1.08, 1.98))


const TILED := "shader_type spatial;
render_mode cull_back;
#include \"res://drawn.gdshaderinc\"
uniform vec2 size = vec2(14.0, 10.0);
uniform vec2 cell = vec2(0.5);
uniform vec3 a : source_color = vec3(1.0);
uniform vec3 b : source_color = vec3(0.8);
uniform vec3 rim : source_color = vec3(0.5);
uniform float edge_of = 0.0; // how wide a border of the third colour runs round it
void fragment() {
	vec2 p = UV * size;
	float px = max(length(fwidth(p)) * 0.7, 1e-4);
	vec2 id = floor(p / cell + 0.001);
	vec3 c = mod(id.x + id.y, 2.0) < 0.5 ? a : b;
	vec2 m = min(p, size - p);
	float d = min(m.x, m.y);
	if (edge_of > 0.0) {
		c = mix(c, rim, 1.0 - step(edge_of, d));
	}
	c = tones(c, 0.24 + 0.72 * h21(id + 3.0));
	vec2 f = (fract(p / cell) - 0.5) * cell; // a gleam on some of them
	float k = f.x + f.y;
	c = mix(c, pale(c, 0.55), step(0.84, h21(id + 9.0)) * step(abs(f.x), cell.x * 0.36) * step(abs(f.y), cell.y * 0.36) * max(ln(k, cell.x * 0.045, px), ln(k - cell.x * 0.22, cell.x * 0.016, px)));
	vec2 g = grid(p, cell);
	c = mix(c, deep(rim, 0.25), 0.7 * max(ln(g.x, cell.x * 0.016, px), ln(g.y, cell.x * 0.016, px)));
	ALBEDO = c;
	ROUGHNESS = 0.95;
	SPECULAR = 0.1;
}
#include \"res://lit.gdshaderinc\"
"


## Tiles in two colours: laid over the floor (wall -1) or along a wall, "h" high.
func _tiled(wall: int, h: float, cell: Vector2, a: Color, b: Color, rim: Color, border := 0.0) -> void:
	var sz: Vector3 = zones[_id].size
	var m := AnimeProps._mat(TILED)
	var s := Vector2(sz.x, sz.z) if wall < 0 else Vector2(sz.x if wall % 2 == 0 else sz.z, h)
	for q in [["size", s], ["cell", cell], ["a", a], ["b", b], ["rim", rim], ["edge_of", border]]:
		m.set_shader_parameter(q[0], q[1])
	var mi: MeshInstance3D
	if wall < 0:
		var pl := PlaneMesh.new()
		pl.size = s
		mi = town._mesh(_root, pl, m, Vector3(sz.x / 2, 0.004, sz.z / 2))
	else:
		var qm := QuadMesh.new()
		qm.size = s
		mi = town._mesh(_root, qm, m, [Vector3(sz.x / 2, h / 2, 0.006), Vector3(sz.x - 0.006, h / 2, sz.z / 2), Vector3(sz.x / 2, h / 2, sz.z - 0.006), Vector3(0.006, h / 2, sz.z / 2)][wall])
		mi.rotation.y = [0.0, -PI / 2, PI, PI / 2][wall]
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF


## The light a neon sign throws on the wall behind it: added to what is there, in a few steps, like everything drawn here.
func _neon_light(wall: int, a: float, y: float, size: Vector2, col: Color) -> void:
	var sz: Vector3 = zones[_id].size
	var m := AnimeProps._mat("shader_type spatial;
render_mode unshaded, blend_add, cull_back, shadows_disabled;
uniform vec3 col : source_color;
void fragment() {
	vec2 p = (UV - 0.5) * 2.0;
	float d = pow(pow(abs(p.x), 3.0) + pow(abs(p.y), 3.0), 1.0 / 3.0);
	float k = 0.0;
	for (int i = 0; i < 4; i++) { k += 1.0 - smoothstep(0.0, 0.03, d - 0.95 + float(i) * 0.13); }
	ALBEDO = col * k * 0.045;
}
")
	m.set_shader_parameter("col", col)
	var q := QuadMesh.new()
	q.size = Vector2(size.x, minf(size.y, 2.0 * minf(y, sz.y - y) + 0.0))
	var mi := town._mesh(_root, q, m, [Vector3(a, y, 0.009), Vector3(sz.x - 0.009, y, a), Vector3(a, y, sz.z - 0.009), Vector3(0.009, y, a)][wall])
	mi.rotation.y = [0.0, -PI / 2, PI, PI / 2][wall]
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF


func _room_laundry(_h: String) -> void:
	_shell(14.0, 10.0, 3.1, "", Color("e8eef0"), "", Color("f3efe2"), 7.0, "Awa Coin Laundry", 0.36, Color("f4f4f0"))
	_tiled(-1, 0.0, Vector2(0.5, 0.5), Color("f6f2e6"), Color("a9dbe2"), Color("4fa9bd"), 0.5)
	for w in 4:
		_tiled(w, 1.2, Vector2(0.2, 0.2), Color("bfe6ea"), Color("b2dfe5"), Color("4fa9bd"))
	_band(1.23, 0.07, Color("ffd257"))
	for q in [[3.5, 3.0], [10.5, 3.0], [3.5, 7.2], [10.5, 7.2]]:
		_lamp(q[0], q[1], 3.1, Color("fff8ea"), 0.55, 8.0)
	# washers along the west wall, dryers (two high) along the north: the lower ones are those one works with
	for i in 6:
		var z := 1.6 + i * 0.95
		_pen(0.42, z, PI / 2)
		_machine("washer.%d" % i, "washer", "washer_on")
		_mark("washer.%d" % i, 1.45, z, -PI / 2, Vector3(0.42, 1.1, z))
	_k.solid(Vector3(0.42, 0.55, 3.98), Vector3(0.84, 1.1, 5.7))
	_hang(3, 3.975, 1.42, 5.7, "in_awa_washers")
	for i in 3:
		_wall("soap_shelf%d" % (i + 1), 3, 5.85 - i * 1.88, 1.86)
	for i in 2: # the giant ones, for quilts
		_pen(0.48, 7.62 + i * 1.24, PI / 2)
		_prop("giant_washer_on" if i == 0 else "giant_washer")
	_k.solid(Vector3(0.48, 1.0, 8.24), Vector3(0.94, 2.0, 2.4))
	for i in 4:
		var x := 3.2 + i * 1.05
		for lv in 2:
			_pen(x, 0.42, 0.0, lv * 1.03)
			if lv == 0:
				_machine("dryer.%d" % i, "dryer", "dryer_on")
			else:
				_prop("dryer_on" if i % 3 == 1 else "dryer")
		_mark("dryer.%d" % i, x, 1.45, PI, Vector3(x, 0.5, 0.42))
	_k.solid(Vector3(4.775, 1.05, 0.42), Vector3(4.2, 2.1, 0.84))
	_hang(0, 4.775, 2.205, 4.2, "in_awa_dryers")
	_hang(0, 4.775, 2.72, 2.8, "in_awa_name")
	_hung.append([AnimeProps.place(_root, "laundry_duct", Vector3(0.0, 3.1, 3.975), PI / 2, Vector3(1.22, 1, 1)), _id, 3])
	# a deep sink to scrub by hand, how it is done, a plant in the corner
	_pen(1.62, 0.29)
	_prop("scrub_sink")
	_sol(Vector3.ZERO, Vector3(0.95, 0.9, 0.55))
	_hang(0, 1.62, 2.0, 0.92, "in_awa_steps")
	_plant(0.62, 0.58, 1.0)
	# the folding table: its middle is free for a load
	_pen(5.2, 4.6)
	_prop("fold_table")
	_sol(Vector3.ZERO, Vector3(2.62, 0.85, 1.02))
	_mark("fold", 5.2, 5.6, PI, Vector3(5.2, 0.85, 4.6))
	# the attendant's counter (free but for its two ends), its shelf of finished parcels, the prices over it
	_pen(10.6, 3.2)
	_prop("laundry_counter")
	_sol(Vector3.ZERO, Vector3(3.5, 1.0, 0.72))
	_put("till", 12.07, 1.0, 3.17, PI)
	_mark("desk", 10.6, 2.3, 0.0, Vector3(10.6, 1.0, 3.2))
	for i in 3:
		_mark("cust.%d" % i, 9.7 + i * 0.9, 4.15, PI, Vector3(9.7 + i * 0.9, 1.0, 3.2))
	_pen(10.6, 0.02)
	_prop("parcel_shelf")
	_k.solid(Vector3(10.6, 1.0, 0.26), Vector3(3.04, 2.0, 0.52))
	_mark("shelf", 10.6, 1.35, PI, Vector3(10.6, 1.0, 0.28))
	_hang(0, 10.6, 2.54, 2.35, "in_awa_prices")
	# change, soap, the clock over them
	_pen(7.28, 0.30)
	_prop("change_machine")
	_sol(Vector3.ZERO, Vector3(0.7, 1.5, 0.5))
	_pen(8.1, 0.36)
	_prop("soap_machine")
	_sol(Vector3.ZERO, Vector3(0.8, 1.8, 0.6))
	_mark("soap", 8.1, 1.45, PI, Vector3(8.1, 1.0, 0.42))
	_wall("wall_clock", 0, 7.7, 2.35)
	# behind the counter: shirts in their covers, the socks nobody came for
	_pen(13.62, 1.75, -PI / 2)
	_prop("garment_rail")
	_sol(Vector3.ZERO, Vector3(1.84, 1.7, 0.48))
	_wall("sock_line", 1, 1.75, 2.3)
	_hang(1, 1.75, 2.56, 0.95, "in_awa_socks")
	# where one waits: a long bench under the shop window, something to drink, something to read
	_pen(13.6, 4.3, -PI / 2)
	_prop("vending_blue")
	_sol(Vector3.ZERO, Vector3(1.0, 1.85, 0.66))
	_pane(1, 7.2, 1.92, 4.2, 1.35, Color("2f9fb8"))
	_pen(13.5, 7.2, -PI / 2)
	_prop("laundry_bench")
	_sol(Vector3.ZERO, Vector3(4.2, 0.45, 0.42))
	for i in 4:
		_mark("wait.%d" % i, 12.85, 5.7 + i * 1.0, -PI / 2, Vector3(13.5, 0.455, 5.7 + i * 1.0))
	_put("laundry_cat", 13.45, 0.0, 9.6, -PI / 2 + 0.35)
	_pen(10.6, 9.98, PI)
	_prop("magazine_rack")
	_k.solid(Vector3(10.6, 0.62, 9.74), Vector3(3.4, 1.25, 0.48))
	_hang(2, 10.6, 2.12, 3.6, "in_awa_roof")
	# under the other window: baskets to take, carts, the ironing board
	_pane(2, 3.5, 1.95, 4.4, 1.3, Color("2f9fb8"))
	_pen(3.55, 9.35, PI)
	_prop("ironing_board")
	_sol(Vector3.ZERO, Vector3(1.35, 0.87, 0.4))
	_put("laundry_baskets", 4.75, 0.0, 9.6, 0.08)
	_k.solid(Vector3(4.75, 0.28, 9.6), Vector3(0.54, 0.56, 0.4))
	_pen(5.62, 9.45, 0.25)
	_prop("wire_cart", Vector3.ZERO, Color("ff9a8a"))
	_sol(Vector3.ZERO, Vector3(0.86, 1.0, 0.56))
	_pen(2.05, 9.45, -0.2)
	_prop("wire_cart", Vector3.ZERO, Color("a9c4ff"))
	_sol(Vector3.ZERO, Vector3(0.86, 1.0, 0.56))
	_spot("wash", 1.6, 8.2, "E · Do your laundry", "Put a load of laundry into a machine.", "put a load of laundry into a washing machine at the coin laundry and wait for it", "Coin machines that hum and tumble; the wait is long, and the laundry is where neighbours end up talking.", 1.5)
	_spot("bench", 12.6, 7.2, "E · Sit on the bench", "Sit on the bench and wait.", "sit down on the bench in the coin laundry and wait, watching the machines turn", "A blue bench under white light, the smell of soap, rain on the window.", 1.3)


func _room_ramen(_h: String) -> void:
	_shell(8.0, 6.0, 2.8, "concrete_b", Color("b9b2a8"), "wood_a", Color("b08a5a"), 5.8, "Kumo Ramen", 0.4, Color("3a2c22"))
	_lamp(2.2, 2.6, 2.6, Color("ffcf8a"), 1.3, 7.0, false)
	_lamp(5.6, 2.6, 2.6, Color("ffcf8a"), 1.3, 7.0, false)
	# the counter around the kitchen, stools, bowls
	_counter(3.4, 2.5, 5.6, 0.0, Color("5a3d28"), Color("c9a878"), 1.02, 0.6)
	for i in 6:
		_stool(1.1 + i * 0.92, 3.3, Color("c8332b"), 0.68, PI)
	for i in 3:
		_put("ramen_bowl", 1.6 + i * 1.8, 1.02, 2.62)
	# the kitchen: pots that steam, the back shelf
	_counter(3.4, 0.4, 5.6, 0.0, Color("8a8f96"), Color("aeb4bb"), 0.9, 0.7)
	for i in 3:
		_put("soup_pot", 1.8 + i * 1.3, 0.9, 0.42, i * 0.5)
	_k.box(Vector3(3.4, 2.0, 0.2), Vector3(5.6, 0.05, 0.32), Color("5a3d28"))
	for i in 12:
		_k.cyl(Vector3(0.9 + i * 0.45, 2.1, 0.2), 0.1, 0.14, Color("f4f1e8") if i % 3 else Color("26282e"), false, Basis(), 8, 0.7)
	# the ticket machine by the door, the menu in strips, the curtain
	_pen(7.55, 4.6, -PI / 2)
	_prop("ticket_machine")
	_sol(Vector3.ZERO, Vector3(0.75, 1.7, 0.55))
	_hang(3, 2.25, 1.85, 2.7, "in_menu")
	_k.box(Vector3(5.8, 2.1, 5.7), Vector3(1.5, 0.5, 0.03), Color("27408a"))
	_table(1.3, 5.0, 1.0, 0.8, 0.72, Color("7a5636"))
	_chair(0.55, 5.0, PI / 2, Color("5a3d28"))
	_chair(2.05, 5.0, -PI / 2, Color("5a3d28"))
	_person("goro", "Goro Kumo", 4.4, 1.35, "cook and owner of Kumo Ramen", "the cook and owner of Kumo Ramen, who has boiled the same broth for thirty years",
		{"skin": "#d9a577", "hair": "#f4f1e8", "style": "short", "shirt": "#f4f1e8", "pants": "#26282e", "dress": false})
	_spot("order", 3.4, 3.75, "E · Order a bowl", "Buy a ticket and order a bowl of ramen.", "buy a meal ticket from the machine and sit down at the counter of the ramen shop for a bowl", "A narrow ramen counter: steam, the smell of broth, six red stools, the cook working an arm's length away.", 1.6)
	for i in 5: # (the stools; the sixth stands where the bowls come out)
		var x := 1.1 + i * 0.92
		_mark("seat.%d" % i, x, 3.95, PI, Vector3(x, 0.715, 3.3))
		_mark("dish.%d" % i, x, 3.95, PI, Vector3(x, 1.02, 2.72))
	for i in 2:
		_mark("seat.%d" % (5 + i), [0.55, 2.05][i], 4.35, [PI / 2, -PI / 2][i], Vector3([0.59, 2.01][i], 0.465, 5.0))
		_mark("dish.%d" % (5 + i), [0.9, 1.7][i], 4.3, 0.0, Vector3([1.02, 1.58][i], 0.72, 5.0))
	_mark("pass", 6.75, 2.45, -PI / 2, Vector3(5.98, 1.02, 2.42))
	_mark("sink", 6.55, 1.1, -PI / 2, Vector3(5.85, 0.9, 0.45))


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
				_prop("arcade_cab", Vector3.ZERO, sc)
		_k.solid(Vector3(4.1, 0.85, 2.4 + row * 2.6), Vector3(4.6, 1.7, 1.5))
	# crane games with prizes, a rhythm game with a big screen
	for i in 2:
		_pen(8.6 + i * 1.25, 0.6)
		_prop("crane_game", Vector3.ZERO, Color("f27fae") if i == 0 else Color("5fc6de"))
		_sol(Vector3.ZERO, Vector3(1.1, 2.0, 0.95))
	_pen(9.2, 5.6, -PI / 2)
	_prop("dance_game")
	_sol(Vector3(0, 0, -0.5), Vector3(2.2, 2.2, 0.2))
	# the prize counter and the change machine
	_counter(1.35, 6.8, 1.8, PI / 2, Color("26242e"), Color("ff3d8b"), 1.0, 0.6)
	_shelf(0.3, 4.4, 2.6, PI / 2, 2.0, false, [Color("f2a7c3"), Color("ffe08a"), Color("9fd0ff"), Color("b8f0c0"), Color("ff3d8b")])
	_pen(7.6, 7.6, PI)
	_prop("change_machine")
	_sol(Vector3.ZERO, Vector3(0.7, 1.5, 0.5))
	for i in 6:
		_on(4).box(Vector3(0.9 + i * 1.8, 3.02, 4.0), Vector3(1.2, 0.04, 0.06), screens[i], 0.0, true)
	_words("PIXEL DEN", 5.5, 2.5, 0.06, 0.4, Color("ffd0e8"))
	_person("mika", "Mikio Hoshino", 0.6, 6.8, "attendant of Pixel Den", "the attendant of the Pixel Den arcade, with a ring of keys at his belt and the high score on half the machines",
		{"skin": "#f6d3b3", "hair": "#b56bff", "style": "short", "shirt": "#26242e", "pants": "#ff3d8b", "dress": false})
	_spot("fight", 6.6, 3.7, "E · Play a cabinet", "Put a coin into a fighting-game cabinet.", "put a coin into a fighting-game cabinet in the arcade and play", "Rows of glowing cabinets, the noise of a dozen games; someone may sit down on the other side and challenge.", 1.5)
	_spot("crane", 9.2, 1.75, "E · Try the crane game", "Try the crane game.", "try to win a prize from the crane game in the arcade", "A glass box of soft toys under a claw that never grips quite hard enough.", 1.5)


## A drawing laid on a wall without a frame ("rep": how often it repeats along the wall), from a0 to a1, its middle "y" high. Seen from the inside only.
func _paper(wall: int, a0: float, a1: float, y: float, h: float, art: String, rep := Vector2.ONE, out := 0.005, shine := 0.12) -> void:
	var sz: Vector3 = zones[_id].size
	var q := QuadMesh.new()
	q.size = Vector2(a1 - a0, h)
	var a := (a0 + a1) / 2.0
	var mi := town._mesh(_root, q, _drawing(art, rep, shine), [Vector3(a, y, out), Vector3(sz.x - out, y, a), Vector3(a, y, sz.z - out), Vector3(out, y, a)][wall])
	mi.rotation.y = [0.0, -PI / 2, PI, PI / 2][wall]
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF


func _drawing(art: String, rep := Vector2.ONE, shine := 0.12) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_texture = load("res://signs/%s.png" % art)
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	m.uv1_scale = Vector3(rep.x, rep.y, 1.0)
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
	m.diffuse_mode = BaseMaterial3D.DIFFUSE_TOON
	m.specular_mode = BaseMaterial3D.SPECULAR_DISABLED
	m.emission_enabled = shine > 0.0
	m.emission_texture = m.albedo_texture
	m.emission_energy_multiplier = shine
	return m


## A drawing on something that stands in the room: its middle, its width, the way it looks.
func _picture(parent: Node3D, art: String, at: Vector3, w: float, rot := 0.0, shine := 0.28) -> void:
	var tex: Texture2D = load("res://signs/%s.png" % art)
	var q := QuadMesh.new()
	q.size = Vector2(w, w * tex.get_height() / tex.get_width())
	var mi := town._mesh(parent, q, _drawing(art, Vector2.ONE, shine), at)
	mi.rotation.y = rot
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF


## A seat of the room's furniture ("out": how far in front of it one gets up).
func _seat(x: float, z: float, h: float, rot: float, out: float, what: String) -> void:
	seats.append({"zone": _id, "pos": _o + Vector3(x, 0, z), "h": h, "rot": rot, "out": out, "what": what})


const SPARKS := "shader_type spatial;
render_mode unshaded, blend_add, depth_draw_never, shadows_disabled;
uniform vec2 size = vec2(14.0, 10.0);
uniform vec2 ball = vec2(7.0, 5.0);
void fragment() { // the spots of light a mirror ball throws on the floor, going slowly round below it
	vec2 p = UV * size - ball;
	float r = length(p);
	float ring = floor(r / 0.95);
	float n = 5.0 + ring * 5.0;
	float a = atan(p.y, p.x) / TAU + 0.5 + TIME * 0.012 * (mod(ring, 2.0) < 0.5 ? 1.0 : -1.0);
	vec2 c = vec2((fract(a * n) - 0.5) * TAU * (ring + 0.5) * 0.95 / n, (fract(r / 0.95) - 0.5) * 0.95);
	float k = mod(floor(a * n) + ring * 2.0, 4.0);
	vec3 col = k < 1.0 ? vec3(1.0, 0.45, 0.75) : (k < 2.0 ? vec3(0.40, 0.85, 1.0) : (k < 3.0 ? vec3(0.35, 1.0, 0.70) : vec3(0.75, 0.60, 1.0)));
	ALBEDO = col * (1.0 - smoothstep(0.13, 0.19, length(c))) * (OUTPUT_IS_SRGB ? 0.18 : 0.07) * step(0.95, r) * (1.0 - smoothstep(4.0, 6.5, r));
}
"


func _room_karaoke(_h: String) -> void:
	_shell(14.0, 10.0, 3.1, "", Color("4a3a86"), "", Color("6d55b4"), 7.0, "Niji Karaoke", 0.42, Color("2a2146"))
	# the carpet, drawn for this room: a rainbow from the door to the desk and to the open room
	var fl := PlaneMesh.new()
	fl.size = Vector2(14.0, 10.0)
	town._mesh(_root, fl, _drawing("in_kara_floor"), Vector3(7.0, 0.004, 5.0))
	var sm := AnimeProps._mat(SPARKS)
	sm.set_shader_parameter("ball", Vector2(7.3, 5.2))
	town._mesh(_root, fl, sm, Vector3(7.0, 0.012, 5.0)).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	for q in [[2.6, 3.4, "fff0dc", 0.75], [6.8, 2.8, "ffc4e6", 0.7], [3.0, 7.6, "ffe2f2", 0.7], [10.8, 7.2, "d6e6ff", 0.8], [11.4, 2.2, "c9b0ff", 0.75]]:
		_lamp(q[0], q[1], 3.0, Color(str(q[2])), q[3], 7.5, false)
	# the walls: padding along the foot, a line of light, a band of sound over it
	for i in [0, 1, 3]:
		var ln: float = 14.0 if i == 0 else 10.0
		_paper(i, 0.0, ln, 0.58, 0.92, "in_kara_pad", Vector2(ln / 1.8, 1.0))
		_paper(i, 0.0, ln, 1.55, 0.95, "in_kara_eq", Vector2(ln / 4.0, 1.0), 0.005, 0.5)
		for q in [[1.06, "ff5fae"], [2.93, "5ff0ff"]]:
			_on(i).box([Vector3(7.0, q[0], 0.03), Vector3(13.97, q[0], 5.0), Vector3.ZERO, Vector3(0.03, q[0], 5.0)][i], Vector3(14.0, 0.035, 0.035) if i == 0 else Vector3(0.035, 0.035, 10.0), Color(q[1]), 0.0, true)
	# the front desk, a keyboard lit from below; behind it what the guests take along; the house's sign
	_pen(2.55, 2.2)
	_prop("karaoke_desk")
	_sol(Vector3(0, 0, -0.02), Vector3(3.5, 1.05, 0.78))
	_prop("till", Vector3(0.86, 1.055, -0.02), Color.WHITE, Vector3.ONE, PI)
	_prop("mic_basket", Vector3(-1.28, 1.055, 0.02))
	_prop("mic_basket", Vector3(-0.86, 1.055, -0.08), Color.WHITE, Vector3.ONE, 0.25)
	_prop("song_tablet", Vector3(-0.12, 1.055, 0.08))
	_put("karaoke_back", 2.55, 0.0, 0.0)
	_k.solid(Vector3(2.55, 0.66, 0.19), Vector3(3.46, 1.32, 0.38))
	_put("padded_wall", 4.33, 0.0, 1.14, PI / 2, Color("ff8fc8"), Vector3(1.5, 0.94, 1)) # (the clerk stays behind it)
	_k.solid(Vector3(4.33, 0.43, 1.14), Vector3(0.18, 0.86, 1.52))
	_plant(0.5, 1.85, 0.85)
	_k.solid(Vector3(0.42, 0.3, 1.75), Vector3(0.6, 0.6, 0.5))
	_hang(0, 2.55, 2.27, 2.3, "in_niji", true)
	_hang(3, 1.55, 1.85, 1.5, "in_rates")
	# rooms 1 to 5 behind their padded doors
	var cols: Array = [Color("ff5a8a"), Color("4fc4ff"), Color("ffb03d"), Color("4fe08a"), Color("b07aff")]
	for i in 5:
		var at: Array = [[0, 5.35], [0, 6.75], [0, 8.15], [1, 4.95], [1, 6.35]][i]
		var n := _wall("karaoke_door", at[0], at[1], 0.0, cols[i])
		if n != null:
			Kit.words(n, str(i + 1), Vector3(0, 2.355, 0.17), 0.24, Color("ffffff"), 0.0, Color("2a2146"))
	# room 6, open: low padded walls, the screen, a round of light to sing on, an L of seats, the table laid
	for i in 3:
		_put("padded_wall", 9.0, 0.0, 0.66 + i * 1.32, PI / 2, Color("8f73e6"), Vector3(1.32, 1, 1))
	_k.solid(Vector3(9.0, 0.46, 1.98), Vector3(0.2, 0.92, 3.96))
	for i in 2:
		_put("padded_wall", 12.3 + i * 1.13, 0.0, 4.05, 0.0, Color("8f73e6"), Vector3(1.13, 0.92, 1))
	_k.solid(Vector3(12.865, 0.42, 4.05), Vector3(2.27, 0.84, 0.2))
	for x in [9.0, 11.67]:
		_k.box(Vector3(x, 0.6 if x > 10.0 else 1.2, 4.05), Vector3(0.14, 1.2 if x > 10.0 else 2.4, 0.14), Color("4a3590"))
		_k.box(Vector3(x, 1.215 if x > 10.0 else 2.415, 4.05), Vector3(0.18, 0.05, 0.18), Color("5ff0ff"), 0.0, true)
	_k.box(Vector3(9.0, 2.08, 4.14), Vector3(0.62, 0.52, 0.06), Color("2a2146"))
	_k.box(Vector3(9.0, 2.08, 4.175), Vector3(0.54, 0.44, 0.02), Color("ff5fae"), 0.0, true)
	_words("6", 9.0, 2.13, 4.20, 0.30, Color("ffffff"), 0.0)
	_words("OPEN", 9.0, 1.93, 4.20, 0.11, Color("fff0a0"), 0.0)
	_wall("karaoke_screen", 0, 10.72, 0.0)
	_k.solid(Vector3(10.72, 0.32, 0.22), Vector3(2.4, 0.64, 0.44))
	_picture(_root, "in_song", Vector3(10.72, 1.62, 0.052), 2.24, 0.0, 0.75)
	_put("stage_disc", 10.4, 0.012, 1.62)
	_put("mic_stand", 10.95, 0.02, 1.25, 0.5)
	_put("karaoke_sofa", 13.96, 0.0, 0.04, 0.0, Color("e05a9c"))
	_k.solid(Vector3(13.08, 0.45, 0.44), Vector3(1.8, 0.9, 0.84))
	_k.solid(Vector3(13.56, 0.45, 1.65), Vector3(0.84, 0.9, 3.26))
	for z in [1.25, 1.85, 2.45]:
		_seat(13.45, z, 0.455, -PI / 2, 0.8, "sofa")
	_seat(12.75, 0.5, 0.455, 0.0, 0.8, "sofa")
	_put("karaoke_table", 12.0, 0.0, 2.05, PI / 2)
	_put("song_tablet", 12.0, 0.42, 1.98, -0.9)
	_k.solid(Vector3(12.0, 0.21, 2.05), Vector3(0.68, 0.42, 1.25))
	_put("party_lights", 9.45, 0.0, 0.62, -0.5)
	_hang(1, 2.1, 1.98, 1.35, "in_sing", true)
	# the drink bar along the west wall
	_pen(0.36, 5.05, PI / 2)
	_prop("drink_counter")
	_sol(Vector3.ZERO, Vector3(3.46, 0.95, 0.68))
	_prop("drink_bar", Vector3(-1.12, 0.92, -0.02))
	_prop("ice_cream_machine", Vector3(0.18, 0.92, -0.03))
	_hang(3, 4.0, 2.2, 0.62, "in_song_a")
	_hang(3, 6.15, 2.2, 0.62, "in_song_b")
	_put("popcorn_cart", 0.42, 0.0, 7.32, PI / 2)
	_k.solid(Vector3(0.42, 0.85, 7.32), Vector3(0.6, 1.7, 0.86))
	# where one waits: a sofa under the best scores, a table with the song lists, seats like stars
	_pen(0.5, 8.86, PI / 2)
	_prop("sofa", Vector3.ZERO, Color("8f73e6"))
	_sol(Vector3.ZERO, Vector3(2.0, 0.8, 0.8))
	for z in [8.46, 9.26]:
		_seat(0.57, z, 0.47, PI / 2, 0.75, "sofa")
	_hang(3, 8.86, 1.72, 0.92, "in_best")
	_table(1.95, 8.86, 0.6, 1.1, 0.42, Color("f3ecff"))
	_put("song_tablet", 1.93, 0.42, 9.12, PI / 2)
	_put("mic_basket", 1.98, 0.42, 8.6, 1.2)
	for q in [[3.0, 8.3, "ffe04a"], [3.0, 9.35, "7ad8ea"]]:
		_put("star_pouf", q[0], 0.0, q[1], q[1], Color(q[2]))
		_seat(q[0], q[1], 0.44, NAN, 0.0, "stool")
	# the round carpet: star seats about a small table
	_put("karaoke_table", 10.9, 0.0, 7.3, 0.3)
	_k.solid(Vector3(10.9, 0.21, 7.3), Vector3(1.2, 0.42, 0.9))
	for q in [[9.75, 6.75, "ff8fc8", PI / 2], [12.0, 7.75, "ff8fc8", -PI / 2], [10.55, 8.45, "8f73e6", PI], [11.35, 6.2, "8f73e6", 0.0]]:
		_put("star_pouf", q[0], 0.0, q[1], q[0], Color(q[2]))
		_seat(q[0], q[1], 0.44, q[3], 0.0, "stool")
	# the box of old records, the rail of clothes to sing in
	_pen(13.62, 7.75, -PI / 2)
	_prop("jukebox")
	_sol(Vector3.ZERO, Vector3(1.04, 1.6, 0.66))
	_pen(13.62, 9.1, -PI / 2)
	_prop("costume_rack")
	_sol(Vector3.ZERO, Vector3(1.5, 1.7, 0.56))
	_plant(4.35, 9.45, 0.9)
	_put("umbrella_stand", 8.3, 0.0, 9.72)
	_hang(2, 4.9, 1.75, 0.72, "in_song_c")
	_hang(2, 9.6, 1.75, 0.72, "in_song_a")
	_hang(2, 10.6, 1.75, 0.72, "in_song_b")
	_wall("disco_ball", 4, 7.3, 5.2)
	_person("leo", "Leo Navarro", 3.5, 1.1, "front desk of Niji Karaoke", "the night clerk at the front desk of Niji Karaoke, a music student",
		{"skin": "#c89468", "hair": "#2b2b33", "style": "short", "shirt": "#b56bff", "pants": "#23252b", "dress": false})
	_spot("room", 10.4, 2.0, "E · Take a room and sing", "Take a room and sing.", "take a karaoke room and sing", "Small rooms behind padded doors; in the open one a big screen, a round of light to stand on, two microphones, a tambourine and melon soda. Who is in the next room is anyone's guess.", 1.5)
	_spot("drinks", 1.45, 4.9, "E · Get a drink from the drink bar", "Get a drink from the drink bar.", "pour a drink at the self-service drink bar of the karaoke", "A machine of sodas, teas and melon soda, free with the room, with soft ice and sprinkles beside it.", 1.3)


## A curtain of cloth hung from a beam: seen from both sides, stirring a little.
const CLOTH := "shader_type spatial;
render_mode cull_disabled, diffuse_toon, specular_disabled;
uniform sampler2D art : source_color, filter_linear_mipmap;
void vertex() {
	float k = 1.0 - (VERTEX.y / 0.8 + 0.5);
	VERTEX.z += (sin(TIME * 1.1 + VERTEX.x * 3.0) * 0.022 + sin(VERTEX.x * 17.0) * 0.012) * k;
}
void fragment() {
	vec4 t = texture(art, FRONT_FACING ? UV : vec2(1.0 - UV.x, UV.y));
	if (t.a < 0.5) { discard; }
	if (!FRONT_FACING) { NORMAL = -NORMAL; }
	ALBEDO = t.rgb;
	EMISSION = t.rgb * 0.20;
	ROUGHNESS = 1.0;
}
"


func _noren(parent: Node3D, x: float, y: float, z: float, w: float, art: String) -> void:
	var q := PlaneMesh.new()
	q.orientation = PlaneMesh.FACE_Z
	q.size = Vector2(w, w * 560.0 / 760.0)
	q.subdivide_width = 24
	q.subdivide_depth = 6
	var m := AnimeProps._mat(CLOTH)
	m.set_shader_parameter("art", load("res://signs/%s.png" % art))
	town._mesh(parent, q, m, Vector3(x, y - q.size.y / 2.0, z))


func _room_sento(_h: String) -> void:
	_shell(13.0, 14.0, 3.5, "pave_a", Color("dfe8ee"), "", Color("f3ead6"), 6.5, "Tsuru-no-Yu", 0.4, Color("efe6d4"))
	var wall_z := 7.35 # (the low wall between the tiles and the wood)
	for q in [[3.4, 2.9, "f4fbff", 0.75], [9.6, 2.9, "f4fbff", 0.75], [3.2, 10.2, "ffe2b4", 0.8], [9.8, 10.2, "ffe2b4", 0.8], [6.5, 12.8, "ffe8c4", 0.5]]:
		_lamp(q[0], q[1], 3.4, Color(str(q[2])), q[3], 8.5, false)
	# the walls: tiles where it is wet, boards where one changes
	for i in [1, 3]:
		_paper(i, 0.0, wall_z, 0.98, 1.96, "in_tile", Vector2(wall_z / 0.98, 2.0), 0.005, 0.10)
		_on(i).box(Vector3(12.98 if i == 1 else 0.02, 1.99, wall_z / 2), Vector3(0.05, 0.07, wall_z), Color("4f8ad6"))
	_paper(0, 0.0, 13.0, 0.98, 1.96, "in_tile", Vector2(13.0 / 0.98, 2.0), 0.005, 0.10)
	var wood := town._photo("boards", Color("e8c08a"))
	for q in [[1, Vector2(14.0 - wall_z, 1.05), Vector3(12.994, 0.525, (14.0 + wall_z) / 2)], [3, Vector2(14.0 - wall_z, 1.05), Vector3(0.006, 0.525, (14.0 + wall_z) / 2)], [2, Vector2(13.0, 1.05), Vector3(6.5, 0.525, 13.994)]]:
		var wq := QuadMesh.new()
		wq.size = q[1]
		town._mesh(_root, wq, wood, q[2]).rotation.y = [0.0, -PI / 2, PI, PI / 2][q[0]]
	for i in [1, 3]:
		_on(i).box(Vector3(12.97 if i == 1 else 0.03, 1.07, (14.0 + wall_z) / 2), Vector3(0.06, 0.08, 14.0 - wall_z), Color("8a5a3c"))
		for z in [wall_z, 10.6, 13.93]:
			_on(i).box(Vector3(12.95 if i == 1 else 0.05, 1.75, z), Vector3(0.1, 3.5, 0.14), Color("8a5a3c"))
		_on(i).box(Vector3(12.95 if i == 1 else 0.05, 3.0, (14.0 + wall_z) / 2), Vector3(0.09, 0.12, 14.0 - wall_z), Color("8a5a3c"))
	# the big bath under the painted wall: hot water runs in at two places, air comes up in the middle
	_pen(6.5, 1.35)
	_prop("sento_bath")
	_sol(Vector3(0, 0, 0), Vector3(8.0, 0.6, 2.5))
	var level := 0.50
	var mid := Vector3(6.5, level, 1.285)
	var j1 := Water.jet(_root, Vector3(4.0, 1.03, 0.95), level, 0.022, 0.11)
	var j2 := Water.jet(_root, Vector3(9.1, 0.915, 0.74), level, 0.030)
	Water.surface(_root, mid, Vector2(7.54, 2.14), {"hit": Vector2(j1.x - mid.x, j1.z - mid.z), "hit2": Vector2(j2.x - mid.x, j2.z - mid.z),
		"bubbles": Vector3(0.5, 0.0, 0.85), "zoom": 0.42, "reach": 1.0, "tiles": 0.42, "shine": 0.10,
		"deep": Vector3(0.018, 0.25, 0.36), "mid": Vector3(0.035, 0.37, 0.47), "light": Vector3(0.40, 0.80, 0.84)})
	Water.steam(_root, mid + Vector3(0, 0.15, 0), Vector3(3.5, 0.05, 0.85), 26, 1.15, 0.20, 5.0, 0.26)
	for q in [[8.0, 1.7, Color.WHITE], [5.4, 1.9, Color.WHITE], [7.0, 0.7, Color.WHITE]]:
		var duck := AnimeProps.place(_root, "bath_duck", Vector3(q[0], level, q[1]), q[0])
		if duck != null:
			_afloat.append(duck)
	_hang(0, 6.5, 2.05, 9.0, "in_fuji")
	# washing places along both sides, the buckets heaped in the corner
	for side in 2:
		for i in 4:
			_pen(0.3 if side == 0 else 12.7, 3.3 + i * 0.95, PI / 2 if side == 0 else -PI / 2)
			_prop("wash_place", Vector3(0, 0, -0.24))
	_k.solid(Vector3(0.2, 0.5, 4.7), Vector3(0.4, 1.0, 3.8))
	_k.solid(Vector3(12.8, 0.5, 4.7), Vector3(0.4, 1.0, 3.8))
	_put("bucket_stack", 11.75, 0.0, 0.5)
	_k.solid(Vector3(11.75, 0.25, 0.55), Vector3(1.65, 0.5, 0.55))
	_hang(3, 6.72, 1.62, 0.66, "in_bathing")
	# the low wall with its wide way through, posts, a beam, the curtains drawn to the sides
	for i in 4:
		_put("bath_wall", 0.55 + i * 1.08, 0.0, wall_z, 0.0, Color.WHITE, Vector3(1.08, 1, 1))
		_put("bath_wall", 9.21 + i * 1.08, 0.0, wall_z, 0.0, Color.WHITE, Vector3(1.08, 1, 1))
	_k.solid(Vector3(2.2, 0.45, wall_z), Vector3(4.4, 0.9, 0.2))
	_k.solid(Vector3(10.8, 0.45, wall_z), Vector3(4.4, 0.9, 0.2))
	var gate := Node3D.new()
	_root.add_child(gate)
	var gk := Kit.new()
	for x in [4.42, 8.58]:
		_k.box(Vector3(x, 0.475, wall_z), Vector3(0.16, 0.95, 0.26), Color("8a5a3c"))
		gk.box(Vector3(x, 1.71, wall_z), Vector3(0.13, 1.54, 0.13), Color("a06a42"))
	gk.box(Vector3(6.5, 2.50, wall_z), Vector3(4.7, 0.12, 0.17), Color("8a5a3c"))
	gk.cyl(Vector3(6.5, 2.38, wall_z + 0.03), 0.018, 4.1, Color("d6ac74"), false, Basis(Vector3.BACK, PI / 2), 8)
	gk.commit(gate, 2.0)
	for x in [5.12, 7.88]:
		_noren(gate, x, 2.37, wall_z + 0.03, 1.12, "in_noren")
	_hung.append([gate, _id, 5, wall_z])
	_k.box(Vector3(6.5, 0.02, wall_z), Vector3(4.0, 0.04, 0.22), Color("8a5a3c"))
	_put("duckboard", 5.95, 0.0, 6.85)
	_put("duckboard", 7.0, 0.0, 6.85)
	# the wooden floor, and the entrance before it, laid with stone, where the shoes stay
	for q in [[Vector2(13.0, 14.0 - wall_z), Vector3(6.5, 0.003, (14.0 + wall_z) / 2), "wood_a", "e8c79a"], [Vector2(3.9, 1.7), Vector3(6.5, 0.006, 13.15), "pave_a", "aab6c4"]]:
		var pm := PlaneMesh.new()
		pm.size = q[0]
		town._mesh(_root, pm, _mat(q[2], Color(q[3]), Color(q[3])), q[1])
	_k.box(Vector3(6.5, 0.035, 12.3), Vector3(4.1, 0.07, 0.13), Color("8a5a3c"))
	for x in [4.5, 8.5]:
		_k.box(Vector3(x, 0.035, 13.12), Vector3(0.1, 0.07, 1.76), Color("8a5a3c"))
	for side in 2:
		_pen(4.12 if side == 0 else 8.88, 13.05, PI / 2 if side == 0 else -PI / 2)
		_prop("shoe_lockers")
		_sol(Vector3(0, 0, 0.18), Vector3(1.8, 1.16, 0.4))
	_put("bonsai", 8.71, 1.17, 12.7, -PI / 2)
	_put("shoes", 5.5, 0.0, 12.66, 0.08)
	_put("shoes", 7.45, 0.0, 12.72, -0.1, Color.WHITE)
	_put("umbrella_stand", 4.75, 0.0, 13.7)
	# the keeper's high desk; he sees who comes in and who goes to the water
	_pen(10.3, 8.95)
	_prop("bandai")
	_sol(Vector3(0, 0, -0.02), Vector3(1.96, 1.14, 0.88))
	for x in [9.42, 11.18]: # (little gates beside him)
		_k.box(Vector3(x, 0.47, 7.98), Vector3(0.05, 0.62, 0.98), Color("c98f5e"))
		_k.box(Vector3(x, 0.80, 7.98), Vector3(0.09, 0.05, 1.02), Color("8a5a3c"))
		_k.solid(Vector3(x, 0.42, 7.98), Vector3(0.09, 0.84, 1.02))
	_picture(_root, "in_yu", Vector3(10.3, 0.58, 8.95 + 0.424), 0.58)
	_prop("lucky_cat", Vector3(-0.46, 1.127, -0.16), Color.WHITE, Vector3.ONE * 0.9)
	_hang(1, 9.15, 1.95, 1.5, "in_bath_prices")
	_person("fumiko", "Fumio Arai", 10.3, 8.05, "keeper of Tsuru-no-Yu bathhouse", "the old keeper of the Tsuru-no-Yu bathhouse; he sits at the high desk, takes the coins and has known three generations of every family on the street",
		{"skin": "#eec39a", "hair": "#c4c8d2", "style": "bald", "shirt": "#7a5a8a", "pants": "#3a3040", "dress": false, "beard": true})
	# where one undresses: lockers, baskets, the long mirror
	_put("bath_lockers", 0.02, 0.0, 8.5, PI / 2)
	_k.solid(Vector3(0.25, 0.87, 8.5), Vector3(0.5, 1.75, 1.96))
	_put("basket_shelf", 0.02, 0.0, 10.55, PI / 2)
	_k.solid(Vector3(0.25, 0.8, 10.55), Vector3(0.5, 1.62, 2.05))
	_put("vanity", 0.02, 0.0, 12.7, PI / 2)
	_k.solid(Vector3(0.22, 0.4, 12.7), Vector3(0.44, 0.82, 1.9))
	for z in [12.25, 13.15]:
		_seat(0.64, z, 0.485, -PI / 2, 0.0, "stool")
	_hang(3, 8.75, 2.37, 1.2, "in_moon")
	_hang(3, 9.95, 2.32, 0.62, "in_koi")
	_put("bath_scale", 2.2, 0.0, 7.86, 0.0, Color.WHITE, Vector3.ONE * 1.12)
	# to cool down: the mats with a game left standing, the fan, the milk, the chair that kneads one's back
	_pen(3.35, 10.35)
	_prop("tatami_bench")
	_sol(Vector3.ZERO, Vector3(2.66, 0.36, 1.76))
	_prop("shogi_set", Vector3(-0.1, 0.36, 0.0), Color.WHITE, Vector3.ONE, PI / 2)
	_prop("zabuton", Vector3(-0.78, 0.36, 0.0), Color("4f8ad6"))
	_prop("zabuton", Vector3(0.58, 0.36, 0.0), Color("e8806a"))
	_prop("tea_tray", Vector3(0.95, 0.36, -0.58))
	for x in [2.7, 3.9]:
		_seat(x, 11.05, 0.37, 0.0, 0.62, "bench")
	_put("electric_fan", 4.3, 0.0, 8.35, -0.5)
	_pen(12.62, 10.75, -PI / 2)
	_prop("milk_cooler")
	_sol(Vector3.ZERO, Vector3(0.9, 1.8, 0.6))
	_put("bottle_crate", 12.68, 0.0, 11.48, -PI / 2)
	_hang(1, 11.75, 1.85, 0.72, "in_milk")
	_pen(12.3, 12.75, -PI / 2)
	_prop("massage_chair")
	_sol(Vector3.ZERO, Vector3(0.88, 1.2, 1.1))
	_seat(12.2, 12.75, 0.47, -PI / 2, 0.95, "chair")
	_wall("pendulum_clock", 1, 12.75, 2.2)
	_plant(12.5, 13.55, 0.8)
	_hang(2, 3.0, 1.75, 0.8, "in_milk")
	_hang(2, 9.8, 1.75, 0.85, "in_bathing")
	_spot("bath", 4.2, 3.3, "E · Soak in the big bath", "Wash, then soak in the big bath.", "wash and then soak in the big hot bath of the public bathhouse", "A wide tiled bath of very hot water under a painted mountain; steam, echoing voices, neighbours with their guard down.", 1.8)
	_spot("milk", 11.6, 10.75, "E · Drink a cold milk", "Buy a cold bottle of milk from the cooler.", "buy a cold bottle of milk from the cooler of the bathhouse and drink it after the bath", "The cooler by the keeper's desk: plain milk, coffee milk, fruit milk, in small glass bottles.", 1.3)


func _room_clinic(_h: String) -> void:
	_shell(9.0, 7.0, 2.8, "", Color("ece9df"), "", Color("e3f0ea"), 4.5, "Hinode Clinic", 0.34, Color("f4f4f0"))
	_tiles(9.0, 7.0, Color("d2cfc0"), 0.5)
	_wainscot(0.92, Color("f6f3ea"), Color("e3b985"))
	_lamp(2.5, 4.6, 2.8, Color("fff6e8"), 0.55, 8.0)
	_lamp(6.5, 4.6, 2.8, Color("fff6e8"), 0.55, 8.0)
	_lamp(6.4, 1.4, 2.8, Color("fff6e8"), 0.5, 6.0)
	# reception and the waiting chairs, a table with magazines and toys, the aquarium
	_pen(1.9, 3.36)
	_prop("clinic_desk")
	_sol(Vector3.ZERO, Vector3(3.05, 1.05, 0.62))
	_put("desk_pc", 1.35, 1.05, 3.28, PI)
	_aisle(1.9, 3.7, "RECEPTION", Color("3dbf7a"))
	for i in 4:
		_chair(0.5, 4.5 + i * 0.6, PI / 2, Color("3dbf7a"))
	for i in 3:
		_chair(1.6 + i * 0.6, 6.55, PI, Color("3dbf7a"))
	_put("kids_table", 1.45, 0.0, 5.3, PI / 2)
	_put("aquarium", 6.6, 0.0, 6.72, PI)
	_k.solid(Vector3(6.6, 0.6, 6.72), Vector3(1.06, 1.2, 0.46))
	_plant(8.5, 6.4, 1.1)
	_window(1, 4.75, 1.62, 0.9, Color("9fe0c4"))
	_hang(3, 5.4, 1.75, 0.68, "in_heart")
	_hang(2, 2.2, 1.75, 0.68, "in_wash")
	_wall("wall_clock", 2, 6.6, 2.0)
	# a low wall between the waiting room and the doctor's room, with frosted panes
	for i in 4:
		_pen(0.875 + i * 1.35, 2.9)
		_prop("clinic_screen", Vector3.ZERO, Color.WHITE, Vector3(1.35, 1, 1))
	_k.solid(Vector3(2.9, 0.7, 2.9), Vector3(5.4, 1.4, 0.12))
	_pen(8.4, 2.9)
	_prop("clinic_screen", Vector3.ZERO, Color.WHITE, Vector3(1.2, 1, 1))
	_k.solid(Vector3(8.4, 0.7, 2.9), Vector3(1.2, 1.4, 0.12))
	# the doctor's room: the couch, the drip, the scale, the basin, the desk, the cabinet, films on the lit board
	_pen(3.2, 0.6)
	_prop("exam_couch")
	_sol(Vector3.ZERO, Vector3(2.0, 0.7, 0.75))
	_put("iv_stand", 1.85, 0.0, 0.5)
	_put("height_scale", 0.45, 0.0, 0.34)
	_hang(0, 1.15, 1.72, 0.55, "in_eyes")
	_hang(3, 1.6, 1.72, 0.62, "in_wash")
	_put("clinic_sink", 4.85, 0.0, 0.27)
	_k.solid(Vector3(4.85, 0.43, 0.27), Vector3(0.74, 0.86, 0.5))
	_wall("wall_mirror", 0, 4.85, 1.72)
	_put("doctor_desk", 6.4, 0.0, 0.42)
	_k.solid(Vector3(6.4, 0.37, 0.42), Vector3(1.54, 0.74, 0.7))
	_chair(6.4, 1.3, PI, Color("26282e"))
	_stool(5.0, 1.4, Color("3dbf7a"), 0.5)
	_put("desk_pc", 5.98, 0.74, 0.40)
	_wall("xray_box", 0, 6.75, 1.78)
	_put("med_cabinet", 8.98, 0.0, 1.4, -PI / 2)
	_k.solid(Vector3(8.78, 0.95, 1.4), Vector3(0.42, 1.9, 1.8))
	_person("saeko", "Dr. Seiji Mizuno", 6.4, 1.75, "doctor of Hinode Clinic", "the only doctor of the small Hinode Clinic, which keeps late hours",
		{"skin": "#f6d3b3", "hair": "#2b2b33", "style": "short", "shirt": "#f4f8ff", "pants": "#3a4a5a", "dress": false})
	_spot("reception", 1.9, 4.2, "E · Ask at the reception", "Ask at the reception to see the doctor.", "ask at the reception of the small clinic to see the doctor", "A quiet neighbourhood clinic that keeps late hours; a bell on the counter, a few green chairs, old magazines.", 1.4)
	_spot("exam", 4.2, 1.55, "E · Sit on the examination couch", "Sit down on the examination couch.", "sit down on the examination couch in the doctor's room to be examined", "The doctor's room: a couch with fresh paper, a blood-pressure cuff, a desk full of charts.", 1.4)


func _room_koban(_h: String) -> void:
	_shell(6.0, 5.0, 2.7, "", Color("dcd8cc"), "", Color("dfe6ee"), 3.0, "the Lantern Street police box", 0.34, Color("f0f0ee"))
	_tiles(6.0, 5.0, Color("bfbbae"), 0.5)
	_wainscot(0.92, Color("c4d0e0"), Color("3f5c8a"))
	_lamp(3.0, 2.4, 2.7, Color("fff6e8"), 0.7, 8.0)
	_pen(3.0, 2.2)
	_prop("koban_desk")
	_sol(Vector3.ZERO, Vector3(2.6, 0.85, 0.8))
	_put("desk_lamp", 4.05, 0.85, 2.3, 0.6)
	_chair(4.0, 1.15, 0.7, Color("26282e")) # (pushed back: he is on his feet)
	_chair(2.3, 3.2, PI, Color("5a6f94"))
	_chair(3.7, 3.2, PI, Color("5a6f94"))
	# lockers, a filing cabinet, the map of the district, the notice board
	_pen(0.35, 1.0, PI / 2)
	_prop("lockers", Vector3.ZERO, Color("8fa6c4"), Vector3(1.6 / 1.76, 1, 1))
	_sol(Vector3.ZERO, Vector3(1.6, 1.9, 0.5))
	_pen(5.65, 0.9, -PI / 2)
	_prop("file_cabinet")
	_sol(Vector3.ZERO, Vector3(0.9, 1.3, 0.55))
	_hang(0, 3.0, 1.62, 2.25, "in_district")
	_hang(1, 2.85, 1.62, 1.65, "in_notices")
	_wall("wall_clock", 0, 4.9, 2.1)
	_window(3, 2.55, 1.68, 0.48, Color("6f8fc4"))
	# what people lost, cones for the street, tea for the night
	_put("lost_found", 0.02, 0.0, 3.95, PI / 2)
	_k.solid(Vector3(0.2, 0.7, 3.95), Vector3(0.38, 1.4, 1.0))
	_put("traffic_cones", 4.45, 0.0, 4.72)
	_put("tea_corner", 5.73, 0.0, 4.35, -PI / 2)
	_k.solid(Vector3(5.73, 0.4, 4.35), Vector3(0.48, 0.8, 0.78))
	_words("KOBAN", 3.0, 2.46, 0.06, 0.16, Color("3f5c8a"))
	_person("daigo", "Officer Daigo Hara", 3.0, 1.35, "police officer of the Lantern Street police box", "the police officer on night duty at the police box by the station; he has walked this beat for years",
		{"skin": "#eec39a", "hair": "#1f1a17", "style": "short", "shirt": "#2f4a8a", "pants": "#1f2a44", "dress": false, "hat": "cap"})
	_spot("desk", 3.0, 3.2, "E · Speak at the desk", "Go up to the desk to report something.", "go up to the desk of the police box to report something or ask for help", "A small neighbourhood police box: one desk, a telephone, a lost-and-found ledger, an officer who has heard it all.", 1.4)
	_spot("map", 1.8, 0.9, "E · Study the map of the district", "Study the map of the district on the wall.", "study the big lit map of the district on the wall of the police box", "A map of the whole district, street by street, with a red mark for \"you are here\".", 1.3)
