"""The men who look after the places of the street (all of them past forty): put together from a head, hair, a beard, what they wear.
Importing it adds them to people.py. python3 folk.py OUT.png – a look at them."""
import people as P
from people import rows
SKULL = {"down": """
...SSSSSS...
..SSSSSSSs..
.SSSSSSSSSs.
.SSSSSSSSSs.
.SSSSSSSSSs.
SSBBSSSSBBSS
SsSESSSSESsS
.SSSSttSSSs.
.SSSStsSSSs.
.SSSSSSSSSs.
.sSSSMMSSSs.
..sSSSSSSs..
...ssssss...""", "up": """
...SSSSSS...
..SSSSSSSs..
.SSSSSSSSSs.
.SSSSSSSSSs.
.SSSSSSSSSs.
SSSSSSSSSSSS
sSSSSSSSSSSs
.SSSSSSSSSs.
..SSSSSSSs..
..SsSSSSsS..
..SSSSSSSs..
..sSSSSSSs..
...tttttt...""", "right": """
...SSSSSS...
..SSSSSSSS..
.SSSSSSSSSS.
.SSSSSSSSSS.
.SSSSSSSSSS.
.SSSSSSSBBB.
.SSSsSSSSES.
.SSStSSSSSSS
..SSSSSSSSSs
..SSSSSSSSS.
..sSSSSSSMM.
....sSSSSSS.
.....sssss.."""}
FULL_UP = """
...KKKKKK...
..KkkKKKKK..
.KkkKKKKKKK.
.KkKKKKKKKK.
.KKKKKKKKKK.
.KKKKKKKKKK.
.KKKKKKKKKK.
.jKKKKKKKKj.
..jKKKKKKj.."""
HAIR = {
"short": {"down": """
...KKKKKK...
..KkkKKKKK..
.KkkKKKKKKK.
.KKKKKKKKKK.
.KK.KK.K.KK.
.K........K.
.j........j.""", "up": FULL_UP, "right": """
...KKKKKK...
..KkkKKKKK..
.KkkKKKKKKK.
.KKKKKKKKKK.
.KKKKKKK.K..
.KKKK.......
.KKj........
..j........."""},
"part": {"down": """
...KKKKKK...
..KKkkkKKK..
.KKkkKKKKKK.
.KkkK...KKK.
.KK.......K.
.K........K.
.j........j.""", "up": FULL_UP, "right": """
...KKKKKK...
..KkkkKKKK..
.KkkKKKKKKK.
.KKKKKKKKK..
.KKKKK......
.KKKj.......
.KKj........
..j........."""},
"mess": {"down": """
..K.KKKK.K..
.KKKkkKKKKK.
KKkkKKKKKKKK
.KkKKKKKKKK.
KKK.KK.KKKKK
.KK.K....KK.
.j........j.""", "up": """
..K.KKKK.K..
.KKKkkKKKKK.
KKkkKKKKKKKK
.KkKKKKKKKK.
KKKKKKKKKKKK
.KKKKKKKKKK.
KKKKKKKKKKKK
.jKKKKKKKKj.
..KjKKKKjK..""", "right": """
..K.KKKK.K..
.KKkkKKKKKK.
KKkkKKKKKKKK
.KKKKKKKKKK.
KKKKKKKK.KK.
.KKKKK......
KKKj........
..jj........"""},
"slick": {"down": """
...kkkkkk...
..kKkKkKkK..
.KkKkKkKkKK.
.K........K.
.K........K.
.j........j.
.j........j.""", "up": """
...kkkkkk...
..kKkKkKkK..
.KkKkKkKkKK.
.KkKkKkKkKK.
.KkKkKkKkKK.
.KkKkKkKkKK.
.KkKkKkKkKK.
.jKkKkKkKKj.
..jjKKKKjj..""", "right": """
...kkkkkk...
..KKKkkkkk..
.KKkkkKKK...
.KkkKKKK....
.KKKKKK.....
.KKKjj......
.KKj........
.Kj........."""},
"sides": {"down": """
............
............
............
............
.K........K.
KK........KK
.K........K.""", "up": """
............
............
............
............
.K........K.
KKk......kKK
KKKKKKKKKKKK
.KKKKKKKKKK.
..jKKKKKKj..""", "right": """
............
............
............
.K..........
.KK.........
.KKK........
.KKK........
.KK.........
..K........."""},
"long": {"down": """
...KKKKKK...
..KkkKkKKK..
.KkkKkkKKKK.
KKkK.KkKKKKK
KKK..K...KKK
KK........KK
KK........KK
KK........KK
KK........KK
.K........K.""", "up": """
...KKKKKK...
..KkkKkKKK..
.KkkKkkKKKK.
KKkKKkKKKKKK
KKkKKkKKkKKK
KkKKkKKkKKKK
KkKKkKKkKKKK
KKKkKKkKKKKK
KKKkKKkKKKKK
.KKKKKKKKKK.
..KKhKKhKK..""", "right": """
...KKKKKK...
..KkkKKKKK..
.KkkKkKKKKK.
KKkKkKKKKKK.
KkkKkKKK.K..
KkKkKKK.....
KkKKKK......
KKKKKK......
KKKKK.......
.KKK........"""},
"": {"down": "", "up": "", "right": ""}}
BEARD = {
"mous": {"down": [(9, "...KKKKKK...")], "right": [(9, "........KKK.")]},
"wide": {"down": [(9, "..KKKKKKKK.."), (10, "..K......K..")], "right": [(9, ".......KKKK."), (10, ".......K....")]},
"goatee": {"down": [(9, "....KKKK...."), (10, "...K....K..."), (11, "....KKKK...."), (12, "....KKKK....")], "right": [(9, "........KKK."), (10, "........K..."), (11, "........KKK."), (12, "........KK..")]},
"full": {"down": [(8, ".K........K."), (9, ".KKKKKKKKKK."), (10, ".KKKK..KKKK."), (11, "..KKkkkkKK.."), (12, "...KKKKKK...")], "right": [(8, "..KK........"), (9, "..KKKKKKKKK."), (10, "..KKKKKKK..."), (11, "....KkkkKKK."), (12, ".....KKKKK..")]},
"stubble": {"down": [(9, ".s.ssssss.s."), (10, ".ss.s..s.ss."), (11, "..sjsjsjss..")], "right": [(9, "......s.sss."), (10, "....s.s....."), (11, "....sjsjsjs.")]},
"": {}}
WEAR = {
"glasses": {"down": [(5, "..GGG..GGG.."), (6, "..lElGGlEl..")], "right": [(5, ".......GGGG."), (6, "....GGGGlEl.")]},
"band": {"down": [(3, ".WWWWWWWWWw."), (4, ".wwwwwwwwww.")], "up": [(3, ".WWWWWWWWWw."), (4, ".wwwWWWwwww."), (5, "...wW.Ww...."), (6, "...W...W....")], "right": [(3, ".WWWWWWWWWw."), (4, "WwwwwwwwwwwW")]},
"visor": {"down": [(3, ".TTTTTTTTTT."), (4, ".hhhhhhhhhh.")], "up": [(3, ".TTTTTTTTTT.")], "right": [(3, ".TTTTTTTTTT."), (4, "......hhhhhh")]},
"cap": {"down": [(0, "..cCCCCCCC.."), (1, ".ccCCCCCCCC."), (2, "CcCCCYYCCCCC"), (3, ".WWWWWWWWWW."), (4, ".VVVVVVVVVV.")], "up": [(0, "..cCCCCCCC.."), (1, ".ccCCCCCCCC."), (2, "CcCCCCCCCCCC"), (3, ".WWWWWWWWWW."), (4, ".CCCCCCCCCC.")], "right": [(0, "..cCCCCCCC.."), (1, ".ccCCCCCCCC."), (2, "CcCCCCCCCYCC"), (3, ".WWWWWWWWWW."), (4, ".VVVVVVVVVVV")]}}
def head(hair, beard="", wear=(), low=()):
    out = {}
    for v in ("down", "up", "right"):
        g = [list(r) for r in rows(SKULL[v])]
        def lay(y, r):
            for x, c in enumerate(r):
                if c != ".": g[y][x] = c
        for y, r in enumerate(rows(HAIR[hair][v]) if HAIR[hair][v] else []): lay(y, r)
        for q in [BEARD[beard]] + [WEAR[w] for w in wear]:
            for y, r in q.get(v, []): lay(y, r)
        out[v] = "\n".join("".join(r) for r in g)
    return out
BACK = ["...RRRRRRRR...", ".qRRRRRRRRRRr."] + ["qRRRRRRRRRRRRr"] * 5 + [".RRRRRRRRRRRr."] * 2 + ["..RRRRRRRRRr..", "..LLLLLLLLLL.."]
SIDE = ["....RRRRs.....", "..qRRRRRRR....", ".qRRRRRRRRR...", ".qRRRRRRRRRR..", ".qRRRRRRRRRRr.", ".qRRRRRRRRRRRr", ".RRRRRRRRRRRRr", ".RRRRRRRRRRRRr", "..RRRRRRRRRRr.", "..RRRRRRRRRr..", "..LLLLLLLLLL.."]
def over(base, *ch):
    g = [list(r) for r in base]
    for y, x, r in ch:
        for i, c in enumerate(r):
            if c != ".": g[y][x + i] = c
    return "\n".join("".join(r) for r in g)
BODY = {
"clerk": {"down": over(["...RRsssRRR...", ".qRRRWWRRRRRr.", "qRRRRRWRRRRRRr"] + ["qRRRRRRRRRRRRr"] * 4 + [".RRRRRRRRRRRr."] * 2 + ["..RRRRRRRRRr..", "..LLLLLLLLLL.."], (4, 2, "WWWWWWWWWW"), (5, 2, "wwwwwwwwww"), (2, 9, "WW")), "up": over(BACK, (4, 1, "WWWWWWWWWWWW"), (5, 1, "wwwwwwwwwwww")), "right": over(SIDE, (4, 2, "WWWWWWWWWWW"), (5, 2, "wwwwwwwwwww"))},
"open": {"down": over(["...RRsssRRR...", ".qRRRWWWRRRRr."] + ["qRRRrWWWrRRRRr"] * 5 + [".RRRrWWWrRRRr."] * 2 + ["..RRrWWWrRRr..", "..LLLLLLLLLL.."], (3, 3, "z")), "up": "\n".join(BACK), "right": over(SIDE, *[(y, x, "rWW") for y, x in ((2, 8), (3, 9), (4, 10), (5, 10), (6, 10), (7, 10), (8, 10))])},
"suit": {"down": "\n".join(["...RRsssRRR...", ".qRRRWTWRRRRr.", "qRRRrWTWrRRRRr", "qRRRrWTWrRRRRr", "qRRRRrTrRRRRRr", "qRRRRrTrRRzRRr", "qRRRRRYRRRRRRr", ".RRRRRrRRRRRr.", ".RRRRRYRRRRRr.", "..RRRRrRRRRr..", "..LLLLLLLLLL.."]), "up": "\n".join(BACK), "right": over(SIDE, (1, 8, "WR"), (2, 9, "WT"), (3, 10, "WT"), (4, 11, "W"))},
"coat": {"down": "\n".join(["...RRsssRRR...", ".qRRRWTWRRRRr.", "qRRRrWTWrRRRRr", "qRRRrWTWrRRRRr", "qRRRRrTrRRzRRr", "qRRRRrWrRRYRRr", "qRRRRRrRRRRRRr", ".RRrrRrRRrrRr.", ".RRRRRrRRRRRr.", "..RRRRrRRRRr..", "..RRRRrRRRRr.."]), "up": over(BACK, (10, 2, "RRRRRRRRRr"), (7, 4, "rrrrrr")), "right": over(SIDE, (10, 2, "RRRRRRRRRr"), (1, 8, "WR"), (2, 9, "WT"), (3, 10, "WT"), (8, 5, "rrrr"))},
"happi": {"down": "\n".join(["...RRsssRRR...", ".qRRWWsWWRRRr.", "qRRRRWWWRRRRRr", "qRRRRRWWRRRRRr", "qRRRRRRWWRRRRr", "qRRRRRRRWRRRRr", "qAAAAAAAAAAAAa", ".AAAAAAAAAAAa.", ".RRRRRrRRRRRr.", "..RRRRrRRRRr..", "..RRRRrRRRRr.."]), "up": over(BACK, (2, 5, "WWWW"), (3, 5, "WWWW"), (4, 6, "WW"), (6, 1, "AAAAAAAAAAAA"), (7, 1, "AAAAAAAAAAAa"), (10, 2, "RRRRRRRRRr")), "right": over(SIDE, (1, 8, "WR"), (2, 9, "WW"), (3, 10, "WW"), (6, 1, "AAAAAAAAAAAAa"), (7, 1, "AAAAAAAAAAAAa"), (10, 2, "RRRRRRRRRr"))},
"cook": {"down": "\n".join(["...RRsssRRR...", ".qRRrRsrRRRRr.", "qRRRRrRRrRRRRr", "qRRRRRrRRrRRRr", "qRRRRRrRRrRRRr", "qRRRRRrRRrRRRr", "qAAAAAAAAAAAAa", ".zAAAAAAAAAAa.", ".zAAAWWAAAAAa.", "..zAAAAAAAAa..", "..zAAAAAAAAa.."]), "up": over(BACK, (6, 1, "AAAAAWWAAAAA"), (7, 1, "RRRRWaaWRRRr"), (10, 2, "PPPPPPPPPp")), "right": over(SIDE, (6, 1, "AAAAAAAAAAAAa"), (7, 1, "zAAAAAAAAAAAa"), (8, 2, "PPPAAAAAAAa"), (9, 2, "PPPAAAAAAa"), (10, 2, "PPPAAAAAAa"))},
"vest": P.BODY["hugo"], "police": None}
BODY["police"] = {"down": over(rows(BODY["suit"]["down"]), (1, 5, "RTR"), (2, 4, "RRTRR"), (3, 4, "RRTRR"), (4, 5, "RTR"), (3, 9, "YY"), (4, 9, "YY"), (1, 2, "Y"), (1, 11, "Y")), "up": BODY["suit"]["up"], "right": over(rows("\n".join(SIDE)), (2, 10, "T"), (3, 11, "T"), (1, 4, "Y"))}
SHORT = ["qR", "RRr", "RRr", "WWr", "SSs", "SSs", "SSs", "SSs", "SSs", "Ss"]
LONG = P.ARM["hugo"]
def pal(R, T="b03a34", Tr=("3a3a48", "282834", "525262"), K=("2a2630", "474250", "8a8890"), A=("33323f", "242430", "4b4a5a"), W=("f2ede2", "c2bcb2"), E="1f1618", G="2a2630", B=None, shoe=("2c2422", "1c1716"), **k):
    return {"R": R[0], "r": R[1], "q": R[2], "T": T, "P": Tr[0], "p": Tr[1], "o": Tr[2], "K": K[0], "k": K[1], "j": K[2], "h": k.pop("h", K[0]), "A": A[0], "a": A[1], "z": A[2], "W": W[0], "w": W[1], "E": E, "G": G, "B": B or K[0],
            "F": shoe[0], "f": shoe[1], "M": "8a443c", "L": "2a2320", "Y": "f2c14a", "l": "d4e6ee", "C": R[0], "c": R[2], "V": "14161f", **k}
GREY = ("8a8890", "a8a6ae", "c4c2c8"); WHITE = ("d0cfd2", "ececec", "f4f4f4"); BLACK = ("262330", "433e50", "6a6676"); PEPPER = ("4a4752", "6e6a76", "9a98a2")
FOLK = {      # head; body; arms; colours; skin; a coat's tail
 "daichi": (head("part", "stubble", ("glasses",)), "clerk", SHORT, pal(("2f9a5c", "1f6e40", "5cc486"), K=BLACK, G="3a3440"), ("efc29a", "cc9670", "a46c50")),
 "riku":   (head("mess", "mous"), "clerk", SHORT, pal(("2f9a5c", "1f6e40", "5cc486"), Tr=("4a4a58", "343440", "646474"), K=PEPPER), ("e8b48c", "c48a64", "986448")),
 "goro":   (head("short", "wide", ("band",)), "cook", SHORT, pal(("ece6da", "bdb5aa", "ffffff"), K=GREY, A=("2c3a66", "1e2848", "465890"), Tr=("3c3a44", "2a2830", "54525e"), W=("f4f0e8", "c8432f"), B="8a8890"), ("dca074", "b67a54", "8a563c")),
 "tomas":  (head("sides", "full"), "open", LONG, pal(("8a7a68", "665a4c", "ae9c86"), K=WHITE, W=("5a7a9a", "42607c"), Tr=("5a4634", "403224", "745c46"), B="b8b6ba"), ("d8a478", "b27e58", "865840")),
 "seiji":  (head("slick", "", ("glasses",)), "coat", LONG, pal(("eef2f4", "b4c0c8", "ffffff"), T="2f8a7a", K=GREY, Tr=("4a5668", "343e4c", "62708a"), W=("a8c8dc", "88a8bc"), B="6a6872", G="38404e", z="3a8ac8", Y="c8382c"), ("f0c4a0", "cc9874", "a46e54")),
 "daigo":  (head("short", "wide", ("cap",)), "police", LONG, pal(("2e4274", "1e2c50", "4a649c"), T="141a2c", K=BLACK, W=("e8ecf4", "b8c0d0"), Tr=("263254", "18213a", "3a4a74")), ("d8a070", "b27a50", "865438")),
 "fumio":  (head("sides", "mous"), "happi", LONG, pal(("35549a", "23396c", "5a7cc4"), K=WHITE, A=("8a3a34", "62241f", "b05a50"), Tr=("3a4058", "282c40", "525a78"), B="d8d6da"), ("ecc09a", "c8926c", "9c6a4e")),
 "leo":    (head("long", "goatee"), "open", LONG, pal(("7a2c3c", "541c28", "a4485a"), K=("5a3a28", "7e5438", "9a7458"), W=("2c2a36", "1e1c26"), Tr=("2c3448", "1e2434", "424e68")), ("c8906a", "a26c4c", "7a4c36")),
 "mikio":  (head("mess", "goatee", ("visor",)), "vest", LONG, pal(("e0dceb", "b2acc4", "f6f4fc"), T="f05aa0", K=PEPPER, A=("5a3a8a", "402664", "7e5ab4"), h="3a2a5a", Y="ffd84a"), ("efc6a2", "ca9676", "a06e56")),
 # those who come in where she works (no faces beside the words: they only have orders)
 "guest1": (head("short", "stubble"), "clerk", SHORT, pal(("d88a3a", "a4622a", "f0b066"), Tr=("4a5a78", "343f56", "62769a"), K=BLACK, W=("d88a3a", "a4622a")), ("dca47a", "b67c56", "8a583c")),
 "guest2": (head("sides", "", ("glasses",)), "suit", LONG, pal(("4a3a34", "32261f", "6a564c"), T="c8a03a", K=PEPPER, Tr=("4a3a34", "32261f", "6a564c"), G="2a2220"), ("f0c49e", "cc9672", "a06a4c")),
 "guest3": (head("slick", "mous"), "open", LONG, pal(("3a5a4a", "263e32", "56806a"), K=PEPPER, W=("e8dcc0", "c4b698"), Tr=("5a5248", "3e3830", "746a5c")), ("d09a6e", "a8744e", "7e523a")),
 "guest4": (head("mess", "full"), "open", LONG, pal(("b8a070", "8e7850", "d8c294"), K=("7a4a2a", "9c6a40", "b8906a"), W=("7a2a2a", "581c1c"), Tr=("3a4a68", "28344a", "50648a")), ("ecbc94", "c68e68", "985f44")),
 "guest5": (head("short", "wide", ("band",)), "vest", LONG, pal(("6a8ab0", "4a6484", "8caccc"), T="6a8ab0", A=("5a4a3a", "3e3226", "786450"), K=BLACK, W=("e0b040", "a87c22"), Tr=("6a5a48", "4a3e32", "847260"), Y="8a94a4"), ("c88e62", "a06a46", "764a32")),
 "guest6": (head("bald" if False else "", "goatee"), "clerk", SHORT, pal(("8a3a5a", "64263e", "ac5a7c"), K=("5a5662", "7a7682", "9a96a2"), W=("e9e2d2", "c2bcb2"), Tr=("2c3040", "1e212c", "42485e")), ("a87050", "82523a", "5e3a2a")),
 "guest7": (head("part", "mous"), "suit", LONG, pal(("35506a", "24384c", "4e7090"), T="d8602f", K=GREY, Tr=("35506a", "24384c", "4e7090"), B="6a6872"), ("f2caa8", "ce9e7c", "a4745a")),
 "guest8": (head("long", "stubble"), "open", LONG, pal(("5a6a3a", "404c28", "7a8c54"), K=("8a8890", "aaa8b0", "c4c2c8"), W=("d8d0c0", "b0a898"), Tr=("4a4a52", "34343a", "62626c")), ("e0ac80", "ba825a", "8c5c40")),
 "jun":    (head("part", "", ("glasses",)), "suit", LONG, pal(("6a7080", "4c5160", "8c94a6"), T="35549a", K=BLACK, Tr=("5a6070", "40444f", "767e90"), G="20202a"), ("f2c8a4", "ce9c78", "a67456"))}
for n, (h, b, a, c, s) in FOLK.items():
    P.HEAD[n], P.BODY[n], P.ARM[n], P.PAL[n], P.SKIN[n], P.LINE[n] = h, BODY[b], a, c, s, "1b1420"
    P.MOVES[n] = [("idle", 2), ("walk", 6), ("sit", 1)] + ([] if n.startswith("guest") else [("call", 2), ("crouch", 2), ("hurt", 2)])
P.MOVES["marcus"] += [("sit", 1), ("call", 2), ("crouch", 2), ("hurt", 2)]
P.TAIL["seiji"] = ["..RRRRrRRRRr..", "..RRRRrRRRRr..", "..RRRRr.RRRr..", "..rrrr...rrr.."]
P.TAIL["fumio"] = ["..RRRRrRRRRr.."]
if __name__ == "__main__":
    import sys
    from PIL import Image
    o = Image.new("RGBA", (P.W * 6, P.H * 18), (120, 110, 130, 255))
    for r, n in enumerate(FOLK):
        for c, (v, i, w) in enumerate((("down", 0, 0), ("right", 0, 0), ("left", 1, 1), ("up", 0, 0), ("down", 0, 1), ("right", 3, 1))): q = P.sprite(n, v, i, bool(w)); o.paste(q, (c * P.W, r * P.H), q)
    a = o.crop((0, 0, o.width, P.H * 9)); b = o.crop((0, P.H * 9, o.width, P.H * 18)); f = Image.new("RGBA", (o.width * 2, P.H * 9)); f.paste(a, (0, 0)); f.paste(b, (o.width, 0)); f.resize((f.width * 3, f.height * 3), 0).save(sys.argv[1])
