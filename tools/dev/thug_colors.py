"""The five men in dark clothes (npc/thug_*.glb), by colour alone. Reads and writes the player's models only, never the repository: set D and OUT."""
import json,struct,io,sys,numpy as np,cv2
D='/mnt/user-data/uploads/modelos_vroid/npc/';OUT='/home/claude/thugs/out/'
CT={5121:np.uint8,5123:np.uint16,5125:np.uint32,5126:np.float32};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def rd(n):
    b=open(D+n+'.glb','rb').read();m=struct.unpack_from('<I',b,12)[0];return json.loads(b[20:20+m]),b[28+m:]
def acc(J,B,i):
    A=J['accessors'][i];v=J['bufferViews'][A['bufferView']];o=v.get('byteOffset',0)+A.get('byteOffset',0);c=NC[A['type']]
    return np.frombuffer(B,CT[A['componentType']],A['count']*c,o).reshape(-1,c)
def col(h): h=h.lstrip('#');return np.array([int(h[i:i+2],16) for i in (0,2,4)],np.float32)
def tint(rgb,mask,target,keep=1.0,ref=None):
    L=rgb@np.array([.3,.59,.11],np.float32); r=np.median(L[mask>.5]) if ref is None else ref
    k=np.clip(1+(L/max(r,1)-1)*keep,.25,1.9)[...,None]; return rgb*(1-mask[...,None])+np.clip(col(target)*k,0,255)*mask[...,None]
for n in 'casual floral notie khaki suit'.split():
    J,B=rd(n);P=J['meshes'][0]['primitives'][0];a=P['attributes']
    im=J['textures'][J['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source'];bv=J['images'][im]['bufferView'];v=J['bufferViews'][bv]
    rgb=cv2.cvtColor(cv2.imdecode(np.frombuffer(B,np.uint8,v['byteLength'],v.get('byteOffset',0)),1),cv2.COLOR_BGR2RGB);H,W=rgb.shape[:2]
    uv=acc(J,B,a['TEXCOORD_0']);jt=acc(J,B,a['JOINTS_0']);wt=acc(J,B,a['WEIGHTS_0']);ix=acc(J,B,P['indices']).reshape(-1,3)
    names=[J['nodes'][q]['name'].split(':')[-1] for q in J['skins'][0]['joints']];dom=jt[np.arange(len(jt)),wt.argmax(1)]
    bone=np.full((H,W),255,np.uint8);px=(uv*[W,H]*16).astype(np.int32)
    for t in ix: cv2.fillConvexPoly(bone,px[t],int(dom[t[0]]),shift=4)
    bone=np.where(bone==255,cv2.erode(bone,np.ones((9,9),np.uint8)),bone)
    isb=lambda *w:np.isin(bone,[i for i,x in enumerate(names) if any(q in x for q in w)])
    head=isb('Head','headfront');hand=isb('Hand');foot=isb('Foot','Toe')
    hsv=cv2.cvtColor(rgb,cv2.COLOR_RGB2HSV).astype(np.float32);h,s,val=hsv[...,0]*2,hsv[...,1]/255,hsv[...,2]/255
    f=rgb.astype(np.float32);soft=lambda m,all=False:cv2.GaussianBlur((m if all else m&~head).astype(np.float32),(0,0),.9)
    skin=((h<27)|(h>345))&(s>.22)&(s<.74)&(val>.42)
    if n=='casual':
        sh=(h>200)&(h<260)&(s<.25)&(val>.35)&~foot&~skin; shorts=(s<.45)&(val<.5)&(h>40)&(h<130)&~foot
        f=tint(f,soft(sh),'#2a2a30');f=tint(f,soft(shorts),'#3a3436')
    if n=='floral':
        teal=(h>150)&(h<215)&(s>.35)&~foot; red=((s>.74)|(isb('Spine','Hips')&(s>.3)&((s>.62)|(val>.75))))&((h<62)|(h>335))&(val>.4)&~foot&~isb('Leg','Hand'); green=(h>=62)&(h<=150)&(s>.25)&~foot
        sh=cv2.morphologyEx((teal|green).astype(np.uint8),cv2.MORPH_CLOSE,np.ones((3,3)))>0
        f=tint(f,soft(sh&~red),'#1d2126',.7);f=tint(f,soft(red),'#6b1d22',.6);shorts=(h>=27)&(h<58)&(s<.45)&(val>.3)&~foot&~isb('Hand','Arm');f=tint(f,soft(shorts),'#35332f')
    if n=='notie':
        sh=(h>185)&(h<235)&(s>.12)&(val>.4)&~foot; f=tint(f,soft(sh,True),'#5a2028',1.4); tr=(val<.36)&~foot&~hand&~isb('Arm'); f=tint(f,soft(tr),'#26262b')
    if n=='khaki':
        st=(h>=28)&(h<60)&(s>.12)&(val>.25)&~hand; f=tint(f,soft(st),'#38363c',1.2); sh=(h>180)&(h<235)&(s>.1)&(val>.4)&~foot; f=tint(f,soft(sh,True),'#1a1a1e',1.2)
    if n=='suit':
        st=(h>205)&(h<260)&(s>.3)&(val<.55); f=tint(f,soft(st),'#202024',1.3); tie=(h>195)&(h<235)&(s>.4)&(val>=.55); wh=(s<.32)&(val>.6)&~foot&~skin
        f=tint(f,soft(wh),'#6a1c26',1.2); f=tint(f,soft(tie),'#141416')
    out8=np.clip(f,0,255).astype(np.uint8);cv2.imwrite(f'/home/claude/thugs/{n}_new.png',cv2.cvtColor(out8,cv2.COLOR_RGB2BGR))
    jpg=cv2.imencode('.jpg',cv2.cvtColor(out8,cv2.COLOR_RGB2BGR),[1,90])[1].tobytes()
    o=bytearray()
    for i,V in enumerate(J['bufferViews']):
        d=jpg if i==bv else B[V.get('byteOffset',0):V.get('byteOffset',0)+V['byteLength']]
        o+=b'\0'*(-len(o)%4);V['byteOffset']=len(o);V['byteLength']=len(d);o+=d
    J['images'][im]['mimeType']='image/jpeg';o+=b'\0'*(-len(o)%4);J['buffers'][0]['byteLength']=len(o)
    j=json.dumps(J,separators=(',',':')).encode();j+=b' '*(-len(j)%4)
    open(OUT+'thug_'+n+'.glb','wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(o))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(o),b'BIN\0')+o)
    print(n,len(o))
