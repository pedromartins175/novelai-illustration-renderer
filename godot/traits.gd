class_name Traits
extends Node
## What she comes to be known for on the street: charm, courage, empathy. Each grows by what she does (the moments the
## game notices anyway) and is never lost; so much a day counts and no more. It opens nothing and shuts nothing: it is
## a few words – in her own page of the book of people (K), in the turns where they fit, in one entry of the Lorebook
## ("<Her name> – known for", what:"known" of Living World 1.12). It belongs to the story, like the bonds.

const NEED := [2.0, 8.0, 20.0, 38.0, 60.0]   # what has to gather for each of the five steps
const A_DAY := 3.0                            # …and what a day can add to one of them at most
const WORDS := {
	"charm": ["", "a friendly face", "good company", "someone who lights up a room", "a woman nobody forgets", "the heart of any evening"],
	"courage": ["", "someone who does not scare easily", "someone sure of foot and nerve", "a bold one", "a woman without fear", "the one who comes when you call"],
	"empathy": ["", "a good listener", "a thoughtful soul", "someone you can trust", "someone who sees what others miss", "the one people turn to"]}
# what adds to them: [which, how much, what is written down as the last of it]
const DOES := {
	"karaoke": ["charm", 1.0, "you sang at Niji Karaoke"], "bar": ["charm", 1.0, "an evening at Blue Hour Bar"], "date": ["charm", 1.5, "an outing with %s"], "outing": ["charm", 0.5, "out and about with %s"],
	"heart": ["charm", 1.0, "a talk that %s will not forget soon"],
	"rescue": ["courage", 1.5, "you climbed up to %s"], "roof": ["courage", 0.5, "you stood on the roof of %s for the first time"], "wall": ["courage", 0.5, "you ran along a wall"], "course": ["courage", 1.0, "you ran %s to the end"],
	"trust": ["empathy", 1.0, "a good talk with %s"],
	"turn": ["empathy", 1.5, "%s let you come nearer"], "gift": ["empathy", 0.5, "you knew what %s would like"], "made_up": ["empathy", 1.0, "you made it up to %s"]}
const ORDER := ["charm", "courage", "empathy"]

var g: Node
var data := {}
var _again := 0
var _card: PanelContainer
var card_says := ""            # (tests: what the last card said)
const HUE := {"charm": Color("d8486a"), "courage": Color("3a6cc4"), "empathy": Color("2f8573")}


static func _fresh() -> Dictionary:
	return {"p": {"charm": 0.0, "courage": 0.0, "empathy": 0.0}, "day": 0, "got": {}, "last": {}, "lore": ""}


func setup(game: Node) -> void:
	g = game
	data = _fresh()


## What is kept with the story that was opened. (null: a story from before there was such a thing – what is known of her days there counts a little.)
func take(d: Variant) -> void:
	data = _fresh()
	if typeof(d) == TYPE_DICTIONARY and not (d as Dictionary).is_empty():
		data.merge(d, true)
		for t in ORDER:
			data.p[t] = float((data.p as Dictionary).get(t, 0.0))
		return
	for k in g.known.book:
		var e: Dictionary = g.known.book[k]
		var x: Dictionary = g.bonds.book.get(k, {}).get("extra", {})
		data.p.courage += 1.5 if e.has("helped") else 0.0
		data.p.empathy += 0.3 * int(e.get("talks", 0)) + 0.5 * int(g.bonds.trust(k))
		data.p.charm += 1.5 * int(x.get("dates", 0)) + 0.5 * int(g.bonds.book.get(k, {}).get("heart", 0))
	for t in ORDER:
		data.p[t] = minf(float(data.p[t]), 10.0)


## Two of them turn out to be the same story.
func join(d: Dictionary) -> void:
	for t in ORDER:
		data.p[t] = maxf(float(data.p[t]), float(d.get("p", {}).get(t, 0.0)))


func step(t: String) -> int:
	var n := 0
	for x in NEED:
		if float(data.p[t]) >= float(x):
			n += 1
	return n


func word(t: String) -> String:
	return WORDS[t][step(t)]


## She did something that counts ("who": whom or what it was about).
func did(what: String, who := "") -> void:
	var q: Array = DOES[what]
	_grow(q[0], float(q[1]), (str(q[2]) % who) if "%s" in str(q[2]) else str(q[2]))


## A shift is over: what the place taught her (work.gd, "gives"), shown on a card.
func worked(which: Array, much: float, place: String) -> void:
	var got: Array = []
	for t in which:
		var was := step(t)
		if much > 0.0 and _grow(t, much / which.size() * (1.0 if which.size() == 1 else 1.2), "you worked a morning at %s" % place):
			got.append([t, step(t) > was])
	if not got.is_empty():
		_show(got, much >= Work.LEARN)


## True: it grew (so much a day counts and no more).
func _grow(t: String, much: float, note: String) -> bool:
	if int(data.day) != int(g.day.day):
		data.day = int(g.day.day)
		data.got = {}
	var room := A_DAY - float(data.got.get(t, 0.0))
	if room <= 0.0:
		return false
	var was := step(t)
	var v := minf(room, much)
	data.got[t] = float(data.got.get(t, 0.0)) + v
	data.p[t] = float(data.p[t]) + v
	data.last[t] = {"t": note, "d": int(g.day.day)}
	g.bonds.touch()
	if step(t) > was:
		g._flash("People on the street begin to know you as %s." % word(t), 6.0)
		if g.sound:
			g.sound._play("finish", 0.22, 1.12, 0.0)
	return true


## The card after a shift: each thing it taught her with its picture – in words, no numbers. It goes by itself.
func _show(got: Array, whole: bool) -> void:
	if is_instance_valid(_card):
		_card.queue_free()
	_card = PanelContainer.new()
	_card.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var box := BondView._flat(Color("fbf1dc"), 14, 14)
	box.border_color = Color("3a2a30")
	box.set_border_width_all(3)
	box.shadow_color = Color(0, 0, 0, 0.35)
	box.shadow_size = 10
	box.content_margin_left = 24
	box.content_margin_right = 24
	_card.add_theme_stylebox_override("panel", box)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 26)
	_card.add_child(row)
	for q in got:
		var t: String = q[0]
		var h := HBoxContainer.new()
		h.add_theme_constant_override("separation", 14)
		row.add_child(h)
		var p := TextureRect.new()
		p.texture = BondView.emblem(t, step(t))
		p.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		p.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		p.custom_minimum_size = Vector2(76, 76)
		p.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
		h.add_child(p)
		var v := VBoxContainer.new()
		v.alignment = BoxContainer.ALIGNMENT_CENTER
		h.add_child(v)
		for l in [[t.capitalize(), 24, HUE[t]], [("now: " + word(t)) if q[1] else ("a little more" if got.size() > 1 or not whole else "a good deal more"), 16, Color("5a4a48")]]:
			var w := Label.new()
			w.text = l[0]
			w.add_theme_font_size_override("font_size", l[1])
			w.add_theme_color_override("font_color", l[2])
			v.add_child(w)
	card_says = " / ".join(got.map(func(q): return "%s%s" % [q[0], " +" if q[1] else ""]))
	g.hud.root.add_child(_card)
	_card.reset_size()
	var card := _card
	card.modulate.a = 0.0
	var tw := card.create_tween()
	tw.tween_property(card, "modulate:a", 1.0, 0.25)
	tw.tween_interval(6.0)
	tw.tween_property(card, "modulate:a", 0.0, 0.6)
	tw.tween_callback(card.queue_free)


func _process(_dt: float) -> void:
	if is_instance_valid(_card):
		var vs: Vector2 = g.get_viewport().get_visible_rect().size
		_card.position = Vector2(maxf(8.0, ((vs.x - 574.0) if g.story_panel.visible else vs.x) / 2.0 - _card.size.x / 2.0), 112.0)


## For the story, one short clause where it fits ("" nobody says anything of the kind yet).
func clause(t: String) -> String:
	var w := word(t)
	return "" if w == "" else "On the street she is known as %s." % w


## What the entry in the Lorebook says of her ("" nothing yet).
func lore() -> String:
	var ws: Array = ORDER.map(word).filter(func(w): return w != "")
	var out := "" if ws.is_empty() else "People on %s know %s as %s." % [City.STREET, _her(), Work._join(ws)]
	var now: String = g.favours.word_line() if g.favours else ""
	return (out + (" " + now if now != "" else "")).strip_edges()


func _her() -> String:
	return str(g.hero_name) if str(g.hero_name) != "" else "her"


## (bonds.gd asks when it has a quiet moment) True: something was asked.
func write() -> bool:
	var t := lore()
	if Time.get_ticks_msec() < _again or t == str(data.lore) or str(g.hero_name) == "" or (t == "" and str(data.lore) == "") or not g.bonds.can_known:
		return false
	if t == "":
		t = "Nobody on %s says much about %s yet." % [City.STREET, _her()]
	var said := lore()
	return g.bonds.ask("known", {"name": str(g.hero_name), "text": t}, func(d: Dictionary):
		if d.get("ok", false):
			data.lore = said
			g.bonds.touch()
		else:
			_again = Time.get_ticks_msec() + 120000 # (not over and over)
			g.bonds._no(d), true)


func demo(how: String) -> void:
	if how == "step":
		data.p.charm = 7.5
		get_tree().create_timer(5.6).timeout.connect(did.bind("karaoke"))
		return
	data.p = {"start": {"charm": 2.0, "courage": 0.5, "empathy": 0.0}, "middle": {"charm": 21.0, "courage": 9.0, "empathy": 40.0}, "full": {"charm": 60.0, "courage": 60.0, "empathy": 60.0}}.get(how, data.p)
	data.last = {"charm": {"t": "you sang at Niji Karaoke", "d": int(g.day.day) - 1}}
	if how != "start":
		data.last["courage"] = {"t": "you climbed up to Milo Brandt", "d": int(g.day.day)}
		data.last["empathy"] = {"t": "Hugo Tanabe let you come nearer", "d": int(g.day.day) - 3}
	for k in Bonds.EIGHT if how == "full" else ["hugo", "goro", "mariko"]:
		g.known.meet(k)
		g.bonds.of(k).trust = maxi(3, g.bonds.trust(k))
		g.bonds.of(k).extra["fav"] = 3


## (tests: so many days one after another, what she does on each) → the steps after each day
func sim(days: Array) -> void:
	data = _fresh()
	_sim = []
	var keep: int = g.day.day
	for i in days.size():
		g.day.day = i + 1
		for w in days[i]:
			if str(w).begins_with("work:"):
				worked(Work.JOBS[str(w).substr(5)].gives, Work.LEARN, "a place")
			else:
				did(str(w), "someone")
		_sim.append(ORDER.map(step))
	g.day.day = keep

var _sim: Array = []


## (for tests)
func state() -> Dictionary:
	return {"p": data.p, "s": ORDER.map(step), "w": ORDER.map(word), "last": data.last, "lore": data.lore, "card": card_says, "sim": _sim}
