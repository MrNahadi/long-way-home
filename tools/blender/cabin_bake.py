import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
P, size, spp, thr = ARGS[0], int(ARGS[1]), int(ARGS[2]), int(ARGS[3])
bpy.ops.wm.open_mainfile(filepath=f'{BUILD}/cabin.blend'); S = bpy.context.scene; S.render.threads_mode = 'FIXED'; S.render.threads = thr
def emis(n, v): bpy.data.materials[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = v
for n in ('glass_left', 'glass_right'): bpy.data.objects[n].hide_render = True
world((1, 1, 1), 1. if P == 'sky' else 0.)
if P == 'led': emis('led', 10)
if P == 'screen': emis('screen_glass', 5)
if P != 'sky':  # low-gloss + no normal maps: far less noise for the same glow
    for m in bpy.data.materials:
        b = m.node_tree and m.node_tree.nodes.get('Principled BSDF')
        if b:
            for l in list(b.inputs['Normal'].links): m.node_tree.links.remove(l)
lit = [bpy.data.objects[n] for n in ('cabin', 'glovebox_lid', 'armrest', 'door_left', 'steering', 'mirror_body')]
np.save(f'{BUILD}/cabin_{P}.npy', bake(lit, size, spp).mean(-1).astype(np.float32))
