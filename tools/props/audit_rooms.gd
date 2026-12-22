extends SceneTree
# where everything outdoors is, in bands of height: /tmp/audit.json, read by audit.py
const BAND := 0.35
var n := 0
var m: Node
func _process(_d: float) -> bool:
	n += 1
	if n == 2:
		load("res://kit.gd").seen = []
		m = load("res://main.tscn").instantiate(); root.add_child(m)
	if n == 8:
		run(); quit()
	return false
func bands(mesh: Mesh, t: Transform3D) -> Dictionary:
	var d := {}
	for s in mesh.get_surface_count():
		var arr := mesh.surface_get_arrays(s)
		var v: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
		var ix = arr[Mesh.ARRAY_INDEX]
		var cnt: int = ix.size() if ix != null else v.size()
		for i in range(0, cnt - 2, 3):
			var p := [t * v[ix[i] if ix != null else i], t * v[ix[i + 1] if ix != null else i + 1], t * v[ix[i + 2] if ix != null else i + 2]]
			var lo: float = minf(p[0].y, minf(p[1].y, p[2].y)); var hi: float = maxf(p[0].y, maxf(p[1].y, p[2].y))
			for b in range(int(floor(lo / BAND)), int(floor(hi / BAND)) + 1):
				if b > 24: break
				var y0 := b * BAND; var y1 := y0 + BAND
				for e in 3: # the triangle's edges, cut to the band
					var a: Vector3 = p[e]; var c: Vector3 = p[(e + 1) % 3]
					for y in [a.y, c.y, y0, y1]:
						if y < y0 or y > y1: continue
						var k: float = 0.0 if absf(c.y - a.y) < 1e-5 else (y - a.y) / (c.y - a.y)
						if k < -0.001 or k > 1.001: continue
						var q := a.lerp(c, clampf(k, 0, 1))
						if not d.has(b): d[b] = [q.x, q.z, q.x, q.z]
						else: d[b] = [minf(d[b][0], q.x), minf(d[b][1], q.z), maxf(d[b][2], q.x), maxf(d[b][3], q.z)]
	return d
func run() -> void:
	var names := {}
	var AP = load("res://anime_props.gd")
	var lines := {}
	for k in AP._meshes:
		if AP._meshes[k].size() > 0: names[AP._meshes[k][0]] = k; lines[AP._meshes[k][1]] = 1
	var owner := {}
	for q in load("res://kit.gd").seen:
		if q[0] is Node: owner[q[2]] = q[0]
	var out := {}
	for id in m.rooms.rooms:
		var r: Node3D = m.rooms.rooms[id]
		var inv: Transform3D = r.global_transform.affine_inverse()
		var js: Array = []
		for x in r.find_children("*", "MeshInstance3D", true, false):
			if x.mesh == null or lines.has(x.mesh): continue
			var t: Transform3D = inv * x.global_transform
			var q: AABB = t * x.mesh.get_aabb()
			if names.has(x.mesh): js.append([names[x.mesh], bands(x.mesh, t)])
			elif (x.mesh is BoxMesh or x.mesh is CylinderMesh or x.mesh is SphereMesh) : js.append(["town", bands(x.mesh, t)])
		for x in r.find_children("*", "MultiMeshInstance3D", true, false):
			if names.has(x.multimesh.mesh):
				for tr in x.get_meta("at"): js.append([names[x.multimesh.mesh], bands(x.multimesh.mesh, inv * x.global_transform * tr)])
		var sol: Array = []
		for q in load("res://kit.gd").seen:
			if q[0] is Node:
				if r == q[0] or r.is_ancestor_of(q[0]):
					for s in q[1]: sol.append([s[0].x - s[1].x / 2, s[0].z - s[1].z / 2, s[0].x + s[1].x / 2, s[0].z + s[1].z / 2, s[0].y - s[1].y / 2, s[0].y + s[1].y / 2])
				continue
			var o = owner.get(q[2])
			if o == null or not (r == o or r.is_ancestor_of(o)): continue
			var c: Vector3 = q[0]; var s: Vector3 = q[1]
			var d := {}
			for b in range(int(floor((c.y - s.y / 2) / BAND)), int(floor((c.y + s.y / 2) / BAND)) + 1): d[b] = [c.x - s.x / 2, c.z - s.z / 2, c.x + s.x / 2, c.z + s.z / 2]
			js.append(["kit", d, [c.x, c.y, c.z, s.x, s.y, s.z]])
		var w := func(p: Vector3) -> Array: return [p.x - r.global_position.x, p.z - r.global_position.z]
		var zone: Dictionary = m.rooms.zones[id]
		out[id] = {"size": [zone.size.x, zone.size.y, zone.size.z], "zone": str(zone), "props": js, "solids": sol,
			"spots": m.rooms.spots.filter(func(s): return str(s.get("zone", str(s.id).get_slice(".", 0))) == id).map(func(s): return [str(s.id), w.call(s.pos), s.get("r", 1.5)]),
			"seats": m.rooms.seats.filter(func(s): return s.zone == id).map(func(s): return [s.what, w.call(s.pos), s.h]),
			"people": m.rooms.people.filter(func(s): return str(s.get("zone", "")) == id).map(func(s): return str(s))}
	FileAccess.open("/tmp/rooms.json", FileAccess.WRITE).store_string(JSON.stringify(out))
