extends RefCounted
## --fight=…: a moment of a fight, standing still, for a picture (with --night --call=kind,house).
var g: Node


func start(main: Node, what: String) -> void:
	g = main
	var f: Fight = g.fight
	if what == "dummy":
		f = g.dummy
	var o: Fight.Foe = f.foes[0]
	var h: Hero = g.hero
	h.put(o.x - 24.0, o.y, f.house.h)
	h.face = "right"
	if what == "dummy":
		f.lesson = 2
		return
	f._wake()
	await g.get_tree().create_timer(0.25).timeout
	var q := {"white": ["hook", "warn", 0.5], "red": ["kick", "warn", 0.5], "hit": ["hook", "strike", 0.02], "open": ["hook", "open", 0.2]}
	h.put(o.x - 24.0, o.y, f.house.h)
	if q.has(what):
		o.blow = q[what][0]
		o.st = q[what][1]
		o.t = q[what][2]
		o.warn = 0.62
		f._look(o)
	match what:
		"parry":
			o.blow = "hook"
			o.st = "warn"
			o.t = 0.5
			o.warn = 0.62
			f._look(o)
			f.press("punch", Vector2.ZERO)
			f.step(0.01, Vector2.ZERO)
		"kick", "punch":
			f._look(o)
			f.press(what, Vector2.RIGHT)
			for i in 22 if what == "kick" else 11:
				f.step(1.0 / 120.0, Vector2.ZERO)
		"weak":
			f.breath = 1.2
	h.act = f.pose()
	f.stop = 99.0
