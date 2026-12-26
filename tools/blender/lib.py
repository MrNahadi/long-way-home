"""Shared procedural-modelling helpers. Blender space: X right, Y forward, Z up, metres."""
import bpy, bmesh, math, os, sys, time
import numpy as np
from mathutils import Vector, Matrix, Euler
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
TEX = os.path.join(ROOT, 'public', 'textures'); OUT = os.path.join(ROOT, 'public', 'models'); BUILD = os.path.join(ROOT, 'tools', 'build')
os.makedirs(OUT, exist_ok=True); os.makedirs(BUILD, exist_ok=True)
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
pi = math.pi
def rad(d): return d * pi / 180
def lerp(a, b, t): return a + (b - a) * t
def ss(a, b, x):
    t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)

def reset(threads=0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'
    if threads: s.render.threads_mode = 'FIXED'; s.render.threads = threads
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    s.view_settings.view_transform = 'AgX'
    return s

def world(color, strength):
    b = bpy.context.scene.world.node_tree.nodes['Background']; b.inputs[0].default_value = (*color, 1); b.inputs[1].default_value = strength

def hexc(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)

def mat(name, color='#808080', rough=.6, metal=0., tex=None, nrm=None, scale=1., emit=None, estr=0., nstr=1., tint=None):
    if name in bpy.data.materials: return bpy.data.materials[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    c = hexc(color); b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    m.diffuse_color = (*c, 1)
    if tex or nrm:
        uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'; mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale, scale, scale)
        nt.links.new(uv.outputs[0], mp.inputs[0])
        def img(f, data):
            t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(TEX, f + '.webp'), check_existing=True)
            if data: t.image.colorspace_settings.name = 'Non-Color'
            nt.links.new(mp.outputs[0], t.inputs[0]); return t
        if tex:
            t = img(tex, False)
            if tint:
                mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
                nt.links.new(t.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*hexc(tint), 1); nt.links.new(mx.outputs[2], b.inputs['Base Color'])
            else: nt.links.new(t.outputs[0], b.inputs['Base Color'])
        if nrm:
            t = img(nrm, True); n = nt.nodes.new('ShaderNodeNormalMap'); n.uv_map = 'UVMap'; n.inputs[0].default_value = nstr
            nt.links.new(t.outputs[0], n.inputs[1]); nt.links.new(n.outputs[0], b.inputs['Normal'])
    if emit:
        b.inputs['Emission Color'].default_value = (*hexc(emit), 1); b.inputs['Emission Strength'].default_value = estr
    return m

# ---------- mesh construction ----------
def mesh(name, verts, faces, m=None, smooth=40, uv=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.validate(); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if m: me.materials.append(m)
    shade(o, smooth)
    if uv:
        l = me.uv_layers.new(name='UVMap'); 
        for lp in me.loops: l.data[lp.index].uv = uv[lp.vertex_index]
        o['uvdone'] = 1
    return o

def shade(o, ang=40):
    me = o.data; me.polygons.foreach_set('use_smooth', [ang > 0] * len(me.polygons))
    if 0 < ang < 180: me.set_sharp_from_angle(angle=rad(ang))
    me.update()

def apply_mods(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me

def place(o, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    M = Matrix.LocRotScale(Vector(loc), Euler([rad(r) for r in rot]), Vector(scale)); o.data.transform(M)
    if M.determinant() < 0: o.data.flip_normals()
    return o

def rbox(name, size, loc=(0, 0, 0), rot=(0, 0, 0), bevel=.004, seg=2, m=None):
    x, y, z = [s / 2 for s in size]
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    o = mesh(name, v, f, m, 0)
    if bevel > 0:  # bmesh, not a modifier: a depsgraph evaluation per box makes big scenes quadratic
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * .49), segments=seg, profile=.5, affect='EDGES', clamp_overlap=True); bm.to_mesh(o.data); bm.free()
        shade(o, 50 if seg > 1 else 30)
    return place(o, loc, rot)

def grid(name, fn, nu, nv, m=None, closed_u=False, smooth=60, flip=False, uvs=False):
    """fn(u,v)->xyz, u,v in 0..1"""
    cu = nu if closed_u else nu + 1
    V = [fn(i / nu, j / nv) for j in range(nv + 1) for i in range(cu)]
    F = []
    for j in range(nv):
        for i in range(nu):
            a, b = j * cu + i, j * cu + (i + 1) % cu; q = (a, b, b + cu, a + cu); F.append(q[::-1] if flip else q)
    return mesh(name, V, F, m, smooth, [(i / nu, j / nv) for j in range(nv + 1) for i in range(cu)] if uvs else None)

def lathe(name, prof, seg=32, m=None, loc=(0, 0, 0), rot=(0, 0, 0), smooth=40):
    V = []; F = []; n = len(prof)
    for i in range(seg):
        a = 2 * pi * i / seg
        for r, z in prof: V.append((max(r, 1e-5) * math.cos(a), max(r, 1e-5) * math.sin(a), z))
    for i in range(seg):
        for j in range(n - 1):
            a, b = i * n + j, ((i + 1) % seg) * n + j; F.append((a, b, b + 1, a + 1))
    o = mesh(name, V, F, m, 0)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5); bm.to_mesh(o.data); bm.free(); shade(o, smooth)
    return place(o, loc, rot)

def frames(P, closed):
    n = len(P); T = []
    for i in range(n):
        a = P[(i - 1) % n] if closed or i > 0 else P[i]; b = P[(i + 1) % n] if closed or i < n - 1 else P[i]; T.append((b - a).normalized())
    up = Vector((0, 0, 1)) if abs(T[0].z) < .9 else Vector((1, 0, 0)); N = [(up - T[0] * up.dot(T[0])).normalized()]
    for i in range(1, n): v = N[-1] - T[i] * N[-1].dot(T[i]); N.append(v.normalized())
    return T, N

def sweep(name, path, section, m=None, closed=False, caps=True, smooth=40, scale=None):
    """Sweep a closed 2D section [(n,b)] along a 3D path."""
    P = [Vector(p) for p in path]; T, N = frames(P, closed); k = len(section); V = []; F = []; n = len(P)
    for i in range(n):
        B = T[i].cross(N[i]); s = scale(i / max(1, n - 1)) if scale else 1
        for a, b in section: V.append(P[i] + N[i] * a * s + B * b * s)
    for i in range(n if closed else n - 1):
        for j in range(k): a = i * k + j; b = i * k + (j + 1) % k; c = ((i + 1) % n) * k; F.append((a, b, c + (j + 1) % k, c + j))
    if caps and not closed: F.append(tuple(range(k))[::-1]); F.append(tuple((n - 1) * k + j for j in range(k)))
    return mesh(name, V, F, m, smooth)

def tube(name, path, r, seg=10, m=None, closed=False, scale=None):
    return sweep(name, path, [(r * math.cos(2 * pi * i / seg), r * math.sin(2 * pi * i / seg)) for i in range(seg)], m, closed, True, 60, scale)

def spline(pts, n, closed=False):
    P = [Vector(p) for p in pts]; k = len(P); out = []; segs = k if closed else k - 1
    for s in range(n if closed else n + 1):
        t = s / n * segs; i = min(int(t), segs - 1); f = t - i
        g = (lambda j: P[j % k]) if closed else (lambda j: P[max(0, min(k - 1, j))])
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        out.append(.5 * ((2 * b) + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3))
    return out

def stitch(name, path, m, pitch=.0085, L=.0058, r=.00085, lift=.0004, normal=(0, 0, 1)):
    P = [Vector(p) for p in path]; V = []; F = []; d = 0.; nxt = 0.; N = Vector(normal)
    for a, b in zip(P, P[1:]):
        l = (b - a).length
        if l < 1e-6: continue
        t = (b - a) / l; s = t.cross(N).normalized(); up = s.cross(t)
        while nxt < d + l:
            c = a + t * (nxt - d) + up * lift; i = len(V)
            for e, w in ((-.5, .3), (-.3, 1), (.3, 1), (.5, .3)):
                for q in range(5): th = 2 * pi * q / 5; V.append(c + t * L * e + s * r * w * math.cos(th) + up * r * w * math.sin(th))
            for k in range(3):
                for q in range(5): F.append((i + k * 5 + q, i + k * 5 + (q + 1) % 5, i + k * 5 + 5 + (q + 1) % 5, i + k * 5 + 5 + q))
            nxt += pitch
        d += l
    return mesh(name, V, F, m, 180)

def pad(name, w, l, h, m, nu=40, nv=40, gu=(), gv=(), depth=.008, gw=.007, p=4., base=0., loc=(0, 0, 0), rot=(0, 0, 0), crown=.15):
    """Upholstered cushion: superellipse dome with stitched channels (gu at x, gv at y, metres)."""
    def f(u, v):
        # cluster samples at the rolled edges
        a = math.sin((u - .5) * pi); b = math.sin((v - .5) * pi); x, y = a * w / 2, b * l / 2
        e = max(0., 1 - abs(a) ** p) ** (1 / p) * max(0., 1 - abs(b) ** p) ** (1 / p)
        z = h * e * (1 - crown * (a * a + b * b) * .5)
        for g in gu: z -= depth * math.exp(-((x - g) / gw) ** 2) * e
        for g in gv: z -= depth * math.exp(-((y - g) / gw) ** 2) * e
        return (x, y, z + base)
    return place(grid(name, f, nu, nv, m, smooth=180), loc, rot)

def text(name, s, size, depth, m, loc=(0, 0, 0), rot=(0, 0, 0), font=None):
    c = bpy.data.curves.new(name, 'FONT'); c.body = s; c.size = size; c.extrude = depth; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.resolution_u = 3
    if font and os.path.exists(font): c.font = bpy.data.fonts.load(font)
    t = bpy.data.objects.new(name, c); bpy.context.scene.collection.objects.link(t); dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(t.evaluated_get(dg)); bpy.data.objects.remove(t); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    me.materials.clear(); me.materials.append(m); shade(o, 30); return place(o, loc, rot)

# ---------- finishing ----------
def boxuv(o, swap=False):
    """Metric box projection into UVMap (1 unit = 1 m)."""
    me = o.data
    if o.get('uvdone'): return
    l = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap'); n = len(me.loops)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    vi = np.empty(n, np.int32); me.loops.foreach_get('vertex_index', vi); P = len(me.polygons)
    no = np.empty(P * 3, np.float32); me.polygons.foreach_get('normal', no); no = np.abs(no.reshape(-1, 3)); lt = np.empty(P, np.int32); me.polygons.foreach_get('loop_total', lt)
    ax = np.repeat(np.argmax(no * [1, 1.02, 1.05], 1), lt); c = co[vi]
    u = np.where(ax == 0, c[:, 1], c[:, 0]); v = np.where(ax == 2, c[:, 1], c[:, 2])
    uv = np.stack([v, u] if swap else [u, v], 1).astype(np.float32); l.data.foreach_set('uv', uv.ravel())

def outward(o):
    """Flip closed shells that were wound inside-out (Cycles hides this, bakes and browsers do not)."""
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data); seen = set(); bad = []
    bm.faces.ensure_lookup_table()
    for f in bm.faces:
        if f.index in seen: continue
        st = [f]; comp = []; closed = True; seen.add(f.index)
        while st:
            q = st.pop(); comp.append(q)
            for e in q.edges:
                if len(e.link_faces) != 2: closed = False
                for g in e.link_faces:
                    if g.index not in seen: seen.add(g.index); st.append(g)
        if closed and len(comp) > 3 and sum(q.verts[0].co.dot((q.verts[i].co).cross(q.verts[i + 1].co)) for q in comp for i in range(1, len(q.verts) - 1)) < 0: bad += comp
    if bad: bmesh.ops.reverse_faces(bm, faces=bad); bm.to_mesh(o.data)
    n = len(bad); bm.free(); return n

FLIPPED = [0]
def join(name, objs, swap=False):
    objs = [o for o in objs if o]
    for o in objs: FLIPPED[0] += outward(o)
    for o in objs: boxuv(o, swap or bool(o.get('swap')))
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name; return o

def pivot(o, loc):
    o.data.transform(Matrix.Translation(-Vector(loc))); o.location = loc; return o

def unwrap2(objs, margin=.004, angle=66):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True); l = o.data.uv_layers.get('UV2') or o.data.uv_layers.new(name='UV2'); o.data.uv_layers.active = l
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=rad(angle), island_margin=margin, area_weight=0., correct_aspect=False, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')

def bake(objs, size, samples, kind='DIFFUSE', filt=('DIRECT', 'INDIRECT'), margin=6):
    """Bake into UV2, returns float HxWx3 (linear, bottom-up)."""
    t = time.time(); s = bpy.context.scene; s.cycles.samples = samples; s.cycles.max_bounces = 6; s.cycles.diffuse_bounces = 4; s.cycles.use_adaptive_sampling = True
    im = bpy.data.images.new('bake', size, size, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Non-Color'
    for m in {sl.material for o in objs for sl in o.material_slots if sl.material}:
        nt = m.node_tree; n = nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage'); n.name = 'BAKE'; n.image = im
        for q in nt.nodes: q.select = False
        n.select = True; nt.nodes.active = n
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True); o.data.uv_layers.active = o.data.uv_layers['UV2']
    bpy.context.view_layer.objects.active = objs[0]
    kw = dict(pass_filter=set(filt)) if kind in ('DIFFUSE', 'COMBINED') else {}
    bpy.ops.object.bake(type=kind, margin=margin, use_clear=True, **kw)
    a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(size, size, 4)[..., :3].copy(); bpy.data.images.remove(im)
    print(f'BAKED {kind} {size}px {samples}spp {time.time() - t:.1f}s max {a.max():.2f} mean {a.mean():.3f}', flush=True); return a

def export(name, objs):
    for m in bpy.data.materials:  # runtime supplies the textures; ship geometry only
        if m.node_tree:
            for n in list(m.node_tree.nodes):
                if n.type == 'TEX_IMAGE': m.node_tree.nodes.remove(n)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
        if 'UVMap' in o.data.uv_layers: o.data.uv_layers.active = o.data.uv_layers['UVMap']; o.data.uv_layers['UVMap'].active_render = True
    p = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', use_selection=True, export_apply=True, export_texcoords=True, export_normals=True, export_yup=True, export_extras=True,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=14)
    print('EXPORT', name, os.path.getsize(p) // 1024, 'KB, tris', sum(sum(len(f.vertices) - 2 for f in o.data.polygons) for o in objs), flush=True)

def preview(path, eye, target, fov=60, w=480, h=640, samples=24):
    s = bpy.context.scene; c = bpy.data.objects.get('cam')
    if not c: c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(c)
    c.location = eye; c.rotation_euler = (Vector(target) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler(); c.data.sensor_fit = 'VERTICAL'; c.data.angle = rad(fov); c.data.clip_start = .02
    s.camera = c; s.render.resolution_x = w; s.render.resolution_y = h; s.cycles.samples = samples; s.cycles.use_denoising = True; s.render.filepath = path; t = time.time()
    bpy.ops.render.render(write_still=True); print('PREVIEW', path, f'{time.time() - t:.1f}s', flush=True)
