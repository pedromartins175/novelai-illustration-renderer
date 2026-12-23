"""One small .glb out of a Meshy character's two files (NAME_idle.glb, NAME_walk.glb): both animations, pictures at 1024.
python3 npc_merge.py DIR OUT_DIR NAME…  – the results go into the "npc" folder of the player's models, never into the repository."""
import sys, io, json, struct
class glb:
    @staticmethod
    def load(p):
        d=open(p,'rb').read(); n=struct.unpack_from('<I',d,12)[0]; J=json.loads(d[20:20+n]); m=struct.unpack_from('<I',d,20+n)[0]
        return J,d[28+n:28+n+m]
    @staticmethod
    def save(p,J,B):
        j=json.dumps(J,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); B=bytes(B); B+=b'\0'*(-len(B)%4)
        open(p,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(B))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(B),b'BIN\0')+B)
from PIL import Image
D,OUT=sys.argv[1]+'/',sys.argv[2]+'/'
for n in sys.argv[3:]:
    J,B=glb.load(D+n+'_idle.glb'); j,b=glb.load(D+n+'_walk.glb')
    assert [x.get('name') for x in J['nodes']]==[x.get('name') for x in j['nodes']], n
    # every buffer view anew: pictures smaller (1024, JPEG), the rest as it is
    img_bv={im['bufferView']:k for k,im in enumerate(J['images'])}
    out=bytearray(); 
    for i,bv in enumerate(J['bufferViews']):
        data=B[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']]
        if i in img_bv:
            im=Image.open(io.BytesIO(data)).convert('RGB'); im.thumbnail((1024,1024),Image.LANCZOS)
            buf=io.BytesIO(); im.save(buf,'JPEG',quality=88); data=buf.getvalue(); J['images'][img_bv[i]]['mimeType']='image/jpeg'
        while len(out)%4: out.append(0)
        bv['byteOffset']=len(out); bv['byteLength']=len(data); out.extend(data)
    a=j['animations'][0]; amap={}
    def acc(i):
        if i in amap: return amap[i]
        A=dict(j['accessors'][i]); bv=dict(j['bufferViews'][A['bufferView']])
        assert 'byteStride' not in bv and 'sparse' not in A
        o=bv.get('byteOffset',0)+A.get('byteOffset',0)
        comp={5126:4}[A['componentType']]; cnt={'SCALAR':1,'VEC3':3,'VEC4':4}[A['type']]
        data=b[o:o+A['count']*comp*cnt]
        while len(out)%4: out.append(0)
        J['bufferViews'].append({'buffer':0,'byteOffset':len(out),'byteLength':len(data)}); out.extend(data)
        A['bufferView']=len(J['bufferViews'])-1; A.pop('byteOffset',None)
        J['accessors'].append(A); amap[i]=len(J['accessors'])-1; return amap[i]
    na={'name':'Walking','samplers':[],'channels':a['channels']}
    for s in a['samplers']:
        s=dict(s); s['input']=acc(s['input']); s['output']=acc(s['output']); na['samplers'].append(s)
    J['animations'].append(na)
    J['buffers'][0]['byteLength']=len(out)+((4-len(out)%4)%4)
    glb.save(OUT+'%s.glb'%n,J,out)
    print(n,[x['name'] for x in J['animations']],round(len(out)/1e6,2),'MB')
