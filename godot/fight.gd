class_name Fights
extends Node
## Fights on the roofs, with fists and feet only (the design: tools/dev/fight.md). A man who threatens another up there
## (rescue.gd, kind "threatened") has to be driven off first; the dummy on the roof of her home is there to practise on.
## They are kept as a list, each with what his kind is like (TYPES), and one attacks at a time. Nobody ever falls off a
## roof because of a fight. Nothing here waits for the story, and nothing is told to it before it is over.
## What there is to see and read of it is drawn by fight_view.gd; the poses are in fight_pose.gd.

const ID := "foe."
const NEAR := 7.0              # so near (and on the same roof) the mouse and Space mean the fight
const CLOSE := 4.4             # …and so near she goes on guard and faces him, unless she sprints
const TO_DUMMY := 1.5          # beside the dummy: so near and it begins …
const BY_DUMMY := 3.0          # … and it lasts until she is so far away
const GONE := 8.0              # so long away from him and it was given up
const BUFFER := 0.2            # a press this early still counts
const HOLD := 0.28             # the left button held so long: the strong kick
const PARRY := 0.2             # guard raised at most so long before the blow lands
const BREATH := 4.0            # about so many blows she takes
const REST := 4.0              # …and so long without one, she gets her breath back
const EDGE := 0.42             # nobody stands nearer to the edge than this
const CELL := 0.35
const LOST := [0.2, 1000, 5000] # what is taken from her: this part of it, at least, at most

# what each kind of opponent is like (0.41 adds more of them)
const TYPES := {
	"common": {"hp": 8.4, "walk": 1.5, "run": 3.5, "ring": 3.2, "blows": {"Fight_Hook": 4, "Fight_Straight": 4, "Fight_Kick": 4}, "guard": 0.85, "combo": 0.8, "hurt": 1.0, "still": false},
	"dummy": {"hp": 1e9, "walk": 0.0, "run": 0.0, "ring": 0.0, "blows": {"high": 1, "low": 1}, "guard": 0.0, "combo": 0.0, "hurt": 0.0, "still": true},
}
# their blows. red: only a dodge helps (a kick); the others can be parried
const BLOWS := {
	"Fight_Hook": {"red": false, "hurt": 1.3, "after": 0.5}, "Fight_Straight": {"red": false, "hurt": 1.3, "after": 0.45}, "Fight_Kick": {"red": true, "hurt": 1.5, "after": 0.65},
	"high": {"red": false, "hurt": 0.0, "after": 0.7}, "low": {"red": true, "hurt": 0.0, "after": 0.7}}
# hers: when it lands, when the next may follow, when it is over; what it does; how far it shoves him; how long he reels
const HERS := {
	"Fight_Jab_L": {"hit": 0.13, "next": 0.21, "end": 0.34, "hurt": 0.85, "shove": 0.18, "reel": 0.42, "stop": 0.045},
	"Fight_Jab_R": {"hit": 0.14, "next": 0.23, "end": 0.38, "hurt": 0.85, "shove": 0.22, "reel": 0.46, "stop": 0.05},
	"Fight_Upper": {"hit": 0.17, "next": 0.40, "end": 0.52, "hurt": 1.3, "shove": 1.5, "reel": 0.85, "stop": 0.085},
	"Fight_Kick": {"hit": 0.22, "next": 0.44, "end": 0.56, "hurt": 1.3, "shove": 1.7, "reel": 0.95, "stop": 0.09}}
const CHAIN := ["Fight_Jab_L", "Fight_Jab_R", "Fight_Upper"]
const LUNGE := 1.2
const DODGE := 0.36            # a dodge lasts so long, over so many metres; nothing touches her until SAFE
const DODGE_M := 2.0
const SAFE := 0.29
# the men who do such a thing: their model (npc/thug_<name>.glb), what the story is told of them, the colours of the simple figure
const MEN := {
	"casual": ["a heavy man in a black T-shirt", "#1b1c22", "#26272c"], "floral": ["a man in a dark shirt with a pattern of red flowers", "#4a1f26", "#1d1f26"],
	"notie": ["a man in a dark red shirt", "#5a1620", "#1b1d23"], "khaki": ["a man in a dark blue jacket", "#1e2740", "#1b2030"], "suit": ["a man in a black suit", "#17181d", "#17181d"]}
const HALVES := {"mart": [Rect2(80.4, 27.0, 9.0, 5.3), Rect2(80.4, 33.7, 9.0, 5.8)]} # (a duct runs across it: one side of it)

var g: Node
var view: FightView
var foes: Array = []           # who there is: see _foe()
var data := {}                 # with the story: {level (-1 easier … 1 harder), taught, won, lost}
var area := Rect2()            # the roof they are on
var floor_y := 0.0
var _net: AStarGrid2D
var body := ""                 # what the man looks like (MEN)
var breath := BREATH
var hits_taken := 0            # in this fight
var ended := ""                # how the last one ended: "down" · "gone" · "lost" · "left"
var warns := 0.0               # the threatened man points: look out
# she
var act := ""                  # "" · one of HERS · "guard" · "dodge" · "hit" · "parry" · "blocked" · "down"
var act_t := 0.0
var act_n := 0
var guard_t := 9.0             # since the guard was raised
var _parry_ok := true
var _last_guard := 9.0
var _hold_t := -1.0            # the left button is down, for so long
var _holds := false            # the right one is
var _buf := {}                 # {what, t, dir}
var _chain := 0
var _press := 0.0              # how many blows she has thrown lately (he notices when she only flails) …
var _kicks := 0.0              # … and how many kicks
var _chain_t := 9.0
var _aim := Vector3.ZERO
var _gone_m := 0.0             # how far this blow has carried her
var _landed := false
var _bounce := 0.0             # her fist was stopped by his arms: so much longer until the next
var _hv := Vector3.ZERO        # shoved
var _hit_kind := "Fight_Hit_Face"
var _safe := 0.0
var _quiet := 9.0              # since the last blow she took
var _pant := 0.0
var _stop := 0.0               # a blow lands: everything stands still for a moment
var _dir := Vector3.ZERO       # where the keys point
var _was_panel := false
var _on := false
var _away := 0.0
var _cam := 0.0
var _look := Vector3.ZERO
var _falling := 0.0
var dummy: Node3D
var _arms := {}
var lesson := -1               # which button is being taught (-1 none)
var _did := 0
var _idle := 0.0
var log := {}                  # (tests: what happened, counted)
var stamps := []               # (tests: when)
var clock := 0.0
var still := false             # (tests, pictures: he does nothing by himself)
var luck := -1.0               # (tests: what the dice say)
var _rng := RandomNumberGenerator.new()


func setup(game: Node, hud_root: Control) -> void:
	g = game
	_rng.randomize()
	data = _fresh()
	view = FightView.new()
	add_child(view)
	view.setup(self, hud_root)


static func _fresh() -> Dictionary:
	return {"level": 0.0, "taught": false, "won": 0, "lost": 0}


## What is kept with the story that was opened.
func take(d: Variant) -> void:
	if _on or act == "down": # (it was a fight of the other story: over, with nothing told and nothing taken)
		g.rescues._remove()
	data = _fresh()
	if typeof(d) == TYPE_DICTIONARY:
		data.merge(d, true)


func join(d: Dictionary) -> void: # (two of them turn out to be the same story)
	data.taught = bool(data.taught) or bool(d.get("taught", false))
	data.level = minf(float(data.level), float(d.get("level", 1.0)))
	for k in ["won", "lost"]:
		data[k] = int(data[k]) + int(d.get(k, 0))


func _dice() -> float:
	return luck if luck >= 0.0 else _rng.randf()


func _note(what: String) -> void:
	log[what] = int(log.get(what, 0)) + 1
	if g.test_mode:
		stamps.append([what, clock])
		if stamps.size() > 400:
			stamps.pop_front()


# ---- the roof ----
## Where two men and a fight have room on that roof: {area, y, victim, foe} – {} when they have not.
func place(b: Dictionary) -> Dictionary:
	if b.is_empty() or str(b.get("roof", "")) != "flat":
		return {}
	var rects: Array = HALVES.get(str(b.tile), [Rect2(float(b.x1), float(b.z1), float(b.x2) - float(b.x1), float(b.z2) - float(b.z1))])
	var r: Rect2 = rects[_rng.randi() % rects.size()]
	var y := float(b.get("stand", b.h))
	var free := 0
	var wide := false
	var x := r.position.x + 0.5
	while x < r.end.x:
		var z := r.position.y + 0.5
		while z < r.end.y:
			if clear(Vector3(x, y, z)):
				free += 1
				wide = wide or clear(Vector3(x, y, z), 1.9)
			z += 0.7
		x += 0.7
	if free * 0.49 < 24.0 or not wide:
		return {}
	var mid := r.get_center()
	var corners: Array = []
	for sx in [0, 1]:
		for sz in [0, 1]:
			for out in [1.0, 1.7]:
				var c := Vector2(r.position.x + out if sx == 0 else r.end.x - out, r.position.y + out if sz == 0 else r.end.y - out)
				var to := (mid - c).normalized()
				var v := Vector3(c.x, y, c.y)
				var f := v + Vector3(to.x, 0, to.y) * 1.35
				if clear(v, 0.5) and clear(f, 0.6) and clear(v.lerp(f, 0.5)):
					corners.append([v, f])
					break
	if corners.is_empty():
		return {}
	var pick: Array = corners[_rng.randi() % corners.size()]
	return {"area": r, "y": y, "victim": pick[0], "foe": pick[1]}


## Nothing solid within "wide" metres of a place on the roof, and roof under it.
func clear(p: Vector3, wide := 0.42) -> bool:
	var space: PhysicsDirectSpaceState3D = g.hero.get_world_3d().direct_space_state
	var q := PhysicsShapeQueryParameters3D.new()
	var c := CylinderShape3D.new()
	c.radius = wide
	c.height = 1.3
	q.shape = c
	q.transform.origin = p + Vector3(0, 0.95, 0)
	q.collision_mask = 1
	if not space.intersect_shape(q, 1).is_empty():
		return false
	var u := space.intersect_ray(PhysicsRayQueryParameters3D.create(p + Vector3(0, 0.3, 0), p - Vector3(0, 0.3, 0), 1))
	return not u.is_empty()


## He is up there, threatening someone (rescue.gd has found the place).
func threaten(at: Dictionary, not_like: String) -> void:
	clear_all()
	area = at.area
	floor_y = float(at.y)
	_lay_net(at.victim)
	var bodies: Array = MEN.keys().filter(func(k): return k != not_like)
	body = bodies[_rng.randi() % bodies.size()]
	ended = ""
	_add("common", at.foe, at.victim)


func _add(type: String, at: Vector3, to: Vector3) -> Dictionary:
	var f := {"id": ID + str(foes.size()), "type": type, "k": TYPES[type], "p": at, "home": at, "to": to, "face": atan2(to.x - at.x, to.z - at.z), "st": "threat", "t": 0.0, "n": 0, "len": 0.0,
		"hp": float(TYPES[type].hp), "v": Vector3.ZERO, "blow": "", "warn": 0.6, "landed": false, "gap": 1.0, "side": 1.0 if _rng.randf() < 0.5 else -1.0, "armour": 0.0, "row": 0, "blocks": 0,
		"open": false, "edge_ok": 0.0, "daze_ok": 0.0, "slip_ok": 0.0, "again": false, "asked": false, "pace": 0.0, "hitk": "Fight_Hit_Face", "seen": 0.0, "lie": 0.0, "out": Vector3.ZERO, "blocked": 9.0, "round": 0.0}
	foes.append(f)
	if type != "dummy":
		_put(f)
	return f


## Into the town's people, so that he has a body (and a model, where there is one).
func _put(f: Dictionary) -> void:
	var man: Array = MEN[body]
	var list: Array = g.last.get("people", [])
	list = list.filter(func(q): return str(q.get("id", "")) != f.id)
	list.append({"id": f.id, "n": "", "x": f.p.x / g.K, "y": f.p.z / g.KZ, "look": {"skin": "#d9a577", "hair": "#1d1d24", "style": "short", "shirt": man[1], "pants": man[2], "shoes": "#15161a", "dress": false, "beard": false},
		"beast": "", "foe": false, "boss": false, "lore": false, "withYou": false, "goal": false, "free": true})
	g.last["people"] = list
	g._people_refresh()


func owns(id: String) -> bool:
	return id.begins_with(ID)


## The model he uses ("" the simple figure in dark clothes).
func file() -> String:
	for n in ["thug_" + body, body]:
		if g.npc_files.has(n):
			return g.npc_files[n]
	return ""


## The town was built anew: he is put back, and so is the dummy.
func rebuild() -> void:
	if dummy and is_instance_valid(dummy):
		dummy.queue_free()
	_dummy()
	for f in foes:
		if f.type != "dummy":
			_put(f)


## All of it is over and done with (the man who called is gone, the calls were switched off, another story).
func clear_all() -> void:
	var list: Array = g.last.get("people", [])
	g.last["people"] = list.filter(func(q): return not owns(str(q.get("id", ""))))
	var had := foes.any(func(f): return f.type != "dummy")
	foes = []
	_on = false
	_over_view()
	if had:
		g._people_refresh()


## A man who still stands between her and the one she came for.
func up() -> Array:
	return foes.filter(func(f): return f.type != "dummy" and not f.st in ["down", "giveup", "getup", "leave"])


## A real fight is on.
func on() -> bool:
	return _on


func dummy_near() -> bool:
	return dummy != null and g.zone == "street" and absf(g.hero.position.y - dummy.position.y) < 1.2 and _flat(g.hero.position - dummy.position) < (BY_DUMMY if foes.any(func(f): return f.type == "dummy") else TO_DUMMY)


static func _flat(v: Vector3) -> float:
	return Vector2(v.x, v.z).length()


func _free_hero() -> bool:
	return g.native and str(g.zone) == "street" and g.pk == "" and g.seated.is_empty() and g.down_t <= 0.0 and g.heavy_t <= 0.0 and not (g.courses and g.courses.running())


## Whether the mouse and Space belong to the fight just now.
func engaged() -> bool:
	if g == null or foes.is_empty() or not _free_hero() or act == "down":
		return false
	return not _targets().is_empty()


func _targets() -> Array:
	return foes.filter(_in_reach)


func _in_reach(f: Dictionary) -> bool:
	if f.st in ["down", "giveup", "getup", "leave"] or absf(g.hero.position.y - f.p.y) > 1.6:
		return false
	var far := _flat(g.hero.position - f.p)
	return far < BY_DUMMY if f.type == "dummy" else far < NEAR and area.grow(0.3).has_point(Vector2(g.hero.position.x, g.hero.position.z))


# ---- the mouse and the keys (main.gd asks) ----
var _elsewhere := false        # another window has the keys and the mouse


func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT: # (a button let go over there is never heard of here)
		_elsewhere = true
		_holds = false
		_hold_t = -1.0
		_buf = {}
	elif what == NOTIFICATION_APPLICATION_FOCUS_IN:
		_elsewhere = false


func _reading() -> bool: # (a book, a menu, another window: nothing of it is a blow, and he does not begin one)
	return _elsewhere or (g.known and g.known.is_open()) or (g.dates and g.dates.board.is_open()) or g.pic_mode == 2 and g.pic_tex != null


## A button goes down in the open picture. True: it is a blow or the guard, and nothing else.
func press(button: int) -> bool:
	if not engaged() or _reading():
		return false
	if g.story_input.has_focus():
		g.story_input.release_focus()
	if button == MOUSE_BUTTON_LEFT:
		_hold_t = 0.0
		_ask("strike")
	elif button == MOUSE_BUTTON_RIGHT:
		_holds = true
		_parry_ok = _last_guard > 0.35 # (not by drumming on it)
		guard_t = 0.0
		_last_guard = 0.0
	return true


func release(button: int) -> void:
	if button == MOUSE_BUTTON_LEFT:
		_hold_t = -1.0
	elif button == MOUSE_BUTTON_RIGHT:
		_holds = false


## The mouse was dragged with the left button down: that turns the camera, and is no kick.
func dragged() -> void:
	_hold_t = -1.0


## Down, or just hit: neither a jump nor a dash gets her out of that.
func reels() -> bool:
	return act == "down" or act == "hit" and act_t < 0.32


## Space. True: a dodge.
func space() -> bool:
	if act != "down" and engaged() and not _reading() and not Input.is_physical_key_pressed(KEY_SHIFT):
		_ask("dodge")
		return true
	return reels()


func _ask(what: String) -> void:
	_buf = {"what": what, "t": 0.0}


# ---- her ----
func _may(what: String) -> bool:
	match act:
		"", "guard", "blocked": return true
		"dodge": return act_t >= DODGE - 0.04
		"hit": return act_t >= 0.32
		"parry": return act_t >= 0.10
		"down": return false
	var h: Dictionary = HERS[act]
	return act_t >= (float(h.next) + (_bounce if what == "strike" else 0.0) if what in ["strike", "kick"] else float(h.hit) + 0.05)


func _start(what: String) -> void:
	act = what
	act_t = 0.0
	act_n += 1
	_landed = false
	_bounce = 0.0
	_gone_m = 0.0


## Whom she means: the one the keys point at, else the nearest.
func _target() -> Dictionary:
	var best := {}
	var score := 1e9
	for f in _targets():
		var to: Vector3 = f.p - g.hero.position
		to.y = 0.0
		var s := to.length()
		if _dir != Vector3.ZERO:
			s += (1.0 - _dir.dot(to.normalized())) * 6.0
		if s < score:
			score = s
			best = f
	return best


func _face(p: Vector3) -> void:
	var to: Vector3 = p - g.hero.position
	if _flat(to) > 0.05:
		g.heading = atan2(to.x, to.z)


func _strike(what: String) -> void:
	var t := _target()
	_start(what)
	_aim = Vector3(sin(g.heading), 0, cos(g.heading))
	if not t.is_empty():
		var to: Vector3 = t.p - g.hero.position
		to.y = 0.0
		if _dir == Vector3.ZERO or _dir.dot(to.normalized()) > 0.2 or to.length() < 1.6:
			_aim = to.normalized()
		else:
			_aim = _dir
		if not still and t.type != "dummy" and to.length() < 2.6:
			_sees(t, what, to.normalized())
	elif _dir != Vector3.ZERO:
		_aim = _dir
	g.heading = atan2(_aim.x, _aim.z)
	_note("strike")
	if g.sound:
		g.sound.hit("swing_big" if what == "Fight_Kick" else "swing")
		g.sound.her("attack", 0.55 if what in ["Fight_Kick", "Fight_Upper"] else 0.12)


## How long he keeps away after he has been hit: less when she only flails.
func _breather() -> float:
	return _gap() * _rng.randf_range(1.0, 1.5) * (0.35 if _press > 3.5 else 1.0)


## He sees it coming, or not. Now and then he gets his arms up in time; the longer she goes on without a pause, the surer
## he is of it. A kick he steps out of – seldom the first one, but the third in a row for certain (if there is room behind him).
func _sees(t: Dictionary, what: String, way: Vector3) -> void:
	if what == "Fight_Kick":
		_kicks = minf(5.0, _kicks + 1.0)
		var p := clampf(0.3 + 0.4 * (_kicks - 1.0), 0.0, 0.95)
		if t.st == "guard": # (a guard is there to be broken: only one who does nothing else is waited for)
			p = clampf(0.6 * (_kicks - 1.3), 0.0, 0.9)
		if t.st in ["alert", "circle", "close", "guard"] and t.slip_ok <= 0.0 and _dice() < p:
			t.slip_ok = 1.3 # (then he comes himself, and does not only get out of the way)
			_begin(t, "slip", 0.42)
			t.v = _way_out(t.p, way) * 1.35 * 9.0
			_note("slips")
		return
	_press += 1.0
	var p: float = float(t.k.guard) * (0.5 if t.st == "close" else 1.0) # (coming at her he thinks of his own fists)
	if t.st in ["alert", "circle", "close"] and (float(t.armour) > 0.0 or _dice() < clampf(p + 0.12 * (_press - 3.0), p, 0.9) + 0.25 * minf(0.0, level())):
		if _kicks > 1.8 and t.st != "alert": # (behind his arms he would only be kicked again: he comes through it)
			t.armour = maxf(t.armour, 0.8)
			t.gap = 0.0
			if t.st == "circle":
				_begin(t, "close")
			return
		_begin(t, "guard", _rng.randf_range(0.6, 1.0))


## Back from her, or to the side where there is no room behind him.
func _way_out(p: Vector3, way: Vector3) -> Vector3:
	var best := way
	var most := -1.0
	for turn: float in [0.0, 0.8, -0.8, 1.5, -1.5]:
		var d := way.rotated(Vector3.UP, turn)
		var to: Vector3 = _clamp(_go(p, d * 1.3)[0])
		var m := _flat(to - p) - absf(turn) * 0.15
		if m > most:
			most = m
			best = d
	return best


## One step of hers while a fight is near: true when it was the fight's (the game's own walking does nothing then).
func hero_step(dt: float, f: float, r: float, running: bool, typing: bool) -> bool:
	var fig: Figure = g.hero_fig
	_dir = Vector3.ZERO
	if f != 0.0 or r != 0.0:
		_dir = (Vector3(sin(g.yaw), 0, -cos(g.yaw)) * f + Vector3(cos(g.yaw), 0, sin(g.yaw)) * r).normalized()
	if _hold_t >= 0.0 and not Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):
		_hold_t = -1.0
	if _holds and not Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT):
		_holds = false
	var near := engaged()
	if (not near and act == "") or not g.on_ground or g.jump_buf > 0.0 or g.dash_left > 0.0 or g.slide_t >= 0.0 or g.roll_t >= 0.0 or g.pk != "":
		if act != "down":
			act = ""
		_buf = {}
		_holds = _holds and near
		if fig: fig.fgt = ""
		return false
	var sd := 0.0 if _stop > 0.0 else dt
	act_t += sd
	guard_t += sd
	_last_guard += sd
	_chain_t += sd
	if not _buf.is_empty():
		_buf.t += sd
	if _hold_t >= 0.0:
		_hold_t += sd
		if _hold_t >= HOLD and near and _may("kick"):
			_hold_t = -1.0
			_buf = {}
			_strike("Fight_Kick")
	if not _buf.is_empty():
		if _buf.t > BUFFER:
			_buf = {}
		elif _may(_buf.what):
			var what: String = _buf.what
			_buf = {}
			if what == "strike":
				if _chain_t > 0.42 or _chain > 2:
					_chain = 0
				_strike(CHAIN[_chain])
				_chain += 1
				_chain_t = 0.0 if _chain < 3 else 9.0
			else:
				var t := _target()
				_start("dodge")
				_aim = _dir
				if _aim == Vector3.ZERO: # (no key: back from him)
					_aim = (g.hero.position - t.p) if not t.is_empty() else -Vector3(sin(g.heading), 0, cos(g.heading))
					_aim.y = 0.0
					_aim = _aim.normalized()
				_note("dodge")
				if g.sound: g.sound.hit("dodge")
	if act in HERS:
		_chain_t = 0.0 if _chain < 3 else 9.0
	if _holds and near and act in ["", "dodge", "parry"] + HERS.keys() and _may("guard"):
		_start("guard")
	elif act == "guard" and not _holds:
		act = ""
	# where it carries her
	var v := Vector3.ZERO
	var target := _target()
	var clip := "Fight_Idle"
	var hit := 0.13
	var ln := 0.0
	var pace := 0.0
	match act:
		"":
			if target.is_empty() or running or (_flat(target.p - g.hero.position) > CLOSE and target.type != "dummy"):
				if fig: fig.fgt = ""
				return false
			v = _dir * 3.1
		"guard":
			clip = "Fight_Block"
			v = _dir * 1.3
		"blocked":
			clip = "Fight_Block"
			ln = 0.3
			if act_t >= ln:
				_start("guard" if _holds else "")
				guard_t = 9.0
		"parry":
			clip = "Fight_Parry"
			ln = 0.34
			if act_t >= ln: act = ""
		"hit":
			clip = _hit_kind
			ln = 0.5
			if act_t >= ln: act = ""
		"dodge":
			clip = "Fight_Dodge"
			ln = DODGE
			var k := clampf(act_t / DODGE, 0.0, 1.0)
			v = _aim * DODGE_M / DODGE * (1.6 - 1.2 * k)
			if act_t >= DODGE: act = ""
		"down":
			clip = "Fight_Down"
			ln = 1.3
		_:
			clip = act
			var h: Dictionary = HERS[act]
			hit = h.hit
			ln = h.end
			if act_t < hit and sd > 0.0:
				var want := 0.35
				if not target.is_empty() and target.st != "slip" and _aim.dot((target.p - g.hero.position).normalized()) > 0.5:
					want = _flat(target.p - g.hero.position) - (1.12 if act == "Fight_Kick" else 0.92)
					_aim = Vector3(target.p.x - g.hero.position.x, 0, target.p.z - g.hero.position.z).normalized()
					g.heading = atan2(_aim.x, _aim.z)
				want = clampf(want, 0.0, LUNGE - _gone_m)
				var pace_v := minf(want / maxf(0.02, hit - act_t), 11.0)
				v = _aim * pace_v
				_gone_m += pace_v * sd
			elif act_t >= hit and not _landed:
				_landed = true
				_lands(act)
			if act_t >= ln:
				act = ""
	if act in ["", "guard", "blocked", "parry", "dodge"] and not target.is_empty() and (act != "dodge" or act_t < 0.1):
		_face(target.p)
	v += _hv
	_hv = _hv.move_toward(Vector3.ZERO, maxf(2.0, _hv.length() * 9.0) * sd)
	if act == "" or act == "guard":
		pace = v.length() * (1.0 if v.dot(Vector3(sin(g.heading), 0, cos(g.heading))) >= -0.1 else -1.0)
		if v.length() > 0.3 and act == "":
			clip = "Fight_Walk" if pace > 0.0 else "Fight_Back"
	var before: Vector3 = g.hero.position
	var keep := inside(before)
	g.hero.velocity = (v if sd > 0.0 else Vector3.ZERO) + Vector3(0, -2.0, 0)
	g.hero.move_and_slide()
	_apart()
	if keep and (target.is_empty() or target.type != "dummy") and not foes.is_empty():
		hold_in(before)
	elif dummy_near() and act != "": # (on the platform nobody steps off it by a blow or a dodge)
		_on_deck(before)
	var moved := _flat(g.hero.position - before)
	if not g.hero.is_on_floor() and not _floor_under():
		g.on_ground = false
		g.vy = 0.0
	g.fall_top = g.hero.position.y
	g.go_dir = v.normalized() if v.length() > 0.2 else Vector3.ZERO
	g.go_speed = minf(v.length(), 5.0) if act == "" else 0.0
	g.walk_to = null
	g.follow = null
	g.sneaking = false
	g.vy = -2.0 if g.on_ground else g.vy
	if g.sound:
		if moved > 0.004 and act in ["", "guard"]:
			g.sound.walked(moved, pace, false)
		g.sound.around(g.zone, str(g.mood_now.time), str(g.mood_now.sky) in ["rain", "storm"], dt)
	if fig:
		for q in ["air", "hang", "shimmy", "wallrun", "crouch", "dash", "sit", "bank", "land", "down", "plunge", "rise"]:
			fig.set(q, 0.0)
		for q in ["climb", "vault", "slide", "roll", "rise_up"]:
			fig.set(q, -1.0)
		fig.fgt = clip
		fig.fgt_n = act_n
		fig.fgt_at = act_t
		fig.fgt_hit = hit
		fig.fgt_len = ln
		fig.fgt_pace = pace
		fig.fgt_tired = clampf((1.0 - breath / BREATH) * 0.9, 0.0, 0.8)
		fig.speed = absf(pace)
		if sd > 0.0:
			fig.turn_to(g.heading, dt, 5.0)
		fig.tick(sd, false, false)
	Bridge.pos = Vector2(g.hero.position.x / g.K, g.hero.position.z / g.KZ)
	return true


func _floor_under() -> bool:
	var p: Vector3 = g.hero.position
	return not g.hero.get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(p + Vector3(0, 0.3, 0), p - Vector3(0, 0.35, 0), 1)).is_empty()


## Nobody stands in anybody.
func _apart() -> void:
	for f in foes:
		if f.st in ["down", "getup"] or absf(f.p.y - g.hero.position.y) > 1.5:
			continue
		var to: Vector3 = g.hero.position - f.p
		to.y = 0.0
		if to.length() < 0.72 and to.length() > 0.001:
			g.hero.position += to.normalized() * (0.72 - to.length())


func inside(p: Vector3) -> bool:
	return area.has_point(Vector2(p.x, p.z)) and absf(p.y - floor_y) < 0.6


func _clamp(p: Vector3, rim := EDGE) -> Vector3:
	return Vector3(clampf(p.x, area.position.x + rim, area.end.x - rim), p.y, clampf(p.z, area.position.y + rim, area.end.y - rim))


## While they fight, the edge holds her (jumping off it is hers to do: Shift + Space).
func hold_in(before: Vector3) -> void:
	if (_on or act != "") and foes.any(func(f): return f.type != "dummy") and inside(before):
		var p := _clamp(g.hero.position, 0.32)
		if p != g.hero.position:
			g.hero.position = p


func _on_deck(before: Vector3) -> void:
	var r: Rect2 = Street.DECK.grow(-0.25)
	if r.has_point(Vector2(before.x, before.z)):
		g.hero.position.x = clampf(g.hero.position.x, r.position.x, r.end.x)
		g.hero.position.z = clampf(g.hero.position.z, r.position.y, r.end.y)


## Her blow lands – on whoever stands there.
func _lands(what: String) -> void:
	_note("contact")
	var h: Dictionary = HERS[what]
	var best := {}
	var near := 1.45 if what == "Fight_Kick" else 1.25
	for f in _targets():
		var to: Vector3 = f.p - g.hero.position
		to.y = 0.0
		if to.length() < near and _aim.dot(to.normalized()) > 0.6:
			near = to.length()
			best = f
	if best.is_empty():
		return
	var kick := what == "Fight_Kick"
	_teach("kick" if kick else "punch")
	var at: Vector3 = _touch(g.hero_fig, what, best.p.lerp(g.hero.position, 0.35) + Vector3(0, 1.0 if kick else 1.35, 0))
	if best.type == "dummy":
		best["rock"] = 1.0 if kick or what == "Fight_Upper" else 0.55
		_note("hit")
		view.spark(at, "hit")
		_bang("kick" if kick or what == "Fight_Upper" else "punch", float(h.stop) * 0.7, at)
		return
	if best.st == "threat": # (he did not see her come)
		_wake(best)
	var hurt: float = h.hurt * (1.3 if best.open and best.st != "hit" else 1.0)
	var shove: float = h.shove
	# (two punches get through, then his arms are up; only when he had left himself open does the whole row land. And reeling
	# from an uppercut or a kick he has them up again before the next blow: nobody is beaten without a pause)
	var spent: bool = best.st == "hit" and best.get("then", false) and best.t > 0.25
	var covered: bool = spent or best.st == "hit" and not best.open and best.row >= 2
	if best.st == "guard" and not kick or covered and not kick:
		best.blocks += 1
		best.blocked = 0.0
		best.v = _aim * 0.2 * 9.0
		_bounce = 0.22
		_chain = 0
		_hv = -_aim * 0.25 * 9.0
		_note("he_blocks")
		view.spark(at, "block")
		_bang("block", 0.03, at)
		if covered:
			best["then"] = false
			best.gap = _breather()
			best.armour = 1.4
			_begin(best, "guard", 1.1)
			best["kept"] = true
		elif best.blocks >= 2: # (now it is his turn: a moment more behind his arms, and he comes)
			best.gap = 0.0
			best.armour = 1.4
			best.len = minf(best.len, best.t + 0.6)
		return
	var guarded: bool = best.st == "guard" or covered and not spent
	if spent or best.armour > 0.0:
		hurt *= 0.5
	if guarded:
		hurt *= 0.45
		_note("guard_broken")
	best.hp -= hurt
	best.row += 1
	_note("hit")
	view.spark(at, "hit")
	if best.hp <= 0.0: # (the last one: the blow that ends it has a sound of its own)
		_bang("ko", float(h.stop), at)
		_finish(best)
		return
	_bang("kick" if kick or what == "Fight_Upper" else "punch", float(h.stop), at)
	if g.sound: g.sound.him("hurt", str(best.id), best.p + Vector3(0, 1.5, 0), 0.6 if kick or what == "Fight_Upper" else 0.3)
	if best.hp <= 1.6 and not best.asked:
		best.asked = true
		if _dice() < 0.45: # (he has had enough)
			_give_up(best)
			return
	# a blow he has begun: a kick of his goes on through her fists, the others are cut short unless they are about to land
	if best.st == "blow" and not kick and (BLOWS[best.blow].red or best.t > best.warn - 0.16):
		return
	if spent or best.armour > 0.0 and (not kick or best.st == "blow") and not best.open:
		return
	var from: String = best.st
	var wide: bool = best.open and from != "blow"
	best.hitk = "Fight_Hit_Body" if kick or (what == "Fight_Jab_R" and _rng.randf() < 0.4) else "Fight_Hit_Face"
	best.v = _aim * shove * 9.0
	if from == "edge": # (it is one blow he is open to there; it does not send him over)
		best.v = Vector3.ZERO
		best.edge_ok = 3.0
	_begin(best, "hit", (1.0 if guarded else float(h.reel)))
	best.open = guarded or wide
	if guarded: # (a broken guard is good for two more; one he was turned aside in, for a whole row)
		best.row = maxi(best.row, 2)
	if best.row >= 4 or what == "Fight_Upper" or kick:
		best["then"] = true # (after this he will not simply be hit again)


## Where the fist or the foot is just then (or about where it should be).
func _touch(fig: Figure, blow: String, about: Vector3) -> Vector3:
	if fig == null:
		return about
	var p := fig.tip(fig.blow_tip(blow))
	return p if p.distance_to(about) < 0.8 else about


func _bang(sound: String, stop: float, where := Vector3.INF) -> void: # ("where": what sounds from there)
	_stop = maxf(_stop, stop)
	if g.sound: g.sound.hit(sound, where)


# ---- them ----
func _begin(f: Dictionary, st: String, ln := 0.0) -> void:
	f.st = st
	f.t = 0.0
	f.len = ln
	f.n += 1
	f.landed = false
	if not st in ["hit"]:
		f.open = st in ["edge", "dazed", "parried"]
	if st in ["hit", "blow"]:
		f.blocks = 0


func level() -> float:
	return clampf(float(data.level), -1.0, 1.0)


func warn_time(red: bool) -> float:
	return clampf(0.64 - 0.08 * level(), 0.52, 0.70) if red else clampf(0.57 - 0.12 * level(), 0.45, 0.69)


func _gap() -> float:
	return clampf(1.6 - 0.5 * level(), 1.0, 2.2) * _rng.randf_range(0.7, 1.3)


## He has seen her.
func _wake(f: Dictionary) -> void:
	_begin(f, "alert", 0.9)
	f.gap = _gap() * 0.6
	if not _on:
		_on = true
		_away = 0.0
		hits_taken = 0
		_press = 0.0
		_kicks = 0.0
		breath = maxf(breath, BREATH * 0.75)
		_was_panel = g.story_panel.visible
		g.story_panel.visible = false
		_note("start")


func _over_view() -> void:
	if _was_panel and g.story_panel:
		g.story_panel.visible = true
	_was_panel = false


func _blow(f: Dictionary, what := "", warn := 0.0) -> void:
	if what == "":
		var sum := 0
		for k in f.k.blows: sum += int(f.k.blows[k])
		var roll := int((luck if luck >= 0.0 else _rng.randf()) * sum) % sum
		for k in f.k.blows:
			roll -= int(f.k.blows[k])
			if roll < 0:
				what = k
				break
	_begin(f, "blow")
	f.blow = what
	f.warn = warn if warn > 0.0 else warn_time(BLOWS[what].red)
	if f.armour > 0.0 or _press > 3.0 - 2.5 * minf(0.0, level()) and f.type != "dummy": # (his answer, or she only flails: fists do not stop it)
		f.armour = maxf(f.armour, f.warn + 0.1)
	_note("warn_red" if BLOWS[what].red else "warn_white")
	view.flash(f, BLOWS[what].red)
	if g.sound: g.sound.hit("red" if BLOWS[what].red else "white", f.p + Vector3(0, 1.4, 0))
	if f.type != "dummy" and BLOWS[what].red and _rng.randf() < 0.5:
		warns = 0.7


## His blow gets to where she is – or was.
func _his(f: Dictionary) -> void:
	var b: Dictionary = BLOWS[f.blow]
	var to: Vector3 = g.hero.position - f.p
	var far := _flat(to)
	var facing: float = Vector3(sin(f.face), 0, cos(f.face)).dot(Vector3(to.x, 0, to.z).normalized())
	_note("his")
	if g.sound:
		g.sound.hit("swing_big" if b.red else "swing", f.p + Vector3(0, 1.2, 0))
		if f.type != "dummy":
			g.sound.him("effort", str(f.id), f.p + Vector3(0, 1.5, 0), 0.85 if b.red else 0.4)
	var reach := 1.75 if f.type == "dummy" else 1.42
	if act == "down" or not _free_hero() or absf(to.y) > 0.55 or not g.on_ground:
		return
	if act == "dodge" and act_t < SAFE: # (also when it has carried her out of its way)
		if far < 3.2:
			_note("dodged")
			f.len += 0.3
			f.open = true
			_teach("dodge" if b.red else "")
		return
	if far > reach or facing < 0.35 or _safe > 0.0:
		return
	var at: Vector3 = _touch(g.people[f.id].fig if g.people.has(f.id) else null, f.blow, g.hero.position.lerp(f.p, 0.35) + Vector3(0, 0.9 if b.red else 1.35, 0))
	if (act == "guard" or act == "blocked") and not b.red:
		if guard_t <= PARRY and _parry_ok:
			_start("parry")
			_note("parry")
			view.spark(at, "parry")
			_bang("parry", 0.09, at)
			_teach("parry")
			if f.type == "dummy":
				f["rock"] = 1.0
			else:
				f.v = -Vector3(to.x, 0, to.z).normalized() * 0.5 * 9.0
				f.hitk = "Fight_Hit_Face"
				_begin(f, "parried", 1.25)
			return
		_start("blocked")
		_note("blocked")
		view.spark(at, "block")
		_bang("block", 0.03, at)
		if f.type == "dummy":
			return
		_hv = Vector3(to.x, 0, to.z).normalized() * 0.55 * 9.0
		_hurt(0.25)
		return
	if f.type == "dummy": # (it never hurts)
		_note("dummy_past")
		return
	_start("hit")
	_buf = {}
	_hit_kind = "Fight_Hit_Body" if b.red else "Fight_Hit_Face"
	_hv = Vector3(to.x, 0, to.z).normalized() * (1.1 if b.red else 0.6) * 9.0
	f.len = f.warn + 0.3 # (it got through: he is out of it sooner)
	f.armour = maxf(f.armour, 0.8)
	f["got"] = true
	_note("hurt")
	view.spark(at, "hurt")
	_bang("kick" if b.red else "punch", 0.07, at)
	if g.sound: g.sound.her("hurt", 0.9)
	_safe = 0.5
	hits_taken += 1
	_hurt(float(b.hurt) * float(f.k.hurt))


func _hurt(much: float) -> void:
	breath -= much
	_quiet = 0.0
	if breath <= 0.0:
		breath = 0.0
		_lost()


func _finish(f: Dictionary) -> void:
	_begin(f, "down", 1.3)
	f.v = Vector3.ZERO
	_lie(f)
	_stop = 0.12
	if g.sound:
		g.sound.hit("fall", f.p)
		g.sound.him("out", str(f.id), f.p + Vector3(0, 1, 0))
	view.unflash(f)
	_won("down")


## He has had enough: down he goes, gets up again and limps off.
func _give_up(f: Dictionary) -> void:
	_begin(f, "giveup", 1.25)
	f.v = Vector3.ZERO
	_lie(f)
	if g.sound:
		g.sound.hit("fall", f.p)
		g.sound.him("out", str(f.id), f.p + Vector3(0, 1, 0))
	view.unflash(f)
	_won("gone")


func _won(how: String) -> void:
	if not up().is_empty():
		return
	_on = false
	_falling = 0.0
	ended = how
	data.won += 1
	data.level = clampf(float(data.level) + (0.2 if hits_taken == 0 else (0.06 if hits_taken < 3 else 0.0)), -1.0, 1.0)
	g.bonds.touch()
	_note("won")
	_over_view()


## Where he comes to lie: all of him on the roof, and in nothing.
func _lie(f: Dictionary) -> void:
	var spot := _room(f.p, f.face)
	f.out = spot[0]
	f.lie = spot[1]


func _room(p: Vector3, face: float) -> Array:
	for back in [0.0, 0.5, 1.0, 1.6, 2.4, 3.2]:
		for way in ([0.0] if back == 0.0 else [PI, 2.3, -2.3, 1.57, -1.57, 0.8, -0.8, 0.0]):
			var mid := _clamp(p + Vector3(sin(face + way), 0, cos(face + way)) * back, 0.45)
			for turn in [0.0, 0.5, -0.5, 1.0, -1.0, 1.57, -1.57, 2.3, -2.3, 3.14]:
				var a: float = face + turn
				var d := Vector3(sin(a), 0, cos(a))
				var ok := true
				for s in [0.0, -1.05, 0.95, -0.55, 0.5]:
					var q: Vector3 = mid + d * s
					if _clamp(q, 0.15) != q or not clear(q, 0.3):
						ok = false
						break
				if ok:
					return [mid, a]
	return [_clamp(p, 0.95), face]


## Moves him, along whatever is in the way. [where he is then, how much of it was stopped by something solid (0 → 1)]
func _go(p: Vector3, by: Vector3) -> Array:
	if by.length() < 0.0001:
		return [p, 0.0]
	var space: PhysicsDirectSpaceState3D = g.hero.get_world_3d().direct_space_state
	var q := PhysicsShapeQueryParameters3D.new()
	var c := CylinderShape3D.new()
	c.radius = 0.36
	c.height = 1.3
	q.shape = c
	q.collision_mask = 1
	var stopped := 0.0
	for i in 2:
		q.transform.origin = p + Vector3(0, 0.95, 0)
		q.motion = by
		var got := space.cast_motion(q)
		var k: float = got[0] if got.size() > 0 else 1.0
		if k < 1.0 and k * by.length() < 0.004: # (he touches it already: off it, a hand's breadth)
			var on_it := space.get_rest_info(q)
			var off: Vector3 = on_it.get("normal", Vector3.ZERO)
			p += Vector3(off.x, 0, off.z) * 0.03
		p += by * maxf(0.0, k - 0.02 if k < 1.0 else 1.0)
		if k >= 1.0:
			break
		stopped = maxf(stopped, 1.0 - k)
		var side := by.cross(Vector3.UP).normalized() # (round it)
		q.transform.origin = p + Vector3(0, 0.95, 0) + by.normalized() * 0.05
		var info := space.get_rest_info(q)
		var n: Vector3 = info.get("normal", -by.normalized())
		n.y = 0.0
		by = by * (1.0 - k)
		by -= n * minf(0.0, by.dot(n.normalized() if n.length() > 0.01 else side))
		if n.length() < 0.01:
			break
	return [p, stopped]


## Every step of the game.
func tick(dt: float) -> void:
	clock += dt
	warns = maxf(0.0, warns - dt)
	view.tick(dt)
	_stop = maxf(0.0, _stop - dt)
	_practise()
	var sd := 0.0 if _stop > 0.0 else dt
	_safe = maxf(0.0, _safe - sd)
	_quiet += sd
	_press = maxf(0.0, _press - sd * 1.5)
	_kicks = maxf(0.0, _kicks - sd * 0.2)
	if _quiet > REST and act != "down":
		breath = minf(BREATH, breath + sd * (0.4 if _on else 0.8))
	if breath < BREATH * 0.55 and _on:
		_pant -= dt
		if _pant <= 0.0:
			_pant = 1.35
			if g.sound: g.sound.hit("breath")
	if act == "down":
		_falling += dt
		if _falling > 1.6 and _falling < 90.0:
			_falling = 100.0
			g.day._blink(_wake_up)
	if foes.is_empty():
		return
	var busy := ""
	for f in foes:
		if f.st in ["close", "blow"]:
			busy = f.id
	for f in foes:
		_foe(f, sd, busy)
	_leaving(dt)
	for i in range(foes.size() - 1, -1, -1):
		if foes[i].get("off", false):
			var id: String = foes[i].id
			foes.remove_at(i)
			g.last["people"] = (g.last.get("people", []) as Array).filter(func(q): return str(q.get("id", "")) != id)
			g._people_refresh()


## She goes off and leaves him to it: after a while he turns back to the one he came for.
func _leaving(dt: float) -> void:
	if not _on or act == "down":
		return
	var there := foes.any(func(f): return f.type != "dummy" and inside(g.hero.position) and _flat(g.hero.position - f.p) < NEAR + 3.0)
	_away = 0.0 if there else _away + dt
	if _away >= GONE:
		_on = false
		ended = "left"
		_note("left")
		for f in up():
			_begin(f, "back")
			f.hp = maxf(f.hp, float(f.k.hp) * 0.7)
			f.asked = false
			view.unflash(f)
		_over_view()


func _foe(f: Dictionary, dt: float, busy: String) -> void:
	if f.type == "dummy":
		_swing(f, dt)
		return
	f.t += dt
	f.armour = maxf(0.0, f.armour - dt)
	f.edge_ok = maxf(0.0, f.edge_ok - dt)
	f.slip_ok = maxf(0.0, f.slip_ok - dt)
	f.daze_ok = maxf(0.0, f.daze_ok - dt) # (once in a while: he is not kept against a wall until he drops)
	f.blocked += dt
	var hp: Vector3 = g.hero.position
	var to := Vector3(hp.x - f.p.x, 0, hp.z - f.p.z)
	var far := to.length()
	var dir := to / maxf(far, 0.001)
	var reach_her: bool = g.zone == "street" and inside(hp) and act != "down"
	var v := Vector3.ZERO
	var turn := 7.0
	var want: float = atan2(dir.x, dir.z)
	match str(f.st):
		"threat":
			want = atan2(f.to.x - f.p.x, f.to.z - f.p.z)
			if reach_her and far < NEAR and g.on_ground and not (g.courses and g.courses.running()) and not (g.dates and g.dates.st == "on" and g.dates._off() < 6.0) and not (still and not _on and f.t < 1e8):
				_wake(f)
		"back": # (to where he was)
			var home: Vector3 = f.home - f.p
			home.y = 0.0
			want = atan2(home.x, home.z)
			v = home.normalized() * minf(1.6, home.length() * 6.0)
			if reach_her and far < NEAR and g.on_ground:
				_wake(f)
			elif home.length() < 0.15 or f.t > 12.0:
				_begin(f, "threat")
		"alert":
			if f.t >= f.len:
				_begin(f, "circle")
		"circle":
			f.gap -= dt if reach_her and not _reading() and not g.story_input.has_focus() else 0.0
			var ring: float = f.k.ring
			if not reach_her: # (she is out of reach: he waits for her, not too near the edge)
				ring = 3.0
			var around: Vector3 = Vector3(dir.z, 0, -dir.x) * f.side
			v = around * 0.9 + dir * clampf((far - ring) * 2.2, -2.7, f.k.run)
			if v.length() > 0.2 and int(f.t * 10.0) % 17 == 16 and _rng.randf() < 0.12:
				f.side = -f.side
			if f.gap <= 0.0 and busy in ["", f.id] and not still:
				_begin(f, "close")
			elif still:
				v = Vector3.ZERO
		"close":
			v = dir * float(f.k.run) if far > 1.35 else Vector3.ZERO
			if far <= 1.4:
				_blow(f)
				f.again = _dice() < float(f.k.combo) + 0.45 * minf(0.0, level())
				f["third"] = f.again and _dice() < 0.45 + 0.3 * level()
			elif f.t > 2.6 or not reach_her:
				f.gap = _gap() * 0.5
				_begin(f, "circle")
		"blow":
			var b: Dictionary = BLOWS[f.blow]
			if f.t < f.warn - 0.16:
				turn = 6.0
				if far > 1.6: v = dir * 1.3
			elif f.t < f.warn: # (the step into it)
				turn = 1.5
				v = Vector3(sin(f.face), 0, cos(f.face)) * clampf((far - 0.95) / 0.16, 0.0, 6.0)
			elif not f.landed:
				f.landed = true
				f.len = f.warn + float(b.after)
				view.unflash(f)
				_his(f)
			else:
				turn = 0.6
				if f.again and f.t > f.warn + 0.12 and f.st == "blow" and act != "down" and far < 2.4 and reach_her:
					f.again = f.get("third", false)
					f["third"] = false
					_blow(f, "Fight_Straight" if f.blow != "Fight_Straight" else "Fight_Hook", 0.46)
				elif f.t >= f.len:
					f.gap = _gap() * (0.45 if f.get("got", false) else 1.0) # (one that got through: he presses on)
					f["got"] = false
					f.row = 0
					_begin(f, "circle")
		"guard":
			if f.t < (1.0 if f.get("kept", false) else 0.4) and reach_her and far < 3.0: # (behind it he gets out of her reach)
				v = -dir * (3.4 if f.get("kept", false) else 2.0)
			if f.t >= f.len:
				if not f.get("kept", false):
					f.gap = 0.0 if f.blocks >= 2 else _rng.randf_range(0.35, 0.9)
				f["kept"] = false
				f.armour = maxf(f.armour, 1.0)
				f.row = 0
				_begin(f, "circle")
		"slip": # (out of the way of a kick, and at her while she still stands on one leg)
			if f.t >= f.len:
				f.armour = maxf(f.armour, 1.0)
				f.gap = 0.0
				_begin(f, "circle")
		"hit", "parried", "dazed", "edge":
			turn = 2.0 if f.st == "hit" else 0.8
			if f.st == "edge":
				turn = 4.0
				want = f.face
				v = -f.out * (0.0 if f.t < 0.75 else 1.1) # (he finds his feet, and comes back in)
			if f.t >= f.len:
				f.row = 0
				if f.get("then", false):
					f["then"] = false
					f.armour = 0.9
					f.gap = _breather()
					_begin(f, "guard", 1.1)
					f["kept"] = true
				else:
					f.gap = minf(f.gap, 0.5)
					_begin(f, "circle")
		"down", "giveup":
			f.p = f.p.lerp(Vector3(f.out.x, f.p.y, f.out.z), minf(1.0, dt * 5.0))
			f.face += angle_difference(f.face, f.lie) * minf(1.0, dt * 6.0)
			want = f.face
			if f.st == "giveup" and f.t >= f.len + 0.7:
				_begin(f, "getup", 2.4)
			_unseen(f, dt)
		"getup":
			want = f.face
			if f.t >= f.len:
				_begin(f, "leave")
				# (as far from her as the roof lets him)
				var best := -1.0
				f.out = f.p
				for c in [Vector2(0, 0), Vector2(1, 0), Vector2(0, 1), Vector2(1, 1)]:
					var q := _clamp(Vector3(area.position.x + c.x * area.size.x, f.p.y, area.position.y + c.y * area.size.y), 0.8)
					if clear(q) and _flat(q - hp) > best and _flat(q - f.to) > 2.0 and _reaches(f.p, q):
						best = _flat(q - hp)
						f.out = q
		"leave":
			var off: Vector3 = f.out - f.p
			off.y = 0.0
			want = atan2(off.x, off.z)
			turn = 2.5
			v = off.normalized() * 0.95 if off.length() > 0.2 else Vector3.ZERO
			if off.length() <= 0.2:
				want = f.face
			_unseen(f, dt)
	f.round = maxf(0.0, f.round - dt)
	var goal: Variant = hp if f.st in ["circle", "close"] and reach_her else (f.home if f.st == "back" else (f.out if f.st == "leave" else null))
	if goal != null and dt > 0.0:
		if f.round <= 0.0:
			f.round = 0.15
			f["via"] = _via(f.p, goal, 1.0 if goal == hp else 0.1)
		if f.get("via") != null: # (something stands in his way: round it)
			var on := Vector3(f.via.x - f.p.x, 0, f.via.z - f.p.z).normalized()
			v = on * (0.95 if f.st == "leave" else (1.6 if f.st == "back" else float(f.k.run)))
			if goal != hp:
				want = atan2(on.x, on.z)
	f.face += clampf(angle_difference(f.face, want), -turn * dt, turn * dt)
	f.pace = v.length() * (1.0 if v.dot(Vector3(sin(f.face), 0, cos(f.face))) >= -0.05 else -1.0)
	if dt <= 0.0 or f.st in ["down", "giveup", "getup"]:
		return
	# nobody walks into the others, nor into the one who cowers there
	for o in foes:
		if o.id != f.id and o.type != "dummy" and _flat(o.p - f.p) < 1.1:
			v += Vector3(f.p.x - o.p.x, 0, f.p.z - o.p.z).normalized() * 1.5
	if not f.st in ["threat", "back"] and _flat(f.to - f.p) < (1.1 if f.get("via") == null else 0.6) and _flat(f.to - f.p) > 0.01:
		v += Vector3(f.p.x - f.to.x, 0, f.p.z - f.to.z).normalized() * 1.6
	if far < 0.75 and far > 0.01 and not f.st in ["blow", "leave", "back"] and reach_her:
		v -= dir * 1.5
	var push: Vector3 = f.v
	f.v = push.move_toward(Vector3.ZERO, maxf(1.5, push.length() * 9.0) * dt)
	var got := _go(f.p, (v + push) * dt)
	if goal != null and f.get("via") != null and push.length() < 0.5 and _flat(got[0] - f.p) < v.length() * dt * 0.3: # (caught at a corner: along it)
		for a: float in [0.5, -0.5, 1.0, -1.0, 1.5, -1.5]:
			var other := _go(f.p, (v * dt).rotated(Vector3.UP, a))
			if _flat(other[0] - f.p) > v.length() * dt * 0.6:
				got = other
				break
	var p: Vector3 = got[0]
	if f.st == "hit" and push.length() > 2.4 and float(got[1]) > 0.4 and f.daze_ok <= 0.0:
		f.daze_ok = 6.0
		_note("dazed")
		f.v = Vector3.ZERO
		_begin(f, "dazed", 1.3)
		_bang("block", 0.05, f.p + Vector3(0, 1, 0))
	var kept := _clamp(p, 0.12 if f.st == "edge" else EDGE)
	if kept != p:
		var out := Vector3(p.x - kept.x, 0, p.z - kept.z).normalized()
		if f.st == "hit" and push.dot(out) > 2.0 and f.edge_ok <= 0.0:
			f.v = Vector3.ZERO
			if _wall(kept, out) and f.daze_ok > 0.0:
				pass
			elif _wall(kept, out):
				f.daze_ok = 6.0
				_note("dazed")
				_begin(f, "dazed", 1.3)
				_bang("block", 0.05)
			else:
				_note("edge")
				_begin(f, "edge", 1.35)
				f.edge_ok = 6.0
				f.out = out
				f.face = atan2(-out.x, -out.z)
				kept = _clamp(p, 0.12)
	f.p = Vector3(kept.x, floor_y, kept.z)


## Where one can stand up there, in small cells: the way round what is on the roof.
func _lay_net(who: Vector3) -> void:
	_net = AStarGrid2D.new()
	_net.region = Rect2i(0, 0, int(area.size.x / CELL) + 1, int(area.size.y / CELL) + 1)
	_net.cell_size = Vector2.ONE * CELL
	_net.offset = area.position
	_net.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_ONLY_IF_NO_OBSTACLES
	_net.update()
	for i in _net.region.size.x:
		for j in _net.region.size.y:
			var q := _net.get_point_position(Vector2i(i, j))
			var at := Vector3(q.x, floor_y, q.y)
			_net.set_point_solid(Vector2i(i, j), _clamp(at) != at or not clear(at, 0.38))
			if _flat(at - who) < 1.0: # (past the one who cowers there only when there is no other way)
				_net.set_point_weight_scale(Vector2i(i, j), 5.0)


func _cell(p: Vector3) -> Vector2i:
	var c := Vector2i(((Vector2(p.x, p.z) - area.position) / CELL).round())
	var near: Array = []
	for i in range(-3, 4):
		for j in range(-3, 4):
			var q := c + Vector2i(i, j)
			if _net.is_in_boundsv(q) and not _net.is_point_solid(q):
				near.append([_net.get_point_position(q).distance_to(Vector2(p.x, p.z)), q])
	near.sort_custom(func(m, n): return m[0] < n[0])
	for q in near.slice(0, 12): # (not one on the other side of a block's corner)
		var at := _net.get_point_position(q[1])
		if q[0] < 0.05 or _open_way(p, Vector3(at.x, p.y, at.y)):
			return q[1]
	return near[0][1] if not near.is_empty() else Vector2i(-1, -1)


func _open_way(p: Vector3, to: Vector3) -> bool:
	return float(_go(p, Vector3(to.x - p.x, 0, to.z - p.z))[1]) < 0.02


func _reaches(p: Vector3, to: Vector3) -> bool:
	var a := _cell(p)
	var b := _cell(to)
	return a.x >= 0 and b.x >= 0 and not _net.get_id_path(a, b).is_empty()


## The next point on his way there when something stands between (null: nothing does). short: so near is near enough.
func _via(p: Vector3, to: Vector3, short := 1.0) -> Variant:
	var on := Vector3(to.x - p.x, 0, to.z - p.z)
	if on.length() < short + 0.3 or _open_way(p, p + on.normalized() * (on.length() - short)):
		return null
	var a := _cell(p)
	var b := _cell(to)
	if a.x < 0 or b.x < 0:
		return null
	var ids := _net.get_id_path(a, b, true)
	var best: Variant = null
	for i in range(0, ids.size()):
		var c := _net.get_point_position(ids[i])
		var at := Vector3(c.x, p.y, c.y)
		if i > 1 and not _open_way(p, at):
			break
		if _flat(at - p) > 0.15:
			best = at
	return best


## A higher house right beside the roof: he is thrown against that, not over the edge.
func _wall(p: Vector3, out: Vector3) -> bool:
	return not g.hero.get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(p + Vector3(0, 1.1, 0), p + Vector3(0, 1.1, 0) + out * 1.3, 1)).is_empty()


## He who lies there or limps away is gone once nobody has looked for a while.
func _unseen(f: Dictionary, dt: float) -> void:
	var c: Camera3D = g.cam
	var at: Vector3 = f.p + Vector3(0, 0.8, 0)
	var seen: bool = c.is_position_in_frustum(at) and c.global_position.distance_to(at) < 45.0
	f.seen = 0.0 if seen else f.seen + dt
	if f.t > (6.0 if f.st == "leave" else 14.0) and (f.seen > 1.5 or _flat(g.hero.position - f.p) > 40.0):
		f["off"] = true


## His body, every picture (main.gd: instead of the walking everyone else does).
func show(id: String, a: Dictionary, dt: float) -> void:
	var nm := (a.node as Node3D).get_node_or_null("Name") as Label3D
	if nm: nm.visible = false
	for f in foes:
		if f.id != id:
			continue
		var node := a.node as Node3D
		node.position = f.p if node.position.distance_to(f.p) > 1.5 else node.position.lerp(f.p, minf(1.0, dt * 22.0))
		a.t = f.p
		a.face = f.face
		var fig := a.fig as Figure
		if fig == null:
			return
		var sd := 0.0 if _stop > 0.0 else dt
		var clip := "Fight_Idle"
		var ln := 0.0
		match str(f.st):
			"threat": clip = "Fight_Threat"
			"back": clip = "Fight_Walk"
			"alert": clip = "Fight_Alert"; ln = 3.0
			"circle", "close":
				if absf(f.pace) > 0.25: clip = "Fight_Walk" if f.pace > 0.0 else "Fight_Back"
			"blow": clip = f.blow; ln = f.warn + 0.5
			"slip": clip = "Fight_Back"
			"guard":
				clip = "Fight_Block"
				if f.blocked < 0.3: ln = 0.3
			"hit", "parried": clip = f.hitk; ln = f.len
			"dazed": clip = "Fight_Dazed"
			"edge": clip = "Fight_Balance"; ln = f.len
			"down", "giveup": clip = "Fight_Down"; ln = 1.3
			"getup": clip = "Fight_GetUp"; ln = f.len
			"leave": clip = "Fight_Limp" if f.pace > 0.1 else "Fight_Hit_Body"; ln = 1e6 if f.pace <= 0.1 else 0.0
		fig.fgt = clip
		fig.fgt_n = f.n
		fig.fgt_at = f.t if not (clip == "Fight_Block" and ln > 0.0) else f.blocked
		fig.fgt_hit = f.warn
		fig.fgt_len = ln
		fig.fgt_pace = f.pace
		fig.fgt_tired = clampf(1.0 - f.hp / float(f.k.hp), 0.0, 1.0) * 0.75 if not f.st in ["down", "giveup"] else 0.0
		fig.speed = absf(f.pace)
		fig.rotation.y += angle_difference(fig.rotation.y, f.face) * minf(1.0, dt * 14.0)
		fig.turn = 0.0
		fig.tick(sd, false, false)
		return


# ---- she loses ----
func _lost() -> void:
	_start("down")
	_falling = 0.0
	_buf = {}
	_hold_t = -1.0
	_holds = false
	var spot := _room(g.hero.position, g.heading)
	_hv = Vector3(spot[0].x - g.hero.position.x, 0, spot[0].z - g.hero.position.z) * 9.0
	g.heading = spot[1]
	_note("lost")
	if g.sound:
		g.sound.hit("ko")
		g.sound.hit("fall")
		g.sound.her("hurt")
	for f in foes:
		if f.type != "dummy":
			_begin(f, "alert", 99.0) # (he stands over her)


static func takes(money: int) -> int:
	return clampi(mini(money, clampi(int(round(money * float(LOST[0]) / 10.0)) * 10, int(LOST[1]), int(LOST[2]))), 0, money)


## In the dark: they are gone, with what she had on her. She comes round where she fell.
func _wake_up() -> void:
	_on = false
	if up().is_empty() or g.rescues.cur.is_empty(): # (called off meanwhile: she only gets up)
		act = ""
		if g.hero_fig: g.hero_fig.fgt = ""
		breath = BREATH
		g.down_t = g.DOWN_RISE
		return
	ended = "lost"
	act = ""
	breath = BREATH * 0.6
	_quiet = 0.0
	data.lost += 1
	data.level = clampf(float(data.level) - 0.4, -1.0, 1.0)
	var took := takes(g.work.money)
	g.work.money -= took
	g.work._save()
	var what: String = MEN[body][0]
	clear_all()
	if g.hero_fig: g.hero_fig.fgt = ""
	g.down_t = g.DOWN_RISE + 0.9
	g.go_speed = 0.0
	g.go_dir = Vector3.ZERO
	g.rescues.beaten(what, took)
	g.bonds.touch()


# ---- the dummy on the roof of her home ----
func _dummy() -> void:
	dummy = Node3D.new()
	dummy.name = "Dummy"
	var base := Kit.new()
	var wood := Color("8a5f3a")
	base.box(Vector3(0, 0.05, 0), Vector3(0.95, 0.1, 0.16), wood)
	base.box(Vector3(0, 0.05, 0), Vector3(0.16, 0.1, 0.95), wood)
	base.cyl(Vector3(0, 0.5, 0), 0.07, 0.9, wood.darkened(0.15))
	base.commit(dummy)
	var top := Node3D.new()
	top.name = "Top"
	dummy.add_child(top)
	var k := Kit.new()
	var straw := Color("d9b978")
	k.cyl(Vector3(0, 1.12, 0), 0.23, 0.74, straw, false, Basis(), 12, 0.92)
	k.cyl(Vector3(0, 1.64, 0), 0.15, 0.27, straw.lightened(0.12), false, Basis(), 12, 0.85)
	k.cyl(Vector3(0, 1.475, 0), 0.09, 0.1, straw.darkened(0.2))
	for y in [0.86, 1.12, 1.38]:
		k.cyl(Vector3(0, y, 0), 0.24, 0.045, Color("7a4a2a"), false, Basis(), 12)
	k.cyl(Vector3(0, 1.72, 0), 0.158, 0.06, Color("c0392b"), false, Basis(), 12) # (a red headband)
	k.box(Vector3(0, 1.2, 0.225), Vector3(0.17, 0.17, 0.02), Color("c0392b"), 0.0, false) # (where to aim)
	k.commit(top)
	_arms = {"top": top}
	for q in [["high", 1.40, Color("f4f1ea")], ["low", 0.46, Color("d8382c")]]:
		var arm := Node3D.new()
		arm.position.y = q[1]
		top.add_child(arm)
		var ak := Kit.new()
		ak.cyl(Vector3(0, 0, 0.52), 0.05, 0.9, wood, false, Basis(Vector3.RIGHT, PI / 2), 8)
		ak.cyl(Vector3(0, 0, 0.93), 0.09, 0.26, q[2], false, Basis(Vector3.RIGHT, PI / 2), 10) # (its end wrapped: white above, red below)
		ak.commit(arm)
		_arms[q[0]] = arm
	dummy.position = Vector3(Street.DUMMY.x, Street.DECK_Y, Street.DUMMY.z)
	g.town.add_child(dummy)
	foes = foes.filter(func(f): return f.type != "dummy")
	lesson = -1
	for i in range(g.spots.size() - 1, -1, -1):
		if str(g.spots[i].get("id", "")) == "home.dummy":
			g.spots.remove_at(i)


## Beside the dummy: it takes part, and the first time it teaches the buttons, one after another.
func _practise() -> void:
	if dummy == null or not is_instance_valid(dummy):
		return
	var there: bool = dummy_near() and not _on and _free_hero() and not (g.dates and g.dates.st == "on")
	var has := foes.any(func(f): return f.type == "dummy")
	if there and not has:
		var f := _add("dummy", dummy.position, dummy.position + Vector3(0, 0, 1))
		f.id = "dummy"
		f.st = "wait"
		f.gap = 2.0
		f["rock"] = 0.0
		if not bool(data.taught):
			lesson = 0
			_did = 0
			_idle = 0.0
	elif has and not there and (act == "" or not dummy_near()):
		foes = foes.filter(func(f): return f.type != "dummy")
		view.unflash({"id": "dummy"})
		if lesson >= 0: # (she has seen enough of it)
			lesson = -1
			if not dummy_near():
				data.taught = true
				g.bonds.touch()


const LESSONS := ["Left click: punch. Click again as it lands – three make a row.", "Hold the left button: a strong kick. It pushes, and breaks a guard.",
	"White flash: hold the right button to guard. Press it just as the blow lands, and you turn it aside.", "Red flash: no guard helps. Space with W A S D dodges.", "That is all there is to it."]


func teaching() -> String:
	return LESSONS[lesson] if lesson >= 0 and foes.any(func(f): return f.type == "dummy") else ""


func _teach(what: String) -> void:
	if lesson < 0 or what == "":
		return
	if lesson == 0 and what == "punch" or lesson == 1 and what == "kick" or lesson == 2 and what == "parry" or lesson == 3 and what == "dodge":
		_did += 1
	if _did >= [3, 1, 1, 1, 9][lesson]:
		_did = 0
		_idle = 0.0
		lesson += 1
		if g.sound: g.sound._play("finish", 0.16, 1.25, 0.0)
		for f in foes:
			f.gap = 1.6


func _swing(f: Dictionary, dt: float) -> void:
	f.t += dt
	f.p = dummy.position
	f["rock"] = move_toward(float(f.get("rock", 0.0)), 0.0, dt * 1.6)
	var top: Node3D = _arms.top
	var to: Vector3 = g.hero.position - f.p
	if f.st == "wait" or f.t < f.warn - 0.12:
		f.face += clampf(angle_difference(f.face, atan2(to.x, to.z)), -2.2 * dt, 2.2 * dt)
	top.rotation = Vector3(-0.22 * float(f.rock) * cos(clock * 17.0), f.face, 0.05 * float(f.rock) * sin(clock * 21.0))
	for k in ["high", "low"]:
		var arm: Node3D = _arms[k]
		var rest := 1.9 if k == "high" else -1.9
		var a := rest
		if f.st == "blow" and f.blow == k:
			if f.t < f.warn - 0.12:
				a = lerpf(rest, rest * 1.42, smoothstep(0.0, 0.3, f.t))
			else:
				a = lerpf(rest * 1.42, -rest * 0.35, clampf((f.t - f.warn + 0.12) / 0.16, 0.0, 1.0))
				if f.t > f.warn + 0.3:
					a = lerpf(-rest * 0.35, rest, smoothstep(0.0, 0.4, f.t - f.warn - 0.3))
		arm.rotation.y = a
	if lesson == 4:
		_idle += dt
		if _idle > 3.0:
			lesson = -1
			data.taught = true
			g.bonds.touch()
	match str(f.st):
		"wait":
			f.gap -= dt if not still else 0.0
			if f.gap <= 0.0 and act in ["", "guard"] and lesson in [-1, 2, 3]:
				_blow(f, "high" if lesson == 2 else ("low" if lesson == 3 else ("high" if _rng.randf() < 0.55 else "low")), 0.75 if lesson >= 0 else 0.0)
		"blow":
			if f.t >= f.warn and not f.landed:
				f.landed = true
				view.unflash(f)
				_his(f)
			elif f.t >= f.warn + 0.75:
				_begin(f, "wait")
				f.gap = 1.3 if lesson >= 0 else _rng.randf_range(2.2, 3.6)


# ---- the camera ----
## How much further back it stands, so that both are in the picture (it never turns by itself). Close together, it comes
## in a little from where it stands on the roofs.
func cam_out(dt: float) -> float:
	var want := 0.0
	if engaged() or (_on and act == "down"):
		var far := 0.0
		for f in foes:
			if not f.st in ["down", "leave", "giveup", "getup"] and _flat(f.p - g.hero.position) < NEAR + 1.0:
				far = maxf(far, _flat(f.p - g.hero.position))
		want = clampf((far - 2.4) * 0.6, -0.8, 2.4)
	_cam = lerpf(_cam, want, minf(1.0, dt * 1.8))
	return _cam


func cam_look(dt: float) -> Vector3:
	var want := Vector3.ZERO
	var t := _targets() if engaged() else []
	if not t.is_empty():
		for f in t:
			want += (f.p - g.hero.position) / t.size()
		want.y = 0.0
		want = want.limit_length(3.0) * 0.32
	_look = _look.lerp(want, minf(1.0, dt * 2.5))
	return _look


# ---- trying it out, and tests ----
## --fight=start|train|edge|win|lose|red|white|guard|threat|far[,roof] (pictures)
func demo(how: String) -> void:
	var a := how.split(",")
	if a[0] in ["train", "teach"]:
		data.taught = a[0] == "train"
		g.hero.position = dummy.position + Vector3(-1.15, 0.05, 0.25)
		g.heading = PI / 2.0
		if a.size() > 1: # (…,2: that lesson)
			get_tree().create_timer(0.3).timeout.connect(func():
				lesson = int(a[1])
				foes[0].gap = 0.6)
		return
	if a.size() < 2 or a[1] == "":
		a = PackedStringArray([a[0], "sushi"])
	g.day.phase = "night" if not g.day.frozen else g.day.phase
	if not g.rescues.spawn("threatened", a[1], true) or foes.is_empty():
		return
	var f: Dictionary = foes[0]
	var c := area.get_center()
	if a[0] == "far":
		g.hero.position = Vector3(c.x, floor_y + 0.05, c.y) + (Vector3(c.x, floor_y, c.y) - f.p).normalized() * 3.2
		still = true
		return
	still = true
	f.p = Vector3(c.x + 0.6, floor_y, c.y - 0.2)
	g.hero.position = f.p + Vector3(0, 0.05, 1.25)
	g.heading = PI
	_wake(f)
	_begin(f, "circle")
	get_tree().create_timer(0.7).timeout.connect(_pose.bind(a[0], f))


func _pose(what: String, f: Dictionary) -> void:
	match what:
		"white": _blow(f, "Fight_Hook", 60.0)
		"straight": _blow(f, "Fight_Straight", 60.0)
		"red": _blow(f, "Fight_Kick", 60.0)
		"edge":
			_begin(f, "edge", 60.0)
			f.p.x = area.position.x + 0.12
			f.out = Vector3(-1, 0, 0)
			f.face = PI / 2.0
			g.hero.position = f.p + Vector3(1.3, 0.05, 0.2)
		"win": _finish(f)
		"dazed": _begin(f, "dazed", 60.0)
		"hit": _strike("Fight_Jab_R")
		"kick": _strike("Fight_Kick")
		"upper": _strike("Fight_Upper")
		"tired":
			breath = 0.7
			_quiet = -99.0
		"lose": _hurt(9.0)


func state() -> Dictionary:
	var out: Array = []
	for f in foes:
		out.append({"id": f.id, "st": f.st, "hp": snappedf(minf(f.hp, 99.0), 0.01), "x": snappedf(f.p.x, 0.01), "y": snappedf(f.p.y, 0.01), "z": snappedf(f.p.z, 0.01)})
	return {"foes": out, "on": _on, "near": engaged() if g.hero else false, "act": act, "breath": snappedf(breath, 0.01), "ended": ended, "body": body, "data": data, "log": log, "lesson": lesson, "teach": teaching(),
		"area": [area.position.x, area.position.y, area.end.x, area.end.y], "hits": hits_taken}


## (tests, through the browser's side: {luck, still, level} set · win: "down" / "gone" · lose · leave)
func dbg(d: Dictionary) -> void:
	if d.has("luck"): luck = float(d.luck)
	if d.has("still"): still = bool(d.still)
	if d.has("level"): data.level = float(d.level)
	if d.has("win"):
		for f in up():
			_wake(f)
			if d.has("hits"): hits_taken = int(d.hits)
			if str(d.win) == "gone": _give_up(f)
			else: _finish(f)
	if d.has("lose"): _hurt(99.0)
	if d.has("leave") and _on: _away = GONE
