class_name Dates
extends Node
## Going out with someone, giving him something, being together. She asks (F next to him) or he does – he comes up to her
## in the street, or leaves a note at her door. Whether HE says yes is the story's word (ask("decide") of bonds.gd); the
## player only ever answers for her. On a date he walks along (walker.gd) and two or three places of the town can be done
## together, each a scene; the whole of it is judged once, at the end. date_board.gd draws the menus, the note, the card.
##
## The story gets facts: where they are, what it costs and who pays, what he is known to like. Never words of his.

const ID := "date"             # the man who walks along (his own place in the town is empty meanwhile)
const WHEN := {"afternoon": "this afternoon", "night": "tonight"}
const OUTING := {"afternoon": "afternoon", "night": "evening"}
const MEET := Vector2(79.3, 57.6)
const MEET_AT := "in the street in front of Pixel Den, next to her house"
const LATE := {"afternoon": 300.0, "night": 420.0} # he waits so long into that part of the day
const LEFT_FOR := 240.0        # so long he waits when she runs off in the middle of it
# what can be done together: the E of the place → [what the prompt says, what they do, its short name, what it has to do with, the picture on the card]
const DO := {
	"ramen.order": ["Have ramen with %s", "sit down at the counter of Kumo Ramen with %s for a bowl of ramen each", "ramen at Kumo Ramen", "ramen noodles soup broth food eating cooking cook", "food"],
	"bar.counter": ["Have a drink with %s", "sit down at the counter of Blue Hour Bar with %s and order a drink each", "a drink at Blue Hour Bar", "bar bars drink beer sake whisky alcohol jazz music cocktails", "drink"],
	"bar.table": ["Take the corner table with %s", "take the quiet corner table of Blue Hour Bar with %s", "the corner table of Blue Hour Bar", "bar bars jazz music whisky", "drink"],
	"karaoke.room": ["Sing karaoke with %s", "take a karaoke room at Niji Karaoke with %s and sing", "karaoke at Niji Karaoke", "karaoke singing music songs enka noise crowds", "music"],
	"arcade.fight": ["Play a cabinet against %s", "play a fighting-game cabinet at Pixel Den against %s", "a game at Pixel Den", "arcade games competition noise", "game"],
	"arcade.crane": ["Try the crane game with %s", "try the crane game at Pixel Den together with %s", "the crane game at Pixel Den", "arcade games toys plush prizes", "game"],
	"sento.milk": ["Drink a cold milk with %s", "drink a cold bottle of milk with %s in the hall of the Tsuru-no-Yu bathhouse", "cold milk at Tsuru-no-Yu", "milk bathhouse baths", "drink"],
	"st.yatai": ["Eat oden with %s", "sit down at the small oden stall on the corner with %s", "oden at the stall", "oden food eating soup stalls", "food"],
	"st.swing": ["Sit on the swings with %s", "sit down on the two swings of Hidamari Park with %s", "the swings of Hidamari Park", "park swings playground", "park"],
	"st.pray": ["Pray at the shrine with %s", "throw a coin, ring the bell and pray at Tsukimi Shrine, side by side with %s", "a prayer at Tsukimi Shrine", "shrine prayer traditions temples", "shrine"],
	"st.fortune": ["Draw fortunes with %s", "draw a paper fortune each at Tsukimi Shrine with %s", "fortunes at Tsukimi Shrine", "shrine fortune luck fate superstition", "shrine"],
	"st.drink": ["Get a hot drink with %s", "buy two cans from the drinks machine in the park with %s", "a can from the machine in the park", "coffee tea park", "drink"],
	"st.cat": ["Say hello to the cat with %s", "crouch down to the stray cat in the side alley with %s", "the stray cat in the alley", "cat cats animals pets strays", "park"],
	"roof.look": ["Look over the street with %s", "lean on the railing of the roof of Kaze Mansion with %s and look down over Lantern Street", "the view from Kaze Mansion", "roof view heights lights stars", "view"],
	"home.kitchen": ["Cook something with %s", "cook a simple meal together with %s in the small kitchen of her home", "a meal at her home", "cooking food eating home kitchen", "food"],
	"bench": ["Sit down with %s", "sit down on a bench side by side with %s", "a while on a bench", "park benches", "park"],
}
# what can be given: name, the short word for what he likes of it, its price, what it has to do with
const GIFTS := {
	"coffee": ["a can of good coffee", "coffee", 180, "coffee"], "sweets": ["a box of sweets", "sweets", 800, "sweets sugar chocolate candy cakes desserts"],
	"flowers": ["a small bunch of flowers", "flowers", 1200, "flowers plants gardens"], "sake": ["a bottle of sake", "sake", 1500, "sake alcohol drinking"],
	"book": ["a paperback novel", "novels", 750, "books reading novels stories"], "music": ["a music magazine", "music magazines", 520, "music songs guitar bands jazz records magazines enka singing"],
	"warmer": ["a pack of hand warmers", "hand warmers", 300, "warmth warmers"], "pudding": ["a caramel pudding", "caramel pudding", 260, "pudding desserts sweets caramel"],
	"cat": ["a plush cat from the crane game", "plush toys", 0, "cat cats plush toys animals"], "octopus": ["a plush octopus from the crane game", "plush toys", 0, "octopus plush toys sea"],
	"robot": ["a tin robot from the crane game", "old toys", 0, "robots toys machines collecting"]}
const SHOP := ["coffee", "warmer", "pudding", "music", "book", "sweets", "flowers", "sake"]
const PRIZES := ["cat", "octopus", "robot"]
const BAG := 8

var g: Node
var board: DateBoard
var walker: Walker
var data := {}                 # kept with the story: see _fresh
var st := ""                   # "" · "ask" he comes up to her · "wait" he waits where they are to meet · "on" · "answer" he has told her how he feels · "bye" · "off" he goes
var key := ""                  # who it is
var n := ""
var slots := 3
var done: Array = []           # what they have done: ids of DO
var by_him := false            # he asked (then he pays)
var part := "night"
var rolls := true              # (tests: nobody asks by himself)
var luck := -1.0               # (tests: the crane game, his nerve)
var _told := ""                # whom the facts are about that were put together last
var _said := {}                # {key, t}: what has just come to pass
var pend := {}                 # what he is thinking over: {id, key, n, until, then, chance}
var _facts: Array = []         # what else there is to say of this date
var _left := 0.0               # how long she has been away from him
var _called := false           # …because someone called for help
var _t := 0.0                  # since st began
var _path: Array = []
var _path_t := 0.0
var _still := 0.0
var _was := Vector3.ZERO
var _seat := {}
var _door_t := 0.0
var _hid: Array = []
var _match: Array = []
var _seq := 0
var _papers: Array = []
var _rng := RandomNumberGenerator.new()


static func _fresh() -> Dictionary:
	return {"bag": {}, "plan": {}, "offer": {}, "on": {}, "day": 0, "offer_day": 0, "rolled": 0}


func setup(game: Node) -> void:
	g = game
	_rng.randomize()
	rolls = not g.test_mode
	data = _fresh()
	walker = Walker.new(g)
	board = DateBoard.new()
	board.d = self
	g.hud.root.add_child(board)


func _day() -> int:
	return int(g.day.day)


func _linked() -> bool:
	return Bridge.is_linked() and g.story.ready


func _free() -> bool:
	if g.story.waiting and Bridge.is_linked():
		g._flash("The story is still being written – a moment.", 3.0)
		return false
	if not pend.is_empty():
		g._flash("%s is still thinking it over." % pend.n, 3.0)
		return false
	return true


func _touch() -> void:
	g.bonds.touch()


## "now": what has just come to pass between them, for the entry the story reads (else only where they are).
func _say(text: String, event: String, about: String, now := "") -> void:
	if _told != "":
		_said = {"key": _told, "t": now} if now != "" else {}
	g.bonds.about_key = _told
	_told = ""
	if Bridge.is_linked():
		g._turn("do", text, event, about)


# ---- with the story it belongs to ----
## Another story was opened: what is kept with it.
func take(d: Dictionary) -> void:
	_vanish()
	board.shut()
	pend = {}
	_said = {}
	data = _fresh()
	data.merge(d, true)
	if not (data.on as Dictionary).is_empty(): # (the game was closed in the middle of it: it is over, and that is all)
		g.known.note(str(data.on.key), "they were out together")
		_extra(str(data.on.key))["dates"] = int(_extra(str(data.on.key)).get("dates", 0)) + 1
		data.on = {}
	_paper()


## The other story's (or chapter's) own things, when two of them turn out to be the same.
func join(d: Dictionary) -> void:
	for i in d.get("bag", {}):
		data.bag[i] = int(data.bag.get(i, 0)) + int(d.bag[i])
	if (data.plan as Dictionary).is_empty():
		data.plan = d.get("plan", {})
	if (data.offer as Dictionary).is_empty():
		data.offer = d.get("offer", {})
	data.day = maxi(int(data.day), int(d.get("day", 0)))


func _extra(k: String) -> Dictionary:
	return g.bonds.of(k).extra


## The town was built anew.
func rebuild() -> void:
	walker.clear()
	if st != "":
		var at := _pos_last
		var z := _zone_last
		_embody(z, at) # (who is hidden because of him stays so, and is remembered)
	_paper()

var _pos_last := Vector3.ZERO
var _zone_last := "street"


# ---- him, beside her ----
func _body() -> Node3D:
	return g.people[ID].node if g.people.has(ID) else null


func _embody(zone: String, at: Vector3) -> void:
	for id in g.folk.keys(): # (he is not at his own place meanwhile)
		if str(id) != ID and str(g.known.key_for(str(id))) == key and not Orders.mine(str(id)) and not g.known.hidden.has(id):
			g.known.hide(str(id))
			_hid.append(str(id))
	var e: Dictionary = g.known.book.get(key, {})
	var f: Dictionary = g.folk.get(key, {})
	var look: Dictionary = f.get("look", e.get("look", {}))
	g.folk[ID] = {"id": ID, "key": key, "kind": str(e.get("kind", "resident")), "n": n, "x": at.x, "z": at.z, "y": at.y, "zone": zone, "look": look, "text": str(e.get("text", "")),
		"about": g.bonds.who_is(key), "where": ""}
	var list: Array = (g.last.get("people", []) as Array).filter(func(q): return str(q.get("id", "")) != ID)
	list.append({"id": ID, "n": n, "x": at.x / g.K, "y": at.z / g.KZ, "look": look.duplicate(), "beast": "", "foe": false, "boss": false, "lore": true, "withYou": false, "goal": false, "free": true})
	g.last["people"] = list
	g._people_refresh()
	_put(zone, at)
	_path = []
	_seat = {}


## He stands there now.
func _put(zone: String, at: Vector3) -> void:
	var b := _body()
	if b == null:
		return
	b.position = at
	_was = at
	_still = 0.0
	_path = []
	g.people[ID].t = at
	g.folk[ID].zone = zone
	_note_pos(zone, at)


func _note_pos(zone: String, at: Vector3) -> void:
	_pos_last = at
	_zone_last = zone
	g.folk[ID].x = at.x
	g.folk[ID].y = at.y
	g.folk[ID].z = at.z
	g.folk[ID].where = "inside " + str(g.zones[zone].name) if g.zones[zone].kind == "in" else "on " + str(g.zones[zone].name)
	g.people[ID].q.x = at.x / g.K
	g.people[ID].q.y = at.z / g.KZ


func _vanish() -> void:
	st = ""
	done = []
	_facts = []
	_left = 0.0
	_called = false
	for id in _hid:
		g.known.unhide(id)
	_hid = []
	if g.folk.has(ID):
		g.folk.erase(ID)
		g.last["people"] = (g.last.get("people", []) as Array).filter(func(q): return str(q.get("id", "")) != ID)
		g._people_refresh()


func with_her() -> bool:
	return st == "on"


## Whether he is busy with her, or promised to her today (then he does not call for help or come in as a customer).
func has(k: String) -> bool:
	return (st != "" and key == k) or (str(data.plan.get("key", "")) == k and int(data.plan.get("day", 0)) == _day())


## His name, small beside her: it does not stand before the picture.
func _tag(b: Node3D) -> void:
	var tag := b.get_node_or_null("Name") as Label3D
	var cam: Camera3D = g.cam
	if tag:
		tag.font_size = 32
		tag.position.y = 1.62 if g.people[ID].has("pose") else 2.04
		tag.pixel_size = 0.0075 * clampf(cam.global_position.distance_to(b.global_position) / 6.0, 0.35, 1.0)
		tag.text = n.trim_prefix("Dr. ").trim_prefix("Officer ").get_slice(" ", 0) if st in ["on", "answer", "bye"] else n


func _off() -> float:
	var b := _body()
	if b == null or str(g.folk[ID].zone) != str(g.zone):
		return 1e9
	return Vector2(b.position.x - g.hero.position.x, b.position.z - g.hero.position.z).length()


## Is she up on something, where he does not follow?
func _high() -> bool:
	return str(g.zone) == "street" and (g.hero.position.y - Street.height(g.hero.position.x, g.hero.position.z) > 1.0 or g.pk != "")


## A place beside her where he is in nobody's way: not before a door or a counter.
func _side() -> Vector3:
	var hp: Vector3 = g.hero.position
	var z := str(g.zone)
	var b := _body()
	var best := walker.stand(z, hp - Vector3(sin(g.heading), 0, cos(g.heading)) * 1.2)
	var cost := 1e9
	for i in 12:
		var a := TAU * i / 12.0
		var p := hp + Vector3(sin(a), 0, cos(a)) * 1.25
		if not walker.open_at(z, p):
			continue
		var c := p.distance_to(b.position) * 0.35 + 0.7 * absf(cos(angle_difference(a, g.heading))) # (not right before her, nor behind)
		for sp in g.spots:
			if sp.zone == z and Vector2((sp.pos as Vector3).x - p.x, (sp.pos as Vector3).z - p.z).length() < 1.0:
				c += 1.5
		if c < cost:
			cost = c
			best = Vector3(p.x, walker.ground(z, p.x, p.z), p.z)
	return best


func _move(dt: float) -> void:
	var b := _body()
	if b == null:
		return
	var a: Dictionary = g.people[ID]
	var z := str(g.folk[ID].zone)
	var follow: bool = st in ["on", "answer"]
	if follow and z != str(g.zone): # (through the door, a moment after her)
		_door_t += dt
		if _door_t > 0.7 and not _high():
			_door_t = 0.0
			var at: Vector3 = g.zones[g.zone].get("spawn", g.hero.position)
			if str(g.zone) == "street":
				at = g.zones.get(z, {}).get("out", g.town.doors.get(z, g.hero.position))
			_seat = {}
			_put(str(g.zone), walker.stand(str(g.zone), at))
		return
	_door_t = 0.0
	var hp: Vector3 = g.hero.position
	var off := _off()
	var waits: bool = _high() or (g.courses and g.courses.running())
	_path_t -= dt
	var goal := Vector3.INF
	if follow and not g.seated.is_empty() and not _seat.is_empty():
		goal = _seat.pos
		if Vector2(b.position.x - goal.x, b.position.z - goal.z).length() < 0.75:
			_path = []
			b.position = b.position.lerp(Vector3(goal.x, b.position.y, goal.z), minf(1.0, dt * 6.0))
			a["pace"] = 1.0
			a.t = b.position
			_tag(b)
			a["pose"] = {"h": float(_seat.h), "face": float(_seat.rot) if not is_nan(float(_seat.rot)) else g.heading}
			_note_pos(z, b.position)
			return
	else:
		_seat = {} if g.seated.is_empty() else _seat
		if a.has("pose"): # (up again, and clear of the seat)
			a.erase("pose")
			b.position = walker.stand(z, b.position)
		if st == "ask" or (follow and not waits):
			if off > (2.1 if _path.is_empty() else 1.35) or (off < 0.55 and _path.is_empty() and g.go_speed < 0.2):
				goal = _side()
		elif st == "off":
			goal = _away
	if goal == Vector3.INF:
		_path = []
	elif _path_t <= 0.0:
		_path_t = 0.35
		_path = walker.way(z, b.position, goal)
	var pace := 1.5 if st == "off" else (2.0 if st == "ask" else clampf(off * 1.15, 1.4, 7.2))
	a["pace"] = pace
	while not _path.is_empty() and Vector2(b.position.x - _path[0].x, b.position.z - _path[0].z).length() < 0.22:
		_path.pop_front()
	b.position.y = walker.ground(z, b.position.x, b.position.z)
	a.t = b.position if _path.is_empty() else Vector3(_path[0].x, b.position.y, _path[0].z)
	_note_pos(z, b.position)
	_tag(b)
	# never stuck, never lost
	if goal != Vector3.INF and st != "off" and (follow or st == "ask"):
		_still += dt
		if b.position.distance_to(_was) > 0.5:
			_was = b.position
			_still = 0.0
		if _still > 1.6 and not _seat.is_empty() and not g.seated.is_empty(): # (the way between table and sofa is too narrow for the net)
			_put(z, Vector3(_seat.pos.x, b.position.y, _seat.pos.z))
		elif _still > 2.5 and off > 2.1 and g.on_ground:
			_put(z, _side())
	else:
		_still = 0.0
		_was = b.position

var _away := Vector3.ZERO


## The seat next to hers, if there is one.
func _sit_beside() -> void:
	_seat = {}
	if g.seated.is_empty():
		return
	var best := 1.75
	for s in g.seats:
		var d: float = (s.pos as Vector3).distance_to(g.seated.pos)
		if s.zone == g.zone and d > 0.3 and d < best and (is_nan(float(s.rot)) or is_nan(float(g.seated.rot)) or absf(angle_difference(float(s.rot), float(g.seated.rot))) < 0.5):
			best = d
			_seat = s


# ---- what the story is told ----
func _outing() -> String:
	return OUTING.get(part, "evening")


func _as_what(k: String) -> String:
	var e: Dictionary = g.bonds.of(k)
	return "as a couple" if e.together else ("and it is a date" if int(e.heart) > 0 else "as friends")


## All that goes along with such a turn, in the room there is: who he is, the facts in hand, what they are to each other, the latest.
func tell(k: String, must: Array) -> String:
	_told = k
	var room: int = 895 - (g.day.line() as String).length() - 1
	var m := " ".join(must.filter(func(x): return str(x) != ""))
	var who: String = g.bonds.who_is(k)
	for w in [who, Bonds.cut(who, 60)]:
		for i in [3, 2, 1, 0]:
			var t := " ".join(["%s is %s." % [_nm(k), str(w).trim_suffix(".")], m, g.bonds.relation(k), g.traits.clause("charm") if i > 0 else "", g.known.facts(k, i)]).replace("  ", " ").strip_edges()
			if t.length() <= room:
				return t
	return Bonds.cut("%s %s" % [m, g.bonds.relation(k)], room)


func _nm(k: String) -> String:
	return str(g.bonds._name(k))


func _so_far() -> String:
	return Work._join(done.map(func(i): return str(DO[i][2])))


## What is known of him that this has to do with. (words: any of them, loosely)
func _taste(k: String, words: String) -> String:
	var e: Dictionary = g.bonds.of(k)
	var out: Array = []
	for f in ["likes", "dislikes"]:
		for x in e[f]:
			if matches(str(x), words):
				out.append("he %s %s" % [f, x])
	return "" if out.is_empty() else "As far as she knows him, %s." % Work._join(out)


const MOOD := ["the", "a", "an", "and", "his", "her", "my", "some", "any", "old", "new", "good", "nice", "quiet", "calm", "loud", "late", "early", "warm", "hot", "cold", "long", "slow", "small", "little", "big", "real", "honest", "strong",
	"things", "thing", "stuff", "time", "times", "evening", "evenings", "night", "nights", "morning", "mornings", "day", "days", "people", "places", "place", "moments", "company", "being", "having", "other", "others"]


## Whether what he likes has to do with that: only the thing itself counts ("jazz after closing time": jazz; "quiet evenings":
## nothing one could name).
static func matches(what: String, words: String) -> bool:
	var t := " " + what.to_lower().replace("-", " ").replace(",", " or ").replace(" and ", " or ").replace("/", " or ") + " "
	for part in t.split(" or ", false):
		var head := ""
		for w in part.split(" ", false):
			if w in ["of", "at", "in", "on", "with", "without", "from", "for", "to", "after", "before", "that", "who", "which", "when", "by", "over", "under", "about"]:
				break
			if not w in MOOD:
				head = w
		if head.length() < 3:
			continue
		for b in words.split(" ", false):
			var x := _stem(head)
			var y := _stem(b)
			if x == y or (mini(x.length(), y.length()) >= 4 and absi(x.length() - y.length()) <= 3 and (x.begins_with(y) or y.begins_with(x))):
				return true
	return false


static func _stem(w: String) -> String:
	for e in ["ing", "s"]:
		if w.length() - e.length() >= 3 and w.ends_with(e):
			return w.trim_suffix(e)
	return w


## For any other turn while they are out together: that he is there.
func fact(t: String) -> void:
	if st == "on" and not _facts.has(t):
		_facts.append(t)


func along() -> String:
	return " %s is with her: they are out together %s." % [n, WHEN.get(part, "now")] if st == "on" and _off() < 14.0 else ""


## …and up on a roof, that he is not.
func aside() -> String:
	return " She was out with %s when the call came; she has left him standing down in the street, and he is waiting." % n if st == "on" else ""


## What his entry in the Lorebook says of this very hour ("" nothing): whoever writes the scene has only that.
func line(k: String) -> String:
	var out: Array = []
	var p: Dictionary = data.plan
	if key == k and st == "on" and not str(_said.get("t", "")).begins_with("They have been out together"):
		out.append("the two are out together %s, %s." % [WHEN.get(part, "now"), _as_what(k)])
		if done.is_empty():
			out.append("They have just set out.")
		else:
			out.append("They are doing this together now: %s%s." % [DO[done[-1]][2], "; before it: " + Work._join(done.slice(0, -1).map(func(i): return str(DO[i][2]))) if done.size() > 1 else ""])
		if _left > 0.0:
			out.append("She has left him standing in the street%s; he is waiting." % (" to go to someone who called for help" if _called or not g.rescues.cur.is_empty() else ""))
	elif key == k and st == "wait":
		out.append("he is waiting for her %s; they have agreed to spend %s together." % [MEET_AT, WHEN[part]])
	elif str(p.get("key", "")) == k:
		out.append("they have agreed to spend %s together; he will be waiting %s." % [WHEN[p.when], MEET_AT])
	if str(_said.get("key", "")) == k:
		out.append(str(_said.t))
	elif key == k and st == "answer":
		out.append("He has just told her how he feels about her, and she has not answered yet.")
	if _extra(k).has("hurt"):
		out.append("They had agreed to meet %s and she did not come; that is not mended." % _days(int(_extra(k).hurt)))
	var t := " ".join(out)
	return "" if t == "" else Bonds.cut(t.left(1).to_lower() + t.substr(1), 380)


## In the middle of it, for a talk with him.
func now_line(k: String) -> String:
	if key != k:
		return ""
	if st == "on":
		return "They are out together %s, %s%s." % [WHEN.get(part, "now"), _as_what(k), "; so far: " + _so_far() if not done.is_empty() else ""]
	if st == "answer":
		return "He has just told her how he feels about her, and she has not answered yet."
	return ""


# ---- what he says to it: the story decides ----
func _decide(kind: String, k: String, facts: String, chance: float, then: Callable) -> void:
	_seq += 1
	var me := _seq
	pend = {"id": me, "key": k, "n": _nm(k), "until": Time.get_ticks_msec() / 1000.0 + 32.0, "then": then, "chance": chance}
	var asked: bool = g.bonds.ai and _linked() and g.bonds.ask("decide", {"name": _nm(k), "role": g.bonds.role(k), "bond": g.bonds.relation(k), "kind": kind, "facts": _with_word(kind, facts)}, func(d: Dictionary):
		if int(pend.get("id", 0)) != me:
			return
		if d.get("ok", false):
			_settle(bool(d.get("yes", false)), Bonds._tidy(d.get("why", ""), 110).trim_suffix("."), clampi(int(Bonds._num(d.get("taste", 0))), -1, 1))
		else:
			_guess())
	if not asked:
		_guess()


## …with what she is known for, where it has to do with it and there is room.
func _with_word(kind: String, facts: String) -> String:
	var c: String = g.traits.clause({"invite": "charm", "confess": "charm"}.get(kind, "empathy"))
	return (facts + " " + c if c != "" and facts.length() + c.length() < 400 else facts).left(400)


func _settle(yes: bool, why: String, taste: int) -> void:
	if g.story.waiting and Bridge.is_linked(): # (she has done something else meanwhile: that is told first)
		pend["said"] = [yes, why, taste]
		pend.id = 0
		pend.until = INF
		return
	var p := pend
	pend = {}
	(p.then as Callable).call(yes, why, taste)


## Nobody can say: likely yes, the closer the likelier – and no reason is made up.
func _guess() -> void:
	_settle((luck if luck >= 0.0 else _rng.randf()) < float(pend.chance), "", 0)


func _chance(k: String) -> float:
	var e: Dictionary = g.bonds.of(k)
	return clampf(0.55 + 0.02 * g.traits.step("charm") + 0.1 * int(e.trust) + 0.05 * int(e.heart) - (0.45 if e.extra.has("hurt") else 0.0), 0.1, 0.97)


func _answer(yes: bool, why: String) -> String:
	return ("He says yes" if yes else "He says no") + (": " + why + "." if why != "" else (". Why is for the story to say." if not yes else "."))


## A talk with him is on from here (unless they are out together: then all belongs to that).
func _begin(id: String) -> void:
	if st == "on" and str(g.known.key_for(id)) == key:
		return
	if str(g.bonds.cur.get("kind", "")).begins_with("turn-"):
		g.bonds.close()
	if not g.bonds.begin(id, true) and not g.bonds.cur.is_empty():
		g.known.talked(id)


# ---- F next to someone ----
## Who F is about just now ("" nobody): the one next to her; on a date him, wherever he stands.
func menu_for() -> String:
	if st in ["on", "answer"]:
		if g.near_kind == "npc" and g.near_id != ID and g.folk.has(g.near_id) and _worth(g.near_id):
			return g.near_id
		return ID
	if g.near_kind == "npc" and g.folk.has(g.near_id) and _worth(g.near_id):
		return g.near_id
	if g.near_kind == "spot" and g.near_id == "koban.desk" and g.people.has("daigo") and not g.known.hidden.has("daigo") and _worth("daigo"): # (across the desk from him)
		return "daigo"
	return ""


## Whether there is anything to do with him but talk.
func _worth(id: String) -> bool:
	if id == Rescues.ID or (id == ID and st in ["ask", "wait", "off"]):
		return false
	var k: String = g.known.key_for(id)
	var e: Dictionary = g.bonds.book.get(k, {})
	return not e.is_empty() and (int(e.trust) >= 2 or e.together or (int(e.trust) >= 1 and not _bag().is_empty()) or (e.extra as Dictionary).has("hurt"))


func hint() -> String:
	if board.is_open():
		return ""
	if g.near_kind == "spot" and str(g.near_spot.get("id", "")) in ["mart.shelves", "mart.fridge"]:
		return "F · Buy a gift"
	var id := menu_for()
	return "" if id == "" else ("F · %s …" % str(g.folk[ID].n).get_slice(" ", 0) if id == ID and g.near_id != ID else "F · More")


func open_menu() -> void:
	if g.near_kind == "spot" and str(g.near_spot.get("id", "")) in ["mart.shelves", "mart.fridge"]:
		shop()
		return
	var id := menu_for()
	if id == "" or not _free():
		return
	if id == ID and st == "answer":
		answer_menu()
		return
	var k: String = g.known.key_for(id)
	var e: Dictionary = g.bonds.of(k)
	var out: Array = []
	var x: Dictionary = e.extra
	if g.near_kind == "npc" and g.near_id == id:
		out.append({"t": "Talk", "pic": "talk", "do": func(): g._act()})
	out.append_array(g.favours.menu(id))
	if x.has("hurt"):
		out.append({"t": "Make it up to him", "sub": "you did not come", "pic": "sorry", "do": func(): make_up(id)})
	if id != ID or st != "on":
		if int(e.trust) >= 2 or e.together:
			var no := _no_date(k)
			out.append({"t": "Invite him out", "sub": no, "pic": "out", "no": no != "", "do": func(): invite_menu(id)})
	if int(e.trust) >= 1:
		var given: bool = int(x.get("gift", 0)) == _day()
		out.append({"t": "Give him something", "sub": "one gift a day" if given else ("nothing in your bag" if _bag().is_empty() else ""), "pic": "gift", "no": given or _bag().is_empty(), "do": func(): give_menu(id)})
	if int(e.heart) >= 3 and not e.together and (id == ID or st != "on"):
		var later: bool = int(x.get("told", -9)) > _day() - 2
		out.append({"t": "Tell him how you feel", "sub": "not so soon again" if later else "", "pic": "heart", "no": later, "do": func(): confess_menu(id)})
	if e.together and (id == ID or st != "on"):
		out.append({"t": "Break it off", "pic": "break", "do": func(): break_menu(id)})
	if id == ID and st == "on":
		out.append({"t": "Say goodbye", "sub": "" if done.size() < slots else "it was a full " + _outing(), "pic": "bye", "do": func(): goodbye()})
	board.menu(_nm(k), g.known.view._words(k), out, g.folk[id].look)


func _no_date(k: String) -> String:
	var x: Dictionary = _extra(k)
	if int(data.day) == _day() or st == "on":
		return "one date a day"
	if not (data.plan as Dictionary).is_empty():
		return "you have plans with %s" % str(data.plan.n).get_slice(" ", 0)
	if int(x.get("asked", 0)) == _day():
		return "not again today"
	return ""


# ---- inviting him ----
func invite_menu(id: String) -> void:
	var out: Array = []
	var ph := str(g.day.phase)
	if ph != "morning" and not Orders.mine(id):
		out.append({"t": "Now", "sub": "the rest of the " + ("afternoon" if ph == "afternoon" else "night"), "pic": "out", "do": func(): invite(id, ph, true)})
	if ph == "morning":
		out.append({"t": "This afternoon", "pic": "sun", "do": func(): invite(id, "afternoon", false)})
	if ph != "night":
		out.append({"t": "Tonight", "sub": "instead of the roofs", "pic": "moon", "do": func(): invite(id, "night", false)})
	board.menu("Invite %s" % _nm(g.known.key_for(id)), "When?", out, g.folk[id].look)


func invite(id: String, when: String, at_once: bool) -> void:
	if not _free():
		return
	var k: String = g.known.key_for(id)
	_begin(id)
	part = when
	var x := _extra(k)
	var before := int(x.get("dates", 0))
	_decide("invite", k, "She asks him to spend %s out with her on %s%s. %s%s" % [WHEN[when], City.STREET, ", starting right now" if at_once else "",
		"They have been out together %s before." % ("once" if before == 1 else "%d times" % before) if before > 0 else "It would be the first time.",
		" The last time they had agreed on, she did not come." if x.has("hurt") else ""], _chance(k), func(yes: bool, why: String, _taste: int):
		x["asked"] = _day()
		_say("Ask %s out for %s." % [_nm(k), WHEN[when]], "ask %s whether he wants to spend %s out with her" % [_nm(k), WHEN[when]],
			tell(k, [_answer(yes, why), ("They set out right away." if at_once else "They will meet %s, %s." % [MEET_AT, WHEN[when]]) if yes else ""]), "She has just asked him to spend %s out with her. %s" % [WHEN[when], _answer(yes, why)])
		if not yes:
			g.known.note(k, "she asked him out and he said no" + (" (%s)" % why if why != "" else ""))
			g._flash("%s: not %s." % [_nm(k), WHEN[when]], 5.0)
		elif at_once:
			start(k, id, false)
		else:
			_plan(k, when, false)
		_touch())


func _plan(k: String, when: String, him: bool) -> void:
	data.plan = {"key": k, "n": _nm(k), "when": when, "day": _day(), "him": him}
	data.day = _day()
	g._flash("%s, %s: he will wait for you next to your house." % [_nm(k), WHEN[when]], 6.0)
	_touch()


# ---- the date ----
## They set out. ("from": who he was just now – himself, a customer; he goes along from where he stands.)
func start(k: String, from: String, him: bool) -> void:
	var at: Vector3 = g.hero.position
	var z := str(g.zone)
	if g.people.has(from) and str(g.folk.get(from, {}).get("zone", "")) == z:
		at = (g.people[from].node as Node3D).position
	if from != ID:
		_vanish()
	key = k
	n = _nm(k)
	st = "on"
	_t = 0.0
	by_him = him
	part = "afternoon" if g.day.phase != "night" else "night"
	done = []
	_facts = []
	slots = 3 if float(DayCycle.LONG[g.day.phase]) - g.day.t > 220.0 else 2
	data.plan = {}
	data.offer = {}
	data.day = _day()
	data.on = {"key": k, "n": n, "day": _day()}
	if from != ID:
		_embody(z, walker.stand(z, at))
	g.bonds.to_date(ID, key)
	if part == "night" and int(g.day.calls_left) > 1: # (somebody may still call)
		g.day.calls_left = _rng.randi_range(0, 1)
	g._flash("Out with %s. Do something together – F when you want to say goodbye." % n, 7.0)
	_touch()


## What E is just now, if it is something for two ("" nothing).
func label(sp: Dictionary) -> String:
	var id := str(sp.get("id", ""))
	return "" if not _can(id) else "E · " + str(DO[id][0]) % n.get_slice(" ", 0)


func _can(id: String) -> bool:
	return st == "on" and DO.has(id) and not done.has(id) and done.size() < slots and _off() < 14.0 and (id != "home.kitchen" or g.bonds.trust(key) >= 3)


## One of their places, and he is not with her (she ran ahead, or left him standing).
func waits(id: String) -> bool:
	return st == "on" and DO.has(id) and not done.has(id) and done.size() < slots and _off() >= 14.0


func bench(s: Dictionary) -> bool:
	return str(s.get("what", "")) == "bench" and str(g.zone) == "street" and _can("bench")


## E at such a place. False: nothing for two, the ordinary E goes on.
func scene(sp: Dictionary) -> bool:
	var id := str(sp.get("id", ""))
	if not _can(id):
		return false
	if not _free():
		return true
	var pay := ""
	var price := int(Work.PRICES.get(id, 0))
	var free: String = g.favours.on_house(id)
	if free != "":
		pay = free
	elif price > 0:
		if by_him:
			pay = "He pays for both."
		elif int(g.work.money) >= price * 2:
			g.work.money -= price * 2
			pay = "She pays for both, %s." % Work.yen(price * 2)
		elif int(g.work.money) >= price:
			g.work.money -= price
			pay = "Each pays for himself; she has little money left."
		else:
			pay = "She has no money left; he pays for both."
		g.work._save()
	var extra := ""
	if id == "arcade.crane":
		extra = crane()
	var place := str(sp.get("about", "")).trim_suffix(".")
	var what: String = str(DO[id][1]) % n
	var so := _so_far()
	done.append(id)
	_say(str(DO[id][0]) % n + ".", what, tell(key, ["They are out together %s, %s%s." % [WHEN[part], _as_what(key), "; before this: " + so if so != "" else ""],
		place + "." if place != "" else "", pay, extra, _taste(key, str(DO[id][3])), "What they talk about and how it goes is for the story to say."]))
	if g.sound:
		g.sound._play("ring", 0.18, 1.25, 0.0)
	g.traits.did("outing", n)
	if free != "":
		g.favours.used(id)
	if done.size() >= slots:
		g._flash("That was a full %s. F: say goodbye, when you like." % _outing(), 7.0)
	_touch()
	return true


## (the ordinary E has sat her down, or not: he takes the place beside her)
func seated() -> void:
	if st in ["on", "answer"]:
		_sit_beside()


## The claw: now and then it holds.
func crane() -> String:
	if _bag().size() >= BAG or (luck if luck >= 0.0 else _rng.randf()) > 0.34:
		return "The claw let go; she won nothing."
	var i: String = PRIZES[_rng.randi() % PRIZES.size()]
	data.bag[i] = int(data.bag.get(i, 0)) + 1
	g._flash("You won %s." % str(GIFTS[i][0]).replace(" from the crane game", ""), 5.0)
	_touch()
	return "She won %s." % str(GIFTS[i][0]).replace(" from the crane game", "")


func goodbye() -> void:
	if st != "on" or not _free():
		return
	var e: Dictionary = g.bonds.of(key)
	var tells: bool = not done.is_empty() and int(e.heart) >= 3 and not e.together and int(e.extra.get("no", -9)) < _day() - 4 and (luck if luck >= 0.0 else _rng.randf()) < 0.4
	_say("Say goodbye to %s." % n, "say goodbye to %s at the end of their %s out together" % [n, _outing()],
		tell(key, ["They were out together, %s: %s." % [_as_what(key), _so_far()] if not done.is_empty() else "She ends it before they have done anything together.", " ".join(_facts),
			"Before they part he tells her how he feels about her. She has not answered: stop before she does." if tells else "How they part is for the story to say."]), "They have been out together this %s%s, and are saying goodbye now.%s" % [_outing(), " (%s)" % _so_far() if not done.is_empty() else "", " Before they part he tells her how he feels about her; she has not answered yet." if tells else ""])
	_over()
	st = "answer" if tells else "bye"
	_t = 0.0
	if tells:
		e.extra["he_told"] = _day()


## The date is over: noted, and judged once the story has told the end of it.
func _over(how := "") -> void:
	var short: Array = done.map(func(i): return str(DO[i][2]))
	if not done.is_empty():
		g.bonds.fact(key, "date")
		g.traits.did("date", n)
		_extra(key)["dates"] = int(_extra(key).get("dates", 0)) + 1
		_extra(key)["last"] = _day()
		g.known.note(key, "they were out together %s (%s)%s" % ["one " + _outing(), ", ".join(short), how])
	var f := "They were out together this %s, %s%s." % [_outing(), _as_what(key), ": " + ", ".join(short) if not done.is_empty() else ", but did nothing together"]
	var tastes: Array = []
	for i in done:
		var t := _taste(key, str(DO[i][3]))
		if t != "" and not tastes.has(t):
			tastes.append(t)
	f = " ".join([f] + _facts + tastes)
	g.bonds.end_date(f + how)
	data.on = {}
	done = []
	_facts = []
	_left = 0.0
	_touch()


## She did not come back to him.
func _he_goes() -> void:
	var why := "She ran off to someone who was calling for help and did not come back in time; he waited, and went home." if _called else "She left him standing and did not come back in time; he waited, and went home."
	_facts.append(why)
	g.bonds.fact(key, "stood", "you left him standing")
	var k := key
	var who := n
	_over()
	g.known.note(k, "she left him standing in the middle of their %s out" % _outing())
	_vanish()
	g._flash("%s has gone home." % who, 5.0)
	if Bridge.is_linked():
		g.work.say("Come back too late: %s has gone home." % who, "leave %s standing in the middle of their %s out, so long that he has gone home" % [who, _outing()], tell(k, [why]), k)


## It has got too late for it (the clock says so): it ends, whatever they were doing.
func late() -> void:
	if st in ["on", "answer"]:
		if st == "on":
			_over(", until it got late")
		_go_off()


## Nothing ends while he is with her: the bed, G.
func busy() -> bool:
	if st == "on" or st == "answer":
		g._flash("%s is with you. F: %s." % [n, "say goodbye" if st == "on" else "answer him"], 4.0)
		return true
	return false


## How fast the clock runs (1 as ever).
func pace() -> float:
	if board.is_open():
		return 0.0
	if st in ["on", "answer"] or not pend.is_empty():
		return 0.0 if (g.story.waiting and Bridge.is_linked()) else 0.5
	return 1.0


func _go_off() -> void:
	st = "off"
	_t = 0.0
	_seat = {}
	if str(g.folk[ID].zone) != str(g.zone):
		_vanish()
		return
	var b := _body()
	var z := str(g.zone)
	if z == "street":
		_away = walker.stand(z, b.position + Vector3(0, 0, 22.0 if b.position.z < 65.0 else -22.0))
	else:
		_away = walker.stand(z, g.zones[z].spawn)


# ---- meeting, waiting, not coming ----
func _meet() -> void:
	if not _free():
		return
	var p: Dictionary = data.plan
	var him: bool = p.get("him", false)
	g.bonds.to_date(ID, key)
	start(key, ID, him)
	_say("Meet %s." % n, "meet %s, who is waiting for her next to her house, to spend %s together" % [n, WHEN[part]],
		tell(key, ["They had agreed on it, %s." % _as_what(key), "He had asked her." if him else "She had asked him.", "Where they go from here is not settled."]))


func _broken() -> void:
	var p: Dictionary = data.plan
	var k := str(p.key)
	data.plan = {}
	_extra(k)["hurt"] = _day()
	g.bonds.fact(k, "broken", "you had agreed to meet and you did not come")
	g.known.note(k, "they had agreed to meet %s and she did not come" % ["one afternoon", "one night"][int(p.when == "night")])
	g._flash("%s waited for you, and went home." % p.n, 6.0)
	if Bridge.is_linked():
		g.work.say("Not go to meet %s." % p.n, "not turn up where %s was waiting for her, though they had agreed to meet" % p.n,
			tell(k, ["They had agreed on %s; he waited next to her house and then went home." % OUTING[p.when], "What he makes of it, and what she did instead, is for the story to say."]), k)
	if key == k and st == "wait":
		_go_off()
	_touch()


func make_up(id: String) -> void:
	if not _free():
		return
	var k: String = g.known.key_for(id)
	_begin(id)
	_decide("makeup", k, "They had agreed to go out together %s and she did not come. Now she is sorry and wants to make it up to him." % _days(int(_extra(k).hurt)), _chance(k) + 0.45, func(yes: bool, why: String, _taste: int):
		if yes:
			_extra(k).erase("hurt")
			g.bonds.fact(k, "made_up")
			g.traits.did("made_up", _nm(k))
			g.known.note(k, "she made up for not coming")
		_say("Make it up to %s." % _nm(k), "tell %s that she is sorry she did not come when they had agreed to meet" % _nm(k),
			tell(k, [("He forgives her" if yes else "He is not ready to forgive her") + (": %s." % why if why != "" else "."), "What is said is for the story to say."]), "She has just told him she is sorry that she did not come. %s%s" % ["He forgives her" if yes else "He is not ready to forgive her", ": %s." % why if why != "" else "."])
		g._flash("%s: %s." % [_nm(k), "forgiven" if yes else "not yet"], 5.0)
		_touch())


func _days(d: int) -> String:
	var a := _day() - d
	return "today" if a <= 0 else ("yesterday" if a == 1 else "%d days ago" % a)


# ---- when he asks ----
## Once a day: does one of them want to ask her out? At most one, and not every day.
func roll(sure := "", how := "") -> void:
	data.rolled = _day()
	if not (data.offer as Dictionary).is_empty() and int(data.offer.day) < _day():
		data.offer = {}
	for k in g.bonds.book: # (something grave has happened and he has made up his mind)
		var b: Dictionary = g.bonds.of(k)
		if b.together and b.extra.has("leaves") and int(b.extra.leaves) <= _day():
			b.extra.erase("leaves")
			g.bonds.couple(k, false, "he ended it")
			_offer(k, "note", "end", "")
			return
	if not (data.offer as Dictionary).is_empty() or not (data.plan as Dictionary).is_empty() or st != "":
		return
	var pool: Array = []
	var chance := 0.18
	for k in g.bonds.book:
		var e: Dictionary = g.bonds.of(k)
		if (int(e.trust) < 2 and not e.together) or e.extra.has("hurt") or int(e.extra.get("last", -9)) > _day() - 2 or int(e.extra.get("declined", -9)) > _day() - 6 or not g.known.book.has(k) or (g.known.book[k].look as Dictionary).is_empty() and not g.folk.has(k):
			continue
		chance += 0.04 + 0.05 * int(e.heart) + (0.08 if e.together else 0.0)
		for i in int(e.trust) + 2 * int(e.heart) + (3 if e.together else 0):
			pool.append(k)
	if sure != "":
		pool = [sure]
	elif pool.is_empty() or _rng.randf() > minf(0.5, chance) * (0.35 if int(data.offer_day) >= _day() - 1 else 1.0):
		return
	var who := str(pool[_rng.randi() % pool.size()])
	var h := how if how != "" else ("note" if _rng.randf() < 0.5 else "street")
	_offer(who, h, "invite", ("night" if _rng.randf() < 0.6 else "afternoon") if h == "note" else ("night" if _rng.randf() < 0.45 else "now"))


func _offer(k: String, how: String, kind: String, when: String) -> void:
	data.offer = {"key": k, "n": _nm(k), "how": how, "kind": kind, "when": when, "day": _day(), "text": "", "at": _rng.randf_range(20.0, 130.0), "read": false}
	data.offer_day = _day()
	if how == "note":
		var facts := "He asks her to spend %s out with him on %s. If she wants to, he will be waiting next to her house." % [WHEN.get(when, "tonight"), City.STREET] if kind == "invite" else "They were a couple; after what happened between them he ends it."
		var mine: Dictionary = data.offer
		g.bonds.ask("note", {"name": _nm(k), "role": g.bonds.role(k), "bond": g.bonds.relation(k), "kind": kind, "facts": facts}, func(d: Dictionary):
			if d.get("ok", false):
				mine["text"] = Bonds._tidy(d.get("text", ""), 420)
				if board.note_open():
					read()
				_touch(), true)
		g._flash("Someone has left a note at your door.", 6.0)
	_paper()
	_touch()


## The paper on the floor behind the door, and in the door from outside.
func _paper() -> void:
	for p in _papers:
		if is_instance_valid(p):
			(p as Node3D).queue_free()
	_papers = []
	for i in range(g.spots.size() - 1, -1, -1):
		if str(g.spots[i].get("id", "")).begins_with("date.note"):
			g.spots.remove_at(i)
	if str(data.offer.get("how", "")) != "note" or int(data.offer.get("day", 0)) != _day() or not g.zones.has("home"):
		return
	var out: Vector3 = g.town.doors["home"]
	var inside: Vector3 = g.zones["home"].spawn + Vector3(0.5, 0, 0.45)
	for q in [["home", inside, 1.7], ["street", out, 2.6]]:
		g.spots.append({"id": "date.note." + str(q[0]), "zone": q[0], "pos": q[1], "r": q[2], "kind": "note", "label": "E · Read the note"})
	var k := Kit.new()
	var node := Node3D.new()
	k.box(Vector3(0, 0.012, 0), Vector3(0.3, 0.012, 0.21), Color("fbf4e2"), 0.35)
	for i in 3:
		k.box(Vector3(0, 0.02, -0.05 + i * 0.045).rotated(Vector3.UP, 0.35), Vector3(0.2, 0.003, 0.009), Color("5a5f78"), 0.35)
	k.commit(node)
	g.people_root.add_child(node)
	node.position = inside
	_papers.append(node)
	var k2 := Kit.new()
	var node2 := Node3D.new()
	k2.box(Vector3(-0.02, 0, 0), Vector3(0.012, 0.3, 0.22), Color("fbf4e2"))
	k2.box(Vector3(-0.03, 0.13, 0), Vector3(0.012, 0.05, 0.1), Color("e0a93a"))
	for i in 3:
		k2.box(Vector3(-0.03, 0.05 - i * 0.05, 0), Vector3(0.004, 0.012, 0.15), Color("5a5f78"))
	k2.commit(node2)
	g.people_root.add_child(node2)
	var hit: Dictionary = g.hero.get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(out + Vector3(0, 1.45, 0.0), out + Vector3(4.0, 1.45, 0.0), 1)) if g.is_inside_tree() else {}
	node2.position = (hit.position if not hit.is_empty() else out + Vector3(1.55, 1.45, 0))
	node2.position.x -= 0.17 # (the door stands out from the wall)
	_papers.append(node2)


## E at the note.
func read() -> void:
	var o: Dictionary = data.offer
	if o.is_empty():
		return
	o["read"] = true
	board.note(o)
	_touch()


func answer_note(yes: bool) -> void:
	var o: Dictionary = data.offer
	if o.is_empty() or not _free():
		return
	board.shut()
	var said := "The note says: %s" % Bonds.cut(str(o.text), 260) if str(o.text) != "" else ""
	data.offer = {}
	_paper()
	if str(o.kind) == "end":
		_say("Read the note from %s." % o.n, "find a note from %s at her door and read it" % o.n, tell(o.key, ["He has ended it between them.", said, "What it does to her is for the story to say."]), "He has ended it between them in a note.")
	else:
		_say("Read the note from %s." % o.n, "find a note from %s at her door, in which he asks her to spend %s with him" % [o.n, WHEN[o.when]],
			tell(o.key, [said, "She will go: they meet %s." % MEET_AT if yes else "She will not go, and lets him know."]), "He left a note at her door, asking her to spend %s with him; she says %s." % [WHEN[o.when], "yes" if yes else "no"])
		if yes:
			_plan(o.key, o.when, true)
		else:
			g.known.note(o.key, "he asked her out in a note and she said no")
			_extra(o.key)["declined"] = _day() # (he does not ask again for some days)
	_touch()


func ask_menu() -> void:
	if not _free():
		return
	var o: Dictionary = data.offer
	var now: bool = str(o.when) == "now"
	board.menu(n, "He asks whether you will go out with him %s." % ("now" if now else "tonight"), [
		{"t": "Yes", "pic": "out", "do": func(): answer_ask(true)}, {"t": "Not today", "pic": "bye", "do": func(): answer_ask(false)}], g.folk[ID].look, -1)


func answer_ask(yes: bool) -> void:
	if st != "ask" or not _free():
		return
	var now: bool = str(data.offer.when) == "now"
	var k := key
	data.offer = {}
	_begin(ID)
	var w := "now, for the rest of the day" if now else "tonight"
	_say("Hear what %s wants." % n, "be stopped in the street by %s, who asks whether she will go out with him %s" % [n, "now" if now else "tonight"],
		tell(k, ["He had come looking for her.", ("She says yes: they set out at once." if now else "She says yes: they meet %s, tonight." % MEET_AT) if yes else "She says no, not today.", "How he asks is for the story to say."]), "He has just asked her to go out with him %s. She says %s." % ["now" if now else "tonight", "yes" if yes else "no, not today"])
	if yes and now:
		start(k, ID, true)
	else:
		if yes:
			_plan(k, "night", true)
		else:
			g.known.note(k, "he asked her out %s and she said no" % w.get_slice(",", 0))
			_extra(k)["declined"] = _day()
		st = "bye"
		_t = 0.0
	_touch()


# ---- gifts ----
func _bag() -> Array:
	var out: Array = []
	for i in data.bag:
		for c in int(data.bag[i]):
			out.append(i)
	return out


func shop() -> void:
	var out: Array = []
	var full := _bag().size() >= BAG
	for i in SHOP:
		var p := int(GIFTS[i][2])
		var have := int(data.bag.get(i, 0))
		out.append({"t": _cap(str(GIFTS[i][0])), "sub": Work.yen(p) + ("  ·  in your bag" + (": %d" % have if have > 1 else "") if have > 0 else ""), "pic": "g_" + i, "no": full or int(g.work.money) < p,
			"do": func(): buy(i)})
	board.menu("Something to give", "You have %s%s" % [g.work.purse(), "  ·  your bag is full" if full else ""], out, {})


static func _cap(s: String) -> String:
	for a in ["a small ", "a ", "an "]:
		if s.begins_with(a):
			s = s.substr(a.length())
			break
	return s.left(1).to_upper() + s.substr(1)


func buy(i: String) -> void:
	var p := int(GIFTS[i][2])
	if int(g.work.money) < p or _bag().size() >= BAG:
		return
	g.work.money -= p
	g.work._save()
	data.bag[i] = int(data.bag.get(i, 0)) + 1
	if g.sound:
		g.sound._play("ring", 0.25, 1.3, 0.0)
	_touch()
	shop() # (one more?)


func give_menu(id: String) -> void:
	var k: String = g.known.key_for(id)
	var tried: Dictionary = _extra(k).get("gifts", {})
	var out: Array = []
	for i in data.bag:
		if int(data.bag[i]) > 0:
			var t: String = "" if not tried.has(i) else ["he did not like it", "he had this before", "he liked it"][int(tried[i]) + 1]
			if t == "" and _taste(k, str(GIFTS[i][3])) != "":
				t = _taste(k, str(GIFTS[i][3])).trim_prefix("As far as she knows him, ").trim_suffix(".")
			out.append({"t": _cap(str(GIFTS[i][0])), "sub": t, "pic": "g_" + str(i), "do": func(): give(id, i)})
	board.menu("Give %s" % _nm(k), "What?", out, g.folk[id].look)


func give(id: String, i: String) -> void:
	if not _free() or int(data.bag.get(i, 0)) < 1:
		return
	var k: String = g.known.key_for(id)
	_begin(id)
	var item := str(GIFTS[i][0])
	_decide("gift", k, "She gives him %s. %s" % [item, _taste(k, str(GIFTS[i][3]))], 1.0, func(yes: bool, why: String, taste: int):
		var x := _extra(k)
		x["gift"] = _day()
		var how := "How he takes it is for the story to say."
		if why != "" or taste != 0 or not yes:
			how = ("He is glad of it" if taste > 0 else ("It is not to his taste" if taste < 0 else "He takes it")) if yes else "He does not take it"
			how += (": %s." % why) if why != "" else "."
		if yes:
			data.bag[i] = int(data.bag.get(i, 0)) - 1
			if int(data.bag[i]) <= 0:
				data.bag.erase(i)
			if not x.has("gifts"):
				x["gifts"] = {}
			x.gifts[i] = taste
			if taste != 0:
				g.bonds.learned(k, "likes" if taste > 0 else "dislikes", str(GIFTS[i][1]))
			if taste > 0:
				g.bonds.fact(k, "gift")
				g.traits.did("gift", _nm(k))
			g.known.note(k, "she gave him %s%s" % [item, " (%s)" % why if why != "" else ""])
		if str(g.bonds.cur.get("kind", "")) in ["talk", "work"] and str(g.bonds.cur.key) == k:
			g.bonds.cur.kind = "gift"
			g.bonds.cur.facts = "She gave him %s." % item
		elif st == "on" and key == k:
			_facts.append("She gave him %s." % item)
		_say("Give %s %s." % [_nm(k), item], "give %s %s" % [_nm(k), item], tell(k, [how, now_line(k)]), "She has just given him %s. %s" % [item, how if not how.begins_with("How") else ""])
		g._flash("%s: %s." % [_nm(k), "he did not take it" if not yes else ("he likes it" if taste > 0 else ("not his taste" if taste < 0 else "he took it"))], 5.0)
		_touch())


# ---- being together ----
func confess_menu(id: String) -> void:
	var k: String = g.known.key_for(id)
	board.menu("Tell %s how you feel?" % _nm(k), "What is said cannot be unsaid.", [
		{"t": "Not now", "pic": "talk", "do": func(): pass}, {"t": "Yes, tell him", "pic": "heart", "do": func(): confess(id)}], g.folk[id].look)


func confess(id: String) -> void:
	if not _free():
		return
	var k: String = g.known.key_for(id)
	if st == "on": # (that is no longer an outing: what was is judged by itself)
		_over()
		st = "bye"
		_t = 0.0
	_begin(id)
	if not g.bonds.cur.is_empty():
		g.bonds.cur.kind = "confess"
	_extra(k)["told"] = _day()
	_decide("confess", k, "She tells him that she loves him and asks him to be with her. %s" % others(k), 0.9, func(yes: bool, why: String, _taste: int):
		if g.bonds.cur.is_empty() or str(g.bonds.cur.key) != k:
			g._flash("The moment has passed.", 4.0) # (she has walked away from it)
			_extra(k)["told"] = -9
			return
		g.bonds.cur["yes"] = yes
		g.bonds.cur.facts = "She told him how she feels about him, and %s." % ("he feels the same" if yes else "he did not say yes")
		_say("Tell %s how she feels." % _nm(k), "tell %s how she feels about him" % _nm(k), tell(k, [_answer(yes, why).replace("He says yes", "He wants to be with her too").replace("He says no", "He does not say yes"), others(k)]),
			"She has just told him that she loves him. %s %s" % [_answer(yes, why).replace("He says yes", "He wants to be with her too").replace("He says no", "He does not say yes"), others(k)])
		_touch())


func answer_menu() -> void:
	board.menu(n, "He has told you how he feels about you.", [
		{"t": "I feel the same", "sub": "be together", "pic": "heart", "do": func(): answer(1)}, {"t": "Not yet", "pic": "talk", "do": func(): answer(0)}, {"t": "No", "pic": "break", "do": func(): answer(-1)}], g.folk[ID].look, -1)


func answer(a: int) -> void:
	if st != "answer" or not _free():
		return
	var k := key
	_begin(ID)
	st = "bye"
	_t = 0.0
	if not g.bonds.cur.is_empty():
		g.bonds.cur.kind = "confess" if a > 0 else "talk"
		g.bonds.cur.facts = "He had told her how he feels about her; she %s." % ["said no", "asked for time", "said that she feels the same"][a + 1]
		g.bonds.cur["yes"] = a > 0
		g.bonds.cur["sure"] = true
	if a > 0:
		g.bonds.couple(k, true, "he told you how he feels, and you said yes")
	_say("Answer %s." % n, "answer %s, who has just told her how he feels about her" % n,
		tell(k, [["She says no: she does not want to be with him in that way.", "She does not say yes and not no: she needs time.", "She says that she feels the same: from now on they are together."][a + 1], others(k), "How they say it is for the story."]), "He has told her how he feels about her, and she has just answered: %s." % ["no", "she needs time", "she feels the same, and they are together now"][a + 1])
	if a <= 0:
		_extra(k)["no"] = _day() + 100000 if a < 0 else _day() # (after a no he does not say it again: it is up to her now)
		g.known.note(k, "he told her how he feels, and she %s" % ("said no" if a < 0 else "asked for time"))
		if a < 0:
			g.bonds.of(k).ph = 0.0
	_touch()


func break_menu(id: String) -> void:
	var k: String = g.known.key_for(id)
	board.menu("End it with %s?" % _nm(k), "You are together. This cannot be taken back.", [
		{"t": "No, stay together", "pic": "heart", "do": func(): pass}, {"t": "Yes, break it off", "pic": "break", "do": func(): break_up(id)}], g.folk[id].look)


func break_up(id: String) -> void:
	if not _free():
		return
	var k: String = g.known.key_for(id)
	if st == "on":
		_over()
		st = "bye"
		_t = 0.0
	_begin(id)
	if not g.bonds.cur.is_empty():
		g.bonds.cur.kind = "breakup"
		g.bonds.cur.facts = "They were a couple; she ended it."
	g.bonds.couple(k, false, "you ended it")
	_say("Break it off with %s." % _nm(k), "tell %s that it is over between them" % _nm(k), tell(k, ["She has made up her mind. How he takes it is for the story to say."]), "She has just told him that it is over between them.")
	_touch()


## With whom else she is together, as a fact ("" nobody).
func others(k: String) -> String:
	var who: Array = []
	for o in g.bonds.book:
		if str(o) != k and g.bonds.book[o].get("together", false):
			who.append(_nm(str(o)))
	return "" if who.is_empty() else "She is also together with %s; whether he knows is for the story to say." % Work._join(who)


# ---- E on him ----
func act() -> bool:
	match st:
		"ask":
			ask_menu()
			return true
		"wait":
			_meet()
			return true
		"answer":
			if _free():
				answer_menu()
			return true
	return false


func prompt() -> String:
	return {"ask": "E · Hear what %s wants", "wait": "E · Meet %s", "answer": "E · Answer %s"}.get(st, "E · Talk to %s") % n


## The sign over him: he wants to ask, he waits.
func sign_of(id: String) -> String:
	return {"ask": "ask", "wait": "meet", "answer": "heart"}.get(st, "") if id == ID and not (st == "answer" and g.story.waiting) else ""


# ---- every step of the game ----
func tick(dt: float) -> void:
	if g.town == null:
		return
	_t += dt
	var now := Time.get_ticks_msec() / 1000.0
	if pend.has("said"):
		if not (g.story.waiting and Bridge.is_linked()):
			_settle(pend.said[0], pend.said[1], pend.said[2])
	elif not pend.is_empty() and now > float(pend.until):
		_guess()
	if rolls and int(data.rolled) != _day() and g.day.phase == "morning" and g.day.t > 2.0 and g.bonds.sid != "" and not (g.story.waiting and Bridge.is_linked()):
		roll()
	if not _said.is_empty() and not g.story.waiting and pend.is_empty() and str(g.bonds.cur.get("key", "")) != str(_said.key):
		_said = {} # (it has been told)
	_plans()
	_comes(dt)
	if st == "":
		return
	if _body() == null:
		_vanish()
		return
	_move(dt)
	var off := _off()
	match st:
		"on":
			if not (g.story.waiting and Bridge.is_linked()) and not board.is_open():
				if off > 14.0 or (_high() and off > 6.0):
					_left += dt
					if not g.rescues.cur.is_empty():
						_called = true
					if _left > LEFT_FOR:
						_he_goes()
						return
				elif off < 4.5:
					if _left > 25.0:
						_facts.append("She left him standing for %s%s, and came back." % ["a few minutes" if _left > 100.0 else "a while", " to go to someone who was calling for help from the roofs" if _called else ""])
						g._flash("%s has waited for you." % n, 4.0)
					_left = 0.0
					_called = false
		"answer":
			if not g.story.waiting and (_t > 240.0 or off > 25.0):
				_extra(key)["no"] = _day()
				g.known.note(key, "he told her how he feels, and she gave no answer")
				_go_off()
		"ask":
			if _t > 110.0 or off > 34.0:
				g.known.note(key, "he had come to ask her something and did not get to it")
				_extra(key)["declined"] = _day()
				data.offer = {}
				_go_off()
		"bye":
			if g.story.waiting:
				_t = 0.0
			elif (_t > 9.0 or off > 6.0) and str(g.bonds.cur.get("key", "")) != key and pend.is_empty() and not board.is_open():
				_go_off()
		"off":
			if _t > 26.0 or off > 26.0 or str(g.folk[ID].zone) != str(g.zone) or (_path.is_empty() and _t > 2.5):
				_vanish()


func _plans() -> void:
	var p: Dictionary = data.plan
	if p.is_empty() or g.story.waiting:
		return
	var ph := str(g.day.phase)
	var late_: bool = int(p.day) < _day() or (str(p.when) == "afternoon" and ph == "night") or (ph == str(p.when) and g.day.t > float(LATE[ph]))
	if late_:
		if not (st == "wait" and _off() < 8.0):
			_broken()
	elif ph == str(p.when) and st == "":
		key = p.key
		n = p.n
		part = ph
		_t = 0.0
		var at := walker.stand("street", Vector3(MEET.x, 0, MEET.y))
		st = "wait"
		_embody("street", at)
		g._flash("%s is waiting for you next to your house." % n, 6.0)


## He comes up to her in the street.
func _comes(_dt: float) -> void:
	var o: Dictionary = data.offer
	if o.is_empty() or str(o.how) != "street":
		return
	if int(o.day) != _day() or g.day.phase == "night":
		data.offer = {}
		return
	if st != "" or g.day.phase != "afternoon" or g.day.t < float(o.at) or str(g.zone) != "street" or g.story.waiting or _high() or not g.bonds.cur.is_empty() or not g.seated.is_empty() or not pend.is_empty() \
			or (g.courses and g.courses.running()) or board.is_open():
		return
	var hp: Vector3 = g.hero.position
	for i in 12:
		var p := walker.stand("street", hp + Vector3(_rng.randf_range(-4, 4), 0, (1.0 if _rng.randf() < 0.5 else -1.0) * _rng.randf_range(11.0, 16.0)))
		if p.distance_to(hp) > 8.0 and walker.can_go("street", p, hp):
			key = o.key
			n = o.n
			part = "afternoon"
			_t = 0.0
			st = "ask"
			_embody("street", p)
			return
	o.at = g.day.t + 10.0


# ---- for trying it out ----
func dbg(d: Dictionary) -> void:
	if d.has("match"):
		_match = d["match"].map(func(q): return matches(str(q[0]), str((DO[q[1]] if DO.has(q[1]) else GIFTS[q[1]])[3])))
	if d.has("luck"):
		luck = float(d.luck)
	if d.has("bag"):
		for i in d.bag:
			data.bag[i] = int(d.bag[i])
	if d.has("offer"): # ([who, "note" or "street", when])
		data.offer = {}
		_offer(d.offer[0], d.offer[1], "invite", d.offer[2])
		data.offer.at = 0.0
	if d.has("key"):
		if str(d.key) == "f": open_menu()
		elif str(d.key) == "esc": board.shut()
		elif str(d.key) == "e": # (the key itself)
			var ev := InputEventKey.new()
			ev.physical_keycode = KEY_E
			ev.pressed = true
			board.key(ev)
		else: board.choose(int(d.key) - 1)
	if d.has("note"):
		answer_note(bool(d.note))
	if d.has("roll"):
		roll()
	if d.has("far"):
		_put("street", walker.stand("street", Vector3(75, 0, 60)))
	if d.has("left"):
		_left = float(d.left)
	if d.has("reload"): # (as if the game had been closed and opened again)
		take(data.duplicate(true))


func demo(what: String) -> void:
	data.bag = {"flowers": 1, "coffee": 2, "cat": 1, "book": 1}
	var q := what.split(",")
	match q[0]:
		"menu", "give", "invite":
			g.get_tree().create_timer(0.7).timeout.connect(func():
				g._near()
				if q[0] == "menu": open_menu()
				elif q[0] == "give": give_menu(g.near_id)
				else: invite_menu(g.near_id))
		"shop":
			g.get_tree().create_timer(0.7).timeout.connect(shop)
		"note":
			_offer("hugo", "note", "invite", "night")
			if q.size() > 1:
				data.offer.text = "The rain has stopped and the cab is washed, so I have no excuse left. Tonight, after nine? I know where the oden is good. I will wait by your house. – Hugo"
				g.get_tree().create_timer(0.7).timeout.connect(read)
		"on":
			start(q[1] if q.size() > 1 else "hugo", "", false)
			for i in (q[2] if q.size() > 2 else "").split("+", false):
				done.append(i)
			g.get_tree().create_timer(0.6).timeout.connect(func():
				if q.has("sit"):
					g._sit_near(true)
					_sit_beside())
		"ask":
			_offer("hugo", "street", "invite", "now")
			data.offer.at = 0.0
		"together":
			g.bonds.of("mariko").together = true
			g.bonds.of("mariko").extra["since"] = 8
		"plan":
			_plan("hugo", "night", false)


## (for tests)
func state() -> Dictionary:
	var b := _body()
	return {"st": st, "key": key, "done": done, "slots": slots, "plan": data.plan, "offer": data.offer, "bag": data.bag, "day": data.day, "on": data.on, "left": snappedf(_left, 0.1), "facts": _facts, "pend": not pend.is_empty(),
		"off": snappedf(minf(_off(), 999.0), 0.01), "x": snappedf(b.position.x, 0.01) if b else 0.0, "z": snappedf(b.position.z, 0.01) if b else 0.0, "y": snappedf(b.position.y, 0.01) if b else 0.0, "zone": str(g.folk[ID].zone) if b else "",
		"sits": b != null and g.people[ID].has("pose"), "menu": board.shown(), "hint": hint(), "paper": _papers.size(), "match": _match}
