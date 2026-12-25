Living Map 3D - the game window of the NovelAI Living Map
==========================================================

What it is
  A small 3D town of its own: Lantern Street, a Japanese-style street at night. The town is
  the game's; the story and the talk are written by NovelAI: what you do here becomes a turn
  of your story, and the story's new text is shown here.

  Places you can go into (each has its own room, things to do and someone to talk to):
    your home, Mimasu Mart (convenience store), Blue Hour Bar, Awa Coin Laundry, Kumo Ramen,
    Pixel Den (arcade), Niji Karaoke, Tsuru-no-Yu (bathhouse), Hinode Clinic, the police box.
  Outside: Hoshikawa Station and the crossing at the north end, the bus stop, the side alley
    behind Nami Sushi, Tsukimi Shrine up its steps and Hidamari Park at the south end,
    the roof of Kaze Mansion (a door round its corner), and an oden stall that is only there
    after dark.

What you need
  - In Violentmonkey: NovelAI Illustration Renderer, NovelAI Living Map (1.8.1 or newer) and
    "NovelAI Living Map - Godot bridge" (1.5.0 or newer).
  - Your story open in NovelAI (browser), with the Story Illustrator script's panel open.
  - This program running on the same computer.

How to use it
  1. Start LivingMap3D.exe (Windows may say "Windows protected your PC" because the program is
     not signed: More info > Run anyway).
  2. Open your story in NovelAI. The two find each other by themselves (the hint at the top of
     this window goes away).
  3. Walk: W A S D, Shift runs, drag to look, wheel zooms, click to walk there.
  4. E next to a person talks to them; E at a door takes you inside; E at a thing (a counter,
     a bench, the shrine, the swings...) does it. Each is sent to your story as a turn, with
     who or what it is and where you are, so the AI writes the scene. Leaving a room is silent. The answer appears in the Story
     panel on the right (Tab shows or hides it).
  5. T (or a click in the line at the bottom of the panel) lets you write anything:
     Enter or "Do" sends it as an action, "Say" as something you say.

  N changes the hour and the weather. F11 is full screen. Esc leaves the text line, and
  otherwise opens the menu.

Your own people (VRM models)
  The people of the street are small plain figures until you give the game models for them.
  Make them in VRoid Studio (free) and export each as VRM, named like the person:
    "Riku Okabe.vrm", "Marcus Vance.vrm", "Seiji Mizuno.vrm", "Daigo Hara.vrm" ...
  For yourself: a file named like your story's protagonist, or "Hero.vrm".
  Press M in the game and choose the folder that holds them (it is remembered), or put them in a
  folder named "models" next to LivingMap3D.exe. They are read one by one, nearest people first
  (about a second each; the game stutters while it reads). Anyone without a file stays a small figure.

The town of the browser's map instead (the older way)
  Start the program with:  LivingMap3D.exe -- --map-town
  Then it shows the town of the Living Map, as before.

If the picture is black, broken or slow
  Start "LivingMap3D (compatible graphics).bat" instead: the same program with simpler graphics.

Privacy
  The program listens on this computer only (127.0.0.1, port 47811) and sends nothing anywhere.

WORK WHERE YOU LIKE (0.43.0)
  - No fixed job any more. Every morning but Sunday, four places have a shift: choose one that day (E at its counter).
    A yellow circle lies at each of the four doors; the words over it say what a morning there teaches you:
      Blue Hour Bar - charm          Kumo Ramen - courage
      Awa Coin Laundry - empathy     Mimasu Mart - a little of everything
  - When the shift is over a card shows what has grown: most when everybody was served, less with half of them, and
    nothing if you walk out. Courage opens moves in a fight; K, your own page, shows all three.
  - One shift a day. A morning without work costs nothing but the pay, and the story is not told of it.
  - A game from before keeps its days, its money and all you were known for.

GOING IN (0.42.1)
  - Going into a place, home too, is no longer told to the story: it used to make up what you had come for. The
    story hears of it with the first thing you do in there - talk to someone, order something, or a
    line of your own (T).

CONNECTED ALL THE TIME (0.42.1)
  - "Not connected" no longer comes up while your story is open. With this window in front of the browser, the
    browser slowed the page down until it seemed gone. The Godot bridge script (1.6) keeps it awake; it updates
    itself in Violentmonkey (or: Violentmonkey > Check for updates), then reload the NovelAI page once.
  - What is said at the top of the picture is as small as its words, and no longer lies under the day and the purse.

MORE THAN ONE (0.42.0)
  - After the first fights you have won, two or three of them may stand up there. One strikes at a time, the others
    walk round you. An arrow at the edge of the picture shows a blow from where you cannot see it.
  - Two new kinds. The quick one steps out of your punches and comes back at once. The giant is not stopped by
    punches: kick him. He lowers his head and runs at you - step aside, and he runs into a wall, to the edge, or
    into his own friends.
  - Before it begins they look at you. E: speak to them. Whether they let the man go is for the story to say. If you
    strike, come too near or do nothing for a while, it begins. Coming at a run, you begin it.
  - You need not beat them. E beside the man they have cornered: he runs with you. Every such roof has a hatch now
    (yellow edges): E opens it, and the two of you are down in the street. They try to get him back on the way.
  - What the street says of your courage (K, your own page) brings moves, one with each step:
      1  a flying kick: jump (Shift + Space) and click in the air
      2  a spinning kick at everyone around you: turn a white blow aside and click at once
      3  sliding into someone (Shift, then C) takes his feet away
      4  run at a wall, Space, click in the air: a kick off the wall that throws all who stand near him
    The dummy on your roof shows each new one the next time you come by.
  - The blow that ends a fight goes slowly for a moment.
  - Who got away may stand on another roof some other night, and the story is told that you have met.
  - For the story to answer when you speak to them: import Living World 1.14 anew in NovelAI. Without it, luck and what
    people say of you decide.

SOUND (0.41.0)
  Recordings instead of arithmetic, nearly everywhere.
  - Her steps sound like what she walks on: road, pavement, flat roof, roof tiles, metal, wood, tiles, carpet,
    sand; on wet ground there is water in them. Others are heard when they walk near her.
  - A fight: the air, the blow, his voice, from where it happens. The last blow has a sound of its own, and the
    world is dull for a moment. The street gives way meanwhile, so that the two warnings stand out.
  - Each room has its own bed, its echo, and things that sound from where they are: fridges, washers, the broth,
    arcade games, singing next door, water, a clock. Doors, the till, the machines, dishes and seats sound too.
  - The street: crickets, neon, wind on the roofs, rain (another one from inside), thunder, a train far off.
  - Esc, "Sound": how loud each kind is; her voice (none, or one of four); and a list of every sound, to hear and
    to say "Not good" to. What is marked is not played any more, and noted in sounds/marcas.txt.
  - While the story is being written the surroundings are a little quieter.
  - Your own music: sounds/music_bar.mp3 plays in Blue Hour Bar, sounds/music_laundry.mp3 in the laundry,
    sounds/guitar.mp3 is what Noel plays. Her voice: voice_attack, voice_hurt, voice_jump, voice_land, voice_dash.
  Thanks to those who gave their sounds to everybody (CC0): Kenney (kenney.nl); on opengameart.org Fantozzi,
  [kdd], Thimras, Independent.nu, qubodup, rubberduck, Cici Fyre, AuraVoice and thebardofblasphemy.

LESS IN THE STORY (0.40.2)
  Climbing onto a roof and falling off something are no longer told to the story. What happens up there with
  someone (getting to him, a fight) still is.
  One thing at a time: while the story is being written, and for 5 seconds after, E, F, T and "Let the story go
  on" send nothing. A line you have typed stays where it is. Right after you have served a customer, one E too
  many does not start a talk with him either. What the game itself has to tell (the end of a shift) waits its turn.

WHO CALLS FOR HELP (0.40.2)
  It is always someone of the town now, not a stranger the game makes up: a man of a shop, a neighbour, the
  musician of the park. He is not at his usual place while he calls, nobody calls twice within a few nights,
  and what happened up there counts between the two of you like any other meeting. The story is told whether
  she knows him already. The strangers a story has from before stay in it; no new ones come.

MENU, SAVED GAMES, NEW GAME (0.40.1)
  The window opens with a title: Continue, Load game, New game, Quit. While playing, Esc opens the menu and
  the game stands still; Esc again goes back.
  A saved game holds the days, the money, the job, the people and what they feel, the roofs, and where she
  stands. You can keep as many as you like. Besides, the game saves by itself every morning (the last three
  are kept) and before a game is loaded or begun anew (the last three, too).
  Not in the middle of a fight, a jump, a run or an evening out for two.
  THE TEXT IN NOVELAI IS NOT PART OF IT. Loading a game does not take the story back: undo it there, or make
  a copy of the story when you save. What the Lorebook says of her and the people is put right by itself.
  Each story in NovelAI now has its own days and money, also when the heroine has the same name. A new story
  begins on day 1 by itself; the saved games of a story are loaded with that story open.

FIGHTS ON THE ROOFS (0.40.0)
  - Now and then the man who calls at night is not alone up there: another one threatens him. Then you have to deal with
    that one first. Fists and feet only, and nobody ever falls off a roof because of it.
  - Left click punches, three in a row; hold it for a strong kick, which breaks a guard. The right button guards: press
    it just as a blow lands and you turn it aside. Space with W A S D dodges, Shift + Space jumps. These hold only while
    he is near you; everywhere else the mouse and Space do what they always did. Dragging still turns the camera.
  - A white flash at his fist: guard, or turn it aside. A red one at his foot: only dodging helps.
  - There is a wooden platform on the roof of your own house now, with a dummy to practise on. The first time it shows
    you the buttons, one after another; walk away and it stops.
  - You may lose. Then you wake up on the roof, he is gone and so is some of your money, and the night goes on. You may
    also go away again.
  - The story hears of it afterwards, once: who the two were and what comes of it is for the story to say.

THE STORY GOES ON, AND IS SHOWN (0.39.1)
  - NovelAI lets a script write on three times only until one of that script's own buttons is used. After a few things done
    in this window the story therefore stood still, and no picture was made. Now it goes on after everything you do.
  - New text is found by its words, not by the length of the page: with a long story it no longer goes missing here.
  - One thing at a time: what you do next waits until the last has been written. If NovelAI does not write on, the window
    says so and has a button to let it go on. The narration keeps to one person ("you" or "she").
  - For this: import Living World 1.13 anew in NovelAI, and let Violentmonkey update the Godot bridge to 1.5.0.

WHAT YOU ARE KNOWN FOR, WHAT FRIENDS DO (0.39.0)
  - People on the street begin to say something of you: how you are in company, how much nerve you have, how you treat
    others. It grows by what you do - evenings out, roofs and rescues, good talks and work well done - a little every
    day, and is never lost. K shows it on your own page, the first in the book.
  - It opens nothing and shuts nothing. The story knows it, and people may act on it.
  - The eight with a story of their own do something for you once you are close friends, each in his own way: a drink on
    the house, a ride through the night, a song when you pass. You find out by being there; after that his page in K
    says what it is. None of it is needed, and most of it comes once a day at most. It rests while he is busy, or when
    something has come between you.
  - Hugo's taxi stands near Blue Hour Bar.
  - On a date, a place for two waits for him if you have run ahead.
  - For the entry about you in the Lorebook, import LIVING WORLD 1.12 anew. With 1.11 everything else works.

DATES, GIFTS, BEING TOGETHER (0.38.0)
  - F next to someone you know well opens a small menu: talk, invite him out, give him something. Whether he comes
    along is his to say: the AI answers for him, from your story.
  - He may ask you, too: he comes up to you in the street, or leaves a note at your door.
  - On a date he walks with you, and two or three places of the town can be done together (E): ramen, karaoke, the
    arcade, the oden stall, the shrine, the swings, the view from Kaze Mansion and more. Each is a scene of the story.
    F says goodbye. One date a day, in the afternoon or at night.
  - At night someone may still call for help. If you go, he waits for a while.
  - If you agree to meet and do not come, he remembers it. You can make it up to him.
  - Gifts: Mimasu Mart (F at the shelves or the fridges) and the crane game at Pixel Den. Find out what he likes.
  - When he is in love you can tell him how you feel; he may be the first to say it. Being together stands in K and in
    the story's Lorebook. You can end it at any time.
  - The line at the bottom shows only the keys you need most; H shows all of them.
  - If you tell him no, he does not ask again for some days; and what you said no to for good he does not bring up again.
  - The scripts are those of 0.37 (Living World 1.11, Godot bridge 1.4). Without them all of this still works; then the
    game itself says yes or no for him, without a reason.

RELATIONS (0.37.0)
  - The people of the street come to feel something about you, and the story decides what: when a talk is over, the AI
    reads the scene once and says whether he trusts you more or less, and whether there is more to it. What you do
    counts too: serving him at work, coming to him at night on a roof.
  - When enough has gathered, a small thought hangs over him: the next talk with him is a turning point. It can bring
    you closer, or go wrong; then try again another day. Nothing is lost by time passing, only by what happens.
  - Eight of the people have something they keep to themselves and tell you bit by bit. It is written for your story
    and kept in its Lorebook (category "Bonds"): "<Name> - secret" is switched off, so that the AI does not tell it
    too soon. You can change it there (and spoil it for yourself by reading it).
  - K opens your book of people: what you are to each other in words, what you learned about them, what they have told
    you. Wheel, click or W / S.
  - All of this belongs to the story, not to the heroine's name, and goes on in a new chapter. Whom you knew before
    moves into the first story you open with her.
  - NEEDED: import the script LIVING WORLD 1.11 anew in NovelAI, and allow it to edit the Lorebook when it asks. The
    Godot bridge script (1.4.0) updates itself in Violentmonkey. Without them the game works as before and only what
    you do counts.

WORK IS MADE OF ORDERS, NEW ROOMS (0.36.0)
  - In the morning five or six customers come in one after another, each with a request of his own; two or three
    may be there at once. "!" over a head: speak to him (E) and take his order. The cards at the top left show who
    wants what and the next step; each customer has a colour, on his card, his mark, the arrows and his things.
  - Awa Coin Laundry: take his basket, put it into a free washer, then a free dryer, fold it at the table and give it
    back to the man it belongs to. Some want only the dryer, or no folding; a stain needs the stain remover first.
  - Mimasu Mart: fetch what he asks for, ring it up, hand over the bag. Kumo Ramen: take the order, tell Goro, bring
    the bowl, clear it. Blue Hour Bar: show him to a table, take the order, drink and plate, clear.
  - While a machine runs or a dish is made, E on a waiting customer talks with him: a turn of the story, as ever.
  - Patience and the clock stand still while the story is being written or you are typing.
  - Nobody waits for ever: a man who has waited too long leaves, and the story hears of it.
  - Leaving by the door ends the shift: it asks for a second E.
  - The coin laundry is more than twice as big and all new; so are Niji Karaoke (room 6 is open to walk into) and the
    reception of Tsuru-no-Yu; Blue Hour Bar has a neon sign.

A CIRCLE FOR WORK, PEOPLE WHO WALK ABOUT (0.35.0)
  - A yellow circle on the ground shows where a shift starts: in the morning before the doors of the four places that
    have work, and inside at the counter (E there). When the shift is done they are gone until the next working day.
  - The people of the town no longer stand still: every few seconds one takes a walk to somewhere near his place,
    up to 3 m in the street and 1.7 m in a room. They go round things, stay off the road and stop when you come near.

ASSET PACKS (0.6.0)
If you own asset packs, the game can use their models (washing machines, fridge, bed, bins, trees...).
Put the file "animpic.pck" next to LivingMap3D.exe, or in your models folder (key M picks it).
PEOPLE: they are simple faceless low-poly figures now. Key V switches to the .vrm models of your folder and back.
Without that file the game draws everything itself, as before. The pack is not part of the game or of this
repository: it is built from packs you bought, and stays on your computer.

THE PICTURE OF THE SCENE (0.7.0, bridge script 1.2.0)
The picture the Story Illustrator draws on the NovelAI page is shown here too: on top of the story (Tab), or
small in the corner while the story is closed. Click it (or key P) for the big view; P again hides it.
Nothing changes in what is drawn or when: the picture is made by the browser, as always, and copied here.

THE LOREBOOK OF THE STREET (0.8.0)
All the people of the street are men now (Rin is Riku Okabe, Mariko is Marcus Vance, and so on).
The game only knows who they are and where they work. Their Personality and Look are written into the story's
Lorebook by the NovelAI script "Lantern Street Builder": you give the premise there, the AI writes the people.

MOVING (0.9.0)
Shift: run. Space: dash - a short burst the way you are going (about 5 m, once a second).
C: sneak on and off (crouched and slow; holding Ctrl does the same while it is held). Sneaking changes nothing else yet.

YOUR OWN 3D MODEL (0.10.0)
Put a file named Hero.glb or Protagonist.glb (or with your character's name; .vrm works too) in the models
folder (key M). It is used for you at once; the people of the street stay simple figures.
Key V goes round: only your model - everyone's models - simple figures for all.
A .glb with a humanoid skeleton (Mixamo names, as Meshy exports them) walks, runs, sneaks and dashes. If the file
brings its own animations named like idle / walk / run / sneak or crouch / dash, roll or dodge, those are used.
A .glb without a skeleton is shown too, but it cannot move its limbs.

ANIMATIONS OF YOUR FILE (0.10.1)
Of several animations of a kind in your file the plainest is used (forward and on the spot; for standing still,
the one that turns about least).

JUMPING (0.11.0)
Space: jump (about 1.3 m; hold it for the full height, tap it for a hop). You can steer in the air and land on
what is under you - benches, crates, low walls. Q: dash (it was Space before).
A model file that brings an animation named like jump (or fall) is shown with it in the air; otherwise the game
poses the limbs itself.

PACE AND CURVES (0.12.0)
You run by default (5 m/s); Shift sprints (8 m/s); Alt switches to walking pace (1.5 m/s) and back; sneaking is 1.5 m/s.
The animations of your model file are measured when it is read and played at the pace you move, so the feet do
not slide (add one named "sprint" and it is used for sprinting).
A curve is run as a curve: the way you go turns at a limited rate, the body faces it and leans in; turning right
round, you brake and swing about first.

THE TOWN'S MODELS FIRST, PICTURES INDOORS (0.28.0)
  - With an "npc" folder in the models folder everyone of the town wears a model from it, also those who have a
    .vrm file of their own name. A .glb with a person's name still goes before both. Your own model is untouched.
  - Over something low you only vault where there is room behind it; with a wall right behind you get up onto it.
  - A drawn menu at Kumo Ramen, paintings at the Blue Hour Bar, a rainbow sign inside Niji Karaoke; the tree at
    Midori Records no longer stands in front of its door.

A DRAWN TOWN (0.27.0)
  - Walls, roofs, floors and ground are drawn too: flat colours in a few tones and thin lines, no photographs.
  - The road lies a step (16 cm) lower than the pavement, with a kerb of light stones along it. Everything on the
    pavement is where it was: only a jump that starts in the road starts that much lower.
  - Every place has a sign of its own: a drawing of what it is, a shape and a lettering to go with it.
  - Lettering: Mochiy Pop One, Potta One, Reggae One, Dela Gothic One, Yusei Magic, Bangers, Lilita One and
    Press Start 2P, all under the SIL Open Font License 1.1.

DRAWN OBJECTS (0.26.0)
  - The objects of the street and of the ten rooms are the game's own models now, in a drawn style: flat colours,
    two tones of light, a dark line round them. They come with the game; nothing to download.
  - The Meshy objects in "meshy/props" of your models folder are no longer used. The people's models still are.
  - Steps, crates and air conditioners keep the sizes they had: every jump is as before.

MODELS FOR THE PEOPLE OF THE TOWN (0.25.0)
  - A folder "npc" in your models folder gives the people of the town models: every .glb in it is one (with its
    own standing and walking animation). Who has no file of their own name gets one of these – by who he is where
    the files have these names: cook (the cooks), police (the officer), shrine (the keeper of the shrine), suit,
    khaki, notie, casual, floral. Customers and the men on the roofs get one of the last five, always the same one
    for the same man. Someone hurt sits, someone frozen with fear crouches; they do not wave.
  - The first time the game finds that folder it switches everyone's models on (V changes it, as before).

PEOPLE YOU KNOW (0.24.0)
  - The game keeps what has passed between her and everyone she deals with – as far as it saw it: how often they
    talked, that she climbed up to him one night, that she serves him at work, that he called and she did not come.
    The latest of it is handed to the story whenever the two meet again. K shows the list.
  - The men she got to at night are about in the street on the following afternoons (three at a time, out of the
    latest six) and can be talked to; they also come in as customers. So do a few people of the street and
    customers of before.
  - About one call in four at night comes from someone of the street she knows (Tomas Abe, Jun Park, Kazu Ibe,
    Noel Ibarra, Marcus Vance): he is not at his usual place meanwhile, and the story is told she knows him.
    Someone she did not go to is not seen by day again.
  - The story now gets much more of what the game tells it: up to 900 characters about a turn, and 260 of the
    turn itself (it was 200 and 160, which cut off the day, the weather and most of what a rescue is about).
    This needs the Living World script 1.10.1 in NovelAI (import it anew) and Living Map 1.8.2 (updates itself).

WORK AND MONEY (0.23.0)
  - Four places have work in the morning: Mimasu Mart, Kumo Ramen, Awa Coin Laundry and Blue Hour Bar (which serves
    lunch). E at the counter starts the shift: the orders of five or six customers (see 0.36.0 above).
    When the last one is gone the shift is over, the morning with it, and the whole of it goes to the story as one turn.
  - Pay: 7,500 yen for a whole shift (6,000 and 1,500 for doing everything); otherwise you get
    a share of 6,000 for each customer served; quick service brings a small tip. A shift that is on when the morning's time is up is given four more minutes.
  - Money is in the corner, after the weather. You start with 12,000 yen. The rent, 18,000, goes off every Sunday
    morning; what is missing is owed, and the story hears of it.
  - Things cost a little now, written after what E does: ramen 900, a drink at the bar 700, karaoke 1,200, the
    bath 500, the laundry 400, the oden stall 600, drinks 150 to 300, arcade 100 and 200, a fortune 100, the
    shrine 10. Without the money nothing happens and no turn is sent.

DAY AND NIGHT (0.22.0)
  - The game has its own clock now. Top left: the day, the weekday, the part of the day, the weather.
    The story no longer sets the hour; it is told the day, its part and the weather with every turn.
  - A day has three parts. The morning (about 6 minutes; for work, which comes with the next version), the
    afternoon (about 8 minutes, yours; towards its end the light goes) and the night. The sky moves by itself
    inside a part.
  - G while sitting anywhere (or at home) lets the time pass: morning to afternoon, afternoon to night.
    Your bed does the same by day.
  - People call for help at night only: one to three a night, the first about a minute after dark, the next
    one to three minutes after the last one is over. After the last, the game says the street has gone quiet.
  - E at your bed at night: you sleep, the next day begins, and the story gets one turn that tells of the night
    (how many called, how many you went to). Someone still calling when you lie down is left unanswered.
    Without bed the morning comes anyway after about 14 minutes of night, and the story hears that she stayed up.
  - A week has seven days; Sunday is the day off. The weather is drawn anew every morning; N changes it by hand.
  - During a run against the clock the day waits. The days are kept for each protagonist.

YOUR OWN MODELS OF STREET THINGS (0.21.1)
  - If your models folder has a folder meshy\props, the game uses the models in it: vending.glb for every drinks
    machine, aircon.glb for the air conditioners on the walls (also the ones you climb: what you stand on is
    the same size as before), bicycle.glb parked along the houses in seven places, bins.glb in three.
    Without those files everything is drawn as before. Bicycles and bins are not solid.

A STREET WITH MORE IN IT (0.21.0)
  - Open shops have a short curtain over the door; many have a lit board on the pavement and a banner on a pole.
  - Lanterns hang on wires across the street in four places; the road has its covers and the kerbs their drains.
  - A little more colour and contrast in the picture.
  - None of it is solid, and the corners with a fire escape stay free.

THINGS THAT WENT THROUGH EACH OTHER, AND A BIGGER BAR (0.20.1)
  - The four houses with a fire escape up their front (Kumo Ramen, Hoshi Tailor, Taka Grill, Nami Sushi) keep
    that corner free: the awning and the sign are shorter and stand beside it, the sign down the corner hangs on
    the other corner, and no balcony, air conditioner, drainpipe, drinks machine or plant is in its way.
  - Momo Bakery has no awning behind its scaffold, and the scaffold stands clear of the sign on the wall.
  - Street lamps and the poles of the overhead wires stand at the kerb, no longer through the awnings.
  - Blue Hour Bar is a bigger room (15 × 11 m): the long counter with seven stools, eleven tables with chairs
    (for two along the walls, for four in the middle, two beside the counter, the corner table).

RUNS AGAINST THE CLOCK (0.20.0)
  - Three flags stand in the street, each the start of a run: Street Dash (easy: the crate, the low wall of your
    house, the rail, the alley, under the duct), Scaffold and Ridge (medium: up the scaffold, over the bakery and
    your own roof, down in front of your door) and Three Roofs (hard: up the front of Hoshi Tailor, up the wall
    to the roof of Sora Cafe, round it, down again – C before landing – and up onto the laundry).
  - E at a flag puts you on the line. The clock starts with your first step. Yellow rings show the way, one at a
    time (the one after it faintly); when the next ring is not in the picture an arrow at its edge points to it.
    The last ring is the end.
  - Leaving the way costs nothing but time. Z puts you back on the line with the clock at nothing, X gives up.
  - Your best time for each run is kept (on the flag, too), and at every ring you see how far ahead of that run
    or behind it you are. No medals.
  - None of it is told to the story – not the roofs, not a bad fall – and nobody calls for help during a run.

PEOPLE WHO NEED HELP (0.19.0)
  - While a story is listening, now and then someone up on the roofs needs help: one at a time, the first about
    two minutes after the story is connected, the next three to five minutes after the last one is over.
  - You hear a whistle from where he is, he has a yellow ring and a "!" over him, and a yellow mark shows the
    way: a ring over him while he is in the picture, an arrow at its edge (with the distance) when he is not.
  - Four kinds of trouble, drawn by the game: stuck on a roof (he waves), hurt (he sits there), frozen with fear
    at the edge of a roof or on the scaffold (he cowers), or something of his is up on a roof (a cat, a backpack,
    a cap, a kite): then he stands in the street, and near him the mark moves to the thing – E picks it up, and
    you bring it down to him.
  - Getting to him and pressing E is the rescue: one turn goes to the story, with his name, what he looks like,
    what is wrong and where. Who he is, why he is up there and how it ends is for the story to say.
    After that he stays for a talk and is gone once you have walked away.
  - If you do not go, he is gone after five minutes, and the story is told that someone called and nobody came.
  - Every one of them is a man with a name of his own that nobody in the town, in the record of this story or in
    the story's text has (the page is asked for that: bridge script 1.3.0, it updates itself).
    The first two of a story are on low roofs, the higher roofs come later. Never on the roof you are on.
  - R switches the calls off and on (kept for next time). The record of who called is kept for each
    protagonist; there is no score.

WALLS, AND MOMENTUM (0.18.0)
  - Momentum: a dash no longer ends dead. What is left of it (11 m/s) runs out over about half a second on the
    ground – and not at all in the air: jump out of a dash and you keep that speed until you land (about 11 m
    in one go). In the air nothing stops you any more but a little drag. A dash can be made once a second.
  - Along a wall: at a sprint (or with momentum), jump beside a wall and hold Space – she runs along it for up
    to a second (6 to 8 m), rising a little and then sinking, and pushes off at the end or when you let go.
    Only the walls of houses count. At an ordinary run a jump by a wall is just a jump.
  - Up a wall: running straight at a wall with nothing in reach of a jump, Space takes a step up it: 2.5 m high
    instead of 1.3, so an edge up to about 3.9 m can be caught.
  - Hanging from an edge, Space jumps off backwards, away from the wall.

SLIDING, AND ALONG AN EDGE (0.17.0)
  - C at a run or a sprint: a slide, low along the ground for about 3.5 m, under what you cannot get over. It ends
    in a crouch (C again stands you up – where there is room over your head). Standing or walking, C is still
    sneaking. Two ducts are there to try it on: across the alley by Nami Sushi, and across the roof of Mimasu Mart.
  - You are as tall as what you do: 1.7 m standing, 1.15 m crouching, 0.9 m sliding.
  - Hanging from an edge: A and D move you along it, hand over hand, as far as it goes.
  - Out of doors the camera is now stopped only by houses, not by every rail, grating and duct.
Models: animations named Slide, Ledge_Shimmy_L and Ledge_Shimmy_R are used for these.

THE WHOLE TOWN CAN BE CLIMBED (0.16.0)
  - Up from the street: every house of two floors has thin steel gratings up its front, near its north corner,
    zigzag, the first 2.45 m up (Kumo Ramen, Hoshi Tailor, Taka Grill, Nami Sushi; Momo Bakery has its scaffold).
  - From roof to roof: where a house stands next to a higher one, air conditioners on the higher wall lead up.
    Lower neighbours you simply drop onto. Only the alleys (by Tanuki Books, by Nami Sushi) break the rows.
  - Roofs that slope (your house, Blue Hour Bar, the bathhouse …) can be stood and walked on.
  - Steps that are close above each other are taken in one go: jump, and she pulls herself up without hanging first.
(Standing on a roof for the first time was told to the story once; since 0.40.2 it is not.)
What you write from up there is sent as written "up on the roof of …".

CLIMBING BY THE ANIMATION'S OWN RISE (0.15.3)
Pulling up over an edge now follows the model's own climbing animation: the game lifts the figure the way the
animation itself rises (not at an even pace), takes 0.6 to 1.35 s by the height, and for a low edge begins partway
through the animation. (Models: an animation named Ledge_Climb, Climb_Up or Mantle that ends standing.)

A FALL THAT FLOWS (0.15.2)
A long fall is no longer a held jump that ends flat on the ground at once: after about 4 m of falling she tips
forward and falls with arms and legs spread; a bad landing lies where that leaves off; and she gets up over one knee
instead of snapping upright. (Models: the animations named Skydive and Kneel_on_One_Knee_and_Stand, or any named
like "get_up" / "stand_up".)

FALLS, AND THE ANIMATIONS OF THE EDGE (0.15.1)
Fixed: a model's own animations for hanging, climbing and going over did not show (a held animation was never
blended in), nor did the crouch of sneaking on the spot.
Falling now counts from how high you come down:
  - up to 3 m: nothing;
  - 3 to 7 m: a heavy landing – she stops for a moment. C in the air: she rolls out of it and keeps going;
  - more than 7 m: a bad fall – she lies there a moment and gets up slowly, and until 0.40.1 it was told to the story (what it
    means is for the story to say). C in the air: only a heavy landing, and nothing is told.
A model file with animations named Tumble (the roll) and Skydive (lying face down) is shown with them.

PARKOUR, FIRST PART (0.15.0)
Out of doors the town can be climbed. Space does what fits what is in front of you:
  - something low (up to about 1.1 m): running, you go over it with a hand on it if it is thin (a rail, a low
    wall), or get up onto it; at a sprint (Shift) you go over thin things without pressing anything;
  - an edge higher up (to about 2.7 m): jump, and in the air the hands catch it by themselves. Hanging:
    W climbs up, C or S lets go.
Any solid edge can be caught, not only marked ones. Ways up carry a strip of yellow tape.
For now the first stretch is built: the houses round your own. A scaffold stands in front of Momo Bakery (four
floors of planks, each reached from the one below), from its top you get onto the bakery's roof, from there onto
the roof of your own house (you can walk its slopes), and from its ridge two air conditioners lead up the wall
of Pixel Den to its roof. In front: the low wall of your house, a rail by the road and crates to go over.
Up on things the camera stands back a little. In rooms nothing changes (furniture is furniture).
A model file with animations named Ledge_Hang, Ledge_Climb and Vault is shown with them; otherwise the game moves
the arms and legs itself.
Still to come: the rest of the town, sliding, rolling out of a fall, moving sideways along an edge, wall runs.

SITTING DOWN (0.14.0)
Next to a chair, a stool or a park bench the game offers "E · Sit down": you sit on it, facing the way the seat
faces (a stool at a counter: the counter). E again, walking or jumping gets you up. It is only a pose: nothing is
sent to the story. Where the place itself offers sitting ("E · Sit at the counter"), E does that as before and
seats you on the nearest seat as well; standing right at a seat, the plain "Sit down" comes first.
A model file with an animation whose name begins with "sit" (Sit, Sitting_Idle) is shown with it; otherwise the game
bends the legs itself (thighs on the seat, lower legs down, hands forward).

THE MODEL'S OWN JUMP AND SPRINT (0.13.3)
A jump animation of the model file usually begins with bending the knees and ends with getting up again. The game
now reads from it where the feet leave the ground and where they come down, starts it there the moment you press
Space, fits its time in the air to the game's jump, and holds the pose just before the landing in a longer fall.
An animation named like "sprint" is used from 6.5 m/s on (Shift), whatever pace it was made for; an animation that
runs away from the spot is measured by how far it gets.
Animations with other names (Ledge_Grab, Vault, Slide …) are simply carried along: nothing in the game uses them yet.

YOUR OWN SOUNDS
Keys: - and = quieter / louder, 0 sound off / on; the rest is in the menu (Esc, "Sound").
Make a folder "sounds" next to LivingMap3D.exe or inside your models folder and put .wav, .ogg or .mp3 files there,
named like the built-in ones, with a number if there are several. All your files of a name replace all built-in ones
of it. The names are in SOUND (0.41.0): step_asphalt1, step_pave, step_roof, step_kawara, step_metal, step_wood,
step_tile, step_soft, step_earth, splash, jump, land, land_hard, dash, hit_punch, hit_kick, hit_ko, warn_white,
warn_red, amb_city_day, amb_city_night, amb_rain, amb_wind, room_people, src_fridge ... (all: godot/sound_map.gd).
Files called step1, step2 ... from before 0.41 are not used any more: a step belongs to a floor now.
HER VOICE of your own: voice_jump, voice_land, voice_hard, voice_dash, voice_attack, voice_hurt.
