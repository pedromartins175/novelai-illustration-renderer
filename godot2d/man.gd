class_name Man extends RefCounted
## One of the men of the street: who he is, where he is just now, and how he stands there.

const WHO := {
	"marcus": {"n": "Marcus Vance", "short": "Marcus", "is": "the owner of Blue Hour Bar on Lantern Street, a broad man in his fifties with a full brown beard, in a blue shirt and a dark apron", "keys": ["Marcus Vance", "Marcus", "Vance"]},
	"hugo": {"n": "Hugo Tanabe", "short": "Hugo", "is": "a taxi driver of Lantern Street in his fifties with a greying beard, a driver's cap, a green waistcoat and a red tie; off shift he drinks one slow beer at the end of the counter of Blue Hour Bar", "keys": ["Hugo Tanabe", "Hugo", "Tanabe"]},
	"daichi": {"n": "Daichi Mori", "short": "Daichi", "is": "the day clerk of Mimasu Mart, the convenience store of Lantern Street, a man in his forties with black hair, glasses, stubble and the green shirt of the shop", "keys": ["Daichi Mori", "Daichi"]},
	"riku": {"n": "Riku Okabe", "short": "Riku", "is": "the night clerk of Mimasu Mart, the convenience store of Lantern Street, a man around fifty with untidy greying hair, a moustache, tired eyes and the green shirt of the shop", "keys": ["Riku Okabe", "Riku", "Okabe"]},
	"goro": {"n": "Goro Kumo", "short": "Goro", "is": "the cook and owner of Kumo Ramen, a man in his sixties with a big grey moustache, a white headband and an apron, who has boiled the same broth for thirty years", "keys": ["Goro Kumo", "Goro"]},
	"tomas": {"n": "Tomas Abe", "short": "Tomas", "is": "an old man of the street with a bald head, a white beard and a brown cardigan, who waits out his washing at the Awa Coin Laundry every night with a can of coffee", "keys": ["Tomas Abe", "Tomas"]},
	"seiji": {"n": "Dr. Seiji Mizuno", "short": "Dr. Mizuno", "is": "the only doctor of the small Hinode Clinic, which keeps late hours, a lean man near sixty with combed-back grey hair, glasses and a white coat", "keys": ["Seiji Mizuno", "Dr. Mizuno", "Seiji", "Mizuno"]},
	"daigo": {"n": "Daigo Hara", "short": "Officer Hara", "is": "the police officer of the little police box by the station, a broad man in his fifties with a heavy black moustache, in uniform and cap, who has walked this beat for years", "keys": ["Daigo Hara", "Officer Hara", "Daigo"]},
	"fumio": {"n": "Fumio Arai", "short": "Fumio", "is": "the old keeper of the Tsuru-no-Yu bathhouse, a man past seventy with a bald head, a white moustache and a blue happi coat, who has known three generations of every family on the street", "keys": ["Fumio Arai", "Fumio", "Arai"]},
	"leo": {"n": "Leo Navarro", "short": "Leo", "is": "the night clerk at the front desk of Niji Karaoke, a musician in his late forties with long brown hair, a goatee, a thin gold chain and a dark red jacket, who still plays when somebody asks", "keys": ["Leo Navarro", "Leo", "Navarro"]},
	"mikio": {"n": "Mikio Hoshino", "short": "Mikio", "is": "the attendant of the Pixel Den arcade, a man around fifty with wild grey hair, a goatee, a pink sun visor and a purple waistcoat, who holds the high score on half the machines", "keys": ["Mikio Hoshino", "Mikio", "Hoshino"]},
	"jun": {"n": "Jun Park", "short": "Jun", "is": "her neighbour from two doors down, an accountant in his late forties with neat black hair going grey at the temples, glasses, a grey suit and a blue tie, always just coming home or just going out", "keys": ["Jun Park", "Jun"]},
}

var id := ""
var n := ""
var place: Place
var x := 0.0
var y := 0.0
var z := 0.0
var own := "down"               # the way he looks when nobody is near
var move := "idle"
var reach := 30.0               # from so far one can talk to him
var where := ""                 # …in words, for the story ("who stands behind the counter of his bar")
var node: Node2D
var pic: Sprite2D
var shadow: Sprite2D
var _box: Array = []
var _t := 0.0
var guided := 0.0               # (somebody else moves him just now)


func _init(who: String) -> void:
	id = who
	n = WHO[who].n
	_t = randf() * 3.0
	node = Node2D.new()
	shadow = Place.shade()
	node.add_child(shadow)
	pic = Place.person(who)
	node.add_child(pic)


func away() -> void:
	if place:
		place.city.remove(_box)
		place.stage.remove_child(node)
	place = null


func put(p: Place, px: float, py: float, pz := 0.0, view := "down", how := "idle", said := "", order := -1.0) -> void:
	away()
	place = p
	x = px
	y = py
	z = pz
	own = view
	move = how
	where = said
	reach = 30.0
	node.position = Vector2(x, order if order >= 0.0 else y)
	pic.position = Vector2(0, y - z - node.position.y)
	shadow.position = pic.position
	shadow.visible = how != "sit"
	pic.material = p.mats["up" if z > 44.0 else "men"]
	p.stage.add_child(node)
	_box = [x - 6.0, x + 6.0, y - 3.0, y + 2.0, z, z + 400.0, "pave"] # (nobody is climbed on)
	p.city.add(_box)


## He goes along with her: nobody runs into him, and he is where he is told to be.
func loose(px: float, py: float, view: String, how: String, i: int) -> void:
	place.city.remove(_box)
	x = px
	y = py
	node.position = Vector2(x, y)
	pic.position = Vector2(0, -z)
	shadow.position = pic.position
	guided = 0.25
	Place.pose(pic, view, how, i)


func near(h: Hero) -> bool:
	return place != null and h.city == place.city and absf(h.z - z) < 20.0 and Vector2(h.x - x, h.y - y).length() < reach


func far(h: Hero) -> float:
	return 9999.0 if place == null or h.city != place.city else Vector2(h.x - x, (h.y - h.z) - (y - z)).length()


func live(dt: float, h: Hero) -> void:
	if place == null:
		return
	_t += dt
	guided -= dt
	if guided > 0.0:
		return
	var view := own
	var to := Vector2(h.x - x, h.y - y)
	if h.city == place.city and to.length() < 60.0 and absf(h.z - z) < 24.0 and move in ["idle", "sit"]:
		view = ("right" if to.x > 0.0 else "left") if absf(to.x) > absf(to.y) * 0.9 else ("down" if to.y > 0.0 else "up")
	Place.pose(pic, view, move, (1 if fmod(_t, 0.7) > 0.35 else 0) if move == "call" else (1 if fmod(_t, 2.1) > 1.3 else 0))
