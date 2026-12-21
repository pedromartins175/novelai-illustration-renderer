class_name Assets
extends RefCounted
## Ready-made models from asset packs the player owns (they are not part of the game: they come in a file,
## animpic.pck, that the game looks for next to itself or in the models folder). When the file is not there,
## everything is drawn the plain way, as before.

const ROOT := "res://AnimpicStudio/"

static var ready := false
static var _cache := {}


## Looks for the pack in these folders and opens the first one found.
static func open(dirs: Array) -> bool:
	if ready:
		return true
	for d in dirs:
		if str(d) == "":
			continue
		var f := str(d).path_join("animpic.pck")
		if FileAccess.file_exists(f) and ProjectSettings.load_resource_pack(f, false):
			ready = true
			return true
	return false


static func has(path: String) -> bool:
	return ready and ResourceLoader.exists(ROOT + path + ".tscn")


## The box a model fills (in its own space), over all its meshes.
static func bounds(n: Node3D) -> AABB:
	var out := AABB()
	var first := true
	var stack: Array = [[n, Transform3D.IDENTITY]]
	while not stack.is_empty():
		var it: Array = stack.pop_back()
		var node: Node = it[0]
		var tf: Transform3D = it[1]
		if node is VisualInstance3D:
			var box: AABB = tf * (node as VisualInstance3D).get_aabb()
			out = box if first else out.merge(box)
			first = false
		for c in node.get_children():
			if c is Node3D:
				stack.append([c, tf * (c as Node3D).transform])
	return out


## Puts a model of a pack into the scene: standing on "pos" (the middle of its footprint), turned by "rot",
## and sized so that it is "h" metres high (or "w" metres wide; neither: as it is). Returns null without the pack.
static func place(parent: Node3D, path: String, pos: Vector3, rot := 0.0, h := 0.0, w := 0.0) -> Node3D:
	if not has(path):
		return null
	if not _cache.has(path):
		_cache[path] = load(ROOT + path + ".tscn")
	var scene: PackedScene = _cache[path]
	if scene == null:
		return null
	var n := scene.instantiate() as Node3D
	if n == null:
		return null
	var holder := Node3D.new()
	holder.add_child(n)
	var b := bounds(n)
	var s := 1.0
	if h > 0.0 and b.size.y > 0.001:
		s = h / b.size.y
	elif w > 0.0 and maxf(b.size.x, b.size.z) > 0.001:
		s = w / maxf(b.size.x, b.size.z)
	n.scale *= s
	n.position -= Vector3(b.get_center().x, b.position.y, b.get_center().z) * s
	holder.position = pos
	holder.rotation.y = rot
	parent.add_child(holder)
	return holder
