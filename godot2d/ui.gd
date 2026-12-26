class_name Ui extends CanvasLayer
## The words on the screen and the menu. Everything is measured in the height of the window, so that it reads the same on each.

const CFG := "user://settings.cfg"
const INK := Color("f6efe0")

var g: Node
var open := false
var font: Font = preload("res://fonts/mochiy_pop_one.woff2")
var _keys: Label
var _title: VBoxContainer
var _line: Label
var _place: Label
var _e: Label
var _menu: Control
var _box: VBoxContainer
var _dim: ColorRect
var _told := {}
var _line_t := 0.0
var _now := ""
var _place_t := 0.0
var _keys_t := 14.0
var _title_t := 4.5
var _quiet := false
var _day: Button


func _ready() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(CFG) == OK:
		g.sound.set_volume(float(cfg.get_value("sound", "volume", 0.8)))
		if cfg.get_value("screen", "full", false) and not g.args.has("shot"):
			g.full_screen()
	_keys = _label("W A S D  walk     Shift  run     Space  jump     N  day / night     Esc  menu")
	_line = _label("")
	_place = _label("")
	_e = _label("E")
	_title = VBoxContainer.new()
	_title.alignment = BoxContainer.ALIGNMENT_CENTER
	add_child(_title)
	for t in ["Lantern Street", "seen from above  ·  test " + g.VERSION]:
		var l := _label(t, false)
		if t == "Lantern Street":
			l.add_theme_font_override("font", font)
		_title.add_child(l)
	_make_menu()
	get_viewport().size_changed.connect(_fit)
	_fit()


func _label(t: String, own := true) -> Label:
	var l := Label.new()
	l.text = t
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.add_theme_color_override("font_color", INK)
	l.add_theme_color_override("font_outline_color", Color(0.07, 0.06, 0.14, 0.9))
	if own:
		add_child(l)
	return l


func _make_menu() -> void:
	_menu = Control.new()
	_menu.visible = false
	add_child(_menu)
	_dim = ColorRect.new()
	_dim.color = Color(0.05, 0.05, 0.13, 0.72)
	_menu.add_child(_dim)
	_box = VBoxContainer.new()
	_menu.add_child(_box)
	var t := _label("Lantern Street", false)
	t.add_theme_font_override("font", font)
	_box.add_child(t)
	_button("Go on", close_menu)
	_day = _button("Day / night", func(): g.turn_day(); _name_day())
	_button("Full screen", func(): g.full_screen(); _save())
	_button("Back to the bar", func(): g.start_again(); close_menu())
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_child(_label("Sound", false))
	var s := HSlider.new()
	s.max_value = 1.0
	s.step = 0.05
	s.value = g.sound.volume
	s.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	s.value_changed.connect(func(v: float): g.sound.set_volume(v); _save())
	row.add_child(s)
	_box.add_child(row)
	_button("Quit", func(): get_tree().quit())
	var how := _label("Yellow ladders lead up.  Walking, you stop at an edge; running or jumping takes you over.\nAwnings, crates and drink machines are a way up too.  A fall never hurts.", false)
	_box.add_child(how)


func _button(t: String, f: Callable) -> Button:
	var b := Button.new()
	b.text = t
	b.pressed.connect(f)
	_box.add_child(b)
	return b


func _name_day() -> void:
	_day.text = "Make it day" if g.want_night else "Make it night"


func _fit() -> void:
	var w := Vector2(get_viewport().get_visible_rect().size)
	var k := w.y / 1080.0
	for q in [[_keys, 26], [_line, 32], [_place, 26], [_e, 30]]:
		(q[0] as Label).add_theme_font_size_override("font_size", int(q[1] * k))
		(q[0] as Label).add_theme_constant_override("outline_size", int(10 * k))
	_title.get_child(0).add_theme_font_size_override("font_size", int(96 * k))
	_title.get_child(0).add_theme_constant_override("outline_size", int(22 * k))
	_title.get_child(1).add_theme_font_size_override("font_size", int(30 * k))
	_title.get_child(1).add_theme_constant_override("outline_size", int(10 * k))
	_title.position = Vector2(0, w.y * 0.71) # (over the road, where nothing else is written)
	_title.size = Vector2(w.x, 10)
	_keys.position = Vector2(0, w.y - 62 * k)
	_keys.size.x = w.x
	_line.position = Vector2(0, w.y - 150 * k)
	_line.size.x = w.x
	_place.position = Vector2(0, 28 * k)
	_place.size.x = w.x
	_dim.size = w
	for c in _box.get_children():
		if c is Button:
			c.add_theme_font_size_override("font_size", int(34 * k))
			c.custom_minimum_size = Vector2(460, 62) * k
			c.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
		elif c is Label:
			c.add_theme_font_size_override("font_size", int((72 if c.get_index() == 0 else 24) * k))
		elif c is HBoxContainer:
			c.get_child(0).add_theme_font_size_override("font_size", int(30 * k))
			c.get_child(1).custom_minimum_size = Vector2(320, 40) * k
	_box.add_theme_constant_override("separation", int(14 * k))
	_box.size = Vector2(w.x, 0)
	_box.position = Vector2(0, w.y * 0.12)


func open_menu() -> void:
	if open:
		return
	open = true
	_name_day()
	_menu.visible = true
	_box.get_child(1).grab_focus()


func close_menu() -> void:
	open = false
	_menu.visible = false


func _input(e: InputEvent) -> void:
	if open and e is InputEventKey and e.pressed and not e.echo and e.physical_keycode == KEY_ESCAPE:
		close_menu()
		get_viewport().set_input_as_handled()


func _save() -> void:
	var cfg := ConfigFile.new()
	cfg.set_value("sound", "volume", g.sound.volume)
	cfg.set_value("screen", "full", g.get_window().mode == Window.MODE_FULLSCREEN)
	cfg.save(CFG)


## (a picture is taken: no title, no keys)
func quiet() -> void:
	_quiet = true
	_title_t = 0.0
	_keys_t = 0.0


func tell(t: String, long := 4.5) -> void:
	_line.text = t
	_line_t = long


func tell_once(id: String, t: String) -> void:
	if _told.has(id) or _quiet or _line_t > 0.0 or _title_t > 0.0:
		return
	_told[id] = true
	tell(t, 6.0)


func seen(id: String) -> void:
	if id == "walk":
		_title_t = minf(_title_t, 1.2)


func place(n: String) -> void:
	if n == _now:
		return
	_now = n
	if n != "":
		_place.text = "on the roof of " + ("your house" if n == "Home" else n)
		_place_t = 2.6


func prompt(t: String, at: Vector2) -> void:
	_e.visible = t != "" and not _quiet
	if t != "":
		_e.text = t
		var p: Vector2 = get_viewport().get_canvas_transform() * at
		_e.size = Vector2(80, 40)
		_e.position = p - Vector2(40, 40)


func _process(dt: float) -> void:
	if not open:
		_title_t = maxf(0.0, _title_t - dt)
		_keys_t = maxf(0.0, _keys_t - dt)
		_line_t = maxf(0.0, _line_t - dt)
		_place_t = maxf(0.0, _place_t - dt)
	_title.modulate.a = clampf(_title_t, 0.0, 1.0)
	_keys.modulate.a = clampf(_keys_t, 0.0, 1.0)
	_line.modulate.a = clampf(_line_t * 2.0, 0.0, 1.0)
	_place.modulate.a = clampf(_place_t, 0.0, 0.85)
