class_name Walker
extends RefCounted
## Ways on foot for someone who walks with you: round furniture in a room, along the pavements of the street. A net of
## small cells is laid over a place the first time it is needed: a cell is shut where a man would touch something.

const STREET_CELL := 0.45
const ROOM_CELL := 0.2

var g: Node
var _nets := {}                # place → its net


func _init(game: Node) -> void:
	g = game


## The town was built anew: the nets are laid anew too.
func clear() -> void:
	_nets.clear()


func _rects(zone: String) -> Array:
	return (City.WALK + g.street.walk) if zone == "street" else g.zones[zone].rects


func ground(zone: String, x: float, z: float) -> float:
	return Street.height(x, z) if zone == "street" else float(g.zones[zone].y)


func net(zone: String) -> AStarGrid2D:
	if _nets.has(zone):
		return _nets[zone]
	var street := zone == "street"
	var cell := STREET_CELL if street else ROOM_CELL
	var rects := _rects(zone)
	var all: Rect2 = rects[0]
	for r in rects:
		all = all.merge(r)
	var n := AStarGrid2D.new()
	n.region = Rect2i(0, 0, int(all.size.x / cell) + 1, int(all.size.y / cell) + 1)
	n.cell_size = Vector2.ONE * cell
	n.offset = all.position
	n.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_ONLY_IF_NO_OBSTACLES
	n.update()
	n.fill_solid_region(n.region)
	var shape := CapsuleShape3D.new()
	shape.radius = 0.27 if street else 0.23
	shape.height = 1.3
	var ask := PhysicsShapeQueryParameters3D.new()
	ask.shape = shape
	ask.collision_mask = 1
	var space: PhysicsDirectSpaceState3D = g.hero.get_world_3d().direct_space_state
	for r in rects:
		var in_: Rect2 = (r as Rect2).grow(-0.12)
		var a := Vector2i(((in_.position - n.offset) / cell).ceil()).clamp(Vector2i.ZERO, n.region.size - Vector2i.ONE)
		var b := Vector2i(((in_.end - n.offset) / cell).floor()).clamp(Vector2i.ZERO, n.region.size - Vector2i.ONE)
		for i in range(a.x, b.x + 1):
			for j in range(a.y, b.y + 1):
				var c := Vector2i(i, j)
				if not n.is_point_solid(c):
					continue
				var p := n.get_point_position(c)
				ask.transform = Transform3D(Basis(), Vector3(p.x, ground(zone, p.x, p.y) + 0.88, p.y))
				if space.intersect_shape(ask, 1).is_empty():
					n.set_point_solid(c, false)
					if street and Street.on_road(p.x, p.y): # (over the road when he has to, not along it)
						n.set_point_weight_scale(c, 2.2)
	for t in AnimeProps.taken + Kit.taken: # (what stands on the floor and is not solid)
		if not is_instance_valid(t[0]) or not (t[0] as Node3D).is_inside_tree():
			continue
		var box: AABB = (t[0] as Node3D).global_transform * (t[1] as AABB)
		if box.size.x > 25.0 or box.size.z > 25.0 or not all.grow(1.0).intersects(Rect2(box.position.x, box.position.z, box.size.x, box.size.z)):
			continue
		var y := ground(zone, box.get_center().x, box.get_center().z)
		if box.position.y > y + 1.7 or box.end.y < y + 0.14:
			continue
		var q := Rect2(box.position.x, box.position.z, box.size.x, box.size.z).grow(0.16)
		var c0 := Vector2i(((q.position - n.offset) / cell).ceil())
		var c1 := Vector2i(((q.end - n.offset) / cell).floor())
		n.fill_solid_region(Rect2i(c0, c1 - c0 + Vector2i.ONE).intersection(n.region))
	_nets[zone] = n
	return n


func _cell(n: AStarGrid2D, p: Vector3) -> Vector2i:
	return Vector2i(((Vector2(p.x, p.z) - n.offset) / n.cell_size.x).round())


func open_at(zone: String, p: Vector3) -> bool:
	var n := net(zone)
	var c := _cell(n, p)
	return n.is_in_boundsv(c) and not n.is_point_solid(c)


func _at(zone: String, n: AStarGrid2D, c: Vector2i) -> Vector3:
	var p := n.get_point_position(c)
	return Vector3(p.x, ground(zone, p.x, p.y), p.y)


## The nearest cell with room to stand ((-1, -1) none within some 5 m).
func _near(n: AStarGrid2D, p: Vector3) -> Vector2i:
	var c := _cell(n, p).clamp(Vector2i.ZERO, n.region.size - Vector2i.ONE)
	if not n.is_point_solid(c):
		return c
	for ring in range(1, 14):
		var best := Vector2i(-1, -1)
		var off := 1e9
		for i in range(-ring, ring + 1):
			for j in range(-ring, ring + 1):
				var q := c + Vector2i(i, j)
				if maxi(absi(i), absi(j)) == ring and n.is_in_boundsv(q) and not n.is_point_solid(q) and Vector2(i, j).length() < off:
					off = Vector2(i, j).length()
					best = q
		if best.x >= 0:
			return best
	return Vector2i(-1, -1)


func stand(zone: String, p: Vector3) -> Vector3:
	var n := net(zone)
	var c := _near(n, p)
	return p if c.x < 0 else _at(zone, n, c)


## The way there, corner by corner ([] none).
func way(zone: String, from: Vector3, to: Vector3) -> Array:
	var n := net(zone)
	var a := _near(n, from)
	var b := _near(n, to)
	if a.x < 0 or b.x < 0:
		return []
	var ids := n.get_id_path(a, b, true)
	var out: Array = []
	var i := 0
	while i < ids.size() - 1:
		var k := mini(ids.size() - 1, i + 60)
		while k > i + 1 and not _clear(n, ids[i], ids[k]):
			k -= 1
		out.append(_at(zone, n, ids[k]))
		i = k
	return out


func _clear(n: AStarGrid2D, a: Vector2i, b: Vector2i) -> bool:
	var s := maxi(absi(b.x - a.x), absi(b.y - a.y)) * 2
	for i in range(1, s):
		var c := Vector2i((Vector2(a).lerp(Vector2(b), float(i) / s)).round())
		if n.is_point_solid(c) or n.get_point_weight_scale(c) > n.get_point_weight_scale(a):
			return false
	return true


func can_go(zone: String, from: Vector3, to: Vector3) -> bool:
	var n := net(zone)
	var a := _near(n, from)
	var b := _near(n, to)
	return a.x >= 0 and b.x >= 0 and (a == b or not n.get_id_path(a, b).is_empty())
