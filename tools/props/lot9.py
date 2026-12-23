"""lot 9: the karaoke house's lobby and its open room; the reception of the bathhouse. Fronts look to -y; "wall" things have the wall at y = 0.
python3 lot9.py [name…] makes only those"""
import sys; sys.path.insert(0,'.')
ONLY=[a.lower() for a in sys.argv[1:]]
exec(open('lot6.py').read().split('# ---------------------------------------------------------------- the kitchen')[0])
def prop(name,bevel=.012):
    """the drawing function below it is run for this prop"""
    def go(f):
        if ONLY and name.lower() not in ONLY: return f
        p=A(name,bevel); f(p); p.finish(); return f
    return go
def heap(p,pts,c,fine=True):      # an outline (x, y) between two heights: pts, z0, z1
    q,z0,z1=pts; p.loft([[(x,y,z0) for x,y in q],[(x,y,z1) for x,y in q]],c,fine=fine)
def flat_star(p,x,y,z,r,t,c,turn=0.,deep=.5,fine=True): heap(p,([(x+(r if k%2==0 else r*deep)*cos(turn+pi/2+pi*k/5),y+(r if k%2==0 else r*deep)*sin(turn+pi/2+pi*k/5)) for k in range(10)],z,z+t),c,fine)
def mic(p,a,b,c,ring=None):      # a microphone from its foot a to its head b
    a,b=V(a),V(b); d=(b-a).normalized(); p.rod(a,b,.013,p.c(NIGHT),8,.020); p.rod(b-d*.012,b+d*.006,.027,p.c(ring or c),9); h=b+d*.030
    u=d.orthogonal().normalized(); w=d.cross(u); R=[]
    for i in range(6): t=pi*(.06+.88*i/5); R.append([h-d*(.034*cos(t))+(u*cos(2*pi*k/9)+w*sin(2*pi*k/9))*(.034*sin(t)+.002) for k in range(9)])
    p.loft(R,p.c('#cfd6e4'),fine=True)
def melon(p,x,y,z,s=1.):      # melon soda with a ball of ice cream and a cherry
    G=p.c('#5fe08a',True); p.pot([(.030*s,z),(.026*s,z+.012*s),(.034*s,z+.03*s),(.043*s,z+.13*s)],12,G,x,y,True); p.pot([(.045*s,z+.128*s),(.045*s,z+.14*s)],12,p.c('#dff7ea'),x,y,True); ball(p,x,y,z+.150*s,.036*s,p.c('#fff6e4'),9); ball(p,x+.012*s,y-.012*s,z+.190*s,.013*s,p.c('#e8493c'),7); p.rod((x-.02*s,y+.01*s,z+.12*s),(x-.045*s,y+.02*s,z+.25*s),.005*s,p.c('#ff7ab8'),5); [ball(p,x+.036*s*cos(k*2.1),y+.036*s*sin(k*2.1),z+.045*s+.025*s*k,.006*s,p.c('#c8ffd8',True),5) for k in range(3)]
def tambourine(p,x,y,z,r,c,tilt=0):
    R=[[V((x,y,z))+V((rr*cos(a),rr*sin(a)*cos(tilt),rr*sin(a)*sin(tilt)))+V((0,-sin(tilt),cos(tilt)))*h for a in (2*pi*k/18 for k in range(18))] for rr,h in ((r,0),(r,.035),(r*.86,.035),(r*.86,0))]; p.loft(R,p.c(c),loop=True,fine=True)
    for k in range(6): a=2*pi*(k+.5)/6; q=V((x,y,z))+V((r*.96*cos(a),r*.96*sin(a)*cos(tilt),r*.96*sin(a)*sin(tilt)))+V((0,-sin(tilt),cos(tilt)))*.0175; ball(p,q.x,q.y,q.z,.017,p.c(YE),6)
VI,VI2,VI3,PK,CY,LI,GO,KK='#6a4fc0','#4a3590','#8f73e6','#ff5fae','#5ff0ff','#c9ff6a','#ffd257','#2a2146'
RAIN=['#ff5a7a','#ff9a3d','#ffe04a','#4fe08a','#4fc4ff','#b07aff']

# ================================================================ the karaoke house
@prop('KaraokeDesk',.010)
def _(p):      # the front desk: 3.5 wide, .8 deep, top 1.05; its bulging front is a keyboard, lit from below; the guests at -y
    front=lambda x,o=0.: -(.10+.27*cos(pi*x/3.9))-o; HW=1.72; n=26
    def body(z0,z1,o,c,hw=HW,back=.34): heap(p,([(-hw+2*hw*i/n,front(-hw+2*hw*i/n,o)) for i in range(n+1)]+[(hw,back),(-hw,back)],z0,z1),c)
    K=p.c(KK); body(.0,.10,-.05,K,HW-.05,.30); body(.10,.985,0,p.c(VI2)); body(.10,.135,.012,p.c(PK,True),HW+.004,.30); body(.905,.945,.012,p.c(CY,True),HW+.004,.30); body(.985,1.05,.055,p.c('#f3ecff'),HW+.05,.40); body(1.050,1.056,.02,p.c('#e3d6fb',line=False),HW+.01,.36)
    W=p.c('#fffaf0'); B=p.c('#2a2f45'); m=23; xs=[-1.66+3.32*i/m for i in range(m+1)]
    def key(a,b,z0,z1,o,t,c): p.loft([[(a,front(a,o),z),(b,front(b,o),z),(b,front(b,o+t),z),(a,front(a,o+t),z)] for z in (z0,z1)],c,fine=True)
    for i in range(m): key(xs[i]+.006,xs[i+1]-.006,.16,.88,0,.028,W); key(xs[i]+.012,xs[i+1]-.012,.165,.20,.028,.003,p.c('#ffd0e6',line=False))
    for i in range(1,m):
        if i%7 in (1,2,4,5,6): key(xs[i]-.042,xs[i]+.042,.44,.882,.028,.030,B)
    # a star of light in the middle
    y=front(0,.062); p.disc(0,.56,0,.235,y-.03,y+.02,p.c(VI2),28); p.disc(0,.56,.200,.225,y-.040,y-.028,p.c(CY,True),28); star(p,0,.555,.165,y-.040,p.c('#ffe27a',True),.022)
    # the bell, a tray for the coins, pens, sweets for the guests
    p.pot([(.05,1.05),(.055,1.062),(.045,1.09),(.012,1.105),(.012,1.118)],14,p.c(YE),.18,-.22); p.pot([(.062,1.05),(.062,1.058)],14,p.c(NIGHT),.18,-.22,True)
    p.b(-.42,-.24,1.060,.27,.18,.014,p.c('#4f9fe0')); p.b(-.42,-.24,1.068,.22,.13,.006,p.c('#2f78b8',line=False),True); [p.pot([(.016,1.071),(.016,1.077)],8,p.c(YE),-.47+k*.05,-.23+.02*(k%2),True) for k in range(3)]
    p.pot([(.035,1.05),(.040,1.14)],10,p.c(PK),.42,-.10); [p.rod((.42+.010*k,-.10,1.09),(.42+.028*k,-.10+.012*k,1.21),.006,p.c(CC),5) for k,CC in ((-1,'#4fc4ff'),(0,'#ffe04a'),(1,'#4fe08a'))]
    p.pot([(.055,1.05),(.095,1.10),(.10,1.12)],14,p.c('#5fc6de'),1.42,-.02); [ball(p,1.42+.05*cos(k*2.2),-.02+.05*sin(k*2.2),1.125+.012*(k%2),.026,p.c(RAIN[k]),7) for k in range(6)]; ball(p,1.42,-.02,1.15,.026,p.c('#fff6e4'),7)
@prop('KaraokeBack',.0)
def _(p):      # behind the desk: 3.4 wide, 1.32 high, .36 deep, back at 0: tablets on their chargers, baskets with microphones, tags of the rooms
    W=p.c('#7a5fd0'); D=p.c(VI2); K=p.c(KK); L=p.c(CY,True); T=p.c('#f3ecff'); p.b(0,-.015,.65,3.4,.03,1.28,D); p.b(0,-.18,.04,3.34,.32,.08,K)
    for x in (-1.68,-.56,.56,1.68): p.b(x,-.18,.68,.04,.36,1.20,W)
    for z in (.10,.52,.92): p.b(0,-.18,z,3.38,.36,.03,W); p.fr(0,z-.004,3.32,.012,p.c(PK,True),-.362,.006)
    p.b(0,-.18,1.30,3.46,.40,.05,T)
    for i in range(3):      # below: doors, a drawer
        x=-1.12+i*1.12
        for s in (-1,1): p.fr(x+s*.265,.31,.51,.36,p.c('#8f73e6' if (i+s)%2 else '#7a5fd0'),-.352,.014); p.rod((x+s*.05,-.375,.26),(x+s*.05,-.375,.36),.010,p.c(YE),6)
    for i in range(8):      # tablets, charging
        x=-1.55+i*.128; p.loft([[(x-.050,-.24,.945),(x+.050,-.24,.945),(x+.050,-.215,.945),(x-.050,-.215,.945)],[(x-.050,-.14,1.20),(x+.050,-.14,1.20),(x+.050,-.115,1.20),(x-.050,-.115,1.20)]],p.c(NIGHT)); c=p.c(('#8fe6ff','#ffb0d8','#ffe99a','#b8ffd0')[i%4],True); p.loft([[(x-.040,-.243+.0,.965),(x+.040,-.243,.965),(x+.040,-.236,.965),(x-.040,-.236,.965)],[(x-.040,-.152,1.185),(x+.040,-.152,1.185),(x+.040,-.146,1.185),(x-.040,-.146,1.185)]],c,fine=True)
    for i in range(3):      # baskets with two microphones each
        x=-.36+i*.36; p.loft([rrect(.12,.085,.03,z,x,-.20,2) if k else rrect(.10,.07,.03,z,x,-.20,2) for k,z in enumerate((.94,1.04))]+[rrect(.105,.07,.03,1.04,x,-.20,2),rrect(.09,.055,.03,.97,x,-.20,2)],p.c('#e0bd8a')); mic(p,(x-.06,-.20,1.0),(x-.03,-.20,1.16),RAIN[i]); mic(p,(x+.05,-.18,1.0),(x+.06,-.20,1.15),RAIN[i+3])
    for i in range(9): x=.68+(i%5)*.215; z=1.18-(i//5)*.13; p.rod((x,-.03,z+.03),(x,-.07,z+.03),.006,p.c(YE),5); p.b(x,-.062,z-.012,.085,.012,.075,p.c(RAIN[i%6])); p.disc(x,z-.012,0,.022,-.076,-.068,p.c('#ffffff',line=False),9)
    for i,c in enumerate(('#ff5a7a','#4fc4ff','#ffe04a')): tambourine(p,-1.40+i*.24,-.20,.555+i*.0,.105,c)
    for i,c in enumerate(('#ff9a3d','#4fe08a')): [(ball(p,-.36+i*.30+s*.055,-.2,.62,.045,p.c(c),9),p.rod((-.36+i*.30+s*.055,-.2,.535),(-.36+i*.30+s*.055,-.2,.58),.012,p.c(WL),6)) for s in (-1,1)]
    books(p,.62,1.60,.535,-.18,.24,71,.30,.80); p.b(.30,-.2,.61,.22,.2,.15,p.c('#ff9fd0')); p.fr(.30,.61,.13,.06,p.c('#ffffff',line=False),-.302,.004)
@prop('MicBasket',.0)
def _(p):      # what one takes to one's room: a basket, two microphones, the tag with the number
    B=p.c('#e0bd8a'); B2=p.c('#b98a5e'); p.loft([rrect(.15,.10,.04,0,n=3),rrect(.175,.125,.05,.10,n=3),rrect(.185,.135,.05,.115,n=3),rrect(.160,.110,.04,.115,n=3),rrect(.14,.09,.04,.03,n=3)],B); p.loft([rrect(.166,.116,.05,.045,n=3),rrect(.171,.121,.05,.065,n=3)],B2,fine=True)
    p.b(0,0,.045,.26,.16,.02,p.c('#ff9fd0'),True); mic(p,(-.10,.05,.06),(.06,-.02,.115),'#ff5fae','#ff5fae'); mic(p,(.10,.06,.06),(-.05,-.045,.12),'#4fc4ff','#4fc4ff'); p.b(.13,-.10,.12,.07,.012,.10,p.c('#ffe04a'),False,.3)
@prop('SongTablet',.006)
def _(p):      # the tablet one picks the songs with, on its little stand
    K=p.c(NIGHT); W=p.c('#f3ecff'); p.b(0,.045,.012,.20,.13,.024,W); P=lambda u,v,o: (u, -.055+v*.36-o*.93, .022+v*.93+o*.36)
    def q(u0,v0,u1,v1,o,t,c): p.loft([[P(u0,v0,o),P(u1,v0,o),P(u1,v1,o),P(u0,v1,o)],[P(u0,v0,o+t),P(u1,v0,o+t),P(u1,v1,o+t),P(u0,v1,o+t)]],c,fine=True)
    q(-.15,0,.15,.215,0,.020,K); q(-.135,.015,.135,.200,.020,.003,p.c('#4a2fa8',True)); q(-.125,.165,.125,.192,.023,.002,p.c(PK,True)); 
    for r in range(3): q(-.125,.028+r*.044,.045,.062+r*.044,.023,.002,p.c(('#8fe6ff','#ffe99a','#b8ffd0')[r],True)); q(.055,.028+r*.044,.125,.062+r*.044,.023,.002,p.c('#ffffff',True))
    p.rod((.17,-.08,.012),(.20,.08,.012),.007,p.c(PK),6)
@prop('KaraokeDoor',.010)
def _(p):      # a padded door with a round window, a plate that lights over it: 1.16 wide, 2.5 high; the wall at 0. The game gives it its colour and its number
    F=p.c(VI2); D=p.c('#ffffff',tint=True); D2=p.c('#d4cce4',tint=True); L=p.c('#ffffff',True,tint=True); K=p.c(KK); G=p.c(YE); S=p.c('#e4e0f2')
    for s in (-1,1): p.b(s*.535,-.07,1.09,.09,.14,2.18,F); p.fr(s*.482,1.09,.014,2.10,L,-.120,.012)
    p.b(0,-.07,2.17,1.16,.14,.09,F); p.b(0,-.045,1.06,.98,.05,2.10,D2); p.b(0,-.06,.02,1.0,.12,.04,K)
    # the padding: diamonds with a button at their corners
    y=-.070; nx,nz=4,8; dx=.90/nx; dz=2.02/nz
    for j in range(nz):
        for i in range(nx):
            cx=-.45+dx*(i+.5); cz=.05+dz*(j+.5)
            if (cx/.29)**2+((cz-1.50)/.31)**2<1.: continue
            a,b=dx/2-.008,dz/2-.008; p.loft([[(cx-a,y,cz-b),(cx+a,y,cz-b),(cx+a,y,cz+b),(cx-a,y,cz+b)],[(cx-a+.012,y-.018,cz-b+.012),(cx+a-.012,y-.018,cz-b+.012),(cx+a-.012,y-.018,cz+b-.012),(cx-a+.012,y-.018,cz+b-.012)],[(cx-a*.55,y-.036,cz-b*.55),(cx+a*.55,y-.036,cz-b*.55),(cx+a*.55,y-.036,cz+b*.55),(cx-a*.55,y-.036,cz+b*.55)]],D,fine=True)
    [ball(p,-.45+dx*i,-.076,.05+dz*j,.016,G,7) for j in range(1,nz) for i in range(1,nx) if ((-.45+dx*i)/.31)**2+((.05+dz*j-1.50)/.33)**2>=1.]
    # the window: the room behind it, its screen, its sofa, a lamp
    p.disc(0,1.50,.235,.295,-.135,-.06,S,28); [p.disc(.265*cos(a),1.50+.265*sin(a),0,.014,-.146,-.135,G,7) for a in (pi*k/4 for k in range(8))]; p.disc(0,1.50,0,.24,-.082,-.070,L,28)
    p.fr(-.02,1.58,.25,.15,p.c('#ffffff',True),-.084,.004); p.fr(-.02,1.58,.21,.11,p.c('#5a3fc0',True),-.088,.003); p.fr(-.05,1.565,.10,.02,p.c('#ffe99a',True),-.091,.002)
    cut=[(.215*cos(a),1.50+.215*sin(a)) for a in (pi+.42+(pi-.84)*k/12 for k in range(13))]; plate(p,cut,-.090,.010,p.c('#3a2a78',True),True); plate(p,[(x*.80,min(z,1.375)) for x,z in cut],-.097,.006,p.c('#ff8fc8',True),True); [ball(p,s*.06,-.10,1.385,.022,p.c('#ffe04a',True),7) for s in (-1,1)]
    for a,w in ((-.10,.035),(-.04,.014)): plate(p,[(a-.07,1.38),(a-.07+w,1.38),(a+.07+w,1.66),(a+.07,1.66)],-.106,.003,p.c('#ffffff',True),True)
    p.rod((.40,-.15,.78),(.40,-.15,1.16),.018,G,9); [p.rod((.40,-.06,z),(.40,-.15,z),.014,G,7) for z in (.82,1.12)]; p.fr(0,.13,.90,.17,S,-.10,.012)
    p.b(0,-.075,2.36,.52,.15,.28,K); p.fr(0,2.36,.45,.21,L,-.152,.012)
@prop('PaddedWall',.0)
def _(p):      # a low padded wall, 1.0 along x (the game stretches it), .92 high, .18 thick, a line of light on top
    D=p.c(VI2); C=p.c('#ffffff',tint=True); K=p.c(KK); p.b(0,0,.05,1.0,.16,.10,K); p.b(0,0,.48,1.0,.08,.78,D); p.b(0,0,.885,1.0,.20,.05,p.c('#f3ecff')); p.b(0,0,.918,1.0,.06,.022,p.c(PK,True),True)
    for s in (-1,1):
        for j in range(3):
            for i in range(4):
                cx=-.375+.25*i; cz=.225+.25*j; a=.121; y=lambda o:s*(.04+o); p.loft([[(cx-e,y(o),cz-e),(cx+e,y(o),cz-e),(cx+e,y(o),cz+e),(cx-e,y(o),cz+e)] for e,o in ((a,0),(a-.012,.022),(a*.5,.046))],C,fine=True)
@prop('KaraokeScreen',.012)
def _(p):      # the big screen of the room and what stands below it: 3.0 wide, the wall at 0; the picture (2.24 by 1.26, its middle 1.62 high) is the game's
    K=p.c('#2a2f45'); D=p.c('#39415e'); L=p.c(CY,True); S=p.c('#cfd6e4'); p.b(0,-.02,1.62,2.30,.04,1.32,K)
    for s in (-1,1): p.b(s*1.165,-.05,1.62,.07,.10,1.42,K); p.b(0,-.05,1.62+s*.675,2.40,.10,.07,K); p.fr(s*1.165,1.62,.016,1.36,L,-.10,.006)
    p.fr(0,2.295,2.36,.016,L,-.10,.006); p.fr(0,.945,2.36,.016,L,-.10,.006)
    for s in (-1,1):      # loudspeakers
        x=s*1.40; p.b(x,-.16,1.55,.34,.32,.86,K); p.b(x,-.05,2.02,.08,.10,.10,D)
        for z,r,c in ((1.36,.125,PK),(1.68,.095,CY),(1.88,.045,YE)): p.disc(x,z,r*.86,r,-.345,-.32,p.c(c,True) if c!=YE else p.c(c),18); p.disc(x,z,0,r*.86,-.332,-.32,D,18); p.disc(x,z,0,r*.34,-.345,-.332,S,12)
    p.b(0,-.20,.33,2.30,.40,.50,p.c(VI2)); p.b(0,-.20,.60,2.40,.44,.045,p.c('#f3ecff')); p.b(0,-.20,.04,2.2,.34,.08,K); p.fr(0,.115,2.26,.016,p.c(PK,True),-.402,.008)
    for i in range(2): z=.24+i*.19; p.b(-.52,-.26,z+.03,.86,.32,.16,D); p.fr(-.52,z+.03,.80,.12,K,-.42,.008); [p.fr(-.86+k*.045,z+.005+.004*0,.030,.03+.012*((k*5+i*3)%5),p.c(RAIN[(k//2)%6],True),-.430,.004) for k in range(9)]; [p.disc(-.36+k*.09,z+.03,0,.028,-.445,-.428,S,10) for k in range(3)]
    p.b(.55,-.26,.345,.92,.30,.36,K); [p.disc(.33+k*.44,.345,.12,.145,-.425,-.41,p.c(RAIN[4 if k else 0],True),18) for k in (0,1)]; [p.disc(.33+k*.44,.345,0,.12,-.418,-.41,D,18) for k in (0,1)]; [p.disc(.33+k*.44,.345,0,.045,-.432,-.418,S,12) for k in (0,1)]
    mic(p,(-.95,-.22,.64),(-.76,-.28,.655),PK,PK); p.b(.95,-.2,.68,.16,.12,.12,p.c('#ff9fd0')); p.b(.95,-.2,.745,.10,.03,.02,p.c('#ffffff'),True)
@prop('StageDisc',.0)
def _(p):      # a round of light to stand on: 1.7 across, thin enough for the feet
    p.pot([(.86,0),(.86,.010)],36,p.c(KK)); p.pot([(.84,.010),(.84,.014)],36,p.c(PK,True),0,0,True); p.pot([(.78,.014),(.78,.017)],36,p.c('#7a5fd0',line=False),0,0,True); p.pot([(.60,.017),(.60,.019)],32,p.c('#8f73e6',line=False),0,0,True); flat_star(p,0,0,.019,.50,.003,p.c('#ffd257',line=False)); [ball(p,.81*cos(a),.81*sin(a),.014,.018,p.c('#fff3b0',True),6) for a in (2*pi*k/16 for k in range(16))]
@prop('MicStand',.0)
def _(p):
    K=p.c(NIGHT); S=p.c('#cfd6e4'); p.pot([(.15,0),(.145,.025),(.03,.04)],18,K); p.rod((0,0,.03),(0,0,1.22),.013,S,8); p.rod((0,0,.70),(0,0,.78),.022,K,8); mic(p,(0,.05,1.20),(0,-.08,1.30),PK,'#ffe04a'); p.tube([(0,.05,1.20),(.03,.07,1.0),(-.03,.05,.6),(.04,.05,.2),(.20,.12,.02)],.006,K,5)
    for k in (0,1): p.tube([(0,-.012,.98-k*.02),(.05+k*.03,-.03,.86),(.03+k*.05,-.03,.66-k*.08)],.012,p.c(PK if k else '#ffe04a'),5)
@prop('KaraokeSofa',.0)
def _(p):      # an L of padded seats: its corner at 0,0 (walls at y 0 and x 0); 1.8 along the back wall to -x, 3.2 down the side to -y; seat .45 high
    T=p.c('#ffffff',tint=True); D=p.c('#cfc6e6',tint=True); K=p.c(KK); L=p.c(CY,True)
    p.b(-.90,-.41,.05,1.76,.70,.10,K); p.b(-.41,-1.95,.05,.70,2.26,.10,K); p.b(-.90,-.42,.20,1.80,.80,.20,D); p.b(-.42,-1.99,.20,.80,2.34,.20,D); p.b(-1.31,-.826,.13,.94,.012,.020,L,True); p.b(-.826,-1.99,.13,.012,2.30,.020,L,True)
    soft(p,-.45,-.45,.37,.76,.76,.17,T,.06); soft(p,-1.24,-.47,.37,.80,.70,.17,T,.06)
    for i in range(4): soft(p,-.47,-.84-.565*i-.28,.37,.70,.55,.17,T,.06)
    for i in range(6): soft(p,-.24-.27*i,-.115,.70,.265,.20,.52,T if i%2 else D,.07)
    for i in range(11): soft(p,-.115,-.30-.262*i,.70,.20,.258,.52,D if i%2 else T,.07)
    soft(p,-1.72,-.42,.36,.16,.82,.52,D,.06); soft(p,-.42,-3.18,.36,.82,.16,.52,D,.06)
    for x,y,c,t in ((-1.36,-.30,'#ffe04a',.2),(-.30,-2.72,'#5ff0c8',.1)):      # star-shaped cushions, leaning on the back
        side=x>-1; pts=[((.21 if j%2==0 else .125)*cos(t+pi/2+pi*j/5),(.21 if j%2==0 else .125)*sin(t+pi/2+pi*j/5)) for j in range(10)]
        p.loft([[((x+o+.45*b,y+a*s,.65+b*s) if side else (x+a*s,y+o+.45*b,.65+b*s)) for a,b in pts] for o,s in ((-.055,.55),(-.035,.92),(.0,1.),(.035,.92),(.055,.55))],p.c(c),fine=True)
    soft(p,-.33,-1.62,.58,.15,.34,.32,p.c('#ff8fc8'),.07,.12)
@prop('KaraokeTable',.010)
def _(p):      # low, with a line of light: 1.25 by .68, .42 high; songs, microphones, tambourines, melon soda, popcorn
    W=p.c('#f3ecff'); K=p.c(KK); p.loft([rrect(.625,.34,.14,z) for z in (.385,.42)],W); p.loft([rrect(.605,.32,.13,z) for z in (.362,.385)],p.c(PK,True),fine=True); p.pot([(.26,0),(.24,.03),(.07,.06),(.07,.34),(.18,.365)],16,K)
    melon(p,-.46,.08,.42,1.15); melon(p,.14,.20,.42,1.15); tambourine(p,-.27,-.17,.42,.10,'#ff5a7a'); tambourine(p,.50,.10,.42,.09,'#4fc4ff'); mic(p,(.02,-.22,.440),(.20,-.12,.452),PK,PK); mic(p,(.12,-.28,.440),(.31,-.24,.452),CY,CY)
    for s in (0,1): q=V((-.02+s*.10,.02-.05*s,.455)); d=V((.10,.05*(1 if s else -1),.0)); p.rod(q-d*.9,q,.010,p.c(WL),6); egg(p,tuple(q+d*.35),(.045,.036,.036),p.c('#ffe04a' if s else '#4fe08a'),9,6)
    C=p.c('#fff6e4'); R=p.c('#ff5a7a'); x,y=.40,-.02
    p.pot([(.05,.42),(.072,.52)],12,C,.44,-.17); [p.loft([[(.44+(r)*cos(a),-.17+(r)*sin(a),z) for a in (a0,a0+.26,a0+.26,a0)][:2]+[(.44+(r+.004)*cos(a),-.17+(r+.004)*sin(a),z) for a in (a0+.26,a0)] for r,z in ((.0505,.425),(.0705,.515))],R,fine=True) for a0 in (2*pi*k/6 for k in range(6))]; rnd=random.Random(2); [ball(p,.44+rnd.uniform(-.05,.05),-.17+rnd.uniform(-.05,.05),.53+rnd.uniform(0,.03),.020,p.c(('#fff3c4','#ffe08a')[k%2]),6) for k in range(12)]
    p.box((-.50,-.17,.426),(.17,.24,.008),p.c('#ffe04a'),.25,fine=True); p.box((-.50,-.17,.432),(.13,.06,.004),p.c('#ff5fae',line=False),.25,fine=True)
@prop('DrinkCounter',.012)
def _(p):      # the drink bar: 3.4 wide, .62 deep, top .92; the wall at y +.31. Room on it for the machines: at -1.1 (sodas) and .15 (ice cream)
    W=p.c('#f3ecff'); D=p.c(VI2); K=p.c(KK); M=p.c('#5fd8c8'); P_=p.c('#ff9fd0'); C=p.c('#fff6e4'); p.b(0,.02,.05,3.28,.50,.10,K); p.b(0,0,.49,3.36,.58,.78,D); p.b(0,-.02,.90,3.46,.70,.045,W); p.fr(0,.858,3.38,.018,p.c(CY,True),-.30,.012); p.fr(0,.115,3.32,.018,p.c(PK,True),-.292,.01)
    for i in range(6): x=-1.39+i*.556; p.fr(x,.48,.51,.62,(M,P_)[i%2],-.29,.022); p.fr(x,.48,.41,.52,p.c('#8fe8dc' if i%2==0 else '#ffbfe0'),-.312,.006); p.rod((x+(.19 if i%2==0 else -.19),-.335,.60),(x+(.19 if i%2==0 else -.19),-.335,.72),.011,p.c(YE),7)
    for i,x in enumerate((-.52,-.40,-.28)): [p.pot([(.036,.925+k*.022),(.046,.985+k*.022),(.049,.988+k*.022)],11,p.c(('#8fd8ee','#ffbfe0','#ffe99a')[i]),x,.10+.0*k) for k in range(8)]      # towers of cups
    p.pot([(.045,.92),(.05,1.05),(.053,1.06)],11,p.c('#4fc4ff'),-.40,-.14); rnd=random.Random(4); [p.rod((-.40,-.14,.95),(-.40+.045*cos(k),-.14+.045*sin(k),1.17),.006,p.c(RAIN[k%6],line=False),5) for k in range(7)]
    # toppings under a hood
    p.b(1.08,.02,.975,.86,.36,.10,W); [p.pot([(.055,1.02),(.065,1.055)],11,p.c(c),.76+.16*k,-.05,True) for k,c in enumerate(('#ff5a7a','#8a5a44','#ffe04a','#5fe08a','#b07aff'))]; [ball(p,.76+.16*k+.022*cos(q*2.1),-.05+.022*sin(q*2.1),1.062,.018,p.c((c,'#fff6e4')[q%2]),5) for k,c in enumerate(('#ff9ab0','#b98062','#fff0a0','#a8f0c0','#d8b8ff')) for q in range(3)]
    [p.pot([(.040,1.02),(.044,1.15),(.018,1.175),(.012,1.215)],10,p.c(c),.80+.18*k,.12) for k,c in enumerate(('#e8493c','#7a4630','#f08f55','#5fae5a'))]
    p.b(1.60,.05,1.02,.16,.24,.20,p.c('#ffe04a')); p.fr(1.60,1.02,.10,.06,C,-.072,.005); p.b(1.60,.05,1.125,.10,.16,.02,C,True)
@prop('IceCreamMachine',.014)
def _(p):      # soft ice: .46 wide, .8 high
    W=p.c('#fbfaf4'); P_=p.c('#ff8fc8'); S=p.c('#cfd6e4'); K=p.c(NIGHT); p.b(0,.05,.40,.46,.40,.78,W); p.b(0,-.12,.03,.44,.24,.06,S); p.b(0,-.05,.66,.48,.22,.22,P_); p.fr(0,.68,.34,.12,p.c('#fff3c4',True),-.162,.008); [p.fr(-.08+.08*k,.68,.035,.05,p.c(('#ff8fc8','#8a5a44','#ff8fc8')[k],True),-.171,.004) for k in range(3)]
    for k in (-1,0,1): p.pot([(.018,.46),(.030,.50),(.030,.56)],8,S,k*.12,-.12); p.rod((k*.12,-.17,.55),(k*.12,-.21,.47),.010,K,6); ball(p,k*.12,-.215,.46,.018,p.c(RAIN[k+1]),7)
    C=p.c('#e8b36a'); p.pot([(.012,.06),(.045,.19)],10,C,.02,-.13); [p.pot([(r,z),(r*1.02,z+.018),(r*.7,z+.035)],10,p.c('#fff3dc'),.02+.004*q,-.13) for q,(r,z) in enumerate(((.050,.19),(.042,.222),(.030,.252),(.016,.28)))]
    p.pot([(.05,.78),(.10,.84),(.15,.98)],12,C,0,.05); [p.pot([(r,z),(r*1.02,z+.05),(r*.72,z+.10)],14,p.c('#fff3dc'),.0,.05) for r,z in ((.17,.96),(.135,1.045),(.095,1.13),(.05,1.21))]      # a great cone on top
@prop('PopcornCart',.010)
def _(p):      # .8 by .55, 1.75 high
    R=p.c('#ff5a7a'); W=p.c('#fff6e4'); G=p.c(YE); K=p.c(NIGHT); L=p.c('#fff0b0',True); p.b(0,0,.56,.74,.48,.46,R); [p.fr(-.30+.15*k,.56,.075,.44,W,-.24,.008) for k in range(5)]; p.b(0,0,.80,.82,.56,.04,G)
    for s in (-1,1): p.disc(s*.24,.24,.17,.225,-.30,-.255,G,20); [p.rod((s*.24,-.278,.24),(s*.24+.18*cos(a),-.278,.24+.18*sin(a)),.012,G,5) for a in (pi*k/4 for k in range(8))]; p.disc(s*.24,.24,0,.04,-.31,-.25,R,10); p.rod((s*.24,-.27,.24),(s*.24,.22,.24),.018,K,6); p.b(s*.24,.20,.17,.05,.05,.34,K)
    for sx in (-1,1):
        for sy in (-1,1): p.b(sx*.36,sy*.23,1.13,.035,.035,.64,G)
    p.b(0,0,1.46,.80,.54,.05,G); p.loft([rrect(.40,.27,.05,1.485),rrect(.30,.20,.05,1.62),rrect(.10,.07,.03,1.70)],R); p.fr(0,1.545,.44,.10,W,-.262,.012); p.b(0,0,1.43,.5,.3,.012,L,True); rnd=random.Random(7)
    p.loft([rrect(.33,.20,.05,.82),rrect(.33,.20,.08,.98),rrect(.20,.12,.06,1.06)],p.c('#ffe9a8')); [ball(p,rnd.uniform(-.28,.28),rnd.uniform(-.20,-.02),.98+rnd.uniform(0,.07),.030,p.c(('#fff6d8','#ffe08a')[k%2]),6) for k in range(38)]; [ball(p,-.31+.062*k,-.205,.86+.07*(k%3)*.8,.028,p.c(('#fff6d8','#ffe08a')[k%2]),6) for k in range(11)]
    p.pot([(.09,1.42),(.11,1.28),(.10,1.22),(.02,1.21)],12,p.c('#cfd6e4'),.0,.05); [p.pot([(.035,.82),(.05,.94)],9,p.c(('#ff5a7a','#fff6e4')[k]),.33-.0*k,-.14+.13*k) for k in (0,)]
@prop('DiscoBall',.0)
def _(p):      # hangs from 0, its middle at -.62, .5 across
    K=p.c(NIGHT); p.rod((0,0,0),(0,0,-.36),.010,K,6); p.pot([(.06,-.03),(.06,0)],12,K); p.pot([(.05,-.39),(.05,-.35)],10,K); C=[p.c(c,True) for c in ('#dfe6ff','#ffffff','#b9c4f0','#ffd0ee','#c4f4ff','#8f9ad8')]; rnd=random.Random(1); m=11; r=.25; ball(p,0,0,-.62,r*.985,p.c('#5a5f8c'),18)
    for j in range(m):
        a0=-pi/2+pi*(j+.08)/m; a1=-pi/2+pi*(j+.92)/m; n=max(4,int(22*cos((a0+a1)/2)))
        for i in range(n): t0=2*pi*(i+.06)/n; t1=2*pi*(i+.94)/n; f=lambda q,a,t:(q*cos(a)*cos(t),q*cos(a)*sin(t),-.62+q*sin(a)); p.loft([[f(q,a0,t0),f(q,a0,t1),f(q,a1,t1),f(q,a1,t0)] for q in (r*.97,r*1.02)],rnd.choice(C),fine=True)
@prop('PartyLights',.0)
def _(p):      # coloured lamps on a tripod, 1.95 high
    K=p.c(NIGHT); S=p.c('#8d97ad'); [p.rod((0,0,.55),(.28*cos(a),.28*sin(a),.015),.014,K,6) for a in (pi/2+2*pi*k/3 for k in range(3))]; p.rod((0,0,.35),(0,0,1.82),.018,S,8); p.rod((-.36,0,1.82),(.36,0,1.82),.018,S,8)
    for i,c in enumerate((PK,'#ffe04a',CY)):
        x=-.30+i*.30; d=V(((i-1)*-.25,-.80,-.55)).normalized(); q=V((x,-.02,1.80)); p.rod(q-d*.09,q+d*.10,.070,K,12,.085); p.rod(q+d*.10,q+d*.112,.078,p.c(c,True),12)
@prop('CostumeRack',.0)
def _(p):      # what one may borrow to sing in: 1.5 wide, 1.8 high
    G=p.c(YE); K=p.c(KK); W=p.c('#f3ecff'); 
    for s in (-1,1): p.rod((s*.72,0,.06),(s*.72,0,1.72),.022,G,8); p.rod((s*.72,-.26,.05),(s*.72,.26,.05),.020,G,8); [ball(p,s*.72,y,.035,.035,K,8) for y in (-.25,.25)]; ball(p,s*.72,0,1.74,.040,G,9)
    p.rod((-.72,0,1.62),(.72,0,1.62),.018,G,8); p.b(0,0,.17,1.42,.40,.03,W)
    for i,(c,c2,L) in enumerate((('#ff5fae','#ffe04a',.72),('#ffe04a','#ff5a7a',.95),('#4fc4ff','#ffffff',.66),('#2a2f45','#ffd257',.80),('#b07aff','#5ff0c8',1.0),('#ff5a4a','#ffffff',.70),('#4fe08a','#ffe04a',.86))):
        x=-.57+i*.19; C=p.c(c); C2=p.c(c2); p.tube([(x,0,1.63),(x,.018,1.67),(x,0,1.60),(x,0,1.54)],.007,K,4)
        p.loft([[(x+a*w,b,z) for a,b in ((-1,-d),(1,-d),(1,d),(-1,d))] for z,w,d in ((1.55,.03,.05),(1.46,.060,.21),(1.28,.060,.17),(1.52-L,.072,.23))],C); p.b(x,0,1.55-L,.150,.47,.035,C2,True); p.b(x,-.10,1.42,.128,.030,.05,C2,True) if i%2 else None
        [ball(p,x-.066,-.12+.08*(k%4),1.38-.10*(k//4)-.04*(k%2),.012,C2,5) for k in range(12)]; [ball(p,x,-.222,1.36-.11*k,.014,C2,6) for k in range(4)]
    for x,c,k in ((-.48,'#e8493c',0),(-.05,'#ffe04a',1),(.42,'#8a5a44',2)):      # hats in a row
        p.pot([(.17,.19),(.175,.20),(.11,.215),(.11,.30 if k!=1 else .40),(.085,.32 if k!=1 else .42)] if k!=1 else [(.13,.19),(.12,.22),(.004,.48)],16,p.c(c),x,0); p.pot([(.114,.225),(.114,.255)],16,p.c('#ffffff'),x,0,True) if k!=1 else [ball(p,x+.10*cos(a),.10*sin(a),.25,.018,p.c('#ff5a7a'),6) for a in (pi*q/3 for q in range(6))]
@prop('StarPouf',.0)
def _(p):      # a seat like a star, .43 high, .7 across
    T=p.c('#ffffff',tint=True); D=p.c('#cfc6e6',tint=True); K=p.c(KK)
    def st(r,z,k=.66): return [((r if j%2==0 else r*k)*cos(pi/2+pi*j/5),(r if j%2==0 else r*k)*sin(pi/2+pi*j/5),z) for j in range(10)]
    p.loft([st(.33,.0),st(.33,.05)],K,fine=True); p.loft([st(.36,.05),st(.38,.10),st(.38,.27),st(.36,.30)],D,fine=True); p.loft([st(.37,.30),st(.395,.33),st(.39,.39),st(.35,.425),st(.20,.435)],T,fine=True); p.pot([(.03,.43),(.02,.445)],8,D,0,0,True)
@prop('Jukebox',.012)
def _(p):      # 1.0 wide, .6 deep, 1.62 high: an arch of coloured light
    K=p.c('#3a2a78'); W=p.c('#b98a5e'); G=p.c(YE); S=p.c('#e4e0f2'); arch=lambda hw,zt,n=16:[(-hw,.10)]+[(-hw*cos(pi*k/n),zt-hw+hw*sin(pi*k/n)) for k in range(n+1)]+[(hw,.10)]
    plate(p,arch(.50,1.62),.02,.52,p.c('#8a4a34')); p.b(0,.02,.05,1.04,.56,.10,p.c(NIGHT))
    for i,c in enumerate(('#ff5a7a','#ffb03d','#5fe08a','#4fc4ff')):      # bent tubes of light
        a=arch(.465-i*.045,1.585-i*.045,18); P_=[(x,-.262,z if z>.2 else .16) for x,z in a]; p.tube(P_,.020,p.c(c,True),6)
    plate(p,arch(.285,1.395),-.245,.03,p.c('#fff0c4',True)); p.b(0,-.27,.36,.56,.05,.44,p.c('#7a5fd0')); [p.rod((-.22+.088*k,-.30,.16),(-.22+.088*k,-.30,.56),.014,G,6) for k in range(6)]; p.disc(0,.36,0,.11,-.33,-.30,G,18); star(p,0,.36,.085,-.334,p.c('#ff5fae'),.012)
    p.b(0,-.30,.66,.60,.14,.06,S); [p.b(-.24+.053*k,-.315,.695,.036,.06,.014,p.c(RAIN[k%6]),True) for k in range(10)]
    p.disc(0,1.10,0,.175,-.275,-.262,p.c('#2a2f45'),24); [p.disc(0,1.10,r,r+.008,-.279,-.274,p.c('#5a628c',line=False),24) for r in (.075,.105,.135,.160)]; p.disc(0,1.10,0,.055,-.283,-.274,p.c('#ff5fae'),14); p.disc(0,1.10,0,.010,-.29,-.28,S,8); p.tube([(.20,-.28,1.24),(.17,-.285,1.10),(.10,-.285,1.04)],.010,S,6)
    for k in range(6): p.fr(-.20+.08*k,.80,.068,.055,p.c(('#ffffff','#ffd0e6')[k%2],True),-.262,.006); p.fr(-.20+.08*k,.805,.05,.008,p.c('#5a3fc0',True),-.269,.002)

# ================================================================ the bathhouse
CED,CED2,CED3,TAT,TATE,IND='#c98f5e','#a06a42','#6d452e','#c9cf8f','#3f6a52','#2f4a8a'
@prop('Bandai',.012)
def _(p):      # the keeper's high desk: 1.9 wide, .85 deep, its board 1.12 high; the guests at -y, the keeper stands behind it (+y)
    O=p.c(CED); O2=p.c(CED2); O3=p.c(CED3); G=p.c('#ffc93c'); C=p.c('#f2dcae'); p.b(0,0,.06,1.94,.84,.12,O3); p.b(0,-.02,.56,1.84,.74,.90,O)
    for x in (-.90,.90): p.b(x,-.37,.60,.12,.12,1.16,O2); p.pot([(.075,1.18),(.075,1.20),(.045,1.225),(.075,1.27),(.070,1.31),(.012,1.365)],12,G,x,-.37)
    p.b(0,-.40,.20,1.72,.05,.08,O2); p.b(0,-.40,.96,1.72,.05,.09,O2)
    p.b(0,-.06,1.10,2.02,.88,.045,O2); p.b(0,-.06,1.124,1.92,.80,.012,O,True)
    for x in (-.62,.62):      # carved boards at the sides: waves
        p.fr(x,.58,.42,.62,C,-.388,.012); [plate(p,[(x-.19+.38*k/10,.34+j*.115+.045*abs(sin(pi*k/10*2+j*1.57))) for k in range(11)]+[(x+.19,.32+j*.115),(x-.19,.32+j*.115)],-.408,.012,p.c(('#5b9cc4','#7fb4d8','#a9d0e6')[j%3]),True) for j in range(3)]; p.disc(x,.79,0,.055,-.412,-.40,p.c('#e8493c'),14); [p.fr(x+s*.215,.58,.03,.66,O2,-.386,.026) for s in (-1,1)]
    p.fr(0,.58,.72,.68,O2,-.386,.022); p.fr(0,.58,.64,.60,p.c(IND),-.408,.008)      # (the game hangs the drawn sign here)
    # raised rails beside the keeper, with their knobs
    for s in (-1,1): p.b(s*.95,.05,1.30,.05,.60,.05,O2); [p.rod((s*.95,y,1.12),(s*.95,y,1.28),.018,O,7) for y in (-.16,.05,.28)]; ball(p,s*.95,.36,1.31,.040,G,9)
    # a box for the coins with its slot, a tray, the abacus, towels and soap for sale, a little lamp
    p.b(-.28,-.28,1.165,.30,.20,.07,O3); p.b(-.28,-.28,1.203,.25,.15,.008,p.c('#4f7f5a',line=False),True); [p.pot([(.018,1.207),(.018,1.214)],9,p.c(('#ffd257','#d8dce6','#d98a5a')[k%3]),-.36+.042*k,-.26-.03*(k%2),True) for k in range(5)]
    p.b(.12,-.24,1.150,.34,.15,.04,O3); p.b(.12,-.24,1.166,.30,.115,.012,C,True)
    for k in range(9): x=-.02+.035*k; p.rod((x,-.295,1.180),(x,-.185,1.180),.003,O3,4); [p.pot([(.004,1.170),(.0155,1.180),(.004,1.190)],7,p.c('#e8493c' if k==4 else '#4a3020'),x,-.285+.021*q+(.028 if q>(k*3)%4 else 0),True) for q in range(4)]
    for i,c in enumerate(('#7fb4d8','#fff6e4','#f7b3c8','#fff6e4','#a9d8b8')): p.b(.52,-.20,1.150+i*.036,.26,.19,.032,p.c(c)); p.fr(.52,1.150+i*.036,.20,.008,p.c('#4f8ad6' if c=='#fff6e4' else '#ffffff',line=False),-.296,.003)
    for i,c in enumerate(('#ff9fb8','#a9e0c0','#ffe08a')): p.b(.79,-.30+.10*i,1.152,.10,.07,.045,p.c(c)); p.b(.79,-.30+.10*i,1.176,.06,.04,.004,p.c('#ffffff',line=False),True)
    p.pot([(.07,1.125),(.065,1.14),(.012,1.15),(.012,1.20)],12,O3,-.72,-.06); L=p.c('#ffe6a8',True); p.b(-.72,-.06,1.32,.17,.17,.22,L,True); [p.b(-.72+a*.088,-.06+b*.088,1.32,.016,.016,.26,O3,True) for a in (-1,1) for b in (-1,1)]; [p.b(-.72,-.06,z,.20,.20,.016,O3,True) for z in (1.20,1.44)]; [p.b(-.72,-.06,z,.178,.178,.008,O3,True) for z in (1.28,1.36)]
@prop('ShoeLockers',.010)
def _(p):      # wooden lockers for the shoes: 1.75 wide, 1.16 high, .36 deep, back at 0; each with its wooden key, some keys gone
    O=p.c(CED); O2=p.c(CED2); O3=p.c(CED3); T=p.c('#f2dcae'); p.b(0,-.17,.58,1.75,.34,1.10,O2); p.b(0,-.17,.03,1.69,.30,.06,O3); p.b(0,-.18,1.15,1.82,.40,.04,O); num=0
    for r in range(4):
        for i in range(6):
            x=-.72+.288*i; z=.205+.252*r; p.fr(x,z,.262,.226,O if (i+r)%2 else p.c('#d6a070'),-.34,.018); num+=1
            if num%5!=2: p.b(x+.07,-.385,z,.045,.05,.085,T); p.b(x+.07,-.412,z+.01,.022,.004,.035,O3,True)
            else: p.fr(x+.07,z,.05,.012,O3,-.358,.004)
            p.disc(x-.06,z+.045,0,.026,-.364,-.358,p.c('#fff6e4',line=False),10); p.fr(x-.06,z+.045,.006 if num%3 else .020,.026,O3,-.364,.003)
@prop('BasketShelf',.010)
def _(p):      # wicker baskets for the clothes: 2.0 wide, 1.62 high, .46 deep, back at 0
    O=p.c(CED); O2=p.c(CED2); W=p.c('#e0b878'); W2=p.c('#b98a4e'); W3=p.c('#c9a060',line=False); p.b(0,-.01,.82,1.96,.02,1.58,p.c('#b98058')); [p.b(x,-.23,.82,.045,.46,1.62,O2) for x in (-1.0,-.335,.335,1.0)]; Z=(.09,.48,.87,1.26,1.61); [p.b(0,-.23,z,2.05,.48,.035,O) for z in Z]; rnd=random.Random(11)
    for r in range(4):
        for i in range(3):
            x=-.667+.667*i; z=Z[r]+.018
            if (r,i) in ((2,2),(1,0)): 
                if r==2: [p.b(x-.13+.26*(k%2),-.23,z+.03+.05*(k//2),.24,.30,.045,p.c(('#fff6e4','#8fc8e8','#f7b3c8','#fff6e4')[k])) for k in range(4)]
                continue
            hw,hd,h=.27,.19,.20; p.loft([rrect(hw*.92,hd*.92,.05,z,x,-.25,2),rrect(hw,hd,.06,z+h,x,-.25,2),rrect(hw+.012,hd+.012,.06,z+h+.018,x,-.25,2),rrect(hw-.02,hd-.02,.05,z+h+.018,x,-.25,2),rrect(hw-.03,hd-.03,.05,z+h-.06,x,-.25,2)],W)
            for k in range(4): u=.94+.018*k; p.loft([rrect(hw*u+.004,hd*u+.004,.055,z+.030+.045*k+e,x,-.25,2) for e in (0,.014)],W2 if k%2 else W3,fine=True)
            [p.b(x-.21+.07*k,-.25-hd*.985,z+.10,.010,.012,.17,W2,True) for k in range(7)]
            k=(r*3+i)%4
            if k!=3: c=('#4f8ad6','#e8655f','#fff6e4')[k]; soft(p,x-.05,-.25,z+h+.0,.32,.26,.09,p.c(c),.04,.1); soft(p,x+.12,-.23,z+h+.01,.16,.22,.08,p.c(('#fff6e4','#ffd257','#54b39c')[k]),.035,-.1)
@prop('BathLockers',.010)
def _(p):      # wooden lockers for the clothes: 1.9 wide, 1.75 high, .46 deep, back at 0; keys on rubber bands
    O=p.c(CED); O2=p.c(CED2); O3=p.c(CED3); p.b(0,-.22,.88,1.90,.44,1.70,O2); p.b(0,-.22,.04,1.84,.40,.08,O3); p.b(0,-.23,1.75,1.98,.50,.05,O); n=0
    for r in range(3):
        for i in range(4):
            x=-.69+.46*i; z=.37+.545*r; n+=1; p.fr(x,z,.425,.51,O if (i+r)%2 else p.c('#d6a070'),-.44,.020); p.fr(x,z,.33,.41,p.c('#b98058'),-.460,.004); [p.fr(x,z-.15+.10*k,.32,.05,p.c('#dcae80'),-.462,.006) for k in range(4)]; p.disc(x,z+.205,0,.035,-.472,-.462,p.c('#fff6e4'),12); p.fr(x,z+.205,.008,.032,O3,-.472,.003); n%2 and p.fr(x+.012,z+.205,.020,.008,O3,-.472,.003)
            if n%4!=3: q=(x+.17,-.478,z+.02); p.disc(q[0],q[2],0,.020,-.485,-.46,p.c('#cfd6e4'),9); p.ring((q[0],-.480,q[2]-.055),.042,.007,p.c(('#4f8ad6','#e8493c','#54b39c')[n%3]),'y',12,5)
@prop('Vanity',.010)
def _(p):      # a long mirror, a shelf with hair dryers, tonic, combs; two stools: 1.8 wide, the wall at 0
    O=p.c(CED); O2=p.c(CED2); O3=p.c(CED3); M=p.c('#cfeaf7'); W=p.c('#fbfaf4'); G=p.c('#ffffff',line=False); p.b(0,-.025,1.42,1.80,.05,.98,O2); p.fr(0,1.42,1.70,.88,M,-.05,.006)
    for a,w in ((-.55,.10),(-.40,.04),(.35,.07)): plate(p,[(a-.16,1.02),(a-.16+w,1.02),(a+.16+w,1.82),(a+.16,1.82)],-.058,.003,G,True)
    [p.pot([(.040,1.93),(.05,1.96),(.04,2.0)],10,p.c('#fff3cf',True),x,-.09) for x in (-.6,0,.6)]; p.b(0,-.05,1.925,1.84,.08,.035,O2)
    p.b(0,-.21,.80,1.90,.42,.045,O); p.b(0,-.02,.70,1.80,.04,.16,O2); [p.b(s*.88,-.20,.39,.05,.36,.78,O2) for s in (-1,1)]; p.b(0,-.10,.24,1.72,.03,.10,O2)
    for x,c in ((-.62,'#ff8fae'),(.50,'#7fd0ea')): p.rod((x-.02,-.20,.875),(x+.12,-.26,.875),.045,p.c(c),10,.052); p.rod((x+.12,-.26,.875),(x+.17,-.281,.875),.034,p.c(NIGHT),10); p.rod((x+.02,-.215,.86),(x-.02,-.33,.835),.020,p.c(c),7); p.tube([(x-.02,-.33,.83),(x-.10,-.30,.83),(x-.14,-.16,.83),(x-.10,-.05,.90)],.007,p.c(NIGHT),5)
    for i,(c,c2,h) in enumerate((('#54b98a','#ffd257',.16),('#e8b04a','#e8493c',.19),('#7fb4e8','#ffffff',.14),('#f2dcae','#6d452e',.17))): x=-.22+.095*i; p.pot([(.030,.823),(.034,.835),(.034,.823+h*.7),(.014,.823+h*.88),(.014,.823+h)],10,p.c(c),x,-.12); p.pot([(.0355,.86),(.0355,.90)],10,p.c('#fff6e4',line=False),x,-.12,True); p.pot([(.017,.823+h),(.017,.84+h)],8,p.c(c2),x,-.12,True)
    p.pot([(.038,.823),(.042,.92)],10,p.c('#fff6e4'),.20,-.14); [p.b(.20+.014*k,-.14,.95,.006,.022,.12,p.c(RAIN[k+2]),True) for k in (-1,0,1)]; p.b(.78,-.18,.86,.14,.18,.08,p.c('#fff6e4')); p.b(.78,-.18,.905,.06,.09,.03,p.c('#ffffff'),True)
    for x in (-.45,.45): p.pot([(.17,.0),(.16,.02),(.03,.04),(.03,.40)],12,p.c('#8d97ad'),x,-.62); p.pot([(.17,.40),(.185,.42),(.185,.465),(.16,.485)],14,p.c('#e8493c'),x,-.62)
@prop('MassageChair',.0)
def _(p):      # the old chair that kneads one's back: .85 wide, 1.1 deep, 1.25 high; one sits looking to -y; seat .47
    L=p.c('#8a4a3a'); L2=p.c('#a9604a'); L3=p.c('#6d382e'); K=p.c(NIGHT); W=p.c('#f2dcae'); p.b(0,.10,.10,.70,.74,.16,K); soft(p,0,.0,.32,.56,.74,.28,L2,.06)
    for s in (-1,1): soft(p,s*.355,.05,.40,.17,.86,.44,L,.06); p.b(s*.355,-.04,.63,.13,.60,.035,W)
    P=lambda u,v,o:(u,.30+v*.30-o*.95,.42+v*.95+o*.30)      # the back, leaning; two rollers show through it
    def cushion(u0,u1,v0,v1,o,t,c): R=[]; [R.append([P(a,b,q) for a,b in ((u0+k,v0+k),(u1-k,v0+k),(u1-k,v1-k),(u0+k,v1-k))]) for q,k in ((o-.12,.03),(o-.10,0),(o+t-.03,0),(o+t,.04))]; p.loft(R,c,fine=True)
    cushion(-.30,.30,.0,.84,0,.10,L); [cushion(-.24,.24,.06+.19*k,.23+.19*k,.10,.035,L2) for k in range(3)]; cushion(-.20,.20,.64,.82,.10,.07,W)
    soft(p,0,-.47,.26,.52,.20,.36,L,.06); [soft(p,s*.13,-.56,.27,.17,.06,.28,L3,.02) for s in (-1,1)]
    p.b(.43,-.18,.50,.05,.14,.20,p.c('#cfd6e4')); p.b(.458,-.18,.55,.008,.09,.04,p.c('#8ff0b0',True),True); p.b(.458,-.18,.47,.008,.05,.012,K,True); p.rod((-.36,-.22,.65),(-.36,-.22,.70),.012,K,6); ball(p,-.36,-.22,.715,.026,p.c('#e8493c'),8)
@prop('ElectricFan',.0)
def _(p):      # 1.12 high, looking to -y
    M=p.c('#6fc4b4'); W=p.c('#fbfaf4'); K=p.c(NIGHT); G=p.c('#e4f0ee'); p.pot([(.19,0),(.19,.03),(.15,.06),(.04,.08)],18,M); [p.b(-.06+.04*k,-.14,.055,.026,.03,.02,p.c(('#e8493c','#fbfaf4','#fbfaf4','#fbfaf4')[k]),True) for k in range(4)]; p.rod((0,0,.06),(0,0,.80),.020,W,9); p.rod((0,.17,.86),(0,-.02,.86),.075,M,14,.085)
    for a in (pi/2+2*pi*k/3 for k in range(3)): p.loft([[(.03*cos(a-.6),-.085,.86+.03*sin(a-.6)),(.215*cos(a-.55),-.070,.86+.215*sin(a-.55)),(.235*cos(a),-.090,.86+.235*sin(a)),(.215*cos(a+.45),-.115,.86+.215*sin(a+.45)),(.03*cos(a+.6),-.105,.86+.03*sin(a+.6))],[(.03*cos(a-.6),-.079,.86+.03*sin(a-.6)),(.215*cos(a-.55),-.064,.86+.215*sin(a-.55)),(.235*cos(a),-.084,.86+.235*sin(a)),(.215*cos(a+.45),-.109,.86+.215*sin(a+.45)),(.03*cos(a+.6),-.099,.86+.03*sin(a+.6))]],p.c('#8fd8ee'),fine=True)
    [p.ring((0,y,.86),r,w,W if r<.27 else M,'y',26,5) for y,r,w in ((-.10,.27,.010),(-.155,.20,.005),(-.165,.12,.005))]; [p.tube([(.27*cos(a),-.10,.86+.27*sin(a)),(.20*cos(a),-.155,.86+.20*sin(a)),(.05*cos(a),-.170,.86+.05*sin(a))],.0045,W,4) for a in (2*pi*k/16 for k in range(16))]; p.disc(0,.86,0,.05,-.18,-.165,M,14)
    for k,c in ((-1,'#ff8fae'),(1,'#ffe04a')): p.tube([(k*.03,-.18,.84),(k*.05,-.30,.80),(k*.03,-.40,.83),(k*.06,-.50,.80)],.006,p.c(c,line=False),4)
@prop('TatamiBench',.010)
def _(p):      # a platform to rest on: 2.6 by 1.7, .36 high, three mats
    O=p.c(CED); O2=p.c(CED2); O3=p.c(CED3); T=p.c(TAT); T2=p.c('#b9c07e',line=False); E=p.c(TATE,line=False); p.b(0,0,.05,2.40,1.50,.10,O3); p.b(0,0,.19,2.56,1.66,.20,O2); p.b(0,0,.305,2.66,1.76,.05,O)
    for x0,x1,y0,y1 in ((-1.25,-.42,-.80,.80),(-.41,.41,-.80,.80),(.42,1.25,-.80,.80)):
        p.b((x0+x1)/2,(y0+y1)/2,.342,x1-x0-.008,y1-y0,.032,T); [p.b(x,(y0+y1)/2,.359,.045,y1-y0-.004,.004,E,True) for x in (x0+.03,x1-.03)]; [p.b((x0+x1)/2,y0+.08+.12*k,.3585,x1-x0-.11,.010,.002,T2,True) for k in range(13)]
    for i in range(7): p.fr(-1.08+.36*i,.18,.30,.12,O,-.83,.012)
@prop('ShogiSet',.0)
def _(p):      # a thick board on its feet with a game under way, the captured pieces on their stands: .15 high
    O=p.c('#e8bd78'); K=p.c('#5a3d28',line=False); O2=p.c('#b98a4e'); [p.pot([(.022,0),(.034,.02),(.022,.035)],8,O2,x,y) for x in (-.13,.13) for y in (-.15,.15)]; p.b(0,0,.085,.36,.40,.10,O)
    for k in range(10): p.b(-.153+.034*k,0,.136,.003,.342,.002,K,True); p.b(0,-.171+.038*k,.136,.306,.003,.002,K,True)
    rnd=random.Random(5)
    for r,cs in ((0,range(9)),(1,(1,7)),(2,(0,2,3,5,6,8)),(3,(4,1)),(5,(4,7)),(6,(0,1,3,5,6,8)),(7,(1,7)),(8,range(9))):
        for c in cs: x,y=-.136+.034*c,-.152+.038*r; s=1 if r>4 else -1; q=[(-.011,.012),(.011,.012),(.009,-.006),(0,-.013),(-.009,-.006)]; heap(p,([(x+a,y+b*s) for a,b in q][::s],.137,.147),p.c('#f7dca4')); p.b(x,y,.148,.004,.014,.002,K,True)
    for s in (-1,1): p.b(s*.27,s*.10,.05,.11,.11,.10,O2); [p.b(s*.27-.025+.05*(k%2),s*.10-.02+.04*(k//2),.105,.020,.024,.010,p.c('#f7dca4'),True) for k in range(3)]
@prop('TeaTray',.0)
def _(p):
    p.pot([(.17,0),(.185,.015),(.19,.03),(.175,.03),(.165,.012)],20,p.c('#8a3a2c')); p.pot([(.045,.012),(.075,.05),(.070,.10),(.035,.12),(.012,.13),(.016,.145)],14,p.c('#4f7f8a'),-.05,.03); p.rod((-.12,.03,.07),(-.155,.03,.11),.012,p.c('#4f7f8a'),7,.008); p.tube([(-.09,.03,.11),(-.05,.03,.19),(.0,.03,.11)],.007,p.c(CED3),6)
    for x,y in ((.09,.05),(.06,-.08)): p.pot([(.022,.012),(.033,.03),(.035,.07)],11,p.c('#fff6e4'),x,y); p.pot([(.031,.062),(.031,.066)],10,p.c('#a9b84a',line=False),x,y,True)
    p.pot([(.03,.012),(.06,.025),(.063,.03)],12,p.c('#fff6e4'),-.06,-.10); [ball(p,-.06+.022*cos(k*2.1),-.10+.022*sin(k*2.1),.045,.020,p.c(('#f7b3c8','#fff6e4','#a9d08a')[k]),8) for k in range(3)]
@prop('BucketStack',.0)
def _(p):      # wash buckets heaped to a hill, stools beside them: 1.5 wide, .5 deep
    Y=p.c('#ffd23f'); Y2=p.c('#e8b020'); R=p.c('#e8493c',line=False)
    def bucket(x,y,z): p.pot([(.128,z+.115),(.130,z+.105),(.112,z),(.10,z-.0)][::-1],16,Y,x,y); p.pot([(.1315,z+.103),(.1315,z+.116)],16,Y2,x,y,True); p.pot([(.070,z-.001),(.070,z+.001)],12,R,x,y,True)
    def down(x,y,z): p.pot([(.132,z),(.132,z+.014),(.126,z+.016),(.108,z+.108),(.10,z+.112)],16,Y,x,y); p.pot([(.1335,z),(.1335,z+.014)],16,Y2,x,y,True); p.pot([(.060,z+.112),(.060,z+.1135)],12,R,x,y,True)
    for r,n in enumerate((4,3,2,1)):
        for i in range(n): down(-.28-.137*(n-1)+.274*i,0,.113*r)
        r<2 and [down(-.28-.137*(n-2)+.274*i,.20,.113*r) for i in range(n-1)]
    W=p.c(WL); W2=p.c(WD)
    for q in range(3): z=.20*q; p.pot([(.15,z),(.165,z+.03),(.165,z+.17),(.155,z+.195)],12,W if q%2==0 else p.c('#d6ac74'),.62,.02); p.pot([(.169,z+.05),(.169,z+.075)],12,W2,.62,.02,True)
@prop('BathWall',.008)
def _(p):      # the low wall between the wood and the tiles: 1.0 along x, .90 high; boards to -y, tiles to +y
    O=p.c(CED); O2=p.c(CED2); O3=p.c(CED3); G=p.c('#eef8f8'); T=[p.c(c,line=False) for c in ('#bfe3ea','#9fd2df','#83c0d2')]; p.b(0,-.02,.05,1.0,.13,.10,O3); p.b(0,-.02,.46,1.0,.08,.74,O2); p.b(0,.045,.46,1.0,.05,.80,G); p.b(0,.0,.88,1.0,.22,.05,O); [p.fr(-.4375+.125*k,.47,.112,.70,O if k%2 else p.c('#d6a070'),-.058,.016) for k in range(8)]; p.fr(0,.80,1.0,.05,O2,-.072,.012); rnd=random.Random(3)
    [p.b(-.4375+.125*i,.073,.115+.125*j,.112,.012,.112,rnd.choice(T),True) for i in range(8) for j in range(6)]
@prop('Duckboard',.006)
def _(p): [p.b(-.45+.10*k,0,.030,.082,.50,.020,p.c('#d6ac74')) for k in range(10)]; [p.b(0,y,.010,1.0,.06,.02,p.c(WD)) for y in (-.17,.17)]      # a grating to step on, 1.0 by .5
@prop('PendulumClock',.008)
def _(p):      # on the wall at 0: .42 wide, .95 high, its middle at 0
    O=p.c(CED3); O2=p.c(CED2); G=p.c('#ffc93c'); W=p.c('#fffdf6'); K=p.c(INK,line=False); plate(p,[(-.19,-.30),(-.13,-.42),(.13,-.42),(.19,-.30),(.19,.02),(-.19,.02)],-.06,.12,O2); p.disc(0,.20,0,.235,-.13,0,O,8); p.disc(0,.20,0,.185,-.145,-.13,G,24); p.disc(0,.20,0,.165,-.152,-.145,W,24); [p.box((.135*sin(pi*k/6),-.154,.20+.135*cos(pi*k/6)),(.010 if k%3 else .016,.004,.010 if k%3 else .028),K,fine=True) for k in range(12)]
    p.bar((0,-.157,.20),(.055,-.157,.255),.016,.005,K,out=(0,1,0)); p.bar((0,-.160,.20),(-.03,-.160,.325),.011,.005,K,out=(0,1,0)); p.disc(0,.20,0,.014,-.168,-.155,G,8); p.fr(0,-.19,.26,.30,p.c('#3a2a24'),-.12,.006); p.rod((0,-.132,-.04),(.035,-.132,-.24),.006,G,5); p.disc(.037,-.25,0,.045,-.14,-.127,G,16); p.pot([(.05,.44),(.03,.47),(.004,.52)],8,G,0,-.05)
@prop('Bonsai',.0)
def _(p):      # a small old pine in its dish: .5 wide, .45 high
    p.loft([rrect(.17,.11,.03,z,n=2) if z<.05 else rrect(.19,.125,.03,z,n=2) for z in (0.,.02,.08,.09)],p.c('#3f6f9a')); p.loft([rrect(.175,.11,.03,z,n=2) for z in (.088,.095)],p.c('#7f9a4a',line=False),fine=True); W=p.c('#7a5034'); p.tube(along([(-.03,0,.09),(-.07,0,.16),(.02,0,.23),(.05,0,.30),(0,0,.38)],4),.022,W,7); p.tube(along([(.0,0,.21),(.10,0,.25),(.17,0,.26)],3),.012,W,6); p.tube([(-.06,0,.15),(-.15,0,.19)],.012,W,6)
    for x,z,r in ((-.17,.21,.085),(.18,.29,.095),(-.03,.41,.12),(.07,.36,.09)): egg(p,(x,0,z),(r,r*.8,r*.42),p.c('#3f8a5a'),11,6); egg(p,(x-.01,-.015,z+r*.16),(r*.75,r*.6,r*.32),p.c('#6fb56a'),10,5)
@prop('BottleCrate',.006)
def _(p):      # for the empty milk bottles: .46 by .34, .28 high
    B=p.c('#4f8ad6'); B2=p.c('#3a6cb4'); p.b(0,0,.02,.44,.32,.04,B2); [p.b(s*.225,0,z,.02,.34,.05,B) for s in (-1,1) for z in (.09,.17,.25)]; [p.b(0,s*.165,z,.46,.02,.05,B) for s in (-1,1) for z in (.09,.17,.25)]; [p.b(a*.22,b*.16,.14,.03,.03,.28,B) for a in (-1,1) for b in (-1,1)]
    for i in range(4):
        for j in range(3):
            if (i,j) in ((2,0),(3,2),(0,1)): continue
            x,y=-.15+.10*i,-.10+.10*j; p.pot([(.038,.04),(.038,.18),(.022,.23),(.026,.255)],9,p.c('#e4f0ee' if (i+j)%3 else '#f3dcc0'),x,y,True)
