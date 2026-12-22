"""lot 4: the park's playground, the shrine's water basin, the shops' awnings"""
import sys,math,random; sys.path.insert(0,'.')
exec(open('lot2.py').read().split('# ----------------------------------------------------------------')[0])
pi,sin,cos=math.pi,math.sin,math.cos
def ball(p,x,y,z,r,c,n=9): p.pot([(r*sin(pi*k/6)+.0008,z-r*cos(pi*k/6)) for k in range(7)],n,c,x,y,True)
def plate(p,pts,y,t,c,fine=False):
    """an outline (x, z) cut out of a board t thick, its middle at y"""
    p.loft([[(a,y-t/2,b) for a,b in pts],[(a,y+t/2,b) for a,b in pts]],c,fine=fine)
def smooth(pts,n=4):
    """a closed rounded outline through the points"""
    out=[]; m=len(pts)
    for i in range(m):
        a,b,c,d=[V(pts[(i+k-1)%m]) for k in range(4)]
        for j in range(n):
            t=j/n; q=.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3); out.append((q.x,q.y))
    return out
def along(pts,n):
    """an open smooth line through points of any dimension"""
    P=[V(q) for q in pts]; P=[P[0]*2-P[1]]+P+[P[-1]*2-P[-2]]; out=[]
    for i in range(1,len(P)-2):
        a,b,c,d=P[i-1:i+3]
        for j in range(n): t=j/n; out.append(tuple(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3)))
    return out+[tuple(P[-2])]
def helix(p,r,z0,z1,turns,wire,c,n=11):
    N=int(turns*n); R=[]
    for i in range(N+1):
        a=2*pi*turns*i/N; o=V((cos(a),sin(a),0)); q=o*r+V((0,0,z0+(z1-z0)*i/N)); R.append([q+o*wire*cos(b)+V((0,0,wire*sin(b))) for b in (2*pi*k/5 for k in range(5))])
    p.loft(R,c,fine=True)

# ================================================================ the playground
RED,SUN,SKY,MINT,CREAM='#f0525a','#ffc93c','#3f9bf0','#3fc4a0','#fff6e2'

p=A('SwingSet',.0); R=p.c(RED); Y=p.c(SUN); W=p.c(CREAM); K=p.c('#39415e'); B=p.c(SKY)      # beam along x at 2.35; feet at y +-.75
p.rod((-1.95,0,2.35),(1.95,0,2.35),.055,R,10)
for s in (-1,1):
    x=s*1.75; ball(p,x,0,2.35,.115,Y,12); ball(p,s*1.97,0,2.35,.075,Y,10)
    for t in (-1,1):
        q=lambda k: V((x+s*.16*k,t*.78*k,2.35*(1-k))); p.rod(q(.03),q(1),.052,R,10); p.rod(q(.60),q(.66),.058,W,10); p.rod(q(.70),q(.73),.058,W,10)
        p.pot([(.13,0),(.12,.05),(.07,.08)],10,K,x+s*.16,t*.78)
    a,b=V((x+s*.16*.58,-.78*.58,2.35*.42)),V((x+s*.16*.58,.78*.58,2.35*.42)); p.rod(a,b,.036,B,8)
for sx in (-.7,.7):
    for q in (-.22,.22): p.rod((sx+q-.035,0,2.35),(sx+q+.035,0,2.35),.075,Y,10); p.rod((sx+q,0,2.29),(sx+q,0,2.24),.022,K,6)
p.finish()
p=A('SwingSeat',.0); T=p.c('#ffffff',tint=True); D=p.c('#c4c0cc',tint=True); C=p.c('#aab4c8',line=False); K=p.c('#39415e')      # hangs from 0,0,0; the seat at -1.76
for s in (-1,1):
    x=s*.22; z=-.10; i=0
    while z>-1.60:      # links, turned about by turns
        L=.045; w=.017; pts=[(0,L),(w,L*.55),(w,-L*.55),(0,-L),(-w,-L*.55),(-w,L*.55)]; R_=[]
        for a,b in pts:
            o=V((a,0,0)) if i%2 else V((0,a,0)); m=V((0,1,0)) if i%2 else V((1,0,0)); e=(V((0,0,b*.5))+o).normalized(); c0=V((x,0,z))+o+V((0,0,b)); R_.append([c0+e*.007,c0+m*.007,c0-e*.007,c0-m*.007])
        p.loft(R_,C,loop=True,fine=True); z-=.072; i+=1
    p.rod((x,0,-.55),(x,0,-1.02),.020,T,8)                                                   # the grip
    p.rod((x,0,-1.60),(x,0,-1.72),.018,K,6)
sec=[(.24*k/8,-1.745-.055*(1-(k/8)**2)) for k in range(-8,9)]
p.loft([[(a*1.08,-.10,b),(a*1.08,.10,b),(a*1.08,.085,b-.034),(a*1.08,-.085,b-.034)] for a,b in sec],T); p.finish()

p=A('SlideTower',.012); B=p.c(SKY); R=p.c(RED); Y=p.c(SUN); W=p.c(CREAM); M=p.c(MINT); K=p.c('#39415e'); WO=p.c(WL); S=p.c('#dff3ff'); D=p.c('#c83e4c')      # chute towards -y, ladder +y, deck at 1.5
for x in (-1,1):
    for y in (-1,1): p.pot([(.06,0),(.06,3.42)],10,B,x*.52,y*.52,True); p.pot([(.10,0),(.09,.07)],10,K,x*.52,y*.52); ball(p,x*.52,y*.52,1.95,.082,Y); p.pot([(.066,.95),(.066,1.02)],10,W,x*.52,y*.52,True)
p.b(0,0,1.42,1.12,1.12,.08,M)
for i in range(5): p.b(-.42+i*.21,0,1.48,.19,1.04,.04,WO)
for s in (-1,1):      # the sides: a board with a porthole
    p.b(s*.53,0,1.92,.05,.94,.62,Y); p.b(s*.53,0,2.25,.07,1.0,.06,W); p.b(s*.53,0,1.60,.07,1.0,.05,W)
    for r0,r1,c,t in ((0,.17,S,.034),(.165,.215,W,.046)):
        g=lambda r,e:[(s*.53+e,r*cos(2*pi*k/20),1.92+r*sin(2*pi*k/20)) for k in range(20)]
        if r0: p.loft([g(r1,-t),g(r1,t),g(r0,t),g(r0,-t)],c,loop=True,fine=True)
        else: p.loft([g(r1,-t),g(r1,t)],c,fine=True)
    p.b(s*.53,0,.72,.03,.95,.05,W); p.bar((s*.53,-.48,.20),(s*.53,.48,1.32),.05,.03,W,out=(1,0,0)); p.bar((s*.53,.48,.20),(s*.53,-.48,1.32),.05,.03,W,out=(1,0,0))
# the roof: four curved slopes, a ball on top
E=.86; prof=[(E,3.36),(E,3.42),(.60,3.58),(.36,3.80),(.16,4.06),(.05,4.18)]
p.lathe([(r*2**.5,z) for r,z in prof],4,R); p.lathe([(E*2**.5*1.02,3.335),(E*2**.5*1.02,3.40)],4,W); ball(p,0,0,4.24,.10,Y,12)
for k in range(4):
    a=pi/2*k; q=lambda u,r,z:(cos(a)*r-sin(a)*u,sin(a)*r+cos(a)*u,z)
    for u in (-.5,.0,.5):
        for (r1,z1),(r2,z2) in zip(prof[1:-1],prof[2:]): p.bar(q(u*r1,r1,z1+.006),q(u*r2,r2,z2+.006),.10*r1/E+.01,.022,W if u==0 else D,out=(cos(a),sin(a),1.))
# the chute
path=along([(-.50,1.50),(-.80,1.44),(-1.50,1.02),(-2.05,.78),(-2.65,.42),(-3.05,.27),(-3.45,.25)],4)
bed,l,rr=[],[],[]
for i,(y,z) in enumerate(path):
    a,b=V(path[max(0,i-1)]),V(path[min(len(path)-1,i+1)]); d=(b-a).normalized(); n=V((d.y,-d.x)); n=n if n.y>0 else -n
    P=lambda x,h:(x,y+n.x*h,z+n.y*h)
    bed.append([P(-.34,-.02),P(.34,-.02),P(.34,.02),P(.20,.0),P(-.20,.0),P(-.34,.02)])
    for sx,o in ((-1,l),(1,rr)): o.append([P(sx*.315,-.03),P(sx*.375,-.03),P(sx*.385,.19),P(sx*.325,.19)])
p.loft(bed,S)
for o,sx in ((l,-1),(rr,1)):
    p.loft(o,R)
    top=[(sx*.355,(q[2][1]+q[3][1])/2,(q[2][2]+q[3][2])/2) for q in o]; ring=[]
    for i,q in enumerate(top):
        d=(V(top[min(i+1,len(top)-1)])-V(top[max(i-1,0)])).normalized(); u=V((1,0,0)); w=d.cross(u); ring.append([V(q)+(u*cos(2*pi*k/8)+w*sin(2*pi*k/8))*.040 for k in range(8)])
    p.loft(ring,Y,fine=True); ball(p,*top[-1],.055,Y); 
    p.rod((sx*.42,-2.05,0),(sx*.40,-2.05,.80),.035,B,8); p.rod((sx*.36,-3.25,0),(sx*.36,-3.25,.25),.035,B,8)
    # arched handles where you sit down
    p.tube([tuple(q) for q in along([(sx*.42,-.52,1.52),(sx*.42,-.62,2.02),(sx*.42,-.50,2.26)],4)],.028,W,7)
p.rod((-.42,-2.05,.55),(.42,-2.05,.55),.028,B,8)
# the ladder, its rails going on as handles
for sx in (-1,1):
    p.tube([tuple(q) for q in along([(sx*.32,1.22,0),(sx*.32,.94,.75),(sx*.32,.68,1.5),(sx*.32,.62,2.15),(sx*.32,.52,2.32)],3)],.034,R,8); p.pot([(.06,0),(.055,.05)],8,K,sx*.32,1.22)
for i in range(5): z=.25+i*.27; y=1.22-.372*z; p.b(0,y,z,.64,.17,.045,Y); 
p.finish()

p=A('JungleGym',.0); B=p.c(SKY); Y=p.c(SUN); R=p.c(RED); W=p.c(CREAM); M=p.c(MINT); WO=p.c(WL); K=p.c('#39415e'); N=p.c('#f2dcae')      # 2 x 2, its top at 2.2: there is a deck to stand on
G=(-1,0,1); Z=(.75,1.48,2.16)
for x in G:
    for y in G:
        h=2.72 if abs(x)==1 and y==1 else 2.2
        p.rod((x,y,0),(x,y,h),.040,B,8); p.pot([(.085,0),(.075,.06)],9,K,x,y)
        for z in Z: ball(p,x,y,z,.074,W,8)
        if h>2.3: ball(p,x,y,h,.085,Y,10)
for z in Z:
    for a in G:
        p.rod((-1,a,z),(1,a,z),.032,Y,7); p.rod((a,-1,z),(a,1,z),.032,R,7)
for z in (.38,1.12):
    for a in (-.5,.5): p.rod((-1,a-.5 if a<0 else a+.5,z),(0,a-.5 if a<0 else a+.5,z),.024,Y,6)
for i in range(5): p.b(0,.10+i*.20,2.175,2.06,.185,.05,WO)                                                       # the deck on the north half
p.b(0,-.01,2.175,2.10,.045,.075,M); p.b(0,1.02,2.175,2.10,.045,.075,M)
p.rod((-1,1,2.60),(1,1,2.60),.030,R,7)
for i in range(1,8): p.rod((-1+i*.25,1,2.18),(-1+i*.25,1,2.60),.016,W,5)
# a rope net on the front's right half
for i in range(1,5): x=i*.2; p.rod((x,-1.03,.04),(x,-1.03,2.16),.014,N,5)
for j in range(1,10): p.rod((0,-1.03,j*.215),(1,-1.03,j*.215),.014,N,5)
# pennants from corner to corner
for i in range(7):
    x=-.84+i*.28; z=2.72-.10*(1-(x/1.0)**2)-.02; c=[R,Y,M,W][i%4]; plate(p,[(x-.10,z),(x+.10,z),(x,z-.20)],1.0,.012,c,True)
p.tube([(x,1.0,2.72-.10*(1-x*x)) for x in (-1,-.75,-.5,-.25,0,.25,.5,.75,1)],.009,W,5); p.finish()

p=A('Sandpit',.018); L=p.c(WL); L2=p.c(WD); E=p.c('#e8bf7c'); SD=p.c('#fbeabd',line=False); R=p.c(RED); B=p.c(SKY); Y=p.c(SUN); M=p.c(MINT); W=p.c(CREAM)      # 2.8 square
for k in range(4):
    a=pi/2*k; q=lambda u,r,z:(cos(a)*r-sin(a)*u,sin(a)*r+cos(a)*u,z)
    p.box(q(0,1.31,.13),(.20,2.46,.26),L if k%2 else L,a); p.box(q(0,1.31,.275),(.26,2.40,.035),L2,a)      # a low bench all round
    x,y,_=q(1.31,1.31,0); p.pot([(.215,0),(.215,.40)],12,L2,x,y); p.pot([(.165,.40),(.165,.412)],12,L,x,y,True); p.pot([(.085,.412),(.085,.420)],10,L2,x,y,True)
rnd=random.Random(4); n=18
def hs(x,y): e=min(1,(1.2-max(abs(x),abs(y)))*4); return .10+e*(.045*sin(x*3.1+1)*cos(y*2.7)+.03*sin(x*7+y*5)+.30*math.exp(-((x+.55)**2+(y-.52)**2)/.10)-.05*math.exp(-((x-.30)**2+(y+.62)**2)/.05))
g=[[p.fine.verts.new((-1.21+2.42*i/n,-1.21+2.42*j/n,hs(-1.21+2.42*i/n,-1.21+2.42*j/n))) for j in range(n+1)] for i in range(n+1)]
for i in range(n):
    for j in range(n):
        f=p.fine.faces.new((g[i][j],g[i+1][j],g[i+1][j+1],g[i][j+1])); f.material_index=SD
cx,cy=.38,.42                                                                                                     # the castle
def tower(x,y,r,h,c=E):
    p.pot([(r*1.12,.06),(r,.12+h),(r*1.16,.13+h),(r*1.16,.20+h)],10,c,x,y,True)
    for k in range(5): a=2*pi*k/5; p.b(x+r*.95*cos(a),y+r*.95*sin(a),.225+h,.055,.055,.06,c,True,a)
for dx in (-.27,.27):
    for dy in (-.24,.24): tower(cx+dx,cy+dy,.105,.17)
for dx in (-.27,.27): p.b(cx+dx,cy,.19,.10,.40,.20,E)
for dy in (-.24,.24): p.b(cx,cy+dy,.19,.44,.10,.20,E)
p.b(cx,cy,.20,.36,.32,.26,E); tower(cx,cy,.13,.36); p.pot([(.16,.54),(.004,.74)],10,E,cx,cy,True); p.rod((cx,cy,.70),(cx,cy,.95),.008,L2,5); plate(p,[(cx,.94),(cx+.15,.89),(cx,.84)],cy,.01,R,True)
plate(p,[(cx-.06,.09),(cx+.06,.09),(cx+.06,.18),(cx+.035,.225),(cx-.035,.225),(cx-.06,.18)],cy-.295,.02,p.c('#8a6a48',line=False),True)
bx,by=-.35,-.55; p.pot([(.10,.10),(.145,.34),(.155,.34),(.155,.365),(.13,.365),(.12,.33)],14,R,bx,by); p.pot([(.128,.335),(.128,.338)],14,SD,bx,by,True); p.pot([(.128,.20),(.134,.235)],14,W,bx,by,True)
p.tube([(bx+.148*cos(t),by-.02-.05*sin(t),.355+.13*sin(t)) for t in [pi*k/8 for k in range(9)]],.009,W,5)
p.rod((.20,-.72,.14),(.52,-.50,.30),.018,Y,7); p.rod((.50,-.515,.29),(.58,-.46,.33),.028,Y,7); p.bar((.21,-.713,.145),(.02,-.845,.085),.13,.014,B,out=(0,0,1))
st=[((.105 if k%2==0 else .05)*cos(pi/2+pi*k/5),(.105 if k%2==0 else .05)*sin(pi/2+pi*k/5)) for k in range(10)]; p.loft([[(a+.78,b-.18,.10) for a,b in st],[(a+.78,b-.18,.17) for a,b in st]],M,fine=True)
ball(p,-.85,-.15,.22,.13,W,12); p.pot([(.1325,.19),(.1325,.25)],12,R,-.85,-.15,True); p.finish()

def rocker(name,body,parts):
    p=A(name,.012); K=p.c('#39415e'); C=p.c('#aab4c8'); Y=p.c(SUN); p.pot([(.24,0),(.23,.035)],14,K); p.pot([(.13,.035),(.13,.06)],12,C); helix(p,.105,.07,.36,4,.022,C); p.pot([(.13,.35),(.13,.39)],12,K)
    body(p); p.finish()
def horse(p):      # looks to +x
    O=p.c('#ff9a4d'); W=p.c(CREAM); K=p.c(INK,line=False); B=p.c('#8a4fd0'); Y=p.c(SUN); M=p.c('#7d5a44')
    o=smooth([(-.42,.40),(-.10,.37),(.20,.39),(.33,.52),(.38,.72),(.52,.76),(.60,.86),(.56,.96),(.42,1.06),(.36,1.16),(.30,1.08),(.18,.90),(.05,.70),(-.18,.66),(-.38,.70),(-.48,.58)],3)
    plate(p,o,0,.17,O)
    mane=smooth([(.32,1.13),(.24,1.12),(.10,.96),(-.02,.76),(.04,.70),(.17,.87),(.30,1.04)],3); plate(p,mane,0,.21,M)
    plate(p,smooth([(-.40,.68),(-.52,.72),(-.62,.60),(-.60,.42),(-.52,.44),(-.47,.56)],3),0,.09,M); plate(p,smooth([(.52,.78),(.60,.86),(.56,.94),(.49,.90),(.48,.82)],3),0,.182,W)
    for s in (-1,1): p.disc(.425,.955,0,.030,s*.088-.006,s*.088+.006,K,10); p.disc(.435,.967,0,.010,s*.094-.004,s*.094+.004,W,8); p.disc(.10,.52,0,.075,s*.086-.005,s*.086+.005,Y,14)
    p.b(-.16,0,.685,.34,.26,.07,B); p.b(-.31,0,.74,.06,.24,.10,B); p.rod((.20,-.24,.84),(.20,.24,.84),.022,K,8)
    for s in (-1,1): p.rod((.20,s*.15,.84),(.20,s*.27,.84),.033,Y,8); p.rod((.02,0,.44),(.02,s*.24,.44),.022,K,8); p.b(.02,s*.21,.455,.12,.10,.03,Y)
def duck(p):
    D=p.c('#ffd84a'); O=p.c('#ff8a3d'); K=p.c(INK,line=False); W=p.c(CREAM); B=p.c(SKY); Y=p.c('#f5b92e')
    plate(p,smooth([(-.36,.40),(.0,.37),(.28,.42),(.40,.56),(.36,.72),(.44,.84),(.42,1.00),(.30,1.10),(.14,1.08),(.06,.96),(.08,.80),(-.02,.70),(-.24,.68),(-.46,.80),(-.52,.70),(-.48,.52)],3),0,.18,D)
    plate(p,smooth([(.40,.96),(.58,.93),(.62,.88),(.55,.83),(.41,.84)],3),0,.13,O)
    for s in (-1,1):
        plate(p,smooth([(-.30,.60),(-.08,.63),(.08,.56),(-.04,.46),(-.22,.47)],3),s*.10,.03,Y); p.disc(.31,.98,0,.032,s*.093-.006,s*.093+.006,K,10); p.disc(.32,.993,0,.011,s*.099-.004,s*.099+.004,W,8)
        p.rod((.16,s*.15,.82),(.16,s*.27,.82),.033,B,8); p.rod((.05,0,.43),(.05,s*.24,.43),.022,K,8); p.b(.05,s*.21,.445,.12,.10,.03,B)
    p.b(-.14,0,.70,.32,.26,.07,B); p.b(-.28,0,.755,.06,.24,.10,B); p.rod((.16,-.24,.82),(.16,.24,.82),.022,K,8)
rocker('RockHorse',horse,0); rocker('RockDuck',duck,0)

p=A('ParkFence',.0); G=p.c('#3aa981'); D=p.c('#2b8468'); C=p.c('#ffe08a')      # one bay, 1.0 long (it is stretched to fit), a post at its left end
p.rod((-.5,0,.70),(.5,0,.70),.026,G,7); p.rod((-.5,0,.17),(.5,0,.17),.022,G,7)
for i in range(4): p.rod((-.3+i*.2,0,.17),(-.3+i*.2,0,.70),.013,G,5)
p.finish()
p=A('ParkPost',.0); G=p.c('#2b8468'); C=p.c('#ffd257'); K=p.c('#39415e'); p.pot([(.075,0),(.07,.05),(.046,.07),(.046,.80)],9,G); p.pot([(.058,.79),(.058,.82)],9,K); ball(p,0,0,.875,.066,C,10); p.finish()

p=A('ParkClock',.012); G=p.c('#2b8468'); C=p.c('#fff3cf',True); Y=p.c(SUN); K=p.c(INK,line=False); W=p.c(CREAM); WO=p.c(WL); WD_=p.c(WDK); R=p.c(RED)      # 3.7 high, sign and clock look to -y (and the clock to +y)
p.pot([(.17,0),(.16,.09),(.085,.14),(.06,.40),(.05,3.05)],10,G); p.pot([(.075,.40),(.075,.46)],10,Y)
p.disc(0,3.38,0,.36,-.09,.09,G,28); p.disc(0,3.38,.30,.39,-.115,.115,Y,28)
for s in (-1,1):
    f=sorted((s*.092,s*.100)); p.disc(0,3.38,0,.30,f[0],f[1],C,28)
    for k in range(12): a=2*pi*k/12; p.box((.25*cos(a),s*.103,3.38+.25*sin(a)),(.022 if k%3 else .035,.008,.022 if k%3 else .035),K,fine=True)
    p.bar((0,s*.108,3.38),(s*-.10,s*.108,3.50),.026,.008,K,out=(0,1,0)); p.bar((0,s*.112,3.38),(s*-.02,s*.112,3.60),.018,.008,K,out=(0,1,0)); p.disc(0,3.38,0,.028,min(s*.10,s*.122),max(s*.10,s*.122),R,10)
ball(p,0,0,3.82,.06,R)
p.b(0,-.075,2.62,1.56,.06,.34,WO); 
for z in (2.44,2.80): p.b(0,-.075,z,1.64,.09,.05,WD_)
for x in (-.80,.80): p.b(x,-.075,2.62,.06,.09,.41,WD_)
p.finish()

# ================================================================ the shrine's water basin (0 = the middle of the basin, its front to -y)
p=A('Temizuya',.016); S=p.c('#aeb6c4'); S2=p.c('#949db0'); V_=p.c('#e0523f'); V2=p.c('#b93a34'); K=p.c('#39415e'); T=p.c('#3f7f9e'); T2=p.c('#5fa3bd'); BA=p.c('#a9c25a'); BA2=p.c('#7f9a3c'); WO=p.c(WL); W=p.c('#ffffff'); RO=p.c('#ecd59a'); G=p.c(YE); DK=p.c('#3d6f86',line=False)
p.b(0,0,.03,2.06,1.42,.06,S2)
rr=lambda hx,hy,r,z:[(sx*(hx-r)+r*cos(a),sy*(hy-r)+r*sin(a),z) for sx,sy,a0 in ((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)) for a in (math.radians(a0+t) for t in (0,45,90))]
p.loft([rr(.62,.33,.07,.05),rr(.66,.37,.08,.14),rr(.70,.40,.09,.50),rr(.70,.40,.09,.70),rr(.56,.27,.06,.70),rr(.54,.25,.06,.42)],S)      # hollowed out of one block; the water (the game's own, moving) at .63
p.loft([rr(.543,.253,.06,.425),rr(.542,.252,.06,.44)],DK,fine=True)
for x in (-.45,-.1,.3): p.b(x,-.402,.28+.1*(x>0),.16,.008,.014,S2,True)
for x in (-1,1):
    for y in (-1,1):
        f=lambda k,x=x,y=y:(x*(.90-.05*k),y*(.60-.05*k),2.48*k); p.pot([(.12,.05),(.11,.17),(.085,.20)],10,S2,x*.90,y*.60); p.rod(f(.06),f(1),.062,V_,10); p.rod(f(.075),f(.13),.068,K,10)
for y in (-1,1): p.b(0,y*.555,2.28,2.16,.075,.11,V_); p.b(0,y*.55,2.46,2.24,.10,.09,V2)
for x in (-1,1): p.b(x*.853,0,2.18,.075,1.46,.10,V_); p.b(x*1.115,-.555,2.28,.02,.085,.12,G,True); p.b(x*1.115,.555,2.28,.02,.085,.12,G,True)
# the roof: two curved slopes along x, their ends turned up
sl=[(0,3.10),(.25,2.86),(.52,2.68),(.80,2.56),(1.02,2.52)]; up=lambda x:.11*abs(x/1.36)**3
xs=[-1.36+2.72*i/14 for i in range(15)]
p.loft([[(x,-y,z+up(x)) for y,z in sl[::-1]]+[(x,y,z+up(x)) for y,z in sl[1:]]+[(x,y,z-.075+up(x)) for y,z in sl[::-1]]+[(x,-y,z-.075+up(x)) for y,z in sl[1:]] for x in xs],T,fine=True)
for i in range(16):
    x=-1.30+2.60*i/15
    for s in (-1,1):
        q=[V((x,s*y,z+up(x)+.012)) for y,z in sl]
        for a,b in zip(q,q[1:]): p.rod(a,b,.034,T2,6)
        p.rod(q[-1]+V((0,-s*.01,0)),q[-1]+V((0,s*.035,-.005)),.046,T,8)
rg=[(-1.42,3.27),(-1.2,3.205),(-.7,3.165),(0,3.155),(.7,3.165),(1.2,3.205),(1.42,3.27)]
p.loft([[(x,-.085,z-.08),(x,.085,z-.08),(x,.065,z+.06),(x,-.065,z+.06)] for x,z in rg],T)
for x in (-1,1):
    p.rod((x*1.405,0,3.27),(x*1.45,0,3.28),.10,G,12)
    for s in (-1,1):      # boards along the gable
        q=[V((x*1.33,s*y,z-.065+up(1.33))) for y,z in sl]
        for a,b in zip(q,q[1:]): p.bar(a,b,.045,.13,V_,out=(0,0,1))
    p.loft([[(x*1.10,-.62,2.50),(x*1.10,.62,2.50),(x*1.10,.24,2.80),(x*1.10,0,3.0),(x*1.10,-.24,2.80)],[(x*1.07,-.62,2.50),(x*1.07,.62,2.50),(x*1.07,.24,2.80),(x*1.07,0,3.0),(x*1.07,-.24,2.80)]],p.c(CREAM),fine=True)
# the rope with its paper across the front
ro=[(x,-.62,2.20-.13*(1-(x/.80)**2)) for x in [-.80+.16*i for i in range(11)]]
for i,(a,b) in enumerate(zip(ro,ro[1:])): p.rod(a,b,.038+.012*(i in (3,4,5,6)),RO,8)
for x in (-.48,0,.48):
    z=2.04-.0-.13*(1-(x/.8)**2)+.13; q=[(0,0),(.07,-.02),(.07,-.11),(-.01,-.09),(.05,-.12),(.05,-.21),(-.03,-.19),(.03,-.22),(.03,-.32),(-.05,-.29),(-.05,-.17),(-.02,-.18),(-.02,-.08),(0,-.08)]
    plate(p,[(x+a-.01,z+b) for a,b in q],-.635,.008,W,True)
# the bamboo the water comes out of
p.pot([(.052,.05),(.052,1.22)],10,BA2,-.36,.47); p.pot([(.062,1.20),(.062,1.24)],10,BA,-.36,.47)
for z in (.35,.65,.95): p.pot([(.060,z),(.060,z+.03)],10,BA,-.36,.47)
p.rod((-.36,.55,1.12),(-.36,.06,1.03),.040,BA,10); p.rod((-.36,.061,1.0302),(-.36,.055,1.029),.029,K,10); p.rod((-.36,.30,1.074),(-.36,.27,1.0685),.047,BA2,10)
# the rack over the basin with three ladles
for y in (-.21,.21): p.rod((-.14,y,.735),(.72,y,.735),.022,BA,8)
for x in (.0,.52): p.rod((x+.05,-.34,.722),(x+.05,.34,.722),.018,BA2,8)
for x,o in ((.05,0),(.27,.03),(.49,-.02)):
    p.rod((x,-.50+o,.775),(x+.015,.12+o,.775),.012,WO,6); p.pot([(.050,.725),(.062,.74),(.062,.83),(.050,.83),(.048,.75)],12,WO,x+.017,.16+o,True); p.pot([(.064,.795),(.064,.81)],12,p.c(WD),x+.017,.16+o,True)
p.finish()

# ================================================================ the awnings: 0 = on the wall, at the height of the case; the cloth comes out to -y
C0=[(-.10,.02),(-.45,-.115),(-.85,-.265),(-1.30,-.42)]      # a cloth pulled out of its case, hardly sagging
def awning_bits(p,x0,x1,n):
    T=p.c('#ffffff',tint=True); D=p.c('#a9a2bd',tint=True); H=p.c('#fffaf0'); K=p.c('#4a5478'); Q=p.c('#dcd6e4',line=False,tint=True); xs=[x0+(x1-x0)*i/n for i in range(n+1)]
    def sheet(sec,c,wavy=False):      # open at both ends: the next length goes on without a line
        p.loft([sec(x) for x in (xs if wavy else (x0,x1))],c,cap=False,fine=True)
    sheet(lambda x:[(x,y,z) for y,z in C0]+[(x,y+.004,z-.014) for y,z in C0[::-1]],T)
    sheet(lambda x:[(x,y+.004,z-.015) for y,z in C0]+[(x,y+.006,z-.024) for y,z in C0[::-1]],D)
    sheet(lambda x:[(x,-.18,.10),(x,-.03,.13),(x,0,.13),(x,0,-.07),(x,-.15,-.07),(x,-.19,-.02)],H)                # the case
    sheet(lambda x:[(x,-1.31+.040*cos(a),-.435+.040*sin(a)) for a in (2*pi*k/8 for k in range(8))],K)            # the bar at the front
    w=lambda x,k:.022*sin(2*pi*2*x)*k      # the piece that hangs down, a little wavy (two waves a length, so the lengths fit)
    val=lambda z0,z1,o,k0,k1:(lambda x:[(x,-1.350-o+w(x,k0),z0),(x,-1.350-o+w(x,k1),z1),(x,-1.336+o+w(x,k1),z1),(x,-1.336+o+w(x,k0),z0)])
    sheet(val(-.41,-.62,0,.15,.75),T,True); sheet(val(-.62,-.665,.002,.75,.88),H,True); sheet(val(-.665,-.71,0,.88,1.),T,True)
    for x in (x0+(x1-x0)*.25,x0+(x1-x0)*.75):      # the seams of the cloth
        for (a,b),(c,d) in zip(C0,C0[1:]): p.bar((x,a,b+.001),(x,c,d+.001),.016,.006,Q,out=(0,-.35,1))
p=A('AwningMid',.0); awning_bits(p,-.5,.5,12); p.finish()
p=A('AwningEnd',.006); H=p.c('#fffaf0'); K=p.c('#4a5478'); J=p.c('#8d97ad')      # what holds it: at both ends, and in the middle of a long one
p.loft([[(x,-.195,.11),(x,-.03,.142),(x,.0,.142),(x,.0,-.082),(x,-.16,-.082),(x,-.205,-.02)] for x in (-.022,.022)],H)
a,b,c=V((0,-.12,-.10)),V((0,-.74,-.40)),V((0,-1.29,-.455)); p.bar(a,b,.036,.05,K,out=(0,0,1)); p.bar(b,c,.030,.042,K,out=(0,0,1)); p.rod((-.032,*b.yz),(.032,*b.yz),.045,J,10); p.rod((-.03,*a.yz),(.03,*a.yz),.04,J,10)
p.rod((-.026,-1.31,-.435),(.026,-1.31,-.435),.050,J,10); p.finish()
