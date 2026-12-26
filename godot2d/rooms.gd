class_name Rooms extends RefCounted
## The places one can go into (their pictures: art/bar.py, art/rooms.py): what they are called, who is there and when, and what E does in them.
## What is done goes to the story as a fact, once; what comes of it is written there. Looking at something is not told.

const ALL := {
	"bar": {"n": "Blue Hour Bar", "bed": "room_quiet", "door": "door"},
	"home": {"n": "her own house", "bed": "room_quiet", "door": "door"},
	"mart": {"n": "Mimasu Mart", "bed": "room_shop", "door": "door_auto"},
	"ramen": {"n": "Kumo Ramen", "bed": "room_ramen", "door": "door_slide"},
	"laundry": {"n": "Awa Coin Laundry", "bed": "src_washer", "door": "door_auto"},
	"clinic": {"n": "Hinode Clinic", "bed": "room_quiet", "door": "door_auto"},
	"koban": {"n": "the police box", "bed": "room_quiet", "door": "door_slide"},
	"sento": {"n": "the Tsuru-no-Yu bathhouse", "bed": "room_bath", "door": "door_slide"},
	"karaoke": {"n": "Niji Karaoke", "bed": "room_people", "door": "door_auto"},
	"arcade": {"n": "the Pixel Den arcade", "bed": "src_arcade", "door": "door_auto"},
}
const SHORT := {"home": "Home", "koban": "Police box", "sento": "Tsuru-no-Yu", "arcade": "Pixel Den"}

# who is where: [man, place, when ("" always, "day", "night"), how he is there]
const MEN := [
	["daichi", "mart", "day", "who stands at the till of Mimasu Mart"],
	["riku", "mart", "night", "who stands at the till of Mimasu Mart on the night shift"],
	["goro", "ramen", "", "who cooks behind the counter of Kumo Ramen"],
	["tomas", "laundry", "night", "who sits on the bench of the coin laundry and waits for his washing"],
	["seiji", "clinic", "", "who sits at his desk in Hinode Clinic"],
	["daigo", "koban", "", "who is on duty behind the desk of the police box"],
	["fumio", "sento", "", "who sits at the high desk between the two curtains of the Tsuru-no-Yu bathhouse"],
	["leo", "karaoke", "", "who stands behind the front desk of Niji Karaoke"],
	["mikio", "arcade", "", "who stands behind the prize counter of the Pixel Den arcade"],
	["jun", "street", "day", "who stands in the street by the house next to hers"],
]

# what E does at a spot. k: "" told · "look" only read · "bath" · "sleep". with: the man who has to do with it, if he is there.
const DO := {
	"home.bed": {"k": "sleep", "e": "sleep until the next day"},
	"home.kitchen": {"e": "cook something", "s": ["dish", "put"], "t": "Cook something in the kitchen.", "event": "cook a simple meal for herself in the small kitchen at home, and eat it",
		"about": "A hob, a sink, and a fridge that may or may not have what is needed. She is alone at home."},
	"home.desk": {"e": "sit down at the desk", "s": ["sit"], "t": "Sit down at the desk.", "event": "sit down at the desk at home, with the computer and her own things",
		"about": "A desk under the window: a computer, a lamp, notes, letters. What she does there, looks up, writes or finds is for the story to say. She is alone at home."},
	"mart.fridge": {"e": "take a drink", "s": ["fridge_open", "register"], "with": "daichi|riku", "t": "Take a drink from the fridges.", "event": "take a drink from the fridges along the back wall of the convenience store and bring it to the till",
		"about": "Tall glass fridges of tea, coffee, soda and beer. What she picks is for the story to say."},
	"mart.shelves": {"e": "buy something to eat", "s": ["put", "register"], "with": "daichi|riku", "t": "Buy something from the shelves.", "event": "walk along the shelves of the convenience store, pick something and bring it to the till",
		"about": "Snacks, instant noodles, bread, small things for every need. What she takes, and what for, is for the story to say."},
	"mart.mags": {"e": "look through the magazines", "k": "look", "s": ["paper"], "say": ["\"The Last Ferry\", part 41. Everyone is still on the ferry.", "\"Your Horoscope\": a good week for doors, a bad one for windows.", "\"Lantern Street Then and Now\": the bathhouse has not changed. The prices have.", "A motorcycle on the front, eleven pages of screws inside."]},
	"ramen.order": {"e": "order a bowl", "s": ["coin", "dish"], "with": "goro", "t": "Order a bowl of ramen.", "event": "take a ticket for a bowl of ramen from the red machine by the wall, hand it over the counter and sit down on a stool to eat",
		"about": "The broth has boiled since the morning. Which bowl it is and who else sits there is for the story to say."},
	"laundry.wash": {"e": "do your laundry", "s": ["coin", "machine_on"], "with": "tomas", "t": "Put a load of laundry into a machine.", "event": "put a load of her laundry into one of the machines of the coin laundry, throw the coins in and wait until it is done",
		"about": "Coin machines that hum and tumble. The wait is long, and it is where neighbours end up talking."},
	"laundry.bench": {"e": "sit on the bench", "s": ["sit"], "with": "tomas", "t": "Sit down on the bench.", "event": "sit down on the blue bench of the coin laundry and watch the machines turn",
		"about": "White light, the smell of soap, a machine that thumps now and then."},
	"clinic.wait": {"e": "sit down in the waiting corner", "s": ["sit"], "with": "seiji", "t": "Sit down in the waiting corner.", "event": "sit down on the green bench in the waiting corner of the clinic until the doctor has time for her",
		"about": "Old magazines on a low table, a curtain, the doctor's desk behind it. Why she has come is for the story to say, from what has happened to her."},
	"clinic.exam": {"e": "have yourself looked at", "s": ["sit", "cloth"], "with": "seiji", "t": "Have the doctor look at you.", "event": "sit down on the examination couch of the clinic, dressed as she is, and have the doctor look at what is wrong",
		"about": "What hurts, and since when, is for the story to say, from what has happened to her. If nothing has, it is a check-up, and he knows it."},
	"koban.map": {"e": "look at the map", "k": "look", "say": ["The district. A red mark: \"You are here\". From the station to the shrine it is one street, and all of it is Lantern Street.", "Pencilled at the edge, in a tidy hand: \"Cat, 3rd floor, Kaze Mansion. Again.\"", "Three houses have a small cross: the ladders the fire brigade may use."]},
	"sento.bath": {"k": "bath", "e": "take a bath", "with": "fumio", "s": ["door_slide", "bath"], "t": "Take a bath.", "event": "pay at the high desk, go through the red curtain to the women's side of the bathhouse, wash, and soak in the big hot bath for a good while; now she comes out into the hall again",
		"about": "She comes back warm, with damp hair, in her own clothes. The bath itself is over and is not to be described; what she thought about in there, what she heard, or whom she meets now in the hall is for the story to say."},
	"sento.milk": {"e": "drink a cold milk", "s": ["fridge_open", "coin"], "with": "fumio", "t": "Drink a cold milk.", "event": "take a small glass bottle of milk from the fridge in the hall of the bathhouse, put the coins on the high desk and drink it standing",
		"about": "Plain, coffee or fruit; the way it is drunk after a bath in such a house."},
	"karaoke.room": {"e": "take a room and sing", "s": ["door", "game_start"], "with": "leo", "t": "Take a room and sing.", "event": "take one of the small rooms of the karaoke house for an hour, and sing",
		"about": "A dark little room, two microphones, a screen, a thick book of songs. What she sings, how well, and whether she stays alone in there is for the story to say."},
	"karaoke.drinks": {"e": "get a drink from the drink bar", "s": ["pour"], "with": "leo", "t": "Get a drink from the drink bar.", "event": "mix herself a drink at the drink bar in the hall of the karaoke house and sit down on the sofa with it",
		"about": "Five taps with bright colours. Out of the rooms comes somebody else's song."},
	"arcade.fight": {"e": "play a cabinet", "s": ["coin", "game_start"], "with": "mikio", "t": "Play one of the old cabinets.", "event": "sit down at one of the old cabinets of the arcade, throw a coin in and play",
		"about": "A row of old machines: fighting, shooting, falling blocks. How far she gets, and whose initials stand at the top, is for the story to say."},
	"arcade.crane": {"e": "try the crane game", "s": ["coin", "game_start"], "with": "mikio", "t": "Try the crane game.", "event": "try the crane game of the arcade: a glass box full of soft toys, and a claw that hardly grips",
		"about": "Whether she gets one, which, and after how many coins is for the story to say."},
}


static func label(id: String) -> String:
	return SHORT.get(id, ALL[id].n)
