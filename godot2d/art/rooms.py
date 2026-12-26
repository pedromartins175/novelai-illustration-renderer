"""The insides of the other nine places, seen from above like the bar: writes ../data/<id>.*. (The wall is at the back, the door at the near side.)
Each room gives: what is solid, what stands in it, where E does something (spots), where its people stand (men)."""
import json, random
from PIL import Image
from pencil import Scene, C
from bar import thing, plant
W, H = 480, 270
WALL, FLOOR, END = 26, 104, 238          # the top of the back wall, where the floor begins, where it ends
INK = "1c1826"

class Room:
    def __init__(s, id, x0, x1, door, floor="wood", air=(.56, .49, .60), rim=("2b3158", "46508a"), near=("3a2418", "7a4c34"), mat=("33509c", "5a7ccc"), out="ffb868"):
        s.id, s.x0, s.x1, s.door, s.floor, s.air, s.near, s.mat, s.out = id, x0, x1, door, floor, air, near, mat, out
        s.s = Scene(W, H); s.rnd = random.Random(len(id) * 7 + 1); s.boxes = []; s.props = []; s.pics = {}; s.spots = {}; s.men = {}; s.late = []
        q = s.s; q.r(0, 0, W, H, "0e0f20"); q.r(x0 - 8, WALL - 6, x1 - x0 + 16, H - WALL, INK); q.r(x0 - 7, WALL - 5, x1 - x0 + 14, END - WALL + 11, rim[0]); q.r(x0 - 7, WALL - 5, x1 - x0 + 14, 2, rim[1]); q.r(x0 - 7, WALL, 2, END - WALL, rim[1])
        s.solid(x0, x1, WALL, FLOOR + 1, 60)
    def solid(s, a, b, y0, y1, h=40): s.boxes.append([a, b, y0, y1, 0, h, "wood"])
    # ---- the floor
    def boards(s, cs, hi, lo, w=70, h=9):
        q = s.s
        for j, y in enumerate(range(FLOOR, END, h)):
            hh = min(h, END - y); q.r(s.x0, y, s.x1 - s.x0, hh, cs[0]); x = s.x0 - (j * 37) % w
            while x < s.x1:
                a = max(s.x0, x); b = min(s.x1, x + w); q.r(a, y, b - a, hh - 1, s.rnd.choice(cs)); q.r(a, y, b - a, 1, hi)
                if s.x0 < x: q.r(x, y, 1, hh - 1, lo)
                for _ in range(2): k = a + s.rnd.randrange(max(1, b - a)); q.r(k, y + s.rnd.randrange(2, h - 1), min(9, s.x1 - k), 1, lo)
                x += w
            q.r(s.x0, y + hh - 1, s.x1 - s.x0, 1, lo)
    def tiles(s, a, b, line, hi, k=16, kh=12):
        q = s.s
        for j, y in enumerate(range(FLOOR, END, kh)):
            for i, x in enumerate(range(s.x0, s.x1, k)):
                w, h = min(k, s.x1 - x), min(kh, END - y); q.r(x, y, w, h, line); q.r(x, y, w - 1, h - 1, a if (i + j) % 2 else b); q.r(x, y, w - 1, 1, hi)
    def carpet(s, c, lo, dots, n=150):
        q = s.s; q.r(s.x0, FLOOR, s.x1 - s.x0, END - FLOOR, c)
        for _ in range((s.x1 - s.x0) * 5): q.r(s.x0 + s.rnd.randrange(s.x1 - s.x0 - 1), FLOOR + s.rnd.randrange(END - FLOOR), 2, 1, lo)
        for i in range(n):
            x, y = s.x0 + 4 + s.rnd.randrange(s.x1 - s.x0 - 12), FLOOR + 6 + s.rnd.randrange(END - FLOOR - 12); d = dots[i % len(dots)]; k = i % 4
            if k == 0: q.r(x, y, 5, 1, d); q.r(x + 2, y - 2, 1, 5, d)
            elif k == 1: q.r(x, y, 6, 1, d); q.r(x + 5, y, 1, 3, d)
            elif k == 2: q.r(x, y, 3, 2, d)
            else: [q.r(x + e, y + e, 1, 1, d) for e in range(4)]
    # ---- the wall
    def paint(s, c, lo, hi, rows=0, dado=None, foot=("4a3a30", "2c2220")):
        q = s.s; w = s.x1 - s.x0; q.r(s.x0, WALL, w, FLOOR - WALL, c)
        if rows: [q.r(s.x0, y, w, 1, lo) for y in range(WALL + rows, 100, rows)]
        [q.r(s.x0 + s.rnd.randrange(w - 4), WALL + 2 + s.rnd.randrange(70), 3, 1, s.rnd.choice([lo, hi])) for _ in range(w // 6)]
        if dado: q.r(s.x0, 78, w, FLOOR - 78, dado[0]); q.r(s.x0, 78, w, 2, dado[1]); q.r(s.x0, 80, w, 1, dado[2]); [q.r(x, 81, 1, 20, dado[2]) for x in range(s.x0 + 12, s.x1, 13)]
        q.r(s.x0, 100, w, 4, foot[1]); q.r(s.x0, 100, w, 1, foot[0]); s.under = 1
    def tiled(s, c, line, hi, y0=WALL, y1=100, k=9):
        q = s.s
        for j, y in enumerate(range(y0, y1, 6)):
            for x in range(s.x0 - j % 2 * (k // 2), s.x1, k): a = max(x, s.x0); b = min(x + k, s.x1); q.r(a, y, b - a, min(6, y1 - y), line); q.r(a, y, b - a - 1, min(6, y1 - y) - 1, c); q.r(a, y, b - a - 1, 1, hi)
    def window(s, x, y, w, h, cloth, sky=("33456e", "46608e"), frame=("6a4a34", "8a6446")):
        q = s.s; q.r(x - 3, y - 3, w + 6, h + 6, INK); q.r(x - 2, y - 2, w + 4, h + 4, frame[0]); q.r(x - 2, y - 2, w + 4, 1, frame[1]); q.r(x, y, w, h, sky[0]); q.r(x, y + h // 2, w, h - h // 2, sky[1])
        for i in range(x + 2, x + w - 6, 9): k = 6 + (i * 7) % 11; q.r(i, y + h - k, 8, k, "28365a"); q.r(i + 2, y + h - k + 2, 2, 2, "ffd98a", True); q.r(i + 5, y + h - k + 5, 1, 2, "e8b860", True)
        if not hasattr(s, "day"): s.day = Image.new("RGBA", (W, H), (0,)*4)
        g = Scene(W, H, True); g.r(x, y, w, h, "9fd0ee"); g.r(x, y + h // 2, w, h - h // 2, "c4e4f4"); [g.r(x + a, y + b, c, 2, "f4fbff") for a, b, c in ((4, 5, 9), (w - 17, 9, 11), (8, 7, 6))]
        for i in range(x + 2, x + w - 6, 9): k = 6 + (i * 7) % 11; g.r(i, y + h - k, 8, k, "8a9cbc"); g.r(i, y + h - k, 8, 1, "b0c0d8"); g.r(i + 2, y + h - k + 2, 2, 2, "6a7ca0"); g.r(i + 5, y + h - k + 5, 1, 2, "6a7ca0")
        g.r(x + w // 2, y, 2, h, frame[1]); g.r(x, y + h // 2, w, 1, frame[1])
        if cloth: [g.im.paste((0,)*4, (a, y, a + 12, y + h)) for a in (x - 7, x + w - 5)]
        s.day.alpha_composite(g.im); q.r(x + w // 2, y, 2, h, frame[0]); q.r(x, y + h // 2, w, 1, frame[0]); q.r(x - 5, y + h + 3, w + 10, 3, frame[1]); q.r(x - 5, y + h + 5, w + 10, 1, INK)
        if cloth:
            q.r(x - 8, y - 6, w + 16, 2, "c89a4a")
            for a in (x - 7, x + w - 5): q.r(a, y - 4, 12, h + 8, cloth[0]); [q.r(a + i, y - 4, 1, h + 8, cloth[1]) for i in (1, 5, 9)]; [q.r(a + i, y - 4, 1, h + 8, cloth[2]) for i in (3, 7, 11)]
    def poster(s, x, y, w, h, c, hi, lo, lines="1c1826", art=None):
        q = s.s; q.box(x, y, w, h, c, hi, lo)
        if art: art(q, x, y)
        else: [q.r(x + 4, y + 5 + i * 4, w - 8 - (i % 3) * 3, 1, lines) for i in range((h - 8) // 4)]
    def clock(s, x, y):
        q = s.s; q.d.ellipse((x, y, x + 16, y + 16), fill=C(INK)); q.d.ellipse((x + 1, y + 1, x + 15, y + 15), fill=C("e8e4da")); q.r(x + 8, y + 3, 1, 6, INK); q.r(x + 8, y + 8, 4, 1, INK); q.r(x + 8, y + 8, 1, 1, "c8382c")
    def rug(s, x, y, w, h, a, b, c, marks=None):
        q = s.s; q.r(x, y, w, h, INK); q.r(x + 1, y + 1, w - 2, h - 2, a); q.r(x + 4, y + 4, w - 8, h - 8, b); q.r(x + 7, y + 7, w - 14, h - 14, a)
        if marks: [q.r(i, y + h // 2 - 1 + (i // 12 % 2) * 3, 5, 2, marks) for i in range(x + 12, x + w - 12, 12)]
        for i in range(x + 1, x + w - 1, 3): q.r(i, y + h, 1, 2, c)
    # ---- what stands there
    def put(s, n, x, y, make=None, solid=True, z=0):
        if n not in s.pics: s.pics[n] = make() if make else MAKE[n]()
        t, boxes = s.pics[n]; s.props.append([n, x, y, z])
        if not z: s.s.shade(x + 2, y - 1, t.w - 1, 4, .7)
        if solid:
            for a, b, d, z0, z1, fl in boxes: s.boxes.append([x + a, x + b, y - d, y, z0, max(z1, 40), fl])
        for lx, ly, r, c, k, fl in t.lights: s.s.lights.append((x + lx, y - t.h + ly, r, c, k, fl))
    def spot(s, n, x, y, r=22): s.spots[n] = [x, y, r]
    def man(s, n, x, y, view="down", reach=34, move="idle", order=-1): s.men[n] = [x, y, view, reach, move, order]
    def save(s):
        from city import light_map, pack, OUT
        q = s.s; d = s.door; a, b = s.near; q.shade(s.x0, FLOOR, s.x1 - s.x0, 5, .72)
        q.r(s.x0 - 7, END, s.x1 - s.x0 + 14, 16, INK); q.r(s.x0 - 6, END + 1, d - 16 - s.x0 + 6, 13, a); q.r(s.x0 - 6, END + 1, d - 16 - s.x0 + 6, 2, b); q.r(d + 16, END + 1, s.x1 - d - 16 + 6, 13, a); q.r(d + 16, END + 1, s.x1 - d - 16 + 6, 2, b)
        q.r(d - 16, END - 10, 32, 24, INK); q.r(d - 14, END - 9, 28, 10, s.mat[0]); q.r(d - 14, END - 9, 28, 1, s.mat[1]); [q.r(d - 11 + i * 5, END - 6, 3, 4, s.mat[1]) for i in range(5)]; q.r(d - 14, END + 2, 28, 12, s.out, True); q.light(d, END, 40, "ffd8a0", .7, .5)
        o = f"{OUT}/{s.id}"; q.im.save(o + ".png"); q.glow.save(o + "_glow.png"); light_map(q.lights, W, H).save(o + "_light.png"); Image.new("L", (W, H), 0).save(o + "_roofs.png"); atlas = pack(s.pics, o + "_props")
        if hasattr(s, "day"): s.day.save(o + "_day.png")
        json.dump({"w": W, "h": H, "front": END, "deep": END - FLOOR, "boxes": s.boxes, "props": s.props, "atlas": atlas, "ladders": [], "houses": [], "folk": [], "indoors": True, "floor": s.floor, "air": s.air, "bounds": [s.x0 + 6, s.x1 - 6, FLOOR + 5, END - 3],
                   "spots": s.spots, "men": s.men, "way_out": [d, END], "start": [d, END - 6]}, open(o + ".json", "w")); print(s.id, len(s.boxes), "boxes", len(s.props), "things")

# ---- things (a picture, and how it is solid: x0, x1, how far back, z0, z1, floor)
def solid(w, d, h=20): return [[0, w, d, 0, h, "wood"]]
def stool(c=("b8343c", "e8646a", "7a2028")):
    t = thing(15, 17); t.r(6, 5, 3, 10, INK); t.r(7, 5, 1, 9, "c8ccd4"); t.r(3, 14, 9, 3, INK); t.r(4, 14, 7, 1, "8a90a0"); t.r(1, 0, 13, 7, INK); t.r(2, 1, 11, 4, c[0]); t.r(3, 1, 8, 1, c[1]); t.r(2, 5, 11, 1, c[2]); return t, [[2, 13, 5, 0, 10, "wood"]]
def counter(w, top, front, extra=None, d=15, tall=34):
    """a counter from its front: top (colour, light, dark), front (panel, light, dark, line)"""
    t = thing(w, tall); a = 15; t.r(0, 0, w, tall, INK); t.r(1, 1, w - 2, a - 1, top[0]); t.r(1, 1, w - 2, 2, top[1]); t.r(1, a - 2, w - 2, 2, top[2]); t.r(1, a + 1, w - 2, tall - a - 2, front[2])
    n = max(1, w // 28); k = (w - 4) // n
    for i in range(n): t.box(3 + i * k, a + 3, k - 2, tall - a - 6, front[0], front[1], front[2], front[3])
    if extra: extra(t)
    return t, solid(w, d, 18)
def table(w=44, c=("8a5434", "b07848", "5a3622"), on=None):
    t = thing(w, 32); [t.r(x, 16, 4, 15, INK) or t.r(x + 1, 16, 2, 14, c[2]) for x in (3, w - 7)]; t.box(0, 0, w, 20, c[0], c[1], c[2]); t.r(1, 16, w - 2, 3, c[2])
    if on: on(t)
    return t, solid(w, 18, 16)
def chair(c=("33509c", "5a7ccc", "22366e"), back=True):
    t = thing(16, 24)
    if back: t.r(1, 0, 14, 13, INK); t.r(2, 1, 12, 11, c[0]); t.r(2, 1, 12, 2, c[1]); t.r(1, 12, 14, 7, INK); t.r(2, 13, 12, 5, c[2]); t.r(2, 18, 3, 6, INK); t.r(11, 18, 3, 6, INK)
    else: t.r(1, 0, 14, 11, INK); t.r(2, 1, 12, 9, c[2]); t.r(0, 9, 16, 11, INK); t.r(1, 10, 14, 8, c[0]); t.r(1, 10, 14, 2, c[1]); t.r(2, 19, 3, 5, INK); t.r(11, 19, 3, 5, INK)
    return t, [[1, 15, 7, 0, 10, "wood"]]
def bench(w=70, c=("3a7ac0", "6aa8e4", "245488")):
    t = thing(w, 26); [t.r(x, 18, 3, 8, INK) for x in (4, w - 7)]; t.box(0, 0, w, 10, c[0], c[1], c[2]); t.box(0, 9, w, 11, c[0], c[1], c[2]); [t.r(x, 1, 1, 18, c[2]) for x in range(w // 3, w - 4, w // 3)]; return t, solid(w, 9, 10)
def bookshelf(w=40, h=58):
    import random as R; r = R.Random(w); t = thing(w, h); t.box(0, 0, w, h, "7a4c30", "a87048", "4a2c1c")
    for j in range((h - 6) // 13):
        y = 4 + j * 13; t.r(3, y, w - 6, 11, "3a2218"); x = 4
        while x < w - 7: k = r.randrange(6, 10); q = r.choice([2, 3, 3, 4]); c = r.choice(["c85a4a", "3f7ac8", "e0b040", "4a9a5a", "8a5aa0", "e9e2d2", "2f5f72"]); t.r(x, y + 11 - k, q, k, c); t.r(x, y + 13 - k, q, 1, "e9e2d2") if q > 2 else None; x += q + (0 if r.random() < .85 else 3)
    return t, solid(w, 9, 50)
# home
def bed():
    t = thing(48, 78); t.box(0, 0, 48, 14, "7a4c30", "a87048", "4a2c1c"); t.r(1, 12, 46, 65, INK); t.r(2, 12, 44, 60, "efe8da"); t.r(2, 72, 44, 5, "6a4028"); t.box(7, 15, 34, 13, "ffffff", "ffffff", "cfd4e4", "a8aec4"); t.r(11, 19, 26, 5, "eef0f8")
    t.r(2, 34, 44, 38, "2f8f8a"); t.r(2, 32, 44, 8, "f4ece0"); t.r(2, 39, 44, 1, "c8bca8")
    for y in range(44, 72, 8): t.r(2, y, 44, 1, "4cb4ac"); 
    for x in range(8, 46, 9): t.r(x, 40, 1, 32, "247470")
    t.r(38, 40, 8, 32, "247470"); t.r(6, 47, 9, 5, "f0a060"); t.r(24, 56, 9, 5, "f0a060"); return t, solid(48, 62, 14)
def kitchen():
    t = thing(104, 62); t.r(0, 28, 104, 34, INK); t.r(1, 29, 78, 13, "d8d4ca"); t.r(1, 29, 78, 2, "f4f0e6"); t.r(1, 43, 78, 18, "e4d8c0"); [t.box(3 + i * 19, 45, 18, 15, "efe4cc", "fff6e2", "c4b698", "8a7a60") for i in range(4)]; [t.r(17 + i * 19, 50, 2, 4, "8a6a4a") for i in range(4)]
    t.r(6, 31, 22, 9, INK); t.r(7, 32, 20, 7, "9aa4ae"); t.r(8, 33, 18, 5, "6a7480"); t.r(16, 26, 2, 7, "c8d0d8"); t.r(16, 26, 6, 2, "c8d0d8")                         # the sink
    t.r(46, 31, 30, 9, INK); t.r(47, 32, 28, 7, "3a3a46"); [t.d.ellipse((x, 32, x + 9, 38), outline=C("7a7a88") + (255,)) for x in (49, 63)]; t.r(62, 23, 13, 10, INK); t.r(63, 24, 11, 8, "c8432f"); t.r(63, 24, 11, 2, "f0745a"); t.r(66, 22, 5, 2, INK); t.r(58, 26, 5, 2, INK)
    t.box(33, 25, 9, 11, "e0b040", "ffe08a", "a87c22"); t.r(35, 20, 1, 6, "8a5a38"); t.r(38, 19, 1, 7, "c8ccd4")
    t.box(79, 0, 25, 62, "e8ecee", "ffffff", "aab4bc"); t.r(80, 20, 23, 1, "8a949c"); t.r(83, 8, 2, 9, "8a949c"); t.r(83, 25, 2, 14, "8a949c"); t.r(91, 26, 8, 9, "ffe28a"); t.r(92, 28, 5, 1, "8a6a3a"); t.r(92, 30, 6, 1, "8a6a3a"); t.r(90, 6, 5, 5, "f07a8a"); t.r(97, 8, 4, 4, "6ab0e0"); return t, solid(104, 13, 40)
def desk():
    t = thing(62, 46); t.r(0, 14, 62, 32, INK); t.r(1, 15, 60, 12, "a8683c"); t.r(1, 15, 60, 2, "d0925c"); t.r(1, 27, 60, 2, "7a4828"); [t.r(x, 29, 3, 16, "6a4028") for x in (3, 56)]; t.box(40, 29, 18, 15, "8a5434", "b07848", "5a3622"); t.r(47, 35, 4, 2, "e0b040")
    t.r(14, 0, 28, 18, INK); t.r(15, 1, 26, 15, "2a3a5a"); t.r(16, 2, 24, 13, "6ad0e8", True); t.r(18, 4, 12, 1, "f4fbff", True); t.r(18, 7, 17, 1, "f4fbff", True); t.r(18, 10, 8, 1, "f4fbff", True); t.r(14, 19, 28, 4, "4a4e5a"); t.r(15, 20, 26, 1, "8a90a0"); t.light(28, 14, 40, "8ae0f4", .7, .8)
    t.r(48, 3, 2, 14, "3a3440"); t.r(45, 1, 11, 6, INK); t.r(46, 2, 9, 4, "e0b040"); t.r(47, 6, 7, 2, "fff0b8", True); t.light(50, 14, 46, "ffd890", .9, .7); t.r(4, 18, 7, 6, "e9e2d2"); t.r(5, 20, 5, 1, "8a7a60"); t.r(4, 12, 5, 6, "c85a4a"); return t, solid(62, 14, 30)
def kotatsu():
    t = thing(60, 36); t.r(0, 10, 60, 26, INK); t.r(1, 11, 58, 24, "b84a3a"); [t.r(x, 11, 1, 24, "d8705a") for x in range(6, 58, 8)]; [t.r(1, y, 58, 1, "8a3226") for y in (30, 34)]; t.box(5, 0, 50, 21, "9c6440", "c48a5a", "6a4028"); t.r(24, 6, 12, 7, INK); t.r(25, 6, 10, 6, "e8d8b8"); [t.r(26 + i * 4, 4 + i % 2, 4, 4, "f0903a") for i in range(2)]; t.r(12, 8, 5, 5, "f4f4f0"); t.r(13, 9, 3, 2, "6a9a5a"); t.r(41, 8, 8, 5, "4a72b0"); t.r(42, 9, 6, 1, "e9e2d2"); return t, solid(60, 24, 12)
def cushion(c="e0a040", hi="f8c868"): t = thing(18, 11); t.r(0, 0, 18, 11, INK); t.r(1, 1, 16, 8, c); t.r(1, 1, 16, 1, hi); t.r(8, 4, 2, 2, hi); return t, []
# the shop
PACK = ["d8402f", "3f7ac8", "4a9a5a", "f0b840", "e87aa0", "f4f0e4", "8a5aa0", "f0843a", "5ac0c0"]
def gondola(w, seed):
    import random as R; r = R.Random(seed); t = thing(w, 48); t.box(0, 0, w, 48, "dfe6ea", "ffffff", "9aa8b4"); t.r(2, 2, w - 4, 9, "b8c4cc")
    x = 4
    while x < w - 9: c = r.choice(PACK); t.r(x, 3, 6, 6, c); t.r(x + 1, 4, 3, 1, "ffffff"); x += 7
    for j, y in enumerate((14, 25, 36)):
        t.r(2, y, w - 4, 9, "6a7884"); x = 3
        while x < w - 6:
            c = r.choice(PACK); n = r.randrange(2, 5); k = r.choice([4, 5, 6])
            for i in range(n):
                if x + k > w - 3: break
                h = r.choice([6, 7, 8]) if i == 0 else h; t.r(x, y + 9 - h, k - 1, h, c); t.r(x, y + 11 - h, k - 1, 2, "f4f0e4" if c != "f4f0e4" else "d8402f"); x += k
            x += 1
        t.r(2, y + 9, w - 4, 2, "f4fbff"); [t.r(q, y + 9, 5, 1, "e0482f") for q in range(6, w - 8, 14)]
    return t, solid(w, 13, 34)
def mags():
    t = thing(22, 74); t.box(0, 0, 22, 74, "4a5a68", "6e8294", "303c48")
    for j in range(8):
        for i in range(2): c = PACK[(i * 3 + j * 5) % 9]; t.r(3 + i * 9, 4 + j * 9, 7, 7, c); t.r(4 + i * 9, 5 + j * 9, 5, 1, "ffffff"); t.r(5 + i * 9, 8 + j * 9, 3, 2, "2a2230" if j % 2 else "f4d0a8")
    return t, solid(22, 70, 30)
def till(t):
    t.r(8, 1, 20, 11, INK); t.r(9, 2, 18, 9, "e4e8ea"); t.r(10, 2, 10, 5, "2a4a3a"); t.r(11, 3, 7, 1, "7affa0", True); [t.r(10 + i * 3, 8, 2, 2, "8a949c") for i in range(5)]; t.r(22, 3, 4, 7, "c8d0d4")
    t.r(42, 0, 34, 13, INK); t.r(43, 1, 32, 11, "ffe0a0", True); t.r(43, 6, 32, 1, "c89a5a", True); [t.r(45 + i * 6, 2, 5, 4, ["d89a4a", "b8703a", "e8c070"][i % 3], True) for i in range(5)]; [t.r(45 + i * 6, 8, 5, 4, ["b8703a", "e8c070", "c84a3a"][i % 3], True) for i in range(5)]; t.light(59, 8, 36, "ffd890", .8, .7)
    t.r(88, 4, 8, 7, "3fae6a"); t.r(89, 5, 6, 2, "f4fbff"); t.r(32, 6, 6, 5, "c8382c")
# ramen
def stove():
    t = thing(132, 44); t.r(0, 12, 132, 32, INK); t.r(1, 13, 130, 11, "b4bcc4"); t.r(1, 13, 130, 2, "e4eaee"); t.r(1, 25, 130, 18, "8a949e"); [t.box(4 + i * 32, 27, 29, 14, "a4aeb8", "ccd4da", "78828c") for i in range(4)]
    for x, w, h, c in ((6, 28, 19, ("8a949e", "ccd4da", "5a646e")), (40, 28, 19, ("8a949e", "ccd4da", "5a646e")), (78, 22, 13, ("4a4e5a", "7a8090", "2e323c"))):
        y = 21 - h; t.r(x, y, w, h, INK); t.r(x + 1, y + 1, w - 2, h - 2, c[0]); t.r(x + 2, y + 1, 3, h - 2, c[1]); t.r(x + w - 5, y + 1, 4, h - 2, c[2]); t.r(x + 2, y + 1, w - 4, 4, "e8b878"); t.r(x + 5, y + 2, 5, 1, "fff0d0"); t.r(x - 2, y + 6, 3, 3, INK); t.r(x + w - 1, y + 6, 3, 3, INK); t.r(x + 6, 23, w - 12, 2, "ff8a3a", True); t.r(x + 8, 24, w - 16, 1, "6ab8ff", True)
    t.r(108, 9, 16, 10, INK); t.r(109, 10, 14, 7, "e9e2d2"); [t.r(110 + i * 4, 11, 3, 4, "f4d890") for i in range(3)]; t.light(50, 18, 70, "ffb060", .8, .7); return t, solid(132, 14, 34)
def ramen_top(t):
    for x in (20, 96, 172):
        t.r(x, 2, 18, 10, INK); t.r(x + 1, 3, 16, 8, "c8432f"); t.r(x + 1, 3, 16, 1, "f0745a"); t.r(x + 3, 4, 12, 5, "e8b060"); t.r(x + 5, 5, 4, 2, "f8e4a8"); t.r(x + 10, 5, 3, 2, "f4f0e4"); t.r(x + 11, 6, 1, 1, "f07a8a"); t.r(x + 8, 7, 3, 1, "5a9a4a"); t.r(x + 13, 0, 1, 6, "7a4a2c"); t.r(x + 15, 0, 1, 6, "7a4a2c")
    for x in (58, 134): t.r(x, 1, 7, 10, INK); t.r(x + 1, 2, 5, 8, "5a3622"); [t.r(x + 1 + i * 2, 0, 1, 4, "e8c890") for i in range(3)]; t.r(x + 9, 4, 4, 7, "2a1a16"); t.r(x + 9, 4, 4, 2, "c8432f"); t.r(x + 14, 5, 4, 6, "e9e2d2")
def two_bowls(t):
    for x in (6, 24): t.r(x, 3, 14, 9, INK); t.r(x + 1, 4, 12, 7, "35549a"); t.r(x + 1, 4, 12, 1, "6a8ad0"); t.r(x + 3, 5, 8, 4, "e8b060"); t.r(x + 4, 6, 3, 1, "fff0c0")
    t.r(19, 9, 5, 5, "5a3622"); t.r(20, 7, 1, 4, "e8c890"); t.r(22, 7, 1, 4, "e8c890")
def sink(): t = thing(52, 34); t.r(0, 6, 52, 28, INK); t.r(1, 7, 50, 11, "c4ccd4"); t.r(1, 7, 50, 2, "eef2f4"); t.r(6, 9, 24, 8, INK); t.r(7, 10, 22, 6, "6a7480"); t.r(8, 12, 20, 3, "8ac4e0"); t.r(17, 0, 2, 10, "c8d0d8"); t.r(17, 0, 7, 2, "c8d0d8"); [t.r(34, 13 - i * 3, 13, 3, INK) or t.r(35, 13 - i * 3, 11, 2, "f4f0e4") for i in range(3)]; t.r(1, 19, 50, 14, "8a949e"); [t.box(3 + i * 24, 21, 22, 11, "a4aeb8", "ccd4da", "78828c") for i in range(2)]; return t, solid(52, 11, 30)
def tickets():
    t = thing(24, 48); t.box(0, 0, 24, 48, "c8432f", "f0745a", "8a2a20"); t.r(3, 4, 18, 22, "f4efe2", True); [t.r(4 + i * 6, 6 + j * 6, 5, 4, ["f0b840", "e87a4a", "8ac070", "e9a0a0"][(i + j) % 4], True) for i in range(3) for j in range(3)]; t.r(4, 30, 7, 2, INK); t.r(14, 29, 6, 5, "e0b040"); t.r(5, 38, 14, 6, INK); t.light(12, 20, 34, "ffe8c0", .6, .7); return t, solid(24, 10, 40)
# the laundry
def washer(on=False):
    t = thing(28, 40); t.r(0, 0, 28, 9, INK); t.r(1, 1, 26, 7, "f4f8fa"); t.box(0, 7, 28, 33, "dfe8ee", "ffffff", "a4b4c0"); t.r(3, 10, 13, 4, "3a4a5a"); t.r(4, 11, 7, 2, "7affa0" if on else "ffb060", True); t.r(19, 10, 3, 3, "3a7ac0"); t.r(23, 10, 2, 2, "e0482f")
    t.d.ellipse((4, 16, 23, 35), fill=C(INK) + (255,)); t.d.ellipse((5, 17, 22, 34), fill=C("a4b4c0") + (255,)); t.d.ellipse((7, 19, 20, 32), fill=C("3a5a72") + (255,))
    if on: t.d.ellipse((7, 19, 20, 32), fill=C("6ab0d8") + (255,)); t.g.ellipse((7, 19, 20, 32), fill=C("6ab0d8") + (255,)); t.r(9, 26, 6, 4, "e87a6a", True); t.r(14, 22, 4, 5, "f4f0e4", True); t.r(10, 22, 3, 3, "f0c860", True); t.light(14, 26, 30, "a8e0ff", .6, .8)
    t.r(10, 21, 3, 2, "c8ecff"); return t, solid(28, 10, 32)
def folding():
    def on(t): t.r(6, 1, 16, 12, INK); t.r(7, 2, 14, 10, "e9e2d2"); t.r(7, 5, 14, 1, "b8b0a0"); t.r(7, 8, 14, 1, "b8b0a0"); t.r(28, 4, 14, 9, INK); t.r(29, 5, 12, 7, "5f86b8"); t.r(29, 8, 12, 1, "3f6290"); t.r(58, 2, 20, 11, INK); t.r(59, 3, 18, 9, "e0b878"); [t.r(60 + i * 4, 3, 1, 9, "a87c48") for i in range(4)]; t.r(61, 1, 13, 4, "c85a4a")
    return table(90, ("cfd8de", "f4f8fa", "94a4b0"), on)
def cart(): t = thing(28, 32); t.r(1, 0, 2, 28, "8a949e"); t.r(25, 0, 2, 28, "8a949e"); t.r(1, 0, 26, 2, "c8d0d8"); t.box(0, 12, 28, 14, "5a9ad0", "8ac4f0", "3a6a98"); t.r(3, 10, 9, 5, "f4f0e4"); t.r(12, 9, 10, 6, "e87a6a"); t.r(3, 26, 4, 5, INK); t.r(21, 26, 4, 5, INK); return t, solid(28, 10, 16)
# the clinic
def couch():
    t = thing(40, 66); t.r(0, 0, 40, 60, INK); t.r(1, 1, 38, 50, "7ac0a8"); t.r(1, 1, 38, 2, "a8e4d0"); t.r(35, 2, 4, 49, "5a9a84"); t.box(6, 4, 28, 12, "ffffff", "ffffff", "ccd8d8", "9ab0ac"); t.r(9, 18, 22, 33, "f4f8f6"); t.r(9, 18, 1, 33, "ccd8d4"); t.r(1, 52, 38, 7, "4a7a6c"); [t.r(x, 59, 3, 7, INK) for x in (3, 34)]; return t, solid(40, 56, 14)
def docdesk():
    def on(t): t.r(5, -4, 22, 14, INK); t.r(6, 0, 20, 8, "a8e8d8", True); t.r(8, 2, 11, 1, "2f8a7a", True); t.r(8, 5, 8, 1, "2f8a7a", True); t.r(34, 3, 14, 10, "f4f0e4"); [t.r(36, 5 + i * 2, 9, 1, "8a949c") for i in range(3)]; t.r(54, 3, 8, 7, "3a7ac0"); t.r(56, 1, 1, 5, "e0b040"); t.r(58, 1, 1, 5, "c8382c"); t.light(16, 4, 30, "bff4e8", .6, .8)
    return table(72, ("e4d8c4", "fff4e0", "b4a48c"), on)
def cabinet():
    t = thing(40, 66); t.box(0, 0, 40, 66, "e8eeee", "ffffff", "a8b8b8")
    for j in range(3): t.r(3, 4 + j * 13, 34, 11, "cfeee8", True); [t.r(5 + i * 5, 7 + j * 13, 4, 8, ["ffffff", "c87a3a", "5a9ad0", "8ac070", "e87a8a", "ffffff"][(i + j * 2) % 6], True) for i in range(6)]; t.r(19, 4 + j * 13, 1, 11, "a8b8b8", True)
    t.box(3, 44, 16, 19, "d4dede", "f4fafa", "a8b8b8"); t.box(21, 44, 16, 19, "d4dede", "f4fafa", "a8b8b8"); t.r(16, 52, 2, 4, "6a7a7a"); t.r(23, 52, 2, 4, "6a7a7a"); t.light(20, 30, 36, "d8fff4", .5, .8); return t, solid(40, 10, 50)
def screen(): t = thing(58, 52); [t.r(x, 0, 2, 52, "8a949e") for x in (0, 28, 56)]; [t.r(a, 3, 26, 42, "a8d8c8") or [t.r(a + i, 3, 1, 42, "84b8a8") for i in range(2, 26, 5)] or [t.r(a + i, 3, 1, 42, "ccf0e4") for i in range(4, 26, 5)] for a in (2, 30)]; return t, solid(58, 5, 40)
def scale(): t = thing(16, 50); t.r(6, 4, 4, 40, INK); t.r(7, 5, 2, 38, "c8d0d8"); t.r(1, 0, 14, 7, INK); t.r(2, 1, 12, 5, "f4f8fa"); t.r(7, 2, 1, 3, "c8382c"); t.r(0, 42, 16, 8, INK); t.r(1, 43, 14, 5, "4a5a68"); return t, solid(16, 7, 40)
# the police box
def koban_desk():
    def on(t): t.r(6, 2, 12, 9, INK); t.r(7, 3, 10, 7, "2a2a34"); t.r(8, 4, 3, 3, "e9e2d2"); t.r(12, 4, 4, 5, "4a4e5a"); t.r(26, 2, 20, 12, "f4f0e4"); [t.r(28, 4 + i * 3, 15, 1, "8a949c") for i in range(3)]; t.r(47, 5, 1, 7, "3a7ac0"); t.r(66, -2, 2, 8, "3a3440"); t.r(60, 0, 14, 6, INK); t.r(61, 1, 12, 3, "3f7a5a"); t.r(62, 4, 10, 2, "fff0b8", True); t.light(67, 10, 44, "ffe0a0", .9, .7)
    return table(84, ("7a828c", "a8b0b8", "4e5660"), on)
def lockers(n=3): t = thing(n * 14 + 2, 62); t.r(0, 0, n * 14 + 2, 62, INK); [t.box(1 + i * 14, 1, 14, 60, "7f8c9c", "a8b4c2", "566272") or [t.r(4 + i * 14, 7 + q * 3, 8, 1, "4a5666") for q in range(3)] or t.r(11 + i * 14, 30, 2, 5, "3a4452") for i in range(n)]; return t, solid(n * 14 + 2, 10, 50)
def umbrellas(): t = thing(16, 28); [t.r(3 + i * 4, 0 + i % 2 * 3, 2, 14, ["c8382c", "2a4a7a", "e0b040"][i]) for i in range(3)]; t.box(0, 12, 16, 16, "5a6472", "8a94a4", "3a424e"); return t, solid(16, 7, 16)
# the bath house
def highdesk():
    t = thing(64, 56); t.r(0, 0, 64, 56, INK); t.r(1, 1, 62, 15, "9c6440"); t.r(1, 1, 62, 2, "d0925c"); t.r(1, 15, 62, 2, "6a4028"); t.r(1, 18, 62, 37, "7a4a2c"); [t.box(4 + i * 19, 21, 18, 31, "8a5434", "b07848", "5a3622") for i in range(3)]; t.box(20, 26, 24, 14, "f4efe2", "ffffff", "c8bca8"); t.r(24, 29, 16, 1, INK); t.r(24, 32, 11, 1, "c8382c"); t.r(24, 35, 14, 1, INK)
    t.r(6, 4, 14, 9, INK); t.r(7, 5, 12, 7, "d8b078"); [t.r(8 + i * 4, 6, 3, 3, "f2c14a" if i % 2 else "c8ccd4") for i in range(3)]; t.r(44, 3, 12, 10, "f4f0e4"); t.r(44, 6, 12, 1, "6ab0e0"); t.r(44, 9, 12, 1, "6ab0e0"); return t, solid(64, 14, 40)
def shoes(): t = thing(58, 49); t.box(0, 0, 58, 49, "8a5434", "b07848", "5a3622"); [t.box(3 + i * 13, 3 + j * 11, 13, 11, "a86a40", "cc8c58", "7a4a2c") or t.r(8 + i * 13, 7 + j * 11, 3, 4, "e8d8b0") for i in range(4) for j in range(4)]; return t, solid(58, 10, 50)
def milk():
    t = thing(30, 58); t.box(0, 0, 30, 58, "e8f0f4", "ffffff", "a4b4c0"); t.r(3, 3, 24, 5, "3a7ac0", True); t.text("MILK", 5, -1, "ffffff") if False else [t.r(6 + i * 5, 5, 3, 1, "ffffff", True) for i in range(4)]
    for j in range(3): t.r(3, 10 + j * 12, 24, 11, "d4f0ff", True); [t.r(5 + i * 6, 13 + j * 12, 4, 7, ["ffffff", "c89a6a", "f8d0b0"][j], True) or t.r(5 + i * 6, 11 + j * 12, 4, 2, ["3a7ac0", "8a5434", "f0843a"][j], True) for i in range(4)]; t.r(3, 21 + j * 12, 24, 1, "8aa4b4", True)
    t.r(3, 49, 24, 6, "b8c8d2"); t.light(15, 30, 50, "d4f0ff", .9, .7); return t, solid(30, 10, 48)
def massage(): t = thing(30, 48); t.r(2, 0, 26, 30, INK); t.r(3, 1, 24, 28, "6a3a2c"); t.r(3, 1, 24, 2, "9c6048"); t.r(9, 5, 12, 18, "4e281e"); t.r(12, 8, 2, 3, "9c6048"); t.r(17, 8, 2, 3, "9c6048"); t.r(0, 20, 7, 22, INK); t.r(1, 21, 5, 20, "7a4636"); t.r(23, 20, 7, 22, INK); t.r(24, 21, 5, 20, "5a3024"); t.r(7, 26, 16, 14, "8a5040"); t.r(7, 26, 16, 1, "b07860"); t.r(5, 40, 20, 8, INK); t.r(6, 40, 18, 6, "4e281e"); return t, solid(30, 20, 20)
def baskets(): t = thing(48, 40); t.box(0, 0, 48, 40, "9c6440", "c48a5a", "6a4028"); [t.r(3 + i * 15, 3 + j * 18, 13, 16, "3a2218") or t.r(4 + i * 15, 9 + j * 18, 11, 9, "d8b078") or [t.r(4 + i * 15, 11 + j * 18 + q * 3, 11, 1, "a87c48") for q in range(3)] for i in range(3) for j in range(2)]; t.r(20, 6, 9, 5, "e87a8a"); t.r(35, 24, 9, 5, "8ac4f0"); return t, solid(48, 10, 34)
# karaoke
def kara_top(t): t.r(8, 1, 18, 11, INK); t.r(9, 2, 16, 8, "ff8ad0", True); t.r(11, 4, 9, 1, "ffffff", True); t.r(11, 7, 6, 1, "ffffff", True); t.r(34, 4, 16, 8, "3a2a5a"); [t.r(36 + i * 5, 5, 3, 6, ["ffd45a", "6ae0c0", "ff6ab0"][i]) for i in range(3)]; t.r(60, 3, 8, 8, INK); t.r(61, 4, 6, 6, "c8ccd4"); t.r(63, 1, 2, 3, "e0b040"); t.light(17, 6, 34, "ff8ad0", .7, .8)
def drinkbar():
    t = thing(62, 60); t.r(0, 0, 62, 60, INK); t.r(1, 1, 60, 8, "ff6ab0", True); [t.r(6 + i * 12, 3, 7, 3, "fff0fa", True) for i in range(5)]; t.r(1, 10, 60, 24, "4a3a6a"); 
    for i, c in enumerate(("e0482f", "f0a040", "6ad070", "5ab0f0", "c88aff")): t.r(4 + i * 11, 12, 10, 9, c, True); t.r(6 + i * 11, 14, 4, 2, "ffffff", True); t.r(7 + i * 11, 22, 3, 4, "c8ccd4"); 
    t.r(1, 31, 60, 5, "c8ccd4"); t.r(1, 31, 60, 1, "ffffff"); [t.r(8 + i * 11, 26, 6, 6, "d8f0ff") for i in (1, 3)]; t.r(20, 28, 4, 3, "f0a040"); t.r(1, 37, 60, 22, "3a2a5a"); [t.box(3 + i * 29, 39, 27, 18, "4a3670", "6e5498", "2c1e48") for i in range(2)]; t.light(30, 18, 60, "ff9ae0", .9, .7); return t, solid(62, 13, 44)
def sofa(c=("b03a8a", "e070b8", "6e2054"), w=74): t = thing(w, 36); t.r(0, 0, w, 32, INK); t.r(1, 1, w - 2, 13, c[0]); t.r(1, 1, w - 2, 2, c[1]); t.r(1, 14, w - 2, 12, c[1]); t.r(1, 16, w - 2, 10, c[0]); t.r(1, 26, w - 2, 5, c[2]); t.r(1, 8, 7, 20, c[1]); t.r(w - 8, 8, 7, 20, c[2]); t.r(w // 2, 2, 1, 24, c[2]); [t.r(x, 32, 4, 4, INK) for x in (4, w - 8)]; return t, solid(w, 16, 16)
def speaker(): t = thing(24, 56); t.box(0, 0, 24, 56, "2a2438", "4a4260", "181424"); [t.d.ellipse((x, y, x + r, y + r), fill=C(INK) + (255,)) or t.d.ellipse((x + 2, y + 2, x + r - 2, y + r - 2), fill=C("5a5270") + (255,)) or t.d.ellipse((x + r // 2 - 2, y + r // 2 - 2, x + r // 2 + 2, y + r // 2 + 2), fill=C("8a82a4") + (255,)) for x, y, r in ((6, 4, 12), (3, 18, 18), (3, 36, 18))]; return t, solid(24, 10, 44)
# the arcade
def cabinet_game(a, b, k):
    t = thing(32, 62); t.r(1, 0, 30, 62, INK); t.r(2, 1, 28, 60, a); t.r(2, 1, 3, 60, b); t.r(3, 2, 26, 8, b, True); [t.r(6 + i * 5, 4, 3, 4, "ffffff", True) for i in range(4)]; t.r(5, 13, 22, 18, INK); t.r(6, 14, 20, 16, "141a3a", True)
    if k == 0: t.r(6, 25, 20, 5, "5a3a2a", True); t.r(6, 18, 20, 7, "3a5a9a", True); t.r(9, 18, 4, 8, "ff7a5a", True); t.r(13, 20, 3, 1, "ff7a5a", True); t.r(19, 18, 4, 8, "ffe05a", True); t.r(7, 15, 8, 1, "7aff8a", True); t.r(17, 15, 8, 1, "ff5a5a", True)
    if k == 1: [t.r(8 + i * 4, 16 + j * 3, 2, 2, ["7aff8a", "5ac8ff", "ff5aa8"][j], True) for i in range(4) for j in range(3)]; t.r(15, 27, 3, 2, "ffffff", True)
    if k == 2: t.r(6, 14, 20, 7, "5a8aff", True); t.r(6, 21, 20, 9, "4a4a5a", True); t.r(15, 21, 2, 9, "ffffff", True); t.r(12, 25, 6, 4, "ff5a4a", True)
    if k == 3: [t.r(8 + (i * 5) % 16, 15 + i * 3 // 2, 3, 3, ["ff5a8a", "ffe05a", "5affc0", "8a7aff"][i % 4], True) for i in range(9)]
    t.r(1, 32, 30, 11, INK); t.r(2, 33, 28, 9, "3a3450"); t.r(2, 33, 28, 1, "6a6288"); t.r(7, 33, 2, 5, "c8ccd4"); t.r(6, 31, 4, 3, "ff5a4a"); [t.r(15 + i * 4, 35 + i % 2, 3, 2, ["5ac8ff", "ffe05a", "7aff8a"][i], True) for i in range(3)]; t.r(10, 47, 12, 10, INK); t.r(12, 49, 3, 5, "e0b040"); t.r(17, 49, 3, 5, "e0b040"); t.light(16, 24, 40, b, .85, .8); return t, solid(32, 13, 48)
def crane(c=("ff5aa8", "ffa0d0")):
    t = thing(50, 74); t.r(0, 0, 50, 74, INK); t.r(1, 1, 48, 9, c[0], True); [t.r(5 + i * 9, 3, 6, 5, ["fff0fa", "ffe05a"][i % 2], True) for i in range(5)]; t.r(1, 10, 48, 38, "f4e4ff", True); t.r(1, 10, 48, 3, "ffffff", True); t.r(23, 11, 3, 11, "8a94a4", True); t.r(19, 21, 11, 3, "6a7484", True); t.r(18, 23, 2, 6, "6a7484", True); t.r(29, 23, 2, 6, "6a7484", True)
    for i, (x, y, a) in enumerate(((3, 36, "f0a040"), (12, 38, "6ab0f0"), (21, 36, "f4f0e4"), (30, 38, "8ad070"), (38, 36, "e87a8a"), (8, 31, "c88aff"), (33, 31, "ffe05a"))): t.r(x, y, 9, 10, a, True); t.r(x + 1, y - 2, 2, 3, a, True); t.r(x + 6, y - 2, 2, 3, a, True); t.r(x + 2, y + 3, 1, 1, INK, True); t.r(x + 6, y + 3, 1, 1, INK, True)
    t.r(1, 10, 2, 38, c[1], True); t.r(47, 10, 2, 38, c[1], True); t.r(1, 48, 48, 25, c[0]); t.r(1, 48, 48, 2, c[1]); t.r(6, 53, 14, 6, "3a3450"); t.r(9, 50, 2, 6, "c8ccd4"); t.r(8, 49, 4, 3, "ff5a4a"); t.r(15, 54, 3, 3, "7aff8a", True); t.r(28, 55, 17, 14, INK); t.r(30, 57, 13, 10, "5a3a6a"); t.light(25, 34, 60, c[1], .95, .7); return t, solid(50, 20, 50)
def racer():
    t = thing(44, 70); t.r(2, 0, 40, 34, INK); t.r(3, 1, 38, 32, "c8382c"); t.r(6, 4, 32, 20, INK); t.r(7, 5, 30, 8, "6ab8ff", True); t.r(7, 13, 30, 10, "5a5a68", True); t.r(21, 13, 2, 10, "ffffff", True); t.r(9, 12, 5, 3, "4a9a5a", True); t.r(29, 11, 6, 4, "4a9a5a", True); t.r(17, 17, 8, 5, "ffe05a", True); t.r(14, 27, 16, 5, INK); t.r(16, 26, 12, 2, "8a94a4"); t.r(8, 34, 28, 34, INK); t.r(9, 40, 26, 14, "2a2a3a"); t.r(9, 40, 26, 2, "5a5a72"); t.r(9, 54, 26, 13, "3a3a4e"); t.r(11, 55, 22, 2, "6a6a86"); t.light(22, 14, 40, "8ac8ff", .8, .8); return t, solid(44, 46, 30)
def change(): t = thing(24, 50); t.box(0, 0, 24, 50, "e0b040", "ffe08a", "a87c22"); t.r(4, 4, 16, 9, "2a2438", True); t.r(6, 7, 11, 2, "ffe05a", True); t.r(5, 18, 14, 3, INK); t.r(5, 25, 14, 3, INK); t.r(6, 36, 12, 8, INK); t.r(8, 40, 6, 3, "c8ccd4"); return t, solid(24, 9, 40)
MAKE = {"plant": plant, "stool": stool, "chair": lambda: chair(back=False), "chair2": chair}

def neon(q, t, x, y, c, pad=5, k=1):
    from city import City
    w = City.width(None, t) * k; q.box(x - pad, y - pad, w + 2 * pad, 7 * k + 2 * pad, "191430", "3a3060", "0e0a1c"); q.text(t, x, y, c, True, k); q.light(x + w // 2, y + 6, 60, c, 1.0, .8)

def home():
    R = Room("home", 100, 380, 240, "wood", (.66, .60, .66), ("4a3a34", "7a6252"), ("5a3a28", "8a6040"), ("a8443c", "d8705a")); q = R.s
    R.boards(["b07a4a", "a87244", "b88252", "ac7648"], "cc9666", "855a34"); R.paint("e8dcc2", "dccdb0", "f4ead4", foot=("8a6040", "5a3a28"))
    R.window(176, 38, 44, 32, ("d8705a", "f0907a", "b0503e")); R.poster(236, 36, 24, 32, "f4efe2", "ffffff", "c8bca8", art=lambda q, x, y: (q.r(x + 4, y + 4, 16, 20, "7ab8c8"), q.r(x + 4, y + 16, 16, 8, "4a8a5a"), q.r(x + 12, y + 7, 5, 5, "ffe08a"), q.r(x + 5, y + 27, 10, 1, "8a7a60")))
    q.r(116, 44, 36, 3, "7a4c30"); q.r(116, 47, 36, 1, INK); [q.r(118 + i * 5, 36 + i % 3, 4, 8 - i % 3, c) for i, c in enumerate(("c85a4a", "3f7ac8", "e0b040", "4a9a5a"))]; q.r(142, 37, 7, 7, "b8603c"); q.r(141, 31, 9, 7, "4a8a4a"); q.r(143, 29, 4, 3, "74b45c")
    q.box(274, 34, 78, 26, "efe4cc", "fff6e2", "c4b698", "8a7a60"); [q.r(274 + i * 26, 35, 1, 24, "a89878") for i in (1, 2)]; [q.r(294 + i * 26, 50, 2, 4, "8a6a4a") for i in range(3)]; q.r(274, 62, 78, 14, "c8dce0"); [q.r(274 + i * 8, 62, 1, 14, "a4bcc4") for i in range(10)]; [q.r(274, 62 + i * 7, 78, 1, "a4bcc4") for i in range(3)]
    R.rug(170, 154, 104, 56, "e4d4b0", "4a8a86", "a89878"); q.r(222, 210, 38, END - 210, "8a8478"); [q.r(222 + i * 13, 210 + j * 10, 12, 9, "a8a294") for i in range(3) for j in range(3)]; q.r(220, 208, 42, 3, "7a4c30"); q.r(220, 208, 42, 1, "b07848")
    R.put("bed", 108, 172, bed); R.put("kitchen", 272, 120, kitchen); R.put("desk", 182, 122, desk); R.put("chair2", 204, 140); R.put("kotatsu", 192, 194, kotatsu); R.put("cushion", 172, 190, cushion, False); R.put("cushion2", 256, 190, lambda: cushion("4a8ab0", "8ac4e0"), False)
    R.put("books", 338, 184, lambda: bookshelf(38, 56)); R.put("plant", 104, 232); R.put("umbrellas", 268, 234, umbrellas); R.put("tv", 324, 226, tv)
    q.light(222, 170, 110, "ffcf8a", 1.0, .75); q.light(130, 140, 60, "ffcf8a", .55); q.light(320, 118, 80, "ffe4b0", .85, .7); q.light(342, 200, 60, "ffcf8a", .4)
    R.spot("bed", 162, 150, 24); R.spot("kitchen", 312, 128, 26); R.spot("desk", 194, 136, 18); R.save()
def tv(): t = thing(46, 38); t.box(0, 20, 46, 18, "7a4c30", "a87048", "4a2c1c"); t.r(5, 0, 36, 24, INK); t.r(7, 2, 32, 19, "24304a"); t.r(9, 4, 9, 2, "4a5e86"); t.r(9, 7, 5, 1, "4a5e86"); t.r(20, 23, 6, 2, "4a4e5a"); t.r(8, 28, 12, 5, "2a1a14"); t.r(26, 28, 12, 5, "2a1a14"); return t, solid(46, 10, 30)

def mart():
    R = Room("mart", 40, 440, 190, "tile", (.72, .75, .81), ("4a5a68", "8aa0b0"), ("7f8f9c", "c4d0d8"), ("2f9a5c", "7ae0a0"), "ffeec8"); q = R.s
    R.tiles("e6eaea", "dce2e4", "c0c8cc", "f6fafa"); R.paint("eef4f4", "e0e8ea", "ffffff", foot=("8a98a4", "5a6874"))
    q.r(40, 26, 400, 5, "2fbf6a", True); q.r(40, 31, 400, 3, "f0843a", True); q.r(40, 34, 400, 1, "b8c4cc")
    for i in range(9):                                      # the wall of fridges
        x = 74 + i * 29; q.r(x, 38, 29, 63, INK); q.r(x + 1, 39, 27, 60, "aab8c2"); q.r(x + 3, 41, 23, 50, "e4f8ff", True)
        for j in range(4):
            y = 43 + j * 12
            for k in range(5): c = [("3f7ac8", "f0a040", "4a9a5a"), ("d8402f", "f0b840", "ffffff"), ("4a9a5a", "8a5434", "e87aa0"), ("f0f4f4", "3f7ac8", "f0843a")][(i + j) % 4][k // 2]; q.r(x + 4 + k * 4, y + 1, 3, 8, c, True); q.r(x + 5 + k * 4, y, 1, 1, "8aa0b0", True); q.r(x + 4 + k * 4, y + 4, 3, 2, "ffffff", True)
            q.r(x + 3, y + 9, 23, 1, "8ea8b8", True)
        q.r(x + 25, 60, 2, 14, "5a6874"); q.r(x + 3, 92, 23, 6, "8a98a4")
    q.light(200, 104, 190, "e4f6ff", .55, .35)
    R.poster(46, 44, 22, 32, "ffe05a", "fff0a0", "c8a830", "d8402f"); R.poster(344, 42, 36, 24, "ffffff", "ffffff", "c8d0d4", art=lambda q, x, y: (q.r(x + 3, y + 3, 30, 8, "e0482f"), q.text("SALE", x + 7, y + 4, "ffffff"), q.r(x + 6, y + 14, 14, 6, "f0a040"), q.r(x + 23, y + 14, 8, 6, "4a9a5a"))); R.clock(396, 40)
    for y in (166, 214): pass
    R.put("shelf1", 86, 168, lambda: gondola(92, 3)); R.put("shelf2", 196, 168, lambda: gondola(92, 8)); R.put("shelf3", 86, 222, lambda: gondola(74, 5)); R.put("mags", 42, 220, mags)
    TOP = (("f4f6f4", "ffffff", "b8c4c8"), ("2f9a5c", "5cc486", "1f6e40", "14482a")); R.put("till", 320, 206, lambda: counter(108, *TOP, till)); R.solid(428, 440, 191, 206)
    R.put("smokes", 398, 150, lambda: smokes()); R.put("umbrellas", 222, 234, umbrellas); R.put("baskets", 252, 230, lambda: (lambda t: ([t.box(0, 12 - i * 4, 26, 12, "e0482f", "ff8a6a", "942820") for i in range(3)], [t.r(3 + k * 4, 7, 2, 6, "942820") for k in range(5)], (t, solid(26, 9, 14)))[-1])(thing(26, 24)))
    for x in (110, 220, 330): q.light(x, 150, 100, "f4fbff", .32, .7); 
    q.light(380, 190, 80, "f4fbff", .5, .7)
    R.spot("fridge", 190, 112, 30); R.spot("shelves", 150, 180, 26); R.spot("mags", 72, 190, 22); R.man("daichi", 376, 184, "down", 44); R.man("riku", 376, 184, "down", 44); R.save()
def smokes(): t = thing(40, 48); t.box(0, 0, 40, 48, "e8ecee", "ffffff", "a4b0b8"); [t.r(3 + i * 5, 4 + j * 8, 4, 6, PACK[(i * 2 + j * 3) % 9]) or t.r(3 + i * 5, 7 + j * 8, 4, 1, "ffffff") for i in range(7) for j in range(3)]; t.box(3, 30, 34, 15, "2f9a5c", "5cc486", "1f6e40"); return t, solid(40, 9, 40)

def ramen():
    R = Room("ramen", 88, 392, 262, "wood", (.76, .68, .68), ("4a2c1e", "8a5a3c"), mat=("8a2a20", "c8432f")); q = R.s
    R.tiles("8a6656", "7c5a4c", "5a4038", "a47e6a", 14, 10); R.paint("d8b888", "c8a674", "e8cca0", dado=("6a3e28", "9c6440", "4a2a1c")); R.tiled("f0e8d8", "c8bca8", "ffffff", 40, 78)
    q.r(88, 26, 304, 9, "4a2a1c"); q.r(88, 34, 304, 2, "2c1812"); q.r(96, 44, 96, 3, "7a4a2c"); q.r(96, 47, 96, 1, INK)
    for i in range(8): x = 98 + i * 12; q.r(x, 36 + i % 2, 9, 8 - i % 2, INK); q.r(x + 1, 37 + i % 2, 7, 6 - i % 2, ["c8432f", "35549a"][i % 3 == 0]); q.r(x + 1, 37 + i % 2, 7, 1, "f4f0e4")
    for i in range(7): x = 212 + i * 14; q.r(x, 38, 10, 32, INK); q.r(x + 1, 39, 8, 30, "f4ead0" if i % 3 else "f0c860"); [q.r(x + 3 + (k * 2 + i) % 3, 42 + k * 5, 4 - (k + i) % 2, 2, "3a2420") for k in range(4)]; q.r(x + 3, 63, 4, 3, "c8382c")
    q.box(320, 38, 62, 30, "2a1a16", "4e342a", "160c0a"); q.text("ラ", 330, 48, "ff8a4a", True); q.r(341, 51, 7, 1, "ff8a4a", True); q.text("メン", 351, 48, "ff8a4a", True); q.light(350, 56, 70, "ff7a3a", 1.0, .8)
    R.put("stove", 112, 118, stove); R.put("tickets", 364, 130, tickets)
    R.put("counter", 104, 162, lambda: counter(214, ("c08a54", "e8b880", "8a5a34"), ("7a4a2c", "a06a40", "4a2a1c", "2c1812"), ramen_top)); R.solid(88, 104, 147, 162); q.r(88, 131, 16, 30, "3a2018"); q.r(88, 131, 16, 13, "8a5a34"); q.r(88, 131, 16, 2, "e8b880")
    for x in (118, 152, 194, 228, 270): R.put("stool", x, 178)
    R.put("table", 102, 220, lambda: table(44, ("a87448", "d09c68", "6a4028"), two_bowls)); R.put("chair", 116, 200, lambda: chair(("8a4a30", "b87050", "5a2c1c"), False)); R.put("table2", 340, 212, lambda: table(44, ("a87448", "d09c68", "6a4028"), two_bowls)); R.put("chair", 354, 192); R.put("plant", 336, 122); R.put("sink", 262, 116, sink)
    for x in (130, 212, 294, 362): lan(q, x, 74)
    for x in (140, 214, 290): q.light(x, 156, 84, "ffb868", .6, .65)
    q.light(124, 210, 60, "ffa858", .6); q.light(362, 204, 70, "ffa858", .7)
    R.spot("order", 376, 142, 24); R.man("goro", 212, 136, "down", 56); R.save()
def lan(q, x, y): q.lantern(x, y - 10)

def laundry():
    R = Room("laundry", 60, 420, 330, "tile", (.70, .74, .81), ("3a5a72", "6a94ac"), ("6a8494", "a8c0cc"), ("3a7ac0", "8ac4f0"), "ffeec8"); q = R.s
    R.tiles("dce8ee", "a8cce0", "94b0c0", "f0f8fa"); R.paint("e8f2f6", "d8e6ec", "ffffff", foot=("7f98a8", "4a6474")); q.r(60, 72, 360, 4, "3a9ad8"); q.r(60, 77, 360, 1, "3a9ad8")
    neon(q, "AWA", 80, 38, "7ad8ff", 6, 2)
    for i in range(6): R.put("dryer1" if i in (1, 4) else "dryer", 146 + i * 30, 105, lambda i=i: dryer(i in (1, 4)), False, 43)      # in the wall, over the washers
    for i in ():
        x = 146 + i * 30; q.box(x, 32, 28, 30, "c8d8e0", "f0f8fa", "94a8b4"); q.d.ellipse((x + 5, 36, x + 22, 53), fill=C(INK)); q.d.ellipse((x + 6, 37, x + 21, 52), fill=C("6a8494")); q.d.ellipse((x + 8, 39, x + 19, 50), fill=C("f0a868" if i in (1, 4) else "3a5262")); q.r(x + 5, 56, 8, 3, "ffb060" if i in (1, 4) else "4a6474", True)
        if i in (1, 4): q.g.ellipse((x + 8, 39, x + 19, 50), fill=C("f0a868") + (255,)); q.r(x + 10, 44, 5, 4, "e9e2d2", True); q.light(x + 14, 46, 40, "ffb878", .6)
    R.poster(338, 34, 30, 36, "ffffff", "ffffff", "b8c8d0", "3a7ac0"); R.clock(384, 38)
    for i in range(6): R.put("washer1" if i in (0, 3, 4) else "washer", 144 + i * 30, 122, lambda i=i: washer(i in (0, 3, 4)))
    from city import t_vending, t_bin
    R.put("vending", 68, 124, t_vending); R.put("soap", 98, 122, lambda: soap()); R.put("folding", 170, 186, folding); R.put("cart", 284, 184, cart); R.put("bench", 74, 200, lambda: bench(74)); R.put("plant", 386, 124); R.put("bin", 398, 234, t_bin); R.put("chair2", 230, 226, lambda: chair(("f0843a", "ffb070", "b0581e"))); R.put("chair2", 252, 226); R.put("cart", 370, 176)
    for x in (110, 230, 350): q.light(x, 160, 120, "f0faff", .32, .7)
    R.spot("wash", 234, 134, 40); R.spot("bench", 126, 210, 20); R.man("tomas", 94, 199, "down", 32, "sit", 201); R.save()
def dryer(on=False):
    t = thing(28, 30); t.box(0, 0, 28, 30, "c8d8e0", "f0f8fa", "94a8b4"); t.d.ellipse((5, 4, 22, 21), fill=C(INK) + (255,)); t.d.ellipse((6, 5, 21, 20), fill=C("6a8494") + (255,)); c = C("f0a868" if on else "3a5262") + (255,); t.d.ellipse((8, 7, 19, 18), fill=c)
    if on: t.g.ellipse((8, 7, 19, 18), fill=c); t.r(10, 12, 5, 4, "e9e2d2", True); t.r(14, 9, 3, 3, "e87a6a", True); t.light(14, 14, 40, "ffb878", .6)
    t.r(5, 24, 8, 3, "ffb060" if on else "4a6474", True); return t, []
def soap(): t = thing(26, 46); t.box(0, 0, 26, 46, "f0b840", "ffe08a", "b0801e"); t.r(3, 4, 20, 18, "fff8e0", True); [t.r(5 + i * 6, 6 + j * 8, 5, 6, ["3a7ac0", "e87aa0", "4a9a5a"][(i + j) % 3], True) for i in range(3) for j in range(2)]; t.r(5, 27, 16, 3, INK); t.r(6, 35, 14, 7, INK); return t, solid(26, 9, 36)

def clinic():
    R = Room("clinic", 76, 404, 150, "tile", (.76, .80, .80), ("3a5a52", "7aa498"), ("8aa49a", "c4dcd2"), ("2a9a62", "7ae0b0"), "ffeec8"); q = R.s
    R.tiles("e4f0ea", "d4e6de", "b8ccc4", "f6fffa"); R.paint("f0f8f4", "e2eee8", "ffffff", dado=("cfe6da", "a8d0bc", "b8d4c6"), foot=("8aa49a", "5a746a"))
    q.box(92, 36, 34, 34, "f4fffa", "ffffff", "b8d0c4"); q.r(105, 40, 8, 26, "3dbf7a", True); q.r(96, 49, 26, 8, "3dbf7a", True); q.light(109, 54, 56, "8affc0", .6)
    R.poster(140, 36, 26, 36, "ffffff", "ffffff", "b8c8c0", "2a9a62"); R.clock(180, 38)
    R.poster(268, 34, 26, 38, "ffffff", "ffffff", "c8d0cc", art=lambda q, x, y: (q.r(x + 9, y + 4, 8, 8, INK), q.r(x + 11, y + 6, 6, 1, "ffffff"), q.r(x + 11, y + 9, 6, 1, "ffffff"), [q.r(x + 6 + i * 6, y + 16, 3, 3, INK) for i in range(3)], [q.r(x + 5 + i * 5, y + 23, 2, 2, INK) for i in range(4)], [q.r(x + 5 + i * 4, y + 29, 1, 1, INK) for i in range(5)]))
    R.poster(302, 34, 28, 38, "f4efe2", "ffffff", "c8bca8", art=lambda q, x, y: (q.r(x + 11, y + 4, 6, 6, "e0a080"), q.r(x + 8, y + 11, 12, 12, "e0a080"), q.r(x + 10, y + 13, 3, 6, "c84a4a"), q.r(x + 15, y + 13, 3, 5, "c84a4a"), q.r(x + 9, y + 23, 4, 11, "e0a080"), q.r(x + 15, y + 23, 4, 11, "e0a080"))); R.window(346, 40, 36, 26, ("a8d8c8", "ccf0e4", "84b8a8"), frame=("8aa49a", "c4dcd2"))
    R.put("bench1", 86, 124, lambda: bench(66, ("3dae7a", "7ae0b0", "257a52"))); R.put("mag", 94, 168, lambda: table(36, ("e4d8c4", "fff4e0", "b4a48c"), lambda t: (t.r(5, 4, 11, 8, "e87a8a"), t.r(7, 6, 7, 1, "ffffff"), t.r(19, 6, 11, 7, "5a9ad0"), t.r(21, 8, 6, 1, "ffffff")))); R.put("screen", 186, 140, screen)
    R.put("cabinet", 252, 122, cabinet); R.put("docdesk", 262, 172, docdesk); R.put("couch", 358, 188, couch); R.put("scale", 312, 124, scale); R.put("plant", 80, 234); R.put("stool", 296, 194, lambda: stool(("3dae7a", "7ae0b0", "257a52"))); R.put("screen", 186, 236)
    for x in (120, 220, 330): q.light(x, 160, 116, "f0fff8", .26, .7)
    R.spot("wait", 118, 134, 24); R.spot("exam", 346, 176, 20); R.man("seiji", 300, 148, "down", 44); R.save()

def koban():
    R = Room("koban", 142, 338, 214, "tile", (.76, .76, .82), ("2f3a52", "5a6c94"), ("5a6472", "98a4b4"), ("2f4a8a", "5a7ccc"), "ffeec8"); q = R.s
    R.tiles("b4b8bc", "a8acb2", "8a8e96", "c8ccd0"); R.paint("d8d8d0", "ccccc4", "e8e8e0", dado=("8a94a4", "b0bac8", "78828f"), foot=("4a5260", "2e343e"))
    # the map of the district
    q.box(152, 32, 74, 44, "e4ecd8", "f8fff0", "a8b898"); q.r(153, 50, 72, 6, "f4f4f0"); q.r(178, 33, 5, 42, "f4f4f0"); q.r(206, 33, 4, 42, "f4f4f0"); q.r(154, 66, 71, 5, "8ac4e0"); [q.r(a, b, w, 7, c) for a, b, w, c in ((156, 36, 9, "e8c890"), (168, 36, 8, "e8b0a0"), (186, 36, 8, "e8c890"), (196, 36, 8, "c8b0d8"), (213, 36, 9, "8ac070"), (156, 58, 10, "e8b0a0"), (168, 58, 8, "e8c890"), (186, 58, 17, "e8c890"), (213, 58, 9, "e8b0a0"))]; q.r(190, 48, 5, 5, "e0382c")
    R.clock(236, 34); [R.poster(262 + i * 22, 34, 19, 26, c, "ffffff", "b8b0a0", l) for i, (c, l) in enumerate((("f4efe2", "8a4a3a"), ("ffe9a0", "3a4a6a"), ("dce8f4", "8a4a3a")))]; q.d.ellipse((237, 58, 253, 74), fill=C("a87c22")); q.d.ellipse((238, 59, 252, 73), fill=C("f2c14a")); q.r(244, 62, 3, 8, "a87c22"); q.r(241, 65, 9, 2, "a87c22")
    R.put("lockers", 290, 120, lockers); R.put("desk", 196, 164, koban_desk); R.put("chair", 206, 190); R.put("chair", 244, 190); R.put("files", 146, 122, lambda: files()); R.put("umbrellas", 318, 232, umbrellas); R.put("cone", 146, 232, lambda: __import__("city").t_cone()); R.put("plant", 312, 160)
    q.light(238, 150, 120, "fff0d0", .8, .75); q.light(214, 210, 70, "ffe8c0", .5); q.r(300, 27, 14, 6, "ff4a3a", True); q.light(307, 34, 44, "ff5a48", .7)
    R.spot("map", 188, 114, 20); R.man("daigo", 240, 138, "down", 54); R.save()
def files(): t = thing(34, 52); [t.box(0, j * 17, 34, 18, "9aa4b0", "c8d0d8", "6a7480") or t.r(12, 7 + j * 17, 10, 3, "4a5260") or t.r(5, 4 + j * 17, 8, 3, "f4f0e4") for j in range(3)]; return t, solid(34, 10, 40)

def sento():
    R = Room("sento", 74, 406, 150, "wood", (.64, .57, .60), ("4a3224", "8a6446"), mat=("27408a", "5a7ccc")); q = R.s
    R.boards(["b8864e", "b07e48", "c08e56", "b4824a"], "d8a870", "8a5e34"); R.paint("efe4cc", "e2d4b6", "fff6e0", dado=("7a4a2c", "a87048", "5a3420"), foot=("5a3420", "2c1812"))
    q.r(74, 26, 332, 7, "5a3420"); [q.r(x, 26, 5, 78, "6a4028") or q.r(x, 26, 1, 78, "9c6440") for x in (74, 158, 282, 401)]
    # the painted wall: a mountain over the sea
    q.box(84, 37, 70, 36, "6ab0dc", "a8dcf4", "4a88b4"); q.r(85, 60, 68, 12, "2f6aa4"); [q.r(112 + i - (i * 1), 42 + i, 1, 1, "ffffff") for i in range(1)]
    for i in range(19): w = 4 + i * 2; q.r(119 - w // 2, 42 + i, w, 1, "f4f8ff" if i < 6 or (i < 9 and i % 2) else "4a6ab4")
    [q.r(88 + i * 11, 62 + i % 3 * 3, 7, 1, "a8dcf4") for i in range(6)]; q.r(92, 56, 8, 5, "2f6a4a"); q.r(140, 54, 10, 7, "2f6a4a")
    for x, c in ((172, ("27408a", "4a6cba", "182a5e")), (296, ("b8343c", "e8646a", "7a2028"))):          # men, women
        q.r(x, 36, 46, 68, "2c1812"); q.r(x + 2, 38, 42, 66, "f0c890", True); q.r(x + 2, 38, 42, 66, "e8b878"); q.r(x - 3, 40, 52, 2, "c48a5a")
        for i in range(4): q.r(x + 2 + i * 11, 42, 10, 40, c[0]); q.r(x + 2 + i * 11, 42, 10, 1, c[1]); q.r(x + 11 + i * 11, 42, 1, 40, c[2]); q.r(x + 4 + i * 11, 42, 1, 40, c[1])
        q.d.ellipse((x + 14, 50, x + 31, 67), fill=C("f4efe2")); q.r(x + 18, 60, 10, 3, c[0]); [q.r(x + 19 + i * 3, 53 + i % 2, 1, 5, c[0]) for i in range(3)]; q.light(x + 23, 100, 50, "ffd8a0", .8, .6)
    R.clock(251, 38); q.box(228, 60, 46, 14, "f4efe2", "ffffff", "c8bca8"); [q.r(232, 64 + i * 4, 30 - i * 9, 1, INK) for i in range(2)]; R.poster(360, 38, 30, 34, "ffe9c0", "fff8e0", "c8a870", "b8343c")
    R.rug(190, 168, 130, 44, "c8b070", "a88c50", "8a7040")
    [q.r(192, y, 126, 1, "d8c488") for y in range(172, 210, 4)]; q.r(254, 169, 2, 42, "4a6a4a")
    R.put("high", 224, 146, highdesk); R.put("shoes", 78, 122, shoes); R.put("milk", 368, 126, milk); R.put("massage", 366, 206, massage); R.put("baskets", 82, 216, baskets); R.put("bench1", 226, 196, lambda: bench(62, ("a86a40", "d09a68", "7a4a2c"))); R.put("plant", 344, 122); R.put("fan", 336, 206, lambda: fan())
    for x in (130, 256, 370): q.light(x, 170, 110, "ffd090", .75, .7)
    R.spot("bath", 319, 114, 20); R.spot("milk", 383, 136, 20); R.man("fumio", 256, 122, "down", 50); R.save()
def fan(): t = thing(22, 48); t.r(10, 20, 3, 24, INK); t.r(11, 20, 1, 24, "8a94a4"); t.r(4, 42, 15, 6, INK); t.r(5, 43, 13, 3, "4a72b0"); t.d.ellipse((0, 0, 21, 21), fill=C(INK) + (255,)); t.d.ellipse((1, 1, 20, 20), fill=C("c8dce8") + (255,)); t.d.ellipse((4, 4, 17, 17), fill=C("7ab0d0") + (255,)); t.r(9, 9, 4, 4, "f4f8fa"); return t, solid(22, 6, 30)

def karaoke():
    R = Room("karaoke", 66, 414, 246, "soft", (.86, .76, .96), ("3a1f5a", "7a4ab0"), ("2a1a3a", "5a3a7a"), ("b03a8a", "ff8ad0"), "ffb0e0"); q = R.s
    R.carpet("3a2458", "322050", ["7a4ab0", "b03a8a", "3f6ab0", "c88a3a"]); R.paint("4a2a6a", "42245e", "5a3680", rows=0, dado=("2f1a48", "8a4ab0", "24123a"), foot=("8a4ab0", "1c1030"))
    q.r(66, 74, 348, 2, "ff6ab0", True); q.r(66, 28, 348, 1, "6ae0ff", True); neon(q, "NIJI", 88, 38, "ffd45a", 6, 2)
    for i, c in enumerate(("ff6ab0", "ffd45a", "6ae0c0", "6aa8ff", "c88aff")):             # a rainbow
        e = (146 + i * 3, 36 + i * 3, 186 - i * 3, 76 - i * 3); q.d.arc(e, 180, 360, fill=C(c), width=2); q.g.arc(e, 180, 360, fill=C(c) + (255,), width=2)
    q.light(166, 56, 50, "ffb0e0", .8, .8)
    for i, c in enumerate(("ff6ab0", "6ae0ff", "ffd45a")):                                      # the rooms to sing in
        x = 196 + i * 50; q.r(x, 36, 38, 68, INK); q.r(x + 1, 37, 36, 67, "6a3a8a"); q.r(x + 1, 37, 36, 2, "9a6ac0"); q.r(x + 7, 44, 24, 30, INK); q.r(x + 8, 45, 22, 28, c, True); q.r(x + 8, 45, 22, 6, "ffffff", True) if i == 9 else None; q.r(x + 12, 60, 5, 13, "2a1a3a", True); q.r(x + 12, 56, 4, 4, "2a1a3a", True); q.r(x + 20, 62, 5, 11, "2a1a3a", True); q.r(x + 20, 58, 4, 4, "2a1a3a", True); q.r(x + 16, 63, 3, 2, "2a1a3a", True); q.r(x + 31, 80, 3, 6, "e0b040"); [q.r(x + 14 + k * 4, 40, 2, 2, "ffffff", True) for k in range(i + 1)]; q.light(x + 19, 100, 56, c, .9, .6)
    R.put("desk", 86, 164, lambda: counter(84, ("6a4a9a", "a07ad0", "4a2f6a"), ("3a2458", "5a3a80", "24123a", "160a26"), kara_top)); R.solid(66, 86, 149, 164); q.r(66, 131, 20, 32, "24123a"); q.r(66, 131, 20, 13, "6a4a9a"); q.r(66, 131, 20, 2, "a07ad0")
    R.put("drinks", 346, 128, drinkbar); R.put("sofa", 326, 200, sofa); R.put("table", 336, 228, lambda: table(46, ("3a2a5a", "6e5498", "24123a"), lambda t: (t.r(8, 4, 6, 8, "f0a040"), t.r(8, 4, 6, 1, "ffffff"), t.r(22, 7, 13, 4, "c8ccd4"), t.r(34, 6, 5, 6, "2a2438")))); R.put("speaker", 70, 226, speaker); R.put("plant", 312, 122); R.put("speaker", 168, 122, solid=False) if False else None
    q.light(128, 140, 70, "ffa0e0", .8, .7); q.light(240, 176, 120, "c88aff", .7, .7); q.light(364, 206, 70, "ff8ad0", .7, .7); q.light(110, 206, 70, "6aa8ff", .5)
    R.spot("room", 246, 114, 64); R.spot("drinks", 377, 138, 24); R.man("leo", 128, 138, "down", 48); R.save()

def arcade():
    R = Room("arcade", 48, 432, 236, "soft", (.80, .74, 1.0), ("2a1f5a", "5a4ac0"), ("1c1430", "4a3a80"), ("ff5aa8", "ffa0d0"), "c88aff"); q = R.s
    R.carpet("241c48", "1e1740", ["ff5aa8", "4ae0ff", "ffe05a", "7aff8a", "8a6aff"], 190); R.paint("2c2058", "261b4e", "382a6c", foot=("ff5aa8", "120c26"))
    q.r(48, 28, 384, 2, "4ae0ff", True); q.r(48, 32, 384, 1, "ff5aa8", True); neon(q, "PIXEL DEN", 206, 40, "ff7ac0", 5); [q.r(60 + i * 12, 24, 4, 3, ["ffe05a", "ff5aa8", "4ae0ff", "7aff8a"][i % 4], True) for i in range(31)]
    for x, k in ((66, 0), (92, 1), (300, 2), (326, 0), (352, 1)): q.r(x, 40, 20, 14, INK); q.r(x + 1, 41, 18, 12, ["3a5a9a", "8a3a7a", "3a8a7a"][k]); q.r(x + 6, 43, 8, 8, ["ffe05a", "4ae0ff", "ff7a5a"][k]); q.r(x + 8, 45, 1, 1, INK); q.r(x + 11, 45, 1, 1, INK)
    for i, (a, b, k) in enumerate((("8a2a5a", "ff5aa8", 0), ("2a5a8a", "4ae0ff", 1), ("8a6a1a", "ffe05a", 3), ("2a6a3a", "7aff8a", 0), ("5a2a8a", "b07aff", 1), ("8a3a1a", "ff8a4a", 3))): R.put("game%d" % i, 58 + i * 34, 126, lambda a=a, b=b, k=k: cabinet_game(a, b, k))
    for x in (66, 100, 134, 168, 202, 236): R.put("stool", x + 0, 142, lambda: stool(("5a4ac0", "8a7af0", "3a2a8a")))
    R.put("crane1", 314, 132, crane); R.put("crane2", 370, 132, lambda: crane(("4a9ae0", "a0d8ff"))); R.put("racer1", 58, 220, racer); R.put("racer2", 108, 220, racer); R.put("change", 284, 122, change); R.put("prizes", 344, 214, lambda: counter(80, ("5a4a9a", "8a7ad0", "3a2a6a"), ("2a1f4a", "4a3a80", "1c1236", "0e081c"), prizes)); R.solid(424, 432, 199, 214)
    q.light(170, 170, 130, "8a7aff", .6, .7); q.light(384, 200, 80, "ff9ad0", .8, .7); q.light(260, 200, 90, "4ac0ff", .45)
    R.spot("fight", 160, 148, 64); R.spot("crane", 366, 142, 40); R.man("mikio", 384, 190, "down", 46); R.save()
def prizes(t): [t.r(6 + i * 14, 2, 10, 9, c) or t.r(7 + i * 14, 0, 2, 3, c) or t.r(13 + i * 14, 0, 2, 3, c) or t.r(8 + i * 14, 5, 1, 1, INK) or t.r(13 + i * 14, 5, 1, 1, INK) for i, c in enumerate(("f0a040", "6ab0f0", "f4f0e4", "e87a8a"))]; t.r(64, 3, 10, 9, INK); t.r(65, 4, 8, 7, "ffe05a", True)

# ---- what she carries at work, and what stands about for it (12 to 18 wide, its foot at the bottom)
def items():
    o = {}
    def it(n, w, h, f): t = thing(w, h); f(t); o[n] = (t, [])
    def basket(cloth, hi, wet=False): return lambda t: (t.r(1, 0, 16, 7, INK), t.r(2, 1, 14, 6, cloth), t.r(3, 1, 5, 2, hi), t.r(10, 2, 4, 2, hi), t.r(0, 5, 18, 8, INK), t.r(1, 6, 16, 6, "e4eaee"), [t.r(2 + i * 3, 7, 2, 4, "b4c0c8") for i in range(5)], [t.r(3 + i * 5, 12, 1, 1, "6ab8f0") for i in range(3)] if wet else None)
    it("basket_dirty", 18, 13, basket("a89878", "8a7a5c")); it("basket_wet", 18, 13, basket("5a8ac0", "8ab8e4", True)); it("basket_dry", 18, 13, basket("f4f0e4", "ffffff"))
    it("parcel", 15, 12, lambda t: (t.box(0, 0, 15, 12, "e8c890", "f8e0b0", "b89860"), t.r(6, 1, 2, 10, "c8483a"), t.r(1, 5, 13, 1, "c8483a")))
    it("goods", 16, 13, lambda t: (t.r(3, 0, 4, 7, "d8402f"), t.r(8, 1, 5, 6, "3f7ac8"), t.r(0, 5, 16, 8, INK), t.r(1, 6, 14, 6, "2fbf6a"), t.r(1, 6, 14, 1, "7ae0a0"), t.r(1, 9, 14, 1, "1f8a4a")))
    it("bag", 13, 14, lambda t: (t.r(4, 0, 5, 3, INK), t.r(5, 1, 3, 2, "f4f6f4"), t.box(0, 2, 13, 12, "f4f6f4", "ffffff", "c0c8c4"), t.r(3, 6, 7, 4, "2f9a5c")))
    def bowl(full): return lambda t: (t.r(0, 2, 15, 6, INK), t.r(2, 7, 11, 3, INK), t.r(1, 3, 13, 4, "c8432f"), t.r(3, 7, 9, 2, "8a2a20"), t.r(1, 1, 13, 3, INK), t.r(2, 1, 11, 2, "e8b060" if full else "6a2a20"), (t.r(4, 0, 3, 2, "f8e4a8"), t.r(9, 1, 2, 1, "5a9a4a"), t.r(7, 1, 2, 1, "f4f0e4")) if full else None)
    it("bowl", 15, 10, bowl(True)); it("bowl_empty", 15, 10, bowl(False))
    def plate(full): return lambda t: (t.r(0, 4, 17, 4, INK), t.r(1, 5, 15, 2, "f4f4f0"), t.r(3, 7, 11, 1, "c0c4c8"), (t.r(3, 1, 7, 5, INK), t.r(4, 2, 5, 3, "f0b840"), t.r(5, 2, 3, 1, "d8402f"), t.r(11, 3, 4, 2, "5a9a4a")) if full else t.r(5, 5, 6, 1, "b87a4a"))
    it("plate", 17, 8, plate(True)); it("plate_empty", 17, 8, plate(False))
    it("glass", 8, 12, lambda t: (t.r(0, 0, 8, 12, INK), t.r(1, 1, 6, 10, "d8ecf8"), t.r(1, 4, 6, 7, "e8a83a"), t.r(1, 3, 6, 2, "fff6dc"), t.r(1, 5, 1, 5, "ffd88a")))
    it("card_box", 20, 16, lambda t: (t.box(0, 0, 20, 16, "c09460", "dcb484", "94683c"), t.r(9, 1, 2, 6, "e8d8b0"), t.r(3, 9, 6, 3, "8a5a34")))
    return o
def pack_items():
    from city import pack, OUT
    json.dump(pack(items(), f"{OUT}/items"), open(f"{OUT}/items.json", "w"))

ALL = [home, mart, ramen, laundry, clinic, koban, sento, karaoke, arcade]
def build():
    for f in ALL: f()
    pack_items()
if __name__ == "__main__":
    import sys
    build()
