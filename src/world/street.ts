import * as THREE from 'three';
import type { Assets } from '../core/assets';
import type { Pipeline } from '../core/pipeline';
import { bakedMaterial, bakeGroup, FOG, share, thin } from './materials';
import { groundMaterial } from './ground';
import { Bokeh, glow, rain } from './particles';

export interface Ext { scene: THREE.Scene; root: THREE.Object3D; ground: THREE.Object3D[]; bokeh: Bokeh }
const sky = (top: string, hor: string) => { const m = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(hor) } }, vertexShader: `varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `uniform vec3 a, b; varying vec3 v; void main(){ float h = abs(normalize(v).y); gl_FragColor = vec4(mix(b, a, smoothstep(0., .5, h)), 1.); }` })); m.frustumCulled = false; return m; };
export const nightSky = () => sky('#05060b', '#1c1712');

/** Leaves are lit analytically by the street lamps they hang between. */
function litLeaves(src: THREE.Mesh, lamps: THREE.Vector3[], base: string) { const g = src.geometry.clone(), P = g.attributes.position, n = P.count, t = new Float32Array(n * 4), c = new THREE.Color(base), v = new THREE.Vector3(); for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i); let e = .035; for (const l of lamps) e += 3.4 / (1.5 + v.distanceToSquared(l)); const r = .7 + .6 * (Math.sin((i >> 2) * 12.9898) * 43758.5453 % 1 + 1) % 1; t.set([c.r * e * r * 1.35, c.g * e * r, c.b * e * r * .6, 1], i * 4); } g.setAttribute('tint', new THREE.BufferAttribute(t, 4)); if (!g.attributes.uv1) g.setAttribute('uv1', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return new THREE.Mesh(g, bakedMaterial(null, null, 1, { side: THREE.DoubleSide })); }
const part = (a: Assets, n: string) => { const o = a.model.props.getObjectByName(n)!; return o; };
export const tree = (a: Assets, seed: 3 | 5, lamps: THREE.Vector3[]) => { const g = new THREE.Group(); const wrap = new THREE.Group(); wrap.add(part(a, `tree${seed}`).clone()); bakeGroup(wrap, a, null).children.slice().forEach((c) => g.add(c)); const l = part(a, `leaves${seed}`) as THREE.Mesh; g.add(litLeaves(l, lamps, '#a8963a')); return g; };

export class Street implements Ext {
  scene = new THREE.Scene(); root = new THREE.Group(); ground: THREE.Object3D[] = []; bokeh: Bokeh; private roll = new THREE.Group(); gm; rain = rain(1500); scroll = 0; lampZ = 0; traffic = false; private cars: { o: THREE.Object3D; z: number; v: number; x: number; k: number[] }[] = []; private far: { x: number; k: number }[] = [];
  constructor(a: Assets, p: Pipeline) {
    this.scene.add(nightSky(), this.root); this.root.add(this.roll); this.bokeh = new Bokeh(p); const bk = this.bokeh;
    const near = [0, 1, 2, 3].map((i) => bakeGroup(a.model[`street${i}`], a, a.light[`street${i}`], 4, 2.6)), far = near.map((g) => { const o = new THREE.Group(); g.children.forEach((c) => { const m = c as THREE.Mesh; o.add(new THREE.Mesh(thin(m.geometry, .34), m.material)); }); return o; }), vfar = near.map((g) => { const o = new THREE.Group(); g.children.forEach((c) => { const m = c as THREE.Mesh; o.add(new THREE.Mesh(thin(m.geometry, .7), m.material)); }); return o; });
    // buildings were modelled over y = 0..14 with the facade at x = 0
    for (let k = -3; k < 10; k++) for (const side of [0, 1]) { const i = (((k + side * 2) % 4) + 4) % 4, g = (Math.abs(k) < 3 && !side ? near : k > 4 ? vfar : far)[i].clone(); if (k > 5) g.traverse((o) => o.layers.set(1)); if (!side) g.position.set(-7, 0, -k * 14); else { g.rotation.y = Math.PI; g.position.set(13.5, 0, -k * 14 - 14); } this.roll.add(g); if (Math.abs(k) < 3 && !side) { g.traverse((o) => o.layers.set(1)); const r = far[i].clone(); r.position.copy(g.position); r.traverse((o) => o.layers.set(2)); this.roll.add(r); } }
    const lampGeo = new THREE.Group(); lampGeo.add(part(a, 'lamp').clone(), part(a, 'lamp_glass').clone()); const lamp = bakeGroup(lampGeo, a, null), heads: THREE.Vector3[] = []; const L = [new THREE.Vector3(0, 4.3, 7), new THREE.Vector3(0, 4.3, -7)], trees = [tree(a, 3, L), tree(a, 5, L)], sparse = trees.map((t) => { const g = new THREE.Group(); t.children.forEach((c, j) => { const m = c as THREE.Mesh, I = m.geometry.index!; const keep: number[] = []; for (let q = 0; q < I.count; q += 6) if (j < t.children.length - 1 || (q / 6) % 5 < 2) for (let w = 0; w < 6 && q + w < I.count; w++) keep.push(I.getX(q + w)); g.add(new THREE.Mesh(share(m.geometry, keep), m.material)); }); return g; });
    for (let k = -3; k < 10; k++) for (const x of [-3.3, 9.8]) { const l = lamp.clone(); l.position.set(x, .1, -k * 14); this.roll.add(l); heads.push(new THREE.Vector3(x, 4.36, -k * 14)); if (k < 8) { const ti = (k + 8 + (x > 0 ? 1 : 0)) % 2, t = (k > 3 ? sparse : trees)[ti].clone(); t.position.set(x, .1, -k * 14 - 7); t.rotation.y = (((k % 4) + 4) % 4) * 1.7 + x; t.scale.setScalar(.95 + (((k % 4) + 4) % 4) * .06); this.roll.add(t); if (k <= 3) { t.traverse((o) => o.layers.set(1)); const r = sparse[ti].clone(); r.position.copy(t.position); r.rotation.copy(t.rotation); r.scale.copy(t.scale); r.traverse((o) => o.layers.set(2)); this.roll.add(r); } } }
    const halo = glow(heads, '#ffa552', 1.5, .42, 3.4); this.roll.add(halo);
    // light discs
    for (let k = -4; k < 15; k++) { for (const x of [-3.3, 9.8]) bk.add(new THREE.Vector3(x, 4.36, -k * 14), '#ffb264', 5.5, 0, 1.4); for (let j = 0; j < 7; j++) { bk.add(new THREE.Vector3(-8.1, 2.55, -k * 14 - 1.4 - j * 1.75), '#ffbe72', 1.0, 0, .7); if (j % 2) bk.add(new THREE.Vector3(14.6, 2.55, -k * 14 - 1.4 - j * 1.75), '#ffc27e', 1.0, 0, .7); } const s = ((k % 4) + 4) % 4, C = [['#ffab45', '#ff4f8f'], ['#ffab45', '#c8f34a'], ['#58b4ff', '#ffab45'], ['#c8f34a', '#ff4f8f']][s]; C.forEach((c, j) => { for (let q = -1; q < 2; q++) bk.add(new THREE.Vector3(-6.8, 3.62, -k * 14 - 3.7 - j * 6.6 + q * .9), c, .75, 0, .7); }); }
    [['#ff2a12', -.2, 5.2, 96], ['#ff2a12', 8.6, 5.3, 97], ['#32ff9a', 3.4, 5.6, 150], ['#ff2a12', 4.6, 3.1, 180], ['#ffd9a0', 1.4, 7, 210], ['#ffd9a0', 6.2, 9, 230], ['#9cc8ff', -1.2, 11, 240], ['#ffb264', 3.1, 4.2, 200], ['#ffb264', 4.4, 3.4, 220], ['#ffffff', 2.7, 2.4, 190]].forEach(([c, x, y, d]) => bk.add(new THREE.Vector3(x as number, y as number, -(d as number)), c as string, 3.2, 1, 1));
    // traffic
    const cg = new THREE.Group(); ['traffic_car', 'traffic_head', 'traffic_tail'].forEach((n) => cg.add(part(a, n).clone())); const car = bakeGroup(cg, a, null);
    ([[6.6, 96, -1], [6.7, 78, -1], [6.5, 131, -1], [.1, 34, 1], [-.1, 66, 1]] as const).forEach(([x, z, d]) => { const o = car.clone(); if (d < 0) o.rotation.y = Math.PI; this.root.add(o); const ks = [-.6, .6].map((q) => bk.add(new THREE.Vector3(), d < 0 ? '#fff0da' : '#ff2612', d < 0 ? 9 : 3.4, 2, 1.1)); this.cars.push({ o, z: -z, v: d < 0 ? 19 : .6, x, k: ks }); });
    const gm = groundMaterial(a, p, 'road'); this.gm = gm; const road = new THREE.Mesh(new THREE.PlaneGeometry(12, 230, 1, 1), gm.mat); road.rotation.x = -Math.PI / 2; road.position.set(3.4, 0, -80); this.root.add(road); this.ground.push(road);
    for (const [x, w] of [[-4.9, 4.6], [11.45, 4.1]]) { const s = new THREE.Mesh(new THREE.BoxGeometry(w, .12, 230), gm.mat); s.position.set(x, .06, -80); this.root.add(s); this.ground.push(s); }
    this.root.add(this.rain.mesh);
  }
  update(dt: number, t: number, v: number) {
    this.scroll += v * dt; const m = this.scroll % 56; this.roll.position.z = m; this.bokeh.update(m); this.gm.mat.uniforms.uScroll.value = this.scroll; this.rain.u.uTime.value = t; this.rain.u.uSpeed.value = v; this.rain.u.uScroll.value = this.scroll;
    const z = ((this.scroll % 14) + 14) % 14; this.lampZ = z > 7 ? z - 14 : z; for (let i = 0; i < 6; i++) this.gm.lights[i].set(i < 4 ? -3.3 : 9.8, 4.36, (i < 4 ? z - 14 * i : z - 14 * (i - 4)) , 8.5);
    for (const c of this.cars) { c.z += (c.v + (c.v > 5 ? v : 0)) * dt * (c.v > 5 ? +this.traffic : Math.cos(t * .2 + c.x)); if (c.z > 14) c.z = -150 - Math.random() * 40; c.o.position.set(c.x, 0, c.z); c.o.visible = c.z > -110; const f = c.v > 5 ? 2.25 : 2.3; c.k.forEach((k, i) => this.bokeh.set(k, c.x + (i ? .6 : -.6), c.v > 5 ? .68 : .84, c.z + f)); }
    void FOG;
  }
}
