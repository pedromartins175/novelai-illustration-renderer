extends SceneTree
# Where a hatch fits on the flat roofs a fight can be on: clear all round, off the edge, away from the corners where the threatened man stands.
#   $GODOT --headless --path godot -s $PWD/tools/dev/hatches.gd -- --native --test --quiet   → the table HATCH of gang.gd
func _initialize() -> void: _go.call_deferred()
func _go() -> void:
	var g: Node = load("res://main.tscn").instantiate()
	root.add_child(g)
	for i in 14: await physics_frame
	var F: Node = g.fight
	for lot in g.rescues.LOW + g.rescues.HIGH:
		var b: Dictionary = g.rescues._box(lot)
		if b.is_empty() or str(b.get("roof", "")) != "flat" or not g.rescues.fight_ok(lot): continue
		var y := float(b.get("stand", b.h))
		var out: Array = []
		for r: Rect2 in F.HALVES.get(lot, [Rect2(float(b.x1), float(b.z1), float(b.x2) - float(b.x1), float(b.z2) - float(b.z1))]):
			var best := -1e9
			var pick: Array = []
			var x := r.position.x + 1.1
			while x <= r.end.x - 1.1:
				var z := r.position.y + 1.1
				while z <= r.end.y - 1.1:
					var p := Vector3(x, y, z)
					var c := r.get_center()
					if F.clear(p, 0.95):
						var edge := minf(minf(x - r.position.x, r.end.x - x), minf(z - r.position.y, r.end.y - z))
						var corner := 1e9
						for q in [r.position, r.end, Vector2(r.position.x, r.end.y), Vector2(r.end.x, r.position.y)]: corner = minf(corner, Vector2(x, z).distance_to(q))
						var d := c - Vector2(x, z)
						var rot := (0.0 if d.y > 0 else PI) if absf(d.y) > absf(d.x) else (PI / 2 if d.x > 0 else -PI / 2)
						var free := 0
						for a in 8:
							if F.clear(p + Vector3(sin(a * PI / 4), 0, cos(a * PI / 4)) * 1.25, 0.4): free += 1
						var street := absf(x - 75.0) - 5.4
						var s := corner * 1.2 - edge * 0.8 + free * 0.5 + street * 0.15
						if s > best and F.clear(p + Vector3(sin(rot), 0, cos(rot)) * 1.2, 0.42):
							best = s
							pick = [snappedf(x, 0.05), snappedf(z, 0.05), snappedf(rot, 0.001)]
					z += 0.2
				x += 0.2
			if not pick.is_empty(): out.append(pick)
		print("\t\"%s\": %s," % [lot, str(out)])
	quit()
