import * as THREE from 'three';
import type { Assets } from '../core/assets';
import type { Pipeline } from '../core/pipeline';
import { FOG } from './materials';

/** Wet asphalt / cobbles: screen-space sampled planar reflection, stretched by roughness, broken up by puddles and rain rings. */
export function groundMaterial(a: Assets, p: Pipeline, kind: 'road' | 'cobble') {
  const lights = Array.from({ length: 6 }, () => new THREE.Vector4());
  const m = new THREE.ShaderMaterial({
    defines: kind === 'road' ? { ROAD: '' } : {},
    uniforms: { ...{ tRefl: p.shared.tRefl, uRes: p.shared.uExtRes, uTime: p.shared.uTime }, tMask: { value: a.tex.asphalt_mask }, tN: { value: kind === 'road' ? a.tex.asphalt_n : a.tex.cobble_n }, tC: { value: a.tex.cobble }, uScroll: { value: 0 }, uFog: FOG.uFog, uDens: FOG.density, uL: { value: lights }, uRain: { value: 1 }, uHead: { value: 1 }, uCar: { value: new THREE.Vector3() } },
    vertexShader: `varying vec3 vW; varying float vD; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tRefl, tMask, tN, tC; uniform vec2 uRes; uniform float uTime, uScroll, uDens, uRain, uHead; uniform vec3 uFog, uCar; uniform vec4 uL[6]; varying vec3 vW; varying float vD;
      float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      vec2 rings(vec2 p, float t){ vec2 n = vec2(0.); for (int k = 0; k < 2; k++) { vec2 q = p * (k == 0 ? 3.1 : 4.7) + float(k) * 7.3, id = floor(q); vec2 f = fract(q) - .5; float r = h1(id + float(k) * 31.), ph = fract(t * (1.1 + r * .5) + r * 9.); vec2 o = (vec2(h1(id + 3.1), h1(id + 8.7)) - .5) * .5; vec2 d = f - o; float l = length(d); float w = sin((l - ph * .45) * 60.) * smoothstep(.09, 0., abs(l - ph * .45)) * (1. - ph); n += d / max(l, .01) * w; } return n; }
      void main(){
        vec2 q = vec2(vW.x, -vW.z + uScroll); vec4 mk = texture2D(tMask, q * .045); float fine = texture2D(tMask, q * .9).g; vec3 V = normalize(cameraPosition - vW); vec3 alb; float pud, rough; vec2 n;
      #ifdef ROAD
        float walk = max(step(vW.x, -2.6), step(9.4, vW.x));
        alb = vec3(.030, .029, .030) * (.55 + fine); pud = smoothstep(.40, .60, mk.r + .10 * smoothstep(.7, .0, min(abs(vW.x + 2.4), abs(vW.x - 9.2)))) ;
        float worn = .45 + .55 * smoothstep(.35, .6, texture2D(tMask, q * .21).b); float dash = step(fract(q.y / 7.), .43) * smoothstep(.075, .055, abs(vW.x - 3.4)); float ed = smoothstep(.06, .045, abs(vW.x + 2.15)) + smoothstep(.06, .045, abs(vW.x - 8.95)); alb = mix(alb, vec3(.42, .40, .36), clamp(dash + ed * .7, 0., 1.) * worn);
        vec2 sl = vec2(fract((q.x + .2) / .75), fract(q.y / 1.1)); float grout = smoothstep(.0, .018, min(sl.x, 1. - sl.x)) * smoothstep(0., .014, min(sl.y, 1. - sl.y)); vec3 slab = vec3(.115, .105, .095) * (.7 + .6 * h1(floor(vec2((q.x + .2) / .75, q.y / 1.1)))) * (.6 + fine * .8) * (.4 + .6 * grout); alb = mix(alb, slab, walk); pud *= 1. - walk * .55;
        n = (texture2D(tN, q * .85).xy - .5) * mix(.55, .30, walk); rough = mix(.36, .30, walk);
      #else
        alb = texture2D(tC, q * .55).rgb * .55; n = (texture2D(tN, q * .55).xy - .5) * .95; float dome = texture2D(tC, q * .55).g; pud = smoothstep(.12, .02, dome) * .8 + smoothstep(.50, .66, mk.r) * .8; pud = clamp(pud, 0., 1.); rough = .24;
      #endif
        float wet = uRain; vec2 rg = rings(q, uTime) * wet * smoothstep(22., 4., vD); n = n * (1. - pud * .94) + rg * mix(.05, .42, pud); rough = mix(rough, .035, pud); rough = mix(rough, .6, 1. - max(wet, .75));
        float ndv = max(V.y, .001), fr = .022 + .978 * pow(1. - ndv, 5.); fr = mix(fr * .62, fr, pud); fr = max(fr, .012 + .05 * pud);
        vec2 uv = gl_FragCoord.xy / uRes; vec2 off = vec2(n.x, n.y * .55) * .16 / (1. + vD * .05); vec3 R = vec3(0.); float W = 0.; float st = rough * .34 / (1. + vD * .035); float lod = rough * 7.5; float j = h1(gl_FragCoord.xy) - .5;
        for (int i = 0; i < 7; i++) { float o = (float(i) - 3. + j) / 3.; float w = exp(-o * o * 1.6); R += min(textureLod(tRefl, uv + off + vec2(off.x * o * .3, o * st), lod).rgb, vec3(30.)) * w; W += w; } R /= W;
        vec3 E = vec3(.010, .012, .022); for (int i = 0; i < 6; i++) { vec3 d = uL[i].xyz - vW; float r2 = dot(d, d); E += vec3(1., .60, .28) * uL[i].w * d.y / (r2 * sqrt(r2)); }
        vec3 cd = vW - uCar; float ahead = -cd.z; float beam = smoothstep(1.5, 7., ahead) * exp(-ahead * .055) * exp(-pow(abs(cd.x) / (1.1 + ahead * .16), 2.2)); E += vec3(.95, .97, 1.) * beam * 1.15 * uHead;
        vec3 c = alb * E + R * fr * 1.6; float f = 1. - exp(-vD * vD * uDens * uDens); gl_FragColor = vec4(mix(c, uFog, f), 1.); }`,
  });
  return { mat: m, lights };
}
