import * as THREE from 'three';
import type { DialogueBeat } from '../data/driveContent';
import { canvas, canvasTexture, clamp, damp, wrap } from '../core/util';

const rr = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

export type HudHit = { choice: number } | { next: true } | { open: true };
/** Farid's side of the conversation, projected onto the windscreen. */
export class Hud {
  shade: THREE.Mesh; private shadeK = { value: 0 }; private shadeH = { value: 1 };
  c = canvas(1024, 900); x = this.c.getContext('2d')!; tex = canvasTexture(this.c); mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; k = 0; target = 0; private age = 0; private mode: 'line' | 'ask' | 'reply' = 'line'; private text = ''; private you = ''; private opts: string[] = []; private hits: { y: number; h: number; a: HudHit }[] = []; private drawn = -1; accent = '#ffd7a6'; private queue: (() => void) | null = null; voice = 0;
  constructor() { this.mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(.76, .76 * 900 / 1024), this.mat); this.mesh.renderOrder = 8; this.shade = new THREE.Mesh(new THREE.PlaneGeometry(1.15, .92), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: this.shadeK, h: this.shadeH }, vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float k, h; varying vec2 v; void main(){ vec2 q = vec2(v.x, v.y / h); float d = length(max(abs(q) - vec2(.35, .30), 0.)); gl_FragColor = vec4(.004, .003, .006, k * smoothstep(.65, 0., d)); }' })); this.shade.renderOrder = 7; }
  private set(f: () => void) { if (this.k > .05) { this.target = 0; this.queue = f; } else f(); }
  line(t: string, sub = '') { this.set(() => { this.mode = 'line'; this.text = t; this.you = sub; this.opts = []; this.begin(); }); }
  ask(b: DialogueBeat | { prompt: string; choices: { label: string }[] }) { this.set(() => { this.mode = 'ask'; this.text = b.prompt; this.you = ''; this.opts = b.choices.map((c) => c.label); this.begin(); }); }
  reply(you: string, t: string, more: string) { this.set(() => { this.mode = 'reply'; this.text = t; this.you = you; this.opts = [more]; this.begin(); }); }
  hide() { this.queue = null; this.target = 0; }
  private begin() { this.age = 0; this.drawn = -1; this.target = 1; }
  get visible() { return this.k > .4 && this.target === 1; }
  get ready() { return this.age > this.text.split(' ').length * .055 + .3; }
  get spoken() { return [this.you, this.text, ...this.opts].filter(Boolean).join('. '); }
  get isLine() { return this.mode === 'line'; }
  hit(u: number, v: number): HudHit | null { if (!this.visible) return null; const Y = (1 - v) * 900; if (!this.ready) { this.age = 99; return null; } void u; for (const h of this.hits) if (Y > h.y - 8 && Y < h.y + h.h + 8) return h.a; return this.mode === 'line' ? { open: true } : null; }
  update(dt: number) { this.k = damp(this.k, this.target, this.target ? 5 : 11, dt); if (this.k < .05 && this.queue) { const q = this.queue; this.queue = null; q(); } this.age += dt; this.mat.opacity = this.k * (.96 + .04 * Math.sin(this.age * 31)); this.mesh.visible = this.shade.visible = this.k > .01; this.shadeK.value = this.k * (this.mode === 'line' ? .78 : .80); const st = Math.min(400, Math.floor(this.age * 30)); if (this.mesh.visible && st !== this.drawn && (this.age < this.text.split(' ').length * .055 + 1.6)) { this.drawn = st; this.draw(); } }
  private draw() {
    const c = this.x, W = 1024, P = 40; c.fillStyle = '#000'; c.globalAlpha = 1; c.shadowBlur = 0; c.fillRect(0, 0, W, 900); this.hits = []; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; const big = this.mode === 'line'; const F = big ? '500 78px Newsreader, serif' : '500 59px Newsreader, serif', lh = big ? 88 : 68; c.font = F; const ls = wrap(c, this.text, W - P * 2); const cf = '500 47px Newsreader, serif'; c.font = cf; const ol = this.opts.map((o) => wrap(c, o, W - P * 2 - 76)); c.font = 'italic 500 47px Newsreader, serif'; const yl = this.you ? wrap(c, this.you, W - P * 2) : []; const H = (big ? 0 : 50) + (this.mode === 'reply' ? yl.length * 50 + 26 : 0) + ls.length * lh + (big && yl.length ? yl.length * 55 + 14 : 0) + ol.reduce((s, l) => s + l.length * 54 + 62, 0) + (ol.length ? 14 : 0); this.shadeH.value = clamp(H / 780, .28, 1.05); let y = clamp(450 - H / 2, 20, 400); c.shadowColor = 'rgba(255,190,120,.55)'; c.shadowBlur = 14; const col = (a: number) => `rgba(255,236,212,${a})`;
    if (this.mode === 'reply') { c.fillStyle = col(.7); yl.forEach((l) => { y += 55; c.fillText(l, P, y); }); y += 26; } if (!big) { c.fillStyle = this.accent; c.font = '600 32px Syne'; y += 38; c.fillText('Farid', P, y); y += 12; }
    let w = 0; ls.forEach((l) => { y += lh; let X = P; c.font = F; l.split(' ').forEach((q) => { const a = clamp((this.age - w * .055) / .35, 0, 1); w++; c.globalAlpha = a; c.fillStyle = col(1); c.fillText(q, X, y); X += c.measureText(q + ' ').width; }); }); const done = w * .055 + .25, a = clamp((this.age - done) / .5, 0, 1); c.globalAlpha = a;
    if (big && yl.length) { c.font = 'italic 500 47px Newsreader, serif'; c.fillStyle = col(.9); y += 14; yl.forEach((l) => { y += 55; c.fillText(l, P, y); }); } y += 34;
    ol.forEach((l, i) => { const h = l.length * 54 + 40; c.strokeStyle = this.accent; c.globalAlpha = a * .85; c.lineWidth = 3; rr(c, P, y, W - P * 2, h, 28); c.stroke(); c.globalAlpha = a * .10; c.fillStyle = this.accent; c.fill(); c.globalAlpha = a; c.font = cf; c.fillStyle = col(1); l.forEach((q, j) => c.fillText(q, P + 38, y + 62 + j * 54)); this.hits.push({ y, h, a: this.mode === 'ask' ? { choice: i } : { next: true } }); y += h + 22; }); c.globalAlpha = 1; c.shadowBlur = 0; this.tex.needsUpdate = true;
  }
}
