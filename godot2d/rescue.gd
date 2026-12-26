class_name Rescue extends Node
## The night: one of the men of the street is in trouble up on the roofs, or somebody has taken something from him, and he whistles for help. The game
## draws who, what kind of trouble and where; there are always men who hold him there. How she gets him out of it is hers: speak to them (whether they
## listen is for the story to say), fight (fight.gd), take him along and down through the hatch in the roof while they are still standing, or snatch
## what they took and be gone. Then she goes to him and E hands the meeting to the story. If she loses, they are gone, with him and with some of her
## money. If nobody comes, he is gone after a while, and the story hears of that too. (After the 3D game's rescue.gd and gang.gd.)

const WAIT := 25.0              # so long after nightfall he calls
const PATIENCE := 300.0
const LOW := ["clinic", "sento", "ramen", "sushi", "tailor", "bakery", "grill", "mart"]
const HIGH := ["records", "books", "laundry", "cafe", "pharmacy", "tea", "camera"]
const KINDS := ["cornered", "hurt", "afraid", "lost"]
const THINGS := {"keys": "key ring", "bag": "backpack"}
const ASKING := 24.0            # so long the story may take over what they say to her
const KNOWN := 6                # so many of those she met up there are remembered

var g: Node
var cur := {}                   # {who, kind, lot, on, st: calling | met | home | gone, left, thing, how}
var wait := -1.0
var nights: Array = []          # what was: {who, kind, lot, note, end, day}
var thing: Node2D
var fights := 0                 # how often she got the better of them: the first time there is one man, then two, then up to three
var men: Array = []             # those of tonight
var past: Array = []            # those she has met: {id, kind, how, day, lot}
var again := {}                 # …and the one of them who is there again tonight
var why := ""                   # why they let him go, in the story's words
var chance := -1.0              # (tests: how likely they listen)
var _whistle := 0.0
var _ask := 0                   # (which question is still open)
var _ask_t := 0.0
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
	shut()
	var w := who_is_out()
	cur = {}
	wait = -1.0
	if w != "":
		g.men[w].away()


func calling() -> bool:
	return cur.get("st", "") == "calling"


## Who is not where he usually is, because of tonight ("" nobody).
func who_is_out() -> String:
	return cur.who if cur.get("st", "") in ["calling", "met"] else ""


func him() -> Man:
	return g.men[cur.who]


# ---- who is up there
func draw() -> Array:
	var n := 1 if fights == 0 else 2 if fights == 1 else 3 if fights == 2 else _rng.randi_range(2, 3)
	var kinds: Array = ["common"]
	if n == 2:
		kinds = ["common", ["common", "fast"][_rng.randi() % 2]] if fights == 1 else [["heavy", "common"], ["fast", "fast"], ["heavy", "fast"]][_rng.randi() % 3]
	elif n == 3:
		kinds = ["heavy", "common", "fast"] if fights == 2 or _rng.randf() < 0.6 else ["common", "fast", ["common", "fast"][_rng.randi() % 2]]
	again = {}
	for q in past: # (those who were left standing want to see her again; the others meet her again sooner or later)
		if again.is_empty() and q.day < g.day and _rng.randf() < (0.45 if q.how in ["won", "left"] else 0.25) and (q.kind != "heavy" or fights > 0):
			again = q
	if not again.is_empty():
		if kinds.has(again.kind):
			kinds.erase(again.kind)
		else:
			kinds.pop_back()
		kinds.push_front(again.kind)
		if again.kind == "heavy": # (never two of those)
			for i in range(1, kinds.size()):
				kinds[i] = "common" if kinds[i] == "heavy" else kinds[i]
	var out: Array = []
	for k in kinds:
		var f := Fight.Foe.new()
		f.kind = k
		f.id = again.id if out.is_empty() and not again.is_empty() else k + str(1 + _rng.randi() % 2)
		if out.any(func(o): return o.id == f.id):
			f.id = k + ("2" if f.id.ends_with("1") else "1")
		out.append(f)
	return out


## They stand about him (or about what they have taken from him), each where there is room.
func _post(lot: String, mid: Vector2, apart := 24.0) -> bool:
	men = draw()
	var had: Array = [mid]
	for f in men:
		var best: Variant = null
		for i in 90:
			var at: Variant = spot(lot, false, 8.0)
			if at == null:
				break
			var p := Vector2(at.x, at.y)
			if had.any(func(q): return Fight.flat(q.x - p.x, q.y - p.y).length() < apart):
				continue
			if best == null or Fight.flat(p.x - mid.x, p.y - mid.y).length() < Fight.flat(best.x - mid.x, best.y - mid.y).length():
				best = p
		if best == null:
			if apart < 18.0 and had.size() > 1: # (a small roof: fewer of them)
				men = men.slice(0, had.size() - 1)
				return true
			return false
		had.append(best)
		f.x = best.x
		f.y = best.y
		var d := mid - (best as Vector2)
		f.view = ("right" if d.x > 0.0 else "left") if absf(d.x) > absf(d.y) else ("down" if d.y > 0.0 else "up")
	return true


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


## Who calls: somebody of the street, not the policeman, not one who was up there lately or is where she is. The first time it is Hugo.
func _pick() -> String:
	if nights.is_empty():
		return "hugo"
	var late: Array = nights.slice(-4).map(func(q): return q.who)
	var ks: Array = Man.WHO.keys().filter(func(k): return k != "daigo" and not late.has(k) and (g.here == g.street or g.men[k].place != g.here))
	return ks[_rng.randi() % ks.size()]


func spawn(kind := "", lot := "", who := "") -> bool:
	var c: City = g.street.city
	wait = -1.0 # (one call a night)
	shut()
	if who_is_out() != "":
		him().away()
	if who == "":
		who = _pick()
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
		var at: Variant = null
		for i in 10:
			at = spot(id, kind == "afraid", 13.0 - 0.6 * i)
			if at != null and _post(id, Vector2(at.x, at.y), maxf(15.0, 24.0 - 2.0 * i)):
				break
			at = null
		if at == null:
			continue
		cur = {"who": who, "kind": kind, "lot": id, "place": h.n, "on": "the roof of " + h.n, "st": "calling", "left": PATIENCE, "high": h.h, "x": at.x, "y": at.y, "z": at.z, "how": "", "hatch": false, "x0": h.x0, "x1": h.x1}
		if kind == "lost": # (he stands in the street and looks up; what was taken from him is on the roof)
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
		him().put(g.street, cur.x, cur.y, cur.z, "up" if kind == "lost" else "down", {"cornered": "crouch", "hurt": "hurt", "afraid": "crouch", "lost": "idle"}[kind], _where())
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


## Where the yellow mark points: to him, or to what was taken from him, once she knows of it.
func mark() -> Variant:
	if not calling():
		return null
	if cur.kind == "lost" and cur.thing.told and not cur.thing.got:
		return Vector2(cur.thing.x, cur.thing.y - cur.thing.z - 8.0)
	var m := him()
	return Vector2(m.x, m.y - m.z - 42.0)


func thing_near() -> bool:
	if not calling() or cur.kind != "lost" or cur.thing.got or g.here != g.street:
		return false
	return absf(g.hero.z - cur.thing.z) < 12.0 and Vector2(g.hero.x - cur.thing.x, g.hero.y - cur.thing.y).length() < 22.0


func take() -> void:
	cur.thing.got = true
	_no_thing()
	g.sound.play("grab", -8.0)
	if g.fight.standing() > 0:
		cur.how = "snatched"
		if not g.fight.on:
			g.fight._wake()
		g.ui.tell("You have the %s. Now off this roof – %s is down in front of %s." % [cur.thing.n, him().n, cur.place], 5.0)
	else:
		g.ui.tell("You have the %s. Bring it down to %s, in front of %s." % [cur.thing.n, him().n, cur.place], 6.0)


# ---- before a fight, and out of it
func _hatch() -> Vector3:
	var q: Array = g.street.city.d.traps[cur.lot]
	return Vector3(q[0], q[1], q[2])


func _at_hatch() -> bool:
	var h := _hatch()
	return absf(g.hero.z - h.z) < 10.0 and Fight.flat(g.hero.x - h.x, g.hero.y - h.y).length() < 24.0


## What E does up there beside the usual ("" nothing).
func hand() -> String:
	if cur.is_empty() or g.here != g.street or cur.st not in ["calling", "met"]:
		return ""
	var f: Fight = g.fight
	var m := him()
	if cur.st == "met":
		return "take %s down through the hatch" % Man.WHO[cur.who].short if m.z > 44.0 and m.place == g.street and _at_hatch() and m.far(g.hero) < 150.0 else ""
	if f.act not in ["", "dodge"]:
		return ""
	if f.faces() and not f.asked and absf(g.hero.z - float(cur.high)) < 10.0:
		return "speak to %s" % ("them" if men.size() > 1 else "him")
	if f.on and thing_near():
		return "snatch the %s" % cur.thing.n
	if not f.on or cur.kind == "lost":
		return ""
	if f.esc == "with" and _at_hatch():
		return ("down the hatch with %s" if cur.hatch else "open the hatch") % ([Man.WHO[cur.who].short] if cur.hatch else [])
	if f.esc == "" and absf(g.hero.z - m.z) < 10.0 and Fight.flat(m.x - g.hero.x, m.y - g.hero.y).length() < 28.0:
		return "take %s along to the hatch" % Man.WHO[cur.who].short
	return ""


## True: E was meant for that.
func hand_act() -> bool:
	var what := hand()
	var f: Fight = g.fight
	var m := him() if not cur.is_empty() else null
	if what == "":
		return false
	if what.begins_with("speak"):
		_speak()
	elif what.begins_with("snatch"):
		take()
	elif what.begins_with("take") and cur.st == "met":
		_down(false)
	elif what.begins_with("take"):
		f.take(m.x, m.y, 50.0 if cur.kind == "hurt" else 74.0)
		g.ui.tell("%s comes with you. The hatch in the roof leads down into the house." % Man.WHO[cur.who].short, 3.5)
	elif what.begins_with("open"):
		f.open_hatch()
		g.sound.play("door", -12.0)
	else:
		_down(true)
	return true


## (fight.gd says so when she has not been hit meanwhile)
func opened() -> void:
	_lid(true)
	cur.hatch = true
	var h := _hatch()
	g.fight.goal = Vector2(h.x, h.y + 9.0)
	g.sound.play("door", -8.0)


func _lid(open: bool) -> void:
	if not cur.is_empty():
		g.street.swap_trap(_hatch().x - 14.0, open)


func shut() -> void:
	if not cur.is_empty() and cur.hatch:
		_lid(false)
		cur.hatch = false


## In the dark: the two of them are down in the street, before the house.
func _down(fled: bool) -> void:
	var m := him()
	var h := _hatch()
	if fled and Fight.flat(m.x - h.x, m.y - h.y).length() > 46.0:
		g.ui.tell("%s is not with you yet." % Man.WHO[cur.who].short, 2.0)
		return
	g._going = true
	g.sound.play("door", -8.0)
	g.ui.dark(func():
		g._going = false
		var x: float = g.street_before(cur.x0, cur.x1)
		if fled:
			cur.how = "fled"
			cur["blows"] = g.fight.taken
			_settle("left")
			g.fight_over()
			g._give_later()
			cur.left = maxf(cur.left, 150.0)
		shut()
		m.put(g.street, x + 22.0, g.street.city.front + 27.0, 0.0, "left", "hurt" if cur.kind == "hurt" and fled else "idle", "who is safe down in the street in front of %s, where she brought him through the house" % cur.place)
		cur.x = m.x
		cur.y = m.y
		cur.z = 0.0
		g.hero.put(x, g.street.city.front + 27.0)
		g.hero.face = "right"
		g._follow(100.0)
		if fled:
			g.ui.tell("Out of there. %s is out of breath, and safe." % Man.WHO[cur.who].short, 5.0), 0.5)


## She says it to their faces, without raising a hand. Whether they listen is for the story to say.
func _speak() -> void:
	var f: Fight = g.fight
	f.asked = true
	_ask += 1
	_ask_t = 0.0
	why = ""
	var me := _ask
	var n := men.size()
	var m := him()
	g.ui.tell("You tell %s to let %s." % ["them" if n > 1 else "him", ("go of " + Man.WHO[cur.who].short) if cur.kind != "lost" else "have the %s back" % cur.thing.n], 3.0)
	if not g.story.can(1, 14):
		_guess.call_deferred(me)
		return
	var facts := "At night, up on %s, %s %s, a man of the street. She has climbed up to them alone, stops a few steps away and tells %s to %s, without raising a hand.%s %s" % [cur.on, FightView.count(n) + (" have" if n > 1 else " has") + (" cornered" if cur.kind != "lost" else " the %s they took from" % cur.thing.n),
		m.n, "them" if n > 1 else "him", "let him go" if cur.kind != "lost" else "give it back", _again(), g.traits.clause("courage")]
	g.story.ask("decide", {"name": "the %smen on the roof" % ["", "", "two ", "three "][n] if n > 1 else "the man on the roof", "role": "threatening another man on a roof", "bond": "strangers" if again.is_empty() else "they have met before, and not as friends", "kind": "stand", "facts": facts.strip_edges().left(400)},
		func(d: Dictionary):
			if me == _ask and f.asked:
				if d.get("ok", false):
					why = str(d.get("why", "")).strip_edges().trim_suffix(".").left(110)
					_answer(bool(d.get("yes", false)))
				else:
					_guess(me))


## Nobody can say: now and then they do, the sooner the more people say of her – and no reason is made up.
func _guess(me: int) -> void:
	if me != _ask or not g.fight.asked:
		return
	var p: float = 0.22 + 0.06 * g.traits.step("courage") + 0.04 * g.traits.step("empathy") - 0.06 * (men.size() - 1)
	if not again.is_empty():
		p += 0.2 if again.how in ["down", "gone", "talked"] else -0.15
	_answer((chance if chance >= 0.0 else _rng.randf()) < p if chance < 0.0 else chance >= 0.5)


func _answer(yes: bool) -> void:
	_ask += 1
	var many := men.size() > 1
	var end := "." if why == "" else ": %s." % why
	if yes:
		cur.how = "talked"
		_settle("talked")
		g.fight.talked()
		g.ui.tell(("They let it be" if many else "He lets it be") + end, 6.0)
	else:
		g.ui.tell(("They will not hear of it" if many else "He will not hear of it") + end, 4.5)
		why = ""
		g.fight.asked = false
		g.fight._wake()


## Those of tonight remember her, and she them.
func _settle(how: String) -> void:
	for o in men:
		past = past.filter(func(q): return q.id != o.id)
		past.append({"id": o.id, "kind": o.kind, "how": o.way if o.way != "" else how, "day": g.day, "lot": cur.lot})
	past = past.slice(-KNOWN)


func _again() -> String:
	if again.is_empty():
		return ""
	var n: int = maxi(1, g.day - int(again.day))
	return " She has met %s before, %s: %s." % ["him" if men.size() == 1 else "one of them (%s)" % str(FightView.WORDS[again.id]).get_slice(",", 0).get_slice(" with ", 0).get_slice(" in a ", 0), "last night" if n == 1 else "%d nights ago" % n,
		{"down": "she knocked him out in a fight", "gone": "she beat him in a fight, and he made off", "won": "he beat her in a fight and robbed her", "left": "she got away from him with nothing decided", "talked": "he let a man go because she asked him to"}.get(again.how, "they fought")]


# ---- with him
## E beside him while he calls. True: that was it.
func act() -> bool:
	if not calling():
		return false
	var s: Story = g.story
	var m := him()
	var id: String = cur.who
	var h := metres()
	var n := men.size()
	var by := FightView.count(n)
	var them := "them" if n > 1 else "that man"
	var who := "%s is %s." % [m.n, Man.WHO[id].is]
	var old: String = " The two have talked before." if g.talked.has(id) else " The two have never spoken before."
	var before := _before()
	var on: String = cur.on
	g.partner = id
	if cur.kind == "lost" and not cur.thing.got:
		if cur.thing.told:
			return false
		cur.thing.told = true
		s.turn("do", "Talk to %s." % m.n, "walk up to %s, who stands in the street in front of %s, looks up at its roof and has been calling for someone to help" % [m.n, cur.place],
			"%s %s took his %s from him and %s up there with it, on %s, about %d metres above the street.%s What %s of him and what it means to him is for the story to say. She has not gone up there yet.%s" % [who, by.left(1).to_upper() + by.substr(1), cur.thing.n, "are" if n > 1 else "is", on, h, old, "they want" if n > 1 else "the man wants", before],
			{id: "Right now: he stands in the street in front of %s; %s took his %s and %s up on its roof with it." % [cur.place, by, cur.thing.n, "are" if n > 1 else "is"]})
		g.talked[id] = true
		return true
	var how: String = cur.how
	if g.fight.standing() > 0 and how not in ["fled", "snatched"]:
		g.ui.tell("Not while %s still standing." % ("they are" if g.fight.standing() > 1 else "that man is"), 2.5)
		return true
	if how == "":
		how = "won"
		cur.how = how
		_settle("won")
	var foes := (" Those who held him there: " if cur.kind != "lost" else " Those who had it: ") + FightView.looks(men) + "." + _again()
	var end: String = {
		"won": " She fought %s with her bare fists and won. %s %s" % [them, FightView.ends(men), _blows(g.fight.taken)],
		"talked": " She told %s to let it be, and without a blow %s%s." % [them, "they went" if n > 1 else "he went", "" if why == "" else " (%s)" % why],
		"fled": " In the middle of the fight she took him along, through the hatch in the roof and down the stairs of the house; %s stayed behind up there. %s" % ["the men" if n > 1 else "the man", _blows(int(cur.get("blows", 0)))],
		"snatched": " She got it from under %s noses and was gone before anything was decided. %s" % ["their" if n > 1 else "his", _blows(g.fight.taken)]}[how]
	var after := " Who %s, what %s of him and what comes of it is for the story to say." % ["they were" if n > 1 else "that was", "they wanted" if n > 1 else "the man wanted"]
	var did: String = {"won": "after beating %s in a fight with her bare fists" % them, "talked": "after talking %s into letting him go" % them, "fled": "", "snatched": ""}[how]
	var note := ""
	var kind: String = cur.kind
	var event := ""
	var state := ""
	var now := ""
	match kind:
		"cornered":
			note = "cornered by %s on %s" % [by, on]
			event = "go over to %s, whom %s had cornered up on %s, %s" % [m.n, by, on, did]
			now = "%s had cornered him up on %s" % [by, on]
		"hurt":
			note = "hurt and held by %s on %s" % [by, on]
			event = "kneel down by %s, who sits hurt on %s, %s" % [m.n, on, did.replace(them, by + " who stood over him")]
			state = " He cannot walk by himself; what happened to him and how bad it is, is for the story to say."
			now = "he is hurt and cannot walk by himself; %s stood over him on %s" % [by, on]
		"afraid":
			note = "driven to the edge of %s by %s" % [on, by]
			event = "go over to %s, who crouches at the very edge of %s, where %s had driven him, %s, and speak to him gently" % [m.n, on, by, did]
			state = " The street is about %d metres below, and he is frozen with fear: he cannot make himself move." % h if how != "fled" else ""
			now = "%s drove him to the very edge of %s, and the fear is still in him" % [by, on]
		_:
			note = "robbed of his %s by %s" % [cur.thing.n, by]
			event = "bring %s, down in the street, the %s that %s had taken from him and had up on %s" % [m.n, cur.thing.n, by, on]
			now = "he stands in the street in front of %s; she has just brought him back his %s, which %s had taken from him" % [cur.place, cur.thing.n, by]
	if how == "fled":
		event = "catch her breath with %s, down in the street in front of %s: she has just got him away from %s up on its roof" % [m.n, cur.place, by]
	s.turn("do", {"lost": "Bring %s his %s back." % [m.n, cur.thing.n if kind == "lost" else ""]}.get(kind, "Go over to %s." % m.n), event, (who + state + foes + end + after + old + before).strip_edges(), {id: "Right now: " + now + "."})
	cur.st = "met"
	cur["note"] = note
	g.talked[id] = true
	nights.append({"who": id, "kind": kind, "lot": cur.lot, "note": note, "end": how, "day": g.day})
	m.where = ("with whom she is up on %s, where it happened" % on) if m.z > 44.0 else "who is down in the street in front of %s" % cur.place
	s.facts[id] = _fact(id)
	if m.move != "hurt" or how == "talked" and kind != "hurt":
		m.move = "idle"
	g.traits.grow("courage", 1.5, g.day)
	g.keep()
	return true


func _blows(n: int) -> String:
	return ["She came out of it without a scratch.", "She took a blow or two herself.", "She has taken hard blows herself."][0 if n == 0 else 1 if n < 3 else 2]


## She lost: they are gone, with him, and with some of what she had on her.
func lost() -> void:
	var n := men.size()
	var by := FightView.count(n)
	var m := him()
	var id: String = cur.who
	var note: String = {"cornered": "cornered by %s on %s" % [by, cur.on], "hurt": "hurt and held by %s on %s" % [by, cur.on], "afraid": "driven to the edge of %s by %s" % [cur.on, by]}.get(cur.kind, "robbed of his %s by %s" % [cur.get("thing", {}).get("n", ""), by])
	var took: int = g.robbed()
	_settle("won")
	nights.append({"who": id, "kind": cur.kind, "lot": cur.lot, "note": note, "end": "lost", "day": g.day})
	g.story.facts[id] = _fact(id)
	g.queue_turn("Come round in the street.", "come round in the street in front of %s, alone: she had gone up onto its roof to help a man, fought %s there with her bare fists, and lost" % [cur.place, by],
		"%s gone, and %s taken %s along. %s: %s.%s The one she had come for was %s, %s. %s What they want with him, where he is now, how she got down here and how badly she is hurt is for the story to say.%s" % [
			"They are" if n > 1 else "The man is", "have" if n > 1 else "has", m.n, "They were" if n > 1 else "He was", FightView.looks(men), _again(), m.n, Man.WHO[id].is,
			("%s took %s from her." % ["They" if n > 1 else "He", Work.yen(took)]) if took > 0 else "She had no money on her to take.", " The two had talked before." if g.talked.has(id) else ""], {id: g.story.facts[id]})
	shut()
	cur.st = "gone"
	_no_thing()
	m.away()
	g.keep()


const ENDS := {"won": "she fought for him and won", "talked": "she talked them into letting him go, without a blow", "fled": "she got him away from them, down through a hatch in the roof", "snatched": "she took it back from under their noses",
	"lost": "she fought for him and lost; they took him away with them", "missed": "nobody came, though she had heard him call"}


func _last(id: String) -> Dictionary:
	for i in range(nights.size() - 1, -1, -1):
		if nights[i].who == id:
			return nights[i]
	return {}


func _fact(id: String) -> String:
	var q := _last(id)
	return "" if q.is_empty() else "On the night of day %d he was %s, and %s." % [q.day, q.note, ENDS[q.end]]


func _before() -> String:
	var q := _last(cur.who)
	return "" if q.is_empty() else " Once before, on the night of day %d, he was %s; %s." % [q.day, q.note, ENDS[q.end]]


## Nobody came: he is gone, and the story hears of it.
func _missed() -> void:
	var on: String = cur.on
	var m := him()
	var id: String = cur.who
	var by := FightView.count(men.size())
	var note: String = ("held by %s on %s" % [by, on]) if cur.kind != "lost" else "robbed by %s, who were up on %s" % [by, on]
	var from: String = "in the street in front of " + str(cur.place) if cur.kind == "lost" else "from " + on
	nights.append({"who": id, "kind": cur.kind, "lot": cur.lot, "note": note, "end": "missed", "day": g.day})
	g.story.facts[id] = _fact(id)
	g.queue_turn("Leave the call for help %s unanswered." % from, "hear a man call for help %s for several minutes and not go to him; now the calling has stopped" % from,
		"It was %s, %s – %s. Nobody came. What became of him that night, and whether he knows that she heard him, is for the story to say." % [m.n, Man.WHO[id].is, note], {id: g.story.facts[id]})
	shut()
	cur.st = "gone"
	_no_thing()
	g.fight_over()
	m.away()
	g.ui.tell("The calling has stopped.", 5.0)
	g.keep()


func tick(dt: float) -> void:
	if wait >= 0.0 and g.night_on and not g.trial.busy():
		wait -= dt
		if wait < 0.0 and not spawn():
			wait = 5.0
	if cur.is_empty():
		return
	var f: Fight = g.fight
	if f.asked:
		_ask_t += dt
		if _ask_t > ASKING:
			_guess(_ask)
	if f.ward != null and calling() and cur.how != "fled": # (he is where the fight says he is)
		var going := f.ward.steps != float(cur.get("steps", 0.0))
		cur["steps"] = f.ward.steps
		him().loose(f.ward.x, f.ward.y, f.ward.view, "walk" if going else "crouch" if f.esc != "with" else "idle", int(f.ward.steps / 8.0) % 6 if going else 0)
	if calling():
		if not f.on and f.done == "" and not f.asked:
			cur.left -= dt
		_whistle -= dt
		if _whistle <= 0.0 and not f.on and f.done == "" and cur.how == "":
			_whistle = 5.5
			var far: float = 700.0 if g.here != g.street else Vector2(g.hero.x - cur.x, g.hero.y - cur.y).length()
			g.sound.play("call", -8.0 - clampf(far / 90.0, 0.0, 16.0))
		if cur.left <= 0.0:
			_missed()
	elif cur.st == "met" and not g.story.waiting and g.partner != cur.who and him().place == g.street and him().far(g.hero) > 340.0: # (the talk is over and she is well away)
		var id: String = cur.who
		shut()
		cur.st = "home"
		him().away()
		if id == "hugo": # (he goes for his beer)
			var q: Array = g.bar.city.d.seat
			g.men.hugo.put(g.bar, q[0], q[1], 0.0, "up", "sit", "who sits at the end of the counter of Blue Hour Bar with his beer", q[2])
			g.men.hugo.reach = 34.0
		g._people()
