class_name City
extends RefCounted
## The game's own town: one street, laid out by hand (in metres; x east, z south). The story and the talk come from
## NovelAI; the houses, the street and who stands where are the game's. Each place and person has a line that is given
## to the story when you go in or start talking, so the AI knows what and who they are.

const STREET := "Lantern Street"

# what faces the street: f = which way the front looks (1 east, 3 west), z0..z1 along the street, floors
const LOTS := [
	# west side (fronts look east)
	{"id": "ramen", "n": "Kumo Ramen", "side": "w", "z0": 18.0, "z1": 26.0, "floors": 2, "c": "#d9482e", "real": true,
		"about": "a narrow ramen shop with a counter, six red stools and a pot of broth that has never gone cold"},
	{"id": "bar", "n": "Blue Hour Bar", "side": "w", "z0": 26.5, "z1": 35.0, "floors": 2, "c": "#27408a", "style": "bar", "real": true,
		"about": "a small izakaya-style bar with a wooden front, a curtain over the door and red paper lanterns; quiet early, loud late"},
	{"id": "books", "n": "Tanuki Books", "side": "w", "z0": 35.5, "z1": 42.5, "floors": 3, "c": "#3f8a5a"},
	{"id": "laundry", "n": "Awa Coin Laundry", "side": "w", "z0": 46.0, "z1": 55.0, "floors": 3, "c": "#3f9fd8", "style": "laundry", "real": true,
		"about": "a coin laundry open all night: a row of humming machines, a bench, a drinks machine, harsh white light"},
	{"id": "tailor", "n": "Hoshi Tailor", "side": "w", "z0": 55.5, "z1": 62.5, "floors": 2, "c": "#8a6a3c", "style": "closed"},
	{"id": "cafe", "n": "Sora Cafe", "side": "w", "z0": 63.0, "z1": 71.0, "floors": 4, "c": "#c9a53a"},
	{"id": "karaoke", "n": "Niji Karaoke", "side": "w", "z0": 71.5, "z1": 81.0, "floors": 5, "c": "#b56bff", "real": true,
		"about": "a karaoke house of small padded rooms over five floors, with a front desk and a drink bar"},
	{"id": "pharmacy", "n": "Fuji Pharmacy", "side": "w", "z0": 81.5, "z1": 89.0, "floors": 3, "c": "#3dbf7a", "style": "closed"},
	{"id": "grill", "n": "Taka Grill", "side": "w", "z0": 89.5, "z1": 97.0, "floors": 2, "c": "#ff7a2e"},
	{"id": "flats_w", "n": "Aoba Heights", "side": "w", "z0": 97.5, "z1": 108.0, "floors": 6, "c": "#6a7a8a", "style": "closed"},
	# east side (fronts look west)
	{"id": "records", "n": "Midori Records", "side": "e", "z0": 18.0, "z1": 26.5, "floors": 3, "c": "#3dff9e"},
	{"id": "mart", "n": "Mimasu Mart", "side": "e", "z0": 27.0, "z1": 39.5, "floors": 3, "c": "#2fbf6a", "style": "konbini", "real": true,
		"about": "a 24-hour convenience store: bright shelves of snacks, drinks and magazines, a hot-food counter, a clerk behind the till"},
	{"id": "sushi", "n": "Nami Sushi", "side": "e", "z0": 40.0, "z1": 47.0, "floors": 2, "c": "#27a0d8"},
	{"id": "arcade", "n": "Pixel Den", "side": "e", "z0": 50.5, "z1": 60.0, "floors": 4, "c": "#ff3d8b", "real": true,
		"about": "a dark, loud game arcade: rows of glowing cabinets, crane games, a prize counter"},
	{"id": "home", "n": "Home", "side": "e", "z0": 60.5, "z1": 70.5, "floors": 2, "c": "#a8443c", "style": "house", "real": true, "roof": "#3d4656",
		"about": "the protagonist's own small two-storey house, with a low wall and a gate on the street"},
	{"id": "bakery", "n": "Momo Bakery", "side": "e", "z0": 71.0, "z1": 78.5, "floors": 2, "c": "#f2a7c3", "style": "closed"},
	{"id": "tea", "n": "Yuki Tea House", "side": "e", "z0": 79.0, "z1": 87.0, "floors": 3, "c": "#8fc25a"},
	{"id": "camera", "n": "Sumi Camera", "side": "e", "z0": 87.5, "z1": 95.0, "floors": 4, "c": "#ffb32b"},
	{"id": "flats_e", "n": "Kaze Mansion", "side": "e", "z0": 95.5, "z1": 108.0, "floors": 7, "c": "#7a6a8a", "style": "closed", "bare_roof": true},
	# on the cross street at the north end
	{"id": "sento", "n": "Tsuru-no-Yu", "x0": 48.0, "x1": 59.0, "z0": 16.6, "z1": 25.6, "face": 2, "floors": 2, "c": "#27408a", "style": "sento", "real": true, "roof": "#3d4656",
		"about": "an old public bathhouse with a tall chimney, a curtain over the door and a big hot bath under a painted mountain"},
	{"id": "clinic", "n": "Hinode Clinic", "x0": 91.0, "x1": 100.0, "z0": 16.6, "z1": 24.6, "face": 2, "floors": 2, "c": "#3dbf7a", "style": "clinic", "real": true,
		"about": "a small neighbourhood clinic that keeps late hours, with one doctor and a row of green chairs"},
	{"id": "koban", "n": "Koban", "x0": 88.5, "x1": 93.5, "z0": 2.6, "z1": 7.6, "face": 0, "floors": 1, "c": "#2f4a8a", "style": "koban", "real": true,
		"about": "the small police box by the station, with a red lamp over the door and one officer on night duty"},
]

# the people of the street (each a name of their own); x, z: where they usually stand
const PEOPLE := [
	{"id": "rin", "n": "Riku Okabe", "x": 79.2, "z": 34.0, "job": "night clerk of Mimasu Mart", "place": "mart",
		"about": "the night clerk of Mimasu Mart, the convenience store; he is on a short break outside its door",
		"look": {"skin": "#f6d3b3", "hair": "#2b2b33", "style": "short", "shirt": "#2fbf6a", "pants": "#2b2f3a", "dress": false}},
	{"id": "mariko", "n": "Marcus Vance", "x": 70.8, "z": 31.5, "job": "owner of Blue Hour Bar", "place": "bar",
		"about": "the owner of Blue Hour Bar; he is hanging the lanterns out in front of it",
		"look": {"skin": "#eec39a", "hair": "#7a4a2a", "style": "short", "shirt": "#27408a", "pants": "#1b1c22", "dress": false, "beard": true}},
	{"id": "tomas", "n": "Tomas Abe", "x": 70.9, "z": 51.5, "job": "regular of the coin laundry", "place": "laundry",
		"about": "an old man of the street who waits out his washing at the Awa Coin Laundry every night with a can of coffee",
		"look": {"skin": "#d9a577", "hair": "#c4c8d2", "style": "short", "shirt": "#8a8f9a", "pants": "#4a3b2a", "dress": false, "beard": true}},
	{"id": "juno", "n": "Jun Park", "x": 79.0, "z": 73.0, "job": "neighbour", "place": "home",
		"about": "the neighbour from two doors down, a student; he is always just coming home or just going out",
		"look": {"skin": "#f6d3b3", "hair": "#c0392b", "style": "short", "shirt": "#f0b23e", "pants": "#3b4a6b", "dress": false}},
]

const START := Vector3(75.0, 0, 103.0)
# where you can walk: the street with its pavements, and the two cross streets at its ends
const WALK := [Rect2(69.9, 11.0, 10.2, 108.0), Rect2(52.0, 9.2, 46.0, 5.6), Rect2(52.0, 112.2, 46.0, 5.6)]


static func lot(id: String) -> Dictionary:
	for l in LOTS:
		if l.id == id:
			return l
	return {}


## The street in the form the town builder takes (the same a map of the browser gives it), in % of 150 × 125 metres.
static func world(hero_name := "") -> Dictionary:
	var k := 1.5
	var kz := 1.25
	var tiles: Array = []
	for l in LOTS:
		var west: bool = l.get("side", "") == "w"
		var depth := 9.0
		var x0 := (69.6 - depth) if west else 80.4
		var face := 1 if west else 3
		if l.has("x0"): # (a house that is not on the street itself says where it stands and which way it looks)
			x0 = l.x0
			depth = float(l.x1) - float(l.x0)
			face = int(l.face)
		var n := str(l.n)
		if l.id == "home" and hero_name != "":
			n = hero_name + "'s home"
		tiles.append({"id": l.id, "n": n, "ic": "", "c": l.c, "d": "", "s": "m", "lvl": 1, "x": x0 / k, "y": l.z0 / kz, "w": depth / k, "h": (l.z1 - l.z0) / kz,
			"foot": {"x1": 0.0, "x2": 1.0, "y1": 0.0, "y2": 1.0}, "kind": "shop", "roof": l.get("roof", "#3d4656"), "wall": "plaster", "solid": true, "face": face, "bare_roof": l.get("bare_roof", false),
			"floors": l.floors, "style": l.get("style", ""), "escape": l.has("side") and int(l.floors) == 2 and str(l.get("style", "")) in ["", "closed"] and l.id != "bakery", "scaffold": l.id == "bakery", "dz": "", "biz": false})
	return {"id": "lantern-street", "name": STREET, "level": "town", "theme": "city", "designed": true,
		"th": {"build": "modern", "road": "asphalt", "ground": ["#a9adb3", "#b3b7bd", "#9ea2a8"], "edge": "", "sea": false, "snowy": false, "trees": ["street"]},
		"tiles": tiles, "portal": null, "chest": null,
		"roads": [{"x": 72.0 / k, "y": 12.0 / kz, "w": 6.0 / k, "h": 103.0 / kz}, {"x": 40.0 / k, "y": 9.5 / kz, "w": 70.0 / k, "h": 5.0 / kz}, {"x": 40.0 / k, "y": 112.5 / kz, "w": 70.0 / k, "h": 5.0 / kz}],
		"trees": [{"x": 69.9 / k, "y": 110.1 / kz, "s": 0.9, "type": "street"}, {"x": 80.4 / k, "y": 110.1 / kz, "s": 0.9, "type": "street"}, {"x": 62.5 / k, "y": 110.2 / kz, "s": 0.9, "type": "street"}, {"x": 62.4 / k, "y": 16.0 / kz, "s": 0.9, "type": "street"}]} # (at the corners: clear of the shop fronts and their awnings)


static func people() -> Array:
	var out: Array = []
	for p in PEOPLE:
		var look: Dictionary = (p.look as Dictionary).duplicate()
		out.append({"id": p.id, "n": p.n, "x": p.x / 1.5, "y": p.z / 1.25, "look": look, "beast": "", "foe": false, "boss": false, "lore": true, "met": false, "withYou": false, "goal": false, "job": p.job})
	return out
