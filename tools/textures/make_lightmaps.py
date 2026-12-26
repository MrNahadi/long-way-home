"""Bakes (.npy, linear) -> small WebP lightmaps. Encoded sqrt(x / RANGE); the runtime squares and multiplies back."""
import os, sys, numpy as np
from PIL import Image
D = os.path.dirname(__file__); B = os.path.join(D, '..', 'build'); O = os.path.join(D, '..', '..', 'public', 'lightmaps'); os.makedirs(O, exist_ok=True)
def box(a, r):
    if r < 1: return a
    k = np.array([1, 2, 1.]) / 4
    for _ in range(r):
        a = sum(w * np.roll(a, s, 0) for w, s in zip(k, (-1, 0, 1))); a = sum(w * np.roll(a, s, 1) for w, s in zip(k, (-1, 0, 1)))
    return a
def despeckle(a):  # clamp fireflies to the local neighbourhood
    n = np.stack([np.roll(np.roll(a, i, 0), j, 1) for i in (-1, 0, 1) for j in (-1, 0, 1) if i or j]); return np.minimum(a, np.sort(n, 0)[-2] * 1.05 + 1e-4)
def out(name, rng, gray, blur=0, q=84):
    p = os.path.join(B, name + '.npy')
    if not os.path.exists(p): print('missing', name); return
    a = np.load(p); a = a.mean(-1) if (gray and a.ndim == 3) else a
    a = box(despeckle(a), blur); e = np.sqrt(np.clip(a / rng, 0, 1))[::-1]; f = os.path.join(O, name + '.webp')
    Image.fromarray((e * 255 + np.random.default_rng(0).random(e.shape)).clip(0, 255).astype(np.uint8)).save(f, quality=q, method=5); print(name, a.shape, os.path.getsize(f) // 1024, 'KB', '%clipped', round(float((a > rng).mean() * 100), 2))
JOBS = dict(cabin=[('cabin_sky', 1, 1, 1), ('cabin_led', 1, 1, 1), ('cabin_screen', 1, 1, 1)], street=[(f'street{i}', 4, 0, 0) for i in range(4)], hotel=[('hotel_door', 4, 0, 1), ('hotel_mid', 4, 0, 1), ('hotel_far', 4, 0, 0)],
            lounge=[(f'lounge_{n}_{k}', r, 0, 1 if k != 'dawn' else 0) for n in ('table', 'room') for k, r in (('warm', 2), ('cand', 4), ('dawn', 6))])
for g in (sys.argv[1:] or JOBS):
    for j in JOBS[g]: out(*j)
