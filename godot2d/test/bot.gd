extends RefCounted
## Plays the street without a picture: every gap from both sides, every ladder up and down, the ways up without one, falls, corners.
##   godot --headless --path godot2d -- --bot
const DT := 1.0 / 120.0
var city: City
var bad := 0
var n := 0
var far := 0.0
var far_at := ""


func ok(good: bool, what: String) -> void:
	n += 1
	if not good:
		bad += 1
		print("  NOT OK  ", what)


func go(h: Hero, secs: float, dir: Vector2, run := false, jump := false, until := Callable()) -> bool:
	var t := 0.0
	while t < secs:
		var was := Vector2(h.x, h.y)
		h.step(DT, dir, run, jump and t == 0.0, jump)
		var by := was.distance_to(Vector2(h.x, h.y)) # (never carried off faster than she can run: 1.2 pixels a step)
		if by > far:
			far = by
			far_at = "%.1f pixels in one step at x %d y %d z %d (%s)" % [by, h.x, h.y, h.z, h.state]
		t += DT
		if until.is_valid() and until.call():
			return true
	return not until.is_valid()


## Over the gap from one house to the next, at a run, jumping px before the edge.
func leap(a: Dictionary, b: Dictionary, y: float, early: float, run := true) -> bool:
	var s := signf(b.x0 - a.x0)
	var edge: float = a.x1 if s > 0.0 else a.x0
	var h := Hero.new(city, Vector2(edge - s * 45.0, y))
	h.put(edge - s * 45.0, y, a.h)
	if absf(h.z - a.h) > 0.1 or h._wall(h.x, h.y, h.z) != null:
		return false
	go(h, 2.0, Vector2(s, 0), run, false, func(): return s * (h.x - (edge - s * early)) >= 0.0)
	go(h, 1.6, Vector2(s, 0), run, true, func(): return h.state == "ground" and h.vz == 0.0 and city.house_at(h.x) == b and h.z >= b.h - 0.1)
	return city.house_at(h.x) == b and h.z >= b.h - 0.1


func play(main: Node, c: City) -> void:
	city = c
	var hs: Array = city.d.houses
	print("gaps")
	for i in hs.size() - 1:
		for q in [[hs[i], hs[i + 1]], [hs[i + 1], hs[i]]]:
			var hits := 0
			var tries := 0
			for y in [city.front - 58.0, city.front - 45.0, city.front - 32.0, city.front - 18.0, city.front - 6.0]:
				for early in [2.0, 6.0, 10.0, 16.0]:
					tries += 1
					hits += 1 if leap(q[0], q[1], y, early) else 0
			var up: float = q[1].h - q[0].h
			var gap: float = absf(q[1].x0 - q[0].x1) if q[1].x0 > q[0].x0 else absf(q[0].x0 - q[1].x1)
			print("  %-18s > %-18s gap %3d  up %4d  %2d/%d" % [q[0].n, q[1].n, gap, up, hits, tries])
			ok(hits >= 8 or up > 56.0, "%s > %s" % [q[0].n, q[1].n])
	print("jumps of every height, close by the edge")
	for i in hs.size() - 1:
		for q in [[hs[i], hs[i + 1]], [hs[i + 1], hs[i]]]:
			for early in range(0, 40, 3):
				for held in [0.05, 0.12, 0.2, 0.4]:
					var s := signf(q[1].x0 - q[0].x0)
					var edge: float = q[0].x1 if s > 0.0 else q[0].x0
					var h := Hero.new(city, Vector2.ZERO)
					h.put(edge - s * 60.0, city.front - 24.0, q[0].h)
					go(h, 1.0, Vector2(s, 0), true, false, func(): return s * (h.x - (edge - s * early)) >= 0.0)
					go(h, held, Vector2(s, 0), true, true)
					go(h, 1.2, Vector2(s, 0), true)
	ok(far < 4.0, "carried off: " + far_at)
	print("  fastest: ", far_at)
	print("ladders")
	for l in city.d.ladders:
		var h := Hero.new(city, Vector2(l[0], city.front + 20.0))
		ok(go(h, 6.0, Vector2(0, -1), false, false, func(): return h.state == "ground" and absf(h.z - l[1]) < 0.1), "up the ladder at %d" % l[0])
		go(h, 0.4, Vector2(0, -1))
		ok(go(h, 6.0, Vector2(0, 1), false, false, func(): return h.state == "ground" and h.z == 0.0), "down the ladder at %d" % l[0])
	print("the edge")
	var bar: Dictionary = hs.filter(func(q): return q.id == "bar")[0]
	var e := Hero.new(city, Vector2.ZERO)
	e.put(bar.x0 + 60.0, city.front - 10.0, bar.h)
	go(e, 1.5, Vector2(0, 1))
	ok(e.z == bar.h, "walking, she stops at the edge")
	go(e, 0.6, Vector2(0, -1))
	go(e, 2.0, Vector2(0, 1), true)
	ok(e.z < 1.0 and e.y > city.front, "running, she goes over it (z %.1f)" % e.z)
	print("ways up without a ladder")
	for q in hs:
		var up := false
		for px in range(int(q.x0) + 8, int(q.x1) - 8, 6): # stand on the ground or on a thing, jump up at the wall; again from the awning
			for st in [city.front + 30.0, city.front + 16.0, city.front + 12.0]:
				var h := Hero.new(city, Vector2(px, st))
				if h._wall(h.x, h.y, 0.0) != null:
					continue
				for i in 5:
					go(h, 0.75, Vector2(0, -1), false, true)
					go(h, 0.2, Vector2.ZERO)
				if h.z >= q.h - 0.1:
					up = true
		print("  %-18s %s" % [q.n, "yes" if up else "-"])
	print("never held fast")
	seed(4)
	for i in 160:
		var h := Hero.new(city, Vector2(randf_range(20, city.w - 20), randf_range(city.front + 6, city.front + 120)))
		if h._wall(h.x, h.y, 0.0) != null:
			continue
		var dir := Vector2.ZERO
		for k in 60:
			dir = Vector2(randi_range(-1, 1), randi_range(-1, 1))
			go(h, randf_range(0.1, 0.7), dir, randf() < 0.6, randf() < 0.5)
			if h._wall(h.x, h.y, h.z) != null and h.state != "pull" and h.state != "ladder":
				go(h, 0.2, Vector2.ZERO)
				ok(h._wall(h.x, h.y, h.z) == null, "inside something at %d,%d,%d" % [h.x, h.y, h.z])
		go(h, 2.0, Vector2.ZERO)
		var free := false
		for d in [Vector2.LEFT, Vector2.RIGHT, Vector2.UP, Vector2.DOWN]:
			var a := Vector2(h.x, h.y)
			go(h, 0.9, d, true, true)
			free = free or a.distance_to(Vector2(h.x, h.y)) > 8.0
		ok(free and is_finite(h.z), "stuck at %d,%d,%d" % [h.x, h.y, h.z])
	ok(far < 4.0, "carried off: " + far_at)
	print("rescues")
	var r: Rescue = main.rescue
	for lot in Rescue.LOW + Rescue.HIGH:
		for edge in [false, true]:
			for i in 6:
				var at: Variant = r.spot(lot, edge)
				if at == null:
					ok(false, "no place for him on " + lot)
					break
				var h := Hero.new(city, Vector2.ZERO)
				h.put(at.x, at.y, at.z)
				ok(absf(h.z - at.z) < 0.1, "he stands on the roof of " + lot)
	print("those who are up there")
	var told: Array = []
	var hows := {}
	var keep: Story = main.story
	for lot in Rescue.LOW + Rescue.HIGH:
		for kind in Rescue.KINDS:
			for size in [0, 1, 2, 5]:
				r.fights = size
				var who_: String = Man.WHO.keys()[told.size() % Man.WHO.size()]
				ok(r.spawn(kind, lot, who_), "a call from " + lot)
				var roof: Dictionary = main.fight.house
				var hugo: Man = r.him()
				ok(hugo.place == main.street, "he is there")
				for f in r.men:
					ok(city.wall(f.x, f.y, roof.h, 0.5, 30.0, 6.0, 3.0) == null and f.x > roof.x0 and f.x < roof.x1, "one of them stands inside something on " + lot)
				ok(r.men.size() == [1, 2, 3, r.men.size()][mini(size, 3)] or lot in ["bakery", "pharmacy", "records"], "how many there are on " + lot)
				var seen := {}
				for f in r.men:
					ok(FightView.WORDS.has(f.id) and not seen.has(f.id), "two of them are the same man")
					seen[f.id] = 1
				# (what the story is told, at its longest)
				main.talked[who_] = 1
				if kind == "lost":
					r.act()
					told.append(keep.sent.duplicate())
				for f in r.men:
					f.st = "down"
					f.way = "down" if told.size() % 2 else "gone"
				main.fight.taken = 5
				if kind == "lost":
					r.cur.thing.got = true
				r.cur.how = ["", "", "talked", "fled", "snatched"][told.size() % 5]
				if r.cur.how == "snatched" and kind != "lost" or r.cur.how == "fled" and kind == "lost":
					r.cur.how = ""
				r.why = "he was no longer sure that it was worth the trouble tonight"
				r.act()
				told.append(keep.sent.duplicate())
				hows[r.cur.how + "." + kind] = told[-1]
				r.cur.st = "calling"
				r.nights.clear()
				if size == 2:
					main.work.money = 9000
					r.lost()
					told.append([main.queue[-1][1], main.queue[-1][2]])
					main.queue.clear()
					r.nights.clear()
				if size == 0 and lot == "ramen" or size == 5 and lot == "bakery":
					for q in told.slice(-2 if size else -1):
						print("    ", q[0], " | ", q[1])
	for k in hows:
		print("  ", k, ": ", hows[k][0], " | ", hows[k][1])
	var most := [0, 0]
	for q in told:
		most = [maxi(most[0], q[0].length()), maxi(most[1], q[1].length())]
		ok(q[0].length() <= 260 and q[1].length() <= 848 and not "%" in q[0] + q[1], "too long for the story: %d, %d" % [q[0].length(), q[1].length()])
	print("  the longest that is told: ", most)
	main.fight_over()
	r.past.clear()
	r.cur = {}
	r.fights = 0
	main._settle_in()
	var met := 0
	main.day = 9
	for i in 300: # (those she has met before)
		r.fights = i % 5
		r.past = [{"id": "heavy1", "kind": "heavy", "how": "won", "day": 3, "lot": "tea"}, {"id": "fast2", "kind": "fast", "how": "down", "day": 8, "lot": "mart"}]
		var them := r.draw()
		var ids := {}
		for f in them:
			ids[f.id] = 1
		ok(ids.size() == them.size() and them.filter(func(f): return f.kind == "heavy").size() < 2 and them.size() == [1, 2, 3, them.size(), them.size()][i % 5], "tonight's men: %s" % [ids.keys()])
		if not r.again.is_empty():
			met += 1
			ok(them[0].id == r.again.id, "he is not there")
			r.men = them
			if met < 3:
				print("  ", r._again())
	ok(met > 80, "nobody is ever met again")
	r.past.clear()
	r.again = {}
	main.day = 1
	r.fights = 0
	hatches(main)
	shifts(main)
	print("the dummy")
	var dm: Fight = main.dummy
	var hd: Hero = main.hero
	dm.lesson = -1
	hd.put(dm.foes[0].x - 24.0, dm.foes[0].y, dm.house.h)
	ok(absf(hd.z - dm.house.h) < 1.0, "she can stand beside it")
	var tm := 0.0
	while tm < 60.0 and dm.lesson < 4:
		tm += (1.0 / 120.0)
		var f0: Fight.Foe = dm.foes[0]
		if dm.act == "":
			match dm.lesson:
				0: dm.press("punch", Vector2.ZERO)
				1: dm.press("kick", Vector2.ZERO)
				2, 3:
					if f0.st == "warn" and f0.warn - f0.t < 0.12:
						dm.press("punch" if dm.lesson == 2 else "dodge", Vector2.ZERO)
					elif Fight.flat(f0.x - hd.x, f0.y - hd.y).length() > 40.0:
						hd.put(f0.x - 24.0, f0.y, dm.house.h)
		elif dm.lesson < 1 and dm._want_t <= 0.0:
			dm.press("punch", Vector2.ZERO)
		hd.step((1.0 / 120.0), Vector2.ZERO, false, false, false)
		dm.step((1.0 / 120.0), Vector2.ZERO)
	ok(dm.lesson == 4, "all four lessons can be learnt (%d, in %.0f s)" % [dm.lesson, tm])
	ok(hd.z == dm.house.h, "…and she is still up there")
	print("the bar")
	var c2: City = main.bar.city
	var w := Hero.new(c2, Vector2(c2.d.start[0], c2.d.start[1]))
	ok(go(w, 4.0, Vector2(0, -1), false, false, func(): return w.y < 175.0), "from its door to the counter")
	ok(Vector2(w.x - c2.d.marcus[0], w.y - c2.d.marcus[1]).length() < 90.0, "Marcus is there")
	go(w, 1.5, Vector2(-1, 0))
	ok(Vector2(w.x - c2.d.marcus[0], w.y - c2.d.marcus[1]).length() < 90.0, "…along it")
	go(w, 0.5, Vector2(0, 1), false, true)
	ok(w.z == 0.0, "no jumping about in there")
	print("the rooms")
	for id in main.places:
		if id == "street":
			var hq := Hero.new(city, Vector2.ZERO)
			for dr in city.d.doors:
				hq.put(city.d.doors[dr], city.front + 26.0)
				go(hq, 0.6, Vector2(0, -1))
				main.hero.put(hq.x, hq.y, hq.z)
				main.here = main.street
				ok(main.at_hand() == dr, "the door of %s cannot be reached (%d, %d)" % [dr, hq.x, hq.y])
			continue
		rooms(main, id)
	for night in [false, true]:
		main.night_on = night
		main._people()
		var who: Array = []
		for m in Rooms.MEN:
			if main.men[m[0]].place != null:
				who.append(m[0])
				ok(main.men[m[0]].place.id == m[1], m[0] + " is somewhere else")
		print("  ", "night: " if night else "day: ", " ".join(PackedStringArray(who)))
		for id in Rooms.DO:
			var q: Dictionary = Rooms.DO[id]
			ok(main.places[id.get_slice(".", 0)].city.d.spots.has(id.get_slice(".", 1)), "no such spot: " + id)
			if q.get("k", "") in ["look", "sleep"]:
				continue
			main.talked.clear()
			main.here = main.places[id.get_slice(".", 0)]
			main.told_in = "sento"
			main._do_at(id)
			var t: Array = main.story.sent
			ok(t[0].length() <= 260 and t[1].length() <= 830, "too long: %s %d %d" % [id, t[0].length(), t[1].length()])
			if id in ["ramen.order", "sento.bath", "mart.fridge", "laundry.wash", "home.desk"]:
				print("    ", t[0], " | ", t[1])
	main.here = main.street
	print("bot: %d of %d well" % [n - bad, n])
	main.get_tree().quit(1 if bad else 0)


## Every spot, every man and the way out of a room can be walked to from its door.
func rooms(main: Node, id: String) -> void:
	var p: Place = main.places[id]
	var c := p.city
	var free := func(v: Vector2i) -> bool: return c.bounds.has_point(Vector2(v)) and c.wall(v.x, v.y, 0.0, 0.5, 28.0, 5.0, 3.0) == null
	for night in [false, true]:
		main.night_on = night
		main._people()
		var start := Vector2i(int(c.d.start[0]), int(c.d.start[1]))
		ok(free.call(start), "she comes in inside something: " + id)
		var seen := {start: true}
		var todo: Array = [start]
		while not todo.is_empty():
			var v: Vector2i = todo.pop_back()
			for d in [Vector2i(2, 0), Vector2i(-2, 0), Vector2i(0, 2), Vector2i(0, -2)]:
				if not seen.has(v + d) and free.call(v + d):
					seen[v + d] = true
					todo.append(v + d)
		main.here = p
		var got := {}
		for v in seen:
			main.hero.city = c
			main.hero.put(v.x, v.y)
			got[main.at_hand()] = got.get(main.at_hand(), 0) + 1
		for s in c.d.get("spots", {}):
			ok(got.get(id + "." + s, 0) > 12, "%s.%s can hardly be reached (%d places)" % [id, s, got.get(id + "." + s, 0)])
		for m in main.men:
			if main.men[m].place == p:
				ok(got.get(m, 0) > 12, "%s in %s can hardly be reached (%d places)" % [m, id, got.get(m, 0)])
		ok(seen.size() > 400, "hardly any room to walk in " + id)
		if not night:
			print("  ", id, " ", seen.size(), " ", got)
	main.hero.city = city
	main.here = main.street


## Out of a fight with him: he runs with her, to the hatch, whatever stands on that roof.
func hatches(main: Node) -> void:
	print("the hatches")
	var r: Rescue = main.rescue
	var f: Fight = main.fight
	var h: Hero = main.hero
	main.here = main.street
	h.city = city
	for lot in Rescue.LOW + Rescue.HIGH:
		var good := 0
		var all := 0
		for i in 6:
			r.fights = i % 3
			r.spawn(["cornered", "afraid", "hurt"][i % 3], lot, "hugo")
			var hq: Vector3 = r._hatch()
			h.put(r.him().x + 14.0, r.him().y, hq.z)
			ok(absf(h.z - hq.z) < 1.0, "she stands beside him on " + lot)
			f._wake()
			for o in f.foes: # (they only look on: this is about the way)
				o.st = "stand"
			ok(r.hand().begins_with("take"), "he can be taken along (%s)" % r.hand())
			r.hand_act()
			r.tick(DT) # (he gets up: he is no wall any more)
			var grid := AStarGrid2D.new() # (she knows the way)
			grid.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_ONLY_IF_NO_OBSTACLES # (no cutting corners)
			grid.region = Rect2i(0, 0, int((f.house.x1 - f.house.x0) / 4.0), int(city.d.deep / 4.0))
			grid.update()
			for x in grid.region.size.x:
				for y in grid.region.size.y:
					var px: float = f.house.x0 + x * 4.0
					var py: float = city.back + y * 4.0
					grid.set_point_solid(Vector2i(x, y), px < f.house.x0 + 8.0 or px > f.house.x1 - 8.0 or py < city.back + 6.0 or py > city.front - 6.0 or city.wall(px, py, hq.z, 0.5, 28.0, 6.0, 4.0) != null)
			var cell := func(x: float, y: float) -> Vector2i:
				var c := Vector2i(int((x - f.house.x0) / 4.0), int((y - city.back) / 4.0))
				for k in range(0, 9):
					for dx in range(-k, k + 1):
						for dy in range(-k, k + 1):
							var q := c + Vector2i(dx, dy)
							if grid.is_in_boundsv(q) and not grid.is_point_solid(q):
								return q
				return c
			var ids := grid.get_id_path(cell.call(h.x, h.y), cell.call(hq.x, hq.y), true)
			if ids.is_empty(): # (put down in a corner nobody walks into)
				main.fight_over()
				continue
			var t := 0.0
			var k := 0
			all += 1
			while t < 14.0:
				t += DT
				if k < ids.size():
					var p := Vector2(f.house.x0 + ids[k].x * 4.0, city.back + ids[k].y * 4.0)
					var d := p - Vector2(h.x, h.y)
					if d.length() < 3.0:
						k += 1
					h.step(DT, d.normalized(), false, false, false)
				else:
					h.step(DT, Vector2.ZERO, false, false, false)
					if r.hand().begins_with("open"):
						f.open_hatch()
				f.step(DT, Vector2.ZERO)
				for o in f.foes:
					o.st = "stand"
				r.tick(DT)
				if r.cur.hatch and Fight.flat(f.ward.x - hq.x, f.ward.y - hq.y).length() < 40.0:
					good += 1
					break
			if t >= 14.0:
				print("    stuck on ", lot, ": her ", Vector2(h.x, h.y), h.state, h.z, " him ", Vector2(f.ward.x, f.ward.y), " hatch ", hq, " open ", r.cur.hatch, " steps left ", ids.size() - k, " act ", f.act, " esc ", f.esc)
			main.fight_over()
			r.shut()
		ok(good == all, "%s: only %d of %d times were they both at the hatch" % [lot, good, all])
	r.cur = {}
	r.fights = 0
	main._settle_in()


## A shift in each of the four places, done by somebody who does one thing after another.
func shifts(main: Node) -> void:
	print("the shifts")
	var w: Work = main.work
	for id in Work.PLACES:
		var p: Place = main.places[id]
		var c := p.city
		main.here = p
		main.hero.city = c
		w.place = id
		# every mark can be reached from the door, and the customers find their places
		var from := Vector2(c.d.start[0], c.d.start[1])
		var spots := {"desk": [Work.PLACES[id].desk[0], Work.PLACES[id].desk[1]]}
		spots.merge(Work.MARKS[id])
		spots.merge(Work.STANDS[id])
		w._grid_for = ""
		w.way(from, from)
		for k in spots:
			var to := Vector2(spots[k][0], spots[k][1])
			var way: Array = w.way(from, to)
			var last: Vector2 = way[-2] if way.size() > 1 else from
			ok(last.distance_to(to) < (16.0 if k.begins_with("seat") or k.begins_with("wait") else 9.0), "%s in %s cannot be walked to (%d px off)" % [k, id, last.distance_to(to)])
		for how in ["all", "slow", "leaves"]:
			main.day += 1 if main.day % 7 != 6 else 2
			main.morning = true
			main.night_on = false
			main.hero.put(from.x, from.y)
			ok(not w.desk().is_empty(), "there is work at " + id)
			var had: int = w.money
			w.begin(id)
			w.rush = 4.0
			var t := 0.0
			var wait := 0.0
			var kinds := {}
			var best_at := Vector2.ZERO
			while w.on and t < 1500.0:
				t += 0.05
				w.tick(0.05)
				main.ui.box.close()
				wait -= 0.05
				if how == "leaves" and w.served_n() >= 1:
					main.here = main.street
					w.tick(0.05)
					main.here = p
					break
				if wait > 0.0 or how == "slow" and w._made >= 2:
					continue
				var list: Array = w.acts().filter(func(a): return not a.has("no"))
				if list.is_empty():
					continue
				var a: Dictionary = list[randi() % list.size()]
				var at: Vector2 = a.pos if a.do not in ["talk", "seat", "give", "clear"] else a.pos + Vector2(0, 12)
				if id == "mart" and a.do in ["talk", "give"]:
					at = a.pos - Vector2(0, 27) if a.pos.x < 400.0 else Vector2(394, 187)
				if id == "laundry" and a.do in ["talk", "give"]:
					at = a.pos + Vector2(-16, 0)
				var off := 1e9
				for dx in range(-18, 19, 3):
					for dy in range(-18, 19, 3):
						var to := at + Vector2(dx, dy)
						if Vector2(dx, dy).length() < off and c.bounds.has_point(to) and c.wall(to.x, to.y, 0.0, 0.5, 28.0, 5.0, 3.0) == null:
							off = Vector2(dx, dy).length()
							at = at if off > 900.0 else at
							best_at = to
				at = best_at
				main.hero.put(at.x, at.y)
				ok(c.wall(at.x, at.y, 0.0, 0.5, 28.0, 4.0, 2.0) == null, "she stands inside something for %s in %s (%d, %d)" % [a.do, id, at.x, at.y])
				var near: Dictionary = w.near()
				ok(not near.is_empty() and not near.has("no"), "nothing to do there: %s in %s" % [a.do, id])
				kinds[a.do] = 1
				w.act(near)
				wait = 0.4
			ok(not w.on, "%s, %s: the shift never ends (%s)" % [id, how, w.men.map(func(q): return [q.n, q.st, w.step(q).get("t", ""), q.closed])])
			ok(w.last.event.length() <= 260 and w.last.about.length() <= 830, "too long: %d %d" % [w.last.event.length(), w.last.about.length()])
			if how == "all":
				ok(w.last.served == w.last.total and w.money >= had + 7500 and w.last.lost == 0, "%s: %d of %d served" % [id, w.last.served, w.last.total])
			ok(w.desk().is_empty(), "only one shift a day")
			if how != "slow":
				print("  ", id, " ", how, " in %d s, +%s, %s" % [t, Work.yen(w.last.pay), " ".join(PackedStringArray(kinds.keys()))])
				print("    ", w.last.event, " | ", w.last.about)
			for i in 200:
				w.tick(0.1)
			ok(w.men.is_empty() and w.out.is_empty(), "somebody is still there")
		main.queue.clear()
	w.rush = 1.0
	print("  she is known as: ", main.traits.line())
	main.day = 7
	main.morning = true
	ok(w.desk().is_empty(), "nobody works on Sunday")
	# kept and read again
	main.saves.dir = "user://test2d"
	main.rescue.nights = [{"who": "jun", "kind": "hurt", "lot": "tea", "note": "x", "end": "won", "day": 3}]
	main.talked = {"goro": 4}
	main.saves.id = "s1"
	main.saves.write()
	var was: String = JSON.stringify(Saves._whole(main.saves.data()))
	main.saves.put(main.saves.fresh())
	ok(main.day == 1 and w.money == Work.START and main.traits.line() == "" and main.rescue.nights.is_empty(), "a fresh start")
	ok(main.saves.read("s1") and JSON.stringify(Saves._whole(main.saves.data())) == was, "what is kept comes back as it was")
	ok(typeof(main.day) == TYPE_INT and typeof(main.rescue.nights[0].day) == TYPE_INT, "whole numbers stay whole")
	ok(not main.saves.read("s2"), "another story has its own")
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://test2d/s1.json"))
	main.saves.dir = ""
	main.saves.put(main.saves.fresh())
	main.hero.city = city
	main.here = main.street
	main._settle_in()
