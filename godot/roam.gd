class_name Roam
extends Node
## The people of the town do not stand like posts: now and then each takes a few steps to somewhere near his own place
## and stands there a while. He keeps to where there is room (not through walls, furniture or bicycles, not into the
## road, not before a door or on the spot where you do something) and stops when you come up to him.

const OUT := 3.0       # how far from his place he goes: in the street…
const IN := 1.7        # …and in a room
const PACE := 0.95     # metres a second
const WIDE := 0.30     # half of a man's breadth…
const SLIM := 0.21     # …and in a room, where he turns his shoulders behind a counter

var g: Node
var on := true
var _shape := CapsuleShape3D.new()
var _who := {}         # id → {home, wait, to (Vector3 or null), rects}
var _rng := RandomNumberGenerator.new()


func setup(game: Node) -> void:
	g = game
	_shape.radius = WIDE
	_shape.height = 1.3
	_rng.randomize()
	on = not g.test_mode


func _may(id: String) -> bool:
	if Orders.mine(id) or id in [Rescues.ID, Dates.ID] or not g.folk.has(id):
		return false # (customers and men who call for help go where the game sends them)
	var q: Dictionary = g.people[id].q
	return not (q.get("withYou", false) or q.get("goal", false) or q.get("foe", false)) and str(g.folk[id].get("zone", "street")) == str(g.zone)


## Every step of the game, before the people are moved.
func tick(dt: float) -> void:
	for id in _who.keys():
		if not g.people.has(id):
			_who.erase(id)
	if not on:
		return
	for id in g.people:
		if not _may(str(id)):
			continue
		var a: Dictionary = g.people[id]
		var node := a.node as Node3D
		if not node.visible:
			continue
		var f: Dictionary = g.folk[id]
		var home := Vector3(float(f.x), float(f.get("y", 0.0)), float(f.z))
		if not _who.has(id) or (_who[id].home as Vector3).distance_to(home) > 0.05:
			_who[id] = {"home": home, "wait": _rng.randf_range(0.5, 6.0), "to": home, "rects": _things(home)}
		var w: Dictionary = _who[id]
		var to_me: Vector3 = g.hero.position - node.position
		var flat := Vector2((w.to as Vector3).x - node.position.x, (w.to as Vector3).z - node.position.z)
		if to_me.length() < 2.3: # (you are with him: he stays and turns to you)
			w.to = node.position
			w.wait = maxf(float(w.wait), 2.5)
		elif flat.length() < 0.13:
			w.wait = float(w.wait) - dt
			if float(w.wait) <= 0.0:
				w.wait = _rng.randf_range(3.0, 11.0)
				w.to = _pick(str(id), w, node.position)
		a.t = w.to
		if str(g.zone) == "street": # (up and down with the ground)
			a.t.y = home.y + Street.height(a.t.x, a.t.z) - Street.height(home.x, home.z)
			node.position.y = home.y + Street.height(node.position.x, node.position.z) - Street.height(home.x, home.z)


## How fast he walks (0: this one is not strolling).
func pace(id: String) -> float:
	return PACE if on and _who.has(id) and _may(id) else 0.0


## Somewhere near his place he can get to in a straight line; where he is now if nothing was found.
func _pick(id: String, w: Dictionary, from: Vector3) -> Vector3:
	var home: Vector3 = w.home
	var street: bool = str(g.zone) == "street"
	var far := OUT if street else IN
	for i in 14:
		var ang := _rng.randf() * TAU
		var r := sqrt(_rng.randf()) * far
		var p := home + Vector3(cos(ang) * r, 0, sin(ang) * r)
		p.y = from.y
		if p.distance_to(from) >= (0.7 if street or i < 8 else 0.4) and _stand(id, p, home) and _way(w, from, p):
			return p
	# (no room at all, behind a stall: then he only looks round)
	g.people[id].face = float(g.people[id].face) + _rng.randf_range(-0.9, 0.9)
	return from


## Whether he may stand there.
func _stand(id: String, p: Vector3, home: Vector3) -> bool:
	var inside := false
	for r in (City.WALK + g.street.walk) if str(g.zone) == "street" else g.zones[str(g.zone)].rects:
		if (r as Rect2).grow(-0.35 if str(g.zone) == "street" else -0.05).has_point(Vector2(p.x, p.z)):
			inside = true
			break
	if not inside:
		return false
	var here := Vector2(p.x, p.z)
	for sp in g.spots: # (a door, a counter, a bench: not in the way there – unless that is where he stands anyway)
		if sp.zone == g.zone:
			var s := Vector2((sp.pos as Vector3).x, (sp.pos as Vector3).z)
			if here.distance_to(s) < minf(1.5, s.distance_to(Vector2(home.x, home.z)) - 0.05):
				return false
	for st in g.seats:
		if st.zone == g.zone and here.distance_to(Vector2(st.pos.x, st.pos.z)) < 0.55:
			return false
	for o in g.people:
		if str(o) != id:
			var q: Vector3 = (g.people[o].node as Node3D).position
			var t: Vector3 = g.people[o].t
			if minf(Vector2(q.x, q.z).distance_to(here), Vector2(t.x, t.z).distance_to(here)) < 1.0 and absf(q.y - p.y) < 2.0:
				return false
	return Vector2(g.hero.position.x, g.hero.position.z).distance_to(here) > 1.3


## Whether the straight way there is free.
func _way(w: Dictionary, from: Vector3, to: Vector3) -> bool:
	var n := int(ceil(from.distance_to(to) / 0.18))
	var a := Vector2(from.x, from.z)
	var b := Vector2(to.x, to.z)
	var space: PhysicsDirectSpaceState3D = g.hero.get_world_3d().direct_space_state
	var ask := PhysicsShapeQueryParameters3D.new()
	_shape.radius = WIDE if str(g.zone) == "street" else SLIM
	ask.shape = _shape
	ask.collision_mask = 1
	for i in range(1, n + 1):
		var p := a.lerp(b, float(i) / n)
		if str(g.zone) == "street":
			for r in Street.ROADS:
				if (r as Rect2).grow(0.25).has_point(p):
					return false
		for r in w.rects:
			if (r as Rect2).has_point(p) and (i == n or not (r as Rect2).has_point(a)): # (what he already leans on he may step away from)
				return false
		if i == n or p.distance_to(a) > 0.3:
			var y := from.y + (Street.height(p.x, p.y) - Street.height(a.x, a.y) if str(g.zone) == "street" else 0.0)
			ask.transform = Transform3D(Basis(), Vector3(p.x, y + 0.85, p.y))
			if not space.intersect_shape(ask, 1).is_empty():
				return false
	return true


## What stands on the floor round his place, solid or not, as places on the ground (a man's half breadth wider).
func _things(home: Vector3) -> Array:
	var out: Array = []
	for t in AnimeProps.taken + Kit.taken:
		if not is_instance_valid(t[0]) or not (t[0] as Node3D).is_inside_tree():
			continue
		var b: AABB = (t[0] as Node3D).global_transform * (t[1] as AABB)
		var base := home.y
		if b.position.y > base + 1.7 or b.end.y < base + 0.14 or b.size.x > 25.0 or b.size.z > 25.0:
			continue
		var r := Rect2(b.position.x, b.position.z, b.size.x, b.size.z).grow((WIDE if home.y < 50.0 else SLIM) - 0.04)
		if r.grow(OUT + 0.5).has_point(Vector2(home.x, home.z)):
			out.append(r)
	return out


## (for tests)
func state() -> Dictionary:
	var out := {}
	for id in _who:
		if g.people.has(id):
			var p: Vector3 = (g.people[id].node as Node3D).position
			var h: Vector3 = _who[id].home
			out[id] = [snappedf(p.x, 0.01), snappedf(p.z, 0.01), snappedf(Vector2(p.x - h.x, p.z - h.z).length(), 0.01)]
	return out
