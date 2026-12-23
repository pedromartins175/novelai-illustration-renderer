class_name OrderBoard
extends Control
## What is written on the picture while a shift is on: a mark over every customer, an arrow at the places of the
## present steps, a ring over what is running, and the cards of the orders under the day (orders.gd has the facts).

const INK := Color(0.05, 0.07, 0.11, 0.9)
const PALE := Color("eef2f8")
const DIM := Color("aab3c6")
const WARN := Color("ff9a3d")

var o: Orders
var _font: Font
var _box := StyleBoxFlat.new()
var _s := 1.0


func _ready() -> void:
	_font = ThemeDB.fallback_font
	_box.bg_color = Color(0.05, 0.07, 0.11, 0.84)
	_box.set_corner_radius_all(9)


func _process(_dt: float) -> void:
	var show: bool = o != null and str(o.g.zone) == o.place and not o.men.is_empty() and not o.g.pic_big.visible
	if show or visible:
		visible = show
		queue_redraw()


func _w() -> float:
	return size.x - (574.0 if o.g.story_panel.visible else 0.0)


func _text(at: Vector2, t: String, px: int, col: Color, mid := false) -> void:
	var w := _font.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, px).x
	var p := at - Vector2(w / 2.0 if mid else 0.0, 0)
	if mid:
		draw_string_outline(_font, p, t, HORIZONTAL_ALIGNMENT_LEFT, -1, px, 6, Color(0, 0, 0, 0.85))
	draw_string(_font, p, t, HORIZONTAL_ALIGNMENT_LEFT, -1, px, col)


## A line cut to its room.
func _fit(t: String, px: int, room: float) -> String:
	if _font.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, px).x <= room:
		return t
	while t.length() > 1 and _font.get_string_size(t + "…", HORIZONTAL_ALIGNMENT_LEFT, -1, px).x > room:
		t = t.left(t.length() - 1)
	return t.strip_edges() + "…"


func _on_screen(p: Vector3) -> Vector2:
	var cam: Camera3D = o.g.cam
	return Vector2.INF if cam.is_position_behind(p) else cam.unproject_position(p)


func _draw() -> void:
	if o == null or o.men.is_empty():
		return
	_s = clampf(size.y / 720.0, 1.0, 2.0)
	var t := Time.get_ticks_msec() / 1000.0
	var acts := o.acts()
	var near: Dictionary = o.g.near_act
	# the places of the present steps
	var done := {}
	var seen := {}     # what is to be done somewhere → true: in the picture · else the nearest place out of it
	for a in acts:
		if a.has("top") and not a.has("no"):
			var here: bool = not near.is_empty() and near.get("top", Vector3.INF) == a.top
			var p := _on_screen((a.top as Vector3) + Vector3(0, 0.42, 0))
			var what := "%s %s %s" % [a.c.id, a.do, a.get("key", "") if str(a.do) == "fetch" else ""]
			if p != Vector2.INF and p.x > 0 and p.x < _w() and p.y > 0 and p.y < size.y:
				seen[what] = true
			elif not seen.has(what) or (typeof(seen[what]) == TYPE_DICTIONARY and (a.pos as Vector3).distance_to(o.g.hero.position) < (seen[what].pos as Vector3).distance_to(o.g.hero.position)):
				seen[what] = a
			if p != Vector2.INF and not done.has(a.top) and str(a.do) != "take": # (what is ready has its tick)
				done[a.top] = true
				_arrow(p + Vector2(0, sin(t * 4.0) * 3.0 * _s), a.c.tint, 1.25 if here else (0.72 if str(a.do) == "put" and str(a.key).contains(".") else 1.0))
	# what is running, and what is ready
	for c in o.men:
		if c.station != "" and c.run:
			var m: Dictionary = o.mark(str(c.station).get_slice("#", 0))
			if not m.is_empty():
				var shift_by := 0.0
				if str(c.station).contains("#"):
					shift_by = o.men.filter(func(q): return q.station != "" and q.run and str(q.station).get_slice("#", 0) == str(c.station).get_slice("#", 0)).find(c) * 40.0 * _s
				var p2 := _on_screen((m.top as Vector3) + Vector3(0, 0.45, 0))
				if p2 != Vector2.INF:
					_gauge(p2 + Vector2(-shift_by, -26.0 * _s), c, t)
	if not o.busy.is_empty():
		var p3 := _on_screen((o.busy.top as Vector3) + Vector3(0, 0.55, 0))
		if p3 != Vector2.INF:
			var bw := 96.0 * _s
			var k := 1.0 - clampf(float(o.busy.left) / float(o.busy.dur), 0.0, 1.0)
			draw_rect(Rect2(p3 - Vector2(bw / 2 + 3, 9), Vector2(bw + 6, 16)), INK)
			draw_rect(Rect2(p3 - Vector2(bw / 2, 6), Vector2(bw * k, 10)), o._who(o.busy.who).get("tint", PALE))
	# the men
	for c in o.men:
		var n := o.body(c)
		if n == null or c.st == "gone":
			continue
		var low_by: float = 0.42 if c.sit != "" and c.path.is_empty() else 0.0
		var ph := _on_screen(n.position + Vector3(0, 2.46 - low_by, 0))
		if ph != Vector2.INF:
			var his := acts.filter(func(a): return a.c == c and not a.has("top"))
			_man(ph, c, not his.is_empty(), t)
	# off the picture: where he is who can be served just now
	for k in seen:
		if typeof(seen[k]) == TYPE_DICTIONARY:
			_edge(seen[k].top, seen[k].c.tint)
	for a in acts:
		if not a.has("top"):
			_edge((a.pos as Vector3) + Vector3(0, 1.6, 0), a.c.tint)
	_cards()


## Pointing down at a place.
func _arrow(p: Vector2, col: Color, big := 1.0) -> void:
	var w := 13.0 * _s * big
	var pts := PackedVector2Array([p + Vector2(-w, -w * 1.15), p + Vector2(w, -w * 1.15), p])
	var rim := PackedVector2Array([p + Vector2(-w * 1.45, -w * 1.42), p + Vector2(w * 1.45, -w * 1.42), p + Vector2(0, w * 0.45)])
	draw_colored_polygon(rim, INK)
	draw_polyline(PackedVector2Array([rim[0], rim[1], rim[2], rim[0]]), Color(1, 1, 1, 0.85), 2.0 * _s, true)
	draw_colored_polygon(pts, col)


func _tick_sign(p: Vector2, r: float, col: Color) -> void:
	draw_polyline(PackedVector2Array([p + Vector2(-0.45, 0.02) * r, p + Vector2(-0.1, 0.38) * r, p + Vector2(0.5, -0.36) * r]), col, r * 0.24, true)


## A machine (or the cook) at work for someone: a ring that fills in his colour; a tick when it is done.
func _gauge(p: Vector2, c: Dictionary, t: float) -> void:
	var ready: bool = c.left <= 0.0
	var r := 14.0 * _s * (1.0 + (0.12 * absf(sin(t * 4.0)) if ready else 0.0))
	draw_circle(p, r + 4.0 * _s, INK)
	if ready:
		draw_circle(p, r, c.tint)
		_tick_sign(p, r, INK)
	else:
		draw_arc(p, r - 1.0, 0, TAU, 32, Color(1, 1, 1, 0.16), 4.0 * _s, true)
		draw_arc(p, r - 1.0, -PI / 2, -PI / 2 + TAU * (1.0 - clampf(c.left / c.dur, 0.0, 1.0)), 32, c.tint, 4.0 * _s, true)
		_text(p + Vector2(0, 5.0 * _s), str(int(ceil(c.left))), int(13 * _s), PALE, true)
	_text(p + Vector2(0, -r - 8.0 * _s), str(c.first), int(14 * _s), c.tint, true)


## Over a customer: "!" waiting to be spoken to, an arrow when she has his thing, dots while he waits, a clock when he
## has waited long, a tick when he goes with what he came for.
func _man(p: Vector2, c: Dictionary, now: bool, t: float) -> void:
	var r := 13.0 * _s
	if c.st == "out":
		if c.served and c.cheer > 0.0:
			draw_circle(p, r + 3.0 * _s, INK)
			draw_circle(p, r, c.tint)
			_tick_sign(p, r, INK)
		return
	if now:
		p.y += sin(t * 4.0) * 3.0 * _s
		r *= 1.15
	var eats: bool = str(o._step(c).get("t", "")) == "eat"
	draw_circle(p, r + 3.5 * _s, INK)
	if not eats: # (how much longer he waits: the rim runs out)
		draw_arc(p, r + 1.0, -PI / 2, -PI / 2 + TAU * clampf(c.pat / c.pat_max, 0.0, 1.0), 40, WARN if c.low else Color(c.tint, 0.9), 2.6 * _s, true)
	var col: Color = WARN if c.low else c.tint
	if now and c.st == "new":
		draw_circle(p, r - 3.0 * _s, col)
		_mark_sign(p, r)
	elif now:
		draw_circle(p, r - 3.0 * _s, col)
		_tri_down(p, r * 0.5)
	elif c.low: # (a clock)
		draw_arc(p, r * 0.58, 0, TAU, 24, col, 2.0 * _s, true)
		draw_line(p, p + Vector2(0, -r * 0.42), col, 2.0 * _s, true)
		draw_line(p, p + Vector2(r * 0.3, 0), col, 2.0 * _s, true)
	else:
		for i in 3:
			draw_circle(p + Vector2((i - 1) * 6.0 * _s, 0), 2.1 * _s, Color(col, 0.55 + 0.45 * sin(t * 3.0 - i)))


func _mark_sign(p: Vector2, r: float) -> void:
	draw_line(p + Vector2(0, -r * 0.5), p + Vector2(0, r * 0.12), INK, r * 0.24, true)
	draw_circle(p + Vector2(0, r * 0.42), r * 0.14, INK)


func _tri_down(p: Vector2, r: float) -> void:
	draw_colored_polygon(PackedVector2Array([p + Vector2(-r, -r * 0.6), p + Vector2(r, -r * 0.6), p + Vector2(0, r * 0.8)]), INK)


func _edge(at: Vector3, col: Color) -> void:
	var cam: Camera3D = o.g.cam
	var w := _w()
	var mid := Vector2(w, size.y) / 2.0
	var p := cam.unproject_position(at)
	var behind := cam.is_position_behind(at)
	var m := 40.0 * _s
	if not behind and p.x > 0 and p.x < w and p.y > -20 and p.y < size.y:
		return
	var d := (mid - p) if behind else (p - mid)
	if behind and d.y < 0:
		d.y = -d.y
	if d.length() < 1.0:
		d = Vector2.DOWN
	d = d.normalized()
	var k := minf((w / 2.0 - m) / maxf(absf(d.x), 0.001), (size.y / 2.0 - m - 70.0) / maxf(absf(d.y), 0.001))
	p = mid + d * k
	var sd := d.orthogonal()
	var q := 13.0 * _s
	draw_circle(p, q * 1.5, INK)
	draw_colored_polygon(PackedVector2Array([p + d * q, p - d * q * 0.6 + sd * q * 0.8, p - d * q * 0.6 - sd * q * 0.8]), col)


## The orders that are on: who, what he wants, what is next.
func _cards() -> void:
	var y := 62.0
	var x := 12.0
	var w := 330.0
	for c in o.men:
		if c.closed or not c.asked:
			continue
		var s: Dictionary = o._step(c)
		if c.served and s.is_empty():
			continue
		var h := 74.0
		draw_style_box(_box, Rect2(x, y, w, h))
		draw_rect(Rect2(x + 7, y + 9, 5, h - 18), c.tint)
		_text(Vector2(x + 21, y + 22), _fit(str(c.n), 17, w - 34), 17, c.tint)
		var goods := ""
		if not c.goods.is_empty() and str(s.get("t", "")) == "fetch":
			goods = "still " + Work._join(c.goods.filter(func(i): return not c.got.has(i)).map(func(i): return Orders.GOODS[i][0])) if not c.got.is_empty() else ""
		_text(Vector2(x + 21, y + 42), _fit(goods if goods != "" else str(c.want), 14, w - 32), 14, PALE)
		var next := str(s.get("card", ""))
		var col := Color("ffe08a")
		if str(o.busy.get("who", "")) == c.id:
			next = str(s.get("now", "")) + " …"
		elif c.run and c.left > 0.0:
			next = "%s … %d s" % [s.get("now", ""), int(ceil(c.left))]
			col = DIM
		elif str(c.lies).begins_with("cust.") and c.brings != "":
			next = "His basket is on the counter"
		_text(Vector2(x + 21, y + 62), _fit(next, 14, w - 32), 14, col)
		y += h + 7.0
