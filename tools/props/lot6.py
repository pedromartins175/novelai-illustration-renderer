"""lot 6: inside the protagonist's house. Fronts look to -y; what hangs on a wall has the wall at y = 0"""
import sys; sys.path.insert(0,'.')
exec(open('lot5.py').read().split('VER,VED,INKB')[0])
exec('def soft'+open('lot3.py').read().split('def soft')[1].split("p=A('Chair'")[0])
OAK,OAK2,OAK3,CREAM,VIO,VIO2,LAV,TEAL,NIGHT='#dba873','#b9804f','#7d5a44','#fff6e4','#8a6fd6','#6a52b0','#cdbdf2','#4fb3a8','#39415e'
def rrect(hx,hy,r,z,cx=0,cy=0,n=4): return [(cx+sx*(hx-r)+r*cos(a),cy+sy*(hy-r)+r*sin(a),z) for sx,sy,a0 in ((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)) for a in (math.radians(a0+90*t/n) for t in range(n+1))]
def star(p,x,z,r,y,c,t=.01): plate(p,[(x+(r if k%2==0 else r*.45)*cos(pi/2+pi*k/5),z+(r if k%2==0 else r*.45)*sin(pi/2+pi*k/5)) for k in range(10)],y,t,c,True)
def leafy(p,x,y,z,r,n,seed,hang=0.):
    """a small plant: leaves on a round, or hanging over the edge"""
    rnd=random.Random(seed); cs=[hexc(c) for c in ('#2f7d5a','#4aa06a','#8ccf7a')]
    for i in range(n):
        a=rnd.random()*6.28; h=rnd.random(); d=V((cos(a),sin(a),.3+h)); q=V((x,y,z))+V((cos(a)*r*(.3+.7*h),sin(a)*r*(.3+.7*h),r*(.2+h*.9)))
        p.leaf(q,d,r*.42,cs[int(h*2.99)],rnd.random()*6.3,d)
    for j in range(int(hang*10)):
        a=-pi/2+rnd.uniform(-1.2,1.2); L=hang*rnd.uniform(.5,1.); 
        for k in range(int(L/.05)): q=V((x+cos(a)*r*(1+.05*k),y+sin(a)*r*(1.0+.03*k),z+.02-k*.05)); p.leaf(q,(cos(a),sin(a),.2),.034,cs[(k+j)%3],rnd.random()*6.3,(cos(a),sin(a),.4))
POTS=['#e8806a','#fff6e4','#8a6fd6','#4fb3a8']
def pot(p,x,y,z,r,c,plant=.0,seed=1,hang=0.): p.pot([(r*.72,z),(r,z+r*1.5),(r*1.1,z+r*1.5),(r*1.1,z+r*1.8)],12,p.c(c),x,y); p.pot([(r*.95,z+r*1.7),(r*.95,z+r*1.72)],12,p.c('#6b4636',line=False),x,y,True); plant and leafy(p,x,y,z+r*1.7,plant,int(26+plant*120),seed,hang)
BK=['#e8655f','#4f8ad6','#54b39c','#ffc93c','#8a6fd6','#fff6e4','#f08f55','#39415e','#f2a0b8']
def books(p,x0,x1,z,y,d,seed,hmax=.26,upto=1.):
    rnd=random.Random(seed); x=x0; end=x0+(x1-x0)*upto; last=None
    while x<end-.03:
        w=rnd.uniform(.026,.050); h=hmax*rnd.uniform(.72,1.); c=rnd.choice([b for b in BK if b!=last]); last=c; p.b(x+w/2,y,z+h/2,w-.003,d*rnd.uniform(.86,1.),h,p.c(c),True)
        if w>.034: p.fr(x+w/2,z+h*.78,w*.62,h*.10,p.c('#fff6e4' if c!='#fff6e4' else '#e8655f',line=False),y-d/2+.002,.006)
        x+=w
    return x

# ---------------------------------------------------------------- the kitchen: 3.2 along x; the wall at +y .33. The hob and sink of kitchen_top lie on it at .90
p=A('HomeKitchen',.012); O=p.c(OAK); O2=p.c(OAK2); W=p.c(CREAM); T=p.c(TEAL); T2=p.c('#3d9489'); K=p.c(NIGHT); G=p.c(YE); S=p.c(GR); ST_=p.c('#e9e4f2'); TI=[p.c(c,line=False) for c in ('#fbfaf4','#e4f1ee','#c5e5df')]
p.b(0,.03,.05,3.12,.52,.10,K); p.b(0,.02,.48,3.18,.60,.78,T); p.b(0,.01,.885,3.26,.68,.045,ST_)
for i,(x,w) in enumerate(((-1.30,.54),(-.72,.54),(-.14,.54),(.44,.54),(1.02,.54),(1.44,.24))):
    if i==1:      # the oven under the hob
        p.fr(x,.47,w,.70,K,-.28,.03); p.fr(x,.44,w-.12,.34,p.c('#ffb866',True),-.31,.012); p.fr(x,.70,w-.10,.10,S,-.31,.012); [p.disc(x-.15+k*.10,.70,0,.022,-.345,-.322,K,10) for k in range(4)]; p.rod((x-.19,-.345,.64),(x+.19,-.345,.64),.012,S,7); continue
    for z,h in (((.27,.38),(.66,.28)) if i==2 else ((.47,.70),)):
        p.fr(x,z,w,h,W if i%2 else T,-.28,.026); p.fr(x,z,w-.10,h-.10,p.c('#f3e8d2') if i%2 else T2,-.306,.006); 
        if i==2: p.rod((x-.07,-.33,z+h*.30),(x+.07,-.33,z+h*.30),.011,G,7)
        elif w>.3: sx=-1 if i in (0,3) else 1; p.rod((x-sx*.19,-.33,z+.14),(x-sx*.19,-.33,z+.26),.011,G,7)
p.b(-.72,.325,1.22,3.2-1.44,.012,.62,p.c('#cfe0dd',line=False),True) if 0 else None
p.b(0,.335,1.23,3.2,.014,.64,p.c('#a9c9c4',line=False),True); rnd=random.Random(4)
for j in range(5):
    for i in range(16): w=3.2/16; off=.5*w if j%2 else 0; x=-1.6+w*(i+.5)+off; x<1.6 and p.b(x-(.0 if x<1.5 or not off else 0),.327,.975+j*.126,min(w,2*(1.6-x))-.012,.012,.114,rnd.choice(TI),True)
# on the counter at the back: jars, a kettle, a rice cooker, a plant, a rail with ladles
for i,c in enumerate(('#e8655f','#ffc93c','#54b39c')): x=.98+i*.0; 
for i,(h,c) in enumerate(((.17,'#f4d9a8'),(.13,'#e59a6a'),(.10,'#a9c97a'))): x=-.42+i*.12; p.pot([(.048,.91),(.050,.92),(.050,.91+h)],12,p.c(c),x,.24,True); p.pot([(.053,.91+h),(.053,.935+h),(.02,.95+h)],12,p.c(OAK2),x,.24,True)
R_=p.c('#fbfaf4'); p.pot([(.12,.91),(.155,.94),(.165,1.04),(.150,1.11),(.09,1.135)],16,R_,1.33,.12); p.pot([(.166,1.05),(.166,1.066)],16,p.c('#e8655f'),1.33,.12,True); p.fr(1.33,.985,.13,.06,K,-.030,.012); p.fr(1.33,.99,.05,.025,p.c('#8ff0b0',True),-.040,.006); p.pot([(.022,1.13),(.026,1.16),(.01,1.175)],8,K,1.33,.12)
p.rod((-.55,.30,1.47),(.95,.30,1.47),.012,G,7)
for i,(L,k) in enumerate(((.22,0),(.25,1),(.20,2),(.24,0))):
    x=-.40+i*.16; p.rod((x,.295,1.46),(x,.295,1.46-L),.008,S if k else O2,6); z=1.46-L
    if k==0: egg(p,(x,.29,z-.03),(.036,.018,.045),O2,9,6)
    elif k==1: p.pot([(.0,z-.05),(.045,z-.03),(.055,z)],10,S,x,.28,True)
    else: p.b(x,.29,z-.035,.075,.010,.09,S,True)
p.b(.50,.285,1.33,.15,.02,.24,p.c('#f2a0b8'),True); p.b(.50,.273,1.29,.15,.006,.03,W,True)      # a towel
pot(p,1.50,.20,.908,.055,POTS[0],.11,3); p.finish()
p=A('HomeCupboards',.012); O=p.c(OAK); O2=p.c(OAK2); W=p.c(CREAM); T=p.c(TEAL); T2=p.c('#3d9489'); G=p.c(YE); S=p.c(GR); K=p.c(NIGHT)      # over it: the wall at 0, z counted from the floor
p.b(1.16,-.17,1.93,.86,.34,.66,T); p.b(.29,-.17,1.93,.86,.34,.66,T); 
for x in (.08,.50,.95,1.37): p.fr(x,1.93,.40,.60,W,-.34,.02); p.fr(x,1.93,.30,.50,p.c('#f3e8d2'),-.36,.006); p.rod((x+(.15 if x in(.08,.95) else -.15),-.385,1.70),(x+(.15 if x in(.08,.95) else -.15),-.385,1.80),.010,G,7)
p.loft([[(-1.22,0,1.58),(-.24,0,1.58),(-.24,-.44,1.58),(-1.22,-.44,1.58)],[(-1.22,0,1.66),(-.24,0,1.66),(-.24,-.44,1.66),(-1.22,-.44,1.66)],[(-.98,0,1.96),(-.48,0,1.96),(-.48,-.26,1.96),(-.98,-.26,1.96)],[(-.98,0,2.28),(-.48,0,2.28),(-.48,-.26,2.28),(-.98,-.26,2.28)]],S); p.fr(-.73,1.62,.90,.03,K,-.44,.008); p.fr(-.73,1.578,.5,.004,p.c('#fff0c4',True),-.10,.2)
for z in (1.62,1.98): p.b(-1.42,-.13,z,.36,.26,.03,O); p.b(-1.42,-.02,z-.06,.32,.03,.08,O2)
for i,c in enumerate(('#4f8ad6','#fff6e4','#f2a0b8')): p.pot([(.026,1.636),(.036,1.65),(.036,1.71)],10,p.c(c),-1.53+i*.105,-.14); 
for k in range(4): p.pot([(.04,1.996+k*.018),(.08,2.010+k*.018)],14,p.c(('#fff6e4','#7fb4d8')[k%2]),-1.46,-.13)
pot(p,-1.32,-.13,1.996,.045,POTS[3],.09,5,.22); p.b(.30,-.17,2.30,.34,.24,.08,p.c('#d3a673')); pot(p,1.30,-.18,2.26,.07,POTS[1],.13,8,.35); p.finish()

# ---------------------------------------------------------------- the living room
p=A('Kotatsu',.012); O=p.c(OAK2); O2=p.c(OAK3); Q=p.c('#7b63cc'); Q2=p.c('#9a86e0',line=False); Q3=p.c('#ffd98a',line=False); W=p.c(CREAM)      # table top .40; the quilt 1.95 by 1.55 on the floor
R=[]
for hx,hy,r,z,w in ((.55,.42,.06,.345,0),(.60,.47,.09,.335,0),(.66,.53,.12,.27,.0),(.78,.62,.16,.12,.022),(.88,.70,.18,.055,.035),(.97,.77,.20,.040,.04),(.975,.775,.20,.012,.04)):
    q=rrect(hx,hy,r,z,n=9); out=[]
    for i,(x,y,zz) in enumerate(q): a=math.atan2(y,x); k=1+w*sin(a*14); out.append((x*k,y*k,zz+w*.25*sin(a*14)))
    R.append(out)
p.loft(R,Q)
for hx,hy,r,z in ((.725,.580,.14,.200),(.93,.735,.19,.061)):      # bands sewn round it
    a=rrect(hx-.012,hy-.012,r,z+.028 if z>.1 else z+.004,n=9); b=rrect(hx+.022,hy+.022,r,z-.016 if z>.1 else z-.000,n=9); f=lambda q:[(x*(1+.018*sin(math.atan2(y,x)*14)*(z<.1)),y*(1+.018*sin(math.atan2(y,x)*14)*(z<.1)),zz) for x,y,zz in q]
    p.loft([f(a),f(b)],Q3,cap=False,fine=True)
p.b(0,0,.375,1.16,.90,.050,O); p.b(0,0,.402,1.04,.78,.006,p.c(OAK),True)
z=.405; WL_=p.c('#c9875a'); p.pot([(.06,z),(.12,z+.05),(.125,z+.06),(.11,z+.055)],16,WL_,.28,.12)
for dx,dy,dz in ((-.045,-.02,.06),(.045,-.03,.06),(0,.05,.06),(.0,.0,.115)): egg(p,(.28+dx,.12+dy,z+dz),(.045,.045,.037),p.c('#ff9f3a'),10,6); p.b(.28+dx,.12+dy,z+dz+.037,.018,.018,.006,p.c('#4aa06a'),True,dx*9)
T=p.c('#54b39c'); egg(p,(-.22,.10,z+.065),(.080,.080,.062),T,14,8); p.pot([(.035,z+.120),(.03,z+.135),(.012,z+.140),(.016,z+.16)],10,T,-.22,.10); p.rod((-.15,.08,z+.05),(-.09,.06,z+.105),.016,T,8,.010); p.tube([(-.28,.12,z+.10),(-.325,.135,z+.14),(-.30,.13,z+.17),(-.22,.10,z+.175)],.008,O2,6)
for x,y,c in ((-.36,-.20,'#fff6e4'),(.38,-.24,'#f2a0b8')): p.pot([(.032,z),(.040,z+.012),(.044,z+.075)],12,p.c(c),x,y); p.pot([(.038,z+.060),(.038,z+.062)],12,p.c('#8fae5a',line=False),x,y,True)
p.box((.02,-.20,z+.012),(.26,.19,.022),p.c('#e8655f'),.3); p.box((.02,-.20,z+.026),(.23,.165,.006),W,.3,fine=True); p.b(-.05,.29,z+.012,.07,.17,.022,p.c(NIGHT)); [p.b(-.05,.24+k*.03,z+.025,.04,.014,.004,p.c('#ff8a7a' if k==3 else GR,line=False),True) for k in range(4)]
p.finish()
p=A('Zabuton',.0); C=p.c('#ffffff',tint=True); D=p.c('#d6cfe0',tint=True)      # a floor cushion, .58 square, .11 high
p.loft([rrect(hx,hx,r,z,n=5) for hx,r,z in ((.23,.08,.004),(.285,.09,.035),(.295,.09,.055),(.275,.09,.080),(.20,.09,.100),(.07,.05,.092))],C); p.loft([rrect(hx,hx,.09,z,n=5) for hx,z in ((.292,.050),(.303,.055),(.292,.060))],D,fine=True); p.pot([(.025,.088),(.020,.104)],8,D,fine=True)
for s in (-1,1):
    for t in (-1,1): p.rod((s*.265,t*.265,.055),(s*.325,t*.325,.030),.012,D,6,.018)
p.finish()
p=A('HomeRug',.0); A1=p.c('#f3e3c6'); B1=p.c('#4b5ca8',line=False); C1=p.c('#e8806a',line=False); D1=p.c('#fff6e4',line=False); E1=p.c('#8fb8dc',line=False)      # 3.3 by 2.5
lay=lambda hx,hy,z,c: p.loft([rrect(hx,hy,.10,z-.003),rrect(hx,hy,.10,z)],c,fine=True)
lay(1.65,1.25,.008,A1); lay(1.56,1.16,.011,B1); lay(1.42,1.02,.014,D1); lay(1.37,.97,.017,E1); 
for i in range(17): x=-1.44+i*.18; [p.loft([[(x+a,s*1.09+b,zz) for a,b in ((-.06,0),(0,-.045),(.06,0),(0,.045))] for zz in (.012,.0155)],D1 if i%2 else C1,fine=True) for s in (-1,1)]
for i in range(11): y=-.90+i*.18; [p.loft([[(s*1.49+a,y+b,zz) for a,b in ((-.045,0),(0,-.06),(.045,0),(0,.06))] for zz in (.012,.0155)],D1 if i%2 else C1,fine=True) for s in (-1,1)]
for i in range(7):
    for j in range(5):
        if (i+j)%2==0: x,y=-1.14+i*.38,-.74+j*.37; p.loft([[(x+(.075 if k%2==0 else .034)*cos(pi*k/4),y+(.075 if k%2==0 else .034)*sin(pi*k/4),zz) for k in range(8)] for zz in (.017,.0195)],D1,fine=True)
for s in (-1,1):
    for i in range(34): p.b(s*1.68,-1.19+i*.0721,.006,.07,.022,.006,A1,True)
p.finish()
p=A('ShojiScreen',.010); O=p.c(OAK2); O2=p.c(OAK3); L=p.c('#cdb88c',True)      # 4.2 long, 1.5 high, .1 thick, paper that lets the light through; four leaves standing a little in zigzag
for i in range(4):
    x0=-2.1+i*1.05; s=.035 if i%2 else -.035; q=lambda u,o,z:(x0+u,s*(1-2*u/1.05)*1.+o,z); bar_=lambda u0,z0,u1,z1,w,t,c: p.loft([[q(u0,-t,z0),q(u1,-t,z0),q(u1,t,z0),q(u0,t,z0)],[q(u0,-t,z1),q(u1,-t,z1),q(u1,t,z1),q(u0,t,z1)]],c,fine=True)
    bar_(.04,.30,1.01,1.44,0,.004,L); bar_(.0,0,.05,1.50,0,.022,O2); bar_(1.0,0,1.05,1.50,0,.022,O2); bar_(.0,1.45,1.05,1.50,0,.024,O2); bar_(.0,.06,1.05,.32,0,.014,O); bar_(0,.02,1.05,.07,0,.022,O2); bar_(0,.30,1.05,.34,0,.020,O2)
    for k in range(1,5): u=.05+.95*k/5; bar_(u-.008,.33,u+.008,1.46,0,.012,O2)
    for k in range(1,5): z=.34+1.11*k/5; bar_(.04,z-.008,1.01,z+.008,0,.012,O2)
p.finish()

p=A('HomeBooks',.010); O=p.c(OAK); O2=p.c(OAK2); BK_=p.c('#c9a27a')      # 1.5 wide, .32 deep, 1.95 high; the wall at +y .16
p.b(0,.145,.98,1.46,.02,1.90,BK_); 
for x in (-.735,0,.735): p.b(x,0,.98,.035,.32,1.94,O)
Z=(.09,.50,.88,1.24,1.60,1.94)
for z in Z: p.b(0,0,z,1.52,.33,.035,O)
p.b(0,.01,.035,1.44,.26,.07,O2)
cells=[(x,k) for k in range(5) for x in (-.70,.035)]
for n,(x,k) in enumerate(cells):
    z=Z[k]+.018
    if n in (0,1):      # baskets below
        p.pot([(.0,z)],3,O2) if 0 else p.b(x+.335,-.01,z+.14,.60,.27,.27,p.c(('#d9b07a','#c9b8ef')[n])); p.b(x+.335,-.15,z+.19,.16,.012,.05,O2,True); [p.b(x+.335,-.148,z+.05+j*.06,.58,.008,.012,p.c(('#b98a55','#a893d8')[n],line=False),True) for j in range(3)]; continue
    e=books(p,x+.01,x+.66,z,.0,.20,20+n,(.30,.30,.28,.28,.26)[k],(.95,.62,.70,.55,.98,.60,.58,.80,.40,.66)[n]); r=x+.66-e
    if r>.16:
        cx=(e+x+.66)/2+.01
        if n==3: ball(p,cx,0,z+.17,.085,p.c('#4f9fd6'),12); p.pot([(.05,z),(.045,z+.02),(.012,z+.03),(.012,z+.08)],10,p.c(YE),cx,0); [egg(p,(cx+a,-.055,z+.17+b),(.035,.035,.028),p.c('#7fc27a',line=False),7,5) for a,b in ((-.02,.03),(.03,-.03))]
        elif n==1+4: pot(p,cx,-.02,z,.05,POTS[2],.10,11,.25)
        elif n==7: p.b(cx,.02,z+.09,.13,.018,.17,p.c('#fff6e4')); p.fr(cx,z+.09,.10,.13,p.c('#8fd0ff'),.010,.006); p.fr(cx,z+.055,.10,.05,p.c('#e8806a',line=False),.004,.004)
        elif n==8: egg(p,(cx-.05,-.02,z+.07),(.075,.065,.075),p.c('#cdbdf2'),12,7); egg(p,(cx-.05,-.04,z+.165),(.062,.055,.052),p.c('#cdbdf2'),12,7); [egg(p,(cx-.05+s*.035,-.035,z+.225),(.018,.012,.045),p.c('#cdbdf2'),8,5) for s in (-1,1)]; [egg(p,(cx-.05+s*.022,-.093,z+.172),(.006,.005,.009),p.c(INK,line=False),6,4) for s in (-1,1)]; pot(p,cx+.12,.0,z,.045,POTS[1],.09,12)
        else: p.b(cx,0,z+.025,.17,.19,.05,p.c('#e8655f'),True); p.b(cx,0,z+.07,.15,.17,.04,p.c('#fff6e4'),True); p.b(cx-.01,0,z+.11,.14,.16,.035,p.c('#54b39c'),True)
pot(p,-.55,0,1.957,.075,POTS[3],.16,14,.55); p.b(.42,0,2.06,.46,.26,.20,p.c('#d3a673')); p.fr(.42,2.07,.16,.08,p.c('#fff6e4'),-.13,.006); p.finish()

# ---------------------------------------------------------------- the bed corner
p=A('HomeBed',.014); O=p.c(OAK); O2=p.c(OAK2); W=p.c('#fbf7ff'); Q=p.c(VIO); Q2=p.c('#a58fe6'); Q3=p.c('#ffe08a',line=False); Pk=p.c('#f7b3c8')      # 2.05 along x (head at -x), 1.2 deep, drawers to -y
p.b(.02,0,.19,2.0,1.16,.26,O); p.b(.02,.0,.035,1.9,1.06,.07,O2); p.b(-.985,0,.50,.07,1.22,.90,O); p.b(-.985,0,.965,.12,1.26,.05,O2); p.b(1.02,0,.30,.05,1.20,.44,O)
for x in (-.42,.42): p.fr(x,.19,.78,.19,p.c('#e9bd8c'),-.58,.02); p.rod((x-.08,-.615,.19),(x+.08,-.615,.19),.012,O2,7)
soft(p,.02,0,.40,1.94,1.12,.18,W,.06); 
# the quilt, thick, hanging a little over the front, turned back at the top
n=22
def qz(x,y): return .575+.018*sin(x*9+y*3)+.014*sin(y*11-x*4)
sec=[(-.665,.30),(-.655,.42),(-.60,.545)]+[(-.5+1.05*k/6,None) for k in range(7)]+[(.60,.46)]
R=[]
for i in range(n+1):
    x=-.34+1.33*i/n; top=[(x+.010*sin(z0*30+i),y+(.020*sin(x*13) if y<-.6 else 0),z0+(.018*sin(x*13) if y<-.65 else 0)) if z0 else (x,y,qz(x,y)) for y,z0 in sec]; R.append(top+[(x,.58,.44),(x,-.56,.44),(x,-.625,.30)])
p.loft(R,Q); 
R=[]
for i in range(4): x=-.50+.20*i/3; k=(.02,.045,.045,.02)[i]; R.append([(x,y+(.012*sin(x*13) if y<-.6 else 0),(z0 or qz(-.3,y))+k) for y,z0 in sec]+[(x,.58,.45),(x,-.56,.45),(x,-.625,.30)])
p.loft(R,Q2)
rnd=random.Random(3)
for x,y in ((-.12,-.32),(.12,.18),(.36,-.18),(.62,.30),(.80,-.30),(.55,-.42),(.88,.05),(.10,-.05),(-.08,.38)):
    r=.045; z=qz(x,y)+.012; p.loft([[(x+(r if k%2==0 else r*.45)*cos(pi*k/5+x*9),y+(r if k%2==0 else r*.45)*sin(pi*k/5+x*9),z+e) for k in range(10)] for e in (-.02,.004)],Q3,fine=True)
soft(p,-.74,.20,.56,.36,.60,.15,W,.07); soft(p,-.70,-.26,.56,.30,.44,.13,Pk,.06,.15)
# a plush cat-less friend: a round moon with a sleepy face
Y=p.c('#ffe08a'); egg(p,(-.52,-.20,.70),(.11,.13,.125),Y,14,9); [p.b(-.415,-.20+s*.045,.715,.012,.034,.010,p.c(INK,line=False),True) for s in (-1,1)]; [egg(p,(-.425,-.20+s*.075,.685),(.010,.018,.012),Pk,7,5) for s in (-1,1)]
p.finish()
p=A('NightTable',.010); O=p.c(OAK); O2=p.c(OAK2); p.b(0,0,.27,.40,.36,.42,O); p.b(0,0,.495,.44,.40,.03,O2); [p.rod((x,y,0),(x*.9,y*.9,.08),.018,O2,6) for x in (-.16,.16) for y in (-.14,.14)]
for z in (.37,.18): p.fr(0,z,.34,.15,p.c('#e9bd8c'),-.18,.014); egg(p,(0,-.205,z),(.016,.014,.016),p.c(YE),8,5)
L=p.c('#ffe6b0',True); p.pot([(.055,.51),(.05,.525),(.014,.535),(.014,.60)],10,p.c(VIO),-.07,.05); p.pot([(.105,.60),(.075,.76)],14,L,-.07,.05); p.pot([(.107,.595),(.107,.612)],14,p.c(VIO),-.07,.05,True); p.box((.10,-.05,.522),(.13,.18,.025),p.c('#4f8ad6'),.2); p.box((.10,-.05,.545),(.12,.16,.02),p.c('#ffc93c'),-.1)
p.b(.12,.12,.55,.11,.05,.08,p.c('#e8655f')); p.fr(.12,.553,.085,.045,p.c('#8ff0ff',True),.095,.006); p.finish()
p=A('FairyLights',.0); K=p.c(NIGHT,line=False); L=p.c('#ffdf8a',True); L2=p.c('#ffb3c8',True); PH=p.c('#fff6e4')      # on the wall at y 0, 2.3 along x, hung at z 0
f=lambda x:-.16*(1-((abs(x)%.767)/.3835-1)**2) if 1 else 0
pts=[(-1.15+2.3*i/36,-.03,f(-1.15+2.3*i/36)) for i in range(37)]; p.tube(pts,.006,K,4)
for i in range(1,36,3): x,y,z=pts[i]; p.pot([(.010,z-.028),(.010,z-.005)],6,K,x,y,True); egg(p,(x,y,z-.05),(.022,.022,.030),L if i%2 else L2,8,6)
for i,(c,c2) in enumerate((('#8fd0ff','#4aa06a'),('#ffb38a','#6a52b0'),('#cdbdf2','#e8655f'),('#b5e0c8','#4f8ad6'))): x=-.80+i*.52; z=f(x)-.16-.02*(i%2); p.b(x,-.022,z,.15,.008,.18,PH); p.fr(x,z+.018,.12,.115,p.c(c),-.026,.004); p.fr(x,z-.015,.12,.05,p.c(c2,line=False),-.030,.003); p.b(x,-.034,z+.10,.018,.02,.045,p.c(OAK2),True)
p.finish()
p=A('ClothesRack',.0); O=p.c(OAK2); K=p.c(NIGHT); W=p.c(CREAM)      # .95 wide, 1.65 high
for x in (-.46,.46): p.rod((x,-.20,0),(x,0,1.62),.020,O,7); p.rod((x,.20,0),(x,0,1.62),.020,O,7); p.rod((x,-.15,.40),(x,.15,.40),.014,O,6)
p.rod((-.50,0,1.60),(.50,0,1.60),.020,O,8); p.b(0,0,.40,.90,.28,.03,p.c(OAK))
for i,(c,c2,L) in enumerate(((VIO,'#ffc93c',.72),('#fff6e4','#4f8ad6',.55),(NIGHT,'#8a6fd6',.62),('#e8655f','#fff6e4',.58),('#54b39c','#fff6e4',.66))):
    x=-.34+i*.17; C=p.c(c); C2=p.c(c2,line=False); p.tube([(x,0,1.62),(x,.015,1.655),(x,0,1.60),(x,0,1.555)],.006,K,4)
    p.loft([[(x-.03,-.05,1.55),(x+.03,-.05,1.55),(x+.03,.05,1.55),(x-.03,.05,1.55)],[(x-.05,-.20,1.47),(x+.05,-.20,1.47),(x+.05,.20,1.47),(x-.05,.20,1.47)],[(x-.05,-.17,1.30),(x+.05,-.17,1.30),(x+.05,.17,1.30),(x-.05,.17,1.30)],[(x-.06,-.20,1.55-L),(x+.06,-.20,1.55-L),(x+.06,.20,1.55-L),(x-.06,.20,1.55-L)]],C); p.b(x,0,1.59-L,.128,.41,.03,C2,True)
for x,c in ((-.25,'#fff6e4'),(.18,'#8a6fd6')):
    for s in (-1,1): soft(p,x+s*.06,0,.46,.09,.24,.07,p.c(c),.03); p.b(x+s*.06,0,.425,.095,.25,.018,p.c(INK),True)
p.finish()

# ---------------------------------------------------------------- the desk
p=A('HomeDesk',.012); O=p.c(OAK); O2=p.c(OAK2); W=p.c(CREAM)      # 1.55 by .66, top .74; drawers at +x
p.b(0,0,.72,1.58,.68,.04,O); p.b(.55,.01,.37,.42,.58,.66,W); p.b(-.73,.0,.35,.05,.58,.70,O2); p.b(-.10,.27,.50,1.22,.03,.36,O2)
for z,h in ((.59,.17),(.39,.17),(.17,.21)): p.fr(.55,z,.37,h,p.c('#f3e8d2'),-.28,.016); p.rod((.49,-.31,z),(.61,-.31,z),.011,p.c(YE),7)
p.b(-.58,.20,.80,.20,.22,.12,p.c('#8a6fd6')); [p.b(-.58,.20+.0,.868+k*.004,.19,.20,.003,W,True) for k in range(3)]; p.pot([(.040,.74),(.040,.84)],10,p.c('#e8806a'),-.40,.24); [p.rod((-.40+.012*k,.24,.80),(-.40+.030*k,.235+.01*k,.93),.006,p.c(c,line=False),5) for k,c in ((-1,'#4f8ad6'),(0,'#ffc93c'),(1,'#54b39c'))]
p.box((-.42,-.14,.746),(.28,.20,.010),W,.18); [p.box((-.42,-.09-k*.035,.753),(.20,.008,.003),p.c('#8d97ad',line=False),.18,fine=True) for k in range(4)]; p.rod((-.26,-.20,.752),(-.20,-.06,.752),.007,p.c('#e8655f'),6); p.finish()
p=A('PegBoard',.0); O=p.c(OAK2); B=p.c('#f3dcb8'); H=p.c('#d9b88c',line=False); W=p.c(CREAM); K=p.c(NIGHT)      # on the wall over the desk: 1.45 by .80, its middle at 0
p.b(0,-.015,0,1.45,.03,.80,B); [p.b(0,-.02,s*.41,1.51,.05,.045,O) for s in (-1,1)]; [p.b(s*.735,-.02,0,.045,.05,.86,O) for s in (-1,1)]
for i in range(13):
    for j in range(7): p.fr(-.66+i*.11,-.33+j*.11,.014,.014,H,-.030,.003)
p.b(-.38,-.09,.02,.50,.13,.022,O); pot(p,-.56,-.09,.031,.035,POTS[3],.07,21); 
for i,c in enumerate(('#e8655f','#4f8ad6','#ffc93c')): x=-.42+i*.10; p.b(x,-.09,.055,.05,.05,.05,p.c(c)); egg(p,(x,-.09,.108),(.030,.028,.030),p.c('#ffdcc0'),9,6); egg(p,(x,-.082,.120),(.033,.030,.026),p.c((NIGHT,'#8a5a40',VIO)[i]),9,6)      # three little figures
p.tube([(-.52+.0,-.05,-.12),(-.52,-.09,-.10)],.007,K,5); p.tube([(-.60,-.07,-.24),(-.59,-.07,-.15),(-.52,-.07,-.105),(-.45,-.07,-.15),(-.44,-.07,-.24)],.012,K,7); [soft(p,-.52+s*.085,-.07,-.25,.04,.07,.10,p.c(VIO),.02) for s in (-1,1)]
p.b(-.20,-.04,-.19,.16,.012,.20,W); p.fr(-.20,-.12,.16,.045,p.c('#e8655f'),-.046,.004); [p.fr(-.255+.0367*(k%4),-.165-.032*(k//4),.018,.016,p.c('#8d97ad' if k!=5 else '#e8655f',line=False),-.046,.003) for k in range(12)]
MP=p.c('#e4efdc'); p.b(.33,-.035,.02,.66,.010,.62,MP)      # her map of the roofs: streets, blocks, pins and a thread between them
for x,w in ((.10,.035),(.33,.06),(.55,.035)): p.fr(x,.02,w,.60,W,-.040,.002)
for z in (-.18,.05,.24): p.fr(.33,z,.64,.030,W,-.041,.002)
rnd=random.Random(9)
for x,w in ((.215,.13),(.45,.12)):
    for z0,z1 in ((-.27,-.21),(-.15,.02),(.08,.21),(.27,.31)): p.fr(x,(z0+z1)/2,w,z1-z0-.01,p.c(rnd.choice(('#8fb8dc','#f2b8a0','#ffe08a','#b8a6ea')),line=False),-.040,.003)
pins=[(.17,-.24),(.25,-.05),(.42,.10),(.24,.18),(.48,.28)]; [p.rod((a[0],-.062,a[1]),(b[0],-.062,b[1]),.005,p.c('#e8655f',line=False),4) for a,b in zip(pins,pins[1:])]; [ball(p,x,-.064,z,.014,p.c('#e8655f'),7) for x,z in pins]; p.finish()

# ---------------------------------------------------------------- windows, the entrance
p=A('HomeWindow',.0); O=p.c(OAK2); O2=p.c(OAK3); C=p.c('#ffffff',tint=True); D=p.c('#d3cbe2',tint=True); W=p.c(CREAM); S=p.c('#fff6e4')      # opening 1.6 by 1.1, its middle at 0 (the view is the game's); curtains to the sides
for s in (-1,1): p.b(s*.83,-.035,0,.07,.09,1.24,O); p.b(0,-.035,s*.58,1.73,.09,.07,O)
p.b(0,-.030,0,.045,.05,1.1,O); p.b(0,-.028,.18,1.6,.035,.03,O); p.b(0,-.09,-.63,1.86,.20,.04,O)
p.rod((-1.22,-.11,.76),(1.22,-.11,.76),.018,O2,8); [ball(p,s*1.24,-.11,.76,.036,O2,9) for s in (-1,1)]
for s in (-1,1):
    n=20; R=[]
    for z,k,d in ((.735,1.,.02),(.35,.92,.03),(-.05,.62,.03),(-.12,.52,.022),(-.20,.60,.03),(-.74,.86,.04)):
        ring=[]
        for i in range(n+1): u=i/n; ring.append((s*(1.18-.50*k*u),-.11-d*sin(u*pi*8),z))
        R.append(ring+[(x,y+.012,z) for x,y,z in ring[::-1]])
    p.loft(R,C,fine=True); p.b(s*(1.18-.13),-.115,-.12,.30,.09,.045,D,True)
pot(p,-.52,-.11,-.61,.055,POTS[0],.11,31); pot(p,-.30,-.11,-.61,.042,POTS[1],.08,32); pot(p,.50,-.11,-.61,.05,POTS[2],.10,33); p.finish()
p=A('ShoeCabinet',.012); O=p.c(OAK); O2=p.c(OAK2); W=p.c(CREAM); p.b(0,0,.46,1.05,.34,.80,W); p.b(0,0,.03,.98,.28,.06,O2); p.b(0,0,.875,1.10,.38,.035,O)      # 1.05 wide, .9 high
for x in (-.26,.26):
    p.fr(x,.46,.48,.74,O,-.17,.018); [p.fr(x,.20+k*.065,.38,.030,O2,-.188,.008) for k in range(9)]; egg(p,(x-(.19 if x>0 else -.19),-.20,.76),(.016,.014,.016),p.c(YE),8,5)
p.pot([(.05,.892),(.085,.905),(.09,.915)],14,p.c('#4fb3a8'),-.33,0); p.tube([(-.36,-.02,.92),(-.33,-.01,.925),(-.31,.02,.92)],.007,p.c(YE),5); p.pot([(.035,.892),(.055,.95),(.030,1.03),(.038,1.06)],12,p.c('#7fb4d8'),.32,.02)
for i,(dx,dz,c) in enumerate(((-.06,.20,'#f2a0b8'),(.02,.27,'#fff6e4'),(.08,.18,'#f2a0b8'))): p.rod((.32,.02,1.05),(.32+dx,.02,1.05+dz),.005,p.c('#4aa06a',line=False),4); [egg(p,(.32+dx+.028*cos(a),.005,1.05+dz+.028*sin(a)),(.022,.014,.022),p.c(c),7,5) for a in (2*pi*k/5 for k in range(5))]; egg(p,(.32+dx,-.008,1.05+dz),(.014,.012,.014),p.c('#ffc93c'),7,5)
p.b(-.02,.06,.985,.20,.02,.18,O2); p.fr(-.02,.985,.15,.13,p.c('#8fd0ff'),.050,.005); p.finish()
p=A('WallMirror',.0); p.disc(0,0,.265,.32,-.045,0,p.c(OAK2),26); p.disc(0,0,0,.27,-.022,-.012,p.c('#cfeaf7'),26); G=p.c('#ffffff',line=False)
for a,w in ((-.06,.05),(.04,.022)): plate(p,[(a-.10,-.12),(a-.10+w,-.12),(a+.10+w,.14),(a+.10,.14)],-.026,.004,G,True)
p.finish()
p=A('CoatHooks',.008); O=p.c(OAK2); K=p.c(NIGHT); p.b(0,-.02,0,.90,.035,.10,O)      # on the wall at 0
for x in (-.34,-.02,.30): p.tube([(x,-.03,.0),(x,-.09,-.02),(x,-.10,.03)],.011,p.c(YE),6)
J=p.c('#4f8ad6'); J2=p.c('#fff6e4'); p.loft([[(x*k-.34,-.06+y*k2,z) for x,y in ((-.10,-.05),(.10,-.05),(.12,.04),(-.12,.04))] for z,k,k2 in ((-.03,.35,.8),(-.12,1.5,1.),(-.40,1.45,1.2),(-.72,1.6,1.3))],J); p.b(-.34,-.13,-.40,.022,.02,.62,J2,True); [soft(p,-.34+s*.17,-.07,-.38,.09,.09,.46,J,.03) for s in (-1,1)]
B=p.c('#e8806a'); B2=p.c('#c45f55'); soft(p,.0,-.10,-.36,.30,.17,.42,B,.06); soft(p,.0,-.19,-.42,.23,.07,.20,B2,.04); p.fr(.0,-.38,.10,.02,p.c(YE),-.225,.012); p.tube([(-.05,-.09,-.16),(-.02,-.09,.01),(.05,-.09,-.16)],.013,B2,6)
p.pot([(.02,-.02),(.10,-.07),(.105,-.12),(.17,-.135),(.17,-.15)],14,p.c('#ffe08a'),.30,-.12,True); p.pot([(.107,-.115),(.107,-.095)],14,p.c('#e8655f'),.30,-.12,True); p.finish()
p=A('UmbrellaStand',.0); p.pot([(.11,0),(.125,.40),(.13,.42),(.115,.42),(.10,.10)],14,p.c('#4fb3a8')); p.pot([(.122,.24),(.123,.29)],14,p.c(CREAM),fine=True)
for x,y,c in ((-.04,.02,'#8a6fd6'),(.045,-.02,'#e8655f')): p.pot([(.012,.15),(.040,.60),(.012,.70)],8,p.c(c),x,y); p.tube([(x,y,.68),(x,y,.84),(x+.03,y,.88),(x+.065,y,.86),(x+.07,y,.82)],.010,p.c(OAK2),6)
p.finish()
p=A('Shoes',.0)      # two pairs at the step, toes to -y
def shoe(x,y,c,c2,h,rot=0):
    C=p.c(c); S=p.c(c2); sole=[(-.045,.13),(.045,.13),(.05,.0),(.052,-.10),(.03,-.15),(-.03,-.15),(-.052,-.10),(-.05,.0)]; p.loft([[(x+a,y+b,z) for a,b in sole] for z in (.0,.028)],S); p.loft([[(x+a*k,y+(b+o)*k2,z) for a,b in sole] for z,k,k2,o in ((.028,.94,.97,0),(.065,.86,.92,.006),(.085,.72,.62,.055),(h,.70,.48,.085))],C); p.b(x,y-.045,.083,.05,.012,.012,S,True); p.b(x,y-.015,.095,.05,.012,.012,S,True)
for s in (-1,1): shoe(-.22+s*.065,0,VIO,'#fff6e4',.12); shoe(.16+s*.065,.02,'#e8655f','#fff6e4',.11)
p.finish()
p=A('PaperLamp',.0); L=p.c('#ffefcf',True); K=p.c(NIGHT); O=p.c('#e8cfa0',True); n=10      # hangs from 0; .46 wide, its middle at -.62
prof=[(.05+.185*sin(pi*i/n)**.62,-.80+.36*i/n) for i in range(n+1)]
for i in range(n): p.pot([prof[i],prof[i+1]],18,L,fine=True)
for i in range(1,n): r,z=prof[i]; p.pot([(r+.002,z-.004),(r+.005,z),(r+.002,z+.004)],18,O,fine=True)
p.rod((0,0,0),(0,0,-.44),.007,K,5); p.pot([(.055,-.45),(.055,-.43)],12,K); p.pot([(.055,-.81),(.055,-.795)],12,K); p.finish()
p=A('HomeAircon',.02); W=p.c('#fbfaf4'); p.b(0,-.11,0,.84,.21,.27,W); p.fr(0,-.085,.76,.05,p.c(NIGHT),-.212,.008); p.fr(0,-.05,.78,.012,p.c(GR),-.214,.006); p.fr(.33,.05,.04,.012,p.c('#8ff0b0',True),-.214,.005); p.finish()
p=A('YogaCorner',.0); M=p.c('#54b39c'); M2=p.c('#3d9489'); K=p.c(NIGHT); G=p.c(GR); p.b(0,0,.008,1.55,.60,.014,M); p.b(-.60,0,.016,.03,.56,.003,M2,True); p.b(.60,0,.016,.03,.56,.003,M2,True)      # a mat to stretch on, two weights, a bottle
for y,c in ((-.12,VIO),(.10,VIO)):
    for s in (-1,1): p.rod((.42+s*.055,y,.065),(.42+s*.125,y,.065),.052,p.c(c),8)
    p.rod((.36,y,.065),(.48,y,.065),.016,G,7)
p.pot([(.035,.015),(.037,.17),(.020,.20)],10,p.c('#7fd0ea'),-.55,.18); p.pot([(.022,.20),(.022,.235)],8,p.c('#e8655f'),-.55,.18); p.finish()
