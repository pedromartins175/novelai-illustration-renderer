"""The sheet of the three (sheet.py <out.png> <walk.gif>)"""
import sys
from PIL import Image, ImageDraw, ImageFont
from people import *
F = lambda n: ImageFont.load_default(n)
BG = "#565a6c"; N = [("her", "Protagonist"), ("marcus", "Marcus Vance"), ("hugo", "Hugo Tanabe")]
K = 7; im = Image.new("RGB", (W*K*4 + 40, (H*K + 46)*3 + 10), BG); d = ImageDraw.Draw(im)
for r, (w, n) in enumerate(N):
    y = 10 + r*(H*K + 46); d.text((24, y), n, fill="#f3ead6", font=F(24))
    for c, v in enumerate(VIEWS):
        q = sprite(w, v).resize((W*K, H*K), 0); im.paste(q, (20 + c*W*K, y + 32), q)
im.save(sys.argv[1])
K = 5; fr = []
for f in range(6):
    g = Image.new("RGB", (W*K*4 + 20, H*K*3 + 20), BG)
    for r, (w, n) in enumerate(N):
        for c, v in enumerate(VIEWS): q = sprite(w, v, f, True).resize((W*K, H*K), 0); g.paste(q, (10 + c*W*K, 10 + r*H*K), q)
    fr.append(g)
fr[0].save(sys.argv[2], save_all=True, append_images=fr[1:], duration=110, loop=0)
