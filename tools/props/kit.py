"""Kit for building game props in Blender (bpy) without its interface.

Units: metres, Z up, origin at the base centre. The GLB export converts to Y up.
Typical use:
    from kit import Prop
    p = Prop('Crate', out_dir, res=1024)
    wood = p.material('wood', 'wood')
    p.box((0,0,.5), (1,1,1), wood)
    p.collide_box((0,0,.5), (1,1,1))
    p.finish()
"""
import bpy, bmesh, math, os, addon_utils
import numpy as np
from mathutils import Vector as V

# base, variation, worn-edge colours (linear RGB); roughness, worn roughness; metallic, worn metallic;
# wear amount; noise scale; bump strength
PRESETS = {
    'painted_metal': dict(base=(.018,.050,.056), var=(.030,.078,.080), edge=(.30,.24,.17), rough=.50, rough_e=.34, metal=.25, metal_e=.9, wear=.75, scale=5,  bump=.25),
    'bare_metal':    dict(base=(.30,.31,.33),    var=(.20,.21,.22),    edge=(.62,.63,.65), rough=.45, rough_e=.28, metal=.9,  metal_e=1,  wear=.7,  scale=8,  bump=.2),
    'brass':         dict(base=(.42,.235,.075),  var=(.27,.165,.070),  edge=(.80,.52,.21), rough=.42, rough_e=.25, metal=.9,  metal_e=1,  wear=.8,  scale=14, bump=.2),
    'stone':         dict(base=(.23,.225,.215),  var=(.34,.33,.31),    edge=(.47,.46,.43), rough=.88, rough_e=.80, metal=0,   metal_e=0,  wear=.7,  scale=6,  bump=.9),
    'wood':          dict(base=(.17,.085,.038),  var=(.27,.145,.065),  edge=(.44,.28,.15), rough=.75, rough_e=.65, metal=0,   metal_e=0,  wear=.6,  scale=3,  bump=.7, stretch=(1,1,.12)),
    'plaster':       dict(base=(.60,.56,.48),    var=(.50,.46,.39),    edge=(.72,.69,.62), rough=.90, rough_e=.85, metal=0,   metal_e=0,  wear=.4,  scale=3,  bump=.4),
    'roof_tile':     dict(base=(.055,.070,.095), var=(.085,.105,.135), edge=(.20,.23,.27), rough=.60, rough_e=.50, metal=0,   metal_e=0,  wear=.6,  scale=5,  bump=.4),
}

def bezier(a, b, c, d, n):
    """Points on a cubic curve; works in 2D or 3D."""
    a, b, c, d = map(V, (a, b, c, d))
    return [tuple(a*(1-t)**3 + b*3*t*(1-t)**2 + c*3*t*t*(1-t) + d*t**3) for t in (i/n for i in range(n+1))]

def curl(path, r0, r1, turns, sign, n):
    """Continue a 2D path into a scroll whose radius goes r0 -> r1. sign +1 = counter-clockwise."""
    p = V(path[-1]); d = p - V(path[-2]); h = math.atan2(d.y, d.x); out = []
    da = 2*math.pi*turns/n
    for i in range(n):
        r = r0 + (r1-r0)*i/max(1, n-1)
        h += sign*da/2; p = p + V((math.cos(h), math.sin(h)))*r*da; h += sign*da/2
        out.append(tuple(p))
    return list(path) + out

def start_on(point, heading_deg, step=.015):
    """First two points of a scroll that begins exactly on `point` (so the part is not left floating)."""
    a = math.radians(heading_deg)
    return [tuple(point), (point[0]+step*math.cos(a), point[1]+step*math.sin(a))]

class Prop:
    def __init__(self, name, out_dir, res=1024, bevel=.0035, edge_width=.012, smooth_angle=38):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        addon_utils.enable('cycles')
        self.name, self.out, self.res = name, os.path.abspath(out_dir), res
        self.bevel, self.edge_width, self.smooth_angle = bevel, edge_width, smooth_angle
        os.makedirs(self.out, exist_ok=True)
        self.scene = bpy.context.scene
        self.scene.render.engine = 'CYCLES'; self.scene.cycles.device = 'CPU'
        self.main = bmesh.new()      # chunky parts: real bevel geometry
        self.fine = bmesh.new()      # thin parts: rounded edges only in the normal map
        self.mats, self.extra = [], []

    def material(self, name, preset, **override):
        """Register a baked material; returns the index to pass to the shape functions."""
        self.mats.append((name, {'stretch': (1,1,1), **PRESETS[preset], **override}))
        return len(self.mats)-1

    # ---------- shapes ----------
    def loft(self, rings, mat, loop=False, cap=True, fine=False, bm=None):
        """Skin a list of equal-length point rings. loop=True joins the last ring to the first."""
        b = bm if bm is not None else (self.fine if fine else self.main)
        vs = [[b.verts.new(p) for p in r] for r in rings]; n = len(rings[0]); fs = []
        for i in range(len(vs) if loop else len(vs)-1):
            A, B = vs[i], vs[(i+1) % len(vs)]
            fs += [b.faces.new((A[j], A[(j+1)%n], B[(j+1)%n], B[j])) for j in range(n)]
        if cap and not loop: fs += [b.faces.new(vs[0][::-1]), b.faces.new(vs[-1])]
        for f in fs: f.material_index = mat
        bmesh.ops.recalc_face_normals(b, faces=fs)

    def lathe(self, profile, sides, mat, at=(0,0), rot=None, loop=False, fine=False, bm=None):
        """Revolve [(radius, z), ...] into a `sides`-sided solid. rot defaults to half a side (flat face forward).
        Radius is measured to the CORNER: a 4-sided r=.36 block is only .255 from centre to face."""
        rot = math.pi/sides if rot is None else rot
        self.loft([[V((at[0]+r*math.cos(rot+2*math.pi*k/sides), at[1]+r*math.sin(rot+2*math.pi*k/sides), z))
                    for k in range(sides)] for r, z in profile], mat, loop, fine=fine, bm=bm)

    def box(self, centre, size, mat, rot_z=0, fine=False, bm=None):
        c = V(centre); x, y, z = (s/2 for s in size); ca, sa = math.cos(rot_z), math.sin(rot_z)
        q = [(-x,-y), (x,-y), (x,y), (-x,y)]
        self.loft([[c+V((a*ca-b*sa, a*sa+b*ca, h)) for a, b in q] for h in (-z, z)], mat, fine=fine, bm=bm)

    def bar(self, p, q, width, thick, mat, out=(0,0,1), fine=True):
        """Straight bar from p to q; `thick` is measured along `out`, which must not be parallel to the bar."""
        p, q = V(p), V(q); d = (q-p).normalized(); s = d.cross(V(out))
        if s.length < 1e-4: raise ValueError('bar: `out` is parallel to the bar; choose another direction')
        s.normalize(); o = s.cross(d)
        self.loft([[e+s*width*a+o*thick*c for a, c in ((-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5))] for e in (p, q)], mat, fine=fine)

    def strip(self, path, width, thick, mat, taper=1, y=0, fine=True):
        """Flat forged bar following 2D points (x, z); width runs along Y. taper<1 thins the last 40%."""
        R, n = [], len(path)
        for i, p in enumerate(path):
            d = (V(path[min(i+1, n-1)])-V(path[max(i-1, 0)])).normalized(); nn = V((-d.y, d.x))
            k = 1-(1-taper)*max(0, (i/(n-1)-.6)/.4)
            R.append([V((p[0]+nn.x*thick*k*a, y+c*width, p[1]+nn.y*thick*k*a)) for a, c in ((-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5))])
        self.loft(R, mat, fine=fine)

    def ring(self, centre, radius, wire, mat, axis='y', seg=14, sides=6):
        """Torus (chain link, handle) around `axis`."""
        u, w, ax = {'x': (V((0,1,0)), V((0,0,1)), V((1,0,0))), 'y': (V((1,0,0)), V((0,0,1)), V((0,1,0))), 'z': (V((1,0,0)), V((0,1,0)), V((0,0,1)))}[axis]
        rs = []
        for i in range(seg):
            a = 2*math.pi*i/seg; o = u*math.cos(a)+w*math.sin(a)
            rs.append([V(centre)+o*(radius+wire*math.cos(b))+ax*wire*math.sin(b) for b in (2*math.pi*j/sides for j in range(sides))])
        self.loft(rs, mat, loop=True, fine=True)

    # ---------- extras kept as separate nodes ----------
    def glow(self, quads, inner=(1,.72,.34), outer=(.85,.30,.05), strength=2, name='Glass'):
        """Emissive panels as their own object, so the game can switch them. Quads: 4 points, bottom-left first,
        counter-clockwise seen from outside."""
        b = bmesh.new(); uv = b.loops.layers.uv.new('UVMap')
        for q in quads:
            f = b.faces.new([b.verts.new(p) for p in q])
            for l, u in zip(f.loops, ((0,0),(1,0),(1,1),(0,1))): l[uv].uv = u
        o = self._obj(f'{self.name}_{name}', b)
        h, w = 128, 64; yy, xx = np.mgrid[0:h, 0:w]; yy, xx = yy/h, xx/w
        g = np.exp(-(((xx-.5)/.52)**2+((yy-.45)/.50)**2)); rng = np.random.default_rng(4)
        fib = (np.repeat(rng.normal(0,1,(h,8)),8,1)+np.repeat(rng.normal(0,1,(16,w)),8,0))*.012
        g = np.clip(g+fib, 0, 1)[..., None]; px = np.ones((h,w,4), np.float32)
        px[..., :3] = np.array(outer)*(1-g)+np.array(inner)*g
        im = bpy.data.images.new(f'{self.name}_{name}', w, h); im.pixels.foreach_set(px.ravel()); im.pack()
        m, nt, bs = self._principled(f'{self.name}{name}'); t = nt.nodes.new('ShaderNodeTexImage'); t.image = im
        nt.links.new(t.outputs[0], bs.inputs['Base Color']); nt.links.new(t.outputs[0], bs.inputs['Emission Color'])
        bs.inputs['Emission Strength'].default_value = strength; bs.inputs['Roughness'].default_value = .55
        o.data.materials.append(m); self.extra.append(o)

    def marker(self, name, at):
        """Empty node, e.g. 'LightPoint' where the game should put a light."""
        e = bpy.data.objects.new(name, None); e.location = at; e.empty_display_size = .1
        self.scene.collection.objects.link(e); self.extra.append(e)

    def _collider(self, name, build):
        b = bmesh.new(); build(b); o = self._obj(f'{name}-convcolonly', b)   # Godot import suffix: convex body, no mesh
        o.display_type = 'WIRE'; o.hide_render = True; self.extra.append(o)
    def collide_box(self, centre, size, name='ColBox', rot_z=0):
        self._collider(name, lambda b: self.box(centre, size, 0, rot_z, bm=b))
    def collide_lathe(self, profile, sides=8, name='ColPost', at=(0,0)):
        self._collider(name, lambda b: self.lathe(profile, sides, 0, at, bm=b))

    # ---------- bake and export ----------
    def finish(self):
        body = self._join(); ids = [p.material_index for p in body.data.polygons]
        counts = {n: ids.count(i) for i, (n, _) in enumerate(self.mats)}
        print('FACES PER MATERIAL', counts)
        if 0 in counts.values(): raise RuntimeError(f'A registered material has no faces: {counts}')
        body.data.materials.clear(); modes = []
        for n, s in self.mats:
            m, mode = self._source(n, s); body.data.materials.append(m); modes.append(mode)
        body.data.polygons.foreach_set('material_index', ids)
        for o in self.extra: o.hide_render = True     # panels and colliders must not darken the baked AO
        imgs = self._bake(body, modes)
        body.data.materials.clear(); body.data.materials.append(self._final(imgs))
        body.data.polygons.foreach_set('material_index', [0]*len(ids))
        for o in self.extra: o.parent = body; o.hide_render = 'col' in o.name.lower().split('-')[-1]
        for m in list(bpy.data.materials):
            if m.users == 0: bpy.data.materials.remove(m)
        base = os.path.join(self.out, self._file())
        bpy.ops.wm.save_as_mainfile(filepath=base+'.blend')
        bpy.ops.export_scene.gltf(filepath=base+'.glb', export_format='GLB', export_yup=True, export_tangents=True)
        print('EXPORTED', base+'.glb'); return base+'.glb'

    def _file(self):
        return ''.join('_'+c.lower() if c.isupper() and i else c.lower() for i, c in enumerate(self.name)).replace(' ', '_')
    def _obj(self, name, b):
        me = bpy.data.meshes.new(name); b.to_mesh(me); o = bpy.data.objects.new(name, me)
        self.scene.collection.objects.link(o); return o
    def _principled(self, name):
        m = bpy.data.materials.new(name)
        if m.node_tree is None: m.use_nodes = True
        nt = m.node_tree; return m, nt, next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')

    def _join(self):
        slots = [bpy.data.materials.new(f'slot{i}') for i in range(len(self.mats))]; objs = []
        for b, n in ((self.main, self.name), (self.fine, 'fine')):
            if not len(b.faces): continue
            o = self._obj(n, b); ids = [p.material_index for p in o.data.polygons]
            for s in slots: o.data.materials.append(s)   # without real slots, joining collapses every index to 0
            o.data.polygons.foreach_set('material_index', ids); objs.append((o, b is self.main))
        if not objs: raise RuntimeError('No geometry was added')
        for o, bev in objs:
            if bev and self.bevel:
                self._activate(o); m = o.modifiers.new('bev', 'BEVEL'); m.width = self.bevel; m.segments = 1
                m.limit_method = 'ANGLE'; m.angle_limit = math.radians(40); bpy.ops.object.modifier_apply(modifier='bev')
        body = objs[0][0]; self._activate(body)
        for o, _ in objs[1:]: o.select_set(True)
        if len(objs) > 1: bpy.ops.object.join()
        body.name = body.data.name = self.name
        body.modifiers.new('tri', 'TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='tri')  # tangents need triangles
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(self.smooth_angle))
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.002, area_weight=.3)
        bpy.ops.uv.pack_islands(margin=.002); bpy.ops.object.mode_set(mode='OBJECT'); return body
    def _activate(self, o):
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o

    def _source(self, name, s):
        """Procedural material: colour variation, worn edges, occlusion. Only used for baking."""
        m = bpy.data.materials.new(name)
        if m.node_tree is None: m.use_nodes = True
        nt = m.node_tree; N = nt.nodes; N.clear(); L = nt.links.new
        def nd(t, **k):
            n = N.new(t); [setattr(n, a, b) for a, b in k.items()]; return n
        def put(x, sock):
            if hasattr(x, 'is_output'): L(x, sock)
            else: sock.default_value = (*x, 1) if isinstance(x, tuple) else x
        def mt(op, a, b, clamp=False):
            n = nd('ShaderNodeMath', operation=op, use_clamp=clamp); put(a, n.inputs[0]); put(b, n.inputs[1]); return n.outputs[0]
        def mix(f, a, b, blend='MIX'):
            n = nd('ShaderNodeMix', data_type='RGBA', blend_type=blend); put(f, n.inputs[0]); put(a, n.inputs[6]); put(b, n.inputs[7]); return n.outputs[2]
        mp = nd('ShaderNodeMapping'); mp.inputs['Scale'].default_value = s['stretch']
        L(nd('ShaderNodeTexCoord').outputs['Object'], mp.inputs[0])
        def noise(sc):
            n = nd('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = sc; n.inputs['Detail'].default_value = 5; L(mp.outputs[0], n.inputs['Vector']); return n.outputs[0]
        big = mt('MULTIPLY', mt('SUBTRACT', noise(s['scale']), .32), 2.6, True); fine = noise(s['scale']*9)
        bev = nd('ShaderNodeBevel', samples=6); bev.inputs[0].default_value = self.edge_width
        dot = nd('ShaderNodeVectorMath', operation='DOT_PRODUCT'); L(bev.outputs[0], dot.inputs[0]); L(nd('ShaderNodeNewGeometry').outputs['Normal'], dot.inputs[1])
        e = mt('MULTIPLY', mt('SUBTRACT', 1., dot.outputs['Value']), 7., True)
        e = mt('MULTIPLY', mt('MULTIPLY', e, mt('MULTIPLY', mt('SUBTRACT', fine, .36), 5., True)), s['wear'], True)
        ao = nd('ShaderNodeAmbientOcclusion', samples=8); ao.inputs['Distance'].default_value = .16; a = ao.outputs['AO']
        colour = mix(1., mix(e, mix(big, s['base'], s['var']), s['edge']), mt('ADD', mt('MULTIPLY', a, .55), .45), 'MULTIPLY')
        rough = mt('ADD', mt('MULTIPLY', e, s['rough_e']-s['rough']), mt('ADD', mt('MULTIPLY', big, .14), s['rough']-.04), True)
        metal = mt('ADD', mt('MULTIPLY', e, s['metal_e']-s['metal']), s['metal'], True)
        orm = nd('ShaderNodeCombineColor'); L(a, orm.inputs[0]); L(rough, orm.inputs[1]); L(metal, orm.inputs[2])
        bp = nd('ShaderNodeBump'); bp.inputs['Strength'].default_value = s['bump']; bp.inputs['Distance'].default_value = .004
        L(fine, bp.inputs['Height']); L(bev.outputs[0], bp.inputs['Normal'])
        pr, em, out, ti = nd('ShaderNodeBsdfPrincipled'), nd('ShaderNodeEmission'), nd('ShaderNodeOutputMaterial'), nd('ShaderNodeTexImage')
        L(bp.outputs[0], pr.inputs['Normal'])
        def mode(which, img):
            ti.image = img; ti.select = True; N.active = ti
            if which == 'normal': L(pr.outputs[0], out.inputs[0])
            else: L(colour if which == 'color' else orm.outputs[0], em.inputs[0]); L(em.outputs[0], out.inputs[0])
        return m, mode

    def _bake(self, body, modes):
        self._activate(body); self.scene.render.bake.margin = 8; self.scene.cycles.samples = 8; imgs = {}
        for w, cs in (('color', 'sRGB'), ('orm', 'Non-Color'), ('normal', 'Non-Color')):
            im = bpy.data.images.new(f'{self.name}_{w}', self.res, self.res); im.colorspace_settings.name = cs; imgs[w] = im
            for f in modes: f(w, im)
            bpy.ops.object.bake(type='NORMAL' if w == 'normal' else 'EMIT'); im.pack()
        return imgs
    def _final(self, imgs):
        m, nt, bs = self._principled(f'{self.name}Body'); L = nt.links.new; t = {}
        for k, im in imgs.items(): t[k] = nt.nodes.new('ShaderNodeTexImage'); t[k].image = im
        sp, nm = nt.nodes.new('ShaderNodeSeparateColor'), nt.nodes.new('ShaderNodeNormalMap')
        L(t['color'].outputs[0], bs.inputs['Base Color']); L(t['orm'].outputs[0], sp.inputs[0])
        L(sp.outputs[1], bs.inputs['Roughness']); L(sp.outputs[2], bs.inputs['Metallic'])
        L(t['normal'].outputs[0], nm.inputs['Color']); L(nm.outputs[0], bs.inputs['Normal']); return m
