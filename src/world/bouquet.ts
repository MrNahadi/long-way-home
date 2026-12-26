import * as THREE from 'three';
import { canvas, canvasTexture, clamp, damp, ease, lerp, smoothstep } from '../core/util';
import type { Assets } from '../core/assets';
import { HAND, INK, paperBase } from './letter';
import { FLOWER_TAG } from '../data/letter';

type V3 = [number, number, number];
const col = (h: string) => new THREE.Color(h);
const rng = (seed: number) => { let s = seed * 7919 + 13; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

/** Collects patches into one mesh. Every vertex has a closed and an open position, so a flower can bloom as a morph. */
class Weave {
  a: number[] = []; b: number[] = []; c: number[] = []; idx: number[] = [];
  patch(nu: number, nv: number, f: (u: number, v: number, open: number) => V3, tint: (u: number, v: number) => THREE.Color, still = false) {
    const o = this.a.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v, 0), q = still ? p : f(u, v, 1), t = tint(u, v); this.a.push(...p); this.b.push(...q); this.c.push(t.r, t.g, t.b); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = o + j * (nu + 1) + i, w = nu + 1; this.idx.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); }
  }
  tube(pts: THREE.Vector3[], r: (t: number) => number, c: (t: number) => THREE.Color, sides = 5, shut?: THREE.Vector3[]) {
    const fr = (P: THREE.Vector3[]) => P.map((p, i) => { const d = P[Math.min(P.length - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(), x = new THREE.Vector3(1, 0, 0); if (Math.abs(d.x) > .9) x.set(0, 0, 1); const s = x.cross(d).normalize(); return { p, s, t: d.clone().cross(s) }; }), A = fr(shut ?? pts), Bf = fr(pts), n = pts.length - 1;
    this.patch(sides, n, (u, v, o) => { const F = (o ? Bf : A)[Math.round(v * n)], an = u * 6.28319, q = F.p.clone().addScaledVector(F.s, Math.cos(an) * r(v)).addScaledVector(F.t, Math.sin(an) * r(v)); return [q.x, q.y, q.z]; }, (_, v) => c(v), !shut);
  }
  geometry(morph = true) {
    const mk = (p: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(this.idx); g.computeVertexNormals(); return g; }; const g = mk(this.a); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (morph) { const o = mk(this.b); g.morphAttributes.position = [o.attributes.position]; g.morphAttributes.normal = [o.attributes.normal]; } g.computeBoundingSphere(); return g;
  }
}

/**
 * A layered flower is one long ribbon of petals wound in a spiral, wide open at the rim and upright at the heart, scalloped petal by petal
 * (after Paul Nylander's rose). Being one surface, its petals can overlap without ever cutting through each other.
 * n petals, each `span` radians wide; fade: how fast it closes toward the heart; dip: how deep the scallops are; cup: how much a petal curls.
 */
interface Spiral { n: number; span: number; start: number; fade: number; dip: number; cup: number; ruf: number }
const GARDEN: Spiral = { n: 30, span: 1.745, start: 1.92, fade: 25, dip: .50, cup: 1.96, ruf: .010 };
const PEONY: Spiral = { n: 38, span: 1.30, start: 1.80, fade: 24, dip: .40, cup: 2.5, ruf: .040 };
const RANUNC: Spiral = { n: 36, span: 1.34, start: 1.84, fade: 23, dip: .40, cup: 1.55, ruf: .003 };
/** main: the petal; deep: down in the folds; rim: where light catches the edge. */
interface Tone { main: string; deep: string; rim: string }
interface FlowerGeo { a: Weave; geo: THREE.BufferGeometry; radius: number; face: number }
function flower(P: Spiral, seed: number): FlowerGeo {
  const g = new Weave(), r = rng(seed), per = 9, size = Array.from({ length: P.n + 1 }, () => 1 + (r() - .5) * .09), wob = Array.from({ length: P.n + 1 }, () => r() * 6.28);
  g.patch(P.n * per, 8, (u, v, o) => {
    const q = Math.min(P.n - 1e-6, u * P.n), k = Math.floor(q), e = (q - k) * 2 - 1, th = q * P.span, t = u, x = .02 + v * .98, phi = P.start * Math.exp(-th / P.fade) * (o ? 1 : lerp(.36, .75, t)), sc = 1 - P.dip * Math.pow(1.25 * e * e - .25, 2), y = P.cup * x * x * Math.pow(1.277 * x - 1, 2), S = sc * lerp(size[k], size[k + 1], q - k);
    const wave = P.ruf * x * x * x * (Math.sin(e * 5 + wob[k]) + .6 * Math.sin(e * 11 + wob[k] * 2)) * (1 - e * e) * (o ? 1 : .3), R = Math.max(0, S * (x * Math.sin(phi) + (y + wave) * Math.cos(phi))), H = S * (x * Math.cos(phi) - (y + wave) * Math.sin(phi)); return [R * Math.sin(th) * .034, H * .034, R * Math.cos(th) * .034];
  }, (u, v) => { const q = u * P.n, e = (q - Math.floor(Math.min(q, P.n - 1e-6))) * 2 - 1; return new THREE.Color(Math.pow(v, 1.1) * (1 - .30 * e ** 4) * lerp(1, .80, u), smoothstep(v, .84, 1) * (1 - e ** 4), u); });
  const nP = g.a.length / 3; for (let k = 0; k < 5; k++) { const a = k * 1.2566, ca = Math.cos(a), sa = Math.sin(a); g.patch(3, 6, (u, v, o) => { const x = (u * 2 - 1) * .0055 * Math.sin(Math.PI * Math.min(1, .18 + v * .82)), R = o ? .003 + v * .018 : .0045 + Math.sin(v * 2.4) * .0060, H = o ? -.003 - v * .014 : -.004 + v * .022; return [R * ca - x * sa, H, R * sa + x * ca]; }, () => new THREE.Color(0, 0, -1)); }
  let radius = 0, face = 0; for (let i = 0; i < nP; i++) { radius = Math.max(radius, Math.hypot(g.b[i * 3], g.b[i * 3 + 2])); face = Math.max(face, g.b[i * 3 + 1]); } return { a: g, geo: g.geometry(), radius, face };
}
type Ball = { p: THREE.Vector3; r: number };
/** Soft contact shadow: how much a point is tucked in beside the flowers around it. */
const tucked = (p: THREE.Vector3, balls: Ball[], skip = -1) => { let k = 1; for (let i = 0; i < balls.length; i++) if (i !== skip) { const d = p.distanceTo(balls[i].p) / balls[i].r; if (d < 1.5) k *= lerp(.42, 1, smoothstep(d, .70, 1.5)); } return Math.max(.16, k); };

export type BouquetState = 'hidden' | 'table' | 'held' | 'card';
interface Bloom { m: THREE.Mesh; d: number; q: THREE.Quaternion; s: number }

export class Bouquet {
  group = new THREE.Group(); private body = new THREE.Group(); shadow: THREE.Mesh; hit: THREE.Mesh; state: BouquetState = 'hidden'; tilt = new THREE.Vector2(); spin = 0; opened = false; spacing = 0;
  private tiltC = new THREE.Vector2(); private spinC = 0; private out = 0; private cardK = 0; private age = 0; private blooms: Bloom[] = []; private tag = new THREE.Group(); private tagHome = { p: new THREE.Vector3(.058, .078, .056), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-.30, .22, -.16)) }; private string: THREE.Mesh; private rest = new THREE.Vector3(); private time = 0;
  get lifted() { return this.out > .012; }

  constructor(a: Assets) {
    this.group.visible = false; this.group.add(this.body); const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), r = rng(3);
    // ---- the flowers. A dome of blooms, eased apart until none of them press through each other
    const C = V(0, .205, 0), RD = .103, dir = (be: number, az: number) => V(Math.sin(be) * Math.sin(az), Math.cos(be), Math.sin(be) * Math.cos(az)), LOW = 1.32;
    const T: Record<string, Tone> = { cream: { main: '#fdf0df', deep: '#f0c79c', rim: '#fffaf2' }, blush: { main: '#f6c3bd', deep: '#e58d84', rim: '#ffe6e0' }, rose: { main: '#e8848e', deep: '#a8323f', rim: '#ffbcc0' }, wine: { main: '#a3182f', deep: '#4a0614', rim: '#d8485a' }, peach: { main: '#f8b38c', deep: '#d86a45', rim: '#ffdcc2' } };
    const kinds = { garden: [flower(GARDEN, 1), flower(GARDEN, 2), flower(GARDEN, 4)], peony: [flower(PEONY, 5), flower(PEONY, 6)], ran: [flower(RANUNC, 7), flower(RANUNC, 8)] };
    type Item = { k: keyof typeof kinds; t: string; rho: number; n: THREE.Vector3 }; const I = (k: Item['k'], t: string, rho: number, be: number, az: number): Item => ({ k, t, rho, n: dir(be, az) });
    const items: Item[] = [I('peony', 'blush', .041, .20, .2), I('garden', 'cream', .038, .92, .55), I('garden', 'rose', .037, .90, -.75), I('garden', 'peach', .037, .95, 1.95), I('garden', 'cream', .037, .95, -2.05), I('peony', 'blush', .038, .95, 3.10),
      I('ran', 'wine', .025, .72, -.08), I('ran', 'wine', .024, .75, 2.6), I('garden', 'blush', .033, 1.36, -.12), I('ran', 'peach', .025, 1.36, .62), I('garden', 'rose', .033, 1.36, 1.25), I('ran', 'cream', .024, 1.36, 1.85), I('garden', 'wine', .031, 1.36, 2.45), I('ran', 'blush', .025, 1.36, 3.1), I('garden', 'peach', .033, 1.36, -2.6), I('ran', 'rose', .024, 1.36, -1.95), I('garden', 'wine', .031, 1.36, -1.35), I('ran', 'cream', .025, 1.36, -.75)];
    for (let it = 0; it < 500; it++) { for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) { const A = items[i], B = items[j], need = (A.rho + B.rho) * .97 / RD, an = A.n.angleTo(B.n); if (an >= need) continue; const push = (need - an) * .5, ax = B.n.clone().sub(A.n); ax.normalize(); const wa = B.rho / (A.rho + B.rho); A.n.addScaledVector(ax, -push * wa).normalize(); B.n.addScaledVector(ax, push * (1 - wa)).normalize(); } for (const A of items) { const be = Math.acos(clamp(A.n.y, -1, 1)); if (be > LOW) A.n.copy(dir(LOW, Math.atan2(A.n.x, A.n.z))); } }
    const balls: Ball[] = items.map((q) => ({ p: C.clone().addScaledVector(q.n, RD - q.rho * .30), r: q.rho }));
    if (import.meta.env.DEV) { let worst = 9; items.forEach((A, i) => items.forEach((B, j) => { if (j > i) worst = Math.min(worst, A.n.angleTo(B.n) * RD / (A.rho + B.rho)); })); this.spacing = worst; }
    const mats: Record<string, THREE.MeshPhysicalMaterial> = {}, green0 = col('#4d6b3a');
    items.forEach((q, i) => {
      const set = kinds[q.k], F = set[i % set.length], s = q.rho / F.radius, o3 = new THREE.Object3D(); o3.position.copy(C).addScaledVector(q.n, RD - F.face * s * .80); o3.quaternion.setFromUnitVectors(V(0, 1, 0), q.n).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), r() * 6.28)); o3.scale.setScalar(s); o3.updateMatrix();
      const tn = T[q.t], main = col(tn.main).offsetHSL((r() - .5) * .012, 0, (r() - .5) * .02), deep = col(tn.deep), rim = col(tn.rim), src = F.a.c, out = new Float32Array(src.length), p = V(0, 0, 0), c = col('#fff'); for (let k = 0; k < src.length; k += 3) { p.set(F.a.b[k], F.a.b[k + 1], F.a.b[k + 2]).applyMatrix4(o3.matrix); const ao = tucked(p, balls, i), v = src[k], e = src[k + 1]; if (src[k + 2] < 0) c.copy(green0).multiplyScalar(.6 * ao); else { c.copy(deep).multiplyScalar(lerp(.42, 1, smoothstep(v, .08, .62))).lerp(main, smoothstep(v, .20, .90)).lerp(rim, e * .55); c.multiplyScalar(lerp(.55, 1, ao)); if (ao < 1) c.lerp(deep, (1 - ao) * .30); } out[k] = c.r; out[k + 1] = c.g; out[k + 2] = c.b; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', F.geo.attributes.position); g.setAttribute('normal', F.geo.attributes.normal); g.setAttribute('color', new THREE.BufferAttribute(out, 3)); g.setIndex(F.geo.index); g.morphAttributes = F.geo.morphAttributes; g.boundingSphere = F.geo.boundingSphere;
      const m = (mats[q.t] ??= new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: .68, side: THREE.DoubleSide, sheen: .45, sheenRoughness: .55, sheenColor: rim, emissive: main, emissiveIntensity: .045, envMapIntensity: .8 })); const o = new THREE.Mesh(g, m); o.position.copy(o3.position); o.quaternion.copy(o3.quaternion); o.scale.setScalar(s); o.castShadow = o.receiveShadow = true; o.morphTargetInfluences = [.34]; this.body.add(o); this.blooms.push({ m: o, d: .2 + Math.acos(clamp(q.n.y, -1, 1)) * .9 + r() * .5, q: o.quaternion.clone(), s });
    });
    // the open places between them, widest first
    const gaps: { n: THREE.Vector3; w: number }[] = []; { const cand: { n: THREE.Vector3; w: number }[] = []; for (let i = 0; i < 2600; i++) { const n = dir(Math.acos(1 - (i / 2600) * 1.02), i * 2.39996); cand.push({ n, w: Math.min(...items.map((q) => q.n.angleTo(n) * RD - q.rho)) }); } cand.sort((x, y) => y.w - x.w); for (const c of cand) if (c.w > -.004 && gaps.every((g) => g.n.angleTo(c.n) * RD > .026)) gaps.push(c); }

    // ---- greenery. It all sits behind or between the flowers, never across their faces
    const G = new Weave(), gum = col('#9db3a2'), gumD = col('#58705f'), leaf = col('#27401f'), leafL = col('#587a3c'), stem = col('#53693a'), lav = col('#9a86d6'), lavD = col('#54418a'), shade = (c: THREE.Color, p: THREE.Vector3) => c.multiplyScalar(tucked(p, balls) * lerp(.25, 1, smoothstep(p.distanceTo(C), .045, .115)));
    const blade = (p: THREE.Vector3, d: THREE.Vector3, n: THREE.Vector3, L: number, W: number, round: number, c0: THREE.Color, c1: THREE.Color, droop = .20) => { const s = d.clone().cross(n).normalize(), nn = s.clone().cross(d).normalize(), k = r(), at = (u: number, v: number) => { const x = u * 2 - 1, w = W * Math.pow(Math.sin(Math.PI * clamp(round ? Math.pow(v, .85) : Math.pow(v, .62), 0, 1)), round ? .55 : .9); return p.clone().addScaledVector(d, L * v).addScaledVector(s, x * w).addScaledVector(nn, Math.abs(x) * w * .22 - v * v * L * droop + Math.sin(x * 4 + k * 6) * W * .05); }; G.patch(L < .01 ? 2 : 6, L < .01 ? 4 : 8, (u, v) => { const q = at(u, v); return [q.x, q.y, q.z]; }, (u, v) => shade(c0.clone().lerp(c1, .25 + .55 * v + k * .2).multiplyScalar(Math.abs(u - .5) < .1 ? 1.16 : 1), at(u, v)), true); };
    // a dark bed of leaves, so the gaps read as green shade
    for (let i = 0; i < 60; i++) { const n = dir(Math.acos(1 - (i + .5) / 60 * .95), i * 2.39996), d = n.clone().cross(V(Math.cos(i * 1.7), .4, Math.sin(i * 1.7))).normalize().addScaledVector(n, .22).normalize(); blade(C.clone().addScaledVector(n, .070), d, n, .036, .013, 0, leaf, leafL, .1); }
    // small rose leaves standing up in the gaps, edge-on to the flowers
    gaps.slice(0, 26).forEach((g, i) => { const t = g.n.clone().cross(V(Math.cos(i * 2.1), .3, Math.sin(i * 2.1))).normalize(); for (const a of [0, 2.2, 4.3]) { const s = t.clone().applyAxisAngle(g.n, a), d = g.n.clone().addScaledVector(s, .42).normalize(); blade(C.clone().addScaledVector(g.n, .082), d, s, .034 + r() * .006, .0085, 0, leaf, leafL, .28); } });
    // waxflower: small white stars filling the remaining gaps
    const wax = (p: THREE.Vector3, n: THREE.Vector3, s: number) => { const sx = n.clone().cross(V(.31, .2, .9)).normalize(), sy = n.clone().cross(sx), k = r() * 6, c0 = col('#fbd9d2'), c1 = col('#fffaf4'); for (let i = 0; i < 5; i++) { const a = k + i * 1.2566, d = sx.clone().multiplyScalar(Math.cos(a)).addScaledVector(sy, Math.sin(a)).addScaledVector(n, .30).normalize(), side = d.clone().cross(n).normalize(); G.patch(4, 4, (u, v) => { const x = u * 2 - 1, w = s * .47 * Math.pow(Math.sin(Math.PI * Math.min(1, .10 + v * .80)), .7), q = p.clone().addScaledVector(d, s * v).addScaledVector(side, x * w).addScaledVector(n, (x * x * .16 + v * v * .10) * s); return [q.x, q.y, q.z]; }, (_, v) => c0.clone().lerp(c1, smoothstep(v, .1, .6)), true); } G.patch(6, 3, (u, v) => { const a = u * 6.2832, b = v * 1.6, q = p.clone().addScaledVector(sx, Math.sin(b) * Math.cos(a) * s * .24).addScaledVector(sy, Math.sin(b) * Math.sin(a) * s * .24).addScaledVector(n, Math.cos(b) * s * .22); return [q.x, q.y, q.z]; }, () => col('#b8435a'), true); };
    gaps.slice(0, 22).forEach((g) => { const sx = g.n.clone().cross(V(.3, .8, .5)).normalize(); for (let j = 0; j < 3; j++) { const o = sx.clone().applyAxisAngle(g.n, j * 2.094 + r()), n = g.n.clone().addScaledVector(o, .32).normalize(), a = C.clone().addScaledVector(g.n, .080), b = C.clone().addScaledVector(g.n, .105 + r() * .006).addScaledVector(o, .0075); G.tube([a, a.clone().lerp(b, .5), b], () => .0006, () => stem, 4); wax(b, n, .0068 + r() * .0014); } });
    // lavender and silver-dollar gum, fanned out behind and around the edge
    const lavender = (n: THREE.Vector3, reach: number) => { const a = C.clone().addScaledVector(n, .07), P = Array.from({ length: 9 }, (_, i) => a.clone().addScaledVector(n, (reach - .07) * i / 8).add(V(0, -.010 * (i / 8) ** 2, 0))); G.tube(P, () => .0010, () => stem, 5); const s0 = n.clone().cross(V(0, 1, .01)).normalize(); for (let i = 0; i < 48; i++) { const t = i / 48, q = P[8].clone().addScaledVector(n, -.040 + t * .044), o = s0.clone().applyAxisAngle(n, i * 2.4), rr = .0036 * (1.15 - t * .8); blade(q.addScaledVector(o, rr), o.clone().addScaledVector(n, .9).normalize(), n, .0062, .0021, 1, lavD, lav); } };
    const gumSprig = (be: number, az: number, reach: number) => { const n = dir(be, az), a = C.clone().addScaledVector(n, .075).add(V(0, -.012, 0)), P = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return a.clone().addScaledVector(n, (reach - .075) * t).add(V(0, .012 * t - .014 * t * t, 0)); }); G.tube(P, (t) => .0013 * (1.2 - t * .7), () => col('#7a6a4c'), 5); const side = n.clone().cross(V(0, 1, 0)).normalize(), up = side.clone().cross(n).normalize(); for (let i = 0; i < 6; i++) { const q = P[Math.round(4 + i * 1.6)], sz = lerp(.0125, .0070, i / 5); for (const s of [-1, 1]) { const d = side.clone().multiplyScalar(s).addScaledVector(n, .55).addScaledVector(up, .18 + (i % 2) * .22).normalize(); blade(q, d, up, sz * 1.75, sz * .86, 1, gumD, gum, .12); } } blade(P[12], n, up, .012, .0052, 1, gumD, gum, .1); };
    for (let i = 0; i < 13; i++) { const az = i / 13 * 6.2832 + .24; gumSprig(1.46 + (i % 2) * .06, az, Math.cos(az) > .86 ? .132 : .160 + (i % 3) * .007); } for (let i = 0; i < 16; i++) { const az = i / 16 * 6.2832, n = dir(1.48, az), up = V(0, 1, 0).addScaledVector(n, .1).normalize(); blade(C.clone().addScaledVector(n, .092).add(V(0, -.012, 0)), n, up, .046, .0135, 0, leaf, leafL, .14); }
    gaps.filter((g) => { const be = Math.acos(clamp(g.n.y, -1, 1)), az = Math.atan2(g.n.x, g.n.z); return be > .55 && be < 1.45 && Math.cos(az) < .25; }).slice(0, 9).forEach((g, i) => lavender(g.n, .150 + (i % 3) * .007));
    // stems, crossing at the ribbon
    for (let i = 0; i < 26; i++) { const an = i * 2.4, rr = Math.sqrt(i / 26); G.tube([V(Math.cos(an) * rr * .034, .002, Math.sin(an) * rr * .034), V(Math.cos(an + .5) * rr * .022, .065, Math.sin(an + .5) * rr * .022), V(Math.cos(an + 1) * rr * .016, .115, Math.sin(an + 1) * rr * .016), V(Math.cos(an + 1.6) * rr * .034, .180, Math.sin(an + 1.6) * rr * .034)], () => .0026, (t) => stem.clone().multiplyScalar(.55 + .5 * (1 - t)), 6); }
    const gm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .70, side: THREE.DoubleSide, envMapIntensity: .8 }), green = new THREE.Mesh(G.geometry(false), gm); green.castShadow = green.receiveShadow = true; this.body.add(green);

    // ---- paper: squares of tissue and ivory wrap, their corners standing up behind the flowers and folded low in front
    const nrm = a.tex.paper_n.clone(); nrm.repeat.set(5, 3); nrm.needsUpdate = true; const sheet = (rIn: number, wide: number, top: number, turn: number, corners: number, seed: number, c: string, rough: number) => { const W = new Weave(), q = rng(seed), ph = [q() * 6, q() * 6, q() * 6], uv: number[] = [], tint = col(c); const nu = 240, nv = 26; W.patch(nu, nv, (u, v) => { const an = u * 6.8 + turn, cr = Math.pow(Math.abs(Math.cos(an * corners / 2 + ph[0])), 1.5), back = .5 - .5 * Math.cos(an), pl = Math.sin(an * 11 + ph[1]) * .55 + Math.sin(an * 7 + ph[2]) * .45, fold = Math.sign(pl) * Math.pow(Math.abs(pl), .7), R1 = wide + .010 * cr * (.3 + .7 * back) + .012 * back - .014 * (1 - back), H1 = top + .014 * cr * (.15 + .85 * back) + .074 * back; const R = lerp(rIn, R1, Math.pow(v, 1.10)) + u * .003 + fold * lerp(.0012, .0050, v) * (1 - .4 * v) + .010 * Math.pow(v, 8), h = lerp(.118, H1, v); return [Math.sin(an) * R, h, Math.cos(an) * R]; }, (u, v) => { const an = u * 6.8 + turn, pl = Math.sin(an * 11 + ph[1]) * .55 + Math.sin(an * 7 + ph[2]) * .45; return tint.clone().multiplyScalar(lerp(.40, 1, smoothstep(v, 0, .7)) * lerp(.88, 1, .5 + .5 * pl)); }, true); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) uv.push(i / nu, j / nv); const g = W.geometry(false); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, side: THREE.DoubleSide, normalMap: nrm, normalScale: new THREE.Vector2(.4, .4), envMapIntensity: .6 })); m.castShadow = m.receiveShadow = true; this.body.add(m); };
    sheet(.0180, .120, .180, 2.6, 5, 7, '#f3cfc6', .82); sheet(.0205, .124, .168, 3.1, 4, 11, '#f7efe0', .88);
    { const W = new Weave(), c = col('#f7efe0'); W.patch(150, 14, (u, v) => { const an = u * 6.5, pl = Math.sin(an * 9 + 1) * .5 + Math.sin(an * 6 + 2) * .4; const R = lerp(.0215, .048, Math.pow(v, .8)) + pl * lerp(.0014, .0050, v) + u * .002; return [Math.sin(an) * R, lerp(.114, .034 + .012 * Math.sin(an * 3) + .005 * pl, v), Math.cos(an) * R]; }, (_, v) => c.clone().multiplyScalar(lerp(.45, .95, v)), true); const m = new THREE.Mesh(W.geometry(false), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide, envMapIntensity: .6 })); m.castShadow = m.receiveShadow = true; this.body.add(m); }

    // satin ribbon and bow
    const RB = new Weave(), rc = col('#c8443c'), sat = (v: number) => rc.clone().multiplyScalar(.72 + .5 * Math.abs(Math.sin(v * 9))); RB.patch(60, 6, (u, v) => { const an = u * 6.2832, R = .0262 + .0014 * Math.sin(v * Math.PI) + .0005 * Math.sin(an * 11); return [Math.sin(an) * R, .125 + v * .020 + .0008 * Math.sin(an * 3), Math.cos(an) * R]; }, (_, v) => rc.clone().multiplyScalar(.7 + .35 * Math.sin(v * Math.PI)), true);
    for (const s of [-1, 1]) { RB.patch(5, 30, (u, v) => { const t = v * Math.PI * 2, x = s * (.0035 + .0215 * (1 - Math.cos(t)) * .72), w = (u - .5) * lerp(.007, .0185, Math.pow(Math.sin(v * Math.PI), .7)), lift = .0052 * (1 - Math.cos(t)) * (1 + .22 * s); return [x - w * .22 * s, .135 + lift + w * .92 - .0035 * Math.sin(t), .0395 + .0105 * Math.sin(t) + w * .34 - .004 * (1 - Math.cos(t))]; }, (_, v) => sat(v), true); RB.patch(5, 24, (u, v) => { const w = (u - .5) * .0135, y = .132 - v * .076 - (s > 0 ? v * .012 : 0) + (v > .95 ? Math.abs(u - .5) * -.010 : 0); return [s * (.003 + v * .022 + .004 * Math.sin(v * 7)) + w, y, .032 + .016 * v + .0045 * Math.sin(v * 8 + s)]; }, (_, v) => sat(v * .8), true); }
    RB.patch(12, 6, (u, v) => { const an = u * 6.2832, b = v * Math.PI; return [Math.sin(b) * Math.cos(an) * .0062, .135 + Math.cos(b) * .0072, .032 + Math.sin(b) * Math.sin(an) * .0050]; }, () => rc.clone().multiplyScalar(.95), true);
    const rib = new THREE.Mesh(RB.geometry(false), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .36, sheen: 1, sheenRoughness: .3, sheenColor: '#ffb0a4', side: THREE.DoubleSide, envMapIntensity: 1.1 })); rib.position.y = -.021; rib.castShadow = true; this.body.add(rib);

    // the tag: "for Abbie" on one side, his note on the other
    const TW = 1200, TH = 820, w = .0960, h = w * TH / TW, face = (draw: (x: CanvasRenderingContext2D) => void, seed: number) => { const { c, x } = paperBase(TW, TH, seed); x.fillStyle = INK; x.textAlign = 'center'; draw(x); return new THREE.MeshStandardMaterial({ map: canvasTexture(c), roughness: .9, envMapIntensity: .5 }); }, F = HAND;
    const front = face((x) => { x.font = `400 190px ${F}`; x.fillText(FLOWER_TAG.front, TW / 2, TH / 2 + 56); }, 21), back = face((x) => { const n = FLOWER_TAG.lines.length, lh = 112; x.font = `400 66px ${F}`; FLOWER_TAG.lines.forEach((l, i) => x.fillText(l, TW / 2, 232 + i * lh)); x.font = `400 84px ${F}`; x.fillText(FLOWER_TAG.from, TW / 2, 232 + n * lh + 40); }, 22);
    const pf = new THREE.Mesh(new THREE.PlaneGeometry(w, h), front), pb = new THREE.Mesh(new THREE.PlaneGeometry(w, h), back); pf.position.z = .0003; pb.position.z = -.0003; pb.rotation.y = Math.PI; pf.castShadow = true; this.tag.add(pf, pb); this.group.add(this.tag);
    this.string = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(.003, .114, .036), V(.022, .120, .050), V(.048, .100, .057)), 14, .00055, 5), new THREE.MeshStandardMaterial({ color: '#d9c6a0', roughness: .9 })); this.body.add(this.string);

    const sc = canvas(128, 128), sx = sc.getContext('2d')!, gr = sx.createRadialGradient(64, 64, 6, 64, 64, 62); gr.addColorStop(0, 'rgba(0,0,0,.92)'); gr.addColorStop(.45, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); sx.fillStyle = gr; sx.fillRect(0, 0, 128, 128); this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(.27, .27), new THREE.MeshBasicMaterial({ map: canvasTexture(sc), transparent: true, depthWrite: false })); this.shadow.rotation.x = -Math.PI / 2; this.shadow.visible = false;
    this.hit = new THREE.Mesh(new THREE.CylinderGeometry(.145, .06, .40, 12), new THREE.MeshBasicMaterial({ visible: false })); this.hit.position.y = .20; this.body.add(this.hit);
  }
  place(p: THREE.Vector3) { this.rest.copy(p); this.group.position.copy(p); this.shadow.position.copy(p).add(new THREE.Vector3(0, .0008, 0)); }
  /** Quietly there, the next time she looks up. */
  arrive() { if (this.state === 'hidden') { this.state = 'table'; this.group.visible = this.shadow.visible = true; } }
  get spot() { return this.rest; }
  private lit = 0;
  /** the petals brighten with the cue beside them */
  glow(k: number) { if (k === this.lit) return; this.lit = k; for (const b of this.blooms) (b.m.material as THREE.MeshPhysicalMaterial).emissiveIntensity = .045 + k * .16; }
  lift() { this.state = 'held'; this.opened = true; }
  readCard() { this.state = 'card'; }
  putDown() { this.state = 'table'; this.spin = 0; }

  update(dt: number, cam: THREE.PerspectiveCamera) {
    if (this.state === 'hidden') return; this.time += dt; const up = this.state === 'held' || this.state === 'card'; this.out = damp(this.out, up ? 1 : 0, 3.2, dt); this.cardK = damp(this.cardK, this.state === 'card' ? 1 : 0, 3.6, dt); this.tiltC.lerp(this.tilt, 1 - Math.exp(-5 * dt)); this.spinC = damp(this.spinC, this.spin, 7, dt); if (this.opened) this.age += dt;
    for (const b of this.blooms) { const k = ease(clamp((this.age - b.d - .5) / 2.6, 0, 1)); b.m.morphTargetInfluences![0] = lerp(.34, 1, k); b.m.scale.setScalar(b.s * lerp(.94, 1, k)); }
    const e = ease(this.out), tan = Math.tan(cam.fov * Math.PI / 360), fit = (w: number, h: number) => Math.max(w / (2 * tan * cam.aspect), h / (2 * tan)), D = Math.max(fit(.318, .435), .42), q = cam.quaternion, at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, -z).applyQuaternion(q).add(cam.position);
    const hq = q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(.46 + this.tiltC.y * .20, this.tiltC.x * .30, 0))).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.spinC + Math.sin(this.time * .5) * .05)); const c0 = new THREE.Vector3(0, -.205, 0).applyQuaternion(hq), hold = at(0, .006 + this.cardK * tan * D * .30, D * (1 + this.cardK * .16)).add(c0);
    this.group.position.lerpVectors(this.rest, hold, e); this.group.position.y += Math.sin(e * Math.PI) * .05; this.group.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), .12).slerp(hq, e); (this.shadow.material as THREE.MeshBasicMaterial).opacity = 1 - e; this.group.updateMatrixWorld();
    // the tag swings on its string, then comes up to be read
    const sw = Math.sin(this.time * 1.7) * .05 * (.4 + e), hp = this.tagHome.p, hq2 = this.tagHome.q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, sw, sw * .7))), k = ease(this.cardK); if (k < .002) { this.tag.position.copy(hp); this.tag.quaternion.copy(hq2); } else { const inv = this.group.quaternion.clone().invert(), dT = Math.max(fit(.0960 * 1.10, .0656 * 2.1), .13), P = at(0, -(tan * dT - .0328) * .72, dT).sub(this.group.position).applyQuaternion(inv), Q = inv.multiply(q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(this.tiltC.y * .14, Math.PI + this.tiltC.x * .20, 0))); this.tag.position.lerpVectors(hp, P, k); this.tag.quaternion.copy(hq2).slerp(Q, k); } this.tag.scale.setScalar(lerp(.62, 1, k)); this.string.visible = k < .15;
  }
}
