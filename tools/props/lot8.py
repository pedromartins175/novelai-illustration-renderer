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
