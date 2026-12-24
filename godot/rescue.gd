class_name Rescues
extends Node
## People who need help, up on the roofs of the street. One at a time, and only while a story is listening:
## it is always someone of the town (who is not at his usual place meanwhile), so that she comes to know the street and not
## a crowd of strangers. The game draws who, what kind of trouble he is in and where, and lets him call. Getting to him and pressing E hands the
## meeting to the story – how he came to be there and how it ends is for the story to say. If nobody comes, he is gone after a while,
## and the story hears of that too.

const FIRST := ["Haru", "Daichi", "Kenta", "Sora", "Ren", "Yuto", "Kaito", "Shun", "Goro", "Isamu", "Noboru", "Tetsu",
	"Leo", "Felix", "Milo", "Oscar", "Hugo", "Anton", "Elias", "Nico", "Samir", "Dario", "Viktor", "Emil", "Rafael",
	"Mateo", "Lukas", "Andre", "Bruno", "Caio", "Minho", "Jae", "Dong", "Wei", "Bao", "Tariq", "Omar", "Idris", "Kofi",
	"Arjun", "Hiro", "Nobu", "Taro", "Kenji", "Shin", "Akio", "Ivo", "Pavel", "Theo", "Luca"]
const LAST := ["Ono", "Mori", "Hayashi", "Kato", "Endo", "Sakai", "Ueda", "Nomura", "Hirano", "Kondo", "Ishida", "Maeda",
	"Brandt", "Novak", "Costa", "Reyes", "Lindqvist", "Marchetti", "Okafor", "Haddad", "Varga", "Duarte", "Sato", "Kimura",
	"Yoon", "Choi", "Tran", "Zhou", "Mensah", "Rao", "Petrov", "Keller", "Silva", "Arai", "Fujita", "Nishida", "Oyama",
	"Tanabe", "Weiss", "Moreau"]
const SKIN := ["#f6d3b3", "#eec39a", "#d9a577", "#b9805a", "#8a5a3c", "#f2c9a6"]
const HAIR := [["#1d1d24", "black"], ["#3a2a1e", "dark brown"], ["#7a4a2a", "brown"], ["#b98a4a", "sandy"], ["#c0392b", "red"], ["#d8c08a", "blond"]]
const GREY := [["#c4c8d2", "grey"], ["#e6e6ea", "white"]]
const SHIRT := [["#2fbf6a", "green"], ["#c0392b", "red"], ["#27408a", "dark blue"], ["#f0b23e", "yellow"], ["#8a8f9a", "grey"], ["#e9e6ee", "white"],
	["#e07a2e", "orange"], ["#6a3fa0", "purple"], ["#3aa6c9", "light blue"], ["#1b1c22", "black"], ["#7a5a30", "brown"]]
const TOP := ["jacket", "shirt", "hoodie", "sweater", "work jacket", "T-shirt"]
const PANTS := [["#2b2f3a", "dark"], ["#3b4a6b", "blue"], ["#4a3b2a", "brown"], ["#6b7078", "grey"], ["#c8b88a", "beige"]]
const AGE := ["in his twenties", "in his twenties", "in his thirties", "in his thirties", "in his forties", "in his fifties", "old"]
const KINDS := ["stuck", "hurt", "afraid", "lost"]
const FIGHT := 1.0 / 3.0       # …and so many of the calls are of one whom another man threatens (never the first of a story): fight.gd
# (the things that get lost up there: what it is called, and how the story is told about it)
const THINGS := [["cat", "his cat"], ["backpack", "his backpack"], ["cap", "his cap"], ["kite", "a kite"]]
# the roofs someone can be on: the low ones (two floors) come first in a story, the higher ones later
const LOW := ["ramen", "tailor", "grill", "sushi", "bakery", "home", "bar"]
const HIGH := ["books", "laundry", "cafe", "pharmacy", "records", "mart", "arcade", "tea"]
const WAIT_FIRST := 120.0
const PATIENCE := 300.0
const ID := "rescue"

var g: Node                    # the game (main.gd)
var on := true                 # R switches the calls off and on
var cur := {}                  # the one who is calling now (or was just met)
var wait := WAIT_FIRST         # until the next call (it runs only while a story is listening)
var book: Array = []           # who has been up there in this story: {n, look, kind, lot, end}
var taken := {}                # words of the story that are names already (lower case)
var seen_text := ""            # (what of the story came by here: names in it are not used either)
var asked := false
var counts := {"calls": 0, "met": 0, "missed": 0}
var arrow: Arrow
var next_lot := ""              # where the next one will be (Officer Hara has seen him)
var next_kind := ""             # …and what he saw (two men)
var want_res := ""             # (for tests: this person of the street is the next to call)
var _call_t := 0.0
var _rng := RandomNumberGenerator.new()


class Arrow extends Control:
	var ang := 0.0
	var edge := false
	var text := ""
	const COL := Color(1.0, 0.82, 0.3, 0.92)

	func _draw() -> void:
		if edge:
			var pts := PackedVector2Array()
			for p in [Vector2(15, 0), Vector2(-9, -9), Vector2(-4, 0), Vector2(-9, 9)]:
				pts.append((p as Vector2).rotated(ang))
			draw_colored_polygon(pts, COL)
			draw_polyline(pts + PackedVector2Array([pts[0]]), Color(0, 0, 0, 0.6), 1.5, true)
		else:
			draw_arc(Vector2.ZERO, 11.0, 0.0, TAU, 24, Color(0, 0, 0, 0.55), 4.0, true)
			draw_arc(Vector2.ZERO, 11.0, 0.0, TAU, 24, COL, 2.0, true)
		var f := ThemeDB.fallback_font
		draw_string_outline(f, Vector2(-40, 30), text, HORIZONTAL_ALIGNMENT_CENTER, 80, 13, 4, Color(0, 0, 0, 0.7))
		draw_string(f, Vector2(-40, 30), text, HORIZONTAL_ALIGNMENT_CENTER, 80, 13, COL)


func setup(game: Node, hud_root: Control) -> void:
	g = game
	_rng.randomize()
	arrow = Arrow.new()
	arrow.mouse_filter = Control.MOUSE_FILTER_IGNORE
	arrow.visible = false
	hud_root.add_child(arrow)
	if not g.test_mode:
		var cfg := ConfigFile.new()
		if cfg.load(_file()) == OK:
			on = bool(cfg.get_value("set", "on", true))


func _file() -> String:
	return "user://lantern_rescues.cfg"


func _who() -> String:
	return str(g.hero_name) if str(g.hero_name) != "" else "-"


## The record of this protagonist's story (kept from one day to the next, under her name).
func load_book() -> void:
	var own: Variant = g.saves.part("rescues")
	book = (own as Array).duplicate(true) if typeof(own) == TYPE_ARRAY else []
	if typeof(own) == TYPE_ARRAY or g.test_mode:
		return
	var cfg := ConfigFile.new()
	if cfg.load(_file()) == OK:
		var got: Variant = cfg.get_value("book", _who(), [])
		if typeof(got) == TYPE_ARRAY:
			book = got


func _save() -> void:
	var kept: bool = g.saves.keep("rescues", book.duplicate(true))
	if g.test_mode:
		return
	var cfg := ConfigFile.new()
	cfg.load(_file())
	cfg.set_value("set", "on", on)
	if not kept:
		cfg.set_value("book", _who(), book)
	cfg.save(_file())


func toggle() -> void:
	on = not on
	_save()
	if on and cur.is_empty():
		wait = WAIT_FIRST
	if not on and not cur.is_empty():
		_remove()
		wait = WAIT_FIRST
	g._flash("Calls for help: on. At night someone up on a roof may call." if on else "Calls for help: off. (R switches them on again.)", 4.0)


## What of the story's text came by: the names in it are left alone.
func saw(text: String) -> void:
	seen_text = (seen_text + "\n" + text).right(60000)


func set_taken(list: Array) -> void:
	for w in list:
		taken[str(w).to_lower()] = true
	Bridge.names = []


func _used(word: String) -> bool:
	var w := word.to_lower()
	if taken.has(w):
		return true
	for id in g.folk:
		for part in str(g.folk[id].get("n", "")).to_lower().split(" "):
			if part == w:
				return true
	for b in book:
		for part in str(b.get("n", "")).to_lower().split(" "):
			if part == w:
				return true
	for part in str(g.hero_name).to_lower().split(" "):
		if part == w:
			return true
	var re := RegEx.new()
	re.compile("(?i)\\b" + word + "\\b")
	return re.search(seen_text) != null


## A name nobody in the town, in the record or in the story's text has.
func _name() -> String:
	var a := ""
	var b := ""
	for i in 60:
		a = FIRST[_rng.randi() % FIRST.size()]
		if not _used(a):
			break
	for i in 60:
		b = LAST[_rng.randi() % LAST.size()]
		if not _used(b):
			break
	return a + " " + b


func _look() -> Dictionary:
	var age: String = AGE[_rng.randi() % AGE.size()]
	var hair: Array = HAIR[_rng.randi() % HAIR.size()]
	if age == "old":
		hair = GREY[_rng.randi() % GREY.size()]
	if age == "in his fifties" and _rng.randf() < 0.6:
		hair = GREY[_rng.randi() % GREY.size()]
	var bald := _rng.randf() < 0.1
	var beard := _rng.randf() < 0.28
	var shirt: Array = SHIRT[_rng.randi() % SHIRT.size()]
	var pants: Array = PANTS[_rng.randi() % PANTS.size()]
	var top: String = TOP[_rng.randi() % TOP.size()]
	var head := "a bald head" if bald else "short %s hair" % hair[1]
	var text := "%s with %s%s, in %s %s %s and %s trousers" % ["an old man" if age == "old" else "a man " + age, head, " and a beard" if beard else "",
		"an" if str(shirt[1]).left(1) == "o" else "a", shirt[1], top, pants[1]]
	return {"look": {"skin": SKIN[_rng.randi() % SKIN.size()], "hair": hair[0], "style": "bald" if bald else "short", "shirt": shirt[0], "pants": pants[0], "dress": false, "beard": beard}, "text": text}


func _box(lot: String) -> Dictionary:
	for b in g.town.boxes:
		if str(b.get("tile", "")) == lot and b.has("roof"):
			return b
	return {}


## The ground (or roof, or plank) under a point: {} if there is none.
func _under(x: float, z: float, from_y := 60.0) -> Dictionary:
	var q := PhysicsRayQueryParameters3D.create(Vector3(x, from_y, z), Vector3(x, -1.0, z), 1)
	return g.hero.get_world_3d().direct_space_state.intersect_ray(q)


## A place to be on a roof: anywhere on it, or (edge) by its side over the street.
func _roof_spot(b: Dictionary, edge: bool) -> Variant:
	var west: bool = float(b.x2) < 75.0
	var found: Array = []
	var low := 1e9
	for i in 14:
		var x := _rng.randf_range(float(b.x1) + 1.6, float(b.x2) - 1.6)
		if edge:
			x = float(b.x2) - 0.95 if west else float(b.x1) + 0.95
		var z := _rng.randf_range(float(b.z1) + 1.5, float(b.z2) - 1.5)
		var hit := _under(x, z)
		if hit.is_empty() or float(hit.position.y) < 4.0 or float(hit.normal.y) < 0.8:
			continue
		found.append(hit.position)
		low = minf(low, float(hit.position.y))
	if g.fight and g.fight.dummy: # (not where the dummy stands)
		found = found.filter(func(p): return (p as Vector3).distance_to(g.fight.dummy.position) > 1.8)
	var sloped: bool = str(b.get("roof", "flat")) == "slopes"
	var ok: Array = []
	for p in found: # (on a flat roof: on the roof itself, not on top of a tank or a duct)
		if sloped or float(p.y) < low + 0.2:
			ok.append(p)
	return null if ok.is_empty() else ok[_rng.randi() % ok.size()]


## Whether someone can be up on that roof at all (some houses have none that will do).
func roof_ok(lot: String) -> bool:
	var b := _box(lot)
	return not b.is_empty() and _roof_spot(b, false) != null


## …and whether there is room for a fight on it.
func fight_ok(lot: String) -> bool:
	return not g.fight.place(_box(lot)).is_empty()


## Someone of the town is in trouble somewhere. (kind and lot: for trying it out.) False if no place was found.
func spawn(kind := "", lot := "", anywhere := false) -> bool:
	if not cur.is_empty():
		_remove()
	var res := want_res if want_res != "" and g.folk.has(want_res) else str(g.known.pick_caller(_last_callers()))
	if res == "": # (nobody is free just now)
		return false
	if kind == "" and not book.is_empty() and _rng.randf() < FIGHT and not g.dates.with_her():
		if spawn("threatened", lot, anywhere):
			return true
	if kind == "":
		var last_kind := str(book[-1].get("kind", "")) if not book.is_empty() else ""
		for i in 8:
			kind = KINDS[_rng.randi() % KINDS.size()]
			if kind != last_kind:
				break
	var lots: Array = [lot] if lot != "" else (LOW.duplicate() if book.size() < 2 else LOW + HIGH)
	lots.shuffle()
	var hp: Vector3 = g.hero.position
	for id in lots:
		var b := _box(str(id))
		if b.is_empty():
			continue
		var mid := Vector2((float(b.x1) + float(b.x2)) / 2.0, (float(b.z1) + float(b.z2)) / 2.0)
		if not anywhere and (str(id) == str(g.roof_now) or mid.distance_to(Vector2(hp.x, hp.z)) < 25.0 + (float(b.z2) - float(b.z1)) / 2.0
				or (not book.is_empty() and str(book[-1].get("lot", "")) == str(id) and lots.size() > 1)):
			continue
		var two: Dictionary = g.fight.place(b) if kind == "threatened" else {}
		if kind == "threatened" and two.is_empty():
			continue
		var up: Variant = two.victim if kind == "threatened" else _roof_spot(b, kind == "afraid")
		var spot := "the roof of %s" % str(City.lot(str(id)).get("n", "a house"))
		if kind == "afraid" and str(id) == "bakery" and (_rng.randf() < 0.6 or up == null): # (the scaffold in front of it: one of its upper floors)
			var lv: Array = [[4.8, 72.7, 74.3], [7.2, 74.7, 76.3]][_rng.randi() % 2]
			var hit := _under(79.25, _rng.randf_range(lv[1], lv[2]), float(lv[0]) + 1.5)
			if not hit.is_empty() and absf(float(hit.position.y) - float(lv[0])) < 0.3:
				up = hit.position
				spot = "the scaffold in front of %s" % str(City.lot(str(id)).get("n", "a house"))
		if up == null:
			continue
		var at: Vector3 = up
		var west: bool = float(b.x2) < 75.0 or spot.begins_with("the scaffold")
		cur = {"kind": kind, "lot": str(id), "place": str(City.lot(str(id)).get("n", "a house")), "on": spot, "res": res, "n": str(g.folk[res].n), "look": g.folk[res].look, "text": g.bonds.who_is(res),
			"st": "calling", "left": PATIENCE, "pos": at, "high": at.y, "face": (PI / 2.0 if west else -PI / 2.0), "born": Time.get_ticks_msec() / 1000.0}
		if kind == "lost": # (he stands in the street, in front of the house; what he lost is up there)
			var th: Array = THINGS[_rng.randi() % THINGS.size()]
			var sx := 70.7 if west else 79.3
			var sz := clampf(mid.y + _rng.randf_range(-1.5, 1.5), float(b.z1) + 1.0, float(b.z2) - 1.0)
			cur["thing"] = {"what": th[0], "his": th[1], "pos": at, "got": false, "shown": false}
			cur["pos"] = Vector3(sx, Street.height(sx, sz), sz)
			cur["face"] = -PI / 2.0 if west else PI / 2.0 # (looking up at the house)
		want_res = ""
		g.known.hide(res) # (he is not at his usual place meanwhile)
		if kind == "threatened":
			cur["face"] = atan2(two.foe.x - at.x, two.foe.z - at.z)
			g.fight.threaten(two, _body())
			cur["many"] = g.fight.gang.men().size()
		_build()
		counts.calls += 1
		_call_t = 0.6
		g._flash("Someone is calling for help, and he is not alone up there – follow the whistle and the yellow mark." if kind == "threatened" else "Someone is calling for help – follow the whistle and the yellow mark.", 6.0)
		return true
	cur = {}
	return false


## Those who called last: it is somebody else's turn.
func _last_callers() -> Array:
	return book.slice(maxi(0, book.size() - 6)).map(func(b): return str(b.n))


## Which of the town's bodies he has (the man who threatens him must not look the same).
func _body() -> String:
	var f: Dictionary = g.folk.get(ID, {})
	g.folk[ID] = {"n": cur.n, "key": str(cur.res)}
	var path: String = g._npc_file(ID)
	if f.is_empty(): g.folk.erase(ID)
	else: g.folk[ID] = f
	return path.get_file().get_basename().to_lower().trim_prefix("thug_")


## What the matter was with him, in a few words.
func _note() -> String:
	if cur.kind == "lost":
		return "%s lost on the roof of %s" % [cur.thing.his, cur.place]
	return {"stuck": "stuck on %s", "hurt": "hurt on %s", "afraid": "frozen with fear at the edge of %s", "threatened": "threatened by " + _by() + " up on %s"}[cur.kind] % cur.on

## (how many of them there were)
func _by() -> String:
	return ["another man", "another man", "two men", "three men"][mini(3, int(cur.get("many", 1)))]



func _q() -> Dictionary:
	var p: Vector3 = cur.pos
	return {"id": ID, "n": cur.n, "x": p.x / g.K, "y": p.z / g.KZ, "look": (cur.look as Dictionary).duplicate(), "beast": "", "foe": false, "boss": false,
		"lore": false, "withYou": false, "goal": cur.st == "calling", "free": true}


func _about() -> String:
	match str(cur.kind):
		"stuck": return "%s; he got up onto %s and could not get down again by himself" % [cur.text, cur.on]
		"hurt": return "%s; he is hurt and sits on %s, not able to walk by himself" % [cur.text, cur.on]
		"threatened": return "%s; %s had cornered him up on %s" % [cur.text, _by(), cur.on]
		"afraid": return "%s; he crouches at the edge of %s, frozen with fear of the height" % [cur.text, cur.on]
	return "%s; %s is up on the roof of %s, where he cannot get" % [cur.text, cur.thing.his, cur.place]


## Puts him (and what he lost) into the town. Also after the town was built anew.
func _build() -> void:
	if cur.is_empty():
		return
	var p: Vector3 = cur.pos
	g.folk[ID] = {"id": ID, "n": cur.n, "x": p.x, "z": p.z, "y": p.y, "zone": "street", "look": cur.look, "rescue": true, "key": str(cur.res), "kind": "resident", "text": str(g.folk[cur.res].about),
		"about": _about(), "where": ("in the street in front of %s" % cur.place) if cur.kind == "lost" or cur.has("fled") else ("up on %s" % cur.on)}
	var list: Array = g.last.get("people", [])
	for i in range(list.size() - 1, -1, -1):
		if str(list[i].get("id", "")) == ID:
			list.remove_at(i)
	list.append(_q())
	g.last["people"] = list
	g._people_refresh()
	if g.people.has(ID):
		g.people[ID]["face"] = float(cur.face)
		(g.people[ID].node as Node3D).position = p
	_thing_build()


func _thing_build() -> void:
	_thing_clear()
	if not cur.has("thing") or cur.thing.got:
		return
	var node := Node3D.new()
	node.name = "RescueThing"
	var k := Kit.new()
	var rot := _rng.randf() * TAU
	match str(cur.thing.what):
		"cat":
			var c := Color("d9a04a")
			k.box(Vector3(0, 0.12, 0), Vector3(0.2, 0.2, 0.42), c, rot)
			k.box(Vector3(0, 0.28, 0.2).rotated(Vector3.UP, rot), Vector3(0.18, 0.17, 0.17), c, rot)
			for sx in [-1.0, 1.0]:
				k.cyl(Vector3(sx * 0.06, 0.4, 0.2).rotated(Vector3.UP, rot), 0.035, 0.08, c.darkened(0.2), false, Basis(), 4, 0.0)
			k.cyl(Vector3(0.08, 0.1, -0.28).rotated(Vector3.UP, rot), 0.03, 0.3, c.darkened(0.15), false, Basis(Vector3.RIGHT, 1.2) * Basis(Vector3.UP, rot))
		"backpack":
			k.box(Vector3(0, 0.21, 0), Vector3(0.32, 0.42, 0.2), Color("c0392b"), rot)
			k.box(Vector3(0, 0.16, 0.11).rotated(Vector3.UP, rot), Vector3(0.22, 0.18, 0.05), Color("8a2a20"), rot)
			k.box(Vector3(0, 0.44, 0), Vector3(0.1, 0.05, 0.05), Color("1b1c22"), rot)
		"cap":
			k.cyl(Vector3(0, 0.06, 0), 0.11, 0.1, Color("27408a"), false, Basis(), 10, 0.75)
			k.box(Vector3(0, 0.025, 0.13).rotated(Vector3.UP, rot), Vector3(0.16, 0.02, 0.12), Color("1d2f66"), rot)
		_:
			k.box(Vector3(0, 0.03, 0), Vector3(0.62, 0.02, 0.62), Color("e0392b"), rot + PI / 4.0)
			k.box(Vector3(0, 0.045, 0), Vector3(0.03, 0.02, 0.86), Color("f4e9c8"), rot)
			k.box(Vector3(0, 0.045, 0), Vector3(0.86, 0.02, 0.03), Color("f4e9c8"), rot)
			k.box(Vector3(0, 0.02, -0.75).rotated(Vector3.UP, rot), Vector3(0.03, 0.01, 0.7), Color("f0b23e"), rot)
	k.commit(node)
	var tag: Label3D = g._name_label(str(cur.thing.what), Color("ffcf4a"), 0.85, 34)
	tag.name = "Tag"
	node.add_child(tag)
	node.position = cur.thing.pos
	g.people_root.add_child(node)
	cur.thing["node"] = node
	g.spots.append({"id": "rescue.thing", "zone": "street", "pos": cur.thing.pos, "r": 1.9, "kind": "take",
		"label": "E · Pick up the %s" % cur.thing.what})


func _thing_clear() -> void:
	for i in range(g.spots.size() - 1, -1, -1):
		if str(g.spots[i].get("id", "")) == "rescue.thing":
			g.spots.remove_at(i)
	if cur.has("thing") and cur.thing.has("node") and is_instance_valid(cur.thing.node):
		(cur.thing.node as Node3D).queue_free()
		cur.thing.erase("node")


## The town was built anew (your name came in): he is put back.
func rebuild() -> void:
	if not cur.is_empty():
		if cur.has("thing"):
			cur.thing.erase("node")
		_build()


func _remove() -> void:
	_thing_clear()
	if str(cur.get("kind", "")) == "threatened":
		g.fight.clear_all()
	if g.known:
		g.known.unhide(str(cur.res))
	cur = {}
	g.folk.erase(ID)
	var list: Array = g.last.get("people", [])
	for i in range(list.size() - 1, -1, -1):
		if str(list[i].get("id", "")) == ID:
			list.remove_at(i)
	g._people_refresh()
	arrow.visible = false


## E on what he lost: you have it now.
func take() -> void:
	if cur.is_empty() or not cur.has("thing") or cur.thing.got:
		return
	cur.thing.got = true
	cur.thing.shown = true
	_thing_clear()
	g._flash("You have the %s. Bring it down to %s, in front of %s." % [cur.thing.what, cur.n, cur.place], 6.0)


func _sky() -> String:
	var line: String = g._weather_line()
	return (" " + line) if line != "" else ""


func _before() -> String:
	var with_him: String = (g.favours.ride_line() + " " + g.traits.clause("courage")).strip_edges(false)
	with_him = ((" " + with_him.strip_edges()) if with_him.strip_edges() != "" else "") + (g.dates.aside() if g.dates else "")
	if book.is_empty():
		return with_him
	var parts: Array = []
	for b in book.slice(maxi(0, book.size() - 2)):
		parts.append("%s (%s – %s)" % [b.n, str(b.note), {"met": "she got to him", "lost": "she lost the fight for him"}.get(str(b.end), "she never went")])
	return with_him + " Others who called for help from the roofs before, in this story: " + "; ".join(parts) + "."


## E on him. False: nothing special (the game's own way of talking to someone goes on).
func act() -> bool:
	if cur.is_empty() or cur.st != "calling":
		return false
	if cur.kind == "threatened" and not g.fight.up().is_empty():
		g._flash("Not while %s still standing." % ("they are" if g.fight.up().size() > 1 else "that man is"), 2.5)
		return true
	if g.busy(): # (one thing at a time: the story is still writing the last one)
		g._flash("The story is still being written – a moment, then E again.", 3.0)
		return true
	var h := int(round(float(cur.high)))
	var knows: String = g.known.line(str(cur.res)) if g.known else ""
	var him: String = " He is no stranger: she knows him from the street.%s" % knows if knows != "" else " He is someone of the street, whom she may have seen there; the two have never spoken."
	var open := him + " How he came to be in this fix, how the two of them get on now and how it ends is for the story to say – it need not end well."
	if g.bonds and Bridge.is_linked():
		g.bonds.begin(ID, true)
	if cur.kind == "lost" and not cur.thing.got:
		cur.thing.shown = true
		g._turn("do", "Talk to %s." % cur.n,
			"walk up to %s, who stands in the street in front of %s, looks up at its roof and has been calling for someone to help" % [cur.n, cur.place],
			"%s is %s. %s is up on the roof of %s, about %d metres above the street, and he has no way of getting up there.%s How it got there and what it means to him is for the story to say. She has not gone up for it yet.%s%s" % [cur.n, cur.text, str(cur.thing.his).capitalize() if str(cur.thing.his) != "a kite" else "A kite", cur.place, h, him, g.favours.ride_line(), _sky()])
		return true
	if not Bridge.is_linked():
		g._turn("do", "Talk to %s." % cur.n)
		return true
	var note := ""
	match str(cur.kind):
		"stuck":
			note = "stuck on %s" % cur.on
			g._turn("do", "Go over to %s, who is stuck up on %s." % [cur.n, cur.on],
				"reach %s, who has been calling for help from %s, about %d metres above %s, and speak to him" % [cur.n, cur.on, h, City.STREET],
				"%s is %s. He got up onto this roof and cannot get down again by himself. She came to him over the roofs, climbing, from outside.%s%s%s" % [cur.n, cur.text, open, _before(), _sky()])
		"hurt":
			note = "hurt on %s" % cur.on
			g._turn("do", "Go over to %s, who is hurt up on %s." % [cur.n, cur.on],
				"reach %s, who sits hurt on %s, about %d metres above %s, and has been calling for help, and kneel down by him" % [cur.n, cur.on, h, City.STREET],
				"%s is %s. He is hurt and cannot walk by himself; what happened to him and how bad it is, is for the story to say. She came to him over the roofs, climbing, from outside.%s%s%s" % [cur.n, cur.text, open, _before(), _sky()])
		"threatened":
			note = _note()
			var gang: Gang = g.fight.gang
			var gone: bool = g.fight.ended == "gone"
			var many: int = int(cur.get("many", 1))
			var after := " Who %s, what %s wanted of him and what comes of it is for the story to say." % (["that man was", "he"] if many < 2 else ["these men were", "they"])
			if cur.has("fled"):
				cur["way"] = "got him away"
				g._turn("do", "Go over to %s, down in the street." % cur.n,
					"turn to %s, whom %s had cornered up on %s: she fought them off long enough to take him with her, down through the hatch in the roof and out into the street" % [cur.n, _by(), cur.on],
					"%s is %s.%s They were %s; nobody won that fight, and %s left standing up there.%s%s%s%s" % [cur.n, cur.text, him, cur.fled[0], "they were" if many > 1 else "he was", cur.fled[2], after, _before(), _sky()])
			elif g.fight.ended == "talked":
				cur["way"] = "talked"
				g._turn("do", "Go over to %s, now that %s." % [cur.n, "they have let him go" if many > 1 else "the man has let him go"],
					"go over to %s, whom %s had cornered up on %s, after talking %s into letting him go, without a blow" % [cur.n, _by(), cur.on, "them" if many > 1 else "the man"],
					"%s is %s.%s Those who threatened him: %s.%s %s%s%s%s" % [cur.n, cur.text, him, gang.who(), gang.again_line(), gang.end_line(), after, _before(), _sky()])
			elif many > 1:
				g._turn("do", "Go over to %s, now that the men are %s." % [cur.n, "gone" if gone else "beaten"],
					"go over to %s, whom %s had cornered up on %s, after beating them all in a fight with her bare fists" % [cur.n, _by(), cur.on],
					"%s is %s.%s Those who threatened him: %s; %s.%s %s%s%s%s" % [cur.n, cur.text, him, gang.who(), gang.end_line(), gang.again_line(), _took(), after, _before(), _sky()])
			else:
				_beat_one(him, gone, after)
		"afraid":
			note = "frozen with fear at the edge of %s" % cur.on
			g._turn("do", "Go over to %s, who crouches at the edge of %s." % [cur.n, cur.on],
				"reach %s, who crouches at the very edge of %s, about %d metres above %s, frozen with fear, and speak to him gently" % [cur.n, cur.on, h, City.STREET],
				"%s is %s. He cannot make himself move either way – not back from the edge, not down. She came to him over the roofs, climbing, from outside.%s%s%s" % [cur.n, cur.text, open, _before(), _sky()])
		_:
			note = "%s lost on the roof of %s" % [cur.thing.his, cur.place]
			g._turn("do", "Bring %s the %s back from the roof of %s." % [cur.n, cur.thing.what, cur.place],
				"climb up onto the roof of %s, find %s that %s lost up there, and bring it down to him in the street" % [cur.place, "the kite" if cur.thing.what == "kite" else str(cur.thing.his).replace("his ", "the "), cur.n],
				"%s is %s. He stood in the street calling, with no way of getting up there himself; the roof is about %d metres up.%s How the %s got there, what it means to him and what he says and does now is for the story to say.%s%s" % [cur.n, cur.text, h, him, cur.thing.what, _before(), _sky()])
	cur.st = "met"
	cur["met_at"] = Time.get_ticks_msec() / 1000.0
	counts.met += 1
	book.append({"n": cur.n, "look": cur.text, "kind": cur.kind, "lot": cur.lot, "note": note, "end": "met"})
	_save()
	if g.known:
		g.known.rescued(cur, "met", note)
		if not g.bonds.cur.is_empty():
			g.bonds.cur.facts = "It was night; he was %s and had been calling for help, and she came to him over the roofs%s." % [note, {"talked": " and talked them into letting him go", "got him away": " and got him away from them"}.get(str(cur.get("way", "")), " and won the fight for him") if cur.kind == "threatened" else ""]
	_build() # (no mark over him any more)
	if not str(cur.on).begins_with("the scaffold"): # (that roof has had its moment in the story now)
		g._roof_seen(str(cur.lot))
	g.folk[ID]["about"] = "%s – the man she came to help a little while ago (%s)" % [cur.text, note]
	arrow.visible = false
	return true


func _took() -> String:
	return "She came out of it without a scratch." if g.fight.hits_taken == 0 else ("She took a blow or two herself." if g.fight.hits_taken < 3 else "She has taken hard blows herself.")


func _beat_one(him: String, gone: bool, after: String) -> void:
	var gang: Gang = g.fight.gang
	g._turn("do", "Go over to %s, now that the other man is %s." % [cur.n, "gone" if gone else "down"],
		"go over to %s, whom another man had cornered up on %s, after beating that man in a fight with her bare fists" % [cur.n, cur.on],
		"%s is %s.%s The one who threatened him was %s; %s.%s %s%s%s%s" % [cur.n, cur.text, him, gang.who(), gang.end_line(), gang.again_line(), _took(), after, _before(), _sky()])


## …and whether she knows him, for a turn in which the two do not meet.
func _known_to() -> String:
	return " She knows him from the street." if g.known and g.known.book.has(str(cur.res)) else " She has never spoken with him."


## Nobody came: he is gone, and the story hears of it.
func _missed() -> void:
	var note := _note()
	var tried: bool = cur.kind == "threatened" and g.fight.ended == "left"
	var freed: bool = cur.kind == "threatened" and g.fight.ended in ["down", "gone", "talked", "fled"]
	if tried:
		note += "; she came up there, and went again while they still had him" if int(cur.get("many", 1)) > 1 else "; she came up there, and went again while the man still had him"
	elif freed:
		note += "; she freed him, and went without a word to him"
	if cur.kind == "lost":
		g._turn("do", "Leave the man calling in front of %s to himself." % cur.place,
			"hear a man call for help in the street in front of %s for several minutes, pointing up at its roof, and not go to him; now he has given up and gone" % cur.place,
			"It was %s, %s.%s %s was up on that roof. What became of it, and whether he knows that she heard him, is for the story to say.%s" % [cur.n, cur.text, _known_to(), str(cur.thing.his).capitalize(), _sky()])
	elif tried or freed:
		var man: String = cur.fled[0] if cur.has("fled") else g.fight.gang.who()
		var many: bool = int(cur.get("many", 1)) > 1
		g._turn("do", "Leave the man up on %s." % cur.on,
			"%s; now the calling has stopped" % ("go up to %s, where %s, fight for a while and go away again with nothing decided" % [cur.on, _by() + " had a man of the street cornered" if many else "one man had another cornered"] if tried else "%s up on %s, and go away without a word to the one she had freed" % ["free a man whom %s had cornered" % _by() if many or g.fight.ended in ["talked", "fled"] else "beat a man who had another cornered", cur.on]),
			"The one who had called was %s, %s.%s %s. What became of them is for the story to say.%s" % [cur.n, cur.text, _known_to(), ("The others were " if many else "The other was ") + man, _sky()])
	else:
		g._turn("do", "Leave the call for help from %s unanswered." % cur.on,
			"hear a man call for help from %s for several minutes and not go up to him; now the calling has stopped" % cur.on,
			"It was %s, %s – %s.%s Nobody came. What became of him that night, and whether he knows that she heard him, is for the story to say.%s" % [cur.n, cur.text, note, _known_to(), _sky()])
	counts.missed += 1
	book.append({"n": cur.n, "look": cur.text, "kind": cur.kind, "lot": cur.lot, "note": note, "end": "missed"})
	_save()
	if g.known:
		g.known.rescued(cur, "missed", note)
	_remove()
	wait = _rng.randf_range(180.0, 300.0)
	if g.day:
		g.day.call_over("missed")


## She lost the fight for him: the two are gone, and so is some of her money. The story hears of it when she comes round.
func beaten(man: Array, took: int) -> void: # (man: [who they were, how many, whether she knew one])
	if cur.is_empty():
		return
	var note := _note()
	var many: bool = int(man[1]) > 1
	var purse: String = ("They took %s from her, out of what she had on her." if many else "The man took %s from her, out of what she had on her.") % Work.yen(took) if took > 0 else "She had no money on her that %s could have taken." % ("they" if many else "he")
	g.work.say("Come round up on %s." % cur.on, "come round up on %s, alone: she had gone up to help a man whom %s had cornered there, fought %s with her bare fists, and lost" % [cur.on, _by() if many else "another", "them" if many else "that other man"],
		"%s gone. %s %s %s.%s The one she had come for was %s, %s.%s How badly she is hurt, who the %s and what became of them is for the story to say.%s" % ["All of them are" if many else "Both men are", purse, "They were" if many else "He was", man[0], man[2], cur.n, cur.text, _known_to(), "others were" if many else "other was", _sky()], "", true)
	counts["lost"] = int(counts.get("lost", 0)) + 1
	book.append({"n": cur.n, "look": cur.text, "kind": cur.kind, "lot": cur.lot, "note": note, "end": "lost"})
	_save()
	if g.known:
		g.known.rescued(cur, "lost", note)
	g._roof_seen(str(cur.lot)) # (that roof has had its moment in the story)
	_remove()
	wait = _rng.randf_range(180.0, 300.0)
	if g.day:
		if took > 0:
			g.day.night["robbed"] = int(g.day.night.get("robbed", 0)) + 1
		g.day.call_over("lost")


## She went to bed while he was still calling: he is gone, unanswered (the turn that tells of the night says so).
func drop_unanswered() -> void:
	if cur.is_empty() or cur.st != "calling":
		return
	var note := _note()
	counts.missed += 1
	book.append({"n": cur.n, "look": cur.text, "kind": cur.kind, "lot": cur.lot, "note": note, "end": "missed"})
	_save()
	if g.known:
		g.known.rescued(cur, "missed", note)
	_remove()
	if g.day:
		g.day.night["missed"] = int(g.day.night.get("missed", 0)) + 1


## Every step of the game (out in the town).
func tick(dt: float) -> void:
	if g.town == null or not g.native or (g.courses and g.courses.running()): # (a run against the clock: nobody calls meanwhile)
		return
	var linked: bool = Bridge.is_linked() and g.story.ready
	if cur.is_empty():
		if not on or (g.day and not g.day.can_call()): # (they call at night only, and only so many a night)
			return
		if linked:
			wait -= dt
			if wait < 40.0 and not asked: # (which of the names does the story have already? the page is asked: new customers get none of those)
				asked = true
				Bridge.names = FIRST + LAST
		if wait <= 0.0 and linked and g.zone == "street" and not g.story.waiting and g.down_t <= 0.0:
			asked = false
			var seen := next_lot
			var saw := next_kind
			next_lot = ""
			next_kind = ""
			if not (seen != "" and spawn(saw if saw != "" else ["stuck", "hurt"][_rng.randi() % 2], seen, true)) and not spawn(): # (Officer Hara saw a man up there, not one in the street)
				wait = 20.0
			elif g.day:
				g.day.called()
				if seen != "": # (she knew before he called: more time)
					cur.left = PATIENCE * 1.5
		return
	if not g.people.has(ID):
		return
	var node: Node3D = g.people[ID].node
	var fig: Figure = g.people[ID].fig
	var hp: Vector3 = g.hero.position
	var away: float = hp.distance_to(cur.pos)
	node.position = cur.pos # (he stays where he is)
	g.people[ID]["t"] = cur.pos
	var calling: bool = cur.st == "calling"
	var gang: Gang = g.fight.gang
	var held: bool = cur.kind == "threatened" and not g.fight.up().is_empty() and gang.esc != "with" # (the other man is still there)
	var runs: bool = cur.kind == "threatened" and not g.fight.up().is_empty() and gang.esc == "with"
	if fig:
		fig.cower = 1.0 if cur.kind == "afraid" or held else 0.0
		fig.floor_sit = 1.0 if cur.kind == "hurt" else 0.0
		fig.wave = 1.0 if calling and cur.kind in ["stuck", "lost"] and away > 3.0 else (0.45 if calling and cur.kind == "hurt" and away > 3.0 else 0.0)
		if runs:
			fig.cower = 0.0
			fig.wave = 0.0
			fig.fgt = "Fight_Run" if gang.pace > 0.4 else "Fight_Stand"
			fig.fgt_pace = gang.pace
			fig.fgt_len = 0.0
			fig.fgt_tired = 0.0
		elif cur.kind == "threatened": # (an arm up: look out)
			fig.wave = 1.0 if held and g.fight.warns > 0.0 else (0.45 if calling and not held and away > 3.0 else 0.0)
			if fig is VrmFigure: # (their files have nothing of the kind)
				fig.cower = 0.0
				fig.crouch = 0.0
				fig.wave = 0.0
				fig.fgt = ("Fight_Warn" if g.fight.warns > 0.0 else "Fight_Cower") if held else ""
			elif fig.fgt != "":
				fig.fgt = ""
			if held:
				var by: Vector3 = g.fight.up()[0].p - cur.pos
				cur.face = atan2(by.x, by.z)
	if cur.kind in ["hurt", "afraid"] or held or runs or away > 6.5:
		g.people[ID]["face"] = float(cur.face)
	if calling:
		if linked and not g.fight.on():
			cur.left -= dt
		_call_t -= dt if not g.fight.on() else 0.0
		if _call_t <= 0.0 and g.sound:
			_call_t = 4.2 + _rng.randf() * 1.2
			if not cur.has("fled") and g.fight.ended != "talked": g.sound.call_from(node)
		if cur.has("thing") and not cur.thing.shown and away < 9.0:
			cur.thing.shown = true
			g._flash("%s points up at the roof of %s: %s is up there." % [cur.n, cur.place, cur.thing.his], 6.0)
		var busy: bool = away < 15.0 or g.fight.on() or (cur.has("thing") and cur.thing.got)
		if cur.left <= 0.0 and not busy and linked and not g.busy():
			_missed()
	elif away > 30.0 and Time.get_ticks_msec() / 1000.0 - float(cur.met_at) > 20.0:
		_remove()
		wait = _rng.randf_range(180.0, 300.0)
		if g.day:
			g.day.call_over("met")


## The yellow mark: over him (or over what he lost) while it is in the picture, at its edge when it is not.
func mark(cam: Camera3D, panel_open: bool) -> void:
	var show: bool = not cur.is_empty() and cur.st == "calling" and g.zone == "street" and g.native and not (g.courses and g.courses.running())
	if not show:
		arrow.visible = false
		return
	var to: Vector3 = (cur.pos as Vector3) + Vector3(0, 2.3, 0)
	if cur.has("thing") and cur.thing.shown and not cur.thing.got:
		to = (cur.thing.pos as Vector3) + Vector3(0, 1.0, 0)
	var away: float = (g.hero.position as Vector3).distance_to(to)
	if away < 5.0 or g.fight.on():
		arrow.visible = false
		return
	var vs: Vector2 = g.get_viewport().get_visible_rect().size
	var w := vs.x - (574.0 if panel_open else 0.0)
	var mid := Vector2(w / 2.0, vs.y / 2.0)
	var sp := cam.unproject_position(to)
	var behind := cam.is_position_behind(to)
	if behind:
		sp = mid - (sp - mid)
	var m := 54.0
	var inside := not behind and sp.x > m and sp.x < w - m and sp.y > m and sp.y < vs.y - m - 40.0
	if not inside:
		var d := sp - mid
		if d.length() < 1.0:
			d = Vector2(0, 1)
		if behind:
			d = d.normalized() * 4000.0
		var k := minf((w / 2.0 - m) / maxf(absf(d.x), 0.001), (vs.y / 2.0 - m - 34.0) / maxf(absf(d.y), 0.001))
		sp = mid + d * minf(k, 1.0) if not behind else mid + d * k
		arrow.ang = d.angle()
	arrow.edge = not inside
	arrow.text = "%d m" % int(round(away))
	arrow.position = sp
	arrow.scale = Vector2.ONE * clampf(vs.y / 720.0, 1.0, 2.2)
	arrow.visible = true
	arrow.queue_redraw()


## (for tests)
func state() -> Dictionary:
	if cur.is_empty():
		return {"on": on, "st": "", "wait": snappedf(wait, 0.1), "c": counts.duplicate(), "book": book.size()}
	var p: Vector3 = cur.pos
	var out := {"on": on, "st": cur.st, "kind": cur.kind, "lot": cur.lot, "n": cur.n, "res": cur.res, "look": cur.text, "x": snappedf(p.x, 0.01), "y": snappedf(p.y, 0.01), "z": snappedf(p.z, 0.01),
		"left": snappedf(float(cur.left), 0.1), "c": counts.duplicate(), "book": book.size(), "mark": arrow.visible, "edge": arrow.edge}
	if cur.has("thing"):
		var t: Vector3 = cur.thing.pos
		out["thing"] = {"what": cur.thing.what, "got": cur.thing.got, "shown": cur.thing.shown, "x": snappedf(t.x, 0.01), "y": snappedf(t.y, 0.01), "z": snappedf(t.z, 0.01)}
	return out
