class_name Rescue extends Node
## The night: Hugo is in trouble somewhere up on the roofs and whistles for help. The game draws what kind of trouble and where; getting to him and
## pressing E hands the meeting to the story – how he came to be there and how it ends is for the story to say. If nobody comes, he is
## gone after a while, and the story hears of that too. There are always men who hold him there, or have what is his: she has to beat them first
## (fight.gd). If she loses, they are gone, with him and with the money she had on her. (After the 3D game's rescue.gd.)

const WAIT := 25.0              # so long after nightfall he calls
const PATIENCE := 300.0
const LOW := ["clinic", "sento", "ramen", "sushi", "tailor", "bakery", "grill", "mart"]
const HIGH := ["records", "books", "laundry", "cafe", "pharmacy", "tea", "camera"]
const KINDS := ["cornered", "hurt", "afraid", "lost"]
const THINGS := {"keys": "key ring", "bag": "backpack"}

var g: Node
var cur := {}                   # {kind, lot, on, st: calling | met | gone, left, thing}
var wait := -1.0
var nights: Array = []          # what was: {kind, lot, end}
var pending: Array = []         # a turn that waits until the story is free
var thing: Node2D
var _whistle := 0.0
var fights := 0                 # how many there have been: the first has one man, the second two, then up to three
var men: Array = []             # those of tonight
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


## Who is up there tonight.
func draw() -> Array:
	var n := 1 if fights == 0 else 2 if fights == 1 else 3 if fights == 2 else _rng.randi_range(2, 3)
	var kinds: Array = ["common"]
	if n == 2:
		kinds = ["common", ["common", "fast"][_rng.randi() % 2]] if fights == 1 else [["heavy", "common"], ["fast", "fast"], ["heavy", "fast"]][_rng.randi() % 3]
	elif n == 3:
		kinds = ["heavy", "common", "fast"] if fights == 2 or _rng.randf() < 0.6 else ["common", "fast", ["common", "fast"][_rng.randi() % 2]]
	var out: Array = []
	for k in kinds:
		var f := Fight.Foe.new()
		f.kind = k
		f.id = k + str(1 + _rng.randi() % 2)
		if out.any(func(o): return o.id == f.id):
			f.id = k + ("2" if f.id.ends_with("1") else "1")
		out.append(f)
	return out


## They stand about him (or about what they have taken from him), each where there is room.
func _post(lot: String, mid: Vector2) -> bool:
	men = draw()
	var had: Array = [mid]
	for f in men:
		var best: Variant = null
		for i in 60:
			var at: Variant = spot(lot, false, 8.0)
			if at == null:
				break
			var p := Vector2(at.x, at.y)
			if had.any(func(q): return Fight.flat(q.x - p.x, q.y - p.y).length() < 24.0):
				continue
			if best == null or Fight.flat(p.x - mid.x, p.y - mid.y).length() < Fight.flat(best.x - mid.x, best.y - mid.y).length():
				best = p
		if best == null:
			return false
		had.append(best)
		f.x = best.x
		f.y = best.y
		var d := mid - (best as Vector2)
		f.view = ("right" if d.x > 0.0 else "left") if absf(d.x) > absf(d.y) else ("down" if d.y > 0.0 else "up")
	return true


func calling() -> bool:
	return cur.get("st", "") == "calling"


func metres() -> int:
	return maxi(3, roundi(float(cur.high) / 13.0))


## A free place on a roof: anywhere on it, or at its edge over the street.
func spot(lot: String, edge: bool, room := 13.0) -> Variant:
	var c: City = g.street.city
	for h in c.d.houses:
		if h.id != lot:
			continue
		for i in 200:
			var x := _rng.randf_range(h.x0 + 14.0, h.x1 - 14.0)
			var y := c.front - 5.0 if edge else _rng.randf_range(c.back + 14.0, c.front - 14.0)
			if c.wall(x, y, h.h, 0.5, 30.0, room, room * 0.55) == null and not c.d.ladders.any(func(l): return absf(l[0] - x) < 20.0):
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
		if at == null or not _post(id, Vector2(at.x, at.y)):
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
		g.men.hugo.put(g.street, cur.x, cur.y, cur.z, "up" if kind == "lost" else "down", {"cornered": "crouch", "hurt": "hurt", "afraid": "crouch", "lost": "idle"}[kind], _where())
		g.fight_with(men, h)
		_whistle = 0.3
		g.ui.tell("Someone is calling for help, and he is not alone up there – follow the whistle and the yellow mark.", 6.0)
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
	if not calling() or cur.kind != "lost" or cur.thing.got or g.here != g.street or g.fight.standing() > 0:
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
	var n := men.size()
	var by := FightView.count(n)
	var who := "%s is %s." % [m.n, Man.WHO.hugo.is]
	var him: String = " He is no stranger: the two have talked before." if g.talked.has("hugo") else " She may have seen him in the street; the two have never spoken."
	var before := _before()
	var on: String = cur.on
	g.partner = "hugo"
	if cur.kind == "lost" and not cur.thing.got:
		if cur.thing.told:
			return false
		cur.thing.told = true
		s.turn("do", "Talk to %s." % m.n, "walk up to %s, who stands in the street in front of %s, looks up at its roof and has been calling for someone to help" % [m.n, cur.place],
			"%s %s took his %s from him and %s up there with it, on %s, about %d metres above the street.%s What %s of him and what it means to him is for the story to say. She has not gone up there yet.%s" % [who, by.left(1).to_upper() + by.substr(1), cur.thing.n, "are" if n > 1 else "is", on, h, him, "they want" if n > 1 else "the man wants", before],
			{"hugo": "Right now: he stands in the street in front of %s; %s took his %s and %s up on its roof with it." % [cur.place, by, cur.thing.n, "are" if n > 1 else "is"]})
		g.talked["hugo"] = true
		return true
	if g.fight.standing() > 0:
		g.ui.tell("Not while %s still standing." % ("they are" if g.fight.standing() > 1 else "that man is"), 2.5)
		return true
	var foes := " Those who held him there: " if cur.kind != "lost" else " Those who had it: "
	var after := " Who %s, what %s of Hugo and what comes of it is for the story to say." % ["they were" if n > 1 else "that was", "they wanted" if n > 1 else "the man wanted"]
	var how: String = foes + FightView.looks(men) + ". " + FightView.ends(men) + " " + _blows() + after + him + before
	var beat := "after beating %s in a fight with her bare fists" % ("them" if n > 1 else "that man")
	var note := ""
	match str(cur.kind):
		"cornered":
			note = "cornered by %s on %s" % [by, on]
			s.turn("do", "Go over to %s, now that it is over." % m.n, "go over to %s, whom %s had cornered up on %s, %s" % [m.n, by, on, beat],
				who + " They are about %d metres above Lantern Street." % h + how, {"hugo": "Right now: %s had cornered him up on %s; she has just beaten %s in a fight." % [by, on, "them" if n > 1 else "that man"]})
		"hurt":
			note = "hurt and held by %s on %s" % [by, on]
			s.turn("do", "Go over to %s, who is hurt up on %s." % [m.n, on], "kneel down by %s, who sits hurt on %s, after beating %s who stood over him, with her bare fists" % [m.n, on, by],
				who + " He cannot walk by himself; what happened to him and how bad it is, is for the story to say." + how, {"hugo": "Right now: he sits hurt on %s and cannot walk by himself; she has just beaten %s who stood over him." % [on, by]})
		"afraid":
			note = "driven to the edge of %s by %s" % [on, by]
			s.turn("do", "Go over to %s, who crouches at the edge of %s." % [m.n, on], "go over to %s, who crouches at the very edge of %s, where %s had driven him, %s, and speak to him gently" % [m.n, on, by, beat],
				who + " The street is about %d metres below, and he is frozen with fear: he cannot make himself move, not back from the edge, not down." % h + how, {"hugo": "Right now: he crouches at the edge of %s, frozen with fear; she has just beaten %s who drove him there." % [on, by]})
		_:
			note = "robbed of his %s by %s" % [cur.thing.n, by]
			s.turn("do", "Bring %s his %s back." % [m.n, cur.thing.n], "climb up onto %s, beat %s in a fight with her bare fists, and bring %s, down in the street, the %s they had taken from him" % [on, by, m.n, cur.thing.n],
				who + how, {"hugo": "Right now: he stands in the street in front of %s; she has just beaten %s and brought him back his %s." % [cur.place, by, cur.thing.n]})
	cur.st = "met"
	cur["note"] = note
	g.talked["hugo"] = true
	nights.append({"kind": cur.kind, "lot": cur.lot, "note": note, "end": "met", "day": g.day})
	m.where = ("with whom she is up on %s, where the fight was" % on) if cur.kind != "lost" else "who stands in the street in front of %s" % cur.place
	s.facts["hugo"] = _fact()
	if cur.kind == "cornered":
		m.move = "idle"
	return true


func _blows() -> String:
	return ["She came out of it without a scratch.", "She took a blow or two herself.", "She has taken hard blows herself."][0 if g.fight.taken == 0 else 1 if g.fight.taken < 3 else 2]


## She lost: they are gone, with him, and with what she had on her.
func lost() -> void:
	var n := men.size()
	var by := FightView.count(n)
	var m: Man = g.men.hugo
	var note := {"cornered": "cornered by %s on %s" % [by, cur.on], "hurt": "hurt and held by %s on %s" % [by, cur.on], "afraid": "driven to the edge of %s by %s" % [cur.on, by]}.get(cur.kind, "robbed of his %s by %s" % [cur.get("thing", {}).get("n", ""), by]) as String
	var took: int = g.robbed()
	pending = ["do", "Come round in the street.", "come round in the street in front of %s, alone: she had gone up onto its roof to help a man, fought %s there with her bare fists, and lost" % [cur.place, by],
		"%s gone, and %s taken %s along. %s: %s. The one she had come for was %s, %s. %s What they want with him, where he is now, how she got down here and how badly she is hurt is for the story to say.%s" % [
			"They are" if n > 1 else "The man is", "have" if n > 1 else "has", m.n, "They were" if n > 1 else "He was", FightView.looks(men), m.n, Man.WHO.hugo.is,
			("They took %d yen from her." % took if n > 1 else "He took %d yen from her." % took) if took > 0 else "The money she had on her is gone too.", " The two had talked before." if g.talked.has("hugo") else ""]]
	nights.append({"kind": cur.kind, "lot": cur.lot, "note": note, "end": "lost", "day": g.day})
	g.story.facts["hugo"] = _fact()
	cur.st = "gone"
	_no_thing()
	m.away()


func _fact() -> String:
	var q: Dictionary = nights[-1]
	return "On the night of day %d he was %s, and %s." % [q.day, q.note, {"met": "she fought for him and won", "lost": "she fought for him and lost; they took him away with them"}.get(q.end, "nobody came, though she had heard him call")]


func _before() -> String:
	if nights.is_empty():
		return ""
	var q: Dictionary = nights[-1]
	return " Once before, on the night of day %d, he was %s; %s." % [q.day, q.note, {"met": "she fought for him and won", "lost": "she fought for him and lost, and they took him away"}.get(q.end, "she never went to him")]


## Nobody came: he is gone, and the story hears of it.
func _missed() -> void:
	var on: String = cur.on
	var m: Man = g.men.hugo
	var note: String = ("held by %s on %s" % [FightView.count(men.size()), on]) if cur.kind != "lost" else "robbed by %s, who were up on %s" % [FightView.count(men.size()), on]
	var from: String = "in the street in front of " + str(cur.place) if cur.kind == "lost" else "from " + on
	pending = ["do", "Leave the call for help %s unanswered." % from, "hear a man call for help %s for several minutes and not go to him; now the calling has stopped" % from,
		"It was %s, %s – %s. Nobody came. What became of him that night, and whether he knows that she heard him, is for the story to say." % [m.n, Man.WHO.hugo.is, note]]
	nights.append({"kind": cur.kind, "lot": cur.lot, "note": note, "end": "missed", "day": g.day})
	g.story.facts["hugo"] = _fact()
	cur.st = "gone"
	_no_thing()
	g.fight_over()
	if g.night_on:
		m.away()
	g.ui.tell("The calling has stopped.", 5.0)


func tick(dt: float) -> void:
	if not pending.is_empty() and g.story.linked() and g.story.not_yet() == "" and not g.ui.typing():
		var p := pending
		pending = []
		g.partner = ""
		g.ui.box.wait_for("")
		g.story.turn(p[0], p[1], p[2], p[3], {"hugo": g.story.facts.get("hugo", "")})
	if wait >= 0.0 and g.night_on:
		wait -= dt
		if wait < 0.0 and not spawn():
			wait = 5.0
	if calling():
		if not g.fight.on and g.fight.done == "":
			cur.left -= dt
		_whistle -= dt
		if _whistle <= 0.0 and not g.fight.on and g.fight.done == "":
			_whistle = 5.5
			var far: float = 700.0 if g.here != g.street else Vector2(g.hero.x - cur.x, g.hero.y - cur.y).length()
			g.sound.play("call", -8.0 - clampf(far / 90.0, 0.0, 16.0))
		if cur.left <= 0.0:
			_missed()
	elif cur.get("st", "") == "met" and not g.story.waiting and g.partner != "hugo" and g.men.hugo.place == g.street and g.men.hugo.far(g.hero) > 340.0: # (the talk is over and she is well away: he goes for his beer)
		var q: Array = g.bar.city.d.seat
		g.men.hugo.put(g.bar, q[0], q[1], 0.0, "up", "sit", "who sits at the end of the counter of Blue Hour Bar with his beer", q[2])
		g.men.hugo.reach = 34.0
