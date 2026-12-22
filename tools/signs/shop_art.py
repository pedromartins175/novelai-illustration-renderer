"""Drawn things for the rooms of the street: doors, posters, the map of the district. python3 shop_art.py OUT_DIR
(the lettering: Fredoka, https://fonts.google.com/specimen/Fredoka, SIL Open Font License, installed as "FredokaBold")"""
import cairocffi as cairo, math, random, sys, os, re
INK='#2b2f52'; hx=lambda h:tuple(int(h[i:i+2],16)/255 for i in (1,3,5)); OUT=sys.argv[1]; pi=math.pi
def new(w,h): s=cairo.ImageSurface(cairo.FORMAT_ARGB32,w,h); c=cairo.Context(s); c.set_line_join(1); c.set_line_cap(1); c.select_font_face('FredokaBold'); return s,c
def fill(c,col,line=0,lc=INK,a=1.):
    c.set_source_rgba(*hx(col),a) if col else None
    if col: c.fill_preserve() if line else c.fill()
    if line: c.set_source_rgb(*hx(lc)); c.set_line_width(line); c.stroke()
def rr(c,x,y,w,h,r):
    c.new_sub_path()
    for cx,cy,a in ((x+w-r,y+r,-90),(x+w-r,y+h-r,0),(x+r,y+h-r,90),(x+r,y+r,180)): c.arc(cx,cy,r,math.radians(a),math.radians(a+90))
    c.close_path()
def circ(c,x,y,r): c.new_sub_path(); c.arc(x,y,r,0,7)
def poly(c,p): c.move_to(*p[0]); [c.line_to(*q) for q in p[1:]]; c.close_path()
def text(c,t,x,y,size,col,line=0,lc=INK,al=.5,maxw=0):
    c.set_font_size(size); w=c.text_extents(t)[4]
    if maxw and w>maxw: size*=maxw/w; c.set_font_size(size); w=c.text_extents(t)[4]
    c.move_to(x-w*al,y); c.text_path(t)
    if line: c.set_source_rgb(*hx(lc)); c.set_line_width(line); c.stroke_preserve()
    c.set_source_rgb(*hx(col)); c.fill()
def save(s,n): s.write_to_png(os.path.join(OUT,n+'.png'))
def street(c,x,y,w,h,seed=1):      # the street seen through a pane
    c.save(); c.rectangle(x,y,w,h); c.clip(); c.rectangle(x,y,w,h); fill(c,'#a9dcf2'); r=random.Random(seed); u=x-10
    while u<x+w:
        bw=r.randint(60,110); top=y+h*(.12+.25*r.random()); c.rectangle(u,top,bw,h); fill(c,r.choice(['#e8a58f','#8fb0d9','#cbb8e6','#a8d4bd']))
        for i in range(int(bw//34)):
            for j in range(9): c.rectangle(u+12+i*32,top+18+j*42,17,22); fill(c,'#f7f3dc' if r.random()<.5 else '#5f86b8')
        u+=bw
    c.rectangle(x,y+h*.80,w,h); fill(c,'#d9ccd6'); c.rectangle(x,y+h*.90,w,h); fill(c,'#5c6588')
    for a,b in ((.25,.10),(.42,.04)): poly(c,[(x+w*a,y),(x+w*(a+b),y),(x+w*(a+b)-h*.35,y+h),(x+w*a-h*.35,y+h)]); fill(c,'#ffffff',0,a=.30)
    c.restore()
W,H=570,1080
def leaf_door(n,frame,frame2,deco):      # two sliding panes
    s,c=new(W,H); rr(c,4,4,W-8,H-8,6); fill(c,frame,8)
    for x in (30,292): street(c,x,34,248,H-90,3); rr(c,x,34,248,H-90,8); fill(c,None,9); c.rectangle(x+4,H-128,240,66); fill(c,frame2)
    for x in (252,300): rr(c,x,470,18,170,9); fill(c,'#eef2f6',5)
    deco(c); save(s,n)
def mart(c):
    for i,col in enumerate(('#2fbf6a','#ffffff','#ff8a3d')): c.rectangle(30,392+i*22,510,22); fill(c,col)
    rr(c,176,250,218,104,20); fill(c,'#fff6e4',7); text(c,'OPEN',285,300,46,'#e8493c'); text(c,'24 HOURS',285,338,30,'#2f8a56')
leaf_door('in_door_mart','#e9eef2','#2fbf6a',mart)
def koban(c):
    for x in (154,416): circ(c,x,300,50); fill(c,'#f6fbff',6); star=[(x+(38 if k%2==0 else 16)*math.sin(pi*k/5),300-(38 if k%2==0 else 16)*math.cos(pi*k/5)) for k in range(10)]; poly(c,star); fill(c,'#ffc93c',4)
    c.rectangle(30,430,510,16); fill(c,'#3f6fb8')
leaf_door('in_door_koban','#5d7393','#3f5c8a',koban)
leaf_door('in_door_glass','#cfd8e2','#8fa3bb',lambda c:[(c.rectangle(30,420,510,14),fill(c,'#ffffff'))])
s,c=new(W,H); rr(c,4,4,W-8,H-8,6); fill(c,'#f3fbf6',8); rr(c,90,90,390,540,16); fill(c,'#cfeee2',8)      # the clinic: white, a frosted pane, the rising sun
for i in range(9): c.rectangle(98,120+i*58,374,26); fill(c,'#e2f6ee')
c.save(); circ(c,285,360,96); c.clip(); c.rectangle(180,250,210,130); fill(c,'#ffb84a'); c.rectangle(180,376,210,90); fill(c,'#3dbf7a'); c.restore(); circ(c,285,360,96); fill(c,None,7); [ (c.move_to(285+118*math.cos(a),360+118*math.sin(a)),c.line_to(285+146*math.cos(a),360+146*math.sin(a)),c.set_source_rgb(*hx('#ffb84a')),c.set_line_width(14),c.stroke()) for a in [-pi*k/8 for k in range(1,8)]]
rr(c,455,650,40,190,18); fill(c,'#c9d3df',6); c.rectangle(8,930,W-16,110); fill(c,'#c9d8d2',5); rr(c,140,690,250,84,18); fill(c,'#3dbf7a',6); text(c,'WELCOME',265,748,46,'#ffffff',maxw=210); save(s,'in_door_clinic')
s,c=new(W,H); rr(c,4,4,W-8,H-8,6); fill(c,'#8a5a3c',8)      # a wooden one with a lattice
for x in range(40,W-20,62): c.move_to(x,12); c.line_to(x,H-12); c.set_source_rgb(*hx('#75492f')); c.set_line_width(6); c.stroke()
rr(c,70,80,430,560,8); fill(c,'#ffe9b8',9)
for i in range(1,5): c.rectangle(70+i*86-6,80,12,560); fill(c,'#6b4129')
for i in range(1,7): c.rectangle(70,80+i*80-6,430,12); fill(c,'#6b4129')
rr(c,70,80,430,560,8); fill(c,None,9); rr(c,455,690,34,150,14); fill(c,'#ffd257',6); rr(c,80,720,330,250,8); fill(c,'#9a6847',6); save(s,'in_door_wood')
# posters of the mart
s,c=new(720,480); rr(c,6,6,708,468,26); fill(c,'#ff8a3d',10); poly(c,[(6,330),(714,200),(714,474),(6,474)]); fill(c,'#ffc93c'); rr(c,6,6,708,468,26); fill(c,None,10)
def onigiri(x,y,r):
    c.new_path(); c.move_to(x,y-r); c.curve_to(x+r*.5,y-r,x+r*1.1,y+r*.5,x+r*.95,y+r*.75); c.curve_to(x+r*.8,y+r,x-r*.8,y+r,x-r*.95,y+r*.75); c.curve_to(x-r*1.1,y+r*.5,x-r*.5,y-r,x,y-r); c.close_path(); fill(c,'#fffdf6',8); rr(c,x-r*.42,y+r*.12,r*.84,r*.80,8); fill(c,'#2f5a4a',6)
    for s_ in (-1,1): circ(c,x+s_*r*.32,y-r*.12,r*.07); fill(c,INK)
    c.new_path(); c.arc(x,y-r*.10,r*.13,.3,pi-.3); fill(c,None,5)
    for s_ in (-1,1): circ(c,x+s_*r*.52,y+r*.02,r*.08); fill(c,'#ffb0b8')
onigiri(190,300,120); onigiri(360,340,92); text(c,'RICE BALLS',430,130,96,'#ffffff',18,maxw=520); circ(c,570,320,98); fill(c,'#e8493c',9); text(c,'2 for',570,300,48,'#fff6e4'); text(c,'¥220',570,360,64,'#ffffff',maxw=170); save(s,'in_onigiri')
s,c=new(720,480); rr(c,6,6,708,468,26); fill(c,'#2f6f8f',10); 
for i in range(9): poly(c,[(360,240)]+[(360+700*math.cos(a),240+700*math.sin(a)) for a in (i*.698,i*.698+.35)]); 
c.save(); rr(c,10,10,700,460,24); c.clip(); [ (poly(c,[(230,300)]+[(230+900*math.cos(a),300+900*math.sin(a)) for a in (i*.524,i*.524+.262)]),fill(c,'#3f86a6')) for i in range(12)]; c.restore()
poly(c,[(140,230),(320,230),(296,430),(164,430)]); fill(c,'#fff6e4',9); poly(c,[(150,300),(310,300),(302,372),(158,372)]); fill(c,'#2fbf6a',6); text(c,'MIMASU',230,350,38,'#ffffff',maxw=130); rr(c,124,200,212,40,14); fill(c,'#8a5a40',8)
for i in range(3): x=180+i*50; c.move_to(x,180); c.curve_to(x-26,150,x+26,130,x,90); c.set_source_rgb(*hx('#ffffff')); c.set_line_width(12); c.stroke()
text(c,'FRESH',520,170,100,'#ffffff',18,maxw=330); text(c,'COFFEE',520,270,100,'#ffc93c',18,maxw=330); rr(c,410,320,220,84,24); fill(c,'#e8493c',8); text(c,'¥120',520,384,64,'#ffffff'); rr(c,6,6,708,468,26); fill(c,None,10); save(s,'in_coffee')
# the clinic: an eye chart, washing one's hands, what the inside looks like (kindly)
s,c=new(420,620); rr(c,5,5,410,610,14); fill(c,'#ffffff',9); L=['E','F P','T O Z','L P E D','P E C F D']
for i,t in enumerate(L): text(c,t,210,150+[0,100,185,258,320][i],[150,92,70,54,42][i],INK)
c.rectangle(40,500,340,10); fill(c,'#3dbf7a'); c.rectangle(40,530,340,10); fill(c,'#e8493c'); text(c,'F E L O P Z D',210,585,34,INK); save(s,'in_eyes')
s,c=new(560,720); rr(c,6,6,548,708,24); fill(c,'#d8f3ea',10); rr(c,6,6,548,130,24); fill(c,'#3dbf7a',10); text(c,'WASH YOUR HANDS',280,92,60,'#ffffff',maxw=490)
rr(c,330,190,60,110,14); fill(c,'#c9d3df',8); rr(c,200,190,190,46,20); fill(c,'#c9d3df',8); rr(c,192,200,44,70,12); fill(c,'#c9d3df',8)
c.rectangle(202,274,24,130); fill(c,'#7fd0ea')
for sx in (-1,1):
    c.save(); c.translate(230+sx*62,440); c.rotate(sx*.5); rr(c,-46,-60,92,120,34); fill(c,'#ffdcc0',8)
    for k in range(4): rr(c,-46+k*24,-112 if k in(1,2) else -98,22,70,11); fill(c,'#ffdcc0',7)
    c.restore()
rnd=random.Random(5)
for i in range(16): x,y=230+rnd.uniform(-130,130),440+rnd.uniform(-60,70); r=rnd.uniform(9,24); circ(c,x,y,r); fill(c,'#ffffff',5,'#7fb4d8'); 
rr(c,410,400,90,130,16); fill(c,'#ff9fb8',8); rr(c,430,370,50,34,8); fill(c,'#fff6e4',7); text(c,'SOAP',455,478,30,'#ffffff')
text(c,'20 seconds, every time!',280,630,44,'#2f8a66',maxw=480); save(s,'in_wash')
s,c=new(560,720); rr(c,6,6,548,708,24); fill(c,'#fff3dc',10); text(c,'YOUR HEART',280,100,64,'#e8493c',maxw=480)
def heart(x,y,k): c.new_path(); c.move_to(x,y+90*k); c.curve_to(x-150*k,y-10*k,x-90*k,y-120*k,x,y-50*k); c.curve_to(x+90*k,y-120*k,x+150*k,y-10*k,x,y+90*k); c.close_path()
heart(280,340,1.9); fill(c,'#f2606a',10); heart(240,300,.5); fill(c,'#ff98a0'); [ (circ(c,280+q*62,330,13),fill(c,INK)) for q in (-1,1)]; c.new_path(); c.arc(280,345,30,.3,pi-.3); fill(c,None,8)
c.move_to(60,565); [c.line_to(*q) for q in ((170,565),(200,520),(235,612),(270,535),(300,565),(500,565))]; c.set_source_rgb(*hx('#3dbf7a')); c.set_line_width(12); c.stroke(); text(c,'Move a little every day',280,680,40,INK,maxw=470); save(s,'in_heart')
# the police box: the notices; the map of the district as it is
s,c=new(1040,640); rr(c,6,6,1028,628,14); fill(c,'#a9744c',10); rr(c,30,30,980,580,6); fill(c,'#d9ae78',6)
def note(x,y,w,h,col,rot,f):
    c.save(); c.translate(x+w/2,y+h/2); c.rotate(rot); c.rectangle(-w/2+6,-h/2+8,w,h); fill(c,'#a9804f'); c.rectangle(-w/2,-h/2,w,h); fill(c,col,6); f(w,h); circ(c,0,-h/2+14,10); fill(c,'#e8493c',4); c.restore()
def cat(w,h):
    text(c,'LOST CAT',0,-h/2+66,44,'#e8493c',maxw=w-30); circ(c,0,20,52); fill(c,'#aab4c8',6)
    for q in (-1,1): poly(c,[(q*48,8),(q*44,-52),(q*12,-28)]); fill(c,'#aab4c8',6); circ(c,q*20,14,6); fill(c,INK)
    circ(c,0,30,5); fill(c,'#f2a0b8'); text(c,'Mochi, grey, shy',0,h/2-44,26,INK,maxw=w-30)
def bike(w,h):
    text(c,'LOCK YOUR BIKE!',0,-h/2+66,44,'#3f6fb8',maxw=w-30)
    for q in (-1,1): circ(c,q*56,36,38); fill(c,None,8)
    c.move_to(-56,36); [c.line_to(*p) for p in ((-20,-14),(36,-14),(0,36),(-56,36))]; c.move_to(0,36); c.line_to(-24,-26); c.move_to(56,36); c.line_to(30,-36); c.line_to(52,-42); c.set_source_rgb(*hx('#e8493c')); c.set_line_width(9); c.stroke()
def lines(t,col):
    def f(w,h):
        text(c,t,0,-h/2+58,34,col,maxw=w-24)
        for k in range(4): c.rectangle(-w/2+22,-h/2+82+k*26,(w-44)*(1 if k<3 else .6),9); fill(c,'#9aa3bd')
    return f
def found(w,h):
    text(c,'FOUND',0,-h/2+62,44,'#2f8a56'); rr(c,-40,-14,80,56,10); fill(c,'#f2a0b8',6); c.new_path(); c.arc(0,-14,24,pi,0); fill(c,None,7); text(c,'one pink purse',0,h/2-28,26,INK,maxw=w-24)
note(60,60,270,300,'#fff6e4',-.03,cat); note(370,50,320,260,'#ffffff',.02,bike); note(740,64,230,230,'#ffe98a',.05,found); note(80,400,240,180,'#d8ecfb',.03,lines('NIGHT PATROL','#3f6fb8')); note(380,350,250,220,'#ffd9e2',-.03,lines('FESTIVAL','#c45f88')); note(690,340,290,240,'#ffffff',.01,lines('TRAIN TIMES','#2f8a56')); save(s,'in_notices')
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../godot/city.gd')).read(); lots=[]
for m in re.finditer(r'\{"id": "(\w+)", "n": "([^"]+)",([^\n]*)',src[src.index('const LOTS'):src.index('const PEOPLE')]):
    t=m[3]; g=lambda k:float(re.search(r'"%s": ([\d.]+)'%k,t)[1]); col=re.search(r'"c": "(#\w+)"',t)[1]
    lots.append((m[1],m[2],col)+((69.6-9,g('z0'),9,g('z1')-g('z0')) if '"side": "w"' in t else ((80.4,g('z0'),9,g('z1')-g('z0')) if '"side": "e"' in t else (g('x0'),g('z0'),g('x1')-g('x0'),g('z1')-g('z0')))))
K=15; W,H=1700,1000; s,c=new(W,H); rr(c,6,6,W-12,H-12,18); fill(c,'#e6f0dc',10)      # north is left, so that the long street lies along the board
P=lambda x,z:(60+(z-0)*13.3,H-90-(x-42)*12.6)
def area(x,z,w,d,col,line=5): a,b=P(x,z),P(x+w,z+d); c.rectangle(a[0],b[1],b[0]-a[0],a[1]-b[1]); fill(c,col,line)
for q in ((72,12,6,103),(42,9.5,66,5),(42,112.5,66,5)): area(*q,'#ffffff',7)
for q in ((72.3,12,5.4,103),(42,10,66,4),(42,113,66,4)): area(*q,'#fdfdf6',0)
area(45,95,12,16,'#c9dff0'); area(91.5,98.5,14,12.3,'#a8dba0'); area(66,1.6,18,6,'#d0d6e4')
lab=lambda t,x,z,sz,col=INK,mw=0:(lambda p:text(c,t,p[0],p[1]+sz*.36,sz,col,8,'#ffffff',maxw=mw))(P(x,z))
for i,n,col,x,z,w,d in lots:
    r,g_,b=hx(col); area(x,z,w,d,'#%02x%02x%02x'%tuple(int(255*(.45+.55*v)) for v in (r,g_,b))); lab(n,x+w/2,z+d/2,27,INK,max(d*12.4,90))
lab('Tsukimi Shrine',51,103,30,'#c0392b',190); lab('Hidamari Park',98.5,104.6,30,'#2f7a4a',170)
c.save(); a=P(75,4.6); c.translate(*a); c.rotate(-pi/2); text(c,'STATION',0,11,32,'#3f6fb8',8,'#ffffff'); c.restore(); a=P(75,62); text(c,'LANTERN  STREET',a[0],a[1]+17,48,'#8a90a8')
a=P(91,9.8); c.new_path(); c.arc(a[0]+0,a[1]-36,22,pi*.8,pi*.2); c.line_to(a[0],a[1]+10); c.close_path(); fill(c,'#e8493c',6); circ(c,a[0],a[1]-36,8); fill(c,'#ffffff'); text(c,'YOU ARE HERE',a[0]+30,a[1]-104,34,'#e8493c',8,'#ffffff',al=0); save(s,'in_district')
