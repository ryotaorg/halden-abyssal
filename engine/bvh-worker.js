// Builds the ray tracing hierarchy off the main thread.
// init: { parts: [{ pos, nrm, brush, ao, index, mat, node }] }  vertices in the frame of their node
// build: { mats: Float32Array(16 * nodes), id }
'use strict';
postMessage({ ready: true });
const W = 2040;
let parts = null, nT = 0, nV = 0;

onmessage = e => {
  const m = e.data;
  if (m.parts) {
    parts = m.parts;
    nT = nV = 0;
    for (const p of parts) { nT += p.index.length / 3; nV += p.pos.length / 3; }
    return;
  }
  const t0 = performance.now();
  const r = build(m.mats);
  postMessage({ id: m.id, ms: performance.now() - t0, tris: nT, ...r }, [r.nodes.buffer, r.triTex.buffer, r.verts.buffer]);
};

function rows(n) { return Math.ceil(n / W); }

function build(mats) {
  const P = new Float32Array(nV * 3), I = new Uint32Array(nT * 3);
  const verts = new Float32Array(W * rows(nV * 2) * 4);
  let v = 0, f = 0;
  for (const p of parts) {
    const M = mats.subarray(p.node * 16, p.node * 16 + 16), n = p.pos.length / 3;
    for (let i = 0; i < n; i++) {
      const x = p.pos[i * 3], y = p.pos[i * 3 + 1], z = p.pos[i * 3 + 2], k = (v + i) * 3, q = (v + i) * 8;
      P[k] = M[0] * x + M[4] * y + M[8] * z + M[12];
      P[k + 1] = M[1] * x + M[5] * y + M[9] * z + M[13];
      P[k + 2] = M[2] * x + M[6] * y + M[10] * z + M[14];
      const a = p.nrm[i * 3], b = p.nrm[i * 3 + 1], c = p.nrm[i * 3 + 2];
      verts[q] = M[0] * a + M[4] * b + M[8] * c; verts[q + 1] = M[1] * a + M[5] * b + M[9] * c; verts[q + 2] = M[2] * a + M[6] * b + M[10] * c;
      verts[q + 3] = p.ao[i];
      const d = p.brush[i * 3], g = p.brush[i * 3 + 1], h = p.brush[i * 3 + 2];
      verts[q + 4] = M[0] * d + M[4] * g + M[8] * h; verts[q + 5] = M[1] * d + M[5] * g + M[9] * h; verts[q + 6] = M[2] * d + M[6] * g + M[10] * h;
      verts[q + 7] = p.mat;
    }
    const ix = p.index;
    for (let i = 0; i < ix.length; i++) I[f + i] = ix[i] + v;
    v += n; f += ix.length;
  }
  // triangle bounds and centres
  const lo = new Float32Array(nT * 3), hi = new Float32Array(nT * 3), ce = new Float32Array(nT * 3), ord = new Uint32Array(nT);
  for (let t = 0; t < nT; t++) {
    ord[t] = t;
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
    for (let k = 0; k < 3; k++) {
      const x = P[a + k], y = P[b + k], z = P[c + k];
      const l = x < y ? (x < z ? x : z) : (y < z ? y : z), h = x > y ? (x > z ? x : z) : (y > z ? y : z);
      lo[t * 3 + k] = l; hi[t * 3 + k] = h; ce[t * 3 + k] = (l + h) * 0.5;
    }
  }
  const nodes = new Float32Array(W * rows(nT * 4) * 4);
  let nn = 0, deepest = 0;
  const NB = 14, cnt = new Int32Array(NB), bb = new Float32Array(NB * 6), ra = new Float32Array(NB), rc = new Int32Array(NB);

  function bounds(s, e, o) {
    o[0] = o[1] = o[2] = 1e30; o[3] = o[4] = o[5] = -1e30;
    for (let i = s; i < e; i++) {
      const t = ord[i] * 3;
      for (let k = 0; k < 3; k++) { if (lo[t + k] < o[k]) o[k] = lo[t + k]; if (hi[t + k] > o[k + 3]) o[k + 3] = hi[t + k]; }
    }
    return o;
  }
  const area = (b, i) => { const x = b[i + 3] - b[i], y = b[i + 4] - b[i + 1], z = b[i + 5] - b[i + 2]; return x < 0 ? 0 : x * y + y * z + z * x; };

  function cut(s, e, depth) {
    const n = e - s;
    let c0 = 1e30, c1 = 1e30, c2 = 1e30, d0 = -1e30, d1 = -1e30, d2 = -1e30;
    for (let i = s; i < e; i++) {
      const t = ord[i] * 3, x = ce[t], y = ce[t + 1], z = ce[t + 2];
      if (x < c0) c0 = x; if (x > d0) d0 = x; if (y < c1) c1 = y; if (y > d1) d1 = y; if (z < c2) c2 = z; if (z > d2) d2 = z;
    }
    const ext = [d0 - c0, d1 - c1, d2 - c2], org = [c0, c1, c2];
    let best = 1e30, bx = -1, bs = 0;
    if (depth < 26) for (let ax = 0; ax < 3; ax++) {
      if (ext[ax] < 1e-6) continue;
      const k = NB * 0.9999 / ext[ax], o = org[ax];
      cnt.fill(0);
      for (let b = 0; b < NB; b++) { const q = b * 6; bb[q] = bb[q + 1] = bb[q + 2] = 1e30; bb[q + 3] = bb[q + 4] = bb[q + 5] = -1e30; }
      for (let i = s; i < e; i++) {
        const t = ord[i] * 3, b = ((ce[t + ax] - o) * k) | 0, q = b * 6;
        cnt[b]++;
        if (lo[t] < bb[q]) bb[q] = lo[t]; if (lo[t + 1] < bb[q + 1]) bb[q + 1] = lo[t + 1]; if (lo[t + 2] < bb[q + 2]) bb[q + 2] = lo[t + 2];
        if (hi[t] > bb[q + 3]) bb[q + 3] = hi[t]; if (hi[t + 1] > bb[q + 4]) bb[q + 4] = hi[t + 1]; if (hi[t + 2] > bb[q + 5]) bb[q + 5] = hi[t + 2];
      }
      const g = [1e30, 1e30, 1e30, -1e30, -1e30, -1e30];
      let c = 0;
      const grow = q => { for (let j = 0; j < 3; j++) { if (bb[q + j] < g[j]) g[j] = bb[q + j]; if (bb[q + j + 3] > g[j + 3]) g[j + 3] = bb[q + j + 3]; } };
      for (let b = NB - 1; b > 0; b--) { grow(b * 6); c += cnt[b]; ra[b] = area(g, 0); rc[b] = c; }
      g[0] = g[1] = g[2] = 1e30; g[3] = g[4] = g[5] = -1e30; c = 0;
      for (let b = 0; b < NB - 1; b++) {
        grow(b * 6); c += cnt[b];
        if (!c || !rc[b + 1]) continue;
        const cost = area(g, 0) * c + ra[b + 1] * rc[b + 1];
        if (cost < best) { best = cost; bx = ax; bs = b; }
      }
    }
    let m;
    if (bx >= 0) {
      const k = NB * 0.9999 / ext[bx], o = org[bx];
      let i = s, j = e - 1;
      while (i <= j) {
        if ((((ce[ord[i] * 3 + bx] - o) * k) | 0) <= bs) i++;
        else { const t = ord[i]; ord[i] = ord[j]; ord[j] = t; j--; }
      }
      m = i;
    } else {
      const ax = ext[0] > ext[1] ? (ext[0] > ext[2] ? 0 : 2) : (ext[1] > ext[2] ? 1 : 2);
      const seg = Array.from(ord.subarray(s, e)).sort((a, b) => ce[a * 3 + ax] - ce[b * 3 + ax]);
      ord.set(seg, s);
      m = (s + e) >> 1;
    }
    return m <= s || m >= e ? (s + e) >> 1 : m;
  }

  function make(s, e, depth) {
    if (depth > deepest) deepest = depth;
    const id = nn++, m = cut(s, e, depth), q = id * 16, b = new Float32Array(6);
    [[s, m], [m, e]].forEach(([a, z], k) => {
      bounds(a, z, b);
      const o = q + k * 8, leaf = z - a <= 4;
      nodes[o] = b[0] - 1e-4; nodes[o + 1] = b[1] - 1e-4; nodes[o + 2] = b[2] - 1e-4;
      nodes[o + 4] = b[3] + 1e-4; nodes[o + 5] = b[4] + 1e-4; nodes[o + 6] = b[5] + 1e-4;
      if (leaf) { nodes[o + 3] = a; nodes[o + 7] = z - a; }
      else { nodes[o + 7] = 0; nodes[o + 3] = make(a, z, depth + 1); }
    });
    return id;
  }
  make(0, nT, 0);
  const triTex = new Float32Array(W * rows(nT * 3) * 4);
  for (let i = 0; i < nT; i++) {
    const t = ord[i] * 3, a = I[t], b = I[t + 1], c = I[t + 2], o = i * 12;
    for (let k = 0; k < 3; k++) {
      const x = P[a * 3 + k];
      triTex[o + k] = x; triTex[o + 4 + k] = P[b * 3 + k] - x; triTex[o + 8 + k] = P[c * 3 + k] - x;
    }
    triTex[o + 3] = a; triTex[o + 7] = b; triTex[o + 11] = c;
  }
  return { nodes: nodes.slice(0, W * rows(nn * 4) * 4), triTex, verts, deepest };
}
