class_name Saves extends RefCounted
## What is kept between two evenings: days, money, what she is known for, whom she has met. It belongs to the story that is open in NovelAI (each has
## its own file); played without one, it is kept as well, and goes to the first story that has nothing yet.

const KEYS := ["day", "night_on", "morning", "talked", "_looked", "_level"]
const WORK := ["money", "worked_day", "shifts", "been", "seen", "last_job"]
const NIGHT := ["nights", "fights", "past"]

var g: Node
var dir := "user://street2d"    # "" nothing is kept (tests)
var id := ""


func _file(of: String) -> String:
	return "%s/%s.json" % [dir, "none" if of == "" else of.validate_filename().left(80)]


func write() -> void:
	if dir == "":
		return
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(dir))
	var f := FileAccess.open(_file(id), FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(data()))


func data() -> Dictionary:
	var d := {"v": 1, "main": {}, "work": {}, "night": {}, "known": {"p": g.traits.p, "day": g.traits.day, "got": g.traits.got}, "facts": g.story.facts, "met": g.story.met}
	for k in KEYS: d.main[k] = g.get(k)
	for k in WORK: d.work[k] = g.work.get(k)
	for k in NIGHT: d.night[k] = g.rescue.get(k)
	return d.duplicate(true)


func forget(of: String) -> void:
	if has(of):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(_file(of)))


func has(of: String) -> bool:
	return dir != "" and FileAccess.file_exists(_file(of))


## (whole numbers come back from the file as they went in)
static func _whole(v: Variant) -> Variant:
	if typeof(v) == TYPE_FLOAT and v == floorf(v):
		return int(v)
	if typeof(v) == TYPE_ARRAY:
		return v.map(_whole)
	if typeof(v) == TYPE_DICTIONARY:
		var o := {}
		for k in v:
			o[k] = _whole(v[k])
		return o
	return v


## True: there was something. (A file that cannot be read is left alone.)
func read(of: String) -> bool:
	id = of
	if not has(of):
		return false
	var d: Variant = JSON.parse_string(FileAccess.get_file_as_string(_file(of)))
	if typeof(d) != TYPE_DICTIONARY or typeof(d.get("main")) != TYPE_DICTIONARY:
		DirAccess.rename_absolute(ProjectSettings.globalize_path(_file(of)), ProjectSettings.globalize_path(_file(of) + ".broken"))
		return false
	put(d)
	return true


func put(raw: Dictionary) -> void:
	var d: Dictionary = _whole(raw)
	for q in [[g, KEYS, "main"], [g.work, WORK, "work"], [g.rescue, NIGHT, "night"]]:
		for k in q[1]:
			if d.get(q[2], {}).has(k):
				var v: Variant = d[q[2]][k]
				q[0].set(k, float(v) if k == "_level" else v)
	for t in Traits.ORDER:
		g.traits.p[t] = float(d.get("known", {}).get("p", {}).get(t, 0.0))
	g.traits.day = int(d.get("known", {}).get("day", 0))
	g.traits.got = d.get("known", {}).get("got", {})
	g.story.facts = d.get("facts", {})
	g.story.met = d.get("met", ["marcus", "hugo"])


## As on the first day.
func fresh() -> Dictionary:
	return {"main": {"day": 1, "night_on": false, "morning": true, "talked": {}, "_looked": {}, "_level": 0.0}, "work": {"money": Work.START, "worked_day": 0, "shifts": 0, "been": {}, "seen": {}, "last_job": ""},
		"night": {"nights": [], "fights": 0, "past": []}, "known": {}, "facts": {}, "met": ["marcus", "hugo"]}
