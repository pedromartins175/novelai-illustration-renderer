"""Lantern Street 2D: the whole street, drawn by script. `python3 city.py` writes ../data (pictures and city.json).
Measures are pixels of the picture. A thing stands at (x, y) on the ground and at the height z; it is seen at (x, y - z).
The houses stand in one row: their fronts at y = B, their roofs DEEP to the back. What is solid is a box: x0, x1, y0, y1, z0, z1, floor."""
import json, os, random
import numpy as np
from PIL import Image
from pencil import Scene, C
import people
B, DEEP, H = 330, 66, 500
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")

class City(Scene):
    def ramen(s):
        x, w = -14, 142; s.roof(x, 0, w, 66, "8f8078", "b3a298", "76695f")
        s.r(x, 66, w, 80, "d9c3a0"); 
        for i in range(0, w, 14): s.r(x + i, 66, 1, 36, "c2aa86")
        s.r(x, 66, w, 3, "a58c6c"); s.r(x + w - 3, 66, 3, 80, "6e4a30"); s.shade(x, 66, w, 2)
        for wx, l in ((10, True), (50, False), (90, True)): s.window(wx, 75, 24, 17, l)
        # the big board
        s.box(4, 98, 116, 14, "a8322a", "d85240", "7c2024"); s.text("KUMO RAMEN", 37, 101, "ffe6b0", True)
        s.r(4, 112, 116, 34, "4f3020"); s.r(4, 112, 116, 1, "2c1a16")
        s.r(8, 115, 46, 21, "f7c46a", True); s.r(8, 115, 46, 3, "ffe7a8", True)      # the counter seen through the glass
        for i in range(5): s.r(12 + i*8, 128, 6, 3, ["d8402f", "e9e2d2"][i % 2], True); s.r(11 + i*8, 127, 8, 1, "8a4a2a", True)
        s.r(8, 131, 46, 5, "8a4f2c", True); s.r(30, 115, 1, 21, "3b2218"); s.r(8, 136, 46, 10, "6b4028"); s.r(8, 136, 46, 1, "8d5a38")
        for i in range(8, 54, 6): s.r(i, 137, 1, 9, "57331f")
        s.r(64, 113, 36, 33, "2c1a16"); s.r(66, 115, 32, 31, "eeb060", True); s.r(66, 124, 32, 22, "c98444", True); s.r(81, 115, 2, 31, "4f3020")
        for i, ch in enumerate("ラーメン"):
            nx = 62 + i * 10; s.r(nx, 112, 9, 15, "c63a30"); s.r(nx, 112, 9, 1, "e86450"); s.r(nx + 8, 112, 1, 15, "93282a"); s.text(ch, nx + 1, 116, "fff0d8")
        s.lantern(106, 117)
        s.door_light(64, 146, 36, "ffb45e", 1.1); s.light(30, 146, 50, "ffb45e", .7, .5)
    def bar(s):
        x, w = 152, 150; s.roof(x, -6, w, 66, "6e7488", "9298ac", "5a6074")
        s.r(x, 60, w, 86, "2f4683"); 
        for yy in range(64, 104, 5): s.r(x, yy, w, 1, "283c72")
        for i in range(60):
            bx, by = x + s.rnd.randrange(w - 6), 62 + 5 * s.rnd.randrange(8); s.r(bx, by, 1, 3, "283c72")
        s.r(x, 60, w, 3, "4a66ac"); s.r(x, 60, 2, 86, "3b569a"); s.r(x + w - 3, 60, 3, 86, "1f2d58"); s.shade(x, 60, w, 1)
        s.window(166, 70, 20, 15, True, "8fb8ff"); s.window(268, 70, 20, 15, False)
        # the neon
        s.box(194, 65, 66, 27, "191c36", "343a66", "10122a")
        for a, b in (("2c62e8", 1), ("a8d8ff", 0)): s.text("BLUE", 205 + b, 69 + b, a, True); s.text("HOUR", 230 + b, 69 + b, a, True)
        s.r(200, 80, 54, 1, "ff6aa8", True); s.r(222, 82, 9, 1, "ffd27a", True); s.r(223, 83, 7, 1, "ffd27a", True); s.r(224, 84, 5, 1, "ffd27a", True); s.r(226, 85, 1, 3, "ffd27a", True); s.r(224, 88, 5, 1, "ffd27a", True)
        s.light(227, 88, 78, "4a86ff", 1.15, .8)
        # little tiled eaves, then the wooden front
        for yy, c in ((97, "59607a"), (99, "4c5269"), (101, "424860"), (103, "363b52")): s.r(x - 3, yy, w + 6, 2, c)
        for i in range(x - 3, x + w + 3, 6): s.r(i, 97, 1, 8, "2c3048"); s.r(i + 1, 97, 2, 1, "7c84a0")
        s.r(x - 3, 105, w + 6, 1, "1c1826")
        s.r(x + 2, 106, w - 5, 40, "5e3a26")
        for i in range(x + 6, x + w - 4, 7): s.r(i, 106, 1, 40, "4a2c1e"); s.r(i + 1, 106, 1, 40, "6f4830")
        s.shade(x + 2, 106, w - 5, 4)
        s.r(160, 112, 44, 22, "2c1a16")                                                    # lattice window
        s.r(162, 114, 40, 18, "f0a24e", True); s.r(162, 114, 40, 5, "ffd286", True)
        for i, c in enumerate(["7a3a24", "3d6a4a", "8a4a2a", "2f4a72", "7a3a24", "a87c2a", "3d6a4a"]): s.r(165 + i*5, 122, 3, 7, c, True); s.r(166 + i*5, 120, 1, 2, c, True)
        s.r(162, 129, 40, 3, "7a4426", True)
        for i in range(166, 202, 6): s.r(i, 114, 1, 18, "3c2418")
        s.r(210, 108, 38, 38, "2c1a16"); s.r(212, 110, 34, 36, "e89a4a", True); s.r(212, 128, 34, 18, "b8703a", True); s.r(228, 110, 2, 36, "4a2c1e"); s.r(212, 136, 34, 1, "4a2c1e")
        for i in range(4):                                                                 # the curtain over the door
            nx = 210 + i * 10; s.r(nx, 109, 9, 17, "33509c"); s.r(nx, 109, 9, 1, "5a7ccc"); s.r(nx + 8, 109, 1, 17, "22366e"); s.r(nx, 125, 9, 1, "22366e")
        s.r(207, 108, 45, 1, "a87a4a")
        s.r(224, 113, 11, 9, "f0ead8"); s.text("酒", 226, 114, "33509c")
        s.lantern(254, 114); s.lantern(268, 114)
        pass
        s.door_light(210, 146, 38, "ffa65a", 1.1); s.light(182, 146, 46, "ffa65a", .6, .5)
    def books(s):
        x, w = 326, 170; s.roof(x, -44, w, 66, "7c8a7c", "a0ae9c", "667466")
        s.r(x, 22, w, 124, "4f8f68")
        for yy in range(26, 100, 6): s.r(x, yy, w, 1, "458060")
        s.r(x, 22, w, 3, "78b48c"); s.r(x, 22, 2, 124, "68a880"); s.shade(x, 22, w, 1)
        for wy, ls in ((33, (0, 1, 0)), (68, (1, 0, 0))):
            for i, l in enumerate(ls): s.window(342 + i * 46, wy, 26, 19, bool(l), "ffdf9a")
        for i in (342, 388):                                                               # flower boxes
            s.r(i - 3, 90, 32, 5, "7a4a30"); s.r(i - 3, 90, 32, 1, "9c6444")
            for j in range(0, 30, 3): s.r(i - 2 + j, 87 + j % 2, 3, 3, ["3f7a3e", "5a9a4a"][j % 2]); s.p(i - 1 + j, 87, ["f07a8a", "ffe08a"][j // 3 % 2])
        s.box(334, 99, 160, 14, "f0e6cc", "fffaea", "bfb091"); s.text("TANUKI BOOKS", 386, 102, "3a5a42"); s.r(372, 103, 8, 6, "7a4a30"); s.r(376, 103, 1, 6, "f0e6cc"); s.light(410, 104, 50, "ffe8b8", .55, .8)
        for i in range(0, 160, 10):                                                        # striped awning
            c = ("3f7a56", "356848") if i // 10 % 2 else ("f0e6cc", "cfc4a8"); s.r(334 + i, 113, 10, 9, c[0]); s.r(334 + i, 119, 10, 3, c[1]); s.r(336 + i, 122, 6, 1, c[1])
        s.r(334, 123, 160, 23, "3a2a24"); s.r(338, 124, 56, 17, "ffdc92", True)
        for i in range(338, 394): 
            if s.rnd.random() < .8: h = s.rnd.randrange(4, 7); s.r(i, 131 - h, 1, h, s.rnd.choice(["b8483a", "3f6aa0", "e0b040", "5a8a5a", "7a4a7a", "efe6d2"]), True); s.r(i, 140 - h, 1, h, s.rnd.choice(["b8483a", "3f6aa0", "e0b040", "5a8a5a", "7a4a7a", "efe6d2"]), True)
        s.r(338, 131, 56, 1, "7a4a30"); s.r(338, 140, 56, 1, "7a4a30"); s.r(365, 124, 2, 17, "3a2a24"); s.r(334, 141, 64, 5, "5a4034")
        s.r(402, 123, 26, 23, "2a1c1a"); s.r(404, 124, 22, 22, "8a5a3a"); s.r(407, 126, 16, 13, "ffdc92", True); s.r(421, 141, 2, 2, "e0b040"); s.r(415, 126, 1, 13, "8a5a3a")
        s.light(366, 146, 58, "ffd48a", .8, .5); s.light(415, 146, 34, "ffd48a", .5, .5)
    # ---- the other houses: one way to build them, each with its own ground floor (0, 0 is the foot of the front, to the left)
    def house(s, w, h, wall, roof, name, board, awn, ground, rnd, windows="", ladder=False, style="band"):
        c, hi, lo = wall; s.roof(0, -h - DEEP, w, DEEP, *roof); s.r(0, -h, w, h, c)
        if style == "band":
            for y in range(-h + 5, -48, 6): s.r(0, y, w, 1, lo)
        elif style == "tile":
            for j, y in enumerate(range(-h + 3, -48, 5)):
                s.r(0, y, w, 1, lo)
                for x in range(3 + j % 2 * 5, w, 10): s.r(x, y, 1, 5, lo)
        elif style == "post":
            for x in range(8, w, 18): s.r(x, -h, 2, h, lo)
        for _ in range(w * h // 260 if h > 60 else 0): s.r(rnd.randrange(2, w - 5), rnd.randrange(-h + 4, -50), 3, 1, rnd.choice([hi, lo]))
        s.r(0, -h, w, 3, hi); s.r(0, -h, 2, h, hi); s.r(w - 3, -h, 3, h, lo); s.shade(0, -h, w, 1)
        n = (h - 46) // 34; x0 = 20 if ladder else 10; sp = w - x0 - 8; k = max(2, sp // 42); step = sp // k
        for f in range(n):
            y = -71 - 34 * f
            if style == "tile" and f: s.r(0, y + 26, w, 2, hi); s.r(0, y + 28, w, 1, lo)
            for i in range(k):
                x = x0 + i * step + (step - 24) // 2; ch = windows[(f * k + i) % len(windows)] if windows else rnd.choice("1000100")
                if ch == "b":                                         # a balcony
                    s.window(x, y - 3, 24, 21, rnd.random() < .35); s.r(x - 5, y + 9, 34, 13, "1c1826"); s.r(x - 4, y + 10, 32, 11, hi); s.r(x - 4, y + 10, 32, 1, "f3ead6"); 
                    for q in range(x - 1, x + 28, 4): s.r(q, y + 12, 2, 8, c)
                    if rnd.random() < .5: s.r(x + 2, y + 6, 8, 9, rnd.choice(["e9e2d2", "5f86b8", "c85a4a", "e0b040"])); s.r(x + 12, y + 6, 7, 7, "e9e2d2")
                elif ch != ".": s.window(x, y, 24, 17, ch == "1", rnd.choice(["ffd98a", "ffdf9a", "ffcf80", "cfe6ff"]))
        bx, bw = x0 - 4, w - x0 - 2
        if board:
            bc, bh, bl, tc, neon = board
            s.box(bx, -47, bw, 14, bc, bh, bl); tw = s.width(name); tx = bx + (bw - tw) // 2
            if neon: s.text(name, tx + 1, -44, neon, True); s.light(bx + bw // 2, -36, 62, neon, .8, .8)
            s.text(name, tx, -44, tc, bool(neon))
            if not neon: s.light(bx + bw // 2, -42, 50, "ffe8b8", .5, .8)
        if awn:
            for i in range(0, bw, 10):
                a = awn[:2] if i // 10 % 2 else awn[2:]; q = min(10, bw - i); s.r(bx + i, -33, q, 9, a[0]); s.r(bx + i, -27, q, 3, a[1]); s.r(bx + i + 2, -24, max(0, q - 4), 1, a[1])
        ground(bx, bw)
        if ladder: s.ladder(4, -h, h)
    def width(s, t):
        from pencil import GLYPH
        return sum(len(GLYPH[c][0]) + 1 for c in t) - 1
    # ---- ground floors: x, w is the room there is between the ladder and the corner; 24 high under the awning
    def glass(s, x, y, w, h, c, top, frame="3a2a24"): s.r(x - 1, y - 1, w + 2, h + 2, frame); s.r(x, y, w, h, c, True); s.r(x, y, w, 2, top, True)
    def front(s, x, w, base="3a2a24", foot="5a4034"): s.r(x, -24, w, 24, base); s.r(x, -5, w, 5, foot); s.r(x, -5, w, 1, "7a5a48")
    def at_door(s, x): s.doors = getattr(s, "doors", []) + [s.ox + x]            # (where one goes in)
    def door(s, x, c="8a5a3a", light="ffdc92", w=24): s.at_door(x + w // 2); s.r(x - 1, -24, w + 2, 24, "2a1c1a"); s.r(x, -23, w, 23, c); s.r(x + 3, -21, w - 6, 13, light, True); s.r(x + w - 5, -6, 2, 2, "e0b040"); s.r(x + w // 2, -21, 1, 13, c); s.light(x + w // 2, 0, 38, light, .55, .5)
    def slide(s, x, light="eaf6ff", w=34, frame="8a94a4"): s.at_door(x + w // 2); s.r(x - 1, -24, w + 2, 24, frame); s.r(x, -23, w, 23, light, True); s.r(x, -8, w, 8, "c8d6de", True); s.r(x + w // 2 - 1, -23, 2, 23, frame); s.r(x + 3, -14, 1, 6, frame); s.light(x + w // 2, 0, 46, light, .7, .5)
    def shutter(s, x, w):
        s.r(x, -24, w, 24, "2a2630")
        for y in range(-23, -1, 3): s.r(x + 2, y, w - 4, 2, "8d929c"); s.r(x + 2, y + 2, w - 4, 1, "666b78")
        s.r(x + w // 2 - 9, -15, 18, 9, "f0e6cc"); s.r(x + w // 2 - 6, -13, 12, 1, "8a4a3a"); s.r(x + w // 2 - 6, -10, 8, 1, "8a4a3a")
    def noren(s, x, n, c, hi, lo, mark=None):
        s.r(x - 2, -25, n * 9 + 3, 1, "a87a4a")
        for i in range(n): s.r(x + i * 9, -24, 8, 13, c); s.r(x + i * 9, -24, 8, 1, hi); s.r(x + i * 9 + 7, -24, 1, 13, lo)
        if mark: s.r(x + n * 9 // 2 - 4, -20, 7, 5, mark)
    def g_records(s, x, w):
        s.front(x, w, "26303a", "3a4652"); s.glass(x + 5, -22, w - 40, 16, "ffe2a0", "fff2c8")
        for i in range(x + 7, x + w - 43, 8):
            c = s.rnd.choice(["d8402f", "2f6ab0", "e0b040", "4a9a6a", "b04a90", "efe6d2"]); s.r(i, -19, 6, 6, c, True); s.r(i + 2, -17, 2, 2, "2a2230", True); s.r(i, -11, 6, 5, s.rnd.choice(["8a4a2a", "5a3a5a", "2f5a72"]), True)
        s.door(x + w - 29, "3f8a6a"); s.light(x + w // 3, 0, 48, "ffdc92", .7, .5)
    def g_mart(s, x, w):
        s.front(x, w, "dfe6ea", "9aa6b2"); d = x + w // 2 - 17
        for a, q in ((x + 4, d - x - 8), (d + 38, x + w - d - 42)):
            s.glass(a, -22, q, 17, "f4fbff", "ffffff", "8a94a4")
            for r in (-19, -13):
                for i in range(a + 1, a + q - 2, 3): s.r(i, r, 2, 4, s.rnd.choice(["d8402f", "3f7ac8", "4a9a5a", "f0b840", "e87aa0", "f4f0e4"]), True)
                s.r(a, r + 4, q, 1, "9fb0bc", True)
            s.light(a + q // 2, 0, 52, "e6f6ff", .8, .5)
        s.slide(d)
    def g_laundry(s, x, w):
        s.front(x, w, "c4d8e2", "7f98a8"); s.glass(x + 4, -22, w - 46, 18, "eafaff", "ffffff", "6a8494")
        for i in range(x + 7, x + w - 56, 13): s.r(i, -18, 11, 13, "c2d2da", True); s.r(i + 2, -15, 7, 7, "4a6a80", True); s.r(i + 3, -14, 5, 5, "86b8d0", True); s.r(i + 4, -14, 2, 2, "e8fbff", True); s.r(i + 1, -17, 3, 1, "f07a5a", True)
        s.slide(x + w - 38, "eafaff"); s.light(x + w // 3, 0, 60, "dcf4ff", .85, .5)
    def g_arcade(s, x, w):
        s.front(x, w, "1c1430", "3a2458"); s.glass(x + 4, -22, w - 46, 18, "3a1a5a", "7a3ab0", "5a2f8a")
        for i, c in zip(range(x + 7, x + w - 52, 11), ["ff5aa8", "4ae0ff", "ffe05a", "7aff8a", "ff7a4a"] * 4): s.r(i, -19, 8, 15, "2a1840", True); s.r(i + 1, -17, 6, 5, c, True); s.r(i + 2, -16, 2, 2, "ffffff", True); s.r(i + 1, -11, 6, 2, "6a4a9a", True); s.r(i + 2, -11, 1, 1, c, True)
        s.slide(x + w - 38, "c86aff", frame="ff5aa8"); s.light(x + w // 3, 0, 66, "ff5ac0", 1.0, .5); s.light(x + w - 20, 0, 50, "7a6aff", .8, .5)
        for i in range(x, x + w, 6): s.r(i, -25, 2, 2, ["ffe05a", "ff5aa8", "4ae0ff"][i // 6 % 3], True)
    def g_wood(s, x, w, light="f0a24e", curtain=("33509c", "5a7ccc", "22366e"), mark="f0ead8", lantern="e8452f"):
        s.r(x, -33 if w else 0, w, 33, "5e3a26")
        for i in range(x + 3, x + w - 1, 7): s.r(i, -33, 1, 33, "4a2c1e"); s.r(i + 1, -33, 1, 33, "6f4830")
        s.shade(x, -33, w, 3); d = x + w - 48; q = d - x - 14
        s.r(x + 5, -27, q, 20, "2c1a16"); s.r(x + 7, -25, q - 4, 16, light, True); s.r(x + 7, -25, q - 4, 4, "ffd286", True); s.r(x + 7, -12, q - 4, 3, "7a4426", True)
        for i in range(x + 10, x + q + 2, 6): s.r(i, -25, 1, 16, "3c2418")
        s.r(d - 1, -26, 38, 26, "2c1a16"); s.r(d + 1, -24, 34, 24, "e89a4a", True); s.r(d + 1, -10, 34, 10, "b8703a", True); s.r(d + 17, -24, 2, 24, "4a2c1e"); s.noren(d, 4, *curtain, mark)
        s.at_door(d + 18); s.light(d + 18, 0, 56, "ffa65a", 1.0, .55); s.light(x + q // 2, 0, 42, "ffa65a", .55, .5)
        if lantern: s.lantern(d - 11, -30, c=lantern); s.lantern(d + 38, -30, c=lantern)
    def g_cafe(s, x, w):
        s.front(x, w, "4a3a2a", "6a5038"); s.glass(x + 5, -22, w - 42, 17, "ffd890", "fff0c0")
        for i in range(x + 12, x + w - 48, 20): s.r(i, -11, 10, 1, "6a4028", True); s.r(i + 4, -10, 2, 5, "6a4028", True); s.r(i + 2, -13, 2, 2, "ffffff", True); s.r(i + 6, -13, 2, 2, "ffffff", True); s.r(i + 4, -20, 2, 3, "c8602f", True)
        s.door(x + w - 30, "3a5a4a"); s.light(x + w // 3, 0, 54, "ffd890", .8, .5)
    def g_clinic(s, x, w):
        s.front(x, w, "e4ece8", "a4b4ae"); s.glass(x + 5, -21, w - 48, 14, "e4fff2", "ffffff", "8aa49a")
        for i in range(x + 9, x + w - 52, 9): s.r(i, -12, 7, 2, "3dbf7a", True); s.r(i, -10, 1, 3, "7a8a84", True); s.r(i + 6, -10, 1, 3, "7a8a84", True)
        s.slide(x + w - 39, "e8fff6"); s.r(x + w - 30, -33, 15, 9, "f4fffa", True); s.r(x + w - 24, -32, 3, 7, "3dbf7a", True); s.r(x + w - 26, -30, 7, 3, "3dbf7a", True); s.light(x + w // 2, 0, 54, "dcfff0", .7, .5)
    def g_koban(s, x, w):
        s.front(x, w, "c9ccd2", "7a8290"); s.glass(x + 5, -21, 26, 14, "fff4d0", "ffffff", "4a566a"); s.r(x + 9, -12, 16, 5, "6a5a4a", True); s.slide(x + 36, "fff4d8"); s.r(x + 39, -32, 9, 7, "ff4a3a", True); s.r(x + 41, -31, 3, 3, "ffb09a", True); s.light(x + 43, -28, 40, "ff5a48", .8); s.light(x + 40, 0, 48, "fff0c8", .7, .5)
    def g_karaoke(s, x, w):
        s.front(x, w, "2a1a3a", "4a2f6a"); s.glass(x + 5, -22, w - 48, 17, "ffb0e0", "ffe0f4", "7a4aa0"); s.r(x + 10, -13, w - 60, 6, "8a4a9a", True); s.r(x + 10, -13, w - 60, 1, "ffd0f0", True)
        for i, c in enumerate(["ff6ab0", "ffd45a", "6ae0c0", "6aa8ff", "c88aff"]): s.r(x + 9 + i * 12, -20, 8, 5, c, True)
        s.slide(x + w - 39, "ffd0f0", frame="b56bff"); s.light(x + w // 2, 0, 80, "d878ff", 1.0, .5)
    def g_shut(s, x, w): s.front(x, w); s.shutter(x + 4, w - 40); s.r(x + w - 31, -23, 24, 23, "6a4a34"); s.r(x + w - 28, -20, 18, 11, "46587a"); s.r(x + w - 11, -8, 2, 2, "e0b040")
    def g_flats(s, x, w):
        s.front(x, w, "5a5c68", "44464f"); d = x + w // 2 - 20; s.r(d - 6, -33, 52, 33, "3c3e4a"); s.r(d - 8, -35, 56, 4, "8a8d98"); s.slide(d + 3, "ffeec0")
        for j in range(3):
            for i in range(5): s.r(x + 8 + i * 6, -20 + j * 5, 5, 4, "a8acb8"); s.r(x + 9 + i * 6, -19 + j * 5, 3, 1, "5a5c68")
        s.r(x + w - 24, -22, 16, 18, "46587a"); s.r(x + w - 24, -22, 16, 2, "384664")
    def g_camera(s, x, w):
        s.front(x, w, "2f2a24", "4a4238"); s.glass(x + 5, -22, w - 42, 17, "fff0c8", "ffffff")
        for i in range(x + 9, x + w - 46, 12): s.r(i, -13, 9, 6, "2a2a34", True); s.r(i + 3, -14, 3, 1, "2a2a34", True); s.r(i + 3, -12, 4, 4, "7a90b0", True); s.r(i + 4, -11, 1, 1, "ffffff", True); s.r(i - 1, -7, 11, 1, "8a6a4a", True)
        s.door(x + w - 30, "c08a2a"); s.light(x + w // 3, 0, 48, "fff0c8", .7, .5)
    def tiles(s, w, h, c, hi, lo, over=3):
        """a tiled roof instead of the flat one"""
        y0 = -h - DEEP; s.r(-over, y0, w + 2 * over, DEEP, c)
        for j, y in enumerate(range(y0 + 5, -h - 3, 6)):
            s.r(-over, y, w + 2 * over, 1, lo)
            for x in range(-over + j % 2 * 4, w + over, 8): s.r(x, y - 5, 1, 5, lo); s.r(x + 1, y - 5, 1, 3, hi)
        s.r(-over, y0, w + 2 * over, 5, lo); s.r(-over, y0, w + 2 * over, 2, hi); s.r(-over, -h - 4, w + 2 * over, 4, hi); s.r(-over, -h - 1, w + 2 * over, 1, "1c1826")
        for x in range(-over, w + over, 8): s.r(x + 2, -h - 3, 4, 2, lo)
    def home(s, w, h, rnd):
        s.house(w, h, ("efe4cc", "fff6e2", "cdbd9e"), ("4a5670", "66728c", "384258"), "", None, None, lambda x, q: None, rnd, "10", False, "post"); s.tiles(w, h, "4a5670", "6a7894", "363f56")
        for y, c in ((-46, "5a6684"), (-43, "4a5670"), (-40, "363f56")): s.r(-2, y, w + 4, 3, c)
        s.r(0, -37, w, 37, "d8c8a8"); s.r(0, -37, w, 2, "a89878"); s.window(12, -29, 30, 15, True); s.window(w - 40, -29, 26, 15, False)
        d = w // 2 - 12; s.r(d - 3, -32, 32, 32, "5a3a28"); s.r(d, -28, 26, 28, "a8443c"); s.r(d + 3, -25, 8, 10, "ffdc92", True); s.r(d + 15, -25, 8, 10, "ffdc92", True); s.r(d + 12, -28, 1, 28, "7a2c2a"); s.r(d + 21, -11, 2, 2, "f2d070"); s.at_door(d + 13); s.light(d + 13, 0, 56, "ffd890", .9, .5)
        s.r(d + 32, -22, 9, 6, "f0ead8"); s.r(d + 34, -20, 5, 1, "4a4352"); s.lantern(d - 14, -30, c="ffcf7a")
    def station(s, w, h):
        s.house(w, h, ("b9a48c", "d8c4aa", "8e7a66"), ("6a6e78", "8a8e9a", "545862"), "HOSHIKAWA STATION", ("2a4a7a", "4a72b0", "1c3254", "ffffff", None), None, s.g_station, s.rnd, "101", False, "tile")
        s.r(w // 2 - 11, -98, 22, 22, "1c1826"); s.r(w // 2 - 9, -96, 18, 18, "fff6dc", True); s.r(w // 2 - 1, -93, 2, 7, "2a2230", True); s.r(w // 2, -88, 6, 2, "2a2230", True); s.light(w // 2, -84, 34, "fff0c8", .6)
    def g_station(s, x, w):
        s.r(x, -33, w, 33, "3a3640"); s.r(x + 4, -30, w - 8, 30, "ffeec0", True); s.r(x + 4, -8, w - 8, 8, "c8b48c", True)
        for i in range(x + 14, x + w - 12, 22): s.r(i, -12, 6, 12, "5a7a94", True); s.r(i + 1, -11, 4, 2, "7affa0", True)
        for i in range(x + 4, x + w, 46): s.r(i, -30, 4, 30, "8e7a66")
        s.light(x + w // 2, 0, 110, "ffeec0", 1.0, .45)
    def wall(s, w):
        """the shrine at the end of the street: a stone wall, trees over it"""
        def blob(x, y, r, c): X, Y = x + s.ox, y + s.oy; s.d.ellipse((X - r, Y - r * 4 // 5, X + r, Y + r * 4 // 5), fill=C(c)); s.g.ellipse((X - r, Y - r * 4 // 5, X + r, Y + r * 4 // 5), fill=(0,)*4)
        q = random.Random(5); s.r(0, -80, w, 60, "1d3828")
        for j in range(6):
            y = -132 + j * 18
            for i in range(-6, w + 20, 26):
                x = i + q.randrange(-7, 8) + j % 2 * 13; r = q.randrange(15, 21); y1 = y + q.randrange(-6, 7)
                blob(x, y1 + 2, r, "1d3828"); blob(x, y1, r - 1, "2c5236"); blob(x - 3, y1 - 3, r - 5, "3a6a42"); blob(x - 5, y1 - 6, r - 11, "4f8450")
                for _ in range(5): s.r(x - 8 + q.randrange(10), y1 - 11 + q.randrange(9), 2, 1, "74a85c")
        s.r(0, -34, w, 34, "8a8a86"); s.r(0, -34, w, 4, "b4b4ae"); s.r(0, -30, w, 1, "5e5e60")
        for j, y in enumerate(range(-29, 0, 7)):
            s.r(0, y, w, 1, "6c6c6c")
            for i in range(j % 2 * 9, w, 18): s.r(i, y, 1, 7, "6c6c6c")
    # ---- behind the row: other streets, far and quiet
    def behind(s, rnd):
        s.r(0, 0, s.w, B - DEEP, "9aa4c0")
        for y, hs, wall, roof, k in ((150, (50, 130), ["8a93b0", "949db8", "828ba8"], "a4adc6", .12), (212, (44, 110), ["747c9a", "7f87a4", "6b7391"], "8d96b0", .2), (B - DEEP - 6, (40, 90), ["5e6684", "6a7290", "555d7a"], "767f9c", .25)):
            x = -20
            while x < s.w:
                w, h = rnd.randrange(46, 120), rnd.randrange(*hs); c = rnd.choice(wall)
                s.r(x, y - h - 26, w, 26, roof); s.r(x, y - h - 2, w, 2, "949bb4"); s.r(x, y - h, w, h, c); s.r(x + w - 2, y - h - 26, 2, h + 26, "4b526b")
                for wy in range(y - h + 7, y - 10, 15):
                    for wx in range(x + 7, x + w - 10, 14):
                        if rnd.random() < k: s.r(wx, wy, 7, 8, rnd.choice(["c9a468", "b8986a", "8fa4c0"]), True)
                        else: s.r(wx, wy, 7, 8, "434a63")
                if rnd.random() < .5: s.r(x + w // 3, y - h - 22, 12, 9, "a0a6bc"); s.r(x + w // 3, y - h - 13, 12, 5, "5d647f")
                x += w + rnd.choice([0, 5, 9])
    def gap(s, x, w, road=False):
        y = B - DEEP
        if road:
            s.r(x, y - 60, w, DEEP + 60, "565563"); s.r(x, y - 60, 9, DEEP + 60, "a39c98"); s.r(x + w - 9, y - 60, 9, DEEP + 60, "a39c98"); s.r(x + 9, y - 60, 2, DEEP + 60, "7d7880"); s.r(x + w - 11, y - 60, 2, DEEP + 60, "7d7880")
            for q in range(y - 56, B, 20): s.r(x + w // 2 - 1, q, 2, 10, "d8d4ca")
            s.r(x, y - 60, w, 4, "3a4058"); s.r(x, y - 74, w, 16, "6a718b"); s.r(x, y - 74, w, 2, "949bb4"); s.light(x + w // 2, y - 30, 70, "ffe0a0", .8, .8); return
        s.r(x, y, w, DEEP, "7c7780")
        for _ in range(w * 5): s.r(x + s.rnd.randrange(w - 1), y + s.rnd.randrange(DEEP), s.rnd.choice([1, 2]), 1, s.rnd.choice(["8a858e", "6e6973", "746f79"]))
        m = x + w // 2 - 2; s.r(m, y, 4, DEEP, "5a5662"); s.r(m, y, 1, DEEP, "4a4652"); [s.r(m, q, 4, 1, "6e6973") for q in range(y + 5, B, 9)]      # (a gutter down the middle: it is the ground)
        if w > 30: q = y + s.rnd.randrange(24, 44); s.r(x + 5, q, 9, 4, "8f9ab8"); s.r(x + 7, q - 1, 6, 6, "8f9ab8"); s.r(x + 8, q, 4, 1, "c4cce0")
        s.r(x, y - 26, w, 26, "6a5a50"); s.r(x, y - 26, w, 2, "8a7868"); s.r(x, y - 1, w, 1, "2a2636")
        for i in range(x + 3, x + w, 6): s.r(i, y - 24, 1, 23, "4e4038")
        s.shade(x, y, 7, DEEP, .7); s.shade(x, y, w, 8, .75)
    def street(s, crossings, rnd):
        W = s.w; pave = ["aaa39e", "a39c98", "9c9592", "a69f9a"]
        def paving(y0, y1):
            s.r(0, y0, W, y1 - y0, "a39c98")
            for j, y in enumerate(range(y0, y1, 8)):
                h = min(8, y1 - y)
                for x in range(-8 + j % 2 * 8, W, 16): s.r(x, y, 15, h - 1, rnd.choice(pave)); s.r(x, y, 15, 1, "b4ada7"); s.r(x + 15, y, 1, h, "8a8483"); s.r(x, y + h - 1, 16, 1, "8a8483")
        paving(B, B + 38)
        for x in range(0, W, 8): s.r(x, B + 27, 7, 6, "d9b04a"); s.r(x, B + 27, 7, 1, "ecc968"); [s.r(x + q, B + 29, 1, 3, "b98f34") for q in (1, 3, 5)]; s.r(x + 7, B + 27, 1, 6, "a88232")
        s.r(0, B + 36, W, 2, "cfc9c2"); s.r(0, B + 38, W, 4, "7d7880"); s.r(0, B + 42, W, 1, "3c3a47")
        for x in range(12, W, 32): s.r(x, B + 36, 1, 6, "6a6670")
        s.r(0, B + 43, W, 63, "565563")
        for _ in range(W * 2): s.r(rnd.randrange(W), rnd.randrange(B + 44, B + 105), rnd.choice([1, 1, 2]), 1, rnd.choice(["5f5e6c", "4e4d5b", "4e4d5b", "636270"]))
        for _ in range(W // 130): x, y = rnd.randrange(W), rnd.randrange(B + 50, B + 95); s.r(x, y, rnd.randrange(20, 50), rnd.randrange(6, 12), "515060")
        s.r(0, B + 43, W, 2, "474654"); s.r(0, B + 47, W, 1, "c9c5bd"); s.r(0, B + 101, W, 1, "c9c5bd")
        for x in range(-6, W, 34):
            if any(c - 24 < x < c + 46 for c in crossings): continue
            s.r(x, B + 74, 18, 2, "d8d4ca"); s.r(x, B + 75, 18, 1, "b9b5ae"); s.p(x + 5, B + 74, "565563"); s.p(x + 13, B + 75, "565563")
        for c in crossings:
            for i in range(6): s.r(c, B + 49 + i * 9, 40, 5, "d8d4ca"); s.r(c, B + 53 + i * 9, 40, 1, "aeaaa6")
        for x in range(260, W, 610): s.r(x, B + 58, 15, 9, "3f3e4b"); s.r(x + 2, B + 56, 11, 13, "3f3e4b"); s.r(x + 3, B + 58, 9, 9, "6b6a78"); s.r(x + 1, B + 60, 13, 5, "6b6a78"); [s.r(x + 3, B + 59 + i * 3, 9, 1, "4b4a58") for i in range(3)]
        s.r(0, B + 105, W, 1, "3c3a47"); s.r(0, B + 106, W, 3, "7d7880"); s.r(0, B + 109, W, 2, "cfc9c2"); paving(B + 111, B + 135)
        s.r(0, B + 135, W, 40, "3f6a42")
        for _ in range(W * 2): s.r(rnd.randrange(W), rnd.randrange(B + 145, H), 1, 2, rnd.choice(["4f7e4c", "35603c", "5a8e4c"]))
        for x in range(-4, W, 11):
            s.r(x, B + 137, 12, 12, "24422f"); s.r(x + 1, B + 135, 9, 6, "35603c"); s.r(x + 2, B + 135, 5, 2, "5a8e4c"); s.p(x + 8, B + 139, "5a8e4c"); s.p(x + 3, B + 143, "35603c"); s.p(x + 6, B + 145, "2f5638")
        for x in range(30, W, 74): q = rnd.randrange(18, 30); s.r(x, B + 154, q, 14, "2f5638"); s.r(x + 3, B + 151, q - 6, 7, "3f7a46"); s.r(x + 5, B + 152, 6, 2, "6a9e58"); [s.p(x + rnd.randrange(3, q - 2), B + 153 + rnd.randrange(8), rnd.choice(["f07a8a", "ffe08a", "f4f0ff"])) for _ in range(4)]

# ---- things that stand about: a picture, and how it is solid [x0, x1, how far back, z0, z1, floor]
def thing(w, h): return Scene(w, h, True)
def t_crate(c):
    t = thing(17, 24); t.r(0, 1, 16, 11, "1c1826"); t.r(1, 2, 14, 9, c[2]); [t.r(2 + i * 4, 3 + j * 4, 3, 3, "6a3c28") or t.p(3 + i * 4, 3 + j * 4, "e0c890") for i in range(3) for j in range(2)]
    t.box(0, 10, 16, 14, *c); t.r(3, 14, 4, 4, "6a4420"); t.r(9, 14, 4, 4, "6a4420"); return t, [[0, 16, 9, 0, 14, "wood"]]
def t_box():
    t = thing(20, 25); t.r(0, 0, 20, 12, "1c1826"); t.r(1, 1, 18, 10, "d8b078"); t.r(9, 1, 2, 10, "b8885a"); t.box(0, 10, 20, 15, "c09460", "dcb484", "94683c"); t.r(9, 11, 2, 5, "e8d8b0"); return t, [[0, 20, 10, 0, 15, "wood"]]
def t_vending(c="d9dfe4"):
    t = thing(25, 44); t.r(0, 0, 25, 9, "1c1826"); t.r(1, 1, 23, 7, "aab4be"); t.r(1, 1, 23, 2, "c8d2da"); t.vending(0, 7)
    if c != "d9dfe4": t.r(1, 8, 23, 3, c); t.r(1, 31, 2, 12, c); t.r(22, 12, 2, 31, c)
    return t, [[0, 25, 9, 0, 36, "metal"]]
def t_plant(c="b8603c"): t = thing(12, 16); t.plant(0, 0, c); return t, [[1, 10, 5, 0, 8, "wood"]]
def t_sign(): t = thing(15, 20); t.sign(0, 0); return t, [[0, 15, 4, 0, 17, "wood"]]
def t_bike(c="4ab0a0"): t = thing(32, 20); t.bike(0, 0, c); return t, [[2, 29, 4, 0, 12, "metal"]]
def t_lamp(): t = thing(21, 80); t.lamp(8, 80); return t, [[8, 13, 4, 0, 74, "metal"]]
def t_taxi(): t = thing(82, 46); t.taxi(0, 8); return t, [[0, 80, 18, 6, 22, "metal"], [22, 60, 14, 22, 36, "metal"]]
def t_bench():
    t = thing(40, 20); [t.r(2 + q, 9, 3, 11, "2a2636") for q in (2, 30)]; t.box(0, 0, 40, 6, "a86a40", "cc8c58", "7a4a2c"); t.box(0, 8, 40, 6, "a86a40", "cc8c58", "7a4a2c"); return t, [[0, 40, 7, 0, 9, "wood"]]
def t_bin(c="4a7a94"):
    t = thing(14, 22); t.r(0, 0, 14, 7, "1c1826"); t.r(1, 1, 12, 5, "8aa8ba"); t.r(4, 2, 6, 2, "1c1826"); t.box(0, 6, 14, 16, c, "7aa6be", "34586e"); t.r(4, 11, 6, 5, "e8eef0"); return t, [[0, 14, 6, 0, 16, "metal"]]
def t_bus():
    t = thing(20, 58); t.r(9, 14, 3, 40, "1c1826"); t.r(10, 14, 1, 40, "8a90a0"); t.r(4, 53, 13, 5, "1c1826"); t.r(5, 54, 11, 3, "6c738a"); t.d.ellipse((1, 0, 19, 17), fill=C("1c1826") + (255,)); t.d.ellipse((2, 1, 18, 16), fill=C("e8b838") + (255,)); t.r(6, 5, 9, 6, "2a4a7a"); t.r(7, 6, 7, 2, "cfe6ff"); t.r(3, 22, 15, 18, "1c1826"); t.r(4, 23, 13, 16, "f0ead8"); [t.r(6, 25 + i * 3, 9, 1, "7a8290") for i in range(4)]; return t, [[4, 17, 4, 0, 50, "metal"]]
def t_post():
    t = thing(15, 31); t.r(1, 0, 13, 7, "1c1826"); t.r(2, 1, 11, 5, "e8604a"); t.box(0, 5, 15, 26, "c8382c", "f0705a", "8e2420"); t.r(3, 10, 9, 2, "1c1826"); t.r(4, 15, 7, 7, "f4efe2"); t.r(5, 17, 5, 1, "c8382c"); return t, [[0, 15, 6, 0, 25, "metal"]]
def t_dummy(arm=0):
    """a post with a padded body and an arm that swings (0 at rest, 1 drawn back, 2 out); it looks to the left"""
    t = thing(50, 42); t.r(18, 37, 15, 5, "1c1826"); t.r(19, 38, 13, 3, "6a4a30"); t.r(23, 26, 5, 13, "1c1826"); t.r(24, 26, 3, 12, "8a5a38")
    t.box(18, 11, 15, 18, "c8a878", "ecd0a0", "94784e"); [t.r(18, y, 15, 2, "8a5a38") for y in (15, 23)]; t.box(20, 1, 11, 11, "d8b888", "f4dcb0", "a08458"); t.r(22, 5, 2, 2, "3a2c26"); t.r(26, 5, 2, 2, "3a2c26"); t.r(22, 9, 6, 1, "8a4a3a")
    if arm == 0: t.box(31, 15, 6, 12, "b03a34", "dc6a5a", "7a2420")
    if arm == 1: t.r(32, 15, 8, 5, "1c1826"); t.r(32, 16, 8, 3, "8a5a38"); t.box(38, 11, 11, 11, "b03a34", "dc6a5a", "7a2420")
    if arm == 2: t.r(8, 16, 12, 5, "1c1826"); t.r(8, 17, 12, 3, "8a5a38"); t.box(0, 13, 11, 11, "b03a34", "dc6a5a", "7a2420")
    return t, []
def t_trap(open_=False):
    """a hatch in the roof, flat: down into the house"""
    t = thing(28, 26); t.r(1, 8, 26, 18, "1c1826"); t.r(2, 9, 24, 16, "8a6a44"); t.r(2, 9, 24, 2, "c49a68")
    if open_: t.r(4, 11, 20, 13, "1c1826"); t.r(5, 12, 18, 11, "ffdc92", True); [t.r(5, 14 + i * 3, 18, 1, "a87c48", True) for i in range(3)]; t.box(2, 0, 24, 10, "6a8aa8", "9cbcd8", "46607c"); t.light(14, 18, 44, "ffdc92", .9, .7)
    else: t.box(4, 11, 20, 13, "6a8aa8", "9cbcd8", "46607c"); t.r(6, 15, 16, 1, "46607c"); t.r(6, 19, 16, 1, "46607c"); t.r(12, 20, 5, 2, "f2c14a")
    return t, []
def t_portal(k):
    """a standing ring of stone with light turning in it; four pictures"""
    import math
    t = thing(34, 46); t.d.ellipse((1, 0, 32, 41), fill=C("1c1826") + (255,)); t.d.ellipse((2, 1, 31, 40), fill=C("6a6a88") + (255,)); t.d.arc((2, 1, 31, 40), 170, 300, fill=C("a8a8c8") + (255,), width=2); t.d.ellipse((5, 4, 28, 37), fill=C("1c1826") + (255,))
    for y in range(5, 37):
        for x in range(6, 28):
            u, v = (x - 16.5) / 11.0, (y - 20.5) / 16.0; r = math.hypot(u, v)
            if r < .97: s = math.sin(math.atan2(v, u) * 3 + r * 7 - k * math.pi / 2); t.r(x, y, 1, 1, "f4fffa" if r < .18 else "a8fff0" if s > .55 else "4ae0d0" if s > -.1 else "2a8ab0" if s > -.7 else "24407a", True)
    for a in range(0, 360, 60): q = math.radians(a + 30); t.r(int(16 + math.cos(q) * 13.2), int(20 + math.sin(q) * 18), 2, 2, "ffd45a", True)
    t.box(4, 39, 26, 7, "5a5a76", "8a8aa8", "3a3a54"); t.light(17, 24, 62, "6af0e0", 1.0, .75); return t, []
def t_bell(): t = thing(20, 34); t.r(2, 3, 16, 3, "1c1826"); t.r(3, 4, 14, 1, "a87048"); t.r(3, 5, 3, 28, "1c1826"); t.r(4, 6, 1, 26, "8a5a38"); t.r(14, 5, 3, 28, "1c1826"); t.r(15, 6, 1, 26, "8a5a38"); t.r(6, 7, 8, 11, "1c1826"); t.r(7, 8, 6, 8, "e0a030"); t.r(7, 8, 2, 8, "ffe08a"); t.r(5, 15, 10, 3, "1c1826"); t.r(6, 15, 8, 2, "c88a24"); t.r(9, 18, 2, 3, "1c1826"); t.r(1, 31, 18, 3, "1c1826"); return t, []
def t_bag():
    t = thing(13, 13); t.r(1, 2, 11, 11, "1c1826"); t.r(2, 3, 9, 9, "c8663a"); t.r(2, 3, 9, 1, "f09a5c"); t.r(9, 4, 2, 8, "93421f"); t.r(3, 7, 6, 4, "a8522c"); t.r(3, 7, 6, 1, "e8d8b0"); t.r(4, 0, 5, 1, "1c1826"); t.r(4, 1, 1, 2, "1c1826"); t.r(8, 1, 1, 2, "1c1826"); return t, []
def t_keys(): t = thing(11, 9); t.d.ellipse((0, 0, 6, 6), outline=C("f2c14a") + (255,)); t.r(6, 3, 5, 2, "f2c14a"); t.r(8, 5, 1, 2, "d09a2a"); t.r(10, 5, 1, 2, "d09a2a"); t.r(2, 6, 3, 3, "c8483a"); return t, []
def t_cone(): t = thing(11, 16); t.r(0, 13, 11, 3, "c8502a"); [t.r(5 - q, 12 - (4 - q) * 3, 1 + q * 2, 3, "f07038" if q != 2 else "fff4e4") for q in range(5)]; return t, []
# on the roofs
def t_ac(): t = thing(20, 20); t.r(0, 0, 17, 9, "1c1826"); t.r(1, 1, 15, 7, "e4e6e2"); [t.r(3, 2 + i * 2, 11, 1, "a8acb0") for i in range(3)]; t.ac(0, 8); return t, [[0, 17, 8, 0, 11, "metal"]]
def t_tank():
    t = thing(32, 46); t.r(0, 0, 32, 46, "1c1826"); t.r(1, 1, 30, 16, "dbe4e4"); t.r(12, 5, 8, 6, "b8c4c8"); t.r(1, 17, 30, 24, "b8c4c8"); t.r(24, 17, 7, 24, "8b99a4"); [t.r(1, y, 30, 1, "8b99a4") for y in (24, 32)]; t.r(4, 19, 3, 20, "e8f0f0"); t.r(1, 41, 30, 4, "6a7480"); return t, [[0, 32, 16, 0, 29, "metal"]]
def t_hatch():
    t = thing(30, 44); t.r(0, 0, 30, 17, "1c1826"); t.r(1, 1, 28, 15, "c9c3ba"); t.r(3, 3, 24, 11, "b4aea6"); t.box(0, 16, 30, 28, "a9a49e", "c9c3ba", "817c7a"); t.r(6, 21, 18, 23, "4a4352"); t.r(8, 23, 14, 21, "6d7f94"); t.r(19, 33, 2, 2, "e0b040"); t.r(10, 26, 10, 5, "ffdc92", True); t.light(15, 44, 34, "ffdc92", .7, .6); return t, [[0, 30, 16, 0, 27, "roof"]]
def t_vent(): t = thing(13, 17); t.r(3, 6, 7, 11, "1c1826"); t.r(4, 7, 5, 9, "9ca4ac"); t.r(4, 7, 2, 9, "ccd4d8"); t.r(0, 0, 13, 7, "1c1826"); t.r(1, 1, 11, 4, "c4ccd2"); t.r(1, 4, 11, 2, "7c8690"); return t, [[2, 11, 5, 0, 12, "metal"]]
def t_solar(): t = thing(34, 21); t.r(0, 0, 34, 21, "1c1826"); t.r(1, 1, 32, 15, "2c4a86"); [t.r(1 + i * 8, 1, 1, 15, "6a8cc8") for i in range(5)]; [t.r(1, 1 + i * 5, 32, 1, "6a8cc8") for i in range(4)]; t.r(3, 2, 4, 2, "a8c4f0"); t.r(1, 16, 32, 4, "8a909c"); return t, [[0, 34, 16, 0, 5, "metal"]]
def t_glass():
    t = thing(34, 24); t.r(0, 0, 34, 24, "1c1826"); t.r(1, 1, 32, 22, "8a909c"); [t.r(3 + i * 10, 3, 8, 15, "ffe2a0", True) or t.r(3 + i * 10, 3, 8, 2, "fff6d8", True) for i in range(3)]; t.light(17, 10, 44, "ffe2a0", .9, .8); return t, [[0, 34, 19, 0, 5, "metal"]]
def t_wash():
    t = thing(66, 28); t.r(0, 0, 2, 28, "6a5a50"); t.r(64, 0, 2, 28, "6a5a50"); t.r(0, 1, 66, 1, "e8e0d0")
    for i, (c, h) in enumerate((("e9e2d2", 14), ("5f86b8", 11), ("e9e2d2", 14), ("c85a4a", 10))): t.r(5 + i * 15, 2, 10, h, c); t.r(13 + i * 15, 3, 2, h - 1, "a39c98")
    return t, []
def t_garden(): t = thing(36, 18); t.box(0, 8, 36, 10, "8a5a38", "b07c50", "5e3a24"); [t.r(1 + i * 3, 4 + i % 3, 4, 6, ["3f7a3e", "5a9a4a", "2f5f3c"][i % 3]) for i in range(11)]; [t.p(3 + i * 5, 4 + i % 2 * 2, ["f07a8a", "ffe08a", "e0402f"][i % 3]) for i in range(7)]; return t, [[0, 36, 8, 0, 10, "wood"]]
def t_dish(): t = thing(17, 24); t.r(7, 10, 3, 14, "1c1826"); t.r(8, 10, 1, 13, "8a90a0"); t.d.ellipse((0, 0, 14, 14), fill=C("1c1826") + (255,)); t.d.ellipse((1, 1, 13, 13), fill=C("d8dde2") + (255,)); t.d.ellipse((4, 2, 12, 10), fill=C("aab4bc") + (255,)); t.r(7, 5, 5, 1, "4a5262"); return t, [[6, 11, 3, 0, 10, "metal"]]
def t_chimney():
    t = thing(22, 92); t.r(0, 0, 22, 92, "1c1826"); t.r(1, 1, 20, 90, "b8b0a4"); t.r(1, 1, 5, 90, "d8d2c6"); t.r(16, 1, 5, 90, "8e867c"); t.r(3, 2, 16, 5, "3a3436"); [t.r(1, y, 20, 1, "9c9488") for y in range(16, 90, 9)]; t.r(1, 12, 20, 5, "c8483a"); t.r(1, 22, 20, 5, "c8483a"); return t, [[0, 22, 14, 0, 78, "roof"]]
def t_bill():
    t = thing(94, 44); [t.r(q, 30, 3, 14, "1c1826") for q in (8, 44, 82)]; t.box(0, 0, 94, 32, "f4fbff", "ffffff", "a8b8c4"); t.r(3, 3, 88, 6, "2fbf6a", True); t.r(3, 9, 88, 3, "f0843a", True); t.r(3, 12, 88, 17, "f4fbff", True); t.text("24", 14, 14, "2fbf6a", True, 2); t.text("OPEN", 40, 17, "e0482f", True); t.light(47, 40, 60, "e6fff0", .8, .8); return t, [[0, 94, 5, 0, 38, "metal"]]
def t_torii():
    t = thing(104, 92); R, K, D = "d8402f", "f0705a", "922820"
    for x in (16, 78): t.r(x, 14, 10, 78, "1c1826"); t.r(x + 1, 14, 8, 77, R); t.r(x + 1, 14, 2, 77, K); t.r(x + 7, 14, 2, 77, D); t.r(x - 1, 84, 12, 8, "1c1826"); t.r(x, 85, 10, 6, "3a3440")
    t.r(0, 0, 104, 12, "1c1826"); t.r(1, 1, 102, 4, "3a3440"); t.r(3, 5, 98, 6, R); t.r(3, 5, 98, 1, K); t.r(8, 24, 88, 9, "1c1826"); t.r(9, 25, 86, 7, R); t.r(9, 25, 86, 1, K); t.r(9, 31, 86, 1, D); t.r(46, 10, 12, 16, "1c1826"); t.r(47, 11, 10, 14, "3a3440"); t.r(50, 13, 4, 10, "f2c14a"); return t, [[16, 26, 5, 0, 92, "wood"], [78, 88, 5, 0, 92, "wood"]]
def t_stone(): t = thing(20, 42); t.r(2, 36, 16, 6, "6c6c6c"); t.r(7, 18, 6, 18, "9a9a96"); t.r(12, 18, 1, 18, "6c6c6c"); t.r(3, 9, 14, 10, "9a9a96"); t.r(6, 11, 8, 6, "ffcf7a", True); t.r(0, 5, 20, 4, "7a7a78"); t.r(0, 5, 20, 1, "b4b4ae"); t.r(6, 1, 8, 4, "9a9a96"); t.light(10, 36, 46, "ffcf7a", .9, .6); return t, [[3, 17, 6, 0, 36, "roof"]]
def t_cat(): t = thing(12, 8); t.cat(0, 0); return t, []
def t_plank(w): t = thing(w, 12); t.r(0, 0, w, 12, "1c1826"); t.r(0, 1, w, 7, "a8703f"); t.r(0, 1, w, 1, "d09858"); t.r(0, 4, w, 1, "845430"); t.r(0, 8, w, 3, "6a4228"); return t, [[0, w, 9, -3, 0, "wood"]]
RED, GOLD = ("c85a4a", "e88068", "8f3a34"), ("d8a040", "f0c468", "a87428")
MAKE = {"crate": lambda: t_crate(GOLD), "crate2": lambda: t_crate(RED), "box": t_box, "vending": t_vending, "vending2": lambda: t_vending("c8402f"), "plant": t_plant, "plant2": lambda: t_plant("4a7a94"), "sign": t_sign, "bike": t_bike, "bike2": lambda: t_bike("d8503c"), "bike3": lambda: t_bike("e0b040"), "lamp": t_lamp,
        "taxi": t_taxi, "bench": t_bench, "bin": t_bin, "bin2": lambda: t_bin("6a8a4a"), "bus": t_bus, "post": t_post, "cone": t_cone, "bag": t_bag, "bell": t_bell, **{"portal%d" % k: (lambda k=k: t_portal(k)) for k in range(4)}, "trap": t_trap, "trap_open": lambda: t_trap(True), "dummy": t_dummy, "dummy_w": lambda: t_dummy(1), "dummy_s": lambda: t_dummy(2), "keys": t_keys, "ac": t_ac, "tank": t_tank, "hatch": t_hatch, "vent": t_vent, "solar": t_solar, "glass": t_glass, "wash": t_wash, "garden": t_garden,
        "dish": t_dish, "chimney": t_chimney, "bill": t_bill, "torii": t_torii, "stone": t_stone, "cat": t_cat, "plank": lambda: t_plank(28)}

# ---- the row, from the station to the shrine: id, width, height, the gap after it
g = lambda a, b, c: (a, b, c)
GREY, BLUEG, GREEN, BROWN, SAND = g("7f838c", "a2a6b0", "6a6e78"), g("6e7488", "9298ac", "5a6074"), g("7c8a7c", "a0ae9c", "667466"), g("8f8078", "b3a298", "76695f"), g("a09880", "c2baa0", "867e68")
ROW = [
 ("station", "Hoshikawa Station", 190, 114, 44), ("koban", "Koban", 88, 46, 30), ("clinic", "Hinode Clinic", 126, 80, 38), ("sento", "Tsuru-no-Yu", 150, 80, 30), ("records", "Midori Records", 126, 114, 28),
 ("ramen", "Kumo Ramen", 142, 80, 24), ("bar", "Blue Hour Bar", 150, 86, 24), ("books", "Tanuki Books", 170, 124, 52), ("mart", "Mimasu Mart", 172, 80, 26), ("sushi", "Nami Sushi", 118, 80, 22), ("laundry", "Awa Coin Laundry", 146, 114, 36),
 ("arcade", "Pixel Den", 142, 148, 30), ("tailor", "Hoshi Tailor", 112, 80, 24), ("home", "Home", 134, 80, 46), ("cafe", "Sora Cafe", 128, 114, 24), ("karaoke", "Niji Karaoke", 150, 148, 34), ("bakery", "Momo Bakery", 118, 80, 26),
 ("pharmacy", "Fuji Pharmacy", 122, 114, 88), ("tea", "Yuki Tea House", 132, 114, 28), ("grill", "Taka Grill", 122, 80, 24), ("camera", "Sumi Camera", 124, 114, 30), ("flats_w", "Aoba Heights", 160, 148, 46), ("flats_e", "Kaze Mansion", 176, 182, 60)]
LADDER = {"station": 0, "koban": 0, "clinic": 1, "records": 1, "mart": 1, "arcade": 1, "tailor": 1, "karaoke": 1, "pharmacy": 1, "tea": 0, "camera": 1, "flats_w": 1, "flats_e": 1}
AWNING = {"records", "books", "mart", "laundry", "cafe", "camera", "bakery", "pharmacy", "tailor", "clinic"}
# what stands on each roof and before each house: thing, x from its left wall, y from the front (roofs: 0 at the front edge, -DEEP at the back)
ROOF = {"station": [("ac", 20, -40), ("ac", 44, -40), ("tank", 130, -34)], "koban": [("dish", 62, -36)], "clinic": [("ac", 60, -44), ("ac", 82, -44), ("vent", 34, -20)], "sento": [("chimney", 112, -40)], "records": [("hatch", 40, -36), ("dish", 90, -40), ("ac", 72, -14)],
 "ramen": [("wash", 30, -30), ("ac", 106, -44), ("ac", 106, -20)], "bar": [("hatch", 14, -34), ("tank", 74, -34), ("ac", 120, -46), ("ac", 120, -22), ("cat", 60, -8)], "books": [("glass", 60, -24), ("vent", 30, -40), ("garden", 120, -44), ("box", 140, -12)],
 "mart": [("bill", 44, -48), ("ac", 40, -12), ("ac", 62, -12)], "sushi": [("vent", 30, -40), ("vent", 48, -40), ("crate", 80, -40)], "laundry": [("ac", 18, -46), ("ac", 40, -46), ("ac", 62, -46), ("hatch", 100, -36)], "arcade": [("dish", 30, -44), ("glass", 70, -24), ("tank", 104, -40)],
 "tailor": [("wash", 28, -34)], "home": [], "cafe": [("garden", 24, -44), ("garden", 66, -44), ("bench", 48, -14)], "karaoke": [("tank", 24, -36), ("ac", 80, -46), ("ac", 102, -46), ("vent", 124, -24)], "bakery": [("vent", 24, -44), ("glass", 60, -30)], "pharmacy": [("solar", 22, -40), ("solar", 60, -40), ("ac", 40, -10)],
 "tea": [], "grill": [("vent", 30, -40), ("vent", 46, -40), ("vent", 62, -40), ("crate2", 88, -20)], "camera": [("hatch", 60, -38), ("dish", 100, -34)], "flats_w": [("tank", 26, -40), ("solar", 74, -40), ("solar", 74, -12), ("ac", 124, -40)], "flats_e": [("hatch", 30, -40), ("tank", 90, -40), ("ac", 140, -44), ("ac", 140, -20)]}
FRONT = {"station": [("bench", 14, 17), ("vending2", 150, 10), ("bin", 134, 9)], "koban": [("cone", 76, 9), ("bike3", 2, 12)], "clinic": [("plant", 20, 8), ("plant2", 112, 8)], "sento": [("plant", 4, 8), ("crate", 128, 9)], "records": [("sign", 60, 14), ("bike", 24, 12)],
 "ramen": [("plant", 4, 7), ("plant", 18, 7), ("sign", 119, 13)], "bar": [("crate", 102, 9), ("crate2", 119, 9), ("sign", 30, 13), ("plant", 8, 8)], "books": [("bike", 12, 14), ("vending", 116, 9), ("plant", 74, 7)], "mart": [("bin", 24, 8), ("bin2", 39, 8), ("bike2", 130, 13)], "sushi": [("crate", 6, 9), ("sign", 50, 12)],
 "laundry": [("bench", 24, 17), ("vending", 72, 10)], "arcade": [("sign", 28, 13), ("vending2", 84, 9)], "tailor": [("box", 24, 11), ("box", 44, 10)], "home": [("plant", 8, 8), ("plant2", 96, 8), ("bike2", 6, 22)], "cafe": [("sign", 60, 13), ("plant", 6, 8), ("plant", 92, 8)], "karaoke": [("sign", 92, 13), ("vending", 22, 9)],
 "bakery": [("crate", 6, 9), ("crate2", 10, 18), ("post", 98, 9)], "pharmacy": [("bench", 40, 17)], "tea": [("plant", 6, 8), ("plant2", 48, 8), ("sign", 112, 12)], "grill": [("crate2", 4, 9), ("crate", 20, 9), ("sign", 58, 13)], "camera": [("vending", 22, 9), ("bike2", 56, 13)], "flats_w": [("bike", 20, 12), ("bike3", 116, 13)], "flats_e": [("bench", 24, 17), ("bin", 150, 9), ("bin2", 164, 9)]}
FLOOR = {"sento": "kawara", "home": "kawara", "tea": "kawara"}

def light_map(lights, W, H):
    L = np.zeros((H, W, 3), np.float32); bay = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16; dit = np.tile(bay, (H // 4 + 1, W // 4 + 1))[:H, :W]
    for x, y, r, c, k, flat in lights:
        x0, x1, y0, y1 = max(0, int(x - r)), min(W, int(x + r) + 1), max(0, int(y - r * flat)), min(H, int(y + r * flat) + 1)
        if x1 <= x0 or y1 <= y0: continue
        yy, xx = np.mgrid[y0:y1, x0:x1]; f = np.clip(1 - np.sqrt((xx - x) ** 2 + ((yy - y) / flat) ** 2) / r, 0, 1) ** 1.3 * k
        L[y0:y1, x0:x1] += (np.floor(f * 9 + dit[y0:y1, x0:x1] * .8) / 9)[..., None] * np.array(c) / 255
    L = L / (1 + .28 * L); return Image.fromarray((np.clip(L / 2, 0, 1) * 255).astype(np.uint8))
def pack(pics, to):
    """all the things in one picture (and what shines of them in another); gives where each is"""
    aw = 512; x = y = row = 0; atlas = {}
    for n, (t, _) in sorted(pics.items(), key=lambda q: -q[1][0].h):
        if x + t.w + 1 > aw: x = 0; y += row + 1; row = 0
        atlas[n] = [x, y, t.w, t.h]; x += t.w + 1; row = max(row, t.h)
    P = Image.new("RGBA", (aw, y + row + 1), (0,)*4); Q = P.copy()
    for n, (x, y, w, h) in atlas.items(): P.paste(pics[n][0].im, (x, y)); Q.paste(pics[n][0].glow, (x, y))
    P.save(to + ".png"); Q.save(to + "_glow.png"); return atlas

def build():
    rnd = random.Random(21); left = 40; x = left; at = {}
    for i, n, w, h, gap in ROW: at[i] = (x, w, h, gap); x += w + gap
    end = x; W = end + 330; s = City(W, H); s.behind(rnd)
    s.r(0, B - DEEP, W, DEEP, "5c5a66")
    for i, (x, w, h, gap) in at.items(): s.gap(x + w, gap, i == "pharmacy")
    s.gap(0, left); s.street([at["koban"][0] + 100, at["books"][0] + 186, at["pharmacy"][0] + 146, end + 20], rnd)
    A = lambda a, b: (a[0], a[1], b[0], b[1])
    CR = ("f0e6cc", "cfc4a8"); boxes = []; ladders = []; houses = []; doors = {}
    G = {"koban": lambda w, h: s.house(w, h, g("c9ccd2", "e8eaee", "a0a4ae"), GREY, "KOBAN", ("2f4a8a", "4a6cba", "1f3262", "ffffff", None), None, s.g_koban, rnd, ".", False, "tile"),
     "clinic": lambda w, h: s.house(w, h, g("dfe8e2", "f8fffa", "b8c8be"), GREEN, "HINODE CLINIC", ("f4fffa", "ffffff", "a8c4b4", "2a9a62", None), None, s.g_clinic, rnd, "10", True),
     "sento": lambda w, h: (s.house(w, h, g("e6dcc4", "fff4dc", "c4b698"), GREY, "TSURU-NO-YU", ("3a2a22", "5e4636", "221612", "ffe6b0", "c88a3a"), None, lambda x, q: s.g_wood(x, q, curtain=("27408a", "4a6cba", "182a5e")), rnd, "101", False, "post"), s.tiles(w, h, "46526c", "66728e", "343d54")),
     "records": lambda w, h: s.house(w, h, g("8a5a6a", "ac7a8a", "6c4452"), BLUEG, "MIDORI RECORDS", ("16202a", "2e4050", "0c1218", "b0ffd8", "2fd48a"), A(("2f7a5a", "20583f"), CR), s.g_records, rnd, "0100", True, "tile"),
     "mart": lambda w, h: s.house(w, h, g("d4dadc", "f2f6f6", "aab4b8"), GREY, "MIMASU MART", ("2fbf6a", "6ae09a", "1f8a4a", "ffffff", "14703a"), A(("f0843a", "c0602a"), ("f4fbff", "c8d4dc")), s.g_mart, rnd, "00", True),
     "sushi": lambda w, h: s.house(w, h, g("3f86a8", "62a8c8", "2f6884"), GREEN, "NAMI SUSHI", ("f0e6cc", "fffaea", "bfb091", "27608a", None), None, lambda x, q: s.g_wood(x, q, curtain=("f0ead8", "ffffff", "c0b8a0"), mark="d8402f"), rnd, "10", False),
     "laundry": lambda w, h: s.house(w, h, g("7fb2cc", "a6d2e6", "628fa8"), BLUEG, "AWA COIN LAUNDRY", ("f4fbff", "ffffff", "a8c0cc", "2a7ab0", "a8e0ff"), A(("3f9fd8", "2c78a8"), ("f4fbff", "c8d8e0")), s.g_laundry, rnd, "0010", False, "tile"),
     "arcade": lambda w, h: (s.house(w, h, g("4a3470", "6a4e98", "382658"), BLUEG, "PIXEL DEN", ("140c24", "3a2460", "0a0614", "ffe0f4", "ff3d8b"), None, s.g_arcade, rnd, "0100", True), s.box(w - 24, -h + 8, 18, 82, "140c24", "3a2460", "0a0614"), [s.r(w - 21, -h + 12 + q * 9, 12, 7, ["ff3d8b", "ffd45a", "4ae0ff", "7aff8a"][q % 4], True) for q in range(8)], s.light(w - 15, -h + 48, 74, "ff5ab0", .9, .9)),
     "tailor": lambda w, h: s.house(w, h, g("a8845a", "c8a67a", "866642"), BROWN, "HOSHI TAILOR", ("3a4a3a", "5a6e58", "263226", "e8dcb8", None), A(("7a5a3a", "5a4028"), CR), s.g_shut, rnd, "01", True, "post"),
     "home": lambda w, h: s.home(w, h, rnd),
     "cafe": lambda w, h: s.house(w, h, g("e0b868", "f8d890", "b8924a"), SAND, "SORA CAFE", ("4a3a2a", "6e5842", "2e2218", "ffe6b0", None), A(("c9803a", "9c602a"), CR), s.g_cafe, rnd, "0110", False),
     "karaoke": lambda w, h: (s.house(w, h, g("7a4a90", "9e6cb6", "5e3670"), GREY, "NIJI KARAOKE", ("1e1030", "44286a", "100818", "ffe8ff", "c86aff"), None, s.g_karaoke, rnd, "010010", True, "tile"), [s.r(22 + q * 15, -h + 5, 13, 2, ["ff5a5a", "ffa04a", "ffe05a", "6ae07a", "5ac8ff", "6a7aff", "c86aff"][q % 7], True) for q in range((w - 26) // 15)], s.light(w // 2, -h + 8, 80, "c88aff", .7, .6)),
     "bakery": lambda w, h: s.house(w, h, g("f0b0bc", "ffd0d8", "cc8a98"), BROWN, "MOMO BAKERY", ("fff4e4", "ffffff", "d8c4a8", "c0506a", None), A(("e87a90", "bc586e"), CR), s.g_shut, rnd, "00", False),
     "pharmacy": lambda w, h: s.house(w, h, g("8cc4a0", "b0e0c0", "6ca080"), GREEN, "FUJI PHARMACY", ("f4fffa", "ffffff", "a8c4b4", "d0402f", None), A(("3dbf7a", "2c905a"), CR), s.g_shut, rnd, "0001", True, "tile"),
     "tea": lambda w, h: (s.house(w, h, g("d8d0b4", "f2ecd2", "b4ab8c"), GREY, "YUKI TEA HOUSE", ("3a5a3a", "587e54", "263e28", "f0ead8", None), None, lambda x, q: s.g_wood(x, q, "ffd890", ("6a9a4a", "8fc25a", "4a7234"), "f0ead8", "ffcf7a"), rnd, "0100", False, "post"), s.tiles(w, h, "4a5a50", "6a7e70", "36443c")),
     "grill": lambda w, h: s.house(w, h, g("9c5a40", "c07a5a", "7a4430"), BROWN, "TAKA GRILL", ("2a1a16", "4e342a", "160c0a", "ffd8a0", "ff7a2e"), None, lambda x, q: s.g_wood(x, q, "ff9a4a", ("c63a30", "e86450", "93282a"), "fff0d8"), rnd, "10", False, "tile"),
     "camera": lambda w, h: s.house(w, h, g("c8a04a", "e8c470", "a07c34"), GREY, "SUMI CAMERA", ("20202a", "40404e", "121218", "ffe08a", "ffb32b"), A(("3a3a46", "26262e"), ("e8b838", "b88a28")), s.g_camera, rnd, "0100", True),
     "flats_w": lambda w, h: s.house(w, h, g("8a98a8", "aebac8", "6e7a8a"), GREY, "AOBA HEIGHTS", ("5a6878", "7e8c9c", "424e5c", "ffffff", None), None, s.g_flats, rnd, "b", True),
     "flats_e": lambda w, h: s.house(w, h, g("a08a98", "c4aebc", "806c7a"), BLUEG, "KAZE MANSION", ("5e4a58", "82697a", "443440", "ffffff", None), None, s.g_flats, rnd, "b", True, "tile")}
    for i, n, w, h, gap in ROW:
        x = at[i][0]; s.oy = B; s.ox = x
        if i == "station": s.station(w, h)
        elif i in ("ramen", "bar", "books"): s.oy = B - 146; s.ox = x - {"ramen": -14, "bar": 152, "books": 326}[i]; getattr(s, i)()
        else: G[i](w, h)
        s.ox = s.oy = 0; boxes.append([x, x + w, B - DEEP, B, 0, h, FLOOR.get(i, "roof")]); houses.append({"id": i, "n": n, "x0": x, "x1": x + w, "h": h})
        if i in AWNING: a = 16 if LADDER.get(i) else 6; boxes.append([x + a, x + w - 6, B, B + 7, 34, 41, "wood"])
        if LADDER.get(i): ladders.append([x + 8, h])
    ladders.append([at["bar"][0] + 143, 86]); s.ladder(at["bar"][0] + 139, B - 86, 86)
    s.ox, s.oy = end, B; s.wall(330); s.ox = s.oy = 0; boxes.append([end, W, B - DEEP, B, 0, 34, "roof"]); s.shade(0, B, W, 5, .72)
    props = []; pics = {k: f() for k, f in MAKE.items()}
    def put(n, x, y, z=0, f="roof"):
        t, solid = pics[n]; base = solid[0][0] if solid else 0
        if z == 0 or z in [q[3] for q in ROW]: s.shade(x + 2, y - z - 1, t.w - 1 if n not in ("lamp", "bus", "torii") else 12, 4, .7) if n not in ("plank",) else None
        props.append([n, x, y, z])
        for a, b, d, z0, z1, fl in solid: boxes.append([x + a, x + b, y - d, y, z + z0, z + z1, fl])
        for lx, ly, r, c, k, fl in t.lights: s.lights.append((x + lx, y - z - t.h + ly, r, c, k, fl))
    for i, (x, w, h, gap) in at.items():
        for n, a, b in ROOF.get(i, []): put(n, x + a, B + b, h)
        for n, a, b in FRONT.get(i, []): put(n, x + a, B + b)
    x, w, h, _ = at["ramen"]; put("plank", x + w - 2, B - 30, 80)
    traps = {}                                                          # a hatch in every roof where somebody may call from: where nothing stands
    for i, (x, w, h, gap) in at.items():
        if i in ("station", "koban", "home", "bar", "flats_w", "flats_e", "arcade", "karaoke"): continue
        best = None
        for a in range(x + 16, x + w - 42, 2):
            for y in range(B - DEEP + 26, B - 12, 2):
                r = min([max(bx[0] - (a + 28), a - bx[1], 0) + max(bx[2] - y, (y - 18) - bx[3], 0) for bx in boxes if bx[4] >= h - 1 and bx[0] >= x and bx[1] <= x + w] + [min(abs(a + 14 - (q[0] + 5)) - 24 for q in ladders if x <= q[0] <= x + w)] if any(x <= q[0] <= x + w for q in ladders) else [max(bx[0] - (a + 28), a - bx[1], 0) + max(bx[2] - y, (y - 18) - bx[3], 0) for bx in boxes if bx[4] >= h - 1 and bx[0] >= x and bx[1] <= x + w] + [40])
                r = min(r, 14) * 100 - abs(a + 14 - x - w / 2) * .3 - abs(y - (B - 26)) * .2
                if best is None or r > best[0]: best = (r, a, y)
        traps[i] = [best[1] + 14, best[2] - 8, h]; put("trap", best[1], best[2], h)
    px, st = at["bar"][0] + 140, at["station"]                          # the way to the test area, and back; the bell for another fight
    portal = {"down": [px, B + 37, 0], "up": [st[0] + st[1] - 24, B - 18, st[2]], "bell": [st[0] + 20, B - 18, st[2]]}
    put("portal0", px - 17, B + 36, 0); put("portal0", portal["up"][0] - 17, B - 20, st[2]); put("bell", portal["bell"][0] - 10, B - 20, st[2])
    lamps = [18] + [x + w + gap // 2 - 10 for x, w, h, gap in at.values()][:-1] + [end + 44, end + 290]       # (between the houses: no sign is hidden)
    for x in lamps: put("lamp", x, B + 38)
    put("taxi", at["books"][0] + 14, B + 68); put("bus", at["mart"][0] + 60, B + 37); put("bench", at["mart"][0] + 84, B + 37)
    for i, a in (("sento", 40), ("laundry", 20), ("home", 40), ("grill", 30), ("flats_e", 60)): put("bench", at[i][0] + a, B + 133)
    for i, a in (("clinic", 60), ("arcade", 30), ("tea", 40)): put("vending2", at[i][0] + a, B + 133); put("bin", at[i][0] + a + 28, B + 133)
    put("torii", end + 110, B + 14); put("stone", end + 80, B + 12); put("stone", end + 226, B + 12); put("post", at["station"][0] + 172, B + 36)
    for i, a, n in (("koban", 2, "box"), ("ramen", 4, "bin"), ("laundry", 8, "crate"), ("bakery", 5, "bin2"), ("camera", 6, "box"), ("flats_w", 14, "crate2")): x, w, _, _ = at[i]; put(n, x + w + a, B - 44)
    # the pictures
    os.makedirs(OUT, exist_ok=True); s.im.save(f"{OUT}/world.png"); s.glow.save(f"{OUT}/world_glow.png")
    light_map(s.lights, W, H).save(f"{OUT}/light.png")
    m = Image.new("L", (W, H), 0)                                      # (what is a roof: the rest grows dark when she is up there)
    for i, (x, w, h, gap) in at.items(): o = 3 if i in FLOOR else 0; m.paste(255, (x - o, B - DEEP - h, x + w + o, B - h))
    m.save(f"{OUT}/roofs.png")
    atlas = pack(pics, f"{OUT}/props")
    json.dump({"w": W, "h": H, "front": B, "deep": DEEP, "boxes": boxes, "props": props, "atlas": atlas, "ladders": ladders, "houses": houses, "row_end": end, "people": people.sheet(f"{OUT}/people.png"),
               "folk": [], "traps": traps, "portal": portal, "taxi": [at["books"][0] + 104, B + 40], "bounds": [8, W - 8, B - DEEP + 4, B + 131], "dummy": [at["home"][0] + 92, B - 24, 80], "door": [at["bar"][0] + 77, B], "doors": {**{i: next(q for q in s.doors if x < q < x + w) for i, (x, w, h, gap) in at.items() if i in ("home", "mart", "laundry", "clinic", "koban", "sento", "karaoke", "arcade")}, "bar": at["bar"][0] + 77, "ramen": at["bar"][0] - 95}, "jun": [at["home"][0] + at["home"][1] - 12, B + 31], "start": [at["bar"][0] + 74, B + 24]}, open(f"{OUT}/city.json", "w"))
    print(W, H, len(boxes), "boxes", len(props), "things", len(s.lights), "lights"); return s
if __name__ == "__main__":
    import bar, faces, folk, rooms
    build(); bar.build(); rooms.build(); json.dump(faces.sheet(f"{OUT}/faces.png"), open(f"{OUT}/faces.json", "w"))
