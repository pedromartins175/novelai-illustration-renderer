class_name Known
extends Node
## Who she knows, and what has passed between them – as far as the game saw it: how often they talked, that she
## got to him on a roof one night, that she serves him at work. The story is handed the latest of it whenever
## the two meet again, so that it can let them know each other. The men she helped at night are about in the
## street the next afternoons (six of them at most, the latest), and come in as customers; so do people of the
## street. Who calls for help at night is always someone of the town. (Before 0.40.2 those were strangers the game made up: the ones a
## story has already stay in it, no new ones come.)
## What there is between them (how far he trusts her, what he feels) is kept by bonds.gd, which also keeps this book
## with the story it belongs to; the list of people (K) is drawn by bond_view.gd.

const SPOTS := [Vector2(70.6, 24.0), Vector2(79.4, 45.6), Vector2(70.6, 60.2), Vector2(79.4, 82.4), Vector2(70.6, 92.6), Vector2(79.4, 56.4), Vector2(70.6, 78.2), Vector2(79.4, 28.6)]
const STREET_FOLK := ["tomas", "juno", "kazu", "noel", "mariko"] # people of the street who can be a customer
const NEVER_CALLS := ["daigo"]  # (Officer Hara is the one who sees them up there)

var g: Node
var book := {}                 # key → {n, look, text, kind, talks, notes: [{d, t}], back, at}
var hidden := {}               # people of the street who are somewhere else just now (id → true)
var out: Array = []            # ids of those who are about in the street this afternoon
var view: BondView
var _phase := ""
var _rng := RandomNumberGenerator.new()


func setup(game: Node, hud_root: Control) -> void:
	g = game
	_rng.randomize()
	view = BondView.new()
	view.k = self
	hud_root.add_child(view)


func _save() -> void:
	if g.bonds:
		g.bonds.touch()


## Another book was opened (another story): who is about in the street follows it.
func changed() -> void:
	_take_in()
	if _phase == "afternoon":
		_put_out()
	view.fill()


## The key someone is kept under: a person of the town by their id, anyone else by their name.
func key_for(id: String) -> String:
	var f: Dictionary = g.folk.get(id, {})
	return str(f.get("key", id))


func _entry(key: String, n: String, look: Dictionary, text: String, kind: String) -> Dictionary:
	if not book.has(key):
		book[key] = {"n": n, "look": look.duplicate(), "text": text, "kind": kind, "talks": 0, "notes": [], "back": false, "at": 0}
	return book[key]


func note(key: String, text: String) -> void:
	if not book.has(key):
		return
	var e: Dictionary = book[key]
	for i in range((e.notes as Array).size() - 1, -1, -1): # (the same again: only the latest time counts)
		if str(e.notes[i].t) == text:
			(e.notes as Array).remove_at(i)
	(e.notes as Array).append({"d": int(g.day.day), "t": text})
	while (e.notes as Array).size() > 8:
		(e.notes as Array).pop_front()
	e.at = int(g.day.day)
	_save()


## The latest that has passed between them, as the game knows it ("n" things at most; "" nothing).
func facts(key: String, n := 3) -> String:
	var parts := _parts(key, n)
	return "" if parts.is_empty() else "What has passed between her and %s so far, as a matter of fact: %s." % [book[key].n, "; ".join(parts)]


func _parts(key: String, n: int) -> Array:
	if not book.has(key) or n <= 0:
		return []
	var e: Dictionary = book[key]
	var parts: Array = []
	if int(e.talks) > 0:
		parts.append("they have talked %s before" % ("once" if int(e.talks) == 1 else "%d times" % int(e.talks)))
	var notes: Array = e.notes
	for nt in notes.slice(maxi(0, notes.size() - n)):
		var ago: int = int(g.day.day) - int(nt.d)
		parts.append("%s (%s)" % [nt.t, "today" if ago <= 0 else ("yesterday" if ago == 1 else "%d days ago" % ago)])
	return parts


## For the story, when the two meet: what they are to each other and what has passed ("" they never met).
func line(key: String, n := 3) -> String:
	if not book.has(key):
		return ""
	return (" " + g.bonds.relation(key) + " " + facts(key, n)).strip_edges(false)


## The same in a few words, for a list of several people.
func brief(key: String) -> String:
	if not book.has(key):
		return ""
	var parts := _parts(key, 1)
	return "; ".join([str(g.bonds.relation(key)).trim_suffix(".").to_lower().replace("they ", "she and he ")] + (parts.slice(-1) if not parts.is_empty() else []))


## Someone she has to do with is in the book from now on.
func meet(id: String) -> String:
	var f: Dictionary = g.folk.get(id, {})
	var key := key_for(id)
	if not f.is_empty():
		_entry(key, str(f.n), f.get("look", {}), str(f.get("text", f.get("about", ""))), str(f.get("kind", "resident"))) # ("text": who he is; a customer's "about" also says how far his order is just now)
	return key


## A talk with someone begins (E): counted.
func talked(id: String) -> void:
	if not g.folk.has(id):
		return
	var e: Dictionary = book[meet(id)]
	e.talks = int(e.talks) + 1
	e.at = int(g.day.day)
	_prune()
	_save()


## The book does not grow for ever: who was only served once, long ago, is forgotten.
func _prune() -> void:
	if book.size() <= 160:
		return
	var ks: Array = book.keys().filter(func(k): return str(book[k].kind) == "customer" and int(book[k].talks) == 0 and int(book[k].at) < int(g.day.day) and g.bonds.trust(k) == 0)
	ks.sort_custom(func(a, b): return int(book[a].at) < int(book[b].at))
	for k in ks.slice(0, book.size() - 140):
		book.erase(k)
		g.bonds.book.erase(k)


## She got to him at night (or did not).
func rescued(cur: Dictionary, how: String, note_text: String) -> void:
	var key := str(cur.res)
	_entry(key, str(cur.n), cur.look, str(g.folk[key].about) if g.folk.has(key) else str(cur.text), "resident")
	if how == "met":
		note(key, "one night she climbed up to him when he was %s%s" % [note_text, {"talked": " and talked them into letting him go", "got him away": " and got him away from them"}.get(str(cur.get("way", "")), " and drove them off with her fists" if int(cur.get("many", 1)) > 1 else " and drove the other man off with her fists") if str(cur.get("kind", "")) == "threatened" else ""])
		g.traits.did("rescue", str(cur.n))
		g.bonds.fact(key, "rescued", "you climbed up to him when he was %s" % note_text)
	elif how == "lost":
		note(key, "one night he was %s; she came up to help him and was beaten down herself" % note_text)
	else:
		note(key, "one night he was %s and called for help, and she did not come" % note_text)
		g.favours.bad("someone called for help and she did not get to him")
		g.bonds.fact(key, "left", "he called for help and you did not come")
	_save()


## She served him at work.
func served(c: Dictionary, place: String) -> void:
	var key: String = str(c.get("key", "n:" + str(c.n)))
	_entry(key, str(c.n), c.look, str(c.text), "customer")
	note(key, "she served him at %s, where she works" % place)
	g.bonds.fact(key, "served")
	g.traits.did("order", str(c.n))
	_prune()


## …or he waited in vain.
func unserved(c: Dictionary, place: String) -> void:
	var key: String = str(c.get("key", "n:" + str(c.n)))
	if book.has(key):
		note(key, "he waited too long at %s, where she works, and left without what he came for" % place)
		g.bonds.fact(key, "waited")


## The men she helped at night who are still about by day, the latest first.
func backs() -> Array:
	var ks: Array = []
	for k in book:
		if book[k].get("back", false):
			ks.append(k)
	ks.sort_custom(func(a, b): return int(book[a].get("helped", 0)) > int(book[b].get("helped", 0)))
	return ks


func hide(id: String) -> void:
	hidden[id] = true
	if g.folk.has(id):
		g.folk[id]["zone_was"] = g.folk[id].get("zone", "street")
		g.folk[id]["zone"] = "away"
	if g.people.has(id):
		(g.people[id].node as Node3D).visible = false


func unhide(id: String) -> void:
	hidden.erase(id)
	if g.folk.has(id) and g.folk[id].has("zone_was"):
		g.folk[id]["zone"] = g.folk[id].zone_was
		g.folk[id].erase("zone_was")
	if g.people.has(id):
		(g.people[id].node as Node3D).visible = true


func _free_folk() -> Array:
	var ids: Array = []
	for id in STREET_FOLK:
		if g.folk.has(id) and not hidden.has(id) and not g.dates.has(id) and str(g.folk[id].get("zone", "street")) == "street":
			ids.append(id)
	return ids


## Who comes in as the next customer: someone she helped at night, someone of the street, a customer of before –
## or {} (a new face). {key, n, look, text, res?}
func pick_customer(not_keys: Array) -> Dictionary:
	# (friends look in on her where she works, wherever they are otherwise; the closer the oftener)
	var pals: Array = []
	for k in book:
		var lv: int = g.bonds.trust(k)
		if lv < 2 or g.dates.has(k) or not_keys.has(k) or _is_out(k) or hidden.has(k) or (book[k].look as Dictionary).is_empty():
			continue
		if g.folk.has(k) and str(g.folk[k].get("zone", "street")) == str(g.work.orders.place): # (he is there anyway)
			continue
		for i in lv:
			pals.append(k)
	if not pals.is_empty() and _rng.randf() < 0.3:
		var p: String = pals[_rng.randi() % pals.size()]
		if g.folk.has(p):
			return {"key": p, "res": p, "n": g.folk[p].n, "look": g.folk[p].look, "text": str(g.folk[p].about)}
		return {"key": p, "n": book[p].n, "look": book[p].look, "text": book[p].text}
	var roll := _rng.randf()
	if roll < 0.35:
		var bs: Array = backs().filter(func(k): return not not_keys.has(k) and not _is_out(k))
		if not bs.is_empty():
			var k: String = bs[_rng.randi() % bs.size()]
			return {"key": k, "n": book[k].n, "look": book[k].look, "text": book[k].text}
	if roll < 0.55:
		var ids: Array = _free_folk().filter(func(i): return not not_keys.has(i))
		if not ids.is_empty():
			var id: String = ids[_rng.randi() % ids.size()]
			var f: Dictionary = g.folk[id]
			return {"key": id, "res": id, "n": f.n, "look": f.look, "text": str(f.about)}
	if roll < 0.8:
		var cs: Array = []
		for k in book:
			if str(book[k].kind) == "customer" and not not_keys.has(k) and not (book[k].look as Dictionary).is_empty():
				cs.append(k)
		if not cs.is_empty():
			var k2: String = cs[_rng.randi() % cs.size()]
			return {"key": k2, "n": book[k2].n, "look": book[k2].look, "text": book[k2].text}
	return {}


## Someone of the town who calls for help tonight ("" nobody is free): not one she stands by or talks with, or has plans with, and none of
## those who called last ("not_names") as long as there are others.
func pick_caller(not_names: Array) -> String:
	var ids: Array = []
	for id in g.folk:
		var f: Dictionary = g.folk[id]
		if str(f.get("job", "")) == "" or f.has("key") or id in NEVER_CALLS or hidden.has(id) or g.dates.has(id) or str(g.bonds.cur.get("key", "")) == id:
			continue
		if str(f.get("zone", "street")) == str(g.zone) and Vector2(float(f.x) - g.hero.position.x, float(f.z) - g.hero.position.z).length() < 25.0: # (he does not vanish before her eyes)
			continue
		ids.append(id)
	var others: Array = ids.filter(func(i): return not not_names.has(str(g.folk[i].n)))
	if not others.is_empty():
		ids = others
	return "" if ids.is_empty() else str(ids[_rng.randi() % ids.size()])


func _is_out(key: String) -> bool:
	for id in out:
		if str(g.folk.get(id, {}).get("key", "")) == key:
			return true
	return false


## The afternoon: up to three of those she helped are about in the street.
func _put_out() -> void:
	_take_in()
	var bs := backs().filter(func(q): return not g.dates.has(q))
	bs.shuffle()
	var spots: Array = SPOTS.duplicate()
	spots.shuffle()
	var listp: Array = g.last.get("people", [])
	for i in mini(3, bs.size()):
		var e: Dictionary = book[bs[i]]
		var p: Vector2 = spots[i]
		var id := "back.%d" % i
		var last_note: String = str((e.notes as Array)[-1].t) if not (e.notes as Array).is_empty() else "she helped him one night"
		g.folk[id] = {"id": id, "key": bs[i], "n": e.n, "x": p.x, "z": p.y, "y": Street.height(p.x, p.y), "zone": "street", "look": e.look, "kind": "rescued",
			"about": "%s; a man she helped at night not long ago (%s)" % [e.text, last_note], "where": "on %s, in the afternoon" % City.STREET}
		listp.append({"id": id, "n": e.n, "x": p.x / g.K, "y": p.y / g.KZ, "look": (e.look as Dictionary).duplicate(), "beast": "", "foe": false, "boss": false,
			"lore": true, "withYou": false, "goal": false, "free": true})
		out.append(id)
	g.last["people"] = listp
	if not out.is_empty():
		g._people_refresh()


func _take_in() -> void:
	if out.is_empty():
		return
	var listp: Array = g.last.get("people", [])
	for i in range(listp.size() - 1, -1, -1):
		if out.has(str(listp[i].get("id", ""))):
			listp.remove_at(i)
	for id in out:
		g.folk.erase(id)
	out = []
	g._people_refresh()


## The town was built anew: those who were about are put back.
func rebuild() -> void:
	var was := not out.is_empty()
	out = []
	if was or _phase == "afternoon":
		_put_out()
	for id in hidden.keys():
		hide(id)


func tick(_dt: float) -> void:
	view.signs_tick(_dt)
	var ph: String = g.day.phase
	if ph != _phase:
		_phase = ph
		if ph == "afternoon":
			_put_out()
		else:
			_take_in()


## K: who she knows.
func toggle() -> void:
	view.open(not view.visible)


func is_open() -> bool:
	return view != null and view.visible


## (for tests)
func state() -> Dictionary:
	var names: Array = []
	for id in out:
		names.append(str(g.folk[id].n))
	var bn: Array = []
	for k in backs():
		bn.append(str(book[k].n))
	return {"n": book.size(), "backs": bn, "out": names, "hidden": hidden.keys(), "open": view.visible, "text": view.plain() if view.visible else ""}
