class_name Work
extends Node
## A job, and money. One of four places of the street takes you on (E at its counter); in the morning you work a
## short shift there: four things to do, two of them for a customer who has a name. The shift is told to the story
## in one turn. Not turning up is told too. The shift pays; the rent goes off every Sunday; a bowl of ramen, a
## drink, the bath and the like cost a little. No job, no shift: then the morning is your own.

const JOBS := {
	"mart": {"as": "at the till and the shelves of Mimasu Mart, the convenience store", "desk": Vector2(8.5, 7.3), "tasks": [
		["cust", "Serve %s at the till", Vector2(9.0, 4.6), "served %s at the till"],
		["point", "Restock the shelves", Vector2(3.4, 6.9), "restocked the shelves"],
		["cust", "Serve %s at the till", Vector2(9.0, 5.8), "served %s at the till"],
		["point", "Mop the floor by the door", Vector2(6.0, 7.5), "mopped the floor"]]},
	"ramen": {"as": "in the small dining room of Kumo Ramen, taking orders and carrying bowls for Goro Kumo, the cook", "desk": Vector2(6.9, 3.2), "tasks": [
		["cust", "Take %s's order", Vector2(2.0, 4.2), "took the order of %s"],
		["point", "Fetch the bowls from the kitchen", Vector2(6.9, 1.5), "carried the bowls out from the kitchen"],
		["cust", "Bring %s his bowl", Vector2(4.8, 4.2), "brought %s his bowl"],
		["point", "Wipe down the table", Vector2(2.3, 5.0), "wiped down the tables"]]},
	"laundry": {"as": "as the attendant of Awa Coin Laundry", "desk": Vector2(10.6, 2.3), "tasks": [
		["cust", "Help %s with a machine", Vector2(2.3, 2.6), "helped %s with a machine that would not start"],
		["point", "Empty the lint traps of the dryers", Vector2(5.3, 1.6), "emptied the lint traps of the dryers"],
		["cust", "Give %s change for the machines", Vector2(8.1, 2.0), "gave %s change for the machines"],
		["point", "Fold the forgotten washing", Vector2(5.2, 5.6), "folded washing someone had forgotten"]]},
	"bar": {"as": "in the dining room of Blue Hour Bar, which serves lunch before it becomes a bar at night", "desk": Vector2(9.7, 3.7), "tasks": [
		["point", "Lay the tables", Vector2(7.5, 6.9), "laid the tables"],
		["cust", "Serve %s his lunch", Vector2(12.4, 5.4), "served %s his lunch"],
		["point", "Polish the glasses at the end of the counter", Vector2(9.7, 2.3), "polished the glasses"],
		["cust", "Take %s's order", Vector2(6.0, 5.6), "took the order of %s"]]},
}
const PAY := 6000
const BONUS := 1500
const PER_TASK := 1500
const RENT := 18000
const START := 12000
# what the things you can do for money cost (by the id of what E does there)
const PRICES := {"ramen.order": 900, "bar.counter": 700, "mart.fridge": 160, "arcade.fight": 100, "arcade.crane": 200, "karaoke.room": 1200,
	"karaoke.drinks": 300, "sento.bath": 500, "sento.milk": 150, "laundry.wash": 400, "st.drink": 150, "st.yatai": 600, "st.fortune": 100, "st.pray": 10}
const CID := "customer"

var g: Node
var job := ""
var money := START
var debt := 0
var misses := 0                # mornings not worked, this week
var worked_day := 0            # the last day a shift was worked
var shifts := 0
var shift := {}                # the shift that is on: {i, done: [..], names: [..]}
var queue: Array = []          # turns for the story that wait for it to be free: [text, event, about]
var _marker: Node3D
var _start: Node3D             # the circle where work begins (or where you ask for some)
var _start_tag: Label3D
var _leaving := false


func setup(game: Node) -> void:
	g = game
	load_state()


func _file() -> String:
	return "user://lantern_work.cfg"


func _who() -> String:
	return str(g.hero_name) if str(g.hero_name) != "" else "-"


func load_state() -> void:
	job = ""
	money = START
	debt = 0
	misses = 0
	worked_day = 0
	shifts = 0
	if g.test_mode:
		return
	var cfg := ConfigFile.new()
	if cfg.load(_file()) == OK:
		var s: Variant = cfg.get_value("work", _who(), {})
		if typeof(s) == TYPE_DICTIONARY and s.has("money"):
			job = str(s.get("job", "")) if JOBS.has(str(s.get("job", ""))) else ""
			money = int(s.money)
			debt = int(s.get("debt", 0))
			misses = int(s.get("misses", 0))
			worked_day = int(s.get("worked_day", 0))
			shifts = int(s.get("shifts", 0))


func _save() -> void:
	if g.test_mode:
		return
	var cfg := ConfigFile.new()
	cfg.load(_file())
	cfg.set_value("work", _who(), {"job": job, "money": money, "debt": debt, "misses": misses, "worked_day": worked_day, "shifts": shifts})
	cfg.save(_file())


static func yen(n: int) -> String:
	var s := str(absi(n))
	var out := ""
	while s.length() > 3:
		out = "," + s.right(3) + out
		s = s.left(s.length() - 3)
	return ("-" if n < 0 else "") + "¥" + s + out


func purse() -> String:
	return yen(money) + ((" (owes %s)" % yen(debt)) if debt > 0 else "")


func place_name(id: String) -> String:
	return str(City.lot(id).get("n", "the place"))


func on_shift() -> bool:
	return not shift.is_empty()


func worked_today() -> bool:
	return worked_day == int(g.day.day)


## What E does at the counter of each of the four places (the game's list of such things was made anew).
func spots() -> void:
	for i in range(g.spots.size() - 1, -1, -1):
		if str(g.spots[i].get("id", "")).begins_with("work."):
			g.spots.remove_at(i)
	for id in JOBS:
		if not g.rooms.rooms.has(id):
			continue
		var o: Vector3 = (g.rooms.rooms[id] as Node3D).position
		var d: Vector2 = JOBS[id].desk
		g.spots.append({"id": "work.desk." + str(id), "zone": id, "pos": o + Vector3(d.x, 0, d.y), "r": 1.3, "kind": "job", "place": id, "label": ""})
	if on_shift():
		_task_show()


## What the counter offers just now ("" nothing).
func desk_label(place: String) -> String:
	if on_shift():
		return ""
	if job != place:
		return "E · Ask for work here" if job == "" else "E · Ask for work here (and leave %s)" % place_name(job)
	if g.day.phase != "morning":
		return ""
	if g.day.day_off():
		return "E · (Sunday: your day off)"
	if worked_today():
		return ""
	return "E · Start your shift"


## E at the counter.
func desk(place: String) -> void:
	var label := desk_label(place)
	if label == "" or label.begins_with("E · ("):
		return
	if job != place:
		if g.story.waiting and Bridge.is_linked():
			g._flash("The story is still being written – a moment, then E again.", 3.0)
			return
		var old := job
		job = place
		_save()
		var first: String = "this very morning" if g.day.phase == "morning" and not g.day.day_off() else "tomorrow morning"
		g._turn("do", "Ask for work at %s." % place_name(place),
			"ask at %s whether they have work for her, and be taken on: the morning shift, %s, starting %s" % [place_name(place), str(JOBS[place]["as"]), first],
			"%sThe pay is %s a morning. Who takes her on, what they make of her and how the talk goes is for the story to say." % [("Until now she worked at %s; she leaves that job for this one. " % place_name(old)) if old != "" else "", yen(PAY)])
		g._flash("You work at %s now: the morning shift (E here in the morning)." % place_name(place), 6.0)
		return
	_begin()


func _begin() -> void:
	var names: Array = []
	shift = {"i": 0, "done": [], "names": names, "place": job}
	g._flash("Your shift at %s: four things to do. Follow the yellow mark." % place_name(job), 5.0)
	_task_show()


func _tasks() -> Array:
	return JOBS[str(shift.place)].tasks


func _origin() -> Vector3:
	return (g.rooms.rooms[str(shift.place)] as Node3D).position


func prompt() -> String:
	if not on_shift() or not shift.has("cust"):
		return ""
	return "E · " + str(_tasks()[int(shift.i)][1]) % str(shift.cust.n)


func _clear_task() -> void:
	for i in range(g.spots.size() - 1, -1, -1):
		if str(g.spots[i].get("id", "")) == "work.task":
			g.spots.remove_at(i)
	if _marker and is_instance_valid(_marker):
		_marker.queue_free()
	_marker = null


## Puts the next thing to do into the room: a customer who comes in, or a mark on the floor.
func _task_show() -> void:
	_clear_task()
	if not on_shift() or int(shift.i) >= _tasks().size():
		return
	var tk: Array = _tasks()[int(shift.i)]
	var o := _origin()
	var at := o + Vector3((tk[2] as Vector2).x, 0, (tk[2] as Vector2).y)
	if str(tk[0]) == "cust":
		if _leaving or g.people.has(CID): # (the one before him is still on his way out: he is gone now)
			_cust_gone()
		if not shift.has("cust"):
			var seen: Array = shift.get("keys", [])
			var kn: Dictionary = g.known.pick_customer(seen) if g.known else {}
			if kn.is_empty():
				var me: Dictionary = g.rescues._look()
				kn = {"n": g.rescues._name(), "look": me.look, "text": me.text}
				kn["key"] = "n:" + str(kn.n)
			elif kn.has("res"): # (someone of the street: he is not at his usual place meanwhile)
				g.known.hide(str(kn.res))
			seen.append(str(kn.key))
			shift["keys"] = seen
			shift["cust"] = kn
		_cust_put(at, true)
	else:
		_marker = Node3D.new()
		var mi := MeshInstance3D.new()
		var tm := TorusMesh.new()
		tm.inner_radius = 0.42
		tm.outer_radius = 0.5
		mi.mesh = tm
		var mat := StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color = Color("ffcf4a")
		mi.material_override = mat
		mi.position.y = 0.05
		_marker.add_child(mi)
		var tag: Label3D = g._name_label("!", Color("ffcf4a"), 1.5, 80)
		_marker.add_child(tag)
		_marker.position = at
		g.people_root.add_child(_marker)
		g.spots.append({"id": "work.task", "zone": str(shift.place), "pos": at, "r": 1.3, "kind": "work", "label": "E · " + str(tk[1])})


func _cust_put(at: Vector3, calling: bool) -> void:
	var c: Dictionary = shift.cust
	var fresh: bool = not g.people.has(CID)
	g.folk[CID] = {"id": CID, "key": str(c.key), "kind": "customer", "n": c.n, "x": at.x, "z": at.z, "y": at.y, "zone": str(shift.place), "look": c.look,
		"about": "%s, a customer at %s this morning" % [c.text, place_name(str(shift.place))], "where": "inside " + place_name(str(shift.place))}
	var list: Array = g.last.get("people", [])
	for i in range(list.size() - 1, -1, -1):
		if str(list[i].get("id", "")) == CID:
			list.remove_at(i)
	list.append({"id": CID, "n": c.n, "x": at.x / g.K, "y": at.z / g.KZ, "look": (c.look as Dictionary).duplicate(), "beast": "", "foe": false, "boss": false,
		"lore": false, "withYou": false, "goal": calling, "free": true})
	g.last["people"] = list
	g._people_refresh()
	if fresh and g.people.has(CID): # (he comes in by the door)
		(g.people[CID].node as Node3D).position = g.zones[str(shift.place)].spawn


func _cust_gone() -> void:
	if g.known:
		for id in g.known.hidden.keys(): # (someone of the street who was the customer is back at his place)
			if g.rescues == null or g.rescues.cur.is_empty() or str(g.rescues.cur.get("res", "")) != str(id):
				g.known.unhide(str(id))
	g.folk.erase(CID)
	var list: Array = g.last.get("people", [])
	for i in range(list.size() - 1, -1, -1):
		if str(list[i].get("id", "")) == CID:
			list.remove_at(i)
	g._people_refresh()
	_leaving = false


## E on the customer. False: he is not what the shift is about just now.
func serve() -> bool:
	if not on_shift() or not shift.has("cust") or _leaving:
		return false
	_done()
	return true


## E on the mark on the floor.
func task() -> void:
	if on_shift() and not shift.has("cust"):
		_done()


func _done() -> void:
	var tk: Array = _tasks()[int(shift.i)]
	if shift.has("cust"):
		(shift.done as Array).append(str(tk[3]) % str(shift.cust.n))
		var before: String = g.known.line(str(shift.cust.key)).strip_edges() if g.known else ""
		(shift.names as Array).append("%s is %s%s" % [shift.cust.n, shift.cust.text, (" (" + before.trim_suffix(".") + ")") if before != "" else ""])
		if g.known:
			g.known.served(shift.cust, place_name(str(shift.place)))
		shift["res_out"] = str(shift.cust.get("res", ""))
		# (served: he goes out by the door)
		var door: Vector3 = g.zones[str(shift.place)].spawn
		shift.cust["out"] = true
		_leaving = true
		_cust_put(door + Vector3(0, 0, 0.6), false)
		shift["gone"] = shift.cust
		shift.erase("cust")
	else:
		(shift.done as Array).append(str(tk[3]))
	shift.i = int(shift.i) + 1
	if g.sound:
		g.sound._play("ring", 0.35, 1.0 + 0.05 * int(shift.i), 0.0)
	if int(shift.i) >= _tasks().size():
		_end(true)
	else:
		g._flash("%d of %d done." % [int(shift.i), _tasks().size()], 2.5)
		_task_show()


static func _join(parts: Array) -> String:
	if parts.size() <= 1:
		return "" if parts.is_empty() else str(parts[0])
	return ", ".join(parts.slice(0, parts.size() - 1)) + " and " + str(parts[parts.size() - 1])


## The shift is over: all done, or she walked out, or the morning ran out.
func _end(all_done: bool, why := "") -> void:
	var n: int = (shift.done as Array).size()
	var total: int = _tasks().size()
	var pay: int = (PAY + BONUS) if all_done else n * PER_TASK
	var place := str(shift.place)
	money += pay
	worked_day = int(g.day.day)
	shifts += 1
	var did := _join(shift.done) if n > 0 else "nothing of what there was to do"
	var who := (" " + ". ".join(shift.names) + ".") if not (shift.names as Array).is_empty() else ""
	var how := "She did everything there was to do" if all_done else ("She left with the work half done (%d of %d things)%s" % [n, total, why])
	say("Work the morning shift at %s." % place_name(place),
		"work her morning shift %s: she %s" % [str(JOBS[place]["as"]), did],
		"%s and is paid %s; she has %s now.%s What the customers wanted, what was said and whether anything out of the ordinary happened is for the story to say." % [how, yen(pay), purse(), who])
	_clear_task()
	if shift.has("cust"):
		_cust_gone()
	shift = {}
	_save()
	g._flash("Shift over: %s. You have %s." % [("+" + yen(pay)), purse()], 6.0)
	if g.day.phase == "morning":
		g.day._begin("afternoon")


## A turn for the story, as soon as it is free to take one.
func say(text: String, event: String, about: String) -> void:
	queue.append([text, event, about])


## The morning is over (the clock says so).
func morning_over() -> void:
	if on_shift():
		_end(false, ", because the morning was over")
		return
	if job == "" or worked_today() or g.day.day_off():
		return
	misses += 1
	_save()
	var risk := " It is the third morning this week she has not come: her job there is in danger now. Whether she loses it is for the story to say." if misses >= 3 else ""
	say("Not go to work at %s." % place_name(job),
		"not turn up for her morning shift at %s" % place_name(job),
		"She works there %s, and this morning she did not come; no pay for today. It is the %s time this week.%s What they think of it there, and what she did instead, is for the story to say." % [str(JOBS[job]["as"]), ["first", "second", "third", "fourth", "fifth", "sixth"][mini(misses, 6) - 1], risk])
	g._flash("You did not go to work today: no pay.", 5.0)


## A new morning: a new week on Monday, the rent on Sunday.
func new_day() -> void:
	if (int(g.day.day) - 1) % 7 == 0:
		misses = 0
	if g.day.day_off():
		if money >= RENT:
			money -= RENT
			g._flash("Sunday: the rent, %s, is paid. You have %s." % [yen(RENT), purse()], 6.0)
		else:
			var short := RENT - money
			debt += short
			money = 0
			say("Fail to pay the rent in full.", "not have enough money for this week's rent",
				"The rent of her small house is %s a week, due on Sunday. She is %s short this week and owes %s in all now. Who she owes it to and what they do about it is for the story to say." % [yen(RENT), yen(short), yen(debt)])
			g._flash("Sunday: the rent is %s – you are %s short. It is owed now." % [yen(RENT), yen(short)], 7.0)
	_save()


## Something that costs money is about to be done: true if it is paid (or free).
func pay_for(spot_id: String) -> bool:
	if not PRICES.has(spot_id):
		return true
	var p: int = PRICES[spot_id]
	if money < p:
		g._flash("That costs %s – you have %s." % [yen(p), purse()], 4.0)
		return false
	money -= p
	_save()
	return true


func price_note(spot_id: String) -> String:
	return (" She pays %s for it." % yen(int(PRICES[spot_id]))) if PRICES.has(spot_id) else ""


## Where the circle is just now and what it says: at the counter where your shift starts, at the door of that place
## while you are still in the street; without a job, at the counters that would take you on. Empty: nowhere.
func start_at() -> Dictionary:
	var z := str(g.zone)
	if on_shift() or g.day == null:
		return {}
	if job == "":
		if JOBS.has(z):
			return {"pos": _desk_pos(z), "text": "Ask for work"}
		return {}
	if g.day.phase != "morning" or g.day.day_off() or worked_today():
		return {}
	if z == job:
		return {"pos": _desk_pos(z), "text": "Start work"}
	if z == "street" and g.town.doors.has(job):
		var p: Vector3 = g.town.doors[job]
		return {"pos": Vector3(p.x, Street.height(p.x, p.z), p.z), "text": "Your work"}
	return {}


func _desk_pos(place: String) -> Vector3:
	var d: Vector2 = JOBS[place].desk
	return (g.rooms.rooms[place] as Node3D).position + Vector3(d.x, 0, d.y)


func _start_show() -> void:
	var at := start_at()
	if at.is_empty():
		if _start:
			_start.visible = false
		return
	if _start == null or not is_instance_valid(_start):
		_start = Node3D.new()
		for k in 2: # (a filled circle, and its rim)
			var mi := MeshInstance3D.new()
			var m := StandardMaterial3D.new()
			m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
			if k == 0:
				var cy := CylinderMesh.new()
				cy.top_radius = 0.80
				cy.bottom_radius = 0.80
				cy.height = 0.01
				mi.mesh = cy
				m.albedo_color = Color(1.0, 0.81, 0.29, 0.32)
				m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
			else:
				var tm := TorusMesh.new()
				tm.inner_radius = 0.76
				tm.outer_radius = 0.90
				mi.mesh = tm
				mi.scale.y = 0.35
				m.albedo_color = Color("ffcf4a")
			mi.material_override = m
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			mi.position.y = 0.035
			_start.add_child(mi)
		_start_tag = g._name_label("", Color("ffcf4a"), 2.6, 50)
		_start_tag.no_depth_test = true # (seen over curtains, shelves and people)
		_start_tag.render_priority = 2
		_start.add_child(_start_tag)
		g.people_root.add_child(_start)
	_start.visible = true
	_start.position = at.pos
	_start_tag.text = str(at.text)
	var t := Time.get_ticks_msec() / 1000.0
	var s := 1.0 + 0.06 * sin(t * 3.0)
	_start.get_child(0).scale = Vector3(s, 1, s)
	_start.get_child(1).scale = Vector3(s, 0.35, s)
	_start_tag.position.y = 2.6 + 0.06 * sin(t * 3.0)


## Every step of the game.
func tick(_dt: float) -> void:
	_start_show()
	if not queue.is_empty() and Bridge.is_linked() and g.story.ready and not g.story.waiting:
		var q: Array = queue.pop_front()
		g._turn("do", q[0], q[1], q[2])
	elif not queue.is_empty() and not Bridge.is_linked():
		queue.clear() # (no story is listening: nothing to tell)
	if _leaving and g.people.has(CID):
		var a: Dictionary = g.people[CID]
		if ((a.node as Node3D).position - (a.t as Vector3)).length() < 0.4:
			_cust_gone()
	elif _leaving:
		_leaving = false
	if on_shift() and str(g.zone) != str(shift.place):
		_end(false, ", walking out before it was over")


## (for tests)
func state() -> Dictionary:
	var out := {"job": job, "money": money, "debt": debt, "misses": misses, "worked": worked_today(), "shifts": shifts, "queue": queue.size(), "purse": purse(), "on": on_shift(), "circle": ""}
	var c := start_at()
	if not c.is_empty():
		out["circle"] = str(c.text)
		out["cx"] = snappedf((c.pos as Vector3).x, 0.01)
		out["cz"] = snappedf((c.pos as Vector3).z, 0.01)
	if on_shift():
		var tk: Array = _tasks()[mini(int(shift.i), _tasks().size() - 1)]
		var o := _origin()
		out.merge({"i": int(shift.i), "n": _tasks().size(), "kind": tk[0], "x": snappedf((tk[2] as Vector2).x, 0.01), "z": snappedf((tk[2] as Vector2).y, 0.01), "cust": str(shift.cust.n) if shift.has("cust") else "", "ox": o.x, "oz": o.z})
	return out
