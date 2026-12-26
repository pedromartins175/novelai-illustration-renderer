class_name Trial extends Node
## The test area: a portal on the pavement by Blue Hour Bar leads up to the roof of the station, where three men wait – one of each kind. It is only
## there to try a fight: the story hears nothing of it, nothing is lost and nothing learned. The portal up there leads back; the bell calls three more.

const ROOF := "station"
const TURN := 9.0               # pictures a second of the ring

var g: Node
var f: Fight
var view: FightView
var house := {}
var wins := 0
var _down_t := 0.0
var _off_t := 0.0
var _ends := {}                 # "down" (in the street) and "up" (on the roof): its place, and its picture
var _t := 0.0


func _ready() -> void:
	var c: City = g.street.city
	house = c.d.houses.filter(func(h): return h.id == ROOF)[0]
	f = Fight.new(c, g.hero)
	f.ended.connect(_ended)
	f.fx.connect(func(kind: String, _at: Vector2, _d: Dictionary):
		if kind == "seen":
			g.ui.tell("Left click  punch      Right click  kick      Space  dodge", 5.0))
	view = g._view(f)
	for k in ["down", "up"]:
		var q: Array = c.d.portal[k]
		_ends[k] = {"at": Vector3(q[0], q[1], q[2]), "node": g.street.standing("portal0", q[0] - 17.0)}


## A fight is going on up there (or she has just gone down in it).
func busy() -> bool:
	return f.on or f.act == "down" or f.foes.any(func(o): return o.st == "face")


func _near(p: Vector3, r := 17.0) -> bool:
	return g.here == g.street and absf(g.hero.z - p.z) < 6.0 and Fight.flat(g.hero.x - p.x, g.hero.y - p.y).length() < r


## What E does here ("" nothing).
func hand() -> String:
	if busy() or _down_t > 0.0:
		return ""
	if _near(_ends.down.at):
		return "step through the portal  (test fight, three men)"
	if _near(_ends.up.at):
		return "back down to the street"
	var b: Array = g.street.city.d.portal.bell
	if _near(Vector3(b[0], b[1], b[2])):
		return "ring the bell: three more men"
	return ""


func act() -> void:
	var what := hand()
	if what.begins_with("step"):
		if g.rescue.calling():
			g.ui.tell("Not now: somebody is calling for help.", 3.0)
			return
		g._leave_talk()
		_through(true)
	elif what.begins_with("back"):
		_through(false)
	elif what.begins_with("ring"):
		g.sound.play("bell", -4.0)
		start()


func _through(up: bool, note := "") -> void:
	g._going = true
	g.sound.play("game_start" if up else "door", -10.0)
	g.ui.dark(func():
		g._going = false
		clear()
		var p: Vector3 = _ends["up" if up else "down"].at
		g.hero.put(p.x - (22.0 if up else 0.0), p.y + (0.0 if up else 3.0), p.z)
		g.hero.face = "left" if up else "down"
		g.below = 1.0 if up else 0.0
		g._follow(100.0)
		if up:
			start()
		else:
			g._give_later()
			if note != "":
				g.ui.tell(note, 4.0), 0.25)


## Three men, one of each kind, on the far side of the roof.
func start() -> void:
	view.clear()
	var men: Array = []
	var i := 0
	for k in ["common", "heavy", "fast"]:
		var o := Fight.Foe.new()
		o.kind = k
		o.id = k + str(1 + randi() % 2)
		var side: float = -1.0 if g.hero.x > (house.x0 + house.x1) / 2.0 else 1.0
		o.x = (house.x0 + house.x1) / 2.0 + side * [38.0, 62.0, 30.0][i]
		o.y = g.street.city.front - [40.0, 24.0, 12.0][i]
		o.view = "right" if side < 0.0 else "left"
		men.append(o)
		i += 1
	f.begin(house, men)


func clear() -> void:
	view.clear()
	f.foes = []
	f.on = false
	f.done = ""
	f.act = ""
	g.hero.act = ""
	_down_t = 0.0


func _ended(how: String) -> void:
	match how:
		"won":
			wins += 1
			g.ui.tell("All three. %s   The bell calls three more; the portal leads back." % ["Not a scratch on you.", "You took a blow or two.", "That was close."][0 if f.taken == 0 else 1 if f.taken < 4 else 2], 7.0)
		"lost":
			_down_t = 1.5
		"left":
			clear()
			g._give_later()


func live(dt: float, pace: float) -> void:
	_t += dt
	view.live(dt * pace)
	for k in _ends:
		g.street.turn_to(_ends[k].node, "portal%d" % (int(_t * TURN) % 4))
	if f.foes.is_empty() or f.on or f.act == "down" or absf(g.hero.z - house.h) < 34.0:
		_off_t = 0.0
	else: # (she went off the roof before it began, or after it was over: nobody waits up there)
		_off_t += dt
		if _off_t > 3.0:
			clear()
			g._give_later()
	if _down_t > 0.0:
		_down_t -= dt
		if _down_t <= 0.0:
			_through(false, "Back in the street. It was only a test: nothing is lost.")


## She is up there and nobody is.
func line() -> String:
	return "Test area  –  nothing of this goes to the story" if not house.is_empty() and g.here == g.street and absf(g.hero.z - house.h) < 6.0 and g.hero.x > house.x0 and g.hero.x < house.x1 and not busy() else ""
