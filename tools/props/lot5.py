"""lot 5: the shrine (hall, gate, lanterns, rabbits, tablets, fortunes), the oden stall, the bath of the bathhouse"""
import sys; sys.path.insert(0,'.')
exec(open('lot4.py').read().split('# ================================================================ the playground')[0])
def egg(p,c0,r3,col,n=12,m=8,tilt=0,fine=True):
    """an egg shape: middle, its three radii, tipped forward (about x) by tilt"""
    c0=V(c0); ct,st=cos(tilt),sin(tilt); R=[]
    for i in range(m+1):
        a=pi*(.02+.96*i/m); z=-cos(a)*r3[2]; q=sin(a); ring=[]
        for k in range(n):
            t=2*pi*k/n; x,y=q*r3[0]*cos(t),q*r3[1]*sin(t); ring.append(c0+V((x,y*ct-z*st,y*st+z*ct)))
        R.append(ring)
    p.loft(R,col,fine=fine)
VER,VED,INKB,CR,GOLD,TI,TI2,WOD,WOM='#e2543f','#b93a34','#39415e','#fff3dc','#ffc93c','#3a6f9a','#5b9cc4','#8a5a40','#b9835a'
def tiled(p,sl,hw,up,T,T2,W,step=.2,thick=.09,r=.04):
    """a roof of curved slopes along x. sl: (y, z) from the front eave over the ridge to the back one; hw: half its width; up(x): how the ends rise"""
    xs=[-hw+2*hw*i/16 for i in range(17)]
    p.loft([[(x,y,z+up(x)) for y,z in sl]+[(x,y,z-thick+up(x)) for y,z in sl[::-1]] for x in xs],T,fine=True)
    k=max(range(len(sl)),key=lambda i:sl[i][1]); n=int(round(2*(hw-.07)/step))
    for i in range(n+1):
        x=-(hw-.07)+2*(hw-.07)*i/n
        for side in (sl[:k+1],sl[k:][::-1]):
            q=[V((x,y,z+up(x)+.012)) for y,z in side]
            for a,b in zip(q,q[1:]): p.rod(a,b,r,T2,5)
            d=(q[0]-q[1]).normalized(); p.rod(q[0]-d*.01,q[0]+d*.045,r*1.35,T,8)
    for s in (-1,1):      # boards along the gable ends
        q=[V((s*(hw-.03),y,z-thick-.05+up(hw))) for y,z in sl]
        for a,b in zip(q,q[1:]): p.bar(a,b,.06,.16,W,out=(0,0,1))
def paper(p,x,y,z,c,s=1.):
    q=[(0,0),(.07,-.02),(.07,-.11),(-.01,-.09),(.05,-.12),(.05,-.21),(-.03,-.19),(.03,-.22),(.03,-.32),(-.05,-.29),(-.05,-.17),(-.02,-.18),(-.02,-.08),(0,-.08)]; plate(p,[(x+(a-.01)*s,z+b*s) for a,b in q],y,.010,c,True)

# ================================================================ the hall. 0 = its middle on the terrace; it looks to -y. Floor at .60; everything that hangs, hangs in front of the porch and under its eave
p=A('ShrineHall',.014); V1=p.c(VER); V2=p.c(VED); K=p.c(INKB); C=p.c(CR); G=p.c(GOLD); T=p.c(TI); T2=p.c(TI2); S=p.c('#aeb6c4'); S2=p.c('#8f98ab'); W1=p.c(WOM); W2=p.c(WOD); L=p.c('#ffdf9a',True); WH_=p.c('#ffffff'); RO=p.c('#ecd59a'); RL=p.c('#f04f3f',True)
p.b(0,-.10,.07,5.5,3.7,.14,S2); p.b(0,-.10,.17,5.3,3.5,.06,S)
for x in (-2.4,-1.2,0,1.2,2.4):
    for y in (-1.75,1.5): p.b(x,y,.33,.18,.18,.28,W2)
p.b(0,-.10,.50,5.1,3.45,.10,W2)
for i in range(17): p.b(-2.4+i*.30,-.10,.575,.285,3.5,.05,W1)                                       # floor boards: top at .60
# the room
HX,Y0,Y1,TOP=1.80,-.95,1.30,3.10
p.b(0,(Y0+Y1)/2,(.60+TOP)/2,2*HX-.10,Y1-Y0-.10,TOP-.60,C)
for x in (-HX,-.66,.66,HX):
    p.pot([(.105,.60),(.105,TOP)],12,V1,x,Y0,True); p.pot([(.115,.60),(.115,.72)],12,K,x,Y0,True)
for x in (-HX,HX):
    p.pot([(.105,.60),(.105,TOP)],12,V1,x,Y1,True); p.pot([(.105,.60),(.105,TOP)],12,V1,x,(Y0+Y1)/2,True)
for z,h,c in ((.68,.10,V2),(2.34,.12,V1),(TOP-.07,.14,V1)):
    p.b(0,Y0-.005,z,2*HX,.13,h,c); p.b(0,Y1+.005,z,2*HX,.13,h,c)
    for s in (-1,1): p.b(s*HX,(Y0+Y1)/2,z,.13,Y1-Y0,h,c)
# lattice: doors in the middle, a window on each side, paper lit from inside
def lattice(x0,x1,z0,z1,nx,nz,frame):
    p.fr((x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0,L,Y0+.045,.012)
    for i in range(1,nx): p.fr(x0+(x1-x0)*i/nx,(z0+z1)/2,.024,z1-z0,W2,Y0+.030,.022)
    for j in range(1,nz): p.fr((x0+x1)/2,z0+(z1-z0)*j/nz,x1-x0,.024,W2,Y0+.032,.022)
    for x in (x0,x1): p.fr(x,(z0+z1)/2,.06,z1-z0+.06,frame,Y0+.030,.04)
    for z in (z0,z1): p.fr((x0+x1)/2,z,x1-x0+.06,.06,frame,Y0+.030,.04)
for s in (-1,1):
    a,b=sorted((s*.03,s*.52)); lattice(a,b,1.20,2.22,4,7,W2); p.fr((a+b)/2,.96,b-a,.40,W1,Y0+.030,.035); p.fr((a+b)/2,.96,b-a-.14,.26,W2,Y0-.004,.012)
    p.disc(s*.09,1.12,.028,.045,Y0-.03,Y0-.012,G,10)
    a,b=sorted((s*.84,s*1.62)); lattice(a,b,1.30,2.20,6,5,W2); p.fr((a+b)/2,.98,b-a+.06,.42,V2,Y0+.030,.03)
# the railing round the veranda, open at the steps
def rail(a,b):
    a,b=V(a),V(b); n=max(1,int(round((b-a).length/.42)))
    for z,r in ((.80,.022),(.96,.022),(1.13,.034)): p.rod(a+V((0,0,z)),b+V((0,0,z)),r,V1,7)
    for i in range(1,n): q=a+(b-a)*i/n; p.rod(q+V((0,0,.60)),q+V((0,0,1.12)),.022,V1,6)
X,YF,YB=2.42,-1.79,1.50
for a,b in (((-X,YF,0),(-1.12,YF,0)),((1.12,YF,0),(X,YF,0)),((-X,YF,0),(-X,YB,0)),((X,YF,0),(X,YB,0))): rail(a,b)
for x,y in ((-X,YF),(-1.12,YF),(1.12,YF),(X,YF),(-X,YB),(X,YB)): p.pot([(.052,.60),(.052,1.19)],10,V1,x,y,True); p.pot([(.050,1.19),(.062,1.22),(.040,1.25),(.066,1.31),(.052,1.37),(.004,1.45)],10,G,x,y,True)
# the steps, up between two cheeks
for i in range(4): p.b(0,-1.98-.27*(3-i)+.0,.075+.15*i-.0,2.10,.27,.15+.0,W1 if i%2 else W1)
for i in range(1,4): p.b(0,-1.98-.27*(3-i)+.0,.075*i,2.04,.25,.15*i,W2)
for s in (-1,1): p.loft([[(s*1.12-.05,-1.85,.0),(s*1.12-.05,-3.0,.0),(s*1.12-.05,-3.0,.22),(s*1.12-.05,-1.85,.72)],[(s*1.12+.05,-1.85,.0),(s*1.12+.05,-3.0,.0),(s*1.12+.05,-3.0,.22),(s*1.12+.05,-1.85,.72)]],V2)
# the porch: two posts on the veranda, a beam, brackets
PY=-1.62; PZ=3.02
for s in (-1,1):
    x=s*1.55; p.b(x,PY,(.60+PZ)/2,.17,.17,PZ-.60,V1); p.b(x,PY,.68,.21,.21,.16,K); p.b(x,PY,2.95,.24,.24,.06,G)
    p.b(x,PY,3.06,.46,.18,.09,V2); p.b(x,PY,3.15,.70,.16,.08,V1)
    p.bar((x,PY,2.80),(x,Y0,2.86),.10,.15,V1,out=(0,0,1))
    for t in (-1,1):
        q=[(x+t*.085,2.62),(x+t*.42,2.76),(x+t*.42,2.84),(x+t*.085,2.84)]; plate(p,q,PY,.10,V2)
p.b(0,PY,2.92,3.74,.13,.16,V1); p.b(0,PY,3.235,3.90,.15,.09,V1)
for s in (-1,1): p.b(s*1.88,PY,2.92,.04,.15,.18,G,True)
# rafters' ends and roof. The slope comes down over the porch: under it the beam (top 3.28) stays free
sl=[(-2.35,3.43),(-1.95,3.56),(-1.45,3.80),(-.95,4.14),(-.45,4.60),(0,5.12),(.45,4.60),(.95,4.14),(1.45,3.80),(1.85,3.60)]; up=lambda x:.20*abs(x/2.95)**3
tiled(p,sl,2.95,up,T,T2,V1,step=.196)
for i in range(15): x=-2.52+i*.36; p.bar((x,-2.22,3.335+up(x)),(x,-1.75,3.49+up(x)),.055,.065,V2,out=(0,0,1)); p.b(x,-2.235,3.332+up(x),.062,.012,.072,G,True)
# what closes the room up to the roof: a gable wall just under the tiles
cut=[(y,z-.17) for y,z in sl if -.96<=y<=1.46]; cut=[(Y0,TOP-.02)]+[(max(Y0,min(Y1,y)),z) for y,z in cut]+[(Y1,TOP-.02)]
for s in (-1,1): p.loft([[(s*HX-.05,y,z) for y,z in cut],[(s*HX+.05,y,z) for y,z in cut]],C,fine=True); p.b(s*(HX+.055),.17,3.62,.03,.12,.98,V1,True); p.b(s*(HX+.055),.17,3.55,.035,1.75,.12,V1,True)
p.loft([[(x,Y0+.03,TOP-.02),(x,Y0-.03,TOP-.02),(x,Y0-.03,3.92),(x,Y0+.03,3.94)] for x in (-HX,HX)],C,fine=True)
# the ridge, its logs and crossed ends
rg=[(-3.02,.24),(-2.6,.13),(-1.5,.03),(0,0),(1.5,.03),(2.6,.13),(3.02,.24)]
p.loft([[(x,-.13,5.04+u),(x,.13,5.04+u),(x,.10,5.30+u),(x,-.10,5.30+u)] for x,u in rg],T); p.loft([[(x,-.15,5.30+u),(x,.15,5.30+u),(x,.13,5.36+u),(x,-.13,5.36+u)] for x,u in rg],K)
for x in (-1.6,-.8,0,.8,1.6): p.rod((x,-.34,5.45),(x,.34,5.45),.085,W1,10); [p.rod((x,s*.34,5.45),(x,s*.36,5.45),.092,G,10) for s in (-1,1)]
for s in (-1,1):
    for t in (-1,1): p.bar((s*(2.52+.05*t),t*.42,5.02),(s*(2.52+.05*t),-t*.50,6.02),.09,.07,V1,out=(1,0,0)); p.bar((s*(2.52+.05*t),-t*.455,5.93),(s*(2.52+.05*t),-t*.51,6.045),.10,.08,G,out=(1,0,0))
p.disc(0,3.30,0,.16,-1.76,-1.70,G,18) ; p.disc(0,3.30,.10,.125,-1.775,-1.755,V2,18)
# in front of the beam: the rope with its paper, the bell, two lanterns. y -1.86: clear of the beam, behind the eave
RY=-1.86; ro=[(-1.42+2.84*i/14,) for i in range(15)]; f=lambda x:2.80-.20*(1-(x/1.42)**2); q=[V((x,RY,f(x))) for (x,) in ro]
for i,(a,b) in enumerate(zip(q,q[1:])): p.rod(a,b,.050+.035*(1-abs((i+.5)/7-1))**.7,RO,9)
for s in (-1,1): p.rod((s*1.42,RY,2.80),(s*1.42,PY-.06,2.86),.035,RO,7)
for x in (-1.0,-.55,.55,1.0): paper(p,x,RY-.005,f(x)-.05,WH_,1.25)
p.pot([(.05,2.62),(.12,2.58),(.155,2.48),(.14,2.38),(.06,2.33)],14,G,0,RY-.04,True) ; p.pot([(.158,2.465),(.158,2.49)],14,W2,0,RY-.04,True)
for i in range(9): p.rod((0,RY-.04,2.34-i*.15),(0,RY-.04,2.34-(i+1)*.15),.038,V1 if i%2 else WH_,8)
p.pot([(.055,.98),(.075,.86),(.06,.84)],9,RO,0,RY-.04,True)
for s in (-1,1):
    x=s*2.12; y=-2.02; h=2.62      # the lanterns under the ends of the eave, outside the porch posts
    p.rod((x,y,h+.24),(x,y,3.40),.010,K,5); p.pot([(.10,h+.19),(.10,h+.24)],12,K,x,y,True); p.pot([(.10,h-.24),(.10,h-.19)],12,K,x,y,True); p.rod((x,y,h-.24),(x,y,h-.40),.018,V1,6)
    for i in range(8):
        r=lambda t:.10+.085*sin(pi*t)**.6; p.pot([(r(i/8),h-.19+.38*i/8),(r((i+1)/8),h-.19+.38*(i+1)/8)],14,RL if i in (0,1,6,7) else L,x,y,True)
p.finish()

p=A('OfferingBox',.014); W1=p.c(WOM); W2=p.c(WOD); K=p.c(INKB); G=p.c(GOLD); H=p.c('#2a2030',line=False)
for x in (-.5,.5): p.b(x,0,.05,.14,.52,.10,W2)
p.b(0,0,.34,1.16,.50,.48,W1); p.b(0,0,.585,1.02,.38,.012,H,True)
for y in (-1,1): p.b(0,y*.235,.60,1.26,.09,.08,W2)
for x in (-1,1): p.b(x*.585,0,.60,.09,.56,.08,W2); p.b(x*.555,-.25,.34,.05,.02,.48,K,True)
for i in range(9): p.b(-.44+i*.11,0,.605,.045,.40,.04,W1,True)
p.disc(0,.34,0,.115,-.262,-.25,G,16); p.disc(0,.34,.065,.085,-.27,-.26,W2,16); p.finish()

p=A('Torii',.0); V1=p.c(VER); V2=p.c(VED); K=p.c(INKB); G=p.c(GOLD); RO=p.c('#ecd59a'); WH_=p.c('#ffffff'); S2=p.c('#8f98ab')      # posts 3.8 apart, 4.9 high
for s in (-1,1):
    f=lambda z:s*(1.9-.035*z); p.pot([(.36,0),(.34,.14),(.27,.18)],12,S2,s*1.9,0); p.rod((f(.12),0,.12),(f(4.32),0,4.32),.205,V1,14,.165); p.rod((f(.16),0,.16),(f(.62),0,.62),.222,K,14,.216); p.rod((f(4.22),0,4.22),(f(4.32),0,4.32),.21,K,14)
    p.b(s*1.62,0,3.42,.10,.25,.10,K,True); p.b(s*1.98,0,3.42,.10,.25,.10,K,True)
p.b(0,0,3.42,4.65,.17,.24,V1); 
for s in (-1,1): p.b(s*2.33,0,3.42,.03,.19,.26,G)
bm=[(-3.0,.34),(-2.4,.16),(-1.4,.04),(0,0),(1.4,.04),(2.4,.16),(3.0,.34)]
p.loft([[(x*.96,-.15,4.32+u),(x*.96,.15,4.32+u),(x*.98,.17,4.56+u),(x*.98,-.17,4.56+u)] for x,u in bm],V1); p.loft([[(x*.99,-.21,4.565+u),(x*.99,.21,4.565+u),(x*1.02,.25,4.74+u),(x*1.02,0,4.80+u),(x*1.02,-.25,4.74+u)] for x,u in bm],K)
p.b(0,0,3.92,.40,.10,.62,K); p.b(0,0,3.92,.32,.13,.54,G); p.b(0,0,3.92,.26,.145,.47,V2)
m=[(.10*cos(a),.10*sin(a)) for a in [math.radians(t) for t in range(40,321,20)]]+[(.02+.075*cos(a),.075*sin(a)) for a in [math.radians(t) for t in range(300,59,-20)]]
for s in (-1,1): plate(p,[(a*.95,3.93+b*.95) for a,b in m],s*.076,.012,WH_,True)                                                            # the shrine's moon
g=lambda x:3.26-.24*(1-(x/1.72)**2)
q=[V((-1.72+3.44*i/16,-.20,g(-1.72+3.44*i/16))) for i in range(17)]
for i,(a,b) in enumerate(zip(q,q[1:])): p.rod(a,b,.045+.05*(1-abs((i+.5)/8-1))**.7,RO,9)
for x in (-1.15,-.4,.4,1.15): paper(p,x,-.205,g(x)-.07,WH_,1.5)
p.finish()

p=A('StoneLantern',.012); S=p.c('#aeb6c4'); S2=p.c('#8f98ab'); M=p.c('#7fa06a',line=False); L=p.c('#ffd98a',True)
p.pot([(.36,0),(.36,.10),(.26,.17)],6,S2); p.pot([(.24,.16),(.20,.24),(.125,.30),(.115,.92),(.17,.99)],6,S); p.pot([(.145,.60),(.145,.67)],6,S2); p.pot([(.16,.98),(.30,1.08),(.30,1.16),(.22,1.17)],6,S2)
p.pot([(.165,1.17),(.165,1.52)],6,L,fine=True)
for k in range(6): a=pi/6+2*pi*k/6; p.rod((.20*cos(a),.20*sin(a),1.16),(.20*cos(a),.20*sin(a),1.53),.030,S,6)
for z in (1.19,1.50): p.lathe([(.18,z-.03),(.222,z-.03),(.222,z+.03),(.18,z+.03)],6,S,loop=True)
p.pot([(.20,1.53),(.47,1.57),(.45,1.64),(.28,1.74),(.13,1.90),(.07,1.93)],6,S2)
for k in range(6): a=pi/6+2*pi*k/6; ball(p,.455*cos(a),.455*sin(a),1.655,.045,S2,7)
p.pot([(.07,1.92),(.10,1.96),(.085,2.02),(.11,2.07),(.08,2.15),(.004,2.25)],8,S); egg(p,(.16,-.22,1.71),(.13,.09,.035),M,8,5,-.5); egg(p,(-.17,.15,.13),(.10,.09,.04),M,8,5); p.finish()

p=A('MoonRabbit',.016); S=p.c('#c3cad6'); S2=p.c('#99a2b5'); R=p.c('#ef5148'); K=p.c(INKB,line=False); G=p.c(GOLD); PK=p.c('#e8b9c0',line=False)      # a stone rabbit on a plinth (the shrine is the moon's), looking to -y
p.b(0,0,.06,.86,1.02,.12,S2); p.b(0,0,.33,.70,.86,.44,S); p.b(0,0,.585,.80,.96,.09,S2); p.fr(0,.33,.44,.24,S2,-.43,.012)
egg(p,(0,.12,.90),(.235,.29,.29),S,14,9); egg(p,(0,-.10,.96),(.18,.19,.27),S,12,8,.25); egg(p,(0,-.17,1.30),(.165,.185,.155),S,14,9); egg(p,(0,.40,.80),(.09,.09,.09),S,9,6)
for s in (-1,1):
    egg(p,(s*.15,.10,.76),(.12,.21,.13),S,10,7); egg(p,(s*.10,-.24,.665),(.055,.12,.045),S,9,6); p.rod((s*.09,-.20,.90),(s*.09,-.25,.67),.050,S,8)
    egg(p,(s*.075,-.05,1.60),(.052,.040,.225),S,9,8,.22); egg(p,(s*.075,-.082,1.60),(.030,.018,.165),PK,8,6,.22); egg(p,(s*.085,-.322,1.335),(.020,.014,.026),K,7,5)
egg(p,(0,-.352,1.285),(.022,.014,.015),PK,7,5); plate(p,[(-.17,1.17),(.17,1.17),(.12,.98),(0,.93),(-.12,.98)],-.302,.02,R,True); egg(p,(0,-.10,1.165),(.178,.195,.032),R,14,5,.12); ball(p,0,-.325,1.10,.035,G,9); p.finish()

p=A('EmaRack',.010); W1=p.c(WOM); W2=p.c(WOD); V1=p.c(VER); T=p.c(TI); T2=p.c(TI2); E=p.c('#f2d6a2'); RD=p.c('#ef5148',line=False); K=p.c(INKB,line=False); BL_=p.c('#4f8ad6',line=False)      # wishes on tablets; 2 m along x, looks to -y
for x in (-.92,.92): p.b(x,0,.05,.18,.40,.10,W2); p.b(x,0,.92,.09,.09,1.74,V1)
for z in (.62,1.02,1.42): p.b(0,0,z,1.80,.04,.045,W2)
p.b(0,0,1.72,2.05,.09,.09,V1)
sl=[(-.36,1.80),(-.18,1.87),(0,2.00),(.18,1.87),(.36,1.80)]; tiled(p,sl,1.15,lambda x:.05*abs(x/1.15)**3,T,T2,V1,step=.17,thick=.05,r=.026); p.b(0,0,2.02,2.26,.09,.07,T)
rnd=random.Random(5)
for r,z in enumerate((1.42,1.02,.62)):
    for i in range(7):
        x=-.72+i*.24+rnd.uniform(-.02,.02); a=rnd.uniform(-.09,.09); y=-.045-.012*(i%2); rot=lambda u,w:(x+u*cos(a)-w*sin(a),z-.02+u*sin(a)+w*cos(a))
        plate(p,[rot(*q) for q in ((-.095,-.24),(.095,-.24),(.095,-.10),(0,-.045),(-.095,-.10))],y,.014,E,True); p.rod((x,y+.0,z-.07),(x,-.025,z+.02),.005,RD,4)
        c=(RD,BL_,K)[(i+r)%3]
        if (i+r)%3==0: p.disc(*rot(0,-.155),0,.035,y-.012,y-.006,c,9)
        else:
            for j in range(3): u=-.05+j*.05; w=rot(u,-.16); p.box((w[0],y-.009,w[1]),(.012,.005,.10-.02*j),c,fine=True)
p.finish()

p=A('FortuneBox',.014); V1=p.c(VER); V2=p.c(VED); W1=p.c(WOM); C=p.c(CR); G=p.c(GOLD); T=p.c(TI); T2=p.c(TI2); K=p.c(INKB); L=p.c('#ffe8b0',True); W2=p.c(WOD)      # looks to -y; .7 wide
p.b(0,0,.05,.66,.52,.10,K); p.b(0,0,.48,.58,.44,.78,V1); p.b(0,-.02,.90,.72,.58,.06,W2)
for i in range(3):
    for j in range(4): p.b(-.18+i*.18,-.225,.20+j*.17,.155,.02,.145,C); p.b(-.18+i*.18,-.24,.20+j*.17,.03,.015,.02,G,True)
for x in (-.30,.30): p.b(x,.16,1.22,.05,.05,.60,V1)
p.b(0,.17,1.22,.56,.03,.46,L); p.b(0,.15,1.22,.40,.012,.09,V2,True); p.b(0,.15,1.08,.28,.012,.05,V2,True)
p.lathe([(.085,.93),(.085,1.17)],6,W1,(-.12,-.10)); p.lathe([(.090,.98),(.090,1.01)],6,G,(-.12,-.10)); p.lathe([(.020,1.17),(.020,1.176)],6,K,(-.12,-.10),fine=True); p.b(.15,-.10,.945,.20,.24,.03,C); p.b(.15,-.10,.97,.17,.05,.012,V2,True)
sl=[(-.42,1.50),(-.2,1.57),(.04,1.70),(.26,1.57),(.44,1.50)]; tiled(p,sl,.46,lambda x:.03*abs(x/.46)**3,T,T2,V1,step=.13,thick=.045,r=.022); p.b(0,.04,1.72,.98,.08,.06,T); p.finish()

# ================================================================ the oden stall: 0 = the middle of the cart on the ground; the guests sit at -y, the cook stands at +y
p=A('Yatai',.012); W0=p.c('#c98f5e'); W1=p.c('#a96c45'); W2=p.c('#6f4634'); TP=p.c('#efc894'); R=p.c('#e8493c'); RD=p.c('#c23a36'); CRM=p.c(CR); NV=p.c('#2f4a9c'); NV2=p.c('#26397c'); K=p.c('#39415e'); ST_=p.c('#c9d3e2'); ST2=p.c('#97a3b8'); G=p.c(GOLD); IN=p.c('#7b8598',line=False)
# the cart: boards on a frame
p.b(0,.05,.18,2.60,.80,.08,W2); p.b(0,.05,.57,2.52,.74,.74,W1)
for i in range(13): p.b(-1.188+i*.198,-.335,.57,.180,.035,.70,W0 if i%3 else p.c('#d8a06c'))
for z in (.22,.92): p.b(0,-.36,z,2.66,.05,.08,W2)
for x in (-1.30,1.30): p.b(x,-.32,.55,.08,.10,.78,W2); p.b(x,.42,.55,.08,.10,.78,W2)
for i in range(4):
    for s in (-1,1): p.b(s*1.268,-.18+i*.165,.57,.03,.150,.70,W0)
for x in (-1.12,1.12): p.b(x,-.10,.07,.10,.10,.14,W2)
# wheels at both ends, on an axle
for s in (-1,1):
    x=s*1.405; g=lambda r,e,n=22:[(x+e,.10+r*cos(2*pi*k/n),.42+r*sin(2*pi*k/n)) for k in range(n)]
    p.loft([g(.42,-.032),g(.42,.032),g(.355,.032),g(.355,-.032)],W2,loop=True,fine=True); p.loft([g(.432,-.024),g(.432,.024),g(.418,.024),g(.418,-.024)],K,loop=True,fine=True)
    for k in range(8): a=2*pi*k/8; p.bar((x,.10+.06*cos(a),.42+.06*sin(a)),(x,.10+.37*cos(a),.42+.37*sin(a)),.040,.035,W0,out=(1,0,0))
    p.rod((x-s*.10,.10,.42),(x+s*.055,.10,.42),.075,W2,10); p.rod((x+s*.05,.10,.42),(x+s*.07,.10,.42),.04,G,8)
# the counter, thick and pale, with a lower ledge the bowls stand on. top 1.02
p.b(0,-.47,.985,2.92,.44,.07,TP); p.b(0,.22,.965,2.72,.96,.05,W0); p.b(0,-.262,1.055,2.72,.03,.07,W2)
# four posts and the roof: boards, two slopes, a red cloth edge with a white band
for x in (-1.27,1.27):
    for y in (-.22,.62): p.b(x,y,1.72,.075,.075,1.46,W2)
    p.b(x,.20,2.36,.07,1.72,.07,W2)
for y in (-.60,.62): p.b(0,y,2.42,3.02,.07,.08,W2)
sl=[(-1.02,2.44),(-.4,2.68),(.20,2.94),(.60,2.72),(1.0,2.50)]; hw=1.72
for i in range(18):
    x=-hw+.10+i*(2*hw-.20)/17; w=(2*hw-.20)/17*.93
    p.loft([[(x+a,y,z+o) for a,o in ((-w/2,0),(w/2,0),(w/2,.04),(-w/2,.04))] for y,z in sl],R if i%2 else RD)
p.loft([[(-hw+.02,y,z-.012),(hw-.02,y,z-.012),(hw-.02,y,z+.0),(-hw+.02,y,z+.0)] for y,z in sl],RD,fine=True)
p.b(0,.20,2.985,2*hw+.06,.16,.07,W2)
for s in (-1,1):
    q=[V((s*(hw-.03),y,z-.02)) for y,z in sl]
    for a,b in zip(q,q[1:]): p.bar(a,b,.06,.11,W2,out=(0,0,1))
xs=[-hw+.03+(2*hw-.06)*i/56 for i in range(57)]
def scallop(z0,d,c,y):      # the hem of the roof: cloth in bows
    rows=[]
    for i,x in enumerate(xs): t=(i%7)/7; e=d*(.72+.28*abs(sin(pi*i/7))); rows.append([(x,y,z0),(x,y,z0-e),(x,y+.012,z0-e),(x,y+.012,z0)])
    p.loft(rows,c,fine=True)
scallop(2.47,.215,CRM,-1.045); scallop(2.475,.165,R,-1.058)
# the board with the name on the roof (the name itself: the game's)
for x in (-.78,.78): p.bar((x,-.60,2.56),(x,-.60,3.10),.06,.05,W2,out=(0,1,0))
p.b(0,-.655,2.985,2.10,.06,.46,TP); 
for z in (2.745,3.225): p.b(0,-.655,z,2.20,.085,.05,W2)
for x in (-1.08,1.08): p.b(x,-.655,2.985,.05,.085,.52,W2)
# the short curtain: five cloths on a pole, high enough to see the cook
p.rod((-1.34,-.70,2.255),(1.34,-.70,2.255),.020,W2,7)
for x in (-1.27,1.27): p.rod((x,-.72,2.255),(x,-.20,2.255),.022,W2,6)
for i in range(5):
    x0=-1.20+i*.485; xs2=[x0+.455*k/6 for k in range(7)]; w=lambda x,k:.018*sin(x*17)*k
    p.loft([[(x,-.712+w(x,.3),2.27),(x,-.712+w(x,1),1.99),(x,-.700+w(x,1),1.99),(x,-.700+w(x,.3),2.27)] for x in xs2],NV if i%2==0 else NV2,fine=True)
    cx=x0+.2275; p.disc(cx,2.125,0,.075,-.742,-.736,CRM,16); p.disc(cx,2.125,0,.045,-.747,-.741,NV if i%2==0 else NV2,14) if i%2 else p.disc(cx,2.125,.030,.050,-.747,-.741,R,14)
# lanterns' hooks
for s in (-1,1): p.rod((s*1.56,-.88,2.36),(s*1.56,-.88,2.52),.010,K,5)
# the pan: six hollow squares in a steel tub (the broth is the game's, at 1.165)
PX,PY_=-.56,.20; hw_,hd=.56,.30
p.b(PX,PY_,1.005,2*hw_-.02,2*hd-.02,.03,ST2)
for y in (-1,1): p.b(PX,PY_+y*hd,1.10,2*hw_+.05,.035,.22,ST_)
for x in (-1,1): p.b(PX+x*hw_,PY_,1.10,.035,2*hd+.02,.22,ST_); p.rod((PX+x*(hw_+.045),PY_-.10,1.13),(PX+x*(hw_+.045),PY_+.10,1.13),.014,K,6)
p.b(PX,PY_,1.12,2*hw_,.014,.15,ST2)
for x in (-1,1): p.b(PX+x*hw_/3,PY_,1.12,.014,2*hd,.15,ST2)
cell=lambda i,j:(PX+(i-1)*2*hw_/3,PY_+(j-.5)*hd)
DK_,DK2,EG,KN,FC,FC2,TG,SK=p.c('#fbeecb'),p.c('#e9d29b'),p.c('#f3c58e'),p.c('#7d7488'),p.c('#f0a860'),p.c('#fff6e8'),p.c('#f7a7b4'),p.c('#e0bd8a')
z=1.150
a,b=cell(0,0)
for dx,dy in ((-.09,-.05),(.07,-.06),(-.02,.07)): p.pot([(.066,z-.03),(.070,z+.03),(.060,z+.042)],14,DK_,a+dx,b+dy); p.pot([(.040,z+.042),(.038,z+.045)],10,DK2,a+dx,b+dy,True)
a,b=cell(1,0); [egg(p,(a+dx,b+dy,z+.018),(.050,.064,.048),EG,10,7) for dx,dy in ((-.10,-.04),(.02,-.06),(.11,.04),(-.03,.07))]
a,b=cell(2,0)
for k in range(3): x=a-.10+k*.10; p.loft([[(x-.055,b-.075,z+.0+e),(x+.055,b-.075,z+e),(x,b+.045,z+e)] for e in (-.02,.045)],KN); p.rod((x,b-.10,z+.055),(x,b+.09,z+.030),.007,SK,5)
a,b=cell(0,1); [(p.rod((a+dx,b-.10,z+.02),(a+dx,b+.10,z+.02),.040,FC,10),p.rod((a+dx,b-.103,z+.02),(a+dx,b-.099,z+.02),.018,KN,8),p.rod((a+dx,b-.05,z+.022),(a+dx,b+.05,z+.022),.0425,FC2,10)) for dx in (-.10,0,.10)]
a,b=cell(1,1)
for k in range(3):
    x=a-.09+k*.09; p.rod((x,b-.13,z+.07),(x,b+.10,z+.03),.007,SK,5)
    for j in range(3): ball(p,x,b-.06+j*.062,z+.050-j*.010,.036,(FC,TG,FC2)[(j+k)%3],9)
a,b=cell(2,1); [p.b(a+dx,b+dy,z+.01,.115,.10,.07,FC2 if k%2 else FC) for k,(dx,dy) in enumerate(((-.08,-.04),(.07,-.05),(-.05,.075),(.09,.06)))]
# beside it: lid, bowls, bottles, cups, chopsticks, a ladle in the pan
p.rod((PX+.10,PY_+.06,1.12),(PX+.22,PY_+.30,1.46),.010,W0,6)
BX=.30; [p.pot([(.040,1.0+k*.034),(.078,1.045+k*.034),(.080,1.052+k*.034),(.070,1.050+k*.034)],14,(RD,p.c('#3b3346'))[k%2],BX,.40) for k in range(5)]
for i,(c,h) in enumerate((('#3f8f63',.26),('#8a5a3a',.30),('#3f8f63',.26),('#4f7fc0',.24))): x=.55+i*.13; B_=p.c(c); p.pot([(.040,.99),(.042,1.0),(.042,.99+h*.58),(.016,.99+h*.80),(.016,.99+h)],10,B_,x,.50); p.pot([(.020,.99+h),(.020,.99+h+.02)],8,G,x,.50,True); p.pot([(.0435,1.03),(.0435,1.11)],10,CRM,x,.50,True)
p.b(.85,.16,1.01,.44,.26,.03,W2); 
for i,(c1,c2) in enumerate((('#fff3dc','#8fbf6a'),('#fff3dc','#e8493c'),('#fff3dc','#ffc93c'))): x=.71+i*.14; p.pot([(.050,1.025),(.064,1.05),(.066,1.058)],12,p.c(c1),x,.16); p.pot([(.050,1.056),(.034,1.085),(.004,1.10)],9,p.c(c2),x,.16,True)
p.pot([(.040,1.02),(.044,1.12)],9,NV,1.16,-.45); [p.rod((1.16+.012*k-.02,-.45+.01*(k%2),1.06),(1.16+.020*k-.035,-.45+.016*(k%2),1.23),.005,SK,4) for k in range(5)]
for x in (-.88,.10,.98)[:3]:      # three places laid
    p.pot([(.050,1.02),(.095,1.075),(.099,1.085),(.088,1.083),(.075,1.066)],16,RD,x,-.46); p.pot([(.086,1.070),(.084,1.071)],14,p.c('#e8b25c',line=False),x,-.46,True); p.pot([(.036,1.074),(.034,1.098)],10,DK_,x-.03,-.45,True); egg(p,(x+.045,-.47,1.080),(.030,.034,.024),EG,8,5)
    p.pot([(.028,1.02),(.034,1.085)],10,p.c('#7fb4d8'),x+.18,-.42); p.rod((x-.10,-.60,1.028),(x+.10,-.60,1.028),.006,W2,5)
# strips with the dishes on the back beam, a lamp under the roof
for i in range(6): x=-.95+i*.38; p.b(x,.585,2.20,.12,.010,.32,(CRM,p.c('#ffe39a'))[i%2]); [p.b(x,.578,2.29-.075*j,.045+.02*((i+j)%2),.008,.035,K,True) for j in range(3)]
LL=p.c('#fff0c0',True); p.rod((0,.15,2.90),(0,.15,2.56),.008,K,5); p.pot([(.14,2.44),(.05,2.55),(.02,2.57)],14,p.c('#3b9c86'),0,.15); ball(p,0,.15,2.425,.055,LL,10)
p.finish()
p=A('WoodStool',.010); W0=p.c('#c98f5e'); W2=p.c('#8a5a40'); C=p.c('#ffffff',tint=True); D=p.c('#d0c8d0',tint=True); p.pot([(.165,.42),(.165,.46)],16,W0); p.pot([(.160,.46),(.172,.485),(.165,.52),(.11,.535)],16,C); p.pot([(.174,.482),(.174,.494)],16,D,fine=True)
for k in range(4): a=pi/4+pi/2*k; p.rod((.10*cos(a),.10*sin(a),.43),(.165*cos(a),.165*sin(a),0),.022,W2,7)
for k in range(4): a,b=pi/4+pi/2*k,pi/4+pi/2*(k+1); p.rod((.140*cos(a),.140*sin(a),.17),(.140*cos(b),.140*sin(b),.17),.013,W2,6)
p.finish()

# ================================================================ the big bath: 8.0 along x, 2.5 deep; 0 = its middle on the floor, the wall behind it at +y (1.25). The water (the game's) at .50
p=A('SentoBath',.014); T0=p.c('#bfe3ea'); T1=p.c('#9fd2df'); T2_=p.c('#83c0d2'); GR_=p.c('#eef8f8'); H=p.c('#e6b87e'); H2=p.c('#c8935c'); S=p.c('#a9b3c2'); S2=p.c('#8892a6'); IN=p.c('#3f9db4',line=False); G=p.c(GOLD); BA=p.c('#a9c25a'); BA2=p.c('#7f9a3c')
X,Y=4.0,1.25
def side(c,s): p.b(*c,*s,GR_)
side((0,-Y+.125,.26),(2*X-.02,.23,.52)); side((-X+.125,0,.26),(.23,2*Y-.02,.52)); side((X-.125,0,.26),(.23,2*Y-.02,.52)); side((0,Y-.06,.26),(2*X-.02,.10,.52))
rnd=random.Random(2)
for i in range(26):      # tiles on what one sees from the room
    x=-X+.155+i*(2*X-.31)/25; w=(2*X-.31)/25-.018
    for j in range(3): c=(T0,T1,T2_)[0 if rnd.random()<.6 else (1 if rnd.random()<.7 else 2)] if j!=1 else (T1 if i%2 else T2_); p.b(x,-Y-.002,.09+j*.158,w,.022,.142,c,True)
for s in (-1,1):
    for i in range(8):
        for j in range(3): c=(T0 if rnd.random()<.65 else T1) if j!=1 else (T1 if i%2 else T2_); p.b(s*(X+.002),-Y+.155+i*(2*Y-.31)/7,.09+j*.158,.022,(2*Y-.31)/7-.018,.142,c,True)
# a rim of cypress, rounded
p.b(0,-Y+.12,.565,2*X+.10,.36,.09,H); 
for s in (-1,1): p.b(s*(X-.12),.18,.565,.36,2*Y-.36,.09,H)
p.b(0,Y-.06,.565,2*X-.55,.14,.09,H)
for x in (-2.0,0,2.0): p.b(x,-Y+.12,.612,.012,.36,.004,H2,True)
# inside: the bottom and a step to sit on, seen through the water
p.b(0,0,.03,2*X-.5,2*Y-.4,.04,IN,True)
# where the hot water comes in: rocks with a wooden trough, at the left; a second, smaller, of bamboo at the right
for (x,y,z,a,b,c),m in zip(((-2.55,.98,.66,.42,.24,.26),(-2.95,.95,.62,.26,.22,.20),(-2.12,.98,.64,.28,.22,.20),(-2.50,1.02,.90,.30,.17,.20),(-2.75,1.0,.80,.22,.18,.16)),(S,S2,S2,S,S)): egg(p,(x,y,z),(a,b,c),m,7,5)
p.b(-2.50,.70,.98,.30,.62,.04,H2); 
for s in (-1,1): p.b(-2.50+s*.145,.70,1.02,.035,.62,.11,H)
p.pot([(.052,.61),(.052,1.10)],10,BA2,2.60,1.08); p.pot([(.062,1.08),(.062,1.12)],10,BA,2.60,1.08); p.rod((2.60,1.14,1.0),(2.60,.62,.92),.042,BA,10)
# on the rim: a wooden bucket, folded towels, a rubber duck in the water is the game's
p.pot([(.105,.61),(.13,.77),(.136,.77),(.120,.77),(.105,.68)],14,H,3.05,-Y+.12); p.pot([(.119,.66),(.123,.685)],14,G,3.05,-Y+.12,True)
for i,c in enumerate(('#ffffff','#f7a7b4','#8fd0e8')): p.b(-3.2,-Y+.12,.633+i*.042,.30,.20,.038,p.c(c))
p.finish()
p=A('BathDuck',.0); Y_=p.c('#ffd84a'); O=p.c('#ff8a3d'); K=p.c(INK,line=False); egg(p,(0,0,.035),(.075,.055,.045),Y_,12,7); egg(p,(.045,0,.105),(.040,.038,.038),Y_,10,7); egg(p,(-.075,0,.060),(.030,.030,.018),Y_,8,5); egg(p,(.090,0,.100),(.020,.018,.008),O,8,5)
for s in (-1,1): egg(p,(.070,s*.026,.116),(.006,.005,.007),K,6,4)
p.finish()
