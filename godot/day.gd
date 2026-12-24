class_name DayCycle
extends Node
## The game's own clock. A day has three parts: the morning (for work), the afternoon (free), the night (when
## people up on the roofs call for help). The sky moves by itself inside a part; going from one part to the next
## is mostly yours to do – G while sitting lets the time pass, and your bed ends the night. The story is told the
## day, its part and the weather with every turn; it does not set them.

const WEEK := ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
const LONG := {"morning": 360.0, "afternoon": 480.0, "night": 840.0} # how long a part lasts by itself (seconds)
const SKIES := [["clear", 62], ["rain", 22], ["fog", 10], ["storm", 6]]

var g: Node
var day := 1
var phase := "morning"
var t := 0.0                   # seconds into this part
var sky := "clear"
var calls_left := 0            # tonight: how many more will call
var calls_made := 0
var night := {"met": 0, "missed": 0}
var quiet_said := false
var frozen := false            # (for pictures and tests: the hour stands still)
var label: Label
var fade: ColorRect
var _tick := 0.0
var _rng := RandomNumberGenerator.new()


func setup(game: Node, hud_root: Control) -> void:
	g = game
	_rng.randomize()
	label = Label.new()
	label.add_theme_font_size_override("font_size", 17)
	label.add_theme_stylebox_override("normal", g._panel(Color(0.05, 0.07, 0.11, 0.8)))
	label.mouse_filter = Control.MOUSE_FILTER_IGNORE
	label.position = Vector2(12, 12)
	hud_root.add_child(label)
	fade = ColorRect.new()
	fade.color = Color(0, 0, 0, 0)
	fade.set_anchors_preset(Control.PRESET_FULL_RECT)
	fade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud_root.add_child(fade)
	load_state()


func _file() -> String:
	return "user://lantern_days.cfg"


func _who() -> String:
	return str(g.hero_name) if str(g.hero_name) != "" else "-"


## Where this protagonist's days stand (kept from one session to the next, under her name).
func load_state() -> void:
	var s: Variant = g.saves.part("days")
	if typeof(s) != TYPE_DICTIONARY and g.saves.old_files:
		var cfg := ConfigFile.new()
		if cfg.load(_file()) == OK:
			s = cfg.get_value("days", _who(), {})
	take(s if typeof(s) == TYPE_DICTIONARY else {})


func kept() -> Dictionary:
	return {"day": day, "phase": phase, "t": t, "sky": sky, "calls_left": calls_left, "calls_made": calls_made}


func take(s: Dictionary) -> void:
	day = 1
	phase = "morning"
	t = 0.0
	sky = "clear"
	calls_left = 0
	calls_made = 0
	night = {"met": 0, "missed": 0}
	quiet_said = false
	if s.has("day"):
		day = maxi(1, int(s.day))
		phase = str(s.get("phase", "morning")) if LONG.has(str(s.get("phase", "morning"))) else "morning"
		t = float(s.get("t", 0.0))
		sky = str(s.get("sky", "clear"))
		calls_left = int(s.get("calls_left", 0))
		calls_made = int(s.get("calls_made", 0))


func _save() -> void:
	if g.saves.keep("days", kept()) or g.test_mode:
		return
	var cfg := ConfigFile.new() # (no story is known: under her name)
	cfg.load(_file())
	cfg.set_value("days", _who(), kept())
	cfg.save(_file())


func weekday() -> String:
	return WEEK[(day - 1) % 7]


func day_off() -> bool:
	return (day - 1) % 7 == 6


func _draw_sky() -> void:
	var roll := _rng.randi() % 100
	var acc := 0
	for s in SKIES:
		acc += int(s[1])
		if roll < acc:
			sky = str(s[0])
			return
	sky = "clear"


## N: the weather by hand (the hour is the clock's).
func next_sky() -> void:
	var names: Array = ["clear", "rain", "fog", "storm", "snow"]
	sky = names[(names.find(sky) + 1) % names.size()]
	g._flash("Weather: %s." % sky, 2.5)
	_show()
	_save()


## What the sky looks like just now: an hour of the day, on its way to the next one.
func mood() -> Dictionary:
	var k: float = clampf(t / float(LONG[phase]), 0.0, 1.0)
	match phase:
		"morning":
			if t < 100.0:
				return {"time": "dawn", "to": "day", "k": smoothstep(0.0, 1.0, t / 100.0), "sky": sky}
			return {"time": "day", "sky": sky}
		"afternoon":
			if k < 0.5:
				return {"time": "day", "sky": sky}
			if k < 0.82:
				return {"time": "day", "to": "dusk", "k": smoothstep(0.0, 1.0, (k - 0.5) / 0.32), "sky": sky}
			return {"time": "dusk", "to": "night", "k": smoothstep(0.0, 1.0, (k - 0.82) / 0.18), "sky": sky}
	if k > 0.9:
		return {"time": "night", "to": "dawn", "k": smoothstep(0.0, 1.0, (k - 0.9) / 0.1), "sky": sky}
	return {"time": "night", "sky": sky}


func part_name() -> String:
	if phase == "afternoon" and t / float(LONG.afternoon) > 0.7:
		return "evening"
	return phase


## For the story, with every turn: which day it is, which part of it, what the weather is like.
func line() -> String:
	var w: String = {"clear": "the sky is clear", "rain": "it is raining", "fog": "fog hangs in the street", "storm": "a storm is over the town", "snow": "it is snowing"}.get(sky, "the sky is clear")
	var part := part_name()
	return "It is the %s of day %d, a %s; %s.%s" % [("late " if part == "night" and t / float(LONG.night) > 0.6 else "") + part, day, weekday(),
		w, " It is her day off." if day_off() and phase != "night" else ""]


func _show() -> void:
	label.text = "Day %d · %s · %s · %s" % [day, weekday(), part_name().capitalize(), sky]
	if g.work:
		label.text += " · " + g.work.purse()
	label.reset_size()
	g._apply_mood({"mood": mood()})


func _begin(p: String) -> void:
	if phase == "morning" and p != "morning" and g.work: # (the morning is over: a shift ends, a missed one is told)
		var w: Work = g.work
		phase = p # (so that the end of a shift does not come back here)
		w.morning_over()
	phase = p
	t = 0.0
	if p == "night":
		calls_left = _rng.randi_range(1, 3)
		calls_made = 0
		night = {"met": 0, "missed": 0}
		quiet_said = false
		if g.rescues:
			g.rescues.wait = _rng.randf_range(45.0, 90.0)
		g._flash("Night has come. If someone up on the roofs needs help, you will hear the whistle.", 6.0)
	elif p == "afternoon":
		g._flash("The afternoon is yours.", 4.0)
	_save()
	_show()


## Tonight someone may still call (asked by the rescues before they let anyone call).
func can_call() -> bool:
	return phase == "night" and calls_left > 0 and t < float(LONG.night) * 0.85


func called() -> void:
	calls_left -= 1
	calls_made += 1
	_save()


## One of tonight's calls is over ("met" or "missed").
func call_over(how: String) -> void:
	night[how] = int(night.get(how, 0)) + 1
	if g.rescues:
		g.rescues.wait = _rng.randf_range(60.0, 180.0)


## G, sitting somewhere: let the time pass until the next part of the day.
func wait_on() -> void:
	if (g.courses and g.courses.running()) or g.dates.busy():
		return
	if phase == "night":
		g._flash("At night the time passes in your bed: go home and sleep.", 4.0)
		return
	if g.seated.is_empty() and g.zone != "home":
		g._flash("Sit down somewhere (or be at home) to let the time pass: G then.", 4.0)
		return
	_blink(func(): _begin("afternoon" if phase == "morning" else "night"))


func bed_label() -> String:
	return "E · Sleep until morning" if phase == "night" else ("E · Rest until the afternoon" if phase == "morning" else "E · Rest until night")


## E at your bed.
func bed() -> void:
	if g.dates.busy():
		return
	if phase != "night":
		_blink(func(): _begin("afternoon" if phase == "morning" else "night"))
		return
	if g.story.waiting and Bridge.is_linked():
		g._flash("The story is still being written – a moment, then E again.", 3.0)
		return
	var left := ""
	if g.rescues and not g.rescues.cur.is_empty() and g.rescues.cur.st == "calling": # (someone was still calling: he is left to himself)
		left = " When she lay down, %s was still calling for help from %s; she did not go." % [g.rescues.cur.n, str(g.rescues.cur.on if g.rescues.cur.kind != "lost" else "the street in front of " + str(g.rescues.cur.place))]
		g.rescues.drop_unanswered()
	var told := "Tonight nobody called for help." if calls_made == 0 else "Tonight %d %s for help from the roofs: she went to %d, and %d went unanswered.%s" % [calls_made, "man called" if calls_made == 1 else "men called", _went(), int(night.missed), _beaten()]
	var next_day := day + 1
	var about := "%s%s She sleeps now. The night is over; what the story tells next is the morning of day %d, a %s." % [told, left, next_day, WEEK[(next_day - 1) % 7]]
	g._turn("do", "Go to bed.", "lie down in her own bed at home and sleep until morning", about)
	_blink(func(): _morning())


func _morning() -> void:
	day += 1
	calls_left = 0
	_draw_sky()
	phase = "night" # (a new morning, not the end of one)
	_begin("morning")
	if g.work:
		g.work.new_day()
	g._flash("Day %d, %s.%s" % [day, weekday(), " Your day off." if day_off() else ""], 5.0)
	g._morning_save()


## Those she came to tonight, also where she lost the fight for him.
func _went() -> int:
	return int(night.met) + int(night.get("lost", 0))


func _beaten() -> String:
	var n := int(night.get("lost", 0))
	var took := int(night.get("robbed", 0)) # (with nothing on her there was nothing to take)
	var how := "beaten and robbed" if took == n else ("beaten" if took == 0 else "beaten, and robbed on %s of them" % ("one" if took == 1 else str(took)))
	return "" if n == 0 else " On one of the roofs she was %s." % how if n == 1 else " On %d of the roofs she was %s." % [n, how]


## The picture goes dark for a moment while the time passes.
func _blink(then: Callable) -> void:
	if g.test_mode and not OS.get_cmdline_user_args().has("--fade"):
		then.call()
		return
	var tw := create_tween()
	tw.tween_property(fade, "color:a", 1.0, 0.45)
	tw.tween_callback(then)
	tw.tween_interval(0.35)
	tw.tween_property(fade, "color:a", 0.0, 0.7)


## Every step of the game.
func tick(dt: float) -> void:
	if frozen or (g.courses and g.courses.running()): # (a run against the clock: the day waits)
		return
	if not (g.work and g.work.on_shift() and g.work.orders.telling()): # (in a shift the clock waits while the story is written)
		t += dt * (g.dates.pace() if g.dates else 1.0)
	_tick -= dt
	if _tick <= 0.0:
		_tick = 0.5
		_show()
	if g.dates and g.dates.st in ["on", "answer"] and t >= float(LONG[phase]): # (nobody is sent home in the middle of it; but not for ever)
		if t < float(LONG[phase]) + 150.0:
			return
		g.dates.late()
	if phase == "night":
		var busy: bool = g.rescues != null and not g.rescues.cur.is_empty()
		if not quiet_said and calls_left <= 0 and calls_made > 0 and not busy:
			quiet_said = true
			g._flash("The street has gone quiet. Home now, and to bed.", 7.0)
		if t >= float(LONG.night) and not busy and not (g.story.waiting and Bridge.is_linked()):
			# (no bed tonight: the morning comes all the same, and the story hears of it)
			var next_day := day + 1
			g._turn("do", "Stay up until morning.", "stay out all night without sleeping, until it gets light",
				"She never went to bed. Tonight %d called for help from the roofs: she went to %d, and %d went unanswered.%s It is now the morning of day %d, a %s; how tired she is and what that does to her day is for the story to say." % [calls_made, _went(), int(night.missed), _beaten(), next_day, WEEK[(next_day - 1) % 7]])
			_morning()
	elif t >= float(LONG[phase]):
		if phase == "morning" and g.work and g.work.on_shift() and t < float(LONG.morning) + 240.0: # (a shift that is on is given time to end)
			return
		_begin("afternoon" if phase == "morning" else "night")


## (for tests)
func state() -> Dictionary:
	return {"day": day, "wd": weekday(), "phase": phase, "part": part_name(), "t": snappedf(t, 0.1), "sky": sky, "calls": calls_left, "made": calls_made,
		"met": int(night.met), "missed": int(night.missed), "lost": int(night.get("lost", 0)), "quiet": quiet_said, "label": label.text, "line": line(), "off": day_off()}
