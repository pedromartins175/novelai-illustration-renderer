class_name Courses
extends Node
## Runs against the clock: three fixed ways through the street and over its roofs. At a run's flag E starts it;
## yellow rings show the way, one at a time, and the last one is the end. Your best time for each is kept, and at
## every ring you see how far ahead of it or behind it you are. Nothing of this is told to the story.

const ROUTES := [
	{"id": "dash", "n": "Street Dash", "level": "easy", "start": Vector3(77.0, 0, 81.5), "face": PI, "rings": [
		Vector3(78.7, 1.9, 78.4),    # up on the crate
		Vector3(77.3, 1.1, 70.0),
		Vector3(79.7, 1.1, 68.6),    # over the low wall of your house
		Vector3(79.7, 1.1, 62.4),
		Vector3(77.3, 1.1, 59.8),
		Vector3(79.1, 1.1, 56.5),    # over the rail by the road
		Vector3(82.0, 1.1, 48.8),    # into the alley
		Vector3(91.4, 1.1, 48.8)]},  # under the duct
	{"id": "scaffold", "n": "Scaffold and Ridge", "level": "medium", "start": Vector3(77.6, 0, 74.5), "face": PI / 2.0, "rings": [
		Vector3(79.6, 3.3, 74.5), Vector3(79.6, 5.7, 73.5), Vector3(79.6, 8.1, 75.5), Vector3(79.6, 10.5, 73.5),
		Vector3(83.6, 11.7, 73.6),   # the roof of the bakery
		Vector3(84.9, 11.4, 67.0),   # the ridge of your own roof
		Vector3(81.6, 8.4, 66.0),    # down its slope
		Vector3(77.8, 1.1, 65.5)]},  # and down in front of your door
	{"id": "roofs", "n": "Three Roofs", "level": "hard", "start": Vector3(71.8, 0, 56.35), "face": -PI / 2.0, "rings": [
		Vector3(70.05, 3.35, 56.35), Vector3(70.05, 5.43, 57.9), Vector3(70.05, 7.5, 56.35), Vector3(70.05, 9.6, 57.9), # the gratings of Hoshi Tailor
		Vector3(67.6, 11.7, 59.0),   # its roof
		Vector3(65.1, 13.75, 62.4),  # up the wall of Sora Cafe
		Vector3(66.6, 15.8, 62.5),
		Vector3(66.6, 17.9, 64.2),   # the roof of Sora Cafe
		Vector3(63.2, 17.9, 68.8),   # round its far end
		Vector3(65.1, 17.9, 63.9),   # back to the edge – and down (C before landing rolls it off)
		Vector3(65.1, 11.7, 58.5),
		Vector3(65.1, 13.25, 55.6),  # up the wall of the laundry
		Vector3(65.1, 14.8, 51.0)]}] # its roof
const REACH := 1.7

var g: Node
var best := {}                 # id → {"t": seconds, "splits": [seconds at each ring]}
var run := {}                  # the run that is on: {r, i, t, going, splits}
var last := {}                 # (how the last one ended: for tests)
var label: Label
var arrow: Rescues.Arrow
var _rings: Array = []
var _posts := {}
var _note := ""
var _note_until := 0.0
var _show_until := 0.0
var _show := ""
var hush := false             # a run ended up on the roofs: the story hears nothing of roofs until you are down in the street again


func setup(game: Node, hud_root: Control) -> void:
	g = game
	label = g.hud.course
	arrow = Rescues.Arrow.new()
	arrow.mouse_filter = Control.MOUSE_FILTER_IGNORE
	arrow.visible = false
	hud_root.add_child(arrow)
	if not g.test_mode:
		var cfg := ConfigFile.new()
		if cfg.load(_file()) == OK:
			for r in ROUTES:
				var got: Variant = cfg.get_value("best", r.id, null)
				if typeof(got) == TYPE_DICTIONARY and got.has("t"):
					best[r.id] = got
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(1.0, 0.8, 0.2, 0.9)
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	for i in 2:
		var mi := MeshInstance3D.new()
		var tm := TorusMesh.new()
		tm.inner_radius = 1.16
		tm.outer_radius = 1.3
		tm.rings = 40
		tm.ring_segments = 8
		mi.mesh = tm
		var m2: StandardMaterial3D = mat.duplicate()
		if i == 1:
			m2.albedo_color.a = 0.22
		mi.material_override = m2
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		mi.visible = false
		g.people_root.add_child(mi)
		_rings.append(mi)
	for r in ROUTES:
		var post := Node3D.new()
		var k := Kit.new()
		k.cyl(Vector3(0, 1.15, 0), 0.035, 2.3, Color("d8dce4"))
		k.box(Vector3(0.3, 2.08, 0), Vector3(0.56, 0.36, 0.03), Color("f2c21b"))
		k.box(Vector3(0.17, 2.17, 0), Vector3(0.28, 0.18, 0.034), Color("1b1c22"))
		k.box(Vector3(0.45, 1.99, 0), Vector3(0.28, 0.18, 0.034), Color("1b1c22"))
		k.commit(post)
		var tag: Label3D = g._name_label("", Color("ffcf4a"), 2.62, 30)
		tag.name = "Tag"
		post.add_child(tag)
		var s: Vector3 = r.start
		post.position = Vector3(s.x, Street.height(s.x, s.z), s.z) + Vector3(cos(float(r.face)), 0, -sin(float(r.face))) * 0.9
		g.people_root.add_child(post)
		_posts[r.id] = post
	_tags()


func _file() -> String:
	return "user://lantern_courses.cfg"


static func clock(t: float) -> String:
	return "%d:%05.2f" % [int(t / 60.0), fmod(t, 60.0)]


func _tags() -> void:
	for r in ROUTES:
		var tag := (_posts[r.id] as Node3D).get_node("Tag") as Label3D
		tag.text = "%s (%s)\n%s" % [r.n, r.level, ("best " + clock(float(best[r.id].t))) if best.has(r.id) else "no time yet"]


## What E does at the flags (the game's list of such things was made anew, or a run began or ended).
func spots() -> void:
	for i in range(g.spots.size() - 1, -1, -1):
		if str(g.spots[i].get("id", "")).begins_with("course."):
			g.spots.remove_at(i)
	if running():
		return
	for i in ROUTES.size():
		var r: Dictionary = ROUTES[i]
		var s: Vector3 = r.start
		g.spots.append({"id": "course." + str(r.id), "zone": "street", "pos": Vector3(s.x, Street.height(s.x, s.z), s.z), "r": 1.7, "kind": "course", "route": i,
			"label": "E · Run against the clock: %s (%s)" % [r.n, r.level]})


func running() -> bool:
	return not run.is_empty()


func _place() -> void:
	var r: Dictionary = run.r
	var s: Vector3 = r.start
	g.hero.position = Vector3(s.x, Street.height(s.x, s.z) + 0.02, s.z)
	g.hero.velocity = Vector3.ZERO
	g.heading = float(r.face)
	g.go_speed = 0.0
	g.go_dir = Vector3.ZERO
	g.vy = 0.0
	g.walk_to = null
	g.yaw = PI - float(r.face) # (the camera behind her, looking the way the run goes)


## E at a flag: you stand at the line; the clock starts with your first step.
func begin(i: int) -> void:
	if g.pk != "" or g.down_t > 0.0 or not g.seated.is_empty():
		return
	run = {"r": ROUTES[i], "i": 0, "t": 0.0, "going": false, "splits": []}
	_place()
	spots()
	_note = ""
	_show_until = 0.0
	g._flash("%s: follow the yellow rings. The clock starts when you move." % run.r.n, 4.0)


## Z: back to the line, the clock at nothing.
func again() -> void:
	if not running():
		return
	if g.pk != "":
		g._pk_let_go()
	g.down_t = 0.0
	g.heavy_t = 0.0
	run.i = 0
	run.t = 0.0
	run.going = false
	run.splits = []
	_note = ""
	_place()


## X: that run is over, without a time.
func stop(why := "Run given up.") -> void:
	if not running():
		return
	last = {"id": run.r.id, "t": -1.0, "new": false}
	run = {}
	spots()
	_hide()
	if why != "":
		g._flash(why, 3.0)


func _hide() -> void:
	for mi in _rings:
		(mi as MeshInstance3D).visible = false
	arrow.visible = false


func _done() -> void:
	var r: Dictionary = run.r
	var t: float = run.t
	var old: float = float(best[r.id].t) if best.has(r.id) else -1.0
	var new_best := old < 0.0 or t < old
	if new_best:
		best[r.id] = {"t": t, "splits": (run.splits as Array).duplicate()}
		if not g.test_mode:
			var cfg := ConfigFile.new()
			cfg.load(_file())
			cfg.set_value("best", r.id, best[r.id])
			cfg.save(_file())
		_tags()
	_show = "%s – %s" % [r.n, clock(t)]
	if old < 0.0:
		_show += "   ·   your first time on it"
	elif new_best:
		_show += "   ·   new best, %.2f s faster" % (old - t)
	else:
		_show += "   ·   %.2f s behind your best (%s)" % [t - old, clock(old)]
	g.traits.did("course", str(r.n))
	_show_until = Time.get_ticks_msec() / 1000.0 + 8.0
	last = {"id": r.id, "t": snappedf(t, 0.01), "new": new_best}
	if g.sound:
		g.sound._play("finish", 0.6, 1.0, 0.0)
	run = {}
	spots()
	_hide()


## Every step of the game.
func tick(dt: float) -> void:
	if not running():
		if hush and g.on_ground and g.hero.position.y - Street.height(g.hero.position.x, g.hero.position.z) < 2.0:
			hush = false
		return
	hush = true
	if g.zone != "street":
		stop("Run given up (you went indoors).")
		return
	var r: Dictionary = run.r
	var hp: Vector3 = g.hero.position
	if not run.going:
		var s: Vector3 = r.start
		if Vector2(hp.x - s.x, hp.z - s.z).length() > 0.12 or not g.on_ground or g.pk != "":
			run.going = true
	else:
		run.t += dt
	var rings: Array = r.rings
	var at: Vector3 = rings[int(run.i)]
	if (hp + Vector3(0, 0.9, 0)).distance_to(at) < REACH:
		(run.splits as Array).append(float(run.t))
		if best.has(r.id) and (best[r.id].splits as Array).size() > int(run.i):
			var diff: float = float(run.t) - float(best[r.id].splits[int(run.i)])
			_note = "%s%.2f s" % ["+" if diff >= 0.0 else "−", absf(diff)]
			_note_until = Time.get_ticks_msec() / 1000.0 + 2.6
		run.i = int(run.i) + 1
		if int(run.i) >= rings.size():
			_done()
			return
		if g.sound:
			g.sound._play("ring", 0.45, 1.0 + 0.04 * int(run.i), 0.0)
	# the rings: the next one, and faintly the one after it
	for k in 2:
		var mi: MeshInstance3D = _rings[k]
		var idx := int(run.i) + k
		mi.visible = idx < rings.size()
		if not mi.visible:
			continue
		var p: Vector3 = rings[idx]
		var from: Vector3 = rings[idx - 1] if idx > 0 else (r.start as Vector3) + Vector3(0, 0.9, 0)
		var dir := p - from
		mi.position = p
		mi.rotation = Vector3.ZERO
		if absf(dir.normalized().y) < 0.8 and Vector2(dir.x, dir.z).length() > 0.3: # (upright, across the way you come; flat when the way is straight up)
			mi.rotation = Vector3(PI / 2.0, atan2(dir.x, dir.z), 0)
		if k == 0:
			mi.scale = Vector3.ONE * (1.0 + 0.04 * sin(Time.get_ticks_msec() / 1000.0 * 5.0))


## What is written at the top, and the mark that shows where the next ring is.
func hud(cam: Camera3D, panel_open: bool) -> void:
	var now := Time.get_ticks_msec() / 1000.0
	var text := ""
	if running():
		var r: Dictionary = run.r
		text = "%s     ring %d of %d     %s" % [r.n, int(run.i) + 1, (r.rings as Array).size(), clock(float(run.t))]
		if now < _note_until:
			text += "     " + _note
		elif best.has(r.id):
			text += "     best " + clock(float(best[r.id].t))
		text += "\nZ · back to the start     X · give up"
	elif now < _show_until:
		text = _show
	label.visible = text != ""
	if label.visible:
		if label.text != text:
			label.text = text
			label.reset_size()
		var vw: float = g.get_viewport().get_visible_rect().size.x
		label.position.x = ((vw - 574.0) if panel_open else vw) / 2.0 - label.size.x / 2.0
		var hl: Label = g.hud.hint
		label.position.y = (hl.position.y + hl.size.y + 6.0) if hl.visible else 16.0
	if not running():
		arrow.visible = false
		return
	var to: Vector3 = run.r.rings[int(run.i)]
	var vs: Vector2 = g.get_viewport().get_visible_rect().size
	var w := vs.x - (574.0 if panel_open else 0.0)
	var mid := Vector2(w / 2.0, vs.y / 2.0)
	var sp := cam.unproject_position(to)
	var behind := cam.is_position_behind(to)
	if behind:
		sp = mid - (sp - mid)
	var m := 54.0
	var inside := not behind and sp.x > m and sp.x < w - m and sp.y > m + 60.0 and sp.y < vs.y - m - 40.0
	arrow.visible = not inside # (in the picture the ring itself is the mark)
	if inside:
		return
	var d := sp - mid
	if d.length() < 1.0:
		d = Vector2(0, 1)
	if behind:
		d = d.normalized() * 4000.0
	var k := minf((w / 2.0 - m) / maxf(absf(d.x), 0.001), (vs.y / 2.0 - m - 60.0) / maxf(absf(d.y), 0.001))
	arrow.position = mid + d * (k if behind else minf(k, 1.0))
	arrow.ang = d.angle()
	arrow.edge = true
	arrow.text = "%d m" % int(round((g.hero.position as Vector3).distance_to(to)))
	arrow.scale = Vector2.ONE * clampf(vs.y / 720.0, 1.0, 2.2)
	arrow.queue_redraw()


## (for tests)
func state() -> Dictionary:
	var b := {}
	for id in best:
		b[id] = snappedf(float(best[id].t), 0.01)
	var out := {"run": "", "best": b, "last": last, "label": label.text if label.visible else ""}
	if running():
		out.merge({"run": run.r.id, "i": int(run.i), "n": (run.r.rings as Array).size(), "t": snappedf(float(run.t), 0.01), "going": run.going, "note": _note,
			"next": [run.r.rings[int(run.i)].x, run.r.rings[int(run.i)].y, run.r.rings[int(run.i)].z], "ring": (_rings[0] as MeshInstance3D).visible, "arrow": arrow.visible}, true)
	return out
