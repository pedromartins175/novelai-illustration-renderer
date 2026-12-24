extends RefCounted
## What is new in the story's text. The page gives its end (6000 characters at most) each time it has settled; what came since the last
## time is found by the words, never by the length: NovelAI takes the top of a long story off the page while its end grows.

const STEP := 24                # how far back it goes to find a piece that is still there, at a time
const END := 1200               # so much of the end is shown when nothing of what it knew is left


## The text without its spaces, and where each of its characters stood.
static func _bare(t: String) -> Array:
	var out := PackedStringArray()
	var at := PackedInt32Array()
	for i in t.length():
		var c := t.unicode_at(i)
		if c > 32 and c != 160:
			out.append(t[i])
			at.append(i)
	return ["".join(out), at]


## `was`: the end of the story as it stood · `now`: as it stands. Gives the new part ("": nothing, or something was only taken away).
static func fresh(was: String, now: String) -> String:
	var a: Array = _bare(was)
	var b: Array = _bare(now)
	var old: String = a[0]
	var text: String = b[0]
	var pos: PackedInt32Array = b[1]
	if old == "" or text == "" or old == text:
		return ""
	var cut := old.length()
	while cut > 0: # the last piece of the old text that is still there (an answer that was taken back is not)
		for n in [200, 60]:
			if cut < n and not (n == 60 and cut == old.length()):
				continue
			var piece := old.substr(maxi(0, cut - n), mini(n, cut))
			var i := text.rfind(piece)
			if i < 0:
				continue
			var j := i + piece.length() # …and as far as the two go on alike
			var k := cut
			while k < old.length() and j < text.length() and old.unicode_at(k) == text.unicode_at(j):
				k += 1
				j += 1
			if j >= text.length():
				return ""
			var from: int = pos[j]
			if k < old.length(): # (written anew from here: the whole sentence is shown)
				var first: int = maxi(0, from - 400)
				while from > first + 1 and not (now[from - 1] == "\n" or (now[from - 1] in [" ", "\""] and now[from - 2] in [".", "!", "?", "…", "\"", "”"])):
					from -= 1
			return now.substr(from).strip_edges()
		cut -= STEP
	var tail := now.right(END)
	if tail.length() < now.length():
		var nl := tail.find("\n")
		tail = "… " + (tail.substr(nl + 1) if nl >= 0 and nl < END - 200 else tail.substr(tail.find(" ") + 1))
	return tail.strip_edges()
