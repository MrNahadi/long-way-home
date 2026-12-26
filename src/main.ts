import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import './style.css';
import { Assets } from './core/assets';
import { Pipeline, type Tier } from './core/pipeline';
import { Director } from './director';
import { audioEngine } from './audio/AudioEngine';
import { FARID_LETTER } from './data/letter';
import { DOSSIER_CARDS } from './data/driveContent';

const host = document.getElementById('stage')!, live = document.getElementById('live')!, letterText = document.getElementById('letter-text')!;
const params = new URLSearchParams(location.search), mobile = matchMedia('(pointer: coarse)').matches;
let tier: Tier = (params.get('q') as Tier) || (mobile ? 'mid' : 'high');

async function main() {
  const p = new Pipeline(host); p.setTier(tier); { const px = innerWidth * innerHeight * Math.min(devicePixelRatio, p.tier.dpr) ** 2; p.scale = Math.min(1, Math.sqrt((mobile ? 1.3e6 : 1.9e6) / px)); }
  p.resize(innerWidth, innerHeight);
  // loader: street lamps come on, one by one
  const lq = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, uniforms: { k: { value: 0 }, r: { value: new THREE.Vector2() }, f: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `uniform float k, f; uniform vec2 r; varying vec2 v; void main(){ vec2 p = (v - .5) * vec2(r.x / r.y, 1.); vec3 c = vec3(.010, .009, .013); for (int i = 0; i < 9; i++) { float fi = float(i), z = 1. / (1. + fi * .55); float on = smoothstep(fi / 9., fi / 9. + .10, k); for (int s = 0; s < 2; s++) { float d = length(p - vec2((s == 0 ? -1. : 1.) * .21 * z * 1.6, .13 * z * 1.5 - .02)); float R = .030 * z + .003; c += vec3(1., .62, .28) * on * (smoothstep(R, R * .86, d) * .75 + .0009 / (d * d + .002) * z); } } gl_FragColor = vec4(pow(c * f, vec3(.4545)), 1.); }` }));
  const U = (lq.material as THREE.ShaderMaterial).uniforms; let prog = 0, shown = 0, dir: Director | null = null, last = performance.now(), slowT = 0, avg = 16, frames = 0; const drawLoader = () => { U.r.value.set(p.pw, p.ph); U.k.value = shown; p.renderer.setRenderTarget(null); lq.render(p.renderer); };
  const onResize = () => { p.resize(innerWidth, innerHeight); dir?.resize(); }; addEventListener('resize', onResize); let raf = 0;
  const step = (now: number, fixed?: number) => {
    const raw = (now - last) / 1000; last = now; const dt = fixed ?? Math.min(.05, Math.max(.001, raw));
    if (!dir) { shown += (prog - shown) * Math.min(1, dt * 5); drawLoader(); return; } if (p.look.fade > 0) p.look.fade = Math.max(0, p.look.fade - dt / 1.6);
    dir.update(dt); p.render(dir.frame(), dir.time);
    if (fixed === undefined && !document.hidden && raw < .09) { avg += (raw * 1000 - avg) * .04; frames++; if (frames > 90 && (slowT += dt) > 1.6) { slowT = 0; const floor = avg > 37 ? .5 : .72; if (avg > 24 && p.scale > floor) { p.scale = Math.max(floor, p.scale * .88); p.resize(innerWidth, innerHeight); frames = 40; } else if (avg > 30 && p.scale <= .72 && dir.cabin.lamp.castShadow) dir.cabin.lamp.castShadow = false; else if (avg < 14 && p.scale < 1) { p.scale = Math.min(1, p.scale * 1.06); p.resize(innerWidth, innerHeight); } } }
  };
  const loop = (t: number) => { raf = requestAnimationFrame(loop); step(t); }; raf = requestAnimationFrame(loop);
  const assets = new Assets(), fonts = Promise.all(['500 60px Caveat', '600 60px Caveat', '500 40px Newsreader', 'italic 400 40px Newsreader', '600 40px Syne', '700 40px Syne', '800 40px Syne'].map((f) => document.fonts.load(f).catch(() => []))); const [, , voice] = await Promise.all([assets.load(Math.min(8, p.renderer.capabilities.getMaxAnisotropy()), (q) => (prog = q)), Promise.race([fonts, new Promise((r) => setTimeout(r, 4000))]), audioEngine.checkAudioFileExists(FARID_LETTER.audioSrc)]);
  const d = new Director(p, assets, voice); d.hasVoice = voice; d.resize(); d.say = (s) => { live.textContent = s; }; letterText.textContent = [FARID_LETTER.salutation, ...FARID_LETTER.paragraphs, FARID_LETTER.closing, FARID_LETTER.signature, FARID_LETTER.postscript, ...DOSSIER_CARDS.map((c) => `${c.title} ${c.body ?? ''}`)].join(' '); p.look.fade = 1; dir = d; last = performance.now(); live.textContent = 'Midnight rain, just for you, Abbie. Press Enter or tap to get in the car.';
  const el = p.renderer.domElement; el.addEventListener('pointerdown', (e) => { el.setPointerCapture?.(e.pointerId); d.pointerDown(e.clientX, e.clientY, e.pointerId); }); el.addEventListener('pointermove', (e) => d.pointerMove(e.clientX, e.clientY, e.pointerId)); const up = (e: PointerEvent) => d.pointerUp(e.clientX, e.clientY, e.pointerId); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); addEventListener('keydown', (e) => { if (!e.repeat) d.key(e.key); }); addEventListener('contextmenu', (e) => e.preventDefault());
  if (import.meta.env.DEV) Object.assign(window, { __a: { d, p, THREE, avg: () => avg, stop: () => cancelAnimationFrame(raf), run: (sec: number, fps = 20) => { cancelAnimationFrame(raf); for (let i = 0; i < sec * fps; i++) { d.update(1 / fps); } step(performance.now(), 1 / fps); }, resume: () => { last = performance.now(); raf = requestAnimationFrame(loop); } } });
}
main().catch((e) => { console.error(e); live.textContent = document.createElement('canvas').getContext('webgl2') ? 'The rain got in somewhere. Refresh to try again.' : 'This needs a newer browser. Try Chrome or Safari.'; document.body.classList.add('failed'); });
