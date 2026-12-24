extends SceneTree
const T := preload("res://story_text.gd")
var bad := 0
func ok(c: bool, m: String, got := "") -> void:
	print(("PASS " if c else "FAIL ") + m + ("" if c else "  → " + got.left(300)))
	if not c: bad += 1
func _init() -> void:
	var ps: Array = []
	for i in 40:
		ps.append("Paragraph %d of the old story tells of rain number %d on the lantern street, and of the people under it." % [i, i * 7])
	var page := "\n".join(ps)
	var e := func(t: String) -> String: return t.right(6000)
	var new := "Hugo looks up. \"You are late,\" he says.\nShe sits down."
	ok(T.fresh(e.call(page), e.call(page + "\n" + new)) == new, "new paragraphs", T.fresh(e.call(page), e.call(page + "\n" + new)))
	ok(T.fresh(e.call(page), e.call(page + " And she went on.")) == "And she went on.", "written on in the same paragraph")
	for cut in [100, new.length() + 1, 900, 3000]:
		var g: String = T.fresh(e.call(page), e.call(page.substr(cut) + "\n" + new))
		ok(g == new, "%d characters have left the top of the page" % cut, g)
	ok(T.fresh(e.call(page), e.call(ps[39] + "\n" + new)) == new, "only the last paragraph is left of what it knew")
	var g2: String = T.fresh(e.call(page + "\nShe waits. He nods and pours the tea for her."), e.call(page + "\nShe waits. He never looks up from the glass."))
	ok(g2 == "He never looks up from the glass.", "a retry: the sentence that is new is shown whole", g2)
	g2 = T.fresh(e.call(page + "\nA first answer that is quite long and tells of a lot of things."), e.call(page + "\nNo."))
	ok(g2 == "No.", "a retry with a shorter answer", g2)
	ok(T.fresh(e.call(page + "\n" + new), e.call(page)) == "", "undo: nothing to show")
	ok(T.fresh(page, page) == "" and T.fresh("", page) == "" and T.fresh(page, "") == "", "the same, or nothing there")
	g2 = T.fresh("Quite another story that has nothing at all to do with this one, long enough to be looked for.", e.call(page))
	ok(g2.begins_with("… Paragraph") and g2.length() < 1250 and g2.ends_with("under it."), "nothing of it is left: the end is shown", g2)
	ok(T.fresh("Short.", "Short.\nNew line.") == "New line.", "a very young story", T.fresh("Short.", "Short.\nNew line."))
	g2 = T.fresh(e.call(page + "\n“É tarde” 😀, disse ele."), e.call(page + "\n“É tarde” 😀, disse ele.\nEla não respondeu… 😀 Só sorriu."))
	ok(g2 == "Ela não respondeu… 😀 Só sorriu.", "accents and signs", g2)
	var t := Time.get_ticks_msec()
	for i in 20: T.fresh(e.call(page), e.call("x".repeat(9000)))
	print("   worst case: %.1f ms" % ((Time.get_ticks_msec() - t) / 20.0))
	quit(1 if bad else 0)
