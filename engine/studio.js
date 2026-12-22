// Light rig, materials and finishes of the watch.
import * as THREE from 'three';
import { NL } from './shaders.js';

// Softboxes are fixed to the camera, as on a real product set: x right, y up, z towards the lens (mm).
// c centre, w/h half size, L radiance, f feather
const RIG = [
  { c: [-30, 330, 110], w: 240, h: 105, L: 4.6, f: 0.50 },   // overhead
  { c: [-20, 262, 400], w: 260, h: 84, L: 1.75, f: 0.85 },   // graded front panel
  { c: [-390, 30, 110], w: 44, h: 240, L: 5.6, f: 0.40 },    // left strip
  { c: [390, 10, 40], w: 32, h: 240, L: 5.2, f: 0.40 },      // right strip
  { c: [30, -340, 170], w: 240, h: 50, L: 1.7, f: 0.70 },    // floor bounce
  { c: [-260, 170, -300], w: 70, h: 190, L: 3.4, f: 0.60 },  // rims
  { c: [270, 120, -300], w: 70, h: 190, L: 2.9, f: 0.60 },
];
const SKY = [0.25, 0.085, 0.035];

const STEEL = [0.70, 0.690, 0.672], SATIN = [0.66, 0.650, 0.632];
const MATERIALS = {
  //                colour                      type ax     ay     F0      grain      (type: 0 polished, 1 satin, 2 non-metal)
  steel_polished: [STEEL,                       0, 0.013, 0.013, 0,      0],
  steel_brushed:  [SATIN,                       1, 0.30,  0.055, 0,      0.55],
  steel_circ:     [SATIN,                       1, 0.26,  0.055, 0,      0.50],
  steel_dark:     [[0.17, 0.166, 0.160],        0, 0.22,  0.22,  0,      0],
  platinum:       [[0.80, 0.795, 0.780],        0, 0.16,  0.16,  0,      0],
  ceramic:        [[0.0020, 0.0020, 0.0023],    2, 0.012, 0.012, 0.062,  0],
  dial:           [[0.0016, 0.0016, 0.0018],    2, 0.020, 0.020, 0.018,  0],
  print:          [[0.84, 0.84, 0.82],          2, 0.25,  0.25,  0.03,   0],
  lume:           [[0.84, 0.87, 0.80],          2, 0.30,  0.30,  0.03,   0],
  date_white:     [[0.86, 0.86, 0.84],          2, 0.20,  0.20,  0.03,   0],
  date_black:     [[0.010, 0.010, 0.011],       2, 0.20,  0.20,  0.03,   0],
  rubber:         [[0.010, 0.010, 0.010],       2, 0.30,  0.30,  0.03,   0],
  sapphire:       [[0, 0, 0],                   2, 0.005, 0.005, 0.0045, 0],
  print_green:    [[0.055, 0.42, 0.235],        2, 0.25,  0.25,  0.03,   0],
};
const NAMES = Object.keys(MATERIALS);
export const materialId = name => NAMES.indexOf(name);

// finishes of the collection: only the colours that differ from the base version
const LOOKS = {
  graphite: {},
  meridian: { ceramic: [0.0030, 0.0150, 0.0600], dial: [0.0020, 0.0100, 0.0420], print_green: [0.62, 0.66, 0.70] },
  solstice: {
    steel_polished: [0.93, 0.70, 0.40], steel_brushed: [0.88, 0.66, 0.375], steel_circ: [0.88, 0.66, 0.375],
    steel_dark: [0.24, 0.17, 0.09], platinum: [0.95, 0.76, 0.47], print_green: [0.80, 0.62, 0.36],
  },
};

const vec4s = n => Array.from({ length: n }, () => new THREE.Vector4());

export function createUniforms() {
  return {
    uRight: { value: new THREE.Vector3(1, 0, 0) }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uFwd: { value: new THREE.Vector3(0, 0, 1) },
    uLc: { value: vec4s(NL) }, uLu: { value: vec4s(NL) }, uLv: { value: vec4s(NL) }, uLn: { value: vec4s(NL) },
    uSky: { value: new THREE.Vector3(...SKY) }, uSH: { value: new Float32Array(9) }, uAmb: { value: 0.3 },
    uMa: { value: vec4s(NAMES.length) }, uMb: { value: vec4s(NAMES.length) },
    uGlass: { value: new THREE.Vector4(2.55, 1.77, 0, 1) }, uTraceOk: { value: 0 },
    uStreak: { value: streakTexture() }, uExpo: { value: 1 },
    uNodes: { value: null }, uTris: { value: null }, uVerts: { value: null }, uFrame: { value: 0 },
  };
}

/** Blends the colours of two finishes, t from 0 to 1. */
export function mixLooks(U, from, to, t) {
  NAMES.forEach((name, i) => {
    const [base, type, ax, ay, f0, grain] = MATERIALS[name], a = LOOKS[from][name] ?? base, b = LOOKS[to][name] ?? base;
    U.uMa.value[i].set(...a.map((v, k) => v + (b[k] - v) * t), type);
    U.uMb.value[i].set(ax, ay, f0, grain);
  });
}

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Rig {
  constructor(U) {
    this.U = U;
    this.boxes = RIG.map(l => {
      const c = new THREE.Vector3(...l.c), n = c.clone().negate().normalize(), u = new THREE.Vector3(0, 1, 0).cross(n).normalize();
      return { c, n, u, v: n.clone().cross(u).normalize(), w: l.w, h: l.h, L: l.L, s: Math.max(0.03, 0.42 * l.f) };
    });
    this.diffuse();
  }

  radiance(d) {
    const [up, mid, dn] = SKY;
    let s = (mid + (up - mid) * smooth(-0.1, 1, d.y)) * (dn / mid + (1 - dn / mid) * smooth(-0.65, 0.1, d.y));
    for (const l of this.boxes) {
      const f = d.dot(l.n);
      if (f > -1e-3) continue;
      const q = d.clone().multiplyScalar(l.c.dot(l.n) / f).sub(l.c), a = q.dot(l.u) / l.w, b = q.dot(l.v) / l.h, g = 0.85 / l.s;
      s += l.L * 0.25 * (Math.tanh((1 - a) * g) + Math.tanh((1 + a) * g)) * (Math.tanh((1 - b) * g) + Math.tanh((1 + b) * g));
    }
    return s;
  }

  /** Light falling on matt surfaces, as nine spherical harmonics in the frame of the camera. */
  diffuse() {
    const N = 5000, sh = new Float64Array(9), d = new THREE.Vector3();
    const K = [0.282095, 0.488603, 0.488603, 0.488603, 1.092548, 1.092548, 0.315392, 1.092548, 0.546274], A = [1, 2 / 3, 2 / 3, 2 / 3, .25, .25, .25, .25, .25];
    let mean = 0;
    for (let k = 0; k < N; k++) {
      const z = 1 - (2 * k + 1) / N, r = Math.sqrt(1 - z * z), a = k * 2.399963229728653, x = r * Math.cos(a), y = r * Math.sin(a);
      const L = this.radiance(d.set(x, y, z));
      mean += L;
      [1, y, z, x, x * y, y * z, 3 * z * z - 1, x * z, x * x - y * y].forEach((Y, j) => { sh[j] += L * Y * K[j]; });
    }
    for (let j = 0; j < 9; j++) this.U.uSH.value[j] = sh[j] * 4 * Math.PI / N * A[j] * K[j];
    this.U.uAmb.value = mean / N * 0.42;
  }

  /** Moves the softboxes with the camera; yaw swings them around the watch. */
  place(yaw = 0) {
    const { uRight, uUp, uFwd, uLc, uLu, uLv, uLn } = this.U, R = uRight.value, Up = uUp.value, F = uFwd.value, t = new THREE.Vector3();
    const cs = Math.cos(yaw * Math.PI / 180), sn = Math.sin(yaw * Math.PI / 180);
    const turn = v => {
      const x = v.x * cs + v.z * sn, z = v.z * cs - v.x * sn;
      return t.set(R.x * x + Up.x * v.y + F.x * z, R.y * x + Up.y * v.y + F.y * z, R.z * x + Up.z * v.y + F.z * z);
    };
    for (let i = 0; i < NL; i++) {
      const l = this.boxes[i];
      if (!l) { uLc.value[i].set(0, 0, 0, 0); continue; }
      turn(l.c); uLc.value[i].set(t.x, t.y, t.z - 10, l.L);
      turn(l.u); uLu.value[i].set(t.x, t.y, t.z, l.w);
      turn(l.v); uLv.value[i].set(t.x, t.y, t.z, l.h);
      turn(l.n); uLn.value[i].set(t.x, t.y, t.z, l.s);
    }
  }
}

/** Fine grain of satin steel: long tileable streaks. */
function streakTexture(n = 512) {
  const out = new Float32Array(n * n * 2);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, ease = t => t * t * (3 - 2 * t);
  for (let ch = 0; ch < 2; ch++) for (const [fu, fv, amp] of [[4, 48, .22], [7, 110, .30], [11, 250, .34], [16, 512, .24]]) {
    const g = new Float32Array(fu * fv).map(() => rnd() * 2 - 1), shift = new Float32Array(fv).map(() => rnd() * fu);
    for (let y = 0; y < n; y++) {
      const v = y / n * fv, v0 = Math.floor(v), sv = ease(v - v0);
      for (let x = 0; x < n; x++) for (let k = 0; k < 2; k++) {
        const row = (v0 + k) % fv, u = (x / n * fu + shift[row]) % fu, u0 = Math.floor(u), su = ease(u - u0);
        out[(y * n + x) * 2 + ch] += (k ? sv : 1 - sv) * (g[row * fu + u0 % fu] * (1 - su) + g[row * fu + (u0 + 1) % fu] * su) * amp;
      }
    }
  }
  const px = new Uint8Array(n * n * 4), byte = v => Math.max(0, Math.min(255, 128 + v * 190));
  for (let i = 0; i < n * n; i++) { px[i * 4] = byte(out[i * 2]); px[i * 4 + 1] = byte(out[i * 2 + 1]); px[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(px, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 16; t.needsUpdate = true;
  return t;
}
