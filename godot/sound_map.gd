class_name SoundMap
extends RefCounted
## What sounds where: the floors, the beds of the rooms, the things in them that hum, tick or boil, the echo of a room, and what an E
## at a place sounds like. (How it is played: sound.gd. The files: tools/sounds/make.py.)

## group → the sounds of it, in the order of the "Sound test" page: name → [what it is, how many files are built in (0: one, without a number), bus]
const GROUPS := {
	"Footsteps": {"step_asphalt": ["The road", 6], "step_pave": ["The pavement", 6], "step_roof": ["A flat roof", 6], "step_kawara": ["Roof tiles", 6], "step_metal": ["Gratings, ducts, stairs of metal", 6],
		"step_wood": ["Wooden floor", 6], "step_tile": ["Tiles", 6], "step_soft": ["Carpet", 6], "step_earth": ["Sand and gravel", 6], "splash": ["Wet ground (over the step)", 5],
		"jump": ["Jumping", 4], "land": ["Landing", 4], "land_hard": ["Landing from high up", 3], "grab": ["Hands on an edge", 4], "climb": ["Pulling herself up", 3], "dash": ["The dash", 3], "slide": ["Sliding", 0]},
	"Fight": {"hit_swing": ["A punch through the air", 6], "hit_swing_big": ["A kick through the air", 4], "hit_punch": ["A punch lands", 5], "hit_kick": ["A kick lands", 5], "hit_block": ["Blocked", 4], "hit_parry": ["Turned aside", 3],
		"hit_dodge": ["Dodging", 4], "hit_fall": ["He falls", 3], "hit_ko": ["The last blow", 2], "warn_white": ["Warning: white", 0], "warn_red": ["Warning: red", 0], "breath": ["Out of breath", 2]},
	"Voices": {"her1_attack": ["Voice 1: a blow", 3], "her1_hurt": ["Voice 1: hit", 3], "her1_jump": ["Voice 1: a jump", 3], "her2_attack": ["Voice 2: a blow", 3], "her2_hurt": ["Voice 2: hit", 3], "her2_jump": ["Voice 2: a jump", 3],
		"her3_attack": ["Voice 3: a blow", 3], "her3_hurt": ["Voice 3: hit", 3], "her3_jump": ["Voice 3: a jump", 3], "her4_attack": ["Voice 4: a blow", 2], "her4_hurt": ["Voice 4: hit", 4], "her4_jump": ["Voice 4: a jump", 1],
		"man_effort": ["Him: a blow", 6], "man_hurt": ["Him: hit", 6], "man_out": ["Him: beaten", 4], "call": ["The whistle from the roof", 0]},
	"Things and work": {"door": ["A door", 2], "door_slide": ["A sliding door", 2], "door_auto": ["The door of the mart", 0], "chime": ["The mart's chime", 0], "shop_bell": ["A bell over a door", 0], "register": ["The till", 2], "coin": ["Coins", 3],
		"scan": ["The scanner", 0], "done": ["Done", 0], "machine_on": ["A machine starts", 0], "machine_open": ["A machine is opened", 0], "cloth": ["Cloth", 5], "basket": ["The basket", 3], "put": ["Putting down", 4], "dish": ["Dishes", 4], "glass": ["Glasses", 4],
		"paper": ["Paper", 3], "sit": ["Sitting down", 3], "pour": ["Pouring", 0], "fridge_open": ["The fridge", 0], "chop": ["Cooking", 2], "bath": ["Into the bath", 0], "shrine_bell": ["The shrine", 0], "game_start": ["A game begins", 0], "light_switch": ["A switch", 0]},
	"Rooms and street": {"amb_city_day": ["The street by day", 0], "amb_city_night": ["The street at night", 0], "amb_rain": ["Rain", 0], "amb_rain_in": ["Rain, from inside", 0], "amb_wind": ["Wind on the roofs", 0], "amb_crickets": ["Crickets", 0], "amb_park_day": ["Birds in the park", 0],
		"train": ["A train, far off", 0], "thunder": ["Thunder", 2], "room_quiet": ["A quiet room", 0], "room_shop": ["The hum of a shop", 0], "room_people": ["People talking", 0], "room_ramen": ["The ramen shop", 0], "room_bath": ["The bathhouse", 0],
		"src_fridge": ["Fridges", 0], "src_washer": ["A washer", 0], "src_dryer": ["A dryer", 0], "src_boil": ["Broth on the stove", 0], "src_fry": ["Frying", 0], "src_water": ["Running water", 0], "src_drip": ["Drops", 0], "src_clock": ["A clock", 0],
		"src_radio": ["A radio", 0], "src_neon": ["Neon", 0], "src_arcade": ["Arcade games", 3], "src_song": ["Singing next door", 0], "guitar": ["Noel's guitar", 0], "music_bar": ["Music in the bar (your own file)", -1], "music_laundry": ["Music in the laundry (your own file)", -1]},
	"Signs": {"ring": ["A small sign", 0], "finish": ["Something is finished", 0]},
}
const LOOPS := ["amb_", "src_", "room_", "music_"]

## The rooms: the bed ("" none), how loud; the echo [size, how much, how dull]; the floor; what sounds in it: [name, x, y, z, loud, reach in metres (, from where in the list of files)]
const ROOMS := {
	"home": {"bed": "room_quiet", "loud": 0.8, "echo": [0.25, 0.05, 0.8], "floor": "wood", "src": [["src_fridge", 0.4, 0.9, 5.4, 0.5, 3.5], ["src_clock", 4.5, 1.8, 0.2, 0.7, 4.0]]},
	"mart": {"bed": "room_shop", "loud": 1.0, "echo": [0.45, 0.07, 0.6], "floor": "tile", "src": [["src_fridge", 3.0, 1.2, 0.5, 1.0, 5.0], ["src_fridge", 8.0, 1.2, 0.5, 0.8, 5.0, 0.5]]},
	"bar": {"bed": "room_people", "loud": 1.0, "echo": [0.5, 0.08, 0.8], "floor": "wood", "src": [["src_fridge", 7.0, 0.6, 0.6, 0.35, 3.5], ["music_bar", 13.8, 1.8, 10.0, 0.8, 9.0]]},
	"laundry": {"bed": "room_shop", "loud": 0.7, "echo": [0.6, 0.12, 0.5], "floor": "tile", "src": [["src_washer", 0.5, 1.0, 7.6, 1.0, 4.5], ["src_dryer", 4.3, 1.4, 0.5, 0.8, 4.0], ["music_laundry", 13.0, 2.2, 2.4, 0.6, 7.0]]},
	"ramen": {"bed": "room_ramen", "loud": 1.0, "echo": [0.35, 0.07, 0.7], "floor": "roof", "src": [["src_boil", 1.9, 1.1, 0.5, 1.0, 4.0], ["src_boil", 4.3, 1.1, 0.5, 0.8, 4.0, 0.5], ["src_fry", 5.6, 1.1, 0.5, 0.8, 4.0]]},
	"arcade": {"bed": "room_shop", "loud": 0.8, "echo": [0.5, 0.09, 0.6], "floor": "soft", "src": [["src_arcade", 2.4, 1.2, 2.4, 0.9, 4.0, 0.0, 0], ["src_arcade", 5.8, 1.2, 5.0, 0.9, 4.0, 0.0, 1], ["src_arcade", 9.2, 1.2, 0.8, 0.8, 4.0, 0.0, 2]]},
	"karaoke": {"bed": "room_quiet", "loud": 1.0, "echo": [0.45, 0.06, 0.8], "floor": "soft", "src": [["src_song", 0.3, 1.2, 1.0, 1.0, 7.0], ["src_song", 8.6, 1.2, 9.6, 0.7, 6.0, 0.45], ["src_fridge", 0.6, 1.0, 5.0, 0.4, 3.0]]},
	"sento": {"bed": "room_bath", "loud": 0.9, "echo": [0.9, 0.34, 0.25], "floor": "tile", "src": [["src_water", 4.0, 0.7, 1.2, 0.75, 5.0], ["src_water", 9.1, 0.7, 1.0, 0.8, 5.0, 0.4], ["src_drip", 6.5, 1.0, 4.0, 0.9, 6.0], ["src_fridge", 12.3, 0.9, 10.7, 0.4, 3.0]]},
	"clinic": {"bed": "room_quiet", "loud": 0.9, "echo": [0.45, 0.1, 0.5], "floor": "tile", "src": [["src_clock", 2.2, 2.0, 0.2, 1.0, 5.0], ["src_neon", 7.0, 2.6, 2.0, 0.5, 3.5]]},
	"koban": {"bed": "room_quiet", "loud": 0.9, "echo": [0.35, 0.07, 0.6], "floor": "tile", "src": [["src_clock", 3.0, 2.0, 0.2, 0.8, 4.0], ["src_radio", 4.6, 1.0, 1.4, 1.0, 4.0]]},
}
## Out of doors: [name, x, y, z, loud, reach, when ("" always, "night", "day")]
const STREET := [["src_neon", 70.0, 3.6, 30.7, 1.0, 4.5, "night"], ["src_neon", 80.0, 3.6, 55.2, 1.0, 4.5, "night"], ["src_neon", 70.0, 3.6, 76.2, 1.0, 4.5, "night"],
	["src_fridge", 70.2, 1.0, 24.6, 0.5, 2.6, ""], ["src_fridge", 70.2, 1.0, 53.4, 0.5, 2.6, ""], ["src_fridge", 79.8, 1.0, 45.7, 0.5, 2.6, ""], ["src_fridge", 79.8, 1.0, 86.0, 0.5, 2.6, ""],
	["amb_crickets", 98.5, 0.5, 104.2, 1.3, 9.0, "night"], ["amb_crickets", 51.0, 1.0, 99.0, 1.0, 8.0, "night"], ["amb_park_day", 98.5, 3.0, 104.2, 1.2, 10.0, "day"], ["src_water", 54.4, 0.6, 109.2, 0.5, 3.0, ""],
	["src_boil", 85.3, 1.1, 109.6, 0.8, 3.0, "night"], ["src_dryer", 70.6, 1.6, 50.0, 0.35, 3.5, ""], ["src_song", 69.8, 4.5, 77.5, 0.45, 5.0, "night"], ["src_arcade", 80.2, 1.6, 57.5, 0.4, 4.0, ""]]

## the door of a place
const DOORS := {"home": "door", "mart": "door_auto", "bar": "door", "laundry": "door_slide", "ramen": "door_slide", "arcade": "door_slide", "karaoke": "door", "sento": "door_slide", "clinic": "door_slide", "koban": "door_slide", "roof": "door"}
const BELLS := {"mart": "chime", "bar": "shop_bell", "ramen": "shop_bell", "clinic": "shop_bell"}

## What an E at a place sounds like (by its id; a label with "Sit" in it: sitting down)
const SPOTS := {"home.kitchen": "chop", "home.desk": "paper", "home.bed": "cloth", "mart.shelves": "put", "mart.fridge": "fridge_open", "mart.mags": "paper", "bar.counter": "glass", "laundry.wash": "machine_on", "ramen.order": "coin",
	"arcade.fight": "game_start", "arcade.crane": "coin", "karaoke.room": "game_start", "karaoke.drinks": "pour", "sento.bath": "bath", "sento.milk": "fridge_open", "clinic.reception": "paper", "koban.desk": "paper", "koban.map": "light_switch",
	"st.pray": "shrine_bell", "st.fortune": "paper", "st.basin": "pour", "st.yatai": "dish", "rescue.thing": "cloth"}


static func bus_of(name: String) -> String:
	for grp in GROUPS:
		if (GROUPS[grp] as Dictionary).has(name):
			return {"Footsteps": "Steps", "Fight": "Fight", "Voices": "Voices" if name != "call" else "Ambience"}.get(grp, "Music" if name.begins_with("music_") or name in ["guitar", "src_song"] else "Ambience")
	return "Voices" if name.begins_with("voice_") else "Ambience"


## What she stands on there.
static func floor_at(g: Node, zone: String, p: Vector3) -> String:
	if zone == "roof":
		return "roof"
	if zone != "street":
		var r: Dictionary = ROOMS.get(zone, {})
		if zone == "sento" and g.rooms.rooms.has(zone) and p.z - (g.rooms.rooms[zone] as Node3D).position.z > 6.6: # (the changing rooms and the desk)
			return "wood"
		return str(r.get("floor", "wood"))
	var up: float = p.y - Street.height(p.x, p.z)
	if up < 0.4:
		if Rect2(91.5, 98.0, 14.0, 12.4).has_point(Vector2(p.x, p.z)) or Rect2(45.0, 106.8, 12.0, 4.0).has_point(Vector2(p.x, p.z)) and absf(p.x - 51.0) > 1.2:
			return "earth"
		return "asphalt" if Street.on_road(p.x, p.z) else "pave"
	if p.x < 57.0 and p.z > 95.0 and p.y < 2.4: # (the steps and the terrace of the shrine)
		return "pave"
	if absf(p.y - Street.DECK_Y) < 0.25 and Street.DECK.grow(0.2).has_point(Vector2(p.x, p.z)):
		return "wood"
	for b in g.town.boxes:
		if not b.has("roof") or p.x < float(b.x1) or p.x > float(b.x2) or p.z < float(b.z1) or p.z > float(b.z2):
			continue
		if str(b.roof) == "slopes":
			return "kawara" if p.y > float(b.wall_h) - 1.2 else "metal"
		return "roof" if absf(p.y - float(b.wall_h) - 0.275) < 0.3 else "metal"
	return "metal"
