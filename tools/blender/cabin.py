import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from lib import *
MODE = ARGS[0] if ARGS else 'preview'
S = reset(int(ARGS[2]) if len(ARGS) > 2 else 0)
LEA = mat('leather', '#5a2f1e', .5, nrm='leather_n', scale=6, nstr=.55)
LDK = mat('leather_dark', '#1c1614', .58, nrm='leather_n', scale=6, nstr=.55)
WOD = mat('walnut', '#6d4126', .32, tex='walnut', scale=2.2)
CHR = mat('chrome', '#c9c6c0', .18, 1.); ALU = mat('aluminium', '#8f8c88', .36, 1.); BLK = mat('gloss_black', '#050506', .08)
PLA = mat('plastic', '#131214', .62); FAB = mat('headliner', '#1b181a', .95, nrm='fabric_n', scale=8); CAR = mat('carpet', '#0c0b0c', 1.)
THR = mat('thread', '#c79a6a', .7); LED = mat('led', '#000000', .5, emit='#ffffff', estr=0); SCR = mat('screen_glass', '#050506', .12, emit='#ffffff', estr=0)
PNT = mat('car_paint', '#0b0d12', .18, .3); RUB = mat('rubber', '#08080a', .75); MIR = mat('mirror', '#ffffff', .02, 1.); GLD = mat('gold', '#d8a24a', .22, 1.)
AMB = mat('indicator', '#ff8a1a', .4, emit='#ff7a10', estr=0)
st, th, led = [], [], []          # static, thread, led strips

# ---- windscreen surface (mirrored in src/scene/windscreen.ts) ----
def W(u, v, lift=0.):
    b = math.sin(pi * v)
    return Vector((u * (.74 - .14 * v), 1.24 - .82 * v - .10 * u * u + .02 * b, .925 + .50 * v - .015 * u * u + .03 * b)) + Vector((0, .52, .85)) * lift

# ---- dashboard ----
def dy(x):  # wrap toward the doors, slight recess in the middle
    a = abs(x); return -.13 * ss(.42, .78, a) + .012 * math.cos(x * 2)
def hump(x): return .05 * math.exp(-((x - .38) / .17) ** 4)
def strip(name, prof, m, x0=-.77, x1=.77, n=72, k=10, top=False, smooth=60):
    P = spline([(0, a, b) for a, b in prof], k)
    def f(u, v):
        x = lerp(x0, x1, u); p = P[min(k, round(v * k))]; t = 1 - ss(.70, 1.2, p.y)
        return (x, p.y + dy(x) * t, p.z + (hump(x) * ss(1.2, .95, p.y) if top else 0))
    return grid(name, f, n, k, m, smooth=smooth, flip=True)
st.append(strip('dash_top', [(1.26, .915), (1.05, .938), (.84, .934), (.70, .915), (.662, .893), (.655, .872), (.672, .862)], LDK, k=26, top=True))
st.append(strip('dash_slot', [(.672, .862), (.74, .858), (.74, .838), (.676, .834)], PLA, k=9))
for z in (.8545, .8475, .8405): st.append(strip('fin', [(.676, z + .001), (.735, z + .001), (.735, z - .001), (.676, z - .001)], BLK, k=6))
st.append(strip('dash_wood', [(.672, .836), (.657, .833), (.652, .806), (.655, .779), (.668, .776)], WOD, k=14))
st.append(strip('dash_trim', [(.668, .777), (.648, .776), (.646, .772), (.648, .768), (.664, .767)], CHR, k=8))
led.append(strip('dash_led', [(.662, .7675), (.6555, .7665), (.6545, .7625), (.662, .7605)], LED, k=4))
for a, b in ((-.77, -.665), (-.135, .77)):
    st.append(strip('dash_low', [(.672, .761), (.640, .757), (.622, .735), (.618, .68), (.632, .60), (.68, .53), (.78, .46)], LEA, a, b, n=34, k=22))
# glovebox cavity + lid (hinged at its lower edge)
st.append(strip('glove_top', [(.672, .761), (.645, .758), (.640, .752), (.66, .749), (.84, .745)], LEA, -.665, -.135, k=10))
st.append(strip('glove_in', [(.84, .745), (.88, .70), (.88, .60), (.84, .570), (.66, .562)], FAB, -.665, -.135, k=12))
st.append(strip('glove_bot', [(.66, .562), (.644, .556), (.66, .54), (.70, .51), (.78, .46)], LEA, -.665, -.135, k=10))
for x in (-.665, -.135): st.append(mesh('gside', [(x, .625 + dy(x), .757), (x, .90, .757), (x, .90, .55), (x, .64 + dy(x), .555)], [(0, 1, 2, 3), (3, 2, 1, 0)][:1], PLA, 0))
lid = [strip('lid', [(.655, .747), (.638, .749), (.621, .738), (.6165, .69), (.622, .63), (.637, .575), (.652, .567)], LEA, -.660, -.140, n=30, k=22),
       strip('lidback', [(.652, .567), (.668, .60), (.664, .70), (.655, .747)], FAB, -.660, -.140, n=30, k=8)]
lid.append(rbox('latch', (.085, .006, .012), (-.40, .617 + dy(-.4), .727), bevel=.003, m=CHR))
gl_led = rbox('glove_led', (.30, .004, .004), (-.40, .80, .741), bevel=.001, m=LED)
for z0, y0 in ((.905, .672), (.748, .632)):
    pts = [(x, y0 + dy(x) - (.0015), z0 + (hump(x) if z0 > .8 else 0)) for x in np.linspace(-.76, .76, 180) if z0 > .8 or not -.67 < x < -.13]
    seg = [[p for p in pts if p[0] < -.4], [p for p in pts if p[0] >= -.4]] if z0 < .8 else [pts]
    for q in seg: th.append(stitch('st', q, THR, normal=(0, -.75, .65)))
th.append(stitch('st', [(x, .6215 + dy(x), .7365) for x in np.linspace(-.652, -.148, 60)], THR, normal=(0, -.9, .4)))
# defroster vent on the dash top
st.append(grid('defrost', lambda u, v: (lerp(-.55, .55, u), lerp(1.0, 1.035, v) - .03 * (2 * u - 1) ** 2, .9415), 40, 2, PLA)); 

# ---- centre screen ----
def scr(o): return place(o, (0, .588, .790), (-13, 0, 0))
st += [scr(rbox('scr_body', (.436, .016, .272), (0, .006, 0), bevel=.007, seg=4, m=ALU)), scr(rbox('scr_bezel', (.428, .004, .264), (0, -.0035, 0), bevel=.0018, m=BLK)), rbox('scr_arm', (.12, .10, .09), (0, .645, .79), bevel=.01, m=PLA)]
screen = scr(mesh('screen', [(-.206, -.0062, -.1235), (.206, -.0062, -.1235), (.206, -.0062, .1235), (-.206, -.0062, .1235)], [(0, 1, 2, 3)], SCR, 0, [(0, 0), (1, 0), (1, 1), (0, 1)]))
# driver display under the hump
st.append(rbox('cluster', (.27, .012, .092), (.38, .645, .885), (-14, 0, 0), .005, 3, BLK))
cluster = place(mesh('cluster_screen', [(-.127, -.0068, -.04), (.127, -.0068, -.04), (.127, -.0068, .04), (-.127, -.0068, .04)], [(0, 1, 2, 3)], SCR, 0, [(0, 0), (1, 0), (1, 1), (0, 1)]), (.38, .645, .885), (-14, 0, 0))

def padline(w, l, h, x, ys, loc, rot=(0, 0, 0), p=5., crown=.1, lift=.0006):
    a = x / (w / 2); M = Matrix.LocRotScale(Vector(loc), Euler([rad(r) for r in rot]), None); q = []
    for y in ys:
        b = y / (l / 2); e = max(0, 1 - abs(a) ** p) ** (1 / p) * max(0, 1 - abs(b) ** p) ** (1 / p); q.append(M @ Vector((x, y, h * e * (1 - crown * (a * a + b * b) * .5) + lift)))
    return q
# ---- console ----
def con(name, hw, prof, m, k=24, n=14, r=.018, uvm=None):
    P = spline([(0, a, b) for a, b in prof], k)
    def f(u, v):
        p = P[min(k, round(v * k))]; a = (u - .5) * 2; e = 1 - max(0, (abs(a) * hw - (hw - r)) / r) ** 2
        return (a * hw, p.y, p.z - r * (1 - math.sqrt(max(0, e))))
    return grid(name, f, n * 2, k, m, smooth=60)
spine = [(-.46, .505), (-.05, .505), (.30, .507), (.42, .520), (.52, .575), (.60, .650)]
st.append(con('con_body', .142, spine, LEA, 40))
for s in (-1, 1):
    P = spline([(0, a, b) for a, b in spine], 40)
    st.append(grid('con_side', lambda u, v: (s * (.142 + .018 * v), P[round(u * 40)].y, lerp(P[round(u * 40)].z - .018, .16, v)), 40, 4, LDK, flip=s > 0))
    st.append(tube('con_rail', [(s * .118, p.y, p.z + .001) for p in P[4:39]], .0032, 8, CHR))
    led.append(tube('con_led', [(s * .1125, p.y, p.z + .0005) for p in P[14:38]], .0018, 6, LED))
    th.append(stitch('st', [(s * .131, p.y, p.z + .0002) for p in P[2:39]], THR))
Pw = [(-.02, .509), (.30, .510), (.405, .5215)]
st.append(con('con_wood', .108, Pw, WOD, 20, r=.004)); 
st.append(place(rbox('charge', (.196, .175, .006), bevel=.0028, m=PLA), (0, .478, .5555), (35, 0, 0)))
for x in (-.05, .05): st.append(place(rbox('chargepad', (.082, .15, .004), bevel=.0018, seg=2, m=LDK), (x, .4765, .5598), (35, 0, 0)))
for y in (.105, .225): st.append(rbox('gap', (.20, .0018, .0012), (0, y, .5113), bevel=0, m=BLK))
st.append(rbox('pull', (.075, .004, .003), (0, .122, .5122), bevel=.0014, m=CHR))
for x in (-.052, .052):   # cup holders with chrome lips
    st.append(lathe('cup', [(.041, .003), (.0395, .0045), (.037, .003), (.0365, -.004), (.034, -.03), (0, -.03)], 40, CHR if x else PLA, (x, .335, .5125)))
    st.append(lathe('cupd', [(.0362, .0018), (.0362, .002), (0, .002)], 32, BLK, (x, .335, .5115)))
st.append(lathe('knob', [(0, .026), (.024, .026), (.0272, .0245), (.028, .022), (.028, .006), (.031, .004), (.033, 0)], 64, ALU, (0, .055, .510)))
st.append(lathe('knobtop', [(0, .0268), (.0195, .0268), (.0205, .0262)], 48, CHR, (0, .055, .510)))
for i in range(48): a = 2 * pi * i / 48; st.append(rbox('kn', (.0012, .0014, .013), (.0282 * math.cos(a), .055 + .0282 * math.sin(a), .524), (0, 0, math.degrees(a)), 0, m=ALU))
arm = []
for s in (-1, 1):  # split armrest: one side hers, one side his
    arm.append(pad('armrest', .128, .40, .075, LEA, 30, 44, p=5, crown=.10, loc=(s * .0655, -.225, .512)))
    for e in (-1, 1): th.append(stitch('st', padline(.128, .40, .075, e * .049, np.linspace(-.17, .17, 60), (s * .0655, -.225, .512)), THR))

# ---- seats ----
def seat(cx, full=True):
    ch = np.linspace(-.17, .17, 6)
    st.append(pad('cush', .37, .50, .115, LEA, 44, 60, gv=ch, p=5, loc=(cx, .06, .385), rot=(5, 0, 0)))
    for s in (-1, 1):
        st.append(pad('bol', .115, .54, .150, LEA, 24, 44, p=3, loc=(cx + s * .215, .05, .375), rot=(5, -s * 12, 0)))
        th.append(stitch('st', padline(.115, .54, .150, -s * .012, np.linspace(-.22, .22, 60), (cx + s * .215, .05, .375), (5, -s * 12, 0), 3, .15), THR))
    st.append(rbox('seatbase', (.46, .50, .22), (cx, .04, .285), bevel=.03, seg=3, m=PLA))
    if not full: return
    R = (84, 0, 0)
    st.append(pad('back', .36, .60, .11, LEA, 44, 70, gv=np.linspace(-.2, .2, 7), p=5, loc=(cx, -.285, .755), rot=R))
    for s in (-1, 1): st.append(pad('bbol', .12, .58, .165, LEA, 24, 44, p=3, loc=(cx + s * .205, -.285, .735), rot=(84, 0, s * 14)))
    st.append(rbox('backshell', (.50, .10, .68), (cx, -.345, .76), (-6, 0, 0), .045, 4, LDK))
    st.append(pad('head', .27, .19, .085, LEA, 26, 22, p=4, loc=(cx, -.300, 1.155), rot=R)); st.append(rbox('headsh', (.262, .07, .182), (cx, -.325, 1.15), (-6, 0, 0), .03, 4, LDK))
    for s in (-1, 1): st.append(tube('post', [(cx + s * .06, -.32, 1.0), (cx + s * .06, -.32, 1.10)], .006, 8, CHR))
seat(.40); seat(-.40, True)

# ---- steering wheel (separate, pivots on its column) ----
def wheel():
    o = []; R = .182
    ring = [(R * math.cos(a) * 1.0, R * .955 * math.sin(a) if math.sin(a) > -.72 else -R * .69 - .004 * math.cos(a) ** 2, 0) for a in np.linspace(0, 2 * pi, 72, endpoint=False)]
    o.append(tube('rim', ring, .0155, 14, LDK, True))
    o.append(pad('hub', .135, .115, .032, LDK, 24, 22, p=3.2, loc=(0, -.004, .002)))
    for a, l in ((8, .105), (172, .105)):
        c, s = math.cos(rad(a)), math.sin(rad(a)); o.append(rbox('spoke', (.115, .034, .014), (c * .118, -s * .10 + .003, -.002), (0, 0, -a if a < 90 else 180 - a), .006, 3, PLA)); o.append(rbox('sp2', (.06, .021, .003), (c * .108, -s * .09 + .003, .0065), (0, 0, -a if a < 90 else 180 - a), .0014, 2, ALU))
        o.append(lathe('scr', [(0, .006), (.0065, .006), (.0075, .004), (.0075, 0)], 20, ALU, (c * .108, -s * .09 + .003, .007)))
    o.append(rbox('spb', (.044, .075, .012), (0, -.09, -.003), bevel=.005, seg=3, m=PLA)); o.append(rbox('spb2', (.016, .06, .003), (0, -.09, .0045), bevel=.0013, m=ALU))
    o.append(lathe('col', [(.048, -.004), (.044, -.05), (.05, -.16)], 24, PLA))
    w = join('steering', o); return w
wh = wheel(); wh.location = (.38, .455, .845); wh.rotation_euler = (rad(68), 0, 0)
for s in (-1, 1): st.append(tube('stalk', [(.38 + s * .035, .50, .83), (.38 + s * .11, .492, .842), (.38 + s * .155, .488, .85)], .0055, 8, PLA))

# ---- doors ----
def door(s, name):
    o = []; l = []; t = []; X = .775
    def sheet(nm, prof, m, y0=-.62, y1=.86, n=40, k=12):
        P = spline([(a, 0, b) for a, b in prof], k)
        return grid(nm, lambda u, v: (s * (P[round(v * k)].x - .03 * ss(.55, .9, lerp(y0, y1, u))), lerp(y0, y1, u), P[round(v * k)].z + .02 * lerp(y0, y1, u)), n, k, m, flip=s < 0)
    o.append(sheet('d_sill', [(.800, .905), (.785, .915), (.745, .912), (.715, .895), (.708, .865), (.716, .835)], LDK, k=20))
    o.append(sheet('d_wood', [(.720, .836), (.705, .832), (.698, .795), (.704, .755), (.720, .750)], WOD, -.45, .80, k=16))
    o.append(sheet('d_up', [(.716, .835), (.724, .79), (.720, .75)], LEA))
    o.append(sheet('d_trim', [(.716, .752), (.700, .750), (.698, .746), (.700, .742), (.714, .741)], CHR, -.45, .80, k=8))
    l.append(sheet('d_led', [(.713, .7415), (.7065, .7405), (.7055, .7365), (.713, .7345)], LED, -.45, .80, k=4))
    o.append(sheet('d_mid', [(.716, .738), (.722, .69), (.735, .62), (.738, .56)], LEA, k=16))
    o.append(sheet('d_low', [(.738, .56), (.728, .52), (.722, .40), (.735, .27), (.76, .13)], LDK, k=16))
    o.append(pad('d_arm', .085, .46, .055, LEA, 22, 44, p=4, loc=(s * .700, -.02, .585), rot=(3, 0, 0))); o.append(rbox('d_armb', (.075, .46, .06), (s * .71, -.02, .570), (3, 0, 0), .02, 3, LEA))
    hp = [(s * .690, .19, .615), (s * .672, .27, .645), (s * .678, .345, .690), (s * .708, .385, .722)]; o.append(sweep('d_grab', spline(hp, 20), [(.013 * math.cos(a), .021 * math.sin(a)) for a in np.linspace(0, 2 * pi, 14, endpoint=False)], LEA))
    o.append(rbox('d_hand', (.008, .105, .020), (s * .702, .52, .795), bevel=.0038, seg=3, m=CHR)); o.append(rbox('d_handr', (.004, .13, .034), (s * .7015, .52, .795), bevel=.0018, m=PLA))
    for i in range(4): o.append(rbox('d_btn', (.026, .022, .006), (s * .700, .10 + i * .029, .645), (3, 0, 0), .002, 2, BLK))
    for i in range(9):  # speaker grille arcs
        o.append(tube('sp', [(s * (.7265 - .0), .50 + (.010 + i * .0085) * math.cos(a), .37 + (.010 + i * .0085) * math.sin(a)) for a in np.linspace(0, 2 * pi, 40, endpoint=False)], .0016, 4, ALU, True))
    for z, xo in ((.888, .7118), (.728, .7165)): t.append(stitch('st', [(s * (xo - .03 * ss(.55, .9, y)) - s * .0012, y, z + .02 * y) for y in np.linspace(-.60, .84, 160)], THR, normal=(-s, 0, .2)))
    # window frame
    A = lambda y: (s * .775, y, .905 + .02 * y); B = [(s * .775, .87, .925), (s * .70, .66, 1.18), (s * .635, .42, 1.355), (s * .615, .15, 1.415), (s * .612, -.2, 1.425), (s * .615, -.60, 1.415)]
    o.append(sweep('d_frame', spline(B, 40), [(-.014, -.018), (.014, -.018), (.014, .018), (-.014, .018)], RUB)); o.append(tube('d_belt', [A(y) for y in np.linspace(-.6, .86, 12)], .008, 8, RUB))
    o.append(sweep('d_bpost', [(s * .775, -.60, .90), (s * .70, -.60, 1.2), (s * .615, -.60, 1.42)], [(-.03, -.03), (.03, -.03), (.03, .03), (-.03, .03)], LDK))
    o.append(grid('d_skin', lambda u, v: (s * (lerp(.80, .90, math.sin(v * pi * .62)) - .04 * ss(.6, 1, u)), lerp(-.62, .86, u), lerp(.90, .22, v) + .02 * lerp(-.62, .86, u)), 24, 10, PNT, flip=s > 0))
    # outside mirror
    if s < 0:
        o.append(rbox('m_house', (.20, .10, .13), (-1.00, .80, 1.005), (0, 0, -8), .04, 5, PNT)); o.append(rbox('m_arm', (.12, .05, .03), (-.85, .82, .95), (0, -8, 0), .012, 3, RUB))
        o.append(rbox('m_glass', (.165, .006, .10), (-.995, .748, 1.005), (0, 0, -8), .002, 2, MIR)); 
    return o, l, t
def glass(s, name):  # side glass follows the frame
    top = spline([(.87, .770, .925), (.66, .698, 1.18), (.42, .633, 1.355), (.15, .613, 1.415), (-.2, .610, 1.425), (-.60, .613, 1.415)], 60)
    ys = np.array([p.x for p in top]); 
    def f(u, v):
        y = lerp(.865, -.598, u); i = np.interp(-y, -ys, range(61)); a = top[int(i)]; b = top[min(60, int(i) + 1)]; q = a.lerp(b, i - int(i)); z0 = .900 + .02 * y; z = lerp(z0, max(q.z, z0 + .004), v)
        return (s * (lerp(.772, q.y, (z - z0) / max(.02, q.z - z0)) if q.z > z0 + .02 else .772), y, z)
    o = grid(name, f, 40, 16, mat('glass', '#ffffff', .02), smooth=180, uvs=True)
    l = o.data.uv_layers['UVMap'].data  # metric-true UV: u along the car, v by height
    for lp in o.data.loops: c = o.data.vertices[lp.vertex_index].co; l[lp.index].uv = ((.865 - c.y) / 1.463, (c.z - .88) / .55)
    return o
dl, dll, dlt = door(-1, 'L'); dr, drl, drt = door(1, 'R'); st += dr; led += drl; th += drt
ind = rbox('indicator', (.09, .012, .008), (-1.03, .852, 1.02), (0, 0, -8), .003, 2, AMB)

# ---- roof, pillars, headliner ----
for s in (-1, 1):
    st.append(sweep('apillar', [W(s * 1.0, v) + Vector((s * .012, 0, -.004)) for v in np.linspace(-.02, 1.02, 24)], [(-.030, -.034), (.026, -.040), (.030, .018), (-.012, .034), (-.030, .020)], FAB))
def roof(u, v):
    a = (u - .5) * 2; y = lerp(.425, -1.35, v); z = 1.432 + .045 * math.sin(pi * min(1, v * .7 + .12)) - .02 * abs(a) ** 6 - .012 * a * a - .28 * ss(.72, 1, v)
    return (a * .625, y - .10 * a * a * (1 - v), z)
st.append(grid('headliner', roof, 30, 40, FAB, smooth=180)); st.append(grid('roofskin', lambda u, v: tuple(Vector(roof(u, v)) + Vector((0, .02 * (1 - v), .03))), 20, 20, PNT, flip=True))
st.append(tube('header', [W(u, 1.0) + Vector((0, -.012, .006)) for u in np.linspace(-1, 1, 30)], .017, 10, FAB))
for x in (-.36, .36): st.append(place(pad('visor', .36, .155, .012, FAB, 24, 16, p=6), (x, .335 - .03, 1.436), (180 + 3, 0, 0)))
st.append(place(pad('ohc', .13, .20, .016, PLA, 20, 24, p=5), (0, .27, 1.452), (180, 0, 0)))
for x in (-.035, .035): st.append(lathe('lamp', [(0, -.003), (.013, -.003), (.015, 0)], 24, ALU, (x, .25, 1.435), (0, 0, 0)))
# rear cabin: bench, shelf, dark back so nothing leaks
st.append(pad('rbench', 1.15, .46, .13, LEA, 60, 30, gu=(-.2, .2), p=6, loc=(0, -.98, .40))); st.append(pad('rback', 1.15, .60, .12, LEA, 60, 30, gu=(-.2, .2), p=6, loc=(0, -1.25, .73), rot=(78, 0, 0)))
for s in (-1, 1): st.append(mesh('rside', [(s * .78, -.60, .2), (s * .78, -1.5, .2), (s * .74, -1.5, .93), (s * .78, -.60, .91)], [(0, 1, 2, 3) if s > 0 else (3, 2, 1, 0)], LDK, 0)); st.append(sweep('cpil', [(s * .74, -1.30, .92), (s * .68, -1.22, 1.2), (s * .60, -1.05, 1.42)], [(-.07, -.03), (.07, -.03), (.07, .03), (-.07, .03)], FAB))
st.append(mesh('floor', [(-.84, -1.5, .17), (.84, -1.5, .17), (.84, 1.0, .17), (-.84, 1.0, .17)], [(0, 1, 2, 3)], CAR, 0)); st.append(mesh('firewall', [(-.8, .92, .17), (.8, .92, .17), (.8, .80, .60), (-.8, .80, .60)], [(3, 2, 1, 0)], CAR, 0))
st.append(mesh('rearlow', [(-.78, -1.42, .2), (.78, -1.42, .2), (.72, -1.42, 1.0), (-.72, -1.42, 1.0)], [(0, 1, 2, 3)], LDK, 0))
for s_ in (-1, 1):
    st.append(rbox('sill', (.10, 1.75, .14), (s_ * .80, .10, .13), bevel=.02, seg=3, m=PLA)); st.append(rbox('kick', (.05, .36, .80), (s_ * .80, .99, .50), bevel=.01, m=CAR))
st.append(rbox('pedal', (.055, .012, .10), (.40, .80, .36), (-35, 0, 0), .005, 2, ALU)); st.append(rbox('pedal2', (.10, .012, .06), (.30, .79, .38), (-35, 0, 0), .005, 2, ALU))

# ---- rear-view mirror + locket ----
st += [tube('mstem', spline([(0, .455, 1.425), (0, .485, 1.40), (0, .505, 1.36)], 12), .009, 10, PLA), place(pad('mshell', .150, .11, .03, PLA, 20, 18, p=3), (0, .47, 1.432), (60, 0, 0))]
mir = [rbox('mirrorb', (.248, .020, .070), bevel=.0095, seg=5, m=PLA), rbox('mirrorg', (.236, .003, .058), (0, -.0100, 0), bevel=.0014, seg=2, m=MIR)]
mo = join('mirror_body', mir); mo.location = (0, .505, 1.335); mo.rotation_euler = (rad(8), 0, rad(-18))
loc = [tube('chain', [(-.012 * (1 - t), 0, -.105 * t) for t in np.linspace(0, 1, 8)], .0007, 5, GLD), tube('chain2', [(.012 * (1 - t), 0, -.105 * t) for t in np.linspace(0, 1, 8)], .0007, 5, GLD), lathe('ringl', [(.003, -.0005), (.0036, 0), (.003, .0005)], 16, GLD, (0, 0, -.107), (90, 0, 0)),
       place(lathe('locketb', [(0, .0032), (.006, .003), (.0095, .0018), (.0108, 0), (.0095, -.0018), (.006, -.003), (0, -.0032)], 32, GLD), (0, 0, -.1235), (90, 0, 0), (1, 1, 1.25))]
lk = join('locket', loc); lk.location = (0, .500, 1.300)

# ---- bonnet ----
def hood(u, v):
    a = (u - .5) * 2; y = lerp(1.27, 2.45, v); z = .902 - .05 * v - .15 * v ** 3 - .055 * a * a - .03 * a ** 6 + .014 * math.exp(-((abs(a) - .62) / .16) ** 2) * (1 - v * .5)
    return (a * lerp(.80, .78, v), y - .10 * a * a * (1 - v) + (-.16 * a * a) * v, z)
st.append(grid('bonnet', hood, 48, 40, PNT, smooth=180, flip=False)); st.append(grid('cowl', lambda u, v: ((u - .5) * 1.52, lerp(1.20, 1.285, v) - .10 * ((u - .5) * 2) ** 2, .898 - .012 * math.sin(pi * v)), 40, 6, RUB, smooth=180))

static = join('cabin', st); thread = join('thread', th); leds = join('leds', led); lidO = pivot(join('glovebox_lid', lid), (-.40, .650, .566)); armO = join('armrest', arm)
doorL = pivot(join('door_left', dl), (-.775, .86, .9)); doorT = pivot(join('door_thread', dlt), (-.775, .86, .9)); doorLed = pivot(join('door_led', dll), (-.775, .86, .9))
gL, gR = glass(-1, 'glass_left'), glass(1, 'glass_right'); pivot(gL, (-.775, .86, .9)); 
for o in (screen, cluster, gl_led, ind): boxuv(o)
lit = [static, lidO, armO, doorL, wh, mo]
everything = lit + [thread, leds, doorT, doorLed, gL, gR, screen, cluster, gl_led, ind, lk]
def emis(m, v): m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = v
SP = os.environ.get('SCRATCH', BUILD)
if MODE == 'preview':
    gL.hide_render = gR.hide_render = True; world((.35, .42, .6), .35); emis(LED, 6); emis(SCR, .6)
    for p, e, c in (((1.2, 3, 3.2), 260, (1, .66, .34)), ((-2.2, .2, 2.2), 90, (1, .7, .4))):
        l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'POINT')); l.data.energy = e; l.data.color = c; l.data.shadow_soft_size = .15; l.location = p; S.collection.objects.link(l)
    V = {'a': ((-.38, -.02, 1.17), (0, .75, .90), 74), 'b': ((-.36, .02, 1.17), (-.90, .28, .86), 70), 'c': ((-.20, -.02, 1.12), (.03, .22, .5), 62), 'd': ((-.38, .02, 1.12), (-.36, .75, .66), 55), 'e': ((-.38, 0, 1.17), (.5, .3, .8), 74)}
    for k in ARGS[1]: preview(f'{SP}/cab_{k}.png', *V[k], w=450, h=600, samples=20)
elif MODE == 'geo':
    unwrap2(lit, .003); bpy.ops.wm.save_as_mainfile(filepath=f'{BUILD}/cabin.blend'); export('cabin', everything)
