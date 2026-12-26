import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
import random
MODE = ARGS[0] if ARGS else 'preview'; S = reset(int(ARGS[2]) if len(ARGS) > 2 else 0); R = random.Random(7)
FB = 'C:/Windows/Fonts/'; SERIF = FB + 'georgiab.ttf'; SANS = FB + 'segoeuib.ttf'; SCRIPT = FB + 'segoescb.ttf'
STO = mat('stone', '#b5a48a', .85, tex='stone', scale=.5); STD = mat('stone_dark', '#7d705e', .85, tex='stone', scale=.5, tint='#8a7f72'); BRI = mat('brick', '#6b3a2c', .9, tex='brick', scale=.62)
PLS = mat('plaster', '#b59a80', .9, tex='stone', scale=.35, tint='#d9b598'); IRO = mat('iron', '#0d0e10', .5, .4); FRA = mat('frame_white', '#b9b2a4', .6); FRD = mat('frame_dark', '#15181a', .45)
GLA = mat('win_dark', '#0b0f16', .08); LIT = [mat(f'win_lit{i}', '#000000', .6, emit=c, estr=e) for i, (c, e) in enumerate((('#ffb45e', 1.6), ('#ffd49a', 1.1), ('#ff9850', .9)))]
SHO = mat('shop_wall', '#caa276', .9); WOD = mat('shop_wood', '#5a3821', .6, tex='walnut', scale=1.); BUL = mat('bulb', '#000000', .5, emit='#ffd08a', estr=30)
AW = [mat('awning_red', '#7d1f1c', .85), mat('awning_green', '#1d4034', .85), mat('awning_navy', '#1c2742', .85), mat('awning_cream', '#cbbd9f', .85)]
NEO = [mat('neon_pink', '#000000', .5, emit='#ff4f8f', estr=9), mat('neon_blue', '#000000', .5, emit='#58b4ff', estr=9), mat('neon_amber', '#000000', .5, emit='#ffab45', estr=8), mat('neon_lime', '#000000', .5, emit='#c8f34a', estr=7)]
PAV = mat('paving', '#6f675d', .8, tex='stone', scale=.8, tint='#8d8479'); GRN = mat('leafbox', '#24391f', .9); TER = mat('terracotta', '#a5623f', .85)
BOOK = [mat(f'book{i}', c, .8) for i, c in enumerate(('#7c2b24', '#24485a', '#c69b45', '#3c5a3a', '#d8cdb5'))]
o = []  # facade plane is x = 0, building interior toward -x, street toward +x, street runs along y
def add(*a): o.extend(a)
def window(y, z, w, h, style=0, lit=None, sill=True, bal=False):
    g = LIT[lit] if lit is not None else GLA; d = -.22
    add(mesh('wg', [(d, y - w / 2, z), (d, y + w / 2, z), (d, y + w / 2, z + h), (d, y - w / 2, z + h)], [(0, 1, 2, 3)], g, 0))
    f = FRA if style != 1 else FRD; t = .06
    for a in (-1, 1): add(rbox('wf', (.10, t, h), (d + .05, y + a * (w / 2 - t / 2), z + h / 2), bevel=.012, seg=1, m=f))
    for zz in (z + t / 2, z + h - t / 2, z + h * .62): add(rbox('wf', (.09, w, t * .8), (d + .045, y, zz), bevel=.01, seg=1, m=f))
    add(rbox('wf', (.07, t * .7, h), (d + .04, y, z + h / 2), bevel=.01, seg=1, m=f))
    if lit is not None:  # curtains
        for a in (-1, 1): add(grid('cur', lambda u, v: (d - .02 + .02 * math.sin(u * 22) + .02, y + a * (w / 2 - u * w * .23), z + v * h), 14, 1, AW[3], smooth=180, flip=a > 0))
    if sill: add(rbox('sill', (.22, w + .3, .10), (.03, y, z - .06), bevel=.02, seg=2, m=STO)); add(rbox('lint', (.12, w + .36, .16), (.02, y, z + h + .10), bevel=.025, seg=2, m=STO)); add(rbox('lint2', (.20, w + .5, .05), (.05, y, z + h + .20), bevel=.015, seg=1, m=STO))
    if bal:
        add(rbox('balf', (.42, w + .5, .07), (.18, y, z - .02), bevel=.015, seg=1, m=STO)); add(rbox('balr', (.03, w + .46, .03), (.36, y, z + .92), bevel=0, m=IRO))
        k = int((w + .46) / .12)
        for i in range(k + 1): add(rbox('balb', (.014, .014, .92), (.36, y - (w + .46) / 2 + i * (w + .46) / k, z + .46), bevel=0, m=IRO))
        for a in (-1, 1): add(tube('scroll', [(.36, y + a * .3 + .1 * (1 - t) * math.cos(t * 12), z + .46 + .1 * (1 - t) * math.sin(t * 12)) for t in np.linspace(0, 1, 26)], .010, 4, IRO))
def wall(y0, y1, z0, z1, holes, m):
    """Facade slab with rectangular recessed holes [(y,z,w,h)]."""
    ys = sorted({y0, y1, *[a for h in holes for a in (h[0] - h[2] / 2, h[0] + h[2] / 2)]}); zs = sorted({z0, z1, *[a for h in holes for a in (h[1], h[1] + h[3])]}); V = []; F = []
    ins = lambda y, z: any(abs(y - h[0]) < h[2] / 2 and h[1] < z < h[1] + h[3] for h in holes)
    def q(*p): i = len(V); V.extend(p); F.append((i, i + 1, i + 2, i + 3))
    for a, b in zip(ys, ys[1:]):
        for c, d in zip(zs, zs[1:]):
            if not ins((a + b) / 2, (c + d) / 2): q((0, a, c), (0, b, c), (0, b, d), (0, a, d))
    for y, z, w, h in holes:
        a, b, c, d, e = y - w / 2, y + w / 2, z, z + h, -.30; q((e, a, c), (0, a, c), (0, a, d), (e, a, d)); q((0, b, c), (e, b, c), (e, b, d), (0, b, d)); q((e, a, c), (e, b, c), (0, b, c), (0, a, c)); q((0, a, d), (0, b, d), (e, b, d), (e, a, d))
    add(mesh('wall', V, F, m, 0))
def cornice(y0, y1, z, s=1., m=STO):
    P = [(0, 0), (.06, 0), (.08, .05), (.16, .08), (.20, .16), (.30, .20), (.32, .30), (.0, .30)]
    add(mesh('corn', [(a * s, y, z + b * s) for y in (y0, y1) for a, b in P], [(i, i + 8, (i + 1) % 8 + 8, (i + 1) % 8) for i in range(8)], m, 20))
def shop(y0, y1, name, neon, aw, kind, font=SERIF, H=3.3):
    w = y1 - y0; c = (y0 + y1) / 2; D = -3.2
    add(mesh('room', [(D, y0, .12), (D, y1, .12), (D, y1, H), (D, y0, H), (0, y0, .12), (0, y1, .12), (0, y1, H), (0, y0, H)], [(0, 1, 2, 3), (4, 0, 3, 7), (1, 5, 6, 2), (4, 5, 1, 0), (3, 2, 6, 7)], SHO, 0))
    add(rbox('stall', (.12, w - 1.1, .55), (-.05, c + .55 - .0, .38), bevel=.03, seg=2, m=FRD))
    for i in range(int((w - 1.1) / 1.25) + 2): add(rbox('mull', (.08, .06, H - .15), (-.06, y0 + 1.1 + i * (w - 1.14) / (int((w - 1.1) / 1.25) + 1), H / 2 + .05), bevel=.015, seg=1, m=FRD))
    add(rbox('tran', (.08, w, .07), (-.06, c, 2.55), bevel=.015, seg=1, m=FRD)); add(rbox('dr1', (.07, .08, 2.5), (-.06, y0 + .12, 1.3), bevel=.01, seg=1, m=FRD)); add(rbox('dhand', (.05, .03, .5), (.01, y0 + .95, 1.15), bevel=.012, seg=2, m=BUL if False else STO))
    add(rbox('band', (.16, w + .1, .62), (.06, c, H + .32), bevel=.03, seg=2, m=FRD)); cornice(y0 - .06, y1 + .06, H + .62, .5, FRD)
    add(text('sign', name, .40, .025, neon, (.17, c, H + .32), (90, 0, 90), font))
    if aw:
        n = int(w / .45)
        for i in range(n):
            a, b = y0 + i * w / n, y0 + (i + 1) * w / n; m = aw if i % 2 == 0 else AW[3]
            add(mesh('awn', [(.10, a, H - .02), (.10, b, H - .02), (1.35, b, H - .62), (1.35, a, H - .62), (1.36, b, H - .84), (1.36, (a + b) / 2, H - .89), (1.36, a, H - .84)], [(3, 2, 1, 0), (6, 5, 4, 2, 3)], m, 0))
        for a in (y0, y1): add(tube('awb', [(.05, a, H - .7), (1.35, a, H - .62)], .014, 5, IRO))
    for i in range(int(w / 1.3)): y = y0 + .8 + i * 1.3; add(lathe('pend', [(0, .10), (.05, .09), (.13, 0), (.12, -.01), (0, .02)], 14, FRD, (-1.1, y, 2.55))); add(lathe('blb', [(0, .05), (.045, .02), (.045, -.02), (0, -.055)], 10, BUL, (-1.1, y, 2.54))); add(tube('cord', [(-1.1, y, 2.64), (-1.1, y, H)], .006, 4, FRD))
    if kind == 'books':
        for r in range(6):
            z = .5 + r * .42; add(rbox('shelf', (.34, w - .3, .03), (D + .2, c, z), bevel=0, m=WOD)); y = y0 + .25
            while y < y1 - .3:
                b = R.uniform(.035, .075); h = R.uniform(.22, .33)
                if R.random() > .08: add(rbox('bk', (.22, b * .92, h), (D + .2, y + b / 2, z + .015 + h / 2), bevel=0, m=R.choice(BOOK)))
                y += b
        for i in range(9): h = R.uniform(.05, .3); add(rbox('disp', (.22, .30, h), (-.45, y0 + 1.4 + i * .4, .66 + h / 2), (0, 0, R.uniform(-15, 15)), .005, 1, R.choice(BOOK)))
        add(rbox('dt', (.6, w - 1.5, .06), (-.45, c + .5, .63), bevel=.01, seg=1, m=WOD))
    if kind == 'cafe':
        add(rbox('bar', (.6, w - 1.6, 1.05), (-2.1, c + .3, .64), bevel=.03, seg=2, m=WOD)); add(rbox('bart', (.72, w - 1.4, .06), (-2.1, c + .3, 1.19), bevel=.02, seg=2, m=STO))
        for r in range(3):
            add(rbox('sh', (.26, w - 1.4, .03), (D + .15, c + .2, 1.6 + r * .42), bevel=0, m=WOD))
            for i in range(int((w - 1.6) / .17)): add(lathe('jar', [(.04, 0), (.05, .05), (.05, .16), (.02, .20), (.02, .25), (0, .25)], 8, R.choice(BOOK + [STO]), (D + .15, y0 + .9 + i * .17, 1.62 + r * .42)))
        for y in np.arange(y0 + .9, y1 - .5, 1.5): cafeset(1.9, y)
    if kind == 'records':
        for r in range(3):
            for i in range(int((w - .8) / .5)): a = (D + .02, y0 + .6 + i * .5, 1.0 + r * .52); add(rbox('sleeve', (.02, .42, .42), a, bevel=0, m=R.choice(BOOK))); add(lathe('disc', [(0, .012), (.17, .012), (.17, 0)], 20, FRD, a, (0, 90, 0)))
        for i in range(int((w - 1.5) / 1.)): add(rbox('bin', (.8, .85, .85), (-1.3, y0 + 1.5 + i * 1., .55), bevel=.02, seg=1, m=WOD)); [add(rbox('lp', (.36, .012, .34), (-1.3 + R.uniform(-.1, .1), y0 + 1.16 + i * 1. + j * .055, 1.05), (R.uniform(8, 16), 0, 0), 0, m=R.choice(BOOK))) for j in range(12)]
    if kind == 'office':
        add(rbox('desk', (1.0, 1.9, .06), (-1.7, c, .85), bevel=.012, seg=1, m=WOD)); add(rbox('deskb', (.9, 1.8, .72), (-1.72, c, .48), bevel=.01, seg=1, m=WOD)); add(rbox('map', (.03, 2.3, 1.35), (D + .03, c, 1.9), bevel=.01, seg=1, m=BOOK[1])); add(rbox('mapf', (.05, 2.44, .05), (D + .04, c, 2.6), bevel=.01, seg=1, m=WOD))
        for i in range(7): add(rbox('fold', (.30, .22, R.uniform(.02, .2)), (-1.6, c - .7 + i * .22, .95), (0, 0, R.uniform(-12, 12)), 0, m=R.choice(BOOK)))
def cafeset(x, y):
    add(lathe('ctab', [(.32, .73), (.33, .745), (.32, .76), (0, .76)], 22, STO, (x, y, .15))); add(lathe('cleg', [(.025, .73), (.02, .1), (.2, .03), (.2, 0)], 10, IRO, (x, y, .15)))
    for a in (70, 250):
        c, s = math.cos(rad(a)), math.sin(rad(a)); X, Y = x + c * .58, y + s * .58
        add(lathe('cs', [(.18, .44), (.19, .455), (0, .46)], 16, WOD, (X, Y, .15)))
        for b in (45, 135, 225, 315): add(tube('cl', [(X + .15 * math.cos(rad(a + b)), Y + .15 * math.sin(rad(a + b)), .59), (X + .20 * math.cos(rad(a + b)), Y + .20 * math.sin(rad(a + b)), .15)], .010, 5, IRO))
        for rr in (.17, .11): add(tube('cb', [(X + c * .15 - s * rr * math.cos(t), Y + s * .15 + c * rr * math.cos(t), .60 + .42 * rr / .17 * math.sin(t)) for t in np.linspace(0, pi, 14)], .009, 5, IRO))
def pil(y, z1, m=STO, w=.5):
    add(rbox('pil', (.16, w, z1 - .5), (.05, y, .5 + (z1 - .5) / 2), bevel=.02, seg=1, m=m)); add(rbox('pilb', (.24, w + .12, .55), (.08, y, .38), bevel=.03, seg=2, m=m)); add(rbox('pilc', (.24, w + .12, .16), (.08, y, z1), bevel=.03, seg=2, m=m))
def upper(y0, y1, z0, floors, n, m, style, bal):
    fh = 3.05; holes = []; dw = (y1 - y0) / n
    for f in range(floors):
        for i in range(n): holes.append((y0 + dw * (i + .5), z0 + .75 + f * fh, 1.05, 1.8))
    zt = z0 + floors * fh + .55; wall(y0, y1, z0, zt, holes, m)
    for k, (y, z, w, h) in enumerate(holes): window(y, z, w, h, style, R.choice([0, 1, 2]) if R.random() < .36 else None, True, bal and k < n)
    cornice(y0, y1, z0 + .02, .55); cornice(y0, y1, zt - .15, 1.35); add(mesh('roof', [(0, y0, zt + .25), (0, y1, zt + .25), (-3, y1, zt + 1.7), (-3, y0, zt + 1.7)], [(0, 1, 2, 3)], FRD, 0))
def building(i, y0):
    global o; o = []; y1 = y0 + 14
    a, b, c = y0 + .4, y0 + 7, y1 - .4; Z = 4.35
    specs = [(BRI, 3, 6, 1, False, [('PLOT TWIST BOOKS', 2, AW[1], 'books', SERIF), ('98.4 RECORDS', 0, None, 'records', SANS)]),
             (STO, 3, 5, 0, True, [('Chai till Sunrise', 2, AW[0], 'cafe', SCRIPT), ('The Kettle', 3, AW[0], 'cafe', SCRIPT)]),
             (PLS, 2, 6, 0, True, [('MARINE INSURANCE  §4.2', 1, None, 'office', SERIF), ('FORESIGHT OPTICAL', 2, AW[2], 'records', SANS)]),
             (BRI, 3, 5, 1, False, [('PASSPORTS & CO.', 3, AW[2], 'office', SANS), ('Greatful Bakery', 0, AW[1], 'cafe', SCRIPT)])]
    m, fl, n, stl, bal, sh = specs[i]
    for (nm, ne, aw, k, fo), (p, q) in zip(sh, ((a + .3, b - .3), (b + .3, c - .3))): shop(p, q, nm, NEO[ne], aw, k, fo)
    for y in (a, b, c): pil(y, 3.95, STD if m is BRI else STO, .56)
    add(rbox('entab', (.5, 14, .34), (-.10, y0 + 7, 4.18), bevel=.03, seg=1, m=STD if m is BRI else STO)); add(rbox('plinth', (3.0, 14, .02), (-1.5, y0 + 7, .11), bevel=0, m=PAV))
    upper(y0, y1, Z, fl, n, m, stl, bal)
    add(tube('pipe', [(.09, y1 - .1, .2), (.09, y1 - .1, Z + fl * 3.05)], .05, 8, IRO)); return join(f'building{i}', o)
def lamp():
    global o; o = []
    add(lathe('lb', [(.20, 0), (.20, .12), (.15, .18), (.14, .55), (.10, .62), (.075, .75), (.06, 1.0), (.052, 2.0), (.045, 3.6), (.07, 3.66), (.05, 3.74), (.04, 3.95), (.11, 4.02)], 18, IRO))
    for a in range(6): t = rad(a * 60); add(tube('lc', [(.10 * math.cos(t), .10 * math.sin(t), 4.02), (.20 * math.cos(t), .20 * math.sin(t), 4.50)], .010, 5, IRO))
    add(lathe('lr', [(.225, 4.50), (.24, 4.53), (.10, 4.72), (.05, 4.76), (.03, 4.86), (0, 4.90)], 6, IRO, smooth=20)); add(rbox('lx', (.03, .9, .03), (0, 0, 3.5), bevel=.01, seg=1, m=IRO)); body = join('lamp', o)
    return body, lathe('lamp_glass', [(.095, 4.03), (.19, 4.49)], 6, mat('lamp_glow', '#000000', .5, emit='#ffb765', estr=20), smooth=10)
def tree(seed, H=6.5):
    r = random.Random(seed); br = []; tips = []
    def grow(p, d, L, rad0, lv):
        P = [p]; 
        for i in range(6): d = (d + Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-.3, .7))) * .13).normalized(); P.append(P[-1] + d * L / 6)
        br.append(tube('b', P, rad0, 7 if lv < 2 else 4, BARK, scale=lambda t: 1 - .55 * t))
        if lv >= 2: tips.extend(P[2:])
        if lv < 3:
            for k in range([4, 4, 3][lv]):
                t = r.uniform(.45, 1); a = r.uniform(0, 2 * pi) + k * 2; q = P[int(t * 6)]; nd = (d * .55 + Vector((math.cos(a), math.sin(a), r.uniform(.05, .6))) * .8).normalized(); grow(q, nd, L * r.uniform(.5, .72), rad0 * .5, lv + 1)
    grow(Vector((0, 0, 0)), Vector((0, 0, 1)), H * .45, .15, 0); V = []; F = []; N = 0
    for t in tips:
        for k in range(5):
            c = t + Vector((r.gauss(0, .26), r.gauss(0, .26), r.gauss(0, .2))); a = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(-.5, .6))).normalized(); b = a.cross(Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1)))).normalized(); s = r.uniform(.08, .15); i = len(V)
            V += [c - a * s, c + b * s * .55, c + a * s, c - b * s * .55]; F.append((i, i + 1, i + 2, i + 3)); N += 1
    return join(f'tree{seed}', br), mesh(f'leaves{seed}', V, F, mat('leaves', '#6b6a24', .7), 0)
BARK = mat('bark', '#4a3d31', .95, tex='bark', scale=1.)
def car():
    """Generic saloon, seen in traffic: length along +y."""
    g = []; L = 4.6
    top = lambda t: np.interp(t, [0, .03, .08, .25, .36, .52, .70, .84, .93, .98, 1], [.55, .72, .80, .90, 1.18, 1.42, 1.40, 1.08, 1.00, .92, .60])
    bot = lambda t: np.interp(t, [0, .06, .94, 1], [.34, .20, .20, .36]); wid = lambda t: .90 * (1 - .20 * abs(2 * t - 1) ** 5)
    def f(u, v):
        a = u * 2 * pi; c, s = math.cos(a), math.sin(a); e = .42; x = math.copysign(abs(c) ** e, c); z = math.copysign(abs(s) ** e, s); T, B = float(top(v)), float(bot(v)); zz = lerp(B, T, z * .5 + .5); W = float(wid(v)) * (1 - .30 * ss(.86, 1.45, zz)); return (x * W, (.5 - v) * L, zz)
    g.append(grid('cb', f, 40, 60, mat('traffic_paint', '#1a1e26', .2, .4), closed_u=True, smooth=50, flip=True))
    gl = mat('win_dark', '#0b0f16', .08)
    for s in (-1, 1): g.append(mesh('cw', [(s * .80, .55, .98), (s * .80, -1.45, .98), (s * .665, -1.0, 1.32), (s * .665, -.10, 1.36), (s * .72, .25, 1.18)], [(0, 1, 2, 3, 4) if s < 0 else (4, 3, 2, 1, 0)], gl, 0))
    for y0, z0, y1, z1 in ((1.12, .94, .05, 1.40), (-1.68, 1.06, -.98, 1.40)): g.append(mesh('cws', [(-.70, y0, z0 + .012), (.70, y0, z0 + .012), (.58, y1, z1 + .02), (-.58, y1, z1 + .02)], [(0, 1, 2, 3) if y0 > 0 else (3, 2, 1, 0)], gl, 0))
    for s in (-1, 1):
        for y in (1.42, -1.42): g.append(place(lathe('wh', [(0, .02), (.20, .03), (.22, 0), (.31, .01), (.33, -.03), (.33, -.19), (0, -.19)], 26, RUBB, smooth=30), (s * .90, y, .33), (0, s * 90, 0)))
    b = join('traffic_car', g)
    return b, join('traffic_head', [rbox('hl', (.36, .05, .11), (s * .60, 2.20, .68), (0, 0, s * -14), .02, 2, mat('headlight', '#000000', .5, emit='#fff1dc', estr=20)) for s in (-1, 1)]), join('traffic_tail', [rbox('tl', (.40, .05, .09), (s * .58, -2.245, .84), (0, 0, s * 10), .02, 2, mat('taillight', '#000000', .5, emit='#ff2010', estr=12)) for s in (-1, 1)])
RUBB = mat('rubber', '#08080a', .8)
SP = os.environ.get('SCRATCH', BUILD); W4 = [] if MODE == 'props' else [int(c) for c in ARGS[1]]
if W4: R.seed(40 + W4[0])
B = [building(i, i * 14 if MODE == 'preview' else 0) for i in W4]
def lights():
    world((.10, .13, .25), .35)
    for k in range(-1, 9):
        l = bpy.data.objects.new('L', bpy.data.lights.new('L', 'POINT')); l.data.energy = 330; l.data.color = (1, .62, .30); l.data.shadow_soft_size = .16; l.location = (3.7, k * 7 + 3.5, 4.3); S.collection.objects.link(l)
    f = bpy.data.objects.new('F', bpy.data.lights.new('F', 'AREA')); f.data.energy = 260; f.data.size = 56; f.data.size_y = 6; f.data.shape = 'RECTANGLE'; f.data.color = (1, .70, .45); f.location = (11, 28, 6); f.rotation_euler = (0, rad(80), 0); S.collection.objects.link(f)
if MODE == 'preview':
    lights(); mesh('pv', [(0, -4, .12), (4.4, -4, .12), (4.4, 60, .12), (0, 60, .12)], [(0, 1, 2, 3)], PAV, 0); y = W4[0] * 14
    preview(f'{SP}/st_{ARGS[1]}.png', (7, y + 7 - 1.5, 1.2), (0, y + 7 + .8, 2.7), 62, 640, 480, 24)
elif MODE == 'props':
    a, b = lamp(); t = [x for s in (3, 5) for x in tree(s)]; c = car(); export('props', [a, b, *t, *c])
elif MODE == 'bake':
    i = W4[0]; o = []; world((.10, .13, .25), .35)
    def L(kind, loc, e, col, r=.16, rot=None, size=None):
        l = bpy.data.objects.new('L', bpy.data.lights.new('L', kind)); l.data.energy = e; l.data.color = col; l.location = loc; S.collection.objects.link(l)
        if kind == 'POINT': l.data.shadow_soft_size = r
        else: l.data.shape = 'RECTANGLE'; l.data.size, l.data.size_y = size; l.rotation_euler = [rad(a) for a in rot]
    for y in (-14, 0, 14, 28): L('POINT', (3.7, y, 4.3), 520, (1, .62, .30))
    L('AREA', (12, 7, 6), 90, (1, .70, .45), rot=(0, 80, 0), size=(6, 30))
    for y in (3.7, 10.3): L('POINT', (-1.2, y, 2.35), 85, (1, .70, .40), .25); L('POINT', (-2.4, y + 1.2, 2.6), 45, (1, .70, .40), .25)
    pv = mesh('pv', [(0, -14, .12), (4.4, -14, .12), (4.4, 28, .12), (0, 28, .12)], [(0, 1, 2, 3)], PAV, 0)
    bpy.data.materials['bulb'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0
    unwrap2(B, .0015); a = bake(B, 1024, int(ARGS[3])); np.save(f'{BUILD}/street{i}.npy', a.astype(np.float32)); export(f'street{i}', B)
