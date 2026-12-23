"""lot 10: Hugo's taxi. Its front looks to -y.
python3 lot10.py"""
import sys; sys.path.insert(0,'.')
exec(open('lot6.py').read().split('# ---------------------------------------------------------------- the kitchen')[0])
p=A('Taxi',.012)
Y,Y2,K,W=p.c('#ffc93c'),p.c('#e0a02a'),p.c('#2f3242'),p.c('#fffaf0'); G=p.c('#a9d8ee'); C=p.c('#cfd6de'); R=p.c('#e2585c'); LI=p.c('#fff6c8',True); TA=p.c('#ff5a4a',True)
def side(y,w,z0,z1,r=.12,n=3): # the body cut across at y: a rounded shape in x and z
    out=[]
    for cx,cz,a0 in ((w-r,z1-r,0),(-w+r,z1-r,pi/2),(-w+r*.6,z0+r*.6,pi),(w-r*.6,z0+r*.6,3*pi/2)):
        q=r if cz>z0+.3 else r*.6
        out+=[(cx+q*cos(a0+pi/2*k/n),y,cz+q*sin(a0+pi/2*k/n)) for k in range(n+1)]
    return out
p.loft([side(-2.10,.70,.34,.66),side(-2.02,.80,.27,.74),side(-1.55,.85,.24,.82),side(-.95,.86,.24,.88),side(.2,.86,.24,.90),side(1.35,.86,.24,.90),side(1.85,.83,.26,.88),side(2.08,.76,.34,.80),side(2.12,.70,.40,.74)],Y) # the body
# the cabin: glass all round, the roof on it, posts between
def plan(z,w,y0,y1,r=.13): return [(cx+r*cos(a+pi/2*k/3),cy+r*sin(a+pi/2*k/3),z) for cx,cy,a in ((w-r,y1-r,0),(-w+r,y1-r,pi/2),(-w+r,y0+r,pi),(w-r,y0+r,3*pi/2)) for k in range(4)]
p.loft([plan(.86,.78,-.98,1.46),plan(1.10,.735,-.72,1.32),plan(1.36,.66,-.44,1.12)],G)
p.loft([plan(1.35,.70,-.50,1.18,.16),plan(1.42,.69,-.48,1.16,.16),plan(1.46,.60,-.38,1.06,.16)],Y)
for s in (-1,1):
    for a,b in (((.765,-.86,.88),(.665,-.42,1.37)),((.795,.26,.88),(.70,.28,1.37)),((.765,1.36,.88),(.665,1.08,1.37))): p.rod((s*a[0],a[1],a[2]),(s*b[0],b[1],b[2]),.036,Y,6)
    p.rod((s*.868,-1.5,.60),(s*.875,1.75,.60),.020,K,5)                               # a dark line along the side
    for i in range(12): p.b(s*.868,-.80+.17*i,.70 if i%2 else .76,.016,.085,.055,K,True); 
    for y in (-.10,.92): p.b(s*.872,y,.82,.03,.17,.035,C)                             # door handles
    p.b(s*.862,.265,.57,.012,.018,.60,Y2,True); p.b(s*.862,-.72,.57,.012,.018,.60,Y2,True)
    p.b(s*.90,-.74,.97,.16,.10,.12,Y); p.b(s*.90,-.688,.97,.12,.012,.09,C,True)       # mirrors
    for y in (-1.34,1.34):                                                           # wheels
        p.rod((s*.66,y,.315),(s*.885,y,.315),.315,K,18); p.rod((s*.88,y,.315),(s*.902,y,.315),.185,C,14); p.rod((s*.90,y,.315),(s*.912,y,.315),.06,K,8)
        p.tube([(s*.868,y+.37*cos(pi*k/8),.315+.37*sin(pi*k/8)) for k in range(9)],.028,Y2,5)
    p.disc(s*.56,.62,0,.125,-2.125,-2.04,C,16); p.disc(s*.56,.62,0,.098,-2.135,-2.10,LI,16)   # head lamps
    p.b(s*.60,2.115,.62,.22,.05,.16,TA)                                              # tail lamps
p.b(0,-2.11,.60,.62,.05,.15,K); [p.b(0,-2.14,.56+.045*k,.58,.02,.014,C,True) for k in range(3)]   # the grille
for y,q in ((-2.13,-1),(2.12,1)): p.b(0,y,.37,1.56,.12,.13,C); p.b(0,y+q*.066,.40,.40,.012,.12,W,True)   # bumpers, number plates
p.b(0,.10,1.50,.52,.20,.05,K); p.loft([rrect(.25,.085,.04,z,.10,n=2) if False else [(x*.25,.10+y*.085,z) for x,y in ((-1,-1),(1,-1),(1,1),(-1,1))] for z in (1.52,1.66)],p.c('#fff2c0',True))  # the lamp on its roof
p.b(0,.012,1.59,.30,.010,.045,R,True); p.b(0,.188,1.59,.30,.010,.045,R,True)
p.finish()
