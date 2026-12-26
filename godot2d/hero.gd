class_name Hero extends RefCounted
## How she moves: walking in eight directions, running, jumping, pulling herself up an edge, ladders. No picture here (main.gd draws
## her) and no keys: step() is told what is pressed, so the tests can play it too (test/bot.gd).

signal stepped(floor_name: String, hard: float)
signal did(what: String)        # jump, land, land_hard, grab, climb, edge

const WALK := 80.0
const RUN := 142.0
const DEPTH := 0.8              # up and down the picture she is a little slower: the ground is seen at a slant
const JUMP := 180.0
const GRAVITY := 520.0
const FALL := 640.0
const TALL := 28.0
const REACH := 28.0             # so far above her feet she can take hold of an edge
const LOW := 6.0                # so low a thing she steps on without a jump
const RX := 5.0
const RY := 3.0
const LADDER_X := 12.0

var city: City
var x := 0.0
var y := 0.0
var z := 0.0
var v := Vector2.ZERO
var vz := 0.0
var face := "down"              # down, up, left, right
var state := "ground"           # ground, air, ladder, pull
var pose := "idle"
var frame := 0
var _walked := 0.0
var _coyote := 0.0
var _wish_jump := 0.0
var _held := false              # the jump key is still down: she goes higher
var _top := 0.0                 # the height this fall began at
var _squat := 0.0
var _t := 0.0
var _pull := {}
var _ladder: Array = []
var _ladder_top := false
var _edge := 0.0


func _init(c: City, at: Vector2) -> void:
	city = c
	put(at.x, at.y)


func put(px: float, py: float, pz := -1.0) -> void:
	x = px
	y = py
	var b: Variant = city.under(x, y, pz if pz >= 0.0 else 0.0)
	z = b[City.Z1] if b != null else 0.0
	v = Vector2.ZERO
	vz = 0.0
	state = "ground"


## What stands in the way at this place: something higher than a step and lower than her head.
func _wall(px: float, py: float, pz: float, low := LOW) -> Variant:
	return city.wall(px, py, pz, low, TALL, RX, RY)


func step(dt: float, dir: Vector2, run: bool, jump: bool, held: bool) -> void:
	_t += dt
	_wish_jump = 0.13 if jump and not city.indoors else maxf(0.0, _wish_jump - dt)
	_squat = maxf(0.0, _squat - dt)
	_edge = maxf(0.0, _edge - dt)
	_held = held
	dir = dir.limit_length(1.0)
	match state:
		"pull":
			_do_pull(dt)
		"ladder":
			_do_ladder(dt, dir, run)
		_:
			_do_move(dt, dir, run)
	_show(dir, run)


func _turn(dir: Vector2) -> void:
	if dir == Vector2.ZERO:
		return
	if absf(dir.x) > 0.3 and (absf(dir.x) >= absf(dir.y) - 0.05):
		face = "right" if dir.x > 0.0 else "left"
	elif absf(dir.y) > 0.3:
		face = "down" if dir.y > 0.0 else "up"


func _do_move(dt: float, dir: Vector2, run: bool) -> void:
	var on := state == "ground"
	var low_step := LOW if on else 0.5 # (in the air nothing is stepped on: a roof a little too high is a wall, or she would be inside it)
	if act == "" and _shove_t <= 0.0:
		_turn(dir)
	var want := dir * (RUN if run else WALK) * (0.45 if _squat > 0.0 else 1.0)
	want.y *= DEPTH
	if on:
		v = v.move_toward(want, (1100.0 if want.length() > v.length() else 900.0) * dt)
	else: # (in the air she keeps her speed and can only bend it)
		if want != Vector2.ZERO:
			v = v.move_toward(want.normalized() * maxf(want.length(), minf(v.length(), RUN)), 430.0 * dt)
		else:
			v = v.move_toward(Vector2.ZERO, 120.0 * dt)
	if _shove_t > 0.0 and on:
		_shove_t -= dt
		v = _shove
		run = false
		if _shove_t <= 0.0:
			_shove = Vector2.ZERO
			v *= 0.3
	elif on and _take_ladder(dir):
		return
	# to the side, then up and down the picture
	for axis in 2:
		var nx := x + (v.x * dt if axis == 0 else 0.0)
		var ny := y + (v.y * dt if axis == 1 else 0.0)
		if nx == x and ny == y:
			continue
		var cx := clampf(nx, city.bounds.position.x, city.bounds.end.x) # (kept as plain numbers: a Vector2 rounds them)
		var cy := clampf(ny, city.bounds.position.y, city.bounds.end.y)
		if cx != nx or cy != ny:
			v[axis] = 0.0
		nx = cx
		ny = cy
		var b: Variant = _wall(nx, ny, z, low_step)
		if b != null:
			var push := dir.x * signf(nx - x) if axis == 0 else dir.y * signf(ny - y)
			if not on and vz > 0.0 and b[City.Z1] - z <= minf(LOW, vz * vz / (2.0 * GRAVITY)):
				continue # (she is still rising and will clear it: her speed is kept)
			if not on and push > 0.3 and _pull_up(b, axis, signf(push * dir[axis])):
				return
			if _wall(x, y, z, low_step) == null: # (never held fast by something she is already in)
				v[axis] = 0.0
				continue
		if on and not run: # walking, she stops at an edge; running or jumping takes her over it
			var f: Variant = city.under(nx, ny, z + LOW)
			if z - (f[City.Z1] if f != null else 0.0) > 18.0:
				v[axis] = 0.0
				if _edge <= 0.0:
					did.emit("edge")
				_edge = 0.5
				continue
		x = nx
		y = ny
	_up_and_down(dt)
	_out_of_it(dt)


## Come down close beside something, she is let out of its side.
func _out_of_it(dt: float) -> void:
	var b: Variant = _wall(x, y, z)
	if b == null:
		return
	var outs := [Vector2(b[City.X0] - RX - x, 0), Vector2(b[City.X1] + RX - x, 0), Vector2(0, b[City.Y1] + RY - y)]
	if b[City.Y0] - RY > city.bounds.position.y:
		outs.append(Vector2(0, b[City.Y0] - RY - y))
	outs.sort_custom(func(p, q): return p.length() < q.length())
	var o: Vector2 = outs[0]
	var by := o.normalized() * minf(o.length() + 0.05, 160.0 * dt)
	x += by.x
	y += by.y


func _up_and_down(dt: float) -> void:
	var b: Variant = city.under(x, y, z + LOW)
	var ground: float = b[City.Z1] if b != null else 0.0
	if state == "ground":
		if z - ground > LOW + 0.5:
			state = "air"
			vz = 0.0
			_coyote = 0.11
			_top = z
		else:
			z = ground
	else:
		_coyote = maxf(0.0, _coyote - dt)
	if _wish_jump > 0.0 and (state == "ground" or _coyote > 0.0):
		_wish_jump = 0.0
		_coyote = 0.0
		state = "air"
		vz = JUMP
		_top = z
		did.emit("jump")
	if state != "air":
		return
	vz -= (GRAVITY if vz > 0.0 and _held else FALL if vz <= 0.0 else GRAVITY * 1.9) * dt
	var nz := z + vz * dt
	if vz > 0.0: # her head
		for q in city.near(x):
			if q[City.Z0] >= z + TALL - 2.0 and q[City.Z0] < nz + TALL and City.over(q, x, y, RX - 2.0, RY - 1.0):
				vz = 0.0
				nz = z
	b = city.under(x, y, z + 0.5)
	ground = b[City.Z1] if b != null else 0.0
	_top = maxf(_top, nz)
	if vz <= 0.0 and nz <= ground:
		z = ground
		vz = 0.0
		state = "ground"
		var fell := _top - z
		_squat = 0.24 if fell > 60.0 else 0.09 if fell > 12.0 else 0.0
		did.emit("land_hard" if fell > 60.0 else "land")
	else:
		z = nz


## An edge within reach, straight ahead: she takes hold of it and pulls herself up.
func _pull_up(b: Array, axis: int, way: float) -> bool:
	var up: float = b[City.Z1] - z
	if up > REACH or vz > 150.0:
		return false
	var to := Vector2(x, y) # (the nearest place on top, on the side she comes from – never the other end of it)
	if axis == 0:
		var m := minf(4.0, (b[City.X1] - b[City.X0]) / 2.0)
		to.x = clampf(x, b[City.X0] + m, b[City.X1] - m)
	else:
		var m := minf(3.0, (b[City.Y1] - b[City.Y0]) / 2.0)
		to.y = clampf(y, b[City.Y0] + m, b[City.Y1] - m)
	if _wall(to.x, to.y, b[City.Z1]) != null:
		return false
	_pull = {"from": Vector3(x, y, z), "to": Vector3(to.x, to.y, b[City.Z1]), "t": 0.0, "long": 0.09 + 0.25 * clampf(up / REACH, 0.0, 1.0), "axis": axis, "v": v, "keep": lerpf(1.0, 0.55, clampf(up / REACH, 0.0, 1.0))}
	if axis == 0:
		face = "right" if way > 0.0 else "left"
	else:
		face = "down" if way > 0.0 else "up"
	state = "pull"
	v = Vector2.ZERO
	vz = 0.0
	_wish_jump = 0.0
	did.emit("grab")
	return true


func _do_pull(dt: float) -> void:
	_pull.t += dt
	var k := clampf(_pull.t / _pull.long, 0.0, 1.0)
	var a: Vector3 = _pull.from
	var b: Vector3 = _pull.to
	z = lerpf(a.z, b.z, smoothstep(0.1, 0.8, k))
	x = lerpf(a.x, b.x, smoothstep(0.55, 1.0, k))
	y = lerpf(a.y, b.y, smoothstep(0.55, 1.0, k))
	if k >= 1.0:
		z = b.z
		state = "ground"
		v = (_pull.v as Vector2) * _pull.keep
		_top = z
		did.emit("climb")


func _take_ladder(dir: Vector2) -> bool:
	if absf(dir.y) < 0.5:
		return false
	for l in city.d.ladders:
		if absf(x - l[0]) > LADDER_X:
			continue
		var go_up: bool = dir.y < 0.0 and z < 2.0 and y > city.front - 1.0 and y < city.front + 7.0
		var go_down: bool = dir.y > 0.0 and absf(z - l[1]) < 1.0 and y > city.front - 6.0 and y <= city.front + 3.0
		if go_up or go_down:
			_ladder = l
			state = "ladder"
			z = clampf(z, 1.0, l[1] - 1.0)
			v = Vector2.ZERO
			vz = 0.0
			_walked = 0.0
			return true
	return false


func _do_ladder(dt: float, dir: Vector2, run: bool) -> void:
	face = "up"
	if _wish_jump > 0.0:
		_wish_jump = 0.0
		state = "air"
		vz = JUMP * 0.55
		v = Vector2(dir.x * WALK, 45.0)
		y = city.front + RY + 1.0
		_top = z
		_turn(dir)
		did.emit("jump")
		return
	x = move_toward(x, _ladder[0], 110.0 * dt) # (she steps to it: no jump of the picture)
	y = move_toward(y, city.front + 1.0, 70.0 * dt)
	var was := z
	z -= dir.y * (104.0 if run else 66.0) * dt
	_walked += absf(z - was)
	if _walked > 9.0:
		_walked = 0.0
		frame = 1 - frame % 2
		stepped.emit("metal", 0.6)
	if z >= _ladder[1]:
		z = _ladder[1]
		_pull = {"from": Vector3(x, y, z), "to": Vector3(_ladder[0], city.front - RY - 3.0, z), "t": 0.0, "long": 0.16, "axis": 1, "v": Vector2.ZERO, "keep": 0.0}
		state = "pull"
	elif z <= 0.0:
		z = 0.0
		state = "ground"
		face = "down"


func _show(dir: Vector2, run: bool) -> void:
	match state:
		"ladder":
			pose = "climb"
			return
		"pull":
			pose = "haul" if _pull.axis == 0 else "hang" if face == "up" else "land"
			frame = 0 if _pull.t < _pull.long * 0.5 else 1
			return
		"air":
			pose = "rise" if vz > 20.0 else "fall"
			frame = 0
			return
	if act != "":
		pose = act
		frame = 0
		_walked = 0.0
		return
	var speed := Vector2(v.x, v.y / DEPTH).length()
	if _squat > 0.0:
		pose = "land"
		frame = 0
		_walked = 0.0
	elif speed > 12.0:
		var was := pose
		pose = "run" if speed > (WALK + RUN) / 2.0 else "walk"
		if was != pose and not was in ["run", "walk"]:
			_walked = 0.0
		_walked += speed * _dt_shown
		var n := 6
		var long := 11.5 if pose == "run" else 7.5
		var f := int(_walked / long) % n
		if f != frame and f % 3 == 0:
			stepped.emit(city.floor_name(x, y, z), 1.0 if pose == "run" else 0.6)
		frame = f
	else:
		pose = "idle"
		_walked = 0.0
		frame = 1 if fmod(_t, 1.7) > 1.05 else 0
		if on_guard:
			pose = "f_tired" if weary else "f_guard2" if fmod(_t, 0.7) > 0.4 else "f_guard"
			frame = 0


var _dt_shown := 1.0 / 120.0
# in a fight (fight.gd)
var act := ""                   # a pose that comes before all others
var on_guard := false           # her fists are up when she stands
var weary := false
var _shove := Vector2.ZERO
var _shove_t := 0.0


## Moved by something else than her legs for a moment: a lunge, a dodge, a blow. (It never takes her over an edge.)
func shove(by: Vector2, t: float) -> void:
	_shove = by
	_shove_t = t


## How far down the list of what is drawn she stands: in front of whatever she has climbed on.
func order() -> float:
	var o := y
	for b in city.near(x):
		if b[City.Z1] <= z + LOW and b[City.Z1] > 0.0 and not city.is_house(b) and City.over(b, x, y, RX, RY):
			o = maxf(o, b[City.Y1] + 0.5)
	return o
