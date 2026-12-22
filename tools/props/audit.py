"""What overlaps, stands before a machine or narrows the pavement. First: godot --headless --path godot -s ABSOLUTE/tools/props/audit.gd -- --native ; then: python3 audit.py"""
import json,itertools,sys
d=json.load(open('/tmp/audit.json')); P=[(n,{int(k):v for k,v in b.items()}) for n,b in d['props'] if b]
c=lambda p:(round(sum(v[0]+v[2] for v in p[1].values())/2/len(p[1]),1),round(sum(v[1]+v[3] for v in p[1].values())/2/len(p[1]),1))
def ov(a,b,e):
    m=0;h=None
    for k in a[1].keys()&b[1].keys():
        x,y=a[1][k],b[1][k]; q=min(min(x[2],y[2])-max(x[0],y[0]),min(x[3],y[3])-max(x[1],y[1]))
        if q>m: m=q;h=k*.35
    return (round(m,2),round(h,1)) if m>e else None
own=[p for p in P if p[0] not in('town','kit')]; oth=[p for p in P if p[0] in('town','kit')]
fam=[{'awning_mid','awning_end'},{'park_post','park_fence'},{'swing_set','swing_seat'},{'crate_beer'},{'tree_pine'}]
print(len(own),'props',len(oth),'parts')
for a,b in itertools.combinations(own,2):
    if any({a[0],b[0]}<=f for f in fam): continue
    r=ov(a,b,.04); r and print('X',a[0],c(a),b[0],c(b),r)
print('-- parts')
for a in own:
    if a[0].startswith(('awning','park_','lantern')) : continue
    for b in oth:
        if max(b[1])*.35<.1: continue
        r=ov(a,b,.06)
        if r and r[1]>.0 or (r and max(b[1])>0): print('H',a[0],c(a),b[0],c(b),r)
print('-- machines')
for v in own:
    if not v[0].startswith('vending'): continue
    x,z=c(v); q=v[1][2]; f=(q[2],q[2]+1.2) if x<72 else (q[0]-1.2,q[0])
    for b in P:
        if b is v: continue
        for k,w in b[1].items():
            if 0<k<5 and min(w[2],f[1])-max(w[0],f[0])>.03 and min(w[3],q[3])-max(w[1],q[1])>.03: print('F',v[0],(x,z),b[0],c(b)); break
print('-- way')
for s,(x0,x1) in (('w',(69.62,72.0)),('e',(78.0,80.38))):
    last=None
    for i in range(180,1100):
        z=i/10; iv=[]
        for b in P:
            for k,w in b[1].items():
                if (k>0 or max(b[1])>0) and k<5 and w[1]<z<w[3] and w[2]>x0 and w[0]<x1: iv.append((w[0],w[2],b[0]))
        iv.sort(); cur=x0; best=0
        for a,b,_ in iv: best=max(best,a-cur); cur=max(cur,b)
        best=max(best,x1-cur)
        key=(round(best,1),tuple(sorted({i[2] for i in iv})))
        if best<1.0 and key!=last: print(s,z,round(best,2),key[1])
        last=key
print('-- spots')
for q in d['spots']:
    for b in own:
        for k,w in b[1].items():
            if k<4 and w[0]-.1<q[1]<w[2]+.1 and w[1]-.1<q[2]<w[3]+.1: print('S',q[0],b[0],c(b)); break
print('-- small house parts')
sm=[p for p in P if p[0]=='town' and min(p[1])*.35<1.2 and max(p[1])*.35<1.7]
sm=[p for p in sm if all(v[2]-v[0]<1.3 and v[3]-v[1]<1.3 for v in p[1].values()) and max(v[2]-v[0]+v[3]-v[1] for v in p[1].values())>.5]
for p in sm: print(c(p),[round(x,2) for x in p[1][min(p[1])]],[round(k*.35,1) for k in (min(p[1]),max(p[1])+1)])
