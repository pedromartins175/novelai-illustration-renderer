"""The inside of Blue Hour Bar, seen from above: writes ../data/bar.*. (Its wall is at the back, the door at the near side.)"""
import json, os, random
from PIL import Image
from pencil import Scene, C
W, H = 480, 270
X0, X1, WALL, FLOOR, END = 66, 414, 26, 104, 238        # left and right wall, the top of the back wall, where the floor begins, where it ends

def thing(w, h): return Scene(w, h, True)
def stool():
    t = thing(15, 17); t.r(6, 5, 3, 10, "1c1826"); t.r(7, 5, 1, 9, "c8ccd4"); t.r(3, 14, 9, 3, "1c1826"); t.r(4, 14, 7, 1, "8a90a0"); t.r(1, 0, 13, 7, "1c1826"); t.r(2, 1, 11, 4, "b8343c"); t.r(3, 1, 8, 1, "e8646a"); t.r(2, 5, 11, 1, "7a2028"); return t, [[2, 13, 5, 0, 10, "wood"]]
def table(lamp=True):
    t = thing(46, 40); t.r(20, 26, 6, 10, "1c1826"); t.r(21, 26, 2, 9, "7a4a2c"); t.r(13, 35, 20, 4, "1c1826"); t.r(14, 35, 18, 2, "5a3622")
    t.d.ellipse((0, 8, 45, 29), fill=C("1c1826") + (255,)); t.d.ellipse((1, 11, 44, 28), fill=C("5a3622") + (255,)); t.d.ellipse((1, 9, 44, 25), fill=C("8a5434") + (255,)); t.d.ellipse((4, 11, 38, 21), fill=C("9c6440") + (255,))
    if lamp: t.r(19, 12, 9, 3, "1c1826"); t.r(20, 3, 7, 10, "ffb45a", True); t.r(21, 2, 5, 1, "ffe0a0", True); t.r(22, 5, 3, 6, "fff2c8", True); t.light(23, 16, 60, "ffb45a", .9, .7)
    t.r(33, 13, 4, 6, "e8f4ff"); t.r(34, 15, 2, 3, "d89a3a"); t.r(9, 15, 7, 3, "e9e2d2"); return t, [[3, 43, 16, 0, 16, "wood"]]
def chair(back):
    t = thing(16, 24)
    if back: t.r(1, 0, 14, 13, "1c1826"); t.r(2, 1, 12, 11, "33509c"); t.r(2, 1, 12, 2, "5a7ccc"); t.r(1, 12, 14, 7, "1c1826"); t.r(2, 13, 12, 5, "27408a"); t.r(2, 18, 3, 6, "1c1826"); t.r(11, 18, 3, 6, "1c1826")
    else: t.r(1, 6, 14, 5, "1c1826"); t.r(2, 7, 12, 4, "33509c"); t.r(0, 9, 16, 11, "1c1826"); t.r(1, 10, 14, 8, "27408a"); t.r(1, 10, 14, 2, "5a7ccc"); t.r(2, 19, 3, 5, "1c1826"); t.r(11, 19, 3, 5, "1c1826")
    return t, [[1, 15, 7, 0, 10, "wood"]]
def jukebox():
    t = thing(34, 52); t.d.ellipse((0, 0, 33, 33), fill=C("1c1826") + (255,)); t.r(0, 16, 34, 36, "1c1826"); t.d.ellipse((1, 1, 32, 32), fill=C("a83a2a") + (255,)); t.r(1, 17, 32, 33, "a83a2a"); t.r(1, 17, 3, 33, "d8604a"); t.r(30, 17, 3, 33, "7a2420")
    for i, c in enumerate(("ffd45a", "ff8a4a", "ff5a9a", "8a6aff")): t.d.arc((4 + i, 4 + i, 29 - i, 29 - i), 180, 360, fill=C(c) + (255,)); t.g.arc((4 + i, 4 + i, 29 - i, 29 - i), 180, 360, fill=C(c) + (255,)); t.r(4 + i, 17, 1, 26 - i, c, True); t.r(29 - i, 17, 1, 26 - i, c, True)
    t.r(9, 12, 16, 11, "ffe8b0", True); [t.r(10, 14 + j * 3, 14, 1, "a8483a", True) for j in range(3)]; t.r(10, 26, 14, 15, "3a1a1a"); [t.r(11, 27 + j * 3, 12, 1, "d8a04a") for j in range(5)]; t.light(17, 40, 66, "ff9a5a", .85, .6); return t, [[0, 34, 12, 0, 40, "wood"]]
def plant():
    t = thing(24, 38); t.r(6, 25, 12, 13, "1c1826"); t.r(7, 26, 10, 11, "33509c"); t.r(7, 26, 10, 2, "5a7ccc")
    for a, b, w, h, c in ((2, 10, 9, 13, "2f5f3c"), (12, 8, 10, 14, "2f5f3c"), (7, 1, 9, 16, "3f7a46"), (4, 14, 8, 9, "5a9a4e"), (12, 15, 8, 8, "3f7a46"), (9, 4, 3, 9, "74b45c"), (15, 10, 3, 6, "5a9a4e")): t.r(a, b, w, h, c)
    return t, [[6, 18, 7, 0, 20, "wood"]]
def counter():
    w = 232; t = thing(w, 34); t.r(0, 0, w, 34, "1c1826"); t.r(1, 1, w - 2, 14, "8a4f30"); t.r(1, 1, w - 2, 2, "c47c4c"); t.r(1, 13, w - 2, 2, "a86840"); [t.r(x, 5 + x * 7 % 6, 22, 1, "a0603a") for x in range(6, w - 24, 31)]
    t.r(1, 16, w - 2, 17, "4a2a1e"); [t.box(x, 18, 26, 13, "5e3826", "7a4c34", "3a2018", "2c1812") for x in range(4, w - 24, 28)]; t.r(1, 32, w - 2, 1, "c89a4a")
    for x, c in ((24, "d89a3a"), (96, "f0d070"), (168, "c85a4a")): t.r(x, 2, 6, 9, "1c1826"); t.r(x + 1, 3, 4, 7, "d8ecf8"); t.r(x + 1, 6, 4, 4, c); t.r(x + 1, 3, 1, 6, "ffffff")
    t.r(196, 4, 14, 6, "e9e2d2"); t.r(198, 5, 10, 3, "a87848"); [t.r(200 + q * 3, 5, 2, 2, "d8a868") for q in range(3)]; t.r(52, 3, 16, 7, "3a3440"); t.r(53, 4, 14, 5, "4b4a5a"); t.r(130, 2, 3, 10, "e0b040"); t.r(127, 1, 9, 3, "e0b040"); t.r(127, 1, 9, 1, "ffe08a")
    return t, [[0, w, 15, 0, 18, "wood"]]
MAKE = {"stool": stool, "table": table, "chair": lambda: chair(False), "chair2": lambda: chair(True), "jukebox": jukebox, "plant": plant, "counter": counter}

def build():
    from city import light_map, pack, OUT
    s = Scene(W, H); rnd = random.Random(3); s.r(0, 0, W, H, "0e0f20")
    s.r(X0 - 8, WALL - 6, X1 - X0 + 16, H - WALL, "1c1826"); s.r(X0 - 7, WALL - 5, X1 - X0 + 14, END - WALL + 11, "2b3158"); s.r(X0 - 7, WALL - 5, X1 - X0 + 14, 2, "46508a"); s.r(X0 - 7, WALL, 2, END - WALL, "46508a")
    # the floor: long boards
    for j, y in enumerate(range(FLOOR, END, 9)):
        s.r(X0, y, X1 - X0, 9, "6e432c")
        x = X0 - (j * 37) % 70
        while x < X1:
            w = 70; a = max(X0, x); s.r(a, y, min(X1, x + w) - a, 8, rnd.choice(["744830", "6a402a", "7a4c32", "6e432c"])); s.r(a, y, min(X1, x + w) - a, 1, "8a5a3c")
            if X0 < x: s.r(x, y, 1, 8, "4a2c1e")
            for _ in range(3): q = a + rnd.randrange(max(1, min(X1, x + w) - a)); s.r(q, y + rnd.randrange(2, 7), min(9, X1 - q), 1, "5e3826")
            x += w
        s.r(X0, y + 8, X1 - X0, 1, "4a2c1e")
    # the back wall
    s.r(X0, WALL, X1 - X0, FLOOR - WALL, "2f4683"); [s.r(X0, y, X1 - X0, 1, "283c72") for y in range(WALL + 5, 74, 6)]; [s.r(X0 + rnd.randrange(X1 - X0 - 4), WALL + 2 + rnd.randrange(44), 3, 1, "3b569a") for _ in range(60)]
    s.r(X0, 76, X1 - X0, FLOOR - 76, "4a2c1e"); s.r(X0, 76, X1 - X0, 2, "8a5a3c"); [s.box(x, 80, 22, 20, "5e3826", "7a4c34", "3a2018", "2c1812") for x in range(X0 + 3, X1 - 20, 25)]; s.r(X0, 101, X1 - X0, 3, "2c1812"); s.shade(X0, FLOOR, X1 - X0, 5, .7)
    # the shelves behind the counter, lit from behind
    x, w = 138, 172; s.r(x, 32, w, 58, "1c1826"); s.r(x + 1, 33, w - 2, 56, "6a4028"); s.r(x + 1, 33, w - 2, 1, "a86840")
    for j, y in enumerate((36, 54, 72)):
        s.r(x + 4, y, w - 8, 14, "ffb45e", True); s.r(x + 4, y, w - 8, 3, "ffe0a0", True); s.r(x + 4, y + 14, w - 8, 2, "8a5434")
        q = x + 6
        while q < x + w - 12:
            h = rnd.randrange(7, 12); c, d = rnd.choice([("3d7a4e", "245236"), ("8a3a24", "5e2418"), ("33509c", "22366e"), ("c88a2a", "8a5a1a"), ("d8e4ea", "9ab0bc"), ("6a3a78", "45244e"), ("2a2a34", "16161e")])
            if j == 2 and rnd.random() < .45: s.r(q, y + 7, 5, 7, "e8f4ff", True); s.r(q + 1, y + 8, 1, 4, "ffffff", True); q += 7; continue
            s.r(q, y + 14 - h, 5, h, c, True); s.r(q + 4, y + 14 - h, 1, h, d, True); s.r(q + 1, y + 11 - h, 3, 3, d, True); s.r(q + 1, y + 17 - h, 3, 2, "f0e6cc", True); q += rnd.choice([6, 7, 7, 9])
    s.light(224, 74, 130, "ffb060", 1.1, .75)
    # neon, posters, a dart board, the window to the street side by the door is dark
    s.box(80, 34, 48, 26, "191c36", "343a66", "10122a"); s.text("BLUE", 95, 37, "a8d8ff", True); s.text("HOUR", 95, 47, "a8d8ff", True); s.r(84, 56, 40, 1, "ff6aa8", True); s.light(104, 60, 80, "4a86ff", 1.1, .8)
    s.box(322, 34, 26, 34, "e8b04a", "ffd888", "a8742a"); s.r(326, 40, 18, 18, "2a2440"); [s.r(329 + i, 43 + i, 13 - 2 * i, 1, "ffd45a") for i in range(6)]; s.r(335, 48, 1, 6, "ffd45a"); s.r(332, 54, 7, 1, "ffd45a"); s.r(338, 41, 2, 3, "d8402f"); s.r(327, 61, 16, 2, "7a2420"); s.r(329, 64, 12, 1, "7a2420")          # a saxophone
    s.d.ellipse((364, 34, 392, 62), fill=C("1c1826")); s.d.ellipse((366, 36, 390, 60), fill=C("e9e2d2")); s.d.ellipse((369, 39, 387, 57), fill=C("3d7a4e")); s.d.ellipse((372, 42, 384, 54), fill=C("e9e2d2")); s.d.ellipse((376, 46, 380, 50), fill=C("c8382c")); s.r(381, 42, 5, 1, "f2c14a"); s.light(378, 50, 40, "ffd8a0", .7)
    # a carpet, the door mat, the near wall with its opening
    s.r(150, 178, 180, 44, "1c1826"); s.r(151, 179, 178, 42, "7a2c38"); s.r(154, 182, 172, 36, "a8404a"); s.r(158, 186, 164, 28, "7a2c38"); [s.r(162 + i * 12, 198 + (i % 2) * 3, 5, 3, "e0b060") for i in range(14)]
    s.r(X0 - 7, END, X1 - X0 + 14, 16, "1c1826"); s.r(X0 - 6, END + 1, 180, 13, "3a2418"); s.r(X0 - 6, END + 1, 180, 2, "7a4c34"); s.r(272, END + 1, X1 - 272 + 6, 13, "3a2418"); s.r(272, END + 1, X1 - 272 + 6, 2, "7a4c34")
    s.r(240, END - 10, 32, 24, "3a3440"); s.r(242, END - 9, 28, 10, "33509c"); s.r(242, END - 9, 28, 1, "5a7ccc"); [s.r(245 + i * 5, END - 6, 3, 4, "5a7ccc") for i in range(5)]; s.r(242, END + 2, 28, 12, "ffb868", True); s.light(256, END, 40, "ffd8a0", .7, .5)
    for x in (110, 370): s.light(x, 190, 90, "ff9a50", .35, .7)
    for x in (170, 256, 340):                                     # lamps that hang from above: their light alone is seen
        s.light(x, 160, 74, "ffc078", .75, .6)
    boxes = [[X0, 138 + 232, WALL, FLOOR + 1, 0, 60, "wood"], [X0, X1, WALL, FLOOR + 1, 0, 60, "wood"]]; props = []; pics = {k: f() for k, f in MAKE.items()}
    def put(n, x, y):
        t, solid = pics[n]; s.shade(x + 2, y - 1, t.w - 1, 4, .7); props.append([n, x, y, 0])
        for a, b, d, z0, z1, fl in solid: boxes.append([x + a, x + b, y - d, y, z0, max(z1, 40), fl])       # (nothing is climbed on in here)
        for lx, ly, r, c, k, fl in t.lights: s.lights.append((x + lx, y - t.h + ly, r, c, k, fl))
    put("counter", 108, 152); boxes.append([X0, 108, 137, 152, 0, 40, "wood"]); s.r(X0, 121, 42, 30, "3a2018"); s.r(X0, 121, 42, 13, "8a4f30"); s.r(X0, 121, 42, 2, "c47c4c"); s.r(X0, 134, 42, 17, "4a2a1e")
    for x in (124, 160, 196, 232, 268, 306): put("stool", x, 168)
    put("jukebox", 376, 128); put("plant", 350, 112); put("plant", 72, 234)
    put("table", 88, 206); put("chair", 84, 190); put("chair2", 120, 226); put("table", 350, 204); put("chair", 346, 188); put("chair2", 384, 224)
    s.im.save(f"{OUT}/bar.png"); s.glow.save(f"{OUT}/bar_glow.png"); light_map(s.lights, W, H).save(f"{OUT}/bar_light.png"); Image.new("L", (W, H), 0).save(f"{OUT}/bar_roofs.png"); atlas = pack(pics, f"{OUT}/bar_props")
    json.dump({"w": W, "h": H, "front": END, "deep": END - FLOOR, "boxes": boxes, "props": props, "atlas": atlas, "ladders": [], "houses": [], "folk": [], "indoors": True, "bounds": [X0 + 6, X1 - 6, FLOOR + 5, END - 3],
               "marcus": [196, 121], "seat": [313, 163, 169], "way_out": [256, END], "start": [256, END - 6]}, open(f"{OUT}/bar.json", "w"))
    print("bar", len(boxes), "boxes", len(props), "things")
