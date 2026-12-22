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
	var js: Array = []
	var add := func(nm: String, mesh: Mesh, t: Transform3D) -> void:
		var q := t * mesh.get_aabb()
		if t.origin.x > 150 or q.position.y > 6.0 or q.size.x > 14 or q.size.z > 14: return
		js.append([nm, bands(mesh, t)])
	for x in root.find_children("*", "MultiMeshInstance3D", true, false):
		if names.has(x.multimesh.mesh):
			for tr in x.get_meta("at"): add.call(names[x.multimesh.mesh], x.multimesh.mesh, x.global_transform * tr)
	for x in root.find_children("*", "MeshInstance3D", true, false):
		if x.mesh == null or lines.has(x.mesh): continue
		if names.has(x.mesh): add.call(names[x.mesh], x.mesh, x.global_transform)
		elif m.town.is_ancestor_of(x) and x.mesh.get_faces().size() > 0: add.call("town", x.mesh, x.global_transform)
	for q in load("res://kit.gd").seen:
		if q[0] is Node:
			continue
		var c: Vector3 = q[0]; var s: Vector3 = q[1]
		if c.x > 150 or c.y - s.y / 2 > 6.0 or s.x > 9 or s.z > 9: continue
		var d := {}
		for b in range(int(floor((c.y - s.y / 2) / BAND + 0.01)), int(floor((c.y + s.y / 2) / BAND - 0.01)) + 1): d[b] = [c.x - s.x / 2, c.z - s.z / 2, c.x + s.x / 2, c.z + s.z / 2]
		js.append(["kit", d])
	var pk := [["pack.hydrant", Vector3(78.35, 0, 27.2), 0.4, 0.4, 0.75], ["pack.hydrant", Vector3(71.65, 0, 109.0), 0.4, 0.4, 0.75], ["pack.mailbox", Vector3(79.66, 0, 63.4), 0.6, 0.6, 1.25], ["pack.container", Vector3(95.95, 0, 49.6), 2.0, 1.2, 1.3]]
	for b in m.street._bins: pk.append(["pack.bin", b, 0.6, 0.6, 0.85])
	for q in pk:
		var d := {}
		for b in int(ceil(q[4] / BAND)): d[b] = [q[1].x - q[2] / 2, q[1].z - q[3] / 2, q[1].x + q[2] / 2, q[1].z + q[3] / 2]
		js.append([q[0], d])
	var sp: Array = []
	for s in m.street.spots: sp.append([str(s.id), s.pos.x, s.pos.z])
	var pe: Array = []
	for s in m.street.people: pe.append([str(s.id), s.get("x", 0), s.get("z", 0)])
	FileAccess.open("/tmp/audit.json", FileAccess.WRITE).store_string(JSON.stringify({"props": js, "spots": sp, "people": pe}))
