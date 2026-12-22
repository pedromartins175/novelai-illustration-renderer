"""Drawn things for the protagonist's house: her front door from inside, a poster of the roofs at dusk. python3 home_art.py OUT_DIR"""
import cairocffi as cairo, math, random, sys, os
INK='#2b2f52'; hx=lambda h:tuple(int(h[i:i+2],16)/255 for i in (1,3,5)); OUT=sys.argv[1]
def new(w,h): s=cairo.ImageSurface(cairo.FORMAT_ARGB32,w,h); c=cairo.Context(s); c.set_line_join(1); c.set_line_cap(1); return s,c
def fill(c,col,line=0):
    c.set_source_rgb(*hx(col)); (c.fill_preserve() if line else c.fill())
    if line: c.set_source_rgb(*hx(INK)); c.set_line_width(line); c.stroke()
def rr(c,x,y,w,h,r):
    c.new_sub_path()
    for cx,cy,a in ((x+w-r,y+r,-90),(x+w-r,y+h-r,0),(x+r,y+h-r,90),(x+r,y+r,180)): c.arc(cx,cy,r,math.radians(a),math.radians(a+90))
    c.close_path()
s,c=new(570,1080); rr(c,4,4,562,1072,6); fill(c,'#6a52b0',8); rr(c,26,26,518,1028,8); fill(c,'#7b63cc',5)
for x in range(110,540,86): c.move_to(x,30); c.line_to(x,1050); c.set_source_rgb(*hx('#6650ad')); c.set_line_width(5); c.stroke()
rr(c,130,110,310,330,150); fill(c,'#fff6e4',9); rr(c,156,136,258,278,125); fill(c,'#a9dcf2',6); c.move_to(285,136); c.line_to(285,414); c.move_to(156,275); c.line_to(414,275); c.set_source_rgb(*hx('#fff6e4')); c.set_line_width(16); c.stroke()
rr(c,130,640,310,330,10); fill(c,'#6a52b0',6); rr(c,160,670,250,270,8); fill(c,'#846dd3',5)
rr(c,462,520,44,150,14); fill(c,'#ffd257',6); c.arc(484,560,17,0,7); fill(c,'#fff0b8',5); rr(c,400,546,92,24,12); fill(c,'#ffe08a',6); c.arc(285,545,13,0,7); fill(c,'#ffd257',5)
rr(c,190,455,60,0.1,.05); 
c.save(); c.translate(205,560); c.rotate(-.08); c.rectangle(-52,-52,104,104); fill(c,'#ffe98a',4); [ (c.move_to(-34,-26+k*22),c.line_to(34-(k==2)*26,-26+k*22),c.set_source_rgb(*hx('#8d7a4a')),c.set_line_width(5),c.stroke()) for k in range(3)]; c.restore()
s.write_to_png(os.path.join(OUT,'in_door.png'))
W,H=560,780; s,c=new(W,H); rnd=random.Random(12); c.rectangle(6,6,W-12,H-12); fill(c,'#fff6e4',12); c.save(); c.rectangle(34,34,W-68,H-68); c.clip()
for i,(y,col) in enumerate(((0,'#4b3f9a'),(170,'#7a55b8'),(280,'#c065a8'),(370,'#f0846f'),(440,'#ffb866'))): c.rectangle(0,y,W,H); fill(c,col)
c.arc(380,430,74,0,7); fill(c,'#ffe9a0',0)
for _ in range(26): c.arc(rnd.randint(40,W-40),rnd.randint(40,230),rnd.choice((2,3,4)),0,7); fill(c,'#fff0c8')
def block(x,y,w,col,lit,n): 
    c.rectangle(x,y,w,H); fill(c,col,6)
    for i in range(int(w//34)):
        for j in range(n):
            if rnd.random()<.6: c.rectangle(x+14+i*34,y+26+j*44,17,24); fill(c,lit)
for x,y,w in ((20,400,110),(150,340,90),(260,440,120),(400,370,140)): block(x,y,w,'#7a4a9a','#ffcf7a',7)
for x,y,w in ((-10,560,190),(230,610,130),(400,530,190)): block(x,y,w,'#352f66','#ffdf8a',5)
c.rectangle(60,512,56,48); fill(c,'#4a4384',6); c.move_to(52,512); c.line_to(88,484); c.line_to(124,512); c.close_path(); fill(c,'#5a529a',6)      # a water tank, an aerial, lines of washing
c.set_source_rgb(*hx(INK)); c.set_line_width(6); c.move_to(470,530); c.line_to(470,430); c.move_to(448,452); c.line_to(492,452); c.move_to(454,472); c.line_to(486,472); c.stroke()
c.move_to(178,566); c.curve_to(240,610,340,590,402,540); c.set_line_width(4); c.stroke()
for t,col in ((.25,'#ffffff'),(.45,'#f2a0b8'),(.65,'#8fd0ff')): x=178+224*t; y=566+30*math.sin(t*3.14)+4; c.rectangle(x-14,y,28,36); fill(c,col,4)
c.set_dash([10,14]); c.move_to(120,548); c.curve_to(170,430,220,470,262,596); c.curve_to(300,470,360,430,430,520); c.set_source_rgb(*hx('#fff6e4')); c.set_line_width(8); c.stroke(); c.set_dash([])
c.restore(); c.rectangle(34,34,W-68,H-68); c.set_source_rgb(*hx(INK)); c.set_line_width(6); c.stroke(); s.write_to_png(os.path.join(OUT,'in_roofs.png'))
