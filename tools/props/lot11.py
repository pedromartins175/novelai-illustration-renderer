"""lot 11: the hatch in a flat roof (the stairs of the house end under it) and its lid. The lid hangs at its back edge (y=+.52, z=.42): turn it round x there.
python3 lot11.py"""
import sys; sys.path.insert(0,'.')
exec(open('lot6.py').read().split('# ---------------------------------------------------------------- the kitchen')[0])
def frame(p,x0,x1,y0,y1,z0,z1,t,c):
    p.b((x0+x1)/2,y0+t/2,(z0+z1)/2,x1-x0,t,z1-z0,c); p.b((x0+x1)/2,y1-t/2,(z0+z1)/2,x1-x0,t,z1-z0,c)
    p.b(x0+t/2,(y0+y1)/2,(z0+z1)/2,t,y1-y0-2*t,z1-z0,c); p.b(x1-t/2,(y0+y1)/2,(z0+z1)/2,t,y1-y0-2*t,z1-z0,c)
p=A('Roof_Hatch',.012)
ST,ST2,K,Y=p.c('#dcd6ca'),p.c('#b5aea2'),p.c('#23252f'),p.c('#ffc93c'); L=p.c('#ffe9a8',True); W=p.c('#b98f5e')
frame(p,-.58,.58,-.58,.58,0,.10,.14,ST2)                      # the foot on the roof
frame(p,-.52,.52,-.52,.52,.08,.40,.10,ST)                     # the kerb
frame(p,-.54,.54,-.54,.54,.385,.42,.05,ST2)
p.b(0,0,.05,.84,.84,.03,K)                                    # the dark below …
for k in range(3): p.b(0,.30-.24*k,.30-.075*k,.80,.20,.03,W)  # … the first steps down
p.b(0,-.30,.075,.80,.22,.012,L,True)                           # light from the landing
for s in (-1,1): p.b(s*.30,.545,.40,.10,.05,.07,K)            # hinges
for i in range(6): p.b(-.44+.176*i,-.526,.24,.085,.012,.07,Y,True)  # the yellow that marks a way
p.finish()
p=A('Roof_Hatch_Lid',.012)                                    # (its own origin is the hinge: y=0 is the back edge, it lies along -y)
G,G2,K,Y=p.c('#8fd6cc'),p.c('#5fa8a2'),p.c('#23252f'),p.c('#ffc93c')
p.b(0,-.53,.035,1.10,1.10,.05,G); frame(p,-.55,.55,-1.08,.02,-.03,.02,.04,G2)
for x in (-.27,.27): p.b(x,-.53,.068,.05,.96,.018,G2,True)
p.b(0,-.53,.068,.96,.05,.018,G2,True)
for s in (-1,1): p.b(s*.515,-.53,.066,.07,1.10,.014,Y,True)    # the yellow that marks a way
for y in (-1.045,-.015): p.b(0,y,.066,.96,.07,.014,Y,True)
p.tube([(-.13,-.96,.06),(-.13,-.96,.13),(.13,-.96,.13),(.13,-.96,.06)],.018,Y,6)
for s in (-1,1): p.b(s*.30,.0,.03,.10,.05,.05,K)
p.finish()
