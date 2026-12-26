class_name Box extends Control
## The box at the bottom: who it is about (a face), the new text of the story a page at a time, and the line in which she answers.

const INK := Color("e9dfcc")
const SAID := "#fff6dc"          # what is said aloud, a little brighter than what is told
const TOLD := "#c9c6d6"
const FACE := 64
const SPEED := 75.0             # letters a second

var g: Node
var pages: Array = []           # what is still to be read (plain text)
var page := ""
var mode := ""                  # "" hidden, "wait", "read", "note"
var typing := false
var kind := "say"
var _panel: Panel
var _face: TextureRect
var _frame: Panel
var _name: Label
var _text: RichTextLabel
var _hint: Label
var _line: LineEdit
var _kind: Button
var _shown := 0.0
var _t := 0.0
var _rows: Dictionary
var _rest := ""                 # (the whole of it, from this page on: laid out anew when the window changes)
var _k := 1.0


func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_rows = JSON.parse_string(FileAccess.get_file_as_string("res://data/faces.json"))
	_panel = Panel.new()
	add_child(_panel)
	_text = RichTextLabel.new()
	_text.bbcode_enabled = true
	_text.scroll_active = false
	_text.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_panel.add_child(_text)
	_frame = Panel.new()
	add_child(_frame)
	_face = TextureRect.new()
	_face.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_face.stretch_mode = TextureRect.STRETCH_SCALE
	_face.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	var a := AtlasTexture.new()
	a.atlas = preload("res://data/faces.png")
	_face.texture = a
	_frame.add_child(_face)
	_name = Label.new()
	_name.add_theme_color_override("font_color", Color("ffd98a"))
	_panel.add_child(_name)
	_hint = Label.new()
	_hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_hint.add_theme_color_override("font_color", Color("9fb0dc"))
	_panel.add_child(_hint)
	_kind = Button.new()
	_kind.focus_mode = Control.FOCUS_NONE
	_kind.pressed.connect(turn_kind)
	_panel.add_child(_kind)
	_line = LineEdit.new()
	_line.max_length = 400
	_line.keep_editing_on_text_submit = true
	_line.text_submitted.connect(_send)
	_panel.add_child(_line)
	_kind.visible = false
	_line.visible = false
	visible = false


func fit(win: Vector2) -> void:
	_k = win.y / 1080.0
	var k := _k
	var px := maxf(1.0, roundf(4.0 * k))
	var face := FACE * px
	var h := 268.0 * k
	var w := minf(win.x - 60.0 * k, 1560.0 * k)
	var x := (win.x - w) / 2.0
	var y := win.y - h - 26.0 * k
	_frame.position = Vector2(x, y + h - face - 12.0 * k)
	_frame.size = Vector2(face, face) + Vector2.ONE * 12.0 * k
	_face.position = Vector2.ONE * 6.0 * k
	_face.size = Vector2(face, face)
	_panel.position = Vector2(x + _frame.size.x + 10.0 * k, y)
	_panel.size = Vector2(w - _frame.size.x - 10.0 * k, h)
	for q in [[_panel, 18.0], [_frame, 12.0]]:
		var b := StyleBoxFlat.new()
		b.bg_color = Color(0.065, 0.075, 0.17, 0.95)
		b.border_color = Color("c9a25a")
		b.set_border_width_all(maxi(1, int(4 * k)))
		b.set_corner_radius_all(int(q[1] * k))
		b.shadow_color = Color(0.02, 0.02, 0.06, 0.5)
		b.shadow_size = int(8 * k)
		(q[0] as Panel).add_theme_stylebox_override("panel", b)
	_name.add_theme_font_size_override("font_size", int(27 * k))
	_name.position = Vector2(28, 12) * k
	_text.position = Vector2(28, 52) * k
	_text.size = Vector2(_panel.size.x - 56.0 * k, 156.0 * k)
	for f in ["normal_font_size", "bold_font_size", "italics_font_size"]:
		_text.add_theme_font_size_override(f, _size())
	_hint.add_theme_font_size_override("font_size", int(24 * k))
	_hint.position = Vector2(28.0 * k, h - 46.0 * k)
	_hint.size = Vector2(_panel.size.x - 56.0 * k, 34.0 * k)
	_kind.add_theme_font_size_override("font_size", int(25 * k))
	_kind.position = Vector2(24.0 * k, h - 62.0 * k)
	_kind.size = Vector2(96, 46) * k
	_line.add_theme_font_size_override("font_size", int(28 * k))
	_line.position = Vector2(130.0 * k, h - 62.0 * k)
	_line.size = Vector2(_panel.size.x - 154.0 * k, 46.0 * k)
	if mode == "read": # (the same words, laid out for the new size)
		_lay(_rest)


func _size() -> int:
	return maxi(9, int(31 * _k))


func _tall(t: String) -> float:
	var f: Font = _text.get_theme_font("normal_font")
	return f.get_multiline_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, _text.size.x - 4.0 * _k, _size()).y


## The marks of the page's text that are not for reading.
static func clean(t: String) -> String:
	var out: Array = []
	for l in t.replace("\r", "").split("\n"):
		var s: String = l.strip_edges()
		while s.begins_with(">"):
			s = s.substr(1).strip_edges()
		if s != "" and s != "***" and s != "⁂":
			out.append(s.replace("*", ""))
	return "\n".join(out)


## Splits a text into pages: whole sentences, as many as go into the box.
func _split(t: String) -> Array:
	var room := _text.size.y
	var out: Array = []
	var now := ""
	for para in t.split("\n", false):
		var first := true
		for s in _sentences(para):
			var sep := "" if now == "" else "\n" if first else " "
			first = false
			if now != "" and _tall(now + sep + s) > room:
				out.append(now)
				now = ""
				sep = ""
			if _tall(now + sep + s) > room: # (one sentence longer than the box: by words)
				for w in s.split(" ", false):
					var j := "" if now == "" else " "
					if now != "" and _tall(now + j + w) > room:
						out.append(now)
						now = ""
						j = ""
					now += j + w
			else:
				now += sep + s
	if now != "":
		out.append(now)
	return out


static func _sentences(p: String) -> Array:
	var out: Array = []
	var from := 0
	var i := 0
	while i < p.length():
		if p[i] in [".", "!", "?", "…"]:
			while i + 1 < p.length() and p[i + 1] in [".", "!", "?", "…", "\"", "”", "'", "’"]:
				i += 1
			if i + 1 >= p.length() or p[i + 1] == " ":
				out.append(p.substr(from, i + 1 - from).strip_edges())
				from = i + 1
		i += 1
	if p.substr(from).strip_edges() != "":
		out.append(p.substr(from).strip_edges())
	return out


## What is said aloud in one colour, what is told in another. `open`: a quotation goes on from the page before.
static func colour(t: String, open := false) -> String:
	var out := ""
	var said := open
	if said:
		out = "[color=%s]" % SAID
	for c in t:
		var ends := c == "”" or c == "\"" and said
		var begins := c == "“" or c == "\"" and not said
		if begins and not said:
			out += "[color=%s]" % SAID
			said = true
			out += c
		elif ends and said:
			out += c + "[/color]"
			said = false
		else:
			out += "[lb]" if c == "[" else c
			if c == "\n" and said: # (a new paragraph: one that was never closed ends here)
				out += "[/color]"
				said = false
	return "[color=%s]%s%s[/color]" % [TOLD, out, "[/color]" if said else ""]


static func opens(t: String) -> bool:
	var said := false
	for c in t:
		said = c == "“" or c == "\"" and not said or said and c != "”" and c != "\"" and c != "\n"
	return said


func _who(id: String) -> void:
	var row: int = _rows.get(id, _rows.her)
	(_face.texture as AtlasTexture).region = Rect2(0, row * FACE, FACE, FACE)
	_frame.set_meta("row", row)
	_name.text = Man.WHO[id].n if Man.WHO.has(id) else (g.story.hero_name if g.story.hero_name != "" else "You")


## Something was sent: until the story has written on.
func wait_for(who: String) -> void:
	_who(who)
	mode = "wait"
	pages = []
	page = ""
	_rest = ""
	visible = true


func read(t: String, who: String) -> void:
	t = clean(t)
	if t == "":
		return
	_who(who)
	if mode == "read" and not pages.is_empty() or mode == "read" and _shown < page.length(): # (he has not read the last yet: it comes after it)
		_rest += "\n" + t
		var more := _split(_rest)
		if not more.is_empty() and more[0] == page:
			pages = more.slice(1)
			return
		pages.append_array(_split(t))
		return
	mode = "read"
	visible = true
	_lay(t)


func _lay(t: String) -> void:
	_rest = t
	pages = _split(t)
	if pages.is_empty():
		mode = ""
		visible = typing
		return
	_turn_page(false)


func _turn_page(open: bool) -> void:
	page = pages.pop_front()
	_text.text = colour(page, open)
	_shown = 0.0


func note(t: String, who := "") -> void:
	_who(who if who != "" else g.partner)
	mode = "note"
	pages = []
	page = t
	_rest = ""
	_text.text = "[color=#ffcf8a]" + t.replace("[", "[lb]") + "[/color]"
	_shown = 9999.0
	visible = true


## E or a click: the whole page at once, then the next. False: there is nothing more to turn.
func next() -> bool:
	if not visible or typing:
		return false
	if mode == "note":
		if g.story.stalled:
			g.story.go_on()
			wait_for(g.partner)
		else:
			close()
		return true
	if mode != "read":
		return false
	if _shown < page.length():
		_shown = page.length()
		return true
	if pages.is_empty():
		return false
	_rest = _rest.substr(mini(_rest.length(), page.length())).strip_edges()
	var open := opens(page)
	g.sound.play("paper", -16.0)
	_turn_page(open)
	return true


func done() -> bool:
	return mode != "read" or pages.is_empty() and _shown >= page.length()


func close() -> void:
	if typing:
		stop_typing()
	mode = ""
	visible = false


# ---- her own line

func start_typing(who: String) -> void:
	if mode == "":
		_who(who)
		_text.text = ""
		page = ""
	typing = true
	visible = true
	kind = "say" if who != "" else "do"
	_label()
	_kind.visible = true
	_line.visible = true
	_line.grab_focus.call_deferred()


func turn_kind() -> void:
	kind = "do" if kind == "say" else "say"
	_label()


func _label() -> void:
	_kind.text = "Say" if kind == "say" else "Do"
	_line.placeholder_text = "What do you say?   (Tab: do something)" if kind == "say" else "What do you do?   (Tab: say something)"


func stop_typing() -> void:
	typing = false
	_line.release_focus()
	_kind.visible = false
	_line.visible = false
	if mode == "":
		visible = false


func _send(t: String) -> void:
	t = t.strip_edges()
	if t == "":
		stop_typing()
		return
	if g.say(kind, t): # (else her line stays where it is)
		_line.text = ""
		stop_typing()


func _process(dt: float) -> void:
	if not visible:
		return
	_t += dt
	if mode == "read":
		_shown = minf(_shown + dt * SPEED, page.length() + 0.0)
	_text.visible_characters = -1 if mode != "read" or _shown >= page.length() else int(_shown)
	if mode == "wait":
		_text.text = "[color=#9fa6c8]%s[/color]" % "· · · ·".left(1 + 2 * (int(_t * 2.5) % 4))
		_text.visible_characters = -1
	var row: int = _frame.get_meta("row", 0)
	var speaks: bool = mode == "read" and _shown < page.length() and row != int(_rows.her) and ("\"" in page or "“" in page) and int(_t * 7.0) % 2 == 0
	(_face.texture as AtlasTexture).region = Rect2(FACE * (2 if speaks else 1 if fmod(_t, 3.7) > 3.58 else 0), row * FACE, FACE, FACE)
	_hint.visible = not typing
	match mode:
		"wait":
			_hint.text = "the story is being written"
		"note":
			_hint.text = "E  let the story go on" if g.story.stalled else "E  close"
		"read":
			_hint.text = "E  ▸" if not done() else "T  answer      E  close      Tab  the story so far"
