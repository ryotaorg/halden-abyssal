// Camera positions. az: 0 faces the dial, 90 the crown; el: height; d: distance in mm;
// x, y, z: point the camera looks at; ox, oy: shift of the watch on the page (fractions of the screen).
import { VIEW } from '../engine/WatchEngine.js';

// sway: how much the watch follows the pointer, light: silver backdrop, vis: opacity of the 3D layer, dim: dimension lines
const BASE = { ...VIEW, sway: 0, light: 0, vis: 1, dim: 0 };

const WIDE = {
  hero:            { az: -24, el: 12, d: 212, y: -1, z: -13, oy: 0.035, sway: 1 },
  'design-intro':  { az: 34, el: 20, d: 232, z: -14, ox: 0.20 },
  'design-case':   { az: -37, el: 33, d: 70, x: -12, y: 16.5, z: -1, ox: 0.17 },
  'design-dial':   { az: -5, el: 6, d: 84, y: 1, z: 2, ox: -0.17 },
  'design-bezel':  { az: -26, el: 36, d: 66, x: -6, y: 13.5, z: 3, ox: 0.17, bezel: -42 },
  'design-strap':  { az: -34, el: 47, d: 104, y: 26, z: -10, ox: -0.16, bezel: -42 },
  'eng-intro':     { az: -58, el: 12, d: 296, z: -10, oy: -0.16 },
  'eng-case':      { az: -50, el: 14, d: 222, z: 2, ox: 0.17, explode: 1 },
  'eng-movement':  { az: -40, el: 12, d: 132, z: 15, ox: 0.18, explode: 1 },
  'eng-crown':     { az: 42, el: 15, d: 116, x: 27, z: 0, ox: -0.14, explode: 1, crown: 1 },
  'eng-bezel':     { az: -47, el: 17, d: 158, z: 31, ox: 0.18, explode: 1, bezel: -48 },
  'eng-glass':     { az: -56, el: 11, d: 142, z: 51, ox: 0.18, explode: 1, bezel: -48 },
  'eng-strap':     { az: -58, el: 18, d: 330, y: -2, z: -30, ox: 0.18, open: 0.36 },
  explore:         { az: -24, el: 12, d: 292, y: -1, z: -14, oy: 0.14 },
  'spec-front':    { d: 318, z: 0, ox: 0.19, light: 1, dim: 1 },
  'spec-side':     { az: 90, d: 330, z: -20, ox: 0.19, light: 1, dim: 2 },
  'spec-list':     { az: 128, el: 16, d: 330, z: -20, ox: 0.19, light: 1, vis: 0 },
  finale:          { az: -31, el: 15, d: 166, y: -1, z: -9, ox: 0.23, sway: 1 },
};

const TALL = {
  hero:            { d: 236, oy: -0.02 },
  'design-intro':  { oy: 0.12 },
  'design-case':   { d: 60, oy: 0.15 }, 'design-dial': { d: 78, oy: 0.17 }, 'design-bezel': { d: 58, oy: 0.15 }, 'design-strap': { d: 86, oy: 0.15 },
  'eng-intro':     { d: 250, oy: -0.08 },
  'eng-case':      { d: 214, oy: 0.15 }, 'eng-movement': { d: 112, oy: 0.15 }, 'eng-crown': { d: 96, oy: 0.15 }, 'eng-bezel': { d: 128, oy: 0.15 },
  'eng-glass':     { d: 116, oy: 0.15 }, 'eng-strap': { d: 262, oy: 0.15 },
  explore:         { d: 240, oy: 0.115 },
  'spec-front':    { d: 322, oy: 0.165 }, 'spec-side': { d: 330, oy: 0.165 }, 'spec-list': { d: 330, oy: 0.165 },
  finale:          { d: 206, oy: -0.25 },
};

const aspect = () => innerWidth / innerHeight;
export const isTall = () => aspect() < 0.86;
// TALL distances are set for a phone; wider tall screens (tablets) step back to keep the same height on the page
const stepBack = () => (0.84 / 0.4618) / Math.max(1, 0.84 / aspect());

export function shotFor(name) {
  const s = { ...BASE, ...WIDE[name] };
  if (!isTall()) return s;
  Object.assign(s, { ox: 0 }, TALL[name]);
  s.d *= stepBack();
  if (name === 'hero') s.oy -= (aspect() - 0.46) * 0.13;
  return s;
}

// free camera of the 360 section
const PRESETS = {
  hero:     { az: -24, el: 12, d: 244, x: 0, y: -1, z: -14 },
  front:    { az: 0, el: 0, d: 244, x: 1.5, y: 0, z: -8 },
  dial:     { az: -4, el: 5, d: 118, x: 0, y: 0, z: 2 },
  side:     { az: 90, el: 0, d: 250, x: 0, y: 0, z: -20 },
  crown:    { az: 58, el: 20, d: 92, x: 18, y: 0, z: -1 },
  strap:    { az: -30, el: 48, d: 118, x: 0, y: 26, z: -10 },
  clasp:    { az: 197, el: -8, d: 148, x: 0, y: 0, z: -44 },
  back:     { az: 180, el: 0, d: 250, x: 0, y: 0, z: -20 },
  caseback: { az: 180, el: 8, d: 178, x: 0, y: 0, z: -5, open: 1 },
};

export const presetFor = name => { const p = PRESETS[name]; return { ...p, d: p.d * (isTall() ? 0.93 * stepBack() : 1.18) }; };
