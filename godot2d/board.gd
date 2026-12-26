class_name Board extends Control
## What is written over the picture while she works (work.gd): a mark over everything that E can do something with, in the colour of the man it is for;
## rings that fill while a machine runs; a card for each order; the ring on the floor where a shift is begun; the card at the end.

var g: Node
var _t := 0.0


func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE


func _process(dt: float) -> void:
	_t += dt
	size = get_viewport().get_visible_rect().size
	queue_redraw()


func _at(p: Vector2) -> Vector2:
	return get_viewport().get_canvas_transform() * p


func _draw() -> void:
	var w: Work = g.work
	if w == null or g.ui.quiet_now() and not w.on:
		return
	var k := size.y / 1080.0
	var font := get_theme_default_font()
	var d := w.desk()
	if not d.is_empty():
		var p := _at(d.pos)
		var s := (1.0 + 0.06 * sin(_t * 3.0)) * 4.0 * k
		var pts := PackedVector2Array()
		for i in 33:
			pts.append(p + Vector2(cos(TAU * i / 32.0) * 15.0, sin(TAU * i / 32.0) * 9.0) * s)
		draw_colored_polygon(pts.slice(0, 32), Color(1.0, 0.81, 0.29, 0.24))
		draw_polyline(pts, Color("ffcf4a"), 5.0 * k)
		if not g.ui.box.visible:
			_words(font, p - Vector2(0, 60 * k), "Work here", 27, k, Color("ffdf8a"))
	if w.on and g.here.id == w.place and not g.ui.typing():
		_shift(w, k, font)
	if w.card_t > 0.0 and not g.ui.typing():
		_end(w, k, font)


func _words(f: Font, at: Vector2, t: String, px: int, k: float, c: Color) -> void:
	var z := int(px * k)
	var x := f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, z).x
	draw_string_outline(f, at - Vector2(x / 2.0, 0), t, HORIZONTAL_ALIGNMENT_LEFT, -1, z, int(8 * k), Color(0.06, 0.05, 0.12, 0.9))
	draw_string(f, at - Vector2(x / 2.0, 0), t, HORIZONTAL_ALIGNMENT_LEFT, -1, z, c)


func _shift(w: Work, k: float, font: Font) -> void:
	var near: Dictionary = w.near()
	for a in w.acts():
		if a.has("no"):
			continue
		var p := _at(a.top) + Vector2(0, sin(_t * 4.0) * 4.0 * k)
		var r: float = (17.0 if near.get("top") == a.top else 12.0) * k
		var c: Color = a.c.tint
		for q in [[r + 4.0 * k, Color(0.08, 0.06, 0.14, 0.95)], [r, c]]:
			draw_colored_polygon(PackedVector2Array([p + Vector2(-q[0], -q[0]), p + Vector2(q[0], -q[0]), p + Vector2(0, q[0])]), q[1])
	var slots := {}
	for c in w.men:
		if c.run and c.left > 0.0 and not c.closed:
			var top: Vector2 = c.pos - Vector2(0, 46)
			if w.step(c).get("t", "") != "eat":
				var key: String = c.station.get_slice("#", 0)
				top = w._mark(key).top
				if c.station.contains("#"): # (several at once in the kitchen, side by side)
					top.x -= 16.0 * slots.get(key, 0)
					slots[key] = slots.get(key, 0) + 1
			_ring(_at(top), c.tint, 1.0 - c.left / c.dur, k)
		if c.man and c.st == "new" and c.low or c.st == "on" and c.low and not c.closed:
			_words(font, _at(c.pos - Vector2(0, 50)), "…", 40, k, Color("ff9a7a"))
		if c.man and c.cheer > 0.0:
			_words(font, _at(c.pos - Vector2(0, 40 + (2.0 - c.cheer) * 6.0)), "♪", 34, k, Color("ffe08a"))
	if not w.busy.is_empty():
		_ring(_at(w.busy.top), Color("ffe08a"), 1.0 - w.busy.left / w.busy.dur, k)
	# the cards
	var y := 78.0 * k
	for c in w.men:
		if c.closed or not c.asked:
			continue
		var s := w.step(c)
		var now: String = s.get("now", "") + " …" if c.run and c.left > 0.0 else s.get("card", "")
		if s.get("t", "") == "fetch":
			now = "Still to fetch: " + Work.join(c.goods.filter(func(i): return not c.got.has(i)).map(func(i): return Work.GOODS[i][0]))
		var wants: String = c.want
		var wd := (330.0 if w.place == "mart" else 400.0) * k
		var z := int(23 * k)
		var a := font.get_multiline_string_size(wants, HORIZONTAL_ALIGNMENT_LEFT, wd - 40 * k, z).y
		var b := font.get_multiline_string_size(now, HORIZONTAL_ALIGNMENT_LEFT, wd - 40 * k, z).y
		var h := a + b + 58 * k
		var x := (26.0 * k if w.place != "laundry" else size.x - wd - 26.0 * k) + (sin(_t * 30.0) * 2.0 * k if c.low and fmod(_t, 2.0) < 0.4 else 0.0)
		draw_rect(Rect2(x, y, wd, h), Color(0.065, 0.075, 0.17, 0.92))
		draw_rect(Rect2(x, y, 9 * k, h), c.tint)
		draw_string(font, Vector2(x + 24 * k, y + 30 * k), c.n + ("   –  waiting for long" if c.low else ""), HORIZONTAL_ALIGNMENT_LEFT, -1, int(24 * k), c.tint.lerp(Color.WHITE, 0.3))
		draw_multiline_string(font, Vector2(x + 24 * k, y + 60 * k), wants, HORIZONTAL_ALIGNMENT_LEFT, wd - 40 * k, z, -1, Color("fff6dc"))
		draw_multiline_string(font, Vector2(x + 24 * k, y + 60 * k + a), now, HORIZONTAL_ALIGNMENT_LEFT, wd - 40 * k, z, -1, Color("9fd0ff") if not c.run or c.left <= 0.0 else Color("a8a4bc"))
		y += h + 10 * k


func _ring(p: Vector2, c: Color, v: float, k: float) -> void:
	draw_circle(p, 19 * k, Color(0.08, 0.06, 0.14, 0.9))
	draw_arc(p, 13 * k, -PI / 2.0, -PI / 2.0 + TAU * clampf(v, 0.02, 1.0), 28, c, 7 * k)


func _end(w: Work, k: float, font: Font) -> void:
	var a := minf(1.0, w.card_t)
	var n: int = w.card.size()
	var r := Rect2(size.x / 2.0 - 300 * k, 120 * k, 600 * k, (54 + 42 * n) * k)
	draw_rect(r.grow(4 * k), Color(0.79, 0.64, 0.35, a))
	draw_rect(r, Color(0.065, 0.075, 0.17, 0.97 * a))
	for i in n:
		var y := r.position.y + (54 + 42 * i) * k
		draw_string(font, Vector2(r.position.x + 34 * k, y), w.card[i][0], HORIZONTAL_ALIGNMENT_LEFT, -1, int(29 * k), Color(1.0, 0.85, 0.54, a))
		draw_string(font, Vector2(r.position.x + 210 * k, y), w.card[i][1], HORIZONTAL_ALIGNMENT_LEFT, 370 * k, int(27 * k), Color(1.0, 0.96, 0.86, a))
