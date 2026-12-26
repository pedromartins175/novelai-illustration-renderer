class_name Sound extends Node
## The sounds: free recordings (CC0), the same as the 3D game's. No music.

var _files := {}                # name -> its takes
var _last := {}
var _free: Array = []
var _beds := {}
var volume := 0.8


func _ready() -> void:
	for f in ["step_asphalt", "step_pave", "step_roof", "step_metal", "step_wood", "step_tile", "step_soft", "cloth", "coin", "dish", "door_slide", "put", "register", "sit", "step_kawara", "jump", "land", "land_hard", "grab", "climb", "door", "paper", "hit_block", "hit_dodge", "hit_fall", "hit_kick", "hit_ko", "hit_parry", "hit_punch", "hit_swing", "hit_swing_big", "man_effort", "man_hurt", "man_out"]:
		_files[f] = []
		for i in range(1, 9):
			var p := "res://sfx/%s%d.ogg" % [f, i]
			if ResourceLoader.exists(p):
				_files[f].append(load(p))
	for one in ["bath", "door_auto", "fridge_open", "game_start", "machine_on", "pour"]:
		_files[one] = [load("res://sfx/%s.ogg" % one)]
	for one in {"warn_white": "warn_white.ogg", "warn_red": "warn_red.ogg", "bell": "shop_bell.ogg"}:
		_files[one] = [load("res://sfx/" + {"warn_white": "warn_white.ogg", "warn_red": "warn_red.ogg", "bell": "shop_bell.ogg"}[one])]
	_files["call"] = [load("res://sfx/call.wav")]
	for i in 16:
		var a := AudioStreamPlayer.new()
		add_child(a)
		_free.append(a)
	for b in ["amb_city_day", "amb_city_night", "amb_wind", "room_quiet", "room_shop", "room_ramen", "room_bath", "room_people", "src_washer", "src_arcade"]:
		var a := AudioStreamPlayer.new()
		var s: AudioStreamOggVorbis = load("res://sfx/%s.ogg" % (b if b != "src_arcade" else "src_arcade1"))
		s.loop = true
		a.stream = s
		a.volume_db = -80.0
		add_child(a)
		a.play()
		_beds[b] = a
	set_volume(volume)


func set_volume(v: float) -> void:
	volume = v
	AudioServer.set_bus_volume_db(0, linear_to_db(maxf(0.0001, v)))
	AudioServer.set_bus_mute(0, v < 0.01)


func play(n: String, db := -10.0) -> void:
	var takes: Array = _files.get(n, [])
	if takes.is_empty():
		return
	var i := randi() % takes.size()
	if i == _last.get(n, -1): # (never the same take twice running)
		i = (i + 1) % takes.size()
	_last[n] = i
	var a: AudioStreamPlayer = _free.pop_front()
	_free.append(a)
	a.stream = takes[i]
	a.volume_db = db + randf_range(-1.5, 1.0)
	a.pitch_scale = randf_range(0.95, 1.05)
	a.play()


func mood(night: float, high: float, dt: float, room := "") -> void:
	var out := 0.12 if room != "" else 1.0
	for q in [["amb_city_day", out * (1.0 - night) * (1.0 - high * 0.4), -16.0], ["amb_city_night", out * night * (1.0 - high * 0.4), -16.0], ["amb_wind", high, -20.0], ["room_quiet", 1.0 if room == "room_quiet" else 0.0, -18.0], ["room_shop", 1.0 if room == "room_shop" else 0.0, -20.0], ["room_ramen", 1.0 if room == "room_ramen" else 0.0, -19.0],
			["room_bath", 1.0 if room == "room_bath" else 0.0, -20.0], ["room_people", 1.0 if room == "room_people" else 0.0, -24.0], ["src_washer", 1.0 if room == "src_washer" else 0.0, -24.0], ["src_arcade", 1.0 if room == "src_arcade" else 0.0, -24.0]]:
		var to: float = linear_to_db(maxf(0.0001, q[1])) + q[2]
		_beds[q[0]].volume_db = lerpf(maxf(_beds[q[0]].volume_db, -60.0), maxf(to, -60.0), 1.0 - exp(-dt * 3.0))
