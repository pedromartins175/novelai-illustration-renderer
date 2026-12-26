class_name City extends RefCounted
## What art/city.py wrote down: how big the street is and what is solid in it. Something stands at (x, y) on the ground and
## at the height z; the screen shows it at (x, y - z).

enum {X0, X1, Y0, Y1, Z0, Z1, FLOOR}

var d: Dictionary
var w := 0.0
var h := 0.0
var front := 0.0                # the line of the house fronts
var back := 0.0                 # …and of their backs
var boxes: Array = []
var _cells := {}                # which boxes are in each stretch of 64 pixels
const CELL := 64.0


func _init() -> void:
	d = JSON.parse_string(FileAccess.get_file_as_string("res://data/city.json"))
	w = d.w
	h = d.h
	front = d.front
	back = d.front - d.deep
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
	return "asphalt" if y < front or (y > front + 38.0 and y < front + 106.0) else "pave"
