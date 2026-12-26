import * as THREE from 'three';
import type { Pipeline } from '../core/pipeline';

/** Lens-accurate out-of-focus light discs. Drawn after the blur, so they stay crisp like real bokeh, and hide behind geometry via the depth buffer. */
export class Bokeh {
  scene = new THREE.Scene(); points: THREE.Points; pos: Float32Array; col: Float32Array; n = 0; base: { p: THREE.Vector3; mode: number }[] = [];
  constructor(p: Pipeline, max = 420) {
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('c', new THREE.BufferAttribute(this.col, 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { ...{ tDepth: p.shared.tDepth, uCoc: p.shared.uCoc, uFocus: p.shared.uFocus, uTime: p.shared.uTime } },
      vertexShader: /* glsl */ `uniform sampler2D tDepth; uniform float uCoc, uFocus, uTime; attribute vec4 c; varying vec3 vC; varying vec2 vS;
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; vec2 s = gl_Position.xy / gl_Position.w; vS = s; float d = -mv.z; float vis = 0.; vec2 u = s * .5 + .5;
          for (int i = 0; i < 5; i++) { vec2 o = i == 0 ? vec2(0.) : vec2(i < 3 ? (i == 1 ? 1. : -1.) : 0., i > 2 ? (i == 3 ? 1. : -1.) : 0.) * .006; float z = textureLod(tDepth, u + o, 0.).r * 2. - 1.; float ze = projectionMatrix[3][2] / (z + projectionMatrix[2][2]); vis += step(d - 1.4, ze); }
          vis *= .2; float px = max(uCoc * clamp(1.15 - 2.4 / d, .15, 1.15) * (.8 + .2 * c.a), 1.5); gl_PointSize = px; float fog = exp(-d * .0045); vC = c.rgb * vis * fog * min(1., 900. / (px * px + 60.)) * smoothstep(.98, .55, uFocus); if (d < .5 || vis < .01) gl_Position = vec4(9., 9., 9., 1.); }`,
      fragmentShader: /* glsl */ `varying vec3 vC; varying vec2 vS; void main(){ vec2 p = gl_PointCoord * 2. - 1.; p.y = -p.y; float r = length(p); float e = fwidth(r) * 1.3; float a = smoothstep(1., 1. - e - .02, r); a *= smoothstep(1.16, 1.12 - e, length(p + vS * .42)); a *= .72 + .28 * smoothstep(.55, .97, r); gl_FragColor = vec4(vC * a, 1.); }`,
    })); this.scene.add(this.points);
  }
  /** mode 0 = scrolls with the street, 1 = fixed, 2 = driven externally */
  add(p: THREE.Vector3, c: THREE.ColorRepresentation, i: number, mode = 0, size = 1) { const k = this.n++, q = new THREE.Color(c); this.col.set([q.r * i, q.g * i, q.b * i, size], k * 4); this.pos.set([p.x, p.y, p.z], k * 3); this.base.push({ p: p.clone(), mode }); this.points.geometry.setDrawRange(0, this.n); return k; }
  set(k: number, x: number, y: number, z: number) { this.pos[k * 3] = x; this.pos[k * 3 + 1] = y; this.pos[k * 3 + 2] = z; }
  update(scroll: number) { this.base.forEach((b, k) => { if (b.mode === 0) this.pos[k * 3 + 2] = b.p.z + scroll; }); this.points.geometry.attributes.position.needsUpdate = true; }
}
/** Soft additive glow cards (lamp halos in rain, candle auras, glints). */
export function glow(positions: THREE.Vector3[], color: THREE.ColorRepresentation, size: number, k: number, fall = 3) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('o', new THREE.InstancedBufferAttribute(new Float32Array(positions.flatMap((p) => [p.x, p.y, p.z])), 3)); g.instanceCount = positions.length; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new THREE.Color(color) }, uS: { value: size }, uK: { value: k } }, vertexShader: `attribute vec3 o; uniform float uS; varying vec2 v; void main(){ v = position.xy; vec4 mv = modelViewMatrix * vec4(o, 1.); mv.xy += position.xy * uS; mv.z += uS * .2; gl_Position = projectionMatrix * mv; }`, fragmentShader: `uniform vec3 uC; uniform float uK; varying vec2 v; void main(){ float r = length(v); float a = pow(max(0., 1. - r), ${fall.toFixed(1)}); gl_FragColor = vec4(uC * uK * a, 1.); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; return o;
}
/** Falling rain streaks, lit from the nearest lamp. */
export function rain(n: number) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const s = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) s[i] = Math.random(); g.setAttribute('s', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uSpeed: { value: 0 }, uK: { value: 1 }, uScroll: { value: 0 }, uRoof: { value: 0 } },
    vertexShader: `attribute vec4 s; uniform float uTime, uSpeed, uScroll, uRoof; varying float vA; varying float vE; void main(){ vec3 p = vec3((s.x - .5) * 34., 0., -34. + fract(s.y + uScroll / 44.) * 44.); float v = 8. + s.w * 3.; p.y = 11. - fract(s.z + uTime * v / 11.) * 11.; vec3 dir = normalize(vec3(.05, -1., uSpeed / v)); vec3 a = p, b = p - dir * (.32 + .3 * s.w); vec4 A = modelViewMatrix * vec4(a, 1.), B = modelViewMatrix * vec4(b, 1.); vec4 m = mix(A, B, position.y); vec2 t = normalize((B.xy / -B.z) - (A.xy / -A.z) + 1e-5); m.xy += vec2(-t.y, t.x) * position.x * .0022 * max(1., -m.z * .22); vE = position.y; float L = exp(-pow(abs(fract((p.z - uScroll) / 14.) - .5) * 14., 2.) * .05); vA = (.25 + L) * smoothstep(1.2, 4., -A.z) * smoothstep(40., 12., -A.z); if (uRoof > .5 && abs(p.z) < 7.) vA = 0.; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `uniform float uK; varying float vA, vE; void main(){ gl_FragColor = vec4(vec3(1., .78, .56) * vA * uK * .085 * sin(vE * 3.14159), 1.); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 6; return { mesh: o, u: m.uniforms };
}
