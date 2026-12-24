class_name Figure
extends Node3D
## A person of the story as a small figure, in the colours the map gives them (hair, skin, clothes, ears, hat).
## It faces +Z; knees and elbows bend when it walks.

static var _mats := {}
var _body: Node3D
var _hip_l: Node3D
var _hip_r: Node3D
var _knee_l: Node3D
var _knee_r: Node3D
var _arm_l: Node3D
var _arm_r: Node3D
var _el_l: Node3D
var _el_r: Node3D
var _head: Node3D
var _tail: Node3D
var _ph := 0.0
var _t := 0.0
var _move := 0.0
var turn := 0.0   # how far it still has to turn to face where it is going (radians; + to its left): set by turn_to()
var _tsm := 0.0
var crouch := 0.0 # 1: sneaking (knees bent, low, small steps) – set by the game
var dash := 0.0   # 1: in a dash (thrown forward, arms back)
var speed := -1.0  # how fast it is moving (m/s), when the game says so: the steps keep time with it
var bank := 0.0    # leaning into a curve (radians; set by the game)
var air := 0.0    # 1: off the ground (a jump or a fall)
var rise := 0.0   # in the air: 1 going up fast … -1 coming down fast
var land := 0.0   # 1 → 0: just landed (the knees give)
var sit := 0.0    # 1: sitting (thighs forward, lower legs down) on something "seat" metres high
var seat := 0.45
var _si := 0.0
var hang := 0.0   # 1: hanging from an edge by the hands (set by the game)
var climb := -1.0 # 0 → 1: pulling itself up over an edge; -1: not
var vault := -1.0 # 0 → 1: going over something low, hands on it; -1: not
var _hg := 0.0
var roll := -1.0  # 0 → 1: rolling out of a fall; -1: not
var down := 0.0   # 1: lying where a bad fall left it
var _dn := 0.0
var plunge := 0.0 # 1: falling a long way (face down, arms out)
var rise_up := -1.0 # 0 → 1: getting up after a bad fall; -1: not
var _pl := 0.0
var slide := -1.0 # 0 → 1: sliding along the ground, feet first; -1: not
var wallrun := 0.0 # running along a wall: -1 it is on the left, 1 on the right
var wave := 0.0   # 1: an arm up, waving for someone to come (0.5: a tired wave)
var floor_sit := 0.0 # 1: sitting on the ground, legs out in front (someone hurt)
var cower := 0.0  # 1: squatting low, arms round the knees, head down (someone who dare not move)
var hold := 0.0   # 1: carrying something in front of the chest with both arms
var _hd := 0.0
var _cw := 0.0
var _wv := 0.0
var _fs := 0.0
# in a fight (fight.gd): the move it is in ("" none), how far on it is, when it lands, when it is over (seconds)
var fgt := ""
var fgt_n := 0        # (goes up with every new move, so that the same one twice begins anew)
var fgt_at := 0.0
var fgt_hit := 0.13
var fgt_len := 0.3
var fgt_pace := 0.0   # stepping about on guard (m/s; minus: backwards)
var fgt_tired := 0.0  # 0 → 1: how much it has taken
var _fw := 0.0
var _fp := PackedFloat32Array()
var _fph := 0.0
var shimmy := 0.0 # hanging from an edge and moving along it: -1 to its left, 1 to its right


## How much of the way up it has got at a point (0 → 1) of pulling itself up over an edge.
func climb_rise(p: float) -> float:
	return smoothstep(0.0, 0.64, p)


## How high above its feet the hands are when it hangs from an edge (metres).
func hang_reach() -> float:
	return 1.9
var _ai := 0.0
var _ri := 0.0
var _cr := 0.0
var _da := 0.0


func crouch_now() -> float:
	return _cr


## Turns the figure towards a heading, quickly when it is far off and gently at the end (no snapping round).
## The head and shoulders go first, and the feet step while it turns on the spot (see tick).
func turn_to(heading: float, dt: float, quick := 1.0) -> void:
	var diff := angle_difference(rotation.y, heading)
	turn = diff
	var rate := clampf(absf(diff) * 5.0, 0.9, 7.5) * quick
	rotation.y += signf(diff) * minf(absf(diff), rate * dt)


static func mat(color: Color, rough := 0.85) -> StandardMaterial3D:
	var key := color.to_html() + str(rough)
	if not _mats.has(key):
		var m := StandardMaterial3D.new()
		m.albedo_color = color
		m.roughness = rough
		_mats[key] = m
	return _mats[key]


func _part(parent: Node3D, mesh: Mesh, m: Material, pos: Vector3, scl := Vector3.ONE) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = m
	mi.position = pos
	mi.scale = scl
	parent.add_child(mi)
	return mi


func _joint(parent: Node3D, pos: Vector3) -> Node3D:
	var n := Node3D.new()
	n.position = pos
	parent.add_child(n)
	return n


func _capsule(radius: float, length: float) -> CapsuleMesh:
	var c := CapsuleMesh.new()
	c.radius = radius
	c.height = length + radius * 2.0
	c.radial_segments = 12
	c.rings = 4
	return c


static var _segs := {}


## A piece of a low-poly body: a tapering tube with flat faces, from one flattened ring (at y0) to another (at y1).
## Each face has its own normal, so it reads as cut facets, not as a smooth capsule.
static func seg(y0: float, y1: float, r0: Vector2, r1: Vector2, sides := 6, off0 := Vector3.ZERO, off1 := Vector3.ZERO) -> ArrayMesh:
	var key := "%s|%s|%s|%s|%d|%s|%s" % [y0, y1, r0, r1, sides, off0, off1]
	if _segs.has(key):
		return _segs[key]
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var a: Array = []
	var b: Array = []
	for i in sides:
		var ang := TAU * (i + 0.5) / sides
		a.append(Vector3(cos(ang) * r0.x, y0, sin(ang) * r0.y) + off0)
		b.append(Vector3(cos(ang) * r1.x, y1, sin(ang) * r1.y) + off1)
	var tri := func(p: Vector3, q: Vector3, r: Vector3, out: Vector3) -> void:
		var n := (q - p).cross(r - p).normalized()
		if n.dot(out) < 0.0:
			n = -n
		else: # (the front of a face is the side its corners run clockwise on)
			var t := q
			q = r
			r = t
		st.set_normal(n)
		st.add_vertex(p)
		st.set_normal(n)
		st.add_vertex(q)
		st.set_normal(n)
		st.add_vertex(r)
	var mid := (Vector3(0, y0, 0) + off0 + Vector3(0, y1, 0) + off1) / 2.0
	for i in sides:
		var j := (i + 1) % sides
		var out: Vector3 = ((a[i] + a[j] + b[i] + b[j]) / 4.0 - mid) * Vector3(1, 0, 1)
		tri.call(a[i], a[j], b[j], out)
		tri.call(a[i], b[j], b[i], out)
		tri.call(Vector3(0, y0, 0) + off0, a[i], a[j], Vector3(0, y0 - y1, 0))
		tri.call(Vector3(0, y1, 0) + off1, b[i], b[j], Vector3(0, y1 - y0, 0))
	var mesh := st.commit()
	_segs[key] = mesh
	return mesh


func _seg(parent: Node3D, m: Material, y0: float, y1: float, r0: Vector2, r1: Vector2, sides := 6, off0 := Vector3.ZERO, off1 := Vector3.ZERO) -> MeshInstance3D:
	return _part(parent, seg(y0, y1, r0, r1, sides, off0, off1), m, Vector3.ZERO)


## A plain low-poly person without a face: cut in flat facets, in the colours the story gives them. A woman
## ("fem", or a dress or long hair) is a little smaller and narrower in the shoulders, and has long hair by default.
func build(look: Dictionary) -> void:
	_ph = randf() * 6.0
	_t = randf() * 9.0
	_body = Node3D.new()
	add_child(_body)
	var style := str(look.get("style", ""))
	var dress: bool = look.get("dress", false)
	var fem: bool = look.get("fem", dress or style in ["long", "pony", "twin", "bob", "bun"])
	if style == "":
		style = "long" if fem else "short"
	var skin_c := Color(str(look.get("skin", "#e8b48c")))
	var hair_c := Color(str(look.get("hair", "#4a3020")))
	var shirt_c := Color(str(look.get("shirt", "#e9e6ee")))
	var skin := mat(skin_c, 0.9)
	var hair := mat(hair_c, 0.85)
	var shirt := mat(shirt_c, 0.95)
	var pants := mat(skin_c if dress else Color(str(look.get("pants", "#2f4f9a"))), 0.95)
	var shoes := mat(Color(str(look.get("shoes", "#f1f1f1"))), 0.8)
	var dark := mat(Color("1b1c22"), 0.5)
	var white := mat(Color("f4f4f4"), 0.4)
	var sh_w := 0.17 if fem else 0.205      # half the width of the shoulders
	var hip_w := 0.165 if fem else 0.155
	var waist := 0.118 if fem else 0.145
	var limb := 0.9 if fem else 1.0
	# the legs: thigh, shin, a shoe
	for side in [-1.0, 1.0]:
		var hip := _joint(_body, Vector3(side * 0.088, 0.9, 0))
		_seg(hip, pants, 0.03, -0.42, Vector2(0.084, 0.092) * limb, Vector2(0.058, 0.064) * limb)
		var knee := _joint(hip, Vector3(0, -0.42, 0))
		_seg(knee, pants, 0.02, -0.4, Vector2(0.058, 0.064) * limb, Vector2(0.042, 0.046) * limb)
		_seg(knee, shoes, -0.39, -0.475, Vector2(0.06, 0.1), Vector2(0.062, 0.135), 4, Vector3(0, 0, 0.03), Vector3(0, 0, 0.045))
		# the arms: a short sleeve, the bare arm, a fist
		var sh := _joint(_body, Vector3(side * (sh_w + 0.03), 1.4, 0))
		sh.rotation.z = side * 0.1
		_seg(sh, shirt, 0.035, -0.1, Vector2(0.06, 0.062) * limb, Vector2(0.054, 0.056) * limb)
		_seg(sh, skin, -0.1, -0.28, Vector2(0.048, 0.05) * limb, Vector2(0.04, 0.042) * limb)
		var el := _joint(sh, Vector3(0, -0.28, 0))
		_seg(el, skin, 0.015, -0.24, Vector2(0.04, 0.042) * limb, Vector2(0.03, 0.033) * limb)
		_seg(el, skin, -0.235, -0.33, Vector2(0.034, 0.04), Vector2(0.03, 0.034), 5)
		if side < 0:
			_hip_l = hip; _knee_l = knee; _arm_l = sh; _el_l = el
		else:
			_hip_r = hip; _knee_r = knee; _arm_r = sh; _el_r = el
	# the body: hips, waist, chest, shoulders, neck
	_seg(_body, shirt if dress else pants, 0.84, 1.0, Vector2(hip_w, 0.105), Vector2(hip_w - 0.01, 0.1), 8)
	_seg(_body, shirt, 1.0, 1.14, Vector2(hip_w - 0.012, 0.098), Vector2(waist, 0.09), 8)
	_seg(_body, shirt, 1.14, 1.32, Vector2(waist, 0.09), Vector2(sh_w, 0.118 if fem else 0.112), 8)
	_seg(_body, shirt, 1.32, 1.43, Vector2(sh_w, 0.118 if fem else 0.112), Vector2(sh_w - 0.035, 0.085), 8)
	if dress:
		_seg(_body, shirt, 1.0, 0.56, Vector2(hip_w, 0.11), Vector2(0.27, 0.21), 8)
	_seg(_body, skin, 1.41, 1.5, Vector2(0.05, 0.05), Vector2(0.046, 0.046), 6)
	# the head: no face, only its planes
	_head = _joint(_body, Vector3(0, 1.49, 0))
	_seg(_head, skin, 0.0, 0.09, Vector2(0.066, 0.075), Vector2(0.092, 0.1), 8, Vector3(0, 0, 0.012), Vector3.ZERO)
	_seg(_head, skin, 0.09, 0.19, Vector2(0.092, 0.1), Vector2(0.09, 0.1), 8)
	_seg(_head, skin, 0.19, 0.25, Vector2(0.09, 0.1), Vector2(0.052, 0.062), 8)
	var hc := Vector3(0, 0.125, 0) # (the middle of the head, for what sits on it)
	if style != "bald":
		# a cap of hair over the top and the back of the head
		_seg(_head, hair, 0.135, 0.205, Vector2(0.101, 0.11), Vector2(0.099, 0.109), 8, Vector3(0, 0, -0.008), Vector3(0, 0, -0.008))
		_seg(_head, hair, 0.205, 0.268, Vector2(0.099, 0.109), Vector2(0.056, 0.066), 8, Vector3(0, 0, -0.008), Vector3(0, 0, -0.006))
		_seg(_head, hair, 0.03, 0.14, Vector2(0.094, 0.06), Vector2(0.1, 0.07), 6, Vector3(0, 0, -0.06), Vector3(0, 0, -0.05))
		match style:
			"long":
				_tail = _joint(_head, Vector3(0, 0.06, -0.085))
				_seg(_tail, hair, 0.02, -0.46 if look.get("hero", false) else -0.36, Vector2(0.104, 0.046), Vector2(0.088, 0.03), 6)
				for side in [-1.0, 1.0]:
					_seg(_head, hair, 0.15, -0.1, Vector2(0.028, 0.06), Vector2(0.022, 0.045), 4, Vector3(side * 0.098, 0, 0.0), Vector3(side * 0.1, 0, 0.0))
			"pony":
				_tail = _joint(_head, Vector3(0, 0.17, -0.11))
				_seg(_tail, hair, 0.03, -0.36, Vector2(0.045, 0.045), Vector2(0.018, 0.018), 5, Vector3.ZERO, Vector3(0, 0, -0.05))
			"twin":
				for side in [-1.0, 1.0]:
					_seg(_head, hair, 0.16, -0.26, Vector2(0.04, 0.04), Vector2(0.02, 0.02), 5, Vector3(side * 0.12, 0, -0.03), Vector3(side * 0.16, 0, -0.04))
			"bob":
				_seg(_head, hair, 0.16, -0.02, Vector2(0.108, 0.075), Vector2(0.112, 0.07), 6, Vector3(0, 0, -0.045), Vector3(0, 0, -0.045))
			"bun":
				_seg(_head, hair, 0.2, 0.3, Vector2(0.05, 0.05), Vector2(0.03, 0.03), 6, Vector3(0, 0, -0.07), Vector3(0, 0, -0.07))
	if str(look.get("ears", "")) != "":
		for side in [-1.0, 1.0]:
			_seg(_head, hair, 0.22, 0.34, Vector2(0.036, 0.022), Vector2(0.002, 0.002), 4, Vector3(side * 0.062, 0, 0), Vector3(side * 0.078, 0, 0))
	if look.get("beard", false):
		_seg(_head, hair, -0.03, 0.07, Vector2(0.05, 0.03), Vector2(0.09, 0.04), 6, Vector3(0, 0, 0.06), Vector3(0, 0, 0.068))
	var cyl := CylinderMesh.new()
	cyl.top_radius = 1.0
	cyl.bottom_radius = 1.0
	cyl.height = 1.0
	cyl.radial_segments = 8
	var box := BoxMesh.new()
	match str(look.get("hat", "")):
		"helmet":
			_seg(_head, mat(Color("9aa0aa"), 0.35), 0.13, 0.28, Vector2(0.112, 0.122), Vector2(0.06, 0.07), 8)
		"cap":
			_part(_head, cyl, mat(shirt_c.darkened(0.25)), hc + Vector3(0, 0.125, -0.005), Vector3(0.108, 0.07, 0.116))
			_part(_head, box, dark, hc + Vector3(0, 0.095, 0.13), Vector3(0.17, 0.018, 0.11))
		"straw":
			_part(_head, cyl, mat(Color("d9c27a")), hc + Vector3(0, 0.1, 0), Vector3(0.24, 0.02, 0.24))
			_part(_head, cyl, mat(Color("d9c27a")), hc + Vector3(0, 0.15, 0), Vector3(0.105, 0.1, 0.112))
		"chef":
			_part(_head, cyl, white, hc + Vector3(0, 0.22, 0), Vector3(0.1, 0.2, 0.105))
	if fem:
		scale = Vector3.ONE * 0.94


## A hand or a foot, where it is in the world ("hand_l", "hand_r", "foot_l", "foot_r": its own left and right).
func tip(what: String) -> Vector3:
	if _body == null:
		return global_position + Vector3(0, 1.2 if what.begins_with("hand") else 0.4, 0)
	match what: # (it faces +Z: the joints called "_l" are on its right)
		"hand_l": return _el_r.global_transform * Vector3(0, -0.29, 0)
		"hand_r": return _el_l.global_transform * Vector3(0, -0.29, 0)
		"foot_l": return _knee_r.global_transform * Vector3(0, -0.42, 0.06)
	return _knee_l.global_transform * Vector3(0, -0.42, 0.06)


## With which hand or foot it does that.
func blow_tip(blow: String) -> String:
	return "foot_r" if blow in FightPose.FEET else ("hand_l" if blow == "Fight_Jab_L" else "hand_r")


## Whether its file has an animation for that move.
func has_move(_what: String) -> bool:
	return false


## The pose of the move it is in, on its way there from the one before. True: there is some of it to show.
func _fight_step(dt: float) -> bool:
	if fgt == "":
		_fw = move_toward(_fw, 0.0, dt * 7.0)
		return _fw > 0.0
	_fph += dt * TAU * clampf(absf(fgt_pace), 0.6, 5.0) / 1.25
	var want := FightPose.of(fgt, fgt_at, fgt_hit, fgt_len, Time.get_ticks_msec() / 1000.0, fgt_tired, fgt_pace, _fph)
	if _fp.size() != FightPose.SIZE or _fw <= 0.0:
		_fp = want
	else:
		var k := minf(1.0, dt * (45.0 if FightPose.BLOWS.has(fgt) else 18.0))
		for i in FightPose.SIZE:
			_fp[i] = lerpf(_fp[i], want[i], k)
	_fw = move_toward(_fw, 1.0, dt * 10.0)
	return true


func _fight_show() -> void:
	var p := _fp
	var tw := p[FightPose.TWIST]
	var lean := p[FightPose.LEAN]
	var lie := -p[FightPose.TILT]
	var b := Basis.from_euler(Vector3(lean - 1.5 * lie, tw, p[FightPose.ROLL]))
	var hip := lerpf(0.9 - FightPose.drop(p), 0.15, lie)
	var stood := _body.position
	_body.quaternion = _body.quaternion.slerp(b.get_rotation_quaternion(), _fw)
	_body.position = stood.lerp(Vector3(0, hip, 0) - b * Vector3(0, 0.9, 0), _fw)
	for q in [[_arm_r, _el_r, FightPose.LA, 1.0], [_arm_l, _el_l, FightPose.RA, -1.0]]:
		var up := p[q[2]] - lean * (1.0 - lie)
		var out: float = p[q[2] + 2] * q[3]
		var ab := Basis(Vector3.UP, -tw * (1.0 - lie) + out * absf(sin(up))) * Basis(Vector3.BACK, out * absf(cos(up))) * Basis(Vector3.RIGHT, up)
		(q[0] as Node3D).quaternion = (q[0] as Node3D).quaternion.slerp(ab.get_rotation_quaternion(), _fw)
		(q[1] as Node3D).rotation.x = lerpf((q[1] as Node3D).rotation.x, -p[q[2] + 1], _fw)
	for q in [[_hip_r, _knee_r, FightPose.LT], [_hip_l, _knee_l, FightPose.RT]]:
		(q[0] as Node3D).rotation.x = lerpf((q[0] as Node3D).rotation.x, p[q[2]] - lean * (1.0 - lie), _fw)
		(q[1] as Node3D).rotation.x = lerpf((q[1] as Node3D).rotation.x, p[q[2] + 1], _fw)
	_head.rotation.y = lerpf(_head.rotation.y, -tw * 0.85, _fw)
	_head.rotation.x = lerpf(_head.rotation.x, p[FightPose.HEAD] - lean * 0.5, _fw)


func tick(dt: float, moving: bool, fast: bool) -> void:
	if _body == null:
		return
	if _fw > 0.0: # (what a fight turned that the rest does not know of)
		for n in [_arm_l, _arm_r, _hip_l, _hip_r, _head]:
			(n as Node3D).rotation = Vector3.ZERO
		_body.position = Vector3.ZERO
	_move = lerpf(_move, 1.0 if moving else 0.0, minf(1.0, dt * 9.0))
	var m := _move
	_cr = lerpf(_cr, maxf(crouch, land * 0.75), minf(1.0, dt * (9.0 if land <= 0.0 else 22.0)))
	_da = lerpf(_da, dash, minf(1.0, dt * 18.0))
	_ai = lerpf(_ai, air, minf(1.0, dt * 16.0))
	_ri = lerpf(_ri, rise, minf(1.0, dt * 12.0))
	m *= 1.0 - _ai
	var amp := (0.95 if fast else 0.62) * (1.0 - 0.45 * _cr)
	_t += dt
	rotation.z = lerpf(rotation.z, bank, minf(1.0, dt * 10.0))
	# (one round of the legs covers about 1.9 m walking and 3.3 m running: at that pace the feet do not slide)
	var cadence := (12.5 if fast else 8.2) * (1.0 - 0.2 * _cr) if speed < 0.0 else TAU * clampf(speed, 0.5, 12.0) / (3.3 if fast else 1.9 - 0.5 * _cr)
	_ph += dt * cadence * m
	var s := sin(_ph)
	var c := cos(_ph)
	var br := sin(_t * 1.6) * 0.03
	_hip_l.rotation.x = -s * amp * m
	_hip_r.rotation.x = s * amp * m
	_knee_l.rotation.x = maxf(0.0, c) * (1.5 if fast else 1.0) * m
	_knee_r.rotation.x = maxf(0.0, -c) * (1.5 if fast else 1.0) * m
	_arm_l.rotation.x = s * amp * 0.8 * m + br
	_arm_r.rotation.x = -s * amp * 0.8 * m - br
	_el_l.rotation.x = -(0.12 + (1.1 if fast else 0.4) * m)
	_el_r.rotation.x = _el_l.rotation.x
	_body.position.y = -absf(s) * 0.02 * m * (2.0 if fast else 1.0)
	_body.rotation.x = (0.2 if fast else 0.05) * m
	_body.rotation.y = s * 0.06 * m
	_tsm = lerpf(_tsm, clampf(turn, -1.2, 1.2), minf(1.0, dt * 7.0))
	_head.rotation.y = -s * 0.04 * m + _tsm * 0.55
	_body.rotation.z = -_tsm * 0.1 * m
	# sneaking: thighs forward, knees bent, the whole body lower and a little bowed, hands up in front
	if _cr > 0.001 or _da > 0.001:
		_hip_l.rotation.x -= 0.75 * _cr
		_hip_r.rotation.x -= 0.75 * _cr
		_knee_l.rotation.x += 1.25 * _cr
		_knee_r.rotation.x += 1.25 * _cr
		_body.position.y -= 0.165 * _cr
		_body.rotation.x += 0.1 * _cr + 0.5 * _da
		_el_l.rotation.x -= 0.9 * _cr
		_el_r.rotation.x -= 0.9 * _cr
		_arm_l.rotation.x = lerpf(_arm_l.rotation.x, 1.1, _da)
		_arm_r.rotation.x = lerpf(_arm_r.rotation.x, 1.1, _da)
		_head.rotation.x = -0.1 * _cr - 0.4 * _da
	else:
		_head.rotation.x = 0.0
	# in the air: going up the knees are pulled in and the arms thrown up; coming down the legs reach for the ground
	if _ai > 0.001:
		var up := clampf(_ri, 0.0, 1.0) * _ai
		var dn := clampf(-_ri, 0.0, 1.0) * _ai
		var hang := _ai - up - dn
		_hip_l.rotation.x += -1.05 * up - 0.55 * hang - 0.3 * dn
		_hip_r.rotation.x += -0.6 * up - 0.2 * hang + 0.15 * dn
		_knee_l.rotation.x += 1.5 * up + 0.9 * hang + 0.35 * dn
		_knee_r.rotation.x += 1.2 * up + 0.6 * hang + 0.5 * dn
		_arm_l.rotation.x = lerpf(_arm_l.rotation.x, -2.3 * up - 1.2 * hang - 0.9 * dn, _ai)
		_arm_r.rotation.x = lerpf(_arm_r.rotation.x, -2.1 * up - 1.0 * hang - 1.1 * dn, _ai)
		_el_l.rotation.x = lerpf(_el_l.rotation.x, -0.5, _ai)
		_el_r.rotation.x = lerpf(_el_r.rotation.x, -0.5, _ai)
		_body.rotation.x += 0.12 * up - 0.06 * dn
	# sitting: the thighs lie on the seat, the lower legs hang, the hands rest on the knees
	_si = lerpf(_si, sit, minf(1.0, dt * 9.0))
	if _si > 0.001:
		_hip_l.rotation.x = lerpf(_hip_l.rotation.x, -1.5, _si)
		_hip_r.rotation.x = lerpf(_hip_r.rotation.x, -1.5, _si)
		_knee_l.rotation.x = lerpf(_knee_l.rotation.x, 1.5 if seat < 0.56 else 1.25, _si)
		_knee_r.rotation.x = lerpf(_knee_r.rotation.x, 1.5 if seat < 0.56 else 1.25, _si)
		_body.position.y += (seat + 0.07 - 0.9) * _si
		_body.rotation.x = lerpf(_body.rotation.x, 0.04, _si)
		_arm_l.rotation.x = lerpf(_arm_l.rotation.x, -0.55 + br, _si)
		_arm_r.rotation.x = lerpf(_arm_r.rotation.x, -0.55 - br, _si)
		_el_l.rotation.x = lerpf(_el_l.rotation.x, -0.75, _si)
		_el_r.rotation.x = lerpf(_el_r.rotation.x, -0.75, _si)
	# on an edge: hanging (arms straight up), pulling up (the arms come down, a knee comes up), going over (thrown forward)
	_hg = lerpf(_hg, 1.0 if hang > 0.5 or climb >= 0.0 or vault >= 0.0 else 0.0, minf(1.0, dt * 14.0))
	if _hg > 0.001:
		var up_arm := -3.0
		var knee := 0.25
		var thigh := 0.1
		var lean := 0.0
		if climb >= 0.0:
			up_arm = lerpf(-3.0, -0.35, smoothstep(0.15, 0.8, climb))
			thigh = -1.3 * sin(clampf(climb, 0.0, 1.0) * PI)
			knee = 1.5 * sin(clampf(climb, 0.0, 1.0) * PI)
			lean = 0.35 * sin(clampf(climb, 0.0, 1.0) * PI)
		elif vault >= 0.0:
			var v := sin(clampf(vault, 0.0, 1.0) * PI)
			up_arm = -1.25
			thigh = -1.2 * v
			knee = 1.5 * v
			lean = 0.75 * v
		_arm_l.rotation.x = lerpf(_arm_l.rotation.x, up_arm, _hg)
		_arm_r.rotation.x = lerpf(_arm_r.rotation.x, up_arm, _hg)
		_el_l.rotation.x = lerpf(_el_l.rotation.x, -0.08, _hg)
		_el_r.rotation.x = lerpf(_el_r.rotation.x, -0.08, _hg)
		_hip_l.rotation.x = lerpf(_hip_l.rotation.x, thigh, _hg)
		_hip_r.rotation.x = lerpf(_hip_r.rotation.x, thigh * 0.35, _hg)
		_knee_l.rotation.x = lerpf(_knee_l.rotation.x, knee, _hg)
		_knee_r.rotation.x = lerpf(_knee_r.rotation.x, knee * 0.5 + 0.2, _hg)
		_body.rotation.x = lerpf(_body.rotation.x, lean, _hg)
	# a slide: leaning far back, one leg out in front
	if slide >= 0.0:
		_body.rotation.x = -1.05
		_body.position.y = 0.42
		_hip_l.rotation.x = -0.55
		_hip_r.rotation.x = -1.0
		_knee_l.rotation.x = 0.15
		_knee_r.rotation.x = 1.5
		_arm_l.rotation.x = 0.6
		_arm_r.rotation.x = -0.4
	if absf(shimmy) > 0.1 and hang > 0.5: # (hand over hand)
		_arm_l.rotation.z = sin(_t * 9.0) * 0.22
		_arm_r.rotation.z = sin(_t * 9.0) * 0.22
		_hip_l.rotation.z = sin(_t * 9.0) * 0.12
	# a long fall: the body tips forward, arms and legs spread
	_pl = lerpf(_pl, plunge, minf(1.0, dt * 4.0))
	if _pl > 0.001:
		_body.rotation.x = lerpf(_body.rotation.x, 1.25, _pl)
		_arm_l.rotation.x = lerpf(_arm_l.rotation.x, -2.4 + sin(_t * 9.0) * 0.3, _pl)
		_arm_r.rotation.x = lerpf(_arm_r.rotation.x, -2.2 - sin(_t * 9.0) * 0.3, _pl)
		_hip_l.rotation.x = lerpf(_hip_l.rotation.x, 0.3 + sin(_t * 8.0) * 0.2, _pl)
		_hip_r.rotation.x = lerpf(_hip_r.rotation.x, 0.2 - sin(_t * 8.0) * 0.2, _pl)
	# a bad fall: lying face down, then up again over the knees; a roll: once round, knees pulled in
	_dn = lerpf(_dn, down if rise_up < 0.0 else 1.0 - smoothstep(0.0, 0.8, rise_up), minf(1.0, dt * (14.0 if down > 0.5 else 6.0)))
	if rise_up >= 0.0:
		var kn := sin(clampf(rise_up, 0.0, 1.0) * PI)
		_hip_l.rotation.x -= 1.1 * kn
		_knee_l.rotation.x += 1.6 * kn
		_knee_r.rotation.x += 1.3 * kn
	if _dn > 0.001:
		_body.rotation.x = lerpf(_body.rotation.x, 1.5, _dn)
		_body.position.y = lerpf(_body.position.y, 0.12, _dn)
		_arm_l.rotation.x = lerpf(_arm_l.rotation.x, -2.6, _dn)
		_arm_r.rotation.x = lerpf(_arm_r.rotation.x, -2.3, _dn)
	if roll >= 0.0:
		_body.rotation.x = clampf(roll, 0.0, 1.0) * TAU
		_body.position.y = 0.45 * sin(clampf(roll, 0.0, 1.0) * PI)
		_hip_l.rotation.x = -1.7
		_hip_r.rotation.x = -1.7
		_knee_l.rotation.x = 2.0
		_knee_r.rotation.x = 2.0
		_arm_l.rotation.x = -1.0
		_arm_r.rotation.x = -1.0
	# sitting on the ground, a hand on the leg; waving with an arm up
	_fs = lerpf(_fs, floor_sit, minf(1.0, dt * 6.0))
	if _fs > 0.001:
		_hip_l.rotation.x = lerpf(_hip_l.rotation.x, -1.45, _fs)
		_hip_r.rotation.x = lerpf(_hip_r.rotation.x, -1.2, _fs)
		_knee_l.rotation.x = lerpf(_knee_l.rotation.x, 0.12, _fs)
		_knee_r.rotation.x = lerpf(_knee_r.rotation.x, 0.9, _fs)
		_body.position.y = lerpf(_body.position.y, -0.78, _fs)
		_body.rotation.x = lerpf(_body.rotation.x, -0.16, _fs)
		_arm_l.rotation.x = lerpf(_arm_l.rotation.x, -0.95, _fs)
		_el_l.rotation.x = lerpf(_el_l.rotation.x, -0.5, _fs)
		_arm_r.rotation.x = lerpf(_arm_r.rotation.x, 0.35, _fs)
		_head.rotation.x = lerpf(_head.rotation.x, 0.15, _fs)
	_cw = lerpf(_cw, cower, minf(1.0, dt * 6.0))
	if _cw > 0.001:
		var sh := sin(_t * 23.0) * 0.012 * _cw # (he shakes a little)
		_hip_l.rotation.x = lerpf(_hip_l.rotation.x, -1.95, _cw)
		_hip_r.rotation.x = lerpf(_hip_r.rotation.x, -1.85, _cw)
		_knee_l.rotation.x = lerpf(_knee_l.rotation.x, 2.35, _cw)
		_knee_r.rotation.x = lerpf(_knee_r.rotation.x, 2.3, _cw)
		_body.position.y = lerpf(_body.position.y, -0.5, _cw)
		_body.rotation.x = lerpf(_body.rotation.x, 0.42, _cw) + sh
		_arm_l.rotation.x = lerpf(_arm_l.rotation.x, -1.15, _cw)
		_arm_r.rotation.x = lerpf(_arm_r.rotation.x, -1.1, _cw)
		_el_l.rotation.x = lerpf(_el_l.rotation.x, -1.5, _cw)
		_el_r.rotation.x = lerpf(_el_r.rotation.x, -1.5, _cw)
		_head.rotation.x = lerpf(_head.rotation.x, 0.35, _cw)
	_wv = lerpf(_wv, wave, minf(1.0, dt * 6.0))
	if _wv > 0.001:
		var k := minf(1.0, _wv * 2.0)
		_arm_r.rotation.x = lerpf(_arm_r.rotation.x, -2.75, k)
		_arm_r.rotation.z = sin(_t * (7.5 if _wv > 0.7 else 4.0)) * 0.42 * k
		_el_r.rotation.x = lerpf(_el_r.rotation.x, -0.25, k)
		if _wv > 0.7 and _fs < 0.5:
			_arm_l.rotation.x = lerpf(_arm_l.rotation.x, -2.6, (0.5 + 0.5 * sin(_t * 0.9)) * k)
			_arm_l.rotation.z = -sin(_t * 7.5) * 0.42 * k
	else:
		_arm_r.rotation.z = 0.0
		_arm_l.rotation.z = 0.0
	_hd = lerpf(_hd, hold, minf(1.0, dt * 12.0))
	if _hd > 0.001:
		_arm_l.rotation.x = lerpf(_arm_l.rotation.x, -0.5, _hd)
		_arm_r.rotation.x = lerpf(_arm_r.rotation.x, -0.5, _hd)
		_el_l.rotation.x = lerpf(_el_l.rotation.x, -1.0, _hd)
		_el_r.rotation.x = lerpf(_el_r.rotation.x, -1.0, _hd)
	if _fight_step(dt):
		_fight_show()
	if _tail:
		_tail.rotation.x = 0.08 + (0.5 if fast else 0.25) * m + sin(_t * 2.2) * 0.03
