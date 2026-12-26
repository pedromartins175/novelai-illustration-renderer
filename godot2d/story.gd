class_name Story extends Node
## The story in NovelAI, as the game sees it (the same words between the two as the 3D game's: bridge.gd, tools/dev/bonds.md).
## The game hands over facts; what comes of them is written there, and comes back as text.
##   turn()  – what she does or says · one thing at a time, and 5 seconds after the last was written to its end
##   fresh   – new text of the story · trouble – why something did not go through

signal fresh(text: String)
signal trouble(text: String)
signal picture
signal opened                   # it is known which story it is

const GAP := 5.0
const SAY := "#f6efe0"

var gap := GAP
var hero_name := ""
var waiting := false            # something was sent, and the story has not written on yet
var stalled := false            # it is in the story, but NovelAI did not write on
var log: Array = []             # what is to be read again: [who ("her", "story", "note"), text]
var clock: Callable             # () -> what hour it is, in words
var pic_tex: Texture2D
var story_id := ""
var v := "0"                    # the version of the script Living World
var hello := ""                 # "" not asked, "asked", "ok", "no" (the script on the page is too old for it, or missing)
var sent := []                 # (the last that was told: event, about)
var tail := ""
var shown := -1
var ever := false               # (it was connected since the game was opened)
var _began := false
var _since := 0.0
var _free_at := -100.0
var _stall_id := 0
var _note_at := -999.0
var _asks := {}                 # id → [what to do with the answer, until when]
var _n := 0
var _lore := {}                 # who → what his entry says now
var _held := {}                 # a turn that waits for an entry of the Lorebook
var _held_until := 0.0
var _hello_at := -100.0


func _ready() -> void:
	Bridge.mode = "native"
	Bridge.got.connect(_on_got)


static func now() -> float:
	return Time.get_ticks_msec() / 1000.0


func linked() -> bool:
	return Bridge.is_linked()


func busy() -> bool:
	return linked() and (waiting or not _held.is_empty() or now() - _free_at < gap)


## Not yet: why, in a few words ("" – now).
func not_yet() -> String:
	if gap <= 0.0 and not waiting or not busy():
		return ""
	return "The story is still being written – a moment." if waiting or not _held.is_empty() else "A moment – %d s." % maxi(1, ceili(gap - (now() - _free_at)))


## What she does ("do") or says ("say"). `event` and `about`: facts for the AI that writes it into the story (260 and 900 characters).
## `lore`: {who: a line that is true right now} – goes into his entry of the Lorebook first, for whoever writes the scene reads that.
func turn(kind: String, text: String, event := "", about := "", lore := {}) -> bool:
	log.append(["her", text])
	sent = [event, about]
	if not linked():
		trouble.emit("Not connected to NovelAI. Open your story there, in the browser, with the scripts on – then try again.")
		return false
	var e := {"t": "turn", "kind": kind, "text": text}
	if event != "":
		var c: String = clock.call() if clock.is_valid() else ""
		e["event"] = event.left(260)
		e["about"] = (about.left(895 - c.length()).strip_edges() + " " + c) if about.length() + c.length() > 895 else about + " " + c
	waiting = true
	_began = false
	stalled = false
	_since = now()
	var write := false
	if hello == "ok":
		for who in lore:
			write = _entry(who, lore[who]) or write
	if write:
		_held = e
		_held_until = now() + 5.0
	else:
		Bridge.push(e)
	return true


func go_on() -> void:
	Bridge.push({"t": "continue"})
	stalled = false
	waiting = true
	_began = false
	_since = now()


# ---- the Lorebook: one entry for each man, who he is and what is true of him just now (the script's own "<Name> – bond")

func ask(what: String, fields: Dictionary, then: Callable) -> void:
	_n += 1
	var id := "s%d-%d" % [_n, Time.get_ticks_msec() % 100000]
	var e := {"t": "ask", "id": id, "what": what}
	e.merge(fields)
	_asks[id] = [then, now() + 100.0]
	Bridge.push(e)


## True if something is on its way there.
func _entry(who: String, right_now := "") -> bool:
	var m: Dictionary = Man.WHO[who]
	var text := "%s is %s.%s" % [m.n, m.is, " " + right_now if right_now != "" else ""]
	if _lore.get(who, "") == text:
		return false
	_lore[who] = text
	ask("bond", {"name": m.n, "keys": m.keys, "text": text.left(590), "shown": 0}, func(d: Dictionary):
		if not d.get("ok", false):
			_lore.erase(who))
	return true


## Living World is at least of this version.
func can(major: int, minor: int) -> bool:
	return hello == "ok" and linked() and (int(v.get_slice(".", 0)) > major or int(v.get_slice(".", 0)) == major and int(v.get_slice(".", 1)) >= minor)


func know(who: String, line: String) -> void:
	if hello == "ok" and linked():
		_entry(who, line)


## She is where he is: from now on he has his entry too. (Not all of them at once.)
func meet(who: String) -> void:
	if not met.has(who):
		met.append(who)
	know(who, facts.get(who, ""))


func _say_hello() -> void:
	hello = "asked"
	_hello_at = now()
	ask("hello", {}, func(d: Dictionary):
		hello = "ok" if d.get("ok", false) else "no"
		v = str(d.get("v", "0"))
		if hello == "ok":
			_lore.clear()
			for who in met:
				_entry(who, facts.get(who, "")))


var met: Array = ["marcus", "hugo"]     # those who have an entry of the Lorebook
var facts := {}                 # who → what has happened between them (for his entry)


# ---- what the page says

func _on_got(d: Dictionary) -> void:
	if not ever:
		ever = true
	if str(d.get("heroName", "")) != "":
		hero_name = str(d.heroName)
	var sid := str(d.get("storyId", ""))
	if sid != "" and sid != story_id:
		if story_id != "": # (another story was opened: nothing of the last one is shown in it)
			log.clear()
			tail = ""
			shown = -1
			waiting = false
			stalled = false
			_held = {}
			_lore.clear()
			facts.clear()
			met = ["marcus", "hugo"]
			other_story.emit()
		story_id = sid
		opened.emit()
		_say_hello()
	elif hello == "" and sid != "" or hello == "no" and Bridge.fresh:
		_say_hello()
	Bridge.fresh = false
	if typeof(d.get("answers")) == TYPE_ARRAY:
		for a in d.answers:
			if typeof(a) == TYPE_DICTIONARY and _asks.has(str(a.get("id", ""))):
				var then: Callable = _asks[str(a.id)][0]
				_asks.erase(str(a.id))
				then.call(a.data if typeof(a.get("data")) == TYPE_DICTIONARY else {})
	if typeof(d.get("turnError")) == TYPE_STRING and d.turnError != "":
		waiting = false
		trouble.emit("The ✍ Your turn box was not found on the NovelAI page. Keep your story open there, with the 🎨 Illustration panel.")
	if typeof(d.get("image")) == TYPE_DICTIONARY and str(d.image.get("jpg", "")) != "":
		var img := Image.new()
		if img.load_jpg_from_buffer(Marshalls.base64_to_raw(str(d.image.jpg))) == OK and img.get_width() > 8:
			pic_tex = ImageTexture.create_from_image(img)
			picture.emit()
		Bridge.pic = str(d.image.get("id", ""))
	if typeof(d.get("story")) == TYPE_DICTIONARY:
		_text(d.story)
		_progress(d, d.story.get("settled", false))
	Bridge.shown = shown
	Bridge.end = tail.right(120)


signal other_story


func _text(st: Dictionary) -> void:
	var ln := int(st.get("len", 0))
	var t := str(st.get("tail", ""))
	if ln > 0 and t.strip_edges() != "" and (st.get("settled", false) or shown < 0):
		if tail == "":
			var lines := t.strip_edges().split("\n") # (where the story stands when the game comes to it: its last lines are there to read)
			log.append(["story", "\n".join(lines.slice(maxi(0, lines.size() - 4)))])
		else:
			var f: String = preload("res://story_text.gd").fresh(tail, t)
			if f != "":
				log.append(["story", f])
				fresh.emit(f)
		tail = t
		shown = ln
	elif shown < 0:
		shown = ln
	if log.size() > 400:
		log = log.slice(-300)


func _progress(d: Dictionary, settled: bool) -> void:
	if not d.has("busy"):
		return
	if typeof(d.get("stalled")) == TYPE_DICTIONARY and int(d.stalled.get("id", 0)) != _stall_id:
		_stall_id = int(d.stalled.get("id", 0))
		waiting = false
		stalled = true
		_free_at = now()
		trouble.emit("What you did is in the story, but NovelAI did not write on.")
	if str(d.get("note", "")) == "tokens" and now() - _note_at > 240.0:
		_note_at = now()
		log.append(["note", "Living World has used up its AI allowance: until it is back, what you do goes to the story in few words. Press Send once on the NovelAI page to get it back."])
	if not waiting or not _held.is_empty():
		return
	if d.busy:
		_began = true
	elif _began:
		if settled:
			waiting = false
			_free_at = now()
	elif now() - _since > 14.0:
		waiting = false
		trouble.emit("That did not reach the NovelAI page – do it once more.")


func _process(_dt: float) -> void:
	for id in _asks.keys():
		if now() > _asks[id][1]:
			_asks.erase(id)
	if not _held.is_empty() and (now() > _held_until or not _asks.values().any(func(a): return true)):
		Bridge.push(_held)
		_held = {}
		_since = now()
	if waiting and _held.is_empty() and not linked():
		waiting = false
		trouble.emit("The NovelAI page does not answer any more. Is it still open?")
	if hello == "asked" and now() - _hello_at > 40.0:
		hello = "no"
