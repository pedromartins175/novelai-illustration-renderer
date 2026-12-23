extends SceneTree
# where she is, once a second: godot --headless --fixed-fps 60 --path godot -s ABSOLUTE/tools/dev/walk.gd -- --native --quiet --pos=x,z --walkto=X,Z
# (--walkto and --then are of the whole world: room number i begins at x 300 + 60 i, z 420)
var n := 0
var m: Node
var top := 0.0
func _process(_d: float) -> bool:
	n += 1
	if n == 2:
		m = load("res://main.tscn").instantiate()
		root.add_child(m)
	if n > 5 and m.hero:
		top = maxf(top, m.hero.position.y)
		if n % 60 == 0: print(n, " ", m.hero.position.snapped(Vector3.ONE*0.01))
	if n > 540: quit()
	return false
