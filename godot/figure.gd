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


func build(look: Dictionary) -> void:
	_ph = randf() * 6.0
	_t = randf() * 9.0
	_body = Node3D.new()
	add_child(_body)
	var skin_c := Color(str(look.get("skin", "#eec39a")))
	var hair_c := Color(str(look.get("hair", "#4a3020")))
	var shirt_c := Color(str(look.get("shirt", "#8aa0c8")))
	var dress: bool = look.get("dress", false)
	var skin := mat(skin_c, 0.7)
	var hair := mat(hair_c, 0.6)
	var shirt := mat(shirt_c)
	var pants := mat(skin_c if dress else Color(str(look.get("pants", "#3b4a6b"))))
	var dark := mat(Color("1b1c22"), 0.5)
	var white := mat(Color("f4f4f4"), 0.4)
	var sphere := SphereMesh.new()
	sphere.radius = 1.0
	sphere.height = 2.0
	sphere.radial_segments = 16
	sphere.rings = 10
	var box := BoxMesh.new()
	var thigh := _capsule(0.078, 0.28)
	var shin := _capsule(0.062, 0.3)
	var uarm := _capsule(0.052, 0.2)
	var farm := _capsule(0.044, 0.2)
	var torso := _capsule(0.165, 0.24)
	for side in [-1.0, 1.0]:
		var hip := _joint(_body, Vector3(side * 0.092, 0.86, 0))
		_part(hip, thigh, pants, Vector3(0, -0.2, 0))
		var knee := _joint(hip, Vector3(0, -0.41, 0))
		_part(knee, shin, pants, Vector3(0, -0.2, 0))
		_part(knee, box, dark, Vector3(0, -0.42, 0.045), Vector3(0.13, 0.08, 0.24))
		var sh := _joint(_body, Vector3(side * 0.24, 1.33, 0))
		sh.rotation.z = side * 0.09
		_part(sh, uarm, shirt, Vector3(0, -0.13, 0))
		var el := _joint(sh, Vector3(0, -0.27, 0))
		_part(el, farm, skin, Vector3(0, -0.12, 0))
		_part(el, sphere, skin, Vector3(0, -0.27, 0), Vector3.ONE * 0.05)
		if side < 0:
			_hip_l = hip; _knee_l = knee; _arm_l = sh; _el_l = el
		else:
			_hip_r = hip; _knee_r = knee; _arm_r = sh; _el_r = el
	_part(_body, torso, shirt, Vector3(0, 1.12, 0), Vector3(1, 1, 0.68))
	if dress:
		var skirt := CylinderMesh.new()
		skirt.top_radius = 0.2
		skirt.bottom_radius = 0.36
		skirt.height = 0.52
		skirt.radial_segments = 14
		_part(_body, skirt, shirt, Vector3(0, 0.7, 0))
	else:
		_part(_body, torso, pants, Vector3(0, 0.9, 0), Vector3(0.98, 0.42, 0.68))
	var cyl := CylinderMesh.new()
	cyl.top_radius = 1.0
	cyl.bottom_radius = 1.0
	cyl.height = 1.0
	cyl.radial_segments = 14
	_part(_body, cyl, skin, Vector3(0, 1.4, 0), Vector3(0.055, 0.1, 0.055))
	_head = _joint(_body, Vector3(0, 1.565, 0))
	_part(_head, sphere, skin, Vector3.ZERO, Vector3(0.178, 0.19, 0.178))
	for side in [-1.0, 1.0]:
		_part(_head, sphere, white, Vector3(side * 0.068, 0.005, 0.152), Vector3(0.036, 0.046, 0.018))
		_part(_head, sphere, mat(Color("2a4a8a") if look.get("hero", false) else Color("2a2018"), 0.3), Vector3(side * 0.068, 0.002, 0.164), Vector3(0.021, 0.033, 0.012))
	var style := str(look.get("style", "short"))
	var taper := CylinderMesh.new()
	taper.top_radius = 0.17
	taper.bottom_radius = 0.1
	taper.height = 1.0
	taper.radial_segments = 10
	if style != "bald":
		var cap := SphereMesh.new()
		cap.radius = 1.0
		cap.height = 1.0
		cap.is_hemisphere = true
		cap.radial_segments = 16
		cap.rings = 6
		var c := _part(_head, cap, hair, Vector3(0, -0.01, -0.014), Vector3(0.198, 0.215, 0.202))
		c.rotation.x = -0.32
		var fr := _part(_head, box, hair, Vector3(0, 0.1, 0.15), Vector3(0.3, 0.075, 0.07))
		fr.rotation.x = 0.35
		match style:
			"long":
				var ln := 1.0 if look.get("hero", false) else 0.66
				_tail = _joint(_head, Vector3(0, 0.03, -0.12))
				_part(_tail, taper, hair, Vector3(0, -ln / 2, 0), Vector3(1, ln, 0.42))
				for side in [-1.0, 1.0]:
					_part(_head, box, hair, Vector3(side * 0.172, -0.12, 0.03), Vector3(0.05, 0.34, 0.13))
			"pony":
				_tail = _joint(_head, Vector3(0, 0.09, -0.19))
				_part(_tail, sphere, hair, Vector3.ZERO, Vector3.ONE * 0.07)
				_part(_tail, taper, hair, Vector3(0, -0.3, -0.04), Vector3(0.42, 0.52, 0.42))
			"twin":
				for side in [-1.0, 1.0]:
					_part(_head, taper, hair, Vector3(side * 0.21, -0.24, -0.03), Vector3(0.4, 0.6, 0.4))
			"bob":
				_part(_head, sphere, hair, Vector3(0, -0.06, -0.04), Vector3(0.2, 0.17, 0.19))
	if str(look.get("ears", "")) != "":
		var ear := CylinderMesh.new()
		ear.top_radius = 0.0
		ear.bottom_radius = 1.0
		ear.height = 1.0
		ear.radial_segments = 8
		for side in [-1.0, 1.0]:
			var e := _part(_head, ear, hair, Vector3(side * 0.11, 0.215, 0), Vector3(0.07, 0.17, 0.05))
			e.rotation.z = -side * 0.25
	if look.get("beard", false):
		_part(_head, sphere, hair, Vector3(0, -0.12, 0.1), Vector3(0.11, 0.09, 0.08))
	match str(look.get("hat", "")):
		"helmet":
			var hm := SphereMesh.new()
			hm.radius = 1.0
			hm.height = 1.0
			hm.is_hemisphere = true
			_part(_head, hm, mat(Color("9aa0aa"), 0.35), Vector3(0, 0.02, 0), Vector3(0.205, 0.22, 0.205))
		"cap":
			_part(_head, cyl, mat(shirt_c), Vector3(0, 0.165, 0), Vector3(0.185, 0.09, 0.185))
			_part(_head, box, dark, Vector3(0, 0.125, 0.2), Vector3(0.2, 0.02, 0.14))
		"straw":
			_part(_head, cyl, mat(Color("d9c27a")), Vector3(0, 0.135, 0), Vector3(0.37, 0.03, 0.37))
			_part(_head, cyl, mat(Color("d9c27a")), Vector3(0, 0.2, 0), Vector3(0.17, 0.12, 0.17))
		"chef":
			_part(_head, cyl, white, Vector3(0, 0.29, 0), Vector3(0.15, 0.24, 0.15))


func tick(dt: float, moving: bool, fast: bool) -> void:
	if _body == null:
		return
	_move = lerpf(_move, 1.0 if moving else 0.0, minf(1.0, dt * 9.0))
	var m := _move
	var amp := 0.95 if fast else 0.62
	_t += dt
	_ph += dt * (12.5 if fast else 8.2) * m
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
	if _tail:
		_tail.rotation.x = 0.08 + (0.5 if fast else 0.25) * m + sin(_t * 2.2) * 0.03
