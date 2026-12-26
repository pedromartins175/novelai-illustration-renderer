class_name Work extends Node
## Work: four places of the street have a short shift every morning but Sunday's, and she takes whichever she likes that day (the yellow ring on the
## floor there). Customers come in one after another, each with an order of his own; an order is a list of steps, and several are on at once. Every
## step is one E, at the man or at a named place of the room. The shift goes to the story in one turn, at its end, as facts. It pays, and to finish
## it teaches her something. (After the 3D game's work.gd and orders.gd; the marks, cards and rings on the screen: board.gd.)
##
## The steps: talk (his order) · seat (show him to a place) · put (into a free machine, or tell the cook: "secs" run) · take (out, when that is
## done; "in": the kitchen has been at it since he ordered) · do (work on it, "secs" on the spot) · fetch (each thing he asked for) · give · eat ·
## leave (he pays and goes) · clear (his dishes) · stow.

const PAY := 6000
const BONUS := 1500
const START := 12000
const PRICES := {"ramen.order": 900, "mart.fridge": 160, "mart.shelves": 400, "arcade.fight": 100, "arcade.crane": 200, "karaoke.room": 1200, "karaoke.drinks": 300, "sento.bath": 500, "sento.milk": 150, "laundry.wash": 400}
const PLACES := {
	"mart": {"as": "at the till and the shelves of Mimasu Mart, the convenience store", "desk": [300, 214], "gives": ["charm", "courage", "empathy"], "word": "a little of everything", "off": ["daichi"]},
	"ramen": {"as": "in the small dining room of Kumo Ramen, taking orders and carrying bowls for Goro Kumo, the cook", "desk": [318, 200], "gives": ["courage"], "word": "courage", "off": []},
	"laundry": {"as": "as the attendant of Awa Coin Laundry", "desk": [128, 150], "gives": ["empathy"], "word": "empathy", "off": []},
	"bar": {"as": "in the dining room of Blue Hour Bar, which serves lunch before it becomes a bar at night", "desk": [350, 172], "gives": ["charm"], "word": "charm", "off": []}}

const WASH := [
	{"t": "put", "at": "washer.", "secs": 20.0, "say": "put %s washing in", "card": "Into a free washer", "runs": true},
	{"t": "take", "gives": "basket_wet", "say": "take %s washing out", "card": "Take it out of the washer", "now": "Washing", "told": "it is in the washing machine"}]
const DRY := [
	{"t": "put", "at": "dryer.", "secs": 15.0, "say": "put %s washing in the dryer", "card": "Into a free dryer (upper row)", "runs": true},
	{"t": "take", "gives": "basket_dry", "say": "take %s washing out", "card": "Take it out of the dryer", "now": "Drying", "told": "it is in the dryer"}]
const FOLD := [{"t": "do", "at": "fold", "secs": 2.0, "gives": "parcel", "say": "fold %s washing", "card": "Fold it on the table", "now": "Folding", "told": "it is ready to be folded"}]
const HAND := [{"t": "give", "say": "give %s washing back", "card": "Give it back to him", "told": "it is ready"}, {"t": "leave"}]
static var JOBS := {
	"laundry": {"at": "cust.", "after": "wait.", "talk": "take %s order", "got": "and got it back", "orders": {
		"fold": {"w": 4, "want": "wash, dry and fold", "told": "brought washing to be washed, dried and folded", "brings": "basket_dirty", "steps": WASH + DRY + FOLD + HAND},
		"dry": {"w": 2, "want": "wash and dry, no folding", "told": "brought washing to be washed and dried", "brings": "basket_dirty", "steps": WASH + DRY + HAND},
		"wet": {"w": 2, "want": "only dry it: it is wet already", "told": "brought wet washing, only to be dried", "brings": "basket_wet", "steps": DRY + HAND},
		"stain": {"w": 2, "want": "wash, dry and fold – %s", "told": "brought washing with %s, to be washed, dried and folded", "brings": "basket_dirty", "extra": "stain",
			"steps": [{"t": "do", "at": "soap", "secs": 1.0, "say": "get stain remover for %s washing", "card": "Stain remover from the yellow machine", "now": "Stain remover", "told": "it has not gone in yet"}] + WASH + DRY + FOLD + HAND}}},
	"mart": {"at": "cust.", "after": "", "talk": "ask what %s needs", "got": "and paid for it", "chore": true, "orders": {
		"goods": {"w": 1, "want": "%s", "told": "asked for %s", "extra": "goods", "steps": [
			{"t": "fetch", "say": "take %s", "card": "Fetch what he wants", "told": "she is fetching it"},
			{"t": "do", "at": "till", "secs": 1.6, "gives": "bag", "say": "ring up %s things", "card": "Ring it up at the till", "now": "Ringing it up", "told": "it is to be rung up"},
			{"t": "give", "say": "hand %s bag over", "card": "Hand him the bag", "told": "it is paid for"}, {"t": "leave"}]}}},
	"ramen": {"at": "seat.", "after": "", "talk": "take %s order", "got": "and ate it", "orders": {
		"bowl": {"w": 1, "want": "%s", "told": "ordered %s", "extra": "bowl", "steps": [
			{"t": "put", "at": "pass", "secs": 18.0, "say": "give Goro %s order", "card": "Tell Goro, at the end of the counter", "told": "the cook has not been told yet", "bare": true},
			{"t": "take", "gives": "bowl", "say": "take %s bowl", "card": "Fetch his bowl at the end of the counter", "now": "Goro is cooking", "told": "the cook is making it"},
			{"t": "give", "say": "bring %s bowl", "card": "Bring him his bowl", "told": "it is ready"},
			{"t": "eat", "secs": 16.0, "now": "Eating", "told": "he is eating it"}, {"t": "leave"},
			{"t": "clear", "gives": "bowl_empty", "say": "clear %s bowl away", "card": "Clear his bowl away"},
			{"t": "stow", "at": "sink", "say": "put the bowl in the sink", "card": "The bowl into the sink, behind the counter"}]}}},
	"bar": {"at": "queue.", "after": "seat.", "talk": "take %s order", "got": "and had it", "orders": {
		"lunch": {"w": 1, "want": "%s", "told": "ordered %s for lunch", "extra": "lunch", "steps": [
			{"t": "do", "at": "tap", "secs": 1.6, "gives": "glass", "say": "pour %s drink", "card": "Pour his drink at the end of the counter", "now": "Pouring", "told": "his drink is being poured"},
			{"t": "give", "say": "bring %s drink", "card": "Bring him his drink", "told": "his drink is on its way"},
			{"t": "take", "at": "hatch", "in": 20.0, "gives": "plate", "say": "take %s plate", "card": "Fetch his plate behind the counter", "now": "In the kitchen", "told": "he has his drink; the kitchen is making the food"},
			{"t": "give", "say": "bring %s lunch", "card": "Bring him his lunch", "told": "his food is ready"},
			{"t": "eat", "secs": 16.0, "now": "Eating", "told": "he is eating"}, {"t": "leave"},
			{"t": "clear", "gives": "plate_empty", "say": "clear %s place", "card": "Clear his place"},
			{"t": "stow", "at": "sink", "say": "put the dishes away", "card": "The dishes behind the counter"}]}}}}
const CHORE := {"want": "shelve it", "steps": [
	{"t": "clear", "at": "box", "gives": "card_box", "say": "pick the delivery up", "card": "Pick up the box by the door"},
	{"t": "stow", "at": "stock", "say": "shelve the delivery", "card": "Onto the front shelf"}]}
const GOODS := [["a cold tea", "the cold tea", "tea"], ["a canned coffee", "the canned coffee", "coffee"], ["a lunch box", "the lunch box", "lunch"], ["fried chicken", "the fried chicken", "hot"], ["a magazine", "the magazine", "mags"],
	["cup noodles", "the cup noodles", "noodles"], ["a bag of chips", "the bag of chips", "chips"], ["sweet bread", "the sweet bread", "bread"], ["toothpaste", "the toothpaste", "home"]]
const BOWLS := ["shoyu ramen", "miso ramen", "shio ramen", "tonkotsu ramen"]
const WITH := ["", "", " with an extra egg", " with extra noodles", " with no spring onion", " with double pork"]
const DRINKS := ["a beer", "an iced tea", "a cola", "a coffee"]
const DISHES := ["curry rice", "omelette rice", "a pork cutlet", "grilled mackerel", "spaghetti"]
const STAINS := ["a coffee stain on a shirt", "a wine stain on a shirt", "soy sauce on a white shirt", "paint on a pair of trousers"]
const TINTS := ["ff8f7b", "6fc0ff", "8ee68a", "d2a8ff"]
const PATIENT := 120.0
const PATIENT_ON := 180.0
const PATIENT_MORE := 45.0
const LOW := 0.3
const PACE := 52.0
const CELL := 4.0
# the places of the rooms: [where she stands, where it is seen (its mark)] – and for a customer: [where he is, the way he looks, "sit" and what he is drawn behind]
const MARKS := {
	"laundry": {"washer.0": [158, 128, 158, 78], "washer.1": [188, 128, 188, 78], "washer.2": [218, 128, 218, 78], "dryer.0": [250, 128, 250, 30], "dryer.1": [280, 128, 280, 30], "dryer.2": [310, 128, 310, 30],
		"fold": [214, 194, 214, 158], "soap": [111, 128, 111, 74]},
	"mart": {"till": [334, 187, 338, 186], "tea": [118, 112, 118, 36], "coffee": [190, 112, 190, 36], "lunch": [300, 112, 300, 36], "hot": [372, 187, 378, 186], "mags": [71, 190, 54, 142], "noodles": [112, 174, 112, 116], "chips": [158, 174, 158, 116],
		"bread": [220, 174, 220, 116], "home": [266, 174, 266, 116], "box": [266, 208, 266, 188], "stock": [124, 229, 124, 170]},
	"ramen": {"pass": [327, 156, 304, 130], "sink": [288, 122, 280, 82]},
	"bar": {"tap": [349, 147, 326, 120], "hatch": [318, 117, 300, 78], "sink": [264, 117, 258, 78]}}
const STANDS := {
	"laundry": {"cust.0": [330, 196, "left"], "cust.1": [352, 214, "left"], "cust.2": [300, 216, "up"], "wait.0": [238, 225, "down", 227], "wait.1": [260, 225, "down", 227], "wait.2": [128, 199, "down", 201], "wait.3": [106, 199, "down", 201]},
	"mart": {"cust.0": [340, 213, "up"], "cust.1": [374, 213, "up"], "cust.2": [408, 213, "up"]},
	"ramen": {"seat.0": [125, 173, "up", 179], "seat.1": [159, 173, "up", 179], "seat.2": [201, 173, "up", 179], "seat.3": [235, 173, "up", 179], "seat.4": [277, 173, "up", 179]},
	"bar": {"queue.0": [276, 214, "up"], "queue.1": [302, 214, "up"], "queue.2": [328, 214, "up"], "seat.0": [131, 163, "up", 169], "seat.1": [167, 163, "up", 169], "seat.2": [203, 163, "up", 169], "seat.3": [239, 163, "up", 169], "seat.4": [275, 163, "up", 169]}}
const DISH_Y := {"ramen": 146.0, "bar": 137.0}
const GUESTS := {
	"guest1": ["Kenji Ota", "a delivery driver in his forties in an orange shirt"], "guest2": ["Haruo Sugita", "a bald bookkeeper in his fifties with glasses and a brown suit"], "guest3": ["Paulo Reis", "a market gardener in his fifties with a moustache and a green jacket"],
	"guest4": ["Einar Lund", "a carpenter in his forties with a reddish beard"], "guest5": ["Masato Doi", "a plumber in his fifties with a yellow headband"], "guest6": ["Samuel Obi", "a bus driver in his fifties, bald, with a grey goatee"],
	"guest7": ["Shiro Tanba", "a retired teacher with a grey moustache and a blue suit"], "guest8": ["Ruben Falk", "a house painter in his fifties with long grey hair"]}
const REGULARS := ["jun", "hugo", "tomas", "riku"]      # those of the street who may come in as well

var g: Node
var money := START
var worked_day := 0
var shifts := 0
var been := {}
var seen := {}                 # guest → how many times she has served him
var last_job := ""
var place := ""                # the shift that is on
var on := false
var men: Array = []
var total := 0
var to_come := 0
var next_in := 0.0
var hold := {}                 # what she carries: {who, item}
var busy := {}                 # the work she is doing on the spot
var tips := 0
var out := []                  # regulars who are in as customers: not at their usual places meanwhile
var last := {}                 # (tests; and the card)
var card: Array = []           # the lines of the card after a shift
var card_t := 0.0
var rush := 1.0                # (tests)
var want: Array = []           # (tests: the kinds of the next orders)
var _pic: Sprite2D
var _grid: AStarGrid2D
var _grid_for := ""
var _made := 0
var _out_until := 0.0
var _pushed := -9.0
var _t := 0.0
var _rng := RandomNumberGenerator.new()
static var _atlas := {}


func _ready() -> void:
	_rng.randomize()


static func yen(n: int) -> String:
	var s := str(absi(n))
	var o := ""
	while s.length() > 3:
		o = "," + s.right(3) + o
		s = s.left(s.length() - 3)
	return ("-" if n < 0 else "") + "¥" + s + o


static func join(parts: Array) -> String:
	if parts.size() <= 1:
		return "" if parts.is_empty() else str(parts[0])
	return ", ".join(parts.slice(0, parts.size() - 1)) + " and " + str(parts[parts.size() - 1])


# ---- the day's shift
func open_today() -> bool:
	return not on and g.morning and not g.night_on and worked_day != g.day and g.day % 7 != 0


## The ring on the floor where a shift is begun: {} there is none.
func desk() -> Dictionary:
	if not PLACES.has(g.here.id) or not open_today():
		return {}
	var q: Array = PLACES[g.here.id].desk
	return {"pos": Vector2(q[0], q[1]), "word": PLACES[g.here.id].word}


func at_desk() -> bool:
	var d := desk()
	return not d.is_empty() and Vector2(g.hero.x - d.pos.x, g.hero.y - d.pos.y).length() < 17.0


func begin(at: String) -> void:
	place = at
	on = true
	men = []
	hold = {}
	busy = {}
	tips = 0
	_made = 0
	total = _rng.randi_range(5, 6)
	to_come = total
	next_in = 1.5
	_grid_for = ""
	card_t = 0.0
	g._people()
	_machines(true)
	g.ui.tell("Your shift at %s. Talk to whoever comes in: he tells you what he needs." % Rooms.ALL[place].n, 6.0)


## She is on her way out with the shift on. True: not yet.
func stay() -> bool:
	if not on or g.here.id != place:
		return false
	var now := Story.now()
	var again := now - _pushed > 0.3 # (she let go in between, and means it)
	_pushed = now
	if again and now < _out_until:
		return false
	if now > _out_until:
		_out_until = now + 6.0
		g.ui.tell("There are customers still. Walk out once more: your shift is over then.", 5.0)
	return true


func _end(whole: bool, how_left := "") -> void:
	var n: int = served_n()
	var came: int = total - to_come
	var lost: int = men.filter(func(c): return c.lost).size()
	var all_done := n == total
	var pay: int = (PAY + BONUS) if all_done else int(round(PAY * n / float(total) / 100.0)) * 100
	pay += tips
	var much := 2.0 if all_done else (1.0 if n * 2 >= total and whole else 0.0)
	var q: Dictionary = PLACES[place]
	var hers := ("She has no fixed job: each morning she may work at another place of the street. This was her first shift here. " if int(been.get(place, 0)) == 0 else "" if last_job == place
		else "She has worked here before; her last shift was at %s. " % Rooms.ALL[last_job].n)
	been[place] = int(been.get(place, 0)) + 1
	last_job = place
	money += pay
	worked_day = g.day
	shifts += 1
	for c in men:
		if c.served and c.man:
			seen[c.who] = int(seen.get(c.who, 0)) + 1
	var parts: Array = []
	if n > 0:
		parts.append("served %s" % ("all %d customers" % n if all_done and n > 1 else "%d of %d customers" % [n, came]))
	if lost > 0:
		parts.append("%d left without what %s wanted" % [lost, "he" if lost == 1 else "they"])
	var did := (", ".join(parts)) if not parts.is_empty() else ("served nobody" if came > 0 else "left before the first customer came")
	var how := "" if whole else "She left before the work was done%s. " % how_left
	var pays := "%s She is paid %s%s and has %s now. What was said and whether anything out of the ordinary happened is for the story to say." % ["." if came > 0 else "", yen(pay), (" (tips %s)" % yen(tips)) if tips > 0 else "", yen(money)]
	var event := "work a morning shift %s: %s%s" % [q["as"], "she " if n > 0 or came == 0 or lost == 0 else "", did]
	var about := (hers + how + facts(820 - hers.length() - how.length() - pays.length(), "when she walked out" if not whole else "at the end") + pays).strip_edges()
	last = {"served": n, "total": total, "lost": lost, "pay": pay, "event": event, "about": about, "place": place, "learned": much}
	g.queue_turn("Work a morning shift at %s." % Rooms.ALL[place].n, event, about)
	card = [["Shift over", "+" + yen(pay) + ("   (tips %s)" % yen(tips) if tips > 0 else "")]]
	for t in q.gives:
		var was: int = g.traits.step(t)
		if much > 0.0 and g.traits.grow(t, much / q.gives.size() * (1.0 if q.gives.size() == 1 else 1.2), g.day):
			card.append([t.capitalize(), ("now: " + g.traits.word(t)) if g.traits.step(t) > was else "a little more" if q.gives.size() > 1 or not all_done else "a good deal more"])
	card_t = 8.0
	on = false
	hold = {}
	busy = {}
	_show_hold()
	for c in men:
		_let_go(c)
		if c.man and c.st != "gone":
			_go_out(c)
	_machines(false)
	g.sound.play("register", -8.0)
	g.morning = false
	g._hour()
	g._people()
	g.keep()


## She lost the place (another story was opened, she starts again): nothing is told.
func drop() -> void:
	on = false
	hold = {}
	busy = {}
	for c in men:
		_let_go(c)
		_gone(c)
	men = []
	_show_hold()
	if place != "":
		_machines(false)


func served_n() -> int:
	return men.filter(func(c): return c.man and c.served).size()


# ---- the places of the room
func _mark(key: String) -> Dictionary:
	var q: Array = MARKS[place].get(key, [])
	return {} if q.is_empty() else {"pos": Vector2(q[0], q[1]), "top": Vector2(q[2], q[3])}


func _keys(at: String) -> Array:
	return MARKS[place].keys().filter(func(k): return k.begins_with(at)) if at.ends_with(".") else [at]


func _stand(key: String) -> Vector2:
	return Vector2(STANDS[place][key][0], STANDS[place][key][1])


func _pick(at: String) -> String:
	var ks: Array = STANDS[place].keys().filter(func(k): return k.begins_with(at) and not men.any(func(c): return c.man and (c.at == k or c.dish == k)))
	return "" if ks.is_empty() else ks[_rng.randi() % ks.size()]


## The machines of the laundry: dark when a shift begins, lit when they run.
func _machines(start: bool) -> void:
	if place != "laundry":
		return
	for i in 6:
		_machine("washer.%d" % i if i < 3 else "dryer.%d" % (i - 3), false)
		var p: Place = g.places.laundry
		if start:
			p.swap("washer", 144 + i * 30, "washer")
			p.swap("dryer", 146 + i * 30, "dryer")
		else: # (somebody else's washing)
			p.swap("washer", 144 + i * 30, "washer1" if i in [0, 3, 4] else "washer")
			p.swap("dryer", 146 + i * 30, "dryer1" if i in [1, 4] else "dryer")


func _machine(key: String, runs: bool) -> void:
	if place != "laundry" or not "." in key:
		return
	var i := int(key.get_slice(".", 1))
	if key.begins_with("washer"):
		g.places.laundry.swap("washer", 144 + i * 30, "washer1" if runs else "washer")
	else:
		g.places.laundry.swap("dryer", 146 + (i + 3) * 30, "dryer1" if runs else "dryer")


## The way there round the furniture.
func way(from: Vector2, to: Vector2) -> Array:
	var c: City = g.places[place].city
	if _grid_for != place:
		_grid_for = place
		_grid = AStarGrid2D.new()
		_grid.region = Rect2i(0, 0, int(c.w / CELL), int(c.h / CELL))
		_grid.cell_size = Vector2.ONE * CELL
		_grid.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_ONLY_IF_NO_OBSTACLES
		_grid.update()
		for x in _grid.region.size.x:
			for y in _grid.region.size.y:
				var p := Vector2(x, y) * CELL
				_grid.set_point_solid(Vector2i(x, y), not c.bounds.has_point(p) or c.wall(p.x, p.y, 0.0, 0.5, 28.0, 5.0, 3.0) != null)
	var ids := _grid.get_id_path(_cell(from), _cell(to), true)
	var o: Array = []
	for i in ids:
		o.append(Vector2(i) * CELL)
	o.append(to)
	return o


func _cell(p: Vector2) -> Vector2i:
	var c := Vector2i((p / CELL).round())
	if not _grid.is_point_solid(c):
		return c
	var best := c
	var off := 1e9
	for i in range(-7, 8):
		for j in range(-7, 8):
			var q := c + Vector2i(i, j)
			if _grid.is_in_boundsv(q) and not _grid.is_point_solid(q) and Vector2(i, j * 0.7).length() < off:
				off = Vector2(i, j * 0.7).length()
				best = q
	return best


# ---- the men
func _come() -> void:
	var at := _pick(JOBS[place].at)
	if at == "":
		next_in = 3.0
		return
	var were: Array = men.map(func(c): return c.who)
	var pool: Array = GUESTS.keys().filter(func(k): return not were.has(k))
	var regs: Array = REGULARS.filter(func(k): return not were.has(k) and g.rescue.who_is_out() != k and (g.men[k].place == null or g.men[k].place == g.street))
	var who: String = regs[_rng.randi() % regs.size()] if not regs.is_empty() and _rng.randf() < 0.3 else pool[_rng.randi() % pool.size()]
	var reg := Man.WHO.has(who)
	if reg:
		out.append(who)
		g.men[who].away()
	var d: Array = g.places[place].city.d.way_out
	var c := {"id": "c%d" % _made, "man": true, "who": who, "n": Man.WHO[who].n if reg else GUESTS[who][0], "text": Man.WHO[who].is if reg else GUESTS[who][1], "st": "in", "at": at, "pos": Vector2(d[0], d[1] - 6), "view": "up", "steps_": 0.0, "path": [],
		"station": "", "lies": Vector2.INF, "thing": null, "has": "", "got": [], "goods": [], "i": -1, "left": 0.0, "dur": 1.0, "run": false, "kitchen": 0.0, "pat": PATIENT, "pat_max": PATIENT, "low": false, "long": false, "served": false, "lost": false,
		"closed": false, "asked": false, "dish": "", "glass": false, "cheer": 0.0}
	c["first"] = Man.WHO[who].short if reg else str(c.n).get_slice(" ", 0)
	c["tint"] = _tint()
	_made += 1
	_order(c)
	c.has = c.brings
	men.append(c)
	to_come -= 1
	next_in = _rng.randf_range(8.0, 15.0) if place == "mart" else _rng.randf_range(11.0, 22.0)
	_body(c)
	_send(c, at)
	g.sound.play("bell", -14.0)


func _tint() -> Color:
	for i in TINTS.size():
		var t := Color(TINTS[(_made + i) % TINTS.size()])
		if not men.any(func(o): return not o.closed and o.tint == t):
			return t
	return Color(TINTS[_made % TINTS.size()])


func _order(c: Dictionary) -> void:
	var list: Dictionary = JOBS[place].orders
	var kind := ""
	if not want.is_empty() and list.has(want[0]):
		kind = want.pop_front()
	else:
		var bag: Array = []
		for k in list:
			for i in int(list[k].w):
				bag.append(k)
		kind = bag[_rng.randi() % bag.size()]
	var q: Dictionary = list[kind]
	var extra := ""
	match q.get("extra", ""):
		"stain":
			extra = STAINS[_rng.randi() % STAINS.size()]
		"goods":
			var ids: Array = range(GOODS.size())
			ids.shuffle()
			c.goods = ids.slice(0, _rng.randi_range(1, 3))
			extra = join(c.goods.map(func(i): return GOODS[i][0]))
		"bowl":
			extra = str(BOWLS[_rng.randi() % BOWLS.size()]) + str(WITH[_rng.randi() % WITH.size()])
		"lunch":
			extra = "%s and %s" % [DISHES[_rng.randi() % DISHES.size()], DRINKS[_rng.randi() % DRINKS.size()]]
	c["kind"] = kind
	c["want"] = (q.want % extra) if "%s" in q.want else q.want
	c["told"] = (q.told % extra) if "%s" in q.told else q.told
	c["brings"] = q.get("brings", "")
	c["steps"] = q.steps


func _chore() -> void:
	var c := {"id": "chore", "man": false, "who": "", "n": "Delivery", "first": "", "text": "", "tint": Color("ffcf4a"), "st": "on", "at": "", "dish": "", "path": [], "pos": Vector2.ZERO, "station": "", "lies": Vector2.INF, "thing": null, "has": "", "got": [], "goods": [],
		"i": 0, "left": 0.0, "dur": 1.0, "run": false, "kitchen": 0.0, "pat": 1.0, "pat_max": 1.0, "low": false, "long": false, "served": false, "lost": false, "closed": false, "asked": true, "glass": false, "cheer": 0.0, "kind": "chore", "want": CHORE.want, "told": "", "brings": "", "steps": CHORE.steps}
	men.append(c)
	_lay(c, "card_box", Vector2(266, 200), 199.0)


func _body(c: Dictionary) -> void:
	var n := Node2D.new()
	var sh := Place.shade()
	n.add_child(sh)
	var pic := Place.person(c.who)
	var p: Place = g.places[place]
	pic.material = p.mats.men
	n.add_child(pic)
	var has := _sprite("goods")
	n.add_child(has)
	p.stage.add_child(n)
	c["node"] = n
	c["pic"] = pic
	c["hands"] = has
	c["shade"] = sh


static func _sprite(item: String) -> Sprite2D:
	if _atlas.is_empty():
		_atlas = JSON.parse_string(FileAccess.get_file_as_string("res://data/items.json"))
	var s := Sprite2D.new()
	s.texture = preload("res://data/items.png")
	s.region_enabled = true
	s.centered = false
	_is(s, item)
	return s


static func _is(s: Sprite2D, item: String) -> void:
	var a: Array = _atlas[item]
	s.region_rect = Rect2(a[0], a[1], a[2], a[3])
	s.offset = Vector2(-a[2] / 2.0, -a[3])


func _send(c: Dictionary, key: String) -> void:
	c.at = key
	c.path = way(c.pos, _stand(key))


func _go_out(c: Dictionary) -> void:
	c.st = "out"
	c.at = ""
	var d: Array = g.places[place].city.d.way_out
	c.path = way(c.pos, Vector2(d[0], d[1] - 5))


func _gone(c: Dictionary) -> void:
	if not c.man or c.st == "gone":
		return
	c.st = "gone"
	if is_instance_valid(c.get("node")):
		c.node.queue_free()
	c.erase("node")
	if out.has(c.who):
		out.erase(c.who)
		g._people()


func there(c: Dictionary) -> bool:
	return c.man and c.path.is_empty() and c.st != "gone"


func _walk(c: Dictionary, dt: float) -> void:
	var going: bool = not c.path.is_empty()
	var left := PACE * dt * (minf(rush, 6.0))
	while left > 0.0 and not c.path.is_empty():
		var d: Vector2 = c.path[0] - c.pos
		if d.length() > 0.5:
			c.view = ("right" if d.x > 0.0 else "left") if absf(d.x) > absf(d.y) * 1.1 else ("down" if d.y > 0.0 else "up")
		if d.length() <= left:
			c.pos = c.path.pop_front()
			left -= d.length()
		else:
			c.pos += d.normalized() * left
			c.steps_ += left
			left = 0.0
	var q: Array = STANDS[place].get(c.at, [])
	var sits: bool = not going and q.size() > 3
	if not going and not q.is_empty():
		c.view = q[2]
	if not c.has("node"):
		return
	var n: Node2D = c.node
	n.position = Vector2(c.pos.x, q[3] if sits else c.pos.y)
	var up: float = c.pos.y - n.position.y
	c.pic.position = Vector2(0, up)
	c.shade.visible = not sits
	Place.pose(c.pic, c.view, "sit" if sits else "walk" if going else "idle", int(c.steps_ / 8.0) % 6 if going else (1 if fmod(_t + c.pos.x, 2.1) > 1.3 else 0))
	c.hands.visible = c.has != "" and not sits
	if c.has != "":
		_is(c.hands, c.has)
		c.hands.position = {"up": Vector2(0, -17), "down": Vector2(0, -9), "left": Vector2(-7, -10), "right": Vector2(7, -10)}[c.view]
		c.hands.show_behind_parent = false
		n.move_child(c.hands, 0 if c.view == "up" else n.get_child_count() - 1)


# ---- the steps
func step(c: Dictionary) -> Dictionary:
	return {} if c.i < 0 or c.i >= c.steps.size() else c.steps[c.i]


func _next(c: Dictionary) -> void:
	c.i += 1
	c.run = false
	if c.i >= c.steps.size():
		c.closed = true
		return
	var s := step(c)
	match s.t:
		"take":
			c.run = true
			if s.has("in"):
				c.station = s.at + "#" + c.id
				c.left = maxf(0.01, c.kitchen)
				c.dur = s["in"]
		"eat":
			c.run = true
			c.left = s.secs * _rng.randf_range(0.8, 1.25)
			c.dur = c.left
		"leave":
			c.served = true
			c.cheer = 2.0
			if c.pat > c.pat_max * 0.75:
				tips += 100
			g.sound.play("register", -9.0)
			_go_out(c)
			_next(c)


func _lose(c: Dictionary) -> void:
	c.lost = true
	c.closed = true
	_let_go(c)
	c.has = c.brings
	g.ui.tell("%s has left." % c.n, 3.0)
	_go_out(c)


func _let_go(c: Dictionary) -> void:
	if hold.get("who", "") == c.id:
		hold = {}
		_show_hold()
	if busy.get("who", "") == c.id:
		busy = {}
	if c.station != "":
		_machine(c.station.get_slice("#", 0), false)
	c.station = ""
	c.run = false
	_unlay(c)


func _unlay(c: Dictionary) -> void:
	if c.thing != null and is_instance_valid(c.thing):
		c.thing.queue_free()
	c.thing = null
	c.lies = Vector2.INF


## A thing of his put down: seen at `at`, in the order of `y`.
func _lay(c: Dictionary, item: String, at: Vector2, y: float) -> void:
	_unlay(c)
	var n := Node2D.new()
	n.position = Vector2(at.x, y)
	var s := _sprite(item)
	s.position = Vector2(0, at.y - y)
	s.material = g.places[place].mats.men
	n.add_child(s)
	if c.glass and item.begins_with("plate"):
		var gl := _sprite("glass")
		gl.position = Vector2(13, at.y - y)
		n.add_child(gl)
	g.places[place].stage.add_child(n)
	c.thing = n
	c.lies = at


func _carry(c: Dictionary, item: String) -> void:
	hold = {"who": c.id, "item": item}
	_show_hold()
	g.sound.play("put" if not item.begins_with("basket") else "cloth", -12.0)


func _show_hold() -> void:
	if _pic == null:
		_pic = _sprite("goods")
		g.her.add_child(_pic)
	_pic.visible = not hold.is_empty()
	if not hold.is_empty():
		_is(_pic, hold.item)


func who(id: String) -> Dictionary:
	for c in men:
		if c.id == id:
			return c
	return {}


static func whose(c: Dictionary) -> String:
	return c.first + ("'" if c.first.ends_with("s") else "'s")


## All that E could do for the orders just now: {pos, top, r, c, do, key, label} – or, with "no", why it cannot be done yet.
func acts() -> Array:
	var o: Array = []
	if not on or g.here.id != place or not busy.is_empty():
		return o
	var full := not hold.is_empty()
	for c in men:
		if c.closed:
			continue
		if c.st == "new":
			if there(c):
				var seat: bool = c.at.begins_with("queue.")
				if not seat or _pick("seat.") != "":
					var say: String = JOBS[place].talk
					o.append({"pos": c.pos, "top": c.pos - Vector2(0, 42), "r": 36.0, "c": c, "do": "seat" if seat else "talk", "label": ("show %s to a place" % c.first) if seat else say % (whose(c) if "order" in say else c.first)})
			continue
		if c.st == "in" or c.i < 0:
			continue
		var s := step(c)
		var mine: bool = hold.get("who", "") == c.id
		var say: String = s.get("say", "")
		if "%s" in say and s.t != "fetch":
			say = say % whose(c)
		if c.brings != "" and c.lies != Vector2.INF and c.i == 0 and not mine: # (his basket stands on the floor: her hands were full)
			_act(o, c, "pick", {"pos": c.lies + Vector2(0, 4), "top": c.lies - Vector2(0, 16)}, "take %s basket" % whose(c), full, 24.0)
			continue
		match s.t:
			"put":
				if mine or s.get("bare", false):
					for k in _keys(s.at):
						if s.get("bare", false) or not men.any(func(q): return q.station == k):
							var a := _act(o, c, "put", _mark(k), say, false)
							a["key"] = k
			"take":
				if c.left <= 0.0:
					var m := _mark(c.station.get_slice("#", 0))
					if c.station.contains("#") and c.lies != Vector2.INF:
						m.top = c.lies - Vector2(0, 14)
					_act(o, c, "take", m, say, full)
			"do":
				if mine or c.brings == "" and s.at == "tap":
					_act(o, c, "do", _mark(s.at), say, full and not mine)
			"fetch":
				for i in c.goods:
					if not c.got.has(i):
						var b := _act(o, c, "fetch", _mark(GOODS[i][2]), say % GOODS[i][1], full and not mine)
						b["key"] = i
			"give":
				if mine and there(c):
					o.append({"pos": c.pos, "top": c.pos - Vector2(0, 42), "r": 38.0, "c": c, "do": "give", "label": say})
			"clear":
				_act(o, c, "clear", _mark(s.at) if s.has("at") else {"pos": _stand(c.dish) + Vector2(0, 10), "top": c.lies - Vector2(0, 14)}, say, full, 24.0)
			"stow":
				if mine:
					_act(o, c, "stow", _mark(s.at), say, false)
	return o


func _act(o: Array, c: Dictionary, what: String, m: Dictionary, label: String, full: bool, r := 21.0) -> Dictionary:
	var a := {"pos": m.pos, "top": m.top, "r": r, "c": c, "do": what, "label": label}
	if full:
		a["no"] = "Your hands are full"
	o.append(a)
	return a


func near() -> Dictionary:
	if not busy.is_empty():
		return {"no": busy.text}
	var best := {}
	var off := 9.0
	for a in acts():
		var d: Vector2 = a.pos - Vector2(g.hero.x, g.hero.y)
		if d.length() < a.r:
			var f: Vector2 = {"right": Vector2.RIGHT, "left": Vector2.LEFT, "up": Vector2.UP, "down": Vector2.DOWN}[g.hero.face]
			var k: float = d.length() / a.r + (1.0 if a.has("no") else 0.0) - (0.2 * f.dot(d.normalized()) if d.length() > 6.0 else 0.0)
			if k < off:
				off = k
				best = a
	return best


## E.
func act(a: Dictionary) -> void:
	if a.is_empty() or a.has("no"):
		return
	var c: Dictionary = a.c
	var s := step(c)
	match a.do:
		"seat":
			c.st = "in"
			_more(c)
			_send(c, _pick("seat."))
			g.sound.play("paper", -14.0)
		"talk":
			c.st = "on"
			c.asked = true
			c.pat = PATIENT_ON
			c.pat_max = PATIENT_ON
			c.low = false
			if c.at.begins_with("seat."):
				c.dish = c.at
			for q in c.steps:
				if q.has("in"):
					c.kitchen = q["in"] * _rng.randf_range(0.85, 1.2)
			c.has = ""
			if c.brings != "":
				if hold.is_empty():
					_carry(c, c.brings)
				else:
					_lay(c, c.brings, c.pos + Vector2(-14, 2), c.pos.y + 2.0)
			_next(c)
			var after: String = JOBS[place].after
			if after != "" and not c.at.begins_with(after):
				var w := _pick(after)
				if w != "":
					_send(c, w)
			g.sound.play("paper", -10.0)
		"pick":
			_unlay(c)
			_carry(c, c.brings)
		"put":
			c.left = s.secs * (_rng.randf_range(0.85, 1.2) if s.get("bare", false) else 1.0)
			c.dur = c.left
			if s.get("bare", false):
				c.station = "%s#%s" % [a.key, c.id]
				g.sound.play("paper", -10.0)
			else:
				c.station = a.key
				hold = {}
				_show_hold()
				_machine(c.station, true)
				g.sound.play("machine_on", -10.0)
			_next(c)
		"take":
			if c.station != "":
				_machine(c.station.get_slice("#", 0), false)
			_unlay(c)
			_carry(c, s.gives)
			c.station = ""
			_next(c)
		"do":
			busy = {"who": c.id, "left": s.secs, "dur": s.secs, "pos": Vector2(g.hero.x, g.hero.y), "top": a.top, "text": s.now + " …"}
			g.sound.play({"till": "register", "tap": "pour", "fold": "cloth", "soap": "coin"}.get(s.at, "cloth"), -10.0)
		"fetch":
			c.got.append(a.key)
			_carry(c, "goods")
			if c.got.size() >= c.goods.size():
				_next(c)
		"give":
			var it: String = hold.item
			hold = {}
			_show_hold()
			_more(c)
			if c.dish != "":
				var at := Vector2(_stand(c.dish).x, DISH_Y[place])
				if it == "glass":
					c.glass = true
					_lay(c, "glass", at + Vector2(12, 0), 160.0 if place == "ramen" else 153.0)
				else:
					_lay(c, it, at, 163.0 if place == "ramen" else 153.0)
			else:
				c.has = it
			g.sound.play("dish" if c.dish != "" else "cloth", -10.0)
			_next(c)
		"clear":
			c.dish = ""
			_unlay(c)
			_carry(c, s.gives)
			_next(c)
		"stow":
			hold = {}
			_show_hold()
			g.sound.play("dish" if c.man else "put", -9.0)
			c.served = true
			_next(c)


func _more(c: Dictionary) -> void:
	c.pat = minf(c.pat_max, c.pat + PATIENT_MORE)
	c.low = c.pat < c.pat_max * LOW


## The story is being written, or she reads or types: time to read, not to hurry.
func telling() -> bool:
	return g.ui.box.visible or g.ui.typing() or g.story.waiting


func tick(dt: float) -> void:
	_t += dt
	card_t = maxf(0.0, card_t - dt)
	if place == "":
		return
	if _pic and _pic.visible:
		var f: String = g.hero.face
		_pic.position = g.her_pic.position + {"up": Vector2(0, -17), "down": Vector2(0, -8), "left": Vector2(-7, -10), "right": Vector2(7, -10)}[f]
		_pic.material = g.here.mats.her
		g.her.move_child(_pic, 1 if f == "up" else g.her.get_child_count() - 1)
	for c in men:
		_tick_man(c, dt)
	if not on:
		if not men.is_empty() and (g.here.id != place or men.all(func(c): return c.st == "gone" or not c.man)):
			for c in men:
				_gone(c)
			men = []
		return
	if g.here.id != place:
		_end(false, ", walking out")
		return
	if not busy.is_empty():
		busy.left -= dt * rush
		if (busy.pos - Vector2(g.hero.x, g.hero.y)).length() > 8.0:
			busy = {} # (she walked off: it is still to be done)
		elif busy.left <= 0.0:
			var c := who(busy.who)
			busy = {}
			var s := step(c)
			if s.has("gives"):
				_carry(c, s.gives)
			_next(c)
	if to_come > 0:
		next_in -= dt * maxf(1.0, rush)
		if next_in > 4.0 and hold.is_empty() and busy.is_empty() and acts().is_empty() and not men.any(func(c): return c.st == "in" or (not c.closed and c.run and c.left < 9.0)):
			next_in = 4.0
		if next_in <= 0.0 and men.filter(func(c): return c.man and c.st in ["in", "new", "on"]).size() < 3:
			_come()
	if JOBS[place].get("chore", false) and _made >= 2 and to_come > 0 and hold.is_empty() and who("chore").is_empty() and acts().is_empty():
		_chore()
	if to_come <= 0 and men.all(func(c): return c.closed and (c.st in ["gone", "out"] or not c.man) or c.kind == "chore" and hold.get("who", "") != "chore"):
		_end(true)


func _tick_man(c: Dictionary, dt: float) -> void:
	c.cheer = maxf(0.0, c.cheer - dt)
	c.kitchen = maxf(0.0, c.kitchen - dt * rush)
	if c.man and c.st != "gone":
		_walk(c, dt)
		if c.path.is_empty():
			if c.st == "out":
				_gone(c)
			elif c.st == "in":
				c.st = "new"
	if not on:
		return
	if c.run and c.left > 0.0:
		c.left -= dt * rush
		if c.left <= 0.0:
			var s := step(c)
			if s.t == "eat":
				_lay(c, "bowl_empty" if place == "ramen" else "plate_empty", Vector2(_stand(c.dish).x, DISH_Y[place]), 163.0 if place == "ramen" else 153.0)
				_next(c)
			else:
				if c.station.contains("#"): # (it stands ready)
					var k: String = c.station.get_slice("#", 0)
					var at: Vector2 = _mark(k).top + Vector2(0, 14)
					var slot := 0
					while men.any(func(o): return o != c and o.get("slot", -1) == slot and o.lies != Vector2.INF and o.station.contains("#")):
						slot += 1
					c["slot"] = slot
					_lay(c, s.gives, at - Vector2(18 * slot, 0), 163.0 if place == "ramen" else 107.0)
				else:
					_machine(c.station, false)
				g.sound.play("bell", -12.0)
	if c.man and not c.closed and (c.st == "new" or c.st == "on" and step(c).get("t", "") != "eat"):
		if not telling():
			c.pat -= dt
		if not c.low and c.pat < c.pat_max * LOW:
			c.low = true
			c.long = true
		if c.pat <= 0.0:
			_lose(c)


# ---- what the story is told
func _fact(c: Dictionary, much: int, left_him: String) -> String:
	var w: String = c.n
	if much > 0:
		var t: String = c.text
		if much == 1 or c.who in REGULARS and much < 3:
			t = t.get_slice(",", 0)
		w += " (%s%s)" % [t, "; she has served him before" if much >= 2 and seen.has(c.who) else ""]
	var got: String = JOBS[place].got
	var how := ""
	if c.lost:
		how = ("%s, but waited too long and left without it" % c.told) if c.asked else "waited, was not asked what he wanted, and left again"
	elif c.served:
		how = c.told + (", waited long, " + got if c.long else " " + got)
	else:
		how = ("%s and was still waiting %s" % [c.told, left_him]) if c.asked else "had not been asked yet what he wanted %s" % left_him
	return "%s %s" % [w, how]


func facts(room: int, left_him: String) -> String:
	var o := ""
	for much in [2, 1, 0]:
		o = ". ".join(men.filter(func(c): return c.man).map(func(c): return _fact(c, much, left_him)))
		if o.length() <= room:
			break
	return o.left(room)
