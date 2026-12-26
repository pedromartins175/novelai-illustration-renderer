class_name Fight extends RefCounted
## A fight up on a roof: her fists and feet against one to three men. Only the rules – no picture (fight_view.gd), no keys (press()),
## so that the tests can fight it hundreds of times (test/spar.gd). Measures are pixels; 13 of them are about a metre.
##   A white flash: a punch at the last moment knows the blow aside, and he is open. Red: only a dodge helps.
##   He covers himself against punches that come one after another; a kick breaks that. Nobody falls off a roof.

signal fx(kind: String, at: Vector2, data: Dictionary)    # something to be seen and heard, at a place of the picture
signal ended(how: String)                                 # "won", "lost", "left" (she went away)

const KINDS := {
	"common": {"hp": 14.0, "walk": 46.0, "run": 86.0, "ring": 46.0, "blows": {"hook": 5, "kick": 2}, "guard": 0.55, "combo": 0.35, "warn": 1.0},
	"fast": {"hp": 12.0, "walk": 62.0, "run": 112.0, "ring": 58.0, "blows": {"jab": 5, "round": 2}, "guard": 0.48, "combo": 0.75, "warn": 0.95},
	"heavy": {"hp": 17.0, "walk": 36.0, "run": 66.0, "ring": 50.0, "blows": {"shove": 4, "charge": 3, "hook": 2}, "guard": 0.15, "combo": 0.0, "warn": 1.1, "tough": true},
	"dummy": {"hp": 1e9, "walk": 0.0, "run": 0.0, "ring": 0.0, "blows": {"hook": 1}, "guard": 0.0, "combo": 0.0, "warn": 1.25, "still": true}}
const BLOWS := {
	"hook": {"red": false, "warn": 0.62, "reach": 27.0, "hurt": 1.0, "push": 90.0, "after": 0.5, "pose": ["warn", "strike"]},
	"jab": {"red": false, "warn": 0.52, "reach": 26.0, "hurt": 0.75, "push": 60.0, "after": 0.38, "pose": ["warn", "strike"]},
	"kick": {"red": true, "warn": 0.74, "reach": 31.0, "hurt": 1.3, "push": 170.0, "after": 0.65, "pose": ["warnk", "strikek"]},
	"round": {"red": true, "warn": 0.64, "reach": 31.0, "hurt": 1.1, "push": 140.0, "after": 0.6, "pose": ["warnk", "strikek"]},
	"shove": {"red": false, "warn": 0.8, "reach": 28.0, "hurt": 1.2, "push": 250.0, "after": 0.7, "pose": ["warns", "strikes"]},
	"charge": {"red": true, "warn": 0.85, "reach": 15.0, "hurt": 1.5, "push": 240.0, "after": 0.8, "pose": ["warnc", "charge1"]}}
# hers: when it lands, when the next may follow, when it is over; what it does, how far it pushes, how long he reels
const HERS := {
	"jab1": {"hit": 0.08, "next": 0.18, "end": 0.28, "hurt": 1.0, "push": 45.0, "reel": 0.36, "stop": 0.045, "reach": 27.0},
	"jab2": {"hit": 0.08, "next": 0.19, "end": 0.30, "hurt": 1.0, "push": 45.0, "reel": 0.38, "stop": 0.05, "reach": 27.0},
	"upper": {"hit": 0.12, "next": 0.36, "end": 0.46, "hurt": 1.6, "push": 130.0, "reel": 0.62, "stop": 0.085, "reach": 26.0},
	"kick": {"hit": 0.17, "next": 0.42, "end": 0.50, "hurt": 1.2, "push": 260.0, "reel": 0.6, "stop": 0.08, "reach": 32.0}}
const CHAIN := ["jab1", "jab2", "upper"]
const PARRY := 0.24             # so long before it lands a white blow can be knocked aside
const FRESH := 0.45             # …by a punch that is not one of many: so long after the last
const DODGE := 0.30
const DODGE_V := 200.0
const SAFE := 0.27
const BREATH := 4.5             # what she can take
const REST := 4.5               # after so long without a blow it comes back
const FLAT := 0.8               # up and down the picture is shorter than it is
const AWAY := 7.0


class Foe:
	var id := ""                # which body (art/people.py)
	var kind := "common"
	var x := 0.0
	var y := 0.0
	var z := 0.0
	var hp := 1.0
	var st := "stand"           # stand, face, come, in, warn, strike, after, guard, reel, open, balance, down, off, gone
	var t := 0.0
	var view := "down"
	var blow := ""
	var aim := Vector2.RIGHT
	var combo := 0
	var warn := 0.6             # how long this warning lasts
	var hits := 0               # taken one after another
	var since := 9.0            # since the last one
	var blocked := 0
	var slide := Vector2.ZERO
	var slide_t := 0.0
	var side := 1.0
	var wall_t := 0.0           # (a wall, an edge: not again at once)
	var edge_t := 0.0
	var flash := 0.0
	var steps := 0.0
	var kicked := false
	var foot := 9.0             # since her last kick at him
	var about := 0.0            # going round something that stands between them
	var way := ""               # how it ended for him: "down" or "gone"

	func up() -> bool:
		return not st in ["down", "off", "gone"]

	func open() -> bool:
		return st in ["open", "balance", "after"]


var city: City
var hero: Hero
var foes: Array = []
var house := {}                 # {x0, x1, h}: the roof it is on
var on := false                 # they have seen her, and it goes on
var done := ""                  # how it ended
var breath := BREATH
var act := ""                   # what she is doing: a blow, dodge, parry, hit, down
var act_t := 0.0
var level := 0.0                # -1 (she has been losing) … 1
var taken := 0                  # blows she has taken
var stop := 0.0                 # everything stands still for a moment when a blow lands
var slow := 0.0                 # the last blow, slowly
var face_for := 1.0             # so long they look at her before they come (unless she comes too near)
var asked := false              # she has spoken to them, and they have not answered yet
var ward: Foe                   # the one she takes along (only his place and his legs)
var _held_at := Vector2.ZERO    # where he last got on, and for how long he has not
var _held_t := 0.0
var esc := ""                   # "with" he runs with her · "held" one of them has him
var goal := Vector2.INF         # …or to the open hatch
var ward_v := 74.0
var _grab := 0.0
var _net: AStarGrid2D
var lesson := -1                # the dummy: what comes next
var rng := RandomNumberGenerator.new()
var _want := ""
var _want_t := 0.0
var _want_dir := Vector2.ZERO
var _chain := 0
var _chain_t := 0.0
var _landed := false
var _punched := 9.0
var _dodge_t := 9.0
var _safe := 0.0
var _target: Foe
var _calm := 9.0
var _turn: Foe                  # whose turn it is to strike
var _lull := 0.6
var _away := 0.0
var _count := 0


func _init(c: City, h: Hero) -> void:
	city = c
	hero = h
	rng.randomize()


static func flat(dx: float, dy: float) -> Vector2:
	return Vector2(dx, dy / FLAT)


func to_her(f: Foe) -> Vector2:
	return flat(hero.x - f.x, hero.y - f.y)


func begin(at: Dictionary, who: Array) -> void:
	house = at
	foes = who
	on = false
	done = ""
	breath = BREATH
	act = ""
	taken = 0
	_turn = null
	_lull = 0.6
	_away = 0.0
	asked = false
	ward = null
	esc = ""
	goal = Vector2.INF
	for f in foes:
		f.hp = KINDS[f.kind].hp * (1.0 if foes.size() == 1 else 0.72 if foes.size() == 2 else 0.56)
		f.z = at.h
		f.side = 1.0 if rng.randf() < 0.5 else -1.0


func standing() -> int:
	return foes.filter(func(f): return f.up() and f.kind != "dummy").size()


## Her keys are those of a fight just now.
func active() -> bool:
	if done != "" and not foes.any(func(f): return f.kind == "dummy") or foes.is_empty() or act == "down":
		return act == "down"
	if absf(hero.z - float(house.h)) > 34.0:
		return false
	for f in foes:
		if f.up() and to_her(f).length() < (46.0 if f.kind == "dummy" else 150.0):
			return true
	return false


func press(what: String, dir: Vector2) -> void:
	_want = what
	_want_t = 0.2
	_want_dir = dir


## What she may do with her legs just now: 0 nothing, 1 all.
func walks() -> bool:
	return act == ""


func step(dt: float, dir: Vector2) -> void:
	if stop > 0.0:
		stop -= dt
		return
	slow = maxf(0.0, slow - dt)
	for f in foes:
		f.t += dt
		f.since += dt
		f.foot += dt
		f.wall_t = maxf(0.0, f.wall_t - dt)
		f.edge_t = maxf(0.0, f.edge_t - dt)
		f.flash = maxf(0.0, f.flash - dt)
	_hers(dt, dir)
	if act == "down": # (whoever lies there lies on the roof, not half over its edge)
		hero.x = move_toward(hero.x, clampf(hero.x, house.x0 + 20.0, house.x1 - 20.0), 60.0 * dt)
	for f in foes:
		if f.st == "down":
			f.x = move_toward(f.x, clampf(f.x, house.x0 + 20.0, house.x1 - 20.0), 60.0 * dt)
	if done != "" and foes.all(func(f): return f.kind != "dummy"):
		for f in foes:
			_leave(f, dt)
		return
	_see(dt)
	_follow(dt)
	for f in foes:
		_think(f, dt)
	_apart()


# ---- her

func _hers(dt: float, dir: Vector2) -> void:
	_punched += dt
	_dodge_t += dt
	_calm += dt
	_safe = maxf(0.0, _safe - dt)
	_chain_t = maxf(0.0, _chain_t - dt)
	_want_t = maxf(0.0, _want_t - dt)
	if _calm > REST and breath < BREATH and act != "down":
		breath = minf(BREATH, breath + dt * 0.9)
	act_t += dt
	var may := act == ""
	if HERS.has(act):
		var h: Dictionary = HERS[act]
		if not _landed and act_t >= h.hit:
			_landed = true
			_land(h)
		may = act_t >= h.next
		if act_t >= h.end:
			_over()
	elif act == "dodge" and act_t >= DODGE or act == "parry" and act_t >= 0.26 or act == "hit" and act_t >= 0.3:
		_over()
		may = true
	elif act == "parry":
		may = act_t > 0.12
	elif act == "open" and act_t >= 0.9:
		_over()
		fx.emit("opened", _at_her(), {})
		may = true
	if _want_t > 0.0 and act != "down" and (may or _want == "dodge" and HERS.has(act) and _landed):
		var w := _want
		_want_t = 0.0
		match w:
			"punch": _punch()
			"kick": _kick()
			"dodge": _dodge()


## The picture of what she is doing.
func pose() -> String:
	return "" if act == "" else "land" if act == "open" else "f_" + act


func _over() -> void:
	act = ""
	act_t = 0.0


func _do(what: String) -> void:
	act = what
	act_t = 0.0
	_landed = false


func _face(d: Vector2) -> void:
	if d == Vector2.ZERO:
		return
	hero.face = ("right" if d.x > 0.0 else "left") if absf(d.x) >= absf(d.y) * 0.8 else ("down" if d.y > 0.0 else "up")


func _facing() -> Vector2:
	return {"right": Vector2.RIGHT, "left": Vector2.LEFT, "up": Vector2.UP, "down": Vector2.DOWN}[hero.face]


## Whom she means: the one in the direction she is pressing, else the nearest – never one far behind a nearer one.
func _pick(far: float) -> Foe:
	var best: Foe = null
	var score := 1e9
	for f in foes:
		if not f.up():
			continue
		var d := -to_her(f)
		if d.length() > far:
			continue
		var s := d.length()
		if _want_dir != Vector2.ZERO:
			s *= 1.0 + 1.6 * (1.0 - d.normalized().dot(_want_dir.normalized()))
		if s < score:
			score = s
			best = f
	return best


func _go_at(far: float, near: float) -> void:
	_target = _pick(far)
	if _target:
		var d := -to_her(_target)
		_face(d)
		if d.length() > near:
			hero.shove(Vector2(d.normalized().x, d.normalized().y * FLAT) * minf((d.length() - near) / 0.09, 260.0), 0.09)
		else:
			hero.shove(Vector2.ZERO, 0.05)
	else:
		_face(_want_dir)


func _punch() -> void:
	# a white blow that is about to land: knocked aside
	if _punched > FRESH:
		for f in foes:
			if f.st == "warn" and not BLOWS[f.blow].red and f.warn - f.t <= PARRY and to_her(f).length() < BLOWS[f.blow].reach + 14.0:
				_punched = 0.0
				_do("parry")
				_face(-to_her(f))
				_safe = 0.3
				stop = 0.09
				_open(f, 1.35)
				f.flash = 0.08
				_push(f, -to_her(f).normalized() * 60.0, 0.12)
				_release(f, 0.7)
				_say("parry", f)
				if lesson == 2:
					_learn()
				return
	_punched = 0.0
	_chain = _chain + 1 if _chain_t > 0.0 and _chain < 2 else 0
	_chain_t = 0.55
	_go_at(48.0, 17.0)
	_do(CHAIN[_chain])
	fx.emit("swing", _at_her(), {"big": _chain == 2})


func _kick() -> void:
	_chain = 0
	_chain_t = 0.0
	_go_at(50.0, 21.0)
	_do("kick")
	fx.emit("swing", _at_her(), {"big": true})


func _dodge() -> void:
	if _dodge_t < 0.42:
		return
	var d := _want_dir
	if d == Vector2.ZERO:
		var f := _pick(90.0)
		d = to_her(f).normalized() if f else -_facing()
	_dodge_t = 0.0
	_safe = SAFE
	_do("dodge")
	_face(d)
	hero.shove(Vector2(d.normalized().x, d.normalized().y * FLAT) * DODGE_V, DODGE * 0.85)
	fx.emit("dodge", _at_her(), {})


func _at_her() -> Vector2:
	return Vector2(hero.x, hero.y - hero.z - 18.0)


func _say(kind: String, f: Foe, data := {}) -> void:
	data["foe"] = f
	fx.emit(kind, Vector2((f.x * 0.6 + hero.x * 0.4), (f.y * 0.6 + hero.y * 0.4) - f.z - 19.0), data)


func _land(h: Dictionary) -> void:
	var kick := act == "kick"
	var any := false
	for f in foes:
		if not f.up() or not kick and f != _target:
			continue
		var d := -to_her(f)
		if d.length() > h.reach or d.length() > 9.0 and d.normalized().dot(_facing()) < (0.25 if f == _target else 0.6):
			continue
		any = true
		_strike(f, h, kick)
	if any:
		stop = h.stop


func _strike(f: Foe, h: Dictionary, kick: bool) -> void:
	var tough: bool = KINDS[f.kind].get("tough", false)
	var open := f.open()
	var way := -to_her(f).normalized()
	if f.kind == "dummy":
		f.flash = 0.06
		f.slide_t = 0.3 # (it sways)
		_say("kick" if kick else "punch", f, {"big": act == "upper"})
		if lesson == 0 and act == "upper" or lesson == 1 and kick:
			_learn()
		return
	if not on:
		_wake()
	var ready: bool = f.st in ["come", "in", "face"] # (one who holds the other man has no hand free)
	if kick and (ready and f.foot < 2.8 or f.st == "reel" and f.foot < 1.5): # (one kick after another: he sees it coming, and answers)
		f.foot = 0.0
		_say("missed", f, {"his": true})
		_push(f, way * 95.0, 0.1)
		if _may_strike(f):
			_ready(f, 0.85)
		return
	var fresh := f.foot > 1.5 # (a kick now and then stops him; one after another do not)
	if kick:
		f.foot = 0.0
	if not kick and (ready and rng.randf() < float(KINDS[f.kind].guard) * 0.8 or f.st == "reel" and f.hits >= 2 and f.since < 0.8):
		f.blocked = 0
		_release(f, 0.2)
		_to(f, "guard")
	if f.st == "guard":
		if not kick:
			f.blocked += 1
			f.since = 0.0
			_say("block", f)
			_push(f, way * 25.0, 0.08)
			if f.blocked >= 2 and _may_strike(f): # (it is his turn now)
				_ready(f, 0.8)
			return
		_say("kick", f, {"broken": true})
		_hurt(f, h.hurt * 0.6, true)
		if f.up():
			_open(f, 1.0)
			_push(f, way * float(h.push) * 0.5, 0.14)
		return
	f.hits = f.hits + 1 if f.since < 0.8 else 1
	f.since = 0.0
	f.flash = 0.06
	_say("kick" if kick else "punch", f, {"big": act == "upper" or open})
	_hurt(f, float(h.hurt) * (1.35 if open else 0.35 if f.st in ["warn", "strike"] else 0.6 if tough and not kick else 1.0), kick)
	if not f.up():
		return
	if f.st in ["warn", "strike"] and not (kick and fresh and f.st == "warn" and not tough and not BLOWS[f.blow].red):
		return # (a blow that is on its way is not stopped by a punch)
	if tough and not kick and not open:
		return
	if f.st == "warn":
		_release(f, 0.5)
	if f.st in ["hold", "fetch"]:
		_grab = 3.0
	if open and f.st != "after":
		f.t = minf(f.t, f.warn - 0.25) # (he stays open while they go on landing)
		_push(f, way * float(h.push) * (1.0 if act in ["upper", "kick"] else 0.3), 0.14)
		if act in ["upper", "kick"]:
			_to(f, "reel", h.reel)
		return
	if f == _turn:
		_release(f, 0.4)
	_to(f, "reel", h.reel)
	_push(f, way * float(h.push), 0.16)


func _hurt(f: Foe, much: float, kick: bool) -> void:
	f.hp -= much
	f.kicked = kick
	if f.hp > 0.0:
		return
	_release(f, 0.8)
	f.way = "down" if kick or act == "upper" or rng.randf() < 0.55 else "gone"
	_to(f, "down" if f.way == "down" else "off", 0.0)
	breath = minf(BREATH, breath + 1.0)
	if standing() == 0:
		on = false
		done = "won"
		slow = 0.7
		_say("last", f)
		ended.emit("won")
	else:
		_say("out", f)


## A blow of theirs lands on her, or does not.
func _on_her(f: Foe, b: Dictionary) -> bool:
	if _safe > 0.0:
		if act == "dodge":
			_say("missed", f)
			if lesson == 3 and b.red:
				_learn()
		return false
	if act == "down" or act == "hit":
		return false
	var way := to_her(f).normalized()
	if f.kind != "dummy":
		breath -= float(b.hurt)
		taken += 1
		_calm = 0.0
	_chain_t = 0.0
	stop = 0.07
	_face(-way)
	hero.shove(Vector2(way.x, way.y * FLAT) * float(b.push), 0.15)
	fx.emit("hurt", _at_her(), {"big": b.push > 150.0, "foe": f})
	if breath <= 0.0:
		_do("down")
		on = false
		done = "lost"
		ended.emit("lost")
		return true
	_do("hit")
	_safe = 0.62
	return true


# ---- them

func _to(f: Foe, st: String, long := 0.0) -> void:
	f.st = st
	f.t = 0.0
	if long > 0.0:
		f.warn = long


func _open(f: Foe, long: float) -> void:
	_to(f, "open", long)
	f.hits = 0


func _push(f: Foe, v: Vector2, t: float) -> void:
	f.slide = Vector2(v.x, v.y * FLAT)
	f.slide_t = t


func _release(f: Foe, lull: float) -> void:
	if _turn == f:
		_turn = null
		_lull = lull * (1.0 - 0.25 * level)
	f.combo = 0


func _may_strike(f: Foe) -> bool:
	return _turn == f or _turn == null


## They let him go, because she asked.
func talked() -> void:
	asked = false
	on = false
	done = "talked"
	for f in foes:
		if f.up():
			f.way = "talked"
			_to(f, "off")
	ended.emit("talked")


func to_her_from(f: Foe) -> float:
	return to_her(f).length()


func faces() -> bool:
	return not on and done == "" and foes.any(func(f): return f.st == "face")


## He comes along: he runs beside her, or to the hatch once it is open; one of them goes after him.
func take(x: float, y: float, v: float) -> void:
	ward = Foe.new()
	ward.kind = "common"
	ward.x = x
	ward.y = y
	ward.z = house.h
	ward_v = v
	esc = "with"
	_grab = 1.4
	_map()


func open_hatch() -> void:
	if act == "":
		_do("open")


## The roof as a net of steps, to find a way round what stands on it.
func _map() -> void:
	_net = AStarGrid2D.new()
	_net.region = Rect2i(0, 0, int((house.x1 - house.x0) / 5.0) + 1, int(city.d.deep / 5.0) + 1)
	_net.cell_size = Vector2(5, 5)
	_net.offset = Vector2(house.x0, city.back)
	_net.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_ONLY_IF_NO_OBSTACLES
	_net.update()
	for i in _net.region.size.x:
		for j in _net.region.size.y:
			var p := _net.get_point_position(Vector2i(i, j))
			_net.set_point_solid(Vector2i(i, j), p.x < house.x0 + 7.0 or p.x > house.x1 - 7.0 or p.y < city.back + 6.0 or p.y > city.front - 5.0 or city.wall(p.x, p.y, house.h, 6.0, 28.0, 7.0, 4.0) != null)


func _near_free(p: Vector2) -> Vector2i:
	var c := Vector2i(((p - _net.offset) / 5.0).round())
	for k in 6:
		var best := Vector2i(-1, -1)
		var off := 1e9
		for i in range(-k, k + 1):
			for j in range(-k, k + 1):
				var q := c + Vector2i(i, j)
				if _net.is_in_boundsv(q) and not _net.is_point_solid(q) and Vector2(i, j).length() < off:
					off = Vector2(i, j).length()
					best = q
		if best.x >= 0:
			return best
	return c.clamp(Vector2i.ZERO, _net.region.size - Vector2i.ONE)


## Which way to go to get there.
func _toward(from: Vector2, to: Vector2) -> Vector2:
	var ids := _net.get_id_path(_near_free(from), _near_free(to), true)
	if ids.size() < 3:
		return flat(to.x - from.x, to.y - from.y)
	var p := _net.get_point_position(ids[mini(2, ids.size() - 1)])
	return flat(p.x - from.x, p.y - from.y)


func _follow(dt: float) -> void:
	_grab = maxf(0.0, _grab - dt)
	if ward == null or not on:
		return
	if esc == "held":
		if not foes.any(func(f): return f.st == "hold"): # (she has freed him)
			esc = "with" if to_her_from(ward) < 60.0 else ""
			_grab = 3.0
		return
	if esc != "with":
		return
	var to := goal if goal != Vector2.INF else Vector2(hero.x, hero.y)
	var d := flat(to.x - ward.x, to.y - ward.y)
	if d.length() > (8.0 if goal != Vector2.INF else 20.0) and absf(hero.z - ward.z) < 40.0:
		ward.view = ("right" if d.x > 0.0 else "left") if absf(d.x) > absf(d.y) else ("down" if d.y > 0.0 else "up")
		d = _toward(Vector2(ward.x, ward.y), to)
		if flat(ward.x - _held_at.x, ward.y - _held_at.y).length() > 6.0:
			_held_at = Vector2(ward.x, ward.y)
			_held_t = 0.0
		_held_t += dt
		if _held_t > 0.7: # (caught on a corner: he squeezes past it)
			var w := d.normalized() * ward_v * dt
			ward.steps += w.length()
			ward.x = clampf(ward.x + w.x, house.x0 + 7.0, house.x1 - 7.0)
			ward.y = clampf(ward.y + w.y * FLAT, city.back + 6.0, city.front - 5.0)
			if _held_t > 1.0:
				_held_t = 0.0
		elif not _walk(ward, d.normalized() * minf(ward_v, d.length() * 6.0), dt) and rng.randf() < 0.05:
			ward.side = -ward.side
	else:
		_held_t = 0.0
	if _grab <= 0.0 and goal == Vector2.INF and not foes.any(func(f): return f.st in ["fetch", "hold"]):
		var free := foes.filter(func(f): return f.up() and f.st == "come")
		if free.size() > 1 or free.size() == 1 and standing() == 1 and to_her(free[0]).length() > 40.0:
			free.sort_custom(func(a, b): return flat(a.x - ward.x, a.y - ward.y).length() < flat(b.x - ward.x, b.y - ward.y).length())
			_to(free[0], "fetch")


func _wake() -> void:
	on = true
	asked = false
	for f in foes:
		if f.st in ["stand", "face"]:
			_to(f, "come")
	_lull = 0.5


func _see(dt: float) -> void:
	if foes.is_empty() or foes[0].kind == "dummy":
		return
	var here: bool = absf(hero.z - float(house.h)) < 34.0 and hero.x > house.x0 - 24.0 and hero.x < house.x1 + 24.0
	if here:
		_away = 0.0
		if not on:
			for f in foes:
				if f.st == "stand" and hero.state == "ground" and to_her(f).length() < 135.0:
					for o in foes:
						if o.st == "stand":
							_to(o, "face")
							fx.emit("seen", Vector2(o.x, o.y - o.z - 40.0), {"foe": o})
					break
			if not asked and foes.any(func(f): return f.st == "face" and (f.t > face_for or f.t > 1.0 and to_her(f).length() < 30.0)):
				_wake()
			elif foes.any(func(f): return f.st == "face") and foes.all(func(f): return to_her(f).length() > 185.0): # (she has thought better of it)
				asked = false
				for f in foes:
					_to(f, "stand")
	elif not on:
		if foes.any(func(f): return f.st == "face"):
			asked = false
			for f in foes:
				_to(f, "stand")
	else:
		_away += dt
		if _away > AWAY:
			on = false
			_turn = null
			for f in foes:
				if f.up():
					f.hp = minf(f.hp + float(KINDS[f.kind].hp) * 0.4, KINDS[f.kind].hp)
					_to(f, "stand")
			ended.emit("left")
	_lull = maxf(0.0, _lull - dt)


func _look(f: Foe) -> void:
	var d := to_her(f)
	f.view = ("right" if d.x > 0.0 else "left") if absf(d.x) >= absf(d.y) * 0.8 else ("down" if d.y > 0.0 else "up")


func _think(f: Foe, dt: float) -> void:
	if f.kind == "dummy":
		_dummy(f, dt)
		return
	var k: Dictionary = KINDS[f.kind]
	if f.slide_t > 0.0:
		f.slide_t -= dt
		_slid(f, _move(f, f.slide * dt))
	var d := to_her(f)
	var far := d.length()
	match f.st:
		"stand":
			pass
		"face":
			_look(f)
		"come":
			if not on:
				return
			_look(f)
			if f.about > 0.0:
				f.about -= dt
				if not _walk(f, d.normalized().orthogonal() * f.side * float(k.walk) * 1.3, dt):
					f.side = -f.side
				return
			if _turn == null and _lull <= 0.0 and act != "down" and _nearest(f):
				_turn = f
				_to(f, "in")
				return
			var want: float = k.ring + (14.0 if _turn != null and _turn != f else 0.0)
			var v := Vector2.ZERO
			if far > want + 8.0:
				v = d.normalized()
			elif far < want - 10.0:
				v = -d.normalized()
			v += d.normalized().orthogonal() * f.side * (0.55 if far < want + 30.0 else 0.15)
			if not _walk(f, v.limit_length(1.0) * float(k.walk), dt) and rng.randf() < 0.1:
				f.side = -f.side
		"fetch":
			if ward == null or esc != "with" or f.t > 5.0:
				_to(f, "come")
				_grab = 2.0
				return
			var e := flat(ward.x - f.x, ward.y - f.y)
			f.view = ("right" if e.x > 0.0 else "left") if absf(e.x) > absf(e.y) else ("down" if e.y > 0.0 else "up")
			if e.length() < 14.0:
				esc = "held"
				_to(f, "hold")
				_say("caught", f)
			else:
				_walk(f, _toward(Vector2(f.x, f.y), Vector2(ward.x, ward.y)).normalized() * float(k.run) * 0.95, dt)
		"hold":
			_look(f)
		"in":
			_look(f)
			if f.blow == "":
				f.blow = _choose(k.blows, far)
			var b: Dictionary = BLOWS[f.blow]
			if far < float(b.reach) - 5.0 or f.blow == "charge" and far < 84.0 and far > 34.0 and _clear(f):
				_ready(f, 1.0)
				return
			if f.blow == "charge" and far <= 34.0:
				f.blow = "shove"
			_walk(f, d.normalized() * float(k.run), dt)
			if f.t > 2.2:
				f.blow = ""
				f.side = -f.side
				f.about = 1.1
				_release(f, 0.3)
				_to(f, "come")
		"warn":
			if f.t < f.warn - 0.16:
				_look(f)
				f.aim = d.normalized()
				if f.blow != "charge" and far > float(BLOWS[f.blow].reach) - 7.0 and f.slide_t <= 0.0: # (stepping back from him is not enough)
					_walk(f, d.normalized() * float(k.walk) * 1.35, dt)
			if f.t >= f.warn:
				_to(f, "strike")
				_say("blow", f, {"big": BLOWS[f.blow].red or f.blow == "shove"})
				if f.blow != "charge":
					_push(f, f.aim * 95.0, 0.1)
					_blow(f)
		"strike":
			if f.blow == "charge":
				_charge(f, dt)
			elif f.t > 0.18:
				f.combo += 1
				if rng.randf() < float(k.combo) * (1.0 + 0.2 * level) and f.combo < 3 and far < 44.0:
					f.blow = _choose(k.blows, far)
					_ready(f, 0.78)
				else:
					var a: float = BLOWS[f.blow].after
					_to(f, "after", a)
					_release(f, rng.randf_range(0.45, 0.95))
		"after":
			if f.t > f.warn:
				_calm_down(f)
		"guard":
			_look(f)
			if f.since > 0.75 and f.t > 0.5:
				_calm_down(f)
			elif f.blocked >= 2 and _may_strike(f):
				_ready(f, 0.85)
		"reel":
			if f.t > f.warn:
				var hides: float = float(k.guard) + 0.3 * (f.hits - 1)
				if f.since < 0.75 and rng.randf() < hides:
					f.blocked = 0
					_to(f, "guard")
				else:
					_calm_down(f)
		"open", "balance":
			if f.t > f.warn:
				_calm_down(f)
		"off":
			_leave(f, dt)


func _calm_down(f: Foe) -> void:
	f.blow = ""
	f.hits = 0
	f.blocked = 0
	_to(f, "come")


## He lifts his fist (or his foot): from here on she can see what is coming.
func _ready(f: Foe, k: float) -> void:
	_turn = f
	if f.blow == "":
		f.blow = _choose(KINDS[f.kind].blows, 20.0)
		if f.blow == "charge":
			f.blow = "shove"
	f.blocked = 0
	_look(f)
	f.aim = to_her(f).normalized()
	_to(f, "warn", float(BLOWS[f.blow].warn) * float(KINDS[f.kind].warn) * k * (1.0 - 0.14 * level))
	_say("warn", f, {"red": BLOWS[f.blow].red})


func _choose(from: Dictionary, far: float) -> String:
	var sum := 0
	for n in from:
		sum += int(from[n])
	var r := rng.randi() % sum
	for n in from:
		r -= int(from[n])
		if r < 0:
			return n
	return from.keys()[0]


func _nearest(f: Foe) -> bool:
	for o in foes:
		if o != f and o.up() and o.st == "come" and to_her(o).length() < to_her(f).length() - 30.0:
			return false
	return true


func _blow(f: Foe) -> void:
	var b: Dictionary = BLOWS[f.blow]
	var d := to_her(f)
	var dodged := act == "dodge" and _safe > 0.0 and d.length() < 80.0 # (out of his reach already: that counts as well)
	if dodged or d.length() < float(b.reach) + 5.0 and (d.length() < 9.0 or d.normalized().dot(f.aim) > 0.45):
		if not _on_her(f, b) and act == "dodge" and f.kind != "dummy":
			_release(f, 0.6)
			_open(f, 1.05 if b.red else 0.7) # (he struck at nothing)


func _charge(f: Foe, dt: float) -> void:
	var was := f.slide_t
	var o := _move(f, Vector2(f.aim.x, f.aim.y * FLAT) * 215.0 * dt)
	f.steps += 215.0 * dt
	f.slide_t = was
	if to_her(f).length() < 15.0 and act != "hit" and act != "down":
		if _on_her(f, BLOWS.charge):
			_release(f, 0.9)
			_to(f, "after", 0.7)
			return
	for q in foes: # (one of his own in the way)
		if q != f and q.up() and flat(q.x - f.x, q.y - f.y).length() < 12.0:
			_push(q, f.aim * 170.0, 0.16)
			_open(q, 1.1)
			_say("punch", q, {"big": true})
			_release(f, 0.7)
			_open(f, 1.0)
			return
	if o != "":
		_release(f, 0.8)
		if o == "edge":
			_to(f, "balance", 1.4)
		else:
			_open(f, 1.5)
			f.flash = 0.06
			_say("wall", f)
	elif f.t > 0.95:
		_release(f, 0.7)
		_open(f, 0.9)


func _clear(f: Foe) -> bool:
	var d := Vector2(hero.x - f.x, hero.y - f.y)
	for i in range(1, 6):
		if city.wall(f.x + d.x * i / 6.0, f.y + d.y * i / 6.0, f.z, 6.0, 28.0, 6.0, 3.0) != null:
			return false
	return true


## Moves him; "" or what stopped him: "wall", "edge", "man" (somebody who is not in it).
func _move(f: Foe, by: Vector2) -> String:
	var hit := ""
	for axis in 2:
		var nx := f.x + (by.x if axis == 0 else 0.0)
		var ny := f.y + (by.y if axis == 1 else 0.0)
		if nx < house.x0 + 7.0 or nx > house.x1 - 7.0 or ny < city.back + 6.0 or ny > city.front - 5.0:
			hit = "edge"
			continue
		var b: Variant = city.wall(nx, ny, f.z, 6.0, 28.0, 6.0, 3.0)
		if b != null and city.wall(f.x, f.y, f.z, 6.0, 28.0, 6.0, 3.0) == null:
			hit = "man" if b[City.Z1] - b[City.Z0] >= 400.0 else "wall"
			continue
		f.x = nx
		f.y = ny
	return hit


func _slid(f: Foe, o: String) -> void:
	if o == "" or not f.up() or f.slide.length() < 120.0:
		return
	f.slide_t = 0.0
	if o == "edge" and f.edge_t <= 0.0 and f.st == "reel":
		f.edge_t = 3.0
		_to(f, "balance", 1.0)
		_say("edge", f)
	elif o == "wall" and f.wall_t <= 0.0 and f.st == "reel":
		f.wall_t = 6.0
		_open(f, 1.2)
		_say("wall", f)


## A step towards v; round what is in the way. False: he could not.
func _walk(f: Foe, v: Vector2, dt: float) -> bool:
	if v.length() < 1.0:
		return true
	f.steps += v.length() * dt
	for a in [0.0, 0.6 * f.side, -0.6 * f.side, 1.2 * f.side, -1.2 * f.side, 1.9 * f.side]:
		var w := v.rotated(a)
		var look := Vector2(w.x, w.y * FLAT).normalized() * 9.0
		var nx := f.x + look.x
		var ny := f.y + look.y
		if nx < house.x0 + 7.0 or nx > house.x1 - 7.0 or ny < city.back + 6.0 or ny > city.front - 5.0 or city.wall(nx, ny, f.z, 6.0, 28.0, 6.0, 3.0) != null:
			continue
		_move(f, Vector2(w.x, w.y * FLAT) * dt)
		return true
	_move(f, Vector2(v.x, v.y * FLAT) * dt)
	return false


func _apart() -> void:
	for i in foes.size():
		var f: Foe = foes[i]
		if not f.up() or f.kind == "dummy":
			continue
		var d := to_her(f)
		if d.length() < 12.0 and absf(hero.z - f.z) < 20.0 and not (f.st == "strike" and f.blow == "charge") and act != "dodge":
			var w := -d.normalized() if d.length() > 0.1 else Vector2(f.side, 0)
			_move(f, Vector2(w.x, w.y * FLAT) * (12.0 - d.length()) * 0.5)
		for j in range(i + 1, foes.size()):
			var o: Foe = foes[j]
			if not o.up():
				continue
			var q := flat(o.x - f.x, o.y - f.y)
			if q.length() < 16.0:
				var w := q.normalized() if q.length() > 0.1 else Vector2(f.side, 0)
				_move(f, -Vector2(w.x, w.y * FLAT) * 0.4)
				_move(o, Vector2(w.x, w.y * FLAT) * 0.4)


## He has had enough: over the side of the roof, down some pipe, and away.
func _leave(f: Foe, dt: float) -> void:
	if f.st != "off":
		return
	if f.t < 0.7:
		return
	var left: bool = f.x - house.x0 < house.x1 - f.x
	f.view = "left" if left else "right"
	f.steps += 44.0 * dt
	var x := f.x + (-44.0 if left else 44.0) * dt
	f.x = clampf(x, house.x0 + 4.0, house.x1 - 4.0)
	if x != f.x or f.t > 5.0:
		_to(f, "gone")


# ---- the dummy on the roof of her house

func _dummy(f: Foe, dt: float) -> void:
	f.slide_t = maxf(0.0, f.slide_t - dt)
	var near := to_her(f).length() < (46.0 if f.st == "stand" else 110.0) and absf(hero.z - f.z) < 10.0
	if not near:
		if f.st != "stand":
			_to(f, "stand")
		return
	_look(f)
	if lesson < 0:
		lesson = 0
	match f.st:
		"stand":
			if lesson >= 2 and f.t > (1.5 if lesson < 4 else 1.9):
				f.blow = "hook" if lesson == 2 or lesson >= 4 and rng.randf() < 0.55 else "kick"
				f.aim = to_her(f).normalized()
				_to(f, "warn", float(BLOWS[f.blow].warn) * 1.25)
				_say("warn", f, {"red": BLOWS[f.blow].red})
		"warn":
			f.aim = to_her(f).normalized()
			if f.t >= f.warn:
				_to(f, "strike")
				_say("blow", f, {"big": true})
				var b: Dictionary = BLOWS[f.blow]
				if to_her(f).length() < 40.0 or act == "dodge" and _safe > 0.0:
					_on_her(f, b)
		"strike", "open":
			if f.t > (0.35 if f.st == "strike" else 0.9):
				_to(f, "stand")


func _learn() -> void:
	_count += 1
	if _count < [2, 2, 2, 2][mini(lesson, 3)]:
		return
	_count = 0
	lesson += 1
	fx.emit("learned", _at_her(), {})
