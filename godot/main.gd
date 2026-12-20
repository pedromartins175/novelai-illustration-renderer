extends Node3D
## The game window. It shows the town the map sends, walks you in it and tells the map where you are and what you
## pressed (E, a click on a person). Everything of the game itself – the story, the people, fights, quests – stays in
## the browser: this is the eye and the legs.

const K := 1.5
const KZ := 1.25
const WALK := 6.0
const RUN := 11.0
const MOODS := {
	"night": {"top": Color("03040a"), "hor": Color("0a0f1e"), "amb": Color("2a3554"), "amb_e": 0.85, "sun": Color("8fa3d8"), "sun_e": 0.14, "fog": Color("070a14"), "dens": 0.011, "glow": 1.0, "expo": 1.05},
	"dusk": {"top": Color("1c1730"), "hor": Color("c46a3a"), "amb": Color("7a5a6a"), "amb_e": 0.55, "sun": Color("ff9a5a"), "sun_e": 0.7, "fog": Color("3a2638"), "dens": 0.006, "glow": 0.8, "expo": 1.0},
	"dawn": {"top": Color("3a4a70"), "hor": Color("e8a988"), "amb": Color("8a8aa0"), "amb_e": 0.6, "sun": Color("ffc9a0"), "sun_e": 0.8, "fog": Color("8a8296"), "dens": 0.006, "glow": 0.5, "expo": 1.0},
	"day": {"top": Color("2f6fb5"), "hor": Color("a9cdea"), "amb": Color("dfe8f5"), "amb_e": 0.55, "sun": Color("fff3dc"), "sun_e": 1.0, "fog": Color("b9d3e8"), "dens": 0.0025, "glow": 0.12, "expo": 0.95},
}

var town: Town
var env := Environment.new()
var sky_mat := ProceduralSkyMaterial.new()
var sun := DirectionalLight3D.new()
var rain: GPUParticles3D
var hero := CharacterBody3D.new()
var hero_fig: Figure
var hero_look := ""
var pivot := Node3D.new()
var arm := SpringArm3D.new()
var cam := Camera3D.new()
var yaw := 0.0
var pitch := 0.24
var dist := 7.5
var heading := PI
var people := {}
var people_root := Node3D.new()
var walk_to: Variant = null       # a spot you clicked
var follow: Variant = null        # the map walked you (in the browser): come along
var follow_since := 0.0
var level := ""
var world_id := ""
var mood_key := ""
var force_night := false
var glow := 1.0
var drag := {}
var hud := {}
var hint_text := ""
var hint_until := 0.0
var shot_path := ""
var test_mode := false
var map_open := false
var have_town := false
var asked_map := 0.0
var last: Dictionary = {}


func _ready() -> void:
	_setup_world()
	_setup_hud()
	Bridge.got.connect(_on_got)
	var args := {}
	for a in OS.get_cmdline_user_args():
		var kv := a.trim_prefix("--").split("=", true, 1)
		args[kv[0]] = kv[1] if kv.size() > 1 else "1"
	force_night = args.has("night")
	test_mode = args.has("test")
	if args.has("world"): # (for tests: a saved message from the map instead of the browser)
		var d: Variant = JSON.parse_string(FileAccess.get_file_as_string(args.world))
		if typeof(d) == TYPE_DICTIONARY:
			if args.has("mood"):
				var mm: PackedStringArray = str(args.mood).split(",")
				d["mood"] = {"time": mm[0], "sky": mm[1] if mm.size() > 1 else "clear"}
			_on_got(d)
			Bridge.last_at = 1e12
			if args.has("pos"):
				var pp: PackedStringArray = str(args.pos).split(",")
				hero.position = Vector3(float(pp[0]) * K, 0, float(pp[1]) * KZ)
			if args.has("look"):
				var ll: PackedStringArray = str(args.look).split(",")
				yaw = float(ll[0]); pitch = float(ll[1]); dist = float(ll[2])
	if args.has("shot"):
		shot_path = str(args.shot)
		await get_tree().create_timer(float(args.get("wait", "2.5"))).timeout
		get_viewport().get_texture().get_image().save_png(shot_path)
		print("shot ", shot_path, " | ", RenderingServer.get_current_rendering_method(), " | places ", town.doors.size(), " boxes ", town.boxes.size(), " lights ", town.lights.size(), " people ", people.size(), " fps ", Engine.get_frames_per_second())
		get_tree().quit()


func _setup_world() -> void:
	var sky := Sky.new()
	sky.sky_material = sky_mat
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.glow_enabled = true
	env.glow_intensity = 0.9
	env.glow_bloom = 0.05
	env.glow_hdr_threshold = 1.0
	env.glow_blend_mode = Environment.GLOW_BLEND_MODE_SCREEN
	env.fog_enabled = true
	env.fog_sky_affect = 0.6
	env.ssr_enabled = true      # (the mirror of the wet street: only the full renderer draws it)
	env.ssr_max_steps = 56
	env.ssr_fade_in = 0.1
	env.ssr_fade_out = 2.5
	env.ssao_enabled = true
	env.ssao_intensity = 1.4
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	sun.rotation = Vector3(deg_to_rad(-52.0), deg_to_rad(-38.0), 0)
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 90.0
	sun.shadow_blur = 1.5
	add_child(sun)
	town = Town.new()
	add_child(town)
	add_child(people_root)
	# you
	var shape := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.32
	cap.height = 1.7
	shape.shape = cap
	shape.position.y = 0.85
	hero.add_child(shape)
	hero.collision_layer = 4
	hero.collision_mask = 1
	hero.position = Vector3(50 * K, 0, 85 * KZ)
	add_child(hero)
	var me_light := OmniLight3D.new()
	me_light.name = "MeLight"
	me_light.position = Vector3(0, 2.4, 0)
	me_light.light_color = Color("c9d6ff")
	me_light.omni_range = 7.0
	me_light.light_energy = 0.0
	me_light.light_specular = 0.0
	hero.add_child(me_light)
	# the camera: on an arm behind you that shortens when a wall is in the way
	add_child(pivot)
	arm.collision_mask = 1
	arm.margin = 0.25
	var probe := SphereShape3D.new()
	probe.radius = 0.25
	arm.shape = probe
	pivot.add_child(arm)
	cam.fov = 58.0
	cam.near = 0.15
	cam.far = 1500.0
	arm.add_child(cam)
	cam.make_current()
	# rain
	rain = GPUParticles3D.new()
	rain.amount = 5000
	rain.lifetime = 1.1
	rain.preprocess = 1.0
	rain.visibility_aabb = AABB(Vector3(-40, -30, -40), Vector3(80, 60, 80))
	var pmat := ParticleProcessMaterial.new()
	pmat.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pmat.emission_box_extents = Vector3(24, 0.5, 24)
	pmat.direction = Vector3(-0.06, -1, 0.02)
	pmat.spread = 1.5
	pmat.initial_velocity_min = 17.0
	pmat.initial_velocity_max = 21.0
	pmat.gravity = Vector3(0, -6, 0)
	rain.process_material = pmat
	var drop := QuadMesh.new()
	drop.size = Vector2(0.016, 0.62)
	var dmat := StandardMaterial3D.new()
	dmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	dmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	dmat.albedo_color = Color(0.72, 0.8, 0.95, 0.32)
	dmat.billboard_mode = BaseMaterial3D.BILLBOARD_FIXED_Y
	dmat.billboard_keep_scale = true
	drop.material = dmat
	rain.draw_pass_1 = drop
	rain.emitting = false
	add_child(rain)


func _panel(color: Color) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = color
	sb.set_corner_radius_all(12)
	sb.content_margin_left = 16
	sb.content_margin_right = 16
	sb.content_margin_top = 9
	sb.content_margin_bottom = 9
	return sb


func _setup_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(root)
	var mk := func(size: int, bg: Color, preset: int, grow_v: int) -> Label:
		var l := Label.new()
		l.add_theme_font_size_override("font_size", size)
		l.add_theme_stylebox_override("normal", _panel(bg))
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.mouse_filter = Control.MOUSE_FILTER_IGNORE
		l.set_anchors_preset(preset)
		l.grow_horizontal = Control.GROW_DIRECTION_BOTH
		l.grow_vertical = grow_v
		l.custom_minimum_size = Vector2(60, 0)
		l.visible = false
		root.add_child(l)
		return l
	hud["prompt"] = mk.call(24, Color(0.2, 0.33, 0.85, 0.92), Control.PRESET_CENTER_BOTTOM, Control.GROW_DIRECTION_BEGIN)
	(hud.prompt as Label).position.y -= 70
	(hud.prompt as Label).autowrap_mode = TextServer.AUTOWRAP_OFF
	hud["hint"] = mk.call(18, Color(0.05, 0.07, 0.11, 0.86), Control.PRESET_CENTER_TOP, Control.GROW_DIRECTION_END)
	(hud.hint as Label).position.y += 16
	(hud.hint as Label).custom_minimum_size = Vector2(900, 0)
	hud["status"] = mk.call(26, Color(0.05, 0.07, 0.11, 0.9), Control.PRESET_CENTER, Control.GROW_DIRECTION_BOTH)
	(hud.status as Label).custom_minimum_size = Vector2(820, 0)
	hud["help"] = mk.call(14, Color(0.05, 0.07, 0.11, 0.6), Control.PRESET_BOTTOM_LEFT, Control.GROW_DIRECTION_BEGIN)
	(hud.help as Label).grow_horizontal = Control.GROW_DIRECTION_END
	(hud.help as Label).position += Vector2(12, -12)
	(hud.help as Label).autowrap_mode = TextServer.AUTOWRAP_OFF
	(hud.help as Label).text = "W A S D walk · Shift run · drag to look · wheel zoom · E use · click a person, a door or the ground · N night look · F11 full screen"
	(hud.help as Label).visible = true


func _mood_of(d: Dictionary) -> Dictionary:
	var m: Dictionary = d.get("mood", {}) if typeof(d.get("mood")) == TYPE_DICTIONARY else {}
	var time := "night" if force_night else str(m.get("time", "day"))
	var sky := "rain" if force_night else str(m.get("sky", "clear"))
	if not MOODS.has(time):
		time = "day"
	return {"time": time, "sky": sky}


func _apply_mood(d: Dictionary) -> void:
	var mm := _mood_of(d)
	var key: String = mm.time + "|" + mm.sky
	if key == mood_key:
		return
	mood_key = key
	var m: Dictionary = MOODS[mm.time]
	var rainy: bool = mm.sky in ["rain", "storm"]
	var night: bool = mm.time == "night"
	var dens: float = m.dens * (1.6 if rainy else 1.0) * (3.0 if mm.sky == "fog" else 1.0) * (1.6 if mm.sky == "snow" else 1.0)
	var fog: Color = m.fog
	var top: Color = m.top
	var hor: Color = m.hor
	if rainy and mm.time == "day":
		top = Color("5f6b77"); hor = Color("8b97a3"); fog = Color("8b97a3")
	sky_mat.sky_top_color = top
	sky_mat.sky_horizon_color = hor
	sky_mat.ground_horizon_color = hor
	sky_mat.ground_bottom_color = hor.darkened(0.5)
	sky_mat.sun_angle_max = 0.0 if night else 8.0
	sky_mat.sky_energy_multiplier = 1.0
	env.ambient_light_color = m.amb
	env.ambient_light_energy = m.amb_e * (0.85 if rainy else 1.0)
	env.fog_light_color = fog
	env.fog_density = dens
	env.tonemap_exposure = m.expo
	sun.light_color = m.sun
	sun.light_energy = m.sun_e * (0.45 if rainy else 1.0)
	glow = float(m.glow) * (1.0 if not (rainy and mm.time == "day") else 3.0)
	var wet := 1.0 if rainy else (0.35 if mm.sky == "fog" else (0.15 if mm.sky == "snow" else (0.3 if night else 0.05)))
	town.set_mood(glow, wet, 1.0 if rainy else 0.0, 0.8 if (mm.sky == "snow" or town.th.get("snowy", false)) else 0.0)
	rain.emitting = rainy
	(hero.get_node("MeLight") as OmniLight3D).light_energy = 0.5 * glow


func _on_got(d: Dictionary) -> void:
	if test_mode and typeof(d.get("dbg")) == TYPE_DICTIONARY and d.dbg.has("map"):
		Bridge.push({"t": "map"})
	map_open = d.get("open", false)
	if not map_open: # (the map is closed in the browser – the story is being told: the town stays as it was)
		last["open"] = false
		last["prompt"] = ""
		last["card"] = false
		last["fight"] = false
		Bridge.report_pos = false
		return
	last = d
	if d.has("world") and typeof(d.world) == TYPE_DICTIONARY:
		var w: Dictionary = d.world
		level = str(w.get("level", ""))
		world_id = str(w.get("id", ""))
		Bridge.need_world = false
		if level == "town":
			var avoid: Array = []
			for q in d.get("people", []):
				avoid.append([float(q.x) * K, float(q.y) * KZ, 4.0])
			if d.has("pos"):
				avoid.append([float(d.pos.x) * K, float(d.pos.y) * KZ, 7.0])
			town.build(w, avoid)
			have_town = true
			for id in people.keys():
				(people[id].node as Node3D).queue_free()
			people.clear()
			mood_key = ""
	elif str(d.get("map", world_id)) != world_id or str(d.get("level", level)) != level:
		Bridge.need_world = true # (another map: ask for it)
	if level != "town":
		have_town = false
		Bridge.report_pos = false
		return
	_apply_mood(d)
	_sync_hero(d)
	_sync_people(d.get("people", []))
	if d.has("pos") and typeof(d.pos) == TYPE_DICTIONARY:
		var p := Vector3(float(d.pos.x) * K, 0, float(d.pos.y) * KZ)
		if d.pos.get("tp", false) or p.distance_to(hero.position) > 14.0:
			hero.position = p
			follow = null
		else:
			follow = p
			follow_since = Time.get_ticks_msec() / 1000.0
		walk_to = null
	Bridge.report_pos = follow == null
	if test_mode and typeof(d.get("dbg")) == TYPE_DICTIONARY: # (for tests: the keys of this window, pressed by the test)
		if d.dbg.has("walk"):
			walk_to = Vector3(float(d.dbg.walk[0]) * K, 0, float(d.dbg.walk[1]) * KZ)
		if d.dbg.has("use"):
			Bridge.push({"t": "use"})
		if d.dbg.has("tap"):
			Bridge.push({"t": "tap", "id": d.dbg.tap})
	var hint := str(d.get("hint", ""))
	if hint != hint_text:
		hint_text = hint
		hint_until = Time.get_ticks_msec() / 1000.0 + 9.0


func _sync_hero(d: Dictionary) -> void:
	var look: Dictionary = d.get("hero", {}).get("look", {}) if typeof(d.get("hero")) == TYPE_DICTIONARY else {}
	var s := JSON.stringify(look)
	if hero_fig != null and s == hero_look:
		return
	hero_look = s
	if hero_fig:
		hero_fig.queue_free()
	hero_fig = Figure.new()
	hero.add_child(hero_fig)
	hero_fig.build(look)
	hero_fig.rotation.y = heading


func _ring(color: Color) -> MeshInstance3D:
	var t := TorusMesh.new()
	t.inner_radius = 0.42
	t.outer_radius = 0.56
	var mi := MeshInstance3D.new()
	mi.mesh = t
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_color = color
	mi.material_override = m
	mi.scale = Vector3(1, 0.12, 1)
	mi.position.y = 0.04
	return mi


func _name_label(text: String, color: Color, y: float, size := 44) -> Label3D:
	var l := Label3D.new()
	l.text = text
	l.font_size = size
	l.pixel_size = 0.0075
	l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	l.shaded = false
	l.no_depth_test = false
	l.modulate = color
	l.outline_size = 10
	l.outline_modulate = Color(0, 0, 0, 0.9)
	l.position.y = y
	return l


func _sync_people(list: Array) -> void:
	var seen := {}
	for q in list:
		var id := str(q.get("id", ""))
		seen[id] = true
		var sig := "%s|%s|%s|%s|%s|%s" % [q.get("n", ""), q.get("foe", false), q.get("goal", false), q.get("withYou", false), q.get("beast", ""), q.get("boss", false)]
		if people.has(id) and people[id].sig != sig:
			(people[id].node as Node3D).queue_free()
			people.erase(id)
		var tx := float(q.x) * K
		var tz := float(q.y) * KZ
		for b in town.boxes: # (the flat map lets them stand "behind" a house: here they step out of it)
			if tx > b.x1 - 0.5 and tx < b.x2 + 0.5 and tz > b.z1 - 0.5 and tz < b.z2 + 0.5:
				var dl: float = tx - b.x1
				var dr: float = b.x2 - tx
				var du: float = tz - b.z1
				var dd: float = b.z2 - tz
				var mn: float = minf(minf(dl, dr), minf(du, dd))
				if mn == dd: tz = b.z2 + 0.9
				elif mn == du: tz = b.z1 - 0.9
				elif mn == dl: tx = b.x1 - 0.9
				else: tx = b.x2 + 0.9
		if not people.has(id):
			var node := StaticBody3D.new()
			node.collision_layer = 2
			node.collision_mask = 0
			node.set_meta("npc", id)
			var shape := CollisionShape3D.new()
			var cap := CapsuleShape3D.new()
			cap.radius = 0.45
			cap.height = 1.9
			shape.shape = cap
			shape.position.y = 0.95
			node.add_child(shape)
			var fig: Figure = null
			var beast := str(q.get("beast", ""))
			if beast != "":
				var bl := Label3D.new()
				bl.text = beast
				bl.font_size = 160
				bl.pixel_size = 0.008
				bl.billboard = BaseMaterial3D.BILLBOARD_ENABLED
				bl.position.y = 0.85
				bl.name = "Beast"
				node.add_child(bl)
			else:
				fig = Figure.new()
				node.add_child(fig)
				fig.build(q.get("look", {}) if typeof(q.get("look")) == TYPE_DICTIONARY else {})
				if q.get("boss", false):
					fig.scale = Vector3.ONE * 1.18
			if q.get("foe", false):
				node.add_child(_ring(Color("ff3a2e")))
			elif q.get("withYou", false):
				node.add_child(_ring(Color("3dff9e")))
			elif q.get("goal", false):
				node.add_child(_ring(Color("ffcf4a")))
			var nm := _name_label(("☠ " if q.get("boss", false) else "") + str(q.get("n", "")), Color("ff9a8a") if q.get("foe", false) else (Color("ffe08a") if q.get("lore", false) else Color("eef2f8")), 1.85 if beast != "" else (2.4 if q.get("boss", false) else 2.08))
			nm.name = "Name"
			node.add_child(nm)
			if q.get("goal", false):
				var mark := _name_label("!", Color("ffcf4a"), 2.7, 90)
				mark.name = "Mark"
				node.add_child(mark)
			node.position = Vector3(tx, 0, tz)
			people_root.add_child(node)
			people[id] = {"node": node, "fig": fig, "sig": sig, "face": randf() * TAU}
		people[id]["t"] = Vector3(tx, 0, tz)
		people[id]["q"] = q
	for id in people.keys():
		if not seen.has(id):
			(people[id].node as Node3D).queue_free()
			people.erase(id)


func _physics_process(dt: float) -> void:
	if level != "town" or not have_town:
		return
	if not map_open: # walking opens the map again
		var any := Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_UP) or Input.is_physical_key_pressed(KEY_DOWN) or Input.is_physical_key_pressed(KEY_LEFT) or Input.is_physical_key_pressed(KEY_RIGHT)
		var now_s := Time.get_ticks_msec() / 1000.0
		if any and Bridge.is_linked() and now_s - asked_map > 2.0:
			asked_map = now_s
			Bridge.push({"t": "map"})
		if hero_fig:
			hero_fig.tick(dt, false, false)
		return
	var f := (1.0 if Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP) else 0.0) - (1.0 if Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN) else 0.0)
	var r := (1.0 if Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT) else 0.0) - (1.0 if Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT) else 0.0)
	var speed := RUN if Input.is_physical_key_pressed(KEY_SHIFT) else WALK
	var vel := Vector3.ZERO
	if f != 0.0 or r != 0.0:
		walk_to = null
		follow = null
		var fwd := Vector3(sin(yaw), 0, -cos(yaw))
		var right := Vector3(cos(yaw), 0, sin(yaw))
		vel = (fwd * f + right * r).normalized() * speed
	else:
		var goal: Variant = follow if follow != null else walk_to
		if goal != null:
			var to: Vector3 = (goal as Vector3) - hero.position
			to.y = 0
			if to.length() < 0.25:
				if follow != null: follow = null
				else: walk_to = null
			else:
				vel = to.normalized() * (clampf(to.length() * 3.0, WALK, 16.0) if follow != null else WALK)
			if follow != null and Time.get_ticks_msec() / 1000.0 - follow_since > 2.5: # (something of this window is in the way: stand where the map says)
				hero.position = follow
				follow = null
	hero.velocity = vel
	var before := hero.position
	hero.move_and_slide()
	hero.position.y = 0.0
	hero.position.x = clampf(hero.position.x, 1.5 * K, 98.5 * K)
	hero.position.z = clampf(hero.position.z, 2.0 * KZ, 98.0 * KZ)
	var moved := (hero.position - before) / maxf(dt, 0.001)
	var moving := moved.length() > 0.6
	if moving:
		heading = atan2(moved.x, moved.z)
		if drag.is_empty() or not drag.get("moved", false):
			yaw += sin(angle_difference(yaw, atan2(moved.x, -moved.z))) * 1.4 * dt
	elif walk_to != null and vel.length() > 0.1:
		walk_to = null # (a wall: stop pushing)
	if hero_fig:
		hero_fig.rotation.y = lerp_angle(hero_fig.rotation.y, heading, minf(1.0, dt * 11.0))
		hero_fig.tick(dt, moving, moved.length() > 8.5)
	Bridge.pos = Vector2(hero.position.x / K, hero.position.z / KZ)
	Bridge.report_pos = follow == null


func _process(dt: float) -> void:
	var now := Time.get_ticks_msec() / 1000.0
	# the camera
	pivot.position = hero.position + Vector3(0, 1.55, 0)
	pivot.rotation = Vector3(-pitch, -yaw, 0)
	arm.spring_length = dist
	rain.position = cam.global_position + Vector3(0, 13, 0)
	# everyone else
	for id in people:
		var a: Dictionary = people[id]
		var node: Node3D = a.node
		var to: Vector3 = (a.t as Vector3) - node.position
		var dd := to.length()
		var with_you: bool = a.q.get("withYou", false)
		var speed := clampf(dd * 2.2, 2.5, 13.0) if with_you else 2.6
		if dd > 40.0:
			node.position = a.t
		elif dd > 0.08:
			node.position += to / dd * minf(dd, speed * dt)
			a.face = atan2(to.x, to.z)
		var walking := dd > 0.12
		var to_me := hero.position - node.position
		if not walking and to_me.length() < 6.5 and not with_you:
			a.face = atan2(to_me.x, to_me.z)
		if a.fig:
			(a.fig as Figure).rotation.y = lerp_angle((a.fig as Figure).rotation.y, a.face, minf(1.0, dt * 8.0))
			(a.fig as Figure).tick(dt, walking, speed > 6.0 and walking)
		var nm := node.get_node_or_null("Name") as Label3D
		if nm:
			nm.visible = to_me.length() < (42.0 if (a.q.get("foe", false) or a.q.get("goal", false) or with_you) else 17.0)
		var mark := node.get_node_or_null("Mark") as Label3D
		if mark:
			mark.position.y = 2.7 + sin(now * 3.0) * 0.1
	if town.portal_ring:
		town.portal_ring.rotation.y = now * 0.9
	# what is written on the picture
	var linked := Bridge.is_linked()
	var st := hud.status as Label
	if not Bridge.listening:
		st.text = "This window is already open somewhere else (or another program uses its door, port 47811)."
	elif not linked:
		st.text = "Waiting for the map…\n\nOpen your story in NovelAI and its 🗺 map.\nThe \"NovelAI Living Map – Godot bridge\" script in Violentmonkey connects by itself."
	elif not map_open and not have_town:
		st.text = "Connected.\n\nOpen the 🗺 map of your story in NovelAI."
	elif level != "town":
		st.text = "%s\n\nThis window shows towns for now. Here the map in the browser is the one to use –\ncome back out to the town and it is shown here again." % (str(last.get("place", "")) if str(last.get("place", "")) != "" else "You are not in a town")
	var town_on: bool = linked and level == "town" and have_town
	st.visible = not Bridge.listening or not linked or not town_on
	town.visible = town_on
	people_root.visible = town_on
	hero.visible = town_on
	var pr := hud.prompt as Label
	var ptext := str(last.get("prompt", "")) if town_on else ""
	pr.visible = ptext != "" and not last.get("fight", false)
	if pr.visible and pr.text != ptext:
		pr.text = ptext
		pr.reset_size()
	var hl := hud.hint as Label
	var show_hint: bool = town_on and hint_text != "" and now < hint_until
	if town_on and not map_open:
		show_hint = true
		hl.text = "📖 The story goes on in the browser. Walk (W A S D) to open the map again."
	elif last.get("fight", false) and town_on:
		show_hint = true
		hl.text = "⚔️ A fight is on – it is played on the map in the browser."
	elif last.get("card", false) and town_on:
		show_hint = true
		hl.text = "💬 A card is open on the map in the browser: choose there what to do (Esc closes it)."
	elif show_hint:
		hl.text = hint_text
	hl.visible = show_hint


func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventKey and e.pressed and not e.echo:
		match e.physical_keycode:
			KEY_E:
				if level == "town" and map_open:
					Bridge.push({"t": "use"})
			KEY_ESCAPE:
				Bridge.push({"t": "close"})
			KEY_N:
				force_night = not force_night
				mood_key = ""
				_apply_mood(last)
			KEY_F11:
				var w := get_window()
				w.mode = Window.MODE_WINDOWED if w.mode == Window.MODE_FULLSCREEN else Window.MODE_FULLSCREEN
	elif e is InputEventMouseButton:
		if e.button_index == MOUSE_BUTTON_WHEEL_UP and e.pressed:
			dist = clampf(dist * 0.89, 3.0, 24.0)
		elif e.button_index == MOUSE_BUTTON_WHEEL_DOWN and e.pressed:
			dist = clampf(dist * 1.12, 3.0, 24.0)
		elif e.button_index in [MOUSE_BUTTON_LEFT, MOUSE_BUTTON_RIGHT]:
			if e.pressed:
				drag = {"at": e.position, "yaw": yaw, "pitch": pitch, "moved": false, "button": e.button_index}
			elif not drag.is_empty():
				var was := drag
				drag = {}
				if not was.moved and was.button == MOUSE_BUTTON_LEFT:
					_click(e.position)
	elif e is InputEventMouseMotion and not drag.is_empty():
		var dv: Vector2 = e.position - (drag.at as Vector2)
		if not drag.moved and absf(dv.x) + absf(dv.y) < 6.0:
			return
		drag.moved = true
		yaw = float(drag.yaw) + dv.x * 0.0055
		pitch = clampf(float(drag.pitch) + dv.y * 0.004, 0.04, 1.25)


func _click(at: Vector2) -> void:
	if level != "town" or not have_town:
		return
	if not map_open:
		Bridge.push({"t": "map"})
		return
	var from := cam.project_ray_origin(at)
	var q := PhysicsRayQueryParameters3D.create(from, from + cam.project_ray_normal(at) * 400.0, 3)
	var hit := get_world_3d().direct_space_state.intersect_ray(q)
	if hit.is_empty():
		return
	var c: Object = hit.collider
	if c.has_meta("npc"):
		Bridge.push({"t": "tap", "id": c.get_meta("npc")})
	elif last.get("card", false):
		Bridge.push({"t": "close"})
	elif c.has_meta("tile") and town.doors.has(c.get_meta("tile")):
		walk_to = town.doors[c.get_meta("tile")]
		follow = null
	else:
		var p: Vector3 = hit.position
		walk_to = Vector3(p.x, 0, p.z)
		follow = null
