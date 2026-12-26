class_name Place extends Node2D
## A place one can be in – the street, the bar – as art/*.py drew it: its picture, its things in the order of where they stand, its light.

const VIEWS := {"down": 0, "up": 1, "right": 2, "left": 3}

var id := ""
var city: City
var mats := {}
var _day: Sprite2D
var stage := Node2D.new()       # what is drawn in the order of where it stands
static var people: Dictionary = {}     # (what art/people.py says of the sheet of people)


func _init(which: String) -> void:
	id = which
	city = City.new("city" if which == "street" else which)
	if city.d.has("people"):
		people = city.d.people
	var pre := "res://data/" + ("" if which == "street" else which + "_")
	var pic := "res://data/world" if which == "street" else "res://data/" + which
	var air := Color(0.40, 0.44, 0.68) if which == "street" else Color(0.56, 0.49, 0.60)
	var men := Color(0.58, 0.60, 0.79)
	var her := Color(0.80, 0.80, 0.93)
	if city.d.has("air"): # (a room says itself how bright it is)
		air = Color(city.d.air[0], city.d.air[1], city.d.air[2])
		men = air.lerp(Color.WHITE, 0.2)
		her = air.lerp(Color.WHITE, 0.4)
	for k in {"world": 2.0, "street": 1.0, "roof": 0.0, "her": 0.0, "men": 1.0, "up": 0.0}:
		for g in [false, true]:
			var m := ShaderMaterial.new()
			m.shader = preload("res://lit.gdshader")
			m.set_shader_parameter("light_map", load(pre + "light.png"))
			m.set_shader_parameter("roofs", load(pre + "roofs.png"))
			m.set_shader_parameter("size", Vector2(city.w, city.h))
			m.set_shader_parameter("sinks", {"world": 2.0, "street": 1.0, "men": 1.0}.get(k, 0.0))
			m.set_shader_parameter("glows", 1.0 if g else 0.0)
			# (people are a little brighter than the night round them; "up": a man on a roof)
			m.set_shader_parameter("air", {"her": her, "men": men, "up": Color(0.74, 0.74, 0.88)}.get(k, air))
			mats[k + ("*" if g else "")] = m
	for q in [[pic + ".png", "world"], [pic + "_glow.png", "world*"]]:
		var s := Sprite2D.new()
		s.texture = load(q[0])
		s.centered = false
		s.material = mats[q[1]]
		add_child(s)
	if ResourceLoader.exists(pre + "day.png"): # (what is seen through the windows by day)
		_day = Sprite2D.new()
		_day.texture = load(pre + "day.png")
		_day.centered = false
		add_child(_day)
	stage.y_sort_enabled = true
	add_child(stage)
	for q in city.d.props:
		thing(q, load(pre + "props.png"), load(pre + "props_glow.png"))


func thing(q: Array, pic: Texture2D, glow: Texture2D) -> Node2D:
	var a: Array = city.d.atlas[q[0]]
	var n := Node2D.new()
	n.position = Vector2(q[1], q[2])
	var kind := "roof" if q[3] > 44 else "street"
	for g in ["", "*"]:
		var s := Sprite2D.new()
		s.texture = pic if g == "" else glow
		s.region_enabled = true
		s.region_rect = Rect2(a[0], a[1], a[2], a[3])
		s.centered = false
		s.position = Vector2(0, -q[3] - a[3])
		s.material = mats[kind + g]
		n.add_child(s)
	stage.add_child(n)
	n.set_meta("what", [q[0], q[1]])
	return n


## The thing of that kind that stands at x.
func standing(kind: String, x: float) -> Node2D:
	for n in stage.get_children():
		if n.has_meta("what") and n.get_meta("what")[0] == kind and absf(float(n.get_meta("what")[1]) - x) < 1.0:
			return n
	return null


## Another of its pictures (they are all of one size).
func turn_to(n: Node2D, to: String) -> void:
	var a: Array = city.d.atlas[to]
	for s in n.get_children():
		if s is Sprite2D:
			(s as Sprite2D).region_rect = Rect2(a[0], a[1], a[2], a[3])


## The hatch in a roof: open or shut.
func swap_trap(x: float, open: bool) -> void:
	swap("trap" if open else "trap_open", x, "trap_open" if open else "trap")


## Another picture for a thing that stands at x (a machine that begins to run); its size stays.
func swap(kind: String, x: float, to: String) -> void:
	for n in stage.get_children():
		if n.has_meta("what") and n.get_meta("what")[1] == x and str(n.get_meta("what")[0]).trim_suffix("1") == kind:
			n.set_meta("what", [to, x])
			var a: Array = city.d.atlas[to]
			for s in n.get_children():
				(s as Sprite2D).region_rect = Rect2(a[0], a[1], a[2], a[3])


func light(night: float, below: float) -> void:
	if _day:
		_day.modulate.a = 1.0 - night
	for k in mats:
		mats[k].set_shader_parameter("night", 1.0 if city.indoors else night)
		mats[k].set_shader_parameter("below", below)


static func person(who: String) -> Sprite2D:
	var s := Sprite2D.new()
	s.texture = preload("res://data/people.png")
	s.region_enabled = true
	s.centered = false
	s.offset = Vector2(-people.w / 2, -people.feet)
	s.set_meta("who", people.who[who])
	return s


static func pose(s: Sprite2D, view: String, move: String, i: int) -> void:
	var who: Dictionary = s.get_meta("who")
	var m: Array = who.moves[move]
	s.region_rect = Rect2((m[0] + i % int(m[1])) * people.w, (who.row + VIEWS[view]) * people.h, people.w, people.h)


static func shade() -> Sprite2D:
	var im := Image.create(18, 6, false, Image.FORMAT_RGBA8)
	for j in 6:
		for i in 18:
			if pow((i - 8.5) / 9.0, 2.0) + pow((j - 2.5) / 3.0, 2.0) < 1.0:
				im.set_pixel(i, j, Color(0.04, 0.03, 0.10, 0.42))
	var s := Sprite2D.new()
	s.texture = ImageTexture.create_from_image(im)
	return s
