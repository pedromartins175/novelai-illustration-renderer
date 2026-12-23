class_name BondView
extends Control
## The book of the people she knows (K): on the left page who they are, on the right one what there is between them.
## Levels are words, never numbers or bars. And the small thought over someone who has something on his mind.

const PAPER := Color("f4ecd9")
const PAPER_2 := Color("eadfc6")
const INK := Color("2b2f45")
const SOFT := Color("675f63")
const RED := Color("b8432f")
const ROSE := Color("c2496f")
const GOLD := Color("c98a2b")
const COVER := Color("7d2f2a")
const FONT: Font = preload("res://fonts/mochiy_pop_one.woff2")
const ME := "@me"
const GROUPS := ["Close to you", "Friends", "Acquaintances", "Faces you have met"]
const MIND := "<svg xmlns='http://www.w3.org/2000/svg' width='224' height='240' viewBox='0 0 112 120'><g fill='#fbf3df' stroke='#2a1c20' stroke-width='6' stroke-linejoin='round'><circle cx='30' cy='110' r='5' stroke-width='5'/><circle cx='41' cy='95' r='8'/><path d='M34 80C16 82 5 70 10 56 2 42 12 27 27 27 32 9 56 3 68 14c15-7 32 3 31 18 12 9 11 28-2 35-1 13-17 20-29 14-9 9-26 8-34-1z'/></g>IN</svg>"
const DOTS := "<g fill='#e08a2e' stroke='#8a4a14' stroke-width='3'><circle cx='34' cy='50' r='7.500'/><circle cx='56' cy='50' r='7.500'/><circle cx='78' cy='50' r='7.500'/></g>"
const HEART := "<path d='M56 70C30 54 34 32 46 32c5 0 9 4 10 8 1-4 5-8 10-8 12 0 16 22-10 38z' fill='#dc4470' stroke='#7e1f40' stroke-width='3' stroke-linejoin='round'/><path d='M43 44c0-3 2-5 4-5' fill='none' stroke='#fbd3de' stroke-width='3' stroke-linecap='round'/>"
const ASK := "<path d='M42 40c0-22 30-22 30-3 0 12-15 11-15 23' fill='none' stroke='#8a4a14' stroke-width='13' stroke-linecap='round'/><path d='M42 40c0-22 30-22 30-3 0 12-15 11-15 23' fill='none' stroke='#e08a2e' stroke-width='7' stroke-linecap='round'/><circle cx='57' cy='74' r='6' fill='#e08a2e' stroke='#8a4a14' stroke-width='3'/>"
const MEET := "<circle cx='56' cy='50' r='23' fill='#ffe2a0' stroke='#8a4a14' stroke-width='5'/><path d='M56 36v15l10 7' fill='none' stroke='#8a4a14' stroke-width='5' stroke-linecap='round' stroke-linejoin='round'/>"
const TALE := "<svg xmlns='http://www.w3.org/2000/svg' width='56' height='72' viewBox='0 0 28 36'><path d='M4 2h20v31l-10-8-10 8z' fill='#b8432f' stroke='#5e1f1a' stroke-width='2.5' stroke-linejoin='round'/><path d='M14 8l2.1 4.5 4.9.6-3.6 3.3 1 4.8L14 18.800l-4.400 2.400 1-4.800L7 13.100l4.900-.6z' fill='#f4ecd9'/></svg>"

static var _pics := {}

var k: Known
var who := ""                  # whose page is open
var _book: PanelContainer
var _rows: VBoxContainer
var _page: VBoxContainer
var _left: ScrollContainer
var _right: ScrollContainer
var _order: Array = []         # the keys as they stand on the left
var _by := {}                  # key → its row
var _bold: FontVariation
var _tick := 0.0
var _drew := ""


## A head and shoulders, drawn from what someone looks like.
class Face extends Control:
	var look := {}
	var tint := Color("d9c7a2")

	func _init(l: Dictionary, px: float) -> void:
		look = l
		custom_minimum_size = Vector2(px, px)
		size_flags_vertical = Control.SIZE_SHRINK_CENTER
		mouse_filter = Control.MOUSE_FILTER_IGNORE

	func _draw() -> void:
		var u := size.x / 100.0
		var m := size / 2.0
		var ink := Color("2b2430")
		var hair := Color(str(look.get("hair", "#444444")))
		var skin := Color(str(look.get("skin", "#eec39a")))
		var shirt := Color(str(look.get("shirt", "#8a8f9a")))
		var bald: bool = str(look.get("style", "")) == "bald"
		draw_circle(m, 49 * u, tint)
		var her: bool = look.get("fem", false)
		if her: # (long hair behind the shoulders, and the ears if she has them)
			for o in [[2.0, ink], [0.0, hair]]:
				var back := PackedVector2Array()
				for i in 21:
					var ab := PI + PI * i / 20.0
					back.append(m + Vector2(cos(ab) * (29.0 + o[0]), -10 + sin(ab) * (27.0 + o[0])) * u)
				for q in [Vector2(31 + o[0], 18), Vector2(27, 34 + o[0]), Vector2(-27, 34 + o[0]), Vector2(-31 - o[0], 18)]:
					back.append(m + q * u)
				draw_colored_polygon(back, o[1])
			if str(look.get("ears", "")) == "cat":
				for sx in [-1.0, 1.0]:
					draw_colored_polygon(PackedVector2Array([m + Vector2(sx * 29, -22) * u, m + Vector2(sx * 25, -47) * u, m + Vector2(sx * 6, -34) * u]), ink)
					draw_colored_polygon(PackedVector2Array([m + Vector2(sx * 26.5, -24) * u, m + Vector2(sx * 23.5, -42) * u, m + Vector2(sx * 9, -33) * u]), hair)
					draw_colored_polygon(PackedVector2Array([m + Vector2(sx * 24, -28) * u, m + Vector2(sx * 22.5, -37) * u, m + Vector2(sx * 14, -33) * u]), Color("f3b6c0"))
		# (shoulders, cut to the round frame)
		var body := PackedVector2Array()
		for i in 25:
			var a := PI * (0.12 + 0.76 * i / 24.0)
			body.append(m + Vector2(cos(a), sin(a)) * 48 * u)
		for p in [Vector2(-31, 27), Vector2(-14, 18), Vector2(14, 18), Vector2(31, 27)]:
			body.append(m + p * u)
		draw_colored_polygon(body, shirt)
		draw_polyline(PackedVector2Array([m + Vector2(-43, 20) * u, m + Vector2(-31, 27) * u, m + Vector2(-14, 18) * u]), ink, 2.2 * u, true)
		draw_polyline(PackedVector2Array([m + Vector2(43, 20) * u, m + Vector2(31, 27) * u, m + Vector2(14, 18) * u]), ink, 2.2 * u, true)
		draw_rect(Rect2(m + Vector2(-9, 6) * u, Vector2(18, 18) * u), skin.darkened(0.14))
		if not bald and not her:
			_oval(m + Vector2(0, -13) * u, Vector2(27, 27) * u, ink)
			_oval(m + Vector2(0, -13) * u, Vector2(25, 25) * u, hair)
		_oval(m + Vector2(-22, -5) * u, Vector2(5, 7) * u, skin.darkened(0.08))
		_oval(m + Vector2(22, -5) * u, Vector2(5, 7) * u, skin.darkened(0.08))
		_oval(m + Vector2(0, -6) * u, Vector2(23.5, 26.5) * u, ink)
		_oval(m + Vector2(0, -6) * u, Vector2(21.5, 24.5) * u, skin)
		if look.get("beard", false):
			var b := PackedVector2Array()
			for i in 17:
				var a2 := PI * i / 16.0
				b.append(m + Vector2(cos(a2) * 21.5, -3 + sin(a2) * 21.5) * u)
			for i in 9:
				var a3 := PI - PI * i / 8.0
				b.append(m + Vector2(cos(a3) * 15.0, -3 + sin(a3) * 6.5) * u)
			draw_colored_polygon(b, hair.lerp(skin, 0.12))
		if not bald: # (a fringe)
			var f := PackedVector2Array()
			for i in 17:
				var a4 := PI + PI * i / 16.0
				f.append(m + Vector2(cos(a4) * 23.0, -10 + sin(a4) * 22.0) * u)
			for p in [Vector2(17, -17), Vector2(9, -12), Vector2(4, -19), Vector2(-5, -12), Vector2(-11, -18), Vector2(-18, -11)]:
				f.append(m + p * u)
			draw_colored_polygon(f, hair)
		for sx in [-1.0, 1.0]:
			_oval(m + Vector2(sx * 8.5, -4) * u, Vector2(2.3, 3.4) * u, ink)
			if her:
				_oval(m + Vector2(sx * 8.5, -4) * u, Vector2(3.1, 4.3) * u, ink)
				_oval(m + Vector2(sx * 8.5 + 1, -5.4) * u, Vector2(1.1, 1.4) * u, Color.WHITE)
				_oval(m + Vector2(sx * 13.5, 3) * u, Vector2(3.2, 1.8) * u, Color(0.95, 0.5, 0.5, 0.45))
			draw_line(m + Vector2(sx * 5.5, -11) * u, m + Vector2(sx * 12, -11.5) * u, ink.lerp(hair, 0.4), 2.2 * u, true)
		draw_arc(m + Vector2(0, 5) * u, 5 * u, 0.35, PI - 0.35, 8, ink, 1.8 * u, true)
		draw_arc(m, 48.5 * u, 0, TAU, 48, Color("6d5a44"), 2.4 * u, true)

	func _oval(at: Vector2, r: Vector2, c: Color) -> void:
		var pts := PackedVector2Array()
		for i in 24:
			pts.append(at + Vector2(cos(TAU * i / 24.0), sin(TAU * i / 24.0)) * r)
		draw_colored_polygon(pts, c)


static func pic(name: String) -> Texture2D:
	if not _pics.has(name):
		var svg := TALE
		if name != "tale":
			svg = MIND.replace("IN<", {"heart": HEART, "ask": ASK, "meet": MEET}.get(name, DOTS) + "<")
		var img := Image.new()
		if img.load_svg_from_string(svg) != OK:
			img = Image.create(8, 8, false, Image.FORMAT_RGBA8)
		img.generate_mipmaps()
		_pics[name] = ImageTexture.create_from_image(img)
	return _pics[name]


## What stands for a trait, richer with every step: a flower that opens, a kite that climbs, a cup that fills and is shared.
static func emblem(t: String, n: int) -> Texture2D:
	var id := "%s%d" % [t, n]
	if _pics.has(id):
		return _pics[id]
	var o := "stroke='#3a2a30' stroke-width='4' stroke-linejoin='round' stroke-linecap='round'"
	var d := ""
	if n >= 5: # (the light behind it)
		d += "<circle cx='64' cy='60' r='56' fill='#ffe9a8'/>"
		for i in 12:
			var a := TAU * i / 12.0
			d += "<path d='M%.1f %.1fL%.1f %.1f' stroke='#e8b23a' stroke-width='4' stroke-linecap='round'/>" % [64 + cos(a) * 49, 60 + sin(a) * 49, 64 + cos(a) * 57, 60 + sin(a) * 57]
	match t:
		"charm":
			d += "<path d='M64 118C62 100 66 86 64 66' fill='none' stroke='#3f8a4a' stroke-width='6' stroke-linecap='round'/>"
			if n >= 2: d += "<path d='M64 104c-20 4-28-8-30-16 16-4 28 2 30 16z' fill='#6fbf6a' %s/>" % o
			if n >= 3: d += "<path d='M65 96c18 4 28-6 30-16-16-4-28 2-30 16z' fill='#6fbf6a' %s/>" % o
			if n == 0:
				d += "<path d='M64 66c-9-4-9-18 0-26 9 8 9 22 0 26z' fill='#9fcf8a' %s/>" % o
			elif n == 1:
				d += "<path d='M64 70c-17-5-16-27-9-36l9 9 9-9c7 9 8 31-9 36z' fill='#ff9fb4' %s/>" % o
			else:
				var rings: Array = [[5, 17.0, 13.0, "#ffb3c4"]] if n == 2 else [[8 if n > 3 else 7, 24.0 if n > 3 else 21.0, 13.0, "#ff8fa8"], [5, 12.0, 11.0, "#ffc4d0"]]
				for q in rings:
					for i in int(q[0]):
						var a2 := TAU * i / float(q[0]) - PI / 2.0
						d += "<ellipse cx='%.1f' cy='%.1f' rx='%.1f' ry='%.1f' transform='rotate(%.1f %.1f %.1f)' fill='%s' %s/>" % [64 + cos(a2) * q[1], 48 + sin(a2) * q[1], q[2], q[2] * 0.72, rad_to_deg(a2), 64 + cos(a2) * q[1], 48 + sin(a2) * q[1], q[3], o]
				d += "<circle cx='64' cy='48' r='9' fill='#ffd45a' %s/>" % o
				if n >= 4: d += "<path d='M22 26l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM104 66l2 6 6 2-6 2-2 6-2-6-6-2 6-2z' fill='#fff2b0' %s/>" % o.replace("'4'", "'2.500'")
		"courage":
			if n >= 2: d += "<path d='M52 78c-10 8 6 14-6 22s4 12-8 20' fill='none' stroke='#3a2a30' stroke-width='4' stroke-linecap='round'/>"
			if n >= 3:
				for q in [[50, 92], [40, 108]]:
					d += "<path d='M%d %dl-10-6v12zl10-6v12z' fill='#ffcf5a' %s/>" % [q[0], q[1], o]
			var c: Array = [["#cfc6bb", "#cfc6bb"], ["#7fb0e0", "#7fb0e0"], ["#5f97dc", "#8fc0ee"], ["#5f97dc", "#ff7a6a"], ["#4a80d0", "#ff6a5a"], ["#3a6cc4", "#ff5a4a"]][n]
			d += "<path d='M78 12L104 50 54 80 40 36z' fill='%s' %s/><path d='M78 12L54 80 40 36z' fill='%s' %s/><path d='M40 36L104 50' %s/>" % [c[0], o, c[1], o, o]
			if n >= 4: d += "<path d='M84 28l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z' fill='#ffe08a' %s/>" % o.replace("'4'", "'2.500'")
			if n >= 4: d += "<path d='M10 60h18M6 72h14M104 96h16M96 108h16' stroke='#8fc0ee' stroke-width='5' stroke-linecap='round'/>"
		"empathy":
			if n >= 2: d += "<path d='M46 34c-7-9 7-12 0-24M62 34c-7-9 7-12 0-24' fill='none' stroke='#b9aeb0' stroke-width='5' stroke-linecap='round'/>"
			if n >= 3: d += "<path d='M14 98h86c-6 13-80 13-86 0z' fill='#fffaf0' %s/>" % o
			d += "<path d='M82 52h8c18 0 16 28-6 27' fill='none' stroke='#3a2a30' stroke-width='12' stroke-linecap='round'/><path d='M82 52h8c18 0 16 28-6 27' fill='none' stroke='%s' stroke-width='5' stroke-linecap='round'/>" % ("#cfc6bb" if n == 0 else "#7fc8b4")
			d += "<path d='M26 42h60c0 34-6 54-30 54S26 76 26 42z' fill='%s' %s/>" % ["#cfc6bb" if n == 0 else "#7fc8b4", o]
			if n >= 1: d += "<ellipse cx='56' cy='43' rx='29' ry='7' fill='#c98a4a' %s/>" % o
			if n >= 3: d += "<path d='M56 84c-22-13-15-28-5-27 3 0 4 2 5 4 1-2 2-4 5-4 10-1 17 14-5 27z' fill='#ff7a90' %s/>" % o.replace("'4'", "'3'")
			if n >= 4: d += "<path d='M90 82h30c0 18-3 28-15 28s-15-10-15-28z' fill='#ffcf5a' %s/><ellipse cx='105' cy='83' rx='14.500' ry='4' fill='#c98a4a' %s/>" % [o.replace("'4'", "'3.500'"), o.replace("'4'", "'3'")]
	var img := Image.new()
	if img.load_svg_from_string("<svg xmlns='http://www.w3.org/2000/svg' width='256' height='256' viewBox='0 0 128 128'>" + d + "</svg>") != OK:
		img = Image.create(8, 8, false, Image.FORMAT_RGBA8)
	img.generate_mipmaps()
	_pics[id] = ImageTexture.create_from_image(img)
	return _pics[id]


static func _flat(c: Color, round := 0, pad := 0.0) -> StyleBoxFlat:
	var s := StyleBoxFlat.new()
	s.bg_color = c
	s.set_corner_radius_all(round)
	s.set_content_margin_all(pad)
	return s


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	visible = false
	_bold = FontVariation.new()
	_bold.base_font = ThemeDB.fallback_font
	_bold.variation_embolden = 0.7
	_book = PanelContainer.new()
	var cover := _flat(COVER, 14, 11)
	cover.shadow_color = Color(0, 0, 0, 0.45)
	cover.shadow_size = 22
	cover.border_color = COVER.darkened(0.35)
	cover.set_border_width_all(2)
	_book.add_theme_stylebox_override("panel", cover)
	_book.mouse_filter = Control.MOUSE_FILTER_STOP
	_book.mouse_force_pass_scroll_events = false # (the wheel turns the pages here, it does not move the camera)
	add_child(_book)
	var two := HBoxContainer.new()
	two.add_theme_constant_override("separation", 0)
	_book.add_child(two)
	var l := _side(two, true)
	l.custom_minimum_size.x = 404
	var r := _side(two, false)
	r.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var lv := VBoxContainer.new()
	lv.add_theme_constant_override("separation", 6)
	l.add_child(lv)
	var head := HBoxContainer.new()
	lv.add_child(head)
	var title := _text("People you know", 24, INK, FONT)
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_child(title)
	_left = _scroll(lv)
	_rows = _left.get_child(0).get_child(0)
	_rows.add_theme_constant_override("separation", 3)
	lv.add_child(_text("K closes · W S or a click: who", 16, SOFT))
	_right = _scroll(r)
	_page = _right.get_child(0).get_child(0)
	_page.add_theme_constant_override("separation", 7)


func _side(to: Control, left: bool) -> PanelContainer:
	var p := PanelContainer.new()
	var s := _flat(PAPER if not left else PAPER.lerp(PAPER_2, 0.45), 0, 20)
	s.content_margin_top = 16
	s.content_margin_bottom = 12
	if left:
		s.corner_radius_top_left = 7
		s.corner_radius_bottom_left = 7
		s.content_margin_right = 12
		s.border_width_right = 2
		s.border_color = Color("c9b893")
	else:
		s.corner_radius_top_right = 7
		s.corner_radius_bottom_right = 7
		s.content_margin_left = 28
	p.add_theme_stylebox_override("panel", s)
	p.mouse_filter = Control.MOUSE_FILTER_PASS
	to.add_child(p)
	if not left: # (the fold)
		var g := Gradient.new()
		g.set_color(0, Color(0.35, 0.24, 0.12, 0.26))
		g.set_color(1, Color(0.35, 0.24, 0.12, 0.0))
		var t := GradientTexture2D.new()
		t.gradient = g
		t.width = 32
		t.height = 4
		var fold := TextureRect.new()
		fold.texture = t
		fold.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		fold.stretch_mode = TextureRect.STRETCH_SCALE
		fold.mouse_filter = Control.MOUSE_FILTER_IGNORE
		fold.show_behind_parent = false
		var free := Control.new()
		free.mouse_filter = Control.MOUSE_FILTER_IGNORE
		p.add_child(free)
		free.add_child(fold)
		free.resized.connect(func():
			fold.position = Vector2(-28, -16)
			fold.size = Vector2(26, free.size.y + 28))
	return p


func _scroll(to: Control) -> ScrollContainer:
	var s := ScrollContainer.new()
	s.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	s.size_flags_vertical = Control.SIZE_EXPAND_FILL
	s.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var bar := s.get_v_scroll_bar()
	bar.add_theme_stylebox_override("scroll", _flat(Color(0.4, 0.3, 0.2, 0.10), 4))
	for st in ["grabber", "grabber_highlight", "grabber_pressed"]:
		var gr := _flat(Color(0.45, 0.33, 0.22, 0.45 if st == "grabber" else 0.7), 4, 4)
		bar.add_theme_stylebox_override(st, gr)
	bar.custom_minimum_size.x = 9
	to.add_child(s)
	var v := VBoxContainer.new()
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	v.mouse_filter = Control.MOUSE_FILTER_PASS
	var m := MarginContainer.new() # (room for the bar beside what is written)
	m.add_theme_constant_override("margin_right", 16)
	m.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	m.mouse_filter = Control.MOUSE_FILTER_PASS
	m.add_child(v)
	s.add_child(m)
	return s


func _text(t: String, px: int, c: Color, f: Font = null, wrap := false) -> Label:
	var l := Label.new()
	l.text = t
	l.add_theme_font_size_override("font_size", px)
	l.add_theme_color_override("font_color", c)
	if f:
		l.add_theme_font_override("font", f)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if wrap:
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	return l


func _icon(name: String, h: float) -> TextureRect:
	var t := TextureRect.new()
	t.texture = pic(name)
	t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	t.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	t.custom_minimum_size = Vector2(h * (0.78 if name == "tale" else 0.94), h)
	t.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	t.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	t.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return t


# ---- open and closed ----
func open(on: bool) -> void:
	visible = on
	if on:
		_drew = ""
		fill()
		_left.scroll_vertical = 0
		if not _order.is_empty() and not _order.has(who):
			who = _order[mini(1, _order.size() - 1)]
		pick(who)


func _process(_dt: float) -> void:
	if not visible:
		return
	var w: float = size.x - (574.0 if k.g.story_panel.visible else 0.0) # (beside the story, when that is open)
	_book.size = Vector2(minf(1080.0, w - 24.0), minf(740.0, size.y - 110.0))
	_book.position = Vector2((w - _book.size.x) / 2.0, (size.y - _book.size.y) / 2.0 + 10.0)
	_tick -= _dt
	if _tick <= 0.0: # (something may change while it is open)
		_tick = 0.5
		fill()


func key(e: InputEvent) -> bool:
	if e is InputEventKey and e.pressed and e.physical_keycode in [KEY_W, KEY_S, KEY_UP, KEY_DOWN, KEY_PAGEUP, KEY_PAGEDOWN]:
		if e.physical_keycode in [KEY_PAGEUP, KEY_PAGEDOWN]:
			_right.scroll_vertical += 240 if e.physical_keycode == KEY_PAGEDOWN else -240
		elif not _order.is_empty():
			pick(_order[clampi(_order.find(who) + (1 if e.physical_keycode in [KEY_S, KEY_DOWN] else -1), 0, _order.size() - 1)])
		return true
	return false


func group(key_: String) -> int:
	var b: Dictionary = k.g.bonds.book.get(key_, {})
	var t := int(b.get("trust", 0))
	if t >= 3 or int(b.get("heart", 0)) >= 2 or b.get("together", false):
		return 0
	return 3 - t


## The left page, when something has changed.
func fill() -> void:
	if not visible:
		return
	var ks: Array = k.book.keys()
	var now := str(hash([k.book, k.g.bonds.book, k.g.day.day, k.g.traits.data, k.g.hero_name]))
	if now == _drew:
		return
	_drew = now
	ks.sort_custom(func(a, b):
		var ga := group(a)
		var gb := group(b)
		if ga != gb:
			return ga < gb
		var ra := 0 if k.g.bonds.ready(a) != "" else (1 if Bonds.EIGHT.has(a) else 2) # (who has something on his mind first)
		var rb := 0 if k.g.bonds.ready(b) != "" else (1 if Bonds.EIGHT.has(b) else 2)
		if ra != rb:
			return ra < rb
		return (int(k.book[a].at) > int(k.book[b].at) if int(k.book[a].at) != int(k.book[b].at) else str(k.book[a].n) < str(k.book[b].n)))
	for c in _rows.get_children():
		_rows.remove_child(c)
		c.queue_free()
	_order = [ME] + ks
	_by = {}
	var at := -1
	_rows.add_child(_row_me())
	for q in ks:
		if group(q) != at:
			at = group(q)
			var h := _text(GROUPS[at], 16, RED, FONT)
			h.custom_minimum_size.y = 32 if _rows.get_child_count() > 0 else 24
			h.vertical_alignment = VERTICAL_ALIGNMENT_BOTTOM
			_rows.add_child(h)
		_rows.add_child(_row(q))
	if ks.is_empty():
		_rows.add_child(_text("Nobody yet. Talk to people (E), work, or answer a call at night.", 18, SOFT, null, true))
	_show_page()


func _words(key_: String) -> String:
	var b: Dictionary = k.g.bonds.book.get(key_, {})
	var t: String = Bonds.TRUST[int(b.get("trust", 0))]
	if b.get("together", false):
		return t + " · together"
	return t + ((" · " + str(Bonds.HEART[int(b.heart)])) if int(b.get("heart", 0)) > 0 else "")


func _row(q: String) -> Control:
	var p := _row_of(q, k.book[q].look, str(k.book[q].n), _words(q))
	var h := p.get_child(0)
	var r: String = k.g.bonds.ready(q)
	if r != "":
		h.add_child(_icon(r, 32))
	if Bonds.EIGHT.has(q):
		h.add_child(_icon("tale", 22))
	return p


func _row_of(q: String, look: Dictionary, name: String, words: String) -> Control:
	var p := PanelContainer.new()
	p.mouse_filter = Control.MOUSE_FILTER_STOP
	p.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	p.set_meta("who", q)
	p.gui_input.connect(func(e: InputEvent):
		if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
			pick(q))
	p.mouse_entered.connect(func(): if who != q: p.add_theme_stylebox_override("panel", _row_box(1)))
	p.mouse_exited.connect(func(): p.add_theme_stylebox_override("panel", _row_box(2 if who == q else 0)))
	p.add_theme_stylebox_override("panel", _row_box(2 if who == q else 0))
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 10)
	h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.add_child(h)
	h.add_child(Face.new(look, 46.0))
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", -3)
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	v.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	h.add_child(v)
	for l in [_text(name, 19, INK, _bold), _text(words, 17, SOFT)]:
		l.clip_text = true
		l.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
		v.add_child(l)
	_by[q] = p
	return p


## She herself, before all the others.
func _row_me() -> Control:
	var p := _row_of(ME, k.g.hero_face(), k.g.hero_name if str(k.g.hero_name) != "" else "You", "what you are known for")
	return p


func _row_box(st: int) -> StyleBoxFlat:
	var s := _flat([Color(1, 1, 1, 0.0), Color(1, 1, 1, 0.35), Color(1, 1, 1, 0.8)][st], 6)
	s.content_margin_left = 9
	s.content_margin_right = 8
	s.content_margin_top = 4
	s.content_margin_bottom = 4
	if st == 2:
		s.border_width_left = 5
		s.border_color = RED
	return s


## His page.
func pick(q: String) -> void:
	if q != ME and not k.book.has(q):
		_show_page()
		return
	if _by.has(who):
		_by[who].add_theme_stylebox_override("panel", _row_box(0))
	who = q
	if _by.has(q):
		_by[q].add_theme_stylebox_override("panel", _row_box(2))
		_into_view(q)
	_right.scroll_vertical = 0
	_show_page()


func _into_view(q: String) -> void:
	await get_tree().process_frame # (first the rows are laid out)
	await get_tree().process_frame
	if visible and _by.has(q) and is_instance_valid(_by[q]):
		if q == _order[0]:
			_left.scroll_vertical = 0
		else:
			_left.ensure_control_visible(_by[q])


func _show_page() -> void:
	for c in _page.get_children():
		_page.remove_child(c)
		c.queue_free()
	if who == ME:
		_page_me()
		return
	if not k.book.has(who):
		return
	var e: Dictionary = k.book[who]
	var b: Dictionary = k.g.bonds.of(who)
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 20)
	_page.add_child(h)
	h.add_child(Face.new(e.look, 118.0))
	var v := VBoxContainer.new()
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	v.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	v.add_theme_constant_override("separation", 5)
	h.add_child(v)
	v.add_child(_text(str(e.n), 28, INK, FONT, true))
	v.add_child(_text(_who_is(who), 17, SOFT, null, true))
	var chips := HFlowContainer.new()
	chips.add_theme_constant_override("h_separation", 10)
	v.add_child(chips)
	chips.add_child(_chip(str(Bonds.TRUST[int(b.trust)]).capitalize(), RED, int(b.trust) >= 2))
	if b.together:
		chips.add_child(_chip("Together", ROSE, true))
	elif int(b.heart) > 0:
		chips.add_child(_chip(str(Bonds.HEART[int(b.heart)]).left(1).to_upper() + str(Bonds.HEART[int(b.heart)]).substr(1), ROSE, int(b.heart) >= 3))
	if Bonds.EIGHT.has(who):
		h.add_child(_icon("tale", 44))
		h.get_child(-1).size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	var r: String = k.g.bonds.ready(who)
	if r != "":
		var p := PanelContainer.new()
		var s := _flat(Color("fbe3b4") if r == "trust" else Color("f8d5da"), 8, 8)
		s.content_margin_left = 14
		p.add_theme_stylebox_override("panel", s)
		var ph := HBoxContainer.new()
		ph.add_theme_constant_override("separation", 12)
		p.add_child(ph)
		ph.add_child(_icon(r, 38))
		ph.add_child(_text("Something is on his mind.", 19, INK, _bold))
		_page.add_child(p)
	if b.together: # (a ribbon across the page)
		var rb := PanelContainer.new()
		var rs := _flat(Color("f3c9d3"), 0, 7)
		rs.content_margin_left = 14
		rs.border_width_left = 7
		rs.border_color = ROSE
		rb.add_theme_stylebox_override("panel", rs)
		var since := int(b.extra.get("since", k.g.day.day))
		rb.add_child(_text("You are together" + (" – since %s" % ("yesterday" if since == int(k.g.day.day) - 1 else "day %d" % since) if since < int(k.g.day.day) else ""), 18, Color("7e1f40"), _bold))
		_page.add_child(rb)
	if str(b.why) != "":
		_head("Lately")
		_page.add_child(_line(str(b.why).left(1).to_upper() + str(b.why).substr(1), _ago(int(b.why_d))))
	if not (b.likes as Array).is_empty() or not (b.dislikes as Array).is_empty():
		_head("What you have learned about him")
		if not (b.likes as Array).is_empty():
			_page.add_child(_pair("Likes", ", ".join(b.likes)))
		if not (b.dislikes as Array).is_empty():
			_page.add_child(_pair("Dislikes", ", ".join(b.dislikes)))
	if k.g.favours.knows(who):
		_head("What he does for you")
		var fh := HBoxContainer.new()
		fh.add_theme_constant_override("separation", 12)
		var ft := TextureRect.new()
		ft.texture = DateBoard.pic({"mariko": "drink", "goro": "food", "hugo": "taxi", "noel": "note1", "saeko": "care", "daigo": "view", "leo": "music", "aya": "shrine"}[who])
		ft.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		ft.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		ft.custom_minimum_size = Vector2(34, 34)
		ft.mouse_filter = Control.MOUSE_FILTER_IGNORE
		fh.add_child(ft)
		var fl := _text(str(Favours.KNOWN[who]), 18, INK, null, true)
		fl.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		fh.add_child(fl)
		_page.add_child(fh)
	if not (b.told as Array).is_empty():
		_head("What he has told you")
		for t in b.told:
			var q := PanelContainer.new()
			var s2 := _flat(Color(1, 1, 1, 0.45), 4, 9)
			s2.content_margin_left = 14
			s2.border_width_left = 4
			s2.border_color = GOLD
			q.add_theme_stylebox_override("panel", s2)
			q.add_child(_text(str(t), 18, INK, null, true))
			_page.add_child(q)
	var notes: Array = (e.notes as Array).duplicate()
	notes.reverse()
	if not notes.is_empty():
		_head("What has passed")
		for nt in notes:
			_page.add_child(_line(str(nt.t).left(1).to_upper() + str(nt.t).substr(1), _ago(int(nt.d)), 17))
	for c in _page.find_children("*", "Control", true, false): # (the wheel is the page's)
		if not c.mouse_filter == Control.MOUSE_FILTER_IGNORE:
			c.mouse_filter = Control.MOUSE_FILTER_PASS


## Her own page: three things she comes to be known for, in words, each with its picture.
func _page_me() -> void:
	var g: Node = k.g
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 20)
	_page.add_child(h)
	h.add_child(Face.new(g.hero_face(), 118.0))
	var v := VBoxContainer.new()
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	v.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	h.add_child(v)
	v.add_child(_text(str(g.hero_name) if str(g.hero_name) != "" else "You", 30, INK, FONT, true))
	v.add_child(_text("What people on %s say of you" % City.STREET, 17, SOFT, null, true))
	_page.add_child(_gap(6))
	for t in Traits.ORDER:
		var n: int = g.traits.step(t)
		var p := PanelContainer.new()
		var s := _flat(Color(1, 1, 1, 0.5 if n > 0 else 0.22), 10, 12)
		s.border_width_left = 6
		s.border_color = {"charm": ROSE, "courage": Color("3a6cc4"), "empathy": Color("3f9a86")}[t] if n > 0 else Color("c9b893")
		s.content_margin_left = 18
		p.add_theme_stylebox_override("panel", s)
		_page.add_child(p)
		var ph := HBoxContainer.new()
		ph.add_theme_constant_override("separation", 20)
		p.add_child(ph)
		var pic_ := TextureRect.new()
		pic_.texture = emblem(t, n)
		pic_.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		pic_.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		pic_.custom_minimum_size = Vector2(104, 104)
		pic_.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
		pic_.mouse_filter = Control.MOUSE_FILTER_IGNORE
		if n == 0:
			pic_.modulate = Color(1, 1, 1, 0.55)
		ph.add_child(pic_)
		var pv := VBoxContainer.new()
		pv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		pv.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		pv.add_theme_constant_override("separation", 4)
		ph.add_child(pv)
		pv.add_child(_text(str(t).capitalize(), 16, s.border_color if n > 0 else SOFT, FONT))
		var w: String = g.traits.word(t)
		pv.add_child(_text(w.left(1).to_upper() + w.substr(1) if w != "" else "Nobody says anything of the kind yet", 23 if n > 0 else 18, INK if n > 0 else SOFT, _bold if n > 0 else null, true))
		var l: Dictionary = g.traits.data.last.get(t, {})
		if not l.is_empty():
			pv.add_child(_text("Lately: %s, %s" % [l.t, _ago(int(l.d))], 17, SOFT, null, true))


func _gap(h: float) -> Control:
	var c := Control.new()
	c.custom_minimum_size.y = h
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return c


func _who_is(q: String) -> String:
	var job := str(k.g.folk.get(q, {}).get("job", ""))
	var t := job if job != "" else str(k.book[q].text)
	var kind := str(k.book[q].kind)
	if job == "":
		t += {"rescued": " – someone you helped one night", "customer": " – a customer"}.get(kind, "")
	return t.left(1).to_upper() + t.substr(1)


func _ago(d: int) -> String:
	var n: int = int(k.g.day.day) - d
	return "today" if n <= 0 else ("yesterday" if n == 1 else "%d days ago" % n)


func _head(t: String) -> void:
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 10)
	h.custom_minimum_size.y = 34
	h.add_child(_text(t, 17, RED, FONT))
	h.get_child(0).size_flags_vertical = Control.SIZE_SHRINK_END
	var line := ColorRect.new()
	line.color = Color(RED, 0.3)
	line.custom_minimum_size = Vector2(10, 2)
	line.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	line.size_flags_vertical = Control.SIZE_SHRINK_END
	line.mouse_filter = Control.MOUSE_FILTER_IGNORE
	h.add_child(line)
	_page.add_child(h)


func _line(t: String, when: String, px := 18) -> Control:
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 14)
	h.add_child(_text(t, px, INK, null, true))
	var w := _text(when, 16, SOFT)
	w.custom_minimum_size.x = 92
	w.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	w.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	h.add_child(w)
	return h


func _pair(a: String, t: String) -> Control:
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 14)
	var l := _text(a, 17, SOFT)
	l.custom_minimum_size.x = 72
	l.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	h.add_child(l)
	h.add_child(_text(t, 18, INK, null, true))
	return h


func _chip(t: String, c: Color, full: bool) -> Control:
	var p := PanelContainer.new()
	var s := _flat(c if full else Color(c, 0.0), 5, 3)
	s.content_margin_left = 12
	s.content_margin_right = 12
	s.border_color = c
	s.set_border_width_all(2)
	p.add_theme_stylebox_override("panel", s)
	p.add_child(_text(t, 16, PAPER if full else c, FONT))
	return p


## All that the book says, as plain text (for tests).
func plain() -> String:
	var t := "People you know\n"
	for q in _order.slice(1):
		var b: Dictionary = k.g.bonds.of(q)
		t += "%s | %s | %s | %s%s\n" % [GROUPS[group(q)], k.book[q].n, _who_is(q), _words(q), " | on his mind" if k.g.bonds.ready(q) != "" else ""]
	t += "== " + who + "\n"
	for l in _page.find_children("*", "Label", true, false):
		t += (l as Label).text + "\n"
	return t


# ---- the thought over him ----
func signs_tick(dt: float) -> void:
	_tick2 -= dt
	var g: Node = k.g
	var t := Time.get_ticks_msec() / 1000.0
	var look := _tick2 <= 0.0
	if look:
		_tick2 = 0.25
	for id in g.people:
		var node := g.people[id].node as Node3D
		var s := node.get_node_or_null("Bond") as Sprite3D
		if look:
			var f: Dictionary = g.folk.get(id, {})
			var key_: String = k.key_for(id)
			var r: String = g.bonds.ready(key_) if not f.is_empty() and str(f.get("zone", "street")) == str(g.zone) and not (id == Rescues.ID and str(g.rescues.cur.get("st", "")) == "calling") else ""
			var far := 17.0
			if id == Dates.ID and g.dates.st in ["ask", "wait", "answer"]:
				r = g.dates.sign_of(id)
				far = 70.0
			elif id == Dates.ID:
				r = ""
			if str(g.bonds.cur.get("key", "")) == key_ and str(g.bonds.cur.get("kind", "")).begins_with("turn-"): # (it is being talked about)
				r = ""
			if r == "":
				if s:
					s.name = "Old"
					s.queue_free()
				continue
			if s == null:
				s = Sprite3D.new()
				s.name = "Bond"
				s.billboard = BaseMaterial3D.BILLBOARD_ENABLED
				s.shaded = false
				s.pixel_size = 0.0016
				s.render_priority = 1
				s.alpha_cut = SpriteBase3D.ALPHA_CUT_DISABLED
				s.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
				node.add_child(s)
			s.texture = pic(r)
			if Orders.mine(id): # (beside the mark of his order, not under it)
				s.offset = Vector2(290, 0)
			var off: float = node.position.distance_to(g.hero.position)
			s.visible = off < far
			s.no_depth_test = off < 6.0 # (standing with him, no lamp or beam hides it)
		if s and s.visible:
			s.position.y = (2.02 if g.people[id].has("pose") else 2.46) + 0.02 * sin(t * 1.7)
			s.modulate = Color(1, 1, 1, 0.86 + 0.14 * sin(t * 2.3))

var _tick2 := 0.0


## Over whom it hangs just now (for tests).
func signs() -> Array:
	var out: Array = []
	for id in k.g.people:
		if (k.g.people[id].node as Node3D).get_node_or_null("Bond"):
			out.append(k.key_for(id))
	return out
