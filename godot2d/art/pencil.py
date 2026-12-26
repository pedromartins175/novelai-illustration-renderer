"""The pencil: a picture made of small rectangles, with what shines kept apart (glow) and a list of its lights. city.py draws with it."""
import random
from PIL import Image, ImageDraw
def C(h): return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))
GLYPH = {k: v.split("/") for k, v in {
 "A":"0110/1001/1001/1111/1001/1001/1001","B":"1110/1001/1001/1110/1001/1001/1110","D":"1110/1001/1001/1001/1001/1001/1110","E":"1111/1000/1000/1110/1000/1000/1111",
 "H":"1001/1001/1001/1111/1001/1001/1001","I":"1/1/1/1/1/1/1","K":"1001/1001/1010/1100/1010/1001/1001","L":"1000/1000/1000/1000/1000/1000/1111","M":"10001/11011/10101/10101/10001/10001/10001",
 "N":"1001/1101/1101/1011/1011/1001/1001","O":"0110/1001/1001/1001/1001/1001/0110","R":"1110/1001/1001/1110/1010/1001/1001","S":"0111/1000/1000/0110/0001/0001/1110","T":"11111/00100/00100/00100/00100/00100/00100",
 "U":"1001/1001/1001/1001/1001/1001/0110","C":"0110/1001/1000/1000/1000/1001/0110","F":"1111/1000/1000/1110/1000/1000/1000","G":"0111/1000/1000/1011/1001/1001/0111","J":"0011/0001/0001/0001/0001/1001/0110","P":"1110/1001/1001/1110/1000/1000/1000","V":"10001/10001/10001/01010/01010/00100/00100","W":"10001/10001/10101/10101/10101/11011/10001","Y":"10001/10001/01010/00100/00100/00100/00100","Z":"1111/0001/0010/0010/0100/1000/1111","-":"000/000/000/111/000/000/000","2":"0110/1001/0001/0010/0100/1000/1111","4":"1001/1001/1001/1111/0001/0001/0001",
 "X":"10001/10001/01010/00100/01010/10001/10001"," ":"00/00/00/00/00/00/00",
 "ラ":"0111110/0000000/1111111/0000001/0000010/0000100/0011000","ー":"0001000/0001000/0001000/0001000/0001000/0001000/0001000","メ":"0000010/0000010/0110100/0001100/0001010/0010000/1100000","ン":"1000000/0110001/0000001/0000010/0000100/0011000/1100000",
 "酒":"1011111/0001010/1011111/0011011/1010001/1011111/1011111"}.items()}

class Scene:
    def __init__(s, w, h, thing=False, seed=7):
        """thing: a picture of its own with nothing round it (a crate, a taxi)"""
        s.w, s.h, s.thing = w, h, thing; m = "RGBA" if thing else "RGB"; s.im = Image.new(m, (w, h)); s.d = ImageDraw.Draw(s.im)
        s.glow = Image.new("RGBA", (w, h), (0,)*4); s.g = ImageDraw.Draw(s.glow); s.lights = []; s.rnd = random.Random(seed); s.ox = s.oy = 0
    def r(s, x, y, w, h, c, lit=False):
        if w < 1 or h < 1: return
        x += s.ox; y += s.oy; b = (x, y, x + w - 1, y + h - 1); s.d.rectangle(b, fill=C(c) + ((255,) if s.thing else ()))
        s.g.rectangle(b, fill=C(c) + (255,) if lit else (0,)*4)          # (what stands in front hides a lit thing)
    def p(s, x, y, c, lit=False): s.r(x, y, 1, 1, c, lit)
    def box(s, x, y, w, h, c, hi, lo, line="1c1826"):
        s.r(x, y, w, h, line); s.r(x+1, y+1, w-2, h-2, c); s.r(x+1, y+1, w-2, 1, hi); s.r(x+1, y+1, 1, h-2, hi); s.r(x+w-2, y+2, 1, h-3, lo); s.r(x+2, y+h-2, w-3, 1, lo)
    def text(s, t, x, y, c, lit=False, k=1, down=False):
        for ch in t:
            g = GLYPH[ch]
            for j, row in enumerate(g):
                for i, b in enumerate(row):
                    if b == "1": s.r(x + i*k, y + j*k, k, k, c, lit)
            if down: y += 9
            else: x += (len(g[0]) + 1) * k
        return x
    def shade(s, x, y, w, h, f=.62):
        if s.thing: return                       # (its shadow lies on the ground: city.py)
        x += s.ox; y += s.oy; b = (max(0, x), max(0, y), min(s.w, x + w), min(s.h, y + h))
        if b[2] > b[0] and b[3] > b[1]: s.im.paste(s.im.crop(b).point(lambda v: int(v * f)), b[:2])
    def light(s, x, y, rad, c, k=1.0, flat=.7): s.lights.append((x + s.ox, y + s.oy, rad, C(c), k, flat))
    # ---- houses
    def roof(s, x, y, w, h, c, hi, lo):
        s.r(x, y, w, h, c)
        for yy in range(y + 10, y + h - 4, 12): s.r(x, yy, w, 1, lo)
        for xx in range(x + 18, x + w - 4, 24): s.r(xx, y, 1, h, lo)
        for _ in range(w * h // 60): s.p(s.rnd.randrange(x, x + w), s.rnd.randrange(y, y + h), s.rnd.choice([hi, lo]))
        s.r(x, y, 4, h, hi); s.r(x + 4, y, 2, h, lo); s.r(x + w - 4, y, 4, h, hi); s.r(x + w - 5, y, 1, h, lo); s.r(x + w - 1, y, 1, h, lo); s.r(x, y, 1, h, "2a2636")
        s.r(x, y + h - 6, w, 6, hi); s.r(x, y + h - 7, w, 1, lo); s.r(x, y + h - 1, w, 1, "2a2636")
    def window(s, x, y, w, h, lit, c="ffd98a", frame="3a3140"):
        s.r(x - 1, y - 1, w + 2, h + 2, frame); s.r(x - 2, y + h + 1, w + 4, 1, "d8cfc0"); s.r(x - 2, y + h + 2, w + 4, 1, "4a4352")
        if lit:
            s.r(x, y, w, h, c, True); s.r(x, y, w, 2, "fff0c0", True); s.r(x, y, 3, h, "e8a860", True); s.r(x + w - 3, y, 3, h, "e8a860", True); s.light(x + w // 2, y + h, 34, c, .5)
        else:
            s.r(x, y, w, h, "46587a"); s.r(x, y, w, 2, "384664")
            for i in range(min(w, h) - 3): s.p(x + 2 + i, y + h - 3 - i, "7f9ac0"); s.p(x + 3 + i, y + h - 3 - i, "6782aa")
        s.r(x + w // 2, y, 1, h, frame)
    def ac(s, x, y):
        s.box(x, y, 17, 12, "cfd0cc", "ecece6", "9c9ea2"); s.r(x+2, y+2, 9, 8, "8a8d94"); s.r(x+4, y+3, 5, 6, "5c606c"); s.r(x+6, y+5, 1, 2, "cfd0cc"); s.r(x+13, y+3, 2, 1, "8a8d94"); s.r(x+13, y+5, 2, 1, "8a8d94"); s.shade(x+1, y+12, 17, 2)
    def lantern(s, x, y, t="", c="e8452f"):
        s.r(x + 4, y - 3, 1, 3, "2a1e26"); s.r(x + 2, y, 5, 1, "2a1e26")
        s.r(x + 1, y + 1, 7, 11, c, True); s.r(x, y + 3, 9, 7, c, True); s.r(x + 2, y + 3, 4, 7, "ff7a4a", True); s.r(x + 3, y + 4, 2, 5, "ffc07a", True)
        for yy in (2, 5, 8, 11): s.r(x + 1, y + yy, 7, 1, "b52c26", True)
        s.r(x + 2, y + 12, 5, 1, "2a1e26"); s.light(x + 4, y + 8, 40, "ff7a48", .75)
    def ladder(s, x, y, h):       # (yellow: here one can climb)
        s.r(x - 1, y, 11, h, "2a2636")
        for yy in range(y, y + h, 4): s.r(x, yy, 9, 1, "e0b040"); s.r(x, yy + 1, 9, 1, "a87c2a")
        s.r(x, y, 2, h, "e8bc4c"); s.r(x + 7, y, 2, h, "c4963a")
    def alley(s, x, w):
        s.r(x, 0, w, 146, "4c4a56")
        for y in range(4, 146, 9): s.r(x, y, w, 1, "42404c"); s.p(x + s.rnd.randrange(w), y + 4, "5c5a66")
        s.r(x, 0, 5, 146, "35333f"); s.shade(x, 0, w, 146, .8)
    def door_light(s, x, y, w, c, k=1.0): s.light(x + w // 2, y + 4, 62, c, k, .55)

    # ---- things
    def vending(s, x, y):
        s.r(x, y, 25, 37, "1c1826"); s.r(x+1, y+1, 23, 35, "d9dfe4"); s.r(x+1, y+1, 23, 4, "f6f8f8"); s.r(x+21, y+5, 3, 31, "a4adb8"); s.r(x+3, y+4, 18, 18, "e4f6ff", True)
        for j in range(3):
            for i in range(5): c = ["d8402f", "3f7ac8", "4a9a5a", "f0b840", "7a4a30"][(i + j * 2) % 5]; s.r(x+4+i*3+i//3, y+6+j*6, 2, 3, c, True)
            s.r(x+3, y+9+j*6, 18, 1, "8ea2b4", True)
        s.r(x+3, y+24, 9, 3, "d8402f"); s.r(x+15, y+24, 4, 4, "4b5362"); s.r(x+16, y+25, 1, 1, "7affa0", True); s.r(x+4, y+30, 16, 4, "3b4250"); s.shade(x, y+37, 26, 2); s.light(x + 12, y + 38, 50, "bfe6ff", .85, .55)
    def plant(s, x, y, c="b8603c"):
        s.r(x+1, y+8, 9, 7, "1c1826"); s.r(x+2, y+8, 7, 6, c); s.r(x+2, y+8, 7, 1, "d8845a"); s.r(x+7, y+9, 2, 5, "8a4430")
        for a, b, k in ((0,3,"2f5f3c"),(3,0,"3f7a46"),(6,2,"2f5f3c"),(2,4,"5a9a4e"),(5,5,"3f7a46"),(4,2,"74b45c")): s.r(x+a, y+b, 5, 4, k)
        s.shade(x+1, y+15, 10, 2)
    def crate(s, x, y, c=("d8a040", "f0c468", "a87428")):
        s.box(x, y, 16, 12, *c); s.r(x+3, y+4, 4, 3, "6a4420"); s.r(x+9, y+4, 4, 3, "6a4420")
        for i in range(3): s.r(x+2+i*4, y-2, 3, 4, "6a3c28"); s.r(x+3+i*4, y-3, 1, 1, "e0c890")
        s.shade(x+1, y+12, 16, 2)
    def sign(s, x, y):
        s.r(x, y, 15, 20, "1c1826"); s.r(x+1, y+1, 13, 17, "7a4a30"); s.r(x+2, y+2, 11, 13, "2c3a36"); s.r(x+4, y+4, 7, 1, "f0ead8"); s.r(x+4, y+7, 5, 1, "ffb8a0"); s.r(x+4, y+9, 7, 1, "f0ead8"); s.r(x+4, y+11, 4, 1, "a8d8ff"); s.shade(x+1, y+20, 16, 2)
    def bike(s, x, y, c="4ab0a0"):
        l = "20202c"
        for cx in (x + 6, x + 24):
            s.d.ellipse((cx-6, y+6, cx+6, y+18), outline=C(l)); s.d.ellipse((cx-5, y+7, cx+5, y+17), outline=C("8a90a0")); s.p(cx, y+12, "d8dce0")
        for a in (((6,12),(12,5)),((12,5),(21,5)),((21,5),(15,13)),((15,13),(6,12)),((15,13),(11,3)),((24,12),(20,2))): s.d.line([(x+a[0][0], y+a[0][1]), (x+a[1][0], y+a[1][1])], fill=C(c), width=2)
        s.r(x+8, y+1, 7, 2, l); s.r(x+18, y, 5, 2, l); s.r(x+22, y+1, 8, 6, "a87848"); s.r(x+22, y+1, 8, 1, "d0a068"); s.r(x+23, y+4, 7, 1, "805830")
    def lamp(s, x, y):
        s.shade(x - 3, y - 1, 12, 3); s.r(x-1, y-4, 7, 4, "1c1826"); s.r(x, y-4, 5, 3, "4c5266"); s.r(x+1, y-74, 3, 71, "1c1826"); s.r(x+2, y-74, 1, 70, "6c738a"); s.r(x-6, y-78, 17, 4, "1c1826"); s.r(x-5, y-77, 15, 1, "6c738a"); s.r(x-4, y-74, 13, 2, "fff2c4", True); s.light(x+2, y-6, 78, "ffe0a0", 1.0, .55)
    def taxi(s, x, y):
        s.shade(x + 2, y + 31, 78, 5, .55); L = "17141f"
        P = lambda pts, c: (s.d.polygon([(x+a, y+b) for a, b in pts], fill=C(c)), s.g.polygon([(x+a, y+b) for a, b in pts], fill=(0,)*4))
        P([(0,18),(2,15),(14,13),(22,2),(25,0),(54,0),(58,2),(66,13),(77,15),(80,18),(80,29),(78,31),(2,31),(0,29)], L)
        P([(1,18),(3,16),(15,14),(23,3),(26,1),(53,1),(57,3),(65,14),(76,16),(79,19),(79,28),(77,30),(3,30),(1,28)], "e8b838")
        s.r(x+25, y+1, 29, 2, "ffe07a"); s.r(x+4, y+16, 72, 1, "ffe07a"); s.r(x+2, y+22, 77, 3, "2f5f50"); s.r(x+2, y+26, 77, 4, "b88a28")
        P([(18,14),(25,5),(38,5),(38,14)], "2b3550"); P([(41,14),(41,5),(54,5),(61,14)], "2b3550"); P([(24,13),(30,6),(33,6),(27,13)], "6b84ac"); P([(46,13),(50,6),(53,6),(49,13)], "6b84ac")
        s.r(x+39, y+15, 1, 14, "a87c22"); s.r(x+18, y+16, 1, 12, "a87c22"); s.r(x+60, y+16, 1, 12, "a87c22"); s.r(x+33, y+18, 4, 1, "6a4c18"); s.r(x+55, y+18, 4, 1, "6a4c18")
        for cx in (16, 64):
            s.d.ellipse((x+cx-7, y+22, x+cx+7, y+36), fill=C(L)); s.d.ellipse((x+cx-4, y+25, x+cx+4, y+33), fill=C("a0a4b0")); s.d.ellipse((x+cx-2, y+27, x+cx+2, y+31), fill=C("5a5e6c"))
        s.r(x+76, y+18, 3, 4, "fff2c4", True); s.r(x+1, y+18, 2, 4, "e0382c", True)
        s.r(x+30, y-6, 20, 7, L); s.r(x+31, y-5, 18, 5, "fff2c4", True); s.text_small(x + 33, y - 4)
        s.light(x+40, y-1, 26, "ffe8a0", .5, .8); s.light(x + 96, y + 26, 30, "ffeeb8", .75, .45)
    def text_small(s, x, y):
        for i, g in enumerate(("111/010/010", "010/111/101", "101/010/101", "1/1/1")):
            for j, r in enumerate(g.split("/")):
                for k, b in enumerate(r):
                    if b == "1": s.p(x + i*4 + k, y + j, "3a3040", True)
    def cat(s, x, y):
        for j, r in enumerate(["..........LL", "L.L.......L.", "LLLL......L.", "LyLyLLLLLLL.", "LLLLOOOOOOL.", ".LLOOOOOOOL.", "..LOOLLLOOL.", "..LLL...LLL."]):
            for i, c in enumerate(r):
                if c != ".": s.p(x+i, y+j, {"L": "2a2230", "O": "4a4050", "y": "ffd84a"}[c], c == "y")
