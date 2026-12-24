"""Puts the fight animations into the player's models (never into the repository).
python3 fight_merge.py CLIPS_DIR OUT_DIR PREFIX MODEL.glb… [--from=MODEL.glb] [--keep]
CLIPS_DIR holds PREFIX_jab_l.glb …; each becomes the animation "Fight_Jab_L" of every MODEL (an older one of that name goes).
--keep: the other fight animations a MODEL has stay (only those of the same name go).
--from: the model the clips were made on, when it is another man of the same skeleton. Both have Meshy's "Walking": how each bone of the one
lies to the same bone of the other is read from it (right to 5 degrees at worst), and the hips go as high as his own."""
import sys, os, json, struct, glob
import numpy as np
NC={'SCALAR':1,'VEC3':3,'VEC4':4}
def load(p):
    d=open(p,'rb').read(); n=struct.unpack_from('<I',d,12)[0]; return json.loads(d[20:20+n]),d[28+n:]
def save(p,J,B):
    B+=b'\0'*(-len(B)%4); J['buffers'][0]['byteLength']=len(B); j=json.dumps(J,separators=(',',':')).encode(); j+=b' '*(-len(j)%4)
    open(p,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(B))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(B),b'BIN\0')+B)
def arr(J,B,i):
    A=J['accessors'][i]; v=J['bufferViews'][A['bufferView']]; assert A['componentType']==5126 and 'byteStride' not in v and 'sparse' not in A
    c=NC[A['type']]; return np.frombuffer(B,'<f4',A['count']*c,v.get('byteOffset',0)+A.get('byteOffset',0)).reshape(-1,c)
def mul(a,b):
    ax,ay,az,aw=np.moveaxis(np.broadcast_to(a,np.broadcast_shapes(a.shape,b.shape)),-1,0); bx,by,bz,bw=np.moveaxis(b,-1,0)
    return np.stack([aw*bx+ax*bw+ay*bz-az*by,aw*by-ax*bz+ay*bw+az*bx,aw*bz+ax*by-ay*bx+az*bw,aw*bw-ax*bx-ay*by-az*bz],-1).astype('<f4')
def hips_h(J): return next(np.linalg.norm(n['translation']) for n in J['nodes'] if n.get('name','').endswith('Hips'))
def turns(J,B,a): return {J['nodes'][c['target']['node']].get('name'):arr(J,B,a['samplers'][c['sampler']]['output']) for c in a['channels'] if c['target']['path']=='rotation'}
def whole(J,a):
    """every bone's turn seen from the hips' parent, and who its parent is"""
    up={J['nodes'][c].get('name'):n.get('name') for n in J['nodes'] for c in n.get('children',[])}; o={}
    def g(b):
        if b not in o: o[b]=mul(g(up[b]),a[b]) if up.get(b) in a else a[b]
        return o[b]
    for b in a: g(b)
    return o,up
def back(q): return q*np.array([-1,-1,-1,1],'<f4')
def fit(S,M):
    """the fixed turn from each bone of the clips' man to this man's, out of the walk they share"""
    w=[whole(J,turns(J,B,next(a for a in J['animations'] if a['name']=='Walking')))[0] for J,B in (S,M)]; o={}
    for b in w[0]:
        d=mul(back(w[0][b]),w[1][b]); o[b]=np.linalg.eigh(d.T@d)[1][:,-1].astype('<f4')[None]
    return o
def prune(J,B):
    """drops the data no accessor or picture uses any more"""
    used=set()
    for m in J['meshes']:
        for p in m['primitives']: used|=set(p['attributes'].values())|({p['indices']} if 'indices' in p else set())|{i for t in p.get('targets',[]) for i in t.values()}
    for s in J.get('skins',[]): used|={s['inverseBindMatrices']} if 'inverseBindMatrices' in s else set()
    for a in J.get('animations',[]):
        for s in a['samplers']: used|={s['input'],s['output']}
    am={o:i for i,o in enumerate(sorted(used))}; J['accessors']=[J['accessors'][o] for o in sorted(used)]
    for m in J['meshes']:
        for p in m['primitives']:
            p['attributes']={k:am[i] for k,i in p['attributes'].items()}
            if 'indices' in p: p['indices']=am[p['indices']]
            for t in p.get('targets',[]):
                for k in t: t[k]=am[t[k]]
    for s in J.get('skins',[]):
        if 'inverseBindMatrices' in s: s['inverseBindMatrices']=am[s['inverseBindMatrices']]
    for a in J.get('animations',[]):
        for s in a['samplers']: s['input']=am[s['input']]; s['output']=am[s['output']]
    vu=sorted({A['bufferView'] for A in J['accessors']}|{im['bufferView'] for im in J.get('images',[]) if 'bufferView' in im}); vm={o:i for i,o in enumerate(vu)}
    out=bytearray(); V=[]
    for o in vu:
        v=dict(J['bufferViews'][o]); out+=b'\0'*(-len(out)%4); s=v.get('byteOffset',0); v['byteOffset']=len(out); out+=B[s:s+v['byteLength']]; V.append(v)
    J['bufferViews']=V
    for A in J['accessors']: A['bufferView']=vm[A['bufferView']]
    for im in J.get('images',[]):
        if 'bufferView' in im: im['bufferView']=vm[im['bufferView']]
    return out
def name_of(p,prefix): return 'Fight_'+'_'.join(w.capitalize() for w in os.path.basename(p)[len(prefix)+1:-4].split('_')).replace('Getup','GetUp')
def add(J,out,cj,cb,name,off,high):
    idx={n.get('name'):i for i,n in enumerate(J['nodes'])}; A=cj['animations'][0]
    if off:
        w,up=whole(cj,turns(cj,cb,A)); w={b:mul(q,off[b]) for b,q in w.items()}
        his={b:(mul(back(w[up[b]]),q) if up.get(b) in w else q) for b,q in w.items()}
    new={'name':name,'samplers':[],'channels':[]}; times={}
    def put(x,typ,mm=False):
        nonlocal out
        out+=b'\0'*(-len(out)%4); d=x.astype('<f4').tobytes(); J['bufferViews'].append({'buffer':0,'byteOffset':len(out),'byteLength':len(d)}); out+=d
        a={'bufferView':len(J['bufferViews'])-1,'componentType':5126,'count':len(x),'type':typ}
        if mm: a['min']=[float(x.min())]; a['max']=[float(x.max())]
        J['accessors'].append(a); return len(J['accessors'])-1
    for ch in A['channels']:
        bone=cj['nodes'][ch['target']['node']].get('name'); path=ch['target']['path']; s=A['samplers'][ch['sampler']]
        if bone not in idx or path=='scale' or (path=='translation' and not bone.endswith('Hips')): continue
        v=arr(cj,cb,s['output'])
        if off and path=='rotation': v=his[bone]
        if path=='translation': v=v*high
        t=s['input']
        if t not in times: times[t]=put(arr(cj,cb,t),'SCALAR',True)
        new['samplers'].append({'input':times[t],'output':put(v,{'rotation':'VEC4','translation':'VEC3'}[path]),'interpolation':s.get('interpolation','LINEAR')})
        new['channels'].append({'sampler':len(new['samplers'])-1,'target':{'node':idx[bone],'path':path}})
    J['animations'].append(new); return out
if __name__=='__main__':
    src=None; a=[]; FROM=''
    for x in sys.argv[1:]:
        if x.startswith('--from='): FROM=x[7:]; src=load(FROM)
        elif x=='--keep': pass
        else: a.append(x)
    clips=sorted(glob.glob(os.path.join(a[0],a[2]+'_*.glb'))); assert clips,'no clips'
    for m in a[3:]:
        J,B=load(m); off=fit(src,(J,B)) if src and os.path.basename(m)!=os.path.basename(FROM) else None; high=hips_h(J)/hips_h(src[0]) if src else 1.0; gone={name_of(c,a[2]) for c in clips}; J['animations']=[x for x in J.get('animations',[]) if not (x.get('name','') in gone if '--keep' in sys.argv else x.get('name','').startswith('Fight_'))]; out=prune(J,B)
        for c in clips:
            cj,cb=load(c); out=add(J,out,cj,cb,name_of(c,a[2]),off,high)
        p=os.path.join(a[1],os.path.basename(m)); save(p,J,out); print(os.path.basename(m),len(clips),'clips',round(len(out)/1e6,2),'MB')
