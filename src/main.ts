import * as THREE from 'three';
import { Loader } from './ui/loader';
import './style.css';
import { Assets } from './core/assets';
import { Pipeline, type Tier } from './core/pipeline';
import { Director } from './director';
import { loadSignature } from './world/letter';
import { audioEngine } from './audio/AudioEngine';
import { FARID_LETTER } from './data/letter';
import { PLAYLIST } from './data/playlist';
import { DOSSIER_CARDS } from './data/driveContent';

const host = document.getElementById('stage')!, live = document.getElementById('live')!, letterText = document.getElementById('letter-text')!;
const params = new URLSearchParams(location.search), mobile = matchMedia('(pointer: coarse)').matches;
let tier: Tier = (params.get('q') as Tier) || (mobile ? 'mid' : 'high');

/** Everything is drawn once onto canvases, so a late font would stay wrong. load() gives [] until the stylesheet is in; ask again until it is real. */
async function fontReady(f: string) { for (let i = 0; i < 100; i++) { if ((await document.fonts.load(f).catch(() => [])).length) return; await new Promise((r) => setTimeout(r, 150)); } }
async function main() {
  const p = new Pipeline(host); p.setTier(tier); { const px = innerWidth * innerHeight * Math.min(devicePixelRatio, p.tier.dpr) ** 2; p.scale = Math.min(1, Math.sqrt((mobile ? 1.3e6 : 1.9e6) / px)); }
  p.resize(innerWidth, innerHeight);
  // loader: street lamps come on, one by one
  let loader: Loader | null = new Loader(), prog = 0, dir: Director | null = null, ready: Director | null = null, last = performance.now(), slowT = 0, avg = 16, frames = 0;
  const onResize = () => { p.resize(innerWidth, innerHeight); dir?.resize(); }; addEventListener('resize', onResize); let raf = 0;
  const step = (now: number, fixed?: number) => {
    const raw = (now - last) / 1000; last = now; const dt = fixed ?? Math.min(.05, Math.max(.001, raw));
    if (!dir) { if (loader!.draw(p.renderer, p.pw, p.ph, dt, prog, !!ready)) { dir = ready; loader!.dispose(); loader = null; } return; } if (p.look.fade > 0) p.look.fade = Math.max(0, p.look.fade - dt / 1.6);
    if (p.crisp !== dir.reading) { p.crisp = dir.reading; p.resize(innerWidth, innerHeight); frames = 40; }
    dir.update(dt); p.render(dir.frame(), dir.time);
    if (fixed === undefined && !document.hidden && raw < .09) { avg += (raw * 1000 - avg) * .04; frames++; if (frames > 90 && (slowT += dt) > 1.6) { slowT = 0; if (p.crisp) { if (avg > 30 && p.crispK > 1) { p.crispK = Math.max(1, p.crispK * .87); p.resize(innerWidth, innerHeight); frames = 40; } return; } const floor = avg > 37 ? .5 : .72; if (avg > 24 && p.scale > floor) { p.scale = Math.max(floor, p.scale * .88); p.resize(innerWidth, innerHeight); frames = 40; } else if (avg > 30 && p.scale <= .72 && dir.cabin.lamp.castShadow) dir.cabin.lamp.castShadow = false; else if (avg < 14 && p.scale < 1) { p.scale = Math.min(1, p.scale * 1.06); p.resize(innerWidth, innerHeight); } } }
  };
  const loop = (t: number) => { raf = requestAnimationFrame(loop); step(t); }; raf = requestAnimationFrame(loop);
  const assets = new Assets(), fonts = Promise.all(['500 60px Caveat', '600 60px Caveat', '400 60px "Bad Script"', '500 40px Figtree', '600 40px Figtree', '700 40px Figtree', '800 40px Figtree', '500 40px Newsreader', 'italic 400 40px Newsreader', '600 40px Syne', '700 40px Syne', '800 40px Syne'].map(fontReady)); const [, , voice] = await Promise.all([assets.load(Math.min(8, p.renderer.capabilities.getMaxAnisotropy()), (q) => (prog = q)), Promise.race([fonts, new Promise((r) => setTimeout(r, 15000))]), audioEngine.checkAudioFileExists(FARID_LETTER.audioSrc), audioEngine.probe(), loadSignature()]);
  const d = new Director(p, assets, voice); d.hasVoice = voice; d.resize(); d.say = (s) => { live.textContent = s; }; letterText.textContent = [FARID_LETTER.salutation, FARID_LETTER.subject, ...FARID_LETTER.paragraphs.filter((t) => t !== '~').map((t) => t.replace(/^> /, '')), FARID_LETTER.closing, FARID_LETTER.signature, FARID_LETTER.position, FARID_LETTER.postscript, ...DOSSIER_CARDS.map((c) => `${c.title} ${c.body ?? ''}`)].join(' '); p.look.fade = 1; prog = 1; ready = d; last = performance.now(); live.textContent = 'Midnight rain, just for you, Abbie. Press Enter or tap to get in the car.';
  const el = p.renderer.domElement; el.addEventListener('pointerdown', (e) => { if (!dir) return; el.setPointerCapture?.(e.pointerId); d.pointerDown(e.clientX, e.clientY, e.pointerId); }); el.addEventListener('pointermove', (e) => d.pointerMove(e.clientX, e.clientY, e.pointerId)); const up = (e: PointerEvent) => d.pointerUp(e.clientX, e.clientY, e.pointerId); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); addEventListener('keydown', (e) => { if (dir && !e.repeat) d.key(e.key); }); addEventListener('contextmenu', (e) => e.preventDefault());
  // localhost only, with ?sync: press L as each line begins. R starts the song over. The .lrc is saved after the last line.
  if (import.meta.env.DEV && params.has('sync')) addEventListener('keydown', (e) => { const i = audioEngine.getState().trackIndex; if (e.key === 'r') { d.touch.syncStop(); audioEngine.seek(0); } if (e.key !== 'l' || e.repeat) return; const out = d.touch.sync(i, audioEngine.position().pos); if (out) void fetch('/__lrc', { method: 'POST', body: JSON.stringify({ file: PLAYLIST[i].src.split('/').pop()!.replace(/\.\w+$/, '.lrc'), text: out }) }); });
  if (import.meta.env.DEV) Object.assign(window, { __a: { d, p, THREE, avg: () => avg, stop: () => cancelAnimationFrame(raf), run: (sec: number, fps = 20) => { cancelAnimationFrame(raf); for (let i = 0; i < sec * fps; i++) { d.update(1 / fps); } step(performance.now(), 1 / fps); }, resume: () => { last = performance.now(); raf = requestAnimationFrame(loop); } } });
}
main().catch((e) => { console.error(e); live.textContent = document.createElement('canvas').getContext('webgl2') ? 'The rain got in somewhere. Refresh to try again.' : 'This needs a newer browser. Try Chrome or Safari.'; document.body.classList.add('failed'); });
