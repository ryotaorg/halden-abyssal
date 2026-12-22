// The one watch shared by all sections. The final view is a sum of four layers:
// shot (scroll position) + user (dragging, buttons) + intro (opening) + sway (pointer).
import { WatchEngine, VIEW } from '../engine/WatchEngine.js';
import { presetFor, shotFor } from './shots.js';

const { gsap } = window;
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export const shot = shotFor('hero');
const REST = { az: 0, el: 0, k: 1, x: 0, y: 0, z: 0, ox: 0, oy: 0, open: 0, bezel: 0 };
export const user = { ...REST };
const intro = { az: 0, el: 0, k: 1, expo: 1, yaw: 0 };
const sway = { x: 0, y: 0 };
export const view = { ...VIEW };
export let engine = null;

const clamp = (a, b, v) => Math.min(b, Math.max(a, v));
const NEAR = 40, FAR = 430;

function compose() {
  view.az = shot.az + user.az + intro.az + sway.x * shot.sway;
  view.el = clamp(-88, 88, shot.el + user.el + intro.el + sway.y * shot.sway);
  view.d = clamp(34, 620, shot.d * user.k * intro.k);
  view.x = shot.x + user.x; view.y = shot.y + user.y; view.z = shot.z + user.z;
  view.ox = shot.ox + user.ox; view.oy = shot.oy + user.oy;
  view.open = clamp(0, 1, shot.open + user.open); view.explode = shot.explode; view.crown = shot.crown;
  view.bezel = shot.bezel + user.bezel; view.expo = shot.expo * intro.expo; view.yaw = shot.yaw + intro.yaw;
  return view;
}

const waiting = [];
/** Calls f with the engine as soon as the model is on screen. */
export const onceReady = f => { if (engine?.ready) f(engine); else waiting.push(f); };

export async function start(canvas, onProgress) {
  engine = new WatchEngine(canvas);
  engine.source = compose;
  if (!calm) Object.assign(intro, { expo: 0, k: 0.62, az: -64, el: 16, yaw: -150 });
  new ResizeObserver(() => engine.resize()).observe(canvas);
  await engine.load('engine/watch.json', onProgress);
  waiting.splice(0).forEach(f => f(engine));
  const root = document.documentElement.style;
  let light = -1, vis = -1;
  gsap.ticker.add(() => {
    if (light !== shot.light) root.setProperty('--light', light = shot.light);
    if (vis !== shot.vis) { canvas.style.opacity = vis = shot.vis; engine.visible = vis > 0.01; }
    engine.tick(performance.now());
  });
}

/** Opening: light sweeps across the steel while the camera draws back and the hands run to the current time. */
export function playIntro() {
  if (calm) return gsap.timeline();
  engine.timeShift = -7800;
  return gsap.timeline()
    .to(intro, { expo: 1, duration: 2.2, ease: 'power2.out' }, 0)
    .to(intro, { yaw: 0, duration: 3.6, ease: 'power3.out' }, 0)
    .to(intro, { k: 1, az: 0, el: 0, duration: 3.4, ease: 'expo.out' }, 0.1)
    .to(engine, { timeShift: 0, duration: 3.2, ease: 'power3.inOut' }, 0.2);
}

// ---------------------------------------------------------------- free camera
const nearest = (angle, to) => to + ((angle - to + 540) % 360 + 360) % 360 - 180;

export function release(duration = 1.1) {
  gsap.to(user, { ...REST, az: nearest(0, user.az), bezel: nearest(0, user.bezel), duration, ease: 'power3.inOut', overwrite: true, onComplete: () => { user.az = 0; user.bezel = 0; } });
}
export function look(name) {
  const p = presetFor(name);
  gsap.to(user, {
    az: nearest(p.az, shot.az + user.az) - shot.az, el: p.el - shot.el, k: p.d / shot.d, x: p.x - shot.x, y: p.y - shot.y, z: p.z - shot.z, open: p.open ?? 0,
    duration: calm ? 0 : 1.7, ease: 'power3.inOut', overwrite: 'auto',
  });
}
export const setOpen = on => gsap.to(user, { open: on ? 1 : 0, k: on ? Math.max(user.k, 1.5) : Math.min(user.k, 1.2), duration: calm ? 0 : 1.5, ease: 'power2.inOut', overwrite: 'auto' });
let bezelGoal = 0;
export function turnBezel() {
  if (!gsap.isTweening(user) && Math.abs(user.bezel - bezelGoal) > 1) bezelGoal = user.bezel;
  bezelGoal += 30;
  gsap.to(user, { bezel: bezelGoal, duration: calm ? 0 : 0.9, ease: 'steps(10)', overwrite: 'auto' });
}
export function rotateTo(az) { gsap.to(user, { az: az - shot.az, duration: 0.25, ease: 'power2.out', overwrite: 'auto' }); }
export function zoomBy(f, duration = 0.5) { user.goal = clamp(NEAR, FAR, (gsap.isTweening(user) && user.goal || view.d) * f); gsap.to(user, { k: user.goal / shot.d, duration, ease: 'power2.out', overwrite: 'auto' }); }
export const zoomLevel = () => Math.log(FAR / view.d) / Math.log(FAR / NEAR);
export const setZoom = t => gsap.to(user, { k: FAR * (NEAR / FAR) ** t / shot.d, duration: 0.2, ease: 'power2.out', overwrite: 'auto' });
export function moveCloser(px, py) {
  const p = engine.pick(px, py);
  if (!p) return look('hero');
  gsap.to(user, { x: p.x - shot.x, y: p.y - shot.y, z: p.z - shot.z, k: Math.max(56, view.d * 0.45) / shot.d, duration: 1.1, ease: 'power3.inOut', overwrite: 'auto' });
}
export function changeLook(from, to) {
  const m = { t: 0 };
  gsap.to(m, { t: 1, duration: calm ? 0 : 1.1, ease: 'power1.inOut', onUpdate: () => engine.setLook(from, to, m.t) });
  if (!calm) gsap.to(user, { az: user.az + 360, duration: 2.1, ease: 'power3.inOut', overwrite: 'auto', onComplete: () => { user.az -= 360 * Math.round(user.az / 360); } });
}

/** Lets the pointer turn the watch over an element. Vertical swipes still scroll the page. */
export function grab(el, { onStart, onDouble, wheel } = {}) {
  const ptr = new Map();
  let speed = 0, moved = 0, tap = { t: 0, x: 0, y: 0 };
  const down = e => {
    if (e.button) return;
    el.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]);
    gsap.killTweensOf(user, 'az,el,k'); speed = moved = 0; onStart?.();
  };
  const move = e => {
    const p = ptr.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1];
    if (ptr.size === 2) {
      const o = [...ptr].find(([id]) => id !== e.pointerId)[1];
      const a = Math.hypot(p[0] - o[0], p[1] - o[1]), b = Math.hypot(e.clientX - o[0], e.clientY - o[1]);
      user.k = clamp(NEAR, FAR, view.d * a / Math.max(b, 1)) / shot.d;
    } else {
      const s = 0.32 * Math.min(1, 0.35 + view.d / 330);
      user.az -= dx * s; speed = speed * 0.6 - dx * s * 0.4;
      if (e.pointerType !== 'touch' || wheel?.()) user.el = clamp(-88 - shot.el, 88 - shot.el, user.el + dy * s);
    }
    moved += Math.abs(dx) + Math.abs(dy); p[0] = e.clientX; p[1] = e.clientY;
  };
  const up = e => {
    if (!ptr.delete(e.pointerId) || ptr.size) return;
    if (Math.abs(speed) > 0.4 && !calm) gsap.to(user, { az: user.az + speed * 14, duration: 1.2, ease: 'power3.out', overwrite: 'auto' });
    const n = performance.now();
    if (moved < 8 && onDouble) {
      if (n - tap.t < 340 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 26) { onDouble(e.clientX, e.clientY); tap.t = 0; } else tap = { t: n, x: e.clientX, y: e.clientY };
    }
  };
  const roll = e => { if (!e.ctrlKey && !wheel?.()) return; e.preventDefault(); zoomBy(Math.exp(clamp(-80, 80, e.deltaY) * 0.0022), 0.35); };
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', roll, { passive: false });
  return () => { for (const [n, f] of [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['wheel', roll]]) el.removeEventListener(n, f); };
}

if (!calm && matchMedia('(pointer: fine)').matches) {
  const sx = gsap.quickTo(sway, 'x', { duration: 1.3, ease: 'power3' }), sy = gsap.quickTo(sway, 'y', { duration: 1.3, ease: 'power3' });
  addEventListener('pointermove', e => { sx((e.clientX / innerWidth - 0.5) * -7); sy((e.clientY / innerHeight - 0.5) * 4); }, { passive: true });
}
