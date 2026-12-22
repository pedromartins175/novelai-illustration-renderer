import sys,math,random; sys.path.insert(0,'.')
from anime import *
OUT='out'
class A(Anime):
    """short names; fr() = something on the front (y is how far out it stands)"""
    def __init__(s,n,bevel=.012): super().__init__(n,OUT,bevel); s._c={}
    def c(s,h,glow=False,line=True,tint=False):
        k=(h,glow,line,tint)
        if k not in s._c: s._c[k]=s.colour(h,glow,line and not glow,.35,tint)
        return s._c[k]
    def b(s,x,y,z,w,d,h,c,fine=False,rot=0): s.box((x,y,z),(w,d,h),c,rot,fine=fine)      # middle, size (w x, d y, h z)
    def fr(s,x,z,w,h,c,y,t=.012): s.box((x,y-t/2,z),(w,t,h),c,fine=True)
    def rod(s,p,q,r,c,n=8,r2=None):
        p,q=V(p),V(q); d=(q-p).normalized(); u=d.orthogonal().normalized(); w=d.cross(u); r2=r if r2 is None else r2
        s.loft([[e+(u*math.cos(2*math.pi*k/n)+w*math.sin(2*math.pi*k/n))*rr for k in range(n)] for e,rr in ((p,r),(q,r2))],c,fine=True)
    def disc(s,cx,cz,r0,r1,y0,y1,m,n=20):
        g=lambda r,y:[(cx+r*math.cos(2*math.pi*k/n),y,cz+r*math.sin(2*math.pi*k/n)) for k in range(n)]
        if r0<=0: s.loft([g(r1,y1),g(r1,y0)],m,fine=True)
        else: s.loft([g(r1,y1),g(r1,y0),g(r0,y0),g(r0,y1)],m,loop=True,fine=True)
    def pot(s,prof,n,c,x=0,y=0,fine=False): s.lathe(prof,n,c,(x,y),fine=fine)
    def tube(s,pts,r,c,n=6):
        for a,b in zip(pts,pts[1:]): s.rod(a,b,r,c,n)
INK='#2a2f45'; WH='#f7f5ec'; GR='#cfd6e4'; ST='#8d97ad'; WD='#b98a5e'; WL='#e0bd8a'; WDK='#7d5a44'; YE='#ffd257'; RE='#e2585c'; BL='#4f8ad6'; MI='#54b39c'; PI_='#f2a0b8'
PAL=[RE,YE,BL,MI,'#a583dd','#f08f55',WH]

# ---------------------------------------------------------------- lot 2: the street's ironwork, bins, crates
p=A('Lamp',.0); K=p.c('#39415e'); L=p.c('#ffffff',True,tint=True); M=p.c(ST)      # 5.4 m; the arm goes to +x 1.1
p.pot([(.17,0),(.17,.10),(.11,.16),(.10,.75),(.065,.85),(.055,5.4)],8,K); p.pot([(.115,.62),(.115,.70)],8,M); p.pot([(.075,3.0),(.075,3.06)],8,M)
p.tube([(0,0,5.05),(.12,0,5.32),(.38,0,5.42),(.80,0,5.42)],.04,K); p.b(1.08,0,5.40,.74,.30,.10,K); p.b(1.08,0,5.335,.62,.22,.04,L,True)
p.pot([(.07,5.4),(.03,5.47)],8,K); p.finish()
p=A('UtilityPole',.0); C=p.c('#a9aeb9'); K=p.c('#39415e'); G=p.c('#7f8fa8'); W=p.c(WH); Y=p.c(YE); B=p.c(INK)         # wires hang at 7.5, across x
p.pot([(.17,0),(.13,8.2)],10,C); 
for i in range(6): p.pot([(.176-.001*i,.45+i*.22),(.175-.001*i,.45+i*.22+.11)],10,Y if i%2==0 else B,fine=True)
for z,w in ((7.35,1.7),(6.75,1.3)):
    p.b(0,-.13,z,w,.09,.09,K)
    for x in (-.65,0,.65) if w>1.5 else (-.5,.5): p.pot([(.045,z+.04),(.06,z+.07),(.035,z+.10),(.055,z+.13),(.02,z+.16)],8,W,x,-.13,fine=True)
p.pot([(.05,5.35),(.24,5.40),(.24,6.05),(.05,6.12)],12,G,0,-.40); p.b(0,-.2,5.7,.12,.14,.5,K)
for x in (-.1,.1): p.pot([(.03,6.08),(.045,6.13),(.02,6.2)],6,W,x,-.40,fine=True)
p.b(0,-.20,3.0,.30,.16,.46,G); p.fr(0,3.05,.2,.05,W,-.28)
for i in range(9): x=.24*(1 if i%2 else -1); p.rod((x*.5,0,2.2+i*.42),(x,0,2.2+i*.42),.013,K,5)
p.finish()
p=A('Lantern',.0); T=p.c('#ffffff',True,tint=True); D=p.c('#c9c2c2',True,tint=True); K=p.c(INK)                       # .26 wide, .38 high, middle at 0
n=7; prof=[]
for i in range(n+1): t=i/n; prof.append((.075+.075*math.sin(math.pi*t)**.6,-.15+.30*t))
for i in range(n): p.pot([prof[i],prof[i+1]],10,T if i%2 else D,fine=True)
p.pot([(.08,.145),(.08,.18)],10,K); p.pot([(.08,-.18),(.08,-.145)],10,K); p.rod((0,0,-.18),(0,0,-.27),.012,p.c(RE),5); p.rod((0,0,.18),(0,0,.25),.006,K,4); p.finish()
p=A('BoardStand',.008); W=p.c(WD); F=p.c('#ffffff',True,tint=True); T=p.c('#7d7d92',line=False,tint=True)
for s in (-1,1):
    q=lambda x,z,o: (x,s*(.20-.17*z/.98+o),z)
    for x in (-.27,.27): p.loft([[q(x-.02,0,-.012),q(x+.02,0,-.012),q(x+.02,0,.012),q(x-.02,0,.012)],[q(x-.02,.98,-.012),q(x+.02,.98,-.012),q(x+.02,.98,.012),q(x-.02,.98,.012)]],W)
    pl=lambda x0,x1,z0,z1,o0,o1,m: p.loft([[q(x0,z0,o0),q(x1,z0,o0),q(x1,z0,o1),q(x0,z0,o1)],[q(x0,z1,o0),q(x1,z1,o0),q(x1,z1,o1),q(x0,z1,o1)]],m,fine=True)
    pl(-.25,.25,.16,.92,-.008,.008,F)
    pl(-.17,.17,.76,.84,.008,.013,T)
    for i in range(4): pl(-.17,.02+.04*(i%2),.62-i*.11,.655-i*.11,.008,.012,T); pl(.10,.17,.62-i*.11,.655-i*.11,.008,.012,T)
    pl(-.27,.27,.92,.97,-.014,.014,W); pl(-.27,.27,.12,.16,-.014,.014,W)
p.finish()
p=A('BannerPole',.0); K=p.c(ST); W=p.c('#ffffff',tint=True); N=p.c(WH,line=False); H=p.c('#39415e')                      # the cloth goes to +x
p.pot([(.20,0),(.17,.12),(.05,.16)],10,H); p.rod((0,0,.1),(0,0,2.6),.018,K); p.rod((-.02,0,2.55),(.50,0,2.55),.011,K,6)
pts=[(.03+.44*i/8,.022*math.sin(i*.95)*(i/8+.3)) for i in range(9)]
p.loft([[(x,y+o,z) for x,y in pts for o in (0,)]+[(x,y+.008,z) for x,y in pts[::-1]] for z in (.92,2.53)],W,fine=True)
for i in range(4):
    for s in (-1,1): p.box((.25,.012+.004-s*.022,2.24-i*.35),(.20,.006,.20),N,fine=True)
p.finish()
p=A('BinPair',.018)
for i,(c,l) in enumerate(((BL,GR),(MI,GR))):
    x=-.36+i*.72; B=p.c(c); D=p.c(INK); W=p.c(WH); p.b(x,0,.46,.62,.52,.80,B); p.b(x,0,.05,.54,.46,.08,D); p.b(x,0,.885,.66,.56,.07,W); p.b(x,-.02,.93,.40,.36,.03,W)
    p.disc(x,.68,0,.10,-.275,-.262,D); p.disc(x,.68,.10,.125,-.285,-.262,W); p.fr(x,.36,.30,.20,W,-.262); p.fr(x,.36,.14 if i else .08,.10,B,-.274,.006)
p.finish()
p=A('Bin',.0); T=p.c('#ffffff',tint=True); K=p.c('#39415e'); G=p.c(ST)
p.pot([(.29,0),(.34,.92)],14,T); 
for z in (.3,.62): p.pot([(.312+z*.05,z),(.312+z*.05,z+.045)],14,T)
p.pot([(.375,.92),(.375,.965),(.30,1.03),(.05,1.06)],14,K); p.tube([(-.09,0,1.05),(-.07,0,1.11),(.07,0,1.11),(.09,0,1.05)],.014,G); p.finish()
p=A('CrateWood',.012); W=p.c(WL); F=p.c(WD); D=p.c(WDK,line=False)       # a cube of exactly 1: it is stood on
p.b(0,0,.5,.94,.94,.96,D)
for i in range(5):
    z=.1+i*.2
    for s in (-1,1): p.b(0,s*.475,z,.96,.03,.172,W); p.b(s*.475,0,z,.03,.96,.172,W)
    p.b(-.4+i*.2,0,.982,.176,.96,.036,W)
for x in (-1,1):
    for y in (-1,1): p.b(x*.445,y*.445,.5,.11,.11,1.0,F)
for s in (-1,1):
    for z in (.055,.945): p.b(0,s*.485,z,.80,.03,.10,F); p.b(s*.485,0,z,.03,.80,.10,F)
    p.bar((-.40,s*.492,.12),(.40,s*.492,.88),.10,.016,F,out=(0,1,0))
p.finish()
p=A('CrateBeer',.010); T=p.c('#ffffff',tint=True); D=p.c('#b9b9c4',tint=True); W=p.c(WH); G=p.c('#4f7f63'); C=p.c(YE)
p.b(0,0,.02,.54,.39,.04,T)
for s in (-1,1):
    for z,h in ((.09,.10),(.265,.07)): p.b(0,s*.185,z,.55,.025,h,T); p.b(s*.265,0,z,.025,.40,h,T)
    for x in (-.262,0,.262): p.b(x,s*.185,.15,.03,.024,.26,T)
p.b(0,0,.10,.50,.35,.14,D); p.fr(0,.09,.24,.06,W,-.198)
for i in range(4):
    for j in range(3): p.pot([(.045,.16),(.045,.22),(.018,.285),(.018,.31)],7,G,-.19+i*.127,-.12+j*.12,fine=True); p.pot([(.022,.31),(.022,.325)],6,C,-.19+i*.127,-.12+j*.12,fine=True)
p.finish()
p=A('GasBottle',.0); G=p.c('#c3c9d6'); K=p.c('#39415e'); R=p.c(RE); p.pot([(.14,0),(.17,.05),(.17,1.12),(.12,1.24),(.05,1.28)],12,G); p.pot([(.173,.72),(.173,.84)],12,R,fine=True); p.pot([(.05,1.28),(.05,1.36)],8,K)
p.pot([(.11,1.33),(.11,1.40)],8,R); p.pot([(.175,0),(.175,.06)],12,K); p.finish()
p=A('CardBox',.008); C=p.c('#d3a673'); D=p.c('#e6c496'); T=p.c('#c08a55'); p.b(0,0,.19,.60,.45,.38,C); p.b(0,0,.382,.60,.07,.008,D,True); p.fr(0,.32,.07,.12,D,-.225,.005); p.fr(.17,.13,.14,.09,p.c(WH),-.225,.005); p.fr(-.17,.12,.09,.09,T,-.225,.005); p.finish()
p=A('Bicycle',.0); F=p.c('#ffffff',tint=True); K=p.c(INK); S=p.c(GR); B=p.c(WD); BK=p.c(WL)     # runs along x, 1.72 long
R=.33; A0=(-.56,0,R+.02); B0=(.56,0,R+.02)
for x,_,z in (A0,B0):
    p.disc(x,z,R-.035,R+.02,-.022,.022,K,22); p.disc(x,z,R-.055,R-.035,-.014,.014,S,22)
    for k in range(8): a=math.pi*k/8; p.rod((x-math.cos(a)*(R-.04),0,z-math.sin(a)*(R-.04)),(x+math.cos(a)*(R-.04),0,z+math.sin(a)*(R-.04)),.0035,S,4)
    p.disc(x,z,0,.035,-.05,.05,S,8)
    a=[(x+(R+.05)*math.cos(t),0,z+(R+.05)*math.sin(t)) for t in (math.radians(20+i*20) for i in range(8))]; p.strip([(q[0],q[2]) for q in a],.06,.012,F)
crank=(-.08,0,.30); seat=(-.22,0,.80); head=(.36,0,.86)
for a,b,r in ((crank,seat,.02),(crank,(.40,0,.70),.024),((-.17,0,.62),(.38,0,.78),.02),((.42,0,.62),(.33,0,.98),.022)): p.rod(a,b,r,F)
for s in (-1,1): p.rod((A0[0],s*.05,A0[2]),(crank[0],s*.03,crank[2]),.012,F,6); p.rod((A0[0],s*.05,A0[2]),(-.19,s*.03,.70),.011,F,6); p.rod((B0[0],s*.05,B0[2]),(.42,s*.03,.64),.014,F,6)
p.rod(seat,(-.24,0,.88),.014,S); p.loft([[(-.36,-.09,.90),(-.36,.09,.90),(-.36,.09,.95),(-.36,-.09,.95)],[(-.22,-.08,.895),(-.22,.08,.895),(-.22,.08,.94),(-.22,-.08,.94)],[(-.06,-.02,.90),(-.06,.02,.90),(-.06,.02,.93),(-.06,-.02,.93)]],B)
for s in (-1,1): p.tube([(.33,0,1.0),(.34,s*.12,1.05),(.28,s*.24,1.04),(.14,s*.27,1.0)],.012,S,6); p.rod((.20,s*.262,1.02),(.09,s*.275,.985),.02,B,6)
p.loft([[(.42,-.13,.76),(.42,.13,.76),(.62,.13,.76),(.62,-.13,.76)],[(.39,-.17,.98),(.39,.17,.98),(.67,.17,.98),(.67,-.17,.98)]],BK); p.loft([[(.415,-.145,.981),(.415,.145,.981),(.645,.145,.981),(.645,-.145,.981)],[(.415,-.145,.985),(.415,.145,.985),(.645,.145,.985),(.645,-.145,.985)]],p.c(WDK,line=False),fine=True)
for z in (.83,.90): t=(z-.76)/.22; p.loft([[(.42-.03*t-.006,-.13-.04*t-.006,z),(.42-.03*t-.006,.13+.04*t+.006,z),(.62+.05*t+.006,.13+.04*t+.006,z),(.62+.05*t+.006,-.13-.04*t-.006,z)],[(.42-.03*t-.006,-.13-.04*t-.006,z+.014),(.42-.03*t-.006,.13+.04*t+.006,z+.014),(.62+.05*t+.006,.13+.04*t+.006,z+.014),(.62+.05*t+.006,-.13-.04*t-.006,z+.014)]],p.c(WD,line=False),fine=True)
p.disc(-.08,.30,.05,.085,-.045,-.03,S,14); p.rod((-.08,-.05,.30),(-.02,-.06,.15),.011,S,6); p.b(-.02,-.10,.15,.09,.08,.02,K,True); p.rod((-.08,.05,.30),(-.14,.06,.45),.011,S,6); p.b(-.14,.10,.45,.09,.08,.02,K,True)
p.b(-.64,0,.76,.36,.13,.016,S,True); p.rod((A0[0],0,A0[2]),(-.66,0,.755),.009,S,5); p.b(-.95+.10,0,.62,.02,.06,.05,p.c(RE),True); p.rod((-.52,.06,.33),(-.42,.24,.012),.011,S,5); p.finish()
p=A('Bench',.012); W=p.c(WL); K=p.c('#39415e')          # 1.8 wide, seat top .47, back at +y
for i in range(3): p.b(0,-.155+i*.15,.45,1.8,.13,.04,W)
for z in (.64,.80): p.b(0,.235,z,1.8,.035,.13,W)
for x in (-.72,.72): p.b(x,-.16,.215,.05,.05,.43,K); p.b(x,.18,.215,.05,.05,.43,K); p.b(x,0,.41,.05,.42,.04,K); p.bar((x,.19,.40),(x,.265,.88),.05,.04,K,out=(0,1,0))
p.finish()
p=A('ParkLamp',.0); K=p.c('#3f6f66'); L=p.c('#fff1cf',True); p.pot([(.20,0),(.18,.12),(.09,.2),(.075,.9),(.055,1.0),(.05,3.75),(.11,3.82),(.11,3.88)],8,K); p.pot([(.12,3.88),(.24,4.0),(.26,4.12),(.17,4.28)],12,L,fine=True); p.pot([(.30,4.25),(.10,4.40),(.03,4.52)],12,K); p.finish()
