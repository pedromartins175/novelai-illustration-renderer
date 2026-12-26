extends Node2D
## Lantern Street 2D: puts up the street that art/city.py drew, lets her walk in it, follows her with the picture, day and night,
## the few words on the screen, the menu. Arguments after "--": --shot=FILE [--at=x,y,z] [--night] [--wait=s] [--menu] · --bot (test/bot.gd) · --play=FOLDER (test/play.gd)

const VERSION := "0.1.1"
const STEP := 1.0 / 120.0
const VIEWS := {"down": 0, "up": 1, "right": 2, "left": 3}

var city := City.new()
var hero: Hero
var mats := {}                  # one material for each kind of thing (what sinks into the dark below, what shines)
var night := 0.0
var want_night := false
var below := 0.0
var cam := Vector2.ZERO
var zoom := 4.0
var _left := 0.0
var _jump := false
var stage: Node2D               # what is drawn in the order of where it stands
var her: Node2D
var her_pic: Sprite2D
var shadow: Sprite2D
var camera: Camera2D
var folk: Array = []
var sound: Sound
var ui: Ui
var args := {}
var shot := ""
var _t := 0.0
var _robot: RefCounted          # (tests: it must be held, or it is gone at its first await)


func _ready() -> void:
	for a in OS.get_cmdline_user_args():
		var p := a.trim_prefix("--").split("=", true, 1)
		args[p[0]] = p[1] if p.size() > 1 else ""
	if args.has("bot"):
		(load("res://test/bot.gd") as GDScript).new().play(self, city)
		return
	RenderingServer.set_default_clear_color(Color("12142a"))
	get_window().min_size = Vector2i(960, 540)
	for k in {"world": 2.0, "street": 1.0, "roof": 0.0}:
		for g in [false, true]:
			var m := ShaderMaterial.new()
			m.shader = preload("res://lit.gdshader")
			m.set_shader_parameter("light_map", preload("res://data/light.png"))
			m.set_shader_parameter("roofs", preload("res://data/roofs.png"))
			m.set_shader_parameter("size", Vector2(city.w, city.h))
			m.set_shader_parameter("sinks", {"world": 2.0, "street": 1.0, "roof": 0.0}[k])
			m.set_shader_parameter("glows", 1.0 if g else 0.0)
			mats[k + ("*" if g else "")] = m
	var hers: ShaderMaterial = mats.roof.duplicate() # (she is a little brighter than the night round her)
	hers.set_shader_parameter("air", Color(0.80, 0.80, 0.93))
	mats["her"] = hers
	var men: ShaderMaterial = mats.street.duplicate()
	men.set_shader_parameter("air", Color(0.52, 0.55, 0.76))
	mats["men"] = men
	for q in [[preload("res://data/world.png"), "world"], [preload("res://data/world_glow.png"), "world*"]]:
		var s := Sprite2D.new()
		s.texture = q[0]
		s.centered = false
		s.material = mats[q[1]]
		add_child(s)
	stage = Node2D.new()
	stage.y_sort_enabled = true
	add_child(stage)
	for q in city.d.props:
		_thing(q)
	for f in city.d.folk:
		_man(f)
	hero = Hero.new(city, Vector2(city.d.start[0], city.d.start[1]))
	her = Node2D.new()
	stage.add_child(her)
	shadow = _shadow()
	her.add_child(shadow)
	her_pic = _person_pic("her")
	her_pic.material = mats.her
	her.add_child(her_pic)
	camera = Camera2D.new()
	add_child(camera)
	sound = Sound.new()
	add_child(sound)
	ui = Ui.new()
	ui.g = self
	add_child(ui)
	hero.stepped.connect(func(f: String, hard: float): sound.play("step_" + f, -15.0 + 7.0 * hard))
	hero.did.connect(_did)
	if args.has("at"):
		var p: PackedStringArray = args.at.split(",")
		hero.put(float(p[0]), float(p[1]), float(p[2]) if p.size() > 2 else 0.0)
	if args.has("night"):
		want_night = true
		night = 1.0
	if args.has("menu"):
		ui.open_menu()
	shot = args.get("shot", "")
	if shot != "":
		ui.quiet()
	if args.has("play"):
		_robot = (load("res://test/play.gd") as GDScript).new()
		_robot.play(self, args.play)
	below = 1.0 if hero.z > 44.0 else 0.0
	_follow(100.0)
	_draw_all()


func _thing(q: Array) -> void:
	var a: Array = city.d.atlas[q[0]]
	var n := Node2D.new()
	n.position = Vector2(q[1], q[2])
	var kind := "roof" if q[3] > 44 else "street"
	for g in ["", "*"]:
		var s := Sprite2D.new()
		s.texture = preload("res://data/props.png") if g == "" else preload("res://data/props_glow.png")
		s.region_enabled = true
		s.region_rect = Rect2(a[0], a[1], a[2], a[3])
		s.centered = false
		s.position = Vector2(0, -q[3] - a[3])
		s.material = mats[kind + g]
		n.add_child(s)
	stage.add_child(n)


func _person_pic(who: String) -> Sprite2D:
	var p: Dictionary = city.d.people
	var s := Sprite2D.new()
	s.texture = preload("res://data/people.png")
	s.region_enabled = true
	s.centered = false
	s.offset = Vector2(-14, -35)
	s.set_meta("who", p.who[who])
	return s


func _pose(s: Sprite2D, view: String, move: String, i: int) -> void:
	var p: Dictionary = city.d.people
	var who: Dictionary = s.get_meta("who")
	var m: Array = who.moves[move]
	s.region_rect = Rect2((m[0] + i % int(m[1])) * p.w, (who.row + VIEWS[view]) * p.h, p.w, p.h)


func _shadow() -> Sprite2D:
	var im := Image.create(18, 6, false, Image.FORMAT_RGBA8)
	for j in 6:
		for i in 18:
			if pow((i - 8.5) / 9.0, 2.0) + pow((j - 2.5) / 3.0, 2.0) < 1.0:
				im.set_pixel(i, j, Color(0.04, 0.03, 0.10, 0.42))
	var s := Sprite2D.new()
	s.texture = ImageTexture.create_from_image(im)
	return s


func _man(f: Array) -> void:
	var n := Node2D.new()
	n.position = Vector2(f[1], f[2])
	n.add_child(_shadow())
	var s := _person_pic(f[0])
	s.material = mats.men
	n.add_child(s)
	stage.add_child(n)
	folk.append({"id": f[0], "n": n, "pic": s, "x": float(f[1]), "y": float(f[2]), "view": f[3], "own": f[3], "t": randf() * 3.0})
	city.add([f[1] - 6.0, f[1] + 6.0, f[2] - 3.0, f[2] + 2.0, 0.0, 400.0, "pave"]) # (nobody is climbed on)


func _did(what: String) -> void:
	match what:
		"jump":
			sound.play("jump", -14.0)
		"land":
			sound.play("land", -13.0)
			_dust(5)
		"land_hard":
			sound.play("land_hard", -9.0)
			_dust(12)
		"grab":
			sound.play("grab", -10.0)
		"climb":
			sound.play("climb", -13.0)
		"edge":
			ui.tell_once("edge", "Walking, you stop at an edge.  Run or jump to go over it.")


func _dust(n: int) -> void:
	for i in n:
		var p := Polygon2D.new()
		p.polygon = PackedVector2Array([Vector2.ZERO, Vector2(2, 0), Vector2(2, 2), Vector2(0, 2)])
		p.color = Color(0.86, 0.84, 0.82, 0.65).lerp(Color(0.42, 0.45, 0.68, 0.6), night)
		var a := randf() * TAU
		p.position = Vector2(roundf(hero.x), roundf(hero.y - hero.z)) + Vector2(cos(a) * 5.0, sin(a) * 2.0)
		p.z_index = 1
		add_child(p)
		var t := create_tween().set_parallel()
		t.tween_property(p, "position", p.position + Vector2(cos(a) * randf_range(6, 14), sin(a) * 4.0 - randf_range(1, 5)), 0.35).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_QUAD)
		t.tween_property(p, "color:a", 0.0, 0.35)
		t.chain().tween_callback(p.queue_free)


func _unhandled_input(e: InputEvent) -> void:
	if not e is InputEventKey or not e.pressed or e.echo or hero == null:
		return
	match e.physical_keycode:
		KEY_SPACE:
			_jump = true
		KEY_N:
			turn_day()
		KEY_E:
			_use()
		KEY_F11:
			full_screen()
		KEY_ESCAPE:
			ui.open_menu()


func turn_day() -> void:
	want_night = not want_night
	ui.seen("night")


func full_screen() -> void:
	var w := get_window()
	w.mode = Window.MODE_WINDOWED if w.mode == Window.MODE_FULLSCREEN else Window.MODE_FULLSCREEN


## What E would do where she stands ("" nothing). The bar and the talk come with the next version.
func at_hand() -> String:
	if hero.z > 2.0:
		return ""
	for f in folk:
		if Vector2(f.x - hero.x, f.y - hero.y).length() < 30.0:
			return f.id
	if absf(hero.x - city.d.door[0]) < 18.0 and hero.y < city.front + 14.0:
		return "bar"
	return ""


func _use() -> void:
	match at_hand():
		"bar":
			ui.tell("Blue Hour Bar opens in the next version.")
		"marcus", "hugo":
			ui.tell("Talking to people comes with the next version.")


func _process(dt: float) -> void:
	if hero == null:
		return
	_t += dt
	dt = minf(dt, 0.1)
	var dir := Vector2.ZERO
	if not ui.open:
		dir.x = _key(KEY_D, KEY_RIGHT) - _key(KEY_A, KEY_LEFT)
		dir.y = _key(KEY_S, KEY_DOWN) - _key(KEY_W, KEY_UP)
		if dir != Vector2.ZERO:
			ui.seen("walk")
		_left += dt
		while _left >= STEP:
			_left -= STEP
			hero.step(STEP, dir, Input.is_physical_key_pressed(KEY_SHIFT), _jump, Input.is_physical_key_pressed(KEY_SPACE))
			_jump = false
	_jump = false
	night = move_toward(night, 1.0 if want_night else 0.0, dt / 1.6)
	below = move_toward(below, 1.0 if hero.z > 44.0 and hero.state != "ladder" else 0.0, dt / 0.45)
	_people(dt)
	_follow(dt)
	_draw_all()
	sound.mood(night, clampf(hero.z / 110.0, 0.0, 1.0), dt)
	_hints()
	if shot != "" and _t > float(args.get("wait", "0.6")):
		var f := shot
		shot = ""
		await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png(f)
		print("shot ", f)
		get_tree().quit()


func _key(a: Key, b: Key) -> float:
	return 1.0 if Input.is_physical_key_pressed(a) or Input.is_physical_key_pressed(b) else 0.0


func _hints() -> void:
	ui.prompt("E" if at_hand() != "" and not ui.open else "", Vector2(hero.x, hero.y - 42.0))
	for l in city.d.ladders:
		if hero.state == "ground" and hero.z < 2.0 and absf(hero.x - l[0]) < 26.0 and hero.y < city.front + 24.0:
			ui.tell_once("ladder", "Walk up against a yellow ladder to climb it.")
	if hero.state == "ground" and hero.z > 44.0:
		var h := city.house_at(hero.x)
		ui.tell_once("roof", "Hold Shift, run at the gap and press Space.  Keep going forward to catch the edge.")
		if not h.is_empty():
			ui.place(h.n)
	elif hero.z < 5.0:
		ui.place("")


func _people(dt: float) -> void:
	for f in folk:
		f.t += dt
		var to := Vector2(hero.x - f.x, hero.y - f.y)
		var near := to.length() < 46.0 and hero.z < 20.0
		if near:
			f.view = ("right" if to.x > 0.0 else "left") if absf(to.x) > absf(to.y) * 0.9 else ("down" if to.y > 0.0 else "up")
		else:
			f.view = f.own
		_pose(f.pic, f.view, "idle", 1 if fmod(f.t, 2.1) > 1.3 else 0)


func _follow(dt: float) -> void:
	var win := Vector2(get_viewport().get_visible_rect().size)
	zoom = maxf(1.0, roundf(win.y / 270.0))
	var half := win / zoom / 2.0
	var ahead := Vector2(hero.v.x * 0.32, hero.v.y * 0.12)
	var to := Vector2(hero.x, hero.y - hero.z - 26.0) + ahead
	cam.x = lerpf(cam.x, to.x, 1.0 - exp(-dt * 5.0))
	cam.y = lerpf(cam.y, to.y, 1.0 - exp(-dt * (4.0 if hero.state != "air" else 2.6)))
	if absf(cam.y - to.y) > half.y * 0.62: # (a long fall: she never leaves the picture)
		cam.y = to.y + signf(cam.y - to.y) * half.y * 0.62
	cam.x = clampf(cam.x, half.x, city.w - half.x) if city.w > half.x * 2.0 else city.w / 2.0
	cam.y = clampf(cam.y, half.y, city.h - half.y) if city.h > half.y * 2.0 else city.h / 2.0
	camera.zoom = Vector2(zoom, zoom)
	camera.position = (cam * zoom).round() / zoom


func _draw_all() -> void:
	for k in mats:
		mats[k].set_shader_parameter("night", night)
		mats[k].set_shader_parameter("below", below)
	her.position = Vector2(roundf(hero.x * zoom) / zoom, hero.order())
	var up := roundf((hero.y - hero.z - her.position.y) * zoom) / zoom
	her_pic.position = Vector2(0, up)
	_pose(her_pic, hero.face, hero.pose, hero.frame)
	var b: Variant = city.under(hero.x, hero.y, hero.z + Hero.LOW)
	var ground: float = b[City.Z1] if b != null else 0.0
	shadow.position = Vector2(0, roundf(hero.y - ground - her.position.y) + 0.0)
	shadow.visible = hero.state != "ladder" and hero.state != "pull"
	shadow.scale = Vector2.ONE * (1.0 - 0.45 * clampf((hero.z - ground) / 90.0, 0.0, 1.0))


func start_again() -> void:
	hero.put(city.d.start[0], city.d.start[1])
	hero.face = "down"
	_follow(100.0)
