"""What hangs in Awa Coin Laundry, and the painted board behind the bar's neon tubes. python3 laundry_art.py OUT_DIR (drawn with the pens of shop_art.py)"""
import os,sys
here=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,here); exec(open(os.path.join(here,'shop_art.py')).read().split('W,H=570,1080')[0])
import neon
AQ,AQ2,AQ3,LEM,COR,WH='#5cc8d8','#2f9fb8','#d5f3f7','#ffd257','#ff8f70','#ffffff'
def bubble(c,x,y,r,col='#bfeaf5',a=.75):
    circ(c,x,y,r); fill(c,col,0,a=a); circ(c,x,y,r); fill(c,None,max(3,r*.12),'#ffffff'); c.new_path(); c.arc(x,y,r*.68,pi*1.05,pi*1.45); c.set_source_rgb(1,1,1); c.set_line_width(max(3,r*.16)); c.stroke()
def line(c,p,col,w): c.new_path(); c.move_to(*p[0]); [c.line_to(*q) for q in p[1:]]; c.set_source_rgb(*hx(col)); c.set_line_width(w); c.stroke()
def suds(c,y,x0,x1,r,seed,col=WH,l=0):
    rn=random.Random(seed); x=x0
    B=[]
    while x<x1: q=r*rn.uniform(.7,1.25); B.append((x,y+rn.uniform(-.2,.3)*r,q)); x+=q*1.15
    if l: [ (circ(c,*b),fill(c,None,l*2)) for b in B]
    [ (circ(c,*b),fill(c,col)) for b in B]
def machine(c,x,y,w,col,run=True):      # a washing machine, w wide
    h=w*1.25; rr(c,x-w/2,y-h/2,w,h,w*.10); fill(c,WH,7); c.save(); rr(c,x-w/2,y-h/2,w,h,w*.10); c.clip(); c.rectangle(x-w/2,y-h/2,w,h*.20); fill(c,col); c.restore(); rr(c,x-w/2,y-h/2,w,h,w*.10); fill(c,None,7); line(c,[(x-w/2,y-h*.30),(x+w/2,y-h*.30)],INK,6)
    circ(c,x-w*.32,y-h*.40,w*.06); fill(c,LEM,4); rr(c,x+w*.02,y-h*.45,w*.36,h*.10,6); fill(c,'#39415e'); circ(c,x,y+h*.10,w*.34); fill(c,'#cbd5e2',7); circ(c,x,y+h*.10,w*.25); fill(c,'#dff6ff' if run else '#39466a',6)
    if run: c.save(); circ(c,x,y+h*.10,w*.24); c.clip(); c.rectangle(x-w,y+h*.10,2*w,h); fill(c,AQ); c.restore(); [ (circ(c,x+dx*w,y+h*.10+dy*w,q*w),fill(c,WH,3,AQ2)) for dx,dy,q in ((-.12,.0,.07),(.0,-.03,.06),(.12,.02,.07),(.03,.12,.045))]
# ---------------------------------------------------------------- the name of the place
s,c=new(1720,430)
def cloud(g,col):
    for x,y,r in [(110+i*125,120+(i%2)*14,78+g) for i in range(13)]+[(110+i*125,310-(i%2)*14,78+g) for i in range(13)]+[(90,215,70+g),(1630,215,70+g)]: circ(c,x,y,r); fill(c,col)
    c.rectangle(90,100,1540,230); fill(c,col)
cloud(12,INK); cloud(0,'#4fb4dc'); cloud(-14,'#eafaff'); c.save(); c.rectangle(0,262,1720,200); c.clip(); cloud(-14,'#c5ecf7'); c.restore()
for x,y,r in ((1580,120,34),(1520,330,22),(1610,250,18),(330,60,16),(700,372,15),(1180,58,16)): bubble(c,x,y,r)
machine(c,190,215,200,'#3f8fd0')
text(c,'AWA COIN LAUNDRY',915,275,166,'#2f7fc8',46,INK,maxw=1160); text(c,'AWA COIN LAUNDRY',915,275,166,'#2f7fc8',26,WH,maxw=1160)
save(s,'in_awa_name')
# ---------------------------------------------------------------- the prices
s,c=new(1360,560); rr(c,8,8,1344,544,34); fill(c,'#2a6f8c',12); rr(c,30,30,1300,500,22); fill(c,'#fffaf0',7); c.save(); rr(c,30,30,1300,500,22); c.clip(); c.rectangle(30,30,1300,104); fill(c,AQ2); suds(c,136,30,1340,20,4,'#fffaf0'); c.restore(); rr(c,30,30,1300,500,22); fill(c,None,7)
text(c,'PRICES',680,108,82,WH,16)
def shirt(x,y,k,col): poly(c,[(x+a*k,y+b*k) for a,b in ((-16,-40),(16,-40),(48,-22),(36,6),(24,0),(24,44),(-24,44),(-24,0),(-36,6),(-48,-22))]); fill(c,col,6)
for i,(t,d,pr,col) in enumerate((('WASH','28 min','¥400',AQ),('DRY','15 min','¥200',COR),('GIANT','25 kg','¥900',LEM),('WE DO IT','wash · dry · fold','¥1200','#a9dcb8'))):
    x=195+i*323; rr(c,x-148,158,296,350,24); fill(c,'#ffffff',6); circ(c,x,258,82); fill(c,col,6)
    if i==0: machine(c,x,258,90,'#3f8fd0')
    elif i==1:
        for k in range(3): c.new_path(); c.move_to(x-36+k*36,300); c.curve_to(x-62+k*36,272,x-10+k*36,250,x-36+k*36,216); c.set_source_rgb(*hx(WH)); c.set_line_width(15); c.stroke()
    elif i==2: shirt(x-26,250,.72,WH); shirt(x+24,268,.72,COR)
    else: [ (rr(c,x-46,282-k*26,92,24,9),fill(c,(COR,WH,AQ,LEM)[k],5)) for k in range(4)]; line(c,[(x,198),(x,308)],'#e8493c',9)
    text(c,t,x,392,47,INK,maxw=262); text(c,d,x,428,29,'#6d7896',maxw=262); text(c,pr,x,490,62,'#e2504a')
save(s,'in_awa_prices')
# ---------------------------------------------------------------- how it is done
s,c=new(720,900); rr(c,6,6,708,888,28); fill(c,'#fff6e2',10); c.save(); rr(c,6,6,708,888,28); c.clip(); c.rectangle(0,0,720,140); fill(c,LEM); c.restore(); line(c,[(8,140),(712,140)],INK,8); rr(c,6,6,708,888,28); fill(c,None,10); text(c,'HOW TO WASH',360,102,78,INK,maxw=640)
for i,(t,col) in enumerate((('1  Load',AQ),('2  Soap','#c3b2f0'),('3  Start','#a9dcb8'),('4  Dry',COR))):
    x,y=190+(i%2)*340,325+(i//2)*362; rr(c,x-152,y-160,304,338,26); fill(c,col,7); circ(c,x,y-30,108); fill(c,'#fffdf6',6); text(c,t,x,y+142,60,WH,13)
    if i==0: machine(c,x+28,y-20,104,'#3f8fd0',False); shirt(x-62,y-52,.62,COR); line(c,[(x-34,y+20),(x-8,y+8)],INK,8)
    elif i==1: rr(c,x-46,y-98,92,128,10); fill(c,AQ2,7); rr(c,x-34,y-60,68,58,8); fill(c,WH,4); circ(c,x-6,y-32,17); fill(c,COR); circ(c,x+14,y-20,10); fill(c,LEM); [bubble(c,x+a,y+b,q,'#d5f3f7',1) for a,b,q in ((66,-72,14),(74,-30,20),(-72,10,18))]
    elif i==2: circ(c,x,y-30,72); fill(c,'#54b98a',7); poly(c,[(x-22,y-68),(x+42,y-30),(x-22,y+8)]); fill(c,WH,6)
    else:
        circ(c,x,y-30,46); fill(c,LEM,7); [line(c,[(x+64*math.cos(a),y-30+64*math.sin(a)),(x+86*math.cos(a),y-30+86*math.sin(a))],'#ffb02e',12) for a in [k*pi/4 for k in range(8)]]
save(s,'in_awa_steps')
# ---------------------------------------------------------------- numbers over the machines, one every .95 m (washers, seen from the right: 1 is the northernmost) and every 1.05 m (dryers)
def strip(n,word,nums,step,col,col2):
    m=len(nums); w=int(m*step*400); s,c=new(w,120); rr(c,5,5,w-10,110,24); fill(c,col,9); c.rectangle(20,92,w-40,9); fill(c,col2)
    for i,q in enumerate(nums):
        x=(i+.5)*step*400; circ(c,x,58,42); fill(c,'#fffdf6',7); text(c,str(q),x,80,62,INK)
        if i<m-1: text(c,word,x+step*200,74,42,WH,9,maxw=step*400-130)
    save(s,n)
strip('in_awa_washers','WASH',[6,5,4,3,2,1],.95,AQ2,LEM); strip('in_awa_dryers','DRY',[1,2,3,4],1.05,COR,LEM)
# ---------------------------------------------------------------- the lost socks
s,c=new(640,150); rr(c,6,6,628,138,30); fill(c,'#fff6e2',9); text(c,'LOST SOCKS',320,98,84,COR,14); save(s,'in_awa_socks')
# ---------------------------------------------------------------- washing on a roof, in the wind
W,H=1560,600; s,c=new(W,H); rr(c,6,6,W-12,H-12,20); fill(c,'#8ed6f2',10); c.save(); rr(c,8,8,W-16,H-16,18); c.clip()
c.rectangle(0,0,W,150); fill(c,'#5fbbe8'); [ (c.save(),c.translate(x,y),c.scale(k,k),[ (circ(c,a,b,r),fill(c,WH)) for a,b,r in ((-90,0,44),(-40,-34,56),(30,-22,62),(92,4,44))],c.rectangle(-92,-4,186,50),fill(c,WH),c.restore()) for x,y,k in ((250,150,1.1),(820,95,.8),(1330,190,1.2))]
rn=random.Random(8)
for row,(y0,cs,win) in enumerate(((400,('#a8c8e4','#b9bfe6','#9fd0d8'),'#d9eef8'),(462,('#f0a08a','#ffd08a','#8fcfc0','#d9a3cc'),'#fff6dc'))):
    x=-20
    while x<W:
        w=rn.randint(90,170); y=y0-rn.randint(0,80); c.rectangle(x,y,w,H); fill(c,rn.choice(cs),0 if row==0 else 5)
        [ (c.rectangle(x+16+i*34,y+20+j*42,18,24),fill(c,win)) for i in range((w-20)//34) for j in range(5)]; x+=w
poly(c,[(0,560),(W,540),(W,H),(0,H)]); fill(c,'#c98f6e',7)
Y=lambda x:150+70*math.sin(pi*(x-60)/(W-120)); line(c,[(60,600),(60,130)],INK,20); line(c,[(60,600),(60,130)],'#a9744c',9); line(c,[(W-60,600),(W-60,130)],INK,20); line(c,[(W-60,600),(W-60,130)],'#a9744c',9); line(c,[(60+k*(W-120)/40,Y(60+k*(W-120)/40)) for k in range(41)],INK,6)
def flap(x,w,h,col,deco=None,sway=34):
    y=Y(x); a,b=(x,Y(x)),(x+w,Y(x+w)); c.new_path(); c.move_to(*a); c.line_to(*b); c.curve_to(b[0]+sway*.2,b[1]+h*.4,b[0]+sway*1.4,b[1]+h*.6,b[0]+sway,b[1]+h); c.curve_to(x+w*.66+sway,y+h+26,x+w*.33+sway,y+h-26,x+sway,y+h); c.curve_to(x+sway*1.4,y+h*.6,x+sway*.2,y+h*.4,*a); c.close_path(); fill(c,col,8)
    if deco: deco(x,y)
    [ (rr(c,q-7,Y(q)-16,14,36,5),fill(c,LEM,4)) for q in (x+14,x+w-14)]
def tee(x,col,col2):
    y=Y(x+80); c.new_path(); q=[(x+10,y),(x+58,y+6),(x+102,y+6),(x+150,y),(x+200,y+62),(x+160,y+92),(x+146,y+74),(x+162,y+215),(x+44,y+222),(x+20,y+76),(x-8,y+88),(x-26,y+50)]; poly(c,q); fill(c,col,8); c.new_path(); c.move_to(x+58,y+6); c.curve_to(x+66,y+34,x+96,y+34,x+102,y+6); c.set_source_rgb(*hx(INK)); c.set_line_width(7); c.stroke(); c.rectangle(x+30,y+112,118,24); fill(c,col2); [ (rr(c,a-7,Y(a)-16,14,36,5),fill(c,LEM,4)) for a in (x+22,x+138)]
flap(130,210,230,WH,lambda x,y:[ (c.rectangle(x+14+k*4,y+40+k*46,204,16),fill(c,AQ)) for k in range(4)]); tee(400,COR,'#fff6e2'); flap(640,120,170,LEM,None,26)
def duckp(x,y): circ(c,x+170,y+140,46); fill(c,LEM,7); circ(c,x+130,y+96,30); fill(c,LEM,7); poly(c,[(x+104,y+92),(x+78,y+102),(x+106,y+110)]); fill(c,'#ff8a3d',5); circ(c,x+122,y+90,5); fill(c,INK)
flap(800,280,240,'#d5f3f7',duckp); tee(1140,'#8f7fe0',LEM)
for k,(x,col) in enumerate(((1370,WH),(1430,COR))): y=Y(x); poly(c,[(x-14,y),(x+20,y),(x+26,y+70),(x+58,y+92),(x+48,y+116),(x+4,y+106),(x-8,y+70)]); fill(c,col,7); rr(c,x-4,y-14,13,32,5); fill(c,LEM,4)
[bubble(c,x,y,r,'#d5f3f7',.55) for x,y,r in ((330,470,30),(380,430,16),(1100,420,26),(745,470,20),(1290,480,34),(590,90,20),(1010,60,15),(120,520,22))]
c.restore(); rr(c,6,6,W-12,H-12,20); fill(c,None,12); save(s,'in_awa_roof')
# ---------------------------------------------------------------- the board behind the neon: the blue hour over the city, and the tubes' light on it in three steps
import numpy as np
W,H,K=1300,740,520.; s,c=new(W,H); rr(c,8,8,W-16,H-16,70); fill(c,'#111736',12,'#05060f'); c.save(); rr(c,14,14,W-28,H-28,64); c.clip()
for i,q in enumerate(('#0f1538','#141c4a','#1b265e','#263272','#363d86','#4b4796')): c.rectangle(0,i*H*.135,W,H); fill(c,q)
rn=random.Random(5); [ (circ(c,rn.randint(30,W-30),rn.randint(30,int(H*.5)),rn.choice((2,3,4))),fill(c,'#aebcf0')) for _ in range(60)]
for col,y0,v in (('#1d2358',H*.80,90),('#0d1130',H*.90,80)):
    x=0
    while x<W:
        w=rn.randint(46,110); y=y0-rn.randint(0,v); c.rectangle(x,y,w,H); fill(c,col); rn.random()<.3 and (line(c,[(x+w/2,y),(x+w/2,y-34)],col,6),0)
        [ (c.rectangle(x+10+i*20,y+14+j*26,9,13),fill(c,rn.choice(('#ffd98a','#7fa0ff','#ffd98a')))) for i in range((w-12)//20) for j in range(7) if rn.random()<.35]; x+=w
c.restore(); s.flush(); px=np.frombuffer(s.get_data(),np.uint8).reshape(H,s.get_stride()//4,4)[:,:W].astype(float)/255; bg=px[...,[2,1,0]].copy(); al=px[...,3:4]
from scipy.ndimage import distance_transform_edt as edt
D={}
for col,r,pts in neon.tubes():      # the light of the tubes of one colour: a wide faint ring, a near bright one
    m,cc=new(W,H); cc.new_path(); [ (cc.move_to if i==0 else cc.line_to)(W/2+a*K,H/2-b*K) for i,(a,b) in enumerate(pts)]; cc.set_source_rgb(1,1,1); cc.set_line_width(r*2*K); cc.stroke(); m.flush(); a=np.frombuffer(m.get_data(),np.uint8).reshape(H,m.get_stride()//4,4)[:,:W,3]/255.
    if col==neon.BLUE and r<.011: continue
    D[col]=np.minimum(D.get(col,9.),edt(a<.5)/K)
for col,d in D.items():
    hue=np.array(hx({'#dcf1ff':'#3f78ff'}.get(col,col)))
    for reach,k in ((.070,.16),(.038,.24)): t=np.clip((reach-d)*K/2+.5,0,1)[...,None]*k; bg=1-(1-bg)*(1-t*hue)
from PIL import Image
Image.fromarray((np.concatenate([np.clip(bg/np.maximum(al,1e-3),0,1),al],2)*255).astype(np.uint8)).save(os.path.join(OUT,'in_blue_hour.png'))
