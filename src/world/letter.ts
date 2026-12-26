import * as THREE from 'three';
import type { Assets } from '../core/assets';
import { asset, canvas, canvasTexture, clamp, damp, ease, lerp } from '../core/util';
import { FARID_LETTER as L } from '../data/letter';
import { VoiceButton, type VoiceState } from './voice';

const EW = 0.196, EH = 0.134, PW = 0.180, PH = 0.2545, CW = 1240, CH = Math.round(CW * PH / PW);
export type LetterState = 'table' | 'held' | 'open' | 'reading';
/** Near-black ink on plain white stock, from the "Unfinished Chapters" letterhead. */
export const INK = '#1c1c1c', MUTED = '#4a4a4a', PAPER = '#fcfaf5';
type C2D = CanvasRenderingContext2D;

let signature: HTMLImageElement | null = null;
export const loadSignature = () => new Promise<void>((ok) => { const i = new Image(); i.onload = () => { signature = i; ok(); }; i.onerror = () => ok(); i.src = asset('textures/signature.webp'); });

export function paperBase(w: number, h: number, seed = 1) {
  const c = canvas(w, h), x = c.getContext('2d')!, g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#fffdf9'); g.addColorStop(.55, PAPER); g.addColorStop(1, '#f7f3ea'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  let s = seed * 9301; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < w * h / 520; i++) { x.fillStyle = `rgba(${r() > .5 ? '130,100,66' : '255,252,244'},${r() * .075})`; x.fillRect(r() * w, r() * h, 1 + r() * 2.2, 1 + r()); }
  x.lineWidth = 1; for (let i = 0; i < 70; i++) { x.strokeStyle = `rgba(120,92,62,${r() * .10})`; const a = r() * w, b = r() * h; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + r() * 24 - 12, b + r() * 24 - 12, a + r() * 40 - 20, b + r() * 40 - 20); x.stroke(); }
  return { c, x, r };
}
const HANDF = '"Bad Script", Caveat, cursive';
export const HAND = HANDF;
function breakLines(m: C2D, t: string, width: number) { const out: string[] = []; let l = ''; for (const w of t.split(' ')) { const q = l ? l + ' ' + w : w; if (l && m.measureText(q).width > width) { out.push(l); l = w; } else l = q; } if (l) out.push(l); return out; }

type Op = (x: C2D) => void;
/** Sets the letter over as many sheets as it needs. Drawing is deferred, so a sheet costs nothing until it is turned to. */
function layout(): Op[][] {
  const m = canvas(8, 8).getContext('2d')!, out: Op[][] = [[]], pad = 128, W = CW - pad * 2, TOP = 188, BOT = CH - 158, BODY = 46, LH = 67, GAP = 28; let y = 0, k = 0;
  const put = (o: Op) => out[out.length - 1].push(o), page = () => { out.push([]); y = TOP; }, jig = () => { k++; return Math.sin(k * 7.3) * 1.1; };
  const text = (t: string, X: number, Y: number, px = BODY, o: { col?: string; al?: CanvasTextAlign; bold?: boolean; slant?: boolean } = {}) => { const a = jig(), b = jig(), r = Math.sin(k * 3.1) * .0013; put((x) => { x.save(); x.font = `400 ${px}px ${HAND}`; x.fillStyle = x.strokeStyle = o.col ?? INK; x.textAlign = o.al ?? 'left'; x.translate(X + a, Y + b); x.rotate(r); if (o.slant) x.transform(1, 0, -.14, 1, 0, 0); x.fillText(t, 0, 0); x.lineWidth = px * (o.bold ? .046 : .016); x.lineJoin = 'round'; x.strokeText(t, 0, 0); x.restore(); }); };
  const R = CW - pad;
  // letterhead: sender on the left, reference and date on the right, then who it is for
  text(L.fromName, pad, 156, 46); text(L.fromLocation, pad, 222, 46);
  text(`Ref: ${L.ref}`, R, 156, BODY, { al: 'right' }); text(L.date, R, 222, BODY, { al: 'right' }); text(L.toName, pad, 346);
  text(L.salutation, pad, 478, 52); m.font = `400 ${BODY}px ${HAND}`; y = 560; breakLines(m, L.subject, W * .97).forEach((l) => { text(l, pad, y, BODY, { bold: true }); const w = m.measureText(l).width, Y = y + 17; put((x) => { x.strokeStyle = INK; x.lineCap = 'round'; x.lineWidth = 3; x.beginPath(); x.moveTo(pad - 3, Y + 1); x.bezierCurveTo(pad + w * .3, Y - 2.5, pad + w * .65, Y + 3, pad + w + 7, Y - 1); x.stroke(); }); y += LH + 4; }); y += GAP * .8;
  L.paragraphs.forEach((p) => {
    if (p === '~') { if (y > TOP) y += GAP; return; } const quote = p.startsWith('> '), inset = quote ? 62 : 0; m.font = `400 ${BODY}px ${HAND}`; const ls = breakLines(m, quote ? p.slice(2) : p, W - inset * 2);
    ls.forEach((l, n) => { const left = ls.length - n, room = Math.floor((BOT - y) / LH) + 1; if (room < 1 || (left > 1 && room === 1 && n === 0) || (left === 2 && room === 1)) page(); text(l, pad + inset, y, BODY, quote ? { col: MUTED, slant: true } : {}); y += LH; }); y += GAP;
  });
  // closing, his real signature, name and postscript stay together
  m.font = `400 ${BODY}px ${HAND}`; const cl = breakLines(m, L.closing, W), pl = breakLines(m, L.postscript, W), SG = 158, need = 34 + cl.length * LH + SG + 60 + LH * 2 + 40 + (pl.length - 1) * LH; if (y + need > BOT + 30) page(); else y += 34;
  cl.forEach((l) => { text(l, pad, y); y += LH; }); const sy = y - 34; put((x) => { if (signature) x.drawImage(signature, pad, sy, SG * signature.width / signature.height, SG); }); y += SG + 34; text(L.signature, pad, y); y += LH - 6; text(L.position, pad, y); y += LH + 40; pl.forEach((l) => { text(l, pad, y); y += LH; });
  return out;
}
function drawSheet(ops: Op[], i: number, n: number) { const { c, x } = paperBase(CW, CH, i + 1); ops.forEach((o) => o(x)); if (n > 1) { x.font = `400 34px ${HAND}`; x.fillStyle = MUTED; x.textAlign = 'center'; x.fillText(`${i + 1} / ${n}`, CW / 2, CH - 62); } return c; }
// The envelope has real depth: a back panel, a pocket that swells from its three glued edges, and a flap that bends over the top.
const ZB = -.0022, Z_SIDE = .0026, Z_LOW = .0032, WALL = .0062, FLAP = .0804, FL = WALL + FLAP, SEAL_L = WALL + EH / 2 + .010, NL = 30, NX = 14;
const step01 = (x: number, a: number, b: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const pillow = (x: number, y: number, z: number) => lerp(ZB + .0002, z, step01(Math.min(EW / 2 - Math.abs(x), y + EH / 2), 0, .0075));
function panel(A: [number, number], B: [number, number], C: [number, number], D: [number, number], z: number) { // edge AB is glued, edge CD is free
  const nu = 30, nv = 22, P: number[] = [], U: number[] = [], I: number[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = .5 - .5 * Math.cos(Math.PI * i / nu), v = Math.pow(j / nv, 1.8), x = lerp(lerp(A[0], B[0], u), lerp(C[0], D[0], u), v), y = lerp(lerp(A[1], B[1], u), lerp(C[1], D[1], u), v); P.push(x, y, pillow(x, y, z)); U.push(x / EW + .5, y / EH + .5); if (i < nu && j < nv) { const k = j * (nu + 1) + i; I.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** The flap as a strip of paper: y, z and heading at each distance from its hinge. k: 0 closed, 1 open. The tip is lifted first, so it bows. */
function flapPath(k: number) {
  const out: { y: number; z: number; f: number }[] = []; let y = EH / 2, z = ZB; const sub = 6, dl = FL / NL / sub; for (let i = 0; i <= NL; i++) { const at = (l: number) => { const shut = Math.PI / 2 + Math.PI / 2 * step01(l, WALL * .55, WALL * 1.35), open = -.16 + .16 * (l / FL) ** 2, q = ease(clamp(k * 1.28 - .28 * (1 - l / FL), 0, 1)); return lerp(shut, open, q); }; out.push({ y, z, f: at(i / NL * FL) }); for (let j = 0; j < sub; j++) { const a = at(i / NL * FL + (j + .5) * dl); y += Math.cos(a) * dl; z += Math.sin(a) * dl; } } return out;
}
const flapHalf = (l: number) => { const t = clamp((l - WALL) / FLAP, 0, 1); return lerp(EW / 2, .012, t) - .0016 * step01(t, 0, .03) - .004 * step01(t, .94, 1); };
function flapGeometry(inset: number) { const P = new Float32Array((NL + 1) * (NX + 1) * 3), U: number[] = [], I: number[] = []; for (let j = 0; j <= NL; j++) for (let i = 0; i <= NX; i++) { U.push(i / NX, j / NL); if (i < NX && j < NL) { const k = j * (NX + 1) + i; I.push(k, k + NX + 1, k + 1, k + 1, k + NX + 1, k + NX + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.userData.inset = inset; return g; }
/** Folded, sheets nest like a real stack: each turns about a crease a little in front of the page, so none passes through another. */
const LEAF = .0002, C_LOW = .0002, C_TOP = .0008, IN_Z = -.0008, IN_Y = -EH / 2 + .0085 + PH / 6, OUT = EH / 2 + PH / 6 + .005 - IN_Y;

export class Letter {
  group = new THREE.Group(); env = new THREE.Group(); state: LetterState = 'table'; private flapG: THREE.BufferGeometry[] = []; private flapAt = -1; private flapT = 0; private seal = new THREE.Group(); private halves: THREE.Mesh[] = []; sheets: { m: THREE.Mesh; fold: THREE.IUniform; idx: THREE.IUniform; k: number; mat: THREE.MeshStandardMaterial; tex: THREE.Texture | null }[] = []; private ops: Op[][] = []; private blank!: THREE.Texture; page = 0; private crack = 0; pull = 0; private pullV = 0; pullT = 0; private un = 0; private poseT = 0; private rest = { p: new THREE.Vector3(), q: new THREE.Quaternion() }; shadow: THREE.Mesh; envHit: THREE.Mesh; tilt = new THREE.Vector2(); private tiltC = new THREE.Vector2(); drag = 0; private from = new THREE.Vector3(); mats: THREE.MeshStandardMaterial[] = []; voice: VoiceButton | null = null;
  constructor(a: Assets, hasVoice: boolean) {
    if (hasVoice) this.voice = new VoiceButton();
    const nrm = a.tex.paper_n.clone(); nrm.repeat.set(3, 2.4); nrm.needsUpdate = true; const pt = canvasTexture(paperBase(1024, 700, 3).c); const paper = new THREE.MeshStandardMaterial({ map: pt, normalMap: nrm, normalScale: new THREE.Vector2(.5, .5), roughness: .92, side: THREE.DoubleSide, envMapIntensity: .5 }), inner = new THREE.MeshStandardMaterial({ color: '#7d2f2b', normalMap: nrm, roughness: .95, side: THREE.DoubleSide, envMapIntensity: .4 }); this.mats.push(paper, inner);
    const w = EW / 2, h = EH / 2, add = (g: THREE.BufferGeometry, m: THREE.Material, z: number, p: THREE.Object3D = this.env) => { const o = new THREE.Mesh(g, m); o.position.z = z; o.castShadow = o.receiveShadow = true; p.add(o); return o; };
    const rect = (i: number, top = 0) => new THREE.PlaneGeometry(EW - i * 2, EH - i - top).translate(0, (i - top) / 2, 0); add(rect(0), paper, ZB); add(rect(.0085, .0006), inner, ZB + .0003);
    for (const s of [-1, 1]) add(panel([s * w, -h], [s * w, h], [s * .010, -.004], [s * .004, .003], Z_SIDE + (s > 0 ? .0002 : 0)), paper, 0); add(panel([-w, -h], [w, -h], [-.009, .008], [.009, .008], Z_LOW), paper, 0);
    for (const [i, m] of [[0, paper], [.0050, inner]] as const) { const g = flapGeometry(i); this.flapG.push(g); add(g, m, 0).frustumCulled = false; }
    // wax seal: hand-poured rim, pressed poppy and an F, split along a jagged line
    const hc = canvas(256, 256), hx = hc.getContext('2d', { willReadFrequently: true })!; hx.fillStyle = '#000'; hx.fillRect(0, 0, 256, 256); hx.fillStyle = hx.strokeStyle = '#fff'; hx.lineWidth = 5; hx.beginPath(); hx.arc(128, 128, 96, 0, 7); hx.stroke(); hx.font = 'italic 600 128px Newsreader, Georgia, serif'; hx.textAlign = 'center'; hx.textBaseline = 'middle'; hx.fillText('F', 122, 134); hx.lineWidth = 4; for (const s of [-1, 1]) { hx.beginPath(); hx.moveTo(128 + s * 66, 172); hx.quadraticCurveTo(128 + s * 84, 128, 128 + s * 62, 82); hx.stroke(); for (let i = 0; i < 5; i++) { hx.beginPath(); hx.ellipse(128 + s * (78 - Math.abs(i - 2) * 4), 158 - i * 17, 10, 4.5, s * -.7, 0, 7); hx.fill(); } } hx.filter = 'blur(1.6px)'; hx.drawImage(hc, 0, 0); const D = hx.getImageData(0, 0, 256, 256).data; const wax = new THREE.MeshPhysicalMaterial({ color: '#8e1219', roughness: .30, clearcoat: .75, clearcoatRoughness: .2, side: THREE.DoubleSide, envMapIntensity: 1.3 }); this.mats.push(wax);
    const jag = (y: number) => .0011 * Math.sin(y * 900) + .0008 * Math.sin(y * 2300 + 1); for (const s of [-1, 1]) { const P: number[] = [], I: number[] = [], NR = 34, NA = 64; for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) { const t = -Math.PI / 2 + (i / NA) * Math.PI, e = .0168 + .0011 * Math.sin((s > 0 ? t : Math.PI - t) * 3 + .6) + .0007 * Math.sin((s > 0 ? t : Math.PI - t) * 7), r = e * Math.min(1, j / (NR - 3)); let X = Math.cos(t) * r * s; const Y = Math.sin(t) * r; X += jag(Y) * (1 - Math.min(1, Math.abs(X) / .008)); const q = r / e; let z = q > .80 ? .0030 + .0016 * Math.sin((q - .80) / .20 * Math.PI) - .0030 * Math.pow(Math.max(0, (q - .9) / .1), 2) : .0030 - .0004 * Math.min(1, (.80 - q) * 9); if (j > NR - 3) z = 0; const px = clamp(Math.round(128 + X / .0168 * 122), 0, 255), py = clamp(Math.round(128 - Y / .0168 * 122), 0, 255); if (q < .8) z += D[(py * 256 + px) * 4] / 255 * .00062; P.push(X, Y, z); if (i < NA && j < NR) { const k = j * (NA + 1) + i; s > 0 ? I.push(k, k + NA + 1, k + 1, k + 1, k + NA + 1, k + NA + 2) : I.push(k, k + 1, k + NA + 1, k + 1, k + NA + 2, k + NA + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const m = add(g, wax, 0, this.seal); this.halves.push(m); } this.env.add(this.seal);
    // address on the back of the envelope is replaced by a small ink note beneath the seal
    const nc = canvas(1024, 220), nx = nc.getContext('2d')!; nx.font = `400 104px ${HAND}`; nx.textAlign = 'center'; nx.fillStyle = INK; nx.fillText('Abbie', 512, 130); const note = new THREE.Mesh(new THREE.PlaneGeometry(.092, .0198), new THREE.MeshStandardMaterial({ map: canvasTexture(nc), transparent: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 })); note.position.set(0, -.046, Z_LOW + .0003); this.env.add(note);
    this.envHit = new THREE.Mesh(new THREE.PlaneGeometry(EW * 1.1, EH * 1.15), new THREE.MeshBasicMaterial({ visible: false })); this.envHit.position.z = .006; this.env.add(this.envHit);
    // sheets
    const pn = a.tex.paper_n.clone(); pn.repeat.set(2.4, 3.4); pn.needsUpdate = true; const bk = (this.blank = canvasTexture(paperBase(620, 877, 8).c)); this.ops = layout();
    this.ops.forEach((_, i) => { const fold = { value: new THREE.Vector2(1, 1) }, idx = { value: Math.min(4, i) }; const mk = (map: THREE.Texture, sd: THREE.Side) => { const m = new THREE.MeshStandardMaterial({ map, normalMap: pn, normalScale: new THREE.Vector2(.35, .35), roughness: .92, side: sd, envMapIntensity: .5, emissive: '#fff4e0', emissiveMap: map, emissiveIntensity: .13 }); m.onBeforeCompile = (s) => { s.uniforms.uFold = fold; s.uniforms.uI = idx; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform vec2 uFold; uniform float uI; vec3 fd(vec3 p, out float an){ float T = ${(PH / 6).toFixed(5)}, w = uI * ${LEAF.toFixed(5)}; an = 0.; vec3 q = p; float flat_ = 1. - max(uFold.x, uFold.y); if (p.y > T) { an = uFold.x * 3.14159 + .05 * flat_; float l = p.y - T, c = ${C_TOP.toFixed(5)}, z0 = -w - c; q.y = T + l * cos(an) - z0 * sin(an) * 1.; q.z = c + l * sin(an) + z0 * cos(an); } else if (p.y < -T) { an = -(uFold.y * 3.14159 + .065 * flat_); float l = -T - p.y, c = ${C_LOW.toFixed(5)}, z0 = -w - c, b = -an; q.y = -T - l * cos(b) + z0 * sin(b); q.z = c + l * sin(b) + z0 * cos(b); } else q.z = -w; q.z += .0016 * sin(p.x * 26.) * flat_ * flat_; return q; }`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nfloat an_; vec3 fp_ = fd(position, an_); objectNormal = vec3(objectNormal.x, objectNormal.y * cos(an_) - objectNormal.z * sin(an_), objectNormal.y * sin(an_) + objectNormal.z * cos(an_));`).replace('#include <begin_vertex>', 'vec3 transformed = fp_;'); }; m.customProgramCacheKey = () => 'sheet'; return m; };
      const g = new THREE.PlaneGeometry(PW, PH, 14, 60), front = mk(bk, THREE.FrontSide), m = new THREE.Mesh(g, front); const b = new THREE.Mesh(g, mk(bk, THREE.BackSide)); m.add(b); m.frustumCulled = b.frustumCulled = false; this.mats.push(front, b.material as THREE.MeshStandardMaterial); m.visible = i === 0; this.group.add(m); this.sheets.push({ m, fold, idx, k: i, mat: front, tex: null }); }); this.ink(0); this.ink(1);
    this.group.add(this.env); const sc = canvas(128, 96), sx = sc.getContext('2d')!; sx.filter = 'blur(7px)'; sx.fillStyle = '#000'; sx.fillRect(16, 16, 96, 64); this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(EW * 1.34, EH * 1.5), new THREE.MeshBasicMaterial({ map: canvasTexture(sc), transparent: true, depthWrite: false, opacity: .75 }));
  }
  /** Only the sheets near the one being read hold ink; the rest are blank paper until they are needed. */
  private ink(i: number) { const s = this.sheets[i]; if (!s || s.tex) return false; s.tex = canvasTexture(drawSheet(this.ops[i], i, this.ops.length)); s.mat.map = s.mat.emissiveMap = s.tex; return true; }
  private supply() { const p = this.page; for (const i of [p, p + 1, p + 2, p - 1]) if (this.ink(i)) return; this.sheets.forEach((s, i) => { if (s.tex && (i < p - 2 || i > p + 3) && i > 1) { s.mat.map = s.mat.emissiveMap = this.blank; (s.tex.image as HTMLCanvasElement).width = 0; s.tex.dispose(); s.tex = null; } }); }
  place(p: THREE.Vector3, rot: number) { this.rest.p.copy(p); this.rest.q.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, rot, 'YXZ')); this.rest.q.setFromEuler(new THREE.Euler(-Math.PI / 2, rot, 0, 'YXZ')); this.group.position.copy(p); this.group.quaternion.copy(this.rest.q); this.shadow.position.copy(p).add(new THREE.Vector3(-.004, -.0024, .004)); this.shadow.quaternion.copy(this.rest.q); }
  crackSeal() { this.state = 'open'; this.pullT = .30; }
  read() { this.state = 'reading'; this.pullT = 1; }
  turn(d: number) { const n = this.page + d; if (n < 0 || n >= this.sheets.length) return false; this.page = n; return true; }
  putDown() { this.state = 'table'; this.pullT = 0; this.page = 0; }
  get lifted() { return this.state !== 'table' || this.poseT > .02; }
  get turned() { return this.page; }
  /** the page is open and flat */
  get ready() { return this.un > .86; }
  update(dt: number, cam: THREE.PerspectiveCamera, said: VoiceState) {
    // one thing at a time: the seal gives, the flap lifts, the letter slides clear of the pocket, and only then does it unfold. Putting it down plays it backwards
    const open = this.state === 'open' || this.state === 'reading', back = this.state === 'table', settled = this.sheets[0].k > -.05; this.crack = damp(this.crack, open ? 1 : this.crack, 14, dt);
    if (open && this.crack > .85) this.flapT = Math.min(1, this.flapT + dt / 1.05); else if (!open && this.pull < .02) this.flapT = Math.max(this.crack > .5 ? .05 : 0, this.flapT - dt / .75);
    const want = this.state === 'reading' ? 1 : open && this.flapT > .82 ? this.pullT : 0, hold = this.state === 'reading' && this.flapT < .90 ? this.pull : !open && this.un > .01 ? this.pull : want; { const om = 2 / (open ? .30 : .20), x = om * dt, ex = 1 / (1 + x + .48 * x * x + .235 * x * x * x), ch = this.pull - hold, tmp = (this.pullV + om * ch) * dt; this.pullV = (this.pullV - om * tmp) * ex; this.pull = clamp(hold + (ch + tmp) * ex, 0, 1); }
    if (this.state === 'reading' && this.pull > .985) this.un = Math.min(1, this.un + dt / 1.9); else if (this.state !== 'reading' && settled) this.un = Math.max(0, this.un - dt / 1.05);
    this.poseT = damp(this.poseT, back && this.un < .01 && this.pull < .06 ? 0 : back ? this.poseT : 1, 3.6, dt); this.tiltC.lerp(this.tilt, 1 - Math.exp(-5 * dt)); this.drag = damp(this.drag, 0, 6, dt);
    if (this.state !== 'table' && (this.un === 0 || this.un === 1)) this.supply();
    const tan = Math.tan(cam.fov * Math.PI / 360), fit = (w: number, h: number) => Math.max(w / (2 * tan * cam.aspect), h / (2 * tan)); const dE = fit(EW * 1.22, EH * 2.4), q = cam.quaternion.clone(), at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, -z).applyQuaternion(q).add(cam.position); const e = ease(this.poseT), r = step01(this.un, .80, 1), go = ease(this.un / .60), side = cam.aspect > 1.45, room = this.voice && !side ? VoiceButton.H + .018 : 0, dP = fit(PW * 1.07, PH * 1.08 + room), shift = side && this.voice ? -.055 : 0;
    const hq = q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.10 + this.tiltC.y * .16, this.tiltC.x * .22, 0))); this.group.position.lerpVectors(this.rest.p, at(0, -.020 - this.pull * .052, dE), e); this.group.position.y += Math.sin(e * Math.PI) * .03; this.group.quaternion.slerpQuaternions(this.rest.q, hq, e); (this.shadow.material as THREE.MeshBasicMaterial).opacity = .75 * (1 - e); this.shadow.visible = e < .98;
    if (Math.abs(this.flapT - this.flapAt) > 1e-5) { this.flapAt = this.flapT; const path = flapPath(this.flapT); for (const g of this.flapG) { const p = g.attributes.position as THREE.BufferAttribute, n = g.userData.inset as number, lift = n ? .0002 : 0, end = FL - n * 1.1; for (let j = 0; j <= NL; j++) { const l = n ? lerp(WALL * 1.1, end, j / NL) : j / NL * end, q = l / FL * NL, a = Math.min(NL - 1, Math.floor(q)), t = q - a, A = path[a], B = path[a + 1], f = lerp(A.f, B.f, t), hw = flapHalf(l) - n * (1.6 - .25 * (l / FL)); for (let i = 0; i <= NX; i++) p.setXYZ(j * (NX + 1) + i, (i / NX * 2 - 1) * hw, lerp(A.y, B.y, t) - Math.sin(f) * lift, lerp(A.z, B.z, t) + Math.cos(f) * lift); } p.needsUpdate = true; g.computeVertexNormals(); }
      const q = SEAL_L / FL * NL, a = Math.floor(q), t = q - a, f = lerp(path[a].f, path[a + 1].f, t); this.seal.position.set(0, lerp(path[a].y, path[a + 1].y, t) + Math.sin(f) * .0004, lerp(path[a].z, path[a + 1].z, t) - Math.cos(f) * .0004); this.seal.rotation.x = f - Math.PI; }
    this.halves.forEach((o, i) => { const s = i ? 1 : -1, c = this.crack; o.position.set(s * c * .0011, i ? c * .0006 : 0, 0); o.rotation.set(0, s * c * .07, s * c * -.05); });
    { const d = ease(this.un / .42); this.env.position.set(0, -d * .36, -d * .07); this.env.rotation.x = d * .45; this.env.visible = d < .995; }
    const g = this.group, inv = g.quaternion.clone().invert(); this.sheets.forEach((s, i) => { const cur = i - this.page; (s.fold.value as THREE.Vector2).set(1 - ease((this.un - .20) / .46), 1 - ease((this.un - .44) / .48)); s.m.visible = cur < 5; s.k = damp(s.k, cur, 6, dt); const fr = clamp(-s.k, 0, 1), bh = Math.max(0, s.k), fan = Math.min(2.2, bh); const target = at(shift, room / 2, dP).sub(g.position).applyQuaternion(inv); const inEnv = new THREE.Vector3(0, IN_Y + this.pull * OUT, IN_Z); this.from.copy(inEnv).lerp(target, go); s.m.position.copy(this.from); s.m.position.x += fan * .0035 * r + Math.sin(fr * Math.PI) * PW * 1.12; s.m.position.y -= fan * .003 * r; s.m.position.z += (-bh * .0024 - fr * .012) * r + Math.sin(fr * Math.PI) * .01; s.m.rotation.z = (-fan * .012 + Math.sin(fr * Math.PI) * -.12) * r + (cur === 0 ? this.drag * .1 : 0); if (cur === 0) s.m.position.x += this.drag * PW; });
    // beside the page on a wide screen, under it on a tall one; a touch nearer than the paper
    if (this.voice) { const z = .985; this.voice.update(dt, this.state === 'reading' && this.un > .9, side ? at((shift + PW / 2 + .022 + VoiceButton.W / 2) * z, -.02, dP * z) : at(0, (room / 2 - PH / 2 - .0125 - VoiceButton.H / 2) * z, dP * z), hq, said); }
  }
  /** uv on current sheet (0..1, y up) */
  hit(ray: THREE.Raycaster) { const s = this.sheets[this.page].m, inv = s.matrixWorld.clone().invert(), o = ray.ray.origin.clone().applyMatrix4(inv), d = ray.ray.direction.clone().transformDirection(inv); const t = -o.z / d.z; if (t < 0) return null; const x = (o.x + d.x * t) / PW + .5, y = (o.y + d.y * t) / PH + .5; return x > 0 && x < 1 && y > 0 && y < 1 ? { x, y } : null; }
}
