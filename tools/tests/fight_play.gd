extends SceneTree
# Fights, played inside the game by real key and mouse events (gfight.js starts it and counts the PASS and FAIL lines).
#   godot --headless [--fixed-fps 60] --path godot -s ABSOLUTE/tools/tests/fight_play.gd -- --native --test --quiet --part=rules|roofs|story|real
var g: Node
var F: Node
var B: Node
var part := "rules"
var turns: Array = []


func _initialize() -> void:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--part="): part = a.trim_prefix("--part=")
	_go.call_deferred()


func ok(c: bool, m: String) -> void:
	print(("PASS " if c else "FAIL ") + m)


func steps(n: int) -> void:
	for i in n: await physics_frame


func secs(s: float) -> void: # (of the game's own time)
	var t: float = F.clock
	while F.clock - t < s: await physics_frame


func key(k: Key, down: bool) -> void:
	var e := InputEventKey.new()
	e.physical_keycode = k
	e.keycode = k
	e.pressed = down
	Input.parse_input_event(e)
	Input.flush_buffered_events()


func tap(k: Key, n := 3) -> void:
	key(k, true)
	await steps(n)
	key(k, false)


var at := Vector2(640, 420)
func mouse(b: MouseButton, down: bool, p := Vector2(-1, -1)) -> void:
	var e := InputEventMouseButton.new()
	e.button_index = b
	e.pressed = down
	e.position = root.get_final_transform() * (at if p.x < 0 else p)
	e.global_position = e.position
	Input.parse_input_event(e)
	Input.flush_buffered_events()


func move(by: Vector2) -> void:
	var e := InputEventMouseMotion.new()
	e.position = root.get_final_transform() * (at + by)
	e.global_position = e.position
	e.relative = by
	Input.parse_input_event(e)
	Input.flush_buffered_events()


func click(n := 3) -> void:
	mouse(MOUSE_BUTTON_LEFT, true)
	await steps(n)
	mouse(MOUSE_BUTTON_LEFT, false)


func n(what: String) -> int:
	return int(F.log.get(what, 0))


func when(what: String) -> float: # (the last time it happened)
	for i in range(F.stamps.size() - 1, -1, -1):
		if F.stamps[i][0] == what: return F.stamps[i][1]
	return -1.0


func f0() -> Dictionary:
	return F.foes[0]


## A man up there, she before him, he does nothing by himself.
var kinds: Array = ["common"]
func ring(lot := "sushi", d := 1.2, still := true, kind_away := false) -> Dictionary:
	key(KEY_W, false); key(KEY_A, false); key(KEY_S, false); key(KEY_D, false); key(KEY_SHIFT, false)
	mouse(MOUSE_BUTTON_LEFT, false); mouse(MOUSE_BUTTON_RIGHT, false)
	g.story.waiting = false
	F.gang.only = kinds
	F.gang.chance = -1.0
	g.rescues.spawn("threatened", lot, true)
	F.still = still
	F.luck = -1.0
	F.act = ""
	F.breath = 4.0
	F._safe = 0.0
	F._quiet = 9.0
	F._parry_ok = true
	F._last_guard = 9.0
	F._chain_t = 9.0
	F._buf = {}
	g.pk = ""
	g.vy = 0.0
	g.down_t = 0.0
	g.on_ground = true
	var f := f0()
	if not kind_away:
		var c: Vector2 = F.area.get_center()
		for q in [Vector2.ZERO, Vector2(1.5, 1), Vector2(-1.5, 1), Vector2(1.5, -1.5), Vector2(-1.5, -1.5), Vector2(0, 2), Vector2(0, -2)]:
			f.p = Vector3(c.x + q.x, F.floor_y, c.y + q.y)
			if F.clear(f.p, 0.9) and F.clear(f.p + Vector3(0, 0, d), 0.6): break
		g.hero.position = f.p + Vector3(0, 0.02, d)
		g.heading = PI
		g.yaw = 0.0
		g.fall_top = g.hero.position.y
		F._wake(f)
		F._begin(f, "circle")
		f.face = 0.0
	F.log = {}
	F.stamps = []
	await steps(4)
	return f


func _go() -> void:
	g = load("res://main.tscn").instantiate()
	root.add_child(g)
	B = root.get_node("Bridge")
	await steps(12)
	F = g.fight
	B.last_at = 1e12
	B.ever = true
	g._on_got({"native": true, "ready": true, "heroName": "Selka", "story": {"len": 10, "tail": "It was night.", "settled": true}})
	g.day.phase = "night"
	g.day.frozen = true
	g.rescues.wait = 9e9
	await steps(5)
	match part:
		"rules": await rules()
		"roofs": await roofs()
		"story": await story()
		"real": await real()
		"break": await breaks()
		"bots": await bots()
		"gang": await gangs()
		"moves": await moves()
	quit()


# ---- the rules, one by one ----
func rules() -> void:
	# nobody near: as ever
	g.hero.position = Vector3(75, -0.16, 70)
	await steps(20)
	await click(); await steps(2)
	ok(g.walk_to != null and n("strike") == 0, "no fight near: a click walks there")
	g.walk_to = null
	key(KEY_SPACE, true); await steps(4)
	ok(not g.on_ground and g.vy > 3.0 and n("dodge") == 0, "…and Space jumps")
	key(KEY_SPACE, false); await steps(60)
	mouse(MOUSE_BUTTON_RIGHT, true); await steps(5)
	ok(F.act == "" and g.hero_fig.fgt == "", "…the right button does nothing")
	mouse(MOUSE_BUTTON_RIGHT, false)
	# three in a row
	var f := await ring()
	ok(F.on() and F.engaged() and g.near_kind != "npc" and F.act == "", "a man is up there, awake: it is a fight")
	var t: float = F.clock
	await click()
	await secs(0.17)
	var first: float = when("contact") - t
	await click(); await secs(0.20); await click(); await secs(0.7)
	var names: Array = F.stamps.filter(func(s): return s[0] == "contact").map(func(s): return snappedf(s[1] - t, 0.01))
	ok(first >= 0.12 and first <= 0.18, "a punch lands %.3f s after the press" % first)
	ok(n("contact") == 3 and n("hit") == 2 and n("he_blocks") == 1 and f.st == "guard", "three clicks, a row of three: %s; two get through, then his arms are up (hp %.1f)" % [str(names), f.hp])
	f = await ring()
	F._begin(f, "parried", 1.25)
	await click(); await secs(0.37); await click(); await secs(0.20); await click(); await secs(0.7)
	ok(n("hit") == 3 and n("he_blocks") == 0 and F.TYPES.common.hp - f.hp > 3.1, "…when he is open the whole row lands (-%.1f)" % (F.TYPES.common.hp - f.hp))
	# nobody is kept against a wall, or kicked over and over, until he drops
	f = await ring("sushi", 1.2, false)
	F.luck = 0.5
	for i in 4:
		F._kicks += 1.0
	F._strike("Fight_Kick"); await steps(2)
	ok(f.st == "slip", "a fifth kick in a row: he steps out of the way")
	await secs(0.7)
	ok(n("slips") == 1 and n("hit") == 0 and f.st in ["close", "blow"], "…it misses, and he is at her (%s)" % f.st)
	# early presses are kept
	f = await ring()
	await click(1); await steps(3); await click(1); await secs(0.6)
	ok(n("contact") == 2, "a second click 0.08 s after the first still comes (%d blows)" % n("contact"))
	# reach
	f = await ring("sushi", 2.1)
	var z0: float = g.hero.position.z
	await click(); await secs(0.3)
	ok(n("hit") == 1 and absf(g.hero.position.z - z0) > 0.8 and absf(g.hero.position.z - z0) <= 1.25, "from 2.1 m away she slides %.2f m and reaches him" % absf(g.hero.position.z - z0))
	f = await ring("sushi", 3.6)
	await click(); await secs(0.3)
	ok(n("contact") == 1 and n("hit") == 0, "from 3.6 m it does not reach")
	# the kick
	f = await ring()
	F._begin(f, "guard", 9.0)
	t = F.clock
	mouse(MOUSE_BUTTON_LEFT, true); await secs(0.65); mouse(MOUSE_BUTTON_LEFT, false)
	ok(n("guard_broken") == 1 and n("he_blocks") == 1 and F._hold_t < 0.0, "held: a punch (he blocks it), then the kick, which breaks his guard (lands after %.2f s) %s %s %s" % [when("guard_broken") - t, F.log, f.st, F.act])
	ok(f.st in ["hit", "dazed"] and f.open, "…and he is open")
	# …and his guard against fists: after two he answers
	f = await ring()
	F._begin(f, "guard", 9.0)
	await click(); await secs(0.2); await click(); await secs(0.25)
	await secs(0.75)
	ok(n("he_blocks") == 2 and n("hit") == 0 and f.st in ["circle", "close"] and f.gap <= 0.0, "fists on his guard do nothing, and then it is his turn (%s %s %.2f)" % [F.log, f.st, f.gap])
	# dragging
	f = await ring()
	var yaw0: float = g.yaw
	mouse(MOUSE_BUTTON_LEFT, true); await steps(2)
	for i in 10:
		move(Vector2(6 * (i + 1), 0)); await steps(3)
	mouse(MOUSE_BUTTON_LEFT, false, at + Vector2(60, 0)); await secs(0.4)
	ok(absf(g.yaw - yaw0) > 0.25 and n("strike") == 1 and g.walk_to == null, "dragging with the left turns the camera (%.2f), one punch, no kick, no walking" % (g.yaw - yaw0))
	f = await ring()
	yaw0 = g.yaw
	mouse(MOUSE_BUTTON_RIGHT, true); await steps(3)
	for i in 10:
		move(Vector2(-6 * (i + 1), 0)); await steps(2)
	ok(F.act == "guard" and absf(g.yaw - yaw0) > 0.25, "with the right button she guards, and the camera turns too")
	await click(); await secs(0.05)
	ok(n("strike") == 1, "…a punch out of the guard")
	await secs(0.5)
	ok(F.act == "guard" and not g.drag.is_empty(), "…and back into it, the camera still in hand")
	mouse(MOUSE_BUTTON_RIGHT, false); await steps(3)
	ok(F.act == "", "let go: the guard is down")
	# his blows
	for w in [["Fight_Hook", 0.45, "blocked", "held early: the blow is weak"], ["Fight_Hook", 0.10, "parry", "raised 0.1 s before it lands: turned aside"], ["Fight_Straight", 0.17, "parry", "…0.17 s before, too"], ["Fight_Hook", 0.26, "blocked", "…0.26 s is too early for that"], ["Fight_Kick", 0.10, "hurt", "red goes through the guard"]]:
		f = await ring()
		F._blow(f, w[0])
		while f.t < f.warn - float(w[1]) - 0.008: await physics_frame
		mouse(MOUSE_BUTTON_RIGHT, true)
		while not f.landed and f.st == "blow": await physics_frame
		await steps(2)
		var lost: float = 4.0 - F.breath
		ok(n(w[2]) == 1 and (lost == 0.0 if w[2] == "parry" else (lost < 0.3 if w[2] == "blocked" else lost > 1.0)), "%s (breath -%.2f, he: %s)" % [w[3], lost, f.st])
		if w[2] == "parry":
			await secs(0.12)
			mouse(MOUSE_BUTTON_RIGHT, false)
			var hp0: float = f.hp
			await click(); await secs(0.3)
			ok(f.hp < hp0 - 1.0, "…and he is open to more (%.2f)" % (hp0 - f.hp))
		mouse(MOUSE_BUTTON_RIGHT, false)
	# tapping the guard over and over is no parry
	f = await ring()
	F._blow(f, "Fight_Hook")
	while f.st == "blow" and not f.landed:
		mouse(MOUSE_BUTTON_RIGHT, true); await steps(4); mouse(MOUSE_BUTTON_RIGHT, false); await steps(3)
	await steps(2)
	ok(n("parry") == 0, "drumming on the button parries nothing")
	# dodging
	for w in [[KEY_A, "left"], [KEY_D, "right"], [KEY_S, "back"], [0, "back (no key)"]]:
		f = await ring()
		F._blow(f, "Fight_Kick")
		while f.t < f.warn - 0.12: await physics_frame
		var p0: Vector3 = g.hero.position
		if w[0]: key(w[0], true)
		await tap(KEY_SPACE)
		if w[0]: key(w[0], false)
		await secs(0.45)
		var by: Vector3 = g.hero.position - p0
		var right: bool = {"left": by.x < -0.6, "right": by.x > 0.6}.get(w[1], by.z > 0.9)
		ok(n("hurt") == 0 and n("dodge") == 1 and right and g.on_ground, "red: dodged %s (%.1f, %.1f)" % [w[1], by.x, by.z])
	# too early a dodge does not help for ever
	f = await ring("sushi", 1.0)
	F._blow(f, "Fight_Hook")
	await secs(0.01); await tap(KEY_SPACE); await secs(1.0)
	ok(n("dodge") == 1, "one Space, one dodge")
	# a dodge out of a punch, only after it has landed
	f = await ring()
	await click(1); await steps(2); await tap(KEY_SPACE); await secs(0.3)
	ok(n("contact") == 1 and n("dodge") == 1 and when("dodge") > when("contact"), "a punch that is on its way is not taken back; the dodge comes right after it (%.2f s)" % (when("dodge") - when("contact")))
	# jumping
	f = await ring()
	key(KEY_SHIFT, true); key(KEY_SPACE, true); await steps(4)
	ok(not g.on_ground and g.vy > 3.0 and n("dodge") == 0, "Shift + Space jumps, also in a fight")
	key(KEY_SPACE, false); key(KEY_SHIFT, false); await secs(1.0)
	ok(F.on() and g.on_ground, "…and it goes on")
	# warnings
	F.data.level = 0.0
	var ws: Array = []
	for lv in [-1.0, 0.0, 1.0]:
		F.data.level = lv
		ws.append([snappedf(F.warn_time(false), 0.01), snappedf(F.warn_time(true), 0.01)])
	F.data.level = 0.0
	ok(ws.all(func(w): return w[0] > 0.449 and w[0] < 0.701 and w[1] > 0.449 and w[1] < 0.701), "warnings last 0.45 to 0.7 s (white, red; easier to harder): %s" % str(ws))
	# breath
	f = await ring()
	F._hurt(2.0); await secs(3.0)
	var b3: float = F.breath
	await secs(3.0)
	ok(b3 == 2.0 and F.breath > 2.8, "four seconds without a blow and she gets her breath back (%.1f, %.1f)" % [b3, F.breath])
	ok(F.view.dark.visible, "…the picture is dark at its edges meanwhile")
	# against something solid
	f = await ring()
	var box := StaticBody3D.new()
	var cs := CollisionShape3D.new()
	var bs := BoxShape3D.new()
	bs.size = Vector3(3, 2, 0.5)
	cs.shape = bs
	box.add_child(cs)
	g.add_child(box)
	box.global_position = f.p + Vector3(0, 1, -1.0)
	await steps(2)
	F._strike("Fight_Kick"); await secs(0.55)
	ok(n("dazed") == 1 and f.st == "dazed", "kicked against something solid he is dazed")
	await secs(0.1); F._strike("Fight_Kick"); await secs(0.55)
	ok(n("dazed") == 1, "…but not again at once")
	box.queue_free()
	# the end of it
	f = await ring()
	f.hp = 0.5
	await click(); await secs(0.4)
	ok(f.st == "down" and F.ended == "down" and not F.on() and n("won") == 1, "the last blow: he is down, the fight is over")
	g.walk_to = null
	await secs(0.5); await click(); await steps(3)
	ok(g.walk_to != null, "…and a click walks again")
	f = await ring()
	f.hp = 2.2
	F.luck = 0.1
	await click(); await secs(0.4)
	ok(f.st == "giveup" and F.ended == "gone", "…or he has had enough")
	await secs(4.6)
	ok(f.st == "leave" and absf(f.pace) > 0.5, "…gets up and limps away")
	f.t = 30.0
	g.hero.position = Vector3(75, 0, 112); await secs(3.0)
	ok(F.foes.is_empty() and not g.people.has("foe.0"), "…and is gone when nobody looks")
	# writing, books, the story's panel
	f = await ring()
	g._story_open(); await steps(3)
	var r: Rect2 = g.story_log.get_global_rect()
	mouse(MOUSE_BUTTON_LEFT, true, r.get_center()); await steps(3); mouse(MOUSE_BUTTON_LEFT, false, r.get_center()); await steps(3)
	r = g.story_input.get_global_rect()
	mouse(MOUSE_BUTTON_LEFT, true, r.get_center()); await steps(3); mouse(MOUSE_BUTTON_LEFT, false, r.get_center()); await steps(3)
	ok(n("strike") == 0 and g.story_input.has_focus(), "a click in the story or its line is no punch")
	key(KEY_SPACE, true); await steps(2); key(KEY_SPACE, false)
	ok(n("dodge") == 0, "…and Space in the line is a space")
	g.story_input.release_focus()
	g.story_panel.visible = false
	g.known.toggle(); await steps(2); await click(); await steps(2)
	ok(n("strike") == 0, "with the book of people open neither")
	if g.known.is_open(): g.known.toggle()
	# the prompt and E
	g.hero.position = g.rescues.cur.pos + Vector3(0.8, 0.05, 0.5); await steps(4)
	g._near()
	ok("Take" in F.gang.prompt(), "beside the one she came for: \"%s\"" % F.gang.prompt())
	F._on = false
	F.gang.mood = "no"
	g._act()
	ok(g.rescues.cur.st == "calling" and "standing" in g.flash_text, "…speaking with him has to wait: \"%s\"" % g.flash_text)
	F._on = true
	# the town built anew in the middle of it (V, or her name comes in)
	f = await ring()
	g._start_native(); await steps(4)
	ok(F.foes.size() == 1 and g.people.has("foe.0") and g.people.has("rescue") and F.on(), "the town built anew: both are still there")
	g.rescues.toggle(); await steps(3)
	ok(F.foes.is_empty() and not F.on() and g.rescues.cur.is_empty(), "R: the call is off, and so is the fight")
	g.rescues.toggle()
	# runs and dates
	g.courses.begin(0); await steps(5)
	g.hero.position = F.dummy.position + Vector3(-1.2, 0.05, 0); await steps(5)
	ok(F.foes.is_empty() and not F.engaged(), "a run against the clock past the dummy: no fight")
	g.courses.stop(); await steps(3)
	for i in 4:
		g.dates.st = "on"; g.dates.key = "hugo"
		await steps(1)
	ok(F.foes.is_empty(), "out with someone: the dummy does nothing")
	g.dates.st = ""; g.dates.key = ""
	# the dummy
	F.data.taught = false
	F.still = false
	F.log = {}
	g.hero.position = Vector3(83.0, 10.8, 65.0); await steps(10)
	g.hero.position = F.dummy.position + Vector3(-1.2, 0.05, 0); g.heading = PI / 2.0; g.yaw = PI / 2.0
	await steps(6)
	var texts: Array = [F.teaching()]
	ok(F.lesson == 0 and F.engaged() and not F.on(), "beside the dummy the first time: \"%s\"" % texts[0])
	for i in 3:
		await click(); await secs(0.21)
	await steps(3)
	ok(F.lesson == 1, "three punches: the next (\"%s\")" % F.teaching())
	await secs(0.5)
	mouse(MOUSE_BUTTON_LEFT, true); await secs(0.7); mouse(MOUSE_BUTTON_LEFT, false)
	ok(F.lesson == 2, "a kick: the next (\"%s\")" % F.teaching())
	var d: Dictionary = F.foes[0]
	for i in 900:
		if d.st == "blow" and d.t > d.warn - 0.1 and not d.landed: break
		await physics_frame
	ok(d.blow == "high", "its upper arm swings (white, warned %.2f s before)" % d.warn)
	mouse(MOUSE_BUTTON_RIGHT, true); await secs(0.2); mouse(MOUSE_BUTTON_RIGHT, false)
	ok(n("parry") == 1 and F.lesson == 3, "turned aside: the next (\"%s\")" % F.teaching())
	for i in 900:
		if d.st == "blow" and d.blow == "low" and d.t > d.warn - 0.1 and not d.landed: break
		await physics_frame
	key(KEY_A, true); await tap(KEY_SPACE); key(KEY_A, false); await secs(0.4)
	ok(n("dodged") == 1 and F.lesson == 4, "the lower one (red) dodged: \"%s\"" % F.teaching())
	g.hero.position = F.dummy.position + Vector3(-1.2, 0.05, 0)
	await secs(4.0)
	ok(F.lesson == -1 and F.data.taught, "…and that was it; it does not teach again")
	F.breath = 4.0
	d = F.foes[0] if not F.foes.is_empty() else {}
	for i in 1500:
		if n("dummy_past") >= 2: break
		await physics_frame
	ok(n("dummy_past") >= 2 and F.breath == 4.0 and n("hurt") == 0, "it swings at her (%d times), and never hurts" % n("dummy_past"))
	key(KEY_S, true); key(KEY_SHIFT, true); await secs(1.2); key(KEY_S, false); key(KEY_SHIFT, false)
	ok(F.foes.is_empty() and F.teaching() == "", "walking off ends it")


# ---- nobody falls, on any of the roofs ----
func roofs() -> void:
	var used: Array = []
	for lot in g.rescues.LOW + g.rescues.HIGH:
		var fine := 0
		for i in 6:
			if g.rescues.fight_ok(lot): fine += 1
		if fine > 0: used.append(lot)
	ok(used.size() >= 8 and not used.has("home") and not used.has("bar"), "roofs with room for a fight: %s" % ", ".join(used))
	var worst := []
	var edges := 0
	var dazes := 0
	for lot in used:
		var f := await ring(lot)
		var bad := 0
		F.log = {}
		var b: Dictionary = g.rescues._box(lot)
		for i in 200:
			f.hp = 7.5
			f.asked = true
			f.edge_ok = 0.0
			var a := randf() * TAU
			# (from anywhere on the roof, any way: a kick for him, a blow for her)
			var from := Vector3(randf_range(F.area.position.x + 0.5, F.area.end.x - 0.5), F.floor_y, randf_range(F.area.position.y + 0.5, F.area.end.y - 0.5))
			if not F.clear(from, 0.4): continue
			f.p = from
			F._begin(f, "hit", 0.95)
			f.v = Vector3(sin(a), 0, cos(a)) * 1.7 * 9.0
			var h: Vector3 = from + Vector3(sin(a + 2.0), 0, cos(a + 2.0)) * 0.9
			h = F._clamp(h, 0.5)
			if F.clear(h, 0.4):
				g.hero.position = h + Vector3(0, 0.02, 0)
				g.on_ground = true
				F._start("hit")
				F._hv = Vector3(sin(a + 1.0), 0, cos(a + 1.0)) * 1.2 * 9.0
			await steps(12)
			if not _on_roof(f.p, b) or absf(g.hero.position.y - F.floor_y) > 0.12 or not _on_roof(g.hero.position, b) or not g.on_ground:
				bad += 1
				if bad < 3: print("   ", lot, " he ", f.p, " she ", g.hero.position, " ground ", g.on_ground, " act ", F.act, " from ", from)
			F.act = ""
		edges += n("edge")
		dazes += n("dazed")
		if bad > 0: worst.append("%s %d" % [lot, bad])
		# where he falls in the end: all of him on the roof
		for i in 12:
			f.p = Vector3(randf_range(F.area.position.x + 0.45, F.area.end.x - 0.45), F.floor_y, randf_range(F.area.position.y + 0.45, F.area.end.y - 0.45))
			if not F.clear(f.p): continue
			var spot: Array = F._room(f.p, randf() * TAU)
			for s in [-0.9, 0.0, 0.9]:
				var q: Vector3 = spot[0] + Vector3(sin(spot[1]), 0, cos(spot[1])) * s
				if not _on_roof(q, b) or not F.clear(q, 0.15): worst.append("%s lying %s" % [lot, q])
	ok(worst.is_empty(), "200 shoves on each of them, him and her: nobody falls (%s)" % (", ".join(worst) if worst.size() else "he tottered at the edge %d times, was thrown against something %d times" % [edges, dazes]))
	# he finds his way to her round what stands there, wherever the two of them are
	var lost_way: Array = []
	for lot in used:
		var f := await ring(lot, 1.2, false)
		for i in 14:
			var a := Vector3.ZERO
			var b := Vector3.ZERO
			for q in 200:
				a = Vector3(randf_range(F.area.position.x + 0.5, F.area.end.x - 0.5), F.floor_y, randf_range(F.area.position.y + 0.5, F.area.end.y - 0.5))
				b = Vector3(randf_range(F.area.position.x + 0.5, F.area.end.x - 0.5), F.floor_y, randf_range(F.area.position.y + 0.5, F.area.end.y - 0.5))
				if F.clear(a) and F.clear(b) and F._flat(a - b) > 2.0 and F._flat(a - b) < 6.5 and F._flat(b - f.to) > 1.5 and F._flat(a - f.to) > 1.5: break
			f.p = a
			g.hero.position = b + Vector3(0, 0.02, 0)
			g.on_ground = true
			F.act = ""
			F.breath = 4.0
			f.gap = 0.0
			f.round = 0.0
			F._begin(f, "circle")
			var t: float = F.clock
			while F.clock - t < 7.0 and f.st != "blow": await physics_frame
			if f.st != "blow": lost_way.append("%s %s to %s, now %s" % [lot, a, b, f.p])
			while f.st == "blow": await physics_frame
	ok(lost_way.is_empty(), "he finds his way round the blocks to her, 14 times on each (%s)" % ("; ".join(lost_way) if lost_way.size() else "never longer than 7 s"))
	# beaten, he limps off to a corner, and is not stopped by a block on the way
	var stopped: Array = []
	for lot in used:
		for i in 3:
			var f := await ring(lot)
			for q in 200:
				f.p = Vector3(randf_range(F.area.position.x + 0.5, F.area.end.x - 0.5), F.floor_y, randf_range(F.area.position.y + 0.5, F.area.end.y - 0.5))
				if F.clear(f.p) and F._flat(f.p - f.to) > 1.5: break
			F._begin(f, "giveup", 0.1)
			F._lie(f)
			var t: float = F.clock
			while F.clock - t < 24.0 and not F.foes.is_empty() and not (f.st == "leave" and F._flat(f.p - f.out) < 0.4):
				f.seen = 0.0
				await physics_frame
			if f.st != "leave" or F._flat(f.p - f.out) >= 0.4: stopped.append("%s %s at %s, for %s, by %s, the one he had %s" % [lot, f.st, f.p, f.out, f.get("via"), f.to])
	ok(stopped.is_empty(), "limping off he gets to a corner, three times on each (%s)" % "; ".join(stopped))
	# she may jump off if she wants to
	var f2 := await ring("sushi")
	g.hero.position = Vector3(F.area.position.x + 0.5, F.floor_y + 0.02, F.area.get_center().y)
	g.yaw = -PI / 2.0
	key(KEY_W, true); await secs(0.8)
	ok(_on_roof(g.hero.position, g.rescues._box("sushi")) and g.on_ground, "walking at the edge she stops at it")
	key(KEY_SHIFT, true); await secs(0.5)
	ok(_on_roof(g.hero.position, g.rescues._box("sushi")), "…running too")
	await tap(KEY_SPACE, 20); await secs(1.2)
	key(KEY_W, false); key(KEY_SHIFT, false)
	ok(g.hero.position.y < F.floor_y - 2.0, "…with Shift + Space she jumps off (y %.1f)" % g.hero.position.y)
	g.down_t = 0.0
	await secs(8.0)
	ok(F.ended == "left" and not F.on() and f2.st in ["back", "threat"] and g.rescues.cur.st == "calling", "away for eight seconds: it is over with nobody the winner, he goes back to the other man")
	# the ways up and the runs are as they were: the ridge of her roof
	g.fight.clear_all(); g.rescues._remove()
	await secs(3.0)
	g.hero.position = Vector3(84.9, 10.8, 72.0); g.heading = PI; g.go_speed = 0.0; g.go_dir = Vector3.ZERO; g.vy = 0.0
	g.yaw = 0.0
	key(KEY_W, true); await secs(2.0); key(KEY_W, false)
	ok(g.hero.position.z < 63.5 and absf(g.hero.position.y - g.street.DECK_Y) < 0.1 and F.foes.is_empty(), "along the ridge from the bakery she walks onto the platform, past the dummy (%.1f, %.1f, %.2f)" % [g.hero.position.x, g.hero.position.z, g.hero.position.y])


func _on_roof(p: Vector3, b: Dictionary) -> bool:
	return p.x > float(b.x1) and p.x < float(b.x2) and p.z > float(b.z1) and p.z < float(b.z2)


# ---- what the story and the books hear ----
func sent() -> Array:
	var got: Array = B.events.filter(func(e): return str(e.t) == "turn")
	B.events = []
	return got


func fits(e: Dictionary) -> bool:
	return str(e.event).length() <= 260 and str(e.about).length() <= 900


func story() -> void:
	# how often, and never the first
	g.rescues.book = []
	var firsts := 0
	for i in 120:
		g.rescues.spawn("", "", true)
		firsts += 1 if g.rescues.cur.kind == "threatened" else 0
	ok(firsts == 0, "the first call of a story is never a fight")
	g.rescues.book = [{"n": "A B", "look": "x", "kind": "stuck", "lot": "home", "note": "stuck on the roof of Home", "end": "met"}]
	var many := 0
	var flags := {}
	var same := 0
	g.npc_files = {}
	for q in ["casual", "floral", "notie", "khaki", "suit"]:
		g.npc_files[q] = "/x/npc/%s.glb" % q
		g.npc_files["thug_" + q] = "/x/npc/thug_%s.glb" % q
	for i in 600:
		g.rescues.spawn("", "", true)
		if g.rescues.cur.kind == "threatened":
			many += 1
			flags[g.flash_text] = 1
			if g._npc_file("rescue").get_file() == F.body + ".glb" or not F.file("foe.0").get_file().begins_with("thug_"): same += 1
			if g.rescues.cur.lot in ["home", "bar"]: same += 1000
	ok(many > 150 and many < 250, "of 600 later ones %d are" % many)
	ok(flags.size() == 1 and "not alone" in flags.keys()[0], "…with a hint: \"%s\"" % flags.keys()[0])
	ok(same == 0, "he never looks like the man he threatens, and never stands on a roof that slopes")
	g.npc_files = {}
	# won: one turn, when she speaks to him
	for how in ["down", "gone"]:
		g.story.waiting = false
		var money: int = g.work.money
		var f := await ring("sushi")
		sent()
		F.hits_taken = 0 if how == "down" else 2
		if how == "down": F._finish(f)
		else: F._give_up(f)
		await secs(1.0)
		ok(sent().is_empty(), "won (%s): the story hears nothing yet" % how)
		var got0: float = g.traits.data.p.courage
		g.traits.data.day = 0
		g.hero.position = g.rescues.cur.pos + Vector3(0.7, 0.05, 0.4); await steps(3)
		g._near(); g._act(); await steps(400)
		var s := sent()
		ok(s.size() == 1 and fits(s[0]) and ("knocked him out" if how == "down" else "limped away") in s[0].about and F.MEN[F.body][0] in s[0].about, "E: one turn (%d / %d): %s | %s" % [s[0].event.length(), s[0].about.length(), s[0].event, s[0].about] if s.size() else "E: no turn")
		ok(g.rescues.book[-1].kind == "threatened" and g.rescues.book[-1].end == "met" and g.traits.data.p.courage > got0 and g.work.money == money, "…it is in the record, it takes courage, and brings no money")
		var key_: String = "n:" + str(g.rescues.cur.n) if not g.rescues.cur.has("res") else str(g.rescues.cur.res)
		ok("threatened" in g.known.facts(key_), "…and in her book: %s" % g.known.facts(key_))
	# lost, with so much on her
	for w in [[0, 0], [800, 800], [4000, 1000], [12000, 2400], [60000, 5000]]:
		g.story.waiting = false
		var f := await ring("grill")
		g.work.money = w[0]
		sent()
		var nights: int = g.day.night.get("lost", 0)
		var p0: Vector3 = g.hero.position
		F._hurt(9.0)
		await secs(0.5)
		var lying: bool = F.act == "down" and g.work.money == w[0]
		await secs(3.0); await steps(4)
		var s := sent()
		ok(lying and g.work.money == w[0] - w[1] and F.foes.is_empty() and g.rescues.cur.is_empty() and s.size() == 1 and fits(s[0]) and (("¥" in s[0].about) == (w[1] > 0)) and int(g.day.night.get("lost", 0)) == nights + 1,
			"lost with %s on her: %s is taken, both are gone, one turn (%d / %d)" % [g.work.yen(w[0]), g.work.yen(w[0] - g.work.money), s[0].event.length() if s.size() else 0, s[0].about.length() if s.size() else 0])
		if w[0] in [0, 4000] and s.size(): print("   ", s[0].event, " | ", s[0].about)
		ok(Vector2(g.hero.position.x - p0.x, g.hero.position.z - p0.z).length() < 3.0 and absf(g.hero.position.y - p0.y) < 0.2 and g.rescues.book[-1].end == "lost" and F.act == "" , "…she comes round on the same roof")
	g.story.waiting = false
	await secs(3.0)
	ok(sent().is_empty() and g.roof_now == "grill", "…and nothing more is told of that roof")
	ok("beaten, and robbed on 4 of them" in g.day._beaten(), "the night's summary knows, and calls nothing robbed when she had nothing: %s" % g.day._beaten())
	var n0: Dictionary = g.day.night.duplicate()
	g.day.night["lost"] = 1; g.day.night["robbed"] = 0
	var plain: String = g.day._beaten()
	g.day.night["robbed"] = 1
	ok(plain == " On one of the roofs she was beaten." and g.day._beaten() == " On one of the roofs she was beaten and robbed.", "…for one roof:%s /%s" % [plain, g.day._beaten()])
	g.day.night = n0
	ok("lost the fight" in g.rescues._before(), "…and the next one she comes to:%s" % g.rescues._before())
	ok(float(F.data.level) < -0.9 and int(F.data.lost) == 5, "…it has become a little easier (%.2f)" % float(F.data.level))
	g.down_t = 0.0
	# not won and gone; not even begun; freed and not spoken to
	for how in ["left", "", "down"]:
		g.story.waiting = false
		var f := await ring("sushi")
		sent()
		if how == "left":
			g.hero.position = Vector3(75, 0, 100); F._away = 7.9; await secs(0.4)
		elif how == "down":
			F._finish(f)
		else:
			F._on = false
			F.ended = ""
		g.hero.position = Vector3(75, 0, 103)
		g.on_ground = true
		await steps(3)
		g.rescues.cur.left = 0.0
		await steps(8)
		var s := sent()
		ok(s.size() == 1 and fits(s[0]) and g.rescues.cur.is_empty() and F.foes.is_empty() and g.rescues.book[-1].end == "missed" and s[0].event.begins_with({"left": "go up to", "": "hear a man", "down": "beat a man"}[how]), "nobody speaks to him (%s): %s | %s" % [how if how != "" else "she never went", s[0].event if s.size() else "-", s[0].about if s.size() else "-"])
	# to bed meanwhile
	var f3 := await ring("sushi")
	F._on = false
	g.rescues.drop_unanswered()
	ok(F.foes.is_empty() and g.rescues.book[-1].end == "missed" and f3 != null, "to bed while he calls: both are gone")
	# kept with the story
	F.data = {"level": -0.4, "taught": true, "won": 2, "lost": 1}
	g.bonds._put()
	F.take({})
	ok(not F.data.taught, "another story begins at the beginning")
	F.take(g.bonds.store.get_value(g.bonds.sid, "fight", {}))
	ok(F.data.taught and is_equal_approx(F.data.level, -0.4), "…and this one is kept (in %s)" % g.bonds.sid)
	# what Officer Hara has seen
	g.known.meet("daigo"); g.bonds.of("daigo").trust = 3
	var two := 0
	for i in 60:
		g.story.waiting = false
		g.bonds.cur = {}
		g.rescues.book = [{"n": "A B", "look": "x", "kind": "stuck", "lot": "home", "note": "x", "end": "met"}]
		g.favours.ask_daigo("daigo")
		if g.rescues.next_kind == "threatened":
			two += 1
			if not "not among friends" in g.flash_text: two = -999
	g.rescues.next_lot = ""; g.rescues.next_kind = ""
	ok(two > 6 and two < 36, "Officer Hara: %d of 60 times he has seen two men" % two)


# ---- all that can come between ----
func told() -> int:
	return sent().size() + g.work.queue.size()


func breaks() -> void:
	g.work.money = 10000
	# lying there: no key gets her up, and nothing is taken twice
	var f := await ring()
	sent()
	F._hurt(9.0)
	await secs(0.3)
	var p0: Vector3 = g.hero.position
	await tap(KEY_SPACE); await tap(KEY_Q); await tap(KEY_E); await tap(KEY_R); await tap(KEY_C); await click(); await click()
	key(KEY_SHIFT, true); await tap(KEY_SPACE); key(KEY_SHIFT, false); await tap(KEY_F); await tap(KEY_G)
	ok(F.act == "down" and g.on_ground and F._flat(g.hero.position - p0) < 1.3 and absf(g.hero.position.y - p0.y) < 0.1 and g.rescues.on and not F.foes.is_empty(), "beaten: no key gets her up, off the roof or out of it (%s, moved %.1f)" % [F.act, F._flat(g.hero.position - p0)])
	await secs(4.0)
	ok(F.act == "" and g.work.money == 8000 and told() == 1 and n("lost") == 1, "…it is taken once and told once (%d)" % g.work.money)
	await secs(1.5); await click(); await steps(3)
	ok(g.walk_to != null, "…and she walks again")
	g.walk_to = null
	# just hit: no jumping out of it
	f = await ring()
	F._blow(f, "Fight_Hook")
	while n("hurt") == 0 and f.st == "blow": await physics_frame
	await steps(8)
	await tap(KEY_Q); key(KEY_SHIFT, true); await tap(KEY_SPACE); key(KEY_SHIFT, false)
	ok(F.act == "hit" and g.on_ground and g.dash_left <= 0.0, "just hit she neither jumps nor dashes out of it")
	# another story is opened: in the fight, and while she lies there
	for down in [false, true]:
		f = await ring()
		sent()
		if down:
			F._hurt(9.0); await secs(0.4)
		var m: int = g.work.money
		F.take({})
		await secs(3.5)
		ok(F.foes.is_empty() and not F.on() and F.act == "" and g.rescues.cur.is_empty() and g.work.money == m and told() == 0 and not g.people.has("foe.0") and int(F.data.lost) == 0, "another story is opened %s: it is over, nothing taken, nothing told" % ("while she lies there" if down else "in the middle of it"))
	g.down_t = 0.0
	# the window loses the keys and the mouse while the guard is up
	f = await ring("sushi", 1.6, false)
	mouse(MOUSE_BUTTON_RIGHT, true); await steps(5)
	var up: bool = F.act == "guard"
	F.notification(Node.NOTIFICATION_APPLICATION_FOCUS_OUT)
	F.log = {}
	await secs(4.0)
	ok(up and not F._holds and n("his") == 0 and F.breath == 4.0, "another window in front: the guard is down, and he waits")
	mouse(MOUSE_BUTTON_RIGHT, false)
	F.notification(Node.NOTIFICATION_APPLICATION_FOCUS_IN)
	await secs(5.0)
	ok(n("his") > 0, "…back again, and it goes on")
	# her book
	f = await ring("sushi", 1.6, false)
	await tap(KEY_K); await secs(1.0)
	F.log = {}
	await secs(4.0)
	ok(g.known.is_open() and n("his") == 0 and F.on(), "reading her book: he waits")
	await tap(KEY_ESCAPE); await steps(2)
	ok(not g.known.is_open() and F.on(), "…Esc closes it, the fight is still on")
	await tap(KEY_F); await tap(KEY_G); await tap(KEY_H); await tap(KEY_H); await tap(KEY_TAB); await tap(KEY_TAB)
	ok(F.on() and g.seated.is_empty() and not g.dates.board.is_open(), "F, G, H and Tab change nothing in it")
	# not on her feet: nothing touches her
	for how in ["heavy_t", "down_t"]:
		f = await ring()
		g.set(how, 1.2)
		F._blow(f, "Fight_Kick"); await secs(0.9)
		ok(n("hurt") == 0 and n("his") == 1, "getting over a landing (%s): his kick does nothing" % how)
		g.set(how, 0.0)
	# the story's text comes in the middle of it
	f = await ring()
	g.story_panel.visible = false
	g._on_got({"native": true, "ready": true, "heroName": "Selka", "story": {"len": 900, "tail": "It was night. A dog barked twice somewhere below the roofs, and then it was still again.", "settled": true, "new": " A dog barked twice somewhere below the roofs."}})
	await steps(3)
	ok(F.on() and not g.story_panel.visible, "text of the story arrives: nothing opens before the fight is over")
	# the link goes in the middle of it
	f = await ring()
	B.last_at = -1e9
	F._finish(f); await secs(1.0)
	g.hero.position = g.rescues.cur.pos + Vector3(0.7, 0.05, 0.4); await steps(3)
	sent()
	g._near(); g._act(); await steps(30)
	ok(g.rescues.cur.st == "calling" and told() == 0, "won without a link: he is still there to be spoken to")
	B.last_at = 1e12
	g.story.ready = true
	g.story.waiting = false
	g._near(); g._act(); await steps(400)
	ok(g.rescues.cur.st == "met" and told() == 1, "…and with it again, one turn")
	g.work.money = 10000
	f = await ring()
	B.last_at = -1e9
	F._hurt(9.0); await secs(4.5)
	ok(F.act == "" and g.work.money == 8000 and F.foes.is_empty() and g.rescues.cur.is_empty(), "lost without a link: it ends all the same")
	B.last_at = 1e12
	g.down_t = 0.0
	# off the roof and back, more than once
	f = await ring("sushi", 1.6, false)
	for i in 3:
		g.hero.position = Vector3(75, 0, 100); await secs(3.0)
		g.hero.position = Vector3(F.area.get_center().x, F.floor_y + 0.05, F.area.get_center().y); g.on_ground = true; await secs(0.8)
	ok(F.on() and F.foes.size() == 1 and f.st != "threat", "away for three seconds and back, three times: the same fight")
	# the next call
	F._finish(f); await secs(0.5)
	F.gang.only = ["common"]
	g.rescues.spawn("threatened", "grill", true); await steps(5)
	ok(F.foes.size() == 1 and F.foes[0].st == "threat" and g.people.has("foe.0") and not F.on(), "another call: a new man, fresh")


# ---- several of them, and what comes before and instead of a fight ----
func moves() -> void:
	# a flying kick, once she dares it
	F.dares = 0
	var f := await ring("sushi", 3.0)
	await fly_at()
	ok(n("fly") == 0, "a click in the air does nothing yet")
	await secs(1.0)
	F.dares = 1
	f = await ring("sushi", 3.0)
	var hp0: float = f.hp
	await fly_at()
	await secs(0.9)
	ok(n("fly") == 1 and n("hit") == 1 and hp0 - f.hp > 1.9 and g.on_ground and absf(g.hero.position.y - F.floor_y) < 0.1 and F.act == "", "a flying kick: he loses %.1f, she is on her feet again (y %.2f, %s)" % [hp0 - f.hp, g.hero.position.y - F.floor_y, F.act])
	f = await ring("sushi", 2.6)
	F._begin(f, "guard", 9.0)
	await fly_at()
	await secs(0.5)
	ok(n("guard_broken") == 1 and f.open, "…through his guard")
	F.dares = 0
	# never off a roof
	F.dares = 4
	var bad := 0
	var flew := 0
	for lot in ["sushi", "tea", "grill", "tailor", "records", "ramen", "mart"]:
		for i in 6:
			f = await ring(lot, 2.0)
			for q in 60:
				var a := Vector3(randf_range(F.area.position.x + 0.5, F.area.end.x - 0.5), F.floor_y, randf_range(F.area.position.y + 0.5, F.area.end.y - 0.5))
				var b := Vector3(randf_range(F.area.position.x + 0.5, F.area.end.x - 0.5), F.floor_y, randf_range(F.area.position.y + 0.5, F.area.end.y - 0.5))
				if F.clear(a, 0.5) and F.clear(b, 0.5) and F._flat(a - b) > 1.5 and F._flat(a - b) < 4.5:
					f.p = a
					g.hero.position = b + Vector3(0, 0.02, 0)
					break
			await fly_at(i % 2 == 1)
			await secs(1.2)
			if n("fly") == 0: continue
			flew += 1
			if absf(g.hero.position.y - F.floor_y) > 0.15 or not _on_roof(g.hero.position, g.rescues._box(lot)) or F.act == "Fight_Fly": bad += 1; print("   ", lot, g.hero.position, F.floor_y, F.act)
	ok(bad == 0 and flew > 20, "%d of them on seven roofs, half of them off a wall: always back on the roof" % flew)
	# a spin out of a parry, on all of them
	kinds = ["common", "common", "fast"]
	for d in [1, 2]:
		F.dares = d
		f = await ring()
		F.foes[1].p = g.hero.position + Vector3(1.2, 0, 0.1); F.foes[2].p = g.hero.position + Vector3(-1.0, 0, 0.7)
		for o in F.foes: F._begin(o, "circle")
		F._blow(f, "Fight_Hook")
		while f.t < f.warn - 0.1: await physics_frame
		mouse(MOUSE_BUTTON_RIGHT, true)
		while f.st == "blow" and not f.landed: await physics_frame
		await secs(0.12); mouse(MOUSE_BUTTON_RIGHT, false)
		await click(); await secs(0.4)
		if d == 1: ok(n("parry") == 1 and n("hit") == 1 and n("several") == 0, "a parry and a click: a punch")
		else: ok(n("parry") == 1 and n("several") == 1 and n("hit") == 3, "…once she dares: a kick that turns once round, on all three (%s)" % F.log)
	kinds = ["common"]
	# the sweep
	F.dares = 3
	f = await ring("sushi", 3.0)
	key(KEY_SHIFT, true); key(KEY_W, true); await secs(0.35)
	await tap(KEY_C); await secs(0.6)
	key(KEY_SHIFT, false); key(KEY_W, false)
	ok(n("sweep") == 1 and f.st == "trip" and F.on() and F.engaged(), "sliding into him takes his feet away (%s)" % f.st)
	await click(); await secs(0.3)
	ok(n("hit") == 0 and g.walk_to == null, "…who lies there is not struck, and the click does not walk")
	await secs(2.8)
	ok(f.st in ["circle", "close"], "…he gets up again (%s)" % f.st)
	F.dares = 0
	# the last blow
	f = await ring()
	f.hp = 0.5
	await click(); await secs(0.35)
	ok(F._slow > 0.0 and is_equal_approx(F._pace(), 0.3), "the blow that ends it goes slowly")
	await secs(1.4)
	ok(F._slow <= 0.0 and F._pace() == 1.0, "…for a moment")
	# by the dummy she learns it
	g.rescues._remove()
	F.data.taught = true
	F.data.moves = 0
	F.dares = 1
	F.still = false
	g.hero.position = Vector3(83.0, 10.8, 65.0); await steps(10)
	g.hero.position = F.dummy.position + Vector3(-1.3, 0.05, 0); g.heading = PI / 2.0; g.yaw = PI / 2.0
	await steps(8)
	ok("flying kick" in F.teaching(), "beside the dummy: \"%s\"" % F.teaching())
	await fly_at(); await secs(2.6)
	ok(int(F.data.moves) == 1 and F.teaching() == "" and g.on_ground and absf(g.hero.position.y - g.street.DECK_Y) < 0.1, "…done, and it is not said again (moves %d, y %.2f)" % [F.data.moves, g.hero.position.y])
	F.dares = -1


func fly_at(wall := false) -> void:
	key(KEY_SHIFT, true); key(KEY_SPACE, true); await steps(8)
	if wall: g.kick_air = true
	await click()
	key(KEY_SPACE, false); key(KEY_SHIFT, false)


func lead_up() -> Dictionary: # (she stands on the roof, a few steps from them, and they have not begun)
	g.story.waiting = false
	g.work.queue.clear()
	F.gang.only = kinds
	g.rescues.spawn("threatened", "tea", true)
	F.still = false
	F.act = ""
	F.breath = 4.0
	F.luck = -1.0
	F.log = {}
	g.down_t = 0.0
	g.go_speed = 0.0
	var f := f0()
	var c: Vector2 = F.area.get_center()
	var to := Vector3(c.x - f.p.x, 0, c.y - f.p.z).normalized()
	for d in [4.0, 4.5, 3.5, 5.0]:
		g.hero.position = f.p + to * d + Vector3(0, 0.03, 0)
		if F.clear(g.hero.position, 0.45): break
	g.fall_top = g.hero.position.y
	g.on_ground = true
	g.vy = 0.0
	await steps(5)
	return f


func gangs() -> void:
	# how many come
	var sizes := {}
	F.gang.only = []
	for won in [0, 1, 5]:
		F.data.won = won
		var c := {1: 0, 2: 0, 3: 0}
		var heavy := 0
		for i in 300:
			var k: Array = F.gang.draw(60.0)
			c[k.size()] += 1
			heavy = maxi(heavy, k.count("heavy"))
		sizes[won] = c
		if heavy > 1: ok(false, "two giants")
	ok(sizes[0][1] == 300 and sizes[1][3] == 0 and sizes[1][2] > 60 and sizes[5][3] > 40 and sizes[5][1] > 40, "how many come, after so many fights won: %s" % str(sizes))
	F.data.level = -0.9
	var c3 := 0
	for i in 200: c3 += 1 if F.gang.draw(60.0).size() == 3 else 0
	ok(c3 == 0, "…never three when it went badly for her lately")
	F.data.level = 0.0
	# on every roof there is room for three, and a way down
	var bad: Array = []
	kinds = ["heavy", "common", "fast"]
	for lot in g.rescues.LOW + g.rescues.HIGH:
		if not g.rescues.fight_ok(lot): continue
		for i in 8:
			await ring(lot, 1.2, true, true)
			if F.foes.size() != 3: bad.append(lot + " %d" % F.foes.size())
			for a in F.foes:
				if not F.clear(a.p, 0.3) or not _on_roof(a.p, g.rescues._box(lot)): bad.append(lot + " " + str(a.p))
				for b in F.foes:
					if a.id != b.id and F._flat(a.p - b.p) < 0.8: bad.append(lot + " one in the other")
			var h: Dictionary = F.gang.hatch()
			if h.is_empty(): bad.append(lot + " no hatch")
			else:
				var front: Vector3 = h.pos + Vector3(sin(h.rot), 0, cos(h.rot)) * 1.2
				if not F.clear(front) or not F._reaches(g.rescues.cur.pos, front): bad.append(lot + " hatch")
	ok(bad.is_empty(), "three of them have room on every one, and there is a way to the hatch (%s)" % ", ".join(bad))
	# they see her, and wait for what she does
	kinds = ["common", "fast"]
	var f := await lead_up()
	ok(F.gang.mood == "face" and not F.on() and F.foes.all(func(o): return o.st == "face") and "Speak to them" in F.gang.prompt(), "she walks up to them: they look at her (\"%s\")" % F.gang.prompt())
	await secs(8.0)
	ok(F.on() and n("start") == 1, "…she does nothing: they come")
	f = await lead_up()
	await click(); await steps(3)
	ok(F.on() and F.foes.all(func(o): return o.st != "face"), "…she strikes: it begins, for all of them")
	f = await lead_up()
	g.hero.position = Vector3(75, 0.0, 85); await secs(1.0)
	ok(not F.on() and F.foes.all(func(o): return o.st == "threat") and F.gang.mood == "", "…she goes again: they turn back to him")
	# she speaks to them: the story says whether they listen
	for yes in [true, false]:
		f = await lead_up()
		F.gang.chance = 1.1 if not yes else 0.0
		g._near(); await tap(KEY_E)
		ok(F.gang.mood == "asked" and F.act == "talk" and not F.on(), "E: she speaks to them")
		await secs(1.5)
		ok(F.gang.mood == "asked", "…and has time to finish")
		await secs(1.6)
		if yes:
			ok(F.ended == "talked" and F.up().is_empty() and n("start") == 0 and F.foes.all(func(o): return o.st == "leave"), "they let him go: \"%s\"" % g.flash_text)
			sent()
			g.story.waiting = false
			g.hero.position = g.rescues.cur.pos + Vector3(0.7, 0.05, 0.4); await steps(3)
			g._near(); g._act(); await steps(400)
			var s := sent()
			ok(s.size() == 1 and fits(s[0]) and "without a blow" in s[0].event and "let go of him" in s[0].about, "…one turn: %s | %s" % [s[0].event, s[0].about] if s.size() else "no turn")
		else:
			ok(F.on() and "will not hear" in g.flash_text and F.gang.prompt() == "", "they do not: \"%s\", and it begins" % g.flash_text)
	F.gang.chance = -1.0
	# one at a time, and nobody is told twice
	F.data.level = 0.0
	f = await ring("tea", 3.0, false)
	var most := 0
	var both := 0
	F.breath = 4.0
	var t0: float = F.clock
	while F.clock - t0 < 25.0:
		await physics_frame
		F.breath = 4.0
		var c: int = F.foes.filter(func(o): return o.st in ["close", "blow"]).size()
		most = maxi(most, c)
		if F.foes.all(func(o): return o.get("seen_blow", false) or o.st == "blow"): both = 1
		for o in F.foes:
			if o.st == "blow": o["seen_blow"] = true
	ok(most == 1 and both == 1, "one strikes at a time, and each has his turn (%s)" % F.log)
	F._finish(F.foes[0]); await secs(0.4)
	ok(F.on() and F.ended == "" and F._slow <= 0.0, "one down: it goes on")
	F._give_up(F.foes[1]); await secs(0.5)
	ok(not F.on() and F.ended == "down" and n("won") == 1, "both: it is over")
	for wait in [0.0, 30.0]: # (also when one of them is long gone)
		sent()
		g.story.waiting = false
		for o in F.foes: o.t += wait
		g.hero.position = g.rescues.cur.pos + Vector3(0.7, 0.05, 0.4); await secs(2.0 if wait > 0.0 else 0.1)
		if wait == 0.0: continue
		g._near(); g._act(); await steps(400)
		var s := sent()
		ok(s.size() == 1 and fits(s[0]) and "two men" in s[0].event and "one gave up and limped away" in s[0].about, "one turn: %s | %s" % [s[0].event, s[0].about] if s.size() else "no turn")
	# the giant's charge
	kinds = ["heavy"]
	f = await ring("tea", 4.0)
	var z0: Vector3 = f.p
	F._blow(f, "Fight_Charge")
	F.still = true
	g.hero.position = f.p + Vector3(sin(f.face), 0, cos(f.face)) * 3.6 + Vector3(0, 0.02, 0)
	var hurt := false
	while f.st == "blow":
		await physics_frame
		hurt = hurt or n("hurt") > 0
	ok(hurt and F._flat(f.p - z0) > 1.5, "he comes running, and she stands there: it hurts (%.1f m, breath %.1f)" % [F._flat(f.p - z0), F.breath])
	f = await ring("tea", 4.0)
	F._blow(f, "Fight_Charge")
	while f.t < f.warn + 0.1: await physics_frame
	key(KEY_A, true); await tap(KEY_SPACE); key(KEY_A, false); await secs(0.9)
	ok(n("hurt") == 0 and (f.open or f.st in ["dazed", "edge"]), "…dodged he runs past, and is open (%s)" % f.st)
	f = await ring()
	await click(); await secs(0.25)
	ok(n("hit") == 1 and f.st != "hit", "a punch does not stop him")
	await secs(0.5); F._strike("Fight_Kick"); await secs(0.35)
	ok(f.st in ["hit", "dazed"], "…a kick does (%s)" % f.st)
	kinds = ["heavy", "common"]
	f = await ring("tea", 4.0)
	var o2: Dictionary = F.foes[1]
	F._begin(o2, "circle")
	o2.p = f.p + Vector3(0, 0, 1.6)
	F._blow(f, "Fight_Charge")
	while f.st == "blow" and n("bowled") == 0: await physics_frame
	ok(n("bowled") == 1 and o2.st == "hit", "…into his friend, who is thrown aside")
	# nobody falls while he charges about
	var fell := 0
	for lot in ["sushi", "tea", "grill", "tailor", "records", "ramen", "mart", "books"]:
		for i in 8:
			kinds = ["heavy"]
			f = await ring(lot, 2.0)
			f.face = randf() * TAU
			F._blow(f, "Fight_Charge", 0.72)
			g.hero.position = f.p + Vector3(sin(f.face), 0, cos(f.face)) * 2.0 + Vector3(0, 0.05, 0)
			g.hero.position = F._clamp(g.hero.position, 0.5)
			var free: bool = F.clear(g.hero.position, 0.45)
			while f.st == "blow": await physics_frame
			await secs(0.5)
			if not _on_roof(f.p, g.rescues._box(lot)) or absf(g.hero.position.y - F.floor_y) > 0.2 and free: fell += 1; print("   ", lot, f.p, g.hero.position, F.floor_y)
	ok(fell == 0, "64 charges on eight roofs: nobody goes over the edge")
	# out through the hatch
	kinds = ["common", "common"]
	for lot in ["tea", "grill", "mart"]:
		f = await ring(lot)
		for o in F.foes: F._begin(o, "circle")
		sent()
		g.story.waiting = false
		var h: Dictionary = F.gang.hatch()
		g.hero.position = g.rescues.cur.pos + (Vector3(F.area.get_center().x, 0, F.area.get_center().y) - Vector3(g.rescues.cur.pos.x, 0, g.rescues.cur.pos.z)).normalized() * 0.9 + Vector3(0, 0.03, 0)
		await steps(3)
		var says: String = F.gang.prompt()
		await tap(KEY_E); await steps(2)
		var way: float = F._flat(g.rescues.cur.pos - h.pos)
		g.hero.position = h.pos + Vector3(sin(h.rot), 0, cos(h.rot)) * 1.15 + Vector3(0, 0.03, 0)
		F._apart()
		await steps(3)
		var says2: String = F.gang.prompt()
		await tap(KEY_E); await secs(2.6)
		var opened: bool = float(h.want) > 0.0
		if F.ended != "fled": await tap(KEY_E); await secs(0.5)
		if F.ended != "fled": await secs(2.0); await tap(KEY_E); await secs(0.5)
		ok("Take" in says and "Open" in says2 and opened and F.ended == "fled" and not F.on() and F.foes.is_empty() and g.rescues.cur.st == "calling" and g.hero.position.y < 1.0 and F._flat(g.hero.position - g.rescues.cur.pos) < 2.0, "%s: \"%s\", %.1f m, \"%s\", and both are down in the street (%s %s)" % [lot, says, way, says2, F.ended, g.hero.position])
		await steps(20)
		ok(g.on_ground and sent().is_empty(), "…on her feet, and nothing is told yet")
		g._near(); g._act(); await steps(400)
		var s := sent()
		ok(s.size() == 1 and fits(s[0]) and "through the hatch" in s[0].event, "…one turn: %s | %s" % [s[0].event, s[0].about] if s.size() else "no turn")
	# they catch him on the way
	f = await ring("tea", 3.0, false)
	F.breath = 4.0
	g.hero.position = g.rescues.cur.pos + Vector3(0.6, 0.03, 0.6) * (1.0 if F.clear(g.rescues.cur.pos + Vector3(0.6, 0.03, 0.6)) else -1.0)
	await steps(2)
	F.gang.act()
	F.gang._grab = 0.0
	var got := false
	for i in 900:
		await physics_frame
		F.breath = 4.0
		F._safe = 1.0
		if F.gang.esc == "held": got = true; break
	var holder: Array = F.foes.filter(func(o): return o.st == "hold")
	ok(got and holder.size() == 1, "one of them goes after him and holds him")
	if holder.size():
		F._begin(holder[0], "hit", 0.8); await steps(3)
		ok(F.gang.esc == "", "…struck, he lets go")
	# who got away is met again another night
	F.data.men = []
	kinds = ["fast"]
	f = await ring("sushi")
	var man: String = f.body
	F._give_up(f); await secs(0.3)
	ok(F.data.men.size() == 1 and F.data.men[0].b == man and F.data.men[0].how == "gone", "who limped away is remembered")
	F.gang.only = []
	F.gang.chance = 0.0
	g.rescues.spawn("threatened", "tea", true)
	ok(F.gang.again.is_empty(), "…not the same night")
	g.day.day += 3
	g.rescues.spawn("threatened", "tea", true)
	if F.gang.again.is_empty(): g.rescues.spawn("threatened", "tea", true) # (he looked like the one who called)
	ok(not F.gang.again.is_empty() and F.foes[0].body == man and F.foes[0].type == "fast" and F.data.men.is_empty(), "…three nights later he stands there again:%s" % F.gang.again_line())
	F.still = true
	for o in F.up(): F._wake(o); F._finish(o)
	await secs(0.5)
	g.story.waiting = false
	sent()
	g.hero.position = g.rescues.cur.pos + Vector3(0.7, 0.05, 0.4); await steps(3)
	g._near(); g._act(); await steps(400)
	var s2 := sent()
	ok(s2.size() == 1 and fits(s2[0]) and "3 nights ago" in s2[0].about, "…and the story hears of it: %s" % s2[0].about if s2.size() else "no turn")
	# lost against several
	kinds = ["heavy", "fast", "common"]
	g.work.money = 10000
	f = await ring("grill")
	g.story.waiting = false
	sent()
	F._hurt(9.0); await secs(4.0)
	var s3 := sent()
	ok(s3.size() == 1 and fits(s3[0]) and "three men" in s3[0].event and "They took" in s3[0].about and g.work.money == 8000, "beaten by three: %s | %s" % [s3[0].event, s3[0].about] if s3.size() else "no turn")
	kinds = ["common"]
	g.down_t = 0.0


# ---- whole fights in real time, by a player who sees the flash and answers after a moment ----
func real() -> void:
	F.data.level = 0.0
	for how in ["win", "lose"]:
		var t0 := Time.get_ticks_msec()
		var f := await ring("sushi", 3.0, false)
		F.luck = -1.0
		var frames := 0
		var longest := 0.0
		var seen := -1
		var press := 0.0
		var lag: Array = []
		var warned: Array = []
		var res := ""
		while (Time.get_ticks_msec() - t0) < 90000:
			await physics_frame
			frames += 1
			if F.foes.is_empty() or not F.on() and F.ended in ["down", "gone", "lost"]:
				res = F.ended
				break
			if f.st == "blow" and f.landed == false and f.n != seen:
				seen = f.n
				warned.append(snappedf(f.warn, 0.01))
			if how == "lose":
				continue
			# he answers what he sees 0.25 s after the flash; else he comes near and strikes
			if f.st == "blow" and not f.landed:
				if f.t > 0.25:
					if F.BLOWS[f.blow].red:
						if f.t > f.warn - 0.22 and F.act in ["", "guard"] and not Input.is_physical_key_pressed(KEY_SPACE):
							key(KEY_A, true); await tap(KEY_SPACE); key(KEY_A, false)
					elif f.t > f.warn - 0.13 and not F._holds:
						mouse(MOUSE_BUTTON_RIGHT, true)
				continue
			if F._holds: mouse(MOUSE_BUTTON_RIGHT, false)
			var d: float = F._flat(f.p - g.hero.position)
			var to: Vector3 = f.p - g.hero.position
			g.yaw = atan2(to.x, -to.z)
			key(KEY_W, d > 1.9)
			if d < 1.9 and f.st in ["circle", "hit", "parried", "dazed", "edge"] and frames % 14 == 0:
				var c0 := n("contact")
				press = F.clock
				mouse(MOUSE_BUTTON_LEFT, true); await steps(3); mouse(MOUSE_BUTTON_LEFT, false)
				await steps(7)
				if n("contact") > c0 and F.act == "Fight_Jab_L": lag.append(when("contact") - press)
		key(KEY_W, false)
		mouse(MOUSE_BUTTON_RIGHT, false)
		var dt := (Time.get_ticks_msec() - t0) / 1000.0
		longest = dt
		if how == "win":
			ok(res in ["down", "gone"], "a whole fight in real time (%.0f s, %.0f steps a second): won, he is %s; %s" % [dt, frames / dt, res, str(F.log)])
			ok(lag.size() > 0 and lag.all(func(x): return x > 0.11 and x < 0.185), "first punches land %s s after the press" % str(lag.slice(0, 8).map(func(x): return snappedf(x, 0.001))))
		else:
			ok(res == "" or res == "lost", "one in which she does nothing (%.0f s): %s" % [dt, res if res != "" else "?"])
			var guard := 0
			while F.ended != "lost" and guard < 600: await physics_frame; guard += 1
			ok(F.ended == "lost" and n("lost") == 1, "…she goes down after %d blows" % (n("hurt")))
		ok(warned.size() > 0 and warned.all(func(x): return x > 0.449 and x < 0.701), "…his blows were seen coming: %s" % str(warned))



# ---- how hard it is: many fights by several kinds of player (not in the suite; --part=bots [--who=mash,kick…] [--n=20] [--level=0 | --series]) ----
func opt(name: String, or_else: String) -> String:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--" + name + "="): return a.get_slice("=", 1)
	return or_else


func bots() -> void:
	var many := int(opt("n", "20"))
	for who in opt("who", "mash,mashw,kick,guard,wild,human,good").split(","):
		var won := 0
		var long: Array = []
		var got := {}
		var levels: Array = []
		F.data.level = float(opt("level", "0"))
		for i in many:
			if not OS.get_cmdline_user_args().has("--series"): F.data.level = float(opt("level", "0"))
			levels.append(snappedf(F.data.level, 0.01))
			var r: Array = await _bot(who, ["sushi", "tea", "grill", "tailor", "records", "ramen"][i % 6])
			if r[0] in ["down", "gone"]: won += 1
			elif r[0] != "lost": got["?" + str(r[0])] = int(got.get("?" + str(r[0]), 0)) + 1
			long.append(r[1])
			for k in F.log: got[k] = int(got.get(k, 0)) + int(F.log[k])
		var sorted := long.duplicate()
		sorted.sort()
		for k in got: got[k] = snappedf(float(got[k]) / many, 0.1)
		print("   %-6s won %d of %d (%d %%), %.0f s (%.0f to %.0f) %s%s" % [who, won, many, 100 * won / many, sorted[many / 2], sorted[0], sorted[-1], str(got), " levels " + str(levels) if OS.get_cmdline_user_args().has("--series") else ""])


## One fight by such a player. [how it ended, how long it took]
func _bot(who: String, lot: String) -> Array:
	var r := RandomNumberGenerator.new()
	r.randomize()
	if not g.rescues.fight_ok(lot): lot = "sushi"
	kinds = Array(opt("kinds", "common").split(","))
	F.dares = int(opt("dares", "0"))
	var f := await ring(lot, 3.0, false)
	F.ended = ""
	var t0: float = F.clock
	var next := 0.0      # the next press of the left button
	var up_at := -1.0    # …and when it is let go
	var seen = -1
	var plan := ""       # what he will do about this blow, and when
	var plan_t := 0.0
	var guard_until := -1.0
	var space_up := -1.0
	var row := 0
	var acted := 0.0
	var trace := OS.get_cmdline_user_args().has("--trace")
	var was: Array = []
	var shown := 0
	while F.clock - t0 < 60.0:
		await physics_frame
		var t: float = F.clock - t0
		if F.foes.is_empty() or F.ended != "" or F.act == "down": break
		if kinds.size() > 1 or f.st == "trip": # (the one who strikes; else the nearest)
			var up: Array = F.up()
			var by := up.filter(func(q): return q.st == "blow" and not q.landed)
			up.sort_custom(func(a, b): return F._flat(a.p - g.hero.position) + (3.0 if a.st in ["trip", "rise"] else 0.0) < F._flat(b.p - g.hero.position) + (3.0 if b.st in ["trip", "rise"] else 0.0))
			if not by.is_empty(): f = by[0]
			elif not up.is_empty(): f = up[0]
		if trace and [f.st, f.n] != was:
			was = [f.st, f.n]
			print("   %5.2f %-7s hp %.1f gap %.2f arm %.2f press %.1f kicks %.1f row %d | breath %.2f %s d %.1f | %s" % [t, f.st, f.hp, f.gap, f.armour, F._press, F._kicks, f.row, F.breath, F.act, F._flat(f.p - g.hero.position), ", ".join(F.stamps.slice(shown).map(func(q): return q[0]))])
			shown = F.stamps.size()
		var to: Vector3 = f.p - g.hero.position
		var d: float = F._flat(to)
		g.yaw = lerp_angle(g.yaw, atan2(to.x, -to.z), 0.1)
		if up_at >= 0.0 and t >= up_at:
			mouse(MOUSE_BUTTON_LEFT, false); up_at = -1.0
		if space_up >= 0.0 and t >= space_up:
			key(KEY_SPACE, false); key(KEY_A, false); key(KEY_D, false); key(KEY_S, false); space_up = -1.0
		match who:
			"mash", "mashw", "wild":
				if who != "mash": key(KEY_W, d > 1.5)
				if who == "wild" and t >= acted:
					acted = t + r.randf_range(0.5, 1.6)
					key([KEY_A, KEY_D, KEY_S][r.randi() % 3], true); key(KEY_SPACE, true); space_up = t + 0.08
				if t >= next:
					mouse(MOUSE_BUTTON_LEFT, true); up_at = t + 0.06; next = t + r.randf_range(0.12, 0.20)
			"kick":
				key(KEY_W, d > 1.5)
				if t >= next:
					mouse(MOUSE_BUTTON_LEFT, true); up_at = t + 0.55; next = t + 0.65
			"guard":
				if t > 0.3 and not Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT): mouse(MOUSE_BUTTON_RIGHT, true)
			_:
				var good := who == "good"
				if f.st == "blow" and not f.landed and str(f.id, f.n) != str(seen):
					seen = str(f.id, f.n)
					var red: bool = F.BLOWS[f.blow].red
					var react := r.randf_range(0.20, 0.27) if good else r.randf_range(0.25, 0.35)
					var wrong := r.randf() < (0.04 if good else 0.3)
					# (a good one waits for it; the other answers as soon as he has understood, or a little later)
					plan = ("dodge" if red else "guard") if not wrong else ("guard" if red else "")
					var wait: float = f.warn - (r.randf_range(0.08, 0.17) if not red else r.randf_range(0.10, 0.22)) if good else react + r.randf_range(0.0, 0.18)
					plan_t = t + maxf(react, wait)
				if plan != "" and t >= plan_t:
					if plan == "dodge":
						key([KEY_A, KEY_D, KEY_S][r.randi() % 3], true); key(KEY_SPACE, true); space_up = t + 0.08
					else:
						mouse(MOUSE_BUTTON_RIGHT, true); guard_until = t + (0.3 if good else r.randf_range(0.4, 0.8))
					plan = ""
				if guard_until >= 0.0 and t >= guard_until:
					mouse(MOUSE_BUTTON_RIGHT, false); guard_until = -1.0
				var busy: bool = f.st == "blow" and not f.landed and t > plan_t - (0.25 if good else 0.1) or guard_until >= 0.0 or plan != ""
				key(KEY_W, d > 1.8 and space_up < 0.0)
				if not busy and t >= next and d < 2.2 and up_at < 0.0:
					row += 1
					mouse(MOUSE_BUTTON_LEFT, true)
					# (he kicks at a raised guard: the good one nearly always, the other now and then)
					var kick: bool = f.st == "guard" and r.randf() < (0.85 if good else 0.3)
					up_at = t + (0.4 if kick else 0.07)
					next = t + (0.65 if kick else r.randf_range(0.20, 0.28))
					if row % 3 == 0: next += r.randf_range(0.2, 0.5) if good else r.randf_range(0.3, 0.9)
	if F.clock - t0 >= 60.0:
		print("   no end to it on %s: he %s %s %s gap %.2f round %.2f, she %s act %s near %s hurt %s, camera %.2f, area %s" % [lot, f.st, f.p, f.t, f.gap, f.round, g.hero.position, F.act, F.engaged(), F.hits_taken, g.yaw, F.area])
	for k in [KEY_W, KEY_A, KEY_S, KEY_D, KEY_SPACE]: key(k, false)
	mouse(MOUSE_BUTTON_LEFT, false); mouse(MOUSE_BUTTON_RIGHT, false)
	var out := [F.ended if F.ended != "" or F.act != "down" else "lost", snappedf(F.clock - t0, 0.1)]
	if F.act == "down": out[0] = "lost"
	for i in 260:
		if F.act != "down": break
		await physics_frame
	return out
