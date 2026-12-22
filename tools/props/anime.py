"""Flat-coloured (anime) props: kit.py's shapes, but the colour sits in the vertices (sRGB as written; alpha 0 = glows),
light bevels, a slightly cooler and darker foot, and a second smooth mesh "Outline" the game's shader blows up."""
import bpy, bmesh, math, os, random
from mathutils import Vector as V
from kit import Prop
def hexc(h): h=h.lstrip('#'); return tuple(int(h[i:i+2],16)/255 for i in (0,2,4))
def lerp(a,b,t): return tuple(x+(y-x)*t for x,y in zip(a,b))
class Anime(Prop):
    def __init__(s,name,out,bevel=.012): super().__init__(name,out); s.bevel=bevel; s.leaves=[]; s.grad=.16
    def colour(s,h,glow=False,line=True,edge=.35,tint=False):
        """tint: the game multiplies it by the colour it gives this copy (alpha .75; .25 when it also glows)"""
        s.mats.append((hexc(h),(.25 if tint else 0.) if glow else (.75 if tint else 1.),line,edge)); return len(s.mats)-1
    def leaf(s,p,n,size,col,spin,shade_n):
        """one leaf: a folded diamond lying on the surface, lit as if it were the round crown behind it"""
        n=V(n).normalized(); t=n.orthogonal().normalized(); t=(t*math.cos(spin)+n.cross(t)*math.sin(spin)); b=n.cross(t); p=V(p)
        s.leaves.append(([p-t*size, p+b*size*.52+n*size*.05, p+t*size+n*size*.32, p-b*size*.52+n*size*.05],V(shade_n).normalized(),col))
    def finish(s):
        parts=[]
        for b,bev in ((s.main,True),(s.fine,False)):
            if not b.faces: continue
            src=b.copy(); new=set()
            if bev and s.bevel:
                es=[e for e in b.edges if len(e.link_faces)==2 and e.calc_face_angle()>math.radians(40)]
                r=bmesh.ops.bevel(b,geom=es,offset=s.bevel,segments=1,affect='EDGES',profile=.5,clamp_overlap=True,material=-1)
                new=set(r['faces'])
            parts.append((b,new,src))
        zs=[v.co.z for b,_,_ in parts for v in b.verts]+[p.z for l in s.leaves for p in l[0]]; z0,z1=min(zs),max(zs)
        co,fa,cols,nor=[],[],[],[]
        for b,new,_ in parts:
            b.normal_update()
            for f in b.faces:
                c,al,_l,edge=s.mats[f.material_index]; glow=al<.5; k=c
                if f in new and not glow: k=lerp(c,(1,1,1),edge)
                tri=[[f.verts[0],f.verts[i],f.verts[i+1]] for i in range(1,len(f.verts)-1)] if len(f.verts)<=4 else None
                if tri is None:
                    import mathutils; idx=mathutils.geometry.tessellate_polygon([[v.co for v in f.verts]]); tri=[[f.verts[i] for i in t] for t in idx]
                    if (tri[0][1].co-tri[0][0].co).cross(tri[0][2].co-tri[0][0].co).dot(f.normal)<0: tri=[t[::-1] for t in tri]
                for t in tri:
                    i=len(co); fa.append((i,i+1,i+2))
                    for v in t:
                        co.append(v.co.copy()); h=(v.co.z-z0)/(z1-z0+1e-6)
                        d=lerp(k,(k[0]*.62,k[1]*.62,k[2]*.80),s.grad*2*max(0,1-h*1.6)) if not glow else k
                        cols.append((*d,al))
                        # smooth over faces that meet at a shallow angle
                        n=sum((g.normal*g.calc_area() for g in v.link_faces if g.normal.dot(f.normal)>.75),V((0,0,0))); nor.append(n.normalized() if n.length>1e-9 else f.normal)
        for q,n,c in s.leaves:
            i=len(co); fa+=[(i,i+1,i+2),(i,i+2,i+3)]; co+=q; nor+=[n]*4; cols+=[(*c,1.)]*4
        me=bpy.data.meshes.new(s.name); me.from_pydata([tuple(c) for c in co],[],fa); me.update()
        ca=me.color_attributes.new('Col','FLOAT_COLOR','POINT'); ca.data.foreach_set('color',[x for c in cols for x in c]); me.color_attributes.active_color=ca
        me.normals_split_custom_set_from_vertices([tuple(n) for n in nor])
        o=bpy.data.objects.new(s.name,me); s.scene.collection.objects.link(o)
        m,nt,bs=s._principled('Anime'); me.materials.append(m)
        # the line round it
        ob=bmesh.new()
        for _,_,src in parts:
            keep=[f for f in src.faces if s.mats[f.material_index][2]]; mp={}
            for f in keep:
                vs=[]
                for v in f.verts:
                    if v not in mp: mp[v]=ob.verts.new(v.co)
                    vs.append(mp[v])
                try: ob.faces.new(vs)
                except ValueError: pass
        objs=[o]
        if ob.faces:
            ob.normal_update(); bmesh.ops.triangulate(ob,faces=ob.faces[:]); l=s._obj('Outline',ob); l.data.polygons.foreach_set('use_smooth',[True]*len(l.data.polygons)); m2,_,_=s._principled('Outline'); l.data.materials.append(m2); objs.append(l)
        bpy.ops.object.select_all(action='DESELECT')
        f=os.path.join(s.out,s._file()+'.glb')
        bpy.ops.wm.save_as_mainfile(filepath=f[:-4]+'.blend')
        bpy.ops.export_scene.gltf(filepath=f,export_format='GLB',export_yup=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_tangents=False,export_texcoords=False)
        print('OK',s._file(),'tris',[len(x.data.loop_triangles) or len(x.data.polygons) for x in objs],'size',[round(max(c[i] for c in co)-min(c[i] for c in co),3) for i in range(3)],os.path.getsize(f)//1024,'KB'); return f
