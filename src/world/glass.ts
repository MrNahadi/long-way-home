import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import type { Assets } from '../core/assets';
import type { Pipeline } from '../core/pipeline';
import { B, canvas, canvasTexture, clamp } from '../core/util';

/** Windscreen surface: must match W() in tools/blender/cabin.py */
export function W(u: number, v: number, lift = 0) { const b = Math.sin(Math.PI * v); return B(u * (0.74 - 0.14 * v), 1.24 - 0.82 * v - 0.1 * u * u + 0.02 * b + 0.52 * lift, 0.925 + 0.5 * v - 0.015 * u * u + 0.03 * b + 0.85 * lift); }
/** metres on the glass -> 3D */
export const G = (gx: number, gy: number, lift = 0) => { const v = gy / 0.98; return W(gx / (0.74 - 0.14 * v), v, lift); };

const DROPS = /* glsl */ `
  #define S(a,b,t) smoothstep(a,b,t)
  vec3 N13(float p){ vec3 p3 = fract(vec3(p) * vec3(.1031,.11369,.13787)); p3 += dot(p3, p3.yzx + 19.19); return fract(vec3((p3.x+p3.y)*p3.z,(p3.x+p3.z)*p3.y,(p3.y+p3.z)*p3.x)); }
  float N(float t){ return fract(sin(t*12345.564)*7658.76); } float Saw(float b, float t){ return S(0.,b,t)*S(1.,b,t); }
  vec2 Layer(vec2 uv, float t){ vec2 UV = uv; uv.y += t*.75; vec2 a = vec2(6.,1.), g = a*2.; vec2 id = floor(uv*g); uv.y += N(id.x); id = floor(uv*g); vec3 n = N13(id.x*35.2+id.y*2376.1); vec2 st = fract(uv*g)-vec2(.5,0.); float x = n.x-.5; float y = UV.y*20.; float w = sin(y+sin(y)); x += w*(.5-abs(x))*(n.z-.5); x *= .7; float ti = fract(t+n.z); y = (Saw(.85,ti)-.5)*.9+.5; vec2 p = vec2(x,y); float d = length((st-p)*a.yx); float m = S(.4,0.,d); float r = sqrt(S(1.,y,st.y)); float cd = abs(st.x-x); float tr = S(.23*r,.15*r*r,cd); float tf = S(-.02,.02,st.y-y); tr *= tf*r*r; y = UV.y; float tr2 = S(.2*r,0.,cd); float dr = max(0.,(sin(y*(1.-y)*120.)-st.y))*tr2*tf*n.z; y = fract(y*10.)+(st.y-.5); float dd = length(st-vec2(x,y)); dr = S(.3,0.,dd); return vec2(m+dr*r*tf, tr); }
  float Stat(vec2 uv, float t, float k){ uv *= k; vec2 id = floor(uv); uv = fract(uv)-.5; vec3 n = N13(id.x*107.45+id.y*3543.654); vec2 p = (n.xy-.5)*.7; float d = length(uv-p); float f = Saw(.025, fract(t+n.z)); return S(.32*(.45+n.x*.7),0.,d)*step(.35,fract(n.z*10.))*f; }
  vec2 Drops(vec2 uv, float t, float s, float l1, float l2){ float st = (Stat(uv, t*.35, 17.) + Stat(uv+7.7, t*.25, 31.)*.8)*s; vec2 a = Layer(uv,t)*l1, b = Layer(uv*1.85+3.1,t)*l2; float c = S(.28,1.,st+a.x+b.x); return vec2(c, max(a.y*s,b.y*l1)); }`;

export interface GlassOpts { scale?: number; metric?: [number, number]; rain?: number; speed?: number }
export function glassMaterial(p: Pipeline, a: Assets, o: GlassOpts = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, depthWrite: false, uniforms: {
      ...{ tSharp: p.shared.tSharp, tBlur: p.shared.tBlur, uRes: p.shared.uRes, uFocus: p.shared.uFocus, uTime: p.shared.uTime }, tWet: { value: null }, tMist: { value: null }, tNoise: { value: a.tex.noise }, uMistK: { value: 1 }, uMistLine: { value: -1 }, uRain: { value: o.rain ?? 1 }, uSpeed: { value: o.speed ?? 1 }, uScale: { value: o.scale ?? 3.3 }, uMetric: { value: new THREE.Vector2(...(o.metric ?? [1, 1])) }, uLamp: { value: 0 }, uSheet: { value: 0 }, uTintC: { value: new THREE.Color(1, 1, 1) }, uDropT: { value: 0 }, uOpen: { value: 0 }, uInk: { value: 0 }, uGlow: { value: 0 } },
    vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */ `uniform sampler2D tSharp, tBlur, tWet, tMist, tNoise; uniform vec2 uRes, uMetric; uniform vec3 uTintC; uniform float uFocus, uTime, uRain, uSpeed, uScale, uLamp, uSheet, uMistK, uMistLine, uDropT, uOpen, uInk, uGlow; varying vec2 vU; ${DROPS}
      vec3 bg(vec2 u, float sharp, float lod){ u = clamp(u, vec2(.002), vec2(.998)); return mix(textureLod(tBlur, u, lod).rgb, textureLod(tSharp, u, lod + 1.2 * (1. - uFocus)).rgb, sharp); }
      void main(){
        vec2 uv = gl_FragCoord.xy / uRes, g = vU * uMetric; float wet = uRain;
      #ifdef WET
        wet *= texture2D(tWet, vU).r;
      #endif
        vec2 q = g * uScale; float t = uDropT * .22; float s = S(0., .55, wet) * 1.2, l1 = S(.25, .8, wet), l2 = S(.12, .6, wet); vec2 e = vec2(.0055, 0.); vec2 c = Drops(q, t, s, l1, l2); vec2 n = vec2(Drops(q + e.xy, t, s, l1, l2).x - c.x, Drops(q + e.yx, t, s, l1, l2).x - c.x);
        float film = uSheet; vec3 nz = texture2D(tNoise, g * vec2(1.4, .55) + vec2(0., uTime * .35)).rgb; n += (nz.yz - .5) * film * .55; float soft = mix(1., .30, uFocus); n *= soft;
        float drop = clamp(c.x, 0., 1.); float sharp = mix(uFocus, max(uFocus, .92), smoothstep(.05, .5, drop) * (1. - film)); vec3 col = bg(uv - n * .34, sharp, film * 2.); 
        col *= 1. - .34 * S(.05, .35, length(n)) * (1. - uFocus * .6); float gl = pow(max(0., dot(normalize(vec3(n * 5., 1.)), normalize(vec3(-.45, .75, .5)))), 18.) * S(.02, .10, length(n)); col += vec3(1., .72, .42) * gl * (.05 + uLamp * .55) * soft; col += vec3(.020, .016, .014) * (1. - drop) * .35;
      #ifdef MIST
        vec4 mk = texture2D(tMist, vU); float grain = texture2D(tNoise, g * 9.).r; float line = uMistLine < 0. ? 1. : smoothstep(-.10, .16, vU.y - uMistLine + (texture2D(tNoise, vec2(vU.x * 1.3, .3)).g - .5) * .35); float m = mk.r * uMistK * line; m *= .90 + .18 * grain; float edge = smoothstep(.15, .5, m) * smoothstep(.95, .55, m); vec2 jj = (texture2D(tNoise, g * 14.).xy - .5) * .05; vec3 heavy = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -.045 : .045, (i == 0 || i == 3) ? -.045 : .045); vec3 hc = bg(uv + jj + o, 0., 4.); heavy += hc / (1. + dot(hc, vec3(.33)) * 1.6); } heavy *= .25; float lum = dot(heavy, vec3(.3, .5, .2)); vec3 mist = heavy * .62 + vec3(.062, .063, .074) + vec3(1., .74, .48) * (uLamp * .035 + lum * .10); float ik = min(1., uInk * 1.4) * line * (1. - smoothstep(.1, .8, mk.r)); float cl = dot(col, vec3(.3, .5, .2)); col /= 1. + max(0., cl - .25) * 1.6 * min(1., uInk * 1.4) * line; col = mix(col, col * (.055 / (dot(col, vec3(.3, .5, .2)) + .11)), ik); float ml = dot(mist, vec3(.3, .5, .2)); mist *= mix(1., min(1., .19 / max(ml, .001) * .55 + .45 * min(1., .19 / max(ml, .001))), min(1., uInk * 1.4) * line); float gk = uGlow * line; mist = mix(mist, mist * vec3(.40, .38, .46), gk); vec3 amber = vec3(1.02, .345, .135) * (.62 + .10 * grain + min(1., lum * 2.6) * .75) + heavy * .35; float halo = 0.; if (uGlow > 0.) for (int i = 0; i < 12; i++) { float an = float(i) * 2.4, rr = .0035 + .0125 * float(i) / 12.; halo += 1. - smoothstep(.1, .8, texture2D(tMist, vU + vec2(cos(an), sin(an) * uMetric.x / max(uMetric.y, .01)) * rr).r); } halo /= 12.; col = mix(col, amber, uGlow * ik); col = mix(col, mist, clamp(m, 0., 1.) * .94);
        vec2 bd = vec2(Stat(g * 3.3 + .003, 0., 90.) - Stat(g * 3.3, 0., 90.)); col *= 1. - edge * .35 * (1. - gk); col += vec3(.30, .105, .036) * (halo * (1. - ik) * .85 + edge * .25) * gk; col += (vec3(.10, .08, .065) + heavy * .8) * edge * Stat(g * 3.3, .4, 90.) * .8;
      #endif
        gl_FragColor = vec4(col * uTintC, 1. - uOpen); }`,
  });
}

/** Wetness of the windscreen: rain fills it, the blades empty it. Everything the driver sees follows from this map. */
export class Wipers {
  rt = [0, 1].map(() => new THREE.WebGLRenderTarget(384, 256, { type: THREE.HalfFloatType, depthBuffer: false })); private i = 0; private q = new FullScreenQuad();
  mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, dt: { value: 0 }, rate: { value: 0.35 }, a: { value: new THREE.Vector4() }, reset: { value: 1 } }, vertexShader: `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: /* glsl */ `uniform sampler2D t; uniform float dt, rate, reset; uniform vec4 a; varying vec2 v;
      float sw(vec2 g, vec2 p, float l, float a0, float a1){ vec2 d = g - p; float r = length(d), th = atan(d.y, d.x), lo = min(a0, a1) - .035, hi = max(a0, a1) + .035; return smoothstep(lo - .02, lo, th) * smoothstep(hi + .02, hi, th) * smoothstep(.10, .11, r) * smoothstep(l + .004, l - .006, r); }
      void main(){ float w = reset > .5 ? 1. : texture2D(t, v).r; w = min(1., w + dt * rate * (.35 + w)); vec2 g = vec2((v.x - .5) * 1.5, v.y); if (a.x != a.y) { float k = max(sw(g, vec2(${P1[0]}, ${P1[1].toFixed(3)}), ${P1[2]}, a.x, a.y), sw(g, vec2(${P2[0]}, ${P2[1].toFixed(3)}), ${P2[2]}, a.x, a.y)); w *= 1. - k; } gl_FragColor = vec4(w); }` });
  blades: THREE.Mesh[] = []; angle = REST; private prev = REST; phase = -1; period = 4.6; private clock = 2.6; enabled = false; onSweep?: () => void;
  constructor(parent: THREE.Object3D, mat: THREE.Material) { for (let k = 0; k < 2; k++) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(17 * 4 * 3), 3)); const I: number[] = []; for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + ((j + 1) % 4); I.push(a, b, b + 4, a, b + 4, a + 4); } g.setIndex(I); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; parent.add(m); this.blades.push(m); } this.shape(); }
  sweep() { if (this.phase < 0) { this.phase = 0; this.onSweep?.(); } }
  private shape() { [P1, P2].forEach(([px, py, l], k) => { const pos = this.blades[k].geometry.attributes.position as THREE.BufferAttribute, c = Math.cos(this.angle), s = Math.sin(this.angle); for (let i = 0; i <= 16; i++) { const r = l * i / 16, w = i < 4 ? .008 : .006, h = .004 + .010 * Math.sin(Math.PI * Math.min(1, i / 13)); [[-w, h], [w, h], [w, h + .008], [-w, h + .008]].forEach(([o, up], j) => { const v = G(px + c * r - s * o, py + s * r + c * o, up); pos.setXYZ(i * 4 + j, v.x, v.y, v.z); }); } pos.needsUpdate = true; this.blades[k].geometry.computeVertexNormals(); }); }
  update(r: THREE.WebGLRenderer, dt: number, rate: number) {
    if (this.enabled && this.phase < 0 && (this.clock += dt) > this.period) { this.clock = 0; this.sweep(); }
    if (this.phase >= 0) { this.phase += dt / 1.55; const t = Math.min(1, this.phase); this.angle = REST + (UP - REST) * (0.5 - 0.5 * Math.cos(t * Math.PI * 2)); if (this.phase >= 1) { this.phase = -1; this.angle = REST; } this.shape(); }
    const u = this.mat.uniforms; u.t.value = this.rt[this.i].texture; u.dt.value = dt; u.rate.value = rate; u.a.value.set(this.prev, this.angle, 0, 0); this.i ^= 1; this.q.material = this.mat; r.setRenderTarget(this.rt[this.i]); this.q.render(r); r.setRenderTarget(null); u.reset.value = 0; this.prev = this.angle;
  }
  get texture() { return this.rt[this.i].texture; }
}
const P1 = [-0.52, -0.012, 0.62] as const, P2 = [0.06, -0.012, 0.56] as const, REST = 0.035, UP = 2.02;

export function windscreenGeometry() { const N = 48, M = 28, P: number[] = [], U: number[] = [], I: number[] = []; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const v = j / M * 1.01, u = i / N * 2 - 1, p = W(u, v); P.push(p.x, p.y, p.z); U.push(p.x / 1.5 + .5, v * .98); if (i < N && j < M) { const a = j * (N + 1) + i; I.push(a, a + 1, a + N + 2, a, a + N + 2, a + N + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; }

/** Breath on glass that can be drawn in. r = amount of mist. */
export class Mist {
  c: HTMLCanvasElement; x: CanvasRenderingContext2D; tex: THREE.CanvasTexture; private last: [number, number] | null = null; private drips: { x: number; y: number; v: number; l: number }[] = []; cleared = 0; dirty = true;
  constructor(public w: number, public h: number, flip = false) { this.c = canvas(w, h); this.x = this.c.getContext('2d')!; this.tex = canvasTexture(this.c, false); this.tex.flipY = !flip; this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter; this.fill(); }
  fill(k = 1) { const x = this.x; x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.fillStyle = `rgb(${250 * k | 0},0,0)`; x.fillRect(0, 0, this.w, this.h); this.cleared = 0; this.drips = []; this.dirty = true; }
  /** finger stroke */
  draw(u: number, v: number, r = 0.022) { const X = u * this.w, Y = v * this.h, R = r * this.w, x = this.x; x.globalCompositeOperation = 'source-over'; x.lineCap = 'round'; x.lineJoin = 'round'; const [a, b] = this.last ?? [X, Y]; for (const [k, al] of [[1.25, .35], [1, .8], [.8, 1]] as const) { x.strokeStyle = `rgba(6,0,0,${al})`; x.lineWidth = R * 2 * k; x.beginPath(); x.moveTo(a, b); x.lineTo(X + .01, Y); x.stroke(); } const d = Math.hypot(X - a, Y - b); this.cleared = Math.min(1, this.cleared + d * R * 1.5 / (this.w * this.h) + .0006); if (Math.random() < .05 + d / this.w) this.drips.push({ x: X + (Math.random() - .5) * R, y: Y + R * .8, v: 0, l: .06 + Math.random() * .2 }); this.last = [X, Y]; this.dirty = true; }
  lift() { this.last = null; }
  /** write with a fingertip: clear strokes with beaded edges */
  write(lines: string[], cx: number, cy: number, size: number, font = 'Caveat', gap = 1.02, alpha = 1, weight = 600, mirror = false) { const x = this.x, S = size * this.w; x.save(); if (mirror) { x.translate(cx * 2 * this.w, 0); x.scale(-1, 1); } x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${weight} ${S}px ${font}, cursive`; x.lineJoin = 'round'; x.globalAlpha = alpha; lines.forEach((l, i) => { const Y = cy * this.h + (i - (lines.length - 1) / 2) * S * gap; x.strokeStyle = 'rgba(70,0,0,.55)'; x.lineWidth = S * .115; x.strokeText(l, cx * this.w, Y); x.strokeStyle = 'rgb(8,0,0)'; x.lineWidth = S * .062; x.strokeText(l, cx * this.w, Y); x.fillStyle = 'rgb(8,0,0)'; x.fillText(l, cx * this.w, Y); }); x.restore(); this.dirty = true; }
  private job: { l: string[]; a: [number, number, number, number, number, boolean]; t: number; w: number[] } | null = null;
  /** the same handwriting, but written while you watch */
  writeOn(l: string[], cx: number, cy: number, size: number, gap = .95, weight = 600, mirror = false) { const S = size * this.w; this.x.font = `${weight} ${S}px Caveat, cursive`; this.job = { l, a: [cx, cy, size, gap, weight, mirror], t: 0, w: l.map((q) => this.x.measureText(q).width) }; }
  private step(dt: number) { const j = this.job; if (!j) return; const [cx, cy, size, gap, weight, mirror] = j.a, S = size * this.w, x = this.x, before = j.t; j.t += dt * S * 3.4; let acc = 0; j.l.forEach((q, i) => { const w = j.w[i] + S * .3, from = clamp(before - acc, 0, w), to = clamp(j.t - acc, 0, w); acc += w + S * .7; if (to <= from) return; const X = cx * this.w, Y = cy * this.h + (i - (j.l.length - 1) / 2) * S * gap, a = X + (mirror ? 1 : -1) * (w / 2 - from), b = X + (mirror ? 1 : -1) * (w / 2 - to); x.save(); x.beginPath(); x.rect(Math.min(a, b), Y - S, Math.abs(b - a) + 1, S * 2); x.clip(); this.write([q], cx, Y / this.h, size, 'Caveat', gap, 1, weight, mirror); x.restore(); }); if (j.t > acc) this.job = null; }
  /** a warm breath on cold glass */
  breathe(cx: number, cy: number, rx: number, ry: number, k: number) { const x = this.x, b = x.createLinearGradient(0, 0, 0, this.h); b.addColorStop(.2, 'rgb(0,0,0)'); b.addColorStop(1, `rgb(${Math.round(110 * (1 - k * .5))},0,0)`); x.globalCompositeOperation = 'source-over'; x.fillStyle = b; x.fillRect(0, 0, this.w, this.h); x.save(); x.translate(cx * this.w, cy * this.h); x.scale(rx * this.w, ry * this.h); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgb(${Math.round(255 * k)},0,0)`); g.addColorStop(.55, `rgb(${Math.round(190 * k)},0,0)`); g.addColorStop(1, 'rgb(0,0,0)'); x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); this.dirty = true; }
  addDrips(n: number, y0: number, y1: number) { for (let i = 0; i < n; i++) this.drips.push({ x: (.1 + Math.random() * .8) * this.w, y: (y0 + Math.random() * (y1 - y0)) * this.h, v: 0, l: .05 + Math.random() * .25 }); }
  /** mist creeps back */
  refog(k: number) { const x = this.x; x.globalCompositeOperation = 'lighter'; x.fillStyle = `rgb(${Math.max(1, Math.round(k * 255))},0,0)`; x.fillRect(0, 0, this.w, this.h); x.globalCompositeOperation = 'source-over'; this.dirty = true; }
  update(dt: number) { const x = this.x; this.step(dt); if (this.drips.length) { x.fillStyle = 'rgba(16,0,0,.75)'; this.drips = this.drips.filter((d) => { d.v = Math.min(.12, d.v + dt * .05 * Math.random()); const s = d.v * dt * this.h; d.y += s; d.l -= s / this.h; x.beginPath(); x.ellipse(d.x + Math.sin(d.y * .05) * 1.2, d.y, this.w * .0022, this.w * .0036 + s, 0, 0, 7); x.fill(); return d.l > 0 && d.y < this.h; }); this.dirty = true; } if (this.dirty) { this.tex.needsUpdate = true; this.dirty = false; } }
}
