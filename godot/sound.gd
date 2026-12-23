class_name Sound
extends Node
## What you hear: the street and the rooms around you, your steps, jumps and landings. The built-in sounds are
## made by tools/make_sounds.py and tools/make_fight_sounds.py (arithmetic, no recordings).
## Your own files replace them: put a folder "sounds" next to the game or in your models folder, with files named
## like the built-in ones (land_hard.mp3, amb_city_night.ogg …). All the files that begin with a name replace all
## the built-in ones of that name.
## Your character has no voice of its own. Files named voice_jump…, voice_land…, voice_hard… or voice_dash… in that
## folder give her one: they are played when she jumps, lands softly, lands hard or dashes.

## name → how many built-in variants there are
const SETS := {"amb_city_day": 0, "amb_city_night": 0, "amb_rain": 0, "amb_room": 0, "amb_wind": 0,
	"step": 4, "call": 0, "ring": 0, "finish": 0, "jump": 0, "dash": 0, "land_hard": 0, "land": 2, "guitar": 0,
	"hit_punch": 3, "hit_kick": 0, "hit_block": 0, "hit_parry": 0, "hit_swing": 0, "hit_dodge": 0, "hit_fall": 0, "warn_white": 0, "warn_red": 0, "breath": 0,
	"voice_jump": -1, "voice_land": -1, "voice_hard": -1, "voice_dash": -1} # (-1: none built in, only your own files)
const AMB := ["amb_city_day", "amb_city_night", "amb_rain", "amb_room", "amb_wind"]

var volume := 0.8          # 0 … 1 (keys - and =)
var muted := false         # key 0
var sets := {}             # name → Array of streams
var own := 0               # how many files of your own were found
var counts := {}           # (tests: what was played)
var amb_now := {}          # name → how loud it is meant to be (0 … 1)

var _amb := {}             # name → AudioStreamPlayer
var _pool: Array = []
var _next := 0
var _voice: AudioStreamPlayer
var _last := {}
var _walked := 0.0
var _foot := 0
var _outside := "Master"
var _muffle: AudioEffectLowPassFilter
var _rng := RandomNumberGenerator.new()


func setup(folders: Array) -> void:
	_rng.randomize()
	# the street heard from inside a room is dull: its sounds go through a filter of their own
	if AudioServer.get_bus_index("Outside") < 0:
		AudioServer.add_bus()
		var bus := AudioServer.bus_count - 1
		AudioServer.set_bus_name(bus, "Outside")
		AudioServer.set_bus_send(bus, "Master")
		_muffle = AudioEffectLowPassFilter.new()
		_muffle.cutoff_hz = 20000.0
		AudioServer.add_bus_effect(bus, _muffle)
	else:
		_muffle = AudioServer.get_bus_effect(AudioServer.get_bus_index("Outside"), 0) as AudioEffectLowPassFilter
	_outside = "Outside"
	for name in SETS:
		var list: Array = []
		var n: int = SETS[name]
		for i in range(1, maxi(n, 1) + 1 if n >= 0 else 0):
			var path := "res://sfx/%s%s.wav" % [name, str(i) if n > 0 else ""]
			if ResourceLoader.exists(path):
				list.append(load(path))
		sets[name] = list
	_own_files(folders)
	for name in AMB:
		var p := AudioStreamPlayer.new()
		p.bus = _outside if name != "amb_room" else "Master"
		p.volume_db = -80.0
		if not (sets[name] as Array).is_empty():
			p.stream = _looped(sets[name][0])
		add_child(p)
		_amb[name] = p
		amb_now[name] = 0.0
	for i in 8:
		var p := AudioStreamPlayer.new()
		add_child(p)
		_pool.append(p)
	_voice = AudioStreamPlayer.new()
	add_child(_voice)


## Your own files, from a folder "sounds".
func _own_files(folders: Array) -> void:
	var names: Array = SETS.keys()
	names.sort_custom(func(a, b): return str(a).length() > str(b).length()) # ("land_hard" before "land")
	var found := {}
	for folder in folders:
		var dir := str(folder)
		if dir == "" or not DirAccess.dir_exists_absolute(dir):
			continue
		var files: Array = Array(DirAccess.get_files_at(dir))
		files.sort()
		for f in files:
			var low := str(f).to_lower()
			var stream: AudioStream = null
			match low.get_extension():
				"wav": stream = AudioStreamWAV.load_from_file(dir.path_join(f))
				"ogg": stream = AudioStreamOggVorbis.load_from_file(dir.path_join(f))
				"mp3": stream = AudioStreamMP3.load_from_file(dir.path_join(f))
			if stream == null:
				continue
			for name in names:
				if low.begins_with(name):
					if not found.has(name):
						found[name] = []
					(found[name] as Array).append(stream)
					own += 1
					break
	for name in found:
		sets[name] = found[name]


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


func _db(v: float) -> float:
	return -80.0 if v <= 0.001 or muted else linear_to_db(v * volume)


## What is around you. zone: "street", "roof" or a room; time: day / dawn / dusk / night; rainy.
func around(zone: String, time: String, rainy: bool, dt: float) -> void:
	var inside := zone != "street" and zone != "roof"
	var day := 1.0 if time == "day" else (0.6 if time == "dawn" else (0.35 if time == "dusk" else 0.0))
	var out := 0.12 if inside else (0.75 if zone == "roof" else 1.0)
	var want := {
		"amb_city_day": 0.5 * day * out * (0.7 if rainy else 1.0),
		"amb_city_night": 0.5 * (1.0 - day) * out * (0.7 if rainy else 1.0),
		"amb_rain": (0.55 if rainy else 0.0) * (0.3 if inside else 1.0),
		"amb_room": 0.42 if inside else 0.0,
		"amb_wind": 0.4 if zone == "roof" else 0.0,
	}
	if _muffle:
		_muffle.cutoff_hz = lerpf(_muffle.cutoff_hz, 650.0 if inside else 20000.0, minf(1.0, dt * 4.0))
	for name in AMB:
		amb_now[name] = lerpf(float(amb_now[name]), float(want[name]), minf(1.0, dt * 1.6))
		var p: AudioStreamPlayer = _amb[name]
		if p.stream == null:
			continue
		var loud: float = amb_now[name]
		p.volume_db = _db(loud)
		if loud > 0.002 and not muted and not p.playing:
			p.play(_rng.randf() * p.stream.get_length())
		elif (loud <= 0.002 or muted) and p.playing:
			p.stop()


func _play(name: String, loud: float, pitch := 1.0, spread := 0.06) -> void:
	counts[name] = int(counts.get(name, 0)) + 1
	var list: Array = sets.get(name, [])
	if list.is_empty() or muted:
		return
	var i := _rng.randi() % list.size()
	if list.size() > 1 and i == int(_last.get(name, -1)): # (not the same one twice running)
		i = (i + 1) % list.size()
	_last[name] = i
	var p: AudioStreamPlayer = _voice if name.begins_with("voice_") else _pool[_next]
	if not name.begins_with("voice_"):
		_next = (_next + 1) % _pool.size()
	p.stream = list[i]
	p.volume_db = linear_to_db(maxf(0.001, loud * volume))
	p.pitch_scale = pitch * _rng.randf_range(1.0 - spread, 1.0 + spread)
	p.play()


func _say(name: String, loud: float, chance := 1.0) -> void:
	if not (sets.get(name, []) as Array).is_empty() and _rng.randf() < chance:
		_play(name, loud, 1.0, 0.04)


## So far on foot since the last call, at that speed: a step is heard every stride.
func walked(metres: float, speed: float, sneaking: bool) -> void:
	_walked += metres
	var stride := clampf(0.48 + 0.2 * speed, 0.6, 2.1)
	if _walked >= stride:
		_walked = 0.0
		_foot = 1 - _foot
		_play("step", 0.16 if sneaking else clampf(0.3 + 0.07 * speed, 0.3, 0.85), 0.96 if _foot == 0 else 1.04)


func jump() -> void:
	_walked = 0.0
	_play("jump", 0.5)
	_say("voice_jump", 0.75, 0.9)


## Down again, at so many metres a second.
func land(fall: float) -> void:
	_walked = 0.0
	if fall > 10.5:
		_play("land_hard", 0.95)
		_say("voice_hard", 0.8)
	elif fall > 4.0:
		_play("land", clampf(0.35 + fall * 0.05, 0.4, 0.85))
		_say("voice_land", 0.5, 0.4)
	else:
		_play("step", 0.5)


func dash() -> void:
	_play("dash", 0.7)
	_say("voice_dash", 0.6, 0.6)


## Of a fight (fight.gd): punch, kick, block, parry, swing, dodge, fall – and the two warnings, high for white and low for red.
const FIGHT := {"punch": 0.7, "kick": 0.85, "block": 0.6, "parry": 0.7, "swing": 0.35, "dodge": 0.5, "fall": 0.85, "white": 0.75, "red": 0.95, "breath": 0.4}


func hit(what: String) -> void:
	var name := ("warn_" if what in ["white", "red"] else ("" if what == "breath" else "hit_")) + what
	_play(name, float(FIGHT[what]), 1.0, 0.0 if what in ["white", "red"] else 0.07)


## A guitar, soft, from where he sits.
func tune_from(node: Node3D) -> void:
	counts["guitar"] = int(counts.get("guitar", 0)) + 1
	var list: Array = sets.get("guitar", [])
	if list.is_empty() or muted:
		return
	var p := node.get_node_or_null("Tune") as AudioStreamPlayer3D
	if p == null:
		p = AudioStreamPlayer3D.new()
		p.name = "Tune"
		p.unit_size = 7.0
		p.max_distance = 40.0
		p.position.y = 1.0
		node.add_child(p)
	if _tune_fade:
		_tune_fade.kill()
	p.stream = list[_rng.randi() % list.size()]
	tune_level(node)
	p.play()

var _tune_fade: Tween


## …as loud as the keys - = 0 have it, also while he plays.
func tune_level(node: Node3D) -> void:
	var p := node.get_node_or_null("Tune") as AudioStreamPlayer3D
	if p:
		p.volume_db = -80.0 if muted else linear_to_db(maxf(0.001, volume)) - 2.0


func tune_stop(node: Node3D) -> void:
	var p := node.get_node_or_null("Tune") as AudioStreamPlayer3D
	if p and p.playing:
		_tune_fade = p.create_tween() # (it goes with him, when the street is built anew)
		_tune_fade.tween_property(p, "volume_db", -50.0, 1.2)
		_tune_fade.tween_callback(p.stop)


## Someone calls from where that thing is: a whistle, heard from its side and fainter from far off.
func call_from(node: Node3D) -> void:
	counts["call"] = int(counts.get("call", 0)) + 1
	var list: Array = sets.get("call", [])
	if list.is_empty() or muted:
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
	p.stream = list[_rng.randi() % list.size()]
	p.volume_db = linear_to_db(maxf(0.001, volume)) + 4.0
	p.pitch_scale = _rng.randf_range(0.96, 1.05)
	p.play()
