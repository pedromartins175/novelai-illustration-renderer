class_name VrmFigure
extends Figure
## A person as a VRM model (as VRoid Studio exports them) or a GLB model (Meshy, Mixamo, Blender), read from a file while the game runs. It stands and walks
## like the small figures do: the bones are turned by hand (hips, knees, shoulders, elbows), whatever way they were
## laid out in the file.

var _sk: Skeleton3D
var _bones := {}      # humanoid name → bone index
var _rest := {}       # bone index → rest rotation (local)
var _frame := {}      # bone index → the bone's rest frame in the model (to turn it around the model's own axes)
var _down_l := 1.22   # how far the arms come down from how they rest (a "T" needs it all, an "A" less)
var _down_r := 1.22
var _still: Node3D    # a model without a skeleton: it cannot move its limbs, it only sways
var _ap: AnimationPlayer
var _clips := {}      # idle / walk / run / sneak / dash → the name of the file's own animation, if it has one
var _proc := true     # the limbs are moved by hand (no animation of the file is playing)
var _spring: SpringBoneSimulator3D # hair that swings: the chains of bones hanging from the head
var _last_at := Vector3.ZERO
var hair_chains := 0
static var sway := true # (key H in the game)

## Bone names of the usual skeletons (Mixamo – also Meshy's –, Rigify, Unreal, Unity), without prefix, case, "_", "." or spaces.
const BONE_NAMES := {
	"hips": ["hips", "pelvis", "hip", "root"],
	"spine": ["spine", "spine01", "spine1"],
	"chest": ["spine2", "spine02", "chest", "spine1", "upperchest", "spine3"],
	"neck": ["neck", "neck01"],
	"head": ["head"],
	"leftUpperLeg": ["leftupleg", "leftthigh", "thighl", "upperlegl", "leftupperleg", "lthigh"],
	"rightUpperLeg": ["rightupleg", "rightthigh", "thighr", "upperlegr", "rightupperleg", "rthigh"],
	"leftLowerLeg": ["leftleg", "leftshin", "calfl", "lowerlegl", "leftlowerleg", "shinl", "lcalf"],
	"rightLowerLeg": ["rightleg", "rightshin", "calfr", "lowerlegr", "rightlowerleg", "shinr", "rcalf"],
	"leftUpperArm": ["leftarm", "upperarml", "leftupperarm", "lupperarm"],
	"rightUpperArm": ["rightarm", "upperarmr", "rightupperarm", "rupperarm"],
	"leftLowerArm": ["leftforearm", "lowerarml", "forearml", "leftlowerarm", "lforearm"],
	"rightLowerArm": ["rightforearm", "lowerarmr", "forearmr", "rightlowerarm", "rforearm"],
}


static func _plain(n: String) -> String:
	var t := n.to_lower()
	for cut in ["mixamorig:", "mixamorig", "def-", "bip001", "bip01", "armature|"]:
		t = t.replace(cut, "")
	for ch in ["_", ".", " ", ":", "-"]:
		t = t.replace(ch, "")
	return t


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
	out["vrm"] = j.get("extensions", {}).has("VRMC_vrm") or j.get("extensions", {}).has("VRM")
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
	if not model.get("vrm", true):
		_fit(root, float(model.get("height", 1.62)))
	var found := root.find_children("*", "Skeleton3D", true, false)
	if found.is_empty():
		_still = root # (it can stand there, at least)
		return true
	_sk = found[0]
	var names: Dictionary = model.bones
	if names.is_empty(): # (not a VRM: find the bones by their names)
		var plain := {}
		for b in _sk.get_bone_count():
			var key := _plain(_sk.get_bone_name(b))
			if not plain.has(key):
				plain[key] = _sk.get_bone_name(b)
		for k in BONE_NAMES:
			for cand in BONE_NAMES[k]:
				if plain.has(cand) and not names.values().has(plain[cand]):
					names[k] = plain[cand]
					break
	for k in names:
		var b := _sk.find_bone(str(names[k]))
		if b >= 0:
			_bones[k] = b
			_rest[b] = _sk.get_bone_rest(b).basis.get_rotation_quaternion()
			_frame[b] = _sk.get_bone_global_rest(b).basis.orthonormalized()
	# how far the arms hang already in the pose the model rests in
	for side in ["left", "right"]:
		if _bones.has(side + "UpperArm") and _bones.has(side + "LowerArm"):
			var dir := (_sk.get_bone_global_rest(_bones[side + "LowerArm"]).origin - _sk.get_bone_global_rest(_bones[side + "UpperArm"]).origin).normalized()
			var need := clampf(1.22 - asin(clampf(-dir.y, -1.0, 1.0)), 0.0, 1.4)
			if side == "left": _down_l = need
			else: _down_r = need
	_hair()
	# the file's own animations, if it brings any: they are used instead of moving the limbs by hand
	var players := root.find_children("*", "AnimationPlayer", true, false)
	if not players.is_empty():
		_ap = players[0]
		var hips_name := _sk.get_bone_name(_bones["hips"]) if _bones.has("hips") else ""
		# (of several that fit, the plainest wins: forward and on the spot, not backward, sideways or holding something)
		var best := {}
		for an in _ap.get_animation_list():
			var low := str(an).to_lower()
			var kind := ""
			if "sneak" in low or "crouch" in low or "stealth" in low: kind = "sneak"
			elif "dash" in low or "roll" in low or "dodge" in low: kind = "dash"
			elif "run" in low or "sprint" in low or "jog" in low: kind = "run"
			elif "walk" in low: kind = "walk"
			elif "idle" in low or "stand" in low or "breath" in low: kind = "idle"
			if kind == "":
				continue
			var score := 100.0 - low.length() * 0.5
			if "inplace" in low or "in_place" in low or "in place" in low: score += 30.0
			if "forward" in low: score += 20.0
			for bad in ["back", "left", "right", "gun", "sword", "turn", "jump", "stop", "start", "kneel", "injur", "drunk", "sad", "and_"]:
				if bad in low: score -= 60.0
			if kind == "idle" and low.begins_with("idle"): score += 30.0
			if kind == "idle": score -= _yaw_range(_ap.get_animation(an), hips_name) * 0.8 # (standing still means not turning about)
			if not best.has(kind) or score > float(best[kind]):
				best[kind] = score
				_clips[kind] = an
		for kind in _clips:
			var an: String = _clips[kind]
			var a := _ap.get_animation(an)
			a.loop_mode = Animation.LOOP_LINEAR
			# (an animation that walks away from the spot would fight the game: the hips stay over the feet)
			for t in a.get_track_count():
				if a.track_get_type(t) == Animation.TYPE_POSITION_3D and hips_name != "" and str(a.track_get_path(t)).ends_with(":" + hips_name) and a.track_get_key_count(t) > 0:
					var first: Vector3 = a.track_get_key_value(t, 0)
					for kf in a.track_get_key_count(t):
						var v: Vector3 = a.track_get_key_value(t, kf)
						a.track_set_key_value(t, kf, Vector3(first.x, v.y, first.z))
	_ph = randf() * 6.0
	_t = randf() * 9.0
	tick(0.0, false, false)
	return true


## Hair that swings. Every chain of two or more bones that hangs from the head (and is not part of the face) is
## given to Godot's spring-bone simulator: it lags behind when the figure moves or turns and swings back to how it
## was modelled. Long chains are softer than short ones; a few shapes on the body keep it from going through the back.
func _hair() -> void:
	if not _bones.has("head"):
		return
	var chains: Array = []
	for c in _sk.get_bone_children(_bones["head"]):
		var nm := _plain(_sk.get_bone_name(c))
		var face := false
		for part in ["eye", "jaw", "top", "end", "tongue", "teeth", "tooth", "brow", "lid", "ear", "face", "adj", "nose", "mouth", "lip", "cheek"]:
			if part in nm:
				face = true
		if face:
			continue
		var chain: Array = [c]
		var at: int = c
		while not _sk.get_bone_children(at).is_empty():
			at = _sk.get_bone_children(at)[0]
			chain.append(at)
		if chain.size() >= 2:
			chains.append(chain)
	if chains.is_empty():
		return
	_spring = SpringBoneSimulator3D.new()
	_spring.name = "Hair"
	_sk.add_child(_spring)
	_spring.set_setting_count(chains.size())
	for i in chains.size():
		var chain: Array = chains[i]
		var tip: int = chain[chain.size() - 1]
		var last_len := (_sk.get_bone_global_rest(tip).origin - _sk.get_bone_global_rest(chain[chain.size() - 2]).origin).length()
		var total := 0.0
		for k in range(1, chain.size()):
			total += (_sk.get_bone_global_rest(chain[k]).origin - _sk.get_bone_global_rest(chain[k - 1]).origin).length()
		var long := clampf((total - 0.15) / 0.8, 0.0, 1.0) # 0: a fringe … 1: hair down the back
		_spring.set_root_bone(i, chain[0])
		_spring.set_end_bone(i, tip)
		_spring.set_extend_end_bone(i, true)
		_spring.set_end_bone_direction(i, SpringBoneSimulator3D.BONE_DIRECTION_FROM_PARENT)
		_spring.set_end_bone_length(i, maxf(last_len, 0.02))
		_spring.set_radius(i, lerpf(0.015, 0.05, long))
		_spring.set_stiffness(i, lerpf(3.0, 1.5, long))
		_spring.set_drag(i, lerpf(0.5, 0.2, long))
		_spring.set_gravity(i, lerpf(0.0, 0.4, long))
		_spring.set_gravity_direction(i, Vector3.DOWN)
		_spring.set_enable_all_child_collisions(i, true)
	# what the hair must not go through: the chest and the hips
	for part in [["chest", 0.135, 0.42], ["hips", 0.15, 0.36], ["spine", 0.125, 0.34]]:
		if not _bones.has(part[0]):
			continue
		var col := SpringBoneCollisionCapsule3D.new()
		col.bone = _bones[part[0]]
		col.radius = part[1]
		col.height = part[2]
		_spring.add_child(col)
	hair_chains = chains.size()
	_spring.active = sway
	_last_at = Vector3(1e9, 0, 0)


## A model that is not a VRM comes in any size and place: it is made "height" metres tall, with its feet on the ground.
func _fit(root: Node3D, height: float) -> void:
	var box := Assets.bounds(root)
	if box.size.y < 0.001:
		return
	var s := height / box.size.y
	root.scale *= s
	root.position -= Vector3(box.get_center().x, box.position.y, box.get_center().z) * s


## How far (in degrees) an animation turns the hips left and right.
func _yaw_range(a: Animation, hips_name: String) -> float:
	if a == null or hips_name == "":
		return 0.0
	for t in a.get_track_count():
		if a.track_get_type(t) == Animation.TYPE_ROTATION_3D and str(a.track_get_path(t)).ends_with(":" + hips_name):
			var lo := 1e9
			var hi := -1e9
			for k in a.track_get_key_count(t):
				var q: Quaternion = a.track_get_key_value(t, k)
				var y := rad_to_deg(Basis(q).get_euler(EULER_ORDER_YXZ).y)
				lo = minf(lo, y)
				hi = maxf(hi, y)
			return hi - lo if hi >= lo else 0.0
	return 0.0


## Which of the file's own animations fits what the figure is doing ("" when it has none for it).
func _clip_for(moving: bool, fast: bool) -> String:
	if dash > 0.5 and _clips.has("dash"): return _clips["dash"]
	if crouch > 0.5:
		return _clips.get("sneak", "")
	if moving:
		return _clips.get("run", _clips.get("walk", "")) if fast else _clips.get("walk", "")
	return _clips.get("idle", "")


## Turns a bone around one of the model's own axes (x: to its left, y: up, z: the way it faces), from how it rests.
func _turn(bone: String, rot: Basis) -> void:
	if not _bones.has(bone):
		return
	var b: int = _bones[bone]
	var f: Basis = _frame[b]
	_sk.set_bone_pose_rotation(b, (_rest[b] as Quaternion) * (f.inverse() * rot * f).get_rotation_quaternion())


func tick(dt: float, moving: bool, fast: bool) -> void:
	if _still != null: # no skeleton: it leans into the way it goes and sways a little
		_t += dt
		_move = move_toward(_move, 1.0 if moving else 0.0, dt * 6.0)
		_cr = lerpf(_cr, crouch, minf(1.0, dt * 9.0))
		_da = lerpf(_da, dash, minf(1.0, dt * 18.0))
		_ph += dt * (11.5 if fast else 7.6) * _move
		rotation.x = (0.16 if fast else 0.06) * _move + 0.2 * _cr + 0.4 * _da
		rotation.z = sin(_ph) * 0.035 * _move
		position.y = absf(sin(_ph)) * 0.035 * _move
		return
	if _sk == null:
		return
	if _spring != null:
		if _spring.active != sway:
			_spring.active = sway
			_spring.reset()
		if is_inside_tree():
			var here := global_position
			if here.distance_to(_last_at) > 2.5: # (through a door, or put somewhere: the hair comes along, it does not whip)
				_spring.reset()
			_last_at = here
	if _ap != null:
		var clip := _clip_for(moving, fast)
		if clip != "":
			if _ap.current_animation != clip or not _ap.is_playing():
				_ap.play(clip, 0.18)
			_ap.speed_scale = 1.0 if moving or crouch < 0.5 else 0.0 # (sneaking on the spot: frozen in the crouch)
			_proc = false
			return
		if not _proc:
			_ap.stop()
			_sk.reset_bone_poses()
			_proc = true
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
	var swing := (0.5 if fast else 0.3) * _move
	_turn("leftUpperArm", Basis(Vector3.RIGHT, s * swing) * Basis(Vector3.BACK, -_down_l + breath))
	_turn("rightUpperArm", Basis(Vector3.RIGHT, -s * swing) * Basis(Vector3.BACK, _down_r - breath))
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
