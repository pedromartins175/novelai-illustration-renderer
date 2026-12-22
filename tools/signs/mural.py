"""The painting over the big bath (godot/signs/in_fuji.png, 9 x 2.5 m): python3 mural.py OUT.png"""
import cairocffi as cairo, math, random, sys
W,H=2304,640; s=cairo.ImageSurface(cairo.FORMAT_ARGB32,W,H); c=cairo.Context(s); c.set_line_join(cairo.LINE_JOIN_ROUND); c.set_line_cap(cairo.LINE_CAP_ROUND)
hx=lambda h:tuple(int(h[i:i+2],16)/255 for i in (1,3,5)); INK='#2b2f52'; rnd=random.Random(6)
def fill(col,line=0,lc=INK):
    c.set_source_rgb(*hx(col)); (c.fill_preserve() if line else c.fill())
    if line: c.set_source_rgb(*hx(lc)); c.set_line_width(line); c.stroke()
def path(p,close=True):      # smooth through the points
    n=len(p); q=lambda i:p[i%n] if close else p[max(0,min(n-1,i))]; c.move_to(*p[0])
    for i in range(n if close else n-1):
        a,b,d,e=q(i-1),q(i),q(i+1),q(i+2); c.curve_to(b[0]+(d[0]-a[0])/6,b[1]+(d[1]-a[1])/6,d[0]-(e[0]-b[0])/6,d[1]-(e[1]-b[1])/6,*d)
    if close: c.close_path()
def poly(p): c.move_to(*p[0]); [c.line_to(*q) for q in p[1:]]; c.close_path()
for i,(y,col) in enumerate(((0,'#4aa8e8'),(110,'#66baf0'),(215,'#8accf4'),(310,'#b4e0f7'),(385,'#dcf1f8'))):      # the sky in bands with a waving edge
    c.move_to(0,H); c.line_to(0,y); [c.line_to(x,y+(10*math.sin(x/170+i*2) if i else 0)) for x in range(0,W+1,16)]; c.line_to(W,H); fill(col)
c.arc(1830,120,62,0,7); fill('#ff7a5c',6); c.arc(1830,120,46,0,7); fill('#ff927a')
HZ=452
# far hills, the mountain with its snow
path([(-40,HZ+30),(120,392),(300,420),(470,376),(640,424),(820,HZ+30)]); fill('#86b6dc'); path([(1500,HZ+30),(1700,398),(1900,424),(2090,372),(2350,410),(2360,HZ+30)]); fill('#86b6dc')
L=[(560,HZ+6),(760,398),(930,300),(1040,190),(1108,92)]; R=[(1204,92),(1272,190),(1384,300),(1556,398),(1760,HZ+6)]
c.move_to(*L[0]); [c.line_to(*p) for p in ()]; path(L,False); c.line_to(1130,84); c.line_to(1156,94); c.line_to(1182,82); c.line_to(1204,92); 
for a,b,d,e in zip([R[0]]+R,R,R[1:],R[2:]+[R[-1]]): c.curve_to(b[0]+(d[0]-a[0])/6,b[1]+(d[1]-a[1])/6,d[0]-(e[0]-b[0])/6,d[1]-(e[1]-b[1])/6,*d)
c.close_path(); mt=c.copy_path(); fill('#4f7fc4',8)
c.save(); c.append_path(mt); c.clip(); poly([(1160,60),(1210,250),(1190,330),(1290,470),(1800,470),(1800,60)]); fill('#3f69ae')
sn=[(1000,60),(1000,262),(1030,232),(1052,286),(1082,240),(1110,312),(1138,250),(1164,330),(1190,254),(1216,300),(1240,238),(1268,280),(1300,226),(1330,262),(1330,60)]; poly(sn); fill('#ffffff',6)
poly([(1160,60),(1190,254),(1216,300),(1240,238),(1268,280),(1300,226),(1340,262),(1340,60)]); fill('#d5e6f8')
for a in ((960,330,930,372),(1010,350,990,410),(1330,320,1366,372),(1290,350,1310,402),(1420,368,1452,402),(880,390,850,420)): c.move_to(*a[:2]); c.line_to(*a[2:]); c.set_source_rgb(*hx('#35599a')); c.set_line_width(7); c.stroke()
c.restore()
def cloud(x,y,k):
    q=[(-150,0,34),(-92,-22,46),(-20,-40,58),(60,-24,48),(126,-4,36)]
    c.new_path()
    for dx,dy,r in q: c.new_sub_path(); c.arc(x+dx*k,y+dy*k,r*k+4,0,7)
    c.rectangle(x-150*k,y-4*k,276*k,38*k+4); fill(INK)
    c.new_path()
    for dx,dy,r in q: c.new_sub_path(); c.arc(x+dx*k,y+dy*k,r*k-3,0,7)
    c.rectangle(x-150*k,y-6*k,276*k,37*k); fill('#ffffff'); c.rectangle(x-140*k,y+16*k,256*k,12*k); fill('#d9ecf8')
cloud(300,150,.95); cloud(760,250,.70); cloud(1560,235,.72); cloud(2110,210,.9)
# the lake
c.rectangle(0,HZ,W,H-HZ); fill('#2f9cc0',6); c.rectangle(0,HZ+70,W,H-HZ-70); fill('#2688b0')
poly([(860,HZ+4),(1460,HZ+4),(1230,HZ+104),(1100,HZ+104)]); fill('#5a93cc')
for i in range(46):
    x,y=rnd.randint(0,W),HZ+16+int(rnd.random()**1.2*(H-HZ-30)); l=20+(y-HZ)*.7; c.move_to(x,y); c.curve_to(x+l*.3,y-5,x+l*.6,y+5,x+l,y); c.set_source_rgb(*hx('#a6e4ee' if i%3 else '#ffffff')); c.set_line_width(5); c.stroke()
# a boat with a sail
c.move_to(1610,520); c.curve_to(1640,552,1740,552,1772,516); c.close_path(); fill('#9a5f3e',6); poly([(1688,508),(1688,392),(1764,500)]); fill('#fff3dc',6); poly([(1680,508),(1680,410),(1628,500)]); fill('#f26a55',6)
# pines on a point at the left, a cherry branch at the right
path([(-40,H+30),(-40,500),(120,486),(300,506),(470,548),(560,H+30)]); fill('#5fae6a',7); path([(-40,H+30),(-40,560),(180,560),(360,590),(430,H+30)]); fill('#4a9660')
def pine(x,y,k,lean):
    path([(x-13*k,y),(x-9*k+lean*.4,y-90*k),(x-6*k+lean,y-190*k),(x+7*k+lean,y-190*k),(x+11*k+lean*.4,y-90*k),(x+17*k,y)]); fill('#8a5640',6)
    for j,(dx,dy,w) in enumerate(((-44,-78,62),(52,-112,66),(-40,-150,62),(30,-192,70),(-4,-232,52))):
        X_,Y_=x+dx*k+lean*(-dy/190),y+dy*k; c.new_path(); path([(X_-w*k,Y_+12*k),(X_-w*.62*k,Y_-14*k),(X_-w*.1*k,Y_-28*k),(X_+w*.55*k,Y_-16*k),(X_+w*k,Y_+12*k),(X_,Y_+20*k)]); fill('#2f7d5a',6); path([(X_-w*.55*k,Y_-6*k),(X_-w*.05*k,Y_-20*k),(X_+w*.5*k,Y_-8*k),(X_,Y_-2*k)]); fill('#56a86c')
pine(90,540,1.15,26); pine(400,556,.92,-20); pine(250,530,1.35,34)
c.new_path(); c.move_to(W+10,40); c.curve_to(2200,60,2130,20,1990,66); c.set_source_rgb(*hx(INK)); c.set_line_width(26); c.stroke(); c.move_to(W+10,40); c.curve_to(2200,60,2130,20,1990,66); c.set_source_rgb(*hx('#8a5640')); c.set_line_width(14); c.stroke()
for i in range(34):
    t=rnd.random(); x=1970+t*340+rnd.uniform(-20,20); y=52+rnd.uniform(-44,60)-10*t; r=rnd.uniform(15,24)
    for k in range(5): a=k*1.2566+i; c.new_sub_path(); c.arc(x+r*.62*math.cos(a),y+r*.62*math.sin(a),r*.56,0,7)
    fill(('#ffc2d6','#ffd9e6','#f79dbd')[i%3],3,'#a24a72'); c.arc(x,y,r*.22,0,7); fill('#e2587f')
for i in range(14): c.save(); c.translate(1500+rnd.random()*780,130+rnd.random()*300); c.rotate(rnd.random()*6); c.scale(11,6); c.arc(0,0,1,0,7); c.restore(); fill('#ffc2d6')
# it is painted on tiles
c.set_line_width(2); c.set_source_rgba(.17,.25,.45,.20)
for i in range(1,36): c.move_to(i*64,0); c.line_to(i*64,H)
for j in range(1,10): c.move_to(0,j*64); c.line_to(W,j*64)
c.stroke(); c.rectangle(9,9,W-18,H-18); c.set_source_rgb(*hx(INK)); c.set_line_width(18); c.stroke(); c.rectangle(20,20,W-40,H-40); c.set_source_rgb(*hx('#f4fbfd')); c.set_line_width(8); c.stroke()
s.write_to_png(sys.argv[1])
