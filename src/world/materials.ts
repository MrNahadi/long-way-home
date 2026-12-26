import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Assets, TexName } from '../core/assets';

const col = (h: string, k = 1) => new THREE.Color(h).multiplyScalar(k);
interface Def { tex?: TexName; scale?: number; color: THREE.Color; emit?: number }
/** Mirrors the Blender material library. */
const DEF: Record<string, Def> = {
  stone: { tex: 'stone', scale: .5, color: col('#ffffff') }, stone_light: { tex: 'stone', scale: .5, color: col('#fff4e2') }, stone_dark: { tex: 'stone', scale: .5, color: col('#8a7f72') }, plaster: { tex: 'stone', scale: .35, color: col('#d9b598') }, paving: { tex: 'stone', scale: .8, color: col('#8d8479') },
  brick: { tex: 'brick', scale: .62, color: col('#ffffff') }, shop_wood: { tex: 'walnut', scale: 1, color: col('#ffffff') }, door_wood: { tex: 'walnut', scale: 1.2, color: col('#8a6a58') }, cobble: { tex: 'cobble', scale: .55, color: col('#ffffff') }, bark: { tex: 'bark', scale: 1, color: col('#ffffff') },
  iron: { color: col('#17181b') }, frame_white: { color: col('#b9b2a4') }, frame_dark: { color: col('#15181a') }, win_dark: { color: col('#131a26') }, shop_wall: { color: col('#caa276') }, terracotta: { color: col('#a5623f') }, soil: { color: col('#1c140e') }, carpet: { color: col('#5c1214') }, curtain: { color: col('#6b1f1c') }, brass: { color: col('#c99a4e') }, gold: { color: col('#f0c878') }, sign_gold: { color: col('#ffcf86'), emit: 1.5 }, leaves_olive: { color: col('#6f8254') }, leafbox: { color: col('#2b4a26') },
  awning_red: { color: col('#7d1f1c') }, awning_green: { color: col('#1d4034') }, awning_navy: { color: col('#1c2742') }, awning_cream: { color: col('#cbbd9f') }, book0: { color: col('#7c2b24') }, book1: { color: col('#24485a') }, book2: { color: col('#c69b45') }, book3: { color: col('#3c5a3a') }, book4: { color: col('#d8cdb5') },
  win_lit0: { color: col('#ffb45e'), emit: 1.25 }, win_lit1: { color: col('#ffd49a'), emit: .9 }, win_lit2: { color: col('#ff9850'), emit: .75 }, win_lit: { color: col('#ffb866'), emit: 1.9 }, bulb: { color: col('#ffd08a'), emit: 18 }, neon_pink: { color: col('#ff4f8f'), emit: 5 }, neon_blue: { color: col('#58b4ff'), emit: 5 }, neon_amber: { color: col('#ffab45'), emit: 4.5 }, neon_lime: { color: col('#c8f34a'), emit: 4 }, lantern_glow: { color: col('#ffc074'), emit: 9 }, lamp_glow: { color: col('#ffb765'), emit: 14 },
  traffic_paint: { color: col('#1a1e26') }, rubber: { color: col('#08080a') }, headlight: { color: col('#fff1dc'), emit: 24 }, taillight: { color: col('#ff2010'), emit: 9 }, leaves: { color: col('#6b6a24') },
};
export const FOG = { color: new THREE.Color('#1a1613').multiplyScalar(.55), density: { value: .013 }, uFog: { value: new THREE.Color('#1a1613').multiplyScalar(.55) } };

/** Unlit surface = albedo x Cycles lightmap, plus emissive texels. Cheap enough for phones, lit like a render. */
export function bakedMaterial(map: THREE.Texture | null, light: THREE.Texture | null, range = 4, opts: { gain?: number; wind?: boolean; side?: THREE.Side } = {}) {
  return new THREE.ShaderMaterial({
    side: opts.side ?? THREE.FrontSide, defines: { ...(map ? { MAP: '' } : {}), ...(light ? { LIGHT: '' } : {}) },
    uniforms: { tMap: { value: map }, tLight: { value: light }, uRange: { value: range * (opts.gain ?? 1) }, uFog: FOG.uFog, uDens: FOG.density },
    vertexShader: /* glsl */ `attribute vec4 tint; attribute vec2 uv1; varying vec2 vU, vL; varying vec4 vT; varying float vD;
      void main(){ vU = uv; vL = uv1; vT = tint; vec4 p = vec4(position, 1.);
      #ifdef USE_INSTANCING
        p = instanceMatrix * p;
      #endif
      vec4 mv = modelViewMatrix * p; vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform sampler2D tMap, tLight; uniform float uRange, uDens; uniform vec3 uFog; varying vec2 vU, vL; varying vec4 vT; varying float vD;
      void main(){ vec3 a = vT.rgb;
      #ifdef MAP
        a *= texture2D(tMap, vU).rgb;
      #endif
      vec3 l = vec3(.16, .13, .12);
      #ifdef LIGHT
        l = texture2D(tLight, vL).rgb; l = l * l * uRange;
      #endif
      vec3 c = mix(a * l, vT.rgb, vT.a); float f = 1. - exp(-vD * vD * uDens * uDens); c = mix(c, uFog, f * (1. - vT.a * .7)); gl_FragColor = vec4(c, 1.); }`,
  });
}
/** Collapse a many-material GLB into one mesh per texture. */
export function bakeGroup(src: THREE.Object3D, a: Assets, light: THREE.Texture | null, range = 4, gain = 1, skip: (m: string) => boolean = () => false) {
  const buckets = new Map<string, THREE.BufferGeometry[]>(); src.updateMatrixWorld(true);
  src.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return; const name = (m.material as THREE.Material).name; if (skip(name)) return;
    const d = DEF[name] ?? { color: col('#ff00ff') }; if (!DEF[name]) console.warn('no material', name);
    const s = m.geometry, g = new THREE.BufferGeometry(), n = s.attributes.position.count; g.setIndex(s.index); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const P = g.attributes.position, v = new THREE.Vector3(), M = m.matrixWorld;
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(s.attributes.position, i).applyMatrix4(M); P.setXYZ(i, v.x, v.y, v.z); }
    const uv = new Float32Array(n * 2), uv1 = new Float32Array(n * 2), t = new Float32Array(n * 4), k = d.scale ?? 1, e = d.emit ?? 0;
    for (let i = 0; i < n; i++) { if (s.attributes.uv) { uv[i * 2] = s.attributes.uv.getX(i) * k; uv[i * 2 + 1] = s.attributes.uv.getY(i) * k; } if (s.attributes.uv1) { uv1[i * 2] = s.attributes.uv1.getX(i); uv1[i * 2 + 1] = s.attributes.uv1.getY(i); } const q = e || 1; t[i * 4] = d.color.r * q; t[i * 4 + 1] = d.color.g * q; t[i * 4 + 2] = d.color.b * q; t[i * 4 + 3] = e ? 1 : 0; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2)); g.setAttribute('tint', new THREE.BufferAttribute(t, 4)); const key = d.tex ?? ''; (buckets.get(key) ?? buckets.set(key, []).get(key)!).push(g);
  });
  const out = new THREE.Group();
  for (const [k, gs] of buckets) out.add(new THREE.Mesh(mergeGeometries(gs), bakedMaterial(k ? a.tex[k as TexName] : null, light, range, { gain, side: THREE.DoubleSide })));
  return out;
}
/** Drop sub-`min` metre triangles: a far LOD that is invisible behind lens blur. */
export function thin(g: THREE.BufferGeometry, min: number) {
  const I = g.index!, P = g.attributes.position, keep: number[] = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < I.count; i += 3) { a.fromBufferAttribute(P, I.getX(i)); b.fromBufferAttribute(P, I.getX(i + 1)); c.fromBufferAttribute(P, I.getX(i + 2)); if (Math.max(a.distanceToSquared(b), b.distanceToSquared(c), c.distanceToSquared(a)) > min * min) keep.push(I.getX(i), I.getX(i + 1), I.getX(i + 2)); }
  return share(g, keep);
}
/** Same vertex buffers on the GPU, different index: an LOD that costs no extra memory. */
export function share(g: THREE.BufferGeometry, index: number[]) { const o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(index); o.boundingSphere = g.boundingSphere; return o; }
/** Standard PBR + baked GI. Baked layers replace ambient light and also occlude reflections. */
export function giMaterial(p: THREE.MeshPhysicalMaterialParameters, gi: { uniforms: Record<string, THREE.IUniform>; pars: string; irradiance: string; occlusion: string; specOnly?: boolean }, physical = false) {
  const m = physical ? new THREE.MeshPhysicalMaterial(p) : new THREE.MeshStandardMaterial(p as THREE.MeshStandardMaterialParameters);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, gi.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <uv_pars_vertex>', '#include <uv_pars_vertex>\n#ifndef USE_UV1\nattribute vec2 uv1;\n#endif\nvarying vec2 vGi;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvGi = uv1;');
    const maps = THREE.ShaderChunk.lights_fragment_maps.replace('irradiance += getIBLIrradiance( geometryNormal );', '').replace('radiance += iblRadiance;', 'radiance += iblRadiance * giOcc;').replace('clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );', 'clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness ) * giOcc;');
    s.fragmentShader = s.fragmentShader.replace('#include <uv_pars_fragment>', `#include <uv_pars_fragment>\nvarying vec2 vGi;\n${gi.pars}`).replace('#include <lights_fragment_maps>', `vec3 giIrr = ${gi.irradiance}; float giOcc = ${gi.occlusion}; irradiance += giIrr * PI;\n${maps}`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${gi.specOnly ? 'reflectedLight.directDiffuse = vec3(0.);' : ''}`);
  };
  m.customProgramCacheKey = () => gi.pars + gi.irradiance + gi.occlusion + String(gi.specOnly) + physical;
  return m;
}
