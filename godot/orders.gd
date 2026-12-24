class_name Orders
extends Node
## A morning's customers at the place she works at (work.gd starts and ends the shift). They come in by the door one
## after another, each with an order of his own; an order is a list of steps (JOBS), and several are on at once.
## Every step is one E: at the man himself or at a named place of the room (Interiors.marks). What she can do just
## now is what acts() lists; order_board.gd draws the marks over it, the cards and the progress of machines.
##
## The steps: seat (show him to a table) · talk (his order) · put (into a free machine, or tell the cook: "secs" run)
## · take (out, when that is done; "in" the cook's: running since he ordered) · do (work on it, "secs" on the spot)
## · fetch (each of the things he asked for) · give · eat · leave (he pays and goes) · clear (his dishes) · stow.

const WASH := [
	{"t": "put", "at": "washer.", "secs": 20.0, "say": "Put %s washing in", "card": "Into a free washer", "runs": true},
	{"t": "take", "gives": "basket_wet", "say": "Take %s washing out", "card": "Take it out of the washer", "now": "Washing", "told": "it is in the washing machine"}]
const DRY := [
	{"t": "put", "at": "dryer.", "secs": 15.0, "say": "Put %s washing in the dryer", "card": "Into a free dryer", "runs": true},
	{"t": "take", "gives": "basket_dry", "say": "Take %s washing out", "card": "Take it out of the dryer", "now": "Drying", "told": "it is in the dryer"}]
const FOLD := [{"t": "do", "at": "fold", "secs": 2.0, "gives": "parcel", "say": "Fold %s washing", "card": "Fold it on the table", "now": "Folding", "told": "it is ready to be folded"}]
const HAND := [{"t": "give", "say": "Give %s washing back", "card": "Give it back to him", "told": "it is ready"}, {"t": "leave"}]

static var JOBS := {
	"laundry": {"at": "cust.", "after": "wait.", "talk": "Take %s order", "got": "and got it back", "orders": {
		"fold": {"w": 4, "want": "wash, dry and fold", "told": "brought washing to be washed, dried and folded", "brings": "basket_dirty", "steps": WASH + DRY + FOLD + HAND},
		"dry": {"w": 2, "want": "wash and dry, no folding", "told": "brought washing to be washed and dried", "brings": "basket_dirty", "steps": WASH + DRY + HAND},
		"wet": {"w": 2, "want": "only dry it: it is wet already", "told": "brought wet washing, only to be dried", "brings": "basket_wet", "steps": DRY + HAND},
		"stain": {"w": 2, "want": "wash, dry and fold – %s", "told": "brought washing with %s, to be washed, dried and folded", "brings": "basket_dirty", "extra": "stain",
			"steps": [{"t": "do", "at": "soap", "secs": 1.0, "say": "Get stain remover for %s washing", "card": "Stain remover from the machine", "now": "Stain remover", "told": "it has not gone in yet"}] + WASH + DRY + FOLD + HAND}}},
	"mart": {"at": "cust.", "after": "", "talk": "Ask what %s needs", "got": "and paid for it", "chore": true, "orders": {
		"goods": {"w": 1, "want": "%s", "told": "asked for %s", "extra": "goods", "steps": [
			{"t": "fetch", "say": "Take %s", "card": "Fetch what he wants", "told": "she is fetching it"},
			{"t": "do", "at": "till", "secs": 1.6, "gives": "bag", "say": "Ring up %s things", "card": "Ring it up at the till", "now": "Ringing it up", "told": "it is to be rung up"},
			{"t": "give", "say": "Hand %s bag over", "card": "Hand him the bag", "told": "it is paid for"}, {"t": "leave"}]}}},
	"ramen": {"at": "seat.", "after": "", "talk": "Take %s order", "got": "and ate it", "orders": {
		"bowl": {"w": 1, "want": "%s", "told": "ordered %s", "extra": "bowl", "steps": [
			{"t": "put", "at": "pass", "secs": 18.0, "say": "Give Goro %s order", "card": "Tell Goro, at the pass", "told": "the cook has not been told yet", "bare": true},
			{"t": "take", "gives": "bowl", "say": "Take %s bowl", "card": "Fetch his bowl at the pass", "now": "Goro is cooking", "told": "the cook is making it"},
			{"t": "give", "say": "Bring %s bowl", "card": "Bring him his bowl", "told": "it is ready"},
			{"t": "eat", "secs": 16.0, "now": "Eating", "told": "he is eating it"}, {"t": "leave"},
			{"t": "clear", "gives": "bowl_empty", "say": "Clear %s bowl away", "card": "Clear his bowl away"},
			{"t": "stow", "at": "sink", "say": "Put the bowl in the sink", "card": "The bowl into the sink"}]}}},
	"bar": {"at": "queue.", "after": "seat.", "talk": "Take %s order", "got": "and had it", "orders": {
		"lunch": {"w": 1, "want": "%s", "told": "ordered %s for lunch", "extra": "lunch", "steps": [
			{"t": "do", "at": "tap", "secs": 1.6, "gives": "glass", "say": "Pour %s drink", "card": "Pour his drink at the counter", "now": "Pouring", "told": "his drink is being poured"},
			{"t": "give", "say": "Bring %s drink", "card": "Bring him his drink", "told": "his drink is on its way"},
			{"t": "take", "at": "hatch", "in": 20.0, "gives": "plate", "say": "Take %s plate", "card": "Fetch his plate at the counter", "now": "In the kitchen", "told": "he has his drink; the kitchen is making the food"},
			{"t": "give", "say": "Bring %s lunch", "card": "Bring him his lunch", "told": "his food is ready"},
			{"t": "eat", "secs": 16.0, "now": "Eating", "told": "he is eating"}, {"t": "leave"},
			{"t": "clear", "gives": "plate_empty", "say": "Clear %s table", "card": "Clear his table"},
			{"t": "stow", "at": "sink", "say": "Put the dishes away", "card": "The dishes onto the counter"}]}}},
}
const CHORE := {"want": "shelve it", "told": "", "steps": [
	{"t": "clear", "at": "box", "gives": "card_box", "say": "Pick the delivery up", "card": "Pick up the box by the window"},
	{"t": "stow", "at": "stock", "say": "Shelve the delivery", "card": "Onto the shelf by the west wall"}]}
# what they ask for at the mart: [words, what the prompt calls it, its place in the room, its colour]
const GOODS := [["a cold tea", "the cold tea", "tea", "7fc36a"], ["a canned coffee", "the canned coffee", "coffee", "8a5a3a"], ["a lunch box", "the lunch box", "lunch", "e2585c"],
	["fried chicken", "the fried chicken", "hot", "e0a04a"], ["a magazine", "the magazine", "mags", "4f9fe0"], ["cup noodles", "the cup noodles", "noodles", "f2606a"],
	["a bag of chips", "the bag of chips", "chips", "ffb84a"], ["sweet bread", "the sweet bread", "bread", "d9a066"], ["toothpaste", "the toothpaste", "home", "7fd0d8"]]
const BOWLS := ["shoyu ramen", "miso ramen", "shio ramen", "tonkotsu ramen"]
const WITH := ["", "", " with an extra egg", " with extra noodles", " with no spring onion", " with double pork"]
const DRINKS := ["a beer", "an iced tea", "a cola", "a coffee"]
const DISHES := ["curry rice", "omelette rice", "a pork cutlet", "grilled mackerel", "spaghetti"]
const STAINS := ["a coffee stain on a shirt", "a wine stain on a shirt", "soy sauce on a white shirt", "paint on a pair of trousers"]
const TINTS := ["ff7f6b", "5fb4ff", "7ed67a", "c79bff"]
const PATIENT := 120.0         # seconds a man waits to be spoken to…
const PATIENT_ON := 180.0      # …and, once he has ordered, for the rest
const PATIENT_MORE := 45.0     # (what he gets back when something is brought to him)
const LOW := 0.3               # from this share of it on he is getting restless
const PACE := 1.9
const CELL := 0.2

var g: Node
var place := ""
var men: Array = []            # those of this shift, in the order they came
var total := 0
var to_come := 0
var next_in := 0.0
var hold := {}                 # what she carries: {who, item}
var busy := {}                 # the work she is doing on the spot: {who, left, dur, pos}
var on := false                # a shift is on
var tips := 0
var board: Control
# (for tests and pictures)
var rush := 1.0                # machines, cooks and arrivals run so many times faster
var want: Array = []           # the kinds of the next orders
var auto := 0                  # so many steps are done by themselves
var _auto_t := 0.0
var _hands: Node3D
var _grid: AStarGrid2D
var _grid_for := ""
var _made := 0
var _shut: Array = []
var _rng := RandomNumberGenerator.new()


func setup(game: Node) -> void:
	g = game
	_rng.randomize()
	board = OrderBoard.new()
	board.o = self
	board.set_anchors_preset(Control.PRESET_FULL_RECT)
	board.mouse_filter = Control.MOUSE_FILTER_IGNORE
	g.hud.root.add_child(board)
	g.hud.root.move_child(board, 0) # (under everything else that is written on the picture)


static func mine(id: String) -> bool:
	return id.begins_with(Work.CID)


func begin(at: String) -> void:
	drop_all()
	place = at
	on = true
	tips = 0
	men = []
	total = 4 if g.day.t > 200.0 else _rng.randi_range(5, 6) # (begun late: a shorter morning)
	to_come = total
	next_in = 2.0
	_made = 0
	_grid_for = ""


## The shift is over: whoever is still there goes (at once, if she is not there to see it).
func finish() -> void:
	on = false
	_free_hands()
	busy = {}
	for c in men:
		_let_go(c)
		if c.man and c.st != "gone":
			_go_out(c)


func drop_all() -> void:
	on = false
	_free_hands()
	busy = {}
	for c in men:
		_let_go(c)
		_gone(c)
	men = []


# ---- the places of the room ----
func marks() -> Dictionary:
	return g.rooms.marks.get(place, {})


func mark(key: String) -> Dictionary:
	return marks().get(key, {})


func _floor() -> float:
	return float(g.zones[place].y)


## Which places "washer." means (or the one, when the name is whole).
func _keys(at: String) -> Array:
	if not at.ends_with("."):
		return [at] if marks().has(at) else []
	return marks().keys().filter(func(k): return str(k).begins_with(at))


func _station_free(key: String) -> bool:
	return not men.any(func(c): return str(c.station) == key)


func _place_free(key: String) -> bool:
	return not men.any(func(c): return (str(c.at) == key and c.man) or str(c.lies) == key)


func _pick_place(at: String) -> String:
	var ks: Array = _keys(at).filter(_place_free)
	if ks.is_empty():
		return ""
	var taken: Array = men.filter(func(c): return c.man and c.at != "").map(func(c): return mark(c.at).top)
	ks.shuffle()
	var best := ""
	var most := -1.0
	for k in ks: # (not elbow to elbow while there is room)
		var off := 2.5
		for p in taken:
			off = minf(off, (mark(k).top as Vector3).distance_to(p))
		if off > most:
			most = off
			best = str(k)
	return best


## Where there is room to walk: a man's breadth off all that is solid or stands on the floor.
func _map() -> void:
	if _grid_for == place:
		return
	_grid_for = place
	if g.test_mode:
		(func(): _shut = shut_off()).call_deferred()
	var r: Rect2 = g.zones[place].rects[0]
	_grid = AStarGrid2D.new()
	_grid.region = Rect2i(0, 0, int(r.size.x / CELL) + 1, int(r.size.y / CELL) + 1)
	_grid.cell_size = Vector2.ONE * CELL
	_grid.offset = r.position
	_grid.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_ONLY_IF_NO_OBSTACLES
	_grid.update()
	var y := _floor()
	var shape := CapsuleShape3D.new()
	shape.radius = 0.24
	shape.height = 1.3
	var ask := PhysicsShapeQueryParameters3D.new()
	ask.shape = shape
	ask.collision_mask = 1
	var space: PhysicsDirectSpaceState3D = g.hero.get_world_3d().direct_space_state
	for i in _grid.region.size.x:
		for j in _grid.region.size.y:
			var p := _grid.get_point_position(Vector2i(i, j))
			ask.transform = Transform3D(Basis(), Vector3(p.x, y + 0.85, p.y))
			_grid.set_point_solid(Vector2i(i, j), not space.intersect_shape(ask, 1).is_empty())
	for t in AnimeProps.taken + Kit.taken:
		if not is_instance_valid(t[0]) or not (t[0] as Node3D).is_inside_tree():
			continue
		var b: AABB = (t[0] as Node3D).global_transform * (t[1] as AABB)
		if b.position.y > y + 1.7 or b.end.y < y + 0.14 or b.size.x > 25.0 or b.size.z > 25.0:
			continue
		var q := Rect2(b.position.x, b.position.z, b.size.x, b.size.z).grow(0.16)
		if q.intersects(r):
			var c0 := Vector2i(((q.position - _grid.offset) / CELL).ceil())
			var c1 := Vector2i(((q.end - _grid.offset) / CELL).floor())
			_grid.fill_solid_region(Rect2i(c0, c1 - c0 + Vector2i.ONE).intersection(_grid.region))


func _cell(p: Vector3) -> Vector2i:
	var c := Vector2i(((Vector2(p.x, p.z) - _grid.offset) / CELL).round())
	c = c.clamp(Vector2i.ZERO, _grid.region.size - Vector2i.ONE)
	if not _grid.is_point_solid(c):
		return c
	for ring in range(1, 9):
		var best := Vector2i(-1, -1)
		var off := 1e9
		for i in range(-ring, ring + 1):
			for j in range(-ring, ring + 1):
				var q := c + Vector2i(i, j)
				if maxi(absi(i), absi(j)) == ring and _grid.is_in_boundsv(q) and not _grid.is_point_solid(q):
					var d := Vector2(i, j).length()
					if d < off:
						off = d
						best = q
		if best.x >= 0:
			return best
	return c


func _at_cell(c: Vector2i) -> Vector3:
	var p := _grid.get_point_position(c)
	return Vector3(p.x, _floor(), p.y)


func _clear_line(a: Vector2i, b: Vector2i) -> bool:
	var n := maxi(absi(b.x - a.x), absi(b.y - a.y)) * 2
	for i in range(1, n):
		if _grid.is_point_solid(Vector2i((Vector2(a).lerp(Vector2(b), float(i) / n)).round())):
			return false
	return true


## The way there round the furniture: corners only, and the place itself last.
func way(from: Vector3, to: Vector3) -> Array:
	_map()
	var cells := _grid.get_id_path(_cell(from), _cell(to), true)
	var out: Array = []
	var i := 0
	while i < cells.size() - 1:
		var k := cells.size() - 1
		while k > i + 1 and not _clear_line(cells[i], cells[k]):
			k -= 1
		out.append(_at_cell(cells[k]))
		i = k
	out.append(Vector3(to.x, _floor(), to.z))
	return out


## A colour nobody has who is still there.
func _tint() -> Color:
	for i in TINTS.size():
		var t := Color(str(TINTS[(_made + i) % TINTS.size()]))
		if not men.any(func(o): return not o.closed and o.tint == t):
			return t
	return Color(str(TINTS[_made % TINTS.size()]))


# ---- the men ----
func _come() -> void:
	var j: Dictionary = JOBS[place]
	var at := _pick_place(j.at)
	if at == "":
		next_in = 3.0
		return
	var seen: Array = men.map(func(c): return c.key)
	var kn: Dictionary = g.known.pick_customer(seen) if g.known else {}
	if kn.is_empty():
		var me: Dictionary = g.rescues._look()
		kn = {"n": g.rescues._name(), "look": me.look, "text": me.text}
		while seen.has("n:" + str(kn.n)):
			kn.n = g.rescues._name()
		kn["key"] = "n:" + str(kn.n)
	elif kn.has("res"): # (someone of the street: he is not at his usual place meanwhile)
		g.known.hide(str(kn.res))
	var c := {"id": "%s%d" % [Work.CID, _made], "man": true, "key": str(kn.key), "n": str(kn.n), "look": kn.look, "text": str(kn.text), "res": str(kn.get("res", "")),
		"first": str(kn.n).get_slice(" ", 0), "tint": _tint(), "before": g.known.brief(str(kn.key)) if g.known else "",
		"st": "in", "at": at, "path": [], "pos": g.zones[place].spawn + Vector3(0, 0, 0.8), "sit": "", "station": "", "lies": "", "thing": null, "has": "", "got": [], "i": -1,
		"left": 0.0, "dur": 1.0, "run": false, "kitchen": 0.0, "pat": PATIENT, "pat_max": PATIENT, "low": false, "long": false, "served": false, "lost": false, "closed": false, "asked": false, "cheer": 0.0}
	if men.any(func(o): return o.first == c.first and o.st != "gone"):
		c.first = c.n
	_made += 1
	_order(c)
	if c.brings != "":
		c.has = c.brings
	men.append(c)
	to_come -= 1
	next_in = _rng.randf_range(9.0, 17.0) if place == "mart" else _rng.randf_range(12.0, 24.0) # (what is asked for in the mart is soon done: closer together)
	_put_man(c)
	_send(c, at)
	if g.sound:
		g.sound.at(str(SoundMap.BELLS.get(place, SoundMap.DOORS.get(place, "door"))), g.zones[place].spawn + Vector3(0, 2, 0), 0.8, 7.0, 1.0, 0.0)


func _order(c: Dictionary) -> void:
	var list: Dictionary = JOBS[place].orders
	var kind := ""
	if not want.is_empty() and list.has(str(want[0])):
		kind = str(want.pop_front())
	else:
		var sum := 0
		for k in list:
			sum += int(list[k].w)
		var roll := _rng.randi() % sum
		for k in list:
			roll -= int(list[k].w)
			if roll < 0:
				kind = k
				break
	var q: Dictionary = list[kind]
	var extra := ""
	c["goods"] = []
	match str(q.get("extra", "")):
		"stain":
			extra = STAINS[_rng.randi() % STAINS.size()]
		"goods":
			var ids: Array = range(GOODS.size())
			ids.shuffle()
			c.goods = ids.slice(0, _rng.randi_range(1, 3))
			extra = Work._join(c.goods.map(func(i): return GOODS[i][0]))
		"bowl":
			extra = str(BOWLS[_rng.randi() % BOWLS.size()]) + str(WITH[_rng.randi() % WITH.size()])
		"lunch":
			extra = "%s and %s" % [DISHES[_rng.randi() % DISHES.size()], DRINKS[_rng.randi() % DRINKS.size()]]
	c["kind"] = kind
	c["want"] = (str(q.want) % extra) if "%s" in str(q.want) else str(q.want)
	c["told"] = (str(q.told) % extra) if "%s" in str(q.told) else str(q.told)
	c["brings"] = str(q.get("brings", ""))
	c["steps"] = q.steps


## Something to do in a quiet moment that is nobody's order (the mart's delivery).
func _chore() -> void:
	var c := {"id": "chore", "man": false, "key": "", "n": "Delivery", "first": "", "tint": Color("ffcf4a"), "res": "", "st": "on", "at": "", "path": [], "sit": "", "station": "", "lies": "box",
		"thing": null, "has": "", "got": [], "goods": [], "i": 0, "left": 0.0, "dur": 1.0, "run": false, "kitchen": 0.0, "pat": 1.0, "pat_max": 1.0, "low": false, "long": false, "served": false, "lost": false,
		"closed": false, "asked": true, "cheer": 0.0, "kind": "chore", "want": CHORE.want, "told": "", "brings": "", "steps": CHORE.steps}
	men.append(c)
	_lay(c, "card_box", mark("box").top)


func _put_man(c: Dictionary) -> void:
	var p: Vector3 = c.pos
	g.folk[c.id] = {"id": c.id, "key": c.key, "kind": "customer", "n": c.n, "x": p.x, "z": p.z, "y": _floor(), "zone": place, "look": c.look, "text": c.text, "about": "", "where": "inside " + _name()}
	_about(c)
	var list: Array = _others(c.id)
	list.append({"id": c.id, "n": c.n, "x": p.x / g.K, "y": p.z / g.KZ, "look": (c.look as Dictionary).duplicate(), "beast": "", "foe": false, "boss": false,
		"lore": false, "withYou": false, "goal": false, "free": true})
	g.last["people"] = list
	g._people_refresh()


func _others(id: String) -> Array:
	return (g.last.get("people", []) as Array).filter(func(q): return str(q.get("id", "")) != id)


func _name() -> String:
	return str(City.lot(place).get("n", "the place"))


func body(c: Dictionary) -> Node3D:
	return g.people[c.id].node if c.man and g.people.has(c.id) else null


## For the story, if she talks with him meanwhile: what he is there for and how far that has got.
func _about(c: Dictionary) -> void:
	if not c.man or not g.folk.has(c.id):
		return
	var how := "has just come in"
	if c.lost:
		how = "waited too long and is leaving without what he came for"
	elif c.served:
		how = "%s, has been served and is leaving" % c.told
	elif c.asked:
		how = c.told
		var s := _step(c)
		if str(s.get("told", "")) != "":
			how += "; " + str(s.told)
		if c.low:
			how += "; he has been waiting for a long time"
	g.folk[c.id]["about"] = "%s, a customer at %s, where she works, this morning. He %s" % [c.text, _name(), how]


func _gone(c: Dictionary) -> void:
	if c.st == "gone" or not c.man:
		return
	c.st = "gone" # (his dishes may still be there to clear: "closed" is the order's)
	if c.res != "" and g.known:
		g.known.unhide(c.res) # (someone of the street is back at his place)
	g.folk.erase(c.id)
	g.last["people"] = _others(c.id)
	g._people_refresh()


## The places a customer cannot walk to from the door, or only by a long step through things (for tests: none).
func shut_off() -> Array:
	_map()
	var out: Array = []
	for k in marks():
		if ["cust.", "wait.", "seat.", "queue."].any(func(q): return str(k).begins_with(q)):
			var m := mark(k)
			var to: Vector3 = m.top if str(k).begins_with("wait.") or str(k).begins_with("seat.") else m.pos
			var end := _cell(to)
			var ids := _grid.get_id_path(_cell(g.zones[place].spawn), end)
			var hop := Vector2(_at_cell(end).x - to.x, _at_cell(end).z - to.z).length()
			if ids.is_empty() or hop > 0.95:
				out.append("%s %.2f" % [k, hop])
	return out


## On his way to a place of the room; "wait." and "seat." he sits down at.
func _send(c: Dictionary, key: String) -> void:
	c.at = key
	var m := mark(key)
	c.sit = key if key.begins_with("wait.") or key.begins_with("seat.") else ""
	var n := body(c)
	c.path = way(n.position if n else c.pos, m.top if c.sit != "" else m.pos)
	if g.people.has(c.id):
		g.people[c.id].erase("pose")


func _go_out(c: Dictionary) -> void:
	c.st = "out"
	c.at = ""
	c.sit = ""
	_about(c)
	var n := body(c)
	if n == null or str(g.zone) != place:
		_gone(c)
		return
	g.people[c.id].erase("pose")
	c.path = way(n.position, g.zones[place].spawn + Vector3(0, 0, 0.8))


func _there(c: Dictionary) -> bool:
	return c.man and c.path.is_empty() and body(c) != null


func _walk(c: Dictionary) -> void:
	var n := body(c)
	if n == null:
		return
	var a: Dictionary = g.people[c.id]
	a["pace"] = PACE
	if not c.path.is_empty():
		var to: Vector3 = c.path[0]
		a.t = to
		if Vector2(n.position.x - to.x, n.position.z - to.z).length() < (0.1 if c.path.size() == 1 else 0.22):
			c.path.pop_front()
			if c.path.is_empty() and c.sit != "":
				var m := mark(c.sit)
				a["pose"] = {"h": (m.top as Vector3).y - _floor(), "face": float(m.face)}
	else:
		a.t = Vector3(c.pos.x, _floor(), c.pos.z)
	c.pos = n.position
	var tag := n.get_node("Name") as Label3D # (small, in his colour: the cards have the whole name)
	tag.position.y = 1.62 if a.has("pose") else 2.04
	tag.font_size = 30
	var cam := get_viewport().get_camera_3d()
	if cam: # (near the camera it does not grow any more)
		tag.pixel_size = 0.0075 * clampf(cam.global_position.distance_to(tag.global_position) / 6.0, 0.35, 1.0)
	tag.text = c.first
	tag.modulate = (c.tint as Color).lerp(Color.WHITE, 0.45)
	if a.fig:
		(a.fig as Figure).hold = 1.0 if c.has != "" and not a.has("pose") else 0.0
	# (what he carries himself: his basket in, his parcel out)
	var h := n.get_node_or_null("Hands") as Node3D
	if c.has == "" or a.has("pose"):
		if h:
			h.name = "Old"
			h.queue_free()
	else:
		if h == null:
			h = Node3D.new()
			h.name = "Hands"
			n.add_child(h)
			_thing(h, c.has, c).position = _grip(c.has)
		if a.fig:
			h.rotation.y = (a.fig as Node3D).rotation.y


# ---- the steps ----
func _step(c: Dictionary) -> Dictionary:
	if int(c.i) < 0 or int(c.i) >= c.steps.size():
		return {}
	return c.steps[int(c.i)]


func _next(c: Dictionary) -> void:
	c.i = int(c.i) + 1
	c.run = false
	if int(c.i) >= c.steps.size():
		c.closed = true
		return
	var s := _step(c)
	match str(s.t):
		"take":
			c.run = true
			if s.has("in"): # (the kitchen has been at it since he ordered)
				c.station = str(s.at) + "#" + str(c.id)
				c.left = maxf(0.01, c.kitchen)
				c.dur = float(s["in"])
		"eat":
			c.run = true
			c.left = float(s.secs) * _rng.randf_range(0.8, 1.25)
			c.dur = c.left
		"leave":
			_serve(c)
			_next(c)
			return
	_about(c)


func _serve(c: Dictionary) -> void:
	c.served = true
	c.cheer = 2.2
	if c.pat > c.pat_max * 0.75:
		tips += 100
	if g.known:
		g.known.served(c, _name())
	if g.sound:
		g.sound._play("register" if place in ["mart", "laundry"] else "done")
	if c.has("dish"): # (nobody else sits down there before it is cleared)
		c.lies = c.at
	_go_out(c)


func _lose(c: Dictionary) -> void:
	c.lost = true
	c.closed = true
	_let_go(c)
	if c.brings != "":
		c.has = c.brings # (he takes his washing with him)
	if g.known:
		g.known.unserved(c, _name())
	g._flash("%s has left." % c.n, 3.0)
	_go_out(c)


## His things are nobody's business any more: out of her arms, out of the machine, off the counter.
func _let_go(c: Dictionary) -> void:
	if str(hold.get("who", "")) == c.id:
		_free_hands()
	if str(busy.get("who", "")) == c.id:
		busy = {}
	if c.station != "":
		g.rooms.machine(place, c.station, false)
	c.station = ""
	c.run = false
	_unlay(c)


func _unlay(c: Dictionary) -> void:
	if c.thing != null and is_instance_valid(c.thing):
		(c.thing as Node3D).queue_free()
	c.thing = null
	c.lies = ""


## A thing of his put down in the room.
func _lay(c: Dictionary, item: String, at: Vector3) -> void:
	if c.thing != null and is_instance_valid(c.thing):
		(c.thing as Node3D).queue_free()
	c.thing = _thing(g.people_root, item, c, false)
	(c.thing as Node3D).position = at


func _free_hands() -> void:
	hold = {}
	if _hands and is_instance_valid(_hands):
		_hands.queue_free()
	_hands = null


func _carry(c: Dictionary, item: String) -> void:
	_free_hands()
	hold = {"who": c.id, "item": item}
	_hands = Node3D.new()
	g.hero.add_child(_hands)
	_thing(_hands, item, c).position = _grip(item)
	if g.sound:
		g.sound.handled(item)


static func _grip(item: String) -> Vector3:
	return Vector3(0, 0.94, 0.36) if item.begins_with("basket") or item in ["parcel", "card_box"] else Vector3(0, 1.02, 0.34)


func _who(id: String) -> Dictionary:
	for c in men:
		if c.id == id:
			return c
	return {}


static func whose(c: Dictionary) -> String:
	return c.first + ("'" if str(c.first).ends_with("s") else "'s")


## All that E could do for the orders just now: {pos, r, c, do, key, label} – or, with "no", why it cannot be done yet.
func acts() -> Array:
	var out: Array = []
	if not on or str(g.zone) != place:
		return out
	var full: bool = not hold.is_empty()
	for c in men:
		if c.closed or not busy.is_empty():
			continue
		if c.st == "new":
			if _there(c):
				var seat_first: bool = c.at.begins_with("queue.")
				if not seat_first or _pick_place(JOBS[place].after) != "":
					out.append({"pos": c.pos, "r": 3.4, "c": c, "do": "seat" if seat_first else "talk", "label": ("Show %s to a table" % c.first) if seat_first
						else (str(JOBS[place].talk) % (whose(c) if "order" in str(JOBS[place].talk) else c.first))})
			continue
		if c.st == "in" or int(c.i) < 0:
			continue
		var s := _step(c)
		var mine_: bool = str(hold.get("who", "")) == c.id
		var say := str(s.get("say", ""))
		if "%s" in say and s.t != "fetch":
			say = say % whose(c)
		if c.lies.begins_with("cust.") and c.brings != "": # (his basket stands on the counter: her hands were full)
			_act_at(out, c, "pick", mark(c.lies), "Take %s basket" % whose(c), full, 1.55)
			continue
		match str(s.t):
			"put":
				if mine_ or s.get("bare", false):
					for k in _keys(s.at):
						if s.get("bare", false) or _station_free(k):
							var a := _act_at(out, c, "put", mark(k), say, false)
							a["key"] = k
			"take":
				if c.left <= 0.0:
					_act_at(out, c, "take", mark(c.station.get_slice("#", 0)), say, full)
			"do":
				if mine_ or c.brings == "" and s.at == "tap":
					_act_at(out, c, "do", mark(s.at), say, full and not mine_)
			"fetch":
				for i in c.goods:
					if not c.got.has(i):
						var b := _act_at(out, c, "fetch", mark(GOODS[i][2]), say % GOODS[i][1], full and not mine_, 1.25)
						b["key"] = i
			"give":
				if mine_ and _there(c):
					out.append({"pos": c.pos, "r": 3.4, "c": c, "do": "give", "label": say})
			"clear":
				_act_at(out, c, "clear", mark(str(s.at) if s.has("at") else str(c.dish)), say, full, 1.7)
			"stow":
				if mine_:
					_act_at(out, c, "stow", mark(s.at), say, false)
	return out


func _act_at(out: Array, c: Dictionary, what: String, m: Dictionary, label: String, full: bool, r := 1.3) -> Dictionary:
	if m.is_empty():
		return {}
	var a := {"pos": m.pos, "top": m.top, "r": r, "c": c, "do": what, "label": label}
	if full:
		a["no"] = "Your hands are full"
	out.append(a)
	return a


## What is next to her of that ({} nothing).
func near() -> Dictionary:
	if not busy.is_empty():
		return {"no": busy.text, "do": "", "c": _who(busy.who)}
	var best := {}
	var off := 1.0
	for a in acts():
		var p: Vector3 = a.pos
		var away: float = Vector2(p.x - g.hero.position.x, p.z - g.hero.position.z).length()
		var turned: float = absf(angle_difference(g.heading, atan2(p.x - g.hero.position.x, p.z - g.hero.position.z))) / PI if away > 0.3 else 0.0
		var d: float = away / float(a.r) * (1.0 + 0.25 * turned) + (1.0 if a.has("no") else 0.0) # (what she faces comes first; what can be done before what cannot)
		if (away < 2.7 and away < float(a.r)) and (best.is_empty() or d < off):
			off = d
			best = a
	if str(best.get("do", "")) == "give" and not str(best.c.at).begins_with("seat."): # (standing before another man, it is not handed past him; at the stools they sit elbow to elbow)
		var here: Vector3 = g.hero.position
		var his: float = here.distance_to(best.pos)
		if men.any(func(c): return c.id != best.c.id and _there(c) and c.st in ["new", "on"] and here.distance_to(c.pos) < his * 0.6):
			return {}
	return best


## E.
func act(a: Dictionary) -> void:
	if a.is_empty() or a.has("no"):
		return
	var c: Dictionary = a.c
	var s := _step(c)
	match str(a.do):
		"seat":
			c.st = "in"
			_more(c)
			_send(c, _pick_place(JOBS[place].after))
		"talk":
			c.st = "on"
			c.asked = true
			c.pat = PATIENT_ON
			c.pat_max = PATIENT_ON
			c.low = false
			if c.at.begins_with("seat."):
				c["dish"] = c.at.replace("seat.", "dish.")
			for q in c.steps:
				if q.has("in"):
					c.kitchen = float(q["in"]) * _rng.randf_range(0.85, 1.2)
			c.has = ""
			if c.brings != "":
				if hold.is_empty():
					_carry(c, c.brings)
				else:
					_lay(c, c.brings, mark(c.at).top)
					c.lies = c.at
			var after := str(JOBS[place].after)
			_next(c)
			if after != "" and not c.at.begins_with(after):
				var w := _pick_place(after)
				if w != "":
					_send(c, w)
			if g.sound:
				g.sound._play("paper", 0.8)
		"pick":
			_unlay(c)
			_carry(c, c.brings)
		"put":
			c.station = str(a.key)
			c.left = float(s.secs) * (_rng.randf_range(0.85, 1.2) if s.get("bare", false) else 1.0)
			c.dur = c.left
			if s.get("bare", false):
				c.station = "%s#%s" % [a.key, c.id] # (the cook has several on at once)
			else:
				_free_hands()
				if s.get("runs", false):
					g.rooms.machine(place, c.station, true)
				if g.sound:
					g.sound._play("machine_on" if s.get("runs", false) else "put")
			_next(c)
		"take":
			if g.sound and c.station != "" and place == "laundry":
				g.sound._play("machine_open")
			_unlay(c)
			_carry(c, str(s.gives))
			c.station = ""
			_next(c)
		"do":
			busy = {"who": c.id, "left": float(s.secs), "dur": float(s.secs), "pos": a.pos, "top": a.top, "text": str(s.now) + " …"}
			if g.sound:
				g.sound._play({"till": "scan", "tap": "pour", "fold": "cloth", "soap": "coin"}.get(str(a.get("key", "")).get_slice(".", 0), "cloth"))
		"fetch":
			c.got.append(a.key)
			_carry(c, "goods")
			if c.got.size() >= c.goods.size():
				_next(c)
			_about(c)
		"give":
			var it := str(hold.item)
			_free_hands()
			_more(c)
			_given(c, it)
			if g.sound:
				g.sound.handled(it, true)
			_next(c)
		"clear":
			_unlay(c)
			_carry(c, str(s.gives))
			_next(c)
		"stow":
			var was: String = str(hold.get("item", ""))
			_free_hands()
			if g.sound:
				g.sound.handled(str(was), true)
			if c.kind == "chore":
				c.served = true
			_next(c)


## What she has given him: he eats it where he sits, or it goes with him.
func _given(c: Dictionary, item: String) -> void:
	if c.has("dish"):
		var top: Vector3 = mark(c.dish).top
		if item == "glass":
			c["glass"] = true
			_lay(c, "glass_down", top)
		else:
			_lay(c, item + ("+glass" if c.has("glass") else ""), top)
	else:
		c.has = item


func _more(c: Dictionary) -> void:
	c.pat = minf(c.pat_max, c.pat + PATIENT_MORE)
	c.low = c.pat < c.pat_max * LOW


## Whether E on this customer is refused: what she carries is ready for another man ("" no).
func refused(id: String) -> String:
	if not on or hold.is_empty() or not mine(id) or str(hold.who) == id:
		return ""
	var c := _who(str(hold.who))
	if c.is_empty() or str(_step(c).get("t", "")) != "give":
		return ""
	return "This is %s, not his" % whose(c)


# ---- every step of the game ----
func tick(dt: float) -> void:
	if g.hero_fig:
		g.hero_fig.hold = 0.0 if hold.is_empty() else 1.0
		if _hands and is_instance_valid(_hands):
			_hands.rotation.y = (g.hero_fig as Node3D).rotation.y
	for c in men:
		_tick_man(c, dt)
	if not on:
		if not men.is_empty() and (str(g.zone) != place or men.all(func(c): return c.st == "gone" or not c.man)):
			for c in men:
				_gone(c)
			men = []
		return
	if not hold.is_empty() and _who(str(hold.who)).get("closed", true): # (nobody's any more: never stuck with it)
		_free_hands()
	if not busy.is_empty():
		var away: float = ((busy.pos as Vector3) - g.hero.position).length()
		busy.left = float(busy.left) - dt * rush
		if away > 1.7:
			busy = {} # (she walked off: it is still to be done)
		elif float(busy.left) <= 0.0:
			var c := _who(busy.who)
			busy = {}
			var s := _step(c)
			if s.has("gives"):
				_carry(c, str(s.gives))
			if g.sound:
				g.sound._play("done")
			_next(c)
	# who comes next, and when: never a long while with nothing to do
	if to_come > 0:
		next_in -= dt * (rush if rush > 1.0 else 1.0)
		var here := men.filter(func(c): return c.man and c.st in ["in", "new", "on"]).size()
		if next_in > 4.0 and hold.is_empty() and busy.is_empty() and acts().is_empty() and not men.any(func(c): return c.st == "in" or (not c.closed and c.run and c.left < 9.0)):
			next_in = 4.0
		if next_in <= 0.0 and here < 3:
			_come()
	if JOBS[place].get("chore", false) and _made >= 2 and to_come > 0 and hold.is_empty() and _who("chore").is_empty() and not mark("box").is_empty() and acts().is_empty():
		_chore()
	if auto > 0:
		_auto_t -= dt
		if _auto_t <= 0.0:
			var list := acts().filter(func(a): return not a.has("no"))
			if not list.is_empty() and busy.is_empty():
				var a: Dictionary = list[0]
				g.hero.position = stand(a)
				g.walk_to = null
				var to: Vector3 = (a.get("top", a.pos) as Vector3) - g.hero.position
				g.heading = atan2(to.x, to.z)
				act(a)
				auto -= 1
				_auto_t = 0.5


func _tick_man(c: Dictionary, dt: float) -> void:
	c.cheer = maxf(0.0, c.cheer - dt)
	c.kitchen = maxf(0.0, c.kitchen - dt * rush)
	if c.man and c.st != "gone":
		_walk(c)
		if c.st == "out":
			if c.path.is_empty():
				_gone(c)
		elif c.st == "in" and c.path.is_empty():
			c.st = "new"
	if not on:
		return
	if c.run and c.left > 0.0:
		c.left = float(c.left) - dt * rush
		if c.left <= 0.0:
			var s := _step(c)
			if s.t == "eat":
				_lay(c, "bowl_empty" if place == "ramen" else "plate_empty", mark(c.dish).top)
				_next(c)
			else:
				var k: String = c.station.get_slice("#", 0)
				if c.station.contains("#"): # (it stands ready on the counter)
					var slot := 0
					while men.any(func(o): return o != c and o.lies.begins_with(k + "#") and int(o.get("slot", 0)) == slot): # (the first gap in the row)
						slot += 1
					c["slot"] = slot
					c.lies = k + "#" + str(c.id)
					_lay(c, str(s.gives) + "_down", (mark(k).top as Vector3) + Vector3(-0.36 * (slot % 3), 0, 0))
				else:
					g.rooms.machine(place, k, false)
				if g.sound:
					g.sound._play("done")
	if c.man and not c.closed and not c.served and (c.st == "new" or (c.st == "on" and str(_step(c).get("t", "")) != "eat")):
		if not telling(): # (nobody loses patience while she talks with someone or writes)
			c.pat = float(c.pat) - dt
		if not c.low and c.pat < c.pat_max * LOW:
			c.low = true
			c.long = true
			_about(c)
		if c.pat <= 0.0:
			_lose(c)


## The story is being written, or she is typing, or looks at her people: time to read, not to hurry.
func telling() -> bool:
	return (g.story.waiting and Bridge.is_linked()) or g.story_input.has_focus() or (g.known != null and g.known.is_open()) or (g.dates != null and g.dates.board.is_open())


## All have been and gone.
func over() -> bool:
	return on and to_come <= 0 and men.all(func(c): return c.closed and (c.st == "gone" or not c.man) or c.kind == "chore" and str(hold.get("who", "")) != "chore")


## Where one stands for a step (for tests and pictures; a man: in front of him).
func stand(a: Dictionary) -> Vector3:
	if a.has("top"):
		return a.pos
	_map()
	var c: Dictionary = a.c
	var f: float = float(mark(c.at).get("face", 0.0))
	var at: Vector3 = a.pos
	if c.sit.begins_with("wait."):
		return _at_cell(_cell(at + Vector3(sin(f), 0, cos(f)) * 0.95))
	return _at_cell(_cell(at - Vector3(sin(f), 0, cos(f)) * 1.0))


## Everybody was made anew (her name came, the models changed): the customers are put back where they were.
func rebuild() -> void:
	for c in men:
		if c.man and c.st != "gone":
			_put_man(c)
			if c.sit != "" and c.path.is_empty() and g.people.has(c.id):
				var m := mark(c.sit)
				g.people[c.id]["pose"] = {"h": (m.top as Vector3).y - _floor(), "face": float(m.face)}
		if c.run and c.station != "" and c.left > 0.0:
			g.rooms.machine(place, c.station, true)


# ---- what the story is told ----
## One man of the shift as a matter of fact; "much": 3 all there is to say … 0 only the name.
func _fact(c: Dictionary, much: int, left_him: String) -> String:
	var who: String = c.n
	if much > 0:
		var t: String = c.text
		if much == 1 and t.contains(","):
			t = t.get_slice(",", 0)
		who += " (%s%s)" % [t, "; " + c.before.trim_suffix(".") if much >= 3 and c.before != "" else ""]
	var how := ""
	if c.lost:
		how = ("%s, but waited too long and left without it" % c.told) if c.asked else "waited, was not asked what he wanted, and left again"
	elif c.served:
		how = c.told + (", waited long, " + str(JOBS[place].got) if c.long else " " + str(JOBS[place].got))
	else:
		how = ("%s and was still waiting %s" % [c.told, left_him]) if c.asked else "had not been asked yet what he wanted %s" % left_him
	return "%s %s" % [who, how]


func served_n() -> int:
	return men.filter(func(c): return c.man and c.served).size()


func facts(room: int, left_him: String) -> String:
	var who: Array = men.filter(func(c): return c.man)
	var out := ""
	for much in [3, 2, 1, 0]:
		out = ". ".join(who.map(func(c): return _fact(c, much, left_him)))
		if out.length() <= room:
			break
	return out.left(room)


# ---- the things she carries ----
## A thing in someone's arms or put down. What is not modelled is made of plain shapes.
func _thing(parent: Node3D, item: String, c: Dictionary, tray := true) -> Node3D:
	var n := Node3D.new()
	parent.add_child(n)
	var a: int = AnimeProps.taken.size()
	var b: int = Kit.taken.size()
	var k := Kit.new()
	var tint: Color = c.tint
	var dish := item.trim_suffix("_down").trim_suffix("+glass")
	if tray and dish in ["bowl", "glass", "plate", "bowl_empty", "plate_empty"]:
		k.box(Vector3(0, 0.012, 0), Vector3(0.44, 0.024, 0.32), Color("7a4a2e"))
	var up := 0.024 if tray else 0.0
	match dish:
		"bowl":
			AnimeProps.place(n, "ramen_bowl", Vector3(0, up, 0))
		"bowl_empty":
			k.cyl(Vector3(0, up + 0.05, 0), 0.07, 0.1, Color("f4f1e8"), false, Basis(), 12, 1.6)
			k.cyl(Vector3(0, up + 0.102, 0), 0.09, 0.006, Color("a8623a"), false, Basis(), 12)
		"plate", "plate_empty":
			k.cyl(Vector3(0, up + 0.012, 0), 0.10, 0.024, Color("f6f4ee"), false, Basis(), 14, 1.45)
			if dish == "plate":
				k.cyl(Vector3(-0.03, up + 0.05, 0), 0.085, 0.055, Color("ffd45a"), false, Basis(), 10, 0.6)
				k.box(Vector3(-0.03, up + 0.082, 0), Vector3(0.09, 0.012, 0.03), Color("d8402f"))
				k.box(Vector3(0.09, up + 0.04, 0.02), Vector3(0.04, 0.03, 0.08), Color("5fae4a"))
			else:
				k.box(Vector3(0.02, up + 0.03, 0), Vector3(0.16, 0.008, 0.014), Color("b9bec8"), 0.5)
		"glass":
			_glass(k, Vector3(0, up, 0), c, true)
		"goods", "bag":
			if item == "bag":
				k.box(Vector3(0, 0.15, 0), Vector3(0.3, 0.3, 0.18), Color("f2ead8"))
				k.box(Vector3(0, 0.15, 0.092), Vector3(0.14, 0.1, 0.006), Color("2fbf6a"))
			else: # (a shopping basket with what is in it so far)
				k.box(Vector3(0, 0.015, 0), Vector3(0.42, 0.03, 0.28), Color("23955a"))
				for sx in [-1.0, 1.0]:
					k.box(Vector3(sx * 0.2, 0.1, 0), Vector3(0.02, 0.2, 0.28), Color("2fbf6a"))
					k.box(Vector3(0, 0.1, sx * 0.13), Vector3(0.42, 0.2, 0.02), Color("2fbf6a"))
				for i in c.got.size():
					k.box(Vector3(-0.12 + 0.12 * i, 0.13, 0.02 * (i - 1)), Vector3(0.1, 0.22, 0.12), Color(str(GOODS[c.got[i]][3])), 0.2 * (i - 1))
		_:
			if AnimeProps.place(n, item, Vector3.ZERO, 0.0, Vector3.ONE * (0.75 if item == "card_box" else 1.0), Color.WHITE if item == "card_box" else tint) == null:
				if item == "parcel":
					k.box(Vector3(0, 0.12, 0), Vector3(0.42, 0.24, 0.3), tint)
					k.box(Vector3(0, 0.125, 0), Vector3(0.06, 0.25, 0.31), Color("f4f1e8"))
				else:
					k.box(Vector3(0, 0.11, 0), Vector3(0.5, 0.22, 0.34), Color("e9eef2"))
					k.box(Vector3(0, 0.25, 0), Vector3(0.42, 0.08, 0.26), tint.darkened(0.3) if item == "basket_wet" else tint, 0.2)
	if item.ends_with("+glass"):
		_glass(k, Vector3(0.2, 0, 0.04), c, true)
	if item == "plate_empty" and c.has("glass"):
		_glass(k, Vector3(0.15, up, 0.02), c, false)
	k.commit(n)
	AnimeProps.taken.resize(a) # (it moves about: nobody walks round it)
	Kit.taken.resize(b)
	return n


func _glass(k: Kit, at: Vector3, c: Dictionary, filled: bool) -> void:
	var w: String = c.want
	var col := Color("f2b63a") if "beer" in w else (Color("b5702c") if "tea" in w else Color("3a2016"))
	if not filled:
		col = Color("cfe0ea")
	k.cyl(at + Vector3(0, 0.065, 0), 0.036, 0.13, col, false, Basis(), 10, 1.15)
	if filled:
		k.cyl(at + Vector3(0, 0.14, 0), 0.042, 0.02, Color("fff8ea") if "beer" in w else Color("dff2fa"), false, Basis(), 10)


## (for tests)
func state() -> Dictionary:
	if place == "" or not g.rooms.rooms.has(place):
		return {}
	var org: Vector3 = (g.rooms.rooms[place] as Node3D).position
	var list: Array = []
	for c in men:
		list.append({"id": c.id, "n": c.n, "st": c.st, "kind": c.kind, "step": str(_step(c).get("t", "")), "x": snappedf(c.get("pos", org).x - org.x, 0.01), "z": snappedf(c.get("pos", org).z - org.z, 0.01), "at": c.at,
			"sit": c.sit != "" and c.path.is_empty(), "pat": snappedf(c.pat, 0.1), "low": c.low, "left": ceilf(c.left * 10.0) / 10.0, "run": c.run, "station": c.station, "served": c.served, "lost": c.lost, "closed": c.closed, "want": c.want,
			"about": str(g.folk.get(c.id, {}).get("about", ""))})
	var can: Array = []
	for a in acts():
		var p := stand(a)
		can.append({"x": snappedf(p.x - org.x, 0.01), "z": snappedf(p.z - org.z, 0.01), "do": a.do, "who": a.c.id, "label": a.label, "no": a.has("no")})
	return {"men": list, "acts": can, "hold": hold.duplicate(), "busy": str(busy.get("who", "")), "total": total, "to_come": to_come, "tips": tips, "shut": _shut}
