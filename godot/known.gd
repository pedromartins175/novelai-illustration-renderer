class_name Known
extends Node
## Who she knows, and what has passed between them – as far as the game saw it: how often they talked, that she
## got to him on a roof one night, that she serves him at work. The story is handed the latest of it whenever
## the two meet again, so that it can let them know each other. The men she helped at night are about in the
## street the next afternoons (six of them at most, the latest), and come in as customers; so do people of the
## street; and now and then it is one of those who calls for help at night.

const SPOTS := [Vector2(70.6, 24.0), Vector2(79.4, 45.6), Vector2(70.6, 60.2), Vector2(79.4, 82.4), Vector2(70.6, 92.6), Vector2(79.4, 56.4), Vector2(70.6, 78.2), Vector2(79.4, 28.6)]
const STREET_FOLK := ["tomas", "juno", "kazu", "noel", "mariko"] # people of the street who can be a customer, or call at night
const BACK := 6

var g: Node
var book := {}                 # key → {n, look, text, kind, talks, notes: [{d, t}], back, at}
var hidden := {}               # people of the street who are somewhere else just now (id → true)
var out: Array = []            # ids of those who are about in the street this afternoon
var panel: PanelContainer
var list: RichTextLabel
var _phase := ""
var _count := 0
var _rng := RandomNumberGenerator.new()


func setup(game: Node, hud_root: Control) -> void:
	g = game
	_rng.randomize()
	panel = PanelContainer.new()
	panel.add_theme_stylebox_override("panel", g._panel(Color(0.05, 0.07, 0.11, 0.94)))
	panel.set_anchors_preset(Control.PRESET_CENTER)
	panel.custom_minimum_size = Vector2(640, 460)
	panel.position = Vector2(-320, -230)
	panel.visible = false
	panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	list = RichTextLabel.new()
	list.bbcode_enabled = true
	list.scroll_active = true
	list.add_theme_font_size_override("normal_font_size", 17)
	list.add_theme_font_size_override("bold_font_size", 18)
	panel.add_child(list)
	hud_root.add_child(panel)
	load_state()


func _file() -> String:
	return "user://lantern_people.cfg"


func _who() -> String:
	return str(g.hero_name) if str(g.hero_name) != "" else "-"


func load_state() -> void:
	book = {}
	if g.test_mode:
		return
	var cfg := ConfigFile.new()
	if cfg.load(_file()) == OK:
		var s: Variant = cfg.get_value("people", _who(), {})
		if typeof(s) == TYPE_DICTIONARY:
			book = s


func _save() -> void:
	if g.test_mode:
		return
	var cfg := ConfigFile.new()
	cfg.load(_file())
	cfg.set_value("people", _who(), book)
	cfg.save(_file())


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
	(e.notes as Array).append({"d": int(g.day.day), "t": text})
	while (e.notes as Array).size() > 8:
		(e.notes as Array).pop_front()
	e.at = int(g.day.day)
	_save()


## For the story, when the two meet again: what the game knows has passed between them ("" nothing yet).
func line(key: String) -> String:
	if not book.has(key):
		return ""
	var e: Dictionary = book[key]
	var parts: Array = []
	if int(e.talks) > 0:
		parts.append("they have talked %s before" % ("once" if int(e.talks) == 1 else "%d times" % int(e.talks)))
	var notes: Array = e.notes
	for nt in notes.slice(maxi(0, notes.size() - 3)):
		var ago: int = int(g.day.day) - int(nt.d)
		parts.append("%s (%s)" % [nt.t, "today" if ago <= 0 else ("yesterday" if ago == 1 else "%d days ago" % ago)])
	if parts.is_empty():
		return ""
	return " What has passed between her and %s so far, as a matter of fact: %s." % [e.n, "; ".join(parts)]


## She talked with someone (E): counted, with the place.
func talked(id: String) -> void:
	var f: Dictionary = g.folk.get(id, {})
	if f.is_empty():
		return
	var key := key_for(id)
	var e := _entry(key, str(f.n), f.get("look", {}), str(f.get("text", f.get("about", ""))), str(f.get("kind", "resident"))) # ("text": who he is; a customer's "about" also says how far his order is just now)
	e.talks = int(e.talks) + 1
	e.at = int(g.day.day)
	_save()


## She got to him at night (or did not, and it was someone she knows).
func rescued(cur: Dictionary, how: String, note_text: String) -> void:
	var key: String = str(cur.res) if cur.has("res") else "n:" + str(cur.n)
	if how == "missed" and not book.has(key):
		return # (a stranger nobody came for: he is not seen again)
	var e := _entry(key, str(cur.n), cur.look, str(cur.text), "resident" if cur.has("res") else "rescued")
	if how == "met":
		note(key, "one night she climbed up to him when he was %s" % note_text)
		if not cur.has("res"):
			e.back = true
			e.kind = "rescued"
			e["helped"] = book.size() * 1000 + int(Time.get_ticks_msec() / 100) % 1000000 + _count # (the order they were helped in)
			_count += 1000000
			var bs: Array = backs()
			while bs.size() > BACK: # (six at most are about by day: the one longest ago is not seen any more)
				book[bs.pop_back()].back = false
	else:
		note(key, "one night he was %s and called for help, and she did not come" % note_text)
	_save()


## She served him at work.
func served(c: Dictionary, place: String) -> void:
	var key: String = str(c.get("key", "n:" + str(c.n)))
	_entry(key, str(c.n), c.look, str(c.text), "customer")
	note(key, "she served him at %s, where she works" % place)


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
		if g.folk.has(id) and not hidden.has(id) and str(g.folk[id].get("zone", "street")) == "street":
			ids.append(id)
	return ids


## Who comes in as the next customer: someone she helped at night, someone of the street, a customer of before –
## or {} (a new face). {key, n, look, text, res?}
func pick_customer(not_keys: Array) -> Dictionary:
	var roll := _rng.randf()
	if roll < 0.35:
		var bs: Array = backs().filter(func(k): return not not_keys.has(k) and not _is_out(k))
		if not bs.is_empty():
			var k: String = bs[_rng.randi() % bs.size()]
			return {"key": k, "n": book[k].n, "look": book[k].look, "text": book[k].text}
	elif roll < 0.55:
		var ids: Array = _free_folk().filter(func(i): return not not_keys.has(i))
		if not ids.is_empty():
			var id: String = ids[_rng.randi() % ids.size()]
			var f: Dictionary = g.folk[id]
			return {"key": id, "res": id, "n": f.n, "look": f.look, "text": str(f.about)}
	elif roll < 0.8:
		var cs: Array = []
		for k in book:
			if str(book[k].kind) == "customer" and not not_keys.has(k) and not (book[k].look as Dictionary).is_empty():
				cs.append(k)
		if not cs.is_empty():
			var k2: String = cs[_rng.randi() % cs.size()]
			return {"key": k2, "n": book[k2].n, "look": book[k2].look, "text": book[k2].text}
	return {}


## Someone of the street who calls for help tonight ("" nobody free).
func pick_caller() -> String:
	var ids := _free_folk()
	return "" if ids.is_empty() else str(ids[_rng.randi() % ids.size()])


func _is_out(key: String) -> bool:
	for id in out:
		if str(g.folk.get(id, {}).get("key", "")) == key:
			return true
	return false


## The afternoon: up to three of those she helped are about in the street.
func _put_out() -> void:
	_take_in()
	var bs := backs()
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
	var ph: String = g.day.phase
	if ph != _phase:
		_phase = ph
		if ph == "afternoon":
			_put_out()
		else:
			_take_in()


## K: who she knows.
func toggle() -> void:
	panel.visible = not panel.visible
	if not panel.visible:
		return
	var ks: Array = book.keys()
	ks.sort_custom(func(a, b): return int(book[a].at) > int(book[b].at))
	var t := "[b]People you know[/b]   [color=#8a93a8](K closes)[/color]\n"
	if ks.is_empty():
		t += "\nNobody yet. Talk to people (E), work, answer a call at night."
	for k in ks:
		var e: Dictionary = book[k]
		var what: String = {"resident": str(g.folk.get(k, {}).get("job", "of the street")), "rescued": "helped at night", "customer": "customer"}.get(str(e.kind), "")
		t += "\n[b][color=#ffe08a]%s[/color][/b]  [color=#8a93a8]%s · talked %d×[/color]" % [e.n, what, int(e.talks)]
		var notes: Array = e.notes
		for nt in notes.slice(maxi(0, notes.size() - 3)):
			t += "\n    day %d: %s" % [int(nt.d), nt.t]
	list.text = t


## (for tests)
func state() -> Dictionary:
	var names: Array = []
	for id in out:
		names.append(str(g.folk[id].n))
	var bn: Array = []
	for k in backs():
		bn.append(str(book[k].n))
	return {"n": book.size(), "backs": bn, "out": names, "hidden": hidden.keys(), "open": panel.visible, "text": list.text if panel.visible else ""}
