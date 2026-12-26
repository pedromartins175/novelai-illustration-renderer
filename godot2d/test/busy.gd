extends RefCounted
## --work=place,steps[,kind]: so many steps of a shift are done by themselves, then a picture (with --wait).
var g: Node


func start(main: Node, what: String) -> void:
	g = main
	var q := what.split(",")
	var w: Work = g.work
	g.night_on = false
	g.night = 0.0
	g._go(g.places[q[0]])
	if q.size() > 2:
		w.want = [q[2], q[2], q[2]]
	w.begin(q[0])
	w.total = int(q[3]) if q.size() > 3 else 5
	w.to_come = w.total
	w.next_in = 0.1
	w.rush = 3.0
	var n := int(q[1]) if q.size() > 1 else 3
	var next := 0.6
	while n > 0:
		await g.get_tree().process_frame
		if not w.on:
			break
		next -= g.get_process_delta_time()
		var list: Array = w.acts().filter(func(a): return not a.has("no"))
		if next > 0.0 or list.is_empty():
			continue
		var a: Dictionary = list[0]
		var at: Vector2 = a.pos + (Vector2(0, 14) if a.do in ["talk", "seat", "give", "clear"] else Vector2.ZERO)
		if q[0] == "mart" and a.do in ["talk", "give"]:
			at = a.pos - Vector2(0, 26)
		g.hero.put(at.x, at.y)
		var d: Vector2 = a.top - at
		g.hero.face = "up" if d.y < -absf(d.x) * 0.3 else "right" if d.x > 0.0 else "left"
		w.act(a)
		next = 0.5
		n -= 1
	w.rush = 1.0
