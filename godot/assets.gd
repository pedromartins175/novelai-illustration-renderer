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


# ---- single models of the player's own (made with Meshy, for one): <models folder>/meshy/props/<name>.glb ----
static var props_dir := ""
static var _props := {}


static func _prop_file(name: String) -> String:
	if props_dir == "":
		return ""
	for d in [props_dir.path_join("meshy").path_join("props"), props_dir.path_join("props")]:
		var f: String = str(d).path_join(name + ".glb")
		if FileAccess.file_exists(f):
			return f
	return ""


static func has_prop(name: String) -> bool:
	return _prop_file(name) != ""


## Puts such a model into the scene: standing on "pos", turned by "rot", "h" metres high or "w" metres wide –
## or made to fill a box of the size "fit" exactly. Returns null when the file is not there or cannot be read.
static func place_prop(parent: Node3D, name: String, pos: Vector3, rot := 0.0, h := 0.0, w := 0.0, fit := Vector3.ZERO) -> Node3D:
	var f := _prop_file(name)
	if f == "":
		return null
	if not _props.has(f):
		var doc := GLTFDocument.new()
		var st := GLTFState.new()
		_props[f] = doc.generate_scene(st) if doc.append_from_file(f, st) == OK else null
	var tpl: Node = _props[f]
	if tpl == null or not (tpl is Node3D):
		return null
	var n := tpl.duplicate() as Node3D
	var holder := Node3D.new()
	holder.add_child(n)
	var b := bounds(n)
	var sc := Vector3.ONE
	if fit != Vector3.ZERO and b.size.x > 0.001 and b.size.y > 0.001 and b.size.z > 0.001:
		sc = Vector3(fit.x / b.size.x, fit.y / b.size.y, fit.z / b.size.z)
	elif h > 0.0 and b.size.y > 0.001:
		sc = Vector3.ONE * (h / b.size.y)
	elif w > 0.0 and maxf(b.size.x, b.size.z) > 0.001:
		sc = Vector3.ONE * (w / maxf(b.size.x, b.size.z))
	n.scale *= sc
	n.position -= Vector3(b.get_center().x, b.position.y, b.get_center().z) * sc
	holder.position = pos
	holder.rotation.y = rot
	parent.add_child(holder)
	return holder
