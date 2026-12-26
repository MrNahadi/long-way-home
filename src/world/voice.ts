import * as THREE from 'three';
import { canvas, canvasTexture, clamp, damp } from '../core/util';

const BW = .112, BH = .0235, TW = 1344, TH = Math.round(TW * BH / BW);
const pill = (w: number, h: number) => { const s = new THREE.Shape(), r = h / 2, x = w / 2 - r; s.moveTo(-x, -r); s.lineTo(x, -r); s.absarc(x, 0, r, -Math.PI / 2, Math.PI / 2, false); s.lineTo(-x, r); s.absarc(-x, 0, r, Math.PI / 2, Math.PI * 1.5, false); return s; };
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export interface VoiceState { playing: boolean; current: number; duration: number }

/** A brass and red enamel button that floats beside the letter: Farid, reading it aloud. */
export class VoiceButton {
  group = new THREE.Group(); hit: THREE.Mesh; static W = BW; static H = BH; private c = canvas(TW, TH); private tex = canvasTexture(this.c); private glow: THREE.MeshBasicMaterial; private k = 0; private t = 0; private press = 0; private drawn = ''; private used = false;
  constructor() {
    const body = new THREE.ExtrudeGeometry(pill(BW + .0030, BH + .0030), { depth: .0022, bevelEnabled: true, bevelSize: .0009, bevelThickness: .0009, bevelSegments: 5, curveSegments: 40 }); body.translate(0, 0, -.0034); this.group.add(new THREE.Mesh(body, new THREE.MeshStandardMaterial({ color: '#c79a55', metalness: 1, roughness: .26, envMapIntensity: 1.5 })));
    const g = new THREE.ShapeGeometry(pill(BW, BH), 40), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / BW + .5, p.getY(i) / BH + .5); this.group.add(new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ map: this.tex, emissive: '#ffffff', emissiveMap: this.tex, emissiveIntensity: .34, roughness: .38, clearcoat: .7, clearcoatRoughness: .22, envMapIntensity: .7 })));
    const gc = canvas(256, 96), x = gc.getContext('2d')!; x.filter = 'blur(13px)'; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(38, 30, 180, 36, 18); x.fill(); this.glow = new THREE.MeshBasicMaterial({ map: canvasTexture(gc), color: '#ff8a4a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }); const gl = new THREE.Mesh(new THREE.PlaneGeometry(BW * 1.50, BW * .5625), this.glow); gl.position.z = -.006; this.group.add(gl);
    this.hit = new THREE.Mesh(new THREE.PlaneGeometry(BW * 1.12, BH * 1.7), new THREE.MeshBasicMaterial({ visible: false })); this.hit.position.z = .002; this.group.add(this.hit); this.group.visible = false;
  }
  tap() { this.press = 1; this.used = true; }
  private draw(v: VoiceState) {
    const on = v.current > .2, key = `${v.playing}|${on ? Math.floor(v.current * 2) : ''}|${v.duration | 0}`; if (key === this.drawn) return; this.drawn = key; const c = this.c.getContext('2d')!, g = c.createLinearGradient(0, 0, 0, TH); g.addColorStop(0, '#a51f26'); g.addColorStop(1, '#7b1119'); c.fillStyle = g; c.fillRect(0, 0, TW, TH); const R = TH / 2, X = R + 6; c.fillStyle = '#fff3df'; c.beginPath(); c.arc(X, R, R * .70, 0, 7); c.fill(); c.fillStyle = '#8c151d'; if (v.playing) { c.fillRect(X - 30, R - 40, 21, 80); c.fillRect(X + 9, R - 40, 21, 80); } else { c.beginPath(); c.moveTo(X - 25, R - 44); c.lineTo(X + 47, R); c.lineTo(X - 25, R + 44); c.fill(); }
    c.fillStyle = '#fff3df'; c.textBaseline = 'middle'; c.textAlign = 'left'; const L = X + R * .70 + 46, E = TW - 92; if (!on) { let s = 150; do c.font = `400 ${s -= 4}px "Bad Script", Caveat, cursive`; while (c.measureText('Hear me read it').width > E - L); c.fillText('Hear me read it', L, R + 6); this.tex.needsUpdate = true; return; }
    c.font = '400 92px "Bad Script", Caveat, cursive'; c.fillText(v.playing ? 'Reading to you' : 'Paused', L, R - 34); c.textAlign = 'right'; c.font = '600 62px Figtree, Arial, sans-serif'; c.fillText(`${mmss(v.current)} / ${mmss(v.duration)}`, E, R - 34); const w = E - L, f = clamp(v.current / Math.max(1, v.duration), 0, 1); c.fillStyle = 'rgba(255,243,223,.32)'; c.beginPath(); c.roundRect(L, R + 50, w, 13, 6.5); c.fill(); c.fillStyle = '#fff3df'; c.beginPath(); c.roundRect(L, R + 50, Math.max(13, w * f), 13, 6.5); c.fill(); this.tex.needsUpdate = true;
  }
  /** `show` once the page is open; `at` and `q` are where it hangs in front of her. */
  update(dt: number, show: boolean, at: THREE.Vector3, q: THREE.Quaternion, v: VoiceState) {
    this.t += dt; this.k = damp(this.k, show ? 1 : 0, show ? 3.4 : 9, dt); this.press = Math.max(0, this.press - dt * 4); this.group.visible = this.k > .01; if (!this.group.visible) return; this.draw(v); const call = this.used ? 0 : .5 + .5 * Math.sin(this.t * 2.6); this.glow.opacity = this.k * (v.playing ? .30 : this.used ? .16 : .30 + call * .55); this.group.position.copy(at); this.group.quaternion.copy(q); this.group.scale.setScalar(Math.max(.001, this.k) * (1 + call * .028 - this.press * .06));
  }
}
