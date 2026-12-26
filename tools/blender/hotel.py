import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
import random
MODE = ARGS[0] if ARGS else 'preview'; S = reset(int(ARGS[2]) if len(ARGS) > 2 else 0); R = random.Random(11)
# Car stops at the origin facing +y. The hotel stands on the passenger's (left, -x) side; canopy overhead.
SER = 'C:/Windows/Fonts/georgiab.ttf'; FX = -6.2; CH = 4.7
STO = mat('stone', '#b5a48a', .85, tex='stone', scale=.45); STL = mat('stone_light', '#cdbfa6', .8, tex='stone', scale=.5, tint='#fff4e2'); COB = mat('cobble', '#4a4541', .4, tex='cobble', scale=.55, nrm='cobble_n', nstr=.7)
IRO = mat('iron', '#101113', .45, .5); BRA = mat('brass', '#b8873c', .26, 1.); GLO = mat('lantern_glow', '#000000', .5, emit='#ffc074', estr=12); WLI = mat('win_lit', '#000000', .5, emit='#ffb866', estr=2.2); GLA = mat('glass', '#ffffff', .03); WDK = mat('win_dark', '#0b0f16', .08)
TER = mat('terracotta', '#a5623f', .85); LEA = mat('leaves_olive', '#5a6a45', .7); BOX = mat('leafbox', '#2b4a26', .8); BAR = mat('bark', '#4a3d31', .95, tex='bark', scale=1.); CAR = mat('carpet', '#6b1a1c', 1., nrm='fabric_n', scale=4); SOI = mat('soil', '#1c140e', 1.); SGN = mat('sign_gold', '#e0b25a', .4); GLD = mat('gold', '#e0b25a', .3, 1.); WOD = mat('door_wood', '#2a1710', .35, tex='walnut', scale=1.2, tint='#8a6a58'); RED = mat('curtain', '#6b1f1c', .9)
o = []
def add(*a): o.extend(a)
prof = [(0, 0), (.05, 0), (.08, .05), (.16, .08), (.20, .16), (.30, .20), (.33, .30), (0, .30)]
def molding(a, b, out, s=1., m=STL):
    a, b, out = Vector(a), Vector(b), Vector(out); add(mesh('mold', [p + out * u * s + Vector((0, 0, v * s)) for p in (a, b) for u, v in prof], [(i, i + 8, (i + 1) % 8 + 8, (i + 1) % 8) for i in range(8)], m, 20))
# ground, kerb, steps
add(mesh('cob', [(FX + 2.2, -34, 0), (16, -34, 0), (16, 30, 0), (FX + 2.2, 30, 0)], [(0, 1, 2, 3)], COB, 0)); add(rbox('terr', (2.6, 40, .16), (FX + 1.0, 0, .06), bevel=.02, seg=2, m=STL)); add(rbox('step', (.5, 5.4, .30), (FX + .30, 0, .14), bevel=.02, seg=2, m=STL))
add(grid('carp', lambda u, v: (lerp(FX + .1, -1.05, u), lerp(-.75, .75, v), .305 if u < .075 else (.150 if u < .455 else .012)), 40, 6, CAR, smooth=20))
# facade with arches
def archwall(cy, hw, zs, x=FX):
    return [(x, cy + hw, .14)] + [(x, cy + hw * math.cos(t), zs + hw * math.sin(t)) for t in np.linspace(0, pi, 29)] + [(x, cy - hw, .14)]
ARC = [(0, 1.05, 2.45), (-4.1, .95, 2.35), (4.1, .95, 2.35)]
for cy, hw, zs in ARC:
    a = archwall(cy, hw, zs); n = len(a); bay0, bay1, top = cy - 2.05, cy + 2.05, CH
    out = []
    for x, y, z in a:
        dy_, dz = y - cy, z - zs
        if z <= zs + 1e-6 and (y == cy + hw or y == cy - hw): out.append((FX, bay1 if dy_ > 0 else bay0, z)); continue
        k = min(2.05 / abs(dy_) if abs(dy_) > 1e-6 else 1e9, (top - zs) / dz if dz > 1e-6 else 1e9); out.append((FX, cy + dy_ * k, zs + dz * k))
    V = a + out + [(FX, bay1, top), (FX, bay0, top)]; F = [(i + n, i, i + 1, i + 1 + n) for i in range(n - 1)]
    for ci, cyy in ((2 * n, bay1), (2 * n + 1, bay0)):
        for i in range(n - 1):
            p, q = out[i], out[i + 1]
            if (abs(p[1] - cyy) < 1e-6 and abs(q[2] - top) < 1e-6) or (abs(q[1] - cyy) < 1e-6 and abs(p[2] - top) < 1e-6): F.append((n + i, n + i + 1, ci))
    w = mesh('arch', V, F, STO, 0); bm = bmesh.new(); bm.from_mesh(w.data); [f.normal_flip() for f in bm.faces if f.normal.x < 0]; bm.to_mesh(w.data); bm.free(); add(w)
    r = grid('rev', lambda u, v: (FX - .55 * v, a[round(u * (n - 1))][1], a[round(u * (n - 1))][2]), n - 1, 1, STL, smooth=40); add(r)
    add(sweep('surr', [(FX + .02, cy + (y - cy) * 1.10, z if z < zs else zs + (z - zs) * 1.10) for x, y, z in a], [(-.10, -.04), (.10, -.04), (.10, .04), (.06, .07), (-.04, .07), (-.10, .03)], STL)); add(rbox('key', (.22, .26, .42), (FX + .08, cy, zs + hw + .16), bevel=.03, seg=2, m=STL))
    # fanlight + frame
    X = FX - .42; add(sweep('ff', [(X, cy + (y - cy) * .96, z) for x, y, z in a], [(-.045, -.04), (.045, -.04), (.045, .04), (-.045, .04)], IRO)); add(rbox('tr', (.09, hw * 2, .10), (X, cy, zs), bevel=.012, seg=2, m=IRO))
    for t in (30, 60, 90, 120, 150): c, s = math.cos(rad(t)), math.sin(rad(t)); add(tube('fan', [(X, cy + c * hw * .32, zs + s * hw * .32), (X, cy + c * hw * .95, zs + s * hw * .95)], .014, 6, IRO))
    add(tube('fanr', [(X, cy + hw * .32 * math.cos(t), zs + hw * .32 * math.sin(t)) for t in np.linspace(0, pi, 20)], .014, 6, IRO))
    if cy:  # side bays: tall lit windows with drapes
        for k in range(1, 6): add(rbox('mz', (.05, hw * 2, .03), (X, cy, .5 + k * .36), bevel=.006, seg=1, m=IRO))
        for k in (-1, 0, 1): add(rbox('my', (.05, .035, zs - .1), (X, cy + k * hw * .5, zs / 2 + .1), bevel=.006, seg=1, m=IRO))
        add(rbox('low', (.10, hw * 2, .42), (X, cy, .34), bevel=.02, seg=2, m=WOD)); add(mesh('gl', [(X - .5, cy - hw, .14), (X - .5, cy + hw, .14), (X - .5, cy + hw, zs + hw), (X - .5, cy - hw, zs + hw)], [(0, 1, 2, 3)], WLI, 0))
        for s in (-1, 1): add(grid('dr', lambda u, v: (X - .25 + .03 * math.sin(u * 30), cy + s * hw * (1 - u * .42 * (1 - .3 * math.sin(pi * v))), .15 + v * (zs + .6)), 24, 8, RED, smooth=180, flip=s > 0))
# doors (hinged, open inward)
def leaf(s):
    q = [];
    def b(w, h, y, z, d=.06, m=WOD): q.append(rbox('dl', (d, w, h), (0, y, z), bevel=.012, seg=2, m=m))
    b(.11, 2.27, .065, 1.135); b(.11, 2.27, .955, 1.135); b(1.0, .13, .51, 2.205); b(1.0, .34, .51, .17); b(.80, .05, .51, .92)
    for z in (1.34, 1.76): b(.80, .03, .51, z, .04)
    b(.03, 1.75, .51, 1.25, .04); q.append(tube('hd', spline([(.03, .925, .85), (.085, .925, .88), (.085, .925, 1.40), (.03, .925, 1.43)], 20), .012, 10, BRA)); q.append(rbox('kick', (.064, .80, .16), (0, .51, .10), bevel=.002, m=BRA))
    d = join('door_' + ('a' if s > 0 else 'b'), q)
    if s < 0: d.data.transform(Matrix.Scale(-1, 4, (0, 1, 0))); d.data.flip_normals()
    d.location = (FX - .42, -s * 1.03, .16); return d
dA, dB = leaf(1), leaf(-1)
# hall beyond the doors: warm, simple, deliberately blown-out
add(mesh('hall', [(FX - .5, -1.4, .15), (FX - 5, -1.4, .15), (FX - 5, 1.4, .15), (FX - .5, 1.4, .15), (FX - .5, -1.4, 3.6), (FX - 5, -1.4, 3.6), (FX - 5, 1.4, 3.6), (FX - .5, 1.4, 3.6)], [(0, 3, 2, 1), (0, 1, 5, 4), (3, 7, 6, 2), (4, 5, 6, 7)], STL, 0)); add(mesh('hallend', [(FX - 5, -1.4, .15), (FX - 5, 1.4, .15), (FX - 5, 1.4, 3.6), (FX - 5, -1.4, 3.6)], [(0, 1, 2, 3)], WLI, 0))
for y in (-.95, .95):
    for x in (FX - 1.4, FX - 3.0): add(lathe('hl', [(.09, 1.5), (.13, 1.75), (0, 1.8)], 16, GLO, (x, y * 1.3, .4)))
# pilasters, entablature, upper facade
for y in (-6.2, -2.05, 2.05, 6.2): add(rbox('pil', (.20, .46, CH - .5), (FX + .08, y, .5 + (CH - .5) / 2), bevel=.02, seg=1, m=STL)); add(rbox('pilb', (.30, .60, .55), (FX + .12, y, .40), bevel=.03, seg=2, m=STL)); add(rbox('pilc', (.30, .60, .18), (FX + .12, y, CH - .12), bevel=.03, seg=2, m=STL))
def up(y0, y1, z0, z1): add(mesh('up', [(FX, y0, z0), (FX, y1, z0), (FX, y1, z1), (FX, y0, z1)], [(0, 1, 2, 3)], STO, 0))
up(-20, -6.15, .1, 13); up(6.15, 20, .1, 13); up(-6.15, 6.15, CH, 13); molding((FX, -20, CH + 1.15), (FX, 20, CH + 1.15), (1, 0, 0), 1.1); molding((FX, -20, 12.6), (FX, 20, 12.6), (1, 0, 0), 2.4)
for z in np.arange(.8, CH + .8, .46):
    for y0, y1 in ((-20, -6.45), (6.45, 20)): add(rbox('rust', (.05, y1 - y0, .41), (FX + .02, (y0 + y1) / 2, z), bevel=.018, seg=1, m=STO))
def hwin(y, z, h, lit):
    add(mesh('hg', [(FX + .012, y - .55, z), (FX + .012, y + .55, z), (FX + .012, y + .55, z + h), (FX + .012, y - .55, z + h)], [(0, 1, 2, 3)], WLI if lit else WDK, 0))
    for a in (-1, 1): add(rbox('hf', (.16, .14, h + .2), (FX + .06, y + a * .62, z + h / 2), bevel=.02, seg=1, m=STL))
    add(rbox('hs', (.34, 1.7, .10), (FX + .14, y, z - .06), bevel=.02, seg=1, m=STL)); add(rbox('hh', (.30, 1.7, .16), (FX + .12, y, z + h + .16), bevel=.03, seg=2, m=STL)); add(rbox('hm', (.05, .05, h), (FX + .04, y, z + h / 2), bevel=.008, seg=1, m=IRO)); add(rbox('hm2', (.05, 1.1, .05), (FX + .04, y, z + h * .66), bevel=.008, seg=1, m=IRO))
    add(rbox('br', (.03, 1.6, .03), (FX + .34, y, z + .82), bevel=0, m=IRO)); [add(rbox('bb', (.014, .014, .86), (FX + .34, y - .8 + i * .1, z + .40), bevel=0, m=IRO)) for i in range(17)]; add(rbox('bf', (.36, 1.7, .06), (FX + .19, y, z - .04), bevel=.01, seg=1, m=STL))
for i, y in enumerate(np.arange(-17.5, 18, 2.9)):
    for j, (z, h) in enumerate(((6.5, 2.1), (9.7, 1.9))): hwin(y, z, h, (i * 7 + j * 3) % 5 < 2)
for y in (-17.5, -14.6, -11.7, -8.8, 8.8, 11.7, 14.6, 17.5): hwin(y, 1.25, 2.3, y in (-8.8, 11.7, -14.6))
# canopy (porte-cochere): coffered soffit, beams, paired columns
X0, X1, Y0, Y1 = FX, 4.6, -6.4, 6.4; add(mesh('sof', [(X0, Y0, CH + .55), (X1, Y0, CH + .55), (X1, Y1, CH + .55), (X0, Y1, CH + .55)], [(3, 2, 1, 0)], STL, 0))
for x in (X0 + .3, -2.6, 1.0, X1 - .35): add(rbox('bm', (.55, Y1 - Y0, .55), (x, 0, CH + .30), bevel=.03, seg=2, m=STL)); [molding((x + s * .275, Y0, CH + .30), (x + s * .275, Y1, CH + .30), (s, 0, 0), .55) for s in (-1, 1)]
for y in (Y0 + .3, -2.1, 2.1, Y1 - .3): add(rbox('bm2', (X1 - X0, .55, .52), ((X0 + X1) / 2, y, CH + .315), bevel=.03, seg=2, m=STL)); [molding((X0, y + s * .275, CH + .30), (X1, y + s * .275, CH + .30), (0, s, 0), .55) for s in (-1, 1)]
for a, b, n in (((X1, Y0, 0), (X1, Y1, 0), (1, 0, 0)), ((X0, Y0, 0), (X1, Y0, 0), (0, -1, 0)), ((X0, Y1, 0), (X1, Y1, 0), (0, 1, 0))):
    c = (Vector(a) + Vector(b)) / 2; ln = (Vector(b) - Vector(a)).length; add(rbox('fas', (.12 if n[0] else ln + .2, ln + .2 if n[0] else .12, 1.0), (c.x, c.y, CH + .55), bevel=.02, seg=1, m=STL)); molding(Vector(a) + Vector((0, 0, CH + 1.0)), Vector(b) + Vector((0, 0, CH + 1.0)), n, 1.2); molding(Vector(a) + Vector((0, 0, CH + .32)), Vector(b) + Vector((0, 0, CH + .32)), n, .4)
def column(x, y, base=1.0):
    add(rbox('cb', (.95, .95, base), (x, y, base / 2), bevel=.03, seg=2, m=STO)); add(rbox('cbt', (1.05, 1.05, .12), (x, y, base), bevel=.03, seg=2, m=STL))
    P = [(.40, 0), (.40, .08), (.36, .10), (.39, .16), (.35, .20), (.31, .24)] + [(.31 - .055 * ss(.3, 1, t), .24 + t * (CH - base - .62)) for t in np.linspace(0, 1, 14)] + [(.28, CH - base - .36), (.255, CH - base - .32), (.255, CH - base - .24), (.33, CH - base - .16), (.36, CH - base - .12)]
    add(lathe('col', P, 40, STL, (x, y, base + .05), smooth=30)); add(rbox('cc', (.78, .78, .14), (x, y, CH - .03), bevel=.02, seg=2, m=STL))
for y in (-5.85, 5.85): column(3.95, y); column(-2.75, y)
# lanterns
def lantern(x, y, z, s=1., chain=1.):
    q = [lathe('la', [(.05, -.06), (.10, -.02), (.125, 0), (.12, .02)], 8, IRO, smooth=10), lathe('lt', [(.205, .52), (.215, .55), (.13, .64), (.09, .72), (.04, .76), (.04, .82), (0, .84)], 8, IRO, smooth=10)]
    for a in range(8): t = rad(a * 45); q.append(tube('lb', [(.12 * math.cos(t), .12 * math.sin(t), .0), (.205 * math.cos(t), .205 * math.sin(t), .53)], .009, 5, IRO)); q.append(rbox('cr', (.03, .012, .07), (.21 * math.cos(t), .21 * math.sin(t), .58), (0, 0, a * 45), .004, 1, IRO))
    g = lathe('lg', [(.112, .02), (.192, .51)], 8, GLO, smooth=10); q.append(g); k = int(chain / .055)
    for i in range(k): q.append(place(tube('ch', [(.012 * math.cos(t), 0, .022 * math.sin(t)) for t in np.linspace(0, 2 * pi, 10, endpoint=False)], .004, 4, IRO, True), (0, 0, .86 + i * .04), (0, 0, 90 * (i % 2))))
    for a in q: place(a, (x, y, z), scale=(s, s, s)); add(a)
LN = [(-.8, 0, 3.0, 1.35), (-4.4, -4.2, 3.35, 1.), (-4.4, 4.2, 3.35, 1.), (2.8, -4.2, 3.35, 1.), (2.8, 4.2, 3.35, 1.)]
for x, y, z, s in LN: lantern(x, y, z, s, (CH + .55 - z) / s - .85)
WL = [(FX + .45, -1.62, 2.05), (FX + .45, 1.62, 2.05)]
for x, y, z in WL: lantern(x, y, z, .62, 0); add(tube('wb', spline([(FX + .05, y, z + .35), (FX + .20, y, z + .75), (FX + .42, y, z + .70), (x, y, z + .53)], 20), .014, 8, IRO)); add(rbox('wbp', (.03, .12, .34), (FX + .03, y, z + .40), bevel=.01, seg=2, m=IRO))
# name over the door and the notice board
add(text('name', 'THE LONG WAY', .30, .022, SGN, (FX + .16, 0, 4.18), (90, 0, 90), SER)); add(rbox('nb', (.05, 3.1, .48), (FX + .12, 0, 4.18), bevel=.012, seg=2, m=WOD))
add(lathe('ns', [(.20, .15), (.20, .17), (.03, .19), (.02, .25), (.02, 1.05), (0, 1.05)], 28, BRA, (-3.9, 1.35, 0))); bd = [rbox('nbd', (.03, .60, .46), (0, 0, 1.30), bevel=.006, seg=2, m=BRA), rbox('nbf', (.012, .54, .40), (.014, 0, 1.30), bevel=.002, m=WOD), text('n1', 'PRIVATE EVENING', .047, .003, SGN, (.022, 0, 1.415), (90, 0, 90), SER), text('n2', 'Abbie & Farid', .075, .003, SGN, (.022, 0, 1.315), (90, 0, 90), 'C:/Windows/Fonts/georgiai.ttf'), text('n3', 'Entire venue reserved', .036, .003, SGN, (.022, 0, 1.225), (90, 0, 90), SER), text('n4', 'No closing time', .036, .003, SGN, (.022, 0, 1.165), (90, 0, 90), SER)]
for a in bd: place(a, (-3.9, 1.35, 0), (0, 0, -8)); add(a)
# planting
def leavesat(tips, n, spread, L, W, m, r):
    V = []; F = []
    for t in tips:
        for _ in range(n):
            c = t + Vector((r.gauss(0, spread), r.gauss(0, spread), r.gauss(0, spread * .8))); a = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized(); b = a.cross(Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1)))).normalized(); i = len(V); V += [c - a * L, c + b * W, c + a * L, c - b * W]; F.append((i, i + 1, i + 2, i + 3))
    return mesh('lv', V, F, m, 0)
def pot(x, y, s=1.): add(lathe('pot', [(0, 0), (.24, 0), (.27, .04), (.25, .09), (.34, .30), (.40, .50), (.42, .56), (.46, .58), (.46, .65), (.41, .66), (.39, .60), (0, .58)], 36, TER, (x, y, .13 if x < -3 else 0), smooth=35)) ; add(lathe('soi', [(.39, .605), (0, .62)], 20, SOI, (x, y, .13 if x < -3 else 0)))
def olive(x, y, seed):
    r = random.Random(seed); pot(x, y); z = .72; tips = []
    for k in range(3):
        a = k * 2.1 + r.uniform(-.3, .3); P = spline([(x, y, z), (x + .05 * math.cos(a), y + .05 * math.sin(a), z + .5), (x + .16 * math.cos(a), y + .16 * math.sin(a), z + 1.1), (x + .30 * math.cos(a), y + .30 * math.sin(a), z + 1.55)], 14); add(tube('ot', P, .038, 7, BAR, scale=lambda t: 1 - .55 * t))
        for j in range(9): b = r.uniform(0, 6.28); q = P[r.randint(8, 14)]; e = q + Vector((math.cos(b) * r.uniform(.15, .55), math.sin(b) * r.uniform(.15, .55), r.uniform(-.05, .55))); add(tube('ob', [q, q.lerp(e, .5) + Vector((0, 0, .05)), e], .010, 4, BAR, scale=lambda t: 1 - .6 * t)); tips += [e, q.lerp(e, .7)]
    add(leavesat(tips, 34, .125, .052, .0125, LEA, r))
def topiary(x, y, seed):
    r = random.Random(seed); pot(x, y); add(tube('tt', [(x, y, .7), (x, y, 1.35)], .022, 7, BAR)); pts = []
    for cz, rr in ((1.62, .34),):
        for _ in range(260): v = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized(); pts.append(Vector((x, y, cz)) + v * rr * r.uniform(.86, 1.02))
        add(lathe('tb', [(.30 * math.sin(t), cz - .30 * math.cos(t)) for t in np.linspace(0, pi, 12)], 18, BOX, (x, y, 0), smooth=180))
    add(leavesat(pts, 4, .02, .024, .014, BOX, r))
olive(-3.75, -3.0, 1); olive(-3.75, 4.3, 2); olive(5.2, -3.4, 3); olive(5.2, 3.2, 4); topiary(FX + .75, -2.05, 5); topiary(FX + .75, 2.05, 6)
for y in (-8.5, 8.5, 12, -12):  # clipped hedges along the facade
    add(rbox('hd', (.7, 2.6, .75), (FX + .8, y, .5), bevel=.10, seg=3, m=BOX)); r = random.Random(int(y * 3)); add(leavesat([Vector((FX + .8 + r.uniform(-.36, .36), y + r.uniform(-1.3, 1.3), .88)) if r.random() < .5 else Vector((FX + 1.16, y + r.uniform(-1.3, 1.3), r.uniform(.2, .88))) for _ in range(240)], 4, .03, .028, .016, BOX, r))
for y in np.arange(-24, 26, 4.8): add(lathe('bol', [(.10, 0), (.10, .06), (.07, .10), (.06, .62), (.085, .66), (.085, .72), (0, .80)], 16, IRO, (6.6, y, 0)))
SP = os.environ.get('SCRATCH', BUILD); ho = join('hotel', o); print('BUILT', len(ho.data.polygons), flush=True)
def L(kind, loc, e, col, r=.1, rot=None, size=None):
    l = bpy.data.objects.new('L', bpy.data.lights.new('L', kind)); l.data.energy = e; l.data.color = col; l.location = loc; S.collection.objects.link(l)
    if kind == 'POINT': l.data.shadow_soft_size = r
    else: l.data.shape = 'RECTANGLE'; l.data.size, l.data.size_y = size; l.rotation_euler = [rad(a) for a in rot]
def lights():
    world((.12, .16, .30), .35)
    for x, y, z, s in LN: L('POINT', (x, y, z + .28 * s), 150 * s, (1, .66, .34), .17 * s)
    for x, y, z in WL: L('POINT', (x + .02, y, z + .16), 38, (1, .66, .34), .09)
    L('AREA', (FX - 2.5, 0, 3.3), 260, (1, .72, .42), rot=(0, 0, 0), size=(3.6, 1.6)); L('AREA', (FX - .75, -4.1, 1.7), 60, (1, .70, .38), rot=(0, -90, 0), size=(2.6, 1.6)); L('AREA', (FX - .75, 4.1, 1.7), 60, (1, .70, .38), rot=(0, -90, 0), size=(2.6, 1.6))
    for y in (-12, 12): L('POINT', (0, y, 4.5), 160, (1, .64, .32), .15)
    GLO.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0 if MODE == 'bake' else 8
if MODE == 'preview':
    lights(); V = {'a': ((-.38, -13, 1.25), (-2.6, 0, 2.6), 62), 'b': ((-1.2, -.2, 1.5), (FX, .1, 2.1), 74), 'c': ((-.38, -4.5, 1.2), (-2.4, 1.5, 2.6), 70)}
    preview(f'{SP}/ho_{ARGS[1]}.png', *V[ARGS[1]], w=480, h=640, samples=22)
elif MODE == 'bake':
    # Three atlases: what you walk past gets millimetres, what you drive past gets centimetres. The cobbles are drawn live, so they only bounce light here.
    lights(); dA.hide_render = dB.hide_render = True; me = ho.data; NP = len(me.polygons)
    ce = np.empty(NP * 3, np.float32); me.polygons.foreach_get('center', ce); ce = ce.reshape(-1, 3); mi = np.empty(NP, np.int32); me.polygons.foreach_get('material_index', mi)
    cob = mi == [m.name for m in me.materials].index('cobble'); near = (np.abs(ce[:, 1]) < 3.3) & (ce[:, 0] < -3.4) & (ce[:, 2] < 4.7); mid = (np.abs(ce[:, 1]) < 6.7) & (ce[:, 2] < 6.0) & (ce[:, 0] > FX - 3.4)
    tag = np.where(cob, 3, np.where(near, 0, np.where(mid, 1, 2))); parts = []
    import bmesh
    for t, nm in enumerate(('hotel_door', 'hotel_mid', 'hotel_far', 'ground')):
        o2 = ho.copy(); o2.data = me.copy(); o2.name = o2.data.name = nm; S.collection.objects.link(o2); bm = bmesh.new(); bm.from_mesh(o2.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if tag[f.index] != t], context='FACES'); bm.to_mesh(o2.data); bm.free(); parts.append(o2)
    bpy.data.objects.remove(ho); [unwrap2([q], .0012) for q in parts[:3]]; export('hotel', parts[:3] + [dA, dB]); print('FLIPPED', FLIPPED)
    for q, px in zip(parts[:3], (2048, 2048, 1024)): np.save(f'{BUILD}/{q.name}.npy', bake([q], px, int(ARGS[3])).astype(np.float32))
