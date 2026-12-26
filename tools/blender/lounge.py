import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
import random
MODE = ARGS[0] if ARGS else 'preview'; S = reset(int(ARGS[2]) if len(ARGS) > 2 else 0); R = random.Random(5)
# Viewer sits at (0,-1.0,1.2) looking +y; round table at the origin; arched window front-left; panelled corner at right.
PAN = mat('panel', '#5b3420', .45, tex='walnut', scale=.9, tint='#a07a66'); TAB = mat('table_top', '#6d4126', .28, tex='walnut', scale=.62); TBD = mat('table_wood', '#4a2a18', .4, tex='walnut', scale=1.4)
FLO = mat('floor', '#5a3821', .4, tex='parquet', scale=.8); IRO = mat('iron', '#121214', .45, .5); CEI = mat('ceiling', '#3a2a20', .8); STO = mat('stone', '#b5a48a', .85, tex='stone', scale=.6)
BRA = mat('brass', '#b8873c', .26, 1.); BRO = mat('brass_old', '#8a6226', .38, 1.); POR = mat('porcelain', '#efe6d6', .14); GLD = mat('gold', '#d8a24a', .22, 1.); TEA = mat('chai', '#a8693d', .12)
WAX = mat('candle', '#ecd9ae', .5); WIC = mat('wick', '#120c08', 1.); GLS = mat('glass', '#ffffff', .03); SHA = mat('shade', '#e8c89a', .9, emit='#ffb765', estr=0); LEA = mat('leather', '#4a2318', .5, nrm='leather_n', scale=5, nstr=.5)
PET = mat('petal', '#e8574a', .75); PEC = mat('petal_core', '#2a1c14', .9); PEY = mat('petal_eye', '#d9b13a', .8); STE = mat('stem', '#4d6b35', .7); LAV = mat('lavender', '#7f6bb5', .8); WAT = mat('water', '#ffffff', .02)
VEL = mat('curtain', '#5c1f1c', .95, nrm='fabric_n', scale=6); BAK = mat('bakelite', '#4b1f12', .22); FAB = mat('grille', '#b08a55', .95, nrm='fabric_n', scale=10); DIA = mat('dial', '#000000', .4, emit='#ffcf7a', estr=0); RUG = mat('rug', '#5a2420', 1., nrm='fabric_n', scale=3)
BOOK = [mat(f'book{i}', c, .75) for i, c in enumerate(('#6b2a22', '#23404e', '#a88238', '#37523a', '#cdbf9f'))]
TH = .74; st = []; YW = 1.75; XR = 1.62; XL = -2.3; ZC = 2.95
def add(*a): st.extend(a)
# ---- shell ----
add(mesh('floor', [(XL - .5, -2.6, 0), (XR, -2.6, 0), (XR, YW, 0), (XL - .5, YW, 0)], [(0, 1, 2, 3)], FLO, 0)); add(mesh('ceil', [(XL - .5, -2.6, ZC), (XR, -2.6, ZC), (XR, YW, ZC), (XL - .5, YW, ZC)], [(3, 2, 1, 0)], CEI, 0))
for x in (-1.9, -.7, .5): add(rbox('beam', (.16, 4.4, .18), (x, -.4, ZC - .08), bevel=.012, seg=2, m=PAN))
for y in (-1.2, .3): add(rbox('beam', (4.2, .16, .15), (-.4, y, ZC - .07), bevel=.012, seg=2, m=PAN))
# window wall with an arched opening
WX, WW, WZ, WH = -.62, .92, .92, 1.12  # centre x, half width, sill z, height to spring line
arch = [(WX + WW, WZ)] + [(WX + WW * math.cos(t), WZ + WH + WW * .82 * math.sin(t)) for t in np.linspace(0, pi, 33)] + [(WX - WW, WZ)]
def ring(y0, y1, off0, off1, m, nm):
    P = [(WX + (x - WX) * (1 + o_ / WW), y, WZ - (o_ if z == WZ else 0) + (z - WZ) * (1 + (o_ / (WH + WW)))) for y, o_ in ((y0, off0), (y1, off1)) for x, z in arch]; n = len(arch)
    return mesh(nm, P, [(i, i + 1, i + 1 + n, i + n) for i in range(n - 1)] + [(n - 1, 0, n, 2 * n - 1)], m, 40)
V = [(x, YW, z) for x, z in arch]; n = len(arch); outer = []
for x, z in arch:  # wall = radial strip from the arch to the room rectangle
    dx, dz = x - WX, z - (WZ + WH * .7); k = min((XR - WX) / dx if dx > 1e-6 else ((XL - .5) - WX) / dx if dx < -1e-6 else 1e9, (ZC - (WZ + WH * .7)) / dz if dz > 1e-6 else -(WZ + WH * .7) / dz if dz < -1e-6 else 1e9); outer.append((WX + dx * k, YW, WZ + WH * .7 + dz * k))
corners = [(XR, YW, ZC), (XL - .5, YW, ZC), (XL - .5, YW, 0), (XR, YW, 0)]; V += outer + corners; F = [(i, i + 1, i + 1 + n, i + n) for i in range(n - 1)] + [(n - 1, 0, n, 2 * n - 1)]
for ci, (cx, _, cz) in enumerate(corners):
    for i in range(n):
        a, b = outer[i], outer[(i + 1) % n]
        if (abs(a[0] - cx) < 1e-6 and abs(b[2] - cz) < 1e-6) or (abs(a[2] - cz) < 1e-6 and abs(b[0] - cx) < 1e-6): F.append((n + i, n + (i + 1) % n, 2 * n + ci)[::1])
w = mesh('wwall', V, F, PAN, 0); bm = bmesh.new(); bm.from_mesh(w.data); [f.normal_flip() for f in bm.faces if f.normal.y > 0]; bm.to_mesh(w.data); bm.free(); add(w)
add(ring(YW, YW + .30, 0, 0, PAN, 'reveal')); add(sweep('archtrim', [(x, YW - .012, z) for x, z in arch], [(-.05, -.02), (.05, -.02), (.05, .012), (.03, .03), (-.03, .03), (-.05, .012)], PAN)); add(sweep('archtrim2', [(WX + (x - WX) * 1.13, YW - .02, WZ + (z - WZ) * 1.07) for x, z in arch], [(-.018, -.018), (.018, -.018), (.018, .018), (-.018, .018)], PAN))
add(rbox('sill', (2.25, .46, .05), (WX, YW + .06, WZ - .02), bevel=.014, seg=3, m=TBD))
yy = YW + .20; add(sweep('wframe', [(WX + (x - WX) * .97, yy, z) for x, z in arch], [(-.028, -.025), (.028, -.025), (.028, .025), (-.028, .025)], IRO)); add(rbox('wbot', (WW * 2, .05, .06), (WX, yy, WZ + .03), bevel=.006, seg=2, m=IRO))
def az(x): q = max(0, 1 - ((x - WX) / WW) ** 2); return WZ + WH + WW * .82 * math.sqrt(q)
for x, t in ((WX, .052), (WX - WW / 2, .022), (WX + WW / 2, .022)): add(rbox('mv', (t, .045, az(x) - WZ), (x, yy, (az(x) + WZ) / 2), bevel=.005, seg=2, m=IRO))
for k in range(1, 5): z = WZ + k * WH / 3.35; hw = WW if z < WZ + WH else WW * math.sqrt(max(0, 1 - ((z - WZ - WH) / (WW * .82)) ** 2)); add(rbox('mh', (hw * 2, .042, .022), (WX, yy, z), bevel=.004, seg=1, m=IRO))
add(tube('latch', [(WX + .03, yy - .04, 1.52), (WX + .03, yy - .05, 1.40), (WX + .05, yy - .05, 1.36)], .008, 8, IRO))
win = mesh('window_glass', [(WX - WW, yy + .02, WZ), (WX + WW, yy + .02, WZ), (WX + WW, yy + .02, WZ + WH + WW * .82), (WX - WW, yy + .02, WZ + WH + WW * .82)], [(0, 1, 2, 3)], GLS, 0, [(0, 0), (1, 0), (1, 1), (0, 1)])
for s in (-1, 1):  # velvet curtains
    x0 = WX + s * 1.16; add(grid('curt', lambda u, v: (x0 + s * (u - .5) * .36 * (1 - .35 * math.exp(-((v - .42) / .2) ** 2)) , YW - .09 - .035 * math.sin(u * 2 * pi * 5.5 + v * 1.2) * (1 - .4 * math.exp(-((v - .42) / .15) ** 2)), .04 + v * 2.62), 70, 24, VEL, smooth=180, flip=False)); add(tube('tie', [(x0 + .15 * math.cos(t), YW - .09 + .06 * math.sin(t), 1.14 + .02 * math.cos(t)) for t in np.linspace(0, 2 * pi, 24, endpoint=False)], .010, 6, GLD, True))
add(tube('rod', [(WX - 1.45, YW - .10, 2.70), (WX + 1.45, YW - .10, 2.70)], .014, 10, BRA)); [add(lathe('fin', [(0, .05), (.02, .035), (.028, .012), (.016, -.005), (.018, -.02), (0, -.02)], 16, BRA, (WX + s * 1.46, YW - .10, 2.70), (0, s * 90, 0))) for s in (-1, 1)]
# panelling (raised & fielded)
def panel(c, w, h, axis):
    P = [rbox('pf', (w, .02, h), bevel=.008, seg=2, m=PAN), place(sweep('pm', [(-w / 2 - .02, 0, -h / 2 - .02), (w / 2 + .02, 0, -h / 2 - .02), (w / 2 + .02, 0, h / 2 + .02), (-w / 2 - .02, 0, h / 2 + .02)], [(-.014, -.012), (.014, -.012), (.014, .006), (.004, .016), (-.014, .008)], PAN, True, smooth=30), (0, -.008, 0)), rbox('pc', (w - .13, .016, h - .13), (0, -.012, 0), bevel=.0075, seg=2, m=PAN)]
    for p in P: place(p, c, (0, 0, 0 if axis == 'y' else -90)); add(p)
for x in (1.28,): panel((x, YW - .012, .45), .46, .60, 'y'); panel((x, YW - .012, 1.72), .46, 1.55, 'y')
for y in (1.30, .52, -.26, -1.04, -1.82): panel((XR - .012, y, .45), .60, .60, 'x'); panel((XR - .012, y, 1.72), .60, 1.55, 'x')
for x in (-1.95,): panel((x, YW - .012, .45), .3, .60, 'y')
for x in (-1.15, -.55, .05, .62): panel((x, YW - .012, .42), .46, .52, 'y')
rail = [(0, -.03), (.022, -.025), (.030, 0), (.022, .02), (.012, .03), (0, .03)]
def trim(z, s): 
    for a, b, d in (((XL - .5, YW, z), (XR, YW, z), 0), ((XR, YW, z), (XR, -2.6, z), 1)):
        prof = [(a[0] + (-(p * s) if d else 0), a[1] + (0 if d else -(p * s)), z + q * s) for p, q in rail]; prof2 = [(b[0] + (-(p * s) if d else 0), b[1] + (0 if d else -(p * s)), z + q * s) for p, q in rail]; add(mesh('rail', prof + prof2, [(i, i + 6, (i + 1) % 6 + 6, (i + 1) % 6) for i in range(5)], PAN, 20))
trim(.06, 2.); trim(ZC - .12, 3.2)
prof = lambda y: None
add(mesh('crail', [(XR - p, y, .84 + q) for y in (YW, -2.6) for p, q in rail], [(i, i + 6, i + 7, i + 1) for i in range(5)], PAN, 20)); add(mesh('crail2', [(x, YW - p, .84 + q) for x in (.36, XR) for p, q in rail], [(i, i + 6, i + 7, i + 1) for i in range(5)], PAN, 20))
rside = mesh('rwall', [(XR, YW, 0), (XR, -2.6, 0), (XR, -2.6, ZC), (XR, YW, ZC)], [(0, 1, 2, 3)], PAN, 0); add(rside)
# left wall: bookcase; back wall
add(mesh('lwall', [(XL - .5, -2.6, 0), (XL - .5, YW, 0), (XL - .5, YW, ZC), (XL - .5, -2.6, ZC)], [(0, 1, 2, 3)], PAN, 0)); add(mesh('bwall', [(XR, -2.6, 0), (XL - .5, -2.6, 0), (XL - .5, -2.6, ZC), (XR, -2.6, ZC)], [(0, 1, 2, 3)], PAN, 0))
for y in (-1.9, -.95, 0, .95): add(rbox('bcv', (.36, .05, 2.5), (XL - .32, y, 1.27), bevel=.006, seg=1, m=PAN))
for k in range(7):
    z = .10 + k * .40; add(rbox('bch', (.36, 2.9, .035), (XL - .32, -.475, z), bevel=.005, seg=1, m=PAN))
    if k < 6:
        y = -1.84
        while y < .88:
            b = R.uniform(.022, .055); h = R.uniform(.20, .32)
            if R.random() > .07 and all(abs(y + b / 2 - q) > .05 for q in (-.95, 0)): add(rbox('bk', (R.uniform(.16, .22), b * .94, h), (XL - .28, y + b / 2, z + .018 + h / 2), (R.uniform(-1, 1) if R.random() < .9 else 9, 0, 0), .003, 1, R.choice(BOOK)))
            y += b
# sconces on the right wall and beside the window
sh = []
def sconce(x, y, rz):
    q = [rbox('sp', (.07, .014, .20), (0, -.012, 0), bevel=.006, seg=3, m=BRA), tube('sa', spline([(0, -.02, -.04), (0, -.10, -.07), (0, -.13, .0), (0, -.13, .06)], 16), .007, 8, BRA), lathe('sc', [(0, .055), (.03, .06), (.032, .072), (.014, .075), (.012, .13)], 16, BRA, (0, -.13, 0)), lathe('scn', [(.012, .075), (.012, .15), (0, .15)], 12, WAX, (0, -.13, 0))]
    for a in q: place(a, (x, y, 1.72), (0, 0, rz)); add(a)
    a = lathe('shade', [(.085, .10), (.0555, .235), (.054, .235), (.0835, .10)], 32, SHA, (0, -.13, 0)); place(a, (x, y, 1.72), (0, 0, rz)); sh.append(a)
sconce(XR, .13, -90); sconce(XR, .91, -90); sconce(.80, YW, 0); sconce(XR, -1.43, -90)
# ---- table & chairs ----
RT = .60
tab = [lathe('tt', [(0, TH), (RT - .02, TH), (RT - .004, TH - .004), (RT, TH - .014), (RT - .003, TH - .026), (RT - .018, TH - .034), (RT - .03, TH - .036), (0, TH - .036)], 96, TAB, smooth=30)]
add(lathe('tleg', [(.06, TH - .036), (.055, .62), (.035, .56), (.05, .50), (.065, .40), (.045, .28), (.07, .22), (.07, .18), (0, .18)], 28, TBD))
for a in (45, 135, 225, 315): c, s = math.cos(rad(a)), math.sin(rad(a)); add(sweep('tf', spline([(c * .04, s * .04, .21), (c * .18, s * .18, .19), (c * .33, s * .33, .06), (c * .40, s * .40, .025)], 14), [(-.022, -.02), (.022, -.02), (.022, .02), (-.022, .02)], TBD))
def chair(x, y, rz):
    q = [lathe('cs', [(.0, .478), (.17, .474), (.205, .470), (.212, .458), (.205, .444), (0, .444)], 40, TBD), pad('cp', .36, .36, .03, LEA, 24, 24, p=2.6, loc=(0, 0, .470))]
    for a in (45, 135, 225, 315): c, s = math.cos(rad(a)), math.sin(rad(a)); q.append(tube('cl', [(c * .16, s * .16, .45), (c * .20, s * .20, .22), (c * .235, s * .235, 0)], .016, 10, TBD, scale=lambda t: 1 - .25 * t))
    q.append(tube('cr', [(.165 * math.cos(t), .165 * math.sin(t), .24) for t in np.linspace(0, 2 * pi, 32, endpoint=False)], .009, 8, TBD, True))
    for w, h, r in ((.195, .47, .0145), (.125, .37, .010)): q.append(tube('cb', spline([(-w * .86, .15, .45), (-w, .20, .60), (-w * .96, .245, .45 + h * .72), (0, .275, .45 + h), (w * .96, .245, .45 + h * .72), (w, .20, .60), (w * .86, .15, .45)], 48), r, 10, TBD))
    for a in q: place(a, (x, y, 0), (0, 0, rz)); add(a)
chair(.72, .62, -48); chair(-.98, .10, 78)
# ---- objects on the table ----
def cup(x, y, rz):
    P = [(0, .006), (.022, .006), (.025, 0), (.027, .002), (.026, .010), (.036, .018), (.047, .034), (.0515, .052), (.053, .066), (.0522, .0672), (.0505, .066), (.049, .052), (.044, .034), (.033, .021), (0, .016)]
    c = [lathe('cup', P, 56, POR, (0, 0, .012), smooth=70), lathe('crim', [(.0533, .0655), (.0534, .0668), (.0522, .0676), (.0510, .0668)], 56, GLD, (0, 0, .012)), lathe('cfoot', [(.0275, .0015), (.0275, .004), (.0262, .005)], 40, GLD, (0, 0, .012)),
         sweep('hnd', spline([(.0495, 0, .068), (.066, 0, .074), (.082, 0, .062), (.078, 0, .042), (.060, 0, .032), (.0465, 0, .034)], 26), [(.0035 * math.cos(a), .0052 * math.sin(a)) for a in np.linspace(0, 2 * pi, 10, endpoint=False)], POR, smooth=70)]
    s = [grid('sauc', lambda u, v: ((lambda r, h: (r * math.cos(u * 2 * pi), r * math.sin(u * 2 * pi), h + (.0016 * math.cos(u * 2 * pi * 12) * ss(.75, 1, v))))(*[float(np.interp(v, [0, .3, .42, .5, .8, 1], a)) for a in ([0, .030, .034, .042, .068, .081], [.006, .006, .005, .007, .013, .019])])), 72, 20, POR, closed_u=True, smooth=70), lathe('sbot', [(.081, .0185), (.066, .009), (.04, .001), (0, .001)], 72, POR, smooth=60), tube('srim', [(.0812 * math.cos(t), .0812 * math.sin(t), .0192 + .0016 * math.cos(t * 12)) for t in np.linspace(0, 2 * pi, 96, endpoint=False)], .0009, 6, GLD, True)]
    t = lathe('tea', [(.0490, .0545), (0, .0545)], 48, TEA, (0, 0, .012))
    for a in c + s + [t]: place(a, (x, y, TH), (0, 0, rz))
    return c, s, t
c1, s1, t1 = cup(-.27, -.20, 200); c2, s2, t2 = cup(.09, .27, -15)
spoon = []
for x, y, r in ((-.215, -.262, 28), (.147, .222, 60)): spoon += [place(sweep('sph', spline([(0, 0, .023), (.03, 0, .025), (.075, 0, .021), (.09, 0, .018)], 14), [(-.0008, -.0022), (.0008, -.0022), (.0008, .0022), (-.0008, .0022)], GLD), (x, y, TH), (0, 0, r)), place(grid('spb', lambda u, v: ((-.011 + .013 * v * math.cos(u * 2 * pi)), .0085 * v * math.sin(u * 2 * pi), .0215 + .003 * v * v), 20, 6, GLD, closed_u=True, smooth=180), (x, y, TH), (0, 0, r))]
def stick(x, y, h, seed):
    r = random.Random(seed); b = lathe('hold', [(0, 0), (.044, 0), (.047, .004), (.045, .009), (.036, .013), (.022, .017), (.012, .026), (.010, .036), (.016, .042), (.017, .048), (.010, .055), (.009, .066), (.014, .074), (.020, .080), (.026, .083), (.027, .086), (.020, .088), (.0135, .088), (.0135, .104), (.0125, .105)], 40, BRO, (x, y, TH), smooth=60)
    ph = [r.uniform(0, 6) for _ in range(3)]
    c = grid('cndl', lambda u, v: ((lambda a, rr: (x + rr * math.cos(a), y + rr * math.sin(a), TH + .095 + h * v + (.004 * math.sin(a * 2 + ph[0]) if v > .97 else 0)))(u * 2 * pi, (.0112 + .0006 * math.sin(u * 2 * pi * 3 + ph[1]) + .0004 * math.sin(v * 30)) * (1 if v < .985 else .86))), 28, 40, WAX, closed_u=True, smooth=180); top = lathe('ctop', [(.0098, .0), (.006, -.003), (0, -.0035)], 20, WAX, (x, y, TH + .095 + h), smooth=60)
    dr = [tube('drip', spline([(x + .0112 * math.cos(a), y + .0112 * math.sin(a), TH + .095 + h), (x + .0126 * math.cos(a), y + .0126 * math.sin(a), TH + .095 + h - L * .5), (x + .0130 * math.cos(a), y + .0130 * math.sin(a), TH + .095 + h - L)], 8), .0021, 7, WAX, scale=lambda t: .7 + .6 * t) for a, L in [(r.uniform(0, 6.28), r.uniform(.02, .09)) for _ in range(9)]]
    return [b, c, top, *dr, tube('wick', [(x, y, TH + .09 + h), (x + .001, y, TH + .10 + h), (x + .003, y, TH + .106 + h)], .0009, 5, WIC)]
CN = [(.345, .085, .175, 1), (.435, -.075, .135, 2)]; can = [q for c in CN for q in stick(*c)]
# brass tent card
bx, by, br = -.235, .165, 22
card = [place(rbox('bc', (.135, .0022, .078), bevel=.0008, seg=2, m=BRA), (bx + .012 * math.sin(rad(br)) * s, by - .020 * s, TH + .0375), (s * 15, 0, br)) for s in (1, -1)]
# bottle vase, poppies, lavender
vx, vy = -.055, .235
vase = lathe('vase', [(0, .002), (.028, .002), (.033, .006), (.034, .012), (.034, .062), (.030, .072), (.016, .080), (.0135, .084), (.0135, .098), (.0165, .100), (.0165, .104), (.0125, .104), (.0115, .098), (.0115, .084), (.028, .070), (.0315, .062), (.0315, .012), (.029, .006), (0, .006)], 40, GLS, (vx, vy, TH), smooth=60)
water = lathe('water', [(0, .007), (.031, .008), (.031, .050), (0, .050)], 32, WAT, (vx, vy, TH), smooth=40)
fl = []
def poppy(tip, face, s, seed):
    r = random.Random(seed); P = spline([(vx + r.uniform(-.008, .008), vy, TH + .012), (vx + (tip[0]) * .15, vy + tip[1] * .15, TH + .10), (vx + tip[0] * .75, vy + tip[1] * .75, TH + tip[2] * .82), (vx + tip[0], vy + tip[1], TH + tip[2])], 24); fl.append(tube('stem', P, .0015, 6, STE)); f = Vector(face).normalized(); q = f.to_track_quat('Z', 'Y').to_matrix().to_4x4(); M = Matrix.Translation(P[-1]) @ q; b = []
    for k in range(6):
        a0 = k * 60 + (30 if k % 2 else 0) + r.uniform(-8, 8); inner = k % 2; L = s * (1. if not inner else .88)
        def pf(u, v, a0=a0, L=L, inner=inner, p=r.uniform(0, 6)):
            a = (u - .5) * rad(118) * (.35 + .65 * v ** .6); rr = L * v * (1 - .10 * (2 * u - 1) ** 2 + .05 * math.sin(u * 19 + p) * v); cup_ = .62 * L * v ** 1.7 * (1.15 if inner else .8) + .055 * L * math.sin(u * 13 + p) * v * v
            return (rr * math.cos(a + rad(a0)), rr * math.sin(a + rad(a0)), cup_ + .002 * inner)
        b.append(grid('pet', pf, 16, 10, PET, smooth=180))
    b.append(lathe('core', [(0, .012), (.004, .0115), (.0062, .009), (.0055, .003), (0, 0)], 14, PEY))
    for k in range(34): a = r.uniform(0, 6.28); d = r.uniform(.007, .013); b.append(rbox('stam', (.0016, .0016, .0022), (d * math.cos(a), d * math.sin(a), .006 + r.uniform(0, .006)), bevel=0, m=PEC if k % 3 else PEY))
    for x in b: x.data.transform(M); fl.append(x)
poppy((-.085, -.03, .205), (-.55, -.75, .55), .043, 1); poppy((.075, -.04, .175), (.45, -.9, .35), .041, 2); poppy((.012, .03, .245), (.1, -.5, .9), .036, 3)
for tip, sd in (((-.02, .012, .27), 1), ((.045, .02, .285), 2), ((-.045, .03, .24), 3)):
    r = random.Random(sd); P = spline([(vx, vy, TH + .012), (vx + tip[0] * .2, vy + tip[1] * .2, TH + .1), (vx + tip[0], vy + tip[1], TH + tip[2])], 30); fl.append(tube('ls', P, .0010, 5, STE))
    for i in range(18, 31):
        for k in range(6): a = r.uniform(0, 6.28); d = .0042 * (1.2 - (i - 18) / 20); fl.append(rbox('lf', (.0030, .0030, .0046), (P[i].x + d * math.cos(a), P[i].y + d * math.sin(a), P[i].z + r.uniform(-.002, .002)), (r.uniform(-30, 30), r.uniform(-30, 30), 0), .001, 1, LAV))
# little bakelite radio, 98.4
rx, ry, rz = .235, .395, -28
rad_ = [rbox('rb', (.175, .085, .108), (0, 0, .056), bevel=.022, seg=6, m=BAK), rbox('rg', (.082, .003, .076), (-.038, -.0425, .057), bevel=.0014, seg=2, m=FAB), rbox('rf', (.004, .004, .078), (.008, -.0425, .057), bevel=.001, m=BRA), lathe('rk', [(0, .012), (.012, .012), (.0145, .009), (.0145, 0)], 32, BRA, (.046, -.042, .030), (90, 0, 0)), lathe('rr', [(.0285, 0), (.0305, .003), (.0325, 0)], 40, BRA, (.046, -.042, .072), (90, 0, 0)), tube('rh', spline([(-.06, 0, .108), (-.055, 0, .128), (0, 0, .134), (.055, 0, .128), (.06, 0, .108)], 18), .003, 8, BRA)]
for x in (-.065, .065): rad_.append(lathe('rfoot', [(.008, 0), (.008, .004)], 14, IRO, (x, 0, 0)))
dial = lathe('dial', [(.029, .0005), (0, .0005)], 40, DIA, (.046, -.0425, .072), (90, 0, 0))
for a in rad_ + [dial]: place(a, (rx, ry, TH), (0, 0, rz))
# brass kettle on a warmer - "keep the kettle on all night"
kx, ky = -.42, .335
ket = [lathe('kb', [(0, .0), (.050, .0), (.064, .010), (.070, .032), (.064, .056), (.044, .074), (.030, .079), (.030, .083), (.026, .087), (.012, .093), (.005, .096), (.007, .102), (.006, .108), (0, .110)], 48, BRA, (0, 0, .055), smooth=55), tube('ks', spline([(.058, 0, .080), (.085, 0, .092), (.098, 0, .118), (.115, 0, .130)], 18), .009, 12, BRA, scale=lambda t: 1.25 - .65 * t), tube('kh', spline([(-.044, 0, .125), (-.040, 0, .175), (0, 0, .195), (.040, 0, .175), (.044, 0, .125)], 24), .0042, 10, TBD), lathe('kst', [(.052, .050), (.058, .050), (.058, .046), (.052, .046)], 32, IRO)]
for a in (30, 150, 270): c, s = math.cos(rad(a)), math.sin(rad(a)); ket.append(tube('kl', [(c * .055, s * .055, .048), (c * .062, s * .062, 0)], .003, 6, IRO))
ket.append(lathe('tl', [(0, .001), (.019, .001), (.019, .014), (.0175, .014), (.0175, .010), (0, .010)], 24, IRO)); 
for a in ket: place(a, (kx, ky, TH), (0, 0, 195))
print('BUILT', round(time.perf_counter(), 1), len(bpy.data.objects), flush=True); SPD = os.environ.get('SCRATCH', BUILD)
room = join('room', st); shades = join('shades', sh); table = join('table', tab); deco = join('table_deco', ket + rad_ + can + spoon + s1 + s2 + c1 + c2); cardO = pivot(join('brass_card', card), (bx, by, TH)); flow = join('flowers', fl); tea = join('tea', [t1, t2])
dial.name = 'dial'; vase.name = 'vase'; water.name = 'vase_water'; [boxuv(q) for q in (dial, vase, water)]
lit = [room, table, deco, cardO, flow]; every = lit + [shades, tea, dial, vase, water, win]
def L(kind, loc, e, col, r=.05, rot=None, size=None):
    l = bpy.data.objects.new('L', bpy.data.lights.new('L', kind)); l.data.energy = e; l.data.color = col; l.location = loc; S.collection.objects.link(l)
    if kind == 'POINT': l.data.shadow_soft_size = r
    elif kind == 'SUN': l.data.angle = rad(r); l.rotation_euler = Vector(rot).to_track_quat('-Z', 'Y').to_euler()
    else: l.data.shape = 'RECTANGLE'; l.data.size, l.data.size_y = size; l.rotation_euler = [rad(a) for a in rot]
def warm():
    for x, y in ((XR - .13, .13), (XR - .13, .91), (XR - .13, -1.43), (.80, YW - .13)): L('POINT', (x, y, 1.89), 9, (1, .66, .34), .04)
    L('AREA', (WX, YW + .5, 1.75), 5, (.45, .58, 1), rot=(90, 0, 180), size=(1.8, 1.8)); L('POINT', (-.9, -1.6, 2.3), 10, (1, .68, .40), .25)
def cand():
    for x, y, h, _ in CN: L('POINT', (x, y, TH + .095 + h + .035), 2.6, (1, .56, .22), .010)
def dawn(): L('SUN', (0, 0, 5), 5.5, (1, .70, .46), 1.2, rot=(.36, -1, -.30)); L('AREA', (WX, YW + .45, 1.75), 42, (.80, .78, 1), rot=(90, 0, 180), size=(1.8, 1.9))
if MODE == 'preview':
    win.hide_render = vase.hide_render = water.hide_render = True; world((.02, .03, .06), 1); k = ARGS[1]
    for q in (SHA, DIA): q.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 3
    if k == 'd': dawn()
    else: warm(); cand()
    VW = {'a': ((0, -1.0, 1.24), (-.05, .5, .92), 66), 'b': ((-.05, -.62, 1.02), (.02, .15, .78), 50), 'd': ((0, -1.0, 1.24), (-.05, .5, .92), 66), 'e': ((0, -1.0, 1.24), (1.3, .6, 1.1), 70)}
    preview(f'{SPD}/lo_{k}.png', *VW[k], w=420, h=560, samples=20)
if MODE == 'geo':
    unwrap2([room], .0015); unwrap2([table, deco, cardO, flow], .002); bpy.ops.wm.save_as_mainfile(filepath=f'{BUILD}/lounge.blend'); export('lounge', every)
elif MODE == 'bake':
    win.hide_render = vase.hide_render = water.hide_render = shades.hide_render = True; k = ARGS[1]; world((0, 0, 0), 0); unwrap2([room], .0015); unwrap2([table, deco, cardO, flow], .002); {'warm': warm, 'cand': cand, 'dawn': dawn}[k]()
    for m in bpy.data.materials:  # brass etc. must catch diffuse light in the bake; runtime adds the reflections
        m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 0
    for nm, ob in (('table', [table, deco, cardO, flow]), ('room', [room])): np.save(f'{BUILD}/lounge_{nm}_{k}.npy', bake(ob, 1024, int(ARGS[3])).astype(np.float32))
