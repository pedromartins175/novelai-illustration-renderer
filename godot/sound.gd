class_name Sound
extends Node
## What you hear: her steps by what she walks on, those of the others, a fight, voices without words, the rooms with what hums and boils in
## them, the street. Where what sounds, and the list of all sounds: sound_map.gd. The files in res://sfx are made by tools/sounds/make.py
## from recordings in the public domain (and a few by arithmetic: tools/make_sounds.py).
## Your own files replace them: put a folder "sounds" next to the game or in your models folder, with files named like the built-in ones
## (land_hard.mp3, amb_city_night.ogg …). All the files that begin with a name replace all the built-in ones of that name.
## Her voice is one of four, or none (the menu, "Sound"). Files of your own named voice_jump…, voice_land…, voice_hard…, voice_dash…,
## voice_attack… or voice_hurt… are taken instead of it.
## What is marked "not good" on the page of the menu is not played any more, and is written to sounds/marcas.txt.

const AMB := ["amb_city_day", "amb_city_night", "amb_rain", "amb_rain_in", "amb_wind"]
const OWN_ONLY := ["voice_jump", "voice_land", "voice_hard", "voice_dash", "voice_attack", "voice_hurt"]
const BUSES := ["Ambience", "Steps", "Fight", "Voices", "Music"]
const LOOPS := 1.9          # (what goes on all the time, against what happens: measured from what comes out, record())
const CFG := "user://lantern_street.cfg"

var volume := 0.8:          # 0 … 1 (keys - and =)
	set(v):
		volume = v
		_apply()
var muted := false:         # key 0
	set(v):
		muted = v
		_apply()
var levels := {"Ambience": 0.8, "Steps": 0.7, "Fight": 0.8, "Voices": 0.8, "Music": 0.8}
var voice := 0             # which voice she has (0: none)
var g: Node
var sets := {}             # name → Array of streams
var files := {}            # name → Array of what each is called
var bad := {}              # "name|file" → true: not played (the page of the menu)
var own := 0               # how many files of your own were found
var counts := {}           # (tests: what was played)
var amb_now := {}          # name → how loud it is meant to be (0 … 1)
var floor_now := ""        # what she walks on just now
var fighting := false
var reading := 0.0         # so long the story is given a little quiet

var _amb := {}             # name → AudioStreamPlayer
var _bed: AudioStreamPlayer
var _bed_name := ""
var _pool: Array = []
var _pool3: Array = []
var _next := 0
var _next3 := 0
var _voice: AudioStreamPlayer
var _src: Array = []       # what sounds in this zone: [player, how loud, when]
var _src_zone := ""
var _last := {}
var _walked := 0.0
var _foot := 0
var _others := {}          # id → [where he was, how far he has come]
var _outside := "Master"
var _muffle: AudioEffectLowPassFilter
var _dull: AudioEffectLowPassFilter
var _echo: AudioEffectReverb
var _ears: AudioListener3D
var _duck := 1.0
var _still := 0.0          # (the last blow: the world is dull for a moment)
var _folder := ""
var _far_t := 60.0
var _storm_t := 12.0
var _wet := false
var _test: Node            # (the page of the menu plays this just now)
var _rng := RandomNumberGenerator.new()


func setup(folders: Array) -> void:
	_rng.randomize()
	process_mode = Node.PROCESS_MODE_ALWAYS
	# one bus for each kind; all but the beds go through the echo of the room; the street heard from a room is dull
	if AudioServer.get_bus_index("Room") < 0:
		var lim := AudioEffectHardLimiter.new() # (many blows at once: never harsh)
		lim.ceiling_db = -1.0
		AudioServer.add_bus_effect(0, lim)
		_add_bus("Room", "Master")
		_echo = AudioEffectReverb.new()
		_echo.wet = 0.0
		AudioServer.add_bus_effect(AudioServer.get_bus_index("Room"), _echo)
		_add_bus("Beds", "Master")
		_dull = AudioEffectLowPassFilter.new()
		_dull.cutoff_hz = 20000.0
		AudioServer.add_bus_effect(AudioServer.get_bus_index("Beds"), _dull)
		for b in BUSES:
			_add_bus(b, "Room")
		_add_bus("Outside", "Beds")
		_muffle = AudioEffectLowPassFilter.new()
		_muffle.cutoff_hz = 20000.0
		AudioServer.add_bus_effect(AudioServer.get_bus_index("Outside"), _muffle)
	else:
		_echo = AudioServer.get_bus_effect(AudioServer.get_bus_index("Room"), 0)
		_dull = AudioServer.get_bus_effect(AudioServer.get_bus_index("Beds"), 0)
		_muffle = AudioServer.get_bus_effect(AudioServer.get_bus_index("Outside"), 0)
	_outside = "Outside"
	for grp in SoundMap.GROUPS:
		for name in SoundMap.GROUPS[grp]:
			var n: int = SoundMap.GROUPS[grp][name][1]
			var list: Array = []
			var called: Array = []
			for i in range(1, maxi(n, 1) + 1 if n >= 0 else 0):
				var base := "%s%s" % [name, str(i) if n > 0 else ""]
				for ext in [".ogg", ".wav"]:
					if ResourceLoader.exists("res://sfx/" + base + ext):
						list.append(load("res://sfx/" + base + ext))
						called.append(base)
						break
			sets[name] = list
			files[name] = called
	for name in OWN_ONLY:
		sets[name] = []
		files[name] = []
	_own_files(folders)
	_read_cfg()
	for name in AMB:
		var p := _player(_outside if name != "amb_rain_in" else "Beds")
		if not (sets[name] as Array).is_empty():
			p.stream = _looped(sets[name][0])
		_amb[name] = p
		amb_now[name] = 0.0
	amb_now["amb_room"] = 0.0
	_bed = _player("Beds")
	for i in 10:
		_pool.append(_player("Ambience"))
	for i in 14:
		_pool3.append(_player3("Ambience"))
	_voice = _player("Voices")
	_ears = AudioListener3D.new()
	add_child(_ears)
	_apply()


static func _add_bus(name: String, to: String) -> void:
	AudioServer.add_bus()
	var i := AudioServer.bus_count - 1
	AudioServer.set_bus_name(i, name)
	AudioServer.set_bus_send(i, to)


func _player(bus: String) -> AudioStreamPlayer:
	var p := AudioStreamPlayer.new()
	p.bus = bus
	add_child(p)
	return p


func _player3(bus: String) -> AudioStreamPlayer3D:
	var p := AudioStreamPlayer3D.new()
	p.bus = bus
	p.attenuation_filter_cutoff_hz = 20500.0
	add_child(p)
	return p


## The levels: the whole, and each kind.
func _apply() -> void:
	AudioServer.set_bus_mute(0, muted)
	AudioServer.set_bus_volume_db(0, _db(volume * 1.25)) # (the files leave room above)
	for b in BUSES:
		var i := AudioServer.get_bus_index(b)
		if i >= 0:
			AudioServer.set_bus_volume_db(i, _db(float(levels[b])))


static func _db(v: float) -> float:
	return -80.0 if v <= 0.001 else linear_to_db(v)


func _read_cfg() -> void:
	var cfg := ConfigFile.new()
	if g and g.test_mode or cfg.load(CFG) != OK:
		return
	for b in BUSES:
		levels[b] = clampf(float(cfg.get_value("sound", b, levels[b])), 0.0, 1.0)
	voice = clampi(int(cfg.get_value("sound", "voice", 0)), 0, 4)
	for k in cfg.get_value("sound", "bad", []):
		bad[str(k)] = true


## The keys and the page of the menu.
func keep() -> void:
	if g and g.test_mode:
		return
	var cfg := ConfigFile.new()
	cfg.load(CFG)
	cfg.set_value("sound", "volume", volume)
	cfg.set_value("sound", "muted", muted)
	for b in BUSES:
		cfg.set_value("sound", b, levels[b])
	cfg.set_value("sound", "voice", voice)
	cfg.set_value("sound", "bad", bad.keys())
	cfg.save(CFG)
	if _folder != "": # (for whoever makes the next ones)
		var f := FileAccess.open(_folder.path_join("marcas.txt"), FileAccess.WRITE)
		if f:
			f.store_line("version %s\nvoice %d" % [Bridge.VERSION, voice])
			f.store_line("levels " + JSON.stringify(levels) + " all %.1f" % volume)
			for k in bad:
				f.store_line("not good: " + str(k).replace("|", " / "))


## Your own files, from a folder "sounds".
func _own_files(folders: Array) -> void:
	var names: Array = sets.keys()
	names.sort_custom(func(a, b): return str(a).length() > str(b).length()) # ("land_hard" before "land")
	var found := {}
	var called := {}
	for folder in folders:
		var dir := str(folder)
		if dir == "" or not DirAccess.dir_exists_absolute(dir):
			continue
		if _folder == "":
			_folder = dir
		var list: Array = Array(DirAccess.get_files_at(dir))
		list.sort()
		for f in list:
			var low := str(f).to_lower()
			var name := ""
			for n in names:
				if low.begins_with(n) and not low.trim_prefix(n).left(1).is_valid_identifier(): # (step1.wav is not step_wood; hit_punch2 is hit_punch)
					name = n
					break
			if name == "":
				continue
			var stream: AudioStream = null
			match low.get_extension():
				"wav": stream = AudioStreamWAV.load_from_file(dir.path_join(f))
				"ogg": stream = AudioStreamOggVorbis.load_from_file(dir.path_join(f))
				"mp3": stream = AudioStreamMP3.load_from_file(dir.path_join(f))
			if stream == null:
				continue
			if not found.has(name):
				found[name] = []
				called[name] = []
			(found[name] as Array).append(stream)
			(called[name] as Array).append("sounds/" + str(f))
			own += 1
	for name in found:
		sets[name] = found[name]
		files[name] = called[name]


func _looped(s: AudioStream) -> AudioStream:
	var d: AudioStream = s.duplicate()
	if d is AudioStreamWAV:
		var w := d as AudioStreamWAV
		w.loop_mode = AudioStreamWAV.LOOP_FORWARD
		w.loop_begin = 0
		w.loop_end = int(w.get_length() * w.mix_rate)
	elif d is AudioStreamOggVorbis:
		(d as AudioStreamOggVorbis).loop = true
	elif d is AudioStreamMP3:
		(d as AudioStreamMP3).loop = true
	return d


# ---- one sound ----
## Which of them now: not the same twice running, none that is marked.
func _pick(name: String) -> AudioStream:
	counts[name] = int(counts.get(name, 0)) + 1
	var list: Array = sets.get(name, [])
	var ok: Array = range(list.size()).filter(func(i): return not bad.has("%s|%s" % [name, files[name][i]]))
	if ok.is_empty():
		return null
	var i: int = ok[_rng.randi() % ok.size()]
	if ok.size() > 1 and i == int(_last.get(name, -1)):
		i = ok[(ok.find(i) + 1) % ok.size()]
	_last[name] = i
	return list[i]


func _play(name: String, loud := 1.0, pitch := 1.0, spread := 0.05) -> void:
	var s := _pick(name)
	if s == null or muted:
		return
	var p: AudioStreamPlayer = _voice if name.begins_with("voice_") or name.begins_with("her") else _pool[_next]
	if p != _voice:
		_next = (_next + 1) % _pool.size()
	p.stream = s
	p.bus = SoundMap.bus_of(name)
	p.volume_db = _db(loud)
	p.pitch_scale = pitch * _rng.randf_range(1.0 - spread, 1.0 + spread)
	p.play()


## The same from where it happens ("reach": at so many metres it is half as loud).
func at(name: String, where: Vector3, loud := 1.0, reach := 6.0, pitch := 1.0, spread := 0.05) -> void:
	var s := _pick(name)
	if s == null or muted:
		return
	var p: AudioStreamPlayer3D = _pool3[_next3]
	_next3 = (_next3 + 1) % _pool3.size()
	p.stream = s
	p.bus = SoundMap.bus_of(name)
	p.position = where
	p.unit_size = reach
	p.max_distance = reach * 9.0
	p.panning_strength = 0.8
	p.volume_db = _db(loud)
	p.pitch_scale = pitch * _rng.randf_range(1.0 - spread, 1.0 + spread)
	p.play()


# ---- her ----
## What she says without words: attack, hurt, jump (your own files first, then the voice that was chosen).
func her(what: String, chance := 1.0, loud := 1.0) -> void:
	if _rng.randf() >= chance or _voice.playing and what != "hurt":
		return
	var mine: String = {"hurt": "voice_hurt" if not (sets.voice_hurt as Array).is_empty() else "voice_hard"}.get(what, "voice_" + what)
	if sets.has(mine) and not (sets[mine] as Array).is_empty():
		_play(mine, loud, 1.0, 0.04)
	elif voice > 0:
		_play("her%d_%s" % [voice, what], loud, 1.0, 0.03)


## So far on foot since the last call, at that speed: a step is heard every stride.
func walked(metres: float, speed: float, sneaking: bool) -> void:
	_walked += metres
	if _walked >= stride_of(speed):
		_walked = 0.0
		_foot = 1 - _foot
		_step(0.3 if sneaking else clampf(0.45 + 0.075 * speed, 0.45, 1.0), (0.97 if _foot == 0 else 1.03) * (0.94 if sneaking else 1.0 + 0.008 * speed))


static func stride_of(speed: float) -> float:
	return clampf(0.48 + 0.2 * speed, 0.6, 2.1)


func _floor_under_her() -> String:
	floor_now = SoundMap.floor_at(g, str(g.zone), g.hero.position) if g and g.town and g.rooms else "asphalt"
	return floor_now


func _step(loud: float, pitch := 1.0) -> void:
	counts["step"] = int(counts.get("step", 0)) + 1
	_play("step_" + _floor_under_her(), loud, pitch, 0.04)
	if _wet and floor_now in ["asphalt", "pave", "roof", "kawara", "metal", "earth", "wood"] and str(g.zone) in ["street", "roof"]:
		_play("splash", loud * 0.8, 1.0, 0.12)


func jump() -> void:
	_walked = 0.0
	_play("jump")
	_step(0.6, 1.06)
	her("jump", 0.3 if (sets.voice_jump as Array).is_empty() else 0.9, 0.9)


## Down again, at so many metres a second.
func land(fall: float) -> void:
	_walked = 0.0
	if fall > 10.5:
		_play("land_hard")
		_step(0.9, 0.85)
		her("hurt")
	elif fall > 4.0:
		_play("land", clampf(0.45 + fall * 0.055, 0.5, 1.0))
		_step(0.7, 0.92)
		if not (sets.voice_land as Array).is_empty() and _rng.randf() < 0.4:
			_play("voice_land", 0.6)
	else:
		_step(0.6)


func grab() -> void:
	_walked = 0.0
	_play("grab")


func climb() -> void:
	_play("climb")


func slide() -> void:
	_play("slide")


func dash() -> void:
	_play("dash")
	if not (sets.voice_dash as Array).is_empty() and _rng.randf() < 0.6:
		_play("voice_dash", 0.7)


# ---- the others ----
## Everyone who walks about near her is heard; the one she fights a little more, so that she knows when he comes from behind.
func others(people: Dictionary, foe: Callable) -> void:
	for id in people:
		var n := people[id].node as Node3D
		if not n.is_visible_in_tree():
			_others.erase(id)
			continue
		var p := n.position
		if not _others.has(id):
			_others[id] = [p, 0.0]
			continue
		var o: Array = _others[id]
		var d := Vector2(p.x - (o[0] as Vector3).x, p.z - (o[0] as Vector3).z).length()
		o[0] = p
		if d > 1.2: # (put somewhere else)
			o[1] = 0.0
			continue
		o[1] = float(o[1]) + d
		var him: bool = foe.call(str(id))
		if float(o[1]) < (0.85 if him else 0.68):
			continue
		o[1] = 0.0
		if p.distance_to(g.hero.position) < (15.0 if him else 8.0):
			at("step_" + SoundMap.floor_at(g, str(g.zone), p), p + Vector3(0, 0.1, 0), 0.8 if him else 0.4, 5.0 if him else 3.0, 0.84)
	for id in _others.keys():
		if not people.has(id):
			_others.erase(id)


# ---- a fight ----
const FIGHT := {"punch": 1.0, "kick": 1.0, "block": 0.9, "parry": 1.0, "swing": 0.9, "swing_big": 1.0, "dodge": 0.9, "fall": 1.0, "ko": 1.0, "white": 0.95, "red": 1.0, "breath": 0.9}


## punch, kick, block, parry, swing, dodge, fall, ko – and the two warnings, high for white and low for red. From where it is, if that is given.
func hit(what: String, where := Vector3.INF) -> void:
	var name := ("warn_" if what in ["white", "red"] else ("" if what == "breath" else "hit_")) + what
	var spread := 0.0 if what in ["white", "red"] else 0.05
	if where == Vector3.INF:
		_play(name, float(FIGHT[what]), 1.0, spread)
	else:
		at(name, where, float(FIGHT[what]), 9.0, 1.0, spread)
	if what == "ko":
		_still = 0.9


## Him: effort, hurt, out. Each man has his own pitch.
func him(what: String, id: String, where: Vector3, chance := 1.0) -> void:
	if _rng.randf() < chance:
		at("man_" + what, where, 0.9, 8.0, 0.86 + 0.02 * (absi(hash(id + str(g.fight.body) if g and g.fight else id)) % 8), 0.02)


# ---- things ----
## E at a place.
func spot(sp: Dictionary) -> void:
	var name: String = SoundMap.SPOTS.get(str(sp.get("id", "")), "sit" if "Sit " in str(sp.get("label", "")) else "")
	if name != "":
		_play(name)


## Through a door ("from" and "to": zones).
func door(from: String, to: String) -> void:
	var room := to if to != "street" else from
	_play(str(SoundMap.DOORS.get(room, "door")))
	if to != "street" and SoundMap.BELLS.has(to):
		_play(str(SoundMap.BELLS[to]), 0.9, 1.0, 0.0)


## What she takes up, puts down or gives: cloth, dishes, glasses or a thing.
func handled(item: String, down := false) -> void:
	if item.begins_with("basket"):
		_play("basket")
	elif item in ["parcel", "bag", "goods"]:
		_play("cloth" if item == "parcel" else "put")
	elif "glass" in item:
		_play("glass")
	elif item.begins_with("bowl") or item.begins_with("dish") or item.begins_with("plate") or item.begins_with("tray") or item.begins_with("lunch"):
		_play("dish")
	else:
		_play("put" if down else "cloth")


# ---- what is around ----
## zone: "street", "roof" or a room; time: day / dawn / dusk / night; rainy.
func around(zone: String, time: String, rainy: bool, dt: float) -> void:
	var inside := zone != "street" and zone != "roof"
	_wet = rainy
	var day := 1.0 if time == "day" else (0.6 if time == "dawn" else (0.35 if time == "dusk" else 0.0))
	var out := 0.12 if inside else (0.75 if zone == "roof" else 1.0)
	var up: float = clampf((g.hero.position.y - 5.0) / 6.0, 0.0, 1.0) if g and zone == "street" else (1.0 if zone == "roof" else 0.0)
	var want := {
		"amb_city_day": 0.9 * day * out * (0.7 if rainy else 1.0),
		"amb_city_night": 0.9 * (1.0 - day) * out * (0.7 if rainy else 1.0),
		"amb_rain": 1.0 if rainy and not inside else 0.0,
		"amb_rain_in": 0.7 if rainy and inside else 0.0,
		"amb_wind": 0.8 * up,
	}
	# (it gives way: in a fight, and while there is something to read; after the last blow the world is dull for a moment)
	_still = maxf(0.0, _still - dt)
	if g:
		reading = 6.0 if g.story.waiting and Bridge.is_linked() else maxf(0.0, reading - dt)
		fighting = g.fight != null and g.fight.on()
	var duck := 0.4 if fighting else (0.62 if reading > 0.0 else 1.0)
	_duck = lerpf(_duck, duck, minf(1.0, dt * (3.0 if duck < _duck else 0.8)))
	var k := minf(1.0, dt * 4.0)
	_muffle.cutoff_hz = lerpf(_muffle.cutoff_hz, 650.0 if inside else 20000.0, k)
	_dull.cutoff_hz = lerpf(_dull.cutoff_hz, 380.0 if _still > 0.0 else 20000.0, minf(1.0, dt * (30.0 if _still > 0.0 else 3.0)))
	AudioServer.set_bus_volume_db(AudioServer.get_bus_index("Beds"), _db(float(levels.Ambience) * _duck))
	for name in AMB:
		amb_now[name] = lerpf(float(amb_now[name]), float(want[name]), minf(1.0, dt * 1.6))
		_level(_amb[name], float(amb_now[name]) * LOOPS)
	_room(zone, inside, dt)
	_sources(zone, day, dt)
	_far_off(zone, time, rainy, dt)
	if g and g.cam:
		_ears.global_transform = Transform3D((g.cam as Camera3D).global_basis, g.hero.position + Vector3(0, 1.5, 0))
		if not _ears.is_current():
			_ears.make_current()


func _level(p: Node, loud: float) -> void:
	if p.stream == null:
		return
	p.volume_db = _db(loud)
	if loud > 0.002 and not p.playing:
		p.play(_rng.randf() * p.stream.get_length() * 0.9)
	elif loud <= 0.002 and p.playing:
		p.stop()


## The bed of the room she is in, and its echo.
func _room(zone: String, inside: bool, dt: float) -> void:
	var r: Dictionary = SoundMap.ROOMS.get(zone, {})
	var name := str(r.get("bed", ""))
	if inside and name != _bed_name:
		_bed_name = name
		_bed.stop()
		_bed.stream = _looped(sets[name][0]) if name != "" and not (sets[name] as Array).is_empty() else null
		amb_now.amb_room = 0.0
	amb_now.amb_room = lerpf(float(amb_now.amb_room), float(r.get("loud", 0.0)) if inside else 0.0, minf(1.0, dt * 1.6))
	_level(_bed, float(amb_now.amb_room) * LOOPS)
	var e: Array = r.get("echo", [0.3, 0.0, 0.5])
	_echo.wet = lerpf(_echo.wet, float(e[1]), minf(1.0, dt * 5.0))
	_echo.dry = 1.0
	if absf(_echo.room_size - float(e[0])) > 0.01 and inside:
		_echo.room_size = float(e[0])
		_echo.damping = float(e[2])
	AudioServer.set_bus_effect_enabled(AudioServer.get_bus_index("Room"), 0, _echo.wet > 0.004)


## What hums, ticks, boils and sings here: each from its place.
func _sources(zone: String, day: float, dt: float) -> void:
	if zone != _src_zone and g and g.rooms:
		_src_zone = zone
		for q in _src:
			(q[0] as Node).queue_free()
		_src = []
		var o := Vector3.ZERO
		var list: Array = SoundMap.STREET if zone == "street" else SoundMap.ROOMS.get(zone, {}).get("src", [])
		if zone != "street" and g.rooms.rooms.has(zone):
			o = (g.rooms.rooms[zone] as Node3D).position
		for s in list:
			var have: Array = sets.get(s[0], [])
			if have.is_empty():
				continue
			var which: int = int(s[7]) % have.size() if s.size() > 7 else 0
			var p := _player3(SoundMap.bus_of(s[0]))
			p.stream = _looped(have[which])
			p.position = o + Vector3(s[1], s[2], s[3])
			p.unit_size = float(s[5]) * 0.45
			p.max_distance = float(s[5]) * 5.0
			p.volume_db = -80.0
			_src.append([p, float(s[4]), str(s[6]) if zone == "street" else "", 0.0, "%s|%s" % [s[0], files[s[0]][which]], float(s[6]) if zone != "street" and s.size() > 6 else -1.0])
	for q in _src:
		var want: float = 0.0 if bad.has(q[4]) else float(q[1]) * LOOPS * ((1.0 - day) if q[2] == "night" else (day if q[2] == "day" else 1.0)) * lerpf(1.0, _duck, 0.7)
		var p := q[0] as AudioStreamPlayer3D
		if zone == "street" and p.position.distance_to(g.hero.position) > p.max_distance:
			want = 0.0
		q[3] = lerpf(float(q[3]), want, minf(1.0, dt * 2.5))
		p.volume_db = _db(float(q[3]))
		if float(q[3]) > 0.004 and not p.playing:
			p.play((float(q[5]) if float(q[5]) >= 0.0 else _rng.randf() * 0.9) * p.stream.get_length())
		elif float(q[3]) <= 0.004 and p.playing:
			p.stop()


## A train now and then, and thunder in a storm.
func _far_off(zone: String, time: String, rainy: bool, dt: float) -> void:
	if g == null or g.test_mode or fighting:
		return
	var loud := 1.0 if zone in ["street", "roof"] else 0.25
	_far_t -= dt
	if _far_t <= 0.0:
		_far_t = _rng.randf_range(130.0, 280.0) * (1.6 if time == "night" else 1.0)
		if zone in ["street", "roof"]:
			at("train", Vector3(75.0, 6.0, -60.0), 1.0, 60.0, 1.0, 0.02)
	if rainy and str(g.mood_now.sky) == "storm":
		_storm_t -= dt
		if _storm_t <= 0.0:
			_storm_t = _rng.randf_range(14.0, 45.0)
			_play("thunder", loud * _rng.randf_range(0.55, 1.0), 1.0, 0.08)


# ---- a tune, a call ----
## A guitar, soft, from where he sits.
func tune_from(node: Node3D) -> void:
	var s := _pick("guitar")
	if s == null or muted:
		return
	var p := node.get_node_or_null("Tune") as AudioStreamPlayer3D
	if p == null:
		p = AudioStreamPlayer3D.new()
		p.name = "Tune"
		p.bus = "Music"
		p.unit_size = 7.0
		p.max_distance = 40.0
		p.position.y = 1.0
		node.add_child(p)
	if _tune_fade:
		_tune_fade.kill()
	p.stream = s
	p.volume_db = -2.0
	p.play()

var _tune_fade: Tween


func tune_level(_node: Node3D) -> void:
	pass # (the bus has the level)


func tune_stop(node: Node3D) -> void:
	var p := node.get_node_or_null("Tune") as AudioStreamPlayer3D
	if p and p.playing:
		_tune_fade = p.create_tween() # (it goes with him, when the street is built anew)
		_tune_fade.tween_property(p, "volume_db", -50.0, 1.2)
		_tune_fade.tween_callback(p.stop)


## Someone calls from where that thing is: a whistle, heard from its side and fainter from far off.
func call_from(node: Node3D) -> void:
	var s := _pick("call")
	if s == null or muted:
		return
	var p := node.get_node_or_null("Call") as AudioStreamPlayer3D
	if p == null:
		p = AudioStreamPlayer3D.new()
		p.name = "Call"
		p.bus = _outside
		p.unit_size = 22.0
		p.max_distance = 220.0
		p.position.y = 1.6
		node.add_child(p)
	p.stream = s
	p.volume_db = 3.0
	p.pitch_scale = _rng.randf_range(0.96, 1.05)
	p.play()


# ---- the page of the menu ----
## Plays one of them by itself; gives how many there are.
func test(name: String, i: int) -> void:
	stop_test()
	var list: Array = sets.get(name, [])
	if list.is_empty():
		return
	var p := _player(SoundMap.bus_of(name) if not name.begins_with("amb_") and not name.begins_with("room_") else "Ambience")
	p.stream = list[i % list.size()]
	p.play()
	_test = p
	if p.stream.get_length() > 9.0: # (a loop: a piece of it is enough)
		get_tree().create_timer(9.0, true).timeout.connect(func():
			if _test == p:
				stop_test())
	counts["test:" + name] = int(counts.get("test:" + name, 0)) + 1


func stop_test() -> void:
	if _test != null and is_instance_valid(_test):
		_test.queue_free()
	_test = null


func is_bad(name: String, i: int) -> bool:
	return bad.has("%s|%s" % [name, files[name][i]])


func mark(name: String, i: int) -> void:
	var k := "%s|%s" % [name, files[name][i]]
	if bad.has(k): bad.erase(k)
	else: bad[k] = true
	keep()


## (for tests: what really comes out, written down for so many seconds)
func record(path: String, secs: float) -> void:
	var rec := AudioEffectRecord.new()
	AudioServer.add_bus_effect(0, rec)
	rec.set_recording_active(true)
	await get_tree().create_timer(secs, true).timeout
	rec.set_recording_active(false)
	var w := rec.get_recording()
	if w:
		w.save_to_wav(path)
	AudioServer.remove_bus_effect(0, AudioServer.get_bus_effect_count(0) - 1)


## (for tests)
func state() -> Dictionary:
	return {"floor": floor_now, "voice": voice, "levels": levels, "bad": bad.keys(), "bed": _bed_name if float(amb_now.amb_room) > 0.02 else "", "src": _src.filter(func(q): return float(q[3]) > 0.01).map(func(q): return str(q[4]).get_slice("|", 0)), "duck": snappedf(_duck, 0.01), "own": own,
		"wet": snappedf(_echo.wet, 0.01), "sets": sets.keys().filter(func(k): return (sets[k] as Array).is_empty())}
