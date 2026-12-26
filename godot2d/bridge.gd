extends Node
## (The same as the 3D game's, godot/bridge.gd: only the version differs. What is changed there belongs here too.)
## The door to the browser. The "NovelAI Living Map – Godot bridge" userscript posts the state of the map here about
## eight times a second (POST /sync, JSON) and gets back where you walked and what you pressed. It listens on this
## computer only (127.0.0.1) and answers nothing but that userscript (the X-NAI-Bridge header: a web page cannot send it).

signal got(d: Dictionary)

const PORT := 47811
const VERSION := "0.5.0"

var _server := TCPServer.new()
var _peers: Array = []
var events: Array = []          # what you did here, for the map: {t:"use"} {t:"tap", id} {t:"close"} – {t:"turn", …} for the story, {t:"ask", id, what, …} for its script (bonds.gd)
var need_world := true          # ask the map for the whole town again
var pos := Vector2(50, 85)      # where you stand, in % of the map
var report_pos := false         # only while a town is shown
var last_at := -100.0
var hidden := false             # its tab is behind something (this window, most often): the browser then lets it speak up to once a minute only
var ever := false               # it has been here since the game was opened
var fresh := false              # the page was opened anew after a while without a word (bonds.gd says hello again)
var _seq := 0
const QUIET := 12.0             # seconds without a word before the page counts as gone…
const QUIET_HIDDEN := 75.0      # …and when its tab is behind something
const HOLD := 125               # ms an answer may wait for something to say, when the page asks for that ("hold")
var listening := false
var requests := 0
var mode := "map"             # "native": the game's own town (the story comes from NovelAI); "map": the town of the browser's map
var where := ""                 # native: where you are (the street, a room…)
var pic := ""                   # native: the scene's picture the window has (so the browser sends each one once)
var names: Array = []           # native: words the page is asked about (are they in the story's text already?)
var dbg_state := {}             # (tests only: where you stand)
var end := ""                   # native: the last words of the story the window has (the page sends it again when they differ)
var shown := -1                 # native: how much of the story the window has shown (its length)


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS # (the page must not think the window has gone while the menu is open)
	for a in OS.get_cmdline_user_args(): # (only a picture is taken: the door stays free for a game or a test that runs beside it)
		if a.begins_with("--shot"):
			listening = true # (no word about the port in the picture)
			set_process(false)
			return
	listening = _server.listen(PORT, "127.0.0.1") == OK
	if not listening:
		push_warning("Lantern Street 2D: port %d is taken – is the game window already open?" % PORT)


func is_linked() -> bool:
	return ever and Time.get_ticks_msec() / 1000.0 - last_at < (QUIET_HIDDEN if hidden else QUIET)


func push(e: Dictionary) -> void:
	if events.size() < 32:
		events.append(e)


func _process(_dt: float) -> void:
	if not listening:
		return
	while _server.is_connection_available():
		_peers.append({"p": _server.take_connection(), "buf": PackedByteArray(), "t": Time.get_ticks_msec()})
	for c in _peers.duplicate():
		var p: StreamPeerTCP = c.p
		p.poll()
		if p.get_status() != StreamPeerTCP.STATUS_CONNECTED or Time.get_ticks_msec() - int(c.t) > 5000:
			p.disconnect_from_host()
			_peers.erase(c)
			continue
		var n := p.get_available_bytes()
		if n > 0:
			var r: Array = p.get_data(n)
			if r[0] == OK:
				var b: PackedByteArray = c.buf
				b.append_array(r[1])
				c.buf = b
		if c.has("done"):
			if Time.get_ticks_msec() - int(c.done) > 120:
				p.disconnect_from_host()
				_peers.erase(c)
		elif c.has("held"): # (a page whose tab is hidden has no clock of its own: the answer that waits here is its clock)
			if Time.get_ticks_msec() - int(c.held) >= HOLD or not events.is_empty():
				_reply(c.p, c.req, true)
				c["done"] = Time.get_ticks_msec()
		elif _answer(c):
			if c.has("held"):
				continue
			c["done"] = Time.get_ticks_msec() # (answered: the line is closed a moment later, once the answer is on its way)


func _answer(c: Dictionary) -> bool:
	var buf: PackedByteArray = c.buf
	if buf.size() < 16:
		return false
	var head := buf.slice(0, mini(buf.size(), 8192)).get_string_from_ascii()
	var cut := head.find("\r\n\r\n")
	if cut < 0:
		return buf.size() > 8192
	var lines := head.substr(0, cut).split("\r\n")
	var first := lines[0].split(" ")
	var headers := {}
	for i in range(1, lines.size()):
		var k := lines[i].find(":")
		if k > 0:
			headers[lines[i].substr(0, k).strip_edges().to_lower()] = lines[i].substr(k + 1).strip_edges()
	var length := int(headers.get("content-length", "0"))
	if length > 4_000_000:
		_send(c.p, 413, "{}")
		return true
	if buf.size() < cut + 4 + length:
		return false
	if not dbg_state.is_empty() and first.size() > 1 and first[1] == "/peek": # (tests only: a look that does not count as the page's)
		_send(c.p, 200, JSON.stringify({"linked": is_linked(), "hint": dbg_state.get("hint", ""), "box": dbg_state.get("box", [])}))
		return true
	if first.size() < 2 or first[0] != "POST" or first[1] != "/sync" or headers.get("x-nai-bridge", "") != "1":
		_send(c.p, 403, "{}")
		return true
	var parsed: Variant = JSON.parse_string(buf.slice(cut + 4, cut + 4 + length).get_string_from_utf8())
	if typeof(parsed) != TYPE_DICTIONARY:
		_send(c.p, 400, "{}")
		return true
	requests += 1
	var now := Time.get_ticks_msec() / 1000.0
	var seq := int(parsed.get("seq", 0))
	if ever and seq < _seq and now - last_at > 20.0:
		fresh = true
	_seq = seq
	last_at = now
	ever = true
	hidden = bool(parsed.get("hidden", true)) # (a script from before 1.6 does not say: it may be)
	got.emit(parsed)
	if parsed.get("hold", false):
		c["held"] = Time.get_ticks_msec()
		c["req"] = parsed
		return true
	_reply(c.p, parsed, false)
	return true


func _reply(p: StreamPeerTCP, parsed: Dictionary, held: bool) -> void:
	var out := {"ver": VERSION, "mode": mode, "events": events.duplicate()}
	if held:
		out["held"] = true
	if typeof(parsed.get("answers")) == TYPE_ARRAY and not (parsed.answers as Array).is_empty(): # (what the script answered is here: it need not be sent again)
		out["got"] = (parsed.answers as Array).filter(func(a): return typeof(a) == TYPE_DICTIONARY).map(func(a): return str(a.get("id", "")))
	if mode == "native":
		out["shown"] = shown
		out["end"] = end
		out["where"] = where
		out["pic"] = pic
		if not names.is_empty(): # (which of these words does the story's text have? the page answers with "taken")
			out["names"] = names
	events.clear()
	if not dbg_state.is_empty():
		out["dbg"] = dbg_state
	if need_world:
		out["need"] = "world"
	if report_pos:
		out["pos"] = {"x": snappedf(pos.x, 0.01), "y": snappedf(pos.y, 0.01)}
	_send(p, 200, JSON.stringify(out))


func _send(p: StreamPeerTCP, code: int, body: String) -> void:
	var data := body.to_utf8_buffer()
	var text := "HTTP/1.1 %d %s\r\nContent-Type: application/json\r\nContent-Length: %d\r\nConnection: close\r\n\r\n" % [code, "OK" if code == 200 else "Error", data.size()]
	p.put_data(text.to_ascii_buffer())
	p.put_data(data)
