"""The people of Lantern Street 2D, drawn by script. Every part is a small map of letters; a pose puts the parts together,
then a dark line goes round the whole. people.sprite(who, view, frame) -> RGBA 28x36, feet at y 34."""
from PIL import Image
W, H = 52, 46
G = H - 8                        # the row their feet stand on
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

TAIL = {}                        # who -> what hangs over the legs (a coat): rows below the body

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
    big = who != "her"; g = G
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
        else: p.map(body, bx, by); p.map(TAIL.get(who, []), bx, top); swing(-sw, False)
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
        p.map(body, bx, by); p.map(TAIL.get(who, []), bx, top); p.map(head, hx, hy)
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

# ---- those who want a fight (men in their fifties; each kind in two colours, so that two of a kind can be told apart)
def _wide(rs): return [r[:4] + r[3] + r[4:10] + r[9] + r[10:] for r in rs]
HEAD["common"] = {"down": """
...SSSSSS...
..SSSSSSSs..
.SSSSSSSSSs.
.SSSSSSSSSs.
.jSSSSSSSsj.
SjBBSSSSBBjS
SsSESSSSESsS
.SSSSttSSSs.
.SSSStsSSSs.
.SKKKKKKKKs.
.sKKSMMSKKs.
..sSSSSSSs..
...ssssss...""", "up": """
...SSSSSS...
..SSSSSSSs..
.SSSSSSSSSs.
.SSSSSSSSSs.
.jSSSSSSSsj.
SKKjSSSSjKKS
SKKKKKKKKKKS
.KKKKKKKKKK.
..SSSSSSSs..
..SsSSSSsS..
..SSSSSSSs..
..sSSSSSSs..
...tttttt...""", "right": """
...SSSSSS...
..SSSSSSSS..
.SSSSSSSSSS.
.SSSSSSSSSS.
.KjSSSSSSSS.
.KKjSSSSBBB.
.KKSsSSSSES.
.KjStSSSSSSS
..SSSSSSSSSs
..SSSSSKKKK.
..sSSSSSKMK.
....sSSSSSS.
.....sssss.."""}
HEAD["fast"] = {"down": """
...jKKKKj...
..jKkkKKKj..
.KKkkKKKKKK.
.WWWWWWWWWw.
.jSSSSSSSSj.
SjBBSSSSBBjS
SsSESSSSESsS
.SSSSttSSSs.
.SSSStsSSSs.
.sSsSSSSsSs.
.jsSSMMSSsj.
..jsssssj...
....sssss...""", "up": """
...jKKKKj...
..jKkkKKKj..
.KKkkKKKKKK.
.WWWWWWWWWw.
.KKKKKKKKKK.
SKKKKKKKKKKS
SKkKKKKKKKKS
.KkKKKKKKKK.
.jKKKKKKKKj.
..SjKKKKjS..
..SSSSSSSs..
..sSSSSSSs..
...tttttt...""", "right": """
...jKKKKK...
..KKkkKKKKK.
.KKkkKKKKKKK
.WWWWWWWWWWw
.KKKKSSSSSS.
.KKKjSSSBBB.
.KKjsSSSSES.
.KjStSSSSSSS
..jSsSSSSSSs
..SSSSSSsSS.
..sSjsSSSMM.
....jjssSSS.
.....sssss.."""}
HEAD["heavy"] = {"down": """
...SSSSSS...
..SSSSSSSs..
.jSSSSSSSsj.
.SSSSSSSSSs.
.SSssssssSs.
SSBBBSSBBBSS
SsSESSSSESsS
.SSSSttSSSs.
.SSSStsSSSs.
.SSKKKKKKSs.
.SSKSMMSKSs.
.SSKKKKKKSs.
.SSsKKKKsSs.""", "up": """
...SSSSSS...
..SSSSSSSs..
.jSSSSSSSsj.
.SSSSSSSSSs.
.jSSSSSSSsj.
SjjSSSSSSjjS
SSSSSSSSSSsS
.SSsSSSSsSs.
.SSSssssSSs.
.SSSSSSSSSs.
.SSSssssSSs.
.SSSSSSSSSs.
.sSSSSSSSSs.""", "right": """
...SSSSSS...
..SSSSSSSS..
.jSSSSSSSSS.
.jSSSSSSSSS.
.jjSSSSssss.
.SSjSSSSBBB.
.SSSsSSSSES.
.SSStSSSSSSS
.SSSSSSSSSSs
.SSSSSSKKKK.
.SsSSSSKSMM.
.SSSSSSKKKK.
.SSSsSSKKK.."""}
BODY["common"] = BODY["fast"] = BODY["hugo"]
BODY["heavy"] = {v: "\n".join((lambda q: q[:4] + [q[4]] + q[4:])(_wide(rows(BODY["hugo"][v])))) for v in ("down", "up", "right")}
ARM["common"] = ARM["hugo"]; ARM["fast"] = ARM["hugo"]; ARM["heavy"] = ["qRR", "RRr", "RRr", "RRr", "RRr", "RRr", "RRr", "RRr", "rrr", "SSs", "SSs"]
def _pal(kind, jacket, shirt, trousers, hair, tie=None):
    J, T, P, K = jacket, shirt, trousers, hair
    return {"K": K[0], "k": K[1], "j": K[2], "R": J[0], "r": J[1], "q": J[2], "A": J[0], "a": J[1], "z": J[2], "T": T[0], "W": T[1], "w": T[0], "Y": "c8ccd4", "P": P[0], "p": P[1], "o": P[2],
            "F": "2c2422", "f": "1c1716", "E": "1f1618", "M": "8a443c", "L": "2a2320", "B": K[0]}
FOES = {"common1": ("common", _pal(0, ("4b3a34", "32261f", "6a544a"), ("8d8a90", "b8b4b8"), ("3a4258", "272d3e", "4e5874"), ("3a2c26", "574238", "8d8078")), ("e2b088", "bb8462", "94634a")),
        "common2": ("common", _pal(0, ("5a6472", "3e4652", "7c8896"), ("c8b890", "e2d6b4"), ("4a3c30", "33291f", "645242"), ("7a7470", "98928c", "a8a29c")), ("c08a62", "986848", "744c34")),
        "fast1": ("fast", _pal(0, ("8e2f3c", "621e2a", "b84c58"), ("e8e2d4", "f2ecdc"), ("8e2f3c", "621e2a", "b84c58"), ("4a4650", "6a6672", "9a969e")), ("efc09a", "cb936e", "a06c50")),
        "fast2": ("fast", _pal(0, ("2f6a5c", "1e483e", "4c9080"), ("e0b040", "f0c860"), ("2a2c38", "1c1d26", "3e4050"), ("8a5a34", "a8744a", "a89880")), ("d8a274", "b27c54", "885a3c")),
        "heavy1": ("heavy", _pal(0, ("2e3040", "1f202c", "464a60"), ("7a2a34", "e8e2d4"), ("2e3040", "1f202c", "464a60"), ("2c2628", "443c40", "7c7478")), ("e8b48e", "c08a68", "98664c")),
        "heavy2": ("heavy", _pal(0, ("6a5a40", "4a3e2b", "8a7858"), ("3c5a86", "e8e2d4"), ("3c3a40", "28272c", "545258"), ("8c4a28", "a8623a", "a08878")), ("cc9670", "a47050", "7c523a"))}
for n, (k, pal, skin) in FOES.items(): PAL[n], SKIN[n], LINE[n] = pal, skin, "1a131c"; HEAD[n], BODY[n], ARM[n] = HEAD[k], BODY[k], ARM[k]

# ---- blows. An arm: elbow and hand, from the shoulder; a leg: knee, from the hip, and the foot: how far forward, how high.
A, L_ = "arm", "leg"
SIDE = {        # lean, drop, head (x, y) more; the near arm, the far arm; the near leg, the far leg
 "guard": (1, 1, 0, 0, (3, 5, 8, 1), (5, 4, 10, 0), (-2, -5, 0), (3, 5, 0)),
 "guard2": (1, 2, 0, 0, (3, 5, 8, 0), (5, 4, 10, 1), (-2, -5, 0), (3, 5, 0)),
 "jab1": (3, 1, 0, 0, (2, 5, 6, 2), (7, 1, 14, 0), (-3, -7, 0), (4, 6, 0)),
 "jab2": (5, 1, 0, 0, (6, 2, 14, 0), (3, 5, 6, 1), (-2, -8, 0), (5, 7, 0)),
 "upper": (3, -1, 0, -1, (6, 2, 10, -9), (1, 5, 4, 4), (-2, -6, 0), (4, 5, 1)),
 "kick": (-4, 0, -1, 0, (-3, 5, 0, 9), (4, 5, 7, 2), (7, 17, 15), (-1, -3, 0)),
 "dodge": (5, 5, 1, 1, (1, 5, 6, 4), (4, 4, 8, 3), (-3, -8, 1), (4, 5, 0)),
 "parry": (2, 0, 0, 0, (6, 0, 10, -7), (4, 5, 7, 2), (-2, -5, 0), (3, 6, 0)),
 "hit": (-4, 1, -2, 0, (-4, 3, -7, 0), (3, 4, 8, 5), (-1, -5, 0), (2, 4, 1)),
 "tired": (3, 3, 1, 2, (1, 6, 4, 10), (3, 6, 6, 9), (-2, -4, 0), (2, 4, 0)),
 "warn": (-3, 1, 0, 0, (-6, 2, -8, -3), (4, 4, 8, 1), (-2, -6, 0), (3, 5, 0)),
 "strike": (5, 1, 0, 0, (7, 2, 16, 1), (2, 5, 5, 2), (-2, -8, 0), (5, 7, 0)),
 "warnk": (-2, 1, 0, 0, (2, 5, 6, 1), (4, 4, 8, 0), (-3, -9, 6), (1, 2, 0)),
 "strikek": (-4, 0, -1, 0, (-3, 5, 0, 9), (4, 5, 7, 2), (7, 18, 14), (-1, -3, 0)),
 "warns": (-3, 2, 0, 0, (-4, 5, 1, 2), (-1, 5, 4, 2), (-2, -6, 0), (3, 5, 0)),
 "strikes": (6, 2, 0, 0, (6, 3, 14, 1), (7, 2, 15, 0), (-3, -9, 0), (5, 7, 0)),
 "warnc": (3, 5, 2, 2, (-3, 4, -2, 8), (4, 5, 5, 9), (-4, -9, 0), (4, 5, 0)),
 "charge1": (8, 4, 3, 2, (-3, 3, -6, 6), (4, 5, 8, 7), (6, 8, 1), (-4, -9, 3)),
 "charge2": (8, 5, 3, 2, (3, 4, 8, 6), (-3, 4, -4, 8), (-4, -8, 3), (6, 8, 1)),
 "open": (4, 3, 2, 2, (0, 6, 3, 11), (3, 6, 6, 10), (-2, -4, 0), (2, 4, 0)),
 "block": (0, 1, 0, 0, (5, 5, 7, -4), (7, 4, 9, -4), (-2, -5, 0), (3, 4, 0)),
 "balance": (-3, 0, 0, 0, (-6, 0, -11, -4), (6, 0, 11, -5), (-2, -4, 0), (3, 7, 5))}
FRONT = {       # drop, head y more; the arm on the right of the picture, the one on the left (x outwards); the legs likewise: foot outwards, how high
 "guard": (1, 0, (1, 5, -4, 1), (1, 5, -4, 2), (1, 0), (1, 0)), "guard2": (2, 0, (1, 5, -4, 2), (1, 5, -4, 1), (1, 0), (1, 0)),
 "jab1": (1, 0, (1, 5, -4, 2), (0, 4, -4, 10), (1, 0), (2, 0)), "jab2": (1, 0, (0, 4, -4, 10), (1, 5, -4, 2), (2, 0), (1, 0)), "upper": (-1, -1, (0, 3, -4, -7), (1, 5, -3, 4), (1, 1), (2, 0)),
 "kick": (0, 0, (4, 4, 6, 8), (4, 4, 6, 7), (-2, 8), (0, 0)), "dodge": (5, 1, (1, 5, -3, 4), (1, 5, -3, 4), (3, 0), (3, 1)), "parry": (0, 0, (3, 1, 0, -7), (1, 5, -4, 2), (1, 0), (2, 0)),
 "hit": (1, -1, (5, 2, 8, -1), (5, 3, 8, 1), (1, 1), (2, 0)), "tired": (3, 2, (2, 6, 0, 10), (2, 6, 0, 10), (1, 0), (1, 0)), "warn": (1, 0, (6, 1, 7, -5), (1, 5, -4, 2), (1, 0), (2, 0)),
 "strike": (1, 0, (0, 4, -4, 11), (1, 5, -4, 2), (2, 0), (1, 0)), "warnk": (1, 0, (1, 5, -4, 1), (1, 5, -4, 2), (4, 6), (0, 0)), "strikek": (0, 0, (4, 4, 6, 8), (4, 4, 6, 7), (-2, 9), (0, 0)),
 "warns": (2, 0, (4, 5, 1, 3), (4, 5, 1, 3), (1, 0), (2, 0)), "strikes": (2, 0, (0, 4, -3, 10), (0, 4, -3, 10), (2, 0), (1, 0)), "warnc": (5, 2, (4, 4, 5, 8), (4, 4, 5, 8), (3, 0), (3, 0)),
 "charge1": (4, 2, (4, 4, 2, 7), (4, 4, 6, 8), (1, 4), (1, 0)), "charge2": (5, 2, (4, 4, 6, 8), (4, 4, 2, 7), (1, 0), (1, 4)), "open": (3, 2, (2, 6, 0, 11), (2, 6, 0, 11), (1, 0), (1, 0)),
 "block": (1, 0, (1, 5, -5, -4), (1, 5, -5, -4), (1, 0), (1, 0)), "balance": (0, 0, (6, 0, 11, -4), (6, 0, 11, -5), (1, 0), (3, 5))}

def _limb(p, pts, w, main, light, dark, end, end_w):
    """a sleeve or a trouser leg along three points, and what is at its end"""
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = max(abs(x1 - x0), abs(y1 - y0), 1)
        for k in range(n + 1):
            x, y = round(x0 + (x1 - x0) * k / n), round(y0 + (y1 - y0) * k / n)
            for j in range(w):
                for i in range(w): p.put(x - w // 2 + i, y - w // 2 + j, dark if j == w - 1 or i == w - 1 and abs(y1 - y0) > abs(x1 - x0) else light if j == 0 else main)
    x, y = pts[-1]; a, b, c = end
    for j in range(end_w):
        for i in range(end_w + (1 if end_w == 3 and a == "F" else 0)): p.put(x - end_w // 2 + i, y - end_w // 2 + j, c if j == end_w - 1 else b if (i, j) == (end_w - 1, 0) else a)

def fight(who, view, pose):
    """a pose of a fight -> (picture, where the fist or the foot of a blow is, from the feet)"""
    if pose == "down":                                                  # on the ground, on his back
        im = sprite(who, "down", 0); px = im.load(); e = rgb(PAL[who]["E"]); lid = rgb(SKIN[who][2])
        for y in range(H):
            for x in range(W):
                if px[x, y] == e: px[x, y] = lid
        b = im.crop(im.getbbox()).rotate(90 if view in ("right", "up") else -90, expand=True); out = Image.new("RGBA", (W, H), (0,)*4); out.paste(b, ((W - b.width) // 2, G + 5 - b.height), b); return out, (0, 0)
    p = Pen(who); big = who != "her"; heavy = who.startswith("heavy"); flip = view == "left"; v = "right" if flip else view
    head, body = rows(HEAD[who][v]), rows(BODY[who][v]); bw = len(body[0]); leg = 8 if big else 10; cx = W // 2; aw = 4 if heavy else 3; lw = 5 if big else 4
    hand = ("S", "S", "s"); shoe = ("F", "F", "f"); arm_c = ("R", "q", "r"); leg_c = ("P", "o", "p"); far_c = ("r", "R", "r"); tip = (0, 0)
    if v == "right":
        lean, drop, hx, hy, near, far, nl, fl = SIDE[pose]
        by = G - leg - len(body) + 1 + drop; top = by + len(body); sx, sy = cx + lean, by + 3; hip = cx + lean // 3
        def leg_(q, c, dark):
            k, f, up = q; foot = (cx + f, G - 1 - up); knee = (hip + k, (top + foot[1]) // 2 - (2 if up > 8 else 0)); _limb(p, [(hip, top - 1), knee, (foot[0], foot[1] - (1 if up < 9 else 0))], lw - 1, *(("p", "P", "p") if dark else c), shoe, 3); return foot
        def arm_(q, c): ex, ey, x, y = q; _limb(p, [(sx, sy), (sx + ex, sy + ey), (sx + x, sy + y)], aw, *c, hand, aw); return sx + x, sy + y
        leg_(fl, leg_c, True); arm_(far, far_c) if pose not in ("jab1", "strikes") else None
        foot = leg_(nl, leg_c, False); p.map(body, cx - bw // 2 + lean, by)
        if not big:
            for j, q in enumerate(rows(LOCKS[v])): p.map([q], cx - 7 + lean + hx - (j if pose in ("jab2", "dodge", "upper") else -j // 2 if pose in ("kick", "hit") else 0), by + 2 + j + hy - len(head) + len(head) - 1)
        p.map(head, cx - 6 + (1 if big else -1) + lean + hx, by - len(head) + (2 if big else 1) + hy)
        h2 = arm_(far, arm_c) if pose in ("jab1", "strikes") else None
        h1 = arm_(near, arm_c); tip = foot if pose in ("kick", "warnk", "strikek", "warnc") else h2 or h1
    else:
        drop, hy, ra, la, rl, ll = FRONT[pose]; by = G - leg - len(body) + 1 + drop; top = by + len(body); back = v == "up"
        def legs():
            for q, m in ((ll, -1), (rl, 1)):
                f, up = q; x0 = cx + m * (lw // 2 + 0) - (0 if m > 0 else 1); foot = (x0 + m * f, G - 1 - up); _limb(p, [(x0, top - 1), (foot[0], foot[1] - 1)], lw - 1, *leg_c, shoe, 5 if pose in ("kick", "strikek") and up else 3)
                if m > 0: legs.tip = foot
        def arms():
            for q, m in ((la, -1), (ra, 1)):
                ex, ey, x, y = q
                if back and y > 7: y = -y // 2 - 1; ey = 1                      # (a blow away from us goes up the picture)
                sx, sy = cx + m * (bw // 2 - 1) - (1 if m < 0 else 0), by + 2; blow = pose in ("jab1", "jab2", "strike", "strikes") and q[3] > 7
                _limb(p, [(sx, sy), (sx + m * ex, sy + ey), (sx + m * x, sy + y)], aw, *arm_c, hand, aw + (1 if blow and not back else 0))
                if m > 0 or blow: arms.tip = (sx + m * x, sy + y)
        lift = pose in ("kick", "strikek")
        if not lift or back: legs()
        if back: arms()
        p.map(body, cx - bw // 2, by); p.map(head, cx - 6, by - len(head) + (2 if big else 1) + hy)
        if not big:
            for j, q in enumerate(rows(LOCKS[v])): p.map([q], cx - 6, by + 1 + hy + j)
        if lift and not back: legs()
        if not back: arms()
        tip = legs.tip if pose in ("kick", "warnk", "strikek", "warnc") else arms.tip
    im = p.im
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT); tip = (W - 1 - tip[0], tip[1])
    src = im.copy().load(); out = im.load(); ln = rgb(LINE[who])
    for y in range(H):
        for x in range(W):
            if not src[x, y][3] and any(0 <= x+a < W and 0 <= y+b < H and src[x+a, y+b][3] for a, b in ((1,0),(-1,0),(0,1),(0,-1))): out[x, y] = ln
    return im, (tip[0] - W // 2, tip[1] - G - 1)

HERS = ["guard", "guard2", "jab1", "jab2", "upper", "kick", "dodge", "parry", "hit", "tired", "down"]
THEIRS = ["guard", "guard2", "warn", "strike", "warnk", "strikek", "warns", "strikes", "warnc", "charge1", "charge2", "hit", "open", "block", "balance", "down"]
MOVES = {"her": [("idle", 2), ("walk", 6), ("run", 6), ("rise", 1), ("fall", 1), ("land", 1), ("climb", 2), ("hang", 1), ("haul", 2)], "marcus": [("idle", 2), ("walk", 6)], "hugo": [("idle", 2), ("walk", 6), ("sit", 1), ("call", 2), ("crouch", 2), ("hurt", 2)]}
MOVES["her"] += [("f_" + q, 1) for q in HERS]
for n in FOES: MOVES[n] = [("idle", 2), ("walk", 6)] + [("f_" + q, 1) for q in THEIRS]
def frame(who, view, move, i):
    if move == "idle": return sprite(who, view, 0, False, "breath" if i else "")
    if move == "walk": return sprite(who, view, i, True)
    if move.startswith("f_"): return fight(who, view, move[2:])[0]
    if move in ("crouch", "hurt"): view = "down"
    im = sprite(who, "up" if move in ("climb", "hang") else view, i, False, move)
    if move in ("crouch", "hurt") and i: im = im.transform(im.size, Image.AFFINE, (1, 0, 0, 0, 1, 0)); top = im.crop((0, 0, W, 22)); im.paste((0,)*4, (0, 0, W, 22)); im.paste(top, (0, 1), top)      # (he breathes; the head goes down a little)
    return im
def sheet(path):
    """all of it in one picture: a line for each one's view, the moves one after the other; gives where each begins"""
    n = max(sum(k for _, k in m) for m in MOVES.values()); im = Image.new("RGBA", (n * W, len(MOVES) * 4 * H), (0,)*4); out = {"w": W, "h": H, "views": VIEWS, "feet": G + 1, "who": {}, "tips": {}}
    for r, (who, moves) in enumerate(MOVES.items()):
        x = 0; at = {}
        for m, k in moves:
            at[m] = [x, k]
            for i in range(k):
                for v, view in enumerate(VIEWS): im.paste(frame(who, view, m, i), ((x + i) * W, (r * 4 + v) * H))
            x += k
        out["who"][who] = {"row": r * 4, "moves": at}
        out["tips"][who] = {m: [fight(who, v, m[2:])[1] for v in VIEWS] for m, _ in moves if m.startswith("f_")}      # (where the fist or the foot is)
    im.save(path); return out
