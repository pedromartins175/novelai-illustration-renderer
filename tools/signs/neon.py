"""The tubes of the bar's neon sign, in metres from its middle (x to the right, z up): shared by its painted board
(laundry_art.py) and by the tubes themselves (tools/props/lot8.py). Each: colour, thickness, points, closed?"""
import math
pi=math.pi
def arc(cx,cz,rx,rz,a0,a1,n=10): return [(cx+rx*math.cos(math.radians(a0+(a1-a0)*i/n)),cz+rz*math.sin(math.radians(a0+(a1-a0)*i/n))) for i in range(n+1)]
G={'B':[[(0,.0),(0,1),(.50,1)]+arc(.50,.77,.36,.23,90,-90,8)[1:]+[(0,.54)],[(.50,.54)]+arc(.52,.27,.42,.27,90,-90,8)[1:]+[(0,0)]],
   'L':[[(0,1),(0,0),(.82,0)]],'U':[[(0,1),(0,.42)]+arc(.45,.42,.45,.42,180,360,12)[1:]+[(.90,1)]],'E':[[(.84,1),(0,1),(0,0),(.84,0)],[(0,.52),(.68,.52)]],
   'H':[[(0,1),(0,0)],[(.88,1),(.88,0)],[(0,.52),(.88,.52)]],'O':[arc(.47,.5,.47,.5,90,450,22)],'R':[[(0,0),(0,1),(.50,1)]+arc(.50,.75,.38,.25,90,-90,8)[1:]+[(0,.50)],[(.48,.50),(.90,0)]]}
def word(t,x,z,w,h,step): return [[(x+i*step+a*w,z+b*h) for a,b in s] for i,c in enumerate(t) for s in G[c]]
LET=word('BLUE',-.30,.06,.27,.42,.352)+word('HOUR',-.30,-.44,.27,.42,.352)
WHITE,BLUE,PINK,GOLD,CYAN='#dcf1ff','#3d6dff','#ff7fd0','#ffdc6a','#5fe3ff'
def tubes():
    o=[(WHITE,.0165,s) for s in LET]+[(BLUE,.0095,[(a+.030,b-.030) for a,b in s]) for s in LET]
    o+=[(PINK,.015,[(-1.06,.20),(-.76,-.10),(-.46,.20)]),(PINK,.015,[(-.76,-.10),(-.76,-.46)]),(PINK,.015,arc(-.76,-.475,.19,.035,0,360,16)),(CYAN,.011,[(-.965,.085),(-.90,.105),(-.83,.075),(-.76,.10),(-.69,.075),(-.62,.105),(-.555,.085)]),(PINK,.015,[(-1.06,.20),(-.965,.20)]),(PINK,.015,[(-.555,.20),(-.46,.20)])]
    c=(-.76,.31); r=.185; out=arc(c[0],c[1],r,r,55,325,20); a,b=out[-1],out[0]; inn=arc(c[0]+.095,c[1]+.018,.136,.136,-72,-298+0,16)
    o+=[(GOLD,.0155,out+inn[0:]+[out[0]])]
    for x,z,s in ((-.44,.47,.055),(-1.04,.44,.040),(-.52,.34,.028)): o.append((GOLD,.0085,[(x+(s if k%2==0 else s*.32)*math.cos(pi/2+pi*k/4),z+(s if k%2==0 else s*.32)*math.sin(pi/2+pi*k/4)) for k in range(9)]))
    W,H,R=1.17,.605,.16; o.append((BLUE,.013,sum((arc(sx*(W-R),sz*(H-R),R,R,a0,a0+90,6) for sx,sz,a0 in ((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270))),[])+[(W,H-R)]))
    return o
