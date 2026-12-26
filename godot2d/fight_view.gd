class_name FightView extends Node2D
## What is seen and heard of a fight (fight.gd): the men, the flash that warns of a blow, sparks, the picture that shakes.

const WORDS := {                # what they look like, for the story
	"common1": "a bald man in his fifties with a thick dark moustache and a brown jacket", "common2": "a bald man in his fifties with a grey moustache and a grey-blue jacket",
	"fast1": "a wiry man in his fifties in a dark red tracksuit, with a white headband", "fast2": "a wiry man in his fifties in a green tracksuit, with a yellow headband",
	"heavy1": "a huge man in his fifties in a dark suit, his head shaven, with a goatee", "heavy2": "a huge man in his fifties in a tan coat, his head shaven, with a reddish goatee"}
const LESSONS := ["Left click: punch. Three in a row, and the third is the hard one.", "Right click: kick. It pushes him back, and it breaks a guard.",
	"White flash: punch just before the blow lands, and you knock it aside.", "Red flash: a punch is no use. Dodge – Space, with a direction.", "That is all of it. He goes on for as long as you like."]

var g: Node
var f: Fight
var shake := 0.0
var _nodes := {}                # Foe -> {n, pic, shadow}
var _sparks: Array = []         # [kind, at, t, long, data]
var _t := 0.0


func _ready() -> void:
	z_index = 20


func watch(fight: Fight) -> void:
	f = fight
	f.fx.connect(_fx)


func clear() -> void:
	for q in _nodes.values():
		q.n.queue_free()
	_nodes.clear()


func _node(o: Fight.Foe) -> Dictionary:
	if _nodes.has(o):
		return _nodes[o]
	var n := Node2D.new()
	var sh := Place.shade()
	n.add_child(sh)
	var pic: Sprite2D
	if o.kind == "dummy":
		pic = Sprite2D.new()
		pic.texture = preload("res://data/props.png")
		pic.region_enabled = true
		pic.centered = false
		pic.material = g.street.mats.roof
	else:
		pic = Place.person(o.id)
		pic.material = g.street.mats.up
	n.add_child(pic)
	g.street.stage.add_child(n)
	_nodes[o] = {"n": n, "pic": pic, "shadow": sh, "fade": 1.0}
	return _nodes[o]


func _pose_of(o: Fight.Foe) -> Array:
	match o.st:
		"stand": return ["idle", 1 if fmod(_t + o.x, 2.1) > 1.3 else 0]
		"face": return ["f_guard" if not f.asked else "idle", 0]
		"hold": return ["f_warns", 0]
		"come", "in", "fetch":
			if o.get_meta("steps", 0.0) != o.steps:
				return ["walk", int(o.steps / 8.0) % 6]
			return ["f_guard2" if fmod(_t + o.x, 0.7) > 0.4 else "f_guard", 0]
		"warn": return ["f_" + Fight.BLOWS[o.blow].pose[0], 0]
		"strike": return ["f_charge2" if o.blow == "charge" and int(o.steps / 15.0) % 2 else "f_" + str(Fight.BLOWS[o.blow].pose[1]), 0]
		"after": return ["f_" + str(Fight.BLOWS.get(o.blow, Fight.BLOWS.hook).pose[1]) if o.t < 0.12 and o.blow != "charge" else "f_guard2", 0]
		"guard": return ["f_block", 0]
		"reel": return ["f_hit", 0]
		"open": return ["f_open", 0]
		"balance": return ["f_balance", 0]
		"down": return ["f_hit" if o.t < 0.16 else "f_down", 0]
		"off": return ["f_open", 0] if o.t < 0.7 else ["walk", int(o.steps / 8.0) % 6]
	return ["idle", 0]


func live(dt: float) -> void:
	_t += dt
	shake = maxf(0.0, shake - dt * 14.0)
	for o in f.foes:
		var q := _node(o)
		q.n.position = Vector2(roundf(o.x * 4.0) / 4.0, o.y)
		if o.kind == "dummy":
			var a: Array = g.street.city.d.atlas["dummy_w" if o.st == "warn" else "dummy_s" if o.st == "strike" else "dummy"]
			q.pic.region_rect = Rect2(a[0], a[1], a[2], a[3])
			var left: bool = f.hero.x < o.x
			q.pic.flip_h = not left
			q.pic.position = Vector2(-a[2] / 2.0 + (sin(o.t * 40.0) * 2.0 if o.slide_t > 0.0 else 0.0), -o.z - a[3] + 2.0)
		else:
			q.pic.position = Vector2(0, -o.z)
			var p := _pose_of(o)
			Place.pose(q.pic, o.view, p[0], p[1])
			o.set_meta("steps", o.steps)
			if o.st == "gone":
				q.fade = maxf(0.0, q.fade - dt * 3.0)
		q.shadow.position = Vector2(0, -o.z)
		q.shadow.visible = not o.st in ["down", "gone"]
		q.pic.modulate = Color(3.0, 3.0, 3.0, q.fade) if o.flash > 0.0 else Color(1, 1, 1, q.fade)
	for s in _sparks:
		s[2] += dt
	_sparks = _sparks.filter(func(s): return s[2] < s[3])
	queue_redraw()


## Where his fist or his foot is, in the picture.
func _tip(o: Fight.Foe) -> Vector2:
	if o.kind == "dummy":
		return Vector2(o.x + (-17.0 if f.hero.x < o.x else 17.0), o.y - o.z - 24.0)
	var tips: Array = Place.people.tips[o.id]["f_" + str(Fight.BLOWS[o.blow].pose[0])]
	var p: Array = tips[Place.VIEWS[o.view]]
	return Vector2(o.x + p[0], o.y - o.z + p[1])


func _star(at: Vector2, r: float, n: int, thin: float, c: Color, turn := 0.0) -> void:
	var pts := PackedVector2Array()
	for i in n * 2:
		pts.append(at + Vector2.from_angle(turn + PI * i / n) * (r if i % 2 == 0 else r * thin))
	draw_colored_polygon(pts, c)


func _draw() -> void:
	if f == null:
		return
	for o in f.foes:
		if o.st == "warn":
			var red: bool = Fight.BLOWS[o.blow].red
			var k := clampf(o.t / o.warn, 0.0, 1.0)
			var at := _tip(o)
			var c := Color("ff3b30") if red else Color("ffffff")
			var last: bool = o.warn - o.t <= Fight.PARRY
			_star(at, 4.0 + 5.0 * k, 4, 0.3, Color(c, 0.55), _t * 5.0)
			_star(at, 2.5 + 3.5 * k, 4, 0.35, c.lerp(Color.WHITE, 0.5 if red else 1.0), _t * 5.0)
			if red: # (a ring as well: not the colour alone)
				draw_arc(at, 8.0 + 3.0 * sin(_t * 22.0), 0.0, TAU, 20, c, 1.5)
			elif last: # (now)
				_star(at, 15.0, 4, 0.16, Color(1, 1, 1, 0.95), 0.0)
				draw_arc(at, 11.0, 0.0, TAU, 20, Color("9fd8ff"), 1.5)
		elif o.st in ["open", "balance"] and o.kind != "dummy":
			for i in 3:
				var a := _t * 5.0 + TAU * i / 3.0
				_star(Vector2(o.x + cos(a) * 9.0, o.y - o.z - 34.0 + sin(a) * 3.0), 2.6, 5, 0.45, Color("ffe07a"), a)
	for s in _sparks:
		var k: float = s[2] / s[3]
		var at: Vector2 = s[1]
		match s[0]:
			"punch", "kick":
				var r := (15.0 if s[4].get("big", false) or s[0] == "kick" else 10.0) * (0.6 + 0.6 * k)
				_star(at, r, 6, 0.42, Color(1.0, 0.72, 0.25, 1.0 - k), s[4].turn)
				_star(at, r * 0.62, 6, 0.42, Color(1, 1, 0.9, 1.0 - k), s[4].turn)
			"parry":
				draw_arc(at, 6.0 + 26.0 * k, 0.0, TAU, 28, Color(0.62, 0.86, 1.0, 1.0 - k), 3.0 * (1.0 - k) + 0.5)
				_star(at, 20.0 * (1.0 - k * 0.6), 4, 0.14, Color(1, 1, 1, 1.0 - k), 0.4)
			"block":
				for i in 5:
					var a: float = s[4].turn + TAU * i / 5.0
					draw_line(at + Vector2.from_angle(a) * (4.0 + 6.0 * k), at + Vector2.from_angle(a) * (7.0 + 8.0 * k), Color(0.8, 0.86, 1.0, 1.0 - k), 1.5)
			"hurt":
				_star(at, 14.0 * (0.7 + 0.5 * k), 7, 0.5, Color(1.0, 0.35, 0.3, 0.9 - 0.9 * k), s[4].turn)
			"wall":
				for i in 6:
					var a := PI + PI * i / 5.0
					draw_rect(Rect2(at + Vector2.from_angle(a) * 16.0 * k - Vector2.ONE, Vector2(2, 2)), Color(0.85, 0.82, 0.8, 1.0 - k))
			"seen":
				var y := at.y - 4.0 * sin(k * PI)
				draw_rect(Rect2(at.x - 2.0, y - 9.0, 4.0, 9.0), Color(0.08, 0.06, 0.14, 1.0))
				draw_rect(Rect2(at.x - 1.0, y - 8.0, 2.0, 5.0), Color("ff5a48"))
				draw_rect(Rect2(at.x - 1.0, y - 2.0, 2.0, 2.0), Color("ff5a48"))


func _fx(kind: String, at: Vector2, d: Dictionary) -> void:
	d["turn"] = randf() * TAU
	var s: Sound = g.sound
	match kind:
		"swing": s.play("hit_swing_big" if d.big else "hit_swing", -13.0)
		"blow": s.play("hit_swing_big" if d.big else "hit_swing", -11.0)
		"punch":
			s.play("hit_punch", -4.0 if d.get("big", false) else -7.0)
			shake = maxf(shake, 2.6 if d.get("big", false) else 1.2)
			if randf() < 0.5 and d.foe.kind != "dummy":
				s.play("man_hurt", -13.0)
		"kick":
			s.play("hit_kick", -4.0)
			shake = maxf(shake, 3.0)
			if d.foe.kind != "dummy":
				s.play("man_hurt", -12.0)
		"block": s.play("hit_block", -8.0)
		"parry":
			s.play("hit_parry", -4.0)
			shake = maxf(shake, 2.4)
		"dodge", "missed": s.play("hit_dodge", -12.0)
		"hurt":
			s.play("hit_kick" if d.big else "hit_punch", -4.0)
			shake = maxf(shake, 4.5 if d.big else 3.0)
		"warn":
			s.play("warn_red" if d.red else "warn_white", -9.0)
			if randf() < 0.4 and d.foe.kind != "dummy":
				s.play("man_effort", -14.0)
		"wall": s.play("hit_fall", -8.0)
		"edge": s.play("step_roof", -8.0)
		"out", "last":
			s.play("hit_ko" if kind == "last" else "hit_fall", -5.0)
			s.play("man_out", -11.0)
			shake = 4.0
		"caught": s.play("man_effort", -10.0)
		"learned": s.play("bell", -14.0)
	if kind in ["punch", "kick", "parry", "block", "hurt", "wall", "seen"]:
		_sparks.append([kind, at, 0.0, {"parry": 0.32, "seen": 0.9, "wall": 0.4}.get(kind, 0.2), d])


static func count(n: int) -> String:
	return ["no man", "a man", "two men", "three men"][mini(n, 3)]


## Who they were and how it ended for each, in words.
static func looks(foes: Array) -> String:
	return "; ".join(PackedStringArray(foes.map(func(o): return WORDS[o.id])))


static func ends(foes: Array) -> String:
	if foes.any(func(o): return o.way == "talked"):
		return ""
	var down := foes.filter(func(o): return o.way == "down").size()
	var gone := foes.size() - down
	if foes.size() == 1:
		return "He lies knocked out on the roof." if down else "He has had enough, and has made off over the roofs."
	if gone == 0:
		return "They lie knocked out on the roof."
	if down == 0:
		return "They have had enough, and have made off over the roofs."
	return "%s of them knocked out on the roof; the %s made off." % ["One lies" if down == 1 else "Two lie", "other has" if gone == 1 else "others have"]
