import * as THREE from 'three';
import type { Assets } from '../core/assets';
import type { Pipeline } from '../core/pipeline';
import { bakeGroup } from './materials';
import { groundMaterial } from './ground';
import { Bokeh, glow, rain } from './particles';
import { nightSky, tree, type Ext } from './street';

export class Hotel implements Ext {
  scene = new THREE.Scene(); root = new THREE.Group(); ground: THREE.Object3D[] = []; bokeh: Bokeh; world = new THREE.Group(); doors: THREE.Object3D[] = []; gm; rain = rain(1100); open = 0;
  constructor(a: Assets, p: Pipeline) {
    this.scene.add(nightSky(), this.root); this.root.add(this.world); this.bokeh = new Bokeh(p); const src = a.model.hotel, bk = this.bokeh;
    for (const n of ['hotel_door', 'hotel_mid', 'hotel_far']) { const g = new THREE.Group(); g.add(src.getObjectByName(n)!.clone()); this.world.add(bakeGroup(g, a, a.light[n], 4, 2.7)); }
    for (const n of ['door_a', 'door_b']) { const d = src.getObjectByName(n)!, w = new THREE.Group(), pos = d.position.clone(), c = d.clone(); c.position.set(0, 0, 0); w.add(c); const g = bakeGroup(w, a, null); g.children.forEach((m) => { const s = (m as THREE.Mesh).material as THREE.ShaderMaterial; s.fragmentShader = s.fragmentShader.replace('vec3(.16, .13, .12)', 'vec3(.62, .42, .24)'); }); g.position.copy(pos); this.world.add(g); this.doors.push(g); }
    const LN = [[-.8, 0, 3.4], [-4.4, -4.2, 3.63], [-4.4, 4.2, 3.63], [2.8, -4.2, 3.63], [2.8, 4.2, 3.63], [-5.75, -1.62, 2.2], [-5.75, 1.62, 2.2]].map(([x, y, z]) => new THREE.Vector3(x, z, -y)); this.world.add(glow(LN, '#ffad5c', .85, .55, 3.2)); LN.forEach((v) => bk.add(v, '#ffb868', 7, 0, 1.3));
    for (let i = 0; i < 26; i++) { const r = Math.sin(i * 91.7) * .5 + .5, q = Math.sin(i * 47.3) * .5 + .5; bk.add(new THREE.Vector3(-2 + r * 30, 1.5 + q * 5, -34 - i * 2.2), ['#ffb868', '#ffd9a0', '#ff9a4a', '#9cc8ff'][i % 4], 2.2, 0, .9); }
    const t1 = tree(a, 3, [new THREE.Vector3(-4, 3.5, 0)]), t2 = tree(a, 5, [new THREE.Vector3(-3, 3.2, 2)]); for (let i = 0; i < 7; i++) { const t = (i % 2 ? t1 : t2).clone(); t.position.set(9 + (i % 3) * 2.2, 0, 10 - i * 7.5); t.rotation.y = i * 1.3; t.scale.setScalar(1 + (i % 3) * .12); this.world.add(t); }
    this.gm = groundMaterial(a, p, 'cobble'); const g = new THREE.Mesh(new THREE.PlaneGeometry(70, 110), this.gm.mat); g.rotation.x = -Math.PI / 2; g.position.set(31, .001, -10); this.root.add(g); this.ground.push(g); this.root.add(this.rain.mesh); this.rain.u.uRoof.value = 1;
  }
  /** approach: metres still to drive */
  update(dt: number, t: number, approach: number, v: number) { this.world.position.z = -approach; this.gm.mat.uniforms.uScroll.value = -approach; this.bokeh.update(-approach); this.rain.u.uTime.value = t; this.rain.u.uSpeed.value = v; this.rain.u.uScroll.value = -approach; [[-.8, 0, 3.4, 9], [-4.4, 4.2, 3.6, 6], [-4.4, -4.2, 3.6, 6], [2.8, 4.2, 3.6, 6], [2.8, -4.2, 3.6, 6], [0, 12, 4.5, 6]].forEach(([x, y, z, k], i) => this.gm.lights[i].set(x, z, -y - approach, k)); this.gm.mat.uniforms.uRain.value = 1; this.doors[0].rotation.y = this.open * 1.35; this.doors[1].rotation.y = -this.open * 1.35; void dt; }
}
