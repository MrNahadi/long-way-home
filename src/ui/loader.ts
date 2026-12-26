import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { canvas } from '../core/util';

/** While the world loads: a fogged window at night, rain running down it, and her name being written on the glass by a fingertip. */
export class Loader {
  private U = { k: { value: 0 }, t: { value: 0 }, f: { value: 0 }, r: { value: new THREE.Vector2(1, 1) }, w: { value: null as THREE.Texture | null }, on: { value: 0 } }; private quad: FullScreenQuad; private shown = 0; private out = 0; private has = false;
  constructor() {
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: this.U, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: /* glsl */ `
      uniform float k, t, f, on; uniform vec2 r; uniform sampler2D w; varying vec2 v;
      float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); } float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      // the street outside, far out of focus. s: how soft
      vec3 street(vec2 p, float s){ vec3 c = mix(vec3(.030, .020, .018), vec3(.008, .012, .026), smoothstep(-.5, .45, p.y)); c += vec3(.16, .065, .022) * exp(-pow((p.y + .02) * 3.0, 2.)) * 1.5;
        for (int i = 0; i < 15; i++) { float n = float(i), a = h1(n + 1.), b = h1(n + 21.), z = h1(n + 41.); vec2 q = vec2((a - .5) * 1.7 + sin(t * .06 + n) * .03, -.03 + (b - .5) * .62); float R = mix(.030, .092, z), d = length(p - q); vec3 col = a < .16 ? vec3(1., .16, .10) : a > .86 ? vec3(.36, .52, 1.) : mix(vec3(1., .50, .17), vec3(1., .78, .46), b); float disc = smoothstep(R + s, R - s, d) * (.80 + .35 * smoothstep(R * .55, R, d)); c += col * disc * (.18 + .46 * h1(n + 61.)) * (.88 + .12 * sin(t * .5 + n * 2.)); }
        return c; }
      // xy: how a drop bends the view, z: glass wiped clear
      vec3 beads(vec2 p, float n, float amt){ vec2 g = p * n, id = floor(g), q = fract(g) - .5; float a = h2(id), b = h2(id + 7.7), life = fract(t * .035 + a * 9.); vec2 c = (vec2(h2(id + 3.1), h2(id + 5.3)) - .5) * .55; float R = mix(.07, .27, b * b) * step(1. - amt, a) * smoothstep(0., .08, life) * smoothstep(1., .75, life); vec2 e = q - c; e.y *= .86; float m = smoothstep(R, R * .55, length(e)); return vec3(e / max(R, .02) * m, m); }
      vec3 runs(vec2 p, float n){ vec2 a = vec2(n, n * .22); float ci = floor(p.x * a.x), ph = h1(ci + n); vec2 g = vec2(p.x * a.x, p.y * a.y + t * (.05 + .05 * ph) + ph * 7.); vec2 id = vec2(ci, floor(g.y)); float keep = step(.52, h2(id + n)), s = h2(id + 2.); vec2 q = vec2(fract(g.x) - .5, fract(g.y)); float fall = fract(t * (.055 + .04 * s) + s * 5.), y = .92 - .84 * (fall < .75 ? smoothstep(0., .75, fall) * .9 + .1 * sin(fall * 21.) * .2 : .9 + (fall - .75) * .4);
        float x = (s - .5) * .5 + sin(p.y * 17. + s * 30.) * .045; vec2 e = vec2(q.x - x, (q.y - y) * a.x / a.y); float R = .13, m = smoothstep(R, R * .5, length(e * vec2(1., .72))); float tr = smoothstep(.055, .02, abs(q.x - x)) * smoothstep(y, y + .02, q.y) * smoothstep(y + .62, y, q.y); return vec3((e / R * m + vec2((q.x - x) * 6., 0.) * tr * .5), max(m, tr * .85)) * keep; }
      void main(){ vec2 p = (v - .5) * r / min(r.x, r.y), d = vec2(0.); float clear = 0.; vec3 a = beads(p, 26., .42), b = beads(p + 3.7, 13., .26), c = runs(p + 1.3, 7.), e = runs(p * 1.35 + 5.1, 7.);
        // her name, revealed along the stroke; the water it pushes aside gathers at its edges
        float wide = min(r.x / min(r.x, r.y) * .80, .92); vec2 q = vec2(p.x / wide + .5, (p.y - .035) / (wide * .5) + .5); float ink = 0., lip = 0.; if (on > 0. && q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { vec4 m = texture2D(w, q); float pen = mix(.06, .98, k); float rev = smoothstep(pen + .012, pen - .02, q.x + (q.y - .5) * -.06); ink = m.r * rev * on; lip = m.g * rev * on; }
        d = a.xy * .05 + b.xy * .07 + c.xy * .08 + e.xy * .07; clear = max(max(a.z, b.z), max(c.z, e.z)); float open = max(clear, ink * .94); vec3 sharp = street(p - d * 1.6, .007), soft = street(p, .070) * .50 + vec3(.020, .021, .031) * (.8 + .5 * smoothstep(-.5, .5, p.y)); vec3 col = mix(soft, sharp * 1.25 + vec3(.004), open); col += ink * (street(p, .03) * .9 + vec3(.62, .30, .11) * (.55 + .45 * smoothstep(.75, .25, q.y))); col += vec3(1., .72, .46) * lip * (1. - ink) * .075; col += vec3(.9, .85, .8) * pow(max(0., dot(normalize(vec3(-d * 34., 1.)), normalize(vec3(-.45, .75, .55)))), 26.) * clear * .22;
        col *= 1. - .55 * smoothstep(.35, 1.05, length((v - .5) * vec2(1.2, 1.1)) * 1.35); col = col * f; col = pow(max(col, 0.), vec3(.4545)); col += (h2(gl_FragCoord.xy + fract(t) * 91.) - .5) / 90.; gl_FragColor = vec4(col, 1.); }` }));
    void document.fonts.load('600 60px Caveat', 'Abbie').then(() => this.write()).catch(() => undefined);
  }
  private write() {
    const W = 1280, H = 640, c = canvas(W, H), x = c.getContext('2d')!; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = x.lineCap = 'round'; x.font = '600 400px Caveat, cursive'; const T = () => { x.fillText('Abbie', W / 2, H / 2 + 10); x.strokeText('Abbie', W / 2, H / 2 + 10); };
    x.globalCompositeOperation = 'lighter'; x.filter = 'blur(7px)'; x.fillStyle = x.strokeStyle = '#0f0'; x.lineWidth = 34; T(); x.filter = 'blur(2px)'; x.fillStyle = x.strokeStyle = '#f00'; x.lineWidth = 15; T(); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; this.U.w.value = t; this.has = true;
  }
  /** Returns true once it has finished writing and faded out. */
  draw(renderer: THREE.WebGLRenderer, w: number, h: number, dt: number, progress: number, ready: boolean) {
    const U = this.U; this.shown += (progress - this.shown) * Math.min(1, dt * (ready ? 7 : 4)); U.t.value += dt; U.k.value = this.shown; U.r.value.set(w, h); U.on.value = Math.min(1, U.on.value + (this.has ? dt * 2.5 : 0)); if (ready && this.shown > .985) this.out += dt / .55; U.f.value = Math.min(1, U.t.value / .7) * Math.max(0, 1 - this.out);
    renderer.setRenderTarget(null); this.quad.render(renderer); return this.out >= 1;
  }
  dispose() { this.U.w.value?.dispose(); (this.quad.material as THREE.ShaderMaterial).dispose(); this.quad.dispose(); }
}
