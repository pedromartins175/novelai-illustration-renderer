"""Closes the heroine's hands in her "Fight_*" animations (the clips move no fingers). python3 fists.py IN.glb OUT.glb"""
import sys, os, math, struct, numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import fight_merge as F
def ax(v,deg): v=v/np.linalg.norm(v); s=math.sin(math.radians(deg)/2); return np.array([*(v*s),math.cos(math.radians(deg)/2)],'<f4')
def rot(q,v): u=q[:3]; return v+2*np.cross(u,np.cross(u,v)+q[3]*v)
BEND={1:78,2:98,3:62}; THUMB={1:(24,30),2:(0,38),3:(0,55)}   # (thumb: across the palm, and bent)
def close(J,out):
    N=J['nodes']; up={c:i for i,n in enumerate(N) for c in n.get('children',[])}; ix={n.get('name'):i for i,n in enumerate(N)}
    def g(i):
        q=np.array(N[i].get('rotation',[0,0,0,1]),'<f4'); t=np.array(N[i].get('translation',[0,0,0]),'<f4'); s=np.array(N[i].get('scale',[1,1,1]),'<f4')
        if i not in up: return q,t,s
        Q,T,S=g(up[i]); return F.mul(Q,q),T+rot(Q,S*t),S*s
    pose={}
    for side in ('Left','Right'):
        b=lambda f,k:ix['mixamorig:%sHand%s%d'%(side,f,k)]; P=lambda i:g(i)[1]
        across=P(b('Pinky',1))-P(b('Index',1)); fwd=P(b('Middle',2))-P(b('Middle',1)); palm=np.cross(fwd,across); palm/=np.linalg.norm(palm)
        if side=='Right': palm=-palm
        for f in ('Index','Middle','Ring','Pinky'):
            for k in (1,2,3):
                i=b(f,k); d=(P(b(f,2))-P(b(f,1))) if k<3 else (P(b(f,3))-P(b(f,2))); a=np.cross(d,palm); Q=g(up[i])[0]
                pose[i]=F.mul(F.mul(F.mul(F.back(Q),ax(a,BEND[k])),Q),np.array(N[i].get('rotation',[0,0,0,1]),'<f4'))
        td=P(b('Thumb',3))-P(b('Thumb',2))
        for k in (1,2,3):
            i=b('Thumb',k); Q=g(up[i])[0]; q=F.mul(ax(np.cross(td,palm),THUMB[k][0]) if THUMB[k][0] else np.array([0,0,0,1],'<f4'),ax(np.cross(td,across),THUMB[k][1]))
            pose[i]=F.mul(F.mul(F.mul(F.back(Q),q),Q),np.array(N[i].get('rotation',[0,0,0,1]),'<f4'))
    for A in J['animations']:
        if not A['name'].startswith('Fight_') or A['name']=='Fight_Talk': continue
        A['channels']=[c for c in A['channels'] if c['target']['node'] not in pose]
        end=max(J['accessors'][s['input']]['max'][0] for s in A['samplers'])
        def put(x,typ):
            out.extend(b'\0'*(-len(out)%4)); d=np.asarray(x,'<f4').tobytes(); J['bufferViews'].append({'buffer':0,'byteOffset':len(out),'byteLength':len(d)}); out.extend(d)
            a={'bufferView':len(J['bufferViews'])-1,'componentType':5126,'count':2,'type':typ}
            if typ=='SCALAR': a['min']=[0.0]; a['max']=[float(end)]
            J['accessors'].append(a); return len(J['accessors'])-1
        t=put([0.0,end],'SCALAR')
        for i,q in pose.items():
            A['samplers'].append({'input':t,'output':put([q,q],'VEC4'),'interpolation':'LINEAR'}); A['channels'].append({'sampler':len(A['samplers'])-1,'target':{'node':i,'path':'rotation'}})
if __name__=='__main__':
    J,B=F.load(sys.argv[1]); out=bytearray(B[:J['buffers'][0]['byteLength']]); close(J,out); F.save(sys.argv[2],J,out); print(round(len(out)/1e6,2),'MB')
