class_name VrmFigure
extends Figure
## A person as a VRM model (as VRoid Studio exports them), read from a file while the game runs. It stands and walks
## like the small figures do: the bones are turned by hand (hips, knees, shoulders, elbows), whatever way they were
## laid out in the file.

var _sk: Skeleton3D
var _bones := {}      # humanoid name → bone index
var _rest := {}       # bone index → rest rotation (local)
var _frame := {}      # bone index → the bone's rest frame in the model (to turn it around the model's own axes)


## Reads a .vrm file into a scene (this may run on another thread: nothing here touches the scene tree).
## Returns {} if the file cannot be read. Textures are made smaller (max_tex pixels a side) to spare the graphics memory.
static func read(path: String, max_tex := 512) -> Dictionary:
	var bytes := FileAccess.get_file_as_bytes(path)
	if bytes.size() < 1000:
		return {}
	var doc := GLTFDocument.new()
	var st := GLTFState.new()
	if doc.append_from_buffer(bytes, "", st) != OK:
		return {}
	var root := doc.generate_scene(st)
	if root == null:
		return {}
	var out := {"root": root, "bones": {}}
	var j: Dictionary = st.json
	var human: Dictionary = j.get("extensions", {}).get("VRMC_vrm", {}).get("humanoid", {}).get("humanBones", {})
	if human.is_empty(): # (an older VRM 0.x file lists them another way)
		for hb in j.get("extensions", {}).get("VRM", {}).get("humanoid", {}).get("humanBones", []):
			human[str(hb.bone)] = {"node": hb.node}
	var nodes: Array = j.get("nodes", [])
	for k in human:
		var idx := int(human[k].get("node", -1))
		if idx >= 0 and idx < nodes.size():
			out.bones[k] = str(nodes[idx].get("name", ""))
	# its surfaces: lit by the street like everything else, hard-edged where the file says "mask", smaller pictures
	var seen := {}
	var small := {}
	var stack: Array = [root]
	while not stack.is_empty():
		var n: Node = stack.pop_back()
		for c in n.get_children():
			stack.append(c)
		var mesh: Mesh = null
		if n is MeshInstance3D:
			mesh = (n as MeshInstance3D).mesh
		elif n is ImporterMeshInstance3D:
			mesh = (n as ImporterMeshInstance3D).mesh.get_mesh()
		if mesh == null:
			continue
		for s in mesh.get_surface_count():
			var m := mesh.surface_get_material(s) as BaseMaterial3D
			if m == null or seen.has(m):
				continue
			seen[m] = true
			m.shading_mode = BaseMaterial3D.SHADING_MODE_PER_PIXEL
			m.metallic_specular = 0.0
			m.roughness = 1.0
			if m.transparency == BaseMaterial3D.TRANSPARENCY_ALPHA and not ("Eye" in m.resource_name or "Brow" in m.resource_name):
				m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
				m.alpha_scissor_threshold = 0.5
			var tex := m.albedo_texture
			if tex != null:
				if not small.has(tex):
					var img := tex.get_image()
					if img != null and maxi(img.get_width(), img.get_height()) > max_tex:
						if img.is_compressed():
							img.decompress()
						var f := float(max_tex) / maxi(img.get_width(), img.get_height())
						img.resize(maxi(1, int(img.get_width() * f)), maxi(1, int(img.get_height() * f)), Image.INTERPOLATE_LANCZOS)
						img.generate_mipmaps()
						small[tex] = ImageTexture.create_from_image(img)
					else:
						small[tex] = tex
				m.albedo_texture = small[tex]
				# (a little of their own light, so that faces can be read in a dark street)
				m.emission_enabled = true
				m.emission_texture = small[tex]
				m.emission = Color.BLACK
				m.emission_operator = BaseMaterial3D.EMISSION_OP_ADD
				m.emission_energy_multiplier = 0.22
			m.normal_enabled = false
			m.normal_texture = null
	return out


## Takes what read() made. Returns false if it has no skeleton to move.
func adopt(model: Dictionary) -> bool:
	var root: Node3D = model.get("root")
	if root == null:
		return false
	add_child(root)
	var found := root.find_children("*", "Skeleton3D", true, false)
	if found.is_empty():
		return true # (it can stand there, at least)
	_sk = found[0]
	for k in model.bones:
		var b := _sk.find_bone(str(model.bones[k]))
		if b >= 0:
			_bones[k] = b
			_rest[b] = _sk.get_bone_rest(b).basis.get_rotation_quaternion()
			_frame[b] = _sk.get_bone_global_rest(b).basis.orthonormalized()
	_ph = randf() * 6.0
	_t = randf() * 9.0
	tick(0.0, false, false)
	return true


## Turns a bone around one of the model's own axes (x: to its left, y: up, z: the way it faces), from how it rests.
func _turn(bone: String, rot: Basis) -> void:
	if not _bones.has(bone):
		return
	var b: int = _bones[bone]
	var f: Basis = _frame[b]
	_sk.set_bone_pose_rotation(b, (_rest[b] as Quaternion) * (f.inverse() * rot * f).get_rotation_quaternion())


func tick(dt: float, moving: bool, fast: bool) -> void:
	if _sk == null:
		return
	_t += dt
	_move = move_toward(_move, 1.0 if moving else 0.0, dt * 6.0)
	_tsm = lerpf(_tsm, clampf(turn, -1.3, 1.3), minf(1.0, dt * 7.0))
	# turning on the spot: small steps, so the feet do not slide round
	var spot := clampf(absf(_tsm) / 0.9, 0.0, 1.0) * (1.0 - _move)
	_ph += dt * ((11.5 if fast else 7.6) * _move + 9.0 * spot)
	var s := sin(_ph)
	var c := cos(_ph)
	var stride := (0.62 if fast else 0.44) * _move + 0.14 * spot
	var breath := sin(_t * 1.7) * 0.012
	_cr = lerpf(_cr, crouch, minf(1.0, dt * 9.0))
	_da = lerpf(_da, dash, minf(1.0, dt * 18.0))
	stride *= 1.0 - 0.45 * _cr
	# the legs: thighs swing, knees bend on the way forward
	_turn("leftUpperLeg", Basis(Vector3.RIGHT, -s * stride - 0.75 * _cr))
	_turn("rightUpperLeg", Basis(Vector3.RIGHT, s * stride - 0.75 * _cr))
	_turn("leftLowerLeg", Basis(Vector3.RIGHT, maxf(0.0, c) * stride * 1.5 + 0.03 + 1.25 * _cr))
	_turn("rightLowerLeg", Basis(Vector3.RIGHT, maxf(0.0, -c) * stride * 1.5 + 0.03 + 1.25 * _cr))
	# the arms: down from the "T" they are modelled in, swinging against the legs, elbows a little bent
	var down := 1.22
	var swing := (0.5 if fast else 0.3) * _move
	_turn("leftUpperArm", Basis(Vector3.RIGHT, s * swing) * Basis(Vector3.BACK, -down + breath))
	_turn("rightUpperArm", Basis(Vector3.RIGHT, -s * swing) * Basis(Vector3.BACK, down - breath))
	var bend := 0.16 + (0.75 if fast else 0.22) * _move
	_turn("leftLowerArm", Basis(Vector3.UP, -bend - maxf(0.0, -s) * swing))
	_turn("rightLowerArm", Basis(Vector3.UP, bend + maxf(0.0, s) * swing))
	# the body: leans into a run, breathes, the head keeps level
	var lean := (0.2 if fast else 0.05) * _move + 0.22 * _cr + 0.45 * _da
	# the head looks where it is going first, the shoulders follow, and it leans into a turn taken at a walk
	_turn("spine", Basis(Vector3.BACK, -_tsm * 0.12 * _move) * Basis(Vector3.RIGHT, lean + breath))
	_turn("chest", Basis(Vector3.UP, s * 0.07 * _move + _tsm * 0.22))
	_turn("neck", Basis(Vector3.UP, _tsm * 0.2))
	_turn("head", Basis(Vector3.UP, _tsm * 0.38) * Basis(Vector3.RIGHT, -lean * 0.6 - breath))
	if _bones.has("hips"):
		var hb: int = _bones["hips"]
		var p := _sk.get_bone_rest(hb).origin
		_sk.set_bone_pose_position(hb, p + Vector3(0, absf(c) * 0.025 * _move - 0.012 * _move - p.y * 0.19 * _cr, 0))
