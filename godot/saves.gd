class_name Saves
extends Node
## Saved games, and what belongs to which story. Her days, her work, the men she helped and the roofs she has been on are kept with
## the story that is open in NovelAI, in the same file as her people (bonds.gd); before 0.40.1 they went by her name alone, so that two
## stories with a heroine of one name shared them. A saved game is all of that at one moment, with where she stood and a small picture.
## The text of the story is NovelAI's: nothing here touches it.

const KINDS := ["days", "work", "rescues", "roofs", "bonds", "people", "dates", "traits", "fight", "favours"]
const AUTOS := 3               # so many of each kind that is made by itself are kept, for each story

var g: Node
var dir := "user://saves"
var settled := ""              # the story whose days are the ones that run
var _list: Array = []          # what is in the folder, newest first (read once)
var _read := false
var old_files := true          # what was kept by her name before 0.40.1 may be read


func setup(game: Node) -> void:
	g = game
	old_files = not g.test_mode or OS.get_cmdline_user_args().has("--byname")
	if g.test_mode and not OS.get_cmdline_user_args().has("--keep"):
		dir = "user://saves_test"
		DirAccess.make_dir_recursive_absolute(dir)
		for f in DirAccess.get_files_at(dir):
			DirAccess.remove_absolute(dir.path_join(f))
	DirAccess.make_dir_recursive_absolute(dir)


# ---- what belongs to the story ----
func _real() -> bool:
	return g.bonds != null and Bonds._real(g.bonds.sid)


## What the open story has of one kind; null: nothing is known of it (then it goes by her name, as it used to).
func part(kind: String) -> Variant:
	return g.bonds.store.get_value(g.bonds.sid, kind) if _real() and g.bonds.store.has_section_key(g.bonds.sid, kind) else null


## Keeps it with the story. False: no story is known, it has to go by her name.
func keep(kind: String, v: Variant) -> bool:
	if not _real():
		return false
	if settled == g.bonds.sid: # (until then what runs may be another's)
		g.bonds.store.set_value(g.bonds.sid, kind, v)
		g.bonds.touch()
	return true


func put_all() -> void:
	g.day._save()
	g.work._save()
	g.rescues._save()
	g._roofs_save()


## Another story was opened, or her name has come: its days are taken up. A story the window has never seen begins on day 1 –
## unless nothing under her name belongs to a story yet, then what there is becomes this one's.
func settle(nameless := false) -> void:
	if not _real():
		settled = ""
		return
	var b: Bonds = g.bonds
	if settled == b.sid or (str(g.hero_name) == "" and not nameless and part("days") == null):
		return
	settled = b.sid
	var of: Dictionary = Bonds._dict(b.store.get_value("roots", "days_of", {}))
	var who: String = str(g.hero_name) if str(g.hero_name) != "" else "-"
	if part("days") == null:
		if b.brand_new and str(of.get(who, "")) != "":
			for k in ["days", "work"]:
				b.store.set_value(b.sid, k, {})
			for k in ["rescues", "roofs"]:
				b.store.set_value(b.sid, k, [])
			_take_up()
		elif not b.brand_new and old_files:
			_take_up()
	else:
		_take_up()
	if not of.has(who):
		of[who] = b.sid
		b.store.set_value("roots", "days_of", of)
	put_all()


func _take_up() -> void:
	g.day.load_state()
	g.work.load_state()
	g.rescues.load_book()
	g._roofs_load()
	_shown()


func _shown() -> void:
	g.work.other_day()
	g.work.spots()
	g.known.changed()
	if not g.day.frozen:
		g.day._show()


# ---- a saved game ----
## Why the game cannot be saved just now ("": it can).
func why_not() -> String:
	if g.fight.on():
		return "Not in the middle of a fight."
	if not (g.dates.data.on as Dictionary).is_empty():
		return "Not while the two of you are out together."
	if g.pk != "" or not g.on_ground:
		return "Not in the air: when she stands on something."
	if g.courses.running():
		return "Not during a run."
	return ""


func snap(kind: String) -> Dictionary:
	var days: Dictionary = g.day.kept()
	if not g.rescues.cur.is_empty() and str(g.rescues.cur.get("st", "")) != "met": # (whoever is calling now calls again another time that night)
		days.calls_left = int(days.calls_left) + 1
		days.calls_made = maxi(0, int(days.calls_made) - 1)
	var data := {"days": days, "work": g.work.kept(), "rescues": g.rescues.book, "roofs": g.roofs_seen.keys(), "bonds": g.bonds.book, "people": g.known.book,
		"dates": g.dates.data, "traits": g.traits.data, "fight": g.fight.data, "favours": g.favours.data}
	return {"v": 1, "ver": Bridge.VERSION, "kind": kind, "when": int(Time.get_unix_time_from_system()), "hero": str(g.hero_name), "sid": str(g.bonds.sid), "data": data.duplicate(true),
		"at": {"zone": g.zone, "pos": g.hero.position, "heading": g.heading, "yaw": g.yaw, "pitch": g.pitch, "dist": g.dist, "from": (g.came_from as Dictionary).duplicate()},
		"line": "Day %d · %s · %s" % [g.day.day, g.day.weekday(), g.day.part_name().capitalize()],
		"more": "%s · %s%s" % [str(g.zones.get(g.zone, {}).get("name", City.STREET)), Work.yen(g.work.money),
			"" if g.known.book.is_empty() else " · knows %d %s" % [g.known.book.size(), "person" if g.known.book.size() == 1 else "people"]]}


## Writes it ("" goes into a file of its own; otherwise over that one). Gives the file's name, "" if it did not work.
func save(kind: String, file := "", pic: Image = null) -> String:
	return _write(snap(kind), file, pic)


func _write(s: Dictionary, file: String, pic: Image) -> String:
	if file == "":
		file = "%d-%d-%s.sav" % [int(s.when), randi() % 100000, str(s.kind)]
	if pic:
		s["pic"] = small(pic)
	var path := dir.path_join(file)
	var f := FileAccess.open(path + ".new", FileAccess.WRITE) # (never half a file)
	if f == null:
		return ""
	f.store_var(s)
	var bad := f.get_error() != OK
	f.close()
	if bad or DirAccess.rename_absolute(path + ".new", path) != OK:
		return ""
	_read = false
	return file


static func small(pic: Image) -> PackedByteArray:
	var p := pic.duplicate() as Image
	var w := mini(p.get_width(), p.get_height() * 16 / 9)
	p = p.get_region(Rect2i((p.get_width() - w) / 2, 0, w, w * 9 / 16))
	p.resize(320, 180, Image.INTERPOLATE_LANCZOS)
	p.convert(Image.FORMAT_RGB8)
	return p.save_jpg_to_buffer(0.86)


## Made by itself: "auto" each morning, "before" when a game is about to be replaced. Only the latest few are kept.
func auto(kind := "auto", pic: Image = null) -> String:
	if g.bonds.sid == "demo":
		return ""
	var file := save(kind, "", pic)
	var n := 0
	for s in list():
		if s.kind == kind and mine(s):
			n += 1
			if n > AUTOS:
				remove(s.file)
	return file


func add_pic(file: String, pic: Image) -> void:
	var s := read(file)
	if not s.is_empty() and pic:
		_write(s, file, pic)


func remove(file: String) -> void:
	DirAccess.remove_absolute(dir.path_join(file))
	_read = false


func read(file: String) -> Dictionary:
	var f := FileAccess.open(dir.path_join(file), FileAccess.READ)
	if f == null or f.get_length() < 8:
		return {}
	var v: Variant = f.get_var(false)
	if typeof(v) != TYPE_DICTIONARY or int(v.get("v", 0)) != 1 or typeof(v.get("data")) != TYPE_DICTIONARY or typeof(v.get("at")) != TYPE_DICTIONARY:
		return {}
	v["file"] = file
	return v


func list() -> Array:
	if not _read:
		_list = []
		for f in DirAccess.get_files_at(dir):
			if f.ends_with(".sav"):
				var s := read(f)
				if not s.is_empty():
					_list.append(s)
		_list.sort_custom(func(a, b): return a.when > b.when if a.when != b.when else a.file > b.file)
		_read = true
	return _list


## Whether a saved game belongs to the story that is open.
func mine(s: Dictionary) -> bool:
	if str(s.sid) == str(g.bonds.sid):
		return true
	return not Bonds._real(str(s.sid)) and str(s.hero) == str(g.hero_name)


## It can be loaded: it is this story's, or no story is open just now.
func can(s: Dictionary) -> bool:
	return mine(s) or not Bridge.is_linked()


func load_game(file: String) -> bool:
	var s := read(file)
	if s.is_empty() or not can(s):
		return false
	if not mine(s): # (no page is there to say whose story it is: the saved game says so)
		g.bonds._open(str(s.sid))
		if str(s.hero) != "" and str(s.hero) != str(g.hero_name):
			g.hero_name = str(s.hero)
			g._start_native() # (her name goes on her door)
	_put_in(s.data)
	var at: Dictionary = s.at
	g._stand_at(str(at.get("zone", "street")), at.get("pos", City.START), at)
	return true


## The game of this story begins anew: day 1, and nobody knows her.
func new_game() -> void:
	_put_in({})
	g._stand_at("street", City.START, {})


func _put_in(d: Dictionary) -> void:
	_quiet()
	var b: Bonds = g.bonds
	var had: Dictionary = b.book.duplicate(true)
	var her := str(g.traits.data.get("lore", ""))
	var all := {}
	for k in KINDS:
		var v: Variant = d.get(k)
		if k in ["rescues", "roofs"]:
			all[k] = (v as Array).duplicate(true) if typeof(v) == TYPE_ARRAY else []
		else:
			all[k] = Bonds._dict(v)
	# (what the Lorebook has does not go back by itself: each entry is written anew where it says something else)
	for k in all.bonds:
		all.bonds[k]["lore"] = str(had.get(k, {}).get("lore", ""))
	for k in had:
		if str(had[k].get("lore", "")) == "" and not had[k].get("secret", false):
			continue
		if not all.bonds.has(k):
			all.bonds[k] = Bonds._fresh()
		all.bonds[k]["lore"] = str(had[k].get("lore", ""))
		all.bonds[k]["secret"] = bool(had[k].get("secret", false)) or bool(all.bonds[k].get("secret", false))
	if her != "" or not (all.traits as Dictionary).is_empty():
		all.traits["lore"] = her
	if b.sid == "": # (no page yet, and nothing under any name)
		b.sid = "hero:" + b._who()
	for k in KINDS:
		b.store.set_value(b.sid, k, all[k])
	settled = b.sid if _real() else ""
	b.brand_new = false
	b._open(b.sid, false)
	g.day.take(all.days)
	g.work.take(all.work)
	g.rescues.book = (all.rescues as Array).duplicate(true)
	g.roofs_seen = {}
	for id in all.roofs:
		g.roofs_seen[str(id)] = true
	_shown()
	put_all()
	b._write()


## Everything that is going on just now is over, and nothing is told of it.
func _quiet() -> void:
	g.courses.stop("")
	if not g.rescues.cur.is_empty():
		g.rescues._remove()
	g.work.orders.drop_all()
	g.work.shift = {}
	g.work.queue.clear()
	g.favours.ride = ""
	Bridge.events = Bridge.events.filter(func(e): return not str(e.get("t", "")) in ["turn", "continue"])
	g.story.waiting = false
	g.story["stalled"] = false
	if g.known.is_open():
		g.known.toggle()
	g.dates.board.shut()


## What was kept under one story turns out to be another's (bonds.gd, _rooted).
func moved(was: String, to: String) -> void:
	var b: Bonds = g.bonds
	var of: Dictionary = Bonds._dict(b.store.get_value("roots", "days_of", {}))
	var ran := false
	for who in of:
		if str(of[who]) == was:
			of[who] = to
			ran = true
	b.store.set_value("roots", "days_of", of)
	b.brand_new = false
	settled = ""
	if ran and part("days") == null: # (what runs is this story's own, only under its other name until now)
		settled = to
		put_all()
	else:
		settle(true)


func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_CLOSE_REQUEST and g:
		put_all()
