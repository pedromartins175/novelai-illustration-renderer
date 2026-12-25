extends Node3D
## The game window. It shows the town the map sends, walks you in it and tells the map where you are and what you
## pressed (E, a click on a person). Everything of the game itself – the story, the people, fights, quests – stays in
## the browser: this is the eye and the legs.

const StoryText := preload("res://story_text.gd")
const K := 1.5
const KZ := 1.25
const WALK := 5.0         # how you move by default: an easy run (the speed a running animation is usually made for)
const RUN := 8.0          # Shift: a sprint
const STROLL := 1.5       # Alt switches to walking pace and back
const SNEAK := 1.5
const TURN := 8.5         # how fast the way you go can turn (radians a second) – slower when sprinting or in the air
const DASH := 27.0        # a dash: this fast for DASH_TIME, then not again for DASH_WAIT
const DASH_TIME := 0.2
const DASH_WAIT := 1.0
const DASH_CARRY := 11.0  # what is left of a dash when it is over (m/s): it runs out over a few steps, and not at all in the air
const CARRY_FROM := 8.5   # (faster than any running: momentum)
const CARRY_DROP := 26.0  # how fast momentum runs out on the ground (m/s²)
const KICK_V := 10.5      # a step up a wall: the jump that takes you 2.5 m up instead of 1.3
const WR_TIME := 1.0      # a wall run lasts so long at most
const JUMP_V := 7.6         # a jump: this fast upward at the start (about 1.3 m high) …
const GRAVITY := 22.0       # … pulled down by this; falling is a little faster than rising
const JUMP_CUT := 0.6       # let go of the key early: a short hop
const COYOTE := 0.11        # you can still jump this long after walking off an edge
const JUMP_BUFFER := 0.13   # a press this long before landing still counts
const MOODS := {
	"night": {"top": Color("03040a"), "hor": Color("0a0f1e"), "amb": Color("2a3554"), "amb_e": 0.85, "sun": Color("8fa3d8"), "sun_e": 0.14, "fog": Color("070a14"), "dens": 0.011, "glow": 1.0, "expo": 1.05},
	"dusk": {"top": Color("1c1730"), "hor": Color("c46a3a"), "amb": Color("7a5a6a"), "amb_e": 0.55, "sun": Color("ff9a5a"), "sun_e": 0.7, "fog": Color("3a2638"), "dens": 0.006, "glow": 0.8, "expo": 1.0},
	"dawn": {"top": Color("3a4a70"), "hor": Color("e8a988"), "amb": Color("8a8aa0"), "amb_e": 0.6, "sun": Color("ffc9a0"), "sun_e": 0.8, "fog": Color("8a8296"), "dens": 0.006, "glow": 0.5, "expo": 1.0},
	"day": {"top": Color("2f6fb5"), "hor": Color("a9cdea"), "amb": Color("dfe8f5"), "amb_e": 0.55, "sun": Color("fff3dc"), "sun_e": 1.0, "fog": Color("b9d3e8"), "dens": 0.0025, "glow": 0.12, "expo": 0.95},
}

const RELEASES := "https://api.github.com/repos/pedromartins175/novelai-illustration-renderer/releases?per_page=20"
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
var strolling := false
var sound_cfg := {"volume": 0.8, "muted": false}
var sound: Sound
var go_dir := Vector3.ZERO         # the way you are going now (it turns toward where you steer, it does not jump there)
var go_speed := 0.0
var bank := 0.0
var seen_turn := 0.0               # (tests: the fastest turn and the slowest pace since the last look)
var seen_slow := 99.0
var force_run := false            # (for trying it out: --fast)
var sneaking := false             # C: crouched and slow (it changes nothing else yet)
var vy := 0.0                     # jumping and falling
var on_ground := true
var jumped := false
var jump_buf := 0.0
var coyote := 0.0
var land_t := 0.0
var jump_hold := false             # (tests: as if the key were held)
var dash_left := 0.0
var dash_wait := 0.0
var dash_dir := Vector3.ZERO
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
# the game's own street (the default): the town is the game's, the story and the talk are NovelAI's
var native := true
var hero_name := ""
var near_kind := ""            # what E would do: "npc" or "door"
var near_id := ""
var near_spot := {}
var near_act := {}             # …of the shift that is on: what E would do for an order (orders.gd)
var zone := "street"           # where you are: the street, a room (by its place's id) or the roof
var zones := {}
var spots: Array = []          # what E can do, and where
var seats: Array = []          # the chairs, stools and benches you can sit on
var near_seat := {}
var seated := {}               # the seat you are sitting on, if any
# parkour: hanging from an edge, pulling up over it, going over something low
var pk := ""                   # "", "hang", "climb" or "vault"
var pk_t := 0.0
var pk_dur := 0.6
var pk_from := Vector3.ZERO
var pk_to := Vector3.ZERO
var pk_top := 0.0
var pk_n := Vector3.ZERO       # the way the wall faces (toward you)
var pk_edge := Vector3.ZERO
var pk_speed := 0.0
var pk_cool := 0.0             # a moment after letting go in which you do not grab again
var pk_drop := false
var pk_up := false
var pk_start := 0.0            # where in the pull-up a climb begins (a low edge: partway through)
var cam_extra := 0.0
# falls: from how high, and what the landing does (a heavy landing stops you a moment; a bad one lays you out)
var fall_top := 0.0
var heavy_t := 0.0
var down_t := 0.0
var roll_t := -1.0
var roll_buf := 0.0            # C in the air: roll out of the landing
var roll_held := false
# a slide (C at a run): low along the ground, under what is in the way
var slide_t := -1.0
var slide_dir := Vector3.ZERO
var slide_v := 0.0
const SLIDE_TIME := 0.75
var hero_shape: CollisionShape3D
var body_h := 1.7
var pk_side := 0.0             # (for tests: along the edge, -1 left / 1 right of her)
# along a wall (jump beside it and hold Space), and up it (Space running at it)
var wr_t := 0.0
var wr_dir := Vector3.ZERO
var wr_n := Vector3.ZERO
var wr_side := 0.0
var wr_speed := 0.0
var wr_cool := 0.0
var kick_air := false          # in the air after a step up a wall: the hands catch an edge on the way up as well
var last_land := ""            # what the last landing was like ("", "heavy", "roll", "bad"): for tests
# the roofs: which one you stand on, and which you have been up on before (told to the story the first time only)
var roof_now := ""
var roofs_seen := {}
const GAP := 5.0                 # so many seconds after the story has finished writing the next thing may be sent
var gap := GAP
var free_at := -100.0            # when it was last busy with something of ours
var order_at := -100.0           # when she last did something for a customer
var roof_check := 0.0
const FALL_HEAVY := 3.0
const FALL_BAD := 7.0
const DOWN_RISE := 1.6          # getting up after a bad fall takes so long (after 1.3 s lying)
var roam: Roam
var folk := {}                 # the people of the town, by id
var rescues: Rescues            # someone up on a roof who needs help (rescue.gd)
var courses: Courses            # runs against the clock (course.gd)
var day: DayCycle               # the game's own clock: day, part of the day, weather (day.gd)
var work: Work                  # the job and the money (work.gd)
var known: Known                # who she knows, and what has passed between them (known.gd)
var fight: Fights               # fists and feet: a man who threatens another up there, and the dummy (fight.gd)
var traits: Traits              # what she is known for (traits.gd)
var favours: Favours            # what close friends do for her (favours.gd)
var dates: Dates                # going out, gifts, being together (dates.gd)
var bonds: Bonds                # how far they trust her and what they feel, and the asking about it (bonds.gd)
var street: Street
var rooms: Interiors
var mood_now := {"time": "night", "sky": "rain"}
var saves: Saves
var menu: GameMenu
var came_from := {}
# the people as VRM models (made in VRoid Studio), read from a folder on this computer while the game runs
var use_vrm := false               # the people of the street use the models of the folder
var use_hero := true               # you use your model of the folder (Hero / Protagonist / your name, .glb or .vrm)
var models_dir := ""
var model_queue: Array = []    # [who ("hero" or a person's id), file]
var model_next := 0.0
var model_count := 0
var npc_files := {}               # models for the people of the town who have none of their own: name → file (models folder, npc/)
# who wears what, where the files have these names (anyone else: one of them, always the same one)
const NPC_MODEL := {"goro": "cook", "benji": "cook", "kazu": "cook", "daigo": "police", "aya": "shrine", "saeko": "suit", "ines": "suit",
	"mariko": "khaki", "hugo": "khaki", "daichi": "notie", "leo": "notie", "mika": "notie", "fumiko": "notie", "rin": "notie",
	"juno": "casual", "noel": "casual", "tomas": "floral"}
const NPC_ANY := ["casual", "floral", "notie", "khaki", "suit"] # (strangers: customers, the men on the roofs)
var flash_text := ""
var flash_until := 0.0
var start_view := [0.0, 0.3, 9.0]
var story := {"shown": -1, "tail": "", "waiting": false, "ready": false, "since": 0.0} # (tail: the end of the story as the window knows it)
var story_panel: PanelContainer
var pic_tex: ImageTexture        # 🖼 the picture NovelAI drew for the scene (it comes from the browser)
var pic_mode := 1                # 1: with the story / in the corner · 2: big · 0: hidden
var pic_in_story: TextureRect
var pic_corner: PanelContainer
var pic_big: ColorRect
var pic_note: Label
var pic_state := ""

var story_log: RichTextLabel
var story_input: LineEdit
var told_in := {"zone": "street", "sid": ""} # where she was when the story last heard of her
var story_wait: Label
var story_more: Button
var last: Dictionary = {}


func _ready() -> void:
	_setup_world()
	_setup_hud()
	_setup_version()
	Bridge.got.connect(_on_got)
	var args := {}
	for a in OS.get_cmdline_user_args():
		var kv := a.trim_prefix("--").split("=", true, 1)
		args[kv[0]] = kv[1] if kv.size() > 1 else "1"
	force_night = args.has("night")
	test_mode = args.has("test")
	if test_mode:
		gap = 0.0 # (a test that is about it sets it: {gap: 5})
	native = not args.has("map-town") and not args.has("world")
	Bridge.mode = "native" if native else "map"
	if native:
		force_night = false
		models_dir = str(args.get("models", ""))
		use_vrm = args.has("vrm")
		var cfg := ConfigFile.new()
		if cfg.load("user://lantern_street.cfg") == OK:
			if models_dir == "":
				models_dir = str(cfg.get_value("models", "dir", ""))
			use_vrm = use_vrm or bool(cfg.get_value("models", "vrm", false))
			use_hero = bool(cfg.get_value("models", "hero", true))
			sound_cfg = {"volume": float(cfg.get_value("sound", "volume", 0.8)), "muted": bool(cfg.get_value("sound", "muted", false))}
		if args.has("nohero"):
			use_hero = false
		if models_dir == "" or not DirAccess.dir_exists_absolute(models_dir):
			var beside := OS.get_executable_path().get_base_dir().path_join("models")
			models_dir = beside if DirAccess.dir_exists_absolute(beside) else ""
		Assets.open([str(args.get("pack", "")), models_dir, OS.get_executable_path().get_base_dir(), OS.get_executable_path().get_base_dir().path_join("models")])
		Assets.props_dir = models_dir
		if models_dir != "" and DirAccess.dir_exists_absolute(models_dir.path_join("npc")) and not cfg.get_value("models", "npc_seen", false):
			use_vrm = true # (models for the people of the town have come: they are used, until V says otherwise)
			cfg.set_value("models", "npc_seen", true)
			cfg.set_value("models", "vrm", true)
			cfg.save("user://lantern_street.cfg")
		sound = Sound.new()
		sound.g = self
		add_child(sound)
		sound.volume = float(sound_cfg.volume)
		sound.muted = bool(sound_cfg.muted) or args.has("quiet")
		sound.setup([models_dir.path_join("sounds") if models_dir != "" else "", OS.get_executable_path().get_base_dir().path_join("sounds"), str(args.get("sounds", ""))])
		saves = Saves.new()
		add_child(saves)
		saves.setup(self)
		menu = GameMenu.new()
		add_child(menu)
		menu.setup(self)
		rescues = Rescues.new()
		add_child(rescues)
		rescues.setup(self, hud.root)
		rescues.load_book()
		courses = Courses.new()
		add_child(courses)
		courses.setup(self, hud.root)
		day = DayCycle.new()
		add_child(day)
		day.setup(self, hud.root)
		work = Work.new()
		add_child(work)
		work.setup(self)
		bonds = Bonds.new()
		add_child(bonds)
		bonds.setup(self)
		known = Known.new()
		add_child(known)
		known.setup(self, hud.root)
		fight = Fights.new()
		add_child(fight)
		fight.setup(self, hud.root)
		traits = Traits.new()
		add_child(traits)
		traits.setup(self)
		favours = Favours.new()
		add_child(favours)
		favours.setup(self)
		dates = Dates.new()
		add_child(dates)
		dates.setup(self)
		roam = Roam.new()
		add_child(roam)
		roam.setup(self)
		_start_native()
		if args.has("bonds"): # (for trying it out: --bonds=demo – people she has known for a while; --list[=hugo] the list of them open)
			bonds.demo()
		if args.has("traits"): # (…--traits=start|middle|full with --list=@me; --slip a fortune drawn)
			traits.demo(str(args.traits))
		if args.has("slip"):
			get_tree().create_timer(0.7).timeout.connect(func(): dates.board.slip("an open door"))
		if args.has("date"): # (for trying it out, with --bonds=demo: menu · give · invite · shop · note[,1] · ask · plan · on,who,ramen.order+st.swing[,sit])
			get_tree().create_timer(0.4).timeout.connect(func(): dates.demo(str(args.date)))
		if args.has("keys"): # (for pictures: all the keys)
			_help(true)
		if args.has("list"):
			get_tree().create_timer(0.6).timeout.connect(func():
				known.toggle()
				if known.book.has(str(args.list)) or str(args.list) == "@me": known.view.pick(str(args.list)))
		if args.has("job"): # (for trying it out: --job=mart[,n] – that job, the shift on, the first n steps done by themselves; --orders=fold,stain the kinds of order, --rush=4 machines and arrivals so much faster)
			var jb: PackedStringArray = str(args.job).split(",")
			work.orders.rush = float(args.get("rush", "1"))
			work.orders.want = Array(str(args.get("orders", "")).split(",", false))
			get_tree().create_timer(0.5).timeout.connect(func():
				work._begin(jb[0])
				work.orders.auto = int(jb[1]) if jb.size() > 1 else 0)
		if args.has("shot") and not args.has("gone"): # (a picture as it looks with NovelAI there)
			Bridge.ever = true
			Bridge.last_at = 1e12
			story.ready = true
		if args.has("learn"): # (--learn=bar[,half]: the card after a shift there)
			get_tree().create_timer(0.5).timeout.connect(func():
				var le: PackedStringArray = str(args.learn).split(",")
				traits.worked(Work.JOBS[le[0]].gives, Work.LEARN if le.size() < 2 else Work.LEARN_PART, work.place_name(le[0])))
		if args.has("phase"): # (for trying it out: --phase=night[,seconds into it])
			var ph: PackedStringArray = str(args.phase).split(",")
			day.phase = ph[0] if DayCycle.LONG.has(ph[0]) else "morning"
			day.t = float(ph[1]) if ph.size() > 1 else 0.0
			day.frozen = args.has("still")
			day._show()
		if args.has("course"): # (for trying it out: --course=0 … 2 – at its line, the run on)
			get_tree().create_timer(0.3).timeout.connect(func(): courses.begin(int(args.course)))
		if args.has("rescue"): # (for trying it out: --rescue=kind,place – someone in trouble there, at once)
			var rr: PackedStringArray = str(args.rescue).split(",")
			get_tree().create_timer(0.4).timeout.connect(func():
				rescues.spawn(rr[0], rr[1] if rr.size() > 1 else "", true)
				if args.has("beside") and not rescues.cur.is_empty(): # (…and you next to him, or with =thing next to what he lost)
					var bp: Vector3 = rescues.cur.thing.pos if str(args.beside) == "thing" and rescues.cur.has("thing") else rescues.cur.pos
					hero.position = bp + Vector3(0.0, 0.05, float(args.beside) if float(args.beside) > 1.0 else 2.4)
					heading = PI)
		if args.has("fight"): # (for trying it out: --fight=start|white|red|edge|win|lose…[,roof] or train[,lesson]: see Fights.demo)
			get_tree().create_timer(0.4).timeout.connect(func(): fight.demo(str(args.fight)))
		if args.has("pic") and FileAccess.file_exists(str(args.pic)): # (for trying it out: a picture from a file)
			_on_picture({"image": {"id": "file", "jpg": Marshalls.raw_to_base64(FileAccess.get_file_as_bytes(str(args.pic)))}, "pic": {"drawing": args.has("drawing")}})
			pic_mode = int(args.get("picmode", "1"))
			_pic_show()
		if args.has("jump"): # (for trying it out: jump after so many seconds, key held)
			jump_hold = true
			get_tree().create_timer(float(args.jump)).timeout.connect(func(): jump_buf = JUMP_BUFFER)
		if args.has("slide"): # (for trying it out: C at a run after so many seconds)
			get_tree().create_timer(float(args.slide)).timeout.connect(func(): _slide_begin())
		if args.has("side"):
			pk_side = float(args.side)
		if args.has("up"): # (for trying it out: W on an edge after so many seconds)
			get_tree().create_timer(float(args.up)).timeout.connect(func(): pk_up = true)
		if args.has("then"): # (for trying it out: --then=x,z,seconds – a second place to walk to, after a while)
			var th: PackedStringArray = str(args.then).split(",")
			get_tree().create_timer(float(th[2])).timeout.connect(func(): walk_to = Vector3(float(th[0]), 0, float(th[1])))
		force_run = args.has("fast")
		sneaking = args.has("sneak")
		if args.has("sit"): # (for trying it out: sit down on the seat next to you after a moment)
			get_tree().create_timer(float(args.sit)).timeout.connect(func():
				_near()
				if near_kind == "seat": _act())
		if args.has("mood"):
			var mm0: PackedStringArray = str(args.mood).split(",")
			day.frozen = true # (a hand-set hour: the clock stands still)
			force_night = false
			mood_key = ""
			_apply_mood({"mood": {"time": mm0[0], "sky": mm0[1] if mm0.size() > 1 else "clear"}})
		if args.has("zone") and zones.has(args.zone):
			_enter(str(args.zone))
		if args.has("pos"): # (in a room: counted from its north-west corner)
			var pp0: PackedStringArray = str(args.pos).split(",")
			var o0: Vector3 = (rooms.rooms[zone] as Node3D).position if rooms.rooms.has(zone) else Vector3.ZERO
			hero.position = Vector3(o0.x + float(pp0[0]), 0, o0.z + float(pp0[1]))
			hero.position.y = Street.height(hero.position.x, hero.position.z) if zone == "street" else float(zones[zone].y)
		if args.has("high"): # (for trying it out: start so many metres up in the air)
			hero.position.y += float(args.high)
			fall_top = hero.position.y
			on_ground = false
		roll_held = args.has("roll")
		if args.has("walkto"): # (for pictures: walk there while the picture waits)
			var ww: PackedStringArray = str(args.walkto).split(",")
			walk_to = Vector3(float(ww[0]), 0, float(ww[1]))
		if args.has("look"):
			var ll0: PackedStringArray = str(args.look).split(",")
			yaw = float(ll0[0]); pitch = float(ll0[1]); dist = float(ll0[2])
		if args.has("panel"):
			_story_add("[i]Rain drums on the awnings of Lantern Street. Somewhere a shutter rattles down for the night.[/i]")
			_story_open()
	if args.has("world"): # (for tests: a saved message from the map instead of the browser)
		var d: Variant = JSON.parse_string(FileAccess.get_file_as_string(args.world))
		if typeof(d) == TYPE_DICTIONARY:
			if args.has("mood"):
				var mm: PackedStringArray = str(args.mood).split(",")
				d["mood"] = {"time": mm[0], "sky": mm[1] if mm.size() > 1 else "clear"}
			_on_got(d)
			Bridge.last_at = 1e12
			Bridge.ever = true
			if args.has("gone"): # (…or no page: --gone=never, --gone=1 "it was here")
				Bridge.last_at = -100.0
				Bridge.ever = str(args.gone) != "never"
			if args.has("pos"):
				var pp: PackedStringArray = str(args.pos).split(",")
				hero.position = Vector3(float(pp[0]) * K, 0, float(pp[1]) * KZ)
			if args.has("look"):
				var ll: PackedStringArray = str(args.look).split(",")
				yaw = float(ll[0]); pitch = float(ll[1]); dist = float(ll[2])
	if native:
		start_view = [yaw, pitch, dist]
		if args.has("menu"): # (for pictures: --menu=title|pause|save|load|new|sound)
			get_tree().create_timer(1.2).timeout.connect(func(): menu.demo(str(args.menu)))
		elif not test_mode and not args.has("shot") and args.keys().all(func(a): return a in ["models", "vrm", "nohero", "quiet", "native", "pack", "sounds"]):
			menu.open_title()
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
	env.adjustment_enabled = true # (a little more colour and bite)
	env.adjustment_contrast = 1.06
	env.adjustment_saturation = 1.12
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
	hero_shape = shape
	hero.collision_layer = 4
	hero.floor_max_angle = deg_to_rad(50.0) # (the roofs of the old houses are steep)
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


## Which version this is, small in a corner; when a newer one has come out it says so, and a click opens its page.
func _setup_version() -> void:
	var v := str(ProjectSettings.get_setting("application/config/version", ""))
	get_window().title = "Lantern Street %s" % v if native else "Living Map 3D %s" % v
	var b := Button.new()
	b.text = "v" + v
	b.focus_mode = Control.FOCUS_NONE
	b.add_theme_font_size_override("font_size", 15)
	for st in ["normal", "hover", "pressed"]:
		b.add_theme_stylebox_override(st, _panel(Color(0.05, 0.07, 0.11, 0.6 if st == "normal" else 0.9)))
	b.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	b.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	b.grow_vertical = Control.GROW_DIRECTION_BEGIN
	b.position -= Vector2(10, 46)
	b.mouse_filter = Control.MOUSE_FILTER_IGNORE
	(hud.root as Control).add_child(b)
	hud["version"] = b
	var web := HTTPRequest.new()
	web.timeout = 12.0
	add_child(web)
	web.request_completed.connect(func(res: int, code: int, _h: PackedStringArray, body: PackedByteArray) -> void:
		web.queue_free()
		if res == HTTPRequest.RESULT_SUCCESS and code == 200:
			_newer(v, JSON.parse_string(body.get_string_from_utf8())))
	if web.request(RELEASES, ["Accept: application/vnd.github+json", "User-Agent: LivingMap3D"]) != OK:
		web.queue_free()


## (the list of what was published; the game's own are called godot-v…)
func _newer(v: String, list: Variant) -> void:
	var best := v
	var page := ""
	if typeof(list) != TYPE_ARRAY:
		return
	for q in list:
		if typeof(q) != TYPE_DICTIONARY or q.get("draft", false) or not str(q.get("tag_name", "")).begins_with("godot-v"):
			continue
		var t := str(q.tag_name).trim_prefix("godot-v")
		if _after(t, best):
			best = t
			page = str(q.get("html_url", ""))
	if not page.begins_with("https://github.com/pedromartins175/"):
		return
	var b := hud.version as Button
	b.text = "v%s  ·  ⬇ version %s is out – click to get it" % [v, best]
	b.add_theme_color_override("font_color", Color("ffe08a"))
	b.mouse_filter = Control.MOUSE_FILTER_STOP
	b.pressed.connect(func() -> void: OS.shell_open(page))


static func _after(a: String, b: String) -> bool:
	var x := a.split(".")
	var y := b.split(".")
	for i in maxi(x.size(), y.size()):
		var p := int(x[i]) if i < x.size() else 0
		var q := int(y[i]) if i < y.size() else 0
		if p != q:
			return p > q
	return false


func _setup_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(root)
	hud["root"] = root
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
	hud["course"] = mk.call(20, Color(0.05, 0.07, 0.11, 0.86), Control.PRESET_CENTER_TOP, Control.GROW_DIRECTION_END)
	(hud.course as Label).position.y += 74
	(hud.course as Label).autowrap_mode = TextServer.AUTOWRAP_OFF
	(hud.hint as Label).custom_minimum_size = Vector2(900, 0)
	hud["status"] = mk.call(26, Color(0.05, 0.07, 0.11, 0.9), Control.PRESET_CENTER, Control.GROW_DIRECTION_BOTH)
	(hud.status as Label).custom_minimum_size = Vector2(820, 0)
	hud["help"] = mk.call(14, Color(0.05, 0.07, 0.11, 0.6), Control.PRESET_BOTTOM_LEFT, Control.GROW_DIRECTION_BEGIN)
	(hud.help as Label).grow_horizontal = Control.GROW_DIRECTION_END
	(hud.help as Label).position += Vector2(12, -12)
	(hud.help as Label).autowrap_mode = TextServer.AUTOWRAP_OFF
	(hud.help as Label).text = "W A S D walk · Shift run · Space dash · C sneak / slide · drag to look · wheel zoom · E use · click a person, a door or the ground · N night look · F11 full screen"
	(hud.help as Label).visible = true
	# 📖 the story, as NovelAI writes it, and a line to answer in
	story_panel = PanelContainer.new()
	story_panel.add_theme_stylebox_override("panel", _panel(Color(0.04, 0.05, 0.09, 0.9)))
	story_panel.set_anchors_preset(Control.PRESET_RIGHT_WIDE)
	story_panel.offset_left = -560
	story_panel.offset_right = -14
	story_panel.offset_top = 14
	story_panel.offset_bottom = -14
	story_panel.visible = false
	root.add_child(story_panel)
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 8)
	story_panel.add_child(box)
	var head := HBoxContainer.new()
	box.add_child(head)
	var title := Label.new()
	title.text = "Story"
	title.add_theme_font_size_override("font_size", 20)
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_child(title)
	var close := Button.new()
	close.text = "✕"
	close.focus_mode = Control.FOCUS_NONE
	close.pressed.connect(func(): story_panel.visible = false)
	head.add_child(close)
	pic_in_story = _pic_rect(300.0)
	pic_in_story.visible = false
	box.add_child(pic_in_story)
	pic_note = Label.new()
	pic_note.add_theme_color_override("font_color", Color("9fd0ff"))
	pic_note.add_theme_font_size_override("font_size", 14)
	pic_note.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	pic_note.visible = false
	box.add_child(pic_note)
	# (the same picture, small in the corner while the story is closed, and big over everything)
	pic_corner = PanelContainer.new()
	pic_corner.add_theme_stylebox_override("panel", _panel(Color(0.04, 0.05, 0.09, 0.9)))
	pic_corner.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	pic_corner.offset_left = -354
	pic_corner.offset_right = -14
	pic_corner.offset_top = 14
	pic_corner.visible = false
	pic_corner.add_child(_pic_rect(190.0))
	root.add_child(pic_corner)
	pic_big = ColorRect.new()
	pic_big.color = Color(0, 0, 0, 0.82)
	pic_big.set_anchors_preset(Control.PRESET_FULL_RECT)
	pic_big.visible = false
	var big := _pic_rect(0.0)
	big.set_anchors_preset(Control.PRESET_FULL_RECT)
	big.offset_left = 30
	big.offset_top = 30
	big.offset_right = -30
	big.offset_bottom = -30
	pic_big.add_child(big)
	pic_big.gui_input.connect(func(ev: InputEvent):
		if ev is InputEventMouseButton and ev.pressed:
			_pic_cycle(1))
	root.add_child(pic_big)
	story_log = RichTextLabel.new()
	story_log.bbcode_enabled = true
	story_log.scroll_following = true
	story_log.selection_enabled = true
	story_log.size_flags_vertical = Control.SIZE_EXPAND_FILL
	story_log.add_theme_font_size_override("normal_font_size", 18)
	story_log.add_theme_font_size_override("italics_font_size", 18)
	story_log.add_theme_constant_override("line_separation", 5)
	box.add_child(story_log)
	story_wait = Label.new()
	story_wait.text = "✍️ The story is being written…"
	story_wait.add_theme_color_override("font_color", Color("ffe08a"))
	story_wait.visible = false
	box.add_child(story_wait)
	story_more = Button.new()
	story_more.text = "▶ Let the story go on"
	story_more.focus_mode = Control.FOCUS_NONE
	story_more.visible = false
	story_more.pressed.connect(_go_on)
	box.add_child(story_more)
	var row := HBoxContainer.new()
	box.add_child(row)
	story_input = LineEdit.new()
	story_input.placeholder_text = "What do you do or say? (Enter: do)"
	story_input.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	story_input.add_theme_font_size_override("font_size", 17)
	story_input.text_submitted.connect(func(t: String): _send_typed("do"))
	row.add_child(story_input)
	for kind in ["do", "say"]:
		var b := Button.new()
		b.text = "▶ Do" if kind == "do" else "▶ Say"
		b.focus_mode = Control.FOCUS_NONE
		b.pressed.connect(_send_typed.bind(kind))
		row.add_child(b)
	if native:
		_help(false)


const KEYS := "W A S D run  ·  Space jump  ·  E talk / go in  ·  F more with someone  ·  T write  ·  K people  ·  H all keys  ·  Esc menu"
const ALL_KEYS := "In a fight:  left click  punch, hold it  kick  ·  right button  guard  ·  Space + W A S D  dodge  ·  Shift + Space  jump\nW A S D  run  ·  Shift  sprint  ·  Alt  walk  ·  Space  jump / over / up  ·  Q  dash  ·  C  sneak / slide\nDrag  look  ·  Wheel  zoom  ·  E  talk / go in  ·  F  more with someone  ·  T  write  ·  Tab  story  ·  K  people\nG  let time pass (sitting)  ·  N  weather  ·  R  calls for help  ·  P  picture  ·  -  =  0  sound\nM  models folder  ·  V  models  ·  F11  full screen  ·  H  fewer keys"


## The line of keys at the bottom: those one needs, or (H) all of them.
func _help(all: bool) -> void:
	var l := hud.help as Label
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	l.text = ALL_KEYS if all else KEYS
	l.reset_size()
	l.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT, Control.PRESET_MODE_MINSIZE)
	l.position += Vector2(12, -12)


func _send_typed(kind: String) -> void:
	var t := story_input.text.strip_edges()
	if t == "":
		return
	if bonds and native and bonds.holding(): # (a second or so: her line stays where it is)
		_flash("A moment – the last thing you did goes to the story first. Then Enter again.", 3.0)
		return
	if too_soon("then Enter again"): # (her line stays)
		return
	story_input.text = ""
	story_input.release_focus()
	if native and near_kind == "npc" and folk.has(near_id) and Bridge.is_linked(): # (said to the one who stands there)
		if not bonds.begin(near_id, true) and not bonds.cur.is_empty():
			known.talked(near_id)
	if native and kind == "do" and came() != "" and zones.get(zone, {}).get("kind", "out") == "in": # (a line of her own goes as it is: the place with it, once)
		var here := str(zones[zone].get("name", ""))
		if here != "" and not here.to_lower() in t.to_lower():
			t = "%s (in %s)" % [t.trim_suffix("."), here]
	_turn(kind, t)


## What is next to you on the game's own street: a person first, then a door.
## What is next to you: a person or a thing to do (a door, a bench, a counter…). The nearer for its reach wins.
func _near() -> void:
	near_kind = ""
	near_id = ""
	near_spot = {}
	near_act = work.near() if work and seated.is_empty() else {}
	if not near_act.is_empty() and not near_act.has("no"): # (what the shift is about comes before everyone and everything)
		near_kind = "npc" if near_act.do in ["seat", "talk", "give"] else "spot"
		near_id = str(near_act.c.id) if near_kind == "npc" else "work.task"
		near_seat = {}
		return
	var night: bool = mood_now.time in ["night", "dusk"]
	var best := 1.0
	for id in people:
		var f: Dictionary = folk.get(id, {})
		if fight and fight.owns(str(id)):
			continue
		if f.get("zone", "street") != zone or (f.get("night", false) and not night):
			continue
		var away: float = ((people[id].node as Node3D).position - hero.position).length()
		var dd: float = away / 3.4 + (0.5 if id == Dates.ID and dates.with_her() else 0.0) # (he who walks along comes after what there is to do; (someone next to you comes before the thing they stand at)
		if away < 2.7 and dd < best:
			best = dd
			near_kind = "npc"
			near_id = str(id)
	for sp in spots:
		if sp.zone != zone or (sp.get("night", false) and not night):
			continue
		if work and work.not_now(str(sp.zone)) and str(sp.kind) != "exit":
			continue
		if str(sp.kind) == "job" and (work == null or work.desk_label(str(sp.place)) == ""):
			continue
		var d2: float = ((sp.pos as Vector3) - hero.position).length() / float(sp.get("r", 1.8))
		if d2 < best:
			best = d2
			near_kind = "spot"
			near_id = str(sp.id)
			near_spot = sp
	near_seat = {}
	if not seated.is_empty(): # (sitting: E gets you up again)
		near_kind = "seat"
		near_seat = seated
		return
	for st in seats:
		if st.zone != zone or (work and work.not_now(str(st.zone))):
			continue
		var d3: float = Vector2(st.pos.x - hero.position.x, st.pos.z - hero.position.z).length() / 0.95
		# (right at a seat, sitting down comes before whatever else the place offers – but not before a person)
		if (d3 < best or (d3 < 0.6 and near_kind == "spot")) and on_ground:
			best = d3
			near_kind = "seat"
			near_id = ""
			near_seat = st


func _start_native() -> void:
	level = "town"
	have_town = true
	map_open = true
	var avoid: Array = []
	town.build(City.world(hero_name), avoid)
	street = Street.new()
	town.add_child(street)
	street.build(town)
	rooms = Interiors.new()
	town.add_child(rooms)
	rooms.build(town, hero_name)
	zones = {"street": {"kind": "out", "y": 0.0, "name": City.STREET}}
	zones.merge(street.zones)
	zones.merge(rooms.zones)
	# what E does: the doors of the places, then what the street and the rooms offer
	spots = []
	for l in City.LOTS:
		if not l.get("real", false) or not town.doors.has(l.id):
			continue
		var home: bool = l.id == "home"
		var nm: String = "the police box" if l.id == "koban" else str(l.n)
		spots.append({"id": "door." + str(l.id), "zone": "street", "pos": town.doors[l.id], "r": 2.0, "kind": "enter" if rooms.zones.has(l.id) else "act", "to": l.id,
			"label": "E · Go home" if home else "E · Go into " + nm, "text": "Go home." if home else "Go into %s." % nm,
			"event": "go into their own home on %s" % City.STREET if home else "go into %s on %s" % [nm, City.STREET],
			"about": ("It is %s." % l.about) if home else ("%s is %s." % [nm.capitalize() if l.id == "koban" else nm, l.about])})
	spots.append_array(street.spots)
	spots.append_array(rooms.spots)
	seats = street.seats + rooms.seats
	# who is where
	folk = {}
	for p in City.PEOPLE:
		var f: Dictionary = (p as Dictionary).duplicate()
		f["zone"] = "street"
		f["y"] = 0.0
		f["where"] = "on %s, near %s" % [City.STREET, City.lot(p.place).get("n", "the street")]
		folk[p.id] = f
	for p in street.people + rooms.people:
		folk[p.id] = p
	var ppl: Array = []
	for id in folk:
		var f2: Dictionary = folk[id]
		ppl.append({"id": id, "n": f2.n, "x": float(f2.x) / K, "y": float(f2.z) / KZ, "look": (f2.look as Dictionary).duplicate(), "beast": "", "foe": false, "boss": false, "lore": true, "withYou": false, "goal": false})
	for id in people.keys():
		(people[id].node as Node3D).queue_free()
	people.clear()
	last = {"open": true, "people": ppl}
	_people_refresh()
	if hero_fig == null:
		hero.position = City.START
		_sync_hero({"hero": {"look": {"skin": "#f6d3b3", "hair": "#3a5fb0", "style": "long", "shirt": "#f1ead8", "pants": "#2f4a8a", "dress": true, "ears": "cat", "hero": true, "fem": true}}})
	if not zones.has(zone):
		zone = "street"
	rooms.show_only(zone)
	mood_key = ""
	_apply_mood({"mood": mood_now})
	if fight:
		fight.rebuild()
	if rescues:
		rescues.rebuild()
	if courses:
		courses.spots()
	if work:
		work.spots()
	if known:
		known.rebuild()
	if dates:
		dates.rebuild()
		favours.rebuild()
	if day and not day.frozen:
		day._show()
	_models_begin()


## The people of the town as the list has them, each at the height they belong (a room, a roof).
func _people_refresh() -> void:
	_sync_people(last.get("people", []))
	for id in people:
		var y: float = folk.get(id, {}).get("y", 0.0)
		(people[id].node as Node3D).position.y = y
		people[id].t = Vector3(people[id].t.x, y, people[id].t.z)


## Looks in the models folder for a .vrm file with each person's name (and yours), and lines them up to be read.
func _models_begin() -> void:
	model_queue.clear()
	model_count = 0
	if not (use_vrm or use_hero) or models_dir == "" or not DirAccess.dir_exists_absolute(models_dir):
		return
	var files := {}
	for ext in ["vrm", "glb"]: # (a .glb wins over a .vrm of the same name)
		for f in DirAccess.get_files_at(models_dir):
			if f.get_extension().to_lower() == ext:
				files[f.get_basename().to_lower()] = models_dir.path_join(f)
	npc_files = {}
	for sub in ["npc", "meshy/npc_game"]:
		var nd := models_dir.path_join(sub)
		if DirAccess.dir_exists_absolute(nd):
			for f in DirAccess.get_files_at(nd):
				if f.get_extension().to_lower() == "glb" and not npc_files.has(f.get_basename().to_lower()):
					npc_files[f.get_basename().to_lower()] = nd.path_join(f)
	if use_hero:
		for nm in [hero_name, "Hero", "Protagonist"]:
			if nm != "" and files.has(nm.to_lower()):
				model_queue.append(["hero", files[nm.to_lower()]])
				break
	for id in folk:
		if not use_vrm:
			break
		var n := str(folk[id].n)
		for title in ["Dr. ", "Officer "]:
			n = n.trim_prefix(title)
		var own := str(files.get(n.to_lower(), ""))
		var town_one := _npc_file(str(id))
		if own != "" and (town_one == "" or own.get_extension().to_lower() == "glb"): # (the town's own models come before an old .vrm of that name)
			model_queue.append([str(id), own])
		elif town_one != "":
			model_queue.append([str(id), town_one])
	model_count = model_queue.size()
	if model_count > 0:
		_flash("Reading %d models from %s …" % [model_count, models_dir], 6.0)


## The model someone without one of their own gets ("" none): by who they are, or one of the lot – always the same.
func _npc_file(id: String) -> String:
	if npc_files.is_empty():
		return ""
	if fight and fight.owns(id):
		return fight.file(id)
	var f: Dictionary = folk.get(id, {})
	var key := str(f.get("key", id))
	if folk.has(key) and key != id: # (someone of the street somewhere else: at your counter, up on a roof)
		return _npc_file(key)
	var want := str(NPC_MODEL.get(id, ""))
	if want != "" and npc_files.has(want):
		return npc_files[want]
	var pool: Array = []
	for n in NPC_ANY:
		if npc_files.has(n):
			pool.append(n)
	if pool.is_empty():
		pool = npc_files.keys().filter(func(k): return not str(k).begins_with("thug_"))
		pool.sort()
	return npc_files[pool[absi(hash(str(f.get("n", id)))) % pool.size()]]


## The line at the top of the picture: as wide as its words (in two lines or more if they are many), under the day and the purse when they are in its way.
func _say_at_top(l: Label, text: String, wide: float) -> void:
	var room := minf(900.0, wide - 24.0)
	if l.text != text or absf(float(l.get_meta("room", 0.0)) - room) > 0.5:
		l.text = text
		l.set_meta("room", room)
		var pad: Vector2 = l.get_theme_stylebox("normal").get_minimum_size()
		var w: float = l.get_theme_font("font").get_multiline_string_size(text, HORIZONTAL_ALIGNMENT_CENTER, -1, l.get_theme_font_size("font_size")).x + pad.x + 6.0
		l.custom_minimum_size.x = clampf(w, 60.0, maxf(60.0, room))
		l.size = Vector2(l.custom_minimum_size.x, 0)
	l.reset_size()
	l.position.x = maxf(8.0, wide / 2.0 - l.size.x / 2.0)
	var d: Label = day.label if day else null
	l.position.y = (d.position.y + d.size.y + 8.0) if d and d.visible and l.position.x < d.position.x + d.size.x + 8.0 else 16.0


func _flash(text: String, secs := 4.0) -> void:
	flash_text = text
	flash_until = Time.get_ticks_msec() / 1000.0 + secs


## One model at a time is read (about a second each, nearest people first) and takes the small figure's place.
## It is read on the main thread: the graphics do not allow it from another one on every computer.
func _models_step() -> void:
	if model_queue.is_empty():
		return
	var now := Time.get_ticks_msec() / 1000.0
	if now < model_next:
		return
	model_next = now + 0.35
	var best := 0
	var best_d := 1e12
	for i in model_queue.size():
		var who := str(model_queue[i][0])
		var d := 0.0 if who == "hero" else (((people[who].node as Node3D).position - hero.position).length() if people.has(who) else 1e9)
		if d < best_d:
			best_d = d
			best = i
	var next: Array = model_queue[best]
	model_queue.remove_at(best)
	var m := VrmFigure.read(str(next[1]), 1024 if next[0] == "hero" else 512)
	if not m.is_empty():
		var fig := VrmFigure.new()
		if next[0] == "hero":
			if fig.adopt(m):
				if hero_fig:
					hero_fig.queue_free()
				hero_fig = fig
				hero.add_child(fig)
				fig.rotation.y = heading
		elif people.has(next[0]) and fig.adopt(m):
			var a: Dictionary = people[next[0]]
			if a.fig:
				fig.rotation.y = (a.fig as Node3D).rotation.y
				(a.fig as Node3D).queue_free()
			a.fig = fig
			(a.node as Node3D).add_child(fig)
	if model_count > 0: # (said for the models of the folder read at the start, not for someone who comes in later)
		if model_queue.is_empty():
			_flash("The models are in.", 2.5)
			model_count = 0
		else:
			_flash("Reading the models: %d of %d …" % [model_count - model_queue.size(), model_count], 3.0)


func _pick_models() -> void:
	var fd := FileDialog.new()
	fd.file_mode = FileDialog.FILE_MODE_OPEN_DIR
	fd.access = FileDialog.ACCESS_FILESYSTEM
	fd.use_native_dialog = true
	fd.title = "The folder with the models (.glb or .vrm; yours is Hero or Protagonist, the others are named like the person)"
	if models_dir != "":
		fd.current_dir = models_dir
	fd.dir_selected.connect(func(dir: String):
		models_dir = dir
		Assets.props_dir = dir
		if Assets.open([dir]):
			_flash("The asset pack is in: the rooms and the street use its models.", 4.0)
		var cfg := ConfigFile.new()
		cfg.set_value("models", "dir", dir)
		cfg.set_value("models", "vrm", use_vrm)
		cfg.set_value("models", "hero", use_hero)
		cfg.save("user://lantern_street.cfg")
		var keep := hero.position
		_start_native()
		hero.position = keep
		if model_count == 0:
			_flash("Folder set. No model there is named Hero, Protagonist or like someone of the street (.glb or .vrm). V chooses who uses models.", 7.0)
		fd.queue_free())
	fd.canceled.connect(fd.queue_free)
	add_child(fd)
	fd.popup_centered_ratio(0.6)


## Into a room (or up to the roof): you stand inside its door, and the light is the room's own.
func _enter(to: String) -> void:
	if not zones.has(to):
		return
	if sound: sound.door(zone, to)
	came_from = {"pos": hero.position, "yaw": yaw, "dist": dist, "pitch": pitch}
	zone = to
	var z: Dictionary = zones[to]
	hero.position = z.spawn
	walk_to = null
	heading = PI
	if hero_fig:
		hero_fig.rotation.y = heading
	if z.kind == "in":
		yaw = 0.0
		pitch = 0.34
		dist = minf(dist, 5.6)
	_zone_changed()


func _leave() -> void:
	if sound: sound.door(zone, "street")
	var z: Dictionary = zones.get(zone, {})
	var out: Vector3 = City.START
	if z.has("out"):
		out = z.out
	elif town.doors.has(zone):
		out = town.doors[zone]
	elif came_from.has("pos"):
		out = came_from.pos
	hero.position = Vector3(out.x, Street.height(out.x, out.z), out.z)
	if came_from.has("yaw"):
		yaw = came_from.yaw + PI # (you come out looking away from the door)
		dist = came_from.dist
		pitch = came_from.pitch
	walk_to = null
	zone = "street"
	_zone_changed()


## She stands there, still, and nothing of what she was doing goes on (a saved game).
func _stand_at(z: String, pos: Vector3, how: Dictionary) -> void:
	if not zones.has(z):
		z = "street"
		pos = City.START
	zone = z
	came_from = (how.get("from", {}) as Dictionary).duplicate()
	hero.position = pos
	heading = float(how.get("heading", PI))
	yaw = float(how.get("yaw", start_view[0]))
	pitch = float(how.get("pitch", start_view[1]))
	dist = float(how.get("dist", start_view[2]))
	seated = {}
	walk_to = null
	pk = ""
	vy = 0.0
	go_speed = 0.0
	slide_t = -1.0
	heavy_t = 0.0
	down_t = 0.0
	sneaking = false
	fall_top = pos.y
	on_ground = true
	if hero_fig:
		hero_fig.rotation.y = heading
	_zone_changed()


## A new day has begun: the game is saved by itself (its picture a moment later, when it is light again).
func _morning_save() -> void:
	var file := saves.auto()
	if file != "" and not test_mode:
		get_tree().create_timer(3.0).timeout.connect(func():
			if not menu.on:
				saves.add_pic(file, await menu._picture()))


func _zone_changed() -> void:
	rooms.show_only(zone)
	mood_key = ""
	_apply_mood({"mood": mood_now})


func _story_add(text: String) -> void:
	if story_log.get_parsed_text() != "":
		story_log.append_text("\n\n")
	story_log.append_text(text)


func _story_open() -> void:
	story_panel.visible = true


## Hands a turn to the story in NovelAI: what you do (in plain words) and, for the AI that writes it into the story,
## what is going on and who or what it is about.
## The story is not free for the next thing: it is still writing, or has only just finished.
func busy() -> bool:
	return Bridge.is_linked() and (story.waiting or _now_s() - free_at < gap)


static func _now_s() -> float:
	return Time.get_ticks_msec() / 1000.0


## She has done something for a customer a moment ago.
func served_now() -> bool:
	return gap > 0.0 and work != null and work.on_shift() and _now_s() - order_at < gap


## The same for what the player does: says so, and it is not sent (one press too many must not become a scene).
func too_soon(again := "then E again") -> bool:
	if gap <= 0.0 or not busy():
		return false
	_flash("The story is still being written – a moment, %s." % again if story.waiting else "A moment – %d s, %s." % [maxi(1, int(ceil(gap - (_now_s() - free_at)))), again], 2.0)
	return true


func _turn(kind: String, text: String, event := "", about := "") -> void:
	_story_open()
	_story_add("[color=#9fc5ff]▶ " + text.replace("[", "[lb]") + "[/color]")
	if not Bridge.is_linked():
		_story_add("[color=#ff9a8a]Not connected to NovelAI: open your story there (with the \"NovelAI Living Map – Godot bridge\" script in Violentmonkey) and try again.[/color]")
		return
	if event != "" or kind == "do":
		told_in = {"zone": zone, "sid": bonds.sid if bonds else ""}
	if bonds:
		bonds.before_turn()
	var e := {"t": "turn", "kind": kind, "text": text}
	if event != "":
		e["event"] = event
		if day and native: # (the clock's line always goes along; the page takes 900 characters, and 260 of the event)
			var cl: String = day.line()
			e["about"] = (about.left(895 - cl.length()).strip_edges() + " " + cl) if about.length() + cl.length() > 895 else (about + " " + cl)
		else:
			e["about"] = about
	if bonds == null or not native or not bonds.hold(e):
		Bridge.push(e)
	story.waiting = true
	story["began"] = false
	story["stalled"] = false
	story["sent_len"] = text.length()
	free_at = _now_s()
	story.since = Time.get_ticks_msec() / 1000.0


func _weather_line() -> String:
	if day and native: # (the clock's own line goes with every turn: day, part of the day, weather)
		return ""
	var parts := mood_key.split("|")
	if parts.size() < 2:
		return ""
	var sky: String = {"rain": "It is raining.", "storm": "A storm is over the town.", "snow": "It is snowing.", "fog": "Fog hangs in the street."}.get(parts[1], "")
	return ("It is night. " if parts[0] == "night" else ("It is evening. " if parts[0] == "dusk" else ("It is early morning. " if parts[0] == "dawn" else "It is daytime. "))) + sky


## What the story does not know yet: that she has gone in somewhere, or out again ("" nothing).
func came() -> String:
	if zone == str(told_in.zone) or bonds and str(told_in.sid) != "" and str(told_in.sid) != bonds.sid and zones.get(zone, {}).get("kind", "out") != "in":
		return ""
	if zones.get(zone, {}).get("kind", "out") == "in":
		return "She has just come into %s, and this is what for." % str(zones[zone].get("name", "the house"))
	return "She has left %s." % str(zones[told_in.zone].name) if zones.get(told_in.zone, {}).get("kind", "out") == "in" else ""


func _where_now() -> String:
	var z: Dictionary = zones.get(zone, {})
	if zone == "street" and roof_now != "":
		return "up on the roof of %s, about %d metres above %s" % [str(City.lot(roof_now).get("n", "a house")), int(round(hero.position.y)), City.STREET]
	return ("inside " if z.get("kind", "out") == "in" else "on ") + str(z.get("name", City.STREET))


## The house whose roof you stand on ("" on the ground, in the air, or on anything lower than a roof).
func _roof_under() -> String:
	if zone != "street" or not on_ground or town == null or hero.position.y < 4.5:
		return ""
	for b in town.boxes:
		if str(b.get("tile", "")) == "" or not b.has("roof"):
			continue
		if hero.position.x > float(b.x1) - 1.2 and hero.position.x < float(b.x2) + 1.2 and hero.position.z > float(b.z1) - 0.3 and hero.position.z < float(b.z2) + 0.3 \
				and hero.position.y > float(b.wall_h) - 1.6:
			return str(b.tile)
	return ""


func _roofs_file() -> String:
	return "user://lantern_roofs.cfg"


## Which roofs this protagonist has been up on already (kept from one day to the next, under her name).
func _roofs_load() -> void:
	roofs_seen = {}
	var own: Variant = saves.part("roofs")
	if typeof(own) == TYPE_ARRAY:
		for id in own:
			roofs_seen[str(id)] = true
	if typeof(own) == TYPE_ARRAY or test_mode:
		return
	var cfg := ConfigFile.new()
	if cfg.load(_roofs_file()) == OK:
		for id in cfg.get_value("seen", hero_name if hero_name != "" else "-", []):
			roofs_seen[str(id)] = true


func _roof_seen(id: String) -> void:
	roofs_seen[id] = true
	_roofs_save()


func _roofs_save() -> void:
	if not saves.keep("roofs", roofs_seen.keys()) and not test_mode:
		var cfg := ConfigFile.new()
		cfg.load(_roofs_file())
		cfg.set_value("seen", hero_name if hero_name != "" else "-", roofs_seen.keys())
		cfg.save(_roofs_file())


## Up on a roof for the first time: people come to say she is bold (traits.gd). The story hears nothing of climbing, nor of falls: it was too much of it.
func _roof_moment(dt: float) -> void:
	roof_check -= dt
	if roof_check > 0.0:
		return
	roof_check = 0.3
	roof_now = _roof_under() if native else ""
	if fight and (fight.on() or fight.act != ""):
		return
	if roof_now == "" or roofs_seen.has(roof_now) or not Bridge.is_linked() or story.waiting or pk != "" or down_t > 0.0 or (courses and (courses.running() or courses.hush)):
		return
	# (someone is calling from this very roof: getting to him is what the story is told, not the roof by itself)
	if rescues and not rescues.cur.is_empty() and rescues.cur.st == "calling" and str(rescues.cur.lot) == roof_now:
		return
	_roof_seen(roof_now)
	traits.did("roof", str(City.lot(roof_now).get("n", "a house")))


## How tall you are just now: standing, crouching (sneaking) or sliding. (What you fit under.)
func _body_height(h: float) -> void:
	if hero_shape == null or is_equal_approx(h, body_h):
		return
	body_h = h
	(hero_shape.shape as CapsuleShape3D).height = h
	hero_shape.position.y = h / 2.0


## Is there room over your head to be so tall here?
func _headroom(h: float) -> bool:
	var space := hero.get_world_3d().direct_space_state
	for off in [Vector3.ZERO, Vector3(0.25, 0, 0), Vector3(-0.25, 0, 0), Vector3(0, 0, 0.25), Vector3(0, 0, -0.25)]:
		var from: Vector3 = hero.position + off + Vector3(0, 0.45, 0)
		if not space.intersect_ray(PhysicsRayQueryParameters3D.create(from, hero.position + off + Vector3(0, h + 0.05, 0), 1)).is_empty():
			return false
	return true


func _slide_begin() -> void:
	slide_t = 0.0
	slide_dir = go_dir.normalized() if go_dir.length() > 0.1 else Vector3(sin(heading), 0, cos(heading))
	slide_v = maxf(go_speed, 6.5)
	walk_to = null
	follow = null
	if sound: sound.slide()


## Parkour is for out of doors (the street, the roofs): in a room the furniture is furniture.
func _pk_ok() -> bool:
	return native and str(zones.get(zone, {}).get("kind", "out")) != "in" and seated.is_empty()


## What is in front of you to get on or over: the edge of something solid within "reach" metres the way you face.
## {top, rel (how far above your feet), n (the way its side faces), edge, thin (it ends within a good metre: you can go
## over it), land (the height of the ground behind it), far (where you would come down)} – or {} when there is none.
func _ledge(reach: float, passed := false) -> Dictionary:
	var space := hero.get_world_3d().direct_space_state
	var d := Vector3(sin(heading), 0, cos(heading))
	var y_hi := hero.position.y + 3.3
	var y_lo := hero.position.y + 0.15
	# what is over your own head already is no edge ahead (you are under it)
	var own := space.intersect_ray(PhysicsRayQueryParameters3D.create(Vector3(hero.position.x, y_hi, hero.position.z), Vector3(hero.position.x, y_lo, hero.position.z), 1))
	var own_y: float = own.position.y if not own.is_empty() else -1e9
	var ty := -1e9
	var fd := 0.3
	var found := -1.0
	while fd <= reach + 0.36: # (in small steps: a rail is a hand wide)
		var c := hero.position + d * fd
		var top := space.intersect_ray(PhysicsRayQueryParameters3D.create(Vector3(c.x, y_hi, c.z), Vector3(c.x, y_lo, c.z), 1))
		if not top.is_empty() and (top.normal as Vector3).y > 0.68 and absf(float(top.position.y) - own_y) > 0.12:
			ty = top.position.y
			found = fd
			break
		fd += 0.07
	var back := 0.0
	if found < 0.0 and passed and own_y > hero.position.y + 0.3:
		# (in the air you may be just past the edge already, under what it is the edge of: the hands still find it)
		var bd := 0.07
		while bd <= 0.62:
			var c2 := hero.position - d * bd
			var t2 := space.intersect_ray(PhysicsRayQueryParameters3D.create(Vector3(c2.x, y_hi, c2.z), Vector3(c2.x, y_lo, c2.z), 1))
			if t2.is_empty() or absf(float(t2.position.y) - own_y) > 0.12:
				ty = own_y
				found = 0.3
				back = bd + 0.2
				break
			bd += 0.07
	if found < 0.0:
		return {}
	# its side, just under the top: where exactly the edge is and which way it faces
	var from := Vector3(hero.position.x, ty - 0.03, hero.position.z) - d * back
	var side := space.intersect_ray(PhysicsRayQueryParameters3D.create(from, from + d * (found + 0.12), 1))
	var edge := hero.position + d * (found - 0.04) - d * back
	var n := -d
	if not side.is_empty():
		edge = side.position
		var flat := Vector3(side.normal.x, 0, side.normal.z)
		if flat.length() > 0.2:
			n = flat.normalized()
	if n.dot(d) > -0.45: # (running along it, not at it)
		return {}
	edge.y = ty
	# (room to stand on it: nothing just above the edge)
	if back <= 0.0 and not space.intersect_ray(PhysicsRayQueryParameters3D.create(Vector3(hero.position.x, ty + 0.35, hero.position.z), Vector3(edge.x, ty + 0.35, edge.z) - n * 0.45, 1)).is_empty():
		return {}
	# (where you would come down behind it: 1.3 m on, or as far as a wall there leaves room; if that is still on the thing
	# itself you get up onto it instead of over it)
	var up := Vector3(edge.x, ty + 0.35, edge.z)
	var stop := space.intersect_ray(PhysicsRayQueryParameters3D.create(up + n * 0.1, up - n * 1.62, 1))
	var clear: float = 1.62 if stop.is_empty() else maxf(0.0, (up - (stop.position as Vector3)).dot(n))
	var far: Vector3 = edge - n * clampf(clear - 0.32, 0.1, 1.3)
	var fh := space.intersect_ray(PhysicsRayQueryParameters3D.create(Vector3(far.x, ty + 0.5, far.z), Vector3(far.x, hero.position.y - 0.45, far.z), 1))
	var land: float = fh.position.y if not fh.is_empty() else hero.position.y
	if zone == "street":
		land = maxf(land, Street.height(far.x, far.z))
	return {"top": ty, "rel": ty - hero.position.y, "n": n, "edge": edge, "thin": land < ty - 0.3, "land": land, "far": Vector3(far.x, land, far.z)}


func _pk_begin(lg: Dictionary) -> void:
	pk_n = lg.n
	pk_top = float(lg.top)
	pk_edge = lg.edge
	pk_t = 0.0
	pk_speed = go_speed
	heading = atan2(-pk_n.x, -pk_n.z)
	go_speed = 0.0
	go_dir = Vector3.ZERO
	vy = 0.0
	dash_left = 0.0
	sneaking = false
	walk_to = null
	follow = null
	jump_buf = 0.0


## In the air at an edge: the hands catch it. (An edge too low to hang from is climbed at once.)
func _pk_grab(lg: Dictionary) -> void:
	var reach: float = hero_fig.hang_reach() if hero_fig else 1.9
	var under := hero.get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(hero.position + Vector3(0, 0.3, 0), hero.position - Vector3(0, 4.0, 0), 1))
	var floor_y: float = under.position.y if not under.is_empty() else (Street.height(hero.position.x, hero.position.z) if zone == "street" else float(zones[zone].y))
	floor_y = maxf(floor_y, Street.height(hero.position.x, hero.position.z) if zone == "street" else float(zones[zone].y))
	if float(lg.top) - reach < floor_y + 0.25:
		_pk_climb(lg)
		return
	_pk_begin(lg)
	pk = "hang"
	pk_to = Vector3(pk_edge.x + pk_n.x * 0.36, pk_top - reach, pk_edge.z + pk_n.z * 0.36)
	if sound: sound.grab()


## Up over the edge, onto what it is the edge of.
func _pk_climb(lg: Dictionary) -> void:
	if not lg.is_empty():
		_pk_begin(lg)
	pk = "climb"
	pk_t = 0.0
	pk_from = hero.position
	pk_to = Vector3(pk_edge.x - pk_n.x * 0.5, pk_top, pk_edge.z - pk_n.z * 0.5)
	var reach: float = hero_fig.hang_reach() if hero_fig else 1.9
	pk_start = clampf(1.0 - (pk_top - hero.position.y) / reach, 0.0, 0.6)
	pk_dur = clampf(0.45 + (pk_top - hero.position.y) * 0.45, 0.6, 1.35)
	if sound: sound.climb()


## Over something low and thin, a hand on it, without losing the run.
func _pk_vault(lg: Dictionary) -> void:
	var was := go_speed
	_pk_begin(lg)
	pk_speed = maxf(was, 4.5)
	pk = "vault"
	pk_from = hero.position
	pk_to = lg.far
	pk_dur = clampf(Vector2(pk_to.x - pk_from.x, pk_to.z - pk_from.z).length() / pk_speed, 0.32, 0.6)
	if sound: sound.jump()


func _pk_let_go() -> void:
	pk = ""
	fall_top = hero.position.y
	hero.position += pk_n * 0.14
	on_ground = false
	jumped = false
	vy = 0.0
	pk_cool = 0.5


func _pk_step(dt: float, f: float, r: float, typing: bool) -> void:
	hero.velocity = Vector3.ZERO
	var fig_hang := 0.0
	var fig_side := 0.0
	var fig_climb := -1.0
	var fig_vault := -1.0
	match pk:
		"hang":
			fig_hang = 1.0
			# along the edge, hand over hand (A / D, as you see her: from behind, D is to her right)
			var face := Vector3(sin(heading), 0, cos(heading))
			var right := Vector3(-face.z, 0, face.x)
			var want := pk_side
			if not typing and absf(r) > 0.1:
				want = signf((Vector3(cos(yaw), 0, sin(yaw)) * r).dot(right))
			fig_side = 0.0
			if absf(want) > 0.1:
				var nxt := pk_to + right * want * 1.15 * dt
				var probe := nxt + right * want * 0.3 - pk_n * 0.52
				var sp := hero.get_world_3d().direct_space_state
				var top := sp.intersect_ray(PhysicsRayQueryParameters3D.create(Vector3(probe.x, pk_top + 0.3, probe.z), Vector3(probe.x, pk_top - 0.25, probe.z), 1))
				var body_from := pk_to + Vector3(0, 1.0, 0)
				var blocked := not sp.intersect_ray(PhysicsRayQueryParameters3D.create(body_from, body_from + right * want * 0.55, 1)).is_empty()
				var above := not sp.intersect_ray(PhysicsRayQueryParameters3D.create(Vector3(probe.x, pk_top + 0.3, probe.z), Vector3(probe.x, pk_top + 1.2, probe.z), 1)).is_empty()
				if not top.is_empty() and absf(float(top.position.y) - pk_top) < 0.08 and not blocked and not above:
					pk_to = nxt
					pk_edge += right * want * 1.15 * dt
					fig_side = want
			hero.position = hero.position.lerp(pk_to, minf(1.0, dt * 16.0))
			if jump_buf > 0.0 and not typing: # Space: off the wall, backwards, the way it faces
				jump_buf = 0.0
				pk = ""
				heading = atan2(pk_n.x, pk_n.z)
				go_dir = pk_n
				go_speed = 5.5
				vy = 6.8
				on_ground = false
				jumped = true
				pk_cool = 0.45
				fall_top = hero.position.y
				if sound: sound.jump()
			jump_buf = 0.0
			if not typing and (f > 0.0 or pk_up):
				_pk_climb({})
			elif (not typing and f < 0.0) or pk_drop:
				_pk_let_go()
		"climb":
			pk_t += dt / pk_dur
			fig_climb = lerpf(pk_start, 1.0, clampf(pk_t, 0.0, 1.0))
			var r0: float = hero_fig.climb_rise(pk_start) if hero_fig else 0.0
			var up_t: float = clampf(((hero_fig.climb_rise(fig_climb) if hero_fig else smoothstep(0.0, 0.64, pk_t)) - r0) / maxf(0.05, 1.0 - r0), 0.0, 1.0)
			var in_t := smoothstep(0.45, 1.0, pk_t)
			hero.position = Vector3(lerpf(pk_from.x, pk_to.x, in_t), lerpf(pk_from.y, pk_top, up_t), lerpf(pk_from.z, pk_to.z, in_t))
			if pk_t >= 1.0:
				hero.position = pk_to
				pk = ""
				on_ground = true
				jumped = false
				vy = 0.0
				coyote = COYOTE
				pk_cool = 0.15
				if sound: sound.land(3.0)
		"wallrun":
			wr_t += dt
			var sp3 := hero.get_world_3d().direct_space_state
			var mid := hero.position + Vector3(0, 1.0, 0)
			var wall3 := sp3.intersect_ray(PhysicsRayQueryParameters3D.create(mid, mid - wr_n * 1.3, 16))
			var ahead := sp3.intersect_ray(PhysicsRayQueryParameters3D.create(mid, mid + wr_dir * 0.7, 1))
			var held := Input.is_physical_key_pressed(KEY_SPACE) or jump_hold
			if wr_t >= WR_TIME or not held or wall3.is_empty() or not ahead.is_empty():
				# off it: on the way you were going, a little away from the wall, with a last push of the foot
				pk = ""
				on_ground = false
				jumped = false
				go_dir = (wr_dir + wr_n * 0.35).normalized()
				go_speed = wr_speed
				heading = atan2(go_dir.x, go_dir.z)
				vy = 0.0 if wall3.is_empty() and held else 3.4
				wr_cool = 0.4
				fall_top = hero.position.y
			else:
				var rise := 2.6 - 6.0 * wr_t # (up a little at first, then sinking)
				var p3 := hero.position + wr_dir * wr_speed * dt + Vector3(0, rise * dt, 0)
				var keep: Vector3 = (wall3.position as Vector3) + wr_n * 0.38
				p3 += wr_n * (Vector3(keep.x - p3.x, 0, keep.z - p3.z).dot(wr_n)) * minf(1.0, dt * 12.0) # (drawn to the wall, not snapped onto it)
				hero.position = p3
				heading = atan2(wr_dir.x, wr_dir.z)
		"vault":
			pk_t += dt / pk_dur
			var t := clampf(pk_t, 0.0, 1.0)
			fig_vault = t
			var p := pk_from.lerp(pk_to, t)
			p.y += maxf(0.0, pk_top + 0.14 - minf(pk_from.y, pk_to.y)) * sin(t * PI) * (1.0 if pk_to.y >= pk_from.y - 0.05 else 1.0 - t * 0.4)
			hero.position = p
			if pk_t >= 1.0:
				pk = ""
				on_ground = false
				jumped = false
				fall_top = hero.position.y
				vy = -1.0
				go_dir = Vector3(sin(heading), 0, cos(heading))
				go_speed = pk_speed
				pk_cool = 0.2
	pk_drop = false
	pk_up = false
	if hero_fig:
		hero_fig.hang = fig_hang
		hero_fig.shimmy = fig_side
		hero_fig.climb = fig_climb
		hero_fig.vault = fig_vault
		hero_fig.air = 0.0
		hero_fig.crouch = 0.0
		hero_fig.dash = 0.0
		hero_fig.sit = 0.0
		var on_wall := pk == "wallrun"
		hero_fig.wallrun = wr_side if on_wall else 0.0
		hero_fig.speed = wr_speed if on_wall else 0.0
		hero_fig.bank = (-0.42 * wr_side) if on_wall else 0.0 # (leaning away from the wall, feet on it)
		hero_fig.turn_to(heading, dt, 4.0)
		hero_fig.tick(dt, on_wall, on_wall)
		if on_wall and sound:
			sound.walked(wr_speed * dt, wr_speed, false)
	if sound:
		sound.around(zone, str(mood_now.time), str(mood_now.sky) in ["rain", "storm"], dt)
	Bridge.pos = Vector2(hero.position.x / K, hero.position.z / KZ)


## Sitting down on a chair, a stool or a bench (E next to it), and getting up again (E, or just walk or jump).
func _sit_down(st: Dictionary) -> void:
	if not on_ground:
		return
	seated = st
	if sound: sound._play("sit")
	walk_to = null
	follow = null
	sneaking = false
	go_speed = 0.0
	go_dir = Vector3.ZERO
	dash_left = 0.0
	if not is_nan(float(st.rot)):
		heading = float(st.rot)
	hero.position = Vector3(st.pos.x, hero.position.y, st.pos.z)


func _stand_up() -> void:
	if seated.is_empty():
		return
	var out := float(seated.get("out", 0.0))
	if out > 0.0: # (a seat you cannot stand in: get up in front of it)
		hero.position += Vector3(sin(heading), 0, cos(heading)) * out
	seated = {}


func _act() -> void:
	if fight and native and fight.gang.act(): # (in the middle of a fight, or just before it)
		return
	var outdoors: bool = zones.get(zone, {}).get("kind", "out") != "in"
	var sky := (" " + _weather_line()) if outdoors else ""
	if came() != "":
		sky += " " + came()
	if near_kind == "npc" and near_id == Rescues.ID and rescues and rescues.act():
		return
	if near_kind == "npc" and near_id == Dates.ID and too_soon():
		return
	if near_kind == "npc" and near_id == Dates.ID and dates and dates.act():
		return
	if near_kind in ["npc", "spot"] and not near_act.is_empty() and not near_act.has("no"):
		work.orders.act(near_act)
		order_at = _now_s()
		near_act = {}
		return
	if near_kind == "npc" and work and work.orders.refused(near_id) != "":
		_flash(work.orders.refused(near_id) + ".", 2.0)
		return
	if near_kind == "npc" and folk.has(near_id):
		var p: Dictionary = folk[near_id]
		if not Bridge.is_linked():
			_turn("do", "Talk to %s." % p.n)
			return
		if served_now(): # (that E was one too many: neither he nor a colleague is spoken to)
			return
		if too_soon():
			return
		if bonds.wait_first(near_id): # (the last talk is still being written: it is not over yet)
			_flash("The story is still being written – a moment, then E again.", 3.0)
			return
		var on: bool = bonds.begin(near_id)
		_turn("do", "Talk to %s." % p.n, ("go on talking with %s, %s" if on else "walk up to %s, %s, and start talking with them") % [p.n, p.where], bonds.about(near_id, sky))
		if not on:
			known.talked(near_id)
	elif near_kind == "seat":
		if seated.is_empty():
			if dates and dates.bench(near_seat):
				dates.scene({"id": "bench", "about": "A bench on %s." % City.STREET})
			_sit_down(near_seat)
			if dates: dates.seated()
		else: _stand_up()
	elif near_kind == "spot":
		var sp := near_spot
		match str(sp.kind):
			"exit":
				if served_now(): # (that E was meant for a customer)
					return
				if work and work.stay(): # (a shift is on: only the second E goes out)
					return
				_leave()
			"take":
				if sound: sound.spot(sp)
				rescues.take()
			"course":
				courses.begin(int(sp.route))
			"note":
				dates.read()
			"taxi":
				favours.drive()
			"job":
				work.desk(str(sp.place))
			"enter":
				_enter(str(sp.to)) # (nothing for the story: it would make up what she has come for. The first thing she does in there says where she is: came())
			_:
				if str(sp.id) == "home.bed" and day:
					day.bed()
					return
				if too_soon():
					return
				if favours and favours.act(sp):
					return
				if dates and dates.waits(str(sp.id)): # (it is meant for the two of them; alone after they have said goodbye)
					_flash("%s is not here yet. (F: say goodbye)" % dates.n, 3.0)
					return
				if dates and _for_two(sp):
					return
				var free: String = favours.on_house(str(sp.id)) if favours else ""
				if free == "" and work and not work.pay_for(str(sp.id)): # (it costs money, and there is not enough)
					return
				if free != "":
					sky += " " + free
				elif work:
					sky += work.price_note(str(sp.id))
				if str(sp.id) in ["bar.counter", "bar.table"]: traits.did("bar")
				elif str(sp.id) == "karaoke.room": traits.did("karaoke")
				if str(sp.id) == "arcade.crane":
					sky += " " + dates.crane()
				sky += dates.along()
				if sound: sound.spot(sp)
				_turn("do", sp.text, "%s (%s)" % [sp.event, _where_now()] if not outdoors else str(sp.event), str(sp.about) + sky)
				if free != "":
					favours.used(str(sp.id))
				if "Sit " in str(sp.label): # (what you do there is sitting down: take the nearest seat, if there is one)
					_sit_near()


func _sit_near(two := false) -> void:
	var pick := {}
	var off := 2.6
	for st in seats:
		var d4: float = Vector2(st.pos.x - hero.position.x, st.pos.z - hero.position.z).length()
		if two and not seats.any(func(o): return o.zone == zone and (o.pos as Vector3).distance_to(st.pos) > 0.3 and (o.pos as Vector3).distance_to(st.pos) < 1.75):
			d4 += 1.2
		if st.zone == zone and d4 < off:
			off = d4
			pick = st
	if not pick.is_empty():
		_sit_down(pick)


## E at something that two can do, with someone at her side: that it is, and they sit down side by side where one sits.
func _for_two(sp: Dictionary) -> bool:
	var before: int = dates.done.size()
	if not dates.scene(sp):
		return false
	if dates.done.size() > before and str(sp.id) in ["ramen.order", "bar.counter", "bar.table", "karaoke.room", "st.yatai", "arcade.fight"]:
		_sit_near(true)
		dates.seated()
	return true


func _on_story(d: Dictionary) -> void:
	story.ready = d.get("ready", false)
	var hn := str(d.get("heroName", ""))
	if hn != "" and hn != hero_name:
		hero_name = hn
		_roofs_load()
		if day:
			day.load_state()
		if work:
			work.load_state()
			work.other_day()
		if rescues:
			rescues.load_book()
		var keep := hero.position
		_start_native() # (your name goes on your door)
		hero.position = keep
	if typeof(d.get("turnError")) == TYPE_STRING and d.turnError != "":
		_story_add("[color=#ff9a8a]" + str(d.turnError) + "[/color]")
		story.waiting = false
	if typeof(d.get("story")) != TYPE_DICTIONARY:
		return
	var st: Dictionary = d.story
	var ln := int(st.get("len", 0))
	var tail := str(st.get("tail", ""))
	if tail != "" and rescues:
		rescues.saw(tail)
	if int(story.shown) < 0:
		story.tail = ""
	if ln > 0 and tail.strip_edges() != "" and (st.get("settled", false) or int(story.shown) < 0):
		if story.tail == "" and (int(story.shown) < 0 or ln <= int(story.shown)): # (where the story stands when the window comes to it: its last line)
			var lines := tail.strip_edges().split("\n")
			_story_add("[i][color=#b9c0d4]… " + lines[lines.size() - 1].replace("[", "[lb]") + "[/color][/i]")
		else:
			var fresh: String = StoryText.fresh(story.tail, tail) if story.tail != "" else tail.substr(maxi(0, tail.length() - (ln - int(story.shown)))).strip_edges()
			if fresh != "":
				_story_add(fresh.replace("[", "[lb]"))
				if not (fight and fight.on()): # (nothing comes between her and a fight)
					_story_open()
				if not d.has("busy") and (fresh.length() > int(story.get("sent_len", 0)) + 60 or Time.get_ticks_msec() / 1000.0 - float(story.since) > 25.0):
					story.waiting = false # (a bridge before 1.5: the answer is there, not only your own line)
		story.tail = tail
		story.shown = ln
	elif int(story.shown) < 0:
		story.shown = ln
	_on_turn(d, st.get("settled", false))


## How far the page is with what you did (bridge 1.5): "busy" from the moment it has it until NovelAI has written on; "stalled": it did not.
func _on_turn(d: Dictionary, settled: bool) -> void:
	if not d.has("busy"):
		return
	story["busy"] = bool(d.busy)
	var now := Time.get_ticks_msec() / 1000.0
	if typeof(d.get("stalled")) == TYPE_DICTIONARY and int(d.stalled.get("id", 0)) != int(story.get("stall_id", 0)):
		story["stall_id"] = int(d.stalled.get("id", 0))
		story.waiting = false
		story["stalled"] = true
		_story_add("[color=#ffcf8a]What you did is in the story, but NovelAI did not write on.[/color]")
		if not (fight and fight.on()):
			_story_open()
	if str(d.get("note", "")) == "tokens" and now - float(story.get("note_at", -999.0)) > 240.0:
		story["note_at"] = now
		_story_add("[color=#ffcf8a]Living World has used up its AI allowance: until it is back, what you do goes to the story in few words. Press Send once on the NovelAI page to get it back.[/color]")
	if not story.waiting:
		return
	if story.busy:
		story["began"] = true
	elif story.get("began", false):
		if settled:
			story.waiting = false
	elif now - float(story.since) > 14.0:
		story.waiting = false
		_story_add("[color=#ff9a8a]That did not reach the NovelAI page – do it once more.[/color]")


## ▶ under the story, when NovelAI did not write on: asked once more.
func _go_on() -> void:
	if not story.get("stalled", false) and too_soon("then again"):
		return
	Bridge.push({"t": "continue"})
	story["stalled"] = false
	story.waiting = true
	story["began"] = false
	story["sent_len"] = 0
	story.since = Time.get_ticks_msec() / 1000.0


func _mood_of(d: Dictionary) -> Dictionary:
	var m: Dictionary = d.get("mood", {}) if typeof(d.get("mood")) == TYPE_DICTIONARY else {}
	var time := "night" if force_night else str(m.get("time", "day"))
	var sky := "rain" if force_night else str(m.get("sky", "clear"))
	if not MOODS.has(time):
		time = "day"
	var out := {"time": time, "sky": sky}
	if m.has("to") and MOODS.has(str(m.to)): # (on its way from one hour to the next: k of the way there)
		out["to"] = str(m.to)
		out["k"] = snappedf(clampf(float(m.get("k", 0.0)), 0.0, 1.0), 0.02)
	return out


func _apply_mood(d: Dictionary) -> void:
	var mm := _mood_of(d)
	var k: float = float(mm.get("k", 0.0)) if mm.has("to") else 0.0
	var from_time: String = mm.time
	if mm.has("to") and k >= 0.5:
		mm["time"] = mm.to # (what the hour counts as: the nearer one)
	var key: String = "%s|%s|%s|%s|%s" % [mm.time, mm.sky, from_time, mm.get("to", ""), k]
	if key == mood_key:
		return
	mood_key = key
	mood_now = {"time": mm.time, "sky": mm.sky}
	var m: Dictionary = MOODS[from_time]
	if mm.has("to") and k > 0.0:
		var b: Dictionary = MOODS[mm.to]
		var mix := {}
		for f in m:
			mix[f] = (m[f] as Color).lerp(b[f], k) if typeof(m[f]) == TYPE_COLOR else lerpf(float(m[f]), float(b[f]), k)
		m = mix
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
	sun.visible = true
	if native and street:
		street.set_mood(glow, mm.time)
		AnimeProps.set_glow(glow)
		if zones.get(zone, {}).get("kind", "out") == "in": # a room has its own light, whatever the hour and the weather outside
			sun.visible = false
			env.ambient_light_color = Color("fff3e2")
			env.ambient_light_energy = float(zones[zone].get("amb", 0.45))
			env.fog_density = 0.0
			env.tonemap_exposure = 1.0
			rain.emitting = false
			(hero.get_node("MeLight") as OmniLight3D).light_energy = 0.0


## A place for the scene's picture: it keeps its shape, whatever the room it gets. Click: big / back.
func _pic_rect(h: float) -> TextureRect:
	var t := TextureRect.new()
	t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	t.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	t.custom_minimum_size = Vector2(0, h)
	t.mouse_filter = Control.MOUSE_FILTER_STOP if h > 0.0 else Control.MOUSE_FILTER_IGNORE
	t.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	if h > 0.0:
		t.gui_input.connect(func(ev: InputEvent):
			if ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT:
				_pic_cycle(2))
	return t


func _pic_cycle(to := -1) -> void:
	pic_mode = to if to >= 0 else [1, 2, 0][pic_mode]
	if pic_tex == null and to < 0:
		_flash("No picture yet: it comes when the Story Illustrator has drawn the scene on the NovelAI page.", 5.0)
	elif to < 0:
		_flash(["The picture is hidden (P shows it again).", "The picture: with the story, or in the corner.", "The picture: big (P or a click puts it away)."][pic_mode], 2.5)
	_pic_show()


func _pic_show() -> void:
	var has := pic_tex != null
	pic_in_story.visible = has and pic_mode != 0
	pic_corner.visible = has and pic_mode == 1 and not story_panel.visible
	pic_big.visible = has and pic_mode == 2
	pic_note.visible = pic_state != "" and pic_mode != 0
	pic_note.text = pic_state


## The browser sends the scene's picture (a JPEG) when there is a new one, and tells while one is being drawn.
func _on_picture(d: Dictionary) -> void:
	var p: Dictionary = d.get("pic", {}) if typeof(d.get("pic")) == TYPE_DICTIONARY else {}
	var state := ""
	if p.get("drawing", false):
		state = "The picture of the scene is being drawn…"
	elif str(p.get("err", "")) != "":
		state = "The picture could not be drawn: " + str(p.err).left(200)
	if typeof(d.get("image")) == TYPE_DICTIONARY and str(d.image.get("jpg", "")) != "":
		var img := Image.new()
		var raw := Marshalls.base64_to_raw(str(d.image.jpg))
		var err := img.load_jpg_from_buffer(raw)
		if err != OK or img.get_width() <= 8:
			print("picture: could not be read (", err, ", ", raw.size(), " bytes)")
		else:
			var first := pic_tex == null
			pic_tex = ImageTexture.create_from_image(img)
			for t in [pic_in_story, pic_corner.get_child(0), pic_big.get_child(0)]:
				(t as TextureRect).texture = pic_tex
			var ratio := float(img.get_height()) / float(img.get_width())
			pic_in_story.custom_minimum_size.y = clampf(530.0 * ratio, 160.0, 420.0)
			(pic_corner.get_child(0) as TextureRect).custom_minimum_size = Vector2(326, clampf(326.0 * ratio, 120.0, 420.0))
			pic_corner.reset_size()
			Bridge.pic = str(d.image.get("id", ""))
			if first and pic_mode == 0:
				pic_mode = 1
	if state != pic_state or d.has("image"):
		pic_state = state
	_pic_show()


## A short burst the way you are going (or facing, when you stand still).
func _dash() -> void:
	if dash_wait > 0.0 or dash_left > 0.0 or fight and fight.reels():
		return
	dash_left = DASH_TIME
	dash_wait = DASH_WAIT
	if sound: sound.dash()
	dash_dir = Vector3.ZERO # (taken from the keys at the next step)


func _on_got(d: Dictionary) -> void:
	if test_mode and typeof(d.get("dbg")) == TYPE_DICTIONARY:
		if d.dbg.has("dash"):
			_dash()
		if d.dbg.has("stroll"):
			strolling = bool(d.dbg.stroll)
		if d.dbg.has("fast"):
			force_run = bool(d.dbg.fast)
		if d.dbg.has("to"):
			walk_to = Vector3(float(d.dbg.to[0]), 0, float(d.dbg.to[1]))
		if d.dbg.has("jump"): # (pressed when it turns true, held while it stays true; "tap": pressed and let go at once)
			if typeof(d.dbg.jump) == TYPE_STRING:
				jump_buf = JUMP_BUFFER
				jump_hold = false
			else:
				if bool(d.dbg.jump) and not jump_hold:
					jump_buf = JUMP_BUFFER
				jump_hold = bool(d.dbg.jump)
		if d.dbg.has("side"): # (for tests: along the edge)
			pk_side = float(d.dbg.side)
		if d.dbg.has("slidekey") and on_ground and go_speed > 4.0 and slide_t < 0.0 and pk == "" and not sneaking:
			_slide_begin()
		if d.dbg.has("rollkey"): # (for tests: C held)
			roll_held = bool(d.dbg.rollkey)
		if d.dbg.has("up"):
			pk_up = true
		if d.dbg.has("drop"):
			pk_drop = true
		if d.dbg.has("roam") and roam:
			roam.on = bool(d.dbg.roam)
		if d.dbg.has("face"):
			heading = float(d.dbg.face)
		if d.dbg.has("sneak"):
			sneaking = bool(d.dbg.sneak)
	if test_mode and hero:
		Bridge.dbg_state = {"log": story_log.get_parsed_text().right(1600), "more": story_more.visible, "menu": menu.state(), "roam": roam.state() if roam else {}, "x": snappedf(hero.position.x, 0.01), "z": snappedf(hero.position.z, 0.01), "y": snappedf(hero.position.y, 0.01), "sp": snappedf(Vector2(hero.velocity.x, hero.velocity.z).length(), 0.01), "dir": snappedf(atan2(hero.velocity.x, hero.velocity.z), 0.01), "face": snappedf(hero_fig.rotation.y, 0.01) if hero_fig else 0.0, "snd": sound.counts.duplicate() if sound else {}, "amb": sound.amb_now.duplicate() if sound else {}, "sound": sound.state() if sound else {}, "turn": snappedf(seen_turn, 0.01), "slow": snappedf(seen_slow, 0.01), "ground": on_ground, "sneak": sneaking, "sat": str(seated.get("what", "")), "near": near_kind, "prompt": (hud.prompt as Label).text if (hud.prompt as Label).visible else "", "flash": flash_text, "pk": pk, "slide": snappedf(slide_t, 0.01), "tall": body_h, "roof": roof_now, "landed": last_land, "down": snappedf(down_t, 0.01), "heavy": snappedf(heavy_t, 0.01), "roll": snappedf(roll_t, 0.01), "crouch": snappedf(hero_fig.crouch_now(), 0.01) if hero_fig else 0.0, "resc": rescues.state() if rescues else {}, "crs": courses.state() if courses else {}, "day": day.state() if day else {}, "work": work.state() if work else {}, "known": known.state() if known else {}, "bonds": bonds.state() if bonds else {}, "dates": dates.state() if dates else {}, "traits": traits.state() if traits else {}, "favs": favours.state() if favours else {}, "fight": fight.state() if fight else {}, "mood": mood_now, "wait": story.waiting, "busy": busy(), "line": story_input.text, "people": people.size()}
	seen_turn = 0.0
	seen_slow = 99.0
	if native:
		_on_picture(d)
		if test_mode and typeof(d.get("dbg")) == TYPE_DICTIONARY:
			if d.dbg.has("zone") and str(d.dbg.zone) != zone: # (for tests: into that room, or out to the street)
				if zone != "street":
					_leave()
				if str(d.dbg.zone) != "street" and zones.has(str(d.dbg.zone)):
					_enter(str(d.dbg.zone))
			if d.dbg.has("goto"): # (for tests: stand there and press E; in a room, counted from its corner)
				seated = {}
				var o1: Vector3 = (rooms.rooms[zone] as Node3D).position if rooms.rooms.has(zone) else Vector3.ZERO
				hero.position = Vector3(o1.x + float(d.dbg.goto[0]), 0, o1.z + float(d.dbg.goto[1]))
				hero.position.y = Street.height(hero.position.x, hero.position.z) if zone == "street" else float(zones[zone].y)
				if (d.dbg.goto as Array).size() > 2: # (…or up on something)
					hero.position.y = float(d.dbg.goto[2])
				pk = ""
				vy = 0.0
				go_speed = 0.0
				walk_to = null
				fall_top = hero.position.y
				heavy_t = 0.0
				down_t = 0.0
			if d.dbg.has("act"):
				_near()
				_act()
			if d.dbg.has("say"):
				_turn("say", str(d.dbg.say))
			if d.dbg.has("turn"): # ([text, event, about])
				_turn("do", str(d.dbg.turn[0]), str(d.dbg.turn[1]), str(d.dbg.turn[2]))
			if d.dbg.has("rec") and sound:
				sound.record(str(d.dbg.rec[0]), float(d.dbg.rec[1]))
			if d.dbg.has("sound") and sound: # (voice, wet: rain now)
				for f in d.dbg.sound:
					sound.set(f, int(d.dbg.sound[f]) if f == "voice" else d.dbg.sound[f])
			if d.dbg.has("gap"):
				gap = float(d.dbg.gap)
			if d.dbg.has("menu"): # (open · title · shut · press,<button> · card,<n>)
				menu.dbg(str(d.dbg.menu))
			if d.dbg.has("go_on"):
				_go_on()
			if d.dbg.has("typed"): # (…written in the line under the story)
				story_input.text = str(d.dbg.typed)
				_send_typed("do")
			if d.dbg.has("rescue"): # (for tests: {kind, lot} someone in trouble at once · "late" his time is up · "key" R · "soon" the next call is due)
				if typeof(d.dbg.rescue) == TYPE_DICTIONARY:
					rescues.want_res = str(d.dbg.rescue.get("res", ""))
					rescues.spawn(str(d.dbg.rescue.get("kind", "")), str(d.dbg.rescue.get("lot", "")), d.dbg.rescue.get("any", true))
				elif str(d.dbg.rescue) == "late" and not rescues.cur.is_empty():
					rescues.cur.left = 0.0
				elif str(d.dbg.rescue) == "key":
					rescues.toggle()
				elif str(d.dbg.rescue) == "soon":
					rescues.wait = 1.0
				elif str(d.dbg.rescue) == "gone" and not rescues.cur.is_empty() and rescues.cur.st == "met":
					rescues.cur.met_at = -100.0
			if d.dbg.has("day"): # (for tests: {phase, t, day, calls, sky} set · "g" G · "sky" N)
				if typeof(d.dbg.day) == TYPE_DICTIONARY:
					if d.dbg.day.has("phase"):
						day._begin(str(d.dbg.day.phase))
					for f in ["t", "day", "sky"]:
						if d.dbg.day.has(f):
							day.set(f, d.dbg.day[f])
					if d.dbg.day.has("calls"):
						day.calls_left = int(d.dbg.day.calls)
				elif str(d.dbg.day) == "g": day.wait_on()
				elif str(d.dbg.day) == "sky": day.next_sky()
			if d.dbg.has("fav"):
				favours.dbg(d.dbg.fav)
			if d.dbg.has("fight"):
				fight.dbg(d.dbg.fight)
			if d.dbg.has("trait"): # ({p: {charm: n …}} set · did: [what, who])
				if d.dbg["trait"].has("p"): (traits.data.p as Dictionary).merge(d.dbg["trait"].p, true)
				if d.dbg["trait"].has("sim"): traits.sim(d.dbg["trait"].sim)
				if d.dbg["trait"].has("did"): traits.did(str(d.dbg["trait"].did[0]), str(d.dbg["trait"].did[1]))
			if d.dbg.has("date"):
				dates.dbg(d.dbg.date)
			if d.dbg.has("known"): # (for tests: "k" the list)
				if str(d.dbg.known) == "k": known.toggle()
				elif known.is_open(): known.view.pick(str(d.dbg.known)) # (…or that one in it)
			if d.dbg.has("work"): # (for tests: {job, money, misses} set)
				for f in ["job", "money", "misses", "debt"]:
					if d.dbg.work.has(f):
						work.set(f, d.dbg.work[f])
				if d.dbg.work.has("rush"): # (…rush: machines and arrivals so many times faster · orders: the kinds of the next · leave: that man's patience is out)
					work.orders.rush = float(d.dbg.work.rush)
				if d.dbg.work.has("orders"):
					work.orders.want = (d.dbg.work.orders as Array).duplicate()
				if d.dbg.work.has("pat"):
					for c in work.orders.men:
						if c.id == str(d.dbg.work.pat[0]):
							c.pat = float(d.dbg.work.pat[1])
			if d.dbg.has("course"): # (for tests: "z" back to the start · "x" give up)
				if str(d.dbg.course) == "z": courses.again()
				elif str(d.dbg.course) == "x": courses.stop()
		if typeof(d.get("taken")) == TYPE_ARRAY and rescues:
			rescues.set_taken(d.taken)
		if test_mode and typeof(d.get("dbg")) == TYPE_DICTIONARY and d.dbg.has("bond"):
			bonds.dbg(d.dbg.bond)
		_on_story(d)
		bonds.body(d)
		Bridge.shown = int(story.shown)
		Bridge.end = str(story.tail).right(120)
		Bridge.where = zone
		Bridge.report_pos = false
		Bridge.need_world = false
		return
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


## What she looks like, for her picture in the book.
func hero_face() -> Dictionary:
	var l: Variant = JSON.parse_string(hero_look)
	return l if typeof(l) == TYPE_DICTIONARY else {}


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
			if q.get("free", false):
				break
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
			if native and use_vrm and q.get("free", false) and _npc_file(id) != "": # (someone who came later: a customer, a man on a roof)
				model_queue.append([id, _npc_file(id)])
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
	if bonds and native:
		bonds.tick(dt)
	if menu and menu.on: # (nobody plays yet: the clock stands still, and so does she)
		if sound and native:
			sound.around(zone, str(mood_now.time), str(mood_now.sky) in ["rain", "storm"], dt)
		if hero_fig:
			hero_fig.tick(dt, false, false)
		return
	if rescues and native:
		rescues.tick(dt)
	if fight and native:
		fight.tick(dt)
	if courses and native:
		courses.tick(dt)
	if day and native:
		day.tick(dt)
	if work and native:
		work.tick(dt)
	if known and native:
		known.tick(dt)
	if dates and native:
		dates.tick(dt)
		favours.tick(dt)
	var f := (1.0 if Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP) else 0.0) - (1.0 if Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN) else 0.0)
	var r := (1.0 if Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT) else 0.0) - (1.0 if Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT) else 0.0)
	var typing: bool = (story_input != null and story_input.has_focus()) or (known != null and known.is_open()) or (dates != null and dates.board.is_open()) # (you are writing, or turning the pages of your book: the keys do not walk)
	var running := (Input.is_physical_key_pressed(KEY_SHIFT) or force_run) and not typing
	if running and (f != 0.0 or r != 0.0):
		sneaking = false # (running stands you up)
		strolling = false
	var low := (sneaking or Input.is_physical_key_pressed(KEY_CTRL)) and not typing
	var speed := SNEAK if low else (RUN if running else (STROLL if strolling else WALK))
	if typing:
		f = 0.0
		r = 0.0
	dash_wait = maxf(0.0, dash_wait - dt)
	if native and not seated.is_empty():
		if f != 0.0 or r != 0.0 or jump_buf > 0.0 or walk_to != null or seated.zone != zone: # (walking or jumping gets you up)
			jump_buf = 0.0
			_stand_up()
		else:
			hero.velocity = Vector3.ZERO
			if hero_fig:
				hero_fig.air = 0.0
				hero_fig.crouch = 0.0
				hero_fig.dash = 0.0
				hero_fig.speed = 0.0
				hero_fig.bank = 0.0
				hero_fig.sit = 1.0
				hero_fig.seat = float(seated.h)
				hero_fig.turn_to(heading, dt, 3.0)
				hero_fig.tick(dt, false, false)
			if sound:
				sound.around(zone, str(mood_now.time), str(mood_now.sky) in ["rain", "storm"], dt)
			Bridge.pos = Vector2(hero.position.x / K, hero.position.z / KZ)
			return
	if hero_fig:
		hero_fig.sit = 0.0
	heavy_t = maxf(0.0, heavy_t - dt)
	down_t = maxf(0.0, down_t - dt)
	roll_buf = 0.4 if roll_held and not on_ground else maxf(0.0, roll_buf - dt)
	if heavy_t > 0.0 or down_t > 0.0: # (getting over a landing: you do not move yet)
		f = 0.0
		r = 0.0
		jump_buf = 0.0
		walk_to = null
	if roll_t >= 0.0: # (rolling out of it: on you go, the way you were going)
		roll_t += dt / 0.6
		f = 0.0
		r = 0.0
		jump_buf = 0.0
		if roll_t >= 1.0:
			roll_t = -1.0
	_roof_moment(dt)
	if slide_t >= 0.0:
		slide_t += dt / SLIDE_TIME
		f = 0.0
		r = 0.0
		jump_buf = 0.0
		if slide_t >= 1.0 or not on_ground or not native:
			if on_ground and native and not _headroom(1.2): # (still under it: on you slide)
				slide_t = 0.98
			else:
				slide_t = -1.0
				sneaking = on_ground # (it ends in a crouch)
				go_speed = 1.5
	_body_height(0.9 if slide_t >= 0.0 else (1.15 if sneaking and on_ground else 1.7))
	if pk != "hang": # (W and C on an edge mean something only while you hang from it)
		pk_up = false
		pk_drop = false
	pk_cool = maxf(0.0, pk_cool - dt)
	if pk != "" and not _pk_ok():
		pk = ""
	if pk != "":
		_pk_step(dt, f, r, typing)
		return
	if hero_fig:
		hero_fig.hang = 0.0
		hero_fig.climb = -1.0
		hero_fig.vault = -1.0
		hero_fig.shimmy = 0.0
		hero_fig.wallrun = 0.0
	if fight and native and fight.hero_step(dt, f, r, running, typing): # (a fight is near: she steps, strikes and guards by its rules)
		return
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
				vel = to.normalized() * (clampf(to.length() * 3.0, 6.0, 16.0) if follow != null else speed)
			if follow != null and Time.get_ticks_msec() / 1000.0 - follow_since > 2.5: # (something of this window is in the way: stand where the map says)
				hero.position = follow
				follow = null
	# steering: the way you go turns toward where you steer at a limited rate, so a curve is run as a curve and the
	# body can face the way it moves. Turning right round, you brake and swing about on the spot first.
	var turn_rate := 0.0
	if native and follow == null:
		var want := vel.length()
		# (momentum – what a dash leaves – runs out gently on the ground and not at all in the air)
		var carried := go_speed > CARRY_FROM
		if want < 0.05:
			# (in the air nothing stops you: what speed you left the ground with you keep, but for a little drag)
			go_speed = move_toward(go_speed, 0.0, ((45.0 if not carried else CARRY_DROP) if on_ground else (0.0 if carried else 3.0)) * dt)
			if go_speed <= 0.01:
				go_dir = Vector3.ZERO
		else:
			var to_dir := vel / want
			if go_dir == Vector3.ZERO:
				go_dir = Vector3(sin(heading), 0, cos(heading)) # (from standing: start from the way you face)
			var ang := go_dir.signed_angle_to(to_dir, Vector3.UP)
			var rate := TURN * (0.6 if not on_ground else (0.75 if want > 6.5 else 1.0)) * (1.8 if absf(ang) > 2.0 else 1.0)
			var step := signf(ang) * minf(absf(ang), rate * dt)
			go_dir = go_dir.rotated(Vector3.UP, step).normalized()
			turn_rate = step / maxf(dt, 0.001)
			var brake := clampf(1.0 - (absf(ang) - 0.9) / 1.4, 0.12, 1.0) if on_ground else 1.0
			go_speed = move_toward(go_speed, want * brake, (30.0 if want * brake > go_speed else (42.0 if not carried else (CARRY_DROP if on_ground else 0.0))) * dt)
			heading = atan2(go_dir.x, go_dir.z) # (also while swinging round nearly on the spot)
		vel = go_dir * go_speed
	if test_mode:
		seen_turn = maxf(seen_turn, absf(turn_rate))
		seen_slow = minf(seen_slow, go_speed)
	bank = lerpf(bank, clampf(-turn_rate * vel.length() * 0.011, -0.3, 0.3), minf(1.0, dt * 7.0))
	if roll_t >= 0.0 and native:
		vel = Vector3(sin(heading), 0, cos(heading)) * maxf(go_speed, 5.0)
	if slide_t >= 0.0 and native:
		vel = slide_dir * lerpf(slide_v, 3.5, clampf(slide_t, 0.0, 1.0))
		heading = atan2(slide_dir.x, slide_dir.z)
	if dash_left > 0.0: # a dash: straight on, whatever the keys say
		if dash_dir == Vector3.ZERO:
			dash_dir = vel.normalized() if vel.length() > 0.1 else Vector3(sin(heading), 0, cos(heading))
			walk_to = null
		dash_left -= dt
		vel = dash_dir * DASH
		if dash_left <= 0.0 and native: # (over: what is left of it carries you on)
			go_dir = dash_dir
			go_speed = DASH_CARRY
			heading = atan2(go_dir.x, go_dir.z)
	# a jump (in the game's own town): up with the key, higher while it is held, and down again – onto the ground,
	# or onto whatever is under you (a bench, a crate, a low wall)
	jump_buf = maxf(0.0, jump_buf - dt)
	land_t = maxf(0.0, land_t - dt)
	if native:
		# something low in the way: Space goes over it (or up onto it); at a sprint you go over it without asking
		var soon := false
		if _pk_ok() and on_ground and not typing and pk_cool <= 0.0 and dash_left <= 0.0 and (jump_buf > 0.0 or go_speed > 6.5):
			var lg := _ledge(0.6 + go_speed * 0.15) # (the faster, the sooner)
			var step_up := 0.0 # (from the road, a thing on the pavement is measured from the pavement)
			if zone == "street" and not lg.is_empty():
				step_up = maxf(0.0, Street.height((lg.edge as Vector3).x, (lg.edge as Vector3).z) - hero.position.y) if hero.position.y < 0.0 else 0.0
			if not lg.is_empty() and float(lg.rel) > 0.3 and float(lg.rel) - step_up <= 1.25:
				if bool(lg.thin) and go_speed > 2.5:
					_pk_vault(lg)
					return
				elif jump_buf > 0.0:
					_pk_climb(lg)
					return
			elif lg.is_empty() and jump_buf > 0.0 and go_speed > 3.5: # (Space a step too early before a low wall: she takes that step first)
				var ahead := _ledge(1.4 + go_speed * 0.15)
				if not ahead.is_empty() and bool(ahead.thin) and float(ahead.rel) > 0.3 and float(ahead.rel) <= 1.1:
					jump_buf = maxf(jump_buf, dt * 2.5)
					soon = true
		# running at a wall with nothing in reach of a jump: a step up it, and you reach what is 1.2 m higher
		if jump_buf > 0.0 and on_ground and not typing and _pk_ok() and go_speed > 3.0 and dash_left <= 0.0:
			var fwd := Vector3(sin(heading), 0, cos(heading))
			var at_wall := hero.get_world_3d().direct_space_state.intersect_ray(PhysicsRayQueryParameters3D.create(hero.position + Vector3(0, 1.0, 0), hero.position + Vector3(0, 1.0, 0) + fwd * 0.95, 16))
			if not at_wall.is_empty() and Vector3(at_wall.normal.x, 0, at_wall.normal.z).normalized().dot(fwd) < -0.7:
				var lg3 := _ledge(0.9)
				if lg3.is_empty() or float(lg3.rel) > 2.7:
					vy = KICK_V
					on_ground = false
					jumped = true
					kick_air = true
					coyote = 0.0
					jump_buf = 0.0
					go_speed = 1.2
					fall_top = hero.position.y
					if sound: sound.jump()
		if jump_buf > 0.0 and (on_ground or coyote > 0.0) and not typing and not soon:
			vy = JUMP_V
			on_ground = false
			jumped = true
			if sound: sound.jump()
			jump_buf = 0.0
			coyote = 0.0
			sneaking = false
		if on_ground:
			vy = -2.0 # (pressed onto what you stand on, so that walking off an edge is noticed)
		else:
			if jumped and vy > JUMP_V * JUMP_CUT and not (Input.is_physical_key_pressed(KEY_SPACE) or jump_hold):
				vy = JUMP_V * JUMP_CUT
			vy -= GRAVITY * (1.0 if vy > 0.0 else 1.35) * dt
			vy = maxf(vy, -40.0)
		vel.y = vy
	hero.velocity = vel
	var before := hero.position
	hero.move_and_slide()
	if fight and on_ground:
		fight.hold_in(before)
	if not native:
		hero.position.y = 0.0
		hero.position.x = clampf(hero.position.x, 1.5 * K, 98.5 * K)
		hero.position.z = clampf(hero.position.z, 2.0 * KZ, 98.0 * KZ)
	else: # the street ends where the game's town ends; a room, at its walls
		var rects: Array = (City.WALK + street.walk + street.climb) if zone == "street" else (zones[zone].rects as Array)
		var inside := func(p: Vector3) -> bool:
			for rc in rects:
				if (rc as Rect2).has_point(Vector2(p.x, p.z)):
					return true
			return false
		if not inside.call(hero.position) and inside.call(before):
			if inside.call(Vector3(hero.position.x, 0, before.z)):
				hero.position.z = before.z
			elif inside.call(Vector3(before.x, 0, hero.position.z)):
				hero.position.x = before.x
			else:
				hero.position.x = before.x
				hero.position.z = before.z
		var ground: float = Street.height(hero.position.x, hero.position.z) if zone == "street" else float(zones[zone].y)
		var down := vy <= 0.0
		var landed := false
		if hero.position.y <= ground + 0.001 and down:
			hero.position.y = ground
			landed = true
		elif hero.position.y < ground: # (going up through a step of the ground: stay above it)
			hero.position.y = ground
		elif down and hero.is_on_floor():
			landed = true
		elif down and native and zone == "street" and on_ground and hero.position.y - ground < 0.24 and pk == "": # (down over the kerb: a step, not a fall)
			hero.position.y = ground
			landed = true
		if landed:
			if not on_ground and native:
				var drop := fall_top - hero.position.y
				last_land = ""
				if drop > FALL_BAD and roll_buf <= 0.0:
					last_land = "bad"
					down_t = 1.3 + DOWN_RISE
					go_speed = 0.0
					if favours: favours.fell()
				elif drop > FALL_BAD:
					last_land = "heavy"
					heavy_t = 0.5
					go_speed = 0.0
				elif drop > FALL_HEAVY and roll_buf > 0.0:
					last_land = "roll"
					roll_t = 0.0
					go_dir = Vector3(sin(heading), 0, cos(heading))
					go_speed = maxf(go_speed, 5.0)
				elif drop > FALL_HEAVY:
					last_land = "heavy"
					heavy_t = 0.45
					go_speed = 0.0
			if not on_ground and sound and vy < -2.5:
				sound.land(-vy)
			if not on_ground and vy < -5.0:
				land_t = 0.2
			on_ground = true
			jumped = false
			coyote = COYOTE
			fall_top = hero.position.y
		else:
			if on_ground: # (walked off an edge)
				vy = 0.0
			on_ground = false
			fall_top = maxf(fall_top, hero.position.y)
			coyote = maxf(0.0, coyote - dt)
	if on_ground:
		kick_air = false
	wr_cool = maxf(0.0, wr_cool - dt)
	# in the air beside a wall, at a run, Space held: along the wall
	# (at a sprint or with momentum – at an ordinary run a jump by a wall is a jump; and not where there is an edge to catch)
	if _pk_ok() and pk == "" and not on_ground and wr_cool <= 0.0 and go_speed > 6.0 and vy > -5.0 and not kick_air and dash_left <= 0.0 \
			and (Input.is_physical_key_pressed(KEY_SPACE) or jump_hold) and go_dir.length() > 0.5 and _ledge(1.2, true).is_empty():
		var dir := go_dir.normalized()
		var sp2 := hero.get_world_3d().direct_space_state
		for side in [-1.0, 1.0]:
			var out_dir: Vector3 = Vector3(-dir.z, 0, dir.x) * side
			var wall := sp2.intersect_ray(PhysicsRayQueryParameters3D.create(hero.position + Vector3(0, 1.0, 0), hero.position + Vector3(0, 1.0, 0) + out_dir * 1.1, 16))
			var low_wall := sp2.intersect_ray(PhysicsRayQueryParameters3D.create(hero.position + Vector3(0, 0.25, 0), hero.position + Vector3(0, 0.25, 0) + out_dir * 1.1, 16))
			if wall.is_empty() or low_wall.is_empty() or absf((wall.normal as Vector3).y) > 0.3:
				continue
			var wn := Vector3(wall.normal.x, 0, wall.normal.z).normalized()
			if absf(wn.dot(dir)) > 0.55:
				continue
			pk = "wallrun"
			wr_n = wn
			wr_dir = (dir - wn * dir.dot(wn)).normalized()
			wr_side = side
			wr_t = 0.0
			if traits: traits.did("wall")
			wr_speed = maxf(go_speed, 6.5)
			walk_to = null
			follow = null
			if sound: sound.jump()
			break
	# in the air at an edge within reach of the hands: they catch it
	if _pk_ok() and pk == "" and not on_ground and (vy < 3.0 or kick_air) and pk_cool <= 0.0 and dash_left <= 0.0:
		var lg2 := _ledge(0.6, true)
		if not lg2.is_empty() and float(lg2.rel) >= 0.9 and float(lg2.rel) <= 1.5:
			_pk_grab(lg2)
	var moved := (hero.position - before) / maxf(dt, 0.001)
	moved.y = 0.0
	var moving := moved.length() > 0.6
	if moving:
		heading = atan2(moved.x, moved.z)
		if (drag.is_empty() or not drag.get("moved", false)) and not (fight and fight.on()):
			yaw += sin(angle_difference(yaw, atan2(moved.x, -moved.z))) * (1.2 if absf(r) < 0.1 else 0.3) * dt # (steering sideways, the camera hardly follows: you would run in circles)
	elif walk_to != null and Vector2(vel.x, vel.z).length() > 1.2 and absf(turn_rate) < 0.5:
		walk_to = null # (a wall: stop pushing)
	if sound:
		if moving and on_ground and dash_left <= 0.0:
			sound.walked(moved.length() * dt, moved.length(), low)
		sound.around(zone, str(mood_now.time), str(mood_now.sky) in ["rain", "storm"], dt)
	if hero_fig:
		hero_fig.air = 0.0 if on_ground or not native else 1.0
		hero_fig.rise = clampf(vy / JUMP_V, -1.0, 1.0) if not on_ground else 0.0
		hero_fig.land = 1.0 if heavy_t > 0.0 else clampf(land_t / 0.2, 0.0, 1.0)
		hero_fig.down = 1.0 if down_t > DOWN_RISE else 0.0
		hero_fig.rise_up = 1.0 - down_t / DOWN_RISE if down_t > 0.0 and down_t <= DOWN_RISE else -1.0
		hero_fig.plunge = 1.0 if not on_ground and native and fall_top - hero.position.y > 4.0 and roll_buf <= 0.0 else 0.0
		hero_fig.roll = roll_t
		hero_fig.slide = slide_t
		hero_fig.crouch = 1.0 if low and dash_left <= 0.0 and on_ground else 0.0
		hero_fig.dash = 1.0 if dash_left > 0.0 else 0.0
		hero_fig.speed = moved.length()
		hero_fig.bank = bank if on_ground else 0.0
		hero_fig.turn_to(heading, dt, 3.0)
		hero_fig.tick(dt, moving and on_ground, moved.length() > 3.4)
	Bridge.pos = Vector2(hero.position.x / K, hero.position.z / KZ)
	Bridge.report_pos = follow == null and not native


func _process(dt: float) -> void:
	var now := Time.get_ticks_msec() / 1000.0
	# the camera
	# (it follows a jump a little behind, so that the picture does not jolt)
	var eye := hero.position.y + 1.55
	var py := eye if absf(pivot.position.y - eye) > 6.0 or not native else lerpf(pivot.position.y, eye, minf(1.0, dt * 9.0))
	pivot.position = Vector3(hero.position.x, py, hero.position.z)
	# (up on things and hanging from them, it stands back and higher, to show the edge and the gap ahead)
	var high := native and level == "town" and have_town and zone == "street" and (pk in ["hang", "climb"] or hero.position.y - Street.height(hero.position.x, hero.position.z) > 2.0)
	cam_extra = lerpf(cam_extra, 1.0 if high else 0.0, minf(1.0, dt * 2.5))
	pivot.rotation = Vector3(-pitch - 0.1 * cam_extra, -yaw, 0)
	arm.spring_length = dist + 1.8 * cam_extra
	if fight and native: # (it opens a little, so that both of them are in the picture; it does not turn)
		pivot.position += fight.cam_look(dt)
		arm.spring_length += fight.cam_out(dt)
	arm.collision_mask = 16 if zone == "street" and native else 1 # (out of doors only the houses stop the camera, not every rail and duct)
	rain.position = cam.global_position + Vector3(0, 13, 0)
	# everyone else
	if roam and native:
		roam.tick(dt)
	for id in people:
		var a: Dictionary = people[id]
		if fight and fight.owns(str(id)):
			fight.show(str(id), a, dt)
			continue
		var node: Node3D = a.node
		var to: Vector3 = (a.t as Vector3) - node.position
		var dd := to.length()
		var with_you: bool = a.q.get("withYou", false)
		var speed := clampf(dd * 2.2, 2.5, 13.0) if with_you else 2.6
		var pace: float = float(a.get("pace", 0.0))
		if pace <= 0.0 and roam and native:
			pace = roam.pace(str(id))
		if pace > 0.0:
			speed = pace
		if dd > 40.0:
			node.position = a.t
		elif dd > 0.08:
			node.position += to / dd * minf(dd, speed * dt)
			a.face = atan2(to.x, to.z)
		var walking := dd > 0.12
		var to_me := hero.position - node.position
		if not walking and to_me.length() < 6.5 and not with_you:
			a.face = atan2(to_me.x, to_me.z)
		if a.has("pose") and not walking: # (a customer sitting down)
			a.face = float(a.pose.face)
		if a.fig and a.has("pace"):
			(a.fig as Figure).sit = 1.0 if a.has("pose") and not walking else 0.0
			(a.fig as Figure).seat = float(a.pose.h) if a.has("pose") else 0.45
		if a.fig:
			(a.fig as Figure).speed = pace if pace > 0.0 and walking else -1.0
			(a.fig as Figure).turn_to(a.face, dt, 0.7)
			(a.fig as Figure).tick(dt, walking, speed > 6.0 and walking)
		var nm := node.get_node_or_null("Name") as Label3D
		if nm:
			nm.no_depth_test = native and near_kind == "npc" and near_id == str(id) # (whom E is about: no lantern hides his name)
			nm.visible = to_me.length() < (42.0 if (a.q.get("foe", false) or a.q.get("goal", false) or with_you) else 17.0) and not (fight and fight.on())
		var mark := node.get_node_or_null("Mark") as Label3D
		if mark:
			mark.position.y = 2.7 + sin(now * 3.0) * 0.1
			mark.visible = not (fight and fight.on())
	if sound and native and fight:
		sound.others(people, fight.owns)
	if town.portal_ring:
		town.portal_ring.rotation.y = now * 0.9
	if native:
		_process_native(now)
		return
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


func _process_native(now: float) -> void:
	_models_step()
	_near()
	var pr := hud.prompt as Label
	var text := ""
	if near_kind == "npc" and people.has(near_id):
		text = "E · Talk to " + str(people[near_id].q.get("n", ""))
		if not near_act.is_empty() and not near_act.has("no"):
			text = "E · " + str(near_act.label)
		if near_id == Dates.ID and dates:
			text = dates.prompt()
		if work and work.orders.refused(near_id) != "":
			text = work.orders.refused(near_id)
	elif near_kind == "seat":
		text = "E · Stand up" if not seated.is_empty() else ("E · Sit down" if dates == null or not dates.bench(near_seat) else "E · Sit down with %s" % dates.n.get_slice(" ", 0))
	if fight and fight.gang.prompt() != "":
		text = fight.gang.prompt()
	elif fight and (fight.on() or fight.gang.facing()):
		text = ""
	if pk == "hang":
		text = "W · Climb up     A D · Along it     Space · Jump off     C · Let go"
	elif not near_act.is_empty() and not near_act.has("no"):
		text = "E · " + str(near_act.label)
	elif near_kind == "spot":
		text = day.bed_label() if day and str(near_spot.id) == "home.bed" else str(near_spot.label)
		if str(near_spot.kind) == "job" and work:
			text = work.desk_label(str(near_spot.place))
		elif favours and favours.label(near_spot) != "":
			text = favours.label(near_spot)
		elif dates and dates.waits(str(near_spot.id)):
			text = "Wait for %s" % dates.n.get_slice(" ", 0)
		elif favours and favours.on_house(str(near_spot.id)) != "":
			text = (text if dates.label(near_spot) == "" else dates.label(near_spot)) + "  (on the house)"
		elif dates and dates.label(near_spot) != "":
			text = dates.label(near_spot)
			if not dates.by_him and Work.PRICES.has(str(near_spot.id)):
				text += "  (%s)" % Work.yen(2 * int(Work.PRICES[str(near_spot.id)]))
		elif work and Work.PRICES.has(str(near_spot.id)):
			text += "  (%s)" % Work.yen(int(Work.PRICES[str(near_spot.id)]))
		if str(near_spot.kind) == "exit" and work and work.on_shift():
			text += " (ends your shift)"
	if text == "" and near_act.has("no"):
		text = str(near_act.no)
	if dates and pk == "" and seated.is_empty() and dates.hint() != "" and not (near_act.has("no") or (not near_act.is_empty() and near_kind == "spot")):
		text += ("      " if text != "" else "") + dates.hint()
	elif dates and not seated.is_empty() and dates.st in ["on", "answer"]:
		text += "      " + dates.hint()
	if (dates and dates.board.is_open()) or (fight and fight.on()):
		text = ""
	var night: bool = mood_now.time in ["night", "dusk"]
	for id in people: # (some are only there after dark)
		if folk.get(id, {}).get("night", false):
			(people[id].node as Node3D).visible = night
		if known and known.hidden.has(id): # (somewhere else just now: at your counter, or up on a roof)
			(people[id].node as Node3D).visible = false
	pr.visible = text != "" and not story_input.has_focus()
	if pr.visible and pr.text != text:
		pr.text = text
		pr.reset_size()
	_pic_show()
	if rescues:
		rescues.mark(cam, story_panel.visible)
	if courses:
		courses.hud(cam, story_panel.visible)
	pr.position.x = (get_viewport().get_visible_rect().size.x - (560.0 if story_panel.visible else 0.0)) / 2.0 - pr.size.x / 2.0
	var hl := hud.hint as Label
	var linked := Bridge.is_linked()
	var said := ""
	hl.visible = not linked or not story.ready or now < flash_until
	if now < flash_until:
		said = flash_text
	elif not Bridge.listening:
		said = "This window is already open somewhere else (or another program uses its door, port 47811)."
	elif not linked:
		said = "NovelAI's page does not answer – is its tab still open? It connects again by itself." if Bridge.ever else "Not connected yet – open your story in NovelAI."
	elif not story.ready:
		said = "Connected, but the story's ✍️ Your turn box is not there: open a story with the Story Illustrator script and keep its panel open."
	var vw: float = get_viewport().get_visible_rect().size.x
	if hl.visible:
		_say_at_top(hl, said, (vw - 574.0) if story_panel.visible else vw)
	if test_mode:
		Bridge.dbg_state["hint"] = hl.text if hl.visible else ""
		Bridge.dbg_state["box"] = [hl.size.x, hl.size.y, hl.position.y]
	(hud.status as Label).visible = false
	if story.waiting and now - float(story.since) > 150.0 and not (linked and story.get("busy", false)):
		story.waiting = false
		_story_add("[color=#ff9a8a]Nothing came back from NovelAI – look at the story page in the browser.[/color]")
	story_wait.visible = story.waiting
	if story.waiting:
		free_at = _now_s()
	story_more.visible = story.get("stalled", false) and linked
	town.visible = true
	people_root.visible = true
	hero.visible = true


func _unhandled_input(e: InputEvent) -> void:
	if menu and menu.on and not (e is InputEventKey and e.physical_keycode == KEY_F11):
		return
	if known and known.is_open() and known.view.key(e):
		return
	if dates and dates.board.key(e):
		return
	if e is InputEventKey and e.pressed and not e.echo:
		match e.physical_keycode:
			KEY_E:
				if native:
					if known and known.is_open():
						known.toggle()
					_act()
				elif level == "town" and map_open:
					Bridge.push({"t": "use"})
			KEY_SPACE:
				if native and not (story_input and story_input.has_focus()):
					if not (fight and fight.space()):
						jump_buf = JUMP_BUFFER
				elif level == "town" and map_open:
					_dash()
			KEY_MINUS, KEY_EQUAL, KEY_0:
				if native and sound and not (story_input and story_input.has_focus()):
					match e.physical_keycode:
						KEY_MINUS: sound.volume = maxf(0.0, snappedf(sound.volume - 0.1, 0.1))
						KEY_EQUAL: sound.volume = minf(1.0, snappedf(sound.volume + 0.1, 0.1))
						KEY_0: sound.muted = not sound.muted
					if e.physical_keycode in [KEY_MINUS, KEY_EQUAL]:
						sound.muted = false
					sound.keep()
					_flash("Sound: off." if sound.muted else "Sound: %d %%" % int(round(sound.volume * 100.0)), 1.8)
			KEY_ALT:
				if native and not (story_input and story_input.has_focus()):
					strolling = not strolling
					_flash("Walking pace. Alt again (or Shift) runs." if strolling else "Running pace again.", 2.5)
			KEY_Q:
				if level == "town" and (native or map_open) and not (story_input and story_input.has_focus()):
					_dash()
			KEY_C:
				if pk == "hang" and not (story_input and story_input.has_focus()):
					pk_drop = true
				elif native and not on_ground and not (story_input and story_input.has_focus()):
					roll_buf = 0.4
				elif native and on_ground and go_speed > 4.0 and slide_t < 0.0 and pk == "" and not sneaking and not (story_input and story_input.has_focus()):
					_slide_begin()
				elif native and sneaking and not _headroom(1.7):
					pass # (no room to stand up here)
				elif level == "town" and (native or map_open) and not (story_input and story_input.has_focus()):
					sneaking = not sneaking
					_flash("Sneaking: crouched and slow. C again (or running) stands you up." if sneaking else "Standing again.", 2.5)
			KEY_T:
				if native:
					_story_open()
					story_input.grab_focus()
					get_viewport().set_input_as_handled()
			KEY_M:
				if native:
					_pick_models()
			KEY_R:
				if native and rescues and not story_input.has_focus() and not (fight and fight.act == "down"):
					rescues.toggle()
			KEY_K:
				if native and known and not story_input.has_focus():
					known.toggle()
			KEY_H:
				if native and not story_input.has_focus():
					_help((hud.help as Label).text == KEYS)
			KEY_F:
				if native and dates and not story_input.has_focus() and pk == "" and not (known and known.is_open()) and not (fight and fight.on()):
					dates.open_menu()
			KEY_G:
				if native and day and not story_input.has_focus():
					day.wait_on()
			KEY_Z:
				if native and courses and courses.running() and not story_input.has_focus():
					courses.again()
			KEY_X:
				if native and courses and courses.running() and not story_input.has_focus():
					courses.stop()
			KEY_P:
				if native and not story_input.has_focus():
					_pic_cycle()
			KEY_V:
				if native and not story_input.has_focus(): # the simple people, or the .vrm models of the folder
					# three ways round: your model only → everyone's models → the simple figures for all
					if use_hero and not use_vrm: use_vrm = true
					elif use_vrm:
						use_vrm = false
						use_hero = false
					else: use_hero = true
					var cfg := ConfigFile.new()
					cfg.set_value("models", "dir", models_dir)
					cfg.set_value("models", "hero", use_hero)
					cfg.set_value("models", "vrm", use_vrm)
					cfg.save("user://lantern_street.cfg")
					var keep := hero.position
					var z := zone
					_start_native()
					hero.position = keep
					if z != zone:
						zone = z
						_zone_changed()
					_flash("Models: everyone who has a file in your folder." if use_vrm else ("Models: only yours (Hero.glb / Protagonist.glb / your name); the people stay simple." if use_hero else "Models: none, everyone is a simple figure."), 4.0)
			KEY_TAB:
				if native:
					story_panel.visible = not story_panel.visible
			KEY_ESCAPE:
				if native:
					var wrote := story_input.has_focus()
					story_input.release_focus()
					if known and known.is_open():
						known.toggle()
					elif pic_mode == 2:
						_pic_cycle(1)
					elif not wrote:
						menu.open()
				else:
					Bridge.push({"t": "close"})
			KEY_N:
				if native: # the hour and the weather of the game's street, by hand
					if not story_input.has_focus(): # the weather of the game's street, by hand (the hour is the clock's)
						day.next_sky()
				else:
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
			var blow: bool = fight != null and native and e.pressed and fight.press(e.button_index)
			if fight and not e.pressed:
				fight.release(e.button_index)
			if blow and not drag.is_empty() and Input.is_mouse_button_pressed(drag.button) and drag.button != e.button_index: # (a punch while the guard is up: the camera goes on turning with the button that turns it)
				return
			if not e.pressed and drag.has("fight") and drag.button != e.button_index:
				return
			if e.pressed:
				drag = {"at": e.position, "yaw": yaw, "pitch": pitch, "moved": false, "button": e.button_index}
				if blow:
					drag["fight"] = true
			elif not drag.is_empty():
				var was := drag
				drag = {}
				if not was.moved and was.button == MOUSE_BUTTON_LEFT and not was.has("fight"):
					_click(e.position)
	elif e is InputEventMouseMotion and not drag.is_empty():
		var dv: Vector2 = e.position - (drag.at as Vector2)
		if not drag.moved and absf(dv.x) + absf(dv.y) < 6.0:
			return
		if fight and drag.button == MOUSE_BUTTON_LEFT and absf(dv.x) + absf(dv.y) > 12.0:
			fight.dragged()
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
	if native:
		var p0: Vector3 = hit.position
		if c.has_meta("tile") and town.doors.has(c.get_meta("tile")):
			p0 = town.doors[c.get_meta("tile")]
		elif c.has_meta("npc"):
			p0 = (c as Node3D).position + ((hero.position - (c as Node3D).position).normalized() * 1.6)
		walk_to = Vector3(p0.x, 0, p0.z)
		follow = null
		return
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
