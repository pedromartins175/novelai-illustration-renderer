class_name DateBoard
extends Control
## What is drawn for going out with someone (dates.gd): the small menu at the bottom of the picture, his note, the card
## of the date with its places, and where he is when he waits for her out of the picture.

const PAPER := BondView.PAPER
const INK := BondView.INK
const SOFT := BondView.SOFT
const RED := BondView.RED
const ROSE := BondView.ROSE
const HUD := Color(0.05, 0.07, 0.11, 0.86)
const FONT: Font = BondView.FONT
const L := "stroke='#3a2a30' stroke-width='4' stroke-linejoin='round' stroke-linecap='round'"
# small drawings, 64 × 64
const PICS := {
	"talk": "<path d='M8 14h48v30H30L18 56V44H8z' fill='#fffaf0' L/><path d='M18 25h28M18 34h18' fill='none' L/>",
	"out": "<circle cx='22' cy='17' r='8' fill='#4f7fd0' L/><circle cx='43' cy='17' r='8' fill='#e2788f' L/><path d='M10 54c0-18 5-25 12-25s10 4 10 10c0-6 4-10 11-10s12 7 12 25z' fill='#ffd98a' L/>",
	"gift": "<path d='M10 28h44v28H10z' fill='#e2585c' L/><path d='M7 19h50v11H7z' fill='#f0757a' L/><path d='M27 19h10v37H27z' fill='#ffe3a0' L/><path d='M32 18C20 2 8 12 18 18zM32 18C44 2 56 12 46 18z' fill='#ffe3a0' L/>",
	"heart": "<path d='M32 56C2 34 10 10 24 12c5 1 7 5 8 8 1-3 3-7 8-8 14-2 22 22-8 44z' fill='#dc4470' L/>",
	"break": "<path d='M32 56C2 34 10 10 24 12c5 1 7 5 8 8 1-3 3-7 8-8 14-2 22 22-8 44z' fill='#b9b2b8' L/><path d='M32 20l-7 11 11 6-6 17' fill='none' L/>",
	"bye": "<path d='M20 56c-8-7-12-16-13-24-1-4 4-5 6-1l4 9-4-23c-1-5 5-6 6-1l4 16V12c0-5 6-5 6 0v19l5-16c1-4 7-3 6 2l-4 20 5-6c3-4 8 0 6 4-5 12-7 18-14 21z' fill='#ffd9b0' L/>",
	"sorry": "<path d='M14 42c-8-4-6-16 3-16 0-12 18-14 22-4 9-3 16 4 13 12 4 6 0 12-6 12z' fill='#c4d4ea' L/><path d='M22 52l-3 7M34 52l-3 7M46 52l-3 7' L/>",
	"sun": "<circle cx='32' cy='32' r='13' fill='#ffc64a' L/><path d='M32 6v7M32 51v7M6 32h7M51 32h7M14 14l5 5M45 45l5 5M50 14l-5 5M19 45l-5 5' L/>",
	"moon": "<path d='M42 8A25 25 0 1 0 56 42 20 20 0 0 1 42 8z' fill='#f7df8f' L/><path d='M50 14v8M46 18h8' L/>",
	"g_coffee": "<path d='M18 12h28v44H18z' fill='#8a5a3a' L/><path d='M18 24h28v18H18z' fill='#ffe9c4' L/><path d='M21 7h22v6H21z' fill='#cfd6de' L/><circle cx='32' cy='33' r='5' fill='#8a5a3a'/>",
	"g_sweets": "<path d='M8 24h48v30H8z' fill='#f4b6c4' L/><path d='M8 24l6-12h36l6 12z' fill='#fbd8e0' L/><circle cx='22' cy='39' r='6' fill='#7a4a30' L/><circle cx='42' cy='39' r='6' fill='#fff3d8' L/>",
	"g_flowers": "<path d='M20 34h24l-7 24H27z' fill='#cfe3f5' L/><path d='M32 36V20M24 36l-6-14M40 36l6-14' stroke='#3f8a4a' stroke-width='4'/><circle cx='32' cy='14' r='8' fill='#ff8fa6' L/><circle cx='17' cy='20' r='7' fill='#ffd45a' L/><circle cx='47' cy='20' r='7' fill='#b78cf0' L/>",
	"g_sake": "<path d='M27 6h10v14c8 4 9 9 9 14v22H18V34c0-5 1-10 9-14z' fill='#5f9a78' L/><path d='M18 36h28v13H18z' fill='#fff6e2' L/><path d='M27 6h10v5H27z' fill='#e2585c' L/>",
	"g_book": "<path d='M12 10h34a6 6 0 0 1 6 6v38H18a6 6 0 0 1-6-6z' fill='#4f7fd0' L/><path d='M14 46h38v8H18c-6 0-6-8-4-8z' fill='#fff6e2' L/><path d='M22 20h20M22 28h13' stroke='#fff6e2' stroke-width='4' stroke-linecap='round'/>",
	"g_music": "<path d='M12 8h40v48H12z' fill='#ffcf5a' L/><path d='M26 42V22l18-4v20' fill='none' L/><circle cx='22' cy='42' r='5' fill='#3a2a30'/><circle cx='40' cy='38' r='5' fill='#3a2a30'/>",
	"g_warmer": "<path d='M12 16h40v36H12z' fill='#ef8f4f' L/><path d='M24 42c-5-5 5-8 0-14M33 42c-5-5 5-8 0-14M42 42c-5-5 5-8 0-14' fill='none' stroke='#fff3d8' stroke-width='4' stroke-linecap='round'/>",
	"g_pudding": "<path d='M18 24h28l7 26H11z' fill='#ffdf7a' L/><path d='M18 24c0-10 28-10 28 0l2 8c-4 6-7-1-11 2s-7 3-10-1-8 3-11-1z' fill='#8a4a20' L/><path d='M6 52h52' L/>",
	"g_cat": "<path d='M12 30L12 10l12 8h16l12-8v20c4 20-8 26-20 26S8 50 12 30z' fill='#e9a050' L/><circle cx='24' cy='32' r='3' fill='#3a2a30'/><circle cx='40' cy='32' r='3' fill='#3a2a30'/><path d='M28 41c2 3 6 3 8 0' fill='none' L/>",
	"g_octopus": "<path d='M14 34c-4-34 40-34 36 0 0 8 6 10 4 16-6 3-8-3-10-3s-3 8-8 8-3-6-4-6-1 6-6 6-5-8-8-8-5 6-9 3c-2-6 5-8 5-16z' fill='#e4606a' L/><circle cx='25' cy='28' r='3.500' fill='#3a2a30'/><circle cx='39' cy='28' r='3.500' fill='#3a2a30'/>",
	"g_robot": "<path d='M16 20h32v22H16z' fill='#8fb4c8' L/><path d='M21 42h22v14H21z' fill='#c4585c' L/><path d='M32 20V9' L/><circle cx='32' cy='8' r='4' fill='#ffcf5a' L/><circle cx='26' cy='30' r='4' fill='#fff6e2' L/><circle cx='39' cy='30' r='4' fill='#fff6e2' L/>",
	"food": "<path d='M8 30h48c0 14-9 24-24 24S8 44 8 30z' fill='#e2585c' L/><path d='M22 22c-4-5 4-7 0-13M34 22c-4-5 4-7 0-13' fill='none' stroke='#f4ecd9' stroke-width='4' stroke-linecap='round'/><path d='M58 8L38 30' L/>",
	"drink": "<path d='M14 16h28v40H14z' fill='#ffc04a' L/><path d='M42 24h10v20H42' fill='none' L/><path d='M12 18c0-10 32-12 32 0z' fill='#fffaf0' L/>",
	"music": "<path d='M12 50L34 28' stroke='#3a2a30' stroke-width='12' stroke-linecap='round'/><path d='M12 50L34 28' stroke='#6a7088' stroke-width='6' stroke-linecap='round'/><circle cx='42' cy='20' r='13' fill='#c9ccd8' L/>",
	"game": "<path d='M10 26h44c6 16 6 26-2 26-6 0-7-9-12-9H24c-5 0-6 9-12 9-8 0-8-10-2-26z' fill='#8f7be0' L/><circle cx='42' cy='34' r='4' fill='#ffcf5a'/><path d='M22 29v11M16 34h12' stroke='#fff6e2' stroke-width='4'/>",
	"park": "<path d='M29 40h7v17h-7z' fill='#8a5a3a' L/><circle cx='32' cy='26' r='19' fill='#6fbf6a' L/>",
	"shrine": "<path d='M6 14c16 5 36 5 52 0v9H6z' fill='#d8402f' L/><path d='M14 23h8v34h-8zM42 23h8v34h-8zM10 31h44v6H10z' fill='#d8402f' L/>",
	"care": "<path d='M12 22h40v32H12z' fill='#fffaf0' L/><path d='M24 22v-9h16v9' fill='none' L/><path d='M28 28h8v6h6v8h-6v6h-8v-6h-6v-8h6z' fill='#e2585c' L/>",
	"taxi": "<path d='M6 34h52v14H6z' fill='#ffc93c' L/><path d='M15 34l6-14h23l8 14z' fill='#bfe3f5' L/><path d='M26 13h13v7H26z' fill='#e2585c' L/><circle cx='18' cy='48' r='6' fill='#5a5f70' L/><circle cx='46' cy='48' r='6' fill='#5a5f70' L/>",
	"note1": "<path d='M28 48V12l18 7v10l-13-5v24' fill='#ffe08a' L/><ellipse cx='24' cy='49' rx='10' ry='8' fill='#ffe08a' L/>",
	"note2": "<path d='M20 46V14l30-6v32' fill='none' stroke='#3a2a30' stroke-width='8'/><ellipse cx='15' cy='48' rx='9' ry='7' fill='#ff9fb4' L/><ellipse cx='45' cy='42' rx='9' ry='7' fill='#ff9fb4' L/>",
	"view": "<path d='M4 56V30h14V18h14v14h12V24h16v32z' fill='#4a5f94' L/><circle cx='50' cy='11' r='6' fill='#ffe08a'/><path d='M10 40h3M24 28h3M24 40h3M38 42h3M50 34h3' stroke='#ffe08a' stroke-width='4'/>",
}

static var _svg := {}

var d: Dates
var _box: PanelContainer
var _list: VBoxContainer
var _items: Array = []
var _rows: Array = []
var _at := 0
var _mode := ""                # "" · "menu" · "note"
var _since := 0.0
var _hud := StyleBoxFlat.new()
var _font: Font
var _bold: FontVariation
var _slant: FontVariation


static func pic(n: String) -> Texture2D:
	if not _svg.has(n):
		var img := Image.new()
		var body := str(PICS.get(n, PICS.talk)).replace(" L/>", " " + L + "/>")
		if img.load_svg_from_string("<svg xmlns='http://www.w3.org/2000/svg' width='128' height='128' viewBox='0 0 64 64'>" + body + "</svg>") != OK:
			img = Image.create(8, 8, false, Image.FORMAT_RGBA8)
		img.generate_mipmaps()
		_svg[n] = ImageTexture.create_from_image(img)
	return _svg[n]


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	_font = ThemeDB.fallback_font
	_bold = FontVariation.new()
	_bold.base_font = _font
	_bold.variation_embolden = 0.7
	_slant = FontVariation.new()
	_slant.base_font = _font
	_slant.variation_transform = Transform2D(Vector2(1, 0), Vector2(0.24, 1), Vector2.ZERO)
	_hud.bg_color = HUD
	_hud.set_corner_radius_all(9)
	_box = PanelContainer.new()
	_box.mouse_filter = Control.MOUSE_FILTER_STOP
	_box.mouse_force_pass_scroll_events = false
	_box.visible = false
	add_child(_box)


func is_open() -> bool:
	return _mode != ""


func note_open() -> bool:
	return _mode == "note"


func shut() -> void:
	_mode = ""
	_box.visible = false


func _w() -> float:
	return size.x - (574.0 if d.g.story_panel.visible else 0.0)


func _process(_dt: float) -> void:
	if _mode != "":
		_box.size = Vector2.ZERO
		var s := _box.get_combined_minimum_size()
		_box.size = s
		_box.position = Vector2((_w() - s.x) / 2.0, (size.y - s.y) / 2.0 if _mode in ["note", "slip"] else size.y - s.y - 78.0)
	queue_redraw()


func _clear(style: StyleBoxFlat, w: float) -> VBoxContainer:
	for c in _box.get_children():
		_box.remove_child(c)
		c.queue_free()
	_box.add_theme_stylebox_override("panel", style)
	var v := VBoxContainer.new()
	v.custom_minimum_size.x = w
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_box.add_child(v)
	_box.visible = true
	_since = Time.get_ticks_msec() / 1000.0
	return v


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


# ---- the menu ----
## items: {t, sub, pic, no (greyed), do}
## ("at": which one is marked at first; -1 none – what she answers him is never one key pressed twice)
func menu(title: String, sub: String, items: Array, look: Dictionary, at := 0) -> void:
	_mode = "menu"
	_items = items
	_rows = []
	var st := BondView._flat(PAPER, 12, 19)
	st.border_color = BondView.COVER
	st.set_border_width_all(5)
	st.shadow_color = Color(0, 0, 0, 0.4)
	st.shadow_size = 16
	var two: bool = items.size() > 6
	var v := _clear(st, 700.0 if two else 440.0)
	v.add_theme_constant_override("separation", 5)
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 14)
	h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(h)
	if not look.is_empty():
		h.add_child(BondView.Face.new(look, 58.0))
	var hv := VBoxContainer.new()
	hv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hv.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	hv.add_theme_constant_override("separation", 0)
	hv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	h.add_child(hv)
	hv.add_child(_text(title, 22, INK, FONT))
	if sub != "":
		hv.add_child(_text(sub, 17, SOFT, null, true))
	var line := ColorRect.new()
	line.color = Color(RED, 0.35)
	line.custom_minimum_size.y = 2
	line.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(line)
	var grid := GridContainer.new()
	grid.columns = 2 if two else 1
	grid.mouse_filter = Control.MOUSE_FILTER_IGNORE
	grid.add_theme_constant_override("h_separation", 8)
	grid.add_theme_constant_override("v_separation", 4)
	v.add_child(grid)
	for i in items.size():
		var r := _item(i, items[i])
		_rows.append(r)
		grid.add_child(r)
	v.add_child(_text("1 – %d or a click  ·  F closes" % items.size(), 15, SOFT))
	_at = at
	while _at >= 0 and _at < items.size() - 1 and items[_at].get("no", false):
		_at += 1
	_mark()


func _item(i: int, q: Dictionary) -> Control:
	var p := PanelContainer.new()
	p.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	p.mouse_filter = Control.MOUSE_FILTER_STOP
	p.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	p.mouse_entered.connect(func():
		_at = i
		_mark())
	p.gui_input.connect(func(e: InputEvent):
		if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
			choose(i))
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 11)
	h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.add_child(h)
	var no: bool = q.get("no", false)
	var nr := _text(str(i + 1), 17, RED if not no else SOFT, FONT)
	nr.custom_minimum_size.x = 14
	h.add_child(nr)
	var t := TextureRect.new()
	t.texture = pic(str(q.get("pic", "talk")))
	t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	t.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	t.custom_minimum_size = Vector2(34, 34)
	t.mouse_filter = Control.MOUSE_FILTER_IGNORE
	h.add_child(t)
	var name := _text(str(q.t), 20, INK, _bold)
	name.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	name.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(name)
	if str(q.get("sub", "")) != "":
		var s := _text(str(q.sub), 16, SOFT)
		s.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		h.add_child(s)
	if no:
		h.modulate = Color(1, 1, 1, 0.5)
	return p


func _mark() -> void:
	for i in _rows.size():
		var st := BondView._flat(Color(1, 1, 1, 0.85) if i == _at else Color(1, 1, 1, 0.0), 6, 4)
		st.content_margin_left = 10
		st.content_margin_right = 12
		st.border_width_left = 5
		st.border_color = RED if i == _at else Color(0, 0, 0, 0)
		(_rows[i] as PanelContainer).add_theme_stylebox_override("panel", st)


func choose(i: int) -> void:
	if _mode != "menu" or i < 0 or i >= _items.size() or _items[i].get("no", false):
		return
	var it: Dictionary = _items[i]
	shut()
	(it["do"] as Callable).call()


## The keys, while something is open here.
func key(e: InputEvent) -> bool:
	if _mode == "" or not (e is InputEventKey) or not e.pressed:
		return false
	var c: int = e.physical_keycode
	if e.echo and not c in [KEY_W, KEY_S, KEY_UP, KEY_DOWN]:
		return true
	if c in [KEY_F, KEY_ESCAPE]:
		shut()
		return true
	if _mode == "slip":
		shut()
		return true
	if c in [KEY_E, KEY_ENTER, KEY_KP_ENTER] and Time.get_ticks_msec() / 1000.0 - _since < 0.6: # (the E that opened it, pressed twice)
		return true
	if _mode == "note":
		if c in [KEY_E, KEY_ENTER, KEY_1]: _note_do(true)
		elif c in [KEY_N, KEY_2]: _note_do(false)
		return c in [KEY_E, KEY_ENTER, KEY_1, KEY_N, KEY_2, KEY_W, KEY_A, KEY_S, KEY_D, KEY_SPACE, KEY_Q, KEY_C, KEY_G]
	if c >= KEY_1 and c <= KEY_9:
		choose(c - KEY_1)
	elif c in [KEY_E, KEY_ENTER, KEY_KP_ENTER]:
		choose(_at)
	elif c in [KEY_W, KEY_UP, KEY_S, KEY_DOWN, KEY_A, KEY_D, KEY_LEFT, KEY_RIGHT]:
		var cols := 2 if _items.size() > 6 else 1
		var by: int = {KEY_W: -cols, KEY_UP: -cols, KEY_S: cols, KEY_DOWN: cols, KEY_A: -1, KEY_LEFT: -1, KEY_D: 1, KEY_RIGHT: 1}[c]
		_at = clampi(_at + by, 0, _items.size() - 1)
		_mark()
	return c != KEY_F11 and c != KEY_TAB


# ---- his note ----
func note(o: Dictionary) -> void:
	_mode = "note"
	var st := BondView._flat(Color("fbf4e2"), 3, 34)
	st.content_margin_top = 44
	st.content_margin_bottom = 22
	st.shadow_color = Color(0, 0, 0, 0.5)
	st.shadow_size = 24
	st.shadow_offset = Vector2(4, 8)
	var v := _clear(st, 520.0)
	v.add_theme_constant_override("separation", 14)
	var own := str(o.text) != ""
	var invite: bool = str(o.kind) == "invite"
	if own: # (his words, in his hand)
		var t := _text(str(o.text), 25, Color("2d3a66"), _slant, true)
		t.add_theme_constant_override("line_spacing", 9)
		v.add_child(t)
	else: # (only what it is about: nothing is put into his mouth)
		v.add_child(_text("A note from %s" % o.n, 26, INK, FONT, true))
		v.add_child(_text(("He asks whether you will go out with him %s. He would wait next to your house." % Dates.WHEN[o.when]) if invite else "He has ended it between you.", 20, INK, null, true))
	var line := ColorRect.new()
	line.color = Color(INK, 0.15)
	line.custom_minimum_size.y = 2
	v.add_child(line)
	if own:
		v.add_child(_text(("From %s · %s" % [o.n, Dates.WHEN[o.when]]) if invite else "From %s" % o.n, 17, SOFT, null, true))
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 14)
	v.add_child(h)
	for q in ([["E · I will come", true], ["N · No", false]] if invite else [["E · Put it away", true]]):
		var b := PanelContainer.new()
		var bs := BondView._flat(RED if q[1] else Color(RED, 0.0), 6, 7)
		bs.content_margin_left = 18
		bs.content_margin_right = 18
		bs.border_color = RED
		bs.set_border_width_all(2)
		b.add_theme_stylebox_override("panel", bs)
		b.add_child(_text(q[0], 18, PAPER if q[1] else RED, FONT))
		b.mouse_filter = Control.MOUSE_FILTER_STOP
		b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		b.gui_input.connect(func(e: InputEvent):
			if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
				_note_do(q[1]))
		h.add_child(b)
	var later := _text("F · later", 16, SOFT)
	later.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	later.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	later.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	h.add_child(later)


## The slip of paper drawn at the shrine: long and narrow, a word on it.
func slip(word: String) -> void:
	_mode = "slip"
	var st := BondView._flat(Color("fffaf0"), 2, 26)
	st.border_color = RED
	st.set_border_width_all(4)
	st.shadow_color = Color(0, 0, 0, 0.5)
	st.shadow_size = 22
	var v := _clear(st, 210.0)
	v.add_theme_constant_override("separation", 20)
	var mid := func(l: Label):
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		v.add_child(l)
	var t := TextureRect.new()
	t.texture = pic("shrine")
	t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	t.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	t.custom_minimum_size = Vector2(70, 70)
	v.add_child(t)
	mid.call(_text("For tonight", 19, RED, FONT))
	for w in word.split(" "): # (one word under another, as such slips are read)
		mid.call(_text(w, 38, INK, FONT))
	var line := ColorRect.new()
	line.color = Color(RED, 0.4)
	line.custom_minimum_size.y = 2
	v.add_child(line)
	mid.call(_text("Tsukimi Shrine", 17, SOFT))
	mid.call(_text("any key", 14, SOFT))


func _note_do(yes: bool) -> void:
	if yes or str(d.data.offer.get("kind", "")) == "invite":
		d.answer_note(yes)


# ---- on the picture ----
func _draw() -> void:
	if d == null or d.g == null or not d.g.native or d.g.pic_big.visible or (d.g.known and d.g.known.is_open()):
		return
	if _mode in ["note", "slip"]: # (a strip of tape, the room goes dim)
		draw_rect(Rect2(Vector2.ZERO, size), Color(0, 0, 0, 0.35))
	if not d.g.work.on_shift():
		_card()
	if not d.pend.is_empty():
		var t := "%s is thinking it over %s" % [d.pend.n, ".".repeat(1 + int(Time.get_ticks_msec() / 400.0) % 3)]
		var w := _font.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, 19).x + 40.0
		var at := Vector2((_w() - w) / 2.0, size.y - 150.0)
		draw_style_box(_hud, Rect2(at, Vector2(w, 42)))
		_say(at + Vector2(20, 28), t, 19, Color("ffe08a"))
	if d.st in ["ask", "wait", "answer"] and str(d.g.folk.get(Dates.ID, {}).get("zone", "")) == str(d.g.zone) and d.g.people.has(Dates.ID):
		_edge((d.g.people[Dates.ID].node as Node3D).position + Vector3(0, 2.0, 0))


func _say(p: Vector2, t: String, px: int, c: Color, f: Font = null) -> void:
	draw_string(f if f else _font, p, t, HORIZONTAL_ALIGNMENT_LEFT, -1, px, c)


func _card() -> void:
	var x := 12.0
	var y := 62.0
	var name := ""
	var t := ""
	var col := Color("ff9fb4")
	if d.st == "on":
		draw_style_box(_hud, Rect2(x, y, 340, 118))
		draw_rect(Rect2(x + 7, y + 10, 5, 98), col)
		_say(Vector2(x + 22, y + 26), "Out with " + d.n, 18, col, _bold)
		for i in d.slots:
			var c := Vector2(x + 44 + i * 54.0, y + 58)
			if i < d.done.size():
				draw_circle(c, 22, Color("f4ecd9"))
				draw_texture_rect(pic(str(Dates.DO[d.done[i]][4])), Rect2(c - Vector2(16, 16), Vector2(32, 32)), false)
			else:
				draw_arc(c, 20, 0, TAU, 32, Color(1, 1, 1, 0.35), 2.0, true)
				if i == d.done.size():
					draw_circle(c, 4, Color(1, 0.88, 0.54, 0.9))
		if d._left > 8.0:
			t = "He is waiting for you …"
		elif d.done.size() >= d.slots:
			t = "F · say goodbye, when you like"
		else:
			t = "Pick a place for the two of you" if d.done.is_empty() else "Where to next?   F · say goodbye"
		_say(Vector2(x + 22, y + 104), t, 15, Color("ffe08a"))
		return
	if d.st == "answer":
		name = d.n
		t = "He waits for your answer"
	elif d.st == "wait":
		name = d.n
		t = "Waiting for you next to your house"
	elif d.st == "ask":
		name = d.n
		t = "He wants to ask you something"
	elif not (d.data.plan as Dictionary).is_empty():
		name = str(d.data.plan.n)
		t = "%s, next to your house" % str(Dates.WHEN[d.data.plan.when]).capitalize()
	elif str(d.data.offer.get("how", "")) == "note" and int(d.data.offer.day) == int(d.g.day.day):
		name = "A note at your door"
		t = "From %s" % d.data.offer.n if d.data.offer.read else "You have not read it yet"
	if name == "":
		return
	draw_style_box(_hud, Rect2(x, y, 320, 58))
	draw_rect(Rect2(x + 7, y + 9, 5, 40), col)
	_say(Vector2(x + 22, y + 25), name, 17, col, _bold)
	_say(Vector2(x + 22, y + 46), t, 15, Color("eef2f8"))


## Where he is, when he is not in the picture.
func _edge(at: Vector3) -> void:
	var cam: Camera3D = d.g.cam
	var w := _w()
	var mid := Vector2(w, size.y) / 2.0
	var p := cam.unproject_position(at)
	var behind := cam.is_position_behind(at)
	if not behind and p.x > 0 and p.x < w and p.y > -20 and p.y < size.y:
		return
	var v := (mid - p) if behind else (p - mid)
	if behind and v.y < 0:
		v.y = -v.y
	v = v.normalized() if v.length() > 1.0 else Vector2.DOWN
	p = mid + v * minf((w / 2.0 - 48.0) / maxf(absf(v.x), 0.001), (size.y / 2.0 - 130.0) / maxf(absf(v.y), 0.001))
	var o := v.orthogonal()
	draw_circle(p, 23, HUD)
	draw_circle(p, 18, Color("f4ecd9"))
	draw_texture_rect(pic("out"), Rect2(p - Vector2(13, 13), Vector2(26, 26)), false)
	draw_colored_polygon(PackedVector2Array([p + v * 36, p + v * 25 + o * 9, p + v * 25 - o * 9]), Color("ff9fb4"))


## (for tests)
func shown() -> Array:
	if _mode == "slip":
		return ["slip"]
	if _mode == "note":
		return ["note", str(d.data.offer.get("text", ""))]
	return [] if _mode == "" else _items.map(func(q): return str(q.t) + (" (no)" if q.get("no", false) else "") + (" – " + str(q.sub) if str(q.get("sub", "")) != "" else ""))
