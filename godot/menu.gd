class_name GameMenu
extends CanvasLayer
## The menu: over the street when the window opens (title), and with Esc while playing (the game stands still meanwhile).
## New game, save, load. What a saved game is and which story it belongs to is in saves.gd.

const AMBER := Color("ffcf8a")
const SOFT := Color("b9c0d4")
const INK := Color(0.045, 0.06, 0.11)
const RED := Color("ff9a8a")

var g: Node
var on := false
var title := false             # the window has just opened: nobody plays yet
var page := ""                 # "" the menu itself · "save" · "load" · "ask" · "sound"
var shot: Image = null         # the street as it was when the menu was opened: the picture of a saved game
var _busy := false
var _root: Control
var _state: Label
var _note: Label
var _logo: TextureRect
var _head: Label
var _left: VBoxContainer
var _right: PanelContainer
var _rbox: VBoxContainer
var _back := ""                # the page a question goes back to
var _tick := 0.0
var _sig := ""
var _cam := []
var _t := 0.0


func setup(game: Node) -> void:
	g = game
	layer = 20
	process_mode = Node.PROCESS_MODE_ALWAYS
	visible = false
	_root = Control.new()
	_root.set_anchors_preset(Control.PRESET_FULL_RECT)
	_root.mouse_filter = Control.MOUSE_FILTER_STOP # (nothing behind the menu is clicked)
	_root.theme = _theme()
	add_child(_root)
	var shade := TextureRect.new() # dark on the left, where the words are; the street stays to be seen on the right
	var gr := Gradient.new()
	gr.set_color(0, Color(0.02, 0.03, 0.07, 0.94))
	gr.set_color(1, Color(0.02, 0.03, 0.07, 0.38))
	gr.add_point(0.34, Color(0.02, 0.03, 0.07, 0.86))
	var gt := GradientTexture2D.new()
	gt.gradient = gr
	gt.width = 256
	gt.height = 4
	shade.texture = gt
	shade.set_anchors_preset(Control.PRESET_FULL_RECT)
	shade.stretch_mode = TextureRect.STRETCH_SCALE
	shade.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_root.add_child(shade)
	var col := VBoxContainer.new()
	col.set_anchors_preset(Control.PRESET_LEFT_WIDE)
	col.offset_left = 56
	col.offset_right = 436
	col.offset_top = 44
	col.offset_bottom = -34
	col.add_theme_constant_override("separation", 14)
	_root.add_child(col)
	_logo = TextureRect.new()
	_logo.texture = load("res://signs/title.png")
	_logo.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_logo.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	_logo.custom_minimum_size = Vector2(380, 196)
	_logo.mouse_filter = Control.MOUSE_FILTER_IGNORE
	col.add_child(_logo)
	_head = _label("Paused", 34, Color.WHITE)
	col.add_child(_head)
	_state = _label("", 17, AMBER)
	col.add_child(_state)
	_left = VBoxContainer.new()
	_left.add_theme_constant_override("separation", 8)
	col.add_child(_left)
	var gap := Control.new()
	gap.size_flags_vertical = Control.SIZE_EXPAND_FILL
	col.add_child(gap)
	_note = _label("", 14, SOFT)
	col.add_child(_note)
	_right = PanelContainer.new()
	_right.set_anchors_preset(Control.PRESET_FULL_RECT)
	_right.offset_left = 476
	_right.offset_right = -36
	_right.offset_top = 36
	_right.offset_bottom = -36
	var sb := _box(Color(INK, 0.93), 14)
	sb.set_border_width_all(1)
	sb.border_color = Color(1, 1, 1, 0.08)
	sb.set_content_margin_all(20)
	_right.add_theme_stylebox_override("panel", sb)
	_right.visible = false
	_root.add_child(_right)
	_rbox = VBoxContainer.new()
	_rbox.add_theme_constant_override("separation", 12)
	_right.add_child(_rbox)


static func _box(c: Color, r := 10) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = c
	sb.set_corner_radius_all(r)
	sb.content_margin_left = 18
	sb.content_margin_right = 18
	sb.content_margin_top = 10
	sb.content_margin_bottom = 10
	return sb


static func _theme() -> Theme:
	var th := Theme.new()
	var n := _box(Color(0.13, 0.17, 0.28, 0.82))
	var h := _box(Color(0.22, 0.29, 0.47, 0.95))
	var p := _box(Color(0.3, 0.38, 0.6, 1.0))
	var d := _box(Color(0.1, 0.12, 0.18, 0.6))
	var f := StyleBoxFlat.new()
	f.draw_center = false
	f.set_corner_radius_all(10)
	f.set_border_width_all(2)
	f.border_color = AMBER
	for s in [["normal", n], ["hover", h], ["pressed", p], ["disabled", d], ["focus", f]]:
		th.set_stylebox(s[0], "Button", s[1])
	th.set_font_size("font_size", "Button", 20)
	th.set_color("font_color", "Button", Color(0.94, 0.95, 1.0))
	th.set_color("font_hover_color", "Button", Color.WHITE)
	th.set_color("font_focus_color", "Button", Color.WHITE)
	th.set_color("font_disabled_color", "Button", Color(0.55, 0.58, 0.68))
	return th


static func _label(text: String, size: int, c: Color) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", c)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


func _button(text: String, to: Callable, into: Node, off := "") -> Button:
	var b := Button.new()
	b.text = text
	b.alignment = HORIZONTAL_ALIGNMENT_LEFT
	b.disabled = off != ""
	b.focus_mode = Control.FOCUS_NONE if b.disabled else Control.FOCUS_ALL
	b.tooltip_text = off
	b.pressed.connect(to)
	into.add_child(b)
	return b


static func _clear(n: Node) -> void:
	for c in n.get_children():
		n.remove_child(c)
		c.queue_free()


# ---- open and shut ----
## The window has opened: the street, and what one can do.
func open_title() -> void:
	title = true
	on = true
	visible = true
	_cam = [g.yaw, g.pitch, g.dist]
	(g.hud.root as Control).visible = false
	_main()


## Esc. The game stands still; the picture is taken before anything lies over the street.
func open(to := "") -> void:
	if on or _busy or g.day.fade.color.a > 0.02 or g.fight.act == "down": # (in the dark something is being settled)
		return
	_busy = true
	shot = await _picture()
	_busy = false
	if g.day.fade.color.a > 0.02 or g.fight.act == "down":
		return
	on = true
	visible = true
	g.drag = {}
	(g.hud.root as Control).visible = false
	get_tree().paused = true
	_main()
	if to != "":
		_open_page(to)


func shut() -> void:
	if not on:
		return
	if g.sound:
		g.sound.stop_test()
	if title:
		g.yaw = _cam[0]
		g.pitch = _cam[1]
		g.dist = _cam[2]
	on = false
	title = false
	page = ""
	visible = false
	(g.hud.root as Control).visible = true
	get_tree().paused = false


## The street without what is written over it.
func _picture() -> Image:
	if DisplayServer.get_name() == "headless":
		return null
	var root := g.hud.root as Control
	var was := root.visible
	root.visible = false
	await RenderingServer.frame_post_draw
	await RenderingServer.frame_post_draw
	root.visible = was
	return g.get_viewport().get_texture().get_image()


# ---- the menu itself ----
## Nothing has happened in this game yet.
func _untouched() -> bool:
	return int(g.day.day) == 1 and g.day.phase == "morning" and g.known.book.is_empty() and int(g.work.money) == Work.START and g.rescues.book.is_empty()


func _line() -> String:
	var who: String = str(g.hero_name) + "  ·  " if str(g.hero_name) != "" else ""
	return "%sDay %d, %s %s  ·  %s" % [who, g.day.day, g.day.weekday(), g.day.part_name(), Work.yen(g.work.money)]


func _link() -> String:
	if not Bridge.listening:
		return "This window is already open somewhere else (or another program uses its door, port 47811)."
	if Bridge.is_linked() and g.story.ready:
		return "Connected to your story in NovelAI."
	if Bridge.is_linked():
		return "NovelAI is there: open a story in it."
	return "Not connected to NovelAI yet. Open your story in the browser; the game finds it by itself." + ("" if _known() else " New game waits for it too.")


func _main() -> void:
	page = ""
	if g.sound:
		g.sound.stop_test()
	_right.visible = false
	_clear(_left)
	_logo.visible = title
	_head.visible = not title
	var no := "" if _known() else "First open your story in NovelAI: the game belongs to it."
	if title:
		_button("Start" if not _known() else "Begin" if _untouched() else "Continue", shut, _left)
	else:
		_button("Back to the street", shut, _left)
		_button("Save game", _open_page.bind("save"), _left)
	_button("Load game", _open_page.bind("load"), _left)
	if not (title and _known() and _untouched()):
		_button("New game", _ask_new, _left, no)
	_button("Sound", _open_sound, _left)
	_button("Quit", _quit, _left)
	_say()
	(_left.get_child(0) as Button).grab_focus()


## The window knows which story it is about.
func _known() -> bool:
	return str(g.bonds.sid) != "" and (Bonds._real(g.bonds.sid) or str(g.hero_name) != "")


func _say() -> void:
	_state.text = _line() if _known() or not title else "Your days appear when your story does."
	_note.text = _link() + "\nVersion " + Bridge.VERSION
	_note.add_theme_color_override("font_color", SOFT if Bridge.is_linked() else AMBER)


func _quit() -> void:
	g.saves.put_all()
	g.bonds._write()
	get_tree().quit()


# ---- save and load ----
func _open_page(p: String) -> void:
	page = p
	_right.visible = true
	_clear(_rbox)
	var head := HBoxContainer.new()
	_rbox.add_child(head)
	var t := _label("Save game" if p == "save" else "Load game", 28, Color.WHITE)
	t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_child(t)
	_button("Back", _main, head)
	_rbox.add_child(_label("A saved game holds the days, the money, the people and what they feel. The text of the story stays in NovelAI as it is." if p == "save"
		else "The text in NovelAI does not go back with it: undo it there, or keep a copy of the story when you save.", 15, SOFT))
	var sc := ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	sc.follow_focus = true
	_rbox.add_child(sc)
	var list := VBoxContainer.new()
	list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	list.add_theme_constant_override("separation", 10)
	sc.add_child(list)
	var first: Control = null
	if p == "save":
		var why: String = g.saves.why_not()
		var b := _button("＋  New saved game", _save_as.bind(""), list, why)
		b.custom_minimum_size.y = 58
		if why != "":
			list.add_child(_label("It cannot be saved just now. " + why, 16, AMBER))
		else:
			first = b
		if g.work.on_shift():
			list.add_child(_label("A shift is on: a saved game begins it anew.", 15, AMBER))
	var all: Array = g.saves.list()
	var here: Array = all.filter(func(s): return g.saves.mine(s) and (p == "load" or s.kind == "hand"))
	for s in here:
		var c := _card(s, p, list)
		if first == null:
			first = c
	if p == "load":
		var rest: Array = all.filter(func(s): return not g.saves.mine(s))
		if here.is_empty():
			list.add_child(_label("Nothing has been saved in this story yet." if _known() else "Nothing has been saved yet." if rest.is_empty() else "Not connected to a story yet.", 17, SOFT))
		if not rest.is_empty():
			list.add_child(_label("Other stories" + ("  –  open the story in NovelAI to load one of these" if Bridge.is_linked() else ""), 17, AMBER))
			for s in rest:
				var c := _card(s, p, list)
				if first == null and not c.disabled:
					first = c
	if first:
		first.grab_focus()
	else:
		(head.get_child(1) as Button).grab_focus()


func _card(s: Dictionary, p: String, into: Node) -> Button:
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 8)
	into.add_child(row)
	var can: bool = p == "save" and g.saves.why_not() == "" or p == "load" and g.saves.can(s)
	var b := _button("", (_ask_over if p == "save" else _ask_load).bind(s), row, "" if can else "This belongs to another story." if p == "load" else g.saves.why_not())
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b.custom_minimum_size.y = 104
	b.clip_contents = true
	var h := HBoxContainer.new()
	h.set_anchors_preset(Control.PRESET_FULL_RECT)
	h.offset_left = 8
	h.offset_top = 7
	h.offset_right = -14
	h.offset_bottom = -7
	h.add_theme_constant_override("separation", 16)
	h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(h)
	var pic := TextureRect.new()
	pic.custom_minimum_size = Vector2(160, 90)
	pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	pic.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if typeof(s.get("pic")) == TYPE_PACKED_BYTE_ARRAY:
		var im := Image.new()
		if im.load_jpg_from_buffer(s.pic) == OK:
			pic.texture = ImageTexture.create_from_image(im)
	h.add_child(pic)
	var v := VBoxContainer.new()
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	v.add_theme_constant_override("separation", 3)
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	h.add_child(v)
	var kind: String = {"auto": "saved by itself", "before": "kept before another game was begun or loaded"}.get(str(s.kind), "")
	var one := _label(str(s.line), 20, Color.WHITE if can else SOFT)
	var two := _label((str(s.hero) + "  ·  " if str(s.hero) != "" else "") + str(s.more), 15, SOFT)
	var three := _label(_when(int(s.when)) + ("  ·  " + kind if kind != "" else ""), 14, Color(SOFT, 0.75))
	for l in [one, two, three]:
		l.autowrap_mode = TextServer.AUTOWRAP_OFF
		l.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
		v.add_child(l)
	var x := _button("✕", _ask_gone.bind(s, p), row)
	x.tooltip_text = "Delete"
	return b


static func _when(unix: int) -> String:
	var off: int = int(Time.get_time_zone_from_system().bias) * 60
	var d := Time.get_datetime_dict_from_unix_time(unix + off)
	return "%d %s %d, %02d:%02d" % [d.day, ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.month - 1], d.year, d.hour, d.minute]


# ---- sound ----
const KINDS := {"Ambience": "Rooms and street", "Steps": "Footsteps", "Fight": "Fights", "Voices": "Voices", "Music": "Music"}
const VOICES := ["None", "Voice 1", "Voice 2", "Voice 3", "Voice 4"]


## How loud each kind is, which voice she has, and every sound there is: to hear, and to say no to.
func _open_sound() -> void:
	page = "sound"
	_right.visible = true
	_clear(_rbox)
	var head := HBoxContainer.new()
	_rbox.add_child(head)
	var t := _label("Sound", 28, Color.WHITE)
	t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_child(t)
	_button("Back", _main, head).grab_focus()
	var grid := GridContainer.new()
	grid.columns = 6
	grid.add_theme_constant_override("h_separation", 14)
	grid.add_theme_constant_override("v_separation", 8)
	_rbox.add_child(grid)
	_slider(grid, "Everything", 0.0 if g.sound.muted else float(g.sound.volume), func(v): g.sound.muted = false; g.sound.volume = v)
	for k in KINDS:
		_slider(grid, KINDS[k], float(g.sound.levels[k]), func(v):
			g.sound.levels[k] = v
			g.sound._apply())
	var vr := HBoxContainer.new()
	vr.add_theme_constant_override("separation", 8)
	_rbox.add_child(vr)
	var vl := _label("Her voice", 17, AMBER)
	vl.custom_minimum_size.x = 110
	vl.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	vr.add_child(vl)
	var vb: Array = []
	for i in VOICES.size():
		var b := _small(VOICES[i], vr)
		b.pressed.connect(func():
			g.sound.voice = i
			g.sound.keep()
			for j in vb.size():
				vb[j].modulate = AMBER if j == i else Color.WHITE
			if i > 0:
				_say_all(i))
		b.modulate = AMBER if i == int(g.sound.voice) else Color.WHITE
		vb.append(b)
	_rbox.add_child(_label("Sound test: ▶ plays one, and the next of the same kind each time. \"Not good\" and it is not played any more; press again and it comes back.", 15, SOFT))
	var sc := ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	sc.follow_focus = true
	_rbox.add_child(sc)
	var list := VBoxContainer.new()
	list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	list.add_theme_constant_override("separation", 4)
	sc.add_child(list)
	for grp in SoundMap.GROUPS:
		list.add_child(_label(grp, 18, AMBER))
		for name in SoundMap.GROUPS[grp]:
			if not (g.sound.sets[name] as Array).is_empty():
				_sound_row(str(name), str(SoundMap.GROUPS[grp][name][0]), list)


func _small(text: String, into: Node) -> Button:
	var b := Button.new()
	b.text = text
	b.add_theme_font_size_override("font_size", 16)
	into.add_child(b)
	return b


func _slider(into: Node, text: String, v: float, to: Callable) -> void:
	var l := _label(text, 16, Color(0.86, 0.89, 0.97))
	l.custom_minimum_size.x = 122
	l.autowrap_mode = TextServer.AUTOWRAP_OFF
	into.add_child(l)
	var s := HSlider.new()
	s.name = "Level_" + text.replace(" ", "_")
	s.max_value = 1.0
	s.step = 0.05
	s.value = v
	s.custom_minimum_size = Vector2(170, 24)
	s.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	into.add_child(s)
	var n := _label("%d" % roundi(v * 100.0), 15, SOFT)
	n.custom_minimum_size.x = 34
	into.add_child(n)
	s.value_changed.connect(func(x):
		to.call(x)
		n.text = "%d" % roundi(x * 100.0))
	s.drag_ended.connect(func(_c): g.sound.keep())
	s.focus_exited.connect(func(): g.sound.keep())


## One kind of sound: play it (the next of them each time), and say no to the one that was heard last.
func _sound_row(name: String, what: String, into: Node) -> void:
	var row := HBoxContainer.new()
	row.name = "Row_" + name
	row.add_theme_constant_override("separation", 10)
	into.add_child(row)
	var n: int = (g.sound.sets[name] as Array).size()
	var at := [-1]
	var play := _small("▶", row)
	play.name = "Play"
	var l := _label(what, 16, Color(0.9, 0.92, 0.98))
	l.autowrap_mode = TextServer.AUTOWRAP_OFF
	l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	l.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	row.add_child(l)
	var which := _label("", 15, SOFT)
	which.autowrap_mode = TextServer.AUTOWRAP_OFF
	which.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	row.add_child(which)
	var no := _small("Not good", row)
	no.name = "No"
	no.disabled = true
	var show := func():
		var out := range(n).filter(func(i): return g.sound.is_bad(name, i)).size()
		var gone: bool = at[0] >= 0 and g.sound.is_bad(name, at[0])
		which.text = ("%d of %d" % [at[0] + 1, n] if at[0] >= 0 else ("%d" % n if n > 1 else "")) + ("  ·  %d out" % out if out > 0 else "")
		no.text = "Out" if gone else "Not good"
		no.modulate = RED if gone else Color.WHITE
	play.pressed.connect(func():
		at[0] = (at[0] + 1) % n
		no.disabled = false
		g.sound.test(name, at[0])
		show.call())
	no.pressed.connect(func():
		g.sound.mark(name, at[0])
		show.call())
	show.call()


## The voice that was chosen: a blow, a jump, a hit.
func _say_all(i: int) -> void:
	for k in ["attack", "jump", "hurt"]:
		g.sound.test("her%d_%s" % [i, k], 0)
		await get_tree().create_timer(0.75, true).timeout
		if page != "sound" or int(g.sound.voice) != i:
			return


## A question before something is replaced: what it means, and yes or no.
func _ask(head: String, text: String, yes: String, to: Callable, back: String) -> void:
	page = "ask"
	_back = back
	_right.visible = true
	_clear(_rbox)
	_rbox.add_child(_label(head, 28, Color.WHITE))
	_rbox.add_child(_label(text, 18, Color(0.86, 0.89, 0.97)))
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 12)
	_rbox.add_child(row)
	_button(yes, to, row)
	_button("No, go back", _to_back, row).grab_focus()


func _to_back() -> void:
	if _back == "":
		_main()
	else:
		_open_page(_back)


func _ask_new() -> void:
	_ask("Begin a new game?", "The game of this story starts over: day 1, %s, no job, and nobody on the street knows her.\n\nWhat there is now is kept as a saved game, so that you can go back to it.\n\nThe text in NovelAI is not touched. For a new story, make one there first: the game then begins anew for it by itself, and this one stays as it is." % Work.yen(Work.START),
		"Begin anew", _new, "")


func _new() -> void:
	if not _untouched() and g.saves.auto("before", shot) == "":
		_main()
		_state.text = "What there is now could not be kept (is the disk full?), so nothing was changed."
		return
	g.saves.new_game()
	shut()
	g._flash("Day 1, %s. A new game." % g.day.weekday(), 5.0)


func _save_as(file: String) -> void:
	if g.saves.why_not() != "":
		return
	var ok: bool = g.saves.save("hand", file, shot) != ""
	if title or not ok:
		_open_page("save")
		_state.text = _line() if ok else "It could not be saved (is the disk full?)."
		return
	shut()
	g._flash("Game saved.", 2.5)


func _ask_over(s: Dictionary) -> void:
	_ask("Save over this one?", "%s\n%s\n%s\n\nIt is replaced by where you are now." % [s.line, s.more, _when(int(s.when))], "Save over it", _save_as.bind(str(s.file)), "save")


func _ask_load(s: Dictionary) -> void:
	_ask("Load this game?", "%s\n%s\n%s\n\nWhat there is now is kept as a saved game first. The text in NovelAI stays as it is." % [s.line, s.more, _when(int(s.when))], "Load it", _load.bind(str(s.file)), "load")


func _load(file: String) -> void:
	if not title and not _untouched() and g.saves.why_not() == "" or title and _known() and not _untouched():
		g.saves.auto("before", shot)
	if not g.saves.load_game(file):
		_open_page("load")
		_state.text = "That game could not be loaded."
		return
	_cam = [g.yaw, g.pitch, g.dist]
	shut()
	g._flash("Loaded: day %d, %s." % [g.day.day, g.day.weekday()], 3.5)


func _ask_gone(s: Dictionary, p: String) -> void:
	_ask("Delete this saved game?", "%s\n%s\n%s\n\nIt cannot be brought back." % [s.line, s.more, _when(int(s.when))], "Delete it", func():
		g.saves.remove(str(s.file))
		_open_page(p), p)


# ---- while it is open ----
func _input(e: InputEvent) -> void:
	if not on or not (e is InputEventKey) or not e.pressed:
		return
	match e.physical_keycode:
		KEY_ESCAPE:
			if not e.echo:
				if page == "ask":
					_to_back()
				elif page != "":
					_main()
				elif not title:
					shut()
			get_viewport().set_input_as_handled()
		KEY_W, KEY_S, KEY_A, KEY_D: # (like the arrows)
			var f := get_viewport().gui_get_focus_owner()
			if f:
				var to := f.find_valid_focus_neighbor({KEY_W: SIDE_TOP, KEY_S: SIDE_BOTTOM, KEY_A: SIDE_LEFT, KEY_D: SIDE_RIGHT}[e.physical_keycode])
				if to:
					to.grab_focus()
			get_viewport().set_input_as_handled()


func _process(dt: float) -> void:
	if not on:
		return
	if title: # (the eye goes slowly to and fro over the street)
		_t += dt
		g.yaw = float(_cam[0]) + sin(_t * 0.09) * 0.5
		g.pitch = 0.16
		g.dist = 6.5
	_tick -= dt
	if _tick > 0.0:
		return
	_tick = 0.4
	var sig := "%s|%s|%s|%s" % [_line(), _known(), Bridge.is_linked(), g.bonds.sid]
	if sig != _sig: # (the story has come, or another one was opened)
		_sig = sig
		if page == "":
			_main()
		elif page == "load":
			_open_page("load")
	_note.text = _link() + "\nVersion " + Bridge.VERSION
	_note.add_theme_color_override("font_color", SOFT if Bridge.is_linked() else AMBER)


## (for tests)
func state() -> Dictionary:
	var out: Array = []
	for b in _root.find_children("*", "Button", true, false):
		if b.is_visible_in_tree():
			out.append(("-" if b.disabled else "") + (b.text if b.text != "" else "card"))
	return {"on": on, "title": title, "page": page, "buttons": out, "saves": g.saves.list().map(func(s): return {"kind": s.kind, "line": s.line, "sid": s.sid, "mine": g.saves.mine(s), "file": s.file}), "sid": g.bonds.sid, "settled": g.saves.settled}


func dbg(what: String) -> void:
	var w := what.split(",", true, 1)
	match w[0]:
		"open": open()
		"title": open_title()
		"shut": shut()
		"esc":
			var e := InputEventKey.new()
			e.physical_keycode = KEY_ESCAPE
			e.pressed = true
			Input.parse_input_event(e)
		"play", "no": # (a row of the page of sounds)
			var row := _root.find_child("Row_" + w[1], true, false)
			if row:
				(row.find_child("Play" if w[0] == "play" else "No", true, false) as Button).pressed.emit()
		"level": # (level,Footsteps=0.3)
			var q := w[1].split("=")
			(_root.find_child("Level_" + q[0], true, false) as HSlider).value = float(q[1])
		"press", "card":
			var n := 0
			for b in _root.find_children("*", "Button", true, false):
				if not b.is_visible_in_tree() or b.disabled:
					continue
				if w[0] == "press" and b.text == w[1] or w[0] == "card" and b.text == "":
					if w[0] == "press" or n == int(w[1]):
						b.pressed.emit()
						return
					n += 1


## (for pictures)
func demo(what: String) -> void:
	if what == "title":
		open_title()
		return
	if what == "sound":
		await open()
		_open_sound()
		return
	if what in ["save", "load"]:
		g.saves.dir = "user://saves_demo"
		DirAccess.make_dir_recursive_absolute(g.saves.dir)
		for f in DirAccess.get_files_at(g.saves.dir):
			g.saves.remove(f)
		var im := await _picture()
		for s in [["hand", 0], ["auto", 1], ["before", 2]]:
			g.day.day = 6 - int(s[1])
			g.saves.save(s[0], "", im)
		g.day.day = 6
		var o: Dictionary = g.saves.snap("hand")
		o.sid = "other"
		o.hero = "Mira"
		o.when = int(o.when) - 90000
		g.saves._write(o, "", im)
	await open(what if what in ["save", "load"] else "")
	if what == "new":
		_ask_new()
