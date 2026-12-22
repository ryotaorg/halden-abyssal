// Draws the watch. The page only supplies a view (camera, open bracelet, exploded parts, light);
// the engine renders it fast while something moves and ray traces it once everything rests.
import * as THREE from 'three';
import { readModel } from './model.js';
import { TEXW, VERT, FRAG_FAST, FRAG_LENS, FRAG_PATH, FRAG_DEPTH, VERT_QUAD, FRAG_MIX, FRAG_OUT } from './shaders.js';
import { Rig, createUniforms, materialId, mixLooks } from './studio.js';

const RAD = Math.PI / 180;
const UNDER_GLASS = /^(dial|marker|date_|hand_|flange)/;
const IN_FRONT_OF_HANDS = /^(bezel_ring|bezel_insert|lens)/;
// how far each group travels in the exploded view, mm
const EXPLODE = {
  crystal: [0, 0, 46], bezel: [0, 0, 28], hand_sec: [0, 0, 20], hand_min: [0, 0, 18], hand_hour: [0, 0, 16],
  dial: [0, 0, 11], date_disc: [0, 0, 5.5], crown: [16, 0, 0], back: [0, 0, -20],
};
const ALL = 0, FRONT = 1, SECONDS = 2;      // render layers
const MAX_SAMPLES = 240;

export const VIEW = { az: 0, el: 0, d: 260, x: 0, y: 0, z: 0, ox: 0, oy: 0, open: 0, explode: 0, crown: 0, bezel: 0, expo: 1, yaw: 0 };
const EPS = { az: .004, el: .004, d: .02, x: .003, y: .003, z: .003, ox: 3e-5, oy: 3e-5, open: 1e-4, explode: 1e-4, crown: 1e-3, bezel: .01, expo: 6e-4, yaw: .02 };

// glass lies over what has been drawn; colours are premultiplied
const CLEAR = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

const ease = t => t * t * (3 - 2 * t);
const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const RX = a => new THREE.Matrix4().makeRotationX(a), RZ = a => new THREE.Matrix4().makeRotationZ(a);

export class WatchEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.setClearColor(0, 0);
    this.tracing = this.renderer.extensions.has('EXT_color_buffer_float');
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(20, 1, 5, 2000);
    this.view = { ...VIEW };
    this.source = () => this.view;          // replaced by the page
    this.onDraw = null;
    this.visible = true;
    this.ready = false;
    this.timeShift = 0;                     // seconds away from the current time

    this.U = createUniforms();
    this.rig = new Rig(this.U);
    mixLooks(this.U, 'graphite', 'graphite', 0);

    this.nodes = {}; this.order = []; this.meshes = [];
    this.motionScale = 1; this.motionMs = 14; this.traceScale = 1; this.traceMs = 20;
    this.dirty = true; this.still = false; this.spp = 0; this.fade = 0; this.lastMove = 0; this.last = 0;
    this.bvh = { worker: null, id: 0, ready: false, busy: false, stale: true, explode: 0 };

    const quad = this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    quad.frustumCulled = false;
    this.quadScene = new THREE.Scene().add(quad);
    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const screen = (frag, uniforms) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT_QUAD, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, transparent: false });
    this.mix = screen(FRAG_MIX, { uOld: { value: null }, uNew: { value: null }, uK: { value: 1 } });
    this.out = screen(FRAG_OUT, { uA: { value: null }, uB: { value: null }, uO: { value: null }, uFade: { value: 0 }, uLive: { value: 0 }, uExpo: this.U.uExpo });
    this.depthMat = this.material(FRAG_DEPTH, { uLift: { value: 0 } }, { colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
  }

  material(frag, uniforms, extra = {}) {
    return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: frag, uniforms: { ...this.U, ...uniforms }, ...extra });
  }

  // ---------------------------------------------------------------- model
  async load(url, onProgress = () => {}) {
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const chunks = [];
    let got = 0;
    for (const rd = res.body.getReader(); ;) {
      const { done, value } = await rd.read();
      if (done) break;
      chunks.push(value); got += value.length; onProgress(got);
    }
    this.setup(await readModel(await new Blob(chunks).text()));
    this.resize();
    this.ready = true;
    this.startWorker();
  }

  setup({ info, root }) {
    this.scene.add(root);
    this.info = info;
    for (const n of root.children) {
      n.userData.rest = n.matrix.clone();
      this.nodes[n.name] = n; this.order.push(n);
    }
    const fast = {}, path = {};
    root.traverse(o => {
      if (!o.isMesh) return;
      const mat = o.userData.mat, id = materialId(mat), glass = mat === 'sapphire', under = UNDER_GLASS.test(o.name), flange = o.name.startsWith('flange');
      const key = id + (under ? 'u' : '') + (glass || flange ? o.name : '');
      fast[key] ??= glass ? this.material(FRAG_LENS, { uLift: { value: 0 }, uLens: { value: o.name.startsWith('lens') ? 1 : 0 } }, CLEAR)
        : this.material(FRAG_FAST, { uMat: { value: id }, uLift: { value: under ? 1 : 0 }, uDim: { value: flange ? 0.5 : 1 } });
      path[id] ??= this.material(FRAG_PATH, { uMat: { value: id }, uLift: { value: 0 } });
      o.userData = { fast: fast[key], path: path[id], glass, id };
      o.material = fast[key]; o.frustumCulled = false; o.updateMatrix();
      if (o.name.startsWith('hand_sec')) o.layers.set(SECONDS);
      else if (IN_FRONT_OF_HANDS.test(o.name)) o.layers.enable(FRONT);
      this.meshes.push(o);
    });
    this.claspRel = this.links(0)[1].at(-1).clone().invert().multiply(this.nodes.clasp.userData.rest);
    this.place('date_disc', RZ((new Date().getDate() - 1) * 2 * Math.PI / 31));
    this.pose(true);
  }

  place(name, m) { const n = this.nodes[name]; n.matrix.copy(m); n.matrixWorldNeedsUpdate = true; }

  /** Every link turns on its own pin; t runs from the closed loop to the open bracelet. */
  links(t) {
    const c = this.info.chain, out = [[], []], flip = RZ(Math.PI);
    let [y, z] = c.p0, a = c.a0;
    c.closed.forEach((b, i) => {
      a -= b * (1 - t) + c.open[i] * t;
      const m = T(0, y, z).multiply(RX(a)).multiply(T(0, c.pitch / 2, 0));
      out[0].push(m); out[1].push(flip.clone().multiply(m));
      y += c.pitch * Math.cos(a); z += c.pitch * Math.sin(a);
    });
    return out;
  }

  pose(force = false) {
    const { open, explode, bezel, crown } = this.view, p = this.posed ?? {}, shift = name => T(...EXPLODE[name].map(v => v * explode));
    if (force || p.open !== open) {
      const [a, b] = this.links(ease(open)), id = i => String(i).padStart(2, '0');
      a.forEach((m, i) => { this.place('link_12_' + id(i), m); this.place('link_6_' + id(i), b[i]); });
      this.place('clasp', b.at(-1).clone().multiply(this.claspRel));
      this.bvh.stale = true;
    }
    if (force || p.explode !== explode || p.bezel !== bezel || p.crown !== crown) {
      this.place('bezel', shift('bezel').multiply(RZ(bezel * RAD)));
      for (const n of ['crystal', 'dial', 'back']) this.place(n, shift(n));
      this.place('crown', T(EXPLODE.crown[0] * crown, 0, 0));
      this.place('date_disc', shift('date_disc').multiply(this.nodes.date_disc.userData.turn ??= this.nodes.date_disc.matrix.clone()));
      this.U.uGlass.value.z = EXPLODE.crystal[2] * explode;
      this.U.uGlass.value.w = explode > 0.004 ? 0 : 1;
      this.bvh.stale = true;
    }
    const d = new Date(Date.now() + this.timeShift * 1000), s = d.getSeconds() + d.getMilliseconds() / 1000, m = d.getMinutes() + s / 60, h = d.getHours() % 12 + m / 60;
    this.place('hand_hour', shift('hand_hour').multiply(RZ(-h * 30 * RAD)));
    this.place('hand_min', shift('hand_min').multiply(RZ(-m * 6 * RAD)));
    if (Math.abs(m - (this.bvhMinute ?? -9)) > 0.4) this.bvh.stale = true;
    this.minute = m;
    this.seconds();
    this.posed = { open, explode, bezel, crown };
  }

  seconds() {
    const s = Date.now() / 1000 + this.timeShift, beat = Math.floor((s % 60) * 8) / 8;   // eight steps a second
    this.beat = beat;
    this.place('hand_sec', T(...EXPLODE.hand_sec.map(v => v * this.view.explode)).multiply(RZ(-beat * 6 * RAD)));
  }

  setLook(from, to, t) { mixLooks(this.U, from, to, t); this.dirty = true; }

  // ---------------------------------------------------------------- ray tracing data, built in a worker
  async startWorker() {
    if (!this.tracing) return;
    const worker = await this.spawnWorker().catch(() => null);
    if (!worker) { this.tracing = false; this.dirty = true; return; }
    const v = new THREE.Vector3(), n = new THREE.Vector3(), parts = [];
    for (const o of this.meshes) {
      if (o.userData.glass || o.name.startsWith('hand_sec')) continue;
      const { position: P, normal: N, _brush: B, _occ: O } = o.geometry.attributes, k = P.count;
      const pos = new Float32Array(k * 3), nrm = new Float32Array(k * 3), brush = new Float32Array(k * 3), ao = new Float32Array(k);
      for (let i = 0; i < k; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(o.matrix).toArray(pos, i * 3);
        n.fromBufferAttribute(N, i).normalize().toArray(nrm, i * 3);
        v.fromBufferAttribute(B, i).toArray(brush, i * 3);
        ao[i] = O ? Math.max(0, Math.min(1, v.fromBufferAttribute(O, i).dot(n))) : 1;
      }
      parts.push({ pos, nrm, brush, ao, index: new Uint32Array(o.geometry.index.array), mat: o.userData.id, node: this.order.indexOf(o.parent) });
    }
    worker.postMessage({ parts }, parts.flatMap(p => [p.pos.buffer, p.nrm.buffer, p.brush.buffer, p.ao.buffer, p.index.buffer]));
    worker.onmessage = e => this.takeBvh(e.data);
    worker.onerror = () => { this.tracing = false; };
    this.bvh.worker = worker;
    this.buildBvh();
  }

  /** The worker answers once it runs. Where a page may not start it from a file, a copy in memory is used. */
  async spawnWorker() {
    const url = new URL('./bvh-worker.js', import.meta.url);
    const open = src => new Promise((ok, fail) => { const w = new Worker(src); w.onmessage = () => ok(w); w.onerror = fail; });
    try { return await open(url); }
    catch { return open(URL.createObjectURL(new Blob([await (await fetch(url)).text()], { type: 'text/javascript' }))); }
  }

  buildBvh() {
    const b = this.bvh;
    if (!b.worker || b.busy) return;
    b.busy = true; b.stale = false; b.pending = this.view.explode; this.bvhMinute = this.minute;
    const m = new Float32Array(this.order.length * 16);
    this.order.forEach((n, i) => n.matrix.toArray(m, i * 16));
    b.worker.postMessage({ mats: m, id: ++b.id }, [m.buffer]);
  }

  takeBvh(d) {
    this.bvh.busy = false;
    for (const [k, a] of [['uNodes', d.nodes], ['uTris', d.triTex], ['uVerts', d.verts]]) {
      this.U[k].value?.dispose();
      const t = new THREE.DataTexture(a, TEXW, a.length / 4 / TEXW, THREE.RGBAFormat, THREE.FloatType);
      t.needsUpdate = true; this.U[k].value = t;
    }
    this.bvh.ready = true; this.bvh.explode = this.bvh.pending;
    this.dirty = true;
  }

  async compile() {
    this.compiling = true;
    const g = new THREE.Scene(), box = this.meshes[0].geometry;
    for (const m of new Set(this.meshes.map(o => o.userData.path))) g.add(new THREE.Mesh(box, m));
    g.add(new THREE.Mesh(box, this.depthMat));
    await this.renderer.compileAsync(g, this.camera);
    this.compiled = true;
  }

  // ---------------------------------------------------------------- buffers
  target(w, h) { return new THREE.WebGLRenderTarget(w, h, { samples: 4, type: THREE.UnsignedByteType }); }

  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, w * h > 1.1e6 ? 1.25 : w < 700 ? 2 : 1.5);
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (this.size?.pw === pw && this.size?.ph === ph) return;
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false);
    this.size = { w, h, pw, ph, sw: pw, sh: ph };
    this.rtA?.dispose(); this.rtA = this.target(pw, ph);
    this.rtO?.dispose(); this.rtO = this.target(pw, ph);
    this.allocateTrace();
    this.dirty = true;
  }

  allocateTrace() {
    if (!this.tracing) return;
    const w = Math.max(1, Math.round(this.size.pw * this.traceScale)), h = Math.max(1, Math.round(this.size.ph * this.traceScale));
    this.rtS?.dispose(); this.acc?.forEach(a => a.dispose());
    const linear = this.renderer.extensions.has('OES_texture_float_linear');
    this.rtS = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType });
    this.acc = [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, { type: linear ? THREE.FloatType : THREE.HalfFloatType, depthBuffer: false }));
    this.size.sw = w; this.size.sh = h; this.spp = 0;
  }

  motionTarget() {
    if (this.motionScale === 1) return this.rtA;
    const w = Math.round(this.size.pw * this.motionScale), h = Math.round(this.size.ph * this.motionScale);
    if (this.rtM?.width !== w || this.rtM?.height !== h) { this.rtM?.dispose(); this.rtM = this.target(w, h); }
    return this.rtM;
  }

  // ---------------------------------------------------------------- camera
  get fit() { return Math.max(1, 0.84 / (this.size.w / this.size.h)); }

  aim(jx = 0, jy = 0, w = this.size.pw, h = this.size.ph) {
    const { az, el, d, x, y, z, ox, oy, yaw } = this.view, a = az * RAD, e = el * RAD, dist = d * this.fit, U = this.U, c = this.camera;
    const F = U.uFwd.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    const R = U.uRight.value.set(Math.cos(a), 0, -Math.sin(a)), Up = U.uUp.value.crossVectors(F, R);
    c.position.set(x, y, z).addScaledVector(F, dist);
    c.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(R, Up, F));
    c.aspect = w / h; c.near = Math.max(3, dist - 230); c.far = dist + 300;
    c.setViewOffset(w, h, jx - ox * w, jy + oy * h, w, h);
    c.updateMatrixWorld(true);
    this.rig.place(yaw);
  }

  /** Position of a point of the watch on the page, CSS pixels. */
  project(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return [(v.x + 1) / 2 * this.size.w, (1 - v.y) / 2 * this.size.h];
  }

  /** Point of the watch under the pointer, or null. */
  pick(px, py) {
    const ray = new THREE.Raycaster();
    this.aim();
    ray.setFromCamera(new THREE.Vector2(px / this.size.w * 2 - 1, 1 - py / this.size.h * 2), this.camera);
    return ray.intersectObjects(this.meshes.filter(o => !o.userData.glass), false)[0]?.point ?? null;
  }

  // ---------------------------------------------------------------- drawing
  pass(mat, target) { this.quad.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.quadScene, this.quadCamera); }

  begin(target) { this.renderer.setRenderTarget(target); this.renderer.clear(); }

  drawFast(moving) {
    this.aim();
    for (const o of this.meshes) o.material = o.userData.fast;
    this.U.uTraceOk.value = this.bvh.ready && Math.abs(this.bvh.explode - this.view.explode) < 0.004 ? 1 : 0;
    this.camera.layers.set(ALL);
    if (moving) this.camera.layers.enable(SECONDS);
    this.shown = moving ? this.motionTarget() : this.rtA;
    this.begin(this.shown);
    // the crystal needs ray data for its refraction
    for (const o of this.meshes) if (o.userData.glass) o.visible = this.bvh.ready || !this.tracing;
    this.renderer.render(this.scene, this.camera);
  }

  /** Seconds hand on its own layer, so that it keeps moving over the finished picture. */
  drawSeconds() {
    this.seconds();
    this.aim();
    this.begin(this.rtO);
    this.camera.layers.set(FRONT);
    this.scene.overrideMaterial = this.depthMat;
    this.renderer.render(this.scene, this.camera);
    this.scene.overrideMaterial = null;
    this.camera.layers.set(SECONDS);
    for (const o of this.nodes.hand_sec.children) o.material = o.userData.fast;
    this.renderer.render(this.scene, this.camera);
  }

  drawSample() {
    const i = this.spp, halton = (k, b) => { let f = 1, r = 0; while (k > 0) { f /= b; r += f * (k % b); k = Math.floor(k / b); } return r; };
    const tent = u => u < 0.5 ? Math.sqrt(2 * u) - 1 : 1 - Math.sqrt(2 - 2 * u);
    this.aim(tent(halton(i + 1, 2)) * 0.85, tent(halton(i + 1, 3)) * 0.85, this.size.sw, this.size.sh);
    this.U.uFrame.value = i;
    this.camera.layers.set(ALL);
    this.begin(this.rtS);
    this.scene.overrideMaterial = this.depthMat; this.renderer.render(this.scene, this.camera); this.scene.overrideMaterial = null;
    for (const o of this.meshes) o.material = o.userData.path;
    this.renderer.render(this.scene, this.camera);
    const u = this.mix.uniforms;
    u.uOld.value = this.acc[0].texture; u.uNew.value = this.rtS.texture; u.uK.value = 1 / (i + 1);
    this.pass(this.mix, this.acc[1]);
    this.acc.reverse();
    this.spp++;
  }

  present(live) {
    const u = this.out.uniforms;
    u.uA.value = this.shown.texture; u.uB.value = this.acc?.[0].texture ?? null; u.uO.value = this.rtO.texture;
    u.uFade.value = this.fade; u.uLive.value = live ? 1 : 0;
    this.pass(this.out, null);
    this.onDraw?.(this);
  }

  // ---------------------------------------------------------------- one animation frame
  tick(now) {
    const dt = Math.min(100, now - this.last); this.last = now;
    if (!this.ready || !this.visible || !this.size) return;
    const v = this.source(), view = this.view;
    let moved = this.dirty;
    for (const k in EPS) if (Math.abs(v[k] - view[k]) > EPS[k]) { moved = true; break; }
    if (moved || this.timeShift) {
      for (const k in EPS) view[k] = v[k];
      this.U.uExpo.value = 0.98 * view.expo;
      this.pose();
      this.adaptMotion(dt);
      this.dirty = false; this.still = false; this.spp = 0; this.fade = 0; this.lastMove = now;
      this.drawFast(true); this.present(false);
      return;
    }
    if (!this.still) {
      if (now - this.lastMove < 110) return;
      this.still = true;
      this.drawFast(false); this.drawSeconds(); this.present(true);
      if (this.bvh.stale) this.buildBvh();
      return;
    }
    let again = false;
    if (Math.floor((Date.now() / 1000 % 60) * 8) / 8 !== this.beat) { this.drawSeconds(); again = true; }
    if (this.canTrace()) { this.trace(dt); again = true; }
    if (again) this.present(true);
  }

  canTrace() {
    if (!this.tracing || !this.bvh.ready || this.bvh.busy || this.bvh.stale || this.spp >= MAX_SAMPLES) return false;
    if (!this.compiled) { if (!this.compiling) this.compile(); return false; }
    return true;
  }

  trace(dt) {
    if (this.spp > 2) this.traceMs = this.traceMs * 0.8 + dt * 0.2;
    if (this.spp === 10 && this.traceMs > 85) {           // weak graphics: fewer pixels, then no tracing at all
      if (this.traceScale > 0.6) { this.traceScale *= 0.78; this.traceMs = 40; this.allocateTrace(); return; }
      if (this.traceMs > 260) { this.tracing = false; return; }
    }
    this.drawSample();
    if (this.spp > 10) this.fade = Math.min(1, this.fade + 0.05);
  }

  adaptMotion(dt) {
    if (dt >= 100) return;
    this.motionMs = this.motionMs * 0.88 + dt * 0.12;
    const s = this.motionScale;
    if (this.motionMs > 25 && s > 0.6) { this.motionScale = s === 1 ? 0.8 : s === 0.8 ? 0.68 : 0.58; this.motionMs = 17; }
  }
}
