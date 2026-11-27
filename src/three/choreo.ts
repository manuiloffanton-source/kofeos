import gsap from 'gsap';
import * as THREE from 'three';

/** Section heights in viewport units — shared by CSS layout and the 3D timeline. */
export const SCENES = [
  { id: 'about', h: 3 },
  { id: 'macro', h: 4 },
  { id: 'explode', h: 4.5 },
  { id: 'journey', h: 5.5 },
  { id: 'menu', h: 6.5 },
  { id: 'finale', h: 3 },
] as const;
export type SceneId = (typeof SCENES)[number]['id'];

type Key = [number, number, string?];
type VKey = [number, [number, number, number], string?];
type CKey = [number, string, string?];

const DEF = 'power2.inOut';

export function track(keys: Key[]) {
  const eases = keys.map((k) => gsap.parseEase(k[2] || DEF) as (p: number) => number);
  return (t: number) => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i][0]) {
        const t0 = keys[i - 1][0], v0 = keys[i - 1][1];
        const t1 = keys[i][0], v1 = keys[i][1];
        const p = t1 === t0 ? 1 : (t - t0) / (t1 - t0);
        return v0 + (v1 - v0) * eases[i](p);
      }
    }
    return keys[keys.length - 1][1];
  };
}

export function vtrack(keys: VKey[]) {
  const tx = track(keys.map((k) => [k[0], k[1][0], k[2]] as Key));
  const ty = track(keys.map((k) => [k[0], k[1][1], k[2]] as Key));
  const tz = track(keys.map((k) => [k[0], k[1][2], k[2]] as Key));
  return (t: number, out: THREE.Vector3) => out.set(tx(t), ty(t), tz(t));
}

export function ctrack(keys: CKey[]) {
  const cols = keys.map((k) => new THREE.Color(k[1]));
  const tr = track(keys.map((k, i) => [k[0], i, k[2]] as Key));
  const out = new THREE.Color();
  return (t: number) => {
    const f = tr(t);
    const i = Math.min(Math.floor(f), cols.length - 2);
    return out.copy(cols[i]).lerp(cols[i + 1], f - i);
  };
}

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (a: number, b: number, v: number) => {
  const x = clamp01((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/* Story time map (t):
   0        hero
   0 → 1    about    (entry 0 → .33)
   1 → 2    macro    (entry 1 → 1.25)
   2 → 3    explode  (entry 2 → 2.22)
   3 → 4    journey  (entry 3 → 3.18)
   4 → 5    menu     (entry 4 → 4.15)
   5 → 6    finale   (entry 5 → 5.33)
*/

export const MACRO_BEATS = [
  { from: 1.16, to: 1.42 }, // foam / art
  { from: 1.47, to: 1.62 }, // ceramic
  { from: 1.64, to: 1.74 }, // drops
  { from: 1.76, to: 1.88 }, // beans
];
export const EXPLODE_LABELS = { from: 2.36, to: 2.78 };
export const JOURNEY_STAGES = [3.12, 3.3, 3.46, 3.62, 3.8, 4.0];
export const MENU_ENTRY = 1 / 6.5;

export function menuF(t: number, n: number) {
  if (t < 4) return 0;
  if (t >= 5) return n - 1;
  const m = (t - 4) / 0.999;
  const sp = clamp01((m - MENU_ENTRY) / (1 - MENU_ENTRY));
  const x = Math.max(0, Math.min(n - 1, sp * (n - 1 + 0.7) - 0.35));
  const i = Math.min(Math.floor(x), n - 2);
  const fr = x - i;
  return i + smooth(0.22, 0.78, fr);
}

export function buildChoreo(tall: boolean) {
  const X = (w: number, tl: number) => (tall ? tl : w);
  const camZ = (z: number) => (tall ? z * 1.55 : z);

  return {
    rigPos: vtrack([
      [0, [0, X(-0.15, 0.28), 0]],
      [0.33, [X(1.25, 0), X(-0.05, -0.58), 0]],
      [1.0, [X(1.25, 0), X(-0.05, -0.58), 0]],
      [1.2, [0, 0, 0]],
      [2.0, [0, 0, 0]],
      [2.22, [X(0.75, 0), X(-0.48, -1.08), 0]],
      [2.9, [X(0.75, 0), X(-0.48, -1.08), 0]],
      [3.0, [0, -0.2, 0]],
      [3.1, [0, -3.6, 0], 'power2.in'],
      [3.6, [0, -3.6, 0]],
      [3.72, [0, -0.05, 0], 'power3.out'],
      [3.95, [0, X(-0.15, 0.42), 0]],
      [5.0, [0, X(-0.15, 0.42), 0]],
      [5.33, [X(0.95, 0), X(-0.15, 0.45), 0]],
      [6.0, [X(0.95, 0), X(-0.15, 0.45), 0]],
    ]),
    rigRot: vtrack([
      [0, [0.16, -0.55, 0.04]],
      [0.33, [0.42, 0.9, -0.12]],
      [1.0, [0.3, 2.4, -0.06]],
      [1.2, [0, 3.6, 0]],
      [1.42, [0, 4.6, 0]],
      [1.58, [0.04, 6.283, 0]],
      [1.86, [0.04, 6.283, 0]],
      [2.0, [0.18, 6.6, 0]],
      [2.22, [0.24, 6.9, X(-0.32, -0.22)]],
      [2.78, [0.3, 7.7, X(-0.32, -0.22)]],
      [2.92, [0.2, 7.95, 0]],
      [3.1, [0.5, 8.8, 0.25]],
      [3.6, [0.2, 9.4, 0]],
      [3.72, [0.18, 12.0, 0], 'power3.out'],
      [3.95, [0.14, 12.05, 0]],
      [5.0, [0.2, 12.0, 0]],
      [6.0, [0.24, 13.1, 0]],
    ]),
    camPos: vtrack([
      [0, [0, 1.05, camZ(6.2)]],
      [0.33, [0, 1.0, camZ(6.4)]],
      [1.0, [0, 1.15, camZ(6.0)]],
      [1.2, [0.001, 2.35, 0.25]],
      [1.42, [0.001, X(1.85, 2.05), 0.3]],
      [1.58, [0, 0.6, X(1.6, 2.1)]],
      [1.66, [0, 0.6, X(1.6, 2.1)]],
      [1.74, [0.95, 0.38, 1.35]],
      [1.86, [-0.55, 0.62, 1.55]],
      [2.0, [0, 1.4, camZ(7.2)]],
      [2.22, [0, 1.9, camZ(9.7)]],
      [2.78, [-0.45, 2.05, camZ(9.4)]],
      [2.92, [0, 1.3, camZ(7.0)]],
      [3.0, [0, 1.4, camZ(6.6)]],
      [3.12, [0, 2.3, X(2.6, 3.4)]],
      [3.3, [0.15, 2.3, X(2.4, 3.2)]],
      [3.44, [0.35, 2.35, X(2.3, 3.0)]],
      [3.54, [0, 2.55, X(3.6, 4.6)]],
      [3.62, [0, 2.58, X(3.1, 4.1)]],
      [3.74, [0, 1.6, camZ(4.6)]],
      [3.84, [0, 1.45, camZ(4.8)]],
      [3.95, [0, 1.15, camZ(5.8)]],
      [4.15, [0, 1.15, camZ(6.0)]],
      [5.0, [0, 0.8, camZ(3.6)]],
      [5.33, [0, 1.25, camZ(5.4)]],
      [5.8, [0, 2.0, camZ(7.4)]],
      [6.0, [0, 2.05, camZ(7.6)]],
    ]),
    camTgt: vtrack([
      [0, [0, X(0.42, 0.25), 0]],
      [1.0, [0, 0.42, 0]],
      [1.2, [0, 0.85, 0]],
      [1.42, [0, 0.85, 0]],
      [1.58, [0, 0.55, 0]],
      [1.66, [0, 0.55, 0]],
      [1.74, [0.55, 0.14, 0.45]],
      [1.86, [-0.95, 0.5, 0.75]],
      [2.0, [0, 0.75, 0]],
      [2.22, [X(0.15, 0), X(0.85, 0.55), 0]],
      [2.78, [X(0.15, 0), X(0.92, 0.6), 0]],
      [2.92, [0, 0.6, 0]],
      [3.0, [0, 0.5, 0]],
      [3.12, [0, 2.2, 0]],
      [3.44, [0, 2.2, 0]],
      [3.54, [0, 2.15, 0]],
      [3.62, [0, 2.08, 0]],
      [3.74, [0, X(1.35, 1.3), 0]],
      [3.84, [0, 1.2, 0]],
      [3.95, [0, 0.45, 0]],
      [4.15, [0, X(0.42, 0.12), 0]],
      [5.0, [0, X(0.4, 0.12), 0]],
      [5.33, [0, X(0.35, 0.05), 0]],
      [6.0, [0, X(0.3, 0.0), 0]],
    ]),
    fov: track([
      [0, 30],
      [1.0, 30],
      [1.2, 34],
      [1.86, 34],
      [2.0, 30],
    ]),
    /** cursor-driven camera parallax amount */
    parallax: track([
      [0, 1],
      [1.0, 1],
      [1.15, 0.15],
      [1.9, 0.15],
      [2.1, 0.6],
      [3.0, 0.6],
      [3.12, 0.3],
      [3.9, 0.3],
      [4.1, 0.8],
      [6, 1],
    ]),
    idle: track([
      [0, 1],
      [1.0, 1],
      [1.15, 0],
      [3.9, 0],
      [4.1, 1],
    ]),
    explode: track([
      [2.0, 0],
      [2.12, 0],
      [2.44, 1, 'power3.inOut'],
      [2.74, 1],
      [2.9, 0, 'power3.inOut'],
    ]),
    steam: track([
      [0, 1],
      [0.9, 0.8],
      [1.1, 0],
      [3.86, 0],
      [3.98, 0.7],
      [4.15, 0.5],
      [5.0, 0.6],
      [5.3, 1],
    ]),
    drip: track([
      [1.6, 0],
      [1.72, 1, 'power1.out'],
      [1.9, 1],
      [2.0, 0],
    ]),
    // journey
    heroBean: track([
      [3.0, 0],
      [3.14, 1, 'power3.out'],
      [3.44, 1],
      [3.5, 0, 'power2.in'],
    ]),
    roast: track([
      [3.3, 0],
      [3.44, 1, 'power1.inOut'],
    ]),
    sparks: track([
      [3.28, 0],
      [3.34, 1],
      [3.44, 1],
      [3.5, 0],
    ]),
    morph: track([
      [3.44, 0],
      [3.54, 1, 'power2.out'],
      [3.62, 2, 'power2.inOut'],
      [3.68, 3, 'power2.in'],
      [3.8, 3],
      [3.87, 4, 'power2.inOut'],
    ]),
    particles: track([
      [3.43, 0],
      [3.45, 1],
      [3.86, 1],
      [3.9, 0],
    ]),
    level: track([
      [3.0, 1],
      [3.05, 0],
      [3.66, 0],
      [3.8, 0.62, 'power1.inOut'],
      [3.84, 0.62],
      [3.93, 1],
    ]),
    art: track([
      [3.0, 1],
      [3.05, 0],
      [3.85, 0],
      [3.95, 1],
    ]),
    clones: track([
      [3.96, 0],
      [4.14, 1, 'power3.out'],
    ]),
    bg: ctrack([
      [0, '#1E110C'],
      [0.33, '#22130E'],
      [1.0, '#22130E'],
      [1.2, '#140B08'],
      [1.9, '#140B08'],
      [2.15, '#3A1A14'],
      [2.95, '#3A1A14'],
      [3.12, '#17160F'],
      [3.3, '#17160F'],
      [3.38, '#2B1009'],
      [3.46, '#2B1009'],
      [3.52, '#E7DCCD'],
      [3.62, '#E7DCCD'],
      [3.68, '#150C08'],
      [3.8, '#150C08'],
      [3.97, '#D9BC98'],
      [5.0, '#7A4A33'],
      [5.22, '#1A0F0B'],
      [6.0, '#140B08'],
    ]),
    glow: ctrack([
      [0, '#7A3E1F'],
      [1.0, '#6B3419'],
      [1.2, '#3A1D10'],
      [1.9, '#3A1D10'],
      [2.15, '#8A3B26'],
      [2.95, '#8A3B26'],
      [3.12, '#3E4024'],
      [3.3, '#3E4024'],
      [3.4, '#E0571A'],
      [3.46, '#C24A16'],
      [3.52, '#FFFFFF'],
      [3.62, '#FFFFFF'],
      [3.68, '#6E3410'],
      [3.8, '#8A4818'],
      [3.97, '#F3DFC3'],
      [5.0, '#A86E4E'],
      [5.25, '#8C4822'],
      [6.0, '#733818'],
    ]),
    glowAmt: track([
      [0, 0.9],
      [1.0, 0.8],
      [1.2, 0.35],
      [1.9, 0.35],
      [2.15, 0.7],
      [3.3, 0.6],
      [3.4, 1],
      [3.46, 0.9],
      [3.52, 0.5],
      [3.97, 0.6],
      [5.0, 0.55],
      [5.35, 0.92],
      [6.0, 0.85],
    ]),
    /** 0 = light ink (on dark), 1 = dark ink (on light) */
    inkDark: track([
      [0, 0],
      [3.47, 0],
      [3.5, 1],
      [3.64, 1],
      [3.66, 0],
      [3.9, 0],
      [3.96, 1],
      [4.99, 1],
      [5.08, 0],
      [6.0, 0],
    ]),
  };
}
export type Choreo = ReturnType<typeof buildChoreo>;
