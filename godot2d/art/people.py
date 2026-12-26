"""The people of Lantern Street 2D, drawn by script. Every part is a small map of letters; a pose puts the parts together,
then a dark line goes round the whole. people.sprite(who, view, frame) -> RGBA 28x36, feet at y 34."""
from PIL import Image
W, H = 28, 36
VIEWS = ("down", "up", "right", "left")

def rgb(h): return tuple(int(h[i:i+2], 16) for i in (0, 2, 4)) + (255,)
SKIN = {"her": ("f4c9a4", "d49a78", "b87860"), "marcus": ("eebb92", "cb8f6a", "a96a50"), "hugo": ("d49c6c", "ae7550", "86543c")}
PAL = {
 "her": {"K": "a83a24", "k": "cf5a30", "j": "f08a4c", "h": "74261e", "b": "ee9f8a", "R": "1f8f8a", "r": "14605f", "q": "4cc4b4", "W": "f3ead6", "w": "c9bca8",
         "P": "3a4a5c", "p": "263244", "o": "546a80", "F": "f4f1ea", "f": "b9b7c2", "E": "2b1d30", "M": "c8444e", "e": "3f7a62", "L": "2b2d3d"},
 "marcus": {"K": "6e4428", "k": "8f5e38", "j": "a99a8c", "R": "4676c0", "r": "2f5296", "q": "6b9ada", "W": "e9e2d2", "w": "b7b0a4",
         "A": "33323f", "a": "242430", "z": "4b4a5a", "P": "2f2c38", "p": "211f2a", "o": "403d4c", "F": "4a3026", "f": "33201c", "E": "2b1d22", "M": "8c443c", "L": "211f2a", "B": "573420"},
 "hugo": {"K": "2f2c34", "k": "4c4852", "j": "8d8a90", "R": "e2dccb", "r": "b3ab9e", "q": "f6f1e2", "A": "56604e", "a": "3e4639", "z": "717c64",
         "T": "a33a3a", "Y": "f2c14a", "V": "1d2130", "C": "34405e", "c": "4e5e86", "P": "4a4640", "p": "34312e", "o": "5e5a52", "F": "2c2422", "f": "1c1716", "E": "1f1618", "M": "7a3a34", "L": "2a2320", "B": "2a2320"},
}
LINE = {"her": "1c1526", "marcus": "1b1420", "hugo": "1b1520"}

HEAD = {
"her": {"down": """
...KKKKKK...
..KkjjkkKKK.
.KkjjkkKKKKK
.KkkKkkKkKKK
KkkKkKKSKkKK
KkKKSKSSSKKK
KKSSSSSSSSKh
KESEESSEESEh
KKSWeSSeWSKh
KKbSSSSSSbKh
KKKsSMMSsKKh
KKK.sSSs.KKh""", "up": """
...KKKKKK...
..KkjjkkKKK.
.KkjjkkkKKKK
.KkkkKkkKKKK
KkkkKKkkKKKK
KkkKKKkkKKKh
KkkKKKkKKKKh
KkkKKkkKKKKh
KkkKKkkKKKKh
KkKKKkKKKKKh
KkKKkkKKKKKh
KkKKkKKKKKKh""", "right": """
...KKKKKK...
..KkjjkkKKK.
.KkjjkkkKKKK
KkkkkkKKkKKK
KkkKKkKKkKKK
KkKKkKKKKSKK
KkKKkKKSSSSK
KkKKKKSSSEE.
KkKKKKsSSeW.
KKKKKKSbSSSS
KKKKKKsSSSM.
KKKKK..sSSs.""", },
"marcus": {"down": """
...KKKKKK...
..KkkKKKKK..
.KkSSSSSSKK.
.KSSSSSSSSK.
.jSSSSSSSSj.
SjBBBSSBBBjS
SsSESSSSESsS
.sSSSssSSSs.
.KSSStsSSSK.
.KKKKKKKKKK.
.KkKKMMKKKK.
..KkKKKKKK..
...KKKKKK...""", "up": """
...KKKKKK...
..KkkKKKKK..
.KkkkKKKKKK.
.KkSSSsKKKK.
.KkSSssKKKK.
SKKkssKKKKKS
SjKKKKKKKKjs
.jKKKKKKKKj.
.jKKKKKKKKj.
..KsssssSK..
..SSSSSSSs..
..sSSSSSss..
...ttttt....""", "right": """
...KKKKKK...
..KkkKKKKK..
.KkkKKSSSSS.
.KkKKSSSSSS.
.KKKjSSSSSS.
.KKjjSSSBBB.
.KKSsSSSSES.
.KjStSSSSSSS
..jKKSSSSSSs
..SKKKKKKKK.
..sSKKKKKMK.
....KkKKKKK.
.....KKKKK..""", },
"hugo": {"down": """
...cCCCCCC..
..ccCCCCCCC.
.CcCCCCCCCCC
.CCCCYYCCCCC
.VVVVVVVVVV.
.jVVVVVVVVj.
SjSjjSSjjSjS
SsSESSSSESsS
.sSSSssSSSs.
.SSSStsSSSS.
.kKKKKKKKKk.
..kKKMMKKk..
...kKKKKk...""", "up": """
...cCCCCCC..
..ccCCCCCCC.
.CcCCCCCCCCC
.CCCCCCCCCCC
.VVVVVVVVVV.
.KkKKKKKKKK.
SjKKKKKKKKjS
sjKjKKKKjKjs
.jjKKKKKKjj.
..sSSSSSSs..
..SSsSSsSS..
..sSSSSSSs..
...tttttt...""", "right": """
...cCCCCC...
..ccCCCCCCC.
.CcCCCCCCCCC
.CCCCCCCCCYC
.VVVVVVVVVVV
.KKKjSSSVVVV
.KKjsSSSjjS.
.KjStSSSSES.
..jSsSSSSSSS
..SSSSSSSSSs
..sSkKKKKKK.
....kKKKKMK.
.....kKKKK..""", }}
BODY = {
"her": {"down": """
....RsSsR...
..RRWssWRR..
.qRRWWWWRRr.
.qRRWWWWRRr.
.qRRWWWwRRr.
..RRWWWwRr..
..RRWWWwRr..
..qRWWwwRr..
..LLLLLLLL..""", "up": """
....RRRR....
..RRRRRRRR..
.qRRRRRRRRr.
.qRRRRRRRRr.
..RRRRRRRr..
..RRRRRRRr..
..WWWWWWWw..
..WWWWWWWw..
..rrrrrrrr..""", "right": """
....RRRs....
...qRRRR....
...qRRRRW...
...RRRRRWW..
...RRRRRWW..
...qRRRRW...
...WWWRRW...
...WWWRRW...
...LLLLLL..."""},
"marcus": {"down": """
...RRsssRRR...
.qRRRRssRRRRr.
qRRRWRRRRWRRRr
qRRRWRRRRWRRRr
qRRAAAAAAAARRr
qRzAAAAAAAAaRr
qRzAAAAAAAAaRr
.RzAAWWWWAAar.
.RzAAwwwwAAar.
..zAAAAAAAAa..
..zAAAAAAAAa..""", "up": """
...RRRRRRRR...
.qRRRWRRWRRRr.
qRRRRWWWWRRRRr
qRRRRRWWRRRRRr
qRRRRWRRWRRRRr
qRRRWRRRRWRRRr
qAAAAAWWAAAAAa
.RRRRWaaWRRRr.
.RRRRwRRwRRRr.
..PPPPwPwPPP..
..PPPPPPPPPp..""", "right": """
....RRRRs.....
..qRRRRRWR....
.qRRRRRWRRR...
.qRRRRRWAAAA..
.qRRRRRAAAAAa.
.WRRRRAAAAAAAa
.AAAAAAAAAAAAa
.WRRRRAAAWWAAa
..RRRRAAAwwAA.
..PPPAAAAAAAa.
..PPPAAAAAAa.."""},
"hugo": {"down": """
...RRsssRRR...
.qRzARTTRAARr.
qRzAARTTRAAaRr
qRzAAARTRAAaRr
qRzAAARTRAAaRr
qRzAAARTRAAaRr
qRzAAAATAAAaRr
.RzAzzAYAzzar.
.RzAAAAAAAAar.
..zAAAAYAAAa..
..LLLLLYLLLL..""", "up": """
...RRRRRRRR...
.qRzAAAAAAaRr.
qRzAAAAAAAAaRr
qRzAAAAAAAAaRr
qRzAAAAAAAAaRr
qRzAAAAAAAAaRr
qRzAAaaaaAAaRr
.RzAAAAAAAAar.
.RzAAAAAAAAar.
..zAAAAAAAAa..
..LLLLLLLLLL..""", "right": """
....RRRRs.....
..zARRRARR....
.zAARRRRAAR...
.zAAARRRAAAA..
.zAAARRRAAAAa.
.zAAAARRAAAAAa
.zAAAAAAAAAAAa
.zAAAAAAAzzAAa
..zAAAAAAAAAa.
..zAAAAAAAAa..
..LLLLLLLLLL.."""}}
# her long hair below the head: over the shoulders in front, down the back
LOCKS = {"down": """
KKK......KKh
KKh......KKh
KKh......Kh.
KK.......Kh.
.K.......h..""", "up": """
KkKKkKKkKKKh
.KkkKKkKKKh.
..KkKKkKKh..
....KKKh....""", "right": """
KkKKK.......
KkKKK.......
KkKKh.......
KKKh........
.KKh........
..h........."""}
# (an arm: rows from the shoulder down)
ARM = {"her": ["qR", "RR", "Rr", "Rr", "Rr", "Rr", "Ww", "Ss", "Ss"],
       "marcus": ["qR", "RRr", "RRr", "RRr", "WWr", "SSs", "SSs", "SSs", "SSs", "Ss"],
       "hugo": ["qR", "RRr", "RRr", "RRr", "RRr", "RRr", "RRr", "rrr", "SSs", "Ss"]}

def rows(s): return s.strip("\n").split("\n")

class Pen:
    def __init__(s, who):
        s.im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); s.px = s.im.load()
        s.pal = {k: rgb(v) for k, v in PAL[who].items()}
        s.pal.update(zip("Sst", map(rgb, SKIN[who])))
    def put(s, x, y, c):
        if 0 <= x < W and 0 <= y < H and c != ".": s.px[x, y] = s.pal[c]
    def map(s, rs, x, y, flip=False):
        for j, r in enumerate(rs):
            for i, c in enumerate(r[::-1] if flip else r): s.put(x + i, y + j, c)

def leg_front(p, x, top, ground, w, back):
    """one leg seen from the front or the back; ground: the last row of its shoe"""
    for y in range(top, ground - 1):
        for i in range(w): p.put(x + i, y, "o" if i == 0 else "p" if i == w - 1 else "P")
    for i in range(w):
        p.put(x + i, ground - 1, "F"); p.put(x + i, ground, "f")

def leg_side(p, hx, top, fx, ground, w, far):
    n = ground - 2 - top
    for y in range(top, ground - 1):
        k = (y - top) / max(1, n); x = round(hx + (fx - hx) * k)
        for i in range(w): p.put(x + i, y, "p" if far or i == 0 else "P" if i < w - 1 or w < 4 else "o")
    for i in range(w + 2): p.put(fx + i, ground, "f")
    for i in range(w + 1): p.put(fx + i, ground - 1, "f" if far else "F")

def sprite(who, view="down", frame=0, walking=False, pose=""):
    """frame 0..5 of a walk (or of a run); standing when not walking. pose: breath, run, rise, fall, land, climb, hang"""
    p = Pen(who); flip = view == "left"; v = "right" if flip else view
    big = who != "her"; g = 34
    head, body, arm = rows(HEAD[who][v]), rows(BODY[who][v]), ARM[who]
    bw = len(body[0]); bx = (W - bw) // 2; hx = (W - 12) // 2
    leg = 8 if big else 10                                  # (rows of leg below the body)
    bob = (0, 1, 0, 0, 1, 0)[frame] if walking else 0       # (up on the passing step)
    by = g - leg - len(body) + 1 - bob; hy = by - len(head) + (2 if big else 1)
    run = pose == "run"; air = pose in ("rise", "fall"); f = frame % 6; low = {"land": 4, "crouch": 5, "hurt": 6, "sit": 2}.get(pose, 0); by += low
    if run: by += (1, -1, 0, 1, -1, 0)[f]
    hy = by - len(head) + (2 if big else 1) + (1 if pose == "breath" else 0); top = by + len(body)
    w = 5 if big else 4
    if v == "right":
        lean = 2 if run else 1 if pose == "rise" else 0
        step = (4, 1, -3, -4, -1, 3)[f] if walking else 0; k = (0, 0, 0, 0, 2, 1)[f] if walking else 0; k2 = (0, 2, 1, 0, 0, 0)[f] if walking else 0
        cx = W // 2 - (3 if big else 2)
        s2 = -step + (1 if not walking else 0)
        if run: step = (7, 3, -4, -6, -3, 4)[f]; s2 = (-6, -3, 4, 7, 3, -4)[f]; k = (1, 0, 0, 3, 5, 3)[f]; k2 = (3, 5, 3, 1, 0, 0)[f]
        if pose == "rise": step, s2, k, k2 = 4, -4, 4, 1
        if pose == "fall": step, s2, k, k2 = 3, -3, 1, 3
        if pose == "land": step, s2 = 3, -3
        if pose == "haul": step, s2, k, k2, lean = ((-2, -5, 1, 4, 1), (5, -5, 6, 1, 3))[frame % 2]     # (from the side: both hands on the edge, then a knee over it)
        leg_side(p, cx + 1, top - 1, cx + s2, g - k2, w - (0 if big else 1), True)
        sw = (3, 1, -2, -3, -1, 2)[f] if walking else 0
        if run: sw = (6, 3, -3, -6, -3, 3)[f]
        if air: sw = -6 if pose == "rise" else 5
        ax = bx + (5 if big else 4)
        def swing(d, far):
            for j, r in enumerate(arm):
                x = ax + round(d * j / (len(arm) - 1))
                for i, c in enumerate(r): p.put(x + i, by + 2 + j, {"q": "r", "R": "r", "W": "w", "S": "s"}.get(c, c) if far else c)
        bx += lean // 2; ax += lean // 2
        if walking or run or air: swing(sw + 1, True)
        leg_side(p, cx, top - 1, cx + step, g - k, w - (0 if big else 1), False)
        if pose == "haul":
            for far in (True, False):
                for j, r in enumerate(arm):                      # (forward, and up: less so once she is over it)
                    x = ax + 1 + j + far; y = by + 3 - j * (6 if frame % 2 == 0 else -2) // 8
                    for i, c in enumerate(r): p.put(x, y + i, {"q": "r", "R": "r", "W": "w", "S": "s"}.get(c, c) if far else c)
                if far: p.map(body, bx, by)
        else: p.map(body, bx, by); swing(-sw, False)
        if not big:
            for j, q in enumerate(rows(LOCKS[v])): p.map([q], hx - 1 - (j * (1 + (f % 3 == 1)) // 5 if walking else j * (3 + (f % 3 == 1)) // 4 if run else j // 2 if air else 0) + lean, hy + len(head) + j - (j // 2 + 1 if run else 2 if pose == "fall" else 0))
        p.map(head, hx + (1 if big else -1) + lean, hy)
    else:
        l = (0, 0, 1, 3, 2, 1)[f] if walking else 0; r = (3, 2, 1, 0, 0, 1)[f] if walking else 0
        if run: l = (0, 0, 2, 5, 4, 2)[f]; r = (5, 4, 2, 0, 0, 2)[f]
        if pose == "rise": l, r = 1, 5
        if pose == "fall": l, r = 3, 1
        if pose in ("climb", "hang"): l, r = ((0, 5), (5, 0))[frame % 2] if pose == "climb" else (1, 0)
        lx = W // 2 - w - (0 if big else 0); rx = W // 2
        if pose == "hurt": lx -= 2; rx += 2          # (on the ground, the legs out in front of him)
        if pose == "crouch": lx -= 1; rx += 1
        leg_front(p, lx, top, g - l, w, v == "up"); leg_front(p, rx, top, g - r, w, v == "up")
        for y in range(top + 1, g + 1): 
            if p.px[W // 2 - 1, y][3] and y < g - 1 : p.px[W // 2 - 1, y] = p.pal["p"]
        a = (-1, 0, 0, 1, 0, 0)[f] if walking else (-2, -1, 1, 2, 1, -1)[f] if run else 0
        i = 0 if big else 1
        up = {"climb": ((-9, -5), (-5, -9))[frame % 2], "hang": (-9, -9), "fall": (-6, -6), "call": ((-9, -6), (-7, -9))[frame % 2]}.get(pose)
        if up:                                                    # (the arms are up: the hand first)
            for x, dy in ((bx - 2 + i, up[0]), (bx + bw - 1, up[1])): p.map(arm[::-1], x, by + 2 + dy)
        else:
            q2 = arm[:6] + arm[7:] if run else arm
            p.map(q2, bx - 2 + i, by + 1 + a); p.map([q[::-1] if len(q) == 2 and big else q for q in q2], bx + bw - 1, by + 1 - a)
        p.map(body, bx, by); p.map(head, hx, hy)
        if not big:
            s = (0, 1, 0, 0, -1, 0)[f] if walking else 0
            for j, q in enumerate(rows(LOCKS[v])): p.map([q], hx + (s if j > 3 else 0), hy + len(head) + j)
        for j in range(3, len(arm) - 1) if big else ():
            for x in (bx, bx + bw - 1):
                if by + j < H and p.px[x, by + j][3]: p.px[x, by + j] = p.pal["r"]
    im = p.im
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    src = im.copy().load(); out = im.load(); ln = rgb(LINE[who])
    for y in range(H):
        for x in range(W):
            if not src[x, y][3] and any(0 <= x+a < W and 0 <= y+b < H and src[x+a, y+b][3] for a, b in ((1,0),(-1,0),(0,1),(0,-1))): out[x, y] = ln
    return im
MOVES = {"her": [("idle", 2), ("walk", 6), ("run", 6), ("rise", 1), ("fall", 1), ("land", 1), ("climb", 2), ("hang", 1), ("haul", 2)], "marcus": [("idle", 2), ("walk", 6)], "hugo": [("idle", 2), ("walk", 6), ("sit", 1), ("call", 2), ("crouch", 2), ("hurt", 2)]}
def frame(who, view, move, i):
    if move == "idle": return sprite(who, view, 0, False, "breath" if i else "")
    if move == "walk": return sprite(who, view, i, True)
    if move in ("crouch", "hurt"): view = "down"
    im = sprite(who, "up" if move in ("climb", "hang") else view, i, False, move)
    if move in ("crouch", "hurt") and i: im = im.transform(im.size, Image.AFFINE, (1, 0, 0, 0, 1, 0)); top = im.crop((0, 0, W, 22)); im.paste((0,)*4, (0, 0, W, 22)); im.paste(top, (0, 1), top)      # (he breathes; the head goes down a little)
    return im
def sheet(path):
    """all of it in one picture: a line for each one's view, the moves one after the other; gives where each begins"""
    n = max(sum(k for _, k in m) for m in MOVES.values()); im = Image.new("RGBA", (n * W, len(MOVES) * 4 * H), (0,)*4); out = {"w": W, "h": H, "views": VIEWS, "who": {}}
    for r, (who, moves) in enumerate(MOVES.items()):
        x = 0; at = {}
        for m, k in moves:
            at[m] = [x, k]
            for i in range(k):
                for v, view in enumerate(VIEWS): im.paste(frame(who, view, m, i), ((x + i) * W, (r * 4 + v) * H))
            x += k
        out["who"][who] = {"row": r * 4, "moves": at}
    im.save(path); return out
