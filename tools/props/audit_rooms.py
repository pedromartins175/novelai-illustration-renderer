"""The same for the rooms: what goes through what, who stands in the furniture, what cannot be reached from the door. After audit_rooms.gd"""
import json,itertools,re,sys
D=json.load(open('/tmp/rooms.json')); only=sys.argv[1:]
for rid,d in D.items():
    if only and rid not in only: continue
    P=[(p[0],{int(k):v for k,v in p[1].items()},p[2] if len(p)>2 else None) for p in d['props'] if p[1]]; W,H,L=d['size']; print('=====',rid,W,L)
    c=lambda p:(round(sum(v[0]+v[2] for v in p[1].values())/2/len(p[1]),2),round(sum(v[1]+v[3] for v in p[1].values())/2/len(p[1]),2),round(min(p[1])*.35,1))
    def ov(a,b,e):
        m=0;h=None
        for k in a[1].keys()&b[1].keys():
            x,y=a[1][k],b[1][k]; q=min(min(x[2],y[2])-max(x[0],y[0]),min(x[3],y[3])-max(x[1],y[1]))
            if q>m: m=q;h=k*.35
        return (round(m,2),round(h,1)) if m>e else None
    own=[p for p in P if p[2] is None and p[0]!='town']; kit=[p for p in P if p[2] and p[2][4]>.05 and p[2][3]<8]
    for a,b in itertools.combinations(own,2):
        r=ov(a,b,.05)
        if r and not (a[0]==b[0] and a[0] in('zabuton',)): print(' X',a[0],c(a),b[0],c(b),r)
    for a in own:
        for b in kit:
            r=ov(a,b,.08)
            if r:
                k=b[2]; top=k[1]+k[4]/2; lo=min(min(a[1])*.35,99)
                if top<=lo+.36 and top>=lo-.02: continue # (it stands on it)
                print('  k',a[0],c(a),'box',[round(q,2) for q in k],r)
        o=max(max(-v[0],-v[1],v[2]-W,v[3]-L) for v in a[1].values())
        if o>.04: print('  WALL',a[0],c(a),round(o,2))
    rec=[tuple(map(float,q)) for q in re.findall(r'P: \(([-\d.]+), ([-\d.]+)\), S: \(([-\d.]+), ([-\d.]+)\)',d['zone'])]; sp=list(map(float,re.search(r'"spawn": \(([-\d.]+), [-\d.]+, ([-\d.]+)\)',d['zone']).groups()))
    ox,oz=rec[0][0]-.4,rec[0][1]-.4; rec=[(x-ox,z-oz,x-ox+w,z-oz+h) for x,z,w,h in rec]; s=.1; R=.27
    sol=[q for q in d['solids'] if q[4]<1.5 and q[5]>.3]
    free=lambda x,z: any(a<=x<=c_ and b<=z<=e for a,b,c_,e in rec) and not any((max(q[0]-x,0,x-q[2])**2+max(q[1]-z,0,z-q[3])**2)**.5<R for q in sol)
    st=[(round((sp[0]-ox)/s),round((sp[1]-oz)/s))]; seen=set(st)
    if not free(st[0][0]*s,st[0][1]*s): print(' !! the way in is blocked',st)
    while st:
        i,j=st.pop()
        for u,v in ((i+1,j),(i-1,j),(i,j+1),(i,j-1)):
            if (u,v) not in seen and free(u*s,v*s): seen.add((u,v)); st.append((u,v))
    near=lambda x,z:min(((u*s-x)**2+(v*s-z)**2)**.5 for u,v in seen)
    for n,(x,z),r in d['spots']:
        if near(x,z)>r*.8: print(' !! spot',n,'reach',round(near(x,z),2),'of',r)
    for w,(x,z),h in d['seats']:
        if near(x,z)>.85: print(' !! seat',w,round(x,2),round(z,2),'reach',round(near(x,z),2))
    allk=[q for q in kit]+own
    for t in d['people']:
        n=re.search(r'"n": "([^"]*)"',t)[1]; x=float(re.search(r'"x": ([-\d.]+)',t)[1])-ox; z=float(re.search(r'"z": ([-\d.]+)',t)[1])-oz
        for b in allk:
            for k,v in b[1].items():
                if 0<k<5 and v[0]-.16<x<v[2]+.16 and v[1]-.16<z<v[3]+.16: print(' P',n,(round(x,2),round(z,2)),b[0],c(b),b[2] and [round(q,2) for q in b[2]]); break
    # furniture you can walk through: tall enough to be in the way, where one can walk, and nothing solid there
    for b in own:
        v=b[1].get(1) or b[1].get(2)
        if v and max(b[1])>=2 and min(b[1])<=1:
            x,z=(v[0]+v[2])/2,(v[1]+v[3])/2
            if (round(x/s),round(z/s)) in seen and min(v[2]-v[0],v[3]-v[1])>.3: print('  soft',b[0],c(b),[round(v[2]-v[0],1),round(v[3]-v[1],1)])
