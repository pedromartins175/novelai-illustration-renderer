extends Node2D
## Lantern Street 2D: the places (place.gd), her in them, the picture that follows her, day and night, what E does, and the talk with the
## story (story.gd). Arguments after "--": --shot=FILE [--at=x,y,z] [--in=bar] [--night] [--call=kind,house] [--text=WHO|words] [--wait=s] [--menu]
## · --bot (test/bot.gd) · --play=FOLDER (test/play.gd) · --test (test/turn.js plays: "dbg" in what the page sends)

const STEP := 1.0 / 120.0

var street: Place
var bar: Place
var here: Place
var hero: Hero
var men := {}
var story: Story
var rescue: Rescue
var night := 0.0
var night_on := false
var day := 1
var below := 0.0
var cam := Vector2.ZERO
var zoom := 4.0
var partner := ""               # whom she is talking with
var talked := {}                # with whom she has talked in this story
var told_in := "street"         # where the story last heard her to be
var _left := 0.0
var _jump := false
var _sure := 0.0                # N once more, while someone calls: go to bed all the same
var _going := false
var _shut := -9.0               # when the box was closed: an E pressed twice in a hurry is not the next talk
var _last_talk := 0.0
var her: Node2D
var her_pic: Sprite2D
var shadow: Sprite2D
var camera: Camera2D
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
	RenderingServer.set_default_clear_color(Color("0b0c1c"))
	get_window().min_size = Vector2i(960, 540)
	street = Place.new("street")
	bar = Place.new("bar")
	if args.has("bot"):
		rescue = Rescue.new()
		rescue.g = self
		(load("res://test/bot.gd") as GDScript).new().play(self, street.city)
		return
	add_child(street)
	here = street
	story = Story.new()
	story.clock = func() -> String: return "It is the %s of day %d; the sky is clear." % ["night" if night_on else "afternoon", day]
	add_child(story)
	hero = Hero.new(street.city, Vector2(street.city.d.start[0], street.city.d.start[1]))
	her = Node2D.new()
	street.stage.add_child(her)
	shadow = Place.shade()
	her.add_child(shadow)
	her_pic = Place.person("her")
	her_pic.material = street.mats.her
	her.add_child(her_pic)
	camera = Camera2D.new()
	add_child(camera)
	sound = Sound.new()
	add_child(sound)
	ui = Ui.new()
	ui.g = self
	add_child(ui)
	rescue = Rescue.new()
	rescue.g = self
	add_child(rescue)
	for who in Man.WHO:
		men[who] = Man.new(who)
	var q: Array = bar.city.d.marcus
	men.marcus.put(bar, q[0], q[1], 0.0, "down", "idle", "who stands behind the counter of his bar")
	men.marcus.reach = 58.0 # (over the counter)
	_hugo_home()
	hero.stepped.connect(func(f: String, hard: float): sound.play("step_" + f, -15.0 + 7.0 * hard))
	hero.did.connect(_did)
	story.fresh.connect(func(t: String): ui.box.read(t, partner))
	story.trouble.connect(func(t: String): ui.box.note(t))
	story.picture.connect(func(): ui.tell("NovelAI has drawn the scene (Tab).", 3.0))
	story.other_story.connect(func():
		talked.clear()
		partner = ""
		rescue.nights.clear()
		ui.box.close())
	_hour()
	_try_out()


## (pictures and tests)
func _try_out() -> void:
	if args.has("in"):
		_go(bar)
	if args.has("night"):
		night_on = true
		night = 1.0
		men.hugo.away()
	if args.has("call"):
		var c: PackedStringArray = args.call.split(",")
		rescue.spawn(c[0], c[1] if c.size() > 1 else "")
		if args.has("beside"):
			hero.put(rescue.cur.x + 20.0, rescue.cur.y, rescue.cur.z)
	if args.has("at"):
		var p: PackedStringArray = args.at.split(",")
		hero.put(float(p[0]), float(p[1]), float(p[2]) if p.size() > 2 else 0.0)
	if args.has("face"):
		hero.face = args.face
	if args.has("menu"):
		ui.open_menu()
	shot = args.get("shot", "")
	if shot != "":
		ui.quiet()
	if args.has("text"):
		partner = args.text.get_slice("|", 0)
		ui.box.read(args.text.get_slice("|", 1).replace("\\n", "\n"), partner)
	if args.has("play"):
		_robot = (load("res://test/play.gd") as GDScript).new()
		_robot.play(self, args.play)
	if args.has("test"):
		_robot = (load("res://test/told.gd") as GDScript).new()
		_robot.start(self)
	below = 1.0 if hero.z > 44.0 else 0.0
	_follow(100.0)
	_draw_all()
	_hour()


func _hour() -> void:
	ui.hour("Day %d  ·  %s" % [day, "night" if night_on else "afternoon"])


func _hugo_home() -> void:
	var q: Array = street.city.d.taxi
	men.hugo.put(street, q[0], q[1], 0.0, "down", "idle", "who waits by his parked taxi on Lantern Street")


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
	if hero == null or _going:
		return
	if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT and not ui.typing():
		ui.box.next()
		return
	if not e is InputEventKey or not e.pressed or e.echo or ui.typing():
		return
	match e.physical_keycode:
		KEY_SPACE:
			_jump = true
		KEY_N:
			turn_day()
		KEY_E:
			_use()
		KEY_T:
			ui.box.start_typing(partner if partner != "" else at_hand() if Man.WHO.has(at_hand()) else "")
		KEY_ENTER, KEY_KP_ENTER:
			ui.box.next()
		KEY_F11:
			full_screen()
		KEY_ESCAPE:
			ui.open_menu()


## The afternoon goes on until she lets the night begin; the night, until she goes to sleep.
func turn_day() -> void:
	if night_on and rescue.calling() and _sure <= 0.0:
		_sure = 5.0
		ui.tell("Someone is still calling for help. N once more: go to sleep all the same.", 5.0)
		return
	_sure = 0.0
	if night_on:
		rescue.dawn()
		night_on = false
		day += 1
		_hugo_home()
		ui.tell("Day %d." % day, 3.0)
	else:
		night_on = true
		men.hugo.away()
		rescue.dusk()
		ui.tell("Night falls.", 3.0)
	_leave_talk()
	_hour()


func full_screen() -> void:
	var w := get_window()
	w.mode = Window.MODE_WINDOWED if w.mode == Window.MODE_FULLSCREEN else Window.MODE_FULLSCREEN


## What E would do where she stands ("" nothing).
func at_hand() -> String:
	if rescue.thing_near():
		return "thing"
	for id in men:
		if men[id].near(hero):
			return id
	if here == street and hero.z < 2.0 and absf(hero.x - street.city.d.door[0]) < 18.0 and hero.y < street.city.front + 14.0:
		return "bar"
	return ""


func _label_at(id: String) -> String:
	match id:
		"": return ""
		"thing": return "E  pick up the %s" % rescue.cur.thing.n
		"bar": return "E  go in"
	if id == "hugo" and rescue.calling() and not (rescue.cur.kind == "lost" and rescue.cur.thing.told and not rescue.cur.thing.got):
		return "E  give him the %s" % rescue.cur.thing.n if rescue.cur.kind == "lost" and rescue.cur.thing.got else "E  go to him"
	return "E  talk to %s" % Man.WHO[id].short


func _use() -> void:
	if ui.box.next():
		return
	if ui.box.visible and not story.waiting: # (read to the end: one E too many only closes it, and does not become a scene)
		ui.box.close()
		_shut = Story.now()
		return
	if Story.now() - _shut < 0.5:
		return
	var id := at_hand()
	match id:
		"":
			pass
		"thing":
			rescue.take()
		"bar":
			sound.play("door", -10.0)
			_into(bar)
		_:
			_talk(id)


## Up to a man, or on with the talk: a fact for the story, which writes what is said.
func _talk(id: String) -> void:
	var no := story.not_yet()
	if no != "":
		ui.tell(no + "  Then E again.", 2.5)
		return
	if id == "hugo" and rescue.calling():
		partner = id
		if rescue.act():
			if story.waiting:
				ui.box.wait_for(id)
			_last_talk = Story.now()
			told_in = here.id
			return
	var m: Man = men[id]
	var on := partner == id
	partner = id
	var first := "" if talked.has(id) else " The two have not talked before; how they take to each other is for the story to say."
	if story.turn("do", "Talk to %s." % m.n, ("go on talking with %s, %s" if on else "walk up to %s, %s, and start talking with him") % [m.n, m.where], ("%s is %s.%s %s%s" % [m.n, Man.WHO[id].is, first, story.facts.get(id, ""), _came()]).strip_edges()):
		talked[id] = true
		told_in = here.id
		_last_talk = Story.now()
		ui.box.wait_for(id)


## What she has written herself. False: not now (her line stays).
func say(kind: String, t: String) -> bool:
	var no := story.not_yet()
	if no != "":
		ui.tell(no + "  Then Enter again.", 2.5)
		return false
	var near := at_hand()
	if partner == "" and Man.WHO.has(near):
		partner = near
		talked[near] = true
	if kind == "do" and here.id != told_in and here == bar and not "blue hour" in t.to_lower(): # (a line of her own goes as it is: the place with it, once)
		t = "%s (in Blue Hour Bar)" % t.trim_suffix(".")
	if not story.turn(kind, t):
		return false
	told_in = here.id
	_last_talk = Story.now()
	ui.box.wait_for(partner)
	return true


## What the story does not know yet: that she has gone in, or out again. (Going in is never sent by itself: it would make up what she came for.)
func _came() -> String:
	if here.id == told_in:
		return ""
	return " She has just come into Blue Hour Bar, and this is what for." if here == bar else " She has left Blue Hour Bar."


func _leave_talk() -> void:
	if partner != "":
		story.know(partner, story.facts.get(partner, ""))
	partner = ""


func _into(p: Place) -> void:
	_going = true
	ui.dark(func():
		_go(p)
		_going = false)


func _go(p: Place) -> void:
	_leave_talk()
	if not story.waiting:
		ui.box.close()
	remove_child(here)
	here.stage.remove_child(her)
	var out := here == bar and p == street
	here = p
	add_child(p)
	move_child(p, 0)
	p.stage.add_child(her)
	her_pic.material = p.mats.her
	hero.city = p.city
	if out:
		hero.put(street.city.d.door[0], street.city.front + 9.0)
		hero.face = "down"
	else:
		hero.put(p.city.d.start[0], p.city.d.start[1])
		hero.face = "up"
	_follow(100.0)
	_draw_all()


func _process(dt: float) -> void:
	if hero == null or ui == null:
		return
	_t += dt
	dt = minf(dt, 0.1)
	var dir := Vector2.ZERO
	_sure = maxf(0.0, _sure - dt)
	if not ui.typing() and not _going:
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
	night = move_toward(night, 1.0 if night_on else 0.0, dt / 1.6)
	below = move_toward(below, 1.0 if hero.z > 44.0 and hero.state != "ladder" else 0.0, dt / 0.45)
	for id in men:
		men[id].live(dt, hero)
	rescue.tick(dt)
	_talk_over()
	_follow(dt)
	_draw_all()
	sound.mood(night, clampf(hero.z / 110.0, 0.0, 1.0), dt, here == bar)
	_hints()
	if here == bar and not _going and dir.y > 0.0 and hero.y > bar.city.bounds.end.y - 1.0 and absf(hero.x - bar.city.d.way_out[0]) < 16.0:
		sound.play("door", -10.0)
		_into(street)
	if shot != "" and _t > float(args.get("wait", "0.6")):
		var f := shot
		shot = ""
		await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png(f)
		print("shot ", f)
		get_tree().quit()


func _key(a: Key, b: Key) -> float:
	return 1.0 if Input.is_physical_key_pressed(a) or Input.is_physical_key_pressed(b) else 0.0


## The talk is over when she has walked away from him, or nothing was said for a while.
func _talk_over() -> void:
	if partner == "" or story.waiting:
		return
	var far: float = men[partner].far(hero)
	if far > 100.0 and (ui.box.done() or far > 220.0) or far > 60.0 and Story.now() - _last_talk > 90.0 and ui.box.done():
		_leave_talk()
		if not ui.box.typing:
			ui.box.close()


func _hints() -> void:
	var id := at_hand()
	ui.prompt(_label_at(id) if not ui.typing() and not ui.box.visible and not story.waiting else "", Vector2(hero.x, hero.y - hero.z - 42.0))
	ui.mark(rescue.mark() if here == street else null)
	for l in here.city.d.ladders:
		if hero.state == "ground" and hero.z < 2.0 and absf(hero.x - l[0]) < 26.0 and hero.y < here.city.front + 24.0:
			ui.tell_once("ladder", "Walk up against a yellow ladder to climb it.")
	if hero.state == "ground" and hero.z > 44.0:
		var h := here.city.house_at(hero.x)
		ui.tell_once("roof", "Hold Shift, run at the gap and press Space.  Keep going forward to catch the edge.")
		if not h.is_empty():
			ui.place(h.n)
	elif hero.z < 5.0:
		ui.place("")


func _follow(dt: float) -> void:
	var win := Vector2(get_viewport().get_visible_rect().size)
	zoom = maxf(1.0, roundf(win.y / 270.0))
	var half := win / zoom / 2.0
	var ahead := Vector2(hero.v.x * 0.32, hero.v.y * 0.12)
	var to := Vector2(hero.x, hero.y - hero.z - (4.0 if ui.box.visible and here == street else 26.0)) + ahead # (the box hides the lower part)
	cam.x = lerpf(cam.x, to.x, 1.0 - exp(-dt * 5.0))
	cam.y = lerpf(cam.y, to.y, 1.0 - exp(-dt * (4.0 if hero.state != "air" else 2.6)))
	if absf(cam.y - to.y) > half.y * 0.62: # (a long fall: she never leaves the picture)
		cam.y = to.y + signf(cam.y - to.y) * half.y * 0.62
	var city := here.city
	cam.x = clampf(cam.x, half.x, city.w - half.x) if city.w > half.x * 2.0 else city.w / 2.0
	cam.y = clampf(cam.y, half.y, city.h - half.y) if city.h > half.y * 2.0 else city.h / 2.0
	camera.zoom = Vector2(zoom, zoom)
	camera.position = (cam * zoom).round() / zoom


func _draw_all() -> void:
	var city := here.city
	here.light(night, below)
	her.position = Vector2(roundf(hero.x * zoom) / zoom, hero.order())
	var up := roundf((hero.y - hero.z - her.position.y) * zoom) / zoom
	her_pic.position = Vector2(0, up)
	Place.pose(her_pic, hero.face, hero.pose, hero.frame)
	var b: Variant = city.under(hero.x, hero.y, hero.z + Hero.LOW)
	var ground: float = b[City.Z1] if b != null else 0.0
	shadow.position = Vector2(0, roundf(hero.y - ground - her.position.y) + 0.0)
	shadow.visible = hero.state != "ladder" and hero.state != "pull"
	shadow.scale = Vector2.ONE * (1.0 - 0.45 * clampf((hero.z - ground) / 90.0, 0.0, 1.0))


func start_again() -> void:
	if here != street:
		_go(street)
	hero.put(street.city.d.start[0], street.city.d.start[1])
	hero.face = "down"
	_follow(100.0)
