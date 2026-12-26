extends Node2D
## Lantern Street 2D: the places (place.gd), her in them, the picture that follows her, day and night, what E does, and the talk with the
## story (story.gd). Arguments after "--": --shot=FILE [--at=x,y,z] [--in=bar] [--night] [--call=kind,house] [--text=WHO|words] [--wait=s] [--menu]
## · --bot (test/bot.gd) · --play=FOLDER (test/play.gd) · --test (test/turn.js plays: "dbg" in what the page sends)

const STEP := 1.0 / 120.0

var street: Place
var bar: Place
var places := {}                # id → what one can go into (rooms.gd), and the street
var here: Place
var hero: Hero
var men := {}
var story: Story
var rescue: Rescue
var fight: Fight
var fight_view: FightView
var dummy: Fight                # the one on the roof of her house
var dummy_view: FightView
var trial: Trial                # the test area behind the portal
var work: Work                  # work and money
var traits := Traits.new()      # what people say of her
var saves := Saves.new()
var morning := true             # until a shift is done, or the night begins
var queue: Array = []           # turns that wait until the story is free: [text, event, about, lore]
var _known := ""                # what the Lorebook says of her
var _known_at := 0.0
var _looked := {}               # what she has looked at, how often
var _later: Array = []          # what the story wrote while she fought
var _down_t := 0.0
var _over_t := 0.0
var _level := 0.0               # how hard they are: a little easier after she has lost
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
	for id in Rooms.ALL:
		places[id] = Place.new(id)
	bar = places.bar
	places["street"] = street
	if args.has("spar"):
		get_tree().quit(1 if (load("res://test/spar.gd") as GDScript).new().play(self, street.city, int(args.spar) if args.spar != "" else 40) > 0 else 0)
		return
	add_child(street)
	here = street
	story = Story.new()
	story.clock = func() -> String: return "It is the %s of day %d; the sky is clear." % [_time(), day]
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
	work = Work.new()
	work.g = self
	add_child(work)
	var board := Board.new()
	board.g = self
	ui.add_child(board)
	ui.move_child(board, 1)
	saves.g = self
	for a in ["bot", "play", "test", "shot", "spar"]:
		if args.has(a):
			saves.dir = args.get("saves", "")
	fight = Fight.new(street.city, hero)
	fight.ended.connect(_fought)
	fight.face_for = 7.0 # (time to speak to them)
	fight.fx.connect(func(kind: String, _at: Vector2, _d: Dictionary):
		if kind == "opened":
			rescue.opened()
		if kind == "caught":
			ui.tell("They have him again – hit the one who holds him." if fight.standing() > 1 else "He has him again – hit him.", 3.0)
		if kind == "seen" and not ui.quiet_now():
			ui.tell("E  speak to them      or:   Left click  punch      Right click  kick      Space  dodge", 7.0))
	dummy = Fight.new(street.city, hero)
	dummy_view = _view(dummy)
	fight_view = _view(fight)
	var post := Fight.Foe.new()
	post.kind = "dummy"
	post.x = street.city.d.dummy[0]
	post.y = street.city.d.dummy[1]
	var home: Dictionary = street.city.house_at(post.x)
	dummy.begin(home, [post])
	trial = Trial.new()
	trial.g = self
	add_child(trial)
	street.city.add([post.x - 5.0, post.x + 5.0, post.y - 4.0, post.y + 1.0, home.h, home.h + 400.0, "roof"])
	for who in Man.WHO:
		men[who] = Man.new(who)
	var q: Array = bar.city.d.marcus
	men.marcus.put(bar, q[0], q[1], 0.0, "down", "idle", "who stands behind the counter of his bar")
	men.marcus.reach = 58.0 # (over the counter)
	_hugo_home()
	_people()
	hero.stepped.connect(func(f: String, hard: float): sound.play("step_" + f, -15.0 + 7.0 * hard))
	hero.did.connect(_did)
	story.fresh.connect(func(t: String):
		if fight.on or fight.act == "down" or trial.busy(): # (nothing comes between her and a fight)
			_later.append([t, partner])
		else:
			ui.box.read(t, partner))
	story.trouble.connect(func(t: String): ui.box.note(t))
	story.picture.connect(func(): ui.tell("NovelAI has drawn the scene (Tab).", 3.0))
	story.other_story.connect(func():
		partner = ""
		queue.clear()
		_known = ""
		ui.box.close())
	story.opened.connect(_story_opened)
	if saves.dir != "" and saves.has(""):
		saves.read("")
		_settle_in()
	_hour()
	if args.has("bot"):
		(load("res://test/bot.gd") as GDScript).new().play(self, street.city)
		return
	_try_out()


## (pictures and tests)
func _try_out() -> void:
	if args.has("in"):
		_go(places[args.in if args.in != "" else "bar"])
	if args.has("night"):
		night_on = true
		night = 1.0
		men.hugo.away()
		_people()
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
		if not args.has("loud"):
			ui.quiet()
	if args.has("text"):
		partner = args.text.get_slice("|", 0)
		ui.box.read(args.text.get_slice("|", 1).replace("\\n", "\n"), partner)
	if args.has("play"):
		_robot = (load("res://test/play.gd") as GDScript).new()
		_robot.play(self, args.play)
	if args.has("work"): # (a picture of a shift: --work=bar,8)
		_robot = (load("res://test/busy.gd") as GDScript).new()
		_robot.start(self, args.work)
	if args.has("card"):
		work.place = "mart"
		work.card = [["Shift over", "+¥8,100   (tips ¥600)"], ["Charm", "now: a friendly face"], ["Courage", "a little more"], ["Empathy", "a little more"]]
		work.card_t = 60.0
	if args.has("test"):
		_robot = (load("res://test/told.gd") as GDScript).new()
		_robot.start(self)
	if args.has("fight"): # (a picture of a fight: --fight=warn|red|parry|hit|open|edge|down with --call)
		_robot = (load("res://test/pose.gd") as GDScript).new()
		_robot.start(self, args.fight)
	below = 1.0 if hero.z > 44.0 else 0.0
	_follow(100.0)
	_draw_all()
	_hour()


func _view(f: Fight) -> FightView:
	var v := FightView.new()
	v.g = self
	street.add_child(v)
	v.watch(f)
	return v


## Those of tonight take their places on a roof (rescue.gd).
func fight_with(who: Array, house: Dictionary) -> void:
	fight_view.clear()
	fight.level = _level
	fight.begin(house, who)


## How it ended.
func _fought(how: String) -> void:
	match how:
		"won":
			rescue.fights += 1
			_level = minf(0.6, _level + (0.3 if fight.taken == 0 else 0.1))
			_over_t = 1.3
		"talked":
			_over_t = 0.5
		"lost":
			_level = maxf(-1.0, _level - 0.5)
			_down_t = 1.5
		"left":
			_over_t = 0.2
			if rescue.cur.get("how", "") != "snatched":
				rescue.shut()
				rescue.him().place.city.add(rescue.him()._box) if rescue.him().place and fight.ward != null else null
				fight.ward = null
				ui.tell("They have not followed you. He is still up there.", 4.0)


## Nobody is up there any more.
func fight_over() -> void:
	fight_view.clear()
	fight.foes = []
	fight.on = false
	fight.done = ""
	fight.act = ""
	fight.asked = false
	fight.ward = null
	hero.act = ""


## What they take from her when she loses: a fifth of it, between 1,000 and 5,000, and never more than she has.
func robbed() -> int:
	var took := mini(work.money, clampi(work.money / 5, 1000, 5000))
	work.money -= took
	_hour()
	return took


## She lost: it grows dark, and she comes round in the street.
func _carried_down() -> void:
	_going = true
	ui.dark(func():
		rescue.lost()
		var h := fight.house
		fight_over()
		hero.put(street_before(h.x0, h.x1), street.city.front + 27.0)
		hero.face = "down"
		_follow(100.0)
		ui.tell("They are gone, and %s with them." % Man.WHO[rescue.cur.who].short, 6.0)
		_give_later()
		_going = false, 0.9)


## Where there is room on the pavement before a house.
func street_before(x0: float, x1: float) -> float:
	var x := (x0 + x1) / 2.0
	for i in 40:
		var tx := clampf(x + (i % 2 * 2 - 1) * i * 4.0, x0 + 8.0, x1 - 30.0)
		if street.city.wall(tx + 11.0, street.city.front + 27.0, 0.0, 0.5, 30.0, 20.0, 5.0) == null:
			return tx
	return x


func _give_later() -> void:
	for q in _later:
		ui.box.read(q[0], q[1])
	_later.clear()


## The fight whose keys count just now (null: none).
func _in_fight() -> Fight:
	if here != street:
		return null
	return fight if fight.active() else trial.f if trial.f.active() else dummy if dummy.active() else null


func _hour() -> void:
	ui.hour("Day %d  ·  %s %s      %s" % [day, ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][day % 7], _time(), Work.yen(work.money)])


func _time() -> String:
	return "night" if night_on else "morning" if morning else "afternoon"


## A turn that goes to the story as soon as it is free.
func queue_turn(text: String, event: String, about: String, lore := {}) -> void:
	queue.append([text, event, about, lore])


func keep() -> void:
	saves.write()


## It is known now which story is open: its days and its money, or – if it has none yet – those she has just played.
func _story_opened() -> void:
	if saves.id == story.story_id:
		return
	var first := saves.id == ""
	work.drop()
	if not saves.read(story.story_id):
		if not first or saves.dir == "":
			if not first:
				saves.put(saves.fresh())
		saves.id = story.story_id
		keep()
		saves.forget("")
	_settle_in()


## Everybody where he belongs after a day was loaded.
func _settle_in() -> void:
	_going = false
	fight_over()
	trial.clear()
	rescue._no_thing()
	rescue.shut()
	rescue.cur = {}
	rescue.wait = Rescue.WAIT if night_on and not rescue.nights.any(func(q): return q.day == day) else -1.0
	for m in men.values():
		if m.id != "marcus":
			m.away()
	if not night_on:
		_hugo_home()
	_people()
	_meet()
	_hour()


## From the first day, in the same story (its text is left alone).
func anew() -> void:
	work.drop()
	partner = ""
	queue.clear()
	saves.put(saves.fresh())
	_settle_in()
	start_again()
	keep()
	ui.tell("Day 1 again. What is written in the story stays as it is.", 5.0)


## What waits for the story; and once in a while, what people say of her.
func _quiet(dt: float) -> void:
	if not queue.is_empty():
		if not story.linked():
			if story.ever:
				queue.clear() # (nobody listens any more)
		elif story.not_yet() == "" and not ui.typing() and not fight.on and not fight.asked and not trial.busy() and not (work.on and here.id == work.place):
			var q: Array = queue.pop_front()
			_leave_talk()
			ui.box.wait_for("")
			story.turn("do", q[0], q[1], q[2], q[3])
			told_in = here.id
	_known_at -= dt
	if _known_at <= 0.0 and story.hero_name != "" and story.can(1, 12) and not story.waiting:
		_known_at = 20.0
		var t := traits.line(story.hero_name)
		if t != "" and t != _known:
			_known = t
			story.ask("known", {"name": story.hero_name, "text": t}, func(d: Dictionary):
				if not d.get("ok", false):
					_known = ""
					_known_at = 180.0)


func _hugo_home() -> void:
	var q: Array = street.city.d.taxi
	men.hugo.put(street, q[0], q[1], 0.0, "down", "idle", "who waits by his parked taxi on Lantern Street")


## Everyone where he is at this hour (Hugo has his own ways: rescue.gd).
func _people() -> void:
	for q in Rooms.MEN:
		var m: Man = men[q[0]]
		if rescue.who_is_out() == q[0]:
			continue
		if work.out.has(q[0]) or work.on and Work.PLACES[work.place].off.has(q[0]):
			m.away()
			continue
		if q[2] != "" and (q[2] == "night") != night_on:
			m.away()
		elif m.place == null:
			var p: Place = places[q[1]]
			var at: Array = [street.city.d.jun[0], street.city.d.jun[1], "down", 30.0, "idle", -1.0] if q[1] == "street" else p.city.d.men[q[0]]
			m.put(p, at[0], at[1], 0.0, at[2], at[4], q[3], at[5])
			m.reach = at[3]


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
	var f := _in_fight()
	if e is InputEventMouseButton and e.pressed and not ui.typing():
		if f != null and not ui.box.visible:
			if e.button_index == MOUSE_BUTTON_LEFT:
				f.press("punch", _dir())
			elif e.button_index == MOUSE_BUTTON_RIGHT:
				f.press("kick", _dir())
		elif e.button_index == MOUSE_BUTTON_LEFT:
			ui.box.next()
		return
	if not e is InputEventKey or not e.pressed or e.echo or ui.typing():
		return
	match e.physical_keycode:
		KEY_SPACE:
			if f != null and not Input.is_physical_key_pressed(KEY_SHIFT):
				f.press("dodge", _dir())
			else:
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
	if fight.on or fight.act == "down" or fight.asked or trial.busy():
		ui.tell("Not in the middle of this.", 2.0)
		return
	if work.on:
		ui.tell("Your shift is not over yet.", 2.5)
		return
	if night_on and rescue.calling() and _sure <= 0.0:
		_sure = 5.0
		ui.tell("Someone is still calling for help. N once more: go to sleep all the same.", 5.0)
		return
	_sure = 0.0
	if night_on:
		rescue.dawn()
		fight_over()
		night_on = false
		morning = true
		day += 1
		_hugo_home()
		_people()
		_meet()
		ui.tell("Day %d." % day, 3.0)
	else:
		night_on = true
		men.hugo.away()
		fight_over()
		rescue.dusk()
		_people()
		_meet()
		ui.tell("Night falls.", 3.0)
	_leave_talk()
	_hour()
	keep()


func full_screen() -> void:
	var w := get_window()
	w.mode = Window.MODE_WINDOWED if w.mode == Window.MODE_FULLSCREEN else Window.MODE_FULLSCREEN


## What E would do where she stands ("" nothing).
func at_hand() -> String:
	if work.on and here.id == work.place:
		return "work" if not work.near().is_empty() else ""
	if work.at_desk():
		return "desk"
	if rescue.hand() != "":
		return "hand"
	if fight.on or trial.busy():
		return ""
	if trial.hand() != "":
		return "trial"
	if rescue.thing_near():
		return "thing"
	for id in men:
		if men[id].near(hero):
			return id
	if here == street:
		if hero.z < 2.0 and hero.y < street.city.front + 14.0:
			for id in street.city.d.doors:
				if absf(hero.x - street.city.d.doors[id]) < 18.0:
					return id
	else:
		for s in here.city.d.get("spots", {}):
			var q: Array = here.city.d.spots[s]
			if Vector2(hero.x - q[0], hero.y - q[1]).length() < q[2]:
				return here.id + "." + s
	return ""


func _label_at(id: String) -> String:
	match id:
		"": return ""
		"hand": return "E  " + rescue.hand()
		"trial": return "E  " + trial.hand()
		"desk": return "E  work here this morning  (%s)" % Work.PLACES[here.id].word
		"work":
			var a := work.near()
			return a.no if a.has("no") else "E  " + a.label
		"thing": return "E  pick up the %s" % rescue.cur.thing.n
	if Rooms.DO.has(id):
		return "E  " + Rooms.DO[id].e + ("   (%s)" % Work.yen(Work.PRICES[id]) if Work.PRICES.has(id) else "")
	if Rooms.ALL.has(id):
		return "E  go home" if id == "home" else "E  go into " + Rooms.label(id)
	if rescue.calling() and id == rescue.cur.who and not (rescue.cur.kind == "lost" and rescue.cur.thing.told and not rescue.cur.thing.got):
		return "E  give him the %s" % rescue.cur.thing.n if rescue.cur.kind == "lost" and rescue.cur.thing.got else "E  go to him"
	return "E  talk to %s" % Man.WHO[id].short


func _use() -> void:
	if fight.on or fight.act == "down" or fight.faces():
		rescue.hand_act()
		return
	if trial.busy():
		return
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
		"hand":
			rescue.hand_act()
		"trial":
			trial.act()
		"desk":
			_leave_talk()
			work.begin(here.id)
		"work":
			work.act(work.near())
		"thing":
			rescue.take()
		_:
			if Rooms.ALL.has(id):
				sound.play(Rooms.ALL[id].door, -10.0)
				_into(places[id])
			elif Rooms.DO.has(id):
				_do_at(id)
			else:
				_talk(id)


## What is done at a spot of a room (rooms.gd).
func _do_at(id: String) -> void:
	var q: Dictionary = Rooms.DO[id]
	var kind: String = q.get("k", "")
	if kind == "sleep":
		_to_bed()
		return
	if kind == "look":
		for s in q.get("s", []):
			sound.play(s, -14.0)
		var n: int = _looked.get(id, 0)
		_looked[id] = n + 1
		ui.tell(q.say[n % q.say.size()], 6.0)
		return
	var no := story.not_yet()
	if no != "":
		ui.tell(no + "  Then E again.", 2.5)
		return
	if Work.PRICES.has(id) and work.money < Work.PRICES[id]:
		ui.tell("That costs %s – you have %s." % [Work.yen(Work.PRICES[id]), Work.yen(work.money)], 4.0)
		return
	var about: String = q.about + (" She pays %s for it." % Work.yen(Work.PRICES[id]) if Work.PRICES.has(id) else "")
	var who := ""
	for w in q.get("with", "").split("|", false):
		if men[w].place == here:
			who = w
	if who != "":
		var m: Man = men[who]
		about += " Also there: %s, %s, %s.%s %s" % [m.n, Man.WHO[who].is, m.where, "" if talked.has(who) else " The two have not talked before.", story.facts.get(who, "")]
	if not story.turn("do", q.t, q.event, (about.strip_edges() + _came(true)).strip_edges()):
		return
	work.money -= Work.PRICES.get(id, 0)
	_hour()
	if id == "karaoke.room":
		traits.grow("charm", 1.0, day)
	keep.call_deferred()
	_leave_talk()
	partner = who
	if who != "":
		talked[who] = true
	told_in = here.id
	_last_talk = Story.now()
	for i in q.get("s", []).size():
		get_tree().create_timer(0.45 * i).timeout.connect(sound.play.bind(q.s[i], -10.0))
	if kind == "bath": # (nothing of it is shown)
		_going = true
		ui.box.close()
		ui.dark(func():
			_going = false
			hero.face = "down"
			if not ui.box.visible:
				ui.box.wait_for(partner), 2.4)
	else:
		ui.box.wait_for(partner)


## To bed: the night is over, or the rest of the day and the night with it.
func _to_bed() -> void:
	if night_on:
		if rescue.calling() and _sure <= 0.0:
			turn_day() # (it says that somebody is still calling)
			return
	elif _sure <= 0.0:
		_sure = 5.0
		ui.tell("It is still %s. E once more: sleep through to the next day." % _time(), 5.0)
		return
	_going = true
	ui.dark(func():
		if night_on:
			_sure = maxf(_sure, 1.0)
			turn_day()
		else:
			_sure = 0.0
			day += 1
			morning = true
			_people()
			_hugo_home()
			keep()
			_leave_talk()
			_hour()
			ui.tell("Day %d." % day, 3.0)
		_going = false, 0.8)


## Those who are where she is: from now on the Lorebook knows them.
func _meet() -> void:
	if here == street:
		return
	for id in men:
		if men[id].place == here:
			story.meet(id)


## Up to a man, or on with the talk: a fact for the story, which writes what is said.
func _talk(id: String) -> void:
	var no := story.not_yet()
	if no != "":
		ui.tell(no + "  Then E again.", 2.5)
		return
	if rescue.calling() and id == rescue.cur.who:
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
		if int(talked.get(id, 0)) != day: # (once a day)
			traits.grow("empathy", 0.4, day)
		talked[id] = day
		told_in = here.id
		_last_talk = Story.now()
		ui.box.wait_for(id)
		keep()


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
	if kind == "do" and here.id != told_in and here != street and not Rooms.label(here.id).to_lower() in t.to_lower(): # (a line of her own goes as it is: the place with it, once)
		t = "%s (%s)" % [t.trim_suffix("."), "at home" if here.id == "home" else "in " + Rooms.ALL[here.id].n]
	if not story.turn(kind, t):
		return false
	told_in = here.id
	_last_talk = Story.now()
	ui.box.wait_for(partner)
	return true


## What the story does not know yet: that she has gone in, or out again. (Going in is never sent by itself: it would make up what she came for.)
func _came(done := false) -> String:
	if here.id == told_in:
		return ""
	var left: String = " She has left %s." % Rooms.ALL[told_in].n if Rooms.ALL.has(told_in) else ""
	return left if here == street else " She has just come into %s%s" % [Rooms.ALL[here.id].n, "." if done else ", and this is what for."]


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
	var from := here.id
	var out := here != street and p == street
	here = p
	add_child(p)
	move_child(p, 0)
	p.stage.add_child(her)
	her_pic.material = p.mats.her
	hero.city = p.city
	if out:
		hero.put(street.city.d.doors[from], street.city.front + 9.0)
		hero.face = "down"
	else:
		hero.put(p.city.d.start[0], p.city.d.start[1])
		hero.face = "up"
	_meet()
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
		dir = _dir()
		var f := _in_fight()
		var pace := 0.3 if fight.slow > 0.0 or trial.f.slow > 0.0 else 1.0
		if dir != Vector2.ZERO:
			ui.seen("walk")
		_left += dt * pace
		hero.on_guard = f != null
		hero.weary = f != null and f != dummy and f.breath < 1.6
		while _left >= STEP:
			_left -= STEP
			if f == null or f.stop <= 0.0:
				hero.step(STEP, dir if f == null or f.walks() else Vector2.ZERO, Input.is_physical_key_pressed(KEY_SHIFT), _jump, Input.is_physical_key_pressed(KEY_SPACE))
				_jump = false
			if here == street:
				fight.step(STEP, dir)
				trial.f.step(STEP, dir)
				dummy.step(STEP, dir)
				hero.act = fight.pose() if fight.act != "" else trial.f.pose() if trial.f.act != "" else dummy.pose()
		fight_view.live(dt * pace)
		dummy_view.live(dt)
		trial.live(dt, pace)
		_after_fight(dt)
	_jump = false
	night = move_toward(night, 1.0 if night_on else 0.0, dt / 1.6)
	below = move_toward(below, 1.0 if hero.z > 44.0 and hero.state != "ladder" else 0.0, dt / 0.45)
	for id in men:
		men[id].live(dt, hero)
	rescue.tick(dt)
	work.tick(dt)
	_quiet(dt)
	_talk_over()
	_follow(dt)
	_draw_all()
	sound.mood(night, clampf(hero.z / 110.0, 0.0, 1.0), dt, "" if here == street else Rooms.ALL[here.id].bed)
	_hints()
	if here != street and not _going and dir.y > 0.0 and hero.y > here.city.bounds.end.y - 1.0 and absf(hero.x - here.city.d.way_out[0]) < 16.0 and not work.stay():
		sound.play(Rooms.ALL[here.id].door, -10.0)
		_into(street)
	if shot != "" and _t > float(args.get("wait", "0.6")):
		var f := shot
		shot = ""
		await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png(f)
		print("shot ", f)
		get_tree().quit()


func _dir() -> Vector2:
	return Vector2(_key(KEY_D, KEY_RIGHT) - _key(KEY_A, KEY_LEFT), _key(KEY_S, KEY_DOWN) - _key(KEY_W, KEY_UP))


func _after_fight(dt: float) -> void:
	if (fight.on or trial.f.on) and ui.box.visible: # (what is in it can be read again: Tab)
		ui.box.close()
	var worst: Fight = trial.f if trial.f.on or trial.f.act == "down" else fight
	ui.hurt(1.0 - worst.breath / Fight.BREATH if worst.on or worst.act == "down" else 0.0, dt)
	if _down_t > 0.0:
		_down_t -= dt
		if _down_t <= 0.0:
			_carried_down()
	if _over_t > 0.0:
		_over_t -= dt
		if _over_t <= 0.0:
			_give_later()
	if fight.done == "won" and rescue.cur.get("st", "") != "calling" and absf(hero.x - (fight.house.x0 + fight.house.x1) / 2.0) > 420.0: # (they have come to, and gone, when she is well away)
		fight_over()
	ui.teach(FightView.LESSONS[mini(dummy.lesson, 4)] if _in_fight() == dummy and dummy.lesson >= 0 else trial.line())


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
	ui.prompt(_label_at(id) if not ui.typing() and (id in ["hand", "work"] or not fight.on and not fight.faces() and (fight.standing() == 0 or id != rescue.cur.get("who", "") or rescue.cur.get("kind", "") == "lost" or rescue.cur.get("how", "") != "")) and not ui.box.visible and (not story.waiting or id == "work") else "", Vector2(hero.x, hero.y - hero.z - 42.0))
	ui.mark(rescue.mark() if here == street and not fight.on and fight.act != "down" and not fight.asked else null)
	for l in here.city.d.ladders:
		if hero.state == "ground" and hero.z < 2.0 and absf(hero.x - l[0]) < 26.0 and hero.y < here.city.front + 24.0:
			ui.tell_once("ladder", "Walk up against a yellow ladder to climb it.")
	if hero.state == "ground" and hero.z > 44.0:
		var h := here.city.house_at(hero.x)
		if not trial.busy():
			ui.tell_once("roof", "Hold Shift, run at the gap and press Space.  Keep going forward to catch the edge.")
		if not h.is_empty():
			ui.place(h.n)
	elif here != street:
		ui.place("in " + here.id)
		if not work.desk().is_empty():
			ui.tell_once("work", "The yellow ring: a morning's work here, if you like. It pays, and people get to know you.")
		ui.tell_once("way out", "Walk down through the door to leave.")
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
	var sh := maxf(maxf(fight_view.shake, dummy_view.shake), trial.view.shake) if trial else 0.0
	camera.position = ((cam + Vector2(randf_range(-sh, sh), randf_range(-sh, sh)) * 0.6) * zoom).round() / zoom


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
	if fight.on or fight.act == "down" or work.on or trial.busy():
		return
	if here != street:
		_go(street)
	hero.put(street.city.d.start[0], street.city.d.start[1])
	hero.face = "down"
	_follow(100.0)
