"""lot 8: the coin laundry (its machines, the loads one carries, the furniture) and the neon sign of the bar. Fronts look to -y; "wall" things have the wall at y = 0"""
import sys; sys.path.insert(0,'.')
exec(open('lot6.py').read().split('# ---------------------------------------------------------------- the kitchen')[0])
AQ,AQ2,AQ3,LEM,COR,WHI,STL,STL2,NAV='#5cc8d8','#2f9fb8','#bfeaf0','#ffd257','#ff8f70','#f7fafa','#cbd5e2','#94a1b8','#39415e'
only=sys.argv[1:]      # python3 lot8.py [names]: only these
class Skip(Exception): pass
def make(name,bevel,f):
    if only and name not in only: return
    p=A(name,bevel); f(p); p.finish()
# ---------------------------------------------------------------- small helpers
def ported(p,w,z0,z1,cz,r,yf,yb,deep,c,n=32):
    """a box with a round hole in its front, "deep" metres into it"""
    an=[2*pi*(k+.5)/n for k in range(n)]
    for q in (math.atan2(z1-cz,w/2),math.atan2(z1-cz,-w/2),math.atan2(z0-cz,-w/2)+2*pi,math.atan2(z0-cz,w/2)+2*pi):
        k=min(range(n),key=lambda i:abs(an[i]-q%(2*pi))); an[k]=q%(2*pi)
    def sq(y):
        o=[]
        for a in an: t=min((w/2)/max(abs(cos(a)),1e-6),((z1-cz) if sin(a)>0 else (cz-z0))/max(abs(sin(a)),1e-6)); o.append((t*cos(a),y,cz+t*sin(a)))
        return o
    ci=lambda y:[(r*cos(a),y,cz+r*sin(a)) for a in an]
    p.loft([sq(yb),sq(yf),ci(yf),ci(yf+deep)],c)
def drum(p,cz,r,yf,deep,wall,back,hole,rib,line=True):
    """the inside of a machine, empty: a steel barrel full of little holes, three ribs"""
    g=lambda q,y,n=28:[(q*cos(2*pi*k/n),y,cz+q*sin(2*pi*k/n)) for k in range(n)]
    y1=yf+deep-.012; p.loft([g(r-.012,y1),g(r-.004,yf+.004),g(r+.004,yf+.004),g(r+.004,y1+.006)],wall,fine=True)
    p.disc(0,cz,0,r-.012,y1-.006,y1,back,28)
    for q,m in ((.045,0),(.38*r,6),(.62*r,11),(.84*r,16)):
        for k in range(m): a=2*pi*k/m+.2; p.disc(q*cos(a),cz+q*sin(a),0,.010,y1-.010,y1-.006,hole,6)
    p.disc(0,cz,0,.030,y1-.030,y1-.006,rib,12)
    for k in range(3):
        a=pi/2+2*pi*k/3+.35; u,v=V((cos(a),0,sin(a))),V((-sin(a),0,cos(a))); P=lambda s,h,y:V((0,y,cz))+u*(r-.014-h)+v*s
        p.loft([[P(-.05,0,y),P(.05,0,y),P(.018,.062,y),P(-.018,.062,y)] for y in (yf+.05,y1-.008)],rib,fine=True)
    for row in range(3):
        for k in range(13):
            a=2*pi*(k+.5*(row%2))/13; u,v=V((cos(a),0,sin(a))),V((-sin(a),0,cos(a))); y=yf+.08+row*(deep-.13)/2.6; c0=V((0,y,cz))+u*(r-.0125)
            p.loft([[c0+v*a_*.012+V((0,b_*.012,0))-u*h for a_,b_ in ((-1,-1),(1,-1),(1,1),(-1,1))] for h in (0,.003)],hole,fine=True)
SEG={'0':'abcdef','1':'bc','2':'abged','3':'abgcd','4':'fgbc','5':'afgcd','6':'afgedc','7':'abc','8':'abcdefg','9':'abcfgd','-':'g',' ':''}
def digits(p,x,z,h,t,c,y):      # a lit number; x: its middle
    w=h*.52; k=h*.15; n=len(t); x0=x-(n-1)*w*.78
    for i,q in enumerate(t):
        cx=x0+i*w*1.56
        for s in SEG[q]:
            a,b,sw,sh={'a':(0,.5,1,0),'g':(0,0,1,0),'d':(0,-.5,1,0),'b':(.5,.25,0,1),'c':(.5,-.25,0,1),'f':(-.5,.25,0,1),'e':(-.5,-.25,0,1)}[s]
            p.fr(cx+a*w,z+b*(h-k),w-k*.3 if sw else k,k if sw else (h-k)/2-k*.1,c,y,.003)
def shine(p,cz,r,y,c):      # two streaks of light on a round glass
    for o,w in ((-.30,.10),(-.08,.035)):
        q=[(r*(-.62+(o+.30)*1.2),cz+r*.30),(r*(-.62+(o+.30)*1.2+w*1.4),cz+r*.24),(r*(-.16+(o+.30)*1.2+w*1.4),cz+r*.80),(r*(-.16+(o+.30)*1.2),cz+r*.86)]
        p.loft([[(a,y,b) for a,b in q],[(a,y+.003,b) for a,b in q]],c,fine=True)
def suds(p,rnd,n,x0,x1,z0,z1,y,r0,r1,c,c2):
    for i in range(n): x,z,r=rnd.uniform(x0,x1),rnd.uniform(z0,z1),rnd.uniform(r0,r1); egg(p,(x,y,z),(r,r*.55,r),(c,c2)[i%3==2],9,6)
def garment(p,cx,cz,r,a,c,c2,y,seed):      # something soft pressed to the glass, seen turning: a crooked blob with a fold
    rnd=random.Random(seed); x,z=cx+r[0]*cos(a),cz+r[0]*sin(a); n=9; q=[(x+r[1]*rnd.uniform(.72,1.15)*cos(2*pi*k/n),z+r[1]*rnd.uniform(.72,1.15)*sin(2*pi*k/n)) for k in range(n)]; q=smooth(q,3)
    p.loft([[(u,y,v) for u,v in q],[(x+(u-x)*.7,y-.030,z+(v-z)*.7) for u,v in q]],c,fine=True)
    f=along([(x-r[1]*.55*cos(a+1),y-.032,z-r[1]*.55*sin(a+1)),(x+r[1]*.12,y-.036,z+r[1]*.1),(x+r[1]*.55*cos(a+.7),y-.032,z+r[1]*.55*sin(a+.7))],3); p.tube(f,.008,c2,5)
# ---------------------------------------------------------------- the loads: .52 by .38, .30 high and the heap on it
def basket(p,rim):
    B=p.c(WHI); B2=p.c('#c3d0de'); H=p.c('#6f7f9c',line=False); R=p.c(rim)
    lv=lambda t:(.205+.045*t,.135+.043*t,.012+.222*t)      # half length, half depth, height
    p.loft([rrect(*lv(0)[:2],.05,.0,n=3),rrect(*lv(1)[:2],.06,lv(1)[2],n=3),rrect(lv(1)[0]-.014,lv(1)[1]-.014,.05,lv(1)[2],n=3),rrect(lv(0)[0]-.010,lv(0)[1]-.010,.045,.016,n=3)],B)
    p.loft([rrect(.262,.190,.066,.222,n=3),rrect(.264,.192,.067,.250,n=3),rrect(.240,.168,.056,.250,n=3),rrect(.238,.166,.055,.222,n=3)],R,loop=True)
    for s in (-1,1):
        for row in range(3):      # the slots
            t0,t1=.13+row*.25,.13+row*.25+.17
            for k in range(8):
                x=-.154+.044*k; a,b=lv(t0),lv(t1); f=1+.12*((t0+t1)/2)
                p.loft([[(x*f-.010,s*(a[1]+o),a[2]),(x*f+.010,s*(a[1]+o),a[2]),(x*f+.010,s*(b[1]+o),b[2]),(x*f-.010,s*(b[1]+o),b[2])] for o in (-.004,.0025)],H,fine=True)
            for k in range(4):
                y=-.075+.050*k; a,b=lv(t0),lv(t1)
                if row==2: continue
                p.loft([[(s*(a[0]+o),y-.010,a[2]),(s*(a[0]+o),y+.010,a[2]),(s*(b[0]+o),y+.010,b[2]),(s*(b[0]+o),y-.010,b[2])] for o in (-.004,.0025)],H,fine=True)
        a,b=lv(.68),lv(.90); p.loft([[(s*(a[0]+o),-.055,a[2]),(s*(a[0]+o),.055,a[2]),(s*(b[0]+o),.055,b[2]),(s*(b[0]+o),-.055,b[2])] for o in (-.004,.0035)],H,fine=True)
def heap(p,cx,cy,hx,hy,z0,h,c,seed,rough=.30,n=9,sharp=2.):
    """a crumpled heap: a dome whose surface goes up and down"""
    rnd=random.Random(seed); f=[(rnd.uniform(-1,1)*18,rnd.uniform(-1,1)*18,rnd.random()*6.28) for _ in range(5)]; R=[]
    m=22
    for i in range(n+1):
        t=i/n; q=(1-t**sharp)**.5 if t<1 else 0; ring=[]
        for k in range(m):
            a=2*pi*k/m; x,y=hx*q*cos(a),hy*q*sin(a); w=sum(sin(u*x*2+v*y*2+o) for u,v,o in f)/5+rnd.uniform(-.22,.22)
            e=1+rough*.35*w*(0 if i==0 else 1); ring.append((cx+x*e,cy+y*e,z0+h*t*(1 if i in(0,) else 1+rough*w*.55*(.4+q))))
        R.append(ring)
    R[-1]=[(cx+.004*cos(2*pi*k/m),cy+.004*sin(2*pi*k/m),R[-2][k%m][2]*0+z0+h*(1+.1*rough)) for k in range(m)]
    p.loft(R,c,fine=True)
def cloth(p,pts,w,t,c,c2=None,side=(1,0,0),end=None):
    """a sleeve, a leg, a towel hanging: a flat rounded band along pts, w wide (or a list), t thick"""
    P=along(pts,4); R=[]; n=len(P); w=w if isinstance(w,(list,tuple)) else (w,w)
    for i,q in enumerate(P):
        d=(V(P[min(i+1,n-1)])-V(P[max(i-1,0)])).normalized(); s=V(side); s=(s-d*s.dot(d)).normalized(); o=s.cross(d); ww=(w[0]+(w[1]-w[0])*i/(n-1))/2
        R.append([V(q)+s*ww*cos(2*pi*k/10)*1.0+o*t/2*(1 if sin(2*pi*k/10)>0 else -1)*abs(sin(2*pi*k/10))**.6 for k in range(10)])
    p.loft(R,c,fine=True)
    if c2 is not None: p.loft([[V(R[-2][k])*1.0+(V(R[-2][k])-V(P[-2]))*.10 for k in range(10)],[V(R[-1][k])+(V(R[-1][k])-V(P[-1]))*.10+(V(P[-1])-V(P[-2])).normalized()*.004 for k in range(10)]],c2,fine=True)
T1,T2,T3='#ffffff','#d5cfe0','#b3aac8'      # the load's own colour (the game's), its shade, its fold
def dirty(p):
    basket(p,AQ2); a,b,d=p.c(T1,tint=True),p.c(T2,tint=True),p.c(T3,tint=True); W=p.c('#f3ead8'); W2=p.c('#8b7a66',line=False); N=p.c('#59688c'); N2=p.c('#434f70')
    heap(p,.0,.0,.225,.155,.17,.17,b,3,.5); heap(p,-.095,-.03,.130,.110,.24,.165,a,5,.65); heap(p,.105,.035,.115,.100,.23,.155,N,9,.65); heap(p,.075,-.075,.100,.070,.24,.105,W,14,.6); heap(p,-.02,.085,.110,.070,.26,.125,a,21,.6)
    cloth(p,[(-.12,-.08,.335),(-.135,-.165,.315),(-.14,-.212,.25),(-.125,-.222,.15)],(.095,.075),.026,a,d); cloth(p,[(.15,-.02,.325),(.225,-.04,.31),(.285,-.045,.25),(.292,-.04,.13)],(.085,.070),.026,N,N2,(0,1,0))      # a sleeve over the front, a leg over the side
    cloth(p,[(.04,.10,.33),(.03,.17,.31),(.03,.212,.25),(.05,.222,.17)],(.09,.09),.022,b,d); cloth(p,[(.07,-.10,.330),(.072,-.170,.318),(.073,-.216,.265),(.074,-.224,.165)],.062,.030,W); cloth(p,[(.071,-.222,.178),(.085,-.226,.142),(.125,-.228,.128)],.060,.032,W,p.c(COR),(0,0,1)); p.box((.0735,-.236,.225),(.066,.010,.016),p.c(COR),fine=True)      # a sock
    for x,y,z,r in ((-.138,-.2275,.225,.017),(-.112,-.2275,.236,.010),(-.150,-.2415,.205,.013),(-.120,-.2375,.185,.009)): egg(p,(x,y,z),(r,r*.5,r*.8),W2,8,5)      # mud
def wet(p):
    basket(p,AQ2); a,b,d=p.c('#c9cfe6',tint=True),p.c('#a3abc9',tint=True),p.c('#828bb0',tint=True); D=p.c('#7fd0f5'); D2=p.c('#ffffff',line=False); S=p.c('#f4fbff'); S2=p.c('#cfeaf7')
    heap(p,0,0,.232,.160,.17,.095,b,4,.35,sharp=2.6)
    for x,y,r,s in ((-.12,-.05,.10,3),(.03,.05,.115,8),(.14,-.03,.09,12)):      # wrung out: twisted rolls
        n=16; R=[]
        for i in range(n+1):
            t=i/n; a0=-.5+s*.4; L=(t-.5)*.26; c0=V((x+L*cos(a0),y*(.8)+L*sin(a0)*.75,.262+.034*sin(pi*t)+.012*(s%3))); u=V((cos(a0),sin(a0)*.75,0)).normalized(); v=V((0,0,1)); w=u.cross(v); q=(.018+.032*sin(pi*(.08+.84*t)))
            R.append([c0+(w*cos(g)+v*sin(g))*q*(1+.22*cos(3*g+i*.75)) for g in (2*pi*k/14 for k in range(14))])
        p.loft(R,(a,a,a)[0] if s!=8 else p.c('#e6eaf4'),fine=True)
    cloth(p,[(-.05,-.10,.285),(-.055,-.170,.275),(-.055,-.206,.235),(-.050,-.214,.115)],(.10,.055),.018,a,d); cloth(p,[(.17,.0,.285),(.235,.0,.27),(.276,.0,.235),(.284,.0,.13)],(.09,.05),.018,a,d,(0,1,0))
    drop=lambda x,y,z,s:p.pot([(.0008,z+s*1.9),(s*.45,z+s*.9),(s*.92,z+s*.1),(s*.85,z-s*.45),(s*.45,z-s*.85),(.0008,z-s)],9,D,x,y,True)
    for x,y,z,s in ((-.050,-.216,.080,.014),(-.066,-.212,.040,.009),(.284,.0,.092,.013),(.10,-.200,.180,.012),(.105,-.196,.130,.008),(-.17,-.205,.200,.012),(.02,-.198,.165,.008)): drop(x,y,z,s); egg(p,(x-s*.3,y-s*.72,z+s*.1),(s*.22,s*.12,s*.3),D2,6,4)
    rnd=random.Random(5)
    for x,y,z,r in ((.165,-.105,.268,.034),(.128,-.120,.262,.024),(.198,-.080,.262,.022),(.158,-.118,.300,.018),(-.19,.07,.268,.030),(-.155,.095,.265,.022),(-.03,.115,.285,.026),(.005,.125,.270,.018),(.185,-.135,.258,.016)): egg(p,(x,y,z),(r,r,r),S if r>.02 else S2,10,7); egg(p,(x-r*.35,y-r*.75,z+r*.4),(r*.22,r*.16,r*.22),D2,6,4)
def fold(p,x,y,z,w,d,h,c,c2,rot=0):
    """one folded cloth: a rounded roll at the front (-y), its layers at the sides"""
    ca,sa=cos(rot),sin(rot); prof=[(d/2,-h/2),(-d/2+h/2,-h/2)]+[(-d/2+h/2-h/2*cos(a),-h/2*0+h/2*sin(a)) for a in (-pi/3,-pi/6,0,pi/6,pi/3)]+[(-d/2+h/2,h/2),(d/2,h/2)]
    p.loft([[(x+(u*ca-v*sa),y+(u*sa+v*ca),z+k*(1 if abs(u)<w/2-.001 else .82)) for v,k in prof] for u in (-w/2,-w/2+.012,w/2-.012,w/2)],c,fine=True)
    for s in (-1,1): p.box((x+s*(w/2+.0005)*ca-.01*sa,y+s*(w/2+.0005)*sa+.01*ca,z),(.004,d*.80,h*.14),c2,rot,fine=True)
def dry(p):
    basket(p,AQ2); a,b,d=p.c(T1,tint=True),p.c('#ece6f2',tint=True),p.c('#c9c1d8',tint=True); W=p.c('#fffdf4'); W2=p.c('#ffe9b8',line=False); G=p.c('#ffe27a',True)
    soft(p,0,0,.235,.44,.30,.10,b,.05); fold(p,-.105,-.01,.292,.20,.25,.055,a,d,.06); fold(p,-.10,.0,.342,.19,.24,.050,W,d,-.05); fold(p,-.105,-.005,.390,.185,.235,.050,a,d,.04)
    for x,y,z,c in ((.075,-.075,.305,a),(.165,-.070,.300,W),(.12,-.070,.362,b)):      # rolled towels, their ends to the front
        p.loft([[(x+r*cos(2*pi*k/14),yy,z+r*sin(2*pi*k/14)) for k in range(14)] for yy,r in ((y-.075,.036),(y-.065,.042),(y+.16,.042),(y+.17,.036))],c,fine=True)
        sp=[(x+(.006+.0265*i/16)*cos(i*.78),y-.0765,z+(.006+.0265*i/16)*sin(i*.78)) for i in range(17)]; p.tube(sp,.0034,d,4)
    fold(p,.125,.115,.300,.19,.09,.10,a,d)
    for x,y,z,s in ((-.215,-.150,.420,.030),(.235,-.10,.415,.024),(.02,-.13,.455,.018)):      # so clean that it sparkles
        p.loft([[(x+q*cos(pi/2*k/2)*1.,y+o,z+q*sin(pi/2*k/2)*1.25) for k,q in enumerate((s,s*.24)*4)] for o in (-.003,.003)],G,fine=True)
def parcel(p):
    a,b,d=p.c(T1,tint=True),p.c('#e3dcec',tint=True),p.c('#b9b0ca',tint=True); W=p.c('#fffdf4'); R=p.c('#f0607a'); R2=p.c('#c43f60'); K=p.c('#d9a86c'); K2=p.c('#b98552',line=False); T=p.c('#fff6e4')
    p.box((0,0,.010),(.44,.33,.020),K); p.box((0,-.166,.010),(.44,.002,.006),K2,fine=True); z=.020      # a card under it
    for i,(c,h,w) in enumerate(((a,.060,.405),(W,.046,.400),(b,.056,.405),(a,.050,.400),(W,.040,.400))): fold(p,.004*(-1)**i,.0,z+h/2,w,.306,h,c,d,.006*(-1)**i); z+=h
    y0,y1=-.160,.158
    p.loft([[(-.020,y0,.0),(.020,y0,.0),(.020,y0,z+.004),(-.020,y0,z+.004)],[(-.020,y1,.0),(.020,y1,.0),(.020,y1,z+.004),(-.020,y1,z+.004)]],R,fine=True); p.b(0,0,z*.5,.412,.040,z+.006,R,True)
    for s in (-1,1):      # the bow
        q=along([(0,0,z+.008),(s*.045,-.012,z+.050),(s*.105,-.016,z+.052),(s*.112,-.014,z+.022),(s*.055,-.008,z+.010),(0,0,z+.010)],4); p.loft([[V(v)+V((0,o,0))+V((0,0,t)) for o,t in ((-.020,-.003),(.020,-.003),(.020,.003),(-.020,.003))] for v in q],R,fine=True)
        q=along([(0,-.01,z+.008),(s*.035,-.050,z+.010),(s*.052,-.105,z+.008)],4); p.loft([[V(v)+V((o,0,t)) for o,t in ((-.017,-.002),(.017,-.002),(.017,.004),(-.017,.004))] for v in q],R2,fine=True)
    egg(p,(0,-.003,z+.018),(.022,.026,.017),R2,10,6); p.box((.118,-.095,z+.004),(.085,.052,.005),T,.5,fine=True); p.box((.114,-.100,z+.0075),(.045,.006,.002),p.c(AQ2,line=False),.5,fine=True); p.box((.121,-.088,z+.0075),(.055,.006,.002),p.c(STL2,line=False),.5,fine=True)
make('BasketDirty',.0,dirty); make('BasketWet',.0,wet); make('BasketDry',.0,dry); make('Parcel',.0,parcel)
# ---------------------------------------------------------------- the machines
def washer(on):
    def f(p):
        W=p.c('#f3f7fa'); K=p.c(NAV); S=p.c(STL); C=p.c(AQ2); C2=p.c(AQ); cz,r=.50,.232; rnd=random.Random(4)
        ported(p,.86,.08,1.07,cz,r+.012,-.35,.39,.42,W); p.b(0,.02,.04,.78,.68,.08,K); p.b(0,.02,1.085,.88,.80,.03,S)
        p.loft([[(x,y,z) for y,z in ((-.352,.875),(-.385,.885),(-.372,1.062),(-.352,1.066))] for x in (-.415,.415)],C); p.fr(0,.845,.86,.020,p.c(LEM),-.350,.008)
        fy=lambda z:-.385+(z-.885)*.073      # the sloping panel
        p.fr(.235,.975,.27,.115,K,-.372,.012); G='#9fffb8' if on else '#4d6a78'; digits(p,.175,.975,.074,'28' if on else '--',p.c(G,on,False),-.385); 
        for k in range(3): p.fr(.285,.945+k*.028,.060,.013,p.c(('#9fffb8','#ffe27a','#ff9a8a')[k] if on and k<2 else '#4d5a78',on and k<2,False),-.385,.003)
        p.disc(-.31,.975,0,.052,-.400,-.372,p.c('#fffdf4'),16); p.box((-.31+(.020 if on else 0),-.402,.975+(.020 if on else .026)),(.010,.006,.040),p.c(COR,line=False),fine=True)
        for k in range(3): p.disc(-.215+k*.075,.950,0,.022,-.392,-.374,p.c((AQ3,LEM,COR)[k]),10); p.fr(-.215+k*.075,1.003,.040,.010,p.c('#dff4f8',line=False),-.378,.004)
        p.fr(-.365,.79,.055,.075,K,-.35,.018); p.fr(-.365,.80,.008,.040,p.c(LEM,line=False),-.369,.003)      # the slot for the coins
        p.disc(0,cz,r+.004,r+.080,-.398,-.348,S,32); p.disc(0,cz,r+.012,r+.036,-.406,-.390,p.c('#8dfcff',True) if on else p.c(STL2),32)
        p.b(r+.062,-.412,cz,.040,.030,.125,K,True); p.b(-(r+.080),-.372,cz+.075,.030,.04,.05,p.c(STL2),True); p.b(-(r+.080),-.372,cz-.075,.030,.04,.05,p.c(STL2),True)
        p.fr(0,.125,.30,.055,p.c('#dbe4ec'),-.350,.008); p.fr(.33,.125,.075,.055,p.c('#dbe4ec'),-.350,.008)
        if not on: drum(p,cz,r+.012,-.35,.41,p.c('#5f6f8c'),p.c('#33405c'),p.c('#1a2238',line=False),p.c('#8494b0')); shine(p,cz,r,-.385,p.c('#a9bdd6',line=False)); return
        WA,WA2=p.c('#4fb4ea',True),p.c('#8ad8f8',True); p.disc(0,cz,0,r+.008,-.345,-.33,p.c('#cdeffc',True),28)
        lv=[(r*.995*cos(a),cz+r*.995*sin(a)) for a in [pi+.05+(pi-.10)*k/16 for k in range(17)]]; top=[(r*.98-2*r*.98*k/10,cz+.035+.022*sin(k*1.4)) for k in range(1,10)]; plate(p,lv+top,-.350,.012,WA,True)
        for i,(a,q,c,c2) in enumerate(((-2.2,.13,'#ff7f8f','#c9506a'),(-1.0,.145,'#ffd257','#d9a030'),(-.05,.12,'#ffffff','#a9bfe0'),(2.9,.12,'#8f7fe0','#6a58b8'),(1.0,.10,'#ff9a5c','#d06a3a'))): garment(p,0,cz,(q,.085),a,p.c(c),p.c(c2,line=False),-.352,i+3)
        suds(p,rnd,22,-.17,.17,cz-.020,cz+.075,-.378,.016,.036,p.c('#ffffff'),p.c('#d9f3ff')); suds(p,rnd,9,-.12,.12,cz-.19,cz-.08,-.382,.008,.018,p.c('#ffffff',line=False),p.c('#cdeffc',line=False)); suds(p,rnd,6,-.11,.11,cz+.10,cz+.17,-.372,.008,.016,p.c('#ffffff',line=False),p.c('#ffffff',line=False)); shine(p,cz,r,-.420,p.c('#ffffff',True))
    return f
make('Washer',.014,washer(False)); make('WasherOn',.014,washer(True))
def dryer(on):
    def f(p):
        W=p.c('#eef2f6'); S=p.c(STL2); K=p.c(NAV); O=p.c(COR); cz,r=.455,.285
        ported(p,1.0,.015,1.015,cz,r+.012,-.35,.39,.44,W); p.fr(0,.925,.96,.145,O,-.35,.020); p.fr(0,.838,1.0,.016,p.c(LEM),-.35,.010); p.fr(0,.045,.90,.030,p.c('#c5d0dc'),-.35,.008)
        p.fr(-.02,.925,.30,.100,K,-.368,.010); digits(p,-.075,.925,.066,'15' if on else '--',p.c('#ffcf6a' if on else '#4d5a78',on,False),-.379); [p.fr(.075,.900+k*.026,.050,.012,p.c('#ffcf6a' if on and k<2 else '#4d5a78',on and k<2,False),-.379,.003) for k in range(3)]
        p.disc(-.37,.925,0,.046,-.394,-.368,p.c('#fffdf4'),16); p.box((-.37+(.018 if on else 0),-.397,.925+(.018 if on else .022)),(.010,.006,.036),K,fine=True); [p.disc(.20+k*.075,.925,0,.023,-.384,-.366,p.c((LEM,WHI,AQ)[k]),10) for k in range(3)]; p.fr(.435,.925,.050,.075,K,-.368,.010); p.fr(.435,.935,.008,.040,p.c(LEM,line=False),-.379,.003)
        p.disc(0,cz,r+.004,r+.070,-.394,-.348,S,32); p.disc(0,cz,r+.010,r+.032,-.402,-.388,p.c('#ffb35c',True) if on else p.c('#6c7a94'),32)
        p.b(r+.055,-.408,cz,.038,.030,.135,K,True); [p.b(-(r+.072),-.370,cz+s*.09,.030,.04,.055,K,True) for s in (-1,1)]
        if not on: drum(p,cz,r+.012,-.35,.43,p.c('#67728c'),p.c('#38425c'),p.c('#1d2438',line=False),p.c('#8f9cb6')); shine(p,cz,r,-.385,p.c('#b4c2d8',line=False)); return
        p.disc(0,cz,0,r+.008,-.345,-.33,p.c('#ff9d4a',True),28); p.disc(0,cz,0,r*.70,-.350,-.345,p.c('#ffbe6a',True),24); p.disc(0,cz,0,r*.36,-.354,-.350,p.c('#ffe0a0',True),20)
        for i,(a,q,s,c,c2) in enumerate(((-2.35,.165,.105,'#fff6e4','#e0b98a'),(-1.15,.175,.115,'#5cc8d8','#2f8fa8'),(-.10,.16,.095,'#ffffff','#e0b98a'),(1.05,.17,.080,'#f0607a','#b83f58'),(2.55,.165,.090,'#ffd257','#d9a030'))): garment(p,0,cz,(q,s),a,p.c(c),p.c(c2,line=False),-.356,i+11)
        for k in range(3): a0=.5+k*2.1; p.tube([(.085*cos(a0+j*.22),-.362,cz+.085*sin(a0+j*.22)) for j in range(6)],.007,p.c('#ffffff',True),5)      # round and round
        shine(p,cz,r,-.412,p.c('#fff6df',True))
    return f
make('Dryer',.014,dryer(False)); make('DryerOn',.014,dryer(True))
# ---------------------------------------------------------------- the giant ones: 1.16 wide, .92 deep, 1.98 high
def giant(on):
    def f(p):
        W=p.c('#f3f7fa'); K=p.c(NAV); S=p.c(STL); C=p.c(AQ2); cz,r,y0=.86,.37,-.42; rnd=random.Random(9)
        ported(p,1.16,.10,1.60,cz,r+.014,y0,.46,.62,W); p.b(0,.02,.05,1.08,.84,.10,K); p.b(0,.02,1.78,1.16,.88,.36,C); p.fr(0,1.80,1.06,.25,p.c('#e9fbff',True),y0,.020); p.fr(0,1.605,1.16,.022,p.c(LEM),y0,.012); p.b(0,.02,1.97,1.20,.92,.03,S)
        # its picture: three garments = a big load
        for i,c in enumerate((COR,LEM,AQ2)):
            x=-.36+i*.21; q=[(-.030,.075),(.030,.075),(.085,.045),(.065,-.002),(.046,.010),(.046,-.085),(-.046,-.085),(-.046,.010),(-.065,-.002),(-.085,.045)]; plate(p,[(x+a,1.80+b) for a,b in q],y0-.026,.012,p.c(c,line=False),True)
        digits(p,.31,1.80,.13,'25',p.c(NAV,line=False),y0-.020)
        p.fr(.25,1.44,.48,.18,K,y0,.016); digits(p,.17,1.44,.105,'42' if on else '--',p.c('#9fffb8' if on else '#4d6a78',on,False),y0-.016); [p.fr(.40,1.395+k*.045,.10,.020,p.c('#9fffb8' if on and k<2 else '#4d5a78',on and k<2,False),y0-.016,.003) for k in range(3)]
        p.disc(-.36,1.44,0,.070,y0-.036,y0,p.c('#fffdf4'),18); p.box((-.36,y0-.038,1.475),(.012,.006,.05),p.c(COR,line=False),fine=True); [p.disc(-.215+k*.085,1.44,0,.027,y0-.024,y0,p.c((AQ,LEM,COR)[k]),10) for k in range(3)]
        p.disc(0,cz,r+.004,r+.105,y0-.055,y0+.004,S,36); p.disc(0,cz,r+.014,r+.046,y0-.066,y0-.050,p.c('#8dfcff',True) if on else p.c(STL2),36); p.b(r+.085,y0-.075,cz,.05,.04,.20,K,True); [p.b(-(r+.105),y0-.025,cz+s*.12,.040,.05,.07,p.c(STL2),True) for s in (-1,1)]
        p.fr(0,.20,.44,.10,p.c('#dbe4ec'),y0,.010); [p.fr(0,.18+k*.022,.34,.008,p.c(STL2,line=False),y0-.010,.003) for k in range(3)]; p.fr(.46,1.22,.070,.10,K,y0,.020); p.fr(.46,1.235,.010,.055,p.c(LEM,line=False),y0-.020,.003)
        if not on: drum(p,cz,r+.014,y0,.61,p.c('#5f6f8c'),p.c('#33405c'),p.c('#1a2238',line=False),p.c('#8494b0')); shine(p,cz,r,y0-.040,p.c('#a9bdd6',line=False)); return
        p.disc(0,cz,0,r+.010,y0+.005,y0+.02,p.c('#cdeffc',True),32); lv=[(r*.995*cos(a),cz+r*.995*sin(a)) for a in [pi+.05+(pi-.10)*k/18 for k in range(19)]]; plate(p,lv+[(r*.98-2*r*.98*k/12,cz+.05+.030*sin(k*1.3)) for k in range(1,12)],y0-.002,.012,p.c('#4fb4ea',True),True)
        for i,(a,q,s,c,c2) in enumerate(((-2.35,.20,.13,'#ffd257','#d9a030'),(-1.35,.22,.14,'#fff6e4','#c9b8a0'),(-.45,.21,.12,'#ff7f8f','#c9506a'),(.75,.20,.12,'#54b98a','#357d5c'),(2.8,.20,.13,'#8f7fe0','#6a58b8'))): garment(p,0,cz,(q,s),a,p.c(c),p.c(c2,line=False),y0-.004,i+23)
        suds(p,rnd,26,-.29,.29,cz-.02,cz+.10,y0-.034,.022,.050,p.c('#ffffff'),p.c('#d9f3ff')); suds(p,rnd,9,-.18,.18,cz-.31,cz-.13,y0-.036,.012,.026,p.c('#ffffff',line=False),p.c('#cdeffc',line=False)); shine(p,cz,r,y0-.080,p.c('#ffffff',True))
    return f
make('GiantWasher',.016,giant(False)); make('GiantWasherOn',.016,giant(True))
# ---------------------------------------------------------------- the counter: 3.4 by .65, 1.0 high; the customers at -y. From -1.16 to 1.16 it is left free
def counter(p):
    W=p.c(WHI); C=p.c(AQ); C2=p.c(AQ2); T=p.c('#e3b985'); T2=p.c('#c8935c'); K=p.c(NAV); Y=p.c(LEM); BU=p.c('#ffffff',line=False); BU2=p.c('#dff6fa',line=False)
    p.b(0,.03,.05,3.30,.52,.10,K); p.b(0,.0,.525,3.40,.60,.85,W); p.b(0,-.01,.975,3.52,.74,.05,T); p.fr(0,.935,3.42,.03,T2,-.300,.018)
    wave=[(-1.70+3.40*k/34,.50+.050*sin(k*.74)+.018*sin(k*1.9)) for k in range(35)]; plate(p,[(-1.70,.10),(1.70,.10)]+wave[::-1],-.306,.012,C); wave2=[(-1.70+3.40*k/34,.30+.040*sin(k*.62+2)) for k in range(35)]; plate(p,[(-1.70,.10),(1.70,.10)]+wave2[::-1],-.316,.012,C2)
    rnd=random.Random(2)
    for x,z,r in ((-1.42,.66,.075),(-1.20,.78,.040),(-1.08,.62,.055),(-.62,.74,.050),(-.44,.62,.080),(-.22,.80,.030),(.30,.68,.045),(.46,.79,.070),(.80,.64,.060),(1.02,.76,.040),(1.32,.70,.085),(1.52,.82,.035)):
        p.disc(x,z,0,r,-.316,-.302,C,16); p.disc(x,z,0,r*.80,-.319,-.316,BU2,16); p.disc(x-r*.3,z+r*.3,0,r*.22,-.322,-.319,BU,8)
    # a duck on the waves
    egg(p,(.02,-.325,.60),(.115,.030,.075),Y,14,8); egg(p,(-.085,-.332,.70),(.062,.030,.058),Y,12,8); plate(p,[(.10,.62),(.165,.70),(.13,.57)],-.325,.024,Y,True); p.loft([[(-.140,y,.705),(-.185,y,.690),(-.140,y,.680)] for y in (-.350,-.325)],p.c('#ff8a3d'),fine=True); egg(p,(-.105,-.362,.715),(.009,.005,.012),K,7,5); p.tube([(.00,-.356,.61),(.03,-.358,.585),(.07,-.356,.605)],.006,p.c('#e0a53a',line=False),5)
    # the staff's side
    for i in range(4): p.fr(-1.24+i*.825,.50,.76,.70,p.c('#dbe4ec'),.312,.012); p.b(-1.24+i*.825,.322,.80,.16,.02,.025,p.c(STL2),True)
    # left: a bell, the tickets on their spike, a lucky duck
    x=-1.34; p.pot([(.062,1.0),(.066,1.014),(.055,1.046),(.014,1.064),(.014,1.080)],16,Y,x,-.18); p.pot([(.072,.998),(.072,1.008)],16,K,x,-.18,True)
    p.b(-1.56,-.10,1.012,.20,.26,.024,p.c('#a9744c')); [p.box((-1.56,-.10,1.030+k*.008),(.13,.18,.006),p.c(('#fffdf6','#ffd9e0','#dff3ff')[k]),.10*(k-1),fine=True) for k in range(3)]; p.rod((-1.56,-.10,1.02),(-1.56,-.10,1.13),.005,p.c(STL2),5)
    p.pot([(.034,1.0),(.038,1.10)],10,p.c(COR),-1.60,.16); [p.rod((-1.60+.012*k,.16,1.05),(-1.60+.026*k,.16+.012*k,1.19),.006,p.c((NAV,AQ2,LEM)[k+1]),5) for k in (-1,0,1)]
    # a card that says what is ready: a tick on a green round
    p.loft([[(-1.40+a,.10+b,z) for a,b in ((-.075,-.004+o),(.075,-.004+o),(.075,.004+o),(-.075,.004+o))] for z,o in ((1.0,0),(1.19,.03))],p.c('#fff6e4')); p.disc(-1.40,1.105,0,.050,.10-.004,.112,p.c('#54b98a'),14); p.bar((-1.428,.094,1.105),(-1.408,.094,1.085),.014,.006,BU,out=(0,1,0)); p.bar((-1.408,.094,1.085),(-1.370,.094,1.128),.014,.006,BU,out=(0,1,0))
make('LaundryCounter',.014,counter)
# ---------------------------------------------------------------- finished laundry: 3.0 wide, 1.98 high, .48 deep, its back at 0. On the third board (top at 1.0) the middle is left free
def paperpack(p,x,y,z,w,d,h,c,rb,tag):
    P=p.c(c); p.loft([rrect(w/2-.012,d/2-.010,.03,z,x,y,2),rrect(w/2,d/2,.035,z+.02,x,y,2),rrect(w/2,d/2,.035,z+h-.025,x,y,2),rrect(w/2-.018,d/2-.015,.03,z+h,x,y,2)],P); R=p.c(rb)
    p.b(x,y,z+h/2,.026,d+.010,h+.008,R,True); p.b(x,y,z+h/2,w+.010,.026,h+.008,R,True); [p.loft([[(x+s*(.008+.052*t)-0*o,y-d*.12+o*.5,z+h+.006+.034*sin(pi*t)+.004) for o in (-.028,.028)]+[(x+s*(.008+.052*t),y-d*.12+o*.5,z+h+.006+.034*sin(pi*t)-.004) for o in (.028,-.028)] for t in (0,.3,.6,1)],R,fine=True) for s in (-1,1)]
    p.fr(x+w*.27,z+h*.52,.075,.055,p.c('#fff6e4',line=False),y-d/2-.004,.004); p.fr(x+w*.27,z+h*.52+.008,.05,.008,p.c(tag,line=False),y-d/2-.008,.002); p.fr(x+w*.27,z+h*.52-.010,.036,.006,p.c(STL2,line=False),y-d/2-.008,.002)
def stack(p,x,y,z,w,d,n,rnd,h=.052,cols=None):
    cols=cols or ['#f58fb5','#fff6e4','#7fc6e8','#ffd98a','#a8dcb8','#c3b2f0','#ffffff','#ffb199']; c=[rnd.choice(cols) for _ in range(n)]
    for i in range(n): k=c[i]; fold(p,x+rnd.uniform(-.006,.006),y,z+h*(i+.5),w-rnd.uniform(0,.02),d,h*.97,p.c(k),p.c('#%02x%02x%02x'%tuple(int(255*v) for v in lerp(hexc(k),(.35,.33,.5),.30))),rnd.uniform(-.02,.02))
def parcels(p):
    W=p.c(WHI); W2=p.c('#dde6ec'); O=p.c('#e3b985'); O2=p.c('#c8935c'); C=p.c(AQ2); rnd=random.Random(21); Z=(.14,.565,.985,1.42)      # the undersides of what stands there: board tops
    p.b(0,-.012,.99,3.0,.024,1.98,p.c('#cfe9ee')); p.b(0,-.24,.06,2.96,.46,.12,W2); [p.b(x,-.24,.99,.035,.48,1.98,O) for x in (-1.4825,-.50,.50,1.4825)]
    for z in Z: p.b(0,-.24,z-.0125 if z!=.985 else .9875,2.96,.46,.025,O)
    p.b(0,-.25,1.93,3.04,.50,.11,C); p.fr(0,1.93,2.96,.018,p.c(LEM,line=False),-.50,.004)
    for z in Z: p.fr(0,z-.0125 if z!=.985 else .9875,2.93,.030,O2,-.468,.010)
    tops=(.14,.565,1.0,1.42); PK=['#e6c79a','#f2dcb4','#dff0f4','#f9e3e8']; RB=['#e8606f','#2f9fb8','#ffb02e','#54b98a']
    def bay(cx,r):      # what one bay (.95 wide) of one board holds
        z=tops[r]; k=rnd.randrange(3); hm=.36
        if k==0: [paperpack(p,cx+dx,-.25,z,.40,.34,h,rnd.choice(PK),rnd.choice(RB),rnd.choice(RB)) for dx,h in ((-.235,.17),(.235,.13))]; paperpack(p,cx-.235,-.25,z+.172,.34,.30,.11,rnd.choice(PK),rnd.choice(RB),rnd.choice(RB))
        elif k==1: stack(p,cx-.245,-.25,z,.38,.32,5,rnd); stack(p,cx+.215,-.25,z,.40,.32,4,rnd)
        else: paperpack(p,cx-.22,-.25,z,.42,.34,.20,rnd.choice(PK),rnd.choice(RB),rnd.choice(RB)); stack(p,cx+.245,-.25,z,.36,.32,5,rnd)
    for r in range(4):
        for b in (-1,0,1):
            if r==2 and b==0: continue
            bay(b*.99,r)
    # numbered tags hanging from the middle board, where the next parcel goes
    for i in range(3): x=-.30+i*.30; p.fr(x,.925,.085,.075,p.c((LEM,AQ3,'#ffc9d2')[i]),-.480,.006); digits(p,x,.925,.045,'123'[i],p.c(NAV,line=False),-.486)
make('ParcelShelf',.0,parcels)
# ---------------------------------------------------------------- the folding table: 2.6 by 1.0, top .85; from -.75 to .75 it is left free
def foldtable(p):
    W=p.c('#fbfdfb'); C=p.c(AQ); O=p.c('#e3b985'); O2=p.c('#c8935c'); K=p.c(NAV); rnd=random.Random(31)
    p.loft([rrect(1.30,.50,.07,z,n=3) for z in (.805,.85)],W); p.loft([rrect(1.312,.512,.08,.812,n=3),rrect(1.312,.512,.08,.838,n=3)],C); p.b(0,0,.775,2.42,.84,.07,O)
    for x in (-1.14,1.14):
        for y in (-.38,.38): p.rod((x,y,.05),(x,y,.78),.036,O,10); p.pot([(.045,0),(.045,.05)],10,K,x,y)
    p.b(0,0,.20,2.34,.80,.03,O2); 
    for i,(x,c) in enumerate(((-.80,COR),(.02,AQ2))):      # empty baskets wait below
        q=lambda hx,hy,z:rrect(hx,hy,.05,z,x,0,2); p.loft([q(.20,.135,.216),q(.25,.18,.42),q(.262,.192,.42),q(.262,.192,.45),q(.238,.168,.45),q(.190,.125,.235)],p.c(c))
    stack(p,.62,-.06,.215,.40,.40,6,rnd,.056); stack(p,1.0,-.04,.215,.28,.36,4,rnd,.05)
    stack(p,-1.06,-.22,.85,.34,.30,5,rnd,.045); stack(p,-1.06,.20,.85,.32,.30,3,rnd,.045); stack(p,1.06,.24,.85,.36,.28,4,rnd,.045)
    # the iron on its mat
    p.loft([rrect(.17,.13,.03,z,1.04,-.22,2) for z in (.85,.858)],p.c('#ffd9a8')); q=[(-.115,-.045),(.02,-.052),(.115,0),(.02,.052),(-.115,.045)]; P=lambda s,z:[(1.04+a*s,-.22+b*s,z) for a,b in q]
    p.loft([P(1,.860),P(1,.874)],p.c(STL)); p.loft([P(.98,.874),P(.90,.905),P(.55,.925)],p.c(COR)); p.tube([(.965,-.22,.915),(.955,-.22,.965),(1.04,-.22,.975),(1.09,-.22,.920)],.013,K,7); p.tube([(.955,-.22,.965),(.93,-.18,.90),(.92,.02,.862),(1.0,.08,.858)],.006,K,5)
    # a tape measure printed along the near edge
    for k in range(25): p.box((-.72+k*.06,-.475,.8515),(.006,.030 if k%5==0 else .018,.002),p.c(AQ2 if k%5 else COR,line=False),fine=True)
make('FoldTable',.010,foldtable)
# ---------------------------------------------------------------- the bench: 4.2 long, seat .455 high, someone every 1.0 (-1.5 … 1.5); its back at +y
def bench(p):
    O=p.c('#e3b985'); O2=p.c('#c8935c'); K=p.c(NAV); W=p.c(WHI)
    p.b(0,-.0,.375,4.2,.42,.05,O); p.b(0,.02,.31,4.0,.30,.08,O2)
    for x in (-1.95,-1.0,0,1.0,1.95): p.b(x,.0,.175,.06,.36,.35,W); p.b(x,.0,.015,.09,.40,.03,K); p.b(x,.235,.62,.045,.045,.52,W)
    p.b(0,.235,.80,4.2,.040,.11,O); p.b(0,.235,.63,4.2,.040,.09,O)
    for i,c in enumerate((AQ,LEM,AQ,COR)): soft(p,-1.5+i*1.0,-.005,.4275,.88,.40,.055,p.c(c),.03); [p.pot([(.014,.4545),(.014,.4575)],8,W,-1.5+i+dx,dy,True) for dx in (-.2,.2) for dy in (-.07,.09)]
    for x in (-1.0,0,1.0): p.b(x,.0,.52,.05,.34,.03,O2); [p.b(x,y,.46,.035,.035,.12,O2) for y in (-.13,.13)]
make('LaundryBench',.010,bench)
# ---------------------------------------------------------------- a cart of wire with its rail: .80 by .52, 1.72 high
def cart(p):
    S=p.c(STL2); K=p.c(NAV); C=p.c(AQ); T=p.c('#ffffff',tint=True); T2=p.c('#d5cfe0',tint=True); W=p.c('#fff6e4')
    for x in (-.34,.34):
        for y in (-.20,.20): p.disc(x,.045,0,.045,y-.014,y+.014,K,12); p.rod((x,y,.07),(x,y,.40),.012,S,6)
    A_=lambda t,z:rrect(.35+.05*t,.22+.04*t,.06,z,n=3)
    for t,z,r in ((0,.36,.011),(.35,.48,.006),(.65,.60,.006),(1,.74,.014)): q=[V(v) for v in A_(t,z)]; [p.rod(a,b,r,S if z<.7 else C,6) for a,b in zip(q,q[1:]+q[:1])]
    a,b=A_(0,.36),A_(1,.74); [p.rod(a[i],b[i],.005,S,4) for i in range(16)]
    for k in range(1,10):
        x=-.29+k*.058; [p.rod((x,s*.22,.36),(x*1.14,s*.26,.74),.005,S,4) for s in (-1,1)]
    for k in range(1,6):
        y=-.16+k*.053; [p.rod((s*.35,y,.36),(s*.40,y*1.18,.74),.005,S,4) for s in (-1,1)]
    [p.rod((-.35,y,.36),(.35,y,.36),.005,S,4) for y in (-.11,0,.11)]
    heap(p,0,0,.33,.20,.40,.42,T2,7,.35,8,2.6); heap(p,-.12,-.02,.20,.17,.62,.24,T,12,.55); cloth(p,[(-.05,-.14,.79),(-.06,-.24,.79),(-.06,-.285,.74),(-.05,-.285,.55)],(.15,.13),.025,W,p.c(COR))
    for x in (-.40,.40): p.rod((x,.0,.72),(x,.0,1.70),.012,S,7)
    p.rod((-.42,.0,1.70),(.42,.0,1.70),.014,S,7); [egg(p,(s*.42,0,1.70),(.02,.02,.02),C,8,6) for s in (-1,1)]
    hanger(p,-.16,1.70,T,.52); hanger(p,.02,1.70,W,.56); hanger(p,.20,1.70,p.c('#7fc6e8'),.50)
def hanger(p,x,z,c,L,cover=None,seed=0):
    """a shirt on its hanger, hung on a rail along x: it looks to +x"""
    K=p.c(STL2); p.tube([(x,.0,z+.005),(x,.022,z+.018),(x,.030,z-.004),(x,.0,z-.045),(x,.0,z-.075)],.0045,K,5)
    q=[(-.045,-.075),(-.195,-.135),(-.200,-.30),(-.165,-.30),(-.165,-L),(.165,-L),(.165,-.30),(.200,-.30),(.195,-.135),(.045,-.075)]; p.loft([[(x+o,a,z+b) for a,b in q] for o in (-.024,.024)],c,fine=True)
    if cover is not None: q=[(-.05,-.055),(-.215,-.125),(-.225,-L-.06),(.225,-L-.06),(.215,-.125),(.05,-.055)]; p.loft([[(x+o,a,z+b) for a,b in q] for o in (-.030,.030)],cover,fine=True); 
make('WireCart',.0,cart)
# ---------------------------------------------------------------- a rail of finished shirts in their covers: 1.8 long, 1.72 high
def rail(p):
    S=p.c(STL2); K=p.c(NAV); O=p.c('#e3b985'); V_=['#dff1f6','#f7e6ee','#fff3d6','#e4f3e4']; rnd=random.Random(3)
    for x in (-.88,.88): p.rod((x,0,.06),(x,0,1.70),.018,S,8); p.rod((x,-.24,.06),(x,.24,.06),.016,S,8); [p.disc(x,.030,0,.030,y-.012,y+.012,K,10) for y in (-.23,.23)]
    p.rod((-.92,0,1.70),(.92,0,1.70),.018,S,8); p.b(0,0,.13,1.74,.30,.025,O)
    for i in range(11):
        x=-.74+i*.148; c=rnd.choice([COR,LEM,AQ,'#8f7fe0','#54b98a','#f58fb5','#ffffff',NAV]); L=rnd.uniform(.66,.98)
        if i%4==1: hanger(p,x,1.70,p.c(c),L)
        else: hanger(p,x,1.70,p.c(c),L-.02,p.c(V_[i%4])); p.loft([[(x+o,a,1.70+b) for a,b in ((-.05,-.17),(-.115,-.20),(-.115,-.42),(.115,-.42),(.115,-.20),(.05,-.17))] for o in (-.034,.034)],p.c(c,line=False),fine=True)      # (the window of the cover)
        p.b(x+.036,-.05,1.28,.004,.07,.05,p.c(LEM,line=False),True)
    stack(p,-.55,0,.143,.36,.26,3,rnd); paperpack(p,.0,0,.143,.40,.26,.16,'#e6c79a','#e8606f',AQ2); p.b(.56,0,.215,.34,.24,.14,p.c(AQ2)); [p.fr(.56,.215,.10,.03,p.c(WHI,line=False),-.121,.003)]
make('GarmentRail',.0,rail)
# ---------------------------------------------------------------- a deep sink to scrub by hand: .95 wide, .55 deep, .88 high; its back at +y
def sink(p):
    W=p.c(WHI); S=p.c(STL2); C=p.c(AQ); O=p.c('#e3b985'); O2=p.c('#c8935c'); K=p.c(NAV)
    p.loft([rrect(.40,.21,.05,.42,n=3),rrect(.475,.275,.06,.60,n=3),rrect(.475,.275,.06,.88,n=3),rrect(.415,.215,.05,.88,n=3),rrect(.36,.17,.05,.58,n=3)],W); [p.b(x,y,.21,.06,.06,.42,W) for x in (-.34,.34) for y in (-.15,.15)]; p.b(0,.0,.17,.78,.38,.025,O)
    p.loft([rrect(.385,.19,.05,z,n=3) for z in (.60,.765)],p.c('#8ad8f0'),fine=True); rnd=random.Random(6); suds(p,rnd,16,-.30,.02,.775,.79,0,.025,.045,p.c('#ffffff'),p.c('#d9f3ff')); [egg(p,(rnd.uniform(-.32,.10),rnd.uniform(-.13,.13),.775),(q,q,q*.8),p.c('#ffffff'),9,6) for q in (.05,.04,.035,.045,.05,.03,.04)]
    p.loft([[(.02+a,-.20+t*.30,.70+t*.42+b) for a,b in ((0,0),(.26,0),(.26,.022),(0,.022))] for t in (0,1)],O); [p.bar((.045,-.20+t*.30-.010,.70+t*.42+.028),(.255,-.20+t*.30-.010,.70+t*.42+.028),.020,.014,O2,out=(0,-.8,.55)) for t in (.30,.40,.50,.60,.70,.80)]      # the washboard
    p.tube([(-.10,.245,.88),(-.10,.245,1.16),(-.10,.16,1.22),(-.10,.06,1.16)],.018,S,8); [p.pot([(.026,.88),(.022,.93),(.034,.945),(.030,.965)],10,p.c(c),x,.24) for x,c in ((-.22,COR),(.02,AQ2))]
    p.b(-.40,.235,.905,.10,.07,.045,p.c('#7fc27a')); p.pot([(.12,.185),(.15,.40),(.16,.41),(.145,.41),(.11,.20)],14,p.c(LEM),-.18,0); p.pot([(.042,.185),(.046,.20),(.046,.33),(.018,.36),(.018,.39)],10,p.c(COR),.12,-.02); p.pot([(.05,.185),(.05,.33),(.03,.36),(.03,.38)],10,p.c('#8f7fe0'),.27,.02)
make('ScrubSink',.0,sink)
# ---------------------------------------------------------------- a shelf over the machines: 1.85 long, .26 deep; its back at 0, its board at 0
def shelfof(seed):
    def f(p):
        O=p.c('#e3b985'); O2=p.c('#c8935c'); rnd=random.Random(seed); T=p.c('#fffdf6',line=False); p.b(0,-.13,-.015,1.85,.26,.03,O); [p.loft([[(x+o,-.005,-.03),(x+o,-.22,-.03),(x+o,-.005,-.20)] for o in (-.014,.014)],O2) for x in (-.72,.72)]
        def box(x,c,c2): p.b(x,-.13,.125,.17,.12,.25,p.c(c)); p.fr(x,.135,.13,.12,p.c('#fff6e4',line=False),-.190,.004); [p.disc(x+dx,.135+dz,0,r,-.198,-.194,p.c(c2,line=False),10) for dx,dz,r in ((-.02,.0,.030),(.03,.025,.018),(.025,-.025,.013))]; p.fr(x,.225,.17,.025,p.c(c2,line=False),-.190,.004)
        def bottle(x,c,c2): p.loft([rrect(.055,.04,.025,.0,x,-.13,2),rrect(.060,.045,.028,.02,x,-.13,2),rrect(.060,.045,.028,.17,x,-.13,2),rrect(.026,.026,.012,.215,x,-.13,2)],p.c(c)); p.pot([(.028,.212),(.028,.255)],10,p.c(c2),x,-.13); p.fr(x,.10,.085,.09,T,-.174,.004); p.disc(x,.10,0,.026,-.182,-.178,p.c(c2,line=False),9)
        def tube_(x,c): p.pot([(.055,.0),(.055,.20)],14,p.c(c),x,-.13); p.pot([(.0565,.05),(.0565,.14)],14,T,x,-.13,True); p.pot([(.050,.20),(.050,.225)],14,p.c('#fff6e4'),x,-.13)
        def duck(x): egg(p,(x,-.13,.055),(.075,.055,.052),p.c(LEM),12,8); egg(p,(x-.040,-.14,.130),(.042,.040,.040),p.c(LEM),12,8); p.loft([[(x-.075,y,.130),(x-.105,y,.122),(x-.075,y,.116)] for y in (-.155,-.125)],p.c('#ff8a3d'),fine=True); egg(p,(x-.060,-.174,.140),(.006,.004,.008),p.c(INK,line=False),6,4)
        if seed==1: box(-.80,AQ2,COR); box(-.61,AQ2,COR); box(-.42,COR,AQ2); pot(p,-.20,-.13,0,.065,'#fff6e4',.12,3,.10); stack(p,.10,-.13,.0,.30,.22,4,rnd,.05); bottle(.36,'#8f7fe0','#fff6e4'); bottle(.50,'#8f7fe0','#fff6e4'); bottle(.64,'#f58fb5','#ffffff'); bottle(.78,'#f58fb5','#ffffff')
        elif seed==2: stack(p,-.72,-.13,.0,.30,.22,5,rnd,.05); tube_(-.46,'#54b98a'); tube_(-.33,LEM); tube_(-.20,COR); duck(.04); bottle(.24,AQ,'#ffffff'); bottle(.38,AQ,'#ffffff'); box(.58,'#8f7fe0',LEM); box(.77,'#8f7fe0',LEM)
        else: bottle(-.82,'#54b98a','#fff6e4'); bottle(-.68,'#54b98a','#fff6e4'); box(-.48,LEM,COR); box(-.29,LEM,COR); p.loft([rrect(.15,.10,.03,0,.02,-.13,2),rrect(.17,.115,.035,.14,.02,-.13,2),rrect(.155,.10,.03,.14,.02,-.13,2),rrect(.14,.09,.03,.03,.02,-.13,2)],p.c('#e3c79a')); [egg(p,(.02+dx,-.13+dy,.13),(.05,.045,.045),p.c(c),9,6) for dx,dy,c in ((-.08,0,'#ffffff'),(.01,.03,AQ),(.08,-.02,'#f58fb5'),(-.02,-.05,LEM))]; tube_(.30,AQ2); tube_(.43,'#f58fb5'); pot(p,.68,-.13,0,.070,COR,.13,8,.14)
    return f
for k in (1,2,3): make('SoapShelf%d'%k,.0,shelfof(k))
# ---------------------------------------------------------------- the ironing board, a shirt on it: 1.35 long, .87 high
def ironing(p):
    S=p.c(STL2); K=p.c(NAV); C=p.c('#fff3d6'); C2=p.c(COR); q=[(-.66,-.17),(-.60,-.19),(.30,-.19),(.55,-.10),(.68,0),(.55,.10),(.30,.19),(-.60,.19),(-.66,.17)]
    p.loft([[(a,b,z) for a,b in q] for z in (.835,.87)],C); p.loft([[(a*1.004,b*1.02,z) for a,b in q] for z in (.832,.848)],C2)
    for s in (-1,1): p.rod((-.42,s*.13,.03),(.30,s*.10,.83),.013,S,7); p.rod((.42,s*.13,.03),(-.36,s*.10,.83),.013,S,7)
    for x in (-.42,.42): p.rod((x,-.19,.02),(x,.19,.02),.016,K,7)
    sh=[(-.40,-.21),(-.18,-.21),(-.10,-.27),(.10,-.30),(.12,-.21),(.02,-.13),(.02,.13),(.12,.21),(.10,.30),(-.10,.27),(-.18,.21),(-.40,.21)]; p.loft([[(a+.12,b*.80,z) for a,b in sh] for z in (.870,.884)],p.c('#7fc6e8'),fine=True); p.box((-.10,0,.886),(.34,.012,.004),p.c('#4f9fc4',line=False),fine=True); [p.pot([(.008,.885),(.008,.890)],7,p.c('#ffffff',line=False),-.22+k*.09,0,True) for k in range(4)]
    x0=-.50; Q=[(-.055,-.100),(.055,-.100),(.060,.03),(0,.115),(-.060,.03)]; P=lambda s,z:[(x0+a*s,b*s,z) for a,b in Q]; p.loft([P(1,.872),P(1,.886)],p.c(STL)); p.loft([P(.98,.886),P(.90,.920),P(.55,.942)],p.c(AQ2)); p.tube([(x0,-.075,.93),(x0,-.085,.985),(x0,.01,.990),(x0,.055,.935)],.013,K,7)
    p.b(0,0,.30,.50,.24,.02,S); stack(p,.0,0,.31,.34,.22,3,random.Random(4))
make('IroningBoard',.006,ironing)
# ---------------------------------------------------------------- empty baskets, one in another
def baskets(p):
    for k,c in enumerate((AQ2,WHI,COR,AQ,LEM)):
        z=k*.075; w=1.0; dx=.006*(-1)**k; C=p.c(c); D=p.c('#%02x%02x%02x'%tuple(int(255*v) for v in lerp(hexc(c),(.25,.25,.42),.35)))
        p.loft([rrect(.205,.140,.05,z,dx,0,3),rrect(.250,.180,.06,z+.23,dx,0,3),rrect(.265,.195,.067,z+.235,dx,0,3),rrect(.265,.195,.067,z+.262,dx,0,3),rrect(.240,.168,.056,z+.262,dx,0,3),rrect(.195,.13,.045,z+.03,dx,0,3)],C)
        for s in (-1,1): [p.box((dx+s*0-.154+.044*i,s*(.178),z+.195),(.018,.012,.034),D,fine=True) for i in range(8)]
    for s in (-1,1): [p.box((-.150+.043*i,s*(.150+.045*t/.2),.03+t),(.018,.010,.040),p.c('#1f7288',line=False),fine=True) for i in range(8) for t in (.03,.09,.15)]
make('LaundryBaskets',.0,baskets)
# ---------------------------------------------------------------- socks that lost their other half, on a line: 1.7 long; the wall at 0, the line at 0
def socks(p):
    K=p.c(NAV); pts=[(-.85+1.7*k/16,-.05,-.05*(1-((k-8)/8)**2)) for k in range(17)]; p.tube(pts,.006,p.c('#a9744c'),5); [p.disc(s*.85,0,0,.028,-.07,0,p.c(LEM),10) for s in (-1,1)]
    for i,(c,c2) in enumerate(((COR,'#fff6e4'),(AQ,NAV),('#fff6e4',COR),('#8f7fe0',LEM),('#54b98a','#fff6e4'),(LEM,AQ2),('#f58fb5','#8f7fe0'))):
        x=-.70+i*.232; z=-.05*(1-(x/.85)**2)-.01; s=-1 if i in (1,4,5) else 1; L=(.19,.25,.17,.23,.20,.26,.18)[i]
        o=smooth([(x-.036,z),(x+.036,z),(x+.036,z-L*.6),(x+.040,z-L*.72),(x+.095,z-L*.86),(x+.085,z-L),(x+.0,z-L*1.0),(x-.040,z-L*.80)],3); o=[(x+(a-x)*s,b) for a,b in o]; plate(p,o,-.052,.026,p.c(c),True)
        p.b(x,-.052,z-.022,.076,.030,.034,p.c(c2),True); (i%2==0) and p.b(x,-.052,z-L*.40,.076,.030,.022,p.c(c2),True); p.b(x,-.070,z+.004,.014,.022,.055,p.c('#e3b985'),True)
make('SockLine',.0,socks)
# ---------------------------------------------------------------- the cat that sleeps in the warm washing
def cat(p):
    basket(p,COR); soft(p,0,0,.215,.44,.31,.07,p.c('#dff1f6'),.05); F=p.c('#fff6ea'); O=p.c('#f0a050'); K=p.c('#4a4258'); I_=p.c(INK,line=False); PK_=p.c('#f2a0b8',line=False)
    egg(p,(.03,.02,.300),(.185,.135,.090),F,16,10); egg(p,(.07,.045,.330),(.120,.090,.068),O,14,8); egg(p,(-.03,.065,.335),(.055,.065,.050),K,12,7)
    egg(p,(-.115,-.070,.315),(.080,.070,.062),F,14,9); egg(p,(-.085,-.045,.345),(.048,.045,.036),O,12,7)
    for s in (-1,1):      # ears, shut eyes
        x=-.115+s*.045; p.loft([[(x-.028,-.052,.350),(x+.028,-.052,.350),(x+s*.012,-.050,.412)],[(x-.028,-.030,.350),(x+.028,-.030,.350),(x+s*.012,-.036,.412)]],O if s>0 else K,fine=True); p.tube([(-.115+s*.030-.014,-.134,.322),(-.115+s*.030,-.139,.315),(-.115+s*.030+.014,-.134,.322)],.003,I_,4); [p.rod((-.115+s*.045,-.128,.300+k*.008),(-.115+s*.100,-.125,.296+k*.016),.0014,I_,3) for k in (0,1)]
    egg(p,(-.115,-.142,.305),(.008,.005,.006),PK_,7,5); p.tube([(-.128,-.138,.294),(-.121,-.142,.290),(-.115,-.142,.296),(-.109,-.142,.290),(-.102,-.138,.294)],.0025,I_,4)
    p.tube(along([(.20,.03,.290),(.215,-.06,.292),(.13,-.135,.290),(.02,-.150,.285),(-.045,-.135,.280)],4),.026,O,8); egg(p,(-.05,-.135,.280),(.030,.026,.025),F,8,6)
make('LaundryCat',.0,cat)
# ---------------------------------------------------------------- pipes: out of the dryers, up and along under the ceiling (0 = the ceiling): 4.6 long
def duct(p):
    S=p.c('#dbe4ec'); S2=p.c('#b3c0d0'); C=p.c(AQ2)
    p.rod((-2.3,-.22,-.24),(2.3,-.22,-.24),.13,S,16); [p.rod((x-.02,-.22,-.24),(x+.02,-.22,-.24),.142,S2,16) for x in (-2.25,-1.15,0,1.15,2.25)]; [p.b(x,-.22,-.05,.03,.03,.14,C,True) for x in (-1.7,.0,1.7)]
make('LaundryDuct',.0,duct)
# ---------------------------------------------------------------- the bar's neon: tubes before their painted board (signs/in_blue_hour.png); 0 = its middle on the wall
def neon_(p):
    sys.path.insert(0,'../signs'); import neon; K=p.c('#1a1f3a'); Y=-.085
    for col,r,pts in neon.tubes():
        C=p.c(col,True); y=Y if r>.010 else Y+.022; q=[V((a,y,b)) for a,b in pts]
        P=[q[0]]
        for v in q[1:]:
            if (v-P[-1]).length>1e-4: P.append(v)
        closed=(P[0]-P[-1]).length<1e-3 and len(P)>3; P=P[:-1] if closed else P; R=[]; n=len(P)
        for i,v in enumerate(P):      # one bent tube, mitred at its corners
            a,b=(P[i-1] if (i or closed) else v),(P[(i+1)%n] if (i<n-1 or closed) else v); d0,d1=(v-a),(b-v); d0=d0.normalized() if d0.length else d1.normalized(); d1=d1.normalized() if d1.length else d0; t=(d0+d1); t=t.normalized() if t.length>.2 else d1; s=V((-t.z,0,t.x)); k=min(1.6,1/max(.5,abs(t.dot(d0)))); o=V((0,-1,0))
            R.append([v+s*r*k*cos(2*pi*j/8)+o*r*sin(2*pi*j/8) for j in range(8)])
        p.loft(R,C,loop=closed,fine=True)
        if not closed and r>.010: [p.rod(v,v+V((0,.075,0)),r*.75,K,6) for v in (P[0],P[-1])]      # its ends go into the board
    for s in (-1,1): [p.rod((s*1.17,Y,z),(s*1.17,-.03,z),.012,K,6) for z in (-.3,.3)]
    p.b(1.02,-.050,-.66,.20,.07,.07,K); p.tube([(1.02,-.05,-.69),(1.02,-.03,-.80),(1.06,-.02,-1.0),(1.05,-.02,-1.72)],.008,K,5)      # transformer, cord
make('NeonBlueHour',.0,neon_)
