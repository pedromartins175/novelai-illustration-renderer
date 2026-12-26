extends RefCounted
## --test: test/turn.js plays the game over the bridge ("dbg" in what the page sends) and looks at how it stands (Bridge.dbg_state).
var g: Node


func start(main: Node) -> void:
	g = main
	g.story.gap = 0.0
	Bridge.got.connect(_on)
	g.get_tree().process_frame.connect(_state)


func _on(d: Dictionary) -> void:
	if typeof(d.get("dbg")) != TYPE_DICTIONARY:
		return
	var q: Dictionary = d.dbg
	if q.has("gap"): g.story.gap = float(q.gap)
	if q.has("go"): g._go(g.places[q.go])
	if q.has("at"): g.hero.put(q.at[0], q.at[1], q.at[2] if q.at.size() > 2 else 0.0)
	if q.has("to"): # (beside a man)
		var m: Man = g.men[q.to]
		if m.place != g.here:
			g._go(m.place)
		g.hero.put(m.x + (0.0 if q.to == "marcus" else 20.0), m.y + (52.0 if q.to == "marcus" else 0.0), m.z)
	if q.has("spot"): # (at a spot of the room she is in)
		var sp: Array = g.here.city.d.spots[q.spot]
		g.hero.put(sp[0], sp[1])
	if q.has("e"): g._use()
	if q.has("fight"): # (how it ends: "won" or "lost", as if she had fought it)
		var f: Fight = g.fight
		g.hero.put(f.foes[0].x - 24.0, f.foes[0].y, f.house.h)
		f._wake()
		if q.fight == "lost":
			f.breath = 0.1
			f._on_her(f.foes[0], Fight.BLOWS.hook)
		else:
			f.taken = 1
			f.act = "upper"
			for o in f.foes:
				f._hurt(o, 99.0, true)
			f.act = ""
	if q.has("fights"): g.rescue.fights = int(q.fights)
	if q.has("n"): g.turn_day()
	if q.has("call"): g.rescue.spawn(q.call, q.get("lot", ""), q.get("who", "hugo"))
	if q.has("before"): # (she stands before them, a few steps off)
		if g.here != g.street:
			g._go(g.street)
		var f0: Fight.Foe = g.fight.foes[0]
		var h0: Dictionary = g.fight.house
		g.hero.put(f0.x + (60.0 if f0.x < (h0.x0 + h0.x1) / 2.0 else -60.0), f0.y, h0.h)
	if q.has("work"):
		g.set_meta("busy", (load("res://test/busy.gd") as GDScript).new())
		g.get_meta("busy").start(g, q.work)
	if q.has("left"): g.rescue.cur.left = float(q.left)
	if q.has("thing"): g.hero.put(g.rescue.cur.thing.x + 8.0, g.rescue.cur.thing.y, g.rescue.cur.thing.z)
	if q.has("say"): g.say("say", q.say)
	if q.has("do"): g.say("do", q.do)
	if q.has("shot"): _shot(q.shot)
	if q.has("book"): g.ui.book()


func _shot(f: String) -> void:
	await RenderingServer.frame_post_draw
	g.get_viewport().get_texture().get_image().save_png(f)


func _state() -> void:
	var b: Box = g.ui.box
	Bridge.dbg_state = {"mode": b.mode, "page": b.page, "pages": b.pages.size(), "name": b._name.text, "done": b.done(), "waiting": g.story.waiting, "stalled": g.story.stalled, "hello": g.story.hello, "hero": g.story.hero_name,
		"partner": g.partner, "hand": g.at_hand(), "here": g.here.id, "log": g.story.log.map(func(q): return q[0] + ": " + q[1]), "tell": g.ui._line.text if g.ui._line_t > 0.0 else "", "men": g.fight.standing(), "z": g.hero.z, "act": g.fight.act, "call": g.rescue.cur.get("st", ""), "hugo": g.men.hugo.place.id if g.men.hugo.place else "", "seat": g.men.hugo.move,
		"day": g.day, "met": g.story.met, "label": g._label_at(g.at_hand()), "how": g.rescue.cur.get("how", ""), "money": g.work.money, "shift": g.work.on, "morning": g.morning, "known": g._known, "face": g.ui.box._name.text, "night": g.night_on, "pic": g.story.pic_tex != null, "hint": "", "box": []}
