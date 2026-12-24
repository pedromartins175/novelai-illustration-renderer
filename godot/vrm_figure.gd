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
var _hips_h := 0.9       # how high the hips are when it stands (metres of the game)
var _sit_h := -1.0       # …and in the file's own sitting animation, if it has one
var _climb_y: PackedFloat32Array = [] # how the file's own climbing animation rises (0 → 1), in 33 steps
var _down_h := -1.0      # how high the hips are in the file's own lying pose
var _hold := 0.0         # a moment in which a newly chosen animation still runs, so that the change into it is blended
var _reach := -1.0       # how high the hands are in the file's own hanging pose (-1: it has none)
var _jump_win: Array = [] # the part of the file's jump animation that is in the air: [from, to] in seconds
const JUMP_AIR := 0.64   # how long a full jump of the game is in the air (seconds)
const SPRINT_FROM := 6.5 # from this speed (m/s) a sprint animation is used, if the file has one
var _pace := {}       # the speed (m/s) each of the file's walking animations was made for
var _now := ""        # the file's animation that is playing
var _ease := 0.0      # just left an animation of the file: the limbs go over to the poses made by hand, not at once
var _k := 1.0
var _fights := {}     # the file's animations of a fight, kept apart from all others: "Fight_…" → {an, len, hit (when it lands), pace}
var _fan := -1        # which move is being shown (fgt_n)
var _fight_on := false
var _from := PackedVector4Array() # the pose it was in when the move began, and how far it has left it (0 → 1)
var _from_y := Vector3.ZERO
var _mix := 1.0
var _mix_for := 0.1
var _tips := {}       # "hand_l" … → bone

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
	if _bones.has("hips"):
		_hips_h = (_to_fig() * _sk.get_bone_global_rest(_bones["hips"]).origin).y
	# the file's own animations, if it brings any: they are used instead of moving the limbs by hand
	var players := root.find_children("*", "AnimationPlayer", true, false)
	if not players.is_empty():
		_ap = players[0]
		_ap.mixer_applied.connect(_hold_arms) # (over whatever the file's animation does with them)
		var hips_name := _sk.get_bone_name(_bones["hips"]) if _bones.has("hips") else ""
		# (of several that fit, the plainest wins: forward and on the spot, not backward, sideways or holding something)
		var best := {}
		for an in _ap.get_animation_list():
			var low := str(an).to_lower()
			if "fight_" in low: # (they are named for what they are, and are never a walk, a dash or a fall)
				_fights["Fight_" + str(an).substr(low.find("fight_") + 6)] = {"an": str(an)}
				continue
			var kind := ""
			if low.begins_with("sit") or "_sit" in low or "seated" in low: kind = "sit"
			elif "vault" in low: kind = "vault"
			elif "shimmy" in low: kind = "shimmy_l" if (low.ends_with("_l") or "left" in low) else "shimmy_r"
			elif low.begins_with("slide") or "_slide" in low: kind = "slide"
			elif "tumble" in low or low == "roll" or "roll_forward" in low: kind = "roll"
			elif "skydive" in low or "lying" in low or "knocked" in low: kind = "down"
			elif ("kneel" in low and "stand" in low) or "get_up" in low or "getup" in low or low.begins_with("stand_up"): kind = "rise"
			elif "ledge_hang" in low or ("hang" in low and "idle" in low): kind = "hang"
			elif "ledge_climb" in low or "climbing_up" in low or "climb_up" in low or "mantle" in low: kind = "climb"
			elif "sneak" in low or "crouch" in low or "stealth" in low: kind = "sneak"
			elif "dash" in low or "roll" in low or "dodge" in low: kind = "dash"
			elif "jump" in low or "leap" in low or "hop" in low: kind = "jump"
			elif "fall" in low and not "down" in low: kind = "fall"
			elif "sprint" in low: kind = "sprint"
			elif "run" in low or "jog" in low: kind = "run"
			elif "walk" in low: kind = "walk"
			elif "idle" in low or "stand" in low or "breath" in low: kind = "idle"
			if kind == "":
				continue
			var score := 100.0 - low.length() * 0.5
			if "inplace" in low or "in_place" in low or "in place" in low: score += 30.0
			if "forward" in low: score += 20.0
			if kind in ["vault", "hang", "climb", "roll", "down", "rise", "slide", "shimmy_l", "shimmy_r"]: score += 200.0 # (named for it: nothing to weigh)
			for bad in ["back", "left", "right", "gun", "sword", "turn", "jump", "stop", "start", "kneel", "injur", "drunk", "sad", "and_", "flip", "over", "wall", "attack", "kick"]:
				if bad in low and not (bad == "jump" and kind == "jump"): score -= 60.0
			if kind == "idle" and low.begins_with("idle"): score += 30.0
			if kind == "sit" and ("down" in low or "up" in low or "stand" in low or "floor" in low or "ground" in low): score -= 60.0 # (sitting, not getting there)
			if kind == "idle": score -= _yaw_range(_ap.get_animation(an), hips_name) * 0.8 # (standing still means not turning about)
			if not best.has(kind) or score > float(best[kind]):
				best[kind] = score
				_clips[kind] = an
		for kind in _clips:
			var an: String = _clips[kind]
			if kind in ["walk", "run", "sprint", "sneak"]:
				var made := _made_for(_ap.get_animation(an))
				_pace[kind] = made if made > 0.3 else {"walk": 1.4, "run": 4.6, "sprint": 7.0, "sneak": 1.4}[kind]
			var a := _ap.get_animation(an)
			a.loop_mode = Animation.LOOP_NONE if kind in ["jump", "vault", "hang", "climb", "roll", "rise", "slide"] else Animation.LOOP_LINEAR
			if kind == "jump":
				_jump_win = _air_part(a, hips_name)
			# (an animation that walks away from the spot would fight the game: the hips stay over the feet)
			for t in a.get_track_count():
				if a.track_get_type(t) == Animation.TYPE_POSITION_3D and hips_name != "" and str(a.track_get_path(t)).ends_with(":" + hips_name) and a.track_get_key_count(t) > 0:
					var first: Vector3 = a.track_get_key_value(t, 0)
					if kind == "sit": # (it may sit somewhere beside where it stood: the hips go over the feet's place)
						_sit_h = (_to_fig() * first).y
						var home := _sk.get_bone_rest(_bones["hips"]).origin
						first = Vector3(home.x, first.y, home.z)
					if kind == "down":
						_down_h = (_to_fig() * first).y
					if kind == "climb": # (how it rises is kept: the game lifts the figure by it)
						var lo := first.y
						var hi := (a.track_get_key_value(t, a.track_get_key_count(t) - 1) as Vector3).y
						_climb_y = PackedFloat32Array()
						if hi - lo > 0.3:
							for i in 33:
								_climb_y.append(clampf((a.position_track_interpolate(t, a.length * i / 32.0).y - lo) / (hi - lo), 0.0, 1.0))
					if kind in ["vault", "hang", "climb", "shimmy_l", "shimmy_r"]: # (the game moves the figure itself: the hips stay where they rest)
						first = _sk.get_bone_rest(_bones["hips"]).origin
						for kf2 in a.track_get_key_count(t):
							a.track_set_key_value(t, kf2, first)
						continue
					for kf in a.track_get_key_count(t):
						var v: Vector3 = a.track_get_key_value(t, kf)
						# (a jump of the file must not lift the hips as well: the game does the rising)
						a.track_set_key_value(t, kf, Vector3(first.x, minf(v.y, first.y) if kind in ["jump", "fall"] else v.y, first.z))
		_fight_read(hips_name)
	if _clips.has("hang"):
		var ha := _ap.get_animation(_clips["hang"])
		var sum := 0.0
		var hands := 0
		for hb in _sk.get_bone_count():
			if _plain(_sk.get_bone_name(hb)) in ["lefthand", "righthand", "handl", "handr", "lhand", "rhand"]:
				sum += _bone_at(ha, ha.length * 0.93, hb).y
				hands += 1
		if hands > 0:
			_reach = sum / hands + 0.06
	_ph = randf() * 6.0
	_t = randf() * 9.0
	tick(0.0, false, false)
	return true


## The file's animations of a fight: the hips stay over the feet, and when each blow lands is read from the hand or foot.
func _fight_read(hips_name: String) -> void:
	for n in _fights:
		var q: Dictionary = _fights[n]
		var a := _ap.get_animation(q.an)
		q["len"] = a.length
		q["pace"] = 1.0
		if n in ["Fight_Walk", "Fight_Back", "Fight_Limp", "Fight_Run"]:
			q.pace = maxf(0.3, _made_for(a))
		a.loop_mode = Animation.LOOP_LINEAR if n in ["Fight_Walk", "Fight_Back", "Fight_Limp", "Fight_Threat", "Fight_Run", "Fight_Charge", "Fight_Talk", "Fight_Pound"] else Animation.LOOP_NONE
		for t in a.get_track_count():
			if a.track_get_type(t) == Animation.TYPE_POSITION_3D and hips_name != "" and str(a.track_get_path(t)).ends_with(":" + hips_name):
				var home := _sk.get_bone_rest(_bones["hips"]).origin
				for k in a.track_get_key_count(t):
					var y := (a.track_get_key_value(t, k) as Vector3).y # (the game itself carries her through the air)
					a.track_set_key_value(t, k, Vector3(home.x, minf(y, home.y) if n == "Fight_Fly" else y, home.z))
		q["hit"] = 0.0
		if FightPose.BLOWS.has(n):
			var got := _lands(a, ["foot_l", "foot_r"] if n in FightPose.FEET else ["hand_l", "hand_r"], n == "Fight_Upper")
			q["hit"] = got[0]
			q["tip"] = got[1]


## When a blow lands (seconds into its animation): the hand or the foot is farthest from the hips then, and in front; in an
## uppercut it is the one that comes up from below, near the top of its way. [when, which]
func _lands(a: Animation, with: Array, rising := false) -> Array:
	var on := {} # (bone → its tracks)
	for t in a.get_track_count():
		var path := str(a.track_get_path(t))
		var b := _sk.find_bone(path.get_slice(":", path.get_slice_count(":") - 1))
		if b >= 0 and a.track_get_type(t) in [Animation.TYPE_ROTATION_3D, Animation.TYPE_POSITION_3D]:
			if not on.has(b): on[b] = {}
			on[b][a.track_get_type(t)] = t
	var to_fig := _to_fig()
	var best := -1e9
	var at := a.length * 0.4
	var which: String = with[-1]
	for w in with:
		var chain: Array = []
		var b2 := _tip_bone(w)
		while b2 >= 0:
			chain.push_front(b2)
			b2 = _sk.get_bone_parent(b2)
		var ys: Array = []
		for i in 61:
			var time := a.length * i / 60.0
			var x := Transform3D.IDENTITY
			var hip := Vector3.ZERO
			for b in chain:
				var rest := _sk.get_bone_rest(b)
				var r := rest.basis.get_rotation_quaternion()
				var o := rest.origin
				if on.has(b):
					if on[b].has(Animation.TYPE_ROTATION_3D): r = a.rotation_track_interpolate(on[b][Animation.TYPE_ROTATION_3D], time)
					if on[b].has(Animation.TYPE_POSITION_3D): o = a.position_track_interpolate(on[b][Animation.TYPE_POSITION_3D], time)
				x = x * Transform3D(Basis(r), o)
				if b == int(_bones.get("hips", -1)):
					hip = to_fig * x.origin
			var d := to_fig * x.origin - hip
			ys.append(d.y)
			var far := Vector2(d.x, d.z).length() * signf(d.z) + 0.5 * d.y
			if far > best and not rising:
				best = far
				at = time
				which = w
		if rising:
			if w == with[0]:
				best = -1e9
			var low := ys.find(ys.min())
			var top: float = ys.slice(low).max()
			if top - float(ys[low]) > best:
				best = top - float(ys[low])
				which = w
				for i in range(low, 61):
					if float(ys[i]) >= float(ys[low]) + 0.9 * best:
						at = a.length * i / 60.0
						break
	return [at, which]


func _tip_bone(what: String) -> int:
	if not _tips.has(what):
		var left := what.ends_with("_l")
		var side := "left" if left else "right"
		var s1 := "l" if left else "r"
		var part := what.get_slice("_", 0)
		var b: int = _bones.get(side + part.capitalize(), -1)
		for i in (_sk.get_bone_count() if b < 0 else 0):
			if _plain(_sk.get_bone_name(i)) in [side + part, part + s1, s1 + part]:
				b = i
				break
		_tips[what] = b if b >= 0 else int(_bones.get(side + ("LowerArm" if part == "hand" else "LowerLeg"), -1))
	return _tips[what]


func blow_tip(blow: String) -> String:
	return str(_fights[blow].tip) if _fights.has(blow) and _fights[blow].has("tip") else super.blow_tip(blow)


func has_move(what: String) -> bool:
	return _fights.has(what)


func tip(what: String) -> Vector3:
	if _sk == null or _tip_bone(what) < 0:
		return super.tip(what)
	return _sk.global_transform * _sk.get_bone_global_pose(_tip_bone(what)).origin


const OTHER := {"Fight_Run": "Fight_Walk", "Fight_Round": "Fight_Kick", "Fight_Spin": "Fight_Kick", "Fight_Fly": "Fight_Kick", "Fight_Shove": "Fight_Straight", "Fight_Pound": "Fight_Alert"}


## Which animation of the file shows the move it is in, and where in it that is: [name, seconds] ([] none: by hand).
func _fight_at() -> Array:
	var n := fgt
	if n == "Fight_Idle": # (on guard: how a blow begins)
		n = "Fight_Jab_L" if _fights.has("Fight_Jab_L") else "Fight_Straight"
		return [n, 0.0] if _fights.has(n) else []
	if n == "Fight_Dazed":
		return ["Fight_Hit_Face", float(_fights["Fight_Hit_Face"].len) * (0.42 + 0.10 * sin(Time.get_ticks_msec() / 260.0))] if _fights.has("Fight_Hit_Face") else []
	if n == "Fight_Stand": # (nobody he would have to fight: how he stands anyway)
		return []
	if not _fights.has(n): # (the next best of what there is)
		n = str(OTHER.get(n, n))
	if not _fights.has(n):
		return []
	var q: Dictionary = _fights[n]
	var ln: float = q.len
	if n == "Fight_Charge": # (he crouches for it, then he runs)
		return [n, 0.0] if fgt_at < fgt_hit - 0.05 else [n, -1.0]
	if FightPose.BLOWS.has(n):
		# (not faster than twice its own pace: what was too long of the drawing back is left out)
		var hit: float = q.hit
		if fgt_at < fgt_hit:
			return [n, lerpf(maxf(0.0, hit - fgt_hit * 2.0), hit, fgt_at / maxf(0.01, fgt_hit))]
		return [n, minf(ln, hit + (fgt_at - fgt_hit) * minf(2.2, (ln - hit) / maxf(0.05, fgt_len - fgt_hit)))]
	var k := clampf(fgt_at / maxf(0.05, fgt_len), 0.0, 1.0)
	match n:
		"Fight_Block": return [n, ln * (0.26 if fgt_len <= 0.0 else lerpf(0.26, 0.5, k))]
		"Fight_Parry": return [n, ln * lerpf(0.36, 0.62, k)]
		"Fight_Dodge": return [n, ln * lerpf(0.12, 0.5, k)]
		"Fight_Hit_Face", "Fight_Hit_Body": return [n, ln * 0.13 + minf(fgt_at * 1.7, ln * 0.62 * maxf(k, 0.3))]
		"Fight_Down": return [n, lerpf(ln * 0.16, ln * 0.97, clampf(fgt_at / 1.25, 0.0, 1.0))]
		"Fight_Balance": return [n, clampf(fgt_at, 0.0, 1.35)]
		"Fight_GetUp": return [n, ln * lerpf(0.04, 0.68, k)]
		"Fight_Alert": return [n, minf(ln * 0.95, fgt_at)]
	return [n, -1.0] # (a loop: it runs)


func _fight_clip(dt: float) -> bool:
	var q := _fight_at() if _ap != null else []
	if q.is_empty():
		return false
	var an: String = _fights[q[0]].an
	var at: float = q[1]
	_fight_on = true
	_proc = false
	position.y = lerpf(position.y, 0.0, minf(1.0, dt * 12.0))
	rotation.x = 0.0
	rotation.z = lerpf(rotation.z, 0.0, minf(1.0, dt * 10.0))
	_fph += dt
	# (the change into it is made here, bone by bone from the pose it was in: _hold_arms)
	if _now != an or _fan != fgt_n and at >= 0.0:
		_from = PackedVector4Array()
		for b in _sk.get_bone_count():
			var r := _sk.get_bone_pose_rotation(b)
			_from.append(Vector4(r.x, r.y, r.z, r.w))
		_from_y = _sk.get_bone_pose_position(_bones["hips"]) if _bones.has("hips") else Vector3.ZERO
		_mix = 0.0
		_mix_for = 0.06 if FightPose.BLOWS.has(fgt) or fgt in ["Fight_Block", "Fight_Parry", "Fight_Dodge"] else (0.3 if fgt in ["Fight_GetUp", "Fight_Alert", "Fight_Limp"] else 0.11)
		_ap.play(an, 0.0)
		_now = an
	_fan = fgt_n
	_mix += dt / _mix_for
	if at < 0.0:
		_ap.speed_scale = 0.0 if dt <= 0.0 else (clampf(absf(fgt_pace) / float(_fights[q[0]].pace), 0.5, 2.6) if q[0] in ["Fight_Walk", "Fight_Back", "Fight_Limp", "Fight_Run"] else (1.35 if q[0] == "Fight_Charge" else 1.0))
		return true
	if not _ap.is_playing():
		_ap.play(an, 0.0)
	_ap.speed_scale = 0.0
	_ap.seek(at, true)
	return true


## The same by hand, for a model whose file has nothing for it.
func _fight_hand() -> void:
	var p := _fp
	var tw := p[FightPose.TWIST]
	var lean := p[FightPose.LEAN]
	var lie := -p[FightPose.TILT]
	var was := _k
	_k = _fw
	_turn("hips", Basis(Vector3.RIGHT, -1.5 * lie) * Basis(Vector3.BACK, p[FightPose.ROLL]))
	_turn("spine", Basis(Vector3.UP, tw * 0.5) * Basis(Vector3.RIGHT, lean * 0.6))
	_turn("chest", Basis(Vector3.UP, tw * 0.5) * Basis(Vector3.RIGHT, lean * 0.4))
	_turn("neck", Basis(Vector3.UP, -tw * 0.35))
	_turn("head", Basis(Vector3.UP, -tw * 0.5) * Basis(Vector3.RIGHT, p[FightPose.HEAD] - lean * 0.5))
	for q in [["left", FightPose.LA, 1.0, _down_l], ["right", FightPose.RA, -1.0, _down_r]]:
		var up := p[q[1]] - lean
		var out: float = p[q[1] + 2] * q[2]
		_turn(q[0] + "UpperArm", Basis(Vector3.UP, -tw * 0.8 + out * absf(sin(up))) * Basis(Vector3.BACK, out * absf(cos(up))) * Basis(Vector3.RIGHT, up) * Basis(Vector3.BACK, -float(q[3]) * float(q[2]) * 1.2))
		_turn(q[0] + "LowerArm", Basis(Vector3.UP, -p[q[1] + 1] * float(q[2])))
	for q in [["left", FightPose.LT], ["right", FightPose.RT]]:
		_turn(q[0] + "UpperLeg", Basis(Vector3.RIGHT, p[q[1]]))
		_turn(q[0] + "LowerLeg", Basis(Vector3.RIGHT, p[q[1] + 1]))
	_k = was
	if _bones.has("hips"):
		var hb: int = _bones["hips"]
		var h := _sk.get_bone_rest(hb).origin
		_sk.set_bone_pose_position(hb, h - Vector3(0, h.y * lerpf(FightPose.drop(p) / 0.895, 0.86, lie) * _fw, 0))


## A model that is not a VRM comes in any size and place: it is made "height" metres tall, with its feet on the ground.
func _fit(root: Node3D, height: float) -> void:
	var box := Assets.bounds(root)
	if box.size.y < 0.001:
		return
	var s := height / box.size.y
	root.scale *= s
	root.position -= Vector3(box.get_center().x, box.position.y, box.get_center().z) * s


func climb_rise(p: float) -> float:
	if _climb_y.size() < 33:
		return super.climb_rise(p)
	var x := clampf(p, 0.0, 1.0) * 32.0
	var i := mini(int(x), 31)
	return lerpf(_climb_y[i], _climb_y[i + 1], x - i)


## How high above its feet the hands are when it hangs from an edge.
func hang_reach() -> float:
	return _reach if _reach > 1.0 else 1.9


## Where a bone is (in the figure's own space) at a moment of one of the file's animations.
func _bone_at(a: Animation, time: float, bone: int) -> Vector3:
	var chain: Array = []
	var at := bone
	while at >= 0:
		chain.push_front(at)
		at = _sk.get_bone_parent(at)
	var g := Transform3D.IDENTITY
	for b in chain:
		var rest := _sk.get_bone_rest(b)
		var q := rest.basis.get_rotation_quaternion()
		var o := rest.origin
		for t in a.get_track_count():
			var path := str(a.track_get_path(t))
			if _sk.find_bone(path.get_slice(":", path.get_slice_count(":") - 1)) != b:
				continue
			if a.track_get_type(t) == Animation.TYPE_ROTATION_3D: q = a.rotation_track_interpolate(t, time)
			elif a.track_get_type(t) == Animation.TYPE_POSITION_3D: o = a.position_track_interpolate(t, time)
		g = g * Transform3D(Basis(q), o)
	return _to_fig() * g.origin


## The skeleton's place in the figure (its size above all).
func _to_fig() -> Transform3D:
	var to_fig := Transform3D.IDENTITY
	var node: Node3D = _sk
	while node != null and node != self:
		to_fig = node.transform * to_fig
		node = node.get_parent() as Node3D
	return to_fig


## The speed a walking or running animation was made for: how fast a foot goes backward while it is on the ground
## (in metres a second of the game). 0 when it cannot be told.
func _made_for(a: Animation) -> float:
	var foot := -1
	for b in _sk.get_bone_count():
		if _plain(_sk.get_bone_name(b)) in ["leftfoot", "footl", "lfoot"]:
			foot = b
	if foot < 0 or a == null or a.length < 0.1:
		return 0.0
	var chain: Array = []
	var at := foot
	while at >= 0:
		chain.push_front(at)
		at = _sk.get_bone_parent(at)
	var rot_of := {}
	var pos_of := {}
	for t in a.get_track_count():
		var path := str(a.track_get_path(t))
		var b := _sk.find_bone(path.get_slice(":", path.get_slice_count(":") - 1))
		if b < 0:
			continue
		if a.track_get_type(t) == Animation.TYPE_ROTATION_3D: rot_of[b] = t
		elif a.track_get_type(t) == Animation.TYPE_POSITION_3D: pos_of[b] = t
	var to_fig := _to_fig()
	# an animation that goes away from the spot: its pace is how far the hips get
	for hb in _sk.get_bone_count():
		if _plain(_sk.get_bone_name(hb)) in ["hips", "pelvis"] and pos_of.has(hb) and a.track_get_key_count(pos_of[hb]) > 1:
			var k0: Vector3 = to_fig.basis * (a.track_get_key_value(pos_of[hb], 0) as Vector3)
			var k1: Vector3 = to_fig.basis * (a.track_get_key_value(pos_of[hb], a.track_get_key_count(pos_of[hb]) - 1) as Vector3)
			var gone := Vector2(k1.x - k0.x, k1.z - k0.z).length()
			if gone > 0.4:
				return gone / a.length
	var n := 48
	var pts: Array = []
	for i in n:
		var time := a.length * i / n
		var g := Transform3D.IDENTITY
		for b in chain:
			var rest := _sk.get_bone_rest(b)
			var q: Quaternion = a.rotation_track_interpolate(rot_of[b], time) if rot_of.has(b) else rest.basis.get_rotation_quaternion()
			var o: Vector3 = a.position_track_interpolate(pos_of[b], time) if pos_of.has(b) else rest.origin
			g = g * Transform3D(Basis(q), o)
		pts.append(to_fig * g.origin)
	var low := 1e9
	var high := -1e9
	for p in pts:
		low = minf(low, (p as Vector3).y)
		high = maxf(high, (p as Vector3).y)
	var speeds: Array = []
	for i in n:
		var p: Vector3 = pts[i]
		var q2: Vector3 = pts[(i + 1) % n]
		if p.y < low + 0.03 and q2.y < low + 0.03:
			speeds.append(Vector2(p.x - q2.x, p.z - q2.z).length() / (a.length / n))
	if speeds.size() < 3:
		return 0.0
	speeds.sort()
	return float(speeds[speeds.size() / 2])


## The part of a jump animation in which the feet are off the ground: [from, to] in seconds, read from how the hips rise.
## (Such an animation begins with bending the knees and ends with getting up again; in the game the jump begins at once.)
func _air_part(a: Animation, hips_name: String) -> Array:
	if a == null or hips_name == "":
		return []
	for t in a.get_track_count():
		if a.track_get_type(t) == Animation.TYPE_POSITION_3D and str(a.track_get_path(t)).ends_with(":" + hips_name) and a.track_get_key_count(t) > 3:
			var n := a.track_get_key_count(t)
			var first: float = (a.track_get_key_value(t, 0) as Vector3).y
			var top := 0
			for k in n:
				if (a.track_get_key_value(t, k) as Vector3).y > (a.track_get_key_value(t, top) as Vector3).y:
					top = k
			var high: float = (a.track_get_key_value(t, top) as Vector3).y
			if high - first < 0.12: # (it does not leave the ground at all)
				return []
			var from := top
			while from > 0 and (a.track_get_key_value(t, from) as Vector3).y > first + (high - first) * 0.06:
				from -= 1
			var to := top
			while to < n - 1 and (a.track_get_key_value(t, to) as Vector3).y > first + (high - first) * 0.06:
				to += 1
			var t0 := a.track_get_key_time(t, from)
			var t1 := a.track_get_key_time(t, to)
			return [t0, t1] if t1 - t0 > 0.15 else []
	return []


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
	if sit > 0.5:
		return _clips.get("sit", "")
	if air > 0.5:
		if rise < -0.2 and _clips.has("fall"): return _clips["fall"]
		return _clips.get("jump", _clips.get("fall", ""))
	if dash > 0.5 and _clips.has("dash"): return _clips["dash"]
	if crouch > 0.5 or land > 0.5:
		return _clips.get("sneak", "")
	if moving:
		# (by the speed, when the game tells it: the animation whose own pace is nearest – sped up or slowed a little to fit)
		if speed >= 0.0:
			if speed > SPRINT_FROM and _clips.has("sprint"): # (a sprint has its own way of running, whatever pace it was made for)
				return _clips["sprint"]
			var pick := ""
			var off := 1e9
			for kind in (["walk", "run"] if _clips.has("walk") or _clips.has("run") else ["sprint"]):
				if _clips.has(kind):
					var d := absf(log(maxf(speed, 0.2) / float(_pace.get(kind, 1.0))))
					if d < off:
						off = d
						pick = kind
			return _clips.get(pick, "")
		return _clips.get("run", _clips.get("walk", "")) if fast else _clips.get("walk", "")
	return _clips.get("idle", "")


## How fast the file's animation has to play for the feet to keep up with the ground.
func _rate_for(clip: String, moving: bool) -> float:
	if not moving or speed < 0.0:
		return 1.0
	for kind in _pace:
		if _clips.get(kind, "") == clip:
			return clampf(speed / float(_pace[kind]), 0.5, 2.0)
	return 1.0


## Turns a bone around one of the model's own axes (x: to its left, y: up, z: the way it faces), from how it rests.
func _turn(bone: String, rot: Basis) -> void:
	if not _bones.has(bone):
		return
	var b: int = _bones[bone]
	var f: Basis = _frame[b]
	var to := (_rest[b] as Quaternion) * (f.inverse() * rot * f).get_rotation_quaternion()
	_sk.set_bone_pose_rotation(b, to if _k >= 1.0 else _sk.get_bone_pose_rotation(b).slerp(to, _k))


## Carrying something: the forearms forward, whatever the rest of the body does.
func _hold_arms() -> void:
	if _fight_on and _mix < 1.0 and _sk != null and _from.size() == _sk.get_bone_count():
		var w := smoothstep(0.0, 1.0, _mix)
		for b in _from.size():
			_sk.set_bone_pose_rotation(b, Quaternion(_from[b].x, _from[b].y, _from[b].z, _from[b].w).slerp(_sk.get_bone_pose_rotation(b), w))
		if _bones.has("hips"):
			_sk.set_bone_pose_position(_bones["hips"], _from_y.lerp(_sk.get_bone_pose_position(_bones["hips"]), w))
	if _fight_on and fgt != "" and _sk != null and _bones.has("spine") and not fgt in ["Fight_Down", "Fight_GetUp"]:
		# (over the file's animation: it breathes, and stoops the more it has taken)
		var sb: int = _bones["spine"]
		var br := sin(Time.get_ticks_msec() / 1000.0 * (2.6 + 2.6 * fgt_tired))
		var bf: Basis = _sk.get_bone_global_pose(_sk.get_bone_parent(sb)).basis.orthonormalized() if _sk.get_bone_parent(sb) >= 0 else Basis()
		var tilt := Basis(Vector3.RIGHT, 0.02 * br + (0.30 + 0.05 * br) * fgt_tired)
		_sk.set_bone_pose_rotation(sb, (bf.inverse() * tilt * bf).get_rotation_quaternion() * _sk.get_bone_pose_rotation(sb))
	if _hd < 0.01 or _sk == null:
		return
	for q in [["leftUpperArm", Basis(Vector3.RIGHT, -0.35) * Basis(Vector3.BACK, -_down_l)], ["rightUpperArm", Basis(Vector3.RIGHT, -0.35) * Basis(Vector3.BACK, _down_r)],
			["leftLowerArm", Basis(Vector3.UP, -1.25)], ["rightLowerArm", Basis(Vector3.UP, 1.25)]]:
		if _bones.has(q[0]):
			var b: int = _bones[q[0]]
			var f: Basis = _frame[b]
			var to := (_rest[b] as Quaternion) * (f.inverse() * (q[1] as Basis) * f).get_rotation_quaternion()
			_sk.set_bone_pose_rotation(b, _sk.get_bone_pose_rotation(b).slerp(to, _hd))


func tick(dt: float, moving: bool, fast: bool) -> void:
	_hd = lerpf(_hd, hold, minf(1.0, dt * 12.0))
	if floor_sit > 0.0: # (someone hurt, sitting on the ground; someone who dare not move, crouched low)
		sit = floor_sit
		seat = 0.14
	if cower > 0.0:
		crouch = cower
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
	var by_hand := false
	if fgt != "":
		if _fight_clip(dt):
			return
		by_hand = _fight_step(dt)
	elif _fw > 0.0 or _fight_on: # (it is over)
		by_hand = _fight_step(dt) and _proc
		_fight_on = false
		if _fw <= 0.0 and _bones.has("hips") and _proc:
			_sk.set_bone_pose_rotation(_bones["hips"], _rest[_bones["hips"]])
	rotation.z = lerpf(rotation.z, bank, minf(1.0, dt * 10.0))
	# sitting: the hips come down onto the seat (wherever the pose itself has them)
	_si = lerpf(_si, sit, minf(1.0, dt * 9.0))
	position.y = (seat + 0.09 - (_sit_h if _sit_h > 0.0 else _hips_h)) * _si
	var act := "hang" if hang > 0.5 else ("climb" if climb >= 0.0 else ("vault" if vault >= 0.0 else ("roll" if roll >= 0.0 else ("down" if down > 0.5 else ("rise" if rise_up >= 0.0 else ("plunge" if plunge > 0.5 else ""))))))
	_dn = lerpf(_dn, down, minf(1.0, dt * (14.0 if down > 0.5 or (rise_up >= 0.0 and _clips.has("rise")) else 3.0)))
	if _ap != null and act == "plunge" and _clips.has("down"):
		# (a long fall: the file's falling animation, running; a bad landing then lies where it leaves off)
		var fa: String = _clips["down"]
		if _now != fa:
			_ap.play(fa, 0.4)
			_now = fa
		_ap.speed_scale = 1.0
		_proc = false
		return
	if _ap != null and act == "rise" and not _clips.has("rise"):
		act = ""
	if _ap != null and act == "hang" and absf(shimmy) > 0.1 and _clips.has("shimmy_l" if shimmy < 0.0 else "shimmy_r"):
		# (along the edge, hand over hand: the file's own animation for that side, running)
		var sa: String = _clips["shimmy_l" if shimmy < 0.0 else "shimmy_r"]
		if _now != sa:
			_ap.play(sa, 0.15)
			_now = sa
		_ap.speed_scale = 1.3
		_proc = false
		return
	if act == "" and slide >= 0.0:
		act = "slide"
	_hold = maxf(0.0, _hold - dt)
	if _clips.has("down"): # (lying: the hips come down to the ground)
		position.y -= maxf(0.0, _down_h - 0.17) * _dn
	else:
		rotation.x = 1.5 * _dn
		position.y += 0.14 * _dn
	if _ap != null and act != "" and _clips.has(act):
		# (shown by the place in the animation, not by the clock: the game says how far the move has got)
		var an: String = _clips[act]
		var ln: float = _ap.get_animation(an).length
		var at := ln * 0.93
		if act == "climb": at = ln * clampf(climb, 0.0, 1.0) * 0.98
		elif act == "vault": at = ln * lerpf(0.17, 0.56, clampf(vault, 0.0, 1.0))
		elif act == "roll": at = ln * lerpf(0.2, 0.85, clampf(roll, 0.0, 1.0))
		elif act == "down": at = _ap.current_animation_position if _now == an else ln * 0.3 # (lying where the fall left it)
		elif act == "rise": at = ln * lerpf(0.08, 0.95, clampf(rise_up, 0.0, 1.0))
		elif act == "slide": at = ln * lerpf(0.34, 0.62, clampf(slide, 0.0, 1.0))
		# (the change into it is blended only while the animation runs: so it runs for a moment, then it is held and placed)
		if _now != an:
			var blend := 0.5 if act == "rise" else (0.3 if act == "down" else 0.12)
			_ap.play(an, blend)
			_ap.seek(at, true)
			_now = an
			_hold = blend + 0.03
		if _hold > 0.0:
			_ap.speed_scale = 1.0
		else:
			_ap.speed_scale = 0.0
			_ap.seek(at, true)
		_proc = false
		return
	if _ap != null and by_hand and fgt != "":
		if not _proc:
			_ap.pause()
			_now = ""
			_proc = true
	elif _ap != null:
		var clip := _clip_for(moving, fast)
		if clip != "":
			var once := clip == str(_clips.get("jump", "-"))
			if _now != clip or (not once and not _ap.is_playing()):
				_ap.play(clip, 0.1 if once else 0.18)
				_hold = 0.2
				if once and _jump_win.size() == 2: # (straight to where the feet leave the ground)
					_ap.seek(float(_jump_win[0]), true)
				_now = clip
			_ap.speed_scale = _rate_for(clip, moving) if moving or (crouch < 0.5 and land < 0.5) or air > 0.5 or _hold > 0.0 else 0.0 # (sneaking on the spot: frozen in the crouch – once it is in it)
			if once and _jump_win.size() == 2:
				# (its time in the air is fitted to the game's jump; in a longer fall it waits just before the landing)
				_ap.speed_scale = clampf((float(_jump_win[1]) - float(_jump_win[0])) / JUMP_AIR, 0.5, 2.5) if _ap.current_animation_position < float(_jump_win[1]) - 0.05 else 0.0
			_proc = false
			return
		if not _proc:
			_ap.pause()
			_now = ""
			_proc = true
			_ease = 0.22
	_ease = maxf(0.0, _ease - dt)
	_k = 1.0 if _ease <= 0.0 else minf(1.0, dt * 16.0)
	_t += dt
	_move = move_toward(_move, 1.0 if moving else 0.0, dt * 6.0)
	_tsm = lerpf(_tsm, clampf(turn, -1.3, 1.3), minf(1.0, dt * 7.0))
	# turning on the spot: small steps, so the feet do not slide round
	var spot := clampf(absf(_tsm) / 0.9, 0.0, 1.0) * (1.0 - _move)
	var cadence := (11.5 if fast else 7.6) if speed < 0.0 else TAU * clampf(speed, 0.5, 12.0) / (3.1 if fast else 1.7)
	_ph += dt * (cadence * _move + 9.0 * spot)
	var s := sin(_ph)
	var c := cos(_ph)
	var stride := (0.62 if fast else 0.44) * _move + 0.14 * spot
	var breath := sin(_t * 1.7) * 0.012
	_cr = lerpf(_cr, maxf(crouch, land * 0.75), minf(1.0, dt * (9.0 if land <= 0.0 else 22.0)))
	_da = lerpf(_da, dash, minf(1.0, dt * 18.0))
	_ai = lerpf(_ai, air, minf(1.0, dt * 16.0))
	_ri = lerpf(_ri, rise, minf(1.0, dt * 12.0))
	stride *= (1.0 - 0.45 * _cr) * (1.0 - _ai)
	var up := clampf(_ri, 0.0, 1.0) * _ai   # in the air, going up: knees pulled in, arms thrown up
	var dn := clampf(-_ri, 0.0, 1.0) * _ai  # coming down: the legs reach for the ground
	var hung := _ai - up - dn
	stride *= 1.0 - _si
	# on an edge (when the file has no animation for it): arms up, then down while a knee comes up; thrown forward going over
	_hg = lerpf(_hg, 1.0 if act != "" else 0.0, minf(1.0, dt * 14.0))
	var arms_up := _hg
	var knee_up := 0.0
	var over := 0.0
	if climb >= 0.0:
		arms_up = _hg * (1.0 - smoothstep(0.15, 0.8, climb))
		knee_up = sin(clampf(climb, 0.0, 1.0) * PI) * _hg
	elif vault >= 0.0:
		arms_up = _hg * 0.35
		over = sin(clampf(vault, 0.0, 1.0) * PI) * _hg
		knee_up = over
	stride *= 1.0 - _hg
	var knee_sit := (1.5 if seat < 0.56 else 1.25) * _si
	# the legs: thighs swing, knees bend on the way forward (sitting: thighs on the seat, lower legs down)
	_turn("leftUpperLeg", Basis(Vector3.RIGHT, -s * stride - 0.75 * _cr - 1.05 * up - 0.55 * hung - 0.3 * dn - 1.5 * _si - 1.25 * knee_up))
	_turn("rightUpperLeg", Basis(Vector3.RIGHT, s * stride - 0.75 * _cr - 0.6 * up - 0.2 * hung + 0.15 * dn - 1.5 * _si))
	_turn("leftLowerLeg", Basis(Vector3.RIGHT, maxf(0.0, c) * stride * 1.5 + 0.03 + 1.25 * _cr + 1.5 * up + 0.9 * hung + 0.35 * dn + knee_sit + 1.5 * knee_up))
	_turn("rightLowerLeg", Basis(Vector3.RIGHT, maxf(0.0, -c) * stride * 1.5 + 0.03 + 1.25 * _cr + 1.2 * up + 0.6 * hung + 0.5 * dn + knee_sit))
	# the arms: down from the "T" they are modelled in, swinging against the legs, elbows a little bent
	var swing := (0.5 if fast else 0.3) * _move
	_turn("leftUpperArm", Basis(Vector3.RIGHT, s * swing - 0.5 * _si) * Basis(Vector3.BACK, -_down_l * (1.0 - 1.5 * up - 0.75 * hung - 0.55 * dn - 2.2 * arms_up) + breath))
	_turn("rightUpperArm", Basis(Vector3.RIGHT, -s * swing - 0.5 * _si) * Basis(Vector3.BACK, _down_r * (1.0 - 1.4 * up - 0.65 * hung - 0.6 * dn - 2.2 * arms_up) - breath))
	var bend := 0.16 + (0.75 if fast else 0.22) * _move + 0.5 * _si
	_turn("leftLowerArm", Basis(Vector3.UP, -bend - maxf(0.0, -s) * swing))
	_turn("rightLowerArm", Basis(Vector3.UP, bend + maxf(0.0, s) * swing))
	_hold_arms()
	# the body: leans into a run, breathes, the head keeps level
	var lean := (0.2 if fast else 0.05) * _move + 0.22 * _cr + 0.45 * _da + 0.7 * over - (1.1 if slide >= 0.0 else 0.0)
	# the head looks where it is going first, the shoulders follow, and it leans into a turn taken at a walk
	_turn("spine", Basis(Vector3.BACK, -_tsm * 0.12 * _move) * Basis(Vector3.RIGHT, lean + breath))
	_turn("chest", Basis(Vector3.UP, s * 0.07 * _move + _tsm * 0.22))
	_turn("neck", Basis(Vector3.UP, _tsm * 0.2))
	_turn("head", Basis(Vector3.UP, _tsm * 0.38) * Basis(Vector3.RIGHT, -lean * 0.6 - breath))
	if _bones.has("hips"):
		var hb: int = _bones["hips"]
		var p := _sk.get_bone_rest(hb).origin
		_sk.set_bone_pose_position(hb, p + Vector3(0, absf(c) * 0.025 * _move - 0.012 * _move - p.y * 0.19 * _cr, 0))
	if by_hand:
		_fight_hand()
