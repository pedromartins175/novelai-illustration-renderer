class_name Kit
extends RefCounted

## Furniture and street things out of many small boxes and cylinders, drawn as one mesh (each has its own colour).
## "glow" parts shine by themselves (screens, lamps, signs). Solids are what you bump into.

const GLOW_CODE := "shader_type spatial;\nuniform float energy = 2.0;\nvoid fragment() {\n\tvec3 c = pow(COLOR.rgb, vec3(2.2));\n\tALBEDO = c * 0.3;\n\tEMISSION = c * energy;\n\tROUGHNESS = 0.6;\n}\n"

static var _glow_shader: Shader
static var seen = null         # (tools/props/audit.gd: where every box and cylinder is)

var _st := SurfaceTool.new()
var _sg := SurfaceTool.new()
var _sl := SurfaceTool.new()   # the line round the shapes
var _nl := 0
var _n := 0
var _ng := 0
var solids: Array = []
var glow_mat: ShaderMaterial


func _init() -> void:
	_st.begin(Mesh.PRIMITIVE_TRIANGLES)
	_sg.begin(Mesh.PRIMITIVE_TRIANGLES)
	_sl.begin(Mesh.PRIMITIVE_TRIANGLES)


func _tri(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, n: Vector3, na := Vector3.ZERO, nb := Vector3.ZERO, nc := Vector3.ZERO) -> void:
	if (b - a).cross(c - a).dot(n) > 0.0: # (the front of a face is the side its corners run clockwise on)
		var t := b
		b = c
		c = t
		var tn := nb
		nb = nc
		nc = tn
	st.set_normal(n if na == Vector3.ZERO else na)
	st.add_vertex(a)
	st.set_normal(n if nb == Vector3.ZERO else nb)
	st.add_vertex(b)
	st.set_normal(n if nc == Vector3.ZERO else nc)
	st.add_vertex(c)


## A box: its middle, its size, its colour; turned by "rot" around the upright axis and tipped by "tilt" (around its own x).
static var taken: Array = []   # (see AnimeProps.taken)
var _low: Array = []


func box(c: Vector3, s: Vector3, col: Color, rot := 0.0, glow := false, tilt := 0.0) -> void:
	var st := _sg if glow else _st
	var ext := Basis(Vector3.UP, rot).x.abs() * s.x + Vector3(0, s.y, 0) + Basis(Vector3.UP, rot).z.abs() * s.z
	_low.append(AABB(c - ext / 2.0, ext))
	if glow:
		_ng += 1
	else:
		_n += 1
	if seen != null:
		seen.append([c, Basis(Vector3.UP, rot).x.abs() * s.x + Vector3(0, s.y, 0) + Basis(Vector3.UP, rot).z.abs() * s.z, self])
	var b := Basis(Vector3.UP, rot)
	if tilt != 0.0:
		b = b * Basis(Vector3.RIGHT, tilt)
	var h := s / 2.0
	var lined := not glow and s[s.min_axis_index()] > 0.018 and s.x + s.y + s.z - s[s.min_axis_index()] - s[s.max_axis_index()] > 0.07
	if lined:
		_nl += 1
	st.set_color(col)
	for axis in 3:
		for sg in [-1.0, 1.0]:
			var n := Vector3.ZERO
			n[axis] = sg
			var u := Vector3.ZERO
			var v := Vector3.ZERO
			u[(axis + 1) % 3] = 1.0
			v[(axis + 2) % 3] = 1.0
			var p: Array = []
			for k in [[-1, -1], [1, -1], [1, 1], [-1, 1]]:
				p.append(c + b * ((n + u * k[0] + v * k[1]) * h))
			var wn := (b * n).normalized()
			_tri(st, p[0], p[1], p[2], wn)
			_tri(st, p[0], p[2], p[3], wn)
			if lined: # (the same faces, their corners pointing outwards: the line's shader blows them up)
				var q: Array = []
				for f in p:
					q.append((b * ((b.inverse() * (f - c)) / h)).normalized())
				_tri(_sl, p[0], p[1], p[2], wn, q[0], q[1], q[2])
				_tri(_sl, p[0], p[2], p[3], wn, q[0], q[2], q[3])


## A cylinder standing upright (or lying, with a basis): its middle, radius, height. "top" < 1 makes it a cone or a taper.
func cyl(c: Vector3, r: float, hgt: float, col: Color, glow := false, basis := Basis(), sides := 10, top := 1.0) -> void:
	var st := _sg if glow else _st
	if glow:
		_ng += 1
	else:
		_n += 1
	if seen != null:
		seen.append([c, basis.x.abs() * r * 2.0 + basis.y.abs() * hgt + basis.z.abs() * r * 2.0, self])
	st.set_color(col)
	var up := basis * Vector3(0, hgt / 2.0, 0)
	for i in sides:
		var a0 := TAU * i / sides
		var a1 := TAU * (i + 1) / sides
		var d0 := basis * Vector3(cos(a0), 0, sin(a0))
		var d1 := basis * Vector3(cos(a1), 0, sin(a1))
		var b0 := c - up + d0 * r
		var b1 := c - up + d1 * r
		var t0 := c + up + d0 * r * top
		var t1 := c + up + d1 * r * top
		var mid := (d0 + d1).normalized()
		_tri(st, b0, b1, t1, mid, d0, d1, d1)
		_tri(st, b0, t1, t0, mid, d0, d1, d0)
		var un := (basis * Vector3.UP).normalized()
		if not glow and r > 0.05 and hgt > 0.03:
			_nl += 1
			var ub := (d0 - un).normalized()
			var uc := (d1 - un).normalized()
			var ut := (d0 + un).normalized()
			var uu := (d1 + un).normalized()
			_tri(_sl, b0, b1, t1, mid, ub, uc, uu)
			_tri(_sl, b0, t1, t0, mid, ub, uu, ut)
			_tri(_sl, c - up, b0, b1, -un, -un, ub, uc)
			if top > 0.01:
				_tri(_sl, c + up, t0, t1, un, un, ut, uu)
		if top > 0.01:
			_tri(st, c + up, t0, t1, un)
		_tri(st, c - up, b0, b1, -un)


## Something you cannot walk through (its middle and size, standing on the floor of the thing it belongs to).
func solid(c: Vector3, s: Vector3) -> void:
	solids.append([c, s])


func commit(parent: Node3D, energy := 2.2) -> Array:
	for b in _low:
		taken.append([parent, b])
	if seen != null:
		seen.append([parent, solids, self])
	var out: Array = []
	if _n > 0:
		var mi := MeshInstance3D.new()
		mi.mesh = _st.commit()
		mi.material_override = AnimeProps.material("")
		parent.add_child(mi)
		out.append(mi)
	if _nl > 0:
		var ml := MeshInstance3D.new()
		ml.mesh = _sl.commit()
		ml.material_override = AnimeProps.line_material()
		ml.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		parent.add_child(ml)
		out.append(ml)
	if _ng > 0:
		if _glow_shader == null:
			_glow_shader = Shader.new()
			_glow_shader.code = GLOW_CODE
		glow_mat = ShaderMaterial.new()
		glow_mat.shader = _glow_shader
		glow_mat.set_shader_parameter("energy", energy)
		var mg := MeshInstance3D.new()
		mg.mesh = _sg.commit()
		mg.material_override = glow_mat
		mg.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		parent.add_child(mg)
		out.append(mg)
	for s in solids:
		var body := StaticBody3D.new()
		var shape := CollisionShape3D.new()
		var bs := BoxShape3D.new()
		bs.size = s[1]
		shape.shape = bs
		body.position = s[0]
		body.add_child(shape)
		parent.add_child(body)
		out.append(body)
	return out


## Words on a wall or a sign (they face +z before "rot").
const FONT: Font = preload("res://fonts/mochiy_pop_one.woff2")


static func words(parent: Node3D, text: String, pos: Vector3, hgt: float, col: Color, rot := 0.0, outline := Color(0, 0, 0, 0.85)) -> Label3D:
	var l := Label3D.new()
	l.text = text
	l.font = FONT
	l.font_size = 72
	l.pixel_size = hgt / 72.0
	l.shaded = false
	l.double_sided = false
	l.modulate = col
	l.outline_modulate = outline
	l.outline_size = 10
	l.position = pos
	l.rotation.y = rot
	parent.add_child(l)
	return l
