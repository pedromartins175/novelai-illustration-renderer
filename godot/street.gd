class_name Street
extends Node3D
## What stands on and around Lantern Street besides its houses: the station entrance, the crossing with its lights,
## the bus stop, the side alley, the shrine on its steps, the little park, the night stall and the roof you can climb to.
## Like the rooms, it says where you can walk, what you can do (spots) and who is there (people).

const ROOF_Y := 26.3

var town: Town
var zones := {}
var spots: Array = []
var people: Array = []
var seats: Array = []         # where you can sit down (see Interiors.seats)
var climb: Array = []         # where you can be when you are up on things: the roofs (rectangles, in metres)
var walk: Array = []          # more of the street to walk on (rectangles, in metres)
var night_only: Array = []    # things that are only there after dark
var _k: Kit
var _kits: Array = []
var _sig := {"ns_g": [], "ns_y": [], "ns_r": [], "ew_g": [], "ew_y": [], "ew_r": [], "w_ns_g": [], "w_ns_r": [], "w_ew_g": [], "w_ew_r": []}
var _steam: Array = []


const ROAD_DEEP := 0.16
const ROADS: Array[Rect2] = [Rect2(72.0, 12.0, 6.0, 103.0), Rect2(40.0, 9.5, 70.0, 5.0), Rect2(40.0, 112.5, 70.0, 5.0)] # (as City.world has them)


static func on_road(x: float, z: float) -> bool:
	for r in ROADS:
		if r.has_point(Vector2(x, z)):
			return true
	return false


## How high the ground is: the road a step lower than the pavement (the shrine stands on a terrace, with steps up to it).
static func height(x: float, z: float) -> float:
	if on_road(x, z):
		for r in ROADS: # (up over the kerb within a hand's breadth, not at once)
			if r.has_point(Vector2(x, z)):
				var inw: float = minf(minf(x - r.position.x, r.end.x - x), minf(z - r.position.y, r.end.y - z))
				if inw >= 0.16:
					return -ROAD_DEEP
		var best := 0.0
		for r in ROADS:
			if r.has_point(Vector2(x, z)):
				best = maxf(best, minf(minf(x - r.position.x, r.end.x - x), minf(z - r.position.y, r.end.y - z)))
		return -ROAD_DEEP * best / 0.16
	if x > 45.4 and x < 56.6 and z > 95.4 and z < 103.0:
		return 2.0
	if x > 48.7 and x < 53.3 and z >= 103.0 and z < 107.0:
		return clampf((107.0 - z) / 4.0, 0.0, 1.0) * 2.0
	return 0.0


func build(t: Town) -> void:
	town = t
	_k = Kit.new()
	_kerbs()
	_crossing()
	_station()
	_busstop()
	_alley()
	_shrine()
	_park()
	_marks()
	_roof()
	_parkour_home()
	_parkour_city()
	_dress()
	_kits.append(_k)
	_k.commit(self, 2.4)
	_yatai()
	_from_packs()
	_own_props()
	walk.append_array([Rect2(46.0, 7.7, 58.0, 7.9), Rect2(70.3, 5.5, 9.4, 2.4), Rect2(80.0, 47.6, 16.4, 2.4),
		Rect2(45.6, 110.9, 60.0, 7.0), Rect2(46.0, 99.6, 10.0, 3.5), Rect2(49.0, 103.0, 4.0, 4.1), Rect2(45.6, 106.9, 10.9, 4.1), Rect2(91.9, 98.4, 13.2, 12.6)])
	town._trees([{"x": 44.0 / 1.5, "y": 97.0 / 1.25, "s": 1.5, "type": "pine"}, {"x": 43.6 / 1.5, "y": 102.5 / 1.25, "s": 1.3, "type": "pine"}, {"x": 58.4 / 1.5, "y": 97.5 / 1.25, "s": 1.5, "type": "pine"},
		{"x": 58.6 / 1.5, "y": 103.5 / 1.25, "s": 1.2, "type": "sakura"}, {"x": 43.8 / 1.5, "y": 108.0 / 1.25, "s": 1.1, "type": "sakura"}, {"x": 51.0 / 1.5, "y": 94.0 / 1.25, "s": 1.7, "type": "pine"}, {"x": 47.0 / 1.5, "y": 94.4 / 1.25, "s": 1.4, "type": "pine"}, {"x": 55.0 / 1.5, "y": 94.2 / 1.25, "s": 1.5, "type": "pine"},
		{"x": 92.6 / 1.5, "y": 99.2 / 1.25, "s": 1.0, "type": "oak"}, {"x": 104.6 / 1.5, "y": 104.6 / 1.25, "s": 0.9, "type": "sakura"}, {"x": 107.4 / 1.5, "y": 100.0 / 1.25, "s": 1.1, "type": "oak"}, {"x": 90.2 / 1.5, "y": 110.0 / 1.25, "s": 0.8, "type": "street"}])


## A box you can stand on and get up onto, with a strip of yellow tape along the edge that faces "tape" (0 none,
## 1 east, 2 south, 3 west, 4 north) – the mark of a way up.
func _step(c: Vector3, s: Vector3, col: Color, tape := 0) -> void:
	_k.box(c, s, col)
	_k.solid(c, s)
	var yel := Color("f2c21b")
	match tape:
		1: _k.box(c + Vector3(s.x / 2 + 0.006, s.y / 2 - 0.05, 0), Vector3(0.012, 0.08, s.z), yel)
		2: _k.box(c + Vector3(0, s.y / 2 - 0.05, s.z / 2 + 0.006), Vector3(s.x, 0.08, 0.012), yel)
		3: _k.box(c + Vector3(-s.x / 2 - 0.006, s.y / 2 - 0.05, 0), Vector3(0.012, 0.08, s.z), yel)
		4: _k.box(c + Vector3(0, s.y / 2 - 0.05, -s.z / 2 - 0.006), Vector3(s.x, 0.08, 0.012), yel)


## A roof of two slopes you can stand on. The ridge runs north–south over the middle, or east–west ("across").
func _slopes(x0: float, x1: float, z0: float, z1: float, eave_y: float, ridge_y: float, across := false) -> void:
	var body := StaticBody3D.new()
	var shape := CollisionShape3D.new()
	var cv := ConvexPolygonShape3D.new()
	var xm := (x0 + x1) / 2.0
	var zm := (z0 + z1) / 2.0
	var pts := PackedVector3Array([Vector3(x0, eave_y, z0), Vector3(x1, eave_y, z0), Vector3(x0, eave_y, z1), Vector3(x1, eave_y, z1),
		Vector3(x0, eave_y - 0.3, z0), Vector3(x1, eave_y - 0.3, z0), Vector3(x0, eave_y - 0.3, z1), Vector3(x1, eave_y - 0.3, z1)])
	if across:
		pts.append_array([Vector3(x0, ridge_y, zm), Vector3(x1, ridge_y, zm)])
	else:
		pts.append_array([Vector3(xm, ridge_y, z0), Vector3(xm, ridge_y, z1)])
	cv.points = pts
	shape.shape = cv
	body.add_child(shape)
	body.collision_layer = 17
	add_child(body)


## An air conditioner on a wall: a step on a way up.
func _ac(c: Vector3, s: Vector3, tape: int, rot := 0.0) -> void:
	if AnimeProps.place(self, "aircon", c - Vector3(0, s.y / 2, 0), rot if s.x >= s.z else rot + PI / 2,
			(s if s.x >= s.z else Vector3(s.z, s.y, s.x)) / Vector3(1.2, 0.8, 0.7)) != null: # (it fills the step exactly)
		_k.solid(c, s)
		var ye := Color("ffcf2e")
		match tape:
			1: _k.box(c + Vector3(s.x / 2 + 0.012, s.y / 2 - 0.05, 0), Vector3(0.02, 0.08, s.z), ye)
			2: _k.box(c + Vector3(0, s.y / 2 - 0.05, s.z / 2 + 0.012), Vector3(s.x, 0.08, 0.02), ye)
			3: _k.box(c + Vector3(-s.x / 2 - 0.012, s.y / 2 - 0.05, 0), Vector3(0.02, 0.08, s.z), ye)
			4: _k.box(c + Vector3(0, s.y / 2 - 0.05, -s.z / 2 - 0.012), Vector3(s.x, 0.08, 0.02), ye)
		return
	if Assets.has_prop("aircon"): # (the player's own model of one, made to fill the step exactly: what you stand on stays the same)
		var long := s.x >= s.z
		if Assets.place_prop(self, "aircon", c - Vector3(0, s.y / 2, 0), rot if long else rot + PI / 2, 0.0, 0.0, s if long else Vector3(s.z, s.y, s.x)) != null:
			_step(c + Vector3(0, s.y / 2 - 0.01, 0), Vector3(s.x, 0.02, s.z), Color("c9ccd1"), 0)
			_k.solid(c, s)
			var yel := Color("f2c21b")
			match tape:
				1: _k.box(c + Vector3(s.x / 2 + 0.006, s.y / 2 - 0.05, 0), Vector3(0.012, 0.08, s.z), yel)
				2: _k.box(c + Vector3(0, s.y / 2 - 0.05, s.z / 2 + 0.006), Vector3(s.x, 0.08, 0.012), yel)
				3: _k.box(c + Vector3(-s.x / 2 - 0.006, s.y / 2 - 0.05, 0), Vector3(0.012, 0.08, s.z), yel)
				4: _k.box(c + Vector3(0, s.y / 2 - 0.05, -s.z / 2 - 0.006), Vector3(s.x, 0.08, 0.012), yel)
			return
	_step(c, s, Color("c9ccd1"), tape)
	var long_x := s.x > s.z
	_k.box(c + Vector3(0, -0.02, 0), Vector3(s.x * (0.7 if long_x else 1.02), s.y * 0.5, s.z * (1.02 if long_x else 0.7)), Color("8f949b"))


## The whole town can be climbed: every roof that slopes can be stood on; where a house stands next to a higher one,
## air conditioners on the higher wall lead up from roof to roof; and the lower houses have a way up their fronts
## from the street. No step is higher above the last than a jump and a grab reach.
func _parkour_city() -> void:
	climb.append_array([Rect2(60.3, 17.5, 9.7, 91.0), Rect2(80.0, 17.5, 9.7, 91.0)])
	var rows := {"w": [], "e": []}
	for b in town.boxes:
		if str(b.get("tile", "")) == "" or not b.has("roof"):
			continue
		var lot := City.lot(str(b.tile))
		var over := float(b.over)
		if str(b.roof) == "slopes":
			var eave: float = float(b.wall_h) - over * (float(b.rise) / (float(b.depth) / 2.0))
			if int(b.face) % 2 == 1:
				_slopes(float(b.x1) - over, float(b.x2) + over, float(b.z1) - 0.5, float(b.z2) + 0.5, eave, float(b.wall_h) + float(b.rise))
			else:
				_slopes(float(b.x1) - 0.5, float(b.x2) + 0.5, float(b.z1) - over, float(b.z2) + over, eave, float(b.wall_h) + float(b.rise), true)
		b["stand"] = (float(b.wall_h) + float(b.rise)) if str(b.roof) == "slopes" else float(b.h) # where you stand on it (a sloping roof: its ridge)
		if lot.has("side"):
			(rows[str(lot.side)] as Array).append(b)
		else:
			climb.append(Rect2(float(b.x1) - 1.2, float(b.z1) - 1.2, float(b.x2) - float(b.x1) + 2.4, float(b.z2) - float(b.z1) + 2.4))
	var unit := Vector3(1.2, 0.8, 0.7)
	for side in rows:
		var row: Array = rows[side]
		row.sort_custom(func(p, q): return float(p.z1) < float(q.z1))
		var out := 1.0 if side == "w" else -1.0 # the way the fronts look (east / west)
		for i in row.size():
			var b: Dictionary = row[i]
			# from the street up the front of the lower houses (near the north corner, zigzag)
			if bool(b.urban) and float(b.stand) < 11.5 and str(b.tile) != "bakery":
				var front: float = float(b.x2) if side == "w" else float(b.x1)
				# (thin steel gratings on brackets, like the landings of a fire escape: they hide no sign)
				var m := int(ceil((float(b.stand) - 2.45) / 2.35))
				var step := (float(b.stand) - 2.45) / m
				for j in m:
					var cz := float(b.z1) + 0.85 + (1.55 if j % 2 == 1 else 0.0)
					var top := 2.45 + j * step
					_step(Vector3(front + out * 0.45, top - 0.035, cz), Vector3(0.9, 0.07, 1.3), Color("3b4048"), (1 if side == "w" else 3) if j == 0 else (4 if j % 2 == 1 else 2))
					for bz in [-0.5, 0.5]: # the brackets under it
						_k.box(Vector3(front + out * 0.3, top - 0.3, cz + bz), Vector3(0.6, 0.05, 0.05), Color("2c3036"), 0.0, false, 0.0)
						_k.box(Vector3(front + out * 0.03, top - 0.3, cz + bz), Vector3(0.05, 0.5, 0.05), Color("2c3036"))
			# from roof to roof where the next one is higher than a jump and a grab reach
			if i + 1 < row.size():
				var c: Dictionary = row[i + 1]
				if float(c.z1) - float(b.z2) > 1.0: # (an alley between them)
					continue
				var lo := b if float(b.stand) < float(c.stand) else c
				var hi := c if lo == b else b
				var gap_h := float(hi.stand) - float(lo.stand)
				if gap_h <= 2.5:
					continue
				var n := int(ceil(gap_h / 2.3)) - 1
				var south := hi == c # (the higher one is the southern one: its wall looks north)
				var wall_z: float = float(hi.z1) if south else float(hi.z2)
				var xm := (float(lo.x1) + float(lo.x2)) / 2.0
				for k in range(1, n + 1):
					var top := float(lo.stand) + gap_h * k / (n + 1)
					var cx := xm + (1.5 if k % 2 == 0 else 0.0)
					_ac(Vector3(cx, top - 0.4, wall_z + (-0.35 if south else 0.35)), unit, (4 if south else 2) if k == 1 else (3 if k % 2 == 0 else 1), PI if south else 0.0)


## The small things that make a shopping street: a short curtain over each open door, a board on the pavement, a
## banner on a pole, lanterns on wires across the street, covers in the road. Nothing of it is solid, and all of it
## keeps clear of the ways up.
func _dress() -> void:
	var rng := RandomNumberGenerator.new()
	for l in City.LOTS:
		if not l.has("side"):
			continue
		rng.seed = hash("dress" + str(l.id))
		var west: bool = l.side == "w"
		var out := 1.0 if west else -1.0
		var front := 69.6 if west else 80.4
		var mid: float = (float(l.z0) + float(l.z1)) / 2.0
		var style := str(l.get("style", ""))
		var col := Color(str(l.c))
		var escape: bool = int(l.floors) == 2 and style in ["", "closed"] and l.id != "bakery"
		var free_from: float = float(l.z0) + (3.6 if escape else 0.6) # (north of this the fire escape has the wall)
		if l.id == "bakery" or style in ["house"]:
			continue
		if style in ["", "bar"]: # an open shop: the curtain over its door
			for i in 3:
				var cz := mid + (i - 1) * 0.47
				_k.box(Vector3(front + out * 0.2, 2.32, cz), Vector3(0.02, 0.52, 0.44), col.darkened(0.45))
				_k.box(Vector3(front + out * 0.212, 2.18, cz), Vector3(0.012, 0.1, 0.3), col.lightened(0.55))
			_k.box(Vector3(front + out * 0.2, 2.6, mid), Vector3(0.04, 0.04, 1.6), Color("2a1c10"))
		if style != "closed" and rng.randf() < 0.8: # a board on the pavement, two leaves leaning together
			var bz := clampf(mid + (1.9 if rng.randf() < 0.5 else -1.9), free_from + 0.4, float(l.z1) - 0.8)
			var bx := front + out * 1.05
			AnimeProps.place(self, "board_stand", Vector3(bx, 0, bz), PI / 2, Vector3.ONE, col.lerp(Color.WHITE, 0.6))
		if rng.randf() < 0.65: # a banner on a pole
			var nz := clampf(mid + (2.7 if rng.randf() < 0.5 else -2.7), free_from + 0.3, float(l.z1) - 0.5)
			var nx := front + out * 1.1
			AnimeProps.place(self, "banner_pole", Vector3(nx, 0, nz), -PI / 2, Vector3.ONE, col.lerp(Color("f4f1e8"), 0.1))
	# lanterns on wires across the street
	var red: Array[Transform3D] = []
	var pale: Array[Transform3D] = []
	for wz in [31.0, 53.2, 85.0, 100.5]:
		for i in 24:
			var a0 := i / 24.0
			var a1 := (i + 1) / 24.0
			var p0 := Vector3(lerpf(69.75, 80.25, a0), 6.3 - sin(a0 * PI) * 0.55, wz)
			var p1 := Vector3(lerpf(69.75, 80.25, a1), 6.3 - sin(a1 * PI) * 0.55, wz)
			_k.box((p0 + p1) / 2.0, Vector3(p0.distance_to(p1) + 0.01, 0.012, 0.012), Color("0a0b0f"), 0.0, false, 0.0)
		for i in 9:
			var a := (i + 1) / 10.0
			var p := Vector3(lerpf(69.75, 80.25, a), 6.3 - sin(a * PI) * 0.55 - 0.24, wz)
			(red if i % 2 == 0 else pale).append(Transform3D(Basis(), p))
	AnimeProps.many(self, "lantern", red, Color("ff6a4a"))
	AnimeProps.many(self, "lantern", pale, Color("ffe6b8"))
	# covers in the road, a drain along each kerb
	for q in [[74.2, 26.0], [75.9, 44.5], [73.6, 66.0], [76.2, 88.0], [74.8, 104.0]]:
		_k.cyl(Vector3(q[0], Street.height(q[0], q[1]) + 0.012, q[1]), 0.36, 0.02, Color("3a3d44"), false, Basis(), 14)
		_k.cyl(Vector3(q[0], Street.height(q[0], q[1]) + 0.024, q[1]), 0.27, 0.006, Color("4a4e57"), false, Basis(), 14)
	var gz := 20.0
	while gz < 106.0:
		for gx in [72.22, 77.78]:
			_k.box(Vector3(gx, Street.height(gx, gz) + 0.012, gz), Vector3(0.3, 0.02, 0.6), Color("2a2c31"))
			for bar in 4:
				_k.box(Vector3(gx, Street.height(gx, gz) + 0.026, gz - 0.21 + bar * 0.14), Vector3(0.26, 0.008, 0.035), Color("55585f"))
		gz += 11.5


## The first stretch you can climb: the houses round your own (Pixel Den, your house, Momo Bakery).
## Ways up are marked with yellow tape. Nothing here is higher above the last step than a jump and a grab reach (2.7 m).
func _parkour_home() -> void:
	var steel := Color("8a8f96")
	var plank := Color("b08a5a")
	# your own house: the low wall in front (to go over), the little roof over the door, the roof itself
	_k.solid(Vector3(78.9, 0.55, 62.4), Vector3(0.25, 1.1, 3.8))
	_k.solid(Vector3(78.9, 0.55, 68.6), Vector3(0.25, 1.1, 3.8))
	_k.solid(Vector3(79.98, 2.64, 65.5), Vector3(1.0, 0.12, 2.1))
	# a scaffold in front of the bakery (it is being done up): four floors of planks, each reached from the one below
	var sx0 := 78.95
	var sx1 := 80.1 # (clear of the sign on the wall behind it)
	for px in [sx0, sx1]:
		for pz in [72.0, 74.5, 77.0]:
			_k.cyl(Vector3(px, 5.0, pz), 0.04, 10.0, steel)
	for lv in 4:
		var y := 2.4 + lv * 2.4
		var z0 := 72.0 if lv % 2 == 1 or lv == 0 else 74.0
		var z1 := 77.0 if lv % 2 == 0 else 75.0
		_step(Vector3((sx0 + sx1) / 2, y - 0.04, (z0 + z1) / 2), Vector3(sx1 - sx0 + 0.1, 0.08, z1 - z0), plank, 3 if lv == 0 else (2 if lv % 2 == 1 else 4))
		for pz in [72.0, 77.0]: # the rails at the ends
			if pz >= z0 - 0.01 and pz <= z1 + 0.01:
				_k.box(Vector3((sx0 + sx1) / 2, y + 1.0, pz), Vector3(sx1 - sx0, 0.04, 0.04), steel)
	for lv in 4: # cross braces on the street side
		_k.box(Vector3(sx0, 1.2 + lv * 2.4, 74.5), Vector3(0.03, 0.03, 5.6), steel, 0.0, false, 0.0)
	# things to slide under (C at a run): a duct across the alley by Nami Sushi, and one across the roof of Mimasu Mart
	_step(Vector3(90.0, 1.25, 48.8), Vector3(0.5, 0.5, 2.6), Color("9aa0a8"), 0)
	_k.box(Vector3(89.74, 1.02, 48.8), Vector3(0.012, 0.06, 2.6), Color("f2c21b"))
	_step(Vector3(84.9, 13.875 + 1.25, 33.0), Vector3(9.2, 0.5, 0.5), Color("9aa0a8"), 0)
	_k.box(Vector3(84.9, 13.875 + 1.02, 32.74), Vector3(9.2, 0.06, 0.012), Color("f2c21b"))
	_k.box(Vector3(84.9, 13.875 + 1.02, 33.26), Vector3(9.2, 0.06, 0.012), Color("f2c21b"))
	for px in [81.0, 84.9, 88.8]:
		_k.box(Vector3(px, 13.875 + 0.5, 33.0), Vector3(0.08, 1.0, 0.08), Color("6b7078"))
	# things to go over on the pavement: a rail by the road, a few crates
	_k.box(Vector3(78.15, 1.0, 56.5), Vector3(0.06, 0.06, 4.0), steel)
	for pz in [54.5, 56.5, 58.5]:
		_k.box(Vector3(78.15, 0.5, pz), Vector3(0.06, 1.0, 0.06), steel)
	_k.solid(Vector3(78.15, 0.52, 56.5), Vector3(0.1, 1.04, 4.0))
	for q in [[Vector3(78.7, 0, 78.4), 0.9], [Vector3(78.75, 0, 79.3), 0.6]]:
		AnimeProps.place(self, "crate_wood", q[0], 0.0, Vector3.ONE * q[1])
		_k.solid(q[0] + Vector3(0, q[1] / 2, 0), Vector3.ONE * q[1])


func set_mood(glow: float, time: String) -> void:
	for k in _kits:
		if (k as Kit).glow_mat:
			(k as Kit).glow_mat.set_shader_parameter("energy", 2.4 * lerpf(0.3, 1.0, glow))
	var dark := time in ["night", "dusk"]
	for n in night_only:
		(n as Node3D).visible = dark
		for c in (n as Node3D).get_children():
			if c is StaticBody3D:
				(c as StaticBody3D).collision_layer = 1 if dark else 0


func _process(_dt: float) -> void:
	# the lights of the crossing: the street's turn, a yellow moment, the cross street's turn
	var t := fmod(Time.get_ticks_msec() / 1000.0, 26.0)
	var ns := "g" if t < 10.0 else ("y" if t < 12.0 else "r")
	var ew := "g" if (t >= 13.0 and t < 23.0) else ("y" if (t >= 23.0 and t < 25.0) else "r")
	for key in _sig:
		var on := false
		match key:
			"ns_g": on = ns == "g"
			"ns_y": on = ns == "y"
			"ns_r": on = ns == "r"
			"ew_g": on = ew == "g"
			"ew_y": on = ew == "y"
			"ew_r": on = ew == "r"
			"w_ns_g": on = ns == "g" and (t < 8.0 or fmod(t, 0.6) < 0.3)
			"w_ns_r": on = ns != "g"
			"w_ew_g": on = ew == "g" and (t < 21.0 or fmod(t, 0.6) < 0.3)
			"w_ew_r": on = ew != "g"
		for m in _sig[key]:
			(m as StandardMaterial3D).emission_energy_multiplier = 4.0 if on else 0.06
	for s in _steam:
		(s as Node3D).position.y = (s as Node3D).get_meta("y0") + sin(Time.get_ticks_msec() / 700.0 + (s as Node3D).position.x) * 0.05


## Things from the player's asset pack, where they have it: street furniture and trees.
func _from_packs() -> void:
	if not Assets.ready:
		return
	var solid := func(n: Node3D, size: Vector3) -> void:
		if n == null:
			return
		var body := StaticBody3D.new()
		var shape := CollisionShape3D.new()
		var bs := BoxShape3D.new()
		bs.size = size
		shape.shape = bs
		body.position = Vector3(0, size.y / 2.0, 0)
		body.add_child(shape)
		n.add_child(body)
	for p in [Vector3(70.6, 0, 27.2), Vector3(79.4, 0, 41.0), Vector3(70.6, 0, 82.0), Vector3(79.4, 0, 94.6), Vector3(71.0, 0, 15.4)]:
		Assets.place(self, "ProvincialCity/Prefabs/Trash_Can", p, 0.0, 0.85)
	Assets.place(self, "ProvincialCity/Prefabs/Fire_Hydrant", Vector3(79.3, 0, 19.0), 0.0, 0.75)
	Assets.place(self, "ProvincialCity/Prefabs/Fire_Hydrant", Vector3(70.7, 0, 109.5), 0.0, 0.75)
	Assets.place(self, "ProvincialCity/Prefabs/Mailbox_01", Vector3(79.6, 0, 63.4), -PI / 2, 1.25)
	Assets.place(self, "ProvincialCity/Prefabs/Garbage_Container", Vector3(95.2, 0, 49.6), PI, 1.3)
	Assets.place(self, "TownCity/Prefabs/Environment/Tree_01_A", Vector3(100.6, 0, 107.6), 0.4, 4.6)
	Assets.place(self, "TownCity/Prefabs/Environment/Tree_01_C", Vector3(93.0, 0, 108.9), 1.9, 4.0)
	Assets.place(self, "TownCity/Prefabs/Props/Umbrella_01_A", Vector3(101.0, 0, 99.2), 0.0, 2.3)


## Bicycles parked along the houses,
## recycling bins at the mouths of the gaps between them. Nothing of it is solid.
func _own_props() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = hash("own props")
	for q in [[70.12, 36.6, 0], [70.12, 73.0, 0], [70.12, 83.0, 1], [70.12, 99.5, 0], [79.88, 25.3, 1], [79.88, 93.7, 0], [79.88, 98.0, 0]]:
		AnimeProps.place(self, "bicycle", Vector3(q[0], Street.height(q[0], q[1]), q[1]), PI / 2 + (PI if int(q[2]) == 1 else 0.0) + rng.randf_range(-0.12, 0.12), Vector3.ONE,
			[Color("4f8ad6"), Color("e2585c"), Color("54b39c"), Color("f0b84a")][rng.randi() % 4])
	for q in [[70.08, 43.6, PI / 2], [79.92, 87.25, -PI / 2], [71.4, 15.9, PI]]:
		AnimeProps.place(self, "bin_pair", Vector3(q[0], Street.height(q[0], q[1]), q[1]), q[2])


func _spot(sid: String, pos: Vector3, label: String, text: String, event: String, about: String, r := 1.9, extra := {}) -> void:
	var s := {"id": "st." + sid, "zone": "street", "pos": pos, "label": label, "text": text, "event": event, "about": about, "kind": "act", "r": r}
	s.merge(extra, true)
	spots.append(s)


func _person(pid: String, n: String, x: float, z: float, job: String, about: String, look: Dictionary, where: String, extra := {}) -> void:
	var p := {"id": pid, "n": n, "x": x, "z": z, "y": height(x, z), "zone": "street", "job": job, "about": about, "look": look, "where": where}
	p.merge(extra, true)
	people.append(p)


func _mat(slot: String, tint: Color, flat: Color) -> Material:
	return town._photo(slot, tint)


func _lamp_mat(col: Color, key: String) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = col.darkened(0.7)
	m.emission_enabled = true
	m.emission = col
	m.emission_energy_multiplier = 0.06
	_sig[key].append(m)
	return m


# ---- the crossing at the north end: stripes on the road, lights for the cars and for those on foot ----
## The kerb: light stones along every edge of the road, a hand's breadth on the pavement's side, their top a finger higher.
func _kerbs() -> void:
	var a := Color("d9d4cc")
	var b := Color("c9c4c0")
	var top := 0.025
	var h := ROAD_DEEP + top + 0.05
	var run := func(p0: Vector2, p1: Vector2, out: Vector2) -> void:
		var ln := p0.distance_to(p1)
		var n := maxi(1, int(round(ln / 1.25)))
		var d := (p1 - p0) / n
		for i in n:
			var m := p0 + d * (i + 0.5) + out * 0.13
			if on_road(m.x, m.y):
				continue
			var len := ln / n - 0.012
			_k.box(Vector3(m.x, top - h / 2.0, m.y), Vector3(len if absf(d.x) > 0.01 else 0.26, h, len if absf(d.y) > 0.01 else 0.26), a if i % 2 == 0 else b)
	for r in ROADS:
		var p := r.position
		var e := r.end
		# (cut where another road joins, so that no stone lies across it)
		for z0 in [p.y, e.y]:
			var cuts := [p.x, e.x]
			for o in ROADS:
				if o != r and o.position.y < z0 + 0.1 and o.end.y > z0 - 0.1:
					cuts.append_array([o.position.x, o.end.x])
			cuts.sort()
			for i in cuts.size() - 1:
				if cuts[i + 1] - cuts[i] > 0.05:
					run.call(Vector2(cuts[i], z0), Vector2(cuts[i + 1], z0), Vector2(0, -1 if z0 == p.y else 1))
		for x0 in [p.x, e.x]:
			var cuts := [p.y, e.y]
			for o in ROADS:
				if o != r and o.position.x < x0 + 0.1 and o.end.x > x0 - 0.1:
					cuts.append_array([clampf(o.position.y, p.y, e.y), clampf(o.end.y, p.y, e.y)])
			cuts.sort()
			for i in cuts.size() - 1:
				if cuts[i + 1] - cuts[i] > 0.05:
					run.call(Vector2(x0, cuts[i]), Vector2(x0, cuts[i + 1]), Vector2(-1 if x0 == p.x else 1, 0))


func _crossing() -> void:
	var rd := 0.012 - ROAD_DEEP
	var white := Color("dcdcd6")
	var z := 9.85
	while z < 14.3: # across the cross street, on both sides of the junction
		_k.box(Vector3(70.0, rd, z), Vector3(2.4, 0.02, 0.45), white)
		_k.box(Vector3(80.0, rd, z), Vector3(2.4, 0.02, 0.45), white)
		z += 0.9
	var x := 72.35
	while x < 77.8: # across the street itself
		_k.box(Vector3(x, rd, 16.3), Vector3(0.45, 0.02, 2.4), white)
		x += 0.9
	_k.box(Vector3(75.0, rd, 18.1), Vector3(5.6, 0.02, 0.3), white)
	_k.box(Vector3(68.2, rd, 12.0), Vector3(0.3, 0.02, 4.6), white)
	_k.box(Vector3(81.8, rd, 12.0), Vector3(0.3, 0.02, 4.6), white)
	# the lights for the cars: one for the street (seen coming up from the south), two for the cross street
	var heads := [[Vector3(78.9, 0, 15.3), Vector3(-2.2, 0, 0), 0.0, "ns"], [Vector3(71.1, 0, 15.5), Vector3(0, 0, -2.4), -PI / 2, "ew"], [Vector3(78.9, 0, 8.6), Vector3(0, 0, 2.4), PI / 2, "ew"]]
	for h in heads:
		var p: Vector3 = h[0]
		var arm: Vector3 = h[1]
		_k.cyl(p + Vector3(0, 2.9, 0), 0.08, 5.8, Color("2a2d33"))
		_k.box(p + arm / 2 + Vector3(0, 5.6, 0), Vector3(absf(arm.x) + 0.1, 0.1, absf(arm.z) + 0.1), Color("2a2d33"))
		var hp := p + arm + Vector3(0, 5.35, 0)
		_k.box(hp, Vector3(1.25, 0.46, 0.22), Color("15171c"), h[2])
		var i := 0
		for c in [["g", Color("2dffb0")], ["y", Color("ffc83a")], ["r", Color("ff3a2e")]]:
			var off := Vector3(-0.38 + i * 0.38, 0, 0.12).rotated(Vector3.UP, h[2])
			var lamp := town._mesh(self, town._unit_sphere, _lamp_mat(c[1], str(h[3]) + "_" + str(c[0])), hp + off, Vector3(0.15, 0.15, 0.06))
			lamp.rotation.y = h[2]
			i += 1
	# the lights for those on foot, at both ends of each striped crossing
	var feet := [[Vector3(68.7, 0, 15.1), PI, "w_ns"], [Vector3(68.7, 0, 8.9), 0.0, "w_ns"], [Vector3(81.3, 0, 15.1), PI, "w_ns"], [Vector3(81.3, 0, 8.9), 0.0, "w_ns"], [Vector3(71.5, 0, 17.6), PI / 2, "w_ew"], [Vector3(78.5, 0, 17.6), -PI / 2, "w_ew"]]
	for f in feet:
		var p2: Vector3 = f[0]
		_k.cyl(p2 + Vector3(0, 1.5, 0), 0.05, 3.0, Color("2a2d33"))
		_k.box(p2 + Vector3(0, 2.75, 0), Vector3(0.34, 0.66, 0.2), Color("15171c"), f[1])
		for c2 in [["r", Color("ff3a2e"), 0.15], ["g", Color("2dffb0"), -0.15]]:
			var lm := town._box(self, Vector3(0.22, 0.22, 0.03), p2 + Vector3(0, 2.75 + c2[2], 0) + Vector3(0, 0, 0.11).rotated(Vector3.UP, f[1]), _lamp_mat(c2[1], str(f[2]) + "_" + str(c2[0])))
			lm.rotation.y = f[1]


# ---- the station entrance at the north end ----
func _station() -> void:
	var conc := _mat("concrete_a", Color("c9ccd0"), Color("8a8d92"))
	var tile := _mat("pave_a", Color("e4e2dc"), Color("9a9a96"))
	town._box(self, Vector3(4.0, 6.6, 6.0), Vector3(68.0, 3.3, 4.6), conc)
	town._box(self, Vector3(4.0, 6.6, 6.0), Vector3(82.0, 3.3, 4.6), conc)
	town._box(self, Vector3(10.0, 6.6, 0.4), Vector3(75.0, 3.3, 1.8), conc)
	town._box(self, Vector3(18.6, 0.5, 7.6), Vector3(75.0, 6.85, 5.2), town._std(Color("2a2d33"), 0.6))
	town._box(self, Vector3(10.0, 1.6, 0.3), Vector3(75.0, 5.8, 7.5), town._std(Color("1c1f26"), 0.6))
	town._box(self, Vector3(10.0, 0.04, 5.6), Vector3(75.0, 0.02, 4.8), tile)
	for x in [70.2, 79.8]:
		town._box(self, Vector3(0.5, 5.0, 0.5), Vector3(x, 2.5, 7.4), town._std(Color("3a3d44"), 0.5, 0.4))
	town._solid(66.0, 70.0, 1.6, 7.6, 6.6)
	town._solid(80.0, 84.0, 1.6, 7.6, 6.6)
	town._solid(70.0, 80.0, 1.4, 5.3, 6.6)
	town._sign(self, "Hoshikawa Station", Color("27e0ff"), 10.0, Vector3(75.0, 5.8, 7.72), true, 1.1, "station")
	# the ticket gates, the stairs down behind them, the boards
	for i in 6:
		var gx := 71.0 + i * 1.6
		_k.box(Vector3(gx, 0.5, 4.9), Vector3(0.32, 1.0, 1.5), Color("c9ccd0"))
		_k.box(Vector3(gx, 1.02, 5.5), Vector3(0.26, 0.03, 0.26), Color("3dff9e") if i % 3 != 2 else Color("ff3a2e"), 0.0, true)
		_k.box(Vector3(gx, 0.7, 5.66), Vector3(0.2, 0.2, 0.02), Color("27c0ff"), 0.0, true)
	for i in 8: # the stairs up to the platforms, going into the dark
		_k.box(Vector3(75.0, 0.08 + i * 0.16, 4.0 - i * 0.25), Vector3(8.6, 0.16, 0.26), Color("4a4d54").darkened(i * 0.1))
	_k.box(Vector3(75.0, 1.5, 2.05), Vector3(8.6, 3.0, 0.06), Color("0a0b0e"))
	_k.box(Vector3(75.0, 3.9, 3.4), Vector3(4.6, 0.9, 0.12), Color("0c0d10"))
	_k.box(Vector3(75.0, 3.9, 3.47), Vector3(4.4, 0.74, 0.02), Color("1a1206"), 0.0, true)
	Kit.words(self, "23:41  LOCAL   Minato-Higashi\n23:56  LAST    Kawabe", Vector3(75.0, 3.9, 3.5), 0.2, Color("ffb32b"))
	_k.box(Vector3(71.0, 2.4, 2.1), Vector3(1.8, 1.3, 0.04), Color("eef4f8"), 0.0, true)        # the map of the lines
	for i in 4:
		_k.box(Vector3(71.0, 2.0 + i * 0.26, 2.13), Vector3(1.5 - i * 0.2, 0.04, 0.01), [Color("ff3a2e"), Color("2f8fd8"), Color("3dbf7a"), Color("f0b23e")][i])
	# ticket machines on the left, a clock, lockers on the right
	for i in 3:
		_k.box(Vector3(70.25, 1.0, 5.9 + i * 0.5 - 0.5), Vector3(0.4, 1.9, 0.46), Color("d8dade"))
		_k.box(Vector3(70.46, 1.25, 5.9 + i * 0.5 - 0.5), Vector3(0.02, 0.4, 0.34), Color("9fd0ff"), 0.0, true)
	_k.cyl(Vector3(75.0, 4.9, 7.2), 0.42, 0.1, Color("f4f1e8"), true, Basis(Vector3.RIGHT, PI / 2), 16)
	_k.box(Vector3(75.0, 5.0, 7.27), Vector3(0.03, 0.3, 0.01), Color("15171c"))
	_k.box(Vector3(75.1, 4.9, 7.27), Vector3(0.2, 0.03, 0.01), Color("15171c"))
	for i in 6:
		_k.box(Vector3(79.76, 0.45 + (i / 3) * 0.8, 5.6 + (i % 3) * 0.5), Vector3(0.4, 0.76, 0.46), Color("5a6a7a") if (i % 2) else Color("6a7a8a"))
	town._light(self, Vector3(73.0, 4.6, 5.6), Color("eaf4ff"), 2.4, 10.0)
	town._light(self, Vector3(77.0, 4.6, 5.6), Color("eaf4ff"), 2.4, 10.0)
	_k.box(Vector3(75.0, 6.55, 5.6), Vector3(7.0, 0.05, 0.3), Color("eaf4ff"), 0.0, true)
	_person("ines", "Isao Kato", 78.6, 6.7, "station attendant of Hoshikawa Station", "the attendant of Hoshikawa Station on the late shift, by the ticket gates",
		{"skin": "#eec39a", "hair": "#2b2b33", "style": "short", "shirt": "#2f4a8a", "pants": "#1f2a44", "dress": false, "hat": "cap"}, "at the gates of Hoshikawa Station")
	_spot("gates", Vector3(75.0, 0, 6.3), "E · Go through the ticket gates", "Go through the ticket gates.", "go through the ticket gates of Hoshikawa Station to catch a train", "Hoshikawa Station, the way out of the neighbourhood: where the train goes, and whether it is still running, is up to the story.", 1.7)
	_spot("board", Vector3(71.3, 0, 6.6), "E · Read the departures", "Read the departure board.", "stop under the departure board of Hoshikawa Station and read it", "An amber board of the last trains of the night, and a map of the lines.", 1.3)


# ---- the bus stop on the cross street ----
func _busstop() -> void:
	var p := Vector3(66.7, 0, 16.25)
	_k.box(p + Vector3(0, 2.45, -0.1), Vector3(3.6, 0.08, 1.5), Color("2f4a5a"))
	_k.box(p + Vector3(0, 1.3, 0.5), Vector3(3.4, 2.2, 0.05), Color("5a7a8a"))
	for sx in [-1.0, 1.0]:
		_k.cyl(p + Vector3(sx * 1.7, 1.22, 0.5), 0.05, 2.45, Color("26282e"))
		_k.cyl(p + Vector3(sx * 1.7, 1.22, -0.7), 0.05, 2.45, Color("26282e"))
	_k.box(p + Vector3(1.0, 1.3, 0.46), Vector3(1.1, 1.6, 0.03), Color("ffd0e8"), 0.0, true)      # a lit advertisement
	_k.box(p + Vector3(-0.5, 0.45, 0.2), Vector3(2.0, 0.06, 0.4), Color("c9a86a"))
	for sx in [-1.4, 0.4]:
		_k.box(p + Vector3(sx, 0.22, 0.2), Vector3(0.06, 0.44, 0.36), Color("26282e"))
	_k.solid(p + Vector3(0, 1.2, 0.3), Vector3(3.6, 2.4, 0.7))
	_k.cyl(Vector3(69.2, 1.3, 15.9), 0.04, 2.6, Color("8a8f96"))
	_k.cyl(Vector3(69.2, 2.5, 15.9), 0.32, 0.05, Color("f0b23e"), false, Basis(Vector3.RIGHT, PI / 2), 14)
	_k.box(Vector3(69.2, 1.6, 15.9), Vector3(0.5, 0.8, 0.04), Color("f4f1e8"))
	Kit.words(self, "Lantern St.\nNorth", Vector3(69.2, 1.72, 15.87), 0.1, Color("26282e"), PI)
	town._light(self, p + Vector3(0, 2.2, -0.2), Color("fff0e0"), 1.2, 6.0)
	_spot("bus", Vector3(66.2, 0, 15.2), "E · Wait for the bus", "Wait for the bus.", "wait at the bus stop on the cross street for the next bus", "A bus stop with a bench and a lit advertisement; the night bus comes when it comes, and who gets off is another matter.", 1.6)


# ---- the side alley, behind the sushi restaurant ----
func _alley() -> void:
	var conc := _mat("concrete_b", Color("a8a8a4"), Color("6a6a66"))
	town._box(self, Vector3(16.6, 0.03, 3.3), Vector3(88.7, 0.015, 48.75), _mat("asphalt_a", Color("9a9a9a"), Color("2a2a2c")))
	town._box(self, Vector3(7.8, 3.4, 4.1), Vector3(93.3, 1.7, 45.05), conc)       # the kitchen at the back of the restaurant
	town._box(self, Vector3(8.0, 0.2, 4.3), Vector3(93.3, 3.5, 45.05), town._std(Color("2a2d33"), 0.7))
	town._box(self, Vector3(7.8, 2.6, 0.3), Vector3(93.3, 1.3, 50.55), conc)       # a wall along the other side
	town._solid(89.4, 97.2, 43.0, 47.1, 3.4)
	town._solid(89.4, 97.2, 50.4, 50.7, 2.6)
	# the end: a wire fence, and the dark behind it
	for i in 5:
		_k.cyl(Vector3(97.0, 1.2, 47.2 + i * 0.8), 0.04, 2.4, Color("5a5d63"))
	for i in 9:
		_k.box(Vector3(97.0, 0.3 + i * 0.26, 48.75), Vector3(0.02, 0.02, 3.3), Color("6a6d73"))
	for i in 12:
		_k.box(Vector3(97.0, 1.3, 47.25 + i * 0.28), Vector3(0.02, 2.2, 0.02), Color("6a6d73"))
	town._solid(96.9, 97.2, 47.1, 50.4, 2.4)
	# the back door of the restaurant, under a bare bulb
	_k.box(Vector3(86.5, 1.05, 47.06), Vector3(1.0, 2.1, 0.08), Color("4a5560"))
	_k.box(Vector3(86.85, 1.0, 47.11), Vector3(0.08, 0.16, 0.04), Color("c9ccd0"))
	_k.box(Vector3(86.5, 0.05, 47.4), Vector3(1.3, 0.1, 0.6), Color("7a7d83"))
	_k.cyl(Vector3(86.5, 2.45, 47.25), 0.07, 0.12, Color("ffd08a"), true)
	town._light(self, Vector3(86.5, 2.3, 47.9), Color("ffc070"), 1.8, 7.0)
	# what a kitchen puts out the back: bins, crates of bottles, gas, the fan and its pipe, a mop
	for i in 3:
		AnimeProps.place(self, "bin", Vector3(82.6 + i * 0.85, 0, 47.55), i * 0.4, Vector3.ONE, [Color("5b8fc0"), Color("5fa071"), Color("8d97ad")][i])
	_k.solid(Vector3(83.45, 0.5, 47.55), Vector3(2.5, 1.0, 0.7))
	for i in 5:
		AnimeProps.place(self, "crate_beer", Vector3(88.5 + (i % 2) * 0.05, i * 0.3, 47.5), 0.0, Vector3.ONE, Color("f0b84a") if i % 2 else Color("e2585c"))
	_k.solid(Vector3(88.5, 0.8, 47.5), Vector3(0.6, 1.6, 0.5))
	for i in 3:
		AnimeProps.place(self, "gas_bottle", Vector3(90.4 + i * 0.42, 0, 47.42), i * 0.7)
	_k.box(Vector3(93.0, 2.5, 47.3), Vector3(1.0, 0.8, 0.5), Color("8a8f96"))
	_k.cyl(Vector3(93.0, 2.5, 47.57), 0.3, 0.04, Color("26282e"), false, Basis(Vector3.RIGHT, PI / 2), 12)
	_k.box(Vector3(94.2, 3.0, 47.25), Vector3(0.3, 2.4, 0.3), Color("9aa0a8"))
	_k.cyl(Vector3(95.6, 0.75, 47.3), 0.02, 1.5, Color("c9a86a"), false, Basis(Vector3.FORWARD, 0.12))
	_k.cyl(Vector3(95.2, 0.16, 47.5), 0.16, 0.32, Color("3f8fd8"), false, Basis(), 8, 1.15)
	# along the other wall: an air conditioner dripping, pipes, wet boxes, a crate with a cat on it
	AnimeProps.place(self, "aircon", Vector3(84.5, 2.1, 50.2), PI, Vector3(0.75, 0.75, 0.55))
	_k.cyl(Vector3(82.0, 2.0, 50.4), 0.05, 4.0, Color("5a5d63"))
	_k.cyl(Vector3(90.0, 1.8, 50.34), 0.04, 3.6, Color("5a5d63"), false, Basis(Vector3.FORWARD, PI / 2))
	for i in 4:
		AnimeProps.place(self, "card_box", Vector3(91.6 + i * 0.36, (i % 2) * 0.386, 50.0), PI + [0.06, -0.1, -0.05, 0.12][i])
	_k.box(Vector3(94.6, 0.2, 49.7), Vector3(0.6, 0.4, 0.5), Color("3f6a8a"))
	_cat(Vector3(94.6, 0.4, 49.7), 2.4)
	_k.box(Vector3(87.2, 0.02, 49.2), Vector3(1.6, 0.012, 0.9), Color("15171c"))                   # a puddle
	_person("kazu", "Kazu Ibe", 87.9, 48.4, "apprentice at Nami Sushi", "the apprentice of Nami Sushi, on a break at its back door with his apron still on; three years of washing rice",
		{"skin": "#eec39a", "hair": "#1f1a17", "style": "short", "shirt": "#f4f1e8", "pants": "#26282e", "dress": false}, "in the alley behind Nami Sushi")
	_spot("backdoor", Vector3(86.5, 0, 48.2), "E · Knock on the back door", "Knock on the back door of Nami Sushi.", "knock on the kitchen's back door of the sushi restaurant in the side alley", "The back of Nami Sushi: bins, crates of empty bottles, a fan blowing the smell of rice vinegar, a door that the staff use.", 1.3)
	_spot("cat", Vector3(94.3, 0, 49.0), "E · Crouch down to the cat", "Crouch down and hold a hand out to the stray cat.", "crouch down in the alley and hold out a hand to the stray cat that lives there", "A grey stray with a torn ear that owns the alley and takes fish from the kitchen door; it decides for itself who it likes.", 1.4)


func _cat(p: Vector3, rot: float) -> void:
	var c := Color("8a8f96")
	_k.box(p + Vector3(0, 0.12, 0), Vector3(0.2, 0.2, 0.42), c, rot)
	_k.box(p + Vector3(0, 0.28, 0.2).rotated(Vector3.UP, rot), Vector3(0.18, 0.17, 0.17), c, rot)
	for sx in [-1.0, 1.0]:
		_k.cyl(p + Vector3(sx * 0.06, 0.4, 0.2).rotated(Vector3.UP, rot), 0.035, 0.08, c.darkened(0.2), false, Basis(), 4, 0.0)
		_k.box(p + Vector3(sx * 0.04, 0.3, 0.29).rotated(Vector3.UP, rot), Vector3(0.025, 0.025, 0.01), Color("d8ff6a"), rot, true)
	_k.cyl(p + Vector3(0.08, 0.1, -0.28).rotated(Vector3.UP, rot), 0.03, 0.3, c.darkened(0.15), false, Basis(Vector3.RIGHT, 1.2) * Basis(Vector3.UP, rot))


# ---- the shrine on its terrace ----
func _shrine() -> void:
	var stone := _mat("stone_b", Color("b8b8b0"), Color("7a7a74"))
	var pave := _mat("pave_a", Color("d0cdc4"), Color("8a8a84"))
	var gravel := _mat("gravel_a", Color("c9c6bd"), Color("8f8c84"))
	var red := Color("c8402a")
	town._box(self, Vector3(12.0, 0.04, 4.0), Vector3(51.0, 0.02, 108.8), gravel)
	town._box(self, Vector3(2.4, 0.05, 4.0), Vector3(51.0, 0.03, 108.8), pave)
	town._box(self, Vector3(11.4, 2.0, 7.7), Vector3(51.0, 1.0, 99.25), stone)
	town._box(self, Vector3(11.2, 0.04, 7.5), Vector3(51.0, 2.02, 99.25), pave)
	for i in 10:
		var hh := (i + 1) * 0.2
		town._box(self, Vector3(4.6, hh, 0.4), Vector3(51.0, hh / 2, 106.8 - i * 0.4), stone)
	for sx in [-1.0, 1.0]:
		town._box(self, Vector3(0.4, 2.5, 4.2), Vector3(51.0 + sx * 2.5, 1.25, 105.0), stone)
		# stone guardians at the foot of the steps, stone lanterns at their head
		_k.box(Vector3(51.0 + sx * 3.4, 0.4, 107.5), Vector3(0.7, 0.8, 0.9), Color("8f8f88"))
		_k.box(Vector3(51.0 + sx * 3.4, 1.05, 107.5), Vector3(0.45, 0.55, 0.7), Color("9a9a92"))
		_k.box(Vector3(51.0 + sx * 3.4, 1.45, 107.75), Vector3(0.4, 0.4, 0.4), Color("a4a49c"))
		_stone_lantern(Vector3(51.0 + sx * 3.0, 2.04, 101.6))
	# the gate
	for sx in [-1.0, 1.0]:
		_k.cyl(Vector3(51.0 + sx * 1.9, 2.1, 110.3), 0.2, 4.2, red, false, Basis(), 12, 0.85)
		_k.cyl(Vector3(51.0 + sx * 1.9, 0.2, 110.3), 0.27, 0.4, Color("15171c"))
	_k.box(Vector3(51.0, 4.35, 110.3), Vector3(5.6, 0.26, 0.34), Color("15171c"))
	_k.box(Vector3(51.0, 4.14, 110.3), Vector3(5.2, 0.2, 0.3), red)
	_k.box(Vector3(51.0, 3.4, 110.3), Vector3(4.4, 0.2, 0.22), red)
	_k.box(Vector3(51.0, 3.77, 110.3), Vector3(0.5, 0.55, 0.12), Color("15171c"))
	_k.solid(Vector3(49.1, 2.0, 110.3), Vector3(0.5, 4.0, 0.5))
	_k.solid(Vector3(52.9, 2.0, 110.3), Vector3(0.5, 4.0, 0.5))
	# the hall: raised floor, wooden walls with lattice doors, a tiled roof, steps, the offering box, the bell
	var wood := _mat("wood_b", Color("9a6a48"), Color("6a4630"))
	var hall := Vector3(51.0, 2.04, 97.5)
	town._box(self, Vector3(5.0, 0.4, 3.2), hall + Vector3(0, 0.2, 0), town._std(Color("4a3424")))
	town._box(self, Vector3(4.2, 2.3, 2.5), hall + Vector3(0, 1.55, 0), wood)
	var rmat: Material = _mat("roof_b", Color("6a7078"), Color("2a2d33"))
	if rmat is StandardMaterial3D:
		(rmat as StandardMaterial3D).cull_mode = BaseMaterial3D.CULL_DISABLED
	town._mesh(self, town._gable(4.4, 2.8, 1.7, 1.2), rmat, hall + Vector3(0, 2.7, 0))
	_k.box(hall + Vector3(0, 4.42, 0), Vector3(6.6, 0.16, 0.2), Color("15171c"))
	for sx in [-1.0, 1.0]:
		_k.cyl(hall + Vector3(sx * 2.25, 1.55, 1.45), 0.11, 2.3, red)
		_k.box(hall + Vector3(sx * 0.55, 1.45, 1.27), Vector3(1.0, 1.9, 0.05), Color("e6dcc6"))
		for i in 4:
			_k.box(hall + Vector3(sx * 0.55 - 0.375 + i * 0.25, 1.45, 1.3), Vector3(0.03, 1.9, 0.03), Color("3a2618"))
	for i in 3:
		_k.box(hall + Vector3(0, 0.07 + (2 - i) * 0.13, 1.75 + i * 0.26), Vector3(2.6, 0.13, 0.28), Color("5a4030"))
	_k.cyl(hall + Vector3(0, 2.72, 1.55), 0.07, 4.4, Color("d9c38a"), false, Basis(Vector3.FORWARD, PI / 2))   # the straw rope
	for i in 4:
		_k.box(hall + Vector3(-1.2 + i * 0.8, 2.45, 1.57), Vector3(0.12, 0.4, 0.01), Color("f6f6f2"))
	_k.cyl(hall + Vector3(0, 2.5, 1.62), 0.14, 0.2, Color("c9a53a"))                                                 # the bell and its rope
	_k.cyl(hall + Vector3(0, 1.55, 1.66), 0.035, 1.8, Color("c8402a"))
	_k.box(hall + Vector3(0, 0.3, 2.95), Vector3(1.1, 0.6, 0.55), Color("5a4030"))                                   # the offering box
	for i in 6:
		_k.box(hall + Vector3(-0.42 + i * 0.17, 0.61, 2.95), Vector3(0.05, 0.03, 0.5), Color("2a1c12"))
	_k.cyl(hall + Vector3(-1.6, 2.4, 1.6), 0.16, 0.4, Color("ffd9a0"), true)
	_k.cyl(hall + Vector3(1.6, 2.4, 1.6), 0.16, 0.4, Color("ffd9a0"), true)
	town._light(self, hall + Vector3(0, 2.2, 2.6), Color("ffcf8a"), 1.8, 9.0)
	# fortunes on a rack, wishes on wooden tablets
	_k.box(Vector3(54.8, 2.5, 100.6), Vector3(0.45, 0.9, 0.4), red)
	_k.box(Vector3(54.8, 3.0, 100.6), Vector3(0.6, 0.08, 0.55), Color("15171c"))
	for sx in [-1.0, 1.0]:
		_k.cyl(Vector3(55.6, 2.75, 101.6 + sx * 0.7), 0.04, 1.5, Color("5a4030"))
	for i in 3:
		_k.box(Vector3(55.6, 2.6 + i * 0.35, 101.6), Vector3(0.03, 0.03, 1.4), Color("5a4030"))
		for j in 8:
			_k.box(Vector3(55.6, 2.5 + i * 0.35, 101.0 + j * 0.17), Vector3(0.02, 0.18, 0.05), Color("f6f6f2"))
	for sx in [-1.0, 1.0]:
		_k.cyl(Vector3(47.0, 2.85, 101.4 + sx * 0.8), 0.05, 1.7, Color("5a4030"))
	_k.box(Vector3(47.0, 3.75, 101.4), Vector3(0.5, 0.08, 2.0), Color("3a2618"))
	for i in 10:
		_k.box(Vector3(47.0, 2.9 + (i % 2) * 0.24, 100.7 + i * 0.155), Vector3(0.03, 0.2, 0.13), Color("d9b98a"))
	_k.solid(Vector3(54.8, 2.6, 100.6), Vector3(0.6, 1.2, 0.6))
	# the water basin under its little roof, below
	var bp := Vector3(55.3, 0, 108.4)
	_k.box(bp + Vector3(0, 0.35, 0), Vector3(1.4, 0.7, 0.8), Color("8f8f88"))
	_k.box(bp + Vector3(0, 0.71, 0), Vector3(1.2, 0.02, 0.6), Color("5ab8d8"), 0.0, true)
	for sx in [-1.0, 1.0]:
		for sz in [-1.0, 1.0]:
			_k.cyl(bp + Vector3(sx * 0.85, 1.1, sz * 0.55), 0.05, 2.2, Color("5a4030"))
	_k.box(bp + Vector3(0, 2.3, 0), Vector3(2.3, 0.1, 1.7), Color("3a3f48"))
	_k.cyl(bp + Vector3(0.3, 0.78, 0), 0.015, 0.5, Color("c9a86a"), false, Basis(Vector3.FORWARD, PI / 2))
	_k.solid(bp + Vector3(0, 0.6, 0), Vector3(1.5, 1.2, 0.9))
	# a red fence along both sides
	for sx in [-1.0, 1.0]:
		var fx: float = 51.0 + sx * 5.9
		_k.box(Vector3(fx, 0.95, 108.6), Vector3(0.06, 0.06, 4.2), red)
		_k.box(Vector3(fx, 0.55, 108.6), Vector3(0.06, 0.06, 4.2), red)
		for i in 8:
			_k.box(Vector3(fx, 0.55, 106.7 + i * 0.55), Vector3(0.08, 1.1, 0.08), red)
		_k.box(Vector3(fx - sx * 0.25, 2.55, 99.4), Vector3(0.06, 0.06, 7.0), red)
		for i in 11:
			_k.box(Vector3(fx - sx * 0.25, 2.35, 96.0 + i * 0.68), Vector3(0.08, 0.7, 0.08), red)
	town._light(self, Vector3(51.0, 3.2, 109.4), Color("ffd0a0"), 1.2, 8.0)
	_person("aya", "Akira Kisaragi", 53.4, 108.9, "keeper of Tsukimi Shrine", "the young keeper of the small Tsukimi Shrine; he sweeps its court at odd hours",
		{"skin": "#f6d3b3", "hair": "#1f1a17", "fem": false, "style": "pony", "shirt": "#f6f6f2", "pants": "#c8402a", "dress": false}, "in the court of Tsukimi Shrine")
	_spot("pray", Vector3(51.0, 2.0, 101.1), "E · Pray at the shrine", "Throw a coin, ring the bell and pray.", "throw a coin into the offering box of the small shrine, ring the bell and pray", "Tsukimi Shrine, a small old shrine on a stone terrace behind the street; what is prayed for here has a way of being heard, one way or another.", 1.5)
	_spot("fortune", Vector3(54.0, 2.0, 100.9), "E · Draw a fortune", "Draw a paper fortune.", "draw a paper fortune slip at the shrine and read it", "A red box of folded fortunes, from great blessing to great curse; the bad ones are tied to the rack and left behind.", 1.2)
	_spot("basin", Vector3(54.4, 0, 109.2), "E · Rinse your hands at the basin", "Rinse your hands at the water basin.", "rinse hands and mouth at the stone water basin before going up to the shrine", "A stone basin of cold running water with a bamboo ladle.", 1.2)


func _stone_lantern(p: Vector3) -> void:
	_k.cyl(p + Vector3(0, 0.1, 0), 0.3, 0.2, Color("8f8f88"), false, Basis(), 6)
	_k.cyl(p + Vector3(0, 0.65, 0), 0.11, 0.9, Color("9a9a92"), false, Basis(), 6)
	_k.cyl(p + Vector3(0, 1.15, 0), 0.26, 0.1, Color("8f8f88"), false, Basis(), 6)
	_k.box(p + Vector3(0, 1.38, 0), Vector3(0.3, 0.36, 0.3), Color("ffd08a"), 0.0, true)
	_k.cyl(p + Vector3(0, 1.72, 0), 0.4, 0.32, Color("7f7f78"), false, Basis(), 6, 0.1)
	_k.solid(p + Vector3(0, 0.9, 0), Vector3(0.6, 1.8, 0.6))
	town._light(self, p + Vector3(0, 1.5, 0.4), Color("ffc880"), 1.3, 6.5)


# ---- the little park ----
func _park() -> void:
	town._box(self, Vector3(14.0, 0.04, 12.4), Vector3(98.5, 0.02, 104.2), _mat("sand_a", Color("d8cdb0"), Color("b0a078")))
	var green := Color("3f7a52")
	# a low fence all around, open towards the cross street
	for seg in [[Vector3(98.5, 0, 97.9), 14.2, true], [Vector3(91.4, 0, 104.2), 12.6, false], [Vector3(105.6, 0, 104.2), 12.6, false], [Vector3(94.0, 0, 110.5), 5.2, true], [Vector3(103.2, 0, 110.5), 4.8, true]]:
		var c: Vector3 = seg[0]
		var ln: float = seg[1]
		_k.box(c + Vector3(0, 0.75, 0), Vector3(ln if seg[2] else 0.06, 0.06, 0.06 if seg[2] else ln), green)
		_k.box(c + Vector3(0, 0.4, 0), Vector3(ln if seg[2] else 0.06, 0.06, 0.06 if seg[2] else ln), green)
		var n := int(ln / 1.3)
		for i in n + 1:
			var o := -ln / 2 + ln * i / n
			_k.box(c + (Vector3(o, 0.4, 0) if seg[2] else Vector3(0, 0.4, o)), Vector3(0.08, 0.8, 0.08), green)
	# the swings
	var sp := Vector3(95.2, 0, 101.4)
	_k.cyl(sp + Vector3(0, 2.3, 0), 0.05, 3.4, Color("c8483c"), false, Basis(Vector3.FORWARD, PI / 2))
	for sx in [-1.0, 1.0]:
		for sz in [-1.0, 1.0]:
			_k.cyl(sp + Vector3(sx * 1.7, 1.15, sz * 0.5), 0.045, 2.5, Color("c8483c"), false, Basis(Vector3.RIGHT, -sz * 0.42))
	for sx in [-0.7, 0.7]:
		_k.box(sp + Vector3(sx, 0.5, 0), Vector3(0.5, 0.04, 0.2), Color("26282e"))
		for q in [-0.22, 0.22]:
			_k.box(sp + Vector3(sx + q, 1.4, 0), Vector3(0.015, 1.8, 0.015), Color("8a8f96"))
	# the slide
	var sl := Vector3(102.2, 0, 101.2)
	_k.box(sl + Vector3(0, 1.5, 0), Vector3(1.0, 0.08, 1.0), Color("3f8fd8"))
	for sx in [-1.0, 1.0]:
		for sz in [-1.0, 1.0]:
			_k.cyl(sl + Vector3(sx * 0.45, 0.75, sz * 0.45), 0.04, 1.5, Color("f0b23e"))
		_k.box(sl + Vector3(sx * 0.48, 1.85, 0), Vector3(0.04, 0.6, 1.0), Color("f0b23e"))
		_k.box(sl + Vector3(sx * 0.36, 0.86, 1.95), Vector3(0.06, 0.22, 3.3), Color("c8483c"), 0.0, false, 0.47)
	_k.box(sl + Vector3(0, 0.78, 1.95), Vector3(0.7, 0.04, 3.3), Color("d8dde2"), 0.0, false, 0.47)
	for i in 5:
		_k.box(sl + Vector3(0, 0.25 + i * 0.28, -0.6 - (4 - i) * 0.08), Vector3(0.6, 0.04, 0.1), Color("f0b23e"))
	_k.solid(sl + Vector3(0, 1.0, 0), Vector3(1.0, 2.0, 1.0))
	# the sandpit, the climbing frame, a horse on a spring
	var sb := Vector3(102.6, 0, 107.2)
	for q in [[Vector3(0, 0.12, -1.3), Vector3(2.8, 0.24, 0.16)], [Vector3(0, 0.12, 1.3), Vector3(2.8, 0.24, 0.16)], [Vector3(-1.3, 0.12, 0), Vector3(0.16, 0.24, 2.6)], [Vector3(1.3, 0.12, 0), Vector3(0.16, 0.24, 2.6)]]:
		_k.box(sb + q[0], q[1], Color("8a6a48"))
	_k.box(sb + Vector3(0, 0.07, 0), Vector3(2.5, 0.06, 2.5), Color("e8dcb8"))
	_k.cyl(sb + Vector3(0.4, 0.22, 0.3), 0.14, 0.26, Color("c8483c"), false, Basis(), 8, 1.2)
	_k.cyl(sb + Vector3(-0.5, 0.2, -0.4), 0.3, 0.22, Color("dccfa8"), false, Basis(), 8, 0.4)
	var jg := Vector3(95.4, 0, 106.6)
	for ix in 3:
		for iz in 3:
			_k.cyl(jg + Vector3(-1.0 + ix, 1.1, -1.0 + iz), 0.035, 2.2, [Color("3f8fd8"), Color("f0b23e"), Color("c8483c")][(ix + iz) % 3])
	for lv in 3:
		for i in 3:
			_k.cyl(jg + Vector3(0, 0.7 + lv * 0.72, -1.0 + i), 0.03, 2.0, Color("3f8fd8"), false, Basis(Vector3.FORWARD, PI / 2))
			_k.cyl(jg + Vector3(-1.0 + i, 0.7 + lv * 0.72, 0), 0.03, 2.0, Color("f0b23e"), false, Basis(Vector3.RIGHT, PI / 2))
	_k.solid(jg + Vector3(0, 1.1, 0), Vector3(2.1, 2.2, 2.1))
	var hr := Vector3(99.0, 0, 104.6)
	_k.cyl(hr + Vector3(0, 0.2, 0), 0.1, 0.4, Color("26282e"), false, Basis(), 8)
	_k.box(hr + Vector3(0, 0.55, 0), Vector3(0.26, 0.3, 0.8), Color("ff8a4a"))
	_k.box(hr + Vector3(0, 0.82, 0.36), Vector3(0.22, 0.34, 0.26), Color("ff8a4a"))
	_k.cyl(hr + Vector3(0, 0.78, 0.2), 0.02, 0.5, Color("26282e"), false, Basis(Vector3.FORWARD, PI / 2))
	# benches, the lamp, the drinks machine, a clock on a pole
	for b in [[Vector3(92.3, 0, 104.4), PI / 2], [Vector3(98.6, 0, 98.6), 0.0]]:
		var bp: Vector3 = b[0]
		AnimeProps.place(self, "bench", bp, b[1])
		_k.solid(bp + Vector3(0, 0.4, 0), Vector3(0.6, 0.8, 1.8) if absf(sin(b[1])) > 0.7 else Vector3(1.8, 0.8, 0.6))
		for along in [-0.5, 0.5]:
			seats.append({"zone": "street", "pos": bp + Vector3(along, 0, 0.03).rotated(Vector3.UP, b[1]), "h": 0.47, "rot": float(b[1]), "out": 0.62, "what": "bench"})
	_k.box(Vector3(92.42, 0.62, 104.9), Vector3(0.14, 0.34, 0.9), Color("7a4a2a"), 0.3)            # a guitar case against the bench
	AnimeProps.place(self, "park_lamp", Vector3(98.8, 0, 103.0))
	town._light(self, Vector3(98.8, 3.8, 103.0), Color("ffe6c0"), 2.6, 14.0)
	var vm := Vector3(104.3, 0, 98.6)
	AnimeProps.place(self, "vending_blue", vm)
	_k.solid(vm + Vector3(0, 0.9, 0), Vector3(1.0, 1.85, 0.7))
	town._light(self, vm + Vector3(0, 1.2, 1.0), Color("cfe6ff"), 1.0, 5.0)
	_k.cyl(Vector3(96.9, 1.6, 110.5), 0.05, 3.2, Color("3f7a52"))
	_k.cyl(Vector3(96.9, 3.3, 110.5), 0.3, 0.12, Color("f4f1e8"), true, Basis(Vector3.RIGHT, PI / 2), 14)
	Kit.words(self, "Hidamari Park", Vector3(96.9, 2.5, 110.58), 0.16, Color("f4f1e8"))
	_person("noel", "Noel Ibarra", 93.2, 104.2, "street musician", "a street musician; he practises his guitar in Hidamari Park after dark because the neighbours of his flat complain",
		{"skin": "#c89468", "hair": "#3a2a1c", "fem": false, "style": "long", "shirt": "#8a3f3a", "pants": "#3b4a6b", "dress": false, "beard": true}, "on a bench in Hidamari Park")
	_spot("swing", Vector3(95.2, 0, 102.5), "E · Sit on the swing", "Sit down on a swing.", "sit down on a swing in the small park and rock slowly", "Hidamari Park, a pocket of sand between the buildings: two swings, a slide, a climbing frame, empty at this hour.", 1.4)
	_spot("drink", Vector3(104.3, 0, 99.8), "E · Buy a drink", "Buy a can from the drinks machine.", "buy a can from the drinks machine in the park", "A lone drinks machine glowing in the corner of the park: hot coffee, cold tea, corn soup.", 1.3)


# ---- small things on the houses: the red lamp of the police box, the cross of the clinic, the chimney of the bathhouse ----
func _marks() -> void:
	town._mesh(self, town._unit_sphere, town._emit(Color("ff2a2a"), 4.0), Vector3(91.0, 3.15, 7.95), Vector3(0.2, 0.2, 0.2))
	town._light(self, Vector3(91.0, 3.0, 8.6), Color("ff4a3a"), 1.2, 6.0)
	_k.box(Vector3(92.9, 0.5, 8.1), Vector3(0.06, 0.7, 1.5), Color("f4f1e8"), 0.3)                   # the patrol bicycle
	_k.cyl(Vector3(92.75, 0.33, 7.55), 0.32, 0.04, Color("26282e"), false, Basis(Vector3.FORWARD, PI / 2) * Basis(Vector3.RIGHT, 0.0), 14)
	_k.cyl(Vector3(93.05, 0.33, 8.65), 0.32, 0.04, Color("26282e"), false, Basis(Vector3.FORWARD, PI / 2), 14)
	var gc := Color("3dff9e")
	_k.box(Vector3(98.9, 5.6, 16.5), Vector3(0.3, 1.1, 0.1), gc, 0.0, true)
	_k.box(Vector3(98.9, 5.6, 16.5), Vector3(1.1, 0.3, 0.1), gc, 0.0, true)
	_k.cyl(Vector3(57.2, 8.0, 24.2), 0.55, 16.0, Color("8a8d92"), false, Basis(), 12, 0.75)
	_k.cyl(Vector3(57.2, 15.2, 24.2), 0.46, 0.5, Color("c8402a"), false, Basis(), 12)
	# the door to the roof stairs of Kaze Mansion, round the corner
	_k.box(Vector3(82.2, 1.05, 108.06), Vector3(1.0, 2.1, 0.1), Color("5a6a78"))
	_k.box(Vector3(82.55, 1.0, 108.13), Vector3(0.06, 0.14, 0.04), Color("c9ccd0"))
	_k.box(Vector3(82.2, 2.4, 108.08), Vector3(0.9, 0.3, 0.05), Color("f4f1e8"), 0.0, true)
	Kit.words(self, "ROOF", Vector3(82.2, 2.4, 108.12), 0.18, Color("26282e"))
	town._light(self, Vector3(82.2, 2.3, 108.8), Color("eaf4ff"), 1.0, 5.0)
	spots.append({"id": "st.roofdoor", "zone": "street", "pos": Vector3(82.2, 0, 108.9), "label": "E · Climb to the roof of Kaze Mansion", "kind": "enter", "to": "roof", "r": 1.3,
		"text": "Climb the stairs to the roof of Kaze Mansion.", "event": "climb the service stairs to the flat roof of the Kaze Mansion apartment block", "about": "A flat roof seven floors up: a water tank, laundry lines, a railing, and the whole of Lantern Street below."})


# ---- the roof of Kaze Mansion ----
func _roof() -> void:
	var y := ROOF_Y
	var x1 := 80.55
	var x2 := 89.25
	var z1 := 95.65
	var z2 := 107.85
	town._box(self, Vector3(x2 - x1, 0.04, z2 - z1), Vector3((x1 + x2) / 2, y - 0.01, (z1 + z2) / 2), _mat("concrete_b", Color("9a9a96"), Color("4a4a48")))
	for lp in [Vector3(84.9, y, 96.3), Vector3(85.4, y, 104.6)]:
		_k.cyl(lp + Vector3(0, 1.5, 0), 0.04, 3.0, Color("3a3d44"))
		_k.box(lp + Vector3(0, 3.0, 0), Vector3(0.5, 0.08, 0.2), Color("fff0d8"), 0.0, true)
		town._light(self, lp + Vector3(0, 2.7, 0), Color("ffe6c0"), 2.4, 11.0)
	# a railing all around
	for seg in [[Vector3((x1 + x2) / 2, y, z1), x2 - x1, true], [Vector3((x1 + x2) / 2, y, z2), x2 - x1, true], [Vector3(x1, y, (z1 + z2) / 2), z2 - z1, false], [Vector3(x2, y, (z1 + z2) / 2), z2 - z1, false]]:
		var c: Vector3 = seg[0]
		var ln: float = seg[1]
		_k.box(c + Vector3(0, 0.2, 0), Vector3(ln if seg[2] else 0.25, 0.4, 0.25 if seg[2] else ln), Color("3a3d44"))
		for hh in [0.75, 1.1]:
			_k.box(c + Vector3(0, hh, 0), Vector3(ln if seg[2] else 0.05, 0.05, 0.05 if seg[2] else ln), Color("8a8f96"))
		var n := int(ln / 1.2)
		for i in n + 1:
			var o := -ln / 2 + ln * i / n
			_k.box(c + (Vector3(o, 0.75, 0) if seg[2] else Vector3(0, 0.75, o)), Vector3(0.05, 0.75, 0.05), Color("8a8f96"))
	# the stair hut you come out of
	_k.box(Vector3(82.0, y + 1.2, 106.9), Vector3(2.0, 2.4, 1.8), Color("9a9da2"))
	_k.box(Vector3(82.0, y + 2.45, 106.9), Vector3(2.3, 0.12, 2.1), Color("3a3d44"))
	_k.box(Vector3(82.0, y + 1.0, 105.98), Vector3(0.9, 2.0, 0.06), Color("5a6a78"))
	_k.cyl(Vector3(82.0, y + 2.2, 105.9), 0.08, 0.12, Color("ffe6c0"), true)
	_k.solid(Vector3(82.0, y + 1.2, 106.9), Vector3(2.0, 2.4, 1.8))
	town._light(self, Vector3(82.0, y + 2.0, 105.3), Color("ffe6c0"), 1.4, 7.0)
	# the water tank on its legs, the humming boxes, an aerial
	_k.cyl(Vector3(87.3, y + 2.0, 97.6), 1.1, 2.2, Color("c9ccd0"), false, Basis(), 14)
	_k.cyl(Vector3(87.3, y + 3.2, 97.6), 1.15, 0.25, Color("8a8f96"), false, Basis(), 14, 0.3)
	for sx in [-1.0, 1.0]:
		for sz in [-1.0, 1.0]:
			_k.cyl(Vector3(87.3 + sx * 0.7, y + 0.45, 97.6 + sz * 0.7), 0.06, 0.9, Color("5a5d63"))
	_k.solid(Vector3(87.3, y + 1.6, 97.6), Vector3(2.2, 3.2, 2.2))
	for i in 3:
		_k.box(Vector3(88.3, y + 0.45, 101.5 + i * 1.3), Vector3(0.9, 0.9, 1.0), Color("b8bcc2"))
		_k.cyl(Vector3(87.84, y + 0.5, 101.5 + i * 1.3), 0.3, 0.03, Color("26282e"), false, Basis(Vector3.FORWARD, PI / 2), 12)
	_k.solid(Vector3(88.3, y + 0.45, 102.8), Vector3(0.9, 0.9, 3.8))
	_k.cyl(Vector3(88.4, y + 2.2, 106.6), 0.03, 4.4, Color("5a5d63"))
	for i in 4:
		_k.box(Vector3(88.4, y + 3.0 + i * 0.35, 106.6), Vector3(1.2 - i * 0.2, 0.02, 0.02), Color("5a5d63"))
	_k.cyl(Vector3(88.4, y + 4.45, 106.6), 0.05, 0.05, Color("ff2a2a"), true)
	# washing on the lines, a bench that looks over the street, plants in pots, a folding chair
	for sx in [83.6, 86.6]:
		_k.cyl(Vector3(sx, y + 1.0, 99.0), 0.035, 2.0, Color("8a8f96"))
		_k.box(Vector3(sx, y + 1.95, 99.0), Vector3(0.04, 0.04, 1.2), Color("8a8f96"))
	for q in [-0.45, 0.45]:
		_k.box(Vector3(85.1, y + 1.95, 99.0 + q), Vector3(3.0, 0.012, 0.012), Color("d8dde2"))
	_k.box(Vector3(84.5, y + 1.4, 98.55), Vector3(1.3, 1.05, 0.02), Color("f6f6f2"))
	_k.box(Vector3(85.9, y + 1.55, 98.55), Vector3(0.6, 0.75, 0.02), Color("9fd0ff"))
	_k.box(Vector3(84.9, y + 1.6, 99.45), Vector3(0.5, 0.6, 0.02), Color("f2a7c3"))
	_k.box(Vector3(85.8, y + 1.5, 99.45), Vector3(0.7, 0.85, 0.02), Color("ffe08a"))
	AnimeProps.place(self, "bench", Vector3(81.5, y, 100.6), -PI / 2)
	for i in 4:
		AnimeProps.place(self, "shrub_pot", Vector3(81.4 + (i % 2) * 0.5, y, 103.2 + i * 0.45), i * 0.5, Vector3.ONE * (0.6 + (i % 3) * 0.12))
	_k.box(Vector3(84.6, y + 0.42, 103.6), Vector3(0.45, 0.04, 0.45), Color("3f8fd8"), 0.5)
	_k.box(Vector3(84.75, y + 0.7, 103.85), Vector3(0.45, 0.5, 0.04), Color("3f8fd8"), 0.5)
	_k.cyl(Vector3(84.1, y + 0.08, 103.2), 0.05, 0.14, Color("c9ccd0"), false, Basis(), 8)
	zones["roof"] = {"kind": "roof", "y": y, "rects": [Rect2(81.0, 96.1, 7.8, 11.3)], "spawn": Vector3(82.0, y, 105.0), "name": "the roof of Kaze Mansion", "out": Vector3(82.2, 0, 109.2)}
	spots.append({"id": "roof.out", "zone": "roof", "pos": Vector3(82.0, y, 105.5), "label": "E · Go back down", "kind": "exit", "r": 1.2})
	spots.append({"id": "roof.look", "zone": "roof", "pos": Vector3(81.4, y, 101.9), "label": "E · Look over the street", "kind": "act", "r": 1.4,
		"text": "Lean on the railing and look over the street.", "event": "lean on the railing of the roof and look down over Lantern Street", "about": "From the roof of Kaze Mansion the whole street is laid out below: the signs, the shrine among its pines, the station, whoever is walking down there right now."})


# ---- the oden stall that sets up after dark ----
func _yatai() -> void:
	var g := Node3D.new()
	g.name = "Yatai"
	add_child(g)
	var k := Kit.new()
	var p := Vector3(85.3, 0, 109.85)
	var wood := Color("8a5a36")
	k.box(p + Vector3(0, 0.5, 0), Vector3(2.6, 1.0, 0.9), wood)
	k.box(p + Vector3(0, 1.02, 0.12), Vector3(2.8, 0.05, 1.2), Color("c9a878"))
	for sx in [-1.0, 1.0]:
		k.cyl(p + Vector3(sx * 1.3, 1.2, 0.55), 0.04, 2.4, wood)
		k.cyl(p + Vector3(sx * 1.3, 1.2, -0.5), 0.04, 2.4, wood)
		k.cyl(p + Vector3(sx * 1.1, 0.3, -0.3), 0.3, 0.08, Color("26282e"), false, Basis(Vector3.FORWARD, PI / 2), 12)
		AnimeProps.place(g, "lantern", p + Vector3(sx * 1.55, 1.95, 0.6), 0.0, Vector3.ONE * 1.25, Color("ff5a40"))
	k.box(p + Vector3(0, 2.45, 0.05), Vector3(3.2, 0.08, 1.7), Color("a8322a"), 0.0, false, 0.08)
	for i in 4:
		k.box(p + Vector3(-1.05 + i * 0.7, 2.2, 0.72), Vector3(0.62, 0.36, 0.02), Color("27408a"))
	k.box(p + Vector3(-0.5, 1.12, -0.05), Vector3(1.0, 0.16, 0.6), Color("8a8f96"))              # the steaming pan, cut in squares
	k.box(p + Vector3(-0.5, 1.21, -0.05), Vector3(0.92, 0.01, 0.52), Color("c9a86a"), 0.0, true)
	for i in 6:
		k.cyl(p + Vector3(-0.85 + (i % 3) * 0.35, 1.25, -0.2 + (i / 3) * 0.3), 0.07, 0.06, [Color("f4f1e8"), Color("c9966a"), Color("8a5a36")][i % 3], false, Basis(), 8)
	for i in 3:
		k.cyl(p + Vector3(0.5 + i * 0.3, 1.17, 0.25), 0.045, 0.24, Color("3f8a5a") if i else Color("c98a3a"), false, Basis(), 6)
	k.cyl(p + Vector3(1.0, 1.1, -0.15), 0.12, 0.1, Color("f4f1e8"), false, Basis(), 8, 0.7)
	k.solid(p + Vector3(0, 0.6, 0), Vector3(2.8, 1.2, 1.1))
	for i in 3:
		AnimeProps.place(g, "stool", p + Vector3(-0.9 + i * 0.9, 0, 1.05), 0.0, Vector3(0.9, 0.53, 0.9), Color("e2585c"))
	_kits.append(k)
	k.commit(g, 2.4)
	Kit.words(g, "BENJI'S ODEN", p + Vector3(0, 2.2, 0.74), 0.17, Color("f4f1e8"))
	for i in 3: # a little steam over the pan
		var puff := town._mesh(g, town._unit_sphere, _steam_mat(), p + Vector3(-0.8 + i * 0.3, 1.55 + i * 0.12, -0.05), Vector3(0.14, 0.1, 0.14))
		puff.set_meta("y0", puff.position.y)
		_steam.append(puff)
	town._light(g, p + Vector3(0, 2.0, 0.6), Color("ffb070"), 2.2, 8.0)
	night_only.append(g)
	_person("benji", "Benji Oda", 85.3, 109.0, "keeper of the oden stall", "the keeper of the oden stall that sets up on the corner by Kaze Mansion after dark; a big quiet man",
		{"skin": "#d9a577", "hair": "#2b2b33", "style": "short", "shirt": "#27408a", "pants": "#26282e", "dress": false, "beard": true}, "at his oden stall on the corner", {"night": true})
	_spot("yatai", Vector3(85.3, 0, 111.25), "E · Sit down at the oden stall", "Sit down at the oden stall.", "sit down on a stool at the small oden stall on the corner and order something hot", "A wooden cart under a red roof with a steaming pan of oden and three stools; it is only here at night, and strangers end up talking.", 1.5, {"night": true})


func _steam_mat() -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.albedo_color = Color(1, 1, 1, 0.16)
	return m
