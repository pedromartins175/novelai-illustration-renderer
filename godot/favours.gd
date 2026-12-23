class_name Favours
extends Node
## What the eight do for her once they are close friends (trust 3 and up), each in his own way: none of it is needed, none
## of it is asked for twice in a day. The first time is something she finds out; from then on it stands on his page (K).
## It rests while he is somewhere else (at her counter, up on a roof, out with her) and for some days after something grave.

const KNOWN := {
	"mariko": "Your drink at Blue Hour Bar is on the house", "goro": "On a bad day he will not take your money", "hugo": "Drives you when someone calls at night",
	"noel": "Plays when he sees you pass in the evening", "saeko": "Sees to you after a bad fall", "daigo": "Tells you where he has seen someone up on the roofs",
	"leo": "Keeps a karaoke room free for you", "aya": "Draws a fortune with you before the night"}
const FREE := {"bar.counter": "mariko", "ramen.order": "goro", "karaoke.room": "leo"} # what costs nothing (by the E of the place)
const SAYS := {"mariko": "The drink is on the house: Marcus Vance, whose bar it is, sees to that.", "leo": "Leo Navarro, the clerk, keeps the room free for her and takes no money for it."}
# a word for the night, as it is printed on the slip
const SLIPS := ["an open door", "thin ice", "a borrowed umbrella", "the last train", "two shadows", "an old song", "a closed window", "first light", "the long way round", "a warm hand", "a name half forgotten", "north wind"]
const TAXI := Vector2(73.05, 40.6)  # where his taxi stands: at the kerb, a few steps from Blue Hour Bar
const RESTS := 3                    # days after something grave

var g: Node
var data := {}                 # with the story: {word, word_d, bad, bad_d, fell_d, seen_d}
var taxi: StaticBody3D
var ride := ""                 # who drove her to the one who calls now
var _off_we_go := false        # the picture is going dark for the ride
var luck := -1                 # (tests: which slip)
var _tune := 0.0
var _notes: Array = []
var _rng := RandomNumberGenerator.new()


func setup(game: Node) -> void:
	g = game
	_rng.randomize()


func take(d: Variant) -> void:
	data = (d as Dictionary).duplicate(true) if typeof(d) == TYPE_DICTIONARY else {}


func _day() -> int:
	return int(g.day.day)


func _x(k: String) -> Dictionary:
	return g.bonds.of(k).extra


## Whether he would, today: close enough, there, nothing between them, not done yet today.
func would(k: String, again := false) -> bool:
	if g.bonds.trust(k) < 3 or not g.folk.has(k) or g.known.hidden.has(k) or g.dates.has(k):
		return false
	var x: Dictionary = g.bonds.book[k].get("extra", {})
	return not x.has("hurt") and int(x.get("fell_d", -99)) <= _day() - RESTS and (again or int(x.get("fav", -1)) != _day())


func knows(k: String) -> bool:
	return _known(k)


func _known(k: String) -> bool:
	return g.bonds.book.has(k) and (g.bonds.book[k].get("extra", {}) as Dictionary).has("fav")


## He has done it. The first time she learns that he does.
func _did(k: String, note := "") -> void:
	var first := not _known(k)
	_x(k)["fav"] = _day()
	if first:
		g.known.note(k, note)
		g._flash("%s: %s." % [g.bonds._name(k), str(KNOWN[k]).left(1).to_lower() + str(KNOWN[k]).substr(1)], 6.0)
	g.bonds.touch()


# ---- a bad day (Goro) ----
func bad(what: String) -> void:
	data["bad"] = what
	data["bad_d"] = _day()
	g.bonds.touch()


func _bad_now() -> String:
	if int(data.get("bad_d", -9)) >= _day() - 1 and str(data.get("bad", "")) != "":
		return str(data.bad)
	return "she has hardly any money left" if int(g.work.money) < 1500 or int(g.work.debt) > 0 else ""


## Whether this costs her nothing now: what the story is told about it ("" it costs what it costs).
func on_house(id: String) -> String:
	if not FREE.has(id) or not would(FREE[id]):
		return ""
	if id == "ramen.order":
		if str(g.folk.goro.get("zone", "")) != "ramen":
			return ""
		var why := _bad_now()
		return "" if why == "" else "Goro Kumo, the cook, will not take money from her today: he knows that %s." % why
	return str(SAYS[FREE[id]])


## …and it has been taken.
func used(id: String) -> void:
	var k: String = FREE[id]
	_did(k, {"mariko": "her drink was on the house", "goro": "he gave her a bowl of ramen and took no money", "leo": "he kept a room free for her"}[k])


# ---- Hugo's taxi ----
func rebuild() -> void:
	if taxi and is_instance_valid(taxi):
		taxi.queue_free()
	taxi = StaticBody3D.new()
	taxi.collision_layer = 1
	var s := CollisionShape3D.new()
	var b := BoxShape3D.new()
	b.size = Vector3(1.72, 1.36, 4.2)
	s.shape = b
	s.position.y = 0.78
	taxi.add_child(s)
	AnimeProps.place(taxi, "taxi", Vector3.ZERO, PI)
	g.town.add_child(taxi)
	_park(TAXI)
	_notes = []


func _park(p: Vector2) -> void:
	taxi.position = Vector3(p.x, Street.height(p.x, p.y), p.y)
	_spot()


func _spot() -> void:
	for i in range(g.spots.size() - 1, -1, -1):
		if str(g.spots[i].get("id", "")) == "hugo.taxi":
			g.spots.remove_at(i)
	if can_ride():
		g.spots.append({"id": "hugo.taxi", "zone": "street", "pos": Vector3(taxi.position.x - 1.5, 0, taxi.position.z), "r": 2.4, "kind": "taxi", "label": "E · Let Hugo drive you there"})


func can_ride() -> bool:
	return g.rescues != null and str(g.rescues.cur.get("st", "")) == "calling" and g.day.phase == "night" and would("hugo") and g.dates.st != "on" and not (g.courses and g.courses.running())


func drive() -> void:
	if not can_ride() or _off_we_go: # (E pressed twice)
		return
	var lot := str(g.rescues.cur.lot)
	var to: Vector3 = g.town.doors.get(lot, g.rescues.cur.pos)
	_off_we_go = true
	g.day._blink(func():
		_off_we_go = false
		if not can_ride(): # (he has given up just now, or the night is over)
			return
		ride = str(g.rescues.cur.n)
		if g.zone != "street":
			g._leave()
		var at := Vector3.ZERO
		for dz in [1.2, -1.2, 2.4, -2.4, 4.0, -4.0]: # (on the pavement, clear of the taxi)
			at = g.dates.walker.stand("street", Vector3(to.x, 0, to.z + dz))
			if absf(at.x - 75.0) > 3.3:
				break
		g.hero.position = at
		g.hero.velocity = Vector3.ZERO # (nothing of what she was doing goes on over there: a jump, a climb, sitting)
		g.vy = 0.0
		g.pk = ""
		g.jump_buf = 0.0
		g.seated = {}
		g.walk_to = null
		g.go_speed = 0.0
		g.fall_top = at.y
		g.yaw = -PI / 2.0 if at.x < 75.0 else PI / 2.0 # (looking at the house)
		g.heading = PI - g.yaw # (…and so does she)
		var tz := clampf(at.z, 16.0, 108.0)
		if absf(at.x - 75.0) <= 3.3: # (no room beside it: he stops a little further on)
			tz = at.z + (3.4 if at.z < 100.0 else -3.4)
		_park(Vector2(73.05 if at.x < 75.0 else 76.95, tz))
		_did("hugo", "he drove her through the night to someone who was calling")
		_spot()
		if g.sound:
			g.sound._play("land_hard", 0.2, 0.7))


## For the story, with what happens up there.
func ride_line() -> String:
	return " Hugo Tanabe drove her here in his taxi and waits below." if ride != "" and ride == str(g.rescues.cur.get("n", "")) else ""


# ---- Officer Hara has seen someone ----
func menu(id: String) -> Array:
	var k: String = g.known.key_for(id)
	var out: Array = []
	if k == "daigo" and g.day.phase == "night" and would("daigo") and g.rescues.on and g.rescues.cur.is_empty() and g.day.can_call():
		out.append({"t": "Ask what he has seen", "sub": "up on the roofs", "pic": "view", "do": func(): ask_daigo(id)})
	if k == "hugo" and can_ride():
		out.append({"t": "Ask him to drive you", "sub": "someone is calling", "pic": "taxi", "do": drive})
	return out


func ask_daigo(id: String) -> void:
	var lots: Array = Rescues.LOW + (Rescues.HIGH if g.rescues.book.size() >= 2 else [])
	lots = lots.filter(g.rescues.roof_ok) # (what he tells her has to be true)
	if lots.is_empty():
		return
	var lot: String = lots[_rng.randi() % lots.size()]
	var two: bool = not g.rescues.book.is_empty() and _rng.randf() < Rescues.FIGHT and g.rescues.fight_ok(lot)
	g.rescues.next_kind = "threatened" if two else ""
	g.rescues.next_lot = lot
	g.rescues.wait = 12.0
	var name := str(City.lot(lot).get("n", "a house"))
	if not g.bonds.begin(id, true):
		g.known.talked(id)
	g._turn("do", "Ask %s what he has seen." % g.folk[id].n, "ask %s whether he has seen anyone up on the roofs tonight" % g.folk[id].n,
		g.bonds.about(id, ("He has: two men, up on the roof of %s, and one of them means the other no good. It is not his to climb up there, and he tells her." if two else "He has: a man, up on the roof of %s, who may not get down again by himself. It is not his to climb up there, and he tells her.") % name))
	_did("daigo", "he told her where he had seen someone up on a roof")
	g._flash(("Two men were seen up on the roof of %s, and not as friends." if two else "Someone was seen up on the roof of %s.") % name, 9.0)


# ---- Dr. Mizuno, after a fall ----
func fell() -> void:
	data["fell_d"] = _day()
	data.erase("seen_d")
	if would("saeko", true):
		g._flash("Dr. Mizuno would want to see that. (Hinode Clinic)", 6.0)
	g.bonds.touch()


func can_see() -> bool:
	return int(data.get("fell_d", -9)) == _day() and not data.has("seen_d") and would("saeko")


func see() -> void:
	data["seen_d"] = _day()
	var on: bool = g.bonds.begin("saeko", true)
	g._turn("do", "Let Dr. Mizuno see to the fall.", "let Dr. Seiji Mizuno, a close friend, see to what the fall has done to her",
		g.bonds.about("saeko", "She fell hard today, from a height, and has come to him with it. He takes no money for it. How bad it is and what he says to it is for the story."))
	if not on:
		g.known.talked("saeko")
	_did("saeko", "he saw to her after a bad fall")


# ---- a fortune with Akira ----
func can_draw() -> bool:
	return g.day.phase == "afternoon" and would("aya") and (g.people.has("aya") and (g.people.aya.node as Node3D).position.distance_to(g.hero.position) < 16.0)


func draw() -> void:
	var w: String = SLIPS[luck if luck >= 0 else _rng.randi() % SLIPS.size()]
	data["word"] = w
	data["word_d"] = _day()
	var on: bool = g.bonds.begin("aya", true)
	g._turn("do", "Draw a fortune with Akira.", "draw a paper fortune for the coming night together with Akira Kisaragi, the keeper of the shrine",
		g.bonds.about("aya", "Her slip says: %s. What it may mean for the night, and what Akira makes of it, is for the story." % w))
	if not on:
		g.known.talked("aya")
	_did("aya", "he drew a fortune for the night with her")
	g.dates.board.slip(w)


## The word of the night, while it lasts.
func word_line() -> String:
	return "The fortune she drew at the shrine for tonight says: %s." % data.word if int(data.get("word_d", -9)) == _day() and str(data.get("word", "")) != "" else ""


# ---- what the E of a place is now, if one of them has to do with it ----
func label(sp: Dictionary) -> String:
	match str(sp.get("id", "")):
		"clinic.exam":
			return "E · Let Dr. Mizuno see to the fall" if can_see() else ""
		"st.fortune":
			return "E · Draw a fortune with Akira" if can_draw() else ""
	return ""


## E there. True: it was that.
func act(sp: Dictionary) -> bool:
	if label(sp) == "":
		return false
	if g.story.waiting and Bridge.is_linked():
		g._flash("The story is still being written – a moment, then E again.", 3.0)
	elif str(sp.id) == "clinic.exam":
		see()
	else:
		draw()
	return true


# ---- Noel plays ----
func _noel(dt: float) -> void:
	var hears := false
	if g.people.has("noel") and str(g.zone) == "street" and g.day.part_name() in ["evening", "night"] and would("noel", true) and (g.people.noel.node as Node3D).visible:
		var n := g.people.noel.node as Node3D
		var off: float = n.position.distance_to(g.hero.position)
		hears = off < 11.0 or (_tune > 0.0 and off < 18.0)
		if hears and _tune <= 0.0:
			_tune = 15.0
			if g.sound:
				g.sound.tune_from(n)
			_did("noel", "he played something when she came by")
			if g.dates.with_her():
				g.dates.fact("Noel Ibarra played his guitar for the two of them as they passed.")
		if hears:
			_float(n)
			if g.sound:
				g.sound.tune_level(n)
	_tune = maxf(0.0, _tune - dt)
	if not hears and _tune > 0.0 and g.people.has("noel"):
		_tune = 0.0
		if g.sound:
			g.sound.tune_stop(g.people.noel.node)
	if not hears:
		for s in _notes:
			if is_instance_valid(s):
				(s as Node3D).queue_free()
		_notes = []


## Drawn notes, going up from the strings.
func _float(n: Node3D) -> void:
	if _notes.is_empty() or not is_instance_valid(_notes[0]):
		_notes = []
		for i in 4:
			var s := Sprite3D.new()
			s.texture = DateBoard.pic("note1" if i % 2 == 0 else "note2")
			s.billboard = BaseMaterial3D.BILLBOARD_ENABLED
			s.shaded = false
			s.pixel_size = 0.0030
			s.render_priority = 1
			s.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
			n.add_child(s)
			_notes.append(s)
	var t := Time.get_ticks_msec() / 1000.0
	for i in _notes.size():
		var k := fposmod(t * 0.28 + i * 0.25, 1.0)
		_notes[i].position = Vector3(sin(t * 1.3 + i * 2.0) * 0.15 + (0.62 if i % 2 == 0 else -0.62) * (0.7 + 0.5 * k), 1.15 + 1.5 * k, 0.15)
		_notes[i].modulate = Color(1, 1, 1, minf(1.0, minf(k * 5.0, (1.0 - k) * 3.0)))


func tick(dt: float) -> void:
	if g.town == null or taxi == null:
		return
	_noel(dt)
	var here: bool = g.spots.any(func(s): return str(s.get("id", "")) == "hugo.taxi")
	if here != can_ride():
		_spot()
		if can_ride() and _known("hugo"):
			g._flash("Someone is calling. Hugo's taxi is standing near Blue Hour Bar.", 6.0)
	if g.rescues.cur.is_empty():
		ride = ""
		if Vector2(taxi.position.x, taxi.position.z).distance_to(TAXI) > 1.0 and taxi.position.distance_to(g.hero.position) > 45.0 and Vector2(g.hero.position.x, g.hero.position.z).distance_to(TAXI) > 25.0: # (he has driven back, unseen)
			_park(TAXI)


func dbg(d: Dictionary) -> void:
	if d.has("slip"): luck = int(d.slip)
	if d.has("bad"): bad(str(d.bad))
	if d.has("fell"): fell()


func state() -> Dictionary:
	return {"data": data, "ride": ride, "dark": snappedf(g.day.fade.color.a, 0.01), "tune": snappedf(_tune, 0.1), "notes": _notes.size(), "taxi": [snappedf(taxi.position.x, 0.1), snappedf(taxi.position.z, 0.1)] if taxi else [], "can": g.bonds.EIGHT.filter(func(k): return would(k)), "known": g.bonds.EIGHT.filter(_known)}
