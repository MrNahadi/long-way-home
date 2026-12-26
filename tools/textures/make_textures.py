"""Procedural, seamlessly tiling PBR textures. Usage: python make_textures.py [group ...]"""
import sys, os
import numpy as np
from PIL import Image
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'textures')
os.makedirs(OUT, exist_ok=True)

def save(name, a, q=88):
    a = np.clip(a, 0, 1)
    Image.fromarray((a * 255 + .5).astype(np.uint8)).save(os.path.join(OUT, name + '.webp'), quality=q, method=5)
    print(name, a.shape, os.path.getsize(os.path.join(OUT, name + '.webp')) // 1024, 'KB', flush=True)

def norm(a): return (a - a.min()) / (a.max() - a.min() + 1e-9)
def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def spectral(h, w, beta=1.8, sx=1., sy=1., seed=0, lo=0.):
    """Tiling fractal noise via FFT; sx/sy stretch the features."""
    r = np.random.default_rng(seed)
    fy = np.fft.fftfreq(h)[:, None] * h * sy; fx = np.fft.rfftfreq(w)[None] * w * sx
    f = np.sqrt(fx * fx + fy * fy); f[0, 0] = 1
    amp = f ** (-beta / 2) * (f >= lo); amp[0, 0] = 0
    ph = r.uniform(0, 2 * np.pi, amp.shape)
    n = np.fft.irfft2(amp * np.exp(1j * ph), s=(h, w))
    return np.clip(n / (n.std() * 5) + .5, 0, 1)

def blur(a, s):
    h, w = a.shape
    fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.rfftfreq(w)[None]
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (np.pi * s) ** 2 * (fx * fx + fy * fy)), s=(h, w))

def voronoi(n, cells, seed, jitter=.95):
    """Tiling F1/F2 distances (in cell units) and cell ids."""
    r = np.random.default_rng(seed); p = (r.random((cells, cells, 2)) - .5) * jitter + .5
    y, x = np.mgrid[0:n, 0:n] / n * cells
    cy, cx = np.floor(y).astype(int), np.floor(x).astype(int)
    f1 = np.full((n, n), 9.); f2 = f1.copy(); cid = np.zeros((n, n), int)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            iy, ix = (cy + dy) % cells, (cx + dx) % cells
            d = np.hypot(cx + dx + p[iy, ix, 0] - x, cy + dy + p[iy, ix, 1] - y)
            near = d < f1
            f2 = np.where(near, f1, np.minimum(f2, d)); cid = np.where(near, iy * cells + ix, cid); f1 = np.where(near, d, f1)
    return f1, f2, cid

def normal(h, k):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    l = np.sqrt(dx * dx + dy * dy + 1)
    return np.stack([-dx / l, dy / l, 1 / l], -1) * .5 + .5

def ramp(t, stops):
    xs = [s[0] for s in stops]; cs = np.array([[int(s[1][i:i + 2], 16) / 255 for i in (1, 3, 5)] for s in stops])
    return np.stack([np.interp(t, xs, cs[:, i]) for i in range(3)], -1)

def leather():
    n = 1024
    f1, f2, _ = voronoi(n, 46, 3); g1, g2, _ = voronoi(n, 110, 4)
    h = smooth(.0, .34, f2 - f1) * .8 + smooth(0, .4, g2 - g1) * .22 + spectral(n, n, 2.2, seed=5) * .5
    h = blur(h, 1.1); save('leather_n', normal(h, 5.5), 90)

def fabric():
    n = 512; y, x = np.mgrid[0:n, 0:n] / n
    h = np.sin(x * 2 * np.pi * 64) * np.sin(y * 2 * np.pi * 64) * .5 + spectral(n, n, 1., seed=9)
    save('fabric_n', normal(blur(h, .8), 1.6), 88)

def walnut():
    w, hh = 1024, 1024
    y, x = np.mgrid[0:hh, 0:w] / w
    warp = spectral(hh, w, 3.4, sx=4.5, sy=1., seed=11) - .5
    v = y * 9 + warp * 11
    rings = np.abs(((v) % 1) - .5) * 2
    # y wraps because 9 is an integer
    fine = spectral(hh, w, .9, sx=60, sy=1, seed=12)
    pores = smooth(.66, .8, spectral(hh, w, .35, sx=70, sy=1, seed=13))
    tone = spectral(hh, w, 2.6, sx=5, sy=1, seed=14)
    t = np.clip(.62 * smooth(.05, .95, rings) + .34 * fine + .30 * tone - .10, 0, 1)
    col = ramp(t, [(0, '#2a160d'), (.35, '#4b2a18'), (.6, '#6d4126'), (.82, '#8a5834'), (1, '#a06d43')])
    col *= (1 - .55 * pores)[..., None]
    save('walnut', col, 86); save('walnut_n', normal(blur(-pores * .5 + fine * .35, .7), 1.6), 86)

def stone():
    n = 1024
    a = spectral(n, n, 2.1, seed=21); b = spectral(n, n, .9, seed=22); pits = smooth(.7, .82, spectral(n, n, 1.0, seed=23, lo=30))
    streak = spectral(n, n, 2.0, sx=1, sy=5, seed=24)
    t = np.clip(a * .5 + b * .25 + streak * .3, 0, 1)
    col = ramp(t, [(0, '#8d7c66'), (.4, '#b5a48a'), (.7, '#cdbfa6'), (1, '#e2d7c2')]) * (1 - .3 * pits)[..., None]
    save('stone', col, 82); save('stone_n', normal(blur(a * 1.5 + b * .5 - pits * .6, .9), 3), 84)

def brick():
    n = 1024; rows, cols = 16, 6
    y, x = np.mgrid[0:n, 0:n] / n
    r = np.floor(y * rows).astype(int); xo = (x * cols + (r % 2) * .5) % cols
    c = np.floor(xo).astype(int); u = xo % 1; v = (y * rows) % 1
    j = spectral(n, n, 1.8, seed=31) - .5
    m = smooth(.0, .05, np.minimum(u, 1 - u) * 1. - .02 + j * .04) * smooth(0, .13, np.minimum(v, 1 - v) - .05 + j * .08)
    rnd = np.random.default_rng(3).random((rows, cols))[r, c]
    t = np.clip(rnd * .7 + spectral(n, n, 1.2, seed=32) * .5 - .1, 0, 1)
    col = ramp(t, [(0, '#3d211b'), (.4, '#6b3a2c'), (.75, '#8b5240'), (1, '#a4705a')])
    col = col * m[..., None] + np.array([.42, .39, .35]) * (1 - m)[..., None] * (.6 + .5 * spectral(n, n, 1, seed=33))[..., None]
    save('brick', col, 82); save('brick_n', normal(blur(m * .8 + j * .3, 1.), 4), 84)

def asphalt():
    n = 1024
    f1, f2, cid = voronoi(n, 150, 41)
    agg = 1 - smooth(.1, .62, f1); b = spectral(n, n, 1.4, seed=42)
    save('asphalt_n', normal(blur(agg * .7 + b * .8, .8), 3.2), 86)
    pud = spectral(n, n, 2.9, seed=43); crack = spectral(n, n, 2.1, seed=44); t = np.random.default_rng(5).random(150 * 150)[cid]
    save('asphalt_mask', np.stack([norm(pud), t * .6 + b * .4, norm(crack)], -1), 88)

def cobble():
    n = 1024; rows, cols = 14, 10
    y, x = np.mgrid[0:n, 0:n] / n
    wob = (spectral(n, n, 2.6, seed=51) - .5) * .35
    yy = (y * rows + wob) % rows; r = np.floor(yy).astype(int)
    xo = (x * cols + (r % 2) * .5 + wob) % cols; c = np.floor(xo).astype(int)
    u, v = xo % 1, yy % 1
    d = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v))
    dome = smooth(.03, .3, d); rnd = np.random.default_rng(6).random((rows, cols))[r, c]
    h = dome * (1 + .5 * rnd) + spectral(n, n, 1.7, seed=52) * .6
    t = np.clip(rnd * .7 + spectral(n, n, 1.4, seed=53) * .4, 0, 1)
    col = ramp(t, [(0, '#2d2a29'), (.5, '#4a4541'), (1, '#6c645b')]) * (.35 + .65 * dome)[..., None]
    save('cobble', col, 84); save('cobble_n', normal(blur(h, 1.4), 7), 86)

def parquet():
    n = 1024; src = np.asarray(Image.open(os.path.join(OUT, 'walnut.webp')).convert('RGB')) / 255. if os.path.exists(os.path.join(OUT, 'walnut.webp')) else None
    # herringbone: blocks of 1x4 units on an 8-unit tile
    U = 8; y, x = np.mgrid[0:n, 0:n] / n * U; iy, ix = np.floor(y).astype(int), np.floor(x).astype(int)
    k = (ix - iy) % 8; horiz = k < 4
    along = np.where(horiz, k + (x % 1), ((iy - ix - 1) % 8 + (y % 1)))
    across = np.where(horiz, y % 1, x % 1)
    bid = np.where(horiz, ((ix - k) % 8) * 8 + iy, 64 + ((iy - (iy - ix - 1) % 8) % 8) * 8 + ix)
    r = np.random.default_rng(8).random((200, 3))[bid % 200]
    grain = spectral(1024, 1024, 1.2, sx=14, sy=1, seed=61)
    a = ((along / 4 * 512 + r[..., 0] * 1024).astype(int)) % 1024; b = ((across * 128 + r[..., 1] * 1024).astype(int)) % 1024
    t = np.clip(grain[b, a] * .7 + r[..., 2] * .45 - .1, 0, 1)
    edge = smooth(0, .035, np.minimum(np.minimum(across, 1 - across), np.minimum(along, 4 - along)))
    col = ramp(t, [(0, '#24150d'), (.4, '#462a19'), (.75, '#6a4428'), (1, '#83593a')]) * (.35 + .65 * edge)[..., None]
    save('parquet', col, 84); save('parquet_n', normal(blur(edge * .6 + grain[b, a] * .15, .8), 2.5), 84)

def paper():
    n = 512
    h = spectral(n, n, 1.5, seed=71) + .5 * spectral(n, n, .6, seed=72)
    save('paper_n', normal(blur(h, .9), 2.0), 86)

def noise():
    n = 256
    save('noise', np.stack([spectral(n, n, 0.0, seed=81), spectral(n, n, 1.9, seed=82), spectral(n, n, 2.6, seed=83)], -1), 95)
    h = spectral(512, 512, 2.0, seed=84, lo=3); save('water_n', normal(blur(h, 1.2), 9), 88)

def bark():
    n = 512; h = spectral(n, n, 1.6, sx=1, sy=6, seed=91)
    save('bark', ramp(h, [(0, '#1d1712'), (.5, '#4a3d31'), (1, '#857462')]), 80)

GROUPS = dict(w=[walnut], a=[leather, fabric, paper, noise, bark], b=[walnut, stone, asphalt], c=[brick, cobble, parquet])
for g in (sys.argv[1:] or ['a', 'b', 'c']):
    for f in GROUPS[g]: f()
