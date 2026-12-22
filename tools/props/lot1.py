import sys,math,random; sys.path.insert(0,'.')
from anime import *
OUT='out'
def vending(name,body,dark):
    p=Anime(name,OUT,.022); B=p.colour(body); D=p.colour(dark); W=p.colour('#fbfaf4'); G=p.colour('#e9f8ff',True,False); K=p.colour('#2a2f45'); S=p.colour('#c9d3e6')
    Y=p.colour('#ffd23f',True,False); GL=p.colour('#ffffff',True,False)
    p.box((0,.02,.965),(1.0,.62,1.77),B); p.box((0,.02,.05),(.92,.54,.1),K)                # body, plinth
    p.box((0,-.30,1.70),(.94,.06,.22),W); p.box((0,-.02,1.835),(.9,.5,.03),D)             # sign on top
    # a cup with steam as the sign's picture
    p.box((-.30,-.336,1.69),(.09,.02,.09),D,fine=True); p.box((-.245,-.336,1.70),(.03,.02,.04),D,fine=True)
    for i in range(4): p.box((-.12+i*.13,-.336,1.70),(.09,.02,.05 if i%2 else .09),D,fine=True)
    # the window
    x0,x1,z0,z1=-.44,.22,.80,1.55; cx,cz=(x0+x1)/2,(z0+z1)/2
    p.box((cx,-.293,cz),(x1-x0,.012,z1-z0),G,fine=True)
    for x in (x0,x1): p.box((x,-.32,cz),(.04,.075,z1-z0+.04),W)
    for z in (z0,z1): p.box((cx,-.32,z),(x1-x0+.04,.075,.04),W)
    pal=['#ff5a5f','#3fa7ff','#ffc53d','#48c774','#b57bff','#ff8a3d']; cm=[p.colour(c,line=False) for c in pal]; cap=p.colour('#f4f7ff',line=False)
    r=.036
    for row in range(3):
        z=z0+.045+row*.245; p.box((cx,-.318,z-.012),(x1-x0-.03,.05,.02),S,fine=True)
        for i in range(6):
            x=x0+.085+i*.098; c=cm[(i*2+row)%6]; y=-.318
            if row==2: p.lathe([(r,z),(r,z+.10),(r*.45,z+.135),(r*.45,z+.15)],8,c,(x,y),fine=True); p.lathe([(r*.55,z+.15),(r*.55,z+.172)],8,cap,(x,y),fine=True)
            else: p.lathe([(r*.85,z),(r,z+.012),(r,z+.118),(r*.8,z+.132)],8,c,(x,y),fine=True); p.lathe([(r*1.03,z+.05),(r*1.03,z+.085)],8,cap,(x,y),fine=True)
            p.box((x,-.345,z-.030),(.052,.012,.018),Y if (i+row)%3 else GL,fine=True)
    # two streaks of light on the glass
    for dx,w in ((0,.045),(.085,.018)):
        a=[(x0+.06+dx,-.352,z1-.20),(x0+.06+dx+w,-.352,z1-.20),(x0+.19+dx+w,-.352,z1-.035),(x0+.19+dx,-.352,z1-.035)]
        p.loft([a,[(q[0],q[1]+.003,q[2]) for q in a]],GL,fine=True)
    # the money side
    p.box((.35,-.305,1.17),(.17,.04,.72),W); p.box((.35,-.333,1.40),(.11,.02,.10),K,fine=True); p.box((.35,-.345,1.41),(.08,.01,.035),Y,fine=True)
    p.box((.35,-.333,1.24),(.012,.02,.06),K,fine=True); p.lathe([(.02,1.13),(.02,1.16)],8,S,(.35,-.335),fine=True)
    p.box((.35,-.333,1.0),(.10,.02,.05),D,fine=True); p.box((.35,-.333,.90),(.10,.02,.03),S,fine=True)
    # stripe and flap
    p.box((0,-.297,.70),(1.004,.02,.05),W,fine=True); p.box((-.08,-.305,.40),(.66,.05,.26),K); p.box((-.08,-.337,.46),(.60,.022,.11),S,fine=True); p.box((-.08,-.352,.425),(.26,.02,.022),W,fine=True)
    for s in (-1,1): p.box((s*.503,.02,1.1),(.012,.40,.9),D,fine=True)
    p.finish()
vending('VendingRed','#e2585c','#a93a4c'); vending('VendingBlue','#4f8ad6','#34599f'); vending('VendingMint','#54b39c','#2e7a72')

p=Anime('Aircon',OUT,.026)   # fills 1.2 x .7 x .8 exactly: it is also a step
B=p.colour('#f6f4ea'); S=p.colour('#cfd6e4'); K=p.colour('#39415e'); F=p.colour('#5b688f',line=False); R=p.colour('#ff6b6b',line=False); C=p.colour('#59c3e8',line=False)
p.box((0,.01,.41),(1.2,.62,.78),B); 
for x in (-.42,.42): p.box((x,.01,.02),(.14,.66,.04),K)
def disc(cx,cz,r0,r1,y0,y1,m,n=24):
    ring=lambda r,y:[(cx+r*math.cos(2*math.pi*k/n),y,cz+r*math.sin(2*math.pi*k/n)) for k in range(n)]
    if r0<=0: p.loft([ring(r1,y1),ring(r1,y0)],m,fine=True)
    else: p.loft([ring(r1,y1),ring(r1,y0),ring(r0,y0),ring(r0,y1)],m,loop=True,fine=True)
cx,cz=-.20,.41
disc(cx,cz,0,.315,-.306,-.30,K); disc(cx,cz,.30,.345,-.345,-.30,S)
for k in range(5):   # the fan
    a=2*math.pi*k/5; d=lambda r,t:(cx+r*math.cos(a+t),-.309,cz+r*math.sin(a+t)); q=[d(.05,-.5),d(.27,-.05),d(.28,.42),d(.06,.5)]
    p.loft([q,[(x,y+.004,z) for x,y,z in q]],F,fine=True)
for r in (.10,.17,.24): disc(cx,cz,r-.006,r+.006,-.342,-.332,S)
for k in range(4): a=math.pi*k/4; p.bar((cx-.31*math.cos(a),-.337,cz-.31*math.sin(a)),(cx+.31*math.cos(a),-.337,cz+.31*math.sin(a)),.012,.008,S,out=(0,1,0))
disc(cx,cz,0,.055,-.35,-.33,B)
p.box((.39,-.31,.41),(.30,.03,.64),S)
for i in range(5): p.box((.39,-.33,.27+i*.05),(.22,.015,.02),K,fine=True)
p.box((.39,-.33,.64),(.18,.012,.05),C,fine=True); p.box((.48,-.332,.56),(.03,.012,.03),R,fine=True)
for i in range(6): p.box((.604,.01,.25+i*.07),(.008,.42,.025),S,fine=True)
p.box((.0,-.349,.415),(.001,.002,.001),S,fine=True); p.box((0,.349,.415),(.3,.002,.3),S,fine=True)
p.finish()

def crown(p,blobs,cols,n,size,seed,squash=.92):
    """leaves over a cluster of balls; light on top, dark and cool below"""
    rnd=random.Random(seed); lo,mid,hi=[hexc(c) for c in cols]
    zs=[b[2]-b[3] for b in blobs]+[b[2]+b[3] for b in blobs]; z0,z1=min(zs),max(zs); C=V((sum(b[0]for b in blobs)/len(blobs),sum(b[1]for b in blobs)/len(blobs),(z0+z1)/2))
    core=p.colour(cols[0],line=False)
    for (x,y,z,r) in blobs:   # something dense behind the leaves
        p.lathe([(r*.86*math.sin(math.pi*k/6)+.002,z-r*.86*squash*math.cos(math.pi*k/6)) for k in range(7)],10,core,(x,y),fine=True)
    tot=sum(b[3]**2 for b in blobs)
    for (x,y,z,r) in blobs:
        m=int(n*r*r/tot); g=math.pi*(3-5**.5)
        for i in range(m):
            h=1-2*(i+.5)/m; t=g*i+rnd.random()*.5; d=V((math.sqrt(1-h*h)*math.cos(t),math.sqrt(1-h*h)*math.sin(t),h)); q=V((x,y,z))+V((d.x,d.y,d.z*squash))*r*(.93+rnd.random()*.12)
            if any((q-V(b[:3])).length<b[3]*.8 for b in blobs): continue
            k=(q.z-z0)/(z1-z0)*.75+d.z*.18+rnd.uniform(-.10,.10)+.05
            c=lerp(lo,mid,max(0,min(1,k*2))) if k<.5 else lerp(mid,hi,min(1,k*2-1))
            p.leaf(q,(d+V((rnd.uniform(-.5,.5),rnd.uniform(-.5,.5),rnd.uniform(-.2,.5)))),size*rnd.uniform(.8,1.25),c,rnd.random()*6.3,(d*.55+(q-C).normalized()*.6+V((0,0,.12))))
GREEN=('#2f6f66','#5a9e62','#b5cf78'); PINK=('#b8698f','#eda3bd','#fbe2e8')
def tree(name,cols,seed):
    p=Anime(name,OUT,.0); p.grad=.05; T=p.colour('#8a7263'); rnd=random.Random(seed)
    p.lathe([(.30,0),(.19,.12),(.145,.5),(.13,1.4),(.15,1.9),(.10,2.3)],9,T)
    for a,l in ((.4,.75),(2.5,.7),(4.6,.65)): p.loft([[V((r*math.cos(b),r*math.sin(b),0))+V((math.cos(a)*l*t,math.sin(a)*l*t,1.55+.75*t)) for b in (2*math.pi*k/6 for k in range(6))] for t,r in ((0,.075),(1,.035))],T)
    crown(p,[(0,0,2.95,.98),(.72,.18,2.55,.66),(-.62,.42,2.6,.68),(-.25,-.72,2.5,.64),(.42,-.52,2.95,.6),(-.42,.05,3.15,.6),(.34,.36,3.12,.55),(.02,-.05,3.5,.62)],cols,1500,.135,seed); p.finish()
tree('TreeGreen',GREEN,3); tree('TreeSakura',PINK,5)
p=Anime('TreePine',OUT,.0); p.grad=.05; T=p.colour('#7a6256'); p.lathe([(.24,0),(.16,.15),(.12,2.5)],8,T); core=p.colour('#265653',line=False); rnd=random.Random(8); lo,mid,hi=map(hexc,('#265653','#47836a','#93b87a'))
for j,(z,r,h) in enumerate(((.8,1.05,1.0),(1.45,.86,.95),(2.05,.66,.9),(2.6,.45,.95))):
    p.lathe([(r*.84,z),(.02,z+h*.95)],10,core)
    for i in range(int(420*r)):
        t=rnd.random()**.75; a=rnd.random()*6.283; k=1-t; q=V((math.cos(a)*r*k,math.sin(a)*r*k,z+h*t)); d=V((math.cos(a),math.sin(a),.45)); c=lerp(lo,mid,min(1,t*1.6+.1+rnd.uniform(-.1,.1))) if t<.5 else lerp(mid,hi,min(1,(t-.5)*1.6)); p.leaf(q,d,.12*rnd.uniform(.8,1.3),c,rnd.random()*6.3,d)
p.finish()
p=Anime('ShrubPot',OUT,.014); P=p.colour('#d98a66'); Q=p.colour('#fff1d6'); E=p.colour('#6b4636',line=False)
p.lathe([(.27,0),(.335,.34)],4,P); p.lathe([(.375,.33),(.375,.42)],4,P); p.lathe([(.33,.40),(.33,.425)],4,E); p.lathe([(.307,.15),(.318,.20)],4,Q,fine=True)
crown(p,[(0,0,.78,.36),(.14,.10,.66,.26),(-.15,.06,.68,.25),(.02,-.16,.67,.26)],GREEN,560,.062,2); p.finish()
