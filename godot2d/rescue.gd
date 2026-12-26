class_name Rescue extends Node
## The night: Hugo is in trouble somewhere up on the roofs and whistles for help. The game draws what kind of trouble and where; getting to him and
## pressing E hands the meeting to the story – how he came to be there and how it ends is for the story to say. If nobody comes, he is
## gone after a while, and the story hears of that too. No fight in this version. (After the 3D game's rescue.gd.)

const WAIT := 25.0              # so long after nightfall he calls
const PATIENCE := 300.0
const LOW := ["clinic", "sento", "ramen", "sushi", "tailor", "home", "bakery", "grill", "mart"]
const HIGH := ["records", "books", "laundry", "cafe", "pharmacy", "tea", "camera"]
const KINDS := ["stuck", "hurt", "afraid", "lost"]
const THINGS := {"keys": "key ring", "bag": "backpack"}

var g: Node
var cur := {}                   # {kind, lot, on, st: calling | met | gone, left, thing}
var wait := -1.0
var nights: Array = []          # what was: {kind, lot, end}
var pending: Array = []         # a turn that waits until the story is free
var thing: Node2D
var _whistle := 0.0
var _rng := RandomNumberGenerator.new()


func _ready() -> void:
	_rng.randomize()


func dusk() -> void:
	cur = {}
	wait = WAIT


func dawn() -> void:
	if calling():
		_missed()
	_no_thing()
	cur = {}
	wait = -1.0


func calling() -> bool:
	return cur.get("st", "") == "calling"


func metres() -> int:
	return maxi(3, roundi(float(cur.high) / 13.0))


## A free place on a roof: anywhere on it, or at its edge over the street.
func spot(lot: String, edge: bool) -> Variant:
	var c: City = g.street.city
	for h in c.d.houses:
		if h.id != lot:
			continue
		for i in 200:
			var x := _rng.randf_range(h.x0 + 14.0, h.x1 - 14.0)
			var y := c.front - 5.0 if edge else _rng.randf_range(c.back + 14.0, c.front - 14.0)
			if c.wall(x, y, h.h, 0.5, 30.0, 13.0, 7.0) == null and not c.d.ladders.any(func(l): return absf(l[0] - x) < 20.0):
				var b: Variant = c.under(x, y, h.h + 0.5)
				if b != null and c.is_house(b):
					return Vector3(x, y, h.h)
	return null


func spawn(kind := "", lot := "") -> bool:
	var c: City = g.street.city
	wait = -1.0 # (one call a night)
	if kind == "":
		var left := KINDS.filter(func(k): return not nights.slice(-3).any(func(q): return q.kind == k))
		kind = left[_rng.randi() % left.size()]
	var lots: Array = [lot] if lot != "" else (LOW.duplicate() if nights.size() < 2 else LOW + HIGH)
	lots.shuffle()
	for id in lots:
		var h: Dictionary = c.d.houses.filter(func(q): return q.id == id)[0]
		var mid: float = (h.x0 + h.x1) / 2.0
		if lot == "" and (g.here == g.street and absf(mid - g.hero.x) < 330.0 or not nights.is_empty() and nights[-1].lot == id):
			continue
		var at: Variant = spot(id, kind == "afraid")
		if at == null:
			continue
		var nm: String = "her own house" if id == "home" else h.n
		cur = {"kind": kind, "lot": id, "place": nm, "on": "the roof of " + nm, "st": "calling", "left": PATIENCE, "high": h.h, "x": at.x, "y": at.y, "z": at.z}
		if kind == "lost": # (he stands in the street and looks up; what he lost is on the roof)
			var k: String = THINGS.keys()[_rng.randi() % THINGS.size()]
			cur["thing"] = {"id": k, "n": THINGS[k], "x": at.x, "y": at.y, "z": at.z, "got": false, "told": false}
			var sx := mid
			for i in 60:
				sx = _rng.randf_range(h.x0 + 20.0, h.x1 - 10.0)
				if c.wall(sx, c.front + 26.0, 0.0, 0.5, 30.0, 10.0, 6.0) == null:
					break
			cur.x = sx
			cur.y = c.front + 26.0
			cur.z = 0.0
			_no_thing()
			thing = g.street.thing([k, at.x - 6.0, at.y, at.z], load("res://data/props.png"), load("res://data/props_glow.png"))
		g.men.hugo.put(g.street, cur.x, cur.y, cur.z, "up" if kind == "lost" else "down", {"stuck": "call", "hurt": "hurt", "afraid": "crouch", "lost": "idle"}[kind], _where())
		_whistle = 0.3
		g.ui.tell("Someone is calling for help – follow the whistle and the yellow mark.", 6.0)
		return true
	return false


func _where() -> String:
	return "who stands in the street in front of %s and looks up at its roof" % cur.place if cur.kind == "lost" else "who is up on %s" % cur.on


func _no_thing() -> void:
	if thing:
		thing.queue_free()
	thing = null


## Where the yellow mark points: to him, or to what he has lost, once she knows of it.
func mark() -> Variant:
	if not calling():
		return null
	if cur.kind == "lost" and cur.thing.told and not cur.thing.got:
		return Vector2(cur.thing.x, cur.thing.y - cur.thing.z - 8.0)
	return Vector2(cur.x, cur.y - cur.z - 42.0)


func thing_near() -> bool:
	if not calling() or cur.kind != "lost" or cur.thing.got or g.here != g.street:
		return false
	return absf(g.hero.z - cur.thing.z) < 12.0 and Vector2(g.hero.x - cur.thing.x, g.hero.y - cur.thing.y).length() < 22.0


func take() -> void:
	cur.thing.got = true
	_no_thing()
	g.sound.play("grab", -8.0)
	g.ui.tell("You have the %s. Bring it down to %s, in front of %s." % [cur.thing.n, "Hugo", "your house" if cur.lot == "home" else cur.place], 6.0)


## E beside him while he calls. True: that was it.
func act() -> bool:
	if not calling():
		return false
	var s: Story = g.story
	var m: Man = g.men.hugo
	var h := metres()
	var who := "%s is %s." % [m.n, Man.WHO.hugo.is]
	var him: String = " He is no stranger: the two have talked before." if g.talked.has("hugo") else " He is someone of the street, whom she may have seen there; the two have never spoken."
	var open := him + " How he came to be in this fix, how the two of them get on now and how it ends is for the story to say – it need not end well."
	var came := " She came to him over the roofs, climbing, from outside."
	var before := _before()
	g.partner = "hugo"
	var on: String = cur.on
	if cur.kind == "lost" and not cur.thing.got:
		if cur.thing.told:
			return false
		cur.thing.told = true
		s.turn("do", "Talk to %s." % m.n, "walk up to %s, who stands in the street in front of %s, looks up at its roof and has been calling for someone to help" % [m.n, cur.place],
			"%s His %s is up on %s, about %d metres above the street, and he has no way of getting up there.%s How it got there and what it means to him is for the story to say. She has not gone up for it yet.%s" % [who, cur.thing.n, on, h, him, before],
			{"hugo": "Right now: he stands in the street in front of %s; his %s is up on its roof, out of his reach." % [cur.place, cur.thing.n]})
		g.talked["hugo"] = true
		return true
	var note := ""
	match str(cur.kind):
		"stuck":
			note = "stuck on " + on
			s.turn("do", "Go over to %s, who is stuck up on %s." % [m.n, on], "reach %s, who has been calling for help from %s, about %d metres above Lantern Street, and speak to him" % [m.n, on, h],
				who + " He got up onto this roof and cannot get down again by himself." + came + open + before, {"hugo": "Right now: he is stuck up on %s, cannot get down by himself, and she has just reached him." % on})
		"hurt":
			note = "hurt on " + on
			s.turn("do", "Go over to %s, who is hurt up on %s." % [m.n, on], "reach %s, who sits hurt on %s, about %d metres above Lantern Street, and has been calling for help, and kneel down by him" % [m.n, on, h],
				who + " He is hurt and cannot walk by himself; what happened to him and how bad it is, is for the story to say." + came + open + before, {"hugo": "Right now: he sits hurt on %s, cannot walk by himself, and she has just reached him." % on})
		"afraid":
			note = "frozen with fear at the edge of " + on
			s.turn("do", "Go over to %s, who crouches at the edge of %s." % [m.n, on], "reach %s, who crouches at the very edge of %s, about %d metres above Lantern Street, frozen with fear, and speak to him gently" % [m.n, on, h],
				who + " He cannot make himself move either way – not back from the edge, not down." + came + open + before, {"hugo": "Right now: he crouches at the edge of %s, frozen with fear, and she has just reached him." % on})
		_:
			note = "calling for his %s, lost on %s" % [cur.thing.n, on]
			s.turn("do", "Bring %s his %s back from %s." % [m.n, cur.thing.n, on], "climb up onto %s, find the %s that %s lost up there, and bring it down to him in the street" % [on, cur.thing.n, m.n],
				"%s He stood in the street calling, with no way of getting up there himself; the roof is about %d metres up.%s How the %s got there, what it means to him and what he says and does now is for the story to say.%s" % [who, h, him, cur.thing.n, before],
				{"hugo": "Right now: he stands in the street in front of %s, and she has just brought him his %s down from its roof." % [cur.place, cur.thing.n]})
	cur.st = "met"
	cur["note"] = note
	g.talked["hugo"] = true
	nights.append({"kind": cur.kind, "lot": cur.lot, "note": note, "end": "met", "day": g.day})
	m.where = ("with whom she is up on %s, where he had been calling for help" % on) if cur.kind != "lost" else "who stands in the street in front of %s" % cur.place
	s.facts["hugo"] = _fact()
	if m.move == "call":
		m.move = "idle"
	return true


func _fact() -> String:
	var q: Dictionary = nights[-1]
	return "On the night of day %d he was %s, and %s." % [q.day, q.note, "she came to help him" if q.end == "met" else "nobody came, though she had heard him call"]


func _before() -> String:
	if nights.is_empty():
		return ""
	var q: Dictionary = nights[-1]
	return " Once before, on the night of day %d, he was %s; %s." % [q.day, q.note, "she got to him" if q.end == "met" else "she never went to him"]


## Nobody came: he is gone, and the story hears of it.
func _missed() -> void:
	var on: String = cur.on
	var m: Man = g.men.hugo
	var note: String = {"stuck": "stuck on " + on, "hurt": "hurt on " + on, "afraid": "frozen with fear at the edge of " + on}.get(cur.kind, "calling for something he had lost on " + on)
	var from: String = "in the street in front of " + str(cur.place) if cur.kind == "lost" else "from " + on
	pending = ["do", "Leave the call for help %s unanswered." % from, "hear a man call for help %s for several minutes and not go to him; now the calling has stopped" % from,
		"It was %s, %s – %s. Nobody came. What became of him that night, and whether he knows that she heard him, is for the story to say." % [m.n, Man.WHO.hugo.is, note]]
	nights.append({"kind": cur.kind, "lot": cur.lot, "note": note, "end": "missed", "day": g.day})
	g.story.facts["hugo"] = _fact()
	cur.st = "gone"
	_no_thing()
	if g.night_on:
		m.away()
	g.ui.tell("The calling has stopped.", 5.0)


func tick(dt: float) -> void:
	if not pending.is_empty() and g.story.linked() and g.story.not_yet() == "" and not g.ui.typing():
		var p := pending
		pending = []
		g.partner = ""
		g.ui.box.wait_for("")
		g.story.turn(p[0], p[1], p[2], p[3])
	if wait >= 0.0 and g.night_on:
		wait -= dt
		if wait < 0.0 and not spawn():
			wait = 5.0
	if calling():
		cur.left -= dt
		_whistle -= dt
		if _whistle <= 0.0:
			_whistle = 5.5
			var far: float = 700.0 if g.here != g.street else Vector2(g.hero.x - cur.x, g.hero.y - cur.y).length()
			g.sound.play("call", -8.0 - clampf(far / 90.0, 0.0, 16.0))
		if cur.left <= 0.0:
			_missed()
	elif cur.get("st", "") == "met" and not g.story.waiting and g.partner != "hugo" and g.men.hugo.place == g.street and g.men.hugo.far(g.hero) > 340.0: # (the talk is over and she is well away: he goes for his beer)
		var q: Array = g.bar.city.d.seat
		g.men.hugo.put(g.bar, q[0], q[1], 0.0, "up", "sit", "who sits at the end of the counter of Blue Hour Bar with his beer", q[2])
		g.men.hugo.reach = 34.0
