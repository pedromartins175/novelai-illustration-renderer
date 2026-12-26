class_name City extends RefCounted
## What art/city.py wrote down: how big the street is and what is solid in it. Something stands at (x, y) on the ground and
## at the height z; the screen shows it at (x, y - z).

enum {X0, X1, Y0, Y1, Z0, Z1, FLOOR}

var d: Dictionary
var w := 0.0
var h := 0.0
var front := 0.0                # the line of the house fronts
var back := 0.0                 # …and of their backs
var bounds := Rect2()           # where one can walk at all
var indoors := false
var boxes: Array = []
var _cells := {}                # which boxes are in each stretch of 64 pixels
const CELL := 64.0


func _init(which := "city") -> void:
	d = JSON.parse_string(FileAccess.get_file_as_string("res://data/%s.json" % which))
	w = d.w
	h = d.h
	front = d.front
	back = d.front - d.deep
	var q: Array = d.bounds
	bounds = Rect2(q[0], q[2], q[1] - q[0], q[3] - q[2])
	indoors = d.get("indoors", false)
	for b in d.boxes:
		add(b)


func add(b: Array) -> void:
	boxes.append(b)
	for c in range(floori((b[X0] - 8.0) / CELL), floori((b[X1] + 8.0) / CELL) + 1):
		if not _cells.has(c):
			_cells[c] = []
		_cells[c].append(b)


func near(x: float) -> Array:
	return _cells.get(floori(x / CELL), [])


static func over(b: Array, x: float, y: float, rx: float, ry: float) -> bool:
	return x + rx > b[X0] and x - rx < b[X1] and y + ry > b[Y0] and y - ry < b[Y1]


## The highest thing under a pair of feet at the height z (null: the ground).
func under(x: float, y: float, z: float, rx := 3.0, ry := 2.0) -> Variant:
	var best: Variant = null
	for b in near(x):
		if b[Z1] <= z + 0.01 and over(b, x, y, rx, ry) and (best == null or b[Z1] > best[Z1]):
			best = b
	return best


func is_house(b: Array) -> bool:
	return b[Y0] == back and b[Y1] == front and b[Z0] == 0.0


func house_at(x: float) -> Dictionary:
	for q in d.houses:
		if x >= q.x0 and x <= q.x1:
			return q
	return {}


func floor_name(x: float, y: float, z: float) -> String:
	var b: Variant = under(x, y, z + 1.0)
	if b != null:
		return b[FLOOR]
	if indoors:
		return d.get("floor", "wood")
	return "asphalt" if y < front or (y > front + 38.0 and y < front + 106.0) else "pave"


func remove(b: Array) -> void:
	boxes.erase(b)
	for c in _cells.values():
		c.erase(b)


## What stands in the way at this place: something higher than `low` above the feet and lower than the head.
func wall(px: float, py: float, pz: float, low: float, tall := 28.0, rx := 5.0, ry := 3.0) -> Variant:
	var best: Variant = null
	for b in near(px):
		if b[Z1] > pz + low and b[Z0] < pz + tall and over(b, px, py, rx, ry) and (best == null or b[Z1] > best[Z1]):
			best = b
	return best
