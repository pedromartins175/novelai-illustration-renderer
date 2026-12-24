class_name Gang
extends Node
## The men of a fight on a roof (fight.gd has the rules of it): how many come and of what kind, whether one of them is an old
## acquaintance, what goes before it (they see her, and she can speak to them – whether they listen is for the story to say),
## the way out of it (taking the threatened man along, down through the hatch in the roof), and how all of it is told.

const KNOWN := 6               # so many of them are remembered
const WAITS := 7.0             # so long they look at her before they come
const TOO_NEAR := 2.3          # …or until she is so near
const PATIENCE := 22.0         # so long the story may take over what they say to it
const OPEN := 0.9              # the lid takes so long, if nobody hits her meanwhile
const WITH := 4.0              # how fast he runs beside her
# the hatches: a house's roof → [x, z, how it is turned] (where they are clear of all that stands there: tools/dev/hatches.gd finds the places)
const HATCH := {
	"ramen": [[65.1, 19.3, 0.0]], "tailor": [[65.1, 57.4, 0.0]], "grill": [[65.1, 91.0, 0.0]], "sushi": [[84.9, 45.7, 3.142]], "bakery": [[84.9, 72.1, 0.0]],
	"books": [[65.1, 36.8, 0.0]], "laundry": [[61.7, 50.5, 1.571]], "cafe": [[65.1, 69.1, 3.142]], "pharmacy": [[61.9, 85.6, 1.571]], "records": [[84.9, 25.1, 3.142]],
	"mart": [[84.9, 28.3, 0.0], [84.9, 38.2, 3.142]], "arcade": [[88.1, 55.2, -1.571]], "tea": [[84.9, 80.3, 0.0]]}
const GIANT := "a giant of a man in "
const QUICK := "a wiry, quick man in "

var f: Fights
var g: Node
var mood := ""                 # before it: "" · "face" they look at her · "asked" she spoke to them · "no" they would not listen
var t := 0.0
var why := ""                  # what made them go, in the story's words
var said := ""                 # (what the story answered: it is only shown once she has finished)
var esc := ""                  # the one she came for: "" where he was · "with" runs with her · "held"
var kept := 0.0                # …since they last let go of him
var pace := 0.0
var going := false             # the two are on their way down
var hatches: Array = []        # {lot, pos, rot, lid, open}
var lot := ""
var only: Array = []           # (tests, pictures: these kinds come)
var all: Array = []
var again := {}                # the acquaintance among them (as he is remembered)
var chance := -1.0             # (tests)
var _seq := 0
var _via: Variant = null
var _via_t := 0.0
var _grab := 2.0
var _rng := RandomNumberGenerator.new()


func setup(fights: Fights) -> void:
	f = fights
	g = f.g
	_rng.randomize()


# ---- who comes ----
## Of what kinds: one at first, and more the more she has beaten; never two giants.
func draw(room: float) -> Array:
	if not only.is_empty():
		return only.duplicate()
	var won := int(f.data.won)
	var r := _rng.randf()
	var out: Array = ["common"]
	if won in [1, 2]:
		out = ["common"] if r < 0.35 else (["fast"] if r < 0.65 else ["common", "common"])
	elif won > 2:
		out = ["heavy"] if r < 0.18 else (["fast"] if r < 0.28 else (["common", "fast"] if r < 0.55 else (["heavy", "common"] if r < 0.75 else (["common", "common", "fast"] if r < 0.9 else ["heavy", "fast", "common"]))))
	if out.size() > 1 and f.level() < -0.5: # (it went badly for her lately)
		out.pop_back()
	while out.size() > 1 and room < 14.0 + 9.0 * out.size():
		out.pop_back()
	return out


func come(at: Dictionary, not_like: String) -> void:
	over()
	lot = str(at.get("lot", ""))
	for h in hatches:
		_lid(h, 0.0)
	var kinds := draw(float(at.get("room", 99.0)))
	var looks: Array = Fights.MEN.keys().filter(func(k): return k != not_like)
	looks.shuffle()
	again = {}
	if only.is_empty() or chance >= 0.0:
		for m in f.data.men: # (those who were left standing want to see her again; the others sooner or later meet her again)
			if again.is_empty() and str(m.b) != not_like and int(m.d) < int(g.day.day) and (chance if chance >= 0.0 else _rng.randf()) < (0.45 if str(m.how) in ["won", "left"] else 0.25):
				again = m
	if not again.is_empty():
		(f.data.men as Array).erase(again)
		kinds[0] = str(again.t)
		if str(again.t) == "heavy":
			for i in range(1, kinds.size()):
				if kinds[i] == "heavy": kinds[i] = "common"
		looks.erase(str(again.b))
		looks.push_front(str(again.b))
	f.body = looks[0]
	for i in kinds.size():
		var p: Vector3 = at.foe if i == 0 else _beside(at)
		var one := f._add(kinds[i], p, at.victim, looks[i % looks.size()])
		one.hp *= [1.0, 0.8, 0.66][kinds.size() - 1]
		one.full = one.hp
		all.append(one)


## Room for one more of them, round the man they have cornered.
func _beside(at: Dictionary) -> Vector3:
	var v: Vector3 = at.victim
	var on: Vector3 = (at.foe as Vector3) - v
	for far: float in [1.5, 1.9, 2.4, 3.0]:
		for a: float in [0.9, -0.9, 0.6, -0.6, 1.3, -1.3, 0.3, 0.0]:
			var p := v + on.normalized().rotated(Vector3.UP, a) * far
			if f._clamp(p) == p and f.clear(p) and f._reaches(at.foe, p) and f.foes.all(func(o): return Fights._flat(o.p - p) > 1.1):
				return p
	return at.foe


## All who came, also those who lie there or are gone by now.
func men() -> Array:
	return all


## It is over with them, however it went.
func over() -> void:
	all = []
	mood = ""
	why = ""
	said = ""
	esc = ""
	t = 0.0
	going = false
	_seq += 1
	_via = null


## Who gets away remembers her, and so does she: some other night one of them may stand up there again.
func settled(how: String) -> void:
	for o in men():
		var was := {"b": o.body, "t": o.type, "how": o.end if o.end != "" else {"lost": "won", "talked": "talked"}.get(how, "left"), "d": int(g.day.day), "lot": lot}
		var list: Array = (f.data.men as Array).filter(func(m): return m.b != o.body)
		list.append(was)
		f.data.men = list.slice(-KNOWN)
	esc = ""
	g.bonds.touch()


# ---- before it ----
## One of them sees her come. She walks up: they look at her, and she can say something. She comes running: it begins.
func sees_her(o: Dictionary, far: float) -> void:
	if mood in ["asked", "face"]:
		return
	if mood == "no" or f.ended != "" or f._on or far < TOO_NEAR or g.go_speed > 6.0 or f.act != "":
		f._wake(o)
		return
	mood = "face"
	t = 0.0
	for q in f.up():
		f._begin(q, "face")
	f._note("face")


func facing() -> bool:
	return mood in ["face", "asked"] and not f._on


func asking() -> bool:
	return mood == "asked"


## The one who does the talking while they wait.
func speaks(o: Dictionary) -> bool:
	return mood == "face" and o.id == f.ID + "0"


func struck() -> void:
	if facing():
		for o in f.up():
			f._wake(o)
			return


func begins() -> void:
	if mood in ["face", "asked"]:
		mood = "no"


func _ask() -> void:
	mood = "asked"
	t = 0.0
	said = ""
	_seq += 1
	var me := _seq
	f._start("talk")
	f._note("talk")
	var cur: Dictionary = g.rescues.cur
	var many := men().size()
	var facts: String = "At night, up on %s, %s %s cornered %s, a man of the street. She has climbed up to them alone, stops a few steps away and tells %s to let him go, without raising a hand.%s %s" % [cur.on, who(),
		"have" if many > 1 else "has", cur.n, "them" if many > 1 else "him", again_line(), g.traits.clause("courage")]
	var asked: bool = g.bonds.ai and g.bonds.can_stand and g.dates._linked() and g.bonds.ask("decide", {"name": "the %smen on the roof" % (["", "", "two ", "three "][many]) if many > 1 else "the man on the roof", "role": "threatening another man on a roof", "bond": "strangers" if again.is_empty() else "they have met before, and not as friends",
		"kind": "stand", "facts": facts.strip_edges().left(400)}, func(d: Dictionary):
		if me == _seq and mood == "asked" and said == "":
			if d.get("ok", false):
				why = Bonds._tidy(d.get("why", ""), 110).trim_suffix(".")
				said = "yes" if bool(d.get("yes", false)) else "no"
			else:
				_guess())
	if not asked:
		_guess()


## Nobody can say: now and then they do, the more people say of her the sooner – and no reason is made up.
func _guess() -> void:
	why = ""
	var p: float = 0.22 + 0.06 * g.traits.step("courage") + 0.04 * g.traits.step("empathy") - 0.06 * (men().size() - 1)
	if not again.is_empty(): p += 0.2 if str(again.how) in ["down", "gone", "talked"] else -0.15
	said = "yes" if (chance if chance >= 0.0 else _rng.randf()) < p else "no"


func _answered() -> void:
	var many := men().size() > 1
	if f.act == "talk": f.act = ""
	if said == "yes":
		f.ended = "talked"
		f._note("talked")
		for o in f.up():
			o.end = "talked"
			f._walks_off(o)
		settled("talked")
		mood = ""
		g._flash(("They let him go" if many else "He lets him go") + ("." if why == "" else ": %s." % why), 6.0)
		return
	mood = "no"
	g._flash(("They will not hear of it" if many else "He will not hear of it") + ("." if why == "" else ": %s." % why), 5.0)
	why = ""
	for o in f.up():
		f._wake(o)
		return


# ---- the way out of it ----
func build() -> void:
	hatches = []
	for id in HATCH:
		var b: Dictionary = g.rescues._box(id)
		if b.is_empty(): continue
		for q in HATCH[id]:
			_hatch(id, Vector3(q[0], float(b.get("stand", b.h)), q[1]), float(q[2]))


func _hatch(id: String, p: Vector3, rot: float) -> void:
	var at := AnimeProps.place(g.town, "roof_hatch", p, rot)
	if at == null:
		return
	var lid := AnimeProps.place(at, "roof_hatch_lid", Vector3(0, 0.425, -0.52))
	var firm := StaticBody3D.new()
	var cs := CollisionShape3D.new()
	var bs := BoxShape3D.new()
	bs.size = Vector3(1.1, 0.46, 1.1)
	cs.shape = bs
	cs.position.y = 0.23
	firm.add_child(cs)
	at.add_child(firm)
	hatches.append({"lot": id, "pos": p, "rot": rot, "lid": lid, "open": 0.0, "want": 0.0})


func _lid(h: Dictionary, want: float) -> void:
	h.want = want
	if want == 0.0: h.open = 0.0
	if h.lid: (h.lid as Node3D).rotation.x = -1.95 * float(h.open)


## The one of this roof (she can reach) – {} there is none.
func hatch() -> Dictionary:
	for h in hatches:
		if h.lot == lot and f.area.grow(0.2).has_point(Vector2(h.pos.x, h.pos.z)):
			return h
	return {}


func _at_hatch() -> bool:
	var h := hatch()
	return not h.is_empty() and Fights._flat(g.hero.position - h.pos) < 1.55


func _name() -> String:
	var n := str(g.rescues.cur.n)
	return n.get_slice(" ", 0) + " " + n.get_slice(" ", n.get_slice_count(" ") - 1) if n.begins_with("Dr. ") or n.begins_with("Officer ") else n.get_slice(" ", 0)


## What E does in a fight ("" nothing).
func prompt() -> String:
	if going or g.zone != "street" or men().is_empty() or f.act in ["down", "hit", "Fight_Fly", "open", "talk"] or not g.on_ground or g.rescues.cur.is_empty() or f._reading():
		return ""
	var first: String = _name()
	if mood == "face":
		return "E · Speak to %s" % ("them" if men().size() > 1 else "him") if Fights._flat(g.hero.position - f.up()[0].p) < Fights.NEAR + 1.0 else ""
	if not f._on or f.up().is_empty() or hatch().is_empty():
		return ""
	if esc == "with" and _at_hatch():
		return "E · Down the hatch with %s" % first if float(hatch().want) > 0.0 else "E · Open the hatch"
	if esc != "with" and Fights._flat(g.hero.position - g.rescues.cur.pos) < 1.7:
		return "E · Take %s along to the hatch" % first
	return ""


## True: E was meant for this.
func act() -> bool:
	var what := prompt()
	if what == "":
		return false
	if what.begins_with("E · Speak"):
		_ask()
	elif what.begins_with("E · Take"):
		esc = "with"
		_grab = 1.4
		f._note("takes")
		for o in f.up():
			if o.st == "hold": f._begin(o, "circle")
		g._flash("%s runs with you. The hatch in the roof leads down into the house." % _name(), 3.5)
	elif what.begins_with("E · Open"):
		if f.act in ["", "guard"]:
			f._start("open")
			if g.sound: g.sound._play("door", 0.7)
	else:
		_down()
	return true


## The lid is up.
func opened() -> void:
	var h := hatch()
	if h.is_empty(): return
	_lid(h, 1.0)
	f._note("opened")
	_down()


func _down() -> void:
	var h := hatch()
	if esc != "with" or Fights._flat(g.rescues.cur.pos - h.pos) > 3.0:
		g._flash("%s is not with you." % _name(), 2.0)
		return
	going = true
	f._safe = 9.0
	if g.sound: g.sound._play("door", 0.8)
	g.day._blink(_below.bind(_seq))


## In the dark: the two of them are down in the street, before the house.
func _below(me: int) -> void:
	if me != _seq or g.rescues.cur.is_empty():
		return
	var c: Dictionary = g.rescues.cur
	var b: Dictionary = g.rescues._box(str(c.lot))
	f.ended = "fled"
	f._on = false
	f._safe = 0.5
	f.act = ""
	f._note("fled")
	c["fled"] = [who(), men().size(), again_line(), f.hits_taken]
	settled("fled")
	f.clear_all()
	var west: bool = float(b.x2) < 75.0
	var z := clampf((float(b.z1) + float(b.z2)) / 2.0 + 1.6, float(b.z1) + 0.6, float(b.z2) - 0.4)
	var x := 70.7 if west else 79.3
	c.pos = Vector3(x, Street.height(x, z), z)
	c.face = PI / 2.0 if west else -PI / 2.0
	c.left = maxf(float(c.left), 150.0)
	x += 1.2 if west else -1.2
	g.hero.position = Vector3(x, Street.height(x, z) + 0.05, z)
	g.heading = -PI / 2.0 if west else PI / 2.0
	g.yaw = g.heading
	g.on_ground = true
	g.vy = -2.0
	g.fall_top = g.hero.position.y
	g.go_speed = 0.0
	g.go_dir = Vector3.ZERO
	if g.hero_fig: g.hero_fig.fgt = ""
	g.rescues._build()
	g._flash("Out of there. %s is out of breath, and safe." % _name(), 5.0)


## Whether he goes after the one who runs with her, instead of after her.
func wants(o: Dictionary) -> bool:
	if esc != "with" or _grab > 0.0 or going or f.foes.any(func(q): return q.st in ["fetch", "hold"]):
		return false
	var near: Array = f.up().filter(func(q): return q.st == "circle")
	if near.size() == 1 and f.up().size() == 1 and o.gap > 0.6: # (alone he has her to think of as well)
		return false
	near.sort_custom(func(m, n): return Fights._flat(m.p - m.to) < Fights._flat(n.p - n.to))
	return not near.is_empty() and near[0].id == o.id


func caught(o: Dictionary) -> void:
	esc = "held"
	f._note("caught")
	f._begin(o, "hold")
	f.warns = 1.4
	if g.sound: g.sound.him("effort", str(o.id), o.p + Vector3(0, 1.5, 0))
	g._flash("They have him again." if men().size() > 1 else "He has him again.", 2.0)


func let_go(_o: Dictionary) -> void:
	if esc == "held":
		esc = ""
	_grab = 3.0


## Every step of the game.
func tick(dt: float) -> void:
	for h in hatches:
		if absf(float(h.open) - float(h.want)) > 0.001:
			h.open = move_toward(float(h.open), float(h.want), dt * 3.5)
			_lid(h, h.want)
	if men().is_empty() or g.rescues.cur.is_empty():
		return
	if facing():
		t += dt if not f.still else 0.0
		var lead: Array = f.up()
		if lead.is_empty():
			mood = ""
			return
		var far: float = lead.map(func(o): return Fights._flat(o.p - g.hero.position)).min()
		if mood == "asked":
			if t > PATIENCE and said == "":
				_seq += 1
				_guess()
			if said != "" and t > 2.4 and not f._reading():
				_answered()
				return
		if not f.area.grow(0.3).has_point(Vector2(g.hero.position.x, g.hero.position.z)) or g.hero.position.y < f.floor_y - 1.0 or far > Fights.NEAR + 2.0: # (she has thought better of it)
			_seq += 1
			mood = ""
			for o in lead:
				f._begin(o, "threat")
		elif mood == "face" and t > WAITS and not f._reading() and g.on_ground or far < TOO_NEAR - (0.7 if mood == "asked" else 0.0):
			f._wake(lead[0])
		return
	pace = 0.0
	if esc != "with" or f.act == "down" or going:
		if esc == "held" and not f.foes.any(func(o): return o.st == "hold"): # (she has freed him)
			esc = ""
			_grab = 2.0
		return
	if not f._on:
		esc = ""
		return
	_grab -= dt
	# he runs with her – and to the hatch, once it is open
	var c: Dictionary = g.rescues.cur
	var h := hatch()
	var goal: Vector3 = g.hero.position
	var stop := 1.5
	if not h.is_empty() and float(h.want) > 0.0:
		goal = h.pos
		stop = 1.1
	if not f.inside(g.hero.position) and goal == g.hero.position:
		return
	var p: Vector3 = c.pos
	_via_t -= dt
	if _via_t <= 0.0:
		_via_t = 0.12
		_via = f._via(p, goal, stop)
	var on := goal - p
	on.y = 0.0
	if on.length() > stop + 0.1:
		var to: Vector3 = on if _via == null else (_via as Vector3) - p
		to.y = 0.0
		var got: Vector3 = f._clamp(f._go(p, to.normalized() * minf(WITH, to.length() * 8.0) * dt)[0])
		if dt > 0.0: pace = Fights._flat(got - p) / dt
		c.pos = Vector3(got.x, f.floor_y, got.z)
		c.face = atan2(to.x, to.z)
	elif on.length() > 0.05:
		c.face = atan2(g.hero.position.x - p.x, g.hero.position.z - p.z)


# ---- how it is told ----
static func _one(o: Dictionary) -> String:
	var man: String = Fights.MEN[o.body][0]
	var wears := man.substr(man.find(" in ") + 4)
	return man if o.type == "common" else (GIANT if o.type == "heavy" else QUICK) + wears


## "a man in a black suit" · "two men, a giant of a man in … and a wiry, quick man in …"
func who() -> String:
	var them: Array = all.map(_one)
	if them.is_empty():
		return "a man"
	return them[0] if them.size() == 1 else "%s men – %s" % [["", "", "two", "three"][them.size()], Work._join(them)]


## …whether she knows one of them.
func again_line() -> String:
	if again.is_empty():
		return ""
	var nights: int = maxi(1, int(g.day.day) - int(again.d))
	var man := _one({"body": again.b, "type": again.t})
	var there := str(City.lot(str(again.lot)).get("n", "another house"))
	return " She has met %s before: %s, up on the roof of %s, %s." % ["him" if men().size() == 1 else "one of them (%s)" % man, "last night" if nights == 1 else "%d nights ago" % nights, there,
		{"down": "she knocked him out in a fight", "gone": "she beat him in a fight, and he limped away", "won": "he beat her in a fight and robbed her", "left": "she got away from him with nothing decided", "talked": "he let a man go because she asked him to"}.get(str(again.how), "they fought")]


## How it ended for them.
func end_line() -> String:
	if f.ended == "talked":
		return "She spoke to %s, and without a blow %s%s." % ["them" if all.size() > 1 else "him", "they let go of him and went" if all.size() > 1 else "he let go of him and went", "" if why == "" else " (%s)" % why]
	if all.size() == 1:
		return "beaten, he gave up and limped away" if f.ended == "gone" else "she knocked him out, and he lies there on the roof"
	var down := all.filter(func(o): return o.end == "down").size()
	var n := ["none", "one", "two", "three"]
	if down == all.size(): return "she knocked them all out, and they lie there on the roof" if down > 2 else "she knocked both of them out, and they lie there on the roof"
	if down == 0: return "beaten, they gave up and limped away"
	return "she beat them all: %s %s there on the roof, knocked out, and %s gave up and limped away" % [n[down], "lies" if down == 1 else "lie", n[all.size() - down]]


func state() -> Dictionary:
	return {"mood": mood, "esc": esc, "said": said, "why": why, "prompt": prompt() if g.hero else "", "again": again, "n": men().size(), "kinds": men().map(func(o): return o.type), "hatch": hatch().size() > 0}
