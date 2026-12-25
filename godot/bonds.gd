class_name Bonds
extends Node
## What there is between her and each of the people, and how it moves. Two things: how far he trusts her and what he
## feels for her. The story decides: when a talk is over (she walks away, turns to someone else, a while passes) the
## script in NovelAI is asked once what it changed (ask("judge")); the game adds a little for plain facts. When enough
## has gathered a small thought (a drawn cloud) is over him, and the next talk is a turning point – the story is told so, and it can
## go wrong. Eight of the people have something they will only tell bit by bit; that is kept in the story's Lorebook.
##
## All of it belongs to the STORY, not to the heroine's name: one section of lantern_bonds.cfg each, under the id of the
## story it began in (the script tells it as "root": a new chapter is a new story to NovelAI, but the same bonds), together with the book of known.gd. Without the script's new part (no answer to "hello") only facts count.
## The way to the script and back is written down in tools/dev/bonds.md.

const FILE := "user://lantern_bonds.cfg"
const EIGHT := ["mariko", "goro", "hugo", "noel", "saeko", "daigo", "leo", "aya"]
const NEED := {"trust": [2.0, 2.0, 6.0, 10.0], "heart": [3.0, 5.0, 8.0]} # what has to gather for the next level
const A_DAY := {"trust": 3.0, "heart": 2.0}  # what one day's talks can add at most
const FACTS := {"served": 0.5, "rescued": 2.0, "waited": -0.5, "left": -1.0,
	"date": 1.0, "gift": 1.0, "broken": -2.0, "stood": -0.5, "made_up": 1.0} # (what the game adds by itself)
const SMALL := 0.5             # a talk nobody judged, once a day
const FAR := 6.0               # so far away the talk is over
const HOLD := 5.0              # a turn waits so long at most until the Lorebook says what it is about
const IDLE := 90.0             # …or after so long without a word
const TRUST := ["stranger", "acquaintance", "friend", "close friend", "confidant"]
const HEART := ["", "interested in you", "flirting with you", "in love with you"]
const REL := ["They hardly know each other", "They are acquaintances", "They are friends", "They are close friends", "They are each other's confidants and tell each other everything"]
const REL_HEART := ["", "he is interested in her and has not said so", "the two of them flirt openly", "he is in love with her and has not told her"]

var g: Node
var store := ConfigFile.new()
var sid := ""                  # the section that is open: a story's id, or "hero:<name>" while no id is known
var book := {}                 # key (as in known.gd) → what there is between them (_fresh)
var cur := {}                  # the talk that is on: {key, id, n, kind, turns, last, where, step, n_step, facts}
var due: Array = []            # talks that are over and not judged yet
var hello := ""                # "" not asked · "asked" · "ok" the script knows the way · "old" it does not
var can_stand := false         # (1.14: it can say whether men on a roof listen to her)
var can_known := false         # (Living World 1.12: it keeps an entry about her, too)
var ai := true                 # (the script may be there with its AI switched off)
var story_id := ""             # the story that is open in NovelAI (its bonds may have begun in another: roots)
var brand_new := false         # the story that is open had nothing kept here yet when it was opened
var _page_new := false         # the bridge is one that carries questions
var hinted := false
var old_people := {}           # (tests: the old book, by heroine)
var _no_save := false
var _hero := ""
var _dirty := 0.0
var _q: Array = []             # what is still to be asked when nothing else is on
var _out := {}                 # id → what has been asked and not answered yet
var _marks := 0
var _held: Array = []          # turns that wait for the Lorebook
var about_key := ""            # whom the turn that is being made is about (dates.gd)
var _hello_id := ""
var _hello_at := -1000.0
var _vain := 0
var _lost_at := -1.0           # when the link was lost
var _was_linked := false
var _first_body := -1.0
var _steps := {}               # key → {n, text, at}: what he is ready to let out, as the Lorebook has it
var _lore: Array = []          # whose entry in the Lorebook is to be written
var _secrets: Array = []       # whose story is still to be made up
var _refused := false          # the player did not allow the Lorebook to be written
var _tick := 0.0
var _made := 0
var _run := ""
var _picked: Array = []


func setup(game: Node) -> void:
	g = game
	randomize()
	_run = "g%x" % (randi() % 0xffffff)
	_no_save = g.test_mode and not OS.get_cmdline_user_args().has("--keep") # (--keep: a test that closes the game and starts it again)
	if not _no_save and store.load(FILE) != OK:
		if FileAccess.file_exists(FILE):
			DirAccess.copy_absolute(FILE, FILE + ".bad") # (it cannot be read: put aside, not written over)
		store = ConfigFile.new()
		if FileAccess.file_exists(FILE + ".new") and store.load(FILE + ".new") != OK: # (the window went down between taking the old file away and putting the new one there)
			store = ConfigFile.new()


func _exit_tree() -> void:
	_write()


func _now() -> float:
	return Time.get_ticks_msec() / 1000.0


func _day() -> int:
	return int(g.day.day) if g.day else 1


func _who() -> String:
	return str(g.hero_name) if str(g.hero_name) != "" else "-"


# ---- whose story this is ----
static func _real(s: String) -> bool:
	return s != "" and not s.begins_with("hero:")


## Every message of the page: which story it is, and what the script answered.
func body(d: Dictionary) -> void:
	if _first_body < 0.0:
		_first_body = _now()
	if typeof(d.get("answers")) == TYPE_ARRAY:
		for a in d.answers:
			if typeof(a) == TYPE_DICTIONARY:
				_answered(str(a.get("id", "")), a.data if typeof(a.get("data")) == TYPE_DICTIONARY else {"err": "empty"})
	_page_new = d.has("storyId")
	var who := _who()
	var id := ""
	for ch in str(d.get("storyId", "")).left(80):
		if ch.is_valid_identifier() or ch.is_valid_int() or ch == "-":
			id += ch
	var to := ""
	var anew := false
	if id != "":
		to = str(_dict(store.get_value("roots", "of", {})).get(id, id))
		if id != story_id:
			anew = hello != "" # (its script tells where this one's bonds began; also when it was asked before the page knew the story)
			story_id = id
	else:
		if _real(sid) and d.has("storyId"): # (not sure just now: it stays the story it was)
			to = sid
		elif d.has("storyId") and _now() - _first_body < 20.0:
			return
		else: # (an older bridge says nothing about it: by her name, as ever)
			to = str(store.get_value("moved", who, "hero:" + who))
	if to != sid:
		_open(to)
	elif who != _hero:
		_hero = who
		_claim()
		g.known.changed()
		g.saves.settle()
	elif who == "-" and _real(sid) and not store.has_section_key("moved", who) and _now() - _first_body > 20.0:
		_claim(true)
		g.saves.settle(true)
	if anew:
		if _linked():
			_say_hello()
		else:
			_hello_id = ""
			_hello_at = -1000.0


func _open(to: String, put := true) -> void: # ("put": what was open is kept first)
	var other := to != sid and _real(sid) and _real(to)
	if sid != "" and put:
		if g.saves.settled == sid:
			g.saves.put_all()
		_put()
	if put:
		brand_new = _real(to) and not store.has_section(to)
	Bridge.events = Bridge.events.filter(func(e): return str(e.get("t", "")) != "ask") # (asked about the other story and not fetched yet: this one's script must not get it)
	_refused = false
	cur = {}
	due = []
	_q = []
	_out = {}
	_held = []
	_steps = {}
	_lore = []
	_secrets = []
	sid = to
	_hero = _who()
	book = _dict(store.get_value(sid, "bonds", {}))
	g.known.book = _dict(store.get_value(sid, "people", {}))
	_claim()
	g.dates.take(_dict(store.get_value(sid, "dates", {})))
	g.favours.take(_dict(store.get_value(sid, "favours", {})))
	g.traits.take(_dict(store.get_value(sid, "traits", {})))
	g.fight.take(_dict(store.get_value(sid, "fight", {})))
	_all_due()
	g.known.changed()
	if other: # (what the window knew of the other story's text says nothing about this one)
		g.story.shown = -1
		g.story.waiting = false
		if g.work:
			g.work.queue.clear()
	if put:
		g.saves.settle()


## What the Lorebook may not have yet.
func _all_due() -> void:
	for k in book:
		_changed(k)
		if EIGHT.has(k) and (not book[k].secret or book[k].extra.has("remake")) and int(book[k].judged) > 0 and not _secrets.has(k):
			_secrets.append(k)


## The script says in which story these bonds began: from now on they are kept under that one. What has gathered since
## goes along; the talk that is on goes on.
func _rooted(d: Dictionary) -> void:
	var to := str(d.get("root", ""))
	if to == "" or story_id == "" or not _real(sid):
		return
	var roots := _dict(store.get_value("roots", "of", {}))
	if to == sid:
		return
	roots[story_id] = to
	store.set_value("roots", "of", roots)
	var was := sid
	if was != story_id: # (what was open belongs to yet another story: that stays as it is)
		_open(to)
		return
	var people: Dictionary = g.known.book
	var had := book
	var apart := _dict(store.get_value(to, "dates", {}))
	var had_t := _dict(store.get_value(to, "traits", {}))
	var had_f := _dict(store.get_value(to, "fight", {}))
	sid = to
	if store.has_section(to):
		book = _dict(store.get_value(to, "bonds", {}))
		g.known.book = _dict(store.get_value(to, "people", {}))
		for k in people:
			if not g.known.book.has(k):
				g.known.book[k] = people[k]
		for k in had:
			if not book.has(k):
				book[k] = had[k]
	if store.has_section(was):
		store.erase_section(was)
	if store.has_section("moved"):
		for who in store.get_section_keys("moved"):
			if str(store.get_value("moved", who, "")) == was:
				store.set_value("moved", who, to)
	g.dates.join(apart)
	g.traits.join(had_t)
	if not had_f.is_empty():
		g.fight.join(had_f)
	_claim()
	for k in book:
		_changed(k)
	_put()
	g.known.changed()
	g.saves.moved(was, to) # (its days are that one's, too)


static func _dict(v: Variant) -> Dictionary:
	return (v as Dictionary).duplicate(true) if typeof(v) == TYPE_DICTIONARY else {}


## What was known of her people before it belonged to a story moves over to the first story that comes with her.
func _claim(nameless := false) -> void:
	var who := _who()
	if who == "-" and _real(sid) and not nameless:
		return
	var from := str(store.get_value("moved", who, ""))
	if from == sid or (from != "" and (_real(from) or not _real(sid))):
		return
	var people := {}
	var had := {}
	if from == "":
		if _no_save:
			people = _dict(old_people.get(who, {}))
		else:
			var cfg := ConfigFile.new()
			if cfg.load("user://lantern_people.cfg") == OK:
				people = _dict(cfg.get_value("people", who, {}))
	else:
		people = _dict(store.get_value(from, "people", {}))
		had = _dict(store.get_value(from, "bonds", {}))
		for f in ["dates", "traits", "favours", "fight"]: # (her bag, what she is known for: they go along to the story that is being opened)
			if store.has_section_key(from, f) and not store.has_section_key(sid, f):
				store.set_value(sid, f, store.get_value(from, f))
		if store.has_section(from):
			store.erase_section(from)
	store.set_value("moved", who, sid)
	for k in people:
		if not g.known.book.has(k) and typeof(people[k]) == TYPE_DICTIONARY:
			g.known.book[k] = people[k]
	for k in had:
		if not book.has(k):
			book[k] = had[k]
	for k in people: # (from before there were bonds: he knows her a little, if they talked or she came to him one night)
		if book.has(k) or not g.known.book.has(k):
			continue
		var e: Dictionary = g.known.book[k]
		var b := of(k)
		var talks := int(e.get("talks", 0))
		if talks >= 2 or e.has("helped"):
			b.trust = 1
		b.pt = minf(1.5, 0.5 * talks + (0.5 if e.has("helped") else 0.0))
		var notes: Array = e.get("notes", [])
		if not notes.is_empty():
			b.why = str(notes[-1].t)
			b.why_d = int(notes[-1].d)
	touch()


func touch() -> void:
	if _dirty <= 0.0:
		_dirty = 1.0


func _put() -> void:
	if sid == "":
		return
	store.set_value(sid, "bonds", book)
	store.set_value(sid, "people", g.known.book)
	_write()


func _write() -> void:
	_dirty = 0.0
	if sid == "":
		return
	store.set_value(sid, "bonds", book.duplicate(true))
	store.set_value(sid, "people", (g.known.book as Dictionary).duplicate(true))
	store.set_value(sid, "dates", (g.dates.data as Dictionary).duplicate(true))
	store.set_value(sid, "traits", (g.traits.data as Dictionary).duplicate(true))
	store.set_value(sid, "fight", (g.fight.data as Dictionary).duplicate(true))
	store.set_value(sid, "favours", (g.favours.data as Dictionary).duplicate(true))
	if not _no_save and store.save(FILE + ".new") == OK: # (never half a file, whatever happens meanwhile)
		DirAccess.rename_absolute(FILE + ".new", FILE)


# ---- what there is between them ----
static func _fresh() -> Dictionary:
	return {"trust": 0, "heart": 0, "pt": 0.0, "ph": 0.0, "again": 0, "together": false, "likes": [], "dislikes": [], "shown": 0, "told": [], "secret": false,
		"why": "", "why_d": 0, "day": 0, "got": {}, "judged": 0, "lore": "", "extra": {}} # (extra: gifts, dates and what else comes to belong to him)


func of(key: String) -> Dictionary:
	if not book.has(key):
		book[key] = _fresh()
	else:
		for f in _FRESH:
			if not book[key].has(f):
				book[key][f] = _fresh()[f]
	return book[key]

const _FRESH := ["trust", "heart", "pt", "ph", "again", "together", "likes", "dislikes", "shown", "told", "secret", "why", "why_d", "day", "got", "judged", "lore", "extra"]


func trust(key: String) -> int:
	return int(book[key].trust) if book.has(key) else 0


func _name(key: String) -> String:
	return str(g.known.book.get(key, {}).get("n", g.folk.get(key, {}).get("n", "He")))


## Which turning point is near with him: "trust", "heart" or "" (not enough yet, or it went wrong today).
func ready(key: String) -> String:
	if not book.has(key):
		return ""
	var e := of(key)
	if int(e.again) == _day() + 1: # (the next day at the earliest)
		return ""
	if int(e.trust) < 4 and float(e.pt) >= float(NEED.trust[int(e.trust)]):
		return "trust"
	if int(e.heart) < 3 and int(e.trust) >= 1 and float(e.ph) >= float(NEED.heart[int(e.heart)]):
		return "heart"
	return ""


## Something gathers toward the next level, or is lost again – never below the level he is at.
func _gain(e: Dictionary, m: String, v: float, talk := true) -> void:
	if talk and v > 0.0:
		_today(e)
		v = minf(v, float(A_DAY[m]) - float(e.got.get(m, 0.0)))
		if v <= 0.0:
			return
		e.got[m] = float(e.got.get(m, 0.0)) + v
	var p := "pt" if m == "trust" else "ph"
	var l := int(e[m])
	var top: float = float(NEED[m][l]) + 2.0 if l < (NEED[m] as Array).size() else 0.0
	e[p] = clampf(float(e[p]) + v, 0.0, top)


func _today(e: Dictionary) -> void:
	if int(e.day) != _day():
		e.day = _day()
		e.got = {}


## A plain fact of the game: he was served, she came to him one night … (known.gd says so).
func fact(key: String, what: String, why := "") -> void:
	var e := of(key)
	_today(e)
	if not e.got.has(what): # (once a day each)
		e.got[what] = true
		_gain(e, "trust", float(FACTS[what]), false)
		if why != "":
			e.why = why
			e.why_d = _day()
	touch()


## What they are to each other, for the story, as a sentence ("" they have never met).
func relation(key: String) -> String:
	if not g.known.book.has(key) and not book.has(key):
		return ""
	var e := of(key)
	var t := str(REL[int(e.trust)])
	if e.together:
		t += "; they are a couple"
	elif int(e.heart) > 0:
		t += "; " + str(REL_HEART[int(e.heart)])
	if e.extra.has("ex") and not e.together:
		var ago := _day() - int(e.extra.ex)
		t += "; they were a couple until %s" % ("today" if ago <= 0 else ("yesterday" if ago == 1 else "%d days ago" % ago))
	t += "."
	if (e.together or int(e.heart) >= 2) and g.dates:
		t += (" " + str(g.dates.others(key))).strip_edges(false)
	return t


## From now on they are together, or no longer.
func couple(key: String, on: bool, why: String) -> void:
	var e := of(key)
	if bool(e.together) == on:
		return
	e.together = on
	e.why = why
	e.why_d = _day()
	if on:
		e.extra["since"] = _day()
		e.extra.erase("ex")
	else:
		e.extra["ex"] = _day()
		e.extra.erase("leaves")
		e.heart = mini(int(e.heart), 1)
		e.ph = 0.0
	g.known.note(key, "they are together from now on" if on else "it ended between them")
	_say("%s: %s" % [_name(key), "together" if on else "it is over between you"], on)
	_changed(key)
	touch()


func learned(key: String, what: String, thing: String) -> void:
	var list: Array = of(key)[what]
	if thing != "" and not list.any(func(x): return str(x).to_lower() == thing.to_lower()):
		list.append(thing)
		while list.size() > 6:
			list.pop_front()
	_changed(key)


## They are out together: all that is told until the end of it is one thing.
func to_date(id: String, key: String) -> void:
	if not cur.is_empty() and str(cur.key) == key and not str(cur.kind).begins_with("turn-"):
		cur.kind = "date"
		cur.id = id
		return
	close()
	cur = {"key": key, "id": id, "n": _name(key), "kind": "date", "turns": 0, "last": _now(), "facts": "", "where": "", "step": "", "n_step": 0}
	_mark()


func end_date(facts: String) -> void:
	if not cur.is_empty() and str(cur.kind) == "date":
		cur.where = ""
		cur.facts = facts
		_end()


## The talk that is on is over now, and judged before anything else is told.
func close() -> void:
	if not cur.is_empty():
		_end()
	_judge_due(true)


# ---- a talk ----
func _linked() -> bool:
	return Bridge.is_linked() and g.story.ready


## Whether she has to wait a moment before she turns to someone else (the story still writes the last talk).
func wait_first(id: String) -> bool:
	if hello != "ok" or not g.story.waiting:
		return false
	return not due.is_empty() or (not cur.is_empty() and str(cur.key) != str(g.known.key_for(id)))


## E on someone. True: they were talking already. ("plain": she writes something, standing with him, or comes to him on a
## roof: a talk like any other, no turning point.)
func begin(id: String, plain := false) -> bool:
	_look_up()
	var f: Dictionary = g.folk.get(id, {})
	var key: String = g.known.key_for(id)
	if str(cur.get("kind", "")) == "date": # (all belongs to that, also a word with someone else)
		return str(cur.key) == key
	var was: bool = not cur.is_empty() and str(cur.key) == key
	if not was:
		if not cur.is_empty():
			_end()
		_judge_due(true)
		if plain and not due.is_empty(): # (the story is still at the last one)
			return false
		cur = {"key": key, "id": id, "n": str(f.get("n", "")), "kind": "work" if Orders.mine(id) else "talk", "turns": 0, "last": _now(), "facts": "",
			"where": str(f.get("where", "")), "step": "", "n_step": 0}
		_mark()
	if not plain and not str(cur.kind).begins_with("turn-"):
		var r := ready(key)
		if r != "":
			cur.kind = "turn-" + r
			var e := of(key)
			var s: Dictionary = _steps.get(key, {})
			if r == "trust" and int(s.get("n", 0)) == int(e.shown) + 1 and str(s.get("text", "")) != "":
				cur.step = str(s.text)
				cur.n_step = int(s.n)
	return was


## The script notes the end of the story as it is now: here a talk begins, or what is to be judged ends. (Asked before the
## turn that follows; the page remembers the place at once, whenever the script gets to it.)
func _mark() -> void:
	_marks += 1
	ask("mark", {}, func(d: Dictionary): if d.get("ok", false): _rooted(d))


func _where(id: String) -> Vector3:
	return (g.people[id].node as Node3D).position if g.people.has(id) else Vector3.INF


## Is she still with him?
func _look_up() -> void:
	if cur.is_empty() or str(cur.kind) == "date":
		return
	var f: Dictionary = g.folk.get(cur.id, {})
	if f.is_empty() or str(g.known.key_for(cur.id)) != str(cur.key) or str(f.get("zone", "street")) != str(g.zone) or _where(cur.id).distance_to(g.hero.position) > FAR:
		_end()


func _end() -> void:
	var t := cur
	cur = {}
	if int(t.turns) == 0:
		return
	if hello == "ok" and ai:
		for o in due: # (cannot be told apart from this one any more)
			_unjudged(o)
		t["at"] = _now()
		due = [t]
	else:
		_unjudged(t)


## A turn is on its way to the story: does it still belong to the talk?
func before_turn() -> void:
	_look_up()
	if not cur.is_empty():
		cur.turns = int(cur.turns) + 1
		cur.last = _now()
	_judge_due(true)
	if cur.is_empty() and _out.values().any(func(q): return q.what == "judge" and int(q.marks) == _marks): # (what follows is no longer that talk)
		_mark()


## Whoever writes the scene reads the Lorebook, not the turn: on a date, or when he has just said yes or no, the entry has
## to say so first. The turn waits for that (no AI, about a second), and never long.
func hold(e: Dictionary) -> bool:
	var key := about_key
	about_key = ""
	if key == "" and str(cur.get("kind", "")) in ["date", "confess"]:
		key = str(cur.key)
	if _held.is_empty() and (key == "" or hello != "ok" or _refused or not _linked()):
		return false
	var writes: bool = key != "" and book.has(key) and hello == "ok" and not _refused and (g.dates.line(key) != "" or str(of(key).lore).contains("Right now: ")) and str(of(key).lore) != _lore_sig(key)
	if not writes and _held.is_empty():
		return false
	var id := ""
	if writes:
		_lore.erase(key)
		_lore_write(key, false)
		id = str(_out.keys()[-1])
	_held.append({"e": e, "id": id, "until": _now() + HOLD})
	return true


## A turn waits here to be handed over (what is typed meanwhile would come into the story before it).
func holding() -> bool:
	return not _held.is_empty()


func _asking(what: String) -> bool:
	return _q.any(func(q): return q.what == what) or _out.values().any(func(q): return q.what == what)


func _judge_due(at_once := false) -> void:
	if due.is_empty() or g.story.waiting or not _linked():
		return
	if _now() < float(due[0].get("again", 0.0)) and not at_once: # (asked in vain a moment ago)
		return
	var t: Dictionary = due.pop_front()
	t["marks"] = _marks
	var key: String = t.key
	var facts := "They talked %s." % t.where if str(t.where) != "" else ""
	if str(t.kind) == "work":
		facts += " She was at work; he was a customer there."
	facts += " " + str(t.facts) if str(t.facts) != "" else ""
	if not ask("judge", {"name": t.n, "role": role(key), "bond": relation(key), "kind": t.kind, "facts": facts.strip_edges().left(300), "step": t.step}, _judged.bind(t)):
		_unjudged(t)


func role(key: String) -> String:
	var f: Dictionary = g.folk.get(key, {})
	var t := str(f.get("job", ""))
	return (t if t != "" else str(g.known.book.get(key, {}).get("text", "someone she met"))).left(140)


## …as part of a sentence: "He is the cook of …".
func who_is(key: String) -> String:
	var t := role(key)
	if not g.folk.has(key) or str(g.folk[key].get("job", "")) == "":
		return t
	for w in ["regular", "police", "street", "neighbour"]:
		if t.begins_with(w):
			return "a " + t
	return "the clerk at the " + t if t.begins_with("front desk") else ("an " + t if t.begins_with("apprentice") else "the " + t)


## The script's word on a talk.
func _judged(d: Dictionary, t: Dictionary) -> void:
	if not d.get("ok", false):
		t["tries"] = int(t.get("tries", 0)) + 1
		if "tokens" in str(d.get("err", "")) and int(t.tries) <= 2 and int(t.marks) == _marks and cur.is_empty() and due.is_empty():
			t["again"] = _now() + 60.0 # (the AI's allowance is used up just now: once more in a while)
			t["at"] = _now()
			due = [t]
			return
		_unjudged(t)
		return
	if d.get("little", false): # (there was no scene to speak of: all stays as it was)
		return
	var key: String = t.key
	var e := of(key)
	var tv := clampi(int(_num(d.get("trust", 0))), -2, 2)
	var hv := clampi(int(_num(d.get("heart", 0))), -2, 2)
	var why := _tidy(d.get("why", ""), 110).trim_suffix(".")
	e.judged = int(e.judged) + 1
	for f in ["like", "dislike"]:
		var what := _tidy(d.get(f, ""), 48).trim_suffix(".")
		var list: Array = e[f + "s"]
		if what != "" and not list.any(func(x): return str(x).to_lower() == what.to_lower()):
			list.append(what)
			while list.size() > 6:
				list.pop_front()
	var turn := str(t.kind).trim_prefix("turn-") if str(t.kind).begins_with("turn-") else ""
	var said := false # (why it changed is written down)
	if turn != "" and bool(d.get("shown", false)) and str(t.step) != "" and int(t.n_step) == int(e.shown) + 1:
		e.shown = int(t.n_step)
		e.told.append(_tidy(t.step, 240))
	if tv > 0:
		g.traits.did("trust", _name(key))
	if hv > 0:
		g.traits.did("heart", _name(key))
	var bad: bool = bool(d.get("grave", false)) and (tv < 0 or hv < 0)
	if str(t.kind) == "confess" and not t.get("sure", false):
		var both: bool = bool(d.get("turned", t.get("yes", false)))
		if both:
			couple(key, true, why)
		else:
			e.why = "you told him how you feel" + ((": " + why) if why != "" else "")
			e.why_d = _day()
			g.known.note(key, "she told him how she feels, and nothing came of it" + ((" (%s)" % why) if why != "" else ""))
		said = true
	elif str(t.kind) == "breakup":
		bad = tv <= -2 or bad
	if turn != "" and d.has("turned") and not bad:
		if bool(d.turned) and ready(key) == turn:
			_up(key, turn, why)
			said = true
		elif not bool(d.turned):
			var p := "pt" if turn == "trust" else "ph"
			e[p] = maxf(0.0, minf(float(e[p]), float(NEED[turn][int(e[turn])])) - 1.0) # (it falls back a little…)
			e.again = _day() + 1 # (…and today there is no second time)
			e.why = "not this time" + ((": " + why) if why != "" else "")
			e.why_d = _day()
			g.known.note(key, "there was a moment between them, but it came to nothing this time" + ((" (%s)" % why) if why != "" else ""))
			said = true
			if turn == "trust":
				tv = mini(tv, 0)
			else:
				hv = mini(hv, 0)
	if bad and not (e.got.has("fell") and int(e.day) == _day()):
		_fall(key, "trust" if (tv <= hv and int(e.trust) > 0) or int(e.heart) == 0 else "heart", why)
		said = true
	else:
		_gain(e, "trust", tv)
		_gain(e, "heart", hv)
	if not said and why != "":
		g.known.note(key, why)
		if tv != 0 or hv != 0:
			e.why = why
			e.why_d = _day()
	if EIGHT.has(key) and (not e.secret or e.extra.has("remake")) and not _secrets.has(key) and (why != "" or tv != 0 or hv != 0):
		_secrets.append(key)
	_changed(key)
	touch()


## Nobody could say what a talk was worth: a little, once a day. (Without the new script a turning point is taken as it comes.)
func _unjudged(t: Dictionary) -> void:
	var e := of(t.key)
	_today(e)
	if str(t.kind) == "confess":
		if t.get("yes", false) and not e.together:
			couple(t.key, true, "")
	elif str(t.kind).begins_with("turn-"):
		if (hello == "old" or not ai) and ready(t.key) == str(t.kind).trim_prefix("turn-"):
			_up(t.key, str(t.kind).trim_prefix("turn-"), "")
	elif not e.got.has("talk"):
		e.got["talk"] = true
		_gain(e, "trust", SMALL)
	touch()


static func _num(v: Variant) -> float:
	return float(v) if typeof(v) in [TYPE_FLOAT, TYPE_INT] else str(v).to_float()


static func _tidy(v: Variant, n: int) -> String:
	var s := str(v) if v != null else ""
	for c in ["[", "]", "{", "}", "<", ">", "\"", "\n", "\t"]:
		s = s.replace(c, " ")
	while "  " in s:
		s = s.replace("  ", " ")
	s = s.strip_edges()
	return "" if s.to_lower() in ["none", "-", "nothing", "n/a"] else cut(s, n)


## Cut to its room at the end of a word.
static func cut(s: String, n: int) -> String:
	if s.length() <= n:
		return s
	var k := s.rfind(" ", n - 1)
	return s.left(k if k > n / 2 else n - 1).rstrip(" ,;:.") + "…"


func _up(key: String, m: String, why: String) -> void:
	var e := of(key)
	var p := "pt" if m == "trust" else "ph"
	e[p] = maxf(0.0, float(e[p]) - float(NEED[m][int(e[m])]))
	e[m] = int(e[m]) + 1
	var word := str(TRUST[int(e.trust)] if m == "trust" else HEART[int(e.heart)])
	e.why = why
	e.why_d = _day()
	g.known.note(key, ("they became %ss" % TRUST[int(e.trust)] if m == "trust" else ["", "he began to show an interest in her", "they began to flirt", "he fell in love with her"][int(e.heart)]) + ((" (%s)" % why) if why != "" else ""))
	g.traits.did("turn", _name(key))
	_say("%s: %s" % [_name(key), word], true)
	_changed(key)
	touch()


## Something grave happened: one level down, and not more than one a day.
func _fall(key: String, m: String, why: String) -> void:
	var e := of(key)
	_today(e)
	e.got["fell"] = true
	e.extra["fell_d"] = _day()
	g.favours.bad("something has come between her and someone close to her")
	if e.together and randf() < 0.5: # (he may make up his mind over night)
		e.extra["leaves"] = _day() + 1
	e.pt = 0.0
	e.ph = 0.0
	e.why = why
	e.why_d = _day()
	if int(e[m]) > 0:
		e[m] = int(e[m]) - 1
		e["pt" if m == "trust" else "ph"] = float(NEED[m][int(e[m])]) / 2.0
		g.known.note(key, "something came between them" + ((": " + why) if why != "" else ""))
		_say("%s: %s" % [_name(key), "only %s now" % ["a stranger", "an acquaintance", "a friend", "a close friend"][int(e.trust)] if m == "trust" else "he keeps his distance"], false)
	elif why != "":
		g.known.note(key, why)
	if e.secret and int(e.shown) < 4: # (what he has not told yet has to fit what has happened)
		e.extra["remake"] = true
		if not _secrets.has(key):
			_secrets.append(key)
		_steps.erase(key)
	_changed(key)


func _say(text: String, good: bool) -> void:
	g._flash(text, 5.0)
	if g.sound:
		g.sound._play("ring", 0.22, 0.8 if good else 0.55, 0.0)


# ---- what the story is told ----
## All that goes along when she talks to him, in the room the turn has: who he is, a turning point, what they are to
## each other, the latest that passed, and "more" (the weather goes along with every turn anyway).
func about(id: String, more := "") -> String:
	var f: Dictionary = g.folk[id]
	var key: String = g.known.key_for(id)
	var room: int = 895 - (g.day.line() as String).length() - 1
	var turn := ""
	if not cur.is_empty() and str(cur.key) == key:
		turn = _turning(key)
	turn = (turn + " " + (g.dates.now_line(key) if g.dates.key == key and g.dates.st != "" else str(g.dates.along()).strip_edges())).strip_edges()
	var rel := relation(key)
	var who := str(f.about)
	for w in [who, cut(who, 220), cut(who, 110)]:
		for n in [4, 3, 2, 1, 0]:
			var fit: String = g.traits.clause("empathy") if n > 0 else "" # (what she is known for goes before the oldest facts do)
			var t := "%s is %s." % [f.n, str(w).trim_suffix(".")]
			for part in [turn, rel, fit, g.known.facts(key, n), more if n > 1 else ""]:
				if str(part).strip_edges() != "":
					t += " " + str(part).strip_edges()
			if t.length() <= room:
				return t
	return ("%s is %s. %s %s" % [f.n, cut(who, 80), turn, rel]).left(room)


func _turning(key: String) -> String:
	var e := of(key)
	match str(cur.kind):
		"turn-trust":
			var t := "This talk is a turning point between them: he is close to letting her come nearer, from %s to %s. Whether that happens now, or it goes wrong, is for the story to say." % [TRUST[int(e.trust)], TRUST[mini(4, int(e.trust) + 1)]]
			if str(cur.step) != "":
				t += " There is something he is ready to let out, in his own way and only if she gives him reason to: " + cut(str(cur.step), 250).trim_suffix(".") + "."
			return t
		"turn-heart":
			return "This talk is a turning point between them: %s. Whether that comes to light now, is missed, or goes wrong, is for the story to say. It does not make them a couple." \
				% ["he has begun to feel more for her than he has shown", "he is close to flirting with her openly", "he is about to lose his heart to her"][mini(2, int(e.heart))]
	return ""


# ---- the way to the script and back ----
## Asks the script something; the answer comes to "then" ({err: …} when none came), it may be long in coming: nothing waits
## for it. What is asked goes out in this order; "idle": only when nothing else is on.
func ask(what: String, fields: Dictionary, then := Callable(), idle := false) -> bool:
	if hello != "ok":
		return false
	_made += 1
	var q := {"id": "%s-%d" % [_run, _made], "what": what, "f": fields, "then": then, "at": 0.0}
	if idle:
		_q.append(q)
	else:
		_send(q)
	return true


func _send(q: Dictionary) -> void:
	q.at = _now()
	q["marks"] = _marks
	_out[q.id] = q
	var e := {"t": "ask", "id": q.id, "what": q.what}
	e.merge(q.f)
	Bridge.push(e)


func _quiet() -> bool:
	return _held.is_empty() and cur.is_empty() and due.is_empty() and _out.is_empty() and not g.story.waiting and not (g.story_input as LineEdit).has_focus()


func _pump() -> void:
	for id in _out.keys():
		if _out.has(id) and _now() - float(_out[id].at) > 200.0: # (the page itself gives up long before)
			var o: Dictionary = _out[id]
			_out.erase(id)
			_done(o, {"err": "timeout"})
	if not _q.is_empty() and _linked() and _quiet():
		_send(_q.pop_front())


func _done(o: Dictionary, d: Dictionary) -> void:
	if (o.then as Callable).is_valid():
		(o.then as Callable).call(d)


func _answered(id: String, d: Dictionary) -> void:
	if id == _hello_id and id != "":
		if d.get("ok", false):
			hello = "ok"
			_vain = 0
			ai = bool(d.get("ai", true))
			can_known = not g._after("1.12.0", str(d.get("v", "0")))
			can_stand = not g._after("1.14.0", str(d.get("v", "0")))
			_rooted(d)
		elif str(d.get("err", "")) == "timeout":
			hello = "old"
		elif not str(d.get("err", "")) in ["no panel", "another story was opened"] and _vain >= 3: # (Living World is not there at all: asked again now and then, as an old one)
			hello = "old"
		else: # (the panel is closed, the story was changed just then: asked again soon)
			_vain += 1
			_hello_id = ""
			_hello_at = _now() - 170.0
		return
	if _out.has(id):
		var o: Dictionary = _out[id]
		_out.erase(id)
		_done(o, d)


func _say_hello() -> void:
	_made += 1
	_hello_id = "%s-%d" % [_run, _made]
	_hello_at = _now()
	if hello == "":
		hello = "asked"
	Bridge.push({"t": "ask", "id": _hello_id, "what": "hello"})


func _link(dt: float) -> void:
	var on := _linked()
	if on and _was_linked and Bridge.fresh: # (opened anew in between, and this one never thought it gone)
		_was_linked = false
		_lost_at = -1.0
	Bridge.fresh = false
	if on and not _was_linked:
		if _lost_at < 0.0 or _now() - _lost_at > 20.0: # (a new connection, not a hiccup)
			cur = {}
			due = []
			_q = []
			_out = {}
			_refused = false
			_all_due() # (what was on its way when the page went is asked anew)
			_say_hello()
	elif not on and _was_linked:
		_lost_at = Bridge.last_at if not Bridge.is_linked() else _now() # (since its last word)
	_was_linked = on
	if not on:
		return
	if hello == "asked" and _now() - _hello_at > (80.0 if _page_new else 20.0): # (a page that carries questions says so itself when nobody answers)
		hello = "old"
	if (hello == "old" or _hello_id == "") and _now() - _hello_at > 180.0 and _quiet():
		_say_hello()
	if hello == "old":
		if not hinted and _now() > float(g.flash_until) + 1.5 and not g.story.waiting:
			hinted = true
			g._flash("For the story to decide how people come to feel about you, import LIVING WORLD 1.13 anew in NovelAI and update the Godot bridge script. Until then only what you do counts.", 12.0)


# ---- the Lorebook ----
func _changed(key: String) -> void:
	if _lore_text(key) != "" and str(book[key].lore) != _lore_sig(key) and not _lore.has(key):
		_lore.append(key)


func _lore_sig(key: String) -> String:
	return "%s|%d" % [_lore_text(key), int(book[key].shown)]


## Before a turning point the one who writes the scene has to know of it (the turn itself is told by a short passage that ends before the talk): it
## stands in the entry until that talk is judged, with the one step of his story that is next.
func _soon(key: String) -> String:
	var e := of(key)
	var her: String = str(g.hero_name) if str(g.hero_name) != "" else "the protagonist"
	match ready(key):
		"trust":
			var s: Dictionary = _steps.get(key, {})
			var step := str(s.get("text", "")) if int(s.get("n", 0)) == int(e.shown) + 1 else ""
			return "Something is on his mind: when the two next talk alone he is ready to let %s come nearer, if she gives him reason to; it can also go wrong." % her \
				+ (" What he may let her see then, in his own way: %s." % cut(step, 240).trim_suffix(".") if step != "" else "")
		"heart":
			return "When the two next talk alone, what he feels for %s may show more than before; it can also be missed or go wrong." % her
	return ""


## What the entry "<Name> – bond" says ("" there is nothing worth an entry).
func _lore_text(key: String) -> String:
	var e := of(key)
	var now: String = g.dates.line(key) if g.dates else ""
	var soon := _soon(key) if now == "" else ""
	if now == "" and soon == "" and int(e.trust) < (1 if EIGHT.has(key) else 2) and int(e.heart) < 1 and not e.together and int(e.shown) < 1 and str(e.lore) == "" and ((e.likes as Array).is_empty() or int(e.trust) < 1):
		return ""
	var her: String = str(g.hero_name) if str(g.hero_name) != "" else "the protagonist"
	var n := _name(key)
	var t := "%s and %s %s." % [n, her, ["hardly know each other", "are acquaintances", "are friends", "are close friends", "are confidants and tell each other everything"][int(e.trust)]]
	if e.together:
		t += " They are a couple."
	elif int(e.heart) > 0:
		t += " " + ["", "%s is interested in %s and has not said so.", "%s and %s flirt openly.", "%s is in love with %s and has not told her."][int(e.heart)] % [n, her]
	if now != "": # (what is between them this very evening: it stands here before the scene is written, and goes when it is over)
		t += " Right now: " + now
	if soon != "":
		t += " " + soon
	if not (e.likes as Array).is_empty():
		t += " He likes: %s." % ", ".join(e.likes)
	if not (e.dislikes as Array).is_empty():
		t += " He dislikes: %s." % ", ".join(e.dislikes)
	return cut(t, 600)


func _keys_of(key: String) -> Array:
	var n := _name(key)
	var plain := n
	for title in ["Dr. ", "Officer "]:
		plain = plain.trim_prefix(title)
	var out: Array = [plain, plain.get_slice(" ", 0)]
	if plain != n:
		out.append(n.get_slice(" ", 0) + " " + plain.get_slice(" ", plain.get_slice_count(" ") - 1))
	return out


func _lore_write(key: String, idle: bool) -> void:
	var sig := _lore_sig(key)
	if "Right now: " in sig: # (until the script says it is there, and also if that is never heard – the game closed, no answer: it may be there, and has to go again)
		book[key].lore = "Right now: ?"
		touch()
	ask("bond", {"name": _name(key), "keys": _keys_of(key), "text": _lore_text(key), "shown": int(book[key].shown)}, func(d: Dictionary):
		if d.get("ok", false) and book.has(key):
			book[key].lore = sig
			touch()
		else:
			_no(d), idle)


func _lore_next() -> void:
	if hello != "ok" or _refused or not _quiet() or not _q.is_empty():
		return
	if not _lore.is_empty():
		var next: String = _lore.pop_front()
		if str(book[next].lore) != _lore_sig(next): # (it may have been written meanwhile)
			_lore_write(next, true)
	elif g.traits.write():
		pass
	elif not _secrets.is_empty() and ai:
		var k: String = _secrets.pop_front()
		ask("secret", _secret_of(k, of(k).extra.has("remake")), func(d: Dictionary):
			if d.get("ok", false) and book.has(k): # (else it is asked again after the next talk)
				book[k].secret = true
				book[k].extra["steps"] = int(_num(d.get("steps", 4)))
				book[k].extra.erase("remake")
				touch()
			else:
				_no(d), true)


## The player does not want his Lorebook touched: he is not asked again for each of the people, only when NovelAI is opened anew.
func _no(d: Dictionary) -> void:
	if "permission" in str(d.get("err", "")):
		_refused = true


func _secret_of(key: String, again := false) -> Dictionary:
	var f: Dictionary = g.folk.get(key, {})
	var out := {"name": _name(key), "role": role(key), "about": str(f.get("about", "")).left(300), "bond": relation(key), "have": int(of(key).shown)}
	if again:
		out["remake"] = true
	return out


## Near someone who is ready to tell her something: what it is, as the Lorebook has it now (it may have been edited).
func _steps_look() -> void:
	if hello != "ok" or g.story.waiting or _asking("step"):
		return
	for key in EIGHT:
		if not book.has(key) or not book[key].secret or int(book[key].shown) >= 4 or (not cur.is_empty() and str(cur.key) == key) or ready(key) != "trust":
			continue
		var n := int(book[key].shown) + 1
		var s: Dictionary = _steps.get(key, {})
		if n > int(book[key].trust) + 1 or n > int(book[key].extra.get("steps", 4)) or (int(s.get("n", 0)) == n and _now() - float(s.at) < 45.0):
			continue
		var near := false
		for id in g.people:
			if str(g.known.key_for(id)) == key and str(g.folk.get(id, {}).get("zone", "")) == str(g.zone) and _where(id).distance_to(g.hero.position) < 15.0:
				near = true
		if not near:
			continue
		ask("step", {"name": _name(key), "n": n}, func(d: Dictionary):
			if d.get("ok", false):
				_steps[key] = {"n": n, "text": _tidy(d.get("text", ""), 300), "at": _now()}
			else:
				_steps[key] = {"n": n, "text": "", "at": _now()}
				if not str(d.get("err", "")) in ["timeout", "no panel", "too many requests", "another story was opened"] and book.has(key): # (the entry is gone: it is made anew after the next talk)
					book[key].secret = false)
		return


## The entries of those who have come to a turning point, or have left it behind (a new day, a talk that was judged, a step that was read).
func _soon_look() -> void:
	if hello != "ok":
		return
	for key in book:
		if (_soon(key) != "" and str(book[key].lore) != _lore_sig(key)) or str(book[key].lore).contains("when the two next talk alone") or str(book[key].lore).contains("When the two next talk alone") \
				or (str(book[key].lore).contains("Right now: ") or g.dates.line(key) != "") and str(book[key].lore) != _lore_sig(key):
			_changed(key)


# ---- every step of the game ----
func tick(dt: float) -> void:
	_link(dt)
	_look_up()
	if not cur.is_empty():
		if g.story.waiting or (g.story_input as LineEdit).has_focus():
			cur.last = _now()
		elif _now() - float(cur.last) > IDLE and str(cur.kind) != "date":
			_end()
	if not _held.is_empty() and (not _out.has(_held[0].id) or _now() >= float(_held[0].until)):
		Bridge.push(_held.pop_front().e)
	_judge_due()
	if not due.is_empty() and _now() - float(due[0].at) > 240.0: # (the story never came back)
		_unjudged(due.pop_front())
	_pump()
	_tick -= dt
	if _tick <= 0.0:
		_tick = 0.5
		_steps_look()
		_soon_look()
		_lore_next()
	if _dirty > 0.0:
		_dirty -= dt
		if _dirty <= 0.0:
			_write()


# ---- for trying it out ----
## (tests: {story data set by hand})
func dbg(d: Dictionary) -> void:
	if d.has("old"):
		old_people = d.old
	if d.has("set"):
		for k in d.set:
			if not g.known.book.has(k) and g.folk.has(k):
				g.known.meet(k)
			for f in d.set[k]:
				var v: Variant = d.set[k][f]
				of(k)[f] = int(v) if typeof(v) == TYPE_FLOAT and not f in ["pt", "ph"] else v
			_changed(k)
	if d.has("crowd"):
		for i in int(d.crowd):
			var me: Dictionary = g.rescues._look()
			var n: String = g.rescues._name()
			if g.known.book.has("n:" + n):
				n += " %d" % i
			g.known._entry("n:" + n, n, me.look, me.text, "customer")
			g.known.note("n:" + n, "she served him at Mimasu Mart, where she worked that day")
			of("n:" + n).trust = i % 3
	if d.has("backs"): # (men the game made up for the roofs before 0.40.2, as an old story has them)
		for i in int(d.backs):
			var old: Dictionary = g.rescues._look()
			var name: String = g.rescues._name()
			g.known._entry("n:" + name, name, old.look, old.text, "rescued").merge({"back": true, "helped": i + 1}, true)
			g.known.note("n:" + name, "one night she climbed up to him when he was stuck on the roof of Kumo Ramen")
	if d.has("pick"): # (who would come in as the next customers)
		_picked = []
		for i in int(d.pick):
			_picked.append(str(g.known.pick_customer([]).get("key", "")))
	if d.has("idle") and not cur.is_empty():
		cur.last = _now() - IDLE - 1.0
	if d.has("late"):
		for q in _out.values():
			q.at = _now() - 1000.0
	if d.has("retry") and not due.is_empty():
		due[0]["again"] = 0.0


func demo() -> void:
	_no_save = true
	sid = "demo"
	g.day.day = 12
	var put := func(k: String, b: Dictionary, notes: Array, talks := 3):
		g.known.meet(k)
		var e := of(k)
		e.merge(b, true)
		g.known.book[k].talks = talks
		g.known.book[k].at = int(notes[-1][0])
		for q in notes:
			g.known.book[k].notes.append({"d": q[0], "t": q[1]})
	put.call("hugo", {"trust": 2, "heart": 1, "pt": 7.0, "secret": true, "shown": 2, "likes": ["old enka on the car radio", "honest answers", "black coffee"], "dislikes": ["being hurried"], "why": "she stayed until he had finished the story of his cab", "why_d": 11,
		"told": ["He keeps a child's drawing folded behind the sun visor of his taxi and never says whose it is.", "He drove an ambulance for nine years, and stopped after one winter night he will not name yet."]},
		[[4, "she sat down beside him at the bar and asked about the drawing"], [7, "they became friends (he laughed for the first time)"], [9, "she served him at Mimasu Mart, where she worked that day"], [11, "she stayed until he had finished the story of his cab"]], 6)
	put.call("mariko", {"trust": 3, "heart": 2, "pt": 2.0, "secret": true, "shown": 3, "likes": ["jazz after closing time", "a joke at his expense"], "why": "she closed up the bar with him and they danced between the chairs", "why_d": 10,
		"told": ["The blue in Blue Hour is the hour his brother left the city.", "He still pays the rent of a room nobody lives in.", "He wrote every song on the old jukebox tape himself."]}, [[8, "she helped him carry the lanterns in out of the rain"], [10, "she closed up the bar with him and they danced between the chairs"]], 9)
	put.call("goro", {"trust": 2, "pt": 1.0, "secret": true, "shown": 1, "likes": ["people who finish the broth"], "why": "she worked through the whole lunch rush without a word", "why_d": 6, "told": ["The recipe is not his: a man who owed him money left it instead."]}, [[6, "she worked through the whole lunch rush without a word"]])
	put.call("aya", {"trust": 1, "heart": 0, "pt": 0.5, "why": "she asked what he sweeps for at three in the morning", "why_d": 5}, [[5, "she asked what he sweeps for at three in the morning"]], 1)
	put.call("juno", {"trust": 1, "pt": 2.5, "dislikes": ["being called a kid"], "why": "she climbed up to him when he was stuck on the roof of Kumo Ramen", "why_d": 9}, [[9, "one night she climbed up to him when he was stuck on the roof of Kumo Ramen"]], 2)
	put.call("tomas", {"trust": 1, "why": "she brought him the coffee he forgot", "why_d": 3}, [[3, "she brought him the coffee he forgot"]])
	put.call("daigo", {"trust": 0, "why": "not this time: she would not say where she had been", "why_d": 11, "again": 0}, [[11, "there was a moment between them, but it came to nothing this time (she would not say where she had been)"]], 2)
	put.call("leo", {"trust": 0}, [[2, "he gave her room 6 for an hour"]], 1)
	put.call("rin", {"trust": 0}, [[1, "they complained about the night shift"]], 1)
	dbg({"crowd": 14})


## (for tests)
func state() -> Dictionary:
	var e := {}
	for k in book:
		if not str(k).begins_with("n:") or e.size() < 24:
			var b: Dictionary = book[k]
			e[k] = {"t": int(b.trust), "h": int(b.heart), "pt": snappedf(b.pt, 0.01), "ph": snappedf(b.ph, 0.01), "r": ready(k), "tg": b.together, "shown": int(b.shown), "sec": b.secret, "why": b.why, "likes": b.likes}
	return {"sid": sid, "hello": hello, "ai": ai, "cur": cur.duplicate(), "due": due.size(), "held": _held.size(), "q": _q.size(), "out": _out.values().map(func(q): return q.what), "story": story_id, "n": book.size(), "e": e, "signs": g.known.view.signs(), "hinted": hinted, "picked": _picked}
