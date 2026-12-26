extends RefCounted
## Plays with real keys on a real window and keeps pictures of it (main.gd: --play=FOLDER; the clock is fixed by --fixed-fps).
var g: Node
var dir := ""
var i := 0


func key(k: Key, down: bool) -> void:
	var e := InputEventKey.new()
	e.physical_keycode = k
	e.keycode = k
	e.pressed = down
	Input.parse_input_event(e)


func hold(keys: Array, secs: float, until := Callable()) -> bool:
	for k in keys:
		key(k, true)
	var t := 0.0
	var done := false
	while t < secs and not done:
		await g.get_tree().process_frame
		t += 1.0 / 30.0
		i += 1
		done = until.is_valid() and until.call()
		if i % (1 if g.args.has("jump") else 3) != 0:
			continue
		await RenderingServer.frame_post_draw
		g.get_viewport().get_texture().get_image().save_jpg("%s/f%04d.jpg" % [dir, i], 0.9)
	for k in keys:
		key(k, false)
	return done or not until.is_valid()


func say(ok: bool, t: String) -> void:
	print("ok      " if ok else "NOT OK  ", t, "   (x %d y %d z %d %s, frame %d)" % [g.hero.x, g.hero.y, g.hero.z, g.hero.state, i])


func play(main: Node, folder: String) -> void:
	g = main
	dir = folder
	var h: Hero = g.hero
	if g.args.has("jump"): # only a run and a jump to the right from where --at puts her: --jump=x where she leaves the ground
		await hold([KEY_D, KEY_SHIFT], 3.0, func(): return h.x >= float(g.args.jump))
		await hold([KEY_D, KEY_SHIFT, KEY_SPACE], 0.4)
		await hold([KEY_D, KEY_SHIFT], 0.8)
		g.get_tree().quit()
		return
	await hold([], 1.0)
	await hold([KEY_N], 0.1)
	await hold([], 1.8)
	say(g.night > 0.99, "N makes it night")
	await hold([KEY_A], 0.2)
	await hold([KEY_E], 0.1)
	say(g.ui._line.text != "", "E by Marcus: " + g.ui._line.text)
	await hold([KEY_S], 0.2)
	say(await hold([KEY_D], 3.0, func(): return h.x >= 1199.0), "walks right to the ladder")
	say(await hold([KEY_W, KEY_SHIFT], 4.0, func(): return h.z >= 86.0 and h.state == "ground"), "climbs the ladder")
	await hold([KEY_W], 0.35)
	await hold([KEY_A], 0.5)
	say(await hold([KEY_D, KEY_SHIFT], 1.5, func(): return h.x > 1198.0), "runs at the gap")
	await hold([KEY_D, KEY_SHIFT, KEY_SPACE], 0.9)
	say(h.z > 123.0, "jumps, catches the edge of Tanuki Books")
	await hold([KEY_S], 0.4) # (round the box on that roof)
	say(await hold([KEY_D, KEY_SHIFT], 2.0, func(): return h.x > 1392.0), "runs over the roof")
	await hold([KEY_D, KEY_SHIFT, KEY_SPACE], 1.0)
	say(absf(h.z - 80.0) < 1.0, "down to Mimasu Mart")
	await hold([KEY_S], 0.9)
	say(h.z == 80.0, "walking stops at the edge")
	await hold([KEY_S, KEY_SHIFT], 1.0)
	say(h.z < 45.0, "running goes over it")
	await hold([], 0.6)
	await hold([KEY_ESCAPE], 0.1)
	await hold([], 0.3)
	say(g.ui.open, "Esc opens the menu")
	await hold([KEY_ESCAPE], 0.1)
	say(not g.ui.open, "Esc closes it")
	await hold([KEY_N], 0.1)
	await hold([], 1.7)
	say(g.night < 0.01, "N makes it day")
	g.get_tree().quit()
