class_name Work
extends Node
## Work, and money. Four places of the street have a short shift every morning but Sunday's, and she takes whichever
## she likes that day (E at its counter): the morning's customers, each with an order of his own (orders.gd). The shift
## is told to the story in one turn; staying away is nobody's business. It pays, and to finish it teaches her something:
## each place its own ("gives": traits.gd). The rent goes off every Sunday; a bowl of ramen, a drink, the bath and the
## like cost a little.

const JOBS := {
	"mart": {"as": "at the till and the shelves of Mimasu Mart, the convenience store", "desk": Vector2(8.5, 7.3), "gives": ["charm", "courage", "empathy"], "word": "a little of everything"},
	"ramen": {"as": "in the small dining room of Kumo Ramen, taking orders and carrying bowls for Goro Kumo, the cook", "desk": Vector2(6.9, 3.2), "gives": ["courage"], "word": "courage"},
	"laundry": {"as": "as the attendant of Awa Coin Laundry", "desk": Vector2(10.6, 2.3), "gives": ["empathy"], "word": "empathy"},
	"bar": {"as": "in the dining room of Blue Hour Bar, which serves lunch before it becomes a bar at night", "desk": Vector2(9.7, 3.7), "gives": ["charm"], "word": "charm"},
}
const LEARN := 2.0             # what a shift with everybody served adds to that…
const LEARN_PART := 1.0        # …and one with half of them at least
const PAY := 6000
const BONUS := 1500
const RENT := 18000
const START := 12000
# what the things you can do for money cost (by the id of what E does there)
const PRICES := {"ramen.order": 900, "bar.counter": 700, "mart.fridge": 160, "arcade.fight": 100, "arcade.crane": 200, "karaoke.room": 1200,
	"karaoke.drinks": 300, "sento.bath": 500, "sento.milk": 150, "laundry.wash": 400, "st.drink": 150, "st.yatai": 600, "st.fortune": 100, "st.pray": 10}
const CID := "customer."       # (the customers of a shift: customer.0, customer.1 …)
const ROOM := 740              # characters for the facts of the customers (the turn takes 900, with the pay and the clock's line)

var g: Node
var job := ""                  # where she worked last ("" nowhere yet)
var been := {}                 # place → how many shifts there
var money := START
var debt := 0
var worked_day := 0            # the last day a shift was worked
var shifts := 0
var shift := {}                # the shift that is on: {place}
var orders: Orders             # its customers
var last := {}                 # (tests: how the last shift ended)
var queue: Array = []          # turns for the story that wait for it to be free: [text, event, about]
var _out_until := 0.0
var _circles: Array = []       # the circles where a shift can be begun: [node, its words]


func setup(game: Node) -> void:
	g = game
	orders = Orders.new()
	add_child(orders)
	orders.setup(g)
	load_state()


func _file() -> String:
	return "user://lantern_work.cfg"


func _who() -> String:
	return str(g.hero_name) if str(g.hero_name) != "" else "-"


func load_state() -> void:
	var s: Variant = g.saves.part("work")
	if typeof(s) != TYPE_DICTIONARY and g.saves.old_files:
		var cfg := ConfigFile.new()
		if cfg.load(_file()) == OK:
			s = cfg.get_value("work", _who(), {})
	take(s if typeof(s) == TYPE_DICTIONARY else {})


func kept() -> Dictionary:
	return {"job": job, "money": money, "debt": debt, "been": been.duplicate(), "worked_day": worked_day, "shifts": shifts}


func take(s: Dictionary) -> void:
	job = ""
	money = START
	debt = 0
	been = {}
	worked_day = 0
	shifts = 0
	if s.has("money"):
		job = str(s.get("job", "")) if JOBS.has(str(s.get("job", ""))) else ""
		money = int(s.money)
		debt = int(s.get("debt", 0))
		worked_day = int(s.get("worked_day", 0))
		shifts = int(s.get("shifts", 0))
		if typeof(s.get("been")) == TYPE_DICTIONARY:
			for id in s.been:
				been[str(id)] = int(s.been[id])
		elif job != "" and shifts > 0: # (from before 0.43, when one job was hers for good)
			been[job] = shifts


## Her name came (or another story was opened) with a shift on: it goes on only if it is a working morning of hers there.
func other_day() -> void:
	if on_shift() and (g.day.phase != "morning" or g.day.day_off() or worked_today()):
		orders.drop_all()
		shift = {}


func _save() -> void:
	if g.saves.keep("work", kept()) or g.test_mode:
		return
	var cfg := ConfigFile.new()
	cfg.load(_file())
	cfg.set_value("work", _who(), kept())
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
	orders.rebuild()


## What the counter offers just now ("" nothing).
func desk_label(place: String) -> String:
	if on_shift() or g.day.phase != "morning" or worked_today():
		return ""
	if g.day.day_off():
		return "E · (Sunday: nobody works this morning)"
	return "E · Work here this morning  (%s)" % str(JOBS[place].word)


## E at the counter.
func desk(place: String) -> void:
	var label := desk_label(place)
	if label != "" and not label.begins_with("E · ("):
		_begin(place)


func _begin(place: String) -> void:
	shift = {"place": place}
	orders.begin(place)
	g._flash("Your shift at %s. Talk to whoever comes in: he tells you what he needs." % place_name(place), 6.0)


## What E would do for the shift just now ({} nothing): the game asks before it looks at anything else.
func near() -> Dictionary:
	return orders.near() if on_shift() else {}


## E at the way out with a shift on: said first what it means, done when E is pressed again.
func stay() -> bool:
	var now := Time.get_ticks_msec() / 1000.0
	if not on_shift() or now < _out_until:
		return false
	_out_until = now + 4.0
	g._flash("There are customers still. E again leaves – your shift is over then.", 4.0)
	return true


## Whether that belongs to the shift's room and is not for now: she is at work, not a guest.
func not_now(zone: String) -> bool:
	return on_shift() and zone == str(shift.place)


static func _join(parts: Array) -> String:
	if parts.size() <= 1:
		return "" if parts.is_empty() else str(parts[0])
	return ", ".join(parts.slice(0, parts.size() - 1)) + " and " + str(parts[parts.size() - 1])


## The shift is over: all served or gone, or she walked out, or the morning ran out.
func _end(whole: bool, why := "") -> void:
	var n: int = orders.served_n()
	var total: int = orders.total
	var came: int = total - orders.to_come
	var lost: int = orders.men.filter(func(c): return c.lost).size()
	var all_done: bool = n == total
	var pay: int = (PAY + BONUS) if all_done else int(round(PAY * n / float(total) / 100.0)) * 100
	pay += orders.tips
	var place := str(shift.place)
	var much := LEARN if all_done else (LEARN_PART if n * 2 >= total and not why.contains("walk") else 0.0)
	var hers := _hers(place)
	job = place
	been[place] = int(been.get(place, 0)) + 1
	money += pay
	worked_day = int(g.day.day)
	shifts += 1
	var left_him := "when she walked out" if why.contains("walk") else "when the morning was over"
	var parts: Array = []
	if n > 0:
		parts.append("served %s" % ("all %d customers" % n if all_done and n > 1 else "%d of %d customers" % [n, came]))
	if lost > 0:
		parts.append("%d left without what %s wanted" % [lost, "he" if lost == 1 else "they"])
	var did := (", ".join(parts)) if not parts.is_empty() else ("served nobody" if came > 0 else "left before the first customer came")
	var how := "" if whole else "She left before the work was done%s. " % why
	var pays := "%s She is paid %s%s and has %s now. What was said and whether anything out of the ordinary happened is for the story to say." % ["." if came > 0 else "",
		yen(pay), (" (tips %s)" % yen(orders.tips)) if orders.tips > 0 else "", purse()]
	var event := "work a morning shift %s: %s%s" % [str(JOBS[place]["as"]), "she " if n > 0 or came == 0 or lost == 0 else "", did]
	var about: String = (hers + how + orders.facts(ROOM - hers.length() - how.length() - pays.length(), left_him) + pays).strip_edges()
	say("Work a morning shift at %s." % place_name(place), event, about)
	last = {"served": n, "total": total, "lost": lost, "pay": pay, "tips": orders.tips, "event": event, "about": about, "place": place, "learned": much}
	orders.finish()
	shift = {}
	_save()
	if g.sound:
		g.sound._play("finish", 0.3)
	if g.day.phase == "morning":
		g.day._begin("afternoon")
	g.traits.worked(JOBS[place].gives, much, place_name(place))
	g._flash("Shift over: %s. You have %s." % [("+" + yen(pay)), purse()], 6.0)


## Who she is there, for the story: nobody's for good. (What she knows of the place is what she has done there.)
func _hers(place: String) -> String:
	if int(been.get(place, 0)) == 0:
		return "She has no fixed job: each morning she may work at another place of the street. This was her first shift here. "
	return "" if job == place else "She has worked here before; her last shift was at %s. " % place_name(job)


## A turn for the story, as soon as it is free to take one.
func say(text: String, event: String, about: String, key := "", keep := false) -> void: # ("key": whom of her people it is about · "keep": it waits for the link, too)
	queue.append([text, event, about, key] + ([true] if keep else []))


## The morning is over (the clock says so).
func morning_over() -> void:
	if on_shift():
		_end(false, ", because the morning was over")


## A new morning: the rent on Sunday.
func new_day() -> void:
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


## Where a shift can be begun just now, and what stands over it: at the counter where she is, at the doors of all four
## places while she is still in the street. Empty: nowhere.
func starts() -> Array:
	var z := str(g.zone)
	if on_shift() or g.day == null or g.day.phase != "morning" or g.day.day_off() or worked_today():
		return []
	if JOBS.has(z):
		return [{"pos": _desk_pos(z), "text": "Work here", "place": z}]
	if z != "street":
		return []
	var out: Array = []
	for id in JOBS:
		if g.town.doors.has(id):
			var p: Vector3 = g.town.doors[id]
			out.append({"pos": Vector3(p.x, Street.height(p.x, p.z), p.z), "text": "Work · " + str(JOBS[id].word), "place": id})
	return out


func _desk_pos(place: String) -> Vector3:
	var d: Vector2 = JOBS[place].desk
	return (g.rooms.rooms[place] as Node3D).position + Vector3(d.x, 0, d.y)


func _circle() -> Array:
	var ring := Node3D.new()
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
		ring.add_child(mi)
	var tag: Label3D = g._name_label("", Color("ffcf4a"), 2.6, 50)
	tag.no_depth_test = true # (seen over curtains, shelves and people)
	tag.render_priority = 2
	ring.add_child(tag)
	g.people_root.add_child(ring)
	return [ring, tag]


func _start_show() -> void:
	var at := starts()
	_circles = _circles.filter(func(c): return is_instance_valid(c[0]))
	while _circles.size() < at.size():
		_circles.append(_circle())
	var t := Time.get_ticks_msec() / 1000.0
	var s := 1.0 + 0.06 * sin(t * 3.0)
	var indoors: bool = str(g.zone) != "street" # (small and low there: signs hang on the walls behind it)
	for i in _circles.size():
		var ring: Node3D = _circles[i][0]
		var tag: Label3D = _circles[i][1]
		ring.visible = i < at.size()
		if not ring.visible:
			continue
		ring.position = at[i].pos
		ring.get_child(0).scale = Vector3(s, 1, s)
		ring.get_child(1).scale = Vector3(s, 0.35, s)
		tag.text = str(at[i].text)
		tag.visible = indoors or ring.global_position.distance_to(g.hero.global_position) < 15.0 # (the words of those that are near)
		tag.font_size = 32 if indoors else 50
		tag.position.y = (1.5 if indoors else 3.1) + 0.06 * sin(t * 3.0)


## Every step of the game.
func tick(dt: float) -> void:
	_start_show()
	if not queue.is_empty() and Bridge.is_linked() and g.story.ready and not g.busy() and not (g.fight and g.fight.on()):
		var q: Array = queue.pop_front()
		if q[3] != "":
			g.bonds.about_key = q[3]
		g._turn("do", q[0], q[1], q[2])
	elif not queue.is_empty() and not Bridge.is_linked():
		queue = queue.filter(func(q): return q.size() > 4) # (no story is listening: nothing to tell – but for what must be told when it is back)
	if on_shift() and str(g.zone) != str(shift.place):
		_end(false, ", walking out")
	orders.tick(dt)
	if on_shift() and orders.over():
		_end(true)


## (for tests)
func state() -> Dictionary:
	var out := {"job": job, "been": been, "money": money, "debt": debt, "worked": worked_today(), "shifts": shifts, "queue": queue.size(), "purse": purse(), "on": on_shift(),
		"circles": starts().map(func(c): return [c.place, c.text, snappedf(c.pos.x, 0.01), snappedf(c.pos.z, 0.01)])}
	if on_shift():
		out["shift"] = orders.state()
	out["last"] = last
	return out
