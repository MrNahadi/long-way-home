import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { clamp, lerp } from './util';

const VS = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const pass = (fs: string, uniforms: Record<string, THREE.IUniform>, extra: Partial<THREE.ShaderMaterialParameters> = {}) =>
  new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: `varying vec2 vUv;\n${fs}`, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });

export interface Frame {
  main: THREE.Scene;
  /** What lies beyond the glass. Rendered first, defocused, then refracted by rain. */
  ext: THREE.Scene | null;
  /** Mirrored for the wet-ground reflection. */
  extRoot: THREE.Object3D | null;
  ground: THREE.Object3D[];
  bokeh: THREE.Scene | null;
  held: THREE.Scene | null;
  camera: THREE.PerspectiveCamera;
}
export const TIERS = {
  low: { dpr: 1.15, ext: 0.7, refl: 0.3, msaa: 2, shadow: 512 },
  mid: { dpr: 1.5, ext: 0.75, refl: 0.4, msaa: 4, shadow: 1024 },
  high: { dpr: 2, ext: 0.9, refl: 0.5, msaa: 4, shadow: 2048 },
};
export type Tier = keyof typeof TIERS;

export class Pipeline {
  renderer: THREE.WebGLRenderer;
  tier = TIERS.mid;
  scale = 1; // adaptive resolution multiplier
  crisp = false; crispK = 1.6; // while she is reading: more pixels for the words, the same few for the blurred world outside
  w = 1; h = 1; pw = 1; ph = 1;
  // look controls, driven by the director
  look = { focus: 0, coc: 0.05, hold: 0, exposure: 1, warmth: 0, fade: 1, flare: 0, vignette: 1, bloom: 1, dawn: 0 };
  extRT!: THREE.WebGLRenderTarget; reflRT!: THREE.WebGLRenderTarget; blurRT!: THREE.WebGLRenderTarget; mainRT!: THREE.WebGLRenderTarget; holdRT!: THREE.WebGLRenderTarget;
  private q1!: THREE.WebGLRenderTarget; private q2!: THREE.WebGLRenderTarget; private h1!: THREE.WebGLRenderTarget; private h2!: THREE.WebGLRenderTarget; private mips: THREE.WebGLRenderTarget[] = [];
  /** shared by every glass / ground material */
  shared = { tSharp: { value: null as THREE.Texture | null }, tBlur: { value: null as THREE.Texture | null }, tRefl: { value: null as THREE.Texture | null }, tDepth: { value: null as THREE.Texture | null }, uRes: { value: new THREE.Vector2(1, 1) }, uExtRes: { value: new THREE.Vector2(1, 1) }, uFocus: { value: 0 }, uCoc: { value: 10 }, uTime: { value: 0 } };
  private fsq = new FullScreenQuad();
  private extCam = new THREE.PerspectiveCamera();
  private copy = pass(`uniform sampler2D t; uniform float k; void main(){ gl_FragColor = vec4(min(texture2D(t, vUv).rgb, vec3(60.)) * k, 1.); }`, { t: { value: null }, k: { value: 1 } });
  private gauss = pass(`uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, vUv).rgb * .1964; c += (texture2D(t, vUv + d*1.411).rgb + texture2D(t, vUv - d*1.411).rgb) * .2969; c += (texture2D(t, vUv + d*3.294).rgb + texture2D(t, vUv - d*3.294).rgb) * .0945; c += (texture2D(t, vUv + d*5.176).rgb + texture2D(t, vUv - d*5.176).rgb) * .0104; gl_FragColor = vec4(c, 1.); }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
  private down = pass(`uniform sampler2D t; uniform vec2 p; uniform float first; vec3 s(float x, float y){ vec3 c = min(texture2D(t, vUv + vec2(x, y) * p).rgb, vec3(40.)); return first > .5 ? c / (1. + max(c.r, max(c.g, c.b)) * .12) : c; }
    void main(){ vec3 a = s(-1.,-1.) + s(1.,-1.) + s(-1.,1.) + s(1.,1.); vec3 b = s(-2.,-2.) + s(2.,-2.) + s(-2.,2.) + s(2.,2.); vec3 c = s(0.,-2.) + s(0.,2.) + s(-2.,0.) + s(2.,0.); vec3 o = a * .125 + b * .03125 + c * .0625 + s(0.,0.) * .125;
    if (first > .5) { float l = max(o.r, max(o.g, o.b)); o *= smoothstep(.55, 1.9, l); } gl_FragColor = vec4(o, 1.); }`, { t: { value: null }, p: { value: new THREE.Vector2() }, first: { value: 0 } });
  private up = pass(`uniform sampler2D t; uniform vec2 p; uniform float k; void main(){ vec3 c = texture2D(t, vUv).rgb * 4.; c += (texture2D(t, vUv + vec2(p.x,0.)).rgb + texture2D(t, vUv - vec2(p.x,0.)).rgb + texture2D(t, vUv + vec2(0.,p.y)).rgb + texture2D(t, vUv - vec2(0.,p.y)).rgb) * 2.; c += texture2D(t, vUv + p).rgb + texture2D(t, vUv - p).rgb + texture2D(t, vUv + vec2(p.x,-p.y)).rgb + texture2D(t, vUv + vec2(-p.x,p.y)).rgb; gl_FragColor = vec4(c / 16. * k, 1.); }`, { t: { value: null }, p: { value: new THREE.Vector2() }, k: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
  private back = pass(`uniform sampler2D a, b; uniform float m; void main(){ gl_FragColor = vec4(mix(texture2D(b, vUv).rgb, texture2D(a, vUv).rgb, m), 1.); }`, { a: { value: null }, b: { value: null }, m: { value: 1 } });
  private final = pass(/* glsl */ `
    uniform sampler2D t, tBloom; uniform float uBloom, uExp, uWarm, uFade, uVig, uTime, uFlare, uDawn; uniform vec2 uRes;
    float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    vec3 agx(vec3 c){ // AgX base (Troy Sobotka), polynomial fit by Benjamin Wrensch, with a punchier look
      c = mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104) * c;
      c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0., 1.); vec3 x2 = c*c, x4 = x2*x2;
      c = 15.5*x4*x2 - 40.14*x4*c + 31.96*x4 - 6.868*x2*c + .4298*x2 + .1191*c - .00232;
      float l = dot(c, vec3(.2126,.7152,.0722)); c = pow(max(c, 0.), vec3(1.22)); c = l + (c - l) * 1.30; c *= 1.06;
      c = mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116) * c; return clamp(c, 0., 1.); }
    void main(){ vec2 d = vUv - .5; float r = dot(d, d); vec2 ca = d * r * .0045; vec3 c = vec3(texture2D(t, vUv + ca).r, texture2D(t, vUv).g, texture2D(t, vUv - ca).b);
      vec2 px = 1. / uRes; vec3 nb = (min(texture2D(t, vUv + vec2(px.x, 0.)).rgb, vec3(8.)) + min(texture2D(t, vUv - vec2(px.x, 0.)).rgb, vec3(8.)) + min(texture2D(t, vUv + vec2(0., px.y)).rgb, vec3(8.)) + min(texture2D(t, vUv - vec2(0., px.y)).rgb, vec3(8.))) * .25; c = max(c + clamp((c - nb) * .38, -c * .3, c * .3), 0.);
      vec3 b = texture2D(tBloom, vUv).rgb; c += b * uBloom; c += uFlare * vec3(1., .72, .42) * (1.2 + 1.2 * exp(-r * 9.));
      float asp = uRes.x / uRes.y; float v = smoothstep(1.15, .18, length(d * vec2(mix(1., asp, .35), 1.) * 1.25)); c *= mix(1., v, .55 * uVig); c *= uExp;
      c *= mix(vec3(1.), vec3(1.16, .99, .80), uWarm); c = agx(c);
      float l = dot(c, vec3(.2126,.7152,.0722)); c += (vec3(.012, .009, .026) * (1. - uDawn)) * smoothstep(.35, 0., l); c = mix(c, c * vec3(1.03, 1.0, .965), smoothstep(.2, .9, l));
      c += (h(gl_FragCoord.xy + fract(uTime * 7.13) * 511.) - .5) * .032 * (1. - l * .7); c *= 1. - uFade; gl_FragColor = vec4(c, 1.); }`,
    { t: { value: null }, tBloom: { value: null }, uBloom: { value: 1 }, uExp: { value: 1 }, uWarm: { value: 0 }, uFade: { value: 1 }, uVig: { value: 1 }, uTime: { value: 0 }, uFlare: { value: 0 }, uDawn: { value: 0 }, uRes: { value: new THREE.Vector2() } });

  constructor(host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
    const r = this.renderer; r.autoClear = false; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = false; r.setClearColor(0x000000, 1);
    host.appendChild(r.domElement);
    const mk = (o: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.extRT = mk({ depthBuffer: true, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.extRT.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.reflRT = mk({ depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.blurRT = mk({ generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.mainRT = mk({ depthBuffer: true, samples: 4 }); this.holdRT = mk(); this.q1 = mk(); this.q2 = mk(); this.h1 = mk(); this.h2 = mk(); this.mips = Array.from({ length: 6 }, () => mk());
    Object.assign(this.shared.tSharp, { value: this.extRT.texture }); this.shared.tBlur.value = this.blurRT.texture; this.shared.tRefl.value = this.reflRT.texture; this.shared.tDepth.value = this.extRT.depthTexture;
  }
  setTier(t: Tier) { this.tier = TIERS[t]; if (this.mainRT.samples !== this.tier.msaa) { this.mainRT.samples = this.tier.msaa; this.mainRT.dispose(); } }
  resize(w: number, h: number) {
    this.w = w; this.h = h; const base = Math.min(window.devicePixelRatio || 1, this.tier.dpr) * this.scale, dpr = this.crisp ? Math.max(base, Math.min(2.5, Math.min(window.devicePixelRatio || 1, this.tier.dpr) * this.crispK)) : base, o = base / dpr; this.pw = Math.max(2, Math.round(w * dpr)); this.ph = Math.max(2, Math.round(h * dpr));
    this.renderer.setPixelRatio(1); this.renderer.setSize(this.pw, this.ph, false); const s = (t: THREE.WebGLRenderTarget, k: number) => t.setSize(Math.max(2, Math.round(this.pw * k)), Math.max(2, Math.round(this.ph * k)));
    const e = this.tier.ext * o; s(this.extRT, e); s(this.reflRT, this.tier.refl * o); s(this.blurRT, .5 * o); s(this.q1, .25 * o); s(this.q2, .25 * o); s(this.mainRT, 1); s(this.holdRT, .5 * o); s(this.h1, .25 * o); s(this.h2, .25 * o); this.mips.forEach((m, i) => s(m, .5 ** (i + 1) * o));
    this.shared.uRes.value.set(this.pw, this.ph); this.shared.uExtRes.value.set(this.extRT.width, this.extRT.height);
  }
  private quad(m: THREE.ShaderMaterial, t: THREE.WebGLRenderTarget | null) { this.fsq.material = m; this.renderer.setRenderTarget(t); this.fsq.render(this.renderer); }
  private blur(src: THREE.Texture, a: THREE.WebGLRenderTarget, b: THREE.WebGLRenderTarget, radii: number[]) {
    this.copy.uniforms.t.value = src; this.copy.uniforms.k.value = 1; this.quad(this.copy, a); const g = this.gauss.uniforms, asp = a.height / a.width;
    for (const r of radii) { const px = r / a.height; g.t.value = a.texture; g.d.value.set(px * asp, 0); this.quad(this.gauss, b); g.t.value = b.texture; g.d.value.set(0, px); this.quad(this.gauss, a); }
  }
  render(f: Frame, time: number) {
    const r = this.renderer, L = this.look, S = this.shared; r.info.reset(); S.uTime.value = time; S.uFocus.value = L.focus; S.uCoc.value = L.coc * this.blurRT.height * (1 - L.focus);
    if (f.ext) {
      const c = this.extCam; c.copy(f.camera, false); c.near = .25; c.far = 600; c.updateProjectionMatrix(); c.updateMatrixWorld(); c.layers.set(0); c.layers.enable(2); // layer 1: full detail, layer 2: reflection stand-ins
      if (f.extRoot && f.ground.length) { // wet ground: render the world upside-down, sample it in screen space
        f.ground.forEach((g) => (g.visible = false)); f.extRoot.scale.y = -1; f.extRoot.updateMatrixWorld(true); r.setRenderTarget(this.reflRT); r.clear(); r.render(f.ext, c); f.extRoot.scale.y = 1; f.extRoot.updateMatrixWorld(true); f.ground.forEach((g) => (g.visible = true));
      }
      c.layers.disable(2); c.layers.enable(1); r.setRenderTarget(this.extRT); r.clear(); r.render(f.ext, c);
      this.blur(this.extRT.texture, this.q1, this.q2, [1, 1.9, lerp(3.2, 1, L.focus)]); this.copy.uniforms.t.value = this.q1.texture; this.copy.uniforms.k.value = 1; this.quad(this.copy, this.blurRT);
      if (f.bokeh) { r.setRenderTarget(this.blurRT); r.render(f.bokeh, c); }
    }
    r.setRenderTarget(this.mainRT); r.clear(); r.render(f.main, f.camera);
    if (f.held && L.hold > .002) {
      this.blur(this.mainRT.texture, this.h1, this.h2, [1, 1.1 + .4 * L.hold, 1.2 + .9 * L.hold, 1.2 + 1.5 * L.hold]); const m = this.back.uniforms; this.copy.uniforms.t.value = this.mainRT.texture; this.quad(this.copy, this.holdRT); m.a.value = this.h1.texture; m.b.value = this.holdRT.texture; m.m.value = clamp(L.hold * 1.6, 0, 1); this.quad(this.back, this.mainRT);
      r.clearDepth(); r.render(f.held, f.camera);
    }
    // bloom
    let src = this.mainRT.texture, sw = this.pw, sh = this.ph; const D = this.down.uniforms;
    this.mips.forEach((m, i) => { D.t.value = src; D.p.value.set(1 / sw, 1 / sh); D.first.value = i ? 0 : 1; this.quad(this.down, m); src = m.texture; sw = m.width; sh = m.height; });
    const U = this.up.uniforms; for (let i = this.mips.length - 1; i > 0; i--) { U.t.value = this.mips[i].texture; U.p.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); U.k.value = .92; this.quad(this.up, this.mips[i - 1]); }
    const F = this.final.uniforms; F.t.value = this.mainRT.texture; F.tBloom.value = this.mips[0].texture; F.uBloom.value = .085 * L.bloom; F.uExp.value = L.exposure; F.uWarm.value = L.warmth; F.uFade.value = L.fade; F.uVig.value = L.vignette; F.uTime.value = time; F.uFlare.value = L.flare; F.uDawn.value = L.dawn; F.uRes.value.set(this.pw, this.ph); this.quad(this.final, null);
  }
}
