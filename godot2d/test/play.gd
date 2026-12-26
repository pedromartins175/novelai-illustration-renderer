extends RefCounted
## Plays with real keys on a real window and keeps pictures of it (main.gd: --play=FOLDER; the clock is fixed by --fixed-fps).
var g: Node
var dir := ""
var i := 0


func key(k: Key, down: bool) -> void:
	var e := InputEventKey.new()
	e.physical_keycode = k
	e.keycode = k
	e.pressed = down
	Input.parse_input_event(e)


func hold(keys: Array, secs: float, until := Callable()) -> bool:
	for k in keys:
		key(k, true)
	var t := 0.0
	var done := false
	while t < secs and not done:
		await g.get_tree().process_frame
		t += 1.0 / 30.0
		i += 1
		done = until.is_valid() and until.call()
		if i % (1 if g.args.has("jump") else 3) != 0:
			continue
		await RenderingServer.frame_post_draw
		g.get_viewport().get_texture().get_image().save_jpg("%s/f%04d.jpg" % [dir, i], 0.9)
	for k in keys:
		key(k, false)
	return done or not until.is_valid()


func click(b: MouseButton) -> void:
	for down in [true, false]:
		var e := InputEventMouseButton.new()
		e.button_index = b
		e.pressed = down
		e.position = Vector2(480, 270)
		Input.parse_input_event(e)


## Fights with the mouse and Space until it is over: the white ones knocked aside, the red ones dodged.
func brawl(secs: float) -> bool:
	var f: Fight = g.fight
	var t := 0.0
	var next := 0.0
	var parried := {}
	var held: Array = []
	while t < secs and f.done == "":
		for k in held:
			key(k, false)
		held = []
		var near: Fight.Foe = null
		var warns: Fight.Foe = null
		for o in f.foes:
			if o.up() and (near == null or f.to_her(o).length() < f.to_her(near).length()):
				near = o
			if o.st == "warn" and f.to_her(o).length() < 110.0:
				warns = o
		if near == null:
			break
		var d := -f.to_her(near)
		if warns:
			if warns.warn - warns.t < 0.15 and next <= 0.0:
				if Fight.BLOWS[warns.blow].red:
					held = [KEY_A if g.hero.x > (f.house.x0 + f.house.x1) / 2.0 else KEY_D]
					key(held[0], true)
					key(KEY_SPACE, true)
					held.append(KEY_SPACE)
				else:
					click(MOUSE_BUTTON_LEFT)
				next = 0.3
		elif d.length() > 34.0:
			if absf(d.x) > 6.0:
				held.append(KEY_D if d.x > 0.0 else KEY_A)
			if absf(d.y) > 6.0:
				held.append(KEY_S if d.y > 0.0 else KEY_W)
			for k in held:
				key(k, true)
		elif next <= 0.0:
			click(MOUSE_BUTTON_RIGHT if near.st == "guard" or near.hits >= 2 else MOUSE_BUTTON_LEFT)
			next = 0.55 if near.st == "guard" else 0.22
		await hold([], 0.03)
		t += 1.0 / 30.0
		next -= 1.0 / 30.0
	for k in held:
		key(k, false)
	return f.done == "won"


func say(ok: bool, t: String) -> void:
	print("ok      " if ok else "NOT OK  ", t, "   (x %d y %d z %d %s, frame %d)" % [g.hero.x, g.hero.y, g.hero.z, g.hero.state, i])


func play(main: Node, folder: String) -> void:
	g = main
	dir = folder
	var h: Hero = g.hero
	if g.args.has("jump"): # only a run and a jump to the right from where --at puts her: --jump=x where she leaves the ground
		await hold([KEY_D, KEY_SHIFT], 3.0, func(): return h.x >= float(g.args.jump))
		await hold([KEY_D, KEY_SHIFT, KEY_SPACE], 0.4)
		await hold([KEY_D, KEY_SHIFT], 0.8)
		g.get_tree().quit()
		return
	await hold([], 0.8)
	if g.args.has("rooms"): # (in at every door and out again; the bed; the map)
		for id in Rooms.ALL:
			h.put(g.street.city.d.doors[id], 356.0)
			await hold([KEY_W], 0.6, func(): return g.at_hand() == id)
			await hold([KEY_E], 0.1)
			await hold([], 0.7)
			say(g.here == g.places[id], "E goes into " + id)
			await hold([KEY_W], 0.3)
			await hold([KEY_S], 1.5, func(): return g._going)
			await hold([], 0.8)
			say(g.here == g.street and absf(h.x - g.street.city.d.doors[id]) < 3.0, "…and out by the door again")
		g._go(g.places.home)
		var sp: Array = g.here.city.d.spots.bed
		h.put(sp[0], sp[1])
		await hold([], 0.6)
		await hold([KEY_E], 0.1)
		await hold([], 0.4)
		say(g.day == 1, "by day the bed asks first")
		await hold([KEY_E], 0.1)
		await hold([], 1.8)
		say(g.day == 2 and not g.night_on and g.here == g.places.home, "to bed: the next day")
		await hold([KEY_N], 0.1)
		await hold([], 1.0)
		say(g.men.tomas.place == g.places.laundry and g.men.daichi.place == null and g.men.jun.place == null, "at night others are about")
		await hold([KEY_E], 0.1)
		await hold([], 1.8)
		say(g.day == 3 and not g.night_on and g.men.tomas.place == null, "to bed at night: the next day")
		g.get_tree().quit()
		return
	if g.args.has("talk"):
		await talk(h)
		g.get_tree().quit()
		return
	await hold([KEY_S], 0.2)
	say(await hold([KEY_D], 3.0, func(): return h.x >= 1199.0), "walks right to the ladder")
	say(await hold([KEY_W, KEY_SHIFT], 4.0, func(): return h.z >= 86.0 and h.state == "ground"), "climbs the ladder")
	await hold([KEY_W], 0.35)
	await hold([KEY_A], 0.5)
	say(await hold([KEY_D, KEY_SHIFT], 1.5, func(): return h.x > 1198.0), "runs at the gap")
	await hold([KEY_D, KEY_SHIFT, KEY_SPACE], 0.9)
	say(h.z > 123.0, "jumps, catches the edge of Tanuki Books")
	await hold([KEY_S], 0.4) # (round the box on that roof)
	say(await hold([KEY_D, KEY_SHIFT], 2.0, func(): return h.x > 1392.0), "runs over the roof")
	await hold([KEY_D, KEY_SHIFT, KEY_SPACE], 1.0)
	say(absf(h.z - 80.0) < 1.0, "down to Mimasu Mart")
	await hold([KEY_S], 0.9)
	say(h.z == 80.0, "walking stops at the edge")
	await hold([KEY_S, KEY_SHIFT], 1.0)
	say(h.z < 45.0, "running goes over it")
	await hold([], 0.6)
	await hold([KEY_ESCAPE], 0.1)
	await hold([], 0.3)
	say(g.ui.open, "Esc opens the menu")
	await hold([KEY_ESCAPE], 0.1)
	say(not g.ui.open, "Esc closes it")
	await talk(h)
	g.get_tree().quit()


func write(t: String) -> void:
	for c in t:
		var e := InputEventKey.new()
		e.unicode = c.unicode_at(0)
		e.keycode = OS.find_keycode_from_string("Space" if c == " " else c.to_upper())
		e.physical_keycode = e.keycode
		e.pressed = true
		Input.parse_input_event(e)
		await hold([], 0.03)
		var u := e.duplicate()
		u.pressed = false
		Input.parse_input_event(u)


## The bar, a talk, her own line, out again, the night, a rescue (no page is there: the story's words are given here).
func talk(h: Hero) -> void:
	g.start_again()
	await hold([], 0.4)
	say(g.at_hand() == "bar" or await hold([KEY_W], 1.0, func(): return g.at_hand() == "bar"), "at the door of the bar")
	await hold([KEY_E], 0.1)
	await hold([], 0.7)
	say(g.here == g.bar, "E goes in")
	await hold([KEY_A], 0.75)
	await hold([KEY_W], 1.1, func(): return g.at_hand() == "marcus")
	say(g.at_hand() == "marcus", "over the counter from Marcus")
	await hold([KEY_E], 0.1)
	await hold([], 0.5)
	say("Not connected" in g.ui.box.page, "no NovelAI: the box says so")
	await hold([KEY_E], 0.1)
	say(not g.ui.box.visible, "…and closes")
	g.partner = "marcus"
	g._last_talk = Story.now()
	g.story.fresh.emit("Marcus looked up from the glass he was drying. \"You're early,\" he said. \"Hugo isn't even here to complain yet.\" He set the glass down and leaned on the counter. \"So either you're thirsty, or something's happened. Which is it?\"")
	await hold([], 3.2)
	while not g.ui.box.done():
		await hold([KEY_E], 0.1)
		await hold([], 1.4)
	await hold([KEY_T], 0.1)
	await hold([], 0.3)
	say(g.ui.box.typing and g.ui.box._line.text == "", "T opens her line, empty")
	var at := Vector2(h.x, h.y)
	await write("Neither, then. What do you need?")
	say(g.ui.box._line.text == "Neither, then. What do you need?" and at == Vector2(h.x, h.y) and h.z == 0.0 and not g.night_on, "what is typed is only typed (" + g.ui.box._line.text + ")")
	await hold([KEY_TAB], 0.1)
	say(g.ui.box.kind == "do", "Tab: do instead of say")
	await hold([KEY_TAB], 0.1)
	await hold([], 0.5)
	await hold([KEY_ESCAPE], 0.1)
	say(not g.ui.box.typing and not g.ui.open, "Esc leaves the line, not the game")
	await hold([KEY_TAB], 0.1)
	await hold([], 0.8)
	say(g.ui._book.visible, "Tab: the story so far")
	await hold([KEY_TAB], 0.1)
	var logs: int = g.story.log.size()
	await hold([KEY_E], 0.1)
	say(not g.ui.box.visible and g.story.log.size() == logs, "E at the end only closes the box")
	await hold([KEY_S], 0.6)
	await hold([KEY_D], 1.6, func(): return h.x > 253.0)
	say(await hold([KEY_S], 2.5, func(): return g.here == g.street), "walks out by the door")
	await hold([], 0.5)
	await hold([KEY_N], 0.1)
	await hold([], 1.9)
	say(g.night > 0.99 and g.men.hugo.place == null, "N: the night; Hugo is not by his taxi")
	g.rescue.spawn("afraid", "ramen")
	await hold([], 1.5)
	await hold([KEY_S], 0.35)
	await hold([KEY_D], 3.0, func(): return h.x >= 1197.0)
	say(await hold([KEY_W, KEY_SHIFT], 4.0, func(): return h.z >= 86.0 and h.state == "ground"), "up the ladder of the bar")
	await hold([KEY_A, KEY_SHIFT], 3.0, func(): return h.x < 1064.0)
	await hold([KEY_A, KEY_SHIFT, KEY_SPACE], 0.7)
	say(h.z > 60.0 and g.fight.standing() == 1, "over to the roof of Kumo Ramen, where a man stands over him")
	await hold([], 14.0, func(): return g.fight.done == "lost") # (she does not lift a hand)
	say(g.fight.act == "down", "he beats her")
	g.story.fresh.emit("(something the story wrote in the meantime)")
	await hold([], 5.0, func(): return h.z == 0.0)
	await hold([], 1.5)
	say(h.z == 0.0 and g.men.hugo.place == null and g.fight.foes.is_empty(), "she comes round in the street; they are gone, and Hugo too")
	await hold([KEY_E], 0.1)
	await hold([KEY_E], 0.1)
	if g.ui.box.visible:
		g.ui.box.close()
	g.rescue.fights = int(g.args.get("men", "3")) - 1
	g.rescue.spawn("afraid", "ramen")
	g.hero.put(g.street.city.d.start[0], g.street.city.d.start[1], 0.0)
	await hold([KEY_S], 0.35)
	await hold([KEY_D], 3.0, func(): return h.x >= 1197.0)
	await hold([KEY_W, KEY_SHIFT], 4.0, func(): return h.z >= 86.0 and h.state == "ground")
	await hold([KEY_A, KEY_SHIFT], 3.0, func(): return h.x < 1064.0)
	await hold([KEY_A, KEY_SHIFT, KEY_SPACE], 0.7)
	say(await brawl(60.0), "she beats %d of them with the mouse and Space (%d blows taken)" % [g.fight.foes.size(), g.fight.taken])
	await hold([], 1.6)
	for i2 in 40: # (walk to him, whichever way he sits)
		if g.at_hand() == "hugo":
			break
		var mm: Man = g.men.hugo
		await hold([KEY_D if mm.x > h.x + 8.0 else KEY_A if mm.x < h.x - 8.0 else KEY_S if mm.y > h.y else KEY_W], 0.15)
	say(g.at_hand() == "hugo", "over to Hugo")
	await hold([KEY_E], 0.1)
	await hold([], 0.4)
	say(g.rescue.cur.st == "met", "E goes to him")
	await hold([KEY_E], 0.1)
	g.partner = "hugo"
	g._last_talk = Story.now()
	g.story.fresh.emit("\"Don't laugh,\" Hugo said. He had both hands flat on the edge and did not look at her. \"Thirty years I drive under these roofs. I never knew they were this high.\"")
	await hold([], 3.5)
	say(g.ui.box.mode == "read" and g.ui.box._name.text == "Hugo Tanabe", "his words are in the box")
