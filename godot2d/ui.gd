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
var _keys_t := 18.0
var _title_t := 4.5
var _quiet := false
var _day: Button
var box: Box
var _hour: Label
var _link: Label
var _link_t := 6.0
var _was := false
var _book: Control              # Tab: the story so far
var _book_dim: ColorRect
var _book_text: RichTextLabel
var _book_pic: TextureRect
var _book_hint: Label
var _mark: Mark
var _black: ColorRect
var _edge: ColorRect            # the picture closes in when she has taken blows
var _edge_k := 0.0
var _teach: Label
var _anew: Button


## The yellow mark: over the one who calls, or at the edge of the picture, on the side where he is.
class Mark extends Control:
	var at := Vector2.ZERO
	var edge := false
	var k := 1.0
	var t := 0.0

	func _draw() -> void:
		var c := Color("ffcf4a")
		var dark := Color(0.08, 0.06, 0.14, 0.9)
		if edge:
			var a := (at - size / 2.0).angle()
			for q in [[1.35, dark], [1.0, c]]:
				var pts := PackedVector2Array()
				for p in [Vector2(26, 0), Vector2(-16, -17), Vector2(-7, 0), Vector2(-16, 17)]:
					pts.append(at + (p as Vector2).rotated(a) * k * q[0])
				draw_colored_polygon(pts, q[1])
		else:
			var up := sin(t * 5.0) * 5.0 * k
			for q in [[1.4, dark], [1.0, c]]:
				draw_colored_polygon(PackedVector2Array([at + Vector2(-15, -20) * k * q[0] + Vector2(0, up), at + Vector2(15, -20) * k * q[0] + Vector2(0, up), at + Vector2(0, 4) * k * q[0] + Vector2(0, up)]), q[1])


func _ready() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(CFG) == OK:
		g.sound.set_volume(float(cfg.get_value("sound", "volume", 0.8)))
		if cfg.get_value("screen", "full", false) and not g.args.has("shot"):
			g.full_screen()
	_keys = _label("W A S D  walk     Shift  run     Space  jump     E  talk / use     T  write     Tab  story     N  night     Esc  menu\nIn a fight:   Left click  punch     Right click  kick     Space  dodge")
	_line = _label("")
	_place = _label("")
	_e = _label("E")
	_title = VBoxContainer.new()
	_title.alignment = BoxContainer.ALIGNMENT_CENTER
	add_child(_title)
	for t in ["Lantern Street", "seen from above  ·  test " + Bridge.VERSION]:
		var l := _label(t, false)
		if t == "Lantern Street":
			l.add_theme_font_override("font", font)
		_title.add_child(l)
	_edge = ColorRect.new()
	_edge.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_edge.set_anchors_preset(Control.PRESET_FULL_RECT)
	var sh := Shader.new()
	sh.code = "shader_type canvas_item; uniform float k = 0.0; void fragment() { float d = length((UV - 0.5) * vec2(1.25, 1.35)); float a = smoothstep(0.78 - 0.42 * k, 0.98 - 0.25 * k, d) * min(1.0, k * 1.5); COLOR = vec4(mix(vec3(0.05, 0.02, 0.07), vec3(0.34, 0.04, 0.08), 0.45), a * 0.92); }"
	_edge.material = ShaderMaterial.new()
	_edge.material.shader = sh
	add_child(_edge)
	move_child(_edge, 0)
	_teach = _label("")
	_hour = _label("")
	_hour.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	_link = _label("")
	_link.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_mark = Mark.new()
	_mark.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_mark.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(_mark)
	box = Box.new()
	box.g = g
	add_child(box)
	_make_book()
	_make_menu()
	_black = ColorRect.new()
	_black.color = Color(0.03, 0.03, 0.09)
	_black.modulate.a = 0.0
	_black.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_black.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(_black)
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
	_day = _button("Night", func(): close_menu(); g.turn_day())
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
	_anew = _button("Begin again from day 1", func():
		if _anew.text.begins_with("Sure"):
			close_menu()
			g.anew()
		else:
			_anew.text = "Sure? Days, money and people met start over")
	_button("Quit", func(): get_tree().quit())
	var how := _label("Yellow ladders lead up.  Walking, you stop at an edge; running or jumping takes you over.\nAwnings, crates and drink machines are a way up too.  A dummy to practise on: the roof of your house. The portal by the bar: a test fight with three men.  A fall never hurts.\nWork: the yellow ring in the bar, the ramen shop, the laundry or the mart, in the morning (not on Sundays).\nIn a fight: E speaks to them first; left click punches, right click kicks, Space dodges. White flash: punch at the last moment. Red ring: dodge.\nNovelAI: open your story in the browser with the same scripts as for the 3D game – and close the 3D game first.", false)
	_box.add_child(how)


func _button(t: String, f: Callable) -> Button:
	var b := Button.new()
	b.text = t
	b.pressed.connect(f)
	_box.add_child(b)
	return b


func _name_day() -> void:
	_anew.text = "Begin again from day 1"
	_day.text = "Sleep until the next day" if g.night_on else "Let the night begin"


func _fit() -> void:
	var w := Vector2(get_viewport().get_visible_rect().size)
	var k := w.y / 1080.0
	for q in [[_keys, 26], [_line, 32], [_place, 26], [_e, 27], [_hour, 26], [_link, 24], [_teach, 34]]:
		(q[0] as Label).add_theme_font_size_override("font_size", int(q[1] * k))
		(q[0] as Label).add_theme_constant_override("outline_size", int(10 * k))
	_title.get_child(0).add_theme_font_size_override("font_size", int(96 * k))
	_title.get_child(0).add_theme_constant_override("outline_size", int(22 * k))
	_title.get_child(1).add_theme_font_size_override("font_size", int(30 * k))
	_title.get_child(1).add_theme_constant_override("outline_size", int(10 * k))
	_title.position = Vector2(0, w.y * 0.71) # (over the road, where nothing else is written)
	_title.size = Vector2(w.x, 10)
	_keys.position = Vector2(0, w.y - 78 * k)
	_keys.size.x = w.x
	_hour.position = Vector2(30, 24) * k
	_teach.position = Vector2(0, 96 * k)
	_teach.size.x = w.x
	_link.position = Vector2(w.x - 930 * k, 24 * k)
	_link.size.x = 900 * k
	box.fit(w)
	_fit_book(w)
	_mark.k = k
	_mark.size = w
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


## Everything that keeps her from walking.
func typing() -> bool:
	return box.typing or _book.visible or open


func _make_book() -> void:
	_book = Control.new()
	_book.visible = false
	add_child(_book)
	_book_dim = ColorRect.new()
	_book_dim.color = Color(0.05, 0.055, 0.14, 0.94)
	_book.add_child(_book_dim)
	_book_text = RichTextLabel.new()
	_book_text.bbcode_enabled = true
	_book_text.scroll_following = true
	_book.add_child(_book_text)
	_book_pic = TextureRect.new()
	_book_pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_book_pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	_book_pic.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_book.add_child(_book_pic)
	_book_hint = _label("Tab  back to the street      W S or the wheel  up and down", false)
	_book_hint.add_theme_color_override("font_color", Color("9fb0dc"))
	_book.add_child(_book_hint)


func _fit_book(w: Vector2) -> void:
	var k := w.y / 1080.0
	_book_dim.size = w
	var pic: bool = g.story.pic_tex != null
	_book_pic.visible = pic
	_book_pic.texture = g.story.pic_tex
	var wide := minf(1150.0 * k, w.x * (0.56 if pic else 0.8))
	_book_text.size = Vector2(wide, w.y - 170.0 * k)
	_book_text.position = Vector2(70.0 * k if pic else (w.x - wide) / 2.0, 60.0 * k)
	_book_pic.position = Vector2(wide + 110.0 * k, 60.0 * k)
	_book_pic.size = Vector2(w.x - wide - 170.0 * k, w.y - 170.0 * k)
	_book_text.add_theme_font_size_override("normal_font_size", maxi(9, int(29 * k)))
	_book_text.add_theme_constant_override("line_separation", int(7 * k))
	_book_hint.add_theme_font_size_override("font_size", int(24 * k))
	_book_hint.position = Vector2(0, w.y - 70 * k)
	_book_hint.size.x = w.x


func book() -> void:
	if _book.visible:
		_book.visible = false
		return
	var out: Array = []
	for q in g.story.log:
		var t := Box.clean(q[1])
		match q[0]:
			"her": out.append("[color=#8fc7ff]▸ %s[/color]" % t.replace("[", "[lb]"))
			"note": out.append("[color=#ffcf8a]%s[/color]" % t.replace("[", "[lb]"))
			_: out.append("\n".join(Array(t.split("\n")).map(func(l): return Box.colour(l))))
	var known: String = g.traits.line(g.story.hero_name if g.story.hero_name != "" else "you")
	if known != "":
		out.push_front("[color=#ffd98a]%s[/color]" % known)
	_book_text.text = "\n\n".join(out) if not out.is_empty() else "[color=#9fa6c8]Nothing yet. Open your story in NovelAI, then talk to someone (E).[/color]"
	_fit_book(Vector2(get_viewport().get_visible_rect().size))
	_book.visible = true


## The picture grows dark, something is done, and it comes back.
func dark(f: Callable, long := 0.0) -> void:
	var t := create_tween()
	t.tween_property(_black, "modulate:a", 1.0, 0.18)
	t.tween_interval(long)
	t.tween_callback(f)
	t.tween_property(_black, "modulate:a", 0.0, 0.25)


func hurt(k: float, dt: float) -> void:
	_edge_k = move_toward(_edge_k, clampf(k, 0.0, 1.0), dt * 2.0)
	_edge.visible = _edge_k > 0.01
	(_edge.material as ShaderMaterial).set_shader_parameter("k", _edge_k)


func teach(t: String) -> void:
	_teach.text = t
	_teach.visible = t != ""


func quiet_now() -> bool:
	return _quiet


func hour(t: String) -> void:
	_hour.text = t


func mark(at: Variant) -> void:
	_mark.visible = at != null and not _book.visible
	if at == null:
		return
	var p: Vector2 = get_viewport().get_canvas_transform() * (at as Vector2)
	var m := 60.0 * _mark.k
	var r := Rect2(Vector2(m, m), _mark.size - Vector2(m * 2.0, m * 2.0 + (270.0 * _mark.k if box.visible else 0.0)))
	_mark.edge = not r.has_point(p)
	_mark.at = p.clamp(r.position, r.end) if _mark.edge else p
	_mark.queue_redraw()


func _input(e: InputEvent) -> void:
	if e is InputEventKey and e.pressed and not open:
		if e.physical_keycode == KEY_TAB:
			if not e.echo:
				if box.typing:
					box.turn_kind()
				else:
					book()
			get_viewport().set_input_as_handled()
			return
		if e.physical_keycode == KEY_ESCAPE and (box.typing or _book.visible) and not e.echo:
			if box.typing:
				box.stop_typing()
			else:
				_book.visible = false
			get_viewport().set_input_as_handled()
			return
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
		_place.text = Rooms.label(n.trim_prefix("in ")) if n.begins_with("in ") else "on the roof of " + ("your house" if n == "Home" else n)
		_place_t = 2.6


func prompt(t: String, at: Vector2) -> void:
	_e.visible = t != "" and not _quiet
	if t != "":
		_e.text = t
		var p: Vector2 = get_viewport().get_canvas_transform() * at
		_e.size = Vector2(500, 40)
		_e.position = p - Vector2(250, 40)


func _process(dt: float) -> void:
	if not open:
		_title_t = maxf(0.0, _title_t - dt)
		_keys_t = maxf(0.0, _keys_t - dt)
		_line_t = maxf(0.0, _line_t - dt)
		_place_t = maxf(0.0, _place_t - dt)
	_title.modulate.a = clampf(_title_t, 0.0, 1.0)
	_keys.modulate.a = clampf(_keys_t, 0.0, 1.0)
	_mark.t += dt
	if _book.visible:
		var by := (1.0 if Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN) else 0.0) - (1.0 if Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP) else 0.0)
		if by != 0.0:
			_book_text.get_v_scroll_bar().value += by * dt * 900.0 * _mark.k
	var on: bool = g.story.linked()
	if on != _was:
		_was = on
		_link_t = 6.0
	_link.text = "NovelAI: connected" if on else "NovelAI: not connected"
	_link.add_theme_color_override("font_color", Color("9fe8b0") if on else Color("ffcf8a"))
	_link_t = maxf(0.0, _link_t - dt) if on else 6.0
	_link.modulate.a = 0.0 if _quiet else clampf(_link_t, 0.0, 1.0)
	_line.position.y = _mark.size.y - (380.0 if box.visible else 150.0) * _mark.k
	if box.visible:
		_title_t = 0.0
		_keys_t = 0.0
	_line.modulate.a = clampf(_line_t * 2.0, 0.0, 1.0)
	_place.modulate.a = clampf(_place_t, 0.0, 0.85)
