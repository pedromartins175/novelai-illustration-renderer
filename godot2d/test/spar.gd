extends RefCounted
## Fights without a picture: how often does each kind of player win? godot --headless --path godot2d -- --spar[=fights each]
const DT := 1.0 / 120.0
var city: City
var rng := RandomNumberGenerator.new()


func men(kinds: Array, h: Dictionary) -> Array:
	var out: Array = []
	for i in kinds.size():
		var f := Fight.Foe.new()
		f.kind = kinds[i]
		f.id = kinds[i] + "1"
		f.x = lerpf(h.x0, h.x1, 0.5) + (i - (kinds.size() - 1) / 2.0) * 30.0
		f.y = city.front - 16.0 - 10.0 * (i % 2)
		out.append(f)
	return out


## who: mash (only clicks), kick (only kicks), still, human (sees most of it, late now and then), good
func one(who: String, kinds: Array, house: Dictionary, level := 0.0) -> Dictionary:
	var hero := Hero.new(city, Vector2.ZERO)
	hero.put(house.x0 + 14.0, city.front - 14.0, house.h)
	var w := Fight.new(city, hero)
	w.rng.seed = rng.randi()
	w.level = level
	w.begin(house, men(kinds, house))
	var t := 0.0
	var next := 0.0
	var seen := {}
	var skill: Dictionary = {"human": {"white": 0.55, "red": 0.72, "late": 0.09, "pause": 0.16}, "good": {"white": 0.93, "red": 0.97, "late": 0.03, "pause": 0.05}}.get(who, {})
	var off := false
	while t < 90.0 and w.done == "":
		t += DT
		next -= DT
		var near: Fight.Foe = null
		for f in w.foes:
			if f.up() and (near == null or w.to_her(f).length() < w.to_her(near).length()):
				near = f
		if near == null:
			break
		var d := -w.to_her(near)
		var dir := Vector2.ZERO
		match who:
			"mash", "kick":
				dir = d.normalized() if d.length() > 24.0 else Vector2.ZERO
				if next <= 0.0 and d.length() < 46.0:
					w.press("punch" if who == "mash" else "kick", dir)
					next = 0.14 if who == "mash" else 0.3
			"human", "good":
				var busy := false
				for f in w.foes:
					if f.st == "warn" and w.to_her(f).length() < 110.0:
						var key := [f, f.combo, int(t - f.t)]
						var red: bool = Fight.BLOWS[f.blow].red
						if not seen.has(key):
							seen[key] = [rng.randf() < (skill.red if red else skill.white), rng.randf_range(0.05, 0.17) + rng.randf_range(-1, 1) * skill.late, false]
						var q: Array = seen[key]
						busy = true
						if q[0] and not q[2] and f.warn - f.t < q[1] + (0.05 if red else 0.0):
							q[2] = true
							var side := w.to_her(f).normalized().orthogonal() * (1.0 if rng.randf() < 0.5 else -1.0)
							w.press("dodge" if red else "punch", side if red else Vector2.ZERO)
							next = 0.3
				if not busy and next <= 0.0:
					if d.length() > 40.0:
						dir = d.normalized() * 0.8
					else:
						var open := near.st in ["open", "balance", "after"]
						if near.st == "guard":
							w.press("kick", Vector2.ZERO)
							next = 0.55 + skill.pause
						elif open or near.hits < 2:
							w.press("punch", Vector2.ZERO)
							next = 0.2 + rng.randf() * skill.pause
						else:
							w.press("kick" if rng.randf() < 0.5 else "punch", Vector2.ZERO)
							next = 0.6 + skill.pause
		hero.on_guard = true
		if w.stop <= 0.0:
			hero.step(DT, dir if w.walks() else Vector2.ZERO, false, false, false)
		w.step(DT, dir)
		if hero.z < house.h - 1.0 or not is_finite(hero.x):
			off = true
		for f in w.foes:
			if f.st != "off" and f.st != "gone" and (f.x < house.x0 or f.x > house.x1 or f.y > city.front or f.y < city.back):
				off = true
	if w.done == "" and who != "still":
		print("   stuck: her ", Vector2(hero.x, hero.y), hero.z, hero.state, w.act, " men ", w.foes.map(func(f): return [f.kind, f.st, roundf(f.x), roundf(f.y), f.blow, w._turn == f]), " roof ", house.x0, "-", house.x1)
	return {"won": w.done == "won", "t": t, "taken": w.taken, "off": off, "none": w.done == ""}


func play(main: Node, c: City, n: int) -> int:
	city = c
	rng.seed = 11
	var hs := {}
	for h in city.d.houses:
		hs[h.id] = h
	var lots := ["ramen", "sushi", "tailor", "bakery", "grill", "clinic", "books", "laundry"]
	var bad := 0
	var rate := {}
	for kinds in [["common"], ["fast"], ["heavy"], ["common", "fast"], ["common", "common"], ["heavy", "fast"], ["common", "fast", "heavy"]]:
		var line := "  %-24s" % " ".join(PackedStringArray(kinds))
		for who in ["still", "mash", "kick", "human", "good"]:
			var won := 0
			var t := 0.0
			var hits := 0.0
			for i in n:
				var r := one(who, kinds, hs[lots[i % lots.size()]])
				won += 1 if r.won else 0
				t += r.t
				hits += r.taken
				if r.off:
					bad += 1
					print("  NOT OK  somebody left the roof: ", who, kinds)
				if r.none and who != "still":
					print("  (never decided: ", who, kinds, " on ", lots[i % lots.size()], ")")
			rate[who + str(kinds.size()) + kinds[0]] = won / float(n)
			line += "%s %3d%% %4.1fs %3.1f   " % [who, roundi(100.0 * won / n), t / n, hits / n]
		print(line)
	for q in [["mash1common", 0.0, 0.35], ["human1common", 0.6, 1.0], ["good1common", 0.9, 1.0], ["good3common", 0.6, 1.0]]:
		if rate[q[0]] < q[1] or rate[q[0]] > q[2]:
			bad += 1
			print("  NOT OK  ", q[0], " wins ", rate[q[0]])
	return bad
