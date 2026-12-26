import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { asset } from './util';

const TEXTURES = ['leather_n', 'fabric_n', 'walnut', 'stone', 'brick', 'bark', 'cobble', 'cobble_n', 'asphalt_n', 'asphalt_mask', 'parquet', 'paper_n', 'noise', 'water_n'] as const;
export type TexName = (typeof TEXTURES)[number];
const DATA = new Set<string>(['asphalt_mask', 'noise']);
const LIGHTMAPS = ['cabin_sky', 'cabin_led', 'cabin_screen', 'street0', 'street1', 'street2', 'street3', 'hotel_door', 'hotel_mid', 'hotel_far', 'lounge_table_warm', 'lounge_table_cand', 'lounge_table_dawn', 'lounge_room_warm', 'lounge_room_cand', 'lounge_room_dawn'];
const MODELS = ['cabin', 'props', 'street0', 'street1', 'street2', 'street3', 'hotel', 'lounge'];

export class Assets {
  tex = {} as Record<TexName, THREE.Texture>;
  light: Record<string, THREE.Texture> = {};
  model: Record<string, THREE.Group> = {};
  private done = 0;
  /** `first` resolves when the car can be shown; the rest streams in behind the opening title. */
  load(aniso: number, onProgress: (p: number) => void) {
    const tl = new THREE.TextureLoader(), draco = new DRACOLoader().setDecoderPath(asset('draco/')), gl = new GLTFLoader().setDRACOLoader(draco);
    const total = TEXTURES.length + LIGHTMAPS.length + MODELS.length, tick = () => onProgress(++this.done / total);
    const jobs = [
      ...TEXTURES.map(async (n) => { const t = await tl.loadAsync(asset(`textures/${n}.webp`)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (!n.endsWith('_n') && !DATA.has(n)) t.colorSpace = THREE.SRGBColorSpace; this.tex[n] = t; tick(); }),
      ...LIGHTMAPS.map(async (n) => { const t = await tl.loadAsync(asset(`lightmaps/${n}.webp`)); t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; this.light[n] = t; tick(); }),
      ...MODELS.map(async (n) => { this.model[n] = (await gl.loadAsync(asset(`models/${n}.glb`))).scene; tick(); }),
    ];
    return Promise.all(jobs).then(() => draco.dispose());
  }
}
