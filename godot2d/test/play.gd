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
		if i % (1 if g.args.has("jump") or g.args.has("film") else 3) != 0:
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
func brawl(secs: float, f: Fight = g.fight) -> bool:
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
	if g.args.has("ways") and not g.args.has("talk"):
		g.night_on = true
		await ways(h)
		g.get_tree().quit()
		return
	if g.args.has("trial"):
		await trial(h)
		g.get_tree().quit()
		return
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
	await hold([], 24.0, func(): return g.fight.done == "lost") # (she does not lift a hand)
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
	g.rescue.nights.clear() # (Hugo again)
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
	if g.args.has("ways"):
		await ways(h)
		return
	g.partner = "hugo"
	g._last_talk = Story.now()
	g.story.fresh.emit("\"Don't laugh,\" Hugo said. He had both hands flat on the edge and did not look at her. \"Thirty years I drive under these roofs. I never knew they were this high.\"")
	await hold([], 3.5)
	say(g.ui.box.mode == "read" and g.ui.box._name.text == "Hugo Tanabe", "his words are in the box")


## Walks to a place on a roof or in a room, round what stands there.
func go_to(h: Hero, to: Vector2, near := 6.0, secs := 12.0) -> bool:
	var t := 0.0
	var f: Fight = g.fight
	if g.here == g.street:
		f._map()
	while t < secs:
		var from := Vector2(h.x, h.y)
		if from.distance_to(to) < near:
			return true
		var d := to - from
		if g.here == g.street:
			d = f._toward(from, to)
		else:
			g.work._grid_for = "" if g.work._grid_for != g.work.place else g.work._grid_for
			var way: Array = g.work.way(from, to)
			for p in way:
				if from.distance_to(p) > 5.0:
					d = p - from
					break
		var keys: Array = []
		if absf(d.x) > 1.5: keys.append(KEY_D if d.x > 0.0 else KEY_A)
		if absf(d.y) > 1.5: keys.append(KEY_S if d.y > 0.0 else KEY_W)
		await hold(keys, 0.034)
		t += 0.034
	return false


## The other ways to get him out of it: words; and the hatch, in the middle of the fight. Then a shift.
func ways(h: Hero) -> void:
	var r: Rescue = g.rescue
	g.ui.box.close()
	g.partner = ""
	r.fights = 1
	r.chance = 1.0
	r.spawn("cornered", "ramen", "jun")
	h.put(r.him().x + (60.0 if r.him().x < 950.0 else -60.0), 310.0, 80.0)
	await hold([], 1.0)
	say(g.fight.faces() and r.hand().begins_with("speak"), "they look at her; E speaks to them")
	await hold([KEY_E], 0.1)
	await hold([], 0.6)
	say(g.fight.done == "talked" and r.cur.how == "talked", "they listen, and go")
	await hold([], 3.0)
	say(await go_to(h, Vector2(r.him().x, r.him().y + 12.0), 16.0), "over to Jun")
	await hold([KEY_E], 0.1)
	await hold([], 0.3)
	say(r.cur.st == "met" and r.nights[-1].who == "jun" and r.nights[-1].end == "talked", "E goes to him; how it went is remembered " + str([g.at_hand(), r.cur.st, g.ui.box.mode, g.ui.box.page, g.ui._line.text, r.nights, g.fight.standing(), g._going]))
	await hold([], 0.6)
	g.ui.box.close()
	say(await go_to(h, Vector2(r._hatch().x, r._hatch().y + 8.0), 10.0) and r.hand().begins_with("take"), "to the hatch: " + r.hand())
	await hold([], 0.6)
	await hold([KEY_E], 0.1)
	await hold([], 1.4)
	say(h.z == 0.0 and r.him().z == 0.0, "down into the street with him")
	r.chance = 0.0
	r.spawn("cornered", "ramen", "leo")
	h.put(r.him().x + (60.0 if r.him().x < 950.0 else -60.0), 310.0, 80.0)
	await hold([], 1.0)
	await hold([KEY_E], 0.1)
	await hold([], 0.4)
	say(g.fight.on, "they will not hear of it: the fight is on")
	var ok := false
	for i3 in 220:
		if g.fight.act == "down":
			break
		g.fight.breath = 4.0 # (this is about the way)
		await hold([], 0.034)
		if g.fight.esc == "" and r.hand().begins_with("take"):
			await hold([KEY_E], 0.05)
		elif g.fight.esc == "" or g.fight.esc == "held":
			await go_to(h, Vector2(r.him().x, r.him().y + 10.0), 14.0, 0.5)
			if g.fight.esc == "held":
				await hold([], 0.05)
				click(MOUSE_BUTTON_RIGHT)
				await hold([], 0.5)
		elif r.hand().begins_with("open") or r.hand().begins_with("down"):
			await hold([KEY_E], 0.05)
			await hold([], 1.0)
		else:
			await go_to(h, Vector2(r._hatch().x, r._hatch().y + 8.0), 10.0, 0.6)
		if r.cur.how == "fled":
			ok = true
			break
	await hold([], 1.6)
	say(ok and h.z == 0.0 and r.him().z == 0.0 and g.fight.foes.is_empty(), "with Leo through the hatch, and away " + str([r.cur.how, g.fight.act, g.fight.esc, r.hand(), g.fight.done, r.cur.st, r.cur.hatch, g.fight.breath, i]))
	await hold([KEY_E], 0.1)
	await hold([], 0.3)
	say(r.cur.st == "met", "E: they catch their breath")
	g.ui.box.close()
	# a morning's work, with the keys
	g.rescue.dawn()
	g.fight_over()
	g.night_on = false
	g.day = 3
	g.morning = true
	g._settle_in()
	g._go(g.places.mart)
	g.work.place = "mart"
	await hold([], 0.5)
	say(await go_to(h, Vector2(300, 214), 8.0) and g.at_hand() == "desk", "in the yellow ring")
	await hold([KEY_E], 0.1)
	say(g.work.on, "E: the shift begins")
	g.work.total = 2
	g.work.to_come = 2
	g.work.want = []
	var turns := 0
	while g.work.on and turns < 90:
		turns += 1
		g.ui.box.close()
		var list: Array = g.work.acts().filter(func(a): return not a.has("no"))
		if list.is_empty():
			await hold([], 0.4)
			continue
		var a: Dictionary = list[0]
		var at: Vector2 = a.pos
		if a.do in ["talk", "give"] and a.c.man:
			at = a.pos + Vector2(-13, 14)
		await go_to(h, at, 7.0, 8.0)
		if g.at_hand() == "work":
			await hold([KEY_E], 0.05)
			await hold([], 0.3 if g.work.busy.is_empty() else 1.8)
	say(not g.work.on and g.work.last.get("served", 0) == 2 and g.work.money > 16000, "two men served with the keys: %s, now %s" % [g.work.last.get("event", "?"), Work.yen(g.work.money)])
	await hold([], 2.0)
	say(not g.morning and g.work.desk().is_empty(), "it is afternoon, and no second shift")


## The portal: up to the roof, three men; won, the bell, lost, back in the street; and nothing of it anywhere.
func trial(h: Hero) -> void:
	var t: Trial = g.trial
	var kept := JSON.stringify(g.saves.data())
	var q: Array = g.street.city.d.portal.down
	await hold([KEY_S], 0.12)
	await hold([KEY_D], 3.0, func(): return g.at_hand() == "trial")
	say(g.at_hand() == "trial", "she walks to the portal: " + t.hand())
	await hold([], 0.8)
	await hold([KEY_E], 0.1)
	await hold([], 1.0)
	say(h.z == t.house.h and t.f.foes.size() == 3 and t.busy(), "E: on the roof, with three men")
	await hold([KEY_E], 0.1)
	await hold([KEY_N], 0.1)
	say(not g.night_on, "no night in the middle of it")
	var won := false
	for i in 4: # (the player here is no master)
		won = await brawl(70.0, t.f)
		print("      ", t.f.done, ", ", t.f.taken, " blows taken")
		if won:
			break
		await hold([], 4.0, func(): return h.z == 0.0)
		await hold([], 0.8)
		say(h.z == 0.0 and t.f.foes.is_empty() and h.act == "" and g.at_hand() == "trial", "lost: back at the portal in the street")
		await hold([KEY_E], 0.1)
		await hold([], 1.0)
	say(won, "she beats them")
	await hold([], 1.5)
	g.work.place = ""
	var b: Array = g.street.city.d.portal.bell
	g.fight.house = t.house
	say(await go_to(h, Vector2(b[0], b[1] + 3), 12.0) and t.hand().begins_with("ring"), "to the bell")
	await hold([], 0.6)
	await hold([KEY_E], 0.1)
	await hold([], 0.5)
	say(t.f.foes.size() == 3 and t.f.standing() == 3, "three more")
	await hold([], 30.0, func(): return t.f.act == "down")
	await hold([], 4.0, func(): return h.z == 0.0)
	await hold([], 0.8)
	say(h.z == 0.0 and t.f.foes.is_empty() and absf(h.x - q[0]) < 3.0, "she does nothing, and loses: the street again")
	await hold([KEY_E], 0.1)
	await hold([], 1.0)
	h.put(t.house.x1 + 14.0, h.y, h.z) # (off the roof)
	await hold([], 9.0, func(): return t.f.foes.is_empty())
	say(t.f.foes.is_empty() and h.z < 60.0, "she jumps off: they are gone after a while")
	say(JSON.stringify(g.saves.data()) == kept and g.queue.is_empty() and g.story.sent.is_empty(), "nothing lost, nothing learned, nothing told")
