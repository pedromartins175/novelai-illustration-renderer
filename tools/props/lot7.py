"""lot 7: inside Mimasu Mart, Hinode Clinic and the police box. Fronts look to -y; "wall" things have the wall at y = 0"""
import sys; sys.path.insert(0,'.')
exec(open('lot6.py').read().split('# ---------------------------------------------------------------- the kitchen')[0])
GRN,GRN2,ORG,WHI,STL,STL2='#2fbf6a','#23955a','#ff8a3d','#f7f8f4','#c9d3e2','#97a3b8'
CC=['#f2606a','#ffc93c','#4f9fe0','#54b98a','#b48af0','#ff9a4d','#f58fb5','#fff6e4','#3aa9a0']
# ---------------------------------------------------------------- shelves of goods, 1.2 long, 1.5 high, .44 deep, their back at y 0; two stand back to back
Z=(.14,.50,.84,1.16)
def shelf(name,head,fillup,h=1.5):
    p=A(name,.0); W=p.c('#eef0ee'); W2=p.c('#d3d9dc'); H=p.c(head); T=p.c('#ffffff',line=False); R=p.c('#ffe27a',line=False)
    p.b(0,-.012,h/2,1.2,.024,h,W2); p.b(0,-.22,.06,1.2,.44,.12,W2); p.b(0,-.03,h-.05,1.2,.06,.16,H)
    for s in (-1,1): p.b(s*.592,-.20,(h-.2)/2,.016,.38,h-.2,W2)
    for i,z in enumerate(Z): p.b(0,-.21,z,1.17,.42,.022,W); p.fr(0,z,1.17,.045,H,-.415,.012); [p.fr(-.48+k*.24,z,.10,.034,(T,R)[(k+i)%2],-.428,.004) for k in range(5)]
    fillup(p,random.Random(name)); p.finish()
def rows(p,rnd,z,n,make,depth=(-.33,)):
    for y in depth:
        for i in range(n): make(-.585+1.17*(i+.5)/n,y,z+.012,i)
def bag(p,x,y,z,w,h,c,c2,emblem=True):      # a pillow of crisps
    C=p.c(c); R=[]
    for k,(q,t) in enumerate(((0,.006),(.10,.018),(.32,.042),(.65,.040),(.90,.016),(1,.005))): R.append([(x-w/2,y-t*.35,z+h*q),(x-w*.25,y-t,z+h*q),(x+w*.25,y-t,z+h*q),(x+w/2,y-t*.35,z+h*q),(x+w/2,y+t*.35,z+h*q),(x+w*.25,y+t,z+h*q),(x-w*.25,y+t,z+h*q),(x-w/2,y+t*.35,z+h*q)])
    p.loft(R,C,fine=True); emblem and p.disc(x,z+h*.52,0,w*.30,y-.052,y-.036,p.c(c2,line=False),9); emblem and p.fr(x,z+h*.80,w*.62,h*.10,p.c('#fff6e4',line=False),y-.036,.012)
def chips(p,rnd):
    for i,z in enumerate(Z): c=[rnd.sample(CC[:7],3) for _ in '12']; rows(p,rnd,z,6,lambda x,y,z,k:bag(p,x,y,z,.165,.25 if i<3 else .22,c[k//3][0],c[k//3][1]),(-.33,-.18) if i>1 else (-.33,))
shelf('GoodsChips',ORG,chips)
def cup(p,x,y,z,r,h,c,c2):
    p.pot([(r*.76,z),(r,z+h),(r*1.06,z+h),(r*1.06,z+h*1.05)],10,p.c('#fff6e4'),x,y); p.pot([(r*.84,z+h*.28),(r*.965,z+h*.80)],10,p.c(c,line=False),x,y,True); p.pot([(r*1.0,z+h*1.05),(r*.98,z+h*1.08)],10,p.c(c2),x,y,True)
def noodles(p,rnd):
    for i,z in enumerate(Z):
        c=rnd.sample(CC[:7],4)
        if i==1: rows(p,rnd,z,5,lambda x,y,z,k:[(p.pot([(.07,zz),(.092,zz+.055),(.097,zz+.06),(.094,zz+.066)],12,p.c(c[k%4]),x,y),p.pot([(.055,zz+.066),(.05,zz+.069)],10,p.c('#fff6e4',line=False),x,y,True)) for zz in (z,z+.07,z+.14)])
        else: rows(p,rnd,z,7,lambda x,y,z,k:cup(p,x,y,z,.062,.135,c[k//2],c[(k//2+1)%4]),(-.33,-.17)); 
shelf('GoodsNoodles','#f2606a',noodles)
def bread(p,rnd):
    BR=['#e8b06a','#d99a55','#f2cf8f']; 
    def rice(x,y,z,k):      # a rice ball in its wrap
        S=[(-.062,.0),(.062,.0),(.050,.045),(.012,.112),(-.012,.112),(-.050,.045)]; p.loft([[(x+a,y-.030,z+b) for a,b in S],[(x+a,y+.030,z+b) for a,b in S]],p.c('#fffdf6'),fine=True); p.fr(x,z+.026,.060,.052,p.c('#2f5a4a',line=False),y-.034,.006); p.fr(x,z+.086,.026,.018,p.c(CC[(k//2)%7],line=False),y-.034,.006)
    rows(p,rnd,Z[3],8,rice,(-.34,-.24)); rows(p,rnd,Z[2],5,lambda x,y,z,k:(egg(p,(x,y,z+.045),(.088,.075,.048),p.c(BR[k%3]),10,6),p.c(BR[0]) and [p.b(x-.035+q*.035,y,z+.088,.010,.075,.008,p.c('#fff0c8',line=False),True,.5) for q in range(3)]),(-.32,))
    def sand(x,y,z,k):
        for q,(c,w) in enumerate((('#fff0d0',.030),(('#8ccf7a','#ffd257','#f2606a')[k%3],.016),('#fff0d0',.030))): S=[(-.07,0),(.07,0),(-.07,.12)]; o=-.038+(0,.030,.046)[q]; p.loft([[(x+a,y+o,z+b) for a,b in S],[(x+a,y+o+w,z+b) for a,b in S]],p.c(c),fine=True)
    rows(p,rnd,Z[1],6,sand,(-.33,)); rows(p,rnd,Z[0],3,lambda x,y,z,k:(p.loft([[(x+a,y-.02+b,zz) for a,b in ((-.13,-.075),(.13,-.075),(.13,.075),(-.13,.075))] for zz in (z,z+.13)],p.c('#fff6e4')),p.loft([[(x+dx,y-.02+.080*cos(a),z+.12+.052*sin(a)) for a in (pi*q/6 for q in range(7))] for dx in (-.135,.135)],p.c(BR[1]),fine=True),p.fr(x,z+.065,.16,.07,p.c(CC[k*2],line=False),y-.098,.006)))
shelf('GoodsBread','#e0a04a',bread)
def candy(p,rnd):
    c=rnd.sample(CC[:7],7)
    rows(p,rnd,Z[3],5,lambda x,y,z,k:(p.pot([(.070,z),(.082,z+.02),(.082,z+.13),(.055,z+.155)],12,p.c('#d9f0f6'),x,y),p.pot([(.0835,z+.025),(.0835,z+.105)],12,p.c(c[k],line=False),x,y,True),p.pot([(.060,z+.155),(.060,z+.185)],12,p.c(c[(k+3)%7]),x,y)))
    for i in (0,1,2): rows(p,rnd,Z[i],(5,8,6)[i],lambda x,y,z,k:(p.b(x,y,z+(.12,.085,.10)[i],(.19,.115,.15)[i],.055,(.24,.17,.20)[i],p.c(c[(k//2+i)%7])),p.fr(x,z+(.15,.105,.125)[i],(.13,.075,.10)[i],(.09,.05,.07)[i],p.c('#fff6e4',line=False),y-.029,.005),p.fr(x,z+(.06,.04,.05)[i],(.10,.06,.08)[i],.022,p.c(c[(k//2+i+3)%7],line=False),y-.029,.005)),(-.35,-.26))
shelf('GoodsCandy','#f58fb5',candy)
def home(p,rnd):
    c=['#4f9fe0','#54b98a','#f58fb5','#ffc93c','#b48af0']
    def bottle(x,y,z,k):
        q=c[k%5]; p.pot([(.040,z),(.044,z+.01),(.044,z+.12),(.020,z+.155),(.020,z+.17)],10,p.c(q),x,y); p.pot([(.0455,z+.035),(.0455,z+.095)],10,p.c('#fff6e4',line=False),x,y,True); p.b(x,y-.012,z+.18,.05,.055,.02,p.c('#fff6e4')) 
    rows(p,rnd,Z[3],8,bottle,(-.34,)); rows(p,rnd,Z[2],4,lambda x,y,z,k:[(p.b(x,y+.03,z+.045+q*.092,.25,.13,.086,p.c(c[(k+q)%5])),egg(p,(x,y-.04,z+.045+q*.092),(.045,.004,.018),p.c('#ffffff',line=False),8,4)) for q in (0,1)]) 
    rows(p,rnd,Z[1],7,lambda x,y,z,k:(p.pot([(.036,z),(.036,z+.19)],10,p.c(STL),x,y),p.pot([(.0375,z+.03),(.0375,z+.15)],10,p.c(c[k//2]),x,y,True),p.pot([(.030,z+.19),(.030,z+.235)],9,p.c('#fff6e4'),x,y)),(-.34,-.24))
    rows(p,rnd,Z[0],3,lambda x,y,z,k:(p.b(x,y+.05,z+.13,.33,.24,.25,p.c('#eef6fb')),[p.pot([(.055,z+.02+.12*r),(.055,z+.12+.12*r)],10,p.c('#ffffff'),x-.10+.10*q,y-.055,True) for q in range(3) for r in (0,1)],p.fr(x,z+.13,.33,.07,p.c(c[k]),y-.112,.008)))
shelf('GoodsHome','#4f9fe0',home)
def bottles(p,rnd):
    c=['#a86a3a','#7fc27a','#f2606a','#ffd257','#6ab0e8']
    def b2(x,y,z,k):
        q=c[(k//2)%5]; p.pot([(.034,z),(.038,z+.012),(.038,z+.13),(.030,z+.155),(.015,z+.19),(.015,z+.205)],9,p.c(q),x,y); p.pot([(.0395,z+.055),(.0395,z+.115)],9,p.c('#fff6e4',line=False),x,y,True); p.pot([(.017,z+.205),(.017,z+.225)],8,p.c(CC[(k//2+2)%7]),x,y,True)
    rows(p,rnd,Z[3],10,b2,(-.35,-.25)); rows(p,rnd,Z[2],10,b2,(-.35,-.25))
    rows(p,rnd,Z[1],9,lambda x,y,z,k:[(p.pot([(.040,zz),(.044,zz+.008),(.044,zz+.115),(.038,zz+.125)],10,p.c(c[(k//3+r)%5]),x,y),p.pot([(.036,zz+.125),(.036,zz+.128)],9,p.c(STL,line=False),x,y,True)) for r,zz in enumerate((z,z+.13))],(-.35,))
    rows(p,rnd,Z[0],3,lambda x,y,z,k:(p.b(x,y+.06,z+.10,.34,.26,.19,p.c(c[k])),[p.pot([(.036,z+.19),(.036,z+.24)],8,p.c('#eaf4fb'),x-.11+q*.075,y-.02,True) for q in range(4)],p.fr(x,z+.10,.20,.09,p.c('#fff6e4',line=False),y-.075,.006)))
shelf('GoodsDrinks','#54b98a',bottles)
p=A('ShelfEnd',.0); W=p.c('#eef0ee'); H=p.c(GRN); T=p.c('#e8493c'); Y=p.c('#ffc93c')      # the end of a double row: .9 wide, this month's offer heaped up on it
p.b(0,-.02,.78,.92,.04,1.56,W); p.b(0,-.02,1.50,.96,.06,.20,H); p.b(0,-.20,.07,.86,.38,.14,W); p.b(0,-.17,.62,.86,.32,.025,W); p.fr(0,.62,.86,.05,T,-.32,.012); p.fr(0,1.22,.62,.30,Y,-.045,.01); p.disc(0,1.22,0,.11,-.07,-.05,T,14); star(p,0,1.22,.075,-.078,p.c('#fff6e4',line=False),.008)
for r,n in enumerate((5,4,3,2)):
    for i in range(n): cup(p,-.075*(n-1)*1.0+i*.15,-.20,.635+r*.118,.058,.11,('#f2606a','#ffc93c')[(r+i)%2],'#ff9a4d')
for i in range(3): bag(p,-.27+i*.27,-.28,.14,.22,.33,('#4f9fe0','#ff9a4d','#54b98a')[i],'#fff6e4')
p.finish()

p=A('MartCounter',.014); W=p.c(WHI); G=p.c(GRN); O=p.c(ORG); T=p.c('#e9e4da'); K=p.c('#39415e'); Y=p.c('#ffc93c'); GL=p.c('#cfeaf4')      # 3.4 along x, .75 deep, top .95; the customers at -y. The till stands at +.9, the hot case at -.8
p.b(0,.02,.05,3.3,.62,.10,K); p.b(0,0,.50,3.36,.70,.82,W); p.b(0,-.02,.925,3.46,.84,.05,T)
for z,c in ((.74,G),(.66,p.c('#ffffff')),(.58,O)): p.fr(0,z,3.36,.08,c,-.352,.012)
for x in (-1.12,0,1.12): p.fr(x,.32,1.04,.34,p.c('#e6ebe6'),-.352,.012)
p.fr(0,.32,.62,.24,Y,-.366,.008); p.fr(0,.36,.40,.05,p.c('#e8493c',line=False),-.376,.004); p.fr(0,.28,.48,.035,K,-.376,.004)
# between the till and the hot case: gum in a stand, a box for coins, a tray, a cup of pens
p.b(.12,-.20,1.03,.44,.20,.16,G); 
for r in range(2):
    for i in range(6): p.b(-.06+i*.072,-.26+r*.10,1.12+r*.05,.056,.03,.10,p.c(CC[(i+r*2)%7]))
p.b(-.18,.12,1.03,.15,.15,.16,GL); p.b(-.18,.12,1.12,.17,.17,.025,p.c('#e8493c')); [p.pot([(.022,.955+k*.012),(.022,.965+k*.012)],8,Y,-.18+dx,.12+dy,True) for k,(dx,dy) in enumerate(((-.03,.02),(.03,-.02),(0,.03),(.02,.02)))]
p.b(.50,-.22,.956,.26,.18,.012,p.c('#4f9fe0')); p.pot([(.035,.95),(.038,1.04)],9,K,1.45,-.10); [p.rod((1.45+.012*k,-.10,1.0),(1.45+.030*k,-.10+.012*k,1.12),.006,p.c(CC[k+2]),5) for k in (-1,0,1)]
# a machine for coffee at the far end
p.b(-1.42,.06,1.16,.40,.42,.42,p.c('#4a5478')); p.fr(-1.42,1.27,.32,.13,p.c('#9fe0ff',True),-.152,.008); p.fr(-1.42,1.10,.24,.12,K,-.152,.006); p.b(-1.42,-.19,.975,.26,.14,.03,p.c(STL)); cup(p,-1.42,-.19,.99,.036,.08,GRN,'#fff6e4'); [p.disc(-1.53+k*.075,1.355,0,.014,-.165,-.15,p.c(CC[k+1]),8) for k in range(4)]
p.finish()
p=A('BackShelf',.0); W=p.c('#eef0ee'); K=p.c('#39415e'); G=p.c(GRN); GL=p.c('#fff3cf',True); T=p.c('#ffffff',line=False)      # behind the counter: 3.2 long, 2.15 high, .34 deep, its back at 0
p.b(0,-.015,1.08,3.2,.03,2.16,W); p.b(0,-.17,.42,3.2,.34,.84,W); p.b(0,-.17,2.10,3.24,.36,.14,G); p.fr(0,2.02,3.1,.02,GL,-.30,.03)
for i in range(4): p.fr(-1.2+i*.8,.44,.74,.70,p.c('#dfe5e6'),-.345,.014); p.rod((-1.2+i*.8+.28,-.37,.62),(-1.2+i*.8+.28,-.37,.74),.010,K,6)
p.b(0,-.17,.86,3.24,.36,.04,p.c('#d8c3a0')); rnd=random.Random(8)
for x in (-1.6,-.53,.53,1.6): p.b(x*.995,-.13,1.46,.02,.26,1.16,W)
for r,z in enumerate((1.18,1.44,1.70)):
    p.b(0,-.13,z,3.18,.26,.018,W); p.fr(0,z-.0,3.18,.035,(G,p.c(ORG),p.c('#4f9fe0'))[r],-.265,.008)
for r,z in enumerate((.88,1.19,1.45,1.71)):
    for s in range(3):
        c=rnd.sample(CC,3); kind=(r+s)%3; x0=-1.58+s*1.065
        for i in range((11,8,6)[kind]):
            n=(11,8,6)[kind]; x=x0+.03+1.0*(i+.5)/n
            if kind==0: p.b(x,-.19,z+.075,.070,.05,.13,p.c(c[(i//2)%3])); p.fr(x,z+.10,.045,.045,T,-.218,.004)
            elif kind==1: p.pot([(.040,z+.005),(.040,z+.12),(.020,z+.15),(.020,z+.17)],8,p.c(c[(i//2)%3]),x,-.17); p.pot([(.0415,z+.04),(.0415,z+.09)],8,T,x,-.17,True)
            else: p.b(x,-.17,z+.05,.13,.10,.085,p.c(c[i%3])); p.b(x,-.17,z+.135,.12,.10,.07,p.c(c[(i+1)%3])); p.fr(x,z+.05,.08,.035,T,-.224,.004)
p.finish()
p=A('MagazineRack',.0); W=p.c('#eef0ee'); H=p.c('#4f9fe0'); K=p.c('#39415e')      # 3.4 long, 1.25 high; its back at 0; three steps of covers leaning back
p.b(0,-.02,.62,3.4,.04,1.24,W); p.b(0,-.24,.09,3.4,.46,.18,W); p.b(0,-.03,1.22,3.44,.07,.10,H); rnd=random.Random(12)
for s in (-1.7,0,1.7): p.loft([[(s*.995+e,-.02,.16),(s*.995+e,-.46,.16),(s*.995+e,-.46,.30),(s*.995+e,-.02,1.18)] for e in (-.012,.012)],W)
for r,(y,z) in enumerate(((-.40,.20),(-.27,.52),(-.14,.84))):
    p.b(0,y,z,3.36,.13,.02,W); p.rod((-1.68,y-.06,z+.07),(1.68,y-.06,z+.07),.007,p.c(STL2),5)
    for i in range(13):
        if (i,r)==(6,1): continue
        x=-1.56+i*.26; h=rnd.uniform(.26,.30); c=rnd.sample(CC,3); q=lambda u,v,o=0:(x+u,y-.03+v*.30-o,z+.012+v*.95); a=h/.95
        P=lambda u0,v0,u1,v1,o,t,col,ln=True:p.loft([[q(u0,v0,o),q(u1,v0,o),q(u1,v1,o),q(u0,v1,o)],[q(u0,v0,o+t),q(u1,v0,o+t),q(u1,v1,o+t),q(u0,v1,o+t)]],col,fine=True)
        P(-.10,0,.10,a,0,.018,p.c(c[0])); P(-.08,a*.78,.08,a*.94,.018,.003,p.c('#fff6e4' if c[0]!='#fff6e4' else '#f2606a',line=False)); k=rnd.randrange(3)
        if k==0: P(-.055,a*.15,.055,a*.62,.018,.003,p.c(c[1],line=False)); P(-.03,a*.25,.03,a*.48,.021,.002,p.c(c[2],line=False))
        elif k==1: p.loft([[(q(.055*cos(2*pi*j/10),a*.40+a*.20*sin(2*pi*j/10),o)) for j in range(10)] for o in (.018,.022)],p.c(c[1],line=False),fine=True)
        else: [P(-.08,a*(.10+j*.15),.08-.04*(j%2),a*(.19+j*.15),.018,.003,p.c(c[1+j%2],line=False)) for j in range(4)]
p.finish()
p=A('HangSign',.0); C=p.c('#ffffff',tint=True); W=p.c('#fff6e4'); K=p.c('#39415e')      # over an aisle: 1.3 by .36, hung from 0; the word is the game's
for x in (-.5,.5): p.rod((x,0,0),(x,0,-.24),.008,K,5)
p.b(0,0,-.42,1.34,.05,.38,C); [p.fr(0,-.42,1.22,.27,W,y,.004) for y in (-.029,.029)]; p.finish()
p=A('WallClock',.0); K=p.c('#39415e'); W=p.c('#fffdf6'); R=p.c('#e8493c',line=False); I=p.c(INK,line=False); p.disc(0,0,.185,.22,-.06,0,K,24); p.disc(0,0,0,.19,-.035,-.02,W,24); [p.box((.15*sin(pi*k/6),-.038,.15*cos(pi*k/6)),(.012 if k%3 else .02,.004,.012 if k%3 else .03),I,fine=True) for k in range(12)]; p.bar((0,-.040,0),(-.06,-.040,.075),.018,.005,I,out=(0,1,0)); p.bar((0,-.044,0),(.04,-.044,.135),.012,.005,I,out=(0,1,0)); p.disc(0,0,0,.016,-.052,-.04,R,8); p.finish()
p=A('BasketStack',.0); G=p.c(GRN); K=p.c('#39415e'); 
for k in range(6): z=.05+k*.055; p.loft([rrect(.20,.14,.04,z,n=2),rrect(.225,.165,.05,z+.19,n=2),rrect(.235,.175,.05,z+.20,n=2),rrect(.205,.145,.05,z+.20,n=2),rrect(.185,.125,.04,z+.03,n=2)] if k==5 else [rrect(.215,.155,.05,z+.13,n=2),rrect(.235,.175,.05,z+.17,n=2),rrect(.235,.175,.05,z+.185,n=2)],G if k%2 else p.c(GRN2))
p.b(0,0,.12,.36,.25,.18,p.c(GRN2)); p.b(0,0,.02,.44,.32,.04,K); [p.tube([(s*.19,-.0,.50),(s*.10,-.03,.60),(0,-.03,.62)],.010,K,5) for s in (-1,1)]; p.finish()

# ================================================================ the clinic
MT,MT2,MT3='#8fdcb8','#3dbf7a','#d9f3e6'
p=A('ClinicDesk',.016); W=p.c('#fbfdfa'); O=p.c('#e3b985'); G=p.c(MT2); M=p.c(MT); K=p.c('#39415e'); Y=p.c('#ffb84a'); ST_=p.c(STL)      # the reception: 3.0 long, .6 deep, 1.05 high, a lower place at +1.05; guests at -y
p.b(0,.02,.05,2.92,.50,.10,K)
p.loft([[(x,y,z) for x,y in ((-1.5,.28),(-1.5,-.14),(-1.44,-.25),(-1.32,-.30),(.72,-.30),(.72,.28))] for z in (.08,1.0)],W); p.loft([[(x,y,z) for x,y in ((-1.55,.32),(-1.55,-.16),(-1.48,-.30),(-1.34,-.36),(.76,-.36),(.76,.32))] for z in (1.0,1.05)],O)
p.b(1.11,-.0,.40,.76,.56,.64,W); p.b(1.12,-.02,.745,.84,.66,.05,O)
for i in range(15): p.fr(-1.24+i*.135,.52,.085,.78,O if i%1==0 else W,-.302,.014)
p.fr(-.27,.12,2.04,.05,G,-.304,.02); p.fr(1.11,.12,.76,.05,G,-.284,.02); p.disc(1.11,.45,0,.15,-.30,-.28,Y,20); p.loft([[(1.11+.15*cos(a),yy,.45-.15*sin(a)) for a in (pi*k/10 for k in range(11))] for yy in (-.306,-.29)],G,fine=True)
p.pot([(.05,1.05),(.055,1.062),(.045,1.09),(.012,1.105),(.012,1.118)],14,Y,.40,-.16); p.pot([(.035,1.05),(.038,1.17),(.016,1.19),(.016,1.22)],10,p.c('#dff3ff'),.12,-.18); p.b(.12,-.205,1.225,.022,.06,.014,G)
p.box((-.18,-.12,1.058),(.22,.30,.012),p.c('#a9744c'),.12); p.box((-.18,-.13,1.068),(.19,.25,.006),W,.12,fine=True); p.rod((-.10,-.22,1.075),(-.02,-.08,1.075),.007,p.c('#4f9fe0'),6)
pot(p,-1.30,-.02,1.05,.06,'#fff6e4',.12,41); p.b(.98,-.05,.79,.26,.18,.04,p.c('#f58fb5')); p.b(1.28,.05,.80,.16,.20,.06,p.c('#4f9fe0')); p.finish()
p=A('ClinicScreen',.0); W=p.c('#f3fbf6'); O=p.c('#e3b985'); G=p.c(MT2); F=p.c('#7fa898',True); F2=p.c('#8fbcaa',True)      # one bay of the low wall: 1.0 long, 1.42 high
p.b(0,0,.36,1.0,.07,.70,W); p.b(0,0,.05,1.0,.09,.10,G); p.b(0,0,.73,1.0,.10,.05,O); p.b(0,0,1.40,1.0,.10,.05,O); [p.b(s*.48,0,1.06,.04,.08,.66,O) for s in (-1,1)]; p.b(0,0,1.065,.92,.02,.62,F); [p.b(0,s*.012,.90+k*.13,.92,.008,.05,F2,True) for k in range(4) for s in (-1,1)]; p.finish()
p=A('KidsTable',.010); O=p.c('#e3b985'); O2=p.c('#c8935c'); p.loft([rrect(.52,.34,.14,z) for z in (.38,.42)],O); [p.rod((x,y,0),(x*.9,y*.9,.38),.026,O2,7) for x in (-.38,.38) for y in (-.22,.22)]      # magazines and something for the children
for i,c in enumerate(('#f58fb5','#4f9fe0','#ffc93c')): p.box((-.26+.02*i,.02,.430+i*.014),(.22,.28,.013),p.c(c),(.15,-.1,.3)[i]); 
p.box((-.22,.02,.4685),(.13,.10,.003),p.c('#fff6e4',line=False),.3,fine=True); [p.b(x,y,z,.085,.085,.085,p.c(c),False,r) for x,y,z,c,r in ((.12,-.12,.463,'#f2606a',.2),(.23,-.10,.463,'#54b98a',-.2),(.17,-.11,.548,'#ffc93c',.1),(.33,.10,.463,'#4f9fe0',.5))]
egg(p,(.12,.14,.49),(.065,.055,.07),p.c('#c98f5e'),10,7); egg(p,(.12,.13,.585),(.052,.048,.048),p.c('#c98f5e'),10,7); [egg(p,(.12+s*.042,.13,.625),(.018,.012,.018),p.c('#c98f5e'),7,5) for s in (-1,1)]; egg(p,(.12,.088,.575),(.022,.014,.016),p.c('#f2d6a2'),7,5); [egg(p,(.12+s*.02,.086,.598),(.006,.005,.007),p.c(INK,line=False),6,4) for s in (-1,1)]; p.finish()
p=A('Aquarium',.012); O=p.c('#e3b985'); O2=p.c('#c8935c'); K=p.c('#39415e'); WA=p.c('#7fd6ea',True); WA2=p.c('#a8e8f4',True); S=p.c('#f2dcae'); L=p.c('#fff6d8',True)      # 1.0 wide on its cupboard, front to -y
p.b(0,0,.33,1.04,.42,.62,O); [p.fr(s*.25,.33,.46,.50,O2,-.212,.012) for s in (-1,1)]; [egg(p,(s*.05,-.235,.36),(.014,.012,.014),p.c(YE),7,5) for s in (-1,1)]; p.b(0,0,.02,.98,.36,.04,K); p.b(0,0,.665,1.08,.46,.04,K)
p.b(0,.02,.95,1.0,.34,.50,WA); p.fr(0,1.10,.98,.18,WA2,-.151,.004); p.b(0,0,.73,.99,.37,.07,S); p.b(0,0,1.225,1.06,.44,.05,K); p.b(0,0,1.195,.9,.2,.012,L,True); [p.b(sx*.505,sy*.185,.95,.022,.022,.54,K) for sx in (-1,1) for sy in (-1,1)]
rnd=random.Random(3)
for x,h,c in ((-.40,.30,'#3f9a6a'),(-.33,.22,'#7fc27a'),(.36,.33,'#3f9a6a'),(.43,.20,'#7fc27a'),(.05,.14,'#e8806a')): p.tube([(x+.018*sin(k*1.4),-.162,.75+h*k/6) for k in range(7)],.012,p.c(c),5)
for x,z,c,s in ((-.16,.98,'#ff8a3d',1),(.14,1.06,'#ffd257',-1),(.24,.88,'#f2606a',1),(-.05,.84,'#ff8a3d',-1)): egg(p,(x,-.165,z),(.050,.014,.030),p.c(c),10,6); plate(p,[(x-s*.042,z),(x-s*.085,z+.032),(x-s*.085,z-.032)],-.165,.012,p.c(c),True); egg(p,(x+s*.028,-.180,z+.006),(.006,.004,.007),p.c(INK,line=False),6,4)
for k in range(6): ball(p,.02+.02*sin(k*2),-.165,.80+k*.065,.008+.001*k,p.c('#ffffff',line=False),6)
p.b(-.18,-.15,.78,.13,.06,.07,p.c('#97a3b8')); p.finish()
p=A('DoctorDesk',.012); O=p.c('#e3b985'); O2=p.c('#c8935c'); W=p.c('#fbfdfa'); K=p.c('#39415e'); p.b(0,0,.72,1.54,.70,.04,O); p.b(-.54,.01,.37,.40,.60,.66,W); p.b(.73,0,.35,.05,.60,.70,O2); p.b(.10,.30,.50,1.24,.03,.36,O2)      # 1.5 by .7, top .74; the doctor sits at -y
for z,h in ((.59,.17),(.39,.17),(.17,.21)): p.fr(-.54,z,.35,h,p.c(MT3),-.29,.016); p.rod((-.60,-.32,z),(-.48,-.32,z),.011,p.c(STL2),7)
p.box((.12,-.17,.746),(.22,.29,.010),p.c('#4f9fe0'),-.15); p.box((.12,-.17,.754),(.19,.25,.004),W,-.15,fine=True); [p.box((.12,-.10-k*.04,.758),(.13,.008,.003),p.c('#97a3b8',line=False),-.15,fine=True) for k in range(4)]
p.tube([(.50,-.05,.75),(.44,-.16,.755),(.56,-.24,.755),(.64,-.14,.755),(.60,-.04,.76)],.010,K,6); p.pot([(.028,.745),(.028,.762)],10,p.c(STL),.50,-.04); [p.rod((.60,-.04,.76),(.66+s*.03,.05,.77),.007,p.c(STL2),5) for s in (-1,1)]      # a stethoscope
p.pot([(.036,.74),(.040,.83)],10,p.c('#f58fb5'),.62,.20); p.b(.40,.22,.80,.12,.18,.12,p.c(MT2)); [p.b(.40,.15+.03*k,.90,.10,.012,.10,p.c(c)) for k,c in enumerate(('#fff6e4','#ffc93c','#fff6e4','#f2606a','#fff6e4'))]; p.finish()
p=A('XrayBox',.0); K=p.c('#97a3b8'); L=p.c('#d8f1ff',True); F=p.c('#3d5a80',True); B=p.c('#cfe8fb',True); p.b(0,-.03,0,1.10,.06,.62,K); p.fr(0,0,1.0,.52,L,-.062,.006)      # films on a lit board
for x in (-.25,.25): p.fr(x,0,.42,.46,F,-.069,.004)
[p.fr(-.25,-.14+k*.055,.24-.03*abs(k-2),.018,B,-.074,.003) for k in range(6)]; p.fr(-.25,0,.030,.38,B,-.074,.003); p.fr(.25,-.10,.10,.18,B,-.074,.003); [p.fr(.25-.075+k*.05,.10-.012*abs(k-1.5),.026,.17,B,-.074,.003) for k in range(4)]; p.finish()
p=A('MedCabinet',.012); W=p.c('#fbfdfa'); G=p.c(MT2); GL=p.c('#dff3f4'); ST_=p.c(STL2); T=p.c('#ffffff',line=False)      # 1.8 wide, 1.9 high, .40 deep, back at 0
p.b(0,-.02,.95,1.8,.04,1.9,GL); p.b(0,-.20,.36,1.8,.40,.72,W); p.b(0,-.20,1.87,1.84,.42,.07,G); [p.b(x,-.19,1.28,.035,.36,1.14,W) for x in (-.88,0,.88)]; p.b(0,-.20,.735,1.82,.42,.03,G); [p.b(0,-.18,z,1.76,.32,.018,W) for z in (1.10,1.46)]
for i in range(4): p.fr(-.675+i*.45,.37,.42,.62,p.c(MT3),-.402,.014); p.rod((-.675+i*.45+(.15 if i%2==0 else -.15),-.43,.48),(-.675+i*.45+(.15 if i%2==0 else -.15),-.43,.58),.009,ST_,6)
p.disc(-.44,1.70,0,.0,0,0,W,3) if 0 else None; rnd=random.Random(6)
for z in (.75,1.11,1.47):
    x=-.82
    while x<.80:
        if abs(x)<.05: x=.06
        k=rnd.randrange(3); c=rnd.choice(['#a86a3a','#4f9fe0','#f58fb5','#54b98a','#ffc93c','#fff6e4'])
        if k==0: p.pot([(.036,z+.01),(.036,z+.11),(.020,z+.135),(.020,z+.15)],9,p.c(c),x,-.18); p.pot([(.0375,z+.035),(.0375,z+.085)],9,T,x,-.18,True); p.pot([(.024,z+.15),(.024,z+.17)],8,p.c('#fff6e4'),x,-.18,True); x+=.095
        elif k==1: h=rnd.uniform(.12,.22); p.b(x+.03,-.19,z+.01+h/2,.10,.10,h,p.c(c)); p.fr(x+.03,z+h*.6,.045,.014,p.c('#2f9a63' if c!='#54b98a' else '#ffffff',line=False),-.242,.004); p.fr(x+.03,z+h*.6,.014,.045,p.c('#2f9a63' if c!='#54b98a' else '#ffffff',line=False),-.243,.004); x+=.135
        else: [p.b(x+.05,-.18,z+.025+q*.034,.14,.12,.030,p.c('#fbfdfa' if q%2 else MT)) for q in range(3)]; x+=.175
p.finish()
p=A('IvStand',.0); S=p.c(STL2); [p.rod((0,0,.07),(.24*cos(a),.24*sin(a),.045),.014,S,6) for a in (2*pi*k/5 for k in range(5))]; [p.pot([(.026,0),(.026,.045)],8,p.c('#39415e'),.24*cos(a),.24*sin(a)) for a in (2*pi*k/5 for k in range(5))]; p.rod((0,0,.06),(0,0,1.86),.014,S,7); p.tube([(-.16,0,1.80),(-.14,0,1.88),(0,0,1.86),(.14,0,1.88),(.16,0,1.80)],.010,S,6)
p.loft([[(.14+a*w,y,z) for a,y in ((-1,-.018),(1,-.018),(1,.018),(-1,.018))] for z,w in ((1.44,.03),(1.50,.065),(1.74,.065),(1.78,.03))],p.c('#d8f1ff')); p.fr(.14,1.62,.08,.10,p.c('#4f9fe0',line=False),-.020,.004); p.tube([(.14,0,1.44),(.13,-.02,1.25),(.05,-.03,1.05),(.03,-.02,.95)],.006,p.c('#eaf6fb'),5); p.b(0,-.03,1.02,.12,.09,.15,p.c(MT)); p.fr(0,1.05,.08,.05,p.c('#9fffc8',True),-.078,.004); p.finish()
p=A('HeightScale',.010); W=p.c('#fbfdfa'); G=p.c(MT2); K=p.c('#39415e'); p.b(0,-.06,.05,.42,.48,.10,W); p.b(0,-.08,.106,.34,.36,.012,K); p.b(0,.12,1.05,.12,.05,1.94,W); [p.fr(-.02,.30+k*.085,.06 if k%5 else .09,.010,K if k%5 else p.c('#f2606a',line=False),.093,.004) for k in range(20)]; p.b(0,-.02,1.66,.10,.30,.03,G); p.disc(0,1.08,0,.0,0,0,W,3) if 0 else None; p.b(0,.05,1.05,.22,.10,.16,W); p.fr(0,1.06,.16,.08,p.c('#9fffc8',True),-.002,.006); p.finish()
p=A('ClinicSink',.012); W=p.c('#fbfdfa'); G=p.c(MT2); S=p.c(STL2); p.b(0,.0,.40,.70,.46,.76,p.c(MT3)); [p.fr(s*.17,.42,.31,.62,W,-.232,.014) for s in (-1,1)]; p.b(0,0,.02,.64,.40,.04,p.c('#39415e')); p.loft([rrect(.37,.25,.03,.78),rrect(.37,.25,.03,.86),rrect(.27,.16,.08,.86),rrect(.22,.12,.08,.80)],W); p.tube([(0,.19,.86),(0,.19,1.06),(0,.10,1.12),(0,.02,1.06)],.016,S,7); [p.pot([(.024,.86),(.020,.90),(.03,.91)],8,S,s*.10,.18) for s in (-1,1)]; p.pot([(.030,.86),(.034,.97),(.012,.99),(.012,1.02)],9,p.c('#f58fb5'),.28,.16); p.b(-.27,.17,.92,.12,.09,.12,p.c('#fff6e4')); p.finish()

# ================================================================ the police box
NV,NV2,SG='#3f5c8a','#2c4268','#a9b8cc'
p=A('KobanDesk',.014); S=p.c(SG); S2=p.c('#8b9cb5'); N=p.c(NV); T=p.c('#d9b98c'); K=p.c('#39415e'); W=p.c('#fffdf6'); R=p.c('#e8493c'); Y=p.c('#ffc93c')      # 2.6 by .8, top .85; the visitors at -y, the officer at +y
p.b(0,-.30,.44,2.52,.10,.74,S); p.b(0,-.30,.05,2.44,.12,.10,K); p.b(0,0,.825,2.64,.86,.05,T); [p.b(s*1.02,.06,.42,.44,.62,.74,S) for s in (-1,1)]
for z in (.62,.24): p.fr(0,z,2.52,.05,N,-.352,.014)
p.disc(0,.43,0,.16,-.372,-.35,N,22); st=[((.125 if k%2==0 else .055)*cos(pi/2+pi*k/5),(.125 if k%2==0 else .055)*sin(pi/2+pi*k/5)) for k in range(10)]; plate(p,[(a,.43+b) for a,b in st],-.378,.012,Y,True)
for x in (-1.02,1.02):
    for k in range(3): p.fr(x,.64-k*.22,.38,.19,S2,.366,.014); p.b(x,.39,.64-k*.22,.12,.02,.02,K,True)
p.box((-.45,.02,.857),(.50,.34,.012),N,.0); p.box((-.57,.02,.868),(.23,.30,.010),W,.0); p.box((-.33,.02,.868),(.23,.30,.010),W,.0); [p.box((x,.10-k*.045,.8745),(.17 if k<4 else .10,.007,.003),p.c('#8d97ad',line=False),fine=True) for x in (-.57,-.33) for k in range(5)]; p.rod((-.24,-.10,.880),(-.16,.05,.880),.007,p.c('#e8493c'),6)
p.b(.52,.05,.885,.26,.22,.07,K); p.b(.45,-.0,.925,.06,.20,.012,K); p.tube([(.45,-.09,.955),(.45,-.03,.985),(.45,.10,.985),(.45,.16,.955)],.020,K,7); [p.b(.55+.045*(k%3),.10-.045*(k//3),.923,.03,.03,.010,W,True) for k in range(12)]; p.b(.60,-.04,.923,.10,.03,.008,p.c('#9fffc8',True),True)      # the telephone
p.b(-1.05,.10,.90,.20,.12,.10,NV and p.c(NV2)); p.rod((-1.12,.10,.95),(-1.12,.10,1.16),.007,K,5); p.fr(-1.03,.91,.10,.05,p.c('#9fffc8',True),.038,.004); p.pot([(.036,.85),(.040,.94)],10,W,-.02,.20); p.pot([(.035,.925),(.035,.928)],10,p.c('#8fae5a',line=False),-.02,.20,True); p.b(.12,-.26,.895,.34,.05,.09,N); p.fr(.12,.895,.26,.035,W,-.288,.004); p.b(.12,.20,.867,.10,.07,.034,R); p.finish()
p=A('LostFound',.010); O=p.c('#d9b98c'); O2=p.c('#b98f5e'); W=p.c('#fff6e4'); K=p.c('#39415e'); R=p.c('#e8493c')      # what people lost: 1.0 wide, 1.45 high, back at 0
p.b(0,-.01,.72,.96,.02,1.40,O2); [p.b(s*.49,-.18,.72,.03,.36,1.44,O) for s in (-1,1)]; [p.b(0,-.18,z,.98,.36,.03,O) for z in (.08,.56,.98,1.43)]; p.fr(0,1.36,.92,.11,R,-.34,.02); p.fr(0,1.36,.50,.045,W,-.352,.006)
soft(p,-.26,-.18,.72,.30,.15,.26,p.c('#f58fb5'),.05); p.tube([(-.34,-.18,.84),(-.32,-.18,.93),(-.20,-.18,.93),(-.18,-.18,.84)],.010,p.c('#c45f88'),6); p.pot([(.10,.575),(.12,.63),(.13,.70),(.09,.76),(.004,.78)],12,p.c('#4f9fe0'),.08,-.18); p.pot([(.17,.60),(.17,.615)],12,p.c('#3f7fc0'),.08,-.20,True); p.b(.33,-.17,.64,.16,.16,.13,p.c('#ffc93c'))
egg(p,(-.28,-.18,1.07),(.075,.065,.075),p.c('#f2d6a2'),10,7); egg(p,(-.28,-.20,1.185),(.062,.055,.056),p.c('#f2d6a2'),10,7); [egg(p,(-.28+s*.05,-.20,1.235),(.022,.015,.022),p.c('#f2d6a2'),7,5) for s in (-1,1)]; [egg(p,(-.28+s*.022,-.254,1.195),(.007,.005,.008),p.c(INK,line=False),6,4) for s in (-1,1)]
p.b(-.05,-.18,1.03,.10,.18,.06,p.c('#54b98a')); p.b(-.05,-.18,1.085,.09,.16,.04,p.c('#f2606a')); [p.disc(.18+s*.055,1.06,.026,.036,-.24,-.23,K,12) for s in (-1,1)]; p.b(.18,-.235,1.06,.04,.006,.008,K,True); p.pot([(.03,1.0),(.035,1.13),(.02,1.15),(.02,1.18)],9,p.c('#3aa9a0'),.36,-.18)
for i,(x,c) in enumerate(((-.34,'#8a6fd6'),(-.22,'#39415e'),(-.10,'#f2606a'))): p.pot([(.010,.10),(.032,.38),(.010,.46)],7,p.c(c),x,-.20+.03*i); p.tube([(x,-.20+.03*i,.45),(x,-.20+.03*i,.50),(x+.03,-.20+.03*i,.525),(x+.05,-.20+.03*i,.50)],.008,O2,5)
soft(p,.22,-.18,.22,.40,.24,.24,p.c('#7f8fb0'),.07); p.finish()
p=A('TrafficCones',.0); O=p.c(ORG); W=p.c('#fff6e4'); K=p.c('#39415e'); 
for x,y,n in ((-.20,0,3),(.20,.04,1)):
    p.loft([rrect(.17,.17,.03,z,x,y,2) for z in (.0,.035)],K)
    for k in range(n): z=.035+k*.10; f=lambda h:.13-.105*h/.50; p.pot([(f(0),z),(f(.50),z+.50),(.016,z+.51)],14,O,x,y); p.pot([(f(.24)+.003,z+.24),(f(.36)+.003,z+.36)],14,W,x,y,True)
p.rod((.40,.10,.03),(.34,.16,.62),.022,p.c('#ff6a5a',True),8); p.rod((.40,.10,.0),(.392,.108,.12),.026,K,8); p.finish()
p=A('TeaCorner',.012); O=p.c('#d9b98c'); O2=p.c('#b98f5e'); W=p.c('#fffdf6'); K=p.c('#39415e'); p.b(0,0,.40,.72,.42,.76,O); [p.fr(s*.17,.40,.32,.62,O2,-.212,.012) for s in (-1,1)]; p.b(0,0,.79,.78,.48,.03,O2); p.b(0,0,.02,.66,.36,.04,K)      # hot water and cups for the long night
p.pot([(.10,.805),(.115,.83),(.115,1.05),(.09,1.10),(.03,1.12)],14,p.c('#e8493c'),-.18,.02); p.b(-.18,-.12,1.03,.05,.07,.03,K); p.pot([(.117,.86),(.117,.90)],14,W,-.18,.02,True); [p.pot([(.030,.805),(.036,.875)],10,p.c(c),x,y) for x,y,c in ((.06,-.08,'#fff6e4'),(.16,-.06,'#7fb4d8'),(.11,.06,'#fff6e4'))]; p.pot([(.05,.805),(.055,.92),(.057,.94)],12,p.c('#54b98a'),.27,.06); pot(p,.28,-.10,.805,.040,'#ffc93c',.07,52); p.finish()
