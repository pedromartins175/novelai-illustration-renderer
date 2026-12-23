"""Drawn things for the karaoke house and the bathhouse: carpet, wall bands, the song on the big screen, rates, posters, curtains.
python3 hall_art.py OUT_DIR (lettering as in shop_art.py; the one kana: Noto Sans CJK JP, SIL Open Font License)"""
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'shop_art.py')).read().split('W,H=570,1080')[0])
sin,cos=math.sin,math.cos; RB=['#ff5a7a','#ff9a3d','#ffe04a','#4fe08a','#4fc4ff','#b07aff']
def stroke(c,col,w,a=1.): c.set_source_rgba(*hx(col),a); c.set_line_width(w); c.stroke()
def starp(c,x,y,r,t=0.,deep=.48): poly(c,[(x+(r if k%2==0 else r*deep)*sin(t+pi*k/5),y-(r if k%2==0 else r*deep)*cos(t+pi*k/5)) for k in range(10)])
def note(c,x,y,s,col,line=6,ink=INK,two=False):
    def shape():
        for q in ((0,1) if two else (0,)): c.save(); c.translate(x+q*s*.95,y); c.rotate(-.35); c.scale(1,.72); c.new_sub_path(); c.arc(0,0,s*.36,0,7); c.restore(); c.rectangle(x+q*s*.95+s*.22,y-s*1.5,s*.14,s*1.45)
        poly(c,[(x+s*.22,y-s*1.5),(x+s*(1.31 if two else .85),y-s*1.5),(x+s*(1.31 if two else .75),y-s*1.18),(x+s*.22,y-s*1.18)])
    if line: shape(); c.set_source_rgb(*hx(ink)); c.set_line_width(line*2); c.stroke()
    shape(); fill(c,col)
def kana(c,t,x,y,size,col,line=0,lc=INK):
    c.save(); c.select_font_face('Noto Sans CJK JP Black',cairo.FONT_SLANT_NORMAL,cairo.FONT_WEIGHT_BOLD); text(c,t,x,y,size,col,line,lc); c.restore(); c.select_font_face('FredokaBold')
def spaced(c,t,x,y,size,col,line=0,lc=INK,gap=8):
    c.set_font_size(size); ws=[c.text_extents(q)[4]+gap for q in t]; u=x-(sum(ws)-gap)/2
    for q,w in zip(t,ws): text(c,q,u,y,size,col,line,lc,0); u+=w
def cloud(c,x,y,s,col='#ffffff',line=0):
    def sh(): [circ(c,x+a*s,y+b*s,r*s) for a,b,r in ((-.9,.1,.45),(-.3,-.2,.6),(.4,-.1,.55),(.95,.15,.4))]; c.rectangle(x-.95*s,y+.1*s,1.95*s,.45*s)
    if line: sh(); c.set_source_rgb(*hx(INK)); c.set_line_width(line*2); c.stroke()
    sh(); fill(c,col)

# ================================================================ the karaoke house
# the carpet of the whole lobby, 14 by 10 m at 150 dots a metre: north is up
K=150; W,H=14*K,10*K; s,c=new(W,H); c.rectangle(0,0,W,H); fill(c,'#4a3a86'); rnd=random.Random(12)
for i in range(16):
    x,y=rnd.uniform(0,W),rnd.uniform(0,H); r=rnd.uniform(120,330); circ(c,x,y,r); fill(c,rnd.choice(('#44347d','#523f94')))
c.save(); c.rectangle(9.05*K,0,5*K,4.05*K); c.clip(); c.rectangle(9.05*K,0,5*K,4.05*K); fill(c,'#2f2a6e')
for i in range(26): c.move_to(10.4*K,1.55*K); a=2*pi*i/26; c.arc(10.4*K,1.55*K,8*K,a,a+pi/26); c.close_path(); fill(c,'#383283')
c.restore()
def band(pts,off0,w):      # a rainbow laid over the floor along a smooth line
    P=[pts[0]]+pts+[pts[-1]]; L=[]
    for i in range(1,len(P)-2):
        a,b,d,e=P[i-1:i+3]
        for j in range(30): t=j/30; L.append(tuple(.5*(2*b[q]+(d[q]-a[q])*t+(2*a[q]-5*b[q]+4*d[q]-e[q])*t*t+(3*b[q]-a[q]-3*d[q]+e[q])*t**3) for q in (0,1)))
    L.append(pts[-1]); N=[]
    for i in range(len(L)): a,b=L[max(0,i-1)],L[min(len(L)-1,i+1)]; d=math.hypot(b[0]-a[0],b[1]-a[1]) or 1; N.append((-(b[1]-a[1])/d,(b[0]-a[0])/d))
    for k in range(-1,7):
        o=(k-3)*w+off0; c.new_path(); [c.line_to((x+n[0]*o)*K,(y+n[1]*o)*K) for (x,y),n in zip(L,N)]; stroke(c,(['#2a2146']+RB+['#2a2146'])[k+1] if k in(-1,6) else RB[k],w*K*1.04 if 0<=k<6 else w*K*.5)
band([(7.0,10.1),(6.9,8.6),(6.0,6.6),(4.2,5.0),(2.9,3.5),(2.55,2.3)],0,.105); band([(7.0,10.1),(7.1,8.6),(8.0,6.7),(9.4,5.3),(10.3,4.1),(10.4,3.2)],0,.105)
c.rectangle(6.2*K,8.55*K,1.6*K,1.6*K); circ(c,7*K,8.75*K,1.0*K); fill(c,'#2a2146'); circ(c,7*K,8.75*K,.93*K); fill(c,'#ff7ab8'); circ(c,7*K,8.75*K,.80*K); fill(c,'#fff0c4'); note(c,6.86*K,9.05*K,.44*K,'#6a4fc0',0,two=True)
circ(c,10.9*K,7.3*K,1.62*K); fill(c,'#2a2146'); circ(c,10.9*K,7.3*K,1.55*K); fill(c,'#5fc6de'); circ(c,10.9*K,7.3*K,1.38*K); fill(c,'#7ad8ea'); starp(c,10.9*K,7.3*K,1.3*K); fill(c,'#ffe04a'); starp(c,10.9*K,7.3*K,1.02*K); fill(c,'#fff0a0')
rr(c,.95*K,7.45*K,2.5*K,2.35*K,.3*K); fill(c,'#2a2146'); rr(c,1.02*K,7.52*K,2.36*K,2.21*K,.26*K); fill(c,'#ff8fc8'); rr(c,1.16*K,7.66*K,2.08*K,1.93*K,.2*K); fill(c,'#ffb3d9')
free=lambda x,y:not(math.hypot(x-10.9,y-7.3)<1.85 or math.hypot(x-7,y-8.75)<1.25 or (x<3.7 and y>7.2) or (x>9 and y<4.1 and math.hypot(x-10.4,y-1.55)<1.1))
P=[]; tries=0
while len(P)<120 and tries<4000:
    tries+=1; x,y=rnd.uniform(.3,13.7),rnd.uniform(.3,9.7)
    if free(x,y) and all(math.hypot(x-a,y-b)>.62 for a,b in P): P.append((x,y))
for i,(x,y) in enumerate(P):
    dl=min(math.hypot(x-a,y-b) for a,b in ((6.9,8.6),(6.45,7.5),(6,6.6),(5.1,5.7),(4.2,5),(3.4,4.2),(2.9,3.5),(7.4,7.6),(8,6.7),(8.7,5.9),(9.4,5.3),(9.95,4.6),(10.3,4.1),(10.4,3.4)))
    if dl<.72: continue
    r=rnd.uniform(.10,.19)*K; col=rnd.choice(('#ffe04a','#ff8fc8','#7ad8ea','#8f73e6','#8f73e6','#6a56b4','#6a56b4','#5fe0b0')); X,Y=x*K,y*K; k=i%5
    if k in (0,1): starp(c,X,Y,r,rnd.uniform(-.5,.5)); fill(c,col)
    elif k==2: note(c,X,Y,r*1.4,col,0,two=i%2==0)
    elif k==3: circ(c,X,Y,r*.55); fill(c,col)
    else: c.new_path(); c.save(); c.translate(X,Y); c.rotate(rnd.uniform(0,6)); c.new_sub_path(); c.arc(0,0,r*.9,0,pi); c.restore(); stroke(c,col,r*.32)
save(s,'in_kara_floor')
# along the foot of the walls: padded diamonds; higher up: a band of sound; both repeat every 2 m
s,c=new(512,256); c.rectangle(0,0,512,256); fill(c,'#3a2c74')
for j in range(-1,3):
    for i in range(-1,5):
        x,y=i*128+(64 if j%2 else 0),j*85+42; 
        for dx in (0,): poly(c,[(x,y-82),(x+61,y),(x,y+82),(x-61,y)]); fill(c,'#5a45a4'); poly(c,[(x,y-70),(x+50,y-3),(x,y+22),(x-50,y-3)]); fill(c,'#6e58c0')
for j in range(0,4):
    for i in range(0,5): x,y=i*128+(64 if j%2 else 0),j*85; circ(c,x,y,8); fill(c,'#ffd257')
save(s,'in_kara_pad')
s,c=new(1024,256); hs=[abs(sin(2*pi*i/32*2)*.55+sin(2*pi*i/32*5+1)*.30+.15*cos(2*pi*i/32*3)) for i in range(32)]
for i,h in enumerate(hs):
    n=1+int(h*8.4)
    for q in range(n): rr(c,i*32+4,226-q*25,24,19,5); fill(c,RB[min(5,q)] if q<n-1 else '#ffffff',0,a=.95 if q==n-1 else .85)
save(s,'in_kara_eq')
# the song on the big screen (1280 x 720): night, water, lanterns let go, and the line one sings now
s,c=new(1280,720)
for i,col in enumerate(('#1d2466','#2b2f86','#46409e','#7a55b4','#c46fb0','#ff9a9e')): c.rectangle(0,i*72,1280,90); fill(c,col)
rnd=random.Random(4); [ (starp(c,rnd.uniform(0,1280),rnd.uniform(0,230),rnd.uniform(3,10),deep=.4),fill(c,'#fff6d0')) for _ in range(46)]
circ(c,930,190,104); fill(c,'#ffe9a8'); circ(c,930,190,86); fill(c,'#fff6d8'); [ (circ(c,930+a,190+b,r),fill(c,'#f6e2a4')) for a,b,r in ((-30,-20,16),(26,22,22),(34,-34,10))]
for x,y,q,col in ((160,150,60,'#9a7ac8'),(520,110,44,'#8a70c4'),(1160,310,56,'#d98ab8')): cloud(c,x,y,q,col)
poly(c,[(0,430),(140,330),(260,390),(420,290),(600,420),(760,350),(900,410),(1080,320),(1280,430)]); fill(c,'#3a2f78'); c.rectangle(0,420,1280,300); fill(c,'#2a3f94')
for i,(w,y) in enumerate(((150,436),(210,462),(120,488),(260,518),(180,548),(230,580))): rr(c,930-w/2+(-1)**i*18,y,w,9,4); fill(c,'#ffe9a8')
for i in range(26): x,y=rnd.uniform(0,1240),rnd.uniform(440,600); rr(c,x,y,rnd.uniform(40,110),5,2); fill(c,'#4a62c0')
for x,y,q in ((230,500,1.0),(420,560,1.25),(640,478,.75),(1130,540,1.15),(80,580,1.1),(770,520,.8)):
    circ(c,x,y-26*q,64*q); fill(c,'#ffb35a',0,a=.22); poly(c,[(x-30*q,y),(x-24*q,y-58*q),(x+24*q,y-58*q),(x+30*q,y)]); fill(c,'#ffb35a',5); poly(c,[(x-15*q,y-6*q),(x-12*q,y-50*q),(x+12*q,y-50*q),(x+15*q,y-6*q)]); fill(c,'#fff0b0'); rr(c,x-42*q,y-4*q,84*q,14*q,6*q); fill(c,'#8a4a34',5)
poly(c,[(540,430),(560,392),(700,392),(726,430)]); fill(c,'#1d2050'); c.rectangle(626,316,8,78); fill(c,'#1d2050'); poly(c,[(638,318),(700,382),(638,382)]); fill(c,'#fff6e4')
c.rectangle(0,612,1280,108); fill(c,'#14123c',0,a=.82)
c.set_font_size(62); a_,b_='Lanterns on the water, ','carry my song home'; w1=c.text_extents(a_)[4]; w2=c.text_extents(b_)[4]; x0=640-(w1+w2)/2; text(c,a_,x0,686,62,'#ff5fae',12,'#ffffff',0); text(c,b_,x0+w1,686,62,'#ffffff',12,'#2a2f8a',0)
rr(c,34,30,470,84,42); fill(c,'#14123c',5,'#ffffff'); note(c,76,92,34,'#ffe04a',0); text(c,'LANTERN RIVER',300,88,46,'#ffffff',maxw=350); rr(c,1090,30,156,84,42); fill(c,'#ff5fae',5,'#ffffff'); text(c,'No. 6',1168,88,44,'#ffffff')
save(s,'in_song')
# what it costs (as work.gd has it), the best scores, the songs of the week
s,c=new(900,680); rr(c,8,8,884,664,40); fill(c,'#3a2378',12); rr(c,28,28,844,624,28); fill(c,None,8,'#ff7ad0')
c.save(); rr(c,34,34,832,612,22); c.clip(); [(c.new_path(),c.arc(450,470,400-i*20,pi,2*pi),stroke(c,col,20)) for i,col in enumerate(RB)]; c.restore(); rr(c,28,28,844,624,28); fill(c,None,8,'#ff7ad0')
text(c,'SING BY THE HOUR',450,150,78,'#ffffff',20,maxw=640)
rr(c,60,190,780,150,26); fill(c,'#ffe04a',9); text(c,'ROOM',90,288,72,'#3a2378',al=0); text(c,'¥1200',810,296,96,'#e8306a',12,'#ffffff',1); text(c,'one hour, as many as fit',92,326,26,'#6a4a10',al=0)
rr(c,60,360,780,120,26); fill(c,'#5fd8c8',9); text(c,'DRINK BAR',90,428,54,'#1f4a58',al=0); text(c,'¥300',810,446,74,'#ffffff',12,INK,1); text(c,'free with a room',92,464,26,'#1f4a58',al=0)
for i,(a,b,col) in enumerate((('OPEN','noon – 5 am','#ff8fc8'),('LAST SONG','4:45 am','#b79cff'))): rr(c,60+i*400,500,380,126,24); fill(c,col,8); text(c,a,250+i*400,548,36,'#ffffff',8); text(c,b,250+i*400,604,46,INK,maxw=340)
save(s,'in_rates')
s,c=new(600,760); rr(c,8,8,584,744,30); fill(c,'#1f2a6a',12); rr(c,8,8,584,132,30); fill(c,'#ff5fae',12); text(c,"TONIGHT'S BEST",300,98,66,'#ffffff',14,maxw=520)
for i,(sc,rm,col) in enumerate((('98.7','room 3','#ffd23f'),('97.2','room 1','#d4dcec'),('95.9','room 5','#e8a06a'),('91.4','room 6','#8fa0e0'),('88.0','room 2','#8fa0e0'))):
    y=170+i*114; rr(c,34,y,532,98,24); fill(c,'#2f3d8c',6); circ(c,92,y+49,36); fill(c,col,6); text(c,str(i+1),92,y+66,48,INK); text(c,sc,270,y+72,66,'#ffffff',8); text(c,rm,460,y+66,38,'#a9d8ff',maxw=160)
save(s,'in_best')
def poster(n,bg,draw,a,b,ca='#ffffff',cb='#ffe04a'):
    s,c=new(560,800); rr(c,7,7,546,786,20); fill(c,bg,12); c.save(); rr(c,13,13,534,774,16); c.clip(); draw(c); c.restore(); rr(c,7,7,546,786,20); fill(c,None,12); text(c,a,280,650,74,ca,18,maxw=480); text(c,b,280,722,56,cb,16,maxw=470); c.save(); c.translate(92,92); c.rotate(-.2); starp(c,0,0,84,deep=.72); fill(c,'#ff5a7a',7); text(c,'SONG',0,-4,30,'#ffffff'); text(c,'of the week',0,24,21,'#ffffff'); c.restore(); save(s,n)
def comet(c):
    for i in range(14): poly(c,[(360,250),(360+1200*cos(i*pi/7),250+1200*sin(i*pi/7)),(360+1200*cos(i*pi/7+.22),250+1200*sin(i*pi/7+.22))]); fill(c,'#3f55c8')
    poly(c,[(150,560),(400,560),(368,230),(182,230)]) if 0 else None
    for i,col in enumerate(RB[:5]): c.new_path(); c.move_to(20,590+i*10-40); c.curve_to(150,520+i*22,240,420+i*22,340,300+i*22); stroke(c,col,22)
    poly(c,[(270,250),(450,250),(424,520),(296,520)]); fill(c,'#dff6ff',9); poly(c,[(279,330),(441,330),(424,512),(296,512)]); fill(c,'#5fe08a'); [ (circ(c,310+k*24,360+(k*47)%130,9),fill(c,'#c8ffd8')) for k in range(5)]; circ(c,330,240,48); fill(c,'#fff6e4',9); circ(c,392,236,44); fill(c,'#fff6e4',9); rr(c,284,240,152,30,10); fill(c,'#fff6e4'); circ(c,366,178,24); fill(c,'#e8493c',8); c.move_to(372,156); c.curve_to(380,120,410,116,424,122); stroke(c,INK,8); starp(c,420,420,40,.2); fill(c,'#ffe04a',7); starp(c,120,330,26,.5); fill(c,'#ffffff',6); starp(c,480,120,22,.1); fill(c,'#ffffff',6)
poster('in_song_a','#2f41a8',comet,'COMET SODA','fizz, fizz, fly','#ffffff','#9ffcff')
def rainy(c):
    c.rectangle(0,0,560,800); fill(c,'#5a6fb8'); circ(c,410,190,74); fill(c,'#ffe9a8')
    for x,y,w,h,col in ((-20,330,170,500,'#33407e'),(130,390,150,500,'#3f4e94'),(400,300,190,560,'#33407e')): c.rectangle(x,y,w,h); fill(c,col,7); [ (c.rectangle(x+26+a*50,y+34+b*62,26,34),fill(c,('#ffd257','#7f90d8')[(a+b)%2])) for a in range(int(w//56)) for b in range(4)]
    c.rectangle(0,540,560,300); fill(c,'#2a2f62',7)
    c.new_path(); c.arc(280,390,120,pi,0); c.curve_to(380,372,350,372,340,390); c.curve_to(330,372,300,372,280,390); c.curve_to(262,372,232,372,220,390); c.curve_to(210,372,180,372,160,390); c.close_path(); fill(c,'#ff5a7a',9); c.move_to(280,272); c.line_to(280,530); c.curve_to(280,560,316,560,316,532); stroke(c,INK,11)
    for i in range(34): x,y=(i*131)%560,(i*83)%560; c.move_to(x,y); c.line_to(x-10,y+34); stroke(c,'#c8d8ff',5)
poster('in_song_b','#5a6fb8',rainy,'RAINY ROOFTOP','slow and warm','#ffffff','#ffd9a0')
def bike(c):
    c.rectangle(0,0,560,800); fill(c,'#ff9a6a'); c.rectangle(0,0,560,260); fill(c,'#ff7a8a'); circ(c,280,360,168); fill(c,'#ffe9a8'); circ(c,280,360,140); fill(c,'#fff6d8'); poly(c,[(0,520),(180,440),(400,500),(560,430),(560,800),(0,800)]); fill(c,'#8a3f8a',8)
    for x in (188,382): circ(c,x,438,62); c.set_source_rgb(*hx('#ffffff')); c.set_line_width(22); c.stroke_preserve(); stroke(c,INK,12); circ(c,x,438,10); fill(c,INK)
    for col,w in ((INK,22),('#4fc4ff',12)):
        c.move_to(188,438); [c.line_to(*q) for q in ((238,350),(350,350),(290,438),(188,438))]; c.move_to(290,438); c.line_to(232,330); c.move_to(382,438); c.line_to(344,322); c.line_to(372,312); stroke(c,col,w)
    rr(c,204,316,58,18,9); fill(c,INK); [note(c,x,y,q,col,7) for x,y,q,col in ((430,250,44,'#ffe04a'),(120,240,36,'#4fe08a'),(480,150,30,'#ffffff'))]
poster('in_song_c','#ff9a6a',bike,'SUNSET BICYCLE','hands off, sing!')
# in light tubes: SING!
s,c=new(1000,460)
def tube(path,col):
    for w,q,a in ((30,INK,1.),(20,col,1.),(8,'#ffffff',.9)): path(); c.set_source_rgba(*hx(q),a); c.set_line_width(w); c.stroke()
rr(c,16,16,968,428,70); fill(c,'#241a4a',14); tube(lambda:rr(c,44,44,912,372,52),'#4fc4ff')
def word():
    c.set_font_size(230); c.move_to(330,306); c.text_path('SING!')
word(); c.set_source_rgb(*hx('#ff3d9a')); c.set_line_width(34); c.stroke(); word(); c.set_source_rgb(*hx('#ff8fc8')); c.set_line_width(16); c.stroke(); word(); fill(c,'#fff0f8')
c.save(); c.translate(200,230); c.rotate(.5); tube(lambda:(c.new_path(),c.arc(0,-62,52,0,7)),'#ffe04a'); tube(lambda:poly(c,[(-26,-8),(26,-8),(16,130),(-16,130)]),'#4fe08a'); c.restore()
save(s,'in_sing')
W,H=570,1080
s,c=new(W,H); rr(c,4,4,W-8,H-8,6); fill(c,'#5a3fc0',8); rr(c,60,70,450,760,30); fill(c,'#2a1f66',10); c.save(); rr(c,66,76,438,748,26); c.clip()      # the way out: a purple door, a star of glass
for i,col in enumerate(RB): c.new_path(); c.arc(285,900,560-i*44,pi,2*pi); stroke(c,col,44)
c.restore(); starp(c,285,390,150); fill(c,'#ffe04a',10); note(c,262,432,56,'#e8306a',0,two=True); rr(c,452,520,34,210,15); fill(c,'#ffd257',7); rr(c,90,880,390,120,20); fill(c,'#7a5fe0',8); text(c,'SEE YOU!',285,962,64,'#ffffff',12,maxw=340); save(s,'in_door_karaoke')

# ================================================================ the bathhouse
s,c=new(512,512); c.rectangle(0,0,512,512); fill(c,'#f2fafa'); rnd=random.Random(8)      # wall tiles, .8 m to the picture
for j in range(4):
    for i in range(4): c.rectangle(i*128+4,j*128+4,120,120); fill(c,rnd.choice(('#d3ecf0','#c4e4ec','#d9f0f2','#cbe8ee'))); c.rectangle(i*128+12,j*128+12,52,8); fill(c,'#ffffff')
save(s,'in_tile')
# the way in: indigo cloth in three strips, "yu" (hot water) in white; a small one for the keeper's desk
def cloth(n,W,H,k,t,size,top=.0):
    s,c=new(W,H); w=(W-8)/k
    for i in range(k):
        x=4+i*w; poly(c,[(x+1,6),(x+w-1,6),(x+w-(4 if i<k-1 else 1),H-8),(x+(4 if i else 1),H-8)]); fill(c,'#2f4a9a',7); c.rectangle(x+5,H-46,w-10,14); fill(c,'#6f8fd8')
        for q in (.36,.68): c.move_to(x+w*q,70); c.line_to(x+w*q+4,H-60); stroke(c,'#28408a',7)
    c.rectangle(4,6,W-8,34); fill(c,'#28408a',6); kana(c,t,W/2,H*.52+size*.40,size,'#ffffff')
    for i in range(1,k): x=4+i*w; c.move_to(x,46); c.line_to(x,H-6); stroke(c,'#16204c',6)
    save(s,n)
cloth('in_noren',760,560,3,'ゆ',400)
s,c=new(420,400); rr(c,6,6,408,388,18); fill(c,'#2f4a9a',10); rr(c,26,26,368,348,12); fill(c,None,6,'#ffffff'); kana(c,'ゆ',210,314,300,'#ffffff'); save(s,'in_yu')
# what it costs, on wood
s,c=new(860,620); rr(c,8,8,844,604,16); fill(c,'#8a5a3c',12); rr(c,34,34,792,552,8); fill(c,'#f6dfae',8)
for i in range(6): c.move_to(40,120+i*84); c.curve_to(300,110+i*84,560,134+i*84,820,118+i*84); stroke(c,'#ecd097',6)
text(c,'TSURU-NO-YU',430,118,72,'#2f4a9a',12,'#fff6e4',maxw=640)
for i,(a,b,col) in enumerate((('Bath','¥500','#e8493c'),('Towel, to borrow','¥50','#3a2a24'),('Soap','¥80','#3a2a24'),('Cold milk','¥150','#3a2a24'),('Massage chair','¥100','#3a2a24'))):
    y=204+i*76; text(c,a,80,y,50,col,al=0); text(c,b,780,y,56 if i else 66,col,al=1); c.set_font_size(50); wa=c.text_extents(a)[4]; wb=150 if i else 190
    x=100+wa
    while x<780-wb: circ(c,x,y-12,4); fill(c,'#a9804f'); x+=22
text(c,'Open 3 pm – midnight',430,576,34,'#6d452e'); save(s,'in_bath_prices')
# how to bathe, in four pictures
s,c=new(620,820); rr(c,7,7,606,806,20); fill(c,'#fdf6e4',12); rr(c,7,7,606,110,20); fill(c,'#3f8fb8',12); text(c,'BEFORE YOU SOAK',310,82,58,'#ffffff',12,maxw=540)
def b1(x,y): rr(c,x-70,y-40,140,90,16); fill(c,'#e0b878',8); [ (c.move_to(x-60,y-14+k*22),c.line_to(x+60,y-14+k*22),stroke(c,'#b98a4e',7)) for k in range(3)]; rr(c,x-50,y-66,64,34,10); fill(c,'#4f8ad6',7); rr(c,x+4,y-60,50,28,10); fill(c,'#fff6e4',7)
def b2(x,y): rr(c,x-52,y-6,104,66,14); fill(c,'#ffd23f',8); c.rectangle(x-26,y-78,14,52); fill(c,'#9fd8ee'); rr(c,x-46,y-90,54,18,8); fill(c,'#c9d3df',7); [ (circ(c,x+a,y+b,r),fill(c,'#ffffff',5,'#7fb4d8')) for a,b,r in ((40,-40,16),(62,-14,11),(24,-62,10),(56,-66,8))]
def b3(x,y): rr(c,x-74,y-70,148,110,10); fill(c,'#ffffff',8); [ (c.rectangle(x-68,y-52+k*36,136,12),fill(c,'#4f8ad6')) for k in range(3)]; c.move_to(x-60,y+66); c.line_to(x+60,y-84); c.move_to(x+60,y+66); c.line_to(x-60,y-84); stroke(c,'#e8493c',13)
def b4(x,y): rr(c,x-84,y-10,168,74,14); fill(c,'#c98f5e',8); rr(c,x-70,y-18,140,34,12); fill(c,'#7fd0ea',7); [ (c.move_to(x+a,y-34),c.curve_to(x+a-14,y-52,x+a+14,y-62,x+a,y-84),stroke(c,'#a9c8d8',9)) for a in (-40,0,40)]
for i,(f,t) in enumerate(((b1,'clothes here'),(b2,'wash first'),(b3,'no towels in'),(b4,'then rest'))):
    x,y=165+290*(i%2),255+330*(i//2); rr(c,x-132,y-120,264,306,20); fill(c,('#dff1f6','#fdeccb')[(i+i//2)%2],7); f(x,y+6); circ(c,x-104,y-94,28); fill(c,'#e8493c',6); text(c,str(i+1),x-104,y-81,36,'#ffffff'); text(c,t,x,y+150,42,INK,maxw=236)
save(s,'in_bathing')
s,c=new(560,760); rr(c,7,7,546,746,20); fill(c,'#7fc8e8',12); c.save(); rr(c,13,13,534,734,16); c.clip(); [ (c.move_to(280,430),c.arc(280,430,900,i*pi/9,i*pi/9+pi/18),c.close_path(),fill(c,'#9ad8f0')) for i in range(18)]; c.restore()      # cold milk after the bath
for x,q,col,cap,lab_ in ((150,.82,'#c98f5e','#e8493c','COFFEE'),(410,.82,'#f7a8bd','#a583dd','FRUIT'),(280,1.05,'#fffdf6','#4f8ad6','MILK')):
    c.save(); c.translate(x,600); c.scale(q,q); c.new_path(); c.move_to(-78,0); c.line_to(-78,-190); c.curve_to(-78,-250,-40,-250,-40,-300); c.line_to(-40,-322); c.line_to(40,-322); c.line_to(40,-300); c.curve_to(40,-250,78,-250,78,-190); c.line_to(78,0); c.close_path(); fill(c,col,10); rr(c,-50,-350,100,34,10); fill(c,cap,9); rr(c,-78,-160,156,84,4); fill(c,'#ffffff' if col!='#fffdf6' else '#dff1fb',7); text(c,lab_,0,-104,40,cap,maxw=136); c.rectangle(-58,-200,14,170); fill(c,'#ffffff',0,a=.6); c.restore()
text(c,'ICE COLD',280,126,96,'#ffffff',20,maxw=470); text(c,'one hand on the hip!',280,196,40,'#e8493c',9,'#ffffff',maxw=440); rr(c,150,636,260,86,28); fill(c,'#e8493c',9); text(c,'¥150',280,704,68,'#ffffff'); save(s,'in_milk')
s,c=new(W,H); rr(c,4,4,W-8,H-8,6); fill(c,'#8a5a3c',8); rr(c,40,60,490,640,6); fill(c,'#fff0cc',9)      # the way out: a sliding door of paper and lattice
for i in range(1,6): c.rectangle(40+i*82-5,60,10,640); fill(c,'#6b4129')
for i in range(1,5): c.rectangle(40,60+i*128-5,490,10); fill(c,'#6b4129')
circ(c,285,380,128); fill(c,'#2f4a9a',9); kana(c,'ゆ',285,456,200,'#ffffff'); rr(c,40,740,490,290,6); fill(c,'#a9744c',9); rr(c,80,780,410,210,6); fill(c,'#99653f',6); rr(c,470,560,30,120,10); fill(c,'#4a2f20',6); save(s,'in_door_sento')
